/**
 * Light or dark mode (R-SHELL-7). index.html applies the saved choice before the first paint;
 * this module keeps it in step after that, for the rail toggle and the `T` shortcut.
 */

export type Theme = "light" | "dark";

export const THEME_KEY = "accountable.theme";

type ThemeStorage = Pick<Storage, "getItem" | "setItem">;

/** Light unless "dark" was saved. Storage that can't be read means light. */
export function readTheme(storage: ThemeStorage | null): Theme {
  try {
    return storage?.getItem(THEME_KEY) === "dark" ? "dark" : "light";
  } catch {
    return "light";
  }
}

/** Saves the choice; a storage that refuses it is ignored, as the mode still switches. */
export function saveTheme(storage: ThemeStorage | null, theme: Theme): void {
  try {
    storage?.setItem(THEME_KEY, theme);
  } catch {
    // Nothing to do: the choice just won't outlast this page.
  }
}

export function applyTheme(root: HTMLElement, theme: Theme): void {
  if (theme === "dark") root.setAttribute("data-theme", "dark");
  else root.removeAttribute("data-theme");
}

/** localStorage, or null where even touching it throws (blocked storage). */
function browserStorage(): ThemeStorage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

let current: Theme = "light";
const listeners = new Set<() => void>();

export function getTheme(): Theme {
  return current;
}

export function subscribeTheme(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function setTheme(theme: Theme): void {
  current = theme;
  saveTheme(browserStorage(), theme);
  applyTheme(document.documentElement, theme);
  listeners.forEach((listener) => listener());
}

export function toggleTheme(): void {
  setTheme(current === "dark" ? "light" : "dark");
}

/** At startup: the store takes the saved choice, and the page attribute agrees with it. */
export function initTheme(): void {
  current = readTheme(browserStorage());
  applyTheme(document.documentElement, current);
}
