# Morselog

Morselog is a resettable nutrition diary for the PALE Environment Track. An agent logs what a person ate, checks each day against that person's own dated targets (including limits a clinician set), and records weight, blood pressure and glucose readings. Every entry pins the immutable food version it was logged with, every target change is a new version with who set it and from when, and every reading keeps its original unit, so a task's outcome can be checked from the final state.

Morselog is an independently branded synthetic App. [Cronometer](https://cronometer.com/) is the layout and workflow reference only; no Cronometer brand asset, page text, picture or food data is used. The comparison day, 2026-11-16, repeats the made-up foods and amounts that the author entered in a test account for the Cronometer capture, so the two diaries can be set side by side.

- **Approved plan:** [`proposals/environment/morselog.md`](../../proposals/environment/morselog.md), PR [#468](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/468)
- **Version:** App 1.0.0 · Core API 1.2.0 · public runtime 1.6.0 · contribution revision 0.4.0
- **Evidence index:** [`evidence/README.md`](evidence/README.md)

## Run it

Node.js 18 or newer. No `npm install` is needed for the App, its tests or the Host.

```sh
# App-only business tests and the walkthrough (from this directory)
npm test
npm run example

# From the repository root: real Core verification and MCP checks
npm run app:verify -- --app apps/morselog --output .artifacts/morselog.json
node --test apps/morselog/tests/mcp/core.test.cjs apps/morselog/tests/mcp/default-events.test.cjs

# The GUI on the shared Web Host (prints an access link; 127.0.0.1 only)
node runtime/web/server.cjs --app morselog --registry apps/morselog/registry.json --run morselog-demo --profile sandbox
```

Every new run, whether from the Host, `app:verify` or `env.reset`, starts from the delivered data, `seeds/default.json`. The evidence screenshots were taken on it. `fixtures/minimal.json` is a small account that only the App's own tests use.

`apps/morselog/registry.json` registers Morselog alone, with the registry clock `2026-11-18T09:00:00-08:00`. The main `apps.registry.json` is left unchanged, because its runtime test counts exactly seven Apps.

## What is in v1

v1 is milestone M1 of the approved plan.

| Workflow | Tools | Notes |
| :--- | :--- | :--- |
| Diary | `diary.get`, `diary.range`, `entries.add`, `entries.update`, `entries.delete`, `entries.copy`, `days.set_note`, `days.complete`, `days.reopen` | Meal groups, totals with "not available" counts, target status by the version in effect, copy a meal or a day, completed days refuse writes until reopened |
| Foods | `foods.search`, `foods.get`, `foods.create_custom`, `foods.update_custom`, `foods.archive_custom`, `recipes.list`, `recipes.get` | 18,770 FoodData Central foods, nutrient filters, custom foods with versions; recipes are read-only lists in v1 |
| Targets | `targets.get`, `targets.history`, `targets.set` | Dated versions; `set_by` is always `self` from tools; loosening a professional limit needs `override_reason` and is stored as an override |
| Biometrics | `biometrics.list`, `biometrics.add`, `biometrics.update`, `biometrics.delete` | Weight, blood pressure, glucose; plausibility bounds in `data/plausibility.json`; exact unit conversion; a reading dated after the current (virtual) time is also `implausible_value` |

All tools are prefixed `morselog.`. Writes carry `request_id` and `expected_version`; Core returns `duplicate`, `idempotency_conflict` and `stale_version`. Infra-only operations (`env.load_seed`, `env.apply_event`, `env.reset`, `env.snapshot`, `env.event_status`, `env.validate_bundle`, `env.advance_time`) are not available to the Agent or the browser.

On the default seed each MCP call takes about 0.7 s. The App's own handler takes about 10 ms; the rest is Core reading, validating and rewriting the whole run state on every call, which grows with the seed.

Incoming events: `morselog.biometrics.imported` (a device batch, refused whole if any reading is implausible) and `morselog.catalog.corrected` (a new catalog food version; entries on older versions keep their values and are flagged).

### Scenario events

[`examples/default-events.json`](examples/default-events.json) holds 18 events for the default seed, dated 2026-11-19 to 2026-12-31. They are blood-pressure cuff, scale and glucose-meter syncs that continue Maya's readings, and three catalog corrections to foods she logs often (toasted whole-wheat bread twice, Greek yogurt once). Three are deliberate error cases: a batch refused whole because one reading is implausible (`implausible_value`), an exact re-delivery (`duplicate: true`), and a re-delivery of the same event ID with changed content (`idempotency_conflict`). The event schema allows no extra fields, so the expected status and effect of each event are kept in [`examples/default-events.expected.json`](examples/default-events.expected.json), in the same order. `examples/scenario.json` is still the single event the public verifier applies.

```sh
# From the repository root (about 45 s)
node --test apps/morselog/tests/mcp/default-events.test.cjs
```

The test loads the default seed through Infra `env.load_seed` into a temporary state directory and applies the events in order with `env.apply_event`. It checks each status, then reads the effects back through the Agent tools `biometrics.list`, `foods.get` and `diary.get`, and checks each receipt with `env.event_status`. The share and proposal events (`morselog.share.accepted`, `morselog.share.declined` and `morselog.proposal.received`) arrive with M3.

## Data

- **Catalog:** 18,770 foods with 94 nutrients from USDA FoodData Central: every usable food of Foundation Foods (October 2026 v2), SR Legacy (April 2018) and the FNDDS survey foods (October 2024), and 5,995 products from Branded Foods (October 2026). Public domain (CC0). See [`data/PROVENANCE.md`](data/PROVENANCE.md) and [`data/NOTICE-fdc.md`](data/NOTICE-fdc.md).
- **Default targets:** the *Dietary Guidelines for Americans* (USDA and HHS; minimums, ranges, energy and the protein rule) and NIH ODS fact sheets (upper limits). See [`data/NOTICE-dga.md`](data/NOTICE-dga.md). Nutrients without a published default show "Not set".
- **Default seed:** [`seeds/default.json`](seeds/default.json) is one synthetic account, Maya Chen, from 2025-01-02 to the clock: about 8,700 diary entries on 621 days, 40 custom foods, 25 recipes, 9 target versions (one a cardiologist's 1,500 mg sodium cap from 2026-10-15) and 555 readings. Mon 2026-11-16 holds the same 14 foods as the Cronometer comparison day. `node tools/generate-seeds.cjs --seed default --check` rebuilds it byte for byte and runs the realism checks. `node tools/load-seed.cjs --seed seeds/default.json --run <run> --state-dir <dir>` loads it through Infra `env.load_seed`.
- **Coverage and provenance:** `node tools/coverage.cjs --check` counts the loaded records through the Agent read tools ([`evidence/coverage/coverage.md`](evidence/coverage/coverage.md)). `node tools/real-data.cjs --check` reruns the `env-real-data` check ([`evidence/data/real-data-report.md`](evidence/data/real-data-report.md)).

## Remaining work

These are later milestones of the approved plan, not part of v1:

- **M2:** recipe editing, exercise with MET values, trends and CSV export.
- **M3:** sharing with a professional, the share preview, professional proposals, and the Mail 1.3.0 integration (invite, scope-change, revoke and proposal notices through `mail.receive_notification`). Until then the App declares no `publishes` and no dependency.
- **M4:** the four alternative seeds, the remaining layout pairs (`recipe-editor`, `trends`, `sharing`) and the full control sweep.
- **M5:** independent validation evidence and a fresh-checkout reproduction.

## Licences

Code: MIT ([`LICENSE`](LICENSE)). Synthetic data and App-drawn SVG: CC0-1.0. FoodData Central: public domain (CC0). Dietary Guidelines: public domain, credited as USDA and HHS requests. ODS fact sheets: public domain, values unchanged.
