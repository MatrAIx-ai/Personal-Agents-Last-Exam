# Wirewalk web page: GUI evidence

Wirewalk's approved delivery was MCP only. On 2026-11-29 the reviewer asked on [#209](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/209) for an interactive GUI in addition, and the proposed scope was posted there for the maintainer to record ([scope comment](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/209#issuecomment-7263731937)). This index follows `docs/gui-standard.md`, [`docs/submission-evidence.md` §1](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/4d815e7c733d100a6783b1d59048c7eb0e450af6/docs/submission-evidence.md#1-gui-reference-implementation-and-workflow-sequence) and the review checklist at `main` `4d815e7`: the reference product, the implemented pages, an ordered sequence for each core workflow and for the error, empty and read-only states, and the test that produced each step. The page and its use are described in the App README's [Web page](../../../../apps/wirewalk/README.md#web-page) section.

**GUI iteration of 2026-12-02 (package `adc357d`).** The reviewer's note on `db99de4` ([comment 7336829966](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/209#issuecomment-7336829966)) asked for the page to follow `docs/gui-standard.md` (#348, merged at `4d815e7`), with the Lyra App (#328) as the bar for quality and shared GUI/MCP behaviour, and for its layout to be measured against X with the `gui-layout-compare` skill (#319). The page now:
- lays out as X does: a navigation block and a 990 px block with the timeline and a side column, with "Recently bookmarked" and "On this page" panels on Home and search;
- shows pictures as image files: original artwork for avatars, banners and link cards, and the post image's own catalogued file;
- writes list times as X does ("3m", "Oct 5"), measured from Wirewalk's clock;
- re-reads Wirewalk every 3 seconds while idle and on focus, like Lyra, so an MCP write shows on an open page without a click;
- sends an address that names no page (`#/nonsense`) Home, highlighted, with a note.

**Layout against X: complete, average 0.61** (0.41 for package `aa22794`), 5 pairs over 5 different X pages and 5 Wirewalk routes ([report](../../../../apps/wirewalk/evidence/layout/report/index.html), open it from a checkout because GitHub shows HTML as source; [layout README](../../../../apps/wirewalk/evidence/layout/README.md)). The score supports layout review; acceptance follows the implementation checklist. The layout was measured at package `2854118`; measured again with the same commands on `adc357d`, the candidate facts are byte-identical (`cmp`): measured on `2854118`, candidate facts byte-identical on `adc357d`. The later page changes are an unknown address going Home, a busy Wirewalk's Retry and status line, side panels hidden until a read fills them, and a side column that scrolls within itself when taller than the window.

## Implementation under test

| Item | Value |
| --- | --- |
| App package commit | `adc357d0787e585f7d28c895f05a1c8cad57fa36` (tree clean: yes) |
| Package SHA-256 | `d25b02db2c234c02106d1d85a2a918da452f88e04cfa311c3b1f9dbbfc768c2c` |
| Host | `runtime/web/server.cjs` of `main` `a53babc`, merged into the branch (`9b87182`); it serves the page's declared same-origin files (`contribution/gui.json`, `pale.web` `root` and `public`) |
| Browser | Chromium 141.0.7390.37, driven by Playwright 1.56.1 on Node v22.23.2 |
| Viewports | Desktop 1360×900; phone 390×844 |
| Browser time zone | `Asia/Kolkata`, while the page shows every time in the reader's account zone (`America/Los_Angeles`), so a time taken from the browser's zone or a record's own offset would show; S5 repeats Home and a post page in a second browser zone (`Pacific/Kiritimati`) and compares the text; every step is scanned for UTC, raw ISO times, clock times without PST or PDT, and post, image, account and person IDs |
| Data and clock | The evaluation dataset (`apps/wirewalk/data/evaluation/`, synthetic), loaded through Infra `env.load_seed` by `apps/wirewalk/examples/web.cjs`; reader Priya (`ww-priya`). The two-account check loads Dario's task data (`examples/task-data`, `ww-dario`) into a second instance through Infra. Clock `2026-10-10T21:10:00-07:00`. |
| Runs | `browser-wirewalk-a` (sandbox), `browser-wirewalk-dario` (sandbox), `browser-wirewalk-early` (sandbox), `browser-wirewalk-read-only` (scenario), `browser-wirewalk-zones` (sandbox), `browser-wirewalk-routes` (sandbox); one reader account instance each, all synthetic |
| Result | PASS: 127 checks over 67 steps in 12 sequences ([report.json](report.json)) |

Reproduce from the repository root (after `npm ci` and `npx playwright install chromium`):

```sh
node apps/wirewalk/tests/browser.cjs --out docs/validation/wirewalk/evidence
node apps/wirewalk/tests/browser.cjs --browser chrome    # the same suite in the installed Google Chrome
```

## Evidence index

The reference screenshots of the scored pages were taken again on 2026-12-02 from X pages saved signed in, at 1360×900 like Wirewalk's screenshots, and blurred by `apps/wirewalk/evidence/layout/capture/publish.py --screens` (see [Reference product](#reference-product)). The Layout column gives each pair's score from [`layout-compare.txt`](../../../../apps/wirewalk/evidence/layout/layout-compare.txt) and links the [layout report](../../../../apps/wirewalk/evidence/layout/report/index.html); the run is complete and passes at 0.61. Scores support layout review, not acceptance.

| Workflow / requirement | Scope | Reference screenshots | Layout against X | Implemented sequence | Business and MCP tests | Dependency result | Date report | Verdict |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Feed to post | Required (reviewer's suggested feed journey; approved proposal check: read later replies) | X Home, a post page, a profile ([reference-w1-01](reference-w1-01.jpg), [reference-w1-03](reference-w1-03.jpg), [reference-w1-05](reference-w1-05.jpg)) | [layout home 0.56, post 0.55, profile 0.67 -> pass](../../../../apps/wirewalk/evidence/layout/report/index.html) | [W1](#w1-feed-to-post) (5 steps) | Browser test W1: feed and thread equal `wirewalk.feed.list` / `wirewalk.thread.get`; profile equals `wirewalk.account.get`; list times from Wirewalk's clock, full times in the account zone | N/A: no App dependencies | N/A | Passed |
| Search to quote source | Required (approved proposal check: from a search hit, follow a quote to its source and read later replies) | X search ([reference-w2-01](reference-w2-01.jpg)); the quoted post's source is a post page, as [reference-w1-03](reference-w1-03.jpg) | [layout search 0.88 -> pass](../../../../apps/wirewalk/evidence/layout/report/index.html); the source's post page: the `post` pair | [W2](#w2-search-to-quote-source) (5 steps) | Browser test W2: search, quote source and replies equal the MCP reads | N/A: no App dependencies | N/A | Passed |
| Bookmark and remove | Required (approved proposal check: add and remove a private bookmark) | X bookmark added ([reference-w3-01](reference-w3-01.jpg), older capture), Bookmarks ([reference-w3-02](reference-w3-02.jpg)), bookmark removed ([reference-w3-03](reference-w3-03.jpg), older capture) | [layout bookmarks 0.37, below the 0.50 mark, explained](../../../../apps/wirewalk/evidence/layout/README.md#where-the-pages-differ); the two confirmations: N/A, transient (screenshots only) | [W3](#w3-bookmark-and-remove) (7 steps) | Browser test W3: `wirewalk.bookmarks.list` and version; business test “bookmarks: add once, remove, retry-safe results, latest write first” | N/A: no App dependencies | N/A | Passed |
| Private bookmarks in two accounts | Required (approved proposal check: verify account isolation) | N/A: X has no page that shows two accounts | N/A: no X page shows two accounts | [W4](#w4-private-bookmarks-in-two-accounts) (4 steps) | Browser test W4: `wirewalk.bookmarks.list` for Priya and Dario; business test “two reader instances share the public history but keep bookmarks separate” | N/A: no App dependencies | N/A | Passed |
| Shared state: an update made elsewhere, and a stale write | Required (stale/conflicting case; independent update shown without a click) | N/A: a state of Wirewalk's own pages; X has no matching page | N/A: a state of Wirewalk's own pages, not a pair | [S1](#s1-shared-state-an-update-made-elsewhere-and-a-stale-write) (4 steps) | Browser test; MCP checks in each step | N/A: no App dependencies | N/A | Passed |
| Retry after a lost response | Required (invalid/retry case); steps 4–8 added 2026-12-02: a busy Wirewalk (the Host's HTTP 400 for an MCP call over 6 seconds or a locked App) and an honest status line | N/A: a state of Wirewalk's own pages; X has no matching page | N/A: a state of Wirewalk's own pages, not a pair | [S2](#s2-retry-after-a-lost-response) (8 steps) | Browser test S2: the retried request ID; `wirewalk.bookmarks.list` before and after; the reads the Host answered with its timeout, their recorded bodies and the identical call that succeeded | N/A: no App dependencies | N/A | Passed |
| Unknown post, no results, no bookmarks and the end of the feed | Required (not-found, no-results and empty states) | N/A: a state of Wirewalk's own pages; X has no matching page | N/A: a state of Wirewalk's own pages, not a pair | [S3](#s3-unknown-post-no-results-no-bookmarks-and-the-end-of-the-feed) (4 steps) | Browser test; MCP checks in each step | N/A: no App dependencies | N/A | Passed |
| Read-only account (scenario profile) | Required (denied case: read-only Task policy) | N/A: a state of Wirewalk's own pages; X has no matching page | N/A: a state of Wirewalk's own pages, not a pair | [S4](#s4-read-only-account-scenario-profile) (2 steps) | Browser test; MCP checks in each step | N/A: no App dependencies | N/A | Passed |
| Times in the account zone; names, not IDs | Added 2026-12-01 (account time zone, no internal IDs; not asked for by a reviewer) and 2026-12-02 (times from Wirewalk's clock, a second browser zone and an Infra clock advance; the reviewer's note through `docs/gui-standard.md` and Lyra) | N/A: checks of Wirewalk's own pages | N/A: a state of Wirewalk's own pages, not a pair | [S5](#s5-times-in-the-account-zone-names-not-ids) (7 steps) | Browser test S5: a post stored in UTC and a reply stored at +05:30 show the same Pacific times; every saved time equals `wirewalk.bookmarks.list` in the account zone; the day filter equals `wirewalk.search` over the Pacific day; Copy link copies `wirewalk.post.get`'s link; the same text in two browser zones; list times follow an Infra clock advance | N/A: no App dependencies | N/A | Passed |
| Every route: direct visit, reload, Back and Forward | Added 2026-12-02 (`docs/gui-standard.md` part 4: every route by its address, reload, Back and Forward; an address that names no page goes Home) | N/A: checks of Wirewalk's own routes | N/A: a state of Wirewalk's own pages, not a pair | [R1](#r1-every-route-direct-visit-reload-back-and-forward) (9 steps) | Browser test R1: the page state after a direct visit, a reload, Back and Forward; console and network logs per route | N/A: no App dependencies | N/A | Passed |
| Every visible control responds | Added 2026-12-02 (`docs/gui-standard.md` part 4: every visible control responds) | N/A: checks of Wirewalk's own controls | N/A: a state of Wirewalk's own pages, not a pair | [C1](#c1-every-visible-control-responds) (9 steps) | Browser test C1: every visible control classified; one per distinct effect operated and its result checked | N/A: no App dependencies | N/A | Passed |
| Small-screen pass | Required (small-screen readability) | N/A: the scope promises Wirewalk at a small width, not an X mobile reference | N/A: the scope promises no X mobile reference | [M1](#m1-small-screen-pass) (3 steps) | Browser test M1: the page fits 390 px, the navigation is a bar at the bottom and the side column is hidden | N/A: no App dependencies | N/A | Passed |

### Error, empty and read-only states in the scope

The GUI scope ([comment 7263731937](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/209#issuecomment-7263731937)) lists these error and empty states. Each has a sequence on the page, or the reason the page cannot reach it and the tests that cover it.

| State in the scope | Evidence |
| --- | --- |
| No bookmarks yet | [S3 step 4](#s3-unknown-post-no-results-no-bookmarks-and-the-end-of-the-feed) ([s3-04](s3-04.jpg)) |
| A search with no results | [S3 step 2](#s3-unknown-post-no-results-no-bookmarks-and-the-end-of-the-feed) ([s3-02](s3-02.jpg)) |
| The end of the feed | [S3 step 3](#s3-unknown-post-no-results-no-bookmarks-and-the-end-of-the-feed) ([s3-03](s3-03.jpg)) |
| An unknown post | [S3 step 1](#s3-unknown-post-no-results-no-bookmarks-and-the-end-of-the-feed) ([s3-01](s3-01.jpg)); an unknown address goes Home, [R1 step 9](#r1-every-route-direct-visit-reload-back-and-forward) |
| Bookmarking twice or removing a missing bookmark changes nothing | Not reachable from the page: it offers ☆ only on a post that is not bookmarked and ★ only on one that is, so a second add or a missing removal can only be a retry. [S2](#s2-retry-after-a-lost-response) shows that retry: the same request returns the original result and the bookmark exists once. The "changed nothing" receipts (`changed: false`) are covered by the business test "bookmarks: add once, remove, retry-safe results, latest write first" and the MCP walkthrough's `markets` run. |
| A stale form shows the version conflict instead of overwriting | [S1 step 3](#s1-shared-state-an-update-made-elsewhere-and-a-stale-write) ([s1-03](s1-03.jpg)), recorded under [Expected failures](#expected-failures) |
| A restricted (`scenario`) run hides the bookmark toggle | [S4](#s4-read-only-account-scenario-profile) ([s4-01](s4-01.jpg)); a bookmark sent directly is refused (HTTP 403) |

Not in the scope's list but required since 2026-12-02: a busy Wirewalk. The Host answers HTTP 400 when an MCP call takes longer than 6 seconds or meets another write's lock; [S2 steps 4–6](#s2-retry-after-a-lost-response) show a read asked again with success, and Retry after three failed tries ([s2-05](s2-05.jpg)); steps 6–8 show that the status line never claims "Up to date" after a failed check ([s2-07](s2-07.jpg)).


## Reference product

[X](https://x.com/), the interaction reference named in the approved proposal. It is a workflow comparison, not a design to copy: Wirewalk keeps its own name, look and synthetic accounts. No X Help Center page is used.

| Workflow | X page and state (URL) | Reference screenshot | Captured | Wirewalk route and state | Matching Wirewalk screens | Layout |
| --- | --- | --- | --- | --- | --- | --- |
| W1 feed to post | Home, "For you", signed in ([x.com/home](https://x.com/home)) | [reference-w1-01](reference-w1-01.jpg) | 2026-12-02, 1360×900 | `#/feed`: Home, reader Priya, at the dataset clock | [w1-01](w1-01.jpg), [w1-02](w1-02.jpg) | home 0.56 |
| W1 (continued) | A NASA post with its replies ([x.com/NASA/status/2127855687975747659](https://x.com/NASA/status/2127855687975747659)) | [reference-w1-03](reference-w1-03.jpg) | 2026-12-02, 1360×900 | `#/feed//p10`: Tessa Lu's reply and its conversation, opened from Home | [w1-03](w1-03.jpg), [w1-04](w1-04.jpg) | post 0.55 |
| W1 (continued) | NASA's profile ([x.com/NASA](https://x.com/NASA)) | [reference-w1-05](reference-w1-05.jpg) | 2026-12-02, 1360×900 | `#/account/tessa-lu`: Tessa Lu's profile | [w1-05](w1-05.jpg) | profile 0.67 |
| W2 search to quote source | Search "train canceled", Latest, with the filters panel ([x.com/search?q=train%20canceled&f=live](https://x.com/search?q=train%20canceled&src=typed_query&f=live)) | [reference-w2-01](reference-w2-01.jpg) | 2026-12-02, 1360×900 | `#/search/q%3DQuillfeather`: results for "Quillfeather" | [w2-01](w2-01.jpg) | search 0.88 |
| W2 (continued) | A post page (on X, a quoted post's source is a post page like any other) | [reference-w1-03](reference-w1-03.jpg) | 2026-12-02, 1360×900 | `#/post/p05`: the quoted post's source, opened from the quote | [w2-03](w2-03.jpg) | the `post` pair |
| W3 bookmark and remove | "Added to your Bookmarks" after bookmarking a search result ([x.com/search?q=train%20canceled&f=live](https://x.com/search?q=train%20canceled&src=typed_query&f=live)) | [reference-w3-01](reference-w3-01.jpg), **older capture, 1360×706, kept for history** | 2026-11-30, 1360×706 | `#/feed`: ☆ clicked on a post's action row | [w3-02](w3-02.jpg) | N/A: a confirmation that vanishes after a few seconds; no saved page holds it |
| W3 (continued) | History → Bookmarks, signed in ([x.com/i/history](https://x.com/i/history)) | [reference-w3-02](reference-w3-02.jpg) | 2026-12-02, 1360×900 | `#/bookmarks`: Bookmarks after a reload | [w3-03](w3-03.jpg) | bookmarks 0.37 |
| W3 (continued) | "Removed from your Bookmarks" on History → Bookmarks ([x.com/i/history](https://x.com/i/history)) | [reference-w3-03](reference-w3-03.jpg), **older capture, 1360×706, kept for history** | 2026-11-30, 1360×706 | `#/bookmarks`: ★ clicked, then Remove | [w3-06](w3-06.jpg) | N/A: transient, as above |
| W4 private bookmarks in two accounts | No matching page: X shows one signed-in account at a time | N/A | N/A | Priya's and Dario's runs, side by side | [w4-01](w4-01.jpg)–[w4-04](w4-04.jpg) | N/A |

**How the references were taken.**
- **Pages saved on 2026-12-02.** The contributor saved Home, the NASA post, NASA's profile, the search and History → Bookmarks from their own Chrome, signed in to their own X account, between 06:29 and 06:31 UTC. The saved files are not published. `apps/wirewalk/evidence/layout/capture/publish.py --screens` renders each at 1360×900 in installed Google Chrome, checks that it measures as the layout run measured it, blurs it and takes the first screen. These are the screens Wirewalk's 1360×900 screenshots pair with, and the pages the layout run scores.
- **The blur, the same for every reference:**
  - blurred: every post (author, handle, avatar, text and media); every other picture; the account row; and what X picks for the account (the right-hand panels' contents, Home's topic tabs, the "Followed by" line). Every saved post on Bookmarks is blurred more strongly.
  - readable: X's interface and NASA's own name, handle and profile text (a public organisation, named by the page's address).
  - The script checks the blur before and after each picture and stops if anything is left readable. The [layout README](../../../../apps/wirewalk/evidence/layout/README.md#pictures-and-personal-data) gives the treatment in full.
- **Two older captures stay.** X's bookmark confirmations ("Added to your Bookmarks", "Removed from your Bookmarks") vanish after a few seconds, and no saved page holds them. So the hand captures of 2026-11-30 (1360×706, people, posts, media and the account row blurred at capture) stay, labelled as older captures. `apps/wirewalk/evidence/layout/capture/reblur.py` blurred the right-hand panel contents they had left readable (a live audio room's host and title, and news chosen for the account's region), so they follow the same rule.
- **Ads in the measured X pages.** The layout run measured the saved pages as they are, ads included; they are listed per pair here and in the layout README. No promoted post falls in the measured first 2400 px of any page. Every page has one promoted trend in the right column's "What's happening" panel (90 px), and Home also has X's own "Subscribe to Premium" box (178 px) at the top of that column. Both sit in the right column, so they enter only its facts. Measured again with them hidden (`apps/wirewalk/evidence/layout/capture/ads.py`, with the skill's own `load()` and `FACTS`; the [layout README](../../../../apps/wirewalk/evidence/layout/README.md#where-the-pages-differ) has the same table), these facts move:
  - home: content width 1,160 → 1,159 px; score 0.56 either way;
  - post: content width 1,105 → 1,062 px; 0.55 either way;
  - profile: content width 1,105 → 1,062 px; 0.67 → 0.68;
  - search: card height 364 → 308 px and content width 1,118 → 1,113 px; 0.88 → 0.89;
  - bookmarks: content width 1,118 → 1,113 px; 0.37 either way.

  The average stays 0.61.
- **Replaced references.** The other eight captures of 2026-11-30 were replaced by the screens above. `reference-w1-02`, `reference-w1-04` and `reference-w2-02` were a second Home screen, the post's replies and a second post page; the new first screens cover the same roles.

## Core interaction per required workflow

For each required workflow, the browser test records the control used, the visible result, a reload that shows it persisted and the MCP read that matches it, by step. The independent direction (an MCP write that the open page shows without a click) is sequence [S1](#s1-shared-state-an-update-made-elsewhere-and-a-stale-write).

| Workflow | Action | Visible result | Persisted after reload | MCP readback |
| --- | --- | --- | --- | --- |
| W1 Feed to post | click the time on a reply in the feed: [W1 step 3](#w1-feed-to-post) ([w1-03](w1-03.jpg)) | its post page, in the account zone: [W1 step 3](#w1-feed-to-post) ([w1-03](w1-03.jpg)) | the same post page opens from its link alone: [W1 step 4](#w1-feed-to-post) ([w1-04](w1-04.jpg)) | the conversation equals wirewalk.thread.get: [W1 step 4](#w1-feed-to-post) ([w1-04](w1-04.jpg)) |
| W2 Search to quote source | click the time on the later reply: [W2 step 4](#w2-search-to-quote-source) ([w2-04](w2-04.jpg)) | the reply's page: [W2 step 4](#w2-search-to-quote-source) ([w2-04](w2-04.jpg)) | the same page opens from its link alone: [W2 step 5](#w2-search-to-quote-source) ([w2-05](w2-05.jpg)) | post.get and thread.get equal what the page shows: [W2 step 5](#w2-search-to-quote-source) ([w2-05](w2-05.jpg)) |
| W3 Bookmark and remove | click ☆ on the post's action row: [W3 step 2](#w3-bookmark-and-remove) ([w3-02](w3-02.jpg)) | ★ on the post and the confirmation: [W3 step 2](#w3-bookmark-and-remove) ([w3-02](w3-02.jpg)) | after a reload Home shows ★ and Bookmarks lists the post first: [W3 step 3](#w3-bookmark-and-remove) ([w3-03](w3-03.jpg)) | Bookmarks equals wirewalk.bookmarks.list: [W3 step 3](#w3-bookmark-and-remove) ([w3-03](w3-03.jpg)) |
| W3 Bookmark and remove | click ★, then Remove: [W3 step 6](#w3-bookmark-and-remove) ([w3-06](w3-06.jpg)) | the post leaves Bookmarks; the confirmation: [W3 step 6](#w3-bookmark-and-remove) ([w3-06](w3-06.jpg)) | after a reload the post stays off Bookmarks: [W3 step 7](#w3-bookmark-and-remove) ([w3-07](w3-07.jpg)) | Bookmarks equals wirewalk.bookmarks.list: [W3 step 7](#w3-bookmark-and-remove) ([w3-07](w3-07.jpg)) |
| W4 Private bookmarks in two accounts | Priya clicks Bookmark on the post page: [W4 step 1](#w4-private-bookmarks-in-two-accounts) ([w4-01](w4-01.jpg)) | the confirmation and "Saved …" on the post: [W4 step 1](#w4-private-bookmarks-in-two-accounts) ([w4-01](w4-01.jpg)) | Priya reloads; her Bookmarks lists the post first, without Dario's: [W4 step 4](#w4-private-bookmarks-in-two-accounts) ([w4-04](w4-04.jpg)) | Priya's Bookmarks page equals her bookmarks.list: [W4 step 4](#w4-private-bookmarks-in-two-accounts) ([w4-04](w4-04.jpg)) |

## Expected failures

Each failure a step provokes on purpose is recorded in `report.json` (`expected_failures`) with its cause, the message the page shows and the recovery; only an unhandled script error or an unexpected failed request is a defect, and there were none (`console` and `requests` hold no unexpected entry).

| Step | Failure | Cause | Message shown | Recovery |
| --- | --- | --- | --- | --- |
| [S1 step 3](#s1-shared-state-an-update-made-elsewhere-and-a-stale-write) ([s1-03](s1-03.jpg)) | stale_version: wirewalk.bookmarks.add refused | a separate session committed a bookmark while the page's write was on its way | Something changed since this page last read Wirewalk (for example in another window or by the assistant), so nothing was saved. The page now shows the latest; try again. | the page read Wirewalk again at once and offered ☆ again; the next step's retry commits on the version shown |
| [S2 step 2](#s2-retry-after-a-lost-response) ([s2-02](s2-02.jpg)) | net::ERR_CONNECTION_RESET on the response to wirewalk.bookmarks.add | the test dropped the response after Wirewalk committed the bookmark | The connection dropped before Wirewalk answered. Try again: the same request is resent, so it cannot be applied twice. | the page kept the request ID and waited; the next step resends the same request and Wirewalk returns the original result, so the bookmark exists once |
| [S2 step 4](#s2-retry-after-a-lost-response) ([s2-04](s2-04.jpg)) | HTTP 400 "MCP request timed out: tools/call" on wirewalk.feed.list (1×) | the test made the Host answer the page's next read with its timeout, as when an MCP call takes longer than 6 seconds | none: the page asked again at once | the identical call, asked again by the page, succeeded |
| [S2 step 5](#s2-retry-after-a-lost-response) ([s2-05](s2-05.jpg)) | HTTP 400 "MCP request timed out: tools/call" on every read | the test made the Host answer every read with its timeout | Wirewalk is busy and did not answer after three tries. | the page asked three times, then showed "Wirewalk did not answer" with Retry above the posts; the next step clicks Retry once Wirewalk answers |
| [S2 step 7](#s2-retry-after-a-lost-response) ([s2-07](s2-07.jpg)) | HTTP 400 "MCP request timed out: tools/call" on the page's background checks | the test made the Host answer every read with its timeout while the page was idle | Wirewalk did not answer the last check, so this page may be out of date. It will check again in a few seconds. | the page kept its posts and said the check failed; the next step lets a check through, and the status line says "Up to date" again |
| [S3 step 1](#s3-unknown-post-no-results-no-bookmarks-and-the-end-of-the-feed) ([s3-01](s3-01.jpg)) | not_found: wirewalk.thread.get and wirewalk.post.get for an unknown post | a link to a post that does not exist | Post is not available in Wirewalk. | the page shows "Post not found" with the way back to Home, search or Bookmarks; the navigation still works |
| [S4 step 2](#s4-read-only-account-scenario-profile) | HTTP 403 for wirewalk.bookmarks.add in a read-only run | a bookmark sent directly to the Host, outside the run's policy | Business operation not permitted (the page itself shows: Read-only access: this account can read Wirewalk but cannot add or remove bookmarks.) | nothing changes, and the page offers no bookmark control in this run |

## Ordered sequences

Each step lists the actual control used, the expected result and what the test observed, including the MCP read that confirms it. Screenshots are desktop (1360×900) unless the sequence says otherwise. Since 2026-12-02 the test writes them as JPG (quality 85), so `w1-01.png` of earlier rounds is now `w1-01.jpg`; `w1-01` and `s5-01` show the same state and look identical (S5 shows Home in a run whose records carry their times at other offsets, and the page must not change); so do `w1-03` and `w1-04`, and `w2-04` and `w2-05` (each is a page and the same page after a reload). Each pair differs only by sub-pixel rendering.

### W1. Feed to post

Compare [reference-w1-01](reference-w1-01.jpg) with steps 1–2, [reference-w1-03](reference-w1-03.jpg) with steps 3–4 and [reference-w1-05](reference-w1-05.jpg) with step 5.

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Open Home from the left navigation. | The public feed under the "Home" header, newest first, starting with Pine Hollow Neighbors' "Smoke over the ridge north of Pine Hollow tonight…". | 1,611 posts; first 20 shown, newest Pine Hollow Neighbors "Smoke over the ridge north of Pine Hollow…" at "now" (Oct 10, 2026, 9:10 PM PDT) | [w1-01](w1-01.jpg) |
| 2 | Click "Show more" at the end of the timeline. | The next 20 posts are added below, from the feed cursor. | Status "Showing 40 of 1,611 posts."; 40 posts listed, the last Green Line Service "Saturday late service runs tonight as scheduled. The…" | [w1-02](w1-02.jpg) |
| 3 | Click the time on Tessa Lu's reply, "Which direction? The photo cuts off the destination column." | The reply's post page: "Replying to @mika-sorensen" and its time in the account's time zone. | Post page, #/feed//p10: Reply, Replying to @mika-sorensen; posted Oct 10, 2026, 9:07 PM PDT | [w1-03](w1-03.jpg) |
| 4 | Reload the browser tab on the post page. | The same page opens from its link alone: Mika Sorensen's post it replies to above (root first, joined by a thread line), Tessa Lu's reply, then Mika Sorensen's later reply. | Post page, 3 posts: Mika Sorensen (above, the post it replies to) → Tessa Lu (this post) → Mika Sorensen (reply) | [w1-04](w1-04.jpg) |
| 5 | Click Tessa Lu's name on the post. | Tessa Lu's public profile: display name, kind, bio, location, join date and her recent posts, newest first. | Tessa Lu (@tessa-lu) — Person — "Pine Hollow born and raised. Usually on the Green Line." — Location Pine Hollow — Joined Aug 30, 2021 — 52 posts; 20 recent posts, newest Tessa Lu "@green-line-ops Is the last Green Line train canceled…" | [w1-05](w1-05.jpg) |

### W2. Search to quote source

Compare [reference-w2-01](reference-w2-01.jpg) with step 1. On X, a quoted post's source is a post page like any other, so [reference-w1-03](reference-w1-03.jpg) is its reference for steps 3–5; X's "View quotes" link sits inside that blurred post.

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Search for "Quillfeather" in the search box at the top of the right column. | The search page: matching posts, newest first, with the total. | Results for “Quillfeather”: 118 posts; June Okoro's quote is hit 2 | [w2-01](w2-01.jpg) |
| 2 | Click the time on June Okoro's quote, "If you're at Quillfeather tonight, the last Green Line train is apparently canceled. Plan ahead." | The quote's post page, with the post it quotes as a bordered card and a button to open it. | Quoting Mika Sorensen (@mika-sorensen): "Board at Fennick St just switched to this. Last Green Line train tonight is canceled??" | [w2-02](w2-02.jpg) |
| 3 | Click "Open quoted post". | Mika Sorensen's source post opens on its own post page, with the later replies below it, then the posts quoting it and who reposted it. | Route #/post/p05; 3 posts in the conversation; 1 Reply — 1 Repost — 3 Quotes; quoted by Corvale Scanner, Devin Hart, June Okoro | [w2-03](w2-03.jpg) |
| 4 | Click the time on the later reply below it, Mika Sorensen's "No idea, I only caught the bottom of the board." | The reply's post page; it answers Tessa Lu. | Reply, Replying to @tessa-lu: "No idea, I only caught the bottom of the board." | [w2-04](w2-04.jpg) |
| 5 | Reload the browser tab on the reply's page. | The same reply and conversation open from the link alone, as wirewalk.post.get and wirewalk.thread.get return them. | Route #/post/p11 after the reload; MCP post.get: reply replying to @tessa-lu; thread.get: 3 posts, as shown | [w2-05](w2-05.jpg) |

### W3. Bookmark and remove

Compare [reference-w3-01](reference-w3-01.jpg) with step 2, [reference-w3-02](reference-w3-02.jpg) with step 3 and [reference-w3-03](reference-w3-03.jpg) with step 6. X removes a bookmark at once; Wirewalk asks first, so that Cancel can keep it.

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Open Home; Pine Hollow Neighbors' post "Smoke over the ridge north of Pine Hollow tonight…" is not bookmarked. | The post's action row offers ☆ (Bookmark) on the right. | ☆ (Bookmark) offered; bookmarks: 127 | [w3-01](w3-01.jpg) |
| 2 | Click ☆ on its action row. | A confirmation at the bottom of the page; the post shows ★; Wirewalk commits one bookmark at the clock. | Status "Bookmarked. It is on your Bookmarks page."; MCP bookmarks.list: 128 bookmarks, first p18 saved_at 2026-10-10T21:10:00-07:00, version {"epoch":2,"revision":1} | [w3-02](w3-02.jpg) |
| 3 | Reload the browser tab, then open "Bookmarks" in the left navigation. | The post is first on Bookmarks after the reload, with the time it was saved. | After the reload Home shows ★ on the post; Bookmarks: 128 posts, first Pine Hollow Neighbors "Smoke over the ridge north of Pine Hollow…" — ★ — Saved Oct 10, 2026, 9:10 PM PDT; MCP bookmarks.list: the same 128 posts in the same order, first saved_at 2026-10-10T21:10:00-07:00 | [w3-03](w3-03.jpg) |
| 4 | Click ★ on its action row. | A confirmation dialog quotes the post and says the post itself stays. | Remove this bookmark? — This post by Pine Hollow Neighbors will leave your Bookmarks. The post itself stays on Wirewalk. — Smoke over the ridge north of Pine Hollow tonight. The county says crews are on the Cinder Fork Fire; no evacuation notices. — Cancel — Remove | [w3-04](w3-04.jpg) |
| 5 | Click "Cancel". | Nothing is removed. | Status "Bookmark kept."; MCP still lists p18 | [w3-05](w3-05.jpg) |
| 6 | Click ★ on its action row, then "Remove". | The post leaves Bookmarks. | Status "Bookmark removed."; MCP bookmarks.list 127 bookmarks, without p18 | [w3-06](w3-06.jpg) |
| 7 | Reload the browser tab on Bookmarks. | The post stays off Bookmarks; the list equals wirewalk.bookmarks.list. | Bookmarks after the reload: 127 posts, without the post; MCP bookmarks.list: the same 127 posts in the same order | [w3-07](w3-07.jpg) |

### W4. Private bookmarks in two accounts

Priya's run holds the evaluation dataset; Dario's run holds his task data, loaded through Infra. Infra snapshots confirm the two accounts (`ww-priya`, `ww-dario`).

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Priya: open Mika Sorensen's post "Board at Fennick St just switched to this. Last Green Line train tonight is canceled??" and click "Bookmark" on the post page. | Bookmarked for Priya. | Priya (ww-priya): status "Bookmarked. It is on your Bookmarks page."; Saved Oct 10, 2026, 9:10 PM PDT | [w4-01](w4-01.jpg) |
| 2 | Dario: open the same post. | Not bookmarked for Dario; "Bookmark" is offered. | Dario (ww-dario): Not bookmarked; MCP bookmarks.list for Dario lacks p05 | [w4-02](w4-02.jpg) |
| 3 | Dario: open "Bookmarks". | Only Dario's own bookmarks: Ravi Castellano's and Odile Park's analyst threads. | Dario's Bookmarks: Ravi Castellano "Same 12% shipment rise, different read: distributors filled…", Odile Park "Alder Glass shipments rose 12%. I read that…" | [w4-03](w4-03.jpg) |
| 4 | Dario bookmarks Pine Hollow Neighbors' "Smoke over the ridge north of Pine Hollow tonight…"; Priya reloads her Bookmarks. | Dario's bookmark does not appear for Priya. | Priya's Bookmarks: 128 posts, first Mika Sorensen "Board at Fennick St just switched to this.…", no p18; MCP: Dario has p18, Priya does not | [w4-04](w4-04.jpg) |

### S1. Shared state: an update made elsewhere, and a stale write

Step 2 is the independent update: a separate Agent MCP session on the same run, through the public interface. The page shows it without a click, as the Lyra reference App does.

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Open Tessa Lu's reply "Which direction? The photo cuts off the destination column." | Not bookmarked. | Not bookmarked | [s1-01](s1-01.jpg) |
| 2 | A separate Agent MCP session bookmarks this reply. Nobody touches the page. | Within a few seconds the open page shows the reply bookmarked by itself: ★ Bookmarked and the time it was saved; the bookmark count goes up by one. | MCP bookmarks.add p10: committed, version {"epoch":2,"revision":4}; 2.4 s later, with no click, the page shows "Saved Oct 10, 2026, 9:10 PM PDT" and ★ Bookmarked; account row "128 private bookmarks" → "129 private bookmarks" | [s1-02](s1-02.jpg) |
| 3 | Click ☆ on Mika Sorensen's later reply below it, "No idea, I only caught the bottom of the board." While the click is on its way, the separate session bookmarks Tessa Lu's "@green-line-ops Is the last Green Line train canceled tonight?…" | Wirewalk refuses the stale version: a message at the bottom of the page says nothing was saved, and the page now shows the latest. | Status "Something changed since this page last read Wirewalk (for example in another window or by the assistant), so nothing was saved. The page now shows the latest; try again."; MCP bookmarks.list: 130 (only the other session's p12 added); account row "130 private bookmarks" | [s1-03](s1-03.jpg) |
| 4 | Click ☆ on the later reply again. | The bookmark commits on the version the page now shows; Bookmarks lists it first, then the separate session's two. | Bookmarks: first Mika Sorensen "No idea, I only caught the bottom of…" (this page), then Tessa Lu "@green-line-ops Is the last Green Line train canceled…" and Tessa Lu "Which direction? The photo cuts off the destination…" (the other session) | [s1-04](s1-04.jpg) |

### S2. Retry after a lost response

The page offers only the action that fits the state it read, so bookmarking twice or removing a missing bookmark can only come from a retry. The test drops the response to the first bookmark after Wirewalk commits it; the page keeps the request ID, and Wirewalk answers the identical retry with the original result. The "changed nothing" receipts themselves are covered by the business tests and the MCP walkthrough. Steps 4–6: the test makes the Host answer reads with its 400 "MCP request timed out". Once, the page asks the same read again and it succeeds; that failure is listed as expected only because of that success. When every read fails, the page asks three times, then shows "Wirewalk did not answer" with Retry above the posts already shown, and Retry works once Wirewalk answers. Steps 6–8: an error on the status line is not replaced by "Up to date" when an idle check succeeds; when every background check fails, the status line says the check got no answer, never "Up to date", until a later check gets one. Step 5 also opens a new tab directly at a post while every read fails: it shows the same error with Retry, and the side column shows no empty box.

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Open Hal Reyes's post "Anyone else at Quillfeather? Opening act ran long, main set just started."; the next response to a bookmark is dropped after Wirewalk commits it. | Not bookmarked. | Not bookmarked | (no screenshot: the result is in Observed) |
| 2 | Click "Bookmark" (the response is lost). | The page reports the dropped connection and that a retry cannot apply the bookmark twice; it waits for that retry instead of redrawing by itself. | Status "The connection dropped before Wirewalk answered. Try again: the same request is resent, so it cannot be applied twice."; MCP shows the bookmark committed; 3.5 s later the page has not redrawn and still offers Bookmark | [s2-02](s2-02.jpg) |
| 3 | Click "Bookmark" again. | The same request ID is resent; Wirewalk returns the original result; one bookmark exists. | Request IDs web-b8eea4f6-b35e-4228-b899-23c802d567b4 = web-b8eea4f6-b35e-4228-b899-23c802d567b4; MCP bookmarks.list still 132 bookmarks, p16 once | [s2-03](s2-03.jpg) |
| 4 | Wirewalk is busy for a moment: the Host answers the page's next read with HTTP 400 "MCP request timed out". Open "Bookmarks" in the left navigation. | The page asks again by itself and shows Bookmarks, with no message and no Retry needed. The failed read is listed as expected only because the identical call, asked again, succeeded. | 1 read answered HTTP 400 "MCP request timed out: tools/call"; the page asked again with the same call, which succeeded; Bookmarks shows 132 posts as bookmarks.list returns them; no message | [s2-04](s2-04.jpg) |
| 5 | Wirewalk stays busy: the Host answers every read with HTTP 400 "MCP request timed out". Click "Refresh". | The page asks three times, then shows "Wirewalk did not answer" with Retry above the posts already shown; the page is neither blank nor stuck. | 3 reads answered HTTP 400; status "Wirewalk is busy and did not answer after three tries."; "Wirewalk did not answer" with Retry above 132 posts | [s2-05](s2-05.jpg) |
| 6 | Wirewalk answers again. Wait for the page's next check (every 3 seconds), then click "Retry". | The error stays on the status line until it is acted on (an idle check does not replace it with "Up to date"); after Retry, Bookmarks as bookmarks.list returns it, without the error or Retry. | Bookmarks: 132 posts, as bookmarks.list returns them; status "Up to date as of Oct 10, 2026, 9:10 PM PDT." | [s2-06](s2-06.jpg) |
| 7 | Wirewalk is busy while the page is idle: the Host answers the page's background checks with HTTP 400 "MCP request timed out". Wait. | The page keeps the posts it shows; the status line says the last check got no answer and will be tried again, never "Up to date". | 3 background reads answered HTTP 400; status "Wirewalk did not answer the last check, so this page may be out of date. It will check again in a few seconds."; 132 posts still shown | [s2-07](s2-07.jpg) |
| 8 | Wirewalk answers again. Wait for the next check. | The next check gets an answer, and the status line says "Up to date as of …" again. | Status "Up to date as of Oct 10, 2026, 9:10 PM PDT." | (no screenshot: the result is in Observed) |

### S3. Unknown post, no results, no bookmarks and the end of the feed

Steps 3 and 4 use a run at 2025-01-01 12:00 PST, when the dataset has three posts and the reader no bookmarks.

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Open a link to a post that does not exist (#/post/no-such-post). | A not-found message; no post is open. | Status "Post is not available in Wirewalk."; Post not found — Post is not available in Wirewalk. — Go back to Home, search, or open your Bookmarks. | [s3-01](s3-01.jpg) |
| 2 | Search for "zzqx" in the search box at the top of the right column. | No posts found. | Filter by author, type or date — Results for “zzqx” — 0 posts — No posts found — Try other words, or remove a filter. | [s3-02](s3-02.jpg) |
| 3 | A reader on Jan 1, 2025 at 12:00 PM PST opens Home and scrolls to the end. | Three posts, then a note that this is the start of the feed; no "Show more". | 3 posts; You’re all caught up — That’s the first post on Wirewalk. Newer posts appear at the top after a refresh. | [s3-03](s3-03.jpg) |
| 4 | The same reader opens "Bookmarks". | An empty-state message explains how to bookmark. | No bookmarks yet — Use ☆ on a post, or Bookmark on its page, to keep it here. Only you can see your bookmarks. | [s3-04](s3-04.jpg) |

### S4. Read-only account (scenario profile)

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Open Home in a run whose policy allows reads only. | Posts show no bookmark toggle; a read-only note under the Home header explains why. | Read-only access: this account can read Wirewalk but cannot add or remove bookmarks. (6 read tools discovered; 0 toggles) | [s4-01](s4-01.jpg) |
| 2 | Send a bookmark directly to the Host from the page. | The Host refuses it; nothing is bookmarked. | HTTP 403 "Business operation not permitted"; MCP bookmarks.list unchanged | (no screenshot: the result is in Observed) |

### S5. Times in the account zone; names, not IDs

This run loads the evaluation dataset again through Infra with three records moved to other offsets of the same instant: post p18 to UTC (`Z`), reply p10 to +05:30 and the p01 bookmark to UTC. The shipped data uses only PDT and PST offsets, so this run is what shows the page does not take a record's own offset.

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Open Home in that run. | Pine Hollow Neighbors' post, stored in UTC, reads "now" with the same Pacific time as before as its tooltip: Oct 10, 2026, 9:10 PM PDT; Tessa Lu's reply, stored at +05:30, reads "3m". | p18 published_at 2026-10-11T04:10:00Z, shown "now" (Oct 10, 2026, 9:10 PM PDT); p10 published_at 2026-10-11T09:37:00+05:30, shown "3m" | [s5-01](s5-01.jpg) |
| 2 | Open Tessa Lu's reply, stored at +05:30. | Its time line reads Oct 10, 2026, 9:07 PM PDT, not the stored offset. | p10 published_at 2026-10-11T09:37:00+05:30, shown "Oct 10, 2026, 9:07 PM PDT" | [s5-02](s5-02.jpg) |
| 3 | Open Bookmarks. | The p01 bookmark, saved in UTC, shows its saved time in the account zone; every bookmark carries PDT or PST. | 127 bookmarks; p01 saved_at 2026-10-10T22:05:00Z, shown "Saved Oct 10, 2026, 3:05 PM PDT" | [s5-03](s5-03.jpg) |
| 4 | Search with From and To both set to 2026-10-10. | Whole days in Pacific Time: the results are what wirewalk.search returns from 00:00 to 23:59:59 PDT on that day. | 18 posts; From and To are whole days, midnight to midnight, in Pacific Time, your account’s time zone, not your device’s. | [s5-04](s5-04.jpg) |
| 5 | Open Pine Hollow Neighbors' post and click "Copy link to post". | The page shows no post ID; the link is copied and is post.get's link. | Link text "Copy link to post"; copied https://wirewalk.example/@pine-hollow-neighbors/posts/… | [s5-05](s5-05.jpg) |
| 6 | Open Home and Tessa Lu's reply in a second browser whose zone is Pacific/Kiritimati (UTC+14), beside the Asia/Kolkata one. | Both browsers show the same text, times included: the page never reads the browser's zone. | Home and the reply's page: identical text in Asia/Kolkata and Pacific/Kiritimati (4825 and 771 characters) | [s5-06](s5-06.jpg) |
| 7 | Infra moves Wirewalk's clock forward three hours (env.advance_time, to Oct 11, 2026, 12:10 AM PDT). Nobody touches the page. | The open page follows by itself: Pine Hollow Neighbors' post now reads "3h", with the same tooltip, and the feed is as of Oct 11, 2026, 12:10 AM PDT. | env.advance_time to 2026-10-11T00:10:00-07:00: committed; the page now reads "3h" for Pine Hollow Neighbors' post (tooltip Oct 10, 2026, 9:10 PM PDT); As of Oct 11, 2026, 12:10 AM PDT | [s5-07](s5-07.jpg) |

### R1. Every route: direct visit, reload, Back and Forward

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Open Home (#/feed) in a new tab by its address alone; reload it; open another page from the navigation and step Back, then Forward and Back again. | The same page and state each time; no console error and no failed request. | Route #/feed: header "Home", 20 posts, 32 pictures (10 different files); the same after a direct visit, a reload, Back from #/bookmarks, and Back after Forward; 0 console errors or failed requests; side column 900 px, scrolls within itself, last link reachable at 843 px | (no screenshot: the result is in Observed) |
| 2 | Open a post page opened from Home (#/feed//p10) in a new tab by its address alone; reload it; open another page from the navigation and step Back, then Forward and Back again. | The same page and state each time; no console error and no failed request. | Route #/feed//p10: header "Post", 3 posts with one in focus, 5 pictures (4 different files); the same after a direct visit, a reload, Back from #/feed, and Back after Forward; 0 console errors or failed requests | (no screenshot: the result is in Observed) |
| 3 | Open a post page (#/post/p05) in a new tab by its address alone; reload it; open another page from the navigation and step Back, then Forward and Back again. | The same page and state each time; no console error and no failed request. | Route #/post/p05: header "Post", 3 posts with one in focus, 9 pictures (7 different files); the same after a direct visit, a reload, Back from #/feed, and Back after Forward; 0 console errors or failed requests | (no screenshot: the result is in Observed) |
| 4 | Open a profile (#/account/tessa-lu) in a new tab by its address alone; reload it; open another page from the navigation and step Back, then Forward and Back again. | The same page and state each time; no console error and no failed request. | Route #/account/tessa-lu: header "Tessa Lu", 20 posts, 23 pictures (5 different files); the same after a direct visit, a reload, Back from #/feed, and Back after Forward; 0 console errors or failed requests | (no screenshot: the result is in Observed) |
| 5 | Open search results (#/search/q%3DQuillfeather) in a new tab by its address alone; reload it; open another page from the navigation and step Back, then Forward and Back again. | The same page and state each time; no console error and no failed request. | Route #/search/q%3DQuillfeather: header "Quillfeather", 20 posts, filters "author=&kind=&since=&until=", 30 pictures (9 different files); the same after a direct visit, a reload, Back from #/feed, and Back after Forward; 0 console errors or failed requests; side column 894 px, last link reachable at 837 px | (no screenshot: the result is in Observed) |
| 6 | Open a filtered search (#/search/author%3Dtessa-lu%26kind%3Dreply) in a new tab by its address alone; reload it; open another page from the navigation and step Back, then Forward and Back again. | The same page and state each time; no console error and no failed request. | Route #/search/author%3Dtessa-lu%26kind%3Dreply: the header holds the empty search box, 10 posts, filters "author=tessa-lu&kind=reply&since=&until=", 15 pictures (4 different files); the same after a direct visit, a reload, Back from #/feed, and Back after Forward; 0 console errors or failed requests | (no screenshot: the result is in Observed) |
| 7 | Open the search page before a search (#/search) in a new tab by its address alone; reload it; open another page from the navigation and step Back, then Forward and Back again. | The same page and state each time; no console error and no failed request. | Route #/search: the header holds the empty search box, 0 posts, filters "author=&kind=&since=&until=", 4 pictures (3 different files); the same after a direct visit, a reload, Back from #/feed, and Back after Forward; 0 console errors or failed requests | (no screenshot: the result is in Observed) |
| 8 | Open Bookmarks (#/bookmarks) in a new tab by its address alone; reload it; open another page from the navigation and step Back, then Forward and Back again. | The same page and state each time; no console error and no failed request. | Route #/bookmarks: header "Bookmarks", 127 posts, 171 pictures (51 different files); the same after a direct visit, a reload, Back from #/feed, and Back after Forward; 0 console errors or failed requests | (no screenshot: the result is in Observed) |
| 9 | Open addresses that name no Wirewalk page in a new tab: #/nonsense/x/p10, #/constructor and one that cannot be decoded (#/%E0). Then, on Bookmarks, change the address to #/elsewhere and step Back. | Home each time, highlighted in the navigation, under the address #/feed, with the note "That address is not a Wirewalk page, so Home is shown."; Back returns to Bookmarks. | #/nonsense/x/p10 showed #/feed (20 posts, highlighted #/feed, note "That address is not a Wirewalk page, so Home is shown.", visible); #/constructor showed #/feed (20 posts, highlighted #/feed, note "That address is not a Wirewalk page, so Home is shown.", visible); #/%E0 showed #/feed (20 posts, highlighted #/feed, note "That address is not a Wirewalk page, so Home is shown.", visible); #/elsewhere showed #/feed (20 posts, highlighted #/feed, note "That address is not a Wirewalk page, so Home is shown.", visible); Back from it returned to #/bookmarks with #/bookmarks highlighted | (no screenshot: the result is in Observed) |

### C1. Every visible control responds

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | On #/feed, operate every visible control. | Every visible control is a known kind, and each responds with its expected result. | 122 visible controls, 41 distinct (35 link, 1 refresh, 1 cell, 1 bookmark, 1 unbookmark, 1 more, 1 search); 41 of 41 operated responded as expected | (no screenshot: the result is in Observed) |
| 2 | On #/feed//p10, operate every visible control. | Every visible control is a known kind, and each responds with its expected result. | 25 visible controls, 15 distinct (8 link, 1 back, 1 refresh, 1 cell, 1 bookmark, 1 copy-link, 1 count, 1 search); 15 of 15 operated responded as expected | (no screenshot: the result is in Observed) |
| 3 | On #/post/p05, operate every visible control. | Every visible control is a known kind, and each responds with its expected result. | 31 visible controls, 21 distinct (12 link, 1 back, 1 refresh, 1 copy-link, 3 count, 1 bookmark, 1 cell, 1 search); 21 of 21 operated responded as expected | (no screenshot: the result is in Observed) |
| 4 | On #/post/p09, operate every visible control. | Every visible control is a known kind, and each responds with its expected result. | 16 visible controls, 14 distinct (7 link, 1 back, 1 refresh, 1 open, 1 copy-link, 1 count, 1 bookmark, 1 search); 14 of 14 operated responded as expected | (no screenshot: the result is in Observed) |
| 5 | On #/account/tessa-lu, operate every visible control. | Every visible control is a known kind, and each responds with its expected result. | 114 visible controls, 34 distinct (27 link, 1 back, 1 refresh, 1 copy-profile-link, 1 cell, 1 bookmark, 1 all-posts, 1 search); 34 of 34 operated responded as expected | (no screenshot: the result is in Observed) |
| 6 | On #/account/corvale-transit, operate every visible control. | Every visible control is a known kind, and each responds with its expected result. | 126 visible controls, 33 distinct (24 link, 1 back, 1 refresh, 1 copy-profile-link, 1 cell, 1 bookmark, 1 copy-card, 1 unbookmark, 1 all-posts, 1 search); 33 of 33 operated responded as expected | (no screenshot: the result is in Observed) |
| 7 | On #/search/q%3DQuillfeather, operate every visible control. | Every visible control is a known kind, and each responds with its expected result. | 118 visible controls, 40 distinct (33 link, 1 search, 1 refresh, 1 summary, 1 cell, 1 bookmark, 1 unbookmark, 1 more); 40 of 40 operated responded as expected | (no screenshot: the result is in Observed) |
| 8 | On #/search/author%3Dtessa-lu%26kind%3Dreply, operate every visible control. | Every visible control is a known kind, and each responds with its expected result. | 78 visible controls, 30 distinct (19 link, 1 search, 1 refresh, 1 summary, 4 field, 1 clear-filters, 1 apply, 1 cell, 1 bookmark); 30 of 30 operated responded as expected | (no screenshot: the result is in Observed) |
| 9 | On #/bookmarks, operate every visible control. | Every visible control is a known kind, and each responds with its expected result. | 695 visible controls, 142 distinct (137 link, 1 refresh, 1 cell, 1 unbookmark, 1 copy-card, 1 search); 142 of 142 operated responded as expected | (no screenshot: the result is in Observed) |

### M1. Small-screen pass

Phone viewport 390×844.

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | At 390×844, open the Home feed. | One column with the navigation bar at the bottom, readable without horizontal scrolling. | Page width 390 px; navigation bar fixed at the bottom, 390 px wide; right column hidden | [m1-01](m1-01.jpg) |
| 2 | At 390×844, open the conversation of Tessa Lu's reply. | One column with the navigation bar at the bottom, readable without horizontal scrolling. | Page width 390 px; navigation bar fixed at the bottom, 390 px wide; right column hidden | [m1-02](m1-02.jpg) |
| 3 | At 390×844, open the Bookmarks page. | One column with the navigation bar at the bottom, readable without horizontal scrolling. | Page width 390 px; navigation bar fixed at the bottom, 390 px wide; right column hidden | [m1-03](m1-03.jpg) |

## Intentional differences from the reference

- **Remove asks first.** X removes a bookmark at once and confirms with a toast; Wirewalk asks for confirmation with Cancel, as the evidence checklist asks for an edit/cancel case.
- **Bookmarks location.** X now lists bookmarks under History → Bookmarks; Wirewalk keeps a Bookmarks entry in its navigation.
- **Reading and bookmarking only.** The reader cannot post, reply, like, repost or follow, because Wirewalk's Agent tools only read and bookmark. New posts arrive through the Infra `post.publish` event.
- **No algorithmic timeline.** Home is the public feed, newest first; there is no "For you" ranking, topic tabs, trends or recommendations.
- **Author filter by handle.** No tool lists accounts, so search filters take a handle.
- **One reader per run.** The loopback Host binds one run and one reader account. There is no sign-in, and a second reader is a second run.
- **The reader's own name.** X shows it in the account row and under Bookmarks. No Wirewalk tool returns the reader's own account, so those places say "Your account" and give the private bookmark count.
- **Right column.** X shows trends, news and accounts to follow there. Wirewalk ranks and suggests nothing, so the column holds search, an "About this feed" box with real figures and, on Home and search, "Recently bookmarked" (the three latest, from `wirewalk.bookmarks.list`) and "On this page" (the accounts whose posts the list shows).
- **Times from Wirewalk's clock.** Lists write times as X does ("now", "12m", "3h", then "Oct 5"), measured from Wirewalk's clock, not the browser's; the full time in the reader's account zone, `Oct 10, 2026, 9:07 PM PDT`, is the tooltip and is written out on the post page and Bookmarks.
- **Original pictures.** X shows people's photos and media. Wirewalk's accounts are invented, so their avatars, banners and link-card pictures are original artwork made for Wirewalk (`dev/build-pictures.cjs`, served as files); the one post image is the dataset's catalogued file. Wirewalk's posts are mostly text, so its pages carry fewer large pictures than X's (the layout README explains the picture-share rows).
- **Copy link.** X offers Copy link in a post's share menu and does not print the address; Wirewalk's post page has "Copy link to post", which holds the post's stable link and copies it.
- **Unknown addresses.** X shows a "this page doesn't exist" page; Wirewalk replaces an address that names no page with Home's and says so, with Home highlighted.
- **Profile and search tabs.** X's profile tabs (Posts, Replies, Reposts, Media) and search tabs (Top, Latest, People, Media, Lists) are not offered. `wirewalk.account.get` returns an account's recent posts of every kind, newest first. Search lists posts newest first, as X's Latest does, and its filters take a post type; no tool lists accounts or ranks posts.

## Results by layer

| Layer | Command | Result at `adc357d` |
| --- | --- | --- |
| GUI (browser acceptance) | `node apps/wirewalk/tests/browser.cjs` | PASS, 127 checks over 67 steps in 12 sequences, Node 22.23.2 and 18.20.8 (Chromium 141.0.7390.37); the same in installed Google Chrome 158.0.8127.107 (`--browser chrome`) |
| Layout against X | `apps/wirewalk/evidence/layout/README.md` (the skill's `layout_facts.py` and `layout_compare.py`) | complete, 5 pairs, average 0.61, pass (measured on `2854118`; candidate facts byte-identical on `adc357d` (`cmp`)) |
| MCP | `npm run app:verify -- --app apps/wirewalk`; `node apps/wirewalk/examples/mcp-walkthrough.cjs`; `node apps/wirewalk/examples/dataset-demo.cjs` | Verifier 40 checks; walkthrough 134 checks; dataset demo 28 checks |
| Business (App only) | `cd apps/wirewalk && npm test` | 28/28, Node 22.23.2 and 18.20.8 |

Screenshots do not replace the MCP or business tests, and the layout score does not replace the interaction checks; each runs separately.
