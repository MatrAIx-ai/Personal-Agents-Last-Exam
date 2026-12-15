# PawStay delivery evidence · December 15

[Implementation a06d415](https://github.com/QYechang/Personal-Agents-Last-Exam/commit/a06d4153927fdec28c700500c009a58e368416b8) addresses [Jasonya's December 6 review](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/250#issuecomment-7456035306) of `9dc408d2`. The [approved scope](https://github.com/QYechang/Personal-Agents-Last-Exam/blob/2e8678e52e00e6aa83ee8c5a6b1d5e37885ea9d2/proposals/environment/pawstay.md) covers four workflows. **The public Rover search comparison is incomplete.** The other three workflows are unmeasured for the reasons below.

[Validation and failure analysis](validation.md) · [Individual checks](validation-results.json) · [Source manifest](manifest.json) · [Browser steps and viewports](browser-report.json) · [Contract and provider events](../docs/contract.md)

## December 15 recheck

The [first submission](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/250#issuecomment-7393819649) was `c0edd42` on December 3. The [December 7 revision](https://github.com/QYechang/Personal-Agents-Last-Exam/commit/a40b5dc4a887ddbf501549ac16ac9da610a26f7b) includes the revised implementation and its evidence. All 66 files outside this evidence directory matched the implementation manifest on recheck.

The [upstream verifier](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/tree/ee1be4bf7f991443a531f49180a6b27f900ba746/runtime/ci) passed 40/40 checks against a clean archive of `a40b5dc` on Node 24.18.1. [Verifier log](verifier-dec15.json). The business suite passed 19/19, real MCP passed 39/39 and the browser suite passed 29/29 with 34 captures and zero page errors. The dataset check reproduced the [published digest](dataset-coverage.json). To repeat the [archive check](validation.md#reproduce-the-upstream-archive-check), use `ee1be4bf7f991443a531f49180a6b27f900ba746` for the base and `a40b5dc4a887ddbf501549ac16ac9da610a26f7b` for the candidate.

The [December 15 layout recheck](layout/README.md#december-15-recheck) reproduced the candidate image and the same blocked reference. **0 of 1 pairs scored**. A redacted live capture and visual review remain open.

## Workflow evidence

| Workflow / requirement | Scope and versions | Reference comparison | Ordered implementation evidence | Business / real MCP validation | Verdict / remaining gap |
| --- | --- | --- | --- | --- | --- |
| Pet profiles | Required GUI + MCP; App 1.0.0, Core API 1.2.0 | N/A. Editing a pet requires sign-in and a pet profile. | [Start](screenshots/01-profile-start.png) → [edit](screenshots/02-profile-edit.png) → [preview](screenshots/03-profile-preview.png) → [saved](screenshots/04-profile-saved.png) | `npm test`: accepted stay care unchanged; browser write inspected through independent MCP and reload | Functional pass, layout unmeasured |
| Provider selection / booking | Required GUI + MCP | [Public search](layout/README.md) requires a redacted live capture | [Search](screenshots/05-search-provider.png) → [request preview](screenshots/06-request-preview.png) → [pending](screenshots/07-request-pending.png) → [provider offer](screenshots/08-provider-offer.png) → [confirmation](screenshots/09-confirm-offer-preview.png) → [reservation](screenshots/10-reservation-confirmed.png) | Compatibility, last-slot holds, concurrent real MCP confirmation, exact retries/conflicting IDs, no premature charge | Functional pass; reference comparison pending |
| Version-specific care acknowledgment | Required GUI + MCP; PawStay-specific contract | N/A. Rover has no equivalent revision-acceptance page. | [Accepted care](screenshots/11-care-start.png) → [publication preview](screenshots/12-care-preview.png) → [unresolved](screenshots/13-care-unresolved.png) → [provider accepted](screenshots/14-care-accepted.png) | Old/new acceptance ordering, capability mismatch, exact provider revision, actual Infra event and duplicate/conflict tests | Functional pass; human workflow review pending |
| Stay changes / fulfillment | Required GUI + MCP; PawStay-specific provider events | N/A. Requires sign-in to a real booking with a sitter. | [Extension preview](screenshots/15-extension-preview.png) → [pending](screenshots/16-extension-pending.png) → [rejected](screenshots/17-extension-rejected.png); [cancel preview](screenshots/18-cancel-preview.png) → [cancelled](screenshots/19-cancelled.png); [actual service](screenshots/22-provider-service.png) → [care timeline](screenshots/23-timeline.png) → [actual checkout](screenshots/26-provider-checkout.png) | Original stay preserved, additional charges only, uncovered interval preview, provider-only arrival/checkout, atomic actual handover domain test | Functional pass, layout unmeasured |
| GUI failures and narrow viewport | Required | App stylesheet and local images on shared Host | [Stale version](screenshots/20-stale-error.png), [invalid input](screenshots/21-invalid-error.png), [mobile](screenshots/24-mobile-profile.png), [denied write](screenshots/25-denied-write.png) | Browser errors must be zero, no horizontal overflow, direct guessed management request denied, read-only policy unchanged | Automated browser evidence; human usability review pending |
| Dataset coverage and loading | Required; 100% synthetic, Etc/UTC | No collected pet/provider records | [Coverage report](dataset-coverage.json); source `../fixtures/dataset.json`; generator `../scripts/dataset.cjs` | Deterministic byte/hash check; all 24 months, per-source and global deduplicated dates/gaps; actual full seed load and Agent retrieval | Automated pass; realism/provenance review pending |
| Reset scope | Required `app_instance` | Not applicable | [Contract](../docs/contract.md) | Real MCP reset restores data/time/receipts, preserves another App and another run, then reproduces same domain receipt | Automated pass |
| Runtime / dependencies | Required public Core + Web Host; no other App dependency | Not applicable | [Validation summary](validation.md) and [source manifest](manifest.json) | Candidate and separately archived upstream verifier on Node 24.18.1 | See versioned results; public CI and maintainer acceptance remain separate |

## Images and responsive views

All nine [local JPEGs](../gui/public/images) were generated for PawStay with OpenAI ImageGen on December 7, 2026. A synthetic set of six boarding portraits, two dogs and a boarding interior was divided into individual images and encoded as JPEG. The images depict fictional households. They use no Rover photographs, profiles, customer data or third-party stock assets. The [manifest](manifest.json) records each binary digest. The shared Host serves these static files via `web.root` and the App stylesheet via `web.style`.

| View | Desktop | Phone |
| --- | --- | --- |
| Find boarding | [1280](screenshots/boarding-1280.png) | [390](screenshots/boarding-390.png) |
| My pets | [1280](screenshots/pets-1280.png) | [390](screenshots/pets-390.png) |
| Stays & care | [1280](screenshots/stays-1280.png) | [390](screenshots/stays-390.png) |
| Timeline | [1280](screenshots/timeline-1280.png) | [390](screenshots/timeline-390.png) |

The [layout run](layout/README.md) measured the [1440 px candidate](layout/shots-app/boarding-87713743bce6bb3c51ffad8be72e728c323bf158234dd06584de2fdca8b0aed9.jpg). A bot check prevented the public reference measurement. The [report](layout/report/index.html) has zero scored pairs out of one. A redacted live search capture and a same-width human comparison remain outstanding.

## Reproduction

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

The [December 3 follow-up](dec03-review.md) records two earlier author-side Agent smoke trials and November city-level price observations. [Jasonya's independent reproduction](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/250#issuecomment-7456035306) covers the previous build. [GitHub recorded the original submission on time](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/250#issuecomment-7264908715). The current revision awaits reviewer validation.
