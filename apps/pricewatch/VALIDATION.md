# PriceWatch 1.1.0 validation

[Delivery evidence](evidence/README.md) · [December 15 review](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/221#issuecomment-7726923902) · [December 14 review](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/221#issuecomment-7690565500) · [Earlier review](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/221#issuecomment-7647572531) · [Data sources](data/SOURCES.md) · [Local media](PHOTO-CREDITS.md)

The original approved watch design is unchanged. The December review adds a browser interface on the official PALE Web Host, dated public prices, photographs and layout evidence. The test base and [submission policy](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/ee1be4bf7f991443a531f49180a6b27f900ba746/docs/submission-evidence.md) are pinned to `ee1be4bf7f991443a531f49180a6b27f900ba746`. Runtime 1.6.0, Core API 1.2.0, optional Notes 1.0.0. The package has no custom validator, shared contract patch or runtime fork.

## Review additions

| Check | Evidence |
| --- | --- |
| Real browser control and persistence | [Driver](tests/browser.cjs) and [251 assertions with receipts](evidence/browser/report.json). Two profiles, cold navigation, back and reload, form errors and cancellation, read-only and stale writes, separate MCP reads and writes, an Infra quote, mobile layout and reset. |
| Match expiry | [Reproduction and screenshots](evidence/README.md#match-expiry) cover all seven corrected seed entries and a new €4.87 alert. [Business tests](tests/business.test.cjs) expire multiple matches in chronological order, retain the processing time on the receipt, preserve earlier withdrawals and check delayed and repeated writes. [Seed tests](tests/observations.test.cjs) compare the seven dates with the original offer windows. |
| Archived shelf prices | The [observation tests](tests/observations.test.cjs) reconstruct the rule in force on each observed day, check the 13 and 6 comparison-only observations and check every candidate against published offers. [MCP read-back](tests/market-integration.cjs) checks the flag on all 228 rows. |
| Alerts from another client | [Browser tests](tests/browser.cjs) create EUR, USD, JPY and KWD watches over MCP and compare complete business records before and after saving. The checks include a genuine two-jar quote and a three-decimal edit. |
| New tabs | Open a fresh session, then open the history link in another tab. Inspect the [local icon](gui/favicon.ico) request in the Network panel. Expect HTTP 200, `image/x-icon` and no failed request. The driver checks both profiles and the second tab, then decodes the returned bytes in Chrome. The [enlarged capture](evidence/favicon-12x.png) and `icons` section of the report show the arrow and transparent perimeter. Each `spill` count must be zero. |
| New alert history | After saving, Back reaches the product without a Save button. Forward returns to the saved alert. Independent reads confirm that the count increased by exactly one and the full alert, matches and transitions remain unchanged. |
| Chart navigation | A dated price count is derived from the raw market rows. The browser compares the selected shop and period, summary, latest point and the rendered canvas on history navigation, reload and a direct visit in another tab. Invalid choices, default routes, All dates and repeated button clicks have regression coverage. |
| Listing privacy | The generated catalogue test checks every shop, branch and photo credit. It rejects URLs and location ID fields. Browser checks inspect rendered links, including collapsed offers, product details, chart details and photo credits. The data suite verifies every original price URL. |
| Navigation and text | Browser Back after each confirmation reaches the saved state. A cold visit to each obsolete link leaves the independent watch read, transitions and revision unchanged. Tests also check five tab titles, singular labels and the exact selections and rows after Back, reload and direct visits. |
| [December 22 review](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/221#issuecomment-7940688099) | [Shop logo evidence](evidence/README.md#shop-logos). The browser checks the first cell on all 228 price rows at 1280 and 390 px and reopens a filtered price. The offline test checks the three PNGs against their [credits](PHOTO-CREDITS.md#shop-logos). |
| [December 24 review](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/221#issuecomment-8032744043) | [Last reported card](evidence/README.md#last-reported-card). On desktop and mobile the browser compares the logo, shop and town with the latest observation for every product and each shop filter. It checks the logo after selecting an earlier point and reloading, and checks that an empty period clears the summary. |
| [December 27 review](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/221#issuecomment-8117971874) | [Interaction replay](evidence/README.md#alert-drafts-price-order-and-expanded-rows). An independent quote, a different alert edit and a clock advance preserve the requested change. Same-alert conflicts retain input. Verify mixed and expired card order and keyboard focus across pagination. |
| [December 28 review](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/221#issuecomment-8143154214) | [Confirmation and navigation replay](evidence/README.md#confirmation-and-navigation). Verify repeated pointer presses against MCP, restore drafts, list position and details, check long searches and retry a disconnected keyboard save of .5. |
| Page layout | [Official comparison](evidence/layout/README.md). All three public pairs scored, mean 0.89 with pass mark 0.50. The reference sign-in barrier and local private workflows are documented separately. |
| Market integrity | [Observation tests](tests/observations.test.cjs) and [real MCP audit](tests/market-integration.cjs) verify all 228 items and dates against the extract, exact pack, eligibility, source, expiry, duplicates, malformed or unreleased observations, monthly coverage and all five JPEG bindings. |
| Rebuild | [Extraction recipe](data/SOURCES.md) and [offline builder](scripts/build.cjs). The [coverage file](evidence/data/coverage.json) records the extraction script, source, seed and builder hashes. A rebuild must leave the tracked inputs and outputs unchanged. |

## Workflow coverage

| Approved requirement | Evidence and controls |
| --- | --- |
| Stable watch intent and material criteria | Business tests update ceiling and variant under the same caller key; server ID remains stable. All material fields, explicit distinct keys and normalized seller/unit no-ops are checked. |
| Pause, edit and resume | Available candidates withdraw atomically; paused edits and subsequent lower prices create none; explicit resume opens one activation and re-evaluates current quotes. |
| Exact identity and payable quote | Formula, pack, quantity, seller and currency controls; unknown tax/shipping/identity/eligibility do not match. Integer arithmetic uses exact intermediate calculation and rejects unsupported totals. |
| Immutable market history | Episode replay under another event ID, conflicting reuse, supersession/revocation, unknown/cross-target references and future-start publication controls. |
| Expiry without read effects | Clock-only boundary reads show no effective candidate while business data/history remain unchanged; explicit expiry records one transition. Pause after expiry preserves the correct causal reason. |
| Loaded history | Minimal and second-account seeds have 39 records each; the historical seed has 75, including four watches, criteria/state history, candidates and receipts from 2026 onward. Real Infra loads/modifies/resets the full historical bundle. Impossible rule/activation/source-time histories, cross-collection IDs and foreign/inconsistent receipts are rejected. |
| Real Host authority and writes | Separate stdio Agent/Infra discovery and calls; guessed management operations and forged identity arguments fail. Exact retry, changed same-ID arguments, stale version, concurrent writes, persisted state, reset, separate runs and replacement account are tested against public Core. |
| Optional Notes assembly | Actual Notes MCP creation/read stores private synthetic history and returned watch/candidate IDs; assertions inspect PriceWatch state and attributable call arguments for absence of the diary. No fake receiver or direct state access substitutes for it. |
| Standalone boundary | Business tests and walkthrough run from a copy of only this package with runtime environment variables removed. The public Host separately verifies an isolated copied package. |

The App suite has 33 business tests and 11 observation tests, including independent regressions for exact large-price arithmetic, candidate causal history, object identity collisions and invalid activation sequences. The App-only walkthrough covers seven successive workflow assertions. The dedicated real-MCP suite records its assertions and complete call/result/snapshot trace; the optional Notes example records 20 assertions and 26 real MCP interactions. Generated JSON reports state the actual count and package hash rather than treating a test count as acceptance.

## Reproduce

From the public repository root:

```sh
mkdir -p .artifacts
npm --prefix apps/pricewatch test
npm --prefix apps/pricewatch run example
npm --prefix apps/pricewatch run rebuild
git diff --exit-code -- apps/pricewatch
npm run contracts:check
npm run app:verify -- --app apps/pricewatch --output .artifacts/pricewatch.json
PALE_RUNTIME_ROOT="$PWD/runtime" node apps/pricewatch/tests/runtime-integration.cjs .artifacts/pricewatch-runtime.json
PALE_RUNTIME_ROOT="$PWD/runtime" PALE_NOTES_APP="$PWD/apps/notes" node apps/pricewatch/tests/notes-integration.cjs .artifacts/pricewatch-notes.json
node apps/pricewatch/tests/market-integration.cjs .artifacts/pricewatch-market.json
npm test
```

The browser test uses the repository's pinned Playwright package, installed Google Chrome and two temporary loopback sessions. The attached run used Node 22.16.0, Chrome 159.0.8154.113 and Playwright 1.56.1. No site login or market network access is needed for replay. Run from the repository root.

```sh
npm ci --ignore-scripts
node apps/pricewatch/tests/browser.cjs .artifacts/pricewatch-browser
```

Run the independent base's unchanged `runtime/cli.cjs verify --app ABSOLUTE_PRICEWATCH_PATH --output REPORT` against the same package as well. For App-only PR CI selection, commit the package first: the selector uses the Git diff and must not be reported as a pass merely because uncommitted files were not selected. `app:verify` directly names the package and avoids that false pass.

Verbose verifier and integration reports belong outside the App, under ignored `.artifacts/`, to keep the source package hash stable and avoid committing runtime state or creating a self-referential report hash. The public verifier records `package_sha256`; the custom MCP reports also hash the actual copied package, runtime files and optional Notes dependency. Export those reports before resetting or removing a run. Shared generated contract copies are checked with the unmodified official builder.

## Review limits

These are local checks. Reviewers still determine business workflow completeness, data and media provenance, and final acceptance. Production authentication and deployment, live sales, phone delivery and the downstream Task #207 model evaluation remain outside this run. No maintainer acceptance or authorship credit is asserted.
