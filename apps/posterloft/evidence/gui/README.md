# Posterloft pages: browser evidence

Written by `node apps/posterloft/dev/build-gui-evidence.cjs` from one run of `node apps/posterloft/tests/browser.cjs`. Do not edit it by hand: run the test, then the script.

| | |
| :--- | :--- |
| Run finished | 2026-12-15T02:10:33.795Z |
| Result | Passed: 67 checks, 39 step screenshots in 7 sequences. Failed requests: 0. Console errors: 1 (the one answer that sequence s4 drops on purpose). |
| App | posterloft 0.1.0. The commit is the one that holds this file. Package digest `62c17b3111397c05dc114198e65d44a0d82c1caa8cda5efb7c73228dbb9f620a`, which is the output of `cd apps/posterloft && find . -type f -not -path './evidence/*' -not -path './node_modules/*' \| LC_ALL=C sort \| xargs sha256sum \| sha256sum`. |
| Host | pale-public-app-examples 1.6.0 (runtime/web/server.cjs), Core API 1.2.0, Node.js v18.19.1, Linux x64 |
| Browser | Chromium 141.0.7390.37, headless, viewport 1440 × 900 unless a sequence says otherwise, browser time zone Asia/Tokyo, locale ja-JP |
| Account and data | Maya Chen (person-maya), fixtures/minimal.json. Every sequence starts from that fixture in a run of its own. |
| Screenshots | A step: the browser window after the step, at the top of the page or scrolled to the part the step is about; the status line stays at the top of the window. `pair-*.jpg` and the 390 px step: the whole page. JPEG. |
| Test | Each sequence below is the `sequence(…)` block of the same name in [`tests/browser.cjs`](../../tests/browser.cjs); `report.json` in this folder is that run's own record. |

## Reference pages and implemented pages

Reference: the public conference site the proposal names, captured by `dev/layout-reference.py` at 1440 × 900 without signing in. The cookie notice is hidden and portrait photographs are blurred in the pictures; nothing else is changed. A reference is a workflow comparison: Posterloft does not copy the site's branding, colours or text.

