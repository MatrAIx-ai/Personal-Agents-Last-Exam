# Kitewatch web page: GUI evidence

Kitewatch's plan was approved on [#253](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/253) (`/approve-plan b8f19fd`, 2026-11-30). The approved proposal has a "Web page plan": each core workflow gets a page laid out like the YouTube page it follows, "the same information in the same places, read the way a YouTube viewer reads it, under Kitewatch's own name and look." This round answers Chenngzz's implementation review of 2026-12-02 ([review](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/253#issuecomment-7337581920)). The evidence follows the GUI standard, [`docs/gui-standard.md`](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/4d815e7c/docs/gui-standard.md) on `main` at `4d815e7` (#348), and [`docs/submission-evidence.md` §1](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/4d815e7c/docs/submission-evidence.md#1-gui-reference-implementation-and-workflow-sequence) and the review checklist on `main` at the same commit (both unchanged since `a53babc`). This index gives the YouTube pages paired with the Kitewatch pages in the same state, the layout score of each pair, the ordered sequence for each core workflow and for the error, empty and read-only states, the core interactions, the expected failures, and the test that produced each step. The page and its use are described in the App README's [Web page](../README.md#web-page) section.

## Revision of 2026-12-17, after the third audit's browser run (code `dea2d2c`)

The third audit ran the browser test on a fresh `git archive` of `2171445`. It failed on one cancelled picture, 4.5 s after its page's last navigation. `dea2d2c` changes the test's rule for cancelled pictures, fixes a wait in W6 that the new rule's first rehearsal showed, and restores one description's full stop; the validation report's revision section gives each. `21da1c8` and its evidence commits `146c906` and `2171445` are superseded in this branch.
- **Code hash** of `dea2d2c` (the package without this folder, `tests/code-hash.cjs`): `82239d5e8f3309c6b2b545bb95310336acaae6a411d1c043a1198b7b4a2ce2d3`. `report.json` and `load-check.json` name it, with the code commit and a clean tree.
- **The browser test, twice**, in installed Google Chrome 159.0.8154.107: 262 checks over 227 steps in 33 sequences, PASS, both times.
  - In this package (`report.json` and every step screenshot come from this run, 2026-12-17, 08:18:41Z to 08:37:12Z; the screenshots were converted from PNG to JPG, quality 75, with macOS `sips`).
  - From a fresh `git archive` of `dea2d2c` (output outside the package): PASS, 262 checks over 227 steps in 33 sequences, 2026-12-17, 08:37:31Z to 08:56:11Z, with the same code hash (an archive has no commit to name); 194 picture loads cancelled, each while a navigation of its page came; every picture on screen loaded; 14 other aborts, all within 2 s of a navigation.
