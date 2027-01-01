# Layout: Morselog beside Cronometer

Eight pages of Morselog 3.0.0 beside the eight Cronometer pages saved on 2026-12-18, at 1920 × 1080, 1280 × 1080 and 390 × 844. Commit `e903948570ef0b743031ee4aa800a9379201ca31`, a clean clone, `seeds/default.json`, Chromium 141.0.7390.37 (Playwright 1.56). Each page is opened by its address alone; nothing was typed, filtered or arranged. Add Food carries the search `q=apple`, because the saved page has it.

**Result of the `gui-layout-compare` skill** (pass mark 0.50): average 0.77 at 1920 px and 0.73 at 1280 px, so both pass. **At 390 px the average is 0.38, below the mark, and the number says little:** there is no saved phone page. The archives were saved in a wide window and keep its open menu, 300 of the 390 px, when they are drawn on a phone's width. The pictures show it; what a phone page of Cronometer looks like is for the author's look at the site.

**By eye** each pair at 1920 and 1280 px reads as the same page. An agent compared the 48 pictures, two for each page and width; the person who knows both sites has still to do it (section 5 of the [index](../README.md#5-used-by-a-person)). What still differs is listed page by page below.

The side-by-side page is [`report/index.html`](report/index.html). Cronometer's pictures are in `shots-ref/<width>/`, ours in `shots-app/<width>/`. Each shows the first 2,400 px of its page. What is further down was not compared by picture; the heights of the pages are below.

## Scores

| Pair | Morselog page | 1920 | 1280 | 390, see above |
| :--- | :--- | ---: | ---: | ---: |
| diary | Diary for Monday, November 16, 2026 | 1.00 | 0.90 | 0.31 |
| add-food | Add Food with results for "apple", same day | 0.76 | 0.89 | 0.37 |
| biometrics | Add Biometric, its first step, same day | 0.80 | 0.79 | 0.36 |
| custom-foods | Custom Foods | 0.69 | 0.68 | 0.50 |
| recipes | Custom Recipes | 0.96 | 0.93 | 0.55 |
| recipe-editor | Edit recipe, Lentil Soup | 0.52 | 0.50 | 0.36 |
| targets | Targets + Profile | 0.59 | 0.57 | 0.31 |
| sharing | Sharing | 0.86 | 0.55 | 0.29 |

Facts below 90% at 1920 and 1280 px, ours first, then Cronometer's:

| Pair | Width | Facts below 90% |
| :--- | ---: | :--- |
| diary | 1920 | none |
| diary | 1280 | list row height 136 / 34; cells per row 6 / 7 |
| add-food | 1920 | content starts at 67 / -185; content width 1239 / 1406; list row width 1076 / 572; cells per row 2 / 4 |
| add-food | 1280 | content starts at -158 / -185; list row height 136 / 34; cells per row 6 / 7 |
| biometrics | 1920 | list row width 881 / 572; list row height 73 / 37; cells per row 1 / 4 |
| biometrics | 1280 | content starts at -30 / 52; list row height 136 / 34; cells per row 6 / 7 |
| custom-foods | 1920 | content starts at 97 / none; content width 272 / none |
| custom-foods | 1280 | content starts at 97 / none; content width 272 / none |
| recipes | 1920 | content starts at 52 / 26; content width 1315 / 1503 |
| recipes | 1280 | content starts at 52 / 16; content width 692 / 883 |
| recipe-editor | 1920 | cards across none / 3; card width none / 159; card height none / 100; list row height 116 / 37; cells per row 2 / 7 |
| recipe-editor | 1280 | cards across none / 3; card width none / 159; card height none / 100; list row height 116 / 37; cells per row 2 / 7 |
| targets | 1920 | list row width 900 / none; list row height 94 / none; cells per row 3 / none |
| targets | 1280 | list row width 880 / none; list row height 94 / none; cells per row 3 / none |
| sharing | 1920 | content starts at 50 / 26; list row height 282 / 219; cells per row 4 / 2 |
| sharing | 1280 | content starts at 50 / 16; cards across 1 / none; card width 381 / none; card height 122 / none; list row height 302 / 219; cells per row 4 / 2 |

Where these come from:

- **The dialogs, at 1920 px.** Both sites center their dialogs. The archives were saved in a window about 1,280 px wide and keep the dialog where it stood then, left of the middle. At 1280 px both stand in the same place.
- **Lists.** The tool finds a page's text column, rows and cards from what repeats. Custom Foods has 37 rows where the saved page has 3; Targets has a table and dated rows where the saved page shows none; Sharing lists a share and three proposals where the saved page says "None".
- **The recipe editor.** Each of our ingredient rows has an amount box and a unit menu and is higher. The tool takes our form rows for the list, and the saved page's ingredient rows for its own.
- **The diary at 1280 px.** The tool finds rows of 136 px in ours and of 34 px in the saved page. In the pictures a row with a food is about as high in both, so it counts something else as our rows.

Height of the whole page in px, ours first:

| Width | diary | custom-foods | recipes | recipe-editor | targets | sharing |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1920 | 3,753 / 3,207 | 1,080 / 1,080 | 1,080 / 1,080 | 6,317 / 6,354 | 6,790 / 4,293 | 2,079 / 1,489 |
| 1280 | 4,152 / 3,702 | 1,080 / 1,080 | 1,080 / 1,080 | 6,423 / 6,418 | 6,810 / 4,437 | 2,142 / 1,489 |

Ours are longer where this diary holds more: seven scores by area on the diary, the nutrient table and the earlier targets on Targets, the share and the proposals on Sharing.

## What still differs by eye

**Data** means that the foods come from USDA and not from NCCDB, Cronometer's main source. **Account** means that this diary holds 23 months, where the saved account was nearly empty. **Archive** is a gap of the saved file that the live page does not have.

### On every page
- Each main entry of the menu has a small picture. Cronometer's has none.
- The strip at the top shows the App's date and the person's name. The saved page shows "Account" there, and the word "campaign" in place of its picture (Archive).
- The typefaces are Manrope and Work Sans. The archive shows its fallback, so Cronometer's own typeface is not in the pictures.
- The name, the round mark and the food pictures are ours. The store badges and the four social links stand where Cronometer's do and open a note that there is none here.
- A question mark beside most titles opens the matching topic of Support.

### Diary
- Every food has the picture of its category; the archive draws the same apple on every row (Archive).
- A line of column names stands above the foods. Each meal has buttons to add, to save as a meal and to copy, and can be folded.
- Food names and portions are USDA's, so the day comes to 1,721 kcal and not 1,804 (Data).
- Seven scores by area stand under the score for all targets. Cronometer shows them with Gold only. The Gold card is there as well.
- "n/a" for alcohol, oxalate, phytate, added sugars and both kinds of fiber, and "≥" before caffeine and vitamin D: USDA has no value for some or all of these foods, and a gap is never counted as zero (Data). Vitamin D therefore reads 6% where Cronometer has 93%.
- Water in the nutrient table has no target: the *Dietary Guidelines* give none. The water card has three quick amounts and the goal of the day.
- The date card has arrows, and the check mark that completes the day. "TARGETS FOR THIS DAY" for "DAILY TARGET EDITOR".
- The rings of the Energy Summary are blank in the archive, and "Close Ad", "more_horiz", "compare_arrows", "add" and "settings" are names of pictures that it could not draw (Archive).
- Too much of a nutrient is red in both. In the saved day that is niacin, in ours sugars: this person set a limit of 40 g.
- At 1280 px our water card takes half the width, Cronometer's the whole.

### Add Food
- Two more tabs, Meals and Recipes, and a line with a category, a nutrient filter and the language. So the table starts lower and shows 12 foods, not 20.
- The Source column names the USDA set. Other foods come first for "apple", because USDA has other ones (Data).
- Below the table there is room for the chosen food and its nutrients. CANCEL and ADD TO DIARY are there from the start; the saved dialog shows them only later.

### Add Biometric
- No Gold card, because own measures are not held back here; the tabs therefore sit higher.
- The measures used last, with their latest readings, where the saved page says that it has none (Account).

### Custom Foods
- 37 rows, not 3 (Account); each has a picture and a second line with the serving, the energy and the category. The same three foods come first.
- The empty band above the card is missing: on the saved page it is an advertisement's place.
- A line under the list counts the foods and leads to the archived ones.

### Custom Recipes
- 24 rows, not 3 (Account), each with a second line. The same three recipes come first.
- The Gold card says what Gold does here and what the page can do without it. No empty band above it.

### Recipe editor
- The ingredients can be changed in their rows: amount, unit, order. A last row gives the total.
- Three more fields: the cooked weight, tags, and barcode and languages. The last says that it is not available here.
- CANCEL and SAVE CHANGES, where Cronometer has ADD TO DIARY and a menu. Both of those are on the recipe's own page here.
- The recipe is another one of the same name: eight servings of 328 g, where the saved one is a single serving of 580 g.
- The label compares one serving, and says how many nutrients are not reported.
- Below the label both pages go on with every nutrient in one column and its % DV. Ours has a switch for one serving or the whole recipe, and a bar for the energy by source, where the archive leaves an empty space (Archive).

### Targets + Profile
- A date at the top right: targets are dated versions, and any day's can be shown.
- A menu with common macro splits above the three shares.
- The weight goal shows a real goal with its course, where the saved account has "Maintain" and a flat line (Account).
- The percent boxes of the saved page are empty, and "pending", "settings", "monitor_weight" and "wb_incandescent" are names of pictures (Archive).
- The sections have our own titles in the same order: "Energy and Macros", "Your Weight Goal", "Energy You Use".

### Sharing
- A dietitian with what she may read and until when, and three proposed targets with their answers, where the saved page says "None" (Account). Proposed Targets is a card of our own.
- A blue line leads to the proposal that waits.
- Friends cannot be connected, because there is one diary here; a recipe is passed on as text.
- Cronometer asks for photos of food for research. This App takes no photos, so its card asks about records, only keeps the answer, and is shorter.
- Connected Apps comes last and lists Mail and the assistant.

## What the App cannot do offline

The entry stays, and its page says why it stops there: [functions.md](../functions.md), status "Entry point".

## Wording

[`wording-audit.txt`](wording-audit.txt) has two checks against the visible text of the eight archives:

- **The strings of `gui/`** (`tests/browser/support/wording-audit.py`): 0 shared runs of four or more words and 0 of 14 names of Cronometer's that we do not use. The names the review of 2026-12-31 asked for are left out of that list.
- **The pages as shown** ([`rendered-wording.py`](rendered-wording.py)): every page and dialog of three people and the pages of 19 more, 33,172 different lines, read by [`read-pages.cjs`](read-pages.cjs). 95 runs of four words are the same. They are numbers with units, lists of months or periods, food names, one food category of the USDA, and "Add Food to Diary", which the review asked for. None is a sentence.

## The reference pictures

**These are Cronometer's pages, shown only to compare the layout.** Their design and text belong to Cronometer. They are not ours to license, and we will remove them on request. The archives stay in the author's private repository.

They show a free account made for this. Its e-mail address, names and record numbers were replaced before the archives were saved. An agent looked at all 24 pictures again for this version: none shows an e-mail address, a person's name or an account number; the recipe's number reads `#00000000`.

| Pair | Archive | Address | Saved (UTC) | State |
| :--- | :--- | :--- | :--- | :--- |
| diary | `diary.mhtml` | `https://cronometer.com/#diary` | 2026-12-18 05:02:11 | Monday, November 16, 2026, four meals open, 14 foods, 1,803.8 kcal |
| add-food | `add-food.mhtml` | `https://cronometer.com/#diary` | 2026-12-18 05:03:04 | Add Food to Diary with results for "apple", same day |
| biometrics | `biometrics.mhtml` | `https://cronometer.com/#diary` | 2026-12-18 05:03:30 | Add Biometric, nothing saved |
| targets | `targets.mhtml` | `https://cronometer.com/#profile` | 2026-12-18 05:04:08 | Targets and Profile, unchanged |
| recipes | `recipes.mhtml` | `https://cronometer.com/#custom-recipes` | 2026-12-18 05:10:44 | Lentil Soup, Chicken Stir-Fry and Overnight Oats |
| custom-foods | `custom-foods.mhtml` | `https://cronometer.com/#custom-foods` | 2026-12-18 05:10:59 | Protein Smoothie, Veggie Wrap and Homemade Granola |
| sharing | `sharing.mhtml` | `https://cronometer.com/#sharing` | 2026-12-18 05:11:49 | No friends, professionals or connected apps |
| recipe-editor | `recipe-editor.mhtml` | `https://cronometer.com/#custom-recipes` | 2026-12-18 05:12:06 | Lentil Soup opened, five ingredients, one serving |

They were saved from the author's own browser session. Addresses and times are the archives' own headers. They were drawn again for this version, without a network.

## Files

- `reference-<width>.json`, `candidate-<width>.json`: the measured facts; `layout-compare-<width>.txt`: the comparison of each width.
- `report/index.html`: the 1920 px pairs side by side with their facts. Open it from a checkout.
- `shots-ref/<width>/`, `shots-app/<width>/`: the pictures, saved as WebP by [`../shrink-pictures.sh`](../shrink-pictures.sh).

## Repeat it

From the repository root, with Docker. `<deps>` has playwright 1.56.1 in `node_modules`, `<pwdeps>` the Playwright package for Python 1.56.

```sh
apps/morselog/evidence/layout/measure.sh . apps/morselog/evidence/layout <deps> <pwdeps> <captures>      # without <captures>: our side only
apps/morselog/evidence/shrink-pictures.sh apps/morselog/evidence/layout 60

python3 -I apps/morselog/tests/browser/support/wording-audit.py <captures> apps/morselog/gui
apps/morselog/evidence/layout/read-pages.sh . <deps> <out> los-angeles-maya-chen                         # one person, all pages and dialogs
python3 -I apps/morselog/evidence/layout/rendered-wording.py <captures> apps/morselog <out>/*.txt
```
