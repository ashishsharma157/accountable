# Mockups: dashboard and pipeline

Three design directions for the MVP's dashboard and pipeline, following `docs/spec.md` (§3.7, §3.9, §9, §10) and the brand skill.

**Chosen: option 2, Midnight hero** (2026-12-08). `docs/spec.md` §9 and §10 now describe it; options 1 and 3 are kept for reference only. The "SK" avatar in the option 2 rail is not part of the MVP, which has no accounts. Each option has a dashboard and a pipeline page, with a full-page screenshot at 1440 px wide beside each HTML file.

| Option | Idea | Dashboard | Pipeline |
|---|---|---|---|
| 1. Clean panels | White sidebar, KPI tiles with sparklines, everything in white panels | `option-1-dashboard.html` | `option-1-pipeline.html` |
| 2. Midnight hero | Midnight icon rail, a Midnight headline panel with the KPIs and revenue chart, a flowing funnel | `option-2-dashboard.html` | `option-2-pipeline.html` |
| 3. Editorial | Open sidebar, large serif headline sentences, figures set like a report, expected revenue ahead | `option-3-dashboard.html` | `option-3-pipeline.html` |

All three use the same sample data (`shared.js`), with "today" fixed at 8 Dec 2026, so the figures match across options. Each pipeline shows a state you'd see while working: option 1 a card being dragged and its drop placeholder, option 2 a card picked up with the keyboard and its live-region message, option 3 a lifted card and a drop target.

To view them, open an HTML file in a browser. The fonts load from Google Fonts, so the mockups need an internet connection; the app itself will bundle its fonts.
