# Morselog v2 delivery evidence

This is the delivery evidence index for Morselog 2.0.0: milestones M1 to M3 of the [plan](../../../proposals/environment/morselog.md) and the additions of its section 5, which answer the delivery review of 2026-12-22 (PR [#468](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/468)). It follows [`docs/submission-evidence.md`](../../../docs/submission-evidence.md) and [`docs/review/app-implementation-checklist.md`](../../../docs/review/app-implementation-checklist.md). Every result below was produced at App commit `47d619dd`; later commits change only files under `apps/morselog/evidence/` (`git diff --stat 47d619dd HEAD`).

## Pinned revisions and environment

| Item | Value |
| :--- | :--- |
| App code | commit `47d619dd496163027b57ebe8170232e339fd5479` (App 2.0.0, Core API 1.2.0, public runtime 1.6.0) |
| Base runtime | `2fab224d1a6fe66cf64ad4e5c1882ff47be5335a`, the merge base of this branch with `main` |
| Delivered seed | [`seeds/default.json`](../seeds/default.json), 1,846,793 B, sha256 `4ef3a31fc6391336ae552222b8dccc727b352f62f3f0c38764a9d7f8fcafaa59`, clock `2026-11-18T09:00:00-08:00`, account `acct-maya` (Maya Chen, synthetic), zone `America/Los_Angeles`. A standard run opens it |
| Catalog | [`data/catalog.json`](../data/catalog.json), 18,770 foods, 94 nutrients, 7,083,170 B, sha256 `b3f4b6ec80dfb16e8a1bf9aa8bf8dc86e8bc614afee71f1665632e459ec40edd` |
| Dependency | Mail 1.3.0 (`examples/apps/mail`), registered with Morselog in [`morselog.registry.json`](../../../morselog.registry.json) at the repository root |
| Node | v22.24.0 on the host; v18.20.8 in `node:18-bookworm` |
| Browser | Chromium 141.0.7390.37 through Playwright 1.56.1 in `mcr.microsoft.com/playwright:v1.56.1-noble` (Node v22.20.0) |
| Windows | 1920, 1280 and 390 px for the control sweep and the page checks; 1920 and 1280 px for the layout pairs; 1600 × 1000 for the sequences |

## Results

| Check | Command (from the repository root) | Result |
| :--- | :--- | :--- |
| App-only business tests | `node --test apps/morselog/tests/business.test.cjs` | 147/147 pass on Node 22 and Node 18 |
| Walkthrough | `node apps/morselog/examples/run.cjs` | passes on both |
| Real Core verification | `npm run app:verify -- --app apps/morselog --with examples/apps/mail --output <file>` | 70/70 checks pass on both ([`runs/verify-node22.json`](runs/verify-node22.json), [`runs/verify-node18.json`](runs/verify-node18.json)) |
| Real MCP tests | `node --test apps/morselog/tests/mcp/core.test.cjs apps/morselog/tests/mcp/default-events.test.cjs apps/morselog/tests/mcp/mail.test.cjs` | 14/14 pass on both: 3 core, 3 with the 18 scenario events, 8 for Mail |
| CI `public-runtime` equivalent | `node runtime/ci/select-apps.cjs . <base>`, `node runtime/ci/verify-submissions.cjs . <out> <base>`, `npm test` | selection `{"full":false,"ids":["morselog"]}`; `morselog: PASS`; root `npm test` 22/22 stages; all on both |
| CI `base-runtime-compatibility` equivalent | `node <trusted-base>/runtime/ci/verify-submissions.cjs <candidate> <out> <base>` | `morselog: PASS` on both |
| Browser tests | see [`../gui/README.md`](../gui/README.md#browser-tests) | 86/86 pass on Node 22 and Node 18; every write is read back through a separate MCP connection |
| Control sweep | `tests/browser/sweep.test.cjs`, then `node apps/morselog/tools/sweep-report.cjs <dir>` | 34 pages at 1920, 1280 and 390 px: 3,304 controls clicked, 0 problems, none left out ([`sweep/controls.md`](sweep/controls.md)) |
| Layout comparison | see [`layout/README.md`](layout/README.md) | average 0.76 over 8 pairs at 1920 px and 0.71 at 1280 px, against the pass mark 0.50: **pass** |
| Wording audit | `python3 -I apps/morselog/tests/browser/support/wording-audit.py <captures> apps/morselog/gui` | clean: no GUI text shares four or more consecutive words with the captures ([`layout/wording-audit.txt`](layout/wording-audit.txt)) |
| Seed rebuild and realism | `node apps/morselog/tools/generate-seeds.cjs --seed default --check` | identical bytes; all realism rules hold |
| Coverage | `node apps/morselog/tools/coverage.cjs --check` | 19/19 cross-checks; Core `loaded` 10,473 = seed records ([`coverage/coverage.md`](coverage/coverage.md)) |
| Real-data report | `node apps/morselog/tools/real-data.cjs --check` | `check_real_data.py` exit 0 ([`data/real-data-report.md`](data/real-data-report.md)) |
| Food lookup sample | `node apps/morselog/tools/lookup-sample.cjs --check` | 558 of 604 everyday foods found (92.4%), 537 of them in a household unit; gaps listed ([`lookup/lookup.md`](lookup/lookup.md)) |
| Data builds | `node apps/morselog/tools/build-catalog.cjs --check`, `build-dri.cjs --check`, `build-met.cjs --check` | identical bytes ([`../data/PROVENANCE.md`](../data/PROVENANCE.md)) |

[`runs/README.md`](runs/README.md) says how these runs were made.

## The review of 2026-12-22, item by item

| Item | What was done | Where to look |
| :--- | :--- | :--- |
| 1. Nutrients | 94 nutrients in the six tables of the original, on the diary, foods, recipes, targets and reports. Every nutrient row of the captures is there. Where USDA has no value the row reads "n/a" | [`sequences/diary/`](sequences/diary/steps.md), [`coverage/coverage.md`](coverage/coverage.md) (nutrients section) |
| 2. Features | Exercise, fasting, water and expenditure on the diary; Dashboard, Plans and Support; Macro Schedule, Fasting, Display Settings, Sync a Device, Sharing, Referrals and Your Account; recipes created, edited and imported; weight goals, profile editing and custom measures; branded and restaurant foods | The table below; [`sweep/controls.md`](sweep/controls.md) |
| 2. Food source | The lookup sample: share found, nutrients, serving units, every gap | [`lookup/lookup.md`](lookup/lookup.md) |
| 2. Data from Cronometer | None was collected: its terms rule it out. Public sources stand in; the PR comment asks for a decision | [`data/record-kinds.md`](data/record-kinds.md) |
| 3. 1280 and 390 px | Layouts for both; every address checked at five widths; every control clicked at three | [`sequences/narrow-windows/`](sequences/narrow-windows/steps.md), [`layout/README.md`](layout/README.md) |
| 4. Standard run | `app.json` seeds `seeds/default.json`; `contribution/dataset.json` describes it. `fixtures/minimal.json` is only the App's own tests' | [`../README.md`](../README.md) |
| 5. Local collection | 2,023,861 USDA records downloaded and how the 18,770 were chosen; 1,111 activities, all used | [`data/record-kinds.md`](data/record-kinds.md), [`../data/PROVENANCE.md`](../data/PROVENANCE.md) |
| 6. One date | The seed's first day is 2025-01-02 everywhere | [`coverage/coverage.md`](coverage/coverage.md) |
| Recipe pictures | The repeated picture is gone from the list | [`sequences/recipes/`](sequences/recipes/steps.md) |

## Delivery evidence index

Reference pictures are in [`layout/shots-ref/`](layout/shots-ref/); each pair's differences and reasons are in [`layout/README.md`](layout/README.md). "Records" are the versions and receipts in each `steps.md`.

| Workflow / requirement | Scope | Reference | Implemented sequence | Business and MCP tests | Dependency result | Data | Verdict |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| Diary day: 2026-11-16, 14 foods, energy, targets, scores and nutrient tables | Required | pair `diary` | [`diary/`](sequences/diary/steps.md), [`navigation/`](sequences/navigation/steps.md) | `tests/workflows/diary.cjs`; the browser tests compare each meal line and total with `diary.get` | N/A (read) | [`coverage/coverage.md`](coverage/coverage.md) | Passed |
| Log a food; a unit without a conversion is refused (`no_conversion`) | Required | pair `add-food` | [`add-food/`](sequences/add-food/steps.md), [`error-codes/`](sequences/error-codes/steps.md) | `diary.cjs`, `foods.cjs` | Records | N/A | Passed |
| Edit, move, copy, note, complete and reopen | Required | N/A (no such state captured) | [`edit-entry/`](sequences/edit-entry/steps.md), [`copy/`](sequences/copy/steps.md), [`day-note/`](sequences/day-note/steps.md), [`complete-reopen/`](sequences/complete-reopen/steps.md) | `diary.cjs`, `tests/mcp/core.test.cjs` | Records | N/A | Passed |
| Exercise: 40 minutes of cycling, burn from that day's weight | Required | the diary's toolbar and Expenditure ring | [`exercise/`](sequences/exercise/steps.md) | `tests/workflows/activity.cjs` | Records | 1,111 Compendium activities | Passed |
| Water and fasting | Required (plan §5) | the diary's water card and FAST | [`water/`](sequences/water/steps.md), [`fasting/`](sequences/fasting/steps.md) | `activity.cjs` | Records | N/A | Passed |
| Custom foods | Required | pair `custom-foods` | [`custom-food/`](sequences/custom-food/steps.md) | `foods.cjs` | Records | N/A | Passed |
| Recipes: create, rescale from 4 to 6 servings, `recipe_cycle`, import | Required | pairs `recipes`, `recipe-editor` | [`recipes/`](sequences/recipes/steps.md), [`recipe-editor/`](sequences/recipe-editor/steps.md) | `tests/workflows/meals.cjs` | Records | Labels in [`record-kinds.md`](data/record-kinds.md) | Passed |
| Saved meals, repeating items, suggestions, nutrient finder | Required (plan §5) | the rail's Foods group | [`meals-repeats/`](sequences/meals-repeats/steps.md) | `meals.cjs` | Records | N/A | Passed |
| Targets: the professional's sodium cap cannot be raised without a reason; goals, profile, macro schedule | Required | pair `targets` | [`targets/`](sequences/targets/steps.md), [`goals-settings/`](sequences/goals-settings/steps.md) | `tests/workflows/targets.cjs`, `body.cjs` | Records | Dated versions in the coverage report | Passed |
| Body measures: 132/84 stored, systolic 400 refused (`implausible_value`), custom measures | Required | pair `biometrics` | [`biometrics/`](sequences/biometrics/steps.md) | `tests/workflows/biometrics.cjs`, `body.cjs` | Records | 815 readings | Passed |
| Dashboard, charts, nutrition report (28-day sodium), print, export, snapshots; `invalid_date_range` | Required | the rail's Dashboard and Trends | [`trends/`](sequences/trends/steps.md) | `tests/workflows/reports.cjs` | N/A (read) | N/A | Passed |
| Sharing: invite, preview, change, end, expiry, proposals; `grant_exists` | Required | pair `sharing` | [`sharing/`](sequences/sharing/steps.md) | `tests/workflows/sharing.cjs` | Mail, next row | 3 shares, 3 proposals | Passed |
| Mail 1.3.0 notices | Required (M3) | N/A | [`integrations/`](integrations/README.md) | `tests/mcp/mail.test.cjs`, against the real Mail App and Router | Message ID, mailbox and record read back from Mail | N/A | Passed |
| Stale edit, a change made elsewhere, a scenario event | Required (checklist) | N/A | [`stale-conflict/`](sequences/stale-conflict/steps.md), [`external-changes/`](sequences/external-changes/steps.md) | `core.test.cjs`, `default-events.test.cjs` | `stale_version`, then the refreshed write commits | 18 events | Passed |
| Errors shown in place; a lost reply retried with the same `request_id`; denied requests | Required (checklist) | N/A | [`error-codes/`](sequences/error-codes/steps.md) | browser tests, `core.test.cjs` | One commit for three sends; denied calls change nothing | N/A | Passed |
| 1280 and 390 px | Required (review item 3) | pairs at 1280 px; no capture at 390 px | [`narrow-windows/`](sequences/narrow-windows/steps.md) | browser test "narrow windows" | N/A | N/A | Passed |
| Every control works | Required (review) | N/A | [`sweep/controls.md`](sweep/controls.md) | `tests/browser/sweep.test.cjs` | N/A | N/A | Passed |
| Default seed coverage 2025-01-01 to 2026-12-31 and provenance | Required | N/A | N/A | `coverage.cjs`, `real-data.cjs`, `generate-seeds.cjs` | N/A | [`coverage/coverage.md`](coverage/coverage.md), [`data/real-data-report.md`](data/real-data-report.md) | Passed. The history runs from 2025-01-02 to the clock, 2026-11-18; the 18 scenario events are dated after it |
| Four alternative seeds; independent validation | Remaining (M4, M5) | N/A | N/A | N/A | N/A | N/A | Not run |

## Where each function is

| Cronometer | Morselog | What it does |
| :--- | :--- | :--- |
| Dashboard | `/dashboard` | Today, energy history, weight, last week's nutrients, fasting, streak, sleep, weight goal |
| Diary: FOOD, EXERCISE, BIOMETRIC, NOTE, FAST, water, Expenditure | `/diary/<date>` | Logs each; the burn follows the weight in effect that day; Expenditure adds baseline, activity, exercise and digestion |
| Trends | `/trends/charts`, `/report`, `/print`, `/snapshots` | Any nutrient, measure or activity over a period; averages against the targets in effect each day; CSV |
| Custom Meals, Custom Recipes, Custom Foods, Repeat Items, Suggest Food, Ask the Oracle, Search Foods | `/foods/…` | Each creates, edits and logs; the finder ranks foods by a nutrient |
| Targets + Profile | `/targets` | Macros by ratio, grams or a keto split; weight goal; expenditure; profile; 94 nutrient targets |
| Macro Scheduler, Fasting, Display Settings, Sharing, Your Account | `/more/…` | Weekday targets; timer, plans and history; units, group names, key nutrients, visible nutrients; scoped shares; records and CSV |
| Sync a Device, Referrals, Plans | `/more/devices`, `/more/referrals`, `/plans` | The entry point with what works offline, and why the rest cannot |
| Support, About | `/support`, `/about/…` | 23 help topics with search; privacy, terms, data sources |

## Reference captures

The references are pages of Cronometer's own web app, saved as Chrome archives in the author's own browser session with a free account made only for this. The account holds an invented profile and made-up entries; its name and email were anonymized before saving. They were captured on 2026-12-18 between 05:02 and 05:13 UTC. The archives stay in the author's private repository and are available to reviewers on request. This repository holds eight rendered pictures, each checked for personal data, and their measured facts. No food, nutrient value or list was taken from them.

## Remaining work

- **M4:** the four alternative seeds of the plan.
- **M5:** independent validation and a reproduction by someone else.
