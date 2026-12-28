# Environment Track proposal

**PR title format:** `[Environment Proposal] [<Domain>] <App or website name>`

Example: `[Environment Proposal] [Work & business] Google Calendar`

Copy this template to `proposals/environment/<slug>.md`. Keep the overview concise. The construction plan defines the scope, deliverables, quality checks and effort that reviewers will follow through implementation and merge in this same PR.

## 1. App and domains

- **Authors / GitHub handles (required):** Haoyang Su (`@Hoyant-Su`)
- **Reference app or website / URL (required):** RepoMint — an independent simulated open-science dataset and software DOI repository workspace (`apps/repomint`, `app_id: "repomint"`, tools `repomint.*`) grounded in real 2025–2026 open-access research deposits, concept/version DOIs, creators, licenses, and curation communities from the Official Zenodo Public REST API (`https://zenodo.org/api/records`) and published Zenodo deposit, versioning, and restricted-access rules (`https://help.zenodo.org/docs/deposit/describe-records/`, `/deposit/manage-records/`, and `/share/access-requests/`). *RepoMint is a simulated research environment and is not affiliated with or endorsed by CERN, OpenAIRE, or Zenodo; public record metadata retrieved from Zenodo is CC0 1.0 public domain per Zenodo's Open Metadata Policy.*
- **Primary domain (required):** Learning & research
- **Secondary domains (optional):** None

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

`repomint` (**RepoMint**) is an independent, fictional open-science archiving, DOI-versioning, and restricted-data access-control web app and MCP plugin (`apps/repomint`, tools `repomint.*`, events `repomint.*`). Every page displays a visible footer notice: *"RepoMint is a simulated open-science repository workspace for research and is not affiliated with or endorsed by CERN or Zenodo. Public scholarly record metadata is sourced from the Zenodo Public REST API under CC0 1.0."* RepoMint never uses CERN or Zenodo logos; real 2025–2026 public records—concept DOIs, version DOIs, resource types (`dataset`, `software`, `publication`, `poster`), creators, ORCIDs, SPDX licenses, funders, and community slugs—come directly from `https://zenodo.org/api/records`, while the researcher's personal drafts, published artifact versions, embargo timers, incoming external access requests, community curation submissions, and quota requests are private synthetic records seeded per task.

Core reusable workflows (entities, state transitions, and confirm/modify/cancel/error paths):

1. **Public record, concept-DOI & community lookup (read-only):** Search real 2025–2026 open-science records by keyword, concept DOI, version DOI, resource type, license (`CC-BY-4.0`, `MIT`, `CC0-1.0`, `Apache-2.0`), access right (`open`, `embargoed`, `restricted`), and community slug; inspect full version lineages (`v1` -> `v2` -> `v3`) and file manifests (filename, size, SHA-256).
2. **Draft deposit, DOI pre-reservation & immutable publication:** Entity `deposit` (`draft` -> `published` or `draft` -> `discarded`).
   - Researchers create a deposit draft, attach declared file manifests (enforcing the standard `50 GB` per-record storage quota unless an approved quota extension exists), reserve a deterministic version DOI before publication (so the DOI can be cited in a paper/README), set access rights (`open`, `embargoed` with future `embargo_date`, or `restricted` with `access_conditions`), and publish.
   - Enforces Zenodo's core **immutability rule**: once `published`, metadata (title, description, creators, grant links, keywords, license) may be edited at any time without changing the DOI, whereas **files are permanently immutable** (`FILES_IMMUTABLE_AFTER_PUBLISH`)—fixing a dataset or code archive requires creating a new version draft under the same `concept_doi` that mints a fresh version DOI.
   - Error paths: publishing without required metadata or at least one file (`INCOMPLETE_DEPOSIT`), modifying files on a published record (`FILES_IMMUTABLE_AFTER_PUBLISH`), exceeding `50 GB` without an approved quota override (`QUOTA_EXCEEDED`), setting `embargoed` with a past or missing `embargo_date` (`INVALID_EMBARGO_DATE`), or discarding an already published record (`CANNOT_DELETE_PUBLISHED`).
