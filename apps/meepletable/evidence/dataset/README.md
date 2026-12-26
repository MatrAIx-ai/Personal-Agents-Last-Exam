# Dataset coverage

Run `node scripts/coverage.cjs` for per-bundle and union monthly counts
(one delivered bundle, so they are identical), totals by kind, and the
real/mixed/synthetic split with shares by kind and by month.

Seed `cafe-001`: 300 games, 600 copies, 40 tables, 600 groups, 4,800
reservations, 4,224 sessions, 700 waitlist, 240 incidents (11,504 records),
2025-01 through 2026-12. Games are labelled **mixed**: real public
catalogue facts (Snakes & Lattes library + BoardGameGeek-derived
player/time facts, collected 2026-12-12; selection in
`dataset/sources/snakes-and-lattes-games.json`) plus invented
`acquired_at` and `status`, named in each record's `invented_fields`.
Private kinds are synthetic because guest/booking/session records are not
published; overall the seed is 300 mixed / 11,204 synthetic records.
Cross-record consistency is repaired in the generator and asserted in
the tests: no two bookings overlap on one table or for one group in
any status, every booking and session sits inside 08:00-23:00, each
group has at most one waiting entry and none while seated, and every
completed booking has exactly one ended session (every checked-in
booking one active session).

Dates fit the fixture clock 2026-11-15T09:00 America/Los_Angeles: no
completed/no_show reservations, sessions, game acquisitions, waitlist
joins or incident reports after the clock (future reservations are
confirmed, or cancelled before their start), and still-waiting waitlist
entries joined within the day before the clock. Only forward
reservations reach 2026-12, so games/sessions/waitlist/incidents cover
2025-01..2026-11. Timestamps use America/Los_Angeles offsets (`-07:00`
in summer, `-08:00` in winter). `scripts/generate-dataset.py` resolves
all paths inside the app directory and regenerates the seed, fixtures,
manifest, asset catalog and GUI catalog from the committed source
selection; the seed is written compact and trimmed of derivable fields
so the full bundle loads through the MCP request limit.
