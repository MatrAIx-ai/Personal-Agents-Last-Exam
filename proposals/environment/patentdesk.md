# Environment Track proposal

**PR title format:** `[Environment Proposal] [<Domain>] <App or website name>`

Example: `[Environment Proposal] [Work & business] Google Calendar`

## 1. App and domains

- **Authors / GitHub handles (required):** Dominic (`@Dominic789654`)
- **Reference app or website / URL (required):** PatentDesk, an independently branded synthetic personal patent portfolio, Office Action (OA) response, maintenance-fee, and prior-art monitoring workspace; workflow and layout references: USPTO Patent Center (https://patentcenter.uspto.gov/) and Google Patents (https://patents.google.com/)
- **Primary domain (required):** Public service & law
- **Secondary domains (optional):** Work & business

### Domain names

<table>
<tr><td>💳 <strong>Money &amp; insurance</strong></td><td>🛍️ <strong>Shopping &amp; groceries</strong></td><td>✈️ <strong>Travel &amp; commuting</strong></td></tr>
<tr><td>🩺 <strong>Health &amp; care</strong></td><td>🍽️ <strong>Food &amp; dining</strong></td><td>💬 <strong>Social &amp; communities</strong></td></tr>
<tr><td>🏠 <strong>Home &amp; utilities</strong></td><td>🏛️ <strong>Public service &amp; law</strong></td><td>🎬 <strong>Media &amp; entertainment</strong></td></tr>
<tr><td>📚 <strong>Learning &amp; research</strong></td><td>💼 <strong>Work &amp; business</strong></td><td>📰 <strong>News &amp; information</strong></td></tr>
<tr><td>🌤️ <strong>Weather &amp; outdoors</strong></td><td>🎮 <strong>Games &amp; play</strong></td><td>🏃 <strong>Fitness &amp; wellbeing</strong></td></tr>
</table>

## 2. What you plan to build

**✍️ Your answer (required):** PatentDesk is a resettable, single-account personal patent portfolio, Office Action (OA) response, maintenance-fee, and prior-art monitoring workspace. An agent acting for an independent inventor, startup founder, or university researcher must reconcile personal constraints (annual maintenance-fee budget caps, do-not-renew / abandonment lists, CPC/IPC competitor watchlists, and prior draft responses) against dynamically arriving Office Actions, newly cited prior-art references, fee-window notices, and status changes—blocking response or fee-authorization finalization whenever an unaddressed prior-art conflict, expired statutory deadline, or hard personal budget/abandonment rule is violated. PatentDesk exposes exactly **18 Agent MCP business tools (12 Read + 6 Write)**, **5 Infra event handlers**, and **3 interactive Web Host GUI workspaces** over one shared state store.

### Core entities and state machines

- **Entities:**
  - `account`: one personal user account per App instance (stores `account_id`, `entity_size` (`micro` | `small` | `large`), display timezone `America/New_York`, and default notification preferences).
  - `patent_record`: immutable public bibliographic & prosecution snapshot keyed by `patent_id` (e.g., `US-12104882-B2`, `US-20250114209-A1`), with `application_number`, `publication_number`, `title`, `cpc_codes[]`, `assignee_name`, `filing_date`, `publication_date`, `legal_status` (`pending` | `non_final_oa` | `final_oa` | `allowed` | `granted` | `abandoned` | `expired`), `is_user_owned` (boolean), authored factual abstract summary, and field-level `provenance` (`real_public` | `synthetic_period_completion` | `synthetic_private`).
  - `office_action`: prosecution notice keyed by `oa_id`, linked to `patent_id`, with `oa_type` (`NON_FINAL_REJECTION` | `FINAL_REJECTION` | `RESTRICTION_REQUIREMENT` | `NOTICE_OF_ALLOWANCE`), `mailed_at`, `shortened_statutory_due_at`, `max_extended_due_at`, `cited_prior_art_ids[]`, `statutory_grounds[]` (e.g., `35_USC_102`, `35_USC_103`, `35_USC_112`), and status (`open` → `responded` | `superseded` | `abandoned`).
  - `maintenance_fee`: fee window record keyed by `fee_id`, linked to `patent_id`, with `window_stage` (`3.5_year` | `7.5_year` | `11.5_year`), `base_amount_usd`, `surcharge_amount_usd`, `window_open_at`, `regular_due_at`, `grace_due_at`, and persisted status (`scheduled` | `authorized` | `paid` | `waived_abandoned` | `cancelled`). Derived display flags (`upcoming` | `in_grace_period` | `past_due`) are computed at read time against `virtual_now` without mutating state.
  - `watch_rule`: account-owned monitoring rule keyed by `watch_id` with `revision` history, targeting specific `cpc_codes[]`, `assignee_names[]`, or `patent_ids[]`, with trigger options (`notify_on_new_publication`, `notify_on_oa`, `notify_on_prior_art`, `notify_email`), and status (`active` ↔ `paused` → `deleted`).
  - `guardrail_policy`: account-owned personal discipline rule keyed by `policy_id` with `status` (`active` | `paused` | `deleted`) and two strict enforcement tiers:
    - **Hard-block policies (`enforcement: "hard_block"`, cannot be bypassed by Agent self-acknowledgement):** `annual_fee_budget_cap_usd` (blocks fee authorization if cumulative authorized/paid fees for the calendar year would exceed cap), `do_not_renew_patent_ids` (blocks fee authorization for explicitly earmarked abandonment candidates), and `block_submission_on_unaddressed_prior_art` (blocks OA response submission if any `cited_prior_art_ids` lacks an explicit disposition in the draft).
    - **Soft-warning policies (`enforcement: "soft_warning"`, may be explicitly acknowledged with a recorded `acknowledgement_reason`):** `grace_period_surcharge_warning`, `deadline_within_14_days_warning`.
  - `docket_alert`: generated alert tied to `(watch_id_or_system, patent_id, source_event_id)` with lifecycle `unread` → `acknowledged` | `dismissed` | `escalated`.
  - `response_draft`: account-owned OA response or fee-authorization work item (`draft` → `submitted` → `archived`, or `draft` → `archived`) linked to `patent_id` and `oa_id` (or `fee_id`), holding `addressed_prior_art_ids[]`, `claim_amendment_summary`, `authorized_fee_usd`, and `soft_warning_acknowledgements[]`. Submission runs deterministic validation against all `hard_block` policies and statutory deadline bounds.

### Main workflows (complete end-to-end paths)

1. **W1 — Public Patent & Prior-Art Search:** Search patents by publication/application number, CPC/IPC code, assignee, legal status, or date window; inspect bibliographic facts, prosecution timeline, cited prior art, and related family records. Error paths: `PATENT_NOT_FOUND`, `INVALID_CPC_FILTER`.
2. **W2 — Watchlist & Personal Guardrail Management:** Create, update, pause, resume, and delete `watch_rule` and `guardrail_policy` records with optimistic concurrency (`expected_version`, `request_id`). Error paths: `VERSION_CONFLICT`, `INVALID_BUDGET_CAP`, `POLICY_NOT_FOUND`; idempotent replay returns the original receipt without duplicate writes.
3. **W3 — Docket Alert Triage, Maintenance-Fee Tracking & Mail Notification:** Inspect `docket_alert` items and `maintenance_fee` schedules (with read-time `upcoming`/`in_grace_period`/`past_due` status); triage alerts; authorize or mark abandonment for maintenance fees subject to hard budget and do-not-renew guardrails; inspect deterministic outbound Mail notices. Error paths: `HARD_BUDGET_CAP_EXCEEDED`, `DO_NOT_RENEW_BLOCK`, `MAIL_DELIVERY_REJECTED`.
4. **W4 — OA Response Drafting, Pre-Flight Validation & Submission:** Create/edit `response_draft` (`draft.upsert`), run non-mutating validation (`draft.validate`), submit (`draft.submit`), or archive (`draft.archive`). If a new `prior_art_cited` or superseding `office_action_issued` event arrives before submission, `draft.submit` deterministically rejects with `UNADDRESSED_PRIOR_ART_BLOCK` or `SUPERSEDED_OA_BLOCK` until reconciled.
5. **W5 — Deterministic Prosecution & Fee Events (Infra-only):** Apply `office_action_issued`, `prior_art_cited`, `maintenance_fee_due`, `patent_status_changed`, and `deadline_extended` via `env.apply_event`, updating prosecution/fee state, evaluating active `watch_rule`s, generating `docket_alert`s, and queuing outbound Mail notices when configured.

### Overlap and added value relative to existing proposals

- **Existing `Public service & law` PRs (`#606 Venire` & `#539 SummonsDesk` jury portals, `#513 Merrowby` passport, `#515 Hushgrove` state privacy portal, `#471 FoilDesk` FOIA, `#535 Creelpass` fishing licenses, `#343 Tax`):** None models intellectual property, patent prosecution timelines, Office Action prior-art rebuttal workflows, CPC/IPC competitor monitoring, or patent maintenance-fee budget guardrails.
- **Existing `Work & business` PRs (`#517 Quirewell` journal submission, `#578 RevisionDesk`, `#469 Slotwell`):** Cover academic journals, model releases, or meeting scheduling, with zero overlap with patent prosecution or USPTO statutory fee/OA workflows.

## 3. Potential app connections

- **Internal personal apps (required):**
  - **Mail 1.3.0 (`examples/apps/mail`, optional, DELIVERED in v1 for W3 & W5):** Send-only notification publishing on `channel.email` (`urn:pale:email-message:2`) verified against `examples/apps/mail/contribution/contribution.json` (`mail.receive_notification` via `env.apply_event`) and `examples/apps/mail/schemas/router-message.schema.json`. PatentDesk records deterministic outbound notices in its own state and runs completely standalone when Mail is omitted.
  - **Calendar 1.3.0, Notes 1.0.0, Files 1.0.0 (DEFERRED to v2):** Explicitly out of v1 scope to keep the 14-day single-author delivery focused and thoroughly verified. Future Tasks may still combine PatentDesk with those Apps via separate Agent tool calls, but v1 declares no integration or evidence claim for them.
- **Other apps and websites (required):** None at runtime. Live `uspto.gov` and `patents.google.com` endpoints are never contacted at runtime; all evaluation data is packaged offline and new prosecution notices arrive solely via deterministic Infra `env.apply_event` calls.

### Integration details

- **Operations and access (required):** Standalone dual-surface package under `apps/patentdesk/` targeting public runtime `1.6.0` (Core API `1.2.0`, contribution revision `0.4.0`):
  1. **Agent stdio MCP (`service.cjs --role agent`) — locked at exactly 18 tools (12 Read + 6 Write):**
     - **Read (12):** `patentdesk.patent.search`, `patentdesk.patent.get`, `patentdesk.oa.list`, `patentdesk.oa.get`, `patentdesk.fee.list`, `patentdesk.watch.list`, `patentdesk.policy.list`, `patentdesk.alert.list`, `patentdesk.draft.list`, `patentdesk.draft.validate` (returns full draft details plus non-mutating guardrail/prior-art/deadline diagnostics), `patentdesk.budget.summary`, `patentdesk.outbound.list`.
     - **Write (6, all require `expected_version` and `request_id`):** `patentdesk.watch.upsert` (create/update/pause/resume/delete via `status`), `patentdesk.policy.upsert` (create/update/pause/resume/delete via `status`), `patentdesk.alert.triage` (`acknowledged`/`dismissed`/`escalated`), `patentdesk.fee.decide` (`authorized` | `waived_abandoned`, enforcing `hard_block` budget & do-not-renew policies), `patentdesk.draft.upsert` (create/update draft + soft-warning acknowledgement), `patentdesk.draft.submit_or_archive` (atomic `action: "submit" | "archive"` enforcing all hard guardrails on submit).
  2. **Interactive Web GUI (`gui/index.html`, `gui/src/app.js`, declared via `contribution/gui.json`)**: served by `runtime/web/server.cjs` as the user/Agent CUA business interface with **3 focused workspaces** over the exact same state store: (1) **Patent & Prior-Art Explorer**, (2) **Deadlines, Fees & Watchlists**, and (3) **OA Response Workspace**. Zero embedded admin/reset/event-injection controls.
  3. **Infra management MCP (`service.cjs --role infra`)**: standard Core administrative operations (`env.reset`, `env.load_seed`, `env.apply_event`, `env.snapshot`, `env.event_status`, `env.validate_bundle`, plus `env.advance_time`).
- **State and lifecycle (required):**
  - Core persists isolated state under `<state-dir>/<run>/patentdesk.json`.
  - **Injectable personal history (`env.load_seed`):** Tasks can seed `account`, user-owned `patent_record[]`, historical `office_action[]`, `maintenance_fee[]`, `watch_rule[]`, `guardrail_policy[]`, `docket_alert[]`, `response_draft[]`, and `virtual_now`.
  - **Concurrency & idempotency:** All 6 Write tools enforce optimistic concurrency via `expected_version` (`{epoch, revision}`) and deduplication via `request_id`. Rejected calls leave business state unchanged and append a denial row to Core `state.audit`.
  - **Time & reset boundary:** `env.advance_time` advances only PatentDesk's virtual clock and does **not** fire background timers; derived `in_grace_period`/`past_due` display states are computed on read without mutating business data. `env.reset` restores only PatentDesk's loaded seed and clock; messages already committed to an external Mail instance remain in Mail unless reset separately by Infra.
- **Events and notifications (required):**
  - **Accepted Infra events (`env.apply_event`, 5 operations):**
    1. `patentdesk.office_action_issued`: appends `office_action`, updates patent `legal_status` (`non_final_oa` / `final_oa`), supersedes any prior open OA on that application, generates alerts, and queues Mail notice if watched. Error: unknown `patent_id` or duplicate `oa_id`.
    2. `patentdesk.prior_art_cited`: attaches newly cited prior-art patent ID to an open `office_action`, invalidating unaddressed `response_draft`s and triggering alerts. Error: unknown `oa_id` or closed OA.
    3. `patentdesk.maintenance_fee_due`: creates/opens a `maintenance_fee` window for a granted patent and emits a docket alert. Error: non-granted patent or invalid date ordering (`window_open_at > regular_due_at > grace_due_at`).
    4. `patentdesk.patent_status_changed`: updates `legal_status` (e.g., `allowed`, `granted`, `abandoned`, `expired`) and notifies matching watch rules. Error: unknown `patent_id` or invalid status enum.
    5. `patentdesk.deadline_extended`: updates an open OA's `shortened_statutory_due_at` within `max_extended_due_at` and records extension fee impact. Error: exceeds `max_extended_due_at` or OA not open.
  - **Example Infra event envelope:**
    ```json
    {
      "event_id": "evt-oa-20260715-001",
      "at": "2026-07-15T14:00:00-04:00",
      "operation": "patentdesk.office_action_issued",
      "payload": {
        "patent_id": "US-20250114209-A1",
        "oa_id": "OA-2026-0042",
        "oa_type": "NON_FINAL_REJECTION",
        "mailed_at": "2026-07-15",
        "shortened_statutory_due_at": "2026-10-15",
        "max_extended_due_at": "2027-01-15",
        "statutory_grounds": ["35_USC_103"],
        "cited_prior_art_ids": ["US-11892310-B2"]
      }
    }
    ```
  - **Outbound Mail notification (`messaging.publishes`, exact `urn:pale:email-message:2` wire format):**
    ```json
    {
      "specversion": "1.0",
      "id": "pdk-evt-oa-20260715-001-a1",
      "source": "urn:pale:app:patentdesk:account:acct_inventor_01",
      "type": "org.pale.mail.notification.v1",
      "time": "2026-07-15T14:00:00-04:00",
      "datacontenttype": "application/json",
      "dataschema": "urn:pale:email-payload:1",
      "data": {
        "channel": "channel.email",
        "recipient": { "kind": "app_account_ref", "app_id": "mail", "id": "mb_inventor_01" },
        "source_object": { "app_id": "patentdesk", "account_id": "acct_inventor_01", "object_type": "docket_alert", "object_id": "alert_0042" },
        "content": {
          "title": "[PatentDesk] Non-Final Office Action: US-20250114209-A1",
          "body": { "format": "text/plain", "text": "Office Action OA-2026-0042 mailed 2026-07-15 (due 2026-10-15) citing US-11892310-B2." },
          "asset_ids": []
        },
        "extensions": []
      }
    }
    ```
    Local alert commit and Mail delivery receipt remain strictly separated: rejected delivery leaves Mail unchanged and records `delivery_status: "rejected"`; unknown receipt halts for reconciliation.
- **Shared data and dependencies (required):** Zero required package dependencies (`dependencies.required_apps: []`). Runs standalone on public runtime `1.6.0` (Node.js 18+, zero external npm runtime dependencies). Recipient binding (`account_id` → Mail `id`) is supplied by Infra assembly/grants, never hard-coded inside PatentDesk.

## 4. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Web / app construction | Build `apps/patentdesk/` package (Core plugin, locked 18 MCP tools, 5 Infra event handlers, hard/soft guardrail validator, and **3 Web Host GUI workspaces**). Capture redacted reference screenshots from public USPTO Patent Center / Google Patents search & detail pages for GUI layout comparison (no brand logos copied). | End-to-end tests for W1–W5 including all error/conflict/cancel paths; reference vs. implemented GUI comparison report (`gui-layout-compare`) across all 3 workspaces + ordered browser/MCP interaction sequences. | 4 person-days |
| Data and image collection | Curate verified real public USPTO patent bibliographic records (~60 real patents/publications across 6 CPC technology classes, published 2025–2026 including Nov 2026 anchors) from public-domain US government patent records (patent numbers, titles, CPC codes, assignees, filing/publication dates). | `contribution/dataset.json` + factual anchor audit report showing per-record `date_verified`, USPTO public source reference, and SHA-256 hash of collected metadata snapshots. | 2 person-days |
| Synthetic data and assets | Complete 24-month evaluation timeline covering **2025-01-01 through 2026-12-31** (~450–600 prosecution, prior-art, and maintenance-fee events) anchored in real 2025–2026 USPTO publication records; synthesize private user-owned portfolio entries, Office Actions, fee schedules, watch rules, guardrails, and draft responses with explicit field-level provenance (`real_public` / `synthetic_period_completion` / `synthetic_private`). | Coverage report computed in `America/New_York` over actual `fixtures/seed-full.json` (separate from `fixtures/seed-smoke.json`): monthly counts across all 24 months, type/real-vs-synthetic breakdown, global unique dates, and live `env.load_seed` + MCP search verification. | 2.5 person-days |
| App integrations | Implement optional send-only `channel.email` publisher (`urn:pale:email-message:2`) for Mail 1.3.0; verify `npm run contracts:check`. | Real dependency demonstration with `examples/apps/mail` (`app:verify --with examples/apps/mail`): verifies actual Mail inbox commit + receipt, ungranted-recipient rejection (Mail state unchanged), idempotent replay, and unknown-receipt handling. | 1.5 person-days |
| Validation and reset | Full unit/business test suite (all 18 tools, 5 events, hard vs. soft guardrails, statutory deadline & budget cap enforcement, `env.reset`, `env.advance_time`, `app:verify`), plus browser CUA smoke tests across all 3 workspaces. | Reproducible `evidence/README.md` index linking exact Node/runtime versions, `npm test` + `app:verify` reports, GUI comparison report, Mail integration trace, and 24-month data coverage audit. | 2 person-days |

- **Milestones, owners and dependencies (required):**
  - Owner: `@Dominic789654` (single author, calibrated to 14-calendar-day v1 SLA).
  - **Days 1–2:** Collect & verify ~60 real USPTO public bibliographic anchors (2025–2026, incl. Nov 2026) and build provenance manifest.
  - **Days 3–5:** Generate 24-month synthetic prosecution/fee timeline and private user fixtures (`seed-full.json` & `seed-smoke.json`); pass coverage/consistency audits.
  - **Days 6–8:** Implement Core plugin, 18 MCP tools, 5 Infra events, and guardrail state machine; pass `npm test`.
  - **Days 9–10:** Build 3 Web Host GUI workspaces sharing exact state with MCP; run browser interaction checks.
  - **Day 11:** Run real Mail 1.3.0 integration tests (success, rejection, retry, unknown receipt) and `npm run contracts:check`.
  - **Days 12–13:** Run full `app:verify`, capture GUI layout comparisons, assemble `evidence/README.md`, and perform clean-environment reproduction.
  - **Day 14:** Buffer for final fixes and `/submit-implementation`.
  - Related PRs (non-blocking, zero overlap): `#606`, `#539`, `#513`, `#515`, `#471`.
- **Resources and total effort (required):** ~12 person-days total (fits 14-calendar-day v1 SLA); ~2–6 MB offline JSON dataset committed to the repository; runs locally on Node.js 18+ with zero external API costs.
- **Scope boundary and open questions (required):**
  - **Explicitly deferred to v2:** Calendar 1.3.0 / Notes 1.0.0 / Files 1.0.0 integrations; real payment-gateway execution for USPTO fees (v1 tracks internal authorization state only); international PCT/EPO/CNIPA filing trees; full PDF patent document/drawing bundling.
  - **Open decision for design review:** Confirm whether limiting v1 to US USPTO prosecution & fee schedules (with `America/New_York` statutory dates) is the preferred baseline before any multi-jurisdiction expansion in v2.
- **License and external dependencies (required):**
  - **Code, schemas, and synthetic user fixtures:** MIT License.
  - **Data & licensing matrix:**
    - *Public USPTO patent bibliographic facts (patent/application numbers, titles, CPC codes, assignees, filing/publication dates):* public-domain US federal government records (17 U.S.C. § 105 / USPTO Open Data) retained with explicit source references.
    - *Abstract/claim summaries:* independently authored concise summaries grounded in public bibliographic facts (no bulk redistribution of third-party PDFs or brand logos).
    - *Reference GUI screenshots:* captured from public pages, redacted of personal/session info, and submitted strictly as review evidence.
    - *User-owned prosecution dockets, OA drafts, budgets, and watchlists:* 100% synthetic private data.
  - **External runtime dependencies:** None.
