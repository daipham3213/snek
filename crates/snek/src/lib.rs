use std::collections::VecDeque;
use std::sync::{Mutex, MutexGuard};

const W: usize = 20;
const H: usize = 20;

const EMPTY: u8 = 0;
const BODY: u8 = 1;
const HEAD: u8 = 2;
const FOOD: u8 = 3;

// Directions: 0 up, 1 right, 2 down, 3 left. Opposite = (d + 2) % 4.
const ALIVE: u32 = 0;
const DEAD: u32 = 1;
const ATE: u32 = 2;

struct Game {
    snake: VecDeque<(usize, usize)>, // front = head
    dir: u8,
    turns: VecDeque<u8>,
    cells: Vec<u8>,
    rng: u32,
    score: u32,
    alive: bool,
}

fn idx(x: usize, y: usize) -> usize {
    y * W + x
}

impl Game {
    const fn empty() -> Self {
        Game {
            snake: VecDeque::new(),
            dir: 1,
            turns: VecDeque::new(),
            cells: Vec::new(),
            rng: 1,
            score: 0,
            alive: false,
        }
    }

    fn new(seed: u32) -> Self {
        let mut g = Self::with_snake(&[(10, 10), (9, 10), (8, 10)], 1);
        g.rng = seed | 1;
        g.place_food();
        g
    }

    fn with_snake(body: &[(usize, usize)], dir: u8) -> Self {
        let mut g = Self::empty();
        g.cells = vec![EMPTY; W * H];
        g.dir = dir;
        g.alive = true;
        for &(x, y) in body {
            g.cells[idx(x, y)] = BODY;
            g.snake.push_back((x, y));
        }
        let (hx, hy) = body[0];
        g.cells[idx(hx, hy)] = HEAD;
        g
    }

    fn rand(&mut self) -> u32 {
        // xorshift32
        let mut x = self.rng;
        x ^= x << 13;
        x ^= x >> 17;
        x ^= x << 5;
        self.rng = x;
        x
    }

    fn place_food(&mut self) {
        let free = self.cells.iter().filter(|&&c| c == EMPTY).count();
        if free == 0 {
            self.alive = false; // board full: nothing left to eat
            return;
        }
        let n = self.rand() as usize % free;
        let i = (0..W * H).filter(|&i| self.cells[i] == EMPTY).nth(n).unwrap();
        self.cells[i] = FOOD;
    }

    fn turn(&mut self, d: u8) {
        if d > 3 || self.turns.len() >= 2 {
            return;
        }
        let last = *self.turns.back().unwrap_or(&self.dir);
        if d != last && d != (last + 2) % 4 {
            self.turns.push_back(d);
        }
    }

    fn tick(&mut self) -> u32 {
        if !self.alive {
            return DEAD;
        }
        if let Some(d) = self.turns.pop_front() {
            self.dir = d;
        }
        let (x, y) = self.snake[0];
        let (nx, ny) = match self.dir {
            0 => (x, y.wrapping_sub(1)),
            1 => (x + 1, y),
            2 => (x, y + 1),
            _ => (x.wrapping_sub(1), y),
        };
        if nx >= W || ny >= H {
            self.alive = false;
            return DEAD;
        }
        let i = idx(nx, ny);
        let ate = self.cells[i] == FOOD;
        let tail = *self.snake.back().unwrap();
        // Moving into the tail is fine unless we grow this tick.
        if self.cells[i] == BODY && (ate || (nx, ny) != tail) {
            self.alive = false;
            return DEAD;
        }
        if !ate {
            self.snake.pop_back();
            self.cells[idx(tail.0, tail.1)] = EMPTY;
        }
        self.cells[idx(x, y)] = BODY;
        self.cells[i] = HEAD;
        self.snake.push_front((nx, ny));
        if ate {
            self.score += 1;
            self.place_food();
            return ATE;
        }
        ALIVE
    }
}

static GAME: Mutex<Game> = Mutex::new(Game::empty());

fn game() -> MutexGuard<'static, Game> {
    GAME.lock().unwrap()
}

#[unsafe(no_mangle)]
pub extern "C" fn init(seed: u32) {
    *game() = Game::new(seed);
}

#[unsafe(no_mangle)]
pub extern "C" fn turn(dir: u32) {
    game().turn(dir.min(4) as u8);
}

#[unsafe(no_mangle)]
pub extern "C" fn tick() -> u32 {
    game().tick()
}

#[unsafe(no_mangle)]
pub extern "C" fn score() -> u32 {
    game().score
}

#[unsafe(no_mangle)]
pub extern "C" fn width() -> u32 {
    W as u32
}

#[unsafe(no_mangle)]
pub extern "C" fn height() -> u32 {
    H as u32
}

/// Grid of W*H bytes: 0 empty, 1 body, 2 head, 3 food. Valid until the next init().
#[unsafe(no_mangle)]
pub extern "C" fn cells_ptr() -> *const u8 {
    game().cells.as_ptr()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn moves_forward() {
        let mut g = Game::with_snake(&[(10, 10), (9, 10), (8, 10)], 1);
        assert_eq!(g.tick(), ALIVE);
        assert_eq!(g.snake[0], (11, 10));
        assert_eq!(g.snake.len(), 3);
        assert_eq!(g.cells[idx(8, 10)], EMPTY);
    }

    #[test]
    fn wall_kills() {
        let mut g = Game::with_snake(&[(18, 0), (17, 0)], 1);
        assert_eq!(g.tick(), ALIVE);
        assert_eq!(g.tick(), DEAD);
        let mut g = Game::with_snake(&[(0, 0), (1, 0)], 3);
        assert_eq!(g.tick(), DEAD);
    }

    #[test]
    fn reversal_ignored_and_turns_queue() {
        let mut g = Game::with_snake(&[(10, 10), (9, 10)], 1);
        g.turn(3); // straight back
        assert!(g.turns.is_empty());
        g.turn(0);
        g.turn(3); // up then left: legal as a pair
        g.turn(2); // queue full
        assert_eq!(g.turns, [0, 3]);
        g.tick();
        g.tick();
        assert_eq!(g.snake[0], (9, 9));
    }

    #[test]
    fn eating_grows_and_scores() {
        let mut g = Game::with_snake(&[(10, 10), (9, 10), (8, 10)], 1);
        g.rng = 7;
        g.cells[idx(11, 10)] = FOOD;
        assert_eq!(g.tick(), ATE);
        assert_eq!(g.snake.len(), 4);
        assert_eq!(g.score, 1);
        assert_eq!(g.cells.iter().filter(|&&c| c == FOOD).count(), 1);
    }

    #[test]
    fn self_collision_kills_but_tail_chase_is_fine() {
        let mut g = Game::with_snake(&[(5, 5), (6, 5), (6, 6), (5, 6), (4, 6)], 3);
        g.turn(2);
        assert_eq!(g.tick(), DEAD);

        let mut g = Game::with_snake(&[(5, 5), (6, 5), (6, 6), (5, 6)], 3);
        g.turn(2);
        assert_eq!(g.tick(), ALIVE);
        assert_eq!(g.snake[0], (5, 6));
    }

    #[test]
    fn new_game_has_one_food_off_the_snake() {
        let g = Game::new(12345);
        assert_eq!(g.cells.iter().filter(|&&c| c == FOOD).count(), 1);
        assert_eq!(g.cells[idx(10, 10)], HEAD);
    }
}
