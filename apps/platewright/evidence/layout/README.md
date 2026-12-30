# Layout comparison: Platewright and Mealie

Platewright's web page mirrors one product, [Mealie](https://demo.mealie.io), and every pair below compares a Platewright page with the Mealie page for the same workflow state. Measured with the repository skill `gui-layout-compare` (`skills/env/skills/gui-layout-compare`, facts version 9, run unchanged), on 2026-12-30 at page commit `4b1fc6f` (the final page commit: later commits change only evidence, scripts and documents).

| Run | Pairs | Average | Result |
| --- | --- | --- | --- |
| Desktop, 1280 × 900 ([layout-compare.txt](layout-compare.txt), [report/index.html](report/index.html)) | 30 of 35 scored | **0.75** | pass (mark 0.50); incomplete: 5 pairs unscored, below |
| Phone, 390 × 844 ([phone/layout-compare.txt](phone/layout-compare.txt), [phone/report/index.html](phone/report/index.html)) | 5 of 5 scored | **0.78** | pass (mark 0.50), complete |

Before (2026-12-29, page commit `a0426b8`, the page before the reviewer's revision of 12-30): desktop 0.74 over 14 pairs, phone 0.72 over 3. Over the same 14 desktop pairs the new run averages 0.755; over the same 3 phone pairs 0.76. The 21 pairs added (p20–p42) are the pages and states of the functions built on review (DESIGN-F2 §6). The report pages load nothing from elsewhere; open them from a checkout.

**Reference states re-chosen (the demo drifted).** Visitors edit the demo. The recipe of 12-29 (`din-tai-fung-green-beans-video`) now answers "No Entry Found", and the list `3b14af0c…` is gone. Re-chosen as before: the first English recipe with a picture on the demo's home, `easy-fajita-seasoning-recipe` (`MEALIE_RECIPE`); the list with the most items, "Grocery" `7a219328-8c05-4139-a917-3ac17498234b` (28 items, 6 checked, so it also has the checked section p14 needs; `MEALIE_LIST`); for the new pair of a recipe without a picture, the first recipe without a picture on the home, `rouladen` (`MEALIE_NOPIC`). The script now refuses a page that says "No Entry Found" instead of measuring an empty page. On the Platewright side the recipe pairs p07–p09, p18 and p23–p27 use Baked Fish (a recipe with its own photograph, as the Mealie recipe has one), and p42 sets the curried squash stew, which shows the drawing, beside Mealie's recipe without a picture.

**Unscored (5), retried once at the end, still unscored:** p28 Recipe Finder, p29 Cookbooks, p30 a cookbook, p33 Tools and p42 a recipe without a picture. Each Mealie page is one screen (900 px) with nothing the tool recognises as a content column, card grid or list (the demo's Finder has nothing chosen, its cookbooks and tools pages hold a few chips or rows, and a recipe without a picture or description has no column the tool finds), so the tool cannot score them; their pictures are in the report and in the side-by-side images, pairs 30, 31, 32, 35 and 42 of [../reference-pairs.md](../reference-pairs.md).

## Differences kept, with the rows that show them

- **p20 favourites 0.30.** The demo account has no favourites, so Mealie's page is empty; Nora's favourites form the home's card grid (3 × 301).
- **p38 labels 0.37.** The reference household has no labels yet (they are made on the page; the frames of sequence r9 make one), so Platewright's labels table is empty where the demo's has rows (968 × 52, 3 cells).
- **p12b lists 0.41 and p11 household 0.48.** As before: the household has one plan list and four members, the demo several lists and one member.
- **p18 phone recipe 0.45 (0.89 before).** The recipe's photograph now fills the full width directly under the app bar, as Mealie's does; the tool reads that band as part of the top bar (268 against 48 px) and finds the comment cards as a card column Mealie's page has not. Content start (26 vs 32 px), width (325 vs 326) and picture share (10% vs 9%) agree.
- **p03 plan form 0.53 (0.63 before).** The tool finds the measured state nearer Mealie's editor image card: Platewright's plan dialog carries the attendees and guests with their needs (rows 326 px, 5 cells against 48 px, 1 cell), now also the Recipe | Note tabs; kept, the plan's form carries them.
- **p07 recipe 0.68 (0.91 before) and p23/p24 0.68.** Baked Fish has 11 ingredient lines with their published notes, which the tool finds as list rows (612 × 97) that Mealie's short seasoning recipe (2 steps) does not form; the columns, widest column (636 vs 637), content width and picture share agree.
- **p36 Days 0.66, p25 cook mode 0.62.** The demo's Days page shows two weeks of empty days; Platewright's seven days carry the household's meals (card height 584 vs 354). Cook mode: Mealie's page is one screen, Platewright's lists 11 ingredients beside the steps.
- Colours and type sizes are listed by the tool and not scored: Platewright keeps its own green app bar.

## What was measured

| Item | Value |
| --- | --- |
| App | `platewright` 1.0.0 at page commit `4b1fc6f` |
| Host | the shared Web Host `runtime/web/server.cjs` on Node 22.23.1, `--registry apps/platewright/web.registry.json --run layout --profile sandbox`, a fresh state directory (the reference household, loaded time Sun 8 Nov 2026 08:00 America/New_York; account `platewright-nora`, synthetic) |
| Browser | Chromium headless shell (Python Playwright 1.59.0, Python 3.12) |
| Viewport | 1280 × 900 and 390 × 844, device scale 1, the same on both sides |
| Reference capture | the live Mealie demo (version "nightly") on 2026-12-30 between 10:28:49 and 10:34:38 PST; the retry of the five unscored pairs 10:42:26–10:42:54 PST |
| Candidate capture | 2026-12-30 11:39:14–11:44:09 PST |

## Commands

From the repository root, with Python 3.9+ and `pip install playwright`:

```sh
node runtime/web/server.cjs --app platewright --registry apps/platewright/web.registry.json --run layout --profile sandbox --state-dir /tmp/pw-layout
#   prints the access URL A
export MEALIE_RECIPE=easy-fajita-seasoning-recipe MEALIE_LIST=7a219328-8c05-4139-a917-3ac17498234b MEALIE_NOPIC=rouladen
D=apps/platewright/scripts/layout-states.py
python3 -I $D ref        reference.json        shots-ref --width 1280 --height 900
python3 -I $D ref-phone  phone/reference.json  phone/shots-ref --width 390 --height 844
python3 -I $D cand       candidate.json        shots-app --width 1280 --height 900 --access "$A"
python3 -I $D cand-phone phone/candidate.json  phone/shots-app --width 390 --height 844 --access "$A"
S=skills/env/skills/gui-layout-compare/scripts
python3 -I $S/layout_compare.py reference.json candidate.json --title "Platewright and Mealie (desktop 1280x900)" > layout-compare.txt
(cd phone && python3 -I ../$S/layout_compare.py reference.json candidate.json --title "Platewright and Mealie (phone 390x844)" > layout-compare.txt)
```

On the demo the script opens pages, menus and dialogs and closes them with Escape: nothing is created, saved, changed or deleted, no form is submitted. Mealie's icon buttons carry no names, so the script finds them by their Material Design Icons path. Mealie keeps the home's filter in the browser's storage, so the favourites pair is measured last. No face of a real person appears in the Mealie pictures (the demo account's avatar and Mealie's drawings only); nothing needed blurring.

## Pages

| Pair | Mealie page as measured (time PST, height) | Platewright page (height) | Before (12-29) | After (12-30) |
| --- | --- | --- | --- | --- |
| p01-planner | https://demo.mealie.io/household/mealplan/planner/view?start=2026-12-27&end=2027-01-02 (10:28:49, 2,247 px) | `#/mealplan?week=2026-11-09` (2,675 px) | 0.81 | 0.79 |
| p02-this-week | https://demo.mealie.io/household/mealplan/planner/view?start=2026-12-27&end=2027-01-02 (10:28:55, 2,247 px) | `#/mealplan` (2,232 px) | 0.69 | 0.91 |
| p03-plan-form | https://demo.mealie.io/household/mealplan/planner/edit?start=2026-12-27&end=2027-01-02 (10:29:03, 1,867 px) | `#/mealplan?week=2026-11-09` (2,675 px) | 0.63 | 0.53 |
| p06-recipe-box | https://demo.mealie.io/g/home (10:29:10, 4,888 px) | `#/recipes` (4,212 px) | 0.99 | 1.00 |
| p07-recipe | https://demo.mealie.io/g/home/r/easy-fajita-seasoning-recipe (10:29:16, 1,842 px) | `#/recipes/rec-baked-fish` (2,867 px) | 0.91 | 0.68 |
| p08-edit-form | https://demo.mealie.io/g/home/r/easy-fajita-seasoning-recipe?edit=true (10:29:23, 3,538 px) | `#/recipes/rec-baked-fish?edit=true` (3,597 px) | 0.70 | 0.94 |
| p09-archive-confirm | https://demo.mealie.io/g/home/r/easy-fajita-seasoning-recipe?edit=true (10:29:36, 3,538 px) | `#/recipes/rec-baked-fish` (2,867 px) | 0.67 | 0.67 |
| p11-household | https://demo.mealie.io/household/members (10:29:41, 900 px) | `#/household` (900 px) | 0.48 | 0.48 |
| p12-shopping | https://demo.mealie.io/shopping-lists/7a219328-8c05-4139-a917-3ac17498234b (10:29:48, 1,606 px) | `#/shopping-lists/current` (3,401 px) | 0.76 | 0.80 |
| p12b-lists | https://demo.mealie.io/shopping-lists (10:29:54, 900 px) | `#/shopping-lists` (900 px) | 0.34 | 0.41 |
| p13-add-item | https://demo.mealie.io/shopping-lists/7a219328-8c05-4139-a917-3ac17498234b (10:30:01, 1,606 px) | `#/shopping-lists/current` (3,401 px) | 0.76 | 0.83 |
| p14-update-confirm | https://demo.mealie.io/shopping-lists/7a219328-8c05-4139-a917-3ac17498234b (10:30:10, 2,014 px) | `#/shopping-lists/current` (3,401 px) | 0.77 | 0.78 |
| p15-pantry | https://demo.mealie.io/group/data/foods (10:30:16, 2,218 px) | `#/pantry` (3,034 px) | 0.93 | 0.86 |
| p16-activity | https://demo.mealie.io/g/home/recipes/timeline (10:30:22, 10,089 px) | `#/timeline` (4,903 px) | 0.89 | 0.89 |
| p21-sort-menu | https://demo.mealie.io/g/home (10:30:31, 4,888 px) | `#/recipes` (4,212 px) | new | 1.00 |
| p22-card-menu | https://demo.mealie.io/g/home (10:30:39, 4,888 px) | `#/recipes` (4,212 px) | new | 0.99 |
| p23-recipe-menu | https://demo.mealie.io/g/home/r/easy-fajita-seasoning-recipe (10:30:48, 1,842 px) | `#/recipes/rec-baked-fish` (2,867 px) | new | 0.68 |
| p24-recipe-timeline | https://demo.mealie.io/g/home/r/easy-fajita-seasoning-recipe (10:30:56, 1,842 px) | `#/recipes/rec-baked-fish` (2,867 px) | new | 0.68 |
| p25-cook-mode | https://demo.mealie.io/g/home/r/easy-fajita-seasoning-recipe?cook=true (10:31:03, 900 px) | `#/recipes/rec-baked-fish?cook=true` (1,326 px) | new | 0.62 |
| p26-editor-json | https://demo.mealie.io/g/home/r/easy-fajita-seasoning-recipe?edit=true (10:31:12, 2,316 px) | `#/recipes/rec-baked-fish?edit=true` (1,297 px) | new | 0.76 |
| p27-editor-image | https://demo.mealie.io/g/home/r/easy-fajita-seasoning-recipe?edit=true (10:31:21, 3,538 px) | `#/recipes/rec-baked-fish?edit=true` (3,597 px) | new | 0.94 |
| p28-finder | https://demo.mealie.io/g/home/recipes/finder (10:42:26, 900 px) | `#/recipes/finder?ing=ing-lime%2Cing-egg` (2,034 px) | new | unscored (retried once) |
| p29-cookbooks | https://demo.mealie.io/g/home/cookbooks (10:42:32, 900 px) | `#/cookbooks` (900 px) | new | unscored (retried once) |
| p30-cookbook | https://demo.mealie.io/g/home/cookbooks/dinners-to-make (10:42:41, 900 px) | `#/cookbooks/cb-0001` (4,031 px) | new | unscored (retried once) |
| p31-categories | https://demo.mealie.io/g/home/recipes/categories (10:31:50, 900 px) | `#/recipes/categories` (1,037 px) | new | 0.70 |
| p32-tags | https://demo.mealie.io/g/home/recipes/tags (10:31:56, 1,616 px) | `#/recipes/tags` (1,633 px) | new | 0.69 |
| p33-tools | https://demo.mealie.io/g/home/recipes/tools (10:42:48, 900 px) | `#/recipes/tools` (1,431 px) | new | unscored (retried once) |
| p34-organizers-open | https://demo.mealie.io/g/home (10:32:09, 4,888 px) | `#/recipes` (4,212 px) | new | 0.93 |
| p35-settings-menu | https://demo.mealie.io/g/home (10:32:15, 4,888 px) | `#/recipes` (4,212 px) | new | 0.93 |
| p36-planner-days | https://demo.mealie.io/household/mealplan/planner/edit?start=2026-12-27&end=2027-01-09 (10:32:22, 3,315 px) | `#/mealplan?view=days&start=2026-11-08` (3,986 px) | new | 0.66 |
| p37-plan-rules | https://demo.mealie.io/household/mealplan/settings (10:32:28, 962 px) | `#/mealplan/rules` (900 px) | new | 0.95 |
| p38-labels | https://demo.mealie.io/group/data/labels (10:32:34, 1,544 px) | `#/labels` (900 px) | new | 0.37 |
| p39-list-menu | https://demo.mealie.io/shopping-lists/7a219328-8c05-4139-a917-3ac17498234b (10:32:42, 1,606 px) | `#/shopping-lists/current` (3,401 px) | new | 0.81 |
| p42-recipe-nopicture | https://demo.mealie.io/g/home/r/rouladen (10:42:54, 900 px) | `#/recipes/rec-curried-squash-stew` (2,737 px) | new | unscored (retried once) |
| p20-favourites | https://demo.mealie.io/g/home?queryFilter=favorited_by.id+IN+[%22b7c7acaf-4059-4f78-8dd3-78137f439817%22] (10:32:58, 900 px) | `#/recipes?favourites=1` (900 px) | new | 0.30 |
| p17-phone-week | https://demo.mealie.io/household/mealplan/planner/view?start=2026-12-27&end=2027-01-02 (10:34:07, 2,591 px) | `#/mealplan` (3,216 px) | 0.85 | 0.87 |
| p18-phone-recipe | https://demo.mealie.io/g/home/r/easy-fajita-seasoning-recipe (10:34:15, 2,487 px) | `#/recipes/rec-baked-fish` (3,929 px) | 0.89 | 0.45 |
| p19-phone-shopping | https://demo.mealie.io/shopping-lists/7a219328-8c05-4139-a917-3ac17498234b (10:34:22, 1,678 px) | `#/shopping-lists/current` (4,052 px) | 0.41 | 0.96 |
| p40-phone-home | https://demo.mealie.io/g/home (10:34:28, 6,835 px) | `#/recipes` (5,693 px) | new | 0.80 |
| p41-phone-drawer | https://demo.mealie.io/g/home (10:34:38, 6,835 px) | `#/recipes` (5,693 px) | new | 0.84 |

The Platewright side is `http://127.0.0.1:<port>/` plus the address given.
