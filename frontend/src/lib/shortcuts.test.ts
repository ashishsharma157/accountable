import { createKeyMatcher, isTypingTarget, SEQUENCE_TIMEOUT, SHORTCUTS } from "./shortcuts";

test("no two shortcuts share keys, and every one has a label and a group", () => {
  const seen = new Set<string>();
  for (const s of SHORTCUTS) {
    const sig = s.keys.join(s.join);
    expect(seen.has(sig), sig).toBe(false);
    seen.add(sig);
    expect(s.label.length).toBeGreaterThan(3);
    expect(s.group).toBeTruthy();
  }
  // A single-key shortcut must not also start a sequence.
  const firsts = new Set(SHORTCUTS.filter((s) => s.sequence).map((s) => s.sequence![0]));
  for (const s of SHORTCUTS) if (s.key && !s.inFields) expect(firsts.has(s.key)).toBe(false);
  // Every row of spec §3.11 is there.
  for (const id of [
    "search",
    "search-k",
    "new-organization",
    "new-contact",
    "new-deal",
    "new-activity",
    "go-home",
    "go-organizations",
    "go-contacts",
    "go-deals",
    "go-pipeline",
    "focus-search",
    "edit",
    "log",
    "toggle-theme",
    "save",
    "close",
    "help",
  ]) {
    expect(
      SHORTCUTS.some((s) => s.id === id),
      id,
    ).toBe(true);
  }
});

test("single-key shortcuts are ignored inside an input, a textarea or a picker", () => {
  const input = document.createElement("input");
  const textarea = document.createElement("textarea");
  const checkbox = Object.assign(document.createElement("input"), { type: "checkbox" });
  const picker = document.createElement("div");
  picker.setAttribute("cmdk-root", "");
  const inner = document.createElement("div");
  picker.appendChild(inner);
  const combo = document.createElement("button");
  combo.setAttribute("role", "combobox");
  const editable = document.createElement("div");
  editable.contentEditable = "true";
  document.body.append(input, textarea, checkbox, picker, combo, editable);
  expect(isTypingTarget(input)).toBe(true);
  expect(isTypingTarget(textarea)).toBe(true);
  expect(isTypingTarget(inner)).toBe(true);
  expect(isTypingTarget(combo)).toBe(true);
  expect(isTypingTarget(checkbox)).toBe(false);
  expect(isTypingTarget(document.body)).toBe(false);
  expect(isTypingTarget(document.createElement("button"))).toBe(false);
});

test("G then P and N then D, within the wait", () => {
  const m = createKeyMatcher();
  expect(m.press("g", 0)).toBeNull();
  expect(m.waiting).toBe("g");
  expect(m.press("p", 500)).toBe("go-pipeline");
  expect(m.press("N", 1000)).toBeNull(); // Shift-held capitals count too
  expect(m.press("D", 1100)).toBe("new-deal");
});

test("a sequence times out after the wait", () => {
  const m = createKeyMatcher();
  m.press("g", 0);
  expect(m.press("p", SEQUENCE_TIMEOUT + 1)).toBeNull();
  m.press("n", 5000);
  expect(m.press("d", 5000 + SEQUENCE_TIMEOUT)).toBe("new-deal"); // exactly at the limit still counts
});

test("single keys, and a wrong second key starts over", () => {
  const m = createKeyMatcher();
  expect(m.press("/", 0)).toBe("search");
  expect(m.press("?", 0)).toBe("help");
  expect(m.press("f", 0)).toBe("focus-search");
  expect(m.press("e", 0)).toBe("edit");
  expect(m.press("l", 0)).toBe("log");
  expect(m.press("k", 0)).toBeNull(); // Ctrl+K only
  m.press("g", 0);
  expect(m.press("x", 10)).toBeNull();
  expect(m.press("p", 20)).toBeNull();
  m.press("g", 30);
  expect(m.press("e", 40)).toBeNull(); // not an edit: it was the end of a failed sequence
});

test("T switches between light and dark mode, and is listed in the panel", () => {
  expect(createKeyMatcher().press("t", 0)).toBe("toggle-theme");
  expect(createKeyMatcher().press("T", 0)).toBe("toggle-theme");
  expect(SHORTCUTS.map((s) => s.label)).toContain("Switch between light and dark mode");
});

test("T as the second key of an unknown G or N sequence doesn't switch the mode", () => {
  const m = createKeyMatcher();
  m.press("g", 0);
  expect(m.press("t", 10)).toBeNull();
  m.press("n", 20);
  expect(m.press("t", 30)).toBeNull();
});
