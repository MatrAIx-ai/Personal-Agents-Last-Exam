# Tablewise layout review

The four public diner states scored **0.62** on average at 1280 × 720 CSS pixels.
The pass mark in PALE #319 is 0.50. [Open the HTML report](report/index.html)
from a checkout. The [workflow evidence](../../../../docs/validation/tablewise-review/index.md)
records the browser results and the reference states that require a booking.

| Pair | Score | State |
| --- | ---: | --- |
| Search results | 0.76 | Los Angeles results for two diners with times, filters, and a map |
| Restaurant details | 0.63 | Public venue overview with a reservation panel |
| Booking review | 0.55 | One time selected for two diners, before confirmation |
| Private dining inquiry | 0.54 | A blank inquiry dialog opened from a venue detail page |

The OpenTable session was signed out. The Tablewise run used its seeded diner
workspace and fictional dates. The controls were in the same workflow states.
The OpenTable booking form includes optional fields and consent controls.
Tablewise shows the current hold, binding, and cost terms for its seeded diner.
The inquiry score also matches part of its underlying restaurant page. Read the
open dialog in each screenshot to check the matching state.

## Measurement and reproduction

- Base commit is `018090755cd69a57c8919bcae8cadae483ebd6af`. This report covers the
  local review revision. The [browser report](../../../../docs/validation/tablewise-review/browser.json)
  records its package hash and Chromium version.
- Both sides use the in-app Chromium browser, with a 1280 × 720 CSS viewport.
  The candidate is on PALE Web Host 1.6.0 in the `tablewise-review-final` run.
  Each measurement started after the relevant filters, heading, photo, or dialog
  controls were visible. The [reference metadata](../../../../docs/validation/tablewise-review/reference/captures.json)
  records the source pages, operator, and date.
- The measurement used version 9 of `FACTS` from the upstream
  [#319 scripts at commit 40393ae](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/tree/40393ae0b3678ed39435542f184b6b4c48c08ea4/skills/env/skills/gui-layout-compare).
  In the read-only browser evaluator, ordinary maps and arrays took the place of
  weak maps and typed arrays. A DOM walk selected text nodes and a tag test
  identified SVG nodes. These changes keep the inputs and calculations the same.
- For a new reference capture, open the public Los Angeles search results.
  Open Javier's DTLA from the list. Open **Custom inquiry** for the inquiry
  state. Close it and select a time for the booking review. Stop before
  submission. In Tablewise, open Juniper & Ash from the search results and use
  **Group inquiry** and an available time. Use the same CSS viewport.

Regenerate the HTML and the score from the captured facts.

```sh
python3 "$PALE_UPSTREAM/skills/env/skills/gui-layout-compare/scripts/layout_compare.py" \
  apps/tablewise/evidence/layout/reference.json apps/tablewise/evidence/layout/candidate.json \
  --title "OpenTable and Tablewise" |
  sed 's/[[:blank:]]*$//' > apps/tablewise/evidence/layout/layout-compare.txt
```
