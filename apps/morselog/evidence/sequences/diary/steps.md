# Diary: open, move between days, calendar, navigation rail

Workflow `diary`, written by `apps/morselog/tests/browser/gui.test.cjs` against the PALE Web Host
(run loaded from `apps/morselog/seeds/default.json`, virtual clock 2026-11-18 09:00 in the account’s zone, America/Los_Angeles). Unless its row
says otherwise, each step is a real click, keystroke or page load in Chromium; the MCP column is the Agent MCP tool the GUI called through
`/api/call`, the receipt is the reply the page got, and the readback column is what a separate MCP connection (or an Infra snapshot)
returned afterwards.

| # | Screenshot | Action | MCP call | Record / version | Receipt | Readback |
|---|---|---|---|---|---|---|
| 1 | [01-open-today.png](01-open-today.png) | Open the access link; the diary opens on today, with the account’s name in the top strip | `morselog.diary.get` | day 2026-11-18 rev 0 | ok (read), version 2.0 | diary.get today = 2026-11-18, account Maya Chen (America/Los_Angeles) |
| 2 | [02-previous-day.png](02-previous-day.png) | Click the previous-day arrow | `morselog.diary.get` | day 2026-11-17 rev 2 | ok (read), version 2.0 |  |
| 3 | [03-calendar.png](03-calendar.png) | Open the calendar on the date card (Escape closes it; it is opened again here) | `morselog.diary.range` |  | ok (read), version 2.0 |  |
|  |  |  | `morselog.diary.range` |  | ok (read), version 2.0 |  |
| 4 | [04-comparison-day.png](04-comparison-day.png) | Choose Mon, Nov 16 in the calendar: 14 foods in four meals, each meal header with energy and macros | `morselog.diary.get` | day 2026-11-16 rev 0 | ok (read), version 2.0 | diary.get 2026-11-16: 14 entries, 1721 kcal; Breakfast “304 kcal • 10 g protein • 58 g carbs • 5 g fat” |
| 5 | [05-back-to-today.png](05-back-to-today.png) | Next-day arrow, then “Go to today” on the day card | `morselog.diary.get` | day 2026-11-17 rev 2 | ok (read), version 2.0 |  |
|  |  |  | `morselog.diary.get` | day 2026-11-18 rev 0 | ok (read), version 2.0 |  |
| 6 | [06-day-menu.png](06-day-menu.png) | Open the ⋯ day menu (copy day, note, complete); EXERCISE is disabled “Coming in a later version” and FAST “Not offered in Morselog”; the copy button of an empty meal is disabled “This meal has no foods to copy” | `—` |  |  |  |
| 7 | [07-rail-open.png](07-rail-open.png) | Expand Trends, Foods, More and About in the rail; the items not in v1 are greyed, each with its reason: Trends, Exercise and Sharing are “Coming in a later version”, Fasting is “Not offered in Morselog” | `—` |  |  |  |
| 8 | [08-links.png](08-links.png) | EDIT TARGETS and the TARGETS IN EFFECT card open Targets; Back and the rail’s Diary return | `morselog.biometrics.list` |  | ok (read), version 2.0 |  |
|  |  |  | `morselog.diary.get` | day 2026-11-18 rev 0 | ok (read), version 2.0 |  |
