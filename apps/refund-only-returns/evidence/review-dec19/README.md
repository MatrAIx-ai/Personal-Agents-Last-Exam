# Refund-only Returns: order aliases and preview capacity

[Review](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/7#issuecomment-7848343369), reviewed package based on commit `0c5e35f`.

- After resolving a public order number, the order view replaces it with the canonical order ID without adding a browser history entry. Request and preview links use that ID. A direct numeric request link is accepted only if the request's own order has that number; a mismatched order still rejects.
- At the 256-record limit, opening a preview reclaims the oldest unsubmitted, discarded preview. Submitted refund history and any current preview are retained. The new request gets a fresh ID, so an old link cannot open an unrelated request. When all retained records are non-discarded, the write still fails atomically with a shopper-facing instruction to contact the store.

## Reproduction

Run these commands from the App directory. Set `PALE_RUNTIME_ROOT` to the checkout's `runtime` directory (tested with upstream `2fab224d`), `PLAYWRIGHT_MODULE` to the installed Playwright module, and `CHROMIUM_PATH` to the Chromium executable.

```sh
node --test tests/business.test.cjs
node tests/core.cjs
node tests/web-http.cjs
PALE_BROWSER_WIDTH=1280 node tests/browser-navigation.cjs
PALE_BROWSER_WIDTH=390 node tests/browser-navigation.cjs
node "$PALE_RUNTIME_ROOT/cli.cjs" verify --app .
```

The business regression runs 300 same-clock discarded cycles, reopens the same order, and confirms a different order. A submitted-only full history rejects a new preview without mutation. The independent Core regression loads 256 records, commits a new preview with an attempt ordinal above 256, preserves submitted history and refuses the retired ID. Chromium opens numeric links to both existing preview and refund status, starts a fresh preview from a numeric deep link, checks the canonical URL and browser history, and rejects mismatched order/request pairs.
