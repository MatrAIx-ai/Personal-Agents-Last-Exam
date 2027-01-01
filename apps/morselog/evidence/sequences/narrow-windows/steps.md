# The pages at 1280 and 390 px

Workflow `narrow-windows`, written by `apps/morselog/tests/browser/gui.test.cjs` against the PALE Web Host
(run loaded from `apps/morselog/seeds/default.json`, virtual clock 2026-11-18 09:00 in the account’s zone, America/Los_Angeles). Unless its row
says otherwise, each step is a real click, keystroke or page load in Chromium; the MCP column is the Agent MCP tool the GUI called through
`/api/call`, the receipt is the reply the page got, and the readback column is what a separate MCP connection (or an Infra snapshot)
returned afterwards.

| # | Screenshot | Action | MCP call | Record / version | Receipt | Readback |
|---|---|---|---|---|---|---|
| 1 | [01-1280-diary-2026-11-16.webp](01-1280-diary-2026-11-16.webp) | /diary/2026-11-16 in a window 1280 px wide | `—` |  |  |  |
| 2 | [02-390-diary-2026-11-16.webp](02-390-diary-2026-11-16.webp) | /diary/2026-11-16 in a window 390 px wide | `—` |  |  |  |
| 3 | [03-1280-foods-recipes-rcp-0001.webp](03-1280-foods-recipes-rcp-0001.webp) | /foods/recipes/rcp-0001 in a window 1280 px wide | `—` |  |  |  |
| 4 | [04-390-foods-recipes-rcp-0001.webp](04-390-foods-recipes-rcp-0001.webp) | /foods/recipes/rcp-0001 in a window 390 px wide | `—` |  |  |  |
| 5 | [05-1280-more-sharing-preview-share-0003.webp](05-1280-more-sharing-preview-share-0003.webp) | /more/sharing/preview/share-0003 in a window 1280 px wide | `—` |  |  |  |
| 6 | [06-390-more-sharing-preview-share-0003.webp](06-390-more-sharing-preview-share-0003.webp) | /more/sharing/preview/share-0003 in a window 390 px wide | `—` |  |  |  |
| 7 | [07-1280-dashboard.webp](07-1280-dashboard.webp) | /dashboard in a window 1280 px wide | `—` |  |  |  |
| 8 | [08-390-dashboard.webp](08-390-dashboard.webp) | /dashboard in a window 390 px wide | `—` |  |  |  |
| 9 | [09-1280-trends-charts.webp](09-1280-trends-charts.webp) | /trends/charts in a window 1280 px wide | `—` |  |  |  |
| 10 | [10-390-trends-charts.webp](10-390-trends-charts.webp) | /trends/charts in a window 390 px wide | `—` |  |  |  |
| 11 | [11-1280-foods-recipes.webp](11-1280-foods-recipes.webp) | /foods/recipes in a window 1280 px wide | `—` |  |  |  |
| 12 | [12-390-foods-recipes.webp](12-390-foods-recipes.webp) | /foods/recipes in a window 390 px wide | `—` |  |  |  |
| 13 | [13-1280-foods-custom.webp](13-1280-foods-custom.webp) | /foods/custom in a window 1280 px wide | `—` |  |  |  |
| 14 | [14-390-foods-custom.webp](14-390-foods-custom.webp) | /foods/custom in a window 390 px wide | `—` |  |  |  |
| 15 | [15-1280-targets.webp](15-1280-targets.webp) | /targets in a window 1280 px wide | `—` |  |  |  |
| 16 | [16-390-targets.webp](16-390-targets.webp) | /targets in a window 390 px wide | `—` |  |  |  |
| 17 | [17-1280-more-fasting.webp](17-1280-more-fasting.webp) | /more/fasting in a window 1280 px wide | `—` |  |  |  |
| 18 | [18-390-more-fasting.webp](18-390-more-fasting.webp) | /more/fasting in a window 390 px wide | `—` |  |  |  |
| 19 | [19-1280-more-sharing.webp](19-1280-more-sharing.webp) | /more/sharing in a window 1280 px wide | `—` |  |  |  |
| 20 | [20-390-more-sharing.webp](20-390-more-sharing.webp) | /more/sharing in a window 390 px wide | `—` |  |  |  |
| 21 | [21-1280-plans.webp](21-1280-plans.webp) | /plans in a window 1280 px wide | `—` |  |  |  |
| 22 | [22-390-plans.webp](22-390-plans.webp) | /plans in a window 390 px wide | `—` |  |  |  |
| 23 | [23-390-menu.webp](23-390-menu.webp) | The menu button opens the rail | `—` |  |  |  |
