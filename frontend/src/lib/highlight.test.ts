import { highlightParts } from "./highlight";

const marked = (t: string, q: string) =>
  highlightParts(t, q)
    .map((p) => (p.match ? `[${p.text}]` : p.text))
    .join("");

test("case is ignored and the original case is kept", () => {
  expect(marked("Maria Lopez", "mar")).toBe("[Mar]ia Lopez");
  expect(marked("Anna Hanna", "ANN")).toBe("[Ann]a H[ann]a");
});

test("special characters are matched literally", () => {
  expect(marked("C++ (beta) team", "c++")).toBe("[C++] (beta) team");
  expect(marked("a.b.c", ".")).toBe("a[.]b[.]c");
  expect(marked("Cost $5 [est]", "$5 [")).toBe("Cost [$5 []est]");
});

test("no match, empty query and empty text", () => {
  expect(marked("Acme", "zz")).toBe("Acme");
  expect(marked("Acme", "  ")).toBe("Acme");
  expect(highlightParts("", "a")).toEqual([]);
});
