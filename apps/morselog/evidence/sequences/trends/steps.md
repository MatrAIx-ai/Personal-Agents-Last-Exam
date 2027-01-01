# Dashboard, trends and reports

Workflow `trends`, written by `apps/morselog/tests/browser/tour.test.cjs` against the PALE Web Host
(run loaded from `apps/morselog/seeds/default.json`, virtual clock 2026-11-18 09:00 in the account’s zone, America/Los_Angeles). Unless its row
says otherwise, each step is a real click, keystroke or page load in Chromium; the MCP column is the Agent MCP tool the GUI called through
`/api/call`, the receipt is the reply the page got, and the readback column is what a separate MCP connection (or an Infra snapshot)
returned afterwards.

| # | Screenshot | Action | MCP call | Record / version | Receipt | Readback |
|---|---|---|---|---|---|---|
| 1 | [01-dashboard.webp](01-dashboard.webp) | Rail: Dashboard | `—` |  |  |  |
| 2 | [02-charts.webp](02-charts.webp) | Rail: Trends, Charts: add Vitamin C | `—` |  |  |  |
| 3 | [03-report.webp](03-report.webp) | Rail: Trends, Nutrition Report: the 28-day averages; sodium against the maximum in effect each day | `morselog.reports.summary` | exercise  | ok (read), version 2.19 | reports.summary: sodium average 1177 mg, 7 days over |
| 4 | [04-wrong-range.webp](04-wrong-range.webp) | An end date before the start: the page says so and asks for nothing | `—` |  |  |  |
| 5 | [05-export.webp](05-export.webp) | EXPORT, foods, DOWNLOAD: a CSV file | `—` |  |  | downloaded morselog-diary-2026-10-22-to-2026-11-18.csv |
| 6 | [06-print.webp](06-print.webp) | Rail: Trends, Print Report: the sheet as it prints | `—` |  |  |  |
| 7 | [07-snapshots.webp](07-snapshots.webp) | Rail: Trends, Snapshots: two periods side by side | `—` |  |  |  |
