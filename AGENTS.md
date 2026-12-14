# Accountable

SIDENOTE: this repo is part of a course by Ed Donner. If the student needs help, read `course/for_agents/`

## Where to find things

- `docs/spec.md`: read this first. It describes the whole product as it stands today, and it is the authority on what the product does.
- `docs/TECH_STACK.md`: the stack
- `docs/STANDARDS.md`: the coding standards; follow them in all code and tests
- `docs/STATUS.md`: what's done so far
- `docs/REVIEW.md`: how changes are reviewed

## Changes

- Each change has its own folder, `docs/changes/<branch name>/`, named after its git branch (for example `docs/changes/mvp/`). It holds the change's `intent.md` (what the change is for) and `plan.md` (how it will be built).
- Read only the current change's folder: the one for the branch you're on. Other folders are the history of finished changes; don't read them for guidance, as `spec.md` already describes what they built.
- At Deploy, after the review fixes and before the merge, follow `docs/IMPROVE.md` to improve the harness.
- When a change alters what the product does or how it's built, update `docs/spec.md` in the same change, so it keeps describing the product as it is.

## Colours

- Pick a colour token by its role, not because its value is the one you want today: text on a bright fill is `--on-bright`, text on Cerulean or Raspberry is `--on-accent`, a surface is `--panel` or `--raised`. A token picked by value looks right in light mode and breaks in dark mode, when only some values change. The tokens and their roles are in `docs/spec.md` §9.2.

## Testing

- `npm test` runs every test: backend unit tests (pytest), frontend unit tests (Vitest), then the end-to-end tests (Playwright, in Chrome). It stops at the first suite that fails and exits non-zero; it ends with "All tests passed." only when all of them pass.
- It needs nothing else running: the end-to-end tests start the app themselves, on their own ports and database.
- Run `npm run check` before you call a piece of work done, and fix any failure rather than skipping it. It runs the formatting, lint, complexity, type and secrets checks, then `npm test` (with unit test coverage of at least 80%). `npm run check:quick` is the same without the end-to-end tests, for quicker feedback while you work; `npm run format` fixes the formatting.
- Hooks run some of this for you: a git pre-commit hook (lefthook) formats the staged files, then runs lint, types and gitleaks. In Claude Code, `npm run check:quick` runs when you finish a turn and any failure is sent back to you once to fix, and edits to `.env` are blocked.
- Fix what the checks find; don't weaken or silence a rule (no disable comments, `noqa` or ignores). If a rule doesn't suit the project, ask the user first.
- One suite at a time: `npm run test:api`, `npm run test:web`, `npm run test:e2e`.

Update `docs/STATUS.md` when you finish a piece of work
