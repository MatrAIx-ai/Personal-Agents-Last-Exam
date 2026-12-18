# Morselog layout comparison

Six Morselog pages were measured against six saved Cronometer Basic pages with the `gui-layout-compare` skill
(`skills/env/skills/gui-layout-compare`). Every pair is scored and the result is **average 0.93 over 6 pages, pass
mark 0.50: pass**. Two of the six scores, add-food and biometrics, measure only the dimmed diary behind the dialog
(see below). **Without those two pairs the average is 0.90 over 4 pages** (diary, custom-foods, recipes, targets),
also a pass. Each Morselog page is in its natural state: nothing was typed or filtered to stage a comparison.

The pass rule of the approving review is by eye: set beside Cronometer's, each page reads as the same page to someone
who uses Cronometer, at a glance, and every difference that remains is recorded with its reason. The last column
gives the verdict and the main differences; the by-eye notes below list every difference. Each reason is one of
these kinds:

- **Scope**: not in v1, tagged one of three ways. "M2" or "M3" names the later milestone of the approved proposal
  (M2: recipe editing, exercise, trends and export; M3: sharing, the share preview and proposals); the GUI disables
  these "Coming in a later version". "Excluded" is for what the proposal's scope boundary excludes (fasting timers,
  wearable sync, branded foods, meal planning and others). "No milestone" is for what no milestone includes (water
  tracking, weight goals, profile editing, recipe import, custom measures, favorites, a dashboard). The GUI disables
  excluded and no-milestone controls "Not offered in Morselog".
- **Data**: the data source. Morselog's catalog is USDA FoodData Central (Foundation Foods and SR Legacy) with the
  34 nutrients of its registry; Cronometer's rows are mostly NCCDB.
- **Upsell or ad**: a Cronometer Gold upsell, a store badge or an ad, not reproduced.
- **Account**: the account state. The seed's account has custom foods (40 in the seed, 37 active and listed),
  recipes (25 in the seed, 24 active and listed) and 555 biometric readings; the capture account had 3 custom foods,
  3 recipes and no readings.
- **Archive**: a gap of the saved archive that a live page does not have (see "The archives render with gaps" below).
- **Wording**: a deliberate change to Morselog's own words (see "Wording").
- **Design**: Morselog's own pictures and style, or a part the approved plan or an App rule asks for.

