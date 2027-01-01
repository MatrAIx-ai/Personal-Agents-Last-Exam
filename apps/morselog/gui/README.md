# Morselog web GUI

The reviewer-facing web interface of Morselog, a nutrition diary. Plain JavaScript ES modules, stylesheets, SVG files and two
open fonts. No build step, no dependencies, no remote fetches. It runs on the shared PALE Web Host
(`runtime/web/server.cjs`), which serves these files and passes every business call to the Agent MCP tools
(`agent-mcp-bridge`). The GUI holds no business data of its own: every page reads the App again when it opens, and
every change is a `morselog.*` tool call.

## Running it

```sh
node runtime/web/server.cjs --app morselog --registry morselog.registry.json \
  --run my-run --state-dir .state --profile sandbox
```

Open the printed access link (`http://127.0.0.1:PORT/#access=…`). A new run starts from the
delivered data, `seeds/default.json`: Maya Chen.

**Another person.** `seeds/index.json` holds a hundred people. One line opens any of them on a run of their own, with their account and
the people they share with, and prints the access link; stop it with Ctrl+C and start it with the next id:

```sh
node apps/morselog/tests/browser/support/host.cjs --user list                 # id, name, city, diet, condition
node apps/morselog/tests/browser/support/host.cjs --user houston-linh-tran
```

A Host that is already open can change person too: load them into its run, then reload the page.

```sh
node apps/morselog/tools/load-seed.cjs --user san-diego-xochitl-rivas --run my-run --state-dir .state
```

The Host listens on 127.0.0.1 only. The page needs the access link once. After that, a session cookie and a CSRF
token protect `/api/call`.

## Host requirements

- `contribution/gui.json` `pale.web`: page `gui/index.html`, controller `gui/app.js` (served as `/app.js`), style
  `gui/style.css` (`/style.css`), icon `gui/public/favicon.svg`, root `gui` (serves `/src/*.js`), public
  `gui/public` (serves `/icons/*.svg` and `/fonts/*.woff2`), `spa: true` (every path without an extension serves `index.html`).
- The Host's CSP (`default-src 'self'`, no inline script or style): every style is a class in `style.css`. Bar
  widths are set through the CSSOM, and the charts are SVG elements built in code.
- Query strings are used on documents only (dialog state such as `?add=food&q=apple` or
  `?add=biometric&tab=all&q=glu`, list state such as `?q=wrap&sort=name`), never on assets.
- The Host calls `tools/list` before each call, and each call costs Core about 0.3 to 1 s on the default seed.
  The bridge (`src/bridge.js`) sends one call at a time and pages make as few calls as they can.

## Audience

The Host lists the audience as `agent` and `user`: the same pages work for a person and for a computer-use agent.
The contribution declares it reviewer-only (`audience: ["reviewer"]`): it is the reference GUI a PALE reviewer
opens next to the original product.

## Look

The colors follow Cronometer's, read from the style rules of the eight saved pages: a navy menu (`#272a3a`), a cream page
(`#fffcf6`) with white cards, orange (`#ff6733`) for the active entry and accents, deep green (`#005c5c`) for buttons and
links, and pale yellow (`#ffdfa3`) for the Gold cards; energy, protein, carbs and fat have one color each in every bar, ring
and chart. All of them are variables at the top of `style.css`. The fonts are Manrope and Work Sans, both under the SIL Open
Font License (`public/fonts/`). Name, logo, icons and words are Morselog's own. Text keeps a contrast of 4.5 to 1, or 3 to 1
when it is large; `tests/browser/look.test.cjs` measures it on every page.

## Pages and dialogs

Every rail item opens a page, and every control works or says plainly why it cannot. The rail has the reference's names and order.

