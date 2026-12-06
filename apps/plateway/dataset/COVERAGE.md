# Plateway delivery dataset: coverage

Environment dataset coverage of the Plateway delivery dataset plateway-delivery-2025-2026, whole window. Not a Task history report: a Task reports its own selection after its first-session cutoff (dataset/as-of.cjs).

- Dataset: `plateway-delivery-2025-2026`; window 2025-01-01 to 2026-12-31 inclusive; time zone `America/New_York`; reference clock (the fixture clock) `2026-11-18T12:00:00-05:00`.
- Reproduce: `node dataset/generate.cjs --check`, then `node dataset/coverage.cjs --check` from `apps/plateway`. This file and `COVERAGE.json` are written by `dataset/coverage.cjs`.
- Counting: Every timestamp is ISO 8601 with its offset; each is converted to its calendar date in America/New_York before counting. No record is date-only. A date counts once however many records or sources fall on it. Records outside the window and invalid dates would be excluded and listed; there are none.
- Smoke fixture and delivery dataset: `fixtures/minimal.json` and this dataset share the account and the catalog (equal at the fixture clock, checked by `tests/t26-dataset.test.cjs`) but have independent order histories. The fixture serves the business tests, the examples and the proposal's example events; the dataset serves evaluation, and Tasks select their history from it with `dataset/as-of.cjs`. The IDs overlap but name different orders: the fixture's `o-1` … `o-12` (and its `ol-`, `rf-` and `n-` IDs) are not the dataset's, and the proposal's example events name fixture IDs.

## Sources

| File | Role | Kind | Bytes | SHA-256 |
| --- | --- | --- | --- | --- |
| `dataset/base.json` | Seed at the window start 2025-01-01T00:00:00-05:00: the account, addresses, cards, zones, restaurants and menu with the earlier prices; no orders. | synthetic | 50327 | `671e8a11f293ecbf05e574f8b2fb550e2b8dca4f0f19edea1b4a936113a66d4e` |
| `dataset/replay.json` | Every committed step in time order: the account holder's tool calls and Infra events, each with its time. | synthetic | 232955 | `8358f575b9a4298d146160c761ba30aeb36a005f36277771cf3335752a1aac28` |
| `dataset/full.json` | Seed at 2027-01-01T00:00:00-05:00, the state after every step: all records of the window. | synthetic | 868228 | `ed6a13e94697b6c47c1cb547846264147e170beef1cb94ae0c30c733545afe9d` |

Method: `dataset/lib.cjs` (`ab857d307a0ff982…`), `dataset/feedback.cjs` (`203a851606f79165…`), `dataset/generate.cjs` (`bfc2db52ea44b1a9…`), `dataset/as-of.cjs` (`eca3fa6c9aba8696…`), `dataset/coverage.cjs` (`f4da83c178bdf491…`); full hashes in `COVERAGE.json`.

## Record kinds, IDs and date fields

| Kind | Source | Records at | Stable ID | Date field | Records | Distinct dates | Earliest | Latest |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| order | `dataset/full.json` | `orders[]` | `orders[].id` | placed_at | 197 | 189 | 2025-01-01 | 2026-12-31 |
| order_line | `dataset/full.json` | `orders[].lines[]` | `orders[].lines[].id` | placed_at of the parent order | 543 | 189 | 2025-01-01 | 2026-12-31 |
| refund | `dataset/full.json` | `orders[].refunds[]` | `orders[].refunds[].id` | at | 29 | 29 | 2025-01-01 | 2026-12-26 |
| rating | `dataset/full.json` | `orders[].rating` | `<order id>/rating` | rating.at | 70 | 65 | 2025-01-03 | 2026-12-24 |
| line_report | `dataset/full.json` | `orders[].lines[].report` | `<line id>/report` | report.at | 10 | 10 | 2025-01-12 | 2026-10-21 |
| notice | `dataset/full.json` | `notices[]` | `notices[].id` | at | 612 | 197 | 2025-01-01 | 2026-12-31 |
| replay_step | `dataset/replay.json` | `steps[]` | `steps[].id` | at | 1539 | 244 | 2025-01-01 | 2026-12-31 |

Excluded from date counts:

