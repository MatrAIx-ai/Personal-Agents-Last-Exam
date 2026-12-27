# Gustline delivery evidence

Delivery evidence index for PR #126, following [`docs/submission-evidence.md`](../../../docs/submission-evidence.md) and [`docs/gui-standard.md`](../../../docs/gui-standard.md). The revised scope of the review of 2026-12-21 is recorded in the App's [README](../README.md#revised-scope-review-of-2026-12-21), in `contribution/dataset.json` and in `app.json`.

## The product Gustline mirrors

**weather.gov**, the U.S. National Weather Service's public website (`www.weather.gov` and its `forecast.weather.gov` pages), and nothing else. Every page Gustline shows has a weather.gov counterpart ([gui/README.md](../gui/README.md) lists them), and every reference screenshot below is a weather.gov page. AirNow is no longer a reference: the air-quality tools, events, readings and pages were removed. Alert rules, notifications, settings and Mail delivery are Agent (MCP) tools with no page, as in the approved plan (`gustline-weather-air-quality.md:203`, "GUI: none in the first version").

Public facts are as the NWS publishes them: zone names ("Central Yolo and Northeast Solano Counties Including Woodland and Davis"), alert areas, station names with their codes ("University Airport (KEDU)"), office names, addresses and telephone numbers. Each place is the account's own point, named as weather.gov labels that point ("Davis CA", "7 Miles SW Holloman AFB NM"). weather.gov's current conditions for each point come from the same station as Gustline's.

## Gustline and weather.gov side by side, page by page

Both sites were opened side by side at 1280 and 390 px and clicked through page by page. Gustline ran the commuter-week pack (Sacramento, 7:30 am PST on 10 December 2026, under the real Dense Fog Advisory); weather.gov showed live weather on 2026-12-23. Values differ because the weather differs. This list is about what each page shows, where, and how it is written. Every difference found was closed in Gustline except those in the right-hand column, each with its reason.

