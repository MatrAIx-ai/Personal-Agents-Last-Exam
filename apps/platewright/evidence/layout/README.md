# Layout comparison: Platewright and Mealie

Platewright's web page mirrors one product, [Mealie](https://demo.mealie.io), and every pair below compares a Platewright page with the Mealie page for the same workflow state. Measured with the repository skill `gui-layout-compare` (`skills/env/skills/gui-layout-compare`, facts version 9, run unchanged).

| Run | Pairs | Average | Result |
| --- | --- | --- | --- |
| Desktop, 1280 × 900 ([layout-compare.txt](layout-compare.txt), [report/index.html](report/index.html)) | 14 of 14 scored | **0.74** | pass (mark 0.50), complete |
| Phone, 390 × 844 ([phone/layout-compare.txt](phone/layout-compare.txt), [phone/report/index.html](phone/report/index.html)) | 3 of 3 scored | **0.72** | pass (mark 0.50), complete |

The report pages load nothing from elsewhere; open them from a checkout (GitHub shows HTML as source). This run (2026-12-29, page commit `a0426b8`, after the fixes of the click-through audit) replaces the run of 2026-12-08 (page commit `a69a64e`: desktop 0.75 over 14, phone 0.78 over 3).

**Before → after, and why.** The Platewright side changed in one fact only: the recipe page's picture share (pairs p07, p08, p09, p18), because the measured recipe (green curry) has no larger picture and is now shown at its own 360 px size instead of being stretched (every other candidate fact is identical to the 2026-12-08 run). Scored against the old reference facts, the new candidate gives desktop 0.75 (p07 0.94 → 0.91, p08 0.71 → 0.70) and phone 0.77 (p18 0.95 → 0.92). The rest of the change is the demo: its visitors edit it. The recipe measured on 2026-12-08 (`hokkaido-hahnchen-auflauf`) and the list (`7c1035a2…`) are gone; they were re-chosen as the first English recipe with a picture on the demo's home, `din-tai-fung-green-beans-video`, and the list with the most items, `3b14af0c…` ("1"), with `MEALIE_RECIPE` and `MEALIE_LIST`. The planner now shows the week of 27 Dec with other meals. Scored against the new reference facts, the old candidate gives the same per-pair figures as the new one apart from the picture share. Per pair, 2026-12-08 → 2026-12-29: p01 0.94 → 0.81, p02 0.94 → 0.69, p03 0.61 → 0.63, p06 0.98 → 0.99, p07 0.94 → 0.91, p08 0.71 → 0.70, p09 0.67 → 0.67, p11 0.48 → 0.48, p12 0.84 → 0.76, p12b 0.34 → 0.34, p13 0.84 → 0.76, p14 0.81 → 0.77, p15 0.93 → 0.93, p16 0.50 → 0.89, p17 0.93 → 0.85, p18 0.95 → 0.89, p19 0.46 → 0.41.

**p14 measured later the same day.** Its reference is the list-level confirmation of a list's checked section ("Are you sure you want to uncheck all items?"). At 10:53 no list measured had a checked item; at 12:14:53 PST all six lists on the demo were looked at and one, "mylist" (`7afba61a-4fa7-4306-97a7-571f79280afa`), had a checked item, so p14 was measured against it at 12:15:36 PST with `--only p14-update-confirm` (`MEALIE_LIST` set to that list); the Platewright side is the same candidate picture of 11:01–11:03 (page commit unchanged).

