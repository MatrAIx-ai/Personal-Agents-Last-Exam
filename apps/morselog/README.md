# Morselog

A nutrition diary for the PALE Environment Track, laid out like [Cronometer](https://cronometer.com/) under its own name and logo. A person, or an agent acting for them, logs food, exercise and readings, checks each day against dated targets (some set by a clinician), and shares a limited view with a professional. Foods and activities are real. The people and their diaries are invented.

| | |
| :--- | :--- |
| Version | App 3.0.0, Core API 1.2.0, public runtime 1.6.0, requires Mail 1.3.0 |
| Plan and scope | [Proposal](../../proposals/environment/morselog.md), section 6 for the latest scope; PR [#468](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/468) |
| Evidence | [Index](evidence/README.md) · [data report](evidence/data/record-kinds.md) · [every function](evidence/functions.md) · [pages](gui/README.md) |

## Run it

Node.js 18 or newer; nothing to install. On Windows, clone with `-c core.autocrlf=false`, because the repository's own files are checked byte by byte. From the repository root:

```sh
node runtime/web/server.cjs --app morselog --registry morselog.registry.json --run demo --state-dir .state --profile sandbox
```

It prints a link on 127.0.0.1. A new run opens Maya Chen's diary of 23 months; the clock stands at 2026-11-18, 09:00 in Los Angeles. Always use `morselog.registry.json`: Morselog needs Mail beside it.

To open another of the 100 people in [`seeds/index.json`](seeds/index.json) ([as a table](evidence/coverage/users.md)):

```sh
node apps/morselog/tools/load-seed.cjs --user chicago-stan-kowalczyk --run stan --state-dir .state
node runtime/web/server.cjs --app morselog --registry morselog.registry.json --run stan --state-dir .state --profile sandbox
```

## What it does

95 tools, `morselog.*`: 38 read, 57 write. Pages and tools share one state; [`tools.json`](tools.json) has every argument and refusal.

- **Diary:** foods, exercise, water, fasts, readings, notes, menstrual cycle; copy, complete and reopen a day.
- **Foods:** search, custom foods, recipes with import, saved meals, repeat items, suggestions, ranking by a nutrient.
- **Targets:** energy, macros and 94 nutrients, by date; weight goal with a weekly check-in; macros by weekday.
- **Reports:** dashboard, charts, averages against targets, print, CSV.
- **Sharing:** a limited, dated view for a professional, with a preview; their proposals; notices through Mail.

What an offline App cannot do (payment, a real device, app stores, barcodes) keeps its place and says so when clicked.

**Rules a task depends on**

- An entry keeps the food version it was logged with. Each day is judged by the targets in effect that day.
- Loosening a professional's limit needs a `reason`. A professional's proposal waits until the person decides.
- A completed day refuses changes until it is reopened.
- A value the source does not report is "not available", never zero. A recipe, a day or an average that includes such a food keeps what the others report, and is marked as a lower bound where foods with a tenth of the energy or more lack the value.
- The diary, the reports, the charts and the suggestions judge a day by the same targets: a macro split or a day's own targets go before the general ranges, and net carbs count where the settings say so.
- The profile's activity level is the only one. It sets the baseline energy use and the default energy target.
- A restaurant food without a published weight is logged in servings, and a recipe cannot use it.
- A weight more than 15% away from the last one of the past 30 days is refused until it is sent again with `confirmed`.
- Every write carries `request_id` and `expected_version`.

Infra applies five events (device readings, a corrected food, a share accepted or declined, a proposal). [`examples/default-events.json`](examples/default-events.json) has 18 for Maya, to 2026-12-31. [`examples/deliver-to-mail.cjs`](examples/deliver-to-mail.cjs) delivers the notices.

## Data

| | What | Source |
| :--- | :--- | :--- |
| **Real** | 18,873 foods: 12,775 generic, 6,098 packaged | USDA FoodData Central |
| **Real** | 12,924 items of 96 restaurant chains | MenuStat, New York City Open Data |
| **Real** | 1,111 activities; default targets | 2024 Adult Compendium; Dietary Guidelines, NIH ODS |
| **Synthetic** | 100 people, 201,520 records, January 2025 to 2026-11-18 | ours; ten people in each of ten cities |

- **The restaurant values are old:** January 2018 for 11,221 items, January 2017 for 1,703. The food's details say so. 8,612 items have no published weight, and none is guessed.
- **The chains' own nutrition tables are not used.** Of 13 chains checked, 7 forbid copying or scraping, 4 answered 403, and 2 had no terms that could be found.
- **No food or nutrition data comes from Cronometer.** Its terms forbid that.
- **Search does not find everything.** Of 252 everyday items listed before anyone searched for them, 191 (75.8%) were found at the first look. With gaps closed since, it is 218, and 595 of the older list of 604 ([report](evidence/lookup/lookup.md)).
- **One person per seed file,** because one full diary nearly fills the 2 MiB of one load. One person in each city has a full diary (605 to 646 days logged); the others logged 29 to 406 days.

How the foods were chosen: [data report](evidence/data/record-kinds.md). How the files are built: [`data/PROVENANCE.md`](data/PROVENANCE.md).

## Check it

From `apps/morselog`; the browser tests are in [`gui/README.md`](gui/README.md#browser-tests).

```sh
npm test                                           # every workflow and refusal, without the runtime
npm run test:long                                  # the same over all 100 people, every word and every recipe line
npm run test:mcp                                   # the real Core, the 18 events, the real Mail, every person's seed
npm run example                                    # one walk through the App
node tools/generate-seeds.cjs --seed default --check   # the seeds rebuild to the same bytes and are believable
node tools/generate-seeds.cjs --users all --check
node tools/coverage.cjs --check                    # what Core loads is what the files hold; --users for all 100 people
node tools/real-data.cjs --check                   # the data report is current, and the env-real-data check passes
node tools/lookup-sample.cjs --check               # the food lookup gives the reported result
cd ../.. && npm run app:verify -- --app apps/morselog --with examples/apps/mail --output .artifacts/morselog.json
```

## Changes since the approved plan

Approved on 2026-12-14; the reviews of [2026-12-22](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/468#issuecomment-7967780679) and [2026-12-31](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/468#issuecomment-8241772209) set today's scope. Sections 5 and 6 of the proposal have the details.

- **Added:** all of Cronometer's pages; 31,797 foods instead of about 1,500, with short names and 94 nutrients instead of about 30; 100 people instead of five accounts; Cronometer's colors, menu names, plans and Gold cards.
- **Different:** Cronometer's food and exercise lists are not collected, and the reviewer accepted USDA and the Compendium instead. What Cronometer sells with Gold is open to every account. Logging in and out is page state and protects nothing.

## Remaining work

- **Plans** has Cronometer's US prices of 2027-01-01 for Basic and Gold, from its App Store entry and two reviews. It has none for Pro, because no source gives one.
- **Known differences from Cronometer:** the end of [`evidence/functions.md`](evidence/functions.md).
- **A reproduction by someone else** has not been done.

## Licenses

Code: MIT ([`LICENSE`](LICENSE)). Synthetic data and our drawings: CC0-1.0. Typefaces: SIL OFL 1.1. [FoodData Central](data/NOTICE-fdc.md), [Dietary Guidelines and ODS](data/NOTICE-dga.md): public domain. [MenuStat](data/NOTICE-menustat.md): no restrictions on use; chain and product names belong to their owners. [Compendium](data/NOTICE-compendium.md): free to use unchanged and cited, not covered by our license. The pictures of Cronometer in `evidence/layout/` are kept as review evidence and are not ours to license.

Nutrient values are reference values, not medical advice.
