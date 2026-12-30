# SpaceBook final review · December 30, 2026

[Reviewer request](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/289#issuecomment-8192042898) · [Desktop trace](desktop/trace.json) · [Mobile trace](mobile/trace.json) · [Live reference](reference/workflow.json)

App tree at `25c62e77247bb4670058678c79695a94770426fe`, SHA-256 `ae6a2a5cc928e6a2691d2bbcd13790bd5175297a1dc729cccc3c3ba3fa5cc8fd`. The evidence and LifePack lock commit leaves that tree unchanged. The approved proposal is unchanged.

## Local replay

Each column uses its own fresh local Web Host sandbox and a separate MCP client reading the same state. Playwright clicked through Chromium 141 at fixed viewport sizes. Mobile coverage uses a browser viewport. The images capture full pages, including below the fold.

| Action and observed result | 1360 × 900 | 390 × 844 |
| --- | --- | --- |
| Search tomorrow 10–11. After reload all six rows match MCP and room and slot controls fit without overlap. | [Results](desktop/01-search.png) | [Results](mobile/01-search.png) |
| Filter for 8+ seats, step-free access, video and availability. Cedar remains after reload. | [Filtered](desktop/02-filter.png) | [Filtered](mobile/02-filter.png) |
| Choose the slot and Camera One. | [Create](desktop/03-create.png) | [Create](mobile/03-create.png) |
| Reload the temporary hold. | [Hold](desktop/04-hold.png) | [Hold](mobile/04-hold.png) |
| Confirm and reload. | [Confirmed](desktop/05-confirmed.png) | [Confirmed](mobile/05-confirmed.png) |
| Edit the title, move to Willow and extend to 11:30. | [Edit](desktop/06-edit.png) | [Edit](mobile/06-edit.png) |
| Save and reload. Check both replacement links and resource availability. | [Replacement](desktop/07-replaced.png) | [Replacement](mobile/07-replaced.png) |
| Open cancellation. Keep the booking and verify its version after reload. | [Dialog](desktop/08-cancel.png) | [Dialog](mobile/08-cancel.png) |
| Reopen, cancel and reload. History remains and MCP shows the room and camera free. | [Cancelled](desktop/09-cancelled.png) | [Cancelled](mobile/09-cancelled.png) |
| Clear filters and reload. Willow is bookable again. | [Released](desktop/10-released.png) | [Released](mobile/10-released.png) |

The mobile sticky actions previously covered the end of the hold instructions. A compact date range and smaller summary spacing now keep the instructions visible. The [replay](walkthrough.cjs) checks the instructions and actions in both editors.

## Reference comparison

On the [LibreBooking demo](https://librebooking-demo.fly.dev/Web/) (v8.0.0-209-g461708e4c), an ordinary demo user searched tomorrow 10–11, created a test reservation, verified it in the list and detail, edited and reloaded it, then deleted it and checked the refreshed list. Each site uses its own clock and resources. Envoy employee pages require authorization. SpaceBook has explicit holds, linked replacements and retained cancellation history. Those states are outside the paired measurements.

| Matched state | Desktop reference | Mobile reference |
| --- | --- | --- |
| Availability results | [0.7885](reference/01-search.png) | [0.8457](reference/01-search-mobile.png) |
| Create form | [0.9935](reference/02-create.png) | [0.8747](reference/02-create-mobile.png) |
| Edit form | [0.9935](reference/05-edit.png) | [0.9152](reference/05-mobile-edit.png) |
| Cancellation confirmation | [0.9847](reference/08-cancel-confirmation.png) | [0.9793](reference/08-cancel-confirmation-mobile.png) |
| Average, default #319 settings | [0.9401 pass](desktop/comparison.txt) | [0.9037 pass](mobile/comparison.txt) |

Desktop results have taller rows (105 vs 38 px) with separate room and time targets. On mobile the tool finds similar geometry across dialogs and results. Pairing follows the actual form or result shown. The reference resource field overflows horizontally on mobile. SpaceBook keeps both targets within the viewport. Open the [desktop](desktop/report/index.html) and [mobile](mobile/report/index.html) reports locally. [All 16 images decoded](html-check.json).

## Private data and regression checks

The #531/#633 checker at main `43bb3f3ab2cf2c48863205ce97470c325d1ab6ca` passes. The approved fictional office has no public record kinds. All 1,806 records are synthetic (10 resources, 480 holds, 482 bookings, 44 blocks and 790 notices). No employee records were collected. The activity spans 466 dates across 24 months.

[Classification](../../../../apps/spacebook/evidence/data/record-kinds.md) · [Manifest](../../../../apps/spacebook/evidence/data/real-data.json) · [Labels](../../../../apps/spacebook/evidence/data/labels.json) · [Checker output](../../../../apps/spacebook/evidence/data/real-data-report.md) · [HTML](../../../../apps/spacebook/evidence/data/real-data-report.html)

Passed [40 runtime](common.json), [18 business and history](business.log), [35 MCP](integration.json), [14 dataset](dataset.json), [75 browser](regression/browser.json), [44 LifePack](lifepack.log) and eight reference control checks.

From the repository root with Node 22, Playwright Chromium and Python 3, use the saved live reference to reproduce the comparison offline.

```bash
set -e
out=docs/evidence/spacebook/final-review
app=apps/spacebook
tmp=$(mktemp -d)
python3 -c 'import runpy; print(runpy.run_path("skills/env/skills/gui-layout-compare/scripts/layout_facts.py")["FACTS"])' > "$tmp/facts.js"
node "$out/walkthrough.cjs" "$out" "$tmp/facts.js"
python3 "$out/compare.py"
python3 skills/env/skills/env-real-data/scripts/check_real_data.py --app "$app" --html "$tmp/data.html" > "$tmp/data.md"
for ext in md html; do cmp "$tmp/data.$ext" "$app/evidence/data/real-data-report.$ext"; done
for s in dataset data-evidence contracts; do node "$app/scripts/$s.cjs" --check; done
node runtime/cli.cjs verify --app "$app" --output "$tmp/common.json"
node --test "$app/tests/business.test.cjs" "$app/tests/history.test.cjs" tests/lifepack/*.test.cjs
for s in integration dataset browser reference-controls; do SPACEBOOK_REPORT_DIR="$tmp" node "$app/tests/$s.cjs"; done
```