**N/A, in neither list** (Mealie has no page in the same workflow state; the views are gaps, see [../reference-pairs.md](../reference-pairs.md#gaps)): the cook dialog (Mealie has no screen for marking a planned meal cooked: "I Made This" stands over a recipe page, Platewright's dialog over the planner, so the tool found it nearer Mealie's plan dialog than its own reference), the meal's dialog with the check per person (Mealie's planner opens the recipe, it has no meal detail), the substitution preview and variant (Mealie has no such screen), and a member's dated needs (Mealie keeps no needs per member; its household settings page holds household preferences, a different state).

## What was measured

| Item | Value |
| --- | --- |
| App | `platewright` 1.0.0 at page commit `a0426b8` (later commits change only evidence and documents) |
| Host | the shared Web Host `runtime/web/server.cjs` on Node 22.23.1, `--registry apps/platewright/web.registry.json --run layout --profile sandbox`, a fresh state directory (the reference household, loaded time Sun 8 Nov 2026 08:00 America/New_York; account `platewright-nora`, synthetic) |
| Browser | Chromium 147.0.7727.15 headless shell (Python Playwright 1.59.0, Python 3.12); Google Chrome is not installed, so `pw.chromium.launch()` is used, which is what `--browser chromium` does |
| Viewport | 1280 × 900 for the desktop pairs, 390 × 844 for the phone pairs, device scale 1, the same on both sides |
| Settle time | reference: network idle, fonts ready, then 2.5 s; Platewright: the page idle (no read in flight, This week filled), then 1.2 s. Both sides are then scrolled through their first 2,400 px and back, so lazy pictures load before the facts are taken |
| Whole pages | every page is measured as a whole page, never one screen: the facts cover the document's first 2,400 px and each picture is the page's first 2,400 px (the skill's `shoot()`). While a Mealie dialog is open, Mealie's scroll lock (the class `v-overlay-scroll-blocked` on the root element, which shrinks the document to the window) is lifted, so the dialog is measured with the whole page behind it, as Platewright's dialogs are. The measured page heights are in the table below; those of 900 px (the members pages and the lists overviews on both sides) are pages no taller than the window |
| Reference capture | the live Mealie demo (version "nightly") on 2026-12-29 between 10:48:29 and 10:54:51 PST, and p14 at 12:15:36 PST; each page's time is below and in `captured_at` in the facts files |
| Candidate capture | 2026-12-29 11:01–11:03 PST, at page commit `a0426b8` |

## Commands

From the repository root, with Python 3.9+ and `pip install playwright` (`python3 -m playwright install --only-shell chromium`):

```sh
node runtime/web/server.cjs --app platewright --registry apps/platewright/web.registry.json --run layout --profile sandbox --state-dir /tmp/pw-layout
#   prints the access URL A
D=apps/platewright/scripts/layout-states.py
python3 -I $D ref        reference.json        shots-ref --width 1280 --height 900
python3 -I $D ref-phone  phone/reference.json  phone/shots-ref --width 390 --height 844
python3 -I $D cand       candidate.json        shots-app --width 1280 --height 900 --access "$A"
python3 -I $D cand-phone phone/candidate.json  phone/shots-app --width 390 --height 844 --access "$A"
S=skills/env/skills/gui-layout-compare/scripts
python3 -I $S/layout_compare.py reference.json candidate.json --title "Platewright and Mealie (desktop 1280x900)" > layout-compare.txt
(cd phone && python3 -I ../$S/layout_compare.py reference.json candidate.json --title "Platewright and Mealie (phone 390x844)" > layout-compare.txt)
```

`scripts/layout-states.py` (Python standard library and playwright only) reaches each state and evaluates the skill's `FACTS` and `shoot()` from `layout_facts.py`, writing the same JSON shape. A driver is needed because Mealie's sign-in form has to be filled (with the demo account its login page prints, read from the page) and because the dialogs are states reached by clicks. On the demo it opens pages and dialogs and closes them with Escape: nothing is created, saved, changed or deleted, and no form is submitted on either side. Platewright's states are reached through their own addresses (`#/mealplan?week=…`, `#/recipes/<id>?edit=true`, …). The Mealie recipe and shopping list it opens are set by `MEALIE_RECIPE` and `MEALIE_LIST` (the defaults are those of 2026-12-08, now gone; this run used `MEALIE_RECIPE=din-tai-fung-green-beans-video MEALIE_LIST=3b14af0c-50f5-45de-9b0d-128a167ffb56`), because visitors of the demo add and delete records.

No MHTML was saved; the facts files are enough to rerun the scoring (the report needs the pictures, which are in `report/shots/` and `phone/report/shots/`). No face of a real person appears in the Mealie pictures (the avatars are Mealie's drawn illustrations); nothing needed blurring.

## Pages

"Structures" is how many of the skill's 13 structures (top bar, side rail, columns, widest column, content start and width, cards across, card width and height, list row width and height, cells per row, picture share) were present on at least one side and so compared.

| Pair | Mealie page as measured (time PST, height) | Platewright page (height) | Score |
| --- | --- | --- | --- |
| p01-planner | https://demo.mealie.io/household/mealplan/planner/view?start=2026-12-27&end=2027-01-02, the week view (10:48:29, 2,077 px) | `#/mealplan?week=2026-11-09`, next week (2,479 px) | 0.81 |
| p02-this-week | the same planner (10:48:35, 2,077 px) | `#/mealplan`, the current week as it opens (2,281 px) | 0.69 |
| p03-plan-form | https://demo.mealie.io/household/mealplan/planner/edit?start=2026-12-27&end=2027-01-02, "Create a New Meal Plan", closed (10:48:44, 1,765 px) | next week, the plan dialog, pancakes, guest Priya (not saved) (2,479 px) | 0.63 |
| p06-recipe-box | https://demo.mealie.io/g/home (10:48:50, 5,237 px) | `#/recipes` (4,244 px) | 0.99 |
| p07-recipe | https://demo.mealie.io/g/home/r/din-tai-fung-green-beans-video (10:53:10, 1,616 px) | `#/recipes/rec-green-curry` (1,885 px) | 0.91 |
| p08-edit-form | the same recipe with `?edit=true` (10:53:17, 3,428 px) | `#/recipes/rec-green-curry?edit=true`, title changed (not saved) (2,277 px) | 0.70 |
| p09-archive-confirm | the edit page, "Delete Recipe", closed (10:53:26, 3,428 px) | the curry, "Archive" (not confirmed) (1,885 px) | 0.67 |
| p11-household | https://demo.mealie.io/household/members (10:49:22, 900 px) | `#/household` (900 px) | 0.48 |
| p12-shopping | https://demo.mealie.io/shopping-lists/3b14af0c-50f5-45de-9b0d-128a167ffb56 (10:53:33, 1,741 px) | `#/shopping-lists/current` (3,504 px) | 0.76 |
| p12b-lists | https://demo.mealie.io/shopping-lists (10:49:34, 900 px) | `#/shopping-lists` (900 px) | 0.34 |
| p13-add-item | the list of p12, "Add item" focused (10:53:40, 1,741 px) | the list, "Paper napkins" typed, add dialog open (not saved) (3,504 px) | 0.76 |
| p14-update-confirm | https://demo.mealie.io/shopping-lists/7afba61a-4fa7-4306-97a7-571f79280afa ("mylist"), its checked section's confirmation, closed (12:15:36, 900 px) | the list, "Update the list" confirmation (3,504 px) | 0.77 |
| p15-pantry | https://demo.mealie.io/group/data/foods (10:50:30, 2,218 px) | `#/pantry` (3,034 px) | 0.93 |
| p16-activity | https://demo.mealie.io/g/home/recipes/timeline (10:50:37, 10,089 px) | `#/timeline` (4,538 px) | 0.89 |
| p17-phone-week | the planner of p01 at 390 px (10:54:38, 3,135 px) | `#/mealplan` at 390 px (3,361 px) | 0.85 |
| p18-phone-recipe | the recipe of p07 at 390 px (10:54:45, 2,555 px) | `#/recipes/rec-green-curry` at 390 px (2,731 px) | 0.89 |
| p19-phone-shopping | the list of p12 at 390 px (10:54:51, 1,829 px) | `#/shopping-lists/current` at 390 px (4,108 px) | 0.41 |

The Platewright side is `http://127.0.0.1:<port>/` plus the address given; its title is "Platewright · PALE" on every page, so the pictures and the address show the state.

## Differences kept, with the rows that show them

- **p12b lists overview 0.34.** The demo has several lists, so its overview is a list of rows (768 × 64); the household has one current list, so the overview shows one row card and forms no list. The layout is Mealie's; the household's data has one list.
- **p19 phone list 0.46.** Platewright's list opens with the stale notice and the Add item field, which the tool finds as a card (1 × 358); the demo list has no such block, and it is short (1,032 px against 4,108), so neither side forms rows of the same kind.
- **p11 household 0.48.** The demo household has one member, so Mealie's table forms no list, while Platewright's four members form rows (968 × 60, 4 cells): the same table, more members.
- **p16 timeline 0.50.** Mealie's title block is taller (content starts at 173 against 44 px), and the tool finds Platewright's alternating cards (1 × 444) as a card group while Mealie's alternate without forming one; the line, the alternating sides and the pictures are the same.
- **p03 plan form 0.61.** Mealie's dialog is a date picker and a recipe search; Platewright's adds who is eating and the guests with their needs, which form rows (326 px, 5 cells) that Mealie's dialog has not. Kept: the plan's form carries attendees and guests.
- **p09 archive confirmation 0.67 and p08 editor 0.71.** Mealie deletes from its editor, so its dialog stands over the editor's cards (1 × 298); Platewright archives from the recipe page. The editor's ingredient lines are labelled form rows (5 cells) where Mealie's rows have two.
- Colours and type sizes are listed by the tool and not scored: Platewright keeps its own green app bar; the tool reads the body element's size (14 px from the shared stylesheet), while the reading text of the pages is now 16 px.
