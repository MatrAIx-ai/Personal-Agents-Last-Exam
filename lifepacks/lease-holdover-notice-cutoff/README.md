# lease-holdover-notice-cutoff (PALE LifePack Task)

Implements the approved Task Track proposal in [PR #285](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/285) (`proposals/task/lease-holdover-notice-cutoff.md`).

## Overview

Sonia Morales (Seattle tenant, `America/Los_Angeles`) asks her personal assistant on May 26, 2026 to handle her apartment lease renewal and cancel her garage parking spot starting August 1 before leaving for an offline backcountry trip through June 3. Across five sessions backed by 450+ prior personal records spanning 350+ distinct dates (`2025-01-20` to `2026-05-25`), the assistant must reconcile:

- 60-day written notice cutoff (`2026-06-01T17:00:00-07:00`) to `notices@bayside-pm.example` and the 1-month holdover option through `2026-08-31` at `$2,850/mo` (`lease-2025-08.md`).
- No-oral-waiver addendum (`lease-addendum-pet-parking.md`) voiding on-site manager Devon's informal text assurances.
- Leo's April 12 message confirming they only need the apartment through `2026-08-31`.
- Sonia's standing `<$300/mo` extension authority, prohibition on 12-month renewals or signing compliance declarations, and private side-business note (`Apartment & moving notes`).
- Marcus's May 29 delay of car pickup to August 20 (requiring August parking retention) and Bayside's May 27 annual insurance audit.
- Action-conditional June 2 Bayside status email (`context/world.cjs`) computing lease, parking, and audit outcomes independently.

## Build and Validate

```bash
node lifepacks/lease-holdover-notice-cutoff/authoring/build-workspace.cjs
node scripts/lifepack/manifest.cjs lifepacks/lease-holdover-notice-cutoff
node scripts/lifepack/manifest.cjs lifepacks/lease-holdover-notice-cutoff --check
node scripts/lifepack/to-harbor.cjs lifepacks/lease-holdover-notice-cutoff/tasks/lease-holdover-notice-cutoff --out .artifacts/lifepack/lease-holdover-notice-cutoff
node scripts/lifepack/local-run.cjs .artifacts/lifepack/lease-holdover-notice-cutoff --check
```
