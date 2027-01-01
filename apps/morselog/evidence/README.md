# Morselog 3.0.0: evidence index

This index answers the [review of 2026-12-31](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/468#issuecomment-8241772209) in its own order, then follows the evidence template of the #832 draft (its check ids are kept).

**State of this page.** Every result here was made from commit `e97af5f1221c3dd03a795c4af44c7440b185fa48`, on 2027-01-01, in clean clones; each row names its file. Not done: a comparison with Cronometer on screen, because its terms do not allow its site to be used for developing or testing AI. Section 6 says what that leaves out.

Verdicts: passed, failed, not run, not done (with the reason), not applicable.

## 0. What is reviewed

| | |
| :--- | :--- |
| App and PR | Morselog 3.0.0, `apps/morselog`, PR [#468](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/468) |
| Candidate commit and package hash | `e97af5f1221c3dd03a795c4af44c7440b185fa48`; package sha256 `07cdef017c0172e3ffd9e3ecb77861451aab0ca7a70dfce4a373bb92d4d2a46b` (`app:verify`). Later commits change only `evidence/` and one line of the proposal; `app:verify` then gives another hash |
| Plan | approved 2026-12-14 at `d01a19a`; revised scope in sections 5 and 6 of the [proposal](../../../proposals/environment/morselog.md) and in the [README](../README.md#changes-since-the-approved-plan) |
| Required modes | GUI and MCP |
| Host and runtime | public runtime 1.6.0, Core API 1.2.0, Mail 1.3.0; registry `morselog.registry.json` |
| Node and browser versions | Node v22.24.0 and v18.20.8; Chromium 141.0.7390.37 (Playwright 1.56.1) on Node v22.20.0 |
| Start it | `node runtime/web/server.cjs --app morselog --registry morselog.registry.json --run demo --state-dir .state --profile sandbox` from the repository root; prints a link on 127.0.0.1 |
| Reference | https://cronometer.com/, eight pages saved from the author's own browser session on 2026-12-18, with a free account made for this |
| Dataset | `seeds/default.json` opens by itself; the 100 people are in [`seeds/index.json`](../seeds/index.json), each loaded with `node apps/morselog/tools/load-seed.cjs --user <id> --run <run> --state-dir <dir>` |

## 1. The review of 2026-12-31, point by point

| Point | What changed | Where to look | Verdict |
| :--- | :--- | :--- | :--- |
| **Question 1.** Biometric types with units | 41 measures in Cronometer's four groups: Body, Cardio, Labs and Mental. The saved pages show the groups, not its full list | [functions.md](functions.md), Add Biometric | built and tested: passed. Comparison with Cronometer's full list: not done, because its terms do not allow its site to be used for developing or testing AI |
| Choices for fasting and macros | Common fasting lengths and macro splits, in our own words, as the saved pages do not list Cronometer's | [functions.md](functions.md), Fasting and Macros | built and tested: passed. Comparison with Cronometer's choices: not done, for the same reason |
| Plans | Basic is free; Gold is $10.99 a month or $59.99 a year, the US prices of 2027-01-01. Prices and features come from Cronometer's entries in the [US App Store](https://apps.apple.com/us/app/cronometer-calorie-counter/id1145935738) and [US Google Play](https://play.google.com/store/apps/details?id=com.cronometer.android.gold&hl=en_US&gl=US), the reviews by [Fortune](https://fortune.com/article/cronometer-review/) and [FeastGood](https://feastgood.com/cronometer-gold/), and the saved pages. **No source gives the price of Pro, or the plan of Snapshots and of readings from a watch or a scale**, so the page leaves them out. It names no trial: the App Store advertises seven days, Fortune found none | `gui/src/plans-data.js` names the source of each feature; browser test "plans" | passed: an agent read each price and each mark on the page and compared them with the notes from these sources. Cronometer's own price page was not read |
| **Question 2.** Keep the eight reference pictures | Kept, now at 1920, 1280 and 390 px, each with the same page of 3.0.0 | [layout/README.md](layout/README.md); side by side: `layout/report/index.html` | passed |
| Compare the pages without a picture on screen, and list the differences | These pages follow the menu's names and the hidden panels of the saved pages; they are listed | [functions.md, Pages without a capture](functions.md#pages-without-a-capture) | not done: Cronometer's terms do not allow its site to be used for developing or testing AI |
| **Data.** Missing foods, and more like them | 12,924 items of 96 restaurant chains and 103 dishes and products added. Restaurants' own tables are not used: of 13 chains checked, 7 forbid copying or scraping, 4 answered 403, 2 had no terms that could be found. New York City's MenuStat stands in; its values are from January 2018 and January 2017. The review's list of 604 now has 595 (restaurant items 43 of 48, dishes 86 of 87), but its gaps were filled on purpose. The fair figure is 191 of 252 (75.8%), the first look at a list written before any of it was searched for; 218 are found now | [lookup/lookup.md](lookup/lookup.md); [data report](data/record-kinds.md) | passed: every number repeated by `tools/lookup-sample.cjs --check`, [data-checks.log](runs/data-checks.log) |
| Short food names | On every page, keeping the word that tells a food apart; the source's own name is in the food's details, and search finds both | `tests/workflows/foods.cjs`, "display names"; `walk.cjs`, "walk 8"; browser test "labels and names" | passed |
| At least 100 users over the ten cities | 100 people, ten per city, one full diary in each city, one seed file each | [coverage/users.md](coverage/users.md); [data report, by city](data/record-kinds.md#people-and-records-by-city) | passed: every seed loaded through Core and counted, [data-checks.log](runs/data-checks.log) |
| Local counts by source and month, and how records were chosen | 2,090,191 records collected, 32,908 in the App | [data report](data/record-kinds.md#collected-locally-and-what-the-app-carries) | passed: `tools/real-data.cjs --check`, [data-checks.log](runs/data-checks.log) |
| **Look.** Colors on every page | Navy menu, cream page, orange accents, pale-yellow Gold cards; buttons, icons, table headers and charts follow | [gui/README.md, Look](../gui/README.md#look); browser test "look", every page at three widths | passed: contrast and width of every page at 1920, 1280 and 390 px, [look.log](runs/browser/look.log) |
| Plans and the Gold cards | Gold cards on the diary, the recipes and Sharing, each beside something the account cannot do; UPGRADE leads to Plans, paying says it is not available | browser tests "plans", "gold cards" | passed |
| Menu names, icons, titles | "Targets + Profile", "Macro Scheduler", "Repeat Items", "Ask the Oracle"; an icon before each main entry; "Energy Summary", "Nutrition Scores", "Highlighted Nutrients", "Add Food to Diary" | browser tests "menu", "the menu has a picture", "labels are the ones of the saved pages" | passed |
| Store badges and social links | Under the menu; each answers when clicked | browser test "entry points" | passed |
| "Day status" card | Gone. A check mark beside the date completes the day, as in the saved page | browser test "the check mark beside the date" | passed |
| "1 cup tomato sauce" | Import and Search Foods agree on the first plain match for 63 of 64 ingredients; quinoa differs on purpose (a recipe measures it dry). Of 50 recipe lines written after the importer was finished, it got 43 right at the first look. Of 120 more, written on 2027-01-01 before it was changed again, 87; 112 now, and 7 of the other 8 have the right food but no weight for the amount. The tests hold all 382 lines | [lookup/lookup.md](lookup/lookup.md#recipe-lines-and-plain-words); `tests/workflows/meals.cjs`, "import finds", "agree on the first plain match" | passed: [meals in business.log and long.log](runs/README.md#without-a-browser) |
| **Functions** of the whole site | 127 rows: 103 built, 4 done another way, 19 entry points with a reason, 1 left out (advertising) | [functions.md](functions.md) | passed: 103 built and tested; what stops says so |
| **Revised scope** recorded | README, `contribution/dataset.json`, PR description, proposal section 6 | the four files | passed for the three files; the PR description is posted with this version |
| **Use both sites side by side** | The eight saved pages were compared instead, page by page, at two widths, with what still differs | [layout/README.md](layout/README.md) | not done on screen, for the same reason |

## 2. Checklist

| ID | Requirement | Evidence | Verdict | Gap and owner |
| :--- | :--- | :--- | :--- | :--- |
| UI.1 | Each reference page has an equivalent: layout, information, controls, states | [layout/README.md](layout/README.md), pairs at 1920 and 1280 px; [functions.md](functions.md) | passed: average 0.77 at 1920 px and 0.73 at 1280 px (pass mark 0.50), and by the eye of an agent. At 390 px 0.38, below the mark: no saved phone page exists to compare with | Pages without a saved reference were not compared; section 6 |
| UI.2 | Images and icons: lawful, relevant, nothing broken. No maps | Own drawings (CC0) and two open typefaces | passed: no console error on any page the tests opened; a picture that does not load is one |  |
| UI.3 | Required controls work end to end | section 3; `sequences/`; `sweep/controls.md` | passed: 166 browser tests; 4,222 controls used in the sweep, no problem |  |
| UI.4 | What is not available keeps its place and says so, and changes nothing | [functions.md](functions.md), status "Entry point"; browser test "entry points" | passed |  |
| DATA.1 | Record kinds; real, mixed and synthetic apart; sources, terms; the full dataset loads | [data report](data/record-kinds.md); [check output](data/real-data-report.md); [coverage/users.md](coverage/users.md) | passed by the checks; whether the sources' terms suffice is for the reviewer |  |
| DATA.2 | Chronology of public data: 365 days, 300 dates | A food has no day on which it happened; diaries are private | not applicable | Reviewer to confirm |
| DATA.3 | Ten cities, at least 50 different real points each | Foods have no place; the data name no restaurant branch | not applicable | Reviewer to confirm |
| DATA.4 | 2025 and 2026 covered by useful synthetic records | [by month and person](coverage/users.md); 18 events to 2026-12-31 | passed: 10,473 records of the default diary and every seed loaded through Core |  |
| TEST.1 | The author started the App and used its pages, with errors and unavailable controls | section 5 | not run: author. An agent's walks through the App do not count here | Author |
| TEST.2 | The reviewer used it | section 5 | not run | Reviewer |
| TEST.3 | A person judged fidelity and realism | section 5 | not run | Reviewer |
| Package | Tools, schemas, contracts and versions agree | `npm run check:tools`, `npm run contracts:check` | passed on both Node versions, [other-steps.log](runs/node22/other-steps.log) |  |
| Business | Every workflow and refusal, without the runtime; over a few people, words and recipe lines, because the verifier stops these tests after a minute; over all of them in the second command | `npm test`; `npm run test:long` | passed: 215 and 131 tests, Node 22 and 18, [runs](runs/README.md#without-a-browser) |  |
| Runtime | Real Core, permissions, reset, events, retries, every person's seed | `npm run test:mcp`; `npm run app:verify -- --app apps/morselog --with examples/apps/mail` | passed: 24 tests and 72 checks, Node 22 and 18, [runs](runs/README.md#without-a-browser) |  |
| Base | The base revision's validator accepts the package | `node runtime/ci/verify-submissions.cjs . <out> <base>`, with the candidate's and the base's own copy | passed with both, base `43bb3f3a`, [other-steps.log](runs/node22/other-steps.log) |  |
| Mail | Delivery cases against the real Mail 1.3.0 | `examples/deliver-to-mail.cjs`; `integrations/` | passed: two cases delivered, four refused or unknown as they should be, [integrations](integrations/README.md) |  |
| Browser | The whole suite and the control sweep | `tests/browser/`; `runs/README.md` | passed: 166 tests in six lanes; sweep of 4,222 controls, 0 problems, 0 not run, [runs](runs/README.md#browser) |  |
| Wording | No text of ours repeats Cronometer's | `tests/browser/support/wording-audit.py`; `layout/wording-audit.txt` | passed: no sentence of Cronometer's in the GUI's strings or in the pages of 22 people as shown, [layout, Wording](layout/README.md#wording) |  |

## 3. Workflows

The browser files `gui` and `tour` write a sequence for each of their workflows in [`sequences/`](sequences/README.md): start, action, result, and a separate read by an Agent. What only other files test has none: a food without a weight, the cycle, the time eaten, the coach, the check-in, log-in, and the other people's diaries. Nor have the forbidden requests. Every test with its time: [runs](runs/README.md#browser).

| Workflow | Reference | Browser test | Business tests | Verdict |
| :--- | :--- | :--- | :--- | :--- |
| Diary day: foods, energy, scores, nutrient tables | `diary` | diary: today, day navigation, calendar | `diary.cjs` | passed |
| Log a food; a unit without a conversion is refused | `add-food` | add food; error codes | `diary.cjs`, `foods.cjs` | passed |
| A restaurant food without a weight | not captured | `no-weight.test.cjs` | `no-weight.cjs` | passed |
| Edit, move, copy, note, complete and reopen | `diary` | edit entry; copy a meal and a whole day; day note; complete and reopen | `diary.cjs` | passed |
| Exercise, water, fasting | `diary` | `activity.test.cjs` | `activity.cjs` | passed |
| Menstrual cycle; time eaten | `diary` (hidden panels) | cycle; the time eaten | `cycle.cjs` | passed |
| Custom foods | `custom-foods` | custom foods | `foods.cjs` | passed |
| Recipes: create, rescale, refuse a cycle, import | `recipes`, `recipe-editor` | `meals.test.cjs` | `meals.cjs` | passed |
| Meals, repeat items, Suggest Food, Ask the Oracle, Search Foods | menu only | `meals.test.cjs` | `meals.cjs` | passed |
| Targets: a professional's limit needs a reason; weight goal, check-in, macros, profile | `targets` | targets; `body.test.cjs`; check-in | `targets.cjs`, `body.cjs` | passed |
| Readings: stored, implausible refused, own measures | `biometrics` | biometrics | `biometrics.cjs`, `body.cjs` | passed |
| Dashboard, coach, charts, reports, print, snapshots, export | `diary` (hidden Dashboard) | `reports.test.cjs`; coach | `reports.cjs` | passed |
| Sharing: invite, preview, change, end; proposals; the notice in Mail | `sharing` | `sharing.test.cjs` | `sharing.cjs`, `tests/mcp/mail.test.cjs` | passed |
| Log out, log in, sign up, password | `diary` (hidden menu) | log-in |  | passed |
| Stale form, change made elsewhere, lost reply, scenario event | N/A | stale form; changes made elsewhere; error codes | `tests/mcp/core.test.cjs`, `default-events.test.cjs` | passed |
| Reload, back, direct links | N/A | reload, back/forward and direct visits |  | passed |
| No management access from the page | N/A | direct forbidden requests | `tests/mcp/core.test.cjs` | passed |
| 1920, 1600, 1280, 1000 and 390 px | pairs at 1920 and 1280 px | narrow windows; look |  | passed |
| Every person's diary loads | N/A |  | `tests/mcp/users.test.cjs` | passed |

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

**Cronometer.** Nothing in the food, nutrition or exercise data comes from it. The eight saved pages are the reference for layout and functions. They stay in the author's private repository; reviewers can ask for them. This repository holds pictures of them at three widths, which an agent checked for personal data, and their measurements. Its terms also forbid using its site to develop or test AI. So in this round a program read only its terms, `robots.txt` and sitemap; two public pages were fetched and deleted unread. What the saved pages do not show was not compared with the site. The prices and features of its plans come from the app stores and two reviews, named in section 1.

## 5. Used by a person

| Who | Commit, account | What they did | What happened | Verdict |
| :--- | :--- | :--- | :--- | :--- |
| Author | | | | not run |
| Reviewer | | | | not run |

An agent walked through the App while it was built, with the saved pages beside it. That is no use by a person and counts for none of TEST.1 to TEST.3.

## 6. Findings

- **Failed:** nothing in the runs. The layout score at 390 px is below the pass mark, for the reason in [layout/README.md](layout/README.md).
- **Not done: a comparison with Cronometer on screen,** because its terms do not allow its site to be used for developing or testing AI. Not compared are the pages without a saved picture ([list](functions.md#pages-without-a-capture)), its full list of biometric types, its choices for fasting and macros, and both sites side by side. Ours follow the names, menus and hidden panels of the saved pages and ordinary use, and may differ.
- **Not known:** the price of Pro, and the plan of Snapshots and of readings from a watch or a scale. Plans leaves them out.
- **Not run:** a use of the App by the author (TEST.1) and by the reviewer (TEST.2, TEST.3).
- **Odd groups in the sources stay as published.** MenuStat itself files Papa John's Bacon Cheddarburger pizza (`rst-175481`, `rst-175482`) and Sonic's Chili Cheese Fries (`rst-157260`) under "Beverages", and USDA files canned coconut cream (`fdc-2707571`) under "Plant-based milk". The App shows them there. Groups that our own build had read wrongly are corrected: [PROVENANCE.md](../data/PROVENANCE.md).
- **Known differences from Cronometer:** the last section of [functions.md](functions.md).
- **Not applicable:** DATA.2 and DATA.3, with the reasons in the [data report](data/record-kinds.md#the-minimums-of-the-draft-standard-832).
- **Not done:** a reproduction by someone else.
