# Morselog layout comparison

Six Morselog pages were measured against six saved Cronometer Basic pages with the `gui-layout-compare` skill
(`skills/env/skills/gui-layout-compare`). Every pair is scored and the result is **average 0.93 over 6 pages, pass
mark 0.50: pass**. Each Morselog page is in its natural state: nothing was typed or filtered to stage a comparison.

| Pair | Morselog page | Reference archive | Score | Similarity | Worst rows |
| --- | --- | --- | --- | --- | --- |
| diary | Diary for Monday, November 16, 2026 | `diary.mhtml` | 1.00 | 0.982 | content starts at 93%, content width 94% |
| add-food | Add Food dialog with results for "apple", same day | `add-food.mhtml` | 1.00 | 0.978 | content starts at 84% |
| custom-foods | Custom Foods, the whole list, Sorted by Most Recent | `custom-foods.mhtml` | 0.69 | 0.666 | content starts at and content width 0% (on Morselog only) |
| recipes | Custom Recipes, the whole list, Sorted by Most Recent | `recipes.mhtml` | 0.91 | 0.882 | content width 55%, content starts at 74% |
| targets | Targets and Profile | `targets.mhtml` | 1.00 | 0.968 | content width 94%, picture share 94% |
| biometrics | Add Biometric dialog, weight, same day | `biometrics.mhtml` | 1.00 | 0.991 | content starts at 96% |

The fact tables are in `layout-compare.txt`. Open `report/index.html` from a checkout to see each Morselog page
beside its Cronometer page, with its facts. GitHub shows that file as source.

## Files

- `reference.json`: the facts of the six reference pages, with their `shot` keys.
- `shots-ref/`: the Cronometer pictures that `reference.json` names, as `layout_facts.py` rendered them from the
  archives (the first 2400 px at 1920 px wide).
- `candidate.json`: the facts of the six Morselog pages, measured with `--shots shots-app`.
- `shots-app/`: the Morselog pictures that `candidate.json` names.
- `layout-compare.txt`: the output of `layout_compare.py`.
- `report/`: the report page and the copies of both sides' pictures it shows.

The reference pictures show the capture account, a test account (`test@example.invalid`) whose names, email and
record numbers were anonymized before the archives were saved. All six were checked by eye before committing:
none shows an email, a person's name or an account ID (the top bar reads only "Account"), so nothing was blurred.

## Setup

| Item | Value |
| --- | --- |
| App | Commit `aa6de1b1` plus the uncommitted GUI round-2 changes (`gui/`, `contribution/gui.json`, `tests/browser/`) |
| Seed | `apps/morselog/seeds/default.json`, 1,703,207 B, sha256 `ce29f2ca8916ea2af4ed94e1f19bf19bb4cb5674c91cfc9dedd035a192c9e7a1` |
| Run and account | Fresh synthetic run `ml-layout`, profile `sandbox`; the seed's account is Maya Chen (`acct-maya`, time zone America/Los_Angeles); virtual today is Wednesday, November 18, 2026 |
| Host | `runtime/web/server.cjs` on Node v22.24.0, started by `apps/morselog/tests/browser/support/host.cjs`, bound to 127.0.0.1 |
| Browser | Playwright 1.56.0 bundled Chromium 141.0.7390.37 (`--browser chromium`), image `mcr.microsoft.com/playwright/python:v1.56.0-noble@sha256:a7f6cf3ae520c9d670ad956572c13747ed5abdbba5123a01526f873ed1662528` |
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
node apps/morselog/tests/browser/support/host.cjs --seed default --run ml-layout --state-dir <state-dir> --port <port>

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
```

`candidate.json` records the address each page settled on. The App adds the default meal and kind to the dialog
addresses, so they read `?add=food&meal=breakfast&q=apple` and `?add=biometric&kind=weight`. The Host port in the
recorded addresses was 47812. Step 3 was run again for this round: its facts equal those of the first measurement,
and five of the six pictures are byte-identical. The add-food picture differs by a few bytes of JPEG encoding.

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
  "Strudel, apple", is 20th. Morselog has four source tabs, not eight, plus a nutrient filter and a detail panel
  with a live preview. Content starts 29 px further in (84%).
- **custom-foods.** The page has the same title, lead text, CREATE FOOD action and rule. Below them are a bordered
  search box on the left, "Sorted by Most Recent" on the right, and the rows in a fixed-height box that scrolls. The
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
- **targets.** The section order is the same: macro and energy targets, the weight section, then the profile, and
  Nutrient Targets. A weight trend chart replaces the weight goal timeline ("Weight goals: coming in a later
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
