# Spec: Accountable

This spec describes Accountable as it stands today: the problem it solves, what it does, the rules it follows, how it is built and how it looks. It is the authority on the product. When a change alters what the product does or how it is built, the same change updates this spec, so it always matches the code.

The stack is the one in `docs/TECH_STACK.md`. The look follows the brand skill (`.claude/skills/brand/SKILL.md`), which takes priority over general design guidance; the visual design is mockup option 2, "Midnight hero" (`docs/mockups/option-2-dashboard.html` and `option-2-pipeline.html`, with screenshots), described in §9 and §10, with a dark mode built from the brand skill's dark surfaces. Design choices and the reasons for them are listed under [Decisions](#14-decisions).

Contents

0. Problem and product
1. Scope
2. Records and rules
3. Functional requirements
4. Non-functional requirements
5. Architecture
6. Data model
7. API
8. Frontend structure
9. Visual design system
10. Screens
11. Sample data
12. Testing
13. Commands, files and setup
14. Decisions

---

## 0. Problem and product

### Problem

A small business keeps track of its customers and sales in spreadsheets, inboxes and people's heads. Nobody can see at a glance which companies we deal with, who our contacts are, what's in the sales pipeline, what happened last with a customer or what needs doing next.

### Product

Accountable is a business management system: a sales CRM that will grow into a full Business OS, including ERP. Today it is a complete sales CRM for one person, running on their own computer: a private Salesforce that does the everyday CRM essentials really well, and feels sharp, modern and professional.

### Users and systems

- One salesperson, using Accountable on their own computer every day.
- No other systems are involved: no sign-in, no integrations, no internet connection needed once installed.

---

## 1. Scope

**In the product**: a single-user sales CRM that runs on the user's own computer, with five sections (Dashboard, Organizations, Contacts, Deals, Pipeline), four kinds of record (organization, contact, deal, activity), global search, keyboard shortcuts, sample data, a reset command and data that survives refreshes, restarts and upgrades. Light mode (the default) and dark mode, switched by a toggle and remembered; laptop and desktop screens, current desktop Chrome, Edge, Firefox and Safari.

**Not in the product yet**: sign-in, accounts or several users, or a record of who did what; following the device's own dark mode setting; a phone layout; AI features; email, calendar or phone integrations; currencies other than US dollars; reports beyond the dashboard; tags or custom fields; changing the pipeline stages; import or export; access from other computers.

---

## 2. Records and rules

### 2.1 Records

| Record | Required | Optional | Links |
|---|---|---|---|
| Organization | name | website, industry, notes | has many contacts, has many deals |
| Contact | name | email, phone, job title, organization, status (default `lead`) | belongs to 0..1 organization; has many deals as main contact; has many activities |
| Deal | name, stage, value (USD) | organization, main contact, probability (defaults from stage), close date | belongs to 0..1 organization and 0..1 main contact; has many activities |
| Activity | type, description, at least one of contact or deal | occurred at (defaults to now), follow-up date, done (default false) | belongs to 0..1 contact and 0..1 deal |

Contact status is one of `lead`, `qualified`, `customer`. Activity type is one of `note`, `call`, `email`, plus `stage_change`, which only the app creates (see R-ACT-5).

### 2.2 Stages and probabilities

| Stage | Default probability | Open? | Colour (see §9) |
|---|---|---|---|
| New | 10% | open | Cerulean |
| Qualified | 25% | open | Sea Green |
| Proposal | 50% | open | Marigold |
| Negotiation | 75% | open | Coral |
| Won | 100% | closed | Sea Green (dark), `--stage-won` |
| Lost | 0% | closed | Raspberry |

Stages are fixed, in that order.

### 2.3 Business rules

These are the rules the unit tests cover. Each one lives in one place in the backend (`backend/app/rules.py`), so the API, the pipeline and the sample data all use the same code.

