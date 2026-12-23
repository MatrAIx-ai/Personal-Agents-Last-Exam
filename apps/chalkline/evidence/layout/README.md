# Layout comparison

Measured 2026-12-22 with the `gui-layout-compare` FACTS probe at 1280x900,
headless Chromium (Playwright), candidate run `gui-layout` on the shared Web
Host with the default seed, account `member-001`. Reference pictures are
full-page captures (no 2,400 px clip); candidate pictures are full-page too.

Pairs (public reference pages):

| Pair | Reference | Candidate | Score |
| --- | --- | --- | ---: |
| `cl-membership` | https://movementgyms.com/memberships-passes/ | `#/cl-membership` | 0.34 |
| `cl-certifications` | https://movementgyms.com/climbing-classes/ | `#/cl-certifications` | 0.68 |
| `cl-routes` | https://movementgyms.com/routesetting/ | `#/cl-routes` | 0.26 |
| `cl-competitions` | https://movementgyms.com/portland/calendar/ | `#/cl-competitions` | 0.73 |

Average 0.50 over 4 pages — pass at the 0.50 mark (`layout-compare.txt`,
report in `report/index.html`). Fact rows agreeing at 50% or better:
certifications 8 of 10 compared rows, calendar 5 of 6, membership 3 of 6,
routes 3 of 9. The two low pairs are structural: Movement's membership and
routesetting pages are marketing pages where the probe detects no card grid
or top bar, while the App pages carry the functional plan/route cards the
plan promises (cards across/width/height and top bar agree 0% there). The
calendar's day columns are far shorter than the reference's event-dense
columns (card height 9%) because the App seed holds the published events,
not all 252 December sessions.

Pending (group 6): the signed-in My Account pages (member panel, guest
passes, certifications, sends) have not been captured — that needs a new
Movement account, pending the contributor's decision on creating one and
with which email. Guest Passes and Sends are N/A for layout comparison
until then; no public page is substituted for them, and the member panel
on `cl-membership` is not claimed as compared.

Commands, from the repository root:

```sh
node apps/chalkline/scripts/serve-gui.cjs gui-layout .chalkline-state
CHALKLINE_PROXY=http://127.0.0.1:PORT python3 apps/chalkline/scripts/measure-layout.py '<access-url>'
python3 skills/env/skills/gui-layout-compare/scripts/layout_compare.py \
  apps/chalkline/evidence/layout/reference.json \
  apps/chalkline/evidence/layout/candidate.json \
  --title 'Chalkline and Movement' > apps/chalkline/evidence/layout/layout-compare.txt
```

Intentional differences: licensed Commons photography instead of the
reference site's own photography; December 2026 calendar state to match
the reference capture, with Today returning to the scenario date; the App
brand is Chalkline while the gym record carries the published Movement
Portland business facts.
