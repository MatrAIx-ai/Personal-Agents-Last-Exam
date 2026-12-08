# Layout comparison: Platewright and Mealie

Platewright's web page mirrors one product, [Mealie](https://demo.mealie.io), and every pair below compares a Platewright page with the Mealie page for the same workflow state. Measured with the repository skill `gui-layout-compare` (`skills/env/skills/gui-layout-compare`, facts version 9, run unchanged).

| Run | Pairs | Average | Result |
| --- | --- | --- | --- |
| Desktop, 1280 × 900 ([layout-compare.txt](layout-compare.txt), [report/index.html](report/index.html)) | 14 of 14 scored | **0.75** (0.7521) | pass (mark 0.50), complete |
| Phone, 390 × 844 ([phone/layout-compare.txt](phone/layout-compare.txt), [phone/report/index.html](phone/report/index.html)) | 3 of 3 scored | **0.78** (0.7800) | pass (mark 0.50), complete |

The report pages load nothing from elsewhere; open them from a checkout (GitHub shows HTML as source). The previous measurement of this package against Mealie (2026-12-03, page commit `ac1cd0a`) gave desktop 0.71 (0.7146) over 15 pairs, the cook dialog included at 0.31, and phone 0.77 (0.7693); it is replaced by this run. In this run the first reference pass found the list it was pointed at (`b94fc0ca…`, used on 2026-12-03) no longer on the demo, so pairs 13 and 14 could not be reached and pair 12 showed an empty page; those three references were measured again with `--only` against the demo's list "Weekly Groceries" (`7c1035a2…`) at 03:43–03:44, and the failed facts were replaced, not kept. No other capture failed. Earlier measurements of this package compared the page against four products (Mealie, Tandoor, Grocy and a Paprika image) and gave desktop 0.71 over 15 pairs and phone 0.83 over 3; they are replaced by this run and no longer used.