3. **Embargo expiration & restricted-file Access Requests:** Entity `access_request` (`submitted` -> `approved` / `declined` -> `revoked` or `expired`).
   - Embargoed records transition automatically from `embargoed` to `open` strictly via `ctx.virtual_now >= embargo_date` (clock-only, no rollover event).
   - External researchers submit access requests (`repomint.access_request.received`) for `restricted` deposits (for example, de-identified clinical or licensed survey data requiring institutional verification). The deposit owner reviews justification and institutional affiliation, approves with a scoped expiry date (`expires_at`) and permission (`view` or `download`), declines with a reason, or revokes an active link early.
   - Error paths: approving a request without verifying required `access_conditions` or setting an expired grant date (`INVALID_EXPIRY`), deciding an already closed request (`REQUEST_FINALIZED`), or approving access on a record that is already `open` (`RECORD_ALREADY_OPEN`).
4. **Community curation submissions:** Entity `community_submission` (`pending_review` -> `accepted` / `declined` or `pending_review` -> `withdrawn`).
   - Researchers submit a draft or published deposit to one or more curated communities (such as a conference artifacts track or institutional archive), update submission notes, or withdraw before curator decision. Curator decisions arrive via `repomint.community.decided`.
   - Error paths: duplicate active submission to the same community (`DUPLICATE_SUBMISSION`), withdrawing after curator decision (`SUBMISSION_FINALIZED`), or submitting an artifact whose resource type violates the community's declared policy (`UNSUPPORTED_RESOURCE_TYPE`).
5. **Storage quota increase requests:** Entity `quota_request` (`pending` -> `approved` / `declined`, or `pending` -> `withdrawn`).
   - Researchers planning a `> 50 GB` deposit (up to `200 GB` hard cap) submit a justified quota increase request for a specific draft; once approved via `repomint.quota.decided`, the draft's file-size ceiling updates automatically so publication succeeds.

### Published Zenodo Rules vs. RepoMint App Rules

Every rule carries explicit effective dates across `2025-01-01` through `2026-12-31` and is grounded in verified `help.zenodo.org` documentation read on `2026-12-28`, or explicitly marked as a RepoMint **App rule**:

| Rule | Value | Effective Dates | Source Page | Date Read | Basis |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Published metadata vs. file immutability | Metadata (title, creators, license, grants) may be edited after publication; **files cannot be added, modified, or deleted** after publication—file changes require a new version | `2025-01-01` – `2026-12-31` | `https://help.zenodo.org/docs/deposit/manage-records/` | `2026-12-28` | Official Zenodo policy |
| Concept DOI vs. Version DOI & pre-reservation | Each deposit series has one stable `concept_doi` resolving to the latest version and distinct `version_doi` per published version; a DOI may be pre-reserved while in `draft` | `2025-01-01` – `2026-12-31` | `https://help.zenodo.org/docs/deposit/describe-records/` | `2026-12-28` | Official Zenodo policy |
| Restricted-file Access Requests | Owners may enable restricted access on published records and review external user requests to grant or decline scoped access | `2025-01-01` – `2026-12-31` | `https://help.zenodo.org/docs/share/access-requests/` | `2026-12-28` | Official Zenodo policy |
| Standard per-record storage quota & increase cap | `50 GB` standard quota per record; quota-increase requests supported up to `200 GB` | `2025-01-01` – `2026-12-31` | `https://help.zenodo.org/docs/deposit/describe-records/` | `2026-12-28` | Official Zenodo standard (`50 GB`) + **App rule** (`200 GB` self-service ceiling) |
| Access-grant link expiration default & ceiling | Approved restricted-access grants must specify `expires_at` between `1` and `365` days after `ctx.virtual_now` | `2025-01-01` – `2026-12-31` | N/A | `2026-12-28` | **App rule** — enables deterministic grant-expiry and revocation testing |