| Page | Gustline now shows, as weather.gov does | Differences that remain, and why |
| :--- | :--- | :--- |
| Every page | weather.gov's banner row and menus (HOME, FORECAST, PAST WEATHER, INFORMATION, ABOUT), the grey menu bar, 13 px text, its footer block (agency lines, the office's address and telephone); at 390 px the thin banner strip with the menu button on its own row | The banner carries Gustline's name and mark, not NOAA's (no branding copied). SAFETY, EDUCATION, NEWS and SEARCH and the footer's policy links are left out: they are national information pages Gustline has no content for, and a link must not lead nowhere (`docs/gui-standard.md` §4) |
| Home `/` | "Local forecast by City, St" with type-ahead suggestions, "Multiple locations were found", the headline, the Customize box in the left column (save, list, remove, refused removal), the national hazards map with zone, county and marine outlines, "Click on the map above for detailed alerts", the legend in four columns in priority order with each entry linking to its products | The headline names the account's hazards: weather.gov's national storyline has no archive. The search takes "City, St", not ZIP codes (Gustline has no ZIP gazetteer). The radar, satellite and forecast-map tabs, the territory insets and the CAP/XML links are left out: they are live imagery and feeds with no archive |
| Point forecast `/forecast/{place}` | "Your local forecast office is Sacramento, CA"; Hazardous Weather Conditions with weather.gov's header band and full-line links ("until December 10, 12:00 PM PST"); Current conditions at "Sacramento Executive Airport (KSAC)" with the station's own Lat/Lon/Elev, the gust in the Wind Speed cell ("SW 12 G 24 mph"), the barometer in inches and millibars, More Information; the extended forecast with the hazard's coloured column and the NOW "i" tab; the detailed forecast with every period (where the office wrote one period for a day and its night, it is printed once under that name, "Monday and Monday Night", as issued); Additional Forecasts in weather.gov's blocks and order; the locator map on topographic tiles with the zone outline; ABOUT THIS FORECAST with XML and KML; Additional Resources | Forecast pictures are photographs, not NWS icons. The forecast source menu stays: Gustline carries two sources, the office's forecast and GFS MOS. "More Local Wx", "Forecast Weather Table Interface", "Quick Forecast" and "Air Quality Forecasts" are left out: the first two open regional pages of live data, weather.gov's own Quick Forecast link returns HTTP 404 (checked 2026-12-23), and air quality is outside the revised scope. Only the USGS topographic base map is offered (one archived tile set); weather.gov offers four |
| Text Only, Printable, Zone Area Forecast | "NWS Forecast for:" header, the periods, the footer with the point and its office; the Printable page with pictures and a Print link; the Zone Area Forecast as a MapClick-style page built from the office's zone forecast, with the product as issued one click away | — |
| Hourly weather graph | weather.gov's three form boxes, wind units kt/mph/km/h/m/s, the period menu, Back/Forward 2 Days, dashes/dots, b/w, hide menu, XML; one stacked image with temperatures, wind with barbs, the % panel and the weather-type strips | Points are at the office forecast's own steps (3-hourly, then 6-hourly), not hourly: the office's Point Forecast Matrices are 3-hourly, and nothing is interpolated. The Fire Weather group (mixing height, transport wind) is left out: it comes from NDFD grids, which have no archive Gustline can read for past dates. Its form box holds the forecast source instead |
| Tabular forecast | the same form, two 24-hour tables with hourly columns, weather.gov's rows, "--" in empty weather cells | Values stand in their own hour columns, and the hours between the office's 3-hourly values are empty, for the reason above |
| Forecast discussion, Fire Weather, Marine | product.php's layout and titles ("Area Forecast Discussion", "Routine Fire Wx Fcst (With/Without 6-10 Day Outlook)", "Nearshore Marine Forecast"), Current/Previous Version, numbered versions, Text Only, Print, Product List, Glossary On (every occurrence linked, as weather.gov does); each product whole as issued, from its sequence number and WMO heading to the end | Glossary On links every term of the published glossary. weather.gov links a curated list it does not publish, so a few common words are linked on Gustline that weather.gov leaves plain |
| Observation history `/obhistory/{place}` | the last three days by default, weather.gov's columns with the three header rows repeated at the foot, temperatures to a tenth where reported, wind as "SE 17 G 38", the altimeter as reported ("30.3"), precipitation blank when none, "Fair" at night | A month menu that weather.gov's three-day page does not have: it is how Gustline serves the two years of history, and every month it lists has records |
| Watches, warnings and advisories `/alerts`, `/alerts/{id}` | "N products issued by NWS for: <place>", each product under its name in a grey box, printed exactly as issued: the header block, UGC and VTEC lines, zone names, "Including the cities of", the time, the body, `$$` and the forecaster; past products on their own page | — |
| Glossary `/glossary` | glossary.php: the results for the letter, then the introduction, the search box and the letter index; definitions with their bold words, line breaks, bulleted lists and tables (the Fujita scale) | — |
| NOAA Weather Radio `/nwr` | the station listing and each state's table in weather.gov's five sortable columns (CALLSIGN, SITE NAME, FREQUENCY, STATUS, WFO), striped rows, the status legend, "This information was current on", each transmitter's counties | weather.gov's NWR sub-menu, side buttons and RSS link are left out: Gustline has no pages behind them |
| Office page `/office/{place}` | www.weather.gov/sto: the Customize box, News Headlines (the office's hazards), the office menu, the warning-area hazards map with the places named and its legend, "Last Map Update", the Text Product Selector, the tile grid, the SAFETY / ADDITIONAL INFO / CONTACT US band with the telephone | The office's story carousel and briefing graphics are left out: they are not archived. The tiles open Gustline's pages where weather.gov's open radar and partner sites |
| Sunrise/Sunset `/astro/{place}` | civil twilight, sunrise, sunset and day length, with previous and next day | weather.gov links out to the NOAA solar calculator, so there is no weather.gov page to match; Gustline computes the same values with NOAA's equations |

## The review of 2026-12-21

| Point | Done |
| :--- | :--- |
| 1. One product | weather.gov only. AirNow removed. Rules, notifications and settings are Agent tools only. The revised scope is recorded in the README, `contribution/dataset.json` and `app.json` |
| 2. weather.gov features left out | Added, from collected public data: the home page's hazards map and legend (the national hazards in effect at the seeds' instants, from the IEM archive of NWS VTEC, plus the account's own alerts at any time); the locator map (USGS National Map tiles, NWS zone outlines); the Glossary with Glossary On; Fire Weather (the office's FWF); Marine (NWS Chicago's and Milwaukee's nearshore forecasts); NOAA Weather Radio; the office page; Sunrise/Sunset; the graph's Fog box, XML and KML. Left out, with the reasons in the table above: Quick Forecast (HTTP 404 on weather.gov), the graph's Fire Weather group (NDFD grids), Rivers and Lakes (water.noaa.gov, a separate NWS product), radar and satellite loops |
| 3. Older alert products composed | Every version of every alert prints the product as issued. The public texts are stored once in the package (`data/archive/texts.json`) and the seeds name them, so nothing is trimmed and no text is composed |
| 4. Filled air forecast | Removed with air quality |
| #633 public facts | NWS zone names and alert areas as published; real station names and codes, office names, addresses and telephones; places named as weather.gov labels their points. Only the account's own records are synthetic |
| Empty months in the menus | The default seed's history now starts on 2025-01-01, and the month menus list only months that have records |
| Point forecast load time | One read (`gustline.forecast.point`): about 0.8 s on the default seed through the shared Host (it was 4.7–8.3 s) |
| By-eye rows | Station "(KSAC)" and More Information; the gust in the Wind Speed cell; temperatures to a tenth and the header rows at the table foot; the tabular rows and "--"; the hazards text with its header block and forecaster, without filters, pill or metadata; the graph form (Fog, XML; Fire Weather explained) and one chart image; the 390 px header, now as weather.gov showed it at 390 px on 2026-12-23: a thin banner strip with the menu button on its own grey row below it ([r-w2-1](reference/r-w2-1-point-forecast-phone.jpg), [i-w2-7](implementation/i-w2-7-point-forecast-phone.jpg)); the home hazards map, legend and Customize box. All are done, as described in the table above |

