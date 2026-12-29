# PR #4 focused follow-up to skyve2012, December 29
Baseline `b0a8d65e8fc379f25058ad502d9dbed70c0efa62`. Verified against a fresh source checkout of the reviewer's supported Runtime `43bb3f3ab2cf2c48863205ce97470c325d1ab6ca` (Node 24.24.0). No production account data, backend mutation semantics, approved workflow, history or smoke records changed. One minimal read-only `library.list_libraries` operation returns only the current principal's authorized library IDs and viewer/editor role, through the fixed Agent MCP surface. It rejects injected library arguments and expired sessions, and cannot enumerate inaccessible libraries or grants. The existing role-gated business tools remain authoritative.

## Screens and behavior
- [Fresh history desktop](fresh-history-desktop.png) and [mobile](fresh-history-mobile.png): 72 records and four collections, automatic authorized library selection, no hidden archive ID.
- [Fresh smoke desktop](smoke-desktop.png) and [mobile](smoke-mobile.png): group library only; no private library ID offered.
- [Matched original reference](../gui-dec2/live/original.jpg) and [new 1363×936 candidate](matched-candidate.png): same editable Fieldwork protocols collection, search Example, equivalent read filter, seven synthetic papers. Original uses a read tag; candidate uses reading status. Order and author formatting differ. The December 2 original is retained as historical authorized test-account screenshot, not a new authenticated DOM replay or a redistribution of product material.
- [Selected item](item-detail.png) shows metadata, tags, account-private notes and preview separately; local controls stay near the item. [Mobile matched state](matched-mobile.png) has no horizontal document overflow. Compact header and toolbar, nested library collections and keyboard-accessible tag filter. No product branding or out-of-scope features copied.
- [Candidate layout facts](candidate.json) from the unmodified current #319 collector, [reference error](reference.json), [comparator output](layout-compare.txt): **qualitative-only; 0 scored pairs**. Authenticated original DOM facts are unavailable, no numerical similarity inferred or fabricated.

## Run from a disposable checkout
Use the exact 43bb3f3 runtime and Node 18+ (this run used Node 24) and install Playwright in the test environment. The local Chrome 143 binary was launched with `CHROMIUM_SANDBOX=0` in this cloud test host; these were actual browser interactions, not proof of browser sandbox enforcement. 
```sh
export PALE_RUNTIME_ROOT=/absolute/path/to/43bb3f3/runtime
export PALE_PLAYWRIGHT_MODULE=/absolute/path/to/playwright
node --test apps/research-library/tests/business.test.cjs
node "$PALE_RUNTIME_ROOT/cli.cjs" verify --app apps/research-library --output /tmp/library-verify.json
node apps/research-library/tests/core-demo.cjs
node apps/research-library/tests/web-host.cjs
node apps/research-library/data/history-v1/check.cjs "$PWD"
node apps/research-library/tests/browser.cjs
node apps/research-library/tests/workspace-followup.cjs
PALE_WIDTH=390 PALE_HEIGHT=844 node apps/research-library/tests/browser.cjs
PALE_WIDTH=390 PALE_HEIGHT=844 node apps/research-library/tests/workspace-followup.cjs
```
[Actual commands' output](tests.txt), [official verifier](verifier.json) (51/51 checks; 2/2 stages; 9 business tests), [workspace counts, geometry and independent readbacks](workspace-runs.json). Verifier report hash reflects the tested App before final evidence files were added. Tests explicitly cover both seed defaults, inaccessible library selector exclusion, stylesheet delivery, grant change and expiry, collection/search/import/reload, all six smoke workflows, separate Agent/Infra readback, historical coverage and reset, and exact 486 synthetic activities. The original public verifier had 50 checks; the additional one is the new read-only scoped operation.
 
[Real-data manifest, record kinds and report](../data/record-kinds.md) transparently classify approved local synthetic bibliography and private history; the checker reports PASS on this explicitly scoped synthetic data, not proof of real public coverage. Title/author/year are fictional; no real publications, DOI, publication/attachment metadata or private history collected. A public bibliography sample is separate potential work subject to a new scope review.
