# Community Lending Library implementation validation

[Re-review of c5b9551](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/50#pullrequestreview-6122131375). The approved proposal and PALE runtime source are unchanged by this app patch. Main verified at `b4c340d3981a0d0cf21ed8fef99ab320f659c07c` (Runtime 1.6.0 / Core API 1.2.0). See [ordered browser evidence](evidence/README.md), [data generation and recount](data/README.md), and the [revision manifest](evidence/revision.json).

From the App directory, set an absolute path to an official runtime checkout:

```sh
export PALE_RUNTIME_ROOT=/absolute/path/to/runtime
npm test
node examples/run.cjs
node data/generate.cjs --check
node data/provenance.cjs --check
node tests/photos.cjs
node data/coverage.cjs
node tests/core.cjs
node tests/history-core.cjs
node tests/history-coverage.cjs
node tests/host.cjs
node "$PALE_RUNTIME_ROOT/cli.cjs" verify --app "$PWD" --output /tmp/lending-verify.json
PALE_LENDING_SCREEN_DIR=/tmp/lending-screens npm run test:browser
```

Chromium executes actual click interactions through the shared Web Host. Use Playwright via `PALE_PLAYWRIGHT_MODULE` or normal module resolution and optionally point `CHROMIUM_PATH` to a sandbox-capable Chromium binary; the tests enable its sandbox. The browser receives business messages only through the shared Agent MCP. A separate Infra connection verifies mutations, stale or rejected no-ops, cutoff handling and store isolation; a second Agent connection verifies visible records. The browser script saves PNGs and emits exact per-frame timestamps/revisions and visible outcomes. None of the tests accesses or changes actual myTurn accounts or library records.

The BorrowLoop smoke case grants training through Infra, places a specific hold
in the browser, reports maintenance, and checks after reload that the GUI and
Agent MCP still show the same open hold flagged for reconciliation. The Core
suite also covers training revocation between request and desk acceptance,
unchanged loan custody, version checks, duplicate delivery, and reset.

Dates are explicitly in the fictional library's locale, Shanghai time (Asia/Shanghai, UTC+8), displayed as day month year. Member names, local shelf labels and historical activity are simulated. Catalog records use item-specific source information and 44 unique licensed photos. Their per-file credits and licenses are in [the local photo index](gui/photos/credits.html); MIT applies only to original code and data, not third-party photos. Public myTurn comparisons are evidence-only.

Human independent dataset and final acceptance are not implied by the author's provenance check or these tests.

Historical evaluation: [interval and cutoff evidence](evidence/as-of-coverage.jsonl) contains real Core loads and independent Agent readbacks. See [coverage report](data/coverage-v1.json) for interval-union assertions, source counts and hash. The approved lending rules, smoke inputs and upstream runtime are unchanged.
