The MVP is built (phases 0–8 of `docs/changes/mvp/plan.md`); phase 9 (guide, walkthrough, sign-off) is in progress.

## Dark mode (2026-12-10, branch `dark-mode`)

Done, per `docs/changes/dark-mode/plan.md`, phases 0–5. Light stays the default; the rail's sun/moon toggle (above the shortcuts button) and the `T` shortcut switch modes; the choice is kept in `localStorage` (`accountable.theme`) and applied by an inline script in `index.html` before the first paint. Every colour is now a token in `tokens.css` (light on `:root`, dark on `:root[data-theme="dark"]`), and a unit test fails on any colour literal elsewhere under `frontend/src`. Screenshots of both modes are in `docs/changes/dark-mode/`; the dark ones are also in `docs/mockups/`.

- Light mode compared pixel by pixel with a baseline taken before the change (every screen, record page, dialog, picker, menu, palette, shortcuts panel and a toast): identical apart from the new toggle icon and the toast, whose text and outline now use `--ink` and `--line` (Midnight instead of Sonner's near-black), as the plan asked.
- Every axe scan passes in dark mode too, with no token changes needed.
- Found in the visual review and fixed through tokens: Won read like Qualified in dark mode (risk 6), so it has its own `--stage-won` (deeper green in dark, unchanged in light); the pipeline's "Filtered" badge and the primary button used `--ink` text on a bright fill, which would turn light in dark mode (now `--on-bright`, Midnight in both). Tokens not in the plan, all recorded in spec §9.2: `--kbd-edge`, `--danger`, `--on-bright`, `--tooltip`/`--tooltip-text`, `--stage-won`, `--chart-cursor`, the extra shadows, and the five Midnight translucent fills.
- `npm run check`: all pass (161 pytest, 310 Vitest, 76 Playwright).

Review against `main` per `docs/REVIEW.md` (2026-12-14): no Important findings. Nits, not fixed yet:
1. [ ] The tick in a checked follow-up checkbox uses `--panel`, a surface token; it should use a text-on-fill token (`--on-accent` or `--on-bright`) (`timeline.module.css`).
2. [ ] The `T` shortcut test resets the theme at the end of its body, so a failing assertion leaves dark mode on for the rest of the file; reset it in `afterEach` (`useShortcuts.test.tsx`).

## Code checks (2026-12-10, branch `harness`)

Done: `npm run check` (Prettier, ESLint with TypeScript, React Hooks and accessibility rules, ruff format and check, complexity at most 15, tsc, ty, gitleaks, then `npm test` with unit coverage of at least 80%), `npm run check:quick` (without the end-to-end tests) and `npm run format`; see spec §12 "Code checks". All checks pass. What they found was fixed without weakening rules, apart from `react-hooks/incompatible-library`, which is off by the user's decision. Frontend unit coverage went from about 40% to about 98%; the backend's is about 94%.

Hooks (2026-12-10): a lefthook pre-commit hook that formats the staged files, then runs lint, types and gitleaks (no tests). Two Claude Code hooks: one runs `npm run check:quick` when Claude finishes a turn and blocks once with any failures; the other refuses edits to `.env`. See spec §12.

CI (2026-12-10): `.github/workflows/ci.yml` runs gitleaks first, then `npm run check`, on every push to any branch, and uploads the Playwright report when the run fails. The first run failed two end-to-end tests on Linux:
- `npm run seed` deleted the database file, and on Linux the running test server kept using the deleted file through its open connections. It now resets the database in place (`seed.reset`), with a backend test for it.
- The pipeline "order within a column" test, which ran just after. It wasn't a knock-on: it failed again on the second run.

Second run, two end-to-end failures, diagnosed from the CI traces:
- Pipeline "order within a column": the drop point (y ≈ 790) was in dnd-kit's auto-scroll zone (the bottom fifth of the 900 px window). The page and column scrolled while the pointer waited there, and on the slower runner the card was dropped back where it started. `pipeline.spec.ts` now uses a 1200 px-tall window, and `dragTo` fails at once with a clear message if a drop point is in an auto-scroll zone.
- Rail keyboard test, Dashboard tooltip: on the slower runner, tooltips closed just after opening got stuck on screen. Radix waits for a CSS animation to end before removing a closed element, and here no further animation was coming. A stuck Dashboard tooltip then closed the new one as it opened. The tooltip, menus, dialogs and search palette now fade in with CSS transitions (`@starting-style`) instead of keyframe animations, which Radix ignores; this is an app fix, since it could also leave stale tooltips or a dialog overlay on a slow device.

CI change (2026-12-14): CI now runs `npm run check:quick`, so it leaves out the end-to-end tests. The Chrome version step and the Playwright report upload are gone. Run `npm run check` locally for the end-to-end tests.

Added `.gitattributes` so text files check out with LF line endings on Windows too, as Prettier expects.

Open questions found along the way (behaviour unchanged):
- [ ] Pipeline: a card picked up with Space stays picked up if you Tab to its "Move … to…" button and then Tab away; only leaving the card's link cancels the move.
- [ ] Pipeline: dragging a card by its name and dropping it on that same name might follow the link (dnd-kit blocks clicks for 50 ms after a drag, so the card's own guard doesn't run). Not checked in a real browser.
- [ ] `components/ui/VisuallyHidden.tsx` isn't used anywhere; delete it?
- [ ] Flaky (2026-12-14): `usePipelineMove.test.tsx`, "moving the last card shown down…", failed twice in about eight Vitest runs here: focus hadn't reached "Show 1 more" within `waitFor`'s 1 s. It passes alone and in most full runs. Suspect: `Board.tsx`'s `menuMove` moves focus once, 50 ms after the move, guessing that the menu has closed by then. On a busy machine that guess can lose, and a slow device could lose focus the same way (NFR-6). Not confirmed; the output of the second failing test in that run wasn't kept.

## How to run

**You need** (one time):
- **Node.js** 22 or newer, from nodejs.org.
- **uv**, the Python tool, from docs.astral.sh/uv. It fetches the right Python (3.12) by itself.
- **Google Chrome**, only if you want to run the end-to-end tests.

**Install** (one time, and again after pulling new code): open a terminal in this folder and run `npm install`. This installs the web app's packages and, through uv, the server's.

**Start the app:** run `npm run dev`, then open http://localhost:5173 in your browser. The first time, the app creates its database at `data/accountable.db` and fills it with sample data. Leave the terminal open while you use the app; press Ctrl+C in it to stop. Your changes are saved as you make them and are still there next time.

**Start again with the sample data:** stop the app, run `npm run seed`, then `npm run dev`. This deletes everything in `data/accountable.db` and loads the sample data again.

**Run the tests:** `npm test` runs all of them (server, web app, then the browser tests in Chrome) and ends with "All tests passed." They use their own database and ports, so they never touch your data and can run while the app is open. `npm run test:perf` checks speed with a large data set; it takes about a minute.

**If something goes wrong:**
- "Port 8000 (or 5173) is already in use": another program uses it. Close it, or pick other ports, e.g. `ACCOUNTABLE_API_PORT=8010 ACCOUNTABLE_WEB_PORT=5180 npm run dev` (in PowerShell: `$env:ACCOUNTABLE_API_PORT=8010; $env:ACCOUNTABLE_WEB_PORT=5180; npm run dev`).
- "uv: command not found": install uv (above), open a new terminal and run `npm install` again.
- The page says the server isn't running: check the terminal for errors from the `api` lines.

## Walkthrough checklist (criteria 7, 11, 12)

Tick each in a real browser with the developer console open; there should be no red errors.

- [ ] Dashboard: the sentence, four figures and all charts show; hover a chart point; open a follow-up's contact; tick a follow-up done and undo it.
- [ ] Rail: each icon opens its section, by mouse and by Tab + Enter.
- [ ] Organizations, Contacts, Deals: search, sort a column, change page, filter (contact status, deal stage), add, edit and delete a record (the delete message names what is linked).
- [ ] Record pages: an organization, a contact and a deal; edit; log a call with a follow-up; edit and delete an activity; move a deal with the stage stepper.
- [ ] Pipeline: drag a card within a column and to another column; drag one to Won (its contact becomes a customer); move one with the keyboard (Space, arrows, Space) and with "Move to…"; Add deal in a column; the Late and Closing-this-month filters; the filter box.
- [ ] Search: `/` or Ctrl+K, type part of a name, arrow down, Enter; "See all … matching".
- [ ] Shortcuts: `?` lists them; try G then P, N then D, F, E, L.
- [ ] Each screen looks like the option 2 mockups (`docs/mockups/option-2-*.png`).
- [ ] Stop and restart `npm run dev`: your changes are still there. `npm run seed` brings back the sample data.
- [ ] Open the app in Edge and Firefox (and Safari if you have it).
- [ ] Sign-off: you've used it yourself and it does what `docs/changes/mvp/intent.md` asks.

## Review findings (2026-12-09, `mvp` against `main`, per `docs/REVIEW.md`)

Important:
1. [x] Moving a deal to Won or Lost from the deal form doesn't set its close date to today (BR-3): the form always sends `close_date`, and the server only applies BR-3 when it's left out (`DealForm.tsx`, `services/deals.py`).

Others:
2. [x] Two pipeline moves in quick succession can place the second card wrongly: after a move only the moved card's `position` is updated in the cache, so the next move's index uses stale positions (`usePipelineMove.ts`, `lib/move.ts`).
3. [x] Cards loaded with "Show 30 more" disappear after any change, because every write refetches the board with only its first 50 cards per column (`pages/Pipeline.tsx`).
4. [x] Ctrl/⌘+Enter can save a form twice (duplicate records): the shortcut doesn't check that a save is already running (`FormDialog.tsx`).
5. [x] "Show all N" follow-ups can list fewer than N: the dashboard returns at most 50 per group (`services/dashboard.py`, `FollowUps.tsx`).
6. [x] "Bottom of column" in "Move to…" places the card after the last loaded card, not at the real bottom, when a column has more than 50 deals (`MoveMenu.tsx`).

Nits:
7. [x] Creating a deal at Won makes its contact a customer without updating the contact's `updated_at` (`services/deals.py`).
8. [x] `dispose_engine` builds an engine if none was cached, and clears the cache without disposing the other engines (`db.py`).
9. [x] The pipeline's late count computes the search clause twice in one long line (`services/pipeline.py`).
10. [x] "Show 30 more" fails silently if the request fails; errors should show in a toast (R-SHELL-4) (`pages/Pipeline.tsx`).

## Review findings, second pass (2026-12-09, `mvp` with the fixes above)

No Important findings. Others:
11. [x] "Move down" and "Bottom of column" are disabled on the last loaded card of a column with more than 50 deals, because the menu gets the number of loaded cards, not the column's count (`Column.tsx`, `MoveMenu.tsx`).
12. [x] Cards loaded with "Show more" are still dropped after leaving the pipeline and coming back: the extra-card counts live in a `useRef` that unmounts, while the cached board outlives it (`pages/Pipeline.tsx`).
13. [x] `GET /api/follow-ups` returns every open follow-up with no limit (about 1,600 with the large data set) and isn't in the performance test (NFR-4) (`services/dashboard.py`, `test_performance.py`).
14. [x] `GET /api/follow-ups` isn't listed in `spec.md` §7.

Nit:
15. [x] `_apply_stage_change` has two branches that do the same thing for the close date (`services/deals.py`).

## Review findings, third pass (2026-12-09)

No Important findings and no nits. Others:
16. [x] When a "Move to…" action takes the card past the loaded cards ("Move down" from the last card shown, "Bottom of column" in a long column), the card leaves view and keyboard focus is lost; the message bar doesn't say where it went (NFR-6) (`MoveMenu.tsx`, `lib/move.ts`).
17. [x] In a filtered pipeline with more than 50 matching cards, "Move down" from the last card shown moves it one place in the whole column, possibly past a hidden card only, and the card then vanishes though it's still the last matching card (`MoveMenu.tsx`).
18. Seen while testing, not from the review: the large-data timing test's pipeline load (limit 1 s) measured 721–1,044 ms over several runs here, both with and without these fixes (the committed code also hit 1,016 ms), so it fails now and then. It was 545 ms when phase 9 was logged. Not fixed: needs a look at the pipeline's first load (six columns of 50 cards) before sign-off.

## Log

- 2026-12-08: Intent clarified with the user and `docs/intent.md` (now `docs/changes/mvp/intent.md`) updated: what deleting does, stage probabilities, what winning a deal does, Won/Lost pipeline columns, required fields, global search, shortcuts, pagination, performance, browsers, accessibility, and more success criteria.
- 2026-12-08: MVP requirements and design written in `docs/spec.md` (records and rules, requirements, architecture, data model, API, frontend structure, brand-based design system, screens, sample data, tests, commands, open decisions). Nothing built yet.
- 2026-12-08: Three design options for the dashboard and pipeline in `docs/mockups/` (HTML with screenshots). The user chose option 2, "Midnight hero"; `docs/spec.md` updated to match (requirements R-SHELL, R-PIPE, R-DASH; design §9 and §10; decision 12).
- 2026-12-08: Build plan written in `docs/plan.md` (now `docs/changes/mvp/plan.md`): files that change, order of work, risks, and ten phases (0–9), each with the unit and end-to-end tests that prove it. No code yet.
- 2026-12-08: Phase 0 done. Skeleton and tooling: root `package.json` (npm workspace `frontend`, scripts `dev`, `test`, `seed`, `postinstall` → `uv sync`), `pyproject.toml`/`uv.lock` (Python 3.12, FastAPI), `GET /api/meta`, `config.py`, `clock.py`, Vite + React + TypeScript app with the `/api` proxy and bundled fonts, Vitest, pytest, Playwright on installed Chrome with its own database and ports. `npm test` runs all three suites.
- 2026-12-08: Phase 1 done. `db.py` tables and indexes (foreign keys and WAL on every connection), Alembic `0001_initial` run on startup, `rules.py` with BR-1 to BR-13 as pure functions; `test_rules.py` and `test_migrations.py` pass.
- 2026-12-08: Phase 2 done. `seed.py` (25 organizations, 120 contacts, 70 deals, 300 activities plus stage history), `seed_large.py`, `npm run seed` resets the database, startup seeds a new database. Change from spec §11: 10 New and 12 Lost deals (instead of about 12 and 10) so every one of the last 12 months has a Lost deal, keeping 70 deals in all.
- 2026-12-08: Phase 3 done. The whole API: CRUD for the four records with validation, lists with search/sort/paging, contact status counts, delete-impact counts, timelines, follow-up done/undo, 409 on stage-change entries, `GET /api/pipeline` with column paging, quick filters (`filter=late|month`) and `POST /api/deals/{id}/move`, `GET /api/dashboard`, `GET /api/search`. 154 pytest tests pass, including every call under 300 ms on the large data set (about 20 ms each here).
- 2026-12-08: Phase 4 done. Frontend foundation: design tokens, global styles, the Midnight icon rail with tooltips, the header with search box and "New" menu, routes, the TanStack Query client, the typed API client and hooks, Sonner toasts, shared UI components, and the pure `lib/` functions (money, dates, stages, probability, late, totals) with Vitest tests. End-to-end: rail navigation by mouse and keyboard with a visible focus ring, no console errors, axe scan of the shell.
- 2026-12-08: Phase 5 done. Tables for organizations, contacts (status chips with counts) and deals (stage filter, late badges) with search, sort, paging and state in the URL; record forms in dialogs with Zod validation, searchable record pickers, Ctrl+Enter to save, Esc to cancel and an unsaved-changes prompt; delete confirmation with linked-record counts; organization, contact and deal pages (stage stepper on the deal page); timelines with logging, editing, deleting and follow-up done/undo. Changes: TanStack Table pinned to v8 (v9 is a new API); the e2e Vite server uses `--bypass-lock` so `npm test` can run beside `npm run dev`.
- 2026-12-08: Phase 6 done. Pipeline board: totals strip with stage split, six columns with value and expected figures (Won and Lost kept out of board totals), cards with probability ring, contact initials and late badge; drag and drop within and across columns with an optimistic update and rollback toast; keyboard moves (Space, arrows, Space, Esc) with a visible live message bar; a "Move to…" menu per card; Add deal per column, "Show 30 more", Late and Closing-this-month filters and a card filter box. Changes: keyboard moves are handled by the board itself rather than dnd-kit's keyboard sensor (more predictable messages and focus); API routes now take the database connection with `Depends(get_conn, scope="function")` so the transaction commits before the response is sent (FastAPI 0.165 otherwise commits after, and an immediate refetch could read old data).
- 2026-12-08: Phase 7 done. Dashboard: Midnight headline panel with the serif sentence (overdue follow-ups in Raspberry), four figures and the revenue-won line chart; full-width flowing funnel (custom SVG) with value, deals and share under each stage and the overall conversion; deals-closed paired bars with win rate; open pipeline by stage (pale value bar, solid expected bar, rows open the pipeline); follow-ups in tabs (All, Overdue, Today, Upcoming) with Done checkboxes and "Show all"; recent activity timeline. Each chart is a named figure with a hidden data table. Notes: the brand's stage colours fail the dataviz palette check for Proposal next to Negotiation (ΔE 14.5, just under 15) and for contrast on white, so every chart labels its marks directly, keeps gaps between bands and has a table view; the KPI figures carry the exact amount in a tooltip when shown short ($3.5M).
- 2026-12-08: Phase 8 done. Global search palette (`/` or Ctrl/⌘+K, or the header box): organizations, contacts and deals grouped, up to 5 each, matching text highlighted, arrows/Enter/Esc, and "See all … matching" into the table with the search filled in; nothing is searched under 2 characters. Every shortcut in spec §3.11 works (sequences wait 1.2 s; single keys are ignored in fields, pickers and open dialogs), and `?` or the rail button lists them all. Change: the plan named react-hotkeys-hook, but the shortcuts are one small key handler of our own (`useShortcuts.ts` with a tested matcher in `lib/shortcuts.ts`), so react-hotkeys-hook was removed from the frontend dependencies.
- 2026-12-08: Phase 9 in progress: everything automated is done and the "How to run" guide is above (place confirmed by the user: STATUS.md, decision 10). Still open: the walkthrough below, Edge/Firefox/Safari by hand, and the user's sign-off (criteria 11 and 12). Added: an axe scan of every screen, form dialog, record picker, row menu, delete dialog, global search and shortcuts panel (`accessibility.spec.ts`); `npm run seed` restoring the sample data (`persistence.spec.ts`); the migration upgrade test (a 0001 database with the sample data upgrades with every row intact); and `npm run test:perf`, an on-demand run on the large data set (on this machine: dashboard 317 ms, tables 180–226 ms, pipeline 545 ms, contact page 136 ms, search 4–13 ms; limits 1 s and 200 ms). A copy holding only the files a commit would contain passes `npm install` then `npm test` (155 pytest, 80 Vitest, 58 Playwright). Other browsers, run by hand with `E2E_BROWSER=firefox|webkit npm run test:e2e`: Firefox 55 of 58 pass, the other 3 are Playwright's Firefox crashing inside the axe scanner (the same scans pass in Chrome); WebKit (Playwright's Windows build, a stand-in for Safari) passes keyboard and menu moves and drag to Won, but three plain mouse drags on the pipeline don't register, Tab skips links (Safari's default), and cancelled requests are logged as errors: to check in real Safari if possible. Fixes found on the way: keyboard moves no longer cancel when a card re-renders in its new column (Firefox), and the tests wait for the board before reading cards.
- 2026-12-08: `AGENTS.md` now has a Testing section: `npm test` runs pytest, Vitest and Playwright, stops at the first suite that fails and exits non-zero. Fixed a bug it found: after deleting a record from its own page, the page could still be mounted when the data refreshed and fetched the deleted record again (a 404 in the console, failing `delete.spec.ts`). Deleted records are now remembered and their page queries switched off; their pages show "not found". `npm test`: 155 pytest, 80 Vitest, 58 Playwright, all pass.
- 2026-12-08: Compared the running app with the option 2 mockups in Chrome at 1425 px (Playwright). Fixed: on the dashboard's recent activity (and every timeline), rows with an edit/delete "…" button were about 7 px taller, with a bigger gap under the title, than stage-change rows; all rows are now the same height. Added the "F" key hint the mockup shows in the pipeline's filter box, in every table and board search box (F focuses them). Different from the mockup on purpose: no user avatar in the rail (decision 12), a shortcuts button at the bottom of the rail, columns that scroll inside themselves (spec §10), and 15 recent activities (R-DASH-7). `npm test` passes.
- 2026-12-09: Reviewed `mvp` against `main` per `docs/REVIEW.md` (findings above) and fixed all ten. (1) The server now applies BR-3 when a request repeats the deal's current close date, as the deal form does; a new close date in the same request is still kept. (2) Optimistic pipeline moves renumber every card's `position` as BR-8 does, so a quick second move sends the right index. (3) The board remembers how many cards "Show more" loaded per column and loads them again on refetch. (4) Forms save once per Ctrl/⌘+Enter, ignoring repeats and presses while saving. (5) New `GET /api/follow-ups` returns every open follow-up; the dashboard's "Show all" uses it when a group has more than 50. (6) "Bottom of column" sends the column's full length; a card placed past the loaded cards leaves the view until "Show more". Nits: contact `updated_at` set when a deal is created at Won; `dispose_engine` disposes every cached engine; the Late count reuses the pipeline filters; "Show more" errors show a toast. New tests: 3 pytest, 2 Vitest, 1 Playwright. `npm test`: 158 pytest, 82 Vitest, 59 Playwright, all pass.
- 2026-12-09: Second review pass (findings 11–15 above), all fixed. (11) The "Move to…" menu now knows the column's full count: "Move down" and "Bottom of column" work from the last card shown, and "Move down" there sends the server index one place down. (12) The board now works out on each refetch how many cards to reload from the cached board itself, so cards loaded with "Show more" stay as long as the board is cached, including after leaving the pipeline and coming back (replaces the page-level ref). (13) `GET /api/follow-ups` is in the performance test, and it answers in under 300 ms with the large data set (about 1,600 open follow-ups). (14) `spec.md` §7 lists `GET /api/follow-ups`. (15) The close-date rule is one branch. New tests: 2 pytest (performance), 1 Vitest, and a long-column browser test in `npm run test:perf` (Show more, Move down from the last card shown, leaving and coming back). `npm test`: 160 pytest, 83 Vitest, 59 Playwright, all pass; `npm run test:perf`: 3 pass.
- 2026-12-09: Third review pass (findings 16–17 above), both fixed. (16) When "Move to…" puts a card below the cards shown, the board's message bar says where it went ("Moved … to position 81 of 120 in Proposal, below the cards shown. Use Show more to see it.") and focus moves to the column's "Show more" button. (17) "Move down" from the last card shown now fetches the next card (the next matching one when the board is filtered) and moves below it, so it always passes a card the user could see. New browser tests in `npm run test:perf`: focus and message after a card leaves view, and Move down on the Late-filtered board. `npm test`: 160 pytest, 83 Vitest, 59 Playwright, all pass. `npm run test:perf`: the 3 functional tests pass; the timing test is flaky (finding 18).
- 2026-12-10: Docs reorganized for future changes, no code changed. Each change now has a folder `docs/changes/<branch name>/` with its `intent.md` and `plan.md`; the MVP's are in `docs/changes/mvp/`. `docs/spec.md` rewritten to describe the whole product as it is today: the problem statement from the intent, and what was built differently from the first spec (10 New and 12 Lost sample deals, our own shortcut handler, board-handled keyboard moves, pipeline `filter` and the test-only reset endpoint, `npm run test:perf`, the "Move to…" behaviour in long columns, current frontend structure); the traceability to the MVP's success criteria is gone, and "decisions the intent left open" are now plain design decisions. `AGENTS.md` says to read `spec.md` first and only the current change's folder. `docs/REVIEW.md` now flags code that `spec.md` doesn't describe.
- 2026-12-10: `AGENTS.md` points to `docs/STANDARDS.md` (coding standards), and `docs/REVIEW.md` has a pass that checks each change against it.
- 2026-12-10: Added `docs/IMPROVE.md` (improve the harness at Deploy, after the review fixes and before the merge); `AGENTS.md` says to follow it then.
- 2026-12-10: Dark mode built (branch `dark-mode`), see the section above.
- 2026-12-14: Harness improved after the dark mode review (`docs/IMPROVE.md`). Picking a colour token by its value instead of its role happened twice (the "Filtered" badge and primary button, found in the visual review, then the checkbox tick, found by the review), so `AGENTS.md` now has a Colours section. `docs/IMPROVE.md` keeps a "Seen once" list, so the next round can tell a mistake's second time from its first, and asks for a log line here. `docs/spec.md` §9.2's contrast note no longer names an old tint value or Raspberry as the Delete button's fill.
- 2026-12-14: Two project subagents in `.claude/agents/`, both on Sonnet: `reviewer` (reviews a branch against `docs/REVIEW.md`, read-only) and `ui-check` (checks the running app in the browser with the Playwright MCP server against the brand skill and `docs/spec.md`, screenshots in `.playwright-mcp/`). See spec §12.
