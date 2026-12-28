# Seatline layout review

[Measured pairs](report/index.html) · [Workflow evidence](../../../../docs/validation/seatline-review/revision/README.md)

Follow-up to 9693e55f, December 28 UTC. PALE Web Host 1.6.0 with the proposed show registration. Chrome 159.0.8154.113 with Playwright 1.56.1, desktop 1280 × 720, secondary mobile checks 390 × 844 and 430 × 932. The [reference file](reference.json) records the two signed-out captures with URL and date. Reference captures were made on December 10 UTC. Fresh discovery and event captures score 0.6763 on average. See the [current verifier and browser checks](../../../../docs/validation/seatline-review/dec28/README.md).

| Workflow | Pair or exclusion | Visual check |
| --- | --- | --- |
| Discovery | 0.65 | A search field in the header, date and location filters, a venue hero and three photo cards per row. The reference fits two cards beside a rail. |
| Unselected seat map | 0.70 | The event header repeats the card photo. Full licensed chart, enlarged row controls and price filters. The current block sits next to the chart to keep individual seats selectable on a phone. The two sources show different venues. |
| Selected seat and ticket list | N/A | The [public reference event](https://www.ticketmaster.com/thomas-rhett-las-vegas-nevada-12-10-2026/event/390064F0DD0B63D3) took place December 10, before this review. The earlier signed-out capture contains no selected ticket. A previous automation attempt received “Your Browsing Activity Has Been Paused”. There is no matching selected state to score. See the local quantity limit and mixed-tier selection. |
| Hold | N/A | No live inventory or corresponding held seats for the past event. Use the local countdown and expiry. |
| Checkout | N/A | Requires an authorized checkout with a real selection. Use the frozen local preview, refusal and price-change evidence. |
| Confirmation | N/A | Requires a completed order. Use the local receipt and independent read. |
| My tickets | N/A | Requires a signed-in purchaser and an owned order. Use the wallet and direct order link. |
| Transfer and return | N/A | Requires a transferable ticket and a real recipient. Use the local acceptance, cancellation and return. |
| Refund and activity | N/A | Requires an eligible signed-in order. Use the local request, approval, processing and paid records. |

Run from apps/seatline. The optional measurement mode uses the checkout's version 9 browser expression on the two named states and overwrites the candidate facts and pictures. Browser tests use a disposable local run. Keep its traces outside the measured package.

```sh
PLAYWRIGHT_CHANNEL=chrome SEATLINE_ARTIFACT_DIR=../../.artifacts/recheck LAYOUT_CAPTURE=1 node tests/browser.cjs
python3 ../../skills/env/skills/gui-layout-compare/scripts/layout_compare.py evidence/layout/reference.json evidence/layout/candidate.json --title 'Seatline and Ticketmaster'
python3 ../../skills/env/skills/gui-layout-compare/scripts/layout_compare.py evidence/layout/reference.json evidence/layout/candidate.json --json --no-report > evidence/layout/scores.json
```
