# Chalkline GUI

Served by the shared Web Host (`runtime/web/server.cjs`) via
`scripts/serve-gui.cjs`. `index.html` loads only external resources
(`/shared/style.css`, `/style.css`, module `/app.js`) so the Host CSP
(`style-src 'self'`, no inline style/script) is satisfied; the controller
uses the Host session/`/api/call` bridge, not `window.paleBridge`.

Six routes, all reachable from the header navigation: Membership
(freeze/unfreeze/cancel, plan cards with published prices), Certifications
(class cards with published durations/prices, book/cancel), Guest Passes
(issue/redeem/revoke), Routes (Bouldering/Ropes switch, wall filter, search,
log send/attempt, colour-and-grade names), Sends (stats, note editing) and
Calendar (search, category chips, Day/Week/Month, month stepper, Today,
Reset, seven-column month grid, register/unregister). Pictures come from
`gui/pictures/` with per-picture credits from `gui/pictures/manifest.json`.
