# Quorumble Web App

All eight pages of the approved proposal (§4 "GUI pages and planned sequences") are App-owned `pale.web` pages, built on the structure of the reference web portal with Quorumble's own look:
- Meetings (Upcoming, Previous);
- Meeting detail;
- Schedule and edit;
- Recording detail;
- Previous meeting;
- Recordings (Cloud recordings, Shared with me, Trash);
- Summaries;
- Settings.

## Files and the Host

`contribution/gui.json` declares the `pale.web` extension. The public Web Host `runtime/web/server.cjs` serves it:

| File | Served as | Role |
| --- | --- | --- |
| `index.html` | `/` | The page shell. It loads `/style.css` and `/app.js` and shows "Loading Quorumble…" until the shell is built |
| `src/app.js` | `/app.js` (the `controller`) | The controller: every tool call, the hash router, refresh on focus and the eight pages. It imports the three modules below |
| `src/kit.js` | `/src/kit.js` (through `root: "gui"`) | The Host session and tool calls, DOM builders, dates and times from fixed tables in her zone, zone names written as the notices write them, and page wording for every refusal code |
| `src/shell.js` | `/src/shell.js` | The top bar (with search and the account menu), the left navigation, breadcrumbs, titles, tabs, toolbars, dialogs and toasts |
| `src/icons.js` | `/src/icons.js` | Line icons drawn on a 24-unit grid and the quorum-ring mark, as inline SVG |
| `style.css` | `/style.css` | The stylesheet. Shell dimensions are CSS variables (`--topbar-h: 64px`, `--nav-w: 240px`, `--content-max: 1120px` and others) |
| `icon.svg` | `/favicon.svg` | The quorum ring |
| `src/view.js` | | The read-only reviewer renderer (`renderer_ref`) |

**Same tools as an agent.** The Host forwards only the `quorumble.*` tools the current policy allows, over the Agent MCP connection.
- Every write the pages make is stored with `acted_by: {via: 'tool', request_id}`, with a `web-…` request ID.
- Seed, reset, clock and events stay on the separate Infra MCP connection, and the pages have no route to them.

**Content Security Policy.** The Host's CSP is `script-src 'self'`, `style-src 'self'` and `img-src 'self' blob:`. The pages therefore use:
- no inline style or script;
- no `on*=` attribute;
- no `data:` URL;
- no asset query string.

Pictures and icons are inline SVG built with `createElementNS`. App text (topics, agendas, transcripts, chat, invitations, summaries) is rendered as text, never as HTML.

## Run it

From `apps/quorumble`:

```sh
npm run web                      # the evaluation dataset data/default-seed.json at its clock, 2026-11-30T08:30:00-06:00
npm run web -- --seed minimal    # the smoke fixture fixtures/minimal.json at fixtures/clock.json
npm run web -- --port 8080       # a fixed port
```

`examples/web-demo.cjs` serves a temporary registry copy whose `fixtures.seed` names the dataset. The copy is read from disk because `env.load_seed` is limited to 2 MiB per request. The copy, and every write made in it, is deleted on Ctrl-C.

From the repository root, the Host itself serves the smoke fixture:

```sh
node runtime/web/server.cjs --app quorumble --registry apps/quorumble/registry.json --run web-demo --profile sandbox
```

Open the access link the Host prints. Times show in her zone, Central Time (`America/Chicago`), whatever the browser's zone, and in the meeting's own zone where it differs. The schedule form reads a wall time in the zone chosen in the form. A time that does not exist there, or happens twice, is the App's to decide, not the browser's.

## The shell

- **Top bar.** Full width, 64 px, white, with a bottom border. It holds:
  - the mark and wordmark, which link to Meetings;
  - a search box for meetings and recordings. It is a combobox: the arrow keys move the highlight, Enter opens the highlighted result, and Escape closes the list. "Show all" links open the filtered Meetings or Recordings list;
  - Schedule;
  - her initials, which open the account menu: name, email, organization, time zone and Settings.