- **BR-1 Default probability.** A new deal takes its stage's default probability unless one is given.
- **BR-2 Probability on stage change.** When a deal's stage changes, its probability becomes the new stage's default, unless the same request also sets the probability, in which case the given value is kept. A probability set by hand without a stage change is kept.
- **BR-3 Closing.** When a deal moves to Won or Lost from any other stage, its close date becomes today (the server's local date). Moving a deal from Won or Lost back to an open stage leaves the close date as it is; the user can edit it.
- **BR-4 Winning.** When a deal moves to Won, its main contact's status becomes `customer` (if it has a main contact).
- **BR-5 Stage history.** Every change of stage, from the pipeline or the deal form, creates a `stage_change` activity on the deal, with the description `Moved from {old} to {new}`, `occurred_at` now, and the deal's main contact as its contact. It shows in the deal's timeline, the contact's timeline and the dashboard's recent activity.
- **BR-6 Expected revenue.** A deal's expected revenue is `value × probability / 100`. Totals of value and expected revenue on the pipeline count open deals only (New to Negotiation).
- **BR-7 Late.** A deal is late when it is open and its close date is before today.
- **BR-8 Card order.** Each deal has a `position` within its stage. Moving a deal to stage S at index i removes it from its old column, inserts it at index i in column S, and renumbers both columns `0, 1, 2, …` in one transaction. A deal created or moved by the form goes to the top of its column (index 0).
- **BR-9 Deleting an organization** sets `organization_id` to null on its contacts and deals. Nothing else is deleted.
- **BR-10 Deleting a contact** sets `contact_id` to null on its activities and `main_contact_id` to null on its deals. Nothing else is deleted.
- **BR-11 Deleting a deal** sets `deal_id` to null on its activities. They stay in the dashboard's recent activity, shown against the contact if there is one, otherwise as "Deleted deal".
- **BR-12 Follow-ups.** An activity with a follow-up date and `done = false` is an open follow-up. It is **overdue** when the date is before today, **due today** when it is today, and **upcoming** otherwise. Marking it done removes it from the dashboard.
- **BR-13 Funnel reach.** Each deal records the furthest open stage it has reached (`furthest_stage`), updated whenever it moves to a later stage. A Won deal has reached every open stage. The funnel's value at stage S is the total value of all deals (open, won and lost) whose furthest stage is S or later.

---

## 3. Functional requirements

IDs are used by the tests, plans and reviews.

### 3.1 App shell

- **R-SHELL-1** A Midnight icon rail on the left holds the logo and the five sections, Dashboard first, with the current one marked, and at the bottom the dark mode toggle (R-SHELL-7) above a keyboard-shortcuts button. Each icon has an accessible name and shows its label in a tooltip on hover and focus. The app opens on the Dashboard.
- **R-SHELL-2** A header holds the page title (with "Accountable" above it as a small label), the global search box in the middle, and a Sea Green "New" button with a menu (organization, contact, deal, activity); on the pipeline it reads "New deal".
- **R-SHELL-3** Global search (R-SEARCH) opens from the header box or the `/` or `Ctrl/⌘+K` shortcut.
- **R-SHELL-4** Toasts confirm saves and deletes ("Deal saved", "Organization deleted") and report errors in plain words.
- **R-SHELL-5** A `?` shortcut, or the rail's shortcuts button, opens a panel listing every keyboard shortcut.
- **R-SHELL-6** A record's page for a record that doesn't exist, or that was just deleted from that page, shows "not found" without asking the server for it again.
- **R-SHELL-7 Dark mode.** The rail's toggle (a moon icon in light mode, a sun in dark mode) switches every page between light and dark at once, without a reload, and so does the `T` shortcut. It is a button with the accessible name "Dark mode" and `aria-pressed` set when dark mode is on; its tooltip reads "Dark mode" or "Light mode", whichever it switches to. Light mode is the default. The choice is saved in the browser (`localStorage`, key `accountable.theme`, `light` or `dark`) and applied before the first paint, so a dark page never flashes light on load or reload. A missing or unknown value, or storage that can't be read, means light mode. Everything follows the mode: pages, panels, tables, forms, dialogs, menus, tooltips, the command palette, the shortcuts panel, toasts, charts and the focus ring.

### 3.2 Tables (Organizations, Contacts, Deals)

- **R-TABLE-1** Every table has a search box that filters as you type (debounced 200 ms), across the columns listed per table in §3.4 to §3.6. The box shows an "F" key hint (R-SHORT).
- **R-TABLE-2** Clicking a column heading sorts by it; clicking again reverses; a third click returns to the default sort. The heading shows the direction and has `aria-sort`.
- **R-TABLE-3** Tables show 25 rows a page, with a choice of 25, 50 or 100, previous and next buttons, and "1–25 of 4,812". Changing the search or filter goes back to page 1.
- **R-TABLE-4** Search, sort, filter and page are kept in the URL query string, so a refresh or the back button returns to the same view.
- **R-TABLE-5** An "Add" button opens the form for a new record. Each row has Edit and Delete actions. Clicking a row (or pressing Enter on it) opens the record's page.
- **R-TABLE-6** Delete opens a confirmation dialog naming the record and saying what will happen to linked records, with the counts, e.g. "Delete Brightline Logistics? Its 4 contacts and 3 deals will be kept, with no organization." The confirm button is Raspberry and labelled "Delete". Cancel is focused first.
- **R-TABLE-7** An empty result shows "No contacts match "smi"" with a button to clear the search.

### 3.3 Forms

- **R-FORM-1** Records are created and edited in a modal dialog. Required fields are marked; everything else can be left blank.
- **R-FORM-2** Fields validate on submit and on blur: names not blank (max 200 characters), email looks like an email, website looks like a URL (`https://` added if missing), value is a number ≥ 0 with at most two decimals, probability is a whole number 0–100.
- **R-FORM-3** Organization and contact fields are searchable pickers (type to find among thousands), and each can be cleared. Choosing a contact on a deal with no organization fills in the contact's organization.
- **R-FORM-4** In the deal form, changing the stage updates the probability field to the stage's default, which the user can then overwrite (BR-2).
- **R-FORM-5** `Ctrl/⌘+Enter` saves, `Esc` cancels. A dialog with unsaved changes asks before closing.
- **R-FORM-6** A form opened from a linked context is prefilled: "Add contact" on an organization page sets the organization; "Add deal" in a pipeline column sets the stage; "Log activity" on a deal sets the deal and its main contact.

### 3.4 Organizations

- **R-ORG-1** The table shows Name, Industry, Website, Contacts (count), Open deals (count), Open value. Search covers name, industry and website. Default sort: name A–Z.
- **R-ORG-2** An organization's page shows its details and notes, its contacts (name, job title, status, email) and its deals (name, stage, value, close date, late marker), each with an "Add" button that prefills the organization.

### 3.5 Contacts

- **R-CON-1** The table shows Name, Organization, Job title, Email, Phone, Status. Search covers name, email, phone, job title and organization name. Default sort: name A–Z.
- **R-CON-2** A status filter above the table: All, Leads, Qualified, Customers, each with its count. The filter is kept in the URL.
- **R-CON-3** A contact's page shows its details, a link to its organization, its deals, and its timeline (R-ACT-3), with a "Log activity" button.

### 3.6 Deals

- **R-DEAL-1** The table shows Name, Organization, Main contact, Stage, Value, Probability, Expected revenue, Close date. Search covers deal name, organization name and contact name. A stage filter (All, Open, and each stage) sits above the table. Default sort: close date, soonest first.
- **R-DEAL-2** A late deal (BR-7) shows a Raspberry "Late" badge next to its close date and its close date in dark Raspberry text. The badge has the text "Late", so it doesn't depend on colour alone.
- **R-DEAL-3** A deal's page shows its details, its organization and main contact as links, its stage as a stepper that can be clicked (or used with the keyboard) to change stage, and its timeline with a "Log activity" button.

### 3.7 Pipeline

- **R-PIPE-1** A board with six columns in stage order, Won and Lost included. Each column header shows the stage name, the number of deals, the column's total value and its expected revenue.
- **R-PIPE-2** Above the board, a Midnight strip shows the board's totals: open deals, total open value, total open expected revenue (BR-6), and a bar of open value split by stage with each stage's share. Won and Lost columns show their own totals, marked "Not in board totals", and don't count towards the board's.
- **R-PIPE-3** A card shows the deal name, organization, a probability ring (the percentage inside a ring in the stage colour), the main contact's initials, the value and the close date. A late card swaps the close date for a Raspberry "Late · 28 Nov" badge and has a Raspberry outline ring (a full ring, not one edge).
- **R-PIPE-4** Drag a card to another column to change its stage, or within its column to change its place. It can be dropped at any position, and stays there after a refresh (BR-8). Dropping on Won or Lost closes the deal (BR-3, BR-4).
- **R-PIPE-5** The board updates as soon as a card is dropped (optimistic update): card position, column totals and board totals. If the server rejects the move, the card goes back and a toast explains.
- **R-PIPE-6** Keyboard alternative: focus a card, press `Space` to pick it up, arrow keys to move it between and within columns, `Space` to drop, `Esc` to cancel. While a card is picked up, a message bar above the board, which is also a live region, says "Picked up Acme renewal. Proposal, position 2 of 7. Use arrow keys to move, Space to drop, Esc to cancel." The picked-up card has a Cerulean focus ring and lifts. Each card also has a "Move to…" menu (stage and position: up, down, top and bottom of column) for users who prefer menus. The menu works on the column's full count, not just the cards shown: "Move down" from the last card shown moves the card below the next card (the next matching card when the board is filtered). When a move puts the card below the cards shown, the message bar says where it went ("Moved … to position 81 of 120 in Proposal, below the cards shown. Use Show more to see it.") and focus moves to the column's "Show more" button.
- **R-PIPE-7** Each column has an "Add deal" button at its top that opens the deal form with that stage set; the new deal appears at the top of the column.
- **R-PIPE-8** Above the board, quick filters (All deals, Late with its count, Closing this month) and a filter box (with an "F" key hint) that narrows the cards by deal, organization or contact name. The Late count follows the filter box but not the quick filter. When a filter is on, totals describe the cards shown, with a note "Filtered".
- **R-PIPE-9** Clicking a card opens the deal's page.
- **R-PIPE-10** Columns with more than 50 cards show the first 50 and a "Show 30 more" button. Totals always cover every deal in the column. Cards loaded with "Show more" stay loaded while the board is cached, including after any change and after leaving the pipeline and coming back. If loading more fails, a toast says so.

### 3.8 Activities and timelines

- **R-ACT-1** "Log activity" on a contact or deal opens a form: type (note, call, email), description, when it happened (default now), and an optional follow-up date. The contact and deal fields are prefilled and can be changed; at least one is required.
- **R-ACT-2** Activities can be edited and deleted (with confirmation) from any timeline. `stage_change` entries can't be edited or deleted; they are the deal's history.
- **R-ACT-3** A timeline lists activities newest first (by `occurred_at`, then by id), each with its type icon, description, date and time, the linked contact or deal (whichever isn't the current page), and its follow-up date and status. Stage changes appear as compact entries with the two stage colours.
- **R-ACT-4** A follow-up can be marked done (and undone) from the timeline and from the dashboard, with one click or `Space` on its checkbox.
- **R-ACT-5** The app creates `stage_change` activities by itself (BR-5).

### 3.9 Dashboard

All figures come from one API call (`GET /api/dashboard`) and are computed from the data at the time of the call, so they match the tables. The dashboard refetches when the user returns to it.

- **R-DASH-1 Headline panel**: a Midnight panel across the top. On the left, a serif line of facts ("Good morning. You have 3 overdue follow-ups and $239k in negotiation.") and four figures in a 2 × 2 grid:
  1. Revenue won this month, with the change from last month.
  2. Deals won this month (count), with last month's count.
  3. Open pipeline value, with the number of open deals.
  4. Expected revenue (BR-6) of open deals.
- **R-DASH-2 Revenue won, line chart**: on the right of the headline panel, revenue won by month for the last 12 months (by close date of Won deals), as a Sea Green line on Midnight, with the 12-month total in the corner. Hover or focus shows the month, revenue and deal count.
- **R-DASH-3 Deals closed, bar chart**: deals won and lost by month for the last 12 months, as paired bars (Sea Green won, Raspberry lost), with a win rate for the period.
- **R-DASH-4 Pipeline funnel**: a full-width panel with a flowing funnel: one segment per open stage plus Won, each as tall as the value that reached that stage (BR-13) and curving down to the next, in the stage colours. Under each segment: the value, the deal count and the share of the stage before. The overall conversion (Won ÷ New) sits in the panel's corner.
- **R-DASH-5 Pipeline by stage**: one row per open stage, with a pale bar for its open value and a solid bar in the stage colour for its expected revenue, on the same scale, and both figures on the right. Clicking a stage opens the pipeline.
- **R-DASH-6 Follow-ups**: open follow-ups, with tabs All, Overdue (Raspberry text), Today and Upcoming (next 14 days), each with its count; All lists overdue first, then today, then upcoming, oldest first within each, up to 10 with "Show all". The dashboard holds the first 50 of each group; "Show all" on a larger group fetches every open follow-up (`GET /api/follow-ups`). Each row shows a "Done" checkbox, the description, the linked contact or deal, and a badge: Raspberry "6 days overdue", Marigold "Today", or the date in grey.
- **R-DASH-7 Recent activity**: the 15 latest activities of any type, including stage changes and activities whose contact or deal was deleted, with links to the linked records, as a vertical timeline. Stage changes show as "Proposal → Negotiation" with a dot in the new stage's colour; other activities show their type icon and a grey dot.
- Each chart has a text alternative: a visually hidden table of its figures, and an accessible name ("Revenue won by month, last 12 months").

### 3.10 Global search

- **R-SEARCH-1** Typing two or more characters searches organizations (name, industry), contacts (name, email) and deals (name), with results grouped by kind, up to 5 each, matching text highlighted.
- **R-SEARCH-2** Arrow keys move through results, Enter opens one, Esc closes. "See all contacts matching…" opens the table with that search.
- **R-SEARCH-3** Results come back in under 200 ms with the full sample size and 5,000 contacts.

### 3.11 Keyboard shortcuts (R-SHORT)

| Keys | Action |
|---|---|
| `/` or `Ctrl/⌘+K` | Open global search |
| `N` then `O` / `C` / `D` / `A` | New organization / contact / deal / activity |
| `G` then `H` / `O` / `C` / `D` / `P` | Go to dashboard (home) / organizations / contacts / deals / pipeline |
| `F` | Focus the table's or board's search box |
| `E` | Edit the record on its page |
| `L` | Log activity on the current contact or deal |
| `T` | Switch between light and dark mode |
| `Ctrl/⌘+Enter` | Save the open form |
| `Esc` | Close dialog, search or menu |
| `?` | Show shortcuts |

Sequences (`N` then …, `G` then …) wait 1.2 s for the second key. Single-key shortcuts don't fire while typing in a field, in a record picker or while a dialog is open. A form saves once per `Ctrl/⌘+Enter`, ignoring repeats and presses while it is saving. Every action is also reachable with Tab, Enter, Space and arrow keys, with a visible focus ring.

---

## 4. Non-functional requirements

- **NFR-1 Persistence.** Every change is written to SQLite before the API responds. Nothing is kept only in the browser, with one exception: the light or dark mode choice (R-SHELL-7), a display preference kept in `localStorage`.
- **NFR-2 Upgrades.** Schema changes ship as Alembic migrations that run when the backend starts, so a newer version opens an older database and keeps its data. The database file lives outside the code (`data/accountable.db`) and is git-ignored.
- **NFR-3 Offline.** After installation, nothing needs the internet: fonts are bundled with `@fontsource` packages, and there are no CDNs or external calls.
- **NFR-4 Performance.** With 5,000 contacts, 2,000 deals, 1,000 organizations and 20,000 activities: every screen shows its data within 1 s of navigation, every API call used by the screens (lists, search, pipeline, dashboard, follow-ups) answers in under 300 ms, and global search shows results within 200 ms. Lists are paginated and sorted on the server, with indexes on the columns used.
- **NFR-5 Browsers.** Current desktop Chrome, Edge, Firefox and Safari, at widths from 1280 px. Below that it still works: the headline panel stacks, and the pipeline board scrolls sideways.
- **NFR-6 Accessibility.** WCAG 2.2 AA, in both light and dark mode: text contrast 4.5:1 (3:1 for large text and UI parts), keyboard access to everything, visible focus, labelled controls, dialogs that trap and return focus, and status changes announced in a live region.
- **NFR-7 Cross-platform commands.** `npm run dev`, `npm test`, `npm run check` and `npm run seed` work the same on Mac, Linux and Windows (no shell-specific syntax in scripts).
- **NFR-8 Test isolation.** Tests use their own database file and ports, never `data/accountable.db`; the test suites and the test-only reset endpoint refuse to run against it. Tests can run while the app is open.
- **NFR-9 No console errors** in normal use in any supported browser.

---

## 5. Architecture

```
Browser (React SPA, Vite dev server :5173)
   │  /api/*  (proxied by Vite to the backend)
   ▼
FastAPI (uvicorn :8000)  ── routers ── services/rules ── SQLAlchemy Core ── SQLite  data/accountable.db
```

- **Backend** (`backend/`): FastAPI with Pydantic v2 models for requests and responses. Routers per resource call a service layer; the service layer holds the business rules (BR-1 to BR-13) and runs each write in one transaction. SQLAlchemy Core (`Table` objects and expressions, no raw SQL). Alembic for migrations. On startup: create `data/` if needed, run migrations, and if the database has no organizations and was just created, load the sample data. Routes take their database connection with `Depends(get_conn, scope="function")`, so each write's transaction commits before the response is sent and an immediate refetch reads the new data.
- **Frontend** (`frontend/`): React + TypeScript + Vite. The dev server proxies `/api` to the backend, so there is one URL for the user: `http://localhost:5173`.
- **Configuration**: `ACCOUNTABLE_DB_PATH` (default `data/accountable.db`) and `ACCOUNTABLE_TODAY` (tests only: fixes "today" so date rules are testable). Ports via `ACCOUNTABLE_API_PORT` (default 8000) and `ACCOUNTABLE_WEB_PORT` (default 5173). `ACCOUNTABLE_TEST_MODE` (end-to-end tests only) mounts `POST /api/_test/reset`, which reseeds the test database.
- **Dates**: dates (`close_date`, `follow_up_date`) are stored as ISO dates; `occurred_at`, `created_at`, `updated_at` as ISO datetimes in the server's local time. Everything runs on one computer, so server-local "today" is the user's today.
- **Money**: stored as integer cents, sent in the API as cents, shown in dollars.

### Libraries

| Need | Library |
|---|---|
| Routing | React Router |
| Server state, caching, optimistic updates | TanStack Query |
| Data tables (server-side sort and pagination) | TanStack Table v8 |
| Charts | Recharts |
| Drag and drop | dnd-kit (`@dnd-kit/core`, `@dnd-kit/sortable`); keyboard moves are handled by the board itself (R-PIPE-6), not dnd-kit's keyboard sensor, for predictable messages and focus |
| Command palette / global search | cmdk |
| Forms and validation | React Hook Form + Zod |
| Accessible dialogs, menus, popovers, tabs, tooltips | Radix UI primitives |
| Toasts | Sonner |
| Keyboard shortcuts | a small handler of our own (`useShortcuts.ts`, with the matcher in `lib/shortcuts.ts`) |
| Icons | Lucide |
| Fonts (offline) | `@fontsource/instrument-sans`, `@fontsource/instrument-serif`, `@fontsource/jetbrains-mono` |
| Styling | CSS Modules with CSS custom properties for the tokens in §9; dark mode swaps the token values, with no new library |
| Backend | FastAPI, uvicorn, SQLAlchemy 2 (Core), Alembic, Pydantic v2 |
| Running both together | concurrently |

---

## 6. Data model

SQLite with foreign keys switched on (`PRAGMA foreign_keys = ON`) and WAL mode. All ids are integers. All tables have `created_at` and `updated_at`.

### organizations

| Column | Type | Notes |
|---|---|---|
| id | integer pk | |
| name | text not null | indexed (`lower(name)`) |
| website | text null | |
| industry | text null | indexed |
| notes | text null | |

### contacts

| Column | Type | Notes |
|---|---|---|
| id | integer pk | |
| name | text not null | indexed |
| email | text null | indexed |
| phone | text null | |
| job_title | text null | |
| organization_id | integer null | FK organizations, `ON DELETE SET NULL`, indexed |
| status | text not null default `lead` | check in (`lead`,`qualified`,`customer`), indexed |

### deals

| Column | Type | Notes |
|---|---|---|
| id | integer pk | |
| name | text not null | indexed |
| organization_id | integer null | FK organizations, `ON DELETE SET NULL`, indexed |
| main_contact_id | integer null | FK contacts, `ON DELETE SET NULL`, indexed |
| stage | text not null | check in the six stages; index on (`stage`, `position`) |
| value_cents | integer not null | ≥ 0 |
| probability | integer not null | 0–100 |
| close_date | date null | indexed |
| position | integer not null | order within the stage (BR-8) |
| furthest_stage | text not null | BR-13 |

### activities

| Column | Type | Notes |
|---|---|---|
| id | integer pk | |
| type | text not null | check in (`note`,`call`,`email`,`stage_change`) |
| description | text not null | |
| occurred_at | datetime not null | indexed |
| contact_id | integer null | FK contacts, `ON DELETE SET NULL`, indexed |
| deal_id | integer null | FK deals, `ON DELETE SET NULL`, indexed |
| follow_up_date | date null | index on (`done`, `follow_up_date`) |
| done | boolean not null default false | |
| from_stage, to_stage | text null | set for `stage_change` only |

The `ON DELETE SET NULL` foreign keys carry out BR-9 to BR-11 in the database itself; the service layer also counts the linked records first, for the confirmation dialog.

---

## 7. API

JSON over HTTP under `/api`. Errors use FastAPI's shape (`{"detail": …}`), with 404 for missing records and 422 for invalid input. Lists return `{"items": [...], "total": n, "page": p, "page_size": s}`.

### Lists

| Method and path | Query parameters |
|---|---|
| `GET /api/organizations` | `q`, `sort` (`name`,`industry`,`website`,`contact_count`,`open_deal_count`,`open_value`), `dir`, `page`, `page_size` |
| `GET /api/contacts` | `q`, `status`, `organization_id`, `sort`, `dir`, `page`, `page_size` |
| `GET /api/contacts/status-counts` | `q` → `{lead, qualified, customer, all}` |
| `GET /api/deals` | `q`, `stage` (a stage or `open`), `organization_id`, `contact_id`, `sort`, `dir`, `page`, `page_size` |

Search is a case-insensitive `LIKE '%q%'` across the listed columns, joined to the organization or contact name where needed. Sort keys are whitelisted.

### Records

| Method and path | Notes |
|---|---|
| `POST/GET/PATCH/DELETE /api/organizations[/{id}]` | `GET` includes `contact_count`, `deal_count` |
| `POST/GET/PATCH/DELETE /api/contacts[/{id}]` | `GET` includes the organization's name |
| `POST/GET/PATCH/DELETE /api/deals[/{id}]` | `GET` includes organization and contact names, `expected_revenue_cents`, `is_late` |
| `GET /api/{organizations\|contacts\|deals}/{id}/delete-impact` | counts of linked records, for the confirmation dialog |
| `GET /api/contacts/{id}/activities`, `GET /api/deals/{id}/activities` | timeline, newest first, paginated (50) |
| `POST /api/activities`, `PATCH/DELETE /api/activities/{id}` | `PATCH`/`DELETE` refused (409) for `stage_change` |
| `PATCH /api/activities/{id}/done` | `{done: bool}` |

`PATCH /api/deals/{id}` applies BR-2 to BR-5 and BR-8 (top of the new column) when the stage changes.

### Pipeline

| Method and path | Notes |
|---|---|
| `GET /api/pipeline` | `q` and `filter` (`late`, `month` or `all`) optional. Returns six columns, each `{stage, count, value_cents, expected_cents, deals: [first 50 by position]}`, plus board totals over open stages, the Late count and whether a filter is on |
| `GET /api/pipeline/{stage}` | `offset`, `limit` (default 30, at most 200), `q`, `filter`: more cards for one column |
| `POST /api/deals/{id}/move` | `{stage, index}`. Applies BR-2 to BR-5 and BR-8 in one transaction. Returns the updated deal and the new totals for the affected columns and the board |

### Dashboard and search

| Method and path | Returns |
|---|---|
| `GET /api/dashboard` | `kpis`, `revenue_by_month[12]`, `closed_by_month[12]` (won and lost counts and values), `funnel[5]`, `open_by_stage[4]`, `follow_ups {overdue, today, upcoming}`, `recent_activity[15]` |
| `GET /api/follow-ups` | every open follow-up, `{overdue, today, upcoming}`, each `{count, items}` (the dashboard holds the first 50 of each; this is its "Show all", R-DASH-6) |
| `GET /api/search?q=` | `{organizations[≤5], contacts[≤5], deals[≤5]}` |
| `GET /api/meta` | stages with default probabilities, today's date, app version |
| `POST /api/_test/reset` | end-to-end tests only (`ACCOUNTABLE_TEST_MODE`): reseeds the test database; refused for `data/accountable.db` |

---

## 8. Frontend structure

```
frontend/src/
  main.tsx, App.tsx            routes, providers (QueryClient, Toaster, Tooltip)
  ui.tsx, usePageActions.ts    shared UI state: open forms, dialogs, page actions for shortcuts
  useShortcuts.ts              keyboard shortcuts (§3.11)
  api/                         typed fetch client, query keys and TanStack Query hooks per resource
  lib/                         pure, unit-tested logic: money, dates, stages, probability, late, totals,
                               move (card order), funnel, follow-ups, headline, highlight, deleteImpact, shortcuts,
                               theme (read, save and apply the light or dark choice)
  styles/                      tokens.css (design tokens for both modes, §9), global.css
  components/
    layout/                    Shell, Rail, Header, ThemeToggle
    table/                     DataTable (TanStack Table, server mode), SearchBox, Pagination, URL state
    forms/                     FormDialog, FormHost, OrganizationForm, ContactForm, DealForm, ActivityForm,
                               RecordPicker, Field, schemas (Zod)
    ui/                        Button, Badge, Chips, Dialog, ConfirmDelete, Menu, Money, DateCell,
                               ProbabilityRing, StageStepper, Tooltip, EmptyState, VisuallyHidden
    timeline/                  Timeline, TimelineItem, FollowUpCheckbox
    charts/                    RevenueChart, ClosedChart, Funnel (custom SVG), StageBars, ChartTable
    dashboard/                 Headline, FollowUps
    pipeline/                  Board, Column, DealCard, MoveMenu, TotalsStrip, keyboardMove, usePipelineMove
    search/                    CommandPalette, ShortcutsPanel
  pages/                       Dashboard, Organizations, OrganizationDetail, Contacts, ContactDetail,
                               Deals, DealDetail, Pipeline, NotFound
```

Dark mode is the attribute `data-theme="dark"` on `<html>`; without it the page is light. A small inline script in `frontend/index.html` reads `localStorage` and sets the attribute before the app's CSS and scripts load, so there is no flash; `lib/theme.ts` reads, saves and applies the choice after that. The attribute also sets CSS `color-scheme`, so scrollbars and native controls match the mode.

Routes: `/` (Dashboard), `/organizations`, `/organizations/:id`, `/contacts`, `/contacts/:id`, `/deals`, `/deals/:id`, `/pipeline`.

After any write, the affected queries are invalidated (the record, its lists, the pipeline, the dashboard and search), so every screen shows the change without a refresh. The pipeline move is optimistic: on drop the board cache is updated using the same order and totals logic as the backend (`lib/move.ts`, `lib/totals.ts`), renumbering every card's `position` as BR-8 does, then replaced with the server's response.

---

## 9. Visual design system

From the brand skill. Two modes: light (the default) and dark. Type, shape, spacing and layout are the same in both; only the colour tokens change.

### 9.1 Type

| Use | Font | Size / weight |
|---|---|---|
| Page title | Instrument Sans | 26 px / 600, with a 13 px "Accountable" label above |
| Section and card titles | Instrument Sans | 16 px / 600 |
| Body, table cells, forms | Instrument Sans | 14 px / 400 |
| Labels, table headings | Instrument Sans | 12 px / 600, letter-spacing 0.02em |
| KPI and board-total figures | JetBrains Mono | 28 px / 500 (24 px in the pipeline strip), tabular, with a small "USD" after money |
| Money, counts, percentages, dates in tables | JetBrains Mono | 13 px / 400, tabular, right-aligned for numbers |
| Accent: headline-panel line, empty-state lines | Instrument Serif | 26 px italic, white on Midnight |

The headline panel opens with a short serif line, e.g. "Good morning. You have 3 overdue follow-ups and $239k in negotiation." It states facts; no slogans. The overdue part is in light Raspberry (`--raspberry-on-dark`).

### 9.2 Colour tokens

Every colour the app uses is a token in `frontend/src/styles/tokens.css`: the light values on `:root`, the dark values on `:root[data-theme="dark"]`. Components, CSS Modules and charts use only tokens (`var(--…)`), never colour literals, so a mode is switched in one place. Light values are exactly those the app had before dark mode; the one exception is toasts, whose text and outline now use `--ink` and `--line` instead of Sonner's own near-black and grey.

Contrast figures in brackets are for the dark value: on the page (`#04232E`), on black panels, and on raised surfaces (`#0B2D39`), the lowest of the three unless stated.

| Token | Light | Dark | Use |
|---|---|---|---|
| `--page` | `#F0F4F5` | `#04232E` | page background (brand) |
| `--panel` | `#FFFFFF` | `#000000` | panels, cards, the table (brand: black panels and cards) |
| `--raised` | `#FFFFFF` | `#0B2D39` | dialogs, menus, popovers, tooltips, the command palette, the shortcuts panel, toasts |
| `--ink` | Midnight `#073B4C` | Sea Mist `#CDD8DB` | text, icons (light 10.9:1 on page, 12.1:1 on white; dark 10.0:1) |
| `--ink-muted` | `#4F6E79` | `#8FA9B1` | secondary text (light 4.9:1 on page; dark 5.9:1) |
| `--line` | `#E1E8EA` | `#1D3B45` | table row dividers |
| `--control-line` | `#B9C8CD` | `#5F7C86` | input and picker outlines (dark 3.3:1) |
| `--checkbox-line` | `#6B8790` | `#7F9AA2` | follow-up checkbox outline (dark 4.9:1) |
| `--hover` | `#E4ECEE` | `#0E252C` | row and list hover fill |
| `--kbd-edge` | Sea Mist `#CDD8DB` | `#3A5862` | the underline of key caps (`kbd`) in the command palette and shortcuts panel |
| `--sea` | Sea Green `#06D6A0` | same | primary buttons (Midnight text, 6.4:1), Won, positive chart series |
| `--sea-hover` | `#05C793` | `#2FE0B0` | primary button hover |
| `--sea-text` | `#037A5B` | `#3EE6B8` | Sea Green as text (light 5.3:1 on white; dark 9.1:1) |
| `--marigold` | Marigold `#FFC145` | same | Proposal, secondary series (Midnight text, 7.5:1) |
| `--marigold-text` | `#8A5A00` | `#FFD27A` | Marigold as text (light 5.9:1; dark 10.2:1) |
| `--coral` | Coral `#F78C6B` | same | Negotiation, tertiary series (Midnight text, 5.1:1) |
| `--coral-text` | `#B2452A` | `#FFA98E` | Coral as text (light 5.6:1; dark 7.8:1) |
| `--cerulean` | Cerulean `#118AB2` | same | information, links' hover fill, New |
| `--cerulean-text` | `#0E7596` | `#5CC6EA` | links and information text (light 5.3:1; dark 7.4:1) |
| `--raspberry` | Raspberry `#EF476F` | same | late, overdue, Lost, delete |
| `--raspberry-hover` | `#B01F44` | same | Delete button hover |
| `--danger` | `#C8264F` | same | the Delete button and the active Overdue tab, with `--on-accent` text (5.5:1); it stays dark in dark mode so white text still passes |
| `--raspberry-text` | `#C8264F` | `#FF8FA8` | alert text (light 5.5:1; dark 6.7:1) |
| `--on-accent` | white `#FFFFFF` | same | text on Cerulean and Raspberry buttons (large or bold only, see below) |
| `--on-bright` | Midnight `#073B4C` | same | text on the bright fills: the primary button, the logo tile, the pipeline's "Filtered" badge |
| `--focus` | Cerulean `#118AB2` | `#4FB8DC` | focus ring (dark 6.4:1, and 5.3:1 on Midnight) |
| `--chip-active`, `--chip-active-text` | Midnight, white | Sea Mist, `#04232E` | the active quick-filter chip, tab and segmented option (dark 11.2:1) |
| `--tooltip`, `--tooltip-text` | Midnight, white | `#0B2D39`, Sea Mist | tooltips: dark in light mode as before, on the raised surface in dark mode (10.0:1) |
| `--stage-won` | `#037A5B` | `#049670` | Won's dots, rings, bars and funnel band; in dark mode a deeper green than Qualified's Sea Green, so the two read apart (dark 4.3:1 as a UI part). Won's text keeps `--sea-text` |
| `--dot-neutral` | Sea Mist `#CDD8DB` | `#4A6670` | timeline dots for activities that aren't stage changes |
| `--scrim` | Midnight at 32% | black at 60% | the backdrop behind dialogs |
| `--chart-cursor` | Midnight at 5% | Sea Mist at 6% | the band behind the hovered month in the deals-closed chart |
| `--shadow-panel`, `--shadow-control`, `--shadow-card-hover`, `--shadow-lifted`, `--shadow-tip`, `--shadow-menu`, `--shadow-raised` | Midnight at 5–25% | black at 40–60% | panel, control, pipeline card (hover and lifted), chart tooltip, menu and popover, and dialog and command palette shadows |
| `--midnight-panel` | Midnight `#073B4C` | same | the icon rail, the dashboard headline panel, the pipeline totals strip |
| `--on-dark` | white `#FFFFFF` | same | figures and titles on Midnight (12.1:1) |
| `--on-dark-muted` | Sea Mist `#CDD8DB` | same | labels and axis text on Midnight (8.3:1) |
| `--sea-on-dark` | Sea Green `#06D6A0` | same | chart line, totals and good news on Midnight (6.4:1) |
| `--raspberry-on-dark` | `#FF8FA8` | same | alerts on Midnight, Raspberry lightened as the brand asks (5.6:1) |
| `--midnight-hover`, `--midnight-current` | Sea Mist at 10%, Sea Green at 16% | same | on Midnight: the rail buttons' hover fill, the current section's tile |
| `--midnight-fill`, `--midnight-grid`, `--midnight-cursor` | Sea Mist at 12% and 16%, white at 35% | same | on Midnight: the totals strip's bar track, the revenue chart's grid lines and hover line |
| `--card-well` | `#F7FAFA` | `#0B1D23` | pipeline cards inside open columns; Won and Lost column backgrounds |
| `--sea-tint`, `--marigold-tint`, `--coral-tint`, `--cerulean-tint`, `--raspberry-tint` | 15% tints on white (`#D9F8EF`, `#FFF3D9`, `#FDE8E1`, `#E6F2F6`, `#FDE9EE`) | 18% of the colour on black (`#01271D`, `#2E230C`, `#2C1913`, `#031920`, `#2B0D14`) | badge, pill and pale-bar fills, with the matching `-text` token as text (dark 8.3:1 or more) |
| `--neutral-tint`, `--cerulean-wash` | `#F0F4F5`, `#EEF6F9` | `#10262D`, `#082630` | grey badges; the "Add deal" button fill |

Contrast note: the brand pairs Cerulean and Raspberry with white text, which reaches 4.0:1 and 3.6:1, enough for large or bold text (3:1) but not small text (4.5:1). So white-on-Cerulean and white-on-Raspberry are used only at 14 px bold or larger; the Delete button uses the darker `--danger` instead (5.5:1). Small badges use a 15% tint of the colour as the fill with the `-text` shade as the text, e.g. "Late" is `--raspberry-text` on `--raspberry-tint`. Cerulean is never used as text on Midnight (3.0:1). The same rules hold in dark mode: buttons and fills keep the brand colours with the same text on them, and text in a brand colour uses its `-text` token, which dark mode lightens as the brand asks.

Series order, per the brand: Sea Green, Marigold, Coral, then Cerulean, then Raspberry. Stage colours (§2.2) follow the pipeline's flow: New Cerulean, Qualified Sea Green, Proposal Marigold, Negotiation Coral; Won uses `--stage-won` and Lost Raspberry, so the closed columns read differently from the open ones.

### 9.3 Surfaces and shape

- Panels: `--panel` (white, or black in dark mode), radius 18 px, no outline, a soft shadow (`--shadow-panel`; in light mode `0 1px 2px rgba(7,59,76,.05), 0 6px 20px rgba(7,59,76,.05)`). Cards inside panels: radius 14 px.
- Raised surfaces (dialogs, menus, popovers, the command palette, the shortcuts panel, toasts, chart tooltips) use `--raised`; the rail's tooltips use `--tooltip`, which is Midnight in light mode and `--raised` in dark mode. Toasts are Sonner's, coloured through its variables from `--raised`, `--line` and `--ink` (the `toast` class in `global.css`). In light mode that is white, as panels are; in dark mode it is a deep blue-green a step lighter than the page, because a shadow can't lift a black surface off black panels.
- Midnight surfaces, used sparingly so they stay the focal point: the 76 px icon rail (full height), the dashboard headline panel and the pipeline totals strip, radius 18 px. In light mode nothing else is dark. In dark mode they stay Midnight, and read as slightly lighter, raised surfaces against the darker page and black panels; what sits on them (the revenue chart, totals, the rail's icons) looks the same in both modes.
- Icon rail: Sea Green logo tile at the top; 48 px icon buttons in Sea Mist; the current section is Sea Green on a 16% Sea Green tile. No user avatar, since there are no accounts. At the bottom, the dark mode toggle and the shortcuts button, both 48 px icon buttons in Sea Mist.
- No borders on one edge of a panel, no rule across the top of the page.
- Pipeline columns: panels, radius 18 px; Won and Lost columns use `--card-well` with no shadow so they read as closed. Column header: a pill in the stage's tint with a colour dot, the stage name and the count; then the value in mono and the expected revenue (or "Not in board totals") under it; then an "Add deal" button tinted Cerulean.
- Pipeline cards: `--card-well` inside open columns, `--panel` inside closed ones, radius 14 px; probability ring 34 px; contact initials in a 22 px Midnight circle with white text, in both modes. A focused or lifted card has a 2 px `--panel` gap and a 2 px `--focus` ring.
- Quick filter chips: `--panel`, radius 10 px; the active one uses `--chip-active` (Midnight with white text in light mode, Sea Mist with dark text in dark mode, since Midnight barely stands out on the dark page).
- Charts take every colour from tokens, so they follow the mode: series in the brand colours, axis labels in `--ink-muted`, grid lines in `--line`, tooltips on `--raised` (the revenue chart, on Midnight, keeps the on-dark tokens). The funnel and stage bars keep the stage colours; pale bars use the tints.
- Gradients: one only, a subtle fill under the revenue line (Sea Green at 28% fading to 0%, on Midnight).
- Spacing on a 4 px grid; page padding 22 px top, 32 px sides; gaps between panels 20 px, between pipeline columns 14 px.
- Focus ring: 2 px `--focus` outline (Cerulean in light mode, lighter Cerulean in dark mode) with 2 px offset, on every focusable element.
- Motion: 150 ms ease-out for hovers and menus; cards lift slightly while dragged; respects `prefers-reduced-motion`. Switching mode is instant, with no colour transition.

### 9.4 Words and numbers

- Plain business English, short labels, sentence case: "Add deal", "Log activity", "Mark done", "Expected revenue". No exclamation marks, no jargon.
- Money always shows its currency: `$12,500` with "USD" in column headings ("Value (USD)") and beside KPI figures ("$1.24M USD"). Large figures abbreviate on the dashboard (`$1.24M`) with the full amount in the tooltip; tables show full amounts without cents unless cents are present.
- Dates: "8 Dec 2026" in tables, "Today", "Tomorrow", "3 days overdue" for follow-ups.
- Empty states say what to do: "No deals yet. Add one to start the pipeline."

---

## 10. Screens

Every screen has the same layout in light and dark mode; only the colours change (§9.2). Screenshots of the dashboard and the pipeline in dark mode are in `docs/mockups/` (`dark-dashboard.png`, `dark-pipeline.png`).

### Dashboard

See `docs/mockups/option-2-dashboard.png`.

```
┌rail┐ Accountable
│ A  │ Dashboard            [ Search organizations, contacts, deals  ⌘K ]        [ + New ]
│ ▣  │ ┌ Midnight headline panel ───────────────────────────────────────────────────────┐
│ ▥  │ │ Good morning. You have 3 overdue     │ Revenue won · last 12 months   $1,168,000 │
│ ☺  │ │ follow-ups and $239k in negotiation. │        ╭─╮     ╭╮   ╭─╮                   │
│ $  │ │ Revenue won Dec   Deals won Dec      │   ╭─╮╭╯ ╰─╮╭─╯╰─╮╭╯  ╰╮   (Sea Green)    │
│ ▦  │ │ Open pipeline     Expected revenue   │ ──╯ ╰╯    ╰╯    ╰╯    ╰─                 │
│    │ └──────────────────────────────────────────────────────────────────────────────┘
│    │ ┌ Sales funnel (full width, flowing bands New → Won, figures under each) ──────────┐
│    │ └──────────────────────────────────────────────────────────────────────────────┘
│    │ ┌ Deals closed (won/lost bars) ─────────────┐ ┌ Open pipeline by stage ─────────────┐
│    │ └───────────────────────────────────────────┘ └─────────────────────────────────────┘
│    │ ┌ Follow-ups (tabs, rows with badges) ──────┐ ┌ Recent activity (timeline) ─────────┐
└────┘ └───────────────────────────────────────────┘ └─────────────────────────────────────┘
```

Headline panel: 330 px text column beside the chart. Below it a 12-column grid: funnel (12), deals closed (7) beside pipeline by stage (5), follow-ups (7) beside recent activity (5).

### Organizations, Contacts, Deals (tables)

Page header with title, record count, search box, filters (Contacts: status chips; Deals: stage menu) and "Add …" button. A white panel holds the table: sticky header row, row hover tint, row actions (Edit, Delete) in a "⋯" menu and on hover, pagination at the foot. Status and stage appear as tinted badges.

### Record pages

Two columns: left (4/12) a details panel with an Edit button and the related links; right (8/12) tabs or stacked panels for related records and the timeline. The deal page leads with the stage stepper and three figures: value, probability, expected revenue.

### Pipeline

See `docs/mockups/option-2-pipeline.png`. From the top: the header; the Midnight totals strip (R-PIPE-2); a toolbar with the quick filter chips on the left and the filter box on the right (R-PIPE-8); the message bar while a card is picked up (R-PIPE-6); then the board of six equal columns. At 1440 px all six columns fit without sideways scrolling; narrower windows scroll the board sideways. Each column scrolls vertically with its header fixed. A dragged card lifts and shows a placeholder where it will land.

---

## 11. Sample data

Generated by `backend/app/seed.py` from a fixed random seed, with dates relative to today, so the screens look current whenever it is run.

- **25 organizations** across at least 8 industries (logistics, healthcare, software, manufacturing, retail, finance, education, hospitality), with websites and some notes. Invented names only.
- **120 contacts**: about 50 leads, 35 qualified, 35 customers; most belong to an organization, a few don't; realistic names, job titles, emails on the organization's domain, phone numbers.
- **70 deals** at every stage: 10 New, 10 Qualified, 10 Proposal, 8 Negotiation open; 20 Won and 12 Lost spread over the past 12 months (so both charts have every month filled, with a Lost deal in each month); open deals expected to close over the next 4 months, with 5 running late. Values from $2,000 to $180,000. A few probabilities set by hand. `furthest_stage` set consistently, and Won deals' main contacts are customers.
- **300 activities**: notes, calls and emails over the past 6 months, linked to contacts, deals or both; stage-change entries matching each deal's history; about 25 open follow-ups (6 overdue, 3 due today, the rest in the next two weeks) and some done.

`npm run seed` empties the database and loads the sample data, creating the file if needed. It resets the file in place rather than deleting it, so an app that is running sees the reset: on Linux and macOS, a running app would otherwise keep using the deleted file. A separate `backend/app/seed_large.py` (used by the performance test, not by users) generates 1,000 organizations, 5,000 contacts, 2,000 deals and 20,000 activities.

---

## 12. Testing

`npm test` runs all three suites in turn (`scripts/test.mjs`), stops at the first suite that fails, exits non-zero, and ends with "All tests passed." only when all pass. One suite at a time: `npm run test:api`, `npm run test:web`, `npm run test:e2e`. Both unit suites measure coverage and fail below 80% (lines, and for the frontend also statements, functions and branches): pytest-cov over `backend/app` (settings in `pyproject.toml`), Vitest's v8 coverage over `frontend/src` (`frontend/vitest.config.ts`). The timing tests are marked `no_cover`, since coverage tracing slows them.

- **Backend unit and API tests (pytest)**, with a temporary database per test session and `ACCOUNTABLE_TODAY` fixed:
  - BR-1 to BR-13, one or more tests each: default and hand-set probabilities, stage change resets probability, close date on Won/Lost, contact becomes customer, stage-change activity created, expected revenue and totals (open only), late, card order for moves within and across columns and to the ends, delete effects for each record type, follow-up grouping, funnel reach.
  - API: create with only the required fields, validation errors, list search/sort/pagination, delete-impact counts, `stage_change` activities can't be edited.
  - Migrations: a database at the first migration, with the sample data, upgrades to head with every row intact (NFR-2).
  - Performance: with the large data set, each list, search, pipeline, dashboard and follow-ups call answers in under 300 ms.
- **Frontend unit tests (Vitest + Testing Library)**: money and date formatting, totals and optimistic move logic, form validation, the delete dialog's wording, keyboard shortcut handling, the theme logic (light by default, saving and reading the choice, unknown values and unreadable storage fall back to light), the dark mode toggle and the `T` shortcut, and a check that no file under `frontend/src` other than `tokens.css` holds a colour literal (hex, `rgb(` or `rgba(`).
- **End-to-end (Playwright Test, installed Google Chrome)**: the config (`e2e/playwright.config.ts`) starts the backend on a test database (freshly seeded) and the frontend on their own ports, then runs:
  1. Dashboard loads with sample data, all charts present, no console errors.
  2. Add, search, sort, edit and delete an organization, a contact and a deal; reload and check each change persisted.
  3. Contacts status filter; record pages show linked records.
  4. Pipeline: drag a card to another column (stage and probability change, totals change at once, deals table shows both); drag within a column; reload and check the order; drag to Won and check close date, contact status and timeline entry; add a deal in a column; late cards marked.
  5. Keyboard-only pipeline move.
  6. Log an activity with a follow-up; it appears in the timeline and on the dashboard; mark it done and it leaves the dashboard.
  7. Global search and shortcuts.
  8. Delete confirmation wording and effects.
  9. Accessibility scan with `@axe-core/playwright` on every screen, form dialog, record picker, row menu, delete dialog, global search and the shortcuts panel, with no serious or critical issues, in light mode and again in dark mode.
  10. `npm run seed` restores the sample data; changes survive a reload.
  11. Dark mode: the app opens in light mode; the rail toggle and the `T` shortcut switch it (the `data-theme` attribute, the toggle's `aria-pressed` and the page colour all change); the choice is still on after a reload and after moving to another section; switching back to light is remembered too.

  `E2E_BROWSER=firefox|webkit npm run test:e2e` runs the same tests in Playwright's Firefox or WebKit, by hand.
- **On demand (`npm run test:perf`)**: in the browser with the large data set, each screen's load time (limit 1 s) and search (limit 200 ms), plus long-column pipeline behaviour (Show more, Move down from the last card shown, focus and message when a card leaves view, leaving and coming back). Takes about a minute; not part of `npm test`.

Tests never touch `data/accountable.db` (NFR-8).

### Code checks

`npm run check` (`scripts/check.mjs`) runs every check below, then `npm test`, and fails if any fails; it runs them all even after a failure, so one run lists everything to fix. `npm run check:quick` runs the same but only the unit tests, not the end-to-end ones. `npm run format` fixes the formatting (Prettier, then ruff format).

| Check | Tool and settings |
|---|---|
| Formatting, frontend, e2e and scripts | Prettier (`.prettierrc.json`: print width 100; `.prettierignore` limits it to `frontend/`, `e2e/`, `scripts/`) |
| Lint, frontend, e2e and scripts | ESLint 9 (`eslint.config.js`): `@eslint/js` and `typescript-eslint` recommended, `react-hooks` and `jsx-a11y` recommended for `frontend/src` (with `react-hooks/incompatible-library` off: it only says the React Compiler can't optimise TanStack Table, and the app doesn't use the compiler), `complexity` at most 15; no warnings allowed |
| Formatting and lint, backend | `ruff format` and `ruff check` (`pyproject.toml`: line length 100, ruff's default rules plus C901 with max complexity 15) |
| Types | `tsc` for the frontend and for `e2e/`; `ty check` for `backend/` |
| Secrets | gitleaks (`scripts/gitleaks.mjs`, `.gitleaks.toml`): the git history and the working tree, with gitleaks' default rules; it allows the git-ignored `.env` and skips installed dependencies and generated output. The script downloads a pinned, checksum-checked gitleaks into `node_modules/.cache/` on first use, so nothing needs installing by hand. |

**Hooks.**
- *Git pre-commit* (`lefthook.yml`; `npm install` sets it up with `lefthook install`): formats the staged files with Prettier and ruff format and stages the result. Then it runs ESLint and ruff check on the staged files, tsc and ty on the whole project, and gitleaks on the staged changes (`scripts/gitleaks.mjs --staged`). It runs no tests, so it stays quick (about 4 s). `git commit --no-verify` skips it.
- *Claude Code* (`.claude/settings.json`, scripts in `.claude/hooks/`):
  - A Stop hook (`check-on-stop.mjs`) runs `npm run check:quick` when Claude finishes a turn. If it fails, the hook sends the failed checks' output back to Claude to fix. It blocks only once per turn: when Claude is already continuing because of it, it lets Claude stop.
  - A PreToolUse hook (`protect-env.mjs`) refuses any edit to a `.env` file, whether by Claude's file tools or by a shell command that mentions `.env` and writes, copies, moves or deletes files or runs a script. It errs on the safe side, so a shell command that merely mentions `.env` next to such a command is refused too; `.env.example` stays editable.

**Subagents.** Two Claude Code subagents in `.claude/agents/`, both on Sonnet, report and change nothing:
- `reviewer` reviews a branch's changes against `docs/REVIEW.md` and reports findings by severity. It has Read, Grep, Glob and Bash, and its instructions limit Bash to commands that only read (`git diff`, `git log`, `git show`, `grep` and the like).
- `ui-check` opens each page of the running app with the Playwright MCP server (`.mcp.json`), in light and dark mode, takes screenshots into `.playwright-mcp/` (git-ignored) and checks them against the brand skill and this spec, reporting anything off-brand or broken.

**CI.** `.github/workflows/ci.yml` runs one job, `check`, on every push to any branch, on `ubuntu-latest`:
1. It checks out the whole history.
2. It installs gitleaks (the same pinned version as `scripts/gitleaks.mjs`, checksum-checked) and scans the history and the tree, so a leaked secret fails the run straight away.
3. It sets up Node 26 and the latest uv, runs `npm ci`, then `npm run check`. The end-to-end tests use the Google Chrome already on the runner.
4. If the run fails, it uploads `playwright-report/` and `test-results/` as the `playwright-report` artifact. On CI (`CI` set), Playwright writes an HTML report there as well as its list output.

The workflow uses no secrets.

The frontend type-checks with TypeScript 7 (`frontend/`'s own `typescript`); typescript-eslint needs TypeScript's JavaScript API, which TypeScript 7 doesn't have, so the repo root installs `typescript` as an alias of `@typescript/typescript6` for ESLint only.

---

## 13. Commands, files and setup

```
package.json            npm workspaces: ["frontend"]; scripts below
pyproject.toml, uv.lock
scripts/                api.mjs, seed.mjs, test.mjs, check.mjs, gitleaks.mjs (Node, so they work on every OS)
lefthook.yml            the git pre-commit hook
.github/workflows/      ci.yml: npm run check on every push
.claude/                Claude Code settings; agents/ (reviewer, ui-check); hooks/ (check-on-stop.mjs, protect-env.mjs); skills/
backend/app/            main.py, config.py, clock.py, db.py (tables), migrate.py, deps.py, rules.py, stages.py,
                        money.py, schemas.py, services/, routers/, seed.py, seed_large.py
backend/migrations/     Alembic (0001_initial)
backend/tests/
frontend/               Vite app (§8)
e2e/                    Playwright tests and config; e2e/perf/ for npm run test:perf
data/                   accountable.db (git-ignored)
docs/                   spec.md (this file), TECH_STACK.md, STATUS.md, REVIEW.md, mockups/,
                        changes/<branch>/ (each change's intent.md and plan.md)
```

| Command | Does |
|---|---|
| `npm install` | installs the frontend and test tools; a `postinstall` runs `uv sync` for the backend |
| `npm run dev` | starts the backend (:8000) and the frontend (:5173) with concurrently; open http://localhost:5173 |
| `npm test` | backend pytest, frontend Vitest (both with coverage of at least 80%), then Playwright |
| `npm run check` | formatting, lint, complexity, types and secrets checks, then `npm test` (§12) |
| `npm run check:quick` | the same without the end-to-end tests |
| `npm run format` | fixes the formatting of the frontend, e2e, scripts and backend |
| `npm run test:perf` | the on-demand large-data browser tests (§12) |
| `npm run seed` | resets the database to the sample data (asks nothing; documented as erasing all changes) |

Prerequisites: Node.js 24+, uv (which provides Python 3.12), Google Chrome for the end-to-end tests. The plain-words guide for a non-technical user (how to install, start and reset, and where the data is kept) is the "How to run" section of `docs/STATUS.md`; the repo's `README.md` is the course's guide and stays as it is (TECH_STACK.md).

---

## 14. Decisions

Design choices, with their reasons where they aren't obvious. Changing one is a change to the product.

1. **Stage colours**: New Cerulean, Qualified Sea Green, Proposal Marigold, Negotiation Coral, Won dark Sea Green, Lost Raspberry.
2. **Funnel**: value that has *reached* each stage, using a stored `furthest_stage` per deal (BR-13).
3. **Stage-change entries** can't be edited or deleted: they are the deal's history.
4. **Moving out of Won/Lost** keeps the close date; the main contact's status isn't changed back.
5. **Close date and "today"** use the computer's local date.
6. **Card placement**: deals created or moved by a form go to the top of their column.
7. **Large columns** show 50 cards at first, with "Show more" (R-PIPE-10).
8. **Money display**: `$` amounts with "USD" in headings and beside dashboard figures.
9. **White text on Cerulean and Raspberry** only at large or bold sizes, to meet WCAG AA; small badges use tints.
10. **User guide location**: the install, start and reset guide is in `docs/STATUS.md`, because `README.md` is the course's guide and stays as it is.
11. **Server-side tables**: search, sort and pagination run in the backend, to stay fast at 5,000 contacts.
12. **Visual design**: mockup option 2, "Midnight hero". Options 1 and 3 stay in `docs/mockups/` for reference only. Differences from the mockup: no user avatar in the rail (no accounts), a shortcuts button at the bottom of the rail, columns that scroll inside themselves, and 15 recent activities (R-DASH-7).
13. **Charts and the palette**: the brand's stage colours fall just short of the dataviz palette's distinctness check for Proposal next to Negotiation, and of contrast on white, so every chart labels its marks directly, keeps gaps between bands and has a table view.
14. **Shortcuts** use a small handler of our own rather than a library, and pipeline keyboard moves are handled by the board rather than dnd-kit's keyboard sensor (§5).
15. **Dark mode** uses the brand skill's dark surfaces (page `#04232E`, black panels and cards), with brand colours lightened for text. It is chosen by hand only, not from the device's setting, and light stays the default.
16. **Dark mode choice in the browser**: kept in `localStorage` rather than the database, so it applies before the first paint with no flash. It is the one exception to NFR-1, because it is a display preference, not business data.
17. **Midnight surfaces in dark mode** stay Midnight, keeping the "Midnight hero" look as slightly lighter, raised surfaces on the darker page.
18. **Raised surfaces in dark mode** (dialogs, menus, tooltips, toasts) use `#0B2D39` rather than black, because shadows don't show on black and a black dialog would merge with the black panels behind it.
19. **Dark mode shortcut** is `T`, free in §3.11 and easy to remember as "theme".
20. **Won in dark mode** uses its own token, `--stage-won`: the dark `--sea-text` is brighter than Sea Green, so Won would otherwise read like Qualified in the funnel and on the pipeline. In light mode it is the same dark Sea Green as before.