| Path | Page |
|---|---|
| `/dashboard[?open=coach, ?open=checkin]` | Quick add, energy today and over time, the coach, streaks and counts, weight with its goal, check-in and trend, fasting, last week's nutrients, sleep |
| `/diary/YYYY-MM-DD` (`/`, `/diary` open today) | Toolbar (food, exercise, biometric, note, fast, day actions), meals whose headers sum their entries, exercise, biometrics, fasts and note rows; Energy Summary as rings or numbers (eaten, burned, left) beside the targets; Nutrition Scores, Highlighted Nutrients, the nutrient tables and Nutrient Balances; date card with the check mark that completes the day and the calendar, targets for the day, the cycle (when tracked), water |
| `/trends/charts`, `/trends/report`, `/trends/print`, `/trends/snapshots` | Charts of any nutrient or measure; averages against targets with CSV export; the print view; two periods or days side by side |
| `/foods/custom[/<id>]` | Custom foods: list (`?archived=1`: the archived ones, which can be restored), detail with nutrition facts and versions, create, edit, archive, log |
| `/foods/recipes[/new, /<id>, /<id>/edit]` | Recipes: list (`?archived=1`: the archived ones, which can be restored), detail, the editor with live nutrition, import from pasted text |
| `/foods/meals`, `/foods/repeat` | Custom Meals; Repeat Items, foods eaten on chosen weekdays |
| `/foods/suggest`, `/foods/finder`, `/foods/search` | Suggest Food fills a day's unmet targets; Ask the Oracle ranks foods by a nutrient; Search Foods shows every detail of a food |
| `/targets[?date=…&tab=…&macro=…]` | Targets + Profile: energy and macros (Ratios, Fixed Targets, Keto Calculator), weight goal and weekly check-in, energy you use, nutrient targets with what the diary shows, profile, target history |
| `/more/macros`, `/more/fasting`, `/more/display` | Macro Scheduler: templates by weekday; the fasting timer, history and statistics; display settings and the menstrual cycle |
| `/more/devices`, `/more/sharing[/preview/<id>]`, `/more/referrals`, `/more/account` | Device readings; shares, their preview and proposals; an invitation to copy; the account and its data |
| `/login[?next=…]`, `/signup`, `/password` | Log-in, sign-up and a forgotten password, see below |
| `/plans`, `/support` | Basic, Gold and Pro side by side; help topics with a search |
| `/about/privacy`, `/terms`, `/blog`, `/forums`, `/support`, `/morselog`, `/sources` | The pages under About; blog, forums and help site are entry points |

An unknown food or recipe shows a not-found page with the way back to its list; an unknown address shows "Page not found".

**Entry points.** What Morselog cannot do keeps its place, and answers when it is pressed: that it is not available here, and what works
instead (`src/dialogs/answer.js`). These are the store badges, the social links and the cookie button under the menu, a second
account, a forgotten password, deleting the account, buying Gold or Pro, adding a friend, a recipe's web address, a barcode, a
translation, another language, a free conversation with the coach, a live device and a referral reward. No control leads out of the
App. A Gold card stands only beside something the account cannot do. That Morselog is a demonstration is said once on About Us and once on
Terms; no other page speaks of a copy, a test, a session or tools (`tests/browser/walk.test.cjs` reads every page for such words).

**Logging out and in** (`src/session.js`, `src/pages/auth.js`) is page state, not a protection. LOG OUT shows the log-in page and every
address leads there until one logs in with the account's address, which the page names, and any eight characters. The browser keeps whether the
account is logged out and a changed address; a password never leaves its field. Who may read and write stays with the access link and
Core, and the tools work the same while the page is logged out.

**Back, Escape and unsaved work** (`src/router.js`, `src/dialog.js`, `src/drafts.js`, `src/typed.js`). An open dialog and a food chosen on Search Foods are
one step of the history each: Back closes the dialog, or returns to the results, and leaves the page on the next press. Nothing typed is dropped without a question, whether by Escape, the cross, CANCEL, Back, a click in the
menu or LOG OUT. That holds for a text, number or date in a dialog, for the recipe and meal editors, and for every form of a page that has
a SAVE button (macros, own BMR, profile, group names, highlighted and shown nutrients, the weekly schedule), where changed menus and boxes
count too. Saving one of these forms leaves what is typed in the others. Choices on a page (period, filter, order) go into its address, and
a new choice starts from the address, so two quick choices both count.

