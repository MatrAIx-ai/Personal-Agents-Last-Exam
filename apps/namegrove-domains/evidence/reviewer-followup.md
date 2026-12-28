# Namegrove v1 reviewer follow-up

This file is the durable evidence index for the implementation-review and GUI follow-up. The GitHub Actions `business-web` artifact contains the screenshots and `namegrove-domains-report.json`; the PR response should embed the relevant images inline and link the artifact for the delivered commit.

## Renewal reconciliation

Automatic-renewal attempts are bound to `scheduled_expiration`. A successful manual renewal marks every pending attempt for that domain `superseded` before changing the expiration. A delayed payment outcome for a superseded or mismatched term is recorded as `ignored_superseded_outcome`; it creates a single reconciliation notification and never creates a charge or changes the expiration. Replaying the same event ID is safe.

Reproduce with `npm test`. The regression named `manual renewal supersedes a pending auto-renewal and reconciles delayed approval without a second charge` asserts one intended manual charge, one expiration extension, a recorded delayed approval, one reconciliation notice and duplicate-event safety. Browser screenshot `05-renewal-race-reconciliation.png` shows the resulting user-visible outcome.

## Dataset coverage and provenance

- Dataset: `fixtures/evaluation-history.json`
- Coverage: `contribution/dataset-coverage.json`
- Declared window: 2025-01-01 through 2026-12-31
- Records and distinct dates: 365 / 365
- Actions: registration, renewal, inbound transfer and outbound transfer
- Source: `authored-synthetic` (365 records), MIT, deterministic local generation, no live service
- Generator: `scripts/generate-fixtures.cjs`, seed `namegrove-history-v1`

Run `npm run history:summary` to reproduce all 24 monthly and source counts. Run `npm run history:query -- --month 2026-11 --action renewal` for a load/query example. The original seven seeded registration charges remain customer-account examples; future expiration dates describe current portfolio state and are not counted as historical activity.

## GUI comparison and workflow evidence

Reference pages:

- Search, availability and first-year pricing: <https://www.namecheap.com/domains/domain-name-search/>
- Account entry for portfolio, renewal and domain management: <https://www.namecheap.com/myaccount/login/>

The account reference is authenticated and mutable, so a stable third-party screenshot cannot be committed or reproduced in CI. The documented alternative is a state-by-state behavior matrix plus commit-generated Namegrove screenshots. During review, open the public reference at the stated desktop viewport and compare the matching artifact; no reference branding or assets are copied.

| State | Namegrove artifact | What to compare |
| --- | --- | --- |
| Search results | `01-search-results.png` | Availability, first-year price, annual renewal price, primary selection action |
| Registration review | `02-registration-review.png` | Term, contact, payment, privacy, auto-renew, total and renewal disclosure before confirmation |
| Persisted registration | `03-registration-outcome.png` | Registered domain appears in portfolio with status and expiration |
| Manual renewal | `04-renewal-outcome.png` | Renewal action, price, changed expiration and persistence after reload |
| Delayed auto-renew reconciliation | `05-renewal-race-reconciliation.png` | Explicit no-second-charge/no-second-extension outcome |
| DNS conflict | `06-dns-conflict.png` | Visible stale-write error and no partial record |
| Persisted DNS record | `07-dns-saved.png` | Saved record visible after retry |
| Transfer outcome | `08-transfer-outcome.png` | Unlock/code/approval workflow reaches approved state |
| Notifications | `09-notifications.png` | Reminders and outcomes are actionable |
| Empty notifications | `10-notifications-empty.png` | Clear empty state after filtering |
| Mobile navigation | `11-mobile-navigation.png` | All five destinations visible at 390 × 844 without clipping or horizontal overflow |

Desktop captures use 1280 × 900; mobile uses 390 × 844. Run `npm run test:web:browser` from `apps/namegrove-domains` to regenerate every artifact. The browser test performs real MCP actions, checks persisted state through Infra snapshots, reloads after renewal, covers conflict and empty states, and rejects horizontal mobile overflow.

## PR response template

Replace `<FULL_COMMIT_SHA>` and `<WORKFLOW_URL>` after the local commit is pushed:

> Revised implementation: `<FULL_COMMIT_SHA>`; CI and downloadable browser evidence: `<WORKFLOW_URL>`. The manual/automatic renewal race now reconciles a delayed outcome without a second charge or expiration change, with unit and browser regressions. The deterministic 2025-01-01–2026-12-31 evaluation history has 365 records on 365 dates; monthly/source counts and query instructions are in `contribution/dataset-coverage.json` and this evidence index. GUI artifacts cover entry, confirmation, persisted outcomes, conflict/empty states and 390 px navigation. The authenticated mutable account reference is handled by the documented public-URL/state-matrix alternative above.
