// Stop hook: runs `npm run check:quick` when Claude finishes a turn and, if it
// fails, sends the failure back to Claude to fix. It blocks only once per turn:
// when Claude is already continuing because of this hook (stop_hook_active),
// it lets Claude stop, so it can never loop.
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { stripVTControlCharacters } from "node:util";

const MAX_LINES_PER_CHECK = 60;

// check.mjs prints "=== <check> ===" before each check and "Failed: a, b" at
// the end; keep only the failed checks' output, so the reason stays short.
function failedSections(output) {
  const failedLine = output.match(/^Failed: (.*)$/m);
  if (!failedLine) return output.split("\n").slice(-MAX_LINES_PER_CHECK).join("\n");
  const failed = new Set(failedLine[1].split(", "));
  const sections = output.split(/^=== (.+) ===$/m).slice(1);
  const kept = [];
  for (let i = 0; i < sections.length; i += 2) {
    if (!failed.has(sections[i])) continue;
    const lines = sections[i + 1].trim().split("\n").slice(-MAX_LINES_PER_CHECK);
    kept.push(`=== ${sections[i]} ===\n${lines.join("\n")}`);
  }
  return `${kept.join("\n\n")}\n\n${failedLine[0]}`;
}

const input = JSON.parse(readFileSync(0, "utf8") || "{}");
if (input.stop_hook_active) process.exit(0);

const result = spawnSync("npm run check:quick", {
  cwd: process.env.CLAUDE_PROJECT_DIR ?? process.cwd(),
  shell: true,
  encoding: "utf8",
  maxBuffer: 64 * 1024 * 1024,
});
if (result.status === 0) process.exit(0);

const output = failedSections(stripVTControlCharacters(`${result.stdout}${result.stderr}`));
const reason = `npm run check:quick failed. Fix what it reports (without weakening any rule), then finish.\n\n${output}`;
console.log(JSON.stringify({ decision: "block", reason }));
