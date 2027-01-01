# Uber 0.8.0 review evidence

The [approval record](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/476#issuecomment-8273578889) covers the [ten-city design](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/b095b87c82d610e66d340718df225cf37ebb20b2/proposals/environment/uber.md), including the account-scoped event selector. See the [v1 delivery guide](../V1_DELIVERY.md) and [responses to reviewer feedback](REVIEW_REQUESTS.md). The results below describe the retained local run. Implementation acceptance is pending.

| Test | Result |
| --- | --- |
| [Clean-room stages](runs/ten-city/clean-room-report.json) | 41 passed, including candidate and public-base validation |
| [Prewritten event acceptance](runs/ten-city/artifacts/scenarios.json) | Driver cancels A, no-match rollback, explicit B booking, duplicate cancellation replay, one paid settlement and identical reset |
| [Ten cities × four outcomes](MATRIX.md) | 40 pairs and 80 executions with identical reset replay |
| [Reservations and guest rides](runs/ten-city/artifacts/booking/report.json) | 150 checks |
| [Requirements and driver cancellation](runs/ten-city/artifacts/requirements/report.json) | 90 checks |
| [Rider pages](runs/ten-city/artifacts/web-pages/report.json) | 29 checks, Chromium 141.0.7390.37 |
| [Public geography and private histories](HISTORICAL_DATA.md) | 614 provisional places, 37,244 directed routes and 3,360 synthetic trips |

[Workflow captures](WORKFLOWS.md) include the [Boston desktop quote](runs/ten-city/artifacts/cities/boston-quote.png) and [mobile reservation](runs/ten-city/artifacts/booking/boston-mobile-quote.png). See the [comparison gallery](references/comparison.html), [layout eligibility](references/README.md), [image credits](../gui/credits.txt), [scope limits](SCOPE.md) and [reproduction instructions](CLEAN_ROOM.md).

Tested source `92330a6b47d724bda55ccce8146b2948d26efaba` against public baseline `43bb3f3ab2cf2c48863205ce97470c325d1ab6ca`. [Source manifest](runs/ten-city/source-manifest.json) covers 998 files, payload SHA-256 `faa4204fa1bdee6db21fbfa75d32d5ad2d9f40ae7d96774b3616bc74bb5c8751`. The [retained evidence manifest](runs/ten-city/artifact-manifest.json) covers 171 files. Only one run is published. It includes representative screenshots, full test outcomes and all paired scenario records. Repeated captures and redundant seed snapshots are omitted.

The LifePack example manifest matches upstream. The [separate LifePack check](CLEAN_ROOM.md#lifepack-example) uses the example's pinned Apps revision, as specified by the upstream workflow. The 41 Uber stages above exclude that check.