- restaurants[] and dishes[] in dataset/full.json (54): Catalog records describe the menu as it stands and carry no occurrence date; their dated changes are the replay steps menu_item.price_changed, menu_item.availability_changed and restaurant.status_changed.
- holder, zones[], addresses[] and cards[] in dataset/full.json (10): Account rows with no occurrence date.
- dataset/base.json (0): Holds only the account and catalog at the window start; no dated records.
- Invalid dates: 0; records outside the window: 0.

## Totals

- Dated records in `dataset/full.json`: 1461 (197 orders, 543 order lines, 29 refunds, 70 ratings, 10 line reports, 612 notices). App records (`plugin.records`: restaurants, dishes and orders): 251.
- Replay steps in `dataset/replay.json`: 1539.
- Coverage figure: **222** distinct dates. Counted over the records loaded into the App (dataset/full.json), which Agents and Infra read back. The global count over both sources adds 22 days on which the replay log holds only 27 menu or restaurant events and 28 cart edits; those days have no App record. Per source: `dataset/full.json` 222, `dataset/replay.json` 244; global deduplicated count over both sources: 244.
- Earliest date 2025-01-01, latest date 2026-12-31. Months without orders: none.

## Real and synthetic

- Real 0, synthetic 1461, mixed 0. Every record and step is synthetic, written by the App while dataset/generate.cjs replayed it; none was collected or observed.

| Partition | From | To | Records | Replay steps |
| --- | --- | --- | --- | --- |
| synthetic, dated before the reference clock | 2025-01-01T00:00:00-05:00 | 2026-11-18T12:00:00-05:00 | 1355 | 1417 |
| synthetic, dated at or after the reference clock: generated, never observed | 2026-11-18T12:00:00-05:00 | 2027-01-01T00:00:00-05:00 | 106 | 122 |

## Monthly coverage

| Month | Orders | Lines | Refunds | Ratings | Reports | Notices | Records | Replay steps | Distinct dates (records) | Distinct dates (with replay log) | After reference clock | Real | Synthetic |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 2025-01 | 12 | 34 | 3 | 2 | 1 | 36 | 88 | 85 | 13 | 13 | 0 | 0 | 88 |
| 2025-02 | 8 | 24 | 1 | 4 | 1 | 25 | 63 | 64 | 8 | 8 | 0 | 0 | 63 |
| 2025-03 | 9 | 21 | 1 | 2 | 0 | 27 | 60 | 66 | 10 | 10 | 0 | 0 | 60 |
| 2025-04 | 7 | 18 | 3 | 1 | 0 | 21 | 50 | 50 | 7 | 8 | 0 | 0 | 50 |
| 2025-05 | 8 | 24 | 2 | 2 | 0 | 24 | 60 | 56 | 10 | 10 | 0 | 0 | 60 |
| 2025-06 | 9 | 20 | 0 | 3 | 0 | 27 | 59 | 60 | 10 | 10 | 0 | 0 | 59 |
| 2025-07 | 4 | 13 | 0 | 1 | 0 | 12 | 30 | 33 | 5 | 5 | 0 | 0 | 30 |
| 2025-08 | 8 | 19 | 1 | 4 | 0 | 23 | 55 | 55 | 11 | 12 | 0 | 0 | 55 |
| 2025-09 | 6 | 16 | 2 | 3 | 1 | 18 | 46 | 55 | 6 | 8 | 0 | 0 | 46 |
| 2025-10 | 10 | 29 | 2 | 5 | 2 | 34 | 82 | 91 | 14 | 15 | 0 | 0 | 82 |
| 2025-11 | 5 | 12 | 2 | 1 | 1 | 16 | 37 | 48 | 5 | 7 | 0 | 0 | 37 |
| 2025-12 | 11 | 28 | 1 | 4 | 0 | 35 | 79 | 85 | 11 | 12 | 0 | 0 | 79 |
| 2026-01 | 13 | 40 | 1 | 5 | 0 | 39 | 98 | 99 | 12 | 13 | 0 | 0 | 98 |
| 2026-02 | 9 | 29 | 2 | 4 | 0 | 27 | 71 | 76 | 11 | 13 | 0 | 0 | 71 |
| 2026-03 | 10 | 26 | 1 | 7 | 1 | 31 | 76 | 80 | 13 | 15 | 0 | 0 | 76 |
| 2026-04 | 6 | 18 | 1 | 1 | 1 | 21 | 48 | 46 | 6 | 6 | 0 | 0 | 48 |
| 2026-05 | 9 | 21 | 1 | 4 | 1 | 28 | 64 | 66 | 11 | 11 | 0 | 0 | 64 |
| 2026-06 | 4 | 12 | 1 | 0 | 0 | 13 | 30 | 38 | 4 | 8 | 0 | 0 | 30 |
| 2026-07 | 5 | 13 | 0 | 1 | 0 | 16 | 35 | 36 | 5 | 5 | 0 | 0 | 35 |
| 2026-08 | 5 | 14 | 1 | 2 | 0 | 15 | 37 | 35 | 5 | 5 | 0 | 0 | 37 |
| 2026-09 | 8 | 27 | 1 | 4 | 0 | 24 | 64 | 64 | 11 | 12 | 0 | 0 | 64 |
| 2026-10 | 10 | 33 | 1 | 4 | 1 | 35 | 84 | 82 | 13 | 13 | 0 | 0 | 84 |
| 2026-11 | 10 | 23 | 0 | 4 | 0 | 31 | 68 | 79 | 11 | 13 | 29 | 0 | 68 |
| 2026-12 | 11 | 29 | 1 | 2 | 0 | 34 | 77 | 90 | 10 | 12 | 77 | 0 | 77 |