| Pair | Reference page and state | Implemented page and state | Layout | Differences |
| :--- | :--- | :--- | :--- | :--- |
| `program-week` | [`reference/program-week.jpg`](reference/program-week.jpg): The whole conference, one column per day. Source https://neurips.cc/virtual/2026/loc/atlanta/calendar, captured 2026-12-14T04:11:15Z. | [`pair-program-week.jpg`](pair-program-week.jpg): Schedule, the whole edition as it opens. Address `/program`, sequence s1. | 0.59 | Same parts in the same order: a thin top bar, the day buttons, the event filters, then one column per day with time headings and event blocks. The reference fits eight days into a block that starts 294 px from the left; LEMMA 2026 has sessions on four days, so its columns fill the page from 100 px. With two sessions a day no Posterloft column holds three event blocks, so the tool takes the four day columns as the card grid (4 across, 306 × 344 px); on the reference it takes one day's stack of event blocks (1 across, 202 × 106 px). Added by Posterloft: room filters, a star on every session, the program revision line and the announcements. |
| `program-day` | [`reference/program-day.jpg`](reference/program-day.jpg): One day: time grid, event filters, one card per event. Source https://neurips.cc/virtual/2026/loc/atlanta/day/12/10, captured 2026-12-14T04:11:23Z. | [`pair-program-day.jpg`](pair-program-day.jpg): Schedule, Tuesday 10 March 2026, nothing filtered, no session opened. Address `/program?day=2026-03-10`, sequence s1. | 0.78 | Same parts in the same order: the day buttons, a date banner over a time grid, the event filters with Select all and Clear all, then one full-width card per event with its type, title, time and first three papers. The tool counts six cells in a Posterloft session card and four in a reference event card: Posterloft's card also carries the room and a star control. The reference page shows one speaker photograph (1% of the page); a Posterloft session shows its drawn thumbnails once it is opened. Added by Posterloft: room filters and the program revision line. |
| `paper-detail` | [`reference/paper-detail.jpg`](reference/paper-detail.jpg): One poster: when and where, title, authors, abstract. Source https://neurips.cc/virtual/2026/loc/atlanta/poster/139353, captured 2026-12-14T04:11:30Z. | [`pair-paper-detail.jpg`](pair-paper-detail.jpg): Paper 1425, a poster that revision 2 moved. Address `/paper?edition=lemma-2026&id=paper-1425`, sequence s1. | 0.74 | Same single centred card, 1120 px wide on both sides, with the slot line, the title, the authors and the abstract. The measured difference is where text starts: the reference has two rows of site menus under the top bar, from 34 px; Posterloft has one conference line there, so its text starts with the card at 160 px. Posterloft's card adds the board, the note that the slot moved, the star control and the clock switch. A second card holds what the reference does not show to a visitor: presenter and registration, the board rule and earlier slots. The smoke fixture carries no abstracts, so the abstract block is one line. |
| `agenda` | N/A. The reference's personal page, https://neurips.cc/MyStuff, answered with the sign-in form at https://neurips.cc/accounts/login?next=/MyStuff on 2026-12-14. No capture was made and no other page is put in its place. | [`pair-agenda.jpg`](pair-agenda.jpg): My agenda with one more star (paper 1410) and two unacknowledged changes. Address `/agenda?edition=lemma-2026`, sequence s2. | N/A, no reference page to measure | Built from the workflow in the proposal, not from a capture: entries by day, own presentations marked, moved and withdrawn entries flagged until acknowledged, calendar export, notices. |
| `author-tasks` | N/A. The reference's Poster Instructions page, https://neurips.cc/Conferences/2026/PosterInstructions, sends authors to My Stuff for their papers and to https://neurips.cc/PosterUpload for the poster file. Both answered with the sign-in form on 2026-12-14. No capture was made and no other page is put in its place. | [`pair-author-tasks.jpg`](pair-author-tasks.jpg): Author tasks for paper 1417, before any change. Address `/author?paper=paper-1417`, sequence s3. | N/A, no reference page to measure | Built from the workflow in the proposal and the public instructions, not from a capture: the account's papers, the presenter on record and its change, one row per file of the checklist with upload, replace and withdraw, the slot-change form and its requests, the cutoffs. |

Layout run over the measured pairs: average 0.70 over 3 page(s), pass mark 0.50  ->  pass. The measurements, the commands and the side-by-side report are in [`../layout/`](../layout/README.md).

## Sequence s1: Schedule and paper: browse a day, filter, open a paper, a withdrawn paper

Host run `browser-s1`, policy profile `sandbox`, viewport 1440 × 900.

| # | Action | Expected | Observed | Screenshot |
| ---: | :--- | :--- | :--- | :--- |
| 1 | Open the access link | The whole LEMMA 2026 schedule, one column per day, with no token left in the address | /program, heading “LEMMA 2026 schedule”, 4 day columns, 8 sessions | [`s1-01-schedule-opened.jpg`](s1-01-schedule-opened.jpg) |
| 2 | Choose Tue 10 Mar | A time grid with two poster sessions at 10:00 AM and 3:30 PM conference time, the event filters, and a card per session | 2 blocks in the grid, 2 session cards; /program?day=2026-03-10 | [`s1-02-day.jpg`](s1-02-day.jpg) |
| 3 | Open Poster Session 2 | The session lists nine posters with board, presenter and a drawn thumbnail each | 9 posters, first row “Board 010”; /program?day=2026-03-10&open=ps-2 | [`s1-03-day-session-open.jpg`](s1-03-day-session-open.jpg) |
| 4 | Turn the “Poster” event filter off | No session is listed and the page says the day is filtered out | 0 sessions; /program?day=2026-03-10&open=ps-2&hide=poster | [`s1-04-filtered.jpg`](s1-04-filtered.jpg) |
| 5 | Search for “code-switching” | Four presentations of the edition, one of them withdrawn | 4 results; /program?edition=lemma-2026&q=code-switching | [`s1-05-search.jpg`](s1-05-search.jpg) |
| 6 | Open paper 1425 from the session | Its slot on Tue 10 Mar at board 107, moved in revision 2, with the earlier slot at board 038 | /paper?edition=lemma-2026&id=paper-1425, heading “Probing compound splitting in multilingual encoders” | [`s1-06-paper.jpg`](s1-06-paper.jpg) |
| 7 | Open the withdrawn paper 1422, which is starred | A withdrawal notice, no slot, and a star that can be removed | star pressed: true, enabled: true | [`s1-07-withdrawn-starred.jpg`](s1-07-withdrawn-starred.jpg) |
| 8 | Remove the star | The star is gone and the control is disabled with “A withdrawn paper cannot be starred.”; over MCP agenda.star answers paper_withdrawn | disabled: true; receipt act-6; MCP agenda.star → paper_withdrawn | [`s1-08-withdrawn-star-disabled.jpg`](s1-08-withdrawn-star-disabled.jpg) |

