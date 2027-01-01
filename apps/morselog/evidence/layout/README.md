# Morselog layout comparison

Eight Morselog pages were measured against the eight saved Cronometer pages with the `gui-layout-compare` skill (`skills/env/skills/gui-layout-compare`), at 1920 px and again at 1280 px. **1920 px: average 0.76 over 8 pages. 1280 px: average 0.71 over 8 pages. The pass mark is 0.50, so both pass.** Each Morselog page is opened by its address alone in the delivered account; nothing was typed, filtered or arranged to raise a score. The Add Food pair carries the search `q=apple`, because the reference was saved with "apple" searched.

The rule of the approving review is by eye: beside Cronometer's, each page reads as the same page to someone who uses Cronometer, and every remaining difference has a reason. The reasons used below:

- **Data**: Morselog's foods come from USDA FoodData Central; Cronometer's rows are mostly NCCDB.
- **Account**: the delivered account holds 23 months of records; the capture account was nearly empty.
- **Upsell or ad**: a Gold upsell, a store badge, a social link or an ad slot. Not reproduced, because nothing is for sale here.
- **Archive**: a gap of the saved archive that a live page does not have (see "References").
- **Wording**: Morselog's own words in place of Cronometer's.
- **Design**: Morselog's own pictures and style, or a part the approved plan asks for.

"A later version", "excluded" and "no milestone", the reasons of the first delivery, are gone: every feature they stood for is built. What an offline App cannot do is listed at the end.

## Scores

| Pair | Morselog page | Reference | 1920 px | 1280 px | Lowest facts at 1920 px | Reads as the same page |
| :--- | :--- | :--- | ---: | ---: | :--- | :--- |
| diary | Diary for Monday, November 16, 2026 | `diary.mhtml` | 1.00 | 0.87 | content width 92%, content starts at 93% | Yes |
| add-food | Add Food with results for "apple", same day | `add-food.mhtml` | 0.77 | 0.87 | content starts at 0%, cells per row 50% | Yes |
| biometrics | Add Biometric, its first step, same day | `biometrics.mhtml` | 0.80 | 0.77 | cells per row 25%, list row height 52% | Yes |
| custom-foods | Custom Foods, the whole list | `custom-foods.mhtml` | 0.69 | 0.68 | content starts at 0%, content width 0% | Yes |
| recipes | Custom Recipes, the whole list | `recipes.mhtml` | 0.87 | 0.89 | content width 32%, content starts at 74% | Yes |
| recipe-editor | Edit recipe, Lentil Soup | `recipe-editor.mhtml` | 0.51 | 0.50 | card height 0%, card width 0% | Yes |
| targets | Targets | `targets.mhtml` | 0.58 | 0.56 | cells per row 0%, list row height 0% | Yes |
| sharing | Sharing | `sharing.mhtml` | 0.86 | 0.55 | cells per row 50%, content starts at 76% | Yes |

- **add-food and biometrics score lower at 1920 px because of where the dialog stands.** Both sites centre their dialogs. The archives were saved in a window about 1,280 px wide and keep that position, so at 1920 px the captured dialog stands to the left of the middle and Morselog's in the middle. At 1280 px the two stand at the same place (Archive). The tool measures the whole window, so its facts mix the dialog with the dimmed diary behind it; the dialogs are compared by eye below.
- **custom-foods, targets and recipe-editor score lower, each for a reason that is not the page's order.** The tool finds a page's text column, cards and list from repeated elements:
  - Custom Foods has 37 rows where the capture has 3 (Account), which gives it a text column that the reference lacks.
  - Targets has a nutrient table and dated rows where the capture has none in view (Account).
  - In the recipe editor the tool takes Morselog's form rows for the list and the capture's ingredient rows for its own. It also counts three boxes of 159 × 100 px in the capture where Morselog draws one bar (Design).
- sharing is lower at 1280 px (0.55) for the same reason: it lists a share and three proposals where the capture says "None" (Account).
- Each fact table is in [`layout-compare.txt`](layout-compare.txt) (1920 px) and [`w1280/layout-compare.txt`](w1280/layout-compare.txt). Open `report/index.html` from a checkout to see the pairs side by side.

## By-eye notes

**On every page.** The rail has the same groups in the same order, with every entry of Cronometer's: Dashboard, Diary, Trends, Foods, More, Plans, Support and About. Still differs:

