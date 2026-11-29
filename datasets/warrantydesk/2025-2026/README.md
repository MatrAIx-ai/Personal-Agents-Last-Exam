# WarrantyDesk: continuous synthetic history 3.0.0

Three independent household service histories preserve native cases, device custody, requests, pickups, actual receipts and immutable authorization/release postings. `support-plan.json` authors 11 contacts for Eli, 8 for Maya and 10 for Ren, with distinct topics, irregular dates and unequal reply delays. Monthly protection invoices naturally recur; invoice-only months have no invented support ticket. Registration follows the referenced purchase proof, and case-related statements are emitted only when their actual prerequisites hold at that time.

Twelve native cases include nine completed remedies (normal original return, pre-dispatch withdrawal and shipped-replacement withdrawal), an ineligible quotation without acceptance, an eligible unaccepted offer and a dispatched order with an outstanding authorization at the corpus cutoff. Accepted cases have different acceptance delays. Work/IT authentication appears only for a work handset; the household tablet has erasure only and the personal handset has bank/erasure checks. Two missed windows, late manufacturer receipts, refusals, failed checks, withdrawal returns and separately posted releases remain distinct facts. `audit.cjs` independently checks persisted native timestamps against every support statement with a stated business prerequisite; it does not import the generator predicate. `content-audit.json` lists all 151 checks, contact months and invoice-only months.

## Provenance and counting

All represented data are **fully synthetic**, authored by Haixiang Tang (@hansontang) under the repository/App license. No entries are observed customer/provider history and no real-anchor exception is claimed. Generation is dated 2026-11-28; later represented events are fictional future history. Names, purchases, prices, providers and tickets are invented.

The Environment corpus represents **2025-01-01 through 2026-12-31 inclusive**, in **Etc/UTC**. Its global union has **168 distinct dates** across all 24 months, with zero unresolved date errors. These are Environment corpus counts, not the selected pre-session counts for any Task.

| Account | Distinct dates | Active months | Earliest | Latest |
| --- | ---: | ---: | --- | --- |
| warranty-eli | 72 | 24 | 2025-01-01 | 2026-12-31 |
| warranty-maya | 62 | 24 | 2025-01-01 | 2026-12-31 |
| warranty-ren | 70 | 24 | 2025-01-01 | 2026-12-31 |

`coverage.json` separates **301 business objects**, **256 objects with an authoritative occurrence field**, **12 nested actor replies** and **297 audit entries**. Its 565 timestamp projections are not called separate facts. A record and its `record.add` audit entry count as one business record. The date union includes native action timestamps such as confirmation and deduplicates every calendar day. Future scheduled windows/deadlines, structural undated objects, generation dates and filesystem times are excluded from occurred activity. The report includes per-account/month/source/date distributions, quiet dates, exclusions and errors.

`data.json` contains directly loadable continuous per-account seeds, actual binding IDs and a typed source catalog. Source inputs are pinned in `source_hashes`. App source revision `b24aa3c67a958a3eed479b04eaeb39e33e93fef8` pins package SHA256 `d2f10d9b8a7b7f0641cfcf846794e17e1445c25959740907492df75b31297c04`. This revision adds useful MCP tool/field descriptions; tool names, input shapes, business logic, runtime and approved proposal are unchanged. All 16 tools provide operation-specific prerequisites, state effects and errors directly through `tools/list`, including every input property's description.

## Reproduce and verify

Run from a checkout containing the pinned App and public runtime (Node.js 18+, built-ins only):

```sh
node datasets/warrantydesk/2025-2026/generate.cjs
node datasets/warrantydesk/2025-2026/coverage.cjs --check
node datasets/warrantydesk/2025-2026/audit.cjs --check
node datasets/warrantydesk/2025-2026/windows.cjs
node datasets/warrantydesk/2025-2026/cli-verify.cjs
node datasets/warrantydesk/2025-2026/verify.cjs
```

Generation imports original synthetic source objects and calls actual App business functions/events in chronological order. It is author-side synthesis, not a replacement Core, model rollout or MCP transaction trace. The verifier separately starts actual Agent/Infra MCP processes, checks tool discovery documentation and binding IDs, loads/reads/resets all three complete account histories and all three historical prefixes, rejects a corrupt load atomically, and demonstrates a real actionable Task extension while preserving prior history.

