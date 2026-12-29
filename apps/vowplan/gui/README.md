# VowPlan GUI

Shared Web Host GUI: `index.html` loads same-origin `/style.css` (plus
`/shared/style.css`) and module `/app.js`; `contribution/gui.json` declares
`web.root: "gui"`, the picture manifest and its slots. `src/app.js` imports
`el` from `/shared/client.js` and view helpers from `/src/view.js`; writes
carry `expected_version: {epoch, revision}` and a unique `request_id`. A write
that got no answer is repeated, when the user tries the same step again, as
the very same request, so it is not done twice.

A slow answer for a page the user has left is dropped. After a redraw the
focus returns to the same control, or to the title of its card, row or
section. Buttons that a redraw or a question puts under the pointer wait
0.8 seconds, so the second half of a double click does not press them.
Messages show on one status line at the bottom of the window.

Five hash-routed views with human labels and no internal ids shown:
Venues (`vp-venue-list`), Vendors (`vp-vendor-list`), Guests
(`vp-guest-list`), Budget (`vp-budget`), RSVP (`vp-rsvp`, its own view with
reply stats, dietary summary, deadline and pending-reply controls; an
answered guest keeps the row, marked with the reply, until the page is opened
again).
Venue/vendor cards show a picture of that kind of place or service with its
author/license credit, status, location, rating/reviews, price (per-person
terms shown as a guest-count total), capacity and hold expiry. The footer
Photo credits button lists every picture's author, license and source.
Search, sort and status filters reset when moving between Venues and
Vendors. Dietary needs are shown with their form labels.
Prepared terms appear on the card; the Confirm booking button stays
disabled until the user checks acknowledgement of the exact amount and
date, and that control sends `*.book` with the user confirmation. See the
app README for the known caller-identity limitation.
