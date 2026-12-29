# PR #4 cold-start hosted UI follow-up (December 30)
 
The application, fixtures, historical records and product scope at reviewed base `081ad5cd749a225a9a58f2c15e6aeb8834b296cd` are **unchanged**. This follow-up is runnable browser coverage and compact evidence only. All records, accounts, notes, collection names and imported sample materials are synthetic/local; no additional reference-account data was acquired or copied. Separate disposable loopback PALE Web Hosts used current official runtime `43bb3f3ab2cf2c48863205ce97470c325d1ab6ca`, Node 24.24.0, and real headless Chromium 143.0.7499.0 (sandbox enabled), via Playwright 1.62.1. Each host had an isolated state directory and separate Agent/Infra MCP clients.

## Actual UI runs
| Seed (unmodified on disk) | Desktop 1363 × 936 | Mobile 390 × 844 |
| --- | --- | --- |
| Exact history, 72 records / 4 collections, editor library | [Cold start](history-desktop-cold.png), [filtered](history-desktop-filtered.png), [reloaded note](history-desktop-note.png) | [Cold start](history-mobile-cold.png), [filtered](history-mobile-filtered.png), [reloaded note](history-mobile-note.png) |
| Exact default smoke seed, 2 underlying records / 1 visible, 1 collection, viewer group | [Cold start](smoke-desktop-cold.png), [reloaded note](smoke-desktop-note.png) | [Cold start](smoke-mobile-cold.png), [reloaded note](smoke-mobile-note.png) |

All four runs passed. Both actual stylesheet requests returned CSS HTTP 200, computed mast/row styles were as expected, document width did not overflow viewport, and the selected library was the only authorized library returned by the independent Agent client. The collection/search filter rows matched Agent results by title, author and year, and selected metadata/notes matched public MCP. Confirmed and cancelled import on the existing-item history seed (duplicate rejection with no mutation), and viewer import denial/cancellation on the smoke seed, were independently checked. For the smoke run, the existing synthetic editor-grant event enabled a subsequent confirmed import and explicit membership write, checked through both independent MCP clients. Each run edited its own private note through the actual browser, checked its exact record ID, author and text through Agent and Infra, then hard-reloaded, verified the same selected library and collection, exact row contents and persisted note. No uncaught JS error occurred.

Every history catalog record is already imported in the shipped full seed. To additionally exercise successful history import, the pre-existing `workspace-followup.cjs` was separately replayed at both viewports, adding **one fictional catalog-only item to an isolated copy in memory, not altering shipped history**. Both runs passed import cancellation, successful confirmation, explicit add to the collection (11→12 members), reload and independent Agent/Infra readback of the same `import-73`. [History desktop review import confirmation](history-desktop-import.png), [history mobile review import confirmation](history-mobile-import.png). Complete assertions/statuses/counts and exact seed hashes are in [run traces](runs.json), with the test source in [dec30-cold-start.cjs](../../tests/dec30-cold-start.cjs).

## Layout comparison (#319)
The previously authorized, historical December 2 desktop reference linked in [December 29 evidence](../review-dec29/README.md) has the same collection, query and equivalent read filter, and seven synthetic items. The current desktop and mobile candidate screens were captured at the matched filter state in the table above. Candidate measurements are from the unchanged current #319 collector: [facts](candidate.json). On desktop the result rows are 27px high, and at both sizes the collection/search/results hierarchy remains accessible; on the narrow screen results and inspector stack vertically, with no page-level horizontal overflow. The reference uses a read tag; our UI uses an equivalent reading status. Order and author formatting may differ. No fresh authenticated DOM facts or eligible reference MHTML and no authorized matched mobile reference were available. Therefore [official comparator output](layout-compare.txt) is **qualitative only: 0 scored pairs**, not a numerical layout-fidelity claim.

## Reproduce
In a disposable checkout, with a local Chrome for Testing headless shell executable and Playwright installed:
```sh
export PALE_RUNTIME_ROOT=/absolute/path/to/current-official-runtime/runtime
export PALE_RUNTIME_COMMIT=43bb3f3ab2cf2c48863205ce97470c325d1ab6ca
export PALE_APP_COMMIT="$(git rev-parse HEAD)"
export PALE_PLAYWRIGHT_MODULE=/absolute/path/to/playwright
export CHROMIUM_PATH=/absolute/path/to/chrome-headless-shell
export CHROMIUM_SANDBOX=1
for seed in smoke history; do
  for size in 1363x936 390x844; do
    PALE_SEED="$seed" PALE_WIDTH="${size%x*}" PALE_HEIGHT="${size#*x}" \
      EVIDENCE_DIR="/tmp/zotero-cold-$seed-$size" \
      node apps/research-library/tests/dec30-cold-start.cjs
  done
done
for size in 1363x936 390x844; do
  PALE_WIDTH="${size%x*}" PALE_HEIGHT="${size#*x}" EVIDENCE_DIR="/tmp/zotero-import-$size" \
    node apps/research-library/tests/workspace-followup.cjs
done
```
For fresh candidate layout measurements, optionally set `PALE_FACTS_JS` to the unchanged `FACTS` JavaScript function from the official `skills/env/skills/gui-layout-compare/scripts/layout_facts.py`. 

The [real-data checker](real-data.md) independently passed #531/#633 for the explicitly approved synthetic/private scope; no real-data/source provenance is claimed. The [Core verifier](verifier.json) separately passed 51/51 checks, 2/2 stages with 9 business tests; the full [local test log](tests.txt) also records existing six-workflow Core, Web Host and history checks. The verifier hashes the tested package before its final evidence files are recorded; this is not a claim that the final evidence bundle self-hashes. Application behavior, exact seeds and verification inputs are not altered by adding these evidence files.