- **Left navigation.** 240 px wide, light, under the top bar. It lists the four top-level pages with drawn icons: Meetings, Recordings, Summaries and Settings. Detail pages open from their lists, carry breadcrumbs back, and highlight the section they belong to.
- **Main frame.** Breadcrumbs, the page title, tabs, and a toolbar with filters on the left and the primary action on the right.
- **Messages.**
  - A refusal is shown where the action happened: in the form row, the dialog, the settings row or above the list. It is scrolled below the top bar and focused.
  - A success shows as a toast or a note on the page.

## Pages, routes and controls

Every state lives in the fragment (`#page=…`), next to the access token. The keys come in this order: `item, occurrence, tab, role, from, to, cancelled, q, p, t, back`, and defaults are left out.
- `back=<origin route>` records where a page was opened from, one level deep, when that is not the page's usual origin. Breadcrumbs, Cancel and Save return there, also after a reload or on a direct visit.
- A direct visit, a reload, Back and Forward render the same page and state.
- A detail route without an item (`#page=meeting`, `#page=recording`, `#page=history`) shows the list it belongs to, with the address replaced.
- Navigation uses `pushState`. A transcript search, a jump to a time and the Transcript or Summary tab use `replaceState`.
- A route change closes any open dialog, the account menu and the search list.

The nine route IDs of `contribution/gui.json` are `meetings` (`/`), `meeting`, `schedule`, `recording`, `history`, `recordings`, `shared` (`#page=recordings&tab=shared`, the `shared_with_you` notice link), `summary` and `settings`. The notice deep links (`meeting`, `recording`, `summary`, `shared`) resolve to these routes with the notice's object ID as `item`. On `shared` the item is a share: the page opens that share's own view-only page in place of the list, Recording detail for a recording and the summary page for a summary, and the link is replaced, so Back returns to the page before it. An ID that matches no share leaves the list in place, with the note "Nothing shared with you has the ID …".