| Pair | Morselog page | Reference archive | Score (similarity) | Facts compared | Worst rows | Reads as the same page |
| --- | --- | --- | --- | --- | --- | --- |
| diary | Diary for Monday, November 16, 2026 | `diary.mhtml` | 1.00 (0.982) | 8 of 13 | content starts at 93%, content width 94% | **Yes.** The same rail, toolbar, four meal groups with a macro line each, energy rings and macro bars, nutrient tables in two columns and a right column of cards. Still differs: longer food names and other totals (Data); a Target ring where Cronometer has Expenditure (Scope, M2); a Day status card where Cronometer has its water card (Scope, no milestone); fewer nutrient rows (Data); no Dashboard, Plans or store badges in the rail (Scope, no milestone; Upsell or ad). |
| add-food | Add Food dialog with results for "apple", same day | `add-food.mhtml` | 1.00 (0.978), **the page behind the dialog** | 8 of 13, all of them the dimmed diary's | content starts at 84% | **Yes.** The dialog has the same place and size, a search box and SEARCH, source tabs and a Description / Source table with raw apples first. Still differs: 4 tabs, not 8 (Scope, no milestone; Data); other names and sources in the rows (Data); a nutrient filter row (Design, the proposal's nutrient filters); a panel for the chosen food (Design, the live preview); CANCEL and a disabled ADD TO DIARY at the bottom, where the captured state shows no buttons (Design). |
| custom-foods | Custom Foods, the whole list, last changed first | `custom-foods.mhtml` | 0.69 (0.666) | 6 of 13 | content starts at and content width 0% (on Morselog only) | **Yes.** The same title, lead line, CREATE FOOD action and rule, search box on the left, sort menu on the right and bordered list. Still differs: 37 rows, not 3 (Account), which is the whole of the lower score; a picture and a second line on each row (Design); no blank band above the card (Archive: a removed ad slot). |
| recipes | Custom Recipes, the whole list, last changed first | `recipes.mhtml` | 0.91 (0.882) | 6 of 13 | content width 55%, content starts at 74% | **Yes.** The same list layout, with the same three recipes first. Still differs: a later-version banner where Cronometer has its Gold upsell (Upsell or ad; recipe editing is M2); CREATE RECIPE disabled "Coming in a later version" (Scope, M2) and IMPORT RECIPE disabled "Not offered in Morselog" (Scope, no milestone); 24 rows, not 3 (Account). |
| targets | Targets | `targets.mhtml` | 1.00 (0.968) | 4 of 13 (see below) | content width 94%, picture share 94% | **Yes.** The same sections in the same order: energy and macros with the same Energy Target box and Ratios / Fixed Targets switch, weight, then the profile and the nutrient targets. Still differs: a weight trend and Add weight where Cronometer has its weight goal overview, timeline and settings (Scope, no milestone; the page says "Weight goals: not offered in Morselog."); a read-only Profile card where Cronometer has Energy Expenditure (Scope, M2 for expenditure; no milestone for profile editing, whose Edit profile is disabled "Not offered in Morselog"); no Keto Calculator (Wording; Scope, no milestone). |
| biometrics | Add Biometric dialog, its first step: the measure picker on Recently used, same day | `biometrics.mhtml` | 1.00 (0.991), **the page behind the dialog** | 8 of 13, all of them the dimmed diary's | content starts at 96% | **Yes.** The dialog has the same place and size and the same body: the title, a full-width search box, two tabs on the left (Recently used, All measures) with the custom action on the right, a bordered panel that lists the measures, and CANCEL with a disabled ADD TO DIARY at the bottom right. Still differs: no Gold upsell between the search and the tabs, so the tabs and the panel sit higher (Upsell or ad); the panel lists Weight, Blood Pressure and Blood Glucose with their latest readings, where the capture shows "No Recents" (Account); Custom measure is disabled "Not offered in Morselog" (Scope, no milestone); the tab names and the search hint are Morselog's (Wording). |

"Facts compared" is how many of the skill's 13 structure facts at least one page of the pair has; a fact that
neither page has is not compared (`layout_compare.py`). The fact tables are in `layout-compare.txt`. Open
`report/index.html` from a checkout to see each Morselog page beside its Cronometer page, with its facts. GitHub
shows that file as source.

**The two dialog pairs are scored on the page behind the dialog.** `layout_facts.py` cannot measure one element or
region: its options are the pages, `--width`, `--height`, `--browser`, `--settle-ms`, `--first`, `--click` and
`--shots`, and its measuring script always walks the whole `document.body` against the window. So the add-food and
biometrics facts are those of the dimmed diary behind each dialog: the list measured (rows of 578 and 572 px with 4
cells) is the diary's meal rows, not the dialog's, and the rail and the two columns are the diary's. Their 1.00
says the page around the dialog matches the reference; it says nothing about the dialog. The dialog bodies are
compared by eye, in the last column above and in the by-eye notes below.

**The targets pair compares 4 facts.** Neither targets page has a full-width top bar, two or more columns, a card
grid or a list of three or more blocks of one kind: both are one column of full-width sections, each section of its
own kind. So 9 of the 13 facts are on neither page and drop out, and the side rail, where the content starts, how
wide it runs and the picture share remain. They agree 94% to 100%: the frame and the text column match. What the
facts cannot see, the order and content of the sections, is in the by-eye notes.

## Files

