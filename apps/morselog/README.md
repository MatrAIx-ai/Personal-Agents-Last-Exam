# Morselog

Morselog is a resettable nutrition diary for the PALE Environment Track. An agent logs what a person ate, drank and did, checks each day against that person's own dated targets (including limits a clinician set), records body measures, and shares a scoped view with a professional. Every entry pins the immutable food version it was logged with, every target change is a new version with who set it and from when, and every reading keeps its original unit, so a task's outcome can be checked from the final state.

Morselog is an independently branded synthetic App. [Cronometer](https://cronometer.com/) is the layout and workflow reference only; no Cronometer brand asset, page text, picture or food data is used. The comparison day, 2026-11-16, repeats the made-up foods and amounts that the author entered in a test account for the Cronometer capture, so the two diaries can be set side by side.

- **Approved plan:** [`proposals/environment/morselog.md`](../../proposals/environment/morselog.md), PR [#468](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/468)
- **Version:** App 2.0.0 · Core API 1.2.0 · public runtime 1.6.0 · contribution revision 0.4.0
- **Evidence index:** [`evidence/README.md`](evidence/README.md)

## Run it

Node.js 18 or newer. No `npm install` is needed for the App, its tests or the Host.

```sh
# App-only business tests and the walkthrough (from this directory)
npm test
npm run example

# From the repository root: real Core verification and MCP checks
npm run app:verify -- --app apps/morselog --with examples/apps/mail --output .artifacts/morselog.json
node --test apps/morselog/tests/mcp/core.test.cjs apps/morselog/tests/mcp/default-events.test.cjs apps/morselog/tests/mcp/mail.test.cjs

# The GUI on the shared Web Host (prints an access link; 127.0.0.1 only)
node runtime/web/server.cjs --app morselog --registry morselog.registry.json --run morselog-demo --profile sandbox
```

Every new run, whether from the Host, `app:verify` or `env.reset`, starts from the delivered data, `seeds/default.json`. The evidence screenshots were taken on it. `fixtures/minimal.json` is a small account that only the App's own tests use.

[`morselog.registry.json`](../../morselog.registry.json) at the repository root registers Morselog 2.0.0 with its one dependency, Mail 1.3.0, at the clock `2026-11-18T09:00:00-08:00`. The main `apps.registry.json` is left unchanged, because its runtime test counts exactly seven Apps. Every command that starts the App needs `--registry morselog.registry.json`, since Mail is a dependency.

## What it does

Version 2 delivers milestones M1 to M3 of the plan and the additions of its section 5: 85 tools, each one also reachable from the pages, on one state.

| Workflow | Tools | Notes |
| :--- | :--- | :--- |
| Diary | `diary.get`, `diary.range`, `entries.*`, `days.*` | Meal groups, totals with "not available" counts, target status by the version in effect, energy eaten, burned and left, target scores and nutrient balances; copy a meal or a day; a completed day refuses writes until reopened |
| Foods | `foods.*`, `favorites.set` | 18,770 FoodData Central foods with 94 nutrients: generic, restaurant and branded; nutrient filters; custom foods with versions; suggestions for a day's unmet targets; foods ranked by a nutrient |
| Recipes, meals, repeats | `recipes.*`, `meals.*`, `repeats.*` | Versioned recipes with several serving sizes that may use other recipes (`recipe_cycle` is refused), import from pasted text, saved meals, items that repeat on chosen weekdays |
| Exercise, water, fasting | `exercise.*`, `water.*`, `fasting.*` | 1,111 activities of the 2024 Adult Compendium with unchanged MET values, burn from the weight in effect that day; a fasting timer on the virtual clock |
| Targets and profile | `targets.*`, `goals.*`, `macros.*`, `profile.*`, `settings.*` | Dated versions; `set_by` is always `self` from tools; loosening a professional limit needs `override_reason`; a weekly macro schedule and a target for one day never loosen a professional limit |
| Body measures | `biometrics.*`, `measures.*` | Weight, blood pressure, glucose, more body, heart and lab measures, and custom ones; plausibility bounds, exact unit conversion; a reading dated after the virtual time is `implausible_value` |
| Reports | `dashboard.get`, `reports.*` | Daily values and averages over a range, days over and under the target in effect each day, CSV export as text |
| Sharing | `shares.*`, `proposals.*`, `notices.outbound`, `account.get` | Scoped, dated grants with a preview of exactly what the professional sees; proposals wait until the person decides; one Mail notice per change |

All tools are prefixed `morselog.`; [`tools.json`](tools.json) is the full contract. Writes carry `request_id` and `expected_version`; Core returns `duplicate`, `idempotency_conflict` and `stale_version`. Infra-only operations (`env.load_seed`, `env.apply_event`, `env.reset`, `env.snapshot`, `env.event_status`, `env.validate_bundle`, `env.advance_time`) are not available to the Agent or the browser.

On the default seed each MCP call takes about 0.7 s. The App's own handler takes a small part of it; the rest is Core reading, validating and rewriting the whole run state on every call, which grows with the seed.

Incoming events: `morselog.biometrics.imported` (a device batch, refused whole if any reading is implausible), `morselog.catalog.corrected` (a new catalog food version; entries on older versions keep their values and are flagged), `morselog.share.accepted`, `morselog.share.declined` and `morselog.proposal.received`.

### What an offline App cannot do

These keep their place in the App, and their page says why they stop where they do: a live connection to a device (readings arrive as the `morselog.biometrics.imported` event instead), a payment for a plan, a referral reward, and progress photos.

### Mail

Morselog writes a notice for each invitation, scope change, revocation and proposal; `notices.outbound` returns it as a Mail 1.3.0 wire message, and the host publishes it. A committed change stays committed when a delivery fails, and the two are reported apart. [`examples/deliver-to-mail.cjs`](examples/deliver-to-mail.cjs) shows it against the real Mail App; `tests/mcp/mail.test.cjs` covers a delivered notice, a missing grant, Mail absent, an incompatible contract, an unconfirmed delivery and a duplicate.

### Scenario events

[`examples/default-events.json`](examples/default-events.json) holds 18 events for the default seed, dated 2026-11-19 to 2026-12-31. They are blood-pressure cuff, scale and glucose-meter syncs that continue Maya's readings, and three catalog corrections to foods she logs often (toasted whole-wheat bread twice, Greek yogurt once). Three are deliberate error cases: a batch refused whole because one reading is implausible (`implausible_value`), an exact re-delivery (`duplicate: true`), and a re-delivery of the same event ID with changed content (`idempotency_conflict`). The event schema allows no extra fields, so the expected status and effect of each event are kept in [`examples/default-events.expected.json`](examples/default-events.expected.json), in the same order. `examples/scenario.json` is still the single event the public verifier applies.

```sh
# From the repository root (about 45 s)
node --test apps/morselog/tests/mcp/default-events.test.cjs
```

The test loads the default seed through Infra `env.load_seed` into a temporary state directory and applies the events in order with `env.apply_event`. It checks each status, then reads the effects back through the Agent tools `biometrics.list`, `foods.get` and `diary.get`, and checks each receipt with `env.event_status`. The share and proposal events have their own examples in [`examples/share-events.json`](examples/share-events.json).

## Data

- **Catalog:** 18,770 foods with 94 nutrients from USDA FoodData Central: every usable food of Foundation Foods (October 2026 v2), SR Legacy (April 2018) and the FNDDS survey foods (October 2024), and 5,995 products from Branded Foods (October 2026). Public domain (CC0). See [`data/PROVENANCE.md`](data/PROVENANCE.md) and [`data/NOTICE-fdc.md`](data/NOTICE-fdc.md). [`evidence/lookup/`](evidence/lookup/) measures how many everyday foods a search finds, with their nutrients and serving units, and lists the gaps.
- **Exercise:** all 1,111 activities of the 2024 Adult Compendium of Physical Activities, values unchanged. Its terms are in [`data/NOTICE-compendium.md`](data/NOTICE-compendium.md).
- **Default targets:** the *Dietary Guidelines for Americans* (USDA and HHS; minimums, ranges, energy and the protein rule) and NIH ODS fact sheets (upper limits, and the minimums the Guidelines do not list). See [`data/NOTICE-dga.md`](data/NOTICE-dga.md). Nutrients without a published default show "Not set".
- **Default seed:** [`seeds/default.json`](seeds/default.json) is one synthetic account, Maya Chen, from 2025-01-02 to the clock: about 8,700 diary entries on 621 days, 40 custom foods, 25 recipes, 10 target versions (one a cardiologist's 1,500 mg sodium cap from 2026-10-15), 815 readings, 300 exercise entries, water, 37 fasts, saved meals, repeating items, macro templates, three shares and three proposals: 10,473 records. Mon 2026-11-16 holds the same 14 foods as the Cronometer comparison day. `node tools/generate-seeds.cjs --seed default --check` rebuilds it byte for byte and runs the realism checks. `node tools/load-seed.cjs --seed seeds/default.json --run <run> --state-dir <dir>` loads it through Infra `env.load_seed`.
- **Coverage and provenance:** `node tools/coverage.cjs --check` counts the loaded records through the Agent read tools ([`evidence/coverage/coverage.md`](evidence/coverage/coverage.md)). `node tools/real-data.cjs --check` reruns the `env-real-data` check ([`evidence/data/real-data-report.md`](evidence/data/real-data-report.md)).

## Remaining work

- **M4:** the four alternative seeds of the plan.
- **M5:** independent validation evidence and a reproduction by someone else.

## Licences

Code: MIT ([`LICENSE`](LICENSE)). Synthetic data and App-drawn SVG: CC0-1.0. FoodData Central: public domain (CC0). Dietary Guidelines: public domain, credited as USDA and HHS requests. ODS fact sheets: public domain, values unchanged. Compendium of Physical Activities: free to use with values unchanged and cited; not covered by this package's data grant.