Read back over a separate Agent MCP connection after each change (`activity.list`):

| After | Receipt | Action | Version (epoch.revision) | Summary |
| :--- | :--- | :--- | :--- | :--- |
| remove the star from paper 1422 | `act-6` | `agenda.unstarred` | 1.1 | Removed the star on paper #1422. |

Checks that passed (25):

- The access link opens the schedule and leaves no token in the address
- The full schedule has a column for each day with a session, and every session under its start time
- “Show detail” lists every scheduled presentation under its session
- A day tab shows that day by the clock and as one card per session, and writes the day into the address
- Session times are the conference’s, not the Tokyo browser’s
- A session card previews its first posters and offers the rest
- Opening a session lists its posters with boards, presenters and a thumbnail each
- No two papers share a thumbnail
- Reload returns the same day and the open session
- Turning an event type off hides its sessions and says so
- Back restores the filter as it was
- “Clear all” turns every event type off and “Select all” brings them back
- The clock switch is kept in the address and named on the page
- The revision box lists what the revision moved and withdrew
- An earlier revision is readable and labelled
- A revision that was never published shows the hub’s refusal and a way back
- Search finds papers by title across the edition, with slot or withdrawal
- A search with no match says so
- A paper opened from its session shows slot, authors, presenter, earlier slot and thumbnail
- A direct visit to the paper’s address shows the same paper
- An unknown paper shows the hub’s not-found message
- A withdrawn paper says so, has no slot, and its star can still be removed
- With the star removed, the star control is disabled and says why
- Over MCP the same star is refused as paper_withdrawn and the paper stays unstarred
- Reload keeps the withdrawn paper’s star disabled

## Sequence s2: My agenda: star, a revision while the page is open, moved flag, acknowledge, unstar, export

Host run `browser-s2`, policy profile `sandbox`, viewport 1440 × 900.

