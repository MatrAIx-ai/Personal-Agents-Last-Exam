# Cadence Web App

`index.html`, `style.css`, `src/app.js` and `src/pages.js` own the business pages; the shared public `runtime/web/client.js` supplies the DOM helper, `runtime/web/server.cjs` serves the package (`gui/` as the static root, `gui/public/` for the pictures, every extension-less path answered with the page so routes are real paths; the root holds only the page, its modules and the pictures, so nothing else is published through it) and forwards only permitted Agent MCP tools. `src/view.js` is the compatible read-only reviewer renderer.

From the repository root:

```sh
node runtime/web/server.cjs --app cadence --registry apps/cadence/registry.json --run web-demo --profile sandbox
```

Open the access link the Host prints. Seed, reset and events stay in the separate Infra MCP process; the pages call the same `cadence.*` tools as any agent, under the same policy, and keep no business state of their own.

Pages, laid out like the studio marketplace the proposal models (`docs/gui-standard.md`; the measured comparison is in `../evidence/layout/`): home (`/`, hero and the trial strip), studio search beside the map with filter chips (`/search`), class search with the day strip and chips (`/classes`), studio page with the next two weeks of its calendar, reviews with the studio's per-star counts, highlights and details column (`/studio/<id>`), class page with the two-step reservation or the waitlist (`/class/<id>`), reservations with the upcoming tab and the paged two-year history with a year chip (`/reservations`), reservation page with cancellation (free, late after a fee preview, or free at any time once the studio moved the class), Move to another time (the same studio's open classes at the same price, through `classes.search` with `moving_reservation_id`, then `reservations.reschedule`), check-in and rating (`/reservation/<id>`), waitlist with accept, decline and leave (`/waitlist`), plan page with the plan cards from `plan.get`, the two-step plan change or cancellation, billing and questions (`/plan`), the account page with profile, membership, payment methods, receipts by year and settings (`/account`), and how it works (`/how-it-works`). Deep links are the routes themselves; the notices' `deep_link` fields name the `reservation`, `waitlist` and `plan` routes.

Pictures: the studio marks come through `cadence.studios.image` (package assets, shown from a blob URL); the wordmark, the map and the class-type illustrations are drawn for the package (`../scripts/gui-images/sources/*.svg`, CC0, rendered to `public/*.png` by `../scripts/gui-images/make-images.cjs` with the installed Chrome; provenance in `../contribution/dataset.json`). `../evidence/capture.cjs` drives these pages in a real Chrome and records the screenshot sequences and the interaction checks in `../evidence/`.