## Layout measurement

The [`gui-layout-compare`](../../../skills/env/skills/gui-layout-compare/SKILL.md) skill measured both sides ([`layout/README.md`](layout/README.md)): the weather.gov pages saved as MHTML from live weather.gov on 2026-12-23, and Gustline's pages on the commuter-week pack. [`layout/report/index.html`](layout/report/index.html) shows each pair side by side; open it from a checkout.

**Layout run: average 1.00 over 4 pairs, pass mark 0.50 → pass.** place 1.00, hazard 1.00, tabular 1.00, office 0.99; each pair compares nine to twelve of the thirteen structures.

Pairs where weather.gov's page gives the measure fewer than eight structures are scored in separate, information-only runs: the phone page (0.73), and the home page, forecast discussion, fire weather, hourly graph, glossary, weather radio (0.92–1.00) and observation history (0.75). The hazards pages have no structure the measure can read and are compared by screenshot.

## Screenshot pairs

Every reference is a full-page weather.gov capture at 1280 × 900 (390 × 844 for the phone), taken on 2026-12-23. `reference/references.json` gives each URL, capture time and its MHTML file's SHA-256. Every Gustline capture is a full page of the **commuter-week** evaluation pack (Priya Nair's account in Sacramento) with its real events up to **7:30 am PST on Thursday, December 10, 2026**; the marine step uses the **smoke-week** pack (Chicago, noon on July 16, 2026). `implementation/implementation.json` gives each step's action and its expected and observed result.

