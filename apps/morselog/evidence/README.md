# Morselog v1 delivery evidence

This is the delivery evidence index for Morselog v1, milestone M1 of the [approved plan](../../../proposals/environment/morselog.md) (PR [#468](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/468)). It follows [`docs/submission-evidence.md`](../../../docs/submission-evidence.md) and the four sections of [`docs/review/app-implementation-checklist.md`](../../../docs/review/app-implementation-checklist.md). Every result below was produced at one App revision. Later commits change only files under `apps/morselog/evidence/`; `git diff --stat c2d95b91 HEAD` shows this.

## Pinned revisions and environment

| Item | Value |
| :--- | :--- |
| App code | commit `c2d95b91565a1e2adc04349e622621c7b1749374` (App 1.0.0, Core API 1.2.0, public runtime 1.6.0) |
| Base runtime | `upstream/main` `2fab224d1a6fe66cf64ad4e5c1882ff47be5335a`, the merge base of this branch |
| Approved plan | `d01a19a` (approval 2026-12-14). Later proposal edits fall under the editable-plan rule (#587) and are listed in the PR's delivery notes |
| Delivered seed | [`seeds/default.json`](../seeds/default.json), 1,703,505 B, sha256 `b4babc28b22916c4ab55e282aaf657ed8a3673fd14603837a2ead18007067af4`, clock `2026-11-18T09:00:00-08:00`, account `acct-maya` (Maya Chen, synthetic), zone `America/Los_Angeles` |
| Node | v22.24.0 on the host; v18.20.8 in `node:18-bookworm` |
| Browser | Chromium 141.0.7390.37 via Playwright 1.56.1 in `mcr.microsoft.com/playwright@sha256:f1e7e01021efd65dd1a2c56064be399f3e4de00fd021ac561325f2bfbb2b837a` (Node v22.20.0). The layout tool uses the same Chromium build through Playwright for Python 1.56.0 in `mcr.microsoft.com/playwright/python:v1.56.0-noble` |
| Viewport | 1920 × 1080 for the layout pairs; 1600 × 1000 for the sequences |
| Registry | [`apps/morselog.registry.json`](../../morselog.registry.json), which registers Morselog alone, so the root `apps.registry.json` and its 7-App runtime test are unchanged |

## Results

| Check | Command (from the repository root unless noted) | Result |
| :--- | :--- | :--- |
| App-only business tests | `cd apps/morselog && npm test` | 56/56 pass on Node 22 and Node 18 |
| Walkthrough | `cd apps/morselog && npm run example` | passes |
| Real Core verification | `npm run app:verify -- --app apps/morselog --output <file>` | 43/43 checks pass on Node 22 and Node 18 ([`runs/verify-node22.json`](runs/verify-node22.json), [`runs/verify-node18.json`](runs/verify-node18.json)) |
| Real MCP tests | `node --test apps/morselog/tests/mcp/core.test.cjs apps/morselog/tests/mcp/default-events.test.cjs` | 6/6 pass on Node 22 and Node 18 |
| CI `public-runtime` equivalent | `node runtime/ci/select-apps.cjs . <base>` then `node runtime/ci/verify-submissions.cjs . <out> <base>`; root `npm test` | selection `{"full":false,"ids":["morselog"]}`; `morselog: PASS` on Node 22 and Node 18; root `npm test` 22/22 stages |
| CI `base-runtime-compatibility` equivalent | `node <trusted-base>/runtime/ci/verify-submissions.cjs <candidate> <out> <base>`, base exported with `git archive 2fab224d` | `morselog: PASS` |
| Browser acceptance | `docker run --rm --network host --user "$(id -u):$(id -g)" -e HOME=/tmp -e NODE_PATH=/deps/node_modules -v <pwnode>:/deps:ro -v "$PWD:/repo" -w /repo mcr.microsoft.com/playwright:v1.56.1-noble node --test --test-reporter=spec apps/morselog/tests/browser/gui.test.cjs` (`<pwnode>` holds Playwright 1.56.1 for Node; `--network host` only lets the container reach the Host on 127.0.0.1) | 16/16 pass in about 304 s. The run wrote the 14 sequences in [`sequences/`](sequences/), 99 screenshots in all; no console errors outside the expected denials |
| Layout comparison | see [`layout/README.md`](layout/README.md) | all 6 pairs scored; average 0.93 against the 0.50 pass mark: **pass** |
| Wording audit | `python3 -I apps/morselog/tests/browser/support/wording-audit.py <captures> apps/morselog/gui` | clean: no GUI string shares 4 or more consecutive words with the Cronometer captures ([`layout/wording-audit.txt`](layout/wording-audit.txt)) |
| Seed rebuild and realism | `cd apps/morselog && node tools/generate-seeds.cjs --seed default --check` | identical bytes; all realism rules hold |
| Coverage | `cd apps/morselog && node tools/coverage.cjs --check` | 14/14 cross-checks; Core `loaded` 9,450 = seed records ([`coverage/coverage.md`](coverage/coverage.md)) |
| Real-data report | `cd apps/morselog && node tools/real-data.cjs --check` | `check_real_data.py` exit 0 ([`data/real-data-report.md`](data/real-data-report.md)) |
| Data builds | `cd apps/morselog && node tools/build-catalog.cjs --check && node tools/build-dri.cjs --check` | identical bytes ([`../data/PROVENANCE.md`](../data/PROVENANCE.md)) |

[`runs/README.md`](runs/README.md) records how the CI-equivalent runs were made from a clean clone.

## Delivery evidence index

| Workflow / requirement | Scope and pinned versions | Reference screenshots | Implemented sequence / actions | Business and MCP tests | Dependency result / files / receipts | Date report / source mapping | Verdict and remaining gap |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Diary day view: 2026-11-16, 14 entries in four meal groups with macro lines, energy summary, target bars and nutrient tables | Required (M1); App `c2d95b91` | [`layout/shots-ref/diary-*.jpg`](layout/shots-ref/) from `cronometer.com/#diary`; pair `diary` 1.00, 8 of 13 facts, reads as the same page | [`sequences/diary/`](sequences/diary/steps.md), [`sequences/navigation/`](sequences/navigation/steps.md) | `tests/workflows/diary.cjs`; browser tests compare each meal line and total with `diary.get` | N/A (read) | [`coverage/coverage.md`](coverage/coverage.md) sample days | Passed |
| Log a food to a meal (approved success case) | Required (M1) | `add-food` pair: 1.00 for the page behind the dialog, 8 of 13 facts; the dialog itself is compared by eye in [`layout/README.md`](layout/README.md) | [`sequences/add-food/`](sequences/add-food/steps.md): search, choose, unit, live preview, add | `diary.cjs`; browser test reads the new entry back over MCP | Receipt `committed`; entry id, rev and version in `steps.md` | N/A | Passed |
| Unit with no conversion is refused (approved error case `no_conversion`) | Required (M1) | N/A (error state) | [`sequences/error-codes/`](sequences/error-codes/steps.md) row 01: the App's real reply, sent through the page's own bridge, since the unit menu offers only the food's units; entry count unchanged | `diary.cjs` | No commit | N/A | Passed |
| Edit, move and delete an entry; copy a meal or a day; day note; complete and reopen | Required (M1) | N/A (no reference state captured) | [`edit-entry/`](sequences/edit-entry/steps.md), [`copy/`](sequences/copy/steps.md), [`day-note/`](sequences/day-note/steps.md), [`complete-reopen/`](sequences/complete-reopen/steps.md) | `diary.cjs`; `tests/mcp/core.test.cjs` | Receipts and versions in each `steps.md` | N/A | Passed |
| Custom foods: create (required fields marked), duplicate name, new version, archive, log | Required (M1) | [`layout/shots-ref/custom-foods-*.jpg`](layout/shots-ref/) from `cronometer.com/#custom-foods`; pair 0.69, 6 of 13 facts (40 foods against the capture account's 3; see the layout README) | [`sequences/custom-food/`](sequences/custom-food/steps.md) | `tests/workflows/foods.cjs` | Receipts in `steps.md` | N/A | Passed |
| Recipes, read-only in v1: list, detail, log a serving | Required (M1, read-only); editing is M2 | [`layout/shots-ref/recipes-*.jpg`](layout/shots-ref/) from `cronometer.com/#custom-recipes`; pair 0.91, 6 of 13 facts | [`sequences/recipes/`](sequences/recipes/steps.md) | `foods.cjs` | Receipts in `steps.md` | Recipes are `mixed` in [`data/record-kinds.md`](data/record-kinds.md) | Passed for M1; recipe editing and the `recipe-editor` pair are M2/M4 |
| Targets: professional sodium cap 1,500 mg from 2026-10-15; raising it without a reason is refused (approved cases) | Required (M1) | [`layout/shots-ref/targets-*.jpg`](layout/shots-ref/) from `cronometer.com/#profile`; pair 1.00, 4 of 13 facts (why: layout README) | [`sequences/targets/`](sequences/targets/steps.md) | `tests/workflows/targets.cjs` | Target versions and receipts in `steps.md` | Target versions by `effective_from` in the coverage report | Passed |
| Biometrics: 132/84 mmHg stored; systolic 400 refused with `implausible_value` (approved cases) | Required (M1); exercise is M2 | `biometrics` pair: 1.00 for the page behind the dialog, 8 of 13 facts; the dialog body differs (layout README) | [`sequences/biometrics/`](sequences/biometrics/steps.md) | `tests/workflows/biometrics.cjs` | `committed` / `implausible_value`, readings unchanged | Readings by local `taken_at` | Passed; the dialog body is a known difference |
| Stale edit, independent MCP write, scenario event | Required (checklist) | N/A | [`stale-conflict/`](sequences/stale-conflict/steps.md), [`external-changes/`](sequences/external-changes/steps.md) | `tests/mcp/core.test.cjs`, `tests/mcp/default-events.test.cjs` | `stale_version`, then the refreshed write commits; `morselog.biometrics.imported` committed | N/A | Passed |
| Reload, back/forward and direct visits restore the same page and state | Required (checklist) | N/A | [`sequences/navigation/`](sequences/navigation/steps.md) | browser tests | N/A | N/A | Passed |
| Errors shown inline; a lost reply retried with the same `request_id` | Required (checklist) | N/A | [`sequences/error-codes/`](sequences/error-codes/steps.md): row 01 real; rows marked "response injected by the test" use a stubbed reply to show each code's message | browser tests | One commit for three sends of one `request_id` | N/A | Passed |
| Denied requests: no CSRF token, `env.*` through `/api/call` | Required (checklist) | N/A | browser test "direct forbidden requests" (no screenshots) | `tests/mcp/core.test.cjs` (the Agent is denied every `env.*` operation and a forged `role` is refused); `app:verify` also checks forged `run_id` | Denied; version unchanged | N/A | Passed |
| Default seed coverage, 2025-01-01..2026-12-31, and real-data provenance | Required (M1) | N/A | N/A | `generate-seeds --check`, `coverage.cjs --check`, `real-data.cjs --check` | Seed sha256 `b4babc28…`; Core `loaded` 9,450 | [`coverage/coverage.md`](coverage/coverage.md), [`data/real-data-report.md`](data/real-data-report.md), [`../data/PROVENANCE.md`](../data/PROVENANCE.md) | Passed. Diary history runs to the clock (2026-11-18), as the approved plan states; 2026-11-19..12-31 holds only a dated target version, and the 18 scenario events in `examples/default-events.json` |
| Scenario events: device syncs, a refused batch, catalog corrections, re-delivery and conflict | Required (plan: 15–20 example inputs) | N/A | N/A | `tests/mcp/default-events.test.cjs` (18 events through real Core, then Agent reads) | Receipts per event; `duplicate:true`; `idempotency_conflict` | N/A | Passed |
| Mail 1.3.0 notices | Deferred (M3) | N/A | N/A | N/A | Not declared | N/A | Not applicable in v1 |
| Layout pairs `recipe-editor`, `trends` and `sharing`; the share preview | Deferred (M2–M4) | `recipe-editor` and `sharing` captured, not scored in v1 | N/A | N/A | N/A | N/A | Not applicable in v1 |
| Full control sweep | Deferred (M4); every v1 control is exercised by the browser tests | N/A | Disabled controls listed in [`../gui/README.md`](../gui/README.md) | browser tests | N/A | N/A | Passed for v1 pages |

## Reference captures

The Cronometer references are pages of Cronometer's own web app, saved as MHTML ("Save as, Webpage, Single File") from a free account made only for this capture. It holds an invented profile and made-up entries, and its name and email were anonymized before saving. The pages were captured on 2026-12-18 between 05:02 and 05:11 UTC (the evening of 2026-12-17 in Los Angeles). [`layout/README.md`](layout/README.md) gives each page's original URL and capture time. The MHTML files are not in this repository. They are kept in the author's private tracking repository and are available to reviewers on request. What the repository holds is the rendered reference screenshots in [`layout/shots-ref/`](layout/shots-ref/), each checked for personal data before committing, and their measured facts in [`layout/reference.json`](layout/reference.json).

The free plan shows biometrics only as the Add Biometric dialog, so that pair compares dialogs. The free plan shows Sharing → Professionals with an empty list; sharing is M3 and is not compared in v1.

## Integrations

v1 claims no integration. `contribution/contribution.json` declares no required Apps or services (`dependencies.required_apps: []`) and nothing in `messaging.publishes`, and `app.json` has `dependencies: []`. The Mail 1.3.0 notices (invite, scope change, revoke, proposal) are M3 and remain outside this delivery.

## Out-of-scope controls in v1

Controls for later milestones are shown disabled with the reason "Coming in a later version", or are absent: exercise, fasting, trends, sharing, recipe editing, profile editing, weight goals, the water card and the low-carb planner. [`../gui/README.md`](../gui/README.md) lists them.

## Remaining work

See the App README's [Remaining work](../README.md#remaining-work).

- **M2:** recipe editing, exercise with MET values, trends and export.
- **M3:** sharing, the share preview, proposals and the Mail integration.
- **M4:** the four alternative seeds, the `recipe-editor`, `trends` and `sharing` layout pairs, and the full control sweep.
- **M5:** independent validation and a fresh-checkout reproduction.
