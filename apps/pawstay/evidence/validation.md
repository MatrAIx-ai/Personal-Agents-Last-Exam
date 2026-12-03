# Validation of the first runnable version

The table below records the December 1 baseline. See the [December 3 follow-up](dec03-review.md) for the completed author-side Agent smoke trials, a newer pinned verifier and fresh-source reproduction. GitHub recorded the [first-version submission](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/250#issuecomment-7264908715) on time.

Executed December 1, 2026 America/Los_Angeles (raw reports use UTC). App 1.0.0; no shared runtime, existing App or approved proposal file was changed. [Source manifest](manifest.json) records portable text hashes and exact runtime revisions. [Browser report](browser-report.json) records versions, run/account, checks and every screenshot action. Counts below reflect executed checks, not planned work.

| Check | Actual result |
| --- | --- |
| App-only business tests | **19 passed**, zero failed/skipped; Node built-ins only |
| App-only executable example | Passed; request → provider offer → household confirmation, preserving exact care references |
| Dataset reproduction | Passed; delivered data matches deterministic generation and SHA-256; **416 total business records**, including **264 activity records on 264 distinct dates**, all **24 months**; monthly/per-source gaps disclosed |
| Real Agent/Infra MCP | **37 passed**; separate processes, concurrent last-place offers and confirmation, duplicate/conflicting IDs, stale writes, actual provider acknowledgment, read-only clock advancement, full-history load/query, reset/replay and other-App/run preservation |
| Real Chromium workflows | **16 passed**, **26 ordered screenshots**, zero JavaScript errors; Chromium **141.0.7390.37**, Playwright **1.56.1**, desktop **1440×1000**, mobile **390×844** |
| Candidate verifier, Node 18.20.8 | **40 passed**, App-only tests/example both passed |
| Candidate verifier, Node 22.16.0 | **40 passed**, App-only tests/example both passed |
| Independent current-main verifier, Node 22.16.0 | **40 passed**, from downloaded public main **`a53babc328865678d04ca6d971ae7e4e0a3273ca`**, runtime **1.6.0** / Core API **1.2.0** |
| Shared SDK contracts / derived declarations | Passed `require('./runtime/sdk/sync.cjs').sync({check:true})` |
| Fresh committed App archive | All 19 App-only tests and deterministic data check passed after extracting `git archive`; no installed dependency or sibling runtime needed |
| Repository-wide contract build check | Existing baseline failure in `examples/apps/mail/schemas/router-message.schema.json`; reproduced in a clean archive of unchanged base **`7a05aa958c824143ab9eee1aa21c2dfacd8be31a`**. PawStay does not modify that file, the builder or shared runtime. Package verification and SDK declarations pass independently. |
| Rover original-reference capture | Both specified support URLs returned **HTTP 403 / “Just a moment...”**. Captures/report preserved as unavailable evidence; original-product comparison is **not passed**. |
| Non-author reproduction / acceptance | **Not run** here; maintainer/reviewer action |
| Model-agent smoke trials | **Not run**; no paid model calls or user-simulator results are claimed |

Candidate platform pin: repository **`7a05aa958c824143ab9eee1aa21c2dfacd8be31a`**, the approved proposal’s base, public runtime **1.6.0**, Core API **1.2.0**. All App tool/state/event integration uses those public contracts. The independent verifier is selected from live `main` and was downloaded without modifying this branch’s runtime. No external App package is required by PawStay; Notes is used only by the reset-isolation test, never as a business dependency.

Reproduce Node matrix (cached/downloadable Node executables; no App dependency install):

```sh
npx --yes --package=node@18.20.8 node runtime/cli.cjs verify --app apps/pawstay --output .artifacts/pawstay/node18.json
npx --yes --package=node@22.16.0 node runtime/cli.cjs verify --app apps/pawstay --output .artifacts/pawstay/node22.json
```

To reproduce independent compatibility, obtain the exact public base revision above, run its `runtime/cli.cjs verify`, and pass the absolute path of this `apps/pawstay` package. The raw report includes the entire submitted-package SHA-256, tests and individual checks. Runtime and browser tests use temporary, isolated synthetic state and clean up their own temporary directories; they do not require credentials, hosted services or real payments.

All required first-version workflows are implemented and exercised. Remaining acceptance work is explicitly the original-reference comparison, human realism/usability review, non-author reproduction, any separately authorized model trials, and CI/lifecycle submission on a published commit. Local successful tests do not grant `contribution-ready` or maintainer acceptance.
