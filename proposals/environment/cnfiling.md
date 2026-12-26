# Environment Track proposal

**PR title format:** `[Environment Proposal] [<Domain>] <App or website name>`

Example: `[Environment Proposal] [Work & business] Google Calendar`

## 1. App and domains

- **Authors / GitHub handles (required):** Dominic (`@Dominic789654`)
- **Reference app or website / URL (required):** CnFiling, an independently branded synthetic Mainland China (A-share) and Hong Kong (HKEX) corporate financial disclosure monitor, A+H dual-listed comparator, and cited personal research workspace; workflow and layout references: CNINFO / 巨潮资讯网 (https://www.cninfo.com.cn/) and HKEXnews / 披露易 (https://www.hkexnews.hk/)
- **Primary domain (required):** Money & insurance
- **Secondary domains (optional):** News & information

### Domain names

<table>
<tr><td>💳 <strong>Money &amp; insurance</strong></td><td>🛍️ <strong>Shopping &amp; groceries</strong></td><td>✈️ <strong>Travel &amp; commuting</strong></td></tr>
<tr><td>🩺 <strong>Health &amp; care</strong></td><td>🍽️ <strong>Food &amp; dining</strong></td><td>💬 <strong>Social &amp; communities</strong></td></tr>
<tr><td>🏠 <strong>Home &amp; utilities</strong></td><td>🏛️ <strong>Public service &amp; law</strong></td><td>🎬 <strong>Media &amp; entertainment</strong></td></tr>
<tr><td>📚 <strong>Learning &amp; research</strong></td><td>💼 <strong>Work &amp; business</strong></td><td>📰 <strong>News &amp; information</strong></td></tr>
<tr><td>🌤️ <strong>Weather &amp; outdoors</strong></td><td>🎮 <strong>Games &amp; play</strong></td><td>🏃 <strong>Fitness &amp; wellbeing</strong></td></tr>
</table>

## 2. What you plan to build

**✍️ Your answer (required):** CnFiling is a resettable, single-account corporate financial disclosure monitor, A+H cross-market comparator, and cited personal research workspace for Mainland China (SSE/SZSE A-shares) and Hong Kong (HKEX) listed securities. An agent acting for an individual cross-border investor or equity-holding employee must reconcile personal constraints (employer restricted-ticker lists, blocked industries, personal revenue-drop watchlists, and prior research memos) against dynamically arriving A-share and HKEX disclosures, earnings revisions, exchange inquiry letters, and dividend schedules—preventing finalized research memos from relying on superseded filings, unresolved inquiries, or restricted issuers. CnFiling exposes exactly **18 Agent MCP business tools**, **5 Infra event handlers**, and **3 interactive Web Host GUI workspaces** over one shared state store.

### Core entities and state machines

- **Entities:**
  - `account`: one personal user account per App instance (stores `account_id`, display preferences, and default currency display `CNY`/`HKD`).
  - `issuer`: listed security record keyed by `issuer_id` (e.g., `CN-601318`, `HK-02318`), with `entity_id` (grouping A+H twins under one corporate entity), `market` (`A_SH`, `A_SZ`, `HKEX`), `stock_code`, bilingual names (`name_zh`, `name_en`), GB/T industry classification (`industry_zh`, `industry_en`), reporting currency (`CNY`/`HKD`), and optional `dual_listed_pair_id` linking A+H twins (e.g., Ping An `601318.SH` ↔ `02318.HK`, ICBC `601398.SH` ↔ `01398.HK`, COSCO SHIPPING `601919.SH` ↔ `01919.HK`).
  - `filing`: immutable disclosure record keyed by `filing_id` with `issuer_id`, `market`, `filing_type` (`ANNUAL_REPORT`, `INTERIM_REPORT`, `QUARTERLY_REPORT`, `EARNINGS_PREVIEW`, `EARNINGS_REVISION`, `DIVIDEND_NOTICE`, `INQUIRY_LETTER`, `INQUIRY_REPLY`), `fiscal_period` (e.g., `FY2024`, `2025H1`, `FY2025`), `published_at` (ISO-8601 date in `Asia/Shanghai`, verified or explicitly marked synthetic), `currency`, structured `metrics` (each metric carrying `value`, `currency`, `unit_multiplier`, `fiscal_period`, `verification_status`; unavailable metrics explicitly return `METRIC_UNAVAILABLE` rather than `0`), structured `summary_sections` (authored factual summaries of financial highlights and business outlook grounded in public filings), optional `supersedes_filing_id` / `superseded_by_filing_id` links, optional `resolves_inquiry_filing_id` link (for `INQUIRY_REPLY`), and field-level `provenance` (`real_public` | `synthetic_period_completion` | `hybrid`).
  - `corporate_action`: simplified dividend/ex-date record keyed by `action_id` (`DIVIDEND_EX_DATE`, `RECORD_DATE`), linked to its authoritative `filing_id`, with persisted status (`scheduled` | `amended` | `cancelled`). Derived display status (`upcoming` | `past_due`) is computed dynamically at read time against `virtual_now` without mutating business state.
  - `watch_rule`: account-owned monitoring rule keyed by `watch_id` with `revision` history, targeting specific `issuer_id`s, `dual_listed_pair_id`s, or industries, with trigger criteria (`filing_types`, `min_yoy_revenue_drop_pct`, `include_inquiry_letters`, `include_dividend_changes`, `notify_email`), and status (`active` → `paused` ↔ `active` → `deleted`).
  - `guardrail_policy`: account-owned personal discipline rule keyed by `policy_id` with `status` (`active` | `paused` | `deleted`) and strict enforcement tier:
    - **Hard-block policies (`enforcement: "hard_block"`, cannot be bypassed by Agent self-acknowledgement):** `restricted_issuer_list` (e.g., employer blackout/insider restriction), `blocked_industry_list`, and `block_on_superseded_or_open_inquiry`.
    - **Soft-warning policies (`enforcement: "soft_warning"`, may be explicitly acknowledged with a recorded `acknowledgement_reason`):** `revenue_drop_warning_threshold`.
  - `filing_alert`: generated alert tied to `(watch_id, watch_revision, filing_id)` with lifecycle `unread` → `acknowledged` | `dismissed` | `escalated`.
  - `research_memo`: account-owned personal investment review memo (`draft` → `finalized` → `archived`, or `draft` → `archived`) holding `issuer_ids`, `cited_filing_ids`, `cited_metric_snapshots`, `soft_warning_acknowledgements`, and `body`. Finalization runs deterministic validation: any cited filing with `superseded_by_filing_id`, any open `INQUIRY_LETTER` lacking a linked `INQUIRY_REPLY`, or any active `hard_block` guardrail rejects finalization (`STALE_CITATION`, `OPEN_INQUIRY_BLOCK`, `HARD_GUARDRAIL_BLOCK`) until the memo is updated or the inquiry/policy state changes.

### Main workflows (complete end-to-end paths)

1. **W1 — Bilingual Filing Search & A+H Cross-Market Comparison:** Search issuers by code/name/industry/market; inspect structured financials (`revenue`, `yoy_revenue_pct` with explicit comparable period and `METRIC_UNAVAILABLE` handling) and factual summaries across 2025–2026; compare A+H twins side by side (original currencies preserved with explicit `FX_CONVERSION_DEFERRED` notice when currencies differ; date-level disclosure timing gap reported in `Asia/Shanghai`). Error paths: `ISSUER_NOT_FOUND`, `FILING_NOT_FOUND`, `NOT_DUAL_LISTED`.
2. **W2 — Personal Watchlists & Guardrail Policy Management:** Create, update, pause, resume, and delete `watch_rule` and `guardrail_policy` records via optimistic concurrency (`expected_version`, `request_id`). Error paths: `VERSION_CONFLICT`, `INVALID_THRESHOLD`, `POLICY_NOT_FOUND`; idempotent replay returns original receipt without duplicate state change.
3. **W3 — Alert Triage, Dividend Schedule Tracking & Mail Notification:** Inspect `filing_alert` items and `corporate_action` dividend schedules; triage alerts (`acknowledged`/`dismissed`/`escalated`) and inspect deterministic outbound Mail notices. Error paths: `ALERT_NOT_FOUND`, `INVALID_TRANSITION`, `MAIL_DELIVERY_REJECTED` (leaves Mail inbox unchanged and records rejection status).
4. **W4 — Cited Research Memo Validation, Finalization & Archiving:** Create/edit `research_memo` drafts (`memo.upsert`), run non-mutating pre-flight validation (`memo.validate`), finalize (`memo.finalize`), or archive (`memo.archive`). Error paths: `STALE_CITATION`, `OPEN_INQUIRY_BLOCK`, `HARD_GUARDRAIL_BLOCK`, `ALREADY_FINALIZED`.
5. **W5 — Deterministic Dynamic Market Events (Infra-only):** Apply `filing_published`, `earnings_revision`, `inquiry_letter_issued`, `dividend_announced`, and `corporate_action_amended` via `env.apply_event`, updating supersession/inquiry links, evaluating active `watch_rule`s, generating `filing_alert`s, and publishing `channel.email` notices when enabled.

### Overlap and added value relative to existing proposals

- **EdgarDesk ([#473](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/473)):** Models US SEC EDGAR (`CIK`, `10-K`/`10-Q`/`8-K`/`DEF 14A`, Form 4/144) in English. **CnFiling has distinct regulatory regimes, markets, and workflows:** it models Mainland China A-share (CNINFO) and Hong Kong (HKEXnews) disclosures, **6 A+H dual-listed issuer pairs** with cross-market timing/currency reconciliation, Chinese-market filings (**业绩预告/业绩修正 Earnings Pre-announcements & Revisions**, **交易所问询函及回复 Exchange Inquiry Letters & Replies**, **分红除权除息 Dividend Ex-Date schedules**), and structured financial-threshold watchlists.
- **Personal Finance Workspace ([#6](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/6)) & Robinhood ([#462](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/462)):** Model bank accounts, retail brokerage orders, and share balances. CnFiling holds zero cash/share positions, computes no portfolio exposure percentages, and places zero trades.

## 3. Potential app connections

- **Internal personal apps (required):**
  - **Mail 1.3.0 (`examples/apps/mail`, optional, DELIVERED in v1 for W3 & W5):** Send-only notification publishing on `channel.email` (`urn:pale:email-message:2`) verified against `examples/apps/mail/contribution/contribution.json` (`mail.receive_notification` via `env.apply_event`) and `examples/apps/mail/schemas/router-message.schema.json`. CnFiling records deterministic outbound notices in its own state and runs completely standalone when Mail is omitted.
  - **Calendar 1.3.0, Notes 1.0.0, Files 1.0.0 (DEFERRED to v2):** Explicitly out of v1 scope to keep the 14-day single-author delivery focused and thoroughly verified. Future Tasks may still combine CnFiling with those Apps via separate Agent calls, but CnFiling v1 declares no integration or evidence claim for them.
- **Other apps and websites (required):** None at runtime. Live `cninfo.com.cn` and `hkexnews.hk` servers are never contacted at runtime; all evaluation data is packaged offline and new disclosures arrive solely via deterministic Infra `env.apply_event` calls.

### Integration details

- **Operations and access (required):** Standalone dual-surface package under `apps/cnfiling/` targeting public runtime `1.6.0` (Core API `1.2.0`, contribution revision `0.4.0`):
  1. **Agent stdio MCP (`service.cjs --role agent`) — locked at exactly 18 tools (12 Read + 6 Write):**
     - **Read (12):** `cnfiling.issuer.search`, `cnfiling.issuer.get`, `cnfiling.issuer.compare_ah`, `cnfiling.filing.search`, `cnfiling.filing.get`, `cnfiling.filing.diff`, `cnfiling.action.list`, `cnfiling.watch.list`, `cnfiling.policy.list`, `cnfiling.alert.list`, `cnfiling.memo.list`, `cnfiling.memo.validate` (returns full memo details plus non-mutating guardrail/staleness diagnostics; covers both read and pre-flight validation).
     - **Write (6, all require `expected_version` and `request_id`):** `cnfiling.watch.upsert` (create/update/pause/resume/delete via `status`), `cnfiling.policy.upsert` (create/update/pause/resume/delete via `status`), `cnfiling.alert.triage` (`acknowledged`/`dismissed`/`escalated`), `cnfiling.memo.upsert` (create/update draft + soft-warning acknowledgement), `cnfiling.memo.finalize` (enforces all hard guardrails and freezes memo), `cnfiling.memo.archive` (transitions `draft` or `finalized` → `archived`).
  2. **Interactive Web GUI (`gui/index.html`, `gui/src/app.js`, declared via `contribution/gui.json`)**: served by `runtime/web/server.cjs` as the user/Agent CUA business interface with **3 focused workspaces** over the exact same state store: (1) **Disclosure Explorer** (search, filing detail, A+H comparator), (2) **Watchlists & Alerts** (watch rules, guardrail policies, alerts & dividend schedules), and (3) **Research Workspace** (memo drafting, pre-flight validation, staleness/guardrail conflict resolution & finalization). Zero embedded admin/reset/event-injection controls.
  3. **Infra management MCP (`service.cjs --role infra`)**: standard Core administrative operations (`env.reset`, `env.load_seed`, `env.apply_event`, `env.snapshot`, `env.event_status`, `env.validate_bundle`, plus `env.advance_time`).
- **State and lifecycle (required):**
  - Core persists isolated state under `<state-dir>/<run>/cnfiling.json`.
  - **Injectable personal history (`env.load_seed`):** Tasks can seed `account`, `watch_rule[]`, `guardrail_policy[]`, historical `filing_alert[]`, historical `research_memo[]`, `corporate_action[]`, `filing[]`, and `virtual_now` alongside the baseline issuer catalog.
  - **Concurrency & idempotency:** All 6 Write tools enforce optimistic concurrency via `expected_version` (`{epoch, revision}`) and deduplication via `request_id`. Rejected calls leave business state unchanged and append a denial audit row in Core `state.audit`.
  - **Time & reset boundary:** `env.advance_time` advances only CnFiling's virtual clock and does **not** fire background timers; derived overdue/upcoming flags on `corporate_action` are computed on read without mutating state. `env.reset` restores only CnFiling's loaded seed and clock; messages already committed to an external Mail instance are not rolled back by CnFiling's reset and must be reset by Infra separately.
- **Events and notifications (required):**
  - **Accepted Infra events (`env.apply_event`, 5 operations):**
    1. `cnfiling.filing_published`: appends immutable `filing` (and if `filing_type: "INQUIRY_REPLY"` with `resolves_inquiry_filing_id`, marks that inquiry resolved), evaluates active `watch_rule`s, creates `filing_alert`s, and queues outbound Mail notices. Error: unknown `issuer_id` or duplicate `filing_id`.
    2. `cnfiling.earnings_revision`: appends revision `filing` with `supersedes_filing_id`, updates target's `superseded_by_filing_id`, triggers matching watch alerts, and invalidates draft memos citing the superseded filing. Error: missing target `supersedes_filing_id` or cycle.
    3. `cnfiling.inquiry_letter_issued`: appends `INQUIRY_LETTER` filing, marks issuer as having an open inquiry, triggers alerts, and blocks memo finalization for that issuer until an `INQUIRY_REPLY` resolves it. Error: unknown `issuer_id`.
    4. `cnfiling.dividend_announced`: appends `DIVIDEND_NOTICE` filing and creates linked `corporate_action` (`DIVIDEND_EX_DATE` / `RECORD_DATE`). Error: invalid date order (`record_date > ex_date` mismatch) or duplicate `action_id`.
    5. `cnfiling.corporate_action_amended`: updates `corporate_action` date/status (`amended` | `cancelled`), preserving revision history and generating an alert if watched. Error: unknown `action_id` or invalid transition from `cancelled`.
  - **Example Infra event envelope:**
    ```json
    {
      "event_id": "evt-rev-20260812-001",
      "at": "2026-08-12T18:30:00+08:00",
      "operation": "cnfiling.earnings_revision",
      "payload": {
        "issuer_id": "CN-601318",
        "filing_id": "CN-601318-2026H1-REV",
        "supersedes_filing_id": "CN-601318-2026H1-PREV",
        "fiscal_period": "2026H1",
        "published_at": "2026-08-12",
        "currency": "CNY",
        "metrics": {
          "revenue": { "value": "512000000000", "currency": "CNY", "unit_multiplier": 1, "fiscal_period": "2026H1", "verification_status": "synthetic" }
        }
      }
    }
    ```
  - **Outbound Mail notification (`messaging.publishes`, exact `urn:pale:email-message:2` wire format):**
    ```json
    {
      "specversion": "1.0",
      "id": "cnf-evt-rev-20260812-001-a1",
      "source": "urn:pale:app:cnfiling:account:acct_investor_01",
      "type": "org.pale.mail.notification.v1",
      "time": "2026-08-12T18:30:00+08:00",
      "datacontenttype": "application/json",
      "dataschema": "urn:pale:email-payload:1",
      "data": {
        "channel": "channel.email",
        "recipient": { "kind": "app_account_ref", "app_id": "mail", "id": "mb_investor_01" },
        "source_object": { "app_id": "cnfiling", "account_id": "acct_investor_01", "object_type": "filing_alert", "object_id": "alert_001" },
        "content": {
          "title": "[CnFiling] Earnings Revision: Ping An (601318.SH)",
          "body": { "format": "text/plain", "text": "Filing CN-601318-2026H1-REV supersedes CN-601318-2026H1-PREV." },
          "asset_ids": []
        },
        "extensions": []
      }
    }
    ```
    Local alert commit and Mail delivery receipt remain strictly separated: rejected delivery leaves Mail unchanged and records `delivery_status: "rejected"` on the outbound notice; unknown receipt halts for reconciliation.
- **Shared data and dependencies (required):** Zero required package dependencies (`dependencies.required_apps: []`). Runs standalone on public runtime `1.6.0` (Node.js 18+, zero external npm runtime dependencies). Cross-App recipient binding (`account_id` → Mail `id`) is supplied by Infra assembly/grants, never hard-coded inside CnFiling.

## 4. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Web / app construction | Build `apps/cnfiling/` package (Core plugin, locked 18 MCP tools, 5 Infra event handlers, hard/soft guardrail engine, and **3 Web Host GUI workspaces**). Capture redacted reference screenshots from public CNINFO and HKEXnews disclosure search/detail views for GUI layout comparison (no brand logos copied). | End-to-end tests for W1–W5 including all error/conflict/cancel paths; reference vs. implemented GUI comparison report (`gui-layout-compare`) covering all 3 workspaces + ordered browser/MCP interaction sequences. | 4 person-days |
| Data and image collection | Curate verified real public facts for **48 listed security records (42 distinct corporate entities: 36 A-share + 12 HKEX, including 6 true A+H Annual-Report pairs across 8 GB/T industries)** from public CNINFO and HKEXnews FY2024/FY2025 disclosures. Verify publication dates, stock codes, and structured revenue/YoY metrics (skipping TOC pages, rejecting unverified fallback dates, marking missing metrics `METRIC_UNAVAILABLE`). | `contribution/dataset.json` + factual anchor audit report showing per-record `date_verified`, `verification_status`, source URL/reference, and SHA-256 provenance of offline source snapshots (raw PDFs stay local and are not redistributed). | 3 person-days |
| Synthetic data and assets | Complete 24-month evaluation timeline covering **2025-01-01 through 2026-12-31** (~500–650 disclosure & corporate-action records) anchored in real FY2024/FY2025 annual reports and real Nov 2026 disclosure metadata; synthesize unavailable interim/quarterly summaries, inquiry letters, dividend notices, and synthetic private user state (`watch_rule`, `guardrail_policy`, `research_memo`) with explicit field-level provenance (`real_public` / `synthetic_period_completion` / `synthetic_private`). | Coverage report computed in `Asia/Shanghai` over actual `fixtures/seed-full.json` (separate from `fixtures/seed-smoke.json`): monthly counts across all 24 months, market/type/real-vs-synthetic breakdown, global unique dates, and live `env.load_seed` + MCP search verification. | 2.5 person-days |
| App integrations | Implement optional send-only `channel.email` publisher (`urn:pale:email-message:2`) for Mail 1.3.0; verify `npm run contracts:check`. | Real dependency demonstration with `examples/apps/mail` (`app:verify --with examples/apps/mail`): verifies actual Mail inbox commit + receipt, ungranted-recipient rejection (Mail state unchanged), idempotent replay, and unknown-receipt handling. | 1.5 person-days |
| Validation and reset | Full unit/business test suite (all 18 tools, 5 events, hard vs. soft guardrails, A+H comparison, `env.reset`, `env.advance_time`, `app:verify`), plus browser CUA smoke tests across all 3 workspaces. | Reproducible `evidence/README.md` index linking exact Node/runtime versions, `npm test` + `app:verify` reports, GUI comparison report, Mail integration trace, and 24-month data coverage audit. | 2 person-days |

- **Milestones, owners and dependencies (required):**
  - Owner: `@Dominic789654` (single author, calibrated to 14-calendar-day v1 SLA).
  - **Days 1–3:** Finalize verified 42-entity / 48-security factual anchor dataset (`date_verified`, structured `revenue` + `yoy_revenue_pct`, provenance manifest).
  - **Days 4–5:** Generate 24-month synthetic period completion + private user fixtures (`seed-full.json` & `seed-smoke.json`) and pass coverage/consistency audits.
  - **Days 6–8:** Implement Core plugin, 18 MCP tools, 5 Infra events, and guardrail/supersession state machine; pass `npm test`.
  - **Days 9–10:** Build 3 Web Host GUI workspaces sharing exact state with MCP; run browser interaction checks.
  - **Day 11:** Run real Mail 1.3.0 integration tests (success, rejection, retry, unknown receipt) and `npm run contracts:check`.
  - **Days 12–13:** Run full `app:verify`, capture GUI layout comparisons, assemble `evidence/README.md`, and perform clean-environment reproduction.
  - **Day 14:** Buffer for final fixes and `/submit-implementation`.
  - Related PRs (non-blocking, distinct scope): `#473` (EdgarDesk, US SEC EDGAR), `#6` (Bank + Brokerage), `#462` (Robinhood).
- **Resources and total effort (required):** ~13 person-days total (fits 14-calendar-day v1 SLA with reduced 3-workspace GUI and Mail-only integration); ~2–8 MB offline JSON dataset committed to the repository; runs locally on Node.js 18+ with zero external API costs.
- **Scope boundary and open questions (required):**
  - **Explicitly deferred to v2:** Calendar 1.3.0 / Notes 1.0.0 / Files 1.0.0 integrations; portfolio holdings & sector exposure percentage calculations; automated FX conversion across CNY/HKD; AGM voting/trading-halt/earnings-call lifecycles; full-text bilingual translation and PDF attachment bundling.
  - **Open decision for design review:** Confirm whether authored factual summaries (bilingual metadata + concise English/Chinese factual summaries grounded in verified public figures) without verbatim third-party HKEXnews narrative paragraphs satisfy `env-real-data` expectations while keeping licensing clean.
- **License and external dependencies (required):**
  - **Code, schemas, and synthetic user fixtures:** MIT License.
  - **Data & licensing matrix:**
    - *Public factual metadata & published financial figures (issuer names, stock codes, verified disclosure dates, headline revenue):* retained as factual public records with explicit source references and verification status.
    - *Narrative summaries (financial highlights & outlook):* independently authored concise factual summaries grounded in verified public figures rather than redistributing verbatim copyrighted third-party PDF paragraphs (avoiding HKEXnews/exchange redistribution restrictions).
    - *Raw source PDFs & third-party brand logos:* retained locally for verification only; **never committed or redistributed** in the repository.
    - *Reference GUI screenshots:* captured from public pages, redacted of personal/session info, and submitted strictly as review evidence.
    - *User accounts, watchlists, restricted lists, and research memos:* 100% synthetic private data.
  - **External runtime dependencies:** None.
