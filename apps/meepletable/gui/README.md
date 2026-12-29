# GUI

Five hash views: `mt-game-library`, `mt-game-detail/<slug>`,
`mt-reserve-table`, `mt-waitlist`, `mt-session`, modelled on the Snakes &
Lattes library and booking pages (yellow top bar, complexity pills,
Category/A-Z/Search tabs, striped game rows with openly licensed
same-game photos where one exists (116 of 300, credited on the row and
the detail page; no drawn placeholders),
centred "Make a Reservation" two-column booking layout).

Serving: `contribution/gui.json` declares `pale.web` with `root: "gui"`,
`public: "gui/public"`, `page: "gui/index.html"`, `controller: "gui/src/app.js"`,
`style: "gui/style.css"`. The shared Web Host therefore serves the page at `/`,
the controller at `/app.js` (its `./src/view.js` import resolves same-origin),
the stylesheet at `/style.css`, and pictures/catalog at `/pictures/...` and
`/catalog.json`. No inline CSS/JS (host CSP is `style-src 'self';
script-src 'self'`). The controller uses the host bridge: access token from
`#access=...`, `POST /session`, then `POST /api/call` with `X-Pale-CSRF`,
tracking state `version` for writes (`expected_version` + `request_id`).

Behaviour: library filters (players, max playing time, complexity, category,
letter, title search) call `meepletable.games.list`; the detail view calls
`meepletable.games.get` (an unknown game link shows a not-found page);
writes cover reserve, change and cancel a reservation, hold and release a
copy (not while it is in session), check in, extend and end session,
waitlist join/leave (one waiting entry per group; no Join is offered
while the group is waiting, and an offer says which table it is, until
when and how to take it), and incident report (description
required, at most 1000 characters). An action runs alone: every button
is disabled until its write, the reload and the redraw are finished, and
for at least 0.6 s after the press, so a double click acts once. Cancel,
End session and Leave cannot be undone and ask first, in the half of the
window the press did not come from; a booking cancelled on the page keeps
its row, without buttons, until the page is left. A write that gets no
answer is sent again with the same request id, by the page itself and
when the user presses the button again, so it takes effect once. The
result message sticks to the top of the window; the keyboard focus stays
on the control used, or goes to the message or the new page when that
control is gone. A page just opened, and another page of the library
list, start at their top; back, forward and reload return to the place
left. Category, letter and search text belong to their own tab, and
opening another tab clears them. Upcoming, Now playing and
Currently waiting lists show every row with a count, and a same-day
booking end is written as a time only. Upcoming lists only bookings that have not
ended, Ready-to-check-in only bookings in their check-in window, and dates
outside the café clock's year show the year. Layout fits 390 px with no
sideways scroll. Only the user's
own group's reservations, waitlist entries and sessions have action buttons
(other groups are read-only, and the backend refuses writes to them);
check-in opens 30 minutes before the booking and the session clock starts
at the booked time; form values, the problem report included, survive a
refused request and any other action on the page; the reserve form takes
the game from the address once, shows café time whatever offset a booking
was made with, and follows the booking being changed when it is moved
elsewhere; an offered game shows "Reserve a table" instead of "Accept
table"; statuses and complexity are shown as labels ("Medium", "Available", "On hold",
"Confirmed", "Waiting"); the footer "New arrivals" link opens the New
Arrivals sort. Record and route ids are never rendered as visible text.
Checked by `tests/business.test.cjs` on a small DOM stand-in and, in a
real browser, by `scripts/control-sweep.py`; `evidence/validation/` says
which round each result is from.
