# TransitWallet: continuous synthetic history 4.0.0

Three independent account histories retain their earlier bookings, equipment generations, actor proofs, journeys and funded ledger balances. `scenarios.json` authors each person's actual irregular itinerary: Nia 26 trips, Sam 17 and Jo 21. There are quiet and busy months, unequal operator and disruption frequencies, unique request notes, 12 one-way journeys and 13 multi-day returns. Per-trip lead times and seeded minute/second offsets vary; hold-to-confirm delays are nonzero and unequal. Deterministic jitter implements an authored scenario; it is not evidence of observed life histories.

Nia uses Metro most often, Sam Harbor, and Jo Regional. Scenarios include ordinary trips, changed equipment, refusal, outage, missing assistance, paid cancellation/rebooking and expiring free holds. Each account has one opening wallet credit and a distinct funding history. Top-ups, debits and refunds are posted in order while keeping every earlier ledger row. Individual accounts intentionally have months without departures; only the global corpus covers all 24 months. Equipment updates and earlier records can occur in a quiet departure month. See `content-audit.json` for per-person trip/month/operator/mode counts, one-way/multi-day counts and measured confirmation delays.

## Provenance and counting

All represented data are **fully synthetic**, authored by Haixiang Tang (@hansontang) under the repository/App license. No entries are observed customer/provider history and no real-anchor exception is claimed. Generation is dated 2026-11-30; later represented events are fictional future history. Names, purchases, prices, providers and tickets are invented.

The Environment corpus represents **2025-01-01 through 2026-12-31 inclusive**, in **Etc/UTC**. Its global union has **200 distinct dates** across all 24 months, with zero unresolved date errors. These are Environment corpus counts, not the selected pre-session counts for any Task.

| Account | Distinct dates | Active months | Earliest | Latest |
| --- | ---: | ---: | --- | --- |
| wallet-nia | 89 | 23 | 2025-01-01 | 2026-12-31 |
| wallet-sam | 58 | 18 | 2025-01-01 | 2026-12-31 |
| wallet-jo | 72 | 20 | 2025-01-01 | 2026-12-31 |

`coverage.json` separates **857 business objects**, **857 objects with an authoritative occurrence field**, **132 nested actor replies** and **1252 audit entries**. Its 2241 timestamp projections are not called separate facts. A record and its `record.add` audit entry count as one business record. The date union includes native action timestamps such as confirmation and deduplicates every calendar day. Future scheduled windows/deadlines, structural undated objects, generation dates and filesystem times are excluded from occurred activity. The report includes per-account/month/source/date distributions, quiet dates, exclusions and errors.

`data.json` contains directly loadable continuous per-account seeds, actual binding IDs and a typed source catalog. Source inputs are pinned in `source_hashes`. App source revision `3ec0ddc8e4088de607f00509a25355e6435b853b` pins package SHA256 `7e8fdffa415a0a4535821e93ec95e6744723d7b46a9cf34db5e1a74c6e2eda82`. The App adds a shared Web Host GUI, optional route metadata and historical wallet top-ups; tool input names and the approved proposal stay in place. All 18 tools provide operation-specific prerequisites, state effects and errors directly through `tools/list`, including every input property's description.

## Public service catalogue

The [synthetic operating plans](service-catalog.cjs) define six lines across three providers, with origins, destinations, stop sequences, whole-minute departures and fixed line fares. Provider policies set their own reservation, confirmation and cancellation cutoffs. The three account seeds include 219 departures, including 89 unbooked services. Passenger purposes live in passenger notes. Funding and measurement histories differ by account. Public accessibility guidance is the workflow reference. Stations, fares, service rules and user records are fictional.

## Reproduce and verify

Run from a checkout containing the pinned App and public runtime (Node.js 18+, built-ins only):

```sh
node datasets/transitwallet/2025-2026/generate.cjs
node datasets/transitwallet/2025-2026/coverage.cjs --check
node datasets/transitwallet/2025-2026/audit.cjs --check
node datasets/transitwallet/2025-2026/windows.cjs
node datasets/transitwallet/2025-2026/cli-verify.cjs
node datasets/transitwallet/2025-2026/verify.cjs
```

Generation imports original synthetic source objects and calls actual App business functions/events in chronological order. It is author-side synthesis, not a replacement Core, model rollout or MCP transaction trace. The verifier separately starts actual Agent/Infra MCP processes, checks tool discovery documentation and binding IDs, loads/reads/resets all three complete account histories and all three historical prefixes, rejects a corrupt load atomically, and demonstrates a real actionable Task extension while preserving prior history.

