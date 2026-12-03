# Layout evidence: Paperfield Goods vs Loop Returns

Open the [single official #319 report](report/index.html) or its [unmodified numeric output](layout-compare.txt). The report scores the three independently measurable, same-stage pairs at the default **0.50** threshold. The separate visual-only section documents the selection and cancellation views without counting them as measured rows.

| Workflow state | Provenance | Scope |
| --- | --- | --- |
| Empty public lookup | [Live FYNCH-HATTON UK shopper portal](https://fynch-hatton.loopreturns.com/lookup), [capture record](source-shots/loop-lookup-live-dec3.json) | Production merchant portal, empty fields, decoded merchant logo, verification cleared, no order entered. Both browser viewports are 1363 × 936 CSS px. |
| Item selection | [Loop's official Returns Playground](https://www.loopreturns.com/how-loop-works/?workflow=return) | Public Urban Standards sample flow after verification and before item selection; visual-only because the reference does not expose a measurable column, grid, or list in the extractor. |
| Refund review | Same official interactive Playground | Example order, immediately before submission. Both sides use 740 × 600 CSS px: the visible reference shopper panel and the App viewport. |
| Submitted | Same official interactive Playground | Example order, submitted/awaiting next steps on both sides, not refund completion. Both sides use a 740 × 600 CSS px scoped viewport. |
| Cancelled | No cancellation stage in the public Playground | App-only click/Core evidence; separate from the numerical comparison. |

The production screenshot and DOM facts are from the same unsubmitted session; the measured App pairs are fresh Chromium captures from the revised App. The [compatibility adapter](cua-facts-compat.py) and [Playground scope adapter](demo/scope-facts.py) use equivalent DOM primitives and normalize the shopper panel origin; they do not change comparator weights. Sample identity/order data were masked after capture. Other historical images in the package are roots of prior evidence, not current comparison results. Original third-party reference images are review evidence, not MIT-licensed runtime assets.

## Reproduce

From this directory, using the official layout comparator:

```sh
bash run-report.sh /path/to/gui-layout-compare/scripts/layout_compare.py
```

The script invokes the comparator unmodified on `reference.json` and `candidate.json`, then appends separate visual-only cards from `visual-reference.json` and `visual-candidate.json`. Original viewport and label metadata are in [the Playground capture record](demo/capture.json). Browser/Core records: [production-sized desktop](navigated-states/lookup-live-dec3-browser-core.json), [Playground-sized viewport](demo/browser-core.json), [mobile](navigated-states/mobile-core-navigation.json).
