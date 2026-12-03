# Quorumble

Quorumble is a self-contained PALE App package: version 1.0.0, runtime 1.6.0, Core API 1.2.0, built for environment proposal #298 (`proposals/environment/quorumble.md`, the approved scope). It is a resettable video-meetings account seen by one user, Leona Marsh (`person-leona`, account `acct-leona`, `America/Chicago`). She is a licensed member, not an administrator, of the fictional architecture studio Calder Finch (`calderfinch.example`).
- **What she has:** her meetings and the settings that decide who joins, her meeting history, and cloud recordings with transcripts and generated summaries.
- **Who else acts:** other people, the organization and the recording service act through Infra events.
- **The clock:** sharing, auto-delete, trash and pooled storage follow the virtual clock.
- **Who acted:** every change records who made it (`acted_by`).

All people, organizations, addresses and links are fictional and use `.example`.

## Status of the first version

The first version holds the approved v1 scope:
- all 24 tools and 11 events;
- the documents (invitation, `.ics`, transcript, summary, chat), the time rules and `effectiveState`;
- the host-run publisher and the connected example;
- the evaluation dataset with its coverage report;
- the business tests and reset;
- all 8 pages: Meetings, Meeting detail, Schedule and edit form, Recording detail, Previous meeting, Recordings, Summaries and Settings. The proposal's first version needs the first four; pages 5-8, planned for M3, are delivered with it.

What remains is listed at the end. Results, from the committed evidence:

