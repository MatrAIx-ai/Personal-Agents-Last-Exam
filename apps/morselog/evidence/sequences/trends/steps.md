# Dashboard, trends and reports

Workflow `trends`, written by `apps/morselog/tests/browser/tour.test.cjs` against the PALE Web Host
(run loaded from `apps/morselog/seeds/default.json`, virtual clock 2026-11-18 09:00 in the account’s zone, America/Los_Angeles). Unless its row
says otherwise, each step is a real click, keystroke or page load in Chromium; the MCP column is the Agent MCP tool the GUI called through
`/api/call`, the receipt is the reply the page got, and the readback column is what a separate MCP connection (or an Infra snapshot)
returned afterwards.

| # | Screenshot | Action | MCP call | Record / version | Receipt | Readback |
|---|---|---|---|---|---|---|
| 1 | [01-dashboard.png](01-dashboard.png) | Rail: Dashboard | `—` |  |  |  |
| 2 | [02-charts.png](02-charts.png) | Rail: Trends, Charts: add Vitamin C | `—` |  |  |  |
| 3 | [03-report.png](03-report.png) | Rail: Trends, Nutrition Report: the 28-day averages; sodium against the maximum in effect each day | `morselog.reports.summary` | exercise  | ok (read), version 2.0 | reports.summary: sodium average 1170 mg, 7 days over |
| 4 | [04-wrong-range.png](04-wrong-range.png) | An end date before the start: the page says so and asks for nothing | `—` |  |  |  |
| 5 | [05-export.png](05-export.png) | EXPORT, foods, DOWNLOAD: a CSV file | `—` |  |  | downloaded morselog-diary-2026-10-22-to-2026-11-18.csv |
| 6 | [06-print.png](06-print.png) | Rail: Trends, Print Report: the sheet as it prints | `—` |  |  |  |
| 7 | [07-snapshots.png](07-snapshots.png) | Rail: Trends, Snapshots: two periods side by side | `—` |  |  |  |
