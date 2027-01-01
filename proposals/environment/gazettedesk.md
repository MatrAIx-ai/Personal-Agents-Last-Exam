# Environment Track proposal

**PR title format:** `[Environment Proposal] [<Domain>] <App or website name>`

Example: `[Environment Proposal] [Work & business] Google Calendar`

Copy this template to `proposals/environment/<slug>.md`. Keep the overview concise. The construction plan defines the scope, deliverables, quality checks and effort that reviewers will follow through implementation and merge in this same PR.

## 1. App and domains

- **Authors / GitHub handles (required):** Haoyang Su (`@Hoyant-Su`)
- **Reference app or website / URL (required):** GazetteDesk — an independent simulated federal regulatory monitoring, effective-date compliance, and public-meeting workspace (`apps/gazettedesk`, `app_id: "gazettedesk"`, tools `gazettedesk.*`) grounded in real 2025–2026 Federal Register documents, agencies, CFR citations, effective dates, and Sunshine Act meeting notices from the official U.S. Federal Register Public REST API (`https://www.federalregister.gov/api/v1/documents.json`) and published APA/CRA/Sunshine Act statutory rules (`https://www.federalregister.gov`). *GazetteDesk is a simulated research environment and is not affiliated with or endorsed by the Office of the Federal Register, NARA, or the U.S. Government Printing Office; Federal Register records are works of the U.S. federal government in the public domain under 17 U.S.C. § 105.*
- **Primary domain (required):** Public service & law
- **Secondary domains (optional):** News & information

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

**✍️ Your answer (required):**

`gazettedesk` (**GazetteDesk**) is an independent, fictional federal regulatory tracker and compliance companion web app and MCP plugin (`apps/gazettedesk`, tools `gazettedesk.*`, events `gazettedesk.*`). Every page displays a visible footer notice: *"GazetteDesk is a simulated regulatory monitoring workspace for research and is not affiliated with or endorsed by the Office of the Federal Register or NARA. Public regulatory notices and citations are sourced from the U.S. Federal Register Public API (U.S. Government public domain)."* GazetteDesk never uses federal agency seals or branding; all real regulatory documents—Final Rules, Proposed Rules, Presidential Documents, and Agency Notices across `2025-01-01` through `2026-12-31`—retain their real Federal Register document numbers, agency slugs, CFR parts, publication dates, effective dates, and comment-close dates from `https://www.federalregister.gov/api/v1/documents.json`, while the user's personal CFR/agency watchlists, compliance checklists, Sunshine Act public-meeting RSVPs, and document binders are private synthetic records seeded per task.

Core reusable workflows (entities, state transitions, and confirm/modify/cancel/error paths):

1. **Federal Register search & CFR/effective-date inspection (read-only):** Search real 2025–2026 documents by keyword, document number (`2026-xxxxx`), document type (`RULE`, `PRORULE`, `NOTICE`, `PRESDOCU`), agency slug (e.g., `fcc`, `epa`, `fda`, `sec`, `osha`, `dot`), CFR title/part, Federal Register `significant` flag, publication date range, and upcoming published `effective_on` or comment-close window.
2. **Agency & CFR watchlist subscriptions:** Entity `subscription` (`active` -> `paused` -> `active` or `deleted`).
   - Users create, edit (agencies, CFR titles/parts, document types, digest cadence `immediate` / `daily` / `weekly`), pause, resume, or delete regulatory alert subscriptions. `immediate` subscriptions trigger on `gazettedesk.document.published`; `daily` and `weekly` subscriptions trigger on `gazettedesk.subscription.digest_due`.
   - Error paths: duplicate identical filter criteria (`DUPLICATE_SUBSCRIPTION`), unrecognized agency slug or CFR title outside `1–50` (`INVALID_FILTER`), or mutating a deleted subscription (`NOT_FOUND`).
