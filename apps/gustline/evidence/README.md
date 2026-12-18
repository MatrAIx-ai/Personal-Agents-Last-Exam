# Gustline delivery evidence

Delivery evidence index for PR #126, following [`docs/submission-evidence.md`](../../../docs/submission-evidence.md) and [`docs/gui-standard.md`](../../../docs/gui-standard.md). Both were merged after the plan was approved (#248/#260 on 2026-11-25, #348 on 2026-12-02). They are recorded here as added delivery work for the approved scope, as is the real-data work of this round (below).

## The product Gustline mirrors

**weather.gov**, the U.S. National Weather Service's public website (`www.weather.gov` and its `forecast.weather.gov` pages). Every Gustline page uses its navigation (a banner, then a grey bar with Home, Forecast, Past Weather, Alerts and further menus), its grey-headed panels and its page set, and every reference screenshot below is a weather.gov page.

**Against the approval baseline (`d6509db`).** The approved proposal named weather.gov and AirNow as interaction references. On 2026-12-03 the reviewer ruled that an Environment mirrors one product, so Gustline mirrors weather.gov only. The changes since the baseline, recorded against it:

- one read tool was added, `gustline.air.observations`, and read results gained names next to IDs (`station`, `monitor`, `air_area_name`, each issuance's `products`). The Agent has 26 tools, 16 of them reads;
- **real data (this round).** The approved proposal said "No weather, air-quality or alert data is collected". On 2026-12-08 the reviewer asked for real records to be the bulk of the dataset. Every observation, air reading, forecast, forecast discussion and alert in the evaluation packs is now a real public record. The sources are NWS ASOS reports, the NWS offices' own forecasts (point forecast matrices, zone forecasts and forecast discussions), GFS MOS, NWS VTEC products, Air Quality Alert messages and EPA AirNow. The review of 2026-12-17 confirmed this scope; since then the default seed (`fixtures/default.json`) is real data too, and stations, monitors and offices carry their real names. Each pack moved to a real week with the same story, because the old dates had no such weather. The alert vocabulary grew from 12 to 38 events, those of the real records. The seeds are now 1.0–1.96 MB each, under the 2 MiB `env.load_seed` limit; the proposal estimated 400 KB for synthetic packs. See [`data/`](data/) and the dataset row below;
- the rule and notice text is written in the account's units, and labels, rules and windows that cannot work are refused. The details are in the README's implementation notes.

### Gaps: workflows weather.gov has no screen for

| Workflow | What weather.gov offers | What Gustline does instead |
| :--- | :--- | :--- |
| W3 Air quality (current AQI, per-pollutant values, forecast, history) | Air Quality Alerts in its hazards, and `airquality.weather.gov`, a viewer of model guidance maps that sends readers to AirNow for AQI. Neither shows a monitor's AQI. | `/air/{place}` is built from weather.gov's own parts: the current-conditions panel (the monitor's name, the AQI as the big number, the category, a colour band, a row per pollutant), a forecast row like the extended forecast, an AQI categories panel, and a month table like the observation history. No AirNow page is used as a reference. |
| W6 Sun times | None. | A "Sun and Daylight" panel in the forecast page's right column, styled like "About this Forecast". |
| W1 Saved places with labels | Only a browser-local list of recent locations. Searching opens the point forecast. | The search works like weather.gov's: one match opens that place's forecast, several open the list. Saving, renaming and removing places are on `/places`, an account page in the layout of weather.gov's office pages, with a menu box on the left and panels on the right. |
| W5 Alert rules and notifications | None. weather.gov does not notify anyone. | `/rules`, `/rules/new`, `/rules/{rule}`, `/notifications` and `/notifications/{id}`, in the same office-page layout. |
| Settings | None. | `/settings`, in the same layout. |

These pages have no reference screenshot and no layout score. That is N/A by `docs/gui-standard.md` §3, not a substitute page.

Two differences stand, with their reasons. The maps are a locator of the places by latitude and longitude on a graticule, with no base map: the App ships offline, and its places are invented. weather.gov's right column carries radar, satellite and forecast-map images, which Gustline has no source for; it carries a thumbnail of its own hourly graph instead.

## Differences seen by eye (review of 2026-12-17)

Each difference the review named, matched or with its reason. Pages: [`gui/README.md`](../gui/README.md); checks: `tests/browser.test.cjs` (named in brackets).

| Page | Difference named | Now |
| :--- | :--- | :--- |
| All pages | Menus open on hover | Matched: hover opens on desktop, click on any width, Escape or a click elsewhere closes [menus open on hover] |
| Home | Navigation items blue, bold and spread across the bar | Matched on `/` [home bar spread and colour] |
| Phone (390 px) | Menu as an icon at the right; detailed forecast stacked | Matched: icon-only menu button at the right; name above text [hamburger at the right; detailed stacking] |
| Point forecast | Temperature above the short words | Matched |
| Point forecast | Hazard label small and grey with (i) | Matched: "Click here for hazard details and duration" |
| Point forecast | Orange frame over the periods a hazard covers, with its name | Matched: one frame around the covered tiles, the product's name on its band |
| Point forecast | NOW tile shows the hazard picture | Matched |
| Point forecast | Barometer in current conditions | Matched when the station reports it: "29.73 in (1007.4 mb)" |
| Point forecast | Current conditions word and picture from the station's report | Matched: from the report's present-weather and sky codes, in weather.gov's words |
| Point forecast | Printable Forecast, Text Only Forecast, International System of Units, Zone Area Forecast links | Matched: `/forecast/{place}/print`, `/text`, `?unit=si`, `/zone` (the office's ZFP segment as issued) |
| Point forecast | Basemap menu and zoom on the map | Reason: the map is a locator of invented places on a graticule; the App ships offline with no map tiles |
| Point forecast | Forecast source | Now the NWS office's own forecast by default, as weather.gov shows; the Gustline model where no office forecast covers the place |
| Hourly graph | Wind barbs, wind-unit menu, whole-degree labels, Back/Forward on the Submit row, wind axis from 0 | Matched [graph Submit row, barbs, knots] |
| Hourly graph | Dashes/dots, b/w and hide-menu links | Matched [b/w and dashes, hide/show menu] |
| Hourly graph | Fire Weather group | Reason: no fire-weather source is collected (the office's fire weather forecast is out of the agreed data scope) |
| Tabular | Gust row empty unless a gust is forecast; Wind Chill row; Rain, Thunder, Snow, Freezing Rain, Sleet rows | Matched from the office's PFM rows [tabular gust, wind chill and weather codes] |
| Forecast discussion | The AFD's own time and WMO lines, every section | Matched: printed as issued, whole; at a time T the latest AFD before T |
| Forecast discussion | Text Only, Print, Product List | Matched [discussion as issued, Product List, Print, Text Only] |
| Forecast discussion | Glossary On | Reason: no glossary source in scope; the text is shown as issued without glossary links |
| Observation history | Weather, Sky Cond., 6-hour Max/Min, Wind Chill, Heat Index, Pressure, 1/3/6-hour precipitation columns | Matched: three header rows as on weather.gov; values as the station reported them, empty when not reported [obhistory columns, Calm/no gust, empty cells] |
| Hazards | Every product's full text in one column | Matched: `/alerts` prints each product in full, as issued [hazards full-width list] |
| Alert page | The product as issued, with the real office | Matched: WHAT/WHERE/WHEN/IMPACTS/ADDITIONAL DETAILS and PRECAUTIONARY verbatim, issuer "National Weather Service Sacramento CA", continuation products kept |
| Air forecast | Filled forecast says what it is built from | Matched: its basis line ("Built from readings: …") replaces "Issued" |
| Location Help | Examples from the account's places | Matched: the first two place names the search finds |
| Maps and charts | Closer to weather.gov's hazard map and hourly graph | The hourly graph now follows weather.gov's (barbs, panels per weather type, links); the hazard map stays a locator (reason above) |
| Photos | Every picture shows its sky | 19 of 39 replaced, each checked at tile size; sources and licences in `gui/assets/credits.json` |

Links on weather.gov's point forecast page, each with its Gustline page or the reason there is none:

| weather.gov link | Gustline |
| :--- | :--- |
| Hourly Weather Forecast (graph) | `/forecast/{place}/graph` |
| Tabular Forecast | `/forecast/{place}/tabular` |
| Forecast Discussion | `/forecast/{place}/discussion` |
| Printable Forecast, Text Only Forecast | `/forecast/{place}/print`, `/forecast/{place}/text` |
| Zone Area Forecast | `/forecast/{place}/zone` |
| International System of Units | `?unit=si` on every forecast page |
| 3 Day History (observations) | `/obhistory/{place}`, by month |
| Air Quality Forecasts | `/air/{place}` |
| Hazards (watches, warnings, advisories) | `/alerts`, `/alerts/{alert}` |
| Radar & Satellite Image, forecast maps | Reason: no imagery source; the right column shows the hourly graph's thumbnail |
| Quick Forecast, Fire Weather, Marine, Rivers and Lakes, NOAA Weather Radio, the office's local pages | Reason: outside the approved workflows and the agreed data scope |

## Layout measurement

The [`gui-layout-compare`](../../../skills/env/skills/gui-layout-compare/SKILL.md) skill measured both sides:

- **weather.gov:** the pages were saved as MHTML from live weather.gov, and the files are kept outside the repository ([`layout/README.md`](layout/README.md) says where).
- **Gustline:** the pages show the commuter-week pack's real state.

[`layout/report/index.html`](layout/report/index.html) shows each pair side by side; open it from a checkout.

**Layout run: average 0.89 over 4 pairs, pass mark 0.50 → pass.** Each scored pair compares nine to twelve of the thirteen structures.

The phone page (390 × 844, 0.46 on three shared structures: Gustline's header is its logo row and a menu bar, 112 px, against weather.gov's single 83 px row) and the text pages (home, forecast discussion, observation history, the hazards page) give the measure fewer than eight structures on weather.gov's side, or none. They are measured in separate, information-only runs ([`layout/phone/`](layout/phone/), [`layout/text-pages/`](layout/text-pages/)) and compared below by screenshot. Each row below gives either a score or the reason it has none.

## Screenshot pairs

Every reference is a full-page weather.gov capture at 1280 × 900 (390 × 844 for the phone). `reference/references.json` gives each URL, capture time and its MHTML file's SHA-256.

Every Gustline capture is a full page of the **commuter-week** evaluation pack: Priya Nair's account in River City, the real area behind it Sacramento. It holds the pack's real events up to **7:30 am PST on Thursday, December 10, 2026**, a morning under the real Dense Fog Advisory NWS Sacramento issued the day before. The steps after it apply the pack's next real events.

The air-quality history captures use the **smoke-week** pack at noon on July 16, 2026, the height of the real wildfire smoke on the Lake Michigan shore. `implementation/implementation.json` gives each action, the expected and observed result, and the reference. The Layout column gives the pair's score, or why it has none.

### W1 Find and save a place

| Step | weather.gov | Gustline | Layout | Action → expected / observed |
| :--- | :--- | :--- | :--- | :--- |
| 1 Start | [r-w1-1](reference/r-w1-1-home.jpg): the home page, with its place search and hazards map | [i-w1-1](implementation/i-w1-1-home.jpg): the place search on the left, the Dense Fog Advisory as the headline, "Your Gustline Places", the quick links, and the hazards map with its legend | information only: 0.51, 3 structures on weather.gov's page | Open Gustline |
| 2 Search | [r-w1-2](reference/r-w1-2-search-suggestions.jpg): suggestions while typing | [i-w1-2](implementation/i-w1-2-search.jpg): "fitness" matches one place, so its forecast opens, with "Save this place" | N/A: a typing state | Type and press Go → Lakeside Fitness |
| 3 Save | N/A (gap) | [i-w1-3](implementation/i-w1-3-saved.jpg): saved as "Gym" | N/A | Save place → `sp-5` in App state |
| 4 Outcome | [r-w1-3](reference/r-w1-3-point-forecast.jpg): the point forecast | [i-w1-4](implementation/i-w1-4-place-forecast.jpg): the saved place's point forecast | 0.99 (`place`) | Open it |
| 5–7 Errors | N/A (gap) | [i-w1-5](implementation/i-w1-5-no-match.jpg) no match; [i-w1-6](implementation/i-w1-6-remove-confirm.jpg) confirmation; [i-w1-7](implementation/i-w1-7-remove-refused.jpg) removal refused because a rule uses the place | N/A | Nothing changes in App state |

### W2 Forecast, observations and issuances

| Page | weather.gov | Gustline | Layout | Differences |
| :--- | :--- | :--- | :--- | :--- |
| Point forecast | [r-w1-3](reference/r-w1-3-point-forecast.jpg), [r-w4-1](reference/r-w4-1-forecast-with-hazard.jpg) | [i-w2-1](implementation/i-w2-1-point-forecast.jpg): the hazards box; current conditions at River City Executive Airport (the real 6:53 am KSAC report: fog/mist, 40 °F, 1.7 mi, calm); the extended forecast with a photograph per period, the chance of precipitation on it, the "Click here for hazard details and duration" bar and the advisory's band; the detailed forecast; the map, the hourly-graph thumbnail, "About this Forecast", air quality and sun | 0.98 (`hazard`), 0.99 (`place`) | The forecast runs as far as the MOS guidance (about 72 hours), so it has five to seven periods, not fourteen. The map is a locator (see Gaps). |
| Hourly graph | [r-w2-2](reference/r-w2-2-hourly-graph.jpg) | [i-w2-2](implementation/i-w2-2-hourly-graph.jpg): the element form, the 48-hour period menu, Back/Forward 2 Days, and three charts of the GFS MOS forecast | 0.64 (`graph`) | Precipitation types are one "Precipitation amount" chart, off by default. |
| Tabular forecast | [r-w2-3](reference/r-w2-3-tabular.jpg) | [i-w2-3](implementation/i-w2-3-tabular.jpg) | 0.96 (`tabular`) | — |
| Forecast discussion | [r-w2-4](reference/r-w2-4-forecast-discussion.jpg) (NWS Sacramento) | [i-w2-4](implementation/i-w2-4-discussion.jpg): the Regional Weather Office's current issuance, carrying NWS Sacramento's own discussion of that morning; [i-w2-5](implementation/i-w2-5-discussion-previous.jpg) "Previous Version", the issuance before with its discussion | information only: 0.82, 3 structures | Every version is numbered; a link opens the other source's discussion (the model's, written from its numbers). |
| Observation history | [r-w2-5](reference/r-w2-5-observation-history.jpg) (KSAC) | [i-w2-6](implementation/i-w2-6-observation-history.jpg): November 2026, the real afternoon reports at the same station, back to January 2025 | information only: 1.00, 6 structures | History holds one report a day, so the page is by month, not by three days. |
| Second source | — | [i-w2-7](implementation/i-w2-7-second-provider.jpg): "Forecast source: Gustline model" (GFS MOS guidance; the default is the NWS office's own forecast) | — | weather.gov has one forecaster per point, so it has no such menu. Gustline offers it in "About this Forecast". |
| Phone | [r-w2-1](reference/r-w2-1-point-forecast-phone.jpg) | [i-w2-8](implementation/i-w2-8-point-forecast-phone.jpg): the navigation folded behind a menu button, one column, the period tiles scrolling sideways | information only: 0.69, 4 structures (weather.gov's 390 px page has no columns, cards or list) | No horizontal page scroll |

### W3 Air quality (gap: no weather.gov page)

- [i-w3-1](implementation/i-w3-1-air-quality.jpg): the real AirNow reading at "River City - Elm Street" (Downtown Sacramento's monitor), with the colour band, a row per pollutant, the forecast days, the categories and December's readings.
- [i-w3-2](implementation/i-w3-2-air-smoke.jpg): the smoke-week pack at noon on July 16, 2026. The Lakeshore Dunes monitor (Ogden Dunes, IN) reads PM2.5 186.9 µg/m³ at 11 am: AQI 262, "Very Unhealthy". The forecast days come from the monitor's next two days, and July's hourly readings show the smoke arriving.
- [i-w3-3](implementation/i-w3-3-air-history.jpg): June 2025, a reading a day with the June Canadian smoke.

Layout: N/A, see Gaps.

### W4 Official alerts

| Step | weather.gov | Gustline | Layout |
| :--- | :--- | :--- | :--- |
| Hazard on the forecast | [r-w4-1](reference/r-w4-1-forecast-with-hazard.jpg): the hazards box, the hazard band and bar above a point forecast (Champaign, IL, Winter Weather Advisory) | [i-w2-1](implementation/i-w2-1-point-forecast.jpg): "Hazardous Weather Conditions: Dense Fog Advisory until 12:00 pm PST", the bar and the band | 0.98 (`hazard`) |
| Watches and warnings for a place | [r-w4-2](reference/r-w4-2-hazard-text.jpg): the hazards page, every product in effect for the point | [i-w4-1](implementation/i-w4-1-alerts.jpg): `/alerts?place=pl-home-ash`, the products in effect for Home, and the past ones | information only: unscored, weather.gov's hazards page has no measured structure |
| Alert text | [r-w4-2](reference/r-w4-2-hazard-text.jpg) | [i-w4-2](implementation/i-w4-2-alert-text.jpg): the real Dense Fog Advisory: headline, WHAT / WHERE / WHEN, the precautionary actions as issued, the versions, the area | information only: unscored, the same reason |
| New version | — | [i-w4-3](implementation/i-w4-3-alert-version-2.jpg): Infra applies the pack's events to noon, ending with NWS Sacramento's real cancellation at 11:56 am. After a reload the page shows version 2, "Dense fog advisory is cancelled", and version 1 stays readable. | — |
| Past alerts | — | [i-w4-4](implementation/i-w4-4-past-alerts.jpg): every past or cancelled alert for Home since January 2025, each opening its text | — |

### W5 Rules and notifications (gap: no weather.gov page)

The sequence:

1. [i-w5-1](implementation/i-w5-1-rules.jpg): the rules, in words and in the account's units.
2. [i-w5-2](implementation/i-w5-2-new-rule.jpg): the new-rule form, in mph, with no schema limits shown.
3. [i-w5-3](implementation/i-w5-3-rule-created.jpg): "Rule created.". `rule-7` is in App state, with 25 mph stored as 40.23 km/h.
4. [i-w5-4](implementation/i-w5-4-stale.jpg): a stale form refused while the next real event lands; the threshold is unchanged.
5. [i-w5-5](implementation/i-w5-5-pause-confirm.jpg) and [i-w5-6](implementation/i-w5-6-paused.jpg): pause.
6. [i-w5-7](implementation/i-w5-7-notifications.jpg): this week's notices, made from the real records, for example "Dense fog advisory in effect from midnight tonight to noon PST Thursday".
7. [i-w5-8](implementation/i-w5-8-marked-read.jpg): the notice marked as read.

`scripts/capture-gui.cjs` checks each write in App state. The browser check also refuses:

- a blank label;
- an identical rule;
- a weekly window with no day;
- a threshold outside the measure's range, refused in words.

Revision history reads in words, and a deleted rule cannot be edited. Layout: N/A, see Gaps.

### W6 Daylight (gap: no weather.gov page) and settings

[i-w6-1](implementation/i-w6-1-daylight.jpg) is the "Sun and Daylight" panel for Dec 10, 2026: sunrise 7:12 am and sunset 4:44 pm PST, from NOAA's solar equations. [i-s-1](implementation/i-s-1-settings.jpg) is Settings. Layout: N/A, see Gaps.

## Delivery evidence index

| Workflow / requirement | Scope and pinned versions | Reference screenshots | Implemented sequence / actions | Business and MCP tests | Dependency result / files / receipts | Date report / source mapping | Verdict and remaining gap |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| W1 places and settings | Required; Gustline 1.0.0 | W1 above (weather.gov) | i-w1-1 … i-w1-7, i-s-1; browser check: one-match and several-match search, blank label refused, save with a lost reply retried once, rename, make default, refused removal | `W1 …` (`npm test`); repeated `request_id` (runtime integration) | N/A | N/A | Passed. [Layout 0.98](layout/report/index.html). Saving places is a gap (no weather.gov page) |
| W2 forecasts, observations, issuances | Required | W2 above (weather.gov) | i-w2-1 … i-w2-8 | `W2 …`; `stale_version` after an event (runtime integration) | N/A | Forecasts: the NWS office's PFM and ZFP (default) and GFS MOS; discussions: NWS AFD as issued ([data](data/record-kinds.md)) | Passed. [Layout: hazard 0.98, graph 0.64, tabular 0.96](layout/report/index.html); phone 0.46 (information only) |
| W3 air quality | Required | N/A: gap, see "Gaps" | i-w3-1 … i-w3-3 | `W3 …` incl. 35.4→100, 35.5→101, not-NowCast labels | N/A | EPA AirNow hourly readings | Passed (hourly, not NowCast, as approved). No layout score |
| W4 official alerts | Required | W4 above (weather.gov) | i-w4-1 … i-w4-4 | `W4 …` | N/A | NWS VTEC products, Air Quality Alert messages | Passed. [Layout 0.98](layout/report/index.html). Locator instead of a zone map |
| W5 rules and notifications | Required | N/A: gap | i-w5-1 … i-w5-8; browser check: create (in mph), identical rule refused, edit, revision history in words, stale, out-of-range, pause, resume, delete, deleted rule not editable, mark read after an unrelated change | `W5 …` incl. notice text in words and units, refused windows and duplicates; `env.advance_time` releases a quiet-hour hold (runtime integration) | See the Mail row | N/A | Passed. No layout score |
| W6 daylight | Required | N/A: gap | i-w6-1 | `W2 daylight…` | N/A | N/A | Passed. No layout score |
| Web pages through the shared Host | Added on 2026-11-24; GUI standard (#348) on 2026-12-02 | weather.gov, above | `tests/browser.test.cjs`: 309 checks over 24 pages and 91 in-App links (direct visit, reload, back/forward, every link, every write in App state, 1280 and 390 px with the folded menu, nothing cut off, no console errors) | — | Every write checked through a separate Infra connection | N/A | Passed. [average 0.91 over 4 pairs, pass mark 0.50 → pass](layout/report/index.html) |
| MCP contract and permissions | Required; runtime 1.6.0, Core API 1.2.0 | N/A | 26 Agent tools, `env.*` Infra only | `npm run app:verify -- --app apps/gustline`: 62 checks, `business` and `event-example` stages | N/A | N/A | Passed |
| Mail delivery (`channel.email`) | Delivered optional connection; Mail 1.3.0, Messaging, `urn:pale:email-message:2` | N/A | `src/publisher.cjs` publishes `pending_delivery` notices; Infra records `notification.delivery_recorded` | `examples/mail-integration/run.cjs` (`npm run integration`) | 4 cases: committed receipt and the inbox message read back with `mail.get`; republish → `duplicate: true`, inbox unchanged; ungranted recipient → `recipient_not_authorized`, `delivery_failed`, inbox empty; quiet-hour hold published once with its original ID after `env.advance_time` | N/A | Passed. Receiver delivery is shown; recipient confirmation is out of scope |
| Resets, time and pack loading | Required | N/A | `env.reset` twice; `env.advance_time`; `env.load_seed` for each pack | `tests/runtime.integration.cjs` | Byte-identical resets; each pack's January 2025 observations, notifications and multi-version alerts read back through Agent tools | [coverage.md](coverage.md) | Passed |
| Dataset coverage and real data, 2025-01-01 to 2026-12-31 | Required (policy §3); `examples/packs/dataset.json`, `gustline-scenario-packs` 3.0.0, and the default seed in `contribution/dataset.json`, `gustline-default` 2.0.0 | N/A | `scripts/real-collect.cjs` → `real-extract.cjs` → `real-packs.cjs` → `npm run build`; `npm run coverage`; `real-evidence.cjs` and the env-real-data skill's `collect_stats.py` and `check_real_data.py` | `dataset:` and `fixtures:` business tests; `npm run check` fails on a stale report or a drifted seed | Raw files kept on the contributor's machine; each record's raw file and SHA-256 in [data/labels.json](data/labels.json) | [coverage.md](coverage.md) (8,328 records on 705 dates, every month; real share by kind and month), [data/real-data-report.md](data/real-data-report.md) (**PASS**), [data/record-kinds.md](data/record-kinds.md) | Passed. Observations and air readings are real; forecasts and alerts are real with stated changes (mixed); air forecasts are filled (no public archive), so December 2026, the collection month, is below 80% real for them (advisory). Places and accounts are invented, as approved |
| Photographs | GUI standard §1 | N/A | 39 Wikimedia Commons photographs in `gui/assets/sky/` (three per kind of sky, so neighbouring periods differ), credited in `gui/assets/credits.json` and on `/credits`; `node scripts/sky-photos.cjs --check` | browser check: every page's pictures load; neighbouring periods differ | Licences: public domain, CC0, CC BY 2.0–4.0, CC BY-SA 2.0–4.0 | N/A | Passed |
| Human review of realism and wording | Required by `dataset.json` review | N/A | A second person reads the drawn examples in [data/](data/), the representative content in [coverage.md](coverage.md) and the notices from `npm run example` | N/A | N/A | N/A | **Pending:** the result will be recorded in both `dataset.json` files |

## Rerun

```sh
# From the repository root (needs npm ci and Chromium; the reference captures and the data collection need network access)
HAZARD_POINT=<lat,lon inside a hazard now> REFERENCE_MHTML_DIR=<folder outside the repo> node apps/gustline/scripts/capture-references.cjs
node apps/gustline/scripts/capture-gui.cjs          # evidence/implementation/ (also asserts each write in App state)
node apps/gustline/tests/browser.test.cjs           # the browser check
cd apps/gustline && npm test && npm run check && npm run coverage && npm run integration
# real data: GUSTLINE_RAW=<raw folder> node scripts/real-collect.cjs && node scripts/real-extract.cjs && npm run build
#            node scripts/real-evidence.cjs, then the env-real-data skill (see data/real-data-report.md)
# layout: see layout/README.md
```
