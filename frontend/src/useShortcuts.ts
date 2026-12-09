import { useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { createKeyMatcher, isTypingTarget, type ShortcutId } from "./lib/shortcuts";
import { useUI } from "./ui";

/** The global key handler for spec §3.11. Forms handle Ctrl+Enter and dialogs handle Esc. */
export function useShortcuts() {
  const ui = useUI();
  const nav = useNavigate();
  const matcher = useMemo(() => createKeyMatcher(), []);

  useEffect(() => {
    const run = (id: ShortcutId) => {
      const page = ui.pageActions.current;
      switch (id) {
        case "search":
        case "search-k":
          return ui.openSearch();
        case "help":
          return ui.openShortcuts();
        case "new-organization":
          return ui.openForm({ kind: "organization" });
        case "new-contact":
          return ui.openForm({ kind: "contact" });
        case "new-deal":
          return ui.openForm({ kind: "deal" });
        case "new-activity":
          return ui.openForm({ kind: "activity" });
        case "go-home":
          return nav("/");
        case "go-organizations":
          return nav("/organizations");
        case "go-contacts":
          return nav("/contacts");
        case "go-deals":
          return nav("/deals");
        case "go-pipeline":
          return nav("/pipeline");
        case "focus-search":
          return page.focusSearch?.();
        case "edit":
          return page.edit?.();
        case "log":
          return page.log?.();
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.isComposing || e.repeat) return;
      // Ctrl/⌘+K works anywhere, even in a field, unless a form or confirmation is open.
      if ((e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === "k") {
        if (ui.form || ui.deleting) return;
        e.preventDefault();
        matcher.reset();
        ui.openSearch();
        return;
      }
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (ui.anyOpen() || isTypingTarget(e.target as Element) || isTypingTarget(document.activeElement)) {
        matcher.reset();
        return;
      }
      const id = matcher.press(e.key, performance.now());
      if (id) {
        e.preventDefault();
        run(id);
      } else if (matcher.waiting) {
        e.preventDefault();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [ui, nav, matcher]);
}
