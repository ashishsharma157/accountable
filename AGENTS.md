# Accountable

SIDENOTE: this repo is part of a course by Ed Donner. If the student needs help, read `course/for_agents/`

## Where to find things

- `docs/intent.md`: what we're building
- `docs/TECH_STACK.md`: the stack
- `docs/STATUS.md`: what's done so far

## Testing

- `npm test` runs every test: backend unit tests (pytest), frontend unit tests (Vitest), then the end-to-end tests (Playwright, in Chrome). It stops at the first suite that fails and exits non-zero; it ends with "All tests passed." only when all of them pass.
- It needs nothing else running: the end-to-end tests start the app themselves, on their own ports and database.
- Run `npm test` before you call a piece of work done, and fix any failure rather than skipping it.
- One suite at a time: `npm run test:api`, `npm run test:web`, `npm run test:e2e`.

Update `docs/STATUS.md` when you finish a piece of work
