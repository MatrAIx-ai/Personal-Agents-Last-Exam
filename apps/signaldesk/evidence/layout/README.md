# Public carrier layout comparisons

**Mean 0.71 over four measured pairs** at the default pass mark of 0.50. Chrome 158.0.8127.37, December 6, 2026 UTC, implementation `e5827c65855dc95f47812f77da722f82c5c5821b`, PALE Web Host and layout facts v9 at upstream `a53babc328865678d04ca6d971ae7e4e0a3273ca` (runtime 1.6.0, Core API 1.2.0).

| Live reference and SignalDesk route | Desktop | Phone | Deliberate differences |
| --- | --- | --- | --- |
| [Google Fi plans](https://fi.google.com/about/plans/) · `/catalog` | 0.66 | 0.84 | SignalDesk has a fixed three-line household, three plans, account-specific next-cycle terms and original illustration. Fi also offers promotions and a group-size selector. |
| [T-Mobile international plans](https://www.t-mobile.com/coverage/international-roaming-plans) · `/passes` | 0.68 | 0.66 | The public comparison shows destinations, coverage and pass options. SignalDesk has six destinations and two passes, with an authenticated order form after product selection. It uses its own travel illustrations and omits device compatibility and satellite service. |

[Offline report](report/index.html) · [Comparison text](layout-compare.txt) · [Live reference facts](reference.json) · [Candidate facts](candidate.json) · [Full captures and private access gaps](../README.md)

## Capture boundaries

Each pair uses the same width and measurement height on both sides, device scale 1. Captures began at 1366 × 900 and 390 × 844. The T-Mobile pair uses those viewports throughout. Optional cookies were rejected in disposable contexts. Five supplemental public guides cover the four subscriber-only workflows. Their documentation screenshots are excluded from scoring.

The Fi site scrolls inside a nested panel. The [desktop](../references/plans.jpg) and [phone](../references/plans-mobile.jpg) captures join consecutive native scroll tiles through the footer, retaining the header once. The original opening views are also available for [desktop](../references/plans-first-screen.jpg) and [phone](../references/plans-mobile-first-screen.jpg). For layout measurement, the browser viewport expands to the observed scroll extent on **both sides**, 1366 × 11066 or 390 × 13437. This lets the browser lay out the plan grid below the first screen. The expanded view can move the footer because Fi uses viewport-relative sizing. The normal-height tiled captures document its original position.

PALE's unmodified `FACTS` and `shoot` evaluate the first 2400 CSS pixels and exclude the footer from scoring. For full-page review use the linked captures. [Capture implementation](../../tests/layout.py) · [Source manifest](../references/sources.json)

## Reproduce from the repository root

Use Google Chrome and Python with Playwright. Set `PYTHON` if the interpreter is outside PATH. The first script visits the live carrier pages. The second launches a temporary shared Host, opens a fresh authenticated session and visits each route. The report opens locally from its directory. Live page content can vary between runs.

```sh
python -m pip install playwright==1.56.0
node apps/signaldesk/tests/reference-captures.cjs
node apps/signaldesk/tests/measure-catalog.cjs
python skills/env/skills/gui-layout-compare/scripts/layout_compare.py apps/signaldesk/evidence/layout/reference.json apps/signaldesk/evidence/layout/candidate.json --title "SignalDesk · public plans and international passes" > apps/signaldesk/evidence/layout/layout-compare.txt
```
