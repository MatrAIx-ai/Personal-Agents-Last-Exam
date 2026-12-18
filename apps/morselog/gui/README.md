# Morselog web GUI

The reviewer-facing web interface of Morselog, a nutrition diary. Plain JavaScript ES modules, one stylesheet and SVG
files. No build step, no dependencies, no remote fetches. It runs on the shared PALE Web Host
(`runtime/web/server.cjs`), which serves these files and passes every business call to the Agent MCP tools
(`agent-mcp-bridge`). The GUI holds no business data of its own: every page reads the App again when it opens, and
every change is a `morselog.*` tool call.

## Running it

```sh
node runtime/web/server.cjs --app morselog --registry apps/morselog.registry.json \
  --run my-run --state-dir .state --profile sandbox
```

Open the printed access link (`http://127.0.0.1:PORT/#access=…`). A new run starts from `fixtures/minimal.json`.
To look at the full evaluation account, start the Host with `seeds/default.json` loaded through the Infra MCP:

```sh
node apps/morselog/tests/browser/support/host.cjs --seed default --run <run> --state-dir <state-dir>
```

The Host listens on 127.0.0.1 only. The page needs the access link once. After that, a session cookie and a CSRF
token protect `/api/call`.

## Host requirements

- `contribution/gui.json` `pale.web`: page `gui/index.html`, controller `gui/app.js` (served as `/app.js`), style
  `gui/style.css` (`/style.css`), icon `gui/public/favicon.svg`, root `gui` (serves `/src/*.js`), public
  `gui/public` (serves `/icons/*.svg`), `spa: true` (every path without an extension serves `index.html`).
- The Host's CSP (`default-src 'self'`, no inline script or style): every style is a class in `style.css`. Bar
  widths are set through the CSSOM, and the charts are SVG elements built in code.
- Query strings are used on documents only (dialog state such as `?add=food&q=apple`, list state such as
  `?q=wrap&sort=name`), never on assets.
- The Host calls `tools/list` before each call, and each call costs Core about 0.3 to 1 s on the default seed.
  The bridge (`src/bridge.js`) sends one call at a time and pages make as few calls as they can.

## Audience

The Host lists the audience as `agent` and `user`: the same pages work for a person and for a computer-use agent.
The contribution declares it reviewer-only (`audience: ["reviewer"]`): it is the reference GUI a PALE reviewer
opens next to the original product.

## Pages and dialogs

| Path | Page |
|---|---|
| `/diary/YYYY-MM-DD` (`/`, `/diary` open today) | Diary: a visually hidden title ("Diary, Mon, Nov 16, 2026"), toolbar, four meals whose headers read "339 kcal • 10 g protein • 59 g carbs • 5 g fat", biometrics and note rows, the day's energy rings and macro bars, nutrient targets (day score, key nutrients, six nutrient tables), date card with calendar, targets-in-effect card, day status |
| `/foods/custom[?q=…&sort=name]`, `/foods/custom/<id>` | Custom foods list (every active food in a scrolling box, "Last changed first" or "Name, A to Z", search) and detail (nutrition facts, all nutrients, versions, edit, archive, log) |
| `/foods/recipes[?q=…&sort=name]`, `/foods/recipes/<id>` | Recipes list (the same layout) and read-only detail (ingredients, nutrition per serving, versions, log) |
| `/targets[?date=…&tab=…&macro=…]` | Targets: energy and macro split (Ratios or Fixed Targets), weight and its 90-day trend, the read-only profile (sex, age and birth date, height, activity level, latest weight, life stage, time zone), the sources of the defaults, nutrient targets by group, target history |

The top strip shows the page, today and the account's name. The name and the time zone come from the App
(`account` in `morselog.diary.get`, `profile` in `morselog.targets.get`); every time is shown in that zone, never
the browser's. A first visit to a page that reads neither (a food or recipe page) reads today's diary once for them.

Both list pages are one `morselog.foods.search` call (scope `custom` or `recipes`, limit 50) with `sort: "recent"`
(the newest change first) or `sort: "name"`, in the order the App returns. The search box sends its words as the
query, and the sort menu keeps the query.

