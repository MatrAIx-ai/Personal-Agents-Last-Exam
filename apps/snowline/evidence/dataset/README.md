# Dataset coverage

Run `node scripts/coverage.cjs` from `apps/snowline` for counts, monthly
distribution on each source's authoritative date field (passes
`purchase_date`, lessons `lesson_date`, rentals `pickup_date`, catalogue kinds
`observed_date`/`status_date`, snow reports `report_date`), distinct dates and
provenance, over `dataset/seeds/resort-001.json` (America/Los_Angeles).

Coverage 2025-01-01..2026-12-31: pass purchases concentrated Mar-May and
Sep-Nov carrying the summer months; lessons/rentals in-season Nov-Apr with a
reasoned May-Oct seasonal gap; forward bookings continue into 2027. Real
anonymised catalogue records are primary; guest records synthetic; earlier
snow reports filled and labelled. Full report: `evidence/data/`.
Loading: `env.validate_bundle` then `env.load_seed` (no private import);
reset restores the loaded clock/baseline and increments the epoch without
touching Mail. Reproduction: `python3 scripts/generate-dataset.py` then
`node scripts/coverage.cjs` in a fresh checkout.