| Page | Route and parameters | What it shows | Controls | Tools |
| --- | --- | --- | --- | --- |
| 1. Meetings | `#page=meetings`. Upcoming: `role=host\|alternative_host\|invitee`, `from`, `to`, `cancelled=1`, `q`. Previous: `tab=previous`, `role=hosted\|attended`, `from`, `to` (her dates) | **Upcoming:** day headers ("Today", "Tomorrow", "Thu, Dec 3"); per row her time and the meeting zone's time, the topic, "Meeting ID 842 1937 5520", a role badge and the row actions. **Previous:** actual start, end and length, the meeting ID and zone, hosted or attended, and links to the recording (with its state) and the summary | Date range (Apply), Role, Show cancelled, Schedule a meeting; per row Copy invitation, Edit, Delete (dialog: this occurrence or this and every later one, email the invitees). A range the App refuses (`invalid_time`) or an impossible date in the address (`invalid_date`) is stated under the date fields, with the tabs and filters kept | `account.get`, `meetings.list`, `meetings.get`, `meetings.invitation`, `meetings.cancel`, `history.list`, `recordings.list`, `recordings.get` |
| 2. Meeting detail | `#page=meeting&item=<meeting or occurrence>[&occurrence=…]` | Labelled rows in the reference's order: topic, description, time (two clocks), meeting ID, security (passcode with Show), invite link, host, alternative hosts, invitees, options as sentences. A series lists its occurrences (two clock columns, status, sequence). Then the change trail and the invitee email log | Add to calendar (.ics), per occurrence too; Show passcode; Copy invitation (or the text in a dialog when the clipboard is blocked); Show the invitation text; Edit (host); Delete (host and alternative host, who is refused `not_host`); after a cancel, the STATUS:CANCELLED .ics | `meetings.get`, `meetings.invitation`, `meetings.ics`, `meetings.cancel` |
| 3. Schedule and edit | `#page=schedule[&item=<meeting>[&occurrence=…]]` | Labelled rows: topic, description, when (date, time, time zone), duration, security, options, alternative hosts, invitees, email. It opens with her defaults and the organization's locks ("Locked by Calder Finch") | Save and Cancel. Refusals land in their row: `security_option_required`, `alternative_host_invalid`, `nonexistent_local_time`, `ambiguous_local_time` (with the two offsets to choose from), `invalid_passcode`, `invalid_time`, `meeting_in_past`. A stale form shows `stale_version` with Refresh and overwrites nothing | `account.get`, `meetings.get`, `meetings.create`, `meetings.update` |
| 4. Recording detail | `#page=recording&item=<recording or received share>[&tab=summary][&q=…][&p=…][&t=<s>]` | A picture drawn from the record (the shared screen, speaker tiles, the duration and a tick per cue) beside the Transcript and Summary tabs; files; sharing; the lifecycle line with the storage meter. A failed, trashed or deleted recording shows a state panel instead of the tabs. A received recording shows its owner, permissions and end of access | Transcript search, jump to a time, Find in transcript on each next step that names an object, .vtt and .txt downloads, Share (panel: who, people, passcode, end date, permissions), Copy link, Stop sharing, Exempt from auto-delete, Restore (in the trash) | `account.get`, `recordings.get`, `recordings.transcript.get`, `recordings.transcript.download`, `summaries.get`, `recordings.share.update`, `recordings.auto_delete.set`, `recordings.restore` |
| 5. Previous meeting | `#page=history&item=<instance>` | Times, host, who started it and how it ended, the settings in force, the participants table (initials, name, internal or external, signed in or guest, each join and leave, duration), the chat, and links to the recording and summary. The Chat row gives the number of messages saved, or "No chat saved"; it adds "chat saving was off" only when the settings in force show chat saving off. On a meeting she attended: her own row only | Download chat (refused `not_host` on an attended meeting, in page words) | `history.get`, `history.chat.download` |
| 6. Recordings | `#page=recordings[&tab=shared\|trash][&q=…][&from=…][&to=…][&p=…]`; `#page=recordings&tab=shared&item=<share>` opens that share | **Cloud recordings:** thumbnail, topic and date, length, size, auto-delete date or Exempt, status ("Not saved: shared storage was full"); the storage meter. **Shared with me:** the recordings and summaries shared with her, newest received first, each with its kind (Recording or Summary), owner, received, access end, what viewers may do and status; a row opens that item's view-only page. **Trash:** moved when and by whom, deleted for good when. 25 rows a page | Search, Recorded (or Received) date range, pager; Share, Move to trash (dialog); Restore, Delete forever (dialog). `recovery_expired` and `not_in_trash` are stated above the list, naming the recording | `recordings.list`, `summaries.list`, `recordings.get`, `recordings.trash`, `recordings.restore`, `recordings.purge`, `recordings.share.update`, `account.get` |
| 7. Summaries | `#page=summary[&q=…][&p=…]`; detail `#page=summary&item=<summary, share or instance>[&q=…][&p=…][&t=<s>]` | **List:** hers and the summaries shared with her, newest first, 25 a page. **Detail:** the generated label, quick recap, next steps with owners, topics and the notice, beside the recording's transcript, then an About panel. A meeting without a summary (`summary_not_available`) or an ended share says so in words | Search, pager, Export (`download_not_allowed` on a view-only share), Find in transcript, Open the meeting, Open the recording | `summaries.list`, `summaries.get`, `summaries.download`, `recordings.transcript.get`, `history.get` |
| 8. Settings | `#page=settings[&tab=recording]` | **Meeting:** passcode for new meetings, waiting room, who can join, join before host, save chat. **Recording:** record automatically, audio transcript, meeting summary and its recipients, auto-delete; the storage meter. Locked rows show "Locked by Calder Finch" | A switch or select per row; a change saves at once. A locked row, or a change that would leave no security option, is refused `setting_locked` in page words. "Schedule a meeting" opens the form with the new defaults | `account.get`, `account.settings.update` |