Reports: `mcp-readback.json` (repository runtime), `base-mcp-readback.json` (independent pristine public runtime), and `standalone-mcp-readback.json` (isolated copy containing only this App and this dataset, with explicit external runtime). All include `app_input_layout`, runtime/Core versions and current package/data hashes. To reproduce the base report, set `PALE_RUNTIME_ROOT` to the pristine runtime and pass the output filename to `verify.cjs`. For the isolated report also set `PALE_APP_ROOT` to the isolated App package. `app-public-readback.json`, `app-workflow-readback.json` and `app-base-readback.json` revalidate the metadata-updated App package separately from dataset validation. Existing v0.1.0 reports remain historical evidence, not reports for the new package hash.

`manifest.json` pins all delivered dataset evidence and both runtime trees. After generating the reports, set `PALE_BASE_RUNTIME_ROOT` to the exact independent runtime used and run `node datasets/transitwallet/2025-2026/manifest.cjs`.

## Select a genuine pre-session history

```sh
node datasets/transitwallet/2025-2026/generate.cjs --before 2025-08-15T12:00:00Z --output task-prefix.json
node datasets/transitwallet/2025-2026/coverage.cjs --input task-prefix.json --output task-prefix-coverage.json
```

The earliest shared loadable baseline is **2025-02-01T00:00:00Z** because the approved seed schema requires initial native service/case state. Earlier cutoffs return a concise explanation and exit 2. Cutoffs in 2025, 2026 and after the corpus are supported. `--before` requires `--output`; recounting `--input` also requires a separate `--output`. Missing values and invalid options/scopes produce usage errors, without raw assertions or overwriting full evidence. Already published future windows may be known; source occurrence and completed action times precede the cutoff. Replaying earlier actions preserves coherent references, pending obligations and balances instead of filtering a final snapshot. Prefix reports declare `task-selected` scope and the exact first-session cutoff.

On the Infra connection, choose one seed and load it once as the Task baseline, using `expected_version` from `env.snapshot`:

```javascript
const selected = prefix.seeds.find(s => s.account_id === 'wallet-nia');
await infra.call('env.load_seed', {
  expected_version: observed.version,
  data: selected.data,
  binding: prefix.binding,
  virtual_now: selected.load_at
});
```

## Make the selected history actionable

`live-windows.json` lists actual historical service publication/reservation/confirmation/departure windows and booking times. It is an index of available source state, not a guarantee that every action remains possible across the entire window. Query a replayed prefix through MCP to determine what is presently eligible.

The approved v1 has no Infra event to publish a new service or case during a session. Add future native scenario objects at **Task setup before the first Agent session**, then load the composed seed as that Task's baseline. Do not reset or replace an ongoing Task history. `compose.cjs` appends only valid native rows, preserves prior ordered history, rejects duplicate IDs/owner overrides/audit injection and invalid temporal ordering, checks the approved seed schema and App model, and rebuilds actual object bindings. `task-extension.json` demonstrates a new bookable accessible service for Nia:

```sh
node datasets/transitwallet/2025-2026/compose.cjs --input datasets/transitwallet/2025-2026/data.json --fixture datasets/transitwallet/2025-2026/task-extension.json --account wallet-nia --at 2027-01-02T09:13:00Z --output task-baseline.json
```

The verifier loads/reads/resets this separate composed baseline, commits `booking.hold` through real Agent MCP, and compares the complete retained earlier history. These demonstration objects do not change the corpus or claim to implement the separately approved Task proposal. Task authors must select consistent personal history, count only their actual selected pre-session context, supply their scenario events and validate the final Task fixture.

## Limits and review status

The three invented providers share the approved finite reservation/assistance model. There is no live timetable publishing API, routing engine, payment processor or observed transport feed. Failed journey reasons and actual assistance replies remain separate from a ticket. Departure events require the exact scheduled `depart_at`; delayed departure cannot be represented in v1 without rewriting the service, so late arrival is modelled separately. Unanswered no-show assistance requests are explicitly cancelled at the boarding cutoff before departure; the ticket remains active and the later failure is retained. Native v1 forbids cancelling or replying to assistance after departure, so no fabricated post-departure resolution is inserted. Trip briefs request travel before booking rather than claiming the booking already exists. More records or dates do not establish Task difficulty.

Independent content/provenance re-review, final maintainer acceptance/merge and official Task/model qualification remain pending. App tests and history readback are not model difficulty measurements. Version 3 supersedes the v2 formulaic cadence and the older independent-episode corpus; prior totals are not current evidence.
