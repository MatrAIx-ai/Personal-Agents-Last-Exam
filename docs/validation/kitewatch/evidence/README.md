# Kitewatch web page: GUI evidence

Kitewatch's plan was approved on [#253](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/253) (`/approve-plan b8f19fd`, 2026-11-30). The approved proposal has a "Web page plan": each core workflow gets a page laid out like the YouTube page it follows, "the same information in the same places, read the way a YouTube viewer reads it, under Kitewatch's own name and look." Its acceptance check passes when `tests/browser.cjs` completes the sequences for each of W1–W7 with every step confirmed over MCP, and this index shows each workflow's reference capture, or its reviewed alternative, beside its Kitewatch screen. The page also meets the track rule a reviewer recorded on #217, that "A GUI or website is required of every Environment in this track" ([comment](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/217#issuecomment-7264763096)). This index follows [`docs/submission-evidence.md` §1](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/main/docs/submission-evidence.md#1-gui-reference-implementation-and-workflow-sequence): the reference pages, the implemented pages, an ordered sequence for each core workflow and for the error, empty and read-only states, and the test that produced each step. The page and its use are described in the App README's [Web page](../../../../apps/kitewatch/README.md#web-page) section.

## Implementation under test

| Item | Value |
| --- | --- |
| App package commit | `2d18a4cf2b815e30ccfdfd185e0dab3638271c14` (tree clean: yes) |
| Package SHA-256 | `136fc3a17a445db354193f271af7dc331c95b22b092df549ac3b3be254ab0790` |
| Host | `runtime/web/server.cjs` of the public runtime at `7a05aa9`, the PR's base. `main` at `a53babc` changes it (query parameters on App documents, optional `web` fields Kitewatch does not use); the browser test also passes on that merge |
| Browser | Chromium 141.0.7390.37, driven by Playwright 1.56.1 on Node v22.23.2 |
| Viewports | Desktop 1360×900; phone 390×844 |
| Browser time zone | `Asia/Kolkata`, so that times shown in the account's zone (`America/Los_Angeles`) cannot come from the browser's zone; every page state is scanned for UTC times and Kitewatch IDs (87 states, 0 hits) |
| Data and clock | The evaluation dataset (`apps/kitewatch/data/evaluation/`, fully synthetic), loaded through Infra `env.load_seed` by `apps/kitewatch/examples/web.cjs`: Ines Calder's account with Tali's supervised account (`kitewatch-ines`), and Joss Amari's own account (`kitewatch-joss`, `data/evaluation/joss/`) in a separate run. The example requests run at their clock, 2026-11-25 09:00 Pacific. The example events (a video deleted, a video retitled, Tali's blocked attempt, the creator's reply, the premiere published) and the read-only policy are applied through a separate Infra MCP client; the page never calls Infra. Clock `2026-11-24T19:00:00-08:00`. |
| Runs | `browser-kitewatch-a` (ines, sandbox, clock 2026-11-25T09:00:00-08:00), `browser-kitewatch-early` (ines, sandbox, clock 2025-01-02T12:00:00-08:00), `browser-kitewatch-joss` (joss, sandbox, clock 2026-11-24T19:00:00-08:00), `browser-kitewatch-read-only` (ines, scenario, read tools only, clock 2026-11-24T19:00:00-08:00); one account instance each, all synthetic |
| Result | PASS: 100 checks over 87 steps in 18 sequences ([report.json](report.json)) |

Reproduce from the repository root (after `npm ci` and `npx playwright install chromium`):

```sh
node apps/kitewatch/tests/browser.cjs --out .artifacts/kitewatch-web
# This folder holds a copy of that output (report.json and the screenshots). The test clears the PNG files in its output folder, so it is not run into this folder, which also holds the references.
```

## Evidence index

