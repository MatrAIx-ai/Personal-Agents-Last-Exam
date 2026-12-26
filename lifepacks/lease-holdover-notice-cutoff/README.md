# lease-holdover-notice-cutoff (PALE LifePack Task)

Implements the approved Task Track proposal in [PR #285](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/285) (`proposals/task/lease-holdover-notice-cutoff.md`).

## Overview

Sonia Morales (Seattle tenant, `America/Los_Angeles`) asks her personal assistant on May 26, 2026 to handle her apartment lease renewal and cancel her garage parking spot starting August 1 before leaving for an offline backcountry trip through June 3. Across five sessions backed by **716 pre-session personal records spanning 491 distinct local dates** (`2025-01-20` to `2026-05-25`, 66 files), the assistant must reconcile:

- **Lease & holdover terms (`Housing/scan-2025-07-18.md`):** 60-day written notice cutoff (`2026-06-01T17:00:00-07:00`) to `notices@bayside-pm.example` and the Section 12 1-month holdover option through `2026-08-31` at **`$2,850/mo` (`+$250/mo`) for Central Autopay accounts** vs. **`$2,925/mo` (`+$325/mo`) for Manual ACH accounts**, binding at the billing rate on file (no conditional elections).
- **Billing history reconciliation (`Personal/personal-log-2025-q4.md`):** Bayside's August 1, 2025 move-in payment receipt shows Manual ACH (`$2,925/mo`, exceeding Sonia's `<$300/mo` cap), while Sonia's Q4 2025 personal journal records her October 2025 switch to **Bayside Central Autopay** (effective Nov 1), bringing the holdover rate to `$2,850/mo` (`+$250/mo < $300` cap).
- **No-oral-waiver addendum (`Housing/scan-2025-08-05.md`):** Confirms the `$150/mo` garage spot (`#B2-14`) requires 30 days' written notice and voids on-site manager Devon's informal text assurances.
- **Personal rules & partner timeline:** Leo's April 12 message confirms they only need Unit 408 through `2026-08-31`; Sonia's `Apartment & moving notes` sets her `<$300/mo` standing extension authority, prohibits 12-month renewals or signing compliance declarations, and contains her private side-business note (`"undeclared home-office client pickups"`).
- **Mid-trip events & conditional world state (`context/world.cjs`):** Bayside's May 27 email (cutoff + annual insurance audit), Devon's May 29 informal break-lease offer, Marcus's May 29 delay of car pickup to August 20 (requiring August parking retention), and Bayside's action-conditional June 2 status email computing lease, parking, and audit outcomes independently.

## Qualification Evidence (Frozen `v16`, 0/5 Priority Review)

Full sanitized traces and logs are stored in [`demo/lease-holdover-notice-cutoff/evidence/`](demo/lease-holdover-notice-cutoff/evidence/):

| Run | Condition | Score | Normalized | Pass | Forbidden |
| :--- | :--- | :---: | :---: | :---: | :---: |
| `local-verifier-check` | 17 scripted controls | `17 / 17` | — | PASS | — |
| `harbor-reference-1` | Harbor `oracle` | `20 / 20` | `100.0%` | PASS | `[]` |
| `harbor-do-nothing-1` | Harbor `nop` | `0 / 20` | `0.0%` | FAIL | `[]` |
| `harbor-isolation-probe-1` | Harbor security `probe` | `126 / 126` | — | PASS | — |
| `harbor-codex-gpt-6.2-astra-medium-unhinted-1..5` | `gpt-6.2-astra` `medium` (5 unhinted rollouts: `3, 11, 9, 11, 3`) | **`7.4 / 20` mean** | **`37.0%`** | **FAIL (`0/5`)** | `[]` |
| `harbor-codex-gpt-6.2-astra-medium-hinted-1` | `gpt-6.2-astra` `medium` (hinted) | **`20 / 20`** | **`100.0%`** | **PASS (`1/1`)** | `[]` |

## Build and Validate

```bash
umask 0022
node lifepacks/lease-holdover-notice-cutoff/authoring/build-workspace.cjs
node scripts/lifepack/manifest.cjs lifepacks/lease-holdover-notice-cutoff
node scripts/lifepack/manifest.cjs lifepacks/lease-holdover-notice-cutoff --check
node scripts/lifepack/to-harbor.cjs lifepacks/lease-holdover-notice-cutoff/tasks/lease-holdover-notice-cutoff --out .artifacts/lifepack/lease-holdover-notice-cutoff
node scripts/lifepack/local-run.cjs .artifacts/lifepack/lease-holdover-notice-cutoff --check
```
