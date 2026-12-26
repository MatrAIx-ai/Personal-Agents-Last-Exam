# Chalkline GUI

Served by the shared Web Host (`runtime/web/server.cjs`) via
`scripts/serve-gui.cjs`. `index.html` loads only external resources
(`/shared/style.css`, `/style.css`, module `/app.js`) so the Host CSP
(`style-src 'self'`, no inline style/script) is satisfied; the controller
uses the Host session/`/api/call` bridge, not `window.paleBridge`.

Six routes, all reachable from the header navigation: Membership
(member panel with freeze/unfreeze/cancel only where the plan allows it,
participant agreement on file, then Memberships / Multi-visit passes / Day
passes dark bars over text-only price cards with Purchase, Discounted
Rates, Refer a Friend, Compare, Member Benefits, Rental Gear and FAQs),
Certifications (Intro/Intermediate/Outdoor groups, Book or Coming Soon,
View Full Schedule, book/cancel), Guest Passes (issue with a readable
empty-name validation, redeem/revoke), Routes (Routes Set For You, What
The Tag Tells You with a Bouldering/Ropes tag switch, Latest Sets, wall
filter, search, show-more pagination over all 278 current routes, log
send/attempt, colour-and-grade names), Sends (stats, route names, note
editing) and Calendar (search, category chips, Day/Week/Month, month
stepper, Today, Reset, text-only cards under date headers, register/
unregister, gear sales shown without Register; at 390 px a compact header
with a menu button and a day strip). Pictures come from `gui/pictures/`
(70 licensed photographs) with per-picture credits from
`gui/pictures/manifest.json`.
