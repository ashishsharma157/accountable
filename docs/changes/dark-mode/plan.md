# Plan: dark mode

Builds the dark mode in `intent.md`, as `docs/spec.md` describes it: R-SHELL-7, the `T` shortcut, §9.2's light and dark tokens, and end-to-end test 11. No new dependencies: the modes are CSS custom properties switched by a `data-theme` attribute, and the choice is kept in `localStorage`.

## Files that change

### Frontend

| File | Change |
|---|---|
| `frontend/index.html` | A short inline script in `<head>`, before the app loads: reads `localStorage["accountable.theme"]` in a `try`, and sets `data-theme="dark"` on `<html>` only when the value is `dark`. This is what stops a dark page flashing light. |
| `frontend/src/styles/tokens.css` | Adds the new tokens from §9.2 (`--raised`, `--control-line`, `--hover`, `--sea-hover`, `--raspberry-hover`, `--on-accent`, `--focus`, `--chip-active`, `--chip-active-text`, `--dot-neutral`, `--scrim`, `--shadow-raised`) with today's light values, plus tokens for the translucent fills on Midnight (rail hover, rail current tile, totals strip fill), which are the same in both modes. Then a `:root[data-theme="dark"]` block with every dark value, and `color-scheme: light` / `dark`. |
| `frontend/src/styles/global.css` | Focus ring uses `--focus` (now `--cerulean`). Toast styles (Sonner's `toast` class) use `--raised`, `--ink` and `--shadow-raised`. |
| `frontend/src/lib/theme.ts` (new) | Pure, testable theme logic: `readTheme(storage)` (light unless the stored value is `dark`; light if storage throws), `saveTheme(storage, theme)` (ignores a storage that throws), `applyTheme(root, theme)`, `toggleTheme()`, and a tiny subscribe/get store so the rail button and the shortcut stay in step. |
| `frontend/src/lib/theme.test.ts` (new) | Unit tests, see Proof. |
| `frontend/src/lib/shortcuts.ts`, `shortcuts.test.ts` | A new `toggle-theme` shortcut, key `T`, label "Switch between light and dark mode". The shortcuts panel lists it, because it reads this list. |
| `frontend/src/useShortcuts.ts` | Maps `toggle-theme` to `toggleTheme()`. |
| `frontend/src/components/layout/ThemeToggle.tsx` (new), `ThemeToggle.test.tsx` (new) | The rail button: moon or sun icon (Lucide `Moon` / `Sun`), accessible name "Dark mode", `aria-pressed`, tooltip "Dark mode (T)" or "Light mode (T)". |
| `frontend/src/components/layout/Rail.tsx`, `Rail.test.tsx` | Puts the toggle in the rail's foot, above the shortcuts button. |
| `frontend/src/components/layout/layout.module.css` | Rail colour literals (lines 44–45, 49, 70–71) become tokens. |
| `frontend/src/components/charts/ClosedChart.tsx`, `RevenueChart.tsx` | Colour constants become `var(--…)` (series, axis text, grid, cursor, dots). The revenue chart keeps the on-dark tokens. |
| `frontend/src/components/timeline/TimelineItem.tsx`, `timeline.module.css` | The neutral dot uses `--dot-neutral`; the white rings and fills use `--panel`. |
| `frontend/src/components/dashboard/dashboard.module.css` | Literals at lines 101, 105, 299 and 307 become tokens (`--raised`, `--shadow-raised`, `--on-accent`). |
| `frontend/src/components/forms/forms.module.css` | Input outline uses `--control-line`; popover shadow uses `--shadow-raised`; white text uses `--on-accent`; dialog and picker surfaces use `--raised`. |
| `frontend/src/components/pipeline/pipeline.module.css` | Strip fill, card shadows, the 2 px white rings around lifted and late cards (become `--panel`), white text (becomes `--on-accent`). |
| `frontend/src/components/search/search.module.css` | Palette surface `--raised`, shadow `--shadow-raised`, the divider uses `--line`. |
| `frontend/src/components/ui/ui.module.css` | Button hovers (`--sea-hover`, `--raspberry-hover`), `--on-accent`, the dialog scrim (`--scrim`), dialog, menu and tooltip surfaces (`--raised`) and shadows, and the active chip (`--chip-active`, `--chip-active-text`). |
| `frontend/src/pages/pages.module.css` | The hover fill at line 192 uses `--hover`. |
| `frontend/src/styles/no-colour-literals.test.ts` (new) | A unit test that reads every `.css`, `.ts` and `.tsx` file under `frontend/src` (except `tokens.css` and itself) and fails on any hex, `rgb(` or `rgba(` colour. It enforces "colours in one place" from now on. |

### End-to-end

| File | Change |
|---|---|
| `e2e/theme.spec.ts` (new) | Test 11, see Proof. |
| `e2e/fixtures.ts` | A `darkMode(page)` helper that sets `localStorage["accountable.theme"] = "dark"` with `page.addInitScript` before the first navigation. |
| `e2e/accessibility.spec.ts` | Every scan runs twice, in light mode and in dark mode (a loop over both, the dark run using `darkMode`). |
| `e2e/search-shortcuts.spec.ts` | Updated only if it counts the shortcuts panel's rows. |

### Docs

| File | Change |
|---|---|
| `docs/spec.md` | Already describes dark mode. Phase 1 adds the Midnight translucent-fill tokens to §9.2 (they aren't listed yet). Phase 5 changes it again only if the visual review changes a value, for example the Won colour (see Risks). |
| `docs/changes/dark-mode/` | `dashboard-light.png`, `dashboard-dark.png`, `pipeline-light.png`, `pipeline-dark.png` (success criterion 3). |
| `docs/mockups/dark-dashboard.png`, `dark-pipeline.png` | Copies of the dark screenshots, which spec §10 refers to. |
| `docs/STATUS.md` | Dark mode done. |

The backend doesn't change.

## Order of work

Each phase ends with `npm run check:quick` passing; phases 1 and 4 also run `npm run test:e2e`.

### Phase 0: light baseline

Before any change, with sample data and `ACCOUNTABLE_TODAY` fixed, take light screenshots at 1440 × 900 of the dashboard, each table, each record page, the pipeline, a form dialog, the record picker, a row menu, the delete dialog, the command palette, the shortcuts panel and a toast. Use a temporary Playwright spec with `toHaveScreenshot`, kept outside the repo (scratchpad). These are the reference for "light mode looks exactly as it does today".

### Phase 1: everything on tokens, light unchanged

1. Add the new tokens to `tokens.css` with today's light values.
2. Replace every colour literal listed above with its token, file by file.
3. Add `no-colour-literals.test.ts` and make it pass.
4. Add the Midnight translucent-fill tokens to spec §9.2.
5. Rerun the phase 0 screenshots against the baseline. They must match with no pixel differences (or only anti-aliasing noise, looked at by eye). Fix any difference before going on.

### Phase 2: the dark values and the theme logic

1. Add the `:root[data-theme="dark"]` block and `color-scheme` to `tokens.css`.
2. Write `lib/theme.ts` and its tests.
3. Add the inline script to `index.html`, and call `applyTheme` when the app starts so the store and the attribute agree.

At this point dark mode works by setting `localStorage` by hand, which is enough to look at every screen in dark.

### Phase 3: the toggle and the shortcut

1. `ThemeToggle` and its test; put it in the rail's foot.
2. The `T` shortcut in `lib/shortcuts.ts`, wired in `useShortcuts.ts`, with tests.

### Phase 4: end-to-end tests

1. `e2e/theme.spec.ts`.
2. The dark mode run of every accessibility scan. Fix every contrast issue it finds by changing a dark token value, never by an override in a component, and record any changed value in spec §9.2.

### Phase 5: look, screenshots, docs

1. Go through every screen, dialog, menu, chart, toast and the pipeline drag state in dark mode, by eye. Fix anything that reads badly, through tokens only.
2. Save the four screenshots to `docs/changes/dark-mode/` and copy the two dark ones to `docs/mockups/`.
3. Update `docs/STATUS.md`, and `docs/spec.md` if anything in phases 4–5 changed a value.
4. `npm run check` passes.

## Risks

1. **Light mode drifts during the token work.** About 40 literals move. Some are near-duplicates (for example `#fff` as a dialog surface, as a ring around a card and as text on Cerulean), and each must go to the right token. *Mitigation:* the phase 0 baseline and the pixel comparison at the end of phase 1, before any dark value exists.
2. **A colour literal is missed or comes back later**, so part of a screen stays light in dark mode. *Mitigation:* `no-colour-literals.test.ts` fails on any literal, and the dark mode axe scan and the visual review in phase 5 catch the rest.
3. **Recharts and `var()`.** Recharts passes colours as SVG attributes. `Funnel.tsx` already uses `fill="var(--…)"` and renders correctly, so attributes accept `var()`, but Recharts' own tooltip cursor and axis props need checking one by one in phase 1.
4. **Sonner toasts and Radix popovers bring their own colours.** Sonner has a light theme of its own. *Mitigation:* style them through the existing `toast` class and tokens, then check in phase 5 that a success and an error toast both follow the mode.
5. **Flash of light on load.** If the attribute is set by React, the page paints light first. *Mitigation:* the inline script in `index.html` runs before the CSS and app load. It repeats a few lines of `readTheme` that can't be imported there; the end-to-end test checks the attribute is set even when the app's script is blocked, so the two can't drift unnoticed.
6. **Won reads like Qualified in dark mode.** Won uses `--sea-text`, and its dark value (`#3EE6B8`) is lighter than Sea Green itself, so in dark mode the closed "dark Sea Green" Won becomes the brighter green. *Mitigation:* check the pipeline and funnel in phase 5. If Won and Qualified don't read apart, add a `--stage-won` token (light `#037A5B`, dark a deeper green that still passes 3:1 as a UI part) and record it in spec §2.2, §9.2 and §14.
7. **The Midnight areas barely stand out** (1.35:1 against the dark page). This was the user's choice in the intent. The screenshots show it, and if it looks weak the user decides, not the plan.
8. **`T` firing in the wrong place.** It must not fire while typing, in a picker, with a dialog open, or as the second key of an unknown `G` or `N` sequence. The matcher already handles the first three; the fourth needs a unit test.
9. **`localStorage` that throws** (blocked storage, some private modes). *Mitigation:* `readTheme` and `saveTheme` catch the error and fall back to light, without a console error (NFR-9), with unit tests.
10. **Slower end-to-end suite.** The dark accessibility scans roughly double that file's run time. If the suite gets too slow, ask the user whether to limit the dark runs to the main screens, rather than dropping any quietly.
11. **Coverage.** New code must keep frontend coverage at 80% or more; the theme module and the toggle are covered by the unit tests below.

## Proof

### Unit tests (Vitest)

`lib/theme.test.ts`:
- With nothing stored, the theme is light.
- A stored `dark` gives dark, and a stored `light` gives light. An unknown value (`"blue"`, empty) gives light.
- A storage whose `getItem` throws gives light, and `saveTheme` with a storage whose `setItem` throws doesn't throw.
- `saveTheme` writes `accountable.theme`.
- `applyTheme` sets `data-theme="dark"` for dark and removes it for light.
- `toggleTheme` flips the theme, saves it, applies it and notifies subscribers.

`lib/shortcuts.test.ts`:
- `T` gives `toggle-theme`.
- `T` doesn't fire while typing in a field.
- `G` then `T` doesn't toggle the theme, and `N` then `T` doesn't either.
- The shortcuts list includes "Switch between light and dark mode".

`components/layout/ThemeToggle.test.tsx` and `Rail.test.tsx`:
- The rail has a button named "Dark mode" with `aria-pressed="false"` at first.
- Clicking it sets `aria-pressed="true"`, sets `data-theme="dark"` on `<html>`, and saves `dark`. Clicking again reverses all three.
- The tooltip text follows the mode ("Dark mode (T)", then "Light mode (T)").
- The toggle sits before the shortcuts button in the rail's foot.

`styles/no-colour-literals.test.ts`:
- No `.css`, `.ts` or `.tsx` file under `frontend/src` other than `tokens.css` contains a hex, `rgb(` or `rgba(` colour.

Existing chart, dialog and pipeline tests keep passing after phase 1.

### End-to-end tests (Playwright)

`e2e/theme.spec.ts` (spec §12, test 11):
1. On a fresh browser, the app opens in light mode: no `data-theme` on `<html>`, the "Dark mode" button has `aria-pressed="false"`, and the page background is `rgb(240, 244, 245)`.
2. Clicking the toggle switches to dark: `data-theme="dark"`, `aria-pressed="true"`, page background `rgb(4, 35, 46)`, and a panel's background is black.
3. After a reload it is still dark; after moving to the pipeline and to a contact's page it is still dark.
4. With the app's script blocked (`page.route` on `/src/main.tsx`), a page loaded with `dark` saved still has `data-theme="dark"`, which shows the inline script sets it before the app runs, so there is no flash.
5. The `T` shortcut switches back to light; after a reload it is still light.
6. `T` typed into the global search box or a table's search box doesn't change the mode.
7. In dark mode, a dialog, a menu and a toast use the dark raised surface (`rgb(11, 45, 57)`).
8. No console errors in either mode (NFR-9).

`e2e/accessibility.spec.ts`:
- Every existing scan (each screen, each record page, form dialog, record picker, row menu, delete dialog, global search, shortcuts panel) passes again in dark mode, with no serious or critical axe issues.

### Other evidence

- The phase 1 screenshot comparison: light mode matches the phase 0 baseline.
- The four screenshots in `docs/changes/dark-mode/`, at 1440 × 900 with the sample data.
- `npm run check` passes (success criterion 1).