3. **Rule compliance checklists & effective-date tracking:** Entity `compliance_item` (`open` -> `in_progress` -> `completed`, or `open`/`in_progress` -> `waived` / `superseded`).
   - Users attach a compliance checklist item to a published Final Rule or Presidential Document, inheriting the document's own published `effective_on` date from the Federal Register API record (which may be less than 30 days or `null` when no effective date is specified) and assigning an internal review deadline (`due_date <= effective_on` whenever `effective_on` is non-null).
   - When an agency publishes a correction, effective-date delay, stay (with or without a new date), withdrawal, or superseding rule via `gazettedesk.document.amended`, linked compliance items update accordingly and set `amendment_review_required: true`. A stay without a new date sets `effective_on: null` and `effective_status: "stayed_indefinitely"`, relaxing the `due_date <= effective_on` check until a later amendment restores a binding date. A `superseded` or `withdrawn` action transitions linked open items to `status: "superseded"`. Users call `gazettedesk.compliance.acknowledge_amendment` to clear `amendment_review_required` (and acknowledge superseding/withdrawn status) before completing or closing out the item.
   - Error paths: setting an internal compliance due date after a non-null binding `effective_on` (`DUE_AFTER_EFFECTIVE_DATE`), completing an item while `amendment_review_required` is still `true` (`AMENDMENT_UNACKNOWLEDGED`), completing a superseded rule item without acknowledging the superseding document (`DOCUMENT_SUPERSEDED`), or duplicate active item for the same `(document_number, cfr_part)` (`DUPLICATE_COMPLIANCE_ITEM`).
4. **Public meetings, hearings & advisory committee RSVPs:** Entity `meeting_rsvp` (`registered` -> `confirmed` / `waitlisted` -> `cancelled` or `expired`).
   - Tracks real Federal Register `NOTICE` documents for Sunshine Act meetings, public hearings, and advisory committee meetings. Each seeded meeting record stores its published `meeting_access` (`open_registration`, `open_no_registration`, or `closed`) and whether registration is invited for attendance and/or speaking, using exact cutoff timestamps parsed from the notice text whenever stated (for example, `2026-23787` requiring registration to attend and `2026-22900` requiring registration to speak).
   - Users register for attendance or request a speaker slot only where the notice invites registration, edit attendance mode (`virtual` vs `in_person`), or cancel before cutoff.
   - Error paths: registering for a closed meeting (`MEETING_CLOSED`), registering where the notice does not invite registration (`REGISTRATION_NOT_INVITED`), registering after `rsvp_cutoff` (`RSVP_CLOSED`), requesting a speaker slot after the speaker-registration cutoff or where speaking is not offered (`SPEAKER_CUTOFF_PASSED` / `SPEAKER_SLOTS_UNAVAILABLE`), or modifying a cancelled/past meeting RSVP (`MEETING_FINALIZED`).
5. **Research binders & annotated regulatory dossiers:** Entity `binder` (`active` -> `archived`) with clipped `document_number` entries and user annotations (`impact_level`, `tags[]`, `notes`). Supports creating binders, clipping or detaching documents, updating per-entry tags and annotations (`gazettedesk.binder.update_entry`), archiving, and exporting a structured summary (`gazettedesk.binder.export`).

### Published Federal Register / Statutory Rules vs. GazetteDesk App Rules

Every rule carries explicit effective dates across `2025-01-01` through `2026-12-31` and is anchored in verified primary sources checked on `2026-12-28`, or explicitly marked as a GazetteDesk **App rule**:

