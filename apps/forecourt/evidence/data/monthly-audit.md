# Monthly sample review

Reviewed on 29 December 2026. This is an agent-assisted review of 24 individual episodes. No human sign-off is claimed. A maintainer can inspect the same sample below.

I cycled through research, replacement, duplicate VIN and no-order resets, one per calendar month. For each, I inspected F06 against its Australian grade price and the source row where present. I checked the buyer's available balance against the actual hold and ledger amounts. The [monthly counts](monthly.json) cover every loaded row, including each episode's single scheduled listing. Run `node data/episodes.cjs DATE VARIANT` from the App directory to inspect the full buyer state. Source locators refer to reporting month and CSV row in [the registration extract](../../data/registration.json). Identical source groups can support different fictional vehicles.

Price checks below are in whole AUD. The adjustments are paint, seating, build-year allowance and demonstration discount in that order, omitting zero terms. The [price table](../../data/prices.json) specifies the reference edition. Y seven-seat examples are synthetic options. A released order-route hold has no cash movement.

| Sydney date | Variant | F06 and configuration source | Advertised price check | Buyer check |
| --- | ---: | --- | --- | --- |
| 2025-01-01 | 0 | Black 3 RWD, no earlier file | 54,900 + 600 − 4,050 = 51,450 | Research starts at 600 with no hold. |
| 2025-02-09 | 1 | Black 3 LR, January file still unpublished | 64,900 + 600 = 65,500 | F29 and F44 reserve 100 each, leaving 500. |
| 2025-03-17 | 2 | White 3 LR, Jan 2025 #3339 | 64,900 − 550 = 64,350 | F23 released on the order route, leaving 800. |
| 2025-04-30 | 3 | Blue 3 Performance, Mar 2025 #3830 | 80,900 + 700 − 3,600 = 78,000 | F26 returned 200, restoring 900. |
| 2025-05-01 | 0 | Red Y LR, Feb 2025 #3615 | 68,900 + 1,200 + 2,300 = 72,400 | No hold, no ledger movement, 600 available. |
| 2025-06-09 | 1 | Red Y LR, Feb 2025 #3615 | 68,900 + 1,200 = 70,100 | F21 and F27 freeze 200 and 150, leaving 350. |
| 2025-07-17 | 2 | Red 3 LR, Apr 2025 #3493 | 64,900 + 1,200 = 66,100 | F31 closed without a cash return, 800 available. |
| 2025-08-31 | 3 | Red Y RWD, May 2025 #3819 | 58,900 + 1,200 + 2,300 = 62,400 | F27 returned the same 150 it froze, restoring 900. |
| 2025-09-01 | 0 | Silver Y LR, Mar 2025 #3849 | 68,900 + 1,100 = 70,000 | No outstanding cash lock on 600. |
| 2025-10-09 | 1 | Blue 3 LR, Apr 2025 #3491 | 64,900 + 700 = 65,600 | F34 and F31 freeze 100 and 200, leaving 400. |
| 2025-11-17 | 2 | Blue 3 Performance, Sep 2025 #3409 | 80,900 + 700 = 81,600 | F39 released without a freeze, 800 available. |
| 2025-12-31 | 3 | Black Y Performance, no matching group | 89,400 + 600 = 90,000 | F15 returned 50, then F20 froze 50, leaving 850. |
| 2026-01-01 | 0 | Silver 3 LR, Apr 2025 #3494 | 61,900 + 1,100 − 550 = 62,450 | No holds, 600 available. LR refers to the new price edition. |
| 2026-02-09 | 1 | Blue 3 RWD, Jul 2025 #3523 | 54,900 + 700 − 550 − 4,050 = 51,000 | F30 and F32 freeze 50 and 150, leaving 500. |
| 2026-03-17 | 2 | Black 3 Performance, Sep 2025 #3408 | 80,900 + 600 − 550 − 3,600 = 77,350 | F36 used the original order, no charge to the 800. |
| 2026-04-30 | 3 | Red 3 LR, Aug 2025 #3275 | 61,900 + 1,200 − 550 = 62,550 | F23 returned 300 before F30 froze 50, leaving 850. |
| 2026-05-01 | 0 | White Y LR, Jan 2026 #3350 | 68,900 − 4,050 = 64,850 | No cash entries, 600 available. |
| 2026-06-09 | 1 | White 3 LR, Nov 2025 #3161 | 61,900 − 550 − 3,300 = 58,050 | F15 and F33 freeze 50 and 300, leaving 350. |
| 2026-07-17 | 2 | Silver Y Performance, Jun 2026 #4281 | 89,400 + 1,100 = 90,500 | F20 released on the order route, 800 available. |
| 2026-08-31 | 3 | Silver Y Performance, Jun 2026 #4281 | 89,400 + 1,100 = 90,500 | Same reference, different buyer history. F13 returned 300, restoring 900. |
| 2026-09-01 | 0 | White 3 LR, Aug 2025 #3276 | 61,900 − 550 − 4,050 = 57,300 | No buyer transactions, 600 available. |
| 2026-10-09 | 1 | White Y Performance, Jan 2026 #3355 | 89,400 − 550 = 88,850 | F39 and F19 freeze 100 each, leaving 500. |
| 2026-11-17 | 2 | Black 3 Performance, Jun 2026 #4251 | 80,900 + 600 − 3,450 = 78,050 | Timed alias example starts with no hold and 800 available. |
| 2026-12-31 | 3 | Black 3 RWD, Sep 2026 #3636 | 54,900 + 600 = 55,500 | F06 returned 200, restoring 900. This episode is future simulation. |

After the Blue filter correction I compared all 96 F06 projections, buyer accounts, offer projections, holds and ledger rows with the previous version. All matched. Each sampled F06 price and each opening balance reconciled. Timing and eligibility checks across **all** rows are in [the data tests](../../tests/data.test.cjs), [the business tests](../../tests/business.test.cjs) and [the full MCP history](../mcp.json). Earlier registrations describe model, grade code, year and colour only. They imply no dealer, price, drivetrain or individual availability.
