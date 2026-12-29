# Termwatch implementation review

[Review on #790](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/790#issuecomment-8148278072) · [Code changes](https://github.com/infinityscroll/Personal-Agents-Last-Exam/compare/0f736855aa19976964d9943fbf70c74a7f720ea8...47d32d3543882782ec3a40f8207ad52361f78c9e) · [Regression test](../../tests/navigation.cjs) · [Results](navigation.json) · [Full run](../README.md)

All five issues reproduced on `0f73685` in Chromium. The [second review](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/790#issuecomment-8176543400) confirmed the five fixes. The checks below passed again on `5e22e83` on 29 December 2026 after the [paging and table changes](../paging/README.md), using PALE Web Host 1.6.0 at `43bb3f3`. Each run starts with the evaluation seed and a fresh sandbox for the fictional volunteer `atelier`. Screenshots come from Chromium 141.0.7390.37 on macOS, with UTC dates in the app and Asia/Kolkata in the browser.

| Check | Observed on the revised app | 1280 × 900 | 390 × 844 |
| --- | --- | --- | --- |
| Recent changes | Select 50 rows, scroll to 1,500 px and open a diff. The diff starts at zero. Back, Forward and Back return to the original row at 1,500 px. | [List](shots/1280-back.jpg) | [List](shots/390-back.jpg) |
| Places | Watch Venice. The confirmation and star stay in view. A separate Agent reads a permanent watch. | [809 px](shots/1280-places.jpg) | [1,330 px](shots/390-places.jpg) |
| Watchlist | Put the Venice button 24 px from the top. Change the watch to one week. The message appears at the bottom and the independent read gives 7 January 2027 at 23:59:59 UTC. | [566 px](shots/1280-watchlist.jpg) | [731 px](shots/390-watchlist.jpg) |
| Undo | Enter a reason on revision `2567952526`. Visit Original change, then go Back. Repeat with Watchlist. The text returns both times. Another revision starts empty. Cancel and run reset clear the draft. No change to the data or revision number. | [Draft](shots/1280-draft.jpg) | [Draft](shots/390-draft.jpg) |
| Language names | Disable `Intl.DisplayNames`. All 122 options have names, including the six examples in the review. The Navajo filter finds three rows. Current terms for Q3624 also shows Navajo (nv). | [Filter](shots/1280-language.jpg) | [Rows](shots/390-language.jpg) |
| Dates | Apply `12025-01-01`. Both fields stay editable, the Paris filter remains selected and the error is visible. Correcting both dates to 11 November 2026 gives one Paris edit. | [Error](shots/1280-date.jpg) | [Error](shots/390-date.jpg) |
| Connection | Drop the initial session request, then a later read of Places. In each case Try again restores the requested page. The access link is already out of the address bar. | [Retry](shots/1280-offline.jpg) | [Retry](shots/390-offline.jpg) |

The original scroll checks all returned to zero. In a matching replay with the Venice button **97 px** from the top, Watchlist retained 493 px at desktop width and 658 px at phone width. The automated test above places the button closer to the top to check that the message never covers it. The original language filter had 52 bare codes. The other failures were a blank reason, a missing date form and a raw network error.

## Reproduce

From the repository root after [installing Playwright](../README.md#reproduce), run the checks below. The optional Chrome run uses an installed copy of Google Chrome. A temporary directory keeps screenshots outside the checkout.

```sh
out=$(mktemp -d)
testfile=apps/termwatch/tests/navigation.cjs
SHOTS="$out/shots" node "$testfile" > "$out/chromium.json"
BROWSER=firefox node "$testfile" > "$out/firefox.json"
BROWSER=webkit node "$testfile" > "$out/webkit.json"
BROWSER=chrome node "$testfile" > "$out/chrome.json"
```

The [12 replays](navigation.json) cover two widths per configuration. On macOS arm64, Node 22.14.0 ran Chrome 159, Chromium 141, Firefox 142 and WebKit 26. Chromium also ran on macOS with Node 18.20.8 and offline Debian arm64 with Node 22.24.0. The two dropped requests per replay were intentional. The [original 40-step workflows](../README.md#ordered-browser-run) separately exercise lost write replies and the restricted account.

## Source checks

The [local check](../data/cache-check.json) compared all 360 edits with saved public parent comparisons, including both values, the term key and the revision IDs. For the 29 December 2026 [Wikidata sample](wikidata.json), the 24 English place names matched and seven public comparisons matched the stored response hashes. The sample covers [Paris](https://www.wikidata.org/wiki/Special:Diff/2567952526) and [arz](https://www.wikidata.org/wiki/Special:Diff/2398034806), [ary](https://www.wikidata.org/wiki/Special:Diff/2299349065), [lad](https://www.wikidata.org/wiki/Special:Diff/2318671721), [mul](https://www.wikidata.org/wiki/Special:Diff/2519810438), [nv](https://www.wikidata.org/wiki/Special:Diff/2575262991) and [wls](https://www.wikidata.org/wiki/Special:Diff/2582637139). See the [comparison request and exclusions](../data/record-kinds.md#sampling-and-verification). The [language table](../../gui/README.md) uses the English term names retrieved on 28 December 2026 for the two seeds. The app uses no live service.