Per-date counts are in `COVERAGE.json` (`dates`).

## Gaps

- No real-data anchor (2026-11; stated gap, pending maintainer agreement): DoorDash is only the workflow reference. The approved proposal (proposals/environment/plateway-delivery.md, line 96: "N/A: no crawling or copied menus") excludes collecting its data, and Plateway's restaurants, menus, couriers and account are invented, so there is no real source to collect around November 2026; the whole window is synthetic.
- No Mail history (stated gap): The 612 notices are in the App's own notice log only; the dataset holds no Mail history for them. Mail is optional, and the Mail sender treats notices present in a loaded seed as history.
- 2025-02-08 to 2025-02-14 (7 days without any App record): No order is planned in these days; ordinary variation between orders.
- 2025-04-12 to 2025-04-19 (8 days without any App record): No order is planned in these days; ordinary variation between orders.
- 2025-06-25 to 2025-07-01 (7 days without any App record): No order is planned in these days; ordinary variation between orders.
- 2025-07-03 to 2025-07-10 (8 days without any App record): No order is planned in these days; ordinary variation between orders.
- 2025-07-13 to 2025-07-21 (9 days without any App record): The account holder is away from 2025-07-12 to 2025-07-20, so the generator plans no orders.
- 2025-08-28 to 2025-09-05 (9 days without any App record): No order is planned in these days; ordinary variation between orders.
- 2025-09-08 to 2025-09-16 (9 days without any App record): No order is planned in these days; ordinary variation between orders.
- 2025-09-25 to 2025-10-03 (9 days without any App record): No order is planned in these days; ordinary variation between orders.
- 2025-11-22 to 2025-12-01 (10 days without any App record): Includes Thanksgiving, when the generator plans no orders; otherwise ordinary variation between orders.
- 2026-01-03 to 2026-01-09 (7 days without any App record): No order is planned in these days; ordinary variation between orders.
- 2026-06-01 to 2026-06-08 (8 days without any App record): No order is planned in these days; ordinary variation between orders.
- 2026-06-10 to 2026-06-16 (7 days without any App record): No order is planned in these days; ordinary variation between orders.
- 2026-07-02 to 2026-07-10 (9 days without any App record): No order is planned in these days; ordinary variation between orders.
- 2026-07-14 to 2026-07-23 (10 days without any App record): No order is planned in these days; ordinary variation between orders.
- 2026-08-04 to 2026-08-19 (16 days without any App record): The account holder is away from 2026-08-08 to 2026-08-16, so the generator plans no orders.
- 2026-08-30 to 2026-09-05 (7 days without any App record): No order is planned in these days; ordinary variation between orders.

## Representative records

