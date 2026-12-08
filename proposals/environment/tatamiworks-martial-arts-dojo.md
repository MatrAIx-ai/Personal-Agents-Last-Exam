# Environment Track proposal

## 1. App and domains

- **Authors / GitHub handles:** Xiaojian Chen (@Jerry391)

- **Reference app or website / URL:** Premier Martial Arts (https://premiermartialarts.com/)

- **Primary domain:** Fitness & wellbeing

- **Secondary domains:** Social & communities

**✍️ Your answer (required):** TatamiWorks is a fictional, resettable martial arts dojo: book trial lessons, join an age- and belt-appropriate class, record attendance, enter a grading, and freeze or cancel membership. Students, instructors, dojos and payments are fictional.

**Reference product (one only):** Premier Martial Arts. Verified public pages on 2026-12-06: [home](https://premiermartialarts.com/), [adult martial arts](https://premiermartialarts.com/adult-martial-arts/), and [kids martial arts](https://premiermartialarts.com/kids-martial-arts/). These ground programme cards, trial booking and age bands. Views one by one. Scored pairs: `tw-programmes` (programme list) to https://premiermartialarts.com/ (captured 2026-12-06); `tw-adult` to https://premiermartialarts.com/adult-martial-arts/ (captured 2026-12-06); `tw-kids` to https://premiermartialarts.com/kids-martial-arts/ (captured 2026-12-06); `tw-trial` (trial booking form state, measured after clicking the home page's trial-booking call to action that opens the trial form) to https://premiermartialarts.com/ (captured 2026-12-06). Member screens N/A with that reason: `tw-timetable` N/A (sign-in), `tw-attendance` N/A (sign-in), `tw-grading` N/A (sign-in), `tw-freeze` N/A (sign-in); justified N/A pairs leave both pair lists and the evidence index (`evidence/README.md`) names membership/attendance/grading/freeze as unmeasured workflows. Layout output under `apps/tatamiworks/evidence/layout/`; a run passes only when every expected pair (the four scored pairs) is scored and the average reaches 0.5, same 1440×900 viewport, reference captured full-page; fewer than 8 of 13 fact rows is thin unless the original page has fewer. Four pairs are expected to score.

**Duplicate check (2026-12-06):** Searches for "martial" and "dojo" found no martial-arts dojo proposal. Nearest work: [Cadence #15](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/15), a studio-class marketplace without belts or grading; [Movement #357](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/357), a climbing gym; and [Lungelot #300](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/300), a general gym. TatamiWorks is distinct through belt progression, guardian consent, trial-to-member conversion and grading eligibility.

## 2. What you plan to build

Membership community workflow: members of the same belt/age class cohort see their cohort's shared class timetable, grading cohort and dojo announcements, and a guardian sees the cohort notices for their child's class; joining, swapping or freezing a membership changes which cohort notices the member receives, and grading entry is announced to the cohort. A single state store backs both GUI and MCP tools. Entities: Person, GuardianLink, Dojo, Programme, ClassSession, TrialBooking, Membership, Attendance, Grading and Notification. Mutations are idempotent: retrying with the same key replays the first result; reusing a key for a different change is an error.

| Workflow | Success transition | Error / missing-data transition | Modify / cancel |
| :--- | :--- | :--- | :--- |---|---|
| Trial booking | `none -> trial_booked -> trial_attended` within the trial allowance | Missing age band, guardian consent or mat space refuses the booking and says which is absent | Reschedule once; cancel returns the trial slot |
| Membership and classes | `trial -> member -> class_booked` for the correct belt/age group | Wrong belt group, lapsed membership or full class leaves state unchanged | Swap class; freeze membership with start/end dates; cancel ends future bookings only |
| Grading | `eligible -> entered -> graded` when attendance and instructor sign-off exist | Missing attendance count or sign-off keeps the student ineligible and lists the gap | Withdraw before the grading; a recorded grade cannot be edited, only annotated |
| Guardian view | `linked -> consent_given` lets a guardian manage a child's bookings | Unlinked guardian or expired consent blocks changes, not read-only class times | Revoke consent; unlink after cancelling future child bookings |

Seeded accounts:

- Sam Ortiz (`person_id: person_sam_ortiz`), adult beginner: book two trials, then join only if the second trial was attended.
- Elena Petrova (`person_id: person_elena_petrova`), parent: give consent, move her child's class, and check grading eligibility.
- Kenji Mori (`person_id: person_kenji_mori`), returning practitioner: prove prior belt, freeze membership during travel, and re-enter grading.

**GUI evidence plan:** Ordered screenshot pairs per workflow from the verified public Premier pages, with account screens marked N/A (sign-in) as above, followed by the TatamiWorks state after the action. A control sweep covers every filter, booking dialog, consent toggle and error/empty state, and checks that GUI and MCP reads agree on the one store.

**Assets:** Real photographs only, each with source, licence and access date in the manifest. Plan: at least one picture per programme and age band (programme cards, the 29 weekly class cards, and the grading page), each with its own manifest row; pictures are served from `web.public` through the `pale.web` extension declared in `contribution/gui.json`, and do not count against the 64-asset/1 MiB catalogue-document cap.

| Asset | Use | Source | Licence | Accessed |
| :--- | :--- | :--- | :--- |---| :--- | :--- | :--- | :--- |
| Student in white gi | Programme hero | https://unsplash.com/photos/person-in-white-gi-on-gym-mat-SV19zB-Qacs | Unsplash License | 2026-12-06 |
| Kendo practice in a dojo | Class cards | https://unsplash.com/photos/people-practicing-kendo-in-a-dojo-SkYjyctnC5Q | Unsplash License | 2026-12-06 |
| Grappling in white gis | Grading page | https://unsplash.com/photos/people-grappling-in-white-gis-FlBAeDQspZc | Unsplash License | 2026-12-06 |
| Icons and type | Navigation and text | Original inline SVG icons; system font stack | MIT (project code); no third-party font files | 2026-12-06 |

**Dataset:** Records cover 2025-01-01 through 2026-12-31, loaded via public Core APIs (Core API 1.2.0) from versioned `dataset.json`, with a month-by-month count report by provenance and named gaps. Real anchor `[real anchor]`: the public Premier pages counted on 2026-12-06 for the November 2026 anchor window offer 2 trial lessons and separate adult/kids programmes. Synthetic completion `[synthetic]`: 3 fictional dojos and 29 weekly classes in November 2026; monthly trials and gradings vary irregularly with school terms (for example 41-96 trials in a month). No fixed ratio to the anchor and no identical monthly counts; unsourceable older history is synthetic and labelled. Time zone for by-month counts: America/New_York. Authoritative date fields: trial date for trials, session date for attendance, grading date for gradings, membership start date for memberships. The month report includes a by-month row for each seeded person (Kenji's gradings and memberships, Elena's child's attendance and trials, Sam's trials), not only pooled totals. Anchor represented date: November 2026, beside collection date 2026-12-06. Seed file `env.load_seed` loads: `dataset/seeds/dojo-001.json`, apart from the `contribution/dataset.json` declaration.

## 3. Potential app connections

- **Internal personal apps:** Mail 1.3.0 (`examples/apps/mail`), pinned, for exactly-once notifications: trial confirmed/reminded, class cancelled, grading result and freeze ending. TatamiWorks does not run without Mail.

- **Other apps and websites:** None at runtime; the reference site is not contacted.

### Integration details

- **Operations and access:** Agent operations: `tatamiworks.programme.list` (read), `tatamiworks.trial.book` (write), `tatamiworks.membership.join` (write), `tatamiworks.membership.freeze` (write), `tatamiworks.class.book` (write), `tatamiworks.attendance.list` (read), `tatamiworks.grading.enter` (write), `tatamiworks.guardian.link` (write), `tatamiworks.consent.give` (write), `tatamiworks.trial.reschedule` (write), `tatamiworks.trial.cancel` (write), `tatamiworks.class.swap` (write), `tatamiworks.membership.cancel` (write), `tatamiworks.grading.withdraw` (write), `tatamiworks.grading.annotate` (write), `tatamiworks.consent.revoke` (write), `tatamiworks.guardian.unlink` (write), `tatamiworks.cohort.notices.list` (read). Infra-only: `env.reset`, `env.load_seed`, `env.apply_event`, `env.advance_time`.
- **State and lifecycle:** App state is programmes, sessions and capacity; account state is membership, belt, attendance and credits, keyed by the shared `person_id`; run state is trial holds, freeze windows and pending notices. Seed schema `tatamiworks.seed/1`, loaded with its history. `reset_scope: app_instance`: reset returns the App to the loaded seed without touching the inbox, and delivered notices stay. Writes return a receipt and version; a stale `expected_version` is rejected; reads do not mutate.
- **Events and notifications:** World events the App accepts, each `{event_id, at, operation, payload}` with a UTC offset in `at`: attendance recorded `{"event_id":"evt-attendance-001","at":"2026-11-14T18:00:00-05:00","operation":"tatamiworks.attendance.recorded","payload":{"person_id":"person_kenji_mori","session_id":"session-101"}}`; instructor sign-off `{"event_id":"evt-signoff-001","at":"2026-11-14T19:00:00-05:00","operation":"tatamiworks.grading.signoff","payload":{"person_id":"person_kenji_mori","instructor_id":"instructor-003"}}`; grading result `{"event_id":"evt-grading-001","at":"2026-11-15T12:00:00-05:00","operation":"tatamiworks.grading.result","payload":{"person_id":"person_elena_petrova","result":"pass"}}`; class cancelled `{"event_id":"evt-cancelled-001","at":"2026-11-15T08:00:00-05:00","operation":"tatamiworks.class.cancelled","payload":{"session_id":"session-102"}}`. Trial reminders, freeze ending, consent expiry and the trial allowance are evaluated against `ctx.virtual_now`, with the seed built for `virtual_now` `2026-11-18T09:00:00-08:00` and loaded with that clock (the shared registry `initial_time` for every App, unless Infra loads the seed with its own `virtual_now`); `fixtures/clock.json` serves App-only launches.
- **Shared data and dependencies:** People are shared by `person_id` through `fixtures/binding.json`; the Person record is owned by the shared people registry, and Elena's child is a seeded person in that registry. Media are JPEG/WebP photographs served from `web.public`. Mail 1.3.0 is pinned in `app.json` dependencies; standalone, trial/membership/grading workflows still run and only notifications need Mail.

Incoming Mail is dojo-to-person notification. Agent-initiated results (booking, freeze, withdrawal) return synchronously in TatamiWorks and are displayed as agent results; they are not incoming Mail. Envelopes validate against `urn:pale:email-message:2`:

```json
{
  "specversion": "1.0",
  "id": "msg_tatamiworks_20261118_004",
  "source": "urn:pale:app:tatamiworks",
  "type": "org.pale.mail.notification.v1",
  "time": "2026-11-18T23:30:00Z",
  "datacontenttype": "application/json",
  "dataschema": "urn:pale:email-payload:1",
  "data": {
    "recipient": {"kind": "person_ref", "id": "person_elena_petrova"},
    "channel": "channel.email",
    "content": {"title": "Grading eligibility updated", "body": {"format": "text/plain", "text": "Elena Petrova, the attendance requirement is met; instructor sign-off is still missing."}, "asset_ids": []}, "source_object": {"app_id": "tatamiworks", "account_id": "person_elena_petrova", "object_type": "grading", "object_id": "grading-001"}, "extensions": []
  }
}
```

`data.recipient.id` must match the named `person_id`. The receive route is `channel.email` through `env.apply_event` to Mail's `mail.receive_notification`; Mail reads `content.title`, `content.body.text` and `source_object.app_id`, `data.content` and `data.source_object`. Exactly-once delivery dedupes on envelope `id`; retries reuse the same `id`, and a genuinely new state change gets a new one. Two outcomes come back instead of a receipt: rejected (`receiver_rejected`, `idempotency_conflict`, `recipient_not_authorized`) and unknown (`receiver_unconfirmed`, which halts the run; later route visits return the same state). The notification boundary is the receiver mailbox: exactly one notice is measured there, the business write commits first with a pending-notice intent, and a failed publish is retried with the same CloudEvents `id`.

## 4. Construction plan and effort

Sequential person-days; later phases depend on earlier ones.

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Web / app | programmes, trials, membership, grading, guardian view | Working views and flows checked in the browser and by MCP/state reads, including error paths; implemented screenshots and ordered sequences vs Premier reference, member screens N/A with reason | 5–7 days |
| Data / image collection | dataset, month report, asset manifest | Dataset and month report reproduced; pictures with manifest basis for each, completeness and broken-media check | 2–3 days |
| Synthetic data / assets | accounts, attendance and grading history | Month-by-source and per-person coverage; anchor/synthetic provenance, consistency and realism checks | 3–4 days |
| App integrations | Mail 1.3.0 notifications and dedupe | Real Mail 1.3.0 demonstration with receiver receipts; exactly-once, rejected and unknown outcomes checked | 2–3 days |
| Validation / reset | screenshot pairs, control sweep, reset checks | Exact versions, commands and reproducible reports; evidence index linking GUI sequences, tests, Mail results and date counts; reset check passes | 3–4 days |

- **Validation:** Business tests named per workflow (trial booking, membership/freeze, grading eligibility, guardian consent); the Mail demonstration reads the receiver record with `mail.search`/`mail.get` in the recipient mailbox (recipient account, record id and version), covering the rejected and unknown outcomes; pass conditions per deliverable: layout run every expected pair scored and average 0.5, control sweep with clean console, reload and direct route returning the same state, count report reproducible by the committed `scripts/dataset_report.py`, evidence index at `evidence/README.md`.
- **Milestones, owners and dependencies:** Owner Xiaojian Chen (@Jerry391), about 3 calendar weeks part-time; by day fourteen after plan approval: runnable App, core workflows, fixtures/reset, tests and evidence; layout polish follows. (1) state store and public-Core dataset load; (2) booking/membership/grading GUI; (3) Mail notifications; (4) evidence sweep and reset verification.

- **Resources and total effort:** 15-21 person-days, sequential. Costs: no paid collection (public pages and licensed photographs); generation, storage and compute are local and negligible (seed bundle and static pictures only); no external service cost.

- **Scope boundary and open questions:** One fictional dojo group; no real Premier branding, payments, medical waivers or federation certification. Competitions and private lessons are out of scope.

- **License and external dependencies:** MIT for project code; photographs under the Unsplash License as listed.