**Personal-agent value and reuse across distinct tasks:** Research artifact publication involves irreversible DOI actions, licensing constraints, embargoes, and data-governance triage:
- Discovering a corrupted CSV in a newly published camera-ready dataset: realizing published files are immutable, minting `v2` under the existing `concept_doi`, updating the paper's pre-reserved DOI note, and submitting `v2` to the conference's curation community while preserving `v1`'s citation record.
- Triaging three incoming restricted-data Access Requests (`repomint.access_request.received`): approving a verified university IRB researcher for 90 days, declining a commercial-use request that violates the deposit's non-commercial `access_conditions`, and revoking an earlier link after a collaborator switches institutions (reported in Mail).
- Coordinating a `72 GB` benchmark release under a journal embargo: submitting a quota request, waiting for approval (`repomint.quota.decided`), attaching the dataset shard manifest, setting an embargo matching the manuscript publication date in Calendar, and verifying automatic transition to `open` when the clock advances past `embargo_date`.

**Overlap check (verified 28 December 2026 against `proposals/proposal-list.md`):** Zero existing proposals reference Zenodo (`0` hits). RepoMint is cleanly distinct from `#793` arXiv (preprint submissions and category endorsements), `#578` RevisionDesk (Hugging Face gated model-card branches), `#326` OSF (collaborative project management), and `#791` Wheelcase (PyPI Python wheel dependency packing): RepoMint specifically models **DOI-versioned dataset/software archiving, file immutability post-publication, clock-driven embargo release, restricted-file Access Request governance, and 50 GB quota approval**.

## 3. Potential app connections

- **Internal personal apps (required):**
  - **Mail (`examples/apps/mail`, `app_id: "mail"`, version `1.3.0`, `contract_revision: "0.4.0"`, optional delivered integration):** Receives plain-text notifications for newly minted version DOIs, incoming restricted-file Access Requests, community curation decisions, and quota approvals (`channel: "channel.email"`, `envelope: "cloudevents/1.0"`, `event_type: "org.pale.mail.notification.v1"`, `schema_id: "urn:pale:email-message:2"`, `payload_schema_id: "urn:pale:email-payload:1"`, `mcp_tool: "env.apply_event"`, `operation: "mail.receive_notification"`, `content.asset_ids: []`). Runs completely standalone without Mail.
  - **Calendar (`examples/apps/calendar`, `app_id: "calendar"`, version `1.3.0`, optional separate Agent tool use only):** Calendar has no messaging receiver; an Agent may independently check Calendar dates to align embargo release dates and conference artifact-evaluation deadlines.
  - **Contacts / Notes / Tasks:** None required in v1.
- **Other apps and websites (required):** None required.

### Integration details

- **Operations and access (required):**
  - **Agent MCP tools (`service.cjs --role agent`, `tools.json`):**
    - Reads (never mutate state): `repomint.record.search`, `repomint.record.get`, `repomint.version.lineage`, `repomint.draft.list`, `repomint.access_request.list`, `repomint.community.list`, `repomint.community.submissions`, `repomint.quota.list`.
    - Writes (all require `expected_version` and `request_id`): `repomint.draft.create`, `repomint.draft.new_version`, `repomint.draft.update_metadata`, `repomint.draft.attach_file`, `repomint.draft.remove_file`, `repomint.draft.reserve_doi`, `repomint.draft.publish`, `repomint.draft.discard`, `repomint.record.edit_metadata`, `repomint.access_request.decide`, `repomint.access_request.revoke`, `repomint.community.submit`, `repomint.community.withdraw`, `repomint.quota.request`, `repomint.quota.withdraw`.
  - **Agent Web GUI (`pale.web` v1 via `runtime/web/server.cjs`):** Independent RepoMint interface (Discover Records, My Uploads & Drafts, Version Lineage, Access Requests, Communities, Quota Requests) calling only Agent MCP tools via `/api/call` with CSRF protection, zero Infra controls, and double-click guards on irreversible `Publish` (mint DOI), `Discard`, and `Revoke` confirmations.
  - **Infra MCP operations (`service.cjs --role infra`):** `env.load_seed`, `env.apply_event`, `env.reset`, `env.snapshot`, `env.event_status`, `env.validate_bundle`.
  - **Reviewer view (`gui/src/view.js`):** Separate read-only host reviewer projection.
