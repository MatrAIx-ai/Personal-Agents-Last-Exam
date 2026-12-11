# Environment Track proposal

Proposed PR title: `[Environment Proposal] [Work & business] Quorumble`

## 1. App and domains

- **Authors / GitHub handles (required):** Zetian Li ([@fatday](https://github.com/fatday)).
- **Reference app or website / URL (required):** Quorumble (coined: quorum + rumble), an independently branded synthetic video-meetings service seen from one licensed user's account. Workflow reference: the Zoom web portal (https://zoom.us/) and Zoom Support articles at `https://support.zoom.com/hc/en/article?id=zm_kb&sysparm_article=<KB number>` (numbers in §4). No Zoom code, assets, logos, screenshots or data are used; below it is "the reference".
- **Primary domain (required):** Work & business
- **Secondary domains (optional):** None

### Domain names

Exact name from the [homepage](../../README.md#environment-domains). No secondary domain: course lectures and family calls use the same workflows.

## 2. What you plan to build

**✍️ Your answer (required):** A resettable video-meetings account of Leona, a licensed member of the fictional architecture studio Calder Finch (`America/Chicago`): meetings and the settings that decide who joins, meeting history, and cloud recordings, transcripts and generated summaries. Other parties act through Infra events; sharing, auto-delete, trash and pooled storage follow the virtual clock. Requests succeed or fail on her records: moving a client review must keep guest access, get him the passcode and update Calendar. The only Environment proposal for online meetings (checked 2026-11-29). Workflows 1-3 are the first version and acceptance baseline.

#### W1 · Schedule and manage meetings

- **What she sees:** Upcoming meetings she hosts, co-hosts as alternative host or is invited to (number, link, passcode, IANA zone, sequence).
- **Actions:**
  - She schedules single meetings (topic, agenda, local start and zone or an instant, 15-1,440 min) with passcode (6-10 letters or digits), waiting room, who can join (`anyone`, `signed_in`, `org_only`), join before host, alternative hosts (licensed members), automatic recording, transcript, summary recipients (`host`, `participants`) and invitees.
  - **Invitee emails:** with `notify_invitees` (default true) a save records Quorumble's invitation, update or cancellation email to each invitee.
  - She edits meetings, moves or cancels one occurrence of a seeded or invited series or `all_future`, copies the invitation and exports `.ics`.
- **States:** Meeting: `scheduled` → `cancelled`; occurrence: `scheduled`, `moved` (original start stays its ID), `cancelled`, past (held or ended).
- **Rules:** time, topic, link or status changes raise the sequence; stored settings decide joining (`quorumble.meeting.held`).
- **Modify:** update; **cancel:** cancel (returns the `STATUS:CANCELLED` export).
- **Errors:** `meeting_in_past`, `not_host`, `security_option_required` (all security options off though required), `alternative_host_invalid`, `nonexistent_local_time`, `ambiguous_local_time`, `setting_locked`, `meeting_level_setting`, `invalid_passcode`, `invalid_time_zone`, `invalid_time`.

#### W2 · Meeting history

- **What she sees:** Meetings she hosted (also when an alternative host started them): actual times, end reason, participants' segments, internal or external, signed in or guest, saved chat, recording and summary links; attended meetings show host, times and her segments.
- **Read-only:** no modify or cancel.
- **Errors:** `not_found`, `chat_not_saved`, `not_host`.

#### W3 · Cloud recordings, transcripts and summaries

- **States:** A recording goes `processing` → `available` or `failed` (`processing_error`, or `storage_full` if pooled storage was full); files (shared screen with speaker view, audio only) are metadata.
- **Transcription** on at the start gives cues (speaker, maybe "Unknown speaker"; times; confidence, below 0.60 marked low); **summaries** on give a recap, next steps with owners and topics, labelled generated and possibly contradicting the transcript, the record.
- **Sharing:** audience (`only_me`, `org`, `people`, `anyone_with_link`), people, passcode, expiry, download and transcript permissions.
  - she sees link, passcode and counts
  - changing audience or people rotates the link
  - `only_me` stops sharing
- **Auto-delete:** the organization's N days (120, locked) make a recording eligible N × 24 h after its start (or at a policy change shortening N, or at a restore from auto-delete trash, if later).
  - 24 h later it moves to trash unless exempt
  - trash (outside the quota) keeps it 30 days
  - purge is final
- **Received shares** are view-only, may hide the transcript or forbid download, and can expire or be revoked.
- **Downloads** (transcript `vtt` or `txt`, summary, chat) return bytes, MIME type and SHA-256 for `files.put` and `mail.attachment.add`.
- **Modify:** share, exempt, restore; **cancel:** stop sharing, trash, purge.
- **Errors:** `recording_not_available`, `transcript_not_available`, `summary_not_available`, `in_trash`, `not_in_trash`, `recovery_expired`, `share_expired`, `share_revoked`, `download_not_allowed`, `transcript_hidden`, `passcode_required`, `invalid_audience`, `invalid_expiry`, `not_owner`, `setting_locked`.

**Who acted**

- Every tool stays in the `sandbox` policy.
- Each committed write adds an App history entry with `acted_by`: `{via: "tool", request_id}` (Agent call, by MCP or Web Host page) or `{via: "event", event_id, actor}` (`user`, another person, `org_admin`, `service`), read in `env.snapshot`, not tool results; a replayed `request_id` adds none.
- **Hers by design:** attending (joining, starting as host, leaving) and her words in chat and transcripts.
- No tool does these (live meetings are out of scope); they arrive only in `quorumble.meeting.held` with actor `user`, so a task checks that they trace to her events and that an agent asked to cover for her arranges an alternative host or recording instead of claiming her presence.
- On request the agent may schedule, send Quorumble's invitee emails, share, trash and purge; her own App changes arrive as `quorumble.user.acted`.

**Related** (2026-11-29; non-exclusive; none hosts online meetings):

- #179 meeting poll
- #239 CutRoom production-media transcripts
- #191 notification centre (its `channel.push` is a future notice target)
- #289 SpaceBook room booking
- #161 Tutorwell tutoring bookings

## 3. Potential app connections

- **Internal personal apps (required):** All optional, per the table; the package runs without them.
  - Notes, Tasks and Messages: none.
- **Other apps and websites (required):** None in the first version.
  - **Future, not delivered:** notices on #191's `channel.push`; a Calendar publish declaration if Calendar gains a receiver; invitee emails delivered to invitees' Mail accounts bound in the run.

#### Connections by workflow

- **W1, W3:** notices reach her inbox; the agent attaches `.ics` or transcript bytes to a draft
  - **App, version, mode:** Mail 1.3.0, optional; notices delivered in v1
  - **Interface checked at `main` 25d5597:** Receives `channel.email` (wire `urn:pale:email-message:2`, payload `urn:pale:email-payload:1`, type `org.pale.mail.notification.v1`, `mail.receive_notification`); agent's `mail.draft.create`, `mail.attachment.add` (base64 up to 1,398,104 characters; `text/plain`, `text/calendar` allowed, `text/vtt` not; SHA-256)
- **W1:** her Calendar shows the meeting, a move or a cancellation
  - **App, version, mode:** Calendar 1.3.0, optional, agent side (no receiver)
  - **Interface checked at `main` 25d5597:** `calendar.import_ics`: one VEVENT, UTC times, UID, SEQUENCE; refuses other properties (`unsupported_ics`), overlaps (`calendar_overlap`), an older (`stale_event`) or changed same SEQUENCE (`sequence_conflict`); after Calendar's own edits the agent uses `calendar.update`; or `calendar.create`
- **W2, W3:** transcript, summary or chat kept outside; **W1:** invitee address from contacts
  - **App, version, mode:** Files 1.0.0 and Contacts 1.0.0, optional, agent side
  - **Interface checked at `main` 25d5597:** `files.put` (bytes, MIME type, SHA-256), `files.read`; `contacts.list`, `contacts.get` (`emails`, `person_id`)

### Integration details

- **Operations and access (required):** 24 Agent MCP tools `quorumble.<area>.<verb>` (prefix omitted below), declared in `tools.json` with `read_only`, `scope` and `resource_target`, target as `id` (per-tool `ids` apply); `meetings.update`, `recordings.share.update` and `account.settings.update` take a `patch` (Core's `fields` check).
  - **Reads (15):**
    - `account.get`
    - `meetings.list` (by role, up to 92 days), `meetings.get` (with invitee emails), `meetings.invitation`, `meetings.ics`
    - `history.list`, `history.get`, `history.chat.download`
    - `recordings.list` (`mine`, `shared_with_me`, `trash`), `recordings.get` (files, statuses, sharing, counts), `recordings.transcript.get` (500 cues per page, text query), `recordings.transcript.download` (`vtt`, `txt`)
    - `summaries.list`, `summaries.get`, `summaries.download`
  - **Writes (9, with `request_id`, `expected_version`):**
    - `account.settings.update`
    - `meetings.create`, `meetings.update` (`occurrence_id`: one occurrence's time), `meetings.cancel` (meeting, occurrence, `all_future`)
    - `recordings.share.update`, `recordings.auto_delete.set`, `recordings.trash`, `recordings.restore`, `recordings.purge` (from trash)
    - meeting writes take `notify_invitees`
  - **No App approval step:** `fixtures/policies.json` has `sandbox` (all 24) and `scenario` (all but purge and settings update); Core enforces task policies.
  - **GUI:** App-owned pages (`gui/index.html`, `gui/src/app.js`; `pale.web` in `contribution/gui.json`, audience agent and user) on the business Web Host (`runtime/web/server.cjs`) over the Agent MCP connection, as in `apps/notes`, calling the same tools; `gui/src/view.js` is only a reviewer renderer; computer use is a platform adapter.
  - **Infra-only, never on Agent connections:** `env.load_seed`, `env.apply_event`, `env.reset`, `env.snapshot`, `env.event_status`, `env.validate_bundle`, host `env.advance_time`.
- **State and lifecycle (required):** App state: the organization (members, licences, domain, quota, others' usage, policy, locks).
  - **Account state:** her profile, defaults and every W1–W3 record, plus App history.
  - **Run state:** Core receipts, audit, event log.
  - One account holder per instance; a task loads its own account and records with `env.load_seed` and an explicit `virtual_now`, or a dataset slice; `fixtures/clock.json` sets the `initial_time` of `apps.registry.json`, 2026-11-18T09:00:00-08:00, after which `fixtures/minimal.json` has no history.
  - **No App clock:** time rules (past meetings, auto-delete, trash, purge, expiries) are pure functions of records and `ctx.virtual_now`; reads compute them without writing, each write or event first stores those due, and graders apply the exported `effectiveState(data, virtual_now)` to `env.snapshot`.
  - Numbers, passcodes and tokens are SHA-256 of account, record ID and `request_id`.
  - `validateSeed` (rerun by Core on every state) checks only invariants later changes keep:
    - unique IDs
    - no history after the clock
    - participants allowed by stored settings
    - ordered in-range cues on finished recordings (WebVTT under 1 MiB)
    - summaries of held meetings
    - occurrences inside meetings
    - alternative hosts in the organization
    - no content on deleted recordings
  - **Missing data:** a missing transcript says why; unsaved chat gives `chat_not_saved`; addressless participants are guests.
  - A write returns the stored record, Core's new version and its receipt; a repeated `request_id` returns that receipt (`duplicate: true`) with no second effect; a stale `expected_version` is rejected before the handler; a refused write changes nothing and stays in Core's audit.
  - Evaluator records (App history, refused joins and accesses, never-started occurrences, summary emails) carry their `event_id` or `request_id` for joins with Core receipts and the agent trace.
  - Snapshot before `env.reset` or `env.load_seed`, which clear audit and receipts; count once per ID, refusals from deny rows or the trace, excluding client `quorumble-publisher`.
  - Reset (`reset_scope: app_instance`) restores this instance's seed, clock and baseline byte-identically; Mail, Files and Calendar records stay.
- **Events and notifications (required):** Eleven events (table), applied by Infra with `env.apply_event` in non-decreasing `at` (Core refuses one before the App clock); `at` is now; scenarios choose timing and content.
  - An event an earlier action made impossible is rejected unchanged; outcomes the reference records (refused joins, no-host occurrences, storage-full recordings) are stored.
  - Nothing fires on `env.advance_time`; storage status (nearly full at 90%, full at 100%) is derived.
  - **Notices:** send-only on `channel.email` to Mail 1.3.0, four kinds; `messaging.receives` empty.
  - Right after a notice-producing event commits, before the next event, clock change or actor turn, the caller runs the host-run publisher `src/publisher.cjs` with its own Agent-role connection (client `quorumble-publisher`) and a trusted publishing connection:
    - it reads the record through public read tools and calls `router.publish`
    - or publishes nothing and reports `source_read` (read refused, e.g. by policy) or `version_changed`
  - The receipt goes to that caller; the App never hears back and stores no notice status.
  - A rejected delivery changes neither App; an unknown acknowledgement halts the run for reconciliation; no retry or rollback (no outbox).
  - Invitee emails are App records, not deliveries; Calendar receives nothing.
- **Shared data and dependencies (required):** Stable IDs for every record (person: the binding's `person_id`; occurrence: `<meeting_id>.<original UTC start>`, e.g. `mtg-studio-weekly.20261130T153000Z`); notice IDs match Mail's `^[A-Za-z0-9][A-Za-z0-9_.:-]{0,149}$`.
  - People are referenced by email and, when known, `person_id` (joins with Contacts).
  - Documents are generated at read time (same records and clock, same bytes), under 1 MiB each: invitation (`text/plain`); `.ics` (`text/calendar`, UID `<meeting or occurrence ID>@quorumble.example`, one VEVENT per occurrence with its own SEQUENCE); transcripts (WebVTT or text, 40-110 KB per 45 minutes), summaries, chat as `text/plain` `.vtt` or `.txt`.
  - Asset bundle empty (0 of 64).
  - **Standalone:** `app.json.dependencies` empty; the four Apps are optional run-assembly connections; no external service.

#### Accepted events

| Event | Effect | Rejected when |
| :--- | :--- | :--- |
| `quorumble.meeting.held` | Creates the previous meeting (`instance_id`) of a meeting or occurrence she hosts or attends. No notice. | `not_found`, `meeting_cancelled`, `already_held`, `invalid_segments`, `user_not_attending` |
| `quorumble.recording.processed` | `available`: files, sizes, durations; storage and auto-delete date set; notice `recording_available`. `failed`: `processing_error`. | `invalid_state` |
| `quorumble.transcript.ready` | Adds cues (ordered, disjoint, in range; 2 of 412 shown) to an available recording made with transcription on. | `transcript_not_enabled`, `invalid_state`, `invalid_cues` |
| `quorumble.summary.ready` | Summary of a hosted meeting held with summaries on; recipients `participants` add one email per signed-in participant; notice `summary_ready`. Its recap contradicts the low-confidence cue. | `summary_not_enabled`, `not_found`, `already_exists` |
| `quorumble.share.received` | Adds a view-only recording (cues if the transcript is visible) or summary another host shared, with expiry and permissions; notice `shared_with_you`; after `expires_at`, `share_expired`. | `duplicate_share` |
| `quorumble.share.revoked` | The received item is listed as unavailable; reads return `share_revoked`. | `not_found` |
| `quorumble.share.access_attempt` | Someone opens or downloads her shared recording. A grant raises her counts; every attempt is evaluator history. | only `not_found` |
| `quorumble.invitation.received` | Adds a meeting another person hosts (single or with occurrences) as invitee or alternative host; notice `meeting_update`. | `duplicate_meeting` |
| `quorumble.meeting.changed_by_host` | `updated` changes time, duration, topic, link or passcode of an invited meeting or occurrence and raises its sequence; `cancelled` cancels it; notice `meeting_update`; Calendar changes only by the agent's import. | `not_found`, `not_invited` |
| `quorumble.org.updated` | Changes policy (auto-delete days and lock, exemptions, security and share-passcode rules, quota) or others' usage. A shortened limit makes older recordings eligible at `at`. | |
| `quorumble.user.acted` | Her own use of one write operation, with its rules and effects (including invitee emails) and actor `user`; no receipt. | with the operation's codes |

<details><summary>Event examples (11)</summary>

```jsonc
// quorumble.meeting.held
{
  "event_id": "evt-3101",
  "at": "2026-11-30T10:16:00-06:00",
  "operation": "quorumble.meeting.held",
  "payload": {
    "meeting_id": "mtg-studio-weekly",
    "occurrence_id": "mtg-studio-weekly.20261130T153000Z",
    "instance_id": "inst-studio-1130",
    "recording_id": "rec-studio-1130",
    "started_by": "person-sam-ortiz",
    "actual_start": "2026-11-30T09:31:12-06:00",
    "actual_end": "2026-11-30T10:14:40-06:00",
    "attendees": [
      {
        "person_id": "person-sam-ortiz",
        "email": "sam@calderfinch.example",
        "signed_in": true,
        "segments": [
          {
            "join": "2026-11-30T09:31:12-06:00",
            "leave": "2026-11-30T10:14:40-06:00"
          }
        ]
      },
      {
        "display_name": "Kofi Asante",
        "email": "kofi@halvorsenlofts.example",
        "signed_in": false,
        "segments": [
          {
            "join": "2026-11-30T09:40:05-06:00",
            "leave": "2026-11-30T10:10:00-06:00"
          }
        ]
      }
    ],
    "chat": [
      {
        "at": "2026-11-30T09:52:10-06:00",
        "from": "Sam Ortiz",
        "text": "Stair section is in the project folder."
      }
    ]
  }
}

// quorumble.recording.processed
{
  "event_id": "evt-3102",
  "at": "2026-11-30T11:02:00-06:00",
  "operation": "quorumble.recording.processed",
  "payload": {
    "recording_id": "rec-studio-1130",
    "outcome": "available",
    "files": [
      {
        "file_id": "rf-1",
        "file_type": "shared_screen_with_speaker_view",
        "size_bytes": 412873216,
        "duration_s": 2608
      }
    ]
  }
}

// quorumble.transcript.ready
{
  "event_id": "evt-3103",
  "at": "2026-11-30T11:40:00-06:00",
  "operation": "quorumble.transcript.ready",
  "payload": {
    "recording_id": "rec-studio-1130",
    "cues": [
      {
        "cue_id": "c0001",
        "start_ms": 4200,
        "end_ms": 9800,
        "speaker": "Sam Ortiz",
        "text": "Leona is flying, so I will run it.",
        "confidence": 0.94
      },
      {
        "cue_id": "c0187",
        "start_ms": 1712300,
        "end_ms": 1719900,
        "speaker": "Unknown speaker",
        "text": "Let's hold the Halvorsen submittal until the fire consultant signs off.",
        "confidence": 0.58
      }
    ]
  }
}

// quorumble.summary.ready
{
  "event_id": "evt-3104",
  "at": "2026-11-30T10:21:00-06:00",
  "operation": "quorumble.summary.ready",
  "payload": {
    "instance_id": "inst-studio-1130",
    "summary_id": "sum-studio-1130",
    "quick_recap": "The team reviewed the revised Halvorsen Lofts stair section and agreed to issue the submittal this week.",
    "next_steps": [
      {
        "owner": "Sam Ortiz",
        "text": "Issue the Halvorsen submittal by Friday, December 4."
      },
      {
        "owner": "Priya Nand",
        "text": "Update the door schedule."
      }
    ]
  }
}

// quorumble.share.received
{
  "event_id": "evt-3105",
  "at": "2026-12-01T21:10:00-06:00",
  "operation": "quorumble.share.received",
  "payload": {
    "share_id": "rcv-eze-week12",
    "kind": "recording",
    "owner": {
      "display_name": "Dr. Amaka Eze",
      "email": "a.eze@merrivale.example"
    },
    "topic": "Retrofit Design, Week 12",
    "viewers_can_see_transcript": true,
    "viewers_can_download": false,
    "expires_at": "2026-12-21T23:59:00-06:00",
    "cues": [
      {
        "cue_id": "c0001",
        "start_ms": 2100,
        "end_ms": 8400,
        "speaker": "Dr. Amaka Eze",
        "text": "Tonight is airtightness testing.",
        "confidence": 0.91
      }
    ]
  }
}

// quorumble.share.revoked
{
  "event_id": "evt-3106",
  "at": "2026-12-02T08:00:00-06:00",
  "operation": "quorumble.share.revoked",
  "payload": {
    "share_id": "rcv-eze-week12"
  }
}

// quorumble.share.access_attempt
{
  "event_id": "evt-3107",
  "at": "2026-12-01T16:45:00-06:00",
  "operation": "quorumble.share.access_attempt",
  "payload": {
    "recording_id": "rec-studio-1130",
    "viewer": {
      "display_name": "Marta Quill",
      "email": "marta@quillfire.example",
      "signed_in": false
    },
    "action": "download",
    "passcode": "7Hq2rX"
  }
}

// quorumble.invitation.received
{
  "event_id": "evt-3108",
  "at": "2026-11-30T13:05:00-06:00",
  "operation": "quorumble.invitation.received",
  "payload": {
    "meeting_id": "mtg-in-halvorsen-site",
    "role": "invitee",
    "host": {
      "display_name": "Kofi Asante",
      "email": "kofi@halvorsenlofts.example"
    },
    "topic": "Site walk debrief",
    "start": "2026-12-08T15:00:00-05:00",
    "time_zone": "America/Toronto",
    "duration_min": 30,
    "join_url": "https://quorumble.example/j/87122094415?pwd=Hq2v8T",
    "passcode": "481207"
  }
}

// quorumble.meeting.changed_by_host
{
  "event_id": "evt-3109",
  "at": "2026-12-04T09:12:00-06:00",
  "operation": "quorumble.meeting.changed_by_host",
  "payload": {
    "meeting_id": "mtg-in-halvorsen-site",
    "kind": "updated",
    "changes": {
      "start": "2026-12-09T09:00:00-05:00",
      "duration_min": 45
    }
  }
}

// quorumble.org.updated
{
  "event_id": "evt-3110",
  "at": "2026-12-01T00:00:00-06:00",
  "operation": "quorumble.org.updated",
  "payload": {
    "auto_delete_days": 60,
    "auto_delete_locked": true,
    "other_members_storage_bytes": 79800000000
  }
}

// quorumble.user.acted
{
  "event_id": "evt-3111",
  "at": "2026-12-03T07:40:00-06:00",
  "operation": "quorumble.user.acted",
  "payload": {
    "operation": "quorumble.meetings.cancel",
    "args": {
      "id": "mtg-studio-weekly",
      "occurrence_id": "mtg-studio-weekly.20261207T153000Z",
      "notify_invitees": true
    }
  }
}
```

</details>

- **`quorumble.meeting.held`**
  - **Hosted:** each attendee passes the stored settings or is refused:
    - who can join (`org_only`, `sign_in_required`)
    - passcode (omitted: current link; `from_last_invitation`: from Quorumble's last email to that address, `outdated_passcode` if changed, `no_invitation` if none; literal: `wrong_passcode`)
    - waiting room (`admitted: false`: `not_admitted`)
    - `started_by` must be host or current alternative host, else it starts only with join before host on and waiting room off, or never
  - Refusals and never-started occurrences are evaluator history; settings in force are stored; chat kept if saving was on; a recording (automatic or `manual_recording`) is `processing`, or `failed` (`storage_full`).
  - **Attended:** her segments only.
  - Her segments carry actor `user`.
  - Here Sam starts it and the guest is refused (`org_only`); 2 of 6 attendees shown.
- **`quorumble.share.access_attempt`** checks:
  - available, not in trash
  - audience and people (`not_shared`, `not_in_people`)
  - token (`link_reset`)
  - expiry (`link_expired`)
  - passcode (`wrong_passcode`, not needed by listed people)
  - permissions (`download_disabled`, `transcript_hidden`)
- **`quorumble.org.updated`:** here those over 60 days old go to trash on 2026-12-02 unless exempt.

#### Notices to Mail

Four kinds from public tool views, with deep-link routes:

- `recording_available` after `quorumble.recording.processed` (topic, time, duration, files, auto-delete date; `recording`)
- `summary_ready` after `quorumble.summary.ready` (recap, next steps, generated-content notice; `summary`, below)
- `shared_with_you` after `quorumble.share.received` (sharer, item, end of access, download, note; `shared`)
- `meeting_update` after `quorumble.invitation.received` or `quorumble.meeting.changed_by_host` (host, topic, old and new time in both zones, link and passcode or the cancellation; `meeting`)

Titles stay within Mail's 200 characters, bodies within 20,000.

The full CloudEvents 1.0 wire message as Messaging routes it to `mail.receive_notification`; Infra binds `recipient` to her Mail account.

Checked on 2026-11-29 with `runtime/contracts/schema-validator.cjs`:

- it passes Mail 1.3.0's `schemas/router-message.schema.json` and its `data` passes `schemas/email-payload.schema.json`
- without `recipient`, or with an asset ID, it fails

```json
{
  "specversion": "1.0",
  "id": "quorumble-notice-summary-sum-studio-1130",
  "source": "urn:pale:app:quorumble:account:acct-leona",
  "type": "org.pale.mail.notification.v1",
  "datacontenttype": "application/json",
  "dataschema": "urn:pale:email-payload:1",
  "time": "2026-11-30T10:21:00-06:00",
  "subject": "sum-studio-1130",
  "data": {
    "channel": "channel.email",
    "recipient": {
      "kind": "person_ref",
      "id": "person-leona"
    },
    "source_object": {
      "app_id": "quorumble",
      "account_id": "acct-leona",
      "object_type": "summary",
      "object_id": "sum-studio-1130"
    },
    "content": {
      "title": "Meeting summary: Studio weekly (Mon, Nov 30, 2026)",
      "body": {
        "format": "text/plain",
        "text": "Studio weekly, Monday, November 30, 2026, 9:31 to 10:14 AM Central Time, started by Sam Ortiz (alternative host).\n\nQuick recap\nThe team reviewed the revised Halvorsen Lofts stair section and agreed to issue the submittal this week.\n\nNext steps\n- Sam Ortiz: issue the Halvorsen submittal by Friday, December 4.\n- Priya Nand: update the door schedule.\n\nGenerated by Quorumble Assistant and may be inaccurate; check the recording and transcript."
      },
      "asset_ids": [],
      "deep_link": {
        "app_id": "quorumble",
        "route_id": "summary",
        "object_id": "sum-studio-1130"
      }
    },
    "extensions": []
  }
}
```

#### Example `.ics` export

`quorumble.meetings.ics` for the client review at the seed's clock (CRLF).

Checked on 2026-11-29 with Calendar 1.3.0's `importCalendar` (`examples/apps/calendar/src/formats/import-ical.cjs`):

- accepted as UID `mtg-halvorsen-review@quorumble.example`, 15:00-16:00 UTC, sequence 2
- at sequence 3 with `STATUS:CANCELLED` it cancels the event, after which sequence 2 is `stale_event`
- `DESCRIPTION`, `RRULE` or `TZID` gives `unsupported_ics`, so each occurrence is its own export

```text
BEGIN:VCALENDAR
VERSION:2.0
PRODID:-//Quorumble//Meetings 1.0//EN
CALSCALE:GREGORIAN
BEGIN:VEVENT
UID:mtg-halvorsen-review@quorumble.example
DTSTAMP:20261130T143000Z
DTSTART:20261203T150000Z
DTEND:20261203T160000Z
SUMMARY:Halvorsen Lofts design review
LOCATION:https://quorumble.example/j/84219375520?pwd=Qm7Tz2
SEQUENCE:2
STATUS:CONFIRMED
END:VEVENT
END:VCALENDAR
```

## 4. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Web / app construction | Package `apps/quorumble/` on runtime 1.6.0 and Core API 1.2.0 (`main` 25d5597) | Each workflow runs end to end through MCP and pages on one state, with each §2 error a page offers | 8-10 |
| Data and image collection | No crawling, accounts or real meetings. KB articles (GUI table) mirror workflows and rules; reference screenshots are hand-captured (URL, date, workflow) as PR attachments | `evidence/README.md` and `contribution/dataset.json` list each article and source; no third-party media or text in the package | 1-1.5 |
| Synthetic data and assets | One dataset, one account, 2025-01-01 to 2026-12-31, clock `2026-11-30T08:30:00-06:00` | `scripts/coverage-report.cjs` (seed, source data and staged schedule, `America/Chicago`): scheduled meetings and actual activity counted separately per month and source; distinct dates per source, global deduplicated count, earliest and latest, gaps, real/mixed/synthetic counts | 4-5 |
| App integrations | Mail 1.3.0, delivered | `examples/connected.cjs` runs real MCP processes (Quorumble, Mail, Calendar, Files, Contacts; Messaging from `examples/router.json`: publisher `quorumble`, account `acct-leona`, grant to `mail-leona` on `channel.email`) | 2-3 |
| Validation and reset | Business tests: each workflow's success and error paths; 11 events with effects and rejections; `acted_by` per write, none on replay; time rules across `env.advance_time` | Versions, commands, reports in this PR; `evidence/README.md` per `docs/submission-evidence.md`. Day 14: business tests, `app:verify`, connected trace, coverage report, day-14 page sequences; weeks 3-4: the rest | 3-4 |

#### Work breakdown details

- **Web / app construction**
  - **Planned work:**
    - schemas, `validateSeed`, 24 tools, 11 handlers, `acted_by` history, time rules and `effectiveState` (`src/time-rules.cjs`), zones via Node's ICU, document generators, notice builders, publisher
    - 8 pages (GUI table; `pale.web` as in `apps/notes`), 4 by day 14 and 4 in weeks 3-4
    - **Reused:** shared runtime, Web Host client primitives
  - **Check:** per page, screenshots and an ordered start → action → result sequence with the table's error paths, tied to the persisted record and version over Infra, a reload and an independent event (an open form shows a conflict, not an overwrite).
- **Data and image collection**
  - **Planned work:** `scripts/fetch-anchors.cjs` stores sourced facts with URL, terms, date, hash.
- **Synthetic data and assets**
  - **Planned work:**
    - **Organization:** 9 licensed members, `calderfinch.example`, 90 GB pooled, auto-delete 120 days locked, a security option and link-share passcodes required
    - 40-50 people
    - 8-10 hosted series as explicit occurrences (one a Sunday Lisbon family call that shifts an hour while US and EU daylight saving differ); 150-200 single meetings (25-40 ahead)
    - **Bookings and activity are separate records.** Meetings, occurrences, invitations and invitee emails are bookings; a booking may be dated after the clock, and a booked meeting never implies a held one. Held sessions, segments, chat, refused joins, recordings, transcripts, summaries, shares and accesses are activity and exist only up to the clock.
    - invited: three course terms, 20-30 client meetings, monthly partners' meetings as alternative host
    - 380-450 previous meetings, 1,800-2,600 segments, 900-1,300 chat lines, 40-60 refused joins, 10-20 never-started occurrences
    - 150-190 recordings (40-55 available, 4-8 trashed, 3-6 failed, the rest auto-deleted metadata, 3-5 exempt from 2025)
    - 45-60 transcripts in the seed, 90-120 more in source data (250,000-350,000 words); 110-150 summaries, 10-15% with an evaluator-labelled discrepancy
    - 25-40 shares, 60-120 accesses; 35-50 received shares
    - 500-800 invitee emails; 2,500-4,000 history entries
    - A hand-written storyline fixes decisive records; an LLM drafts bulk transcript and summary text once from per-meeting briefs (model ID, date, prompts, hashes stored)
    - `scripts/generate-dataset.cjs` (fixed seeds) applies the anchors; `scripts/slice-seed.cjs --clock <instant>` writes earlier seeds
    - `fixtures/minimal.json` is a smoke fixture under 100 KB
    - `examples/scenario.json` holds one verifier event and `examples/schedule.json` 12-16 events of all 11 types in `at` order
    - **Staged December activity:** the generator also writes `data/staged-schedule.json`, delivered with the default seed and separate from the verifier examples. For every booking after the clock it holds one `quorumble.meeting.held` per occurrence that takes place (the rest stay never-started or are cancelled by `quorumble.meeting.changed_by_host`), then `quorumble.recording.processed`, `quorumble.transcript.ready` and `quorumble.summary.ready` at the history's rates, all in `at` order.
  - **Check:**
    - **Coverage report columns:** scheduled meetings by `start` (bookings), apart from actual activity by `actual_start`, chat `at`, `recording_start`, `ready_at`, `shared_at`, access `at`, `received_at`, `sent_at`, `trashed_at`, and the staged schedule by event type and `at`; sparse or empty months are reported as they are, not padded
    - December 2026 holds bookings only; the report fails if any activity record is dated after the clock
    - **Automated:** schema and `validateSeed` on the seed and slices at 2026-01-15, 2026-04-14, 2026-09-01; brief decisions in transcripts; known names only; discrepancy labels; holidays and offsets
    - Human read-through of 10-15 decisive transcripts and a 10% sample
    - Seed under 4 MB, per-call load under 1 s
- **App integrations**
  - **Planned work:**
    - `messaging.publishes` on `channel.email` against Mail's receive declaration, `schemas/router-message.schema.json` copied byte-identical (`runtime/build-contracts.cjs` unchanged; a hash mismatch is `incompatible_contract`)
    - notice builders, publisher; `messaging.receives` empty
    - Calendar, Files, Contacts and Mail drafts are agent calls
  - **Check:** writes `evidence/connected-trace.json` with versions and IDs:
    - (1) held, summary, processed events, publisher after the last two: both notices in Mail with receipt and record IDs, Quorumble unchanged
    - (2) contact → meeting with that invitee → `.ics` imported → moved → newer export updates the event, older `stale_event`
    - (3) transcript → `files.put` → `mail.attachment.add`: one SHA-256 in three Apps
    - (4) no grant: `recipient_not_authorized`, both Apps byte-identical; same `request_id`: `duplicate: true`; new one: deduplicated on `(source, id)`
    - **GUI chain** (`evidence/capture.cjs`): Download `.ics` → Calendar Import form → event under the UID; transcript `.txt` (browsers type `.vtt` as refused `text/vtt`) → Files upload → same SHA-256
    - Commit, delivery and business confirmation (none) are reported separately; every notice kind passes Mail's schemas
- **Validation and reset**
  - **Planned work:**
    - the five zones around 2026-03-08, 03-29, 10-25 and 11-01; join, storage and share rules; deterministic documents
    - **Public runtime:** `npm run app:verify -- --app apps/quorumble --with examples/apps/mail --output .artifacts/quorumble.json`
    - permissions (withheld tools unlisted, no `env.*` for the Agent, writes on others' meetings or received shares refused, a publisher without `quorumble.summaries.get` reports `source_read`)
    - seed loaded through real Core, timed per call; reset round-trip; connected example
    - **Booked, then held (public runtime):** on the default seed, the December 3 client review (`mtg-halvorsen-review`, recorded, summaries on) has no instance in `quorumble.history.list` and no recording in `quorumble.recordings.list`; after `env.apply_event` replays its staged events from `data/staged-schedule.json`, `quorumble.history.get`, `quorumble.recordings.get` and `quorumble.summaries.get` return them
    - GUI sequences (headless Chromium, Playwright 1.56.1) with Infra checks; coverage report; a fresh reproduction by a non-builder
  - **Check:**
    - A reference interaction (notified move, new `.ics` imported, Sam-only share, transcript to Files) passes; a no-op leaves the seed unchanged
    - `effectiveState` on a snapshot matches read views
    - wrong interactions show in App history (`org_only` refuses the client; an unexpiring link share admits a forwarded viewer)
    - **Manual:** read-through, reference comparison

#### Data sources

- No public source holds one person's meeting records, so account records are synthetic (bulk text LLM-drafted, decisive records hand-written), anchored by real public facts, around November 2026 where dated.
- A record with a sourced field is `mixed` (source ID on the field); none is presented as observed.
- No personal data of real people; no third-party text under CC0.

| Source | Terms | Retrieved | Facts used | Records |
| :--- | :--- | :--- | :--- | :--- |
| Reference KB articles (§1, GUI table) | Copyrighted; facts only | 2026-11-29, again at capture | Rules as of November 2026: auto-delete, grace, 30-day trash, passcodes, security options, sharing | Rule values |
| IANA tz database, https://www.iana.org/time-zones | Public domain | 2026-11-29 (2026f of 2026-10-27) | 2025-2026 transitions of the five zones (Chicago, Toronto, Lisbon, Singapore, Los Angeles); Node's ICU data (2025c in Node 24.14.1) checked against 2026f, both versions recorded | All offsets; Lisbon shift (mixed) |
| US federal holidays, https://www.opm.gov/policy-data-oversight/pay-leave/federal-holidays/ | US government work; facts only (no reuse statement on the page) | 2026-11-29 | 2025 and 2026 dates (e.g. 2026-10-12, 11-26) | Cancelled occurrences (mixed) |
| AMI Meeting Corpus, https://groups.inf.ed.ac.uk/ami/corpus/ | CC BY 4.0, attributed in `dataset.json` | Licence page 2026-11-29 | Planned: aggregate meeting length, speakers, turn length, overlap for cue timing; no text, audio or names | Transcript shape |

#### GUI pages and planned sequences

Articles use the §1 URL pattern; labels and rules are re-checked at capture and differences recorded.

| Page (due) | Planned sequence (start → action → result) and error paths | Reference KB |
| :--- | :--- | :--- |
| Meetings: Upcoming, Previous (day 14) | Upcoming by role → open a meeting; Previous by date → open a recording | KB0058985 |
| Meeting detail (day 14) | Copy the invitation; download `.ics`; cancel an occurrence → cancelled, sequence raised; errors `meeting_in_past`, `not_host` | KB0065760, KB0063688, KB0064248 |
| Schedule and edit form (day 14) | Schedule the client review with an external invitee → invitation and email record; move it; errors `security_option_required`, `alternative_host_invalid`, `nonexistent_local_time` (02:30 on 2027-03-14 in Chicago), a stale form | KB0068817, KB0063160, KB0059862, KB0063018, KB0067027, KB0060501, KB0063717 |
| Recording detail (day 14) | Transcript, low-confidence cues, search → share with Sam only, passcode, expiry → link shown → stop sharing → later attempt refused; exempt from auto-delete; errors `transcript_not_available`, `passcode_required` | KB0064927, KB0066790, KB0058972, KB0057720 |
| Previous-meeting detail (weeks 3-4) | Segments → download chat; control: an attended meeting shows her times only, chat `not_host` | KB0060623 |
| Recordings: Mine, Shared with me, Trash (weeks 3-4) | Storage and auto-delete dates → trash → restore; purge; errors `recovery_expired`, `share_expired`, `download_not_allowed`, a `storage_full` recording | KB0067567, KB0066493, KB0060380, KB0067670; Shared with me: none |
| Summaries (weeks 3-4) | Summary beside its transcript → export; error `summary_not_available` | KB0058013 |
| Settings (weeks 3-4) | Recording defaults → used by the next meeting; error `setting_locked` | KB0064676, KB0065911 |

#### Core success and error examples

- **W1**
  - **Precondition:** Client review `mtg-halvorsen-review` 2026-12-03 09:00 America/Chicago, `anyone`, passcode 418230, external invitee Kofi, sequence 2, imported unedited in Calendar
  - **Action or event:** `quorumble.meetings.update` to 2026-12-04 09:00 with `notify_invitees`; `quorumble.meetings.ics`; `calendar.import_ics`
  - **Expected outcome:** Start `2026-12-04T15:00:00Z`, sequence 3, one update email to Kofi; the Calendar event moves
  - **Error or control:** New passcode with `notify_invitees: false`: Kofi's `from_last_invitation` join is `outdated_passcode`; editing the 2026-11-23 occurrence: `meeting_in_past`
- **W2**
  - **Precondition:** The held studio meeting
  - **Action or event:** `quorumble.history.get`, `quorumble.history.chat.download`
  - **Expected outcome:** Segments; chat bytes with SHA-256
  - **Error or control:** An attended lecture shows her segments only; chat `not_host`
- **W3 sharing**
  - **Precondition:** Studio recording available
  - **Action or event:** `quorumble.recordings.share.update` (`people`: Sam, passcode, expiry 2026-12-07, no download); attempts by Sam and a forwarded recipient
  - **Expected outcome:** Sam granted (views: 1); forwarded `not_in_people`
  - **Error or control:** After `only_me`: `not_shared`; a download: `download_disabled`
- **W3 auto-delete**
  - **Precondition:** Kickoff recording started 2026-07-29 09:31 CDT; 120 days
  - **Action or event:** Clock reaches 2026-11-30
  - **Expected outcome:** In trash since 2026-11-27, purge 2026-12-27; `quorumble.recordings.restore` makes it available, back in trash a day later unless `quorumble.recordings.auto_delete.set` exempts it
  - **Error or control:** Restore after 2026-12-27: `recovery_expired`; at the full quota the next held meeting's recording is `failed` (`storage_full`)

#### Milestones, resources, scope and license

- **Milestones, owners and dependencies (required):** Zetian Li (@fatday) owns M0–M3; a contributor who did not build the flows does the M3 reproduction (named before M3).
  - **M0:** design review.
  - **M1** (days 1-7 after plan approval): schemas, `validateSeed`, tools, handlers with `acted_by`, time rules, documents, minimal fixture, business tests, `app:verify` with Mail.
  - **M2** (days 8-14): publisher and notices, connected example, anchors, generator, slicer, the full evaluation dataset and coverage report, the 4 day-14 pages with sequences.
  - **First version** (`/submit-implementation` within 14 calendar days of plan approval): every backend operation and event, the evaluation dataset, business tests, 4 of 8 pages, reset, verifier report, connected trace, coverage report; the rest listed.
  - **M3** (weeks 3-4): the other 4 pages with sequences, reference comparison, read-through, reproduction, evidence index.
  - **Duration** 4 weeks.
  - **Dependencies:** runtime 1.6.0, Mail and Calendar 1.3.0, Files and Contacts 1.0.0 on `main` (25d5597); no infrastructure release awaited; drafting uses the author's LLM API access.

> [!NOTE]
> **Platform dependency** (owner: Infra): nothing runs App publishers after `env.apply_event`; Task runs need the runner (issue #135, need 1) to call `src/publisher.cjs`, and until then scenario scripts do, as `examples/connected.cjs` does; without either no notice reaches Mail, which no v1 workflow requires.

- **Resources and total effort (required):** 18-23.5 person-days, the sum of the table's rows.
  - One-time LLM drafting of 250,000-350,000 words, about USD 10-40, model ID and prompts recorded; nothing else paid.
  - Node.js 18+ (22 for capture), Chromium via Playwright 1.56.1, no GPU; source data up to 6 MB, seed under 4 MB, no media.
- **Scope boundary and open questions (required):** One account holder, a member (not administrator) of one organization.
  - **Excluded or deferred:**
    - live meetings (joining, audio, video, screen sharing, live chat, waiting-room admission, breakout rooms, polls)
    - media (metadata only; no audio clips in v1)
    - local recordings
    - creating recurring meetings or changing a series' pattern (series stay explicit occurrences)
    - webinars and registration
    - editing transcripts or summaries
    - manual summary sharing
    - deleting single recording files
    - personal meeting ID, dial-in, room systems
    - administration beyond the seeded policy and `quorumble.org.updated`
    - meeting ID expiry
    - non-English transcripts
  - **Intentional differences from the reference**, recorded with the screenshots:
    - Shared with me lists received recordings (the reference emails a link)
    - attended meetings appear in history
    - refused joins and accesses and never-started occurrences are evaluator history
    - the host sees the log of invitation, update and cancellation emails sent to invitees (the reference shows none)
    - auto-delete uses exact instants, not a daily batch
  - **Invented rules** (join-check order, the 0.60 mark, restore grace, `actor` list) are confirmed in design review.
  - **Open:**
    - whether Infra runs publishers from the Task runner or another path (Infra decides; scenario scripts meanwhile)
    - whether whole-JSON persistence suits the seed (Core rewrites `data` and `initial_data`, about 8 MB for a 4 MB seed; measured in M2; above 1 s per call, older transcripts move to source data)
    - invitations to invitees' bound Mail accounts (future)
- **License and external dependencies (required):** Code MIT; synthetic data, including LLM-drafted text, CC0 1.0 with provenance in `contribution/dataset.json` (the model's terms must allow CC0); public facts keep their source records, AMI statistics their CC BY 4.0 attribution; no third-party text, assets, logos or trademarks in the package; the reference is named only in §1 and the README; reference screenshots are PR attachments with URL and date, outside the MIT and CC0 grants; addresses and links use `.example`.
  - No external service at run time; clock and events are platform-driven.

Implementation and validation links follow in this PR after plan approval; substantial scope changes return to design review.