**What this browser remembers** (`src/view-state.js`, local storage): the folded groups of the diary and of the menu, the folded menu, notes that
were put away, the switches of the energy card and the chart choices of the Dashboard. None of it is part of the diary.

**Plans.** Names, prices and features are in `src/plans-data.js` alone, and the page, the upgrade window and Support read them there. They are
those of Cronometer's plans in the United States on 2027-01-01, from its entries in the US App Store and US Google Play, two reviews and the
saved pages; its own price page was not read, and `seen` names the source of each. What no source gives (the price of Pro, and the plan of
Snapshots and of readings from a watch or a scale) is `null` there, and the page leaves it out. No value is guessed.

**The coach** answers five questions from the diary itself (dashboard, report, suggestions, targets) and writes nothing. **The weekly
check-in** (`morselog.goals.check_in`) compares the weight trend of four weeks with the plan and offers the energy that follows from
the present weight, or from what was eaten and how the weight moved.

**Foods without a weight.** Some restaurants publish no weight. Such a food is counted in servings: "Weight not listed" stands where a
weight would, the label reads "Per serving", a meal that holds one has no total weight, and a recipe cannot use it.

**Width.** Above 1420 px the diary has its right column; below, those cards sit above the diary. Below 1120 px the
nutrient tables are one column. Below 900 px the rail is a menu behind the button in the top strip, and below 640 px rows
take two lines. A long food name wraps at every width. No page scrolls sideways from 1920 down to 390 px; a wide table scrolls inside its card.

The top strip shows the page, today and the account's name. The name and the time zone come from the App
(`account` in `morselog.diary.get`, `profile` in `morselog.targets.overview`); every time is shown in that zone, never
the browser's. A first visit to a page that reads neither reads today's diary once for them.

**Dialogs.** Add Food to Diary has the tabs All, Favorites, Common Foods, Beverages, Supplements, Brands, Restaurants, Custom, Meals and Recipes, a nutrient
filter, a unit list limited to the food's own units and a live preview. It lists the first 20 matches, and Show more lists up
to 50, the most `morselog.foods.search` returns. `Time eaten` is optional. `Show score details` gives each nutrient score of the day now and with the amount added. Add Biometric and Add Exercise open on a picker (search, tabs, groups) and
then a form, each with a way to add one of your own. Their state is in the address (`?add=food&q=…`,
`?add=biometric&tab=…&kind=…`, `?add=exercise&…`), so a reload reopens the same step. While a dialog is open the whole
page is dimmed. Escape closes a dialog and the calendar.

How some values read. A number has thousands separators wherever it is read (`num`, `grouped` in `src/format.js`) and none in a field (`plain`). A food has a short name; its details add its dataset and, where it differs, the name the source gives it. The Source column names the FoodData Central dataset, "USDA Foundation" or "USDA SR
Legacy", when `morselog.foods.search` reports it for an item (field `source.dataset`), so near-identical names from
the two datasets can be told apart; an item without it reads "USDA FDC". A portion whose label starts with a number
reads "2 × 0.5 cup, chopped — 78 g" in the diary and in recipe ingredients. In the nutrient tables, protein, carbs
and fat are measured against the grams of the macro split (`target` of a row), as in the energy card, the report and the charts; every
other row against its minimum, or its maximum when only a maximum is set. Each percent's `title` names its basis. Net carbs
have a target only with a split; without one the energy card shows carbs, whose target that is.

**Sums with gaps.** One sign, "≥", stands before a sum where the foods that do not report the value hold 10% or more of the energy
(`lacking` in the reads; `atLeast` in `src/format.js` writes it, for every page). With a smaller gap the number stands alone, and a sum of 0
with such a gap is "n/a". The `title` of a number says how many foods do not report it, the chart of a nutrient on how many days, and the rule
is in Support, "What do “≥” and “n/a” mean?". Net carbs carry no sign.

