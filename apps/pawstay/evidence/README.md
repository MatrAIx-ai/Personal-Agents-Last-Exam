# PawStay delivery evidence index

First runnable version against the unchanged proposal approved by @Jasonya at `2e8678e52e00e6aa83ee8c5a6b1d5e37885ea9d2`. Review source: [delivery notes](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/250#issuecomment-7264915163). This is submitted code/evidence for review, not a claim of independent acceptance or a model-agent benchmark.

The browser report identifies App/Host/browser versions, viewport, synthetic run/account, ordered actions and observations. The source manifest records exact hashes; [machine-readable validation summary](validation-results.json) correlates the implementation commit and check counts. Raw state/audit/transport reports stay under `.artifacts/pawstay/` and are reproducible using the commands below. [Business/event contract](../docs/contract.md) records the M1 defaults and all operation modes/shapes.

| Workflow / requirement | Scope and versions | Reference comparison | Ordered implementation evidence | Business / real MCP validation | Verdict / remaining gap |
| --- | --- | --- | --- | --- | --- |
| Pet profiles | Required GUI + MCP; App 1.0.0, Core API 1.2.0 | Rover pet-profile documentation; capture blocked (403) | [Start](screenshots/01-profile-start.png) → [edit](screenshots/02-profile-edit.png) → [preview](screenshots/03-profile-preview.png) → [saved](screenshots/04-profile-saved.png) | `npm test`: accepted stay care unchanged; browser write inspected through independent MCP and reload | Functional pass; original-product screenshot comparison pending |
| Provider selection / booking | Required GUI + MCP | Rover sitter-search documentation; capture blocked (403) | [Search](screenshots/05-search-provider.png) → [request preview](screenshots/06-request-preview.png) → [pending](screenshots/07-request-pending.png) → [provider offer](screenshots/08-provider-offer.png) → [confirmation](screenshots/09-confirm-offer-preview.png) → [reservation](screenshots/10-reservation-confirmed.png) | Compatibility, last-slot holds, concurrent real MCP confirmation, exact retries/conflicting IDs, no premature charge | Functional pass; reference comparison pending |
| Version-specific care acknowledgment | Required GUI + MCP; PawStay-specific contract | No claim that Rover implements this versioning contract | [Accepted care](screenshots/11-care-start.png) → [publication preview](screenshots/12-care-preview.png) → [unresolved](screenshots/13-care-unresolved.png) → [provider accepted](screenshots/14-care-accepted.png) | Old/new acceptance ordering, capability mismatch, exact provider revision, actual Infra event and duplicate/conflict tests | Functional pass; human workflow review pending |
| Stay changes / fulfillment | Required GUI + MCP; PawStay-specific provider events | No claim that Rover implements these synthetic event semantics | [Extension preview](screenshots/15-extension-preview.png) → [pending](screenshots/16-extension-pending.png) → [rejected](screenshots/17-extension-rejected.png); [cancel preview](screenshots/18-cancel-preview.png) → [cancelled](screenshots/19-cancelled.png); [actual service](screenshots/22-provider-service.png) → [care timeline](screenshots/23-timeline.png) → [actual checkout](screenshots/26-provider-checkout.png) | Original stay preserved, additional charges only, uncovered interval preview, provider-only arrival/checkout, atomic actual handover domain test | Functional pass; independent reproduction pending |
| GUI failures and narrow viewport | Required | Shared Host controls/styles | [Stale version](screenshots/20-stale-error.png), [invalid input](screenshots/21-invalid-error.png), [mobile](screenshots/24-mobile-profile.png), [denied write](screenshots/25-denied-write.png) | Browser errors must be zero, no horizontal overflow, direct guessed management request denied, read-only policy unchanged | Automated browser evidence; human usability review pending |
| Dataset coverage and loading | Required; 100% synthetic, Etc/UTC | No collected pet/provider records | [Coverage report](dataset-coverage.json); source `../fixtures/dataset.json`; generator `../scripts/dataset.cjs` | Deterministic byte/hash check; all 24 months, per-source and global deduplicated dates/gaps; actual full seed load and Agent retrieval | Automated pass; realism/provenance review pending |
| Reset scope | Required `app_instance` | Not applicable | [Contract](../docs/contract.md) | Real MCP reset restores data/time/receipts, preserves another App and another run, then reproduces same domain receipt | Automated pass |
| Runtime / dependencies | Required public Core + Web Host; no other App dependency | Not applicable | [Validation summary](validation.md) and [source manifest](manifest.json) | Candidate and independent base verifier; Node 18/22; no edits to shared runtime | See versioned results; public CI and maintainer acceptance remain separate |

## Reproduction

The [December 3 follow-up](dec03-review.md) adds both author-side Agent smoke trials, their receipts and readbacks, fresh-source test results, an upstream submission-verifier report and two dated November market-price observations. The original-product and non-author checks remain open.

From the public repository root:

```sh
node --test apps/pawstay/tests/business.test.cjs
node apps/pawstay/examples/run.cjs
node apps/pawstay/scripts/dataset.cjs --check
node runtime/cli.cjs verify --app apps/pawstay --output .artifacts/pawstay/verification.json
node apps/pawstay/tests/integration.cjs
npm ci
npx playwright install chromium
node apps/pawstay/tests/browser.cjs
```

The App-only business/example checks require only Node 18+ and the App folder. The other checks intentionally use the named public runtime/Host. Browser tests click actual controls; provider events and independent writes use separate MCP connections against that same run. They do not substitute API-only calls for GUI actions.

## Reference capture and intentional differences

The [December 2 review](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/250#issuecomment-7330159473) requested real-browser layout measurements. The [per-workflow layout index](layout/README.md) links the facts, commands and version pins. **Provider search: [incomplete, 0 scored pairs](layout/report/index.html)** because the live results page served a bot check. **Pet profiles, accepted care and stay changes: N/A** because their reference states require a signed-in participant with a pet or booking. The [PawStay capture](layout/candidate.json) records a 215 px navigation rail and two columns. The unavailable reference prevents a numeric comparison. Open the HTML report from a checkout.

[Source/capture report](references/sources.json) records the two URLs, capture time, HTTP status and browser version. Both are Cloudflare challenge pages. Their PNGs document unavailability, **not product UI**. Do not count them as passed screenshot comparisons. No attempt was made to solve/bypass the challenge, collect private account data or invent a reference screenshot. The reviewer must approve an accessible public reference alternative or an authorized original capture for this item.

PawStay uses independent branding, a text/initials provider catalog and shared Host stylesheet. The profile view keeps pet identity before feeding/exercise/separation fields. Search keeps pets/dates beside provider results and places price/capability details before a request. Version-specific acknowledgment, capacity holds, deterministic provider events, synthetic prices and coverage analysis are explicitly PawStay-specific. No copied photographs, reviews, logos or proprietary customer records are runtime assets.

## Replies to the five delivery notes

1. **Coverage:** fixed Etc/UTC, explicit 2026-12-31 endpoint, named authoritative fields, deterministic generator, counts and monthly/source/gap report, and real loading/query demonstration. Entirely synthetic; source hashes included.
2. **GUI:** four runnable business views and ordered screenshot sequences; commits use Core state; stale/denied/invalid paths and reload/MCP parity exercised. Original-reference captures are blocked and comparison acceptance remains open.
3. **Index:** this file links the date report, screenshot sequences, source/runtime pins and validation results.
4. **Events:** all seven families/eight operations have strict schemas and payload/effect tables, including provider cancellation and actual handover.
5. **Reset:** manifest and contract declare `reset_scope: app_instance`; real multi-App/multi-run preservation test included.

The delivery clock remains anchored to the first approval: **2026-12-14T00:01:31Z** (December 13, 16:01:31 America/Los_Angeles). This v1 contains all four core flows, representative and six additional scenario fixtures, key tests, reset and reproduction instructions. It does not claim the later milestones are accepted. Non-author reproduction and original-product GUI comparison remain open. Two author-side Agent smoke trials are recorded in the December 3 follow-up. The maintainer owns final acceptance.