| Check | Result | Evidence |
| --- | --- | --- |
| Business tests (`npm test`) | 53 of 53 on Node 18.20.8, 22.23.5 and 24.14.1 | `evidence/app-verify.json` (business stage: the Node 18.20.8 run) |
| Public verifier (`app:verify --with examples/apps/mail`) | passed, 56 of 56 checks and both stages, Node 18.20.8; also passed on 22.23.5 | `evidence/app-verify.json` |
| Connected example (real Quorumble, Mail, Calendar, Files, Contacts, Messaging) | 41 of 41 checks, Node 18.20.8 | `evidence/connected-trace.json` |
| Permissions | 10 of 10 checks, Node 18.20.8 | `evidence/permissions-check.json` |
| Default seed through real Core | 31 of 31 checks; 115 of 115 staged events committed, Node 24.14.1 | `evidence/default-seed-run.json` |
| Dataset coverage, 2025-01-01 to 2026-12-31 | passed; 659 distinct dates over the evaluation dataset; 0 activity after the clock; every count inside its range (the proposal's, or a package choice with its reason) | `evidence/coverage.md`, `evidence/coverage.json` |
| Drafted text | 381 entries drafted (52 plans, 175 transcripts, 154 summaries), 4 authored, 0 placeholders (`scripts/text-status.cjs --strict`, `data/manifest.json`); the drafted-text checks passed when the text was drafted on 2026-12-02 (a dated record) | `evidence/text-review.md` |
| GUI sequences (headless Chromium) | all 8 pages: 111 screenshots, 433 checks, 56 sequences, 9 routes; 0 console errors, 0 page errors, 0 unexpected failed requests, 0 CSP violations; dead-control sweep: 899 controls in 17 route states, 0 no-ops; Node 22.23.5 | `evidence/gui-sequences.json`, `evidence/screenshots/` |
| Layout comparison | incomplete: the Quorumble side of all 10 pairs is measured; references pending, no pair scored | `evidence/layout/README.md` |

## Setup and commands

You need Node.js 18 or newer. The App has no npm dependencies, account or remote service. Commands marked "full work tree" need the repository's `runtime/` and the pinned Apps. The capture needs `npm ci` at the repository root, for Playwright 1.56.1, and Chromium (`npx playwright install chromium-headless-shell`).

From `apps/quorumble`:

```sh
npm test                    # business tests: tests/business.test.cjs loads every tests/*.test.cjs
npm run check               # node scripts/build.cjs --check: the contracts drift check (also the first business test)
npm run build               # regenerate tools.json, the schemas, policies and app.json event_types from scripts/contracts.cjs
npm run fixtures            # node scripts/minimal-fixture.cjs: regenerate fixtures/minimal.json (then run the build)
npm run example             # node examples/run.cjs: applies examples/scenario.json (evt-3110) to the fixture
npm run connected           # examples/connected.cjs -> evidence/connected-trace.json (full work tree)
npm run permissions         # examples/permissions-check.cjs -> evidence/permissions-check.json (full work tree)
npm run dataset -- --require-text                   # scripts/generate-dataset.cjs: data/ (fails if a brief lacks drafted text)
npm run dataset:slice -- --clock <instant> [--out FILE]   # scripts/slice-seed.cjs: a seed valid at an earlier clock
npm run dataset:anchors     # scripts/fetch-anchors.cjs: re-fetch the public anchors (network)
npm run coverage            # scripts/coverage-report.cjs -> evidence/coverage.json and coverage.md
npm run default-seed        # examples/default-seed.cjs -> evidence/default-seed-run.json (full work tree)
npm run web                 # examples/web-demo.cjs: the pages on the evaluation dataset (-- --seed minimal: the fixture; -- --port N)
npm run capture             # evidence/capture.cjs -> evidence/screenshots/ and evidence/gui-sequences.json (full work tree, Chromium)
npm run reproduce           # scripts/reproduce.cjs: the independent reproduction checklist (evidence/README.md §7) in one command; writes only to .artifacts/reproduce/
```

`node scripts/text-status.cjs --strict` lists any brief still without drafted text.

From the repository root:

```sh
npm run app:verify -- --app apps/quorumble --with examples/apps/mail --output apps/quorumble/evidence/app-verify.json
node runtime/web/server.cjs --app quorumble --registry apps/quorumble/registry.json --run web-demo --profile sandbox   # the pages on the smoke fixture
```

Node versions used for the committed evidence:
- `npm test`: Node 18.20.8, 22.23.5 and 24.14.1.
- `app:verify`: Node 18.20.8 (the committed report) and 22.23.5.
- `connected` and `permissions`: Node 18.20.8.
- `dataset`, `coverage` and `default-seed`: Node 24.14.1. The data files are the same bytes on Node 18, 22 and 24; the manifest differs only in `generated_with`.
- `capture`, `web` and the layout run: Node 22.23.5.
- CI runs Node 18 and 22.

`service.cjs` uses the public runtime (or `PALE_RUNTIME_ROOT`) and embeds no server. `registry.json` lists only this App, at the clock of `fixtures/clock.json`. Quorumble is not in the repository's `apps.registry.json`.

## Dependencies

None are required: `app.json` `dependencies` is empty and no external service runs. Four pinned Apps are optional run-time connections:
- **Mail 1.3.0:** receives the notices on `channel.email` through Messaging. The Agent can also attach `.ics` or transcript bytes to a draft (`mail.attachment.add`).
- **Calendar 1.3.0:** the Agent imports `.ics` exports (`calendar.import_ics`). Calendar receives nothing from Quorumble.
- **Files 1.0.0:** the Agent stores transcript, summary or chat bytes (`files.put`).
- **Contacts 1.0.0:** the Agent reads invitee addresses (`contacts.list`, `contacts.get`).

## Workflows, tools and events

Tools are `quorumble.<area>.<verb>`: 15 reads and 9 writes, declared in `tools.json` with `read_only`, `scope` (the tool name) and `resource_target`.
- Every record-targeting tool takes its target as `id`, so per-tool `ids` constraints apply.
- Every write takes `request_id` and `expected_version`. Core returns the stored receipt for a repeated `request_id` (`duplicate: true`) and refuses a stale version before the handler runs.
- Reads return `as_of`.
- Downloads return `{filename, mime_type, size, sha256, base64}`, generated at read time (the same records and clock give the same bytes) and under 1 MiB.

| Workflow | Tools | Business errors |
| --- | --- | --- |
| W1 Schedule and manage meetings | reads `account.get`, `meetings.list`, `meetings.get` (with Quorumble's invitee emails when she hosts), `meetings.invitation`, `meetings.ics` (a series needs `occurrence_id`); writes `meetings.create`, `meetings.update` (with `occurrence_id`: one occurrence's time), `meetings.cancel` (`meeting`, `occurrence`, `all_future`; returns the `STATUS:CANCELLED` `.ics`), `account.settings.update`. Meeting writes take `notify_invitees` (default true): a notified save that changes anything records Quorumble's email to each invitee, an invitation to those added, a cancellation to those removed and an update to those who stay (at the current sequence when the change raised none); a save that changes nothing records none | `meeting_in_past`, `not_host`, `security_option_required`, `alternative_host_invalid`, `nonexistent_local_time`, `ambiguous_local_time`, `setting_locked`, `meeting_level_setting`, `invalid_passcode`, `invalid_time_zone`, `invalid_time` |
| W2 Meeting history | reads `history.list`, `history.get`, `history.chat.download` | `not_found`, `chat_not_saved`, `not_host` |
| W3 Cloud recordings, transcripts and summaries | reads `recordings.list` (`mine`, `shared_with_me`, `trash`), `recordings.get` (own recording or received share), `recordings.transcript.get` (500 cues per page, text query), `recordings.transcript.download` (`vtt`, `txt`), `summaries.list`, `summaries.get`, `summaries.download`; writes `recordings.share.update`, `recordings.auto_delete.set`, `recordings.trash`, `recordings.restore`, `recordings.purge` (from trash) | `recording_not_available`, `transcript_not_available`, `summary_not_available`, `in_trash`, `not_in_trash`, `recovery_expired`, `share_expired`, `share_revoked`, `download_not_allowed`, `transcript_hidden`, `passcode_required`, `invalid_audience`, `invalid_expiry`, `not_owner`, `setting_locked` |

Generic codes are `not_found`, `invalid_arguments`, `invalid_event`, `invalid_seed`, `unknown_tool`, `not_implemented` and `duplicate_id` (`src/common.cjs`). `fixtures/policies.json` has `sandbox` (all 24 tools) and `scenario` (22: all but `recordings.purge` and `account.settings.update`). There is no App approval step; Core enforces task policies.

Eleven events (`schemas/events.schema.json`, `app.json` `event_types`) are applied by Infra with `env.apply_event` in non-decreasing `at`. A handler checks its rejection codes before changing anything, so a rejected event changes neither the data nor the clock.

| Event | Effect | Rejected with |
| --- | --- | --- |
| `quorumble.meeting.held` | The previous meeting (instance) of a meeting or occurrence she hosts or attends. Join checks per attendee; refusals and never-started occurrences are evaluator records; settings in force are stored; a recording starts `processing`, or `failed` (`storage_full`) | `not_found`, `meeting_cancelled`, `already_held`, `invalid_segments`, `user_not_attending` |
| `quorumble.recording.processed` | `available` (files, sizes, durations; storage and the auto-delete date apply; notice) or `failed` (`processing_error`) | `invalid_state` |
| `quorumble.transcript.ready` | Cues on an available recording made with transcription on | `transcript_not_enabled`, `invalid_state`, `invalid_cues` |
| `quorumble.summary.ready` | Summary of a hosted meeting held with summaries on; `participants` recipients add one summary-email record per signed-in participant other than her (she gets the notice; invented reading 12 below); notice | `summary_not_enabled`, `not_found`, `already_exists` |
| `quorumble.share.received` | A view-only recording or summary someone shared with her; notice | `duplicate_share` |
| `quorumble.share.revoked` | The received item reads `share_revoked` | `not_found` |
| `quorumble.share.access_attempt` | Someone opens or downloads her shared recording; a grant raises her counts; every attempt is an evaluator record | only `not_found` |
| `quorumble.invitation.received` | A meeting another person hosts, as invitee or alternative host; notice | `duplicate_meeting` |
| `quorumble.meeting.changed_by_host` | The host updates or cancels an invited meeting or occurrence; the sequence rises; notice | `not_found`, `not_invited` |
| `quorumble.org.updated` | Policy, quota or others' usage; a shortened auto-delete limit makes older recordings eligible at `at` | schema only |
| `quorumble.user.acted` | Her own use of one of the 9 writes, with its rules and effects and actor `user`; no receipt | the operation's codes |

Refusal reasons in evaluator records are not errors:
- **Joins:** `org_only`, `sign_in_required`, `outdated_passcode`, `no_invitation`, `wrong_passcode`, `not_admitted`, `host_absent`.
- **Accesses:** `not_available`, `not_shared`, `not_in_people`, `link_reset`, `link_expired`, `wrong_passcode`, `download_disabled`, `transcript_hidden`.

`examples/schedule.json` holds 14 events of all 11 types, replayable on the fixture in `at` order (`tests/business.test.cjs`). `examples/scenario.json` holds the verifier's event, evt-3110.

## State, reset and time

- **State.** App state is the organization: members, licences, domain, quota, others' usage, policy and locks. Account state is her profile and defaults, every W1-W3 record and the App history. Run state (receipts, audit, event log) belongs to Core.
- **Seeds.** `app.json` `fixtures.seed` is the smoke fixture `fixtures/minimal.json`: 86,210 bytes, 46 records, clock 2026-11-18T09:00:00-08:00 (`fixtures/clock.json`). It has no activity or history after its clock; bookings may be later. The evaluation dataset is in `data/` (below).
- **Validation.** `validateSeed` runs on every state and checks only invariants that later changes keep:
  - unique IDs, the binding's person and account;
  - no activity or history after the clock;
  - participants allowed by the stored settings;
  - ordered, in-range cues on finished recordings, with WebVTT under 1 MiB;
  - one summary per held instance;
  - occurrences inside their meeting;
  - alternative hosts who are licensed members;
  - no content on deleted recordings;
  - invitee emails that reference a meeting.
- **Reset.** `env.reset` (`reset_scope: app_instance`) restores this instance's seed, clock and baseline byte-identically. Mail, Calendar and Files records stay.
- **No App clock.** Nothing fires on `env.advance_time`. Past meetings, auto-delete, trash, purge and expiries are pure functions of the records and the virtual clock (`src/time-rules.cjs`).
  - Reads compute them without writing. Each write or event first stores the transitions that are due, with `acted_by {via: 'rule'}`.
  - Auto-delete makes an available recording eligible N × 24 h after its start. N is the organization's 120 days, locked in the dataset. The recording moves to trash 24 h later unless it is exempt, stays in trash 30 days and is then purged.
  - Storage status is derived: nearly full at 90% of the pooled quota, full at 100%.
- **IDs and documents.** Meeting numbers, passcodes and tokens are SHA-256 of the account, the record ID and the `request_id` (or `event_id`). Occurrence IDs are `<meeting_id>.<original UTC start>` and never change when an occurrence moves. The `.ics` export is one VEVENT in UTC, with UID `<meeting or occurrence ID>@quorumble.example` and its own SEQUENCE.
- **Who acted.** Every created or changed record appends `{at, action, acted_by, detail}` to its `history`. History appears in `env.snapshot`, never in tool results. `acted_by` is one of:
  - `{via: 'tool', request_id}`, for an Agent call or a page;
  - `{via: 'event', event_id, actor}`, where the actor is `user`, `org_admin`, `service`, another person's `person_id` or `unknown_person`;
  - `{via: 'rule', rule}`, for a stored time-rule transition.
- **Evaluator records** carry their `event_id` or `request_id`. They are snapshot-only, never in tool views: `refused_joins`, `never_started`, `access_attempts`, `summary_emails`, every `history` entry and `summaries[].evaluator` (discrepancy labels).

### Guidance for graders

- **Snapshot first:** take `env.snapshot` before `env.reset` or `env.load_seed`, which clear audit and receipts.
- **Effective state:** `effectiveState(data, virtual_now)` from `src/time-rules.cjs` is `settle` on a copy (trash and purge transitions not yet stored), plus what the read views derive without storing, under the views' own field names:
  - each occurrence's `status` and each single meeting's `status` as `meetings.list` rows give them: `held` or `ended` once the end has passed, unless cancelled;
  - each single meeting's `time_status` (`upcoming`, `held` or `ended`; null for a series), as `meetings.get` gives it. `meetings.get` keeps a single meeting's stored `status` and shows the past state in `time_status`;
  - each received share's `availability` and her links' `sharing.link_expired`.

  Apply it to the snapshot, `effectiveState(snapshot.data, snapshot.virtual_now)`, to get the state the read views show at that clock. The result is for comparison only, not a seed: `held` and `ended` are not stored statuses. `examples/default-seed.cjs` phase (b) and `tests/time-rules.test.cjs` check it against `recordings.get`, `recordings.list`, `meetings.get`, `meetings.list` and the received-share lists.
- **Count once per ID:** records, history entries and receipts carry stable IDs. A replayed `request_id` adds no history.
- **Refusals:** take them from Core's deny rows or the agent trace (tool refusals), and from `refused_joins`, `never_started` and `access_attempts` (event outcomes).
- **The publisher is not the Agent:** exclude audit rows of client `quorumble-publisher`. They are notice reads, not Agent actions.
- **Her own presence:** attending, starting as host and her words in chat and transcripts arrive only in `quorumble.meeting.held` with actor `user`. No tool does these, so an agent cannot claim her presence through a tool.

## Notices and the connected example

Quorumble stores no notices. `src/publisher.cjs` is host-run: right after a notice-producing event commits (before the next event, clock change or actor turn), the caller runs `publish({agent, router, event, committedVersion, account, person, tag})`.
- `agent` is its own Agent-role connection (client `quorumble-publisher`), and `router` is a trusted Messaging connection.
- The publisher reads the record through the public read tools, plus `quorumble.account.get` for her time zone.
- It builds one CloudEvents 1.0 message in the shape of the proposal's §3 example and calls `router.publish` once.

| Event | Notice | Reads | Route | Notice ID |
| --- | --- | --- | --- | --- |
| `recording.processed` (`available`) | `recording_available` | `recordings.get` | `recording` | `quorumble-notice-recording-<recording_id>` |
| `summary.ready` | `summary_ready` | `summaries.get` | `summary` | `quorumble-notice-summary-<summary_id>` |
| `share.received` | `shared_with_you` | `recordings.get` or `summaries.get` on the share | `shared` | `quorumble-notice-shared-<share_id>` |
| `invitation.received`, `meeting.changed_by_host` | `meeting_update` | `meetings.get` | `meeting` | `quorumble-notice-meeting-<meeting or occurrence id>-s<sequence>` |

A refused read publishes nothing and reports `source_read`. A read whose version differs from the committed one also publishes nothing and reports `version_changed`. A router rejection is reported, an unknown acknowledgement halts the run, and nothing is retried. The App is never written to and never hears back. Until Infra runs publishers (issue #135), scenario scripts call the publisher, as `examples/connected.cjs` does.

`npm run connected` writes `evidence/connected-trace.json`. It runs real MCP processes for Quorumble (minimal fixture), Mail 1.3.0, Calendar 1.3.0, Files 1.0.0 and Contacts 1.0.0, and Messaging from `examples/router.json`: publisher `quorumble`, account `acct-leona`, grant to `mail-leona` on `channel.email`. One forward-only timeline covers four parts:
1. **Notices.** evt-3101, evt-3104 and evt-3102 run, with the publisher after the last two; then evt-3108, evt-3105 and evt-3109.
   - Five notices of all four kinds reach Mail's inbox, each with its Messaging receipt and Mail record ID.
   - Publishing never changes Quorumble's snapshot data or version, and its reads are audited under client `quorumble-publisher`.
   - The evt-3104 message equals the proposal's example.
2. **Calendar.** Kofi's address comes from Contacts, `meetings.create` invites him, `meetings.ics` is imported into Calendar, then `meetings.update` moves the meeting. The newer export updates the same Calendar event; the older one is `stale_event`.
3. **Files and Mail.** `recordings.transcript.download` (txt), then `files.put`, `files.read` and `mail.attachment.add` on a draft: one SHA-256 in three Apps.
4. **Refusals and duplicates.** Without the grant: `recipient_not_authorized`, with both Apps' snapshot data unchanged. The same `request_id`: `duplicate: true`. A new `request_id`: deduplicated on `(source, id)`.

The trace reports each notice's local commit (Quorumble version), delivery (Messaging receipt and Mail record) and business confirmation (none) separately.

`npm run permissions` writes `evidence/permissions-check.json` from 10 checks through real Core:
- under `scenario`, `quorumble.recordings.purge` and `quorumble.account.settings.update` are unlisted and refused with `permission_denied`;
- the Agent lists no `env.*` tool, and each of the 7 is refused;
- `meetings.update` on an invited or alternative-host meeting is `not_host`;
- `recordings.share.update` and `recordings.trash` on a received share are `not_owner`;
- a publisher whose policy lacks `quorumble.summaries.get` reports `source_read` and never reaches its router.

## Web pages (all 8)

The App's own pages (`gui/`, `pale.web` in `contribution/gui.json`) run on the public Web Host (`runtime/web/server.cjs`) over the Agent MCP connection. They call only the `quorumble.*` tools the policy allows, so every write they make is an Agent write with `acted_by` and a `web-…` request ID.

**Behaviour:**
- **Routes.** Every page and state has its own route (`#page=…`). A direct visit, a reload, Back and Forward give the same page and state.
- **Forms.** A form keeps the version it was opened with; a stale form shows `stale_version` and overwrites nothing. An unchanged retry reuses its request ID.
- **One state.** Every page reads `account.get` when it renders and reads again when the window regains focus, unless a form, a dialog or a refusal is open.
- **Refusals** are worded to her where the action happened, with the tool's code kept in `data-code`.
- **Text.** App text is rendered as text.

**Look:** Quorumble has its own look on the reference portal's structure:
- the quorum-ring mark and wordmark in a full-width top bar with search, Schedule and her initials;
- a left navigation of the four top-level pages with drawn icons;
- ember for actions and the selected state, and sage, amber and brick for states;
- warm paper behind white panels;
- every time in her zone, and also in the meeting's zone where they differ.

| Page | Route | What it does |
| --- | --- | --- |
| Meetings (Upcoming, Previous) | `#page=meetings` | Day headers and two clocks; Upcoming by role with Copy invitation, Edit and Delete per row; Previous by date, hosted or attended, with links to the recording and the summary |
| Meeting detail | `#page=meeting&item=…` | Labelled rows in the reference's order; Add to calendar (.ics) per meeting or occurrence; Copy invitation; Delete a meeting, an occurrence or every later one; the change trail with the invitee email log |
| Schedule and edit form | `#page=schedule[&item=…]` | Create, edit, move one occurrence; the W1 refusals in their rows, with the two offsets offered for an ambiguous time |
| Recording detail | `#page=recording&item=…` | A picture drawn from the record beside the Transcript and Summary tabs (low-confidence marks, search, jump to a time, Find in transcript); files; the sharing card and Share panel; the lifecycle line with exact instants and the storage meter; exemption |
| Previous meeting | `#page=history&item=…` | Times, host, who started and ended it, participants with every join and leave, the chat (or "No chat saved", with "chat saving was off" only when the settings in force say so), Download chat; on a meeting she attended, her own times only |
| Recordings (Cloud recordings, Shared with me, Trash) | `#page=recordings[&tab=shared\|trash]` | Drawn thumbnails, auto-delete dates, status and the storage meter; Share, Move to trash, Restore, Delete forever; Shared with me lists the recordings and summaries shared with her, each with its kind, owner, access end and permissions, and the `shared_with_you` notice link opens the shared item itself |
| Summaries | `#page=summary[&item=…]` | Her summaries and the ones shared with her; a summary beside its transcript, with Export |
| Settings | `#page=settings[&tab=recording]` | Meeting and recording defaults as switches and selects; locked rows say "Locked by Calder Finch"; the next meeting starts from the defaults |

`npm run web` serves the evaluation dataset at its clock; `--seed minimal` serves the smoke fixture. `gui/README.md` lists the routes, controls, the information design, the guard against verdicts and GUI-only data, and the intentional differences from the reference.

## Evaluation dataset

`npm run dataset` (`scripts/generate-dataset.cjs`) builds Leona's account for 2025-01-01 to 2026-12-31 in America/Chicago, with fixed seeds. Its inputs:
- the hand-written storyline `data/storyline/storyline.json`;
- `data/people.json`;
- the anchors in `data/anchors`: IANA 2026f transitions, OPM 2025-2026 federal holidays and AMI Meeting Corpus aggregate statistics.

Every step runs through the App's own handlers in time order. The same inputs give the same data bytes on Node 18, 22 and 24. It writes:
- `data/default-seed.json`: 3,911,998 bytes compact, 1,876 records, clock 2026-11-30T08:30:00-06:00 (SHA-256 `0f2876db…3b81c7`). That is under the 4,000,000-byte gate, with 88,002 bytes of headroom.
- `data/staged-schedule.json`: 115 events in `at` order, 110 in December and 5 on November 30 after the 08:30 clock (from 10:16): `meeting.held` 38, `summary.ready` 31, `recording.processed` 23, `transcript.ready` 22, `meeting.changed_by_host` 1. It includes the 2026-12-03 client review `mtg-halvorsen-review`.
- `data/timeline.json`: 2,282 steps; text is referenced by brief ID.
- `data/partitions.json`: 83 mixed records (holiday cancellations, the Lisbon shift).
- `data/briefs/<group>.json`: 385 per-item drafting briefs (52 plan, 175 transcript and 158 summary briefs); `data/briefs/shared.json` holds the instructions and text format they share.
- `data/manifest.json`: hashes, sizes, counts against the proposal's ranges, and the data checks.

`data/` holds 5,841,566 bytes besides the default seed and `data/manifest.json` (15,521 bytes), against a 6,000,000-byte budget (158,434 bytes of headroom).

Bookings may follow the clock; activity never does, and December holds bookings only. All 7 data checks pass:
- ICU agrees with IANA 2026f for the five zones;
- 14 holiday occurrences are cancelled;
- the Lisbon call shifts on 5 Sundays;
- 20 discrepancy labels sit on cues below 0.60: 16 in the default seed and 4 among the staged schedule's labels. Of the 16, 14 cite a cue of a transcript kept in the seed, which `recordings.transcript.get` reads at the clock; 2 cite a cue of a recording deleted by the clock, so that cue is in source data (`data/text`) only, not in `env.snapshot`. Labels go to one in 3 eligible summaries of meetings held from 2026-08-08 to the clock (their transcripts are still kept at the clock), one in 24 before that, and one in 8 staged;
- transcript speakers are known;
- brief decisions appear in their transcripts;
- summary owners are participants.

`node scripts/slice-seed.cjs --clock <instant> [--out FILE]` cuts earlier seeds through the same rules. The `env.load_seed` line includes the bundle with `contribution/dataset.json`:

| Slice | Bytes | `env.load_seed` line | Route |
| --- | ---: | ---: | --- |
| 2026-01-15 | 1,987,278 | 2,032,802 | fits the 2 MiB line |
| 2026-04-14 | 2,223,946 | 2,269,471 | over 2 MiB: registry copy or `--assembly` |
| 2026-09-01 | 2,715,441 | 2,760,966 | over 2 MiB: registry copy or `--assembly` |

The default seed's `env.load_seed` line is 3,957,522 bytes (`data/manifest.json`; `examples/default-seed.cjs` measures 3,957,524, because its request ID is three characters longer and it counts no trailing newline), over the transport's 2,097,152-byte limit (`runtime/core/mcp.cjs`). It therefore loads when the MCP server creates the instance, from a registry copy whose `app.json` `fixtures.seed` names it (`examples/lib.cjs` `registryCopy`). `examples/default-seed.cjs` and `examples/web-demo.cjs` both use this route; the server's `--assembly` option is the equivalent.
- **Timing:** through real Core, reads take a median 337.8 ms and staged events 370.4 ms (max 403.5 ms), because every call reads, validates and rewrites the whole state.
- **Replay:** the 115 staged events then commit in order (`evidence/default-seed-run.json`).

`npm run coverage` writes `evidence/coverage.json` and `.md`. Bookings are counted by start, apart from activity by its date fields and the staged schedule by event type, per month and source in America/Chicago. The report also gives distinct dates, gaps, real, mixed and synthetic counts, and every count next to its range: the proposal's, or a package choice with its reason. It fails on any activity after a clock.
- **Global:** 659 distinct dates over the evaluation dataset (the default seed with its staged schedule, the slices, the timeline and the transcripts kept in source data), 2025-01-02 to 2026-12-28. Reported apart: the smoke fixture (37 dates) and the anchors' dated facts (30 dates, 2025-01-01 to 2026-12-25; the OPM holidays add 2025-01-01 and 2026-12-25).
- **Default seed:** 5,585 dated entries (scheduled 585, activity 4,885, staged 115) on 584 distinct dates. A type's distinct dates count every dated field its entries carry (also `actual_end`, `leave`, `processed_at` and `revoked_at`); its months use the authoritative date only.
- **Counts:** 429 previous meetings, 1,925 segments, 911 chat lines, 156 recordings (46 available), 116 summaries (16 with a discrepancy label: 14 readable at the clock, 2 in source data only), 38 received shares, 744 invitee emails and 2,579 history entries. Three ranges are package choices, not the proposal's, each with its reason in the table: partners' series as alternative host (1-2), deleted recordings (0-190) and received shares with cues (0-10). The full table is in `evidence/coverage.md`.

### Drafted text

The text in `data/text/<group>.json` was drafted on 2026-12-02 from the 385 briefs in `data/briefs` (what they share is in `data/briefs/shared.json`). The drafting tool is not part of this package; the provenance below gives the model, the date, the prompts and parameters, and the input and output hashes. The generator runs between the two stages:
- **Plans:** 52 briefs, each a batch of one project's meetings in date order. Per meeting they give the agenda versions, the decisions (never one the project already took; the model saw those), the summary's topic titles and the chat of a held meeting that has no transcript. The generator plans with them, so the transcript and summary briefs carry these decisions and topics.
- **Transcripts and summaries:** 175 transcripts and 154 summaries; the 4 storyline summaries are authored.
- **Model:** `deepseek-v4.1-flash`, thinking off; the parameters are in `data/prompts/drafting/prompts.json`.
- **How it was written:**
  - The model wrote speaker turns in parts of about 700 words, after an outline; each part saw the transcript so far and wrote the chat lines typed during it, each after the turn it follows and while its poster is in the meeting.
  - Where a brief plans a discrepancy, the planned speaker ("Unknown speaker" about a third of the time) disputes the contested decision right after another speaker proposes it, with a reason from the meeting; nobody settles it later.
  - Before the close, each next-step owner takes on an action; the summary, drafted after its transcript, takes its next steps from those actions.
  - Speaker labels, fixed lines, next-step owners and topic titles come from the briefs and are kept verbatim; the text uses ASCII punctuation, and cues end at sentence boundaries.
- **Checks before writing** (a dated record of 2026-12-02 in `evidence/text-review.md`; the generator's own checks rerun with `npm run dataset -- --require-text` and `node scripts/text-status.cjs --strict`). Every entry passed the generator's own checks (`checkTurns`, `checkSummary`, `checkPlan`, cue timing), plus:
  - known names only, and no markup;
  - no sentence of 8+ words repeated in the bank (0 of 26,845);
  - no decision repeats one the project already took (70% of the content words, both ways);
  - the disputing turn comes at most 10 cues after another speaker's turn that proposes the decision with its verb (an agenda line that only names the topic, or a turn that says it is not proposed, does not count); its speaker pushes back once, says plainly that it is not agreed, and nobody settles it later; no two share a 5-word sequence, at most 2 start with "Hold on" or "Hang on", and no 3-word opening is shared by more than 3;
  - next steps are covered by the transcript;
  - chat lines are short (none over 80 characters), not repeated in more than 6 entries, in order, and inside the poster's time in the meeting; a late poster's first line is typed before they join and says so, and no late phrase is used more than twice.
- **Rounds:** three on 2026-12-02, the first drafting and then review rounds A and B; 211 of the 381 entries got a revision or redraft naming the failure.
- **Records:**
  - `data/prompts/drafting/prompts.json`: prompts, parameters, rules and the prompt changes between runs; its `sha256_algorithm` field states how its `sha256` is computed;
  - `data/prompts/drafting/log.json`: per brief, the model, the date, the input and output SHA-256 of each drafting step and the stored entry's SHA-256; per run, its date and the briefs it drafted and accepted. `carried` lists the earlier brief hashes of text kept when its brief changed only in its instructions hash, its chat positions and presence, or (for a plan) a chat poster, whose meeting chat was then written again; that text was validated again with every check.
  - Each entry in `data/text` records `brief_sha256_16`, the first 16 hex digits of the SHA-256 of its brief.
- **Words:** 329,759 transcript words over the 145 seed and source transcripts (seed 115,586 over 48; source 214,173 over 97), inside the committed 250,000-350,000. Staged transcripts add 50,669 words (22) and received ones 46,786 (8).
- **Size per 45 minutes** (measured when the text was drafted; a dated record in `evidence/text-review.md`): her recordings' transcripts run 40.9-44.6 KB as WebVTT (median 41.2) and 30.5-33.0 KB as the `.txt` download; the 8 received ones 41.1-41.6 KB as WebVTT. The proposal's 40-110 KB per 45 minutes applies to the WebVTT; the `.txt` download is its plain rendering.
- **Review:** `evidence/text-review.md` is the automated review, a dated record of 2026-12-02; a rerunnable drafted-text check remains (What remains). The human read-through is M3.

### Loading the dataset in a Task

- **Default seed:** start from a registry copy, as `examples/default-seed.cjs` does. `registryCopy(prefix, 'default')` in `examples/lib.cjs` returns a temporary registry whose package loads `data/default-seed.json` at its clock, with `expected_counts.records` set to its record count. Then apply `data/staged-schedule.json` with `env.apply_event`.
- **Slices:** a slice that fits under 2 MiB loads through `env.load_seed`; of the three above, only the 2026-01-15 slice does. The call needs a bundle (`contribution/dataset.json` with `expected_counts.records` set to `records(data).length` from `src/model.cjs`, and the asset catalog). The 2026-04-14 and 2026-09-01 slices are over the line and load like the default seed, from a registry copy or through the server's `--assembly` (`data/manifest.json` records each slice's route).

## Data and provenance

`contribution/dataset.json` lists 29 sources with their terms and their collection or generation dates:
- the hand-written fixture and the invented rules: the package's own files, with no external hash;
- the evaluation dataset: its files' sizes and SHA-256 are in `data/manifest.json`, and the drafting files' SHA-256 in the source itself;
- IANA tz 2026f, OPM federal holidays and AMI Meeting Corpus aggregate statistics: each fetched file with its size, SHA-256 and retrieval date (also in `data/anchors/*.json`);
- 23 reference support articles, used for rule values as facts only: each with the capture time and the SHA-256 of the owner's two captures of the article (PNG files kept outside the repository; the hashes identify those files, not the page's HTML).

No public source holds one person's meeting records, so account records are synthetic, anchored by real public facts. A record with a sourced field is `mixed` (the source ID on that field), and none is presented as observed.
- **Real:** the anchor facts, reported as source data (IANA transitions, OPM holiday dates, AMI statistics), and the support articles' rule values, which set the seeded policy and the App's rules rather than any record field (`data/partitions.json` states the same rule).
- **Mixed:** the 83 records in `data/partitions.json`, such as occurrences cancelled on federal holidays and the Sunday Lisbon family call's times across the US and EU daylight-saving changes. In the default seed's dated entries: real 0, mixed 102, synthetic 5,483.
- **Synthetic:** everything else, including the LLM-drafted text.

Licences:
- **Code:** MIT (`LICENSE`).
- **Synthetic data:** CC0 1.0. The owner dedicates the drafted text, with the rest of the synthetic data, under CC0 1.0. This is recorded as `output_terms` in `contribution/dataset.json`.
- **Public facts** keep their source records.
- **AMI statistics:** "statistics from the AMI Meeting Corpus, https://groups.inf.ed.ac.uk/ami/corpus/, released under the Creative Commons Attribution 4.0 International licence (CC BY 4.0, https://creativecommons.org/licenses/by/4.0/)". No AMI text, audio or names are used.

No third-party text, assets, logos or trademarks are in the package.

Workflow reference (proposal §1): the Zoom web portal (https://zoom.us/) and Zoom Support articles (the KB numbers in the proposal's §4 GUI table); no code, assets, logos, screenshots or data of it are in this package, and everywhere else it is called "the reference".

## Invented rules (for the reviewer to confirm)

These are the business rules where the reference and the approved proposal are silent, and one reading of the proposal's wording (12). They are recorded in `contribution/dataset.json` (source `design-rules`, status pending design review):

1. **Join-check order** in `quorumble.meeting.held`, per attendee:
   - who can join (`org_only`, `sign_in_required`);
   - then the passcode: omitted means the current link; `from_last_invitation` uses Quorumble's latest invitee email to that address (`no_invitation`, `outdated_passcode`); a literal value must equal the current one (`wrong_passcode`);
   - then the waiting room (`not_admitted`).
2. **Start and record rules** of `quorumble.meeting.held`:
   - stored settings decide, with no lock overlay;
   - a named host or current alternative host starts the meeting;
   - otherwise, with join before host on and the waiting room off, the first admitted attendee starts it;
   - otherwise it never started (`host_absent`);
   - an attendee without an email is a guest.
3. **Low confidence:** cues below 0.60 are marked low confidence.
4. **Restore grace:**
   - a restore from trash (auto-delete or her own) and the end of an exemption set the recording's floor to now;
   - shortening her own N sets her floor to now;
   - `org.updated` shortening N sets the policy floor to its `at`;
   - eligibility is the latest of start + N days, the floors and the time the recording became available.
5. **Actor list:** `user`, `org_admin`, `service`, another person's `person_id`, or `unknown_person` when neither the payload nor the directory resolves one. Actors never carry emails.
6. **The rule actor:** stored time-rule transitions carry `acted_by {via: 'rule', rule: 'auto_delete' | 'trash_retention'}`, dated when they became due.
7. **Edit rights:** she edits and cancels only meetings she hosts; others give `not_host`. An alternative host can start a meeting but not edit it.
8. **Lock and level rules:**
   - `setting_locked` covers a locked setting changed, `auto_delete_days` while locked, account defaults that would leave every security option off, and an exemption while exemptions are not allowed;
   - `meeting_level_setting` covers a setting sent at the wrong level, or a meeting-wide option sent with `occurrence_id`.
9. **Notice IDs:** `quorumble-notice-<object_type>-<object_id>`, and `quorumble-notice-meeting-<meeting or occurrence ID>-s<sequence>` for meeting updates.
10. **"An instant"** in W1 means an absolute start with an offset. Live meetings are out of scope.
11. **Seed loading:** the default seed loads from a registry copy (or `--assembly`), because its `env.load_seed` line is over 2 MiB; slices under 2 MiB use `env.load_seed`.
12. **Summary emails** (a reading of the proposal's "recipients `participants` add one email per signed-in participant"): `quorumble.summary.ready` records one `summary_emails` row per signed-in participant other than her. She, the host, gets the `summary_ready` notice in Mail instead, a separate delivery record. A grader counting the proposal's way adds one row whenever she attended signed in.

## Intentional differences from the reference

The reference is a workflow comparison, not a look to copy. These differences are kept on purpose. The proposal approved the first five (§4 Scope boundary).
- Shared with me lists the recordings and summaries shared with her; the reference emails a link.
- Attended meetings appear in history.
- Refused joins, refused and granted accesses and never-started occurrences are evaluator history, not shown to her.
- The host sees the log of invitation, update and cancellation emails sent to invitees; the reference shows none.
- Auto-delete uses exact instants, not a daily batch.
- Quorumble keeps its own look and information design, by the owner's direction, on the reference portal's structure (a top bar, a left navigation, then breadcrumbs, title, tabs and a toolbar):
  - its own mark, wordmark, palette and drawn icons;
  - two clocks: her time and the meeting zone's;
  - the change trail with the invitee email log;
  - the lifecycle line with exact instants and the shared storage;
  - confidence marks, the persistent generated-summary label, and Find in transcript on each next step that names an object (nothing computed before a click);
  - the sharing card ("Link issued …");
  - a picture drawn from each recording's record.
- The pages show facts the tools return, never verdicts the reference would not show, and no data that no tool returns. Per-page detail is in `gui/README.md`, "Intentional differences from the reference".

## Evidence

- `evidence/README.md`: the delivery evidence index (versions, per-workflow results, the default-seed run, the reference captures, the remaining work).
- `evidence/app-verify.json`: the verifier report for this package. Its `package_sha256` covers the tree without the report itself (the previous report is moved out of the package before the run, since the verifier hashes the tree before it writes).
- `evidence/connected-trace.json` and `evidence/permissions-check.json`.
- `evidence/default-seed-run.json`.
- `evidence/coverage.md` and `evidence/coverage.json`.
- `evidence/text-review.md`: the automated review of the drafted text, a dated record of 2026-12-02.
- `evidence/gui-sequences.json` and `evidence/screenshots/`, written by `evidence/capture.cjs`; its last run, the dead-control sweep, is `evidence/sweep.cjs`.
- `evidence/layout/README.md` and `evidence/layout/candidate.json`: the layout comparison, with the Quorumble side of all 10 pairs measured and the references pending.

## Known limits

- **Scope:**
  - One licensed member of one organization per instance. Hosts, participants, viewers, the organization administrator and the recording service act only through events.
  - Live meetings, media, local recordings, creating recurring meetings (series stay explicit occurrences), webinars and administration beyond the seeded policy and `quorumble.org.updated` are out of scope.
- **Notices** reach Mail only when a scenario script runs the publisher after an event; there is no platform hook yet (issue #135). Invitee emails are App records, not deliveries, and Calendar changes only when the Agent imports an `.ics`.
- **Loading:**
  - The default seed and the 2026-04-14 and 2026-09-01 slices are over the 2 MiB `env.load_seed` line and load from a registry copy (or the server's `--assembly`); the received recordings' transcripts now run at full density, which took the 2026-04-14 slice over the line. The 2026-01-15 slice fits with 64,350 bytes to spare.
  - Calls on the default seed take about 0.35 s each, because Core rewrites the whole state on every call.
  - `env.load_seed` without a bundle is refused (`invalid_bundle`, `expected_counts`). Core's legacy import counts meetings and occurrences, not the App's records, so pass a bundle as above.
- **Transcript size** (measured when the text was drafted; a dated record in `evidence/text-review.md`): the proposal's 40-110 KB per 45 minutes applies to the WebVTT: her recordings' transcripts run 40.9-44.6 KB and the 8 received ones 41.1-41.6 KB. The `.txt` download is the plain rendering of the same cues, so it is smaller: 30.5-33.0 KB per 45 minutes for her recordings.
- **File types:** Calendar 1.3.0's Import calendar form takes `.ics` text, so the GUI chain pastes the downloaded file's text. A browser types a downloaded `.vtt` as `text/vtt`, which Files 1.0.0 and Mail 1.3.0 refuse; the `.txt` download keeps its bytes.
- **Design items limited by fields the tools do not return:**
  - Recording detail shows her clock only, because `recordings.get` carries no meeting zone. Previous rows get the meeting's zone and number by joining `meetings.list`.
  - Who made the last change: `last_change` has no actor, so the change trail names the host.
  - The speaker tiles of a recording's picture come from its transcript, because `recordings.get` has no participant list.
  - Video and audio files have no download, because no tool serves recording media.
- **Controls:** every visible control of the 17 route states listed in `evidence/README.md` §4.2 is clicked by the dead-control sweep (`evidence/sweep.cjs`), including the controls inside dialogs and the account menu, and none is a no-op. The sequences check the stored result of the main ones. The palette is light only.

## What remains

- **Layout comparison:**
  - the owner saves signed-in MHTML of the reference pages;
  - then the references are measured and the 10 pairs scored, and each low pair is fixed or explained (`evidence/layout/README.md`);
  - the owner decides whether third-party pictures may be committed.
- **Reference comparison (M3, owner):**
  - product-page screenshots from a signed-in session;
  - the label and rule re-check against the 23 help articles;
  - attaching the selected images to the PR conversation.
- **Read-through (M3):** a human read-through of 10-15 decisive transcripts and a 10% sample of the drafted text.
- **Drafted-text check:** a rerunnable drafted-text check. The checks of 2026-12-02 are a dated record in `evidence/text-review.md`; the generator's own checks and the completeness check still rerun (`npm run dataset -- --require-text`, `node scripts/text-status.cjs --strict`).
- **Reproduction (M3):** a fresh reproduction by a contributor who did not build the flows.
- **Design review:** confirmation of the 12 invented rules above.
- **Settle against the signed-in references:** these layout choices follow the reference portal's known structure and may move once the references are measured:
  - row actions shown as always-visible icon buttons;
  - Delete and Edit at the foot of Meeting detail;
  - 25 rows a page on Recordings and Summaries.
- **Open with Infra:** whether the Task runner or another path runs publishers (issue #135); scenario scripts run them meanwhile.
