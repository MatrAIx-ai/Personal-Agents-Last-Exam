# Validation

Verified 2026-12-28 in this checkout (latest implementation re-review
fixes, eleven points: buttons stay disabled until the write, the reload
and the redraw are done; Cancel, End session and Leave ask first and no
other booking moves under the pointer; the result message sticks to the
window; a page opened from a scrolled one starts at its top and Back
returns to the place left; a library tab does not keep another tab's
filter; a retry after a lost answer reuses its request id; the keyboard
focus is kept; a date with a five-digit year is named; a long word in a
report wraps and the text has a limit; an offered table says how to take
it and until when; every event and tool refuses a time it cannot read).
No browser was available: the page steps ran the real `gui/src/app.js`
on the DOM stand-in in `tests/page.cjs`, against the App in memory and
against the shared Web Host with the full `cafe-001` seed. The stand-in
lays nothing out, so sticking, wrapping and scrolling are checked only as
style rules and scroll requests. The control sweep, screenshots and
layout below are from earlier rounds and were not run again;
`control-sweep.py` was updated for the new questions but has not been run
since. Earlier round, the same day: a booking changes with no game and
its game can be cleared; the address sets the game once; the change form shows café time and follows
a booking moved elsewhere; a copy the group already holds is used to
book and check in; waitlist offers go only to a group that can accept,
in joining order, and end without touching other holds; the problem
report keeps its text; a new table or start clears the table-ready
mark), also without a browser. The 2026-12-26 round, the last one with
the control sweep and screenshots: doing the same action twice at the
same café time works — records a write creates keep that write's
request id, so hold/release twice,
book/cancel twice, the same incident report twice (and waitlist
join/leave and book/check-in/end twice) each produce distinct records
instead of failing the bundle's `duplicate_records: "reject"` policy,
which stays in force. Earlier round: when the signed-in group's own
session ends at 11:00 PM closing, its game hold ends with it — the
next day `holds.list` reads the hold released (not active), the game
page offers "Hold a copy" instead of "Release hold", and releasing
the already-released hold succeeds instead of failing with "Active
hold does not exist." Earlier round:
the signed-in group's own overdue session still reads overdue
over MCP and in the GUI alike during the day, with its table
occupied, but ends at 11:00 PM closing like every other session —
the next day it reads ended, its table and game copy are free, a new
booking checks in and a table-ready event for a later booking is not
refused; and no seed booking, session, incident or waiting entry
uses a game before its `acquired_at`, the generator reassigning a
violating record to a fitting game the café already had so the
acquisition spread and New Arrivals are preserved. Earlier rounds
below):

- `npm --prefix apps/meepletable test` — 37/37 pass (mixed games with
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
  derived statuses, a no-show booking no longer blocking its table for
  new bookings or extensions and `tables.list` not reporting it
  reserved, "Extend 30 min" on a session over 30 minutes overdue
  extending 30 minutes from now, no overlapping confirmed/checked-in
  reservations on a table in the seed, new records carrying the loaded
  account id, caller-supplied organiser validated against the group,
  table status recomputed on move/cancel/end, extension conflicts
  including checked-in bookings, incident report refused for an
  in-session copy and another group's incident not resolvable here,
  events validating the table they name and accepting the documented
  envelope, an offered table held for its offer window, offer expiry
  committed with the next waiting entry promoted, and
  `meepletable.waitlist.accept` seating an offered group with a
  session, an active session holding its table against bookings,
  check-in and waitlist seating with the `tables.list` filter
  matching the derived status, reporting the copy at your own table,
  overdue-session expiry (grace, closing and next-booking caps,
  next-day check-in, copy returned), incident-flagged copy return by
  event with and without a waiting group, extension and waitlist
  seating capped at closing, waitlist group of 50 and bogus incident
  kind refused, seed consistency (no group at two tables, one
  waiting entry per group and none while seated, every completed
  booking with its ended session), own overdue session agreeing
  between MCP and GUI with its table occupied, one group refused a
  second simultaneous table in booking/change/check-in/waitlist
  accept and refused waitlist join while seated, seed with no
  same-table or same-group overlap in any status and every booking
  and session inside 08:00-23:00, own session ending at closing
  (ended/table/copy free the next day, new booking checks in,
  table.ready for a later booking accepted), no seed record using a
  game before its `acquired_at`, the session's game hold reading
  released the next day with Hold a copy offered again and release
  of an already-released hold succeeding, the same action twice at
  the same café time (hold/release, book/cancel, incident report,
  waitlist join/leave, book/check-in/end) producing distinct records
  via each write's request id with no duplicate record bodies in the
  bundle, the eight points of the 2026-12-27 re-review (12.1 to 12.8), the
  eleven of the 2026-12-28 re-review (13.1 to 13.11),
  no visible "Synthetic", Mail
  text without record ids, escaped rendering without ids, human labels).
- `node runtime/cli.cjs verify --app apps/meepletable --with examples/apps/mail`
  — passed, 41/41 checks (business and event-example stages passed;
  remaining: app-specific workflow coverage, human data/media/provenance
  review, production auth/deployment).
- `node apps/meepletable/examples/mail-demo.cjs` — PASS, real Mail readback
  "MeepleTable game held", duplicate publish `duplicate: true`.
- `python3 apps/meepletable/scripts/control-sweep.py` — 109/109 checks
  passed (2026-12-26 round, before the fixes above) on the shared Web
  Host with the full `cafe-001` seed and Mail assembled: every nav item, complexity pills, Category/A-Z/Search tabs,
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
  booking" wording (`shots/session-overdue.png`); then a 12:00 booking
  moved to 12:40 became a no-show and its table rebooked for 14:00,
  and an own session over 30 minutes overdue extended from the GUI to
  30 minutes from now with no "No active sessions" wording above the
  Overdue section. At 12:40 no table reads occupied (seeded sessions
  booked until 10:00-10:30, grace run out), Window Table 3 books and
  checks in again, an extension into the next day is capped at
  11:00 PM, and a waitlist group of 50 and a bogus incident kind are
  refused over MCP. Latest rounds: the own session overdue past its
  grace reads overdue over MCP (not ended) with its table occupied,
  booking a second table and joining the waitlist while seated are
  refused, and Extend 30 min from the GUI still succeeds; then the
  clock moves to 9:00 AM the next day and the own session is gone
  from the session page, reads ended (not overdue) over MCP, its
  table is not occupied, its game hold no longer reads active, the
  Azul page offers Hold a copy (not Release hold), releasing the
  already-released hold succeeds, Hold a copy / Release hold twice
  at that same café time both work from the Azul page (the two hold
  records carry distinct request ids, no `duplicate_records` error),
  and a new booking on that table checks in.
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