### Controls that write

| Page | Control | Tool |
| --- | --- | --- |
| Meetings and Meeting detail | Delete → confirm | `meetings.cancel` |
| Schedule and edit | Schedule or Save | `meetings.create`, `meetings.update` |
| Recording detail | Share panel Save; Stop sharing | `recordings.share.update` |
| Recording detail | Exempt from auto-delete | `recordings.auto_delete.set` |
| Recording detail and Recordings | Restore | `recordings.restore` |
| Recordings | Move to trash → confirm | `recordings.trash` |
| Recordings | Delete forever → confirm | `recordings.purge` |
| Settings | Every switch and select | `account.settings.update` |

Every other control reads: links, tabs, filters, searches, the pager, jump to a time, Find in transcript, Show passcode, Show all occurrences, the downloads, Copy invitation and Copy link.

Before a write, the page reads the record again, so the write carries the current version. This applies to Delete, Move to trash, Restore, Delete forever and Share.

## Information design: Quorumble's own features

The reference is a workflow comparison, not a look to copy (`docs/submission-evidence.md` §1). Quorumble keeps the reference's tasks and adds its own presentation of facts the tools return:

| Feature | Where | Source |
| --- | --- | --- |
| Two clocks: her time and the meeting zone's time, zones written as the notices write them ("Central Time", "Western European Time") | Upcoming and Previous rows, Meeting detail (time row, occurrence columns, change trail, email log) | `start`, `end`, `time_zone` of `meetings.list` and `meetings.get`; her zone from `account.get` |
| Change trail: sequence, last change (old → new), and the invitee email log with the time, passcode and link each email carried | Meeting detail | `sequence`, `last_change`, `invitee_emails` of `meetings.get` |
| Lifecycle line: recorded → available → eligible → trash → purge, with exact instants, the exemption and the shared-storage meter | Recording detail; storage also on Recordings and Settings | `recording_start`, `processed_at`, `auto_delete` of `recordings.get`; `auto_delete`, `policy`, `storage` of `account.get` |
| Transcript confidence: cues below 0.60 get a dotted underline and a tag; speaker labels as returned | Recording detail, Summaries | `recordings.transcript.get` |
| The persistent "Generated — may be inaccurate; check the transcript" label, and one Find in transcript on each next step that names an object (see Limits). Find shows nothing until clicked; then it searches the step's object phrase and shows the tool's own result | Recording detail (Summary tab), Summaries | `summaries.get`; the search is `recordings.transcript.get` with `query` |
| Sharing card in plain words: who, the link and when it was issued ("Link issued …"), passcode, end date, permissions, views and downloads | Recording detail | `sharing` of `recordings.get`, member names from `account.get` |
| Shared with me as a tab; attended meetings in Previous, with only her own times | Recordings, Meetings, Previous meeting | `received_shares` of `recordings.list` and `summaries.list`; `history.list` and `history.get` |
| A picture per recording, drawn from the record: topic slide, speaker tiles with initials, duration badge, a tick per cue | Recording detail; thumbnails on Recordings | `recordings.get`, transcript speakers and cues |

## Guard: facts only, no GUI-only data

- **Every value comes from an Agent-visible tool result.** The pages derive presentation only: formatting, grouping by day, zone names, the drawn picture, and the object phrase a Find button searches for. They keep nothing between renders, so a reload or a direct visit shows the same page.
- **No verdicts.** The pages never add consequences or judgements that pre-solve an agent's task. They never say:
  - that someone will be refused;
  - that an email carried an old passcode;
  - that a recording will be deleted before a date;
  - that a next step has "no match" in the transcript.
