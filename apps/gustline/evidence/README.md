# Gustline delivery evidence

Delivery evidence index for PR #126, following [`docs/submission-evidence.md`](../../../docs/submission-evidence.md) and [`docs/gui-standard.md`](../../../docs/gui-standard.md). Both were merged after the plan was approved (#248/#260 on 2026-11-25, #348 on 2026-12-02); they are recorded here as added delivery work for the approved scope.

## The product Gustline mirrors

**weather.gov**, the U.S. National Weather Service's public website (`www.weather.gov` and its `forecast.weather.gov` pages). Every Gustline page uses its navigation (a banner, then a grey bar with Home, Forecast, Past Weather, Alerts and further menus), its grey-headed panels and its page set, and every reference screenshot below is a weather.gov page.

**Against the approval baseline.** The approved proposal (`d6509db`) named two public interaction references, weather.gov and AirNow, and the last delivery also compared EnviroFlash and NOAA/USNO pages. On 2026-12-03 the reviewer ruled that an Environment mirrors one product. Gustline now mirrors weather.gov only. AirNow, EnviroFlash, NOAA GML and USNO are no longer references, and their captures were removed. The data model, the tools' behaviour and the workflows are unchanged. The other changes in this round, also recorded against the baseline:

- one read tool was added, `gustline.air.observations` (monitor readings over a window, each with its AQI), because the air-quality half had no retrievable history. The Agent now has 26 tools, 16 of them reads;
- read results gained names next to IDs: `station` in `observations.get`, `monitor` in `air.current` and `air.observations`, `air_area_name` in `air.forecast`, and each issuance's `products` in `forecast.history`;
- the data gained a daily air-monitor reading for every saved place from 2025-01-01, dew point, wind direction and visibility on the daily station observations, a forecast discussion for every issuance and day/night wording for every daily period. The packs now total 384–574 KB each; the proposal estimated under 400 KB.

### Gaps: workflows weather.gov has no screen for