| Step | weather.gov | Gustline | What it shows |
| :--- | :--- | :--- | :--- |
| W1 home | [r-w1-1](reference/r-w1-1-home.jpg) | [i-w1-1](implementation/i-w1-1-home.jpg) | Search box, Customize box, hazards map and legend |
| W1 search | [r-w1-2](reference/r-w1-2-search-suggestions.jpg) | [i-w1-2](implementation/i-w1-2-search.jpg) | "Sacramento, CA": suggestions and the several matches |
| W1 save a location | [r-w1-1](reference/r-w1-1-home.jpg) | [i-w1-3](implementation/i-w1-3-saved.jpg) | Customize: "Gym" saved and listed |
| W1 open it | [r-w1-3](reference/r-w1-3-point-forecast.jpg) | [i-w1-4](implementation/i-w1-4-place-forecast.jpg) | The saved location's point forecast |
| W1 remove, refused | [r-w1-1](reference/r-w1-1-home.jpg) | [i-w1-5](implementation/i-w1-5-remove-confirm.jpg), [i-w1-6](implementation/i-w1-6-remove-refused.jpg) | The confirmation, then the App's refusal (a rule uses "Home"); nothing changed |
| W2 point forecast | [r-w1-3](reference/r-w1-3-point-forecast.jpg), [r-w4-1](reference/r-w4-1-forecast-with-hazard.jpg) | [i-w2-1](implementation/i-w2-1-point-forecast.jpg) | Hazards box, current conditions, extended and detailed forecast, map |
| W2 hourly graph | [r-w2-2](reference/r-w2-2-hourly-graph.jpg) | [i-w2-2](implementation/i-w2-2-hourly-graph.jpg) | The form boxes and the stacked charts |
| W2 tabular | [r-w2-3](reference/r-w2-3-tabular.jpg) | [i-w2-3](implementation/i-w2-3-tabular.jpg) | Two 24-hour tables |
| W2 discussion | [r-w2-4](reference/r-w2-4-forecast-discussion.jpg) | [i-w2-4](implementation/i-w2-4-discussion.jpg), [i-w2-5](implementation/i-w2-5-discussion-glossary.jpg) | NWS Sacramento's discussion as issued; Glossary On |
| W2 observation history | [r-w2-5](reference/r-w2-5-observation-history.jpg) | [i-w2-6](implementation/i-w2-6-observation-history.jpg) | Three days at Sacramento Executive Airport (KSAC) |
| W2 phone | [r-w2-1](reference/r-w2-1-point-forecast-phone.jpg) | [i-w2-7](implementation/i-w2-7-point-forecast-phone.jpg) | The point forecast at 390 px |
| W4 watches and warnings | [r-w4-2](reference/r-w4-2-hazard-text.jpg), [r-w5-6](reference/r-w5-6-hazards-text-office.jpg) | [i-w4-1](implementation/i-w4-1-alerts.jpg) | The Dense Fog Advisory as issued |
| W4 cancellation | [r-w4-2](reference/r-w4-2-hazard-text.jpg) | [i-w4-2](implementation/i-w4-2-alert-cancelled.jpg) | After Infra applies the real cancellation (12:01 pm): the cancellation as issued, with the earlier versions listed |
| W5 Glossary | [r-w5-1](reference/r-w5-1-glossary.jpg) | [i-w5-1](implementation/i-w5-1-glossary.jpg) | Letter F |
| W5 Fire Weather | [r-w5-2](reference/r-w5-2-fire-weather.jpg) | [i-w5-2](implementation/i-w5-2-fire-weather.jpg) | NWS Sacramento's Fire Weather Planning Forecast as issued |
| W5 Marine | [r-w5-3](reference/r-w5-3-marine-nearshore.jpg) | [i-w5-3](implementation/i-w5-3-marine-nearshore.jpg) | NWS Chicago's Nearshore Marine Forecast |
| W5 NOAA Weather Radio | [r-w5-4](reference/r-w5-4-noaa-weather-radio.jpg) | [i-w5-4](implementation/i-w5-4-noaa-weather-radio.jpg) | California's transmitters |
| W5 office page | [r-w5-5](reference/r-w5-5-office-page.jpg) | [i-w5-5](implementation/i-w5-5-office-page.jpg) | NWS Sacramento's office page |

## Delivery evidence index

