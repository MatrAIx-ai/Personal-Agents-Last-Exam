# Environment Track proposal

## 1. App and domains

**Authors / GitHub handles (required):** Xiaojian Chen ([@Jerry391](https://github.com/Jerry391))

**Name:** ParleyHouse language school classes

**Primary domain (required):** Learning & research

**Secondary domains (optional):** Social & communities

**Reference app or website / URL (required):** Berlitz (https://www.berlitz.com/), the only reference product. Verified public pages on 2026-12-06: [home](https://www.berlitz.com/), [proficiency levels](https://www.berlitz.com/about/proficiency-levels), and [language centers](https://www.berlitz.com/language-centers). These pages ground the course finder, level ladder and campus list. Account-gated reference screens are marked N/A for screenshot pairs: placement result, enrolment checkout, timetable change and progress report each have a public-page pair where available and an explicit N/A sign-in pair, with the ParleyHouse screen specified from the public level/course structure instead.

**Duplicate check (2026-12-06):** Repository PR and proposal-list searches for "language school" returned no matching proposal; "language" returned the nearest work. [Language Study Workspace #51](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/51) is self-study vocabulary/reading, not placement into taught group classes. [Cadence #15](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/15) is a studio-class marketplace without language levels or placement. [SimmerClass #456](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/456) is cooking classes. ParleyHouse differs by CEFR-style placement, cohort progression, make-up lessons and waitlist offers.

## 2. What you plan to build

**✍️ Your answer (required):** ParleyHouse is a fictional, resettable language school where a person takes a placement check, joins a levelled group class, moves a lesson, accepts a waitlist place, and tracks progress toward the next level. All people, campuses, teachers, prices and records are fictional; no real enrolment or payment occurs.

One shared state store drives the web GUI and MCP tools, so a GUI action and a tool call cannot diverge. Core entities: Person, Campus, Course, Section, Placement, Enrolment, Lesson, WaitlistEntry, ProgressNote and Notification. Every mutation carries an idempotency key; a retry with the same key returns the original result, while a changed payload with a reused key is rejected.

| Workflow | Success transition | Error / missing-data transition | Modify / cancel |
|---|---|---|---|
| Placement and enrolment | `unplaced -> placed -> enrolled` when level, section and seat agree | Missing placement, full section or level mismatch leaves state unchanged and names the missing fact | Change section before term start; cancel releases the seat and promotes the waitlist |
| Move a lesson | `booked -> moved` with a make-up credit consumed once | No credit, teacher clash or past lesson is refused with the reason shown | Move again within policy; cancel returns the credit only inside the notice window |
| Waitlist offer | `waiting -> offered -> enrolled` before the offer deadline | Expired or declined offer passes to the next person; missing contact preference blocks the offer, not the queue place | Decline keeps or removes the queue place as chosen; withdraw cancels the entry |
| Progress and renewal | `in_progress -> level_complete -> renewed` after the teacher note is present | Missing assessment keeps renewal pending and lists what is absent | Change target level; cancel renewal without deleting completed progress |

**Two-learner paired holds and transfers (motivating task #567):** A delegate may hold two seats for two learners as one atomic paired hold: both seats are held or neither is, and the learners keep separate tuition balances throughout. An atomic move/transfer of the pair checks both destination seats and both balances before charging either learner; if the second seat (or either balance check) fails, nothing is charged, no seat moves, and the original holds stay intact. A solo waitlist offer to one learner can expire on its own: expiry changes only that offer to `expired` and moves neither paired seat and neither balance. Attendance is recorded per learner by room and table within a section, so a task can verify the two learners actually sat together. Planned field alignment for the hold/transfer API: a paired hold carries `paired_hold_id`, `section_id`, `delegate_person_id`, `learner_ids` (exactly two), `seats` (one `{learner_id, seat_id, room_id, table_id}` per learner), `tuition_balance_ids` (one per learner, never merged), `status`, `expires_at`, `expected_version` and `request_id`; a transfer carries `transfer_id`, `paired_hold_id`, `from_section_id`, `to_section_id`, the two destination `seats`, and per-learner `charges` (`{learner_id, tuition_balance_id, amount}`), applied all-or-nothing under the same `expected_version`/`request_id` idempotency rule as every other mutation; a waitlist offer carries `offer_id`, `learner_id`, nullable `paired_hold_id`, `section_id`, `status` and `expires_at`; an attendance record carries `section_id`, `lesson_id`, `learner_id`, `room_id`, `table_id` and `present`. Validation covers: paired hold with only one seat available (neither held), transfer losing the second seat (neither balance charged), solo offer expiry leaving both seats and both balances unchanged, and room/table attendance readback for the pair.

**Split tables, solo offers and seat history (motivating task #567):**

- **One table split across two rooms.** A table is identified by room and number together. When the school moves part of a table to another room, `parleyhouse.table.split` (an incoming school event) gives every affected seat its new `room_id`; the `table_id` label may stay the same. Each seat's `room_id` is what the hold, transfer and attendance records return, so two learners with the same table number in different rooms do not count as seated together.
- **Solo offer, accepted.** Accepting releases only that learner's old seat, in the same commit that gives the learner the offered seat. The partner's seat and tuition balance do not change, and the paired hold becomes `partial` with the partner as its one remaining learner.
- **Solo offer, declined or expired.** Both held seats, the paired hold and both balances stay exactly as they were; only the offer changes to `declined` or `expired`.
- **Transfer history.** Each accepted offer and each transfer appends one history entry with `released_seats` and `assigned_seats` (`{learner_id, seat_id, room_id, table_id}`), the time and the `request_id`. A decline or an expiry appends an entry whose `released_seats` is empty.

| Case | Expected state | Error or control |
|---|---|---|
| Split with an active paired hold | Both seats keep their learners and show their new `room_id` | A split that names a seat outside the table is refused and changes nothing |
| Solo offer accepted | One old seat released, one seat assigned, `released_seats` lists exactly that seat | A retry with the same `request_id` returns the first result and releases nothing more |
| Solo offer declined or expired | Both holds unchanged, `released_seats` empty | Accepting after `expires_at` returns `offer_expired` |

Seeded accounts, each with a reason to exist and example tasks:

- Maya Chen (`person_id: person_maya_chen`) is preparing Spanish for travel: place her, enrol her in an evening section, then move one lesson around a work trip.
- Jonas Weber (`person_id: person_jonas_weber`) needs German for a new job: compare sections against his level and accept a waitlist offer before it expires.
- Priya Nair (`person_id: person_priya_nair`) is guardian for a teenager learning French: check progress, renew only if the assessment is present, and cancel a make-up lesson correctly.

**GUI evidence plan:** For each workflow, capture an ordered reference/implementation screenshot pair from the verified public Berlitz pages above, or mark the reference side N/A (sign-in) as listed in section 1, plus the resulting ParleyHouse state. A control sweep exercises every button, filter, form field, dialog and empty/error state; the sweep fails if any control changes state outside the one shared store.

**Assets:** Real photographs only; no generated imagery. Each asset records source, licence and access date in the build manifest.

| Asset | Use | Source | Licence | Accessed |
|---|---|---|---|---|
| Professor lecturing | Course hero | https://unsplash.com/photos/professor-lectures-to-students-in-a-classroom-setting-RDf6Cvns88Q | Unsplash License | 2026-12-06 |
| Students in a classroom | Section cards | https://unsplash.com/photos/a-group-of-students-in-a-classroom-RHqKnRACsqs | Unsplash License | 2026-12-06 |
| Scrabble tiles spelling learn languages | Placement page | https://unsplash.com/photos/a-wooden-table-topped-with-scrabble-tiles-spelling-learn-languages-9N3EhXcacuo | Unsplash License | 2026-12-06 |
| Icons and type | Navigation and text | Original inline SVG icons; system font stack | MIT (project code); no third-party font files | 2026-12-06 |

**Dataset:** Dated records span 2025-01-01 through 2026-12-31 and load through the public Core APIs (Core API 1.2.0) from a versioned `dataset.json`; no private database access. A month-by-month report lists counts by source and provenance label, with gaps named. Real anchor, labelled `[real anchor]`: the public Berlitz pages counted on 2026-12-06 for the November 2026 anchor window list 5 US language centers and proficiency levels 1-10. Synthetic completion, labelled `[synthetic]`: 4 fictional campuses and 37 sections in November 2026, with monthly enrolments varying irregularly (for example 118-342 across months, term-time peaks and holiday dips). Counts are not a fixed ratio of the anchor and are not identical month to month; older history that cannot be sourced publicly is synthetic and labelled as such.

## 3. Potential app connections

**Required connection:** Mail 1.3.0 (`examples/apps/mail`), pinned. ParleyHouse runs only with Mail present, for exactly-once notifications: placement result, enrolment confirmed, lesson moved/cancelled, waitlist offer and renewal due.

### Integration details

Incoming notifications are school-to-person messages delivered to Mail. Agent-initiated results are different: when the agent enrols, moves or cancels, the result returns synchronously in ParleyHouse and is shown in the GUI/tool response; it is not counted as an incoming Mail message, and any receipt copy is labelled as an agent result. Each incoming envelope validates against `urn:pale:email-message:2`:

```json
{
  "specversion": "1.0",
  "id": "msg_parleyhouse_20261115_001",
  "source": "urn:pale:app:parleyhouse",
  "type": "org.pale.mail.notification.v1",
  "time": "2026-11-15T16:00:00Z",
  "datacontenttype": "application/json",
  "dataschema": "urn:pale:email-payload:1",
  "recipient": {"kind": "person_ref", "id": "person_maya_chen"},
  "data": {
    "channel": "channel.email",
    "subject": "Your Spanish placement result",
    "body": "Maya Chen, your placement is level 4. An evening section has a seat."
  }
}
```

The named `person_id` in section 2 must equal `recipient.id`. Delivery is exactly once by envelope `id`: a retry re-sends the same `id`, Mail deduplicates it, and a second notification about the same event uses a new `id` only when the underlying state changed.

## 4. Construction plan and effort

Work is sequential: data and state first, then GUI, then Mail, then validation. Estimates are person-days and are not parallelised.

| Work | Effort (person-days) |
|---|---|
| Web/app: course finder, placement, enrolment, timetable, progress | 6-8 |
| Data/image: dataset build, month report, asset manifest | 2-3 |
| Synthetic accounts and history completion | 3-4 |
| App integrations: Mail 1.3.0 notifications and dedupe | 2-3 |
| Validation/reset: control sweep, screenshot pairs, reset checks | 3-4 |

**Milestones:** (1) state model and dataset load through public Core APIs; (2) GUI workflows on the one shared store; (3) Mail notifications with exactly-once retry; (4) screenshot pairs, control sweep and reset evidence.

**Resources total:** 16-22 person-days, sequential.

**Scope boundary:** One fictional school, group classes only. No real Berlitz branding, accounts, payments, certificates or external messaging; private tutoring and exam booking are out of scope.

**License:** MIT for project code; photographs remain under the Unsplash License as listed above.
