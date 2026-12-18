# Google Fi layout comparison

The PALE layout tool reports **0.52 across two pairs** against the default 0.50 pass mark. Both use the public [Fi plans page](https://fi.google.com/about/plans/) and SignalDesk `/catalog`. December 6 reference captures and December 17 implementation cd351cd303b04f5c3bb493baf70913803ed29f77, Chrome 158.0.8127.109 and PALE facts v9.

| View | Score | Visual review |
| --- | --- | --- |
| Desktop | 0.52 | Both show a hero photograph, a group-size selector and plan cards. The detector measures three columns against four and shorter cards for the local subscriber flow. Three household plans can be ordered. The fourth metered tariff is in the price archive. |
| Phone | 0.51 | Plan cards stack below the hero. The local menu collapses into a single toggle. The signed-in header and hero proportions differ from the public reference. |
| `/passes` | N/A | Google Fi does not sell a corresponding travel pass. The two simulated offers follow the same visual design. The T-Mobile guide is a workflow reference only. |
| `/`, `/plan`, `/statement` | N/A | No authorised subscriber captures. Public documentation is excluded from measurement. |

[Offline report](report/index.html) · [Comparison text](layout-compare.txt) · [Live reference facts](reference.json) · [Candidate facts](candidate.json) · [Full captures and private access gaps](../README.md)

## Capture boundaries

Each pair uses the same width and measurement height on both sides, device scale 1. Captures began at 1366 × 900 and 390 × 844. Optional cookies were rejected in disposable contexts. Five supplemental public guides cover the four subscriber-only workflows. Their documentation screenshots are excluded from scoring.

The Fi site scrolls inside a nested panel. The [desktop](../references/plans.jpg) and [phone](../references/plans-mobile.jpg) captures join consecutive native scroll tiles through the footer, retaining the header once. The original opening views are also available for [desktop](../references/plans-first-screen.jpg) and [phone](../references/plans-mobile-first-screen.jpg). For layout measurement, the browser viewport expands to the observed scroll extent on **both sides**, 1366 × 11066 or 390 × 13437. This lets the browser lay out the plan grid below the first screen. The expanded view can move the footer because Fi uses viewport-relative sizing. The normal-height tiled captures document its original position.

PALE's unmodified `FACTS` and `shoot` evaluate the first 2400 CSS pixels and exclude the footer from scoring. For full-page review use the linked captures. [Capture implementation](../../tests/layout.py) · [Source manifest](../references/sources.json)

## Reproduce from the repository root

Use Google Chrome and Python with Playwright. Set `PYTHON` if the interpreter is outside PATH. The first script visits the live carrier pages. The second launches a temporary shared Host, opens a fresh authenticated session and visits each route. The report opens locally from its directory. Live page content can vary between runs.

```sh
python -m pip install playwright==1.56.0
node apps/signaldesk/tests/reference-captures.cjs
node apps/signaldesk/tests/measure-catalog.cjs
python skills/env/skills/gui-layout-compare/scripts/layout_compare.py apps/signaldesk/evidence/layout/reference.json apps/signaldesk/evidence/layout/candidate.json --title "SignalDesk and Google Fi" > apps/signaldesk/evidence/layout/layout-compare.txt
```
