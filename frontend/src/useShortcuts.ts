import { useEffect, useMemo } from "react";
import { useNavigate, type NavigateFunction } from "react-router-dom";
import { createKeyMatcher, isTypingTarget, type ShortcutId } from "./lib/shortcuts";
import { toggleTheme } from "./lib/theme";
import { useUI } from "./ui";

type UI = ReturnType<typeof useUI>;

/** What each shortcut does; Ctrl+Enter (save) and Esc (close) are handled by forms and dialogs. */
function shortcutActions(ui: UI, nav: NavigateFunction): Partial<Record<ShortcutId, () => void>> {
  return {
    search: ui.openSearch,
    "search-k": ui.openSearch,
    help: ui.openShortcuts,
    "new-organization": () => ui.openForm({ kind: "organization" }),
    "new-contact": () => ui.openForm({ kind: "contact" }),
    "new-deal": () => ui.openForm({ kind: "deal" }),
    "new-activity": () => ui.openForm({ kind: "activity" }),
    "go-home": () => nav("/"),
    "go-organizations": () => nav("/organizations"),
    "go-contacts": () => nav("/contacts"),
    "go-deals": () => nav("/deals"),
    "go-pipeline": () => nav("/pipeline"),
    "focus-search": () => ui.pageActions().focusSearch?.(),
    edit: () => ui.pageActions().edit?.(),
    log: () => ui.pageActions().log?.(),
    "toggle-theme": toggleTheme,
  };
}

function isSearchChord(e: KeyboardEvent): boolean {
  return (e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === "k";
}

function hasModifier(e: KeyboardEvent): boolean {
  return e.ctrlKey || e.metaKey || e.altKey;
}

function isTyping(e: KeyboardEvent): boolean {
  return isTypingTarget(e.target as Element) || isTypingTarget(document.activeElement);
}

/** The global key handler for spec §3.11. Forms handle Ctrl+Enter and dialogs handle Esc. */
export function useShortcuts() {
  const ui = useUI();
  const nav = useNavigate();
  const matcher = useMemo(() => createKeyMatcher(), []);

  useEffect(() => {
    const actions = shortcutActions(ui, nav);
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.isComposing || e.repeat) return;
      // Ctrl/⌘+K works anywhere, even in a field, unless a form or confirmation is open.
      if (isSearchChord(e)) {
        if (ui.form || ui.deleting) return;
        e.preventDefault();
        matcher.reset();
        ui.openSearch();
        return;
      }
      if (hasModifier(e)) return;
      if (ui.anyOpen() || isTyping(e)) {
        matcher.reset();
        return;
      }
      const id = matcher.press(e.key, performance.now());
      if (id || matcher.waiting) e.preventDefault();
      if (id) actions[id]?.();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [ui, nav, matcher]);
}