- **Removed derived items.** The "clock change" tag and "Link replaced" were removed in the rework, and so were Find's precomputed match counts. Each was derived by the page; no tool returns it.
- **Refusals** are worded to her in the second person, with the tool's status code kept in `data-code`. No page shows a raw timestamp, an enum name, an IANA zone ID, a hash, a MIME type or an internal ID.
- **The capture checks the guard** (`evidence/capture.cjs`, step 108 and every step before it). The check reads the page's own text for verdict phrases ("no match", "out of date", "will be refused" and others). It leaves out the text a tool returns verbatim, since people in the drafted meetings say "out of date" in the transcripts.

## One state

- The page reads Quorumble again when the window regains focus or becomes visible, if the account's version or clock changed.
- Every render reads `account.get` first, and the Share panel reads `account.get` and `recordings.get` when it opens, so no page shows a cached account.
- The focus re-read is held while a form has unsaved edits, a write is in flight, a refusal is shown, or a dialog is open. In those cases the form keeps the version and request ID it was opened with.
- Saving a stale form shows `stale_version` with Refresh, and overwrites nothing. Core keeps one version for the whole account, so the message says that Quorumble changed (this meeting or another record), not that the open record did.
- When an answer is lost on the way back, the page says so. An unchanged retry reuses the request ID, so Core returns the stored receipt (`duplicate: true`) instead of applying the change twice.

## Intentional differences from the reference

KB numbers are the articles in the proposal's §4 GUI table. "Approved" marks the differences listed in the proposal's §4 "Intentional differences from the reference".

| Page | Reference workflow (KB) | What Quorumble does differently | Why |
| --- | --- | --- | --- |
| All pages | All articles below | **Look:** its own mark (the quorum ring), wordmark and palette (ink navy, ember, sage, amber, brick on warm paper) instead of the reference's bright blue; drawn line icons; the system font with tabular numerals. The layout follows the reference portal's structure: a top bar, a left navigation, then breadcrumbs, title, tabs and toolbar. **Information:** facts only, never verdicts | The owner asked for Quorumble's own character; the reference is compared by workflow and layout, not by branding or pixels. Agents must reason from facts, so the pages add no warnings the reference would not show |
| Meetings: Upcoming, Previous | KB0058985 | Two clocks per row. Previous also lists meetings she attended, with an Attended badge and the host (approved: attended meetings appear in history). Role and Show cancelled filters on Upcoming | Meetings cross five zones whose clocks change on different dates. The proposal's "Upcoming by role" sequence needs the role filter; Show cancelled plays the part of the reference's recently deleted list |
| Meeting detail | KB0065760, KB0063688, KB0064248 | The change trail with the invitee email log (approved: the host sees the log of invitation, update and cancellation emails; the reference shows none). Each occurrence has its own .ics and Delete; a cancellation offers the STATUS:CANCELLED .ics. No Start button | What invitees were told is a record the App keeps, shown without judging whether an email is out of date. Live meetings are out of scope |
| Schedule and edit | KB0068817, KB0063160, KB0059862, KB0063018, KB0067027, KB0060501, KB0063717 | The time is typed in the meeting's own zone, and the App decides whether it exists or happens twice (then the page offers the two offsets). Locked settings are disabled and say "Locked by Calder Finch". An edit sends only the changed fields from the version the form opened with | Time rules are deterministic in the App, not guessed by a browser; a stale form shows a conflict instead of overwriting |
| Recording detail | KB0064927, KB0066790, KB0058972, KB0057720 | A drawn picture instead of a player. The lifecycle line with exact instants (approved: exact instants, not a daily batch). Low-confidence cues marked below 0.60 (an invented rule). The generated label on the summary. A recording shared with her opens here, view only | Quorumble plays no media. Auto-delete is computed to the minute, so the page shows the instants the App uses. Generated text and low-confidence cues are marked so that a reader checks the transcript |
| Previous meeting | KB0060623 | An attended meeting shows her own joins and leaves only (approved). Refused joins and never-started occurrences stay evaluator history and are not shown (approved) | She sees only what an attendee could see; refusals are evidence for graders, not page content |
| Recordings: Cloud recordings, Shared with me, Trash | KB0067567, KB0066493, KB0060380, KB0067670; Shared with me: none | Shared with me as a tab listing the recordings and summaries shared with her (approved: the reference emails a link). Refused and granted accesses stay evaluator history (approved) | Received recordings and summaries are records in her account, with permissions and an end of access that the App enforces |
| Summaries | KB0058013 | The generated label on every summary, and Find in transcript on each next step that names an object, which shows nothing until clicked | A summary may contradict its transcript; checking that is the reader's or the agent's task, not the page's |
| Settings | KB0064676, KB0065911 | Locked settings show "Locked by Calder Finch", and a change to one is refused with `setting_locked` in words. Locked controls stay clickable so that the refusal can be seen; the reference greys them out. No administration beyond the seeded policy | Scope boundary: she is one member, not an administrator |

