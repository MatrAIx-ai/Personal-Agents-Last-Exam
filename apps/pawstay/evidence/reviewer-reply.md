PawStay’s first runnable version is implemented under `apps/pawstay/`; the approved proposal file is unchanged.

The delivery notes are addressed as follows:

1. The entirely synthetic dataset covers 2025-01-01 through 2026-12-31 in Etc/UTC. `scripts/dataset.cjs` generates the loadable full seed and cutoff-safe snapshots. `evidence/dataset-coverage.json` reports authoritative date fields, source/hash, 416 business records, 264 activity records/global distinct dates, monthly/per-source counts and gaps. Real Infra loading and Agent retrieval are tested.
2. Four shared-Host business views implement profiles, provider search/booking, version-specific care acknowledgment and stay changes/fulfillment. `evidence/browser-report.json` links 26 ordered captures, browser/version/viewport/run/account and 16 passed checks, including reload/MCP parity, stale/invalid/denied actions and provider-recorded checkout. The two original Rover support URLs returned Cloudflare 403; the capture attempts are disclosed in `evidence/references/sources.json`. Original-product comparison needs an accessible authorized capture or a reviewer-approved alternative; blocked pages are not presented as product screenshots.
3. `evidence/README.md` is the delivery index. It links GUI sequences, data coverage, source/runtime pins and `evidence/validation.md`.
4. All seven event families/eight operations have strict payload schemas and effect/validation tables in `docs/contract.md`, including provider cancellation and scenario-supplied handover.
5. `reset_scope: app_instance` is explicit. Real multi-App/multi-run tests show reset leaves Notes and another PawStay run unchanged, restores the loaded clock/data, clears prior receipts and reproduces the same domain receipt.

Validation: 19 App-only business tests, 37 real MCP integration checks, and 40 public verifier checks on each of Node 18.20.8 and 22.16.0 passed. The independent verifier from public main `a53babc328865678d04ca6d971ae7e4e0a3273ca` also passed. No shared runtime or other App implementation was changed. Dataset generation/hash and shared SDK declaration checks pass. The existing repository-wide contract build failure also reproduces in the untouched approved base and is separately disclosed.

M1’s concrete synthetic defaults are documented for review: Etc/UTC, noon-to-noon half-open whole-night stays, per-dog nightly cents, a maximum 24-hour offer hold, $15 capped pre-arrival owner cancellation fee and proportional unserved-time refunds for provider cancellation. The two model-agent smoke trials and independent non-author reproduction are not claimed as completed. No paid model calls were made. The first-approval deadline remains 2026-12-14T00:01:31Z.

This file is a prepared PR reply; it has not been posted. Use the actual published implementation commit and HTTPS evidence URL when running `/submit-implementation` in the existing PR. Local code completion does not itself advance the remote lifecycle.
