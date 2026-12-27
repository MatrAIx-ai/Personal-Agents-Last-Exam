# HarborHome

Resettable apartment maintenance portal for an existing tenancy (one property
per run, eight seed bundles), modelled on the AppFolio resident portal /
FolioSpace maintenance workflow and implemented against the approved proposal
in PR #342 (`proposals/environment/harborhome-maintenance.md`, approved commit
`ca87c11`). A tenant submits a repair request with photos, urgency and entry
permission; a manager triages it, assigns a vendor and proposes visit windows;
the tenant confirms or declines access; the vendor completes the work; and if
the response SLA is breached, the tenant can be issued a rent credit. Requests
can be edited before vendor dispatch and withdrawn before completion.
Resident and manager workflows use separate hash routes over the same state.
No payments, rent collection, leasing or real vendor dispatch are connected;
the rent credit is a HarborHome record only.

## Revised scope (agreed before collection)

The approval note changed the approved scope, and the change was agreed in
the PR before collecting. It is recorded here and in
`contribution/dataset.json`:

1. **Real records where a public source publishes them.** Property, units,
   amenities and rents come from public AppFolio-hosted listing pages and the
   vendor trade list from public manager/vendor pages, anonymised (invented
   business/person/property names, addresses dropped). Real records are the
   bulk of every public record kind. Tenant requests, access schedules,
   visits, credits and notifications are synthetic because they are never
   published. The real share by record kind and month, local-collection
   statistics and the seed selection rule are in `evidence/data/`
   (`record-kinds.md`, `real-data.json`, `labels.json`,
   `real-data-report.md` / `.html`), in the `pale-env:env-real-data` format.
2. **Distribution recomputed for the clock** `2026-11-15T09:00:00-08:00`:
   224 requests, 28 per bundle, exactly 10 in every full month
   2025-01..2026-10, 4 in November 2026 to the clock, and visits only in late
   November and December 2026. History to the clock is full coverage.
3. **Pages judged by eye** beside AppFolio's, with remaining differences and
   reasons recorded in `evidence/layout/README.md`; any layout score is the
   measurement only.
4. **FolioSpace App Store pictures** are the resident-page reference by eye
   at phone width where no demo/sandbox account is open; each picture is
   named in the comparison rows in `evidence/layout/README.md`.

## Workflows and tools

Eighteen MCP tools, all under `harborhome.*`: reads `requests.list`,
`requests.get`, `properties.list`, `vendors.list`, `visits.list`,
`credits.list` (list reads take an optional `month` `YYYY-MM` filter in
America/Los_Angeles plus cursor pagination); writes `requests.create`,
`requests.edit`, `requests.withdraw`, `requests.triage`,
`requests.assign_vendor`, `visits.propose`, `visits.confirm_access`,
`visits.decline_access`, `visits.complete`, `requests.reopen`,
`credit.decide`, `requests.escalate`. Every write requires `expected_version`
and `request_id` (Core optimistic version + idempotent retry), and every
request record carries its own `version` and audit `history`. Response SLA
by urgency (emergency 4h, urgent 24h, routine 72h) is governed by virtual
time; a breach is recorded once and gates `credit.decide`.

Incoming events (`{event_id, at, operation, payload}`, Infra only, never
Agent tools): `harborhome.access.reminder_due`,
`harborhome.request.escalated`, `harborhome.vendor.cancelled`.
`harborhome.requests.escalate` is the manager action, distinct from the
escalated event. A failed event precondition is rejected with no state
change and no Mail; a retried `event_id` returns the prior result.

## Mail integration

Mail 1.3.0 is a required dependency, pinned in `app.json.dependencies` and
`contribution/contribution.json.dependencies.required_apps`, and every
assembly carries it. Reminder, escalation and vendor-cancellation
notifications use Messaging `channel.email`, operation
`mail.receive_notification`, wire schema `urn:pale:email-message:2`, payload
`urn:pale:email-payload:1` (complete wire message recorded in
`state.notifications[].message`, built by `src/publisher.cjs`; exactly one
Mail per transition, deduplicated on `(target_id, resulting_status)`).
Photo bytes never travel on `channel.email` (`content.asset_ids` is empty).
A HarborHome write and its Mail delivery are separate commits with no
outbox; reset restores the loaded clock/baseline without touching Mail.
Calendar, Contacts and Files are agent-side writes with those Apps' own
tools, not delivered HarborHome connections; the credit decision stays
HarborHome-only.

