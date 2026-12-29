# Preserve repeated loans and load lists in one read

[Reviewer follow-up](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/50#issuecomment-7829510123) · tested parent `660e2802a61a68e3262beeff0926598041947240`.

1. Two checkout and return cycles for Handheld Microscope Copy 2 now both commit at an identical clock, preserving both history rows and freeing the copy. Holds, queues, and desk attempts retain their own uniqueness guards.
2. Holds, Loans, and Activity render names and copy labels from one list call rather than 44 catalog detail calls.

Official verifier: 40/40. The business, separate Core, and real Chromium tests passed. Public runtime `2fab224d1a6fe66cf64ad4e5c1882ff47be5335a`; Node 24.24.0, sandboxed Chromium 156.0.8078.79.

From the App directory, set absolute runtime, Chromium and Playwright paths:

```sh
export PALE_RUNTIME_ROOT=/path/to/upstream/runtime
export CHROMIUM_PATH=/path/to/chromium-headless-shell
export PLAYWRIGHT_MODULE=/path/to/node_modules/playwright
export PALE_PLAYWRIGHT_MODULE="$PLAYWRIGHT_MODULE"
node "$PALE_RUNTIME_ROOT/cli.cjs" verify --app "$PWD"
node --test tests/business.test.cjs
node tests/core.cjs
node tests/browser.cjs
```

Observed first-open timings with one list call and zero item calls:

```text
Cold view Holds and queue: 900 ms, community-lending-library.list_holds
Cold view Current loans: 266 ms, community-lending-library.list_loans
Cold view Activity and receipts: 309 ms, community-lending-library.list_activity
```