- **State and lifecycle (required):**
  - **Isolation:** Isolated per `(run_id, app_id)` in shared PALE Core (`core_api_version: "1.2.0"`), bound to one researcher account (`fixtures/binding.json` `owner_person_id`).
  - **Commit evidence & concurrency:** Every write returns `{ status: "committed", version, receipt, ... }` (or `duplicate: true` on `request_id` replay) and rejects stale `expected_version` with `version_conflict`. Reads never mutate state; clock-driven transitions (`embargoed` -> `open` when `ctx.virtual_now >= embargo_date`, and approved access-grant expiry when `ctx.virtual_now > expires_at`) derive strictly from `ctx.virtual_now` in `UTC`.
  - **Reset boundary:** `reset_scope: "app_instance"` restores only `repomint` state/assets without touching Mail or Calendar.
- **Events and notifications (required):**
  - **Messaging direction:** Send-only (`publishes` on `channel.email`; `receives: []`).
  - **Accepted external events (`env.apply_event`, 3 handlers; explicit UTC offsets; domain selectors):**
    1. `repomint.access_request.received`: Delivers a new external researcher's restricted-file Access Request targeting a published restricted record by `version_doi` or `concept_doi`.
       Example: `{"event_id":"evt-rm-acc-1","at":"2026-11-16T14:20:00Z","operation":"repomint.access_request.received","payload":{"request_id":"req-ext-401","target_doi":"10.5281/zenodo.17491022","requester_name":"Dr. Elena Rossi","requester_email":"e.rossi@uni-bologna.example","institution":"University of Bologna","irb_verified":true,"justification":"Replicating Tables 2-3 for academic meta-analysis under non-commercial license."}}`
       Effect: Inserts pending request on the matched restricted record and emails Mail. Non-restricted or unknown DOI records `record_not_restricted` / `no_matching_record` in `event_outcomes[]`.
    2. `repomint.community.decided`: Adjudicates a pending community curation submission, matching dynamically via **`match_by`** (`{"community_slug": "icml-artifacts-2026", "concept_doi": "10.5281/zenodo.17491021"}` or `{"community_slug": "icml-artifacts-2026", "title_contains": "..."}`) so prewritten events decide Agent-created submissions without knowing generated `submission_id`.
       Example: `{"event_id":"evt-rm-com-1","at":"2026-11-18T11:00:00Z","operation":"repomint.community.decided","payload":{"match_by":{"community_slug":"icml-artifacts-2026","concept_doi":"10.5281/zenodo.17491021"},"decision":"accepted","curator_note":"Checksums and license verified."}}`
       Effect: Transitions submission to `accepted`/`declined`, adds community badge on accept, and emails Mail. No-match records `no_matching_submission`; multiple matches resolve to earliest open submission (`submitted_at` ascending, tie-break `submission_id` ascending) in `event_outcomes[]`.
    3. `repomint.quota.decided`: Adjudicates a pending storage-quota increase request, matching dynamically via **`match_by`** (`{"requested_gb_min": 60}` or `{"title_contains": "..."}`) so prewritten events approve Agent-created quota requests without knowing `quota_request_id`.
       Example: `{"event_id":"evt-rm-qta-1","at":"2026-11-17T09:30:00Z","operation":"repomint.quota.decided","payload":{"match_by":{"requested_gb_min":60},"decision":"approved","approved_quota_gb":100,"note":"Approved 100 GB quota for open benchmark archive."}}`
       Effect: Updates the linked draft's allowed quota ceiling and emails Mail.
  - **Virtual-time rules:** Embargo lift (`embargoed` -> `open`) and restricted-access link expiration run strictly on `ctx.virtual_now` in `UTC`; never `Date.now()`.
  - **Example outbound Mail payload (`urn:pale:email-payload:1`):**
    `{"channel":"channel.email","recipient":{"kind":"person_ref","id":"person-lin"},"source_object":{"app_id":"repomint","account_id":"acct-lin","object_type":"access_request","object_id":"req-ext-401"},"content":{"title":"RepoMint Access Request Received (10.5281/zenodo.17491022)","body":{"format":"text/plain","text":"Dr. Elena Rossi (University of Bologna) requested restricted access to 10.5281/zenodo.17491022. Review in RepoMint Access Requests."},"asset_ids":[]},"extensions":[]}`
