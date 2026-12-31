# Morselog

Morselog is a nutrition diary for the PALE Environment Track, laid out like [Cronometer](https://cronometer.com/) under its own name and logo. A person, or an agent acting for them, logs what they ate, drank and did, checks each day against their own dated targets (some set by a clinician), records weight, blood pressure and other readings, and shares a limited view with a professional.

Foods and activities are real, from open sources. The people and their diaries are invented. The App runs on your own machine and contacts nobody.

| | |
| :--- | :--- |
| Version | App 3.0.0, Core API 1.2.0, public runtime 1.6.0, requires Mail 1.3.0 |
| Plan | [`proposals/environment/morselog.md`](../../proposals/environment/morselog.md), section 6 for the latest scope; PR [#468](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/468) |
| Evidence | [`evidence/README.md`](evidence/README.md) |
| Data report | [`evidence/data/record-kinds.md`](evidence/data/record-kinds.md) |
| Every function | [`evidence/functions.md`](evidence/functions.md) |
| Pages | [`gui/README.md`](gui/README.md) |

## Run it

Node.js 18 or newer; nothing to install. From the repository root:

```sh
node runtime/web/server.cjs --app morselog --registry morselog.registry.json --run demo --state-dir .state --profile sandbox
```

The command prints a link. The server listens on 127.0.0.1 only. A new run opens Maya Chen's diary of 23 months ([`seeds/default.json`](seeds/default.json)); the clock stands at 2026-11-18, 09:00 in Los Angeles.

**To open another person's diary,** load it into a run and open that run:

```sh
node apps/morselog/tools/load-seed.cjs --user chicago-stan-kowalczyk --run stan --state-dir .state
node runtime/web/server.cjs --app morselog --registry morselog.registry.json --run stan --state-dir .state --profile sandbox
```

[`seeds/index.json`](seeds/index.json) lists the 100 people with their id, city, diet, goal, health and number of days logged. [`evidence/coverage/users.md`](evidence/coverage/users.md) shows them as a table.

Morselog needs Mail beside it, so always use `morselog.registry.json`. The main `apps.registry.json` is unchanged, because its runtime test counts exactly seven Apps.

## What it does

91 tools, all named `morselog.*`: 37 read, 54 write. Pages and tools share one state. [`tools.json`](tools.json) has every argument, rule and refusal.

| Area | Tools |
| :--- | :--- |
| Diary | `diary.*`, `entries.*`, `days.*` |
| Foods | `foods.*`, `favorites.set` |
| Recipes, meals, repeating items | `recipes.*`, `meals.*`, `repeats.*` |
| Exercise, water, fasting, menstrual cycle | `exercise.*`, `water.*`, `fasting.*`, `cycle.*` |
| Targets, weight goal, profile, settings | `targets.*`, `goals.*`, `macros.*`, `profile.*`, `settings.*` |
| Weight, blood pressure and other readings | `biometrics.*`, `measures.*` |
| Dashboard and reports | `dashboard.get`, `reports.*` |
| Sharing with a professional | `shares.*`, `proposals.*`, `notices.outbound`, `account.get` |

What Cronometer has and an offline App cannot do (paying for a plan, a real device, the app stores, reading a barcode) keeps its place on the page and says so when clicked. [`evidence/functions.md`](evidence/functions.md) lists every function with its status and reason.

### Rules a task depends on

- **An entry keeps the food version it was logged with.** A later correction flags it and changes no value.
- **Each day is judged by the targets in effect on that day.** A change makes a new version, with who set it and from when.
- **A professional's limit is never loosened silently.** It needs `override_reason`, and shares and reports show the override.
- **A proposal from a professional waits** until the person accepts or declines it.
- **A completed day refuses changes** until it is opened again.
- **A value the source does not report is "not available"**, never zero.
- **Some restaurant foods have no published weight.** They are logged in servings, and a recipe cannot use them.
- **Every write** carries `request_id` and `expected_version`; Core answers `duplicate`, `idempotency_conflict` or `stale_version`.

### Events and Mail

Infra applies five events: a device's readings arrive, a food is corrected, a share is accepted or declined, a proposal arrives. [`examples/default-events.json`](examples/default-events.json) has 18 of them for Maya, from 2026-11-19 to 2026-12-31, three of them deliberate error cases. A share or proposal writes one notice for Mail 1.3.0; [`examples/deliver-to-mail.cjs`](examples/deliver-to-mail.cjs) delivers it. A change stays saved when a delivery fails.

## Data

| | What | Source |
| :--- | :--- | :--- |
| **Real** | 18,873 foods with up to 94 nutrients: 12,775 generic, 6,098 packaged | USDA FoodData Central, public domain |
| **Real** | 12,924 items of 96 restaurant chains | MenuStat, New York City Open Data |
| **Real** | 1,111 activities with their energy values | 2024 Adult Compendium of Physical Activities |
| **Real** | Default targets | Dietary Guidelines for Americans, NIH ODS fact sheets |
| **Synthetic** | 100 people, 201,520 records, January 2025 to 2026-11-18 | ours; ten people in each of ten cities |

Know this before relying on it:

1. **The restaurant values are old:** January 2018 for 11,221 items, January 2017 for 1,703. The food's details say so. Menus and recipes have changed since.
2. **8,612 restaurant items have no published weight.** No weight is guessed.
3. **The chains' own nutrition tables are not used.** Of 13 chains checked, 7 forbid copying or scraping, 4 answered 403, and 2 had no terms that could be found.
4. **No food or nutrition data comes from Cronometer.** Its terms forbid that.
5. **Search does not find everything.** [`evidence/lookup/lookup.md`](evidence/lookup/lookup.md) measures it on two lists of everyday foods and names each gap.

A food shows a short name of ours ("Banana, fresh"). Its details keep the source's own ("Bananas, raw"), and search finds both.

One full diary nearly fills the 2 MiB that Core takes in one load, so each person is a seed file of their own. In each city one person has a full diary, with food logged on 605 to 646 days since January 2025. The others logged 29 to 406 days.

How much was collected beside what the App carries, how the foods were chosen, and the counts by city are in the [data report](evidence/data/record-kinds.md). How the files are built is in [`data/PROVENANCE.md`](data/PROVENANCE.md).

## Check it

From `apps/morselog`:

| Command | Checks |
| :--- | :--- |
| `npm test` | every workflow and refusal, without the runtime |
| `npm run test:mcp` | the App through the real Core, the 18 events, delivery to the real Mail, and every person's seed |
| `npm run example` | one walk through the App, printed step by step |
| `node tools/generate-seeds.cjs --seed default --check` | Maya's seed rebuilds to the same bytes |
| `node tools/generate-seeds.cjs --users all --check` | so do the other 99; each diary is believable, and no two are alike |
| `node tools/coverage.cjs --check`, `node tools/coverage.cjs --users` | what Core loads is what the files hold, by month, city and kind |
| `node tools/real-data.cjs --check` | the data report is current and the `env-real-data` check passes |
| `node tools/lookup-sample.cjs --check` | the food lookup gives the reported result |
| `node tools/build-catalog.cjs --check`, `npm run check:tools` | the catalog and the tool contract are valid and current |

From the repository root:

```sh
npm run app:verify -- --app apps/morselog --with examples/apps/mail --output .artifacts/morselog.json
```

The browser tests run in the Playwright image; [`gui/README.md`](gui/README.md#browser-tests) has the command.

## Changes since the approved plan

The plan was approved on 2026-12-14 for six workflows and about 1,500 foods. The reviews of [2026-12-22](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/468#issuecomment-7967780679) and [2026-12-31](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/468#issuecomment-8241772209) set today's scope. Sections 5 and 6 of the [proposal](../../proposals/environment/morselog.md) record it.

**Added**

- All of Cronometer's pages: dashboard, trends, exercise, water, fasting, menstrual cycle, meals, repeating items, macro scheduler, display settings, plans, account, support.
- 31,797 foods instead of about 1,500, with restaurant and packaged foods, short names and 94 nutrients.
- 100 people in ten cities instead of one main account and four alternatives.
- Cronometer's colors, menu names, plans and Gold cards.

**Different from the plan**

- **Cronometer's food and exercise lists are not collected.** Its terms forbid it; the reviewer accepted USDA and the Compendium instead.
- **One account per seed file,** for the size limit above.
- **What Cronometer sells with Gold is open to every account here.** Paying is an entry point that says it is not available.
- **Logging in and out is a practice of the steps.** It protects nothing, and no password is kept.

## Remaining work

- **Plans** shows no prices, billing periods or contents of Pro until the author has noted them from Cronometer's page.
- **Known differences from Cronometer:** net carbs always leave out fiber and sugar alcohols; stone is not a unit of weight. All of them: [`evidence/functions.md`](evidence/functions.md).
- **A reproduction by someone else** has not been done.

## Licenses

- **Code:** MIT ([`LICENSE`](LICENSE)). **Synthetic data and our drawings:** CC0-1.0. **Typefaces:** Manrope and Work Sans, SIL OFL 1.1 (`gui/public/fonts/`).
- **FoodData Central:** public domain, CC0 ([notice](data/NOTICE-fdc.md)). **MenuStat:** NYC Open Data, no restrictions on use ([notice](data/NOTICE-menustat.md)). Chain and product names belong to their owners.
- **Dietary Guidelines and ODS fact sheets:** public domain, values unchanged ([notice](data/NOTICE-dga.md)).
- **Compendium of Physical Activities:** free to use with values unchanged and cited; not covered by this package's data license ([notice](data/NOTICE-compendium.md)).
- **The eight pictures of Cronometer in `evidence/layout/`:** not ours to license. They are kept as review evidence.

Nutrient values are reference values, not medical advice.
