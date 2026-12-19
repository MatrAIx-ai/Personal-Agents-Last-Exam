# NYC 311 Watch

PALE Environment Track, [approved design](../../proposals/environment/nyc311-watch.md).
Implementation owner: Xiao Cui (@2018cx). A standalone, non-city sandbox
for street-condition lookup, private watches and local reminders. No city
account, filing, routing, email, SMS or live dependency.

## Run and verify

Use Node 18+ and the shared public runtime 1.6.0 / Core API 1.2.0.
From the repository root:

```sh
npm run app:verify -- --app apps/nyc311-watch --output /tmp/nyc311-verify.json
npm --prefix apps/nyc311-watch run test:core
npm ci
npm --prefix apps/nyc311-watch run test:browser
```

Use a system Chromium with `CHROMIUM_PATH` or install Playwright Chromium.
The browser test starts the real public Web Host and prints its evidence
directory. Screenshots are generated outside the App. Agent tools are
discoverable through `node apps/nyc311-watch/service.cjs --role agent`
(with the same staged registry/state/run as Infra for a shared session).
Use `--role infra` only on an independent trusted client. Local business tests
and the event example run without the shared runtime.

## Observation and event contract

Agent writes require an expected Core version and request ID. A watch is
independent of case history, binds to the resident account, and has its own
revision. Activity is written once per watch/event pair. Removing a watch
does not erase past reminders. Clock, application state and receipts live
only in Core. A discarded browser preview does not write. Core exposes
management only on the Infra connection and rejects stale requests atomically.

## Data

`fixtures/minimal.json` is only a smoke seed. Use `data/evaluation-v1.json`
with `data/dataset.json` and the empty asset catalog for evaluation. The
evaluation script in `tests/core.cjs` demonstrates a real load, date/status
queries before and after observations, and reset. `data/capture-v1.json`
records the pinned query per month, capture time, source-response hashes,
normalized seed hash and monthly counts. The raw response and lookup
keys are not included. See [data notes](data/README.md) for generation, reuse
conditions and source/synthetic separation.

## GUI and evidence

See [GUI](gui/README.md) and [validation index](VALIDATION.md).

The offline street map shows complete matching counts by borough, not
just the 15 visible results. Select a borough using keyboard or mouse. The
inclusive Date from/to fields use New York reporting dates. Problem Area and
Problem selections filter the Core-visible requests before pagination, and
result titles use the recorded problem descriptor when available. Both
search boxes and request links use the same case numbers as Agent MCP. The
list shows the current range; unsupported Problem Area and Problem values
are removed and out-of-range links open the last available page.
The Subscribe control creates the
existing Core-backed watch and displays updates under Watches and activity;
it does not request NYC subscriptions, collect credentials or send messages.
Agency Feedback describes the latest visible inspection or correction in a
sentence. Agency names use the [NYC311 agency and agency_name fields](https://data.nyc.gov/Social-Services/311-Service-Requests-from-2020-to-Present/erm2-nwe9).
An unknown code is shown as “Agency name unavailable”, distinct from an
unobserved agency. Core keeps the original values. Public city correspondence and
specific request addresses are not part of this package.

### Current history, authority, and evidence details

For v1.1.1, the evaluation is limited to Street Condition and the initial `open` status is a **derived** creation marker, with a
capture-agency backfill, not proof of an agency's status at that historical
time. A city's eligible recorded closure becomes a separate timestamped
observation, not a proof of physical repair. The current source snapshot is
only available at its capture, and December synthetic rows are separately
labeled. MCP retains recorded closure and status-basis fields for audit; the GUI shows the effective status and Date Closed without dataset provenance labels. Free
text, including agency resolution descriptions and addresses, is excluded.
Once an authorized scenario event affects a case, later dataset observations
do not overwrite the scenario branch. Historical projection alone emits no
private notification; use `env.apply_event` for a task change and its watch
notification. Seed loads reject future scenario events, watches, activity and
acknowledgements; time advancement never activates a preloaded scenario event.

The single-account package isolates account state by **Core run**, not multiple
accounts in the same run. The primary `id` argument for `read_case` and
`save_watch` is the case ID; for `remove_watch` and `ack_activity`, it is the
watch or activity ID. This works with trusted Core `ids` constraints. List and
search operations are collection surfaces; use a task seed confined to the
desired rows or withhold these operations when collection visibility must be
limited. Top-level GUI declaration audience remains reviewer-only as required
by the runtime reference schema; the business `pale.web` extension targets
Agent and user. Asset descriptor metadata keeps the runtime-required version;
no media/storage adapter is claimed by this app.

The public app verifier covers the small smoke input. `test:core` checks
the historical evaluation bundle and object constraints through real MCP.
After `npm ci`, install test Chromium with `npx playwright install chromium`
or set `CHROMIUM_PATH` to an existing Chromium. See [capture index](evidence/README.md).


### Date status events after the first observation

For a status change carrying `previous_status`, choose an event time after the target
case's first status observation and set `previous_status` to what `civic311.read_case`
shows as of the transition. An event dated before that first observation is rejected
rather than treating the later status as known. The request number on the page is the local Core case ID, not a city ID.
For example, copy `R202611-13` into `search_cases({case_id:"R202611-13"})`
or `read_case({id:"R202611-13"})`. The same `case_id` appears in
`list_watches` and `list_activity`. The former display-only number
`311-76669660` is not an alias. Both forms, deep links and the two MCP
lookups agree that this number has no match.

The lookup map bundles the published [New York City OpenStreetMap image](https://commons.wikimedia.org/wiki/File:New_York_City_OpenStreetMap_2026-10-25.png),
© OpenStreetMap contributors (image [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/);
map data [ODbL 1.0](https://www.openstreetmap.org/copyright)), cropped and JPEG-encoded
for this view. See [capture provenance](gui/nyc-basemap-provenance.json).
Only aggregate borough counts are shown; no per-case location is loaded or retained.
Address/radius and Community Board controls are outside the approved borough-only data scope.
The non-code map retains its own license; it is not covered by the App's MIT code license.