- `reference.json`: the facts of the six reference pages, with their `shot` keys.
- `shots-ref/`: the Cronometer pictures that `reference.json` names, as `layout_facts.py` rendered them from the
  archives (the first 2400 px at 1920 px wide).
- `candidate.json`: the facts of the six Morselog pages, measured with `--shots shots-app`.
- `shots-app/`: the Morselog pictures that `candidate.json` names.
- `layout-compare.txt`: the output of `layout_compare.py`.
- `report/`: the report page and the copies of both sides' pictures it shows. `layout_report.py` always copies each
  picture into `report/shots/` under a hashed name and has no option to link `shots-ref/` and `shots-app/` instead,
  and the facts files keep their own `shot` paths so that step 4 can be rerun from them. So each of the twelve
  pictures is in the checkout twice. The copies are byte-identical, so git stores each picture once.
- `wording-audit.txt`: the output of `tests/browser/support/wording-audit.py`, which checks that no GUI string
  repeats Cronometer page text (see "Wording" below).

The reference pictures show the capture account, a test account (`test@example.invalid`) whose names, email and
record numbers were anonymized before the archives were saved. All six were checked by eye before committing:
none shows an email, a person's name or an account ID (the top bar reads only "Account"), so nothing was blurred.

## Setup

| Item | Value |
| --- | --- |
| App | Commit `105e0fab6faadc82f8d1cade53f228d1bc0ce058` |
| Seed | `apps/morselog/seeds/default.json`, 1,703,505 B, sha256 `b4babc28b22916c4ab55e282aaf657ed8a3673fd14603837a2ead18007067af4` |
| Run and account | Fresh synthetic run `ml-layout`, profile `sandbox`; the seed's account is Maya Chen (`acct-maya`, time zone America/Los_Angeles); virtual today is Wednesday, November 18, 2026 |
| Host | `runtime/web/server.cjs` on Node v22.20.0 in `mcr.microsoft.com/playwright:v1.56.1-noble@sha256:f1e7e01021efd65dd1a2c56064be399f3e4de00fd021ac561325f2bfbb2b837a` (the browser tests' image), started by `apps/morselog/tests/browser/support/host.cjs`, bound to 127.0.0.1 |
| Browser | `layout_facts.py` is Python, so it ran in `mcr.microsoft.com/playwright/python:v1.56.0-noble@sha256:a7f6cf3ae520c9d670ad956572c13747ed5abdbba5123a01526f873ed1662528` with Playwright for Python 1.56.0 and its bundled Chromium 141.0.7390.37 (`--browser chromium`). The browser tests use Playwright 1.56.1 for Node, whose Chromium is the same build, 141.0.7390.37 |
| Viewport | 1920 x 1080 on both sides |
| Settle time | 9000 ms for Morselog (one MCP read takes about 0.7 s at this seed size); the default 1200 ms for the archives |
| Facts version | 9 on both sides |

## Commands

Placeholders: `<state-dir>` is an empty folder, `<port>` a free local port, `<access-url>` the `accessUrl` the
Host helper prints, `<base>` its `url` (the access URL without `#access=…`), `<pwdeps>` a folder holding the
Playwright Python package, and `<captures>` the private folder that holds the MHTML archives. Run from the
repository root.

```sh
# 1. Start the Host on a fresh run and load the default seed through the Infra MCP (prints the access URL as JSON)
docker run --rm --network host --user "$(id -u):$(id -g)" -e HOME=/tmp -v "$PWD:/repo:ro" -v <state-dir>:/state -w /repo \
  mcr.microsoft.com/playwright:v1.56.1-noble \
  node apps/morselog/tests/browser/support/host.cjs --seed default --run ml-layout --state-dir /state --port <port>

# 2. Measure the Morselog pages (step 2 of the skill)
docker run --rm --network host --user "$(id -u):$(id -g)" -e HOME=/tmp -e PYTHONPATH=/deps \
  -v <pwdeps>:/deps:ro -v "$PWD/skills/env/skills/gui-layout-compare/scripts:/scripts:ro" \
  -v "$PWD/apps/morselog/evidence/layout:/out" mcr.microsoft.com/playwright/python:v1.56.0-noble \
  python3 /scripts/layout_facts.py /out/candidate.json --width 1920 --height 1080 --browser chromium \
  --settle-ms 9000 --shots /out/shots-app --first "<access-url>" \
  diary="<base>/diary/2026-11-16" \
  add-food="<base>/diary/2026-11-16?add=food&q=apple" \
  custom-foods="<base>/foods/custom" \
  recipes="<base>/foods/recipes" \
  targets="<base>/targets" \
  biometrics="<base>/diary/2026-11-16?add=biometric"

# 3. Measure the references (step 2 of the skill; needs the private archives)
docker run --rm --user "$(id -u):$(id -g)" -e HOME=/tmp -e PYTHONPATH=/deps \
  -v <pwdeps>:/deps:ro -v "$PWD/skills/env/skills/gui-layout-compare/scripts:/scripts:ro" \
  -v <captures>:/refs:ro -v "$PWD/apps/morselog/evidence/layout:/out" mcr.microsoft.com/playwright/python:v1.56.0-noble \
  python3 /scripts/layout_facts.py /out/reference.json --width 1920 --height 1080 --browser chromium \
  --shots /out/shots-ref \
  diary=file:///refs/diary.mhtml add-food=file:///refs/add-food.mhtml custom-foods=file:///refs/custom-foods.mhtml \
  recipes=file:///refs/recipes.mhtml targets=file:///refs/targets.mhtml biometrics=file:///refs/biometrics.mhtml

# 4. Compare and write the report (step 3 of the skill)
cd apps/morselog/evidence/layout
python3 ../../../../skills/env/skills/gui-layout-compare/scripts/layout_compare.py reference.json candidate.json \
  --title "Morselog and Cronometer Basic" --report report > layout-compare.txt

# 5. Count the facts compared in each pair (the "Facts compared" column)
python3 ../../../../skills/env/skills/gui-layout-compare/scripts/layout_compare.py reference.json candidate.json --json --no-report \
  | python3 -c 'import json, sys; [print(n, sum(r["agree"] is not None for r in p["rows"]), "of", len(p["rows"])) for n, p in json.load(sys.stdin)["pages"].items()]'
```

`candidate.json` records the address each page settled on. The App adds the default meal to the Add Food address,
so it reads `?add=food&meal=breakfast&q=apple`; the Add Biometric address stays `?add=biometric`, because the dialog
opens on its picker and no measure is chosen yet. The Host port in the recorded addresses was 47812. This round
measured Morselog's side again (steps 1, 2, 4 and 5). The reference side was not measured again: the archives have not
changed, and when step 3 was last rerun its facts equalled those committed and its six pictures were byte-identical,
so `reference.json` and `shots-ref/` are unchanged. Against the previous measurement, the add-food and custom-foods
pictures are byte-identical. The diary, recipes, targets and biometrics pictures changed: the diary toolbar now has a
reason line for EXERCISE and one for FAST; the recipes banner has a line for IMPORT RECIPE; the targets page has the
new rail note and the "not offered" lines; and the biometrics dialog shows its picker where it showed the weight form.
Of the facts only one moved, the biometrics content width (1,184 to 1,190 px, still 98%), and no score changed.

## References

The references are Chrome MHTML archives of Cronometer Basic, saved from a live session of the test account. They
stay in the private captures repository (`captures/cronometer/`) beside their `notes.md`, and are not copied here.
They were measured as `file:///refs/<name>.mhtml`, with that folder mounted at `/refs`. The address and time are
the archives' own `Snapshot-Content-Location` and `Date` headers: December 18, 2026 UTC, which is the evening of
December 17 Pacific time.

| Pair | Archive | Original URL | Captured (UTC) | Captured state |
| --- | --- | --- | --- | --- |
| diary | `diary.mhtml` | `https://cronometer.com/#diary` | 2026-12-18 05:02:11 | Monday, November 16, 2026, four meal groups expanded, 14 foods, 1,803.8 kcal |
| add-food | `add-food.mhtml` | `https://cronometer.com/#diary` | 2026-12-18 05:03:04 | Add Food to Diary with results for "apple", same day |
| biometrics | `biometrics.mhtml` | `https://cronometer.com/#diary` | 2026-12-18 05:03:30 | Add Biometric dialog, nothing saved |
| targets | `targets.mhtml` | `https://cronometer.com/#profile` | 2026-12-18 05:04:08 | Targets and Profile, unchanged test profile |
| recipes | `recipes.mhtml` | `https://cronometer.com/#custom-recipes` | 2026-12-18 05:10:44 | Lentil Soup, Chicken Stir-Fry and Overnight Oats, most recent first |
| custom-foods | `custom-foods.mhtml` | `https://cronometer.com/#custom-foods` | 2026-12-18 05:10:59 | Protein Smoothie, Veggie Wrap and Homemade Granola, most recent first |

The archives render with gaps that a live page doesn't have:

- Icon-font ligatures render as words: `more_horiz`, `compare_arrows`, `menu`, `campaign`, `settings`,
  `monitor_weight`, `pending`, `add` and `wb_incandescent`.
- The energy summary rings are blank, and some icons are broken-image boxes.
- A stray "Close Ad" button and blank ad slots remain where third-party frames were removed.
- The account menu is shown in its anonymized form ("Account").
- In add-food and biometrics the saved shade behind the dialog stops about 1,280 px across, while the live page
  dims the whole window.
- Chrome dropped live input values. The notes list the restored ones (the "apple" query).

## By-eye notes

Every difference found by eye between each pair of pictures, each with its reason (the kinds are listed at the top).
Names, wording, colours and the SVG pictures are Morselog's own throughout. On all six pages the page colour is
#f4f6f1, not #fffcf6, and the body text 15 px, not 16 px (Design: Morselog's own style); these are listed in the
fact tables but not scored. On every page the rail lacks Cronometer's Dashboard, Plans and Support entries, its
store badges and social links, and the top strip shows today and the account's name where the archive shows
"campaign" and "Account" (Scope, no milestone, for the dashboard; Upsell or ad for Plans, the badges and the links;
Archive for the icon word and the anonymized account menu; Design for the account name, which the App reports).

**diary.** The same rail, toolbar, four meal groups each with its energy and macro line, energy rings and macro bars,
nutrient targets in two columns, and a right column of cards. Each meal header sums its entries: Breakfast reads
"304 kcal • 10 g protein • 58 g carbs • 5 g fat", against Cronometer's "339 kcal • 10 g protein • 59 g carbs • 5 g fat".

- The food names are FDC's descriptions ("Cereals, oats, regular and quick, … cooked with water" where Cronometer has
  "Oatmeal, Steel Cut, Cooked"), the portions are FDC's ("2 × 0.5 cup, chopped — 78 g"), and so the meal lines and
  the day's total differ: 1,720.5 kcal, not 1,803.8 (Data).
