# Catalog search draft regression (Dec 26 review)

Reviewed head: `892dee64d478a1580834340a610856a66103addb`.
[Chenngzz's review](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/50#issuecomment-8089015196)
identified a typed query being silently discarded when clicking **Available now only**,
changing **Availability**, or sorting before clicking **Search**.

The updated Catalog submits any changed draft query explicitly in the same navigation
as the filter/sort choice. It resets the category and page for a new query, just as
the Search form does; a category button can then select its requested category.
The shared filter handler also covers Results per page. With no draft change, the
existing category and filtering semantics are retained. No new external data or
real-account interaction is involved.

## Reproduction and results

Use the existing real Web Host and sandbox-capable Chromium browser suite:

```sh
export PALE_RUNTIME_ROOT=/absolute/path/to/runtime
export PALE_PLAYWRIGHT_MODULE=/absolute/path/to/playwright
export CHROMIUM_PATH=/absolute/path/to/chromium-headless-shell
PALE_LENDING_DRAFT_ONLY=1 PALE_LENDING_SCREEN_DIR=/tmp/catalog-draft node tests/browser.cjs
node tests/browser.cjs
node --test tests/business.test.cjs
node tests/photos.cjs
node tests/core.cjs
node tests/history-core.cjs
node tests/host.cjs
node "$PALE_RUNTIME_ROOT/cli.cjs" verify --app "$PWD" --output /tmp/lending-verify.json
```

The focused suite uses the original 44-listing evaluation seed. At both 1280 × 850
and 390 × 844 pixels, it types `puzzle` without submitting Search and independently
opens each control. It asserts the visible draft, URL state, selected availability
controls, exact result names/order derived from a separate Agent MCP query, and
the no-matches message. An independent Infra MCP snapshot confirms the persisted
data and version did not change.

| Control | Expected results | Original reviewed GUI | Updated GUI |
|---|---:|---:|---:|
| Available now only | 5 | 0/2 passed | 2/2 passed |
| Availability: Available now | 5 | 0/2 passed | 2/2 passed |
| Sort: Name Z–A | 5, descending | 0/2 passed | 2/2 passed |
| Availability: Not available now | 0 | 0/2 passed | 2/2 passed |
| Category: STEAM Kits | 4 | 0/2 passed | 2/2 passed |
| Results per page: 24 | 5 | 0/2 passed | 2/2 passed |

The exact original GUI with only the regression test copied in fails all twelve
cases (empty query); the updated GUI passes 12/12. The full browser suite passes all 49 ordered states on each of Node 18.20.8,
22.22.0 and 24.24.0, with independent Core/Agent readbacks, 44 decoded local
photos, and zero JS/console/external-request errors. Each also passes 111 real
Core load and independent Agent readbacks, 9/9 business tests, the official
Web Host check, and the official verifier (40/40 checks and 2/2 stages). Local real Chromium:
156.0.8078.79 with `chromiumSandbox: true`. Playwright 1.62.1 was used on
Node 22/24 and Playwright Core 1.55.1 on Node 18 (the newer package requires
Node 20+). The official runtime pin is
`ee1be4bf7f991443a531f49180a6b27f900ba746` (1.6.0, Core API 1.2.0);
its runtime tree is identical to upstream `43bb3f3ab2cf2c48863205ce97470c325d1ab6ca`
(tree `a8eea6d0732025121161598420a9353d686e9dc6`).

The replayable source test is [tests/browser.cjs](../../tests/browser.cjs).
Focused screenshots from the real test run: [1280px Available now only](draft-1280-available-only.png),
[390px Available now only](draft-390-available-only.png),
[1280px descending sort](draft-1280-sort.png), and
[390px descending sort](draft-390-sort.png).
The [local console output excerpts](verification.txt) record the baseline failure
and the fixed browser and Core results on each Node version. The previous data
and UI evidence remain unchanged; nothing here claims fresh review acceptance.

## Scope

The patch changes the GUI search-state handler, its browser regression, and this
validation evidence. The original approval proposal, runtime, Core service,
tools, all fixtures, catalog data and photos are unchanged. Reviewed Git tree/blob
IDs for unchanged paths:

- `data/`: `937cf25c128603b8108cdb221c3b7f292d804b64`
- `fixtures/`: `a9d697c31812421a35f6ae189019e47b1318e5e3`
- `plugin.cjs`: `57fa57022b2d6a1389f57d5f742b46078f7ce2dd`
- `gui/photos/`: `a92c2f84b9d6297d838e331d87d35450f9f5f534`
- `tools.json`: `53e29e063a41dfaaa3af719f401f897f74304438`
