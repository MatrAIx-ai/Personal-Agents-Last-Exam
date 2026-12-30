# RecallWatch (`apps/recallwatch`)

RecallWatch is a standalone, resettable synthetic PALE Environment package for product-safety recall advisories, household lot-level exposure matching, alert watchlists, and remedy-claim lifecycles.

## Quick start & verification

Requires Node.js >= 18 and zero external runtime services or paid APIs.

```bash
# 1. Standalone App unit tests (no runtime sibling required)
cd apps/recallwatch
npm test
npm run example

# 2. Official PALE runtime verification (from repo root)
cd ../..
npm run app:verify -- --app apps/recallwatch

# 3. End-to-end Mail integration test via real Messaging Router + examples/apps/mail
node apps/recallwatch/examples/mail-integration.cjs

# 4. Launch Web GUI via PALE web host
npm run web
```

## Implementation notes (addressing PR #143 design review suggestions)

1. **Core envelope & Mail acceptance evidence:**
   - All write operations use Core's native `{ status: "committed", app_id: "recallwatch", version: { epoch, revision } }` envelope and Core's optimistic concurrency error (`stale_version`). Claim submissions additionally return an App-owned `claim_receipt_id`.
   - Mail acceptance tests (`examples/mail-integration.cjs`) verify delivered messages via `mail.get` (asserting real subject/body text) and correlate `source_object` to `message_id` / `event_id` in the sender-side `correlation` record returned by `src/publisher.cjs`, without expecting a new field on Mail's message record.
2. **Explicit post-commit notification execution & virtual-time semantics:**
   - Advancing virtual time or committing a local claim never dispatches Mail automatically. Outbound `channel.email` notifications are invoked explicitly after local commit via `src/publisher.cjs` (`publishClaimNotification`), producing deterministic CloudEvents 1.0 envelopes (`org.pale.mail.notification.v1`, `urn:pale:email-payload:1`, `id: recallwatch-claim-<claim_id>-<status>`).
   - Unknown router acknowledgements return `{ stage: "unknown_outcome", stop_run: true }` (matching Messaging's stop-and-inspect behavior); rejected deliveries leave the local claim committed and Mail unchanged.
   - Remedy deadlines use inclusive comparison (`virtual_now <= remedy_deadline_at` is eligible; strictly `>` fails with `remedy_window_expired`). Watchlist `pause_until` resumes deterministically at read time (`virtual_now >= pause_until`); `delivery_mode` (`immediate` | `digest`) is stored as declarative rule metadata without a background scheduler.
3. **Claim proof reference boundary & amendment contract (supporting Task #156):**
   - **Proof validation boundary (v1):** `proof_ref` is a structured reference `{ kind: "file_ref" | "asset_ref" | "receipt_ref", id, version? }` checked by `src/common.cjs` (`validateProofRef` / `evaluateClaimEligibility`) on `claim.preview`, `claim.create_draft`, `claim.update_draft`, `claim.amend`, and `claim.submit` (returning `PROOF_REQUIRED` when omitted on a proof-required recall, or `PROOF_REFERENCE_INVALID` on malformed syntax). **v1 validates reference syntax and presence only** — RecallWatch does not read Files, verify that an external document exists, or verify purchase facts/OCR. Optional `apps/files` integration is not bundled and is not mandatory for standalone v1 operation.
   - `recallwatch.claim.update_draft` edits `draft` claims (including `remedy_type`); `recallwatch.claim.amend` edits both `draft` and `submitted` claims (`shipping_address`, `recipient_name`, `recipient_person_ref`, `payout_method`, `proof_ref`, `notes`) while rejecting terminal states (`approved_*`, `rejected`, `withdrawn`). Active duplicate claims for the same `(recall_id, item_id)` are rejected with `duplicate_active_claim`.
4. **Cross-household item–receipt binding & optional seeded limited access (supporting Task #658):**
   - Inventory items remain scoped to the active session's `account_id` while supporting optional cross-household metadata: `owner_person_ref`, `owner_account_id`, `original_receipt_ref` (`{ kind: "receipt_ref", id, version? }`), and `claim_access` (`{ allowed_actor_person_refs?, allowed_receipt_ids? }`).
   - Whenever `original_receipt_ref` is set on an item, `claim.preview`, `claim.submit`, and `claim.amend` on submitted claims require `proof_ref` to match the item's `original_receipt_ref` (`RECEIPT_MISMATCH` / `receipt_mismatch` when a different valid receipt is supplied).
   - Whenever `claim_access` is seeded on an item, RecallWatch additionally checks that the active session owner is authorized (or is the item owner) and that the supplied receipt ID is allowed (`CLAIM_ACCESS_DENIED` / `claim_access_denied`). Omitting `claim_access` leaves delegation policy to the task grader while still enforcing item–receipt binding.
   - Committed claims copy `bound_receipt_ref`, `item_owner_person_ref`, and `item_owner_account_id` onto the claim record (readable via `claim.submit`, `claim.get`, `claim.list`, and `env.snapshot`).

## Delivery evidence & full-window evaluation dataset

- **GUI comparison, Chromium workflow sequence, interactive trace, and proof-required claim receipt:** see [evidence/README.md](evidence/README.md), [evidence/browser-trace.json](evidence/browser-trace.json), and [layout 0.68 -> pass](evidence/layout/report/index.html) (reproducible via `node apps/recallwatch/examples/browser-evidence.cjs`).
- **Real-data provenance, labels, and automated checker report:** see [evidence/data/record-kinds.md](evidence/data/record-kinds.md), [evidence/data/real-data-report.md](evidence/data/real-data-report.md), and [evidence/data/real-data-report.html](evidence/data/real-data-report.html) (reproducible via `python3 skills/env/skills/env-real-data/scripts/check_real_data.py --app apps/recallwatch`).
- **Full-window 2025-01-01 through 2026-12-31 dataset & reproducible coverage report:** `fixtures/full-window.json` (loaded via `env.load_seed`) and `node apps/recallwatch/examples/coverage-report.cjs`.
