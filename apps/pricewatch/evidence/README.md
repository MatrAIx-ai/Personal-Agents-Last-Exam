# PriceWatch review evidence

[December 15 review](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/221#issuecomment-7726923902) · [December 14 review](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/221#issuecomment-7690565500) · [December 12 review](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/221#issuecomment-7647572531) · [Start the App](../README.md) · [Reproduce the tests](../VALIDATION.md) · [Browser report and trace excerpts](browser/report.json)

PriceWatch 1.1.0 adds a web interface on the same four MCP tools, historical observations and locally licensed product photos. The [original proposal](../../../proposals/environment/pricewatch.md) and the watch identity rules remain unchanged.

## Confirmation and navigation

I reproduced the [December 28 issues](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/221#issuecomment-8143154214) on [51e0d29](https://github.com/WdouNU/Personal-Agents-Last-Exam/commit/51e0d29538c490b40fc97646e2b49adb1b8c5d7c). The [driver](../tests/browser.cjs) repeats them in the writable sandbox with fresh seed data. The [receipts](browser/report.json) include match counts, scroll positions and the saved amount.

1. **Confirm once.** Open `#/watch/pw-watch-6`. Scroll 44 px at 1280 × 900 or 14 px at 390 × 844. Press near the left edge of Pause alert, then press the same point on the new page. Repeat for Resume alert. The old controls overlapped at that point. The [new confirmation](browser/23-repeat.png) places the final action on the right and ignores a repeated pointer press within 24 pixels of the opening point for 1.4 seconds. After 60, 180, 350 and 600 ms, all 16 repeats left the watch, history and matches unchanged. An intentional mouse click on desktop or Enter on mobile still commits once.
2. **Return to a draft.** Enter 3.21, deselect Auchan, open My alerts and press Back. Both create and edit restore the fields after Back and Reload. The [edit example](browser/24-draft-back.png) restores Nutella 400 g in both the selector and the heading after switching away from Bonne Maman 360 g. Cancel clears the draft. A second client editing the watch while the user is away triggers conflict review. A new epoch discards the draft.
3. **Return to a list.** Browse retained the measured scroll offsets of 348 px on desktop and 724 px on mobile. For Nutella, press Show more prices twice and open offer 18. Back, Reload and Refresh restore [24 rows and that offer](browser/26-restored.png) at the same scroll position. The screenshot shows the whole document. Changing a filter starts a fresh page, and Back restores the previous view. The page uses the offer ID to match open rows after a fresh read.
4. **Input and recovery.** Search for [29 uninterrupted letters](browser/25-wrap.png) at mobile width or 70 at desktop width. The heading wraps without horizontal scroll. Submit `.5` with Enter and interrupt the outgoing write. The [expected network error](browser/27-offline.png) leaves the draft, keyboard focus and business data intact. Enter retries and creates [one €0.50 alert](browser/28-retry.png). The driver expects exactly one interrupted write and checks the error code. Out-of-range, over-precision and exponent inputs still fail.

## Alert drafts, price order and expanded rows

The [December 27 review](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/221#issuecomment-8117971874) used the default seed. I reproduced the three failures on [e2a8392](https://github.com/WdouNU/Personal-Agents-Last-Exam/commit/e2a83920784532ca9610577207e19b0a83ae305a). The [browser driver](../tests/browser.cjs) checks the repaired interactions on the real Host with separate Agent and Infra clients.

1. **Preserve the draft.** Previously a clock advance blocked a save and Refresh restored €4.05 and all three shops. Enter [€3.33 without Auchan](browser/19-draft.png) for Nutella. Publish a Bonne Maman quote before submitting. One click now saves [exactly one alert with two shops](browser/20-saved.png). Editing another watch or advancing the clock during pause and resume also works. The page retries only once after a consistent read confirms the same epoch and unchanged watch identity, criteria revision, state and activation count.
2. **Protect an actual conflict.** A second client writes €4.90 while the form contains €4.75. [Both amounts remain visible](browser/15-stale.png) through Refresh. Only an explicit choice loads the [saved version](browser/16-external-edit.png). A pause followed by a resume also blocks a stale write. Keeping a compatible draft preserves the pack, shops and amount and still requires Save. An old form cannot write across reset.
3. **Compare displayed amounts.** Advance the clock to 13:00 UTC on 20 December 2026. Choose Lowest price. The [current €4.87](browser/21-mixed.png) comes first, followed by €3.89, €3.89, €4.05 and €4.07. On [16 January 2027](browser/22-expired.png) all five last-seen prices run from €3.89 to €4.87. Previously the last-seen group retained catalogue order.
4. **Keep the reader's place.** Open Nutella, expand the seventh Details row and press Enter on Show more prices. [The expanded row](browser/03d-more.png) keeps its DOM identity and vertical position. The button retains keyboard focus while available. When the final rows replace the need for the button, the first new summary receives focus.

## Last reported card

The [December 24 review](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/221#issuecomment-8032744043) found that the summary under the graph named the shop but omitted its logo. Open Nutella → Price history → All. The **Last reported** card now shows the same local logo as the price row, with the shop and town still visible. Selecting [an older observation](browser/04-history.png) changes its details below the cards. The summary continues to show the latest report from Carrefour in Nancy.

On a phone, [choose Auchan](browser/03c-history-mobile.png) to see its logo and Nancy under the latest Auchan price. Select **3 months** to see the empty period and verify that the old card disappears. [Reload a one-year Carrefour view](browser/04a-history-filter.png) to check that the logo follows the restored filter.

The browser report records the latest shop and the three individual shop filters for all five products at 1280 and 390 px under `last reported logo`. An additional viewport check repeated these 20 cases at 320, 360, 390, 680, 681, 705, 900 and 1280 px. At `bed28e9` none of the 160 cards had a logo. All 160 now show the matching local image below the price, with no horizontal overflow. The PNGs and [credits](../PHOTO-CREDITS.md#shop-logos) are unchanged.

## Shop logos

The [December 22 review](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/221#issuecomment-7940688099) requested a local shop logo at the start of each price row. Open Nutella and select Prices to see all three shops on [desktop](browser/03-prices.png) or [mobile](browser/03-mobile-shops.png). The shop name remains available to screen readers on narrow screens. Filter to Carrefour and eligible offers, then reload the [filtered list](browser/03b-filtered.png). The €4.05 row retains its Carrefour logo.

At `20c8dbf`, none of the 228 rows showed a shop image. A separate viewport check now finds all 228 with a logo at each of 320, 360, 390, 680, 681, 705, 900 and 1280 CSS pixels, with no horizontal overflow. The [browser driver](../tests/browser.cjs) expands every page for all five products. The two `shop logos` receipts in the [report](browser/report.json) show 53 Carrefour, 139 E.Leclerc and 36 Auchan rows at both 1280 and 390 px. It compares the displayed name, first image, decoded size, fit and per-product shop counts with the source records.

[Shop credits](../PHOTO-CREDITS.md#shop-logos) include the originals, rights information, export steps and both sets of hashes. The Carrefour graphic uses just the green Carrefour lettering from the company's combined Carrefour Mobile logo. The three PNGs are static GUI assets. The five product photos, price data and MCP tools are unchanged.

## Match expiry

The [December 20 review](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/221#issuecomment-7883449036) found that the next write could move an expiry date by up to 19 days. The [browser test](../tests/browser.cjs) reproduces the following steps with the Web Host, a separate agent client and the Infra clock.

1. Open the [Creamy Peanut Butter alert](browser/18e-seeded-expiry.png). The €3.89 match expired on 17 May 2025. Its next market update was on 5 June. The €3.66 Bonne Maman match expired on 17 October 2026. [All seven stored expiry dates](../tests/observations.test.cjs) now agree with the original offer windows. Replaying the seed changed seven candidate status times and seven corresponding transition times. The prices, watch rules and event receipts are unchanged.
2. Create an active Bonne Maman 360 g alert for Carrefour only with a €4.90 ceiling. The €4.87 match ends on 12 January 2027 at 13:00 Paris time. Advance to that instant and then to 20 January with `env.advance_time`. Reopen the [alert on mobile](browser/18f-clock-expiry.png). The expired match is absent from Current matches. Activity shows its end once. The saved data and transitions are still unchanged.
3. Create another alert on 20 January. Reopen the [original alert](browser/18g-stored-expiry.png). Its Activity stays identical. Look up `late expiry read-back` in the [browser report](browser/report.json). The single persisted expiry and `status_at` both equal `valid_until` on 12 January. The read time and the other alert's creation date remain 20 January.

## Archive labels and alert edits

The [December 18 review](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/221#issuecomment-7848442892) identified two ways the browser could misrepresent an alert.

- **Price history.** On the Creamy Peanut Butter page, open all prices and inspect the €3.50 E.Leclerc observation on 24 February 2026. The price row and [selected chart point](browser/18a-archive.png) explain that the observation was never checked for an alert. The same holds for Bonne Maman at €3.67 on 14 February. The [tests](../tests/observations.test.cjs) identify all 19 such prices that met active targets (13 and 6). `history_only` distinguishes 196 archived observations from 32 published offers, even after expiry. The original prices, eligibility and match history are unchanged.
- **Saved criteria.** Create two alerts over MCP for Nutella 400 g at Carrefour, one for two jars at €9.00 and one for a single jar at USD 5.00. Open [My alerts](browser/18b-watch-list.png), choose Edit and save each unchanged. The [USD form](browser/18c-dollar-edit.png) retains its currency and the [two-jar detail](browser/18d-two-jars.png) retains its total. On the earlier version both saves changed the rule and produced a single-jar match. The new [report](browser/report.json) records unchanged revision 1, one activity entry and zero matches for each. The driver compares full watch, activity and candidate records through a separate MCP connection.
- **Controls.** The same round trip covers JPY and KWD. Changing KWD 1.250 to 1.257 changes only the ceiling. An independent €8.50 quote for two jars then matches the two-jar watch. All these additions use the disposable test account and are cleared by reset.

## New tabs and the PriceWatch icon

The [first icon review](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/221#issuecomment-7760106751) reported a 404. The [follow-up](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/221#issuecomment-7800288829) confirmed that the request succeeded but found part of the letter P in the bottom right of the icon. The [32 × 32 favicon](../gui/favicon.ico) now comes from the arrow span rendered alone on a transparent page, with no text beside it. [Inspect the decoded icon at 12×](favicon-12x.png).

Open a fresh access link at 1280 px and then `/#/history/3017620422003?shop=carrefour&range=12` in a second tab at 390 px. Chrome returned HTTP 200 and `image/x-icon` in both tabs without a console error. Playwright filters intercepted favicon requests, so the [driver](../tests/browser.cjs) also requests the declared URL directly and decodes the bytes in the sandbox, the separate history tab and the read-only scenario.

The [report](browser/report.json) records the SHA-256 of the served bytes and the pixel counts under `icons`. Each pixel square wholly outside the circle must be transparent. Squares that cross the edge can contain antialiasing. Of 168 exterior pixels, 31 had nonzero alpha on `9428482`. The retest found zero in all three tabs and verified that the white arrow remains visible.

## December 15 follow-up

The [browser run](browser/report.json) records all 251 checks, 45 captures and independent read-backs. The [driver](../tests/browser.cjs) compares list contents as well as the controls. The [catalogue test](../tests/observations.test.cjs) checks all 228 observations.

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
| 1. GUI and shared state | [Ordered workflow below](#browser-walkthrough), [browser test](../tests/browser.cjs), [manifest](../app.json) | 251 checks passed and 45 screenshots. Independent Agent read-back, an external edit and a trusted Infra price update all agreed with the browser. |
| 2. Layout | [PriceSpy comparison with URLs and capture dates](layout/README.md), [scores](layout/layout-compare.txt), [offline report](layout/report/index.html) | Browse 0.96, offers 0.79, history 0.91. All three measured, mean 0.89, above 0.50. Private alert reference screens need sign-in. See [access evidence](layout/sign-in.jpg). The local controls are exercised below. |
| 3. Majority real | [Extract and public source checks](../data/SOURCES.md), [counting rules](../fixtures/README.md), [source manifest](../contribution/dataset.json) | 236 of 382 default records have public sources. The 228 unmodified dated prices alone exceed half the seed. Private rules and operational records are counted as simulated. |
| 4. History and gaps | [Month × kind and source](data/monthly.csv), [counts, dates, gaps and hashes](data/coverage.json) | 24 of 24 months contain a tag and an account replay event. 105 dates with prices, 38 dates with scenario records, 116 distinct dates combined. 14 undated catalogue and eligibility rows are counted separately. |
| 5. Names and quotes | [Market records](../data/market.json), [real MCP read-back](../tests/market-integration.cjs) | Five exact branded packs, three retail chains, 54 store locations and a public price URL on each quote. Seller terms apply at collection. The historical discount condition comes from each label. |
| 6. Local product photos | [Five credits and licenses](../PHOTO-CREDITS.md), [asset catalogue](../contribution/assets.catalog.json), [packaged files](../assets/) | Five distinct Open Food Facts JPEGs with uploader, source URL, SHA-256, byte length and CC BY-SA 3.0 attribution. The comparison screenshots are review material only. |

## Browser walkthrough

The browser driver ran on December 28, 2026 in America/Chicago. It used Chrome 159.0.8154.113, Playwright 1.56.1, Node 22.16.0, public PALE Web Host 1.6.0 and Core API 1.2.0 at [the public base](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/commit/ee1be4bf7f991443a531f49180a6b27f900ba746). The submitted commit and final package digest are recorded on [PR #221](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/221) with this index. The exact `gui/` Git tree is `94698d991068cf825a8c869579d0c87f179d7ef3`. The controller SHA-256 is `4b619aec4a10fd387903f478d1ad789691230fb36012d6ea7ec9df119da83c7f`.

Start with the default seed in `browser-sandbox`, account `account-a` at 2026-12-12 12:00 UTC. Desktop is 1280 × 900, mobile 390 × 844. The read-only check uses a separate `browser-scenario` run. The [report](browser/report.json) includes both initial states, all routes, expectations, viewport sizes, screenshot hashes, tool results, revisions and access denials. Screenshots are full-document captures. The 1440 × 1000 layout captures are a separate measurement.

| Starting point and action | Expected outcome | Observed evidence in order |
| --- | --- | --- |
| Open the catalogue and search by brand | Only the requested jar remains | [Five products](browser/01-browse.png) → [Nutella 400 g](browser/02-search.png) |
| Compare the three shops on a phone | Each shop logo appears before the city, with the price and conditions alongside. | [Mobile prices](browser/03-mobile-shops.png) |
| Expand a price and inspect a second product's conditional prices | Item, shipping, tax, discount, validity and shop conditions are visible. Restricted offers do not qualify. | [Carrefour breakdown](browser/03-prices.png) → [Membership and multi-buy](browser/03a-conditional.png) → [Reopened filter](browser/03b-filtered.png) |
| Filter the chart on a phone | Last reported changes to the Auchan logo and store location. | [Mobile history](browser/03c-history-mobile.png) |
| Return to Nutella, change the chart range and select the first day | The day and branch change together. Expanded details survive resizing. | [Selected January observation](browser/04-history.png) → [One-year chart](browser/04a-history-filter.png) |
| Enter an invalid target, then €5.00 and save | Invalid entry creates nothing. A valid save opens one alert with the observed €4.05 match. | [Invalid](browser/05-invalid.png) → [Create form](browser/06-create.png) → [Saved details](browser/07-created.png) → [Back to the product](browser/07a-back.png) → [List](browser/08-watches.png) |
| Preview a different pack and cancel | No revision or product change | [454 g alternative](browser/09a-before-cancel.png) → [Original 400 g target](browser/09b-after-cancel.png) |
| Edit the ceiling to €4.50 and save | Same watch, updated target, earlier candidate withdrawn and history retained | [Edit](browser/09-edit.png) → [Re-evaluation](browser/10-edited.png) |
| Pause and then resume | No active matches after pause. One match after a new activation. | [Confirm pause](browser/11-pause.png) → [Paused](browser/12-paused.png) → [Confirm resume](browser/13-resume.png) → [Resumed](browser/14-resumed.png) |
| Change the ceiling to €4.90 with another MCP client and save the older form | Stale submission cannot overwrite the newer target | [Conflict](browser/15-stale.png) → [Load saved alert and reload](browser/16-external-edit.png) |
| Inject a test quote over Infra and refresh the alert | A second active match appears. The mobile view fits the screen. | [€3.13 and €4.05](browser/17-market-refresh.png) → [Mobile](browser/18-mobile.png) |
| Inspect a historical tag and save multi-jar and foreign currency alerts | The old tag is comparison only. The saved quantity, currency, candidates and activity survive an unchanged edit. | [Old price](browser/18a-archive.png) → [Mixed alerts](browser/18b-watch-list.png) → [USD](browser/18c-dollar-edit.png) → [Two jars](browser/18d-two-jars.png) |
| Inspect a seeded match, advance the clock, then write an unrelated alert | Each expiry uses the original window end and appears once. | [Seed](browser/18e-seeded-expiry.png) → [Clock only](browser/18f-clock-expiry.png) → [After the write](browser/18g-stored-expiry.png) |
| Reset, then open the product and try a write in the read-only profile | No write control or direct-link bypass. An independent request is also denied. | [Read-only product](browser/19-read-only.png) and HTTP 403 in the report |

### Shared state and scope

The separate stdio MCP reader observed `pw-watch-44` at host epoch 1, revisions 1–4 for create, edit, pause and resume. The associated active match counts were 1, 1, 0 and 1. The outside edit committed at revision 5. The stale form received `stale_version` and the target remained €4.90. The trusted `offer.quote_upsert` at revision 6 produced a second match. That €3.13 test event exists only in the disposable browser run and is excluded from the market data. Reset restored the initial account and time.

Open Prices covers January 6, 2025 through December 9, 2026 in this sample. There are gaps between store visits and per-product gaps. The matching windows are scenario assumptions. No interpolation, real-user history, future labels or live availability claims are included. The supplementary [env-real-data report](../data/projection/evidence/data/real-data-report.md) checks a masked projection of the 228 price records. Use [the full coverage report](data/coverage.json) for the real share of the complete seed.
