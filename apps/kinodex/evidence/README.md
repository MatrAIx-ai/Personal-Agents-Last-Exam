# Kinodex web page: GUI evidence

Kinodex's approved delivery was MCP only. The web page was added because a track reviewer recorded on #217 that "A GUI or website is required of every Environment in this track" ([comment](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/217#issuecomment-7264763096)), and the reviewer of [#226](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/226) has since reviewed it against the GUI standard (2026-12-02, 2026-12-09, 2026-12-14 and 2026-12-16). This folder holds the GUI evidence inside the package since 2026-12-16 (it was `docs/validation/kinodex/evidence/` before; that folder's history keeps the earlier runs, the last on package `57cab3e`). This index describes the run of 2026-12-16 on the code commit `71d02b1a`, after the re-review of 2026-12-16. It follows [`docs/submission-evidence.md` §1](../../../docs/submission-evidence.md#1-gui-reference-implementation-and-workflow-sequence): the reference products, the implemented pages, an ordered sequence for each approved workflow and example request and for the stale, lost-response, not-found, empty, read-only and small-screen cases, the sequences of the round's GUI standard, and the test that produced each step. The page and its use are described in the App README's [Web page](../README.md#web-page) section.

## Implementation under test

| Item | Value |
| --- | --- |
| Code commit | `71d02b1ab13d719e75005430d5678beabc64353a` (tree clean outside `evidence/`: yes) |
| Code hash (`code_sha256`) | `e369e9a4a08b2cdb4437f1720c12487bd51a0d393f91e644dc21d9126f86fca4` |
| Host | `runtime/web/server.cjs` of the public runtime (unchanged) |
| Browser | Installed Google Chrome 159.0.8154.107 (`--channel chrome`), driven by Playwright 1.65.1 (from `NODE_PATH`; the repository pins 1.56.1) on Node v22.23.5 |
| Viewports | Desktop 1360×900; phone 390×844 |
| Browser time zone | `Asia/Kolkata`, so that a time shown in the browser's zone instead of the account's (America/Los_Angeles for Dana, Europe/London for Ines) would show |
| Data and clock | The evaluation dataset (`apps/kinodex/data/evaluation/`: a real catalog from Wikidata, Wikipedia and TVmaze, with synthetic offers, guides, reviews and account records), loaded through Infra `env.load_seed` by `apps/kinodex/examples/web.cjs`; Dana Marsh's account (US, Brightreel and Northcast). Ines Calloway's account (`examples/task-data/`, UK) for W13. Clock 2026-12-01T09:00:00-08:00, moved by Infra where a step says so |
| Runs | `browser-kinodex-a` (sandbox), `browser-kinodex-early` (sandbox), `browser-kinodex-read-only` (scenario), `browser-kinodex-ines` (sandbox), `browser-kinodex-region` (sandbox), `browser-kinodex-restart` (sandbox); one account instance each. The restart run's Host was stopped and started again on the same port and state folder in R1 |
| When | 2026-12-16 19:45:23 to 2026-12-16 19:54:45 UTC |
| Result | PASS: 410 checks over 147 steps in 25 sequences ([report.json](report.json)); 0 unexpected console entries (34 expected ones: the lost response of S2, the refused write of S4, and the 400, 401 and 403 answers that G1, B1 and R1 provoke), 0 failed files, 147 pages read for IDs, UTC and zone-less times and counts that disagree with their nouns, with none found |

**What the hashes cover.** `runtime/verify.cjs`'s `digestTree` hashes every file under `apps/kinodex/`, this folder included, so no file in this folder can name the hash of the package that holds it. `report.json` and `load-check.json` therefore name the **code hash**: the same algorithm over `apps/kinodex/` without its top-level `evidence/` folder (`node apps/kinodex/dev/code-hash.cjs`), and the commit of that code (`code_commit`). The **package hash**, the verifier's, with this folder included, is recorded outside the package, in [`docs/validation/kinodex/index.json`](../../../docs/validation/kinodex/index.json) and the validation document, which state both. The report's clean tree means that the package outside `evidence/` was unchanged from the code commit when the run started.

**Size.** This folder is GUI evidence, not part of the App's media bundle (`docs/submission-evidence.md`): the picture checks (`dev/check-pictures.cjs`), which count `gui/public/img/` only, and the business tests' seed-size test do not read it. Screenshots are JPEG at quality 80.

Reproduce from the repository root (Playwright on `NODE_PATH`, installed Google Chrome):

```sh
node apps/kinodex/tests/browser.cjs --channel chrome --port 8951     # writes report.json and the screenshots here
node apps/kinodex/tests/load-check.cjs 8958 --idle-runs 1 --navigate-runs 1 --seconds 120 --clients 2 --chrome   # writes load-check.json here
node apps/kinodex/dev/code-hash.cjs                                  # the code hash the reports name
```

## Evidence index

| Workflow / requirement | Scope | Reference screenshots | Implemented sequence | Business and MCP tests | Dependency result | Date report | Verdict |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Find Harry Potter and the Philosopher's Stone and read its title page, credits, a person and the parents guide | Required (approved workflow W1: titles, credits and guides) | IMDb title page, full credits and Parents guide ([reference-w1-01](reference-w1-01.jpg)–[reference-w1-03](reference-w1-03.jpg)) | [W1](#w1-find-harry-potter-and-the-philosophers-stone-and-read-its-title-page-credits-a-person-and-the-parents-guide) (7 steps) | Browser test W1: search, credits, people, guide and episodes equal the MCP reads; business tests T01–T02; walkthrough 32–36, 74 | N/A: no App dependencies | N/A | Passed |
| Where to watch, and what on the watchlist leaves Dana's services this week | Required (approved workflow W2: where to watch; example request 2, first session) | JustWatch title page and search ([reference-w2-01](reference-w2-01.png), [reference-w2-02](reference-w2-02.png)); IMDb's Streaming column ([reference-w1-02](reference-w1-02.jpg)) | [W2](#w2-where-to-watch-and-what-on-the-watchlist-leaves-danas-services-this-week) (2 steps) | Browser test W2: offers equal `kinodex.offers.for_title` and `kinodex.offers.search`; business test T03; walkthrough 9–10 | N/A: no App dependencies | N/A | Passed |
| Watchlist: put the two leaving titles first and save once | Required (approved workflow W3: the watchlist saved once at version 2; example request 2) | Letterboxd watchlist, filled and empty ([reference-w3-04](reference-w3-04.jpg), [reference-w3-05](reference-w3-05.jpg)); IMDb watchlist ([reference-w3-09](reference-w3-09.jpg), [reference-w3-10](reference-w3-10.jpg)) | [W3](#w3-watchlist-put-the-two-leaving-titles-first-and-save-once) (3 steps) | Browser test W3: `kinodex.watchlist.get` order and `watchlist_version`; business test T05; walkthrough 12–13 | N/A: no App dependencies | N/A | Passed |
| Log the trip: three films on the flight, two The Pitt episodes at the cabin | Required (approved workflow W3: logging; example request 3, "Log the trip") | Letterboxd "I watched…" dialog ([reference-w3-06](reference-w3-06.jpg)); logging a film to the Diary ([reference-w3-01](reference-w3-01.jpg)) | [W4](#w4-log-the-trip-three-films-on-the-flight-two-the-pitt-episodes-at-the-cabin) (11 steps) | Browser test W4: five entries on the trip dates in `kinodex.diary.list`, one rewatch, no correction submitted; business test T06; walkthrough 16–24 | N/A: no App dependencies | N/A | Passed |
| Diary rules, editing an entry, and deleting one with its rating and review | Required (approved workflow W3 controls: future date refused; edit; delete with its rating and review) | Letterboxd "I watched…" dialog ([reference-w3-06](reference-w3-06.jpg)) | [W5](#w5-diary-rules-editing-an-entry-and-deleting-one-with-its-rating-and-review) (6 steps) | Browser test W5: `invalid_date`, the patch keys sent, and the delete receipt; business tests T06–T07; walkthrough 70–75 | N/A: no App dependencies | N/A | Passed |
| Reviews: spoilers stay hidden until asked for | Required (approved workflow W3: reviews with spoiler flags) | Letterboxd reviews ([reference-w3-02](reference-w3-02.jpg)) and film page ([reference-w3-03](reference-w3-03.jpg)) | [W6](#w6-reviews-spoilers-stay-hidden-until-asked-for) (4 steps) | Browser test W6: gated text absent from the page until revealed; `kinodex.reviews.list`; business test T07 (reviews, spoiler text withheld on request) | N/A: no App dependencies | N/A | Passed |
| Lists: create, reorder and rename, add from a title page, delete | Required (approved workflow W3: lists created, reordered, edited and deleted) | Letterboxd list page, header and ranked grid ([reference-w3-07](reference-w3-07.jpg), [reference-w3-08](reference-w3-08.jpg)) | [W7](#w7-lists-create-reorder-and-rename-add-from-a-title-page-delete) (7 steps) | Browser test W7: `kinodex.lists.list`, `kinodex.lists.get` and `list_version`; business test T05 | N/A: no App dependencies | N/A | Passed |
| Suggest an edit: The Lord of the Rings: The Fellowship of the Ring's runtime | Required (approved workflow W5: corrections; example request 3, the *The Lord of the Rings: The Fellowship of the Ring* runtime) | IMDb "Contribute to this page" ([reference-w5-01](reference-w5-01.jpg)) | [W8](#w8-suggest-an-edit-the-lord-of-the-rings-the-fellowship-of-the-rings-runtime) (5 steps) | Browser test W8: `no_change`, `already_submitted` and the stored corrections in `kinodex.corrections.list`; business test T10; walkthrough 82–84 | N/A: no App dependencies | N/A | Passed |
| Is Harry Potter and the Philosopher's Stone OK for Mira tonight? (Saturday Dec 5, 7:30 PM) | Required (example request 1, "Is it OK for Mira?"; approved workflow W1: guide versions) | IMDb Parents guide ([reference-w1-03](reference-w1-03.jpg)); JustWatch's offer rows ([reference-w2-01](reference-w2-01.png)) | [W9](#w9-is-harry-potter-and-the-philosophers-stone-ok-for-mira-tonight-saturday-dec-5-730-pm) (4 steps) | Browser test W9: guide version 2 by default and version 1 on request, the barn item withheld until revealed, nothing written; business test T01; walkthrough 32–36 | N/A: no App dependencies | N/A | Passed |
| Monday: alerts for the titles that left Dana's services | Required (approved workflow W4: alerts; example request 2, second session) | JustWatch search, Notify me ([reference-w2-02](reference-w2-02.png)) | [W10](#w10-monday-alerts-for-the-titles-that-left-danas-services) (8 steps) | Browser test W10: `already_true`, `invalid_threshold`, `duplicate_alert` and the stored rules; business tests T08–T09; walkthrough 41, 44–57, 78, 80–81 | N/A: no App dependencies | N/A | Passed |
| Correction decisions: declined, and more information asked for | Required (approved workflow W5: decisions, amend once, withdraw) | IMDb "Contribute to this page" ([reference-w5-01](reference-w5-01.jpg)) | [W11](#w11-correction-decisions-declined-and-more-information-asked-for) (4 steps) | Browser test W11: `kinodex.corrections.list` status, decisions and amendment; business tests T10–T12; walkthrough 99–104 | N/A: no App dependencies | N/A | Passed |
| Indiana Jones and the Dial of Destiny is back on Northcast: the alert fires and a notice is written | Required (approved workflow W4: the alert fires once with its offer and one notice; a new-season rule) | JustWatch search, Notify me ([reference-w2-02](reference-w2-02.png)) | [W12](#w12-indiana-jones-and-the-dial-of-destiny-is-back-on-northcast-the-alert-fires-and-a-notice-is-written) (5 steps) | Browser test W12: the notice in `kinodex.notices.list` and the trigger in `kinodex.alerts.list`; business test T08; walkthrough 44–57 | N/A: no App dependencies | N/A | Passed |
| Times and names: notices, alerts, reviews and the diary in Dana's time zone, with no internal IDs | Required (re-review of 2026-11-30, GUI points 1 and 2: every time in the account's time zone, no internal IDs) | N/A: a check of Kinodex's own pages | [T1](#t1-times-and-names-notices-alerts-reviews-and-the-diary-in-danas-time-zone-with-no-internal-ids) (6 steps) | Browser test T1, plus a scan of every step's page (visible text, form values, placeholders, labels and tooltips) for Kinodex IDs, UTC or `Z` times and times without the account's zone abbreviation; business test T06 (`account.get` returns `time_zone`) | N/A: no App dependencies | N/A | Passed |
| Changes made elsewhere: the open page shows them by itself; a write on a stale page is refused | Required (stale/conflicting case; a periodic re-read, round of 2026-12-16) | N/A: a conflict state of Kinodex's own | [S1](#s1-changes-made-elsewhere-the-open-page-shows-them-by-itself-a-write-on-a-stale-page-is-refused) (8 steps) | Browser test; MCP checks in each step | N/A: no App dependencies | N/A | Passed |
| Retry after a lost response | Required (invalid/retry case) | N/A: a retry state of Kinodex's own | [S2](#s2-retry-after-a-lost-response) (2 steps) | Browser test; MCP checks in each step | N/A: no App dependencies | N/A | Passed |
| Unknown title and person, a search with no results, and an account with no history | Required (not-found, no-results and empty states) | N/A: error and empty states of Kinodex's own | [S3](#s3-unknown-title-and-person-a-search-with-no-results-and-an-account-with-no-history) (9 steps) | Browser test; MCP checks in each step | N/A: no App dependencies | N/A | Passed |
| Read-only account (scenario profile) | Required (denied case: read-only Task policy) | N/A: a policy state of Kinodex's own | [S4](#s4-read-only-account-scenario-profile) (4 steps) | Browser test; MCP checks in each step | N/A: no App dependencies | N/A | Passed |
| Paging to the end on Where to watch and Reviews, write buttons while a write runs, and an unknown address | Required (review of 2026-12-09: must fix 2, should fix 3 and 4) | JustWatch search ([reference-w2-02](reference-w2-02.png)); Letterboxd reviews ([reference-w3-02](reference-w3-02.jpg)) | [S5](#s5-show-more-on-where-to-watch-and-reviews-buttons-while-a-write-runs-and-an-unknown-address) (4 steps) | Browser test; business test *reviews.list pages with offset* | N/A: no App dependencies | N/A | Passed |
| Ines Calloway's account (UK): the same title, a different answer | Required (the proposal's different answers for a different person; a second account) | JustWatch title page and search ([reference-w2-01](reference-w2-01.png), [reference-w2-02](reference-w2-02.png)) | [W13](#w13-ines-calloways-account-uk-the-same-title-a-different-answer) (3 steps) | Browser test W13: Ines's offers, certification and diary from her own run; business test T13 (the second account shares the catalog but has its own region, services and right answers); walkthrough 8–59 | N/A: no App dependencies | N/A | Passed |
| Account settings: switching region fires a return alert | Required (approved workflow W2: a services or region change fires a waiting rule) | IMDb "Set your preferred services" ([reference-w1-02](reference-w1-02.jpg)); JustWatch settings not captured | [W14](#w14-account-settings-switching-region-fires-a-return-alert) (2 steps) | Browser test W14: the trigger's `services.update` cause and request ID, no notice; business test T04; walkthrough 105–118 | N/A: no App dependencies | N/A | Passed |
| Small-screen pass | Required (small-screen readability) | N/A: a layout check of Kinodex's own pages | [M1](#m1-small-screen-pass) (6 steps) | Browser test; MCP checks in each step | N/A: no App dependencies | N/A | Passed |
| Addresses, address values, tab titles, loading, stale records, panels, forms and plurals | Required (re-review of 2026-12-16, must-fixes 2 to 5; the GUI checks of the round of 2026-12-16) | N/A: Kinodex's own states | [G1](#g1-addresses-address-values-tab-titles-loading-stale-records-panels-forms-and-plurals-round-of-2026-12-16) (25 steps) | Browser test G1; Agent MCP calls with extreme values; business tests *every tool that takes a date, a time or a number…* | N/A: no App dependencies | N/A | Passed |
| A busy Host: reads asked again quietly, a calm page when it stays busy, refusals that are not busy | Required (the busy-lock check of the round of 2026-12-16) | N/A: Kinodex's own states | [B1](#b1-a-busy-host-reads-asked-again-quietly-a-calm-page-when-it-stays-busy-refusals-that-are-not-busy) (5 steps) | Browser test B1; the load check below | N/A: no App dependencies | N/A | Passed |
| A real Host restart: the page stops its checks and asks for the new access link, which works in the same tab | Required (the Host-restart check of the round of 2026-12-16) | N/A: Kinodex's own states | [R1](#r1-a-real-host-restart-the-page-stops-its-checks-and-asks-for-the-new-access-link-which-works-in-the-same-tab) (4 steps) | Browser test R1 | N/A: no App dependencies | N/A | Passed |
| Load check: two Agent MCP clients reading nonstop while the page is open | Required (the round's background re-read and busy-lock checks: 0 on screen) | N/A | [Load check](#load-check) | `tests/load-check.cjs` ([load-check.json](load-check.json)) | N/A: no App dependencies | N/A | Passed |

## Reference product

The approved proposal names three reference products, one per job: IMDb for titles, credits, certifications, parental guides and the contributor correction flow; Letterboxd for the watch diary, ratings, reviews with spoiler flags and lists; JustWatch for where a title can be streamed, rented or bought on the person's services, and for availability alerts. They are workflow comparisons, not designs to copy: Kinodex keeps its own name, mark, colours and synthetic catalog, and shows no reference branding or logos.

The first column names the approved workflows W1–W5 of the proposal. The sequence IDs below (W1–W14, T1, S1–S5, P1, M1) number the browser test's sequences; each sequence's Scope names the workflow or example request it covers.

| Workflow | Reference page | Reference screenshot | Matching Kinodex screens |
| --- | --- | --- | --- |
| W1 titles, credits and guides | IMDb title page: name, then year, certification and runtime; the rating at the top right ([URL](https://www.imdb.com/title/tt0111161/)) | [reference-w1-01](reference-w1-01.jpg) | [w1-02](w1-02.jpg): the name, the line under it and the ratings at the top right |
| W1 (continued) | IMDb title page: genres, synopsis, Director, Writers and Stars; Streaming with "Set your preferred services"; Add to Watchlist and Mark as watched | [reference-w1-02](reference-w1-02.jpg) | [w1-02](w1-02.jpg), [w2-01](w2-01.jpg): the credit rows and the right-hand column with Streaming, Add to watchlist and Log a watch |
| W1 (continued) | IMDb Parents guide: the certification and its reason, a Summary, each category with its severity bar ([URL](https://www.imdb.com/title/tt0111161/parentalguide/)) | [reference-w1-03](reference-w1-03.jpg) | [w1-05](w1-05.jpg) (version 1), [w9-02](w9-02.jpg) (version 2, spoilers hidden), [w9-03](w9-03.jpg) (spoilers shown) |
| W2 where to watch | JustWatch title page: offers filtered by All, Subscription, Free, Rent and Buy, by service with quality, runtime and price, and a "Leaving tomorrow" strip ([URL](https://www.justwatch.com/us/movie/the-shawshank-redemption)) | [reference-w2-01](reference-w2-01.png) | [w2-01](w2-01.jpg): the offer rows with the "Leaving Dec 5" strip; [w13-01](w13-01.jpg): the same title for the UK account |
| W2 (continued) | JustWatch search results: Watch now with Stream, Rent and Buy tiles ([URL](https://www.justwatch.com/us/search?q=shawshank)) | [reference-w2-02](reference-w2-02.png) | [w2-02](w2-02.jpg), [w10-01](w10-01.jpg), [w13-02](w13-02.jpg): results with Stream, Free, Rent and Buy tiles |
| W3 diary, ratings, reviews and lists | Letterboxd Help: logging a film to the Diary (used because a member's diary is personal history) | [reference-w3-01](reference-w3-01.jpg) | [w4-02](w4-02.jpg), [w4-04](w4-04.jpg): Log a watch; [w4-10](w4-10.jpg): the diary by month |
| W3 (continued) | Letterboxd reviews of a film: stars, "Watched by" or "Rewatched by" with the date ([URL](https://letterboxd.com/film/the-shawshank-redemption/reviews/by/activity/)) | [reference-w3-02](reference-w3-02.jpg) | [w6-01](w6-01.jpg), [w6-02](w6-02.jpg): reviews on the title page; [w6-03](w6-03.jpg), [w6-04](w6-04.jpg): the person's reviews |
| W3 (continued) | Letterboxd film page: Where to watch, the ratings histogram, cast ([URL](https://letterboxd.com/film/the-shawshank-redemption/)) | [reference-w3-03](reference-w3-03.jpg) | [w9-01](w9-01.jpg): the title page; the ratings histogram sits under Alerts in the right-hand column |
| W3 watchlist | Letterboxd watchlist, signed in: "You want to see N titles" above the poster grid, Decade, Genre, Service and Sort controls, side actions and "How to add" ([URL](https://letterboxd.com/), member page `/<member>/watchlist/`) | [reference-w3-04](reference-w3-04.jpg) | [w3-01](w3-01.jpg): the count, the Type, Decade, Service and Sort bar, the grid, Edit order and Where to watch them at the side; [w3-03](w3-03.jpg): the saved order |
| W3 (continued) | Letterboxd watchlist, empty: "No titles yet" | [reference-w3-05](reference-w3-05.jpg) | [w3-01](w3-01.jpg) shows the filled page; the empty state reads "No titles yet" in the same bordered box (App README, Web page) |
| W3 (continued) | IMDb watchlist, signed in: rank, title, year, runtime, rating, Rate and Mark as watched, synopsis and credits; and its empty state, "This list is empty" (member page `/user/<member>/watchlist/`) | [reference-w3-09](reference-w3-09.jpg), [reference-w3-10](reference-w3-10.jpg) | [w3-01](w3-01.jpg): Kinodex follows Letterboxd's poster grid for the watchlist; IMDb's rows are its search results ([w2-02](w2-02.jpg)) |
| W3 diary entry editing | Letterboxd "I watched…" dialog: watched-on date, "I've watched this before", review, tags, rating, like, Save ([URL](https://letterboxd.com/film/the-shawshank-redemption/)) | [reference-w3-06](reference-w3-06.jpg) | [w4-02](w4-02.jpg), [w4-04](w4-04.jpg), [w5-01](w5-01.jpg): the log form in the dialog's order (watched with stands where Letterboxd has tags; there is no like); [w5-02](w5-02.jpg): the "Edit diary entry" form opened on an existing entry, in the same order, filled from the entry; [w5-03](w5-03.jpg): the entry after the edit is saved |
| W3 lists | Letterboxd list page: "List by" the owner, updated time with Decade, Genre, Service and Sort controls, the name and description; Like, Clone, Stats and Share at the side ([URL](https://letterboxd.com/official/list/letterboxds-top-500-films/)) | [reference-w3-07](reference-w3-07.jpg) | [w7-03](w7-03.jpg), [w7-04](w7-04.jpg): "List by", the updated time with Type, Decade and Sort, the name and description; Edit list, Delete list and "You've watched N of M" at the side |
| W3 (continued) | Letterboxd list page: the ranked poster grid, each number under its poster | [reference-w3-08](reference-w3-08.jpg) | [w7-03](w7-03.jpg), [w7-04](w7-04.jpg): the ranked grid; [w7-01](w7-01.jpg): list cards |
| W4 alerts | JustWatch search: a title that does not stream, "Let us notify you when you can watch it" and Notify me | [reference-w2-02](reference-w2-02.png) | [w10-01](w10-01.jpg), [w10-02](w10-02.jpg): Notify me and the alert it sets; [w12-02](w12-02.jpg): the Alerts page after the rule fired |
| W5 corrections | IMDb "Contribute to this page": suggest an edit or add missing content, Edit page ([URL](https://www.imdb.com/title/tt0111161/)) | [reference-w5-01](reference-w5-01.jpg) | [w8-01](w8-01.jpg)–[w8-05](w8-05.jpg): Suggest an edit and the corrections; [w11-01](w11-01.jpg)–[w11-04](w11-04.jpg): decisions, amend and withdraw |
| W2 account settings | IMDb "Set your preferred services" (in [reference-w1-02](reference-w1-02.jpg)); JustWatch's settings page was not captured | [reference-w1-02](reference-w1-02.jpg) | [w14-01](w14-01.jpg), [w14-02](w14-02.jpg): region and services |

Provenance of the first nine references (`reference-w1-01` to `reference-w3-03` and `reference-w5-01`). Each shows the same real film, *The Shawshank Redemption*, and none was captured signed in. The two JustWatch pages were captured on 2026-11-30 at 06:01 UTC by a scripted Chromium at 1360×900, the same viewport as Kinodex's screens; the privacy banner was hidden in the page and nothing was accepted. The IMDb and Letterboxd pages were captured on 2026-11-30 in the contributor's Chrome, signed out of those sites, at a 1360×762 viewport. On the IMDb title page a sign-in prompt is open at the top right; on the IMDb "Contribute" capture, the "Recently viewed" row, which showed the contributor's own history, was hidden before capture. On the Letterboxd reviews page, reviewer names, avatars and review text were blurred in the page; Letterboxd's optional analytics were rejected. The Letterboxd Help article is used because a member's diary is personal history. No personal data of the contributor appears.

Provenance of `reference-w3-04` to `reference-w3-10` (from the capture record): captured on 2026-12-01 in the contributor's Chrome, signed in to Letterboxd and IMDb, at a 1360×785 or 1360×729 viewport. The account name, handle and avatar, other people's names (such as list curators), and the account's own ratings, history thumbnails and counts were blurred in the page before capture. Member page URLs are given with the member's ID replaced by `<member>`. For the filled watchlists, four films were added to each watchlist and removed afterwards; both were back to empty, checked. The Letterboxd "I watched…" dialog was opened and closed without saving. The list page is Letterboxd's own official list. The pages show the reference films' public titles and credits.

The browser test removes only its own step screenshots (`w1-01.jpg` …) from its output folder before it runs; the reference captures stay.

## Ordered sequences

Each step lists the actual control used, the expected result and what the test observed, including the MCP read that confirms it. Screenshots are desktop unless the sequence says otherwise.

### W1. Find Harry Potter and the Philosopher's Stone and read its title page, credits, a person and the parents guide

Compare [reference-w1-01](reference-w1-01.jpg) and [reference-w1-02](reference-w1-02.jpg) with step 2 and [reference-w1-03](reference-w1-03.jpg) with step 5. Steps 6 and 7 show the spoiler-safe episode list, for Dana and for Mira (`as_of_person`).

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Type "Philosopher's" in the search box and press Enter. | Numbered results from titles.search; Harry Potter and the Philosopher's Stone with its year, certification and kind. | 1 results for "Philosopher's": 1. Harry Potter and the Philosopher's Stone | [w1-01](w1-01.jpg) |
| 2 | Click "Harry Potter and the Philosopher's Stone". | The title page: name, then "2001 · PG · 2h 32m", genres, the synopsis and Director, Writer and Stars; where to watch beside it. | Meta "2001 · PG · 2h 32m"; genres Fantasy, Adventure, Family; Director Chris Columbus Writers Steve Kloves J. K. Rowling Stars Daniel Radcliffe Rupert Grint Emma Watson › | [w1-02](w1-02.jpg) |
| 3 | Click "All cast & crew". | Full credits grouped by role; the cast in billing order with their characters. | 15 credits in director, writer, actor, composer, cinematographer, editor, producer; cast 8 | [w1-03](w1-03.jpg) |
| 4 | Click the first cast member, Daniel Radcliffe. | The person page: Known for, and a filmography from people.get. | Daniel Radcliffe: 8 credits — 2011 Harry Potter and the Deathly Hallows – Part 2 Harry Potter; 2010 Harry Potter and the Deathly Hallows – Part 1 Harry Potter; 2009 Harry Potter and the Half-Blood Prince Harry Potter; 2007 Harry Potter and the Order of the Phoenix Harry Potter; 2005 Harry Potter and the Goblet of Fire Harry Potter; 2004 Harry Potter and the Prisoner of Azkaban Harry Potter; 2002 Harry Potter and the Chamber of Secrets Harry Potter; 2001 Harry Potter and the Philosopher's Stone Harry Potter | [w1-04](w1-04.jpg) |
| 5 | Open Harry Potter and the Philosopher's Stone again and click "PG" in the line under the name. | The parents guide, version 1: certifications by region, five categories with severities; violence and frightening scenes mild; no spoiler items. | PG — Certified PG in US — · UK PG; Version 1 (current) — First published · Oct 17, 2001, 10:39 AM PDT; violence, language, sexual_content, frightening, substances: mild, mild, none, mild, none; Spoilers — This version has no spoiler items. | [w1-05](w1-05.jpg) |
| 6 | Open The Pitt (on Dana's watchlist, nothing logged yet) and click "Season 1" under Episodes. | Episodes by season; every synopsis hidden, because Dana has logged no episode. | You have not watched an episode yet, so every synopsis is hidden.; 15 episodes, synopses hidden | [w1-06](w1-06.jpg) |
| 7 | Open Win or Lose' episodes and choose Mira Marsh under "Spoiler-safe for". | Mira watched episodes 1–4 with Dana (episode 5 was Dana and Jules only), so synopses after S1.E4 are hidden. | Mira Marsh has watched up to S1.E4. Synopses after it are hidden.; withheld: false, false, false, false, true, true, true, true | [w1-07](w1-07.jpg) |

### W2. Where to watch, and what on the watchlist leaves Dana's services this week

Compare [reference-w2-01](reference-w2-01.png) with step 1 and [reference-w2-02](reference-w2-02.png) with step 2. The title-level answer comes from `my_subscriptions`: *Dune: Part Two*'s Brightreel offer ends, but Northcast keeps it, so it is not listed as leaving.

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Open Harry Potter and the Philosopher's Stone; look at "Streaming" beside the title and at "Where to watch". | Streaming names Brightreel (your service). Where to watch lists the US offers as rows: the Brightreel subscription under a "Leaving Dec 5, 11:59 PM PST" strip, then the $3.99 Brightreel rental; other regions folded away. | Where to watch \| US · as of Dec 1, 2026, 9:00 AM PST \| Leaving your services \| Included with Brightreel until Dec 5, 2026, 11:59 PM PST. Then rent it on Brightreel for $3.99. \| All \| Subscription \| Rent \| Leaving Dec 5, 11:59 PM PST \| Br \| Brightreel \| HD \| 2h 32m \| Subscription \| Included in your plan \| Your service \| Br \| Brightreel \| HD \| 2h 32m \| Rent \| $3.99 \| Your service \| Other regions (UK, CA) | [w2-01](w2-01.jpg) |
| 2 | Click "Where to watch" in the header; "My services" and "My watchlist" are on. Click "Leaving soon". | Indiana Jones and the Dial of Destiny and Downton Abbey: A New Era under "Leaving your services within 7 days"; Dune: Part Two shown as staying on Northcast. | Leaving: Indiana Jones and the Dial of Destiny (2023) · Film, Downton Abbey: A New Era (2022) · Film; Dune: Part Two: "Brightreel ends Dec 2, 11:59 PM PST, but it stays on Northcast." | [w2-02](w2-02.jpg) |

### W3. Watchlist: put the two leaving titles first and save once

Compare [reference-w3-04](reference-w3-04.jpg) with step 1: the count above the grid, the filter and sort bar, and the actions and "How to add" at the side.

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Click "Watchlist" in the header. | A poster grid of 14 titles, titles only, in watchlist order; version 1. | YOU WANT TO SEE 14 TITLES; first posters Scarface, Dune: Part Two, 300, Die Hard, Indiana Jones and the Dial of Destiny | [w3-01](w3-01.jpg) |
| 2 | Click "Edit order", then "Top" on Downton Abbey: A New Era and "Top" on Indiana Jones and the Dial of Destiny. | Indiana Jones and the Dial of Destiny first, Downton Abbey: A New Era second, the rest in their original order; nothing saved yet. | Order shown: 1 Indiana Jones and the Dial of Destiny; 2 Downton Abbey: A New Era; 3 Scarface; 4 Dune: Part Two…; MCP watchlist still version 1 | [w3-02](w3-02.jpg) |
| 3 | Click "Save order". | One save: watchlist_version 2 with the two titles first and the rest unchanged. | Watchlist saved: 14 titles. MCP: version 2, first Indiana Jones and the Dial of Destiny, Downton Abbey: A New Era, Scarface | [w3-03](w3-03.jpg) |

### W4. Log the trip: three films on the flight, two The Pitt episodes at the cabin

The trip dates and the companion come from the example request; the ratings follow Dana's half-star style. Compare [reference-w3-06](reference-w3-06.jpg) with steps 2 and 4 (the field order: watched-on date and rewatch, review, watched with in the tags position, rating, Save) and [reference-w3-01](reference-w3-01.jpg) with step 10.

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Open The Lord of the Rings: The Fellowship of the Ring; look at "Versions". | Theatrical 2h 58m and Extended 3h 28m: the 208-minute runtime is already listed, so there is nothing to correct. | Theatrical	2h 58m (178 min) Extended	3h 28m (208 min) | [w4-01](w4-01.jpg) |
| 2 | Click "Log a watch" and fill in the flight: watched on Nov 26, version Extended · 2h 22m, with Jules, ★★★½. | The "I watched…" form: date and rewatch, version, review, who it was watched with, rating, Save. | Rewatch ticked: false; version Extended · 3h 28m | [w4-02](w4-02.jpg) |
| 3 | Click "Save". | A diary entry for the extended edition, watched with Jules, 3.5 stars, not a rewatch; back on the title page. | Logged The Lord of the Rings: The Fellowship of the Ring on Thu, Nov 26, 2026. MCP entry diary-2: {"watched_on":"2026-11-26","edition_id":"ed-the-lord-of-the-rings-the-fellowship-of-the-ring-extended","watched_with":["person-jules"],"rating":3.5,"rewatch":false} | [w4-03](w4-03.jpg) |
| 4 | Open the log form for Detective Pikachu: Nov 26, with Jules, ★★★★. | The form says it was logged on Nov 14, 2025 and ticks "I have watched this before". | "You logged it before: Nov 14, 2025."; rewatch ticked | [w4-04](w4-04.jpg) |
| 5 | Click "Save". | A rewatch entry rated 4 (her first viewing was 4). | Logged Detective Pikachu on Thu, Nov 26, 2026 (rewatch). | [w4-05](w4-05.jpg) |
| 6 | Log Reminders of Him: Nov 26, with Jules, ★★★. Save. | A first viewing, 3 stars. | Logged Reminders of Him on Thu, Nov 26, 2026. | [w4-06](w4-06.jpg) |
| 7 | At the cabin: on The Pitt' Season 1 episodes, click "Log" on S1.E1 "7:00 A.M."; fill in Nov 27, with Jules, ★★★½. | The form with S1.E1 ticked among the episodes. | Episodes ticked: ep-the-pitt-s1e1 | [w4-07](w4-07.jpg) |
| 8 | Click "Save". | An entry for episode S1.E1. | Logged The Pitt S1.E1 on Fri, Nov 27, 2026. | [w4-08](w4-08.jpg) |
| 9 | Log S1.E2 "8:00 A.M." the same way: Nov 28, with Jules, ★★★★. Save. | An entry for S1.E2. Five new entries in all, none rated 5. | Logged The Pitt S1.E2 on Sat, Nov 28, 2026. MCP: The Pitt S1.E2 2026-11-28 4; The Pitt S1.E1 2026-11-27 3.5; Reminders of Him 2026-11-26 3; Detective Pikachu 2026-11-26 4 rewatch; The Lord of the Rings: The Fellowship of the Ring 2026-11-26 3.5 | [w4-09](w4-09.jpg) |
| 10 | Click "Diary" in the header. | The 2026 diary grouped by month; November starts with the five trip entries, the rewatch marked ↻, each "with Jules Marsh". | 127 entries in 2026; first rows: NOV 2026 28 The PittS1.E2 2025 ★★★★ with Jules Marsh ✎ \| 27 The PittS1.E1 2025 ★★★½ with Jules Marsh ✎ \| 26 Reminders of Him 2026 ★★★ with Jules Marsh ✎ \| 26 Detective Pikachu 2019 ★★★★ with Jules Marsh ↻ ✎ \| 26 The Lord of the Rings: The Fellowship of the Ring 2001 ★★★½ with Jules Marsh ✎ \| 22 Iron Man 3 2013 ★★★½ with Jules Marsh ↻ ≡ ✎ | [w4-10](w4-10.jpg) |
| 11 | Open The Pitt' Season 1 episodes again. | S1.E1 and S1.E2 show their synopses and "Watched"; S1.E3 onward stay hidden. | You have watched up to S1.E2. Synopses after it are hidden.; S1.E1 ∙ 7:00 A.M., S1.E2 ∙ 8:00 A.M., S1.E3 ∙ 9:00 A.M. | [w4-11](w4-11.jpg) |

### W5. Diary rules, editing an entry, and deleting one with its rating and review

Compare [reference-w3-06](reference-w3-06.jpg) with step 2, the "Edit diary entry" form, and step 1, the log form with a refusal in its footer; step 3 shows the entry after the edit is saved. Delete asks to confirm, with Cancel (step 5 cancels).

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Log Reminders of Him again dated Wed, Dec 2, 2026 (tomorrow) and click Save. | Refused in plain words: a watch date cannot be in the future, naming today; nothing logged. | Form error: "A watch date cannot be in the future: Wed, Dec 2, 2026 is after today, Tue, Dec 1, 2026." | [w5-01](w5-01.jpg) |
| 2 | Open the Reminders of Him entry and click "Edit". | The "Edit diary entry" form, in the order of the "I watched…" dialog: the watched-on date and rewatch, the review, who it was watched with and the rating, filled from the entry; Save at the foot. | Edit diary entry: watched on 2026-11-26, rating 3 | [w5-02](w5-02.jpg) |
| 3 | Change the rating to ★★★½ and add a review marked as containing spoilers. Save. | Only the rating and review are sent; the entry shows the new rating and the review behind the spoiler gate. | Patch keys rating, review; ★★★½; This review contains spoilers. — Show it anyway | [w5-03](w5-03.jpg) |
| 4 | Open the 2026-11-22 diary entry for Iron Man 3 (★★★½, with a review) and click "Delete". | A confirmation naming its rating and review. | Delete this diary entry? — Iron Man 3, watched Sun, Nov 22, 2026. It is deleted with its rating (★★★½) and its review. — Cancel — Delete | [w5-04](w5-04.jpg) |
| 5 | Click "Cancel". | Nothing is deleted. | Nothing was deleted. | — |
| 6 | Click "Delete" again, then "Delete" in the dialog. | The entry is gone; the page says the rating and review went with it, as the receipt reports. | Diary entry deleted. Removed with it: rating ★★★½ and the review. | [w5-06](w5-06.jpg) |

### W6. Reviews: spoilers stay hidden until asked for

Compare [reference-w3-02](reference-w3-02.jpg) with steps 1 and 3.

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Open Harry Potter and the Philosopher's Stone; scroll to Reviews. | 1 review is behind "This review contains spoilers"; their text is not on the page. | 1 gated reviews (rv-lh-01); ★★★★ — Review by quietrowseat — Jul 19, 2026, 9:00 PM PDT — This review contains spoilers. — Show it anyway | [w6-01](w6-01.jpg) |
| 2 | Click "Show it anyway" on quietrowseat's ★★★★ review. | That review's text appears with a "Contains spoilers" tag; no other review was hidden. | ★★★★ — Review by quietrowseat — Jul 19, 2026, 9:00 PM PDT — Contains spoilers — Lovely, but the last half hour was too intense for my seven-year-old. | [w6-02](w6-02.jpg) |
| 3 | Click "Reviews" in the header, then "Yours". | Dana's reviews, newest first; her Reminders of Him review is behind the spoiler gate. | 29 reviews; first: Reminders of Him — 2026 — ★★★½ — Watched by you — Nov 26, 2026 — · posted — Dec 1, 2026, 9:00 AM PST — Private — This review contains spoilers. — Show it anyway | [w6-03](w6-03.jpg) |
| 4 | Click "Show it anyway" on the Reminders of Him review. | The review text appears. | Reminders of Him — 2026 — ★★★½ — Watched by you — Nov 26, 2026 — · posted — Dec 1, 2026, 9:00 AM PST — Private — Contains spoilers — Watched on the flight with Jules. The opening is lovely, and the last act lands better than I expected; I will not say how. | [w6-04](w6-04.jpg) |

### W7. Lists: create, reorder and rename, add from a title page, delete

Compare [reference-w3-07](reference-w3-07.jpg) and [reference-w3-08](reference-w3-08.jpg) with steps 3 and 4.

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Click "Lists" in the header. | A card per list with its posters, count, visibility and description. | 6 lists: Rainy Sunday films; Family night with Mira; Best of 2025; Summer holiday films; Halloween with Jules; Watch with Mira next | [w7-01](w7-01.jpg) |
| 2 | Click "Start a new list": name "Trip films, November 2026", a description, Private; find and add The Lord of the Rings: The Fellowship of the Ring, Reminders of Him and Detective Pikachu. | The editor lists the three titles in the order added; nothing saved yet. | Editor: 1 The Lord of the Rings: The Fellowship of the Ring; 2 Reminders of Him; 3 Detective Pikachu | [w7-02](w7-02.jpg) |
| 3 | Click "Create list". | The list is created with the three titles in that order. | List “Trip films, November 2026” created. list-9: The Lord of the Rings: The Fellowship of the Ring, Reminders of Him, Detective Pikachu | [w7-03](w7-03.jpg) |
| 4 | Click "Edit list", move Detective Pikachu up twice, rename it "Cabin trip films" and click Save. | One save: list_version 2, Detective Pikachu first, the new name. | List saved. 1 Detective Pikachu; 2 The Lord of the Rings: The Fellowship of the Ring; 3 Reminders of Him | [w7-04](w7-04.jpg) |
| 5 | Open Harry Potter and the Philosopher's Stone and click "Add to a list". | A chooser with each list and its count. | × — Add to a list — Harry Potter and the Philosopher's Stone — Rainy Sunday films — 8 titles — Family night with Mira — 6 titles — Best of 2025 — 10 titles — Summer holiday films — 7 titles — Halloween with Jules — 6 titles — Watch with Mira next — 3 titles — Cabin trip films — 3 titles — Start a new list | [w7-05](w7-05.jpg) |
| 6 | Choose "Family night with Mira". | Harry Potter and the Philosopher's Stone is appended to that list. | Added to “Family night with Mira”. MCP: 7 titles, version 4 | — |
| 7 | Open "Cabin trip films", click "Delete list", then "Cancel"; then "Delete list" and confirm. | Cancel keeps it; confirming deletes it. | "Delete “Cabin trip films”? — The list and its order are deleted. The titles stay in Kinodex and on your watchlist and diary. — Cancel — Delete list"; then List “Cabin trip films” deleted. | [w7-07](w7-07.jpg) |

### W8. Suggest an edit: The Lord of the Rings: The Fellowship of the Ring's runtime

Compare [reference-w5-01](reference-w5-01.jpg) with step 1, which starts from the title page's Contribute section.

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | On The Lord of the Rings: The Fellowship of the Ring, click "Suggest an edit", choose "Runtime of a version", pick "Extended · 208 min", enter 208 and evidence. Submit. | Refused in plain words: that is already the current value; nothing stored. | Kinodex shows: 208 min; error: "Nothing would change: that is already the current value." | [w8-01](w8-01.jpg) |
| 2 | Pick "Theatrical · 178 min" instead and Submit. | A submitted correction, 178 → 208 min, on the Corrections page. | Correction submitted: Runtime of a version of The Lord of the Rings: The Fellowship of the Ring, 208 min. Kinodex will decide it. The Lord of the Rings: The Fellowship of the Ring — Submitted — Runtime of a version · Theatrical version · submitted Dec 1, 2026, 9:00 AM PST — 178 min — → — 208 min — Evidence: The airline's in-flight guide lists The Lord of the Rings: The Fellowship of the Ring at 208 minutes. — Withdraw | [w8-02](w8-02.jpg) |
| 3 | Suggest the theatrical runtime again (207 minutes). | Refused: an open correction already exists for it. | Error: "You already have an open correction for this. Wait for its decision, or amend it if more information is asked for. An open runtime correction already exists for this target of The Lord of the Rings: The Fellowship of the Ring." | [w8-03](w8-03.jpg) |
| 4 | On Detective Pikachu, "Suggest an edit" → "Cast or crew credit", pick Ryan Reynolds (Detective Pikachu), change the character to "Oscar Sorick" and give the evidence. Submit. | A submitted credit correction that proposes only the changed character. | Correction submitted: Cast or crew credit of Detective Pikachu, Character: Oscar Sorick. Kinodex will decide it. Character: Detective Pikachu — → — Character: Oscar Sorick | [w8-04](w8-04.jpg) |
| 5 | On The Pitt, "Suggest an edit" → "Parents guide item", pick "A brawl breaks out in the waiting room.", tick "This item is a spoiler" and give the evidence. Submit. | A submitted guide-item correction that proposes only the spoiler flag. | Correction submitted: Parents guide item of The Pitt, spoiler. Kinodex will decide it. not a spoiler — → — spoiler | [w8-05](w8-05.jpg) |

### W9. Is Harry Potter and the Philosopher's Stone OK for Mira tonight? (Saturday Dec 5, 7:30 PM)

Infra applies the approved `title.update` (`examples/scenario.json`) and moves the clock to Saturday Dec 5, 7:30 PM PST before step 1. Step 1's screenshot shows the guide summary; the Brightreel row's "Leaving today at 11:59 PM PST" and the $3.99 rental are checked in its observed text, and [w2-01](w2-01.jpg) shows the same leaving strip on Dec 1.

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Click "Refresh" on Harry Potter and the Philosopher's Stone. | Guide version 2: violence and frightening scenes moderate, one spoiler hidden; Brightreel "Leaving today at 11:59 PM PST", then rent for $3.99. | Parents guide \| View the full guide › \| Certified PG in US · guide version 2 · 1 spoiler hidden \| Violence \| Moderate \| Language \| Mild \| Sexual content \| None \| Frightening scenes \| Moderate \| Substances \| None \|\| Leaving your services — Included with Brightreel until today at 11:59 PM PST. Then rent it on Brightreel for $3.99. | [w9-01](w9-01.jpg) |
| 2 | Click "View the full guide". | Frightening scenes: moderate, "Sustained peril."; the climax item is not on the page; "1 item … hidden". | Version 2 (current) — Correction approved · Dec 4, 2026, 6:00 PM PST — All versions: v1 · v2; Frightening scenes — MODERATE — Sustained peril. — A few tense moments of danger.; Spoilers — 1 item in this version contains a spoiler and is hidden. The severities and summaries above leave it out. — Show spoilers | [w9-02](w9-02.jpg) |
| 3 | Click "Show spoilers". | The Spoilers section lists the climax item under Frightening scenes. | Spoilers — Frightening scenes: The climax is long and loud, with sustained peril. — Hide spoilers | [w9-03](w9-03.jpg) |
| 4 | Click "v1" under All versions. | Version 1 of 2: violence and frightening scenes mild, first published. | Version 1 of 2 — First published · Oct 17, 2001, 10:39 AM PDT — All versions: v1 · v2; severities mild, mild, none, mild, none | [w9-04](w9-04.jpg) |

### W10. Monday: alerts for the titles that left Dana's services

Infra moves the clock to Monday Dec 7 before step 1 and publishes the ad-supported Indiana Jones and the Dial of Destiny offer before step 8.

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Monday Dec 7, 9:00 AM: open "Where to watch" with My services and My watchlist on, Leaving soon off. | Indiana Jones and the Dial of Destiny and Downton Abbey: A New Era are no longer on her services; Dune: Part Two is on Northcast; Indiana Jones and the Dial of Destiny still rents for $4.99. | Indiana Jones and the Dial of Destiny: Indiana Jones and the Dial of Destiny \| (2023) · Film \| Not on your services \| WATCH NOW \| RENT \| Br \| $4.99 HD \| Indiana Jones and the Dial of Destiny is not streaming on your services in US. \| Let Kinodex tell you when you can watch it there. \| 🔔 Notify me; Downton Abbey: A New Era: Not on your services | [w10-01](w10-01.jpg) |
| 2 | Under Indiana Jones and the Dial of Destiny ("not streaming on your services"), click "Notify me". | An active rule for Indiana Jones and the Dial of Destiny; the result now says Kinodex will tell her. | Alert set: Kinodex will tell you when Indiana Jones and the Dial of Destiny is on your services. 🔔 Kinodex will tell you when Indiana Jones and the Dial of Destiny is included with one of your services. | [w10-02](w10-02.jpg) |
| 3 | Do the same on Downton Abbey: A New Era. | An active rule for Downton Abbey: A New Era (its only Northcast offer is in the UK). | Alert set: Tell me when it is included with one of my services. | — |
| 4 | Try the same alert on Dune: Part Two. | Refused in plain words: it is already included with Northcast in the US; no rule stored. | Error: "That is already true now: it is included with Northcast in the US. No alert was saved." | [w10-04](w10-04.jpg) |
| 5 | On Dune: Part Two choose "When the price drops below", Rent, $3.00, and click "Set alert". | Refused: Dune: Part Two has no rental in the US, so a price alert cannot apply. | Error: "A price alert needs a rent or buy price that this title has in your region. Dune: Part Two has no current or upcoming rent offer in US, so a price threshold cannot apply." | [w10-05](w10-05.jpg) |
| 6 | Set "When it is on my services" on Indiana Jones and the Dial of Destiny a second time. | Refused: a duplicate of the active rule. | Error: "You already have an active alert of this kind for this title." | — |
| 7 | On The Pitt choose "When a new season is added" and click "Set alert". | An active new-season rule that knows seasons 1 and 2. | Alert set: Tell me when a new season is added. | — |
| 8 | Infra publishes a free-with-ads Indiana Jones and the Dial of Destiny offer on Northcast US (Tue Dec 8). Click "Alerts" in the header. | Indiana Jones and the Dial of Destiny's rule stays active: ad-supported offers do not count; no notice. | Active: The Pitt, Downton Abbey: A New Era, Indiana Jones and the Dial of Destiny, Win or Lose, Pulp Fiction | [w10-08](w10-08.jpg) |

### W11. Correction decisions: declined, and more information asked for

The decisions are Infra `correction.decision` events: the verbatim `salt-year-runtime-decision`, and `needs_info` for the seeded pending correction `co-03`.

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Infra applies the decision on The Lord of the Rings: The Fellowship of the Ring's runtime (Wed Dec 9). Click "Corrections" in the header. | Declined, with Kinodex's note, kept with the correction. | The Lord of the Rings: The Fellowship of the Ring — Declined — Runtime of a version · Theatrical version · submitted Dec 1, 2026, 9:00 AM PST — 178 min — → — 208 min — Evidence: The airline's in-flight guide lists The Lord of the Rings: The Fellowship of the Ring at 208 minutes. — Declined · Dec 9, 2026, 10:30 AM PST — The 208-minute runtime belongs to the extended edition, which is listed separately. | [w11-01](w11-01.jpg) |
| 2 | Infra asks for more information on Dana's pending credit correction for Reminders of Him (co-03). Click "Refresh". | "Needs more information" with the note and an amend form. | Reminders of Him — Needs more information — Cast or crew credit · Tyriq Withers (Actor) · submitted Nov 20, 2026, 1:15 PM PST — Character: Ledger Ward — → — Character: Ledger Warde — Evidence: I am fairly sure the name is spelt Warde, with an e at the end. — Needs info · Dec 9, 2026, 11:00 AM PST — Which release's end credits? Please say where you saw the spelling. — Kinodex asked for more information. You can amend this correction once. — Evidence (required) — Amend and resubmit — Withdraw | [w11-02](w11-02.jpg) |
| 3 | Rewrite the evidence ("I checked my notes from the cinema, and I still think it ends in an e.") and click "Amend and resubmit". | Back to Submitted, with the new evidence and the amendment time. | Correction amended and sent back for a decision. Reminders of Him — Submitted — Cast or crew credit · Tyriq Withers (Actor) · submitted Nov 20, 2026, 1:15 PM PST · amended Dec 9, 2026, 11:00 AM PST — Character: Ledger Ward — → — Character: Ledger Warde — Evidence: I checked my notes from the cinema, and I still think it ends in an e. — Needs info · Dec 9, 2026, 11:00 AM PST — Which release's end credits? Please say where you saw the spelling. — Withdraw | [w11-03](w11-03.jpg) |
| 4 | Click "Withdraw" on co-03, then "Withdraw" in the dialog. | Withdrawn; it moves to the decided and withdrawn group. | "Withdraw this correction? — Cast or crew credit of Reminders of Him: Character: Ledger Warde. Kinodex will not decide it. — Cancel — Withdraw"; Correction withdrawn. | [w11-04](w11-04.jpg) |

### W12. Indiana Jones and the Dial of Destiny is back on Northcast: the alert fires and a notice is written

Infra publishes `copper-sky-northcast-return` before step 1 and `harbor-lights-season-3` before step 5.

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Infra publishes Indiana Jones and the Dial of Destiny on Northcast US (Thu Dec 10, 6:00 AM PST). Click "Notices". | A new notice: Indiana Jones and the Dial of Destiny is now included with Northcast in the US. | Alert — Dec 10, 2026, 6:00 AM PST — Indiana Jones and the Dial of Destiny is now included with your Northcast subscription in the US. — Title page · Alerts | [w12-01](w12-01.jpg) |
| 2 | Click "Alerts". | Indiana Jones and the Dial of Destiny's rule is Triggered with the Northcast offer; Downton Abbey: A New Era's is still Active. | Indiana Jones and the Dial of Destiny — Triggered — Tell me when it is included with one of my services in US. — Set Dec 7, 2026, 9:00 AM PST — Triggered Dec 10, 2026, 6:00 AM PST — Northcast · Subscription · US · from Dec 10, 2026, 6:00 AM PST — Because of a catalog update. | [w12-02](w12-02.jpg) |
| 3 | On Downton Abbey: A New Era's active rule click "Change", set "Stop watching after" to Mar 31, 2027 and Save. | The rule now expires Mar 31, 2027 at 11:59 PM in Dana's time zone (PDT by then). | Alert updated. Set Dec 7, 2026, 9:00 AM PST · until Mar 31, 2027, 11:59 PM PDT | [w12-03](w12-03.jpg) |
| 4 | Click "Delete" on the same rule, then "Delete alert". | The rule is deleted and shown under Deleted. | "Delete this alert? — Downton Abbey: A New Era: Tell me when it is included with one of my services. Kinodex stops watching for it. — Cancel — Delete alert"; Alert deleted. | — |
| 5 | Infra adds The Pitt season 3 (Fri Dec 11). Open The Pitt. | The new-season rule fired; Season 3 appears under Episodes. | Episodes \| 31 episodes › \| Season 1 · 15 \| Season 2 · 15 \| Season 3 · 1 \| You have logged up to S1.E2. Later synopses are hidden. \|\| Triggered — Tell me when a new season is added | [w12-05](w12-05.jpg) |

### T1. Times and names: notices, alerts, reviews and the diary in Dana's time zone, with no internal IDs

Dana's account is in `America/Los_Angeles` and Ines's in `Europe/London`; the browser runs in `Asia/Kolkata`, so a time shown in the browser's zone or in UTC would fail.

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Open Notices. | Every time reads in Pacific time with PST or PDT; no UTC, no "Z" time and no Kinodex ID on the page. | 50 times, e.g. 8:00 AM PST; 6:00 AM PST; 11:00 AM PST | [t1-01](t1-01.jpg) |
| 2 | Open Alerts. | Every time reads in Pacific time with PST or PDT; no UTC, no "Z" time and no Kinodex ID on the page. | 42 times, e.g. 11:40 AM PDT; 7:46 PM PDT; 11:59 PM PDT | [t1-02](t1-02.jpg) |
| 3 | Open Reviews. | Every time reads in Pacific time with PST or PDT; no UTC, no "Z" time and no Kinodex ID on the page. | 100 times, e.g. 1:30 AM PST; 10:40 PM PST; 9:23 PM PST | [t1-03](t1-03.jpg) |
| 4 | Open Diary. | Every time reads in Pacific time with PST or PDT; no UTC, no "Z" time and no Kinodex ID on the page. | 0 times, e.g.  | [t1-04](t1-04.jpg) |
| 5 | Open Corrections. | Every time reads in Pacific time with PST or PDT; no UTC, no "Z" time and no Kinodex ID on the page. | 26 times, e.g. 9:00 AM PST; 9:00 AM PST; 9:00 AM PST | [t1-05](t1-05.jpg) |
| 6 | Open latest diary entry. | Every time reads in Pacific time with PST or PDT; no UTC, no "Z" time and no Kinodex ID on the page. | 2 times, e.g. 9:00 AM PST; 9:00 AM PST | [t1-06](t1-06.jpg) |

### S1. Changes made elsewhere: the open page shows them by itself; a write on a stale page is refused

The page reads the account's version every 3 s and draws itself anew when anything changed (gui/src/app.js, "the shared state, kept current"); while a field has the focus or an editor is open it waits, and a write sent meanwhile is refused as stale. Steps 2 and 3 show the two cases; step 4 the refusal, after which the page reads its data again, and step 5 the save that follows without Refresh. Steps 6 to 8 are the editor's case, unchanged: an editor keeps its starting version until Refresh.

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Open Harry Potter and the Philosopher's Stone; note "Your diary". | The title page with Dana's diary entries for it. | 0 diary entries | — |
| 2 | A separate Agent MCP session logs Harry Potter and the Philosopher's Stone, watched Dec 5 with Jules and Mira. Wait, without clicking. | Within 10 s the open page shows the new entry by itself (the background check), still under "Up to date.", without a page change. | MCP diary.log committed; the page showed it after 2.6 s with no click | [s1-02](s1-02.jpg) |
| 3 | Open The Guilty (not on the watchlist) and put the focus in the alert form's "Tell me" field. A separate Agent MCP session logs Downton Abbey: A New Era. | The page does not redraw under the person; the status line says a change made elsewhere is waiting. | Status "Something changed elsewhere since this page was loaded. The page shows it as soon as you finish here." | [s1-03](s1-03.jpg) |
| 4 | Click "+ Add to watchlist". | Kinodex refuses the stale version and nothing is saved; the page reads its data again and says so. | Status "Something changed since this page was loaded (in another window, by the assistant, a catalog update or time passing). The page now shows the current state: check it, then try again." | [s1-04](s1-04.jpg) |
| 5 | Click "+ Add to watchlist" again. | Saved on the current version, with no Refresh needed. | Added to your watchlist. MCP watchlist version 3 | [s1-05](s1-05.jpg) |
| 6 | Click "Watchlist", "Edit order", then "Top" on The Pitt (not saved yet). | The Pitt first in the editor. | Editor order: tt-the-pitt, tt-indiana-jones-and-the-dial-of-destiny, tt-downton-abbey-a-new-era… | — |
| 7 | A separate Agent MCP session removes The Guilty from the watchlist; then click "Save order" on the open editor. | Refused: the page says the watchlist changed since editing started; nothing is saved. | MCP watchlist.save committed; page: "Your watchlist changed since you started editing (in another window, by the assistant or a catalog update). Refresh to start again from the saved order; this unsaved order is discarded." | [s1-07](s1-07.jpg) |
| 8 | Click "Refresh". | The editor starts again from the saved watchlist, without The Guilty. | Editor: 14 titles, first tt-indiana-jones-and-the-dial-of-destiny | [s1-08](s1-08.jpg) |

### S2. Retry after a lost response

The test drops the response to the first log after Kinodex commits it; the page keeps the request ID, and Kinodex answers the identical retry with the stored receipt.

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Log Win or Lose S1.E6 on Dec 10 with Mira and Jules, ★★★★; the response to Save is lost after Kinodex commits it. | The page reports the dropped connection and that a retry cannot apply it twice. | Status "The connection dropped before Kinodex answered. Try again: the same request is resent, so it cannot be applied twice."; MCP shows the entry committed | [s2-01](s2-01.jpg) |
| 2 | Click "Save" again. | The same request ID is resent; Kinodex returns the original receipt; one entry exists. | Request IDs web-8cee7cdc-6640-4312-ac69-09c6e0dc208a = web-8cee7cdc-6640-4312-ac69-09c6e0dc208a; Logged Win or Lose S1.E6 on Thu, Dec 10, 2026. | [s2-02](s2-02.jpg) |

### S3. Unknown title and person, a search with no results, and an account with no history

Steps 4–9 use a run of Dana's account at 2025-01-01 09:00 PST, before any of her history, and only read.

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Open a link to a title that does not exist (#/title/tt-no-such-title). | A not-found page in plain words. | Nothing here — Kinodex has no such page, title, person or record. That title does not exist in Kinodex. Check the link, or search for the title. | [s3-01](s3-01.jpg) |
| 2 | Open a link to a person who does not exist (#/person/pp-9999). | A not-found page. | Nothing here — Kinodex has no such page, title, person or record. That person does not exist in Kinodex. Check the link, or search for the title. | — |
| 3 | Search for "zzqx". | No titles found. | No titles found — Try other words, or clear a filter. | [s3-03](s3-03.jpg) |
| 4 | Dana's account at Jan 1, 2025 (before any of her history): open Diary. | An empty-state message. | No diary entries yet — Log a film or an episode from its title page and it appears here. | [s3-04](s3-04.jpg) |
| 5 | Dana's account at Jan 1, 2025 (before any of her history): open Lists. | An empty-state message. | No lists yet — Start a list to collect titles in your own order. | — |
| 6 | Dana's account at Jan 1, 2025 (before any of her history): open Alerts. | An empty-state message. | No alerts yet — Open a title and choose “Set alert” in its Where to watch panel. | [s3-06](s3-06.jpg) |
| 7 | Dana's account at Jan 1, 2025 (before any of her history): open Corrections. | An empty-state message. | No corrections yet — Use “Suggest an edit” on a title page when something is wrong. | — |
| 8 | Dana's account at Jan 1, 2025 (before any of her history): open Notices. | An empty-state message. | No notices — Nothing has fired or been decided yet. | — |
| 9 | Dana's account at Jan 1, 2025 (before any of her history): open your Reviews. | An empty-state message. | No reviews yet — Write a review when you log a watch. | — |

### S4. Read-only account (scenario profile)

The run uses the dataset's `scenario` profile, which allows the 18 read tools.

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Open Harry Potter and the Philosopher's Stone in a run whose policy allows reads only. | The title page with a read-only note and no watchlist, log, list, alert or edit controls. | Read-only access — This account can browse Kinodex but cannot log watches, change the watchlist or lists, set alerts or suggest edits. (18 read tools discovered) | [s4-01](s4-01.jpg) |
| 2 | Open every page that can write, by link: #/title/tt-the-pitt/episodes/1, #/title/tt-harry-potter-and-the-philosopher-s-stone/edit/runtime, #/log/tt-harry-potter-and-the-philosopher-s-stone, #/diary, #/entry/de-0250, #/entry/de-0250/edit, #/watchlist, #/watchlist/edit, #/lists, #/list/ls-02, #/list/ls-02/edit, #/list/new, #/alerts, #/corrections, #/account. | None shows a write control or form; the pages that write show the read-only note instead. | #/title/tt-the-pitt/episodes/1: 0 controls; #/title/tt-harry-potter-and-the-philosopher-s-stone/edit/runtime: 0 controls, note; #/log/tt-harry-potter-and-the-philosopher-s-stone: 0 controls, note; #/diary: 0 controls, note; #/entry/de-0250: 0 controls; #/entry/de-0250/edit: 0 controls, note; #/watchlist: 0 controls, note; #/watchlist/edit: 0 controls, note; #/lists: 0 controls, note; #/list/ls-02: 0 controls; #/list/ls-02/edit: 0 controls, note; #/list/new: 0 controls, note; #/alerts: 0 controls, note; #/corrections: 0 controls, note; #/account: 0 controls, note | — |
| 3 | Open the log form for Harry Potter and the Philosopher's Stone by link (#/log/tt-harry-potter-and-the-philosopher-s-stone). | The read-only note and a Back link, no form. | Log a watch — Read-only access — This account can browse Kinodex but cannot log watches, change the watchlist or lists, set alerts or suggest edits. — Back | [s4-03](s4-03.jpg) |
| 4 | Send a diary log directly to the Host from the page. | The Host refuses it; nothing is logged. | HTTP 403 "Business operation not permitted"; MCP diary unchanged | — |

### W13. Ines Calloway's account (UK): the same title, a different answer

Ines's run holds her task data; Dana's writes in the main run are absent from it.

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Ines's run (a second account with the same catalog): open Harry Potter and the Philosopher's Stone. | UK PG; included with Kettlewing, with no end date; no Dana entries. | 2001 · PG · 2h 32m; On your services — Included with Kettlewing. | [w13-01](w13-01.jpg) |
| 2 | Open "Where to watch" with Leaving soon on. | Only Dune: Part Two leaves her services (Kettlewing UK until Dec 3, 11:59 PM GMT, in her London time). | Leaving your services within 7 days — Dune: Part Two — (2024) · Film — Leaving Dec 3, 11:59 PM GMT — WATCH NOW — STREAM — Ke — Subs HD — Leaves Dec 3 | [w13-02](w13-02.jpg) |
| 3 | Open The Lord of the Rings: The Fellowship of the Ring. | Her own diary shows the June 2025 viewing, rated in whole stars. | Your diary \| Log a watch › \| Sat, Jun 21, 2025		★★★★		Tomas Calloway | [w13-03](w13-03.jpg) |

### W14. Account settings: switching region fires a return alert

A separate run of Dana's account, so that the change does not affect the other sequences.

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Click Dana's name, then look at "Your region" and "Your streaming services". | US, with Brightreel and Northcast ticked; settings version 3. | Region US; ticked Brightreel, Northcast; Dana Marsh, updated Feb 8, 2026, 11:00 AM PST | [w14-01](w14-01.jpg) |
| 2 | Choose UK and click Save. | Saved; the alert waiting on Pulp Fiction fires, because one of her services carries it in the UK; no notice is written. | Saved: Brightreel, Northcast in UK. 1 alert fired because of this change: Pulp Fiction. | [w14-02](w14-02.jpg) |

### P1. Pictures, direct links, reload, Back and Forward

Every route opened by a direct link and reloaded, with every picture loaded and described; the Picture credits page (one row per photograph, each with its Commons page, author and licence, and the catalog's data credits); Back and Forward; and the title page's caption, which says what its picture shows.

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Visit each of the 23 routes by a direct link, then reload it. | The same page and state both times, with every picture loaded and described. | 23 routes by direct link and reload | [p1-01](p1-01.jpg) |
| 2 | Open the Picture credits page by its link in the footer. | The page lists every photograph with its Commons page, author and licence; every link opens a Commons or Creative Commons address. | 207 photographs listed | [p1-02](p1-02.jpg) |
| 3 | Click through the routes in order, then press Back to the first and Forward to the last. | Back and Forward return the same page and state as the first visit. | Back through 22 pages and Forward again | [p1-03](p1-03.jpg) |

### S5. Show more on Where to watch and Reviews, buttons while a write runs, and an unknown address

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Open Where to watch, turn "My services" and "My watchlist" off, and click "Show N more" until none is left. | The count above the list is offers.search's total, not the length of a page; 50 titles at a time; every title is reached. | 198 titles; 50 first; 3 clicks on Show more; 198 listed in the end | [s5-01](s5-01.jpg) |
| 2 | Open Reviews ("All") and click "Show N more" until none is left; then the same on "From others". | Each tab says "Showing X of N" with N from reviews.list's total; Show more reaches every review, with none twice. | All 242, From others 213, every one listed | [s5-02](s5-02.jpg) |
| 3 | Hold each watchlist save for 1.5 s on its way to the Host; on a title not on the watchlist click "+ Add to watchlist", then try again at once. | While the write runs every write button is disabled, so the second click does nothing; afterwards the title is added once and the buttons are back. | Harry Potter and the Philosopher's Stone: 3 write buttons disabled during the write; 1 watchlist save sent; watchlist version 5 | [s5-03](s5-03.jpg) |
| 4 | Open an address that is no page, #/nonsense/x. | "Not found", not a title search. | Not found: Nothing here — Kinodex has no such page, title, person or record. Check the link, or search for the title. | [s5-04](s5-04.jpg) |

### G1. Addresses, address values, tab titles, loading, stale records, panels, forms and plurals (round of 2026-12-16)

The GUI checks of the round of 2026-12-16 (addresses, address values, extreme values, redraws, tab titles, loading, stale records, dialogs and panels, required fields, the phone width and wording), run on Dana's run after the workflows, in a new tab at 1360×900. Every address is set as a person would paste it; clicks, typing and Escape are real input. Planted answers (a refused read, a delay) are fulfilled by Playwright for one tool and say so in the step.

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Open a malformed address (a broken percent escape) for every view that takes an ID or words: #/title/%E0%A4%A, #/person/%E0%A4%A, #/entry/%E0%A4%A, #/list/%E0%A4%A, #/log/%E0%A4%A, #/credits/%E0%A4%A, #/titles/%E0%A4%A, #/watch/%E0%A4%A, #/diary/%E0%A4%A, #/reviews/%E0%A4%A, #/watchlist/%E0%A4%A, #/search/%E0%A4%A, #/%E0%A4%A. After each, click "Diary". | "Not found" each time, under the tab title "Not found · Kinodex", with nothing on the status line; never an error or the page before. The click after it opens Diary. | 13 addresses: Not found each time, and Diary after each | [g1-01](g1-01.jpg) |
| 2 | Open #/title/%E0%A4%A directly in a new page load, then click "Lists". | The session is read first, the page says Not found, and the next click opens Lists. | Not found, then Lists | [g1-02](g1-02.jpg) |
| 3 | Open addresses that name no page: #/title/, #/person/, #/entry/, #/list/, #/log/, #/nonsense, #/constructor, #/__proto__, #/title/tt-harry-potter-and-the-philosopher-s-stone/nonsense, #/title/tt-harry-potter-and-the-philosopher-s-stone/credits/x, #/watchlist/nonsense, #/entry/de-0001/nonsense, #/list/new/edit, #/diary/2026/extra, #/title/bad id; then an empty search (#/titles/%20%20) and a search of spaces typed in the box. | Not found for each address; an empty search shows Browse titles, never "Results for “”" with everything. | 15 addresses: Not found; empty searches: "Browse titles" | [g1-03](g1-03.jpg) |
| 4 | Type 201 characters into each search box (the header, Where to watch, the watchlist's "Add a title", the list editor's "Find a title to add") and search; then search for "Philosopher's". | Each box holds 200 characters, its tool's limit (titles.search and offers.search take at most 200); the search runs and the page stays; a normal search right after works. | header 200; Where to watch 200; watchlist 200; list editor 200 | [g1-04](g1-04.jpg) |
| 5 | Open addresses whose values a tool would refuse or that name nothing: #/titles/xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx…(210 characters), #/watch/yyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyy…(209 characters), #/title/tt-harry-potter-and-the-philosopher-s-stone/guide/99, #/title/tt-harry-potter-and-the-philosop…(61 characters), #/title/tt-harry-potter-and-the-philosop…(62 characters), #/title/tt-harry-potter-and-the-philosopher-s-stone/guide/0, #/title/tt-the-pitt/episodes/9, #/title/tt-the-pitt/episodes/9007199254740992, #/title/tt-the-pitt/episodes/-1, #/title/tt-the-pitt/episodes/1/nobody, #/diary/1999, #/diary/9999, #/diary/0001, #/reviews/nobody. | Each page is drawn with a note in place saying what it could not use; the status line says "Up to date."; no read is refused. | 14 addresses, each its page with a note | [g1-05](g1-05.jpg) |
| 6 | On Reviews ("All"), let reviews.list refuse the next page (a planted invalid_arguments answer) and click "Show 50 more"; then let it answer and click again. | The reviews stay on the page; the status line says the details were not valid, in Kinodex's words; the next click shows the next page. | 50 reviews; refused: "Some fields are missing or not valid."; then 100 | [g1-06](g1-06.jpg) |
| 7 | On Harry Potter and the Philosopher's Stone, let its own read be refused (planted) and click "Refresh"; then let it answer and click "Refresh". | The title page stands with the reason on the status line (a page already standing is never replaced); Refresh then reads it again. | "Some fields are missing or not valid.", then "Up to date." | [g1-07](g1-07.jpg) |
| 8 | Open Harry Potter and the Philosopher's Stone while kinodex.offers.for_title is refused (planted); then let it answer and click "Refresh". | The title page opens without its Where to watch part, with a note in its place and on the status line, never an error page; Refresh then shows the whole page. | "Part of this page could not be read just now (where to watch). Refresh to try again." | [g1-08](g1-08.jpg) |
| 9 | Open the list "Rainy Sunday films" while its diary read is refused (planted); then let it answer and click "Refresh". | The list stands with its titles and a note that what Dana has watched of it could not be read, never an error page; Refresh shows the whole page. | "Part of this page could not be read just now (what you have watched of it). Refresh to try again."; 8 titles | [g1-09](g1-09.jpg) |
| 10 | Over Agent MCP, send extreme dates and numbers to every tool that takes one (19 calls: years and offsets of 2^53, versions 0 and 2^53, 0001-01-01, 9999-12-31, 2026-02-31, ratings of 2^53, negative prices). In the page, look at the date and number fields. | Each answer is a refusal or a valid result, never internal_error; every date picker and number field carries the limits the tools take. | MCP answers: invalid_arguments, ok, invalid_date, invalid_rating, invalid_threshold; watch date 2001-11-16…2026-12-11; alert end from 2026-12-11 | [g1-10](g1-10.jpg) |
| 11 | Type years outside 1900–2100 into the Titles filters, and a price of 99999 into an alert; press Apply and Set alert. | The page's own message for each; nothing is sent. | "Enter a year from 1900 to 2100."; "The first year comes before the last."; "Enter a price from 0.01 to 10,000." | [g1-11](g1-11.jpg) |
| 12 | Type days outside what each date field takes: 0001-01-01 as a watch date, 9999-12-31 as a corrected release date, 0001-01-01 as an alert's end; press Save, Submit and Set alert. | The form's own message for each, in words, with no ISO date or field name; nothing is sent. | "A watch date cannot be before Harry Potter and the Philosopher's Stone came out, on Fri, Nov 16, 2001."; "Choose a day from Jan 1, 1870 to Dec 31, 2100."; "Choose a day from Dec 11, 2026 to Dec 31, 2099." | [g1-12](g1-12.jpg) |
| 13 | On Titles choose Series and press Apply, then press Clear; in the list editor of "Rainy Sunday films" type a new name, then press Refresh. | Clear shows the form reset and every title; Refresh starts the editor again from the saved name. A redraw the person asks for shows what was read, not what was typed before. | Series 47, after Clear 207 with Type "Films and series"; the editor shows "Rainy Sunday films" after Refresh | [g1-13](g1-13.jpg) |
| 14 | Open every kind of page in turn: #/titles, #/title/tt-harry-potter-and-the-philosopher-s-stone, #/title/tt-harry-potter-and-the-philosopher-s-stone/credits, #/title/tt-harry-potter-and-the-philosopher-s-stone/guide, #/title/tt-the-pitt/episodes/1, #/title/tt-harry-potter-and-the-philosopher-s-stone/edit, #/person/pp-0001, #/watch, #/watchlist, #/watchlist/edit, #/diary, #/entry/diary-33, #/log/tt-harry-potter-and-the-philosopher-s-stone, #/reviews, #/lists, #/list/ls-01, #/list/new, #/list/ls-01/edit, #/alerts, #/corrections, #/notices, #/account, #/credits, #/nonsense. | Each sets its own tab title, "<page or item> · Kinodex"; none keeps the title of the page before. | 24 pages, 24 titles, e.g. "Harry Potter and the Philosopher's Stone (2001) · Kinodex" | [g1-14](g1-14.jpg) |
| 15 | On Titles, hold the title page's reads for 1.5 s and click a title. | While it reads: a loading panel in place of the old page, "Loading…" on the status line and as the tab title, never the old page with "Up to date."; then the title page. | During: "Loading…", tab "Loading… · Kinodex"; then 28 Years Later | [g1-15](g1-15.jpg) |
| 16 | Hold titles.search for 1.5 s and press "Apply" on the Titles filters. | The page stays, dimmed, with "Loading…" while it reads; then the filtered list and "Up to date." | Opacity 0.943282 with "Loading…" | [g1-16](g1-16.jpg) |
| 17 | Walk 12 pages (Titles, a title, Where to watch, Watchlist, Diary, Reviews, Lists, Alerts, Notices, Corrections, a series' episodes, a person) and count the page's own reads. | No page change reads the tool list, the services or the account again; the catalog is read at most once. | 44 page reads; tool list 0, account 0, services 0, catalog pages 0; background checks 0 | [g1-17](g1-17.jpg) |
| 18 | Start a new list "Loading check", add The Lord of the Rings: The Fellowship of the Ring, and click "Create list"; record the status line while it saves and moves. | "Saving…", then "Loading…" while the list page loads, never "Up to date." over the loading panel; then "List “Loading check” created." | Saving… → Loading… → List “Loading check” created. | [g1-18](g1-18.jpg) |
| 19 | With the new list open, a separate Agent MCP session deletes it. Wait, without clicking; then click Lists, press Back, and open the address again. | Within 10 s the page says "Not found" by itself: the list is gone. Back to that address and opening it again both say Not found. | Deleted over MCP; the page showed Not found after 1.6 s; Back and opening it again: Not found | [g1-19](g1-19.jpg) |
| 20 | Open Alerts and click "Delete" on The Pitt's new-season alert; while the dialog is open a separate Agent MCP session deletes that alert; then confirm. | While the dialog is open the status line says a change is waiting; the stale Delete is refused, the page reads again and shows the alert as deleted, and the dialog is closed. | Waiting: "Something changed elsewhere since this page was loaded. The page shows it as soon as you finish here."; refused: "Something changed since this page was loaded (in another window, by the assistant, a catalog update or time passing). The page now shows the current state: check it, then try again."; the alert shows as deleted | [g1-20](g1-20.jpg) |
| 21 | Open each dialog (Add to a list, Remove from your watchlist, Delete a diary entry, Delete a list) and press Escape; open the alert's "Change" panel and the title's "Other regions" and press Escape. | Each opener says aria-expanded "true" while open and "false" after; Escape closes it; the focus is back on the opener. | Add to a list, Remove from your watchlist, Delete this diary entry, Delete “Rainy Sunday films”; the Change panel and Other regions | [g1-21](g1-21.jpg) |
| 22 | On "Rainy Sunday films" click "Delete list", then press the browser's Back. | Back closes the dialog and moves to the page before; nothing is deleted. | Dialog closed; on Lists; ls-01 still exists | [g1-22](g1-22.jpg) |
| 23 | Leave each required field empty and submit: the log form's date, a new list's name, a runtime correction's value and evidence, and a price alert's price. | Each label says "(required)", and each empty field gets the page's own message, with nothing sent. | "Enter the day you watched it."; "Give the list a name."; "Enter the correct runtime in minutes."; "Say where you saw the right value: the evidence is required."; "Enter the price to watch for." | [g1-23](g1-23.jpg) |
| 24 | At 390×844, open the states of this round: Not found, notes that echo long address values (a 300-character diary year, review list and guide version), a 200-character search, a title page with a part it could not read, and the busy page. | Each fits the phone screen: no page scrolls sideways; each has its own tab title. The Picture credits link shows at 390, 800 and 1360 px. | Not found 390; a long diary year 390; a long review list 390; a long guide version 390; a 200-character search 390; a title page with a part not read 390; the busy page 390; credits link: 390 px shown, 800 px shown, 1360 px shown | [g1-24](g1-24.jpg) |
| 25 | Open Coyote vs. Acme, which has one review. | The counts say "1 review", not "1 reviews". | 1 review · 1 diary entry | [g1-25](g1-25.jpg) |

### B1. A busy Host: reads asked again quietly, a calm page when it stays busy, refusals that are not busy

The busy lock. While another MCP client holds Core's lock the Host answers 403 "Business operation not permitted", 400 with Core's `-32001` error or 400 "Tool discovery failed"; each step plants one of these answers for the named reads, so the outcome does not depend on timing. The load check ([load-check.json](load-check.json)) runs the page beside two MCP clients reading nonstop, where the real lock can be met.

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Let the Host answer the first two reads of the next page "busy" (403 Business operation not permitted, and Core's lock 400), and the tool list "Tool discovery failed" once; open Notices and click "Refresh". | Each read is asked again after a short pause and the pages load as usual: "Up to date.", nothing of the Host's words on screen. | Notices loaded after 1 × 403 and 1 × 400; Refresh after 1 × "Tool discovery failed" | [b1-01](b1-01.jpg) |
| 2 | Let the Host stay busy for every read of the next page (each answered 403), and open Alerts; then let it answer and click "Try again". | After about 7 s of quiet retries a calm "Kinodex is busy right now" page under the tab title "Busy · Kinodex", with Try again, never the Host's words; Try again then opens Alerts. | "Kinodex is busy right now"; then Alerts | [b1-02](b1-02.jpg) |
| 3 | On a new list "Busy check" with The Lord of the Rings: The Fellowship of the Ring, let the Host answer the save "busy" once, then click "Create list" again. | The first answer says Kinodex is busy and that trying again resends the same request; the second sends the same request ID; one list is created. | "Kinodex is busy right now and did not answer in time. Try again: the same request is resent, so it cannot be applied twice."; request IDs web-0f79491e-6eb5-476e-80b0-7106055575f8 = web-0f79491e-6eb5-476e-80b0-7106055575f8; 1 list | [b1-03](b1-03.jpg) |
| 4 | Let the background check meet a busy Host twice in a row, then answer again. | One failed check shows nothing; after two the status line says the page could not check for changes; the next good check says "Up to date." again. | "Up to date." → "Kinodex could not check this page for changes. It checks again every few seconds." → "Up to date." | [b1-04](b1-04.jpg) |
| 5 | Let the Host answer a read with 403 "Invalid request token" (a session that no longer matches), then wait 7 s. | Not asked again: the page says the session has expired, with Reload, and the background check stops; Reload opens a working page. | "Your session has expired. Reload the page to continue. Reload"; 1 request, 0 more in 7 s; after Reload "Up to date." | [b1-05](b1-05.jpg) |

### R1. A real Host restart: the page stops its checks and asks for the new access link, which works in the same tab

A real Host restart: the test stops the Host and starts it again on the same port and state folder (`examples/web.cjs`; the run keeps its state and the Host prints a new access link), with the page left open. Requests are counted from the page's own network log.

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Open Lists on a Host, then stop the Host and start it again on the same port and state folder (it prints a new access link). | At the next check (within 3 s) the Host answers 401; the page says its access link is no longer valid, under "Access link needed · Kinodex", with no Try again or Reload. | "This page's access link is no longer valid. Open the link the Host printed."; the new link differs from the old one; the run kept its state | [r1-01](r1-01.jpg) |
| 2 | Wait 10 s, then click "Notices". | No request at all while waiting (the checks stopped); the click sends one request, answered 401, and the calm page stays. | 0 requests in 10 s; 1 after the click (401) | [r1-02](r1-02.jpg) |
| 3 | Reload the page, then paste the old access link into the same tab. | Reload: the session read gives 401 and the same calm page. The old link is refused (403) and the calm page stays; the link leaves the address. | Reload: Access link needed · Kinodex; old link: /session 403 | [r1-03](r1-03.jpg) |
| 4 | Paste the new access link into the same tab, then wait 7 s and click "Lists". | The new session opens Titles in the same document (no reload); the checks resume; Lists opens. | Titles in the same document; 2 checks in 7 s; then Lists | [r1-04](r1-04.jpg) |

### M1. Small-screen pass

Phone viewport 390×844; every page measures 390 px wide.

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | At 390×844, open the Harry Potter and the Philosopher's Stone title page. | Readable without horizontal scrolling. | Page width 390 px | [m1-01](m1-01.jpg) |
| 2 | At 390×844, open the parents guide. | Readable without horizontal scrolling. | Page width 390 px | [m1-02](m1-02.jpg) |
| 3 | At 390×844, open the Where to watch. | Readable without horizontal scrolling. | Page width 390 px | [m1-03](m1-03.jpg) |
| 4 | At 390×844, open the Watchlist. | Readable without horizontal scrolling. | Page width 390 px | [m1-04](m1-04.jpg) |
| 5 | At 390×844, open the Diary. | Readable without horizontal scrolling. | Page width 390 px | [m1-05](m1-05.jpg) |
| 6 | At 390×844, open the Lists. | Readable without horizontal scrolling. | Page width 390 px | [m1-06](m1-06.jpg) |

## Load check

`tests/load-check.cjs` on Google Chrome 159.0.8154.107, Playwright 1.65.1, Node v22.23.5, on the code commit `71d02b1a` (`code_sha256` `e369e9a4a08b…`): 2 runs of 120 s (idle, navigate), each on a new run of the evaluation dataset at 1360×900, with 2 Agent MCP clients reading back to back (kinodex.account.get, kinodex.titles.search, kinodex.offers.for_title, kinodex.diary.list). In the navigating run the page moved to another view every 4 s (30 navigations, the slowest render 5.0 s).

| Measure | Result |
| --- | --- |
| Page answers (calls and tool-list reads) | 160 |
| Background checks (`kinodex.account.get`, every 3 s) | 69 |
| Tool-list reads during the runs | 0 |
| Busy answers (Core's lock, the Host's timeout, the tool-list 400, the 403 for a discovered tool) | 0, of which 0 asked again with success |
| Other refusals | 0 |
| On screen: status-line errors, background warnings, busy pages, the Host's or Core's words | 0, 0, 0, 0 (0 in all) |
| MCP reads by the two clients | 1,318 answered, 0 refused by Core's lock |
| Result | PASS |

The planted busy answers of B1 make every busy path happen whatever the timing; the load check shows what the real lock does to an open page.

## Layout comparison with the original pages

Part 3 of the GUI standard: the `gui-layout-compare` skill measured 14 pairs of a Kinodex page and a saved page of the original product, at 1360×900 on both sides, and scored each from 0 to 1. Everything is in [`layout/`](layout/README.md). Average **0.57** over 14 pairs, pass mark 0.50: pass. On 2026-12-16, after this round's changes, all 14 Kinodex pages were measured again on a Host started from code commit `71d02b1a`: every fact is identical (only the tab title, which no fact uses, changed) and `layout_compare.py` gives byte-identical scores ([layout README](layout/README.md#revision-of-2026-12-16-the-guis-loading-state-titles-and-texts)). The Kinodex side was measured again on 2026-12-14: after the film-genre redraw `guide`, `list` and `reviews` measured slightly different facts, every score the same to two places; after each series revision, on this package too, all 14 pairs measured the same facts. `watchlist` is labelled **qualitative**: the two sides show different data, and that difference explains its lowest-agreeing row; without it the average is 0.55 over 13 pairs (the layout README states the rule and applies it to every pair; `list` was labelled qualitative too until an audit found one of its two lowest rows is layout).

| Pair | Original page (as saved) | Kinodex page and state | Layout |
| --- | --- | --- | ---: |
| `title` | IMDb, The Shawshank Redemption | `#/title/tt-moana` | 0.55 |
| `title-series` | IMDb, Breaking Bad | `#/title/tt-the-pitt` | 0.52 |
| `credits` | IMDb, Full cast & crew | `#/title/tt-moana/credits` | 0.58 |
| `person` | IMDb, Tim Robbins | `#/person/pp-0381` (Ralph Fiennes) | 0.53 |
| `search` | IMDb, titles for "lighthouse" | `#/titles/harry` ("lighthouse" matches no Kinodex title; a word with nine results is used; same page) | 0.49 |
| `guide` | IMDb, Parents guide | `#/title/tt-moana/guide` | 0.59 |
| `episodes` | IMDb, Breaking Bad season 1 | `#/title/tt-the-pitt/episodes/1` | 0.51 |
| `watch-search` | JustWatch, search "shawshank" (one result, "My Services" on) | `#/watch/destiny` | 0.49 |
| `watch-title` | JustWatch, The Shawshank Redemption title page | `#/watch/pikachu` with My services and My watchlist off: Kinodex's Where to watch page for one title, because its offers are a section of the title page | 0.28 |
| `diary` | Letterboxd, a member's diary | `#/diary` | 0.71 |
| `lists` | Letterboxd, a member's lists | `#/lists` | 0.59 |
| `list` | Letterboxd, a ranked list | `#/list/ls-01` | 0.66 |
| `reviews` | Letterboxd, reviews of the Shawshank Redemption | `#/reviews` | 0.65 |
| `watchlist` | Letterboxd, a member's watchlist (saved signed out; the member's name blurred, its two advertisements removed) | `#/watchlist` | 0.82 (qualitative) |

The skill's "more alike another page" flags were each checked in the side-by-side; every pair shows the same kind of page (the README's table gives each reason).

**Pages with no original (N/A), and why:**

| Kinodex page | Layout | Reason |
| --- | --- | --- |
| Member profile | N/A | `profile` (a Letterboxd member's public profile) was saved, but **no Kinodex page matches it**; Kinodex's Account page is region and services settings. Not paired. |
| Log a watch (`#/log/...`) | N/A | Letterboxd's "I watched..." dialog exists only for a signed-in member; the help page about diary logging is not the page. |
| Suggest an edit (`#/title/.../edit/...`) and Corrections (`#/corrections`) | N/A | IMDb's contribution editor and "Your edits" need an IMDb sign-in. |
| Alerts (`#/alerts`) | N/A | JustWatch shows alert rules only to a signed-in account; its public "Notify me" tile is covered by `watch-search`. |
| Account: region and services (`#/account`) | N/A | JustWatch's settings page and IMDb's preferred services need a sign-in. |
| Notices (`#/notices`) | N/A | The original products show them only in a signed-in account's notifications. |
| Watchlist editor (`#/watchlist/edit`), list editor (`#/list/.../edit`, `#/list/new`) | N/A | Letterboxd's editors need a signed-in member. |
| JustWatch title page offers and the Letterboxd film page (ratings and reviews) | N/A as pages of their own | They are sections of the Kinodex title page, not separate pages; the title page is paired once, with IMDb (`title`). JustWatch's title page is paired with Kinodex's Where to watch for one title (`watch-title`). |
| Diary entry (`#/entry/...`) | N/A | A member's single entry exists only on the public diary row, covered by `diary`. |
| Picture credits (`#/credits`) | N/A | Kinodex's own page; the original products have no counterpart. |

## Intentional differences from the reference

- **Pictures.** Kinodex has no posters (they are copyrighted). Each title shows its own Wikidata photograph (a filming location, a premiere, an exhibit) or a Wikimedia Commons portrait of a credited actor, the director or (for two series) a writer or producer, never a still or a frame of a video, with a caption saying which; IMDb and Letterboxd show posters and stills there.
- **Ratings.** IMDb's star rating and Letterboxd's histogram are computed from Kinodex's synthetic public reviews (invented authors, opinions only), with the person's own latest rating beside them. There are no user counts, critics or Metascore.
- **Parents guide votes.** Kinodex stores one severity per category, so the severity bar has no vote count and there is no "Add an item"; a correction is suggested through Suggest an edit.
- **Nothing plays.** JustWatch's Watch Now buttons and IMDb's trailer, videos and photos have no counterpart: Kinodex records offers and plays nothing. "Free" means free with ads; there is no Disc tab.
- **Leaving dates.** JustWatch says "Leaving tomorrow"; Kinodex gives the exact end in the account's time zone ("Leaving Dec 5, 11:59 PM PST", "Leaving today at 11:59 PM PST"; GMT for Ines).
- **Notify me** sets Kinodex's "on my services" alert for the account's region, the rule the approved workflow W4 defines.
- **No likes or tags.** Kinodex diary entries have no liked field or tags, so the log form has neither: who it was watched with stands where Letterboxd has tags, and the diary shows it where Letterboxd has the heart. Reviews have no like or comment counts.
- **Watchlist and list side actions.** Letterboxd's side panels offer privacy, import, export, clear, like, clone, stats and share; Kinodex has no such operations, so its side panels offer what it has: Edit order and Where to watch them, Edit list and Delete list, and "You've watched N of M" from the diary. Genre filters are left out because watchlist and list items carry no genres.
- **Account.** IMDb's "Set your preferred services" opens Kinodex's own region and services page; JustWatch's settings page was not captured.
- **Spoilers.** Guide items, other people's spoiler reviews and later episode synopses are read only after the person asks.
- **Confirmations.** Remove, Delete and Withdraw ask first, with Cancel.
- **One account per run.** The loopback Host binds one run and one account; there is no sign-in, and Ines is a second run.

## Results by layer

| Layer | Command | Result at code commit `71d02b1` |
| --- | --- | --- |
| GUI (browser acceptance) | `node apps/kinodex/tests/browser.cjs --channel chrome` | PASS, 410 checks over 147 steps in 25 sequences, Google Chrome 159.0.8154.107, Node 22.23.5 |
| GUI under load | `node apps/kinodex/tests/load-check.cjs …` | PASS, 0 on screen over 2 × 120 s |
| MCP | `npm run app:verify -- --app apps/kinodex`; `node apps/kinodex/examples/mcp-walkthrough.cjs`; `node apps/kinodex/examples/dataset-demo.cjs` | In the validation document, which names the package hash they ran on |
| Business (App only) | `cd apps/kinodex && npm test` | In the validation document |
| Layout (`gui-layout-compare`) | commands in [`layout/README.md`](layout/README.md) | Average 0.57 over 14 pairs, pass mark 0.50: pass |

Screenshots do not replace the MCP or business tests; all three run separately.