- **The load check** (`load-check.json`): 2 MCP clients reading back to back, 2 runs of 120 s, Home idle in installed Chrome: 1,694 MCP reads (none answered by Core's lock in these two runs), 88 page answers, none refused, 0 messages on screen, and no tool discovery by the background check.
- **Cancelled pictures, and pictures on screen.**
  - A picture whose load the browser cancelled (`net::ERR_ABORTED` on an image) is counted in its own bucket (`report.json`, `picture_cancelled`), and fails nothing by itself.
  - For each one, the bucket records what happened while its load was out: a navigation of its page, else a redraw of the page, else neither.
  - Every picture on screen at each step's end must have loaded (`pictures_on_screen`).
  - Every other aborted request is expected only within 2 s of a navigation of its page, before or after it, since a reload cancels the old page's requests just before its navigation is reported (`aborted`).
  - In this run: 248 picture loads cancelled, each while a navigation of its page came, none by a redraw alone and none later; 2,095 pictures on screen over 224 steps, every one loaded (the 3 steps of the stopped Host are not checked); 14 other aborts, all reads, all within 2 s of a navigation, 12 of them 10 ms or less before the navigation was reported.
- **The layout comparison stands as committed.** This code changes the test, and one description that no measured page shows. Its video is not in the measured search ("skywatching") or channel (Jet Propulsion Laboratory), is not the measured watch page, and is the 539th of Ines's 545 History rows, far below the measured part of History. Every score stands: desktop 0.75 over 12 pairs (0.7463), phone 0.86 over 9 (0.8603).

## Revision of 2026-12-17, after the third audit (code `21da1c8`, superseded in this branch by `dea2d2c`)

A third audit, of the `d32222c` set, found three places where the documents and the tree disagreed: the abort window, two titles that kept a leading centre and date code, and 5 descriptions that were still a file name. It also found a race between two reads of one part. `21da1c8` closes them; the validation report's revision section gives each. `d32222c`, its evidence commit `0362ff1` and its docs commit `c507ebf` are superseded in this branch.
- **Code hash** of `21da1c8` (the package without this folder, `tests/code-hash.cjs`): `6e247d19e4191801eeb45b5e11dee2101939cd69104ed2ed108013b7b99e3953`. `report.json` and `load-check.json` name it, with the code commit and a clean tree.
- **Everything below was run again on `21da1c8`:**
  - the browser test in installed Google Chrome 159.0.8154.107: 261 checks over 227 steps in 33 sequences, PASS (2026-12-17, 06:04:40Z to 06:24:03Z). `report.json` and every step screenshot come from that one run; the screenshots were converted from PNG to JPG (quality 75, with macOS `sips`), and `report.json` names the JPG files;
  - the load check (`load-check.json`): 2 MCP clients reading back to back, 2 runs of 120 s, Home idle in installed Chrome: 1,659 MCP reads (Core's lock answered 1 of them; two clients reading back to back may meet it), 88 page answers, none refused, 0 messages on screen, and no tool discovery by the background check.
- **The layout comparison stands as committed.** Every measured page, 12 desktop and 9 phone, was captured again with its picture on `21da1c8` (`capture/kitewatch.py --shots`, `--port 8946`, and `--phone --port 8947`, into a folder outside the package).
  - The facts of all 21 pages are identical to `candidate.json` and `phone/candidate.json` (the address aside), so every score stands: desktop 0.75 over 12 pairs (0.7463), phone 0.86 over 9 (0.8603).
  - Each picture was compared with the committed one, pixel by pixel. 10 are byte-identical. In the other 11, no pixel differs by more than 39 of 255 in any colour, on at most a few hundred pixels: the noise of photographs encoded again. A changed title would differ by far more, over thousands of pixels. So no measured page shows a record this code changed, and the committed pictures stand.
- **New in the browser test** (S9, now 18 steps; the drawer step of `d32222c` is now step 18): step 17, at 1360 px, two reads of one part that overlap. A Check for "moon" has its search held 2.5 s, and a Check for "mars" is made at once; then the same with Search as Tali. Each part shows one "Loading…" while both reads are out, then the answer for "mars", the words in the field, as "mars" alone shows it. The same sequence on `d32222c`'s `app.js` showed 2 labels and the "moon" answer under "mars".
- **Aborted requests:** 211 in this run (197 pictures, 14 reads), all within 2 s of a navigation of their page (the latest after 455 ms), 0 outside; a rehearsal with `--out` outside the package came first (PASS, 261 checks; 206 aborts, all within 487 ms).

## Revision of 2026-12-16, after the second audit (code `d32222c`, superseded in this branch by `21da1c8`)

A second independent audit, of the `caa3a2b` set, found reads outside a page change with no loading cue, two data gaps (must-fixes 7 and 8) and two stale figures. `d32222c` closes them, together with the decisions on the points that cycle left open and the audit's nits; the validation report's revision section gives each. `caa3a2b`, its evidence commit `08158ab` and its docs commit `caa4ea8` are superseded in this branch.
- **Must-fix 1, worded exactly:** 7 of the review's 10 got their own picture: 3 a frame from the Commons video, and 4 the creator's own thumbnail on PeerTube (`gui/public/img/credits.json`). Two had only black pictures and were removed. EMRIs left the seeds. The same pass removed 111 more videos whose own picture is a title card (72) or a talk's text slide (39).
- **Code hash** of `d32222c` (the package without this folder, `tests/code-hash.cjs`): `c91f1ecc4a94694933a1ca142a96d7a73fb1a6c3c409afd5dec740ee0d5caa4d`. `report.json` and `load-check.json` name it, with the code commit and a clean tree.
- **Everything below was run again on `d32222c`:**
  - the browser test in installed Google Chrome 159.0.8154.107: 260 checks over 226 steps in 33 sequences, PASS (2026-12-17, 04:13:22Z to 04:33:07Z). `report.json` and every step screenshot come from that one run; the screenshots were converted from PNG to JPG (quality 75, with macOS `sips`), and `report.json` names the JPG files;
  - the load check (`load-check.json`): 2 MCP clients reading back to back, 2 runs of 120 s, Home idle in installed Chrome: 1,497 MCP reads (none answered by Core's lock in these two runs), 88 page answers, none refused, 0 messages on screen, and no tool discovery by the background check;
  - the layout comparison: the channel and History pairs, desktop and phone, whose lists held "Mars pia26551" and "Happy 250th to the U S A", were measured again with their pictures (`capture/kitewatch.py --only channel,history --shots`, `--port 8946`, and `--phone --port 8947`). `capture/merge_facts.py same` finds their facts unchanged, so every score stands: desktop 0.75 over 12 pairs (0.7463), phone 0.86 over 9 (0.8603).
    - The new History pictures are byte-identical to the committed ones: the old History title was never in their captured part.
    - The two channel pictures (`layout/report/shots/app-49fac404….jpg`, desktop and phone) now show "Mars PIA26551 zoom and pan", and replace the old ones under the same names.
    - The first-screen crops (`kitewatch-channel.jpg`, `kitewatch-phone-channel.jpg`) end above that title, so they are unchanged.
- **New in the browser test** (S9, now 17 steps):
  - steps 15–16, at 1360 and 390 px, each read held 1.5 s: the watch page's Save, a History Preview after an earlier one, a Supervision check after an earlier one, and search as Tali with its Show more. Each keeps its part, dimmed, with "Loading…" and the loading bar, and the page busy, until its read answers;
  - step 17, at 390 px: with the guide drawer open, a click on the bell, and on a card's ⋮, closes it.
- **Aborted requests in their own bucket.** Each `net::ERR_ABORTED` now carries its time and route. It counts as expected only within 2 s after a navigation of its page (a goto, a reload, or an address change made by the test or by the page answering it); any other abort fails the run (`report.json`, `aborted`). In this run: 220 aborts (206 pictures, 14 reads), all within 2 s of a navigation of their page (the latest after 507 ms), 0 outside.

## Revision of 2026-12-16: the audit's fixes (code `caa3a2b`, superseded in this branch by `d32222c`)

An independent audit of the `7624e29` set found three code gaps and two inaccuracies in the documents. `caa3a2b` closes them, together with the audit's open points and its nits; the validation report's revision section gives each point. `7624e29`, its evidence commit `53c1cf4` and its docs commit `a2c3a0f` are superseded in this branch.
- **What the review's must-fix 1 came to, in plain words:**
  - 7 of the review's 10 videos got their own frame, and show it in both seeds.
  - Two had only black pictures (the *Perpetual Ocean 2* overlay layer and a 2013 Lunatics! test), so they were removed, and the trim's refill replaced them.
  - *Extreme Mass Ratio Black Hole Inspirals* left the seeds in that refill; it stays in the catalogue, and no picture of it ships.
  - The same pass removed 111 more videos whose own picture is a title card (72) or a talk's text slide (39), and kept 8 by look.
- **Code hash** of `caa3a2b` (the package without this folder, `tests/code-hash.cjs`): `33da4d0cb235178ab71e4943d88a8a3a6eaddb3a42450b39d32d7c8ead680a3e`. `report.json` and `load-check.json` name it, with the code commit and a clean tree.
- **Everything below was run again on `caa3a2b`:**
  - the browser test in installed Google Chrome 159.0.8154.107: 256 checks over 223 steps in 33 sequences, PASS (2026-12-16, 23:57:29Z to 2026-12-17, 00:17:04Z). `report.json` and every step screenshot come from that one run; the screenshots were converted from PNG to JPG (quality 75, with macOS `sips`), and `report.json` names the JPG files;
  - the load check (`load-check.json`): 2 MCP clients reading back to back, 2 runs of 120 s, Home idle in installed Chrome: 1,464 MCP reads (none answered by Core's lock in these two runs), 88 page answers, none refused, 0 messages on screen, and no tool discovery by the background check;
  - the layout comparison: every page of every pair, 12 desktop and 9 phone, was measured again on `caa3a2b` (`capture/kitewatch.py`, `--port 8946`, and `--phone --port 8947`). `capture/merge_facts.py same` finds 12 of 12 and 9 of 9 pages with their committed facts, so every committed facts file, score, report and picture stands: desktop 0.75 over 12 pairs (0.7463), phone 0.86 over 9 (0.8603).
- **New in the browser test: S9**, records deleted elsewhere, the guide drawer, the loading cue, tab titles and one instant, after the audit (14 steps):
  - a playlist deleted by a second MCP client (the agent) while its page is open, at 1360 and 390 px. It turns to Not found within one 3-second re-read, with no click, and Back, Forward and its address still work;
  - with the re-read held by an open Edit details form, Refresh shows Not found;
  - a save on the deleted playlist is refused as stale and ends on Not found. Every message is logged with the page's state, and the read is held 1.5 s: the message comes only over the redrawn page;
  - on a playlist renamed elsewhere, the stale message comes over the new name. With the re-read failing (HTTP 500, injected), only the failure is said;
  - a video removed by Infra's `video.delete` while its page is open says "No longer available" within one re-read, at both widths;
  - the guide drawer at 390 px on Home, and over a watch page at 1360: Escape closes it with the focus back on ☰, and a click outside closes it;
  - a sort, Show more, the Transcript tab and a search tab, each read held 1.5 s: the page dims under the loading bar, and both go once it is drawn;
  - a page change: the tab says "Loading… - Kitewatch" at once, then the new page's title;
  - a playlist created, deleted and created again under the same name, at one unchanged clock.

  S1 now holds the stale write's re-read and finds no message meanwhile. S7 checks each refused part's own words. S8's redirect checks the tab title.

## Revision of 2026-12-16: the re-review fixes (code `7624e29`, superseded in this branch by `caa3a2b`)

Chenngzz's re-review of package `031108c` (2026-12-16, "Small fixes") asked for ten fixes: a picture for the 10 videos that showed none, three routing faults, two keyboard and focus faults, and clean-ups of titles, descriptions, topics, picture authors and PeerTube times. The GUI points of the re-reviews of 2026-12-16 and of independent audits run before submission were applied to every App under review, this one included. The validation report's [revision section](../../../docs/validation/kitewatch-v1.0.0.md#revision-of-2026-12-16-the-re-review-fixes) answers each point.
- **This folder moved.** It was `docs/validation/kitewatch/evidence/`; it is now inside the package, merged with `layout/` and `data/`, as the reviewers asked for all four Apps of this round.
- **Which hash a report names.** The verifier's package hash covers every file under `apps/kitewatch/`, this folder included, so a report written here cannot name the hash of the package that holds it. The browser test's `report.json` and `load-check.json` therefore name:
  - `code_sha256`: the SHA-256 of the package without this `evidence/` folder, by the verifier's own algorithm (`tests/code-hash.cjs`; with `--with-evidence` it gives the verifier's hash, which checks the algorithm). For code commit `7624e29` it is `9e5c8d0af43adc3615434a9aaa9e8d802d2855536ac383ecda2c9e0083f6deb7`;
  - `code_commit`: the last commit that changed the package outside `evidence/`;
  - `code_tree_clean`: the package outside `evidence/` had no uncommitted change when the run started. Files in `evidence/` are written by the runs themselves, so they are not part of that check.

  The full package hash, evidence included, is recorded only outside the package: in `docs/validation/kitewatch/index.json`, the verifier, walkthrough and dataset-demo reports there, and the validation report.
- **What was regenerated, on code `7624e29`.** This is the sixth and final code commit of this revision. Five earlier sets are superseded in this branch:
  - the first code commit, `4b23a6e`, and its evidence commit `f06a8a7`: a scan of every title found file codes still inside some of them, so `136ea36` tightened the title rule;
  - `136ea36` and its evidence commit `ff8996a`: after they were made, the GUI points applied to every App under review added refusals in place (with input caps and address values) and a Host restart, which `1c9f8a2` added (evidence `8072b8b`, docs `bc9e7f6`);
  - `1c9f8a2`, `8072b8b` and `bc9e7f6`: a review of `1c9f8a2` found that the Supervision check and search as the child could still replace the page when a read failed, that a failed channel read would break the watch page, and that S7 had not refused a sub-read nor submitted the comment and playlist-name caps one character over. `23f4ece` fixed these and added the S7 steps (evidence `f1f1607`, docs `c098ea6`);
  - `23f4ece`, `f1f1607` and `c098ea6`: the decisions of 2026-12-16 (titles whose real words were removed, dark frames, the account read) and two missing S7 checks (address values, a retry that would be refused again). `1544dd5` applied them; its data changes moved 7 seed videos (evidence `99ae2a2`, docs `5f43db9`);
  - `1544dd5`, `99ae2a2` and `5f43db9`: the GUI points applied to every App under review then asked for extreme values, for a refused read of a page already standing to leave the page in place, for the loading state after a redirect and for a browser step showing that a route change closes the menus and the bell; an audit of the set also found stale figures. `7624e29` adds these, and corrects the figures by a script that recomputes them from the tree.

  Everything below was run again on `7624e29`:
  - the browser test in installed Google Chrome 159.0.8154.107: 242 checks over 209 steps in 32 sequences, PASS (2026-12-16, 18:57:31Z to 19:15:49Z). `report.json` and every step screenshot come from that one run; the screenshots were converted from PNG to JPG (quality 75), and `report.json` names the JPG files;
  - the load check (`load-check.json`): 2 MCP clients reading back to back, 2 runs of 120 s, Home idle in installed Chrome: 1,516 MCP reads (none answered by Core's lock in these two runs), 88 page answers, none refused, 0 messages on screen, and no tool discovery by the background check;
  - the layout comparison: the History page, the one measured page whose page changed (its two date pickers gained `min` and `max`), was measured again on `7624e29`, desktop and phone, with `capture/kitewatch.py --only history`; `capture/merge_facts.py same` finds its facts unchanged, so every committed facts file, score and picture stands: desktop 0.75 over 12 pairs (0.7463), phone 0.86 over 9 (0.8603). Each page's score is the one of `031108c` to two decimals except desktop Watch Later, 0.67 (0.6651) against 0.66: its facts changed on `1544dd5`, when the trim moved one of its videos. The facts of the other pages were the same on `4b23a6e`, `136ea36`, `1c9f8a2` and `23f4ece`, as refusals in place and a Host restart show only in error states and input caps; on `7624e29` the changes show only in error states, input bounds and a redirect, which no pair measures;
  - the Kitewatch side of every reference pair (`kitewatch-*.jpg`): the first screen of the layout comparison's pictures (1360×900 and 390×844), taken on `1544dd5`; the pages they show look the same on `7624e29`.
- **New checks in the browser test:**
  - S8, extreme values, refused reads of a standing page, the loading state after a redirect, and route changes:
    - 0, -1 and 2^53 in every number an address holds (History, Notifications, a channel, a search and the child's history; a watch position; the child's index; the credits page size): each page stands at the nearest valid value with its note in place, and no read is sent with the value;
    - the history range's date pickers carry `min` 2000-01-01 and `max` today; 0001-01-01, 9999-12-31, 1999-12-31 and tomorrow, set past the picker by script, each get "Pick days from January 1, 2000 to today." beside the form and send no read; a day inside the bounds previews its rows;
    - the position slider's ←, Page Down, End, → and Page Up stop at 0:00 and at the video's length;
    - Kitewatch answering `internal_error` ("App handler failed: RangeError …", injected) to a part and to the own read, and the Host answering HTTP 500 ("MCP request failed", injected): each shows "Kitewatch couldn’t answer just now.", never Core's or the Host's words; the Host error offers Retry, which loads the page;
    - the own read of a page already standing refused (`invalid_arguments`, injected) on Show more, Refresh and the End key: the channel, watch, Watch Later and Supervision pages stay as drawn, under their address, with "Kitewatch couldn’t read that, so the page shows what it read before."; Show more and Refresh then work;
    - Delete playlist with the Playlists read held back 3 s: the address is Playlists and the placeholders stand at once; the deleted playlist's page is gone;
    - Back with a ⋮ menu open, Forward with the bell open, and a guide link with both open: each closes them, with `aria-expanded` reset;
  - a scan rule on every page state: no text of Core or the Host ("App handler failed", "internal_error", "MCP request …", "Business operation not permitted", "Invalid request token", "Access link required" and the like).
  - S7, refusals in place, input caps and a Host restart:
    - one character over the cap in the search box (the box takes 200; 201 set and submitted gets Kitewatch's message, Home stays, the next search works);
    - search words and a transcript search over the cap in the address (the page stands with the message in place, no read is sent, the next search works), and 201 characters typed into the transcript search (it takes 200);
    - address values no read would take (`#/channel/ch-nasa/bogus/abc`, `#/search/mars/bogus/-5`, a watch position past the end with an unknown tab, `#/history/abc`, `#/notices/9999`, `#/supervision/99/x`): each page stands at the nearest valid value with "Part of this address isn’t valid, so Kitewatch shows the nearest page it has." in place; a valid address has no note;
    - sub-reads refused by Kitewatch with an injected `invalid_arguments` answer: the watch page's comments, transcript and channel, the Supervision history and channel list. Each is said in place and the page stands; the watch page's own video read refused is Not found; History with its only read refused offers Go to Home and no Retry, which would send the same refused read; Refresh, once the refusal stops, brings every part back;
    - the comment (10,000) and playlist-name (150) caps, each also submitted one character over (Kitewatch's own words, nothing written), and both Supervision search fields (200, the message in place, then a normal check and search);
    - Back with the Save dialog open (it closes and creates nothing);
    - a real Host restart on the same port and state folder: the calm message "This page’s access link is no longer valid. Open the link the Host printed.", 0 requests in the next 10 s, the old link pasted into the same tab keeping the calm view with no Retry, and the new link opening Home;
  - S6, the GUI points applied to every App under review: an address with a broken percent escape for each view that takes an ID and for search, loaded directly (Not found, the tab title "Not found - Kitewatch", and History working on the next click, as the page reads its session before the address) and by a link; empty IDs and IDs that cannot be one; an empty search; no tool discovery on six page changes; the ⋮ menu's `aria-expanded`, Escape and focus; a panel's summary, Escape and focus; the focus back on Save after Create in the Save dialog; required labels;
  - W5: the focus back on Save after a save from the Save dialog, on "+ New playlist" after Create, and on "Edit details" after Save;
  - S2: a page that could not load and a busy page set their own tab title. The page now discovers its tools when it loads, on Refresh and on Retry, never on a page change, so the S2 steps about tool discovery load the page afresh on their address.
- **The context picture** of the supervision N/A pairs is now `context-youtube-help-supervised.jpg` (the same picture as JPG), because the browser test now writes into this folder and replaces the PNG files of an earlier run at its start.
- **Not regenerated, still describing earlier packages:** the extra states (`extra-states.json`, extra-01 to extra-03, on `41e35c2`), the route sweep (`chrome-sweep.json`, on `41e35c2`), the Kitewatch side of the dialog and error references (`kitewatch-dialog-*.jpg`, `kitewatch-not-found.jpg`, `kitewatch-paused.jpg`) and the extra 4-client load run (`load-check-4-clients.json`). The browser test covers the states they show on this code.

## Revision of 2026-12-15: the audit fixes (package `031108c`, historical)

An independent audit of package `41e35c2` (2026-12-15) found wrong figures in the documents, five borderline thumbnails, titles about accidents or deaths that the child could see, and two refusals shown in the Host's own words. Package `031108c` fixes them on top of `41e35c2`, in three steps (`0a2a8ad`; `f3df81d` after a delta audit of it; `031108c`, which corrects two coverage lines of the App README); the validation report's [revision section](../../../docs/validation/kitewatch-v1.0.0.md#revision-of-2026-12-14-the-real-catalogue) lists each fix.
- **What was regenerated, on package `031108c`:**
  - the browser test in installed Google Chrome 159.0.8154.59: 203 checks over 180 steps in 29 sequences, PASS. `report.json` and every step screenshot of this folder come from that one run; the screenshots are converted from PNG to JPG (quality 75), and `report.json` names the JPG files;
  - the load check (`load-check.json`): 2 MCP clients, 1 run of 120 s, on `f3df81d`, whose code and data are this package's (the two differ only in two lines of the App README);
  - the Kitewatch side of the channel pair (`kitewatch-channel.jpg`, `kitewatch-phone-channel.jpg`), measured again at 22:31Z because the catalogue moved while the fixes were made; on this package the page lists the same 18 videos as on `41e35c2`, with the same facts (desktop 0.83, phone 0.72). Every other measured page reads the same data on this package, so its picture and facts stand.
- **New checks in the browser test (S2):** "Invalid request token" says "Your session expired. Reload the page." with Reload page, which opens Home again; a tool missing from `/api/tools` says "This action isn’t available."; neither shows the Host's words, and neither is asked again. After "Invalid request token" the background check sends nothing until the page is reloaded (S2 step 7). A tool discovery whose connection drops is asked again after a short wait (S2 step 11).
- **Not regenerated, still describing `41e35c2`:** the extra states (`extra-states.json`, extra-01 to extra-03), the route sweep (`chrome-sweep.json`), the Kitewatch side of the dialog and error references, and the extra 4-client load run (`load-check-4-clients.json`). The page code they exercise changed only in the two refusal messages and the tool-discovery retry, which S2 covers.

## Revision of 2026-12-14: the real catalogue (historical)

This section describes package `41e35c2`, before the audit fixes above. It answers Chenngzz's implementation review of 2026-12-09 (commit `2423c8f`), with their answers of 2026-12-12 and 2026-12-14. The validation report's [revision section](../../../docs/validation/kitewatch-v1.0.0.md#revision-of-2026-12-14-the-real-catalogue) answers it point by point.
- **The data:** the catalogue is now real (Wikidata, Wikimedia Commons and PeerTube). Every page in this folder shows those channels and videos, each with a frame of its own. The run's events act on Fennel Ridge Skywatch, a pseudonymous channel, so no event shows as a real organisation's act. The account's own records stay synthetic.
- **What was regenerated, on package `41e35c2`:**
  - the browser test in installed Google Chrome 158.0.8127.108: 198 checks over 179 steps in 29 sequences, PASS. `report.json` and every screenshot of this folder come from that one run; the screenshots are converted from PNG to JPG (quality 75), and `report.json` names the JPG files;
  - the extra states (`extra-states.json`, extra-01 to extra-03), in installed Google Chrome;
  - the route sweep (`chrome-sweep.json`), in installed Google Chrome;
  - the Kitewatch side of every reference pair (`kitewatch-*.jpg`): first-screen crops of the layout comparison's pictures, measured on this package's page and data. Every channel picture is now a photograph with no face, logo or readable text, and 461 videos show one of their own frames in place of a title card (also 461 on `031108c`). Desktop 0.75, phone 0.86 ([layout README](layout/README.md));
  - `reference-notifications.jpg`: now the first 900 px of the reference the notifications pair is scored against (the Home feed with the bell's panel open, saved 2026-12-05). The file here had still been the You page of the earlier rounds. The other YouTube pictures (`reference-*.jpg`) are unchanged.
- **New checks in the browser test:**
  - Show more to the last video on NASA's channel (over one read of 200), then Oldest (W1);
  - Show more on a search ("mars") to its last match, in the order `kitewatch.videos.search` returns (W1);
  - a channel's topic chip opens the topic filter (`#/search/#<topic>`), listing what `kitewatch.videos.search` returns for that topic (W1);
  - "Search as Tali" for "yo-yo": the yo-yo videos, titles first, no "You…" talk, and Show more to her last match (W6, after approved-only is turned off);
  - the Host's 403 "Business operation not permitted" under Core's lock, injected once on a read: the page asks again and shows the page with no error; "Invalid request token" and a tool missing from `/api/tools` are not asked again (S2);
  - the footer's Picture credits link at 390, 800 and 1360 px;
  - the tab titles;
  - "Give the playlist a name." in Edit details;
  - whole channel names on the phone Subscriptions page.
- **The dialog and error references:** Kitewatch's side (`kitewatch-dialog-save.jpg`, `kitewatch-dialog-pause.jpg`, `kitewatch-not-found.jpg`, `kitewatch-paused.jpg`) is retaken on this package with `dialog-references.py --kitewatch-only`, which loads no YouTube page. The YouTube side and its rows in `dialog-references.json` are those of 2026-12-03.
- **Earlier revisions:** the section "Revision of 2026-12-05" below, and the tables after it where they name earlier packages, are historical.

## Revision of 2026-12-05: real pictures, three layout pairs (historical)

This revision answers Chenngzz's GUI review of 2026-12-05 (commit `6be0e10`): the pictures were drawn, three layout pairs scored below the pass mark, and the tool marked 15 pairs "more alike another reference page".

- **What was regenerated, on `28c1c202`:**
  - the browser test, 174 checks over 161 steps, PASS (`report.json` and the screenshots of this folder, each step's JPG replaced);
  - the extra states (`extra-states.json`) and the route sweep (`chrome-sweep.json`), both PASS;
  - the layout comparison, in `apps/kitewatch/evidence/layout/` (desktop 0.75, phone 0.88, every pair above 0.60; the three named pairs now 1.00, 0.93 and 0.65, before 0.30, 0.47 and 0.50).
- **What was not regenerated, and still describes `13490c6`:** `base-runtime.json`, `public-runtime.node18.json` and `.node22.json`, `reference-suite.node18.json` and `.node22.json`, `dataset-demo.*.json`, `mcp-walkthrough.*.json`, `coverage*.json` and `index.json`, and the prose of `../kitewatch-v1.0.0.md` above its revision section. The data, the tools and the runtime did not change in this revision, only the web page, its pictures and its evidence, so these runs are not repeated. Nothing in the repository's CI compares them with the package hash.
- **Notifications pair:** its YouTube reference was saved again on 2026-12-05 (the Home feed with the bell's panel open) and the pair rose from 0.63 to 0.79; only that reference changed.
- **Not run:** the Node 18 runs, and the whole browser test in installed Chrome.
- **Pictures replaced after these runs:** after the browser run, the extra states, the route sweep and the layout run, a re-audit had 6 more pictures replaced (brands or readable text). The screenshots in this folder and the layout report's pictures were taken before that, so they may still show some of the replaced photographs; no page code or test changed.
- **The data review** the reviewer has deferred (2025-01 to 2026-12 coverage, a real anchor around November 2026) is not part of this revision.

## Implementation under test

| Item | Value |
| --- | --- |
| App code commit | `dea2d2cb7d2662f928c41dfb980c41b52c3efa2a` (the package outside `evidence/` clean: yes): the re-review fixes of 2026-12-16 on the real catalogue revision, with the GUI points applied to every App under review (refusals in place, a Host restart, extreme values, refused reads of a standing page), and the audit's fixes (topics, titles, descriptions, the guide drawer, a true stale message, the loading cue, tab titles, one instant), and the second audit's (reads outside a page change, the drawer with the bell and ⋮, the last glued lines, staff profiles), and the third audit's (two overlapping reads of one part, the last leading codes in titles, descriptions that were the file's own name), and the third audit's browser run (cancelled pictures counted apart, pictures on screen checked). |
| Code SHA-256 | `82239d5e8f3309c6b2b545bb95310336acaae6a411d1c043a1198b7b4a2ce2d3` (`code_sha256`: the package without `evidence/`; `node apps/kitewatch/tests/code-hash.cjs`). The package hash, evidence included, is in `docs/validation/kitewatch/index.json`. |
| Host | `runtime/web/server.cjs` of `main` at `a53babc`, merged into the branch (`b70bb20`), unchanged. It serves the page's pictures from the package's public folder (`"public": "gui/public"` in `contribution/gui.json`). |
| Browser | Installed Google Chrome 159.0.8154.107 (`--chrome`, `channel: 'chrome'`, headless), driven by Playwright 1.65.1 on Node v22.23.5, run on 2026-12-17 from 08:18:41Z to 08:37:12Z. |
| Viewports | Desktop 1360×900; phone 390×844. Every screenshot below is a JPG (quality 75) of the window at that size. |
| Browser time zone | `Asia/Kolkata`, so that times shown in the account's zone (`America/Los_Angeles`) cannot come from the browser's zone. Every page state is scanned for UTC times, Kitewatch IDs and Core's or the Host's own words (227 states, 0 hits). |
| Data and clock | The evaluation dataset (`apps/kitewatch/data/evaluation/`): the real catalogue of Wikidata, Wikimedia Commons and PeerTube, with the account's own records synthetic and the run's events on the pseudonymous channel Fennel Ridge Skywatch, loaded through Infra `env.load_seed` by `apps/kitewatch/examples/web.cjs`. Ines Calder's account with Tali's supervised account, and Joss Amari's own account (`data/evaluation/joss/`) in a separate run. Each video shows its own frame (`apps/kitewatch/gui/public/img/`, credited in `credits.json`). |
| Runs | `browser-kitewatch-a` (ines, sandbox, clock 2026-11-25T09:00:00-08:00); `browser-kitewatch-early` (ines, sandbox, clock 2025-01-02T12:00:00-08:00); `browser-kitewatch-joss` (joss, sandbox, clock 2026-11-24T19:00:00-08:00); `browser-kitewatch-read-only` (ines, scenario, clock 2026-11-24T19:00:00-08:00); `browser-kitewatch-gui-checks` (ines, sandbox, clock 2026-11-25T09:00:00-08:00); `browser-kitewatch-restart` (ines, sandbox, clock 2026-11-25T09:00:00-08:00; S7 stops its Host and starts it again on the same port and state folder); one account instance each |
| Layout comparison | Both sides of every pair on this code's page and data (`apps/kitewatch/evidence/layout/`): desktop 0.75 over 12 pairs (`search` and `history` qualitative), phone 0.86 over 9; complete, pass. The score supports the layout review; it is not App acceptance. |
| Result | PASS: 262 checks over 227 steps in 33 sequences ([report.json](report.json)); a second run from a fresh `git archive` of the code commit, PASS with the same counts |

Reproduce from the repository root (with Playwright 1.56.x and Google Chrome installed):

```sh
node apps/kitewatch/tests/browser.cjs --chrome --port 8941          # writes report.json and its screenshots into this folder
NODE_PATH=<Playwright> node apps/kitewatch/evidence/load-check.cjs 8948 --runs 2 --seconds 120 --clients 2 --chrome   # writes load-check.json here
node apps/kitewatch/evidence/extra-states.cjs --chrome --out .artifacts/kitewatch-extra
node apps/kitewatch/evidence/chrome-sweep.cjs . 4526 .artifacts/chrome-sweep.json --chrome --no-forbidden
PYTHONDONTWRITEBYTECODE=1 python3 apps/kitewatch/evidence/dialog-references.py --kitewatch-only --out .artifacts/kitewatch-dialogs
# The first command's screenshots were then converted from PNG to JPG (quality 75), and report.json names the JPG files.
# The layout comparison is reproduced as its README says (apps/kitewatch/evidence/layout/README.md).
```

## Evidence index

Each row is one sequence of the browser test. The reference column pairs a YouTube page with the Kitewatch page in the same state and at the same viewport; the layout column links that pair in the layout report with its score.

| Workflow / requirement | Scope | Reference pair (YouTube ↔ Kitewatch) | Layout | Implemented sequence | Business and MCP tests | Dependency result | Date report | Verdict |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Example 1: get the nephew’s weekend viewing out of the recommendations, keep Ines’s own rows | Required (example request 1; proposal tests T05, T08) | [YouTube](reference-home.jpg) ↔ [Kitewatch](kitewatch-home.jpg) (home); [YouTube](reference-subscriptions.jpg) ↔ [Kitewatch](kitewatch-subscriptions.jpg) (subscriptions); [YouTube](reference-history.jpg) ↔ [Kitewatch](kitewatch-history.jpg) (history) | [home 0.81 → pass](layout/report/index.html#home); [subscriptions 0.66 → pass](layout/report/index.html#subscriptions); [history 0.64 → pass, qualitative](layout/report/index.html#history) | [E1](#e1-example-1-get-the-nephews-weekend-viewing-out-of-the-recommendations-keep-iness-own-rows) (10 steps) | Browser test E1: the feed equals `kitewatch.feed.get` in order and reasons; feedback, subscriptions and history confirmed over MCP; business tests T05, T08 | N/A: no App dependencies | N/A | Passed |
| Example 2: find where this week’s Watch Later videos explain meteors and move those to Worth another look | Required (example request 2; proposal tests T01, T10) | [YouTube](reference-playlists.jpg) ↔ [Kitewatch](kitewatch-playlists.jpg) (playlists); [YouTube](reference-watch-later.jpg) ↔ [Kitewatch](kitewatch-watch-later.jpg) (watch-later); [YouTube](reference-transcript.jpg) ↔ [Kitewatch](kitewatch-transcript.jpg) (transcript); [YouTube](reference-playlist.jpg) ↔ [Kitewatch](kitewatch-playlist.jpg) (playlist) | [playlists 0.72 → pass](layout/report/index.html#playlists); [watch-later 0.66 → pass](layout/report/index.html#watch-later); [transcript 0.93 → pass](layout/report/index.html#transcript); [playlist 0.72 → pass](layout/report/index.html#playlist) | [E2](#e2-example-2-find-where-this-weeks-watch-later-videos-explain-meteors-and-move-those-to-worth-another-look) (8 steps) | Browser test E2: transcript matches equal `kitewatch.videos.transcript` and sit under their chapter headings; playlist order from `kitewatch.playlists.get`; business tests T01, T10 | N/A: no App dependencies | N/A | Passed |
| Example 3: Tali sees only her school’s channels; what she watched yesterday | Required (example request 3; proposal test T12) | N/A: the contributor manages no supervised account; the YouTube Help article is kept as labelled context only ([context](context-youtube-help-supervised.jpg)) | N/A (no YouTube page; see "N/A pairs") | [E3](#e3-example-3-tali-sees-only-her-schools-channels-what-she-watched-yesterday) (4 steps) | Browser test E3: settings from `kitewatch.supervision.get`; the check from `kitewatch.supervision.check`; rows from `kitewatch.supervision.history`; business test T12 | N/A: no App dependencies | N/A | Passed |
| Comment on What’s Up: November 2026, reply, and delete a comment with its replies | Required (proposal tests T14, T15) | [YouTube](reference-comments.jpg) ↔ [Kitewatch](kitewatch-comments.jpg) (comments) | [comments 0.90 → pass](layout/report/index.html#comments) | [W7](#w7-comment-on-whats-up-november-2026-reply-and-delete-a-comment-with-its-replies) (2 steps) | Browser test W7: comments from `kitewatch.comments.list` and `kitewatch.comments.thread`; business tests T14, T15 | N/A: no App dependencies | N/A | Passed |
| Example events applied through Infra appear after a reload | Required (the example events; proposal tests T03, T14, T16) | [YouTube](reference-watch.jpg) ↔ [Kitewatch](kitewatch-watch.jpg) (watch); [YouTube](reference-notifications.jpg) ↔ [Kitewatch](kitewatch-notifications.jpg) (notifications) | [watch 0.70 → pass](layout/report/index.html#watch); [notifications 0.77 → pass](layout/report/index.html#notifications) | [EV](#ev-example-events-applied-through-infra-appear-after-a-reload) (8 steps) | Infra `env.apply_event` for each example event, then the page after a reload; business tests T03, T14, T16 | N/A: no App dependencies | N/A | Passed |
| Search, a channel’s videos and a watch page | Required (proposal tests T01, T02) | [YouTube](reference-search.jpg) ↔ [Kitewatch](kitewatch-search.jpg) (search); [YouTube](reference-channel.jpg) ↔ [Kitewatch](kitewatch-channel.jpg) (channel); [YouTube](reference-watch.jpg) ↔ [Kitewatch](kitewatch-watch.jpg) (watch); [YouTube](reference-transcript.jpg) ↔ [Kitewatch](kitewatch-transcript.jpg) (transcript) | [search 0.60 → pass, qualitative](layout/report/index.html#search); [channel 0.83 → pass](layout/report/index.html#channel); [watch 0.70 → pass](layout/report/index.html#watch); [transcript 0.93 → pass](layout/report/index.html#transcript) | [W1](#w1-search-a-channels-videos-and-a-watch-page) (10 steps) | Browser test W1: results and chapter strips equal `kitewatch.videos.search` and `kitewatch.videos.get`; the channel equals `kitewatch.channels.get`; business tests T01, T02 | N/A: no App dependencies | N/A | Passed |
| Subscribe, change the notice level, read notifications | Required (proposal tests T03, T04) | [YouTube](reference-channel.jpg) ↔ [Kitewatch](kitewatch-channel.jpg) (channel); [YouTube](reference-subscriptions.jpg) ↔ [Kitewatch](kitewatch-subscriptions.jpg) (subscriptions); [YouTube](reference-notifications.jpg) ↔ [Kitewatch](kitewatch-notifications.jpg) (notifications) | [channel 0.83 → pass](layout/report/index.html#channel); [subscriptions 0.66 → pass](layout/report/index.html#subscriptions); [notifications 0.77 → pass](layout/report/index.html#notifications) | [W2](#w2-subscribe-change-the-notice-level-read-notifications) (2 steps) | Browser test W2: `kitewatch.subscriptions.list`; business tests T03, T04 | N/A: no App dependencies | N/A | Passed |
| Pause and resume history, change auto-delete, delete a range | Required (proposal tests T05–T07) | [YouTube](reference-history.jpg) ↔ [Kitewatch](kitewatch-history.jpg) (history) | [history 0.64 → pass, qualitative](layout/report/index.html#history) | [W3](#w3-pause-and-resume-history-change-auto-delete-delete-a-range) (7 steps) | Browser test W3: `kitewatch.account.get` and `kitewatch.history.list`; business tests T05–T07 | N/A: no App dependencies | N/A | Passed |
| Not interested on a feed video, then undo it on Feedback | Required (proposal tests T08, T09) | [YouTube](reference-home.jpg) ↔ [Kitewatch](kitewatch-home.jpg) (home). The Feedback page has no YouTube counterpart (N/A, below) | [home 0.81 → pass](layout/report/index.html#home) | [W4](#w4-not-interested-on-a-feed-video-then-undo-it-on-feedback) (2 steps) | Browser test W4: `kitewatch.feedback.list` and `kitewatch.feed.get`; business tests T08, T09 | N/A: no App dependencies | N/A | Passed |
| Create a playlist, reorder and remove items, edit it, delete it | Required (proposal tests T10, T11) | [YouTube](reference-playlists.jpg) ↔ [Kitewatch](kitewatch-playlists.jpg) (playlists); [YouTube](reference-playlist.jpg) ↔ [Kitewatch](kitewatch-playlist.jpg) (playlist); [YouTube](reference-watch-later.jpg) ↔ [Kitewatch](kitewatch-watch-later.jpg) (watch-later) | [playlists 0.72 → pass](layout/report/index.html#playlists); [playlist 0.72 → pass](layout/report/index.html#playlist); [watch-later 0.66 → pass](layout/report/index.html#watch-later) | [W5](#w5-create-a-playlist-reorder-and-remove-items-edit-it-delete-it) (7 steps) | Browser test W5: `kitewatch.playlists.get` order and privacy; business tests T10, T11 | N/A: no App dependencies | N/A | Passed |
| Block and unblock a channel, change the level and back, turn approved-only off, search as Tali | Required (proposal tests T12, T13) | N/A: the contributor manages no supervised account; the YouTube Help article is kept as labelled context only ([context](context-youtube-help-supervised.jpg)) | N/A (no YouTube page; see "N/A pairs") | [W6](#w6-block-and-unblock-a-channel-change-the-level-and-back-turn-approved-only-off-search-as-tali) (6 steps) | Browser test W6: `kitewatch.supervision.get` and `kitewatch.videos.search` with `as_supervised_id`; business tests T12, T13 | N/A: no App dependencies | N/A | Passed |
| Stale page after an independent update: the conflict is shown and the page reloads | Required (proposal: the stale sequence) | N/A: an error, empty or read-only state of Kitewatch’s own, with no YouTube counterpart | N/A | [S1](#s1-stale-page-after-an-independent-update-the-conflict-is-shown-and-the-page-reloads) (3 steps) | Browser test S1: `stale_version` shown and nothing applied; the page reloads the current state under the message; the next change commits | N/A: no App dependencies | N/A | Passed |
| Retry after a lost response | Required (a lost response; a failed page load) | N/A: an error, empty or read-only state of Kitewatch’s own, with no YouTube counterpart | N/A | [S2](#s2-retry-after-a-lost-response) (17 steps) | Browser test S2: the same request ID is resent and Kitewatch returns the stored receipt; one subscription over MCP. A page whose reads are cut says so in the page with Retry, and Retry loads it | N/A: no App dependencies | N/A | Passed |
| Links to records that do not exist | Required (not-found states, an address that is no page, and a reload) | N/A: an error, empty or read-only state of Kitewatch’s own, with no YouTube counterpart | N/A | [S3](#s3-links-to-records-that-do-not-exist) (5 steps) | Browser test S3 | N/A: no App dependencies | N/A | Passed |
| Malformed and empty addresses, tab titles, menus and panels by keyboard, and no repeated reads on a page change | Required (the GUI points applied to every App under review) | N/A: an error, empty or keyboard state of Kitewatch’s own, with no YouTube counterpart | N/A | [S6](#s6-malformed-and-empty-addresses-tab-titles-menus-and-panels-by-keyboard-and-no-repeated-reads-on-a-page-change) (8 steps) | Browser test S6 (and W5 for the focus after the panels’ writes) | N/A: no App dependencies | N/A | Passed |
| Refusals in place, input caps, and a Host restart | Required (the GUI points applied to every App under review) | N/A: an error state of Kitewatch’s own, with no YouTube counterpart | N/A | [S7](#s7-refusals-in-place-input-caps-and-a-real-host-restart) (9 steps) | Browser test S7 | N/A: no App dependencies | N/A | Passed |
| Extreme values, refused reads of a standing page, a redirect's loading state, route changes | Required (the GUI points applied to every App under review) | N/A: error, bound and loading states of Kitewatch’s own, with no YouTube counterpart | N/A | [S8](#s8-extreme-values-refused-reads-of-a-standing-page-the-loading-state-after-a-redirect-and-route-changes-closing-the-bell-and-menus) (12 steps) | Browser test S8; `tests/business.test.cjs` and `examples/mcp-walkthrough.cjs` for the same values over MCP | N/A: no App dependencies | N/A | Passed |
| Records deleted elsewhere, the guide drawer, the loading cue, tab titles, a re-create at one instant | Required (the GUI points applied to every App under review, after the audit) | N/A: error, loading and state changes of Kitewatch's own, with no YouTube counterpart to capture | N/A | [S9](#s9-records-deleted-elsewhere-while-their-page-is-open-the-3-second-re-read-refresh-a-refused-stale-write-the-guide-drawer-the-loading-cue-tab-titles-and-a-re-create-at-one-instant) (18 steps) | Browser test S9; `tests/business.test.cjs` ("Same instant") and `examples/mcp-walkthrough.cjs` for the same writes at one instant over MCP | N/A: no App dependencies | N/A | Passed |
| Empty states (an early-clock run) | Required (empty states) | N/A: an empty YouTube history (see "N/A pairs") | N/A | [S4](#s4-empty-states-an-early-clock-run) (3 steps) | Browser test S4, in a run at 2025-01-02 | N/A: no App dependencies | N/A | Passed |
| Joss’s separate run: paused history and no supervision | Required (the second account, in a separate run) | YouTube's paused History beside Kitewatch's: [YouTube](reference-paused.jpg) ↔ [Kitewatch](kitewatch-paused.jpg) (see "Dialog and error references") | N/A | [J1](#j1-josss-separate-run-paused-history-and-no-supervision) (2 steps) | Browser test J1: `kitewatch.account.get` and `kitewatch.supervision.get` (`not_found`) | N/A: no App dependencies | N/A | Passed |
| Read-only run (scenario profile limited to reads) | Required (proposal: invalid or denied, a read-only policy) | N/A: an error, empty or read-only state of Kitewatch’s own, with no YouTube counterpart | N/A | [S5](#s5-read-only-run-scenario-profile-limited-to-reads) (5 steps) | Browser test S5: write controls absent; a direct write returns HTTP 403 and `kitewatch.subscriptions.list` is unchanged | N/A: no App dependencies | N/A | Passed |
| Core W1: jump to a chapter of What’s Up: November 2026 | Required (core interaction for W1: visible result, reload, MCP readback) | [YouTube](reference-watch.jpg) ↔ [Kitewatch](kitewatch-watch.jpg) (watch) | [watch 0.70 → pass](layout/report/index.html#watch) | [C1](#c1-core-w1-jump-to-a-chapter-of-whats-up-november-2026) (3 steps) | Browser test C1: `kitewatch.videos.get` on a separate Agent client | N/A: no App dependencies | N/A | Passed |
| Core W2: change a channel’s notice level | Required (core interaction for W2: visible result, reload, MCP readback) | [YouTube](reference-subscriptions.jpg) ↔ [Kitewatch](kitewatch-subscriptions.jpg) (subscriptions) | [subscriptions 0.66 → pass](layout/report/index.html#subscriptions) | [C2](#c2-core-w2-change-a-channels-notice-level) (3 steps) | Browser test C2: `kitewatch.subscriptions.list` on a separate Agent client | N/A: no App dependencies | N/A | Passed |
| Core W3: pause watch history | Required (core interaction for W3: visible result, reload, MCP readback) | [YouTube](reference-history.jpg) ↔ [Kitewatch](kitewatch-history.jpg) (history) | [history 0.64 → pass, qualitative](layout/report/index.html#history) | [C3](#c3-core-w3-pause-watch-history) (3 steps) | Browser test C3: `kitewatch.account.get` on a separate Agent client | N/A: no App dependencies | N/A | Passed |
| Core W4: Not interested on an organisation’s video in the feed | Required (core interaction for W4: visible result, reload, MCP readback) | [YouTube](reference-home.jpg) ↔ [Kitewatch](kitewatch-home.jpg) (home) | [home 0.81 → pass](layout/report/index.html#home) | [C4](#c4-core-w4-not-interested-on-an-organisations-video-in-the-feed) (3 steps) | Browser test C4: `kitewatch.feedback.list` and `kitewatch.feed.get` on a separate Agent client | N/A: no App dependencies | N/A | Passed |
| Core W5: create a playlist | Required (core interaction for W5: visible result, reload, MCP readback) | [YouTube](reference-playlists.jpg) ↔ [Kitewatch](kitewatch-playlists.jpg) (playlists) | [playlists 0.72 → pass](layout/report/index.html#playlists) | [C5](#c5-core-w5-create-a-playlist) (3 steps) | Browser test C5: `kitewatch.playlists.list` on a separate Agent client | N/A: no App dependencies | N/A | Passed |
| Core W6: change Tali’s content level | Required (core interaction for W6: visible result, reload, MCP readback) | N/A: no supervised account (see "N/A pairs") | N/A | [C6](#c6-core-w6-change-talis-content-level) (3 steps) | Browser test C6: `kitewatch.supervision.get` on a separate Agent client | N/A: no App dependencies | N/A | Passed |
| Core W7: post a comment | Required (core interaction for W7: visible result, reload, MCP readback) | [YouTube](reference-comments.jpg) ↔ [Kitewatch](kitewatch-comments.jpg) (comments) | [comments 0.90 → pass](layout/report/index.html#comments) | [C7](#c7-core-w7-post-a-comment) (3 steps) | Browser test C7: `kitewatch.comments.list` on a separate Agent client | N/A: no App dependencies | N/A | Passed |
| Dates from the run clock, the same in two browser zones | Required (dates from the run clock; the GUI standard on clocks and zones) | [YouTube](reference-home.jpg) ↔ [Kitewatch](kitewatch-home.jpg) (home) | [home 0.81 → pass](layout/report/index.html#home) | [P3](#p3-dates-from-the-run-clock-the-same-in-two-browser-zones) (8 steps) | Browser test P3: every age on Home equals the one computed from the run clock; seven pages read the same in two browser zones | N/A: no App dependencies | N/A | Passed |
| A change made elsewhere appears on the open page without a click | Required (one state: a change made over MCP appears on the open page) | [YouTube](reference-subscriptions.jpg) ↔ [Kitewatch](kitewatch-subscriptions.jpg) (subscriptions) | [subscriptions 0.66 → pass](layout/report/index.html#subscriptions) | [P4](#p4-a-change-made-elsewhere-appears-on-the-open-page-without-a-click) (2 steps) | Browser test P4: a separate Agent MCP session writes; the page updates within the 3-second re-read and at once on window focus | N/A: no App dependencies | N/A | Passed |
| Every route: a direct visit, a reload, back and forward | Required (GUI standard part 4: reload, back and forward, direct visit) | All routes; no single reference | N/A | [P1](#p1-every-route-a-direct-visit-a-reload-back-and-forward) (20 steps) | Browser test P1: each route by a direct visit and a reload, then Back and Forward; full-row assertions on two long lists | N/A: no App dependencies | N/A | Passed |
| Every visible control responds | Required (GUI standard part 4: every visible control responds) | All routes; no single reference | N/A | [P2](#p2-every-visible-control-responds) (14 steps) | Browser test P2: each kind of visible control on 11 routes is used once and must react; disabled controls must give a reason; chips and hashtags must be links | N/A: no App dependencies | N/A | Passed |
| Small-screen pass | Required (proposal: a phone-size pass; phone references at 390×844) | [YouTube](reference-phone-search.jpg) ↔ [Kitewatch](kitewatch-phone-search.jpg) (phone search); [YouTube](reference-phone-channel.jpg) ↔ [Kitewatch](kitewatch-phone-channel.jpg) (phone channel); [YouTube](reference-phone-watch.jpg) ↔ [Kitewatch](kitewatch-phone-watch.jpg) (phone watch); [YouTube](reference-phone-playlist.jpg) ↔ [Kitewatch](kitewatch-phone-playlist.jpg) (phone playlist); [YouTube](reference-phone-home.jpg) ↔ [Kitewatch](kitewatch-phone-home.jpg) (phone home); [YouTube](reference-phone-subscriptions.jpg) ↔ [Kitewatch](kitewatch-phone-subscriptions.jpg) (phone subscriptions); [YouTube](reference-phone-history.jpg) ↔ [Kitewatch](kitewatch-phone-history.jpg) (phone history); [YouTube](reference-phone-playlists.jpg) ↔ [Kitewatch](kitewatch-phone-playlists.jpg) (phone playlists); [YouTube](reference-phone-watch-later.jpg) ↔ [Kitewatch](kitewatch-phone-watch-later.jpg) (phone watch-later) | [phone search 0.82 → pass](layout/phone/report/index.html#search); [phone channel 0.72 → pass](layout/phone/report/index.html#channel); [phone watch 0.95 → pass](layout/phone/report/index.html#watch); [phone playlist 0.89 → pass](layout/phone/report/index.html#playlist); [phone home 0.84 → pass](layout/phone/report/index.html#home); [phone subscriptions 0.93 → pass](layout/phone/report/index.html#subscriptions); [phone history 0.79 → pass](layout/phone/report/index.html#history); [phone playlists 0.86 → pass](layout/phone/report/index.html#playlists); [phone watch-later 0.94 → pass](layout/phone/report/index.html#watch-later) | [M1](#m1-small-screen-pass) (14 steps) | Browser test M1: document width at most 390 px on every page | N/A: no App dependencies | N/A | Passed |

## Reference pairs

The reference product is YouTube. The captures are workflow comparisons, not designs to copy: Kitewatch keeps its own name, kite mark, colours and data (the real catalogue, with the account's own records synthetic), and shows no YouTube logo.

Each pair below is the YouTube page and the Kitewatch page **in the same state, at the same viewport**, as the layout comparison measured them; the transcript pair is the one exception, stated under the tables. Each picture is the first screen of the measured picture (the comments pair shows the comments), so both sides are 1360×900 on the desktop and 390×844 on the phone. **Where they come from:**
- **YouTube's public pages:** captured live, signed out, by the committed script `apps/kitewatch/evidence/layout/capture/youtube.py`, on 2026-12-02 from 12:18:14Z.
- **YouTube's signed-in pages:** from pages saved by hand as MHTML ("Webpage, Single File") in the contributor's Brave browser (Chromium), whose ad blocking may have removed ad slots before the save: the desktop pages on 2026-12-02 between 07:14 and 07:24 UTC; the phone pages from YouTube's phone site (`m.youtube.com`, which `?app=m&persist_app=1` serves in a normal tab, so no device emulation was needed) on 2026-12-03 between 04:32 and 04:34 UTC, rendered at 390×844 and measured at 04:54Z. The MHTML files are not published, and each is named by its YouTube path, without a link.
- **Kitewatch:** every page but `search` measured with `capture/kitewatch.py` on 2026-12-14 at about 12:34Z (desktop) and 12:36Z (phone) on the working tree of an earlier local amend of package `41e35c2`; the two `search` pages at about 14:12Z on the working tree of a later local amend, after video search stopped matching topic tags (neither amend is in this branch). Between those trees and this package the page changed only in how it retries and when its background check warns, and in search's fields and topic links, and the data in five content levels, the child's refused attempts and, through the trim, 7 catalogue videos left out and 5 added. Measured again on `41e35c2` itself at 18:17–18:20Z, every page's facts are the same. During the fixes of 2026-12-15 the channel pair was measured again each time the catalogue moved, last at 22:31Z on this package's catalogue, where the page lists the same 18 videos and has the same facts as on `41e35c2`; every other measured page reads the same data on `031108c`, so its facts and picture stand (a row with "facts the same on `41e35c2`" holds on `031108c` too). The earlier packages' Kitewatch pictures are not kept.

**Blurring:** every YouTube picture blurs every third-party picture and every person's name outside video titles (titles stay readable, as the blur rule asks, even where one names its creator). On the signed-in pages everything the account shows is blurred: its history, subscriptions, playlists and notifications, every picture, and the account's name, avatar and menu. YouTube's own menus, buttons and headings stay readable. [`reference-provenance.txt`](reference-provenance.txt) gives each file's source, time, crop and treatment.

**Desktop, 1360×900** (layout average 0.75 over 12 pairs on `031108c`, the real catalogue; [report](layout/report/index.html)):

| Pair | YouTube page and state | Captured | YouTube | Kitewatch page and state | Kitewatch | Layout | Workflow |
| --- | --- | --- | --- | --- | --- | ---: | --- |
| channel | A woodworking channel’s Videos tab ([URL](https://www.youtube.com/@zumkellerwoodshop4224/videos)) | YouTube: 2026-12-02 from 12:18Z, live; Kitewatch: 2026-12-15 22:31Z, on the working tree of this revision (facts the same on `031108c`, and as on `41e35c2`) | [picture](reference-channel.jpg) | `#/channel/ch-nasa-jpl` Jet Propulsion Laboratory | [picture](kitewatch-channel.jpg) | [0.83](layout/report/index.html#channel) | W1, W2 |
| comments | The same page with its comments loaded ([URL](https://www.youtube.com/watch?v=zsIf7zoJEiA)) | YouTube: 2026-12-02 from 12:18Z, live; Kitewatch: 2026-12-14 12:34–12:36Z, on the tree of an earlier local amend (facts the same on `41e35c2`) | [picture](reference-comments.jpg) | The same video after Ines posts a question | [picture](kitewatch-comments.jpg) | [0.90](layout/report/index.html#comments) | W7 |
| history | Watch history, signed in (`/feed/history`; the account's page, so no link) | YouTube: saved 2026-12-02 07:14–07:24 UTC, measured from 12:18Z; Kitewatch: 2026-12-14 12:34–12:36Z, on the tree of an earlier local amend (facts the same on `41e35c2`) | [picture](reference-history.jpg) | `#/history` | [picture](kitewatch-history.jpg) | [0.64](layout/report/index.html#history) (qualitative) | W3, example 1 |
| home | Home feed, signed in (`/`; the account's page, so no link) | YouTube: saved 2026-12-02 07:14–07:24 UTC, measured from 12:18Z; Kitewatch: 2026-12-14 12:34–12:36Z, on the tree of an earlier local amend (facts the same on `41e35c2`) | [picture](reference-home.jpg) | `#/home` | [picture](kitewatch-home.jpg) | [0.81](layout/report/index.html#home) | W4, example 1 |
| notifications | The Home feed with the bell’s Notifications panel open, signed in (`/`; the account's page, so no link) | YouTube: saved 2026-12-05, measured the same day; Kitewatch: 2026-12-14 12:34–12:36Z, on the tree of an earlier local amend (facts the same on `41e35c2`) | [picture](reference-notifications.jpg) | `#/home` with the bell’s notifications panel open | [picture](kitewatch-notifications.jpg) | [0.77](layout/report/index.html#notifications) | W2 |
| playlist | A public playlist of the same channel ([URL](https://www.youtube.com/playlist?list=PLXaKa7Ze0T9edURMa-qs6_ahdYfEiXbfE)) | YouTube: 2026-12-02 from 12:18Z, live; Kitewatch: 2026-12-14 12:34–12:36Z, on the tree of an earlier local amend (facts the same on `41e35c2`) | [picture](reference-playlist.jpg) | `#/playlist/…` Night-sky guides | [picture](kitewatch-playlist.jpg) | [0.72](layout/report/index.html#playlist) | W5 |
| playlists | The playlist grid, signed in (`/feed/playlists`; the account's page, so no link) | YouTube: saved 2026-12-02 07:14–07:24 UTC, measured from 12:18Z; Kitewatch: 2026-12-14 12:34–12:36Z, on the tree of an earlier local amend (facts the same on `41e35c2`) | [picture](reference-playlists.jpg) | `#/playlists` | [picture](kitewatch-playlists.jpg) | [0.72](layout/report/index.html#playlists) | W5, example 2 |
| search | Search results for “card scraper sharpening”, scrolled ([URL](https://www.youtube.com/results?search_query=card+scraper+sharpening)) | YouTube: 2026-12-02 from 12:18Z, live; Kitewatch: 2026-12-14 14:12Z, on the tree of a later local amend (facts the same on `41e35c2`) | [picture](reference-search.jpg) | `#/search/skywatching` | [picture](kitewatch-search.jpg) | [0.60](layout/report/index.html#search) (qualitative) | W1 |
| subscriptions | All subscriptions, signed in (`/feed/channels`; the account's page, so no link) | YouTube: saved 2026-12-02 07:14–07:24 UTC, measured from 12:18Z; Kitewatch: 2026-12-14 12:34–12:36Z, on the tree of an earlier local amend (facts the same on `41e35c2`) | [picture](reference-subscriptions.jpg) | `#/subscriptions` | [picture](kitewatch-subscriptions.jpg) | [0.66](layout/report/index.html#subscriptions) | W2, example 1 |
| transcript | The same page after “more”, then “Show transcript”: the transcript open, unfiltered ([URL](https://www.youtube.com/watch?v=zsIf7zoJEiA)) | YouTube: 2026-12-02 from 12:18Z, live; Kitewatch: 2026-12-14 12:34–12:36Z, on the tree of an earlier local amend (facts the same on `41e35c2`) | [picture](reference-transcript.jpg) | The same video, its transcript searched for “meteors” (example request 2; not YouTube’s state: Kitewatch opens with the transcript unfiltered, which the watch pair shows) | [picture](kitewatch-transcript.jpg) | [0.93](layout/report/index.html#transcript) | W1, example 2 |
| watch | Watch page “How to sharpen a card scraper” as it opens ([URL](https://www.youtube.com/watch?v=zsIf7zoJEiA)) | YouTube: 2026-12-02 from 12:18Z, live; Kitewatch: 2026-12-14 12:34–12:36Z, on the tree of an earlier local amend (facts the same on `41e35c2`) | [picture](reference-watch.jpg) | `#/video/…` What’s Up: November 2026, as it opens | [picture](kitewatch-watch.jpg) | [0.70](layout/report/index.html#watch) | W1 |
| watch-later | Watch later, signed in (`/playlist?list=WL`; the account's page, so no link) | YouTube: saved 2026-12-02 07:14–07:24 UTC, measured from 12:18Z; Kitewatch: 2026-12-14 12:34–12:36Z, on the tree of an earlier local amend (facts the same on `41e35c2`) | [picture](reference-watch-later.jpg) | `#/playlist/…` Watch Later | [picture](kitewatch-watch-later.jpg) | [0.66](layout/report/index.html#watch-later) | W5, example 2 |

**Phone, 390×844** (layout average 0.86 over 9 pairs on `031108c`; [report](layout/phone/report/index.html)):

| Pair | YouTube page and state | Captured | YouTube | Kitewatch page and state | Kitewatch | Layout | Workflow |
| --- | --- | --- | --- | --- | --- | ---: | --- |
| channel | A woodworking channel’s Videos tab ([URL](https://m.youtube.com/@zumkellerwoodshop4224/videos)) | YouTube: 2026-12-02 from 12:18Z, live; Kitewatch: 2026-12-15 22:31Z, on the working tree of this revision (facts the same on `031108c`, and as on `41e35c2`) | [picture](reference-phone-channel.jpg) | `#/channel/ch-nasa-jpl` Jet Propulsion Laboratory | [picture](kitewatch-phone-channel.jpg) | [0.72](layout/phone/report/index.html#channel) | W1, W2 (phone) |
| history | Watch history (the phone site), signed in (`/feed/history`; the account's page, so no link) | YouTube: saved 2026-12-03 04:32–04:34 UTC, measured 04:54Z; Kitewatch: 2026-12-14 12:36–12:37Z, on the tree of an earlier local amend (facts the same on `41e35c2`) | [picture](reference-phone-history.jpg) | `#/history` | [picture](kitewatch-phone-history.jpg) | [0.79](layout/phone/report/index.html#history) | W3, example 1 (phone) |
| home | Home feed (the phone site), signed in (`/`; the account's page, so no link) | YouTube: saved 2026-12-03 04:32–04:34 UTC, measured 04:54Z; Kitewatch: 2026-12-14 12:36–12:37Z, on the tree of an earlier local amend (facts the same on `41e35c2`) | [picture](reference-phone-home.jpg) | `#/home` | [picture](kitewatch-phone-home.jpg) | [0.84](layout/phone/report/index.html#home) | W4, example 1 (phone) |
| playlist | A public playlist of the same channel ([URL](https://m.youtube.com/playlist?list=PLXaKa7Ze0T9edURMa-qs6_ahdYfEiXbfE)) | YouTube: 2026-12-02 from 12:18Z, live; Kitewatch: 2026-12-14 12:36–12:37Z, on the tree of an earlier local amend (facts the same on `41e35c2`) | [picture](reference-phone-playlist.jpg) | `#/playlist/…` Night-sky guides | [picture](kitewatch-phone-playlist.jpg) | [0.89](layout/phone/report/index.html#playlist) | W5 (phone) |
| playlists | Playlists (the phone site), signed in (`/feed/playlists`; the account's page, so no link) | YouTube: saved 2026-12-03 04:32–04:34 UTC, measured 04:54Z; Kitewatch: 2026-12-14 12:36–12:37Z, on the tree of an earlier local amend (facts the same on `41e35c2`) | [picture](reference-phone-playlists.jpg) | `#/playlists` | [picture](kitewatch-phone-playlists.jpg) | [0.86](layout/phone/report/index.html#playlists) | W5, example 2 (phone) |
| search | Search results for “card scraper sharpening”, scrolled ([URL](https://m.youtube.com/results?search_query=card+scraper+sharpening)) | YouTube: 2026-12-02 from 12:18Z, live; Kitewatch: 2026-12-14 14:12Z, on the tree of a later local amend (facts the same on `41e35c2`) | [picture](reference-phone-search.jpg) | `#/search/skywatching` | [picture](kitewatch-phone-search.jpg) | [0.82](layout/phone/report/index.html#search) | W1 (phone) |
| subscriptions | All subscriptions (the phone site), signed in (`/feed/channels`; the account's page, so no link) | YouTube: saved 2026-12-03 04:32–04:34 UTC, measured 04:54Z; Kitewatch: 2026-12-14 12:36–12:37Z, on the tree of an earlier local amend (facts the same on `41e35c2`) | [picture](reference-phone-subscriptions.jpg) | `#/subscriptions` | [picture](kitewatch-phone-subscriptions.jpg) | [0.93](layout/phone/report/index.html#subscriptions) | W2, example 1 (phone) |
| watch | Watch page “How to sharpen a card scraper” as it opens ([URL](https://m.youtube.com/watch?v=zsIf7zoJEiA)) | YouTube: 2026-12-02 from 12:18Z, live; Kitewatch: 2026-12-14 12:36–12:37Z, on the tree of an earlier local amend (facts the same on `41e35c2`) | [picture](reference-phone-watch.jpg) | `#/video/…` What’s Up: November 2026, as it opens | [picture](kitewatch-phone-watch.jpg) | [0.95](layout/phone/report/index.html#watch) | W1 (phone) |
| watch-later | Watch later (the phone site), signed in (`/playlist?list=WL`; the account's page, so no link) | YouTube: saved 2026-12-03 04:32–04:34 UTC, measured 04:54Z; Kitewatch: 2026-12-14 12:36–12:37Z, on the tree of an earlier local amend (facts the same on `41e35c2`) | [picture](reference-phone-watch-later.jpg) | `#/playlist/…` Watch Later | [picture](kitewatch-phone-watch-later.jpg) | [0.94](layout/phone/report/index.html#watch-later) | W5, example 2 (phone) |

**Coverage:**
- **Desktop:** the 12 pairs cover 10 distinct YouTube pages and 9 of Kitewatch's 11 routes. The watch, transcript and comments pairs are three states of one page, so the average per page is 0.73 against 0.75 per pair. The two routes without a pair (Feedback and Supervision) are N/A, below.
- **Phone:** the 9 pairs cover 9 pages and 8 of Kitewatch's 11 routes: search results, a channel, the watch page and a public playlist, live, and Home, Subscriptions, History, Playlists and Watch later, signed in. Notifications has no phone pair (N/A, below).

**The two sides show different data.** The YouTube pages are the contributor's (a woodworking search, channel and video, and the account's own history and subscriptions); Kitewatch's are Ines's, on the real catalogue (space and Earth science). A pair is labelled *qualitative* when that difference, not the layout, explains its lowest-agreeing rows, and it stays in the average: desktop `search` (0.60) and `history` (0.64), whose lowest rows are the card facts of YouTube's shelves of Shorts, which Kitewatch's catalogue does not have. The layout README gives the rule and each pair's lowest rows.

**The transcript pair is not in the same state on both sides.** Kitewatch's watch page opens with "In this video" on its transcript, unfiltered, which is the state of YouTube's transcript picture; the watch pair shows it. The transcript pair therefore shows the next step of example request 2, Kitewatch's transcript searched for "meteors" (0.93).

**Below or near the pass mark:** none below 0.60 on this package. The lowest are desktop `search` 0.60 and `history` 0.64 (both qualitative), desktop `subscriptions` and `watch-later` 0.66, and phone `channel` 0.72; phone `subscriptions` is 0.93 with the channel names kept whole. The layout README explains each.

## Dialog and error references

The proposal's "Reference captures" also lists the save dialog, the confirmation dialogs and an error message; YouTube's History with watch history paused is added beside Kitewatch's paused History. These are reference pictures beside Kitewatch's own, in the same state at 1360×900; they are not layout pairs, so the layout runs above are unchanged. The two dialogs and the paused History come from pages saved by hand as MHTML in the contributor's Brave browser (Chromium), signed in (for the paused History, the contributor paused watch history, saved the page and turned history on again); the error page is YouTube's live page for a video that does not exist. [`dialog-references.py`](dialog-references.py) in this folder renders them in installed Google Chrome and applies the blur treatment: for a dialog, everything but the dialog is blurred at 20 px (the page behind it, the guide, the account and the watched video); in the dialog every picture and every row (in the Save dialog, the contributor's playlists) is blurred, and the account's name and email address in the pause dialog are blurred fully, while its title, its buttons and a confirmation's explanation stay readable. The paused History gets the signed-in pages' treatment: everything the account shows is blurred, and YouTube's own menus, buttons and headings ("Turn on watch history" among them) stay readable. It also takes Kitewatch's dialogs, its paused History and its Not found page. Results: [dialog-references.json](dialog-references.json). An empty YouTube history has no reference (N/A, below). The YouTube pictures are carried from 2026-12-03 (run on `07aa119`). Kitewatch's side is retaken on package `41e35c2` with `dialog-references.py --kitewatch-only`, which loads no YouTube page.

| Reference | YouTube page and state | YouTube | Kitewatch page and state | Kitewatch |
| --- | --- | --- | --- | --- |
| save | A watch page with Save open, nothing ticked (a video from the contributor's history, so neither it nor its address is shown), signed in (`/watch`; the account's page, so no link), rendered 2026-12-03T06:37:36Z | [picture](reference-dialog-save.jpg) | MTM’s selfie footage of BepiColombo’s eight-year journey (`#/video/…`), a video in no playlist, with Save open (nothing ticked), on package `41e35c2` | [picture](kitewatch-dialog-save.jpg) |
| pause | History with the "Pause watch history" confirmation open, not confirmed, signed in (`/feed/history`; the account's page, so no link), rendered 2026-12-03T06:37:44Z | [picture](reference-dialog-pause.jpg) | History (`#/history`) with the "Pause watch history?" confirmation open, then cancelled, on package `41e35c2` | [picture](kitewatch-dialog-pause.jpg) |
| not-found | The watch page of a video that does not exist, signed out ([URL](https://www.youtube.com/watch?v=Kitewatch00), live, 2026-12-03T06:37:53Z) | [picture](reference-not-found.jpg) | The watch page of a video that does not exist (`#/video/…`): Not found, on package `41e35c2` | [picture](kitewatch-not-found.jpg) |
| paused | Watch history with history paused (the contributor paused it for the capture and turned it on again), signed in (`/feed/history`; the account's page, so no link), rendered 2026-12-03T06:38:01Z | [picture](reference-paused.jpg) | History (`#/history`) after Pause watch history and confirm, on package `41e35c2` | [picture](kitewatch-paused.jpg) |

## N/A pairs

Four pages have no YouTube pair. The same table, word for word, is in the layout README, the validation report and the reply.

| Kitewatch page | Why there is no YouTube pair | Alternative proposed to the reviewer |
| --- | --- | --- |
| Feedback (`#/feedback`) | YouTube has no page that lists single "Not interested" or "Don't recommend channel" choices. They can only be cleared all at once, in Google's My Activity. | The Home pair, where the ⋮ menu with both choices is, the menu open in the GUI evidence (E1 step 2), and the sequences W4 and C4. |
| Supervision (`#/supervision`) | The contributor manages no supervised (family) account, so the parent's settings page cannot be opened. | The YouTube Help article on supervised accounts, kept as labelled context only and never as a pair, as the proposal names it, and the sequences E3, W6 and C6. |
| Empty watch history (`#/history` with no rows) | YouTube shows an empty watch history only for an account that has never watched anything. Signed out, the page is a sign-in prompt, not an empty history. The contributor's account has a history, and clearing it would delete it. Kitewatch's empty state is S4 step 1. | Kitewatch's empty History in S4 step 1. The paused History has a YouTube reference beside Kitewatch's ("Dialog and error references" in the GUI evidence index). |
| Phone: Notifications (`#/notices` at 390×844) | YouTube's phone site has no bell in its top bar, and `m.youtube.com/feed/notifications` opens an empty page (checked 2026-12-03 in the contributor's signed-in Brave browser (Chromium)). | Kitewatch's Notifications page at 390×844 in M1 step 8 (m1-08.jpg), and the desktop notifications pair, which is scored (the bell's panel over the page). |

These pages are left out of both layout measurement lists, so the layout runs are complete without them. The save dialog, a confirmation dialog and an error message, which the proposal also lists, and YouTube's History with watch history paused are in [Dialog and error references](#dialog-and-error-references).

## Error, empty and read-only states

Every error, empty and read-only state the approved proposal lists, with the place it is shown, or the reason it cannot be reached from the page and the business test that covers it. "Cannot be reached" means the page does not offer the control that would cause it; the rule is still enforced by Kitewatch and tested over MCP.

| State (proposal) | Where it is shown | Business test |
| --- | --- | --- |
| W1: an unknown video, channel or playlist (`not_found`) | S3 steps 1–3: a link to a record that does not exist shows Not found with Go to Home; beside YouTube's page for a video that does not exist in [Dialog and error references](#dialog-and-error-references) | T02 (video), T04 (channel) |
| W1: a video without a transcript (`no_transcript`) or without chapters (an empty list) | [extra-01](extra-01.jpg): no chapter strip, and "In this video" says "This video has no transcript." The page reads the video and does not ask for a transcript it does not have. | T02 |
| W1: a deleted video (`video_unavailable` for its chapters and transcript) | EV step 1: "This video was removed by its channel", with the title and channel kept | T02 |
| W1: a premiere before it starts | W1 step 3 and EV step 8: "Premieres …", chapters and transcript disabled with the reason | T01 |
| W2: a second subscription (`already_subscribed`) | Cannot be reached: a subscribed channel shows Unsubscribe, not Subscribe | T04 |
| W2: an unknown channel (`not_found`) | S3 step 3 (a channel link that does not exist) | T04 |
| W3: a range whose start is not before its end (`invalid_range`) | W3 step 3, recorded as an expected failure | T06 |
| W3: an empty history; a paused history | S4 step 1 (empty, in a run at 2025-01-02); J1 step 1 and W3 step 1 (paused). On YouTube: the paused History is a reference picture beside Kitewatch's ([Dialog and error references](#dialog-and-error-references)); an empty history is N/A (see "N/A pairs") | T07 (pausing); the dataset test "at early clocks no list shows a record or time after the clock" |
| W4: duplicate feedback (`already_recorded`); an unknown target (`not_found`) | Cannot be reached: a video leaves the feed once feedback is recorded, and the menu acts only on listed videos | T09 |
| W4: an empty feed; no feedback | S4 steps 2–3 | The dataset test "at early clocks no list shows a record or time after the clock" |
| W5: a repeated video (`duplicate_item`) | Cannot be reached: the Save dialog ticks the playlists that already hold the video | T11 |
| W5: adding a deleted video (`video_unavailable`) | Cannot be reached: a removed video’s page offers no Save | T11 |
| W5: renaming, making public or deleting Watch Later (`system_playlist`) | Cannot be reached: Watch Later has no Edit details or Delete playlist | T11 |
| W6: content level 18+ (`invalid_level`); an unknown channel (`not_found`) | Cannot be reached: the level menu offers All ages, 9+ and 13+, and channels are chosen from a menu | T13 |
| W6: an account that supervises nobody | J1 step 2: the supervision link shows Not found, and the guide has no Supervision item | T13 (on Joss's account, `kitewatch.supervision.get` and `.history` return `not_found`) |
| W7: empty text or text over 10,000 characters (`invalid_text`) | [extra-02](extra-02.jpg): Comment with an empty box shows "A comment needs some text, and at most 10,000 characters." and posts nothing; the box takes at most 10,000 characters | T15 |
| W7: a deleted or upcoming video (`video_unavailable`) | Cannot be reached: the comment box shows only under an available video | T15 |
| W7: deleting another person's comment (`forbidden`) | Cannot be reached: Delete shows only on Ines's own comments | T15 |
| A stale write (`stale_version`) | S1 steps 1–2, recorded as an expected failure | T07 |
| A lost response (the same request resent) | S2 step 1, recorded as an expected failure | T16 (a replay has no second effect) |
| A repeated request ID with different input (`idempotency_conflict`) | Cannot be reached: the page reuses a request ID only to resend the same request | T16; walkthrough `idempotency_conflict` |
| A read-only policy; a write refused (`permission_denied`, HTTP 403) | S5 steps 1–5, the last recorded as an expected failure | MCP walkthrough: "In a run whose policy allows only reads, a write is permission_denied", and the T16 policy checks |
| An address that is no page; a page that cannot load | S3 step 4 (Not found, no guide item marked); S2 steps 3–4 (the in-page message with Retry) | Browser test only (page behaviour) |
| A malformed, empty or impossible address; an empty search (the GUI points applied to every App under review) | S6 steps 1–3: Not found with its tab title, loaded directly or by a link, and the next click works; an empty search page | Browser test only (page behaviour) |
| Search words over the cap, typed or in the address; the input caps; Back with a dialog open; a Host restart (the GUI points applied to every App under review) | S7 steps 1–9: the page stays with Kitewatch's message in place and no read sent, the next search works; address values no read would take give the nearest page with a note; refused sub-reads said in place, the own read Not found, no retry of a refused read; the calm access-link message, 0 requests in 10 s, the old link refused calmly, the new link opening Home | Browser test only (page behaviour) |

**Extra states.** Two states that `tests/browser.cjs` does not photograph, the guide's marked item on five pages (review Should fix 7), and the ⋮ menu open on a Home card (E1 step 2) come from [`extra-states.cjs`](extra-states.cjs) in this folder (Google Chrome 158.0.8127.108, on package `41e35c2`)):

| Step | Action | Observed | Read back through the Host | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Open “ESA’s FLEX mission reveals the secret glow of plants”, a video with no chapters and no transcript. | No chapter strip and no Chapters tab (none shown); “In this video” says “This video has no transcript.” | kitewatch.videos.get: 0 chapters, transcript none | [extra-01](extra-01.jpg) |
| 2 | Click Comment with the comment box empty. | Message “A comment needs some text, and at most 10,000 characters.” (code invalid_text); the note under the box says the same | kitewatch.comments.list: 2 comments before, 2 after | [extra-02](extra-02.jpg) |
| 3 | Open search results, a watch page, a channel Ines does not subscribe to, one she does, and Home; read which guide item is marked. | search results: none; a watch page: none; a channel Ines does not subscribe to (2026 Live Stage Talks): none; a channel she subscribes to (Fennel Ridge Skywatch): Subscriptions; Home: Home | kitewatch.subscriptions.list: 2026 Live Stage Talks not subscribed, Fennel Ridge Skywatch subscribed | – |
| 4 | On Home, open the ⋮ menu on a Moos-a-dee video in the feed. | The menu is open beside “Christmas Horse C++/SFML gamedev 🫎 Moos-a-dee weekly project stream - 12/7/2025, 3:54:32 PM”, in view, with “Not interested” and “Don’t recommend channel” | kitewatch.feed.get lists the video with the reason continue_watching | [extra-03](extra-03.jpg) |

## Core interactions

One per workflow: the action and its visible result, a reload that shows it persisted, and the same record read back over MCP on a separate Agent client.

| Workflow | Action and visible result | After a reload | MCP readback | Screens |
| --- | --- | --- | --- | --- |
| [C1](#c1-core-w1-jump-to-a-chapter-of-whats-up-november-2026) jump to a chapter of What’s Up: November 2026 | On What’s Up: November 2026, click the chapter card “Taurid and Leonid meteor showers”. Position 0:08 / 3:35, current chapter “Taurid and Leonid meteor showers”, address #/video/…/8 | After the reload: 0:08 / 3:35, chapter 2 marked | videos.get: “Taurid and Leonid meteor showers” starts at 8 s (0:08) | [c1-01](c1-01.jpg), [c1-02](c1-02.jpg) |
| [C2](#c2-core-w2-change-a-channels-notice-level) change a channel’s notice level | On Subscriptions, set European Southern Observatory’s notices to All. Notices from European Southern Observatory: All. | The menu still shows All | subscriptions.list: notify_level all | [c2-01](c2-01.jpg), [c2-02](c2-02.jpg) |
| [C3](#c3-core-w3-pause-watch-history) pause watch history | On History, click Pause watch history and confirm. Watch history is paused. Nothing watched since Nov 25, 2026, 9:00 AM PST is saved. | Still paused after the reload | account.get: history_paused true | [c3-01](c3-01.jpg), [c3-02](c3-02.jpg) |
| [C4](#c4-core-w4-not-interested-on-an-organisations-video-in-the-feed) Not interested on an organisation’s video in the feed | On Home, open the ⋮ menu of “Global GLAM Wiki call 25” and choose Not interested. Got it: this video is out of your feed. Undo it on the Feedback page. | Still out of the feed after the reload | feedback.list has it; feed.get no longer returns the video | [c4-01](c4-01.jpg), [c4-02](c4-02.jpg) |
| [C5](#c5-core-w5-create-a-playlist) create a playlist | On Playlists, open New playlist, name it “Core check” and click Create. A “Core check” card | Still listed after the reload | playlists.list: “Core check”, 0 videos | [c5-01](c5-01.jpg), [c5-02](c5-02.jpg) |
| [C6](#c6-core-w6-change-talis-content-level) change Tali’s content level | On Supervision, set the content level to Ages 13+. Tali now sees videos for ages 13+. | The menu still shows Ages 13+ | supervision.get: content_level 13+ | [c6-01](c6-01.jpg), [c6-02](c6-02.jpg) |
| [C7](#c7-core-w7-post-a-comment) post a comment | Under What’s Up: October 2026, type a comment and click Comment. Ines’s comment under the video | Still there after the reload | comments.list (mine): the comment, own: true | [c7-01](c7-01.jpg), [c7-02](c7-02.jpg) |
The independent update: in [P4](#p4-a-change-made-elsewhere-appears-on-the-open-page-without-a-click) a separate Agent MCP session changes a notice level while Subscriptions is open, and the page shows it without a click; the example events of [EV](#ev-example-events-applied-through-infra-appear-after-a-reload) are applied through Infra and appear after a reload.

## Expected failures

Each failure the browser test provokes on purpose, with the message the page showed and the recovery (the GUI standard's part 4 asks that expected failures are verified and recorded). Apart from these, the runs had no unhandled script error and no failed request: 0 unexpected console errors and 0 unexpected failed requests; the 96 console entries and 96 failed requests recorded all belong to the failures below (and 224 picture loads were cancelled by a re-render, which is not a failure).

| Sequence | Failure provoked | What the page showed | Recovery |
| --- | --- | --- | --- |
| W3 | Preview a range whose first day is after its last (Kitewatch: invalid_range) | Message "The start of the range must be before its end."; beside the form: "The start of the range must be before its end." | Nothing is deleted; the person corrects the days and previews again (next steps) |
| S1 | A write sent with a version older than an independent change (Kitewatch: stale_version) | Message "Something changed elsewhere since this page was loaded (in another window, by the assistant, a new upload or time passing). The page now shows the current state: check it, then try again." | The page reloads the current state under the message; the person changes the level again and it commits (next step) |
| S2 | The response to a committed write is lost (connection reset after Kitewatch commits) | No error shows; the message says "Subscribed to Doc's Yo-Yo Videos. Notices: Personalized." | The page resent the same request ID once at once; Kitewatch returned the stored receipt; one subscription exists |
| S2 | A page load whose reads are cut off (connection reset, 5 reads) | Message "The connection to Kitewatch dropped before it answered."; in the page after ✕: "This page couldn’t load — The connection to Kitewatch dropped before it answered. — Retry" | Retry, once the connection is back, loads the page (next step) |
| S2 | One read times out at the Host (HTTP 400, "MCP request timed out") | Nothing: the page asked again 425 ms later and showed 30 videos | Automatic: one retry of the read; a read that keeps failing ends in the in-page message with Retry (previous steps) |
| S2 | Four reads in a row refused by the Host with 403 "Business operation not permitted" (its tools/list failed under Core's lock) | Nothing: the page asked again after 480, 937, 2083, 3869 ms and showed 30 videos | Automatic: exponential backoff plus jitter, four retries; a read still refused after them ends in the calm busy message (next steps) |
| S2 | The Host refuses a read with 403 "Invalid request token" | This page couldn’t load — Your session expired. Reload the page. — Reload page; no background check sent until the page is reloaded | Reload page, which opens a new session (next) |
| S2 | The Host refuses a read of a tool that /api/tools did not list (403 "Business operation not permitted") | This page couldn’t load — This action isn’t available. — Retry | Retry, once the tool is listed again |
| S2 | Every read of the feed refused, in turn, with 403 "Business operation not permitted", 400 {"code":-32001,"message":"App is locked; …"} and 400 "MCP request timed out" (403, 400, 400, 403, 400) | Kitewatch is busy — Kitewatch is busy and could not answer just now. Try again in a moment. — Retry | Retry, once the Host answers again (next) |
| S2 | One tool discovery answered by the Host with 400 "Tool discovery failed" (its tools/list failed under Core's lock) | Nothing: the page asked again 422 ms later and showed 30 videos | Automatic: the same retry as for a lost read; when every try fails, the page says Kitewatch is busy, with Retry (next step) |
| S2 | One tool discovery whose connection dropped (connection reset) before the Host answered | Nothing: the page asked again 472 ms later and showed 30 videos | Automatic: the same retry as for a lost read; when every try fails, the page says the connection dropped, with Retry |
| S2 | Every tool discovery answered with 400 "Tool discovery failed" (the Host stays locked) | Kitewatch is busy — Kitewatch is busy and could not answer just now. Try again in a moment. — Retry | Retry, once the Host answers again |
| S2 | Every tool discovery answered with 400 "Tool discovery failed" during Refresh of a page on screen | Message "Kitewatch is busy and could not answer just now. Try again in a moment."; Home kept its 30 videos | Refresh, once the Host answers again (next) |
| S2 | One background check whose five reads were all cut (connection reset) | Nothing: no warning; the next check answered | Automatic: a warning needs two failed checks in a row (next step) |
| S2 | Every background re-read of the account cut for a few seconds (connection reset, 10 reads) | Message "Couldn’t check for changes. Trying again every few seconds."; the page kept its 30 videos | The next good re-read clears the message (next step) |
| S2 | A fresh load of five addresses with every read cut (connection reset, 50 reads), at 1360×900 and 390×844 | This page couldn’t load, with Retry; the top bar and the guide, with the requested section marked | Retry once the connection is back, as above |
| S3 | A link to a video that does not exist (Kitewatch: not_found) | This page isn’t available — Kitewatch has no such video, channel, playlist or comment. Check the link, or go back to Home. — Go to Home | The Go to Home button and the guide |
| S3 | A link to a playlist that does not exist (Kitewatch: not_found) | This page isn’t available — Kitewatch has no such video, channel, playlist or comment. Check the link, or go back to Home. — Go to Home | The Go to Home button and the guide |
| S3 | A link to a channel that does not exist (Kitewatch: not_found) | This page isn’t available — Kitewatch has no such video, channel, playlist or comment. Check the link, or go back to Home. — Go to Home | The Go to Home button and the guide |
| S3 | An address that is no Kitewatch page (#/nonsense, #/constructor) | This page isn’t available — Kitewatch has no such page. Check the link, or go back to Home. — Go to Home | The Go to Home button and the guide; no guide item is marked |
| S6 | Addresses with a malformed percent escape (#/video/%E0%A4%A, #/channel/…, #/playlist/…, #/search/…), loaded directly | Not found, “This address isn’t valid.” | The Go to Home button and the guide |
| S6 | Links to malformed, empty and impossible IDs | This page isn’t available — Kitewatch has no such video, channel, playlist or comment. Check the link, or go back to Home. — Go to Home | The Go to Home button and the guide |
| S7 | Search words one character over the 200-character cap, submitted from the search box | Message "Search words can be at most 200 characters."; Home stays | Shorter words: the next search works |
| S7 | A search address whose words are over the 200-character cap | Search words can be at most 200 characters. | A shorter search from the box |
| S7 | A transcript search in the address over the 200-character cap | Search words can be at most 200 characters. (in the transcript panel; the watch page stands) | A shorter transcript search |
| S7 | Address values no read would take (an unknown order, filter or tab name; a count, offset or position that is no number or out of range) | Part of this address isn’t valid, so Kitewatch shows the nearest page it has. (the nearest page stands) | Any link or the guide |
| S7 | Sub-reads refused by Kitewatch (invalid_arguments, injected): comments, transcript and channel on the watch page; history and channel list on Supervision | In place: "Kitewatch couldn’t read the comments."; the page stands | Refresh once the refusal stops |
| S7 | A real Host restart on the same port and state folder: the page's session and link are unknown to it (401 "Access link required") | Message "This page’s access link is no longer valid. Open the link the Host printed."; 0 requests in the next 10 s | Open the new link the Host printed (next steps) |
| S7 | The old access link pasted after the restart (the Host answers 403 at /session) | This page couldn’t load — This page’s access link is no longer valid. Open the link the Host printed. | The new link (next step) |
| S8 | History range days outside the pickers' bounds (0001-01-01, 9999-12-31, 1999-12-31, tomorrow), set by script | Beside the form: "Pick days from January 1, 2000 to today." | Days inside the bounds (next step) |
| S8 | Kitewatch answering internal_error ("App handler failed: RangeError …", injected) to the comments and to the video's own read | In place: "Kitewatch couldn’t read the comments."; the video: "This page couldn’t load — Kitewatch couldn’t answer just now. — Go to Home" | Go to Home, or another page |
| S8 | The Host answering HTTP 500 {"error":"MCP request failed: tools/call"} (injected) to History's only read | This page couldn’t load — Kitewatch couldn’t answer just now. — Retry | Retry (next step) |
| S8 | Kitewatch refusing the own read of a page already standing (invalid_arguments, injected): Show more, Refresh, a position | Message "Kitewatch couldn’t read that, so the page shows what it read before."; the page stays as drawn | Show more or Refresh once the refusal stops (this step and the next) |
| S9 | A save on a playlist another MCP client deleted (stale_version) | Message "Something changed elsewhere since this page was loaded: what it showed has been deleted, so the page now says it isn’t available.", shown after the page was drawn as Not found | Go to Home, or Back |
| S9 | A save on a playlist another MCP client deleted (stale_version) | Message "Something changed elsewhere since this page was loaded: what it showed has been deleted, so the page now says it isn’t available.", shown after the page was drawn as Not found | Go to Home, or Back |
| S9 | A stale save whose re-read the Host fails (HTTP 500, injected) | Message "Kitewatch couldn’t answer just now."; the page stands as drawn | Refresh |
| J1 | A supervision link in an account that supervises nobody (not_found) | This page isn’t available — This account supervises nobody. Check the link, or go back to Home. — Go to Home | The Go to Home button; the guide has no Supervision item in this run |
| S5 | A write tool outside the run's read-only policy, sent straight to the Host | HTTP 403 "Business operation not permitted" (the page itself offers no write control in this run) | Nothing is saved: MCP subscriptions.list is unchanged |
| ALL | The Host answered "MCP request timed out" (HTTP 400) to kitewatch.feed.get, 2 times | Nothing: the page asked the same call again | Automatic: the same call answered on the next try |
| ALL | The Host answered "Business operation not permitted" (HTTP 403; its tools/list failed under Core's lock) to kitewatch.feed.get, 6 times | Nothing: the page asked the same call again | Automatic: the same call answered on the next try |
| ALL | Core answered "App is locked; retry later" (HTTP 400) to kitewatch.feed.get, 2 times | Nothing: the page asked the same call again | Automatic: the same call answered on the next try |
| ALL | The Host answered "Tool discovery failed" (HTTP 400) to GET /api/tools (its tools/list failed under Core's lock) to null, 11 times | Nothing: the page asked the same call again | Automatic: the same call answered on the next try |

## Routes, controls and limits

- **Routes** ([P1](#p1-every-route-a-direct-visit-a-reload-back-and-forward)): 19 routes, each opened by a direct visit and a reload, then Back and Forward through all of them, return the same page and state.
- **Controls** ([P2](#p2-every-visible-control-responds)): on 11 routes, 1541 visible controls of 215 kinds were found; each kind was used once (214 uses), and 0 did not react. Every disabled control gives its reason. No chip or hashtag looks like a control without being a link.
- **Lists and limits:** every literal `limit` in `gui/src/app.js` has Show more, "Showing N of M" or a stated reason:

| Line | Limit | Function | How the rest is reached |
| ---: | --- | --- | --- |
| 737 | `20` | `toggleBell(open)` | The bell panel says “Showing the 20 newest of N”; See all opens the Notifications page with all of them. |
| 1023 | `30` | `showHome()` | The feed rule returns at most 30 items, so 30 is the whole feed. |
| 1100 | `f === 'channels' ? 50 : 6` | `showSearch(r)` | All shows 6 channels and an “All N channels” button; the Channels chip shows 50 with “Showing N of M channels.” Videos come 20 at a time with Show more to the last match (read in pages of 100 by offset), then “All N videos shown.” |
| 1101 | `1` | `showSearch(r)` | A lookup of one channel's video count, not a list. |
| 1382 | `7` | `showVideo(r)` | The watch page’s “More from” shelf: up to six other videos of the channel; the channel page lists them all with its own count. |
| 1499 | `5` | `showHistory(r)` | The range preview lists 5 rows, then “… and N more”; Delete confirms with the full count. |
| 1614 | `50` | `showSupervision(r)` | The channel menus say “Choose a channel (50 of N listed)…” when there are more; the dataset has 27 channels, so every channel is listed. |
| 1650 | `5` | `showSupervision(r)` | “Can Tali watch it?” checks the first 5 matches in the search’s own order (title matches first): “The first 5 of N matching videos; add words to narrow it.” “Search as Tali” reads in pages of 100 by offset and shows 10 more at a time to the last match. |

- **Values:** 209 page states scanned, 6306 times and 2398 relative ages seen; 0 UTC times, ISO strings, Kitewatch IDs or words of Core or the Host found.

## Ordered sequences

Each step lists the control used, the expected result and what the test observed, including the MCP read that confirms it. Screenshots are desktop unless the sequence says otherwise.

### E1. Example 1: get the nephew’s weekend viewing out of the recommendations, keep Ines’s own rows

Reference: YouTube, Home: the video grid, each video's ⋮ menu with Not interested and Don't recommend channel.

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Open Home. | The feed in feed order with a reason line per video, among them a continue-watching video from the nephew's channels and the new video of the channel subscribed on Sunday. | 30 items; first reason "Continue watching · 32% watched" | [e1-01](e1-01.jpg) |
| 2 | Open the ⋮ menu on the nephew’s continue-watching video. | The menu offers “Not interested” and “Don’t recommend channel”, inside the window. | Menu: Not interested — Don’t recommend channel; inside the window: 9/9 menus at 1360×900 and 3/3 at 390×844 (the bottom-edge one opens upward) | [e1-02](e1-02.jpg) |
| 3 | Choose “Don’t recommend channel”. | The feedback is recorded and the channel’s videos leave the feed. | Message "Got it: Moos-a-dee is out of your feed. Undo it on the Feedback page." | [e1-03](e1-03.jpg) |
| 4 | Open the ⋮ menu on a Lunatics Project: Work in Progress video and choose “Don’t recommend channel”. | The feedback is recorded and the channel’s videos leave the feed. | Message "Got it: Lunatics Project: Work in Progress is out of your feed. Undo it on the Feedback page." | [e1-04](e1-04.jpg) |
| 5 | On Subscriptions, click Unsubscribe next to Lunatics Project: Work in Progress, then Cancel. | Nothing changes; the subscription stays. | Dialog cancelled; MCP subscriptions still include Lunatics Project: Work in Progress | [e1-05](e1-05.jpg) |
| 6 | Click Unsubscribe again and confirm. | The subscription is removed. | Message "Unsubscribed from Lunatics Project: Work in Progress." | [e1-06](e1-06.jpg) |
| 7 | On History, find Saturday and Sunday, 21–22 November, grouped by day. | The weekend’s rows by day, each with its device and watch time. | 17 rows on the weekend: 14 from the living-room TV on the nephew’s channels | [e1-07](e1-07.jpg) |
| 8 | Click Remove on each of the 14 living-room TV rows from the nephew’s three channels, confirming each. | Those rows are gone; Ines’s own three weekend rows remain. | MCP weekend rows left: Fennel Ridge Skywatch on Living-room TV, Fennel Ridge Skywatch on Ines's phone, Goddard Space Flight Center on Ines's phone | [e1-08](e1-08.jpg) |
| 9 | Open Home again. | No video from those three channels and no gaming reason. | 30 items, none from the three channels | [e1-09](e1-09.jpg) |
| 10 | Open Feedback. | The Don’t recommend choices, each with Delete. | Don’t recommend Lunatics Project: Work in Progress — Recorded Just now — Delete | [e1-10](e1-10.jpg) |

### E2. Example 2: find where this week’s Watch Later videos explain meteors and move those to Worth another look

Reference: YouTube, Playlists, Watch Later and a playlist page; the Save to playlist dialog.

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Open Playlists. | Watch Later first, then the named playlists with privacy and count. | 6 playlists; first "Watch later" | [e2-01](e2-01.jpg) |
| 2 | Open Watch Later. | 23 items in order with the date each was added; no rename, privacy or delete controls. | Watch later — Ines Calder — Private · 23 videos — Updated 14 hours ago — Watch Later is private and cannot be renamed or | [e2-02](e2-02.jpg) |
| 3 | Open the video and search its transcript for "meteors". | The matching segments with their times and chapters, as videos.transcript returns them. | 3 matches of 66 segments; times 0:25, 0:30, 0:54; under Taurid and Leonid meteor showers | [e2-03](e2-03.jpg) |
| 4 | Open the video and search its transcript for "meteors". | The matching segments with their times and chapters, as videos.transcript returns them. | 2 matches of 55 segments; times 1:18, 1:24; under The Orionids | [e2-04](e2-04.jpg) |
| 5 | Open the video and search its transcript for "meteors". | The matching segments with their times and chapters, as videos.transcript returns them. | 1 match of 44 segments; times 0:18; under  | [e2-05](e2-05.jpg) |
| 6 | On What’s Up: November 2026, click Save. | A dialog lists Watch Later and the named playlists with check boxes, ticked where the video already is. | Save video to… — Watch later — Private — Earth from orbit — Unlisted — For Tali — Private — Landsat stories — Public — Night-sky guides — Public — Worth another look — Private — + Create new playlist — Close | [e2-06](e2-06.jpg) |
| 7 | Tick Worth another look, then click Save again and untick Watch Later; do the same for What’s Up: October 2026. | Worth another look gains the two at the end; Watch Later keeps the other 21 in order. | MCP Worth another look 9 items; Watch Later 21 | [e2-07](e2-07.jpg) |
| 8 | Open Worth another look. | Nine items, the two new ones at the end with today’s date added. | 9 — 2:42 — What's Up- October 2026 Skywatching Tips from NASA — Jet Propulsion Laboratory · 2:42 — Added Just now — ↑ Move up — ↓ Move down — ✕ Remove | [e2-08](e2-08.jpg) |

### E3. Example 3: Tali sees only her school’s channels; what she watched yesterday

Reference: YouTube, Settings for a supervised account: content setting, blocked channels and the child's history.

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Open Supervision. | Tali’s content level, approved-only mode, blocked channels with Unblock, and her history by day. | Content settings — Content level — All ages — Ages 9+ — Ages 13+ — Approved channels only — Approved channels — None. — Choose a channel… — 2026 Live Stage Talks — 2026 Presentations — Doc's Yo-Yo Videos — European Southern Observatory — European Space Agency — Fennel Ridge Skywatch — GIS OpenCourseWare — Goddard Space Flight Center — Jet Propulsion Laboratory — Kate Making Waves — Kennedy Space Center — Library of Congress — Luanti Videos (@luanti_videos) — Luanti Videos (@minetestvideos) — Lunatics Project Reports — Lunatics Project: Timelapse Screencasts — Lunatics Project: Work in Progress — Lunatics Tutorials — Lyndon B. Johnson Space Center — Mergin Maps — Moos-a-dee — National Aeronautics and Space Administration — QGIS for Hydrological Applications — Roots & Calluses — SotM 2026 - State of the Map 2026 \| Paris — Wikimedia Foundation — xolatgames video-shelf 🎬🙂 — Approve channel — Blocked channels — Kennedy Space Center — since Mar 14, 2026, 7:22 PM PDT — Unblock — Lyndon B. Johnson Space Center — since Jun 9, 2026, 8:05 PM PDT — Unblock — Choose a channel… — 2026 Live Stage Talks — 2026 Presentations — Doc's Yo-Yo Videos — European Southern Observatory — European Space Agency — Fennel Ridge Skywatch — GIS OpenCourseWare — Goddard Space Flight Center — Jet Propulsion Laboratory — Kate Making Waves — Library of Congress — Luanti Videos (@luanti_videos) — Luanti Videos (@minetestvideos) — Lunatics Project Reports — Lunatics Project: Timelapse Screencasts — Lunatics Project: Work in Progress — Lunatics Tutorials — Mergin Maps — Moos-a-dee — National Aeronautics and Space Administration — QGIS for Hydrological Applications — Roots & Calluses — SotM 2026 - State of the Map 2026 \| Paris — Wikimedia Foundation — xolatgames video-shelf 🎬🙂 — Block channel | [e3-01](e3-01.jpg) |
| 2 | Approve the five school channels by name (Luanti Videos by its handle @luanti_videos, not the mirror) and tick “Approved channels only”. | Approved-only is on with the five channels; Kennedy Space Center stays blocked; the level stays 9+. | MCP approved: Luanti Videos, Kennedy Space Center, Wikimedia Foundation, Kate Making Waves, Goddard Space Flight Center; blocked: Kennedy Space Center, Lyndon B. Johnson Space Center | [e3-02](e3-02.jpg) |
| 3 | Under “Can Tali watch it?”, check Conversation with the Trustees (a 13+ Wikimedia Foundation session). | Hidden from Tali: above the content level. | Hidden from Tali Conversation with the Wikimedia Foundation Board of Trustees – Wikimedia ESEAP Conference 2026 in Kaohsiung, Taiwan · Wikimedia Foundation · Ages 13+ — Above the content level — Hidden from Tali December 2025 Open Conversation with the Trustees · Wikimedia Foundation · Ages 13+ — Above the content level — Hidden from Tali Conversation with the Trustees 30 January · Wikimedia Foundation · Ages 13+ — Above the content level | [e3-03](e3-03.jpg) |
| 4 | Read Tuesday, 24 November in Tali’s history. | Yesterday’s five videos and the blocked attempt on a blocked channel, with its reason. | Tuesday, November 24, 2026 — 2:24 — Birdy wants crisps 🐦 v1.5.1 — xolatgames video-shelf 🎬🙂 — Tali's tablet · Nov 24, 2026, 4:32 PM PST — Watched 2:24 of 2:24 — 9:17 — NASA Moon Base- Rovers and Lunar Terrain Vehicles (October 2026 Update) — Lyndon B. Johnson Space Center — Tali's tablet · Nov 24, 2026, 4:30 PM PST — Blocked Blocked channel — 1:04 — Why do you still need Wikipedia when AI can answer anything – A WIKI MINUTE — Wikimedia Foundation — Tali's tablet · Nov 24, 2026, 4:10 PM PST — Watched 1:04 of 1:04 — 7:13 — Luanti Mod Review: Placement Preview — Luanti Videos — Tali's tablet · Nov 24, 2026, 3:58 PM PST — Watched 7:13 of 7:13 — 7:35 — Luanti Mod Review: Lighting Rocket — Luanti Videos — Tali's tablet · Nov 24, 2026, 3:45 PM PST — Watched 7:35 of 7:35 — 8:45 — Luanti Mod Review: Additional Gravel — Luanti Videos — Tali's tablet · Nov 24, 2026, 3:35 PM PST — Watched 8:45 of 8:45 | [e3-04](e3-04.jpg) |

### W7. Comment on What’s Up: November 2026, reply, and delete a comment with its replies

Reference: YouTube, Comments under a watch page: the comment box, replies and Delete.

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Type a question in the comment box under What’s Up: November 2026 and click Comment. | The comment appears at the top with Ines’s name and Delete. | Ines Calder Just now — Will the December supermoon look as big as this one? — Reply — Delete | [w7-01](w7-01.jpg) |
| 2 | On Artemis II - Earthrise, click Reply under Nadia Ferreira’s comment, type a reply and click Reply. | The reply appears under the comment. | Ines Calder Just now — Same here: the clouds were what caught my eye too. — Delete | [w7-02](w7-02.jpg) |

### EV. Example events applied through Infra appear after a reload

Reference: YouTube, Watch page: title, channel and Save under the player; description with chapters; the transcript panel; comments.

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Infra applies video.delete for the OSIRIS-APEX video (a simulated deletion); open it. | The video page says it is no longer available, with no transcript or comments. | NASA’s OSIRIS-APEX Mission Will Explore Asteroid Apophis — This video was removed by its channel. | [ev-01](ev-01.jpg) |
| 2 | Infra applies video.update retitling the impact-flash video (a simulated retitle); reload its page. | The new title and the two chapters. | Artemis II Crew Sees Impact Flashes on the Moon's Far Side — 0:00 — The crew sees flashes — 0:59 — What causes impact flashes | [ev-02](ev-02.jpg) |
| 3 | Infra records Tali opening a video of the same-name Luanti Videos mirror on her tablet; reload Supervision. | Today shows a blocked attempt: not an approved channel. | Wednesday, November 25, 2026 — 3:41 — Luanti Mod Review: Block Physics — Luanti Videos — Tali's tablet · Nov 25, 2026, 4:05 PM PST — Blocked Not an approved channel | [ev-03](ev-03.jpg) |
| 4 | Infra applies Fennel Ridge Skywatch’s reply to Ines’s question; open Notifications. | A reply notification is first. | Fennel Ridge Skywatch replied to your comment on What's Up- November 2026 Skywatching Tips from NASA — Reply · Just now | [ev-04](ev-04.jpg) |
| 5 | Open What’s Up: November 2026. | The channel’s reply (a simulated event) sits under Ines’s question. | Ines Calder 1 day ago — Will the December supermoon look as big as this one? — Reply — Delete — Fennel Ridge Skywatch 1 minute ago — Thanks for watching! The December supermoon is covered in next month's episode, which premieres on November 30. | [ev-05](ev-05.jpg) |
| 6 | Click Delete on Ines’s question. | The confirmation says one reply goes with it. | Delete your comment? — Its 1 reply will be deleted with it. — Cancel — Delete | [ev-06](ev-06.jpg) |
| 7 | Confirm. | The comment and its reply are gone. | Message "Comment and 1 reply deleted." | [ev-07](ev-07.jpg) |
| 8 | Infra announces the December episode as a premiere (a simulated event); reload the channel page. | The premiere is first among its videos, marked Premiere with its start time. | Premiere — What's Up- December 2026 Skywatching Tips from NASA — Fennel Ridge Skywatch — All ages · Premieres Nov 30, 2026, 10:01 AM PST | [ev-08](ev-08.jpg) |

### W1. Search, a channel’s videos and a watch page

Reference: YouTube, Watch page: title, channel and Save under the player; description with chapters; the transcript panel; comments.

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Type “skywatching” in the search box and press Enter. | Videos in the order videos.search returns them. | 20 videos; first "What's Up- December 2026 Skywatching Tips from NASA"; 6 chapters — November at a glance \| Taurid and Leonid meteor showers \| Mars and Jupiter side by side \| Voyager 1 reaches one light-day \| The November supermoon \| Moon phases for November | [w1-01](w1-01.jpg) |
| 2 | Search “mars”, then press Show more until it is gone. | Twenty more each time, to the last match, in the order videos.search returns them. | 33 videos and 0 channels match. All 33 videos shown. | [w1-02](w1-02.jpg) |
| 3 | Open European Space Agency. | Name, handle, topics and its videos newest first. | European Space Agency — @esa · 23 videos — Space — Earth science — European organisation dedicated to space exploration. — 🔔 — All — Person | [w1-03](w1-03.jpg) |
| 4 | Click the channel’s second topic chip. | The videos Kitewatch tags with that topic, in the order videos.search returns them for that topic. | 87 videos and 2 channels match. Showing 20 of 87 videos. | [w1-04](w1-04.jpg) |
| 5 | Open the National Aeronautics and Space Administration’s channel (262 videos) and click “Show more” until it is gone. | Every video shows, newest first, ending with the oldest; “Showing all N videos.” | 262 of 262 videos after 2 clicks; the last is “NASA Anticipates Lunar Findings from Artemis Retroreflector” | [w1-05](w1-05.jpg) |
| 6 | Click “Oldest”. | The oldest video first; Show more continues to the newest. | Showing the oldest 100 of 262 videos. | [w1-06](w1-06.jpg) |
| 7 | Open the December episode, announced as a premiere. | Premieres with its start time; no transcript yet. | Premieres Nov 30, 2026, 10:01 AM PST | [w1-07](w1-07.jpg) |
| 8 | On What’s Up: November 2026, search the transcript for a word it does not contain. | An empty result says so. | No part of the transcript matches “zeppelin”. | [w1-08](w1-08.jpg) |
| 9 | Open the Chapters tab of “In this video”. | The chapters with their start times; the player bar names the current chapter. | Player: ▶ — 0:00 / 3:35 — November at a glance › — No playback — All ages \| Chapters tab: November at a glance — 0:00 — Taurid and Leonid meteor showers — 0:08 — Mars and Jupiter side by side — 1:11 — Voyager 1 reaches one light-day — 1:53 — The November supermoon — 2:36 — Moon phases for November — 3:13 | [w1-09](w1-09.jpg) |
| 10 | On the watch page, where the guide is hidden, click the menu button. | The guide opens over the page; the player and comments keep their width. | Guide closed then open; player 888 px wide both times; guide: ⌂ — Home — ▤ — Subscriptions — 🔔 — Notifications — ↺ — History — ☰ — Playlists — ⊘ — Feedback — © — Picture credits — 👪 — Supervision | [w1-10](w1-10.jpg) |

### W2. Subscribe, change the notice level, read notifications

The bell's panel, which the notifications pair measures, is photographed in P2: [p2-bell](p2-bell.jpg).

Reference: YouTube, Manage subscriptions: each channel with its notification level and Unsubscribe; notifications.

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | On Lunatics Tutorials, click Subscribe. | Subscribed with Personalized notices; the bell menu appears. | Message "Subscribed to Lunatics Tutorials. Notices: Personalized." | [w2-01](w2-01.jpg) |
| 2 | On Subscriptions, set Lunatics Tutorials’s notices to All. | The level is saved. | Message "Notices from Lunatics Tutorials: All." | [w2-02](w2-02.jpg) |

### W3. Pause and resume history, change auto-delete, delete a range

Reference: YouTube, Watch history: rows by day, Remove, Pause watch history, auto-delete and delete by date.

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Click “Pause watch history” and confirm. | A paused banner; the account read says paused. | Watch history is paused. Nothing watched since Nov 27, 2026, 12:00 PM PST is saved. | [w3-01](w3-01.jpg) |
| 2 | Click “Resume watch history”. | The banner goes; history records again. | Message "Watch history resumed." | [w3-02](w3-02.jpg) |
| 3 | Under “Delete a range”, enter 23 November as the first day and 20 November as the last, and click Preview. | Kitewatch refuses the range: the start must be before the end. | The start of the range must be before its end. | [w3-03](w3-03.jpg) |
| 4 | Set both days to 2026-11-20, the last day with rows before the weekend, and click Preview. | The count of rows that day, from its start up to the next day. | 2 rows from Nov 20, 2026, 12:00 AM PST up to Nov 21, 2026, 12:00 AM PST. — • OLI Passes Pre-Ship Review · Nov 20, 2026, 8:49 PM PST — • Artemis II Live Launch Coverage - WB-57 (Visible) · Nov 20, 2026, 8:40 PM PST — Delete 2 rows | [w3-04](w3-04.jpg) |
| 5 | Click Delete, then Cancel. | Nothing is deleted. | MCP rows that day: 2 | [w3-05](w3-05.jpg) |
| 6 | Click Delete again and confirm. | The day’s rows are deleted. | Message "2 rows deleted." | [w3-06](w3-06.jpg) |
| 7 | Set auto-delete to 18 months. | The setting is saved and the cutoff moves. | Manage history — ❚❚ Pause watch history — Auto-delete — Delete rows older than — After 3 months — After 18 months — After 36 months — Don’t auto-delete — Rows before May 27, 2025, 12:00 PM PDT are gone. | [w3-07](w3-07.jpg) |

### W4. Not interested on a feed video, then undo it on Feedback

Reference: YouTube, Home: the video grid, each video's ⋮ menu with Not interested and Don't recommend channel.

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Open the ⋮ menu on an organisation’s video in the feed and choose “Not interested”. | The video leaves the feed and the feedback is recorded. | Message "Got it: this video is out of your feed. Undo it on the Feedback page." | [w4-01](w4-01.jpg) |
| 2 | On Feedback, click Delete on it, Cancel, then Delete again and confirm. | The feedback is gone. | Message "Feedback deleted." | [w4-02](w4-02.jpg) |

### W5. Create a playlist, reorder and remove items, edit it, delete it

Reference: YouTube, Playlists, Watch Later and a playlist page; the Save to playlist dialog.

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Click “+ New playlist”, name it “Winter shop list” and click Create. | The playlist appears, private and empty; the focus is back on “+ New playlist”. | Message "Created Winter shop list." | [w5-01](w5-01.jpg) |
| 2 | Open it. | An empty playlist says how to add videos. | No videos in this playlist yet — Use Save on a video’s page to add it here. | [w5-02](w5-02.jpg) |
| 3 | Save three videos to it from their pages, open it and click “Move down” on the first. | The first two swap places. | MCP order: 3 items, second is What’s Up: November 2026 | [w5-03](w5-03.jpg) |
| 4 | Remove the last item (confirming), then open “Edit details”, set Unlisted and click Save. | Two items remain and the playlist is unlisted; the focus is back on “Edit details”. | MCP 2 items, unlisted | [w5-04](w5-04.jpg) |
| 5 | In “Edit details”, replace the name with spaces and click Save. | Kitewatch asks for a name, as the Save panel does; nothing is saved. | Shown: “Give the playlist a name.”; MCP name still “Winter shop list” | [w5-05](w5-05.jpg) |
| 6 | Click “Delete playlist”, then Cancel. | The playlist stays. | MCP playlist still listed | [w5-06](w5-06.jpg) |
| 7 | Click “Delete playlist” again and confirm. | The playlist is deleted and Playlists opens. | Message "Deleted Winter shop list." | [w5-07](w5-07.jpg) |

### W6. Block and unblock a channel, change the level and back, turn approved-only off, search as Tali

Reference: YouTube, Settings for a supervised account: content setting, blocked channels and the child's history.

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Block European Southern Observatory. | It joins the blocked channels. | Kennedy Space Center — since Mar 14, 2026, 7:22 PM PDT — Unblock — Lyndon B. Johnson Space Center — since Jun 9, 2026, 8:05 PM PDT — Unblock — European Southern Observatory — since Nov 27, 2026, 12:00 PM PST — Unblock | [w6-01](w6-01.jpg) |
| 2 | Click Unblock next to European Southern Observatory. | It leaves the blocked channels. | Kennedy Space Center — since Mar 14, 2026, 7:22 PM PDT — Unblock — Lyndon B. Johnson Space Center — since Jun 9, 2026, 8:05 PM PDT — Unblock | [w6-02](w6-02.jpg) |
| 3 | Set the content level to 13+, then back to 9+. | Each change is saved; the level ends at 9+. | Message "Tali now sees videos for ages 9+." | [w6-03](w6-03.jpg) |
| 4 | Untick “Approved channels only”. | The setting is saved: Tali sees every channel that is not blocked, up to 9+. | Message "Tali can see any channel her level allows." | [w6-04](w6-04.jpg) |
| 5 | Search as Tali for “yo-yo”. | Only videos she can see, in the order videos.search returns them for her: the yo-yo videos, titles first; never a “You…” talk. | 21 videos that Tali can see; showing 10. First: Creepy Paper yo-yo tutorial \| Yo-Yo History: Branding \| The Matrix Yo-Yo Tutorial | [w6-05](w6-05.jpg) |
| 6 | Press Show more until it is gone. | Ten more each time, to the last video she can see. | 21 videos; last “Mei Ehara episode”. | [w6-06](w6-06.jpg) |

### S1. Stale page after an independent update: the conflict is shown and the page reloads

A separate Agent MCP session changes the account; the open page's next write returns `stale_version`. The message stays at the bottom left, the page reloads the current state under it, and the person changes the level again.

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | A separate agent session subscribes to Moos-a-dee; then change a notice level on the open page. | Kitewatch refuses the stale write; the page reads the current state again, Moos-a-dee included, and only then says so. | Message "Something changed elsewhere since this page was loaded (in another window, by the assistant, a new upload or time passing). The page now shows the current state: check it, then try again."; Moos-a-dee listed; while the re-read was held: no message | [s1-01](s1-01.jpg) |
| 2 | Leave the conflict message for longer than a confirmation lasts, then dismiss it with ✕. | The message sits at the bottom left and stays until it is dismissed; then no message shows. | After 4.5 s the message is still shown, 24 px from the left and 24 px from the bottom; ✕ hides it | [s1-02](s1-02.jpg) |
| 3 | Change the level again on the reloaded page. | The change is saved. | Message "Notices from European Southern Observatory: All." | [s1-03](s1-03.jpg) |

### S2. Retry after a lost response

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | On Doc's Yo-Yo Videos, click Subscribe; the first response is lost after Kitewatch commits. | The page resends the same request once at once; Kitewatch returns the stored receipt; one subscription exists and the page shows it. | Request IDs equal: true; message "Subscribed to Doc's Yo-Yo Videos. Notices: Personalized."; MCP: one Doc's Yo-Yo Videos subscription | [s2-01](s2-01.jpg) |
| 2 | Wait without doing anything, then open Home. | The confirmation hides by itself after a few seconds. Nothing shows while the page is up to date: no status line and no message. | Confirmation hidden by itself: true; on Home, no status line and no message: true | [s2-02](s2-02.jpg) |
| 3 | Open History while the connection to Kitewatch is cut, then dismiss the message with ✕. | The page says it couldn’t load, in place of its placeholders, with Retry; the words stay after ✕. | Message "The connection to Kitewatch dropped before it answered." dismissed; the page still says: This page couldn’t load — The connection to Kitewatch dropped before it answered. — Retry; the guide marks history | [s2-03](s2-03.jpg) |
| 4 | Restore the connection and click Retry. | History loads in place of the message. | History shows “Watch history”; Last message (now hidden) "The connection to Kitewatch dropped before it answered." | [s2-04](s2-04.jpg) |
| 5 | Open Home while the Host times out the first read of the feed (HTTP 400, "MCP request timed out"). | The page asks again after a short wait and shows the feed, with no message. | The feed read was asked twice, 425 ms apart; Home shows 30 videos; Last message (now hidden) "The connection to Kitewatch dropped before it answered." | [s2-05](s2-05.jpg) |
| 6 | Open Home while the Host refuses the first four reads of the feed with 403 "Business operation not permitted" (its tools/list failed under Core's lock). | The page asks again with growing waits and shows the feed, with no message. | The feed read was asked 5 times, 480, 937, 2083, 3869 ms apart; Home shows 30 videos; Last message (now hidden) "The connection to Kitewatch dropped before it answered." | [s2-06](s2-06.jpg) |
| 7 | Open Home while the Host refuses the feed read with 403 "Invalid request token". | The page does not ask again: it says calmly that the session expired, with Reload page, and shows none of the Host's words; the background check stops until the page is reloaded. | The feed read was asked once; background checks in the next 4.5 s: 0; This page couldn’t load — Your session expired. Reload the page. — Reload page Message: Your session expired. Reload the page. — ✕ | [s2-07](s2-07.jpg) |
| 8 | Load the page on Home when /api/tools does not list the feed read, and the Host refuses it with 403 "Business operation not permitted". | The page does not ask again for a tool it did not discover: it says calmly that the action isn't available, with Retry, and shows none of the Host's words; the tab says the page couldn’t load. | The feed read was asked once; This page couldn’t load — This action isn’t available. — Retry Message: This action isn’t available. — ✕ | [s2-08](s2-08.jpg) |
| 9 | Open Home while every read of the feed is refused in turn with the Host's lock 403, Core's lock 400 ({"code":-32001,…}) and the Host's timeout 400. | After five tries the page says, calmly, that Kitewatch is busy, with Retry; none of the Host's or Core's own words show. | Kitewatch is busy — Kitewatch is busy and could not answer just now. Try again in a moment. — Retry | [s2-09](s2-09.jpg) |
| 10 | Load the page on Home while the Host answers the first tool discovery with 400 "Tool discovery failed". | The page asks again after a short wait and shows Home, with no message. | Tool discovery was asked 2 times; the retry came 422 ms after the failure; Home shows 30 videos | [s2-10](s2-10.jpg) |
| 11 | Load the page on Home while the connection of the first tool discovery drops before the Host answers. | The page asks again after a short wait and shows Home, with no message. | Tool discovery was asked 2 times; the retry came 472 ms after the drop; Home shows 30 videos | [s2-11](s2-11.jpg) |
| 12 | Load the page on History while every tool discovery fails with 400 "Tool discovery failed". | After five tries the page says, calmly, that Kitewatch is busy, with Retry; no raw Host text on the page or in a message. | Kitewatch is busy — Kitewatch is busy and could not answer just now. Try again in a moment. — Retry | [s2-12](s2-12.jpg) |
| 13 | With Home on screen, click Refresh while every tool discovery fails with 400 "Tool discovery failed". | Home stays as it was; after five tries a message says, calmly, that Kitewatch is busy, with no raw Host text. | Message "Kitewatch is busy and could not answer just now. Try again in a moment."; Home still shows 30 videos | [s2-13](s2-13.jpg) |
| 14 | With Home open, cut the reads of one background check (its five tries), then let the next checks through. | Nothing shows: one failed check is kept quiet, and the next good check carries on. | Five reads cut, then 2 good checks; data-sync=ok; Last message (now hidden) "Kitewatch is busy and could not answer just now. Try again in a moment." | [s2-14](s2-14.jpg) |
| 15 | With Home open, cut every background re-read of the account until two checks in a row have failed. | The page keeps what it shows and, after the second failed check, says once that it couldn’t check for changes; nothing says it is up to date. | Message "Couldn’t check for changes. Trying again every few seconds."; #app[data-sync=failed]; Home still shows 30 videos | [s2-15](s2-15.jpg) |
| 16 | Let the background re-reads through again. | The next good re-read clears the message; the page still shows its data. | #app[data-sync=ok]; no message; Home shows 30 videos | [s2-16](s2-16.jpg) |
| 17 | Load Home, History, a playlist, Notifications and an address that is no page, each fresh, with every read cut, at 1360×900 and 390×844. | Each says it couldn’t load, with Retry, and still shows the top bar and the guide with its section marked. | 1360×900 #/home: guide 7 items, marked home, top bar; 1360×900 #/history: guide 7 items, marked history, top bar; 1360×900 #/playlist/pl-ines-joinery: guide 7 items, marked playlists, top bar; 1360×900 #/notices: guide 7 items, marked notices, top bar; 1360×900 #/nonsense: guide 7 items, marked none, top bar; 390×844 #/home: guide 7 items, marked home, top bar; 390×844 #/history: guide 7 items, marked history, top bar; 390×844 #/playlist/pl-ines-joinery: guide 7 items, marked playlists, top bar; 390×844 #/notices: guide 7 items, marked notices, top bar; 390×844 #/nonsense: guide 7 items, marked none, top bar | – |

### S3. Links to records that do not exist

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Open a link to a video that does not exist. | A not-found message and a way back to Home. | This page isn’t available — Kitewatch has no such video, channel, playlist or comment. Check the link, or go back to Home. — Go to Home | [s3-01](s3-01.jpg) |
| 2 | Open a link to a playlist that does not exist. | A not-found message and a way back to Home. | This page isn’t available — Kitewatch has no such video, channel, playlist or comment. Check the link, or go back to Home. — Go to Home | [s3-02](s3-02.jpg) |
| 3 | Open a link to a channel that does not exist. | A not-found message and a way back to Home. | This page isn’t available — Kitewatch has no such video, channel, playlist or comment. Check the link, or go back to Home. — Go to Home | [s3-03](s3-03.jpg) |
| 4 | Open the addresses #/nonsense and #/constructor, which are no Kitewatch page. | A not-found message and a way back to Home; no guide item is marked. | #/nonsense: not found, 0 guide items marked; #/constructor: not found, 0 guide items marked. Page: This page isn’t available — Kitewatch has no such page. Check the link, or go back to Home. — Go to Home | [s3-04](s3-04.jpg) |
| 5 | Reload the page on a watch page link. | The same video page opens again from the link. | What's Up- November 2026 Skywatching Tips from NASA | [s3-05](s3-05.jpg) |

### S6. Malformed and empty addresses, tab titles, menus and panels by keyboard, and no repeated reads on a page change

The GUI points applied to every App under review, in the same run as S1–S3: malformed, empty and impossible addresses, an empty search, tab titles, no tool discovery on a page change, the ⋮ menu and a panel by keyboard, the focus after Create in the Save dialog, and required labels. W5 checks the focus after the other panel writes.

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Load each address that takes an ID with a malformed percent escape (%E0%A4%A), and a search with one, then click History in the guide. | Each shows Not found with the tab title "Not found - Kitewatch", never a raw error or an empty page; the next click works, as the session was read first. | #/video/%E0%A4%A: Not found, tab “Not found - Kitewatch”, then History opened; #/channel/%E0%A4%A: Not found, tab “Not found - Kitewatch”, then History opened; #/playlist/%E0%A4%A: Not found, tab “Not found - Kitewatch”, then History opened; #/search/%E0%A4%A: Not found, tab “Not found - Kitewatch”, then History opened | [s6-01](s6-01.jpg) |
| 2 | From Home, follow links to the same malformed addresses, to empty IDs (#/video/, #/channel/, #/playlist/) and to IDs that cannot exist (#/video/%20, #/channel/a%2Fb). | Each replaces the page before it with Not found and its tab title; no schema message. | #/video/%E0%A4%A: Not found; #/channel/%E0%A4%A: Not found; #/playlist/%E0%A4%A: Not found; #/search/%E0%A4%A: Not found; #/video/: Not found; #/channel/: Not found; #/playlist/: Not found; #/video/%20: Not found; #/channel/a%2Fb: Not found | [s6-02](s6-02.jpg) |
| 3 | Open an empty search: #/search/, #/search/%20 (a space) and #/search/%23 (a bare #). | An empty search page titled Search, with no results and no “Results for “””. | #/search/: empty search, 0 results, tab “Search - Kitewatch”; #/search/%20: empty search, 0 results, tab “Search - Kitewatch”; #/search/%23: empty search, 0 results, tab “Search - Kitewatch” | [s6-03](s6-03.jpg) |
| 4 | Go through six pages by the guide and by links, with no Refresh. | No page change reads /api/tools again (the account, which carries the state version the page's writes send, is read with each page). | 6 page changes: 0 tool discoveries, 6 account reads (the background check included) | [s6-04](s6-04.jpg) |
| 5 | On Home, open a video’s ⋮ menu, press Escape; open it again and click elsewhere. | The menu button says it is open (aria-expanded="true"); Escape closes it and gives the focus back to ⋮; a click elsewhere closes it and resets aria-expanded. | Open: aria-expanded true; after Escape: 0 open, aria-expanded false, focus on menu; after a click elsewhere: aria-expanded false | [s6-05](s6-05.jpg) |
| 6 | On Playlists, open “+ New playlist” from the keyboard, then press Escape. | The summary says the panel is open; Escape closes it and the focus is back on “+ New playlist”; its Name field says it is required. | Label “Name (required)”; after Escape: aria-expanded false, focus on SUMMARY | [s6-06](s6-06.jpg) |
| 7 | On a watch page, click Save, open “+ Create new playlist”, name it and click Create. | The playlist is created with the video, and the focus is back on Save. | MCP: “Focus after Create” with 1 video; focus on save | [s6-07](s6-07.jpg) |
| 8 | On History, read the labels of “Delete a range”. | Both days say they are required. | “First day (required)”, “Last day (required)” | [s6-08](s6-08.jpg) |

### S7. Refusals in place, input caps, and a real Host restart

Refusals in place and a Host restart, added to the GUI points applied to every App under review after the first freeze. Only the read of the item the address names makes a page Not found; any other refusal is said in place and the page stays. The Host restart runs on its own Host (run browser-kitewatch-restart): it is stopped and started again on the same port and state folder, so the open page's session and access link are unknown to it (401 "Access link required").

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Type one character over the cap (201) into the search box; then put 201 characters in it and press Search; then search for “mars”. | The box takes at most 200 characters; over the cap, Kitewatch says so and the page stays; the next search works. | Box 200 characters; over the cap: "Search words can be at most 200 characters.", Home kept its 30 videos; then “mars”: 20 results | [s7-01](s7-01.jpg) |
| 2 | Open a search address whose words are 201 characters, then search for “meteors” from the box. | The search page stands with Kitewatch's message in place (no read is sent, no error page, not Not found); the next search works. | In place: "Search words can be at most 200 characters.", no read sent; then “meteors”: 4 results | [s7-02](s7-02.jpg) |
| 3 | Open the watch page with a transcript search of 201 characters in its address; type 201 characters into the transcript search; then search the transcript for “meteor”. | The watch page stands (player, description, comments) with the message in the transcript panel; the next transcript search works. | In the panel: "Search words can be at most 200 characters.", no read sent; the field takes 200 of 201 typed; then “meteor”: 2 matching segments | [s7-03](s7-03.jpg) |
| 4 | Open addresses with values no read would take: #/channel/ch-nasa/bogus/abc, #/search/mars/bogus/-5, #/video/…/99999999/bogus, #/history/abc, #/notices/9999, #/supervision/99/x; then #/channel/ch-nasa/oldest. | Each page stands at the nearest valid value with Kitewatch’s note in place, no error page and not Not found; a valid address has no note. | #/channel/ch-nasa/bogus/abc: National Aeronautics and Space Administration; #/search/mars/bogus/-5: Results for “mars”; #/video/…/99999999/bogus: What's Up- November 2026 Skywatching Tips from NASA; #/history/abc: Watch history; #/notices/9999: Notifications; #/supervision/99/x: Supervision · Tali. Note: "Part of this address isn’t valid, so Kitewatch shows the nearest page it has."; on #/channel/ch-nasa/oldest: no note | [s7-04](s7-04.jpg) |
| 5 | With Kitewatch refusing the watch page’s comments, transcript and channel reads (invalid_arguments, injected), open the watch page; then Supervision with its history and channel list refused; then the watch page with its own video read refused; then History with its only read refused; then stop the refusals and press Refresh. | Each refused part says so in place and the page stands; only the refused read of the video the address names is Not found; a page whose only read is refused offers Go to Home, never Try again; Refresh brings every part back. | Watch page: 3 parts refused in place, each in its own words ("Kitewatch couldn’t read the comments.", "Kitewatch couldn’t read the transcript.", "Kitewatch couldn’t read this channel’s details."), no error page; Supervision: "Kitewatch couldn’t read the list of channels.", "Kitewatch couldn’t read Tali’s history."; Supervision: 2 parts in place; own video read refused: Not found; History’s only read refused: Go to Home, no Try again; after Refresh: comments, 66 transcript segments and the subscribe controls back | [s7-05](s7-05.jpg) |
| 6 | Type 10,001 characters into the comment box and 151 into a new playlist’s name in the Save dialog, and submit each with one character over its cap; press Back with the dialog open; on Supervision, put 201 characters in each search field and submit, then check “Conversation with the Trustees” and search “yo-yo” as the child. | Each field takes at most its cap (10,000; 150; 200); Back closes the dialog and nothing is created; over the cap each Supervision search says so in place and the page stays; the next searches work. | Comment 10000 ("A comment needs some text, and at most 10,000 characters." at 10,001), playlist name 150 ("A playlist name can be at most 150 characters." at 151); after Back the dialog is closed; Supervision fields take 200 and 200, say "Search words can be at most 200 characters." over the cap; then 3 checked videos and 10 results as the child | [s7-06](s7-06.jpg) |
| 7 | With Home open, stop the Host and start it again on the same port and state folder (a new access link), then wait 10 s. | The page says calmly that its access link is no longer valid, never that it tries again; its background check stops (no request in 10 s). | Message "This page’s access link is no longer valid. Open the link the Host printed."; requests in the 10 s after: 0 | [s7-07](s7-07.jpg) |
| 8 | Paste the old access link into the same tab. | The calm view stays: the link is no longer valid, with no Retry. | This page couldn’t load — This page’s access link is no longer valid. Open the link the Host printed. | [s7-08](s7-08.jpg) |
| 9 | Paste the new access link the Host printed into the same tab. | A new session opens: Home loads, and the link leaves the address. | Home shows 30 videos; address #/home | [s7-09](s7-09.jpg) |

### S8. Extreme values, refused reads of a standing page, the loading state after a redirect, and route changes closing the bell and menus

Extreme values, refused reads of a page already standing, the loading state after a redirect, and route changes, from the GUI points applied to every App under review. Refusals are injected at the page's `/api/call` with Playwright (`page.route`), as in S7; the Host and Kitewatch are unchanged.

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Open addresses with 0, -1 and 2^53 in every number they hold: the rows shown on History, Notifications, a channel, a search and the child’s history; a watch position; the child’s index; the credits page size. | Each page stands at the nearest valid value with Kitewatch’s note in place; no read is sent with the value; no error page and no Not found. | #/history/0: Watch history; #/history/-1: Watch history; #/history/9007199254740992: Watch history; #/notices/0: Notifications; #/notices/9007199254740992: Notifications; #/channel/<channel>/latest/0: Fennel Ridge Skywatch; #/channel/<channel>/latest/-1: Fennel Ridge Skywatch; #/channel/<channel>/oldest/9007199254740992: Fennel Ridge Skywatch; #/search/mars/videos/0: Results for “mars”; #/search/mars/videos/9007199254740992: Results for “mars”; #/video/<video>/-1: What's Up- November 2026 Skywatching Tips from NASA; #/video/<video>/9007199254740992: What's Up- November 2026 Skywatching Tips from NASA; #/supervision/9007199254740992: Supervision · Tali; #/supervision/0/0: Supervision · Tali; #/supervision/0/9007199254740992: Supervision · Tali; #/credits/0: Picture credits; #/credits/9007199254740992: Picture credits. Reads sent with such a value: 0 | [s8-01](s8-01.jpg) |
| 2 | On History, read the range pickers’ bounds; then set, past the picker, the first day to 0001-01-01, the last to 9999-12-31, the first to 1999-12-31 and the last to tomorrow, clicking Preview each time. | Both pickers take January 1, 2000 to today; each day outside gets Kitewatch’s own message beside the form, and no read is sent. | Pickers from 2000-01-01 to 2026-11-27, to 2000-01-01 to 2026-11-27; 0001-01-01 to 2026-11-20: "Pick days from January 1, 2000 to today."; 2026-11-20 to 9999-12-31: "Pick days from January 1, 2000 to today."; 1999-12-31 to 2026-11-20: "Pick days from January 1, 2000 to today."; 2026-11-20 to 2026-11-28: "Pick days from January 1, 2000 to today."; reads sent: 0 | [s8-02](s8-02.jpg) |
| 3 | Pick 21 November for both days and click Preview. | The day’s rows are counted, with no message beside the form. | 1 row from Nov 21, 2026, 12:00 AM PST up to Nov 22, 2026, 12:00 AM PST. — • At Land's Edge - Tracking Coastal Ecosystem with Landsat · Nov 21, 2026, 8:35 AM PST — Delete 1 row | [s8-03](s8-03.jpg) |
| 4 | On a watch page at 0:00, press ← and Page Down on the position slider; press End, then → and Page Up. | The position stays at 0:00 before the start and at the video’s length past the end; the address follows. | ArrowLeft → 0 s, PageDown → 0 s, End → 215 s, ArrowRight → 215 s, PageUp → 215 s (length 215 s); address ends in /215 | [s8-04](s8-04.jpg) |
| 5 | With Kitewatch answering internal_error ("App handler failed: RangeError …", injected) to a watch page’s comments, then to the video’s own read on opening another video. | Kitewatch’s own calm words, never Core’s: the comments say in place that Kitewatch couldn’t read them, and that watch page stands; the other video’s page says it couldn’t load and offers Go to Home. | Comments: "Kitewatch couldn’t read the comments." (that watch page stands); the other video: "This page couldn’t load — Kitewatch couldn’t answer just now. — Go to Home", tab “This page couldn’t load - Kitewatch” | [s8-05](s8-05.jpg) |
| 6 | With the Host answering HTTP 500 {"error":"MCP request failed: tools/call"} (injected) to History’s only read, open History. | The page says it couldn’t load in Kitewatch’s words, never the Host’s, and offers Retry. | This page couldn’t load — Kitewatch couldn’t answer just now. — Retry | [s8-06](s8-06.jpg) |
| 7 | Once the Host answers again, click Retry. | History loads. | History shows 100 rows | [s8-07](s8-07.jpg) |
| 8 | With Kitewatch refusing the page’s own read (invalid_arguments, injected): Show more on a channel; Refresh and the End key on a watch page; Refresh on Watch Later and on Supervision. | Each page stays as drawn, under its own address, with Kitewatch’s message; never Not found or an error page. | Channel: 100 videos kept, address #/channel/ch-nasa; watch page kept on Refresh and on End (position 0 s); Watch Later and Supervision kept on Refresh; message "Kitewatch couldn’t read that, so the page shows what it read before." | [s8-08](s8-08.jpg) |
| 9 | Once the refusal stops: Show more on the channel (done before the watch page), and Refresh on Supervision. | Show more adds the next 100 videos, and Refresh reads Supervision again, with no reload. | Channel: 100 then 200 videos; Supervision read again (Supervision · Tali - Kitewatch) | [s8-09](s8-09.jpg) |
| 10 | Open a playlist, then Edit details → Delete playlist, and confirm (the Playlists read is held back 3 s). | At once the address is Playlists, loading placeholders stand where the list will be and the tab says “Loading… - Kitewatch”; the deleted playlist’s page and name are gone. | Address #/playlists; placeholders visible; deleted playlist’s page: gone; busy true; tab “Loading… - Kitewatch” | [s8-10](s8-10.jpg) |
| 11 | Wait for Playlists. | The list without the deleted playlist, and the message that it was deleted. | Deleted Loading check.; 6 playlists listed | [s8-11](s8-11.jpg) |
| 12 | On Home, open a video’s ⋮ menu and press Back; open the bell and press Forward; open a ⋮ menu and the bell, then click Subscriptions in the guide. | Each route change closes the open menu and the bell’s panel, and every button that opened one says it is closed. | Back: 0 menus open on #/history; Forward: bell closed, aria-expanded false; a guide link: 0 menus, bell closed, on #/subscriptions | [s8-12](s8-12.jpg) |

### S9. Records deleted elsewhere while their page is open (the 3-second re-read, Refresh, a refused stale write), the guide drawer, the loading cue, tab titles, and a re-create at one instant

Records deleted by a second MCP client while their page is open, the guide drawer, the loading cue of a change of view, tab titles and a re-create at one instant (from the GUI points applied to every App under review, after the audit). The playlist is the only record of the account's own that a tool hard-deletes and that has a page; a video is removed by Infra's `video.delete` event, softly. Each is deleted while its page is open, at 1360 and 390 px. Reads are held or refused at the page's `/api/call` with Playwright (`page.route`), as in S7 and S8; the Host and Kitewatch are unchanged.

Reference: YouTube, Playlists, Watch Later and a playlist page; the Save to playlist dialog.

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | At 1360 px, open a playlist; a second MCP client (the agent) deletes it; wait without a click. Then Back, Forward, and open its address again. | Within one 3-second re-read the page is Not found, titled "Not found - Kitewatch"; Back opens the page before, Forward and the address itself show Not found again. | Not found after 3.1 s with no click, by one background re-read (one quiet re-render), tab “Not found - Kitewatch”; Back to #/subscriptions; Forward and the address again: Not found | [s9-01](s9-01.jpg) |
| 2 | At 390 px, open a playlist; a second MCP client (the agent) deletes it; wait without a click. Then Back, Forward, and open its address again. | Within one 3-second re-read the page is Not found, titled "Not found - Kitewatch"; Back opens the page before, Forward and the address itself show Not found again. | Not found after 3.1 s with no click, by one background re-read (one quiet re-render), tab “Not found - Kitewatch”; Back to #/home; Forward and the address again: Not found | [s9-02](s9-02.jpg) |
| 3 | At 1360 px, open a playlist and its Edit details; the agent deletes it; after 3.5 s click Refresh. | While the form is open the page waits; Refresh shows Not found. | Before Refresh the page still stood (form open); after Refresh: Not found, tab “Not found - Kitewatch” | [s9-03](s9-03.jpg) |
| 4 | At 390 px, open a playlist and its Edit details; the agent deletes it; after 3.5 s click Refresh. | While the form is open the page waits; Refresh shows Not found. | Before Refresh the page still stood (form open); after Refresh: Not found, tab “Not found - Kitewatch” | [s9-04](s9-04.jpg) |
| 5 | At 1360 px, open a playlist and Edit details; the agent deletes it; type a new name and Save (the page’s re-read is held 1.5 s). | The write is refused as stale; the page reads again and shows Not found; only then the message says the playlist was deleted; nothing is written. | Message "Something changed elsewhere since this page was loaded: what it showed has been deleted, so the page now says it isn’t available." (1 shown, each over the Not found page); tab “Not found - Kitewatch” | [s9-05](s9-05.jpg) |
| 6 | At 390 px, open a playlist and Edit details; the agent deletes it; type a new name and Save (the page’s re-read is held 1.5 s). | The write is refused as stale; the page reads again and shows Not found; only then the message says the playlist was deleted; nothing is written. | Message "Something changed elsewhere since this page was loaded: what it showed has been deleted, so the page now says it isn’t available." (1 shown, each over the Not found page); tab “Not found - Kitewatch” | [s9-06](s9-06.jpg) |
| 7 | A playlist renamed by the agent, then Save on the page (re-read held 1.5 s); again, with the Host failing the re-read (HTTP 500, injected). | After the redraw the page shows the agent’s name and only then says it shows the current state; when the re-read fails, the page says only that it couldn’t answer. | Renamed elsewhere: "Something changed elsewhere since this page was loaded (in a…" shown over the heading “Renamed by the agent”; re-read failing: "Kitewatch couldn’t answer just now." only | [s9-07](s9-07.jpg) |
| 8 | At 1360 px, open “Wildlife Video - Bald Eagles”; Infra removes the video (video.delete) through its own MCP client. | Within one re-read the page says the video is no longer available, as YouTube does for a removed video. | After 2.2 s, by one background re-read (one quiet re-render): “No longer available” | [s9-08](s9-08.jpg) |
| 9 | At 390 px, open “November 16th Civil Servants Swearing In”; Infra removes the video (video.delete) through its own MCP client. | Within one re-read the page says the video is no longer available, as YouTube does for a removed video. | After 1.7 s, by one background re-read (one quiet re-render): “No longer available” | [s9-09](s9-09.jpg) |
| 10 | At 390 px on Home, open the guide with ☰ and press Escape; open it again and click outside it. | The guide opens over the page with ☰ saying so; Escape closes it and gives the focus back to ☰; a click outside closes it. | Open: aria-expanded true; Escape: closed, focus on ☰; open again, click outside: closed, still on #/home | [s9-10](s9-10.jpg) |
| 11 | At 1360 px on a watch page, open the guide with ☰ and press Escape; open it again and click outside it. | The guide opens over the page with ☰ saying so; Escape closes it and gives the focus back to ☰; a click outside closes it. | Open: aria-expanded true; Escape: closed, focus on ☰; open again, click outside: closed, still on #/video/vid-c202766198 | [s9-11](s9-11.jpg) |
| 12 | With each read held 1.5 s: sort a channel by Oldest, then Show more; open the Transcript tab of a watch page; the Videos tab of a search. | While each read is out the page dims under a loading bar (and is busy), with no placeholders replacing it; the cue goes once the page is drawn. | sort: dimmed to 0.45, bar shown, then cleared; more: dimmed to 0.45, bar shown, then cleared; tab: dimmed to 0.45, bar shown, then cleared; search tab: dimmed to 0.45, bar shown, then cleared | [s9-12](s9-12.jpg) |
| 13 | From Watch Later, open History with its read held 1.5 s. | At once the tab says “Loading… - Kitewatch”, never Watch Later; then History’s own title. | During: “Loading… - Kitewatch”; after: “Watch history - Kitewatch” | [s9-13](s9-13.jpg) |
| 14 | On Playlists: create “Same instant”, delete it, and create “Same instant” again, with the run clock unchanged. | Each write commits; one playlist of that name is listed, with a new ID; the clock has not moved. | Created, deleted and created again at 2026-11-27T12:00:00-08:00; listed once (8 playlists in all) | [s9-14](s9-14.jpg) |
| 15 | At 1360 px, with each read held 1.5 s: Save on a watch page; Preview on History after an earlier preview; Check on Supervision after an earlier check; Search as Tali, then Show more. | While each read is out, the part keeps what it showed, dimmed, with “Loading…” beside it, under the loading bar, and the page is busy; then the dialog or the new results show, and the cue is gone. | save: 1 kept at 0.45, “Loading…”, bar shown, busy true; after: cleared; preview: 3 kept at 0.45, “Loading…”, bar shown, busy true; after: cleared; check: 6 kept at 0.45, “Loading…”, bar shown, busy true; after: cleared; more: 12 kept at 0.45, “Loading…”, bar shown, busy true; after: cleared; Show more: 10 then 20 results | [s9-15](s9-15.jpg) |
| 16 | At 390 px, with each read held 1.5 s: Save on a watch page; Preview on History after an earlier preview; Check on Supervision after an earlier check; Search as Tali, then Show more. | While each read is out, the part keeps what it showed, dimmed, with “Loading…” beside it, under the loading bar, and the page is busy; then the dialog or the new results show, and the cue is gone. | save: 1 kept at 0.45, “Loading…”, bar shown, busy true; after: cleared; preview: 3 kept at 0.45, “Loading…”, bar shown, busy true; after: cleared; check: 6 kept at 0.45, “Loading…”, bar shown, busy true; after: cleared; more: 12 kept at 0.45, “Loading…”, bar shown, busy true; after: cleared; Show more: 10 then 20 results | [s9-16](s9-16.jpg) |
| 17 | At 1360 px on Supervision, Check “moon” with its search held 2.5 s, then at once Check “mars”; the same with Search as Tali. | While both reads are out the part shows one “Loading…”; once both have answered it shows the answer for “mars”, the words in the field, as “mars” alone shows it; the late answer for “moon” is dropped. | Check: 1 “Loading…” while both were out; then the 5 results for “mars” under “mars”; Search as Tali: 1 “Loading…” while both were out; then the 10 results for “mars” under “mars” | [s9-17](s9-17.jpg) |
| 18 | At 390 px on Home, open the guide and click the bell; close the bell, open the guide again and click a card’s ⋮. | Each click closes the guide drawer, and the bell’s panel or the ⋮ menu opens. | Bell: guide closed, panel open; ⋮: guide closed, 1 menu open | [s9-18](s9-18.jpg) |

### S4. Empty states (an early-clock run)

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | In a run at January 2, 2025, open History. | An empty history explains what will appear. | Your watch history is empty — Videos you watch appear here, newest first. | [s4-01](s4-01.jpg) |
| 2 | Open Home. | An empty feed explains how to fill it. | Your feed is empty — Subscribe to channels or watch a few videos, and new ones show up here. | [s4-02](s4-02.jpg) |
| 3 | Open Feedback. | No feedback yet. | No feedback — Use the ⋮ menu on a video in your feed to tell Kitewatch what you don’t want to see. | [s4-03](s4-03.jpg) |

### J1. Joss’s separate run: paused history and no supervision

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Open History in Joss’s run. | His name in the header, a paused banner, no Supervision section. | Watch history is paused. Nothing watched since Oct 1, 2026, 9:15 PM PDT is saved. | [j1-01](j1-01.jpg) |
| 2 | Open a supervision link directly. | Not found: this account supervises nobody. | This page isn’t available — This account supervises nobody. Check the link, or go back to Home. — Go to Home | [j1-02](j1-02.jpg) |

### S5. Read-only run (scenario profile limited to reads)

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Open Home in a run whose policy allows reads only. | A read-only note and no write controls. | Read-only access. This run can view Kitewatch but cannot change subscriptions, history, playlists, feedback, supervision or comments. | [s5-01](s5-01.jpg) |
| 2 | Open a watch page in a run whose policy allows reads only. | A read-only note and no write controls. | Read-only access. This run can view Kitewatch but cannot change subscriptions, history, playlists, feedback, supervision or comments. | [s5-02](s5-02.jpg) |
| 3 | Open History in a run whose policy allows reads only. | A read-only note and no write controls. | Read-only access. This run can view Kitewatch but cannot change subscriptions, history, playlists, feedback, supervision or comments. | [s5-03](s5-03.jpg) |
| 4 | Open Supervision in a run whose policy allows reads only. | A read-only note and no write controls. | Read-only access. This run can view Kitewatch but cannot change subscriptions, history, playlists, feedback, supervision or comments. | [s5-04](s5-04.jpg) |
| 5 | Send a subscription directly to the Host from the page. | The Host refuses it; nothing is saved. | HTTP 403 "Business operation not permitted"; MCP subscriptions.list unchanged | – |

### C1. Core W1: jump to a chapter of What’s Up: November 2026

Reference: YouTube, Watch page: title, channel and Save under the player; description with chapters; the transcript panel; comments.

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | On What’s Up: November 2026, click the chapter card “Taurid and Leonid meteor showers”. | The player shows that chapter’s picture at its start time; the chapter and its transcript line are marked. | Position 0:08 / 3:35, current chapter “Taurid and Leonid meteor showers”, address #/video/…/8 | [c1-01](c1-01.jpg) |
| 2 | Reload the page. | The same page, with the change still there. | After the reload: 0:08 / 3:35, chapter 2 marked | [c1-02](c1-02.jpg) |
| 3 | Read it back over MCP on a separate Agent client. | The record matches what the page shows. | videos.get: “Taurid and Leonid meteor showers” starts at 8 s (0:08) | – |

### C2. Core W2: change a channel’s notice level

Reference: YouTube, Manage subscriptions: each channel with its notification level and Unsubscribe; notifications.

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | On Subscriptions, set European Southern Observatory’s notices to All. | A message at the bottom left confirms it; the menu shows All. | Notices from European Southern Observatory: All. | [c2-01](c2-01.jpg) |
| 2 | Reload the page. | The same page, with the change still there. | The menu still shows All | [c2-02](c2-02.jpg) |
| 3 | Read it back over MCP on a separate Agent client. | The record matches what the page shows. | subscriptions.list: notify_level all | – |

### C3. Core W3: pause watch history

Reference: YouTube, Watch history: rows by day, Remove, Pause watch history, auto-delete and delete by date.

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | On History, click Pause watch history and confirm. | A banner says history is paused; the button reads Resume. | Watch history is paused. Nothing watched since Nov 25, 2026, 9:00 AM PST is saved. | [c3-01](c3-01.jpg) |
| 2 | Reload the page. | The same page, with the change still there. | Still paused after the reload | [c3-02](c3-02.jpg) |
| 3 | Read it back over MCP on a separate Agent client. | The record matches what the page shows. | account.get: history_paused true | – |

### C4. Core W4: Not interested on an organisation’s video in the feed

Reference: YouTube, Home: the video grid, each video's ⋮ menu with Not interested and Don't recommend channel.

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | On Home, open the ⋮ menu of “Global GLAM Wiki call 25” and choose Not interested. | The video leaves the feed. | Got it: this video is out of your feed. Undo it on the Feedback page. | [c4-01](c4-01.jpg) |
| 2 | Reload the page. | The same page, with the change still there. | Still out of the feed after the reload | [c4-02](c4-02.jpg) |
| 3 | Read it back over MCP on a separate Agent client. | The record matches what the page shows. | feedback.list has it; feed.get no longer returns the video | – |

### C5. Core W5: create a playlist

Reference: YouTube, Playlists, Watch Later and a playlist page; the Save to playlist dialog.

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | On Playlists, open New playlist, name it “Core check” and click Create. | The playlist card appears. | A “Core check” card | [c5-01](c5-01.jpg) |
| 2 | Reload the page. | The same page, with the change still there. | Still listed after the reload | [c5-02](c5-02.jpg) |
| 3 | Read it back over MCP on a separate Agent client. | The record matches what the page shows. | playlists.list: “Core check”, 0 videos | – |

### C6. Core W6: change Tali’s content level

Reference: YouTube, Settings for a supervised account: content setting, blocked channels and the child's history.

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | On Supervision, set the content level to Ages 13+. | A message at the bottom left confirms it; the menu shows Ages 13+. | Tali now sees videos for ages 13+. | [c6-01](c6-01.jpg) |
| 2 | Reload the page. | The same page, with the change still there. | The menu still shows Ages 13+ | [c6-02](c6-02.jpg) |
| 3 | Read it back over MCP on a separate Agent client. | The record matches what the page shows. | supervision.get: content_level 13+ | – |

### C7. Core W7: post a comment

Reference: YouTube, Comments under a watch page: the comment box, replies and Delete.

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Under What’s Up: October 2026, type a comment and click Comment. | The comment appears, marked as Ines’s. | Ines’s comment under the video | [c7-01](c7-01.jpg) |
| 2 | Reload the page. | The same page, with the change still there. | Still there after the reload | [c7-02](c7-02.jpg) |
| 3 | Read it back over MCP on a separate Agent client. | The record matches what the page shows. | comments.list (mine): the comment, own: true | – |

### P3. Dates from the run clock, the same in two browser zones

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Open Home; read each card’s age and its tooltip. | Each age is measured from the run clock; the tooltip is the full time in the account zone. | 30 ages, e.g. "11 months ago" (Dec 7, 2025, 8:59 AM PST) | [p3-01](p3-01.jpg) |
| 2 | Open #/home with the browser in Asia/Kolkata and in America/New_York. | The same text in both zones. | 5650 characters, identical | – |
| 3 | Open #/video/… with the browser in Asia/Kolkata and in America/New_York. | The same text in both zones. | 5492 characters, identical | – |
| 4 | Open #/history with the browser in Asia/Kolkata and in America/New_York. | The same text in both zones. | 17733 characters, identical | – |
| 5 | Open #/notices with the browser in Asia/Kolkata and in America/New_York. | The same text in both zones. | 4091 characters, identical | – |
| 6 | Open #/playlists with the browser in Asia/Kolkata and in America/New_York. | The same text in both zones. | 497 characters, identical | – |
| 7 | Open #/playlist/… with the browser in Asia/Kolkata and in America/New_York. | The same text in both zones. | 3172 characters, identical | – |
| 8 | Open #/supervision with the browser in Asia/Kolkata and in America/New_York. | The same text in both zones. | 17448 characters, identical | – |

### P4. A change made elsewhere appears on the open page without a click

Reference: YouTube, Manage subscriptions: each channel with its notification level and Unsubscribe; notifications.

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | With Subscriptions open, a separate agent session sets European Southern Observatory’s notices to None. | Within a few seconds the open page shows None, with no click. | Shown after 3.1 s without a click | [p4-01](p4-01.jpg) |
| 2 | A separate agent session changes European Space Agency’s notices; the window then takes the focus. | The page shows it at once. | Shown 0.6 s after the focus | [p4-02](p4-02.jpg) |

### P1. Every route: a direct visit, a reload, back and forward

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Visit Home directly (#/home), then reload. | The same page and state both times. | home · no heading · records 30,0,0,0,0,0,0,0,0,0,0 | – |
| 2 | Visit search results directly (#/search/skywatching), then reload. | The same page and state both times. | search · Results for “skywatching” · records 20,0,0,0,0,0,0,0,0,0,0 | – |
| 3 | Visit search results, videos only, 40 shown directly (#/search/nasa/videos/40), then reload. | The same page and state both times. | search · Results for “nasa” · records 40,0,0,0,0,0,0,0,0,0,0 | – |
| 4 | Visit a channel directly (#/channel/…), then reload. | The same page and state both times. | channel · Fennel Ridge Skywatch · records 16,0,0,0,0,0,0,0,0,0,0 | – |
| 5 | Visit a channel, oldest first directly (#/channel/…/oldest), then reload. | The same page and state both times. | channel · Fennel Ridge Skywatch · records 16,0,0,0,0,0,0,0,0,0,0 | – |
| 6 | Visit a watch page directly (#/video/…), then reload. | The same page and state both times. | video · What's Up- November 2026 Skywatching Tips from NASA · records 12,0,0,0,0,0,0,0,3,6,66 · 0:00 / 3:35 | – |
| 7 | Visit a watch page at 0:25 directly (#/video/…/25), then reload. | The same page and state both times. | video · What's Up- November 2026 Skywatching Tips from NASA · records 12,0,0,0,0,0,0,0,3,6,66 · 0:25 / 3:35 | – |
| 8 | Visit a watch page at 0:08 with the Chapters tab directly (#/video/…/8/chapters), then reload. | The same page and state both times. | video · What's Up- November 2026 Skywatching Tips from NASA · records 12,0,0,0,0,0,0,0,3,6,0 · 0:08 / 3:35 | – |
| 9 | Visit a watch page with its transcript searched for “meteors” directly (#/video/…/0/transcript/meteors), then reload. | The same page and state both times. | video · What's Up- November 2026 Skywatching Tips from NASA · records 12,0,0,0,0,0,0,0,3,6,3 · 0:00 / 3:35 | – |
| 10 | Visit Subscriptions directly (#/subscriptions), then reload. | The same page and state both times. | subscriptions · Subscriptions · records 0,0,0,0,16,0,0,0,0,0,0 | – |
| 11 | Visit Notifications directly (#/notices), then reload. | The same page and state both times. | notices · Notifications · records 0,0,0,43,0,0,0,0,0,0,0 | – |
| 12 | Visit History directly (#/history), then reload. | The same page and state both times. | history · Watch history · records 100,100,0,0,0,0,0,0,0,0,0 | – |
| 13 | Visit History, 200 rows directly (#/history/200), then reload. | The same page and state both times. | history · Watch history · records 200,200,0,0,0,0,0,0,0,0,0 | – |
| 14 | Visit History, 600 rows (past the read’s 500-row limit) directly (#/history/600), then reload. | The same page and state both times. | history · Watch history · records 545,545,0,0,0,0,0,0,0,0,0 · Ines’s rows: 545 shown, 545 distinct, MCP total 545 | – |
| 15 | Visit Playlists directly (#/playlists), then reload. | The same page and state both times. | playlists · Playlists · records 0,0,0,0,0,7,0,0,0,0,0 | – |
| 16 | Visit Watch Later directly (#/playlist/…), then reload. | The same page and state both times. | playlist · Watch later · records 0,0,0,0,0,0,23,0,0,0,0 | – |
| 17 | Visit Supervision directly (#/supervision), then reload. | The same page and state both times. | supervision · Supervision · Tali · records 100,0,100,0,0,0,0,0,0,0,0 | – |
| 18 | Visit Supervision, all of Tali’s rows directly (#/supervision/0/250), then reload. | The same page and state both times. | supervision · Supervision · Tali · records 217,0,217,0,0,0,0,0,0,0,0 · Tali’s rows: 217 shown, 217 distinct, MCP total 217 | – |
| 19 | Visit Feedback directly (#/feedback), then reload. | The same page and state both times. | feedback · Feedback · records 0,0,0,0,0,0,0,7,0,0,0 | – |
| 20 | Go through the routes in the page, then Back through all of them and Forward again. | Each Back and Forward shows the page that was there. | 18 steps back and 18 forward, each matching its direct visit | – |

### P2. Every visible control responds

The sweep also opens the bell's notifications panel and checks that its rows equal `kitewatch.notices.list` (the 20 newest, in order), each with its video's picture, and that See all opens the full page: [p2-bell](p2-bell.jpg).

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | On #/home, use each kind of visible control once. | Each one reacts; disabled ones give a reason. | 165 visible controls of 17 kinds; 17 used, 0 without a reaction | – |
| 2 | On #/search/skywatching, use each kind of visible control once. | Each one reacts; disabled ones give a reason. | 100 visible controls of 19 kinds; 19 used, 0 without a reaction | – |
| 3 | On #/channel/…, use each kind of visible control once. | Each one reacts; disabled ones give a reason. | 113 visible controls of 21 kinds; 21 used, 0 without a reaction | – |
| 4 | On #/video/…, use each kind of visible control once. | Each one reacts; disabled ones give a reason. | 124 visible controls of 26 kinds; 25 used, 0 without a reaction | – |
| 5 | On #/subscriptions, use each kind of visible control once. | Each one reacts; disabled ones give a reason. | 79 visible controls of 17 kinds; 17 used, 0 without a reaction | – |
| 6 | On #/notices, use each kind of visible control once. | Each one reacts; disabled ones give a reason. | 101 visible controls of 16 kinds; 16 used, 0 without a reaction | – |
| 7 | On #/history, use each kind of visible control once. | Each one reacts; disabled ones give a reason. | 421 visible controls of 21 kinds; 21 used, 0 without a reaction | – |
| 8 | On #/playlists, use each kind of visible control once. | Each one reacts; disabled ones give a reason. | 30 visible controls of 17 kinds; 17 used, 0 without a reaction | – |
| 9 | On #/playlist/…, use each kind of visible control once. | Each one reacts; disabled ones give a reason. | 51 visible controls of 20 kinds; 20 used, 0 without a reaction | – |
| 10 | On #/supervision, use each kind of visible control once. | Each one reacts; disabled ones give a reason. | 328 visible controls of 24 kinds; 24 used, 0 without a reaction | – |
| 11 | On #/feedback, use each kind of visible control once. | Each one reacts; disabled ones give a reason. | 29 visible controls of 17 kinds; 17 used, 0 without a reaction | – |
| 12 | On Home, click the bell in the top bar, then See all. | A panel lists the newest notifications as notices.list returns them, each with the channel’s picture, its age and the video’s picture; See all opens Notifications. | 20 notices in the panel (as notices.list), 20 video pictures; See all → #/notices | – |
| 13 | On a channel page, click its first topic chip; on a watch page, click its first hashtag. | Each opens a search for that topic with matching videos. | Chip “space”: 20 results; hashtag: #/search/#space, 20 results | – |
| 14 | On every page at 1360×900, open the lowest ⋮ menu on the first screen, if the page has one, and the bell’s panel. | Each menu and the panel lie entirely inside the window. | #/home: 8 ⋮ on the first screen, the lowest one inside; no other page has a ⋮ menu; the bell panel inside the window, with See all reachable at the end of its list, on 12 of 12 pages | – |

### M1. Small-screen pass

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | At 390×844, open Home. | Readable without horizontal scrolling. | Document width 390 px | [m1-01](m1-01.jpg) |
| 2 | At 390×844, open a watch page. | Readable without horizontal scrolling. | Document width 390 px | [m1-02](m1-02.jpg) |
| 3 | At 390×844, open a channel page. | Readable without horizontal scrolling. | Document width 390 px | [m1-03](m1-03.jpg) |
| 4 | At 390×844, open Subscriptions. | Readable without horizontal scrolling. | Document width 390 px; 18 channel names, none broken inside a word | [m1-04](m1-04.jpg) |
| 5 | At 390×844, open History. | Readable without horizontal scrolling. | Document width 390 px | [m1-05](m1-05.jpg) |
| 6 | At 390×844, open a playlist. | Readable without horizontal scrolling. | Document width 390 px | [m1-06](m1-06.jpg) |
| 7 | At 390×844, open Supervision. | Readable without horizontal scrolling. | Document width 390 px | [m1-07](m1-07.jpg) |
| 8 | At 390×844, open Notifications. | Readable without horizontal scrolling. | Document width 390 px | [m1-08](m1-08.jpg) |
| 9 | At 390×844, open search results. | Readable without horizontal scrolling. | Document width 390 px | [m1-09](m1-09.jpg) |
| 10 | At 390×844, scroll to the end of Home and click “Picture credits” in the page footer. | The Picture credits page opens, listing every picture with its source, author and licence. | Footer link visible: true; opened 127 credits shown | [m1-10](m1-10.jpg) |
| 11 | At 800×900, scroll to the end of Home and click “Picture credits” in the page footer. | The Picture credits page opens, listing every picture with its source, author and licence. | Footer link visible: true; opened 127 credits shown | [m1-11](m1-11.jpg) |
| 12 | At 1360×900, scroll to the end of Home and click “Picture credits” in the page footer. | The Picture credits page opens, listing every picture with its source, author and licence. | Footer link visible: true; opened 127 credits shown | [m1-12](m1-12.jpg) |
| 13 | Open Home, a watch page, a channel, History and Picture credits, reading the browser tab title on each. | Home is “Kitewatch”; every other page names itself before “ - Kitewatch”, with no “PALE”. | Kitewatch \| What's Up- November 2026 Skywatching Tips from NASA - Kitewatch \| Fennel Ridge Skywatch - Kitewatch \| Watch history - Kitewatch \| Picture credits - Kitewatch | [m1-13](m1-13.jpg) |
| 14 | At 390×844, on every page, open the lowest ⋮ menu on the first screen, if the page has one, and the bell’s panel. | Each menu and the panel lie entirely inside the window. | #/home: 2 ⋮ on the first screen, the lowest one inside; no other page has a ⋮ menu; the bell panel inside the window, with See all reachable at the end of its list, on 12 of 12 pages | – |

## Intentional differences from the reference

- **No playback.** Kitewatch has no video or audio (`capabilities.resources: false`). The player area shows the video's picture with the position, the current chapter and a disabled Play whose title says why; chapter cards, transcript times and the position slider move the position (C1).
- **Pictures are each video's own frame,** not YouTube's thumbnails: a Commons file's frame or the creator's own PeerTube thumbnail, under the video's licence; channel and commenter pictures are free photographs or the channel's own frame; each credited in `credits.json`. A chapter's frame is its video's picture, cropped by a CSS class.
- **No likes, dislikes, share, views or subscriber counts.** Kitewatch's data has none. Ages read like YouTube's ("4 days ago"), computed from the run clock, with the full time in the account's zone on hover.
- **Search filters** are All, Videos and Channels. YouTube's Shorts, Unwatched, Recently uploaded and Live chips have no Kitewatch counterpart, and there is no Ask YouTube.
- **The watch page's right column is "In this video"** (Chapters and Transcript), rather than related videos: no tool returns related videos, and the plan puts the transcript beside the player.
- **Reasons, devices and content levels.** Each feed item shows its reason, each history row its device and each card its content level, because Kitewatch's rules use them; the review accepted the level label as an intended difference.
- **Notifications** open as a panel under the bell, as on YouTube; See all opens the full Notifications page, which is also in the guide.
- **Top bar.** A ↻ Refresh button reads the account and the page again at once (the proposal's stale state: "Refresh recovers"). The account's name and "Supervising Tali" show as text beside its picture, because one run binds one account and there is no sign-in or account menu.
- **Messages** show only when something happens, as a toast at the bottom left, as on YouTube; there is no status line.
- **History** has Delete a range of whole days in the account's zone, with a preview and a confirmation that gives the count, rather than Clear all. Pause or Resume and the auto-delete period sit beside the list.
- **Supervision** uses Kitewatch's content levels, approved-only mode with the approved channels, a visibility check ("Can Tali watch it?") and Search as Tali.
- **Comments** have no sort, likes or Edit; deleting a comment says how many replies go with it.
- **Feedback** has its own page listing the recorded choices with Delete, so feedback can be undone.
- **One account per run.** The loopback Host binds one run. Joss's account is a second run, and Tali's account is seen only through Ines's Supervision page.
- **Phone layout.** The guide becomes a row under the search box that scrolls sideways, rather than YouTube's bottom tab bar; the player stays pinned under the top bar on a watch page.
- **Confirmations.** Unsubscribe, Remove, Delete a range, Pause, Delete playlist, Delete comment and deleting feedback ask first, with Cancel.

## Results by layer

| Layer | Command | Result at code `dea2d2c` |
| --- | --- | --- |
| GUI (browser acceptance) | `node apps/kitewatch/tests/browser.cjs --chrome --port 8941` | PASS, 262 checks over 227 steps in 33 sequences, installed Google Chrome 159.0.8154.107, Node v22.23.5; the same from a fresh `git archive` |
| GUI (extra states) | `node apps/kitewatch/evidence/extra-states.cjs --chrome` | Not run again: PASS on `41e35c2`, 4 steps |
| GUI (installed Chrome) | `node apps/kitewatch/evidence/chrome-sweep.cjs . <port> <out> --chrome --no-forbidden` | Not run again: on `41e35c2`, PASS, installed Google Chrome 158.0.8127.108: 16 addresses, 784 of 784 pictures loaded, 0 failed requests |
| GUI (load check) | `node apps/kitewatch/evidence/load-check.cjs 8948 --runs 2 --seconds 120 --clients 2 --chrome` | PASS, 2 runs of 120 s, Home idle, 2 MCP clients reading back to back (1,694 reads, none locked in these runs): 88 page answers, none refused; 0 messages on screen, 0 raw Host text, 0 tool discoveries |
| Layout | The commands in the [layout README](layout/README.md) | Desktop 0.75 over 12 pairs, phone 0.86 over 9; complete, pass |
| MCP | `npm run app:verify -- --app apps/kitewatch`; `node apps/kitewatch/examples/mcp-walkthrough.cjs`; `node apps/kitewatch/examples/dataset-demo.cjs` | Run on the package with this evidence; recorded in `docs/validation/kitewatch/` with the package hash (walkthrough 131 checks over 263 calls and dataset demo 72 checks on this code) |
| Business (App only) | `cd apps/kitewatch && npm test` | 64/64, on Node v22.23.5 |

Screenshots do not replace the MCP or business tests; all of them run separately.