## GUI

`gui/` via the `pale.web` extension (`runtime/web/server.cjs`), hash routes
`#/requests`, `#/requests/<id>`, `#/new`, `#/requests/<id>/access`,
`#/manager`, `#/property`, `#/vendors`, `#/credits`. Own registry file
`harborhome.registry.json` beside the package, `initial_time` equal to
`fixtures/clock.json` (`2026-11-15T09:00:00-08:00`), so pages serve without
editing the shared `apps.registry.json`:

```sh
node runtime/web/server.cjs --app harborhome --registry apps/harborhome/harborhome.registry.json --run harborhome-demo --profile sandbox
```

48 generated non-identifiable maintenance-scene pictures (original
procedural illustrations, CC0-1.0, generator and licence per picture in
`gui/public/photos/manifest.json`) are static files under `web.root` /
`web.public`, outside the asset-bundle cap; the tool-readable catalog sample
is 24 assets, about 107 KB decoded. Until Infra lands
`runtime/registrations/harborhome.json`, catalog asset reads return
`not_available` and pages show photo metadata, the static picture and an
explicit unavailable state for tool-readable bytes — never a silent null.

## Dataset

`dataset/seeds/harbor-court.json` (default seed, declared in `app.json`
fixtures) plus seven more property bundles (`cedar-row`, `maple-yard`,
`riverbend`, `juniper-house`, `stonebridge`, `alder-lane`, `willow-creek`),
each one property with 6 units, 8 vendors and 28 requests; the seed is built
for `virtual_now` `2026-11-15T09:00:00-08:00` and loaded with it through
public Core `env.validate_bundle` + `env.load_seed` (reset restores it;
`fixtures/clock.json` serves App-only launches). `fixtures/minimal.json` is
a separate smoke fixture, neither the default seed nor part of coverage
figures. Generated by `scripts/generate-dataset.cjs` (seed 342) from the
transcribed public facts; provenance in `dataset/manifest.json`,
`contribution/dataset.json` and `evidence/data/`. Coverage:
`node scripts/coverage.cjs` reads records back through the public
month-filtered list reads and reports per-bundle and union tables.

## Verify

```sh
cd apps/harborhome && npm test && npm run example && node scripts/coverage.cjs
node examples/interaction-evidence.cjs evidence/interaction-report.json
node examples/mail-demo.cjs
node scripts/capture-gui-evidence.cjs   # GUI captures into evidence/layout/
node scripts/browser-flow-evidence.cjs  # real browser resident+manager flow, GUI-started Mail, isolation
npm run app:verify -- --app apps/harborhome --with examples/apps/mail --output .artifacts/harborhome.json
```

Runtime 1.6.0, Core API 1.2.0, contract revision 0.4.0, Mail 1.3.0.
Evidence index: `evidence/README.md`.

## Remaining work

- `runtime/registrations/harborhome.json` (owner: Infra): until it lands,
  catalog photo asset reads return `not_available` by design.
- Layout pairs against a live AppFolio demo/sandbox account: none is open to
  the contributor, and a lived-in or fresh tenant account is not acceptable,
  so portal pairs are N/A with reasons and the resident pages are compared
  by eye with the FolioSpace App Store pictures instead (the 3-of-5 scored
  floor is reported unmet in `evidence/layout/README.md`).
- Archived listing pages for earlier months were not retrievable, so the
  property/unit catalogue is the collected snapshot labelled `mixed`;
  earlier months are covered by the synthetic request history, not by
  filled catalogue snapshots.
- Manager-side AppFolio originals are behind sign-in; manager routes are
  compared by workflow only.