- **Shared data and dependencies (required):**
  - **Shared IDs:** Reuses `fixtures/binding.json` (`account_id`, `owner_person_id`, `people[]`).
  - **Media & assets (`<= 4` local assets, `<= 300 KiB`, verified CC BY-SA only):**
    - Verified Wikimedia Commons photograph checked on `2026-12-28`: `File:CERN_Globe_of_Science_and_Innovation.jpg` (`https://commons.wikimedia.org/wiki/File:CERN_Globe_of_Science_and_Innovation.jpg`, author `Adam Nieman`, license `CC BY-SA 2.0`), attributed in `NOTICE` and `contribution/assets.catalog.json`, with `ASSET_MISSING` fallback tested via `ctx.assets.read()`.
  - **Standalone guarantee:** Runs offline with only `apps/repomint/`, pinned PALE runtime (`1.6.0` / `core_api_version: 1.2.0`), and optional `examples/apps/mail` (`1.3.0`).

## 4. Construction plan and effort

### Page-to-Reference-Page Map

| RepoMint Page | Reference Page | Notes |
| :--- | :--- | :--- |
| Discover Records & Communities | `https://zenodo.org/search` | Public record search, resource-type/license/access facets, and communities under independent RepoMint branding |
| Record Detail & Version Lineage | `https://zenodo.org/records/` | Public DOI badge, file manifest, concept/version lineage, and license metadata |
| My Uploads, Draft Editor, Access Requests & Quotas | `N/A` (authenticated Zenodo dashboard) | Independent deposit/versioning, embargo, Access Request, and quota workspace with double-click guards on irreversible `Publish` |

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Web / app construction | Build `apps/repomint/` MCP plugin (`plugin.cjs`, `service.cjs`, `tools.json`, JSON schemas) and independent `pale.web` GUI (`gui/index.html`, `gui/src/app.js`, `gui/src/view.js`) covering all 6 views with non-affiliation notice and double-click guards on `Publish`/`Discard`/`Revoke`. | All 23 MCP operations pass schema and business tests; headless Chromium verification at `1440px` and `390px` passes with 0 console errors, 0 broken images, and ordered `evidence/gui/` captures. | 2.5–3.0 |
| Data and image collection | Collect `>= 240` real open-access Zenodo records spanning all 24 months from `2025-01-01` through `2026-12-31` (`>= 10` real records per month across `dataset`, `software`, `publication`, `poster`, with real DOIs, creators, licenses, and file metadata) directly from `https://zenodo.org/api/records`, plus the verified Wikimedia Commons image (`<= 300 KiB`). | `evidence/data/real-data.json` manifest, `pale-env:env-real-data` table covering 24/24 months of real Zenodo CC0 metadata with exact DOI preservation, and `NOTICE` entries. | 1.0 |
| Synthetic data and assets | Build `fixtures/minimal.json` (~60 records) and `fixtures/full-window.json` (`>= 420` total records combining real 2025–2026 Zenodo records with synthetic personal drafts, multi-version concept lineages, embargoed datasets, restricted Access Requests, community curation queues, and quota requests, zero PII). | `scripts/check_real_data.py` and `examples/coverage-report.cjs` pass with 24/24 months covered and clean `real`/`synthetic` provenance separation. | 1.0 |
| App integrations | Implement send-only `channel.email` publisher verified against pinned `examples/apps/mail` (`1.3.0`) via `examples/mail-integration.cjs`. | End-to-end delivery verified for Access Request arrival, community decision, and quota approval, including retry deduplication, unauthorized-recipient rejection, and `stop_run: true` on `unknown_outcome`. | 0.5–1.0 |
| Dynamic event acceptance | Verify prewritten `repomint.community.decided` and `repomint.quota.decided` (`match_by` selectors) reach Agent-created submissions and quota requests, plus clock-only `embargoed` -> `open` release and access-grant expiry without any rollover event. | Dedicated `node:test` cases passing 100% against persisted snapshots and Core audit logs. | 0.5 |
| Validation and reset | Complete `tests/business.test.cjs` covering all 5 workflows, post-publish file immutability, concept/version DOI lineage, 50 GB quota enforcement, virtual-time embargo/grant expiry, version conflicts, idempotency, and `env.reset` isolation; run `cli.cjs verify` standalone and `--with examples/apps/mail`. | 100% pass on `cli.cjs verify`, `tests/business.test.cjs`, GUI audit, and `env-real-data`, indexed with exact `package_sha256`. | 1.0–1.5 |