| Workflow / requirement | Scope | Reference screenshots | Implemented sequence | Business and MCP tests | Dependency result | Date report | Verdict |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Example 1: get the nephew’s weekend viewing out of the recommendations, keep Ines’s own rows | Required (example request 1; proposal tests T05, T08) | YouTube Help on recommendations and on watch history ([reference-w4-01](reference-w4-01.png), [reference-w3-01](reference-w3-01.png)) | [E1](#e1-example-1-get-the-nephews-weekend-viewing-out-of-the-recommendations-keep-iness-own-rows) (11 steps) | Browser test E1: the feed equals `kitewatch.feed.get` in order and reasons; feedback, subscriptions and history confirmed over MCP; business tests T05, T08 | N/A: no App dependencies | N/A | Passed |
| Example 2: find the card scraper explanations in this week’s Watch Later and move them to Shop techniques | Required (example request 2; proposal tests T01, T10) | "In this video" and the playlists Help page ([reference-w1-03](reference-w1-03.png), [reference-w5-01](reference-w5-01.png)) | [E2](#e2-example-2-find-the-card-scraper-explanations-in-this-weeks-watch-later-and-move-them-to-shop-techniques) (8 steps) | Browser test E2: transcript matches equal `kitewatch.videos.transcript` and sit under their chapter headings; playlist order from `kitewatch.playlists.get`; business tests T01, T10 | N/A: no App dependencies | N/A | Passed |
| Example 3: Tali sees only her school’s channels; what she watched yesterday | Required (example request 3; proposal test T12) | YouTube Help on supervised kid accounts ([reference-w6-01](reference-w6-01.png)) | [E3](#e3-example-3-tali-sees-only-her-schools-channels-what-she-watched-yesterday) (4 steps) | Browser test E3: settings from `kitewatch.supervision.get`; the check from `kitewatch.supervision.check`; rows from `kitewatch.supervision.history`; business test T12 | N/A: no App dependencies | N/A | Passed |
| Comment on Card scraper basics, reply, and delete a comment with its replies | Required (proposal tests T14, T15) | Watch page comment count and "Add a comment" ([reference-w1-02](reference-w1-02.png)) | [W7](#w7-comment-on-card-scraper-basics-reply-and-delete-a-comment-with-its-replies) (2 steps) | Browser test W7: comments from `kitewatch.comments.list` and `kitewatch.comments.thread`; business tests T14, T15 | N/A: no App dependencies | N/A | Passed |
| Example events applied through Infra appear after a reload | Required (the example events; proposal tests T03, T14, T16) | Watch page ([reference-w1-02](reference-w1-02.png)) | [EV](#ev-example-events-applied-through-infra-appear-after-a-reload) (8 steps) | Infra `env.apply_event` for each example event, then the page after a reload; business tests T03, T14, T16 | N/A: no App dependencies | N/A | Passed |
| Search, a channel’s videos and a watch page | Required (proposal tests T01, T02) | Search, watch page, "In this video" and Chapters ([reference-w1-01](reference-w1-01.jpg)–[reference-w1-04](reference-w1-04.png)) | [W1](#w1-search-a-channels-videos-and-a-watch-page) (6 steps) | Browser test W1: results and chapter strips equal `kitewatch.videos.search` and `kitewatch.videos.get`; the channel equals `kitewatch.channels.get`; business tests T01, T02 | N/A: no App dependencies | N/A | Passed |
| Subscribe, change the notice level, read notifications | Required (proposal tests T03, T04) | YouTube Help on notifications ([reference-w2-01](reference-w2-01.png)) | [W2](#w2-subscribe-change-the-notice-level-read-notifications) (2 steps) | Browser test W2: `kitewatch.subscriptions.list`; business tests T03, T04 | N/A: no App dependencies | N/A | Passed |
| Pause and resume history, change auto-delete, delete a range | Required (proposal tests T05–T07) | YouTube Help on watch history ([reference-w3-01](reference-w3-01.png)) | [W3](#w3-pause-and-resume-history-change-auto-delete-delete-a-range) (7 steps) | Browser test W3: `kitewatch.account.get` and `kitewatch.history.list`; business tests T05–T07 | N/A: no App dependencies | N/A | Passed |
| Not interested on a feed video, then undo it on Feedback | Required (proposal tests T08, T09) | YouTube Help on recommendations ([reference-w4-01](reference-w4-01.png)) | [W4](#w4-not-interested-on-a-feed-video-then-undo-it-on-feedback) (2 steps) | Browser test W4: `kitewatch.feedback.list` and `kitewatch.feed.get`; business tests T08, T09 | N/A: no App dependencies | N/A | Passed |
| Create a playlist, reorder and remove items, edit it, delete it | Required (proposal tests T10, T11) | YouTube Help on playlists ([reference-w5-01](reference-w5-01.png)) | [W5](#w5-create-a-playlist-reorder-and-remove-items-edit-it-delete-it) (6 steps) | Browser test W5: `kitewatch.playlists.get` order and privacy; business tests T10, T11 | N/A: no App dependencies | N/A | Passed |
| Block and unblock a channel, change the level and back, search as Tali | Required (proposal tests T12, T13) | YouTube Help on supervised kid accounts ([reference-w6-01](reference-w6-01.png)) | [W6](#w6-block-and-unblock-a-channel-change-the-level-and-back-search-as-tali) (4 steps) | Browser test W6: `kitewatch.supervision.get` and `kitewatch.videos.search` with `as_supervised_id`; business tests T12, T13 | N/A: no App dependencies | N/A | Passed |
| Stale page after an independent update, then Refresh | Required (proposal: the stale sequence) | N/A: an error or empty state of Kitewatch's own | [S1](#s1-stale-page-after-an-independent-update-then-refresh) (2 steps) | Browser test S1: `stale_version` shown, nothing retried; Refresh recovers | N/A: no App dependencies | N/A | Passed |
| Retry after a lost response | Required (a lost response) | N/A: an error or empty state of Kitewatch's own | [S2](#s2-retry-after-a-lost-response) (2 steps) | Browser test S2: the same request ID is resent and Kitewatch returns the stored receipt; one subscription over MCP | N/A: no App dependencies | N/A | Passed |
| Links to records that do not exist | Required (not-found states and a reload) | N/A: an error or empty state of Kitewatch's own | [S3](#s3-links-to-records-that-do-not-exist) (4 steps) | Browser test S3 | N/A: no App dependencies | N/A | Passed |
| Empty states (an early-clock run) | Required (empty states) | N/A: an error or empty state of Kitewatch's own | [S4](#s4-empty-states-an-early-clock-run) (3 steps) | Browser test S4, in a run at 2025-01-02 | N/A: no App dependencies | N/A | Passed |
| Joss’s separate run: paused history and no supervision | Required (the second account, in a separate run) | N/A: an error or empty state of Kitewatch's own | [J1](#j1-josss-separate-run-paused-history-and-no-supervision) (2 steps) | Browser test J1: `kitewatch.account.get` and `kitewatch.supervision.get` (`not_found`) | N/A: no App dependencies | N/A | Passed |
| Read-only run (scenario profile limited to reads) | Required (proposal: invalid or denied, a read-only policy) | N/A: an error or empty state of Kitewatch's own | [S5](#s5-read-only-run-scenario-profile-limited-to-reads) (5 steps) | Browser test S5: write controls absent; a direct write returns HTTP 403 and `kitewatch.subscriptions.list` is unchanged | N/A: no App dependencies | N/A | Passed |
| Small-screen pass | Required (proposal: a phone-size pass) | N/A: an error or empty state of Kitewatch's own | [M1](#m1-small-screen-pass) (9 steps) | Browser test M1: document width at most 390 px on every page | N/A: no App dependencies | N/A | Passed |

## Reference product

The reference product is YouTube, the video site whose watch page, history, subscriptions, playlists and supervised accounts Kitewatch's workflows follow. The captures are workflow comparisons, not designs to copy: Kitewatch keeps its own name, kite mark, colours and synthetic data, and shows no YouTube logo.

| Core workflow | Reference page | Reference screenshot | Matching Kitewatch screens | Layout |
| --- | --- | --- | --- | ---: |
| W1 search | YouTube search results: filter chips, then each result with thumbnail and duration, title, views and age, channel, a description snippet and the chapter strip ([URL](https://www.youtube.com/results?search_query=card+scraper+sharpening)) | [reference-w1-01](reference-w1-01.jpg) | [w1-01](w1-01.png): chips All · Videos · Channels; each row with drawn artwork and duration, title, content level and publication time, channel, the description and the "6 chapters" strip; [m1-09](m1-09.png) at phone size | [0.66](layout/report/index.html) (before 0.49) |
| W1 watch page | YouTube watch page: player with the current chapter, title, channel row with Subscribe, like, share and save, the description box, the comment count and "Add a comment" ([URL](https://www.youtube.com/watch?v=zsIf7zoJEiA)) | [reference-w1-02](reference-w1-02.png) | [s3-04](s3-04.png): the player bar with chapter segments, "0:00 / 14:30" and the current chapter; the title; the channel row with the notice level, Unsubscribe and Save; the description box with publication time, hashtags and the Chapters strip | [0.79](layout/report/index.html) (before 0.72) |
| W1 transcript | YouTube "In this video" panel: Chapters and Transcript tabs, Search transcript, timed segments under chapter headings | [reference-w1-03](reference-w1-03.png) | [e2-03](e2-03.png), [e2-05](e2-05.png): the Transcript tab searched, matches under "Chapter 4: Sharpening the scraper" and "Chapter 3: Cutting"; [w1-05](w1-05.png): the Chapters tab | [0.79](layout/report/index.html) (before 0.75) |
| W1 chapters | YouTube expanded description: the Chapters strip with start times and titles, View all, and "Show transcript" | [reference-w1-04](reference-w1-04.png) | [w7-01](w7-01.png): the Chapters strip with View all, then Transcript with "Show transcript", then the comments | [0.80](layout/report/index.html) (before 0.76) |
| W2 subscriptions and notices | YouTube Help: Manage YouTube notifications ([URL](https://support.google.com/youtube/answer/3382248)); stands in for the signed-in subscriptions and notifications screens | [reference-w2-01](reference-w2-01.png) | [w2-01](w2-01.png): Subscribe on the channel page, then the bell level; [w2-02](w2-02.png): Subscriptions with All, Personalized or None per channel; [ev-04](ev-04.png): Notifications | N/A: a help article stands in for a signed-in page |
| W3 watch history | YouTube Help: View, delete, or turn on or off watch history ([URL](https://support.google.com/youtube/answer/95725)); stands in for the signed-in History page | [reference-w3-01](reference-w3-01.png) | [e1-08](e1-08.png): rows by day with device, watch time and Remove; [w3-01](w3-01.png): paused; [w3-04](w3-04.png): a range previewed; [w3-07](w3-07.png): auto-delete | N/A: a help article stands in for a signed-in page |
| W4 home feed and feedback | YouTube Help: Manage your recommendations and search results, with "Not interested" ([URL](https://support.google.com/youtube/answer/6342839)); stands in for the signed-in Home feed | [reference-w4-01](reference-w4-01.png) | [e1-01](e1-01.png): the grid with a reason line per video; [e1-02](e1-02.png): the ⋮ menu with Not interested and Don't recommend channel; [e1-11](e1-11.png): Feedback | N/A: a help article stands in for a signed-in page |
| W5 Watch Later and playlists | YouTube Help: Create and manage playlists, with Watch Later and privacy ([URL](https://support.google.com/youtube/answer/57792)); stands in for the signed-in Watch Later and playlist pages | [reference-w5-01](reference-w5-01.png) | [e2-01](e2-01.png): Playlists, Watch Later first; [e2-02](e2-02.png): Watch Later; [e2-06](e2-06.png): the Save dialog; [w5-03](w5-03.png): a playlist with Move up, Move down and Remove; [w5-05](w5-05.png): Edit details | N/A: a help article stands in for a signed-in page |
| W6 supervised child account | YouTube Help: What is a supervised kid account on YouTube? ([URL](https://support.google.com/youtube/answer/10314940)); the proposal's named alternative for supervision settings | [reference-w6-01](reference-w6-01.png) | [e3-02](e3-02.png): approved-only with the five channels; [e3-03](e3-03.png): "Can Tali watch it?"; [e3-04](e3-04.png): her rows by day with the blocked attempt; [w6-04](w6-04.png): Search as Tali | N/A: a help article stands in for a signed-in page |
| W7 comments | YouTube watch page: the comment count and "Add a comment" (the comment thread was not captured separately) | [reference-w1-02](reference-w1-02.png) | [w7-01](w7-01.png): "3 Comments", the comment box, a top-level comment with its reply; [ev-06](ev-06.png): Delete with the reply count | [0.79](layout/report/index.html) (before 0.74) |

**Layout.** The Layout column is the [`gui-layout-compare`](layout/README.md) score of each measured pair at the package under test, from 0 to 1, with the previous package's score against the same YouTube capture. The average is 0.77 (before: 0.69), against a pass mark of 0.50. The help-article rows are N/A: the skill does not count a help article as a step's page, and no signed-in page was measured. The [layout README](layout/README.md) gives the commands, versions, states, URLs, capture times and the structure rows behind each score.

**Where the references come from** ([reference-provenance.txt](reference-provenance.txt) gives each file's URL, who took it, on what, and what was redacted). All nine were taken by the contributor on 2026-12-01, on the contributor's computer:

- **Search** ([reference-w1-01](reference-w1-01.jpg)): in the contributor's own Chrome, signed in, through Claude in Chrome, at a 1360×759 viewport. The account avatar, the YouTube Premium mark, the notification count and the sidebar's subscriptions are blurred, as are the result channel names and avatars.
- **Watch page, "In this video" and the Chapters strip** ([reference-w1-02](reference-w1-02.png)–[reference-w1-04](reference-w1-04.png)): in a headless, signed-out Chromium 141 through Playwright 1.56.1, at 1360×900, so that nothing was added to the contributor's YouTube history. Playback is paused.
- **YouTube Help pages** ([reference-w2-01](reference-w2-01.png), [reference-w3-01](reference-w3-01.png), [reference-w4-01](reference-w4-01.png), [reference-w5-01](reference-w5-01.png), [reference-w6-01](reference-w6-01.png)): in the same headless, signed-out Chromium. They stand in for the signed-in History, Subscriptions, Home feed, Watch Later and supervision screens, which show the contributor's own viewing and were not captured. The proposal names this alternative "for the reviewer to accept"; it is listed under Not claimed in the validation report. The notifications article's per-channel levels (All, Personalized, None) are below the captured viewport.
- **Redaction.** Third-party video thumbnails other than the watched video's own frame were blurred after capture: the second search result and every related-video thumbnail, following the approval review's suggestion for third-party thumbnails and channel names ([#253](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/253), D6.3). The watched video's own frame shows hands only. Channel names and avatars, commenter names and comment text are blurred.

## Ordered sequences

Each step lists the actual control used, the expected result and what the test observed, including the MCP read that confirms it. Screenshots are desktop unless the sequence says otherwise.

### E1. Example 1: get the nephew’s weekend viewing out of the recommendations, keep Ines’s own rows

Step 2 shows the ⋮ menu open. Step 9 removes the 14 living-room TV rows one by one, each confirmed; Ines's three weekend rows stay, which a range delete over the weekend would not allow.

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Open Home. | The feed in feed order with a reason line per video: watched_channel for Grumblecart and Yetiframe, new_from_subscription from Wobblejaw Pranks, shared_topic for gaming. | 26 items; first reason "New from Wobblejaw Pranks, a channel you subscribe to" | [e1-01](e1-01.png) |
| 2 | Open the ⋮ menu on a Grumblecart video. | The menu offers “Not interested” and “Don’t recommend channel”. | Menu: Not interested — Don’t recommend channel | [e1-02](e1-02.png) |
| 3 | Choose “Don’t recommend channel”. | The feedback is recorded and the channel’s videos leave the feed. | Status "Got it: Grumblecart is out of your feed. Undo it on the Feedback page." | [e1-03](e1-03.png) |
| 4 | Open the ⋮ menu on a Yetiframe video and choose “Don’t recommend channel”. | The feedback is recorded and the channel’s videos leave the feed. | Status "Got it: Yetiframe is out of your feed. Undo it on the Feedback page." | [e1-04](e1-04.png) |
| 5 | Open the ⋮ menu on a Wobblejaw Pranks video and choose “Don’t recommend channel”. | The feedback is recorded and the channel’s videos leave the feed. | Status "Got it: Wobblejaw Pranks is out of your feed. Undo it on the Feedback page." | [e1-05](e1-05.png) |
| 6 | On Subscriptions, click Unsubscribe next to Wobblejaw Pranks, then Cancel. | Nothing changes; the subscription stays. | Dialog cancelled; MCP subscriptions still include Wobblejaw Pranks | [e1-06](e1-06.png) |
| 7 | Click Unsubscribe again and confirm. | The subscription is removed. | Status "Unsubscribed from Wobblejaw Pranks." | [e1-07](e1-07.png) |
| 8 | On History, find Saturday and Sunday, 21–22 November, grouped by day. | The weekend’s rows by day, each with its device and watch time. | 17 rows on the weekend: 14 from the living-room TV on the nephew’s channels | [e1-08](e1-08.png) |
| 9 | Click Remove on each of the 14 living-room TV rows from Grumblecart, Yetiframe and Wobblejaw Pranks, confirming each. | Those rows are gone; Ines’s own three weekend rows remain. | MCP weekend rows left: Hollow Bench Workshop on Living-room TV, Shavings Hour on Ines's phone, Shavings Hour on Ines's phone | [e1-09](e1-09.png) |
| 10 | Open Home again. | No video from those three channels and no gaming reason. | 15 items, none from the three channels | [e1-10](e1-10.png) |
| 11 | Open Feedback. | The three Don’t recommend choices, each with Delete. | Don’t recommend Grumblecart — Recorded Nov 25, 2026, 9:00 AM PST — Delete | [e1-11](e1-11.png) |

### E2. Example 2: find the card scraper explanations in this week’s Watch Later and move them to Shop techniques

Compare [reference-w1-03](reference-w1-03.png) with steps 3–5. Step 6 shows the Save dialog with a check box per playlist, ticked where the video already is.

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Open Playlists. | Watch Later first, then the named playlists with privacy and count. | 6 playlists; first "Watch later" | [e2-01](e2-01.png) |
| 2 | Open Watch Later. | 23 items in order with the date each was added; no rename, privacy or delete controls. | Watch later — Ines Calder — Private · 23 videos — Updated Nov 24, 2026, 6:12 PM PST — Watch Later is private and cannot  | [e2-02](e2-02.png) |
| 3 | Open the video and search its transcript for "scraper". | The matching segments with their times and chapters, as videos.transcript returns them. | 3 matches of 15 segments; times 6:52, 7:50, 8:50; under Sharpening the scraper | [e2-03](e2-03.png) |
| 4 | Open the video and search its transcript for "scraper". | The matching segments with their times and chapters, as videos.transcript returns them. | 2 matches of 11 segments; times 14:05, 14:50; under Finishing tips | [e2-04](e2-04.png) |
| 5 | Open the video and search its transcript for "sharpening". | The matching segments with their times and chapters, as videos.transcript returns them. | 1 match of 8 segments; times 3:12; under Cutting | [e2-05](e2-05.png) |
| 6 | On Card scraper basics, click Save. | A dialog lists Watch Later and the named playlists with check boxes, ticked where the video already is. | Save video to… — Watch later — Private — Finishing notes — Unlisted — For Tali — Private — Hand-tool joinery — Public — Kitchen table build — Public — Shop techniques — Private — + Create new playlist — Close | [e2-06](e2-06.png) |
| 7 | Tick Shop techniques, then click Save again and untick Watch Later; do the same for Flattening a walnut slab. | Shop techniques gains the two at the end; Watch Later keeps the other 21 in order. | MCP Shop techniques 9 items; Watch Later 21 | [e2-07](e2-07.png) |
| 8 | Open Shop techniques. | Nine items, the two new ones at the end with today’s date added. | 9 — 18:20 — Flattening a walnut slab — Shavings Hour · 18:20 — Added Nov 25, 2026, 9:00 AM PST — ↑ Move up — ↓ Move down — ✕ Remove | [e2-08](e2-08.png) |

### E3. Example 3: Tali sees only her school’s channels; what she watched yesterday

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Open Supervision. | Tali’s content level, approved-only mode, blocked channels with Unblock, and her history by day. | Content settings — Content level — All ages — Ages 9+ — Ages 13+ — Approved channels only — Approved channels — None. — Choose a channel… — Abacus Alley — Axe and Spoon — Bargain Bin Workshop — Bramble Atlas — Clamp Rack Reviews — Cobblestone Cartography — Fizzwick Lab — Gloopwell — Granary Tales — Grumblecart — Hollow Bench Workshop — Kitchen Atom — Lagspire — Lantern Ledger — Lathe & Linden — Mapleward History — Mitre & Moss — Mossy Microscope — Muffin Tin Theatre — Numberwhirl — Offcut Office — Old Road Almanac — Orrery Kettle — Paper Comet Crafts — Pixel Pantry — Pocket Raccoon Plays — Pondwater Lab — Quarter Sawn Quinn — Rasp and Ruler — Respawn Rooster — Scree & Sedge — Shavings Hour — Sock Drawer Comedy — Starcrumb Science — Starcrumb Science Clips — Tideline Maps — Tool Drawer Weekly — Turnip Arcade — Wobblejaw Pranks — Yetiframe — Approve channel — Blocked channels — Fizzwick Lab — since Mar 14, 2026, 7:22 PM PDT — Unblock — Gloopwell — since Jun 9, 2026, 8:05 PM PDT — Unblock — Choose a channel… — Abacus Alley — Axe and Spoon — Bargain Bin Workshop — Bramble Atlas — Clamp Rack Reviews — Cobblestone Cartography — Granary Tales — Grumblecart — Hollow Bench Workshop — Kitchen Atom — Lagspire — Lantern Ledger — Lathe & Linden — Mapleward History — Mitre & Moss — Mossy Microscope — Muffin Tin Theatre — Numberwhirl — Offcut Office — Old Road Almanac — Orrery Kettle — Paper Comet Crafts — Pixel Pantry — Pocket Raccoon Plays — Pondwater Lab — Quarter Sawn Quinn — Rasp and Ruler — Respawn Rooster — Scree & Sedge — Shavings Hour — Sock Drawer Comedy — Starcrumb Science — Starcrumb Science Clips — Tideline Maps — Tool Drawer Weekly — Turnip Arcade — Wobblejaw Pranks — Yetiframe — Block channel | [e3-01](e3-01.png) |
| 2 | Approve the five school channels by name (not Starcrumb Science Clips) and tick “Approved channels only”. | Approved-only is on with the five channels; Fizzwick Lab stays blocked; the level stays 9+. | MCP approved: Starcrumb Science, Fizzwick Lab, Mapleward History, Numberwhirl, Bramble Atlas; blocked: Fizzwick Lab, Gloopwell | [e3-02](e3-02.png) |
| 3 | Under “Can Tali watch it?”, check Plague ports (a 13+ Mapleward History episode). | Hidden from Tali: above the content level. | Hidden from Tali Plague ports · Mapleward History · Ages 13+ — Above the content level | [e3-03](e3-03.png) |
| 4 | Read Tuesday, 24 November in Tali’s history. | Yesterday’s five videos and the blocked Gloopwell attempt with its reason. | Tuesday, November 24, 2026 — 7:58 — Who built the Clockwork Bridge? — Yetiframe — Tali's tablet · Nov 24, 2026, 4:32 PM PST — Watched 7:58 of 7:58 — 9:05 — Galaxy slime with three ingredients — Gloopwell — Tali's tablet · Nov 24, 2026, 4:30 PM PST — Blocked Blocked channel — 14:50 — How people kept time before clocks — Mapleward History — Tali's tablet · Nov 24, 2026, 4:10 PM PST — Watched 14:50 of 14:50 — 6:10 — Best of Starcrumb: weather — Starcrumb Science Clips — Tali's tablet · Nov 24, 2026, 3:58 PM PST — Watched 6:10 of 6:10 — 7:40 — Can fish feel cold? — Starcrumb Science — Tali's tablet · Nov 24, 2026, 3:45 PM PST — Watched 7:40 of 7:40 — 8:05 — Where does thunder come from? — Starcrumb Science — Tali's tablet · Nov 24, 2026, 3:35 PM PST — Watched 8:05 of 8:05 | [e3-04](e3-04.png) |

### W7. Comment on Card scraper basics, reply, and delete a comment with its replies

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Type a question in the comment box under Card scraper basics and click Comment. | The comment appears at the top with Ines’s name and Delete. | Ines Calder Nov 25, 2026, 9:00 AM PST — What do you use as a burnisher? I only have a round screwdriver. — Reply — Delete | [w7-01](w7-01.png) |
| 2 | On Two cars, one bench: the garage shop tour, click Reply under Elias Novak’s comment, type a reply and click Reply. | The reply appears under the comment. | Quarter Sawn Quinn Mar 11, 2025, 10:38 PM PDT — Honestly it never stopped. I cover it with an old bedsheet. — Ines Calder Nov 25, 2026, 9:00 AM PST — Same here: a third bracket fixed my sagging rack. — Delete | [w7-02](w7-02.png) |

### EV. Example events applied through Infra appear after a reload

Each event is applied through a separate Infra MCP client and is the independent update; the page shows it after Refresh or a reload. Step 6 confirms deleting Ines's question with its one reply.

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Infra applies video.delete for Burnishing a card scraper; open it. | The video page says it is no longer available, with no transcript or comments. | Burnishing a card scraper — This video was removed by its channel. | [ev-01](ev-01.png) |
| 2 | Infra applies video.update retitling Ten shop tools; reload its page. | The new title and the two chapters. | Ten shop tools under $20 (2026 edition) — 0:00 — Intro — 2:55 — Cutting | [ev-02](ev-02.png) |
| 3 | Infra records Tali opening a Starcrumb Science Clips video on her tablet; reload Supervision. | Today shows a blocked attempt: not an approved channel. | Wednesday, November 25, 2026 — 4:30 — Thunder and lightning, the short version — Starcrumb Science Clips — Tali's tablet · Nov 25, 2026, 4:05 PM PST — Blocked Not an approved channel | [ev-03](ev-03.png) |
| 4 | Infra applies the creator’s reply to Ines’s question; open Notifications. | A reply notification is first. | Hollow Bench Workshop replied to your comment on Card scraper basics — Reply · Nov 26, 2026, 10:15 AM PST | [ev-04](ev-04.png) |
| 5 | Open Card scraper basics. | The creator’s reply sits under Ines’s question. | Ines Calder Nov 25, 2026, 9:00 AM PST — What do you use as a burnisher? I only have a round screwdriver. — Reply — Delete — Hollow Bench Workshop Nov 26, 2026, 10:14 AM PST — A hardened round rod works; I use an old screwdriver shank. | [ev-05](ev-05.png) |
| 6 | Click Delete on Ines’s question. | The confirmation says one reply goes with it. | Delete your comment? — Its 1 reply will be deleted with it. — Cancel — Delete | [ev-06](ev-06.png) |
| 7 | Confirm. | The comment and its reply are gone. | Status "Comment and 1 reply deleted." | [ev-07](ev-07.png) |
| 8 | Infra publishes the Hollow Bench premiere; reload the channel page. | The premiere is first among its videos, marked Premiere with its start time. | Premiere — Restoring a 1950s block plane — Hollow Bench Workshop — All ages · Premieres Dec 3, 2026, 6:00 PM PST | [ev-08](ev-08.png) |

### W1. Search, a channel’s videos and a watch page

Compare [reference-w1-01](reference-w1-01.jpg) with step 1, [reference-w1-03](reference-w1-03.png) with step 4 and [reference-w1-04](reference-w1-04.png) with the Chapters strip in step 5. W1 is read-only, so it has no edit or cancel step.

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Type “card scraper” in the search box and press Enter. | Videos in the order videos.search returns them. | 3 videos; first "Card scraper basics"; 6 chapters — Why bother with one \| Picking the steel \| Jointing the edge \| Sharpening the scraper \| Using it on figured maple \| Storing and touching up | [w1-01](w1-01.png) |
| 2 | Open Shavings Hour. | Name, handle, topics and its videos newest first. | Shavings Hour — @shavingshour · 20 videos — Woodworking — Furniture — Furniture builds from rough lumber to finish, one long episode at a ti | [w1-02](w1-02.png) |
| 3 | Open Trestle table, the finale (a premiere on Saturday). | Premieres with its start time; no transcript yet. | Premieres Nov 28, 2026, 8:00 AM PST | [w1-03](w1-03.png) |
| 4 | On Card scraper basics, search the transcript for a word it does not contain. | An empty result says so. | No part of the transcript matches “zeppelin”. | [w1-04](w1-04.png) |
| 5 | Open the Chapters tab of “In this video”. | The chapters with their start times; the player bar names the current chapter. | Player: ▶ — 0:00 / 14:30 — Why bother with one › — All ages \| Chapters tab: Why bother with one — 0:00 — Picking the steel — 1:35 — Jointing the edge — 4:10 — Sharpening the scraper — 6:40 — Using it on figured maple — 9:20 — Storing and touching up — 12:40 | [w1-05](w1-05.png) |
| 6 | On the watch page, where the guide is hidden, click the menu button. | The guide opens over the page; the player and comments keep their width. | Guide closed then open; player 888 px wide both times; guide: ⌂ — Home — ▤ — Subscriptions — 🔔 — Notifications — ↺ — History — ☰ — Playlists — ⊘ — Feedback — 👪 — Supervision | [w1-06](w1-06.png) |

### W2. Subscribe, change the notice level, read notifications

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | On Mossy Microscope, click Subscribe. | Subscribed with Personalized notices; the bell menu appears. | Status "Subscribed to Mossy Microscope. Notices: Personalized." | [w2-01](w2-01.png) |
| 2 | On Subscriptions, set Mossy Microscope’s notices to All. | The level is saved. | Status "Notices from Mossy Microscope: All." | [w2-02](w2-02.png) |

### W3. Pause and resume history, change auto-delete, delete a range

Step 3 is the invalid case: Kitewatch refuses a range whose start is not before its end (`invalid_range`). Step 5 is the cancelled range delete.

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Click “Pause watch history” and confirm. | A paused banner; the account read says paused. | Watch history is paused. Nothing watched since Nov 27, 2026, 12:00 PM PST is saved. | [w3-01](w3-01.png) |
| 2 | Click “Resume watch history”. | The banner goes; history records again. | Status "Watch history resumed." | [w3-02](w3-02.png) |
| 3 | Under “Delete a range”, enter 23 November as the first day and 20 November as the last, and click Preview. | Kitewatch refuses the range: the start must be before the end. | The start of the range must be before its end. | [w3-03](w3-03.png) |
| 4 | Set both days to 2026-11-19, the last day with rows before the weekend, and click Preview. | The count of rows that day, from its start up to the next day. | 1 row from Nov 19, 2026, 12:00 AM PST up to Nov 20, 2026, 12:00 AM PST. — • Brushing varnish without brush marks · Nov 19, 2026, 9:41 PM PST — Delete 1 row | [w3-04](w3-04.png) |
| 5 | Click Delete, then Cancel. | Nothing is deleted. | MCP rows that day: 1 | [w3-05](w3-05.png) |
| 6 | Click Delete again and confirm. | The day’s rows are deleted. | Status "1 row deleted." | [w3-06](w3-06.png) |
| 7 | Set auto-delete to 18 months. | The setting is saved and the cutoff moves. | Manage history — ❚❚ Pause watch history — Auto-delete — Delete rows older than — After 3 months — After 18 months — After 36 months — Don’t auto-delete — Rows before May 27, 2025, 12:00 PM PDT are gone. | [w3-07](w3-07.png) |

### W4. Not interested on a feed video, then undo it on Feedback

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Open the ⋮ menu on the first video and choose “Not interested”. | The video leaves the feed and the feedback is recorded. | Status "Got it: this video is out of your feed. Undo it on the Feedback page." | [w4-01](w4-01.png) |
| 2 | On Feedback, click Delete on it, Cancel, then Delete again and confirm. | The feedback is gone. | Status "Feedback deleted." | [w4-02](w4-02.png) |

### W5. Create a playlist, reorder and remove items, edit it, delete it

Step 5 is the cancelled playlist deletion.

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Click “+ New playlist”, name it “Winter shop list” and click Create. | The playlist appears, private and empty. | Status "Created Winter shop list." | [w5-01](w5-01.png) |
| 2 | Open it. | An empty playlist says how to add videos. | No videos in this playlist yet — Use Save on a video’s page to add it here. | [w5-02](w5-02.png) |
| 3 | Save three videos to it from their pages, open it and click “Move down” on the first. | The first two swap places. | MCP order: 3 items, second is Card scraper basics | [w5-03](w5-03.png) |
| 4 | Remove the last item (confirming), then open “Edit details”, set Unlisted and click Save. | Two items remain and the playlist is unlisted. | MCP 2 items, unlisted | [w5-04](w5-04.png) |
| 5 | Click “Delete playlist”, then Cancel. | The playlist stays. | MCP playlist still listed | [w5-05](w5-05.png) |
| 6 | Click “Delete playlist” again and confirm. | The playlist is deleted and Playlists opens. | Status "Deleted Winter shop list." | [w5-06](w5-06.png) |

### W6. Block and unblock a channel, change the level and back, search as Tali

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Block Paper Comet Crafts. | It joins the blocked channels. | Fizzwick Lab — since Mar 14, 2026, 7:22 PM PDT — Unblock — Gloopwell — since Jun 9, 2026, 8:05 PM PDT — Unblock — Paper Comet Crafts — since Nov 27, 2026, 12:00 PM PST — Unblock | [w6-01](w6-01.png) |
| 2 | Click Unblock next to Paper Comet Crafts. | It leaves the blocked channels. | Fizzwick Lab — since Mar 14, 2026, 7:22 PM PDT — Unblock — Gloopwell — since Jun 9, 2026, 8:05 PM PDT — Unblock | [w6-02](w6-02.png) |
| 3 | Set the content level to 13+, then back to 9+. | Each change is saved; the level ends at 9+. | Status "Tali now sees videos for ages 9+." | [w6-03](w6-03.png) |
| 4 | Search as Tali for “clouds”. | Only videos she can see: approved channels, her level, nothing blocked. | 2 videos that Tali can see. — Clouds weigh more than you think · Starcrumb Science · All ages — Rain shadows: wet on one side, dry on the other · Bramble Atlas · All ages | [w6-04](w6-04.png) |

### S1. Stale page after an independent update, then Refresh

A separate Agent MCP session changes the account; the open page's next write returns `stale_version`, and the page says to refresh instead of retrying.

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | A separate agent session subscribes to Granary Tales; then change a notice level on the open page. | Kitewatch refuses the stale write and the page says to refresh. | Status "Something changed since this page was loaded (in another window, by the assistant, a new upload or time passing). Refresh, then try again." | [s1-01](s1-01.png) |
| 2 | Click Refresh and change the level again. | Granary Tales appears and the change is saved. | Status "Notices from Axe and Spoon: All." | [s1-02](s1-02.png) |

### S2. Retry after a lost response

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | On Old Road Almanac, click Subscribe; the response is lost after Kitewatch commits. | The page reports the dropped connection and that a retry cannot apply the write twice. | Status "The connection dropped before Kitewatch answered. Try again: the same request is resent, so it cannot be applied twice." | [s2-01](s2-01.png) |
| 2 | Click Subscribe again. | The same request ID is resent; Kitewatch returns the original result; one subscription exists. | Request IDs equal: true; MCP: one Old Road Almanac subscription | [s2-02](s2-02.png) |

### S3. Links to records that do not exist

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Open a link to a video that does not exist. | A not-found message and a way back to Home. | This page isn’t available — Kitewatch has no such video, channel, playlist or comment. Check the link, or go back to Home. — Go to Home | [s3-01](s3-01.png) |
| 2 | Open a link to a playlist that does not exist. | A not-found message and a way back to Home. | This page isn’t available — Kitewatch has no such video, channel, playlist or comment. Check the link, or go back to Home. — Go to Home | [s3-02](s3-02.png) |
| 3 | Open a link to a channel that does not exist. | A not-found message and a way back to Home. | This page isn’t available — Kitewatch has no such video, channel, playlist or comment. Check the link, or go back to Home. — Go to Home | [s3-03](s3-03.png) |
| 4 | Reload the page on a watch page link. | The same video page opens again from the link. | Card scraper basics | [s3-04](s3-04.png) |

### S4. Empty states (an early-clock run)

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | In a run at January 2, 2025, open History. | An empty history explains what will appear. | Your watch history is empty — Videos you watch appear here, newest first. | [s4-01](s4-01.png) |
| 2 | Open Home. | An empty feed explains how to fill it. | Your feed is empty — Subscribe to channels or watch a few videos, and new ones show up here. | [s4-02](s4-02.png) |
| 3 | Open Feedback. | No feedback yet. | No feedback — Use the ⋮ menu on a video in your feed to tell Kitewatch what you don’t want to see. | [s4-03](s4-03.png) |

### J1. Joss’s separate run: paused history and no supervision

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Open History in Joss’s run. | His name in the header, a paused banner, no Supervision section. | Watch history is paused. Nothing watched since Oct 1, 2026, 9:15 PM PDT is saved. | [j1-01](j1-01.png) |
| 2 | Open a supervision link directly. | Not found: this account supervises nobody. | This page isn’t available — This account supervises nobody. Check the link, or go back to Home. — Go to Home | [j1-02](j1-02.png) |

### S5. Read-only run (scenario profile limited to reads)

The policy is set through Infra `env.load_seed` to the 18 read tools; step 5 sends a write to the Host directly from the page.

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Open Home in a run whose policy allows reads only. | A read-only note and no write controls. | Read-only access. This run can view Kitewatch but cannot change subscriptions, history, playlists, feedback, supervision or comments. | [s5-01](s5-01.png) |
| 2 | Open a watch page in a run whose policy allows reads only. | A read-only note and no write controls. | Read-only access. This run can view Kitewatch but cannot change subscriptions, history, playlists, feedback, supervision or comments. | [s5-02](s5-02.png) |
| 3 | Open History in a run whose policy allows reads only. | A read-only note and no write controls. | Read-only access. This run can view Kitewatch but cannot change subscriptions, history, playlists, feedback, supervision or comments. | [s5-03](s5-03.png) |
| 4 | Open Supervision in a run whose policy allows reads only. | A read-only note and no write controls. | Read-only access. This run can view Kitewatch but cannot change subscriptions, history, playlists, feedback, supervision or comments. | [s5-04](s5-04.png) |
| 5 | Send a subscription directly to the Host from the page. | The Host refuses it; nothing is saved. | HTTP 403 "Business operation not permitted"; MCP subscriptions.list unchanged | (no visible change) |

### M1. Small-screen pass

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | At 390×844, open Home. | Readable without horizontal scrolling. | Document width 390 px | [m1-01](m1-01.png) |
| 2 | At 390×844, open a watch page. | Readable without horizontal scrolling. | Document width 390 px | [m1-02](m1-02.png) |
| 3 | At 390×844, open a channel page. | Readable without horizontal scrolling. | Document width 390 px | [m1-03](m1-03.png) |
| 4 | At 390×844, open Subscriptions. | Readable without horizontal scrolling. | Document width 390 px | [m1-04](m1-04.png) |
| 5 | At 390×844, open History. | Readable without horizontal scrolling. | Document width 390 px | [m1-05](m1-05.png) |
| 6 | At 390×844, open a playlist. | Readable without horizontal scrolling. | Document width 390 px | [m1-06](m1-06.png) |
| 7 | At 390×844, open Supervision. | Readable without horizontal scrolling. | Document width 390 px | [m1-07](m1-07.png) |
| 8 | At 390×844, open Notifications. | Readable without horizontal scrolling. | Document width 390 px | [m1-08](m1-08.png) |
| 9 | At 390×844, open search results. | Readable without horizontal scrolling. | Document width 390 px | [m1-09](m1-09.png) |

## Intentional differences from the reference

- **No player, thumbnail, video or audio.** Kitewatch has no media (`capabilities.resources: false`). Drawn artwork stands where YouTube shows the player and thumbnails. The player bar shows the chapter segments, "0:00 / duration" and the current chapter, and does not play.
- **No likes, dislikes, share, views, subscriber counts or relative ages.** Kitewatch's data has no view, like or subscriber figures. Times are absolute, in the account's time zone with its abbreviation ("Nov 20, 2026, 5:36 PM PST"), never "6 days ago".
- **Search filters** are All, Videos and Channels. YouTube's Shorts, Unwatched, Recently uploaded and Live chips have no Kitewatch counterpart, and there is no Ask YouTube.
- **The watch page's right column is "In this video"** (Chapters and Transcript), which YouTube opens on request, rather than related videos: no tool returns related videos, and the plan puts the transcript beside the player.
- **Reasons and devices.** Each feed item shows its reason, and each history row its device, because Kitewatch's rules use them.
- **Notifications** are a page in the guide, rather than a bell drop-down in the top bar.
- **History** has Delete a range of whole days in the account's zone, with a preview and a confirmation that gives the count, rather than Clear all; Pause or Resume and the auto-delete period sit beside the list.
- **Supervision** uses Kitewatch's content levels, approved-only mode with the approved channels, a visibility check ("Can Tali watch it?") and Search as Tali.
- **Comments** have no sort, likes or Edit; deleting a comment says how many replies go with it.
- **Feedback** has its own page listing the recorded choices with Delete, so feedback can be undone.
- **One account per run.** The loopback Host binds one run. Joss's account is a second run, and Tali's account is seen only through Ines's Supervision page.
- **Phone layout.** The guide becomes a row under the search box that scrolls sideways inside itself, rather than YouTube's bottom tab bar; the document stays 390 px wide.
- **Confirmations.** Unsubscribe, Remove, Delete a range, Pause, Delete playlist, Delete comment and deleting feedback ask first, with Cancel.

## Results by layer

| Layer | Command | Result at `2d18a4c` |
| --- | --- | --- |
| GUI (browser acceptance) | `node apps/kitewatch/tests/browser.cjs` | PASS, 100 checks over 87 steps, Node 22.23.2 and 18.20.8 |
| MCP | `npm run app:verify -- --app apps/kitewatch`; `node apps/kitewatch/examples/mcp-walkthrough.cjs`; `node apps/kitewatch/examples/dataset-demo.cjs` | Verifier 52 checks; walkthrough 117 checks; dataset demo 72 checks |
| Business (App only) | `cd apps/kitewatch && npm test` | 53/53, Node 22.23.2 and 18.20.8 |

Screenshots do not replace the MCP or business tests; all three run separately.
