# GUI

The National Airspace Monitor pages run on the shared PALE Web Host (`runtime/web/server.cjs`) through the `pale.web`
extension in `../contribution/gui.json`. They read and write only through the App's MCP tools on the Host's fixed
Agent connection (`POST /api/call`), so the pages and an agent share one state. There is no embedded data:
`../dataset/corpus.json` is read only inside the App (`src/corpus.cjs`), and the browser test checks that the page
never requests it.

| File | Role |
| --- | --- |
| `index.html` | Entry page (loads the shared Host stylesheet, `style.css` and `app.js`) |
| `src/app.js` | Pages, routes, map placement, forms and versioned writes |
| `src/style.css` | Status-board look: navy header, amber accent, white panels. Self-made, no remote fonts or images |
| `src/view.js` | Legacy reviewer renderer kept for older validators (`renderer_ref`) |
| `public/usgs-basemap-conus.png` | The basemap, served by the Host from the `pale.web` `root` (`gui/public`) |
| `BASEMAP-ATTRIBUTION.md` | Source, request and terms of the basemap, as delivered with the image |

Start it from the repository root and open the printed access link:

```sh
node runtime/web/server.cjs --app national-airspace-monitor --registry apps/national-airspace-monitor/registry.json --run web-demo
```

## Pages and routes

Routes live in the URL hash, so reload, back/forward and direct visits restore the same page. Every route is
reachable from the navigation bar or from a link on a page reached from it.

| Route | Page |
| --- | --- |
| `#/` (`?types=closure,delay`) | National status: map, event list grouped by type with a type filter, last updated time, scheduled programs, en route line, coverage note |
| `#/airports/:code` | Airport: location, coordinates and their source, active, scheduled, planned, last 30 days, advisories naming the airport, follow button |
| `#/events/:event_id` | Event: window, values, scope, verbatim closure text and NOTAM, revisions with their advisories |
| `#/planned` (`?past=1`) | Planned events from the operations plans, proposed programs and runway closures |
| `#/advisories` (`?date=&type=&facility=`) | Advisories of a UTC day with previous and next day, type and facility filters |
| `#/advisories/:advisory_id` | Advisory: verbatim text, replaces, cancels, program links, source |
| `#/search` (`?airport=&from=&to=&q=`) | Event search by airport and date range, advisory word search |
| `#/account` | Account (App-modeled): traveler, counts, links |
| `#/account/follows` | Followed airports: follow by code, unfollow |
| `#/account/trips`, `#/account/trips/new`, `#/account/trips/:trip_id`, `#/account/trips/:trip_id/edit` | Saved trips: list, create, detail with events affecting each leg and events excluded by scope, edit, delete |
| `#/account/alerts` (`?trip=`) | Alert history with acknowledge |
| `#/account/preferences` | Alert preferences: event types, minimum delay, email |

Account pages carry an "App-modeled" badge: the reference site has no accounts. Times are shown in each airport's
local zone (from the catalog `tz`) and, for advisories, in UTC as the advisories write them. Trip forms take local
times; the page adds the airport's UTC offset for that date before calling `trips.create` or `trips.update`.

Writes send the version of the last read and keep one `request_id` per intended change. A page that is out of date
shows the conflict and a Refresh button instead of overwriting. Refusals (unknown airport, arrival before departure,
threshold out of range, already following) show the App's own message.

## Map

The basemap is the USGS National Map USGSTopo export delivered for this App (2048 x 1231 px, EPSG:4326, public
domain; credit "Basemap: USGS National Map (USGSTopo), U.S. Geological Survey", shown under the map and in the
footer). No OpenStreetMap tiles and no drawn map are used.

Projection. The export was requested for longitude -125 to -66 and latitude 24 to 50 at 2048 x 1231. That box is
not the image's extent: the map service keeps square pixels, so with 59 / 2048 = 0.028809 degrees per pixel the
1231 rows span 35.463 degrees of latitude, centred on the requested centre (37). The image covers longitude -125 to
-66 and latitude 19.2683 to 54.7317. Each airport with catalog coordinates is placed at

    left = (lon + 125) / 59 * 100 %        top = (54.7317 - lat) / 35.4634 * 100 %

over the image. The extent was checked on the image itself (the service could not be queried from this
environment): six state capitals drawn with both extents (Denver, Tallahassee, Augusta, Olympia, Austin, Bismarck)
fall on the map's own capital symbols with the widened extent and miss them by 34 to 127 px with the requested
box. Airports outside the extent (HNL) and airports without coordinates (SFA) are listed under the map, not placed.
Coordinates come from the catalog: the status capture where it had them, else the airportsdata reference table
(see `../dataset/README.md`).

Marker colour follows the most severe active event; a closure that applies only to part of the traffic (for
example general aviation only) ranks below the other kinds. The code label shows only on active airports.

## Not built

The reference site's en route and forecast pages beyond the single en route line, and the airport status widgets of
other agencies, are not built: no data was collected for them.

Browser acceptance: `node apps/national-airspace-monitor/tests/browser.test.cjs` (see `../evidence/README.md`).
