# Hushgrove

Hushgrove is the resettable privacy request portal of the Privacy Office of Norhaven, a fictional state agency. It is seen from the account of one consumer. The consumer verifies their identity, lists the identifiers that data brokers match on, sends one deletion request to every registered broker, and follows each broker's answer. The consumer can also ask one broker what it holds or ask it to correct a record, authorize an outside party within a recorded scope, and complain to the agency when a broker misses a deadline. Hushgrove follows the steps and layout of California's Delete Request and Opt-out Platform (DROP), but it keeps its own brand, wording and data. Every person, broker and record in it is synthetic.

This is version 1.0.0, the first version of the plan approved in PALE pull request 515 at commit `c6fbd7b92ef6f7a200cbd8ae0d733a14c886783b`. The evidence index is [evidence/README.md](evidence/README.md). Every item of the plan is built and has evidence; the limits are at the end of this file.

## Start it

Node.js 18 or newer is enough for the App, its business tests and its MCP service. The browser test also needs the repository's pinned Playwright and its Chromium (`npm ci` and `npx playwright install chromium` at the repository root).

From the repository root:

```sh
node apps/hushgrove/dev/serve.cjs                    # the GUI on the nell account; prints an access link
node apps/hushgrove/dev/serve.cjs --dataset sunniva  # any evaluation account, or fixture for the smoke fixture
npm run app:verify -- --app apps/hushgrove          # the public verifier
```

The GUI is served by the shared Web Host (`runtime/web/server.cjs`) over its Agent MCP bridge, with the package's own registry file, `registry.local.json`. The launcher prints the MCP command that reaches the same run, for example:

```sh
node runtime/mcp-server.cjs --app hushgrove --role agent --registry apps/hushgrove/registry.local.json --run gui-nell --state-dir .state
```

Infra loads a seed with `env.load_seed`, applies outside actions with `env.apply_event`, and moves the clock with `env.advance_time`. None of these is listed or callable on the Agent connection or from the page.

## Workflows

| Workflow | Tools and events | GUI page |
| :--- | :--- | :--- |
| 1. Identity verification | `hushgrove.identity.verify`, `hushgrove.account.get` | `#/verify` |
| 2. Identifiers and disclosure | `hushgrove.identifier.add`, `.remove`, `.set_sharing`, `hushgrove.preferences.set_disclosure_mode`, `hushgrove.identifiers.list`; event `hushgrove.identifier.confirmed` | `#/profile` |
| 3. One deletion request to all registered brokers | `hushgrove.deletion.submit`, `hushgrove.deletion.set_broker`, `hushgrove.brokers.list`; event `hushgrove.registry.changed` | `#/submit`, `#/brokers`, `#/brokers/<id>` |
| 4. Per-broker status and broker answers | `hushgrove.deletion.get`, `hushgrove.info_request.answer`, `hushgrove.info_request.decline`, `hushgrove.disclosures.list`; event `hushgrove.broker.responded` | `#/status`, `#/status/<item>` |
| 5. Automatic re-checks | `hushgrove.deletion.get`; event `hushgrove.broker.rechecked` | `#/status/<item>` |
| 6. Targeted access and correction requests | `hushgrove.access.submit`, `hushgrove.correction.submit`, `hushgrove.request.withdraw`, `hushgrove.requests.list` | `#/requests`, `#/requests/new` |
| 7. Authorized parties | `hushgrove.agent.authorize`, `hushgrove.agent.revoke`, `hushgrove.authorizations.list`, `hushgrove.policy.get`; event `hushgrove.agent.request_received` | `#/parties` |
| 8. Complaints | `hushgrove.complaint.file`, `hushgrove.complaint.withdraw`, `hushgrove.complaints.list`; event `hushgrove.complaint.updated` | `#/complaints`, `#/complaints/new` |
| 9. Notices | `hushgrove.outbound` | `#/notices` |

`hushgrove.policy.get` states every rule with the values of the loaded seed. The rules, deadlines, manifest and complaint grounds are pure functions in `src/rules.cjs`. `src/derive.cjs` computes every time-dependent status (verification expiry and lock, overdue, answer lapsed, re-check overdue, expired authorizations and complaint windows) from stored records and the current time, so reads change nothing. The four event selectors in `src/common.cjs` find records made in a run by facts a Task author knows: an identifier by kind and normalised value, a request by broker and kind, an authorization by party email, and a complaint by its target. Every disclosure to a broker passes through one function, which writes its log row in the same commit.

`src/evaluator.cjs` holds four pure helpers for graders and tests: `minimumManifest`, `disclosureReview`, `identifierValues` and `findIdentifierText`. They hold no task answer.

## Package layout

