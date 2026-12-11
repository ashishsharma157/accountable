import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

// Spec §9.2: every colour is a token in tokens.css, so dark mode can switch them all in one place.
const SRC = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const ALLOWED = new Set([path.join(SRC, "styles", "tokens.css"), fileURLToPath(import.meta.url)]);
const COLOUR_LITERAL = /#(?:[0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{3,4})\b|\brgba?\(/gi;

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return sourceFiles(full);
    return /\.(css|ts|tsx)$/.test(entry.name) ? [full] : [];
  });
}

test("no file under src other than tokens.css contains a colour literal", () => {
  const found = sourceFiles(SRC)
    .filter((file) => !ALLOWED.has(file))
    .flatMap((file) =>
      [...readFileSync(file, "utf8").matchAll(COLOUR_LITERAL)].map(
        (m) => `${path.relative(SRC, file)}: ${m[0]}`,
      ),
    );
  expect(found).toEqual([]);
});

test("the check finds hex and rgb colours", () => {
  const sample = "a { color: #fff; background: #04232E; border-color: rgba(0, 0, 0, 0.1) }";
  expect(sample.match(COLOUR_LITERAL)).toEqual(["#fff", "#04232E", "rgba("]);
});