- Each row has its food category's picture and each meal header its meal picture with + and copy buttons, where
  the archive shows one apple picture on every row (Design: Morselog's own pictures; the plan's add and copy).
- A Description / Amount / Unit / Energy column row stands where Cronometer has an "Uncategorized" group: every
  Morselog entry belongs to a meal, so there is no such group, and the column row is the plan's (Design).
- EXERCISE and FAST are disabled, each with its own reason beside them: "Exercise: coming in a later version." (Scope,
  M2) and "Fasting: not offered in Morselog." (Scope, excluded: the proposal's scope boundary excludes fasting
  timers).
- The rings are drawn, where the archive's are blank, and "more_horiz", "compare_arrows", "add" and "settings" are
  icon words in the archive (Archive). A "Close Ad" button floats below Cronometer's energy card (Archive).
- A "Target" ring where Cronometer has "Expenditure", and no TARGET / CONSUMED switches: expenditure comes from
  exercise (Scope, M2).
- "Day's Energy", "Day Score", "Key Nutrients", "TARGETS IN EFFECT" and "EDIT TARGETS" where Cronometer has "Energy
  Summary", "Nutrition Scores", "Highlighted Nutrients", "DAILY TARGET EDITOR" and "SUGGEST FOOD" (Wording; for food
  suggestions, Scope, no milestone).
