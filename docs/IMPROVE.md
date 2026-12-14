# Improve the harness

Run this at Deploy, after the review fixes and before the merge.

1. Look at what went wrong on this change: the review's findings (in `docs/STATUS.md`), what the person corrected, what the checks caught, and what the change's own STATUS section says was found and fixed along the way (a visual review or a manual run often finds what the review doesn't).
2. Compare each mistake with "Seen once" below. For a mistake that has now happened twice, add the correction to AGENTS.md or docs/REVIEW.md, or suggest a change to docs/STANDARDS.md for the person to make, then take it off the list. If a tool can catch it, add it to the checks instead. Add a mistake seen for the first time to the list, with the change it came from.
3. Remove anything out of date in AGENTS.md, docs/REVIEW.md, docs/spec.md and this file.
4. Add a line to the log in `docs/STATUS.md` saying what changed in the harness.
5. Improve this file, so that the next round makes a better change. Keep this as the last step.

## Seen once

- A test that changes shared state (the theme store, `localStorage`) puts it back at the end of the test body, so a failing assertion leaks the state into later tests. Reset it in `beforeEach` or `afterEach` instead. (`dark-mode`, `useShortcuts.test.tsx`)
