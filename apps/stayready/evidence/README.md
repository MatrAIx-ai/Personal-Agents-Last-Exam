# StayReady implementation evidence

This is the delivery evidence for StayReady 0.1.0 in PR #44, revised in response to [Chenngzz’s December 22 review](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/44#issuecomment-7940682209). See [hotel maps and source images](revision-2026-12-22.md). The approved proposal at `8186a72bd0a5d2f837476db163ab75e36ed61233` is unchanged. The App reuses the existing plugin/Core/Web Host and reset plus ordered replay. The branch includes upstream `a5d737b` and its experimental LifePack example.

**Hash scope:** `input_sha256` and each retained verifier’s `package_sha256` identify the exact isolated App input **excluding generated `evidence/runs/**`**. They are not the hash of the final package containing the reports. The manifest inventories all included input bytes and all output artifacts. The submission comment pins the final Git SHA and a separate direct-verifier full-package hash; see the explanation below before comparing hashes.

The [run summary](runs/summary.json), [manifest](runs/manifest.json) and [command log](runs/commands.json) record results, versions, input hashes and artifact hashes. The App contains the retained evidence. The five LifePack commands use the [metadata-only policy](#upstream-lifepack-dependency-lock). App checks keep their normalized output and diagnostics. Read the losslessly compressed MCP traces with `gzip -dc PATH.json.gz`.

| Evidence | What it establishes |
| --- | --- |
| [Acceptance record](acceptance.md) and [current review response](revision-2026-12-22.md) | Approved scope, item-by-item revisions, separate acceptance decisions. Earlier responses cover [December 20](revision-2026-12-20.md), [December 19](revision-2026-12-19.md), [December 18](revision-2026-12-18.md), [December 17](revision-2026-12-17.md), [December 16](#tab-icon), [December 15](revision-2026-12-15.md), [December 14](revision-2026-12-14.md), [December 12](revision-2026-12-12.md), [December 1](revision-2026-12-01.md) and [November 28](revision-2026-11-28.md) |
| [Node 18 verifier](runs/verify-node18.json), [Node 22 verifier](runs/verify-node22.json), [independent base verifier](runs/verify-base.json) | Package/contracts and real runtime checks; standalone business tests and example |
| [Isolated delivery summary](runs/summary.json), [actual CLI startup](runs/package-start.json) | Browser and MCP execute with only StayReady, public runtime, Contacts and Notes; no root package.json, root registry or other Apps |
| [MCP result](runs/mcp-flow.json), [complete ordered trace](runs/mcp-trace.json.gz), [base result](runs/base/mcp-flow.json), [base trace](runs/base/mcp-trace.json.gz) | Fixed-event reset replay, complete-history matching, invalid-seed rollback, isolation and concurrent write/reply-withdraw receipts |
| [F1–F6 reference and control results](runs/fixture-controls.json) | Six valid references and twelve controls; no action is correct for already-covered F3. Complete traces: [F1](runs/fixture-f1.json.gz), [F2](runs/fixture-f2.json.gz), [F3](runs/fixture-f3.json.gz), [F4](runs/fixture-f4.json.gz), [F5](runs/fixture-f5.json.gz), [F6](runs/fixture-f6.json.gz) |
| [Contacts/Notes results](runs/dependencies.json), [complete trace](runs/dependency-trace.json.gz) | Real public reads, explicit source grants, actual downstream request, missing/denied/incompatible and unknown-result retry checks |
| [Browser report and ordered screenshots](runs/browser/report.json), [workflow explanation](browser.md), [reference history](reference/README.md) | Actual controls, expected and observed per-frame results, state correlation, local times, readable text, failures, persistence and isolation |
| [Interaction checks](runs/interactions/report.json), [Firefox and WebKit runs](revision-2026-12-14.md#browser-engines) and [review checklist](revision-2026-12-20.md) | 30 checks per engine. See the [elapsed arrival](runs/interactions/elapsed-arrival.png) and [ended access window](runs/interactions/elapsed-access.png). Earlier checks cover [Activity after removal](runs/interactions/preference-removed.png), the [past request](runs/interactions/past-request.png), [past service](runs/interactions/past-service.png) and [changed arrival](runs/interactions/changed-arrival.png). Also covers the [saved arrival](runs/interactions/past-arrival.png), [saved breakfast](runs/interactions/past-mornings.png) and [past breakfast overview](runs/interactions/past-breakfast.png). Includes the [service clock](runs/interactions/remaining-morning.png), [confirmed reviews](runs/interactions/confirmed-service.png), [tab icon](#tab-icon), both December 15 fixes for [service links](runs/interactions/no-arrangement.png) and [Activity](runs/interactions/activity-actions.png), the 13 December 14 checks, former guest links and an inspect-only scenario. Includes [conflict recovery](runs/interactions/second-tab-conflict.png) and an [external service update](runs/interactions/unavailable.png). |
| [Browser across all stays](runs/dataset-browser.json) | 727 visits across 96 stays at 320, 390, 768 or 1360 px. The history check checks the labels for 142 submissions, 17 saves and six removals against the original events. In addition, the route matrix checks all 33 patterns on desktop and mobile. The [22 examples](runs/guest-states/index.html) illustrate the checked requests, replies, arrangements and history. Verifies property and booking identity, matching photo, map, facilities and rating, decoded images and absence of overflow or unexpected network activity. |
| [Layout report](layout/report/index.html), [measurements and workflow coverage](layout/README.md) | Five Premier Inn comparisons passed with a mean of 0.5327. Open the local HTML from a checkout for paired screenshots and [supplemental visual comparisons](layout/workflow-gallery.html) |
| [Coverage](data-coverage.md), [field frequencies](../datasets/diversity.json), [dataset declaration](../datasets/declaration.json), [all-seed MCP report](runs/dataset-mcp.json) | Real November guidance, sourced hotel facts and simulated stays over 24 months, prior requests/replies, field distributions, loading, retrieval and check-out guards for all 96 stays |
| [Platform regression report](runs/platform/summary.json) and upstream commands in [commands](runs/commands.json) | Candidate public platform suite, all seven public Web Host browser Apps and Mail reset regression; separately pinned Lyra build/artifact/bridge/browser regression and upstream LifePack manifest/tests/build/seven local paths. Final candidate LifePack checks follow its lock refresh and are reported on the PR; local checks do not establish Harbor container isolation |
| [Notices](../NOTICES.md) | Original code/data license and separate reference-publisher material |

## Tab icon

[Chenngzz’s December 16 review](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/44#issuecomment-7760032003) confirmed both [previous fixes](revision-2026-12-15.md). The one new finding was a 404 on first load. [Commit 38895e5](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/44/commits/38895e5f022e2b07431a84a9e86794c2d78112be) links the [local S mark](../gui/public/favicon.ico) from the [document head](../gui/index.html). The file contains 16, 32 and 48 px versions at the default browser path. The Host, hotel photos, maps, stay data and service flows are unchanged.

Open the Web Host access link in a fresh Chrome profile and check the Network and Console panels. At 1024 × 768 and 390 × 844, Chrome 159.0.8154.107 requested `/favicon.ico` automatically. Before the fix it returned 404 at both sizes. After the fix every icon request returned 200 with `image/x-icon`, with no console errors.

Some headless browsers skip automatic icon requests. The [interaction test](../tests/interactions.cjs) checks the resolved link, fetches it without following redirects and asks the browser to decode it. Look for `favicon` in the [Chromium](runs/interactions/report.json), [Firefox](browsers/firefox.json) and [WebKit](browsers/webkit.json) reports. To run the Chromium check from a fresh checkout, use `npm ci`, `npx playwright install chromium` and `node apps/stayready/tests/interactions.cjs` from the repository root.

## Hash scope and isolation

A report cannot contain its own full-package hash. `scripts/validate-delivery.cjs` copies **every App file except generated `evidence/runs/**`** to a disposable package and computes the public verifier’s ordinary `digestTree` on that exact input. There are no additional file exclusions. Documentation, reference images, schemas, tests, fixtures and all evaluation seeds are included. The manifest lists each input’s exact path, size and SHA-256, then separately lists every retained output artifact except the manifest itself.

Thus `input_sha256` and the reports’ `package_sha256` bind the isolated verification input, **not the final Git tree containing those reports**. The current PR commit binds the complete delivered tree. Run `node apps/stayready/scripts/check-evidence.cjs` to verify that all current non-report App bytes and all retained evidence still match. A direct public verifier against the final checkout legitimately reports a different full-package hash because it also includes the reports. No shared runtime hashing rule is changed.

## Reproduce the delivery

Use Node 22, a Node 18 executable, Playwright 1.56.1/Chromium, and a separate checkout of upstream `a5d737b532bbe3713d831ac755a0a163953011ff` for the independent validator. Place that checkout outside the candidate’s `.git/` directory: Lyra’s Tailwind source discovery otherwise sees a different ignore boundary and rebuilds different CSS. From a public checkout:

```sh
npm ci
npx playwright install chromium
npm ci --ignore-scripts --prefix /absolute/path/to/independent-base/examples/apps/lyra
STAYREADY_BASE_REVISION=a5d737b532bbe3713d831ac755a0a163953011ff node apps/stayready/scripts/validate-delivery.cjs \
  --node18 /absolute/path/to/node18 \
  --base-runtime /absolute/path/to/independent-base/runtime \
  --output /tmp/stayready-new-evidence
node apps/stayready/scripts/check-evidence.cjs /tmp/stayready-new-evidence
```

Choose a new, empty output directory each time. The script creates and removes its own isolated package directory, runs candidate Node 18/22 and independent-base validation, App-only tests/example, fixture controls, real MCP on both runtimes, real dependencies, all evaluation seeds and the actual browser. `NODE_PATH` supplies the pinned browser-test package; this is developer tooling, not a hidden application dependency. Platform regressions run separately from the full public checkout because that suite intentionally tests the platform’s other examples. Reproduction requires no guest credentials, paid services or real reservations.

To retain a new run after successful verification, replace only `apps/stayready/evidence/runs/` with the generated output, then repeat `check-evidence.cjs`. This keeps source inputs stable and exposes any later source or report changes. Browser-only runs support `--output`; the documented GUI startup is in the [App README](../README.md).

## Upstream LifePack dependency lock

The upstream example at `examples/lifepacks/offer-start-date/manifest.json` locks all of `apps/`, `examples/apps/` and their registries. Adding StayReady changes that snapshot even though the example does not use StayReady. Its unrefreshed candidate build therefore fails explicitly with `pale-apps: source integrity mismatch`. Follow the upstream [input-lock instructions](../../../scripts/lifepack/README.md#reproducible-inputs): after committing the final App and its retained reports, refresh only the example manifest's `pale-apps` source revision, source URL and content hash against that retrievable commit. The shared validator, runtime, example behavior and old example evidence remain unchanged.

The retained runner checks the original LifePack example in the independent `a5d737b` checkout, identified by `$BASE` in the commands. Its Docker build copies the complete Apps tree into the agent image. Task command output can reveal later events or expected results in the first session. The [runner](../scripts/validate-delivery.cjs) therefore records LifePack command metadata, elapsed time and exit codes while keeping both output streams out of the package. A nonzero exit still fails validation. [Regression tests](../tests/command-evidence.test.cjs) cover success, failure, timeout and renamed commands. The [evidence checker](../scripts/check-evidence.cjs) rejects unexpected fields in those records.

After the lock refresh, run the Node 18/22 tests and seven scripted paths against the final candidate. For the container check, follow the [upstream Harbor job](../../../.github/workflows/lifepack-example.yml) and run [the upstream checker](../../../tests/lifepack/check-harbor.cjs) on its per-session artifacts. Record candidate results against the final SHA on the PR. Adding the logs here would change the dependency snapshot and expose task data to the agent.

## Hotel data audit

The [record classification and sources](data/record-kinds.md) and the [monthly audit](../datasets/policy-audit.json) document public facts, individual room rates and access information. The [layout report](layout/README.md) uses the five original Premier Inn pages. The [workflow gallery](layout/workflow-gallery.html) is unscored.

## Acceptance boundaries

Author tests, independent reviewer reproduction, CI and maintainer acceptance are separate. The [source ledger](../datasets/observations.json) links the real November guidance, property facts and synthetic service layer. The [comparison scope](reference/alternative-request.md) records the reviewer’s decision on booking-only screens. Submission and acknowledgment leave a service unconfirmed. The browser results cover controlled workflows and do not establish model-agent performance or production readiness.

The browser suite deliberately causes four console/network errors: it drops a write response after a successful commit to exercise safe identical-key retry, fails the follow-up read after a successful save, fails a navigation read to verify bounded recovery, and sends a prohibited management request to verify the Host returns HTTP 403. Each injected request is correlated with its observed failure and recovery; repeated network-error text alone is not a pass. These are expected negative checks, recorded beside their outcomes in the browser report; they must not be silently removed or counted as unexpected application exceptions. A new console error without a corresponding named negative check remains a failure to investigate.