| Rule | Value | Effective Dates | Source Page | Date Read | Basis |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Standard Final Rule effective date (APA) | Generally at least `30 calendar days` after Federal Register publication (`5 U.S.C. § 553(d)`) unless an exception applies; GazetteDesk always stores each document's own published `effective_on` date (including `< 30` days or `null`) | `2025-01-01` – `2026-12-31` | `https://www.law.cornell.edu/uscode/text/5/553` | `2026-12-28` | Official Federal statutory rule + Federal Register API field |
| Congressional Review Act (CRA) delayed effective date (context only) | `5 U.S.C. § 801(a)(3)` provides a 60-day delay for CRA major rules; because the Federal Register API does not expose CRA major-rule status (distinct from `significant`), v1 drops `is_major_rule` rather than inferring it and relies strictly on each document's published `effective_on` | `2025-01-01` – `2026-12-31` | `https://www.law.cornell.edu/uscode/text/5/801` | `2026-12-28` | Official Federal statutory rule (major-rule lookup deferred) |
| Government in the Sunshine Act meeting notice & open-observation right | Public announcement generally at least `7 calendar days` before the meeting (`5 U.S.C. § 552b(e)(1)`); public right to observe open meetings unless closed under statutory exemptions | `2025-01-01` – `2026-12-31` | `https://www.law.cornell.edu/uscode/text/5/552b` | `2026-12-28` | Official Federal statutory rule |
| CFR Title range | Titles `1` through `50` of the Code of Federal Regulations | `2025-01-01` – `2026-12-31` | `https://www.federalregister.gov/api/v1/documents.json` | `2026-12-28` | Official Federal Register schema |
| Internal compliance due-date constraint | `due_date` must be on or before `effective_on` whenever `effective_on` is non-null (relaxed if a rule is stayed indefinitely without a new date) | `2025-01-01` – `2026-12-31` | N/A | `2026-12-28` | **App rule** — enforces actionable compliance lead time ahead of binding effective dates |
| Fallback RSVP cutoff when a registration-inviting notice omits a time | Attendee RSVP closes `24 hours` before meeting start and speaker-slot requests close `72 hours` before meeting start **only** when a registration-inviting notice omits an explicit cutoff timestamp | `2025-01-01` – `2026-12-31` | N/A | `2026-12-28` | **App rule** — deterministic fallback when notice text invites registration without an exact clock cutoff |

**Personal-agent value and reuse across distinct tasks:** Small-business owners, independent clinicians, engineers, and civic advocates routinely miss effective dates or agency hearing cutoffs buried in daily Federal Register issues:
- Tracking an EPA or FCC Final Rule affecting a small clinic or electronics workshop, creating a compliance checklist before its published `effective_on` date, and reacting to an effective-date delay, stay, or superseding rule published via `gazettedesk.document.amended` and acknowledging it before closing out the checklist.
- Monitoring a registration-inviting public hearing or advisory committee notice on a watched CFR part, verifying Calendar availability, registering a virtual speaker slot before the notice's cutoff, and updating the RSVP when the agency confirms slot allocation via `gazettedesk.meeting.rsvp_decided`.
- Auditing a user's research binder against newly issued corrections and withdrawn notices across 24 months of real Federal Register publications, updating entry tags/annotations, exporting a structured summary, and emailing a concise action digest via Mail.

**Overlap check (verified 28 December 2026 against `proposals/proposal-list.md`):** CivicDesk (`#16`) also reads proposed rules from the Federal Register API, but models drafting and filing public comments on proposed rulemaking dockets (Regulations.gov style). GazetteDesk is cleanly distinct: it does not model public-comment docket submission; instead it models the multi-type **Federal Register** publication archive (`RULE`, `PRESDOCU`, `NOTICE`, `PRORULE`), CFR-part & agency alert subscriptions with digest delivery, post-publication effective-date compliance checklists with amendment/stay/supersede handling, and registration-inviting public-meeting/hearing RSVPs.

## 3. Potential app connections

