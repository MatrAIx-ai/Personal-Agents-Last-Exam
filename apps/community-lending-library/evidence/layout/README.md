# Public myTurn vs. PALE layout: illustrated catalog

[Open the #319 comparison report](report/index.html) · [Raw comparator output](layout-compare.txt)

| Workflow state | Original | Implementation | Layout score |
| --- | --- | --- | ---: |
| Catalog browse: grid and category/filter controls | [myTurn, 16/16 image elements decoded](reference-catalog-browse.jpg) | [PALE](candidate-catalog-browse.jpg) | 0.5823 |
| Item detail: description, metadata, and availability calendar | [myTurn, 2/2 image elements decoded](reference-item-availability.jpg) | [PALE](candidate-item-availability.jpg) | 0.8296 |
| Holds and queue, current and returned loans, and account activity | N/A; private membership views are outside the public catalog. The demo reached its borrowing agreement before those views. No agreement or loan was created. | [Holds](../implementation/28-evaluation-holds.png) · [Loans](../implementation/26-evaluation-loans.png) · [Activity](../implementation/29-evaluation-activity.png) | N/A |

**Mean 0.706 over both comparable pages; threshold 0.50.** The originals were captured at 2026-12-03 00:16:13 UTC, Chromium 156.0.8078.79, 1280 × 850, device scale 1. [Image response and decode audit](original-image-audit.json) records the exact original public image URLs, response hashes, and decoded dimensions. The December 15, 2026 App captures used Chromium 158.0.8127.0 at the same viewport and scale, with local photographs decoded. The comparison uses the official defaults. The scores above are from the JSON output; the console output rounds to two decimals. Sources: [myTurn catalog](https://kdla.myturn.com/library/inventory/browse), [item and availability](https://kdla.myturn.com/library/inventory/show/1284319). The latter is a book discussion kit, compared to the corresponding catalog-detail state for IndyPL's 2-in-1 Laser Tape Measure in the App. No real borrowing records were used.

Public myTurn routes serve the website and image host separately. The reproduction capture waits for real images, using the unmodified HTTP 200 bytes at the original image URLs if the browser image connection is slow. It does not replace original content with local visual stand-ins. [Original measurements](reference.json) · [App measurements](candidate.json).

## Desktop and mobile navigation

[Core-backed navigation trace](navigation/proof.json): the 44-item catalog order comes from an independent Agent connection. At both 1280 × 850 and 390 × 820, the browser changes page size to 24, opens page 2, reloads to that same page, opens the last item and checks its identity and copy count against Core, then goes back to page 2 and forward to the same item. Both layouts fit the viewport. The runner checks the text summaries and item names for all 20 second-page records and the selected detail, with the local images decoded and no external requests. The Infra Core revision and business state stayed identical.

[Desktop catalog](navigation/1280-catalog.png) · [desktop item](navigation/1280-item.png) · [mobile catalog](navigation/390-catalog.png) · [mobile item](navigation/390-item.png)

## Reproduction

Use the [official v9 layout tool](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/tree/ee1be4bf7f991443a531f49180a6b27f900ba746/skills/env/skills/gui-layout-compare/scripts) with its `layout_facts.py`/`layout_compare.py` available in `PALE_LAYOUT_DIR`. Set `PALE_RUNTIME_ROOT` to a current PALE checkout's runtime, `PALE_PLAYWRIGHT_MODULE` to the local Node Playwright module, and `CHROMIUM_PATH` to the Chromium executable. Python Playwright is needed only to refresh the public reference. To reproduce with the pinned reference, copy the three reference files as below. The candidate capture also checks the Core copy counts and wording of all 44 detail pages.

```bash
e="$PWD/apps/community-lending-library/evidence/layout"
export PALE_LENDING_LAYOUT_DIR=/tmp/pale-lending-layout
export PALE_LENDING_REFERENCE_CACHE=/tmp/pale-lending-reference-cache
mkdir -p "$PALE_LENDING_LAYOUT_DIR"
cp "$e/reference.json" "$e"/reference-*.jpg "$PALE_LENDING_LAYOUT_DIR/"
# Optional live reference refresh instead of the pinned reference:
# python3 "$e/reproduce/capture-reference.py"
node "$e/reproduce/capture-candidate.cjs"
PALE_LENDING_LAYOUT_DIR="$PALE_LENDING_LAYOUT_DIR/navigation" node "$e/reproduce/check-navigation.cjs"
(cd "$PALE_LENDING_LAYOUT_DIR" &&
 python3 "$PALE_LAYOUT_DIR/layout_compare.py" reference.json candidate.json --title 'Community Lending Library vs. myTurn' &&
 python3 "$PALE_LAYOUT_DIR/layout_compare.py" reference.json candidate.json --no-report --json)
```

[Ordered browser and independent Core evidence](../README.md#ordered-implementation-captures) is separate from the layout score. The browser runner also asserts stable back/forward/reload for catalog filters and item pages, month navigation, authorized deep links, and safe no-state rendering for an unauthenticated deep link.
