import { createContext, useContext } from "react";
import type { Deal } from "../../api/types";

/** Keyboard moves (R-PIPE-6): the focused card handles Space, arrows and Esc through this context. */
export interface KeyboardMove {
  activeId: number | null;
  onKey: (deal: Deal, e: React.KeyboardEvent) => void;
  onBlur: (deal: Deal) => void;
}

export const KeyboardMoveContext = createContext<KeyboardMove>({
  activeId: null,
  onKey: () => {},
  onBlur: () => {},
});

export function useKeyboardMove() {
  return useContext(KeyboardMoveContext);
}
