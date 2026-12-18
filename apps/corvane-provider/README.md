# Corvane provider portal

Self-contained PALE App package, version 1.0.0, Core API 1.2.0. Corvane is a fictional dental insurer; this App is the website it runs for clinics, seen from one practice's account. The practice's staff find a patient among Corvane's members, read whether the patient is covered on a date and what the plan pays, look up procedures, and send Corvane estimate requests, claims and messages. The App records and computes facts (statuses, percentages, limits, dates and amounts); it never says what the office should do. Every plan, member, claim and figure is synthetic, and procedures have plain names, not codes.

The portal is twelve pages on the shared Web Host, and the pages are the entrance an agent is meant to use: Practice account, Patient search, Eligibility, Benefits summary, Limitations and exclusions, Procedure lookup, Totals, Service history, Estimates, Claims, Provider Services messages, and Documents and notices. Behind them are 22 operations (16 reads, 6 writes), registered as `corvane-provider.<name>`; a page has no logic of its own beyond layout, so a page and an operation always show the same state. Infra changes the world through 6 events: `claim.processed`, `estimate.decided`, `service.posted`, `coverage.changed`, `thread.replied` and `notice.posted`.

## Package

| Path | What it holds |
| --- | --- |
| `src/contract.cjs` | The interface: the 22 operations, the 6 events, their error codes, every answer, reason and note text an operation returns, and the style of its sentences. `tools.json` and `schemas/events.schema.json` are generated from it |
| `src/engine/` | Pure functions: dates, plan versions and rates, coverage, paid history, the five checks of "payable on a date", totals and line pricing |
| `src/ops/`, `src/events/`, `src/model.cjs` | The operations, the event handlers and seed validation; `plugin.cjs` only wires them |
| `gui/` | The pages: `index.html`, `main.js` (the shell), `lib/` (Host connection, router, components) and in `pages/` a module per page plus the parts several pages share (the patient frame, the search form, the claim and estimate forms). Native ES modules, no build step |
| `fixtures/` | The smoke fixture (one family), the binding, the two access profiles and the clock |
| `data/` | The delivered dataset, its declaration and coverage report, and the hand-written material it is generated from |
| `tools/` | Generators and checks: `build-tools`, `build-dataset`, `check-dataset`, `coverage-report`, `cut-seed`, `load-dataset`, `refresh-examples` |
| `tests/` | Business tests, the real-MCP script, browser tests, the page-state seed and the example scenes |
| `evidence/README.md` | The evidence index |

## Run locally

Requires Node.js 18 or newer. The package itself installs nothing; the browser tests use the repository's pinned Playwright. From the repository root:

```sh
node --test apps/corvane-provider/tests/business.test.cjs
node apps/corvane-provider/examples/run.cjs
npm run app:verify -- --app apps/corvane-provider
node apps/corvane-provider/tools/build-tools.cjs --check
node runtime/build-contracts.cjs --check
```

Start the portal on the shared Web Host. It prints a link with an access token; a new run starts from `fixtures/minimal.json` at the time in `registry.json`:

```sh
node runtime/web/server.cjs --app corvane-provider \
  --registry apps/corvane-provider/registry.json \
  --run demo --state-dir .artifacts/corvane-provider/state --profile sandbox
```

`--profile scenario` allows the 16 reads only; `sandbox` allows all 22 operations. To work on the delivered dataset instead, load it into a run through Infra (`env.load_seed` with its `virtual_now`) and serve that run:

```sh
node apps/corvane-provider/tools/load-dataset.cjs --serve
```

It loads the dataset into run `corvane-dataset` under `.state/` at the end of the window and prints the Host link; `--at <instant>` loads the seed as it stood at an earlier instant (`tools/cut-seed.cjs`), `--profile scenario` gives the read-only access, `--run` and `--state-dir` choose another run, and `--port` fixes the Host's port; a port that cannot be used stops the tool before anything is loaded. The account and people of every seed match `fixtures/binding.json`, so no binding is passed.

### The full check

```sh
npm run app:verify -- --app apps/corvane-provider --output .artifacts/corvane-provider.json
node --test apps/corvane-provider/tests/business.test.cjs
node apps/corvane-provider/tools/check-dataset.cjs
node apps/corvane-provider/tests/mcp.cjs
node apps/corvane-provider/tests/browser.cjs
node runtime/build-contracts.cjs --check
```

The browser tests need `npm ci` and `npx playwright install chromium` at the repository root first. Run the six on Node 18 and on Node 22; the first three also run from a clean checkout. Reports and screenshots go to `.artifacts/corvane-provider/`. The copies under review are committed in `evidence/`, and `evidence/README.md` says which file shows what.

## Data

