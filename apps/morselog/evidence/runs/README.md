# Runs

Commit `e97af5f1221c3dd03a795c4af44c7440b185fa48`, package sha256 `07cdef017c0172e3ffd9e3ecb77861451aab0ca7a70dfce4a373bb92d4d2a46b` (from `app:verify`), on 2027-01-01. Everything below passed. Version 2's reports are in the history at `c91a624b`.

The package hash covers the whole folder `apps/morselog/`, so it changes once these files are in it. The code it was made from does not.

## Without a browser

The steps of [`official.sh`](official.sh), each Node version in a clean clone of its own, in `node:22-bookworm` (v22.24.0) and `node:18-bookworm` (v18.20.8), without a network. Base revision: `43bb3f3ab2cf2c48863205ce97470c325d1ab6ca`.

| File (also in `node18/`) | What | Command | Node 22 | Node 18 |
| :--- | :--- | :--- | :--- | :--- |
| [business.log](node22/business.log) | Every workflow and refusal, without the runtime | `npm test --prefix apps/morselog` | 215 of 215, 20 s | 215 of 215, 25 s |
| [mcp.log](node22/mcp.log) | Real Core over MCP: permissions, reset, events, retries, Mail, the seeds | `npm run test:mcp` | 24 of 24, 56 s | 24 of 24, 65 s |
| [long.log](node22/long.log) | The same rules over every person, word and recipe line | `npm run test:long` | 131 of 131, 48 s | 131 of 131, 57 s |
| [app-verify.json](node22/app-verify.json) | The runtime's verifier, with Mail | `npm run app:verify -- --app apps/morselog --with examples/apps/mail` | 72 of 72 checks, 47 s | 72 of 72 checks, 57 s |
| [root.log](node22/root.log) | The repository's own tests | `npm test` | 22 of 22 stages, 49 s | 22 of 22 stages, 54 s |
| [example.log](node22/example.log) | The example scenario | `npm run example` | passed | passed |
| [other-steps.log](node22/other-steps.log) | Tools and schemas up to date; contracts; which Apps CI would check; the submission validator of this commit; the same of the base revision | `check:tools; contracts:check; select-apps.cjs; verify-submissions.cjs (twice)` | passed | passed |

The short names are scripts of `apps/morselog/package.json`; `app:verify` and `contracts:check` are the repository's. `app-verify.json` lists under `remaining` what a program cannot check.

```sh
apps/morselog/evidence/runs/official.sh <clone> morselog e97af5f1 43bb3f3a <out>
```

## Browser

The suites in six lanes at once, as [`browser.sh`](browser.sh) runs them, in `mcr.microsoft.com/playwright:v1.56.1-noble` (Node v22.20.0, Playwright 1.56.1, Chromium 141.0.7390.37, headless), from 2027-01-01 11:26 UTC: 166 tests in 11 files, none failed or skipped, 17 min 05 s. Each file has a Host and a fresh run of its own.

| File | What | Lane | Tests | Time |
| :--- | :--- | ---: | ---: | ---: |
| [gui](browser/gui.log) | the pages, forms, errors, keyboard, narrow windows | 1 | 20 of 20 | 11 min 19 s |
| [walk](browser/walk.log) | what an agent's walks through the App found; numbers and sentences of thirty pages | 2 | 40 of 40 | 17 min 02 s |
| [look](browser/look.log) | colors, contrast and width on every page; menu, badges, Gold cards, Plans | 3 | 17 of 17 | 8 min 54 s |
| [people](browser/people.log) | other people than Maya, and a diary that stopped | 3 | 8 of 8 | 4 min 13 s |
| [no-weight](browser/no-weight.log) | foods without a published weight | 4 | 11 of 11 | 2 min 35 s |
| [activity](browser/activity.log) | exercise, water, fasting | 4 | 8 of 8 | 2 min 40 s |
| [body](browser/body.log) | goals, biometrics, profile | 4 | 10 of 10 | 3 min 40 s |
| [meals](browser/meals.log) | saved meals, recipes, repeat items, suggestions | 5 | 15 of 15 | 8 min 40 s |
| [reports](browser/reports.log) | dashboard, charts, report, print, snapshots | 5 | 17 of 17 | 3 min 59 s |
| [sharing](browser/sharing.log) | shares, proposals, recipes as text | 6 | 11 of 11 | 5 min 34 s |
| [tour](browser/tour.log) | a day from end to end, with an Agent reading along | 6 | 9 of 9 | 3 min 41 s |