## Capture

`evidence/capture.cjs` (`npm run capture`) drives these pages in headless Chromium through Playwright 1.56.1 at 1280x900. It writes `evidence/screenshots/*.png` and `evidence/gui-sequences.json`; `evidence/README.md` §4.2 lists every run and step. It covers:
- the proposal's sequences for all eight pages, with their error paths;
- each page's reload and an independent change (an Agent MCP write or an Infra event) shown after focus;
- every route of `contribution/gui.json` by direct visit in a fresh tab, reload, and Back and Forward through a chain of link clicks;
- the GUI chains into Calendar 1.3.0's and Files 1.0.0's own pages;
- the four findings of the independent GUI review that have capture steps (F1-F4, of its 18 findings), and three checks added after the final review: the Chat row of a hosted meeting with no chat saved, a summary shared with her through Shared with me and the `shared` route, and an empty Topic refused below the top bar;
- a console listener that fails the run on any console error, page error, unexpected failed request or CSP violation on a Quorumble page;
- the dead-control sweep (`evidence/sweep.cjs`), last, on its own throwaway instances of the evaluation dataset. It acts on every visible, enabled control of the 17 route states listed in `evidence/README.md` §4.2 from a fresh load, and controls inside popups once per popup, and fails on any no-op.

The committed run passed: 111 screenshots, 433 checks and 56 sequences over all eight pages, 9 routes, and no console error, page error, unexpected failed request or CSP violation on a Quorumble page. The sweep acted on 899 controls in 17 route states with 0 no-ops.

## Limits

- **Fields no tool returns:**
  - `recordings.get` has no participant list, so the speaker tiles come from the transcript's speakers (or the owner when no transcript can be read);
  - no tool serves recording media, so video and audio rows have no download;
  - `meetings.get` has no recurrence rule, so a series is described by its occurrences.
- **Calendar 1.3.0's Import calendar form** takes `.ics` text, not a file, so the downloaded file's text is pasted into it.
- **File types.** Quorumble serves transcripts as `text/plain` for both `.txt` and `.vtt`. A browser types a downloaded `.vtt` file as `text/vtt` when it is uploaded again, which Files 1.0.0 and Mail 1.3.0 refuse; the `.txt` download uploads unchanged.
- **Find in transcript.** The fixed rule takes a step's object phrase from its own words; when it finds none, the step has no Find button. In the evaluation dataset that is 8 of the 322 next steps, for example "Write to the school asking them to name one staff contact for the summer" (step 105), where the rule stops at "to". Find also needs her transcript: when the recording is deleted, in the trash, failed or has no transcript, the summary stands alone and the Recording row says why.
- **The clipboard.** Copy invitation and Copy link need clipboard permission. When the browser blocks it, the text opens selected in a dialog.
- **Reference layout.** The 10 layout pairs are scored against the owner's redacted reference captures: average 0.55, six pairs under the build's 0.6 target (`evidence/layout/README.md`). Row actions, Delete and Edit placement, and page sizes follow the reference portal's known structure and may move with the M3 layout pass.
- **The palette is light only;** `index.html` declares `color-scheme: light`.