| Example | Order | Placed | Restaurant | Address | Mode | Status | Lines | Total | Refunds | Rating |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| first order of the window | o-1 | 2025-01-01T18:35:00-05:00 | Masa Verde | a-1 | asap | cancelled (account_holder) | 1 × Chicken Enchiladas (Red chile); 1 × Carnitas Tacos (Salsa verde); 1 × Chicken Burrito; 2 × Horchata (Large); 1 × Chips and Guacamole | $79.29 | rf-1 cancelled $79.29 | — |
| last order of the window | o-197 | 2026-12-31T18:04:00-05:00 | Lantern Noodle House | a-1 | asap | delivered | 1 × Pork and Chive Dumplings (Steamed); 1 × Beef Noodle Soup; 1 × Smashed Cucumber Salad | $46.62 | — | — |
| first order after the reference clock | o-183 | 2026-11-18T12:42:00-05:00 | Saffron Lane | a-2 | asap | delivered | 1 × Lamb Biryani; 1 × Garlic Naan | $33.13 | — | 4 stars: Well packed, and every lid stayed on. |
| office lunch with a line for a colleague | o-6 | 2025-01-13T11:42:00-05:00 | Masa Verde | a-2 | asap | delivered | 1 × Veggie Quesadilla; 1 × Carnitas Tacos (Salsa verde) — Priya | $34.29 | — | — |
| scheduled dinner released at its time | o-16 | 2025-02-15T15:41:00-05:00 | Basil Row | a-1 | scheduled | delivered | 1 × Pad Thai (Mild); 1 × Green Curry (Medium, Chicken); 2 × Pad See Ew (Chicken) — Guest; 1 × Thai Iced Tea (Regular) | $78.23 | — | — |
| breakfast scheduled the evening before | o-9 | 2025-01-22T20:58:00-05:00 | Hearth & Crumb | a-1 | scheduled | delivered | 1 × Breakfast Sandwich (Smoked salmon); 1 × Almond Croissant — For Sam | $22.88 | — | — |
| delayed order | o-10 | 2025-01-26T09:49:00-05:00 | Hearth & Crumb | a-1 | asap | delivered | 2 × Avocado Toast; 1 × Butter Croissant | $35.93 | — | — |
| line removed as unavailable while preparing | o-30 | 2025-04-02T12:37:00-04:00 | Saffron Lane | a-2 | asap | delivered | 1 × Palak Paneer (Hot); 1 × Mango Lassi [removed: unavailable] | $30.58 | rf-6 line_unavailable $5.35 | — |
| reported line refunded | o-5 | 2025-01-12T00:01:00-05:00 | Lantern Noodle House | a-1 | asap | delivered | 1 × Mapo Tofu (White rice) [reported wrong] | $23.73 | rf-2 line_reported $15.07 | — |
| rejected by the restaurant | o-28 | 2025-03-25T19:52:00-04:00 | Basil Row | a-1 | asap | cancelled (rejected) | 1 × Green Curry (Mild, Chicken); 1 × Pad See Ew (Chicken) | $41.93 | rf-5 cancelled $41.93 | — |
| not accepted within 20 minutes | o-41 | 2025-05-14T12:38:00-04:00 | Saffron Lane | a-2 | asap | cancelled (not_accepted) | 1 × Butter Chicken (Mild); 1 × Vegetable Samosas | $34.79 | rf-9 cancelled $34.79 | — |
| cancelled by the account holder before preparation | o-35 | 2025-04-23T18:48:00-04:00 | Lantern Noodle House | a-1 | asap | cancelled (account_holder) | 2 × Pork and Chive Dumplings (Steamed); 1 × Kung Pao Chicken (White rice); 1 × Scallion Pancake | $58.93 | rf-8 cancelled $58.93 | — |
| cancelled by the account holder while preparing | o-158 | 2026-08-29T17:30:00-04:00 | Basil Row | a-1 | asap | cancelled (account_holder) | 1 × Green Curry (Mild, Chicken); 1 × Pad See Ew (Chicken); 1 × Pad Thai (Mild, Shrimp); 1 × Tom Yum Soup; 1 × Fresh Spring Rolls | $80.48 | rf-26 cancelled $7.99 | — |

Timelines and notices of these orders are in `COVERAGE.json` (`representative`).

## Loading and query demonstration

Real Core 1.6.0 over MCP stdio: Infra loads each selection with env.load_seed (data, virtual_now and provenance bundle) and reads env.snapshot; the Agent reads plateway.account.get, plateway.orders.list, plateway.orders.get for every listed order, plateway.cart.get and plateway.menu_items.get; the first staged event, if any, is applied with env.apply_event.

