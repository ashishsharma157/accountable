# Intent: dark mode

## Problem

Accountable only has a light mode, and some people prefer a dark screen.

## Proposed outcome

A dark mode with a toggle on every page, across every section.

## Constraints

- Light mode stays the default, and the app remembers the choice.
- Light mode looks exactly as it does today, apart from the toggle.
- Colors stay in one place, as tokens, with no scattered overrides.
- Text in dark mode meets the same contrast rules as spec.md.
- Charts, dialogs and messages follow the mode too.
- No new dependencies unless the plan makes the case for one.

## Decisions

- **Where the choice is kept**: in the browser (localStorage), applied before the first paint so a dark page never flashes light. spec.md's NFR-1 ("Nothing is kept only in the browser") gains one exception for display preferences; business data still lives only in the database.
- **Toggle**: a sun/moon button at the bottom of the icon rail, next to the shortcuts button, with an accessible name and tooltip like the other rail buttons. It also has a keyboard shortcut, chosen in the plan so it doesn't clash with §3.11, and listed in the shortcuts panel.
- **Dark palette**: from the brand skill: page `#04232E`, black panels and cards; Sea Green and Marigold lightened for text on dark.
- **Midnight surfaces** (icon rail, dashboard headline panel, pipeline totals strip) stay Midnight `#073B4C` in dark mode, reading as a raised hero against the darker page and black panels.

## Not in this change

- Following the device's own dark mode setting.
- A layout for phones.

## Success criteria

1. npm run check passes.
2. A new end-to-end test proves that the toggle works and is remembered after a reload.
3. Screenshots of the dashboard and the pipeline in both modes are saved in docs/changes/dark-mode/.