- **Internal personal apps (required):**
  - **Mail (`examples/apps/mail`, `app_id: "mail"`, version `1.3.0`, `contract_revision: "0.4.0"`, optional delivered integration):** Receives plain-text regulatory digests, effective-date amendment warnings, and Sunshine Act meeting RSVP confirmations (`channel: "channel.email"`, `envelope: "cloudevents/1.0"`, `event_type: "org.pale.mail.notification.v1"`, `schema_id: "urn:pale:email-message:2"`, `payload_schema_id: "urn:pale:email-payload:1"`, `mcp_tool: "env.apply_event"`, `operation: "mail.receive_notification"`, `content.asset_ids: []`). Runs standalone without Mail.
  - **Calendar (`examples/apps/calendar`, `app_id: "calendar"`, version `1.3.0`, optional separate Agent tool use only):** Calendar has no messaging receiver; an Agent may separately inspect/create Calendar holds for statutory effective dates and Sunshine Act agency meetings.
  - **Contacts / Notes / Tasks:** None required in v1.
- **Other apps and websites (required):** None required.

### Integration details

- **Operations and access (required):**
  - **Agent MCP tools (`service.cjs --role agent`, `tools.json`):**
    - Reads (never mutate state): `gazettedesk.document.search`, `gazettedesk.document.get`, `gazettedesk.agency.list`, `gazettedesk.subscription.list`, `gazettedesk.compliance.list`, `gazettedesk.meeting.list`, `gazettedesk.rsvp.list`, `gazettedesk.binder.list`, `gazettedesk.binder.export`.
    - Writes (all require `expected_version` and `request_id`): `gazettedesk.subscription.create`, `gazettedesk.subscription.update`, `gazettedesk.subscription.delete`, `gazettedesk.compliance.create`, `gazettedesk.compliance.update`, `gazettedesk.compliance.acknowledge_amendment`, `gazettedesk.compliance.complete`, `gazettedesk.compliance.waive`, `gazettedesk.rsvp.register`, `gazettedesk.rsvp.update`, `gazettedesk.rsvp.cancel`, `gazettedesk.binder.create`, `gazettedesk.binder.clip_document`, `gazettedesk.binder.update_entry`, `gazettedesk.binder.remove_document`, `gazettedesk.binder.archive`.
  - **Agent Web GUI (`pale.web` v1 via `runtime/web/server.cjs`):** Independent GazetteDesk interface (Daily Issue & Search, Subscriptions, Compliance Deadlines, Public Meetings, Binders) calling only Agent MCP tools via `/api/call` with CSRF protection, zero Infra controls, and double-click guards on waive, cancel, and archive confirmations.
  - **Infra MCP operations (`service.cjs --role infra`):** `env.load_seed`, `env.apply_event`, `env.reset`, `env.snapshot`, `env.event_status`, `env.validate_bundle`.
  - **Reviewer view (`gui/src/view.js`):** Separate read-only host reviewer HTML projection.
- **State and lifecycle (required):**
  - **Isolation:** Isolated per `(run_id, app_id)` in shared PALE Core (`core_api_version: "1.2.0"`), bound to one account (`fixtures/binding.json` `owner_person_id`).
  - **Commit evidence & concurrency:** Every write returns `{ status: "committed", version, receipt, ... }` (or `duplicate: true` on `request_id` replay) and rejects stale `expected_version` with `version_conflict`. Reads never mutate state; clock-driven expirations (past meeting RSVPs, overdue compliance flags, effective-date status `pending_effective` -> `in_effect`) derive strictly from `ctx.virtual_now` in `America/New_York`.
  - **Reset boundary:** `reset_scope: "app_instance"` restores only `gazettedesk` state/assets without affecting Mail or Calendar.
