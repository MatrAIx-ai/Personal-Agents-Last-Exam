# Validation

Verified 2026-12-18 in this checkout (fourth implementation re-review
fixes: Trouble photo replaced, late/no-show/overdue follow the clock):

- `npm --prefix apps/meepletable test` — 11/11 pass (mixed games with
  invented fields named, clock-fitted dates, own-group ownership refusals,
  check-in window and 3-hour session cap, past/out-of-hours/over-3-hour,
  unreadable-date and date-only/no-offset booking refusals in create and
  update, `duration_minutes` applied in update with the same checks,
  local-offset `ends_at`, required incident description, check-in putting
  the reserved game copy in session, release of an in-session hold
  refused and the copy returned at session end, one waiting waitlist
  entry per group, same-day range written as a time only, 116 openly
  licensed same-game photos and 3 cafe photos with source/author/licence
  and on-page credits, no unlicensed pictures or placeholders, distinct
  per-tool descriptions and input schemas, featured page and seeded
  visible records all pictured with 44 of the 50 most popular pictured
  and a per-title search log for the other 184 games, sessions.end
  never freeing a copy another active hold owns, library rows keeping
  four cells with a Photo header, Trouble showing the Pop-O-Matic game
  (Nico Paix, CC BY 2.0, Flickr) instead of a Battleship carrier,
  check-in refused more than 30 minutes past the booking (no-show,
  also refused at change/hold) while exactly 30 minutes late still
  checks in, GUI late/no-show/overdue states matching the server's
  derived statuses, no visible "Synthetic", Mail
  text without record ids, escaped rendering without ids, human labels).
- `node runtime/cli.cjs verify --app apps/meepletable --with examples/apps/mail`
  — passed, 41/41 checks (business and event-example stages passed;
  remaining: app-specific workflow coverage, human data/media/provenance
  review, production auth/deployment).
- `node apps/meepletable/examples/mail-demo.cjs` — PASS, real Mail readback
  "MeepleTable game held", duplicate publish `duplicate: true`.
- `python3 apps/meepletable/scripts/control-sweep.py` — 84/84 checks
  passed on the shared Web Host with the full `cafe-001` seed and Mail
  assembled: every nav item, complexity pills, Category/A-Z/Search tabs,
  players/time/category/letter/search filters ("1 game matches"), sort
  including the footer New arrivals link applied once (pagination and the
  sort menu keep working after it), licensed same-game photos credited on
  library rows and the detail page, game detail, unknown/malformed game
  not-found page, best-for hidden outside the player range, hold and
  release hold, incident report with required description, other groups
  read-only on reserve/waitlist/session pages with actions only on the
  user's own group, all upcoming reservations / waiting entries / active
  sessions shown with counts, same-day end as a time only, favicon
  served with no 404, change reservation from the GUI, past date blocked
  in the form, refused reservation keeping its form values, double-click
  reserve booking exactly once, no false "will be held" when no copy is
  free, year shown for a 2027 booking, no Join offered while already
  waiting and duplicate join refused over MCP, double-click waitlist
  join joining once with no stale-page error, waitlist leave/join, ready
  list holding only in-window bookings, check-in confirmation with
  early-start wording and the reserved copy put in session, no Release
  hold for an in-session copy in the GUI and refused over MCP, copy back
  on the shelf after session end, extend, end session, refresh, reload,
  back/forward, direct links to all five routes, no sideways scroll at
  390 px on any view, no console errors, no failed requests, no visible
  record/route ids. Cross-checks: GUI create/change were read back over
  MCP with local-offset `ends_at`, and an MCP waitlist join appeared in
  the GUI after reload and was left from the GUI. Clock-advance
  segment (infra `env.advance_time` via `scripts/advance-time.cjs`):
  a 9:30 booking read "Late — table held until Sun, Nov 15, 10:00 AM"
  at 9:45, then at 10:20 the server derived `no_show`, the booking
  left Upcoming and Ready with no check-in offered, check-in over MCP
  was refused with the 30-minute message, and the session page split
  Now playing (9) from Overdue (26) with no "time left on the
  booking" wording (`shots/session-overdue.png`).
  Machine-readable result: `control-sweep.json`; screenshots: `shots/`
  (including `library-390.png`).
- `python3 apps/meepletable/scripts/verify-pictures.py` — coverage:
  featured page 25/25 pictured, seeded confirmed/checked-in
  reservations, active sessions and waiting list all pictured, 50 most
  popular 44/50 pictured (Decrypto, Secret Hitler, Canvas, Gizmos,
  10 Days In Africa and 1775 Rebellion have a per-title search log
  entry instead); pictures ok: 3 openly licensed cafe photographs,
  116 openly licensed game photographs (CC0/CC BY/CC BY-SA), all
  credited in the manifest and on the page. The 184 unpictured games
  each have a per-title entry in `assets/picture-search-log.json`
  (see `assets/README.md`).
- Layout compare: average 0.70, pass (library 0.71, reserve 0.70;
  `evidence/layout/`, candidate remeasured 2026-12-15; library rows now
  carry photos again where licensed ones exist).
