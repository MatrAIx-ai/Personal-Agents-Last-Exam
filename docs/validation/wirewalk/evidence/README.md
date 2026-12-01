# Wirewalk web page: GUI evidence

Wirewalk's approved delivery was MCP only. On 2026-11-29 the reviewer asked on [#209](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/209) for an interactive GUI in addition, and the proposed scope was posted there for the maintainer to record ([scope comment](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/209#issuecomment-7263731937)). This index follows [`docs/submission-evidence.md` §1](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/main/docs/submission-evidence.md#1-gui-reference-implementation-and-workflow-sequence): the reference product, the implemented pages, an ordered sequence for each core workflow and for the error, empty and read-only states, and the test that produced each step. The page and its use are described in the App README's [Web page](../../../../apps/wirewalk/README.md#web-page) section.

**Update of 2026-12-01 (package `aa22794`).** No reviewer has asked for this update; it applies to Wirewalk what the 2026-11-30 review of two sibling Apps asked of theirs. Every time on the page is now shown in the reader's account time zone, America/Los_Angeles (no Wirewalk read returns the reader's zone; the evaluation dataset declares it), in one format: a post cell that read `Oct 10, 9:10 PM PDT` reads `Oct 10, 2026, 9:10 PM PDT`, and the post page's `9:07 PM PDT · Oct 10, 2026` reads `Oct 10, 2026, 9:07 PM PDT`. No internal ID appears on the page: the post page's printed link, whose last part is the post ID, became a "Copy link to post" link that holds the address and copies it, as X offers Copy link. Accounts keep their `@handle`, which is the account's public name. Initials avatars became small drawn pictures. Every step below is scanned for UTC, raw ISO times, clock times without PST or PDT, and internal IDs; sequence S5 checks a run whose records carry their instants at other offsets.

## Implementation under test

| Item | Value |
| --- | --- |
| App package commit | `aa227941ff156152a16f1b27930004f77fa76d05` (tree clean: yes) |
| Package SHA-256 | `3a1f106d99c6bec0481767d4d4f890ea09751aae8dc7c225d6b2273d1cabb317` |
| Host | `runtime/web/server.cjs` of the public runtime at `a4bce02` (unchanged on `main`) |
| Browser | Chromium 141.0.7390.37, driven by Playwright 1.56.1 on Node v22.23.2 |
| Viewports | Desktop 1360×900; phone 390×844 |
| Browser time zone | `Asia/Kolkata`, while the page shows every time in the reader's account zone (`America/Los_Angeles`), so a time taken from the browser's zone or a record's own offset would show; every step is scanned for UTC, raw ISO times, clock times without PST or PDT, and post, image, account and person IDs |
| Data and clock | The evaluation dataset (`apps/wirewalk/data/evaluation/`, synthetic), loaded through Infra `env.load_seed` by `apps/wirewalk/examples/web.cjs`; reader Priya (`ww-priya`). The two-account check loads Dario's task data (`examples/task-data`, `ww-dario`) into a second instance through Infra. Clock `2026-10-10T21:10:00-07:00`. |
| Runs | `browser-wirewalk-a` (sandbox), `browser-wirewalk-dario` (sandbox), `browser-wirewalk-early` (sandbox), `browser-wirewalk-read-only` (scenario), `browser-wirewalk-zones` (sandbox); one reader account instance each, all synthetic |
| Result | PASS: 58 checks over 40 steps in 10 sequences ([report.json](report.json)) |

Reproduce from the repository root (after `npm ci` and `npx playwright install chromium`):

```sh
node apps/wirewalk/tests/browser.cjs --out docs/validation/wirewalk/evidence
```

## Evidence index