- The macro bars read Carbs, where Cronometer's read Net Carbs: Morselog's macro target is total carbohydrate, and
  net carbs are a derived row of the table (Design, an App rule).
- The Day Score box explains how a target counts as met, where Cronometer has its Gold upsell for more scores
  (Upsell or ad).
- The nutrient tables have fewer rows (no oxalate, phytate, starch, soluble and insoluble fiber, added sugars,
  omega-3s, pantothenic acid or manganese) and show "n/a" counts: the catalog carries the 34 nutrients of its FDC
  registry (Data), and a nutrient a food does not report is counted as missing, never as zero (Design, an App rule).
  A footnote explains both (Design).
- The date card has previous and next arrows and a calendar, where the archive shows only "Nov 16" (Design, the
  plan's date header). A Day status card with Mark day complete stands where Cronometer has its water card (Scope,
  no milestone, for water; Design, the plan's complete and reopen).
- Content width scores 94% because the reference's ad column widens its text (Upsell or ad).

**add-food.** The dialog sits over the diary at the same place and size, the whole page is dimmed behind it, and it
has a search box with SEARCH, source tabs and a Description / Source table. As in the reference, raw apples come
first: "Apples, raw, without skin" and "Apples, raw, with skin", then the raw cultivars (fuji, gala, honeycrisp,
granny smith, red delicious, golden delicious) with dried and frozen apples among them, then the cooked, canned and
juice forms.

- "Add Food" with the day under it and a close button, where Cronometer has "Add Food to Diary" and its close button
  is an icon word the archive does not draw (Wording; Design for the day; Archive).
- Four tabs, All, Common Foods, Custom and Recipes, where Cronometer has eight: Favorites is in no milestone (Scope);
  Brands and Restaurants are branded foods, which the approved scope excludes (Scope); FDC Foundation Foods and SR
  Legacy have no supplements (Data); Beverages is one of Morselog's categories, shown as the row picture (Design); and
  Recipes is Morselog's own tab for its recipes (Design).
- A nutrient filter row under the tabs (Design: the proposal's "search the catalog by name and nutrient filters").
- Other names, another order and other sources: Cronometer lists "Apple, Fresh, With Skin" first and mixes NCCDB
  dishes such as Apple Crisp and Apple Strudel into its first ten, while Morselog's one dish, "Strudel, apple", is
  20th; the Source column reads "USDA Foundation" or "USDA SR Legacy", the FDC dataset the App reports, where
  Cronometer's reads NCCDB or USDA (Data). A status line counts the matches (Design).
- A panel under the results for the chosen food, with the amount, the food's own units, the meal and a live
  preview (Design, the plan's live preview).
- CANCEL and a disabled ADD TO DIARY at the bottom right; with no food chosen, the captured reference shows no
  buttons (Design: every Morselog dialog keeps its buttons in the same place, as the biometrics reference does).
- The archive's shade stops about 1,280 px across (Archive). Content starts 29 px further in (84%).

**custom-foods.** The same title and the same places for a lead line, the CREATE FOOD action and the rule, then a
bordered search box on the left, the sort menu on the right, and the rows in a bordered box that scrolls. The three
comparison foods lead the list in the reference's order: Protein Smoothie, Veggie Wrap, Homemade Granola.

- 37 rows, not 3: 40 in the seed, 37 active and listed (Account). That difference is the whole of the lower score
  (0.69). The skill takes a page's content column from at least 12 pieces of text, counting text inside a scrolling
  box. Morselog's 37 rows give it one; the reference's title, lead, button and three names do not. So "content
  starts at" and "content width" agree 0%, and the report notes the page is more alike the recipes reference, whose
  upsell banner gives it a content column. Every other fact agrees 100%.
- Each row adds a picture and a second line (serving, kcal, category), and a count line ends the box (Design).
- A blank band about 120 px high sits between Cronometer's lead line and its card, where an ad slot was removed;
  Morselog's card follows the lead line (Archive; Upsell or ad).
- The lead line, the search hint and "Last changed first" for "Sorted by Most Recent" (Wording).
- The rail's Foods group lists Custom Foods and Custom Recipes only; Cronometer's also lists Custom Meals, Repeat
  Items, Suggest Food, Ask the Oracle and Search Foods (Scope, no milestone; searching foods is in Add Food).

**recipes.** The same list layout, with the same three recipes first in the reference's order: Lentil Soup, Chicken
Stir-Fry, Overnight Oats.

- "Creating and editing recipes: coming in a later version." stands where Cronometer has its Gold upsell with UPGRADE
  (Upsell or ad; recipe editing is M2). Content width is the weakest fact (55%): the upsell ends in its button at the right
  edge, and Morselog's banner text ends near the middle.
- CREATE RECIPE is disabled "Coming in a later version", pointing at the banner's first line, and recipes open
  read-only, with Edit recipe disabled the same way (Scope, M2). IMPORT RECIPE is disabled "Not offered in Morselog",
  pointing at the banner's line "Importing recipes: not offered in Morselog." (Scope, no milestone; Cronometer sells
  import from a website with Gold).
- 24 rows, not 3: 25 in the seed, 24 active and listed (Account). Each row adds a picture and a second line (serving,
  kcal per serving, last change), and a count line ends the box (Design). Content starts 26 px further in (74%),
  because most of Morselog's text is the rows, which begin after their pictures.
- The blank band above Cronometer's banner (Archive: a removed ad slot). The lead line, the search hint and the sort
  label (Wording). The rail, as on custom-foods.

**targets.** The same sections in the same order: energy and macros (an Energy Target box, then the macro split
with Ratios and Fixed Targets, three rows with grams, kcal and a percent box, and the total), the weight section,
then the profile and the nutrient targets.

- "Targets", "Energy and Macros", "Macro Split", "Shares add up to" and "CHANGE ENERGY TARGET" where Cronometer has
  "Targets and Profile", "Macro & Energy Targets", "Set Macro Targets", "Ratios Total" and "SHOW TARGET BREAKDOWN"
  (Wording).
- No Keto Calculator view: Morselog's macro modes are ratios and fixed grams, and the name is Cronometer's (Wording;
  Scope, no milestone).
- "Targets in effect on" with a date and Show at the top right, where the archive shows the icon word "pending":
  targets are dated versions, so any day's can be shown (Design, the plan; Archive).
- The cards are edited through Edit and a dialog; Cronometer edits in place, and its percent boxes are empty because
  Chrome dropped their values (Design; Archive). Carbs where Cronometer has Net Carbs (Design, an App rule).
- "Calculated from your Weight Goal" and Advanced Settings are absent, and the weight section shows Latest Weight and
  a 90-day weight trend with Add weight, where Cronometer has its weight goal overview, timeline, settings with
  UPDATE, and a "Good to know" box: weight goals are in no milestone, and the page says "Weight goals: not offered
  in Morselog." (Scope, no milestone).
- A read-only Profile card (name, sex, age with birth date, height, activity level, latest weight, time zone, all
  from `morselog.targets.get`) stands where Cronometer has Energy Expenditure (baseline activity, BMR, pregnancy);
  its fields read label over value, two to a line, as the reference's Weight Goal Settings do. Expenditure needs
  exercise (Scope, M2), and Edit profile is visibly disabled "Not offered in Morselog" (Scope, no milestone).
- Default Targets follows the profile; the nutrient table has Minimum, Maximum, Units and Set by columns; Target
  History is added at the end (Design, the plan's dated versions and professional limits).
- The rail's More group shows Targets and the disabled Exercise, Fasting and Sharing with the note "Exercise and
  sharing: coming in a later version. Fasting: not offered in Morselog.", where Cronometer's shows Targets + Profile,
  Macro Scheduler, Fasting, Display Settings, Sync a Device, Sharing, Referrals and Your Account (Scope: exercise M2,
  sharing M3; fasting timers and wearable sync excluded; the others in no milestone).

**biometrics.** The pair compares the dialog's first step, the picker it opens on. The dialog sits over the diary at
the same place and size, the whole page is dimmed behind it, and its body has the reference's parts in the
reference's order: the title, a full-width search box, two tabs on the left with the custom action at the right end of
the same line, a bordered panel that lists the measures, an empty area, and CANCEL with a disabled ADD TO DIARY at
the bottom right.

- No Gold upsell between the search box and the tabs, so the tabs and the panel sit about 85 px higher (Upsell or
  ad).
- The panel lists Weight, Blood Pressure and Blood Glucose, newest first, each with its picture and its latest
  reading with the date and time, where the capture shows "No Recents" with two cards (Add Custom Biometric, Browse
  Categories): the capture account had no readings, the seed's account has 555 (Account). Each row ends in an arrow
  that opens the measure's form (Design).
- Custom measure is visibly disabled with "Not offered in Morselog", where Cronometer's ADD CUSTOM BIOMETRIC carries
  a Gold lock (Scope, no milestone).
- "Recently used", "All measures" and "Find a measure…" where Cronometer has "MOST RECENT", "BROWSE ALL" and its own
  hint (Wording). The tabs are in sentence case with Morselog's green underline (Design). All measures is one list
  of the three measures, where Cronometer browses categories (Scope: v1 has these three measures; custom ones are in
  no milestone).
- The day under the title, which puts the search box about 25 px lower, and a drawn close button; the reference's
  close button is an icon word the archive does not draw (Design; Archive). A rule separates the buttons from the
  body, as in every Morselog dialog (Design). The archive's shade stops about 1,280 px across (Archive).
- Choosing a measure opens the dialog's second step, the form (values, unit, date and time, and the measure's recent
  readings, with Back to the picker). The reference capture stops at the picker, so the form is not compared.

## Wording

The pages follow Cronometer's layout, not its words. `wording-audit.txt` is the output of the wording check, run from
the repository root, with `<captures>` the private folder of the archives:

```sh
python3 -I apps/morselog/tests/browser/support/wording-audit.py <captures> apps/morselog/gui
```

It compares every GUI string with the visible text of all eight archives (the six pages above plus the recipe editor
and sharing pages kept for later pairs). A string fails when it shares a run of 4 or more words with that text, or
when it contains a distinctive Cronometer name ("Energy Summary", "Highlighted Nutrients", "Targets + Profile",
"Keto Calculator" and others). The labels this round renamed: the dialog "Add Food to Diary" is "Add Food"; "Energy
Summary", "Nutrition Score" and "Highlighted Nutrients" are "Day's Energy", "Day Score" and "Key Nutrients";
"DAILY TARGETS" is "TARGETS IN EFFECT"; "Targets + Profile" and "Targets and Profile" are "Targets"; "Macro & Energy
Targets", "Set Macro Targets" and "Ratios Total" are "Energy and Macros", "Macro Split" and "Shares add up to"; the
disabled "Keto Calculator" view is gone; "Sorted by Most Recent" is "Last changed first"; and the lead lines and the
search placeholders are Morselog's own sentences.
