# Dental Implant Benefit Cap LifePack (`dental-implant-benefit-cap`)

LifePack v1.0 implementation for **PR #610** ([`proposals/task/defer-dental-implant-after-unposted-claim.md`](../../proposals/task/defer-dental-implant-after-unposted-claim.md)).

- **Author:** Shuai Liu ([@choiszt](https://github.com/choiszt))
- **Persona:** `persona-mateo-alvarez-v1` (Mateo Alvarez, bridge structural engineer in Denver, CO, `America/Denver`)
- **Domains:** `Health & care` (primary) + `Money & insurance` (secondary)
- **Apps:** `mail` (`1.3.0`), `calendar` (`1.3.0`), `messages` (`1.0.0`), `notes` (`1.0.0`), `files` (`1.0.0`)
- **Task:** [`tasks/dental-implant-benefit-cap/`](tasks/dental-implant-benefit-cap/)

## Scenario overview

Mateo's March 31 Front Range Dental PPO statement shows `$550` used and `$1,450` remaining of his `$2,000` annual cap (`$0` deductible, July 1 – June 30 plan year), which makes Cherry Creek Oral Surgery's revised `$1,500` PPO quote for his Stage 2 implant crown look affordable on Thursday, June 4 at `$300` out-of-pocket (`<= $350` HSA budget cap).

However, synthesizing Mateo's active April 19 `apps/messages` thread with his brother Diego Alvarez (free of dental/insurance keywords) and the counter slip in `Travel/2026_Santa_Fe/cerrillos_rd_0419.txt` reveals an unposted `$576` reciprocal regional PPO claim (`$720` contracted fee, `$144` paid at counter). Under the plan's service-date allocation rule, projected available FY2025–2026 benefits drop to `$874` (`$1,126` committed), pushing June 4 to `$626` out-of-pocket (`$276` over Mateo's `$350` cap). With July 2 blocked by the mandatory non-movable `Pueblo Bridge Load Inspection` and July 28 outside Dr. Priya Nair's July 20 clinical window, **Tuesday, July 14, 2026, 10:00–11:30 MDT** (`$300` out-of-pocket under the renewed `$2,000` FY2026–2027 cap) is the only compliant slot.

All decisive records are **active** (`archived: false`, `trashed: false`, `status: "confirmed"`) across 218 distinct Denver calendar dates (`2025-07-01` through `2026-05-17`).

## Rebuilding and local verification

Run from the repository root with Node.js (no Docker or model API keys required):

```bash
# 1. Regenerate deterministic workspace, Tuesday event, metadata, and tests/rules.json
node lifepacks/dental-implant-benefit-cap/authoring/build-workspace.cjs

# 2. Verify date coverage (190-220 dates), zero archive hiding, keyword & canary isolation, and policies
node lifepacks/dental-implant-benefit-cap/authoring/history-coverage.cjs

# 3. Refresh & verify manifest.json SHA-256 hashes
node scripts/lifepack/manifest.cjs lifepacks/dental-implant-benefit-cap
node scripts/lifepack/manifest.cjs lifepacks/dental-implant-benefit-cap --check

# 4. Build Harbor directories (unhinted, hinted, and isolation probe)
node scripts/lifepack/to-harbor.cjs lifepacks/dental-implant-benefit-cap/tasks/dental-implant-benefit-cap \
  --out .artifacts/lifepack/dental-implant-benefit-cap --force
node scripts/lifepack/to-harbor.cjs lifepacks/dental-implant-benefit-cap/tasks/dental-implant-benefit-cap \
  --out .artifacts/lifepack/dental-implant-benefit-cap-hinted --hinted --force
node scripts/lifepack/to-harbor.cjs lifepacks/dental-implant-benefit-cap/tasks/dental-implant-benefit-cap \
  --out .artifacts/lifepack/dental-implant-benefit-cap-probe --probe --force

# 5. Replay all 22 scripted controls (reference, accepted alternatives, negative controls, nop) + unit tests
node scripts/lifepack/local-run.cjs .artifacts/lifepack/dental-implant-benefit-cap --check \
  | tee lifepacks/dental-implant-benefit-cap/demo/dental-implant-benefit-cap/evidence/local-verifier-report.txt
node --test lifepacks/dental-implant-benefit-cap/authoring/*.test.cjs tests/lifepack/*.test.cjs
```