| Workflow | What weather.gov offers | What Gustline does instead |
| :--- | :--- | :--- |
| W3 Air quality (current AQI, per-pollutant values, forecast, history) | Air Quality Alerts in its hazards, and `airquality.weather.gov`, a viewer of model guidance maps that sends readers to AirNow for AQI. Neither shows a monitor's AQI. | `/air/{place}` is built from weather.gov's own parts: the current-conditions panel (the monitor's name, the AQI as the big number, the category, a colour band, a row per pollutant), a forecast row like the extended forecast, an AQI categories panel, and a month table like the observation history. The forecast page also has an "Air Quality" panel in its right column. No AirNow page is used as a reference. |
| W6 Sun times | None. | A "Sun and Daylight" panel in the forecast page's right column, styled like "About this Forecast". |
| W1 Saved places with labels | Only a browser-local list of recent locations. Searching opens the point forecast. | The search works like weather.gov's (the home box opens the place). Saving, renaming and removing places are on `/places`, an account page in the layout of weather.gov's office pages: a menu box on the left and panels on the right. |
| W5 Alert rules and notifications | None. weather.gov does not notify anyone. | `/rules`, `/rules/new`, `/rules/{rule}`, `/notifications` and `/notifications/{id}`, in the same office-page layout. |
| Settings | None. | `/settings`, in the same layout. |

These pages have no reference screenshot and no layout score. That is N/A by `docs/gui-standard.md` §3, not a substitute page.

## Layout measurement

The [`gui-layout-compare`](../../../skills/env/skills/gui-layout-compare/SKILL.md) skill was run against live weather.gov pages. [`layout/README.md`](layout/README.md) gives the commands, versions and URLs, and [`layout/report/index.html`](layout/report/index.html) shows each pair side by side; open it from a checkout.

**Layout run: average 0.89 over 4 pairs, pass mark 0.50 → pass.** Each scored pair compares nine to twelve of the thirteen structures.

The weather.gov home page, forecast discussion, observation history and hazard text give the measure only three to six structures, or none. For those four the skill finds no content column, card grid or list on weather.gov's own page. They were measured in a separate, information-only run, [`layout/text-pages/`](layout/text-pages/), and are compared below by screenshot.

## Screenshot pairs

Every reference is a full-page weather.gov capture at 1280 × 900 (`reference/references.json` gives each URL and time), and every Gustline capture is a full page of the synthetic account `gustline-ana` (`fixtures/minimal.json`) at the virtual time 9:30 am PDT on Oct 9, 2026 (`implementation/implementation.json` gives each action, the expected and observed result, and the reference). The Layout column gives the pair's score from the layout run.

### W1 Find and save a place

| Step | weather.gov | Gustline | Layout | Action → expected / observed |
| :--- | :--- | :--- | :--- | :--- |
| 1 Start | [r-w1-1](reference/r-w1-1-home.jpg): the home page, with its place search, "Customize Your Weather.gov" box and hazards map | [i-w1-1](implementation/i-w1-1-home.jpg): the same layout. The place search is on the left, the hazard headline at the top, the "Your Gustline Places" box below the search, then the quick links and a hazards map with its legend. | information only: 0.55, 3 structures on weather.gov's page | Open Gustline |
| 2 Search | [r-w1-2](reference/r-w1-2-search-suggestions.jpg): suggestions while typing | [i-w1-2](implementation/i-w1-2-search.jpg): the matches for "basin" | N/A: a typing state | Type and press Go → two matches |
| 3 Save | N/A (gap) | [i-w1-3](implementation/i-w1-3-saved.jpg): saved with the label "Dune Flats hikes" | N/A | Save place → `sp-3` in App state |
| 4 Outcome | [r-w1-3](reference/r-w1-3-point-forecast.jpg): the point forecast | [i-w1-4](implementation/i-w1-4-place-forecast.jpg): the saved place's point forecast | 0.92 (`place`) | Open it → forecast with two sources |
| 5–7 Errors | N/A (gap) | [i-w1-5](implementation/i-w1-5-no-match.jpg) no match; [i-w1-6](implementation/i-w1-6-remove-confirm.jpg) confirmation; [i-w1-7](implementation/i-w1-7-remove-refused.jpg) removal refused because a rule uses the place | N/A | Nothing changes in App state |

### W2 Forecast, observations and issuances

| Page | weather.gov | Gustline | Layout | Differences |
| :--- | :--- | :--- | :--- | :--- |
| Point forecast | [r-w1-3](reference/r-w1-3-point-forecast.jpg), [r-w4-1](reference/r-w4-1-forecast-with-hazard.jpg) | [i-w2-1](implementation/i-w2-1-point-forecast.jpg): current conditions at "Cedar Basin Airport", the extended forecast with a photograph per period, the detailed forecast, the map, "About this Forecast" with the forecast source menu, and the air-quality and sun panels | 0.95 (`hazard`), 0.92 (`place`) | Gustline's issuances run 72 hours, so the extended forecast has six periods, not nine. The map places the known places by latitude and longitude, with no base map. |
| Hourly graph | [r-w2-2](reference/r-w2-2-hourly-graph.jpg) | [i-w2-2](implementation/i-w2-2-hourly-graph.jpg): the element form, the 48-hour period menu, Back/Forward 2 Days, and three charts (temperatures; wind and gusts; humidity, precipitation, sky cover and thunder) | 0.69 (`graph`) | Precipitation types are one "Precipitation amount" chart, off by default. |
| Tabular forecast | [r-w2-3](reference/r-w2-3-tabular.jpg) | [i-w2-3](implementation/i-w2-3-tabular.jpg) | 1.00 (`tabular`) | — |
| Forecast discussion | [r-w2-4](reference/r-w2-4-forecast-discussion.jpg) | [i-w2-4](implementation/i-w2-4-discussion.jpg) shows the current issuance's text (`forecast.get` → `products`). [i-w2-5](implementation/i-w2-5-discussion-previous.jpg) shows "Previous Version". | information only: 0.34, 3 structures | Every version back to 2025 is numbered. A link opens the other provider's discussion. |
| Observation history | [r-w2-5](reference/r-w2-5-observation-history.jpg) | [i-w2-6](implementation/i-w2-6-observation-history.jpg): a month of readings at "Cedar Basin Airport", back to January 2025 | information only: 1.00, 6 structures | One reading a day (history), so the page is by month, not by three days. |
| Second provider | — | [i-w2-7](implementation/i-w2-7-second-provider.jpg): "Forecast source: Regional Weather Office" | — | weather.gov has one forecaster per point, so it has no such menu. Gustline offers it in "About this Forecast". |
| Phone | [r-w2-1](reference/r-w2-1-point-forecast-phone.jpg) | [i-w2-8](implementation/i-w2-8-point-forecast-phone.jpg) | — | One column; no horizontal scroll |

### W3 Air quality (gap: no weather.gov page)

[i-w3-1](implementation/i-w3-1-air-quality.jpg) is the current air quality at "Cedar Basin - Library": AQI 100 Moderate, the colour band from 0 to 500 with its marker, a row each for PM2.5 and ozone (concentration, averaging, AQI, category), and PM10 marked "not reported". Below are the two forecast days with their category colours and narrative, the AQI categories, and October's readings. [i-w3-2](implementation/i-w3-2-air-history.jpg) is August 2025: a reading a day, wildfire smoke reaching "Unhealthy for Sensitive Groups", and the highest AQI of each day charted. Layout: N/A, see Gaps.

### W4 Official alerts

| Step | weather.gov | Gustline | Layout |
| :--- | :--- | :--- | :--- |
| Hazard on the forecast | [r-w4-1](reference/r-w4-1-forecast-with-hazard.jpg): the hazards box above a point forecast | [i-w2-1](implementation/i-w2-1-point-forecast.jpg): "Hazardous Weather Conditions: Smoke Advisory until …" above the forecast | 0.95 (`hazard`) |
| Watches and warnings | (the hazards box and the home map) | [i-w4-1](implementation/i-w4-1-alerts.jpg): each saved place with the hazards in effect or expected, and a link to its past alerts | — |
| Alert text | [r-w4-2](reference/r-w4-2-hazard-text.jpg) | [i-w4-2](implementation/i-w4-2-alert-text.jpg): WHAT / WHERE / WHEN / SEVERITY / actions, the versions, the area | information only: unscored (weather.gov's hazard text has no measured structure) |
| New version | — | [i-w4-3](implementation/i-w4-3-alert-version-2.jpg): Infra publishes version 2 (extended). After a reload the page shows version 2, and version 1 stays readable. | — |
| Past alerts | — | [i-w4-4](implementation/i-w4-4-past-alerts.jpg): every past or cancelled alert since 2025, each opening its text | — |

### W5 Rules and notifications (gap: no weather.gov page)

[i-w5-1](implementation/i-w5-1-rules.jpg) rules in words → [i-w5-2](implementation/i-w5-2-new-rule.jpg) new-rule form with no stray `null` → [i-w5-3](implementation/i-w5-3-rule-created.jpg) "Rule rule-3 created." → [i-w5-4](implementation/i-w5-4-stale.jpg) a stale form refused, threshold unchanged → [i-w5-5](implementation/i-w5-5-pause-confirm.jpg) and [i-w5-6](implementation/i-w5-6-paused.jpg) pause → [i-w5-7](implementation/i-w5-7-notifications.jpg) the scenario notice "AQI 132 at Kids' school" → [i-w5-8](implementation/i-w5-8-marked-read.jpg) marked as read. Each write is checked in App state by `scripts/capture-gui.cjs`. A threshold outside the tool schema is stopped in the form, and one outside the measure's range is refused in words (browser check). Layout: N/A, see Gaps.

### W6 Daylight (gap: no weather.gov page) and settings

[i-w6-1](implementation/i-w6-1-daylight.jpg) is the "Sun and Daylight" panel for Oct 9, 2026: sunrise 7:10 am and sunset 6:38 pm PDT, from NOAA's solar equations. It has no weather.gov reference, so it is paired with none. The previous `implementation.json` paired it with a USNO file that was never captured, and that pairing is gone. [i-s-1](implementation/i-s-1-settings.jpg) is Settings. Layout: N/A, see Gaps.

## Delivery evidence index

| Workflow / requirement | Scope and pinned versions | Reference screenshots | Implemented sequence / actions | Business and MCP tests | Dependency result / files / receipts | Date report / source mapping | Verdict and remaining gap |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| W1 places and settings | Required; Gustline 1.0.0 | W1 above (weather.gov) | i-w1-1 … i-w1-7, i-s-1; browser check: save with a lost reply retried once, rename, make default, refused removal | `W1 …` (`npm test`); repeated `request_id` (runtime integration) | N/A | N/A | Passed. [Layout 0.92](layout/report/index.html). Saving places is a gap (no weather.gov page) |
| W2 forecasts, observations, issuances | Required | W2 above (weather.gov) | i-w2-1 … i-w2-8 | `W2 …`; `stale_version` after an event (runtime integration) | N/A | N/A | Passed. [Layout: hazard 0.95, graph 0.69, tabular 1.00](layout/report/index.html) |
| W3 air quality | Required | N/A: gap, see "Gaps" | i-w3-1, i-w3-2 | `W3 …` incl. 35.4→100, 35.5→101, not-NowCast labels; daily readings from 2025 with their AQI | N/A | `air_observations` in [coverage.md](coverage.md) | Passed (hourly, not NowCast, as approved). No layout score |
| W4 official alerts | Required | W4 above (weather.gov) | i-w4-1 … i-w4-4 | `W4 …` | N/A | N/A | Passed. [Layout 0.95](layout/report/index.html). Locator instead of a zone map |
| W5 rules and notifications | Required | N/A: gap | i-w5-1 … i-w5-8; browser check: create, edit, stale, out-of-range, pause, resume, delete, mark read | `W5 …`; `env.advance_time` releases a quiet-hour hold (runtime integration) | See the Mail row | N/A | Passed. No layout score |
| W6 daylight | Required | N/A: gap | i-w6-1 | `W2 daylight…` | N/A | N/A | Passed. No layout score |
| Web pages through the shared Host | Added on 2026-11-24; GUI standard (#348) on 2026-12-02 | weather.gov, above | `tests/browser.test.cjs`: 197 checks over 19 declared pages and 64 in-App links (direct visit, reload, back/forward, every link, every write in App state, 1280 and 390 px, no console errors) | — | Every write checked through a separate Infra connection | N/A | Passed. [average 0.89 over 4 pairs, pass mark 0.50 → pass](layout/report/index.html) |
| MCP contract and permissions | Required; runtime 1.6.0, Core API 1.2.0 | N/A | 26 Agent tools, `env.*` Infra only | `npm run app:verify -- --app apps/gustline`: 60 checks, `business` and `event-example` stages | N/A | N/A | Passed |
| Mail delivery (`channel.email`) | Delivered optional connection; Mail 1.3.0, Messaging, `urn:pale:email-message:2` | N/A | `src/publisher.cjs` publishes `pending_delivery` notices; Infra records `notification.delivery_recorded` | `examples/mail-integration/run.cjs` (`npm run integration`) | 4 cases: committed receipt and the inbox message read back with `mail.get`; republish → `duplicate: true`, inbox unchanged; ungranted recipient → `recipient_not_authorized`, `delivery_failed`, inbox empty; quiet-hour hold published once with its original ID after `env.advance_time` | N/A | Passed. Receiver delivery is shown; recipient confirmation is out of scope |
| Resets, time and pack loading | Required | N/A | `env.reset` twice; `env.advance_time`; `env.load_seed` for each pack | `tests/runtime.integration.cjs` | Byte-identical resets; each pack's January 2025 observations, notifications and multi-version alerts read back through Agent tools | [coverage.md](coverage.md) | Passed |
| Dataset coverage 2025-01-01 to 2026-12-31 | Required (policy §3); `examples/packs/dataset.json`, `gustline-scenario-packs` 1.1.0, all synthetic | N/A | `npm run build`, `npm run coverage` | `dataset:` and `fixtures:` business tests; `npm run check` fails on a stale report | Seed files with sha256 in [coverage.md](coverage.md) | [coverage.md](coverage.md), [coverage.json](coverage.json) | Passed: every month has records; 3,830 records on 704 dates. Daily station and air-monitor readings carry every date. No real-data anchor: every record is synthetic |
| Photographs | GUI standard §1 | N/A | 13 Wikimedia Commons photographs in `gui/assets/sky/`, credited in `gui/assets/credits.json` and on `/credits` | browser check: every page's pictures load | Licences: public domain, CC0, CC BY 2.0/4.0, CC BY-SA 2.0/3.0/4.0 | N/A | Passed |
| Human review of realism and wording | Required by `dataset.json` review | N/A | A second person reads the representative content in [coverage.md](coverage.md) and the notices from `npm run example` | N/A | N/A | N/A | **Pending:** the result will be recorded in both `dataset.json` files |

## Rerun

```sh
# From the repository root (needs npm ci and Chromium; the captures and the layout run need network access)
node apps/gustline/scripts/capture-references.cjs   # evidence/reference/ (weather.gov, full pages)
node apps/gustline/scripts/capture-gui.cjs          # evidence/implementation/ (also asserts each write in App state)
node apps/gustline/tests/browser.test.cjs           # the browser check
cd apps/gustline && npm test && npm run check && npm run coverage && npm run integration
# layout: see layout/README.md
```
