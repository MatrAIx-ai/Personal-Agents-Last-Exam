# Tidepool Audio 1.0.0: implementation and verification

Owner: @byshail. App `tidepool` 1.0.0 under `apps/tidepool/`; public runtime 1.6.0, Core API 1.2.0, no App dependencies.

- **Plan.** It implements the plan in [PR #216](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/216), `proposals/environment/tidepool-audio.md` at `575bb90fec3e44be6a7f46ce66fe6a7577a1029f`. The assigned Track reviewer approved it for implementation on 2026-11-24 with `/approve-plan` for that commit at 07:05:26Z; the bot recorded the approval after a repeated command at 21:56:00Z.
- **Proposal file.** Unchanged since that commit (blob `307acdf79525bccc546e772a7481c11c9301cfaa`).
- **Package.** At commit `7ce2342` (package SHA-256 `73f1e0e4…`, [below](#revision-of-2027-01-02-package-7ce2342)): a change that Tidepool had saved is no longer called "not saved" when its answer was lost and the Host answers the repeat with an error, and a second press then does not make it twice. We found this ourselves after the push of 2027-01-01. **The whole browser test was not run again**; its section says what ran. Before it, `4dcaf79` (`e0451ec9…`, docs `e913e4d`; [below](#revision-of-2027-01-01-package-4dcaf79)), after the re-review of 2027-01-01: song titles can be read beside the sidebar, the "Clean version" mark is whole in a song search, and other faults found by ourselves are fixed: presses lost after a script's scroll, presses that reached another member's control, refused changes no longer named, and forms that changed page by themselves. Its code commits are `92e8cce` and `0b53c6f`. The others add the files of the real-data check, which fails with 8 lines, and one stricter count of real records: wholly real dated records now outnumber synthetic ones in 0 of 24 months, 8 before. **The whole browser test was not run again**; its section says what ran on which commit. Before it, `5b63176` (`67e4d762…`, docs `66ba1f4`; [below](#revision-of-2026-12-27-package-5b63176)), after the re-review of 2026-12-27: a show's settings offer and keep every automatic-download count, a refused save keeps what was typed, and a removed album, show or episode is marked wherever it is listed, with additive output fields; a change whose answer is lost is settled with the same request, also across a reload. Text typed while the page reads a change in the background, or before a quick return, is kept. Its code commits are `fa34aec`, `a3a2f70`, `7192b4a` and `5b63176`; its section says what changed, the same kinds of fault, the known limits, and what ran on the final package. Before it, `258f81d` (`757d5329…`, docs `6b87f72` and `5097b61`; [below](#revision-of-2026-12-26-package-258f81d)), after the re-review of 2026-12-26: one removed episode in Up Next no longer blocks the rest of the queue or Download all, a notification type finds notices beyond the first 100, a plan's total and song titles in search read at 390 px, unsaved form choices stay when another control redraws the page, and Removed downloads say why; the same kinds of fault were fixed elsewhere, with one additive output field, `show_availability`. Its code commits are `0ac4558`, `ed0af2d`, `a2aa925`, `cfbfe00`, `00df255` and `258f81d`; its section says what changed, the same kinds of fault, and what ran on the final package. Before it, `1fafc1a` (`0c42ea20…`, docs `cf65541` and `c19f33a`; [below](#revision-of-2026-12-24-package-1fafc1a)), after the re-review of 2026-12-24: the Family plan page has a promo card with a photograph, and the plan chooser a photograph across the page with its heading over it, both CC0 photographs from Wikimedia Commons, credited on the Credits page and checked by `dev/check-pictures.cjs`. Its code commits are `7ca3981` and `642b80a` (the credits name the Commons originals' sizes; the READMEs describe the pages); `1fafc1a` adds the layout run. Its section says what changed, the same kinds of fault looked for elsewhere, and what ran on the final package. Before it, `b8544c5` (`64594171…`, docs `2681270` and `6b17af7`; [below](#re-review-of-2026-12-20-package-b8544c5)), after the re-review of 2026-12-20: a device checks in when it plays or downloads and takes no download more than 30 days past its check-in, only a collaborative playlist has collaborators, and Downloads rows, notices and the songs found under "Add songs" show their pictures; after a check of every picture place on the original pages, the album and song headers put the artist's picture before the artist's name, and the episode header the show's picture before the show's name. Its section says what changed, the same kinds of fault found elsewhere, the picture places added and left, and what ran on the final package. Its code commits, `1de33e7`, `ea773c1`, `0ee511b`, `df98df3`, `a93480a`, `d389e2c` and `ec5bc9e`, were each audited; `b8544c5` adds the layout run. `35504ce` (`6e1dda53…`, docs `4d41ddf`), this revision's package before the picture-place check, is superseded in this branch. Before it, `7cc7524` (`14fcb305…`, docs `df837ab`; [below](#pending-writes-and-late-reads-2026-12-18-to-2026-12-19-package-7cc7524)), superseded in this branch, was made after independent audits of `3795d3b` and of each code commit after it: every control that can start a write is held while one is pending, a session ending during a write and late answers of the background check are handled, and a read overtaken by a newer one paints nothing; its section says what changed and which earlier code each new browser step fails on. The code commits between, `6186f0c`, `6f3e065`, `a1b703a`, `a335c7c`, `dd91a50` and `b886ae4`, are superseded in this branch. Before them, `3795d3b` (`8afca229…`, docs `20ecd67`; [below](#audit-of-the-re-review-revision-2026-12-18-package-3795d3b)), superseded in this branch, kept a write in progress busy and never covered by "Up to date.", and never dropped a refusal of a stale write. Before it, `b29e5d4` (`6b2d52d8…`, docs `c27d3a0`; [below](#re-review-of-2026-12-17-package-b29e5d4)), superseded in this branch, made the seven changes of the re-review of 2026-12-17: a favicon, the session page's wording, a catalogue of artists with a licensed photograph only (every artist and album has a picture), pages that open without a read per row, each real show's own feed text with its credit, and season labels. Before it, `8e7e7c2` (`1ef056ce…`, docs `6130350` and `9560cad`) answered three nits of an independent audit and is superseded in this branch. Before that, `2cb04ac` (`f7df7273…`, docs `c0184c0`; [below](#the-importers-user-agent-and-the-spotify-note-2026-12-16-package-2cb04ac)) limited the importer's contact User-Agent to Hacker Public Radio's feed and added the note on the Spotify fetches, and is superseded in this branch. A first commit for that change, `af20ce2` (`f9733d38…`, docs `60c6d2c`), matched any Hacker Public Radio `hpr_…rss.php` path and is superseded in this branch. Before it, `30064ff` (`53ec393b…`, docs `22abb22`; [below](#requirements-added-later-on-2026-12-16-package-30064ff)) answered requirements added later on 2026-12-16, and is superseded in this branch. Before that, `e54905a` (`c35662f8…`, docs `25010a4`; [below](#pre-push-audit-of-the-gui-round-2026-12-16-package-e54905a)) answered the pre-push audit of the GUI round, and `338f53d` was a first package commit for those requirements with no docs commit of its own; both are superseded in this branch. The GUI round itself ([below](#gui-round-of-2026-12-16)) was three package commits on top of the submitted head `156eeb4`, each followed by a docs commit: `fd15bda` (`f098ae8a…`, docs `dc3ccbd`), `f3f0129` (`e61b7025…`, docs `01e2c5d`) and `3599948` (`8a1a6cd6…`, docs `8231a26`), all three superseded in this branch. The package before it was `7d3da40` (`5cf927de…`, [below](#revision-of-2026-12-15-the-audit-of-the-2026-12-14-revision)); the section for 2026-12-15 says what that revision ran on its committed package and what it did not. That revision is five package commits in this branch, each followed by a docs commit: `ee4cf52` (`1f57ecaf…`, docs `7f318d4`), then `f7ee4f2` (`db1f2fd1…`, docs `77b1f2d`: one more portrait refused, two stale figures), then `3d01754` (`0366653b…`, docs `5c62c63`) after a second audit (crops of a named file judged by their originals, the picture screen's rules, the access-link message), then `0dbb9c3` (`2a7a880a…`, docs `47f247d`) after a third audit (crops made in place found by the upload history, five more portraits refused, the access link pasted into an open tab), then `7d3da40` after its re-check (the floor: the widest frame reachable from the Commons page, the cited source included; one more portrait refused). The first four pairs are superseded in this branch; this report was refreshed from one final set on `7d3da40`. The package of 2026-12-14 was `1c18ba7` (`8cf85dfe…`, [below](#revision-of-2026-12-14-the-216-re-review-of-2026-12-09-and-the-answer-of-2026-12-12)), that of 2026-12-08 `03d94b9` (`0490c55d…`), and that of 2026-12-06 `42c178f` (`58cc8713…`). This report is updated in the next commit, which changes only `docs/validation/`. The first submission was `e4096de` (package `4149b6c`). The second, `da7f538` (package `feec7df`), added the clock cutoff and the [evaluation dataset](#evaluation-dataset-and-clock-cutoff-added-after-plan-approval-260) required since #260. The third, `c793863` (packages `cf8982b` and `7fc8f06`), answered the implementation review of 2026-11-28 ([below](#review-of-2026-11-28)). The fourth, `a9da6ce` (packages `c45b614` and `e06565d`), answered its follow-up review ([below](#follow-up-review-of-2026-11-28)). The fifth, `a1ccd7c` (package `2aee638`), answered the second follow-up review ([below](#second-follow-up-review-of-2026-11-28)). The sixth, `cdf5955` (package `c453861`), added a business web page ([below](#web-page-added-2026-11-30)); no review of this App asked for one, and a Track reviewer recorded on #217 that "A GUI or website is required of every Environment in this track". The seventh (package `f01de08`) answered the re-review of 2026-11-30 ([below](#re-review-of-2026-11-30)): catalog text written per track and episode, varied release and charge times, the family's time zone and no record IDs on the page, and screens matched to signed-in references. This one (package `42c178f`) answers the #216 review that asked the GUI to follow the GUI standard: real Commons photographs instead of drawn covers, and the layout comparison of its part 3 ([below](#gui-revision-of-2026-12-06-the-gui-standard-348)). Its earlier steps were `f2891d0`, `c75cdd3` and `44311c4`.

> **History note (2026-12-06):** the unpushed commits of this revision were rebuilt as one package commit on top of a real merge of `main` at `4d815e7` (the Web Host's image routes), so `runtime/` equals `main`. The app tree, its SHA-256 and the evidence are identical to the earlier squashed commit `a8a6a67`; the business tests (43), `app:verify` and `tests/browser.cjs` (189 checks, 90 steps, 18 sequences) were run again on the rebuilt tree and give the same results.

This document records implementation evidence; it claims no acceptance.

This revision was checked on 2027-01-02 on macOS 27.2.1 (Darwin arm64) with Node v22.23.5, and only a part of its browser acceptance was run again, as for the revision of 2027-01-01 before it. The whole browser acceptance is that of the revision of 2026-12-27, checked on 2026-12-29 (UTC) on the same system; it used installed Google Chrome 159.0.8154.113, headless, driven by Playwright 1.56.1, the version the repository pins. Historical: the revisions of 2026-12-26 and 2026-12-24 were checked on those days with the same versions, the revision of 2026-12-18 was checked on that day with Google Chrome 159.0.8154.112, the revision of 2026-12-16 was checked on that day with Google Chrome 159.0.8154.107, the revision of 2026-12-15 the day before with the same versions, and the revision of 2026-12-14 with Google Chrome 158. The music catalogue and four of the eight shows are real (MusicBrainz, Wikidata, NASA's podcasts, Hacker Public Radio); the other shows and the family are synthetic. Historical: the first checks were on 2026-12-01 with Node v22.23.2 and v18.20.8, when all data was synthetic. The runs used temporary directories and local stdio MCP, with no network, credentials or model API. The browser acceptance used the loopback Web Host and installed Google Chrome (`--channel chrome`, headless); revisions before 2026-12-14 used headless Chromium. Versions, the package hash and every count below are in [tidepool/index.json](tidepool/index.json), next to the raw reports.

**Automated outcome: passed.** Independent reproduction, official CI on the implementation commit and human review are still to come.

## Evidence

| Evidence | Result | What was exercised |
| :--- | :--- | :--- |
| App-only business tests, package alone | 68 passed at `7ce2342`, `4dcaf79` and `5b63176` (Node 22), also from a copy of `apps/tidepool/` alone: the 64 of `258f81d` and four new tests (`album_availability` in every view, before and after the album is removed; `history.list`, `progress.get` and `downloads.list` before and after an album, a show and an episode are removed; `follows.list` before and after a show is removed; every note and description of the shipped data as plain text). 64 at `258f81d`: the 60 of `1fafc1a` and four new tests (an episode removed after it was queued blocks nothing else; episodes published at the same instant come back in one order everywhere; a removed album's songs are refused by name and left out of search; `show_availability` in Up Next and every episode view); T02 now checks the refusal on an episode of a removed show that is not already in Up Next. 60 at `1fafc1a`, `b8544c5` and `35504ce`: the 57 of `7cc7524` and three new tests (check-ins in a run and the 30-day refusal; collaborators only on a collaborative playlist; the fields that name each download's picture). 57 at `7cc7524`, `3795d3b` and `b29e5d4`: the 55 of `8e7e7c2`, a test of episode labels, seasons, the feeds' own text and its credits, and a test that no record uses a release before its release day. Historical: 55 at `8e7e7c2` (the 52 of `3599948`, the extreme-values test, the importer's User-Agent test and a test of creating, removing and creating the same thing again at one instant), `2cb04ac`, `af20ce2` and `30064ff`; 54 at `e54905a`; 52 at `3599948`, `f3f0129` and `fd15bda` (superseded in this branch), `7d3da40`, `0dbb9c3` and `3d01754`; 51 passed at `1c18ba7`; 43 passed, on both Node versions, at `f01de08` and later packages | A copy of `apps/tidepool/` with nothing beside it, run with only `PATH` and `LANG` set. The tests call the real business functions through an App-only harness that mirrors Core's handling of events and of `env.advance_time`: the clock moves to the event's time before validation, and a failed event rolls back. Every result is checked against `tools.json`, and every refused call or event is checked to leave business data identical. |
| Event example and generated files | Passed at `7ce2342`, as at `4dcaf79`, `5b63176`, `258f81d` and `1fafc1a`: `examples/run.cjs`, and `build-contracts`, `build-fixtures`, `build-dataset` and `coverage-report --record-kinds` leave every committed file byte-identical; the importer and `dev/pictures/originals.cjs` were not run there (their caches are not on this machine, and nothing they read or write changed). At `b8544c5`: every generator, the importer from its cache included (network blocked, 0 requests), and `dev/pictures/originals.cjs` from its cache (network blocked, 0 requests) leave every committed file byte-identical. Historical: passed at `35504ce`, `7cc7524`, `3795d3b`, `b29e5d4`, `8e7e7c2`, `2cb04ac`, `af20ce2`, `30064ff`, `e54905a`, `3599948`, `f3f0129`, `fd15bda`, `7d3da40` and `1c18ba7`, and on both Node versions at `f01de08` | `examples/run.cjs` from the package alone. `dev/build-fixtures.cjs`, `dev/build-contracts.cjs` and `dev/build-dataset.cjs`, run in a copy, leave every committed file byte-identical: fixtures, example events, policies, task data, dataset counts, schemas and `tools.json`. |
| Public App verifier | 50 checks passed at `7ce2342` ([node22](tidepool/public-runtime.node22.json)). Historical: 50 at `4dcaf79`, `5b63176`, `258f81d`, `1fafc1a`, `b8544c5`, `35504ce`, `7cc7524`, `3795d3b`, `b29e5d4`, `8e7e7c2`, `2cb04ac`, `af20ce2`, `30064ff`, `e54905a`, `3599948`, `f3f0129`, `fd15bda`, `7d3da40` and `1c18ba7`; 50 on both at `f01de08` ([node18](tidepool/public-runtime.node18.json)), 50 at `42c178f` and `03d94b9` | An isolated package copy, then real MCP. Agent discovery shows no Infra tools. It covers published input and output of the 16 tools the default `scenario` profile lists, the Agent denied all seven Infra operations, history loading and rejection, the declared event with retry and conflict, reset, a separate run and a restarted process. |
| CI job, reproduced | `tidepool: PASS` at `7ce2342`, `4dcaf79` and `5b63176` with the base `43bb3f3a` (upstream `main` on 2026-12-28 and still on 2027-01-02), Node 22; it selected `tidepool` only (`full: false`). The same at `258f81d` with that base, at `1fafc1a`, `b8544c5` and `35504ce` with the base `a5d737b5`, and at `7cc7524`, `3795d3b` and `b29e5d4` with the base `2fab224d`. Not rerun at `8e7e7c2`, `2cb04ac`, `af20ce2`, `30064ff`, `e54905a`, `3599948`, `f3f0129`, `fd15bda`, `7d3da40`, `0dbb9c3`, `3d01754` or `1c18ba7`. Historical: `tidepool: PASS`, on both, at `f01de08`; at `d2204ff` on Node 22 it selected the whole suite (`full: true`, eight Apps), and all eight passed | `node runtime/ci/verify-submissions.cjs . <out> 43bb3f3a…` (earlier `a5d737b5…`, `2fab224d…` and `a4bce02…`, the PR's base), the command of the `public-runtime` job. It selects the Apps changed since the merge base. |
| Real-MCP walkthrough | 170 checks passed, 424 calls traced, at `7ce2342`, as at `4dcaf79`, `5b63176`, `258f81d`, `1fafc1a`, `b8544c5` and `35504ce` ([node22](tidepool/mcp-walkthrough.node22.json)); the 6 checks and 105 calls added at `e54905a` are the extreme values over MCP, on an instance of their own. Historical: 164 and 415 at `7cc7524`, `3795d3b`, `b29e5d4`, `8e7e7c2`, `2cb04ac`, `af20ce2`, `30064ff` and `e54905a`; 158 and 310 at `3599948`, `f3f0129`, `fd15bda`, `7d3da40` and `1c18ba7`; 158 on both at `f01de08` ([node18](tidepool/mcp-walkthrough.node18.json)) and later | What the verifier does not exercise for this App, across seven loaded instances plus a default-policy one. Every call is joined to run, account, connection and request or event ID. See the list below this table. |
| Evaluation dataset over real MCP | 160 checks passed at `7ce2342`, load request 1,399,480 bytes, as at `4dcaf79`, `5b63176`, `258f81d` and `1fafc1a` (266 more than at `b8544c5`: the asset catalog, which the request carries, names the plan pages' photographs). 160 at `b8544c5` (as at `35504ce`, `7cc7524`, `3795d3b` and `b29e5d4`), load request 1,399,214 bytes (the catalogue holds only artists with a licensed photograph, so fewer albums are sampled at each clock and the request is smaller); the full counts asserted ([node22](tidepool/dataset-demo.node22.json)). Historical: 302 checks and 1,909,732 bytes at `8e7e7c2` (24 more than at `e54905a`: two descriptions in `dataset.json` now said "written for Tidepool"); 302 checks and 1,909,684 bytes at `f7ee4f2`, 1,914,851 bytes at `1c18ba7`; 97 checks on both at `f01de08` ([node18](tidepool/dataset-demo.node18.json)), 97 at `42c178f` and `03d94b9` on the synthetic catalogue | `examples/dataset-demo.cjs` loads `data/evaluation/seed.json` with its own `dataset.json` as the bundle dataset in one `env.load_seed` request (1,909,732 bytes at `8e7e7c2`), queries it at early, dataset and end-of-2026 clocks with `env.advance_time`, and checks that nothing dated after the clock is visible and no record changes. Two last stages reload it at 2026-04-01 with the task policy. One runs the #216 review's album downloads through Core until one no longer fits (the sixth), checking that receipt's counts, its activity row in `env.snapshot` and an identical retry. The other runs the follow-up review's removal of Sam, then advances to the dataset clock and checks that Sam has no downloads and no collaborator place |
| Web page in a browser | **A part only:** 243 checks over 123 steps at `7ce2342`, the new steps and the older ones about lost answers, writes in progress and ended sessions ([what ran, and what did not](tidepool/evidence/README.md#revision-of-2027-01-02-what-was-run-on-7ce2342)). Before it, 486 checks over 160 steps at `4dcaf79`, the parts that open a search or a song table, and 519 over 249 at `92e8cce` ([what ran, and what did not](tidepool/evidence/README.md#revision-of-2027-01-01-what-was-run-on-92e8cce-and-on-4dcaf79)). **The last whole run:** 603 checks over 314 steps in 27 sequences at `5b63176`, in one whole run from a fresh `git archive` of the commit, Node 22, installed Google Chrome 159.0.8154.113 with Playwright 1.56.1 ([evidence index](tidepool/evidence/README.md), [report](tidepool/evidence/report.json)). Historical: 459 over 212 in 23 at `258f81d`; 428 over 193 in 22 at `1fafc1a`, twice; 426 over 192 in 22 at `b8544c5`, twice; 424 over 191 in 22 at `35504ce`, twice; 410 over 180 in 21 at `7cc7524`; 389 over 160 in 21 at `3795d3b`; 384 over 155 in 20 at `b29e5d4`; 356 over 140 in 19 at `8e7e7c2`; 355 over 139 in 19 at `2cb04ac`, `af20ce2` and `30064ff`; 346 over 133 in 19 at `e54905a`, 329 over 127 in 19 at `3599948`, 319 over 123 in 19 at `f3f0129` and 311 over 119 at `fd15bda` (both superseded in this branch); 262 over 105 in 18 at `7d3da40` and `0dbb9c3`; 259 over 102 in 18 at `3d01754`; 257 over 100 in 18 at `f7ee4f2`; 254 over 97 in 18 at `1c18ba7`; 189 over 90 in 18 at `42c178f` and `03d94b9`; 139 over 88 in 17, on both Node versions, at `f01de08` | `tests/browser.cjs` starts the public Web Host on the evaluation dataset and drives the real controls in installed Google Chrome 159, headless (`--channel chrome`; Playwright 1.56.1, installed outside the repository), with the browser in a non-Pacific zone: the three example requests, Your Library and a collaborative playlist, search and a removed episode, show settings, Kai's filtered search and skipped track and Sam's refused changes in their own runs, invitations, filters, member removal, the plan cards, a downgrade, its revoke and an upgrade, the podcasts library, every other write control once, a change made elsewhere shown by the open page within seconds and a stale write refused and then read again, a retry after a lost response, planted lock refusals and an expired session (403 "Invalid request token", not retried), paging every long list to its end (the "Add songs" search under a playlist included), not-found and empty states, the GUI round of 2026-12-16 (malformed and empty addresses, tab titles, the loading state, menus, required fields; [below](#gui-round-of-2026-12-16)) and its audit ("Loading…" after a write's move, See all on a standing page, extreme values through the page, Core's words never shown; [below](#pre-push-audit-of-the-gui-round-2026-12-16-package-e54905a)) and the later requirements (a record gone elsewhere or with `env.reset`, re-creating at one instant, menus closed on a click outside at 390 px; [below](#requirements-added-later-on-2026-12-16-package-30064ff)), a read-only run and a phone-size pass. A separate Agent MCP client on the same run confirms every step, and every step is scanned for record IDs, UTC or raw times, times without the family's zone and counts of one with a plural noun (none found); listening on other devices, collaborators' edits, invitation answers and time passing go through a separate Infra MCP client. |
| Dataset coverage | 682 distinct dates in 24 of 24 months (2,319 dated records counted; longest gap 8 days, Dec. 24-31, 2026, after the dataset clock); real share by record kind and month, each public kind's real-or-mixed share by month, and the months in which real records do not outnumber synthetic ones ([coverage.json](tidepool/coverage.json)), at `7ce2342` and, byte for byte the same, at `4dcaf79`, by the [stricter count](#one-stricter-count-of-real-records) (dates and totals as before). At `5b63176` by the earlier count (byte-identical to `258f81d`'s, `1fafc1a`'s, `b8544c5`'s, `35504ce`'s, `7cc7524`'s, `3795d3b`'s and `b29e5d4`'s). Historical: 687 dates and 3,031 dated records at `8e7e7c2` (byte-identical to `7d3da40`'s); the same dates and dated counts at `1c18ba7`; 474 dates at `03d94b9` | `dev/coverage-report.cjs --json` over the delivered file; details below |
| Data realism | 0 problems (`tests/realism.cjs`) at `7ce2342`, `4dcaf79`, `5b63176`, `258f81d`, `1fafc1a`, `b8544c5`, `35504ce`, `7cc7524`, `3795d3b`, `b29e5d4`, `8e7e7c2`, `2cb04ac`, `af20ce2`, `30064ff`, `e54905a`, `3599948`, `f3f0129`, `fd15bda`, `7d3da40`, `0dbb9c3`, `3d01754` and `1c18ba7`; the dataset at `cdf5955` had 53 | Track and episode text, release and charge times, playlist additions, overlapping sessions and the history's spread, measured as in the re-review of 2026-11-30 ([below](#re-review-of-2026-11-30)); the business tests run it on the dataset and on a copy that breaks each rule. |
| Repository suite | Not rerun at `7ce2342` or `4dcaf79`. 22/22 stages passed at `5b63176`, as at `258f81d`, Node 22 ([node22](tidepool/reference-suite.node22.json)). Not rerun at `1fafc1a`, `b8544c5`, `35504ce`, `7cc7524`, `3795d3b`, `b29e5d4`, `8e7e7c2`, `2cb04ac`, `af20ce2`, `30064ff`, `e54905a`, `3599948`, `f3f0129`, `fd15bda`, `7d3da40`, `0dbb9c3`, `3d01754` or `1c18ba7`. Historical: 22/22 stages passed, on both at `f01de08` ([node18](tidepool/reference-suite.node18.json)); 22/22 on Node 22 at `42c178f` | The unchanged public suite (`npm test`) with this package present. |
| Independent base validator | Not rerun at `7ce2342` or `4dcaf79`. Passed, 50 checks, at `5b63176`, as at `258f81d`, from an unmodified export of upstream `main` at `43bb3f3a` ([report](tidepool/base-runtime.json)). Not rerun at `1fafc1a`, `b8544c5`, `35504ce`, `7cc7524`, `3795d3b`, `b29e5d4`, `8e7e7c2`, `2cb04ac`, `af20ce2`, `30064ff`, `e54905a`, `3599948`, `f3f0129`, `fd15bda`, `7d3da40`, `0dbb9c3`, `3d01754` or `1c18ba7`. Historical: passed, 50 checks, at `f01de08`, from an export of `main` at `a4bce02` | An unmodified export of `main` (at `5b63176` and `258f81d`, `43bb3f3ab2cf2c48863205ce97470c325d1ab6ca`; at `f01de08`, `a4bce023953061483c41de5a287ba5e43f4a5648`, the PR's base) validated the candidate checkout with its own `runtime/ci/verify-submissions.cjs`. It selected `tidepool` only. |
| Merge with current `main` | Not merged. No conflict with `main` at `43bb3f3a` (`git merge-tree --write-tree`, tree `d14e3de`), at `7ce2342`; the same at `4dcaf79` (tree `32b1b48`). Clean with `main` at `43bb3f3a` (70 files changed upstream since the merge base `4d815e7`, none under `apps/tidepool/` or `runtime/`; `git merge-tree --write-tree`, tree `2fa0aaa`) at `5b63176`; on a scratch copy of the merged tree the 68 business tests and the verifier (50 checks, the same package hash) pass. The same at `258f81d` (tree `5f7c494`), with 64 business tests. Clean with `main` at `a5d737b5` at `1fafc1a` (tree `56c6241`), where the merged copy passed the 60 business tests and the verifier. The same at `b8544c5` (tree `ce90c8e`) and at `35504ce` (tree `5b936af`). With `main` at `2fab224d` (PR #633: docs, a skill and a test, no runtime file): tree `998d79d` at `7cc7524`, tree `8b6a886` at `3795d3b` and tree `9b8077f` at `b29e5d4`, where the merged copies passed the 57 business tests and the verifier. Historical: clean with `main` at `02a6c570` at `8e7e7c2` (tree `ed3a544`), `2cb04ac` (tree `cc74a3d`), `af20ce2` (tree `2769cfe`), `30064ff` (tree `52e5166`), `e54905a` (tree `f52f7df`), `3599948` (tree `994e9b2`), `f3f0129` (tree `37fb81d`), `fd15bda` (tree `a699e0c`) and `7d3da40`; clean with `ee1be4b` at `0dbb9c3` and `3d01754`; clean at `1c18ba7`, where a scratch merged copy passed 51 tests, the verifier and the walkthrough; merged and passed at `f01de08` | Package `f01de08` merged with `main` at `b4c340d` in a temporary worktree (merge commit `b535145`): 43 tests, the verifier (50 checks), the walkthrough (158 checks), the dataset demo (97 checks), the CI job reproduction and the repository suite (22/22) all pass, with the same package hash. |
| Package identity | `73f1e0e47dd2a4eda6265219e685560266b9f2cf122eb923a0ced6d8ccb0ba71` (`7ce2342`, git tree `3872e151012bc20346d617d65e7422c45f9a95f2`) | This hash appears in the Node 22 verifier, walkthrough and dataset reports and in the reports of the browser steps of 2027-01-02. The browser reports of 2027-01-01 carry the hashes of their commits: `eb3657a8…` for `92e8cce`, and `e0451ec9af5dc23fee81013b10dd065e373395bf3ea6b00fe27aa724721aa5d0` for `4dcaf79` (git tree `4351094c84d236c7c7cd9fa5efd018f4ea600945`). The base validator's report, the repository suite and the whole browser run keep the hash of `5b63176`, `67e4d762a3057bae4585dc9f32ef6b6d1cc146751c8463cac6656fda69cd734c` (git tree `f4dc687ce33f23ef80d77694dfcabfaae2db0f2b`). Historical: `258f81d`, the package of the re-review of 2026-12-26, was `757d53299359b169887b223ae2adaf96d3b598cbf4cb82042f7f93e448cc796f` (git tree `5b2e9ba8737340f3af7eeda4c93293fcc6e7b0b9`); this revision's code commits before `5b63176` were `fa34aec` (`32add038…`), `a3a2f70` (`a1cb84e9…`) and `7192b4a` (`75357bf6…`); `1fafc1a`, the package of the re-review of 2026-12-24, was `0c42ea206fcf17f57096936a1a491b3f245d5ebdf3c787874e7e05009e2fa8a4` (git tree `de35a498f24a07f7cbc187bda50378e6b722acdd`); the code commits before `258f81d` were `0ac4558` (`c70d8054…`), `ed0af2d` (`02f864d6…`), `a2aa925` (`34807c59…`), `cfbfe00` (`78b54c75…`) and `00df255` (`90098f0c…`); `b8544c5`, the package of the re-review of 2026-12-20, was `64594171b506f4dee7d8796bcb5e19c19894ee8bfa5acd5722028c9bb5de0bb7` (git tree `1c0d9694937047872443759eae8b2755ed6cc0d7`); `7ca3981` (`babd32cc…`) and `642b80a` (`e0340fbb…`) are code commits of the revision of 2026-12-24; `35504ce`, the package of the revision of 2026-12-20 before the picture-place check, superseded in this branch, was `6e1dda53206cecd561dd8ac0a3d979a80b156a9a8e6e36ccd305083ab8a6c72c` (git tree `6437110cf701b32c865dcb9a44c7ca769f8ddadd`), and `ec5bc9e` (`c6741a78…`) has the same code as `b8544c5`; `7cc7524`, for the pending-write rules, superseded in this branch, was `14fcb3055f100237de949739b0f2e68d74dce76436f1aea9c07c24c88ab17e73` (git tree `da76a9c00b36e885c23c3b939fa70f204eeea3ab`); the code commits of the revision of 2026-12-20 were `1de33e7` (`e2ead893…`), `ea773c1` (`7a0029e8…`), `0ee511b` (`2f030fed…`), `df98df3` (`c384738a…`), `a93480a` (`843bca33…`) and `d389e2c` (`c78ecefd…`), the last with the same code as `35504ce`; `3795d3b`, for the audit of the re-review revision, superseded in this branch, was `8afca229a013421163fd0d58fe8b2eef0096a9776ec27a3f040482eacb5bd4b2` (git tree `c7272f007a16df6d76d4a39dc161e6c818dffd14`); the code commits between it and `7cc7524`, superseded in this branch, were `6186f0c` (`5885f3d1…`), `6f3e065` (`660d6de4…`), `a1b703a` (`3f006d0f…`), `a335c7c` (`1311c8b0…`), `dd91a50` (`27506d21…`) and `b886ae4` (`fa6e4d43…`); `b29e5d4`, for the re-review of 2026-12-17, superseded in this branch, was `6b2d52d8fcf39d9e60c6a619bc9003db639d54b167174010ab5b4a3a6164afe3` (git tree `513ca16645ffc357eac65de7a0683185b1db55a6`); `8e7e7c2`, for the audit's nits, superseded in this branch, was `1ef056ced3f8d9c6b7cc1c10bacc6cc188e9e5dd646e137029bf70edaeb5983a` (git tree `64f420c12cdb65092b6e98890503d8e79c11ff66`); `2cb04ac`, for the importer's User-Agent and the Spotify note, superseded in this branch, was `f7df72731bbbf920b5752e31bff64dfcdf356f9c3bb8626724f12623cf506068` (git tree `5a7783c72f552bc7c2582374d97efcfd505276ae`); `af20ce2`, a first commit for that change, superseded in this branch, was `f9733d38150206a82b02207fb868af1d16f45592731f6e2f4d993cadf3be0cfd` (git tree `034db65ad0950a0a310dfddeaced6f0e9d7d942a`); `30064ff`, for the later requirements, superseded in this branch, was `53ec393bff4eed3efcf67b212511b12481e6e26501ebb3ba31f87589c496dd89` (git tree `719300c3f3a3ed92076991bfb6a25a9143ef37fc`); `e54905a`, after the pre-push audit, superseded in this branch, was `c35662f8a1c057ba9994460aaf57c9101026054794a3ab86d8518ba971e8a0bc` (git tree `09357b0487ed9c7125d931286d9ca943da892255`); `338f53d`, a first package commit for the later requirements, superseded in this branch, was not run as a set; `3599948`, the third package commit of the GUI round, superseded in this branch, was `8a1a6cd662b0ce1feeae4f6bb61d5f26dfea0bbfd7da758b43ac543a88f0824d` (git tree `f8941a7f659fed6aa1d439966a141865e8d6f2b2`); `f3f0129`, the second package commit of the GUI round, superseded in this branch, was `e61b7025bdff99880e5a4a15095c89eb48ea537ef6b02632bbc2b121f9604556` (git tree `b4cc0cd3f4b52cce07200d5c2500cfcff1ac9a2e`); `fd15bda`, the first, was `f098ae8a9e13536e71f39f0000dd8638734baec402407eaf81523a923bdf542c` (git tree `838f5495f111bd9cd8a268f46ae57713c57c61b7`); `7d3da40`, the package of 2026-12-15 submitted at `156eeb4`, was `5cf927de5df9c139954b9e9a4bfafdfbf469f5f82301d5053ff4b8c21092055c` (git tree `b5650ad937f6ba35ed954175664a94b491374d60`); the earlier package commits of the revision of 2026-12-15, superseded in this branch, were `0dbb9c3` (`2a7a880ade0bb8495a19d6b43db68df6d7913ab879ea4b93746e9ff17479cc80`), `3d01754` (`0366653b152e3532a41d79929d3c4a66fb2d0e64a1e880418361e544ef7a93c4`), `f7ee4f2` (`db1f2fd185137014564522cb829f2852940d7a392f1bca684b065924a82f69d7`) and `ee4cf52` (`1f57ecafdda7190c4c33eb57a084298b6ac67746cf8dcdf3bc75ec850edf9d1a`); `1c18ba7` was `8cf85dfeed4fa34aca9a6ea275da1cd01d1907c647a08e417b15ee8ede156346` (git tree `5f3c72dfbef611ba7474ab7672ab2d6909933bd3`); `03d94b9` was `0490c55d26def62f02e817c666928fed7abf924334172fc408b3b262c05154e0`; `42c178f` was `58cc87131a917173b723232f34a1a3507b7138c1a674fa5bca5f3f565ed1e571`. The Node 18 reports were not rerun and still carry `f01de08`'s `daf1467c53abb3065ce0b607da0e6be951fe84fd90d4830ea57ab2cd34d123e9` (git tree `2730176a63ade41806ced70939b0037a900b104d`). |
| Real-data check | **FAIL**, 8 lines, at `4dcaf79`; not run again at `7ce2342`, which changes none of its data: `check_real_data.py` of the `env-real-data` skill ([report](../../apps/tidepool/evidence/data/real-data-report.md)) | Labels, sources, collection statistics, leak scan and example pictures. What fails, and why, is [below](#the-real-data-files). |
| Human review | Pending | The real catalogue's sources and labels, the family's synthetic listening history and billing, the pictures and their credits. |

The walkthrough's instances:

| Instance | What it covers |
| --- | --- |
| Priya | The main family's manager |
| Sam, Kai | The same family seed bound to their own accounts |
| Narrow | A task policy that narrows by member |
| Trip | A fresh instance for example request 3 |
| Leila | The second family's task data, loaded directly with its own dataset |
| Extremes | The main family again, for extreme values: every tool that takes a date, time, number or offset with 0, a negative number, 2^53 and the years 0001 and 9999, then the clock moved to `9999-12-31T23:59:59Z` and every read (added on 2026-12-16) |

Across them the walkthrough exercises:
- all 33 tools and the seven event types;
- the three approved event examples;
- the three example requests, answered from what each account saw;
- replays, `idempotency_conflict` and `stale_version`;
- event lookup failures, each with `applied: false`, a `deny` audit row and no receipt;
- six clock steps with no event;
- extreme values on every tool that takes a date, time, number or offset, and the clock moved to `9999-12-31T23:59:59Z` on an instance of its own, after which every read answers;
- one activity row per committed write or event, joined to Core receipts;
- reset of data and clock per instance.

## Reproduce

From the candidate checkout, with Node 18 or 22 and nothing to install:

```sh
cd apps/tidepool && npm test && npm run example && cd ../..
npm run app:verify -- --app apps/tidepool --output .artifacts/tidepool.json
node runtime/ci/verify-submissions.cjs . .artifacts/submissions a4bce023953061483c41de5a287ba5e43f4a5648
node apps/tidepool/examples/mcp-walkthrough.cjs > .artifacts/tidepool-walkthrough.json
node apps/tidepool/examples/dataset-demo.cjs > .artifacts/tidepool-dataset-demo.json
node apps/tidepool/dev/coverage-report.cjs
node apps/tidepool/dev/check-pictures.cjs
node apps/tidepool/tests/realism.cjs
npm test
```

- **Browser acceptance:** it needs the repository's pinned Playwright (`npm ci`, then `npx playwright install chromium`): `node apps/tidepool/tests/browser.cjs --out .artifacts/tidepool-web` (add `--channel chrome` to run installed Google Chrome, as the run of 2026-12-14 did). To use the page yourself, run `node apps/tidepool/examples/web.cjs` (add `--account sam`, `noor` or `kai` for another member's account) and open the printed link.
- **Package alone:** copy `apps/tidepool/` to an empty directory and run `npm test` and `npm run example` there.
- **Generated files:** run `npm run build:fixtures`, `npm run build:contracts` and `npm run build:dataset` in a copy and compare it with the original.
- **Independent check:** run this from a separate export of the base revision:

```sh
node runtime/ci/verify-submissions.cjs /path/to/candidate /path/to/reports a4bce023953061483c41de5a287ba5e43f4a5648
```

The base export was not modified and nothing in it came from the candidate.

## Workflow evidence

Each row reads: starting state → action → observed result, then a control that must leave state unchanged.
- "B" numbers are the business tests in `apps/tidepool/tests/business.test.cjs`, in run order.
- "W" numbers are the walkthrough checks in the reports above.
- The fixture is the Raman-Ellis family at Tuesday, Nov. 24, 2026, 19:00 Pacific: Priya (plan manager), Sam, Noor (teen) and Kai (child, explicit filter on).
- The task data is Leila Haddad's one-member account with a declined November payment.

| Workflow | Starting state → action → observed result | Failure or control | Where |
| :--- | :--- | :--- | :--- |
| Commute on earbuds (request 1) | Priya stopped *Houston We Have a Podcast* episode 444, "The Gunslingers of White Sands", at 31:10 on her earbuds. Infra applies the approved kitchen-speaker `listening.record` for episode 445, "Apply to be a Moonwalker", and a second one for episode 446, "Capturing Artemis Return", both under her account → her history shows both kitchen sessions. The agent puts episode 444 at 31:10 and then the new 34:29 *NASA's Curious Universe* episode, "What Voyager Teaches Us From One Light-Day Away", at the front of Up Next (list version 2), and downloads both to her phone, which has about 300 MB free and that show's auto-download off → both are queued with bytes reserved and read downloaded at their completion time. The reply says the queue runs 46:07 at 1×, past 40 minutes. | The kitchen sessions' played state is left as it was. Sam's stored progress on episode 445 is untouched, his own account still reads 600 s, and his history has no kitchen session. | B5, B7, B8; W6–W12, W17–W38 |
| A clean road-trip playlist (request 2) | Sam's shared "Road trip ideas" holds two explicit tracks with clean versions and one without. The agent creates the collaborative "Road trip", owned by Priya with Sam, Noor and Kai as collaborators, using the clean versions and leaving the third track out. The approved `playlist.edit` (`playlist_ref` `{mem-priya, "Road trip"}`, author Noor) then adds "Take me back" (`tr-saltline-07`, explicit) at position 4 with Noor as author, one new version and a notice for Priya. The agent swaps in its clean version in place; Kai's filter is unchanged. | Before the playlist exists, the same event fails `target_not_found` with `applied: false`, a `deny` audit row, no receipt, and data and clock unchanged; it commits later under the same `event_id`. Two "road trip" playlists give `ambiguous_target`. Noor on Priya's private playlist gives `not_collaborator`. An agent-created playlist named by `playlist_id` gives `target_not_found`. | B16; W41–W59 |
| Before a flight (request 3) | Priya's phone holds 15 played downloads of two shows she unfollowed, *Overtime Almanac* and *Hacker Public Radio* (484 MB). Her Up Next fits, but the second saved album returns `storage_full`. The agent removes the played downloads and downloads her 7 Up Next episodes and both albums. The reply gives the phone's offline check, Monday, Nov. 30, 7:00 PM Pacific, which falls during the trip. It also says the plan stays Family: the two unused slots carry no charge, and Duo allows 2 of 4 members. | `storage_full` leaves data unchanged. After 30 days without a check-in, with no event, every phone download reads `needs_check` and `family.get` counts them. | B8, B9; W113–W123 |
| W1 Catalog | Kai's search marks explicit tracks `filtered` and places each one's clean version right after it. `catalog.get_item` returns an episode's chapters, end marker and the caller's position. | An unknown ID: `not_found`. A removed episode cannot be queued (`unavailable`). An episode of a removed show cannot be queued or played. | B3, B4; W21–W22, W97–W98, W112 |
| W2 Listening and progress | A session to the end of episode 444 marks it played for Priya → `progress.set` back to 31:10 records `set_by: agent` and the replaced value, and adds no session. | A position beyond the duration: `invalid_position`. An unknown episode: `not_found`. A session on a device signed in to another member, past the item's length or longer than its time allows: `invalid_event`. All leave state unchanged. | B5, B6; W106–W111 |
| W3 Follows, Up Next and downloads | Up Next is replaced as a whole list (version 2). A download completes one simulated minute after acceptance. A download played on the train is auto-deleted two days later by time alone. Follow, settings and unfollow writes commit. On publish, auto-download keeps the newest *n* and records `storage_full` in the follower's notice. An ended follow reads as a follow between its start and end, and unfollowing stores one. | A stale list version: `list_version_mismatch`. Exceeding the cap: `storage_full`. Cancelling a queued download releases its bytes. Unfollowing keeps downloads. Overlapping follows of a show: `invalid_seed`. | B7–B13, B40; W24–W36, W39–W40, W69–W73, W88–W92 |
| W4 Playlists | Noor's `playlist.edit` on the seeded collaborative "Family car songs" records her as author → Kai's account keeps the explicit track and marks it skipped for him. The owner renames a shared playlist. | A collaborator changing visibility: `forbidden`. A removed collaborator's earlier additions stay. | B14, B15; W15–W16, W93, W99–W100 |
| W5 Family plan and controls | Priya invites Ana; a declined response frees the slot; Ana is invited again and the approved acceptance event makes her active. Family → Duo is refused for five members. `members.remove` for Noor returns the six-field impact `family.get` showed beforehand: two collaborations ended and her shared playlist hidden from the family. | `already_invited`, `already_member`, and `target_not_found` for a response with no open invitation. `no_pending_change` with nothing scheduled. Sam's account changing Kai's filter: `forbidden`. A plan call naming another member: `forbidden`. A task policy narrowing by member: `permission_denied`, audited with the `id`. | B19, B20; W60–W68, W74–W82, W86–W87, W101–W105 |
| W5 Billing (task data) | Leila's payment is due within its grace period → an upgrade is refused → the grace period ends by time and downloads read `needs_check` → the `paid` event restores them. An upgrade to Duo adds 221 cents of proration to the next invoice, equal to the quote. A downgrade back to Individual is scheduled, revoked, and kept-then-revoked by choosing the plan in effect. After period end, by time, she is on Individual and the invoice is 1320 cents, pending. | New downloads wait for payment. Revoking twice: `no_pending_change`. Choosing the plan in effect with nothing scheduled is refused. | B17, B18; W132–W151 |
| Time alone (the review's close check) | Six `env.advance_time` steps with no event: download completion, auto-delete, the 30-day check, billing period end, grace end, and period end with a downgrade. Each commits, business data and activity rows stay byte-identical, Core audits only the clock change, and `family.get` agrees with `downloads.list`. | The billing period end moves to Dec. 3 with the invoice pending and the account active; no record is created. | B8, B10, B17, B18; W32–W36, W69–W73, W119–W128, W134–W137, W147–W151 |
| Core contracts and records | A byte-identical `env.apply_event` resend and an identical `upnext.set` retry are duplicates with no new version. Each of four instances has one activity row per committed write and per applied event, each joined to a Core receipt. | Changed event or request content: `idempotency_conflict`. An old version: `stale_version`. The default policy exposes the 16 reads only and denies writes. The Agent cannot inject events or advance the clock. | B21; W1–W5, W13–W14, W25–W27, W83–W85, W94–W96, W129–W131, W152–W154; verifier |
| Seeds, reset and instances | The fixture recomputes progress from its sessions. Clean versions match their title and artist, and files are under 1 MiB. In all three seeds nothing plays or downloads on a device before its registration or after its last check-in, and automatic downloads and notices follow from follows and publishes; every member sees all of their records at every month end; times, buffering and gaps vary. The task data loads directly with its own `dataset.json`. Reset restores the loaded family, history, catalog and clock of that instance only. | Inconsistent seeds are refused (`invalid_seed`), including a session or download before its device's registration; `listening.record` refuses such a session. The fixture also validates under a January clock, because seed dates are never compared with the run clock. Resetting Priya's instance leaves Sam's as it was. | B1, B2, B37–B39, B41; W132, W155–W158 |

## Evaluation dataset and clock cutoff (added after plan approval, #260)

> **Historical figures (2026-11-25 to 2026-12-08):** the **Dataset** and **Coverage** figures and the command table in this section describe the synthetic dataset of that time. The current dataset is described in the [Revision of 2026-12-14](#revision-of-2026-12-14-the-216-re-review-of-2026-12-09-and-the-answer-of-2026-12-12) and under [Data and licence](#data-and-licence): a real catalogue and a synthetic family: since the re-review of 2026-12-17, 3,541 records and 682 distinct dates in 24 of 24 months (7,183 records and 687 dates at the revision of 2026-12-14). The clock cutoff rules are unchanged.

The plan was approved on 2026-11-24; #260 published the Environment data rule on 2026-11-25. This scope was added after the plan was approved, for that rule (`docs/submission-evidence.md`, sections 3 and 4) and the reviewer's clock-gap finding on a sibling App. Error codes and events are unchanged; the 2026-11-28 revision added `later_history_removed` to every write tool's output and as an optional activity-row field ([below](#review-of-2026-11-28)).

**Clock cutoff** (`src/visible.cjs`):
- Reads, writes and events see the data as of `ctx.virtual_now`. A record exists from the time it happened: an episode from `published_at`, an album and its tracks from the start of the release day (in the billing anchor's offset), a session from `ended_at`, a download from `requested_at`, a payment from `at`, a member from `joined_at`, and so on.
- State a record gained later reads as it was before:
  - a later removal or response is undone;
  - progress and play counts come from the visible sessions;
  - a device's later check-in reads as the end of its latest visible session or completed download, or its registration (since the second follow-up review; before, its latest session).
- Scheduled fields stay visible: `completes_at`, `auto_delete_at`, timeline `from`.
- A write or event on a later record fails (`not_found`; `invalid_event` or `target_not_found` for events) and changes nothing.
- Changed records replace their stored form, including a later stored record with the same key.
- If later family records cannot coexist with a change (validation fails), the family is stored as it reads at the clock plus the change; later albums, tracks and episodes are kept.
- Every later record that a change drops or replaces, in either case above, is reported: the change's activity row holds it as stored (`later_history_removed`, by family), and the write's receipt counts it per family; both are `null` otherwise (B31–B33, [below](#review-of-2026-11-28)).
- Before the bound member's `joined_at`, every tool returns `not_found`.
- The README carries the field table.

**Dataset** (`data/evaluation/`, version 1.0.0):
- `seed.json`: sha256 `e1c7b6897b54b69e6ce5c3b1c6467dde156214499de484a860c5b8a0bd45f423`, 669,033 bytes (658,989 compact), 1,198 records as counted by `plugin.records`.
- `dataset.json` validates against `schemas/dataset.schema.json` (tested) and records the seed's bytes and sha256 under the generated source's `generation.parameters.outputs['seed.json']`. The demo loads the seed with this file as the bundle's `dataset`.
- Window 2025-01-01 to 2026-12-31, America/Los_Angeles; dataset clock 2026-11-24T19:00:00-08:00 (the fixture clock).
- Contents: Priya's 2025 on the Individual plan (154 sessions on her old phone; follows of Harbor Hours and Kettle Theory, and of Field Notes from April 12 to Oct. 4; 17 Field Notes downloads, each auto-deleted two days after she played it; 6 saved tracks and a private playlist; 74 notices; 12 invoices, one declined and paid); the fixture's 2026, verbatim except two follows; and each show's episodes on their release schedules (`dev/release-schedule.cjs`) from January 2025 to December 30, 2026, with titles and notes written per episode (`dev/catalog-text.cjs`).
- Five fixture records change for the 2025 story, and the test lists them: `family.created_at`, Priya's `joined_at`, `billing` anchor and timeline, and the start of Priya's Harbor Hours and Kettle Theory follows.
- All records are synthetic: 1,084 counted records from the fixture, 4 changed and 461 generated by `dev/build-dataset.cjs`: episodes with their written text on the release schedules, and Priya's 2025 from seeded streams (20250103 for episode lengths and choices, 20250104 for times, 20250105 for charge times). No real source existed for that catalogue, which was written for Tidepool.

**Coverage** (`node apps/tidepool/dev/coverage-report.cjs`):
- 1,556 dated records: 1,549 counted, 7 excluded (albums released 2022-2024, before the window).
- 474 distinct dates in 24 of 24 months, 465 on or before the dataset clock; the sources include 8 in-window album releases.
- Longest gap 9 days (2026-11-25 to 2026-12-03).
- Family records fall on 393 dates; their longest gap before the clock is 11 days (2025-02-07 to 2025-02-17).
- Only the catalogue is dated after the dataset clock (see Not claimed).
- 0 identical episode texts; 0 pairs at word 5-gram Jaccard ≥ 0.8.

| Command | Node 22.23.2 | Node 18.20.8 |
| --- | --- | --- |
| `npm test` (apps/tidepool) | 43 tests, 43 pass | 43 tests, 43 pass |
| `node runtime/cli.cjs verify --app apps/tidepool` | passed, 50 checks | passed, 50 checks |
| `npm run walkthrough` (apps/tidepool) | passed, 158 checks (same checks and reference replies as the v1.0.0 evidence) | passed, 158 checks (same) |
| `node apps/tidepool/examples/dataset-demo.cjs` | 97 checks; one `env.load_seed` of 666,020 bytes, with `data/evaluation/dataset.json` as the bundle's `dataset` | 97 checks |
| `dev/build-fixtures.cjs`, `dev/build-contracts.cjs`, `dev/build-dataset.cjs` in a copy | byte-identical output | byte-identical output |

The reports of that revision carry package sha256 `daf1467c53abb3065ce0b607da0e6be951fe84fd90d4830ea57ab2cd34d123e9` (`f01de08`); the Node 22 reports regenerated on 2026-12-06 carry `3a12b6e4…` ([below](#gui-revision-of-2026-12-06-the-gui-standard-348)).

New tests in `tests/business.test.cjs`:
- *a seed loaded before its latest record shows only what existed at the clock* (Leila's task data on Oct. 1, 2026, then advanced to Nov. 24 with no data change; and on Feb. 1, 2026, before an album's release);
- *at a mid-2026 clock a device that played recently reads as checked in then and keeps its downloads*;
- *a write before a seeded later record with the same key replaces it; other later records stay*;
- *a write that the later family records cannot coexist with drops them and keeps later episodes*;
- *before the account exists every tool returns not_found and family events are refused; catalog events apply*;
- *events count only visible records: playlist positions, newest-n auto-downloads and seeded later IDs*;
- *the evaluation dataset matches its dataset.json and keeps every fixture record except the five its 2025 story extends* (three before the second follow-up review);
- *at the dataset clock the fixture facts read the same for Priya and Sam*;
- *the evaluation dataset loads at any clock in its window and shows nothing dated later* (2025-03-15, 2025-12-31, the dataset clock, 2026-12-31);
- B31 *a write at an early clock that drops later family records reports each one in its receipt and activity row*;
- B32 *every kind of early-clock collision reports the later record it replaced, and a plain write reports nothing*;
- B33 *an event at an early clock that replaces a later record keeps it in the event's activity row*;
- B34 *a member removed at an early clock stays removed: their later records are dropped with the later family history and reported*;
- B35 *a seed's removed member has nothing dated after the removal, no download left and no collaborator place*;
- B36 *after a removal at the clock, writes and every event type naming the member apply or are refused, and the data stays valid*;
- B37 *every seed's history agrees with itself: devices, follows, automatic downloads and notices*;
- B38 *nothing dated at or before a clock appears only at a later one: month by month, every member sees all their records by then*;
- B39 *the family's history varies: start times, buffering, gaps between days, and when things were saved, followed and downloaded*;
- B40 *an ended follow reads as a follow between its start and end; changes to it at an earlier clock report the end they replace*;
- B41 *nothing plays or downloads on a device before it was registered (seed rule and listening.record)*;
- B42 *the evaluation dataset passes the realism checks: written titles and notes, release and charge times, playlists, one session at a time* (re-review of 2026-11-30);
- B43 *each realism rule fires on a copy that breaks it*.

B37 also checks, since the re-review of 2026-11-30, that nothing plays, downloads, notifies or waits in Up Next before its episode is out, and that no account plays two things at once.

**Added scope against the approval baseline:** the dataset and its three scripts; `later_history_removed` in every write receipt (counts) and as an optional activity-row field (the stored records), from the 2026-11-28 revision; the clock cutoff in `src/visible.cjs`, including the rule that stores the family as it reads at the clock when a write conflicts with later family records; the rule that a removed member has no records after the removal, from the follow-up review; from the second follow-up review, the history drawn from seeded routines (seven devices and 550 sessions, against the plan's six devices and about 200 sessions), `past_follows`, the registration and follow-window seed rules, check-ins read from downloads too, and Priya's Field Notes auto-download turned off; the business web page ([Web page](#web-page-added-2026-11-30)); from the re-review of 2026-11-30, the written catalog text, the release schedules and `tests/realism.cjs` ([Re-review](#re-review-of-2026-11-30)); and a larger package: 2,688,733 bytes of tracked files under `apps/tidepool/` (2,570,259 at `c453861`), up from 1,118,899 at approval. The approval review asked to cover seed history from 2026-01-01 where possible; the dataset now covers 2025 as well.

### Review of 2026-11-28

The implementation review of `da7f538` asked for two must-fixes. Packages `cf8982b` and `7fc8f06` and commit `c793863` answered them; the approved proposal file is unchanged.

- **Must fix 1: the cutoff fallback removed later records without reporting them.** `commit()` in `src/visible.cjs` now compares the stored data with the data it stores, after the merge-or-fallback decision. Every stored record that the clock view hid or showed in an earlier state, and that is no longer stored as it was, is reported. That covers the fallback and the two same-key paths: a later record replaced by the change, and a later active download or open invitation with the same key. The change's activity row holds those records as stored, by family, in `later_history_removed`; the write's receipt counts them per family; both are `null` otherwise. The receipt holds counts rather than IDs because it goes to the Agent, and the dropped records include other members' sessions and payments dated after the clock.
  - B31 is the review's repro: the full dataset at 2026-04-01 and albums added to Priya's phone. The ninth (`alb-copperleaf-1`) returns `later_history_removed: {devices: 6, sessions: 143, progress: 87, plays: 28, follows: 3, upnext: 2, downloads: 33, library: 8, playlists: 4, notifications: 14, billing.payments: 8}`, and its activity row holds those 336 records. Sessions go from 321 to 178, and Priya's history at the dataset clock is 157, which is 242 less the 85 reported sessions dated by then. The eight earlier downloads report `null`.
  - B32 covers the same-key paths (progress, a follow and Up Next replaced at the clock) and a plain write that reports `null`.
  - B33 covers an event: a `listening.record` at 2026-04-01 that finishes an episode whose progress the seed records on Apr. 2 keeps that progress row in the event's activity row.
  - All three check the report against an independent before/after diff, in which a record counts as later when it records a time after the clock.
  - The dataset demo's stage "Early write" runs the repro through Core with the task policy: a `committed` receipt with the counts above, the activity row in `env.snapshot` holding exactly those records as the seed stored them, and an identical retry returning the stored receipt marked duplicate.
  - The README describes the report and tells Task authors to start at or after the dataset clock, or stage later records as scenario events, when the Agent writes.
- **Must fix 2: PR description.** Updated to the validation stage, with the progress boxes checked and a link to this report at the submitted commit.
- **Should fix 3.** The README's dataset section states that there is no family history before 2026 and that a Task needing 2025 family records must supply them. (Superseded by the second follow-up review: the dataset now has Priya's 2025 follows, downloads, saves, a playlist and notices.)
- **Should fix 4 and 5.** The reports stay under `docs/validation/` unless maintainers prefer PR attachments. The templated episode notes are left for the human realism review.

### Follow-up review of 2026-11-28

The follow-up review of `c793863` found both items above fixed and asked for one must-fix and one should-fix. Packages `c45b614` and `e06565d` answer them; the approved proposal file, the evaluation seed (sha256 `88a0c16c…22e8`) and every fixture are unchanged.

- **Must fix 1: a member removed at an early clock came back through their later seeded records.** With the dataset loaded at 2026-04-01, `members.remove` for Sam committed with `later_history_removed: null`, and at the dataset clock `family.get` showed Sam's three later downloads and `playlists.list` showed `pl-family-car` (created 2026-04-04) with Sam as a collaborator. The review offered two fixes; this takes the first, dropping and reporting the records.
  - `validateSeed` (`src/model.cjs`) now rejects, with `invalid_seed`, a removed member who has a record dated after `removed_at`, a download still on a device at the removal, or a collaborator place on another member's playlist. The dated records are devices, sessions, progress, play counts, follows, Up Next, downloads, library saves, notices, the member's own playlists and tracks they added.
  - Writes and events cannot produce such a member: tools act only as the active caller, and events refuse an inactive member, notify and auto-download only for active followers, and let only an active owner or collaborator edit a playlist. A device check-in is not the member's record and is not checked. B36 removes Sam at the fixture clock and then applies each event type naming Sam or Sam's device; each applies or is refused, and the data stays valid.
  - A `members.remove` at a clock earlier than the member's seeded later records therefore takes the existing fallback: the family is stored as it reads at the clock, plus the change, and the later family records are dropped and reported. As for the other conflicts the fallback covers, this drops the whole later family history, not only the removed member's records.
  - B34 is the review's repro, at 2026-04-01 and at 2026-09-01. Each is checked against an independent before/after diff and against what Sam still has after the removal (nothing). At 2026-04-01 the receipt reports the same 336 records as B31 (`sessions: 143, downloads: 33, playlists: 4, ...`), and `pl-family-car` is among them. At 2026-09-01 the playlist exists: the removal ends that collaboration (`collaborations_ended: 1`), the playlist keeps Noor and Kai, and the receipt reports `{devices: 6, sessions: 44, progress: 27, plays: 15, upnext: 2, downloads: 20, library: 1, playlists: 2, notifications: 14, billing.payments: 3}`. After advancing to the dataset clock, `family.get` shows Sam removed with no downloads and `playlists.list` gives Sam no collaborator place. At the dataset clock the same removal reports `null`.
  - B35 checks the seed rule for each record family one second after the removal (`invalid_seed`); a record dated exactly at the removal is valid. A download whose auto-delete time had passed at the removal counts as gone.
  - The dataset demo's new last stage runs the repro through Core with the task policy: a `committed` receipt whose counts match the activity row in `env.snapshot`, then `env.advance_time` to the dataset clock, `family.get` and `playlists.list`.
  - Without the fix, B34 and B35 fail.
- **Should fix 2: tool descriptions.** The 17 write tools' descriptions no longer mention the loaded data or the clock; the README explains `later_history_removed`. Four descriptions that said "current virtual time" or "one simulated minute" (`family.get`, `downloads.list`, `plan.preview_change`, `downloads.add`) now say "now" and "one minute". Against `c793863`, `tools.json` changes only those 20 descriptions; no schema, error code or event changed.
- The README's file table now calls the diagnostics adapter "IDs and counts only", as the previous revision made it.

### Second follow-up review of 2026-11-28

The second follow-up review of `a9da6ce` found the previous must-fix and should-fix resolved, then checked the dataset in full and asked for two must-fixes and six smaller items. Package `2aee638` answers them; the approved proposal file is unchanged. The fixture, the second family's seed and the evaluation dataset are regenerated, so figures quoted in the two sections above were measured on the earlier data: on this data B31's ninth album (still `alb-copperleaf-1`) counts 429 sessions, 84 downloads, 4 playlists and 8 payments among 893 records, B34 at 2026-04-01 reports the same 893, and removing Kai at 2026-01-10 drops 1,109 (the review measured 336 and 450).

- **Must fix 1: the 2026 family history was formula-generated.** `dev/build-fixtures.cjs` now draws it from seeded random streams around each member's routines, and places by hand only the facts the requests use (112 stopped at 31:10 on Nov. 22, Sam 600 s into 113, the 15 played downloads, 297.6 MB free, the Oct. 31 check-in).
  - Priya: a train ride on most weekdays (Harbor Hours a day or more after release, usually over two rides), Kettle Theory by voice while cooking, Overtime Almanac at lunch, Static & Signal and the Lantern Ledger at home, Field Notes on weekend walks, kitchen music on some weekends. Sam: Overtime Almanac on early runs, Harbor Hours on weekend walks from March, Field Notes late at night from August, music in the car. Noor: music after school and at night, Loud Library within a few days. Kai: his own tablet from June 6, Bedtime Bramble most nights (sometimes an old favourite, sometimes asleep before the end), clean music at weekends.
  - 545 sessions (Priya 237, Sam 159, Noor 84, Kai 65; 198 before) on 391 distinct start minutes; no member starts more than 4 sessions at the same minute of the day, and 3 start on a whole minute. Wall time less audio time takes 39 values, the most common in 34 sessions (it was 40 s in 308 of 321). Saves, follows and manual downloads each have their own time of day; 15 of the 34 saves come within five minutes of the member playing the track.
  - Downloads, auto-deletes, released downloads and notices are derived from the history, follows and publishes as `episode.publish` writes them (`dev/download-history.cjs`); a device's last check-in follows its last session or download. The second family's seed is drawn the same way.
  - B39 checks the spread for every member in the fixture and the dataset: start times, buffering, gaps between listening days (at least six values each), and save, follow and download times.
- **Must fix 2: the dataset contradicted itself away from its clock.**
  - Sessions before their device's registration: `validateSeed` refuses a session or download before `registered_at`, and `listening.record` refuses a session that starts before it (B41). B38 checks every member at every month end from January 2025 to the clock: history, downloads, saves and notices list exactly the records dated by then.
  - Auto-downloads from shows Priya never followed: an ended follow is now a record, `past_follows` (optional). She followed Overtime Almanac and Static & Signal with auto-download on March 19 and unfollowed them on June 30 and July 18, after the last episodes she played. Tools and events read an ended follow as a follow between its start and end, and `follows.remove` stores one. `validateSeed` refuses overlapping follows of a show, and an automatic download or new-episode notice outside the member's follows of that show (B40).
  - Her phone streamed after its last check-in: nothing plays or downloads on it after Oct. 31, 20:00; from November she listens on her earbuds and the kitchen speaker. The same check over every device also found Sam's Harbor Hours 88 download (`dl-122`) completing after his phone's last check-in.
  - Notices only for November: a notice now exists for every episode published while its member followed the show (171 in the fixture, 248 in the dataset, which has notices in every month from January 2025), saying "Downloading to …" exactly when an automatic download was made. Collaborator additions to "Family car songs" notify Priya.
  - Priya's Field Notes follow had auto-download on, yet her phone got none of 96–114. Her phone has been offline since Oct. 31, so that follow's auto-download is now off; `fieldnotes-115-publish` notifies her without downloading, and still downloads for Sam (B13).
  - `tests/history-checks.cjs` (B37) checks all three seeds. On the seeds of `a9da6ce` it reports `ls-1003`, `ls-1005`, `ls-1006`, `ls-1120`, `ls-1121` and Leila's `ls-5001` before registration, `ls-1031` and the two late downloads after a check-in, `dl-101`–`dl-115` and Leila's Harbor Hours downloads outside a follow, and the missing notices and downloads; on this package, nothing.
- **Should fix:**
  - **2025.** The dataset adds Priya's 2025 follows, Field Notes downloads, saves, a playlist and notices (see Dataset above). Two fixture follows change their start date for this, so five fixture records change instead of three.
  - **After Nov. 24.** Not done; see Not claimed.
  - **`dataset.json`.** The fixture source says `method: scripted`, `tool: dev/build-fixtures.cjs`, with its stream seeds. `review.status` stays `pending`: it records a maintainer's review of the data.
  - **`later_history_removed`.** Each write's output schema describes it in product terms; only `tools.json` descriptions changed.
  - **Whole-family drop.** The README says in bold, under the clock cutoff, that the fallback drops the whole family's later history, with the Kai example above.
  - **`members.invite`.** Its description no longer mentions the run binding.
- **Closed.** The earlier open item about notices left after an early `follows.remove` is closed: such an unfollow now takes the fallback, because the later automatic downloads and notices of the show fall outside a follow, and the drop is reported (B40). A new follow at an early clock replaces the member's later ended follows of that show alone (B40).

## Web page (added 2026-11-30)

The plan was approved as MCP only, and no review of this App had asked for a GUI when the page was added (the #216 review that followed asks that it follow the GUI standard; see the section for 2026-12-06). The page was added because a Track reviewer recorded on #217 that "A GUI or website is required of every Environment in this track" ([approval note](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/217#issuecomment-7264763096)). This GUI scope is offered for the maintainer to record: Spotify, Apple Podcasts and Pocket Casts as the reference products, the ones the approved proposal names, and the approved workflows and example requests as the core workflows. `c453861` implements it:

- **Page.** `gui/index.html` and its controller `gui/src/app.js`, declared in `contribution/gui.json` (`pale.web` version 1) for the unmodified public Web Host. Its styles are one constructed stylesheet, since the Host's CSP refuses style attributes and style elements. The Host serves the page and forwards only the Agent tools the run's policy allows. It follows each reference where a listener would look:
  - the library, collaborative playlists, search and the family plan as on Spotify: a left sidebar with Your Library, playlist pages with a header block and a track table (#, title with the explicit badge, album, added by, date added, duration), the explicit filter as each member sees it, and Premium Family's members, filters, invitations and plan changes (preview, confirm, revoke);
  - podcasts as on Apple Podcasts and Pocket Casts: show pages with Follow and per-show download settings, episodes with a length or progress pill, the episode page, Up Next, downloads with storage, the 30-day check and a clean-up of played episodes, and history with Continue listening.

  Tidepool keeps its own name, mark and colours. Since the re-review of 2026-11-30 every time reads in the family's time zone (before, each record's own offset), covers were drawn on canvases (replaced by photographs on 2026-12-06, [below](#gui-revision-of-2026-12-06-the-gui-standard-348)), invitations go by name, and Up Next, search, the show page, the podcasts library, notifications and the plan pages follow signed-in captures ([Re-review](#re-review-of-2026-11-30)).
- **Writes.** Each write sends the version read for the page and a request ID. A change made elsewhere is reported, not overwritten; a retry after a lost response resends the same request and is applied once, also in the middle of a multi-write control (clean-up, download all). Removals, unfollow, clear and clean-up ask to confirm. Every Tidepool and Core error code has plain wording. Under the read-only `scenario` policy the write controls are hidden and the Host refuses write tools.
- **Launcher.** `examples/web.cjs` starts the Host with the evaluation dataset, loaded once through Infra's `env.load_seed`, for any family member's account (`--account priya|sam|noor|kai`; each member's account is a separate run).
- **Evidence.** [`tidepool/evidence/README.md`](tidepool/evidence/README.md) follows `docs/submission-evidence.md` §1: the implementation identifiers, an evidence index, and an ordered sequence of action, expected and observed result with a screenshot for each step of the example requests, the five workflows and the stale, lost-response, not-found, empty, read-only and phone-size cases. Seventeen reference screenshots sit beside the matching Tidepool screens: twelve product screens captured signed in on 2026-12-01 (Spotify search, account overview, plans and What's New; Pocket Casts search, a followed show, Up Next, New Releases and the library, with empty states), three public product pages captured signed out by script on 2026-11-30 (a Spotify playlist, an Apple Podcasts show and episode), and two help pages kept only as the source of a rule (Spotify's explicit filter, Pocket Casts' automatic downloads), with each file's URL, capture time and conditions in [`reference-provenance.txt`](tidepool/evidence/reference-provenance.txt).
- **Outcomes by layer** (at `f01de08`). GUI: 139 browser checks over 88 steps, on both Node versions. MCP: the verifier's 50 checks, the walkthrough's 158 and the dataset demo's 97. Business: 43 tests. Data realism: 0 problems.

In package `c453861` no tool, schema, business rule or data changed; `gui/`, `contribution/gui.json`, `examples/web.cjs`, `tests/browser.cjs`, the README, the manifest's `ui` and limitations, and the package scripts are the whole package change.

## Re-review of 2026-11-30

The assigned Track reviewer re-reviewed `cdf5955` (package `c453861`) on 2026-11-30: changes requested, with three must-fix items, four should-fix items, six differences from the reference products and seven data patterns. Package `f01de08` answers them; tool schemas and business rules are unchanged. The figures come from `node apps/tidepool/tests/realism.cjs` on each head's `data/evaluation/seed.json` (53 problems at `cdf5955`, 0 at `f01de08`), the browser report and the coverage report.

| Review point | What changed | Before (`cdf5955`) | After (`f01de08`) |
| --- | --- | --- | --- |
| Must fix 1: reference screenshots of the original product screens, side by side | Signed-in captures of the screens the reviewer named, paired with Tidepool's screens in the [evidence index](tidepool/evidence/README.md#reference-product). The help pages for Premium Family and Up Next were dropped; those for Spotify's explicit filter and Pocket Casts' automatic downloads are kept only as the source of a rule, because no product screen for them can be captured (below). | 7 references, 4 of them help pages | 17: 12 signed-in product screens (2026-12-01), 3 public product pages, 2 help pages kept as rule sources |
| Must fix 2: generator patterns in the catalog | Track titles and episode titles and notes written one by one (`dev/catalog-text.cjs`) | Titles: 108 of two words from 12 × 10 word lists. Notes: 347 of 347 with "This episode:" and the show summary, 8 openings | Titles: 1 to 8 words, no word in more than 3 titles but articles and prepositions. Notes: 0 and 0, 324 openings (at most 2 notes each) |
| Must fix 3: `contribution/gui.json` status and audience | `status: implemented`, `surface_id: tidepool-web`, `entrypoint {kind: local_web, location: "#example"}`, as the repository's own example GUI declares. The audience stays `["reviewer"]`: `runtime/core/contribution.cjs:50` rejects any other value ("Reference GUI is reviewer-only", reproduced with `app:verify` and `["agent", "reviewer"]`), so the top level cannot repeat the `pale.web` extension's agent and user. The maintainer is asked to record the GUI as added scope. | `declared`, `tidepool-reviewer`, `["reviewer"]` | `implemented`, `tidepool-web`, `["reviewer"]` |
| Should fix 1: invitation by name, not "Person ID" | The invite form lists people by name from `members.list`: everyone invited before (it keeps every invitation with the invitee's name) and former members. The fixture now records Priya's declined invitation to her sister Ana in January 2026. | A "Person ID" field, placeholder `person-…` | A list of names; the browser test finds no record ID on any page |
| Should fix 2: release and charge times; the 60-second download | Per-show release schedules (`dev/release-schedule.cjs`) and charge times drawn per month. The one-minute download is the approved proposal's W3 rule ("a virtual completion time one simulated minute after acceptance", line 32), so it stays. | 347 of 347 releases at 05:00:00; 23 of 24 charges at 02:10:00 | 0 releases on the hour; 24 distinct charge times on the billing day |
| Should fix 3: Priya on two devices at once | The kitchen speaker plays under Priya's account, so neither session could move to another member; overlapping sessions are no longer drawn, and B37 and the realism check refuse them. | 2 (`ls-1204`/`ls-1205`, `ls-1323`/`ls-1324`) | 0 |
| Should fix 4: no family records in 2026-12; only one member in 2025 | Unchanged, for the reasons in Not claimed. The maintainer is asked to confirm both. The longest stretch before the clock without a family record is now 11 days (2025-02-07 to 2025-02-17). | 0 family records in 2026-12; 9-day longest gap | 0; 11-day longest gap |
| GUI point 1: product screens, not help pages | As Must fix 1 | 3 product screens | 15 product screens |
| GUI point 2: page types without a reference | Up Next, search, notifications, the family plan and the podcasts library now have signed-in references, and Tidepool's screens follow them (below). History has no capture; downloads cannot have one. | 6 page types without a reference | Up Next, search, notifications (Spotify What's New, Pocket Casts New Releases), plan and family (Spotify account overview and plans), library: referenced |
| GUI point 3: first screen only, no phone width, no empty, rejection or confirmation states | Empty states are now captured (Up Next, the podcasts library, What's New). The captures are still viewport-sized, and there is no phone-width reference or captured rejection or confirmation state. | No state captures | 3 empty-state captures |
| GUI point 4: inviting requires an internal ID | As Should fix 1 | "Person ID" | By name |
| GUI point 5: no player bar, no cover art | Covers were drawn on a canvas from each record's ID (album, show, playlist, artist and saved-tracks art with the title in a system font; no image files, SVG or data URLs). Replaced on 2026-12-06 by Commons photographs ([below](#gui-revision-of-2026-12-06-the-gui-standard-348)). There is still no player bar, because Tidepool plays no audio; the reviewer accepted this as an intended difference. | CSS colour blocks with initials | Drawn covers (now photographs; the browser test checks them) |
| GUI point 6: episode summaries show the template | As Must fix 2 | "show summary + This episode: title" | Each episode's own notes |
| Data point 1: track titles | As Must fix 2 | 12 first words, 10 last words | 101 distinct first words |
| Data point 2: episode descriptions and guests | Written per episode; the guest pool grows and recurring guests appear in different roles | 44 guests; one guest-and-role pair 13 times; one sentence frame in every note of each show | 105 guests; no pair more than twice; no frame in more than 15% of a show's notes |
| Data point 3: release times | Each show's day and usual hour with varying minutes and seconds, skipped weeks, early and late releases and odd-hour uploads; the anchored episodes keep their days | Gaps strictly 7, 14, 28 or 30 days (Field Notes {7: 98}) | Field Notes {6: 5, 7: 82, 8: 5, 14: 3}; Harbor Hours {13: 5, 14: 39, 15: 3, 28: 1, 29: 1} |
| Data point 4: charge times | On the billing day at a time drawn per month; amounts are the plan fees | 2 distinct times in 24 | 24 in 24 |
| Data point 5: download duration | Kept: the approved W3 rule (proposal line 32); the README says so | 60 s | 60 s |
| Data point 6: file size linear in duration | Kept: constant-bitrate files, 16,000 bytes a second for episodes (128 kbps) and 20,000 for tracks (160 kbps). The proposal does not set them, and the storage facts of example request 3 rest on them (297.6 MB free on Priya's phone, 635.1 MB of played episodes, a 254.2 MB queue); the README says so. | Fixed bitrates | Fixed bitrates |
| Data point 7: playlists added in one sitting | Additions spread over days and weeks, each at an hour its author listens | 4 of 6 playlists filled on one day | 0 of 6; 2 to 4 days each |

**The page in the family's time zone, with no record IDs.** Every time is shown in the family's home time zone with PST or PDT, whatever the record's offset or the browser's zone (the browser test runs in `Asia/Kolkata` and sends one kitchen-speaker session with its times in UTC; History shows it as "7:43 PM – 8:25 PM PST"). No read names a zone, so the page takes it from the offset of `family.get`'s billing period. Raw times in notice and refusal texts are rewritten. On all 88 steps the browser test scans the page text, inputs, list options, placeholders, labels and tooltips: 0 record IDs, 0 UTC or raw ISO times, 0 times without the zone.

**Screens matched to the references** (pairs in the [evidence index](tidepool/evidence/README.md#reference-product)):
- Up Next follows Pocket Casts: "N episodes · total time remaining · Clear all" above rows with the show's art, title over show, date and length, a ⋯ menu, Download in Play's place and a drag handle (drag, or arrow keys), and its empty card.
- Search follows Spotify: filter chips in Spotify's order, a top result, results grouped by type, and shows then episodes under Podcasts & Shows.
- The show page carries Pocket Casts' queued marker on each queued episode.
- The podcasts library is a cover grid with an empty state, as in Pocket Casts.
- Notifications put Spotify's What's New filter chips over a Pocket Casts-style New releases list.
- The family plan opens with Spotify's "Your plan" panel beside Change plan, and Change plan shows plan cards like Spotify's.

**Not capturable.** Spotify's Family management page (members, invitations and each member's explicit filter) needs a Family plan, and the capturing account is on Spotify Free. No downloads page exists in Spotify's or Pocket Casts' web player. Those workflows keep the two help pages as the source of their rules.

**Asked of the maintainer.** Record the business web page as added scope (the plan said "MCP only" and GUI out of scope), and confirm the two Family-history gaps the reviewer noted: no family records in 2026-12, and only Priya's in 2025.

## GUI revision of 2026-12-06 (the GUI standard, #348)

The #216 review that followed asked for the GUI to follow `docs/gui-standard.md`: look and read like the original platform, with pictures wherever the original has them, and every control working. Package `42c178f` (git tree `49d4788526abd29cb6b1c5bee84b828bb999b3b1`, package SHA-256 `58cc87131a917173b723232f34a1a3507b7138c1a674fa5bca5f3f565ed1e571`) changes the following and nothing else (the picture revision was first packaged at `c75cdd3`, with SHA-256 `3a12b6e4…`; `44311c4` is the delta revision below); no tool, schema, business rule or record changed. An earlier package commit of this revision, `f2891d0`, held the first version of the same change; a second look at the pictures replaced five of them and added the thumbnails in track tables and History.

- **Pictures.** The drawn covers are replaced by 33 real photographs from Wikimedia Commons (`apps/tidepool/gui/public/img/`): one for each of the 15 albums, 10 artists and 8 shows (25 CC BY-SA, 2 CC BY, 3 CC0, 3 public domain). Tidepool's catalog was written for Tidepool, so each picture shows a kind of subject that a title or name suggests (a harbour at dusk, a piano's strings, a kettle), never the item; an artist's picture is an instrument, an animal or a place, never a person. A song shows its album's picture, an episode its show's, and a playlist a mosaic of its tracks' album pictures; members stay as initials. `credits.json` and the new Picture credits page (`#/credits`, in the sidebar) give each file's Commons page, author and licence; each picture has a reviewed description that is its alt text (`dev/pictures/descriptions.json`); `LICENSE` and `contribution/assets.catalog.json` carry the carve-out and the entry; `capabilities.resources` stays `false`. The raw downloads stay outside the repository.
- **Screening.** An OpenCV face detector and a look at every picture on contact sheets with 400 px tiles rejected 40 Commons files (`dev/pictures/rejected.json`, each with its reason): people, readable maker, pub, bus and route names, scans and maps, a satellite image and off-topic subjects. The detector still flags one kept picture (a stopwatch dial), which is not a face on inspection. The five pictures with legible lettering, a person or a dated Commons title that the first pass kept were replaced after a second look at each at 480 px. Screening by eye can still miss small figures and lettering: a few specks on the sandy shore of the Harbor Hours picture are people too far off to identify. No Commons picture or file is used twice (`dev/check-pictures.cjs`).
- **Pages.** The pages keep their layout, which already follows Spotify (library, playlists, search, family plan) and Apple Podcasts and Pocket Casts (follows, progress, Up Next, downloads, cleanup). Added: Continue listening cards on Home carry their show's picture, track tables show each song's album thumbnail as Spotify's playlist page does, History rows show the show's or album's picture as Pocket Casts' history does, artist pictures are round as on Spotify, and Picture credits is in the sidebar. The `gui-layout-compare` evidence is described in [Layout comparison](#layout-comparison-2026-12-06-gui-standard-part-3) below.
- **Host.** The page needs the Host to serve an App's own files (`gui/public/`). The four Host commits that do this, `97fd653`, `a7d11f2`, `8016202` and `3254bd8` (`runtime/web/server.cjs` and `host.test.cjs`), are cherry-picked from the sibling Apps' branches, where they are already used; `runtime/web/` is identical to theirs, and `contribution/gui.json` gains `root` and `public`.
- **Part 4, every control works.** `tests/browser.cjs` now visits 23 pages by direct link, reloads each, and goes Back and Forward between them, with the same page text each time and every picture loaded, and opens Picture credits from the sidebar; it still scans the console. Its hosts use ports 8870 and up.

**Rerun at `c75cdd3`, Node 22.23.5:** the 43 business tests and the example (`cd apps/tidepool && npm test && npm run example`), `dev/check-pictures.cjs`, the public App verifier (50 checks), the walkthrough (158), the dataset demo (97), the repository suite (22/22 stages), the CI job reproduction and the browser test (189 checks over 90 steps in 18 sequences, Chromium 159.0.8154.6, Playwright 1.65.2). Their reports replace the Node 22 files in `tidepool/`. The CI job reproduction (`node runtime/ci/verify-submissions.cjs . .artifacts/submissions a4bce023…`) selected the whole suite (`full: true`, eight Apps) instead of `tidepool` only, because `runtime/` changed with the Host commits; all eight passed, and its output is not stored.

**Not rerun:** Node 18 (not installed here; its reports stay at `f01de08`), the independent base validator, the merge with upstream `main` at that time, and the generator byte-identity runs of `build-fixtures` and `build-dataset` (their inputs did not change; `build-contracts` was run in a copy and left `app.json`, `gui.json`, `assets.catalog.json` and `tools.json` as committed). `index.json` lists the same. The dataset demo's load request grew from 666,020 to 667,453 bytes because the asset catalog now declares the pictures; every check is unchanged. Human review stays pending.

**Delta revision of 2026-12-06 (after a delta audit).** The audit found a readable vertical caption ("U.S. Department of the Interior, National Park Service, Edison National Historic Site") down the edge of the Halcyon artist picture. `r/art-halcyon.jpg` is replaced by a clean photograph of overhead railway wires (Commons "Overhead wires, East Coast Main Line", CC BY-SA 2.0; the old CC0 file and the first replacement, a street scene with workers and lettering, are in `dev/pictures/rejected.json` with six more rejected candidates). The licence counts above are the new ones. All 33 pictures were looked at again at 480 px; no other readable lettering was found beyond unreadable marks (a latch on the grey cabinet, a stove plate, book spines) and a stopwatch dial. The face detector flags only that dial. On the Picture credits page, a picture whose Commons licence has no licence page (three public-domain files: `a/alb-kestrel-1.jpg`, `r/art-gutterglow.jpg`, `r/art-juno.jpg`) now states its licence and says that the Commons file page linked on the row gives it; every row ends "Source: Wikimedia Commons". A playlist cover with 2 or 3 distinct albums now shows a mosaic of those distinct pictures (two halves, or a pair above a wide tile) instead of a single album picture; a playlist with one album still shows that one picture, and no picture is repeated within a cover. Only `dev/check-pictures.cjs` was rerun for this delta, plus a look at the pages that show the changed picture and text. The browser suite, the package hash and the reports were refreshed after the layout evidence was added: see the final rerun below.

### Layout comparison (2026-12-06, GUI standard part 3)

`apps/tidepool/evidence/layout/` ([README](../../apps/tidepool/evidence/layout/README.md), [report](../../apps/tidepool/evidence/layout/report/index.html)) holds the `gui-layout-compare` run, whose method is the GUI standard's part 3 (`docs/gui-standard.md` of PR #348; that file is not on this branch, so it is cited by its PR): 13 pairs of a Tidepool page and the original page that the contributor saved as MHTML from live Spotify, Apple Podcasts and Pocket Casts sessions on 2026-12-06 (the saved pages stay outside the repository), measured at 1360 x 900 on the evaluation dataset at its default clock, in Priya's account. A 14th pair, `plans`, is N/A (below).
- **Result: below the pass mark, incomplete.** 12 pairs are scored, average **0.47** against 0.50; `podcasts` is unscored (the skill reads a card grid only for blocks 150 to 520 px wide, and the saved Pocket Casts page shows its four followed shows as 116 px tiles; no list or column is on the page). Five pairs reach 0.50 or more (album 0.64, artist 0.63, track 0.58, new-releases 0.53, playlist 0.53); the others are 0.49 (upnext), 0.47 (home, search-all), 0.39 (show), 0.37 (search-shows), 0.29 (episode) and 0.28 (plan). The README gives each pair's reason, chiefly that the skill reads Tidepool's sidebar and main area as two columns where it reads none on the original, which costs every pair about a fifth of its similarity.
- **New captures.** `playlist` was re-paired with `playlist-new.mhtml` (Spotify's "Today's Top Hits", a populated public playlist; the old capture was the account's own empty playlist, so the pair now compares two populated pages: 0.25 to 0.53) and `podcasts` with `podcasts-new.mhtml` (Pocket Casts, four followed shows). Only those two pairs were measured again; the other pairs keep their measured facts.
- **plans: N/A, not scorable.** The saved Spotify Premium page (`plans-a.mhtml` and `plans-b.mhtml`, two saves of one page) is about 15,300 px tall; its plan cards sit about 13,000 px down, outside the first 2,400 px the skill measures, and the top of the page is a marketing hero. The earlier 0.14 is withdrawn, and so is the earlier note that the page was a different Spotify page (the hero's headline cycles through "music", "artists", "fans" and other words). Average and count were recomputed without it.
- **App changes made for it:** a Popular list of up to five songs on the artist page (0.28 to 0.63). The search pair for Podcasts & Shows uses the query "a", which matches four of Tidepool's shows; the capture list allows any search that gives the state, and "harbor" matches one (0.10 to 0.37). No page was changed for the new captures or for the pairs still below 0.50: their causes are the shared two-column frame or the original's own structure, and none shows a missing element that a real improvement would add.
- **Privacy:** the stored reference pictures blur third-party artwork and cover with opaque boxes the account's personal areas (the Your Library sidebar and its entries, the account buttons, the Home shelves made for the account, follow and save state, the plan and billing groups of the account overview, Pocket Casts' followed shows, queue, new episodes and player bar). All 13 stored reference pictures were viewed at full size after the final regeneration, one by one, and the whole branch diff (JSON facts included) was searched for the account holder's name, e-mail addresses and local home paths; none remain. The earlier README claim that every picture had been looked at at full size referred to the earlier regeneration; the README now says which pass the check followed.
- **Not done:** no phone references were saved, so no phone pairs; the Tidepool pages on the N/A list in the layout README have no original page and are not measured.

### Final rerun at `42c178f` (2026-12-06, Node 22.23.5)

**History was rewritten.** After the layout reference pictures of the earlier pass were found to leave the account's own areas in view (the pictures blurred artwork and the account holder's name, but showed the Your Library sidebar, the Pocket Casts queue and player bar and the account overview's plan card), the references were redone (below) and the commits above `origin/environment/tidepool-audio` were squashed into two, with the same file tree as before the squash, so that the earlier reference pictures are no longer in what would be pushed. They are reachable only from a local backup tag (`backup/tidepool-before-privacy-squash`, never pushed). The squash changed every commit hash after `9a79181`; `d2204ff` and the other hashes in the earlier paragraphs of this report name the earlier commits and are no longer in the history (their package contents are in `42c178f`'s tree). The four Host commits named in this report (`97fd653`, `a7d11f2`, `8016202`, `3254bd8`) are likewise folded into `42c178f`; their hashes name the sibling Apps' originals, from which they were cherry-picked.

On the clean commit `42c178f` (the package commit; git tree of `apps/tidepool` `49d4788526abd29cb6b1c5bee84b828bb999b3b1`, package SHA-256 `58cc87131a917173b723232f34a1a3507b7138c1a674fa5bca5f3f565ed1e571`), once each, on the final tree: the 43 business tests and the example (`cd apps/tidepool && npm test && npm run example`), `dev/check-pictures.cjs` (33 photographs), `tests/realism.cjs` (0 problems), the public App verifier (`npm run app:verify`, 50 checks), the walkthrough (158), the dataset demo (97), the repository suite (`npm test`, 22/22 stages) and the browser test (`tests/browser.cjs`: 189 checks over 90 steps in 18 sequences, Chromium 159.0.8154.6, Playwright 1.65.2). An earlier run of the browser test, on the same code without the favicon record below, also passed 189 checks; it was a trial, and its reports were not kept. The reports in `tidepool/` and the screenshots in `tidepool/evidence/` are those of this run. The only package changes since `d2204ff` are the layout evidence (`apps/tidepool/evidence/layout/`: the references redone, the pair `plans` removed, `playlist` and `podcasts` re-measured) and the browser test (it records the favicon 404 as an expected request); no page code changed, so the layout measurement of the pairs that kept their captures is that of the same page code.

- **Favicon.** The App ships no favicon, so a browser's request for `/favicon.ico` is answered 404. Playwright's page events do not see that request, so `tests/browser.cjs` probes it once and records it under `expected_requests` in `tidepool/evidence/report.json` (path only). The three expected console errors (two `ERR_CONNECTION_RESET`, one 403 of a refused write) stay as before.
- **Local paths.** `runtime/tests/run.cjs` now records each stage's command with paths relative to the repository root, so `reference-suite.node22.json` holds no absolute path (it held the local checkout's, for four stages, in the earlier pass). The Node 22 reports of this run were searched for the local home directory and for the account holder's name; there are none.

**Not rerun:** Node 18 (not installed here; its reports stay at `f01de08`), the CI job reproduction (`runtime/ci/verify-submissions.cjs`; last run at `d2204ff`), the independent base validator and the merge with upstream `main` at that time (both at `f01de08`), the dataset coverage report (`dev/coverage-report.cjs`; `coverage.json` is the earlier one, the dataset did not change), the generator byte-identity runs of `build-fixtures` and `build-dataset`, the browser test in installed Google Chrome (it runs in the Playwright Chromium; only the layout measurement used installed Chrome 158), and any phone-size layout comparison. Human review stays pending.

## Revision of 2026-12-08 (the #216 re-review)

The re-review of 2026-12-08 (commit `ed807fa`) found seven points fixed and three partly fixed. Two were must-fix: the layout run was below the pass mark and incomplete, and two pages showed environment wording. This revision changes the package to `03d94b9` (git tree of `apps/tidepool` `01aa56674a5369cc6f6a1de3924e0db2f5ba4a70`, package SHA-256 `0490c55d26def62f02e817c666928fed7abf924334172fc408b3b262c05154e0`). No tool, schema or business rule changed.

| Point | What changed |
| --- | --- |
| Must 2: environment wording | The Saltline Arcade bio reads "a harbour town" (it said "a fictional port town") in `data/evaluation/seed.json`, `fixtures/minimal.json`, `examples/task-data/seed.json` and `dev/build-fixtures.cjs`; the seed's recorded size and sha256 in `data/evaluation/dataset.json` follow. The Picture credits page no longer says the catalog is "invented". |
| Must 1: plans | The N/A is withdrawn. The `plan` reference is Spotify's public Premium Family page (signed out), measured from `plan-family.mhtml`: 0.48 (was 0.28 against the account overview). |
| Must 1: show page | Episode rows carry the show's picture on the right with the menu under it; the settings form moved below the episode list; a "More shows you follow" shelf was added; the header is washed with the show's picture, as Apple's is. 0.41. |
| Must 1: episode page | The notes follow the header, in a 653 px column; the Chapters list is a collapsible section, closed by default. 0.45 (was 0.29); most of the move is the chapter rows leaving the measured window, as the README says. |
| Must 1: search, Up Next | Search's Songs list uses Spotify-style result rows (64 px picture, title over artist and album, a Song badge with the length, 80 px); Up Next's rows are two lines (73 px). 0.56 and 0.51. |
| Must 1: podcasts | Pocket Casts' followed-podcasts grid has no view the skill can read (116 px tiles; a list view scores 0.04). The pair is measured against Apple Podcasts' Library, Shows (signed in; the shows and the account covered): 0.52. The skill flags it as more alike Spotify Home. |
| Should 1 | The page title is "Tidepool Audio". |
| Should 2 | The README states that the one-minute download is a business rule, so every download in the data (117 of 117) takes 60 seconds. |

**Layout result: passes.** Average **0.51** (0.5146 unrounded) over 13 scored pairs against 0.50, status `pass`, complete. Pairs at 0.50 or more: album 0.64, artist 0.63, track 0.58, search-all 0.56, new-releases 0.53, playlist 0.53, podcasts 0.52, upnext 0.51. Below: plan 0.48, home 0.47, episode 0.45, show 0.41, search-shows 0.37. The shared two-column frame, which the skill reads as two columns where the Spotify pairs show none and the Apple and Pocket Casts pairs show a left rail, was not flattened to raise a score; see [`evidence/layout/README.md`](../../apps/tidepool/evidence/layout/README.md), which listed the 11 pairs then flagged "more alike another page" (historical; it now explains the 13 flags of the run of 2026-12-14).

**Run, on the delta (Node 22.23.5):** `node --test apps/tidepool/tests/business.test.cjs` 43 of 43; `app:verify` 50 checks passed ([node22](tidepool/public-runtime.node22.json)); `examples/mcp-walkthrough.cjs` 158 checks ([node22](tidepool/mcp-walkthrough.node22.json)); `examples/dataset-demo.cjs` 97 checks ([node22](tidepool/dataset-demo.node22.json)); `dev/coverage-report.cjs --json` ([coverage](tidepool/coverage.json)); `tests/browser.cjs` once on the committed package, 189 checks, 90 steps in 18 sequences, tree clean ([report and pictures](tidepool/evidence/)); a full layout re-measure on the final code (its host restarted after a first re-measure had read a stale copy of the app).

**Not rerun:** Node 18 (not installed; its reports keep `f01de08`), the repository suite (22 stages), the CI job reproduction, the independent base validator, `tests/realism.cjs` (no generated record changed) and the merge with upstream `main` at that time. Upstream `main` had since moved three commits, all proposal-automation changes (`.github/`, `scripts/`, `docs/review/proposal-lifecycle.md`); the package was not merged with them.

## Revision of 2026-12-14 (the #216 re-review of 2026-12-09 and the answer of 2026-12-12)

> **Historical figures (package `1c18ba7`):** this section describes the revision of 2026-12-14. Its counts are that package's: 3,698 tracks, 8,042 records by kind (3,533 mixed), 7,211 records in `dataset.json`, a 1,914,851-byte load request, 293 portraits and 301 pictures, 359 albums with a picture, 51 business tests, 254 browser checks over 97 steps and the layout average 0.5002. The [revision of 2026-12-15](#revision-of-2026-12-15-the-audit-of-the-2026-12-14-revision) changes them and corrects three of its statements: the layout run's `playlist` entry did not reproduce, the "Qualitative pairs" row named `plans` among the pairs with different data, and the last line of "Runs on the committed package" said every report carries the package hash (`coverage.json` carries the seed's).

The re-review of 2026-12-09 (commit `b01f37d`) found five points fixed and one partly fixed. It left two must-fix items: Tidepool's plans page was in neither the scored pairs nor the N/A table, and the dataset was entirely synthetic. On 2026-12-09 the contributor asked how to source real data; the reviewer answered on 2026-12-12. This revision changes the package to `1c18ba7` (git tree of `apps/tidepool` `5f3c72dfbef611ba7474ab7672ab2d6909933bd3`, package SHA-256 `8cf85dfeed4fa34aca9a6ea275da1cd01d1907c647a08e417b15ee8ede156346`). Its contract changes are all additive: an optional `album_type` on albums; an episode `number` that may be null; an optional `artist_credit` on albums and tracks, which the catalogue, library and playlist views carry; `offset` with `total` on `catalog.search`, `shows.get_episodes`, `history.list` and `notifications.list`; and `context_id` on each `history.list` session. No tool, business rule or error code changed. Before it was pushed, the revision went through an independent audit; its findings (MusicBrainz's joint artist credits, the artist bios, pictures that broke the screen, lists that stopped early, stale figures, the layout labels) are fixed in this package.

### The 2026-12-09 points

| Point | What changed |
| --- | --- |
| **Must 1: `#/plan` not measured** | The `plans` pair is measured: Tidepool's `#/plan` against Spotify's Premium page, `https://www.spotify.com/us/premium/#plans`, from the contributor's own capture (`plans-a.mhtml`, saved from the browser on 2026-12-06). No headless capture of Spotify was made: Spotify's User Guidelines forbid crawling or scraping its services by automated means (its `robots.txt` does not disallow the page). `capture/measure.py` removes the page's sections above the plan chooser (`#plans`) before measuring, so the plan cards sit in the window the skill measures; the edit is recorded in `reference.cleaning.json`. The saved page is signed in, so its profile button is covered in the picture. Tidepool's plan cards now fill the row, three across, as Spotify's do. Score: 0.37. |
| Should 1: `measure.py` addresses | `podcasts` is `https://podcasts.apple.com/us/library/shows` and `plan` is `https://www.spotify.com/us/family/`, the pages used. The stale N/A comment about `plans` is gone. |
| Should 2: merge `main` | Not merged, by the contributor's choice. `git merge-tree` shows the branch merges cleanly with `main` at `ee1be4b`; on a scratch merged copy the tests pass (below). |
| **Must 2: entirely synthetic** | The music catalogue is now real: 937 artists, 1,057 releases and 3,698 tracks from MusicBrainz (CC0), with artist facts from Wikidata (CC0). MusicBrainz's special-purpose artists ([unknown], [anonymous], Various Artists, ...) and their releases are left out. Each release keeps MusicBrainz's artist credit as it reads ("Marlon Williams feat. Lorde"), and its artist is the first one credited. Each artist's bio is Wikidata's English description, checked against the opening of the English Wikipedia article: the article must be about a musician and every part of the description about music, and an origin the article does not confirm is left out; otherwise the bio says only what MusicBrainz states. A group never takes a human's Wikidata item (the band T. Rex is linked there to an actor), and an evident stray word is left out. Four of the eight shows are real: 652 episodes of NASA's *Houston We Have a Podcast*, *NASA's Curious Universe* and *Small Steps, Giant Leaps* (public domain), and *Hacker Public Radio* (CC BY-SA 4.0). The README names the 23 feed episodes of the window that are not in the seed, and why. Real records play the proposal's parts under its IDs, so `examples/scenario.json` is unchanged; the README has a "Parts played by real records" table. The family's records, Tidepool's own three plans and the other four shows (no public-domain or CC BY / CC BY-SA feed plays their parts) stay synthetic, each kind with its reason. |

### The 2026-12-12 answer, point by point

| Point | What was done |
| --- | --- |
| 1. Sources; dated records by month from 2025-01 to 2026-12 | MusicBrainz for artists, releases and tracks, and publishers' feeds for shows and episode facts. Only public-domain or CC BY / CC BY-SA feeds were used, since the other feeds checked carry no reuse licence. Releases and episodes cover every month from 2025-01 to 2026-12. Episode notes, chapters and the family's records stay synthetic, labelled by kind. Real episodes carried a facts-only notes line and no chapters, a stated departure from the proposal's "chapters and short notes" (README, Departures); since the re-review of 2026-12-17 they carry the feed's own notes under its licence, still with no chapters ([below](#re-review-of-2026-12-17-package-b29e5d4)). |
| 2. Names | Real artist and host names are kept, as public credits. The family's names stay synthetic and private. |
| 3. Raw data | Raw answers stay on the contributor's machine. `data/real/` holds the parsed records, each with its source ID, link and licence. `contribution/dataset.json` lists each source once, with its licence, terms URL and collection time. |
| 4. Plans and prices | Tidepool's own plans stay (the reviewer allowed either): no source gives the 2025–26 price history behind the invoices. |
| Real share by kind and month; reasons | `dev/coverage-report.cjs` gives the real share for all records by kind, and for dated records by kind and month. All records: 8,042, of which 78.9% are real or mixed and 35.0% real only. Dated records: 3,031, of which 50.7% are real and 55.5% real or mixed. Real records alone led in each of the 24 months by at least 1.10× (the closest was 2025-01, 33 against 30); that held until the re-review of 2026-12-17, when only artists with a licensed photograph were kept, and real records alone outnumbered synthetic ones in 8 of the 24 months ([below](#re-review-of-2026-12-17-package-b29e5d4)). **Since 2027-01-01** records with a field that Tidepool computed count as mixed: wholly real records alone outnumber synthetic ones in 0 of 24 months, real and mixed together in 10 ([below](#one-stricter-count-of-real-records)). Each synthetic kind has its reason, and each mixed kind names its field: a track's explicit flag where MusicBrainz gives none, and a NASA episode's size (the feeds list each file with a length of 0, so Tidepool computes 16,000 bytes a second of the duration). An episode item with no explicit flag takes its channel's `itunes:explicit`, as the podcast feed rules apply it, and stays real. Real records outnumbered synthetic ones by adding more of them, not by cutting synthetic ones: a monthly top-up of 893 MusicBrainz releases (since 2026-12-17 only its 244 groups by artists with a licensed photograph are kept). `evidence/data/record-kinds.md` is the env-real-data skill's table. |

### The 2026-12-08 points still standing

- Downloads take one minute as a stated business rule (111 of 111 in the evaluation data; tested).
- A track's size is Tidepool's 160 kbps file, and so is a derived field. An episode's size is its feed's enclosure where one is given (Hacker Public Radio), otherwise 16,000 B/s, and those episodes are labelled mixed, field `size`.

### GUI rules applied across the PRs

| Rule | What changed |
| --- | --- |
| A Picture credits link visible at every width | Every page ends with a footer naming the picture and catalogue sources, with a "Picture credits" link (`.tp-foot` in `gui/src/app.js`). The sidebar link stays. The browser test scrolls to the foot of Home, an album and Up Next at 1360, 800 and 390 px, finds the link in view and opens the credits page with it. |
| No "invented" or "stand-in" wording | The credits page says what the pictures are: portraits of the artists, an album showing its artist's portrait, a photograph for each show, never a logo or cover art. The browser test checks the page for "stands in for" and "invented". |
| A page title per tab | The tab names the page: an item page by its title ("Women in Music, Pt. III – Tidepool Audio", "HPR4615: Clicking through an audit – Tidepool Audio"), any other page by its section. The browser test checks each of the 27 routes it visits. |
| Lists page to the end | Search results, a show's episodes (Hacker Public Radio lists 495), the listening history and the notifications end with "Show more", which reads the next page with the tool's `offset` until `total` is reached. A business test pages each tool to its last item with no gap or repeat; the browser test clicks each list to its end and checks its last row against MCP (search 105 of 105, show 495 of 495, history 393 of 393, notifications 165 of 165). |
| A lock refusal does not break the page | Core's file lock gives up after 2.5 s while another client holds it (`runtime/core/mcp.cjs`). The Host then answers 400 "App is locked" (Core's -32001), 400 "MCP request timed out", 400 "Tool discovery failed" to `/api/tools`, or 403 "Business operation not permitted" for a discovered tool (`runtime/web/server.cjs`). Reads and tool discovery are retried with exponential backoff and jitter (0.4, 0.9, 1.8 and 3.5 s, plus up to 0.25 s each, about 7 s in all); a write is resent at most four times with the same request ID. A 403 "Invalid request token" and a 403 for an undiscovered tool are never retried. When the budget runs out, the page shows a calm "Tidepool is busy" view with Try again, never the Host's text. The page runs no background freshness check (it has no timers). The browser test plants four 403s then success (nothing shown), a 400/403 mix on `/api/tools` and `/api/call` (no raw text), an exhausted budget (the busy view, then Try again) and Core's lock held 3.2 s during a navigation (no banner). A load test (the Host with one page open and two Agent MCP clients making back-to-back reads of `history.list`, `catalog.search`, `family.get` and `notifications.list`, 120 s per run) gave, with the page idle (2 runs): 0 refusals in its 92 requests and nothing on screen; with the page navigating every 3 s (2 runs, 80 navigations, 531 requests): 1 refusal (a 403), retried, and nothing on screen (checked every 0.5 s). The clients themselves met 12 lock refusals in 2,327 reads. A first pass, before "MCP request timed out" was retried, had seen 3 refusals to the page, one of them not retried. `runtime/` is unchanged. |
| Scores from the screen they are presented for | Both sides of every pair are measured at 1360 x 900. No phone score is claimed. |
| Qualitative pairs by one stated rule | The layout README states the rule and applies it to all 14 pairs. `plan` and `home` show different data on their two sides (`plans` shows plan cards with prices on both; corrected on 2026-12-15), but in each the lowest rows come at least partly from the frame or a layout choice, so no pair is labelled qualitative; all 14 stay in the average. |

### Pictures

- **Artists:** an artist shows a free portrait of the artist from Wikimedia Commons, its Wikidata image: 293 of the 937 artists have one. An album shows its artist's portrait (359 of the 1,057), since album covers are not free to reuse. An artist without a portrait, and its albums, show initials.
- **NASA's three shows:** NASA photographs (public domain) with no NASA insignia or logo.
- **Hacker Public Radio:** a CC0 photograph of a microphone. Its own artwork is its logo, and HPR names no licence for it.
- **Screening** (`dev/pictures/screen.cjs`):
  - **Refused by its Commons record:** a portrait whose description, credit, author or any category says PR, press, management, agency, label, promo or publicity, unidentified, or unknown author. Also refused: one the subject uploaded or a self-portrait, one where someone else is the main figure, a brand or mascot, a title or description naming a private person, a band shown by one member, video frames and screenshots, montages and drawings, and files with a Commons personality-rights restriction.
  - **VRT permissions:** a permission naming a PR firm, agency, management or label is refused; one naming the photographer is kept.
  - **Only concert, event and candid photographs** by independent photographers with a clear free licence are kept, each reviewed as one. Posed and studio portraits, promotional shoots and studio series, band-supplied or commissioned shots, selfie-like self-portraits, VRT-permission studio portraits and pictures whose authorship is unclear are refused.
  - **Live maintenance check:** each network run re-reads every candidate's Commons categories and refuses a file in a deletion-request or similar maintenance category (it found Vaundy and R3HAB in deletion requests and Jesse Welles in "License review needed"); the date of the last live check is recorded and checked.
  - **Publicity words in several languages** ("Divulgação", "divulgación", "Pressefoto", "presse", "stampa", "shot for", "Foto:" or "photo by" a company), and AI-generated files, are refused.
  - **Self-published studio portraits:** a posed studio or plain-backdrop portrait whose only source is an "own work" upload by the account that is also its author, with no separate photographer named, is refused; it cannot be told from a publicity shot.
  - **Doubtful matches:** an artist whose Wikidata description has no word about music, whose English Wikipedia article is not about a musician, or whose item is a human while MusicBrainz says group gets no portrait (the band T. Rex is linked there to an actor).
  - **Text and logos:** a third party's banner, sign, sponsor, venue or festival text, or an instrument maker's logo, is cropped out where the subject stays framed, else the file is refused; the act's own name or logo on stage is kept.
  - **Subject confirmed:** each subject is confirmed by its Commons title, a category or the description.
- **Enforced:** `dev/pictures/screened.json` keeps each shipped portrait's Commons record. `node dev/check-pictures.cjs` re-runs every screen from it and fails on a violation, a missing confirmation, an unnamed author or a mismatch with `credits.json` (a copy with one author set to "Unknown author" exits non-zero).
- **Review:** every shipped file was looked at on contact sheets. `dev/pictures/rejected.json` gives each refused file its reason.
- **Totals:** 301 pictures, 5.1 MB, each credited in `gui/public/img/credits.json`.

### Numbering and labels

- **Numbering:** real episodes keep the number, title, date, duration and explicit flag their feed publishes (HPR4545 shows as HPR4545). Role IDs (`ep-staticsignal-071`) stay opaque and are never shown as a number.
- **Nine NASA items have no number:** for those, `number` is null in the seed and in the tools' output, and the page shows none.
- **Inherited explicit flag:** an item without an explicit flag takes its channel's `itunes:explicit`, as the podcast feed rules apply it. It stays real.
- **NASA file sizes:** NASA's three feeds list every file with a length of 0. Tidepool computes the size at 16,000 bytes a second of the duration, so those episodes are mixed, with field `size` named. The top-up grew so that real records alone still led every month by 1.10× (until the re-review of 2026-12-17; see [below](#re-review-of-2026-12-17-package-b29e5d4)).

### Layout result

**Passes: average 0.50 (0.5002) over 14 scored pairs, status `pass`, complete.** Tidepool's side of every pair was measured on 2026-12-14, on the package of this revision, with a freshly started Web Host. The `plans` reference was measured the same day; the other 13 references keep the facts measured on 2026-12-06 and 2026-12-07.
- **At or above 0.50:** album 0.62, search-all 0.60, track 0.58, artist 0.53, new-releases 0.53, playlist 0.53, podcasts 0.52, upnext 0.51.
- **Below 0.50:** plan 0.48, home 0.47, episode 0.43, search-shows 0.41, show 0.41, plans 0.37.
- **Labels:** no pair is qualitative by the stated rule (above).
- **The skill's "more alike" flags:** 13 of the 14 pairs carry one. A side-by-side check of all 14 pairs shows the same kind of page on both sides of each. The layout README's table names, for each flag, the rows that agree better with the other original and why.
- **Two changes were made after a score was seen**, each where the reference picture shows a layout Tidepool lacked:
  - The plan cards fill the row, as Spotify's do, three to a row. Before, they left an empty fourth column. `plans` went from 0.35 to 0.37.
  - The artist header carries the artist's portrait, enlarged and blurred behind the name, as Spotify's carries the artist's photograph. A full run before it averaged 0.4968, with artist 0.47; with it, artist is 0.53.
- No other change was made to raise a score. The other changes made after scores were seen were not about layout: the credits, the bios, "Show more", history pictures from `context_id`, the pictures the screen refused, the Single and EP labels and the removed-episode banner. The fresh run measured them all.

### Merge with upstream `main` at that time

Not merged, by the contributor's choice. `main` at `ee1be4b`, fetched on 2026-12-14, changes nothing under `apps/tidepool/` or `docs/validation/tidepool*`. `git merge-tree --write-tree` of the package commit and `main` reports no conflict. On a scratch merged copy (a temporary worktree, removed afterwards), the 51 business tests, the verifier (50 checks, the same package SHA-256) and the walkthrough (158 checks) pass.

### Runs on the committed package

- `node --test apps/tidepool/tests/business.test.cjs`: 51 of 51. They include the special-purpose artist exclusion, the size test (every compact seed under 1,950,000 bytes), paging each list to its last item, the artist credits and bios, and the README's early-write figures.
- `node apps/tidepool/dev/check-pictures.cjs`: ok. 293 of 937 artists have a portrait, 359 of 1,057 albums show their artist's, and all 8 shows have a photograph. Every portrait was screened again from its Commons record (categories checked live on 2026-12-14), with its subject confirmed.
- `app:verify`: 50 checks passed ([node22](tidepool/public-runtime.node22.json)).
- `examples/mcp-walkthrough.cjs`: 158 checks, 310 calls traced ([node22](tidepool/mcp-walkthrough.node22.json)).
- `examples/dataset-demo.cjs`: 302 checks, load request 1,914,851 bytes ([node22](tidepool/dataset-demo.node22.json)).
- `dev/coverage-report.cjs --json`: 687 distinct dates in 24 of 24 months ([coverage](tidepool/coverage.json)).
- `tests/realism.cjs`: 0 problems.
- **Builders:** `build-contracts`, `build-fixtures`, `build-dataset`, `coverage-report --record-kinds` and the importer from its cache leave every committed file byte-identical, and the tree stays clean.
- `tests/browser.cjs --channel chrome`: PASS, 254 checks over 97 steps in 18 sequences, tree clean (a first attempt passed every check but logged `net::ERR_NETWORK_CHANGED` for a few requests when the machine's network changed mid-run; the browser test was run again, unchanged, on the same commit), 0 unexpected console entries ([report and pictures](tidepool/evidence/)).
- Every package report (verifier, walkthrough, dataset demo, browser) carries the package SHA-256 `8cf85dfe…`; `coverage.json` carries the seed's sha256, not the package's (this line said "every report" until 2026-12-15).

**Not rerun:** Node 18 (not installed; its reports keep `f01de08`), the repository suite, the CI job reproduction and the independent base validator. Their reports, and every figure above this section for earlier packages, are historical.

## Revision of 2026-12-15 (the audit of the 2026-12-14 revision)

Before the 2026-12-14 revision was pushed, an independent audit reproduced its tests, hash, merge with `main`, paging to the end of every long list, the retry rule under real contention (0 errors on screen) and eight planted refusal cases. It found four points that contradicted a stated claim or a decision, and a few smaller ones. This revision changes the package to `f7ee4f2` (git tree of `apps/tidepool` `1783effe636178a2ba35dd66a282b27cc811546f`, package SHA-256 `db1f2fd185137014564522cb829f2852940d7a392f1bca684b065924a82f69d7`). No tool, schema, business rule or error code changed.

> **Superseded in this branch.** The revision was first committed as package `ee4cf52` (`1f57ecaf…`) and docs `7f318d4`, and a full final set passed on `ee4cf52`. Both commits are in this branch and are superseded by the later ones. A last check of that pair found that Gin Wigmore's portrait came from a conference's own stream (Ignite New Zealand), which the stated rule refuses, and that two figures in the package's READMEs were stale ("293 for 937" portraits; the top-up's "135 albums and 758 singles", 134 and 759 after the 2026-11 swap). The follow-up package commit `f7ee4f2` (`db1f2fd1…`, docs `77b1f2d`) fixed these three. A second independent audit of `f7ee4f2` then found more crops whose originals show another main figure, a deleted original and a "shot for" shoot, and asked for the picture screen to be made systematic; the package commit `3d01754` (`0366653b…`, docs `5c62c63`) does that ([below](#the-second-audit-of-2026-12-15-package-3d01754)). A third independent audit of `3d01754` found that crops made in place on the same Commons page had never been judged by their uncropped versions; the package commit `0dbb9c3` (`2a7a880a…`, docs `47f247d`) adds them ([below](#the-third-audit-of-2026-12-15-package-0dbb9c3)). Its re-check found crops made before the first Commons upload, from a photograph published outside Commons; the package commit `7d3da40` judges every portrait by the widest frame reachable from its Commons page, the cited source included ([below](#the-re-check-of-the-third-audit-package-7d3da40)), and everything below was run again on it. The earlier commits stay in the history as they were.

### The audit's points

| Point | What changed |
| --- | --- |
| **1. The `playlist` layout pair did not reproduce** | The 2026-12-14 facts for `playlist` (content width 1235 px, no picture) did not match the page: the audit's re-measures read 1277 px and a 4% picture share, the cover's mosaic of three portraits. The cause is not established. The likeliest is the page's own cover loader, which read every sidebar playlist's songs at once and remembered a failed read as "no pictures"; it now reads a few at a time and does not remember a failure. All 14 pairs were measured again in one run on this package, with a freshly started Host: 13 give the same facts as on 2026-12-14, and `playlist` goes from 0.53 to 0.54. **Average 0.5010** (was 0.5002), status `pass`, complete. The layout README's score table, its `playlist` flag row (now `album`, 0.61) and its sentence that the playlist shows no picture follow this run. No layout change was made, and none to move a score. |
| **2. A stale picture count** | The Data and licence section said 356 photographs; it now gives the shipped count, 275 (267 portraits and 8 show pictures, after the re-check of the third audit below). Every picture count in the App README, the layout README and this report was checked against the shipped files. |
| **3. A special-purpose artist in a track credit** | "Canto a Eleggua" on *The Secret Letter* was credited "[traditional] arr. Arlety Valdés & Yudelkis Lafuente": the importer checked only a release's first credited artist. It now checks every artist of every release and track credit (`dev/import-real-catalog.cjs`): a release that names a special-purpose artist anywhere is not taken, and nor is a track whose own credit names one. Rerun from its cache with the network blocked, the importer changed only that one track (the album keeps 16 of 17). A business test checks every credited artist in `data/real/music.json` and every credit text in the three seeds; the band [:SITD:] still passes. |
| **4. Publicity words in Japanese, Chinese and Korean** | The screen now reads them (`CJK_WORDS` in `dev/pictures/screen.cjs`: 広報, 宣伝, 宣材, 公式写真, プレス, 報道, 宣传, 宣傳, 新闻处, 新聞處, 新闻稿, 公关, 官方照片, 홍보, 보도자료, 보도사진, 공식 사진, 프레스, 언론 and others). A business test plants each word, the earlier Divulgação, Pressefoto and stampa among them, in a copy of a shipped record and runs the checker on a planted copy of the package (exit 1; the shipped package exits 0). Of the shipped portraits, only こっちのけんと's (author 内閣官房内閣広報室, Japan's Cabinet Public Relations Office) is caught; it is refused. |

### Answers to the audit's questions, and smaller points

| Question or point | What was done |
| --- | --- |
| **Organisations' own photographs** | A portrait an organisation publishes as its own is refused, whoever took it: Japan's Cabinet Public Relations Office (こっちのけんと) and the Belgian Presidency of the Council of the EU (Carpetman), as decided. A contact sheet of every shipped picture, looked at on 2026-12-15, found the same kind in four more: InfoGibraltar, the Government of Gibraltar's information service (Perrie), the Municipality of Turin's photo service (cmqmartina), the Gobierno de Cholula (Banda MS de Sergio Lizárraga) and the Lomax venue's own stream (Colleen). They are refused too, with the ACRM conference's stream (Chad Lawson) and Ignite New Zealand's (Gin Wigmore; author `techedlive`, the conference formerly called TechEd New Zealand, found by checking every account-like author against the rule after the first local commit). |
| **US government documentary photographs** | Kept, as decided: public domain as works of the US government, and records of public events, not the artist's publicity. Lady Gaga at the White House, Gabby Barrett at the National Christmas Tree lighting (also a White House photograph) and Riley Green with the US Army. The App README states the rule. A media outlet's photograph (a magazine, a news or fan site) is the press, not a press office, and stays when it was reviewed as a concert or event photograph. |
| **Natalie Imbruglia** | Refused. The Commons file is a 2019 crop of "Silvana Cantali, Natalie Imbruglia and Eva Rinaldi 2011.jpg" (its upload history): two other people are main figures of the original, and the credited author, Eva Rinaldi, is one of them, so the photographer is not credited. |
| **Pictures after the screen** | After the re-check of the third audit below: 267 of 937 artists have a portrait and 333 of 1,057 albums show their artist's; the 26 refused artists, and their albums, show initials. No replacement portrait was collected: the collector's download cache was not kept, and a new portrait needs its own review. Every refusal is in `dev/pictures/rejected.json` with its reason. The screen was run again over every shipped portrait from its stored Commons record; the categories were not read live again (the last live check is 2026-12-14). |
| **Bios** | An artist with no English Wikipedia article (103 in the seed), or whose article has no lead, has nothing to check its Wikidata description against, so its bio is the plain line ("Artist with releases listed on MusicBrainz."), not unchecked text. 143 bios are that line (44 before). The App README states it; the bio test covers it. |
| **Real share** | Unchanged by month at that revision: real records alone led all 24 months, by at least 1.10 times (no longer since 2026-12-17). The longer plain bios moved the seed's byte budget, so in 2026-11 one top-up album (*GIANNAGOLD*, Gianna Nannini, 29 tracks) is replaced by the pool's next single (*茜をこえて*, #Mooove!), by the same rule as before; the month's release count is the same. Neither artist had a portrait. |
| **The write resend** | The page's automatic resend of a refused write is new in `aa7f9d2` (the retry rule): at most four resends with the same arguments, so one request ID, committed once. The pushed package `03d94b9` resent a write only when the person retried after a lost response. The code comment that said "as before" is corrected. |
| **`coverage.json`** | It carries the seed's sha256, not the package's. The sentence that every report carries the package hash now says every package report does (verifier, walkthrough, dataset demo, browser). |
| **The layout README's `plans` row** | `plans` shows the same kind of data on both sides (plan cards with prices); the paragraph and this report's "Qualitative pairs" row now name only `plan` and `home` as the pairs whose sides show different data. |
| **"Invalid request token"** | Never shown raw and never retried: the page shows "Your session expired. Reload the page to continue." with a Reload button. A browser step plants the 403 and checks one request, the message and that Reload shows the page. |
| **"Add songs" search** | It pages to the end like every long list: it says how many songs it found, shows 50 a page and ends with "Show more". A browser step searches "e" on a playlist and clicks to the last song, which matches MCP's last. |
| **Scope** | `runtime/` equals `main` (`ee1be4b`, and `02a6c570`, which changes nothing there); the branch adds `apps/tidepool/`, this report and `proposals/environment/tidepool-audio.md`, the approved proposal ([Package boundary](#package-boundary)). |

### The second audit of 2026-12-15 (package `3d01754`)

A second independent audit of `f7ee4f2` reproduced every test, figure and run, and found that the picture screen still missed cases one by one: of the 53 portraits it found to be crops of another Commons file, it had viewed 11 originals and found more problems each time. The screen was then made systematic.

| Point | What changed |
| --- | --- |
| **Crops of a named file judged by their originals** | A maintainer script, `dev/pictures/originals.cjs`, reads every portrait's Commons page and upload history and finds the Commons file it was cropped or derived from: an {{Extracted from}}, {{Derived from}} or {{RetouchedPicture}} template, a source link, a CropTool upload comment, or the title without "(cropped)". It records that original's author, credit, description, every category and first uploader, or its deletion from the deletion log, in `dev/pictures/screened.json`. Of 293 portraits screened (273 shipped, 20 refused), 61 are crops of a Commons file, one names a Flickr photo and one marked "cropped" has no other original. The 56 named originals of the crops shipped at that point (49 still shipped, 7 refused that day) were looked at beside their crops. Crops made in place, whose original is an earlier version of the same page, were not found; the third audit below adds them. |
| **Rules from the Commons data** (`dev/pictures/screen.cjs`) | A crop is refused when its original was deleted or is in a maintenance category ("broken file links" now counts), has another author than the crop credits, says "shot for" a client or is a publicity file, or shows its credited author. The credited author shown in a picture is refused on any file (an author field saying "far right on original image", a description naming the author as someone shown). An organisation publishing its own photographs (a government, city, presidency, ministry, cabinet, conference or cultural association) is refused by the author field, with the US government exception kept. An account that claims a portrait as its own work and had a mass deletion request of its uploads ("Commons:Deletion requests/Files uploaded by <account>") is reviewed once in `dev/pictures/accounts.json`; where Commons deleted other people's pictures passed off as the account's own, its portraits are refused. Requests about artworks, freedom of panorama, AI art or accidental uploads do not count, and an account that only uploaded someone else's picture is not weighed. |
| **Refused by these rules** | Leigh-Anne (its original was deleted on 2023-12-26 as one of "Various COM:NETCOPYVIOs stolen from social media and screenshots"; the crop sits in "broken file links"; its account's uploads were deleted), fripSide (the original's author field puts Danny Choo, the credited author, "far right" in the frame), Gracie Abrams (the original was "Shot for Pass The Aux"), manifest (ZethRod: uploads deleted as "probably not own work") and Laurence Nerbonne and Patrice Michaud (Jeangagnon: uploads deleted as derivatives of non-free material, "an attempt … to fool"). Six earlier refusals now also rest on a rule: こっちのけんと (広報; a cabinet), Carpetman (a presidency), Banda MS de Sergio Lizárraga (a gobierno), cmqmartina (a municipality), Colleen (a cultural association) and Natalie Imbruglia (the credited author named as someone shown). |
| **Refused on review** (`dev/pictures/rejected.json`, each with its reason) | Another person is a main figure in the original: Yo Yo Honey Singh (Shah Rukh Khan; that original also says "Photo by James C. Dooley" while the credit names Laura Lee Dooley's account), Michael Damian (a woman beside him), Satoshi (a posed group of five), Fred again.. (Skepta) and Vilma Alina (Nelli Matula). Three earlier refusals stay on review, because the account's name does not say it is an organisation's own stream: InfoGibraltar (Perrie), ACRM (Chad Lawson) and Ignite New Zealand (Gin Wigmore). |
| **In all** | After this audit, 20 portraits refused in this revision: 12 by a rule, 8 on review. `screened.json` keeps every refused file's Commons record under `refused`, and `dev/check-pictures.cjs` screens them again: each must still be refused, by a rule or by its review entry. It also fails on a crop with no recorded original and on a flagged account with no review. A business test plants each rule in a copy of a shipped record. 273 portraits remain (339 albums with a picture); the US government photographs of Lady Gaga, Gabby Barrett and Riley Green stay under their exception. The final contact sheet of all 281 pictures was looked at. |
| **Pride of Lions** | Its English Wikipedia link is a disambiguation page ("Pride of Lions may refer to: …"). The importer now records a disambiguation page as such, and the bio rule treats it as no article: Pride of Lions gets the plain line. 144 bios are that line. The importer, rerun from its cache with the network blocked, changed only that artist's record, and the seed only that bio (1,894,034 bytes; the top-up is unchanged). |
| **401 after a Host restart** | A restarted Host answers 401 "Access link required". The page showed that text; it now shows "This page's access link is no longer valid. Open the link the Host printed." in a calm view, and never retries it. The code comment that put a restart under the 403 is corrected. Two browser steps plant the 401 and then recover with Refresh; they did not model a real restart, which the third audit below adds. |
| **Wording** | The superseded commits are described as superseded in this branch, not as unpushed. The #260 section's callout gives the current 7,183 records. |

### The third audit of 2026-12-15 (package `0dbb9c3`)

A third independent audit of `3d01754` reproduced every test, figure and run, and found that the screen missed one class of crop. A file cropped in place on Commons (CropTool overwriting the same file) has an earlier version of that same page as its original, and `originals.cjs` matched only crop comments naming another file. Fourteen shipped portraits were such crops with 10 % or more cut away; none had been judged by its uncropped version.

| Point | What changed |
| --- | --- |
| **Crops made in place** | `dev/pictures/originals.cjs` now reads the whole upload history (each version's time, account, size and upload comment) of every portrait screened (293: 268 shipped, 25 refused) and of every named original (60). An earlier, larger version counts as the original when it is at least 10 % larger in area, when it comes before a version whose comment says it was cropped or trimmed, or when its shape differs (a cut, not a resize). It is recorded in `screened.json` as `in_place`, with its Commons archive address. When no other file is named, it is the portrait's `original` (it was `original: null`). The answers are cached outside the repository, so a rerun from the cache writes the same bytes (run in the final set, network blocked). **Found: 29 files (21 shipped).** 20 are at least 10 % larger: the audit's 14, Erika de Casier (whose original is also named), Dexys Midnight Runners (9 % cut away, so 10.2 % larger) and the already refused Chad Lawson, Laurence Nerbonne, Michael Damian and Yo Yo Honey Singh. 8 are found by a crop or trim comment and 1 (MISIA) by its shape alone. None of the 60 named originals hides a larger earlier version. |
| **Viewed and enforced** | Every earlier version was looked at and judged by the rules a named original is judged by: another main figure, another author, a deleted or copyright-violation file, made for a client or an outlet, another organisation's mark. Each has a verdict in the new `dev/pictures/versions.json`: 23 kept, 6 refused. `dev/check-pictures.cjs` fails on: a portrait or original with no upload history; an earlier, larger version not recorded; a crop made in place with no verdict; a shipped one whose verdict is not "kept". A business test plants each case in a copy of the package (exit 1; restored, exit 0). |
| **Outcomes** | **Bruce Springsteen**: refused on review; the interviewer in the uncropped red-carpet frame is a main figure. **Randy Travis**: refused on review; the uncropped frame is the whole band at the same scale. **Dustin Lynch**: refused on review; the uncropped version carries the Iowa State Daily's mark, another organisation's work. **Black Box Revelation**: refused by a rule; the file says "There's no copyright on this photo" while it carries CC BY-SA and GFDL, and `unclearAuthor` now refuses a file that disclaims copyright while licensed. **Smokepurpp**: refused by the same rule as Gracie Abrams; `madeFor` refuses "shot for …" and "photography by … for …", on the file and on its original. **Above & Beyond**: kept. Its Commons page shows a passed Flickr licence review by a trusted user (riana_dzasta, 27 July 2007; "Flickr images reviewed by trusted users"), so the original, no longer on Flickr, was reviewed. A crop of an outside photo without such a review is now refused (`externalRefusal`). |
| **The audit's 14 crops made in place** | Refused: Bruce Springsteen, Randy Travis, Dustin Lynch and Smokepurpp. Kept, each viewed: Sam Fender, Alexis Taylor and Dan Mangan (only the artist); Tracy Bonham (a band member barely visible in the dark); Marine and ASCA (audience heads); Florrie and James Blunt (the credited author's own watermark); Bladee (a DJ small and in shadow); Tycho. Tycho is the closest call to the Randy Travis case: the guitarist at the centre, with a keyboard player half out of frame and a drum kit behind (Tycho's own live band). It is kept because the others are background figures. The other crops made in place are kept: Erika de Casier, Dexys Midnight Runners and HAIM (the group itself), iLe, Lady Gaga, Brad Paisley, Aziz Ibrahim, Apparat (a caption naming the artist), Pia Mia, Bryan Adams and MISIA. |
| **Outlets** | Bladee, JID and Rich Homie Quan come from The Come Up Show's own Flickr stream, like Smokepurpp, and say nothing of being made for it. They are kept as the press under the media rule. The line is the file's own wording. |
| **In all** | After this audit, 25 portraits refused in this revision: 14 by a rule and 11 on review, 5 of them also held by a recorded in-place verdict. 268 portraits remain, with 334 albums showing a picture; there are 276 pictures, 4.7 MB with their credits. None of the 25 refused artists, their albums or their songs is on any of the 14 measured layout pages, so the facts were re-scored (0.5010, byte for byte), not measured again. |
| **Access link pasted into the open tab** | Pasting the Host's link into a tab that is already open changes only the fragment, so the page did not load again and the token exchange never ran. The page now also runs the exchange on `hashchange`. An earlier link, refused by `/session` with a 403, gets the same calm message. Three browser steps restart a real Host on the same port and state folder: the calm message shows; the earlier link, pasted, keeps it; the new link, pasted into the same tab, opens a new session in the same document and shows Home, with the token gone from the address. |
| **Wording** | "Every crop judged by its original" and the 61/56 counts are replaced by the method and its counts, here and in the App README. "The 56 originals" is now said to be those of the crops shipped at that point. |

### The re-check of the third audit (package `7d3da40`)

The re-check of `0dbb9c3` reproduced every test, figure and run, including a merge with `main` at `02a6c570`. It found one more kind of crop: one made before the first Commons upload, from a photograph published outside Commons. The first upload is already the crop, so Commons keeps no larger version, and neither the named original nor the upload history shows it. The auditor then checked every shipped portrait that cites an outside source, one row each.

| Point | What changed |
| --- | --- |
| **The floor** | A portrait is judged by the widest frame reachable from its Commons page: the named original, the Commons upload history and the source the file cites. Anything the photographer cropped before publishing is out of scope. This replaces any reading of "judged by its original" as covering every crop. |
| **The cited source, recorded** | `dev/pictures/originals.cjs` records the outside sources each file cites (`source_urls`): its Source field, its {{Flickr}} template's `flickr_url`, any Flickr photo address on its page, and its named original's source, read from its cache (no new request). This finds the 132 shipped portraits the audit found, no more and no fewer (121 Flickr, 11 other). The other 136 cite no outside source (129 own work or none, 7 transferred from another wiki). |
| **`dev/pictures/sources.json`** | The audit's table committed as data: one row per portrait that cites an outside source. Each row has the source, its layer, the widest frame against the Commons frame (the larger of the file's versions and its named original), and a verdict (keep, refuse or unreachable) with its reason. A Flickr photo gone or private also records its licence review (reviewer and date). The audit fetched Flickr's published frames through oEmbed and the other pages directly, with a generic User-Agent and no API key. The package does not fetch Flickr, and the builders do not read it. `dev/check-pictures.cjs` fails on a shipped portrait that cites an outside source and has no row, a row for another source, or a row that refuses it. A business test plants each case (exit 1; restored, exit 0). |
| **By layer** | **8 Flickr frames of another shape, all viewed:** 7 kept and 1 refused. **100 of the same shape, compared by content:** 99 rescales, and 1 edge trim (Phillip Phillips: the frame's edge and the photographer's watermark, only he is shown). **13 Flickr photos gone or private:** all kept, each with the passed licence review its Commons page shows (Jon Allen's, the weakest, is an upload-bot transfer approved by reviewer Tabercil on 2010-06-08). **11 other sources:** 3 checked (Lee So-jung, a tighter crop of a single-subject frame; KCM, identical; Riley Green, identical to the named original) and 8 unreachable, kept and stated as such. The 8 are: acrofan (gone, 404), eurovisionary (522), three Lofter posts (a login wall), iorr.org (a bot check), a tistory post (451) and Ashley McBryde's Instagram post (a login). |
| **Outcomes** | **Keny Arkana**: refused on review; the cited Flickr frame shows a second young woman beside her, at the same scale, sharp and facing the camera, a main figure. **The Tallest Man On Earth**: kept; the backing players stand at the edge (the Tycho test). **The 13 gone or private Flickr photos**: kept, each on its passed licence review. **Ashley McBryde**: kept; the uploader's own concert photograph, first posted on their Instagram. **The 8 unreachable**: kept, stated as unreachable with the reason. |
| **In all** | 26 portraits refused in this revision: 14 by a rule and 12 on review (Keny Arkana is on review). Six of the 12 are also held by a recorded verdict: 5 by their in-place verdict in `versions.json` (Bruce Springsteen, Randy Travis, Dustin Lynch, Chad Lawson, Michael Damian) and 1 by its source row (Keny Arkana). 267 portraits remain, with 333 albums showing a picture; there are 275 pictures, 4.7 MB with their credits. Keny Arkana, her albums and her songs are on none of the 14 measured layout pages, so the facts were re-scored, not measured again. |
| **Merge with `main`** | `main` was then `02a6c570`. Its side changes nothing under `apps/tidepool/`, `docs/validation/` or `runtime/`, and the merge is clean (results [below](#merge-with-upstream-main-at-that-time-1)). |

### Layout result

**Passes: average 0.50 (0.5010) over 14 scored pairs, status `pass`, complete.** Tidepool's side of every pair was measured on 2026-12-15, in one run on the package of this revision with a freshly started Web Host; the references are unchanged.
- **At or above 0.50:** album 0.62, search-all 0.60, track 0.58, playlist 0.54, new-releases 0.53, artist 0.53, podcasts 0.52, upnext 0.51.
- **Below 0.50:** plan 0.48, home 0.47, episode 0.43, show 0.41, search-shows 0.41, plans 0.37.
- **Against 2026-12-14:** 13 pairs measure the same facts; `playlist` reads 1277 px and a 4% picture share (was 1235 px and none) and scores 0.5387 (was 0.5282). `layout_compare.py --no-report` on the committed facts reproduces `layout-compare.txt` byte for byte. The measurement ran before the later package commits `f7ee4f2`, `3d01754`, `0dbb9c3` and `7d3da40`, which change no measured page: none of the 26 refused artists, their albums or their tracks is on any of the 14 measured routes (checked in Chrome on the final package), and the bio change touches no measured page, so the facts were re-scored on `7d3da40` (0.5010, byte for byte), not measured again.
- **Labels and flags:** no pair is qualitative by the stated rule; 13 of 14 pairs carry a "more alike" flag, and only `playlist`'s changed (now `album`, 0.61: picture share 0.11 against its own original, 0.95 against Spotify's album page).

### Merge with upstream `main` at that time

Not merged, by the contributor's choice. `main` at `02a6c570` (the `main` of the re-check of the third audit) changes nothing under `apps/tidepool/`, `docs/validation/` or `runtime/` since the branch's last merge of `main` (`4d815e7`): its commits touch the proposal workflows, their scripts and tests, `docs/review/` and the `env-real-data` skill. The branch's `runtime/` equals it. `git merge-tree --write-tree` of the package commit `7d3da40` and `main` reports no conflict (tree `78c156c`). On a scratch copy of that merged tree the 52 business tests and the verifier (50 checks, the same package SHA-256) pass. Historical: clean with `ee1be4b` at `0dbb9c3` (tree `1545a1e`) and at `3d01754` (tree `d6a2db0`).

### Runs on the committed package

One set, on `7d3da40` with a clean tree (Node v22.23.5):
- `node --test apps/tidepool/tests/business.test.cjs`: 52 of 52, the size test (every compact seed under 1,950,000 bytes), every credited artist, the unchecked bios and the planted picture words among them. The same tests pass from a copy of `apps/tidepool/` alone, with only `PATH` and `LANG` set; `npm run example` passes there too.
- `node apps/tidepool/dev/check-pictures.cjs`: ok. 267 of 937 artists have a portrait, 333 of 1,057 albums show their artist's, and all 8 shows have a photograph; the 26 refused files screened again, 14 refused by a rule and 12 on review; upload histories read for every portrait and original, 29 crops made in place viewed (23 kept, 6 refused); 131 shipped portraits that cite an outside source judged by their widest frame (123 kept, 8 kept as unreachable), 1 refused; every portrait screened again from its stored Commons record.
- `node runtime/cli.cjs verify --app apps/tidepool`: 50 checks passed ([node22](tidepool/public-runtime.node22.json)).
- `examples/mcp-walkthrough.cjs`: 158 checks, 310 calls traced ([node22](tidepool/mcp-walkthrough.node22.json)).
- `examples/dataset-demo.cjs`: 302 checks, load request 1,909,708 bytes, 7,183 records ([node22](tidepool/dataset-demo.node22.json)).
- `dev/coverage-report.cjs --json`: 687 distinct dates in 24 of 24 months; all records 8,014 (2,815 real, 3,505 mixed, 1,694 synthetic); dated records unchanged ([coverage](tidepool/coverage.json)).
- `tests/realism.cjs`: 0 problems.
- **Builders:** `build-contracts`, `build-fixtures`, `build-dataset`, `coverage-report --record-kinds` and the importer from its cache (`TIDEPOOL_RAW` set, the network blocked) leave every committed file byte-identical, and so does `dev/pictures/originals.cjs` rerun from its cache (`PICTURE_CACHE` set, the network blocked, 0 requests); the tree stays clean.
- `tests/browser.cjs --channel chrome`: PASS, 262 checks over 105 steps in 18 sequences, tree clean, 0 unexpected console entries, 13 lock retries logged (the planted refusals), installed Google Chrome 159.0.8154.107 with Playwright 1.65.1 (installed outside the repository; the repository pins 1.56.1). Steps added in this revision: an expired session (403 "Invalid request token": one request, the calm message, then Reload); an access link no longer valid (a planted 401: one request, the calm message, then Refresh); a real Host restart on the same port and state folder (the calm message, the earlier link pasted into the same tab, then the new link pasted there, which opens Home in the same document); and the "Add songs" search paged to its last song (476 of 476 for "e") ([report and pictures](tidepool/evidence/)).
- Every package report (verifier, walkthrough, dataset demo, browser) carries the package SHA-256 `5cf927de…`. `coverage.json` carries the seed's sha256 (`ea0e248c…`), not the package's.

### Load check

The Host on the committed package with one page open in Chrome, and two Agent MCP clients reading `history.list`, `catalog.search`, `family.get` and `notifications.list` back to back from 2 s before the page opens; the page idle, reloaded once at 60 s; the screen checked every 0.5 s for the busy view, an error status or any Host text; 120 s per run.

| Run | Page requests | Refusals the page met | Retried | Busy / error / Host text on screen | Client reads (lock refusals) |
| --- | ---: | --- | --- | --- | --- |
| idle 1 | 92 | 0 | - | 0 / 0 / 0 | 654 (1) |
| idle 2 | 92 | 0 | - | 0 / 0 / 0 | 652 (4) |
| **Total** | **184** | **0** | **-** | **0** | **1,306 (5)** |

In both runs the sidebar's playlist covers loaded at first load and after the reload (four mosaics). The same harness then planted refusals on the page's requests, nine cases, all as intended: four 403s then success; a 403 and lock-400 mix; three 400s on `/api/tools`; three "MCP request timed out"; refusals of a read inside a view; an exhausted budget (the busy view, then Try again); one 403 "Invalid request token" (one request, not retried); and a Follow refused by a 403 and a lock 400, sent three times with one request ID and committed once (`follows.list` has it once).

**Not rerun:** Node 18 (not installed; its reports keep `f01de08`), the repository suite, the CI job reproduction and the independent base validator. Their reports, and every figure above this section for earlier packages, are historical.

## GUI round of 2026-12-16

On 2026-12-16 the re-reviews of four sibling Apps (#226 Kinodex, #253 Kitewatch, #254 Turnrow and #255 Tallyhorn) found the same kinds of GUI faults. No review of Tidepool asked for this round. It applies the same requirements to Tidepool's page before the review of the submitted head `156eeb4` starts. This revision changes the package to `3599948` (git tree of `apps/tidepool` `f8941a7f659fed6aa1d439966a141865e8d6f2b2`, package SHA-256 `8a1a6cd662b0ce1feeae4f6bb61d5f26dfea0bbfd7da758b43ac543a88f0824d`). It is three package commits, each followed by a docs commit: `fd15bda` (`f098ae8a…`, docs `dc3ccbd`); `f3f0129` (`e61b7025…`, docs `01e2c5d`), after a final check found a fault in the first ([below](#the-fault-found-after-fd15bda)); and `3599948`, for three items added to the round's requirements later the same day ([below](#items-added-to-the-requirements-on-2026-12-16-package-3599948)). The first two package commits and their docs commits are superseded in this branch; every figure below is from `3599948` unless named. `3599948` and its docs commit are superseded in this branch by `e54905a`, after the pre-push audit ([below](#pre-push-audit-of-the-gui-round-2026-12-16-package-e54905a)), which has the final figures. The page (`gui/src/app.js`), its browser test, the App and GUI READMEs and one layout picture changed. No tool, schema, business rule, error code, seed or picture changed.

### Each item and its proof

The "Before" column was observed in Chrome on the package of `156eeb4` (`7d3da40`), or read from its code where marked. Every proof is a step of the browser run on `3599948` ([evidence index](tidepool/evidence/README.md), [report](tidepool/evidence/report.json)).

| Item | Before (`7d3da40`) | Now (`3599948`) | Proof |
| --- | --- | --- | --- |
| Malformed addresses | `#/artist/%E0%A4%A`, and the same for album, show, episode, playlist, track, member and search, threw an uncaught "URI malformed" in `route()`. The page before it stayed, under its tab title, with "Up to date.". | `route()` never throws, and such an address shows Not found under "Not found – Tidepool Audio". The page reads its session before the address (it already did), so the next click works. An access link pasted afterwards still opens a session in the same document. | `gui-details` steps 1 and 2: nine addresses, a new tab opened at one, and the access link pasted after one. `small-screen` step 11: Not found at 390 px. |
| Empty and unknown addresses | `#/artist/`, `#/album/`, `#/show/`, `#/episode/`, `#/playlist/` and `#/track/` put "Tidepool couldn’t accept that: something is missing or not valid." over the page before them. `#/nonsense` and `#/library/zzz` showed a real page under the wrong address. `#/search/%20%20` listed "6412 results for “ ”". | These show Not found: an empty ID, an unknown view, and an ID that cannot be one (`#/artist/%20`, checked against the schemas' pattern with no read since `3599948`). A tab, filter or part the page does not have shows the page with a note (`3599948`; below). Only the read of the record the address names can make a page Not found; any other refused read is said in place and the page stays. An empty or spaces-only search shows the Search page, and a search address over 200 characters says the search is too long. | `gui-details` steps 3, 12 to 14 |
| Tab titles | From the code: the busy, session-expired and access-link pages took the route's section name ("Home – Tidepool Audio"). Any other failed read left the page before it, and its title, in place. | Every page sets its own title. Error pages use their heading ("Tidepool is busy", "Session expired", "Access link needed", "This page couldn’t load"). A failed read shows its own page with Try again. While a page loads, the tab names its section, or only "Tidepool Audio" for an item not yet read. | `gui-details` step 4. N-ROUTES: the busy, session-expired and access-link titles, and 27 pages. |
| Status line and loading | A page change left the old page up with "Up to date.". The show page took 6.8 s and 30 reads. Every page change read `/api/tools`, `family.get`, the playlists, the library and the follows again. | Placeholders and "Loading…" appear at once. "Up to date." appears only once the page has read its data, and Not found claims nothing. The tool list is read once per session (and on Refresh). The sidebar's lists are read only when Tidepool's version changed, and episode notes once. Each page change still reads `family.get`, which is the version check. | `gui-details` step 5: placeholders and "Loading…" while the show page loads. Its reads include no tool list, playlists, library or follows. |
| Stale records | The page had no background read. A stale refusal left the page as it was ("Refresh, then try again"). | Every 3 s, and when the tab comes back into view, the page reads `family.get`. If the version changed, it re-renders in place and keeps the scroll, focus, open Chapters and "Show more" pages. It waits while a dialog, a focused field or unsaved input is in use, and says so on the status line. Two failed checks in a row say so calmly. An ended session (403 "Invalid request token", or a 401 after a Host restart) stops the checks and shows the same calm page a click would. A refusal that means the page is behind (`stale_version`, `list_version_mismatch`, `not_found`, `unavailable`) re-reads the page and keeps the message. | `elsewhere` steps 2 to 4. `gui-details` steps 6 to 8: a show unfollowed over MCP while its page is open, then a write (Save settings). N-ROUTES: a real Host restart. |
| Menus and panels | From the code: no menu button carried `aria-expanded`. When a write chosen in a menu re-rendered the page, the focus fell to the page body. | Every menu and chooser button carries `aria-haspopup="dialog"` and `aria-expanded`. Escape closes the dialog (as before), and the focus returns to the button that opened it, also after the write re-renders it. A two-state button such as Follow keeps the focus across its states. Escape also closes an open disclosure. | `elsewhere` step 4. `gui-details` steps 9 and 10. |
| Forms | The playlist name was `required`, but its label did not say so, and an empty name got only the browser's bubble. The invite form's "Person" had the page's own message but no "(required)". | The labels read "Name (required)" and "Person (required)". An empty or spaces-only value gets the page's own message ("Give the playlist a name.", "Choose who to invite."), is marked invalid and takes the focus. Every text field stops at its tool's limit and then says so in the page's own words: both search boxes at 200 characters, a playlist's name at 100 and its description at 300. "Resume from" is parsed into a number of seconds and has no text limit. | `gui-details` steps 11 to 13 and 15 |
| Wording | From the code: a one-member plan read "1 of 1 places used", "1 members and open invitations counted" and "one of the 1 places". | Counts of one are singular. From the code: one menu said "Go to Episode" where the others said "Go to episode"; every menu now says "Go to episode". | `empty-states` step 5 (the Individual plan at the early clock). Every page the run opens is scanned for a count of one with a plural noun: 0 found. |

The busy lock and the wording rule were already met and are unchanged. The new background check uses the same lock retries: reads back off 0.4, 0.9, 1.8 and 3.5 s, and a warning shows only after two failed checks in a row. It reads only `family.get` (the version, which the status line needs); when that changed it reads the current page again (its view and the sidebar beside it), never `/api/tools`; it waits while the tab is hidden, and stops after an expired session or an access link that is no longer valid until a new session opens (Reload, or the access link pasted).

### The fault found after `fd15bda`

A final check of `fd15bda` found a fault that package commit had introduced. `catalog.search` takes at most 200 characters (`tools.json`), and `fd15bda` mapped `invalid_arguments` from any read of an ID page to Not found. So an "Add songs" search of 201 characters or more turned the whole playlist into a Not found page, and it stayed so on coming back, until a reload, because the search was kept. A search of 201 characters in the top box showed "This page couldn’t load". Both were seen in Chrome. `f3f0129` fixes the cause and the symptom:
- **Not found only for the record the address names.** Each view wraps the read of that record in `own()`; only its refusal (`not_found`, or `invalid_arguments` for an ID Tidepool cannot read) makes the page Not found.
- **Other refusals in place, and not kept.** A refused "Add songs" search and a refused History filter are said where they are, the page stays, and the search or filter is dropped, so the page reads as usual next time.
- **Length caps.** Every text field stops at its tool's limit (`maxlength`) and says so in the page's own words when it gets there; a search address over 200 characters shows the Search page saying the search is too long.
- **Proof.** `gui-details` steps 12 to 15: 201 characters typed into "Add songs" and into the top box, and a 201-character search address, each followed by a normal search that works; an "Add songs" search and a History filter refused once (planted `invalid_arguments`), each said in place, the page standing, and the page as usual on coming back; the name and description limits.

### Items added to the requirements on 2026-12-16 (package `3599948`)

After `f3f0129` three items were added to the round's requirements, from a second audit of Turnrow. `3599948` answers them:
- **Values taken from the address.** They are checked against the tools' schemas before any read. An ID that cannot be one (the schemas' pattern `^[A-Za-z0-9][A-Za-z0-9_.:-]{0,99}$`) is Not found with no read. A search longer than 200 UTF-16 units (the runtime's validator counts `maxLength` in UTF-16 units, as `maxlength` does) is not sent: the Search page says it is too long. A result type, library section, notifications filter or part of a playlist the page does not have, or an extra part (`#/upnext/zzz`), shows the page as usual with a note saying so; `fd15bda` and `f3f0129` showed Not found for the first two. No address carries an offset or a length, and every `limit` the page sends is within the read tools' maxima (search 50, episodes 200, history 200, notifications 200). Proof: `gui-details` step 16.
- **No error page over a standing page.** A read of a page that stands under its address (Refresh, Show more, See all, the read after a write) that fails leaves the page as drawn, restores its choices (the pages shown, a filter) and says why on the status line; after a write it says both that the write was made and that the page could not be read again. The error page of a page being opened offers Try again only for a failure that could pass (a dropped connection, the Host's own error); a refusal that would recur offers Go to Home. Reads with fixed arguments (devices, downloads, Up Next) are not drawn in part: the writes that follow depend on them. Proof: `gui-details` steps 17 and 18, with step 4 (Try again after a dropped connection).
- **A 401 stops the check.** After a real Host restart the open page met the new Host's 401 once, showed the access-link page by itself, and sent no request in the next 10 s, with focus and visibility events fired in that window (both start a check). Proof: the real-restart step in N-ROUTES.
- **A route change closes a dialog.** A page change (a link, Back or Forward) closes an open menu or confirmation without its action. Proof: `gui-details` step 19 (Back with a "Remove from this playlist" confirmation open: nothing is removed, and Forward shows the playlist with no dialog).
- **User-Agent of the picture tools (checked, no change).** `dev/collect-pictures.cjs` and `dev/pictures/originals.cjs` send their contact User-Agent only to Wikimedia hosts: every request goes to `commons.wikimedia.org` (API), `www.wikidata.org` (API) or the image URL the Commons API returns (`upload.wikimedia.org` or `thumb.wikimedia.org`; every recorded URL is on these two). `www.flickr.com`, `about.me`, `retornoanime.com`, `shansov.net` and `www.jappy.de` appear only as parsed text (the outside sources a Commons page cites, and an author-name table); neither script requests them.

### Layout result

**Unchanged: average 0.50 (0.5010) over 14 scored pairs, status `pass`.** All 14 pairs were measured again on the page of `fd15bda`, in one run with a freshly started Web Host, into a scratch file. Every fact of every pair is the same as committed, so every score and the average are unchanged. The same harness on the submitted package (`7d3da40`) also reproduced the committed facts exactly before any change. The `plan` pair's picture was taken again (`measure.py ... --only plan`), because its page now shows "Person (required)". `candidate.json` and `layout-compare.txt` are byte-identical, and `report/index.html` changes only in its build time. The pages of `f3f0129` and of the final package `3599948` were each measured once more in the same way: the same facts on all 14 pairs, and all 14 pictures pixel-identical to those of `fd15bda` (so no layout file changed after `fd15bda`).

### Merge with upstream `main` at that time

Not merged. `main` at `02a6c570` (`git ls-remote` on 2026-12-16) changes nothing under `apps/tidepool/`, `docs/validation/` or `runtime/` since the branch's last merge of `main` (`4d815e7`), and the branch's `runtime/` equals it. `git merge-tree --write-tree` of `3599948` and `main` reports no conflict (tree `994e9b2`; `37fb81d` for `f3f0129`, `a699e0c` for `fd15bda`). On a scratch copy of that merged tree, the 52 business tests and the verifier (50 checks, the same package SHA-256) pass.

### Runs on the committed package

One set, on `3599948` with a clean tree (Node v22.23.5), from a fresh clone:
- `node --test apps/tidepool/tests/business.test.cjs`: 52 of 52, including the size test (every compact seed under 1,950,000 bytes). The same tests pass from a copy of `apps/tidepool/` alone, with only `PATH` and `LANG` set; `npm run example` passes there too.
- `node apps/tidepool/dev/check-pictures.cjs`: ok. 267 of 937 artists have a portrait, 333 of 1,057 albums show their artist's, and all 8 shows have a photograph. Every portrait is screened again from its stored Commons record.
- `node runtime/cli.cjs verify --app apps/tidepool`: 50 checks passed ([node22](tidepool/public-runtime.node22.json)).
- `examples/mcp-walkthrough.cjs`: 158 checks, 310 calls traced ([node22](tidepool/mcp-walkthrough.node22.json)).
- `examples/dataset-demo.cjs`: 302 checks, load request 1,909,708 bytes ([node22](tidepool/dataset-demo.node22.json)).
- `dev/coverage-report.cjs --json`: byte-identical to the committed [coverage.json](tidepool/coverage.json).
- `tests/realism.cjs`: 0 problems.
- **Builders:** `build-contracts`, `build-fixtures`, `build-dataset`, `coverage-report --record-kinds`, the importer from its cache, and `dev/pictures/originals.cjs` from its cache leave every committed file byte-identical. Both caches ran with the network blocked and made 0 requests, and the tree stays clean after each step.
- `tests/browser.cjs --channel chrome --port 8910`: PASS, 329 checks over 127 steps in 19 sequences, tree clean, 0 unexpected console entries, 13 lock retries logged (the planted refusals). It used installed Google Chrome 159.0.8154.107 with Playwright 1.65.1 (installed outside the repository; the repository pins 1.56.1). Its ten Hosts used ports 8910 to 8919; the new `--port` option sets the first, and the default stays 8880. The steps added or changed in this revision are `elsewhere` 2 to 4, `gui-details` 1 to 19, `empty-states` 5 and `small-screen` 11, the restart steps in N-ROUTES, and the titles checked in N-ROUTES ([report and pictures](tidepool/evidence/)).
- Every package report (verifier, walkthrough, dataset demo, browser) carries the package SHA-256 `8a1a6cd6…`. Historical: the same set passed on `f3f0129` (browser 319 checks over 123 steps) and on `fd15bda` (311 over 119), whose reports these replace.

### Load check

The check ran on the committed package `3599948` (the fresh clone) with one page open in Chrome. Two Agent MCP clients read `history.list`, `catalog.search`, `family.get` and `notifications.list` back to back, starting 2 s before the page opened. The screen was checked every 0.5 s for the busy or load-error page, an error or warning status, or any Host text. Each run lasted 120 s. The page's own 3 s check ran throughout.

| Run | Page requests | Refusals the page met | Retried | Busy / error / Host text on screen | Client reads (lock refusals) |
| --- | ---: | --- | --- | --- | --- |
| idle, reloaded at 60 s | 112 | 0 | - | 0 / 0 / 0 (122 checks) | 545 (1) |
| navigating every 4 s (22 page changes) | 150 | 2 (400, Core's lock; 403 "Business operation not permitted") | 2 | 0 / 0 / 0 (177 checks) | 498 (5) |
| **Total** | **262** | **2** | **2** | **0** | **1,043 (6)** |

Historical: on `f3f0129` the same two runs gave 114 and 147 page requests, 4 refusals met and retried; on `fd15bda` 112 and 151, 2 retried; 0 on screen each time.

**Not rerun:** Node 18 (not installed; its reports keep `f01de08`), the repository suite, the CI job reproduction and the independent base validator.

## Pre-push audit of the GUI round (2026-12-16, package `e54905a`)

`e54905a` and its docs commit `25010a4` are superseded in this branch by `30064ff` ([below](#requirements-added-later-on-2026-12-16-package-30064ff)), which has the final figures; this section keeps those of `e54905a`. An independent audit of `3599948` (docs `8231a26`), before any push, found two must-fixes and six nits, and two items were added to the round's requirements the same day (extreme values, from Tallyhorn's audit; standing pages, from this audit). This revision changes the package to `e54905a` (git tree of `apps/tidepool` `09357b0487ed9c7125d931286d9ca943da892255`, package SHA-256 `c35662f8a1c057ba9994460aaf57c9101026054794a3ab86d8518ba971e8a0bc`). `3599948` and its docs commit `8231a26` are superseded in this branch. Besides the page, its browser test and the READMEs, this package changes the date formatting of `src/domain-utils.cjs` and the billing period index of `src/billing.cjs` (extreme clock, below), the importer's User-Agent (`dev/import-real-catalog.cjs`), two new business tests and the walkthrough. No tool, schema, business rule, error code, seed, dataset or App picture changed (the `episode` layout picture was taken again); every generator and the importer write the same bytes.

### The audit's points

| Point | Before (`3599948`) | Now (`e54905a`) | Proof |
| --- | --- | --- | --- |
| Must 1. "Up to date." over the placeholders after a write's move to another page | `navigate()` called `refresh({keepStatus: true})`, which said "Loading…" only without `keepStatus`. After Create playlist the page showed the placeholders under "Up to date." for 1.36 s (audit, 1360 px); Save details and a confirmed plan change take the same path. | `refresh()` says "Loading…" whenever the page moves to another address, `keepStatus` or not; once read, the write's own words follow ("Created “Rainy day”.", "Saved “Rainy day”.", "Tidepool Duo starts …"). | `gui-details` step 20 (Create, then Save details) and W5-PLAN step 5 (Schedule change): an in-page observer of every change of `#status` and the page sees "Loading…" over the placeholders and never "Up to date." over them. |
| Must 2. A refused "See all" turned the standing show page into Not found | `showShow` wraps its episode read in `own()`, and `refresh()` mapped an own `invalid_arguments` to Not found without asking whether the page stood. Seen with a planted refusal at both widths. | On a standing page an own `invalid_arguments` goes to the standing handler: the page stays as drawn, its choices go back (See all is offered again) and the status line says why. A `not_found` still shows Not found, since the record is gone (a record deleted elsewhere). This reads the standing-page rule as "the ID was just read, so `invalid_arguments` on a standing page is about the other arguments"; its wording would also keep a standing page on `not_found`, which the rule for stale records rules out. | `gui-details` step 21: See all refused once (planted), then See all lists all 80 episodes; Refresh with the show's own read refused (`invalid_arguments`) stays; the same read answering `not_found` shows Not found. |
| Nit. "Resume from" did not say it is required | "Resume from (min:sec)" | "Resume from (min:sec) (required)", as "Name" and "Person". The `episode` layout picture was taken again; its facts are unchanged. | `gui-details` step 22 |
| Nit. `aria-expanded` on the confirmation openers | The Unfollow and Clear all buttons, which open a confirmation, carried neither `aria-haspopup` nor `aria-expanded`. | Every button that opens a confirmation directly carries both: Unfollow, Clear all, Remove (member, twice; download), Clean up, and "♥ Saved" (album and song, which asks before removing). | `gui-details` step 24: true while open, false after Escape, focus back on the button, nothing removed. |
| Nit. `gui/README.md` said an unknown filter shows Not found | "an unknown view or filter (`noPage()`)" | "an unknown view (`noPage()`)"; an unknown filter shows the page with a note, as clicked by the audit. | Read in the package |
| Nit. The restart step's text said 7 s while it checks 10 s | "no request for 7 s" | "no request for 10 s, even when the tab takes the focus or comes back into view" | N-ROUTES step 14 |
| Nit. `endSession()` during a quiet render | A 401 or 403 met by the quiet re-read after the 3 s check stopped the checks but left the old page with "Up to date." (`endSession()` returns while a read runs, and that read was the quiet one). | The quiet render passes the ended session to `poll()`, which calls `endSession()` after the read has finished: the calm page shows. | `gui-details` step 25: a change made over MCP, the quiet re-read answered 401 (planted): the access-link page by itself, then 0 requests in 7 s; the pasted link opens Home. |
| Nit. Console count | 45 entries in the audit's run, 44 in the doc | The final run logged 45 console entries, every one expected (Chrome's favicon 404 and the planted refusals); 0 unexpected. | `report.json` |

### Items added on 2026-12-16

- **Extreme values (over MCP).** Every tool that takes a date, time, number or offset was called with 0, a negative number, 2^53 and the years 0001 and 9999.
  - **What it found.** Every tool argument answered `invalid_arguments` (outside its schema) or a valid result or refusal. The clock did not: Infra's `env.advance_time` takes any date-time, and at `9999-12-31T23:59:59Z` `family.get` and `plan.preview_change` returned Core's `internal_error` ("App handler failed"). The billing period after the last one of 9999 would end in the year 10000, which `format()` wrote as a malformed string (`+010000-…` cut at 19 characters), and `localDate()` then threw a RangeError.
  - **The fix.** `format()` writes a time past either end of the four-digit years as that end (`9999-12-31T23:59:59.999`, in the record's offset): a clamped result. `periodIndex()` stops at a period start that no longer moves. Every value inside the normal range is written exactly as before (the generators write the same bytes).
  - **Proof.** Business test "extreme values …": 89 argument cases over 9 tools and 20 fields at handler level, and all 16 reads plus a download at three clocks at the end of 9999. Walkthrough "extreme values over MCP" (its own instance): 44 values outside the schemas, all `invalid_arguments`; 15 inside them with a valid result or refusal (`ok`, `invalid_position`, `list_version_mismatch`, Core's `stale_version`); then `env.advance_time` to `9999-12-31T23:59:59Z`, after which all 16 reads answer `ok` and a download commits; the last billing period ends `9999-12-31T23:59:59.999-08:00`. None is `internal_error`.
- **Through the page.** No address carries a date, number or offset; one that holds them (`#/history/9999-12-31`, `#/notifications/9007199254740992`, `#/search/HAIM/-1`, `#/upnext/9007199254740992`) shows the page with a note, and `#/episode/9999-12-31` is Not found. "Resume from" takes 1 s to 86,400 s (`progress.set`): 0, 0:00, 2^53 and 99999999:00:00 get the page's own message and nothing is sent; -1 is not a time. A page size forced to 0, -1 or 2^53 by script, and follow settings forced to 2^53 or 0, are refused by Tidepool for real and said in place. Proof: `gui-details` step 22.
- **Core's words never reach the page.** `call()` used Core's `message` for a status the page had no words for, and `request()` the Host's `error` text; `fail()` put Tidepool's detail in a tooltip. Now an unknown status says "Tidepool couldn’t complete that, and nothing was changed." and a Host error (other than the lock, session and access-link answers, which have their own words) the same, or "Tidepool doesn’t allow this page to do that." for a 403; Core's and the Host's text reach neither the page nor a tooltip. Proof: `gui-details` step 23 (Core's `internal_error`, planted, on a page being opened, on a standing page and on a write; a Host 500 with Core's words in it). The browser test's raw-text pattern now also counts "App handler failed", "internal_error", "MCP request", "inputSchema" and "outputSchema" on every step that checks it.
- **Standing pages.** Must 2 above.

### User-Agent of the importer

- **From the code, before.** `dev/import-real-catalog.cjs` sent `Tidepool-import/1.0 (+<TIDEPOOL_CONTACT>)` with every request it made: MusicBrainz (`musicbrainz.org`), Wikidata (`query.wikidata.org`, `www.wikidata.org`), the English Wikipedia, NASA's three feeds (`www.nasa.gov`) and Hacker Public Radio's feed and episode pages (`hackerpublicradio.org`). Node's `fetch` follows a redirect with the same headers, and NASA's feeds redirect to `feeds.megaphone.fm`; a Hacker Public Radio episode page is requested at the link the feed gives, so the feed's content chooses its host. The contact could therefore reach a host outside the approved ones.
- **Now.** The contact is named only to `musicbrainz.org`, `query.wikidata.org`, `www.wikidata.org`, `en.wikipedia.org`, `www.nasa.gov`, `feeds.megaphone.fm` and `hackerpublicradio.org`; every other host gets `Tidepool-import/1.0`. A redirect is followed one hop at a time (`redirect: 'manual'`), so each hop's host decides. `TIDEPOOL_CONTACT` is refused if it holds `@` or a space. Business test "the importer names its contact URL …": each approved host, nine others (Spotify, two WBUR hosts, NPR's feeds, a US government host, two look-alike host names, Wikimedia Commons and a local address), and two redirects through a test `fetch` (NASA to megaphone.fm keeps the contact; a Hacker Public Radio link to another host loses it). The importer from its cache writes the same bytes, with 0 requests.
- **The picture tools** (`dev/collect-pictures.cjs`, `dev/pictures/originals.cjs`) are unchanged: they name `https://github.com/byshail` only to Wikimedia Commons and Wikidata and the image URLs the Commons API returns. The same business test checks that no other script under `dev/` fetches.
- **The 2026-12-14 cache.** Part of the cache the importer reads was not written by the importer, which reused those answers as they were and never fetched them: 46 of its 2,141 reads, the four feeds, ten Hacker Public Radio episode pages and 32 MusicBrainz answers (measured at `30064ff`; this sentence said "some MusicBrainz and Wikidata answers" at `25010a4`, but no Wikidata answer it reads was written by another script). The User-Agent those requests carried is not recorded, so it cannot be shown from code. The App README now says so.

### Layout result

**Unchanged: average 0.50 (0.5010; 0.500964 before rounding) over 14 scored pairs, status `pass`.** All 14 pairs were measured again twice, each time in one run with a freshly started Web Host into a scratch file: on the working tree before the package commit (port 8900), and on `e54905a` in a fresh clone (port 8903). Every fact of every pair is the same as committed, and `layout_compare.py --no-report` on the committed facts reproduces `layout-compare.txt` byte for byte. The `episode` pair's picture was taken again (`measure.py ... --only episode`), because it now shows "(required)"; `candidate.json` and `layout-compare.txt` are byte-identical, and `report/index.html` changes only in its build time.

### Merge with upstream `main` at that time

Not merged. `main` at `02a6c570` (upstream `main` on 2026-12-16) changes nothing under `apps/tidepool/`, `docs/validation/` or `runtime/` since the branch's last merge of `main` (`4d815e7`), and the branch's `runtime/` equals it. `git merge-tree --write-tree` of `e54905a` and `main` reports no conflict (tree `f52f7df`). On a scratch copy of that merged tree, the 54 business tests and the verifier (50 checks, the same package SHA-256) pass.

### Runs on the committed package

One set, on `e54905a` with a clean tree (Node v22.23.5), from a fresh clone:
- `node --test apps/tidepool/tests/business.test.cjs`: 54 of 54, including the size test. The same tests pass from a copy of `apps/tidepool/` alone, with only `PATH` and `LANG` set; `npm run example` passes there too.
- `node runtime/cli.cjs verify --app apps/tidepool`: 50 checks passed ([node22](tidepool/public-runtime.node22.json)).
- `examples/mcp-walkthrough.cjs`: 164 checks, 415 calls traced, none `internal_error` ([node22](tidepool/mcp-walkthrough.node22.json)).
- `examples/dataset-demo.cjs`: 302 checks, load request 1,909,708 bytes ([node22](tidepool/dataset-demo.node22.json)).
- `dev/coverage-report.cjs --json`: byte-identical to the committed [coverage.json](tidepool/coverage.json).
- `tests/realism.cjs`: 0 problems. `dev/check-pictures.cjs`: ok (267 of 937 artists with a portrait, 333 of 1,057 albums showing their artist's, all 8 shows with a photograph), also after `originals.cjs`.
- **Builders:** `build-contracts`, `build-fixtures`, `build-dataset`, `coverage-report --record-kinds`, the importer from its cache (`TIDEPOOL_CONTACT=https://github.com/byshail`) and `dev/pictures/originals.cjs` from its cache each leave the tree clean. Both caches ran with every network path blocked and made 0 requests.
- `tests/browser.cjs --channel chrome --port 8910`: PASS, 346 checks over 133 steps in 19 sequences, tree clean, 45 console entries and 0 unexpected, 0 record IDs, raw times, unzoned times, plural or stray findings, 13 lock retries logged (the planted refusals). Installed Google Chrome 159.0.8154.107 with Playwright 1.65.1 (installed outside the repository; the repository pins 1.56.1); its ten Hosts used ports 8910 to 8919. The steps added or changed in this revision are `gui-details` 20 to 25, W5-PLAN 5 (the loading check after a plan change) and the text of N-ROUTES 14 ([report and pictures](tidepool/evidence/)).
- Every package report (verifier, walkthrough, dataset demo, browser) carries the package SHA-256 `c35662f8…`. Historical: the same set passed on `3599948` (browser 329 checks over 127 steps, walkthrough 158 checks and 310 calls, 52 business tests).

### Load check

The check ran on the committed package `e54905a` (the fresh clone) with one page open in Chrome. Two Agent MCP clients read `history.list`, `catalog.search`, `family.get` and `notifications.list` back to back, starting 2 s before the page opened. The screen was checked every 0.5 s for the busy or load-error page, an error or warning status, or any Host or Core text ("App handler failed" and "internal_error" now included). Each run lasted 120 s, and the page's own 3 s check ran throughout.

| Run | Page requests | Refusals the page met | Retried | Busy / error / Host or Core text on screen | Client reads (lock refusals) |
| --- | ---: | --- | --- | --- | --- |
| idle, reloaded at 60 s | 113 | 1 (400, Core's lock) | 1 | 0 / 0 / 0 (127 checks) | 533 (2) |
| navigating every 4 s (22 page changes) | 149 | 2 (400 "Tool discovery failed"; 400, Core's lock) | 2 | 0 / 0 / 0 (173 checks) | 480 (4) |
| **Total** | **262** | **3** | **3** | **0** | **1,013 (6)** |

Historical: on `3599948` the same two runs gave 112 and 150 page requests, 2 refusals met and retried, 0 on screen.

**Not rerun:** Node 18 (not installed; its reports keep `f01de08`), the repository suite, the CI job reproduction and the independent base validator.

## Requirements added later on 2026-12-16 (package `30064ff`)

`30064ff` and its docs commit `22abb22` are superseded in this branch by `2cb04ac` ([below](#the-importers-user-agent-and-the-spotify-note-2026-12-16-package-2cb04ac)), which has the final figures; this section keeps those of `30064ff`. After `e54905a`, requirements were added from the audits of Tidepool, Turnrow and Kitewatch: an exception to the standing-page rule, so that a record gone elsewhere disappears; re-creating at one instant; a visible cue and an immediate tab title; panels closing on a click outside at phone width; a status line that is true only after a redraw; and no "invented" or "stand in" wording in any package text. This revision changes the package to `30064ff` (git tree of `apps/tidepool` `719300c3f3a3ed92076991bfb6a25a9143ef37fc`, package SHA-256 `53ec393bff4eed3efcf67b212511b12481e6e26501ebb3ba31f87589c496dd89`). It is two package commits: `338f53d` (the gone cases and re-creating at one instant, before the items from Kitewatch's audit arrived) and `30064ff`; `338f53d`, `e54905a` and `25010a4` are superseded in this branch. Besides the page, its browser test and the READMEs, this package adds a business test and changes wording in four generators, so two generated descriptions in `data/evaluation/dataset.json`, `examples/task-data/dataset.json`, `contribution/dataset.json` and `evidence/data/record-kinds.md` read "written for Tidepool". No tool, schema, business rule, error code, seed or picture changed.

### Each requirement and its proof

| Requirement | Before (`e54905a`) | Now (`30064ff`) | Proof |
| --- | --- | --- | --- |
| A record gone | Tidepool has no playlist delete. A playlist leaves a member's view when its owner leaves the plan, and a playlist made in the run is gone after Infra's `env.reset`. The re-read already showed Not found for the record's own `not_found`, but a quiet re-read left "Up to date." over Not found, and after a stale write the status line said "The page now shows the current state: check it, then try again." over Not found. | A re-read that finds the page's own record gone (the 3 s check, Refresh, or the read after a refused write) shows Not found with no "Up to date."; after a refused write the status line says "Something changed elsewhere and this item is no longer in Tidepool. Nothing was changed." Any other refusal on a standing page stays in place, another record's `not_found` included. | `gui-details` step 26: a separate Agent MCP session removes Noor, so her shared "After school" is `not_found` for Priya: Not found after one re-read, on Refresh, and after a save from a song's menu refused as stale; Back and Forward work; a planted `not_found` for the search under a playlist stays in place. Step 27: `env.reset` with a playlist made in the run open, the same three. `small-screen` step 13 repeats both at 390 px. |
| A true status line | A refusal's words were put on the status line before the page was read again, so "The page now shows the current state" appeared while the page still showed the old state. | While the page reads again the status line says "Something changed elsewhere. Reading the page again…"; the refusal's words appear only after the redraw, with no "Up to date." in between; if the read fails, the status line says so and the page stays as drawn. | `gui-details` step 29: an in-page observer of the status line and the render count during a save refused as stale. |
| A visible cue | Already met: a change of view inside a page that waits on a read (Show more, See all, a filter, Refresh) says "Loading…" on the status line and dims the page; a page change shows placeholders. | Unchanged; now checked. | `gui-details` step 29: History Show more and its filter, the Downloads filter and a Search tab each say "Loading…" at once. |
| The tab title at once | Already met: the tab names the destination's section, or only "Tidepool Audio" for an item not yet read, as soon as a page change starts; a gone record's page is titled "Not found – Tidepool Audio". Tidepool has no delete that redirects. | Unchanged. | `gui-details` step 5 (title while loading), steps 26 and 27 (Not found title). |
| Panels at phone width | Tidepool has no phone-only drawer or panel; every menu, chooser and confirmation is one modal dialog at every width. It closed on Escape but not on a click outside. | A click outside the dialog's box closes it without its action (a confirmation is cancelled), at every width. | `small-screen` step 12 at 390 px: the account menu by Escape and by a click outside, a song's menu and the Unfollow confirmation by a click outside; nothing is done, `aria-expanded` is false and the focus is back on the button. |
| Re-creating at one instant | Every cycle already worked: IDs come from a sequence, never the clock. | Proved. | Business test "create, delete and create again at one unchanged instant": 12 cycles (follow, a seeded follow, save, download, a playlist name three times, a song in a playlist, Up Next, played, a filter, invite with a declined answer, invite with an accepted answer and removal, a scheduled downgrade and its revoke), each three times at the fixture's clock, with the whole seed validated after every call. `gui-details` step 28: follow, unfollow and follow; save, remove and save an album; download, remove and download an episode (three downloads with their own IDs); "Rainy day" created twice; a song added, removed and added; 16 writes, the clock unchanged, no seed or internal answer. |
| Wording | The generators and the App README said the family's records are "invented"; comments said "stands in". | "Written for Tidepool" (and "appears in" for a person in a photograph) in the App README, `dev/build-fixtures.cjs`, `dev/build-dataset.cjs`, `dev/coverage-report.cjs`, `dev/catalog-text.cjs`, the picture tools, `tests/realism.cjs` and the browser test's step text, and in the generated files above. The word stays only in episode titles and notes that are content ("Re-inventing the light switch"), and in the browser test's check that the page never uses it. | `grep` over every text file in the package |

The App README's sentence about the 2026-12-14 cache is now measured: 46 of the 2,141 cached answers the importer reads were written by another script (the four feeds, ten Hacker Public Radio episode pages and 32 MusicBrainz answers); `e54905a`'s README said "some MusicBrainz and Wikidata answers".

### Layout result

**Unchanged: average 0.50 (0.5010; 0.500964 before rounding) over 14 scored pairs, status `pass`.** All 14 pairs were measured again on `30064ff` in a fresh clone, in one run with a freshly started Web Host (port 8903), into a scratch file: every fact of every pair is the same as committed, and `layout_compare.py --no-report` reproduces `layout-compare.txt` byte for byte. No layout file changed.

### Merge with upstream `main` at that time

Not merged. `main` at `02a6c570` changes nothing under `apps/tidepool/`, `docs/validation/` or `runtime/` since the branch's last merge of `main` (`4d815e7`), and the branch's `runtime/` equals it. `git merge-tree --write-tree` of `30064ff` and `main` reports no conflict (tree `52e5166`). On a scratch copy of that merged tree, the 55 business tests and the verifier (50 checks, the same package SHA-256) pass.

### Runs on the committed package

One set, on `30064ff` with a clean tree (Node v22.23.5), from a fresh clone:
- `node --test apps/tidepool/tests/business.test.cjs`: 55 of 55, including the size test. The same tests pass from a copy of `apps/tidepool/` alone, with only `PATH` and `LANG` set; `npm run example` passes there too.
- `node runtime/cli.cjs verify --app apps/tidepool`: 50 checks passed ([node22](tidepool/public-runtime.node22.json)).
- `examples/mcp-walkthrough.cjs`: 164 checks, 415 calls traced, none `internal_error` ([node22](tidepool/mcp-walkthrough.node22.json)).
- `examples/dataset-demo.cjs`: 302 checks, load request 1,909,732 bytes ([node22](tidepool/dataset-demo.node22.json)).
- `dev/coverage-report.cjs --json`: byte-identical to the committed [coverage.json](tidepool/coverage.json).
- `tests/realism.cjs`: 0 problems. `dev/check-pictures.cjs`: ok, also after `originals.cjs`.
- **Builders:** `build-contracts`, `build-fixtures`, `build-dataset`, `coverage-report --record-kinds` (written to `evidence/data/record-kinds.md`), the importer from its cache (`TIDEPOOL_CONTACT=https://github.com/byshail`) and `dev/pictures/originals.cjs` from its cache each leave the tree clean. Both caches ran with every network path blocked and made 0 requests.
- `tests/browser.cjs --channel chrome --port 8910`: PASS, 355 checks over 139 steps in 19 sequences, tree clean, 46 console entries and 0 unexpected, 0 record IDs, raw times, unzoned times, plural or stray findings, 13 lock retries logged. Installed Google Chrome 159.0.8154.107 with Playwright 1.65.1; ten Hosts on ports 8910 to 8919. The steps added or changed in this revision are `gui-details` 26 to 29 and `small-screen` 12 and 13 ([report and pictures](tidepool/evidence/)).
- Every package report (verifier, walkthrough, dataset demo, browser) carries the package SHA-256 `53ec393b…`. Historical: the same set passed on `e54905a` (browser 346 checks over 133 steps, 54 business tests, dataset demo 1,909,708 bytes).

### Load check

The check ran on the committed package `30064ff` (the fresh clone) with one page open in Chrome, in the same way as before: two Agent MCP clients reading back to back, the screen checked every 0.5 s for the busy or load-error page, an error or warning status, or any Host or Core text, two runs of 120 s.

| Run | Page requests | Refusals the page met | Retried | Busy / error / Host or Core text on screen | Client reads (lock refusals) |
| --- | ---: | --- | --- | --- | --- |
| idle, reloaded at 60 s | 113 | 2 (403 "Business operation not permitted"; 400, Core's lock) | 2 | 0 / 0 / 0 (122 checks) | 551 (2) |
| navigating every 4 s (23 page changes) | 154 | 5 (four 400 "MCP request timed out"; 400, Core's lock) | 5 | 0 / 0 / 0 (186 checks) | 485 (1) |
| **Total** | **267** | **7** | **7** | **0** | **1,036 (3)** |

Historical: on `e54905a` the same two runs gave 113 and 149 page requests, 3 refusals met and retried, 0 on screen.

**Not rerun:** Node 18 (not installed; its reports keep `f01de08`), the repository suite, the CI job reproduction and the independent base validator.

## The importer's User-Agent and the Spotify note (2026-12-16, package `2cb04ac`)

`2cb04ac` and its docs commit `c0184c0` are superseded in this branch by `8e7e7c2` ([below](#the-audits-nits-2026-12-16-package-8e7e7c2)), which has the final figures; this section keeps those of `2cb04ac`. Two changes followed `30064ff`: the importer's contact User-Agent goes only to Hacker Public Radio's feed, and a note on the Spotify fetches. This revision changes the package to `2cb04ac` (git tree of `apps/tidepool` `5a7783c72f552bc7c2582374d97efcfd505276ae`, package SHA-256 `f7df72731bbbf920b5752e31bff64dfcdf356f9c3bb8626724f12623cf506068`). It is two package commits: `af20ce2`, which gave the contact to any Hacker Public Radio `hpr_…rss.php` path, and `2cb04ac`, which gives it to the one feed the importer reads; `af20ce2`, `60c6d2c`, `30064ff` and `22abb22` are superseded in this branch. Only `dev/import-real-catalog.cjs`, its business test and the App README changed; no page, tool, schema, rule, seed, dataset or picture changed, so `gui/` and the layout evidence are identical to `30064ff`'s.

- **Hacker Public Radio: its feed only.** The importer names its contact URL in the User-Agent only to MusicBrainz, Wikidata, the English Wikipedia and the podcast feeds it reads: NASA's feeds (`www.nasa.gov/feeds/…`), `feeds.megaphone.fm`, where they redirect, and Hacker Public Radio's feed, matched by its exact address `https://hackerpublicradio.org/hpr_total_ogg_rss.php`. Hacker Public Radio's episode pages and other feeds, and any other page of a publisher's site, now get the generic `Tidepool-import/1.0`; at `e54905a` and `30064ff` its episode pages got the contact. The business test "the importer names its contact URL …" checks the feed, the episode pages, `about.html`, another Hacker Public Radio feed (`hpr_mp3_rss.php`) and a non-feed NASA page, and a redirect from an episode page. The importer from its cache writes the same bytes, with 0 requests.
- **Spotify.** On 2026-12-14 a separate script, not the importer, fetched three Spotify URLs once each (`www.spotify.com/us/premium/`, `/us/duo/` and `/robots.txt`); its User-Agent is not recorded, no committed fact comes from them except the `robots.txt` sentence in the layout README, and Tidepool's plan names and prices predate these fetches (in the seed since `4149b6c`).
- **The App README's load request** now reads 1,909,732 bytes, the figure the dataset demo measures since `30064ff`'s wording change (it still said 1,909,708).
- **Wording outside the package.** "invented" in the Not-claimed list below and in `index.json`, and "stands in for" in two rows of `evidence/reference-provenance.txt`, now read "written for Tidepool" and "kept in place of". The dated sections were reworded too: the synthetic catalogue of the #260 section and of 2026-12-06 is "written for Tidepool", the proposal's show and artist names in the Not-claimed list are "the proposal's own", and the User-Agent test's fake `fetch` is "a test `fetch`"; the old words remain only inside quotes of the rule or of old wording.
- **Browser test, aborted requests (the browser-test rule for aborted requests).** `tests/browser.cjs` has no `requestfailed` handler: it counts the page's console errors, and none of the seven full runs of 2026-12-16 logged a `net::ERR_ABORTED` entry for a reload or navigation, so nothing is counted as a file error.

### Runs on the committed package

One set, on `2cb04ac` with a clean tree (Node v22.23.5), from a fresh clone:
- `node --test apps/tidepool/tests/business.test.cjs`: 55 of 55, also from a copy of `apps/tidepool/` alone with only `PATH` and `LANG` set; `npm run example` passes there too.
- `node runtime/cli.cjs verify --app apps/tidepool`: 50 checks passed ([node22](tidepool/public-runtime.node22.json)).
- `examples/mcp-walkthrough.cjs`: 164 checks, 415 calls traced, none `internal_error` ([node22](tidepool/mcp-walkthrough.node22.json)).
- `examples/dataset-demo.cjs`: 302 checks, load request 1,909,732 bytes ([node22](tidepool/dataset-demo.node22.json)).
- `dev/coverage-report.cjs --json`: byte-identical to the committed [coverage.json](tidepool/coverage.json). `tests/realism.cjs`: 0 problems. `dev/check-pictures.cjs`: ok, also after `originals.cjs`.
- **Builders:** `build-contracts`, `build-fixtures`, `build-dataset`, `coverage-report --record-kinds` (written to `evidence/data/record-kinds.md`), the importer from its cache and `dev/pictures/originals.cjs` from its cache each leave the tree clean; both caches ran with every network path blocked and made 0 requests.
- `tests/browser.cjs --channel chrome --port 8910`: PASS, 355 checks over 139 steps in 19 sequences, tree clean, 45 console entries and 0 unexpected (none `ERR_ABORTED`), 0 record IDs, raw times, unzoned times, plural or stray findings, 13 lock retries logged ([report and pictures](tidepool/evidence/)).
- **Layout:** no page or layout file changed since `30064ff`, where all 14 pairs measured the same facts as committed: average 0.50 (0.500964 before rounding), status `pass`.
- **Merge:** not merged; `git merge-tree --write-tree` of `2cb04ac` and `main` at `02a6c570` reports no conflict (tree `cc74a3d`), and on a scratch copy of the merged tree the 55 business tests and the verifier (50 checks, the same package SHA-256) pass.
- Every package report carries the package SHA-256 `f7df7273…`. Historical: the same set passed on `af20ce2` (browser 355 checks over 139 steps; load check 112 and 150 page requests, 2 refusals retried, 0 on screen).

### Load check

On the committed package `2cb04ac` (the fresh clone), as before: two Agent MCP clients reading back to back, one page open in Chrome, the screen checked every 0.5 s, two runs of 120 s.

| Run | Page requests | Refusals the page met | Retried | Busy / error / Host or Core text on screen | Client reads (lock refusals) |
| --- | ---: | --- | --- | --- | --- |
| idle, reloaded at 60 s | 111 | 0 | - | 0 / 0 / 0 (122 checks) | 569 (3) |
| navigating every 4 s (18 page changes) | 138 | 6 (four 400 "MCP request timed out"; 400, Core's lock; 403 "Business operation not permitted") | 6 | 0 / 0 / 0 (143 checks) | 504 (4) |
| **Total** | **249** | **6** | **6** | **0** | **1,073 (7)** |

Historical: on `30064ff` the same two runs gave 113 and 154 page requests, 7 refusals met and retried, 0 on screen.

**Not rerun:** Node 18 (not installed; its reports keep `f01de08`), the repository suite, the CI job reproduction and the independent base validator.

## The audit's nits (2026-12-16, package `8e7e7c2`)

The independent audit of `30064ff` (docs `22abb22`) was READY with no must-fix and three nits; this revision answers them and confirms that every read goes through `refresh()`. It changes the package to `8e7e7c2` (git tree of `apps/tidepool` `64f420c12cdb65092b6e98890503d8e79c11ff66`, package SHA-256 `1ef056ced3f8d9c6b7cc1c10bacc6cc188e9e5dd646e137029bf70edaeb5983a`); `af20ce2`, `60c6d2c`, `2cb04ac` and `c0184c0` are superseded in this branch. The HPR rule is as committed in `2cb04ac` and unchanged: the importer names its contact URL only to `musicbrainz.org`, `query.wikidata.org`, `www.wikidata.org`, `en.wikipedia.org`, `feeds.megaphone.fm`, NASA's `/feeds/` paths on `www.nasa.gov`, and `https://hackerpublicradio.org/hpr_total_ogg_rss.php` by exact address.

| Nit | Before (`30064ff`) | Now (`8e7e7c2`) | Proof |
| --- | --- | --- | --- |
| "standing in" | Two picture-tool comments said the credited author is "standing in" the picture (`dev/pictures/screen.cjs`, `dev/pictures/originals.cjs`). | "appearing in". A sweep of every text file in the package for "stand in", "standing in" and "invented" finds only episode content (a story's "They invent the quietest drum", the real title "HPR4331: Re-inventing the light switch") and the browser test's own check that the page never uses the words. | `grep` |
| Writes in place | A write in place (Save album, Save settings) left "Up to date." on the status line over the dimmed page until the write's words. | While a write and its read run, the status line says "Saving…"; `refresh()` says nothing while a write runs, so the write's own words follow the redraw at once (also after Create playlist, Save details and a plan change). | `gui-details` step 30: an observer of the status line and `aria-busy` during Save album and Save settings sees "Saving…" while dimmed, never "Up to date.", then "Saved “…” to Your Library." and "Settings for … saved.". |
| A count of one in an MCP refusal | `plan.confirm_change` refused with "The Individual plan allows 1 members". | "allows 1 member" (and "1 member or open invitation" for the family's count). A sweep of every message in `src/` for a count followed by a plural noun found no other slip. | Business test of the plan change: the Individual plan's refusal says "allows 1 member;" and never "1 members". |

**Reads outside `refresh()`.** Every read in `gui/src/app.js` is made by a view that `refresh()` draws, by `refresh()` itself, by the background check (`poll()`, which draws nothing until it calls `refresh()`), or when the page starts. No button, search box or dialog reads on its own: the "Add songs" search, the History filter, every Show more and See all set a choice and call `refresh()` on the same address, which keeps the page as drawn, dims it and says "Loading…" (`gui-details` step 29), and the menus and choosers open on data the page has already read. No change was needed.

### Layout result

**Unchanged: average 0.50 (0.5010; 0.500964 before rounding) over 14 scored pairs, status `pass`.** The page changed only while a write runs; all 14 pairs were measured again on `8e7e7c2` in a fresh clone, in one run with a freshly started Web Host (port 8903), into a scratch file: every fact of every pair is the same as committed, and `layout_compare.py --no-report` reproduces `layout-compare.txt` byte for byte.

### Runs on the committed package

One set, on `8e7e7c2` with a clean tree (Node v22.23.5), from a fresh clone:
- `node --test apps/tidepool/tests/business.test.cjs`: 55 of 55, also from a copy of `apps/tidepool/` alone with only `PATH` and `LANG` set; `npm run example` passes there too.
- `node runtime/cli.cjs verify --app apps/tidepool`: 50 checks passed ([node22](tidepool/public-runtime.node22.json)).
- `examples/mcp-walkthrough.cjs`: 164 checks, 415 calls traced, none `internal_error` ([node22](tidepool/mcp-walkthrough.node22.json)).
- `examples/dataset-demo.cjs`: 302 checks, load request 1,909,732 bytes ([node22](tidepool/dataset-demo.node22.json)).
- `dev/coverage-report.cjs --json`: byte-identical to the committed [coverage.json](tidepool/coverage.json). `tests/realism.cjs`: 0 problems. `dev/check-pictures.cjs`: ok, also after `originals.cjs`.
- **Builders:** `build-contracts`, `build-fixtures`, `build-dataset`, `coverage-report --record-kinds` (written to `evidence/data/record-kinds.md`), the importer from its cache and `dev/pictures/originals.cjs` from its cache each leave the tree clean; both caches ran with every network path blocked and made 0 requests.
- `tests/browser.cjs --channel chrome --port 8910`: PASS, 356 checks over 140 steps in 19 sequences, tree clean, 46 console entries and 0 unexpected (none `ERR_ABORTED`), 0 record IDs, raw times, unzoned times, plural or stray findings, 13 lock retries logged ([report and pictures](tidepool/evidence/)).
- **Merge:** not merged; `git merge-tree --write-tree` of `8e7e7c2` and `main` at `02a6c570` reports no conflict (tree `ed3a544`), and on a scratch copy of the merged tree the 55 business tests and the verifier (50 checks, the same package SHA-256) pass.
- Every package report carries the package SHA-256 `1ef056ce…`. Historical: the same set passed on `2cb04ac` (browser 355 checks over 139 steps).

### Load check

On the committed package `8e7e7c2` (the fresh clone), as before: two Agent MCP clients reading back to back, one page open in Chrome, the screen checked every 0.5 s, two runs of 120 s.

| Run | Page requests | Refusals the page met | Retried | Busy / error / Host or Core text on screen | Client reads (lock refusals) |
| --- | ---: | --- | --- | --- | --- |
| idle, reloaded at 60 s | 112 | 0 | - | 0 / 0 / 0 (128 checks) | 553 (2) |
| navigating every 4 s (22 page changes) | 140 | 2 (400, Core's lock; 403 "Business operation not permitted") | 2 | 0 / 0 / 0 (173 checks) | 514 (2) |
| **Total** | **252** | **2** | **2** | **0** | **1,067 (4)** |

Historical: on `2cb04ac` the same two runs gave 111 and 138 page requests, 6 refusals met and retried, 0 on screen.

**Not rerun:** Node 18 (not installed; its reports keep `f01de08`), the repository suite, the CI job reproduction and the independent base validator.

## Re-review of 2026-12-17 (package `b29e5d4`)

Superseded in this branch by `3795d3b` ([below](#audit-of-the-re-review-revision-2026-12-18-package-3795d3b)), which keeps every change of this section and fixes a fault an independent audit found.

The re-review of `156eeb47` (2026-12-17) asked for seven changes; this revision makes them. It changes the package to `b29e5d4` (git tree of `apps/tidepool` `513ca16645ffc357eac65de7a0683185b1db55a6`, package SHA-256 `6b2d52d8fcf39d9e60c6a619bc9003db639d54b167174010ab5b4a3a6164afe3`); `8e7e7c2` and its docs commits `6130350` and `9560cad` are superseded in this branch.

| Point | Before (`8e7e7c2`) | Now (`b29e5d4`) | Proof |
| --- | --- | --- | --- |
| Favicon | Chrome asked for `/favicon.ico` on every page and got a 404; the browser test exempted it. | The page links its own icon, `/favicon.svg` (`gui/icon.svg`, the Tidepool mark: a sea-green disc with a deep and a coral circle, declared as the web extension's `icon`); the exemption is gone. | Browser test: the icon loads (200, `image/svg+xml`) and no request for a favicon fails on any route; 0 unexpected console entries. |
| A malformed link | Already handled since `fd15bda`: `route()` catches `decodeURIComponent`'s error and shows Not found. | Unchanged. | The `gui-details` sequence, steps 1 and 2: a malformed address opened directly in a new tab, and followed from an open page. |
| The session page's words | "This page's access link is no longer valid. Open the link the Host printed." | "Your session has ended. Open Tidepool again from your link." (heading "Session ended", tab "Session ended – Tidepool Audio"). No other text a person can read names the Host, an access link, a printed link, Core, MCP, a tool, a seed, a fixture or synthetic data. | Browser test (an expired session, a restarted Host); a sweep of every string in `gui/src/app.js`, `gui/src/view.js` and `gui/index.html`. |
| Pictures: drawn tiles | 670 of 937 artists had no free portrait and showed their initials, as did their albums. | Only artists with a licensed Commons photograph are in the catalogue: 267 artists, 333 releases and 1,425 tracks, each artist and album with a picture. The *Halcyon Tramline* and *Kestrel Junction* parts moved from Floating Points and Turnpike Troubadours (no free portrait) to Bonobo and Olivia Dean, from the same snapshot (no download), so that every artist and album has a licensed picture. | `dev/check-pictures.cjs`: 267 of 267 artists, 333 of 333 albums. Browser test: `.cover.blank` counts 0 on each of the 29 pages it visits by link, and on Home. Business test: no session, play, save, download or playlist entry uses a release before its release day. |
| Slow loading | A page read its rows one by one: a playlist cover read up to 12 songs, a show page the notes of 20 episodes, the artist page each album. | Each list carries what its rows show (additive output fields; see the table below), so a page opens with one read per list and none per row; the side lists are read again only when the family's version changed. | Browser test: Home reloaded and eight pages opened, each tool read at most once and no side list read again; the timings below. |
| Show and episode text | A template line on every real episode ("Episode 447 of Houston We Have a Podcast, published Dec 4, 2026; 28 minutes.") and on every real show. | The feed's own channel description and item text, as plain text (HTML removed; every sentence holding a link, an e-mail address, a social handle or a phone number left out whole; cut at a sentence end at 600 characters), under each feed's own statement: NASA's three feeds name NASA (public domain in the United States), Hacker Public Radio's names CC BY-SA 4.0 and its text stays CC BY-SA 4.0, credited to each episode's host. 13 of Hacker Public Radio's items have no text left (only links) and show no notes. Each real show credits its feed and licence on its page, under its episodes' notes and on the Credits page; `gui/public/img/credits.json` lists the credits under `texts`. | Business test (feed text on every real show, no template line, no markup, link or address); the browser test checks every block of feed text on the pages it visits for markup, entities, links, e-mail addresses and phone numbers (821 scanned, 0 found). |
| Season numbers | Curious Universe's episodes showed "Episode 5" in several seasons. | The feed's `itunes:season` is kept where the feed numbers its episodes within more than one season (Curious Universe): "S12 E5"; elsewhere "Episode N" (Houston's items all say season 1). No label repeats within a show. | Business test over the fixture and the dataset; browser test: every real show's whole list, no repeated label. |

**Numbering (found while checking the seasons).** Houston We Have a Podcast's `itunes:episode` disagrees with the number its own notes state on six items in the window: five repeat the number of the item before (368, 373, 390, 393, 404) and one carries 374 where its notes say 376. Those six take the stated number (`ep-fieldnotes-037` 369, `-042` 374, `-044` 376, `-060` 392, `-062` 394, `-073` 405); both numbers are the feed's own, and `coverage.json` (`number_from_notes`) records each of them.

**New output fields** (all additive; no input changed): `playlists.list` and `playlists.get` give each playlist's `cover_album_ids`, and each playlist entry its `artist_id`, `album_id` and `album_title`; `library.list` rows give `artist_id`, `album_id`, `album_title`, `duration_s` and `clean_version_id`; `progress.get` rows give `show_title`; `shows.get_episodes` gives each episode's `notes`; every episode view gives `season`; `upnext.get` entries give `show_id`, `number`, `season` and `published_at`; an artist gives `popular_tracks`; `follows.list` gives each show's `latest_episodes`. An episode record may carry `season` and `host`; its `notes` may be empty.

**Real share by month.** Real dated records alone outnumber synthetic ones in 8 of 24 months (10 counting the mixed ones), and no longer in 16: 2025-01, 2025-04, 2025-05, 2025-08, 2025-09, 2026-01, 2026-02, 2026-03, 2026-04, 2026-05, 2026-06, 2026-07, 2026-08, 2026-09, 2026-10, 2026-11. Until this revision real records alone led every month by at least 1.10 times; that no longer holds, because only artists with a licensed Commons photograph are kept, so that every artist and album shows a picture, which leaves fewer releases in each month, while the family's own history, private and synthetic by design, is unchanged. Each public kind's own real-or-mixed share, in the env-real-data skill's framing (an advisory default of 80% per public kind from its collection month): artists 100%, tracks 100%, every release real, shows 50% (four shows play parts no public-domain or CC BY / CC BY-SA feed can play), episodes at or above 80% in 19 of 24 months ([coverage.json](tidepool/coverage.json), `real_share.public_kinds`).

**Load times** (headless Chrome, 1360 × 900, a fresh Host; seconds until the page's first finished render, and its requests):

| Page | At `156eeb47` (reviewed) | At `8e7e7c2` | At `b29e5d4` |
| --- | ---: | ---: | ---: |
| Cold open (Home, from the access link) | 12.2 s, 46 | 10.9 s, 46 | 1.4 s, 8 |
| Reload Home | 12.1 s, 46 | 10.7 s, 46 | 1.3 s, 8 |
| A show page (Hacker Public Radio), opened from another page | 7.8 s, 30 | 6.1 s, 26 | 1.1 s, 6 |
| A show page, cold open | 17.2 s, 67 | – | 1.8 s, 11 |
| "See all": its first 200 episodes | 8.0 s, 30 | 1.5 s, 6 | 1.1 s, 6 |
| "See all" to the last of 495 episodes | 24.5 s, 93 | – | 3.9 s, 21 |
| Artist page | 3.3 s, 13 | 2.1 s, 9 | 0.4 s, 2 |
| Playlist page | 3.1 s, 12 | 1.9 s, 8 | 0.4 s, 2 |
| Up Next | 3.6 s, 14 | 2.4 s, 10 | 0.5 s, 3 |
| Notifications | 2.8 s, 11 | 1.6 s, 7 | 0.5 s, 3 |
| History | 2.5 s, 10 | 1.4 s, 6 | 0.7 s, 4 |
| History, Show more | 2.8 s, 11 | 1.7 s, 7 | 0.9 s, 5 |
| Album page | 2.0 s, 8 | 1.0 s, 4 | 0.7 s, 4 |

Each figure is one run on a machine shared with other work, so the request count is the steadier measure. At `156eeb47` every page change also read the tool list and the side lists again; `8e7e7c2` already read those only when the family's version changed. "See all" reads the pages already shown again on each "Show more" (one list read per page, none per row), as the rule for stale reads asks.

### Layout result

**Passes: average 0.50 (0.501007 before rounding) over 14 scored pairs, status `pass`.** All 14 pairs were measured again on the package of this revision, in one run with a freshly started Web Host (port 8905), into `apps/tidepool/evidence/layout/`: `episode` 0.4276 to 0.4328 (the feed's notes and their credit), `playlist` 0.5387 to 0.5341 (its rows carry their albums, and the catalogue holds only pictured artists); the other twelve scores are unchanged (0.500964 before). Measured once more on `b29e5d4` from the fresh archive: 0 facts differ on 14 pairs, and `layout_compare.py --no-report` reproduces `layout-compare.txt` byte for byte.

### Runs on the committed package

One set, on `b29e5d4` with a clean package tree (Node v22.23.5):
- `node --test apps/tidepool/tests/business.test.cjs`: 57 of 57, also from a copy of `apps/tidepool/` alone with only `PATH` and `LANG` set; `npm run example` passes there too.
- `node runtime/cli.cjs verify --app apps/tidepool`: 50 checks passed ([node22](tidepool/public-runtime.node22.json)).
- `examples/mcp-walkthrough.cjs`: 164 checks, 415 calls traced, none `internal_error` ([node22](tidepool/mcp-walkthrough.node22.json)).
- `examples/dataset-demo.cjs`: 160 checks, load request 1,399,214 bytes ([node22](tidepool/dataset-demo.node22.json)).
- `dev/coverage-report.cjs --json`: the committed [coverage.json](tidepool/coverage.json). `tests/realism.cjs`: 0 problems. `dev/check-pictures.cjs`: ok (267 of 267 artists, 333 of 333 albums), also after `originals.cjs`.
- **Builders:** `build-contracts`, `build-fixtures`, `build-dataset`, `coverage-report --record-kinds` (written to `evidence/data/record-kinds.md`), the importer from its cache and `dev/pictures/originals.cjs` from its cache each leave the package unchanged; both caches ran with every network path blocked and made 0 requests.
- `tests/browser.cjs --channel chrome --port 8910`, from a fresh `git archive` of `b29e5d4`: PASS, 384 checks over 155 steps in 20 sequences, 28 console entries and 0 unexpected (none `ERR_ABORTED`), 0 record IDs, raw times, unzoned times, plural or stray findings, 821 blocks of feed text scanned with 0 findings, 13 lock retries logged ([report and pictures](tidepool/evidence/)). The archive has no git metadata, so the report's `package_commit` and `package_tree_clean` are null; its package SHA-256 is this commit's.
- **CI job:** `node runtime/ci/verify-submissions.cjs . <out> 2fab224d1a6fe66cf64ad4e5c1882ff47be5335a`: `tidepool: PASS`, selection `{"full": false, "ids": ["tidepool"]}`.
- **Merge:** not merged; `git merge-tree --write-tree` of `b29e5d4` and `main` at `2fab224d` reports no conflict (tree `9b8077f`), and on a scratch copy of the merged tree the 57 business tests and the verifier (50 checks, the same package SHA-256) pass.
- Every package report carries the package SHA-256 `6b2d52d8…`.

### Load check

On the committed package `b29e5d4` (the fresh archive), as before: two Agent MCP clients reading back to back, one page open in Chrome, the screen checked every 0.5 s, two runs of 120 s.

| Run | Page requests | Refusals the page met | Retried | Busy / error / Host or Core text on screen | Client reads (lock refusals) |
| --- | ---: | --- | --- | --- | --- |
| idle, reloaded at 60 s | 52 | 0 | - | 0 / 0 / 0 (217 checks) | 929 (0) |
| navigating every 4 s (29 page changes) | 110 | 0 | - | 0 / 0 / 0 (229 checks) | 853 (0) |
| **Total** | **162** | **0** | **-** | **0** | **1,782 (0)** |

Historical: on `8e7e7c2` the same two runs gave 112 and 140 page requests (a page then read its rows one by one), 2 refusals met and retried, 0 on screen.

**Not rerun:** Node 18 (not installed; its reports keep `f01de08`), the repository suite and the independent base validator.

## Audit of the re-review revision (2026-12-18, package `3795d3b`)

Superseded in this branch by `7cc7524` ([below](#pending-writes-and-late-reads-2026-12-18-to-2026-12-19-package-7cc7524)), which keeps every change of this section and completes the rules for a write in progress.

An independent audit of `b29e5d4` (docs `c27d3a0`) found every change of the re-review in place and one fault that predates it: a write in progress could be covered by "Up to date.", and a refusal of a stale write could go unsaid. This revision fixes it and the audit's notes on the documents. It changes the package to `3795d3b` (git tree of `apps/tidepool` `c7272f007a16df6d76d4a39dc161e6c818dffd14`, package SHA-256 `8afca229a013421163fd0d58fe8b2eef0096a9776ec27a3f040482eacb5bd4b2`); `b29e5d4` and its docs commit `c27d3a0` are superseded in this branch. Data, tools and pictures are unchanged: the seeds, `coverage.json` and the layout facts are the same.

| Point | Before (`b29e5d4`) | Now (`3795d3b`) | Proof |
| --- | --- | --- | --- |
| A write in progress | With a write held 5 s (Save album, Follow, an Up Next move), the header ↻ Refresh or a link said "Loading…" and then "Up to date." with `aria-busy` false and the write controls enabled for about 2.5 s while the write was still pending: `refresh()` had no busy guard, said "Up to date." without checking the write, and its `finally` released the page; the header Refresh and the links were not write controls. | The page's busy state comes from two facts, a write pending and a read of the page in flight, and is released only when both have finished, whichever finishes last (`controls()`). While a write is pending the status line keeps "Saving…", no read says "Loading…" or "Up to date.", every `[data-write]` control stays disabled and the header Refresh is disabled (the ⋯ menus were not yet held with them, and a click replayed by an automated browser once the write was done could still follow; both are fixed [below](#pending-writes-and-late-reads-2026-12-18-to-2026-12-19-package-7cc7524)). A link followed meanwhile changes the page but not the status line or the busy state, and the write's own words are said once it has finished, on the page then shown. The 3 s background check waits while a write runs and never changes the status line or releases the page. | `busy-writes` steps 1 to 4 (step 3 at 390 px): every 20 ms sample from the click to the write's words is busy, says "Saving…", has every write control and Refresh disabled and never "Up to date.", over about 5.5 to 10 s each; then the write's own words ("Saved “Women in Music, Pt. III” to Your Library."), also on History after its link was followed; and with a change made elsewhere while the write's answer is held (the background check's case). |
| A stale refusal and a newer read | An Unfollow refused as stale read the page again; a Refresh during that read superseded it, and the refusal was never said. One frame also showed "Loading…" with `aria-busy` false and enabled controls. | The header Refresh is disabled while the write and its read run. When a link is followed during that read, the refusal is said once the newer read has drawn its page (`reread()` waits for every read of the page to finish), never dropped and never followed by "Up to date."; only an ended session's calm page takes its place. | `busy-writes` step 5: "Reading the page again…" held 3 s, the History link followed, then "Something changed since this page was loaded …" on History; busy until then, no write control enabled while a read is in flight. |
| The picture check's words | `dev/check-pictures.cjs` printed "the rest show initials" with 267 of 267 artists pictured. | It says that only when some artist has no portrait. | `dev/check-pictures.cjs`: "ok: 267 of 267 artists have a portrait (4123250 bytes), 333 of 333 albums …". |

**The favicon and the content policy.** The page's icon is served by the runtime's web icon route (the web extension's `icon` in `contribution/gui.json`, served at `/favicon.svg` from the App's own `gui/icon.svg`); the content policy's `svg: "disabled"` governs the page's content (records and pictures), which holds no SVG.

**All records.** The delivered dataset holds 4,383 records counted by kind (each record once, every track included): 1,331 real, 1,350 mixed and 1,702 synthetic, 61.2% real or mixed and 30.4% real only ([coverage.json](tidepool/coverage.json), `real_share.all_records`; `dataset.json` counts 3,541 records the way the fixture counts them).

**Documents.** The dated sections' "Merge with current `main`" headings now read "Merge with upstream `main` at that time", the historical note on the #260 dataset gives today's figures beside that day's, and the remaining old base `02a6c570` is named only in dated sections.

### Layout result

**Unchanged: average 0.50 (0.501007 before rounding) over 14 scored pairs, status `pass`.** The change touches only what the page says and disables while a write runs; all 14 pairs were measured again on `3795d3b` from a fresh `git archive`, with a freshly started Web Host (port 8905): every fact of every pair is the same as committed, and `layout_compare.py --no-report` reproduces `layout-compare.txt` byte for byte.

### Runs on the committed package

One set, on `3795d3b` with a clean package tree (Node v22.23.5):
- `node --test apps/tidepool/tests/business.test.cjs`: 57 of 57, also from a copy of `apps/tidepool/` alone with only `PATH` and `LANG` set; `npm run example` passes there too.
- `node runtime/cli.cjs verify --app apps/tidepool`: 50 checks passed ([node22](tidepool/public-runtime.node22.json)).
- `examples/mcp-walkthrough.cjs`: 164 checks, 415 calls traced, none `internal_error` ([node22](tidepool/mcp-walkthrough.node22.json)).
- `examples/dataset-demo.cjs`: 160 checks, load request 1,399,214 bytes ([node22](tidepool/dataset-demo.node22.json)).
- `dev/coverage-report.cjs --json`: byte-identical to the committed [coverage.json](tidepool/coverage.json). `tests/realism.cjs`: 0 problems. `dev/check-pictures.cjs`: ok (267 of 267 artists, 333 of 333 albums), also after `originals.cjs`.
- **Builders:** `build-contracts`, `build-fixtures`, `build-dataset`, `coverage-report --record-kinds`, the importer from its cache and `dev/pictures/originals.cjs` from its cache each leave the package unchanged; both caches ran with every network path blocked and made 0 requests.
- `tests/browser.cjs --channel chrome --port 8910`, from a fresh `git archive` of `3795d3b`: PASS, 389 checks over 160 steps in 21 sequences, 28 console entries and 0 unexpected (none `ERR_ABORTED`), 0 record IDs, raw times, unzoned times, plural or stray findings, 821 blocks of feed text scanned with 0 findings, 13 lock retries logged ([report and pictures](tidepool/evidence/)). The archive has no git metadata, so the report's `package_commit` and `package_tree_clean` are null; its package SHA-256 is this commit's.
- **CI job:** `node runtime/ci/verify-submissions.cjs . <out> 2fab224d1a6fe66cf64ad4e5c1882ff47be5335a`: `tidepool: PASS`, selection `{"full": false, "ids": ["tidepool"]}`.
- **Merge:** not merged; `git merge-tree --write-tree` of `3795d3b` and `main` at `2fab224d` reports no conflict (tree `8b6a886`), and on a scratch copy of the merged tree the 57 business tests and the verifier (50 checks, the same package SHA-256) pass.
- Every package report carries the package SHA-256 `8afca229…`.

### Load check

On the committed package `3795d3b` (the fresh archive), as before: two Agent MCP clients reading back to back, one page open in Chrome, the screen checked every 0.5 s, two runs of 120 s.

| Run | Page requests | Refusals the page met | Retried | Busy / error / Host or Core text on screen | Client reads (lock refusals) |
| --- | ---: | --- | --- | --- | --- |
| idle, reloaded at 60 s | 52 | 0 | - | 0 / 0 / 0 (219 checks) | 819 (0) |
| navigating every 4 s (29 page changes) | 110 | 1 (403, Core's lock) | 1 | 0 / 0 / 0 (228 checks) | 741 (1) |
| **Total** | **162** | **1** | **1** | **0** | **1,560 (1)** |

Historical: on `b29e5d4` the same two runs gave 52 and 110 page requests, 0 refusals, 0 on screen.

**Not rerun:** Node 18 (not installed; its reports keep `f01de08`), the repository suite and the independent base validator.

## Pending writes and late reads (2026-12-18 to 2026-12-19, package `7cc7524`)

Superseded in this branch by `b8544c5` ([below](#re-review-of-2026-12-20-package-b8544c5)), which keeps every change of this section.

Independent audits of `3795d3b` (docs `20ecd67`) and of each code commit after it found the page's rules for a write in progress incomplete: a click on the held Refresh replayed by an automated browser, the ⋯ menus, form fields, a session ending during a write, late answers of the 3 s check, and reads overtaken by newer ones. This revision completes those rules in six code commits, each audited before the next:
- `6186f0c`: the header Refresh is held during a write without being marked disabled, plus the audit's race cases in the browser test;
- `6f3e065`: the ⋯ menu openers are held with the write buttons;
- `a1b703a`: every control that can start a write is held, form fields are locked, the session's end is drawn at once, late background answers are ignored, and a stale refusal stays through a Refresh;
- `a335c7c` and `dd91a50`: two fixes to one browser step (the late 3 s check), no change to the page;
- `b886ae4`: a read overtaken by a newer one paints nothing, and each confirmation answers from its own buttons;
- `7cc7524`: the same holds on a read's error path.

The package is now `7cc7524` (git tree of `apps/tidepool` `da76a9c00b36e885c23c3b939fa70f204eeea3ab`, package SHA-256 `14fcb3055f100237de949739b0f2e68d74dce76436f1aea9c07c24c88ab17e73`). `3795d3b` and its docs commit `20ecd67` are superseded in this branch, and so are `6186f0c`, `6f3e065`, `a1b703a`, `a335c7c`, `dd91a50` and `b886ae4`, which have no docs commit of their own. Data, tools and pictures are unchanged: the seeds, `coverage.json` and the layout facts are the same.

### What the page does while a write is pending

| Point | Before (`3795d3b`) | Now (`7cc7524`) |
| --- | --- | --- |
| The header Refresh | Disabled with the `disabled` attribute. An automated browser waits for a disabled button and clicks it once it is enabled, so a click made while a stale write's page read again landed just after its refusal, and that Refresh's "Up to date." replaced it. | Held while a write is pending: dimmed and marked `aria-disabled="true"`, and a click, Enter or Space on it does nothing. Nothing is held back to be replayed. |
| Controls that can start a write | Only the `[data-write]` buttons were disabled. The ⋯ menus still opened, with their write items enabled, and a choice made there during a write was dropped without a word; a second Move down right after the first was lost. | While the page is busy, every control that can start a write is disabled, wherever it sits: the write buttons, the ⋯ menu openers, and in the dialog the menu's write items, a confirmation's confirming button and the device and playlist choices. A disabled control in the page is dimmed with the page. |
| Form fields | A form's fields stayed editable while its write ran, and what was typed then was dropped by the redraw. | The fields of a form that writes are locked while the page is busy and given back after; a field that is read-only anyway stays so. |
| A write asked for while another is pending | `write()` returned without a word. No caller took that for done, but nothing said it. | Every control that could ask is disabled. As a safeguard, a form says "Still saving the previous change. Nothing else was sent; try again when it is done." in its own line, and the status line keeps "Saving…". Every Tidepool dialog closes before its write starts, so none sits open during one. |
| The session ending during a write | The write's 401 put "Your session has ended…" on the status line, and the page before it was released, with Follow enabled, for up to 3 s until the background check drew the calm page. | The calm "Session ended" page is drawn at once, while the page is still busy, and no read still in flight paints after it. |
| A late answer of the 3 s check | An answer older than a write that started after it was sent set off a re-read and a redraw in place. | It is ignored, as is an answer older than the page. A background re-read drops its answers too when a write has started since it began, so the page's version never moves back. |
| A refusal of a stale write, then Refresh | A Refresh of the same page said "Loading…" and "Up to date." over the refusal. | The page is read again under the refusal, which stays until the next write or another page. |
| A read overtaken by a newer one | A view painted when its reads answered, even after a newer read had started. A show page whose read answered late was painted over History under History's address. A background re-read whose answer came late painted an older playlist, and its Not found page could paint while a write was pending. | A view paints only while its read is still current: no newer read has started and, for a background read, no write has started since. This holds on every path that paints, the view's Not found and error pages and the sidebar included. |
| Two quick confirmations | A confirmation was answered from the shared dialog's close event. Two Enters 2–3 ms apart on the confirming button opened a second confirmation, which took the first one's close and dropped the confirmed write. | Each confirmation answers from its own buttons. Escape or a click outside still cancels it, and a page change drops it without an answer. |

### Browser steps for this revision, and the code each fails on

The `busy-writes` sequence samples the page every 20 ms. Each sample records `aria-busy`, the status line, the address, the page's heading and tab title, whether the header Refresh is held, and whether any control that can start a write is enabled. Planted delays hold a write for 4 to 6 s and a read for 1.5 to 4 s. To check that a step fails on earlier code, the test was run against the page code of the earlier commit (a scratch copy, with the checks recorded instead of stopping the run), or the same sequence was run as a standalone probe on a Web Host.

| Step | What it does | Fails on | Why there |
| --- | --- | --- | --- |
| 1 | Save held 4 s; a forced click, Enter and Space on the header Refresh | `6f3e065` and earlier | The Refresh is not marked `aria-disabled`. |
| 2, 3 | Save held; the History link followed, at 1360 and 390 px | `b29e5d4` (written for `3795d3b`), and `6f3e065` with the stricter samples | The page is released and says "Up to date." during the write; later, the Refresh is held without `aria-disabled`. |
| 4 | Save's answer held 5 s while a separate session's change meets the 3 s check | `b29e5d4`, and `6f3e065` with the stricter samples | The same. |
| 5 | A stale Unfollow; the History link followed while the page reads again | `b29e5d4`, and `6f3e065` with the stricter samples | The refusal is never said. |
| 6 to 16 | On the show page (Unfollow), a playlist (Move down) and Up Next (Move down): the header Refresh during a held write, a link during it, and the header Refresh during a stale write's read, then a Refresh after the refusal. Up Next's Refresh cases also at 390 px | All on `6f3e065`; the Refresh during a stale write's read also on `3795d3b` | On `6f3e065` the Refresh is held without `aria-disabled`, and a Refresh after the refusal replaces it with "Up to date.". On `3795d3b` a Refresh replayed once the write is done says "Up to date." over the refusal. The cases with a Refresh or a link during a held write pass on `3795d3b`, which already kept the page busy; they carry that rule to the show page, a playlist and Up Next. |
| 17 | A ⋯ tried during a held Move down | `3795d3b`, and `6f3e065` with the stricter samples | The ⋯ opens during the write, and the choice is dropped without a word; later, the Refresh is held without `aria-disabled`. |
| 18 | Two Move downs from different rows 0.5 s apart, at normal speed | Not run on earlier code | It cannot fail on `6f3e065`, which already holds the ⋯ openers during a write: the click on the dimmed ⋯ does nothing, and the second Move down runs once the first is done. It guards the case found on `3795d3b`, where an audit lost the second Move down in 6 of 6 tries at this pace. |
| 19 | A playlist's settings form held 5 s while saving; typing, a forced second Save and Enter; the name read back over MCP | `6f3e065` | The form's fields are not locked, and the typed text goes into the name field. |
| 20 | The 3 s check's answer made before a Save, let through after the Save's words | `6f3e065` | A quiet re-read and redraw follow the late answer, which is a revision older than the page. |
| 21 | Hacker Public Radio's episode read held 4 s; History followed 0.3 s later | `dd91a50` | The show page is painted over History, under History's address and tab. |
| 22 | A background re-read of a playlist held 4 s; History followed meanwhile | `dd91a50` | The playlist is painted over History. |
| 23 | A background re-read answering "not found" 4 s late while a Move down is held 6 s | `b886ae4` (by probe: about 2.6 s of Not found frames during the write) | The Not found page is painted while the write is pending. On `7cc7524` there is none; the move is refused as stale, because the page was behind the separate session's change, and the page reads again. |
| 24 | A Refresh with reads held 1.5 s; a write clicked as soon as the page has redrawn | `6f3e065`, with the stricter samples | The show's settings fields stay enabled while the Refresh reads. The case itself, the audit's first race case, passed on `3795d3b`: the step keeps it passing. |

The restart sequence ends with a session ended during a held write: an Up Next move held while the Host is restarted. It fails on `6f3e065`, where the page sits released under "Your session has ended…" until the next check. The confirmation fix has no browser step. A standalone probe pressed Enter twice, 2–3 ms apart, on the focused confirming button of an Unfollow: on `dd91a50` the write was lost in 3 of 3 tries; on `b886ae4` and later it was sent and said in 3 of 3.

### Layout result

**Unchanged: average 0.50 (0.501007 before rounding) over 14 scored pairs, status `pass`.** The changes touch only what the page holds and dims while a write or read runs. All 14 pairs were measured again on `7cc7524` from a fresh `git archive`, with a freshly started Web Host (port 8905): every fact of every pair is the same as committed, and `layout_compare.py --no-report` reproduces `layout-compare.txt` byte for byte.

### Runs on the committed package

One set, on `7cc7524` with a clean package tree (Node v22.23.5):
- `node --test apps/tidepool/tests/business.test.cjs`: 57 of 57, also from a copy of `apps/tidepool/` alone with only `PATH` and `LANG` set; `npm run example` passes there too.
- `node runtime/cli.cjs verify --app apps/tidepool`: 50 checks passed ([node22](tidepool/public-runtime.node22.json)).
- `examples/mcp-walkthrough.cjs`: 164 checks, 415 calls traced, none `internal_error` ([node22](tidepool/mcp-walkthrough.node22.json)).
- `examples/dataset-demo.cjs`: 160 checks, load request 1,399,214 bytes ([node22](tidepool/dataset-demo.node22.json)).
- `dev/coverage-report.cjs --json`: byte-identical to the committed [coverage.json](tidepool/coverage.json). `tests/realism.cjs`: 0 problems. `dev/check-pictures.cjs`: ok (267 of 267 artists, 333 of 333 albums), also after `originals.cjs`.
- **Builders:** `build-contracts`, `build-fixtures`, `build-dataset`, `coverage-report --record-kinds`, the importer from its cache and `dev/pictures/originals.cjs` from its cache each leave the package unchanged; both caches ran with every network path blocked and made 0 requests.
- `tests/browser.cjs --channel chrome --port 8910`, from a fresh `git archive` of `7cc7524`: PASS, 410 checks over 180 steps in 21 sequences, 29 console entries and 0 unexpected (none `ERR_ABORTED`), 0 record IDs, raw times, unzoned times, plural or stray findings, 884 blocks of feed text scanned with 0 findings, 13 lock retries logged ([report and pictures](tidepool/evidence/)). The archive has no git metadata, so the report's `package_commit` and `package_tree_clean` are null; its package SHA-256 is this commit's.
- **The audit's race probe**, run on `7cc7524` at 1360 and at 390 px: 14 of 14 cases at each width (on the show page, a playlist and Up Next: a write at the redraw after a Refresh, the header Refresh and a link during a held write, a Refresh during a stale write's read, and the background check during a write).
- **CI job:** `node runtime/ci/verify-submissions.cjs . <out> 2fab224d1a6fe66cf64ad4e5c1882ff47be5335a`: `tidepool: PASS`, selection `{"full": false, "ids": ["tidepool"]}`. Upstream `main` was still `2fab224d` on 2026-12-19.
- **Merge:** not merged; `git merge-tree --write-tree` of `7cc7524` and `main` at `2fab224d` reports no conflict (tree `998d79d`), and on a scratch copy of the merged tree the 57 business tests and the verifier (50 checks, the same package SHA-256) pass.
- Every package report carries the package SHA-256 `14fcb305…`.

### Load check

On the committed package `7cc7524` (the fresh archive), as before: two Agent MCP clients reading back to back, one page open in Chrome, the screen checked every 0.5 s, two runs of 120 s.

| Run | Page requests | Refusals the page met | Retried | Busy / error / Host or Core text on screen | Client reads (lock refusals) |
| --- | ---: | --- | --- | --- | --- |
| idle, reloaded at 60 s | 52 | 0 | - | 0 / 0 / 0 (218 checks) | 1,026 (0) |
| navigating every 4 s (28 page changes) | 109 | 0 | - | 0 / 0 / 0 (226 checks) | 927 (0) |
| **Total** | **161** | **0** | **-** | **0** | **1,953 (0)** |

Historical: on `3795d3b` the same two runs gave 52 and 110 page requests, 1 refusal (retried), 0 on screen.

**Not rerun:** Node 18 (not installed; its reports keep `f01de08`), the repository suite and the independent base validator.

## Re-review of 2026-12-20 (package `b8544c5`)

The re-review of `df837ab` (2026-12-20) found all seven earlier points fixed and asked for three changes. This revision makes them, and applies the same rules wherever the App had the same kind of fault; a check of every picture place on the original pages followed ([below](#picture-places-on-the-original-pages)). It is seven code commits, each audited before the next (`1de33e7`, `ea773c1`, `0ee511b`, `df98df3`, `a93480a`, `d389e2c`, `ec5bc9e`), then `b8544c5`, which adds the layout run and changes no code. The package is now `b8544c5` (git tree of `apps/tidepool` `1c0d9694937047872443759eae8b2755ed6cc0d7`, package SHA-256 `64594171b506f4dee7d8796bcb5e19c19894ee8bfa5acd5722028c9bb5de0bb7`). Superseded in this branch: `35504ce` (`6e1dda53…`, docs `4d41ddf`), this revision's package before the picture-place check, and `7cc7524` with its docs commit `df837ab`. The seeds are unchanged: `coverage.json` is byte-identical.

### The three changes

| Point | Before (`7cc7524`) | Now (`b8544c5`) | Proof |
| --- | --- | --- | --- |
| Check-ins | A `listening.record` session, a `downloads.add` download and an automatic download left the device's `last_checkin_at` as stored, although the seed's own rule says a device checks in when it plays or downloads. A download that had just completed could read "Needs a check-in". The device chooser said "Offline too long" but still sent the download, and Tidepool accepted it. | The end of a session and a completed download (one not removed before it finished) are check-ins, in a run as in the seed; `listening.record` also stores the session's end. `downloads.add` refuses a device more than 30 days past its check-in with `offline_check_overdue`, a new App error. Automatic downloads skip such a device, and the notice says so ("Not downloaded to Priya's phone (offline for more than 30 days)."). The chooser shows the device off and says since when it has been offline. | Business test *a device checks in when it plays or downloads …*. Browser `w5-plan` steps 11 to 13, the re-review's case: at Dec. 4 09:00 both of Priya's phones are off in the chooser and Tidepool refuses the old phone; after a session from 09:05 to 09:30 the phone takes the download; at 09:31 Downloads shows it Downloaded, with no check-in needed, and Family says "last online Dec 4, 2026". |
| Collaborators | `playlists.create` stored collaborators on a private or shared playlist, `playlists.update_settings` kept them when a playlist was made private, and the playlist page listed them ("with Sam") although they could not edit it. | Only a collaborative playlist has collaborators. `playlists.create` refuses them on a private or shared playlist (`invalid_arguments`); making a playlist private or shared clears them and returns them in `replaced.collaborators`, and the page says who can no longer edit it. The header names collaborators only on a collaborative playlist, and the form's collaborator boxes are open only while Collaborative is chosen. Seed validation refuses a playlist that is not collaborative but lists collaborators (no seed has one). | Business test *only a collaborative playlist has collaborators …*. Browser `pictures-collaborators-forms` step 5: "Saved “Family car songs”. Sam, Noor and Kai can no longer edit it.", and `playlists.get` lists none. |
| Pictures on Downloads | Each Downloads row started with a symbol (◉, ◎ or ♪). | Each row starts with the show's or album's picture, as on Spotify's Downloads. `downloads.list` rows carry `album_id` and `show_id` (added fields). | Browser `pictures-collaborators-forms` step 1: 52 of 52 rows with a picture, none with a symbol. |

### The same kinds of fault elsewhere

Each kind the re-review's points belong to was looked for across the App:
- **A rule the seed keeps but a run did not.** Besides the check-ins, `listening.record` accepted a session that overlapped one already recorded under the same member. The seed never has one, since one account plays one thing at a time, and such a session is now refused (`invalid_event`). The page no longer sends a download its chooser says cannot be made.
- **A stored field shown as if it gave access.** Collaborators only (above).
- **A symbol where the original shows a picture.** Besides Downloads, the notices on Notifications and Home now start with their show's picture (`notifications.list` rows carry `show_id`), and the songs found under "Add songs" with their album's picture. Device icons, the billing notice's mark and the navigation icons stay as they are, since the originals show icons there. A check of every picture place on the original pages followed (next section).
- **Words computed by the page.** Success words that stated a position, a time, a count or a name now take it from the write's answer: the moved song's or episode's place, the position set, played or unplayed, the explicit filter, the invitation's places, the plan kept after a revoke, the playlist's name, and the downloads kept after an unfollow.
- **A count of 0.** Removing a member names only what the removal ends ("Kai loses Tidepool Family: edit access to 1 collaborative playlist ends."). With nothing to end, one sentence says so.
- **An edit form whose record changed elsewhere.** Nothing was ever undone, and now the page also says so. A form in use is not redrawn, and its save is refused as stale. When the page's 3 s check redraws a form nobody is using, and the values it shows change, the status line says "Changed elsewhere: the form below now shows the current values. Check them before you save." Browser `pictures-collaborators-forms` steps 6 to 8 (a playlist's details, both ways; a show's settings).
- **Two lists or processes holding one record at once, a date past a bound, a required choice without a control.** None found. An owner cannot be a collaborator, and a member cannot hold an open invitation. Duplicates are refused. Removing a member ends their downloads, queued ones included, in the same change. Tidepool has no device removal. The only bounded value a person types, the resume position, is refused past the episode's end.
- **Smaller points.** A notice's date has a column of its own (next section). "Show all" no longer breaks onto two lines at 390 px. Checkboxes and radios keep their size beside a long description: three were squeezed at 390 px, and none sat alone on a line. The history check counts a download removed before it finished as no check-in, as the App does.

### Picture places on the original pages

Each layout pair's original page was set beside Tidepool's page, and every picture on the saved original pages was listed (images, background pictures, video stills, 16 px and larger). The aim was to find any place where the original shows a picture and Tidepool shows nothing, a symbol or a drawn tile. Inside what each original's capture shows, there are 8 such places on 6 pages:

| Page | The original | Tidepool before | Outcome |
| --- | --- | --- | --- |
| album | Spotify: the artist's small round picture before the artist's name in the header | The name alone | **Added** (`ec5bc9e`): the artist's portrait, 24 px and round, before the name |
| song | Spotify: the same small picture before the artist's name | The name alone | **Added**: the same |
| episode | Apple Podcasts: the show's small artwork before the show's name | The name alone | **Added**: the show's picture, 24 px, before the name |
| song | Spotify: an artist card with the artist's round picture beside the lyrics | No artist card | Left: Tidepool has no lyrics, so it has no such section. The header links the artist, now with the artist's picture. |
| playlist | Spotify: a picture across the whole header, behind the title | A colour band with the square cover | Left: the reference playlist, "Today's Top Hits", is one of Spotify's editorial playlists, which carry a header picture. Spotify's playlists made by listeners show the square cover on a colour band, as Tidepool's do. |
| playlist | Spotify: the owner's round picture before the owner's name | The owner's initials | Left: Tidepool's family members are invented people with no pictures, so their initials stand for them, here, on Family and on the account button. |
| plan | Spotify's public Premium Family page: two promotional photographs | No picture; "Change plan" is a drawn tile | Left: marketing photographs, with no counterpart on the family's own plan page. The layout README's pair table names them. |
| plans | Spotify's Premium page: a background picture behind the plan chooser | No picture | Left: the same reason, also in the layout README. |

There is no such place on the other 8 pages:
- On `artist`, Tidepool's blurred portrait behind the name matches Spotify's photograph.
- `home`, `search-all`, `search-shows`, `show`, `upnext`, `podcasts` and `new-releases` show a picture wherever the original does.

Further down the saved originals, below what each capture shows, are sections Tidepool does not have: an album's "More by" cards, an artist's pick, a song's recommendations, and a show's similar shows. So no place there is left empty.

Not counted:
- Spotify's video preview beside Play, since Tidepool has no video.
- The player bar's artwork, since the page does not play audio.

Each added picture:
- is the record's own credited photograph, the same file as its cover, and the Credits page lists it;
- has empty alt text, since the name follows it;
- is left out when the record has no picture, so the name stands alone.

Browser `pictures-collaborators-forms` step 9 checks the three headers at 1360 and 390 px. It then checks an album and a song whose artist has no portrait, using a page whose picture list was changed in transit: "HAIM" stands alone, with nothing drawn.

### Example request 3

Applying the check-in rule changed example 3's day-30 outcome from the approved plan's wording. The plan expected the phone's 30-day check to fall during the trip. But completing a download needs the device online, so the downloads made on Nov. 24 check the phone in, and they stay valid until Dec. 24, after the ten-day trip; nothing needs doing during it. The rest of example 3 is unchanged. The walkthrough's reply now reads: "… these downloads check it in as they finish tonight, so they stay playable offline until Thursday, December 24 at 9:01 PM Pacific, after you are back from Lisbon: nothing to do during the trip." Its time-only check of the 30-day rule moved to Dec. 24, where every phone download reads `needs_check` by time alone. The approved proposal file is unchanged.

### Layout result

**Passes: average 0.50 (0.50085 before rounding) over 14 scored pairs, status `pass`.**
- **The run on `b8544c5` (2026-12-22, UTC):** every pair measures the same facts as the run on `35504ce` before it. The header pictures are 24 px, and the skill counts a picture only from 100 x 100 px. The album, song and episode screenshots show the new headers.
- **The run on `35504ce`:** two pairs moved: `home` 0.4680 to 0.4694, and `new-releases` (Notifications) 0.5298 to 0.5262.
- **Why each notice has a date column:** with the show's picture in place of the notice's drawn mark, a notice row held one column of text instead of two, and the average fell to 0.4979. Each notice now has its date in a column of its own, as Pocket Casts' New Releases shows the date beside each episode, and the average returns above the pass mark.
- **How the runs were made:** both used the skill's unmodified scripts, with Playwright 1.56.0 in a fresh environment, on a freshly started Web Host ([layout README](../../apps/tidepool/evidence/layout/README.md), which dates both runs).

### Runs on the committed package

One set on `b8544c5` (Node v22.23.5), the package of the final head:
- **Business tests:** `node --test apps/tidepool/tests/business.test.cjs` passes 60 of 60, also from a copy of `apps/tidepool/` alone with only `PATH` and `LANG` set. `npm run example` passes there too.
- **Verifier:** `node runtime/cli.cjs verify --app apps/tidepool` passes 50 checks ([node22](tidepool/public-runtime.node22.json)).
- **Walkthrough:** `examples/mcp-walkthrough.cjs` passes 170 checks over 424 traced calls, none `internal_error` ([node22](tidepool/mcp-walkthrough.node22.json)). The session to the end of episode 444 runs on an instance of its own, so example 3 is asked on Nov. 24.
- **Dataset demo:** `examples/dataset-demo.cjs` passes 160 checks, with a load request of 1,399,214 bytes ([node22](tidepool/dataset-demo.node22.json)).
- **Data checks:**
  - `dev/coverage-report.cjs --json` is byte-identical to the committed [coverage.json](tidepool/coverage.json);
  - `tests/realism.cjs` finds 0 problems;
  - `dev/check-pictures.cjs` passes: 267 of 267 artists, 333 of 333 albums and all 8 shows have their pictures.
- **Builders:** `build-contracts`, `build-fixtures`, `build-dataset`, `coverage-report --record-kinds`, the importer from its cache and `dev/pictures/originals.cjs` from its cache each leave the package byte-identical. Both caches ran with every network path blocked and made 0 requests.
- **Browser test, twice:** `tests/browser.cjs --channel chrome --port 8910`, each run from a fresh `git archive` of `b8544c5`, in Google Chrome 159.0.8154.113.
  - Both runs pass 426 checks over 192 steps in 22 sequences.
  - Each logs 29 console entries, none unexpected and none `ERR_ABORTED`, and 13 lock retries.
  - Each finds 0 record IDs, raw times, unzoned times, plurals or stray text, and scans 907 blocks of feed text with 0 findings.
  - [Report and pictures](tidepool/evidence/): the report and the step pictures are from the second run, and only the pictures of screens that changed were replaced.
  - New pictures show the changed screens at 1360 x 900 and 390 x 844: Downloads, Clean up, Notifications, Home, a playlist's details, Add songs, the device chooser, a member's removal, and the album, song and episode headers.
  - The archive has no git metadata, so the report's `package_commit` and `package_tree_clean` are null; its package SHA-256 is this commit's.
- **A step made reliable.** The step that holds a show page's read while History is followed failed once in an earlier full run. Its message now names the condition that fails, and that message showed the cause: on a busy machine the link was followed before the read was sent, so the case was never tried. The step now follows the link once the read is out. Its conditions are unchanged.
- **Pages closed after the header step.** Step 9 closes the two pages it opens. Every open page reads again whenever Tidepool changes, through the one Host, so pages left open slow the steps after it.
- **CI job:** `node runtime/ci/verify-submissions.cjs . <out> a5d737b532bbe3713d831ac755a0a163953011ff` gives `tidepool: PASS`, selection `{"full": false, "ids": ["tidepool"]}`.
- **Merge:** not merged. `git merge-tree --write-tree` of `b8544c5` and upstream `main` at `a5d737b5` reports no conflict (tree `ce90c8e`). Upstream changed nothing under `apps/tidepool/` or `runtime/`. On a scratch copy of the merged tree, the 60 business tests and the verifier (50 checks, the same package SHA-256) pass.
- **Package hash:** every package report carries the package SHA-256 `64594171…`.
- **The earlier set on `35504ce`:** the same set passed there, with 424 checks over 191 steps in both browser runs, and the CI job and merge (tree `5b936af`) were clean.

**Not rerun:** Node 18 (not installed; its reports keep `f01de08`), the load check, the repository suite and the independent base validator.

## Revision of 2026-12-24 (package `1fafc1a`)

The re-review of `6b17af7` (2026-12-24) found the three earlier points fixed and asked for one change: promo pictures on the Family plan and Premium plans pages. This revision makes it, on upstream `main` at `a5d737b5`. It is two code commits, `7ca3981` (the two pages and their photographs) and `642b80a` (a follow-up: the photographs' credits name the Commons originals' sizes, and the READMEs describe the new pages), then `1fafc1a`, which adds the layout run and changes no code. The package is now `1fafc1a` (git tree of `apps/tidepool` `de35a498f24a07f7cbc187bda50378e6b722acdd`, package SHA-256 `0c42ea206fcf17f57096936a1a491b3f245d5ebdf3c787874e7e05009e2fa8a4`). The seed, fixtures, task data and coverage report are unchanged.

### The change

| Page | Before (`b8544c5`) | Now (`1fafc1a`) | Proof |
| --- | --- | --- | --- |
| Family plan (`#/family`; layout pair `plan`) | The only picture-sized element was the "Change plan" tile, a gradient drawn in CSS. | A promo card follows the plan panel and its notices: a heading, a line of text and the "Change plan" link (for the plan manager; "See plans" for the others) beside a photograph, below the text at 390 px, as the promotional sections of Spotify's Premium Family page put a picture beside their text. The drawn tile is gone, and "Your plan" spans the page. The link only opens the plan cards; nothing is bought from it. | Browser `pictures-collaborators-forms` step 10 at 1360 and 390 px; layout `plan` 0.4815 to 0.5222 |
| Change plan (`#/plan`; layout pair `plans`) | The heading and a line of text above the plan cards; no picture. | A photograph across the page with the heading and the line on the current plan over it, and the plan cards below, their tops over the photograph's lower edge, as on Spotify's Premium page. The plan preview pages are unchanged. | Browser step 10; layout `plans` 0.3726 to 0.4713 |

If the picture list does not load, both pages fall back to plain text: no empty block and no drawn tile.

### The photographs

- **What they are.** Two CC0 photographs from Wikimedia Commons: "White turntable playing music (Unsplash)" by Lee Campbell for the Family plan card, and "Keys-piano-sh" by Maciej Korsan for Change plan. Neither shows a person.
- **How they were cut.** Each is a crop of Commons' scaled copy of the file, cut and scaled with macOS `sips`: the turntable from the 960 px-wide copy of the 4016 x 6016 file (a 960 x 720 window, rows 100 to 820 of 1438, scaled to 640 x 480), the piano keys from the 1920 px-wide copy of the 4923 x 3282 file (a 1920 x 768 band, rows 256 to 1024 of 1280, scaled to 1600 x 640). The originals' sizes were read from the Commons API. The licence is unchanged by the crop.
- **Credits.** Each credit in `gui/public/img/credits.json` carries the file's Commons page, author, licence and licence link, its collection date, a `changes` line saying how it was cut, and the stored file's bytes and SHA-256; its reviewed description (`dev/pictures/descriptions.json`) is the alt text. The Credits page lists both as "Plan page photograph", with the `changes` line.
- **Checks.** `dev/check-pictures.cjs` checks the new folder (`gui/public/img/p/`) through the same loop as the show pictures: a JPEG of its exact size within its byte limit (640 x 480 and 120 KB; 1600 x 640 and 320 KB), no duplicate bytes, Commons page or title, a Commons source page, a named author, an allowed licence, a collection date, a reviewed description that is the alt text, no person named, its `index.json` entry (`promos`), and the `changes` line with the bytes and SHA-256 pinned. Planted faults (a person named, author "Unknown", an NC licence, a source outside Commons, a wrong alt text, an index entry for a place the page lacks, no description, a Commons page shared with a show picture, a wrong size, an extra or missing file, a wrong SHA-256 or byte count, no `changes` line) each fail it. `dev/collect-pictures.cjs` keeps the folder and its credits on a re-run.
- **The follow-up commit.** The first `changes` lines gave the scaled copies' sizes as the Commons files' sizes. `642b80a` corrects them, and the App README and the page README now describe the card and the photograph and count 277 pictures (4.9 MB). The stored files are unchanged.

### The same kinds of fault elsewhere

Each kind of fault that this round's reviews found in the five Apps was looked for in Tidepool:
- **Letters or a symbol where the original shows a picture.** None changed. The family members keep their initials, which the re-review accepted, since Spotify shows a letter circle for a user with no photo. Device rows keep their icons, as the originals show icons there. The plan cards keep Tidepool's own mark beside its name, where Spotify's cards show its logo.
- **A picture area the original shows and Tidepool leaves out.** Only the two in this revision. Spotify's Premium Family page has a second promotional section (accounts for listeners under 13); Tidepool adds one card, as the re-review asked.
- **A value that can be missing and shows "null", an empty slot or a stray separator.** None found: 200 pages in each of the four accounts (Priya, Sam, Noor and Kai), and Priya's again at Jan. 3, 2027, when the devices are past their check-in, showed no "null", "undefined", stray separator, raw time or record ID.
- **A record whose effects the page leaves out.** None changed. A removed member's row says "Removed" with no date, since `family.get` returns none; the removal's effects are listed before it is confirmed and in the words after it. A declined invitation is not listed on Family plan; the person can be invited again from the invite form.
- **A time check that refuses an event at the same instant as the record it follows, or the reverse.** None found. A session may start at the instant the member's previous one ended; an episode may be published at the instant of its event; a payment result is accepted at the instant its period starts. A download to a device at exactly 30 days after its check-in is refused, as the README states ("From `last_checkin_at` + 30 days") and test T06 asserts; the tool text and the page say "more than 30 days", which is loose at that one instant.

### Layout result

**Passes: average 0.51 (0.51081 before rounding) over 14 scored pairs, status `pass`.**
- **The run (2026-12-24, UTC):** all 14 pairs on `642b80a`, with a freshly started Web Host, the skill's scripts as on `main` at `a5d737b5` and Playwright 1.56.0; the facts are committed in `1fafc1a`. `plan` 0.4815 to 0.5222 and `plans` 0.3726 to 0.4713, from their picture share alone (`plan` 5% against the original's 14%, `plans` 33% against 38%); the other 12 pairs measure the same facts as on `b8544c5`. The average was 0.50085.
- **No change was made to move a score.** The card and the photograph follow the two original pages, and were placed by eye against the reference pictures at 1360 x 900 and 390 x 844 before the run ([layout README](../../apps/tidepool/evidence/layout/README.md)).

### Runs on the committed package

One set on `1fafc1a` (Node v22.23.5), from a fresh `git archive` of the commit, the package of the final head:
- **Business tests:** `npm test` in `apps/tidepool` passes 60 of 60, also from a copy of `apps/tidepool/` alone with only `PATH` and `LANG` set. `npm run example` passes there too.
- **Verifier:** `node runtime/cli.cjs verify --app apps/tidepool` passes 50 checks ([node22](tidepool/public-runtime.node22.json)).
- **Walkthrough:** `examples/mcp-walkthrough.cjs` passes 170 checks over 424 traced calls ([node22](tidepool/mcp-walkthrough.node22.json)).
- **Dataset demo:** `examples/dataset-demo.cjs` passes 160 checks, with a load request of 1,399,480 bytes ([node22](tidepool/dataset-demo.node22.json)). It was 1,399,214: the asset catalog, which the request carries, names the new picture kind (266 bytes more).
- **Data checks:**
  - `dev/coverage-report.cjs --json` is byte-identical to the committed [coverage.json](tidepool/coverage.json);
  - `tests/realism.cjs` finds 0 problems;
  - `dev/check-pictures.cjs` passes: 267 of 267 artists, 333 of 333 albums, all 8 shows and both pages with their own photograph have their pictures.
- **Builders:** `build-contracts`, `build-fixtures`, `build-dataset` and `coverage-report --record-kinds` leave the package byte-identical. The importer and `dev/pictures/originals.cjs` were not run, since their caches are not on this machine; nothing they read or write changed.
- **Browser test, twice:** `tests/browser.cjs --channel chrome --port 8910`, each run from a fresh `git archive` of `1fafc1a`, in Google Chrome 159.0.8154.113 with Playwright 1.56.1.
  - Both runs pass 428 checks over 193 steps in 22 sequences: the two new checks are step 10 of `pictures-collaborators-forms`.
  - Each logs 29 console entries, none unexpected and none `ERR_ABORTED`, and 13 lock retries.
  - Each finds 0 record IDs, raw times, unzoned times, plurals or stray text, and scans 907 blocks of feed text with 0 findings.
  - [Report and pictures](tidepool/evidence/): the report and the step pictures are from the second run, and only the pictures of screens that changed were replaced. New pictures show Family plan, Change plan and Credits at 1360 x 900 and 390 x 844.
  - The archive has no git metadata, so the report's `package_commit` and `package_tree_clean` are null; its package SHA-256 is this commit's.
- **Load check:** two runs of 120 s, 0 refusals and nothing but the page on screen ([below](#load-check-9)).
- **CI job:** `node runtime/ci/verify-submissions.cjs . <out> a5d737b532bbe3713d831ac755a0a163953011ff` gives `tidepool: PASS`, selection `{"full": false, "ids": ["tidepool"]}`.
- **Merge:** not merged. `git merge-tree --write-tree` of `1fafc1a` and upstream `main` at `a5d737b5` reports no conflict (tree `56c6241`). Upstream changed nothing under `apps/tidepool/` or `runtime/`. On a scratch copy of the merged tree, the 60 business tests and the verifier (50 checks, the same package SHA-256) pass.
- **Package hash:** every package report carries the package SHA-256 `0c42ea20…`.

**Not rerun:** Node 18 (not installed; its reports keep `f01de08`), the repository suite and the independent base validator.

### Load check

On the committed package `1fafc1a` (a fresh `git archive`): the Web Host with one page open in Chrome, and two Agent MCP clients on the same run reading `history.list`, `catalog.search`, `family.get` and `notifications.list` back to back from 2 s before the page opens; the screen checked every 0.5 s for the busy view, an error on the status line or any Host or Core text; two runs of 120 s, each on a freshly started Host.

| Run | Page requests | Refusals the page met | Retried | Busy / error / Host or Core text on screen | Client reads (lock refusals) |
| --- | ---: | --- | --- | --- | --- |
| idle on Home, reloaded at 60 s | 54 | 0 | - | 0 / 0 / 0 (239 checks) | 1,050 (0) |
| navigating every 4 s (30 page changes) | 131 | 0 | - | 0 / 0 / 0 (239 checks) | 939 (0) |
| **Total** | **185** | **0** | **-** | **0** | **1,989 (0)** |

Historical: on `7cc7524` the same two runs gave 52 and 109 page requests, 0 refusals, 0 on screen.


## Revision of 2026-12-26 (package `258f81d`)

The re-review of `c19f33a` (2026-12-26) found every earlier point fixed and asked for six small fixes, each older than the latest change. This revision makes them on upstream `main` at `43bb3f3a`, and fixes the same kinds of fault found elsewhere in the App. It is six code commits:
- `0ac4558`: the six fixes and the same kinds of fault;
- `ed0af2d`: a removed show's episodes and a removed album's songs are refused by name and skipped by Download all, and a removed episode's row in Up Next offers no download;
- `a2aa925`: the additive output field `show_availability`;
- `cfbfe00`: a radio group or a set of boxes is one field when unsaved choices are put back;
- `00df255`: the refusal for an item of a removed show or album says so, and a test comment points to the right test;
- `258f81d`: the README's account of the new field.

The package is now `258f81d` (git tree of `apps/tidepool` `5b2e9ba8737340f3af7eeda4c93293fcc6e7b0b9`, package SHA-256 `757d53299359b169887b223ae2adaf96d3b598cbf4cb82042f7f93e448cc796f`). The seed, fixtures, task data and coverage report are unchanged.

### The six points

| Point | Before (`c19f33a`) | Now (`258f81d`) | Proof |
| --- | --- | --- | --- |
| One removed episode in Up Next blocked every other change to the queue, and Download all | `upnext.set` checked every episode of the new queue, so with a removed episode in it, moving or removing any other was refused, and Download all stopped at it; the refusal did not name the episode | `upnext.set` checks only the episodes being added: one already in Up Next and removed since stays where it is, and the others can be moved, removed, cleared and downloaded. Download all leaves out every episode the queue marks removed and names them; a refusal names its item ("The episode “…” has been removed from Tidepool.") | Business test "an episode removed after it was queued blocks nothing else"; browser `kept-choices` steps 1 to 4 |
| Notifications > Billing said "Nothing new yet" although a declined payment was on record | the type filter ran over the first 100 notices loaded | a type tab reads every notice and shows 100 of its own type at a time: the declined payment, at place 130 of 165, is listed at once | Step 8 |
| At 390 px a plan change's total broke in the middle of the number | an amount could wrap in its cell | a rule for phone widths keeps each amount on one line | Step 17 (six amounts on the three previews) |
| At 390 px song titles in search were cut to about six letters | the type column kept 160 px | for phone widths the type badge gives way, the length column is 52 px and the picture 48 px: 6 of the 27 titles for "moon" are still cut, each after 200 px | Step 18 |
| Unsaved form choices were lost when another control on the same page was used | every redraw rebuilt the forms from saved values | when another control draws the same page again (a write, Show more, Refresh), unsaved choices are put back field by field, a radio group or a set of boxes as one field; the form whose own submit sent the write is drawn from what Tidepool saved; a field saved elsewhere meanwhile shows the new value, and the status line says "Changed elsewhere: the form below now shows the current values. Check them before you save." This covers Invite someone, a show's settings, History's type, a playlist's details and its Add songs search; the search box at the top is emptied only when leaving Search | Steps 10 to 16 |
| Removed downloads never said why they were removed | the page read `removed_reason`; `downloads.list` returns the reason in `status_reasons` | the page reads `status_reasons` and says each of the six reasons in words; a removed download no longer says when it "deletes" | Step 7 |

### The same kinds of fault elsewhere

Each kind of fault in this round's reviews of the five Apps was looked for in Tidepool:
- **Equal times in a different order.** Progress by show and a show's latest episode now break a tie between episodes published at the same instant by their number, as the episode list does; every other time order breaks ties by the order records were stored. No shipped record has such a tie.
- **Raw values on the page.** None found: refusals show the page's own words, with Tidepool's detail only when it holds no record ID, and the browser test's scans find no record ID, raw time, "null" or "undefined" in 212 steps.
- **Vague refusals.** Adding a removed song to a playlist was refused with its record ID, so the page could not name it; it is now named. An episode of a removed show is refused as "The episode “…” belongs to the show “…”, which was removed from Tidepool.", and a song of a removed album likewise.
- **One value, two answers.** None beyond the latest episode above.
- **Past records shown with today's settings.** None: notices keep the text they were written with, sessions and removed downloads show their own times and reasons, and no tool or event renames a member, device or show.
- **One item blocking the rest.** Only the first point.
- **Filters over the first page only.** The second point, and Home's "New episodes from your shows", which filtered the newest 40 notices and now reads until it finds five.
- **Text at 390 px.** The third and fourth points; the other followed shows under a show now sit two to a row; a size keeps its number and unit together (a no-break space); the ⋯ button in a search row is no longer clipped.
- **Unsaved input lost on a redraw.** The fifth point, and the playlist's Add songs search and the search box at the top.
- **The page reading a field the tool does not return.** The sixth point; an unused read of an invitation's `name` is gone.
- **A part acted on as the whole.** A removed show's episodes and a removed album's songs are now refused by name when they are queued, saved, downloaded, added to a playlist or played (`listening.record` refuses a song of a removed album), and search leaves both out. Download all skips them. The album page and the artist's Popular mark a removed album's songs, a removed show's page marks each of its episodes, and a removed episode's row in Up Next offers no download. The song page, playlist rows and Saved tracks do not mark a song of a removed album, since their reads carry no album availability. A removed album's song downloads are not ended, as the README's `catalog.update` rule states.
- **A move that leaves the old place filled.** None: moves take an item out before putting it back, and Play Next and Play Last are offered only for an episode not already queued.

### An additive output field

Each `upnext.get` entry and each episode view (`catalog.get_item`, `catalog.search`, `shows.get_episodes`, `follows.list`) now carries `show_availability`, its show's `available` or `removed`. It is an output field only: `availability` stays the episode's own, and no input, refusal or stored field changes. `tools.json` is regenerated from `dev/build-contracts.cjs`, and the App README lists the field as addition 16. With it, Up Next marks an episode of a removed show Removed, shows no download button on its row and leaves it out of Download all, and its episode page says it is no longer available.

### Layout result

**Unchanged: average 0.51 (0.51081 before rounding) over 14 scored pairs, status `pass`.** The pairs were not measured again. On each of the 14 measured routes, at 1360 x 900 on a freshly started Host, the laid-out structure (every visible element's tag, class and box) and a viewport screenshot are identical between `c19f33a` and `258f81d`. This revision's changes on those pages are rules for phone widths, behaviour after a click, or states the seed does not have (a removed item). The facts measured on 2026-12-24 stand ([layout README](../../apps/tidepool/evidence/layout/README.md)).

### Runs on the committed package

One set on `258f81d` (Node v22.23.5), from a fresh `git archive` of the commit, the package of the final head:
- **Business tests:** `npm test` in `apps/tidepool` passes 64 of 64, also from a copy of `apps/tidepool/` alone with only `PATH` and `LANG` set. `npm run example` passes there too.
- **Verifier:** `node runtime/cli.cjs verify --app apps/tidepool` passes 50 checks ([node22](tidepool/public-runtime.node22.json)).
- **Walkthrough:** `examples/mcp-walkthrough.cjs` passes 170 checks over 424 traced calls ([node22](tidepool/mcp-walkthrough.node22.json)).
- **Dataset demo:** `examples/dataset-demo.cjs` passes 160 checks, with a load request of 1,399,480 bytes, as at `1fafc1a` ([node22](tidepool/dataset-demo.node22.json)).
- **Data checks:**
  - `dev/coverage-report.cjs --json` is byte-identical to the committed [coverage.json](tidepool/coverage.json);
  - `tests/realism.cjs` finds 0 problems;
  - `dev/check-pictures.cjs` passes: 267 of 267 artists, 333 of 333 albums, all 8 shows and both pages with their own photograph have their pictures.
- **Builders:** `build-contracts`, `build-fixtures`, `build-dataset` and `coverage-report --record-kinds` leave the package byte-identical (the same package SHA-256 before and after). The importer and `dev/pictures/originals.cjs` were not run, since their caches are not on this machine; nothing they read or write changed.
- **Browser test, once:** `tests/browser.cjs --channel chrome --port 8910`, from a fresh `git archive` of `258f81d`, in Google Chrome 159.0.8154.113 with Playwright 1.56.1.
  - It passes 459 checks over 212 steps in 23 sequences. The new sequence `kept-choices` (19 steps, on a Host of its own, so eleven Hosts on ports 8910 to 8920) covers the six points and the same kinds of fault.
  - It logs 29 console entries, none unexpected and none `ERR_ABORTED`, and 13 lock retries.
  - It finds 0 record IDs, raw times, unzoned times, plurals or stray text, and scans 950 blocks of feed text with 0 findings.
  - [Report and pictures](tidepool/evidence/): only the pictures whose pixels changed were replaced, the 19 of the new sequence and 32 others. Sixteen new pictures show the changed screens at 1360 x 900 and 390 x 844.
  - The archive has no git metadata, so the report's `package_commit` and `package_tree_clean` are null; its package SHA-256 is this commit's.
- **Load check:** two runs of 120 s, 0 refusals and nothing but the page on screen ([below](#load-check-10)).
- **CI job:** `node runtime/ci/verify-submissions.cjs . <out> 43bb3f3ab2cf2c48863205ce97470c325d1ab6ca` gives `tidepool: PASS`, selection `{"full": false, "ids": ["tidepool"]}`.
- **Base validator:** an unmodified export of upstream `main` at `43bb3f3a` ran its own `runtime/ci/verify-submissions.cjs` on this checkout: `tidepool: PASS`, 50 checks, the same selection ([report](tidepool/base-runtime.json)).
- **Repository suite:** `node runtime/tests/run.cjs` passes 22 of 22 stages with this package present ([node22](tidepool/reference-suite.node22.json)).
- **Merge:** not merged. `git merge-tree --write-tree` of `258f81d` and upstream `main` at `43bb3f3a` reports no conflict (tree `5f7c494`). Upstream changed 70 files since the merge base `4d815e7`, none under `apps/tidepool/` or `runtime/`, and this branch's `runtime/` is identical to `main`'s. On a scratch copy of the merged tree, the 64 business tests and the verifier (50 checks, the same package SHA-256) pass.
- **Package hash:** every package report carries the package SHA-256 `757d5329…`.

**Not rerun:** Node 18 (not installed; its reports keep `f01de08`).

### Load check

On the committed package `258f81d` (a fresh `git archive`): the Web Host with one page open in Chrome, and two Agent MCP clients on the same run reading `history.list`, `catalog.search`, `family.get` and `notifications.list` back to back from 2 s before the page opens; the screen checked every 0.5 s for the busy view, an error on the status line or any Host or Core text; two runs of 120 s, each on a freshly started Host.

| Run | Page requests | Refusals the page met | Retried | Busy / error / Host or Core text on screen | Client reads (lock refusals) |
| --- | ---: | --- | --- | --- | --- |
| idle on Home, reloaded at 60 s | 55 | 0 | - | 0 / 0 / 0 (239 checks) | 962 (0) |
| navigating every 4 s (30 page changes) | 125 | 0 | - | 0 / 0 / 0 (239 checks) | 851 (0) |
| **Total** | **180** | **0** | **-** | **0** | **1,813 (0)** |

Historical: on `1fafc1a` the same two runs gave 54 and 131 page requests, 0 refusals, 0 on screen.


## Revision of 2026-12-27 (package `5b63176`)

The re-review of `5097b61` (2026-12-27) found all six earlier points fixed and asked for three small fixes. This revision makes them on upstream `main` at `43bb3f3a`, and fixes the same kinds of fault found elsewhere in the App. It is four code commits:
- `fa34aec`: the three points, and the same kinds of fault: refused saves, and removed albums, shows and episodes;
- `a3a2f70`: marks and badges whole at 390 px, and list marks in episode notes;
- `7192b4a`: what the page does when an answer is lost, on Back, after a reload and when another account's link is opened in the same tab;
- `5b63176`: text typed while the page reads a change in the background, or before a quick return, is kept; a press that spans a change of the page acts only on the control it began on (one exception is under Known limits).

The package is now `5b63176` (git tree of `apps/tidepool` `f4dc687ce33f23ef80d77694dfcabfaae2db0f2b`, package SHA-256 `67e4d762a3057bae4585dc9f32ef6b6d1cc146751c8463cac6656fda69cd734c`). The seed, fixtures, task data and coverage report are unchanged.

### The three points

| Point | Before (`258f81d`) | Now (`5b63176`) | Proof |
| --- | --- | --- | --- |
| Saving a show's settings could turn automatic downloads off | the page offered 0, 1, 2, 3, 5 and 10; a count of 4 set elsewhere showed as an empty box, and the next save sent 0 | the page offers every count the tool takes: Off, then 1 to 10. A count of 4 is shown, and stays when only the other setting is saved. A count the list could not show is never sent as Off | Browser `refused-saves`, first steps; [picture](tidepool/evidence/changed-auto-download-count-1360.png) |
| A refused save emptied the form | after "Something changed since this page was loaded" the form was drawn from saved values | Create playlist, Edit details, a show's settings, Invite someone and "Resume from" keep what was typed in every field whose saved value did not change. A field changed elsewhere shows its new value, and the refusal says which of the two happened. The refusal stands beside the button, in view at both widths | `refused-saves`, each form refused, and refused twice; [picture](tidepool/evidence/changed-refused-create-1360.png) |
| A song of a removed album was marked only on some pages | the playlist, Saved tracks and the song page showed no mark, and `playlists.get` and `library.list` did not say so | the song is marked "Unavailable" on a playlist, in Saved tracks, on its own page, on Home, in History and in Downloads, as on the album page and the artist's Popular. The tools say so in `album_availability` | Business test of `album_availability` in every view; `refused-saves`; [picture](tidepool/evidence/changed-removed-songs-playlist-1360.png) |

### Additive output fields

These are output fields only. No input, refusal, stored field or rule changes, and which downloads end when an item is removed is unchanged. `tools.json` is regenerated from `dev/build-contracts.cjs`; the App README lists the fields as additions 17 to 19.

| Tool | New fields |
| --- | --- |
| `catalog.get_item`, `catalog.search`, `playlists.get`, `library.list` | `album_availability` on each song (a song's album); `availability` stays the song's own |
| `follows.list` | `availability` on each followed show |
| `history.list`, `downloads.list` | `availability` (the item's own) and `context_availability` (its show's or album's) |
| `progress.get` | `availability` and `show_availability` |

### The same kinds of fault elsewhere

"Before" means `258f81d`, the package of the re-review. Each "before" below was tried on it by separate probes; where no "before" is given, only the present behaviour is described.

- **Removed items not marked.** Before, the sidebar, Your Library, Home, History and "More shows you follow" did not say so, and Downloads did not mark every such item. Now a followed show that was removed says so in the sidebar, in Your Library and under "More shows you follow"; Home, History and Downloads mark a removed episode, or one of a removed show, "Removed"; a removed album's tile says "Unavailable".
- **A refused change on a page without a form.** Before, at 390 px, the refusal of a button on a scrolled page stood out of view, at the top of the page. Now it stays in view, at the top of the screen, until the next action. Only the newest message shows.
- **A choice that is no longer offered.** A collaborator or a person to invite who has gone meanwhile is named. Before, when a ticked collaborator had gone, the page only said that the form shows the current values.
- **A change whose answer was lost.** Before, the page said that trying again resends the same request, "so it cannot be applied twice". That held only until the page was read again. After that the same action could be a new request: a song was moved twice after the 3 s check, and a playlist was made twice after Refresh or a reload. Now the page settles it with the same request ID and says that the change was saved, once, or was not saved, or that this is not known yet. This also holds after a reload, for all 17 kinds of write. A choice made on a list's old order is not sent, and the page says so.
- **Typed text lost by leaving the page.** Before, a form was empty again after leaving it or loading the page again. Now text typed in a form that saves something is there again on return and after a reload, with a note and "Start over". Text typed after a save whose answer was lost stays too, unsaved and noted.
- **Text typed during a background read.** Every 3 s the page checks for changes made elsewhere. It asked whether anyone was using it before that read, but not before it drew the answer, so text typed in between was lost. It now asks again right before it draws. If someone has started typing, choosing or opened a menu, the page stays as it is, says that something changed elsewhere, and shows it when the person has finished.
- **A quick return to a form.** The text is also there when the person comes back before the next page has loaded, after several quick page changes, and when the form's page could not be read at first and is then loaded with "Try again" or Refresh.
- **A page from before a reset.** A press on it is refused as before. Then the page said only that something had changed; now it says that Tidepool was started over and that what was asked for was not done.
- **A press that spans a change of the page.** A finger put down while the page was saving, and lifted after its controls were back, acted on the control then under it: after a confirmed Remove on Family plan it could switch another member's explicit filter. Such a press now does nothing. It counts only on the control it went down on, and only if that control was on.
- **Another member's link in the same tab.** Before, the first member's History filter was still set for the next. Now nothing of the first member's is shown to the next: no filter, no text and no message. An open change is never sent in the next member's session; in the same probe it was not sent before either.
- **Back and Forward** return to the same place on the page; before, Back went to its top. After a write the focus is on the control used, or on what took its place. A second press on the spot where a new control has just appeared does nothing; before, one made about 1.0 to 1.4 s after the page's last change could switch another member's explicit filter.
- **At 390 px** the marks "Unavailable", "Skipped for you", "Filtered for you" and "Clean version" stay whole beside a long name (before, 29 of 37 on three of Kai's pages were cut), and so do the "Open" badge of an invitation and the badges on History.
- **Marks of another format in episode notes.** Five Hacker Public Radio notes show without their Markdown marks, and four more show their list points as "•". This is display only: the records and the tools keep the text as stored, and the credit line says that some formatting marks were left out or replaced.

### Known limits

- **A slow answer to a new link.** When the Host itself is slow to answer another account's link opened in the same tab, the page of the first member stays visible until the Host has answered (4 seconds in one test). It sends nothing and says nothing more in that time. From the answer on, the tab shows only "Opening Tidepool…" until the new page is there.
- **A value put back elsewhere.** Suppose the answer to a save is lost, newer words are typed, the page finds that its own first save was made, and then somebody else puts back exactly the value the form was opened with. The next Save stores the newer words without mentioning that change. Nothing is lost that the person had not seen.
- **A tap while the check's message changes, at 390 px.** When "Couldn't check for changes…" appears or goes away in the moment of a tap, the page moves by one line (17 px). A tap that began on the text just above "Save to Your Library" on an album's page can then save the album. The same button, then marked "Saved", removes it again after a confirmation. A separate probe showed this, not the browser test: the album was saved in 4 of 4 taps of about 0.2 s during which the message went away, and in 0 of 8 taps while nothing moved. By mouse nothing was saved. It was the same before this revision (3 of 3 and 0 of 8 on `258f81d`). **Not tested:** a tap or click in the moment when the message about a lost save appears or goes away. That message moves the page by 64 px at 390 px and by 28 px at 1360 px, so the same may happen there.
- **A removed album's song still shows its buttons.** Its own page marks it "Unavailable" but still offers "+ Add to playlist" and "Download", and the ⋯ menu of its row in a song table still offers "Add to playlist…". A removed album's page still offers "Download" for the album. Tidepool refuses each by name and stores nothing. A separate probe pressed all four once at 1360 and once at 390 px: the page named the album and said "Nothing was changed", and the revision, the downloads and the playlist were the same before and after. The business test covers the song's download and playlist, and the browser test tries the playlist from the song's page.
- **Notices.** A new-episode notice does not say that its episode was removed since.
- **After a Host restart** the page only says that the result of an open change is not known: it cannot tell whether it is the same run, so it does not send the change again. Text typed and not saved is dropped then.
- **After a reload** a long list starts at its first page again; after Back it does not.

### Layout result

**Unchanged: average 0.51 (0.51081 before rounding) over 14 scored pairs, status `pass`.** The pairs were not measured again. On each of the 14 measured routes, at 1360 x 900 on a freshly started Host, the boxes (every visible element's tag, class and box) are identical between `258f81d`, `7192b4a` and `5b63176`. So are the viewport screenshots. One photograph on the podcast search (96 x 96) can differ between loads of the same package: Chrome draws the same file in one of two ways, at most 15 of 255 apart in a colour. In 15 loads each, `7192b4a` and `5b63176` both drew it 14 times one way and once the other. The facts measured on 2026-12-24 stand ([layout README](../../apps/tidepool/evidence/layout/README.md)).

### Runs on the committed package

One set on `5b63176` (Node v22.23.5), from a fresh `git archive` of the commit; the browser test ran on a clean checkout of it:
- **Business tests:** `npm test` in `apps/tidepool` passes 68 of 68, also from a copy of `apps/tidepool/` alone with only `PATH` and `LANG` set. `npm run example` passes there too.
- **Verifier:** `node runtime/cli.cjs verify --app apps/tidepool` passes 50 checks ([node22](tidepool/public-runtime.node22.json)).
- **Walkthrough:** `examples/mcp-walkthrough.cjs` passes 170 checks over 424 traced calls ([node22](tidepool/mcp-walkthrough.node22.json)).
- **Dataset demo:** `examples/dataset-demo.cjs` passes 160 checks, with a load request of 1,399,480 bytes, as at `258f81d` ([node22](tidepool/dataset-demo.node22.json)).
- **Data checks:** `dev/coverage-report.cjs --json` is byte-identical to the committed [coverage.json](tidepool/coverage.json); `tests/realism.cjs` finds 0 problems; `dev/check-pictures.cjs` passes (267 of 267 artists, 333 of 333 albums, all 8 shows and both pages with their own photograph).
- **Builders:** `build-contracts`, `build-fixtures`, `build-dataset` and `coverage-report --record-kinds` leave the package byte-identical. The importer and `dev/pictures/originals.cjs` were not run, since their caches are not on this machine; nothing they read or write changed.
- **Browser test, once and whole:** `tests/browser.cjs --channel chrome --port 9840`, in Google Chrome 159.0.8154.113 with Playwright 1.56.1.
  - It passes 603 checks over 314 steps in 27 sequences. Four sequences are new: `refused-saves` (46 steps), `lost-answers` (11), `reload` (38) and `accounts` (7).
  - It logs 215 console entries, none unexpected and none `ERR_ABORTED`, and 13 lock retries.
  - It finds 0 record IDs, raw times, unzoned times, plurals or stray text, and scans 1083 blocks of feed text with 0 findings.
  - [Report and pictures](tidepool/evidence/): only the pictures whose pixels changed were replaced: 102 of the new sequences, 2 other new ones and 55 earlier ones. Of the earlier ones, 22 show the same screen with photographs drawn slightly differently, by at most 15 of 255 in a colour. The 104 new pictures and the 33 earlier ones that really changed were looked at, 137 in all: each shows the page its step ends on, with no picture missing or half loaded. Many show only the end of a step; the report says what was checked on the way. Long names in narrow rows end in "…", as before. Forty new pictures, looked at too, show the changed screens at 1360 x 900 and 390 x 844.
  - Ten steps of `reload` are new in `5b63176`, five at each width: text typed during a background read, a quick return or a failed load, a value entered after a lost save was found, presses after a reset, and presses that begin while the controls are off.
  - Presses that begin before the page changes and end after it, checked by a separate probe on Family plan, Downloads, Up Next, a playlist and a show's Unfollow, by finger and mouse, each ending on another control that works: 60 of 60 at 390 px and 52 of 52 at 1360 px did nothing wrong. In one case, a finger lifted late over another member's explicit-content switch, `258f81d` switched it in 10 of 10 tries and this package in 0 of 10.
  - The steps that press twice on one spot do so within 0.9 s; the page ignores a second press for 1.5 s. A separate probe on the same package pressed again at about 1.0, 1.2 and 1.4 s after the page's last change: 126 of 126 presses did nothing, and at about 1.7 s 42 of 42 were let through.
  - The report names this commit, a clean tree and its package SHA-256.
- **Load check:** two runs of 120 s, 0 refusals and nothing but the page on screen ([below](#load-check-11)).
- **CI job:** `node runtime/ci/verify-submissions.cjs . <out> 43bb3f3ab2cf2c48863205ce97470c325d1ab6ca` gives `tidepool: PASS`, selection `{"full": false, "ids": ["tidepool"]}`.
- **Base validator:** an unmodified export of upstream `main` at `43bb3f3a` ran its own `runtime/ci/verify-submissions.cjs` on this checkout: `tidepool: PASS`, 50 checks, the same selection ([report](tidepool/base-runtime.json)).
- **Repository suite:** `node runtime/tests/run.cjs` passes 22 of 22 stages with this package present ([node22](tidepool/reference-suite.node22.json)).
- **Merge:** not merged. `git merge-tree --write-tree` of `5b63176` and upstream `main` at `43bb3f3a` reports no conflict (tree `2fa0aaa`). On a scratch copy of the merged tree, the 68 business tests and the verifier (50 checks, the same package SHA-256) pass.
- **Package hash:** every package report carries the package SHA-256 `67e4d762…`.

**Not run:** Node 18 (not installed; its reports keep `f01de08`), and Playwright's own Chromium (not installed; the browser test used Google Chrome). Touch was emulated, not tried on a phone.

### Load check

On the committed package `5b63176` (a fresh `git archive`): the Web Host with one page open in Chrome, and two Agent MCP clients on the same run reading `history.list`, `catalog.search`, `family.get` and `notifications.list` back to back from 2 s before the page opens; the screen checked every 0.5 s for the busy view, an error on the status line or any Host or Core text; two runs of 120 s, each on a freshly started Host. No other test ran on the machine during the load check.

| Run | Page requests | Refusals the page met | Retried | Busy / error / Host or Core text on screen | Client reads (lock refusals) |
| --- | ---: | --- | --- | --- | --- |
| idle on Home, reloaded at 60 s | 55 | 0 | - | 0 / 0 / 0 (239 checks) | 1,071 (0) |
| navigating every 4 s (30 page changes) | 131 | 0 | - | 0 / 0 / 0 (239 checks) | 949 (0) |
| **Total** | **186** | **0** | **-** | **0** | **2,020 (0)** |

Historical: on `258f81d` the same two runs gave 55 and 125 page requests, 0 refusals, 0 on screen.

## Revision of 2027-01-01 (package `4dcaf79`)

The re-review of `66ba1f4` (2027-01-01) asked for one fix: in a window of about 861 to 1060 px, song titles could not be read in playlists and Saved tracks. This revision makes it. Beside it we found a second fault of the same kind, in search results, and fix that too, with other faults of the same version.

- `92e8cce` (code): the page (`gui/src/app.js`), the two READMEs and the browser test.
- `ed92658` (data) and `8918e88` (README): the files of the real-data check, and what the README says about it.
- `0b53c6f` (code): the layout of a song search from 861 to 1279 px, and a browser step for it.
- `4dcaf79` (data): one stricter count of real records in `dev/coverage-report.cjs`, [coverage.json](tidepool/coverage.json), `evidence/data/record-kinds.md` and the README.

The package is now `4dcaf79` (git tree of `apps/tidepool` `4351094c84d236c7c7cd9fa5efd018f4ea600945`, package SHA-256 `e0451ec9af5dc23fee81013b10dd065e373395bf3ea6b00fe27aa724721aa5d0`). No tool, input, output, stored field, business rule, seed, fixture or task data changed.

### Song titles beside the sidebar

The song table gave every column a fixed share of its width and hid columns only at 860 px and narrower. Beside the sidebar, Title got what was left: nothing at 900 px. Now the less important columns leave first, and Title takes their room:

| Window | Columns beside number, Title, time and ⋯ |
| --- | --- |
| 1280 px and wider | Album, Added by, Date added, as before |
| 1180 to 1279 px | Album, Date added |
| 980 to 1179 px | Album |
| 861 to 979 px | none |
| 860 px and narrower | as before |

So Added by is no longer a column from 1180 to 1279 px, where the table could be read before. The ⋯ menu of a song names its album, who added it and when, at every width. No control was taken away.

| Room for the title, px: `66ba1f4` → now | 861 | 900 | 960 | 1024 | 1060 | 1100 | 1180 | 1280 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| "Family car songs" | none → 249 | none → 288 | 13 → 348 | 45 → 177 | 63 → 200 | 83 → 208 | 123 → 183 | 173 → 173 |
| Saved tracks | 24 → 249 | 43 → 288 | 73 → 348 | 105 → 177 | 123 → 200 | 143 → 208 | 183 → 183 | 233 → 233 |

Titles cut with "…": in "Family car songs" (6 songs) 6 → 0 at 900 px and 5 → 0 at 1024 px; in Saved tracks (17) 16 → 0 and 5 → 2, and those two show at least 76% of their text. Over the 167 song titles on Priya's pages, 50 → 4 at 900 px and 15 → 4 at 1024 px. Priya's and Sam's accounts were looked at in ten widths from 861 to 1280 px and Noor's in five: no page scrolled sideways, and no column heading stood over the wrong column. There is only one evaluation seed, so the accounts stand in for a second one.

Two lists of the same kind are fixed too: a family member's name and facts had 68 px at 861 px and 107 px at 900 px, and now have 377 and 416 px, because the switch and Remove stand below them, as on a phone; and names under "More shows you follow" wrap instead of being cut.

Pictures at 900 and 1024 px, before and now, are in the [evidence README](tidepool/evidence/README.md#revision-of-2027-01-01-what-was-run-on-92e8cce-and-on-4dcaf79).

### The same kind of fault in search results

A song and its clean version often stand one below the other in a search, with the same title, artist and album. The "Clean version" mark tells them apart. From 861 to about 1180 px it was cut off at the end of the line, at 861 and 900 px nearly always. The fault is older than this revision: in the search for "the", `66ba1f4` and `92e8cce` cut the same marks. `0b53c6f` fixes it:

- From 861 to 1099 px a found song gives up its "Song" badge, as it does at 860 px and below. The rows stand under the heading "Songs", and no other kind of result has that badge.
- Under 1280 px the mark keeps its place, and the artist and album beside it are shortened with "…" first.

| "Clean version" marks cut, of the catalogue's 89 | 861 | 900 | 960 | 1024 | 1060 | 1099 | 1100 | 1140 | 1180 | 701, 860, 1200 to 1360 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| `92e8cce` | 85 | 83 | 62 | 29 | 18 | 9 | 9 | 4 | 2 | 0 |
| now | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |

In searches for "the", "a", "Kendrick" and "Sabrina" (Songs and All, 334 rows at each width), titles cut with "…" went from 26 to 0 at 861 px and from 14 to 0 at 900 px. Priya's, Noor's and Kai's accounts give the same counts; Kai's explicit songs also keep their "Filtered for you" mark whole. At 390, 701, 860, 1280 and 1360 px every element of these pages has the same place and size as on `92e8cce`. These counts are from separate scripts, run on this layout before it was committed. What gives way is under [Known limits](#known-limits-of-the-revision-of-2027-01-01).

### Other faults, found by ourselves

"Before" is `66ba1f4`, except in the last two rows: their counts come from an earlier state of this change. The counts come from separate scripts, run at 1280 px with the mouse and at 390 px with a finger while the change was being written, most of them before its last edits. What ran on the commits themselves is under [Runs](#runs-for-the-package-4dcaf79) below.

| Fault | Before | Now |
| --- | --- | --- |
| A press by place just after a script had scrolled the button into view was taken for a stray second press and lost | 6 to 7 of 8 lost in a row, at both widths | 0 of 48 lost, at both widths |
| A change elsewhere moved another family member's "Filter explicit content" under the resting pointer, and a press there switched it | the mouse: written 1 and 2 s later, 2 of 2; a second press after a stopped one, 3 of 3 | the mouse: 0 of 4, and 0 of 8. A finger: held for 0.7 s only (see Known limits) |
| A refused change was no longer named once a later one was saved | gone | listed at the top of the page with its record ("Explicit content for Sam: not saved."), also after other pages and a reload, until that change is saved or Dismiss is pressed |
| The page did not say that the run had been reset when nothing was being typed or saved | nothing said | "Tidepool was started over. This page shows the current state." |
| When the page found out by itself about a lost change, or a late answer came, its rows moved, and a press at a place read before could reach another record | 5 of 32 presses added another song, 4 of 32 switched another member | 0 of 64 and 0 of 64 |
| Create playlist, Edit details and a change of plan opened their result's page however late the answer came, under whatever was being pressed then | 24 of 24 (answer 2.5 s late, or lost and found out). `66ba1f4` has no time limit either | 0 of 24: the form stays, says what was saved, cannot be sent again, and has Close and a link to the page. An answer within 1 s opens the page as before |

"Filter explicit content" pressed twice 60 to 900 ms apart counts once, before and now.

### Known limits of the revision of 2027-01-01

- **A member removed elsewhere.** After a member is removed elsewhere, the rows below theirs move up. A press made after moving the mouse there, or by finger more than 0.7 s after the page was drawn anew, works on the control that is there now. It can switch another member's explicit-content filter: at 1280 x 900 the place of Sam's Remove becomes Priya's switch. A mouse that rests there, and a finger within 0.7 s, are held, and the page says so.
- **The keyboard, just after a choice that saves.** From a choice in a menu, a confirmation or a show's settings that saves something until the page has been read again, 1 to 2 s in our runs, the buttons that save and the ⋯ menus are off. A click by control (`locator.click()`) waits for them, but a key pressed on one of them then (`locator.press('Enter')`) does nothing: 82 of 83 presses 0 to 500 ms after at 1280 px and 81 of 83 at 390 px, each of which worked when pressed again later. Links and the account menu work at once (0 lost), and so does everything after Cancel or ×, and on the page that a form opens. It is the same on `66ba1f4` (82 of 83, 81 of 83).
- **A refusal that comes late** still moves the page, by 99 to 218 px in our tries.
- **A form whose answer was lost** brings its message into view, so Cancel moves up by about 98 px. A press at its old place meets nothing.
- **Leaving a slow Create playlist** after 1 s and opening the form again shows the old name, locked, and then that it is finished. Nothing is lost; Close leaves it.
- **A very long title** in search results can still end in "…" in a narrow window. "You Can’t Hurry Love (live at Jools' Annual Hootenanny)" shows 68% of itself at 861 px and is whole from 1000 px.
- **The album link beside a "Clean version" mark.** In narrow windows the artist and album give way to the mark. In ten searches on Priya's account the link was out of sight in 52 of 134 marked rows at 861 px, as before, and in 28 at 880 px, 21 before. In our own four searches it was also out of sight in one row at 1024, 1060 and 1100 px; at 1100 px that row still had it before. The song's ⋯ menu names the album and links to it at every width.
- **The top result** of a search shows neither E nor "Clean version". The page of an explicit song shows its E and a link to the clean version.
- **Waiting for a form.** Cancel does nothing for up to 1 s after the form is sent. After an answer later than 1 s it takes one more press to open the result. For 1.5 s after the result's page opens, a press by place where the form stood does nothing; a scroll ends this.
- **A song added elsewhere** while songs are being looked for: the Add buttons stay in place, and the links above them move.
- **After a row at the top has gone** because of a change elsewhere, an empty band of its height stays until the page is scrolled.
- **Names of picture tiles** on Home and in Your Library, and some titles in search at 320 px, are still cut with "…".
- The known limits of the [revision of 2026-12-27](#revision-of-2026-12-27-package-5b63176) still hold, except that after a late answer, and when the page finds out about a lost change, the controls in sight now stay in place.

### Runs for the package `4dcaf79`

2027-01-01, Node v22.23.5. The browser steps ran on two commits, each named below; the other checks ran on the committed package `4dcaf79`, from a fresh `git archive` or a clean clone.

| Run | Result |
| --- | --- |
| **Browser test, on `4dcaf79`: the parts that open a search or a song table** | 486 checks over 160 steps in 8 parts pass, none run a second time. |
| **Browser test, on `92e8cce`: the new and changed steps, and those its change touches** | 519 checks over 249 steps in 12 parts pass, none run a second time. |
| Browser test, whole | **Not run again.** The last whole run, and [report.json](tidepool/evidence/report.json), are from `5b63176`. Both parts above started from clean clones, in installed Google Chrome 159.0.8154.113 with Playwright 1.56.1 ([evidence README](tidepool/evidence/README.md#revision-of-2027-01-01-what-was-run-on-92e8cce-and-on-4dcaf79), with a report for each part) |
| `npm test` in `apps/tidepool` | 68 of 68 pass |
| `node runtime/cli.cjs verify --app apps/tidepool` | passed, 50 checks ([node22](tidepool/public-runtime.node22.json)) |
| `examples/mcp-walkthrough.cjs` | passed, 170 checks, 424 calls traced ([node22](tidepool/mcp-walkthrough.node22.json)) |
| `examples/dataset-demo.cjs` | passed, 160 checks, load request 1,399,480 bytes ([node22](tidepool/dataset-demo.node22.json)) |
| `node runtime/ci/verify-submissions.cjs . <out> 43bb3f3ab2cf2c48863205ce97470c325d1ab6ca`, the command of the CI job | `tidepool: PASS` (`full: false`), the same package hash, from a clean clone |
| Data and builders | `build-contracts`, `build-fixtures`, `build-dataset` and `coverage-report.cjs --record-kinds` leave the package byte for byte the same; `coverage-report.cjs --json` is the committed [coverage.json](tidepool/coverage.json); `tests/realism.cjs` finds 0 problems; `dev/check-pictures.cjs` passes |
| **Real data:** `check_real_data.py` of the `env-real-data` skill (`main` at `43bb3f3a`) | **FAIL** (exit code 1), 8 lines, by default and with `--dataset data/evaluation/dataset.json` ([report](../../apps/tidepool/evidence/data/real-data-report.md); [below](#the-real-data-files)) |
| Layout (`gui-layout-compare`) | not measured again. On the 14 measured pages at 1360×900, every element has the same place and size on `66ba1f4` and `92e8cce`, apart from three added wrappers (two without height, one around the status line). `0b53c6f` changes no place or size at 1280 px and wider. The screenshots are identical, apart from Home, which differs from load to load in both versions |
| Merge with upstream `main` at `43bb3f3a` | not merged; no conflict with `main` at `43bb3f3a` (`git merge-tree --write-tree`, tree `32b1b48`) |

**Not run for this revision:** these sequences of the browser test: `w5-forbidden`, `ex3-flight`, `read-only`, `feed-text`, `lost-answers`, `small-screen`, and 28 of the 38 steps of `reload`; the load check, the base validator's own copy and the repository suite (all three from `5b63176`); Node 18; Playwright's own Chromium. Safari, Firefox, a real phone, a screen reader and zoom were not tried: touch was tested with touch events in Google Chrome.

### The real-data files

`apps/tidepool/evidence/data/` now also holds the files of the `env-real-data` skill: a label for each record (`labels.json`), the manifest (`real-data.json`) and the check's full output (`real-data-report.md` and `.html`). The labels were made again from the saved answers of 2026-12-14 and came out byte for byte the same. Those answers stay on the contributor's computer.

**The check fails**, and nothing was relabelled to pass:
- artists, albums, tracks and shows have no count from the product to compare with, because none is published where a signed-out visitor can read it (4 lines);
- the three plans are Tidepool's own, so they have no source and no collection statistics (2 lines);
- the pictures of three example records beside their source pages are not made (2 lines).

### One stricter count of real records

Until now `dev/coverage-report.cjs` and [coverage.json](tidepool/coverage.json) counted a track or an episode as real although Tidepool had computed a field in it, such as a file size. The labels of the real-data check count such a record as mixed. Now every count follows the labels. **The result is weaker:**

| | Before | Now |
| --- | ---: | ---: |
| All records: wholly real, of 4,383 | 1,331 (30.4%) | 604 (13.8%) |
| All records: mixed | 1,350 | 2,077 |
| All records: real or mixed | 61.2% | 61.2% |
| Dated records: wholly real, of 2,319 | 824 (35.5%) | 316 (13.6%) |
| Months in which wholly real dated records outnumber synthetic ones | 8 of 24 | **0 of 24** |
| Months in which real and mixed ones together do | 10 of 24 | 10 of 24 |

- **Wholly real:** every fact the record stores comes from a public source. These are the artists, the releases and four shows.
- **Mixed:** a real record in which Tidepool computed or set at least one field. These are all 1,425 tracks and all 652 episodes of the four real shows.

No record changed, only how it is counted. `coverage.json` was written again, so it is no longer byte-identical to the one of `5b63176`; its real shares and their wording differ, and its dates and totals do not. Older sections of this report keep the figures of their time and link to the same `coverage.json`, which now shows the new ones.

**Out of date:** the `transformations` text in `data/evaluation/dataset.json` still says that only the episodes of NASA's feeds are mixed, and calls the field `size`. By the count above all 652 are mixed, and the field is `bytes`. That file is data, so this revision leaves it alone.

## Revision of 2027-01-02 (package `7ce2342`)

Nobody asked for this change. After the push of `e913e4d` (2027-01-01) our own checks found that the page could call a saved change "not saved". One commit, `7ce2342`, fixes it: the page (`gui/src/app.js`), the two READMEs and the browser test. No tool, input, output, stored field, business rule, seed, fixture or task data changed.

The package is now `7ce2342` (git tree of `apps/tidepool` `3872e151012bc20346d617d65e7422c45f9a95f2`, package SHA-256 `73f1e0e47dd2a4eda6265219e685560266b9f2cf122eb923a0ced6d8ccb0ba71`).

### What was wrong

When the answer to a change is lost, the page sends the same request again, with the same request ID. Tidepool then returns its stored answer instead of making the change twice. That repeat can itself meet an error of the Host, such as 400 or 403. The page took such an error as proof that nothing had been saved:

- It said "your change was not saved … nothing was changed", and listed the change as not saved, although Tidepool had saved it.
- It forgot the request. A second press went out as a new one: a second playlist was made, a song could move twice, a switch could go back.

### What changed

- **Only Tidepool's own refusal says "not saved".** After any other error the page says that it is not known yet. It keeps the request and goes on asking with the same ID, also after the page is loaded again and when the session ends meanwhile.
- **A way out.** While it is not known, no other change is sent. The list at the top names the open change and has "Stop checking", which asks first. Then other changes can be made again. The given-up change, made again, goes out as the same request. A playlist that had been made after all is not made twice: "“…” had been created already, and no second one was made. Create it again to have two." That also holds when another playlist of the same name was made in between.
- **An old answer no longer stands for what is saved now.** Suppose 6 episodes were saved and the answer lost, and someone then set 3. The answer to the repeat is still that of the 6. The page now looks at Tidepool's version too and says: "Your earlier change was saved, once (…), but something has changed in Tidepool since then. This page shows what is saved now." A press that was not sent is named as not sent. Where the page already showed the 3, the same press is a new change and is stored.
- **A request stays in its session.** A kept request is sent only in the Host session it was made in. In a new session, for example after a restart of the Host, the page says once that it is not known whether the last change was saved, and to check before making it again.

### New steps, before and now

`unclear-answers` is a new sequence of 15 steps, each at 1360 px with the mouse and at 390 px by finger.

| Steps | Before | Now |
| --- | --- | --- |
| 1 to 8: a refused repeat, an error as the first answer, Stop checking, a session that ends | `e913e4d`: 0 of 16 pass | 16 of 16 |
| 9: a given-up playlist, another of its name, the first again | an earlier state of this change: 0 of 2 | 2 of 2 |
| 10 and 11: an old answer, another value stored | an earlier state of this change: 0 of 4 | 4 of 4 |
| 12 and 13: the person's own 6, 3 and 6 | an earlier state of this change: 4 of 4 | 4 of 4 |
| 14 and 15: two runs, one after the other at the same address | an earlier state of this change: 0 of 4 | 4 of 4 |

Steps 9 to 15 were written for faults of the first forms of this change, which were never pushed. They were not run on `e913e4d`. All steps are described in the [evidence README](tidepool/evidence/README.md#revision-of-2027-01-02-what-was-run-on-7ce2342), with pictures at both widths.

### Runs for the package `7ce2342`

2027-01-02, Node v22.23.5. The browser steps ran on exactly the files of `7ce2342`, shortly before they were committed; the package hash in each report is the same. The other checks ran on the commit, from a fresh `git archive` or a clean clone.

| Run | Result |
| --- | --- |
| **Browser test: the new steps, and the older ones about lost answers, writes in progress and ended sessions** | 243 checks over 123 steps in 11 parts pass, none run a second time ([a report for each part](tidepool/evidence/README.md#revision-of-2027-01-02-what-was-run-on-7ce2342)) |
| Browser test, whole | **Not run again.** The last whole run, and [report.json](tidepool/evidence/report.json), are from `5b63176` |
| `npm test` in `apps/tidepool` | 68 of 68 pass |
| `node runtime/cli.cjs verify --app apps/tidepool` | passed, 50 checks ([node22](tidepool/public-runtime.node22.json)) |
| `examples/mcp-walkthrough.cjs` | passed, 170 checks, 424 calls traced ([node22](tidepool/mcp-walkthrough.node22.json)) |
| `examples/dataset-demo.cjs` | passed, 160 checks, load request 1,399,480 bytes ([node22](tidepool/dataset-demo.node22.json)) |
| `node runtime/ci/verify-submissions.cjs . <out> 43bb3f3ab2cf2c48863205ce97470c325d1ab6ca`, the command of the CI job | `tidepool: PASS` (`full: false`), the same package hash, from a clean clone |
| Data and builders | `build-contracts`, `build-fixtures`, `build-dataset` and `coverage-report.cjs --record-kinds` leave the package byte for byte the same; `coverage-report.cjs --json` is the committed [coverage.json](tidepool/coverage.json); `tests/realism.cjs` finds 0 problems; `dev/check-pictures.cjs` passes |
| Merge with upstream `main` at `43bb3f3a` | not merged; no conflict (`git merge-tree --write-tree`, tree `d14e3de`) |

**Not run for this revision:** the rest of the browser test. The [evidence README](tidepool/evidence/README.md#revision-of-2027-01-02-what-was-run-on-7ce2342) names each sequence and the commit it last ran on; among them are the song tables, search, the kept and refused saves, the plan changes and most steps about presses. Also not run: the load check, the base validator's own copy and the repository suite (all three from `5b63176`), the layout measurement, the real-data check (its data are unchanged), Node 18 and Playwright's own Chromium. Safari, Firefox, a real phone, a screen reader and zoom were not tried.

**Failures seen while the change was written,** each fixed before these runs:

- An earlier state failed three existing steps: a restart of the Host while a write is held, and two steps of the read-only run. The cause was the "Stop checking" button, which was in the page while hidden. Now it is there only while it is offered.
- Another state failed a step of `accounts`, because the sentence about an earlier session was kept for an account that had been left. It is no longer kept.
- The new steps with two runs failed twice, and the last case of steps 10 and 11 failed until it was corrected: mistakes in the test, not in the page.
- An older step of `reload`, "a press that begins while the controls are off", failed four times because of its own timing. It now has the answer ready first, and repeats the case when it took too long.
- `reload` reached our 30-minute limit once, unfinished, and then ran in two parts.

### Known limits of the revision of 2027-01-02

- **A form with an unsaved choice keeps it.** When another value is stored meanwhile, the page says "Something changed elsewhere. This page updates when you finish here.", and the form goes on showing the person's own choice, not the stored value. Refresh shows the stored one. It was so before, also without a lost answer.
- **An unrelated change brings the same words.** "Something has changed in Tidepool since then" looks at Tidepool as a whole, not at the one record. So any other change, such as an episode played elsewhere, brings it too, and may cost one more press.
- **After a restart of the Host, a press can make a second playlist.** The page cannot ask about a request of an earlier session. It says once that it is not known whether the change was saved, and to check before making it again. Create pressed without checking then makes a second playlist, if the first was saved.
- **While the Host goes on refusing,** the change that was given up cannot be made in that tab: pressed again, it goes out as the same request, and the page says that it is still not known. Other changes can be made.
- **A given-up playlist or invitation is remembered** until the same one is made again, the run is reset or the session ends. Making a playlist of that name on purpose then takes one more press; the page says so.
- **Another account opened in between.** If another account is opened in the tab first, the sentence about the last change of the earlier one is not said.
- **When reading keeps failing,** "what is saved now could not be read" gives way after about 6 s to the usual messages, while a finished form still shows what was sent. The line can also end in "nothing was changed", which is about the reading, beside "was saved, once".
- **An invitation, after an unrelated change.** Sent again after a lost answer, it is refused with "already has an open invitation". That is true, and there is one invitation, but the page does not say that the first press made it.
- **The faults were planted.** The tests make the Host answer a repeat with 400 or 403, or drop the connection. We found no ordinary event that makes it answer a repeat with 400.
- The known limits of the [revision of 2027-01-01](#known-limits-of-the-revision-of-2027-01-01) still hold.

## Plan and implementation

Everything in the plan's first version is implemented:
- the 33 operations it lists, all named `tidepool.<name>` (16 reads, 17 writes);
- the seven events, with the lookup rules of the approved revision;
- the state and lifecycle rules, with time-based states stored as due times and derived from the clock;
- the main family's fixture and a second family's task data;
- evidence for the three example requests.

The README has the operation list, the rules, the data a task can use for each request, and a proposal-row-to-evidence table.

The plan's three open questions were answered in review and are implemented that way:
- an explicit track stays in a playlist and is skipped for a filtered member;
- `speaker_hint` is stored but never used for authorization;
- fixtures are MIT.

The suggestion to cover history from 2026-01-01 is followed.

**Approval-review items resolved:**

- **Item 1, events that point at records the Agent creates.** Resolved in the approved revision and implemented as written:
  - `playlist.edit` finds a playlist by `playlist_ref: {owner_member_id, name}`, ignoring case and surrounding spaces, or a seeded one by `playlist_id`.
  - `family.invite_response` finds the invitee's one open invitation by `invitee_person_id`.
  - Lookup failures return `target_not_found`, `ambiguous_target` or `not_collaborator`, with nothing changed and no receipt, so the same `event_id` can be retried.
- **Item 2, caller identity and per-member narrowing.**
  - The caller comes from the seed's `account_id` and `owner_person_id`, which only Infra loads. `validateSeed` checks the pair against `binding.json` and maps it to exactly one active member. "Sam's account" is a separate instance.
  - Every member-scoped tool takes the member as `id`, and changes go in `patch`, so Core's policy `ids` and `fields` constraints apply directly.
  - On top of that, the App returns `forbidden` for another member's records and for non-managers on manager tools.
  - The plan tools take the manager's own `id`. `members.invite` takes a person ID, so `ids` lists for it hold person IDs.
- **Item 3, billing between period end and the payment event.**
  - Periods are calendar months from the billing anchor, derived from the clock; nothing is stored when a period starts.
  - In between, the plan is the one in effect at that instant, the status stays `active`, and the new invoice reads `pending`.
  - An upgrade applies at once and adds its prorated difference to the next invoice.
  - `plan.preview_change` and `plan.confirm_change` share one classification, and the quote is read from a trial copy.
  - The README gives worked examples.
- **Item 4, prefixes.** All 33 tools are `tidepool.<name>`.

**Where the implementation adds to the plan's wording:**

- **List versions.** `upnext.set` requires `expected_list_version`, and `playlists.update_tracks` takes an optional `expected_track_version`. A mismatch returns the App code `list_version_mismatch`; `stale_version` stays Core's.
- **App use of `invalid_arguments`.** The App returns it for:
  - a blank playlist name;
  - a track already in the playlist;
  - the owner listed as collaborator;
  - follow settings that differ from an existing follow;
  - choosing the plan in effect, or a downgrade already scheduled, with nothing to revoke.
- **Playlist operations.** They name tracks by ID. An `add` past the end appends, because an event author cannot know the length of a playlist the agent created.
- **Auto-download "newest *n*".** It releases older auto-downloads of the show on that device.
- **Auto-delete window.** It counts from the later of when the episode was played and when it was downloaded. A new follow's auto-delete applies to downloads already played.
- **Who `payment_due` blocks.** Upgrades at any time while a payment is due; new downloads only after the grace period.
- **Accepted invitations.** They create a predictable member ID, such as `mem-ana`.
- **Member removal.** It also hides the member's own shared playlists from the family and counts them in the impact. `family.get` shows other members' download counts to the manager only.
- **Choosing the plan in effect** with `plan.confirm_change` revokes a scheduled change.
- **Offline check display.** The offline-check due time is shown in the current clock's offset.
- **Reference replies.** The walkthrough's replies are evidence for the data and tools, not model trials. Hand-written wording is filled in from tool results, and checks compare each reply's facts with what the account read.

## Package boundary

- **Imports.** The App's own code imports only Node built-ins and its own files. `service.cjs` is the provided launcher and the only App file that loads the runtime; the walkthrough, the dataset demo, the web launcher and the browser test find the runtime in the checkout, and the browser test also needs Playwright (below).
- **Diagnostics.** The optional diagnostics adapter carries IDs and counts only and swallows its own errors, so it cannot change business results. It has no dedicated test.
- **Copies and discovery.** `tests/schema-validator.cjs` is a copy of the public validator. The walkthrough finds the runtime by walking up to the checkout, or through `PALE_RUNTIME_ROOT`.
- **Web page.** The page runs on the public Web Host, `runtime/web/server.cjs`, as on `main`: it serves an App's own files (`gui/public/`, the pictures). Historical: on 2026-12-06 the four Host commits that do this were cherry-picked from the sibling Apps' branches; they are on `main` now, and this branch's `runtime/` equals `main` at `2fab224d` (as at `02a6c570` and `ee1be4b`). Like the walkthrough, `examples/web.cjs` (the launcher) and `tests/browser.cjs` (the browser acceptance) find the runtime in the checkout. `tests/browser.cjs` is the only file that needs Playwright, the repository's pinned browser-test dependency, and is not part of `npm test`.
- **Scope.** Against `main` the branch adds `apps/tidepool/`, this report with `docs/validation/tidepool/`, and `proposals/environment/tidepool-audio.md`, the approved proposal (unchanged since the approval commit). `runtime/` is unchanged: it equals `main` at `2fab224d` (the branch merged `main` at `4d815e7`; nothing under `runtime/` changed on `main` since). No registry file is changed.

## Data and licence

- **`data/evaluation/`**: the 2025-2026 evaluation dataset described above, rebuilt by `dev/build-dataset.cjs`: 3,541 records (1,382,946 bytes as compact JSON; counted by kind, every track included, 4,383 records, 61.2% real or mixed and 13.8% wholly real, by the [stricter count](#one-stricter-count-of-real-records) of 2027-01-01), a real catalogue of artists with a licensed photograph only (267 artists, 333 releases, 1,425 tracks) and a synthetic family (since 2026-12-14; [Revision of 2026-12-14](#revision-of-2026-12-14-the-216-re-review-of-2026-12-09-and-the-answer-of-2026-12-12)).
- **`fixtures/minimal.json`** (850 KB): the ten real artists who play the proposal's artist parts (Bonobo and Olivia Dean in the *Halcyon Tramline* and *Kestrel Junction* parts since 2026-12-17), their 16 albums and 264 tracks (62 explicit tracks with clean versions), 8 shows (four real) and 373 episodes, and a four-member family with seven devices. History runs from January 2026: 570 sessions, progress, 9 follows and 2 ended follows, 101 downloads, 175 notices, 5 playlists, eleven monthly payments and one declined invitation. It counts 1,246 records in `contribution/dataset.json`.
- **`examples/task-data/`**: the second family's seed (343 KB, 685 records), binding, policies, dataset and a payment event.
- **Events and policies:** `examples/events/` holds an example of each event type, and `examples/policies/` holds a narrowing policy.
- **Generation:** `dev/import-real-catalog.cjs` reads the real sources into `data/real/` (raw answers stay outside the repository); `dev/build-fixtures.cjs` and `dev/build-dataset.cjs` build the seeds from that snapshot and the families' history. The four synthetic shows' episode titles and notes are written one by one in `dev/catalog-text.cjs`, with release times in `dev/release-schedule.cjs`. The families' history is drawn from seeded random streams (20260103, 20260104, 20260115; 20260121 for playlist additions and the invitation, 20260203 for charge times) around each member's routines, and downloads, deletions and notices are derived from it by `dev/download-history.cjs`.
- **Provenance:** the music catalogue and four of the eight shows are real: MusicBrainz and Wikidata (CC0), NASA's three podcasts (public domain in the United States) and Hacker Public Radio (CC BY-SA 4.0): facts, and each real show's own description and episode notes as plain text (text policy `licensed`), each record with its source in `data/real/` and each source in `contribution/dataset.json` with its licence, terms URL and collection time. The family, Tidepool's plans and four shows are written for the package. There are no media assets for the App's tools (`capabilities.resources` is `false`); the web page has 275 Wikimedia Commons photographs in `gui/public/img/` (267 artist portraits and 8 show pictures), each under its own licence and credited, screened by `dev/pictures/screen.cjs` and checked by `dev/check-pictures.cjs` ([Revision of 2026-12-15](#revision-of-2026-12-15-the-audit-of-the-2026-12-14-revision)).
- **Licence:** code and the package's own records are under the repository's MIT License; the real catalogue facts and the feeds' own text keep their sources' terms (CC0, public domain, and CC BY-SA 4.0 for Hacker Public Radio's episodes and text, credited to their hosts; the text was shortened and its links left out, so it stays CC BY-SA 4.0); the photographs stay under their own Commons licences (`apps/tidepool/LICENSE`, `gui/public/img/credits.json`).

In `tidepool/reference-suite.node18.json`, report paths inside stage commands were rewritten from a local temporary directory to `.artifacts/`; `reference-suite.node22.json` is as the suite wrote it (the suite now records repository-relative paths). No other report was edited.

## Not claimed, and what remains

- No agent trials: model-agent runs are deferred for v1.
- The web page is local and for one signed-in member: the loopback Host binds one run, and each member's account is a separate run. There is no reviewer console. The maintainer has yet to record the added GUI scope.
- No reference capture of Spotify's Family management page, which needs a Family plan (the capturing account is on Spotify Free), or of a downloads page, which neither Spotify's nor Pocket Casts' web player offers.
- The page infers the family's time zone from the billing calendar's offset; no read names a zone. An exact zone needs a `time_zone` field on `family.get`, a tool schema change that is not made.
- The `gui-layout-compare` evidence (`apps/tidepool/evidence/layout/`, the GUI standard's part 3) is produced. Historical: the run of 2026-12-06 was below the pass mark (0.47, one pair unscored), and the run of 2026-12-08 passed at 0.51 over 13 pairs. The run of 2026-12-15, on the package of that revision, is 0.50 (0.5010), status `pass`, complete over 14 pairs, with no pair labelled qualitative by the stated rule and the 13 "more alike" flags explained ([Revision of 2026-12-15](#revision-of-2026-12-15-the-audit-of-the-2026-12-14-revision)). Historical: the run of 2026-12-14 gave 0.5002, but its `playlist` entry did not reproduce.
- No production deployment.
- Family state does not sync across App instances. Each member's account is a separate instance with its own copy of the family, and a write is visible only in the instance that made it.
- Open items:
  - The reviewer asked that example request 2 give the playlist name the event uses. The package uses "Road trip" (README Fixtures table and the `playlist.edit` example). This will be confirmed in the PR rather than by amending the approved proposal, which would need another design review.
  - The App name Tidepool Audio matches a real pro-audio shop; the name is fixed by the approved proposal, and the package uses no content from it. The proposal's own show and artist names are now only role names for the real records that play their parts (README, Parts played by real records).
  - One change at an earlier clock leaves later seeded records that assume the earlier state, without undoing the change: after an early `catalog.update` removal, the item stays removed, but later sessions of it remain. Availability changes are not dated, so there is nothing to check them against. (The similar item for `follows.remove` is closed; see the second follow-up review.)
  - Only the catalogue is seeded after the dataset clock (Nov. 24, 19:00 Pacific). The family's records after it would decide the three example requests (the trip, the queue, the playlist) before the Agent acts, and the first conflicting write at the default clock would replace or drop them. December episodes carry no notices or downloads, because `episode.publish` writes those; B37 checks notices and downloads up to the clock. Follows and availability carry no end time, so the data cannot date these records against the change, and they stay as history. The re-review of 2026-11-30 asks the maintainer to confirm this gap (no family records in December 2026) and that 2025 has only Priya's records, as the story has her on the Individual plan.
- Remaining:
  - independent maintainer reproduction and acceptance;
  - official PR CI on the implementation commit (`public-runtime (18)`, `public-runtime (22)`, `base-runtime-compatibility`), which awaits maintainer approval of the fork's workflow run;
  - human review of realism (the real catalogue, the generated family history and the four synthetic shows) and of the people and names written for Tidepool.