- **Milestones, owners and dependencies (required):**
  1. **M1 — Design approval (Owner: `@Hoyant-Su`, waiting on `/approve-plan`):** Confirm RepoMint scope, Zenodo vs. app rules, dynamic selectors, and clean distinction from `#793`/`#578`/`#326`/`#791`.
  2. **M2 — 24-month Zenodo API & asset capture (Days 1–2 after approval):** Capture real 2025–2026 CC0 metadata across all 24 months from `zenodo.org/api/records` and generate `env-real-data` manifest.
  3. **M3 — Core MCP plugin, fixtures & Mail integration (Days 3–5):** Implement all 23 operations, 3 event handlers, 24-month evaluation dataset, and Mail integration checks.
  4. **M4 — Web GUI, Chromium verification & submission (Days 6–8):** Build `pale.web` GUI, verify desktop/mobile layouts and `cli.cjs verify`, and submit via `/submit-implementation`.
  5. **Platform dependencies:** None blocking v1.
- **Resources and total effort (required):** Total 6.5–8.0 person-days by `@Hoyant-Su`. Cost: `$0` (zero-auth Zenodo Public REST API & Wikimedia Commons). Footprint: `<= 1.5 MiB` committed package. Compute: CPU-only Node.js (`>= 18`).
- **Scope boundary and open questions (required):**
  - **Excluded/deferred from v1:** Uploading real multi-gigabyte binary payloads (file manifests carry verified metadata, sizes, and SHA-256 digests), live DataCite DOI registration, OAI-PMH harvesting endpoints, and Calendar push notifications.
  - **Open questions:** Confirm whether `>= 240` real 2025–2026 public records across 4 resource types (`dataset`, `software`, `publication`, `poster`) is the preferred default catalog scale.
- **License and external dependencies (required):**
  - **Code:** MIT.
  - **Public scholarly metadata:** Official Zenodo Public REST API (`https://zenodo.org/api/records`), CC0 1.0 Universal per Zenodo's Open Metadata Policy.
  - **Image:** Wikimedia Commons `CC BY-SA 2.0` (`Adam Nieman`), attributed in `NOTICE` and `contribution/assets.catalog.json`.
  - **Runtime dependencies:** Pinned PALE runtime (`1.6.0` / `core_api_version: 1.2.0`) and optional `examples/apps/mail` (`1.3.0`); zero network calls at run time.
