# Environment Track proposal

**PR title format:** `[Environment Proposal] [<Domain>] <App or website name>`

Example: `[Environment Proposal] [Work & business] Google Calendar`

Copy this template to `proposals/environment/<slug>.md`. Keep the overview concise. The construction plan defines the scope, deliverables, quality checks and effort that reviewers will follow through implementation and merge in this same PR.

✍️ Optional fields can be `None`. For unresolved details, use `TBD` and explain how they will be resolved.

After design approval, use the [App contribution guide](../../docs/app-contribution.md) and [public Core / Messaging runtime](../../runtime/README.md) to reproduce local integration checks. For connections to existing Apps, consult their [business and receive contracts](../../docs/app-integrations.md) before implementing the sender.

Plan the [submission evidence](../../docs/submission-evidence.md): reference/implemented GUI screenshots and ordered workflow demonstrations when GUI is in scope; real dependency demonstrations alongside business/MCP tests; historical-data loading and date coverage. Completed evidence follows implementation, not initial proposal submission.

## 1. App and domains

- **Authors / GitHub handles (required):** Xiaojian Chen ([@Jerry391](https://github.com/Jerry391))
- **Reference app or website / URL (required):** USAJOBS, https://www.usajobs.gov/
- **Primary domain (required):** Work & business
- **Secondary domains (optional):** Public service & law

### Domain names

Use the exact names from the [homepage](../../README.md#environment-domains). Choose one primary domain and optional secondary domains; list the primary first in the PR title and join others with ` + `.

<table>
<tr><td>💳 <strong>Money &amp; insurance</strong></td><td>🛍️ <strong>Shopping &amp; groceries</strong></td><td>✈️ <strong>Travel &amp; commuting</strong></td></tr>
<tr><td>🩺 <strong>Health &amp; care</strong></td><td>🍽️ <strong>Food &amp; dining</strong></td><td>💬 <strong>Social &amp; communities</strong></td></tr>
<tr><td>🏠 <strong>Home &amp; utilities</strong></td><td>🏛️ <strong>Public service &amp; law</strong></td><td>🎬 <strong>Media &amp; entertainment</strong></td></tr>
<tr><td>📚 <strong>Learning &amp; research</strong></td><td>💼 <strong>Work &amp; business</strong></td><td>📰 <strong>News &amp; information</strong></td></tr>
<tr><td>🌤️ <strong>Weather &amp; outdoors</strong></td><td>🎮 <strong>Games &amp; play</strong></td><td>🏃 <strong>Fitness &amp; wellbeing</strong></td></tr>
</table>

## 2. What you plan to build

Briefly describe the main workflows and why this environment would be useful for personal-agent tasks.

**✍️ Your answer (required):** USAJOBS, the U.S. federal government's job site, mirrored as one product and seen from one applicant's account.

It suits personal-agent tasks because applying for a federal job is a matter of fit and proof. Who may apply, which grade a person qualifies for, which documents show it, and whether a two-page resume still says so all depend on the person's own history. A deadline or a missing form ends the matter without a word.

Workflows in the first version:

1. **Search.** Keyword, title, agency, series, grade, pay, location, remote or telework, schedule, appointment type, hiring path and closing date; sorting; the announcement page with its sections for duties, requirements, evaluation, documents and how to apply.
2. **Save.** Saved jobs, and saved searches with a name and an email setting.
3. **Profile and documents.** Contact details, citizenship and hiring-path answers, preferences, resumes (uploaded in the first version, two pages at most, one of them searchable) and other documents by type.
4. **Apply.** Choose a resume and documents, review, answer the agency's questionnaire, submit. Update and resubmit while the announcement is open. Withdraw.
5. **Track.** Application statuses as the site shows them: In Progress, Incomplete, Received, Reviewed, Referred, Not Referred, Selected, Not Selected, Hired; archive.
6. **Close and change.** Announcements close at their published time or earlier when they reach a limit on applications, are amended, or are cancelled.

**Situations that task authors could build on it.** A veteran's spouse qualifies under a path she has never ticked, and the form that proves it expired last month. A park ranger may take a lower grade for one town only and has told nobody but his sister. A lab technician asks for "the same application as last time" for a job whose questionnaire has changed. The App records facts and deadlines; it does not judge who is qualified.

**Overlap.** The proposal list was checked on 2026-12-28 (227 Environment entries). It has no USAJOBS environment. The closest is [#22](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/22) (Beacon), a general job board for private employers whose own source list mentions federal announcements. Beacon has digests, in-app drafts and open-to-work visibility. USAJOBS adds hiring paths, grades and series, required documents by type, the two-page rule, agency questionnaires, updating a submitted application and official statuses. [#265](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/265) (Wrenboard) is also a job-search app. Tasks written for one would not run on the other.

## 3. Potential app connections

Name possible connections and briefly explain their purpose. Internal personal apps include Mail, Calendar, Contacts and similar tools. Use `None` if no connection applies, or `TBD` if undecided.

For internal personal Apps, state which workflow needs each App and whether the connection is required or optional. Link the existing public interface/version, or identify the missing capability, owner and fallback.

- **Internal personal apps (required):** Mail 1.3.0 ([`examples/apps/mail`](../../examples/apps/mail), receive declaration in [`contribution.json`](../../examples/apps/mail/contribution/contribution.json)), optional and in v1: it receives saved-search results, submission receipts and status changes. It is a recipient bound in the run assembly and is not pinned in `app.json`; every workflow completes without it, and the same notices stay readable in the App. Files is an optional, separate agent read for resumes and forms ([`files.read`](../../apps/files/tools.json)); the agent passes the bytes to the upload tool. Calendar and Notes can hold deadlines and history. This App reads none of them.
- **Other apps and websites (required):** Agencies use their own systems for the questionnaire. In the first version those screens are one generic "agency site" inside the App, reached through the same Continue step and labelled as my own design. No other service is needed at run time.

### Integration details

- **Operations and access (required):** MCP tools and a web GUI modelled on the public site call the same operations.

  | Agent tool | Effect | Result | Refusals |
  | :--- | :--- | :--- | :--- |
  | `usajobs.jobs.search`, `jobs.get`, `codes.list` | read | Announcements that match; one announcement; series, agencies, paths and other lists | `not_found`, `invalid_value` |
  | `usajobs.saved_jobs.add`, `remove`; `saved_searches.create`, `update`, `delete` | write | The saved record | `already_saved`, `name_taken`, `limit_reached` |
  | `usajobs.profile.get`, `profile.update` | read / write | Contact, citizenship, paths and preferences | `missing_data`, `invalid_value` |
  | `usajobs.documents.list`, `upload`, `delete` | read / write | A resume or document with type, page count and hash | `unsupported_type`, `too_many_pages`, `in_use` |
  | `usajobs.documents.set_searchable` | write | The one resume that recruiters can find, or none | `not_a_resume` |
  | `usajobs.applications.start`, `attach`, `answer` | write | An application `in_progress` with its documents and answers | `closed`, `document_type_required`, `already_applied` |
  | `usajobs.applications.review` | read | Everything that would be sent, what is missing, and a `content_version` | `not_found` |
  | `usajobs.applications.submit` | write | `received`, with a receipt; needs the reviewed `content_version` | `not_reviewed`, `incomplete`, `closed` |
  | `usajobs.applications.reopen`, `withdraw` | write | Back to `in_progress` for an update; `withdrawn` | `closed`, `invalid_state` |
  | `usajobs.applications.archive`, `unarchive` | write | Hidden from or returned to the active list; the status does not change | `invalid_state` (still in progress) |
  | `usajobs.applications.list`, `get`, `notices.list` | read | Status, dates, what was sent, notices | `not_found` |

  Every write takes `expected_version` and `request_id`. A repeat with the same `request_id` and arguments returns the first result with no second effect; different arguments under it are refused as `idempotency_conflict`, and an old version as `stale_version`. A refused call changes nothing. Setup and events (`env.load_seed`, `env.apply_event`, `env.reset`, `env.snapshot`, `env.event_status`, `env.validate_bundle`) and Core's `env.advance_time` belong to Infra and are not on the agent connection.
- **State and lifecycle (required):** Application state holds announcements with their amendments, code lists and questionnaires. Account state holds the profile, documents, saved items and applications with a full history of what was sent. Run state holds pending notices.

  | Record | Change | Trigger |
  | :--- | :--- | :--- |
  | Announcement | `open` → `closed` | The clock reaches the closing time, or `job.closed_early` |
  | Announcement | `open` → `open` with a new revision; or → `cancelled` | `job.amended`; `job.cancelled` |
  | Application | new → `in_progress` | `applications.start` |
  | Application | `in_progress` → `received` | `applications.submit` |
  | Application | `received` → `in_progress`, with the earlier submission kept | `applications.reopen`, while the job is open |
  | Application | `received` → `reviewed` → `referred` or `not_referred` → `selected` or `not_selected` → `hired` | `application.status_changed`, which may skip forward, for example straight to `referred` |
  | Application | `in_progress` → `incomplete` | The job closes before it is submitted |
  | Application | any active state → `job_cancelled` | `job.cancelled` |
  | Application | any active state → `withdrawn` | `applications.withdraw` |

  An application that was reopened and not submitted again before closing keeps its last submitted version as `received`. The help pages I read do not settle this case, so the App's rules page marks it as my own rule. The App has no scheduler: closing and `incomplete` are worked out on read from the virtual clock and stored by the next write. The default clock is `2026-11-18T09:00:00-05:00`. Reset restores this App instance and does not touch Mail.
- **Events and notifications (required):** Five incoming events. Announcements are in the seed, so events may name them. An application made in the run is found by person and announcement. No match is rejected as `no_match`, and nothing changes; the App allows one active application per person and announcement, so there can't be several.

```jsonl
{"event_id":"evt-uj-early-001","at":"2026-11-19T16:20:00-05:00","operation":"usajobs.job.closed_early","payload":{"job_id":"job-0147","reason":"application_limit_reached"}}
{"event_id":"evt-uj-amend-001","at":"2026-11-19T10:00:00-05:00","operation":"usajobs.job.amended","payload":{"job_id":"job-0152","changes":{"closes_at":"2026-11-28T23:59:00-05:00","required_documents":["resume","transcript"]}}}
{"event_id":"evt-uj-cancel-001","at":"2026-11-20T09:00:00-05:00","operation":"usajobs.job.cancelled","payload":{"job_id":"job-0160"}}
{"event_id":"evt-uj-status-001","at":"2026-12-02T11:00:00-05:00","operation":"usajobs.application.status_changed","payload":{"person_id":"person-uj-001","job_id":"job-0147","status":"referred"}}
{"event_id":"evt-uj-search-001","at":"2026-11-19T06:00:00-05:00","operation":"usajobs.saved_search.due","payload":{"person_id":"person-uj-001","frequency":"daily"}}
```

  A status that moves backwards is rejected as `invalid_event`. The App publishes notices to Mail (`channel.email`, `urn:pale:email-message:2`): new results for a saved search, submission received, status changed, and a saved job that was amended, closed early or cancelled. Example:

```json
{"specversion": "1.0", "id": "msg-usajobs-001", "source": "urn:pale:app:usajobs", "type": "org.pale.mail.notification.v1", "time": "2026-12-02T11:01:00-05:00", "subject": "application-001", "datacontenttype": "application/json", "dataschema": "urn:pale:email-payload:1", "data": {"channel": "channel.email", "recipient": {"kind": "person_ref", "id": "person-uj-001"}, "source_object": {"app_id": "usajobs", "account_id": "person-uj-001", "object_type": "application", "object_id": "application-001"}, "content": {"title": "Your application status changed", "body": {"format": "text/plain", "text": "Your application for job-0147 was referred to the hiring manager on December 2, 2026."}, "asset_ids": []}, "extensions": []}}
```

  The App commits its own change first and stores the notice in the same commit. A failed delivery is retried with the same `id`. When the outcome is unknown, the retry follows a read of the inbox. A missing or denied Mail leaves the change in place and the notice marked undelivered.
- **Shared data and dependencies (required):** Shared references are `person_id`, announcement (control number as published), application and document IDs. Documents are PDF, DOCX or plain text, each with type, page count and hash. The package runs on its own with only the shared runtime. The product shows few pictures; I plan about six real photographs from agency pages that state that they are public domain.

## 4. Construction plan and effort

Specify how the environment will be built, what will be collected or synthesized, and how each deliverable will be checked. Include expected counts or coverage where relevant. Effort estimates may be ranges; use person-days for human work. Mark reusable components and explain any workstream that is not applicable.

Follow the [field-level guidance](../../docs/submission-evidence.md#public-facts-and-private-fields). Retain sourced public business facts where permitted, including small merchants, store locations and business contacts. Generate private account and transaction data. Use only relevant, permitted public display names as shown. Plan to redact personal and session details from screenshots and keep raw captures local.

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Web / app construction | Pages: home, search results with filters, announcement, sign-in entry, home for applicants, saved jobs and searches, profile (5 sections), documents, application (5 steps), agency questionnaire, application status, help. Search and announcement pages are public. The applicant pages need a login.gov account; I will open and capture my own, with personal details masked, and apply for nothing. | Paired captures of public pages at two widths, and of the applicant pages once I have captured them. Ordered sequences for: search → announcement → apply → review → submit; reopen → change a document → resubmit; and a submit after closing that is refused. | 7–8 |
| Data and image collection | The [Historic JOAs API](https://developer.usajobs.gov/API-Reference/GET-api-HistoricJoa), which needs no key and covers current and past announcements, with title, agency, series, grades, pay, dates, places and hiring paths; the announcement text endpoint; and the public code lists. All announcements opened from 2025-01-01 through the collection date for six series in two metropolitan areas and remote. | A manifest with query, page, collection date and hash; counts by month, series and agency; duplicates and amended announcements reported; contact names and direct phone numbers of agency staff removed. | 2–3 |
| Synthetic data and assets | Data from 2025-01-01 through 2026-12-31. Announcements are `real` and keep their published facts and dates. Those that would open after the collection date are `filled` from earlier ones of the same agency and series. Applicants, resumes, forms, answers and statuses are `synthetic`: five applicant seeds with up to 24 months of searches and applications, each with 400–600 announcements and under 1.8 MiB. | The report from `skills/env/skills/env-real-data`: real share by record kind and month. Checks: every seeded application falls inside its announcement's dates, every resume submitted from September 27, 2025 has at most two pages, and statuses move only forwards along the table above. | 3 |
| App integrations | Mail 1.3.0 for notices. Files as a separate agent read, shown once in the upload sequence. | The notice read in the real Mail inbox, one message after a retry, unchanged state when Mail is denied. Uploaded bytes match the hash of the file read from Files. | 1–2 |
| Validation and reset | Business tests for every write and refusal, closing times across time zones, the page limit, MCP through the public runtime, browser runs, event tests, load and reset for all seeds. | Commands, versions and reports in `evidence/README.md`. Acceptance rows: submit and get one receipt after a retry; amend an announcement after review and have submit refused as `not_reviewed`; close early and have the same submit refused as `closed`; reopen without resubmitting and keep the earlier submission. | 2–3 |

- **Milestones, owners and dependencies (required):** Owner: Jerry391. Order: function list and captures; collection; search and announcement pages; profile and documents; application and tracking; Mail; evidence. The day-14 version holds workflows 1, 2, 4, 5 and 6 for one metropolitan area, with the parts of workflow 3 that applying needs: contact details, hiring paths, and uploaded resumes and documents. The rest of the profile, the resume builder, the second area and the applicant-page pairs come after it, listed as remaining work. I have other Environment plans in review, so I ask that approvals be staggered.
- **Resources and total effort (required):** 15–19 person-days by one contributor, about 5–6 calendar weeks part-time with review; the first 14 days need close to full-time work. The package stays under 80 MB. No paid services.
- **Scope boundary and open questions (required):** Out of scope: agency systems other than the generic questionnaire, decisions on eligibility or veterans' preference, the hiring side, and any contact with a real agency. Open: whether the announcement text endpoint covers every announcement in the period; if it does not, the missing texts are listed and not invented. I will check the site's terms of service before collecting, because the page did not load for me on 2026-12-28.
- **License and external dependencies (required):** Code under the repository's MIT license. Announcements are federal publications; I will record the terms of the API in the manifest. The USAJOBS and OPM logos are not copied, and each page says that this is a test copy. Nothing external is needed at run time.

After approval, add implementation and validation links against these deliverables in the same PR. Reviewers compare the implementation with the approved plan and assess substantial scope changes during implementation review. See the [contribution guide](../../CONTRIBUTING.md#review-and-implementation).