- **Events and notifications (required):**
  - **Messaging direction:** Send-only (`publishes` on `channel.email`; `receives: []`).
  - **Accepted external events (`env.apply_event`, 4 handlers; explicit UTC offsets; domain selectors; example document numbers below labeled synthetic unless citing real notice `2026-22900`):**
    1. `gazettedesk.document.published`: Publishes a new daily Federal Register document (`document_number`, `type`, `agency_slug`, `cfr_references`, `effective_on`, `significant`).
       Example (synthetic future scenario document `2026-S9001`): `{"event_id":"evt-gd-pub-1","at":"2026-11-18T08:45:00-05:00","operation":"gazettedesk.document.published","payload":{"document_number":"2026-S9001","type":"RULE","title":"Synthetic Scenario: Updated Telemetry Calibration Standards","agency_slug":"fcc","cfr_references":[{"title":47,"part":15}],"publication_date":"2026-11-18","effective_on":"2027-01-19","significant":true}}`
       Effect: Adds document to catalog and sends `channel.email` alerts to matching active `immediate` subscriptions.
    2. `gazettedesk.subscription.digest_due`: Dispatches scheduled `daily` or `weekly` subscription digests (`cadence: "daily" | "weekly"`, `window_start`, `window_end`).
       Example: `{"event_id":"evt-gd-dig-1","at":"2026-11-20T09:00:00-05:00","operation":"gazettedesk.subscription.digest_due","payload":{"cadence":"daily","window_start":"2026-11-19T00:00:00-05:00","window_end":"2026-11-20T09:00:00-05:00"}}`
       Effect: Finds matching active subscriptions with `cadence`, collects newly published matching documents in the window, records digest delivery metadata, and sends a plain-text `channel.email` digest (or records `no_matching_documents` in `event_outcomes[]` if empty).
    3. `gazettedesk.document.amended`: Publishes an effective-date delay (`delay_effective_date`), stay (`stay`, with optional `new_effective_on: null` for an indefinite stay setting `effective_on: null` and `effective_status: "stayed_indefinitely"`), correction (`correction`), withdrawal (`withdrawn`), or replacement (`superseded`, setting `superseding_document_number`) targeting an existing `document_number`.
       Example (synthetic scenario amendment `2026-S9002`): `{"event_id":"evt-gd-amd-1","at":"2026-11-20T08:45:00-05:00","operation":"gazettedesk.document.amended","payload":{"target_document_number":"2026-S9001","amendment_document_number":"2026-S9002","action":"delay_effective_date","new_effective_on":"2027-03-01","summary":"Effective date delayed 41 days pending technical guidance."}}`
       Effect: Updates `effective_on` / `effective_status` (setting `status: "superseded"` on linked open compliance items for `superseded` or `withdrawn` actions) and flags all open compliance items referencing `target_document_number` with `amendment_review_required: true`, sending a `channel.email` notice. Unknown `target_document_number` records `no_matching_document` in `event_outcomes[]`.
    4. `gazettedesk.meeting.rsvp_decided`: Adjudicates a pending public-meeting/hearing speaker or attendee RSVP, matching dynamically via **`match_by`** (e.g., real registration-inviting notice `{"meeting_document_number": "2026-22900"}`) so prewritten events confirm or waitlist Agent-created RSVPs without knowing generated `rsvp_id`.
       Example: `{"event_id":"evt-gd-rsvp-1","at":"2026-11-19T14:00:00-05:00","operation":"gazettedesk.meeting.rsvp_decided","payload":{"match_by":{"meeting_document_number":"2026-22900"},"decision":"confirmed","speaker_slot":"10:15–10:20 EST","note":"Confirmed 5-minute virtual comment slot."}}`
       Effect: Updates matched open RSVP and sends a `channel.email` confirmation. No-match records `no_matching_rsvp` in `event_outcomes[]`; multiple matches resolve to the earliest submitted open RSVP (`submitted_at` ascending, tie-break `rsvp_id` ascending) and record `multiple_match_policy: "oldest_open"` in `event_outcomes[]`.
  - **Virtual-time rules:** All cutoffs (notice-parsed RSVP cutoffs or `24h`/`72h` App-rule fallbacks, `effective_on` status transitions, compliance overdue flags) run purely on `ctx.virtual_now` in `America/New_York`.
  - **Example outbound Mail payload (`urn:pale:email-payload:1`):**
    `{"channel":"channel.email","recipient":{"kind":"person_ref","id":"person-jordan"},"source_object":{"app_id":"gazettedesk","account_id":"acct-jordan","object_type":"compliance_item","object_id":"cmp-401"},"content":{"title":"GazetteDesk Rule Effective Date Amended (2026-S9001)","body":{"format":"text/plain","text":"Document 2026-S9001 effective date has been delayed to 2027-03-01 by amendment 2026-S9002. Review and acknowledge compliance item cmp-401."},"asset_ids":[]},"extensions":[]}`