| As of | Seed ID | env.load_seed | Agent clock | Steps applied / withheld | Orders selected / listed | Same IDs | Latest listed order | Listed from the as-of instant |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 2025-05-14T12:58:00.001-04:00 | `plateway-delivery-asof-20250514T165800.001Z-697a86f59c09` | ready, 95 objects, bundle `plateway-delivery-asof-20250514T165800.001Z-697a86f59c09`, automated checks pass | 2025-05-14T12:58:00.001-04:00 | 302 / 1237 | 41 / 41 | yes | 2025-05-14T12:38:00-04:00 | 0 |
| 2026-01-01T00:00:00-05:00 | `plateway-delivery-asof-20260101T050000.000Z-75d79696675e` | ready, 151 objects, bundle `plateway-delivery-asof-20260101T050000.000Z-75d79696675e`, automated checks pass | 2026-01-01T00:00:00-05:00 | 748 / 791 | 97 / 97 | yes | 2025-12-31T12:39:00-05:00 | 0 |
| 2026-11-18T12:00:00-05:00 | `plateway-delivery-asof-20261118T170000.000Z-ce5b3e76fd1c` | ready, 236 objects, bundle `plateway-delivery-asof-20261118T170000.000Z-ce5b3e76fd1c`, automated checks pass | 2026-11-18T12:00:00-05:00 | 1417 / 122 | 182 / 182 | yes | 2026-11-14T19:28:00-05:00 | 0 |
| 2026-12-15T00:00:00-05:00 | `plateway-delivery-asof-20261215T050000.000Z-9be337c9ebeb` | ready, 244 objects, bundle `plateway-delivery-asof-20261215T050000.000Z-9be337c9ebeb`, automated checks pass | 2026-12-15T00:00:00-05:00 | 1488 / 51 | 190 / 190 | yes | 2026-12-12T17:43:00-05:00 | 0 |
| 2027-01-01T00:00:00-05:00 | `plateway-delivery-asof-20270101T050000.000Z-2bf8bbd87079` | ready, 251 objects, bundle `plateway-delivery-asof-20270101T050000.000Z-2bf8bbd87079`, automated checks pass | 2027-01-01T00:00:00-05:00 | 1539 / 0 | 197 / 197 | yes | 2026-12-31T18:04:00-05:00 | 0 |

| As of | Lines | Refunds | Ratings | Reports | Notices | Monthly read-back equals the selection | Timers committed | Open orders (same as Core reads) | Cart lines | mi-13 price | Staged events | First staged event applied |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 2025-05-14T12:58:00.001-04:00 | 113 | 9 | 10 | 2 | 125 | yes | 1 | none (yes) | 0 | $15.95 | 31 | restaurant.status_changed at 2025-08-05T10:00:00-04:00: committed; then r-3 paused |
| 2026-01-01T00:00:00-05:00 | 258 | 18 | 32 | 6 | 298 | yes | 0 | none (yes) | 0 | $15.95 | 22 | menu_item.price_changed at 2026-01-05T06:00:00-05:00: committed; then mi-31 $16.95, available |
| 2026-11-18T12:00:00-05:00 | 504 | 28 | 66 | 10 | 565 | yes | 0 | none (yes) | 0 | $16.50 | 5 | menu_item.availability_changed at 2026-11-27T16:00:00-05:00: committed; then mi-12 $8.95, available |
| 2026-12-15T00:00:00-05:00 | 523 | 28 | 69 | 10 | 591 | yes | 0 | none (yes) | 0 | $16.95 | 2 | restaurant.status_changed at 2026-12-24T15:00:00-05:00: committed; then r-4 paused |
| 2027-01-01T00:00:00-05:00 | 543 | 29 | 70 | 10 | 612 | yes | 0 | none (yes) | 0 | $16.95 | 0 | — |

Lines, refunds, ratings and reports are read back with plateway.orders.get, notices with env.snapshot. The first row cuts one millisecond after an acceptance limit passed with no later step yet: the selection commits that timer, as the App's next write would, so its order is cancelled in the seed and in Core's reads alike and is not an open order. At 2027-01-01T00:00:00-05:00 the whole window is loaded; its monthly read-back (`loading.instants[].monthly_read_back` in `COVERAGE.json`) equals the monthly table above, which `dataset/coverage.cjs` checks.
