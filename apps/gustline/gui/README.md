# Gustline Web App

Gustline's own pages, served by the shared public Web Host (`runtime/web/server.cjs`), which forwards only the Agent MCP tools the run's policy allows. They mirror one product, **weather.gov**, page by page: its banner, its top menus, its grey-headed panels and the layout, labels and order of each weather.gov page listed below. The banner carries Gustline's own name and mark instead of NOAA's. `src/view.js` is the compatible reviewer renderer.

From the repository root:

```sh
node runtime/web/server.cjs --app gustline --registry apps/gustline/registry.json --run web-demo --profile sandbox
```

Open the access link the Host prints. `apps/gustline/registry.json` lists only this package, so the Host can serve it without a change to the repository's `apps.registry.json`. As with the other Apps, the Host initializes a new run with the synthetic fixture and never resets existing state. Seed, reset and scenario events stay on the separate Infra MCP connection; the page has no route to them. `evidence/layout/serve.cjs` starts the same pages on a fresh copy, optionally after applying Infra events.

## Pages

Every page has its own address (`contribution/gui.json` declares them; the Host serves `index.html` for each because the package sets `spa: true`), so reload, back/forward and direct links return the same page and state. `?unit=si` / `?unit=us` shows a page in the other unit system (weather.gov's "International System of Units" link) without changing the account setting.

| Address | Page | weather.gov counterpart |
| :--- | :--- | :--- |
| `/` | Home: "Local forecast by City, St" search, the headline, the **Customize Your Gustline** box (enter a City, ST and a label to save a location, the saved locations with their labels linking to their forecasts, Remove), the national hazards map drawn from `hazards.map` over public-zone, county, marine-zone and state outlines with "Created:" time, "Click on the map above for detailed alerts" (the areas of the account's own alerts open `/alerts`) and the legend in priority order | www.weather.gov |
| `/forecast/{place}` | Point forecast: search box and "Your local forecast office is", Hazardous Weather Conditions, Current conditions at "Station (CODE)" with the station's own Lat/Lon/Elev, the gust in the Wind Speed cell ("SW 12 G 24 mph"), More Information (Local Forecast Office, 3 Day History, Hourly Weather Forecast), Extended Forecast with a photograph per period (a hazard's periods framed in orange), Detailed Forecast, Additional Forecasts and Information in weather.gov's blocks (Zone Area Forecast; Forecast Discussion, Printable, Text Only; Hourly, Tabular; International System of Units; Watches and Warnings), the locator map on USGS topographic tiles with the forecast zone's outline and + / − zoom, About this Forecast (point, Last Update, Forecast Valid, Forecast Discussion, XML, forecast source `?provider=`), Additional Resources (hourly graph) | `MapClick.php` |
| `/forecast/{place}/text`, `/forecast/{place}/print` | Text Only and Printable forecasts: "7-Day Forecast … (Text-Only)", Forecast for / Issued by / Last Update, the periods (with pictures on the printable one, and a Print button) | `MapClick.php?FcstType=text&TextType=1` / `2` |
| `/forecast/{place}/graph` | Hourly weather graph: weather.gov's element form (Temperature, Dewpoint, Wind Chill, Surface Wind with its unit menu, Sky Cover, Precipitation Potential, Relative Humidity; Rain, Thunder, Snow, Freezing Rain, Sleet, Fog), `[dashes/dots] | [b/w] | [hide menu]`, XML, 48-hour period menu with Back/Forward 2 Days; the charts as **one stacked image** (temperatures; surface wind with gusts and wind barbs; humidity, precipitation potential and sky cover; one strip per weather type) | `MapClick.php?FcstType=graphical` |
| `/forecast/{place}/tabular` | Tabular forecast: the same form and weather.gov's two 24-hour tables with one column per hour; a forecast given every three hours fills its hours and leaves the others empty; Gust and Wind Chill empty when absent, the weather types in weather.gov's codes and `--` when not forecast | `MapClick.php?FcstType=digital` |
| `/forecast/{place}/discussion` | Area Forecast Discussion as issued: Home, Current/Previous Version, Text Only (`?format=text`), Print, Product List (`?list=1`), Glossary On/Off (`?glossary=1`: every occurrence of a glossary term in the text links to its definition, as weather.gov's does), numbered versions (`?version=`) | `product.php?product=AFD` |
| `/forecast/{place}/zone` | Zone Area Forecast: the zone's periods from the office's Zone Forecast Product in the point forecast's frame (hazards, current conditions, detailed forecast, map); `?view=product` shows the product as issued | `MapClick.php?zoneid=CAZ154` |
| `/forecast/{place}/fire`, `/marine/{place}` | The office's Fire Weather Planning Forecast (product.php title "Routine Fire Wx Fcst (With/Without 6-10 Day Outlook)") and Nearshore Marine Forecast as issued, every zone (FORECAST > Marine appears where the office issues one) | `product.php?product=FWF` / `NSH` |
| `/obhistory/{place}` | Observation history at the station: the past three days, or a month from the menu (only months that have records; no "< Previous month" at the first one), weather.gov's columns, temperatures to the tenth where reported, the header rows repeated at the foot, Imperial (Metric) | `data/obhistory/KSAC.html` |
| `/office/{place}` | The forecast office: search and News Headlines, the Customize box, title, office menu (with drop-downs), the map of its warning area with its hazards and Gustline's forecast points (click one for its forecast), Text Product Selector, a grid of thumbnail links to the office's pages, and the SAFETY / ADDITIONAL INFO / CONTACT US band | www.weather.gov/sto |
| `/astro/{place}` | Sunrise, sunset and civil twilight for a date (FORECAST > Sunrise/Sunset, PAST WEATHER > Astronomical Data) | gml.noaa.gov solar calculator, linked from both menus |
| `/alerts`, `/alerts?place=`, `/alerts?event=`, `/alerts?past=1`, `/alerts/{alert}` | Watches, warnings and advisories for the saved places (or one place, or one product name from the hazards legend): "N products issued by NWS for: …", each product's name and its text in a grey box up to "$$"; "Past products" lists past ones (headlines); one alert's full text with its versions | `showsigwx.php` |
| `/glossary` | Glossary, a bare page as glossary.php is: the results for a letter or a search, then the introduction, search box and letters | `glossary.php` |
| `/nwr`, `/nwr?state=`, `/nwr?state=&site=` | NOAA Weather Radio: the station listing (frequencies, states); a state's transmitters in weather.gov's sortable table (CALLSIGN, SITE NAME, FREQUENCY, STATUS, WFO) with the status legend; one transmitter with the counties it serves (a county listed in parts has one row per SAME code) | weather.gov/nwr/station_listing, nwr/stations, nwr/sites |
| `/credits` | Photo credits, read from `assets/credits.json` | — |

The footer is weather.gov's block: the agency lines with the page's forecast office and its address, and links to Gustline's own pages only. At phone width the banner is a thin strip with the menu button on its own row below it, as on weather.gov's MapClick pages.

Menus: HOME; FORECAST (Local, Marine where available, Fire Weather, Sunrise/Sunset, Active Alerts); PAST WEATHER (Past Weather, Astronomical Data); INFORMATION (NOAA Weather Radio); ABOUT (Glossary, as on weather.gov, and Photo Credits). SAFETY, EDUCATION, NEWS and SEARCH would be empty and are not shown.

### Left out, and why

- **Fire Weather group of the graph form** (mixing height, transport wind): weather.gov draws it from NDFD grids, which cannot be collected for past dates.
- **Quick Forecast** and **Air Quality Forecasts** links: weather.gov returns 404 for the first (23 December 2026); air quality is not part of Gustline.
- **More Local Wx**, **Forecast Weather Table Interface**, radar, satellite and news headlines: no Gustline data behind them.
- **"Click map to change the forecast location"**: Gustline has forecasts only for its places, so the locator map does not change the point.
- **Alaska, Hawaii and territory insets** of the hazards map: the outlines cover the lower 48 states and their waters, where the seeds' places are.
- **Glossary On's term list**: weather.gov links a list of terms it does not publish; Gustline links every term of the published glossary, so it links some common words weather.gov leaves plain.
- **Social media row, Disclaimer/Privacy/FOIA links, territory links, CAP feeds, the safety banner, the office's story carousel and radar/satellite tiles**: no Gustline page behind them.
- Accounts, alert rules, notifications and settings are Agent-only tools; the pages do not write settings.

## How it talks to the App

`src/bridge.js` is a small transport to the Host's bridge. It keeps the shared rules:

- every value shown comes from a Gustline read when the page opens; there is no browser-side business store;
- a write carries the version observed when its page (form) opened, and a stale form reports the conflict instead of refreshing over it;
- an unchanged retry reuses its `request_id`, so a lost reply does not repeat a committed effect;
- App text is inserted as text, never as HTML.

The Host answers one call at a time (about 0.55 s per call on the default seed), so each page reads only what it shows: the point forecast, its Text Only and Printable versions, the graph and the table make one read (`forecast.point`: place, zone, office, station, the current issuance's hours and days, the latest observation and the alerts in effect or expected), a product page one (`forecast.history`), the office page two, the watches/warnings page one per forecast zone of the saved places (`alerts.list` with `detail: "latest"`, or `"headlines"` for past products). Glossary On is one read (`glossary.list` with `letter: "all"`) made after the text is shown. Maps, charts and the locator are drawn on `<canvas>` (the content policy disables SVG and inline styles; computed styles are set through the CSSOM), each with a text description; map outlines and tiles load after the page is shown.

## Pictures and maps

`assets/sky/` holds 39 photographs from Wikimedia Commons (public domain, CC0, CC BY and CC BY-SA), three per kind of sky; the forecast's own words pick the kind for each period, the station's present-weather and sky codes for current conditions. `assets/credits.json` records source, author, licence and changes, and the "Photo credits" page shows it. `assets/map/` has public-zone, county, marine-zone and state outlines (weather.gov/gis shapefiles, simplified; each row `[code, name, rings, office]`); `assets/tiles/` USGS The National Map topographic tiles (public domain, zoom 7–11 around the places), credited on the map. `assets/gustline-mark.png` is Gustline's own mark.

## Browser check

```sh
npm ci && npx playwright install chromium   # once
node apps/gustline/tests/browser.test.cjs
```

It opens every declared page directly and after a reload, follows every in-App link on every page, checks that the removed pages are gone, uses the menus and back/forward, and drives real clicks and form entry, checking every write in the App state through a separate Infra MCP connection: the home search, the Customize box (a blank label refused, a save whose reply is lost and is sent again once, a label that must render as text, a removal, a refused removal, a cancelled one), current conditions (station code, gust in the Wind Speed cell), the link order, the unit switch without a write, Text Only and Printable, the graph form (Fog, one image, XML download, hide menu), the tabular `--` cells, discussion versions and Glossary On, observation tenths, foot header rows and month menu, the hazards text and a new alert version applied through Infra, glossary, weather radio, office and sun pages, no horizontal scroll at 1280 and 390 px, the phone menu row below the banner strip and no console errors. Screenshots and `report.json` (with each page's load time) go to `.artifacts/web/gustline/`.
