// PreToolUse hook: blocks any change to a .env file, whether through Claude's
// file tools or a shell command that writes, moves or deletes one.
import { readFileSync } from "node:fs";

// ".env" as a whole path segment: not .env.example, .envrc or my.env.
const ENV_FILE = /(^|[\s'"`=/\\>])\.env($|[\s'"`;|&)<>])/;
const SHELL_WRITES = [
  />{1,2}\s*\S*\.env\b/, // redirection: > .env, >> ./.env
  /\b(tee|sed|perl|cp|mv|rm|touch|truncate|dd|ln|install|chmod|unlink|python3?|node)\b/,
  /\b(Set|Add|Clear)-Content\b|\bOut-File\b|\b(New|Remove|Copy|Move|Rename)-Item\b/i,
];

function editsEnvFile({ tool_name: tool, tool_input: input = {} }) {
  if (tool === "Bash" || tool === "PowerShell") {
    const command = input.command ?? "";
    return ENV_FILE.test(command) && SHELL_WRITES.some((write) => write.test(command));
  }
  const file = input.file_path ?? input.notebook_path ?? "";
  return file.split(/[\\/]/).pop() === ".env";
}

const input = JSON.parse(readFileSync(0, "utf8") || "{}");
if (editsEnvFile(input)) {
  console.log(
    JSON.stringify({
      hookSpecificOutput: {
        hookEventName: "PreToolUse",
        permissionDecision: "deny",
        permissionDecisionReason:
          ".env holds local secrets and is off limits to Claude. Ask the user to change it themselves.",
      },
    }),
  );
}
