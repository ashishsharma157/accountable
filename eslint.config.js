import js from "@eslint/js";
import jsxA11y from "eslint-plugin-jsx-a11y";
import reactHooks from "eslint-plugin-react-hooks";
import globals from "globals";
import tseslint from "typescript-eslint";

export default tseslint.config(
  {
    ignores: [
      "**/node_modules/",
      "**/dist/",
      "**/coverage/",
      "test-results/",
      "playwright-report/",
      "course/",
    ],
  },
  {
    files: [
      "frontend/**/*.{ts,tsx}",
      "e2e/**/*.ts",
      "scripts/**/*.mjs",
      ".claude/hooks/*.mjs",
      "eslint.config.js",
    ],
    extends: [js.configs.recommended, ...tseslint.configs.recommended],
    rules: {
      complexity: ["error", 15],
    },
  },
  {
    files: ["frontend/src/**/*.{ts,tsx}"],
    extends: [reactHooks.configs.flat.recommended, jsxA11y.flatConfigs.recommended],
    languageOptions: { globals: globals.browser },
    rules: {
      // Off by the user's decision: it only warns that the React Compiler can't optimise
      // TanStack Table, and this app doesn't use the React Compiler.
      "react-hooks/incompatible-library": "off",
    },
  },
  {
    files: [
      "frontend/*.config.ts",
      "e2e/**/*.ts",
      "scripts/**/*.mjs",
      ".claude/hooks/*.mjs",
      "eslint.config.js",
    ],
    languageOptions: { globals: globals.node },
  },
);
