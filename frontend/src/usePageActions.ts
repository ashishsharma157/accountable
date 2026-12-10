import { useEffect } from "react";
import { useUI, type PageActions } from "./ui";

/** Registers what E, L and F do on this page (spec §3.11). */
export function usePageActions(actions: PageActions) {
  const { setPageActions } = useUI();
  useEffect(() => {
    setPageActions(actions);
  });
  useEffect(() => () => setPageActions({}), [setPageActions]);
}
