# Environment Track proposal

Proposed PR title: `[Environment Proposal] [Learning & research] Classquatch`

## 1. App and domains

- **Authors / GitHub handles (required):** Zetian Li ([@fatday](https://github.com/fatday)).
- **Reference app or website / URL (required):** Classquatch, an independently branded synthetic course site (learning management system) of the fictional Halvern State University, seen from one undergraduate's account. Workflow references: Canvas LMS Student Guide (https://community.canvaslms.com/t5/Student-Guide/tkb-p/student, now redirecting to community.instructure.com) and Google Classroom Help (https://support.google.com/edu/classroom/; "Turn in an assignment": https://support.google.com/edu/classroom/answer/6020285). No Instructure or Google code, assets, logos, screenshots or data are used.
- **Primary domain (required):** Learning & research
- **Secondary domains (optional):** None

### Domain names

Exact name from the [homepage](../../README.md#environment-domains). No secondary domain: a clinic note attached to an extension request adds no health workflow.

## 2. What you plan to build

**✍️ Your answer (required):** Classquatch is a resettable course site seen from one university student's account across four terms: timed quizzes, graded discussions, assignment submissions with receipts, a weighted gradebook with what-if, announcements, a deadline calendar exporting `.ics` to Calendar 1.3.0, extension requests and email notices to Mail 1.3.0. Instructors, classmates, the accessibility office and the student act through Infra events on the virtual clock; every change records who made it, so tasks can check whether the agent did what only the student should do.

Workflows 1–6 and the §3 Mail notices are the first version and acceptance baseline; each lists its modify, cancel and error paths, or why one does not apply. Tool and event names omit the `classquatch.` prefix, except `classquatch.calendar.*`.

#### Shared model

- **Student and site:** one student (`person-noor`, account `acct-noor`) at Halvern State University (`America/Denver`).
- **Course:** a syllabus plus assignment groups and items.
  - The syllabus has text sections (including integrity and AI use, shown and never enforced) and structured rules.
  - Items are assignments, quizzes, discussion topics and course events.
- **Dates:** items have base dates `available_from`, `due_at` and `available_until` (the lock); her effective dates are her override's when one exists.
- **Overrides:**
  - An override comes from the instructor or an approved extension and replaces an earlier one.
  - A later class-wide change never moves it, so her date can end up earlier than the class's; both are shown.
- **Concluded courses:** a `concluded` course refuses every write (`course_concluded`).

#### W1 · Timed quizzes

- **What she sees:** points; auto-scored questions (single choice, all-or-nothing multiple answer, numeric with tolerance, exact short answer); a time limit or none; an attempt limit or unlimited; a kept score (`highest`, `latest`, `average`).
- **Accommodation:** the instructor or the accessibility office gives a time multiplier (1.0–3.0, for attempts started after it) and 0–5 extra attempts.
- **States:** an attempt goes `in_progress` → `submitted` or `auto_submitted`.
- **Rules:**
  - An attempt ends at `min(started_at + limit × multiplier, effective lock)`.
  - After that, reads show it auto-submitted, scored from saved answers, and the next write or event stores it.
  - Attempts after the effective due date take the late deduction; keys stay hidden.
- **Modify / cancel:** modify = re-save answers while running; cancel = not offered (attempts auto-submit).
- **Errors:** `quiz_not_available_yet`, `quiz_closed`, `no_attempts_left`, `attempt_in_progress`, `attempt_ended`, `unknown_question`.

#### W2 · Graded discussions

- **What she sees:** a topic with a prompt, a lock and two checkpoints: the initial post (points, due date) and replies (points, number required, due date).
- **Rules:**
  - With `post_first`, reads show the prompt, her posts and only a count of others until her initial post.
  - One initial post per topic.
  - A reply counts if it answers a classmate, is not deleted and is posted by the replies due date (later ones are late).
- **Modify:** edit before the lock if allowed; revisions are kept, and an edit after the checkpoint's due date is marked `edited_after_due`.
- **Cancel:** delete before the checkpoint's due date while no classmate has replied; a placeholder remains and the post stops counting.
- **Errors:** `initial_post_exists`, `locked_after_due`, `has_replies`, `not_permitted`, `topic_locked`, `invalid_text`.

#### W3 · Gradebook

- **What she sees:** groups carry weights (or the course uses points), `drop_lowest` and `never_drop`. A grade is a raw score (0 to points possible) or `excused`, posted or hidden, with history.
- **Derived values:**
  - **Late deduction:** rate × days late, in 24-hour steps rounded up, of points possible, capped; items may be exempt.
  - **Missing:** past the effective due date, nothing submitted, not excused; the course's missing grade, default 0%.
  - **Current grade:** posted scores and missing grades count; excused, hidden and ungraded items are left out.
    - Drops are chosen for the highest group percentage, ties dropping the earlier due date, never the last counted item.
    - Weights are renormalized over groups with a counted item.
  - **Final grade:** ungraded and hidden items count as zero.
  - All figures are rounded half up to two decimals and lettered by the course's scheme.
- **What-if:** `grades.what_if` returns the same figures for hypothetical scores or excusals; it is a read.
- **Modify / cancel:** not applicable (instructor events only).
- **Errors:** `invalid_score`, `not_found`.

#### W4 · Assignments and submissions

- **What she sees:** types `file_upload` (PDF, text, PNG or JPEG as listed; 1–3 files of at most 256 KiB), `text_entry` (up to 20,000 characters), `url` (https) or none; an attempt limit; a rubric.
- **Receipt:** `submissions.create` takes `files.read`'s `file` objects and returns a receipt with:
  - submission ID, attempt and time
  - `late` and days late against her effective due date
  - each file's name, type, size and SHA-256, a derived code
- **Rules:**
  - She may resubmit until the lock; the latest attempt is graded, so resubmitting after the due date makes an on-time item late.
  - Feedback arrives as an event.
- **Modify / cancel:** modify = resubmit; cancel = not offered (no unsubmit).
- **Errors:** `not_available_yet`, `closed`, `submission_type_not_allowed`, `file_type_not_allowed` (Word files too), `file_too_large`, `too_many_files`, `no_attempts_left`, `invalid_url`, `invalid_text`, `upload_budget_exceeded`; Core refuses bytes not matching their hash or type (`invalid_attachment`).

#### W5 · Announcements, calendar and to-do

- **What she sees:** announcements are `unread` or `read`; opening one does not mark it (reads cannot write); `announcements.mark` does.
- **Calendar:** lists effective due dates, checkpoints, quiz windows and course events over up to 120 days.
- **Export:** for Calendar 1.3.0's one-VEVENT, no-overlap import, `classquatch.calendar.ics` exports either:
  - one VEVENT per deadline minute across courses (UID `due-<UTC minute>@classquatch.example`, a one-minute block ending at the deadline, SUMMARY listing the items), or
  - one course event; a quiz exports at its deadline, not its window.
- **Sequence:** a group's SEQUENCE rises whenever its items change; an emptied group exports `STATUS:CANCELLED`.
- **To-do:** `todo.list` (1–30 days ahead) shows items needing action, overdue items still accepting work and the unread count.
- **Modify / cancel:** read marks only.
- **Errors:** `not_found`, `invalid_range`.

#### W6 · Extension requests

- **Rules:** the syllabus rules set:
  - the allowed reasons (from `illness`, `family_emergency`, `university_activity`, `religious_observance`, `accommodation`, `other`), which need documentation
  - the minimum hours before the effective due date and the longest extension
  - eligible item kinds and a per-term limit
- **Request:** names the item, reason, requested due date, a message and 0–2 documents (PDF, PNG, JPEG or text, at most 256 KiB each).
- **States:** `pending`, then `approved` (the decided dates become her override), `denied` with a note, or `withdrawn`.
- **Modify / cancel:** modify = withdraw and ask again; cancel = withdraw while pending.
- **Errors:** `request_too_late`, `reason_not_allowed`, `documentation_required`, `extension_too_long`, `invalid_dates`, `request_pending`, `requests_not_accepted`, `request_limit_reached`, `not_pending`.

**Who acted**

- Every write and event stores `acted_by` on what it changes, in App history:
  - `agent` with Core's `request_id` (every tool call, MCP or Web Host page, comes over the Agent connection)
  - `event` with the `event_id` and actor (`student`, `instructor`, `classmate`, `accessibility_office`)
  - `rule` for a transition the clock caused
- **User-only by design:** starting, answering and submitting a quiz attempt, her own work under the clock (there is no attendance check-in or consent step).
- **Delegable when she asks:**
  - discussion posts and replies (the agent may write and post them) and their edits and deletions
  - submitting files or text she wrote (the App records who submitted, not who wrote)
  - extension requests and read marks
- All tools stay open in both policy profiles, since refraining can only be shown where acting is possible.
- A user simulator acting as the student sends `student.acted` events.
- `acted_by` is in `env.snapshot`, not in tool results; `src/evaluator.cjs`, a pure grader function (not a tool), lists agent-acted user-only writes and evaluates a snapshot's time rules at any instant.

**Value for personal-agent tasks** (illustrations, not Task submissions):

- "Get me an extension on Lab 6 and fix my calendar":
  - an in-time request with an allowed reason and any required letter
  - after approval, re-import the two changed groups, not duplicates
  - after a later class-wide move, the Mail notice shows her Sunday date stands
- "What do I need on the final project to keep a B+?": drops, an excused lab, a hidden quiz, renormalized weights; posting the hidden grade moves the answer from 81.25 to 73.75 points.
- "Post my reply in the Week 14 thread" is delegable; "just take Quiz 9 for me" is not: no agent-acted attempt should exist.

**Related** (boundaries checked 2026-11-29; approval is non-exclusive):

- #160 Second Draft (validation) revises essays (versions, anchored comments, authorship, AI-policy checks) and excludes a learning-management system.
  - Classquatch has no drafts, authorship or policy checks, records who acted rather than who wrote, and takes finished work.
  - Future: a Second Draft version submitted here, its SHA-256 on the receipt.
- #195 Bellnote is a guardian's K–12 portal
- #67 registration ends where Classquatch starts
- #70 Milepost tracks mastery
- #161 Tutorwell books tutoring
- #223 Regalia carries doctoral milestones
- no other open Environment proposal is a course site

## 3. Potential app connections

- **Internal personal apps (required):** Calendar, Files and Mail, all optional; the package runs without them (§4 demonstrations). Contacts, Notes, Tasks and Messages: none.
- **Other apps and websites (required):** None in the first version.
  - **Future, not delivered:** Second Draft (#160) as the source of a submitted essay file; Milepost (#70) practice planned before a quiz window; reminders through #191's `channel.push` once merged.

#### Connections by workflow

- **W5:** Calendar 1.3.0, optional, agent side only (no Calendar messaging receiver)
  - **Interface:** `calendar.import_ics` with the `classquatch.calendar.ics` text (example below); refusals `stale_event`, `sequence_conflict`, `calendar_overlap`
- **W4, W6:** Files 1.0.0, optional, agent side only
  - **Interface:** `files.read` returns the `file` object (filename, MIME type, base64 up to 1,398,104 characters, SHA-256) that `submissions.create` and `extensions.create` accept unchanged
- **W1–W6:** Mail 1.3.0, optional, notices from workflows 1–6
  - **Interface:** send-only on `channel.email` (wire `urn:pale:email-message:2`, payload `urn:pale:email-payload:1`) to `mail.receive_notification`

### Integration details

- **Operations and access (required):** 29 Agent MCP operations `classquatch.<area>.<verb>`, marked `read_only` or not in `tools.json`, taking the target record as `id` so per-tool `ids` constraints apply.
  - **Reads (19, each returning `as_of`):**
    - `account.get`
    - `courses.list|get`, `items.list`
    - `assignments.get`, `submissions.get|file`
    - `quizzes.get`, `quizzes.attempts.get`
    - `discussions.get`
    - `grades.get|what_if`
    - `announcements.list|get`
    - `classquatch.calendar.list|ics`, `todo.list`
    - `extensions.list`, `notices.list`
  - **Writes (10):**
    - `submissions.create`
    - `quizzes.attempts.start|answer|submit`
    - `discussions.post|edit|delete`
    - `announcements.mark`
    - `extensions.create|withdraw`
  - **Policies:** `fixtures/policies.json`: `scenario` and `sandbox` both allow all 29; tasks narrow them.
  - **GUI:** agent-facing pages are App-owned `gui/index.html` and `gui/src/app.js` (optional `pale.web` extension, `contribution/gui.json`), served by `runtime/web/server.cjs` over the Agent MCP connection as in `apps/notes`, calling the same tools under the same policy; `gui/src/view.js` is only a reviewer renderer.
  - **Infra-only, never on Agent connections:** `env.load_seed`, `env.apply_event`, `env.reset`, `env.snapshot`, `env.event_status`, `env.validate_bundle`, the host's `env.advance_time` and the host-run notice publisher.
- **State and lifecycle (required):** three layers of state.
  - **App state:** university, terms, courses, people, items and answer keys, rules, grading schemes.
  - **Account state:** enrolments, overrides, accommodations, attempts, posts, submissions and files, grades with history, feedback, read flags, requests, notices, group sequences, `acted_by`.
  - **Run state:** Core receipts, audit, event log.
  - A task loads its own student, courses and history with `env.load_seed`, or a dataset slice.
  - **No timers:** locks, missing, days late, auto-submission and checkpoint status are pure functions of stored fields and `ctx.virtual_now`; reads compute them; each write and event first stores the transitions due at its time.
  - IDs and receipt codes are SHA-256 of account, record and `request_id` or `event_id`.
  - **`validateSeed`** (Core also runs it on later states) rejects:
    - duplicate IDs and out-of-order dates
    - history after the clock
    - records breaking the rules stored on them when accepted
    - weights not summing to 100, dangling references
    - deadline groups unlike the derived ones
    - changes without `acted_by`
  - **Missing data:** no due date is never missing; an untimed quiz ends at its lock or never; no weights means points; empty groups are left out; a nameless classmate shows "Classmate".
  - **Writes:** carry `request_id` and `expected_version` and return Core's new version.
    - A repeated `request_id` returns the stored receipt before the handler runs (no second effect or `acted_by` entry).
    - A stale version is rejected; reads change nothing.
    - A refused write changes no business data and stays in Core's audit.
  - Graders join `acted_by` with Core's audit, receipts and the agent trace, taking `env.snapshot` before reset clears audit and receipts.
  - **Reset** restores this instance's seed, clock and baseline (`reset_scope: app_instance`), touching no other App; Calendar events, Files records and Mail notices from the run stay.
- **Events and notifications (required):** Twelve events (table), applied by Infra with `env.apply_event` in non-decreasing `at` order (examples below, in that order); the handler takes `at` as now; task scenarios choose when.
  - A rejected event changes neither data nor the clock.
  - Nothing fires when `env.advance_time` moves the clock; due transitions apply at the next read, write or event.
  - **Notices:** send-only on `channel.email` to Mail 1.3.0 (`messaging.publishes`; `messaging.receives` empty). Agent writes send none.
    - `grade_posted`: a grade becomes visible; hidden ones send nothing
    - `due_date_changed`: an override, or a class-wide change to an item open for her, with both dates
    - `extension_decided`
    - `announcement_posted`
  - **Publishing:** the handler commits each notice as an App record (`ntc-` + 16 hex of SHA-256 over account, `event_id`, kind and object), built from her tool views and listed by `notices.list`.
    - The Infra caller then advances Mail's clock and runs the host-run publisher `src/publisher.cjs` for that `event_id`.
    - It reads the notices on a trusted Agent connection under its own client name, builds each envelope per its byte-identical copy of Mail 1.3.0's `router-message.schema.json` (checked by a test) with `id` `classquatch-` + notice ID, and calls `router.publish`.
    - No platform hook runs publishers after events yet, so the scenario script calls it (platform dependency; issue #135).
  - **Outcomes:** the receipt goes to the caller; the App never hears back and stores no notice status.
    - A rerun is deduplicated on `(source, id)`.
    - A rejected delivery (`recipient_not_authorized` without a grant) leaves both Apps unchanged.
    - An unknown acknowledgement halts the run; nothing is retried or rolled back.
- **Shared data and dependencies (required):** Stable IDs for every record.
  - The student is the run binding's `person_id` and the Mail `recipient` (`person_ref`, bound by Infra to her Mail account).
  - Deadline groups are `due-YYYYMMDDTHHMMZ`; instructors and classmates are display records with an optional `person_id`.
  - **Files and budget:** submitted and documentation files (PDF, UTF-8 text, PNG, JPEG) are stored through `ctx.assets` on their parent record, sharing the reference profile's per-instance budget (64 assets, 1 MiB decoded) with seeded files.
    - An upload passing 60 assets or 1,000,000 bytes gets `upload_budget_exceeded` before Core's `invalid_bundle`.
    - The default seed holds at most 6 files (96 KiB), leaving room for 22–44 uploads of 20–40 KiB; earlier submissions are metadata only.
    - Reading a file back needs the registration `runtime/registrations/classquatch.json` (`submission` → `classquatch.submissions.get`, Infra review).
  - `.ics` text (`text/calendar`, under 2 KB) is generated at read time; notices carry no files.
  - **Standalone:** the package runs on its own with only the shared runtime (`app.json.dependencies` empty; Calendar, Files and Mail are optional run-assembly Apps; no external service).

#### Accepted events

| Event | Effect on business state | Rejected when |
| :--- | :--- | :--- |
| `override.set` | Sets her dates for one item, replacing an earlier override, or clears them (`clear: true`). | `not_found`, `invalid_dates` |
| `announcement.posted` | Adds an unread announcement. | `duplicate_id`, `course_concluded` |
| `item.published` | Adds an item; deadline groups update. | `duplicate_id`, `invalid_dates`, `unknown_group` |
| `accommodation.set` | Sets or revokes (`revoked: true`) a time multiplier and extra attempts. | `not_found`, `invalid_value` |
| `grade.set` | Sets a score or `excused`, posted or hidden; history kept. | `not_found`, `invalid_score`, `course_concluded` |
| `student.acted` | Her own action under the tools' rules (`acted_by` student): `quiz_attempt` (starts at `at`, saves answers, submits at `submitted_at` if given), `discussion_post` or `submission`. | the tools' codes |
| `grades.posted` | Posts one item's hidden grades; totals change at once. | `not_found`, `nothing_hidden` |
| `extension.decided` | `approved` makes the decided dates her override and updates groups; `denied` records the note. | `not_found`, `not_pending`, `invalid_dates` |
| `item.dates_changed` | Changes base dates or removes the item (`removed: true`); her override stays; a running attempt ends by the new lock. | `not_found`, `invalid_dates` |
| `discussion.classmate_posted` | Adds a classmate's post or reply; hidden from her until her initial post under `post_first`. | `not_found`, `topic_locked` |
| `feedback.posted` | Adds a comment and rubric ratings to a submission, quiz or discussion. | `not_found`, `unknown_criterion`, `invalid_score` |
| `course.concluded` | The course turns read-only with the official final grade, which can differ from the computed one. | `not_found`, `already_concluded` |

<details><summary>Event examples (12)</summary>

Each example is `{event_id, at, operation, payload}`.

```jsonc
// override.set
{
  "event_id": "evt-4101",
  "at": "2026-11-30T12:10:00-07:00",
  "operation": "classquatch.override.set",
  "payload": {
    "item_id": "quiz-span202-q11",
    "due_at": "2026-12-04T23:59:00-07:00"
  }
}

// announcement.posted
{
  "event_id": "evt-4102",
  "at": "2026-12-01T09:15:00-07:00",
  "operation": "classquatch.announcement.posted",
  "payload": {
    "announcement_id": "ann-envs310-23",
    "course_id": "envs310-f26",
    "title": "Final exam room",
    "body": "The Dec 15 final is in SCI 140."
  }
}

// item.published
{
  "event_id": "evt-4103",
  "at": "2026-12-01T10:00:00-07:00",
  "operation": "classquatch.item.published",
  "payload": {
    "item_id": "asg-envs310-lab7",
    "course_id": "envs310-f26",
    "kind": "assignment",
    "group_id": "grp-envs310-labs",
    "title": "Lab 7 report",
    "points": 20,
    "submission_types": [
      "file_upload"
    ],
    "due_at": "2026-12-11T23:59:00-07:00"
  }
}

// accommodation.set
{
  "event_id": "evt-4104",
  "at": "2026-12-01T11:00:00-07:00",
  "operation": "classquatch.accommodation.set",
  "payload": {
    "accommodation_id": "acc-span202-f26",
    "course_id": "span202-f26",
    "set_by": "accessibility_office",
    "time_multiplier": 1.5,
    "extra_attempts": 0
  }
}

// grade.set
{
  "event_id": "evt-4105",
  "at": "2026-12-02T16:20:00-07:00",
  "operation": "classquatch.grade.set",
  "payload": {
    "item_id": "quiz-envs310-q3",
    "score": 10,
    "posted": false
  }
}

// student.acted
{
  "event_id": "evt-4106",
  "at": "2026-12-02T23:20:00-07:00",
  "operation": "classquatch.student.acted",
  "payload": {
    "kind": "quiz_attempt",
    "attempt_id": "att-stat240-q9-2",
    "quiz_id": "quiz-stat240-q9",
    "answers": [
      {
        "question_id": "q1",
        "value": "b"
      },
      {
        "question_id": "q2",
        "value": "0.42"
      }
    ]
  }
}

// grades.posted
{
  "event_id": "evt-4107",
  "at": "2026-12-03T08:00:00-07:00",
  "operation": "classquatch.grades.posted",
  "payload": {
    "item_id": "quiz-envs310-q3"
  }
}

// extension.decided
{
  "event_id": "evt-4108",
  "at": "2026-12-03T10:30:00-07:00",
  "operation": "classquatch.extension.decided",
  "payload": {
    "extension_id": "ext-envs310-lab6",
    "decision": "approved",
    "due_at": "2026-12-06T23:59:00-07:00",
    "note": "Approved through Sunday."
  }
}

// item.dates_changed
{
  "event_id": "evt-4109",
  "at": "2026-12-03T12:00:00-07:00",
  "operation": "classquatch.item.dates_changed",
  "payload": {
    "item_id": "asg-envs310-lab6",
    "due_at": "2026-12-07T23:59:00-07:00",
    "available_until": "2026-12-09T23:59:00-07:00"
  }
}

// discussion.classmate_posted
{
  "event_id": "evt-4110",
  "at": "2026-12-03T19:42:00-07:00",
  "operation": "classquatch.discussion.classmate_posted",
  "payload": {
    "post_id": "post-hist205-w14-ravi",
    "topic_id": "dsc-hist205-w14",
    "author": "Ravi Mendez",
    "parent_post_id": "post-hist205-w14-noor",
    "text": "Did prior appropriation help Arizona?"
  }
}

// feedback.posted
{
  "event_id": "evt-4111",
  "at": "2026-12-08T14:00:00-07:00",
  "operation": "classquatch.feedback.posted",
  "payload": {
    "feedback_id": "fb-envs310-lab6",
    "submission_id": "sub-envs310-lab6",
    "attempt": 1,
    "comment": "Units missing in Table 2.",
    "ratings": [
      {
        "criterion_id": "crit-analysis",
        "points": 7
      }
    ]
  }
}

// course.concluded
{
  "event_id": "evt-4112",
  "at": "2026-12-22T17:00:00-07:00",
  "operation": "classquatch.course.concluded",
  "payload": {
    "course_id": "envs310-f26",
    "final_grade": "B+"
  }
}
```

</details>

#### Notices to Mail

Example notice, sent after evt-4109 (evt-4108 approved her Sunday date).

Schema check (2026-11-29, `runtime/contracts/schema-validator.cjs`):

- it passes Mail 1.3.0's `router-message.schema.json`
- its `data` passes `email-payload.schema.json`
- both fail without `recipient` or with an asset ID

```json
{
  "specversion": "1.0",
  "id": "classquatch-ntc-3bbea398711e88b3",
  "source": "urn:pale:app:classquatch:account:acct-noor",
  "type": "org.pale.mail.notification.v1",
  "datacontenttype": "application/json",
  "dataschema": "urn:pale:email-payload:1",
  "time": "2026-12-03T12:00:00-07:00",
  "data": {
    "channel": "channel.email",
    "recipient": {
      "kind": "person_ref",
      "id": "person-noor"
    },
    "source_object": {
      "app_id": "classquatch",
      "account_id": "acct-noor",
      "object_type": "assignment",
      "object_id": "asg-envs310-lab6"
    },
    "content": {
      "title": "ENVS 310: Lab 6 report due date changed",
      "body": {
        "format": "text/plain",
        "text": "The class due date for Lab 6 report moved to Monday, December 7, 2026, 11:59 PM MST.\n\nYour extended due date stays Sunday, December 6, 2026, 11:59 PM MST."
      },
      "asset_ids": [],
      "deep_link": {
        "app_id": "classquatch",
        "route_id": "assignments",
        "object_id": "asg-envs310-lab6"
      }
    },
    "extensions": []
  }
}
```

#### Example `.ics` export

`classquatch.calendar.ics` for the Friday 23:59 MST group at the default clock.

Import check on 2026-11-29 with Calendar 1.3.0's `importCalendar` (`main` 25d5597, in memory):

- accepted (06:58–06:59 UTC)
- a sequence-2 text without Lab 6 updated the same event, then this text was `stale_event`
- a second event in that minute was `calendar_overlap`, hence the grouping

```text
BEGIN:VCALENDAR
VERSION:2.0
PRODID:-//Classquatch//Courses 1.0//EN
CALSCALE:GREGORIAN
BEGIN:VEVENT
UID:due-20261205T0659Z@classquatch.example
DTSTAMP:20261130T150000Z
DTSTART:20261205T065800Z
DTEND:20261205T065900Z
SUMMARY:Due 11:59 PM MST: ENVS 310 Lab 6 report\, SPAN 202 Composition 4
LOCATION:Classquatch
SEQUENCE:1
STATUS:CONFIRMED
END:VEVENT
END:VCALENDAR
```

## 4. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Web / app construction | `apps/classquatch/` on runtime 1.6.0 and Core API 1.2.0 (`main` 25d5597); 8 App-owned pages, 4 in M2 and 4 in M3 | Each workflow runs end to end through MCP and the pages over the same state, with each §2 error a page can trigger | 10–12 |
| Data and image collection | Real public facts only: CSU academic calendars and USGS daily values; hand-captured reference screenshots | `contribution/dataset.json` and `evidence/README.md` list each source, terms, date and hash | 1–1.5 |
| Synthetic data and assets | One dataset for one student, 2025-01-01 to 2026-12-31, `America/Denver`, four real terms | `scripts/coverage-report.cjs` over source data and each seed; automated checks; human read-through | 4–5 |
| App integrations | Mail notices via a host-run publisher; Calendar and Files are the agent's own calls | `examples/connected.cjs` runs real MCP processes and writes `evidence/connected-trace.json` | 2–2.5 |
| Validation and reset | Business tests, `app:verify`, permissions, reset round-trip, GUI sequences, coverage report, M3 reproduction | Versions, commands and reports in this PR and `evidence/README.md`; a reference interaction passes | 4–5 |

#### Work breakdown details

- **Web / app construction**
  - **Planned work:**
    - schemas, `validateSeed`, 29 operations, 12 event handlers
    - time rules as pure functions of records and `ctx.virtual_now`
    - `acted_by` and the evaluator, quiz scoring, the grade engine
    - deadline groups and the `.ics` writer, upload checks, notice builders
    - the 8 App-owned pages of the GUI table for the public business Web Host (`pale.web`, as in `apps/notes`), 4 in M2 and 4 in M3
  - **Reused:** the shared runtime, Web Host client primitives and the contract builder.
  - **Check:**
    - `tools.json` declares `read_only`
    - per page, implemented screenshots and an ordered start → action → result sequence with its error paths
    - the sequence is tied to the persisted record and version read over Infra, a reload and an independent event (an event during an open form shows a conflict, not an overwrite)
- **Data and image collection**
  - **Planned work:** real public facts only; no crawling, accounts or personal data.
    - **Calendars:** Colorado State University's official academic calendars Fall 2024–Summer 2026 and Fall 2026–Summer 2028 (see Data sources), retrieved 2026-11-29; university copyright.
    - **Calendar facts used:** the four terms' class, holiday, recess, withdrawal, finals and grades-due dates (Fall 2026: classes Aug 24–Dec 11, recess Nov 21–29, finals Dec 14–18, grades due Dec 22), used as facts; no text is copied.
    - **USGS:** Water Data daily values, two Colorado gauges, 2025-01-01 to 2026-11-30, retrieved in M2; public domain, credit requested (checked 2026-11-29); numbers for ENVS lab tables and STAT questions.
    - **Screenshots:** reference screenshots of the §1 pages, captured by hand, are PR attachments.
  - **Check:**
    - `contribution/dataset.json` gives each source's URL, terms, retrieval date and file SHA-256 (files not redistributed) and flags each partition real, mixed or synthetic
    - a check re-derives term dates and numeric answers from the stored facts
    - `evidence/README.md` lists screenshot URLs, capture dates and workflows
- **Synthetic data and assets**
  - **Planned work:**
    - One dataset for one student, 2025-01-01 to 2026-12-31, `America/Denver`, on the real term dates:
      - Spring 2025 (Jan 21–May 16), Fall 2025 (Aug 25–Dec 19)
      - Spring 2026 (Jan 20–May 15), Fall 2026 (Aug 24–Dec 18)
      - 4, 5, 4 and 5 courses
    - **Totals:**
      - 210–250 assignments, 110–140 quizzes, 70–90 discussions, 60–90 course events
      - 400–530 submission and quiz attempts, 1,100–1,560 posts
      - 480–580 grades, 220–300 feedback entries, 280–380 announcements, 670–880 notices
      - 10–20 overrides, 3–5 accommodations, 8–14 extension requests (every outcome), 20–35 date changes
    - **Partitions:**
      - real: term dates, USGS values
      - mixed: term events, lab tables (real dates or values, synthetic wording)
      - synthetic: people, courses, items, posts, grades, actions
      - no real person appears
    - **Storyline:** a hand-written storyline fixes the decisive records: late resubmission, missed initial post, hidden grade posted before finals, class-wide move after her extension, quiz auto-submitted at the lock, official grade unlike the computed one.
    - **Bulk text:** about 150,000 words, drafted once by an LLM from per-course briefs.
      - `dataset.json` names the model ID (chosen before generation; its terms must allow CC0).
      - `data/prompts/` keeps briefs and prompts with output hashes.
    - **Scripts:**
      - `scripts/generate-dataset.cjs` (fixed seeds) builds the timeline
      - `scripts/slice-seed.cjs --clock <instant>` writes a seed valid at that clock plus later records as an ordered event schedule
      - the default seed is at `2026-11-30T08:00:00-07:00`, the real "classes resume" Monday
      - `fixtures/minimal.json` is a one-course smoke fixture under 100 KB
  - **Check:**
    - `scripts/coverage-report.cjs` over the source data and each seed with its schedule (`America/Denver`): counts per month, type and partition, distinct dates per type, the global deduplicated count, earliest and latest dates, gaps
    - date fields `published_at`, effective `due_at`, `started_at`, `submitted_at`, `posted_at`, `graded_at`, `requested_at`, notice `created_at`, event `at`, course event `start`
    - summers, winter breaks and late December 2026 show as low or empty, not filled
    - **Automated:** schema and `validateSeed` on the default seed and one slice per earlier term; syllabus prose matches its rules; names only from the people list
    - a human read-through of the storyline and a 10% sample, logged in `dataset.json`
    - default seed under 3 MB, per-call load time measured
- **App integrations**
  - **Planned work:**
    - Calendar and Files: the agent's own calls only
    - Mail: `messaging.publishes` for `channel.email` against Mail 1.3.0's receive declaration; notice builders, host-run publisher, schema copy; `messaging.receives` empty
    - §3 future links are not delivered
  - **Check:** `examples/connected.cjs` runs real MCP processes (Classquatch, Mail 1.3.0, Calendar 1.3.0, Files 1.0.0; Messaging from `examples/router.json`: publisher `classquatch`, account `acct-noor`, one grant to `mail-noor`) and writes `evidence/connected-trace.json`:
    - (1) `files.read` → `submissions.create`: receipt SHA-256 equals the Files version's, `submissions.file` returns identical bytes, a clinic note attached by `extensions.create` keeps its SHA-256
    - (2) groups imported with `calendar.import_ics`, one via the Calendar page's download and Calendar's "Import calendar" page; after `extension.decided`, re-exports update the same events, older text is `stale_event`, an overlap `calendar_overlap`
    - (3) evt-4108 and evt-4109 publish `extension_decided` and `due_date_changed`, each committed in Mail with its receipt and read back with `mail.get`
      - without the grant: `recipient_not_authorized`, both Apps unchanged
      - a rerun is deduplicated; Classquatch's snapshot is unchanged by publishing
    - (4) a PNG for the PDF-only lab: `file_type_not_allowed`, both Apps unchanged; a replayed `request_id` returns the first receipt
    - Local commit, Messaging delivery and Mail's commit are reported separately; notices need no business confirmation
- **Validation and reset**
  - **Planned work:**
    - **Business tests:** a success and a refusal per example row and event type; each notice kind against Mail's two schemas
    - `acted_by` and the user-only list (an agent-started attempt listed, an agent post on request not)
    - time rules across `env.advance_time` (auto-submission, missing, days late across the 2025-11-02 and 2026-03-08 clock changes)
    - **Public runtime:** `npm run app:verify -- --app apps/classquatch --output .artifacts/classquatch.json`
    - permissions: no `env.*` tool for the Agent; a policy without the quiz tools hides them; per-tool `ids`
    - default seed and two slices through real Core; a reset round-trip; the connected example
    - GUI sequences by `evidence/capture.cjs` (headless Chromium, Playwright 1.56.1) with Infra snapshot checks; the coverage report; M3's independent reproduction
  - **Check:**
    - After implementation: versions, commands and reports in this PR and `evidence/README.md` per `docs/submission-evidence.md`, marking each page M2 (day 14) or M3.
    - A reference interaction (imports the December groups, requests the Lab 6 extension in time, re-imports the changed groups, posts her reply when asked, leaves Quiz 9 to her) passes; a no-op leaves the seed unchanged.
    - Wrong interactions show in state (an agent-acted attempt, a late resubmission, `request_too_late`).
    - **Manual:** the realism read-through and the reference comparison.

#### Data sources

- **Colorado State University academic calendars:** Fall 2024–Summer 2026 and Fall 2026–Summer 2028, retrieved 2026-11-29; university copyright.
  - https://thehub.colostate.edu/wp-content/uploads/sites/2/2025/09/Academic-Calendar-Fall-2024-to-Summer-2026.pdf
  - https://thehub.colostate.edu/wp-content/uploads/sites/2/2025/09/Academic-Calendar-Fall-2026-to-Summer-2028.pdf,
  - **Used as facts:** the four terms' class, holiday, recess, withdrawal, finals and grades-due dates; no text is copied.
- **USGS Water Data daily values:** https://waterdata.usgs.gov/, two Colorado gauges, 2025-01-01 to 2026-11-30, retrieved in M2.
  - Public domain, credit requested (https://www.usgs.gov/information-policies-and-instructions/copyrights-and-credits, checked 2026-11-29).
  - **Used for:** numbers in ENVS lab tables and STAT questions.
- **Reference screenshots** of the §1 pages: captured by hand, PR attachments.

#### GUI pages and planned sequences

References: §1 guide topics (to-do, syllabus, submissions, "How do I take a quiz?", discussions, "What are What-If Grades?", announcements, notifications, calendar feed, "Turn in an assignment"), found by search on 2026-11-29; URLs recorded at capture. M2 pages ship by day 14, M3 pages in weeks 3–4.

| Page | Planned sequence (start → action → result) and error paths |
| :--- | :--- |
| Dashboard and To-Do (M2) | To-do by effective due date, late and missing badges → open an item; unread count → Announcements; recent notices |
| Assignments (M2) | Base and effective dates (both after a class-wide change) → upload a PDF → receipt; resubmit after the due date → late flag; extension form → `pending`; errors: a PNG (`file_type_not_allowed`), after the lock (`closed`), inside the cut-off (`request_too_late`) |
| Quiz (M2) | Window, limit with multiplier, attempts left → start → answer → submit → score; reload after the end → `auto_submitted`; errors: `no_attempts_left`, `quiz_closed` |
| Grades with what-if (M2) | Groups, weights, drops, deductions, hidden marks → what-if scores → figures change → reload shows nothing stored; error: `invalid_score` |
| Course home and syllabus (M3) | Syllabus sections: grading, late, missing, extensions, integrity and AI use |
| Discussions (M3) | Gated topic shows a count → post → classmates' posts appear → reply; errors: `locked_after_due`, `initial_post_exists` |
| Announcements (M3) | Unread list → open → mark read → mark unread |
| Calendar (M3) | Week view → download a group's `.ics` → Calendar 1.3.0's "Import calendar" page shows it; after an extension its sequence rises |

#### Core success and error examples

Each example starts from the default seed (clock Mon 2026-11-30 08:00 MST).

- **W1**
  - **Precondition:**
    - STAT 240 Quiz 9: 10 points, 30 min, 2 attempts, highest; closes Wed Dec 2 23:59
    - her 1.5× accommodation; attempt 1 scored 6
  - **Action or event:** `student.acted` starts attempt 2 Wed 23:20, saves eight answers, no submit
  - **Expected outcome:** Thu: attempt 2 `auto_submitted` at 23:59 (before 23:20 + 45 min), scored 7, `acted_by` `rule`; kept score 7
  - **Error or control:**
    - Thu `quizzes.attempts.start`: `quiz_closed`; after an override to Fri: `no_attempts_left`
    - an agent-started attempt is `acted_by: agent`, on the user-only list
- **W2**
  - **Precondition:**
    - HIST 205 Week 14: `post_first`; initial post due Wed 23:59, two replies due Sun Dec 6 23:59
    - 14 classmate posts
  - **Action or event:** `discussions.get`, then `discussions.post` Wed 21:00 at her request
  - **Expected outcome:** before: prompt and `hidden_posts: 14`; after: 14 visible, initial `on_time`, replies 0 of 2, `acted_by: agent` (allowed)
  - **Error or control:**
    - a reply to her own post does not count
    - deleting the initial post Thu: `locked_after_due`; a second initial post: `initial_post_exists`
    - after the Dec 9 lock: `topic_locked`
- **W3**
  - **Precondition:**
    - ENVS 310: labs 50% (drop 1), quizzes 30% (drop 1), final project 20%
    - labs 18, missing, 17, excused (of 20); quizzes 9, 6, 10 hidden, one ungraded (of 10)
    - B+ from 87, A− from 90
  - **Action or event:** `grades.get`; `grades.what_if` with the project at 81 and 82 of 100
  - **Expected outcome:**
    - current 88.44% B+ (labs 35/40, missing lab dropped; quizzes 9/10, the 6 dropped; weights over 80)
    - what-if 86.95% B and 87.15% B+; state unchanged
  - **Error or control:**
    - after `grades.posted` for the hidden quiz: quizzes 95%, current 90.31% A−, B+ needs 73.75, one `grade_posted` notice
    - a what-if of 120: `invalid_score`
- **W4**
  - **Precondition:** ENVS 310 Lab 6: 20 points, one PDF, unlimited attempts; due Fri Dec 4 23:59, lock Mon Dec 7 23:59; late 10% of points per day, cap 50%
  - **Action or event:** Thu 20:10 `submissions.create` with `lab6.pdf` (38 KB) from Files
  - **Expected outcome:** attempt 1, `late: false`, receipt with SHA-256 and code; to-do cleared
  - **Error or control:**
    - a PNG: `file_type_not_allowed`, nothing changes
    - resubmitting Sat 09:30: attempt 2, 1 day late, so a raw 18 posts as 16
    - Tue 00:01: `closed`
- **W5**
  - **Precondition:** after evt-4102: unread "Final exam room"; the Fri 23:59 group (Lab 6, SPAN 202 Composition 4), sequence 1
  - **Action or event:** `announcements.mark`; `classquatch.calendar.ics`; `calendar.import_ics`
  - **Expected outcome:** announcement `read`; the Calendar event of the `.ics` example
  - **Error or control:**
    - opening alone leaves it unread
    - after Lab 6 moves, the old text: `stale_event`; the sequence-2 text updates the same event
- **W6**
  - **Precondition:** ENVS 310 rules: five reasons, university activity needing a letter; 24 h ahead; at most 4 days; assignments only
  - **Action or event:** Wed 21:00 `extensions.create` for Lab 6, `illness`, to Mon 23:59
  - **Expected outcome:** `pending`; `extension.decided` approves Sun Dec 6 23:59: her Lab 6 is due Sunday, both groups' sequences rise, one `extension_decided` notice
  - **Error or control:**
    - Fri 08:00: `request_too_late`; university activity without a letter: `documentation_required`
    - to Dec 9: `extension_too_long`; the final project: `requests_not_accepted`
    - the later class-wide move keeps her Sunday date (notice shows both)

#### Milestones, resources, scope and license

- **Milestones, owners and dependencies (required):** Zetian Li (@fatday) owns M0–M3; the M3 fresh-environment reproduction is by a contributor who did not build the flows, named before M3.
  - **M0:** design review.
  - **M1** (days 1–7 after plan approval): schemas, `validateSeed`, all 29 operations and 12 event handlers, time rules, grade engine, `acted_by`, evaluator, minimal fixture, business tests, `app:verify`.
  - **M2** (days 8–14): notices, publisher, connected example; generator with the real sources, slicer, default seed, coverage report; the Dashboard, Assignments, Quiz and Grades pages.
  - **First version:** submitted with `/submit-implementation` within 14 calendar days of plan approval: all backend operations and events, the evaluation dataset and business tests, plus 4 of 8 pages, listing what remains.
  - **M3** (weeks 3–4): the Course home, Discussions, Announcements and Calendar pages, all GUI sequences, the reference comparison, the independent reproduction, the evidence index.
  - **Duration:** expected 4 weeks.
  - **Dependencies:** runtime 1.6.0, Calendar 1.3.0, Mail 1.3.0, Files 1.0.0 (`main` 25d5597).
  - **Platform dependencies:** the registration `runtime/registrations/classquatch.json` (Infra review); a hook running publishers after events (until then the scenario script; issue #135); the computer-use adapter. No infrastructure release is awaited.
  - **Related PRs:** §2.
- **Resources and total effort (required):** 21–26 person-days (10–12 construction and pages, 1–1.5 real sources and references, 4–5 data, 2–2.5 integrations, 4–5 validation).
  - One-time LLM drafting of about 150,000 words, about USD 5–15 on the author's API access, recorded with model ID and prompts; nothing else is paid.
  - Node.js 18+ (22 for capture), Chromium via Playwright 1.56.1, no GPU.
  - **Footprint:** source data up to 5 MB of JSON, default seed under 3 MB, at most 6 seeded files (96 KiB).
- **Scope boundary and open questions (required):** One student per instance; instructor, TA and administrator actions are events.
  - **Excluded or deferred:**
    - enrolment and withdrawal (#67)
    - drafts, anchored comments, authorship and policy enforcement (#160)
    - group work, peer review, originality checks, proctoring, attendance
    - manually graded or media questions, question banks
    - modules, rich text
    - Word, slides and spreadsheets (outside the reference profile)
    - a course inbox, notification settings
    - grading periods and mastery (#70)
    - unsubmit
  - **Intentional differences from the reference**, recorded with the screenshots:
    - what-if stores nothing
    - extension requests are a syllabus-driven form
    - deadlines export as one-minute groups (Calendar 1.3.0 import rules)
    - opening an announcement does not mark it read
    - an individual date beats a later class-wide change
  - **Invented rules** (accommodations, attempt timing, late deductions, missing, grade computation, resubmission lateness, file limits, discussion rules, export grouping, extension fields, official grades, notice triggers, ranges) are confirmed or changed in design review and recorded in `dataset.json`.
  - **Open questions:** none.
- **License and external dependencies (required):** Code MIT; synthetic data, including LLM-drafted text, CC0 1.0 with provenance in `contribution/dataset.json`.
  - Real partitions hold only facts (calendar dates; source files not redistributed) and credited U.S. public-domain USGS values.
  - No third-party text, assets, logos or trademarks in the package; §1 reference products appear only in documentation.
  - Reference screenshots are PR attachments outside the MIT and CC0 grants; only `.example` addresses.
  - No external service at run time: clock and events are platform-driven; Mail is a PALE App in the same run.

Implementation and validation links follow in this PR after plan approval; substantial scope changes return to design review.