| Seed | Used by | What it is |
| --- | --- | --- |
| `fixtures/minimal.json` | a new run, the public verifier, some business tests | One family: a subscriber and a child, one plan version, a few paid services, a processed and a received claim, a pending estimate, a thread and a notice. Clock: `fixtures/clock.json` |
| `tests/fixtures/pages.seed.json` | page development, example scenes, the browser tests in replay and real mode | Two families and every state the twelve pages show, at a fixed today (`tests/fixtures/pages.clock.json`); `tests/fixtures/README.md` says which record shows which state |
| `data/corvane-2025-2026.seed.json` | the delivered dataset: `tests/mcp.cjs`, the browser tests in dataset mode, Tasks | 2025-01-01 to 2026-12-31 in `America/Phoenix`; one practice with two providers, three employer plans with a 2025 and a 2026 version, 158 members, 898 service lines paid to other offices, 401 claims, 62 estimates, 41 threads, 3 plan booklets and 20 notices (1,583 records, under 1 MiB). Load it with `virtual_now` `2026-12-31T18:00:00-07:00` |

The delivered dataset is generated, not collected. `tools/build-dataset.cjs` reads the hand-written material in `data/reference/` (plans, a plain-language procedure list, clause texts, name tables, message templates and 12 hand-written cases), simulates two years of visits with a fixed-seed generator, and prices every claim, estimate and service line with the App's own engine. The same version and seed give the same bytes on Node 18 and Node 22. `data/dataset.json` declares the source (`synthetic`, with the generator version and seed) and the seed's SHA-256; `data/coverage.md` reports the records by month and type, distinct dates per type and for all records together (402 inside the window), empty months, and the two records dated outside the window. `tools/check-dataset.cjs` checks the seed: schema and seed validation, re-pricing of every processed claim and answered estimate, no record outside coverage, no duplicates, the size, the 12 cases and determinism. `tools/cut-seed.cjs --at <instant>` writes the seed as it stood at an earlier instant, for a Task that starts before the end of the window.

The 12 hand-written cases (`data/reference/cases.json`) each serve a test point: a child filed under the subscriber's ID, a name the plan spells differently, coverage that ended, a member who passes an age band, a per-tooth limit, a benefit-year limit used up, a procedure paid at another rate than its category, a procedure that needs a tooth, one not shown online, an annual maximum reached, orthodontics paid to another office, and a provider whose claims are priced under another network from a date inside the window.

## Tests

| Layer | Command | What it covers |
| --- | --- | --- |
| Business tests | `node --test apps/corvane-provider/tests/business.test.cjs` | The proposal's T01-T17 and T19, named by test point; the default rules below, each a named test; each of the 22 operations and 6 events called once; the interface against `tools.json` and the schemas; seed validation; the 12 cases and T19 on the delivered dataset; the example scenes. They run in the in-memory harness (`tests/harness.cjs`), which follows Core's order of checks, and read nothing outside the package. The public verifier runs them too |
| Real MCP | `node apps/corvane-provider/tests/mcp.cjs` | T18 and what the verifier does not exercise, through Core's MCP server with this package's registry and no other App: the dataset loaded with its `virtual_now`; the 12 cases through Core; the clock moved across the benefit year changing an answer; each event applied and its effect read back by the Agent; a refused event; event retries; `stale_version`; a resent `request_id`; the Agent refused every management operation; reset; the read-only profile; call times |
| Browser | `node apps/corvane-provider/tests/browser.cjs` | Three modes, each on the real Web Host in Chromium. Replay answers the pages' calls from the example scenes; real lets them reach Core on the page-state seed; dataset runs on the delivered dataset and compares every value each page shows with the operation's answer read again over MCP. Together: W1-W6 main and error paths, reload, back and direct addresses, Refresh after an event, `stale_version` conflicts, a resend after a lost response, T19 on the pages, and named screenshots. `CORVANE_BROWSER_MODE` runs one mode, `CORVANE_BROWSER_ONLY` the tests whose name contains a text |

| Workflow | Business tests | Browser tests |
| --- | --- | --- |
| W1 Find the patient | T01, T02 (`t01-t02-search.cjs`) | `patient-search.cjs`, `dataset-verification.cjs` |
| W2 Eligibility and benefits | T03-T05, T19 | `eligibility.cjs`, `benefits.cjs`, `limitations.cjs`, `whose-share.cjs`, `dataset-verification.cjs` |
| W3 Lookup, totals, history | T06-T11, T19 | `lookup.cjs`, `totals.cjs`, `history.cjs`, `dataset-verification.cjs` |
| W4 Estimates | T12, T13, T19 (`w4-estimates.cjs`, `pricing.cjs`) | `requests.cjs`, `dataset-workflows.cjs` |
| W5 Claims | T13-T16, T19 (`w5-claims.cjs`, `pricing.cjs`) | `requests.cjs`, `dataset-workflows.cjs` |
| W6 Messages, notices, practice details | T17 (`w6-threads.cjs`, `w6-documents.cjs`, `t17-*.cjs`) | `messages.cjs`, `documents.cjs`, `practice.cjs`, `dataset-workflows.cjs` |

The 12 cases are checked in `tests/business/dataset.cjs`, through Core in `tests/mcp.cjs`, and page by page in `tests/browser/dataset-cases.cjs`.

