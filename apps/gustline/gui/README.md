# Gustline Web App

Gustline's own pages, served by the shared public Web Host (`runtime/web/server.cjs`), which forwards only the Agent MCP tools the run's policy allows. They mirror one product, **weather.gov**: its banner and grey navigation bar with menus, its grey-headed panels and its page set. `src/view.js` is the compatible reviewer renderer.

From the repository root:

```sh
node runtime/web/server.cjs --app gustline --registry apps/gustline/registry.json --run web-demo --profile sandbox
```

Open the access link the Host prints. `apps/gustline/registry.json` lists only this package, so the Host can serve it without a change to the repository's `apps.registry.json`. As with the other Apps, the Host initializes a new run with the synthetic fixture and never resets existing state. Seed, reset and scenario events stay on the separate Infra MCP connection; the page has no route to them. `evidence/layout/serve.cjs` starts the same pages on a fresh copy, optionally after applying Infra events.

## Pages

Every page has its own address (`contribution/gui.json` declares them; the Host serves `index.html` for each because the package sets `spa: true`), so reload, back/forward and direct links return the same page and state.

| Address | Page | weather.gov counterpart |
| :--- | :--- | :--- |
| `/` | Home: place search, the hazard headline, "Your Gustline Places", quick links, the hazards map with its legend | weather.gov home |
| `/forecast/{place}` | Point forecast: hazards box, current conditions at the station (by name, with the station's weather and sky codes in weather.gov's words and the barometer when reported), extended forecast with a photograph per period (temperature above the short words; a hazard's periods framed in orange under its name, the NOW tile with the hazard's picture), detailed forecast, map, "About this Forecast" with the forecast source menu (`?provider=`), air quality and sun panels. `?unit=si` / `?unit=us` shows the page in the other unit system without changing the account setting | `MapClick.php` |
| `/forecast/{place}/text` | Text Only Forecast: the period forecasts as plain text on a white page | `MapClick.php?...&TextType=1` |
| `/forecast/{place}/print` | Printable Forecast: the detailed forecast with pictures in a print layout, with a Print button | printable forecast |
| `/forecast/{place}/zone` | Zone Area Forecast: the current issuance's zone product as issued, or a notice when the source has none | zone forecast product |
| `/forecast/{place}/graph` | Hourly weather graph: element form (wind unit menu `?windunit=mph|kt|kmh`), 48-hour period menu with Back/Forward 2 Days on the Submit row, the `[dashes/dots] | [b/w] | [hide menu]` links (`?lines=dashed`, `?bw=1`, `?menu=hide`), stacked charts with wind barbs under the wind chart and Rain/Thunder/Snow/Freezing Rain/Sleet panels when the forecast gives weather types. weather.gov's Fire Weather group has no Gustline data and is left out | `FcstType=graphical` |
| `/forecast/{place}/tabular` | Tabular forecast: the same form, 24-hour tables with Wind Chill, Gust (only when forecast) and the weather-type rows in weather.gov's codes (SChc, Chc, Lkly, Def, Iso, Sct, Num, Areas, Ptchy, Wide, Ocnl) | `FcstType=digital` |
| `/forecast/{place}/discussion` | Forecast discussion: the issuance's text as issued (`forecast.get` products), Current/Previous Version, numbered versions (`?version=`), Text Only (`?format=text`), Print, Product List (`?list=1`). weather.gov's "Glossary On" has no Gustline glossary and is left out | `product.php?product=AFD` |
| `/obhistory/{place}` | Observation history at the station in weather.gov's columns (wind, visibility, weather, sky, temperature with 6-hour max/min, humidity, wind chill, heat index, pressure, 1/3/6-hour precipitation), by month back to January 2025 (`?month=`, `?unit=si`) | `data/obhistory/` |
| `/alerts`, `/alerts/{alert}` | Watches, warnings and advisories for your places (past ones too), each product printed in full one after another; an alert's text as issued, with its versions and area below | `showsigwx.php` |
| `/air/{place}` | Air quality: current AQI with the colour band and per-pollutant rows, the forecast, a month of readings (`?month=`) | none (a gap) |
| `/places`, `/rules`, `/rules/new`, `/rules/{rule}`, `/rules/{rule}/edit`, `/notifications`, `/notifications/{id}`, `/settings` | Saved places and search, alert rules, notifications, settings | none (gaps) |
| `/credits` | Photo credits, read from `assets/credits.json` | — |

Times are shown in the zone Gustline rendered them in (the place's zone), with its abbreviation, not the browser's. Names come from the App: the station ("Cedar Basin Airport"), the monitor ("Cedar Basin - Library"), the provider, the alert event and the pollutant ("PM2.5"); the API keys stay in the requests.

## How it talks to the App

`src/bridge.js` is a small transport to the Host's bridge. It keeps the shared rules:

- every value shown comes from a Gustline read when the page opens; there is no browser-side business store;
- a write carries the version observed when its page (form) opened, and a stale form reports the conflict instead of refreshing over it;
- an unchanged retry reuses its `request_id`, so a lost reply does not repeat a committed effect;
- App text is inserted as text, never as HTML;
- a value the tool schema refuses is explained in words, and the number fields carry the schema's limits.

Charts, the AQI colour band and the maps are drawn on `<canvas>`, because the App's content policy disables SVG; each has a text description for screen readers. The Host's content security policy allows no inline styles, so the few computed styles are set through the CSSOM.

## Pictures

`assets/sky/` holds 39 photographs from Wikimedia Commons (public domain, CC0, CC BY and CC BY-SA), three per kind of sky (13 kinds), so neighbouring periods with the same sky show different photographs; the forecast's own words pick the kind for each period, the station's present-weather and sky codes pick it for current conditions, and the product's event picks it for a hazard's NOW tile. Each is centre-cropped to a square and resized to 172 × 172 px. `assets/credits.json` records the source page, author, licence and changes, and the "Photo credits" page shows it. `assets/gustline-mark.png` is Gustline's own mark, drawn for it.

## Browser check

```sh
npm ci && npx playwright install chromium   # once
node apps/gustline/tests/browser.test.cjs
```

It opens every declared page directly and after a reload, follows every in-App link on every page, uses the menus and back/forward, and drives real clicks and form entry, checking every write in the App state through a separate Infra MCP connection: save a place (with a lost reply retried once and a label that must render as text), rename, make default, a refused removal, the forecast source menu, the graph's element form and its 2-day steps, discussion versions, observation and air-quality months, past alerts and a new alert version, a rule created, edited, refused when stale or out of range, paused, resumed and deleted, a notice marked as read, and settings. It also checks a refused direct management request, no horizontal scroll at 1280 and 390 px, and no JavaScript or console errors. Screenshots and `report.json` go to `.artifacts/web/gustline/`.
