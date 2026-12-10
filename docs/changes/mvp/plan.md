# Plan: building the Accountable MVP

This plan turns `docs/spec.md` into a sequence of work. It is built on `docs/changes/mvp/intent.md` (what and why), `docs/spec.md` (requirements BR-, R-, NFR-, and the design in §9 and §10) and `docs/TECH_STACK.md`. The visual reference is mockup option 2, "Midnight hero" (`docs/mockups/option-2-*.png`). Requirement IDs below are the spec's.

It has four sections:

1. [Files that change](#1-files-that-change)
2. [Order of work](#2-order-of-work)
3. [Risks](#3-risks)
4. [Work in phases](#4-work-in-phases), each phase with the unit and end-to-end tests that prove it is done

No code has been written yet.

---

## 1. Files that change

### New files

```
package.json                     npm workspaces ["frontend"]; scripts dev, test, seed, postinstall
package-lock.json
pyproject.toml, uv.lock          Python 3.12 backend: fastapi, uvicorn, sqlalchemy, alembic, pydantic; dev: pytest, httpx
.python-version                  3.12
scripts/                         small Node scripts that npm runs, so they work the same on every OS
  test.mjs                       runs pytest, then Vitest, then Playwright; stops at the first failure
  seed.mjs                       calls the backend seed with the right database path

backend/
  app/
    __init__.py
    main.py                      FastAPI app, /api routers, startup: create data/, run migrations, seed if new
    config.py                    ACCOUNTABLE_DB_PATH, ACCOUNTABLE_TODAY, ports
    db.py                        engine (foreign keys on, WAL), SQLAlchemy Core Table objects, indexes
    clock.py                     today() and now(), overridable for tests
    rules.py                     BR-1 to BR-13 as pure functions
    money.py                     cents helpers
    schemas.py                   Pydantic request and response models
    services/
      organizations.py, contacts.py, deals.py, activities.py
      pipeline.py                board, column paging, move (BR-8 renumbering in one transaction)
      dashboard.py               KPIs, monthly series, funnel, open by stage, follow-ups, recent activity
      search.py                  global search
      listing.py                 shared q / sort / dir / page handling with whitelisted sort keys
    routers/
      organizations.py, contacts.py, deals.py, activities.py, pipeline.py, dashboard.py, search.py, meta.py
    seed.py                      sample data (spec §11), fixed random seed, dates relative to today
    seed_large.py                1,000 orgs, 5,000 contacts, 2,000 deals, 20,000 activities (performance tests only)
  migrations/
    env.py, script.py.mako
    versions/0001_initial.py     the four tables and their indexes
  alembic.ini
  tests/
    conftest.py                  temporary database per session, fixed ACCOUNTABLE_TODAY, TestClient
    test_rules.py                BR-1 to BR-13
    test_organizations_api.py, test_contacts_api.py, test_deals_api.py, test_activities_api.py
    test_pipeline_api.py         moves, totals, column paging
    test_dashboard_api.py        figures match the data
    test_search_api.py
    test_seed.py                 sample data shape and consistency
    test_migrations.py           old database upgrades with its data intact
    test_performance.py          large data set, every call under 300 ms

frontend/
  package.json, tsconfig.json, vite.config.ts (proxy /api → :8000), vitest.config.ts, index.html
  src/
    main.tsx, App.tsx
    styles/tokens.css, styles/global.css
    api/                         client.ts, keys.ts, organizations.ts, contacts.ts, deals.ts, activities.ts,
                                 pipeline.ts, dashboard.ts, search.ts, meta.ts
    lib/                         money.ts, dates.ts, stages.ts, probability.ts, late.ts, totals.ts,
                                 move.ts (optimistic board update), followups.ts, deleteImpact.ts (dialog wording)
    components/layout/           Rail, Header, PageHeader, HeadlinePanel
    components/table/            DataTable, SearchBox, Pagination, useTableUrlState
    components/forms/            OrganizationForm, ContactForm, DealForm, ActivityForm, RecordPicker, schemas.ts
    components/ui/               Button, Badge, StageBadge, StatusBadge, Dialog, ConfirmDelete, Menu, Money,
                                 EmptyState, ProbabilityRing, Tabs, Chips, VisuallyHidden
    components/timeline/         Timeline, TimelineItem, FollowUpCheckbox
    components/charts/           RevenueLine, ClosedBars, Funnel, StageStack, ChartCard, ChartTable
    components/pipeline/         Board, Column, DealCard, MoveMenu, TotalsStrip, BoardToolbar, MoveAnnouncer
    components/search/           CommandPalette
    components/ShortcutsPanel.tsx
    shortcuts.ts, useShortcuts.ts
    pages/                       Dashboard, Organizations, OrganizationDetail, Contacts, ContactDetail,
                                 Deals, DealDetail, Pipeline, NotFound
    **/*.test.ts(x)              Vitest tests beside the code they test

e2e/
  playwright.config.ts           installed Chrome (channel "chrome"); webServer starts backend + frontend on a test database
  fixtures.ts                    console-error guard, fresh seed per file, helpers for dragging
  dashboard.spec.ts, organizations.spec.ts, contacts.spec.ts, deals.spec.ts, pipeline.spec.ts,
  pipeline-keyboard.spec.ts, activities.spec.ts, search-shortcuts.spec.ts, delete.spec.ts,
  persistence.spec.ts, accessibility.spec.ts
```

### Changed files

| File | Change |
|---|---|
| `docs/STATUS.md` | A line after each phase. In phase 9, a "How to run" section in plain words: install, start, reset, where the data is kept (spec decision 10). |
| `.gitignore` | Probably no change: `*.db`, `.venv/`, `node_modules/` and Playwright output are already ignored. Add `data/` only if anything other than the database ends up there. |

### Files that don't change

`README.md` (the course's guide), `docs/changes/mvp/intent.md`, `docs/TECH_STACK.md`, `docs/mockups/`. `docs/spec.md` only changes if a decision in it is changed while building. If that happens, it is recorded in STATUS.md.

---

## 2. Order of work

The order follows the dependencies. Each step can be tested before the next one starts.

1. **Skeleton first** (phase 0). Nothing else can be tested until `npm install`, `npm run dev` and `npm test` work on Windows and the test database is separate from the real one.
2. **Data model and rules before any screen** (phase 1). The business rules are the riskiest logic and the core of success criterion 8, and they are pure functions that can be tested alone.
3. **Sample data next** (phase 2). Every screen and every end-to-end test needs realistic data, and the seed uses the same rules as the API, so it checks them too.
4. **The whole API before the screens** (phase 3). The frontend can then be built against real responses. The performance tests run here too, while changing the queries is still cheap.
5. **Frontend foundation** (phase 4): tokens, fonts, rail, header, routing, the API client and the pure `lib/` functions. Every later screen reuses these.
6. **Tables, forms and record pages** (phase 5), the largest part. The deal form and the timelines are needed by the pipeline and the dashboard.
7. **Pipeline** (phase 6), the hardest interaction. It reuses the deal form, the deal page and `lib/totals.ts`.
8. **Dashboard** (phase 7). It goes last among the sections because its figures depend on everything else working, and its end-to-end tests change data through the other screens ("mark a deal won, the dashboard changes").
9. **Global search and shortcuts** (phase 8). These touch every page, so they come after all the pages exist.
10. **Hardening and sign-off** (phase 9): the accessibility scan, cross-browser checks, the full walkthrough, the guide in STATUS.md, and the user's sign-off.

The same backend files, `backend/app/services/*.py`, are worked on across phases 1–3 and 6 (the rules in phase 1, CRUD in phase 3, pipeline moves in phase 6). Each phase ends with `npm test` passing and a line in STATUS.md.

---

## 3. Risks

| # | Risk | Effect | How it's handled |
|---|---|---|---|
| 1 | **Drag and drop to any position, across six columns, with keyboard moves** (dnd-kit sortable with several containers). The usual pitfalls are drops on empty columns, a lost index when the drop is at the end, and flicker when the server's response arrives. | Criterion 4 fails, or cards jump after a refresh. | Use dnd-kit's multiple-containers pattern with each column as a droppable zone, so an empty column can take a drop. Compute `{stage, index}` once, in `lib/move.ts`, and unit-test it. The server is the source of order (BR-8). End-to-end tests drop into the middle and at the end of a column, then reload and check the order. |
| 2 | **Optimistic totals disagree with the server's.** | The figures change, then change again. | `lib/totals.ts` mirrors `rules.py` (open stages only, `value × probability / 100`, cents). The same fixture cases run in Vitest and pytest. After a move, the server's response replaces the cache. |
| 3 | **Dragging in Playwright is flaky.** | False failures in `npm test`. | Drag in small mouse steps with `page.mouse`, using dnd-kit's activation distance. Wait for the move request's response before checking. The keyboard move also gets its own test, so the stage-change logic is covered even if a drag is unreliable. |
| 4 | **Cross-platform commands.** `postinstall` running `uv sync`, quoting differences between Windows and Unix shells, killing both servers on Ctrl+C. | Criterion 1 fails on someone else's computer. | Every script is either a plain command or a `node scripts/*.mjs` file, with no shell syntax. `concurrently --kill-others`. Paths are built with `path.join`. Tested on Windows here. Mac and Linux are checked in phase 9 if a machine is available; otherwise this stays an open risk. |
| 5 | **Safari can't be tested on this Windows machine.** | Criterion "works in Safari" is unproven. | Use only standard web features, with no Chrome-only CSS. Run the end-to-end suite once in Playwright's WebKit and Firefox as a manual extra (the required suite uses installed Chrome, per TECH_STACK.md). Ask the user to open it in real Safari before sign-off. |
| 6 | **"Today" and dates.** Local date against UTC, month edges in the monthly charts, late and overdue on the boundary day. | Wrong late badges or month totals near midnight or at month ends. | All "today" logic goes through `clock.py`, and tests fix `ACCOUNTABLE_TODAY` to a date at a month edge. Dates are sent as ISO strings and never parsed as UTC in the browser: `lib/dates.ts` parses `YYYY-MM-DD` as a local date. |
| 7 | **Performance at 5,000 contacts.** `LIKE '%q%'` can't use an index, and the count queries on the organizations table (contacts, open deals, open value) are joins. | Screens slower than 1 s, searches over 300 ms. | Server-side paging, grouped subqueries for the counts, and indexes from spec §6. `test_performance.py` runs on the large data set from phase 3 onward, so slow queries are found early. SQLite at this size normally answers a `LIKE` in a few milliseconds. |
| 8 | **Upgrades lose data** (criterion 10). A database created before Alembic was used, or a migration that rebuilds a table. | The user's data is gone after an update. | Alembic from the first commit, with migrations run on startup. `test_migrations.py` creates a database at revision 0001, fills it, upgrades it to head and compares the data. SQLite table changes use Alembic's batch mode. |
| 9 | **The dashboard looks plain in the real app** next to the mockup. Recharts' defaults, and the funnel's curved bands, which aren't a standard Recharts chart. | Criterion 7 ("visually stunning") isn't met. | The funnel is a custom SVG component, like the mockup's `funnel()`. The line and bar charts are Recharts with custom ticks, tooltips and the gradient from §9.3. Each phase is compared side by side with `option-2-*.png` in a Playwright screenshot. |
| 10 | **Contrast and accessibility regress** as components are added. | WCAG AA isn't met, and the axe scan fails late. | The tokens in §9.2 are the only colours used. The axe scan is added in phase 4 and run on each new screen as it lands, not only at the end. |
| 11 | **The foreign-key cascade doesn't run.** SQLite ignores `ON DELETE SET NULL` unless `PRAGMA foreign_keys = ON` is set on every connection. | Deleted records leave broken links. | An engine `connect` event sets the pragma, and a test checks it on a new connection. The BR-9 to BR-11 tests delete through the API and read the linked rows back. |
| 12 | **Tests touch the real data** (NFR-8). | `npm test` wipes the user's changes. | pytest and Playwright set `ACCOUNTABLE_DB_PATH` to a temporary file. A guard in `conftest.py` and `e2e/fixtures.ts` stops the run if the path is `data/accountable.db`. |
| 13 | **Open decision: where the user guide lives** (spec decision 10). | Criterion 9 is read differently. | Default: STATUS.md's "How to run". Confirm with the user before phase 9. |
| 14 | **Sign-off depends on people** (criteria 11 and 12). | The work can't be called done without the walkthrough and the user's approval. | Phase 9 has a written walkthrough checklist. The user tries it before it is called done. |

---

## 4. Work in phases

Each phase lists its work, then its **proofs**: the tests that must pass for the phase to count as done. `npm test` must pass at the end of every phase. Test file names refer to section 1.

### Phase 0 — Skeleton and tooling

**Work**
- Root `package.json` with the `frontend` workspace and the scripts `dev`, `test`, `seed` and `postinstall` (`uv sync`).
- `pyproject.toml` and `uv.lock`; a FastAPI app with `GET /api/meta` only; `config.py` and `clock.py`.
- A Vite + React + TypeScript app with the `/api` proxy; fonts from `@fontsource`; empty `tokens.css`.
- Vitest, pytest and a Playwright config whose `webServer` starts both servers on a temporary database and the installed Chrome.
- `scripts/test.mjs` runs the three suites in turn.

**Proofs**
- Unit (pytest): `GET /api/meta` returns the six stages with their default probabilities and today's date. `ACCOUNTABLE_TODAY` overrides today. The database path guard refuses `data/accountable.db` in tests.
- Unit (Vitest): one smoke test that renders `App`.
- End-to-end: `e2e/dashboard.spec.ts` (first version) opens `/` with no console errors and no requests to other hosts (NFR-3).

### Phase 1 — Database, migrations and business rules

**Work**
- `db.py`: the four tables and their indexes (spec §6); foreign keys on and WAL on every connection.
- Alembic `0001_initial`, run on startup.
- `rules.py`: BR-1 to BR-13 as pure functions. These are default probability, probability on stage change, closing, winning, the stage-change entry, expected revenue and open totals, late, card renumbering, follow-up grouping and furthest stage.

**Proofs**
- Unit (pytest, `test_rules.py`), one or more tests per rule:
  - BR-1: a new deal takes its stage's default probability; a given probability is kept.
  - BR-2: a stage change resets the probability; a stage change that also sets the probability keeps the given value; a hand-set probability without a stage change is kept.
  - BR-3: moving to Won or Lost sets the close date to today; moving back to an open stage keeps it.
  - BR-4: Won makes the main contact a customer; Won with no contact does nothing.
  - BR-5: the stage-change entry's description, contact and stages.
  - BR-6: expected revenue is rounded in cents, and the totals leave out Won and Lost.
  - BR-7: late when open and the close date is before today; not late on the close date itself, with no close date, or when Won or Lost.
  - BR-8: moves within a column (up, down, to the top, to the end), across columns, into an empty column, and an index past the end. Both columns are renumbered 0…n with no gaps.
  - BR-12: overdue, today and upcoming on the boundary dates; done follow-ups excluded.
  - BR-13: moving forward raises the furthest stage; moving back doesn't lower it; Won counts as reaching every open stage.
- Unit (pytest, `test_migrations.py`):
  - A new database is upgraded to head.
  - The foreign-key pragma is on for a new connection.
  - Deleting a parent row sets the child links to null.
- End-to-end: none yet. There are no new screens.

### Phase 2 — Sample data and reset

**Work**
- `seed.py` per spec §11, built with `rules.py` so the stage history, furthest stages and customers are consistent.
- `npm run seed` deletes and recreates the database.
- Startup seeds a new, empty database.
- `seed_large.py`.

**Proofs**
- Unit (pytest, `test_seed.py`):
  - The record counts.
  - Every stage has deals; every month of the last 12 has a Won and a Lost deal.
  - There are 5 late deals, 6 overdue follow-ups and 3 due today.
  - Every Won deal's main contact is a customer.
  - Every deal's stage-change entries lead to its current stage.
  - `furthest_stage` is consistent.
  - Positions are 0…n in each stage.
  - The same seed gives the same data.
- Unit (pytest): running the seed twice leaves one copy of the data. A database with data in it isn't reseeded on startup.
- End-to-end: none yet; e2e uses the seed from phase 4 on.

### Phase 3 — API

**Work**
- CRUD for organizations, contacts, deals and activities.
- Lists with `q`, sort, direction and paging; contact status counts; delete-impact counts.
- Timelines; marking follow-ups done; 409 for editing a stage-change entry.
- `GET /api/pipeline`, column paging and `POST /api/deals/{id}/move`.
- `GET /api/dashboard` and `GET /api/search`.

**Proofs**
- Unit (pytest, `test_*_api.py`):
  - Create with only the required fields; 422 for a blank name, a bad email, a negative value, or a probability outside 0–100; 404 for a missing record.
  - Search covers each column listed in spec R-ORG-1, R-CON-1 and R-DEAL-1; every whitelisted sort works both ways; an unknown sort key is refused; pages and totals are correct.
  - Contact status counts; the deal stage filter, including `open`.
  - Delete-impact counts, then the delete's effects (BR-9 to BR-11). An activity from a deleted deal still appears in recent activity.
  - `PATCH` with a stage change applies BR-2 to BR-5 and puts the deal at the top of its new column.
  - A stage-change entry refuses `PATCH` and `DELETE` with 409.
  - Timelines are newest first, by `occurred_at` and then id.
  - Mark a follow-up done, then undo it.
- Unit (pytest, `test_pipeline_api.py`):
  - The board has six columns with counts and totals, and the board totals leave out Won and Lost.
  - A move returns the new totals for the affected columns.
  - Column paging returns cards 51 onward in order.
  - `q` narrows the board and its totals.
- Unit (pytest, `test_dashboard_api.py`), on a small hand-built data set where every figure is known:
  - The KPIs, both monthly series, the funnel, open value by stage, the follow-up groups and the 15 latest activities.
  - Winning a deal and adding a follow-up change the right figures (criterion 6).
- Unit (pytest, `test_search_api.py`): results grouped by kind, at most 5 each; case-insensitive; nothing returned for 1 character.
- Unit (pytest, `test_performance.py`), with `seed_large`:
  - Each list, search, pipeline and dashboard call answers in under 300 ms (NFR-4).
  - The board's first load returns at most 50 cards per column.
- End-to-end: none yet.

### Phase 4 — Frontend foundation and shell

**Work**
- The tokens from spec §9.2 and the type scale from §9.1.
- The Midnight icon rail with tooltips, and the header with the page title, the search box (a placeholder until phase 8) and the "New" menu (R-SHELL-1, R-SHELL-2).
- Routes with stub pages; the TanStack Query client; the typed API client; Sonner toasts; the shared UI components.
- The pure functions in `lib/`.

**Proofs**
- Unit (Vitest):
  - `money.ts`: cents to `$12,500`, `$1.24M` with the full amount for tooltips, cents shown only when present.
  - `dates.ts`: `8 Dec 2026`, "Today", "Tomorrow", "3 days overdue"; `YYYY-MM-DD` read as a local date.
  - `stages.ts` and `probability.ts`: the order and default probabilities.
  - `late.ts`: the same boundary cases as BR-7.
  - `totals.ts`: the same fixture cases as the pytest BR-6 tests.
  - `Rail`: each link has an accessible name, and the current one has `aria-current`.
- End-to-end (`e2e/dashboard.spec.ts`, `e2e/accessibility.spec.ts`):
  - The app opens on the Dashboard.
  - Each rail link reaches its page by mouse and by keyboard (Tab, Enter), with a visible focus ring.
  - No console errors.
  - An axe scan of the shell has no serious or critical issues.

### Phase 5 — Tables, forms, record pages, activities

**Work**
- **Tables:** `DataTable` (TanStack Table in server mode) with search, sort, paging and state kept in the URL (R-TABLE-1 to R-TABLE-7). It's used for the Organizations, Contacts (with the status chips) and Deals (with the stage filter and late badges) tables.
- **Forms:** the record forms in dialogs, validated with Zod (R-FORM-1 to R-FORM-6), with searchable record pickers.
- **Delete:** `ConfirmDelete`, with wording built from the delete-impact counts.
- **Record pages:** organization, contact and deal pages with their linked records; the deal page has the stage stepper (R-DEAL-3).
- **Activities:** `Timeline`, `ActivityForm` and the follow-up checkbox (R-ACT-1 to R-ACT-5).

**Proofs**
- Unit (Vitest):
  - Zod schemas: required fields; email and website formats, with `https://` added if missing; value at most two decimals; probability a whole number 0–100.
  - `DealForm`: changing the stage sets the probability to the new default, and a hand edit afterwards is kept.
  - `ContactForm` picker: choosing a contact on a deal with no organization fills in the organization.
  - `deleteImpact.ts`: the wording for each kind of record, with singular and plural counts and zero counts.
  - `useTableUrlState`: reads and writes `q`, `sort`, `dir`, `page` and `status`; a new search goes back to page 1.
  - The sort heading cycles through ascending, descending and the default, and sets `aria-sort`.
  - `Timeline` orders newest first and shows stage changes as compact entries.
  - `ConfirmDelete` focuses Cancel first.
- End-to-end (`organizations.spec.ts`, `contacts.spec.ts`, `deals.spec.ts`, `activities.spec.ts`, `delete.spec.ts`, `persistence.spec.ts`):
  - Add an organization, a contact and a deal with only the required fields, then search for each, sort by a column, edit it and delete it. Reload after each step and check the change is still there (criterion 2).
  - Restart the backend, then check the changes are still there.
  - The contacts status filter shows the right counts, and keeps its value after a reload (criterion 3).
  - The organization page lists its contacts and deals. The contact page links to its organization and lists its deals. The deal page links its organization and main contact.
  - A late deal shows the "Late" badge in the deals table.
  - Delete an organization: the dialog says how many contacts and deals will be kept. After deleting, those contacts show no organization.
  - Delete a contact or a deal: its activities are kept, unlinked.
  - Log an activity with a follow-up on a contact and on a deal; it is at the top of the timeline. Edit it and delete it. A stage-change entry has no edit or delete.
  - Change a deal's stage with the stepper; a "Moved from … to …" entry appears in its timeline (criterion 5).
  - Ctrl+Enter saves a form, Esc cancels, and a form with unsaved changes asks before closing.
  - The axe scan passes on the tables, the forms and the record pages.

### Phase 6 — Pipeline

**Work**
- **Board:** `Board`, `Column` and `DealCard` with dnd-kit's multiple-containers sortable (R-PIPE-1, R-PIPE-3, R-PIPE-4).
- **Totals:** the Midnight totals strip with its bar split by stage (R-PIPE-2).
- **Moves:** the optimistic move with rollback and a toast (R-PIPE-5).
- **Keyboard:** the keyboard sensor with the message bar as a live region, and the "Move to…" menu (R-PIPE-6).
- **Columns:** "Add deal" in each column (R-PIPE-7); clicking a card opens the deal (R-PIPE-9); "Show 30 more" (R-PIPE-10).
- **Filters:** the quick filters and the filter box (R-PIPE-8).

**Proofs**
- Unit (Vitest):
  - `move.ts`:
    - Within a column: up, down, to the top and to the end.
    - Across columns, including into an empty column, and from Lost back to an open stage.
    - The result matches the BR-8 pytest cases.
    - The optimistic board's totals match `totals.ts`, and Won and Lost are left out.
  - Keyboard move messages: the "Picked up …, position 2 of 7" text, and what it says after each arrow key, a drop and Esc.
  - `DealCard`: a late card shows "Late · 28 Nov" and has the late ring; the probability ring shows the percentage.
- End-to-end (`pipeline.spec.ts`, `pipeline-keyboard.spec.ts`):
  - **Drag to another column:**
    - The card lands where it was dropped, not at the top.
    - The column and board totals change before the server responds.
    - The deals table shows the new stage and probability.
    - After a reload, the card is in the same place (criterion 4).
  - **Order within a column:** drag a card higher and lower in its own column, reload, and the order is kept.
  - **Drag to Won:**
    - The deal's close date is today.
    - Its main contact is a customer.
    - The deal's timeline has "Moved from Negotiation to Won".
    - The board totals drop by its value and expected revenue.
    - The Won column shows "Not in board totals".
  - **Add deal:** "Add deal" in the Proposal column creates a deal at Proposal with 50%, at the top of the column.
  - **Late cards:** they show the late badge.
  - **Filters:** "Late" and the filter box narrow the cards, and the totals say "Filtered".
  - **A rejected move** (the server made to return an error for the test) puts the card back and shows a toast.
  - **Keyboard only:**
    - Tab to a card, then Space, the arrow keys and Space.
    - The stage changes, the message bar announces each step, and the move is still there after a reload.
    - Esc cancels a move, leaving nothing changed.
    - The "Move to…" menu also moves the card.
  - **Accessibility:** the axe scan passes on the pipeline.

### Phase 7 — Dashboard

**Work**
- **Headline panel:** the serif line and the four figures (R-DASH-1), with the revenue line chart (R-DASH-2).
- **Charts:** the closed bars (R-DASH-3), the custom SVG funnel (R-DASH-4) and pipeline by stage (R-DASH-5).
- **Follow-ups:** the follow-ups panel with its tabs (R-DASH-6).
- **Recent activity:** the timeline (R-DASH-7).
- **Accessibility:** a hidden table and an accessible name for each chart.
- **Refetch:** the dashboard refetches when the user comes back to it.
- **Visual check:** side by side with `option-2-dashboard.png`.

**Proofs**
- Unit (Vitest):
  - The headline sentence for each case: no overdue follow-ups, one, several, and no money in negotiation.
  - The funnel geometry: each band's height is in proportion to its value, and a zero stage is handled.
  - `followups.ts`: the tab counts, and the order within the All tab.
  - `ChartTable`: each chart's hidden table has one row per data point.
  - The follow-up badge text: "6 days overdue", "Today", or the date.
- End-to-end (`dashboard.spec.ts`):
  - **Loading:**
    - The dashboard loads with the sample data: the line chart, the bar chart and the funnel are present.
    - The four figures equal the values from `/api/dashboard`.
    - No console errors (criterion 1).
  - **Matches the data:** open pipeline value equals the sum of open deals in the deals table, filtered to "Open" (criterion 6).
  - **Winning a deal:** mark a deal won on the pipeline, return to the dashboard, and revenue won this month and deals won go up by its value and by one.
  - **Follow-ups:**
    - Add a follow-up due today on a contact; it appears under "Today" on the dashboard.
    - Mark it done there; it leaves the list and stays done after a reload (criterion 5).
  - **Recent activity:** it shows the stage change from the earlier test, and an activity from a deleted deal is still shown.
  - **Accessibility:** the axe scan passes on the dashboard, and each chart has its accessible name.
  - **Screenshot:** a full-page dashboard screenshot is saved for the visual check. It is not compared pixel by pixel.

### Phase 8 — Global search and keyboard shortcuts

**Work**
- **Global search:** `CommandPalette` with cmdk on `/api/search`, with grouped results, the matching text highlighted, and "See all … matching" (R-SEARCH-1, R-SEARCH-2).
- **Shortcuts:** `shortcuts.ts` and the react-hotkeys-hook bindings for every shortcut in spec §3.11. Single keys don't fire while typing. The `?` key opens the shortcuts panel (R-SHELL-5).

**Proofs**
- Unit (Vitest):
  - The shortcut map has no duplicate keys, and every entry has a label, which the `?` panel lists.
  - A single-key shortcut is ignored inside an input, a textarea or a picker.
  - The `G` then `P` and `N` then `D` sequences time out after the wait.
  - The matching-text highlight handles case and special characters.
- End-to-end (`search-shortcuts.spec.ts`):
  - **Search:**
    - Press `/` and type part of a contact's name; the results are grouped. Arrow down, Enter, and the contact's page opens.
    - Ctrl+K opens the search too.
    - "See all contacts matching…" opens the contacts table with that search filled in.
    - With 1 character, nothing is searched.
  - **Shortcuts:**
    - `G` then `P` opens the pipeline; `N` then `D` opens the new deal form.
    - `F` focuses the table's search box; `E` edits the record; `L` logs an activity.
    - `?` lists the shortcuts.
    - Typing "g" in a field doesn't navigate.

### Phase 9 — Hardening, guide and sign-off

**Work**
- **Accessibility:** the axe scan on every screen, including open dialogs and menus.
- **Performance:** a check against the large data set in the browser.
- **Other browsers:** a manual run of the end-to-end suite in Playwright's Firefox and WebKit.
- **Guide:** STATUS.md's "How to run" section in plain words (criterion 9, decision 10, to be confirmed with the user).
- **Upgrade test:** an old-version database opened by the current code.
- **Walkthrough:** a full manual walkthrough in a real browser against a checklist of every section and action (criterion 11), then the user's own trial (criterion 12).

**Proofs**
- Unit (pytest, `test_migrations.py`): a database at revision 0001, filled with the sample data, upgrades to head with every row intact (criterion 10). This test stays in the suite, and each new migration adds its own case.
- End-to-end:
  - `accessibility.spec.ts`: the axe scan on the dashboard, the three tables, the three record pages, the pipeline, a form dialog, the delete dialog, the global search and the shortcuts panel, with no serious or critical issues (NFR-6).
  - `persistence.spec.ts`: make changes, stop and restart both servers, and the changes are still there. Then `npm run seed` brings back the sample data (criterion 2).
  - A performance run against `seed_large`: each screen shows its data within 1 s (NFR-4). Run on demand, not in every `npm test`, to keep the suite fast.
  - The whole suite passes from a fresh clone with `npm install` and `npm test` (criterion 8).
- Manual (not automated, recorded in STATUS.md):
  - The walkthrough checklist is completed with no console errors (criterion 11).
  - Each screen is compared with the option 2 mockups (criterion 7).
  - The app is opened in Edge and Firefox, and in Safari by the user if possible.
  - The user's sign-off (criterion 12).