Dialogs: Add Food (search, All / Common Foods / Custom / Recipes tabs, results in the App's order with a Source
column, nutrient filter, unit list limited to the food's own units, live preview), Edit Diary Entry (amount, unit,
meal, date, delete), Copy meal or day, Day Note, Add and Edit Biometric (weight, blood pressure, glucose), Create and
Edit Custom Food (an empty required field is marked "Required" in place and nothing is sent), Edit nutrient target
(with the override reason a professional limit needs), and Edit energy and macro targets. Complete and Reopen are on the day
card, the banner and the day menu. While a dialog is open the whole page is dimmed, rail included, down its full
length (`html.has-modal .shell::after`; the dialog's own `::backdrop` covers only the window).

How some values read. The Source column names the FoodData Central dataset, "USDA Foundation" or "USDA SR
Legacy", when `morselog.foods.search` reports it for an item (field `source.dataset`), so near-identical names from
the two datasets can be told apart; an item without it reads "USDA FDC". A portion whose label starts with a number
reads "2 × 0.5 cup, chopped — 78 g" in the diary and in recipe ingredients. In the nutrient tables, protein, carbs
and fat are measured against the macro split, as in the energy card, so both show one percent; every other row
against its minimum, or its maximum when only a maximum is set. Each percent's `title` names its basis.

How writes behave: each form keeps the Core version it was opened with and sends it as `expected_version`. A
form sent again unchanged reuses its `request_id`, so after a lost reply a retry gets Core's stored receipt and
the change is never applied twice. `stale_version` shows a conflict with "Reload and review". Every other App
error code is shown in the form in plain words, with its code in `data-code`. Success is announced only after
Core commits. Names, notes and reasons are inserted with `textContent` only.

## Not in v1

These controls are visible but disabled, with the reason "Coming in a later version": Exercise and Fast in the diary
toolbar, Trends (Charts, Nutrition Report, Food Report), Exercise, Fasting and Sharing in the rail, recipe create,
import and edit, weight goals, and Edit profile on the Profile card. Water tracking, custom biometrics and account
settings are left out entirely.

## Files

- `index.html`, `app.js`: the document and the controller entry.
- `src/router.js`: path routes; reload, back/forward and direct visits rebuild the same page from the URL.
- `src/bridge.js`: `/session` and `/api/call`, the call queue and versioned write forms.
- `src/shell.js`, `src/pages/*.js`, `src/dialogs/*.js`, `src/dialog.js`: the navigation rail, the pages and the dialogs.
- `src/charts.js`: rings, bars and the line chart, drawn as SVG.
- `src/format.js`, `src/meta.js`: dates, times in the account's zone and numbers, plus display names for categories,
  meals, nutrients and error codes.
- `public/icons/*.svg`, `public/favicon.svg`: original icons (22 food categories, meals, navigation, toolbar, actions).
- Browser tests: `apps/morselog/tests/browser/` (`support/host.cjs` starts the Host, `support/browser.cjs` drives
  Chromium and writes the sequences, `support/png.cjs` re-encodes their screenshots losslessly,
  `support/wording-audit.py` checks the wording). Evidence: `apps/morselog/evidence/sequences/` and
  `apps/morselog/evidence/layout/`.

## Wording

The names, labels and sentences are Morselog's own; the layout follows Cronometer Basic, its words do not.
`tests/browser/support/wording-audit.py` (Python standard library, run with `python3 -I`) checks this against the
visible text of the Cronometer reference archives, which stay outside the repository:

```sh
python3 -I apps/morselog/tests/browser/support/wording-audit.py <captures> apps/morselog/gui
```

A GUI string fails when it shares a run of 4 or more words with a reference page, or when it contains one of the
distinctive Cronometer names the script lists ("Energy Summary", "Highlighted Nutrients", "Targets + Profile" and
others). Generic one- or two-word labels such as Diary, Foods, Energy, Protein, Ratios and Fixed Targets are not
names. The only allowed shared run is the USDA food category "Lamb, Veal and Game", which is FDC public data. The
output of the last run is `evidence/layout/wording-audit.txt`.

## Browser tests

`tests/browser/gui.test.cjs` holds 16 `node:test` tests. They share one Host loaded with `seeds/default.json` and
one Chromium context, and they rewrite `evidence/sequences/<workflow>/NN-<step>.png` and `steps.md` on every run
(with `-e MORSELOG_SEQUENCES_DIR=<dir>` they write them to `<dir>` instead and leave the committed ones alone).
They need Playwright for Node. `<pwnode>` is a folder whose `node_modules` holds the `playwright` package. Run
them from the repository root:

```sh
docker run --rm --network host --user "$(id -u):$(id -g)" -e HOME=/tmp -e NODE_PATH=/deps/node_modules \
  -v <pwnode>:/deps:ro -v "$PWD:/repo" -w /repo mcr.microsoft.com/playwright:v1.56.1-noble \
  node --test --test-reporter=spec apps/morselog/tests/browser/gui.test.cjs
```

Pass the file path, not the folder: Node 22 doesn't expand a folder given to `--test`. The run takes about
5 minutes and writes 14 sequences of 1600 × 1000 screenshots. `support/png.cjs` re-encodes each one losslessly
(no row filter, deflate level 9; the pixels are unchanged), which makes them about a fifth smaller than Chromium
writes them. The commit, seed hash, image digest and result of the run behind the committed evidence are in
[`../evidence/README.md`](../evidence/README.md).
`--network host` only lets the container reach the Host on 127.0.0.1. Nothing is published.

Besides the workflows, the tests check:
- the meal header lines against the App's entry macros;
- the diary's hidden title, the "×" before a portion that starts with a number, and that the macro rows of the
  nutrient tables show the energy card's percents;
- the Source column of the "apple" results against the App's items;
- that creating a custom food with an empty required field marks that field and sends nothing;
- the account's name and time zone (a reading entered at 7:30 shows as 7:30 AM);
- the Profile card fields and its disabled Edit profile;
- the whole custom-food and recipe lists in the App's Most Recent order, and switching to Name and back;
- the "apple" results in the App's order, with a raw apple first;
- the dialog shade running the full page length;
- how the page shows each App error code. Those replies are injected by the test with `page.route` (each carries
  `injected_by_test`, and `steps.md` says "response injected by the test" in its Receipt). The approved Diary error
  case, `no_conversion`, cannot be sent from the page, whose unit lists hold only the food's own units; the test
  sends it once through the page's own bridge module (`import('/src/bridge.js')` in `page.evaluate`) and records
  the App's real reply.
