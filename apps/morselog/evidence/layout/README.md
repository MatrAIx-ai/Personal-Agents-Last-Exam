# Morselog layout comparison

Six Morselog pages were measured against six saved Cronometer Basic pages with the `gui-layout-compare` skill
(`skills/env/skills/gui-layout-compare`). Every pair is scored and the result is **average 0.93 over 6 pages, pass
mark 0.50: pass**. Each Morselog page is in its natural state: nothing was typed or filtered to stage a comparison.

| Pair | Morselog page | Reference archive | Score (similarity) | Facts compared | Worst rows | Reads as the same page |
| --- | --- | --- | --- | --- | --- | --- |
| diary | Diary for Monday, November 16, 2026 | `diary.mhtml` | 1.00 (0.982) | 8 of 13 | content starts at 93%, content width 94% | **Yes.** The same rail, toolbar, four meal groups with a macro line each, energy rings and bars, and nutrient tables in two columns; the food names are FDC's. |
| add-food | Add Food dialog with results for "apple", same day | `add-food.mhtml` | 1.00 (0.978), **the page behind the dialog** | 8 of 13, all of them the dimmed diary's | content starts at 84% | **Yes.** The dialog has the same place and size, a search box and button, source tabs, a Description / Source table with raw apples first, and CANCEL / ADD TO DIARY at the bottom right; Morselog has 4 tabs, not 8, plus a nutrient filter and a detail panel. |
| custom-foods | Custom Foods, the whole list, last changed first | `custom-foods.mhtml` | 0.69 (0.666) | 6 of 13 | content starts at and content width 0% (on Morselog only) | **Yes.** The same title, lead line, CREATE FOOD action and rule, search box on the left, sort menu on the right and scrolling list; the low score is the missing content column of the reference only. |
| recipes | Custom Recipes, the whole list, last changed first | `recipes.mhtml` | 0.91 (0.882) | 6 of 13 | content width 55%, content starts at 74% | **Yes.** The same list layout, with the same three recipes first; a later-version banner stands where the Gold upsell is, and create and import are visibly disabled. |
| targets | Targets | `targets.mhtml` | 1.00 (0.968) | 4 of 13 (see below) | content width 94%, picture share 94% | **Yes.** The same sections in the same order: energy and macros, weight, profile, nutrient targets; a weight trend and a read-only profile stand where Cronometer has its goal timeline and goal settings. |
| biometrics | Add Biometric dialog, weight, same day | `biometrics.mhtml` | 1.00 (0.991), **the page behind the dialog** | 8 of 13, all of them the dimmed diary's | content starts at 96% | **Partly.** The frame, the dialog's place and size and its CANCEL / ADD TO DIARY buttons match; the body does not: kind tabs, a form and a Most Recent list, where Cronometer has a search box, a Gold upsell, Most Recent and Browse All tabs and "No Recents". |

"Facts compared" is how many of the skill's 13 structure facts at least one page of the pair has; a fact that
neither page has is not compared (`layout_compare.py`). The fact tables are in `layout-compare.txt`. Open
`report/index.html` from a checkout to see each Morselog page beside its Cronometer page, with its facts. GitHub
shows that file as source.

**The two dialog pairs are scored on the page behind the dialog.** `layout_facts.py` cannot measure one element or
region: its options are the pages, `--width`, `--height`, `--browser`, `--settle-ms`, `--first`, `--click` and
`--shots`, and its measuring script always walks the whole `document.body` against the window. So the add-food and
biometrics facts are those of the dimmed diary behind each dialog: the list measured (rows of 578 and 572 px with 4
cells) is the diary's meal rows, not the dialog's, and the rail and the two columns are the diary's. Their 1.00 says the page around the dialog matches the reference; it says nothing about
the dialog. The dialog bodies are compared by eye, in the last column above and in the by-eye notes below.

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
| App | Commit `c2d95b91565a1e2adc04349e622621c7b1749374` |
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

`candidate.json` records the address each page settled on. The App adds the default meal and kind to the dialog
addresses, so they read `?add=food&meal=breakfast&q=apple` and `?add=biometric&kind=weight`. The Host port in the
recorded addresses was 47812. Step 3 was run again for this round: its facts equal those already committed and all six
pictures are byte-identical, so `reference.json` and `shots-ref/` are unchanged. Only Morselog's side moved: on
custom-foods the content column is 378 px wide (was 331), and the diary pages are 18 px taller. No score changed.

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

These differences were checked against the reference pictures. Names, wording, colours and the SVG pictures are
Morselog's own.

