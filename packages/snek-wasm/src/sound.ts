/*
 * Synthesized sounds, no audio files: an oscillator through a gain envelope,
 * the same recipe as mux0.dev's. One context for every game on the page.
 * Browsers keep audio silent until a user gesture, and eat/die fire from the
 * animation loop, so `unlock()` runs on the player's input and the rest only
 * play once it has.
 */
let ctx: AudioContext | undefined;

/** Create or wake the shared context. Call inside a key or pointer handler. */
export function unlock() {
  if (typeof AudioContext === "undefined") return;
  ctx ??= new AudioContext();
  // iOS Safari starts (and leaves after backgrounding) the context suspended
  if (ctx.state === "suspended") void ctx.resume();
}

/** One note of `ms`, optionally sliding to `to` Hz, fading out exponentially. */
function tone(wave: OscillatorType, hz: number, ms: number, to?: number, at = 0, gain = 0.05) {
  if (!ctx) return;
  const start = ctx.currentTime + at;
  const end = start + ms / 1000;
  const osc = ctx.createOscillator();
  const env = ctx.createGain();
  osc.type = wave;
  osc.frequency.setValueAtTime(hz, start);
  if (to) osc.frequency.exponentialRampToValueAtTime(to, end);
  // square carries more energy than triangle at the same gain
  env.gain.setValueAtTime(wave === "square" ? gain * 0.5 : gain, start);
  env.gain.exponentialRampToValueAtTime(0.0001, end);
  osc.connect(env).connect(ctx.destination);
  osc.start(start);
  osc.stop(end);
}

export const sfx = {
  start: (wave: OscillatorType) => tone(wave, 440, 60),
  /** Rises half an octave over the first 24 points, so a long run climbs. */
  eat: (wave: OscillatorType, score: number) => {
    const hz = 660 * 2 ** (Math.min(score, 24) / 48);
    tone(wave, hz, 70, hz * 1.5);
  },
  die: (wave: OscillatorType) => tone(wave, 440, 260, 55),
  /** Two rising notes after the die sound. */
  best: (wave: OscillatorType) => {
    tone(wave, 880, 90, undefined, 0.3);
    tone(wave, 1320, 140, undefined, 0.4);
  },
};