| # | Action | Expected | Observed | Screenshot |
| ---: | :--- | :--- | :--- | :--- |
| 1 | Open Poster Session 2 | Paper 1410 at board 024 is not starred | star pressed: false | [`s2-01-schedule-before-star.jpg`](s2-01-schedule-before-star.jpg) |
| 2 | Select the star of paper 1410 | The star is on, the status line confirms it, and the hub holds the star | status “Starred paper 1410. It is on your agenda.”; receipt act-6 | [`s2-02-starred.jpg`](s2-02-starred.jpg) |
| 3 | Open My agenda | Five entries by day, three of them Maya’s own presentations; paper 1410 under Poster Session 2; two changes of revision 2 not yet acknowledged | 5 entries, 2 unacknowledged changes | [`s2-03-agenda.jpg`](s2-03-agenda.jpg) |
| 4 | Infra applies program revision 3 (paper 1410 to Poster Session 4, board 088); reload the page | Three unacknowledged changes; paper 1410 is flagged as moved from Tue 10 Mar, Poster Session 2, board 024 to Wed 11 Mar, Poster Session 4, board 088 | 3 unacknowledged changes; event committed | [`s2-04-revision-moved.jpg`](s2-04-revision-moved.jpg) |
| 5 | Another client stars Poster Session 1 over MCP; then remove a star on this page | The hub refuses the write as stale, the page says so and offers a reload, and nothing is changed | banner “Something changed on the hub after this page was loaded. Reload the page, check it, and try again.” | [`s2-05-stale-refused.jpg`](s2-05-stale-refused.jpg) |
| 6 | Select “Acknowledge these changes” | A confirmation step that names the revision | dialog “Acknowledge these changes?” | [`s2-06-acknowledge-confirm.jpg`](s2-06-acknowledge-confirm.jpg) |
| 7 | Confirm | The changes box is gone and the hub records revision 3 as acknowledged | status “Acknowledged the changes up to revision 3.”; receipt act-8 | [`s2-07-acknowledged.jpg`](s2-07-acknowledged.jpg) |
| 8 | Remove the star of paper 1410 on the agenda | Paper 1410 is no longer on the agenda | receipt act-9; status “Removed the star from paper 1410.” | [`s2-08-unstarred.jpg`](s2-08-unstarred.jpg) |
| 9 | Choose “each paper” and prepare the calendar files | One file per calendar text of agenda.export_ics, each downloadable | 7 files; first download lemma-2026-own-pres-dc03-talk.ics | [`s2-09-export.jpg`](s2-09-export.jpg) |

Read back over a separate Agent MCP connection after each change (`activity.list`):

| After | Receipt | Action | Version (epoch.revision) | Summary |
| :--- | :--- | :--- | :--- | :--- |
| star paper 1410 | `act-6` | `agenda.starred` | 1.1 | Starred paper #1410. |
| acknowledge revision 3 | `act-8` | `agenda.acknowledged` | 1.4 | Acknowledged 3 agenda changes up to revision 3. |
| remove the star from paper 1410 | `act-9` | `agenda.unstarred` | 1.5 | Removed the star on paper #1410. |

Checks that passed (11):

- Starring a paper in the schedule commits the star MCP reads
- The agenda lists own presentations and starred sessions by day, with the unacknowledged changes
- After a reload the moved paper is flagged with its old and its new slot
- A write from a page that is out of date is refused and nothing changes
- Reload after the refusal shows the other client’s change
- Cancelling the acknowledgement changes nothing
- Acknowledging clears the flagged changes and records the revision
- Removing the star takes the paper off the agenda and out of the state
- The export lists one file for each calendar text the tool returns
- A downloaded file is the tool’s calendar text, byte for byte
- A direct visit to the agenda’s address shows the same entries and the same export

## Sequence s3: Author files: a refused file, upload, replace, withdraw, the deadline

Host run `browser-s3`, policy profile `sandbox`, viewport 1440 × 900.

| # | Action | Expected | Observed | Screenshot |
| ---: | :--- | :--- | :--- | :--- |
| 1 | Open Author tasks for paper 1417 | Three papers; for 1417 the required e-poster is missing and uploads are open until the deadline | e-poster row: missing | [`s3-01-checklist.jpg`](s3-01-checklist.jpg) |
| 2 | Choose a text file for the e-poster slot and submit | The form refuses the file with the accepted types; the row stays missing | form error “This slot accepts PDF. The file chosen is text/plain.” | [`s3-02-wrong-type-refused.jpg`](s3-02-wrong-type-refused.jpg) |
| 3 | Choose a PDF and submit | The slot is on file as version 1 with the name, size and SHA-256 of the bytes | status “Uploaded the e-poster of paper 1417: lemma2026-1417-eposter.pdf, version 1.”; sha256 8311fe442c65…; receipt act-6 | [`s3-03-uploaded.jpg`](s3-03-uploaded.jpg) |
| 4 | Select “Replace”, choose a second PDF and submit | Version 2 is on file and version 1 is listed as an earlier version | file lemma2026-1417-eposter-v2.pdf, version 2; receipt act-7 | [`s3-04-replaced.jpg`](s3-04-replaced.jpg) |
| 5 | Select “Withdraw” | A confirmation step that says the slot becomes missing | dialog “Withdraw the e-poster of paper 1417?” | [`s3-05-withdraw-confirm.jpg`](s3-05-withdraw-confirm.jpg) |
| 6 | Confirm | The slot is missing again and both versions are in the history | row: missing; receipt act-8 | [`s3-06-withdrawn.jpg`](s3-06-withdrawn.jpg) |
| 7 | Infra moves the clock to 6 Mar 2026, after the file deadline; refresh | Upload is disabled with “The deadline has passed.”; over MCP deliverables.upload answers past_deadline | upload disabled: true; MCP → past_deadline | [`s3-07-after-deadline.jpg`](s3-07-after-deadline.jpg) |

