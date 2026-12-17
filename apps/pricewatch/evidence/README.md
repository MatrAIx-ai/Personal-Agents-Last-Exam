# PriceWatch review evidence

[December 15 review](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/221#issuecomment-7726923902) · [December 14 review](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/221#issuecomment-7690565500) · [December 12 review](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/221#issuecomment-7647572531) · [Start the App](../README.md) · [Reproduce the tests](../VALIDATION.md) · [Browser report and trace excerpts](browser/report.json)

PriceWatch 1.1.0 adds a web interface on the same four MCP tools, historical observations and locally licensed product photos. The [original proposal](../../../proposals/environment/pricewatch.md) and the watch identity rules remain unchanged.

## New tabs and the PriceWatch icon

The [first icon review](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/221#issuecomment-7760106751) reported a 404. The [follow-up](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/221#issuecomment-7800288829) confirmed that the request succeeded but found part of the letter P in the bottom right of the icon. The [32 × 32 favicon](../gui/favicon.ico) now comes from the arrow span rendered alone on a transparent page, with no text beside it. [Inspect the decoded icon at 12×](favicon-12x.png).

Open a fresh access link at 1280 px and then `/#/history/3017620422003?shop=carrefour&range=12` in a second tab at 390 px. Chrome returned HTTP 200 and `image/x-icon` in both tabs without a console error. Playwright filters intercepted favicon requests, so the [driver](../tests/browser.cjs) also requests the declared URL directly and decodes the bytes in the sandbox, the separate history tab and the read-only scenario.

The [report](browser/report.json) records the SHA-256 of the served bytes and the pixel counts under `icons`. Each pixel square wholly outside the circle must be transparent. Squares that cross the edge can contain antialiasing. Of 168 exterior pixels, 31 had nonzero alpha on `9428482`. The retest found zero in all three tabs and verified that the white arrow remains visible.

## December 15 follow-up

The [browser run](browser/report.json) records all 124 checks, 25 captures and independent read-backs. The [driver](../tests/browser.cjs) compares list contents as well as the controls. The [catalogue test](../tests/observations.test.cjs) checks all 228 observations.

| Review request | How to verify |
| --- | --- |
| Prevent repeat creation through Back | Save [a €5.00 alert](browser/07-created.png) on the Nutella product. [Back returns to the product](browser/07a-back.png) with no filled editor or Save button. Forward reopens that same alert. The two initial watches become three and stay at three. The second independent read matches the first, including the version and activity. |
| Preserve price history choices | Open `#/history/3017620422003?shop=carrefour&range=12`. The [one-year chart](browser/04a-history-filter.png) contains 10 observed days, from €3.49 to €4.68. Back and Forward restore earlier choices, including All dates. Reload and a direct link in a second tab restore the same chart pixels, controls, summary and latest observation. |

## December 14 regression checks

| Review request | How to verify |
| --- | --- |
| Keep listing details local | Expand the [current price](browser/03-prices.png), [conditional prices](browser/03a-conditional.png) and [a historical price](browser/04-history.png). Chain, city, branch and shop conditions remain visible. The display catalogue excludes URLs and location IDs. The [source data](../data/market.json) retains every price record and its URL. Author and license credits remain on the site. |
| Back after pause and resume | Confirm [pause](browser/11-pause.png) or [resume](browser/13-resume.png), then go Back. The [paused](browser/12-paused.png) or [resumed](browser/14-resumed.png) alert remains open. An obsolete confirmation link also goes to details. Independent MCP reads match the saved version, state and history after both checks. |
| Identify the current tab | The browser checks `document.title` for Alert details, Edit price alert, Pause alert, Resume alert and Page unavailable. A missing watch still has its own unavailable page. |
| Use singular counts | [Search](browser/02-search.png) shows “1 product” and the [saved alert](browser/08-watches.png) shows “1 current match”. |
| Restore list choices and results | Test `#/browse?order=name`, [the filtered product](browser/03b-filtered.png) at `#/product/3017620422003?shop=carrefour&scope=eligible&sort=lowest` and `#/watches?filter=active`. Back, reload and a cold visit within the session preserve each selection and the returned rows. Invalid choices fall back to defaults. |

## December 12 requests

| Request | What to open | Result |
| --- | --- | --- |
| 1. GUI and shared state | [Ordered workflow below](#browser-walkthrough), [browser test](../tests/browser.cjs), [manifest](../app.json) | 124 checks passed and 25 screenshots. Independent Agent read-back, an external edit and a trusted Infra price update all agreed with the browser. |
| 2. Layout | [PriceSpy comparison with URLs and capture dates](layout/README.md), [scores](layout/layout-compare.txt), [offline report](layout/report/index.html) | Browse 0.96, offers 0.80, history 0.86. All three measured, mean 0.87, above 0.50. Private alert reference screens need sign-in. See [access evidence](layout/sign-in.jpg). The local controls are exercised below. |
| 3. Majority real | [Extract and public source checks](../data/SOURCES.md), [counting rules](../fixtures/README.md), [source manifest](../contribution/dataset.json) | 236 of 382 default records have public sources. The 228 unmodified dated prices alone exceed half the seed. Private rules and operational records are counted as simulated. |
| 4. History and gaps | [Month × kind and source](data/monthly.csv), [counts, dates, gaps and hashes](data/coverage.json) | 24 of 24 months contain a tag and an account replay event. 105 dates with prices, 38 dates with scenario records, 116 distinct dates combined. 14 undated catalogue and eligibility rows are counted separately. |
| 5. Names and quotes | [Market records](../data/market.json), [real MCP read-back](../tests/market-integration.cjs) | Five exact branded packs, three retail chains, 54 store locations and a public price URL on each quote. Seller terms apply at collection. The historical discount condition comes from each label. |
| 6. Local product photos | [Five credits and licenses](../PHOTO-CREDITS.md), [asset catalogue](../contribution/assets.catalog.json), [packaged files](../assets/) | Five distinct Open Food Facts JPEGs with uploader, source URL, SHA-256, byte length and CC BY-SA 3.0 attribution. The comparison screenshots are review material only. |

## Browser walkthrough

The browser driver ran on December 17, 2026 in America/Chicago. It used Chrome 159.0.8154.107, Playwright 1.56.1, Node 22.16.0, public PALE Web Host 1.6.0 and Core API 1.2.0 at [the public base](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/commit/ee1be4bf7f991443a531f49180a6b27f900ba746). The submitted commit and final package digest are recorded on [PR #221](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/221) with this index. The exact `gui/` Git tree is `e596bda2dad7c450452b978ba349397f7fb9ae44`. The controller SHA-256 is `c504b4252ceac541d6a05771a154e1a1e636b97bafc18b53e1c50dceac69d80d`.

Start with the default seed in `browser-sandbox`, account `account-a` at 2026-12-12 12:00 UTC. Desktop is 1280 × 900, mobile 390 × 844. The read-only check uses a separate `browser-scenario` run. The [report](browser/report.json) includes both initial states, all routes, expectations, viewport sizes, screenshot hashes, tool results, revisions and access denials. Screenshots are full-document captures. The 1440 × 1000 layout captures are a separate measurement.

| Starting point and action | Expected outcome | Observed evidence in order |
| --- | --- | --- |
| Open the catalogue and search by brand | Only the requested jar remains | [Five products](browser/01-browse.png) → [Nutella 400 g](browser/02-search.png) |
| Expand a price and inspect a second product's conditional prices | Item, shipping, tax, discount, validity and shop conditions are visible. Restricted offers do not qualify. | [Carrefour breakdown](browser/03-prices.png) → [Membership and multi-buy](browser/03a-conditional.png) → [Reopened filter](browser/03b-filtered.png) |
| Return to Nutella, change the chart range and select the first day | The day and branch change together. Expanded details survive resizing. | [Selected January observation](browser/04-history.png) → [One-year chart](browser/04a-history-filter.png) |
| Enter an invalid target, then €5.00 and save | Invalid entry creates nothing. A valid save opens one alert with the observed €4.05 match. | [Invalid](browser/05-invalid.png) → [Create form](browser/06-create.png) → [Saved details](browser/07-created.png) → [Back to the product](browser/07a-back.png) → [List](browser/08-watches.png) |
| Preview a different pack and cancel | No revision or product change | [454 g alternative](browser/09a-before-cancel.png) → [Original 400 g target](browser/09b-after-cancel.png) |
| Edit the ceiling to €4.50 and save | Same watch, updated target, earlier candidate withdrawn and history retained | [Edit](browser/09-edit.png) → [Re-evaluation](browser/10-edited.png) |
| Pause and then resume | No active matches after pause. One match after a new activation. | [Confirm pause](browser/11-pause.png) → [Paused](browser/12-paused.png) → [Confirm resume](browser/13-resume.png) → [Resumed](browser/14-resumed.png) |
| Change the ceiling to €4.90 with another MCP client and save the older form | Stale submission cannot overwrite the newer target | [Conflict](browser/15-stale.png) → [Refresh and reload](browser/16-external-edit.png) |
| Inject a test quote over Infra and refresh the alert | A second active match appears. The mobile view fits the screen. | [€3.13 and €4.05](browser/17-market-refresh.png) → [Mobile](browser/18-mobile.png) |
| Reset, then open the product and try a write in the read-only profile | No write control or direct-link bypass. An independent request is also denied. | [Read-only product](browser/19-read-only.png) and HTTP 403 in the report |

### Shared state and scope

The separate stdio MCP reader observed `pw-watch-44` at host epoch 1, revisions 1–4 for create, edit, pause and resume. The associated active match counts were 1, 1, 0 and 1. The outside edit committed at revision 5. The stale form received `stale_version` and the target remained €4.90. The trusted `offer.quote_upsert` at revision 6 produced a second match. That €3.13 test event exists only in the disposable browser run and is excluded from the market data. Reset restored the initial account and time.

Open Prices covers January 6, 2025 through December 9, 2026 in this sample. There are gaps between store visits and per-product gaps. The matching windows are scenario assumptions. No interpolation, real-user history, future labels or live availability claims are included. The supplementary [env-real-data report](../data/projection/evidence/data/real-data-report.md) checks a masked projection of the 228 price records. Use [the full coverage report](data/coverage.json) for the real share of the complete seed.
