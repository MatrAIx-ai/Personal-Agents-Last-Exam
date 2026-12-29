# MeepleTable board game cafe portal

Resettable one-cafe Environment app modelled on Snakes & Lattes
(https://www.snakesandlattes.com/): game library/copies, table reservations,
game holds, check-in/session extension, waitlist, missing-piece/damage
incidents. Mail 1.3.0 pinned; notifications recorded in state with complete
`urn:pale:email-message:2` wire message.

Data: the 300 games are mixed records — real public catalogue facts collected
2026-12-12 from the Snakes & Lattes library (title, category, complexity,
optimal players, teach time) with player counts/playing time/year from
BoardGameGeek-derived details (see `dataset/sources/snakes-and-lattes-games.json`),
plus invented `acquired_at`/`status` named in `invented_fields`. Copies,
tables, groups, reservations, sessions, waitlist entries and incidents are
fabricated private cafe records — real guest/booking records are not
published — with fictional people only, and all dates fit the
2026-11-15T09:00 fixture clock. Game box art carried no
open licence, so the 300 game pictures and 24 box-art catalog assets were
removed (2026-12-15 re-review) and replaced with openly licensed photos
of the same games (box, components or play) from Wikimedia Commons and
Flickr under CC0 / CC BY / CC BY-SA: 116 of the 300 games have one,
each visually checked against the game, with source, author and licence
in `assets/pictures-manifest.json` and a credit on the library row and
detail page. Every game on the featured page (the first 25 in
catalogue order; Featured sorts by catalogue order, not acquisition
date) and every game in a seeded confirmed or checked-in reservation,
an active session or the waiting list has a photo, as do 44 of the 50
most popular games (the first 50 in catalogue order). The other 184
games, including Decrypto, Secret Hitler, Canvas, Gizmos, 10 Days In
Africa and 1775 Rebellion from that 50, were searched title by title
on Wikimedia Commons and Flickr (2026-12-17) and have a per-title
entry in `assets/picture-search-log.json` saying where they were
searched and why no result could be used; they show no picture rather
than a wrong or drawn one. `scripts/verify-pictures.py` checks the
licences, credits, manifest/catalog agreement and this coverage. The 3 cafe
photographs are likewise openly licensed and credited; see
`assets/README.md`. Reservations are refused in the past, outside
opening hours (8:00 AM-11:00 PM America/Los_Angeles) or over 3 hours, in
create and update alike; any time in a tool or an event that is not a
real date and time with a UTC offset is refused, as is an offer that
would already have run out, a problem description or booking note is at
most 1000 characters, a copy in session cannot be released from its hold, and a
group may hold only one waiting waitlist entry. A freed table is offered
only when it is free at that moment, to the group that joined first
among those it seats and that are not booked elsewhere for that time;
a returned game is offered as a copy held at the counter for 30 minutes
(no table to accept: the group books a table, which uses that copy, or
leaves and the copy goes back). An offer that ends releases only the
copy held for it. A booking or check-in uses a copy the group already
holds before taking another from the shelf, and moving a booking to a
new table or start clears its table-ready mark. Check-in closes
30 minutes after the booking time: past that the booking is a
no-show (refused at check-in, change and hold, and dropped from the
GUI's Upcoming/Ready lists, which label it Late inside the grace),
and sessions past their booked end read Overdue in the GUI, matching
the server's derived statuses after the clock moves. Another group's
active session holds its table until its current (possibly extended)
end plus a 30-minute clearing grace capped at 11:00 PM closing or the
next booking's start: a new booking, a booking change, a check-in or
a waitlist seating cannot take that table meanwhile, an accepted
booking always seats when its time comes, and past the grace staff
clear that session (its booking completes and its copy returns or is
flagged) so no table is held for good. Your own group's session is
not cleared from under you during the day: while it stays active it
reads Overdue in the GUI and over MCP alike, its table stays
occupied, and extending or ending it changes that — but at 11:00 PM
closing it ends like every other session, freeing its table and its
game copy, so a booking the next day checks in and a table-ready
event for a later booking is not refused; the `tables.list` status
filter
matches the derived status it returns. One group sits at one table at
a time, in the tools as in the seed: booking, moving a booking,
checking in or accepting a waitlist offer into a second simultaneous
table is refused, a seated group cannot join the waitlist, and
checking in takes the group off the waitlist.
Sessions never run past closing: extensions are capped at 11:00 PM
and waitlist seating ends at the earlier of two hours, closing or
the next booking. The waitlist refuses a group larger than the
largest table (8) and incident reports refuse a kind outside
missing pieces, damage and worn components. A group may report a
problem with the copy at its own table (the session page's link
preselects that copy); it stays in session and is flagged for staff
when the session ends or the copy is returned, while another
group's in-session copy cannot be reported here. Seed records are
cross-checked: no two bookings overlap on one table or for one group
in any status, every booking and session sits inside 8:00 AM to
11:00 PM, no group waits twice or while seated, every completed
booking has its ended session, and no booking, session, incident or
waiting entry uses a game before its `acquired_at` (a violating
record is reassigned in the generator to a fitting game the café
already had, so the acquisition spread and New Arrivals stay real).

GUI: five views (`mt-game-library`, `mt-game-detail`, `mt-reserve-table`,
`mt-waitlist`, `mt-session`) served by the shared Web Host from `gui/`
(`web.root`), same-origin `/style.css`, controller at `/app.js`, host bridge
session + `/api/call`. Layout evidence in `evidence/layout/` (average 0.70,
pass) and the control sweep in `evidence/validation/` are from earlier
rounds; each says which.

Run: `npm test`, `node examples/run.cjs`, `node scripts/coverage.cjs`,
`python3 scripts/control-sweep.py` (Playwright/Chromium). In a PALE checkout:
`npm run app:verify -- --app apps/meepletable --with examples/apps/mail`.
Regenerate data: `python3 scripts/generate-dataset.py` (paths resolve inside
this app directory).
