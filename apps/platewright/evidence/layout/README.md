# Layout comparison: Platewright and Mealie, Tandoor, Grocy

Measured with the repository skill `gui-layout-compare` (`skills/env/skills/gui-layout-compare`, facts version 9, run unchanged).

| Run | Pairs | Average | Result |
| --- | --- | --- | --- |
| Desktop, 1280 × 900 ([layout-compare.txt](layout-compare.txt), [report/index.html](report/index.html)) | 15 of 15 scored | **0.71** | pass (mark 0.50) |
| Phone, 390 × 844 ([phone/layout-compare.txt](phone/layout-compare.txt), [phone/report/index.html](phone/report/index.html)) | 3 of 3 scored | **0.83** | pass (mark 0.50) |

The report pages load nothing from elsewhere; open them from a checkout (GitHub shows HTML as source). Pair 10 (Paprika substitutions) is N/A and is in neither list: its reference is a vendor marketing image of the iPhone app, not a live page, and Paprika has no web demo (the skill's `references/what-does-not-work.md`).

## What was measured

| Item | Value |
| --- | --- |
| App | `platewright` 1.0.0 at App code commit `eb02d08` |
| Host | the shared Web Host `runtime/web/server.cjs` on Node 22.23.1, `--registry apps/platewright/web.registry.json --run layout --profile sandbox`, a fresh state directory (the reference household, loaded time Sun 8 Nov 2026 08:00 America/New_York; account `platewright-nora`, synthetic) |
| Browser | Chromium 147.0.7727.15 headless shell (Python Playwright 1.59.0, Python 3.12); Google Chrome is not installed, so `pw.chromium.launch()` is used, which is what `--browser chromium` does |
| Viewport | 1280 × 900 for pairs 1–16, 390 × 844 for pairs 17–19, device scale 1, the same on both sides |
| Settle time | reference: network idle, fonts ready, then 2.5 s (3.5 s on Tandoor); Platewright: the page idle (no read in flight, This week filled), then 1.2 s |
| Reference capture | live public demos on 2026-12-01 between 22:00 and 22:09 PST (2026-12-02 06:00–06:09 UTC); pair 13 at 19:22 PST the same day (see below) |
| Candidate capture | 2026-12-01 23:27–23:30 PST, at commit `eb02d08`: every pair of both runs (15 desktop, 3 phone) |

**One reference run, one candidate run.** The reference files (`reference.json`, `phone/reference.json`) are the 22:00 run above, unchanged; the reference pages did not change. The Platewright side was measured again in full at `eb02d08` after two page changes (a day card alone on its row now takes the whole row, and the cook form page shows the meal beside the form), and both comparisons were scored from these two files. Every picture of both sides was looked at: no pair shows a sign-in page, an error page or the wrong state. In the reference pictures of the report the Grocy footer credit, which names a real person, is blurred (pairs 5, 14, 15, 19); no face of a real person appears.

## Commands

From the repository root, with Python 3.9+ and `pip install playwright` (`python3 -m playwright install --only-shell chromium`):

```sh
node runtime/web/server.cjs --app platewright --registry apps/platewright/web.registry.json --run layout --profile sandbox --state-dir /tmp/pw-layout
#   prints the access URL A
D=apps/platewright/scripts/layout-states.py
python3 -I $D ref        reference.json        shots-ref --width 1280 --height 900
python3 -I $D cand       candidate.json        shots-app --width 1280 --height 900 --access "$A"
python3 -I $D ref-phone  phone/reference.json  phone/shots-ref --width 390 --height 844
python3 -I $D cand-phone phone/candidate.json  phone/shots-app --width 390 --height 844 --access "$A"
S=skills/env/skills/gui-layout-compare/scripts
python3 -I $S/layout_compare.py reference.json candidate.json --title "Platewright and Mealie / Tandoor / Grocy (desktop 1280x900)" > layout-compare.txt
(cd phone && python3 -I ../$S/layout_compare.py reference.json candidate.json --title "Platewright and Mealie / Tandoor / Grocy (phone 390x844)" > layout-compare.txt)
```

`scripts/layout-states.py` (Python standard library and playwright only) reaches each state and evaluates the skill's `FACTS` and `shoot()` from `layout_facts.py`, writing the same JSON shape. A driver is needed because Mealie's sign-in form has to be filled (with the demo account its login page prints, read from the page), Tandoor signs in through its README's `/e/demo-auto-login/` link, and most states are dialogs or states reached by clicks and typing. On the demos it opens pages and dialogs and closes them with Escape: nothing is created, saved, changed or deleted on any demo, and no form is submitted on the App side either. The Mealie recipe and shopping list it opens are set by `MEALIE_RECIPE` and `MEALIE_LIST`, because visitors of the demo add and delete records.

No MHTML was saved; the facts files are enough to rerun the scoring (the report needs the pictures, which are in `report/shots/` and `phone/report/shots/`).

## Pages

| Pair | Reference page as measured | Platewright page | Score |
| --- | --- | --- | --- |
| p01-week | https://demo.mealie.io/household/mealplan/planner/view?start=2026-11-29&end=2026-12-12 (the demo widens the requested week) | the current week, earlier days opened | 0.72 |
| p02-home | https://app.tandoor.dev/ (Tandoor 2.7.9) | the page as it opens: the current week with This week | 0.59 |
| p03-plan-form | https://app.tandoor.dev/mealplan, "New - Meal Plan" dialog on an empty day, closed | next week, "+ Plan a meal" on Tuesday, pancakes chosen, guest Priya with an egg allergy (not saved) | 0.34 |
| p04-flags | the Mealie week as p01 | next week, Saturday 14 Nov dinner open in its sheet | 0.53 |
| p05-cook-form | https://demo.grocy.info/consume | today's dinner, "Mark cooked", pantry option ticked (not saved) | 0.70 |
| p06-recipe-box | https://demo.mealie.io/g/home | Recipes | 0.89 |
| p07-recipe | https://demo.mealie.io/g/home/r/sausage-rigatoni-rosa-with-zucchini-parm | Sweet potato green curry | 0.87 |
| p08-edit-form | the same recipe with `?edit=true` | the curry, "Edit recipe", title changed (not saved) | 0.81 |
| p09-archive-confirm | the same edit page, "Delete" confirmation, closed | the curry, "Archive" confirmation (not confirmed) | 0.74 |
| p11-household | https://demo.mealie.io/household/members | Household, Evan's page | 0.56 |
| p12-shopping | https://app.tandoor.dev/shopping | Shopping list | 0.83 |
| p13-add-item | https://demo.mealie.io/shopping-lists/74815547-1650-428d-b34e-4a401da81165 ("Test 1", 30 items), "Add item" focused; captured 19:22 PST | "Paper napkins" typed in the field at the top, add form open (not saved) | 0.64 |
| p14-update-confirm | https://demo.grocy.info/shoppinglist, "clear shopping list" confirmation, closed | "Update the list" confirmation (not confirmed) | 0.81 |
| p15-pantry | https://demo.grocy.info/stockoverview | Pantry | 0.96 |
| p16-activity | https://demo.mealie.io/g/home/recipes/timeline | Activity | 0.69 |
| p17-phone-week | https://app.tandoor.dev/mealplan | Meal plan | 0.96 |
| p18-phone-recipe | https://demo.mealie.io/g/home/r/sausage-rigatoni-rosa-with-zucchini-parm | the curry | 0.55 |
| p19-phone-shopping | https://demo.grocy.info/shoppinglist | Shopping list | 0.98 |

The Platewright side is `http://127.0.0.1:<port>/` for every pair (a one-page App; the state is reached in the page, as `scripts/layout-states.py` lists). Its title is "Platewright · PALE" in every state, so the pictures, not the title, show the state.

**Pair 13.** At 22:00 PST the demo's shopping lists held two items and none (the list "Test 1" had been deleted by then), so the 22:00 run could not reach this state. The facts and picture of pair 13 come from the run at 19:22 PST the same day, with the same driver, browser, viewport and settle time.

**Recipe pages (7, 8, 9, 18).** The recipes cited before (`moroccan-chicken-tagine` on 30 November, `teriyaki-tofu-rice-bowl` at 19:20 on 1 December) no longer existed on the demo when measured; the pages were measured on `sausage-rigatoni-rosa-with-zucchini-parm`, a recipe of the same page type with a photo, times, ingredients and instructions.

## Before and after

The same pairs measured before the layout change (2026-12-01 19:17 PST, App commit `50d67bd`): desktop 0.40, phone 0.81. In between, a run at `96b1f37` gave 0.72 (p01 0.73, p02 0.51, p05 0.86, the others as now).

| Pair | Before | After | What moved |
| --- | --- | --- | --- |
| p01-week | 0.48 | 0.72 | a top bar; one column; day cards two across with 100 px pictures; Sunday, alone on the last row, takes the row |
| p02-home | 0.47 | 0.59 | a top bar; This week is the first block, not a right pane; today's card takes the whole row, its three meals across |
| p03-plan-form | 0.28 | 0.34 | a top bar; a wide plan form (the week behind the dialog still counts) |
| p04-flags | 0.45 | 0.53 | a top bar; the meal opens in a sheet over the week |
| p05-cook-form | 0.23 | 0.70 | marking a meal cooked is a form page, the meal's overview with its picture beside the form |
| p06-recipe-box | 0.58 | 0.89 | three cards across, about 300 px wide |
| p07-recipe | 0.56 | 0.87 | ingredients and nutrition beside the method as two columns; a 400 × 300 picture |
| p08-edit-form | 0.49 | 0.81 | as p07, behind the editor |
| p09-archive-confirm | 0.46 | 0.74 | as p07, behind the confirmation |
| p11-household | 0.23 | 0.56 | one column: a table of members, a member on their own page |
| p12-shopping | 0.35 | 0.83 | one column, rows at the full width |
| p13-add-item | 0.26 | 0.64 | as p12, behind the add form |
| p14-update-confirm | 0.35 | 0.81 | as p12, behind the confirmation |
| p15-pantry | 0.42 | 0.96 | one column, table rows at the full width |
| p16-activity | 0.34 | 0.69 | one centred column of cards |
| p17-phone-week | 0.88 | 0.96 | one bar of 52 px instead of a header and a search strip of 141 px |
| p18-phone-recipe | 0.77 | 0.55 | the reference changed: the teriyaki page had a card block that the rigatoni page has not, so our step cards (346 px) now have nothing to agree with |
| p19-phone-shopping | 0.79 | 0.98 | one bar |

## Differences kept, with the rows that show them

- **p03 plan form 0.34.** The skill measures a dialog together with the page behind it: our week's day cards (2 × 483 px) count as a card grid where Tandoor's full-window dialog leaves none, and Tandoor's dialog rows (580 × 78) have no counterpart. Our form keeps who is eating, guests and their needs beside the dishes, which Tandoor's dialog has no place for.
- **p02 home 0.59.** Tandoor's home is a week strip and recipe carousels (4 cards of 254 px, rows of 1016 px). Ours is This week plus today's meals laid out across the row. Recipe carousels (new, random, rated) are suggestions and ratings, outside the approved plan.
- **p05 cook form 0.70.** Grocy's consume page has a text-only product overview beside its form; ours shows the meal with its picture (picture share 8% vs none), because a meal is recognised by its dish. Without the overview the right half of the page was empty.
- **p04 flags 0.53.** Mealie's planner is two columns of days at least 60% of the window tall (columns 2 vs –); the open meal sheet adds its detail rows (702 × 45) that the planner does not have, and our meal pictures cover 11% against 3%. The sheet is what shows the check per person, which no reference has.
- **p11 household 0.56.** The Mealie demo has one member, so its permissions table forms no list; Evan's page lists his six dated needs as rows (954 × 193). Dated dietary needs per person are not in any reference.
- **p16 activity 0.69.** Mealie's timeline cards carry a recipe photo (304 px tall, picture share 4%); our cards are text (93 px): an activity row names a change, not a recipe with a photo.
- **p18 phone recipe 0.55.** Card height and width only: our numbered step cards form a card group that the measured Mealie page lacks; top bar, content and pictures agree at 90–96%.
- Colours and type sizes are listed by the tool and not scored: Platewright keeps its own green top bar and type.