| Workflow / requirement | Scope and pinned versions | Reference screenshots | Implemented sequence / actions | Business and MCP tests | Dependency result / files / receipts | Date report / source mapping | Verdict |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| W1 places and settings | Required; Gustline 1.0.0 | W1 above | i-w1-1 … i-w1-6; browser check: type-ahead, one and several matches, save with a lost reply retried once, a label rendered as text, remove, refused removal | `W1 …` (`npm test`); repeated `request_id` (runtime integration) | N/A | N/A | Passed |
| W2 forecasts, observations, products | Required | W2 above | i-w2-1 … i-w2-7 | `W2 …`, `forecast.point …`; `stale_version` after an event (runtime integration) | N/A | The office's PFM, ZFP, AFD, FWF, NSH and GFS MOS ([data](data/record-kinds.md)) | Passed |
| W3 official alerts | Required | W4 above | i-w4-1, i-w4-2 | `W4 …` incl. every default-seed version printed as issued, `alerts.list` detail levels, the hazards map | N/A | NWS VTEC products, Air Quality Alert messages | Passed |
| W4 rules and notifications | Required; Agent tools, no page (approved plan) | N/A | MCP only | `W5 …` incl. notice text in the account's units; `env.advance_time` releases a quiet-hour hold (runtime integration) | See the Mail row | N/A | Passed |
| W5 reference pages | Added in the review of 2026-12-21 | W5 above | i-w5-1 … i-w5-5 | `hazards map, glossary and weather radio …` | N/A | Glossary, NWR, hazards, outlines and tiles: the sources in `contribution/dataset.json` | Passed |
| Web pages through the shared Host | GUI standard (#348) | weather.gov, above | `tests/browser.test.cjs`: 336 checks over 26 pages and 156 in-App links (direct visit, reload, back/forward, every link, the menus, every write checked in App state, 1280 and 390 px, no horizontal scroll, no console errors) | — | Every write checked through a separate Infra connection | N/A | Passed |
| MCP contract and permissions | Runtime 1.6.0, Core API 1.2.0 | N/A | 27 Agent tools, `env.*` Infra only | `npm run app:verify -- --app apps/gustline`: 61 checks, `business` and `event-example` stages | N/A | N/A | Passed |
| Mail delivery (`channel.email`) | Mail 1.3.0, Messaging, `urn:pale:email-message:2` | N/A | `src/publisher.cjs` publishes `pending_delivery` notices; Infra records `notification.delivery_recorded` | `examples/mail-integration/run.cjs` (`npm run integration`) | 4 cases: committed and read back with `mail.get`; republish → `duplicate: true`; ungranted recipient → `recipient_not_authorized`, `delivery_failed`; a quiet-hour hold published once after `env.advance_time` | N/A | Passed |
| Resets, time and pack loading | Required | N/A | `env.reset` twice; `env.advance_time`; `env.load_seed` for each pack | `tests/runtime.integration.cjs` | Byte-identical resets; each pack's January 2025 history read back through Agent tools | [coverage.md](coverage.md) | Passed |
| Dataset coverage and real data, 2025-01-01 to 2026-12-31 | `examples/packs/dataset.json` 4.0.0, `contribution/dataset.json` 3.0.0 | N/A | `real-collect.cjs` → `real-extract.cjs` → `real-packs.cjs` → `real-reference.cjs` → `npm run build`; `npm run coverage`; `real-evidence.cjs` and the env-real-data skill | `dataset:` and `fixtures:` tests; `npm run check` fails on a stale report or a drifted seed | Raw files on the contributor's machine; each record's raw file and SHA-256 in [data/labels.json](data/labels.json) | [coverage.md](coverage.md) (12,905 records on 705 dates, every month), [data/real-data-report.md](data/real-data-report.md) (**PASS**), [data/record-kinds.md](data/record-kinds.md) | Passed |
| Photographs and map tiles | GUI standard §1 | N/A | 39 Wikimedia Commons photographs (`gui/assets/credits.json`, `/credits`); USGS National Map tiles (public domain), credited on the map | browser check: every picture loads | Public domain, CC0, CC BY, CC BY-SA | N/A | Passed |

## Rerun

```sh
# From the repository root (needs npm ci and Chromium; the reference captures and the data collection need network access)
REFERENCE_MHTML_DIR=<folder outside the repo> node apps/gustline/scripts/capture-references.cjs
node apps/gustline/scripts/capture-gui.cjs          # evidence/implementation/ (also asserts each write in App state)
node apps/gustline/tests/browser.test.cjs           # the browser check
cd apps/gustline && npm test && npm run check && npm run coverage && npm run integration
# real data: GUSTLINE_RAW=<raw folder> node scripts/real-collect.cjs && node scripts/real-extract.cjs && node scripts/real-reference.cjs && npm run build
#            node scripts/real-evidence.cjs, then the env-real-data skill (see data/real-data-report.md)
# layout: see layout/README.md
```
