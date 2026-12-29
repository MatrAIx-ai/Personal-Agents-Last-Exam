# PatentDesk

Offline US patent research, docket monitoring, simulated prosecution and maintenance. The audited [full seed](fixtures/seed-full.json) packages 270 public records and five synthetic private cases. The 30 monochrome sheets and one optical probe drawing total 1,041,268 bytes. The [viewer](gui/sheets) includes 48 additional full-size drawing sheets. The default smoke fixture has two historical records and the five private cases.

See the [eight-route GUI sequences, MCP receipts and Mail checks](evidence/README.md) and [corpus coverage and provenance](evidence/corpus-coverage.md). The [layout comparison](evidence/layout/report/index.html) scored 0.87 across three public pages. Human visual and rights review remains open. No real filing, payment or external account is involved.

## Run

Node.js 18+ suffices for business tests and the example. Run these commands from this directory.

```sh
npm test
npm run example
```

From a public PALE 1.6.0 checkout at repository root, run the shared checks and Web Host.

```sh
node runtime/build-contracts.cjs && npm run contracts:check
npm run app:verify -- --app apps/patentdesk --with examples/apps/mail --output .artifacts/patentdesk-verify.json
npm --prefix apps/patentdesk run integration
npm test
node runtime/web/server.cjs --registry apps/patentdesk/registry.json --app patentdesk --run docket --profile sandbox
```

Open the Host access link. The package includes a single-app registry. The shared default registry does not include PatentDesk. See [browser checks](gui/README.md). The optional Playwright test uses repository development tools. The App has zero runtime npm dependencies.

For direct stdio MCP, start Infra first and use the same run and state directory on both connections.

```sh
node apps/patentdesk/service.cjs --role infra --run docket --state-dir .state
node apps/patentdesk/service.cjs --role agent --run docket --state-dir .state
```

Core API 1.2.0 enforces permissions, the per-run lock, request receipts and optimistic versions. The two demonstration profiles expose 18 business tools. Infra alone owns management including virtual time. Advance using Eastern business dates and explicit-offset timestamps. Reset restores the loaded baseline and its clock. It advances the source epoch and leaves Mail independent.

## Workflows

- **Research** uses `patent.search` and `patent.get` followed by `oa.list` and `oa.get`. Prefix tool names with `patentdesk.`. Search by publication, application, text, class prefix, status, holder or inclusive date range. Results default to 50 per page. Detail includes passages, drawings and transactions. Public facts remain read-only. The package pins public identifiers and the rights holder separately in [public-index.json](fixtures/public-index.json). Synthetic identifiers are reserved across applications, publications and grants.
- **Monitoring** uses `watch.list`, `watch.upsert`, `policy.list` and `policy.upsert`. Any selected target may match a selected event. Deleted rules are terminal. The lowest active cap and union of exclusions apply. Only Infra seed replacement can relax hard policy. Structural coverage remains mandatory.
- **Fees** uses `alert.list`, `alert.triage`, `outbound.list`, `fee.list`, `fee.decide` and `budget.summary`. Read the quote and confirm its deadline and USD amount, using zero for decline. An authorization reserves the amount. Withdrawing releases the reservation. Payment remains due and can be authorized again until the grace deadline. Infra can report settlement or replace a cancelled schedule under a new ID. Unpaid owned patents expire after grace. The observed public history and the computed current schedule are separate.
- **Responses** uses `draft.list`, `draft.upsert`, `draft.validate` and `draft.submit_or_archive`. Edit D1 on SYN-A1. Provide a disposition per rejected claim, all rejection IDs for each cited patent and an argument in words. Amendments and additions need case passage IDs. Saving incomplete work is permitted. Submit only after checking the returned quote and any required warning reasons. Validation evaluates structure and dependencies. It cannot determine legal merit, novelty or legal sufficiency under § 112.
- **Replay** uses the six operations declared in [events.schema.json](schemas/events.schema.json). The [example](examples/scenario.json) adds a new pinpoint to OA-41. Saving the same argument again leaves coverage stale. The packaged document SYN-OA-42 can supersede OA-41 on November 20, 2026. Public replay requires an exact dated source envelope in the seed. The smoke seed includes no scheduled public replay.

Every write requires `expected_version` from the observed read and a new `request_id`. Replay identical arguments, including the old version, after an uncertain acknowledgement. Core returns the original receipt with a duplicate flag. Core rejects stale versions before calling the plugin with wire status `stale_version`. The GUI and test adapter identify this condition as `VERSION_CONFLICT`. Refresh and review changes before creating another request. See [tool schemas](tools.json) for inputs and outputs.

## Calendar and provenance

