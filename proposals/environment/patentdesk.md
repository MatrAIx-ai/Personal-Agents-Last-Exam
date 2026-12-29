# Environment Track proposal

**PR title format:** `[Environment Proposal] [<Domain>] <App or website name>`

Example: `[Environment Proposal] [Work & business] Google Calendar`

## 1. App and domains

- **Authors / GitHub handles (required):** Dominic (`@Dominic789654`)
- **Reference app or website / URL (required):** PatentDesk, an independent workspace modeled on [Google Patents](https://patents.google.com/), [USPTO public Patent Center](https://patentcenter.uspto.gov/) and the [USPTO Patent Maintenance Fees Storefront](https://fees.uspto.gov/MaintenanceFees).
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

**✍️ Your answer (required):** PatentDesk lets an inventor monitor US patents, respond to Office Actions (OAs) and manage maintenance fees under a personal budget. An agent must reconcile new citations, changed deadlines and renewal instructions with earlier drafts and commitments. Public records support research and monitoring. Only explicitly synthetic cases belong to the user. The app exposes **18 Agent MCP tools (12 Read + 6 Write)**, **6 Infra event handlers** and **8 Web GUI routes** over one store.

### Core entities and state machines

- `account` holds `account_id`, `entity_size` (`large` | `small` | `micro`), notification preferences and the `America/New_York` business calendar.
- `patent_record` stores `patent_id`, `application_number`, `publication_number`, `title`, `cpc_codes[]`, `ipc_codes[]`, `assignee_name`, family links, `filing_date`, `publication_date`, `grant_date`, `legal_status`, `provenance` and `is_user_owned`. The record includes the full `abstract` and links to the evidence below.
  - `claims[]` with `claim_number`, `status` (`original` | `amended` | `cancelled` | `new`), `depends_on` (claim numbers) and `text`, versioned so each OA points to the claims under examination.
  - `specification_passages[]` with `passage_id`, `section`, `paragraph_ref` and `text`, including every passage referenced in a draft or rejection.
  - `file_history[]` with the complete public transaction chronology through the snapshot date, including dates, transaction codes and document IDs. `drawings[]` maps figure numbers to USPTO source pages, offline PNG asset IDs and crop coordinates.
- `office_action` links `oa_id` to `patent_id`, claim version, `oa_type`, `mailed_at`, original `shortened_statutory_due_at`, `effective_due_at`, `max_extended_due_at`, extension purchases and status (`open` → `responded` | `superseded` | `abandoned`). Store `examiner_summary` and `rejections[]` with `rejection_id`, `statutory_ground` (e.g. `35_USC_102`, `35_USC_103`, `35_USC_112`), `affected_claims[]`, `cited_references[]` and full `examiner_text` for each rejection. Each citation carries `cited_patent_id`, `publication_number`, `pinpoint` (e.g. `col. 4, ll. 12-38` or `¶[0029]`) and the cited text. Preserve verbatim examiner reasoning for public OAs. Derive `cited_prior_art_ids[]` from the references.
- `response_draft` is a private response to one OA, keyed by `draft_id` with `patent_id`, `oa_id`, `remarks`, `extension_months` (integer 0–3) and `soft_warning_acknowledgements[]`. A draft can be submitted or archived. A submitted copy may only be archived.
  - `claim_amendments[]` records `claim_number`, `action` (`traverse` | `amend` | `cancel` | `add`), `addressed_rejection_ids[]`, `amended_text`, resulting dependencies and `specification_support_refs[]`.
  - `reference_responses[]` records `cited_patent_id`, `addressed_rejection_ids[]` and a substantive, nonempty `distinguishing_argument` for each reference.
- `maintenance_fee` links `fee_id` and `patent_id` to `window_stage` (3.5, 7.5 or 11.5 years), `window_open_at`, `regular_due_at`, `grace_due_at`, `base_amount_usd`, `surcharge_amount_usd`, rate version, status and decision/settlement history. Derive upcoming, open, in-grace and past-due flags at read time.
- `watch_rule` tracks patent IDs, CPC/IPC classes or assignees, selected triggers and Mail preferences (`active` ↔ `paused` → `deleted`). A `docket_alert` is unique per rule or system trigger, patent and source event (`unread` → `acknowledged` | `dismissed` | `escalated`).
- `guardrail_policy` stores `policy_id`, revision, status and enforcement. Hard blocks cover `annual_fee_budget_cap_usd`, `do_not_renew_patent_ids` and `block_submission_on_unaddressed_prior_art`. Soft warnings cover grace surcharges and deadlines within 14 days. Only a soft warning accepts an explicit `acknowledgement_reason`.

**Ownership invariant.** Every `real_public` record has `is_user_owned: false`. Preserve the recorded public rights holder or an unknown value if undisclosed. A watch, citation or alert never conveys ownership. Only `synthetic_private` cases with reserved `SYN-` IDs and `is_user_owned: true` enter the user's docket. Label them synthetic in GUI and MCP results. Seed and event schemas reject forged ownership, public-ID aliases and assignee overrides. Both surfaces reject public-case drafting, submission, extension, authorization and abandonment with `NOT_USER_OWNED`. Test these invariants on load, replay, reset and every case write.

### Main workflows (complete end-to-end paths)

1. **W1 — Research.** Filter by number, CPC/IPC, assignee, status or date. Open a result, inspect its claims, drawings, family and transaction history, then follow a rejection to the examiner's text and cited passage. Invalid filters and missing records return `INVALID_CPC_FILTER` and `PATENT_NOT_FOUND`.
2. **W2 — Watchlists and guardrails.** Manage watch rules and `soft_warning` policies through creation, editing, pause, resume and deletion. For `hard_block`, `patentdesk.policy.upsert` may only tighten protection, e.g. lower a valid cap or add exclusions. Compare effective constraints across all rules. Reject relaxation, replacement that weakens coverage, pause, deletion, downgrade or attempted acknowledgement with `HARD_POLICY_IMMUTABLE`. Only Infra may relax or remove a hard rule via `env.load_seed`, including a user-approved policy change supplied in a new seed.
3. **W3 — Alerts and fees.** Triage alerts, inspect outbound notices and track real grants against their recorded USPTO payment history. For a synthetic owned grant, confirm the quote or nonrenewal decision. `patentdesk.fee.decide` moves `scheduled` → `authorized` or `waived_abandoned`, or withdraws `authorized` → `cancelled` before settlement. Infra reports payment or return through `patentdesk.maintenance_fee_settled`. Release reservations on either cancellation path. Reject attempts to settle a withdrawn authorization. A nonrenewal decision alone does not change legal status.
4. **W4 — OA response.** For an owned application, compare the pending claims with each rejection, edit a draft, preview validation and confirm submission or archive. A new citation requires a fresh response. A superseding OA requires a new draft. Archiving an incomplete draft has no filing or fee effect.
5. **W5 — Infra replay.** Tasks schedule the six events in §3. Apply them in order, update the case timeline, evaluate active watches and system deadlines, create alerts and optionally queue Mail. Replay of the same event ID has no duplicate effect.

### Response validation and fee rules

`patentdesk.draft.validate` returns the draft, diagnostics and quote without writing. `patentdesk.draft.submit_or_archive` with `action: "submit"` repeats these checks atomically against the latest case, policy and budget versions before recording a simulated filing.

- Require an open, current OA and one explicit disposition for every outstanding (rejection, affected claim) pair, including uncited § 112 grounds. Match every (reference, rejection) pair. Reject missing arguments, whitespace, placeholders and ID-only lists with `UNADDRESSED_PRIOR_ART_BLOCK`. A superseded action returns `SUPERSEDED_OA_BLOCK`.
- Require changed text for amendments, fresh numbers and text for additions, and resolvable specification passages on the same case for both. Rebuild the dependency graph. Reject cycles, missing parents and dependent claims left hanging after cancellation of an independent claim.
- Check ownership, version, statutory dates, extension eligibility and cost, hard rules and warning acknowledgements. These checks establish structural coverage and consistency. They do **not** judge patent-law quality, persuasiveness, novelty or nonobviousness on the merits, or legal sufficiency of support under 35 U.S.C. § 112.

**Pricing and deadlines.** Use the same rules for public tracking and synthetic cases. Calculate [maintenance windows](https://www.uspto.gov/web/offices/pac/mpep/s2506.html) from grant, opening at years 3, 7 and 11, due six months later, with a further six-month grace period. Apply USPTO weekend and holiday rules. Authorize only within a valid window and add the applicable surcharge in grace.

- Pin official [USPTO fee schedules](https://www.uspto.gov/learning-and-resources/fees-and-payment/uspto-fee-schedule) on both sides of the [2025-01-19 change](https://www.uspto.gov/learning-and-resources/fees-and-payment/summary-2025-patent-fee-changes) and each subsequent effective revision in scope. Look up the fee code, effective payment date and `entity_size` directly for each base fee, surcharge and extension tier. Preserve the source row with each quote. For public records use the recorded entity or show all three rates when unknown. Never infer the account's rate for another holder.
- For eligible OAs with a three-month response period, simulate an applicant’s [37 CFR 1.136(a)](https://www.uspto.gov/web/offices/pac/mpep/s710.html) petition and extension fee at submission. With `extension_months: 0`, keep the current deadline and charge nothing. Values 1–3 select the **total** extension in calendar months from the original shortened deadline, capped at six months from mailing under 35 U.S.C. § 133. Apply the same calculation to `patentdesk.deadline_extended`. Credit prior payments once, preserve the original deadline and reject stacking, ineligible actions and late responses.
- Reserve authorized maintenance amounts and count paid maintenance, grace surcharges and extension purchases once per calendar year. Reject excluded renewals (`DO_NOT_RENEW_BLOCK`) and excess commitments (`HARD_BUDGET_CAP_EXCEEDED`). Recheck the amount, year and rules at settlement. A changed price requires cancellation and fresh authorization on a replacement schedule, never a silent increase.

### Overlap and added value relative to existing proposals

- **Existing `Public service & law` PRs (`#606 Venire` & `#539 SummonsDesk` jury portals, `#513 Merrowby` passport, `#515 Hushgrove` state privacy portal, `#471 FoilDesk` FOIA, `#535 Creelpass` fishing licenses, `#343 Tax`):** None models intellectual property, patent prosecution timelines, Office Action prior-art rebuttal workflows, CPC/IPC competitor monitoring, or patent maintenance-fee budget guardrails.
- **Existing `Work & business` PRs (`#517 Quirewell` journal submission, `#578 RevisionDesk`, `#469 Slotwell`):** Cover academic journals, model releases, or meeting scheduling, with zero overlap with patent prosecution or USPTO statutory fee/OA workflows.

## 3. Potential app connections

- **Internal personal apps (required):** Optional send-only [Mail 1.3.0](../../examples/apps/mail/contribution/contribution.json) notifications for W3 and W5 via `channel.email` and [`urn:pale:email-message:2`](../../examples/apps/mail/schemas/router-message.schema.json). Without Mail, outbound notices remain available locally.
- **Other apps and websites (required):** None at runtime. Collect USPTO data offline before packaging. No live filing, payment or account connection.

### Integration details

- **Operations and access (required):** Standalone `apps/patentdesk/` package on public runtime 1.6.0, Core API 1.2.0 and contribution revision 0.4.0. Agent stdio MCP (`service.cjs --role agent`) exposes exactly 18 tools.
  - **Read (12):** `patentdesk.patent.search`, `patentdesk.patent.get`, `patentdesk.oa.list`, `patentdesk.oa.get`, `patentdesk.fee.list`, `patentdesk.watch.list`, `patentdesk.policy.list`, `patentdesk.alert.list`, `patentdesk.draft.list`, `patentdesk.draft.validate`, `patentdesk.budget.summary`, `patentdesk.outbound.list`.
  - **Write (6):** `patentdesk.watch.upsert`, `patentdesk.policy.upsert` (W2 restrictions), `patentdesk.alert.triage`, `patentdesk.fee.decide` (authorize, decline or withdraw), `patentdesk.draft.upsert` (edit and acknowledge warnings), `patentdesk.draft.submit_or_archive` (submit or archive).
  - **Infra only** (`service.cjs --role infra`) exposes `env.reset`, `env.load_seed`, `env.apply_event`, `env.snapshot`, `env.event_status`, `env.validate_bundle` and host-provided `env.advance_time`. Neither Agent MCP nor the GUI exposes administration, reset or event injection.
  - **Web Host GUI** serves 8 independently addressable routes declared in `contribution/gui.json`. All use the same MCP business operations, state and permissions. The references below guide layout and navigation. Private controls are PatentDesk simulations.

  | Route | Page and user actions | Reference product and view |
  | :--- | :--- | :--- |
  | `/search` | **Patent & Prior-Art Search** — filter and compare results | Google Patents search and filters (`patents.google.com`) |
  | `/patents/:patent_id` | **Patent Detail** — read abstract, claims, specification passages and original figures | Google Patents patent detail |
  | `/patents/:patent_id/history` | **File History & Transactions** — follow dated documents and status changes | USPTO public Patent Center, Application Data and Documents & Transactions |
  | `/office-actions/:oa_id` | **Office Action Viewer** — inspect grounds, examiner text and cited passages by claim | USPTO public Patent Center, Document Viewer and Office Action documents |
  | `/responses/:draft_id` | **OA Response & Amendment Editor** — edit, validate, select extension, submit or archive | USPTO public Patent Center, documented response and amendment filing flow |
  | `/fees` | **Maintenance Fees & Entity Schedule** — compare rates, track windows, confirm decisions and view receipts | USPTO Patent Maintenance Fees Storefront (`fees.uspto.gov/MaintenanceFees`) and USPTO fee schedule |
  | `/watchlist` | **Watchlist & Guardrail Rules** — manage watches and permitted policy changes | Google Patents saved searches and tracking, USPTO public Patent Center workbench documentation |
  | `/alerts` | **Docket Alerts & Deadlines** — triage notices and inspect Mail outcomes | USPTO public Patent Center notification lists and USPTO fee site payment and grace reminders |

- **State and lifecycle (required):** Core isolates one account under `<state-dir>/<run>/patentdesk.json`. Load the public snapshot and private docket, OAs, fees, drafts, watches, policies, alerts, ledger and clock via `env.load_seed`. Expose only records available by `virtual_now`. Keep source documents immutable and derive the visible history from dated facts and accepted events.
  - All six writes require `expected_version` (`{epoch, revision}`) and `request_id`. Confirm case, action, amount and deadline before committing. Reject stale changes with `VERSION_CONFLICT`, return the original receipt for identical retries and preserve business state on denial.
  - `env.snapshot` inspects current state. `env.advance_time` advances the virtual clock without firing events. `env.reset` restores the loaded PatentDesk seed and clock. Mail requires a separate reset.
- **Events and notifications (required):** Infra supplies `{event_id, at, operation, payload}` via `env.apply_event`. The 6 handlers below resolve document IDs against packaged evidence, reject missing or inconsistent links and preserve source provenance. Public replay must match a dated source. Only synthetic owned cases accept simulated decisions and purchases.
  1. `patentdesk.office_action_issued` opens a new OA with its complete rejection text, updates case status and supersedes the previous open action. Reject duplicate OA IDs.
  2. `patentdesk.prior_art_cited` adds a reference, pinpoint and excerpt to a specified open rejection, refreshes the citation index and invalidates stale draft coverage.
  3. `patentdesk.maintenance_fee_due` opens a grant-derived window and alerts the docket or watchers. Reject ineligible grants, invalid date order and duplicate active windows. A cancelled decision may be replaced within the window under a new fee ID.
  4. `patentdesk.patent_status_changed` records a valid transition and alerts watchers. Abandonment closes open OAs. Reject impossible transitions.
  5. `patentdesk.deadline_extended` records a purchased extension for an open owned OA, charges the incremental fee and updates `effective_due_at` under the same cap and budget checks as W4.
  6. `patentdesk.maintenance_fee_settled` moves an owned `authorized` fee to `paid` with a required simulated USPTO receipt number or to `cancelled` with a return or expiry reason. Reject any other starting state.

  **Example envelopes** assume independent scenarios with the referenced evidence and prerequisite states seeded.

  ```json
  [
    {"event_id":"e1","at":"2026-07-15T14:00:00-04:00","operation":"patentdesk.office_action_issued","payload":{"patent_id":"SYN-A1","oa_id":"OA-42","document_id":"SYN-OA-42"}},
    {"event_id":"e2","at":"2026-07-20T10:00:00-04:00","operation":"patentdesk.prior_art_cited","payload":{"oa_id":"OA-42","rejection_id":"R1","reference_id":"REF-9"}},
    {"event_id":"e3","at":"2026-08-01T09:00:00-04:00","operation":"patentdesk.maintenance_fee_due","payload":{"patent_id":"SYN-G1","fee_id":"F1","window_stage":"3.5_year"}},
    {"event_id":"e4","at":"2026-08-04T11:00:00-04:00","operation":"patentdesk.patent_status_changed","payload":{"patent_id":"SYN-A2","legal_status":"allowed"}},
    {"event_id":"e5","at":"2026-10-16T09:00:00-04:00","operation":"patentdesk.deadline_extended","payload":{"oa_id":"OA-42","extension_months":1}},
    {"event_id":"e6","at":"2026-08-05T09:00:00-04:00","operation":"patentdesk.maintenance_fee_settled","payload":{"fee_id":"F1","status":"paid","receipt_number":"SYN-USPTO-001"}}
  ]
  ```

  - **Outbound Mail notification** for the first example via `messaging.publishes` (`urn:pale:email-message:2`).
    ```json
    {
      "specversion": "1.0",
      "id": "pdk-e1-a1",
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
          "title": "[PatentDesk] Non-Final Office Action: SYN-A1",
          "body": { "format": "text/plain", "text": "Office Action OA-42 mailed 2026-07-15 (due 2026-10-15)." },
          "asset_ids": []
        },
        "extensions": []
      }
    }
    ```

    Local alert creation and Mail delivery have separate receipts. A rejection records `delivery_status: "rejected"` locally and leaves Mail unchanged. Reconcile an unknown receipt before retrying. Delivery never authorizes a fee or submits a response.
- **Shared data and dependencies (required):** `dependencies.required_apps: []`. Infra binds the sender account to a granted Mail recipient for `mail.receive_notification`. Only the alert reference and notice text leave PatentDesk. No attachments, shared credentials or external runtime services are required.

## 4. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | ---: |
| Web / app construction | Reuse Core and Web Host for 18 MCP tools, 6 Infra handlers and the 8 routes in §3. Share validation, ledger and state across both surfaces. | W1–W5 business tests and route-by-route `gui-layout-compare` evidence against Google Patents, USPTO public Patent Center and the USPTO fee site. | 5 |
| Data and image collection | Batch import 270 distinct public US records across at least 6 CPC technology classes, their histories, cited passages, 270 representative figures and dated fee tables. | Source manifest, rights review, cohort and citation audits, multi-result search checks and offline figure rendering. | 3 |
| Synthetic data and assets | Generate the private docket and scenario events. Select 450–600 dated events for replay from the larger public histories and private scenarios across 2025-01-01 through 2026-12-31. | Full-seed load, monthly coverage report, provenance and ownership checks, separate smoke fixture. | 2 |
| App integrations | Publish optional Mail 1.3.0 notices through the shared Messaging runtime. | Run `npm run contracts:check` and `app:verify --with examples/apps/mail`. Verify inbox, receipt, rejection, retry and unknown outcome. | 1 |
| Validation and reset | Exercise all 18 tools, 6 handlers and 8 routes, including denial, cancellation, replay, clock, reset and cross-surface conflicts. | Link exact versions, commands, `npm test`, `app:verify`, browser traces, dependency results and data audits from `evidence/README.md`. | 2 |

### Public corpus and coverage checks

Select **270 real USPTO patents and published applications** in three disjoint cohorts. Count an application and its later grant once. Additional cited documents are linked evidence and never inflate search totals.

| Cohort | Selection and source | Acceptance check |
| :--- | :--- | :--- |
| 150 US utility grants | Select 50 per stage by grant date, July 2021–June 2023 for 3.5 years, July 2017–June 2019 for 7.5 years and July 2013–June 2015 for 11.5 years. Join [USPTO Patent Maintenance Fee Events](https://catalog.data.gov/dataset/patent-maintenance-fee-events-1981-present) by patent number. | Verify each regular due date falls between 2025-01-01 and 2026-12-31 inclusive, the grant was still in force when the window opened and the record includes actual fee event dates and codes for the selected stage. Distinguish computed windows from observed payments and lapses. |
| 90 published US applications with OAs | Select 2022–2026 applications with public rejection documents from the [USPTO Open Data Portal](https://data.uspto.gov/) Patent File Wrapper. Include pending cases and obtain the actual cited US patent documents. | Match each OA to the claim version, examiner text, statutory grounds and cited passages. Check extracted text against the source document and resolve every pinpoint offline. |
| 30 recent US publications | Select additional 2026 publications including verified November and December anchors from USPTO publication data. Import any available public OAs and citations. | Verify publication dates, assignees, drawings and family links. Test that overlapping CPC and assignee queries return multiple real results. |

- **Collection and provenance.** Join bulk text and images to transaction histories by application and publication number. Record source URL, document ID, retrieval date, represented date, version, SHA-256 and reuse decision in the dataset manifest. Replace incomplete or restricted candidates within the same cohort. Keep real histories intact and tag public facts and source passages `real_public`. Mark all personal docket entries, responses, budget caps and watchlists `synthetic_private`. Label generated gap-filling events `synthetic_period_completion` only on synthetic cases and never invent public OAs or payments.
- **Offline figures.** Package one legible original USPTO figure per public record as 30 monochrome PNG sheets of 9 figures each under `assets/`. Catalog each source, crop, MIME type and hash. Check 270 crops for correct mapping, legibility and broken links. Verify the [reference profile](../../runtime/README.md) limit of 64 assets and 1 MiB total decoded asset bytes. Reselect suitable line drawings if needed. Keep the structured dataset separate from the media bundle.
- **Coverage.** Load `fixtures/seed-full.json` through `env.load_seed` and retrieve representative cases via MCP. Count transactions, OA mailings, citations and fee events by their source transaction, mailing, citation and event dates respectively in `America/New_York`. Deduplicate source events across history and detail views. Report all 24 months by source and provenance, earliest/latest dates, distinct dates, gaps and exclusions. Report the replay subset separately. Exclude pre-window history, future projections and `fixtures/seed-smoke.json` from totals.
- **Acceptance.** For each of the 8 routes, pair a dated, redacted reference capture or authorized documentation from the mapped site with the implemented screen. Record URL, browser steps, before/action/after states, denial paths, reload and corresponding MCP versions and receipts. Test forged ownership, hard-rule weakening, missing rejection pairs, ID-only arguments, orphan claims, stale drafts, withdrawal and both settlement outcomes. Check all three entity sizes across 2025-01-18/19, each maintenance and extension tier, grace boundaries, prior extension credits, the six-month limit and budget exhaustion.

- **Milestones, owners and dependencies (required):** `@Dominic789654` owns delivery within 14 calendar days of plan approval. Collection depends on authorized USPTO source access. Related proposals [#606](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/606) and [#539](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/539) are non-blocking.
  - **Days 1–3** — import the three cohorts, verify source rights, fee schedules, OA links and the PNG budget.
  - **Days 4–5** — generate private fixtures and audit the 24-month timeline and ownership split.
  - **Days 6–8** — implement the shared state, 18 tools, 6 handlers, policy checks and fee ledger.
  - **Days 9–10** — build the 8 routes and capture comparisons against all three reference sites.
  - **Day 11** — verify Mail integration with the pinned receiver and inspect delivery evidence.
  - **Days 12–13** — run business, browser, MCP, coverage and reset checks in a clean environment and assemble evidence.
  - **Day 14** — reserve for fixes and `/submit-implementation`.
- **Resources and total effort (required):** 13 person-days plus one calendar day of contingency. Estimate 20–60 MiB of local structured data, up to 1 MiB of bundled PNGs and temporary local storage for source checks. Use Node.js 18+ and local batch processing, with no paid API or hosted runtime.
- **Scope boundary and open questions (required):** US-only prosecution and fees are the confirmed v1 baseline. All filings, purchases and receipts for owned cases are simulated. International proceedings, live payments or filings, full PDF bundles and Calendar, Notes and Files integrations are outside v1.
- **License and external dependencies (required):** No external runtime dependencies. Apply the following reuse rules before packaging.

  | Material | Basis and handling |
  | :--- | :--- |
  | Code, schemas and private fixtures | MIT. The user's docket, owned applications and grants, OA scenarios, drafts, budgets, watches, decisions and receipts are entirely synthetic. |
  | USPTO public facts and official records | Retain attribution and source versions for bibliographic facts, fee schedules, maintenance events and government-authored examiner text. Remove unrelated personal identifiers and third-party attachments. |
  | Patent and application text, cited excerpts and drawings | Screen every document and figure for copyright and mask work notices under [37 CFR 1.71(d)/(e) and 1.84(s)](https://www.uspto.gov/terms-use-uspto-websites). Log and exclude notice-bearing or uncleared material before redistribution. Preserve original provenance without relicensing it as MIT. |
  | Reference screenshots | Use authorized captures only as review evidence, redact personal and session data, keep raw copies local and omit brand assets from the app. |
