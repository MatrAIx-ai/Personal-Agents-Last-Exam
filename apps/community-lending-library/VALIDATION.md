# Community Lending Library implementation validation

[Dec 27 rapid repeat physical pointer regression and evidence](evidence/review-dec27-rapid/README.md).

[Dec 27 catalog navigation draft fix and regression evidence](evidence/review-dec27-catalog/README.md).

[Dec 26 catalog draft-search fix and regression evidence](evidence/review-dec26-catalog/README.md).

[Re-review of ae1d915](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/50#issuecomment-7693083527). The approved proposal and PALE runtime source are unchanged by this app patch. Main verified at `ee1be4bf7f991443a531f49180a6b27f900ba746` (Runtime 1.6.0 / Core API 1.2.0). See [ordered browser evidence](evidence/README.md), [data generation and recount](data/README.md), and the [revision manifest](evidence/revision.json).

From the App directory, set an absolute path to an official runtime checkout:

```sh
export PALE_RUNTIME_ROOT=/absolute/path/to/runtime
npm test
node examples/run.cjs
node data/generate.cjs --check
node data/provenance.cjs --check
node tests/photos.cjs
node data/coverage.cjs | diff - data/coverage-v1.json
node tests/core.cjs
node tests/history-core.cjs
node tests/history-coverage.cjs
node tests/host.cjs
node "$PALE_RUNTIME_ROOT/cli.cjs" verify --app "$PWD" --output /tmp/lending-verify.json
PALE_LENDING_SCREEN_DIR=/tmp/lending-screens npm run test:browser
# Set PALE_LAYOUT_DIR and PALE_PLAYWRIGHT_MODULE as in evidence/layout/README.md.
PALE_LENDING_LAYOUT_DIR=/tmp/lending-detail node evidence/layout/reproduce/capture-candidate.cjs
PALE_LENDING_LAYOUT_DIR=/tmp/lending-nav node evidence/layout/reproduce/check-navigation.cjs
```

Chromium executes actual click interactions through the shared Web Host. Use Playwright via `PALE_PLAYWRIGHT_MODULE` or normal module resolution and optionally point `CHROMIUM_PATH` to a sandbox-capable Chromium binary; the tests enable its sandbox. The browser receives business messages only through the shared Agent MCP. A separate Infra connection verifies mutations, stale or rejected no-ops, cutoff handling and store isolation; a second Agent connection verifies visible records. The browser script saves PNGs and emits exact per-frame timestamps/revisions and visible outcomes. None of the tests accesses or changes actual myTurn accounts or library records.

Dates are explicitly in the fictional library's locale, Shanghai time (Asia/Shanghai, UTC+8), displayed as day month year. Member names, local shelf labels and historical activity are simulated. The 44 item summaries render from Core alongside locally packaged photos. [Credits](gui/credits.html) are reproduced from [the photo manifest](gui/photos/credits.json) with `node data/render-credits.cjs`. The Web Host test verifies the favicon and 44 HTTP 200 photos with SHA-256 checks. The independent [detail-page check](evidence/layout/reproduce/capture-candidate.cjs) opens all 44 items, computes each availability count from the individual Core copies and checks the full sentence shown below the calendar. It also checks that each photo decodes locally, no empty attributes are shown, and navigation leaves Core state unchanged. [Layout comparison and reproduction](evidence/layout/README.md).

Historical evaluation: [interval and cutoff evidence](evidence/as-of-coverage.jsonl) contains real Core loads and independent Agent readbacks. See [coverage report](data/coverage-v1.json) for interval-union assertions, source counts and hash. The approved lending rules, circulation fields, smoke state and upstream runtime are unchanged; the three replacement listings are documented in the catalog facts.