## Default rules

Where the proposal is silent, the portal follows these rules. Rules 1 to 13 each have a test named "default rule N": rule 12 among the browser tests, the others among the business tests.

1. A claim line the annual maximum cuts to zero is still paid: Corvane pays $0.00, the line notes "Annual maximum reached", the patient owes the allowed amount, and the line counts toward its procedure's limit.
2. In every network and out of network, the patient owes the allowed amount less what Corvane pays; the part of a fee above the allowed amount is not counted.
3. For a member not yet covered, the next payable date counts from the first day of coverage; a member whose coverage ended has no next payable date.
4. A next payable date is printed only after all five checks pass on that day.
5. Under a limit counted per tooth, a lookup without a tooth does not check the limit, and its last paid date is the latest on any tooth.
6. A limit is checked by replaying all of the member's paid lines of that procedure in date order, lines dated after the date asked about included.
7. A member born on February 29 turns a year older on March 1 in common years. Adding months to a date the target month lacks gives that month's last day.
8. An orthodontic age limit applies to the member's age on the day treatment started.
9. A plan's last version has no end date, so later dates, after the dataset window too, use it.
10. The same claim, estimate request or message sent twice with two request IDs is stored twice; only a resent request ID is a retry.
11. `coverage.changed` for a member who already has an end date replaces it; a later date restores coverage up to that date.
12. The procedure drop-down of the lookup does not hint which procedures need a tooth.
13. The delivered dataset is in the `America/Phoenix` time zone, which has no daylight saving time.
14. Reports and screenshots are evidence for review, generated under `.artifacts/corvane-provider/`; the copies under review are committed in `evidence/` and linked from its index.

## Simplifications

Left out, as the proposal scopes it: sign-in, sessions and second-factor steps (the Host opens the practice's account); a home dashboard, notice carousels, cookie banners and switching between practices; a confirmation step before opening a patient, printing and export; several practices or a second insurer; the member's own view; a patient with two plans beyond the plan's printed coordination rule; claim corrections, appeals, payments, remittance advice and attachments; phone calls; real procedure codes; and per-provider fee schedules. The portal does not know which network a provider is in: a claim or an estimate is priced under the network its processing event names, and only processed claims and answered estimates say which network that was.

The missing tooth clause, coordination of benefits and alternate benefits are text, in the Limitations and exclusions panels and the plan booklets; no amount is computed from them. Whether orthodontics is paid monthly or at once is text as well. The pages use system fonts and a drawn logo, and every error is shown on the page.

Where the implementation words things differently from the proposal:

- Totals and service history are derived from the paid lines on every read and never stored, so seed validation has no stored total to compare; T11 adds up `history.list` itself and compares the sum with `totals.get`.
- `service.posted` takes an optional `deductible_cents` (default 0), so a service paid elsewhere can count toward the deductible.
- `procedures.lookup` accepts 0 lines and returns the procedure list, which the forms use; `totals.get` takes an optional `date`, so it can say that a member is not covered on it.
- Every record is marked synthetic by the dataset declaration (`data/dataset.json`), not by a field on each record.
- The pages reuse the Host's interfaces (session, tool list, call) through a small connection module of their own, `gui/lib/bridge.js`, as the Lyra reference App does, rather than the Host's shared form and connection scripts, which come bundled with its generic shell.
- For a limit per rolling months, the next payable date is the earliest day on which the paid lines leave room again, and the start of a later plan version is also a candidate. For a limit of one, that is the proposal's "last counted date plus the period"; with more than one allowed, it can be earlier.
- A claim or an estimate request has 1 to 10 lines, like a paper claim form; more lines return `invalid_input` and nothing is stored. The proposal caps only the procedure lookup.

## Editing the interface

Change `src/contract.cjs`, then run `node tools/build-tools.cjs` in this folder and `node runtime/build-contracts.cjs` at the repository root. The business tests fail while `tools.json` or the event schema is out of date. Example scenes in `tests/fixtures/examples/` hold calls and their results on the page-state seed; `node tools/refresh-examples.cjs` rewrites the results from the operations.

## Duplicate records

`contribution/dataset.json` sets `duplicate_records` to `allow`. Core treats two records whose bodies are equal once their `id` is removed as duplicates, and checks this after every write. The portal accepts the same claim, estimate request or message twice when the office sends it twice with different request IDs, and keeps both. With `reject`, the second, legitimate write would be refused. The delivered dataset itself contains no such duplicates.

## State and time

Money is integer cents. Business dates are `YYYY-MM-DD` in the seed's time zone; "today" is the date of the run's virtual clock there. Totals, service history, coverage status and estimate expiry are derived on every read and never stored. Writes carry `request_id` and `expected_version`; Core keeps receipts and the audit. Events arrive through `env.apply_event` at their `at` time, which moves the clock. A new object's ID is the next free number of its prefix (`cl-`, `es-`, `th-`, `sv-`) among every ID in the seed. `examples/scenario.json` posts a notice.
