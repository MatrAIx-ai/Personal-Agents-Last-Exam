# Plan comparison layout

The accessible workflow pairs the live Google Fi Wireless plans page with SignalDesk's Compare plans view. The December 2, 2026 UTC run used desktop Chrome 158.0.8127.37, viewport 1366 × 900 CSS pixels, and implementation `8ae07c618e93c7671ffa15f1d26c1ebf44455361`. The Host and measurement scripts come from upstream `a53babc328865678d04ca6d971ae7e4e0a3273ca` (runtime 1.6.0, Core API 1.2.0, layout facts v9).

**Score 0.64 across one eligible pair**, against a 0.50 pass mark. The measured header heights are 137 and 136 px and comparison rows are 51 and 48 px high. The reference has four taller cards and a promotional image. SignalDesk offers the three household plans in the approved catalog, with compact cards and a detailed allowances table. The private account, order and billing pages and their access requirements appear in the [workflow evidence index](../README.md).

[Comparison text](layout-compare.txt) · [Offline side-by-side report](report/index.html) · [Reference facts](reference.json) · [Candidate facts](candidate.json)

## Reproduce

From the repository root, use installed Google Chrome and Python with Playwright. The reference is measured live. The candidate helper starts a disposable Host, opens its access URL in a fresh session and uses the official script's `--click "plans=Compare plans"` option. Set `PYTHON` if the interpreter is outside PATH.

```sh
python -m pip install playwright==1.56.0
python skills/env/skills/gui-layout-compare/scripts/layout_facts.py apps/signaldesk/evidence/layout/reference.json --width 1366 --height 900 --shots apps/signaldesk/evidence/layout/ref-shots plans=https://fi.google.com/about/plans/
node apps/signaldesk/tests/measure-catalog.cjs
python skills/env/skills/gui-layout-compare/scripts/layout_compare.py apps/signaldesk/evidence/layout/reference.json apps/signaldesk/evidence/layout/candidate.json --title "Google Fi and SignalDesk plan comparison" > apps/signaldesk/evidence/layout/layout-compare.txt
```

For cross-platform sharing, store relative screenshot paths in the facts files with forward slashes. Open the downloaded report directory's index.html locally to inspect the paired images.