The pictures and steps that `gui` and `tour` write are in [`../sequences/`](../sequences/README.md).

**Control sweep** ([`sweep.sh`](sweep.sh)): 1,407 controls on 40 pages at 1920 px; 1,407 controls on 40 pages at 1280 px; 1,408 controls on 40 pages at 390 px. Problems: 0. Every control and what followed: [`../sweep/controls.md`](../sweep/controls.md).

```sh
npm install --prefix <deps> playwright@1.56.1
apps/morselog/evidence/runs/browser.sh <clean clone> <deps> <out>
apps/morselog/evidence/runs/sweep.sh <clean clone> <out> <deps>     # about an hour
node apps/morselog/tools/sweep-report.cjs <out>/json apps/morselog/evidence/sweep/controls.md
```

While these run, start other containers with `--network none` or `--network host`: a new Docker bridge interface makes Chromium drop its open connections.

| Test | File, time |
| :--- | :--- |
| diary: today, day navigation, calendar, toolbar, energy card and the whole rail | gui, 2 min 00 s |
| add food: search, scope tabs, nutrient filter, units of the food, live preview, add | gui, 43 s |
| edit entry: amount, meal, move to another day, delete | gui, 27 s |
| copy a meal and a whole day | gui, 13 s |
| day note: add, edit, delete; text is shown as text | gui, 17 s |
| complete and reopen a day; a completed day refuses changes | gui, 20 s |
| biometrics: the measure picker (search, tabs, choose, back), add three kinds, implausible value, edit, delete | gui, 49 s |
| Display Settings reach the diary: first day of the week, units of readings, lab results and water | gui, 43 s |
| an empty day: nothing to copy, no targets met, empty rings; a list of foods refuses an amount the App would refuse | gui, 12 s |
| custom foods: list, sort, search, create, duplicate name, new version, archive, log | gui, 60 s |
| recipes: list, sort, search, detail, log a recipe | gui, 28 s |
| targets: macro view, professional limit override, nutrient and energy targets, past date, weight | gui, 37 s |
| stale form: two tabs, a visible conflict, reload and review, then save | gui, 17 s |
| changes made elsewhere: an independent MCP write and a scenario event appear after refresh | gui, 10 s |
| reload, back/forward and direct visits restore the same state | gui, 42 s |
| error codes: each code’s message (replies injected by the test), the App’s real no_conversion, a lost reply retried | gui, 33 s |
| direct forbidden requests are denied and change nothing | gui, 4 s |
| narrow windows: every page fits at 1920, 1600, 1280, 1000 and 390 px, names stay readable, and the menu opens | gui, 1 min 46 s |
| no console errors on any page the tests opened | gui, 1 s |
| no page or dialog the tests opened showed the text “null”, “undefined” or “NaN” | gui, 1 s |
| a choice made while the page loads is kept: the Oracle, Suggest Food, Charts, the report, the lists | walk, 1 min 05 s |
| Back closes what is open before it leaves the page | walk, 14 s |
| Back after a dialog that saved, that led on, or that stood in the address | walk, 49 s |
| Search Foods: Back from a chosen food returns to the results | walk, 30 s |
| typed work is not lost without a question: a note, a custom food, a pasted recipe, a recipe being written | walk, 18 s |
| a dialog asks before a typed number, name or date is lost, and closes without a word when nothing was typed | walk, 60 s |
| the forms of a page ask before the page is left: ratios, profile, own BMR, group names, nutrients, the week | walk, 49 s |
| saving one form of a page keeps what is typed in the others, and a saved form asks nothing more | walk, 14 s |
| folded groups, hidden notes and the two switches survive a reload | walk, 9 s |
| the menu has a picture before each main entry, in the color of its text | walk, 4 s |
| the news panel stands clear of its edges | walk, 4 s |
| labels are the ones of the saved pages | walk, 7 s |
| help marks open the topic they stand for | walk, 50 s |
| an empty list names its true reason | walk, 9 s |
| a recipe has one value for a nutrient that some of its ingredients do not report: on its page, in Add Food, in the diary | walk, 28 s |
| the diary, the report and the targets page measure the macros against the same grams | walk, 5 s |
| the parts of the day’s energy add up to its total, and a balance that leaves foods out says so | walk, 8 s |
| the U.S. label counts calories, as the law words it | walk, 8 s |
| the days of a repeating item keep their capital letters in the message | walk, 10 s |
| a new reading starts at the present time, and a day can go without the template of its weekday | walk, 30 s |
| an archived recipe is listed apart and can be brought back | walk, 31 s |
| every page says the same about the devices of the account | walk, 6 s |
| a change that loosens a professional’s limit asks for one reason, in one field | walk, 8 s |
| the profile and Energy You Use show and change one activity level | walk, 10 s |
| Plans reads finished: three plans, one comparison, and nothing about what the page lacks | walk, 2 s |
| a Gold card offers only what this account cannot do | walk, 20 s |
| no page, dialog or message talks about a test, a copy, a session or the inside of Morselog | walk, 2 min 30 s |
| one sign for a sum that may be higher, "≥", and only where 10% or more of the energy lacks the value | walk, 42 s |
| net carbs have their chart: from the report and in the list, with the target of the split | walk, 7 s |
| a person who counts net carbs without a split sees carbs with their target on the first card | walk, 8 s |
| the card under Nutrition Scores is about scores, and the report names all that has room | walk, 4 s |
| the recipe editor shows what the saved recipe will say, cooked weight included, and refuses a weight that cannot be | walk, 26 s |
| an archived custom food and an archived meal are listed apart and can be brought back | walk, 1 min 04 s |
| a weight far from the last one is asked about before it is saved | walk, 18 s |
| an empty directory and a stopped item are called what they are | walk, 16 s |
| Support and the Supplements tab say what holds for every food and every person | walk, 12 s |
| a day with exercise names the target and what the exercise adds; the coach compares before exercise | walk, 13 s |
| every number that is read has its thousands separators | walk, 1 min 54 s |
| the words a page could show are clean in the source too | walk, 1 s |
| nothing went wrong on the way: no console error, no stray null or NaN | walk, 1 s |
| look: every page at 1920 px has the navy menu, the cream page and readable text, and fits | look, 1 min 43 s |
| look: every page at 1280 px has the navy menu, the cream page and readable text, and fits | look, 1 min 37 s |
| look: every page at 390 px has the navy menu, the cream page and readable text, and fits | look, 1 min 37 s |
| menu: the names, their order, and the title of the page behind each | look, 9 s |
| entry points: badges, social links, cookies and the account menu answer in words when pressed | look, 3 s |
| plans: three plans with their prices, one comparison, and nothing that no source says | look, 49 s |
| gold cards: pale yellow, on the diary and the recipes, and UPGRADE leads to the plans | look, 12 s |
| diary: the check mark beside the date completes the day and opens it again; the calendar marks both | look, 15 s |
| diary: groups fold one by one and together, the energy card switches, the reminder can be put away | look, 2 s |
| diary: the time eaten is optional, shown on the row, changed and taken off | look, 17 s |
| coach: five questions answered from the diary, and a plain answer to anything else | look, 16 s |
| check-in: the pace beside the plan, and an energy target from the diary that keeps the goal | look, 11 s |
| cycle: off by default; turned on, the diary and the calendar show it; periods are added, changed and deleted | look, 34 s |
| labels and names: five label styles in the recipe editor, and the source’s own name in the details | look, 8 s |
| log-in: out and in again, sign-up and a forgotten password answer, and no password leaves its field | look, 18 s |
| small functions: score details of a food, a reading in a diary group, tags of a custom food, lists from Z to A | look, 40 s |
| nothing went wrong on the way: no console error, no stray null or NaN | look, 1 s |
| Oksana Bondarenko: their own pages, whole at 1280 and 390 px, and the last day they logged | people, 33 s |
| Xochitl Rivas: their own pages, whole at 1280 and 390 px, and the last day they logged | people, 28 s |
| Linh Tran: their own pages, whole at 1280 and 390 px, and the last day they logged | people, 49 s |
| Adaeze Nwosu: their own pages, whole at 1280 and 390 px, and the last day they logged | people, 25 s |
| Ian Prescott: their own pages, whole at 1280 and 390 px, and the last day they logged | people, 38 s |
| Abby Stoltzfus: their own pages, whole at 1280 and 390 px, and the last day they logged | people, 32 s |
| the week card and the coach say of an average what the report says, and hours of sleep are spoken of only where there are some | people, 37 s |
| a Host that is open changes person when the loader puts another one into its run | people, 12 s |
| log it: servings are the only unit, and no weight is shown or made up | no-weight, 16 s |
| edit it: the amount changes in servings, and the values follow | no-weight, 8 s |
| copy it with its meal to another day | no-weight, 7 s |
| a saved meal that holds it has no total weight, on its page, in its editor and when it is logged | no-weight, 29 s |
| a recipe says why it cannot use it | no-weight, 5 s |
| a repeating item counts it in servings | no-weight, 11 s |
| the Oracle and Suggest Food name its serving without a weight | no-weight, 7 s |
| the printed report, the CSV file and the shared view | no-weight, 6 s |
| every page with it holds at 1920 and 390 px | no-weight, 47 s |
| a real one: found by the name of its chain at 390 px, logged, summed, saved with its meal and ranked | no-weight, 17 s |
| nothing went wrong on the way: no console error, no stray null or NaN | no-weight, 1 s |
| fasting page: the running fast, the statistics and the history, at every width | activity, 18 s |
| diary: a fast that began the day before shows its date | activity, 3 s |
| fasting: end, start from a pattern, schedule, start now, correct and delete | activity, 35 s |
| fasting: a form that went stale says so, reloads the fast and saves | activity, 17 s |
| exercise: browse, search, live burn, add; recently used; custom; edit and delete | activity, 40 s |
| water: fill and empty glasses, other amounts, entries, a locked day | activity, 32 s |
| water settings: unit, goal and sizes | activity, 13 s |
| no console errors and no stray text | activity, 1 s |
| layout: the three pages and the dialogs fit at 1920, 1280 and 390 px, with no disabled control left | body, 24 s |
| macros: ratios from a common split, a sum off 100, fixed grams and the keto split are saved as target versions | body, 34 s |
| weight goal: too fast a rate is refused, a goal sets the energy target, and it can be ended | body, 18 s |
| energy used: baseline activity, a BMR of one’s own and digestion change the day’s total | body, 17 s |
| nutrient targets: the Visible switch saves, a professional limit needs a reason, defaults can be put back | body, 26 s |
| profile: the form saves what changed, checks it, and the page follows | body, 15 s |
| stale form: a change made elsewhere is shown as a conflict, and nothing is overwritten | body, 9 s |
| macro schedule: create, schedule, change one day, edit and archive a template | body, 27 s |
| display settings: units, layout, group names, highlighted nutrients and the nutrient list are saved | body, 25 s |
| biometrics: categories, a measure with its range, and a measure of one’s own | body, 25 s |
| recipes: the list shows names without a repeated picture; create one with live nutrition, order and servings | meals, 31 s |
| recipes: a mistake is named where it can be seen, its field is marked, and correcting it takes the message away | meals, 35 s |
| recipes: editing saves a new version, survives a change made elsewhere, and keeps unsaved work | meals, 32 s |
| recipes: import reads pasted text, asks for what it could not match, and fills the editor | meals, 26 s |
| meals: create one, save one from the diary, edit, log and archive | meals, 46 s |
| repeating items: add one, log what is due, change it and stop it | meals, 23 s |
| custom foods: a value that cannot be is named and marked, and a food cannot hold more than it weighs | meals, 7 s |
| add food: every tab asks for its own source, a star makes a favorite, and a saved meal is logged in one step | meals, 46 s |
| suggest food: shows the day in the address, focuses on one gap, and adds a food to that day | meals, 23 s |
| nutrient finder: nutrient, basis, order, source, category and name are all in the address | meals, 24 s |
| search foods: results, full details for any amount, and a direct link to a food | meals, 16 s |
| no page or dialog of the area scrolls sideways or is cut off at 1920 px | meals, 1 min 10 s |
| no page or dialog of the area scrolls sideways or is cut off at 1280 px | meals, 1 min 10 s |
| no page or dialog of the area scrolls sideways or is cut off at 390 px | meals, 1 min 10 s |
| no console error, and no stray null, undefined or NaN on any page | meals, 1 s |
| every reports page fits at 1920 px | reports, 21 s |
| every reports page fits at 1280 px | reports, 13 s |
| every reports page fits at 1000 px | reports, 13 s |
| every reports page fits at 390 px | reports, 13 s |
| rail: Dashboard and the four Trends pages open | reports, 10 s |
| dashboard: figures from the App, chart choices in the address, quick add | reports, 15 s |
| dashboard: cards keep their column, folded cards stay folded, and the full report covers the same days | reports, 15 s |
| dashboard: a slow note opens once and says at once that it is coming | reports, 3 s |
| dashboard: on a completed day FOOD, EXERCISE and NOTE ask to reopen it first | reports, 23 s |
| dashboard: a weight added there shows at once | reports, 9 s |
| charts: add, remove, period, link and reload | reports, 15 s |
| charts: units keep their case, months are evenly spaced, and a removed chart leaves the page where it was | reports, 19 s |
| nutrition report: averages, custom dates, completed days, all nutrients, empty and wrong periods | reports, 17 s |
| export: the file holds the App’s CSV; a period too large or without rows is explained | reports, 9 s |
| print report: parts, the print button and the sheet on paper | reports, 8 s |
| the units of Display Settings hold on every reports page | reports, 23 s |
| snapshots: periods and days side by side, and why there are no photos | reports, 13 s |
| sharing layout: every page fits 1920, 1280 and 390 px, with its title and its place in the rail | sharing, 45 s |
| sharing: invite with chosen measurements, then change and end the share | sharing, 37 s |
| sharing: a share changed elsewhere shows a conflict, and saving after a reload keeps both the version and the choices | sharing, 16 s |
| preview: the page shows what the App lets the professional read, day by day, and nothing else | sharing, 19 s |
| proposals: accept one and decline another; each decision is kept with its note | sharing, 16 s |
| sharing: the research answer is saved, and a recipe is copied as text that reads back the same | sharing, 19 s |
| account: record counts, the CSV download, devices and the way to enter a reading | sharing, 15 s |
| referrals and support: copy a message; search help, open a topic and keep both in the address | sharing, 9 s |
| navigation: Back and a reload return to the same place on the page, and a tab keeps it | sharing, 31 s |
| sharing links: every link on these pages opens a page | sharing, 2 min 06 s |
| no console error and no stray "null", "undefined" or "NaN" on any of these pages | sharing, 1 s |
| tour: exercise from the diary toolbar, its energy in the day, edit and delete | tour, 31 s |
| tour: water on the diary card | tour, 14 s |
| tour: a fast from the toolbar, its timer, and ending it | tour, 15 s |
| tour: create a recipe, rescale it, refuse a cycle, import one from text | tour, 53 s |
| tour: save a diary meal, log it, and log what repeats | tour, 28 s |
| tour: weight goal, profile, macro schedule, a target for one day, display settings | tour, 27 s |
| tour: dashboard, charts, the 28-day report, export, print and snapshots | tour, 17 s |
| tour: invite, accept, change and end a share; a second invitation refused; a proposal waits, then is accepted | tour, 34 s |
| no console errors and no stray text on the tour | tour, 1 s |

## Data

[`data-checks.log`](data-checks.log) is the output of [`data-checks.sh`](data-checks.sh) on Node 22 without a network, with the downloaded sources at hand: the catalog, the default targets and the activities were built again from them and came out byte for byte the same; the tools and schemas, the default seed, the hundred people, the coverage, the lookup measurement and the data report are current. The sources are not in the repository; without them the first three steps check the committed files only.

Reports: [`../coverage/`](../coverage/coverage.md), [`../lookup/lookup.md`](../lookup/lookup.md), [`../data/real-data-report.md`](../data/real-data-report.md). Mail: [`../integrations/`](../integrations/README.md). Layout and wording: [`../layout/README.md`](../layout/README.md).