- **diary.** The structure is the same: a left rail, the toolbar, the four meal groups, and a right column with the
  energy summary and nutrient targets. Each meal header now reads like the reference's, with energy, protein, carbs
  and fat summed from the entries: Breakfast "304 kcal • 10 g protein • 58 g carbs • 5 g fat", against Cronometer's
  "339 kcal • 10 g protein • 59 g carbs • 5 g fat". The food names come from USDA FoodData Central, not NCCDB, so they
  are longer and the day totals 1,720.5 kcal, not 1,803.8. A "Target" ring replaces "Expenditure". The right column
  has a Day status card where Cronometer has its water card. The nutrient tables have fewer rows. The top strip
  shows today and the account's name, which the App reports, where the reference shows its "Account" menu. Content
  width scores 94%, because the reference's ad column widens its text.
- **add-food.** The dialog sits over the diary at the same place and size, and the whole page is dimmed behind it.
  As in the reference, raw apples come first: "Apples, raw, without skin" and "Apples, raw, with skin". The raw
  cultivars follow (fuji, gala, honeycrisp, granny smith, red delicious, golden delicious), with dried and frozen
  apples among them, and then the cooked, canned and juice forms. Cronometer lists "Apple, Fresh, With Skin" first
  and mixes NCCDB dishes such as Apple Crisp and Apple Strudel into its first ten. Morselog's one dish,
  "Strudel, apple", is 20th. The Source column names each row's database, as the reference's does (NCCDB, USDA):
  Morselog's rows read "USDA Foundation" or "USDA SR Legacy", the FDC dataset the App reports for the food. Morselog
  has four source tabs, not eight, plus a nutrient filter and a detail panel with a live preview. Content starts
  29 px further in (84%).
- **custom-foods.** The page has the same title and the same places for a lead line, the CREATE FOOD action and
  the rule; the lead line is Morselog's own words. Below them are a bordered search box on the left, the sort menu
  ("Last changed first") on the right, and the rows in a fixed-height box that scrolls. The
  page is the natural, unfiltered list. The seed holds 40 custom foods, 37 of them active and listed, and the three
  comparison foods lead it in the reference's order: Protein Smoothie, Veggie Wrap, Homemade Granola. The capture
  account had only these three. That difference is the whole of the lower score (0.69). The skill takes a page's
  content column from at least 12 pieces of text, counting text inside a scrolling box. Morselog's 37 rows, each a
  name and a serving line, give it one; the reference's title, lead, button and three names do not. So "content
  starts at" and "content width" agree 0%, and the report notes the page is more alike the recipes reference, whose
  upsell banner gives it a content column. Every other fact agrees 100%. Each Morselog row also adds a small picture
  and a second line (serving, kcal, category).
- **recipes.** The list layout is the same, with the same three recipes first in the reference's order: Lentil Soup,
  Chicken Stir-Fry, Overnight Oats, of 24 active recipes. "Recipe editing is coming in a later version" replaces the
  Gold upsell, and CREATE RECIPE and IMPORT RECIPE are visibly disabled with that reason. Recipes open read-only.
  Content width is the weakest fact (55%): the reference's upsell ends in an UPGRADE button at the right edge, and
  Morselog's banner text ends near the middle. Content starts 26 px further in (74%), because most of Morselog's text
  is the rows, which begin after their pictures.
- **targets.** The section order is the same: energy and macros, the weight section, then the profile, and the
  nutrient targets. A weight trend chart replaces the weight goal timeline ("Weight goals: coming in a later
  version"). Cronometer keeps its profile settings (baseline activity, BMR, pregnancy) in Energy Expenditure;
  Morselog shows a read-only Profile card in that place: name, sex, age with birth date, height, activity level,
  latest weight and time zone, all from `morselog.targets.get`. Its fields read label over value, two to a line, as
  the reference's Weight Goal Settings do. A first layout this round, one full-width row per field, measured as a
  list of rows that the reference doesn't have and scored 0.57. Edit profile is visibly disabled "Coming in a later
  version". Default Targets follows the profile. The nutrient table has Minimum, Maximum, Units and Set by columns.
  Target History is added at the end.
- **biometrics.** The dialog sits over the diary at the same place and size, the whole page is dimmed behind it,
  and CANCEL and ADD TO DIARY are at the bottom right. Morselog shows kind tabs (Weight, Blood Pressure, Blood
  Glucose) with the form and a Most Recent list beside it. Cronometer shows a search box, a Gold upsell, Most Recent
  and Browse All tabs, and "No Recents".

All six pages share Morselog's style. The page colour is #f4f6f1, not #fffcf6, and the body text is 15 px, not
16 px. These are listed in the tables but not scored.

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