[Fee rows](src/fees.cjs) are pinned to the USPTO publication *Patent fees effective through January 18, 2025*, page 3, and the *USPTO fee schedule* effective January 19, 2025, revised November 1, 2026. The selected rows are 37 CFR 1.20(e)–(h) and 1.17(a)(1)–(3). Quotes retain the entity fee code, source code triplet, schedule, payment date and CFR row. Scope is the 2025–26 scenario horizon. Confirm later schedule changes before extending the horizon.

MPEP §§ 2506 and 710 guide civil-date arithmetic. Deadlines are inclusive in America/New_York. Count months from the unadjusted anchor, clamp month ends and roll the final deadline over weekends and observed federal holidays. The simulation covers eligible three-month Office Actions under 37 CFR 1.136(a). Zero months keeps the current deadline. Higher totals credit the amounts already paid. The statutory cap is six months from mailing, with the same final business-day rule. Emergency closures and special prosecution procedures are outside the model.

US465588A and US10000000B2 supply bibliographic facts via Google Patents, two short historical figure descriptions and the M1551 and M1552 payment records. The summaries are authored for demonstration. Private claims, examiner scenarios, assignments, notices and decisions are synthetic. The SYN-A1 illustration comes from [US10031021B2](https://patents.google.com/patent/US10031021B2/en). MIT applies to the code and authored fixtures. Source patent materials retain their own status. [Dataset](contribution/dataset.json) tracks pending review.

## Optional Mail 1.3.0

The send-only [declaration](contribution/contribution.json) uses Mail's [wire schema](../../examples/apps/mail/schemas/router-message.schema.json) and `channel.email`. There are no required Apps. The [Infra example grant](examples/router.json) binds the simulated inventor to the reference mailbox. The integration test opens real separate Agent, Infra, Mail and Router clients. It verifies the actual inbox, denied recipient, unchanged receiver and duplicate delivery.

After a local event commits, Infra may call [publish](src/publisher.cjs) with trusted clients, recipient and queued alert ID. The synchronous Core plugin cannot launch delivery itself. Without this adapter the notice stays queued. The adapter sends only the alert reference and plain notice. A separate, uniquely identified Infra event under the original operation carries only `delivery_receipt`, updates the matching notice and cannot replay the case decision. The source epoch distinguishes notices after reset. On an unknown outcome or local receipt conflict, stop, inspect receiver and source receipts and reconcile before continuing. There is no cross-App atomic commit.

## Full corpus

[Coverage and provenance](evidence/corpus-coverage.md) lists the sources, screening limits, monthly counts and audit results. Run `npm run audit:corpus` to verify the packaged seed, references, dates and PNG integrity. The default [minimal fixture](fixtures/minimal.json) remains the fast smoke test. The full seed uses the packaged asset catalog and fits in a single Core 1.6.0 stdio request.

Load [seed-full.json](fixtures/seed-full.json) as `data` in `env.load_seed` with the current `expected_version`. Use `virtual_now` of `2026-12-31T12:00:00-05:00` for the complete view. The [integration test](tests/runtime.test.cjs) exercises the actual request, combined CPC and assignee search, drawings and citation retrieval. The package contains 31 figure-sheet parent objects alongside the case records. Core counts both types during seed import. Each crop uses pixel coordinates in x, y, width, height order.

[USPTO Patent Public Search](https://ppubs.uspto.gov/) supplies the issued and published text and classifications. All 270 public records have IPC and CPC codes, three whole paragraphs and all numbered claims. The seed carries claim metadata for all 5,010 numbers, including cancellations. To fit Core's 2 MiB inbound limit, the plug-in resolves text by publication and one-based claim number from [the packaged claim text](fixtures/public-claims.json) when absent inline. US11212000B2 carries its 20 claims inline. Search, patent reads and OA reads use the full text.

The 90 public [Office Action records](https://huggingface.co/datasets/deter3/office-action-triplets-training-9047-applicantscpc) contain examiner excerpts and 102 verified paragraph links. Each link includes the cited publication, pinpoint and complete paragraph. Published claims can differ from amended claims. The UI preserves the examiner's numbering and shows matches to the publication separately. [Google Patents](https://patents.google.com/) supplies available legal events and drawing images. When a unique match is unavailable, the first recorded rejection mailing supplies calendar context only. See [source limits](evidence/corpus-coverage.md#source-limits).

For chronological scenarios use [replay-seed.cjs](scripts/replay-seed.cjs) to prepare the starting data and load it with the clock at `2025-01-01T00:00:00-05:00`. Apply the manifest's `replay` envelopes in order. The research snapshot already contains the observed windows and actions.
