# Environment Track proposal

**PR title format:** `[Environment Proposal] [<Domain>] <App or website name>`

Example: `[Environment Proposal] [Work & business] Google Calendar`

## 1. App and domains

- **Authors / GitHub handles (required):** Dominic (`@Dominic789654`)
- **Reference app or website / URL (required):** TokenDesk, an independently branded synthetic personal AI API quota, model-routing policy, pricing-change monitor, and monthly spend-guardrail workspace; workflow and layout references: OpenRouter (https://openrouter.ai/) and OpenAI Developer Billing Console (https://platform.openai.com/settings/organization/billing/overview)
- **Primary domain (required):** Work & business
- **Secondary domains (optional):** Money & insurance

### Domain names

<table>
<tr><td>💳 <strong>Money &amp; insurance</strong></td><td>🛍️ <strong>Shopping &amp; groceries</strong></td><td>✈️ <strong>Travel &amp; commuting</strong></td></tr>
<tr><td>🩺 <strong>Health &amp; care</strong></td><td>🍽️ <strong>Food &amp; dining</strong></td><td>💬 <strong>Social &amp; communities</strong></td></tr>
<tr><td>🏠 <strong>Home &amp; utilities</strong></td><td>🏛️ <strong>Public service &amp; law</strong></td><td>🎬 <strong>Media &amp; entertainment</strong></td></tr>
<tr><td>📚 <strong>Learning &amp; research</strong></td><td>💼 <strong>Work &amp; business</strong></td><td>📰 <strong>News &amp; information</strong></td></tr>
<tr><td>🌤️ <strong>Weather &amp; outdoors</strong></td><td>🎮 <strong>Games &amp; play</strong></td><td>🏃 <strong>Fitness &amp; wellbeing</strong></td></tr>
</table>

## 2. What you plan to build

**✍️ Your answer (required):** TokenDesk is a resettable, single-account personal AI API quota, model-routing policy, pricing-change monitor, and monthly spend-guardrail workspace. An agent acting for an independent developer, researcher, or solo builder must reconcile personal constraints (hard monthly USD spend caps, project-level approved model allowlists, no-auto-topup rules, and active API keys) against dynamically arriving provider price changes, model deprecation notices, abnormal token-usage spikes, key-leak alerts, and provider outages—blocking routing changes or key-limit increases whenever a hard budget cap, unapproved model fallback, or revoked/compromised key rule is violated. TokenDesk exposes exactly **18 Agent MCP business tools (12 Read + 6 Write)**, **5 Infra event handlers**, and **3 interactive Web Host GUI workspaces** over one shared state store.

### Core entities and state machines

- **Entities:**
  - `account`: one personal user account per App instance (stores `account_id`, billing cycle anchor day, display timezone `UTC`, and `auto_topup_allowed` boolean).
  - `model_catalog_entry`: versioned public LLM pricing & lifecycle record keyed by `model_id` (e.g., `openai/gpt-4o`, `anthropic/claude-3-5-sonnet`, `google/gemini-2.5-pro`), with `provider`, `input_usd_per_1m`, `output_usd_per_1m`, `effective_from`, `lifecycle_status` (`active` | `deprecated_scheduled` | `retired` | `degraded`), `sunset_at`, `price_history[]`, and field-level `provenance` (`real_public` | `synthetic_period_completion`).
  - `api_key`: account-owned project API key keyed by `key_id` (storing only synthetic masked prefix `tdk_live_****`, never real secrets), `project_id`, `label`, `monthly_limit_usd`, `allowed_model_ids[]`, `default_model_id`, `fallback_model_ids[]`, and status (`active` → `throttled` ↔ `active` → `revoked` | `rotated`).
  - `usage_ledger_entry`: immutable daily/event token usage record keyed by `usage_id`, linked to `(key_id, project_id, model_id, date_utc)`, with `input_tokens`, `output_tokens`, `computed_cost_usd`, and `source` (`normal` | `spike_event`).
  - `guardrail_policy`: account-owned personal discipline rule keyed by `policy_id` with `status` (`active` | `paused` | `deleted`) and two strict enforcement tiers:
    - **Hard-block policies (`enforcement: "hard_block"`, cannot be bypassed by Agent self-acknowledgement):** `monthly_hard_spend_cap_usd` (blocks raising key limits or enabling auto-topup past the account cap), `project_model_allowlist_lock` (blocks routing a locked project to any model outside its approved allowlist, even during an outage or deprecation), and `block_compromised_key_reuse` (blocks re-enabling a key flagged for leak until rotated).
    - **Soft-warning policies (`enforcement: "soft_warning"`, may be explicitly acknowledged with a recorded `acknowledgement_reason`):** `budget_80pct_warning`, `price_increase_over_20pct_warning`.
  - `quota_alert`: generated alert tied to `(rule_or_event_id, key_id_or_model_id)` with lifecycle `unread` → `acknowledged` | `dismissed` | `escalated`.
  - `change_plan`: account-owned routing/key migration plan (`draft` → `applied` → `archived`, or `draft` → `archived`) describing planned model switches, fallback updates, or key limit adjustments across one or more `api_key`s. Applying a `change_plan` atomically validates every target against `hard_block` policies and `model_catalog_entry.lifecycle_status` (rejecting `retired` models, unapproved allowlist models, or budget-cap breaches).

### Main workflows (complete end-to-end paths)

1. **W1 — Model Catalog, Pricing Diff & Usage Audit:** Search models by provider, price tier, or lifecycle status; inspect historical price changes across 2025–2026; aggregate monthly/project/key token spend and remaining headroom against account caps. Error paths: `MODEL_NOT_FOUND`, `INVALID_DATE_RANGE`.
2. **W2 — API Key Lifecycle & Guardrail Management:** Create, update, throttle, rotate, and revoke synthetic `api_key`s and manage `guardrail_policy` records with optimistic concurrency (`expected_version`, `request_id`). Error paths: `VERSION_CONFLICT`, `HARD_SPEND_CAP_EXCEEDED`, `COMPROMISED_KEY_LOCKED`; idempotent replay returns original receipt without duplicate writes.
3. **W3 — Alert Triage & Mail Notification:** Inspect `quota_alert` items (price hikes, upcoming model sunsets, usage spikes, leaked-key flags, provider outages); triage alerts (`acknowledged`/`dismissed`/`escalated`) and inspect deterministic outbound Mail notices. Error paths: `ALERT_NOT_FOUND`, `INVALID_TRANSITION`, `MAIL_DELIVERY_REJECTED`.
4. **W4 — Routing & Migration Change Plan Validation & Execution:** Draft a `change_plan` (`plan.upsert`), run non-mutating pre-flight validation (`plan.validate`), apply it (`plan.apply`), or archive (`plan.archive`). If a `model_deprecated`, `model_price_changed`, or `key_leak_flagged` event arrives before application, `plan.apply` deterministically rejects with `RETIRED_MODEL_BLOCK`, `ALLOWLIST_VIOLATION_BLOCK`, or `HARD_SPEND_CAP_EXCEEDED` until updated.
5. **W5 — Deterministic Provider & Usage Events (Infra-only):** Apply `model_price_changed`, `model_deprecated`, `usage_spike_recorded`, `key_leak_flagged`, and `provider_outage_changed` via `env.apply_event`, updating catalog/usage/key state, generating `quota_alert`s, and queuing outbound Mail notices when configured.

### Overlap and added value relative to existing proposals

- **Bank + Brokerage (`#6`), Keelcard Virtual Cards (`#87`), Tillbrook Bill Pay (`#187`):** Model bank accounts, payment cards, and utility bills. TokenDesk holds zero bank/card credentials and processes zero payment settlements; it models LLM API token pricing, model lifecycle/deprecation, project-level model allowlists, API key rotation, and routing migration plans.
- **Stowbright Cloud Storage (`#516`) & Keyhollow Password Manager (`#505`):** Model file storage and consumer password vaults, with zero overlap with LLM token metering, model-pricing history, or API routing policies.

## 3. Potential app connections

- **Internal personal apps (required):**
  - **Mail 1.3.0 (`examples/apps/mail`, optional, DELIVERED in v1 for W3 & W5):** Send-only notification publishing on `channel.email` (`urn:pale:email-message:2`) verified against `examples/apps/mail/contribution/contribution.json` (`mail.receive_notification` via `env.apply_event`) and `examples/apps/mail/schemas/router-message.schema.json`. TokenDesk records deterministic outbound notices in its own state and runs completely standalone when Mail is omitted.
  - **Calendar 1.3.0, Notes 1.0.0, Files 1.0.0 (DEFERRED to v2):** Explicitly out of v1 scope to keep the 14-day single-author delivery focused and thoroughly verified. Future Tasks may still combine TokenDesk with those Apps via separate Agent tool calls, but v1 declares no integration or evidence claim for them.
- **Other apps and websites (required):** None at runtime. Live OpenRouter, OpenAI, Anthropic, or Google billing APIs are never contacted at runtime; all model pricing records are packaged offline and new pricing/usage events arrive solely via deterministic Infra `env.apply_event` calls.

### Integration details

- **Operations and access (required):** Standalone dual-surface package under `apps/tokendesk/` targeting public runtime `1.6.0` (Core API `1.2.0`, contribution revision `0.4.0`):
  1. **Agent stdio MCP (`service.cjs --role agent`) — locked at exactly 18 tools (12 Read + 6 Write):**
     - **Read (12):** `tokendesk.model.search`, `tokendesk.model.get`, `tokendesk.model.price_diff`, `tokendesk.key.list`, `tokendesk.key.get`, `tokendesk.usage.summary`, `tokendesk.usage.list`, `tokendesk.policy.list`, `tokendesk.alert.list`, `tokendesk.plan.list`, `tokendesk.plan.validate` (returns full plan details plus non-mutating guardrail/allowlist/budget diagnostics), `tokendesk.outbound.list`.
     - **Write (6, all require `expected_version` and `request_id`):** `tokendesk.key.upsert` (create/update/throttle/revoke synthetic API key), `tokendesk.key.rotate` (atomic rotation replacing a compromised/active key while preserving project binding), `tokendesk.policy.upsert` (create/update/pause/resume/delete via `status`), `tokendesk.alert.triage` (`acknowledged`/`dismissed`/`escalated`), `tokendesk.plan.upsert` (create/update draft migration plan + soft-warning acknowledgement), `tokendesk.plan.apply_or_archive` (atomic `action: "apply" | "archive"` enforcing all hard guardrails on apply).
  2. **Interactive Web GUI (`gui/index.html`, `gui/src/app.js`, declared via `contribution/gui.json`)**: served by `runtime/web/server.cjs` as the user/Agent CUA business interface with **3 focused workspaces** over the exact same state store: (1) **Model Catalog & Pricing**, (2) **API Keys, Usage & Spend Guardrails**, and (3) **Alerts & Routing Change Plans**. Zero embedded admin/reset/event-injection controls.
  3. **Infra management MCP (`service.cjs --role infra`)**: standard Core administrative operations (`env.reset`, `env.load_seed`, `env.apply_event`, `env.snapshot`, `env.event_status`, `env.validate_bundle`, plus `env.advance_time`).
- **State and lifecycle (required):**
  - Core persists isolated state under `<state-dir>/<run>/tokendesk.json`.
  - **Injectable personal history (`env.load_seed`):** Tasks can seed `account`, `model_catalog_entry[]`, `api_key[]`, historical `usage_ledger_entry[]`, `guardrail_policy[]`, `quota_alert[]`, `change_plan[]`, and `virtual_now`.
  - **Concurrency & idempotency:** All 6 Write tools enforce optimistic concurrency via `expected_version` (`{epoch, revision}`) and deduplication via `request_id`. Rejected calls leave business state unchanged and append a denial row to Core `state.audit`.
  - **Time & reset boundary:** `env.advance_time` advances only TokenDesk's virtual clock and does **not** fire background timers; derived monthly-cycle spend totals and `sunset_passed` flags are computed on read against `virtual_now` without mutating business state. `env.reset` restores only TokenDesk's loaded seed and clock; messages already committed to an external Mail instance remain in Mail unless reset separately by Infra.
- **Events and notifications (required):**
  - **Accepted Infra events (`env.apply_event`, 5 operations):**
    1. `tokendesk.model_price_changed`: appends a new price revision to `model_catalog_entry.price_history`, updates active per-1M rates, emits alerts for keys using that model, and queues Mail notice if enabled. Error: unknown `model_id` or negative rate.
    2. `tokendesk.model_deprecated`: sets `lifecycle_status` (`deprecated_scheduled` | `retired`) and `sunset_at`, alerting affected keys and blocking `change_plan` application to `retired` models. Error: unknown `model_id` or invalid lifecycle transition.
    3. `tokendesk.usage_spike_recorded`: appends an immutable `usage_ledger_entry`, recomputes current-month spend, triggers 80%/100% cap alerts, and automatically marks affected key `throttled` if key limit is breached. Error: unknown/revoked `key_id` or negative token count.
    4. `tokendesk.key_leak_flagged`: flags an `api_key` as compromised (`revoked` + `compromised: true`), blocking re-activation until `tokendesk.key.rotate` is executed, and queues high-priority Mail alert. Error: unknown `key_id`.
    5. `tokendesk.provider_outage_changed`: sets provider/model `degraded` or restores `active`, emitting outage/recovery alerts for affected projects. Error: unknown `model_id`.
  - **Example Infra event envelope:**
    ```json
    {
      "event_id": "evt-dep-20260910-001",
      "at": "2026-09-10T16:00:00Z",
      "operation": "tokendesk.model_deprecated",
      "payload": {
        "model_id": "openai/gpt-4o-2024-08-06",
        "lifecycle_status": "deprecated_scheduled",
        "sunset_at": "2026-10-15T00:00:00Z",
        "recommended_replacement": "openai/gpt-4.1"
      }
    }
    ```
  - **Outbound Mail notification (`messaging.publishes`, exact `urn:pale:email-message:2` wire format):**
    ```json
    {
      "specversion": "1.0",
      "id": "tdk-evt-dep-20260910-001-a1",
      "source": "urn:pale:app:tokendesk:account:acct_dev_01",
      "type": "org.pale.mail.notification.v1",
      "time": "2026-09-10T16:00:00Z",
      "datacontenttype": "application/json",
      "dataschema": "urn:pale:email-payload:1",
      "data": {
        "channel": "channel.email",
        "recipient": { "kind": "app_account_ref", "app_id": "mail", "id": "mb_dev_01" },
        "source_object": { "app_id": "tokendesk", "account_id": "acct_dev_01", "object_type": "quota_alert", "object_id": "alert_0109" },
        "content": {
          "title": "[TokenDesk] Model Deprecation Notice: openai/gpt-4o-2024-08-06",
          "body": { "format": "text/plain", "text": "Model openai/gpt-4o-2024-08-06 is scheduled for sunset on 2026-10-15T00:00:00Z. Affected keys: key_prod_01." },
          "asset_ids": []
        },
        "extensions": []
      }
    }
    ```
    Local alert commit and Mail delivery receipt remain strictly separated: rejected delivery leaves Mail unchanged and records `delivery_status: "rejected"`; unknown receipt halts for reconciliation.
- **Shared data and dependencies (required):** Zero required package dependencies (`dependencies.required_apps: []`). Runs standalone on public runtime `1.6.0` (Node.js 18+, zero external npm runtime dependencies). Recipient binding (`account_id` → Mail `id`) is supplied by Infra assembly/grants, never hard-coded inside TokenDesk.

## 4. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Web / app construction | Build `apps/tokendesk/` package (Core plugin, locked 18 MCP tools, 5 Infra event handlers, hard/soft guardrail engine, and **3 Web Host GUI workspaces**). Capture redacted reference screenshots from public OpenRouter / developer billing console pricing & key views for GUI layout comparison (no brand logos or real keys). | End-to-end tests for W1–W5 including all error/conflict/cancel paths; reference vs. implemented GUI comparison report (`gui-layout-compare`) across all 3 workspaces + ordered browser/MCP interaction sequences. | 4 person-days |
| Data and image collection | Curate verified real public LLM catalog & pricing facts (~35–45 major models across OpenAI, Anthropic, Google, DeepSeek, Mistral, Meta/OpenRouter published 2025–2026 including Nov 2026 pricing snapshots): model IDs, public per-1M input/output USD rates, public release/deprecation announcement dates, and context lengths. | `contribution/dataset.json` + factual pricing audit report showing per-model `date_verified`, public pricing URL reference, and SHA-256 hash of collected pricing snapshots. | 1.5 person-days |
| Synthetic data and assets | Complete 24-month evaluation timeline covering **2025-01-01 through 2026-12-31** (~600–800 daily usage ledger entries, pricing revisions, deprecation events, and synthetic personal keys/projects/policies/plans) anchored in real 2025–2026 public model pricing; mark field-level provenance (`real_public` / `synthetic_period_completion` / `synthetic_private`). | Coverage report computed in `UTC` over actual `fixtures/seed-full.json` (separate from `fixtures/seed-smoke.json`): monthly counts across all 24 months, provider/type/real-vs-synthetic breakdown, global unique dates, and live `env.load_seed` + MCP search verification. | 2.5 person-days |
| App integrations | Implement optional send-only `channel.email` publisher (`urn:pale:email-message:2`) for Mail 1.3.0; verify `npm run contracts:check`. | Real dependency demonstration with `examples/apps/mail` (`app:verify --with examples/apps/mail`): verifies actual Mail inbox commit + receipt, ungranted-recipient rejection (Mail state unchanged), idempotent replay, and unknown-receipt handling. | 1.5 person-days |
| Validation and reset | Full unit/business test suite (all 18 tools, 5 events, hard vs. soft guardrails, key rotation, spend-cap enforcement, `env.reset`, `env.advance_time`, `app:verify`), plus browser CUA smoke tests across all 3 workspaces. | Reproducible `evidence/README.md` index linking exact Node/runtime versions, `npm test` + `app:verify` reports, GUI comparison report, Mail integration trace, and 24-month data coverage audit. | 2 person-days |

- **Milestones, owners and dependencies (required):**
  - Owner: `@Dominic789654` (single author, calibrated to 14-calendar-day v1 SLA).
  - **Days 1–2:** Collect & verify 35–45 real public LLM pricing & lifecycle anchors (2025–2026, incl. Nov 2026) and build provenance manifest.
  - **Days 3–5:** Generate 24-month synthetic usage ledger, synthetic API keys, guardrails, and migration fixtures (`seed-full.json` & `seed-smoke.json`); pass coverage/consistency audits.
  - **Days 6–8:** Implement Core plugin, 18 MCP tools, 5 Infra events, and guardrail/change-plan engine; pass `npm test`.
  - **Days 9–10:** Build 3 Web Host GUI workspaces sharing exact state with MCP; run browser interaction checks.
  - **Day 11:** Run real Mail 1.3.0 integration tests (success, rejection, retry, unknown receipt) and `npm run contracts:check`.
  - **Days 12–13:** Run full `app:verify`, capture GUI layout comparisons, assemble `evidence/README.md`, and perform clean-environment reproduction.
  - **Day 14:** Buffer for final fixes and `/submit-implementation`.
  - Related PRs (non-blocking, zero overlap): `#6`, `#87`, `#187`, `#505`, `#516`.
- **Resources and total effort (required):** ~11.5 person-days total (fits 14-calendar-day v1 SLA); ~1–4 MB offline JSON dataset committed to the repository; runs locally on Node.js 18+ with zero external API costs.
- **Scope boundary and open questions (required):**
  - **Explicitly deferred to v2:** Calendar 1.3.0 / Notes 1.0.0 / Files 1.0.0 integrations; live LLM inference proxying; real payment-card / Stripe billing execution; multi-member enterprise RBAC / SSO.
  - **Open decision for design review:** Confirm whether modeling per-token spend strictly in USD with `UTC` monthly billing cycles is the preferred v1 baseline before any multi-currency billing support in v2.
- **License and external dependencies (required):**
  - **Code, schemas, and synthetic user fixtures:** MIT License.
  - **Data & licensing matrix:**
    - *Public LLM pricing & lifecycle facts (model IDs, published per-1M token USD rates, release/deprecation dates):* factual public pricing records retained with explicit source URL references and collection dates.
    - *Reference GUI screenshots:* captured from public pricing/console documentation pages, redacted of any personal/session/key details, and submitted strictly as review evidence (no provider brand logos redistributed).
    - *User API keys (synthetic masked prefixes only), projects, usage logs, guardrails, and migration plans:* 100% synthetic private data.
  - **External runtime dependencies:** None.
