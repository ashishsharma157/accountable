import {
  applyTheme,
  getTheme,
  initTheme,
  readTheme,
  saveTheme,
  setTheme,
  subscribeTheme,
  THEME_KEY,
  toggleTheme,
} from "./theme";

function memoryStorage(value: string | null = null) {
  const items = new Map<string, string>(value === null ? [] : [[THEME_KEY, value]]);
  return {
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, v: string) => void items.set(key, v),
  };
}

const brokenStorage = {
  getItem: () => {
    throw new Error("storage is blocked");
  },
  setItem: () => {
    throw new Error("storage is blocked");
  },
};

beforeEach(() => {
  setTheme("light");
  localStorage.clear();
});

test("with nothing stored, the theme is light", () => {
  expect(readTheme(memoryStorage())).toBe("light");
  expect(readTheme(null)).toBe("light");
});

test("a stored dark gives dark and a stored light gives light", () => {
  expect(readTheme(memoryStorage("dark"))).toBe("dark");
  expect(readTheme(memoryStorage("light"))).toBe("light");
});

test("an unknown stored value gives light", () => {
  expect(readTheme(memoryStorage("blue"))).toBe("light");
  expect(readTheme(memoryStorage(""))).toBe("light");
});

test("storage that throws gives light, and saving to it doesn't throw", () => {
  expect(readTheme(brokenStorage)).toBe("light");
  expect(() => saveTheme(brokenStorage, "dark")).not.toThrow();
});

test("saveTheme writes accountable.theme", () => {
  const storage = memoryStorage();
  saveTheme(storage, "dark");
  expect(storage.getItem("accountable.theme")).toBe("dark");
});

test("applyTheme sets data-theme for dark and removes it for light", () => {
  const root = document.createElement("html");
  applyTheme(root, "dark");
  expect(root.getAttribute("data-theme")).toBe("dark");
  applyTheme(root, "light");
  expect(root.hasAttribute("data-theme")).toBe(false);
});

test("toggleTheme flips the theme, saves it, applies it and tells subscribers", () => {
  const listener = vi.fn();
  const unsubscribe = subscribeTheme(listener);

  toggleTheme();
  expect(getTheme()).toBe("dark");
  expect(localStorage.getItem(THEME_KEY)).toBe("dark");
  expect(document.documentElement.getAttribute("data-theme")).toBe("dark");
  expect(listener).toHaveBeenCalledTimes(1);

  toggleTheme();
  expect(getTheme()).toBe("light");
  expect(localStorage.getItem(THEME_KEY)).toBe("light");
  expect(document.documentElement.hasAttribute("data-theme")).toBe(false);

  unsubscribe();
  toggleTheme();
  expect(listener).toHaveBeenCalledTimes(2);
});

test("initTheme takes the saved choice and applies it", () => {
  localStorage.setItem(THEME_KEY, "dark");
  initTheme();
  expect(getTheme()).toBe("dark");
  expect(document.documentElement.getAttribute("data-theme")).toBe("dark");
});