Reports: `mcp-readback.json` (repository runtime), `base-mcp-readback.json` (independent pristine public runtime), and `standalone-mcp-readback.json` (isolated copy containing only this App and this dataset, with explicit external runtime). All include `app_input_layout`, runtime/Core versions and current package/data hashes. To reproduce the base report, set `PALE_RUNTIME_ROOT` to the pristine runtime and pass the output filename to `verify.cjs`. For the isolated report also set `PALE_APP_ROOT` to the isolated App package. `app-public-readback.json`, `app-workflow-readback.json` and `app-base-readback.json` revalidate the metadata-updated App package separately from dataset validation. Existing v0.1.0 reports remain historical evidence, not reports for the new package hash.

`manifest.json` pins all delivered dataset evidence and both runtime trees. After generating the reports, set `PALE_BASE_RUNTIME_ROOT` to the exact independent runtime used and run `node datasets/warrantydesk/2025-2026/manifest.cjs`.

## Select a genuine pre-session history

```sh
node datasets/warrantydesk/2025-2026/generate.cjs --before 2025-08-15T12:00:00Z --output task-prefix.json
node datasets/warrantydesk/2025-2026/coverage.cjs --input task-prefix.json --output task-prefix-coverage.json
```

The earliest shared loadable baseline is **2025-02-01T00:00:00Z** because the approved seed schema requires initial native service/case state. Earlier cutoffs return a concise explanation and exit 2. Cutoffs in 2025, 2026 and after the corpus are supported. `--before` requires `--output`; recounting `--input` also requires a separate `--output`. Missing values and invalid options/scopes produce usage errors, without raw assertions or overwriting full evidence. Already published future windows may be known; source occurrence and completed action times precede the cutoff. Replaying earlier actions preserves coherent references, pending obligations and balances instead of filtering a final snapshot. Prefix reports declare `task-selected` scope and the exact first-session cutoff.

On the Infra connection, choose one seed and load it once as the Task baseline, using `expected_version` from `env.snapshot`:

```javascript
const selected = prefix.seeds.find(s => s.account_id === 'warranty-eli');
await infra.call('env.load_seed', {
  expected_version: observed.version,
  data: selected.data,
  binding: prefix.binding,
  virtual_now: selected.load_at
});
```

## Make the selected history actionable

`live-windows.json` lists actual historical case presence/eligibility, acceptance, closure and final hold state. It is an index of available source state, not a guarantee that every action remains possible across the entire window. Query a replayed prefix through MCP to determine what is presently eligible.

The approved v1 has no Infra event to publish a new service or case during a session. Add future native scenario objects at **Task setup before the first Agent session**, then load the composed seed as that Task's baseline. Do not reset or replace an ongoing Task history. `compose.cjs` appends only valid native rows, preserves prior ordered history, rejects duplicate IDs/owner overrides/audit injection and invalid temporal ordering, checks the approved seed schema and App model, and rebuilds actual object bindings. `task-extension.json` demonstrates a new eligible case, offer, devices and courier slot for Eli:

```sh
node datasets/warrantydesk/2025-2026/compose.cjs --input datasets/warrantydesk/2025-2026/data.json --fixture datasets/warrantydesk/2025-2026/task-extension.json --account warranty-eli --at 2027-01-02T09:13:00Z --output task-baseline.json
```

The verifier loads/reads/resets this separate composed baseline, commits `remedy.accept` through real Agent MCP, and compares the complete retained earlier history. These demonstration objects do not change the corpus or claim to implement the separately approved Task proposal. Task authors must select consistent personal history, count only their actual selected pre-session context, supply their scenario events and validate the final Task fixture.

## Limits and review status

The approved v1 supports authorization/release only. All nine completed cases are fully released, including late returns; a late receipt is retained as a physical fact and creates no fee, capture, partial refund or financial penalty. The additional ineligible, unaccepted and outstanding cases use native state without inventing settlement operations. There is no live case-publication event or bank/manufacturer/IT authentication. More records or dates do not establish Task difficulty.

Wrong-serial attempts are rejected without a manufacturer-side mismatch business receipt. Task authors must use Agent execution records for those rejected attempts; the persisted receipt journal contains accepted native receipts only.

Independent content/provenance re-review, final maintainer acceptance/merge and official Task/model qualification remain pending. App tests and history readback are not model difficulty measurements. Version 3 supersedes the v2 formulaic cadence and the older independent-episode corpus; prior totals are not current evidence.