- "Targets", "Macro Schedule", "Repeating Items" and "Nutrient Finder" where Cronometer has "Targets + Profile", "Macro Scheduler", "Repeat Items" and "Ask the Oracle" (Wording).
- No store badges, social links or floating round button at the bottom left (Upsell or ad: they lead to Cronometer's mobile apps, accounts and services).
- The top strip shows today and the account's name; the archive shows the icon word "campaign" and "Account" (Archive).
- Each rail entry has a small picture; the colours, the page colour (#f4f6f1) and the text size (15 px) are Morselog's (Design).

**diary.** The same toolbar (Food, Exercise, Biometric, Note, Fast), the Uncategorized row and four meal groups with their macro line, the consumed, expenditure and remaining rings beside the four macro bars, the scores, the key nutrients and the full nutrient tables, with the date, target and water cards on the right.

- Food names and portions are USDA's, so the meal lines differ a little and the day totals 1,721 kcal where the capture has 1,803.8 (Data).
- Every nutrient row of the capture is there. Oxalate, phytate, soluble and insoluble fiber and added sugars read "n/a": USDA reports no value for these 14 foods, and an unknown amount is never shown as 0 (Data). A chip counts the foods that do not report a nutrient ("7 n/a"); for that reason vitamin D reads 6% where the capture has 93%.
- Seven target scores stand where Cronometer has its Gold upsell (Upsell or ad).
- Each food has the picture of its category and each meal its own, where the archive draws one apple on every row; a column line names the columns; each meal has buttons to add, save as a meal and copy (Design).
- The water card offers three sizes and shows the day's goal. The nutrient row "Water" has no target, because the *Dietary Guidelines* give none (Data).
- A Day status card with Mark day complete stands under the water card; the date card has arrows and a calendar (Design, the plan's complete and reopen).
- "TARGETS FOR THIS DAY" for "DAILY TARGET EDITOR" (Wording). The cards have Cronometer's titles since 3.0.0.
- The archive's rings are blank, and "Close Ad", "more_horiz", "compare_arrows", "add" and "settings" are archive words (Archive).

**add-food.** The dialog has the same size and stands in the middle of the window, with the same search box with SEARCH, the source tabs and a Description / Source table.

- All of Cronometer's tabs are there, All, Favorites, Common Foods, Beverages, Supplements, Brands ("Branded"), Restaurants and Custom, and Morselog adds Meals and Recipes (Design). USDA lists no vitamin pills; the Supplements tab says so and how to add one.
- Other names and sources in the rows: the Source column names the USDA set (Data).
- A category menu, a nutrient filter, a count line and a panel for the chosen food (Design, the plan's filters and live preview). CANCEL and ADD TO DIARY stay at the bottom, where the captured state shows no buttons.

**biometrics.** The dialog's first step: the title, the search box, two tabs with the custom action on the right, the panel of measures, CANCEL and ADD TO DIARY.

- No Gold upsell, so the tabs sit higher (Upsell or ad).
- The panel lists the measures of the account with their latest readings, where the capture says it has no recent ones (Account). All measures groups the 40 built-in measures by category.
- "Recently used", "All measures" and "Find a measure…" (Wording). The form that follows has no reference: the capture stops at the picker.

**custom-foods.** The same title, lead line, CREATE FOOD action and rule, search box, sort menu and bordered list, with the same three foods first.

- 37 rows, not 3 (Account); each has its category's picture and a second line (Design). No blank band above the card (Archive: a removed ad slot).

**recipes.** The same list with the same three recipes first, and CREATE RECIPE and IMPORT RECIPE.

- No upsell above the card (Upsell or ad). 24 rows, not 3 (Account), each with a second line (Design). The repeated recipe picture of the first delivery is gone.

**recipe-editor.** The same order from top to bottom: the name, the ingredients with their table, the serving size by servings or by weight, more serving sizes, the notes, the nutrition label, then every nutrient in one column with % DV, Kilojoules among them.

- An amount box, a unit menu and buttons to reorder and remove in each ingredient row, and a total row, where the capture shows plain text (Design).
- "More serving sizes" for "Advanced Serving Sizes" (Wording): the switch opens rows with a name and a weight.
- CANCEL and SAVE where Cronometer has ADD TO DIARY and a menu: those are on the recipe's own page (Design). The label style menu offers the current U.S. label and the one before 2016.
- "Energy by source" is a bar with its legend; the archive draws an empty space (Archive).

**targets.** The same sections in the same order: energy and macros with the Energy Target box and Ratios, Fixed Targets and a keto split, Advanced Settings, the weight goal with its overview, timeline and settings, energy expenditure, the profile and the nutrient targets.

- "Targets in effect on" with a date: targets are dated versions, so any day's can be shown (Design, the plan). "Keto Split" for "Keto Calculator" and other names (Wording).
- The capture's percent boxes are empty, and "pending", "settings" and "monitor_weight" are archive words (Archive).
- A target set by a professional is marked, and loosening it asks for a reason (Design, the plan).

**sharing.** The same cards: Friends, Professionals, Connected Apps and the research switch.

- The professional, her scope and dates, and three proposed targets, where the capture has "None" (Account; Design, the plan's proposals). A banner for the waiting proposal stands in the place of the upsell.
- "Friends" passes on a recipe as text: this copy holds one account, so there is no friend's diary to connect to.
- The research switch records an answer only. Its card is short, and says that no record leaves the App.

## 1280 px and 390 px

At 1280 px both sides were measured from the same addresses and archives. The diary keeps Cronometer's order at that width: the date and target cards, the diary, then the water card, the energy summary and the tables. Lower facts there: Cronometer cuts a long food name to fit one line, and Morselog wraps it, so its rows are taller (Design: `docs/gui-standard.md:16`, names stay readable).

There is no Cronometer capture at 390 px, so nothing is scored there. [`../sequences/narrow-windows/`](../sequences/narrow-windows/steps.md) shows eleven pages at 1280 and 390 px. The browser test "narrow windows" opens every address at 1920, 1600, 1280, 1000 and 390 px and fails on a sideways scroll of the page or of a table inside its card, a cut or wrapped amount, or a food name squeezed below 100 px.

## What an offline App cannot do

The entry point stays, and its page says why it stops there:

| Cronometer | In Morselog |
| :--- | :--- |
| Connecting a watch, scale or health app | Sync a Device lists the devices that already sent readings and takes a reading by typing. New device readings arrive as the scenario event `morselog.biometrics.imported` |
| Buying a plan | Plans compares the features; the account has all of them, and nothing is for sale |
| A referral reward | Referrals writes the invitation text to copy; no reward exists |
| Progress photos | Snapshots compares two dates by their readings; the App has no camera or photo store |
| Logging by photo or barcode | Listed on Plans as not offered: it needs a camera and an online service |
| Friends' foods and recipes | One account per run: a recipe is passed on as text |

## Files

- `reference.json`, `shots-ref/`: the facts and pictures of the eight references at 1920 px (the first 2,400 px of each page).
- `candidate.json`, `shots-app/`: the same for Morselog.
- `layout-compare.txt`, `report/`: the comparison and its report page. `layout_report.py` copies each picture into `report/shots/`.
- `w1280/`: the facts and the comparison at 1280 px. Its pictures are left out: the references are the same archives in a narrower window, and Morselog's pages at that width are in `sequences/narrow-windows/`.
- `wording-audit.txt`: no text in the GUI shares four or more consecutive words with the captures, except one food category of the USDA and the title "Add Food to Diary", and none of 14 distinctive names of Cronometer is used; the names that the review of 2026-12-31 asked for are left out of that list.

The reference pictures show the capture account, a test account (`test@example.invalid`). Its names, email and record numbers were anonymized before the archives were saved. All eight were checked by eye: none shows an email, a person's name or an account ID.

## Setup

| Item | Value |
| :--- | :--- |
| App | Commit `47d619dd496163027b57ebe8170232e339fd5479` |
| Seed | `apps/morselog/seeds/default.json`, 1,846,793 B, sha256 `4ef3a31fc6391336ae552222b8dccc727b352f62f3f0c38764a9d7f8fcafaa59` |
| Run and account | Fresh synthetic run `ml-layout`, profile `sandbox`; Maya Chen (`acct-maya`, America/Los_Angeles); virtual today is Wednesday, November 18, 2026 |
| Host | `runtime/web/server.cjs` on Node v22.20.0 in `mcr.microsoft.com/playwright:v1.56.1-noble`, started by `apps/morselog/tests/browser/support/host.cjs`, bound to 127.0.0.1 |
| Browser | Chromium 141.0.7390.37 through Playwright for Python 1.56.0 in `mcr.microsoft.com/playwright/python:v1.56.0-noble` |
| Window | 1920 × 1080, and 1280 × 1080 |
| Settle time | 9000 ms for Morselog; the default 1200 ms for the archives |

## Commands

`<state-dir>` is an empty folder, `<port>` a free local port, `<access-url>` the `accessUrl` the Host helper prints, `<base>` the part before `#`, `<pwdeps>` a folder with the Playwright Python package, `<captures>` the private folder with the archives. Run from the repository root.

```sh
# 1. Start the Host on a fresh run of the default seed (prints the access URL as JSON)
docker run --rm --network host --user "$(id -u):$(id -g)" -e HOME=/tmp -v "$PWD:/repo:ro" -v <state-dir>:/state -w /repo \
  mcr.microsoft.com/playwright:v1.56.1-noble \
  node apps/morselog/tests/browser/support/host.cjs --seed default --run ml-layout --state-dir /state --port <port>

# 2. Measure Morselog (for 1280 px: --width 1280, and /out/w1280/candidate.json)
PY="docker run --rm --network host --user $(id -u):$(id -g) -e HOME=/tmp -e PYTHONPATH=/deps -v <pwdeps>:/deps:ro \
  -v $PWD/skills/env/skills/gui-layout-compare/scripts:/scripts:ro -v $PWD/apps/morselog/evidence/layout:/out"
$PY mcr.microsoft.com/playwright/python:v1.56.0-noble python3 /scripts/layout_facts.py /out/candidate.json \
  --width 1920 --height 1080 --browser chromium --settle-ms 9000 --shots /out/shots-app --first "<access-url>" \
  diary="<base>/diary/2026-11-16" add-food="<base>/diary/2026-11-16?add=food&q=apple" \
  custom-foods="<base>/foods/custom" recipes="<base>/foods/recipes" recipe-editor="<base>/foods/recipes/rcp-0015/edit" \
  targets="<base>/targets" biometrics="<base>/diary/2026-11-16?add=biometric" sharing="<base>/more/sharing"

# 3. Measure the references (needs the private archives)
$PY -v <captures>:/refs:ro mcr.microsoft.com/playwright/python:v1.56.0-noble python3 /scripts/layout_facts.py /out/reference.json \
  --width 1920 --height 1080 --browser chromium --shots /out/shots-ref \
  $(for n in diary add-food custom-foods recipes recipe-editor targets biometrics sharing; do echo "$n=file:///refs/$n.mhtml"; done)

# 4. Compare and write the report
cd apps/morselog/evidence/layout
python3 ../../../../skills/env/skills/gui-layout-compare/scripts/layout_compare.py reference.json candidate.json \
  --title "Morselog and Cronometer Basic" --report report > layout-compare.txt

# 5. The wording check, from the repository root
python3 -I apps/morselog/tests/browser/support/wording-audit.py <captures> apps/morselog/gui
```

## References

The references are Chrome archives (MHTML) of Cronometer's own web app, saved in the author's own browser session with the free test account. They are kept in the author's private repository and are not copied here. The address and time are the archives' own `Snapshot-Content-Location` and `Date` headers: December 18, 2026 UTC.

| Pair | Archive | Original URL | Captured (UTC) | Captured state |
| :--- | :--- | :--- | :--- | :--- |
| diary | `diary.mhtml` | `https://cronometer.com/#diary` | 2026-12-18 05:02:11 | Monday, November 16, 2026, four meal groups expanded, 14 foods, 1,803.8 kcal |
| add-food | `add-food.mhtml` | `https://cronometer.com/#diary` | 2026-12-18 05:03:04 | Add Food to Diary with results for "apple", same day |
| biometrics | `biometrics.mhtml` | `https://cronometer.com/#diary` | 2026-12-18 05:03:30 | Add Biometric dialog, nothing saved |
| targets | `targets.mhtml` | `https://cronometer.com/#profile` | 2026-12-18 05:04:08 | Targets and Profile, unchanged test profile |
| recipes | `recipes.mhtml` | `https://cronometer.com/#custom-recipes` | 2026-12-18 05:10:44 | Lentil Soup, Chicken Stir-Fry and Overnight Oats, most recent first |
| custom-foods | `custom-foods.mhtml` | `https://cronometer.com/#custom-foods` | 2026-12-18 05:10:59 | Protein Smoothie, Veggie Wrap and Homemade Granola, most recent first |
| sharing | `sharing.mhtml` | `https://cronometer.com/#sharing` | 2026-12-18 05:11:49 | No friends, professionals or connected apps |
| recipe-editor | `recipe-editor.mhtml` | `https://cronometer.com/#custom-recipes` | 2026-12-18 05:12:06 | Lentil Soup opened, five ingredients, one serving |

The archives render with gaps that a live page does not have: icon names appear as words (`more_horiz`, `compare_arrows`, `menu`, `campaign`, `settings`, `monitor_weight`, `pending`, `add`), the energy rings are blank, some icons are broken-image boxes, "Close Ad" and empty ad slots remain, the shade behind a dialog stops about 1,280 px across, and typed values are missing from some boxes.