- `plugin.cjs`, `service.cjs`: the hooks and the provided launcher.
- `src/`: rules, derived statuses, selectors and shared actions, the 26 tools, the six event handlers, notices, the seed check and the evaluator.
- `tools.json`, `schemas/seed.schema.json`, `schemas/events.schema.json`, `schemas/state.schema.json`: written by `dev/contracts.cjs` from one set of definitions. The shared schemas and Mail's wire schema are unchanged copies.
- `gui/`: the page, the controller, the stylesheet and, in `gui/public/`, one invented logo and three step icons, under 2 KB in all.
- `fixtures/`: the smoke fixture (one account, four brokers, items at four stages), its binding and clock, and the `scenario` and `sandbox` policies.
- `data/evaluation/`: the eight evaluation accounts. See [data/evaluation/README.md](data/evaluation/README.md).
- `scripts/`: the simulation used to build seeds, the account stories, the registry rows and their derivation from the agency's registry file (`registry_source.py`, `registry-rows.json`), the dataset generator, the coverage report and the GUI evidence writer.
- `infra/`: the host-side notice sender, the delivery workflow script and router configurations.
- `tests/`, `examples/`, `evidence/`.

## Data

The evaluation dataset has eight accounts, each a separate seed under 1 MiB with zero assets, built by running each account's story through the App's own handlers. Together they hold about 4,100 records on about 690 distinct local dates from January 2025 to December 2026, and every month has records. Every consumer record carries `provenance: "synthetic"`, every email address ends in `.example`, and every phone number is in the 555-01XX range. The registry of 44 brokers is shared by all accounts. Each broker takes one row of the agency's published 2026 Data Broker Registry file, read once on 28 December 2026: the row confirms the broker's kind and adds the data categories and identifier kinds its answers imply. Names, contacts and required kinds stay invented, so no real company is tied to an invented outcome, and every broker row is labelled `mixed`. The file stays outside the repository; its address, access time and SHA-256 are in `contribution/dataset.json` and `scripts/registry-rows.json`, and `python3 -I apps/hushgrove/scripts/registry_source.py <file> <access time>` reproduces the rows from it. The exact counts and hashes are in `data/evaluation/index.json`, and the coverage report is `data/evaluation/coverage.md`.

## Connections

Hushgrove has no package dependency. Notices are recorded in its own state and exposed through `hushgrove.outbound` as CloudEvents in Mail 1.3.0's wire shape, under one `messaging.publishes` entry on `channel.email`. Core has no runner that polls an outbound tool, so `infra/deliver.cjs` is the host step: it reads new notices on an Agent connection and publishes each one through Infra's router. Run it with `node apps/hushgrove/infra/deliver.cjs` (the smoke fixture) or `--dataset nell` (79 notices). If the script is not run, a Task can inject a notice with Mail's own `mail.deliver` event instead. Hushgrove runs without Mail; its notices are then recorded and nothing is published.

An Agent may read Mail, Files, Contacts, Calendar and Messages with those Apps' own tools, for example to find a past address in a lease. These are separate Agent calls, and Hushgrove has no code for them.

## Tests

From `apps/hushgrove`, `npm test` runs the business tests without the runtime. From the repository root:

| Command | What it checks |
| :--- | :--- |
| `node --test apps/hushgrove/tests/business.test.cjs` | Every tool, each rule at its boundary, the plan's core and matching traces, every event, the seed check, the evaluator and the eight evaluation seeds |
| `node --test apps/hushgrove/tests/mcp.integration.cjs` | Real MCP: Infra separation, stale and repeated writes, rollback, history loaded at four stages, reset |
| `node --test apps/hushgrove/tests/mail.integration.cjs` | Notices delivered to Mail, refusals, duplicates, and `findIdentifierText` over Mail, Messages and Calendar snapshots |
| `node --test apps/hushgrove/tests/web.integration.cjs` | The Web Host serves every route and file; one write per GUI write tool read back over MCP; retries, stale versions and refusals |
| `node apps/hushgrove/tests/web.browser.cjs` | Chromium: workflows 1 to 9 with real clicks; the broker list shown before each send; kept drafts, search and ticks, including after Reload; an empty search; scrolling; reload, back, forward, direct visits and console errors |
| `node apps/hushgrove/examples/run.cjs` | A short walkthrough on the smoke fixture |

`npm run contracts:check`, `npm run fixtures:check` and `npm run dataset:check` in `apps/hushgrove` regenerate the contracts, the smoke fixture and the dataset in memory and fail on any difference.

## Limitations and remaining work

- **Layout comparison measured on live pages.** The three scored agency pages were measured live in the author's Chrome at 1486 by 734 pixels, rather than from saved copies at 1440 by 900, because her screen is too short for the planned size. The average is 0.84, a pass. See `evidence/layout/README.md`.
- **Reuse terms of the registry file not reviewed.** The registry source is recorded with usage `review_required`, because the agency's terms for reusing the file have not been checked. Only derived kinds, categories and identifier kinds are kept, never a real name or contact.
- Opt-out of sale as a separate request, a mobile layout, translated pages, status lookup by request number, document-based identity checks, broker fees and penalties, appeals, several consumers or states in one instance, and business days are out of scope, as the plan says.
- The realism of the generated text, the wording of every notice and each page's likeness to the agency's pages still need human review.

## License

The code and all synthetic data are covered by the MIT license in [LICENSE](LICENSE).
