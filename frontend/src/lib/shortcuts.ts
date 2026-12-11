/** Keyboard shortcuts (spec §3.11): the one list the `?` panel shows and the key handler uses. */

export type ShortcutId =
  | "search"
  | "search-k"
  | "new-organization"
  | "new-contact"
  | "new-deal"
  | "new-activity"
  | "go-home"
  | "go-organizations"
  | "go-contacts"
  | "go-deals"
  | "go-pipeline"
  | "focus-search"
  | "edit"
  | "log"
  | "toggle-theme"
  | "save"
  | "close"
  | "help";

export interface Shortcut {
  id: ShortcutId;
  /** What the panel shows, e.g. ["G", "P"] for a sequence or ["Ctrl", "K"] for a chord. */
  keys: string[];
  /** A two-key sequence, lower case: ["g", "p"]. */
  sequence?: [string, string];
  /** A single key, as KeyboardEvent.key. */
  key?: string;
  /** Fires even while typing in a field (chords only). */
  inFields?: boolean;
  /** Shown in the panel but handled elsewhere (forms, dialogs). */
  handledElsewhere?: boolean;
  /** "then" between keys (a sequence) or "+" (a chord) in the panel. */
  join: "then" | "+" | "or";
  group: "General" | "Create" | "Go to" | "On a page";
  label: string;
}

export const SHORTCUTS: Shortcut[] = [
  {
    id: "search",
    key: "/",
    keys: ["/"],
    join: "or",
    group: "General",
    label: "Open global search",
  },
  {
    id: "search-k",
    key: "k",
    keys: ["Ctrl", "K"],
    join: "+",
    inFields: true,
    group: "General",
    label: "Open global search (also ⌘K)",
  },
  {
    id: "help",
    key: "?",
    keys: ["?"],
    join: "or",
    group: "General",
    label: "Show keyboard shortcuts",
  },
  {
    id: "toggle-theme",
    key: "t",
    keys: ["T"],
    join: "or",
    group: "General",
    label: "Switch between light and dark mode",
  },
  {
    id: "close",
    keys: ["Esc"],
    join: "or",
    handledElsewhere: true,
    group: "General",
    label: "Close a dialog, search or menu",
  },
  {
    id: "save",
    keys: ["Ctrl", "Enter"],
    join: "+",
    handledElsewhere: true,
    group: "General",
    label: "Save the open form (also ⌘Enter)",
  },
  {
    id: "new-organization",
    sequence: ["n", "o"],
    keys: ["N", "O"],
    join: "then",
    group: "Create",
    label: "New organization",
  },
  {
    id: "new-contact",
    sequence: ["n", "c"],
    keys: ["N", "C"],
    join: "then",
    group: "Create",
    label: "New contact",
  },
  {
    id: "new-deal",
    sequence: ["n", "d"],
    keys: ["N", "D"],
    join: "then",
    group: "Create",
    label: "New deal",
  },
  {
    id: "new-activity",
    sequence: ["n", "a"],
    keys: ["N", "A"],
    join: "then",
    group: "Create",
    label: "Log a new activity",
  },
  {
    id: "go-home",
    sequence: ["g", "h"],
    keys: ["G", "H"],
    join: "then",
    group: "Go to",
    label: "Dashboard",
  },
  {
    id: "go-organizations",
    sequence: ["g", "o"],
    keys: ["G", "O"],
    join: "then",
    group: "Go to",
    label: "Organizations",
  },
  {
    id: "go-contacts",
    sequence: ["g", "c"],
    keys: ["G", "C"],
    join: "then",
    group: "Go to",
    label: "Contacts",
  },
  {
    id: "go-deals",
    sequence: ["g", "d"],
    keys: ["G", "D"],
    join: "then",
    group: "Go to",
    label: "Deals",
  },
  {
    id: "go-pipeline",
    sequence: ["g", "p"],
    keys: ["G", "P"],
    join: "then",
    group: "Go to",
    label: "Pipeline",
  },
  {
    id: "focus-search",
    key: "f",
    keys: ["F"],
    join: "or",
    group: "On a page",
    label: "Focus the table's or board's search box",
  },
  {
    id: "edit",
    key: "e",
    keys: ["E"],
    join: "or",
    group: "On a page",
    label: "Edit the record on its page",
  },
  {
    id: "log",
    key: "l",
    keys: ["L"],
    join: "or",
    group: "On a page",
    label: "Log activity on this contact or deal",
  },
];

/** How long the second key of a sequence may wait (ms). */
export const SEQUENCE_TIMEOUT = 1200;

/** True when keys typed here are text, so single-key shortcuts must not fire. */
export function isTypingTarget(el: Element | null): boolean {
  if (!el || !(el instanceof HTMLElement)) return false;
  if (el.isContentEditable) return true;
  const tag = el.tagName;
  if (tag === "TEXTAREA" || tag === "SELECT") return true;
  if (tag === "INPUT") {
    const type = (el as HTMLInputElement).type;
    return !["checkbox", "radio", "button", "submit", "reset", "range", "color", "file"].includes(
      type,
    );
  }
  return !!el.closest('[role="combobox"], [role="listbox"], [cmdk-root], [role="menu"]');
}

/**
 * Turns plain key presses into shortcut ids. Sequences ("g" then "p") must finish
 * within SEQUENCE_TIMEOUT; time is passed in so tests don't need to wait.
 */
export function createKeyMatcher(shortcuts: Shortcut[] = SHORTCUTS, timeout = SEQUENCE_TIMEOUT) {
  const firsts = new Set(shortcuts.filter((s) => s.sequence).map((s) => s.sequence![0]));
  let pending: { key: string; at: number } | null = null;
  return {
    /** A key with no Ctrl, Meta or Alt held. Returns the shortcut it completes, if any. */
    press(rawKey: string, now: number): ShortcutId | null {
      const key = rawKey.length === 1 ? rawKey.toLowerCase() : rawKey;
      if (pending && now - pending.at <= timeout) {
        const first = pending.key;
        pending = null;
        const hit = shortcuts.find(
          (s) => s.sequence && s.sequence[0] === first && s.sequence[1] === key,
        );
        // A wrong second key ends the sequence and does nothing else.
        return hit ? hit.id : null;
      }
      pending = null;
      if (firsts.has(key)) {
        pending = { key, at: now };
        return null;
      }
      const single = shortcuts.find(
        (s) => s.key && !s.inFields && (s.key === rawKey || s.key === key),
      );
      return single ? single.id : null;
    },
    get waiting() {
      return pending?.key ?? null;
    },
    reset() {
      pending = null;
    },
  };
}
