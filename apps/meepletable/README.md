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
create and update alike; a start without a time and UTC offset is
refused, a copy in session cannot be released from its hold, and a
group may hold only one waiting waitlist entry. Check-in closes
30 minutes after the booking time: past that the booking is a
no-show (refused at check-in, change and hold, and dropped from the
GUI's Upcoming/Ready lists, which label it Late inside the grace),
and sessions past their booked end read Overdue in the GUI, matching
the server's derived statuses after the clock moves.

GUI: five views (`mt-game-library`, `mt-game-detail`, `mt-reserve-table`,
`mt-waitlist`, `mt-session`) served by the shared Web Host from `gui/`
(`web.root`), same-origin `/style.css`, controller at `/app.js`, host bridge
session + `/api/call`. Layout evidence in `evidence/layout/` (average 0.70,
pass); control sweep in `evidence/validation/`.

Run: `npm test`, `node examples/run.cjs`, `node scripts/coverage.cjs`,
`python3 scripts/control-sweep.py` (Playwright/Chromium). In a PALE checkout:
`npm run app:verify -- --app apps/meepletable --with examples/apps/mail`.
Regenerate data: `python3 scripts/generate-dataset.py` (paths resolve inside
this app directory).
