# Environment Track proposal

**PR title format:** `[Environment Proposal] [Work & business + Home & utilities] ShieldLog`

## 1. App and domains

- **Authors / GitHub handles (required):** Atia Sanjida (`@AtiaAbk`)
- **Reference app or website / URL (required):** ShieldLog (self-contained personal account security checkup & breach-triage dashboard modeled on workflows in Google Account Security Checkup — https://myaccount.google.com/security-checkup — and Have I Been Pwned — https://haveibeenpwned.com)
- **Primary domain (required):** Work & business
- **Secondary domains (optional):** Home & utilities

## 2. What you plan to build

**✍️ Your answer (required):** ShieldLog is a personal account security and credential-hygiene hub designed for realistic multi-step personal-agent workflows. Users track personal and work accounts, 2FA/passkey enrollment status, recovery email/phone links, active login sessions, personal API tokens with expiration dates, and breach-alert triage items. Agents must inspect security alerts, identify stale or overly scoped tokens, distinguish critical unmitigated exposures from resolved or low-risk items, draft remediation checklists, rotate or revoke tokens with confirmation states, update 2FA/recovery statuses, and record audit resolutions.

This environment is valuable for personal-agent benchmarks because security maintenance involves frequent cross-record reasoning (e.g., matching a breach notification to the exact account and reused recovery address, prioritizing expiring work tokens ahead of travel or deadlines, and respecting explicit user confirmation before revoking active sessions or tokens).

## 3. Potential app connections

- **Internal personal apps (required):**
  - `mail` (optional, read): read simulated breach-notification emails, 2FA enrollment reminders, and API-token expiry notices to reconcile against ShieldLog records.
  - `calendar` (optional, read/write): check upcoming travel or release dates when scheduling token rotation or account-recovery reviews, and create follow-up reminders.
  - `tasks` (optional, write): create remediation checklist tasks for accounts requiring manual user action (e.g., rotating a hardware security key).
  - Exact tool/interface versions will be pinned against the repository's public runtime (`runtime/README.md`) during implementation after plan approval.
- **Other apps and websites (required):** None in initial scope. No live external breach API calls are performed at run time.

### Integration details

- **Operations and access (required):** Public-runtime MCP tools (`list_accounts`, `get_account`, `update_security_status`, `list_sessions`, `revoke_session`, `list_tokens`, `rotate_token`, `revoke_token`, `list_breach_alerts`, `triage_breach_alert`, `export_audit_summary`) plus a clean local web GUI mirroring the same state, and standard setup/reset/event-injection hooks for platform orchestration.
- **State and lifecycle (required):** App, account, and run state are strictly isolated per run directory. Initial state loads deterministic synthetic history (`2025-01-01` through `2026-12-31`). Every mutating operation returns a structured confirmation record (id, previous value, new value, timestamp) and supports idempotent retries on repeat revocation/triage calls. Reset restores the exact seed snapshot cleanly.
- **Events and notifications (required):** Accepts injected synthetic events representing new breach alerts, suspicious login sessions, and token-expiry warnings (JSON payload with `event_type`, `account_id`, `severity`, `occurred_at`, `summary`). Emits local notification records stored in the run state for test inspection (no external email/SMS delivery).
- **Shared data and dependencies (required):** Uses standard synthetic person/account IDs compatible with Mail/Calendar/Tasks references. Pure local Node/Python runtime dependencies with no external database or third-party SaaS credentials required; the App package runs standalone on the shared PALE runtime.

## 4. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Web / app construction | Build account inventory, 2FA/recovery checklist, active sessions table, API token lifecycle manager, breach-alert triage queue, and audit log viewer with confirmation dialogs and clear error paths (e.g., revoking an already-revoked token, missing confirmation flag). | End-to-end working UI flows and MCP parity; implemented screenshots and ordered start/action/result sequences verified against real browser and MCP state checks. | 2–3 |
| Data and image collection | N/A — all records are synthetic personal security/account records to avoid exposing any real credentials, tokens, or personal emails; simple local SVG icons only. | N/A (documented synthetic-only provenance). | 0 |
| Synthetic data and assets | Generate deterministic synthetic history spanning `2025-01-01` through `2026-12-31` (~30 accounts across personal/work categories, ~60 historical login sessions, ~25 API tokens with realistic scopes and expiries, ~20 breach/advisory alerts, and ~40 audit log entries). Zero real secrets or real user emails. | Monthly coverage check (`2025-01` to `2026-12`), schema validation, provenance notes, and separate minimal smoke fixture. | 1–1.5 |
| App integrations | Optional read-only correlation with `mail` notices and optional reminder/task creation in `calendar`/`tasks`, documented against pinned public runtime contracts. | Local integration tests demonstrating message/reminder flow, confirmation vs. rejection paths, and clean standalone operation when optional apps are absent. | 1 |
| Validation and reset | Unit tests for all state transitions, MCP contract tests, idempotency/retry tests, history-loading date-range check, and full reset verification. | Reproducible test commands and logs, evidence index linking screenshots/sequences, test results, and date coverage report. | 1 |

- **Milestones, owners and dependencies (required):**
  1. Design approval (`/approve-plan`) — reviewer feedback incorporated as needed.
  2. Core data model, synthetic seed (`2025-01-01`–`2026-12-31`), and MCP tools (`@AtiaAbk`, ~4 days).
  3. Local web GUI, optional app integration hooks, and full validation/reset suite (`@AtiaAbk`, ~3–4 days).
  4. Ready for final implementation review within 14 calendar days of plan approval.
- **Resources and total effort (required):** ~5–6.5 person-days total; zero external API, crawling, or hosting costs; runs locally in minimal disk/memory.
- **Scope boundary and open questions (required):** Excluded from initial scope: live password storage/vault encryption, real OAuth/WebAuthn hardware flows, live HIBP API queries, and automated password cracking/scanning. Open question for reviewers: confirm whether `Work & business + Home & utilities` is the preferred domain pairing, or whether `Work & business` alone is better.
- **License and external dependencies (required):** MIT-compatible code and local SVG assets matching the repository license. Zero external runtime services required.
