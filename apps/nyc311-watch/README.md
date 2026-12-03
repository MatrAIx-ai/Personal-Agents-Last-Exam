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

The map is a schematic showing borough-level counts on the current page,
not addresses, individual map points, or a live map service. Boroughs can be
selected by keyboard or mouse. Date (New York reporting month) and problem
search narrow the Core-visible cases before pagination. Both number modes
look up App fixture identifiers only: the standard field also accepts a
`311-` prefix on those identifiers. The Subscribe control creates the
existing Core-backed watch and displays updates under Watches and activity;
it does not request NYC subscriptions, collect credentials or send messages.
The Agency Feedback section does not invent city notes; it shows the visible
administrative update code when present. Public city correspondence and
specific request addresses are not part of this package.

### Current history, authority, and evidence details

For v1.1.1, the evaluation is limited to Street Condition and the initial `open` status is a **derived** creation marker, with a
capture-agency backfill, not proof of an agency's status at that historical
time. A city's eligible recorded closure becomes a separate timestamped
observation, not a proof of physical repair. The current source snapshot is
only available at its capture, and December synthetic rows are separately
labeled. Recorded closure and status basis are separate visible fields. Free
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
