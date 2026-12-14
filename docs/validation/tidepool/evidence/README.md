# Tidepool Audio web page: GUI evidence

Tidepool Audio's approved delivery was MCP only, and no reviewer had asked for a GUI on its plan when the page was added (the #216 review that followed asks that it follow the GUI standard, #348) ([#216](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/216)). The web page is added because a Track reviewer recorded on [#217](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/217#issuecomment-7264763096) that "A GUI or website is required of every Environment in this track". The GUI scope is offered for the maintainer to record. This index follows [`docs/submission-evidence.md` §1](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/main/docs/submission-evidence.md#1-gui-reference-implementation-and-workflow-sequence): the reference products, the implemented pages, an ordered sequence for each core workflow and for the error, empty and read-only states, and the test that produced each step. The page and its use are described in the App README's [Web page](../../../../apps/tidepool/README.md#web-page) section. After the #216 re-review of 2026-11-30 the page shows every time in the family's time zone and no record ID, draws its covers, invites by name, and follows signed-in Spotify and Pocket Casts screens for Up Next, search, the show page, the podcasts library, notifications and the plan pages (references below). Since 2026-12-14 the catalogue is real (MusicBrainz, NASA's podcasts and Hacker Public Radio), the pictures are portraits of the real artists, every page has a footer with the credits link and names itself in the browser tab, and every sequence below ran on the real-data seed.

## Implementation under test

| Item | Value |
| --- | --- |
| App package commit | `1c18ba7c71cd0e5f000caf19c8b70b7dbe49e084` (tree clean: yes) |
| Package SHA-256 | `8cf85dfeed4fa34aca9a6ea275da1cd01d1907c647a08e417b15ee8ede156346` |
| Host | `runtime/web/server.cjs` of the public runtime as on `main`: this branch merged `main` at `4d815e7`, and its `runtime/` is identical to `main` at `ee1be4b` (it serves an App's own files, which the page needs for its pictures) |
| Browser | Google Chrome 158.0.8127.108 (installed, headless), driven by Playwright 1.56.1 (the repository's pinned version, installed outside the repository) with `--channel chrome`, on Node v22.23.5 |
| Viewports | Desktop 1360×900; phone 390×844 |
| Browser time zone | `Asia/Kolkata`, so that times shown in the family's zone are distinguishable from the browser's own |
| Data and clock | The evaluation dataset (`apps/tidepool/data/evaluation/`: the real catalogue and the synthetic family), loaded through Infra `env.load_seed` by `apps/tidepool/examples/web.cjs`. Each run is one family member's account: Priya's (`tidepool-priya`, the plan manager) unless named; Kai's (`tidepool-kai`) and Sam's (`tidepool-sam`) are the same family seed bound to their accounts from `binding.json`. Listening on other devices, collaborators' edits, invitation answers, a check-in, a declined charge and time passing are applied through a separate Infra MCP client; the page never calls Infra. Clock `2026-11-24T19:00:00-08:00`. |
| Runs | `browser-tidepool-commute` (sandbox), `browser-tidepool-roadtrip` (sandbox), `browser-tidepool-kai` (sandbox), `browser-tidepool-sam` (sandbox), `browser-tidepool-flight` (sandbox), `browser-tidepool-plan` (sandbox), `browser-tidepool-more` (sandbox), `browser-tidepool-early` (sandbox), `browser-tidepool-read-only` (scenario); one reader account instance each, all synthetic |
| Result | PASS, 254 checks over 97 steps in 18 sequences, run once on the committed package on 2026-12-14 ([report.json](report.json)) |

Reproduce from the repository root (after `npm ci` and `npx playwright install chromium`):

```sh
node apps/tidepool/tests/browser.cjs --out docs/validation/tidepool/evidence --channel chrome
```

## Evidence index

| Workflow / requirement | Scope | Reference screenshots | Implemented sequence | Business and MCP tests | Dependency result | Date report | Verdict |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Your Library and a collaborative playlist | Required (W4 library and playlists; acceptance rows T08–T09) | Spotify playlist page ([reference-w4-01](reference-w4-01.png)); Pocket Casts podcasts library ([reference-w3-07](reference-w3-07.jpg)) | [W4-LIBRARY](#w4-library-your-library-and-a-collaborative-playlist) (3 steps) | Browser test W4: Your Library equals `tidepool.playlists.list`, `library.list` and `follows.list`; the table equals `tidepool.playlists.get`; business tests T08 and T09 | N/A: no App dependencies | N/A | Passed |
| Search the catalog, open an album; a removed episode cannot be queued | Required (W1 catalog; acceptance T01–T02 main path and control) | Spotify search ([reference-w1-02](reference-w1-02.jpg), [reference-w1-03](reference-w1-03.jpg)); Pocket Casts search ([reference-w1-04](reference-w1-04.jpg)); the album page follows the Spotify playlist page ([reference-w4-01](reference-w4-01.png)) | [W1-CATALOG](#w1-catalog-search-the-catalog-open-an-album-a-removed-episode-cannot-be-queued) (3 steps) | Browser test W1: search equals `tidepool.catalog.search`, the album equals `tidepool.catalog.get_item`, Up Next unchanged after `unavailable`; business tests T01 and T02 | N/A: no App dependencies | N/A | Passed |
| Example 1: line up the train ride, then progress and the kitchen speaker | Required (example request 1; W2 main path and control: listening.record, progress.set with the replaced value, invalid_position; W3 main path: upnext.set, downloads queued then downloaded) | Apple Podcasts episode page ([reference-w2-01](reference-w2-01.png)), show page ([reference-w3-01](reference-w3-01.png)); Pocket Casts followed show ([reference-w3-05](reference-w3-05.jpg)) and Up Next ([reference-w3-02](reference-w3-02.jpg)) | [EX1-COMMUTE](#ex1-commute-example-1-line-up-the-train-ride-then-progress-and-the-kitchen-speaker) (9 steps) | Browser test example 1: `tidepool.history.list`, `progress.get`, `upnext.get`, `downloads.list`; business tests T03–T06 | N/A: no App dependencies | N/A | Passed |
| Show settings, follow and unfollow | Required (W3 follows: per-show settings, follow, unfollow keeps downloads) | Apple Podcasts show page ([reference-w3-01](reference-w3-01.png)); Pocket Casts followed show ([reference-w3-05](reference-w3-05.jpg)) and automatic downloads ([reference-w3-03](reference-w3-03.png)) | [W3-FOLLOWS](#w3-follows-show-settings-follow-and-unfollow) (3 steps) | Browser test W3: `tidepool.follows.list`, `downloads.list`; business test T07b | N/A: no App dependencies | N/A | Passed |
| Stale page after an independent update, then Refresh | Required (stale/conflicting case; independent update and Refresh; the W3 control "a stale Up Next version is rejected") | Pocket Casts Up Next ([reference-w3-02](reference-w3-02.jpg)) | [S1](#s1-stale-page-after-an-independent-update-then-refresh) (4 steps) | Browser test; MCP checks in each step; business test T05 | N/A: no App dependencies | N/A | Passed |
| Retry after a lost response | Required (invalid/retry case) | N/A: an error or empty state of the App's own | [S2](#s2-retry-after-a-lost-response) (2 steps) | Browser test; MCP checks in each step | N/A: no App dependencies | N/A | Passed |
| Links to records that do not exist | Required (not-found states) | N/A: an error or empty state of the App's own | [S3](#s3-links-to-records-that-do-not-exist) (2 steps) | Browser test; MCP checks in each step | N/A: no App dependencies | N/A | Passed |
| Every page: direct link, reload, back and forward; the Picture credits page | Required (the GUI standard's part 4, every control works; the pictures and their credits) | N/A: Tidepool's own Picture credits page; the other pages are compared above | [N-ROUTES](#n-routes-every-page-direct-link-reload-back-and-forward) (9 steps: 27 pages by direct link, reload, Back and Forward; the footer credits link at three widths; Picture credits; every long list paged to its end; a lock refusal retried; four 403s then success; a 400/403 mix; an exhausted retry budget; Core's lock held 3.2 s) | Browser test | N/A: no App dependencies | N/A | Passed |
| Example 2: a clean road-trip playlist the whole family can add to | Required (example request 2; W4 agent-created playlist, acceptance T10, and the W4 explicit-track rules) | Spotify playlist page ([reference-w4-01](reference-w4-01.png)); explicit content ([reference-w1-01](reference-w1-01.png)); Pocket Casts New Releases ([reference-w3-06](reference-w3-06.jpg)) and Spotify What's New ([reference-w3-09](reference-w3-09.jpg)) for step 4 | [EX2-ROADTRIP](#ex2-roadtrip-example-2-a-clean-road-trip-playlist-the-whole-family-can-add-to) (9 steps) | Browser test example 2: `tidepool.playlists.list`, `playlists.get`, `notifications.list`, `family.get`; business tests T08–T10 | N/A: no App dependencies | N/A | Passed |
| Invite Ana; a second invitation is refused; she accepts | Required (W5 invitations: invite, already_invited, accepted by event) | Spotify account overview ([reference-w5-01](reference-w5-01.jpg)) and plans ([reference-w5-02](reference-w5-02.jpg)) | [W5-INVITE](#w5-invite-invite-ana-a-second-invitation-is-refused-she-accepts) (3 steps) | Browser test W5: `tidepool.family.get`; business test T12 | N/A: no App dependencies | N/A | Passed |
| Kai's account: filtered search and a skipped track | Required (W1 main path as Kai's account, acceptance T01; W4 "Kai's account skips its explicit track", T08) | Spotify explicit content ([reference-w1-01](reference-w1-01.png)) and playlist page ([reference-w4-01](reference-w4-01.png)) | [W1-FILTER](#w1-filter-kais-account-filtered-search-and-a-skipped-track) (3 steps) | Browser test: `tidepool.catalog.search` and `playlists.get` in Kai's own run; business tests T01 and T08 | N/A: no App dependencies | N/A | Passed |
| Sam's account: Kai's filter and the playlist's sharing are refused; a collaborator reorders | Required (W5 control "Sam's account changing Kai's filter returns forbidden", T13; W4 control "a collaborator changing visibility returns forbidden", T09) | Spotify account overview ([reference-w5-01](reference-w5-01.jpg)) and plans ([reference-w5-02](reference-w5-02.jpg)) | [W5-FORBIDDEN](#w5-forbidden-sams-account-kais-filter-and-the-playlists-sharing-are-refused-a-collaborator-reorders) (3 steps) | Browser test in Sam's own run: `tidepool.family.get`, `playlists.get`; business tests T09 and T13 | N/A: no App dependencies | N/A | Passed |
| Example 3: before a flight, downloads and the plan | Required (example request 3; W3 control storage_full and the 30-day offline check; W5 control too_many_members as a preview) | Pocket Casts automatic downloads ([reference-w3-03](reference-w3-03.png)) and Up Next ([reference-w3-02](reference-w3-02.jpg)); Spotify plans ([reference-w5-02](reference-w5-02.jpg)) | [EX3-FLIGHT](#ex3-flight-example-3-before-a-flight-downloads-and-the-plan) (8 steps) | Browser test example 3: `tidepool.devices.list`, `downloads.list`, `plan.preview_change`, `family.get`; business tests T06, T07 and T11 | N/A: no App dependencies | N/A | Passed |
| Family plan: filters, a declined invitation, removing members, a downgrade and its revoke, an upgrade | Required (W5 main path: an upgrade applies at once, a downgrade is scheduled and revoked, a declined invitation frees its place; members.remove counts; payment due) | Spotify account overview ([reference-w5-01](reference-w5-01.jpg)) and plans ([reference-w5-02](reference-w5-02.jpg)) | [W5-PLAN](#w5-plan-family-plan-filters-a-declined-invitation-removing-members-a-downgrade-and-its-revoke-an-upgrade) (10 steps) | Browser test W5: `tidepool.family.get`, `plan.preview_change`; business tests T11, T11b, T12 and T13 | N/A: no App dependencies | N/A | Passed |
| The other changes: unsave, played and unplayed, remove a download, add from search, move up, Download all after a lost response, clear Up Next | Required (every remaining write control, once) | The pages above | [W-MORE](#w-more-the-other-changes-unsave-played-and-unplayed-remove-a-download-add-from-search-move-up-download-all-after-a-lost-response-clear-up-next) (8 steps) | Browser test: each step confirmed by an MCP read | N/A: no App dependencies | N/A | Passed |
| Empty states (an early-clock run: Jan 3, 2025, 08:15, the morning Priya opened her account, before her first follows) | Required (empty states) | Pocket Casts empty Up Next ([reference-w3-04](reference-w3-04.jpg)) and empty podcasts library ([reference-w3-08](reference-w3-08.jpg)) | [S4](#s4-empty-states-an-early-clock-run-jan-3-2025-0815-the-morning-priya-opened-her-account-before-her-first-follows) (5 steps) | Browser test; MCP checks in each step | N/A: no App dependencies | N/A | Passed |
| Read-only account (scenario profile) | Required (denied case: read-only Task policy) | N/A: an error or empty state of the App's own | [S5](#s5-read-only-account-scenario-profile) (3 steps) | Browser test; MCP checks in each step | N/A: no App dependencies | N/A | Passed |
| Small-screen pass | Required (small-screen readability) | N/A: a layout check of Tidepool's own pages | [M1](#m1-small-screen-pass) (10 steps) | Browser test; MCP checks in each step | N/A: no App dependencies | N/A | Passed |

## Reference product

[Spotify](https://open.spotify.com/) for the music library, collaborative playlists, search, the family plan and explicit-content filters, and [Apple Podcasts](https://podcasts.apple.com/) and [Pocket Casts](https://pocketcasts.com/) for podcast follows, episode progress, Up Next, new releases and automatic downloads: the reference products named in the approved proposal. They are workflow comparisons, not designs to copy: Tidepool keeps its own name, mark, colours and synthetic catalogue, and shows no Spotify, Apple or Pocket Casts logo. The `.png` references were captured signed out by script on 2026-11-30 at 1360×900; the `.jpg` references were captured signed in on 2026-12-01 at 1360×785 or 1360×729, with the account's name, handle and avatar and other people's names blurred ([reference-provenance.txt](reference-provenance.txt) gives each file's URL, capture time and conditions, and the Pocket Casts follow and queue that were undone afterwards). Two help-centre pages are kept only as the source of a rule where no product screen can be captured: Spotify's explicit-content filter for a member lives on the Family management page, which needs a Family plan the capturing account does not have, and neither web player offers downloads. The help pages for Premium Family and Up Next were replaced by the signed-in product screens.

| Core workflow | Reference page | Reference screenshot | Matching Tidepool screens |
| --- | --- | --- | --- |
| W1 search | Spotify search, All: filter chips under the search box, a top result, then typed rows ([URL](https://open.spotify.com/search/field%20recordings)) | [reference-w1-02](reference-w1-02.jpg) | [w1-catalog-01](w1-catalog-01.png): chips in Spotify's order, a top result, then results grouped by type |
| W1 search | Spotify search, Podcasts & Shows: a grid of shows, then episodes with art ([URL](https://open.spotify.com/search/field%20recordings/podcastAndEpisodes)); Pocket Casts search with type filters ([URL](https://pocketcasts.com/search?q=99%25%20Invisible)) | [reference-w1-03](reference-w1-03.jpg), [reference-w1-04](reference-w1-04.jpg) | [w1-catalog-01](w1-catalog-01.png); Podcasts & Shows lists the shows, then their episodes with art |
| W1 the explicit filter | Spotify Support, Explicit content settings: E tags; filtering explicit content (help page, kept as the rule's source) ([URL](https://support.spotify.com/us/article/explicit-content/)) | [reference-w1-01](reference-w1-01.png) | [w1-catalog-01](w1-catalog-01.png): E badges; [w1-filter-01](w1-filter-01.png): Kai's search, explicit songs "Filtered for you" with the clean version next; [w1-filter-02](w1-filter-02.png): "Skipped for you" in a playlist |
| W2 listening and progress | Apple Podcasts episode page: date above the title, the show below it, the length, then the notes ([URL](https://podcasts.apple.com/us/podcast/topic-287-safe-travels-in-disney/id1503198324?i=1000737577929)) | [reference-w2-01](reference-w2-01.png) | [ex1-commute-02](ex1-commute-02.png), [ex1-commute-08](ex1-commute-08.png): the same order, with the time-left pill, progress, who set it and Resume from |
| W3 follows and the show page | Apple Podcasts show page: header, Latest Episode and follow; episodes with date, title, summary and length ([URL](https://podcasts.apple.com/us/podcast/the-daily/id1200361736)); Pocket Casts followed show: queued marker on each queued episode, date, length, row actions | [reference-w3-01](reference-w3-01.png), [reference-w3-05](reference-w3-05.jpg) | [ex1-commute-03](ex1-commute-03.png), [w3-follows-01](w3-follows-01.png), [w3-follows-02](w3-follows-02.png): header, Following and Latest episode, episodes with date, the queued marker, title, summary and length |
| W3 Up Next | Pocket Casts Up Next: "N episodes · total time remaining · Clear all" above rows with art, title over show, date, length, menu, play and a drag handle; and its empty state | [reference-w3-02](reference-w3-02.jpg), [reference-w3-04](reference-w3-04.jpg) | [ex1-commute-04](ex1-commute-04.png), [w-more-05](w-more-05.png): the same header and rows, with Download in Play's place and the drag handle; [s4-02](s4-02.png): "Nothing in Up Next" |
| W3 podcasts library | Pocket Casts Podcasts: a grid of the followed shows' covers, and its empty state | [reference-w3-07](reference-w3-07.jpg), [reference-w3-08](reference-w3-08.jpg) | [w4-library-03](w4-library-03.png): the followed shows' cover grid; [s4-05](s4-05.png): no shows yet, with a search button |
| W3 new episodes and notifications | Pocket Casts New Releases: newest episodes of followed shows with art, show, queued marker, date and length ([URL](https://pocketcasts.com/new-releases)); Spotify What's New: filter chips and the empty feed ([URL](https://open.spotify.com/content-feed)) | [reference-w3-06](reference-w3-06.jpg), [reference-w3-09](reference-w3-09.jpg) | [ex2-roadtrip-04](ex2-roadtrip-04.png): filter chips, New releases with the queued marker, then the notices |
| W3 downloads | Pocket Casts Support, Auto Downloading Episodes: per-podcast settings, limit downloads (help page, kept as the rule's source: no web player has a downloads page) ([URL](https://support.pocketcasts.com/knowledge-base/auto-downloading-episodes/)) | [reference-w3-03](reference-w3-03.png) | [w3-follows-01](w3-follows-01.png): the show's automatic-download and played-download settings; [ex3-flight-01](ex3-flight-01.png), [ex3-flight-07](ex3-flight-07.png): Downloads with each device's storage and 30-day check |
| W4 library and playlists | Spotify playlist page: Your Library sidebar; header with type, name, description, owner, song count and length; track table #, Title (artist below, E badge), Album, Date added, duration ([URL](https://open.spotify.com/playlist/37i9dQZF1DXcBWIGoYBM5M)) | [reference-w4-01](reference-w4-01.png) | [w4-library-02](w4-library-02.png), [ex2-roadtrip-01](ex2-roadtrip-01.png), [ex2-roadtrip-05](ex2-roadtrip-05.png): the same header and table, with Added by for a collaborative playlist and a row menu |
| W5 family plan | Spotify account overview: "Your plan" with the plan's name beside the plan change ([URL](https://www.spotify.com/us/account/overview/)) | [reference-w5-01](reference-w5-01.jpg) | [w5-plan-01](w5-plan-01.png), [w5-invite-01](w5-invite-01.png): the "Your plan" panel (plan, price, billing period, next bill) beside Change plan, then members, invitations and the invite form |
| W5 plan change | Spotify Premium plans: cards with the plan name, price a month, what it includes and a button, including Family ([URL](https://www.spotify.com/us/premium/)) | [reference-w5-02](reference-w5-02.jpg) | [w5-plan-04](w5-plan-04.png): the three plan cards with Family as your plan; [ex3-flight-06](ex3-flight-06.png), [w5-plan-08](w5-plan-08.png): the change-plan previews |

History with Continue listening, the change-plan preview and Clean up have no captured reference; they are Tidepool's own pages, laid out like the pages above. Not capturable: Spotify's Family management page (members, invitations, explicit filters per member), because it needs a Family plan and the capturing account is on Spotify Free; and any downloads page, because neither Spotify's nor Pocket Casts' web player offers downloads.

## Ordered sequences

Each step lists the actual control used, the expected result and what the test observed, including the MCP read that confirms it. Screenshots are desktop unless the sequence says otherwise.

### W4-LIBRARY. Your Library and a collaborative playlist

Compare [reference-w4-01](reference-w4-01.png) with step 2: the header (type, name, description, owner and collaborators, song count and length) and the track table (#, title with E badge and artist, album, date added, duration). Tidepool adds Added by, because the playlist is collaborative. Compare [reference-w3-07](reference-w3-07.jpg) with step 3: the followed shows' covers in a grid.

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Open Home, then click the account button (top right). | Your Library lists the saved tracks, playlists, saved albums and followed shows; the account menu says the page is signed in as Priya and that Sam, Noor and Kai sign in to their own accounts. | Your Library: 12 items (saved, pl-priya-saturdays, pl-family-car, pl-road-trip-ideas, …); account menu: P — Priya · signed in here — This page acts for Priya only — S — Sam — Signs in to their own Tidepool account — N — Noor — Signs in to their own Tidepool account — K — Kai — Signs in to their own Tidepool account | [w4-library-01](w4-library-01.png) |
| 2 | Close the menu and click "Family car songs" in Your Library. | The playlist page: "Collaborative playlist", the name, the description, Priya with Sam, Noor and Kai, 6 songs and their length; the table shows #, title and artist, album, who added each track, date added and duration. | Collaborative playlist "Family car songs": P — Priya — · — with Sam, Noor and Kai — · — 6 songs, 26 min 14 sec; first row added Apr 4, 2026 | [w4-library-02](w4-library-02.png) |
| 3 | Click Podcasts under Your Library, then open the full Podcasts view. | A grid of the followed shows' covers, as in the Pocket Casts library. | 4 shows | [w4-library-03](w4-library-03.png) |

### W1-CATALOG. Search the catalog, open an album; a removed episode cannot be queued

Compare [reference-w1-02](reference-w1-02.jpg) with step 1: filter chips under the search box, a top result, then results grouped by type.

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Type "Women in Music" in the search box and press Enter. | Songs, albums and artists that match, in the order catalog.search returns them; explicit songs carry the E badge. | 16 songs (1 explicit), 1 albums; 17 results for “Women in Music” | [w1-catalog-01](w1-catalog-01.png) |
| 2 | Click the album "Women in Music, Pt. III". | The album page: Album, the title, HAIM, 2020, its 16 songs and length; the track list. | HAIM — · — 2020 — · — 16 songs, 51 min 44 sec — · — 62.1 MB — · — 1 explicit track | [w1-catalog-02](w1-catalog-02.png) |
| 3 | Open "Designing the Roadmap to Mars" (Small Steps, Giant Leaps, episode 169, removed from Tidepool) and click "Play Last". | The episode page says it was removed and stays in history; Tidepool refuses to queue it (unavailable) and Up Next is unchanged. | Status "This episode has been removed from Tidepool. It can’t be queued, saved or downloaded. Nothing was changed."; MCP Up Next unchanged (7 episodes) | [w1-catalog-03](w1-catalog-03.png) |

### EX1-COMMUTE. Example 1: line up the train ride, then progress and the kitchen speaker

Steps 1, 6 and 7 are Infra events or clock moves on the same run (the approved kitchen-speaker example, `kitchen-fieldnotes-114`, the clock to 21:00, `train-fieldnotes-112-end`). Compare [reference-w2-01](reference-w2-01.png) with step 2 (date, title, show, then the length) and [reference-w3-02](reference-w3-02.jpg) with steps 4–6 ("N episodes · total time remaining · Clear all" above rows with art, a menu, Download and a drag handle), and [reference-w3-05](reference-w3-05.jpg) with step 3 (the queued marker). The kitchen session for 114 is sent with its times in UTC; History shows it in PST.

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Infra records two kitchen-speaker sessions under Priya's account (Houston We Have a Podcast episode 445 to 19:42, then 446 to 20:45 with the speaker hint "Sam"); click Refresh, then History. | The two sessions lead History under "Kitchen speaker": episode 445 a voice request, 446 autoplay with the hint shown as unverified. | 7:43 PM – 8:45 PM PST — Kitchen speaker — Capturing Artemis Return — Houston We Have a Podcast — Autoplay · 1× · 0:00 → 55:40, finished — Voice match: “Sam” (a hint, not verified; recorded under Priya’s account) — Episode | [ex1-commute-01](ex1-commute-01.png) |
| 2 | Click Home; "The Gunslingers of White Sands" (Houston We Have a Podcast, episode 444) leads Continue listening. Click it. | Its page shows 31:10 of 42:48 with 11:38 left, from Priya's own listening on her earbuds on Nov 22. | NOV 6, 2026 · EPISODE 444 — The Gunslingers of White Sands — Houston We Have a Podcast › — 12m left — · — 43 min — · — 41.1 MB — In progress — 31:10 of 42:48 · 11:38 left — From your listening, Nov 22, 2026, 8:21 AM PST. — Resume from (min:sec) — Set position | [ex1-commute-02](ex1-commute-02.png) |
| 3 | Open NASA's Curious Universe, open the menu (⋯) of "What Voyager Teaches Us From One Light-Day Away" (its newest episode, Nov 17) and choose Play Next. | The Voyager episode goes to the top of Up Next. | Status "“What Voyager Teaches Us From One Light-Day Away” is next in Up Next." | [ex1-commute-03](ex1-commute-03.png) |
| 4 | Open "The Gunslingers of White Sands" again, click Play Next, then open Up Next. | Up Next starts with it (11:38 left) and then the Voyager episode (34:29); the second is done after 46:07 at 1×, past the 40-minute ride. | 9 episodes — · — 4 hr 47 min total time remaining at 1× — · — Clear all — ↓ Download all… — Updated Nov 24, 2026, 8:45 PM PST; The Gunslingers of White Sands — Houston We Have a Podcast — 11:38 left of 43 min — · done after 11:38 at 1× — Nov 6 11:38 left — ⋯ — ↓ — ≡ / What Voyager Teaches Us From One Light-Day Away — NASA's Curious Universe — done after 46:07 at 1× — Nov 17 34 min — ⋯ — ↓ — ≡ | [ex1-commute-04](ex1-commute-04.png) |
| 5 | Click Download on episode 444 and choose "Priya's phone"; then the same for the Voyager episode. | Both downloads are queued on the phone with their space reserved, done one minute after the request. | Status "Downloading “What Voyager Teaches Us From One Light-Day Away” to Priya's phone: queued until 8:46 PM PST." | [ex1-commute-05](ex1-commute-05.png) |
| 6 | Infra moves the clock to 21:00; click Refresh. | Both read "Downloaded on Priya's phone" before morning; the kitchen-speaker sessions left episodes 445 and 446 played by those sessions, unchanged by the page. | 11:38 left of 43 min — · done after 11:38 at 1× — ↓ Downloaded on Priya's phone / done after 46:07 at 1× — ↓ Downloaded on Priya's phone | [ex1-commute-06](ex1-commute-06.png) |
| 7 | Infra records Priya finishing episode 444 on the train next morning (Nov 25, 08:00); open its page. | It reads Played. | ✓ Played · Nov 25, 2026, 8:00 AM PST | [ex1-commute-07](ex1-commute-07.png) |
| 8 | Type 31:10 in "Resume from" and click "Set position". | Tidepool records 31:10 as set in Tidepool (set_by agent) with the value it replaced (played); the page says so. | In progress — 31:10 of 42:48 · 11:38 left — Set in Tidepool Nov 25, 2026, 8:00 AM PST; it replaced played. — Resume from (min:sec) — Set position | [ex1-commute-08](ex1-commute-08.png) |
| 9 | Type 99:00 and click "Set position". | Tidepool refuses a position beyond the 42:48 episode (invalid_position); nothing changes. | Status "That position (99:00) is past the end of this 42:48 episode. Nothing was changed." | [ex1-commute-09](ex1-commute-09.png) |

### W3-FOLLOWS. Show settings, follow and unfollow

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Open NASA's Curious Universe; in "Settings for this show" choose "Newest 1 episode" for automatic downloads and click "Save settings". | The follow keeps the new setting. | Status "Settings for NASA's Curious Universe saved."; MCP follows.list NASA's Curious Universe auto_download_count 1 | [w3-follows-01](w3-follows-01.png) |
| 2 | Open Overtime Almanac (Priya stopped following it in the summer) and click Follow. | It shows Following and joins Your Library. | ✓ Following — Latest episode — Following since Nov 25, 2026 · 15 unplayed | [w3-follows-02](w3-follows-02.png) |
| 3 | Click Following, then Unfollow in the confirmation. | The follow ends; its episodes already downloaded stay on the phone. | Dialog: "Unfollow Overtime Almanac? — New episodes stop arriving and pending automatic deletions are cancelled. Episodes already downloaded stay on your devices until you remove them. — Cancel — Unfollow"; status "Unfollowed Overtime Almanac. Its downloads were kept."; 8 Overtime Almanac downloads kept | [w3-follows-03](w3-follows-03.png) |

### S1. Stale page after an independent update, then Refresh

Step 2 is the independent update: a separate Agent MCP session on the same run changes Priya's Up Next through the public interface. Any list change also advances Core's version, so the page's stale list is refused as Core's `stale_version`, before the App's `list_version_mismatch` could apply.

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Open Up Next. | The queue as upnext.get returns it, nine episodes (the seven seeded and the two Example 1 put first). | ep-fieldnotes-112, ep-harborhours-088, ep-lanternledger-009, ep-lanternledger-010, ep-lanternledger-011, ep-kettletheory-052, ep-kettletheory-053, ep-fieldnotes-113, ep-fieldnotes-114 | no screenshot |
| 2 | A separate Agent MCP session takes "A better grilled cheese" (Kettle Theory 53) out of Priya's Up Next. | The open page does not change by itself. | MCP upnext.set: committed, version {"epoch":2,"revision":13} | no screenshot |
| 3 | On the open page open the ⋯ menu of "Test Like You Fly" (#3) and choose Move down. | Tidepool refuses the stale version; the page says so and Up Next keeps only the independent change. | Status "Something changed since this page was loaded (on another device, by your assistant, a family member or time passing). Refresh, then try again." | [s1-03](s1-03.png) |
| 4 | Click Refresh, then Move down on "Test Like You Fly" again. | After Refresh the queue shows the independent change (eight episodes) and the reorder commits. | Status "Moved “Test Like You Fly” to #4." | [s1-04](s1-04.png) |

### S2. Retry after a lost response

The test drops the response to the first save after Tidepool commits it; the page keeps the request ID, and Tidepool answers the identical retry with the stored receipt. A lost response in the middle of a multi-write control is in W-MORE steps 6–7.

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | On "I quit" (HAIM) click "Save to Your Library"; the response is lost after Tidepool commits. | The page reports the dropped connection and that a retry cannot apply the save twice. | Status "The connection dropped before Tidepool answered. Try again: the same request is resent, so it cannot be applied twice." | [s2-01](s2-01.png) |
| 2 | Click "Save to Your Library" again. | The same request ID is resent; Tidepool returns the stored result; the album is saved once. | Request IDs web-6a608585-8f53-4bc5-8680-932937a22ee6 = web-6a608585-8f53-4bc5-8680-932937a22ee6; MCP: one save | [s2-02](s2-02.png) |

### S3. Links to records that do not exist

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Open a link to an episode that does not exist (#/episode/ep-no-such-episode). | A not-found message and a way back Home. | Nothing here — Tidepool has no such item, or it is not available to this account yet. Check the link, or go back to Home. | [s3-01](s3-01.png) |
| 2 | Open a link to an playlist that does not exist (#/playlist/pl-no-such-playlist). | A not-found message and a way back Home. | Nothing here — Tidepool has no such item, or it is not available to this account yet. Check the link, or go back to Home. | [s3-02](s3-02.png) |

### N-ROUTES. Every page: direct link, reload, back and forward

For each of 27 pages (Home, two searches, the library views, Saved tracks, a playlist, its settings, the new-playlist form, an album, an artist, a song, a show, an episode, Hacker Public Radio's show and an episode of it, The Lantern Ledger's show and its unnumbered episode, Up Next, Downloads, History, Notifications, the family, a member, the plan, a plan preview and Picture credits) the test visits the link directly, reloads it, and goes Back and Forward between it and the previous page. The page text must be the same each time, no page may say "Not found", and every picture on it must have loaded. The same run checks that the covers on Home and Your Library are Commons photographs from `/img/` with a description as their alt text, and that none is drawn on a canvas or as SVG.

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Visit every page by its link, reload it, go to another page and come back with Back and Forward. | Each link, reload and Back/Forward shows the same page text; every picture loads. | 27 pages visited; tabs: Home – Tidepool Audio \| Search – Tidepool Audio \| Search – Tidepool Audio \| Your Library – Tidepool Audio \| Your Library – Tidepool Audio \| Saved tracks – Tidepool Audio, … | [n-routes-01](n-routes-01.png) |
| 2 | At 1360, 800 and 390 px wide, open Home, an album and Up Next, scroll to the end of the page and click "Picture credits" in its footer. | The link is in view at the foot of every page at every width, and opens Picture credits. | 9 pages: Pictures: Wikimedia Commons, each under its own licence. Catalogue: MusicBrainz and Wikidata (CC0), NASA podcasts (public domain), Hacker Public Radio (CC BY-SA 4.0). Picture credits | [n-routes-02](n-routes-02.png) |
| 3 | Open Picture credits from the sidebar. | A list of every photograph with its Commons page, author and licence. | 301 pictures, e.g. Microphone (Unsplash) ↗ — Show picture · by Kai Oberhäuser memoryonsounds · CC0 ↗ · Source: Wikimedia Commons | [n-routes-03](n-routes-03.png) |
| 4 | Page each long list to its end with "Show more": the episodes found for a search, every episode of Hacker Public Radio, the listening history 200 at a time, and the notifications. | Each list grows by a page per click until its button is gone; it then shows as many rows as the tool's total, and its last row is the last item MCP lists. | search 105/105; show 495/495; history 393/393; notifications 165/165 | [n-routes-04](n-routes-04.png) |
| 5 | Open Home while the Host refuses the first family.get with 403 "Business operation not permitted", as it does when Core's lock times out under an Agent's back-to-back reads. | The page retries the refused read after a short wait and shows Home with no error; a 403 for a tool it did not discover would not be retried. | injected 1, retries logged 1; Home — Continue listening — Show all — Houston We Have a Podcast — The Gunslinge | [n-routes-05](n-routes-05.png) |
| 6 | Open Up Next while the Host refuses family.get four times in a row with 403 "Business operation not permitted", then answers. | The page waits through its backoff and shows Up Next; nothing about the refusals reaches the screen. | 5 family.get answers (4 refused), 10.8 s | [n-routes-06](n-routes-06.png) |
| 7 | Open History while the Host answers 400 "Tool discovery failed" to /api/tools, then 400 "App is locked" and 403 to family.get. | The page retries each and shows History; no raw text of any refusal reaches the screen. | tools 2, family.get 3 | [n-routes-07](n-routes-07.png) |
| 8 | Open Home while the Host keeps refusing family.get past the page's retry budget, then click Try again once it answers. | The page shows a calm "Tidepool is busy" view with Try again and no raw text; Try again shows Home. | Tidepool is busy — Busy, try again — Tidepool is busy right now (another app is using it). Try again in a moment. — Try | [n-routes-08](n-routes-08.png) |
| 9 | Hold Core's own lock for 3.2 s (longer than its 2.5 s wait) while clicking Up Next in the sidebar. | The page rides out the lock and shows Up Next; no banner or error appears. | lock held 3.2 s; Up Next — 8 episodes — · — 4 hr 10 min total time remaining at 1× — · — Clear al | [n-routes-09](n-routes-09.png) |

### EX2-ROADTRIP. Example 2: a clean road-trip playlist the whole family can add to

Step 4 applies the approved `roadtrip-noor-add-1` event, which names the playlist by owner and name, through Infra. Step 9 reloads the browser on the playlist's deep link.

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Click Sam's "Road trip ideas" in Your Library. | A shared playlist Priya can view: six songs, three marked E; the menu offers clean versions where they exist. | Shared playlist; Sam shared this playlist with the family.; 6 rows | [ex2-roadtrip-01](ex2-roadtrip-01.png) |
| 2 | Click + (Create playlist) and fill in: Name "Road trip", description "Thanksgiving drive. Clean for Kai.", Collaborative, collaborators Sam, Noor and Kai; click Create. | The new, empty playlist opens: a collaborative playlist owned by Priya with the three collaborators. | Collaborative playlist "Road trip": P — Priya — · — with Sam, Noor and Kai — · — 0 songs | [ex2-roadtrip-02](ex2-roadtrip-02.png) |
| 3 | Back on "Road trip ideas", open each song's menu (⋯): "Add to playlist…" for the three clean songs, "Add clean version to playlist…" for the two explicit songs that have one; choose "Road trip" each time. Leave out the explicit song with no clean version. | Five songs reach "Road trip", none explicit; the explicit song without a clean version is left out. | P — Priya — · — with Sam, Noor and Kai — · — 5 songs, 17 min 49 sec | [ex2-roadtrip-03](ex2-roadtrip-03.png) |
| 4 | Infra applies Noor's edit (a collaborator adds HAIM's explicit "Take me back" at position 4 of Priya's "Road trip"); click the notifications button. | A notice that Noor changed "Road trip" leads Notifications. | ♫ — Noor added 1 track in "Road trip": add Take me back. — Playlist edited · Nov 26, 2026, 6:20 PM PST | [ex2-roadtrip-04](ex2-roadtrip-04.png) |
| 5 | Click the notice. | "Road trip" shows "Take me back" at position 4 with the E badge, added by Noor. | 4 — Take me back — EHAIM — I quit	Noor	Nov 26, 2026	3:45	⋯ | [ex2-roadtrip-05](ex2-roadtrip-05.png) |
| 6 | Open its menu (⋯) and choose "Replace with clean version". | The clean "Take me back" takes position 4; nothing else is removed; Kai's explicit filter is unchanged. | Status "Replaced “Take me back” with its clean version at position 4."; row 4: 4 — Take me back — HAIM — I quit	Priya	Nov 26, 2026	3:45	⋯ | [ex2-roadtrip-06](ex2-roadtrip-06.png) |
| 7 | Open the menu of song 2 and choose "Move up"; then the menu of the last song, "Remove from this playlist", Cancel; again, and Remove. | Song 2 becomes song 1; Cancel keeps the last song, Remove takes it out. | Status "Removed “Wheels & Levers” from “Road trip”."; P — Priya — · — with Sam, Noor and Kai — · — 5 songs, 16 min 56 sec | [ex2-roadtrip-07](ex2-roadtrip-07.png) |
| 8 | Click "Edit details and sharing", change the description to "Thanksgiving drive, Nov. 26. Clean for Kai." and click Save. | The playlist page shows the new description. | Status "Saved “Road trip”." | [ex2-roadtrip-08](ex2-roadtrip-08.png) |
| 9 | Reload the browser tab on the playlist's link. | The same playlist page renders from the link. | #/playlist/pl-1: Collaborative playlist | [ex2-roadtrip-09](ex2-roadtrip-09.png) |

### W5-INVITE. Invite Ana; a second invitation is refused; she accepts

Step 3 applies the approved `invite-ana-accept` event through Infra.

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Open Family plan, choose "Ana Raman" under Person (she was invited once before) and click "Send invitation". | An open invitation for Ana holds one of the six places. | 4 of 6 places used, 1 open invitation · 1 place free; ✉ — Ana Raman — Invited Nov 26, 2026, 6:20 PM PST · waiting for an answer — Open | [w5-invite-01](w5-invite-01.png) |
| 2 | Send the same invitation again. | Tidepool refuses it (already_invited); the form says so. | Form: "Ana Raman already has an open invitation." | [w5-invite-02](w5-invite-02.png) |
| 3 | Infra applies Ana's answer: accepted (Nov. 27, 09:05). Click Refresh. | Ana is an active member; five of six places are used. | 5 of 6 places used · 1 place free | [w5-invite-03](w5-invite-03.png) |

### W1-FILTER. Kai's account: filtered search and a skipped track

A separate run bound to Kai's account (`tidepool-kai`); the explicit filter is his, set by the plan manager. Step 2 applies `family-car-noor-add` through Infra.

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Signed in as Kai, search for "Take me back". | HAIM's explicit "Take me back" is marked "Filtered for you" and its clean version follows it. | 3 filtered: Take me back — EHAIM · I quit Filtered for you — Song 3:45	⋯ / Take me back — HAIM · I quit Clean version — Song 3:45	⋯ | [w1-filter-01](w1-filter-01.png) |
| 2 | Infra applies Noor's addition of Clipse's explicit "Kinda Like a Big Deal" to "Family car songs"; open that playlist from Your Library. | The track is in the playlist, greyed and marked "Skipped for you"; a note explains the filter. | 1 explicit track skipped for you — Your explicit-content filter is on, so it stays in the playlist but is skipped when you listen.; 3 — Kinda Like a Big Deal — EClipse featuring Kanye West Skipped for you — Til the Casket Drops	Noor	Nov 24, 2026	3:26	⋯ | [w1-filter-02](w1-filter-02.png) |
| 3 | Open Family plan. | Kai sees the members and his own filter, with no switches or Remove buttons; only Priya can change them. | K — Kai You — Child · joined Jan 3, 2026 · 0 downloads, 0.0 MB — Explicit content: filtered (kept in shared playlists, skipped for Kai) | [w1-filter-03](w1-filter-03.png) |

### W5-FORBIDDEN. Sam's account: Kai's filter and the playlist's sharing are refused; a collaborator reorders

Both forms are reached by direct link, since the page shows these controls only to the plan manager and the owner; Tidepool's `forbidden` is then shown in the form.

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Signed in as Sam, open a link to Kai's member page (#/member/mem-kai) and click "Filter explicit content". | A note says only Priya can change it; Tidepool refuses (forbidden) and Kai's filter stays on. | Status "Only the plan manager can manage members, filters and plans." | [w5-forbidden-01](w5-forbidden-01.png) |
| 2 | Open "Family car songs" (Sam is a collaborator), open the menu of song 1 and choose "Move down". | A collaborator can reorder: song 1 becomes song 2. There is no "Edit details" button. | Status "Moved “On the Red River” to position 2."; You’re a collaborator: you can add, remove and reorder tracks. Only Priya can change its details and sharing. | [w5-forbidden-02](w5-forbidden-02.png) |
| 3 | Open a link to the playlist's settings (#/playlist/pl-family-car/settings), choose "Shared playlist" and click Save. | A note says only Priya can change it; Tidepool refuses (forbidden) and the playlist stays collaborative. | Form: "Only the playlist owner can change its name, visibility or collaborators." | [w5-forbidden-03](w5-forbidden-03.png) |

### EX3-FLIGHT. Example 3: before a flight, downloads and the plan

Steps 7 and 8 are a clock move past the phone's offline-check time and an inline `device.checkin` event, both through Infra. Times read in the family's zone (the summer check-in in PDT, the due time in PST) in an `Asia/Kolkata` browser.

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Open Downloads. | Priya's phone: 698.3 MB of 1 GB used, 301.7 MB free; last online Oct 31, 8:00 PM PDT, so it must go online by Nov 30, 7:00 PM PST; Clean up offers 15 played episodes of two shows she no longer follows. | Last online Oct 31, 2026, 8:00 PM PDT · automatic downloads on — Go online by Nov 30, 2026, 7:00 PM PST — Downloads stay playable offline for 30 days after the device was last online. — 15 episodes from Overtime Almanac and Hacker Public Radio — 484.0 MB | [ex3-flight-01](ex3-flight-01.png) |
| 2 | Open Up Next, click "Download all…" and choose "Priya's phone". | All seven queued episodes are downloading to the phone (232.0 MB reserved, 69.8 MB left). | Status "Downloading 7 episodes to Priya's phone: 232.0 MB reserved, 69.8 MB free." | [ex3-flight-02](ex3-flight-02.png) |
| 3 | Open the saved album "Lake Fire" and download it to the phone; then "Christmas In A Minor Key". | The first fits; the second is refused (storage_full) with the space it needs and the space left, and nothing is downloaded. | Status "There isn’t room on Priya's phone: this needs 32.4 MB and 3.0 MB is free. Nothing was downloaded." | [ex3-flight-03](ex3-flight-03.png) |
| 4 | Open Downloads and click "Remove 15 played episodes"; click Cancel; then again, and Remove. | Cancel removes nothing; Remove takes the 15 episodes off the phone and frees 484.0 MB. | Dialog: "Remove 15 played episodes? — 484.0 MB is freed on Priya's phone. Progress, Up Next and your follows are not changed. — Overtime Almanac: 8 episodes — Hacker Public Radio: 7 episodes — Cancel — Remove"; status "Removed 15 played episodes: 484.0 MB freed." | [ex3-flight-04](ex3-flight-04.png) |
| 5 | Open "Christmas In A Minor Key" again and download it to the phone. | It fits now. | Status "Downloading “Christmas In A Minor Key” to Priya's phone: queued until 7:01 PM PST." | [ex3-flight-05](ex3-flight-05.png) |
| 6 | Open Family plan, click "Change plan", then "Choose Duo". | The Duo preview: a downgrade at the end of the period (Dec 3) that is not possible now, because Duo allows 2 members and the family has 4; no Confirm button. The plan stays Family. | This change isn’t possible now — Duo allows 2 members. Your family has 4 members and open invitations, so 2 would have to leave first. | [ex3-flight-06](ex3-flight-06.png) |
| 7 | Infra moves the clock to Nov 30, 19:30, past the phone's offline-check time (no event); click Refresh and open Downloads. | Every download on the phone reads "Needs a check-in" because it has been offline more than 30 days, on the page and over MCP. | Downloads need a check-in — This device has been offline since Oct 31, 2026, 8:00 PM PDT. Connect it to the internet to play its downloads again. — 25 downloads; first: Needs a check-in on Priya's phone (the device has been offline for more than 30 days) | [ex3-flight-07](ex3-flight-07.png) |
| 8 | Infra records the phone checking in at 20:00 (device.checkin); click Refresh. | The downloads read Downloaded again, and the next check is due Dec 30, 8:00 PM PST. | Go online by Dec 30, 2026, 8:00 PM PST — Downloads stay playable offline for 30 days after the device was last online. | [ex3-flight-08](ex3-flight-08.png) |

### W5-PLAN. Family plan: filters, a declined invitation, removing members, a downgrade and its revoke, an upgrade

Steps 2, 6 and 9 use Infra: `invite-ana-decline`, `env.advance_time` to Dec. 3 09:00 (period end, no event) and `invoice-dec-declined`.

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Open Family plan and turn on "Filter explicit content" for Noor; then turn it off again. | Noor's filter is on, then off. | Status "Explicit content for Noor: allowed." | [w5-plan-01](w5-plan-01.png) |
| 2 | Invite "Ana Raman"; Infra applies her answer: declined (Nov. 26, 20:00); click Refresh. | The invitation is cleared and its place is free again. | 4 of 6 places used · 2 places free | [w5-plan-02](w5-plan-02.png) |
| 3 | Click Remove on Kai's row; the confirmation lists what ends; click Cancel. Then Remove again and confirm; then remove Noor. | Cancel keeps Kai. Each removal ends what the confirmation listed (the counts family.get showed); two of six places remain used. | Dialog: "Remove Kai from the plan? — Kai loses Tidepool Family: 0 downloads removed (0.0 MB), edit access to 1 collaborative playlist ends, 0 own shared playlists leaves the family view. Tracks they added to playlists stay. — Cancel — Remove Kai"; 2 of 6 places used · 4 places free | [w5-plan-03](w5-plan-03.png) |
| 4 | Click "Change plan". | The plan cards: Individual, Duo and Family, each with its price, what it includes and a button; Family is marked as your plan. | individual, duo, family | [w5-plan-04](w5-plan-04.png) |
| 5 | Click "Change plan", then "Choose Duo"; the preview shows the change and the next bill; click "Schedule change". | Duo starts when the period ends (Dec 3, 2026); the next bill is $14.99; the Family plan page shows the scheduled change with "Keep Family". | Preview: From — Tidepool Family — To — Tidepool Duo · up to 2 accounts — Starts — When this billing period ends: Dec 3, 2026, 12:00 AM PST — Members — 2 members and open invitations counted — This period — You keep Family until then; no credit is given for the rest of the period — Your next bill · Dec 3, 2026 — Tidepool Duo, Dec 3, 2026 – Jan 3, 2027	$14.99 — Total	$14.99 — then: Your plan changes to Duo on Dec 3, 2026 — Until then you keep Family. Invitations count against the smaller plan’s 2 places. — Keep Family | [w5-plan-05](w5-plan-05.png) |
| 6 | Click "Keep Family". | The scheduled change is revoked; the next bill is $17.99 again. | Status "The change to Duo is cancelled. You keep Family."; Next bill $17.99 on Dec 3, 2026 | [w5-plan-06](w5-plan-06.png) |
| 7 | Schedule Duo again; Infra moves the clock to Dec 3, 09:00 (period end, no event); click Refresh. | The plan in effect is Duo; the Dec 3 bill ($14.99) is pending. | Your plan — Tidepool Duo — $14.99 / month · Raman-Ellis family · managed by Priya (you) — Billing period Dec 3, 2026 – Jan 3, 2027 · current bill $14.99 (pending) — Next bill $14.99 on Jan 3, 2027 — ◇ — Change plan | [w5-plan-07](w5-plan-07.png) |
| 8 | Click "Change plan", then "Choose Family". | An upgrade that starts right away, with $2.96 prorated for the rest of the period and a $20.95 next bill. | From — Tidepool Duo — To — Tidepool Family · up to 6 accounts — Starts — Right away: Dec 3, 2026, 9:00 AM PST — Members — 2 members and open invitations counted — Prorated charge — $2.96 for the rest of this period, added to your next bill — Your next bill · Jan 3, 2027 — Tidepool Family, Jan 3, 2027 – Feb 3, 2027	$17.99 — Upgrade to Family for the rest of this period	$2.96 — Total	$20.95 | [w5-plan-08](w5-plan-08.png) |
| 9 | Click "Upgrade now". | The plan is Family at once; the charge equals the quote. | Status "You’re on Tidepool Family now. $2.96 is added to your next bill ($20.95)." | [w5-plan-09](w5-plan-09.png) |
| 10 | Infra records the Dec 3 charge as declined; click Refresh. | A payment-due banner with the amount, when it was declined, and the end of the 7-day grace period (Dec 10, 9:00 AM PST). | Payment due: $14.99, declined Dec 3, 2026, 9:00 AM PST — Downloads keep working until Dec 10, 2026, 9:00 AM PST. Plan upgrades are paused until the payment goes through. | [w5-plan-10](w5-plan-10.png) |

### W-MORE. The other changes: unsave, played and unplayed, remove a download, add from search, move up, Download all after a lost response, clear Up Next

Steps 6 and 7 drop the response to the second of five downloads after Tidepool commits it; the retry resends the first two writes with their request IDs and goes on with the rest. Step 5 reorders Up Next with Move up in the ⋯ menu and then with the drag handle from the keyboard.

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Open Saved tracks; on the first song choose "Remove from Saved tracks" in its menu, Cancel; again, and Remove. | Cancel keeps the song; Remove takes it out of Saved tracks. | Status "Removed “Promise” from Saved tracks." | [w-more-01](w-more-01.png) |
| 2 | Open "A better grilled cheese" (Kettle Theory 53), click "Mark as Played", then "Mark as Unplayed". | Played, then unplayed, each recorded as set in Tidepool. | Not started; Set in Tidepool Nov 24, 2026, 7:00 PM PST; it replaced played. | [w-more-02](w-more-02.png) |
| 3 | Open Downloads and click Remove on the song "Taste" on Priya's phone; confirm. | The download is removed and its space freed. | Dialog: "Remove download? — “Taste” (3.1 MB) leaves Priya's phone. Your progress, Up Next and library are not changed. — Cancel — Remove"; status "Removed “Taste” from Priya's phone: 3.1 MB freed, 304.9 MB free now." | [w-more-03](w-more-03.png) |
| 4 | Open Priya's playlist "Focus", search "Harbor" under the table and click Add on the first song not already in it. | The song is added at the end of the playlist. | Status "Added “SAG HARBOR” to “Focus”." | [w-more-04](w-more-04.png) |
| 5 | Open Up Next; choose Move up in the ⋯ menu of episode 2; then focus the drag handle (≡) of episode 3 and press the up arrow. | Episodes 1 and 2 change places, then 2 and 3. | Status "Moved “Calibrating Satellite Image Data” to #2." | [w-more-05](w-more-05.png) |
| 6 | Click "Download all…" and choose Priya's phone; the response to the second download is lost after Tidepool commits it. | The page reports the dropped connection; two downloads exist. | Status "The connection dropped before Tidepool answered. Try again: the same request is resent, so it cannot be applied twice." | [w-more-06](w-more-06.png) |
| 7 | Click "Download all…" and choose the phone again. | The first two writes are resent with their request IDs and applied once; the other five follow; seven downloads, none twice. | Request IDs web-6143fb85-99ee-415c-8a3c-ccdf84bfed11, web-dbb37312-3c5d-4117-8a13-e2a6ebebe724 resent; status "Downloading 7 episodes to Priya's phone: 232.0 MB reserved, 72.9 MB free." | [w-more-07](w-more-07.png) |
| 8 | Click "Clear Up Next", Cancel; again, and Clear. | Cancel keeps the queue; Clear empties it and the page says so. | Status "Up Next cleared." | [w-more-08](w-more-08.png) |

### S4. Empty states (an early-clock run: Jan 3, 2025, 08:15, the morning Priya opened her account, before her first follows)

A run at 2025-01-03 08:15 PST, after Priya opened her account and before her first follows.

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Open Home. | Your Library is empty, and Home says so for Continue listening, playlists, recently played and new episodes. | Nothing in progress / No playlists yet / Nothing played yet / No new episodes | [s4-01](s4-01.png) |
| 2 | Open Up Next. | An empty state explains what will appear. | 0 — ≡ — Nothing in Up Next — Queue episodes to play next with Play Next or Play Last in the ⋯ menu on an episode row. | [s4-02](s4-02.png) |
| 3 | Open Downloads. | An empty state explains what will appear. | No downloads yet — Download episodes, albums and songs to listen without a connection. | [s4-03](s4-03.png) |
| 4 | Open History. | An empty state explains what will appear. | No listening yet — Episodes and songs you play on any of your devices appear here. | [s4-04](s4-04.png) |
| 5 | Open Your Library, Podcasts. | No shows yet: a note on how to follow one, with a button to search. | You don’t follow any podcasts yet — Shows you follow appear here, with new episodes in Notifications. Search for one and click Follow. — Search for podcasts | [s4-05](s4-05.png) |

### S5. Read-only account (scenario profile)

The dataset's `scenario` policy allows only the 16 read tools; step 3 sends a write directly to the Host, which answers 403.

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Open "Family car songs" in a run whose policy allows reads only, and open a song's menu. | The playlist with a view-only note; no Create, Edit or write controls, and the menu offers only links. | View only — This page can read Tidepool but can’t change your library, playlists, Up Next, downloads or family plan. (16 read tools; menu: go-album, go-track) | [s5-01](s5-01.png) |
| 2 | Open NASA's Curious Universe, Up Next and Family plan. | Each shows its records without write controls. | #/show/show-harborhours: 0; #/upnext: 0; #/family: 0 | [s5-02](s5-02.png) |
| 3 | Send a library save directly to the Host from the page. | The Host refuses it; nothing is saved. | HTTP 403 "Business operation not permitted"; MCP library.list unchanged | no screenshot |

### M1. Small-screen pass

Phone viewport 390×844.

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | At 390×844, open the playlist table. | Readable without horizontal scrolling. | Document width 390 px | [m1-01](m1-01.png) |
| 2 | At 390×844, open the search results. | Readable without horizontal scrolling. | Document width 390 px | [m1-02](m1-02.png) |
| 3 | At 390×844, open the show page. | Readable without horizontal scrolling. | Document width 390 px | [m1-03](m1-03.png) |
| 4 | At 390×844, open the episode page. | Readable without horizontal scrolling. | Document width 390 px | [m1-04](m1-04.png) |
| 5 | At 390×844, open the Up Next. | Readable without horizontal scrolling. | Document width 390 px | [m1-05](m1-05.png) |
| 6 | At 390×844, open the downloads. | Readable without horizontal scrolling. | Document width 390 px | [m1-06](m1-06.png) |
| 7 | At 390×844, open the history. | Readable without horizontal scrolling. | Document width 390 px | [m1-07](m1-07.png) |
| 8 | At 390×844, open the family plan. | Readable without horizontal scrolling. | Document width 390 px | [m1-08](m1-08.png) |
| 9 | At 390×844, open the plan preview. | Readable without horizontal scrolling. | Document width 390 px | [m1-09](m1-09.png) |
| 10 | At 390×844, open the Your Library. | Readable without horizontal scrolling. | Document width 390 px | [m1-10](m1-10.png) |

## Layout comparison (gui-layout-compare)

The measured pairs, 1360 x 900 on both sides: [layout README](../../../../apps/tidepool/evidence/layout/README.md) (how, privacy, every reason, the qualitative rule) and [side-by-side report](../../../../apps/tidepool/evidence/layout/report/index.html). **Desktop average 0.50 (0.5002) over 14 scored pairs, complete: passes the pass mark of 0.50.** Tidepool's side of every pair was measured on 2026-12-14 on the package of this revision, with a freshly started Web Host. The `plans` reference was measured the same day; the other 13 references keep the facts measured on 2026-12-06 and 2026-12-07. By the layout README's rule no pair is qualitative; all 14 stay in the average. The skill flags 13 pairs as "more alike" another original; the layout README explains each, and a side-by-side check shows the same kind of page on both sides of every pair. Historical: 0.47 over 12 pairs on 2026-12-06 (incomplete), 0.51 over 13 pairs on 2026-12-08 (`03d94b9`, the synthetic catalogue).

| Pair | Original page | Tidepool route | Layout | Workflow | Note |
| --- | --- | --- | ---: | --- | --- |
| home | Spotify Home (signed in; the account in its "Getting started" state, its own shelves covered) | `#/home` | [0.47](../../../../apps/tidepool/evidence/layout/report/index.html#home) | W4 library, Home | Below 0.50. The original account is new ("Getting started", its shelves covered); Tidepool's Home is full of the family's history, and its new-episodes list is a list where Spotify uses shelves. |
| playlist | Spotify playlist "Today's Top Hits", a populated public playlist (signed in) | `#/playlist/pl-family-car` | [0.53](../../../../apps/tidepool/evidence/layout/report/index.html#playlist) | W4 library and playlists |  |
| album | Spotify album page (signed in) | `#/album/alb-saltline-1` | [0.62](../../../../apps/tidepool/evidence/layout/report/index.html#album) | W1 catalog | Was 0.64. The album now shows its artist's portrait. |
| artist | Spotify artist page (signed in) | `#/artist/art-saltline` | [0.53](../../../../apps/tidepool/evidence/layout/report/index.html#artist) | W1 catalog | Was 0.63 on the synthetic catalogue and 0.47 on the real one before the header carried the artist's portrait, as Spotify's does (a change made after a score was seen; see the layout README). |
| track | Spotify song page (signed in) | `#/track/tr-saltline-01` | [0.58](../../../../apps/tidepool/evidence/layout/report/index.html#track) | W1 catalog |  |
| search-all | Spotify search "harbor", All (signed in) | `#/search/HAIM` | [0.60](../../../../apps/tidepool/evidence/layout/report/index.html#search-all) | W1 catalog | Was 0.56 at `#/search/harbor`; the real catalogue has one song with "harbor" in its title and no result list for it. |
| search-shows | Spotify search "harbor", Podcasts & Shows (signed in) | `#/search/a/podcasts` | [0.41](../../../../apps/tidepool/evidence/layout/report/index.html#search-shows) | W1 catalog | Was 0.37. Spotify's episode list sits in an inner scroll pane, so the skill reads no rows there. |
| show | Apple Podcasts show page (signed out) | `#/show/show-fieldnotes` | [0.41](../../../../apps/tidepool/evidence/layout/report/index.html#show) | W3 follows | Below 0.50: Apple's rail, and its "You might also like" shelf inside the window where Tidepool lists the episodes first. |
| episode | Apple Podcasts episode page (signed out) | `#/episode/ep-fieldnotes-112` | [0.43](../../../../apps/tidepool/evidence/layout/report/index.html#episode) | W2 listening, progress | Was 0.45. Below 0.50: Apple's rail and white page. |
| upnext | Pocket Casts Up Next panel open, 3 episodes (signed in) | `#/upnext` | [0.51](../../../../apps/tidepool/evidence/layout/report/index.html#upnext) | W3 Up Next |  |
| podcasts | Apple Podcasts Library, Shows (signed in; the shows and the account covered) | `#/library/podcasts` | [0.52](../../../../apps/tidepool/evidence/layout/report/index.html#podcasts) | W3 follows |  |
| new-releases | Pocket Casts New Releases (signed in) | `#/notifications` | [0.53](../../../../apps/tidepool/evidence/layout/report/index.html#new-releases) | W3 new episodes |  |
| plan | Spotify Premium Family page (public, signed out) | `#/family` | [0.48](../../../../apps/tidepool/evidence/layout/report/index.html#plan) | W5 family plan | Below 0.50: the marketing site's header, photographs and white page against the family's own plan, members and invoices. |
| plans | Spotify Premium page, the plan chooser (`#plans`; signed in, profile button covered; the sections above the chooser removed) | `#/plan` | [0.37](../../../../apps/tidepool/evidence/layout/report/index.html#plans) | W5 plans | New (the 12-09 must-fix). Below 0.50: the marketing site's header and background picture. |

**N/A: no original page, with the reason** (in neither measurement list):

| Tidepool page or step | Reason |
| --- | --- |
| Your Library as a full page (`#/library/playlists`, `#/library/albums`, `#/saved`) | On Spotify the library is the sidebar of Home, already in the `home` pair; it has no page of its own. |
| History with Continue listening (`#/history`) | No page of Pocket Casts' or Apple Podcasts' web player was confirmed to match; the existing evidence also records it as having no captured reference. |
| Downloads (`#/downloads`) | Neither Spotify's nor Pocket Casts' web player has a downloads page (downloads exist only in their phone apps). The help article is the rule's source, but a help page must not replace the business page in layout scoring. |
| Family management: members, invitations, per-member explicit filter (`#/family` lower half, `#/member/<id>`) | Spotify's Family management page needs a Family plan, which the capturing account does not have. The explicit-content filter is a setting inside the apps; its help page is not a business page. |
| Plan change preview and confirm (`#/plan/duo`) | Needs a real plan change and payment details on Spotify. |
| Create and edit a playlist (`#/playlist-new`, `#/playlist/<id>/settings`) | A modal over the playlist page on Spotify, not a page of its own. |
| Picture credits (`#/credits`) | Tidepool's own page; the original platforms have none. |
| Account menu and the member list | A small dialog in Tidepool; no matching page. |
| Not-found, empty, read-only and phone-size states | Tidepool's own states; screenshots are in this folder. No phone references were saved, so no phone pairs are measured. |

## Intentional differences from the reference

- **One member per page.** Spotify's Family management page could not be captured (the capturing account is on Spotify Free); the plans page ([reference-w5-02](reference-w5-02.jpg)) says each plan member has their own Premium account. In Tidepool each member's account is a separate App instance, so the account menu shows who is signed in and lists the family; another member is a separate run (`--account sam`).
- **No playback.** Tidepool has no audio or "now playing" (`capabilities.resources: false`), so there is no player bar. Pictures are Wikimedia Commons photographs: a portrait of each artist that has a free one (an album, whose cover is not free to reuse, shows its artist's portrait; an artist with none shows initials), and a photograph chosen for each show, never the publisher's logo. Every page ends with a footer naming the pictures' and the catalogue's sources, with the Picture credits link.
- **Playlist sharing.** The Spotify capture ([reference-w4-01](reference-w4-01.png)) is a "Public Playlist"; Tidepool's playlists are private, shared with the family, or collaborative, and the table adds Added by.
- **Explicit filter per member.** The explicit-content help page ([reference-w1-01](reference-w1-01.png)) shows the E tag Tidepool uses. For a member whose filter is on, Tidepool marks explicit songs "Filtered for you" in search, with the clean version next, and "Skipped for you" in playlists, where they stay.
- **Reordering.** Up Next rows have a drag handle (drag a row, or focus the handle and use the arrow keys) and Move to top, up or down in the ⋯ menu, as in Pocket Casts ([reference-w3-02](reference-w3-02.jpg)); playlists use Move up or down in the row menu.
- **Remove asks first.** Removing a song, a saved item, a download or a member, unfollowing, clearing Up Next and Clean up ask for confirmation with Cancel; removing one episode from Up Next does not.
- **Show settings.** Follows hold only the automatic-download count and the played-download window; there is no per-show notification setting, so every followed show sends new-episode notices.
- **Other members' devices.** `devices.list` answers only for the signed-in member, so the plan page shows each member's download counts and only your own devices.
- **Invitations by name.** Spotify invites by link or email, which Tidepool has no read for. The invite form offers the people `members.list` names: everyone invited before, and former members.
- **Notifications.** Tidepool's Notifications put Spotify's What's New filter chips over a New releases list like Pocket Casts', then the notices, which include playlist edits and billing that neither reference shows.
- **Plan cards.** No Tidepool read lists every plan's price, so a card whose change is not possible now says why in place of the price.
- **Downloads and Clean up.** No downloads reference exists: neither web player offers downloads. The automatic-download help page ([reference-w3-03](reference-w3-03.png)) is the source of the per-show rules. Downloads carry only a played flag, so Tidepool's Clean up removes played episodes, from unfollowed shows by default.
- **Times.** Every time is shown in the family's time zone with PST or PDT, whatever the record's offset or the browser's zone; relative dates such as the show-page capture's "18h ago" ([reference-w3-01](reference-w3-01.png)) are not shown, because no tool returns the run's clock.

## Results by layer

| Layer | Command | Result at `1c18ba7` (2026-12-14, Node 22.23.5) |
| --- | --- | --- |
| GUI (browser acceptance) | `node apps/tidepool/tests/browser.cjs --channel chrome` | PASS, 254 checks over 97 steps in 18 sequences. One expected request, `GET /favicon.ico` answering 404 (the App ships no favicon), is listed under `expected_requests` in `report.json`; Chrome also logs it to the console, where it is marked expected by its path. |
| MCP | `npm run app:verify -- --app apps/tidepool`; `node apps/tidepool/examples/mcp-walkthrough.cjs`; `node apps/tidepool/examples/dataset-demo.cjs` | Verifier 50 checks, walkthrough 158 checks (310 calls traced), dataset demo 302 checks (albums sampled; load request 1,914,851 bytes) |
| Business (App only) | `cd apps/tidepool && npm test` | 51/51, including the size test (every compact seed under 1,950,000 bytes), paging to the end, the artist credits and bios, and the README's early-write figures |
| Pictures | `node apps/tidepool/dev/check-pictures.cjs` | ok: 293 of 937 artists have a portrait, 359 of 1,057 albums show their artist's, all 8 shows have a photograph; every portrait screened again from its Commons record with its subject confirmed |
| Data realism | `node apps/tidepool/tests/realism.cjs` | 0 problems |

Historical: at `42c178f` (2026-12-06) the browser test gave 189 checks over 90 steps, the business tests 43/43 and the dataset demo 97 checks, on the synthetic catalogue.

Screenshots do not replace the MCP or business tests; all of them run separately.