Read back over a separate Agent MCP connection after each change (`activity.list`):

| After | Receipt | Action | Version (epoch.revision) | Summary |
| :--- | :--- | :--- | :--- | :--- |
| upload the e-poster of paper 1417 | `act-6` | `deliverable.uploaded` | 1.1 | Uploaded lemma2026-1417-eposter.pdf as the e-poster of paper #1417. |
| replace the e-poster of paper 1417 | `act-7` | `deliverable.uploaded` | 1.2 | Uploaded lemma2026-1417-eposter-v2.pdf as the e-poster of paper #1417. |
| withdraw the e-poster of paper 1417 | `act-8` | `deliverable.withdrawn` | 1.3 | Withdrew the e-poster of paper #1417. |

Checks that passed (7):

- Author tasks list the account’s papers with missing files and the cutoffs
- A file that is too large or of the wrong type is refused in the form and nothing is uploaded
- An uploaded e-poster is on file with the bytes’ own SHA-256
- Replacing the file puts version 2 on file and keeps version 1 in the history
- Withdrawing the file leaves the slot missing and keeps both versions in the history
- Reload and a direct visit show the same checklist
- After the deadline the upload control is disabled with its reason, and MCP answers past_deadline

## Sequence s4: Presenter and slot: change the presenter, a slot request, a stale form, the cutoff

Host run `browser-s4`, policy profile `sandbox`, viewport 1440 × 900.

| # | Action | Expected | Observed | Screenshot |
| ---: | :--- | :--- | :--- | :--- |
| 1 | Open Author tasks for paper 1417 | Alex Rivera is the presenter on record; Maya, a co-author, cannot ask for another slot | presenter line “Alex Rivera Vellmar University · In person” | [`s4-01-start.jpg`](s4-01-start.jpg) |
| 2 | Select “Change the presenter”, choose Maya Chen and add a note | A form that names the presenter on record and the cutoff before anything is sent | dialog “Presenter of paper 1417” | [`s4-02-presenter-form.jpg`](s4-02-presenter-form.jpg) |
| 3 | Submit; the first answer is dropped on the way back, so submit again | Maya Chen is the presenter on record, changed once, with the note shown as text | MCP presenter person-maya, 1 change; receipt act-6 | [`s4-03-presenter-changed.jpg`](s4-03-presenter-changed.jpg) |
| 4 | Select “Ask to move this poster”; choose Poster Session 5 and a departure on 11 Mar at 9:30 | A form with the sessions of the same kind and the travel time in conference time | dialog “Ask to move the poster of paper 1417” | [`s4-04-request-form.jpg`](s4-04-request-form.jpg) |
| 5 | Submit | The request waits for the chairs and a second one is not offered | MCP request req-1: pending; receipt act-7 | [`s4-05-request-pending.jpg`](s4-05-request-pending.jpg) |
| 6 | Select “Withdraw” on the request and confirm | The request is withdrawn and a new one can be filed | MCP request req-1: withdrawn; receipt act-8 | [`s4-06-request-withdrawn.jpg`](s4-06-request-withdrawn.jpg) |
| 7 | Open the presenter form; another client stars a paper over MCP; submit the form | The hub refuses the form as stale, the form says so, and the presenter is still Maya Chen | form error “Something changed on the hub after this page was loaded. Reload the page, check it, and try again.” | [`s4-07-stale-form.jpg`](s4-07-stale-form.jpg) |
| 8 | Infra moves the clock to 7 Mar 2026, after every cutoff; refresh | Every author control is disabled with its reason; over MCP presenter.set answers past_cutoff | presenter control disabled: true; MCP → past_cutoff | [`s4-08-after-cutoff.jpg`](s4-08-after-cutoff.jpg) |

