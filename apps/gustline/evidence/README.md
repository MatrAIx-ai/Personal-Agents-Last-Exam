# Gustline delivery evidence

Delivery evidence index for PR #126, following [`docs/submission-evidence.md`](../../../docs/submission-evidence.md). That policy was merged on 2026-11-25 in #248/#260, after the plan was approved, and is recorded here as added delivery work for the approved scope.

- **Scope:** the approved proposal at `d6509db`, plus the web pages the reviewer added on 2026-11-24 (Environments now need a GUI). The App is Gustline 1.0.0 on runtime 1.6.0 (Core API 1.2.0). Mail 1.3.0 and Messaging are used only for the integration example.
- **Reference products:** weather.gov (NWS point forecasts, the hourly graph, forecast products, observation history and alerts); AirNow (current AQI and forecast); EnviroFlash (EPA's air-quality notification sign-up). All are public U.S. government pages, captured without sign-in. Live pages change hourly, so a rerun shows different weather.
- **Implementation:** Gustline's own pages served by the public Web Host (`runtime/web/server.cjs`). Chromium 141.0.7390.37 (Playwright), Node 22.23.2. App commit `18726da`. Synthetic account `gustline-ana` (`fixtures/minimal.json`) at virtual time 2026-10-09 09:30 PDT. Viewports are 1280×900 and 390×844.
- **Metadata:** [`reference/references.json`](reference/references.json) records each reference image's URL, capture time, viewport, workflow and what it shows. [`implementation/implementation.json`](implementation/implementation.json) records each implementation image's action, expected and observed result, viewport and measured horizontal overflow (0 px for every image).
- **Comparison target:** the same information in the same places, read the way a user of the original reads it. Branding and pixels are not copied. Intentional differences are listed under each workflow.

```sh
# From the repository root (needs npm ci and Chromium)
node apps/gustline/scripts/capture-references.cjs   # evidence/reference/
node apps/gustline/scripts/capture-gui.cjs          # evidence/implementation/ (also asserts each write in App state)
node apps/gustline/tests/browser.test.cjs           # 28 browser checks
cd apps/gustline && npm test && npm run check && npm run coverage && npm run integration
```

## W1 Find and save a place

| Step | Reference (weather.gov) | Gustline | Action → expected / observed |
| :--- | :--- | :--- | :--- |
| 1 Start | [r-w1-1](reference/r-w1-1-weathergov-home.jpg): home page with the "City, St or ZIP" box | [i-w1-1](implementation/i-w1-1-all-places.jpg): Find places, every known place with zone, time zone and available data | Open search → list shown |
| 2 Search | [r-w1-2](reference/r-w1-2-search-suggestions.jpg): suggestions while typing "Davis, CA" | [i-w1-2](implementation/i-w1-2-search-result.jpg): "dune" → Dune Flats Park | Type and press Enter → one match |
| 3 Save | none: weather.gov has no saved places, only a browser-local "recent locations" list | [i-w1-3](implementation/i-w1-3-save-dialog.jpg): label dialog | Save place → dialog with a label |
| 4 Outcome | [r-w1-3](reference/r-w1-3-search-result.jpg): the place's forecast page | [i-w1-4](implementation/i-w1-4-saved-place.jpg): the new sidebar entry and its forecast page, which offers the Regional Weather Office as another provider | Save → `sp-3` in App state |
| 5 Empty | none | [i-w1-5](implementation/i-w1-5-no-match.jpg): "zzz" gives an empty list, no error | Search → nothing found |
| 6 Refused | none | [i-w1-6](implementation/i-w1-6-remove-refused.jpg): removing "Kids' school" is refused with `saved_place_in_use` | Remove → refused; App state unchanged |

**Differences:** saved places with personal labels belong to Gustline's account model. weather.gov's closest feature is its recent-locations list.

## W2 Forecast, observations and issuances

| Step | Reference (weather.gov) | Gustline |
| :--- | :--- | :--- |
| Place page | [r-w2-1](reference/r-w2-1-point-forecast.jpg): hazards banner, current conditions with station and time, 7-day forecast, "Last update" | [i-w2-1](implementation/i-w2-1-place-page.jpg): alerts first, then Now (station, time), air quality, daylight, the hourly graph, next hours, next days and issuances, all as of the virtual time |
| Hourly graph | [r-w2-3](reference/r-w2-3-hourly-graph.jpg): temperature, dew point and wind chill curves; wind and gusts; precipitation chance | [i-w2-2](implementation/i-w2-2-hourly-graph.jpg): temperature and dew point curves; precipitation chance bars with wind and gust lines, by hour |
| Hour table | [r-w2-4](reference/r-w2-4-hourly-table.jpg): tabular hourly forecast | Next hours strip on [i-w2-1](implementation/i-w2-1-place-page.jpg) |
| Issuances | [r-w2-5](reference/r-w2-5-issuance-versions.jpg): the forecast discussion with its issue time and links to earlier versions | [i-w2-3](implementation/i-w2-3-issuances.jpg): the current issuance, then superseded ones back to 2025 |
| Observations | [r-w2-6](reference/r-w2-6-observation-history.jpg): three-day observation history at KSAC | Now card on [i-w2-1](implementation/i-w2-1-place-page.jpg); the full history is available through `gustline.observations.get` (daily from 2025-01-01) |
| Phone | [r-w2-2](reference/r-w2-2-point-forecast-phone.jpg) | [i-w2-4](implementation/i-w2-4-place-page-phone.jpg): one column, no horizontal scroll |

**Differences:** the graph omits wind chill and sky cover, because Gustline's feels-like value is shown in the tables instead. There is no observation-history table on the page; the agent reads observation history through `gustline.observations.get`. Weather icons are not drawn.

## W3 Air quality

| Step | Reference (AirNow) | Gustline |
| :--- | :--- | :--- |
| Now and forecast | [r-w3-1](reference/r-w3-1-airnow-current.jpg): current AQI with category, pollutant, monitor and time; daily forecast categories | [i-w3-1](implementation/i-w3-1-air-quality.jpg): AQI 100 "moderate" with PM2.5, monitor, EPA table and averaging basis; forecast days as category chips with the narrative |
| Categories | [r-w3-3](reference/r-w3-3-aqi-categories.jpg): the six categories and colours | Chip colours follow the same six categories; "Unhealthy for Sensitive Groups" now wraps inside its card |
| Phone | [r-w3-2](reference/r-w3-2-airnow-current-phone.jpg) | [i-w2-4](implementation/i-w2-4-place-page-phone.jpg) |

**Differences:** Gustline computes PM AQI from hourly concentrations, not NowCast, and says so on the card (settled at plan approval). Air forecasts carry a category, not a numeric AQI, as in the approved data model. There is no gauge or monitor map.

## W4 Official alerts

| Step | Reference (weather.gov) | Gustline |
| :--- | :--- | :--- |
| Where it applies | [r-w4-1](reference/r-w4-1-national-hazards-map.jpg): the national hazards map; [r-w4-2](reference/r-w4-2-forecast-with-hazard.jpg): a point forecast inside an active alert, with the banner and the area on the page map | [i-w4-1](implementation/i-w4-1-alert-on-place.jpg): the alert at the top of the place page with status, severity, window, issuer, instruction and a locator shading the places the alert covers |
| Alert text and versions | [r-w4-3](reference/r-w4-3-hazard-text.jpg): the full alert text | [i-w4-2](implementation/i-w4-2-alert-versions.jpg): Infra publishes version 2 (extended), Refresh, then "Version history (2)" lists both versions |
| By area | [r-w4-4](reference/r-w4-4-alerts-by-area.jpg): active alerts by state and zone | "N past or cancelled alerts for this place" on the alert card; `gustline.alerts.list` filters by status |

**Differences:** Gustline's synthetic zones have no outlines, so the locator places the account's known places by latitude and longitude and shades the covered ones. It is labelled "no base map". The reference alert is whatever was active on the capture date (a Special Weather Statement in Kentucky).

## W5 Rules and notifications

| Step | Reference (EnviroFlash) | Gustline | Action → expected / observed |
| :--- | :--- | :--- | :--- |
| 1 Start | [r-w5-1](reference/r-w5-1-enviroflash-home.jpg): sign up for air-quality notifications | [i-w5-1](implementation/i-w5-1-rules.jpg): rules in words ("AQI ≥ 101 at Kids' school", "Gusts forecast ≥ 50 kph at Home within 24 h") | Open Rules |
| 2 Form | [r-w5-2](reference/r-w5-2-enviroflash-signup.jpg): location, what to receive, channel | [i-w5-2](implementation/i-w5-2-new-rule-form.jpg): place, kind, "Wind gust (kph)", at least 45, Email to Mail; no stray `null` | New rule → readable form |
| 3 Confirmation | none (EnviroFlash confirms by email) | [i-w5-3](implementation/i-w5-3-rule-created.jpg): "Rule rule-3 created.", revision 1 | Create → rule in App state |
| 4 Stale | none | [i-w5-4](implementation/i-w5-4-stale-conflict.jpg): editing while an Infra event lands gives a stale-version message | Save → refused; threshold still 45 |
| 5–6 Pause | none | [i-w5-5](implementation/i-w5-5-pause-confirm.jpg), [i-w5-6](implementation/i-w5-6-paused.jpg) | Refresh, Pause, Confirm → paused |
| 7 Notice | the notification email (not public) | [i-w5-7](implementation/i-w5-7-notification.jpg): "AQI 132 at Kids' school", pending delivery, with 2025–2026 history below | Scenario event → new notice |
| 8 Read | none | [i-w5-8](implementation/i-w5-8-marked-read.jpg): "Marked as read." | Mark as read → `acknowledged_at` set |

**Differences:** EnviroFlash subscribes to a city's AQI forecast. Gustline rules also cover forecasts, observations and official alerts per saved place, with windows and quiet hours (the approved scope). Mail delivery itself is shown by `npm run integration` (below), not by a screenshot.

## W6 Daylight

| Step | Reference | Gustline |
| :--- | :--- | :--- |
| Sun times | **Not captured.** The NOAA Solar Calculator and the USNO one-day service reset every connection from headless Chromium on 2026-11-29, though plain HTTPS requests to the same hosts succeeded (recorded in `references.json`, `not_captured`). No substitute page is shown as the reference. | [i-w6-1](implementation/i-w6-1-daylight.jpg): civil dawn, sunrise, sunset and civil dusk for the place's date, from NOAA's solar equations |

A reviewer with a regular browser can compare against <https://gml.noaa.gov/grad/solcalc/> for 38.551, −121.741 on 2026-10-09. Gustline shows sunrise 07:10 and sunset 18:38 PDT. The business test `W2 daylight…` checks that the times are in the place's local time and correctly ordered; it does not compare them with NOAA's own output.

## Delivery evidence index

| Workflow / requirement | Scope and pinned versions | Reference screenshots | Implemented sequence / actions | Business and MCP tests | Dependency result / files / receipts | Date report / source mapping | Verdict and remaining gap |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| W1 places and settings | Required; Gustline 1.0.0 | W1 above | i-w1-1 … i-w1-6; browser test: save with a lost response retried once, rename, reload, remove | `W1 …` (`npm test`); repeated `request_id` (runtime integration) | N/A | N/A | Passed |
| W2 forecasts, observations, issuances | Required | W2 above | i-w2-1 … i-w2-4 | `W2 …` (`npm test`); `stale_version` after an event (runtime integration) | N/A | N/A | Passed. The graph has no wind chill or sky cover |
| W3 air quality | Required | W3 above | i-w3-1 | `W3 …` incl. 35.4→100, 35.5→101, not-NowCast labels | N/A | N/A | Passed (hourly, not NowCast, as approved) |
| W4 official alerts | Required | W4 above | i-w4-1, i-w4-2 (Infra update, Refresh, version history) | `W4 …` | N/A | N/A | Passed. Locator instead of a zone map |
| W5 rules and notifications | Required | W5 above | i-w5-1 … i-w5-8; browser test: create, edit, pause, resume, delete, stale form, mark read | `W5 …`; `env.advance_time` releases a quiet-hour hold (runtime integration) | See the Mail row | N/A | Passed |
| W6 daylight | Required | Not captured (see W6) | i-w6-1 | `W2 daylight…` | N/A | N/A | Passed in Gustline. Reference capture blocked: compare by hand against NOAA |
| Web pages through the shared Host | Added on 2026-11-24 | — | `tests/browser.test.cjs`: 28 checks, including no `null` in the rule form, no horizontal scroll at 1280 and 390 px, names instead of API keys, and a direct `env.snapshot` refused with 403 | — | Every write is checked in App state through a separate Infra connection | N/A | Passed |
| MCP contract and permissions | Required; runtime 1.6.0, Core API 1.2.0 | N/A | 25 Agent tools, `env.*` Infra only | `npm run app:verify -- --app apps/gustline`: 59 checks, `business` and `event-example` stages | N/A | N/A | Passed |
| Mail delivery (`channel.email`) | Delivered optional connection; Mail 1.3.0, Messaging, `urn:pale:email-message:2` | N/A | `src/publisher.cjs` publishes `pending_delivery` notices; Infra records `notification.delivery_recorded` | `examples/mail-integration/run.cjs` (`npm run integration`) | 4 cases: committed receipt and the inbox message read back with `mail.get`; republish → `duplicate: true`, inbox unchanged; ungranted recipient → `recipient_not_authorized`, `delivery_failed`, inbox empty; quiet-hour hold published once with its original ID after `env.advance_time` | N/A | Passed. Receiver delivery is shown; recipient confirmation is out of scope |
| Resets, time and pack loading | Required | N/A | `env.reset` twice; `env.advance_time`; `env.load_seed` for each pack | `tests/runtime.integration.cjs` | Byte-identical resets; each pack's January 2025 observations, notifications and multi-version alerts read back through Agent tools | [coverage.md](coverage.md) | Passed |
| Dataset coverage 2025-01-01 to 2026-12-31 | Required (policy §3); `examples/packs/dataset.json`, `gustline-scenario-packs` 1.1.0, all synthetic | N/A | `npm run build`, `npm run coverage` | `dataset:` and `fixtures:` business tests; `npm run check` fails on a stale report | Seed files with sha256 in [coverage.md](coverage.md) | [coverage.md](coverage.md), [coverage.json](coverage.json) | Passed: every month has records (704 dates). Daily station observations carry most dates; 128 dates also have alerts, notices or issuances. No real-data anchor: every record is synthetic |
| Human review of realism and wording | Required by `dataset.json` review | N/A | A second person reads the representative content in [coverage.md](coverage.md) and the notices from `npm run example` | N/A | N/A | N/A | **Pending:** the result will be recorded in both `dataset.json` files |