A recipe that is being written shows what `morselog.recipes.preview` says, which is the sum of a saved recipe too, its cooked weight
included. A weight that the App doubts (`confirm_needed`) is saved only after a yes to its question.

How writes behave: each form keeps the Core version it was opened with and sends it as `expected_version`. A
form sent again unchanged reuses its `request_id`, so after a lost reply a retry gets Core's stored receipt and
the change is never applied twice. `stale_version` shows a conflict with "Reload and review". Every other App
error code is shown in the form in plain words, with its code in `data-code`. Success is announced only after
Core commits. An empty amount is refused in the form with the `invalid_amount` message, as 0 is by the App, and nothing
is sent; the raw schema text of `invalid_arguments` is never shown. Names, notes and reasons are inserted with
`textContent` only. The DOM helpers (`h()`, `s()`, `clear()` and a dialog's `body`/`foot`) drop null, undefined and
false children, so an optional part that is left out never shows as the text "null".

## Files

- `index.html`, `app.js`: the document and the controller entry.
- `src/router.js`: path routes; reload, back/forward and direct visits rebuild the same page from the URL, and Back, Forward and a reload return to the same place on it.
- `src/bridge.js`: `/session` and `/api/call`, the call queue and versioned write forms.
- `src/view-state.js`, `src/session.js`, `src/drafts.js`, `src/typed.js`: what this browser remembers, the log-in, the unsaved work of the
  editors, and what is typed in the other forms.
- `src/plans-data.js`: the plans, the only place where their names, prices and features are written.
- `src/shell.js`, `src/pages/*.js`, `src/dialogs/*.js`, `src/dialog.js`: the navigation rail, the pages and the dialogs.
  `src/areas/*.js` lists each area's routes, and `styles/*.css` holds its styles beside the shared `style.css`.
- `src/charts.js`: rings, bars and time charts, drawn as SVG.
- `src/format.js`, `src/meta.js`: dates, times in the account's zone and numbers, plus display names for categories,
  meals, nutrients and error codes.
- `public/icons/*.svg`, `public/favicon.svg`: original icons (22 food categories, meals, navigation, toolbar, actions).
- `public/fonts/`: Manrope and Work Sans with their license texts. They hold Latin and Cyrillic letters; a name in Korean, Chinese or another
  script uses a font of the system, and shows as empty boxes on a machine that has none, such as a bare container.
- Browser tests: `apps/morselog/tests/browser/` (`support/host.cjs` starts the Host, `support/browser.cjs` drives
  Chromium and writes the sequences, `support/png.cjs` re-encodes their screenshots losslessly,
  `support/wording-audit.py` checks the wording). Evidence: `apps/morselog/evidence/sequences/` and
  `apps/morselog/evidence/layout/`.

## Wording

The labels and sentences are Morselog's own; the colors, the layout and, as the review of 2026-12-31 asked, the menu's names and icons
and the titles of the diary's cards follow Cronometer.
`tests/browser/support/wording-audit.py` (Python standard library, run with `python3 -I`) checks this against the
visible text of the Cronometer reference archives, which stay outside the repository:

```sh
python3 -I apps/morselog/tests/browser/support/wording-audit.py <captures> apps/morselog/gui
```

A GUI string fails when it shares a run of 4 or more words with a reference page, or when it contains one of the
distinctive Cronometer names the script lists ("Daily Target Editor", "Quick Add to Diary" and others). The names the review asked for
("Targets + Profile", "Macro Scheduler", "Repeat Items", "Ask the Oracle", "Energy Summary", "Nutrition Scores", "Highlighted Nutrients", "Add Food to Diary") are used on purpose and left out of that list. Generic one- or two-word labels such as Diary, Foods, Energy, Protein, Ratios and Fixed Targets are not
names. The only allowed shared runs are the title "Add Food to Diary" and the USDA food category "Lamb, Veal and Game", which is FDC public data. The
output of the last run is `evidence/layout/wording-audit.txt`.

## Browser tests

| File | What it covers |
|---|---|
| `tests/browser/gui.test.cjs` | The diary, Add Food, biometrics, custom foods, recipes and targets; every rail item; every page at 1920, 1600, 1280, 1000 and 390 px; conflicts, outside changes, addresses, error codes and forbidden requests. It writes the evidence sequences |
| `tests/browser/look.test.cjs` | The colors, the contrast and the width of every page at 1920, 1280 and 390 px; the menu's names; every entry point's answer; the check mark, calendar, folding and switches of the diary; Plans; the coach, the check-in, the cycle, the time eaten, the log-in, score details, tags |
| `tests/browser/walk.test.cjs` | What an agent that had not built the App stumbled over: choices made while a page loads, Back and Escape, unsaved work, what a reload keeps, the menu's icons, labels, help marks, empty lists, Plans and Gold cards, one value for a recipe and one target for a macro everywhere, one sign for a sum with gaps, net carbs as a chart, archived foods and meals, a doubtful weight, and no insider's word on any page |
| `tests/browser/people.test.cjs` | Six of the hundred people on nine pages at 1280 and 390 px: names in other alphabets, diaries that stopped, targets without a split; a Host that changes person |
| `tests/browser/no-weight.test.cjs` | A restaurant food without a weight, from logging it to the printed report, and a real one found by the name of its chain |
| `tests/browser/activity.test.cjs` | Exercise, water and fasting |
| `tests/browser/body.test.cjs` | Macros, weight goal, energy use, nutrient targets, profile, macro schedule, display settings, custom measures |
| `tests/browser/meals.test.cjs` | Recipe editor and import, saved meals, repeating items, food sources, suggestions, finder, search |
| `tests/browser/reports.test.cjs` | Dashboard, charts, report, export, print view, snapshots |
| `tests/browser/sharing.test.cjs` | Shares, preview, proposals, account, devices, referrals, support, about pages |
| `tests/browser/tour.test.cjs` | One walk through each area added in version 2, writing its evidence sequence |
| `tests/browser/sweep.test.cjs` | Clicks every kind of control on 40 pages and in their dialogs at 1920, 1280 and 390 px. With `MORSELOG_SWEEP_DIR` it records what each click did; `tools/sweep-report.cjs` turns that into `evidence/sweep/controls.md` |

Each file starts its own Host, with `seeds/default.json` unless the table says otherwise, and reads every change back through a separate Agent MCP connection.
They need Playwright for Node: `<pwnode>` is a folder whose `node_modules` holds the `playwright` package. Run them from the
repository root, one file at a time or several at once:

```sh
docker run --rm --network host --user "$(id -u):$(id -g)" -e HOME=/tmp -e NODE_PATH=/deps/node_modules \
  -v <pwnode>:/deps:ro -v "$PWD:/repo" -w /repo mcr.microsoft.com/playwright:v1.56.1-noble \
  node --test --test-reporter=spec apps/morselog/tests/browser/gui.test.cjs
```

Pass file paths, not the folder: Node 22 doesn't expand a folder given to `--test`. `--network host` only lets the
container reach the Host on 127.0.0.1; nothing is published.

`gui.test.cjs` and `tour.test.cjs` rewrite `evidence/sequences/<workflow>/NN-<step>.png` and `steps.md` (1600 × 1000) on every run. With
`-e MORSELOG_SEQUENCES_DIR=<dir>` they write to `<dir>` and leave the committed ones alone. `support/png.cjs` re-encodes
each picture losslessly, which makes it about a fifth smaller. [`../evidence/README.md`](../evidence/README.md) names the
commit, seed, image and result behind the committed evidence.

Every file fails on a console error, and on a page or dialog that shows the text "null", "undefined" or "NaN"
(`support/browser.cjs` `strayText`, run each time the page settles).

The error-code test shows how the page words each App error. It injects those replies with `page.route`; each carries
`injected_by_test`, and `steps.md` says "response injected by the test". The page cannot send the approved Diary error case,
`no_conversion`, because its unit lists hold only the food's own units. The test sends it once through the page's own bridge
module and records the App's real reply.