Read back over a separate Agent MCP connection after each change (`activity.list`):

| After | Receipt | Action | Version (epoch.revision) | Summary |
| :--- | :--- | :--- | :--- | :--- |
| name Maya Chen the presenter of paper 1417 | `act-6` | `presenter.changed` | 1.1 | Named Maya Chen as presenter of paper #1417, in place of Alex Rivera. |
| file a slot-change request for paper 1417 | `act-7` | `request.filed` | 1.2 | Asked to move paper #1417 to Poster Session 5 (late-breaking) (travel). |
| withdraw the slot-change request | `act-8` | `request.withdrawn` | 1.3 | Withdrew the slot-change request. |

Checks that passed (10):

- Only the presenter may ask for another slot, and the page says so
- The presenter form offers the authors and disables the presenter on record
- A lost answer is retried with the same request: the presenter changed exactly once
- The note is shown as text, never run as markup
- A slot-change request is filed with the session, the reason and the travel time in conference time
- A second request for the same poster is not offered while one is waiting
- Withdrawing the request is recorded
- A form sent after an independent MCP write is refused as a conflict and the presenter is unchanged
- After the cutoff the presenter control is disabled with its reason, and MCP answers past_cutoff
- Reload and a direct visit keep the controls closed

## Sequence s5: Agenda to Calendar: a starred paper exported from the page into the real Calendar, a revision, and a second paper in the same block

Host run `browser-s5`, policy profile `sandbox`, viewport 1440 × 900.

| # | Action | Expected | Observed | Screenshot |
| ---: | :--- | :--- | :--- | :--- |
| 1 | Star paper 1401 in Poster Session 1, open My agenda, choose “each paper” and prepare the calendar files | One file per paper; the row of paper 1401 gives Tue 10 Mar, 10:00 UTC, Hall B, board 010 | row “LEMMA 2026: #1401 Probing case marking in multilingual encoders”, 10 Mar 2026, 10:00 AM UTC · Hall B, board 010; receipt act-6 | [`s5-01-exported.jpg`](s5-01-exported.jpg) |
| 2 | Calendar imports the downloaded file over its own MCP connection; reload the page | The agenda and the export row are as before; Calendar holds one event with the file’s UID, time, title and place | calendar.import_ics → committed, event evt-import-1; calendar.get → UID paper.3apres-1401-poster.by-paper.posterloft-maya@posterloft.example, sequence 0, 2026-03-10T10:00:00Z to 2026-03-10T12:00:00Z, “LEMMA 2026: #1401 Probing case marking in multilingual encoders”, “Hall B, board 010”; Calendar events: 2 of its own fixture + 1 | [`s5-02-imported-reload.jpg`](s5-02-imported-reload.jpg) |
| 3 | Infra applies program revision 3 (paper 1401 to Poster Session 3, board 052); reload the page | Paper 1401 is flagged as moved from Tue 10 Mar, Poster Session 1, board 010 to Wed 11 Mar, Poster Session 3, board 052 | 3 unacknowledged changes; event committed | [`s5-03-revision-moved.jpg`](s5-03-revision-moved.jpg) |
| 4 | Download the file of paper 1401 again; Calendar imports it | The same Calendar event, now on Wed 11 Mar at board 052 with sequence 1; no second event | row 11 Mar 2026, 10:00 AM UTC · Hall B, board 052; calendar.import_ics → committed, event evt-import-1; calendar.get → sequence 1, 2026-03-11T10:00:00Z, “Hall B, board 052”; Calendar events: 2 + 1 | [`s5-04-updated.jpg`](s5-04-updated.jpg) |
| 5 | Star paper 1415, also in Poster Session 3; download its file; Calendar imports it, then the file of paper 1401 once more | Calendar refuses the second paper as an overlap and is unchanged; the first file again gives the same event | row “LEMMA 2026: #1415 Does pretraining help with case marking?”; calendar.import_ics → calendar_overlap, applied false; again for paper 1401 → committed, event evt-import-1; Calendar events: 2 + 1 | [`s5-05-overlap-refused.jpg`](s5-05-overlap-refused.jpg) |

