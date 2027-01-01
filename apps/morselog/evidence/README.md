# Morselog 3.0.0: evidence index

This index answers the [review of 2026-12-31](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/468#issuecomment-8241772209) in its own order, then follows the evidence template of the #832 draft (its check ids are kept).

**State of this page.** Results that need the official run say "to be filled by the official run". Until then `sequences/`, `sweep/`, `runs/`, `integrations/` and `layout/` hold version 2's files and prove nothing about 3.0.0. `data/`, `coverage/`, `lookup/` and `functions.md` are version 3's.

Verdicts: passed, failed, not run, not applicable.

## 0. What is reviewed

| | |
| :--- | :--- |
| App and PR | Morselog 3.0.0, `apps/morselog`, PR [#468](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/468) |
| Candidate commit and package hash | to be filled by the official run |
| Plan | approved 2026-12-14 at `d01a19a`; revised scope in sections 5 and 6 of the [proposal](../../../proposals/environment/morselog.md) and in the [README](../README.md#changes-since-the-approved-plan) |
| Required modes | GUI and MCP |
| Host and runtime | public runtime 1.6.0, Core API 1.2.0, Mail 1.3.0; registry `morselog.registry.json` |
| Node and browser versions | to be filled by the official run |
| Start it | `node runtime/web/server.cjs --app morselog --registry morselog.registry.json --run demo --state-dir .state --profile sandbox` from the repository root; prints a link on 127.0.0.1 |
| Reference | https://cronometer.com/, eight pages saved from the author's own browser session on 2026-12-18, with a free account made for this |
| Dataset | `seeds/default.json` opens by itself; the 100 people are in [`seeds/index.json`](../seeds/index.json), each loaded with `node apps/morselog/tools/load-seed.cjs --user <id> --run <run> --state-dir <dir>` |

## 1. The review of 2026-12-31, point by point

| Point | What changed | Where to look | Verdict |
| :--- | :--- | :--- | :--- |
| **Question 1.** Biometric types with units | 41 measures in Cronometer's four groups: Body, Cardio, Labs and Mental. The saved pages do not show its full list, so the author compares it on screen before resubmission | [functions.md](functions.md), Add Biometric | to be filled by the official run |
| Choices for fasting and macros | Common fasting lengths and macro splits, in our own words, as the saved pages do not list Cronometer's. The author compares them on screen | [functions.md](functions.md), Fasting and Macros | to be filled by the official run |
| Plans | Basic, Gold and Pro, with the features that the saved pages show. **No prices or billing periods yet, and of Pro only what the saved pages say** | browser test "plans"; open point below | to be filled by the official run |
| **Question 2.** Keep the eight reference pictures | Kept. Pictures of 3.0.0 for each: to be filled by the official run | [layout/README.md](layout/README.md) | to be filled by the official run |
| Compare the pages without a picture on screen, and list the differences | By the author, on screen, before resubmission; the list goes into the PR | PR comment, "Side by side" | to be filled by the official run |
| **Data.** Missing foods, and more like them | 12,924 items of 96 restaurant chains and 103 dishes and products added. Restaurants' own tables are not used: of 13 chains checked, 7 forbid copying or scraping, 4 answered 403, 2 had no terms that could be found. New York City's MenuStat stands in; its values are from January 2018 and January 2017. The review's list of 604 now has 595 (restaurant items 43 of 48, dishes 86 of 87), but its gaps were filled on purpose. The fair figure is 191 of 252 (75.8%), the first look at a list written before any of it was searched for; 218 are found now | [lookup/lookup.md](lookup/lookup.md); [data report](data/record-kinds.md) | to be filled by the official run |
| Short food names | On every page, keeping the word that tells a food apart; the source's own name is in the food's details, and search finds both | `tests/workflows/foods.cjs`, "display names"; `walk.cjs`, "walk 8"; browser test "labels and names" | to be filled by the official run |
| At least 100 users over the ten cities | 100 people, ten per city, one full diary in each city, one seed file each | [coverage/users.md](coverage/users.md); [data report, by city](data/record-kinds.md#people-and-records-by-city) | to be filled by the official run |
| Local counts by source and month, and how records were chosen | 2,090,191 records collected, 32,908 in the App | [data report](data/record-kinds.md#collected-locally-and-what-the-app-carries) | to be filled by the official run |
| **Look.** Colors on every page | Navy menu, cream page, orange accents, pale-yellow Gold cards; buttons, icons, table headers and charts follow | [gui/README.md, Look](../gui/README.md#look); browser test "look", every page at three widths | to be filled by the official run |
| Plans and the Gold cards | Gold cards on the diary, the recipes and Sharing, each beside something the account cannot do; UPGRADE leads to Plans, paying says it is not available | browser tests "plans", "gold cards" | to be filled by the official run |
| Menu names, icons, titles | "Targets + Profile", "Macro Scheduler", "Repeat Items", "Ask the Oracle"; an icon before each main entry; "Energy Summary", "Nutrition Scores", "Highlighted Nutrients", "Add Food to Diary" | browser tests "menu", "the menu has a picture", "labels are the ones of the saved pages" | to be filled by the official run |
| Store badges and social links | Under the menu; each answers when clicked | browser test "entry points" | to be filled by the official run |
| "Day status" card | Gone. A check mark beside the date completes the day, as in the saved page | browser test "the check mark beside the date" | to be filled by the official run |
| "1 cup tomato sauce" | Import and Search Foods agree on the first plain match for 63 of 64 ingredients; quinoa differs on purpose (a recipe measures it dry). Of 50 recipe lines written after the importer was finished, it got 43 right at the first look. Of 120 more, written on 2027-01-01 before it was changed again, 87; 112 now, and 7 of the other 8 have the right food but no weight for the amount. The tests hold all 382 lines | [lookup/lookup.md](lookup/lookup.md#recipe-lines-and-plain-words); `tests/workflows/meals.cjs`, "import finds", "agree on the first plain match" | to be filled by the official run |
| **Functions** of the whole site | 127 rows: 103 built, 4 done another way, 19 entry points with a reason, 1 left out (advertising) | [functions.md](functions.md) | to be filled by the official run |
| **Revised scope** recorded | README, `contribution/dataset.json`, PR description, proposal section 6 | the four files | to be filled by the official run |
| **Use both sites side by side** | By the author, page by page, before resubmission | PR comment, "Side by side" | to be filled by the official run |

## 2. Checklist

| ID | Requirement | Evidence | Verdict | Gap and owner |
| :--- | :--- | :--- | :--- | :--- |
| UI.1 | Each reference page has an equivalent: layout, information, controls, states | [layout/README.md](layout/README.md), pairs at 1920 and 1280 px; [functions.md](functions.md) | to be filled by the official run | Pages without a saved reference are compared on screen. Author |
| UI.2 | Images and icons: lawful, relevant, nothing broken. No maps | Own drawings (CC0) and two open typefaces | to be filled by the official run |  |
| UI.3 | Required controls work end to end | section 3; `sequences/`; `sweep/controls.md` | to be filled by the official run |  |
| UI.4 | What is not available keeps its place and says so, and changes nothing | [functions.md](functions.md), status "Entry point"; browser test "entry points" | to be filled by the official run |  |
| DATA.1 | Record kinds; real, mixed and synthetic apart; sources, terms; the full dataset loads | [data report](data/record-kinds.md); [check output](data/real-data-report.md); [coverage/users.md](coverage/users.md) | to be filled by the official run |  |
| DATA.2 | Chronology of public data: 365 days, 300 dates | A food has no day on which it happened; diaries are private | not applicable | Reviewer to confirm |
| DATA.3 | Ten cities, at least 50 different real points each | Foods have no place; the data name no restaurant branch | not applicable | Reviewer to confirm |
| DATA.4 | 2025 and 2026 covered by useful synthetic records | [by month and person](coverage/users.md); 18 events to 2026-12-31 | to be filled by the official run |  |
| TEST.1 | The author started the App and used its pages, with errors and unavailable controls | section 5 | to be filled by the official run | Author |
| TEST.2 | The reviewer used it | section 5 | not run | Reviewer |
| TEST.3 | A person judged fidelity and realism | section 5 | not run | Reviewer |
| Package | Tools, schemas, contracts and versions agree | `npm run check:tools`, `npm run contracts:check` | to be filled by the official run |  |
| Business | Every workflow and refusal, without the runtime; over a few people, words and recipe lines, because the verifier stops these tests after a minute; over all of them in the second command | `npm test`; `npm run test:long` | to be filled by the official run |  |
| Runtime | Real Core, permissions, reset, events, retries, every person's seed | `npm run test:mcp`; `npm run app:verify -- --app apps/morselog --with examples/apps/mail` | to be filled by the official run |  |
| Base | The base revision's validator accepts the package | `node runtime/ci/verify-submissions.cjs . <out> <base>`, with the candidate's and the base's own copy | to be filled by the official run |  |
| Mail | Delivery cases against the real Mail 1.3.0 | `examples/deliver-to-mail.cjs`; `integrations/` | to be filled by the official run |  |
| Browser | The whole suite and the control sweep | `tests/browser/`; `runs/README.md` | to be filled by the official run |  |
| Wording | No text of ours repeats Cronometer's | `tests/browser/support/wording-audit.py`; `layout/wording-audit.txt` | to be filled by the official run |  |

## 3. Workflows

Each has a sequence in `sequences/` (start, action, result, and a separate read by an Agent), a browser test and business tests.

| Workflow | Reference | Browser test | Business tests | Verdict |
| :--- | :--- | :--- | :--- | :--- |
| Diary day: foods, energy, scores, nutrient tables | `diary` | diary: today, day navigation, calendar | `diary.cjs` | to be filled by the official run |
| Log a food; a unit without a conversion is refused | `add-food` | add food; error codes | `diary.cjs`, `foods.cjs` | to be filled by the official run |
| A restaurant food without a weight | not captured | `no-weight.test.cjs` | `no-weight.cjs` | to be filled by the official run |
| Edit, move, copy, note, complete and reopen | `diary` | edit entry; copy a meal and a whole day; day note; complete and reopen | `diary.cjs` | to be filled by the official run |
| Exercise, water, fasting | `diary` | `activity.test.cjs` | `activity.cjs` | to be filled by the official run |
| Menstrual cycle; time eaten | `diary` (hidden panels) | cycle; the time eaten | `cycle.cjs` | to be filled by the official run |
| Custom foods | `custom-foods` | custom foods | `foods.cjs` | to be filled by the official run |
| Recipes: create, rescale, refuse a cycle, import | `recipes`, `recipe-editor` | `meals.test.cjs` | `meals.cjs` | to be filled by the official run |
| Meals, repeat items, Suggest Food, Ask the Oracle, Search Foods | menu only | `meals.test.cjs` | `meals.cjs` | to be filled by the official run |
| Targets: a professional's limit needs a reason; weight goal, check-in, macros, profile | `targets` | targets; `body.test.cjs`; check-in | `targets.cjs`, `body.cjs` | to be filled by the official run |
| Readings: stored, implausible refused, own measures | `biometrics` | biometrics | `biometrics.cjs`, `body.cjs` | to be filled by the official run |
| Dashboard, coach, charts, reports, print, snapshots, export | `diary` (hidden Dashboard) | `reports.test.cjs`; coach | `reports.cjs` | to be filled by the official run |
| Sharing: invite, preview, change, end; proposals; the notice in Mail | `sharing` | `sharing.test.cjs` | `sharing.cjs`, `tests/mcp/mail.test.cjs` | to be filled by the official run |
| Log out, log in, sign up, password | `diary` (hidden menu) | log-in |  | to be filled by the official run |
| Stale form, change made elsewhere, lost reply, scenario event | N/A | stale form; changes made elsewhere; error codes | `tests/mcp/core.test.cjs`, `default-events.test.cjs` | to be filled by the official run |
| Reload, back, direct links | N/A | reload, back/forward and direct visits |  | to be filled by the official run |
| No management access from the page | N/A | direct forbidden requests | `tests/mcp/core.test.cjs` | to be filled by the official run |
| 1920, 1600, 1280, 1000 and 390 px | pairs at 1920 and 1280 px | narrow windows; look |  | to be filled by the official run |
| Every person's diary loads | N/A |  | `tests/mcp/users.test.cjs` | to be filled by the official run |

## 4. Data coverage

**A. Time.** No public record kind has event dates (DATA.2). The diaries are synthetic. Between them they have food logged on each of the 687 days from 2025-01-01 to the clock, 2026-11-18. [By month](coverage/users.md#by-month).

**B. Places.** No public record kind has a place (DATA.3). The cities are those of the synthetic people:

| City | People | Full diaries | Dates with food logged | Records |
| :--- | ---: | ---: | ---: | ---: |
| New York City | 10 | 1 | 672 | 24,594 |
| Los Angeles | 10 | 1 | 669 | 22,675 |
| Chicago | 10 | 1 | 672 | 18,563 |
| Houston | 10 | 1 | 670 | 17,777 |
| Phoenix | 10 | 1 | 673 | 19,900 |
| Philadelphia | 10 | 1 | 681 | 18,086 |
| San Antonio | 10 | 1 | 662 | 16,385 |
| San Diego | 10 | 1 | 675 | 19,011 |
| Dallas | 10 | 1 | 660 | 20,416 |
| San Jose | 10 | 1 | 682 | 24,113 |
| **All** | 100 | 10 | 687 | 201,520 |

**C. Sources, loading, readback.** Sources and terms: [data report](data/record-kinds.md) and `contribution/dataset.json`. `node tools/coverage.cjs --users` loads each seed through Core with that person's own binding and compares the count: [coverage/users.md](coverage/users.md). `node tools/coverage.cjs --check` reads the default seed back through the Agent's tools: [coverage/coverage.md](coverage/coverage.md).

**Cronometer.** Nothing in the food, nutrition or exercise data comes from it. The eight saved pages are the reference for layout and functions. They stay in the author's private repository; reviewers can ask for them. This repository holds eight pictures of them, checked for personal data, and their measurements. Its terms also forbid using its site to develop or test AI. So in this round a program read only its terms, `robots.txt` and sitemap; two public pages were fetched and deleted unread. What the saved pages do not show is left to the author's own look at the site.

## 5. Used by a person

| Who | Commit, account | What they did | What happened | Verdict |
| :--- | :--- | :--- | :--- | :--- |
| Author, side by side with Cronometer | to be filled by the official run | to be filled by the official run | to be filled by the official run | to be filled by the official run |
| Reviewer | | | | not run |

## 6. Findings

- **Failed or open:** to be filled by the official run.
- **Open:** Plans shows no prices, billing periods or contents of Pro until the author has noted them from Cronometer's page.
- **Known differences from Cronometer:** the last section of [functions.md](functions.md).
- **Not applicable:** DATA.2 and DATA.3, with the reasons in the [data report](data/record-kinds.md#the-minimums-of-the-draft-standard-832).
- **Not done:** a reproduction by someone else.