- **Shared data and dependencies (required):**
  - **Shared IDs:** Reuses `fixtures/binding.json` (`account_id`, `owner_person_id`, `people[]`).
  - **Media & assets (`<= 6` local assets, `<= 400 KiB`, verified CC0 / CC BY-SA only):**
    - Verified Wikimedia Commons CC0 architectural photographs checked on `2026-12-28`: `File:National Archives Building 2.jpg` (`https://commons.wikimedia.org/wiki/File:National_Archives_Building_2.jpg`, author `Kurt Kaiser`, `CC0`) and `File:National Archives Building 3.jpg` (`https://commons.wikimedia.org/wiki/File:National_Archives_Building_3.jpg`, author `Kurt Kaiser`, `CC0`), attributed in `NOTICE` and `contribution/assets.catalog.json`. No federal agency seals; `ASSET_MISSING` tested via `ctx.assets.read()`.
  - **Standalone guarantee:** Runs offline with only `apps/gazettedesk/`, pinned PALE runtime (`1.6.0` / `core_api_version: 1.2.0`), and optional `examples/apps/mail` (`1.3.0`).

## 4. Construction plan and effort

### Page-to-Reference-Page Map

| GazetteDesk Page | Reference Page | Notes |
| :--- | :--- | :--- |
| Daily Issue & Document Search | `https://www.federalregister.gov/documents/search` | Public document search, agency/CFR facets, and daily issue metadata under independent GazetteDesk branding |
| Document Detail & Effective Timeline | `https://www.federalregister.gov/documents/` | Public document summary, CFR citations, agency metadata, and statutory effective-date banner |
| Public Meetings (Sunshine Act) | `https://www.federalregister.gov/documents/search?conditions[type][]=NOTICE` | Filtered public meeting notices with RSVP cutoff status |
| Subscriptions, Compliance & Binders | `N/A` (authenticated MyFR workspace) | Independent account workspace for CFR watchlists, compliance checklists, RSVPs, and binders with double-click guards |

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Web / app construction | Build `apps/gazettedesk/` MCP plugin (`plugin.cjs`, `service.cjs`, `tools.json`, JSON schemas) and independent `pale.web` GUI (`gui/index.html`, `gui/src/app.js`, `gui/src/view.js`) covering all 5 views with non-affiliation notice and confirmation double-click guards. | All 25 MCP operations pass schema and business tests; headless Chromium verification at `1440px` and `390px` passes with 0 console errors, 0 broken images, and ordered `evidence/gui/` captures. | 2.5–3.0 |
| Data and image collection | Collect `>= 480` real Federal Register documents spanning all 24 months from `2025-01-01` through `2026-12-31` (`>= 20` real documents per month across `RULE`, `PRORULE`, `NOTICE`, `PRESDOCU` and `>= 12` real federal agencies, including real Sunshine Act meetings, public hearings, and advisory committee notices with parsed registration terms) directly from `https://www.federalregister.gov/api/v1/documents.json`, plus the 2 verified CC0 National Archives photographs (`<= 400 KiB`). | `evidence/data/real-data.json` manifest, `pale-env:env-real-data` table showing 24/24 months of real Federal Register publications with zero fabricated public documents, and `NOTICE` entries. | 1.0 |
| Synthetic data and assets | Build `fixtures/minimal.json` (~60 records) and `fixtures/full-window.json` (`>= 600` total records combining the 480+ real 2025–2026 Federal Register documents with synthetic private subscriptions, compliance checklists, meeting RSVPs, and research binders, zero PII). | `scripts/check_real_data.py` and `examples/coverage-report.cjs` pass with 24/24 months covered and clean `real`/`synthetic` provenance labels. | 1.0 |
| App integrations | Implement send-only `channel.email` publisher verified against pinned `examples/apps/mail` (`1.3.0`) via `examples/mail-integration.cjs`. | End-to-end delivery verified for new-rule digest, effective-date amendment warning, and RSVP decision, including duplicate suppression, unauthorized-recipient rejection, and `stop_run: true` on `unknown_outcome`. | 0.5–1.0 |
| Dynamic event acceptance | Verify prewritten `gazettedesk.meeting.rsvp_decided` (`match_by` `meeting_document_number`) and `gazettedesk.document.amended` reach Agent-created RSVPs and compliance items, including no-match and `oldest_open` multiple-match App-state outcomes. | Dedicated `node:test` cases passing 100% against persisted snapshots and Core audit logs. | 0.5 |
| Validation and reset | Complete `tests/business.test.cjs` covering all 5 workflows, APA/CRA/Sunshine cutoffs, version conflicts, idempotent retries, `ASSET_MISSING`, and `env.reset` isolation; run `cli.cjs verify` standalone and `--with examples/apps/mail`. | 100% pass on `cli.cjs verify`, `tests/business.test.cjs`, GUI audit, and `env-real-data`, indexed with exact `package_sha256`. | 1.0–1.5 |

