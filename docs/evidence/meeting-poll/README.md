# Meeting Poll implementation delivery

Implements the scope approved at `452314ca5bc7e73132496362cf7c2ab19b540e11` in PR #179. The approved proposal file is unchanged. Public runtime 1.6.0 / Core API 1.2.0 / contribution contract 0.4.0; independent base is `4d815e7c733d100a6783b1d59048c7eb0e450af6`. The current App package digest is `e1fe13bd8e41dbb8af8de8b7185cc0ff1de3d4f131adb14843fd6aea9a25f0f9`; tested source is `e265ad81be418faf296ef3c36b33ff6fe4366f24`. [GUI follow-up](GUI.md) supplies live same-role creation comparisons, explicit N/A states, desktop/mobile workflows, 14 post-operation reload and Agent readback checks and fresh browser/MCP/public-runtime evidence. Reports under `reports/gui-v5/` bind to the current digest. Evidence-only commits retain identical App bytes.

[Data-realism revision](REALISM.md) documents the unchanged 192-poll corpus. Its earlier reports remain in `reports/realism-v2/`; current loading/query/reset checks have been rerun under `reports/gui-v5/`. Original v1 reports remain bound to `246dee841b668fad1b2144e5ab0cf098ddc26811` and digest `177b0df3300446bed7637ba156715f675585e541301d6155e0f4efe6ce2d5a9a`. The model trials are historical evidence, not a fresh run of this GUI revision.

## Public-preview follow-up (same App bytes)

[Live participant-facing preview evidence](references/preview-v1/README.md) now adds
real Doodle desktop/mobile choice interactions and a qualitative side-by-side gallery.
The original explicitly prevents submission in preview mode. Fresh local participant
checks demonstrate save, withdraw, reload and independent Agent readback; the full
56-check / 14-reload browser suite also passed again. This documentation-only update
preserves the exact App digest and all prior package validation.

The five authenticated original states remain N/A. The evidence proposes a documented
alternative for human review; it does not claim authenticated end-to-end parity or
reviewer approval. Current creation-layout scores remain 0.95 desktop and 1.00 mobile.

## Reproduce

Use Node 22.16.0 (also verified under Node 18.20.8), then from repository root:

```sh
node apps/meeting-poll/scripts/contracts.cjs --check
node apps/meeting-poll/scripts/fixtures.cjs --check
node apps/meeting-poll/scripts/evaluation.cjs --check
node --test apps/meeting-poll/tests/business.test.cjs
node apps/meeting-poll/tests/evaluation.cjs
node apps/meeting-poll/tests/integration.cjs
node apps/meeting-poll/tests/reference-controls.cjs
node runtime/cli.cjs verify --app apps/meeting-poll --output .artifacts/meeting-poll/common.json
npm ci
npx playwright install chromium
node apps/meeting-poll/tests/browser.cjs
```

For independent compatibility, extract/check out the base revision separately and invoke its unchanged `runtime/cli.cjs verify --app <absolute-candidate-app> --output <report>`. Set `PALE_REPORT_DIR` to retain results separately. Actual commands use no private runtime. App startup is documented in [README](../../../apps/meeting-poll/README.md). Model trials additionally need the configured API credential in the environment, never an artifact.

## Results

