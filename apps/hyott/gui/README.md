# Hyott web pages

Served by the shared Web Host (`runtime/web/server.cjs`) through the `pale.web` extension in
`contribution/gui.json`. The page talks only to the Host's `/api/call`, which forwards to the Hyott MCP tools on
the run's Agent connection. There is no browser-side store and no embedded data.

| File | Role |
| --- | --- |
| `index.html` | Page shell (served at `/`) |
| `src/app.js` | Controller: session from the access link, router, header, status line, footer (served at `/app.js`) |
| `src/ui.js` | DOM helpers, MCP calls, writes with `expected_version` and one `request_id` per intended change, stale-version handling |
| `src/pages.js` | One function per page |
| `src/style.css` | Styles (served at `/style.css`; no inline styles, as the Host's CSP requires) |
| `src/logo.svg` | The App's own logo (served at `/favicon.svg` and `/logo.svg`) |
| `src/view.js` | Renderer reference kept for `renderer_ref` |

| Route | Page | Tools |
| --- | --- | --- |
| `#/` | Find your stay: search form, 80 destinations | `account.get`, `catalog.get` (cities) |
| `#/results?city&check_in&nights&points&sort` | Results for one city and night, refusal reason when nothing is recorded | `catalog.get` (cities), `hotels.search` |
| `#/property/ID?city&check_in&nights` | Recorded dates, cash rate plans, Free Night Award, Points + Cash, refused options with reasons | `catalog.get` (property), `hotels.quote` |
| `#/checkout?property&check_in&nights&payment&option&city` | Guest, simulated card, price details | `hotels.quote`, `reservations.create` |
| `#/confirmation/ID` | Booked stay | `reservations.list` |
| `#/manage` | Upcoming stays, find by confirmation number and last name | `reservations.list`, `reservations.find` |
| `#/manage/modify/ID` | Change rate plan, room or night (or move after a closure) with a preview | `reservations.modify_preview`, `reservations.modify` |
| `#/manage/cancel/ID` | Cancellation preview and cancel | `reservations.cancel_preview`, `reservations.cancel` |
| `#/account` | Member, balance, preferences, stays, points activity | `account.get`, `reservations.list` |
| `#/program` | Tiers, earning, award chart | `catalog.get` (rules) |

All tool names carry the `hyott.` prefix. A write that meets a stale version shows "This page changed since it
was loaded" with a Refresh button and changes nothing. A refused write is explained next to its button and
scrolled into view; the booking form names each field to fix before anything is sent; a lost connection says
that the result is not known and that pressing the button again sends the same request (never a second booking).
Success messages ("Your stay is booked.", "Reservation changed.", "Reservation cancelled.") stay on the page they
lead to until the next navigation. Back returns to the same place in a list. The search date is never earlier
than the run's today. Change reservation offers the room types recorded for the chosen night; Confirm sends
exactly the previewed values and any change to the form removes the preview. Every image slot reads "Photo not included" (see the App
README for why and what is needed).

Layout follows the earlier Hyott mirror: navy top band with the search form, warm paper background, gold for
points, serif display type, list rows for destinations and results.
