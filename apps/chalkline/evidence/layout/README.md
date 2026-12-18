# Layout comparison

Measured 2026-12-17 with the `gui-layout-compare` FACTS probe at 1280x900,
settle 8 s after commit plus network-idle wait, headless Chromium
(Playwright), candidate run `gui-layout` on the shared Web Host with the
default seed, account `member-001`.

Pairs (public reference pages; the four member pages are behind sign-in and
N/A, omitted from both lists with no substitute page):

| Pair | Reference | Candidate |
| --- | --- | --- |
| `cl-routes` | https://movementgyms.com/routesetting/ | `#/cl-routes` |
| `cl-competitions` | https://movementgyms.com/portland/calendar/ | `#/cl-competitions` |

N/A: `cl-membership`, `cl-certifications`, `cl-guest-passes`, `cl-sends`
(member screens behind sign-in on the reference site).

Commands, from the repository root:

```sh
node apps/chalkline/scripts/serve-gui.cjs gui-layout .chalkline-state
python3 apps/chalkline/scripts/measure-layout.py '<access-url>'
python3 skills/env/skills/gui-layout-compare/scripts/layout_compare.py \
  apps/chalkline/evidence/layout/reference.json \
  apps/chalkline/evidence/layout/candidate.json \
  --title 'Chalkline and Movement' > apps/chalkline/evidence/layout/layout-compare.txt
```

Result (`layout-compare.txt`, report in `report/index.html`):
`cl-competitions` 0.66, `cl-routes` 0.34, average 0.50 over 2 pages —
pass at the 0.50 mark. Worst rows: the routesetting reference is a
marketing page with no card grid in the measured window, while the App
page carries the functional route cards (cards across/width/height agree
0%); the calendar day columns are far shorter than the reference's
event-dense columns (card height 9%). Intentional differences: fictional
business name and licensed Commons photography instead of the reference
site's own photography; December 2026 calendar state to match the
reference capture date, with Today returning to the scenario date.
