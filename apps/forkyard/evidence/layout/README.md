# Layout capture

Captured on December 29, 2026 with `pale-env:gui-layout-compare` (#319).

| Viewport | Result | Files |
| --- | --- | --- |
| 1280 × 900 | **0.75 over 20 of 20 pairs, pass** | [Report](desktop/report/index.html) · [Scores](desktop/layout-compare.txt) · [Reference facts](desktop/reference.json) · [App facts](desktop/candidate.json) |
| 390 × 844 | **0.79 over 20 of 20 pairs, pass** | [Report](mobile/report/index.html) · [Scores](mobile/layout-compare.txt) · [Reference facts](mobile/reference.json) · [App facts](mobile/candidate.json) |

The pass mark is 0.50. Open the HTML reports from a checkout. The per-pair table with both URLs is in the [evidence index](../README.md#layout-comparison).

- **App:** commit `4f5d3e88cde0d088dd794636459f10b360102b1b` (GUI tree `5a633ef57179ea6ffa4bbcf3a5864c3d93e3926d`). Later commits on this branch change only evidence and the verification report. Forkyard 1.0.0 on Host runtime 1.6.0, Core API 1.2.0, Node v24.24.0.
- **Account:** Tomás Reyes in a fresh `gui-demo` seed, run `forkyard-gui`, sandbox policy.
- **Browser:** Google Chrome 157.0.8103.78, headless, Python 3.13.5, Playwright 1.65.3, settle time 2500 ms on both sides.
- **Reference:** live signed-out GitHub pages. The repository is [developit/mitt](https://github.com/developit/mitt), an MIT-licensed JavaScript library with open issues and open pull requests, so each pair shows the same state. The earlier reference, sindresorhus/p-map, had no open issues or pull requests. The branches pair uses expressjs/express because the comparator finds no measurable content on GitHub's branches page for mitt. It was also the branches reference in the December 3 run.
- **Retries:** [capture_layout.py](../../scripts/capture_layout.py) calls the skill's own measurement and retries a failed page up to twice. No page needed a retry in this run.

The December 3 and December 6 captures described an older GUI and remain in history at [`8c9e0ec21`](https://github.com/suraj-ranganath/Personal-Agents-Last-Exam/tree/8c9e0ec21140048ebb51c78a7c6a015a213e218b/apps/forkyard/evidence/layout).

## Commands

Start the Host in one terminal at the repository root.

```sh
node apps/forkyard/scripts/serve-demo.cjs --seed gui-demo --port 8795
```

In a second terminal, write to a scratch directory to keep the committed files.

```sh
S=skills/env/skills/gui-layout-compare/scripts
read -r -p 'Demo access URL: ' ACCESS_URL
for spec in "desktop 1280 900" "mobile 390 844"; do
  set -- $spec
  O=.artifacts/forkyard-layout/$1
  python3 apps/forkyard/scripts/capture_layout.py "$O" --side ref --width $2 --height $3
  python3 apps/forkyard/scripts/capture_layout.py "$O" --side app --width $2 --height $3 --access "$ACCESS_URL"
  python3 "$S/layout_compare.py" "$O/reference.json" "$O/candidate.json" --title "Forkyard and GitHub ($1)" > "$O/layout-compare.txt"
done
```

The committed App facts use port 8795 for desktop and 8796 for mobile. [pairs.json](pairs.json) lists every URL. GitHub pages change over time, so a later reference capture can differ.