| Requirement | Result | Evidence |
| --- | --- | --- |
| Standalone business and data reproducibility | 15/15 passed | TAP retained in [common report](reports/gui-v5/common.json) |
| Public runtime, Node 22 | 38/38 passed | [Report](reports/gui-v5/common.json) |
| Public runtime, Node 18 | 38/38 passed | [Report](reports/gui-v5/node18.json) |
| Untouched pinned base validator | 38/38 passed | [Report](reports/gui-v5/base-validator.json) |
| Current App-specific real MCP | 32/32 passed | [Report](reports/gui-v5/integration.json) |
| Current real Chromium GUI | 56/56 passed, plus 14 post-action reload/readback comparisons | [Ordered demonstration and reference comparison](GUI.md), [raw state/assertions](reports/gui-v5/browser.json) |
| Full-window evaluation data | 24/24 partitions loaded, queried and reset | [Report](reports/gui-v5/evaluation-load.json), [dataset](../../../apps/meeting-poll/evaluation/README.md) |
| Positive/no-op/wrong/partial controls | Passed | [Log](reports/reference-controls.log) |
| Original v1 frozen model smoke | 4/4 passed at `246dee8` | [Batch](reports/model/agent-smoke.json), traces [0](reports/model/smoke-0.json), [1](reports/model/smoke-1.json), [2](reports/model/smoke-2.json), [3](reports/model/smoke-3.json) |
| Live reference layout | Mobile 1.00 pass; desktop 0.95 pass | [Reports and N/A coverage](../../../apps/meeting-poll/evidence/layout/README.md) |
| Human realism/workflow reproduction and acceptance | Pending reviewer | Automated checks do not supply this decision |

The 192 synthetic polls cover every month in 2025–2026. The actual report contains 4796 dated records and 545 globally distinct UTC dates, spanning 2025-01-01 through 2026-12-31; zero invalid/out-of-window records. The [coverage report](../../../apps/meeting-poll/evaluation/coverage.json) retains per-source/month/date counts and every gap. Candidate dates denote proposed occurrences, not confirmed historical attendance. Real-record count is zero, as disclosed in the approved synthetic-only plan.

The two frozen model configurations are `gpt-4.1-mini-2025-04-14` and `gpt-4.1-2025-04-14`, temperature 0, maximum 10 rounds and 1,200 completion tokens per round. Each ran ordinary and changed-response scenarios through Agent tools only. All four confirmed the required slot without changing the other poll. Total usage: 31269 prompt tokens and 535 completion tokens. Conservative reservation was US$2.31309 of a US$30 cap; this is not invoice pricing. These are Environment usability checks, not Task qualification.

## Retained history and remaining review

[Preapproval evidence](historical-preapproval/NOTICE.md) retains previous model transport failures and the older package's results; none substitutes for the current reports. The current GUI/MCP/data/compatibility checks passed. The live #319 layout measurements are separate: mobile creation 1.00 (pass), desktop creation 0.95 (pass). The [GUI index](GUI.md) documents the functional week calendar and five inaccessible original states still marked N/A. Official help captures are qualitative only. The current revision adds role-specific participant screenshots, true route restoration and Agent readback after every successful browser action. [Artifact manifest](reports/gui-v5/manifest.json) records hashes. Lyra's pinned browser suite passed 12 checks as an implementation-quality reference; it is not the layout reference. The original v1 model batch remains historical and was not rerun. Runtime code, global registry, business contracts, evaluation data and CI workflows are unchanged. Earlier GUI v3/v4 reports remain under `reports/gui-v3/` and `reports/gui-v4/` and are not current validation. Existing public/base CI checks are complemented by the separate App-specific browser and dataset commands above.

No cross-App delivery, remote authentication, real calendar/email, media or recurring meeting integration is claimed. Human review of usability, data realism, the intentional reference-product differences and final commit-bound acceptance remains pending. This submission does not self-approve or merge the contribution.

## Calendar revision validation

The final source is `e265ad81be418faf296ef3c36b33ff6fe4366f24`; the package includes the completed layout reports
before its digest is computed. Reports above bind to this same package. The
approved proposal, business contracts and 192-poll evaluation corpus are unchanged.
The LifePack `pale-apps` source lock was refreshed using the official hashing function;
[all 39 LifePack tests passed](reports/gui-v5/lifepack-tests.log). No workflow/runtime
changes differ from upstream. Original-account/private-link N/A coverage is deliberately
unchanged in the calendar revision; the subsequent public-preview follow-up above
adds real pre-submit reference evidence and proposes an alternative for human review.
