# EdgarDesk

EdgarDesk 1.0.0 is an offline, single-account filing monitor and research desk for PALE Core API 1.2.0 (public runtime 1.6.0). It has no production SEC connection, brokerage access or internet email transport. See the [delivery index](evidence/README.md) and [approved scope](../../proposals/environment/edgardesk.md).

## Run

Use Node 18 or newer. Run the first two commands in this directory without Core or other Apps.

```sh
npm test
npm run example
```

From the repository root, launch the evaluation workspace and open the access URL printed by the Host.

```sh
mkdir -p .artifacts
node apps/edgardesk/scripts/serve.cjs research analyst 2026-12-01T12:00:00-05:00
```

A new run loads the archive once. Restarting the same run preserves edits. Choose a new run ID for a different profile (analyst, juror or employee) or starting date. Search for AAPL and open a 10-K to inspect numerical facts. Use Workspace to create a draft, then pin evidence from a filing. Search for KSTL to try the synthetic amendment exercise. Only the trusted scenario runner supplies the two later accessions.

For a small standalone fixture, launch through the Host directly.

```sh
node runtime/web/server.cjs --registry apps/edgardesk/registry.json --app edgardesk --run smoke
node apps/edgardesk/service.cjs --registry apps/edgardesk/registry.json --role agent --run smoke --state-dir .state
```

The separate stdio connections share the run, registry and state directory. For an Infra connection use the same service command with `--role infra`. Management operations stay off the Web surface. The portable GUI descriptor retains the runtime's reviewer bridge fields. Its `pale.web` extension declares the working Agent and user surface.

## Business contract

[tools.json](tools.json) defines all 19 tools. Each write takes a fresh version and a request ID. Reuse the entire input only for an exact retry. On a stale edit, refresh and review the current version. Core supplies the committed epoch and revision. The App receipt identifies the operation, request and simulated time. Reads may create Core audit entries but leave business state intact.

* Search by name, ticker, CIK or industry. Filter exact forms or a family, item numbers, amendment status, filing dates or exclusions. Filing visibility uses acceptance time. Registry metadata is a collection-time directory, with explicit scenario patches. A visible correction preserves all earlier accessions. No parent is inferred from an SEC form suffix alone.
* A watch combines dimensions with AND and values within a dimension with OR. Empty lists mean unrestricted. Revisions track material changes only. Pauses do not replay earlier matches. A conflict screen blocks new alerts, outgoing candidates and citations while leaving the archive readable. Flag-only rules annotate results.
* A pin identifies the exact section and optionally a text exhibit. Binary PDFs can be downloaded and checked, with no OCR. Section deltas use structured amounts or the explicit restated USD amount in the authored Kestrel sentence. A missing replacement shadows older bytes. Removing a missing pin records a pending obligation until the matching verified section is cited. Historical framing permits superseded evidence only when the replacement is known. A certificate hashes the title, audience and ordered pinned records. Corrections to frozen work start another draft.
* [Event contracts](schemas/events.schema.json) cover filing acceptance, amendments and issuer updates. [First amendment](examples/scenario.json) and [recovery](examples/recovery.json) are injected in order. The [illustrative acceptance payload](examples/accepted.json) uses authored text and a public identifier. It is an isolated example, never an overlay on the collected Apple record.
* [Asset catalog](contribution/assets.catalog.json) entries belong to the parent accession. Task fixtures can set an exhibit's `available` to false. The business reader checks account, parent, policy, size and digest against the fixed package catalog. Link-only entries return a source URL and `exhibit.status = content_unavailable`. Only authored package bytes are supported by this fallback. Core resource URIs deny reads without registration. [Proposed mapping](contribution/registration-proposal.json) is for separate Infra review.

## Seed and provenance

[Evaluation records](fixtures/evaluation.json) store numeric CIKs, accession components, registry metadata and normalized observations. [Seed adapter](scripts/seed.cjs) restores fixed-width identifiers and document names, derives archive URLs and joins facts by accession. Use its `load(profile, virtual_now)` return value plus the observed `expected_version` for one Infra `env.load_seed` call. The [smoke fixture](fixtures/minimal.json) includes the 20 exhibit parents and original Kestrel filing. The catalog counts refer to that baseline. The adapter supplies updated counts and provenance for full loads. Reset restores the last loaded baseline and virtual clock in a new epoch. Other Apps keep their own histories.

The [source ledger](evidence/data/sources.json) records collection timestamps, hashes, links, coverage gaps and inclusion decisions. SEC metadata and financial numbers are factual selections. Issuer prose, signatures, logos and third-party attachments remain outside the package. The [ten original static marks](contribution/badges.json) are served by the Web Host separately from Core's permitted MIME types. Code is MIT. Original scenario text, ledger exhibits and badges are by Junwei He under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).

## Optional connections

A host may submit a recorded envelope from `edgardesk.outbound` via `router.publish` using the [Mail 1.3.0 contract](../../examples/apps/mail/schemas/router-message.schema.json). A local notice does not prove delivery. A committed delivery does not prove human acknowledgement. Stop and reconcile an unknown result with receiver event status and an inbox inspection. Explicit grants and account bindings belong to the run.

Separate authorized calls to [Notes 1.0.0](../notes/tools.json), [Files 1.0.0](../files/tools.json), [Calendar 1.3.0](../../examples/apps/calendar/tools.json) and the supplementary [Tasks 1.0.0](../tasks/tools.json) are demonstrated by [dependencies.cjs](scripts/dependencies.cjs). No recipient is a hard package dependency. These demos operate on disposable local instances only.
