# OpenTable and Tablewise

[Four visual pairs](report/index.html) · [Score details](layout-compare.txt) · [Reference capture log](../../../../docs/validation/tablewise-review/reference/captures.json) · [Function inventory](../../VALIDATION.md)

The 1280 × 720 public references are signed-out OpenTable captures from December 8 local time. Tablewise uses the same city, December 8 search, party of two and Javier’s DTLA. The reference shows 667 restaurants. The earlier full capture shows 751. The local search has 50 restaurants with matched times and 186 other listings. The first page follows the full-page capture. Its values can differ from the viewport, including 34 bookings for Budonoki in place of 35. See [coverage](../data/record-kinds.md).

| Page | Score | What changed and what differs |
| --- | ---: | --- |
| Search results | 0.62 | The header is 215 px high, the map rail is 467 px wide and the first row is 233 px high. The reference measures 215, 468 and 233 px. The five time positions include gaps. The first two restaurants have no local photo. Their address panels and the local map account for visible differences. |
| Restaurant | 0.76 | Restaurant navigation, booking widget, private rooms, menu, reviews, contact details and FAQs. The gallery links to the restaurant where there is no licensed local image. |
| Booking review | 0.97 | Same restaurant, two people and 8 pm. The diner can specify an occasion and special request on the held-table screen. The local diner is synthetic. No live booking was submitted. |
| Private inquiry | 0.66 | A room, contact fields, event details, date flexibility and request appear together. The local form is prefilled from the bound diner. Room photos and exact field spacing differ. |

The mean is 0.75. The tool measures geometry. It does not establish task coverage, equivalent photos or correct data. Its closer-match warnings for individual pages remain in the report.

## Account comparison still required

The reference session prompted for a phone number or email. There are no authorized signed-in reference captures in this package. Tablewise captures exist for profile, preferences, saved restaurants, alerts, reservations, change, cancellation, history, receipts, review editor, rewards, payment and gift states. These are local workflow evidence only. They are excluded from the paired score until matching signed-in reference frames are available. Keep real accounts, identifiers, tokens and payments out of the package. No real reservation, message, charge or cancellation was made.

## Reproduce the four public pairs

From the app directory, the following opt-in run replaces candidate screenshots and facts. It uses the repository's layout expression and a temporary Web Host instance.

```sh
LAYOUT_CAPTURE=1 PLAYWRIGHT_CHANNEL=chrome node tests/browser.cjs
python3 ../../skills/env/skills/gui-layout-compare/scripts/layout_compare.py evidence/layout/reference.json evidence/layout/candidate.json --title 'OpenTable and Tablewise' | sed 's/[[:space:]]*$//' > evidence/layout/layout-compare.txt
```
