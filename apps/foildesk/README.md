# FoilDesk (`apps/foildesk`, v1.0.0)

Resettable U.S. federal public-records and FOIA request portal environment (`5 U.S.C. § 552`), seen from one requester's account across **18 decentralized federal agency components** (`DOJ OIP/FBI/EOIR`, `DHS FEMA/CBP/USCIS`, `DOI BLM/NPS/FWS`, `EPA HQ/Region 5/OECA`, `HHS FDA/CDC/CMS`, and `FTC/SEC/DOT-FAA`), serving both an App-owned interactive Web GUI on the shared PALE Web Host and **20 Agent MCP business tools** over one shared state store (`runtime 1.6.0`, `Core API 1.2.0`).

- **Approved proposal:** [`proposals/environment/foildesk.md`](../../proposals/environment/foildesk.md)
- **Delivery evidence index:** [`evidence/README.md`](evidence/README.md)
- **GUI routes & host notes:** [`gui/README.md`](gui/README.md)

## Quick start and reproduction

Requires Node.js 18+ (zero external runtime npm dependencies). For browser workflow and layout-comparison verification, use Python 3.12+ with Playwright and Google Chrome.

```sh
# 1. Standalone App-only unit tests and walkthrough (no Core or sibling Apps)
node --test apps/foildesk/tests/business.test.cjs
node apps/foildesk/examples/run.cjs

# 2. Shared contract check & public host verifier
npm run contracts:check
npm run app:verify -- --app apps/foildesk

# 3. 24-month dataset loader, PII audit, multi-epoch reset & concurrency check
node apps/foildesk/scripts/check_coverage.cjs

# 4. Real cross-App integration checks (Mail 1.3.0, Files 1.0.0, Calendar 1.3.0, Notes 1.0.0)
node apps/foildesk/scripts/dependencies.cjs

# 5. Interactive Web Host GUI
node runtime/web/server.cjs --app foildesk --registry apps/foildesk/registry.json --run foia-demo --profile sandbox
```

## Business operations (`tools.json`)

| Tool | Effect | Summary |
| --- | --- | --- |
| `foildesk.agencies.search` | read | Search federal agency components, jurisdictions, IANA time zones, 20-business-day statutory clocks, fee tiers, and routing rules. |
| `foildesk.agency.get` | read | Inspect one component, fee schedule, track medians, waiver rules, and sibling routing offices. |
| `foildesk.stats.query` | read | Query quarterly/fiscal FOIA processing, backlog, fee-waiver, and exemption counts (`2025-Q1`..`2026-Q4`). |
| `foildesk.requests.list` | read | List account requests and purely derived live statutory clock, overdue, embargo, and appeal-eligibility status. |
| `foildesk.request.get` | read | Read full request thread, fee/clock ledgers, correspondence, attachments, and release batches. |
| `foildesk.request.draft_create` | write | Create a mutable draft FOIA request. |
| `foildesk.request.draft_update` | write | Patch a draft FOIA request (`immutable_after_submit` once filed). |
| `foildesk.request.attachment_add` | write | Attach signed privacy waiver or press credential (`<= 32 KiB` PDF/text, verified SHA-256, max 4). |
| `foildesk.request.submit` | write | Validate routing & first-party waivers, freeze scope, assign tracking number, compute `statutory_due_at`, and record notice. |
| `foildesk.request.clarify` | write | Answer an open agency clarification prompt and resume the tolled statutory clock. |
| `foildesk.request.fee_decide` | write | Approve a `fee_tolled` estimate (`max_approved_cents >= current_fee_estimate_cents`) or petition a public-interest fee waiver. |
| `foildesk.request.narrow_scope` | write | Submit narrowed date window / record-type subset, recalculate fee & track, and resume clock if within ceiling. |
| `foildesk.request.embargo_update` | write | Shorten, extend (while embargoed), or lift (`release_to_reading_room`) reading-room holds (`already_public` once public). |
| `foildesk.request.withdraw` | write | Voluntarily withdraw a non-terminal request, halting pending fees and closing appeal eligibility. |
| `foildesk.release.asset_get` | read | Return verified SHA-256 and UTF-8 text / base64 PDF bytes for an authorized released disclosure item. |
| `foildesk.reading_room.search` | read | Search public-domain federal reading-room disclosures plus account batches whose embargo has lifted or elapsed. |
| `foildesk.appeals.list` | read | List administrative FOIA appeals for the current account. |
| `foildesk.appeal.get` | read | Read one administrative appeal, parent request context, contested withholdings, and ruling details. |
| `foildesk.appeal.submit` | write | File an administrative appeal citing `adverse_determination` (`<= appeal_deadline_at`) or `constructive_denial` (`> statutory_due_at`). |
| `foildesk.outbound` | read | Return deterministic CloudEvents 1.0 envelopes (`urn:pale:email-message:2`) for recorded case/appeal notices. |

## Incoming Infra events (`schemas/events.schema.json`)

Every request event accepts either an explicit `request_id` or a deterministic pre-known `match` selector (`{account_id, component_id, state, requester_category?, record_types_any?, title_contains?}` with `match_policy`: `"unique"` default, `"latest_matching"`, `"oldest_matching"`), and `foildesk.agency.appeal_decided` accepts either `appeal_id` or `parent_request_match`:

1. `foildesk.agency.acknowledged`
2. `foildesk.agency.clarification_requested` (capped at 1 clarification toll per request; second rejected with `clarification_toll_exhausted`)
3. `foildesk.agency.fee_estimated`
4. `foildesk.agency.fee_waiver_decided`
5. `foildesk.agency.clock_updated`
6. `foildesk.agency.release_issued`
7. `foildesk.agency.determination_closed` (sets 90-calendar-day `appeal_deadline_at` at `23:59:59` in component IANA timezone)
8. `foildesk.agency.appeal_decided`

Zero matches fail closed with `event_target_not_found`; `>1` matches under `match_policy: "unique"` fail closed with `ambiguous_event_target` and zero state mutation.

## Optional personal-App connections

- **Mail 1.3.0 (`examples/apps/mail`):** Send-only CloudEvents 1.0 notification publishing on `channel.email` (`urn:pale:email-message:2` / `urn:pale:email-payload:1`), plain-text only (`asset_ids: []`) so embargoed disclosure files never leak over email.
- **Files 1.0.0 (`apps/files`):** Separate Agent tool calls (`files.read` → `foildesk.request.attachment_add` for privacy waivers/credentials; `foildesk.release.asset_get` → `files.put` for archiving disclosures).
- **Calendar 1.3.0 (`examples/apps/calendar`):** Separate Agent tool calls (`calendar.create` / `calendar.update`) for embargo lift dates and 90-day administrative appeal cutoffs.
- **Notes 1.0.0 (`apps/notes`):** Separate Agent tool calls (`notes.list` / `notes.get` / `notes.create` / `notes.update`) for requester investigation budgets and disclosure summaries.

## Limitations and licences

- **Scope boundary:** Single-requester account per instance (`foildesk-elena` / `person-elena`). Excludes federal district court FOIA litigation, external payment-card settlement, raster OCR, and agency-officer adjudication back-office views.
- **Licences:** `MIT` for code, schemas, and tests; `17 U.S.C. § 105` U.S. Government public domain for collected FOIA.gov agency/statistical records and PII-audited federal reading-room disclosures; `CC-BY-4.0` for synthetic requester artifacts and the 8 neutral document/status SVG icons. Zero agency seals are included.
