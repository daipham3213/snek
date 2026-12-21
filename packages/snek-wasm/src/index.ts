import { SnekGameElement } from "./element";
import type { SnekOverDetail, SnekScoreDetail } from "./game";

export { mount } from "./game";
export type { SnekGame, SnekOptions, SnekOverDetail, SnekScoreDetail } from "./game";
export { SnekGameElement };

if (typeof customElements !== "undefined" && !customElements.get("snek-game")) {
  customElements.define("snek-game", SnekGameElement);
}

declare global {
  interface HTMLElementTagNameMap {
    "snek-game": SnekGameElement;
  }
  interface HTMLElementEventMap {
    "snek-score": CustomEvent<SnekScoreDetail>;
    "snek-over": CustomEvent<SnekOverDetail>;
  }
}