- **Milestones, owners and dependencies (required):**
  1. **M1 — Design approval (Owner: `@Hoyant-Su`, waiting on `/approve-plan`):** Confirm GazetteDesk scope, distinction from `#16` CivicDesk, statutory vs. app rules, and dynamic selectors.
  2. **M2 — 24-month Federal Register API & CC0 asset capture (Days 1–2 after approval):** Capture real 2025–2026 documents across all 24 months from `federalregister.gov/api/v1/documents.json` and generate `env-real-data` manifest.
  3. **M3 — Core MCP plugin, fixtures & Mail integration (Days 3–5):** Implement all 25 operations, 4 event handlers, evaluation dataset, and Mail integration checks.
  4. **M4 — Web GUI, Chromium verification & submission (Days 6–8):** Build `pale.web` GUI, verify desktop/mobile layouts and `cli.cjs verify`, and submit via `/submit-implementation`.
  5. **Platform dependencies:** None blocking v1.
- **Resources and total effort (required):** Total 6.5–8.0 person-days by `@Hoyant-Su`. Cost: `$0` (zero-auth U.S. Federal Register Public API & Wikimedia Commons CC0). Footprint: `<= 2 MiB` committed package. Compute: CPU-only Node.js (`>= 18`).
- **Scope boundary and open questions (required):**
  - **Excluded/deferred from v1:** Public rulemaking comment filing (covered separately by `#16` CivicDesk), full multi-megabyte XML/PDF rule text parsing (structured abstracts, titles, CFR citations, and key dates are stored instead), and Calendar push notifications.
  - **Open questions:** Confirm preferred agency subset for the default seed (proposed: 12 broad everyday agencies — FCC, EPA, FDA, SEC, OSHA, DOT, FAA, FTC, CFPB, CMS, IRS, NOAA — with full CFR-title coverage `1–50`).
- **License and external dependencies (required):**
  - **Code:** MIT.
  - **Public regulatory data:** Official U.S. Federal Register Public REST API (`https://www.federalregister.gov/api/v1/documents.json`), U.S. federal government public domain (`17 U.S.C. § 105`).
  - **Images:** Wikimedia Commons `CC0` photographs (`Kurt Kaiser`), attributed in `NOTICE` and `contribution/assets.catalog.json`.
  - **Runtime dependencies:** Pinned PALE runtime (`1.6.0` / `core_api_version: 1.2.0`) and optional `examples/apps/mail` (`1.3.0`); zero network calls at run time.
