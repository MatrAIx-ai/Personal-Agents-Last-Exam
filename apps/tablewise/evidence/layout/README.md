# OpenTable and Tablewise

[Four visual pairs](report/index.html) · [Reference dates, URLs and session state](../../../../docs/validation/tablewise-review/reference/captures.json) · [Revised browser walkthrough](../../../../docs/validation/tablewise-review/revision/README.md) · [Source information](../../PROVENANCE.md)

These 1280 × 720 comparisons use the signed-out OpenTable frames from December 9 UTC and the local revision of 1526ac39 in Chromium 141.0.7390.37, Playwright 1.56.1 and PALE Web Host 1.6.0. The mean score is 0.65. The reference and App use separate inventories. The exact business, sitting, date and guest identity differ. The booking comparison stops before confirmation on the reference side.

| Pair | Score | Visual review and differences |
| --- | --- | --- |
| Search results | 0.63 | The dark band contains party, date, time and restaurant search. Featured sort, rating and group chips and price/cuisine selectors sit together. Wide photo carousels and names open details. Ratings, counts, band and booking volume come from the anonymized snapshot. Three pills reflect explicitly released local times. The Census map has offset pins, keyboard focus and hover details. Refresh rereads availability after an external update. |
| Restaurant details | 0.88 | A hero and booking panel lead to photos, available popular dishes, ratings and dated dining records. Text menus preserve exact costs. No ratings or reviews are invented to fill gaps. Licensed examples stand in for unavailable listing photos. See each record's photo_reason. |
| Booking review | 0.55 | Both show a hold, thumbnail, booking summary and red action. The App itemizes deposit credit, balance and fees where the reference asks for occasion and special requests. These numbers are material to the booking decision. |
| Private dining inquiry | 0.52 | Opened from restaurant detail with no submission. Date, time, flexibility, group size, event type and message are present. Contact follows the bound diner, so no additional email or phone is collected. The two-person counter offers no inquiry. |
| Confirmation, change, cancellation and receipts | N/A | A matching account and live reservation are required. Local screenshots and independent booking/receipt reads show the effects. |
| Guest plan, responses and history | N/A | Diner-specific records and guest replies have no matched public session. See the ordered App run. |

The reference workflow is Los Angeles search, restaurant detail, one sitting, and private dining from detail. To remeasure the candidate, run from apps/tablewise. This opt-in uses version 9 of the public layout expression at the checkpoints in tests/browser.cjs. Measurements overwrite the local candidate facts and pictures.

```sh
LAYOUT_CAPTURE=1 node tests/browser.cjs
python3 ../../skills/env/skills/gui-layout-compare/scripts/layout_compare.py evidence/layout/reference.json evidence/layout/candidate.json --title 'OpenTable and Tablewise'
```