**N/A, in neither list** (Mealie has no page in the same workflow state; the views are gaps, see [../reference-pairs.md](../reference-pairs.md#gaps)): the cook dialog (Mealie has no screen for marking a planned meal cooked: "I Made This" stands over a recipe page, Platewright's dialog over the planner, so the tool found it nearer Mealie's plan dialog than its own reference), the meal's dialog with the check per person (Mealie's planner opens the recipe, it has no meal detail), the substitution preview and variant (Mealie has no such screen), and a member's dated needs (Mealie keeps no needs per member; its household settings page holds household preferences, a different state).

## What was measured

| Item | Value |
| --- | --- |
| App | `platewright` 1.0.0 at App code commit `a69a64e` (the page commit; the only page change after it is the recipe form's message for a missing method, "Tick at least one method." → "Choose at least one method." in commit `3a1c03e`, which no measured state shows; other later commits change only scripts, evidence and documents) |
| Host | the shared Web Host `runtime/web/server.cjs` on Node 22.23.1, `--registry apps/platewright/web.registry.json --run layout --profile sandbox`, a fresh state directory (the reference household, loaded time Sun 8 Nov 2026 08:00 America/New_York; account `platewright-nora`, synthetic) |
| Browser | Chromium 147.0.7727.15 headless shell (Python Playwright 1.59.0, Python 3.12); Google Chrome is not installed, so `pw.chromium.launch()` is used, which is what `--browser chromium` does |
| Viewport | 1280 × 900 for the desktop pairs, 390 × 844 for the phone pairs, device scale 1, the same on both sides |
| Settle time | reference: network idle, fonts ready, then 2.5 s; Platewright: the page idle (no read in flight, This week filled), then 1.2 s. Both sides are then scrolled through their first 2,400 px and back, so lazy pictures load before the facts are taken |
| Whole pages | every page is measured as a whole page, never one screen: the facts cover the document's first 2,400 px and each picture is the page's first 2,400 px (the skill's `shoot()`). While a Mealie dialog is open, Mealie's scroll lock (the class `v-overlay-scroll-blocked` on the root element, which shrinks the document to the window) is lifted, so the dialog is measured with the whole page behind it, as Platewright's dialogs are. The measured page heights are in the table below; those of 900 px (the members pages and the lists overviews on both sides) are pages no taller than the window |
| Reference capture | the live Mealie demo (version "nightly", as its login page states) on 2026-12-08 between 03:40:37 and 03:44:32 PST (11:40–11:44 UTC); each page's time is below and in `captured_at` in the facts files |
| Candidate capture | 2026-12-08 03:56:08–03:58:46 PST, at commit `a69a64e` |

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

`scripts/layout-states.py` (Python standard library and playwright only) reaches each state and evaluates the skill's `FACTS` and `shoot()` from `layout_facts.py`, writing the same JSON shape. A driver is needed because Mealie's sign-in form has to be filled (with the demo account its login page prints, read from the page) and because the dialogs are states reached by clicks. On the demo it opens pages and dialogs and closes them with Escape: nothing is created, saved, changed or deleted, and no form is submitted on either side. Platewright's states are reached through their own addresses (`#/mealplan?week=…`, `#/recipes/<id>?edit=true`, …). The Mealie recipe and shopping list it opens are set by `MEALIE_RECIPE` and `MEALIE_LIST` (defaults: the ones measured here, `hokkaido-hahnchen-auflauf` and `7c1035a2-c60d-467a-b8a8-5286d8dd924c`), because visitors of the demo add and delete records.

No MHTML was saved; the facts files are enough to rerun the scoring (the report needs the pictures, which are in `report/shots/` and `phone/report/shots/`). No face of a real person appears in the Mealie pictures (the avatars are Mealie's drawn illustrations); nothing needed blurring.

## Pages

"Structures" is how many of the skill's 13 structures (top bar, side rail, columns, widest column, content start and width, cards across, card width and height, list row width and height, cells per row, picture share) were present on at least one side and so compared.

| Pair | Mealie page as measured (time, height) | Platewright page (height) | Score | Structures |
| --- | --- | --- | --- | --- |
| p01-planner | https://demo.mealie.io/household/mealplan/planner/view?start=2026-12-06&end=2026-12-12, the week view (03:40:37, 1,327 px) | `#/mealplan?week=2026-11-09`, next week, all seven days (2,479 px) | 0.94 | 8 |
| p02-this-week | the same planner (03:40:44, 1,327 px) | `#/mealplan`, the current week as it opens: the earlier days folded, today, then This week (2,281 px) | 0.94 | 8 |
| p03-plan-form | https://demo.mealie.io/household/mealplan/planner/edit?start=2026-12-06&end=2026-12-12, "+" under the first day: "Create a New Meal Plan" dialog, closed (03:40:52, 1,465 px) | next week, "+" on Tuesday: the plan dialog, pancakes chosen, guest Priya with an egg allergy (not saved) (2,479 px) | 0.61 | 11 |
| p06-recipe-box | https://demo.mealie.io/g/home (03:40:59, 3,490 px) | `#/recipes` (4,244 px, every page loaded) | 0.98 | 8 |
| p07-recipe | https://demo.mealie.io/g/home/r/hokkaido-hahnchen-auflauf (03:41:06, 1,633 px) | `#/recipes/rec-green-curry` (1,885 px) | 0.94 | 10 |
| p08-edit-form | the same recipe with `?edit=true` (03:41:13, 3,362 px) | `#/recipes/rec-green-curry?edit=true`, title changed (not saved) (2,277 px) | 0.71 | 13 |
| p09-archive-confirm | the edit page, "Delete": the "Delete Recipe" dialog, closed (03:41:22, 3,362 px) | the curry, "Archive": the confirmation (not confirmed) (1,885 px) | 0.67 | 13 |
| p11-household | https://demo.mealie.io/household/members (03:41:28, 900 px) | `#/household` (900 px) | 0.48 | 8 |
| p12-shopping | https://demo.mealie.io/shopping-lists/7c1035a2-c60d-467a-b8a8-5286d8dd924c, "Weekly Groceries" (03:43:44, 982 px) | `#/shopping-lists/current` (3,504 px) | 0.84 | 7 |
| p12b-lists | https://demo.mealie.io/shopping-lists (03:41:41, 900 px) | `#/shopping-lists` (900 px) | 0.34 | 6 |
| p13-add-item | the list of p12, "Add item" field focused (03:43:53, 982 px) | the list, "Paper napkins" typed in the Add item field, add dialog open (not saved) (3,504 px) | 0.84 | 7 |
| p14-update-confirm | the list of p12, its checked section's list-level confirmation ("Are you sure you want to uncheck all items?"), closed (03:44:01, 1,335 px) | the list, "Update the list" confirmation (not confirmed) (3,504 px) | 0.81 | 7 |
| p15-pantry | https://demo.mealie.io/group/data/foods, Data Management, Foods (03:42:37, 2,218 px) | `#/pantry` (3,034 px) | 0.93 | 8 |
| p16-activity | https://demo.mealie.io/g/home/recipes/timeline (03:42:44, 8,920 px) | `#/timeline` (4,538 px) | 0.50 | 8 |
| p17-phone-week | the planner of p01 at 390 px (03:44:18, 2,135 px) | `#/mealplan` at 390 px (3,361 px) | 0.93 | 7 |
| p18-phone-recipe | the recipe of p07 at 390 px (03:44:25, 2,141 px) | `#/recipes/rec-green-curry` at 390 px (2,731 px) | 0.95 | 7 |
| p19-phone-shopping | the list of p12 at 390 px (03:44:32, 1,032 px) | `#/shopping-lists/current` at 390 px (4,108 px) | 0.46 | 6 |

Eleven of the fourteen desktop pairs compare eight or more structures. The Platewright side is `http://127.0.0.1:<port>/` plus the address given; its title is "Platewright · PALE" on every page, so the pictures and the address show the state.

## Differences kept, with the rows that show them

- **p12b lists overview 0.34.** The demo has several lists, so its overview is a list of rows (768 × 64); the household has one current list, so the overview shows one row card and forms no list. The layout is Mealie's; the household's data has one list.
- **p19 phone list 0.46.** Platewright's list opens with the stale notice and the Add item field, which the tool finds as a card (1 × 358); the demo list has no such block, and it is short (1,032 px against 4,108), so neither side forms rows of the same kind.
- **p11 household 0.48.** The demo household has one member, so Mealie's table forms no list, while Platewright's four members form rows (968 × 60, 4 cells): the same table, more members.
- **p16 timeline 0.50.** Mealie's title block is taller (content starts at 173 against 44 px), and the tool finds Platewright's alternating cards (1 × 444) as a card group while Mealie's alternate without forming one; the line, the alternating sides and the pictures are the same.
- **p03 plan form 0.61.** Mealie's dialog is a date picker and a recipe search; Platewright's adds who is eating and the guests with their needs, which form rows (326 px, 5 cells) that Mealie's dialog has not. Kept: the plan's form carries attendees and guests.
- **p09 archive confirmation 0.67 and p08 editor 0.71.** Mealie deletes from its editor, so its dialog stands over the editor's cards (1 × 298); Platewright archives from the recipe page. The editor's ingredient lines are labelled form rows (5 cells) where Mealie's rows have two.
- Colours and type sizes are listed by the tool and not scored: Platewright keeps its own green app bar; the tool reads the body element's size (14 px from the shared stylesheet), while the reading text of the pages is now 16 px.
