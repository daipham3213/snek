// JSX typing for <snek-game> in React 19+. Types only:
//   import type {} from "snek-wasm/react";
import type { DetailedHTMLProps, HTMLAttributes } from "react";
import type { SnekGameElement, SnekOverDetail, SnekScoreDetail } from "snek-wasm";

declare module "react" {
  namespace JSX {
    interface IntrinsicElements {
      "snek-game": DetailedHTMLProps<HTMLAttributes<SnekGameElement>, SnekGameElement> & {
        "storage-key"?: string;
        "tick-ms"?: number | string;
        theme?: "pixel";
        muted?: boolean;
        "onsnek-score"?: (e: CustomEvent<SnekScoreDetail>) => void;
        "onsnek-over"?: (e: CustomEvent<SnekOverDetail>) => void;
      };
    }
  }
}