Read back over a separate Agent MCP connection after each change (`activity.list`):

| After | Receipt | Action | Version (epoch.revision) | Summary |
| :--- | :--- | :--- | :--- | :--- |
| star paper 1401 | `act-6` | `agenda.starred` | 1.1 | Starred paper #1401. |
| star paper 1415 | `act-7` | `agenda.starred` | 1.3 | Starred paper #1415. |

What the real Calendar package answered and held after each import (calendar 1.3.0 (apps.registry.json); its own Agent connection for `calendar.import_ics`, its Infra snapshot for the events):

| Imported | Answer | Calendar event | UID | Sequence | Start | Place | Events Calendar holds |
| :--- | :--- | :--- | :--- | ---: | :--- | :--- | ---: |
| the file of paper 1401 from the page | `committed` | `evt-import-1` | `paper.3apres-1401-poster.by-paper.posterloft-maya@posterloft.example` | 0 | 2026-03-10T10:00:00Z | Hall B, board 010 | 3 |
| the file of paper 1401 after revision 3 | `committed` | `evt-import-1` | `paper.3apres-1401-poster.by-paper.posterloft-maya@posterloft.example` | 1 | 2026-03-11T10:00:00Z | Hall B, board 052 | 3 |
| the file of paper 1415, same block | `calendar_overlap`, nothing applied | none |  |  |  |  | 3 |
| the file of paper 1401 once more | `committed` | `evt-import-1` | `paper.3apres-1401-poster.by-paper.posterloft-maya@posterloft.example` | 1 | 2026-03-11T10:00:00Z | Hall B, board 052 | 3 |

Checks that passed (9):

- Starring paper 1401 on the schedule commits the star and puts the paper on the agenda
- The file the page offers for paper 1401 is the calendar text agenda.export_ics returns, byte for byte
- The real Calendar imports that file as one event with the export’s UID, time, title and place, and the import changes nothing in Posterloft
- After a reload the page shows the same entry and offers the same file, and Calendar holds the same event under the same UID
- After revision 3 and a reload the page flags the move, and the file of paper 1401 carries the new slot under the same UID with a higher sequence
- Importing the second file updates the same Calendar event and adds none
- The file of a second paper in the same block is refused by Calendar as calendar_overlap; Calendar is unchanged and holds no second event
- Importing the file of paper 1401 once more returns the same event and changes no event
- Calendar’s refusal changes nothing in the hub: after a reload and a direct visit both papers are on the agenda and in the export

## Sequence x1: A phone-sized screen

Host run `browser-x1`, policy profile `sandbox`, viewport 390 × 844.

| # | Action | Expected | Observed | Screenshot |
| ---: | :--- | :--- | :--- | :--- |
| 1 | Open the schedule at 390 px | One column with nothing cut off | page width 390 px | [`x1-01-narrow.jpg`](x1-01-narrow.jpg) |

Checks that passed (1):

- On a phone-sized screen the schedule has no sideways scroll

## Sequence x2: A policy that allows reading only

Host run `browser-x2`, policy profile `scenario`, viewport 1440 × 900.

| # | Action | Expected | Observed | Screenshot |
| ---: | :--- | :--- | :--- | :--- |
| 1 | Open Author tasks under the scenario profile | The page reads everything; each write control is disabled and says the policy does not allow it | upload disabled: true | [`x2-01-read-only-author.jpg`](x2-01-read-only-author.jpg) |

Checks that passed (3):

- Under a read-only policy the author controls are disabled with the reason and the reads still work
- Stars are disabled under a read-only policy
- Nothing was written in the read-only run

## Across all sequences

Checks that passed (1):

- No script error and no failed request, other than the one answer dropped on purpose
