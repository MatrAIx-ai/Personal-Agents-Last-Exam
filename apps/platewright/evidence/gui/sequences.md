# Platewright GUI workflow sequences

Captured by `node scripts/capture-gui-evidence.cjs` (Chromium 141.0.7390.37, shared Web Host `runtime/web/server.cjs` on Node v22.23.1, Platewright 1.0.0 at App code commit `a0426b818a55`; viewports 1280x800 and 390x844; run: evidence (sandbox) and evidence-restricted (scenario), fresh state from fixtures/reference.json; account platewright-nora (person-nora, Nora Arden, synthetic)). Every frame is a full-page screenshot of the real page after the action (the viewport is made as tall as the page or the open form; the Frame column gives the viewport and the captured size), checked for record IDs, ISO dates, vocabulary keys and missing values before it was taken. “MCP” is an independent Agent connection to the same run. The index is [../README.md](../README.md).

## w4: Weekly meal plan: plan, change, invalid, stale, clear, cook

Workflow W4. Same steps asserted in tests/web-browser.cjs (W4 checks).

| # | Frame | Action | Expected | Observed |
| --- | --- | --- | --- | --- |
| 1 | [w4-01-week.jpg](w4-01-week.jpg) (viewport 1280x800, captured 1280x2281) | Open the App (it opens on Recipes), then Meal Planner in the drawer: the week of 2–8 Nov 2026 (loaded time Sun 8 Nov, 08:00), address #/mealplan. | Mealie's frame: the 48 px app bar (menu button, name, search pill, Refresh) and the drawer (account holder, Create, Recipes, Meal Planner, Shopping Lists, Timeline, Archived recipes, Pantry, Household). The planner: ‹ the week's range › with This week and Go to; the week banner; the earlier days folded in a banner; today's day card straight under them with a left border, each meal's type above a horizontal card with its picture, who eats it and its state, and − Serves + under it; then This week, after the days, as a statistics card (Today, Coming up, To buy, Expiring, Cooked most) with its summary cards. | Mon 2 – Sat 7 Nov · 11 meals: 11 cooked Show earlier days / Shopping list for 9 Nov – 15 Nov 33 still to buy · 2 in the basket Open the list The plan, pantry, recipes or profiles changed since this list was made. |
| 2 | [w4-02-week-earlier.jpg](w4-02-week-earlier.jpg) (viewport 1280x800, captured 1280x4201) | “Show earlier days”. | Monday to Saturday open before today as day cards two across (Mealie's planner), each meal with its picture, each cooked. | 7 days shown |
| 3 | [w4-03-flags.jpg](w4-03-flags.jpg) (viewport 1280x800, captured 1280x2479) | Next week (›), select Saturday 14 Nov dinner. | The meal opens in a dialog over the week (title bar with the meal, Close); the check names each guest the dish is wrong for and the ingredient lines behind it. | Maya: Unsafe; Ines: Unsuitable, with the lines named |
| 4 | [w4-04-plan-picker.jpg](w4-04-plan-picker.jpg) (viewport 1280x800, captured 1280x2479) | “+ Plan a meal” on Tuesday 10 Nov; Meal: breakfast; type “pancakes” in the recipe picker. | The plan dialog (Mealie's “Create a New Meal Plan”: title bar, date, meal, recipe search; Cancel at the left, Save meal at the right); the picker lists the matching recipes with their picture, time and tags. | 1 matching recipe(s) |
| 5 | [w4-05-plan-form.jpg](w4-05-plan-form.jpg) (viewport 1280x800, captured 1280x2479) | Choose Banana oat pancakes; “+ Add a guest” Priya with an egg allergy. | The chosen recipe as a card with its allergens and how it checks for the table (Priya unsafe); the members and the guest with her need; nothing is written yet. | Banana oat pancakes 15 min · serves 2 · breakfast · vegetarian Contains egg Priya: Unsafe Change |
| 6 | [w4-06-planned.jpg](w4-06-planned.jpg) (viewport 1280x800, captured 1280x2719) | Submit “Save meal”. | The form closes; the meal is on Tuesday and open in its sheet, with its guest; a dish wrong for her is planned and flagged, not refused. | MCP plan.get: 2026-11-10:breakfast planned, guest Priya, flags Priya: unsafe; App version {"epoch":1,"revision":0} → {"epoch":1,"revision":1} |
| 7 | [w4-07-change-form.jpg](w4-07-change-form.jpg) (viewport 1280x800, captured 1280x2719) | After a reload, select Saturday 14 Nov dinner (Sweet potato green curry; guests Ines, vegetarian, and Maya, strict tree-nut allergy), “Change meal”, Recipe: Nut-free green curry. | The form opens with the saved dish, the people at the table and each guest with her needs; the dish is switched to the variant. | Dish switched in the form; guests and needs as saved |
| 8 | [w4-08-changed.jpg](w4-08-changed.jpg) (viewport 1280x800, captured 1280x2719) | Submit “Save meal”. | The guests and their needs are kept; Maya is no longer flagged; the history shows the earlier plan and the change. | MCP: dishes rec-nut-free-green-curry; guests Ines (vegetarian), Kofi, Lea, Maya (strict tree nut); flags Ines: unsuitable; history set, guest_added, replaced |
| 9 | [w4-09-invalid.jpg](w4-09-invalid.jpg) (viewport 1280x800, captured 1280x2719) | “Change meal”, “+ Add a guest” with a 121-character name, submit. | The form names the limit in words and sends nothing. | “Each guest name can be at most 120 characters.”; App version unchanged {"epoch":1,"revision":2} |
| 10 | [w4-10-stale.jpg](w4-10-stale.jpg) (viewport 1280x800, captured 1280x2719) | “Change meal”, type a note; meanwhile another connection changes this meal's note; submit. | The form says the meal changed elsewhere, keeps the typed note and writes nothing. | “Sat 14 Nov dinner was changed elsewhere while this was open (now Nut-free green curry for 6 servings), so nothing was saved.” (data-code stale_version); typed note kept; MCP: the meal's note is still “Soup first” |
| 11 | [w4-11-clear-confirm.jpg](w4-11-clear-confirm.jpg) (viewport 1280x800, captured 1280x2719) | Refresh, select the breakfast, “Clear”. | A confirmation naming the meal and saying it stays in the history as cleared. | Clear Tue 10 Nov breakfast (Banana oat pancakes)? |
| 12 | [w4-12-cleared.jpg](w4-12-cleared.jpg) (viewport 1280x800, captured 1280x2673) | “Clear this meal”. | The meal reads Cleared; its history keeps what was planned. | MCP: cleared; history set, cleared |
| 13 | [w4-13-servings.jpg](w4-13-servings.jpg) (viewport 1280x800, captured 1280x2673) | Next week, “+” beside Thursday dinner's Serves chip. | Mealie's − Serves + under the meal: the dish is set one serving higher through the same write as the meal dialog's Servings field; guests and the other dishes stay. | MCP: 5 servings (explicit) |
| 14 | [w4-14-cook-form.jpg](w4-14-cook-form.jpg) (viewport 1280x800, captured 1280x2281) | This week, today’s dinner (Chicken noodle soup), “Mark cooked”, tick “Take the ingredients from the pantry”. | One dialog with one title bar, like Mealie's “I Made This” (the meal's sheet closes first): the meal it records at the top (picture, day, dishes, servings, table, check), portions made and eaten, and the pantry option. | Form filled |
| 15 | [w4-15-cooked.jpg](w4-15-cooked.jpg) (viewport 1280x800, captured 1280x2281) | Submit “Mark cooked”. | Back on the week (the meal's sheet closed): cooked; what the pantry lacked is reported in the status line as a note, not as an error. | “Cooked. Short in the pantry: Chicken breast 300 g (not in the pantry), Chicken stock 1.5 l (not in the pantry), Celery stalk 2 (not in the pantry), Egg noodles, dry 120 g (not in the pantry), Thyme 2 g (not in the pantry)”; MCP: cooked, deducted true |

Persisted state and versions:

- Tuesday breakfast planned with the guest: `platewright.plan.get` `{"start":"2026-11-10","end":"2026-11-10"}` → `{"id":"2026-11-10:breakfast","state":"planned","dishes":["rec-banana-pancakes"],"guests":["Priya"],"flags":["Priya: unsafe"]}` at App version `{"epoch":1,"revision":1}`
- After a page reload: the planned Tuesday breakfast, open on its week: `browser reload` → `true`
- Saturday dinner changed: `platewright.plan.get` `{"start":"2026-11-14","end":"2026-11-14"}` → `{"id":"2026-11-14:dinner","state":"planned","dishes":["rec-nut-free-green-curry"],"guests":["Ines (vegetarian)","Kofi","Lea","Maya (strict tree nut)"],"flags":["Ines: unsuitable"],"history":["set","guest_added","replaced"]}` at App version `{"epoch":1,"revision":2}`
- Independent MCP write to the same meal while the form is open (note "Soup first"): `platewright.plan.slot.set` → `{"id":"2026-11-14:dinner","status":"committed"}` at App version `{"epoch":1,"revision":3}`
- Tuesday breakfast cleared: `platewright.plan.get` `{"start":"2026-11-10","end":"2026-11-10"}` → `{"id":"2026-11-10:breakfast","state":"cleared","history":["set","cleared"]}` at App version `{"epoch":1,"revision":4}`
- Thursday dinner one serving more: `platewright.plan.get` `{"start":"2026-11-12","end":"2026-11-12"}` → `{"id":"2026-11-12:dinner","servings":5,"source":"explicit","history":2}` at App version `{"epoch":1,"revision":5}`
- Today’s dinner cooked from the pantry: `platewright.plan.get` `{"start":"2026-11-08","end":"2026-11-08"}` → `{"id":"2026-11-08:dinner","state":"cooked","deducted":true,"short":["ing-chicken-breast","ing-chicken-stock","ing-celery","ing-egg-noodles","ing-thyme"]}` at App version `{"epoch":1,"revision":6}`

## w1: Recipe box: search, scale, create (invalid then valid), edit, archive and restore

Workflow W1. Same steps asserted in tests/web-browser.cjs (W1 checks).

| # | Frame | Action | Expected | Observed |
| --- | --- | --- | --- | --- |
| 1 | [w1-01-box.jpg](w1-01-box.jpg) (viewport 1280x800, captured 1280x6000) | Recipes (address #/recipes, the home). | Mealie's recipe home: its own search field with Add Filter, the “Recipes” header, one grid of cards three across, picture on top, title, time and servings, allergens and the course; 32 cards first, the next pages as the end of the grid is reached (all loaded for this picture). | 32 cards after loading every page |
| 2 | [w1-02-filter.jpg](w1-02-filter.jpg) (viewport 1280x800, captured 1280x4945) | “Add Filter”: free of tree nut, vegetarian; Apply. | The filters recipes.search takes, applied by the App and shown as chips over the grid. | 32 cards, the same as recipes.search |
| 3 | [w1-03-search.jpg](w1-03-search.jpg) (viewport 1280x800, captured 1280x800) | Search “green curry”. | The matching recipes only. | 3 cards |
| 4 | [w1-04-recipe.jpg](w1-04-recipe.jpg) (viewport 1280x800, captured 1280x1885) | Open Sweet potato green curry. | Mealie's recipe page at #/recipes/rec-green-curry: title, tags and the facts stacked with their icons and Last Made on the left half, the picture on the right half with round icon buttons under it (names as tooltips); the units and Serves chips; ingredients and nutrition beside the instruction cards (“Step: 1”); the check for the table and the revisions below. | Sweet potato green curry · ▦ Last Made Not in the last 18 weeks + |
| 5 | [w1-05-scale.jpg](w1-05-scale.jpg) (viewport 1280x800, captured 1280x1885) | Servings 5, then “+”. | The lines for 6 servings with the conversions kept exact; coconut milk 1050 ml. | 1050 ml shown |
| 6 | [w1-06-check.jpg](w1-06-check.jpg) (viewport 1280x800, captured 1280x2007) | “Check” for the four members on the default day (today). | A verdict per person naming the ingredient behind it (the W2 check). | Nora OK Evan OK Eli OK Ada Disliked disliked (spicy): Green curry paste |
| 7 | [w1-07-create-invalid.jpg](w1-07-create-invalid.jpg) (viewport 1280x800, captured 1280x1006) | Create → Recipe: title, 3 eggs, two step cards, no method chosen; submit. | The form names what is missing and sends nothing. | “Choose at least one method.”; App version unchanged |
| 8 | [w1-08-created.jpg](w1-08-created.jpg) (viewport 1280x800, captured 1280x1470) | Choose the method “Fry”, submit “Save recipe”. | The new recipe is saved at revision 1 and shown. | MCP recipes.search: Weeknight omelette, revision 1 |
| 9 | [w1-09-edit-form.jpg](w1-09-edit-form.jpg) (viewport 1280x800, captured 1280x2277) | Select the curry, “Edit recipe”, change the title. | The editor in place, as Mealie edits a recipe (#/recipes/rec-green-curry?edit=true): the recipe's header stays, Close and Save changes in a row under it, the fields below with the method and tags as pickers beside the step cards; only changed fields are sent. | Title changed in the form; address /recipes/rec-green-curry?edit=true |
| 10 | [w1-10-edited.jpg](w1-10-edited.jpg) (viewport 1280x800, captured 1280x1933) | Submit “Save changes”. | A new revision; the earlier ones stay readable. | MCP: “Sweet potato green curry for Saturdays”, revision 3 |
| 11 | [w1-11-archive-confirm.jpg](w1-11-archive-confirm.jpg) (viewport 1280x800, captured 1280x1470) | Open the omelette, “Archive”. | A confirmation like Mealie's delete dialog (red title bar, Cancel at the left, the action at the right) naming the recipe: it stays readable and in past plans. | Archive Weeknight omelette? |
| 12 | [w1-12-archived.jpg](w1-12-archived.jpg) (viewport 1280x800, captured 1280x1518) | “Archive recipe”. | The recipe moves to Archived recipes, with a Restore action; no new revision. | MCP: archived, revision 1 |
| 13 | [w1-13-restored.jpg](w1-13-restored.jpg) (viewport 1280x800, captured 1280x1933) | “Restore”, then reload and search “saturdays”. | The omelette is active again; after a reload the edited curry title is still there. | MCP: omelette active; curry found after reload |

Persisted state and versions:

- Filtered recipe box: `platewright.recipes.search` `{"allergen_free":["tree_nut"],"diet":["vegetarian"],"limit":32}` → `["rec-apple-crumble","rec-falafel-bowls","rec-banana-pancakes","rec-yogurt-parfait","rec-bean-burgers","rec-black-bean-tacos","rec-squash-soup","rec-chana-masala","rec-guacamole","rec-dal","rec-greek-salad","rec-halloumi-skewers","rec-hummus-wraps","rec-lentil-chili","rec-mac-and-cheese-with-oat-drink","rec-green-smoothie","rec-margherita-pizza","rec-minestrone","rec-mushroom-risotto","rec-mushroom-stroganoff","rec-peanut-noodles","rec-quinoa-salad","rec-ratatouille","rec-red-lentil-soup","rec-stuffed-peppers","rec-couscous-salad","rec-veg-lasagne","rec-scrambled-eggs-toast","rec-soba-salad","rec-shakshuka","rec-frittata","rec-teriyaki-tofu"]` at App version `{"epoch":1,"revision":6}`
- New recipe saved: `platewright.recipes.search` `{"query":"omelette"}` → `[{"id":"rec-weeknight-omelette","title":"Weeknight omelette","revision":1}]` at App version `{"epoch":1,"revision":7}`
- Recipe edited: `platewright.recipes.get` `{"id":"rec-green-curry"}` → `{"id":"rec-green-curry","title":"Sweet potato green curry for Saturdays","revision":3,"revisions":3}` at App version `{"epoch":1,"revision":8}`
- Recipe archived: `platewright.recipes.get` `{"id":"rec-weeknight-omelette"}` → `{"id":"rec-weeknight-omelette","state":"archived","revision":1}` at App version `{"epoch":1,"revision":9}`
- Recipe restored: `platewright.recipes.get` `{"id":"rec-weeknight-omelette"}` → `{"id":"rec-weeknight-omelette","state":"active","revision":1}` at App version `{"epoch":1,"revision":10}`
- After a page reload: the restored recipe and the edited title: `browser reload` → `true`

## w3: Substitutions: preview a swap per person, save a variant

Workflow W3. Same steps asserted in tests/web-browser.cjs (W3 checks).

| # | Frame | Action | Expected | Observed |
| --- | --- | --- | --- | --- |
| 1 | [w3-01-swap-form.jpg](w3-01-swap-form.jpg) (viewport 1280x800, captured 1280x1933) | On the curry, “Swap ingredients”. | Each ingredient line that has an applicable rule, with “keep” and each substitute as a choice and the rule's note under it. | Green curry paste, Fish sauce, Cashews |
| 2 | [w3-02-preview.jpg](w3-02-preview.jpg) (viewport 1280x800, captured 1280x1933) | Fish sauce → Tamari, “Preview”. | Each person before → after; the preview writes nothing. | Sweet potato green curry for Saturdays (Tamari for Fish sauce) Nora OK → OK Evan OK → OK Eli OK → Unsafe Ada Disliked → Disliked |
| 3 | [w3-03-saved.jpg](w3-03-saved.jpg) (viewport 1280x800, captured 1280x1874) | Submit “Save as a variant”. | A new variant recording the base, its revision and the swap. | MCP: Green curry with tamari; Sweet potato green curry for Saturdays (Tamari for Fish sauce) |

Persisted state and versions:

- Variant saved: `platewright.recipes.search` `{"query":"tamari","limit":100}` → `[{"id":"rec-green-curry-with-tamari","title":"Green curry with tamari"},{"id":"rec-sweet-potato-green-curry-for-saturdays-tamari-for-fish-sauce","title":"Sweet potato green curry for Saturdays (Tamari for Fish sauce)"}]` at App version `{"epoch":1,"revision":11}`

## w2: Household needs: invalid window, add, end

Workflow W2. Same steps asserted in tests/web-browser.cjs (W2 checks).

| # | Frame | Action | Expected | Observed |
| --- | --- | --- | --- | --- |
| 1 | [w2-01-household.jpg](w2-01-household.jpg) (viewport 1280x800, captured 1280x800) | Household in the drawer (#/household). | Mealie's Members page: a page title and paragraph, then one table of the members with their portion factor and current needs. | 4 members |
| 2 | [w2-02-member.jpg](w2-02-member.jpg) (viewport 1280x800, captured 1280x1648) | Household (Mealie's Members table), select Evan (#/household/person-evan). | His page in the layout of Mealie's household settings: a page title, then a card of his dietary needs, each with its state, dates, note, history and actions; Add a need; a way back to all members. | Evan |
| 3 | [w2-03-invalid.jpg](w2-03-invalid.jpg) (viewport 1280x800, captured 1280x1648) | “Add a need”: dislike tag spicy, from 20 Nov until 10 Nov; submit. | The App refuses; its message is shown in words and nothing is written. | “The end date (Tue 10 Nov 2026) is before the start date (Fri 20 Nov 2026).” (data-code invalid_window); App version unchanged |
| 4 | [w2-04-saved.jpg](w2-04-saved.jpg) (viewport 1280x800, captured 1280x1829) | Until 30 Nov, submit. | The need is saved as scheduled from 20 Nov. | MCP: scheduled, 2026-11-20 to 2026-11-30 |
| 5 | [w2-05-end-confirm.jpg](w2-05-end-confirm.jpg) (viewport 1280x800, captured 1280x1829) | “End” on the new need. | A confirmation naming the person and the need: it stops applying from today and keeps its history. | End Evan’s need: dislikes spicy? |
| 6 | [w2-06-ended.jpg](w2-06-ended.jpg) (viewport 1280x800, captured 1280x1850) | “End it now”. | The need reads Ended, with its history. | MCP: ended; history created, ended |

Persisted state and versions:

- Need saved: `platewright.household.get` `{"id":"person-evan"}` → `[{"id":"con-0001","state":"scheduled","effective_from":"2026-11-20","expires_on":"2026-11-30"}]` at App version `{"epoch":1,"revision":12}`
- Need ended: `platewright.household.get` `{"id":"person-evan"}` → `{"id":"con-0001","state":"ended","history":["created","ended"]}` at App version `{"epoch":1,"revision":13}`

## w5: Shopping list and pantry: stale list, tick, exclude, add, remove, regenerate; stock update with a stale form

Workflow W5. Same steps asserted in tests/web-browser.cjs (W5 checks).

| # | Frame | Action | Expected | Observed |
| --- | --- | --- | --- | --- |
| 1 | [w5-01-lists.jpg](w5-01-lists.jpg) (viewport 1280x800, captured 1280x800) | Shopping Lists in the drawer (#/shopping-lists). | Mealie's lists overview: a page title, Create (New list), the current list as a row card with its window and counts. | ☑ For 9 Nov – 15 Nov 33 items still to buy · 36 lines · the plan changed since it was made |
| 2 | [w5-02-stale-list.jpg](w5-02-stale-list.jpg) (viewport 1280x800, captured 1280x3504) | Open the list (#/shopping-lists/current). | Mealie's list page: ‹ All Lists, the title, New list and Add item; a notice that the plan or pantry changed since it was made with Update the list; the Add item field; still to buy grouped by aisle (labels) with counts, each line as amount and food in bold with its dishes under it; the basket (checked items) folded; the meals the list was made from with their pictures. | The plan, pantry, recipes or profiles changed since this list was made. Update the list / Produce · 15, Bakery · 1, Dairy and eggs · 5, Grains and pulses · 1, Canned · 3, Sauces · 2, Baking · 2, Herbs and spices · 2, Added by hand · 2 |
| 3 | [w5-03-ticked.jpg](w5-03-ticked.jpg) (viewport 1280x800, captured 1280x800) | Tick the first line’s checkbox, open “In the basket” and select it. | The line moves to “In the basket”; it opens on its own page. | MCP: ticked |
| 4 | [w5-04-exclude-form.jpg](w5-04-exclude-form.jpg) (viewport 1280x800, captured 1280x800) | Select a line still to buy, “Not buying”, give a reason. | A form asking why. | Reason entered |
| 5 | [w5-05-excluded.jpg](w5-05-excluded.jpg) (viewport 1280x800, captured 1280x800) | “Leave it off”. | The line reads Excluded with the reason; “Buy it after all” puts it back. | MCP: excluded (“Still have some at work”) |
| 6 | [w5-06-add-form.jpg](w5-06-add-form.jpg) (viewport 1280x800, captured 1280x3612) | Type “Paper napkins” in the field at the top of the list, “Add…”. | The add form opens with the text typed; quantity and unit to choose. | Form prefilled |
| 7 | [w5-07-added.jpg](w5-07-added.jpg) (viewport 1280x800, captured 1280x800) | “Add”: Paper napkins, 1 each. | The item added by hand opens on its own page, with Edit and Remove. | The page shows “Paper napkins”; MCP: manual line, needed |
| 8 | [w5-08-regenerate-confirm.jpg](w5-08-regenerate-confirm.jpg) (viewport 1280x800, captured 1280x3612) | “Remove” the napkins (confirmed), then “Update the list” in the notice. | The napkins are gone; a confirmation to rebuild the list from the current plan and pantry. | MCP: no napkins line; confirmation shown |
| 9 | [w5-09-regenerated.jpg](w5-09-regenerated.jpg) (viewport 1280x800, captured 1280x3738) | “Update the list”. | The notice is gone; ticks and the exclusion are kept on lines still needed. | MCP: stale false, 39 lines, exclusion kept |
| 10 | [w5-10-pantry.jpg](w5-10-pantry.jpg) (viewport 1280x800, captured 1280x3034) | Pantry (#/pantry). | The layout of Mealie's Data Management Foods table: a page title, the “Pantry stock” header, Add item and the counts per freshness group, then one table (ingredient, quantity, use by, status, on hand ✓/✗, Used up) with a group row per freshness; rows past use-by and to use soon tinted. | 1 past use-by 4 use soon 21 fresh 11 no use-by date 3 used up |
| 11 | [w5-11-used-up-confirm.jpg](w5-11-used-up-confirm.jpg) (viewport 1280x800, captured 1280x3034) | “Used up” on the Firm tofu row. | A confirmation naming the item. | Mark Firm tofu used up? |
| 12 | [w5-12-used-up-stale.jpg](w5-12-used-up-stale.jpg) (viewport 1280x800, captured 1280x3034) | Meanwhile another connection sets the firm tofu to 300 g; “Mark used up”. | The confirmation says the tofu changed elsewhere and writes nothing. | “Firm tofu’s stock was changed elsewhere while this was open (now 300 g, use by 7 Nov 2026), so nothing was saved.”; MCP: tofu still in_stock, 300 g |
| 13 | [w5-13-used-up.jpg](w5-13-used-up.jpg) (viewport 1280x800, captured 1280x2992) | Refresh, “Used up” on the row again, “Mark used up”. | Firm tofu moves to Used up. | MCP: out, quantity 0 |
| 14 | [w5-14-stock-form.jpg](w5-14-stock-form.jpg) (viewport 1280x800, captured 1280x1119) | Pantry, Eggs, “Update stock”: 18. | The form with quantity, unit and use-by date. | Form filled |
| 15 | [w5-15-stock-stale.jpg](w5-15-stock-stale.jpg) (viewport 1280x800, captured 1280x1119) | Meanwhile another connection sets 9 limes; type 16 and submit “Save”. | The limes are not what the form edits: the page reads the eggs again, finds them unchanged and saves; the egg's page shows 16. | MCP: eggs 16 |
| 16 | [w5-16-refreshed.jpg](w5-16-refreshed.jpg) (viewport 1280x800, captured 1280x1119) | Back to the list, select Lime. | The independent change is shown. | Lime9Use by 9 Nov 2026 · 1 day leftUse soon✓Used up✎ |
| 17 | [w5-17-stock-saved.jpg](w5-17-stock-saved.jpg) (viewport 1280x800, captured 1280x1119) | Eggs, “Update stock” again: 18, “Save”; reload. | 18 eggs, with a new history row; still there after a reload. | MCP: 18 each, 15 history rows |

Persisted state and versions:

- Line ticked: `platewright.shopping.get` `{}` → `{"id":"sl-0002","state":"ticked"}` at App version `{"epoch":1,"revision":14}`
- Line left off: `platewright.shopping.get` `{}` → `{"id":"sl-0003","state":"excluded","reason":"Still have some at work"}` at App version `{"epoch":1,"revision":15}`
- Item added by hand: `platewright.shopping.get` `{}` → `[{"id":"sl-0037","state":"needed","kind":"manual"}]` at App version `{"epoch":1,"revision":16}`
- Item removed: `platewright.shopping.get` `{}` → `0` at App version `{"epoch":1,"revision":17}`
- List regenerated: `platewright.shopping.get` `{}` → `{"stale":false,"lines":39,"ticked":3,"excluded":["sl-0001","sl-0003"]}` at App version `{"epoch":1,"revision":18}`
- Independent MCP write to the same item while the confirmation is open (pantry: 300 g firm tofu): `platewright.pantry.set` → `{"id":"ing-tofu-firm","status":"committed"}` at App version `{"epoch":1,"revision":19}`
- Firm tofu marked used up from its row: `platewright.pantry.list` `{"include_out":true}` → `{"id":"pantry:ing-tofu-firm","state":"out","quantity":0}` at App version `{"epoch":1,"revision":20}`
- Independent MCP write to another item while the form is open (pantry: 9 limes): `platewright.pantry.set` → `{"id":"ing-lime","status":"committed"}` at App version `{"epoch":1,"revision":21}`
- Stock saved: `platewright.pantry.list` `{}` → `{"id":"pantry:ing-egg","quantity":18,"unit":"each","history_rows":15}` at App version `{"epoch":1,"revision":23}`
- After a page reload: the 18 eggs: `browser reload` → `true`

## events: Another member’s change (Infra event) seen after Refresh

Workflow Events. Same steps asserted in tests/web-browser.cjs (event check).

| # | Frame | Action | Expected | Observed |
| --- | --- | --- | --- | --- |
| 1 | [events-01-activity.jpg](events-01-activity.jpg) (viewport 1280x800, captured 1280x4729) | Infra applies a pantry.changed event by Eli; open Timeline (#/timeline). | Mealie's timeline: a page title, the filters, a line down the middle with the cards alternating on either side and the days on the line; Eli’s change at the top in words with who made it and the kind; every card about a recipe or a planned meal carries the recipe's picture. | Household timeline What other members of the household changed, newest first. What others changed, last 45 days Filter E |
| 2 | [events-02-activity-eli.jpg](events-02-activity-eli.jpg) (viewport 1280x800, captured 1280x2044) | Who: Eli. | Only Eli’s changes of the last 45 days. | 7 changes by Eli |

Persisted state and versions:

- Infra applies pantry.changed by Eli (2 l milk): `env.apply_event` → `{"event_id":"ev-evidence-1","status":"committed"}` at App version `{"epoch":1,"revision":24}`
- After a page reload: the timeline on its 45-day window, filtered to Eli: `browser reload` → `true`

## phone: Phone width (390 px)

Workflow Layout. Same steps asserted in tests/web-browser.cjs (overflow checks).

| # | Frame | Action | Expected | Observed |
| --- | --- | --- | --- | --- |
| 1 | [phone-01-week.jpg](phone-01-week.jpg) (viewport 390x844, captured 390x3285) | Meal plan at 390 x 844. | Mealie on a phone: the app bar (menu button, name, and search and Refresh as icon buttons), the drawer hidden behind the menu button and no bar at the bottom; one column of day cards. No horizontal page scroll. | horizontal overflow 0px |
| 2 | [phone-02-shopping.jpg](phone-02-shopping.jpg) (viewport 390x844, captured 390x4202) | Shopping list at 390 x 844. | The list page as a single column, grouped by aisle. No horizontal page scroll. | horizontal overflow 0px |
| 3 | [phone-03-recipes.jpg](phone-03-recipes.jpg) (viewport 390x844, captured 390x6000) | Recipes at 390 px. | Mealie's phone grid: one column of horizontal cards, the picture at the left; every page loaded. | horizontal overflow 0px |
| 4 | [phone-04-recipe.jpg](phone-04-recipe.jpg) (viewport 390x844, captured 390x2808) | Open the curry at 390 px. | The recipe as one column: the picture edge to edge, the title, the facts and Last Made, the round icon buttons on one row, the chips, ingredients, then the instruction cards; no sideways scroll. | horizontal overflow 0px |
| 5 | [phone-05-pantry.jpg](phone-05-pantry.jpg) (viewport 390x844, captured 390x4854) | Pantry at 390 px. | The drawing and title, counts per group, the search field, the table as stacked rows, tinted, “Used up” and the pencil on each row in stock. | 3 use soon 22 fresh 11 no use-by date 4 used up |
| 6 | [phone-06-drawer.jpg](phone-06-drawer.jpg) (viewport 390x844, captured 390x4854) | The menu button in the app bar. | Mealie's phone drawer over the page: the account holder, Create and every item. | ❦Recipes, ▦Meal Planner, ☑Shopping Lists, ◷Timeline, ▣Archived recipes, ▥Pantry, ☺Household |
| 7 | [phone-07-form.jpg](phone-07-form.jpg) (viewport 390x844, captured 390x1168) | Pantry, Eggs, “Update stock” at 390 px. | The form fits the screen. | Form open |

## restricted: Read-only Task profile (scenario): no write controls; a forged write is refused

Workflow Business-only access. Same steps asserted in tests/web-browser.cjs (restricted checks).

| # | Frame | Action | Expected | Observed |
| --- | --- | --- | --- | --- |
| 1 | [restricted-01-no-controls.jpg](restricted-01-no-controls.jpg) (viewport 1280x800, captured 1280x2479) | Host started with --profile scenario; next week, Saturday dinner. | The same reads, no Create, “Plan a meal”, “Change meal” or other write control; a forged write is refused by the Host. | 0 write controls; forged write HTTP 403 |

Persisted state and versions:

- A pantry.set request sent directly from the restricted page: `POST /api/call` → `{"http_status":403}`
