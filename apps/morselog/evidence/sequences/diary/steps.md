# Diary: open, move between days, calendar, navigation rail

Workflow `diary`, written by `apps/morselog/tests/browser/gui.test.cjs` against the PALE Web Host
(run loaded from `apps/morselog/seeds/default.json`, virtual clock 2026-11-18 09:00 in the account’s zone, America/Los_Angeles). Unless its row
says otherwise, each step is a real click, keystroke or page load in Chromium; the MCP column is the Agent MCP tool the GUI called through
`/api/call`, the receipt is the reply the page got, and the readback column is what a separate MCP connection (or an Infra snapshot)
returned afterwards.

| # | Screenshot | Action | MCP call | Record / version | Receipt | Readback |
|---|---|---|---|---|---|---|
| 1 | [01-open-today.webp](01-open-today.webp) | Open the access link; the diary opens on today, with the account’s name in the top strip | `morselog.diary.get` | exercise  | ok (read), version 2.0 | diary.get today = 2026-11-18, account Maya Chen (America/Los_Angeles) |
| 2 | [02-previous-day.webp](02-previous-day.webp) | Click the previous-day arrow | `morselog.diary.get` | exercise  | ok (read), version 2.0 |  |
| 3 | [03-calendar.webp](03-calendar.webp) | Open the calendar on the date card (Escape closes it; it is opened again here) | `morselog.diary.range` |  | ok (read), version 2.0 |  |
|  |  |  | `morselog.diary.range` |  | ok (read), version 2.0 |  |
| 4 | [04-comparison-day.webp](04-comparison-day.webp) | Choose Mon, Nov 16 in the calendar: 14 foods in four meals, each meal header with energy and macros | `morselog.diary.get` | exercise  | ok (read), version 2.0 | diary.get 2026-11-16: 14 entries, 1721 kcal; Breakfast “304 kcal • 10 g protein • 58 g carbs • 5 g fat” |
| 5 | [05-back-to-today.webp](05-back-to-today.webp) | Next-day arrow, then “Go to today” under the calendar | `morselog.diary.range` |  | ok (read), version 2.0 |  |
|  |  |  | `morselog.diary.get` | exercise  | ok (read), version 2.0 |  |
| 6 | [06-day-menu.webp](06-day-menu.webp) | FOOD, EXERCISE, BIOMETRIC, NOTE and FAST each open their dialog; then the ⋯ day menu (copy day, note, complete) | `—` |  |  |  |
| 7 | [07-energy-numbers.webp](07-energy-numbers.webp) | The switch on Energy Summary shows consumed, expenditure and target as numbers | `—` |  |  | diary.get: consumed 516, expenditure 2013 (BMR 1366) kcal |
| 8 | [08-rail-open.webp](08-rail-open.webp) | Expand Trends, Foods, More and About in the rail: every item is a working link | `—` |  |  |  |
| 9 | [09-links.webp](09-links.webp) | EDIT TARGETS opens Targets, SUGGEST FOOD opens its page for this day and the target card its dialog; Back and the rail’s Diary return | `morselog.targets.overview` |  | ok (read), version 2.0 |  |
|  |  |  | `morselog.diary.get` | exercise  | ok (read), version 2.0 |  |