| Workflow / requirement | Scope | Reference screenshots | Implemented sequence | Business and MCP tests | Dependency result | Date report | Verdict |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Feed to post | Required (reviewer's suggested feed journey; approved proposal check: read later replies) | X Home → post page → profile ([reference-w1-01](reference-w1-01.jpg)–[reference-w1-05](reference-w1-05.jpg)) | [W1](#w1-feed-to-post) (5 steps) | Browser test W1: feed and thread equal `wirewalk.feed.list` / `wirewalk.thread.get`; profile equals `wirewalk.account.get`; card and post times in the account zone | N/A: no App dependencies | N/A | Passed |
| Search to quote source | Required (approved proposal check: from a search hit, follow a quote to its source and read later replies) | X search → quoted post's source ([reference-w2-01](reference-w2-01.jpg), [reference-w2-02](reference-w2-02.jpg)) | [W2](#w2-search-to-quote-source) (4 steps) | Browser test W2: search, quote source and replies equal the MCP reads | N/A: no App dependencies | N/A | Passed |
| Bookmark and remove | Required (approved proposal check: add and remove a private bookmark) | X bookmark → Bookmarks → removed ([reference-w3-01](reference-w3-01.jpg)–[reference-w3-03](reference-w3-03.jpg)) | [W3](#w3-bookmark-and-remove) (6 steps) | Browser test W3: `wirewalk.bookmarks.list` and version; business test “bookmarks: add once, remove, retry-safe results, latest write first” | N/A: no App dependencies | N/A | Passed |
| Private bookmarks in two accounts | Required (approved proposal check: verify account isolation) | N/A: X has no matching page | [W4](#w4-private-bookmarks-in-two-accounts) (4 steps) | Browser test W4: `wirewalk.bookmarks.list` for Priya and Dario; business test “two reader instances share the public history but keep bookmarks separate” | N/A: no App dependencies | N/A | Passed |
| Stale page after an independent update | Required (stale/conflicting case; independent update and Refresh) | N/A: an error or empty state of Dayline's own | [S1](#s1-stale-page-after-an-independent-update) (4 steps) | Browser test; MCP checks in each step | N/A: no App dependencies | N/A | Passed |
| Retry after a lost response | Required (invalid/retry case) | N/A: an error or empty state of Dayline's own | [S2](#s2-retry-after-a-lost-response) (3 steps) | Browser test; MCP checks in each step | N/A: no App dependencies | N/A | Passed |
| Unknown post, no results, no bookmarks and the end of the feed | Required (not-found, no-results and empty states) | N/A: an error or empty state of Dayline's own | [S3](#s3-unknown-post-no-results-no-bookmarks-and-the-end-of-the-feed) (4 steps) | Browser test; MCP checks in each step | N/A: no App dependencies | N/A | Passed |
| Read-only account (scenario profile) | Required (denied case: read-only Task policy) | N/A: an error or empty state of Dayline's own | [S4](#s4-read-only-account-scenario-profile) (2 steps) | Browser test; MCP checks in each step | N/A: no App dependencies | N/A | Passed |
| Times in the account zone; names, not IDs | Added 2026-12-01 (account time zone and no internal IDs; not asked for by a reviewer) | N/A: checks of Wirewalk's own pages | [S5](#s5-times-in-the-account-zone-names-not-ids) (5 steps) | Browser test S5: a post stored in UTC and a reply stored at +05:30 show the same Pacific times as before; every saved time equals `wirewalk.bookmarks.list` in the account zone; the day filter equals `wirewalk.search` over the Pacific day; Copy link copies `wirewalk.post.get`'s link and prints no post ID | N/A: no App dependencies | N/A | Passed |
| Small-screen pass | Required (small-screen readability) | N/A: a layout check of Wirewalk's own pages | [M1](#m1-small-screen-pass) (3 steps) | Browser test; MCP checks in each step | N/A: no App dependencies | N/A | Passed |

## Reference product

[X](https://x.com/), the interaction reference named in the approved proposal. It is a workflow comparison, not a design to copy: Wirewalk keeps its own name, look and synthetic accounts.

| Core workflow | X page | Reference screenshot | Matching Wirewalk screens |
| --- | --- | --- | --- |
| W1 feed to post | Home timeline ([URL](https://x.com/home)) | [reference-w1-01](reference-w1-01.jpg), [reference-w1-02](reference-w1-02.jpg) | [w1-01](w1-01.png), [w1-02](w1-02.png): Home, post cells with the action row |
| W1 (continued) | A post page: the post, its time and stats, the action bar and the replies | [reference-w1-03](reference-w1-03.jpg), [reference-w1-04](reference-w1-04.jpg) | [w1-03](w1-03.png), [w1-04](w1-04.png): the post page and its conversation |
| W1 (continued) | A public profile ([URL](https://x.com/NASA)) | [reference-w1-05](reference-w1-05.jpg) | [w1-05](w1-05.png): a profile |
| W2 search to quote source | Search results, Latest, with the filters panel ([URL](https://x.com/search?q=train%20canceled&src=typed_query&f=live)) | [reference-w2-01](reference-w2-01.jpg) | [w2-01](w2-01.png): search results |
| W2 (continued) | The quoted post's source, opened from the quote, with View quotes | [reference-w2-02](reference-w2-02.jpg) | [w2-03](w2-03.png): the quoted post's source |
| W3 bookmark and remove | Bookmark added from a post ("Added to your Bookmarks") | [reference-w3-01](reference-w3-01.jpg) | [w3-02](w3-02.png): bookmark added |
| W3 (continued) | History → Bookmarks, newest first ([URL](https://x.com/i/history)) | [reference-w3-02](reference-w3-02.jpg) | [w3-03](w3-03.png): Bookmarks after a reload |
| W3 (continued) | Bookmark removed ("Removed from your Bookmarks") | [reference-w3-03](reference-w3-03.jpg) | [w3-06](w3-06.png): bookmark removed |
| W4 private bookmarks in two accounts | No matching page | N/A | — |

All X references were captured by hand on 2026-11-30 in the contributor's own signed-in Chrome, at a 1360×706 viewport. Before each capture, other people's names, handles, avatars, post text and media, the account row, and personalised panels were blurred in the page, so the layout and the interface text stay readable. On the Bookmarks page, the contributor's earlier bookmarks are fully blurred. One post was bookmarked for the capture and the bookmark was removed again. A post's handle is withheld from its URL here.

## Ordered sequences

Each step lists the actual control used, the expected result and what the test observed, including the MCP read that confirms it. Screenshots are desktop unless the sequence says otherwise.

### W1. Feed to post

Compare [reference-w1-01](reference-w1-01.jpg) and [reference-w1-02](reference-w1-02.jpg) with steps 1–2, [reference-w1-03](reference-w1-03.jpg) and [reference-w1-04](reference-w1-04.jpg) with step 4, and [reference-w1-05](reference-w1-05.jpg) with step 5.

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Open Home from the left navigation. | The public feed under the "Home" header, newest first, starting with Pine Hollow Neighbors' "Smoke over the ridge north of Pine Hollow tonight…". | 1,611 posts; first 20 shown, newest Pine Hollow Neighbors "Smoke over the ridge north of Pine Hollow…" at Oct 10, 2026, 9:10 PM PDT | [w1-01](w1-01.png) |
| 2 | Click "Show more" at the end of the timeline. | The next 20 posts are added below, from the feed cursor. | Status "Showing 40 of 1,611 posts."; 40 posts listed, the last Green Line Service "Saturday late service runs tonight as scheduled. The…" | [w1-02](w1-02.png) |
| 3 | Click the time on Tessa Lu's reply, "Which direction? The photo cuts off the destination column." | The reply's post page: "Replying to @mika-sorensen" and its time in the account's time zone. | Post page, #/feed//p10: Reply, Replying to @mika-sorensen; posted Oct 10, 2026, 9:07 PM PDT | [w1-03](w1-03.png) |
| 4 | Reload the browser tab on the post page. | The same page opens from its link alone: Mika Sorensen's post it replies to above (root first, joined by a thread line), Tessa Lu's reply, then Mika Sorensen's later reply. | Post page, 3 posts: Mika Sorensen (above, the post it replies to) → Tessa Lu (this post) → Mika Sorensen (reply) | [w1-04](w1-04.png) |
| 5 | Click Tessa Lu's name on the post. | Tessa Lu's public profile: display name, kind, bio, location, join date and her recent posts, newest first. | Tessa Lu (@tessa-lu) — Person — "Pine Hollow born and raised. Usually on the Green Line." — Location Pine Hollow — Joined Aug 30, 2021 — 52 posts; 20 recent posts, newest Tessa Lu "@green-line-ops Is the last Green Line train canceled…" | [w1-05](w1-05.png) |

### W2. Search to quote source

Compare [reference-w2-01](reference-w2-01.jpg) with step 1 and [reference-w2-02](reference-w2-02.jpg) with step 3.

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Search for "Quillfeather" in the search box at the top of the right column. | The search page: matching posts, newest first, with the total. | Results for “Quillfeather”: 118 posts; June Okoro's quote is hit 2 | [w2-01](w2-01.png) |
| 2 | Click the time on June Okoro's quote, "If you're at Quillfeather tonight, the last Green Line train is apparently canceled. Plan ahead." | The quote's post page, with the post it quotes as a bordered card and a button to open it. | Quoting Mika Sorensen (@mika-sorensen): "Board at Fennick St just switched to this. Last Green Line train tonight is canceled??" | [w2-02](w2-02.png) |
| 3 | Click "Open quoted post". | Mika Sorensen's source post opens on its own post page, with the later replies below it, then the posts quoting it and who reposted it. | Route #/post/p05; 3 posts in the conversation; 1 Reply — 1 Repost — 3 Quotes; quoted by Corvale Scanner, Devin Hart, June Okoro | [w2-03](w2-03.png) |
| 4 | Click the time on the later reply below it, Mika Sorensen's "No idea, I only caught the bottom of the board." | The reply's post page; it answers Tessa Lu. | Reply, Replying to @tessa-lu: "No idea, I only caught the bottom of the board." | [w2-04](w2-04.png) |

### W3. Bookmark and remove

Compare [reference-w3-01](reference-w3-01.jpg) with step 2, [reference-w3-02](reference-w3-02.jpg) with step 3 and [reference-w3-03](reference-w3-03.jpg) with step 6. X removes a bookmark at once; Wirewalk asks first, so that Cancel can keep it.

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Open Home; Pine Hollow Neighbors' post "Smoke over the ridge north of Pine Hollow tonight…" is not bookmarked. | The post's action row offers ☆ (Bookmark) on the right. | ☆ (Bookmark) offered; bookmarks: 127 | [w3-01](w3-01.png) |
| 2 | Click ☆ on its action row. | A confirmation at the bottom of the page; the post shows ★; Wirewalk commits one bookmark at the clock. | Status "Bookmarked. It is on your Bookmarks page."; MCP bookmarks.list: 128 bookmarks, first p18 saved_at 2026-10-10T21:10:00-07:00, version {"epoch":2,"revision":1} | [w3-02](w3-02.png) |
| 3 | Reload the browser tab, then open "Bookmarks" in the left navigation. | The post is first on Bookmarks after the reload, with the time it was saved. | Bookmarks: 128 posts, first Pine Hollow Neighbors "Smoke over the ridge north of Pine Hollow…" — ★ — Saved Oct 10, 2026, 9:10 PM PDT | [w3-03](w3-03.png) |
| 4 | Click ★ on its action row. | A confirmation dialog quotes the post and says the post itself stays. | Remove this bookmark? — This post by Pine Hollow Neighbors will leave your Bookmarks. The post itself stays on Wirewalk. — Smoke over the ridge north of Pine Hollow tonight. The county says crews are on the Cinder Fork Fire; no evacuation notices. — Cancel — Remove | [w3-04](w3-04.png) |
| 5 | Click "Cancel". | Nothing is removed. | Status "Bookmark kept."; MCP still lists p18 | [w3-05](w3-05.png) |
| 6 | Click ★ on its action row, then "Remove". | The post leaves Bookmarks. | Status "Bookmark removed."; MCP bookmarks.list 127 bookmarks, without p18 | [w3-06](w3-06.png) |

### W4. Private bookmarks in two accounts

Priya's run holds the evaluation dataset; Dario's run holds his task data, loaded through Infra. Infra snapshots confirm the two accounts (`ww-priya`, `ww-dario`).

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Priya: open Mika Sorensen's post "Board at Fennick St just switched to this. Last Green Line train tonight is canceled??" and click "Bookmark" on the post page. | Bookmarked for Priya. | Priya (ww-priya): status "Bookmarked. It is on your Bookmarks page."; Saved Oct 10, 2026, 9:10 PM PDT | [w4-01](w4-01.png) |
| 2 | Dario: open the same post. | Not bookmarked for Dario; "Bookmark" is offered. | Dario (ww-dario): Not bookmarked; MCP bookmarks.list for Dario lacks p05 | [w4-02](w4-02.png) |
| 3 | Dario: open "Bookmarks". | Only Dario's own bookmarks: Ravi Castellano's and Odile Park's analyst threads. | Dario's Bookmarks: Ravi Castellano "Same 12% shipment rise, different read: distributors filled…", Odile Park "Alder Glass shipments rose 12%. I read that…" | [w4-03](w4-03.png) |
| 4 | Dario bookmarks Pine Hollow Neighbors' "Smoke over the ridge north of Pine Hollow tonight…"; Priya reloads her Bookmarks. | Dario's bookmark does not appear for Priya. | Priya's Bookmarks: 128 posts, first Mika Sorensen "Board at Fennick St just switched to this.…", no p18; MCP: Dario has p18, Priya does not | [w4-04](w4-04.png) |

### S1. Stale page after an independent update

Step 2 is the independent update: a separate Agent MCP session on the same run, through the public interface.

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Open Tessa Lu's reply "Which direction? The photo cuts off the destination column." | Not bookmarked. | Not bookmarked | [s1-01](s1-01.png) |
| 2 | A separate Agent MCP session bookmarks Tessa Lu's "@green-line-ops Is the last Green Line train canceled tonight?…" | The open page is not changed by itself. | MCP bookmarks.add p12: committed, version {"epoch":2,"revision":4} | (no visible change) |
| 3 | On the open page, click "Bookmark". | Wirewalk refuses the stale version; a message at the bottom of the page says so and nothing is bookmarked. | Status "Something changed since this page was loaded (for example in another window or by the assistant). Refresh, then try again."; MCP bookmarks.list unchanged (129) | [s1-03](s1-03.png) |
| 4 | Click "Refresh" in the header, then "Bookmark". | The bookmark succeeds on the current version; Bookmarks now also shows the independent bookmark. | Bookmarks: first Tessa Lu "Which direction? The photo cuts off the destination…" (this page), then Tessa Lu "@green-line-ops Is the last Green Line train canceled…" (the other session) | [s1-04](s1-04.png) |

### S2. Retry after a lost response

The page offers only the action that fits the state it read, so bookmarking twice or removing a missing bookmark can only come from a retry. The test drops the response to the first bookmark after Wirewalk commits it; the page keeps the request ID, and Wirewalk answers the identical retry with the original result. The "changed nothing" receipts themselves are covered by the business tests and the MCP walkthrough.

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Open Hal Reyes's post "Anyone else at Quillfeather? Opening act ran long, main set just started."; the next response to a bookmark is dropped after Wirewalk commits it. | Not bookmarked. | Not bookmarked | (no visible change) |
| 2 | Click "Bookmark" (the response is lost). | The page reports the dropped connection and that a retry cannot apply the bookmark twice. | Status "The connection dropped before Wirewalk answered. Try again: the same request is resent, so it cannot be applied twice."; MCP shows the bookmark committed | [s2-02](s2-02.png) |
| 3 | Click "Bookmark" again. | The same request ID is resent; Wirewalk returns the original result; one bookmark exists. | Request IDs web-3fea616f-a1ed-4fe1-a64f-98f266f57eca = web-3fea616f-a1ed-4fe1-a64f-98f266f57eca; MCP bookmarks.list still 131 bookmarks, p16 once | [s2-03](s2-03.png) |

### S3. Unknown post, no results, no bookmarks and the end of the feed

Steps 3 and 4 use a run at 2025-01-01 12:00 PST, when the dataset has three posts and the reader no bookmarks.

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Open a link to a post that does not exist (#/post/no-such-post). | A not-found message; no post is open. | Status "Post is not available in Wirewalk."; Post not found — Post is not available in Wirewalk. — Go back to Home, search, or open your Bookmarks. | [s3-01](s3-01.png) |
| 2 | Search for "zzqx" in the search box at the top of the right column. | No posts found. | Filter by author, type or date — Results for “zzqx” — 0 posts — No posts found — Try other words, or remove a filter. | [s3-02](s3-02.png) |
| 3 | A reader on Jan 1, 2025 at 12:00 PM PST opens Home and scrolls to the end. | Three posts, then a note that this is the start of the feed; no "Show more". | 3 posts; You’re all caught up — That’s the first post on Wirewalk. Newer posts appear at the top after a refresh. | [s3-03](s3-03.png) |
| 4 | The same reader opens "Bookmarks". | An empty-state message explains how to bookmark. | No bookmarks yet — Use ☆ on a post, or Bookmark on its page, to keep it here. Only you can see your bookmarks. | [s3-04](s3-04.png) |

### S4. Read-only account (scenario profile)

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Open Home in a run whose policy allows reads only. | Posts show no bookmark toggle; a read-only note under the Home header explains why. | Read-only access: this account can read Wirewalk but cannot add or remove bookmarks. (6 read tools discovered; 0 toggles) | [s4-01](s4-01.png) |
| 2 | Send a bookmark directly to the Host from the page. | The Host refuses it; nothing is bookmarked. | HTTP 403 "Business operation not permitted"; MCP bookmarks.list unchanged | (no visible change) |

### S5. Times in the account zone; names, not IDs

This run loads the evaluation dataset again through Infra with three records moved to other offsets of the same instant: post p18 to UTC (`Z`), reply p10 to +05:30 and the p01 bookmark to UTC. The shipped data uses only PDT and PST offsets, so this run is what shows the page does not take a record's own offset.

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Open Home in that run. | Pine Hollow Neighbors' post, stored in UTC, shows the same Pacific time as before: Oct 10, 2026, 9:10 PM PDT. | p18 published_at 2026-10-11T04:10:00Z, shown "Oct 10, 2026, 9:10 PM PDT" | [s5-01](s5-01.png) |
| 2 | Open Tessa Lu's reply, stored at +05:30. | Its time line reads Oct 10, 2026, 9:07 PM PDT, not the stored offset. | p10 published_at 2026-10-11T09:37:00+05:30, shown "Oct 10, 2026, 9:07 PM PDT" | [s5-02](s5-02.png) |
| 3 | Open Bookmarks. | The p01 bookmark, saved in UTC, shows its saved time in the account zone; every bookmark carries PDT or PST. | 127 bookmarks; p01 saved_at 2026-10-10T22:05:00Z, shown "Saved Oct 10, 2026, 3:05 PM PDT" | [s5-03](s5-03.png) |
| 4 | Search with From and To both set to 2026-10-10. | Whole days in Pacific Time: the results are what wirewalk.search returns from 00:00 to 23:59:59 PDT on that day. | 18 posts; From and To are whole days, midnight to midnight, in Pacific Time, your account’s time zone, not your device’s. | [s5-04](s5-04.png) |
| 5 | Open Pine Hollow Neighbors' post and click "Copy link to post". | The page shows no post ID; the link is copied and is post.get's link. | Link text "Copy link to post"; copied https://wirewalk.example/@pine-hollow-neighbors/posts/… | [s5-05](s5-05.png) |

### M1. Small-screen pass

Phone viewport 390×844.

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | At 390×844, open the Home feed. | One column with the navigation bar at the bottom, readable without horizontal scrolling. | Page width 390 px; navigation bar fixed at the bottom, 390 px wide; right column hidden | [m1-01](m1-01.png) |
| 2 | At 390×844, open the conversation of Tessa Lu's reply. | One column with the navigation bar at the bottom, readable without horizontal scrolling. | Page width 390 px; navigation bar fixed at the bottom, 390 px wide; right column hidden | [m1-02](m1-02.png) |
| 3 | At 390×844, open the Bookmarks page. | One column with the navigation bar at the bottom, readable without horizontal scrolling. | Page width 390 px; navigation bar fixed at the bottom, 390 px wide; right column hidden | [m1-03](m1-03.png) |

## Intentional differences from the reference

- **Remove asks first.** X removes a bookmark at once and confirms with a toast; Wirewalk asks for confirmation with Cancel, as the evidence checklist asks for an edit/cancel case.
- **Bookmarks location.** X now lists bookmarks under History → Bookmarks; Wirewalk keeps a Bookmarks entry in its navigation.
- **Reading and bookmarking only.** The reader cannot post, reply, like, repost or follow, because Wirewalk's Agent tools only read and bookmark. New posts arrive through the Infra `post.publish` event.
- **No algorithmic timeline.** Home is the public feed, newest first; there is no "For you" ranking, trends or recommendations.
- **Images as alt text.** Post images are shown as their alt text, because the image file is not readable over the Agent connection.
- **Author filter by handle.** No tool lists accounts, so search filters take a handle.
- **One reader per run.** The loopback Host binds one run and one reader account. There is no sign-in, and a second reader is a second run.
- **The reader's own name.** X shows it in the account row and under Bookmarks. No Wirewalk tool returns the reader's own account, so those places say "Your account" and give the private bookmark count.
- **Right column.** X shows trends and suggestions there. Wirewalk has neither, so the column holds search and an "About this feed" box with real figures only.
- **Absolute times.** X shows relative times ("2h") in lists; Wirewalk shows every time as a date and time in the reader's account zone, `Oct 10, 2026, 9:07 PM PDT`, because the run clock is fixed and tasks compare times. On a phone the time takes its own line under the name and handle.
- **Drawn avatars.** X shows profile photos. No profile photo is readable over the Agent connection, so each account gets a small drawn picture (a portrait, a landscape or an emblem) picked from a hash of its handle.
- **Copy link.** X offers Copy link in a post's share menu and does not print the address; Wirewalk's post page has "Copy link to post", which holds the post's stable link and copies it.

## Results by layer

| Layer | Command | Result at `aa22794` |
| --- | --- | --- |
| GUI (browser acceptance) | `node apps/wirewalk/tests/browser.cjs` | PASS, 58 checks over 40 steps in 10 sequences, Node 22.23.2 and 18.20.8 |
| MCP | `npm run app:verify -- --app apps/wirewalk`; `node apps/wirewalk/examples/mcp-walkthrough.cjs`; `node apps/wirewalk/examples/dataset-demo.cjs` | Verifier 40 checks; walkthrough 134 checks; dataset demo 28 checks |
| Business (App only) | `cd apps/wirewalk && npm test` | 28/28, Node 22.23.2 and 18.20.8 |

Screenshots do not replace the MCP or business tests; all three run separately.
