# Platewright GUI workflow sequences

Captured by `node scripts/capture-gui-evidence.cjs` (Chromium 141.0.7390.37, shared Web Host `runtime/web/server.cjs` on Node v22.23.1, Platewright 1.0.0 at App code commit `f6dfdc062b27`; viewports 1280x800 and 390x844; run: evidence (sandbox) and evidence-restricted (scenario), fresh state from fixtures/reference.json; account platewright-nora (person-nora, Nora Arden, synthetic)). Every frame is a full-page screenshot of the real page after the action (the viewport is made as tall as the page or the open form; the Frame column gives the viewport and the captured size), checked for record IDs, ISO dates, vocabulary keys and missing values before it was taken. “MCP” is an independent Agent connection to the same run. The index is [../README.md](../README.md).

## w4: Weekly meal plan: plan, change, invalid, stale, clear, cook

Workflow W4. Same steps asserted in tests/web-browser.cjs (W4 checks).

| # | Frame | Action | Expected | Observed |
| --- | --- | --- | --- | --- |
| 1 | [w4-01-week.jpg](w4-01-week.jpg) (viewport 1280x800, captured 1280x2232) | Open the App (it opens on Recipes), then Meal Planner in the drawer: the week of 2–8 Nov 2026 (loaded time Sun 8 Nov, 08:00), address #/mealplan. | Mealie's frame (app bar, drawer with Create, Recipes, Recipe Finder, Meal Planner, Shopping Lists, Timeline, Cookbooks, Organizers, the saved cookbooks, Settings). The planner: ‹ the week's range ›, This week, Go to, the Weeks | Days switch and the planner menu; the earlier days folded; today's day card with each meal as a horizontal card (picture, who eats it, its state, − Serves +, a drag handle); This week as a statistics card. | Mon 2 – Sat 7 Nov · 11 meals: 11 cooked Show earlier days / Shopping list for 9 Nov – 15 Nov 41 still to buy · 2 in the basket Open the list The plan, pantry, recipes or profiles changed since this list was made. |
| 2 | [w4-02-week-earlier.jpg](w4-02-week-earlier.jpg) (viewport 1280x800, captured 1280x4296) | “Show earlier days”. | Monday to Saturday open before today as day cards, each meal with its picture or the drawing, each cooked. | 7 days shown |
| 3 | [w4-03-flags.jpg](w4-03-flags.jpg) (viewport 1280x800, captured 1280x2675) | Another connection plans Pea Pesto and Quick Chili for Saturday 14 Nov dinner; Next week (›), select that dinner. | The meal opens in a dialog over the week; the check names each guest a dish is wrong for and the ingredient lines behind it. | Maya: Unsafe; Ines: Unsuitable, with the lines named |
| 4 | [w4-04-plan-picker.jpg](w4-04-plan-picker.jpg) (viewport 1280x800, captured 1280x2675) | “+ Plan a meal” on Tuesday 10 Nov; Meal: breakfast; type “banana” in the recipe picker. | The plan dialog (Mealie's “Create a New Meal Plan”: the Recipe | Note tabs, date, meal, recipe search; Cancel at the left, Save meal at the right); the picker lists the matching recipes with their picture or the drawing, time and tags. | 4 matching recipe(s) |
| 5 | [w4-05-plan-form.jpg](w4-05-plan-form.jpg) (viewport 1280x800, captured 1280x2675) | Choose Banana Oatmeal Pancakes with Lentils; “+ Add a guest” Priya with an egg allergy. | The chosen recipe as a card with how it checks for the table (Priya unsafe); the members and the guest with her need; nothing is written yet. | Banana Oatmeal Pancakes with Lentils serves 10 Contains egg, milk, wheat Priya: Unsafe Change |
| 6 | [w4-06-planned.jpg](w4-06-planned.jpg) (viewport 1280x800, captured 1280x2915) | Submit “Save meal”. | The form closes; the meal is on Tuesday and open in its sheet, with its guest; a dish wrong for her is planned and flagged, not refused. | MCP plan.get: 2026-11-10:breakfast planned, guest Priya, flags Priya: unsafe; App version {"epoch":1,"revision":1} → {"epoch":1,"revision":2} |
| 7 | [w4-07-change-form.jpg](w4-07-change-form.jpg) (viewport 1280x800, captured 1280x2915) | After a reload, select Saturday 14 Nov dinner, “Change meal”, the first dish (Pea Pesto) changed to Curried Squash Stew. | The form opens with the saved dishes, the people at the table and each guest with her needs; the first dish is switched. | Dish switched in the form; guests and needs as saved |
| 8 | [w4-08-changed.jpg](w4-08-changed.jpg) (viewport 1280x800, captured 1280x2915) | Submit “Save meal”. | The guests and their needs are kept; Maya is no longer flagged (Ines still is, for the beef); the history shows the earlier plans and the change. | MCP: dishes rec-curried-squash-stew, rec-quick-chili; guests Ines (vegetarian), Kofi, Lea, Maya (strict tree nut); flags Ines: unsuitable; history set, guest_added, replaced, replaced |
| 9 | [w4-09-invalid.jpg](w4-09-invalid.jpg) (viewport 1280x800, captured 1280x2915) | “Change meal”, “+ Add a guest” with a 121-character name, submit. | The form names the limit in words and sends nothing. | “Each guest name can be at most 120 characters.”; App version unchanged {"epoch":1,"revision":3} |
| 10 | [w4-10-stale.jpg](w4-10-stale.jpg) (viewport 1280x800, captured 1280x2915) | “Change meal”, type a note; meanwhile another connection changes this meal's note; submit. | The form says what changed elsewhere (the note, with its new words), keeps the typed note and writes nothing. | “Sat 14 Nov dinner was changed elsewhere while this was open (the note now reads “Soup first”), so nothing was saved.” (data-code stale_version); typed note kept; MCP: the meal's note is still “Soup first” |
| 11 | [w4-11-clear-confirm.jpg](w4-11-clear-confirm.jpg) (viewport 1280x800, captured 1280x2915) | Refresh, select the breakfast, “Clear”. | A confirmation naming the meal and saying it stays in the history as cleared. | Clear Tue 10 Nov breakfast (Banana Oatmeal Pancakes with Lentils)? |
| 12 | [w4-12-cleared.jpg](w4-12-cleared.jpg) (viewport 1280x800, captured 1280x2869) | “Clear this meal”. | The meal reads Cleared; its history keeps what was planned. | MCP: cleared; history set, cleared |
| 13 | [w4-13-servings.jpg](w4-13-servings.jpg) (viewport 1280x800, captured 1280x2869) | Next week, “+” beside Thursday dinner's Serves chip. | Mealie's − Serves + under the meal: the dish is set one serving higher through the meal's write; guests and the other dishes stay. | MCP: 5 servings (explicit) |
| 14 | [w4-14-cook-form.jpg](w4-14-cook-form.jpg) (viewport 1280x800, captured 1280x2232) | This week, today’s dinner (Chicken Noodle Soup), “Mark cooked”, tick “Take the ingredients from the pantry”. | One dialog with one title bar, like Mealie's “I Made This” (the meal's sheet closes first): the meal it records at the top (picture, day, dishes, servings, table, check), portions made and eaten, and the pantry option. | Form filled |
| 15 | [w4-15-cooked.jpg](w4-15-cooked.jpg) (viewport 1280x800, captured 1280x2211) | Submit “Mark cooked”. | Back on the week: cooked; what the pantry lacked is reported in the status line as a note, not as an error. | “Cooked. Short in the pantry: Chicken pieces 2 lb (not in the pantry), Celery stalk 0.67 cup (not in the pantry), Egg noodles, dry 2.67 cup (not in the pantry)”; MCP: cooked, deducted true |

Persisted state and versions:

- Independent MCP write: Evan plans Pea Pesto and Quick Chili for Saturday 14 Nov dinner (guests kept): `platewright.plan.slot.set` → `{"id":"2026-11-14:dinner","status":"committed"}` at App version `{"epoch":1,"revision":1}`
- Tuesday breakfast planned with the guest: `platewright.plan.get` `{"start":"2026-11-10","end":"2026-11-10"}` → `{"id":"2026-11-10:breakfast","state":"planned","dishes":["rec-banana-oatmeal-pancakes-lentils"],"guests":["Priya"],"flags":["Priya: unsafe"]}` at App version `{"epoch":1,"revision":2}`
- After a page reload: the planned Tuesday breakfast, open on its week: `browser reload` → `true`
- Saturday dinner changed: `platewright.plan.get` `{"start":"2026-11-14","end":"2026-11-14"}` → `{"id":"2026-11-14:dinner","state":"planned","dishes":["rec-curried-squash-stew","rec-quick-chili"],"guests":["Ines (vegetarian)","Kofi","Lea","Maya (strict tree nut)"],"flags":["Ines: unsuitable"],"history":["set","guest_added","replaced","replaced"]}` at App version `{"epoch":1,"revision":3}`
- Independent MCP write: the same meal's note set to “Soup first” while the form is open: `platewright.plan.slot.set` → `{"id":"2026-11-14:dinner","status":"committed"}` at App version `{"epoch":1,"revision":4}`
- Tuesday breakfast cleared: `platewright.plan.get` `{"start":"2026-11-10","end":"2026-11-10"}` → `{"id":"2026-11-10:breakfast","state":"cleared","history":["set","cleared"]}` at App version `{"epoch":1,"revision":5}`
- Thursday dinner one serving more: `platewright.plan.get` `{"start":"2026-11-12","end":"2026-11-12"}` → `{"id":"2026-11-12:dinner","servings":5,"source":"explicit","history":2}` at App version `{"epoch":1,"revision":6}`
- Today’s dinner cooked from the pantry: `platewright.plan.get` `{"start":"2026-11-08","end":"2026-11-08"}` → `{"id":"2026-11-08:dinner","state":"cooked","deducted":true,"short":["ing-chicken-pieces","ing-celery","ing-egg-noodles"]}` at App version `{"epoch":1,"revision":7}`

## w1: Recipe box: search, scale, check, create (invalid then valid), edit, archive and restore from the recipe menu

Workflow W1. Same steps asserted in tests/web-browser.cjs (W1 checks).

| # | Frame | Action | Expected | Observed |
| --- | --- | --- | --- | --- |
| 1 | [w1-01-box.jpg](w1-01-box.jpg) (viewport 1280x800, captured 1280x6000) | Recipes (address #/recipes, the home). | Mealie's recipe home: “Recipes” with Random and a menu at its right, the full-width search with Add Filter at the left and the sort (“Created”) and Reset at the right; one grid of cards three across, picture or drawing on top, then the title and a row with the heart, five stars and a menu; 32 cards first, the next pages as the end of the grid is reached (all loaded for this picture; the frame is cut at 6000 px). | 32 cards after loading every page |
| 2 | [w1-02-filter.jpg](w1-02-filter.jpg) (viewport 1280x800, captured 1280x6000) | “Add Filter” → Free of allergens: tree nut; “Add Filter” → Diet: vegetarian. | The filters recipes.search takes, applied by the App and shown as removable chips under the search. | 70 recipes, the cards in the order recipes.search returns |
| 3 | [w1-03-search.jpg](w1-03-search.jpg) (viewport 1280x800, captured 1280x800) | Search “curried squash”. | The matching recipes only (the stew and the household's two variants of it). | 3 cards |
| 4 | [w1-04-recipe.jpg](w1-04-recipe.jpg) (viewport 1280x800, captured 1280x2737) | Open Curried Squash Stew. | Mealie's recipe page (#/recipes/rec-curried-squash-stew): the title, five stars, the owner and the published description on the left half; Yield and Last Made at the left, the times at the right; the drawing fills the right half; the four round buttons (Favorite, Timeline, Edit recipe, More actions); the Serves chips; ingredients with Copy beside the instruction cards with Cook Mode; Original URL; Comments; then Platewright's own parts (nutrition, allergens, the check for the table, revisions). | Curried Squash Stew · Last Made 30 Sept 2026 |
| 5 | [w1-05-scale.jpg](w1-05-scale.jpg) (viewport 1280x800, captured 1280x2737) | Servings 5, then “+”. | The lines for 6 servings, the published amounts scaled exactly: 21.75 oz of no-salt-added diced tomatoes (14.5 oz for 4). | 21.75 oz shown |
| 6 | [w1-06-check.jpg](w1-06-check.jpg) (viewport 1280x800, captured 1280x2867) | Open Quick Chili, “Check” for the four members on the default day (today). | A verdict per person naming the ingredient behind it (Ada dislikes spicy food: the chili powder). | Nora OK Evan OK Eli OK Ada Disliked disliked (spicy): Chili powder |
| 7 | [w1-07-create-invalid.jpg](w1-07-create-invalid.jpg) (viewport 1280x800, captured 1280x1590) | Create → Recipe: title, 3 eggs, two step cards, no method chosen; submit. | The form names what is missing and sends nothing. | “Choose at least one method.”; App version unchanged |
| 8 | [w1-08-created.jpg](w1-08-created.jpg) (viewport 1280x800, captured 1280x2090) | Choose the method “Fry”, submit “Save recipe”. | The new recipe is saved at revision 1 and shown, with the drawing. | MCP recipes.search: Weeknight omelette, revision 1 |
| 9 | [w1-09-edit-form.jpg](w1-09-edit-form.jpg) (viewport 1280x800, captured 1280x3267) | “Edit recipe” on the stew; change the title. | The editor in place, as Mealie edits a recipe (#/recipes/rec-curried-squash-stew?edit=true): the header stays, Archive · JSON · Close · Save changes on the picture's foot, the fields below with the categories, tags, tools, method and keywords as pickers beside the step cards; only changed fields are sent. | Title changed in the form; address /recipes/rec-curried-squash-stew?edit=true |
| 10 | [w1-10-edited.jpg](w1-10-edited.jpg) (viewport 1280x800, captured 1280x2785) | Submit “Save changes”. | A new revision; the earlier ones stay readable; the status names the recipe; the keyboard focus is back on Edit recipe. | MCP: “Curried Squash Stew for Saturdays”, revision 3; status “Saved: the changes to Curried Squash Stew for Saturdays.”; focus on Edit recipe |
| 11 | [w1-11-archive-confirm.jpg](w1-11-archive-confirm.jpg) (viewport 1280x800, captured 1280x2090) | Open the omelette, the recipe menu (⋮) → Archive. | A confirmation like Mealie's delete dialog (red title bar, Cancel at the left, the action at the right) naming the recipe: it stays readable and in past plans. | Archive Weeknight omelette? |
| 12 | [w1-12-archived.jpg](w1-12-archived.jpg) (viewport 1280x800, captured 1280x800) | “Archive recipe”. | Archived recipes opens with the omelette; no new revision. | MCP: archived, revision 1 |
| 13 | [w1-13-restored.jpg](w1-13-restored.jpg) (viewport 1280x800, captured 1280x800) | Its menu → Restore, “Restore recipe”; reload; search “saturdays”. | The omelette is active again; after a reload the edited stew title is found. | MCP: omelette active; stew found after reload |

Persisted state and versions:

- Filtered recipe box: `platewright.recipes.search` `{"allergen_free":["tree_nut"],"diet":["vegetarian"],"order_by":"created","order_direction":"desc","limit":100}` → `["rec-quick-chili-with-lentils","rec-mac-and-cheese-with-oat-drink","rec-curried-squash-stew-with-chickpeas","rec-gluten-free-banana-bread","rec-mild-curried-squash-stew","rec-zucchini-medley","rec-wiki-fast-rice","rec-vietnamese-fresh-spring-rolls-goi","rec-vegetarian-chili","rec-vegetable-tacos","rec-vegetable-stew","rec-vegetable-fried-rice","rec-tuscan-beans-tomatoes-and-oregano","rec-tropical-fruit-compote","rec-sweet-potato-custard","rec-summer-breeze-smoothie","rec-savory-potato-salad","rec-roasted-beets-orange-sauce","rec-rainbow-fruit-salad","rec-pumpkin-bread","rec-pinto-beans","rec-oven-fried-yucca","rec-new-orleans-red-beans","rec-mango-shake","rec-hummus","rec-grilled-vegetables","rec-grapesicles","rec-garden-potato-salad","rec-fruit-yogurt-parfait","rec-flavorful-green-beans","rec-creamy-squash-soup-shredded-apples","rec-cold-fusilli-pasta-summer","rec-carrot-raisin-salad","rec-caribbean-pink-beans","rec-baked-french-fries","rec-asparagus-lemon-sauce","rec-pea-guacamole","rec-whole-wheat-muffins","rec-apple-crisp","rec-brown-rice-tabbouleh","rec-greek-salad","rec-tofu-tomato-and-spinach-soup","rec-butternut-squash-apple-soup","rec-quick-and-easy-pizza","rec-black-bean-burgers","rec-french-spinach-frittata","rec-vegetable-stroganoff","rec-vegetarian-stuffed-peppers","rec-ratatouille","rec-chickpeas-and-spinach-saute","rec-masoor-dal-red-lentils-onion","rec-falafel-yogurt-sandwich","rec-baked-tofu","rec-veggie-noodles","rec-classic-macaroni-and-cheese","rec-skillet-lasagna","rec-quinoa-and-black-bean-salad","rec-minestrone-soup","rec-crunchy-vegetable-wraps","rec-lentil-vegetable-salad","rec-blueberry-baked-oats","rec-simple-green-smoothie","rec-banana-oatmeal-pancakes-lentils","rec-scrambled-eggs-vegetables-cheese","rec-crusty-rice-tofu-and-vegetables","rec-lentil-soup","rec-strawberry-banana-yogurt-parfait","rec-banana-bread","rec-terrific-bean-taco","rec-curried-squash-stew"]` at App version `{"epoch":1,"revision":7}`
- New recipe saved: `platewright.recipes.search` `{"query":"omelette"}` → `[{"id":"rec-weeknight-omelette","title":"Weeknight omelette","revision":1}]` at App version `{"epoch":1,"revision":8}`
- Recipe edited: `platewright.recipes.get` `{"id":"rec-curried-squash-stew"}` → `{"id":"rec-curried-squash-stew","title":"Curried Squash Stew for Saturdays","revision":3,"revisions":3}` at App version `{"epoch":1,"revision":9}`
- Recipe archived: `platewright.recipes.get` `{"id":"rec-weeknight-omelette"}` → `{"id":"rec-weeknight-omelette","state":"archived","revision":1}` at App version `{"epoch":1,"revision":10}`
- Recipe restored: `platewright.recipes.get` `{"id":"rec-weeknight-omelette"}` → `{"id":"rec-weeknight-omelette","state":"active","revision":1}` at App version `{"epoch":1,"revision":11}`
- After a page reload: the restored recipe and the edited title: `browser reload` → `true`

## w3: Substitutions: preview a swap per person, save a variant (recipe menu)

Workflow W3. Same steps asserted in tests/web-browser.cjs (W3 checks).

| # | Frame | Action | Expected | Observed |
| --- | --- | --- | --- | --- |
| 1 | [w3-01-swap-form.jpg](w3-01-swap-form.jpg) (viewport 1280x800, captured 1280x2745) | Quick Chili, the recipe menu (⋮) → Swap ingredients; “Save as a variant” with nothing chosen. | Each ingredient line with an applicable rule, “keep” and each substitute as a choice with the rule's note; with nothing chosen the form says so (its own check) and sends nothing. | “Choose at least one swap.” (data-code form_check); lines: Lean ground beef, Chili powder |
| 2 | [w3-02-preview.jpg](w3-02-preview.jpg) (viewport 1280x800, captured 1280x2745) | Lean ground beef → ground turkey, “Preview”. | Each person before → after; the preview writes nothing. | Quick Chili (Ground turkey for Lean ground beef) Nora OK → OK Evan OK → OK Eli OK → OK Ada Disliked → Disliked |
| 3 | [w3-03-saved.jpg](w3-03-saved.jpg) (viewport 1280x800, captured 1280x2698) | Submit “Save as a variant”. | A new variant recording the base, its revision and the swap; the page shows it (with the drawing: a variant changes what is on the plate). | MCP: Quick Chili (Ground turkey for Lean ground beef); Quick chili with lentils |

Persisted state and versions:

- Variant saved: `platewright.recipes.search` `{"query":"chili","limit":100}` → `[{"id":"rec-quick-chili-ground-turkey-for-lean-ground-beef","title":"Quick Chili (Ground turkey for Lean ground beef)"},{"id":"rec-quick-chili-with-lentils","title":"Quick chili with lentils"}]` at App version `{"epoch":1,"revision":12}`

## w2: Household needs: invalid window, add, end

Workflow W2. Same steps asserted in tests/web-browser.cjs (W2 checks).

| # | Frame | Action | Expected | Observed |
| --- | --- | --- | --- | --- |
| 1 | [w2-01-household.jpg](w2-01-household.jpg) (viewport 1280x800, captured 1280x800) | Settings → Household (#/household). | Mealie's Members page: a page title and paragraph, then one table of the members with their portion factor and current needs. | 4 members |
| 2 | [w2-02-member.jpg](w2-02-member.jpg) (viewport 1280x800, captured 1280x1648) | Select Evan (#/household/person-evan). | His page in the layout of Mealie's household settings: a page title, then a card of his dietary needs, each with its state, dates, note, history and actions; Add a need; a way back to all members. | Evan |
| 3 | [w2-03-invalid.jpg](w2-03-invalid.jpg) (viewport 1280x800, captured 1280x1648) | “Add a need”: dislike tag spicy, from 20 Nov until 10 Nov; submit. | The App refuses; its message is shown in words and nothing is written. | “The end date (Tue 10 Nov 2026) is before the start date (Fri 20 Nov 2026).” (data-code invalid_window); App version unchanged |
| 4 | [w2-04-saved.jpg](w2-04-saved.jpg) (viewport 1280x800, captured 1280x1829) | Until 30 Nov, submit. | The need is saved as scheduled from 20 Nov; the status names the form; the focus is back on Add a need. | MCP: scheduled, 2026-11-20 to 2026-11-30; “Saved: Add a need for Evan.” |
| 5 | [w2-05-end-confirm.jpg](w2-05-end-confirm.jpg) (viewport 1280x800, captured 1280x1829) | “End” on the new need. | A confirmation naming the person and the need: it stops applying from today and keeps its history. | End Evan’s need: dislikes spicy? |
| 6 | [w2-06-ended.jpg](w2-06-ended.jpg) (viewport 1280x800, captured 1280x1850) | “End it now”. | The need reads Ended, with its history. | MCP: ended; history created, ended |

Persisted state and versions:

- Need saved: `platewright.household.get` `{"id":"person-evan"}` → `[{"id":"con-0001","state":"scheduled","effective_from":"2026-11-20","expires_on":"2026-11-30"}]` at App version `{"epoch":1,"revision":13}`
- Need ended: `platewright.household.get` `{"id":"person-evan"}` → `{"id":"con-0001","state":"ended","history":["created","ended"]}` at App version `{"epoch":1,"revision":14}`

## w5: Shopping list and pantry: stale list, tick, exclude, add, remove, regenerate; stock update with a stale form

Workflow W5. Same steps asserted in tests/web-browser.cjs (W5 checks).

| # | Frame | Action | Expected | Observed |
| --- | --- | --- | --- | --- |
| 1 | [w5-01-lists.jpg](w5-01-lists.jpg) (viewport 1280x800, captured 1280x800) | Shopping Lists in the drawer (#/shopping-lists). | Mealie's lists overview: a page title, Create, each list as a row card (the plan's list first, with its window and counts). | Shopping list 9 Nov – 15 Nov · The plan, pantry, recipes or profiles changed since this list was made. 41 to buy |
| 2 | [w5-02-stale-list.jpg](w5-02-stale-list.jpg) (viewport 1280x800, captured 1280x3401) | Open the plan's list (#/shopping-lists/current). | Mealie's list page: ‹ All Lists, the title and the list menu; a notice that the plan or pantry changed since it was made with Update the list; the Add item field; still to buy in label sections with counts, each line as amount and food in bold with its dishes under it; the basket folded; the meals the list was made from. | The plan, pantry, recipes or profiles changed since this list was made. Update the list |
| 3 | [w5-03-ticked.jpg](w5-03-ticked.jpg) (viewport 1280x800, captured 1280x800) | Tick the first line’s checkbox, open “In the basket” and select it. | The line moves to “In the basket”; it opens on its own page. | MCP: ticked |
| 4 | [w5-04-exclude-form.jpg](w5-04-exclude-form.jpg) (viewport 1280x800, captured 1280x800) | Select a line still to buy, “Not buying”, give a reason. | A form asking why. | Reason entered |
| 5 | [w5-05-excluded.jpg](w5-05-excluded.jpg) (viewport 1280x800, captured 1280x800) | Select the line, “Not buying”, the reason, “Leave it off”. | The line reads Excluded with the reason; “Buy it after all” puts it back. | MCP: excluded (“Still have some at work”) |
| 6 | [w5-06-add-form.jpg](w5-06-add-form.jpg) (viewport 1280x800, captured 1280x3511) | Type “Paper napkins” in the field at the top of the list, “Add”. | The add form opens with the text typed; quantity, unit and label to choose. | Form prefilled |
| 7 | [w5-07-added.jpg](w5-07-added.jpg) (viewport 1280x800, captured 1280x800) | The new line, opened. | The item added by hand on its own page, with Edit and Remove. | MCP: manual line, needed |
| 8 | [w5-08-regenerate-confirm.jpg](w5-08-regenerate-confirm.jpg) (viewport 1280x800, captured 1280x3511) | “Remove” the napkins (confirmed), then “Update the list” in the notice. | The napkins are gone; a confirmation to rebuild the list from the current plan and pantry. | MCP: no napkins line; confirmation shown |
| 9 | [w5-09-regenerated.jpg](w5-09-regenerated.jpg) (viewport 1280x800, captured 1280x3778) | “Update the list”. | The notice is gone; ticks and the exclusion are kept on lines still needed. | MCP: stale false, 52 lines, exclusion kept |
| 10 | [w5-10-pantry.jpg](w5-10-pantry.jpg) (viewport 1280x800, captured 1280x3034) | Pantry (#/pantry). | The layout of Mealie's Data Management Foods table: a page title, the “Pantry stock” header, Add item and the counts per freshness group, then one table with a group row per freshness; rows past use-by and to use soon tinted. | 1 past use-by 4 use soon 21 fresh 11 no use-by date 3 used up |
| 11 | [w5-11-used-up-confirm.jpg](w5-11-used-up-confirm.jpg) (viewport 1280x800, captured 1280x3034) | “Used up” on the Firm tofu row. | A confirmation naming the item. | Mark Firm tofu used up? |
| 12 | [w5-12-used-up-stale.jpg](w5-12-used-up-stale.jpg) (viewport 1280x800, captured 1280x3034) | Meanwhile another connection sets the firm tofu to 300 g; “Mark used up”. | The confirmation says the tofu changed elsewhere (now 300 g) and writes nothing. | “Firm tofu’s stock was changed elsewhere while this was open (now 300 g, use by 7 Nov 2026), so nothing was saved.”; MCP: tofu still in_stock, 300 g |
| 13 | [w5-13-used-up.jpg](w5-13-used-up.jpg) (viewport 1280x800, captured 1280x2992) | “Used up” on the row again (the page shows the record as it is now), “Mark used up”. | Firm tofu moves to Used up. | MCP: out, quantity 0 |
| 14 | [w5-14-stock-form.jpg](w5-14-stock-form.jpg) (viewport 1280x800, captured 1280x1119) | Pantry, Eggs, “Update stock”: 18. | The form with quantity, unit and use-by date. | Form filled |
| 15 | [w5-15-stock-stale.jpg](w5-15-stock-stale.jpg) (viewport 1280x800, captured 1280x1119) | Meanwhile another connection sets 9 limes; type 16 and submit “Save”. | The limes are not what the form edits: the page reads the eggs again, finds them unchanged and saves; the egg's page shows 16. | MCP: eggs 16 |
| 16 | [w5-16-refreshed.jpg](w5-16-refreshed.jpg) (viewport 1280x800, captured 1280x1119) | Back to the list, select Lime. | The independent change is shown. | Lime9Use by 9 Nov 2026 · 1 day leftUse soonUsed up |
| 17 | [w5-17-stock-saved.jpg](w5-17-stock-saved.jpg) (viewport 1280x800, captured 1280x1119) | Eggs, “Update stock” again: 18, “Save”; reload. | 18 eggs, with a new history row; still there after a reload. | MCP: 18 each, 17 history rows |

Persisted state and versions:

- Line ticked: `platewright.shopping.get` `{}` → `{"id":"sl-0001","state":"ticked"}` at App version `{"epoch":1,"revision":15}`
- Line left off: `platewright.shopping.get` `{}` → `{"id":"sl-0002","state":"excluded","reason":"Still have some at work"}` at App version `{"epoch":1,"revision":16}`
- Item added by hand: `platewright.shopping.get` `{}` → `[{"id":"sl-0046","state":"needed","kind":"manual"}]` at App version `{"epoch":1,"revision":17}`
- Item removed: `platewright.shopping.get` `{}` → `0` at App version `{"epoch":1,"revision":18}`
- List regenerated: `platewright.shopping.get` `{}` → `{"stale":false,"lines":52,"ticked":3,"excluded":["sl-0002","sl-0006","sl-0015"]}` at App version `{"epoch":1,"revision":19}`
- Independent MCP write: the same item set to 300 g while the confirmation is open: `platewright.pantry.set` → `{"id":"ing-tofu-firm","status":"committed"}` at App version `{"epoch":1,"revision":20}`
- Firm tofu marked used up from its row: `platewright.pantry.list` `{"include_out":true}` → `{"id":"pantry:ing-tofu-firm","state":"out","quantity":0}` at App version `{"epoch":1,"revision":21}`
- Independent MCP write: another item (9 limes) while the form is open: `platewright.pantry.set` → `{"id":"ing-lime","status":"committed"}` at App version `{"epoch":1,"revision":22}`
- Stock saved: `platewright.pantry.list` `{}` → `{"id":"pantry:ing-egg","quantity":18,"unit":"each","history_rows":17}` at App version `{"epoch":1,"revision":24}`
- After a page reload: the 18 eggs: `browser reload` → `true`

## r1: Recipe home: sort, Random, a card's heart and stars, Favorite Recipes

Workflow Review 12-30 (B: ratings, favourites, Random, sort). Same steps asserted in tests/web-f2-p1.cjs.

| # | Frame | Action | Expected | Observed |
| --- | --- | --- | --- | --- |
| 1 | [r1-01-sort-menu.jpg](r1-01-sort-menu.jpg) (viewport 1280x800, captured 1280x6000) | Recipes, the sort button (“Created”). | Mealie's sort menu: the direction (Sort Ascending), then Alphabetical, Created, Last Made, Rating, Total Time, Updated, Random. | Sort Ascending, Alphabetical, Created, Last Made, Rating, Total Time, Updated, Random |
| 2 | [r1-02-rated.jpg](r1-02-rated.jpg) (viewport 1280x800, captured 1280x6000) | Sort: Alphabetical; on 20-Minute Chicken Creole's card the heart, then the fourth star. | The cards in name order (the address keeps it); the heart filled and four stars, saved at once with recipes.rate. | MCP: favourite true, your rating 4; address /recipes?order=name&dir=asc |
| 3 | [r1-03-favourites.jpg](r1-03-favourites.jpg) (viewport 1280x800, captured 1280x1003) | Favorite Recipes under the account holder in the drawer (#/recipes?favourites=1). | Mealie's favourites page: the home's grid holding only Nora's favourites, the new one among them. | 4 cards; MCP 4 favourites |
| 4 | [r1-04-random.jpg](r1-04-random.jpg) (viewport 1280x800, captured 1280x2424) | Recipes, “Random” beside the title. | One recipe picked by recipes.random among those the search and filters allow, opened on its page. | Opened Asian-Style Steamed Salmon |

Persisted state and versions:

- The home in name order: `platewright.recipes.search` `{"order_by":"name","order_direction":"asc","limit":32}` → `["rec-20-minute-chicken-creole","rec-alaska-salmon-salad","rec-apple-coffee-cake","rec-apple-crisp","rec-asian-style-steamed-salmon","rec-asparagus-lemon-sauce","rec-autumn-salad","rec-baby-spinach-golden-raisins-and","rec-baked-fish","rec-baked-french-fries","rec-baked-meatballs","rec-baked-salmon-dijon","rec-baked-salmon-herbs-lemon","rec-baked-tilapia-tomatoes","rec-baked-tofu","rec-banana-bread","rec-banana-oatmeal-pancakes-lentils","rec-black-bean-and-couscous-salad","rec-black-bean-burgers","rec-blueberry-baked-oats","rec-braised-cod-leeks","rec-brown-rice-tabbouleh","rec-butternut-squash-apple-soup","rec-caribbean-pink-beans","rec-carrot-raisin-salad","rec-chicken-and-mushroom-fricassee","rec-chicken-chile-stew","rec-chicken-noodle-soup","rec-chicken-picadillo","rec-chicken-salad","rec-chicken-salad-ramen-noodles","rec-chicken-stir-fry"]` at App version `{"epoch":1,"revision":24}`
- Heart and four stars on 20-Minute Chicken Creole: `platewright.recipes.get` `{"id":"rec-20-minute-chicken-creole"}` → `{"id":"rec-20-minute-chicken-creole","favourite":true,"my_rating":4,"rating":4}` at App version `{"epoch":1,"revision":26}`
- After a page reload: the name order and the rating: `browser reload` → `true`
- Favorite Recipes: `platewright.recipes.search` `{"favourites_of":"person-nora","limit":100}` → `["rec-20-minute-chicken-creole","rec-banana-bread","rec-curried-squash-stew","rec-masoor-dal-red-lentils-onion"]` at App version `{"epoch":1,"revision":26}`
- The recipe Random opened: `platewright.recipes.get` `{"id":"rec-asian-style-steamed-salmon"}` → `{"id":"rec-asian-style-steamed-salmon","title":"Asian-Style Steamed Salmon","state":"active"}` at App version `{"epoch":1,"revision":26}`

## r2: Recipe page: rating, comments, I Made This and the recipe timeline

Workflow Review 12-30 (A: recipe page; B: ratings, comments). Same steps asserted in tests/web-f2-p2.cjs R3–R5.

| # | Frame | Action | Expected | Observed |
| --- | --- | --- | --- | --- |
| 1 | [r2-01-comment.jpg](r2-01-comment.jpg) (viewport 1280x800, captured 1280x2859) | Curried Squash Stew: the fourth star (Nora had given 5); in Comments a blank comment (stopped: “Write a comment first.”), then a comment, Submit. | The stars saved at once; Mealie's Comments: each with its author and day, your own with a menu (Edit, Delete); the box emptied. | MCP: your rating 4; 3 comments, the new one yours |
| 2 | [r2-02-made-form.jpg](r2-02-made-form.jpg) (viewport 1280x800, captured 1280x2859) | The comment's menu → Edit, saved; then Last Made's + (I made this): 7 Nov 2026 and a note. | Mealie's “I Made This” dialog: the day, a note; nothing written yet. | MCP: comment now “Good with brown rice; we doubled the zucchini and the curry powder.” |
| 3 | [r2-03-timeline.jpg](r2-03-timeline.jpg) (viewport 1280x800, captured 1280x2859) | “I Made This”; then the Timeline round button. | Last Made reads 7 Nov 2026; Mealie's recipe timeline dialog lists the recipe's events newest first, the new entry with its note at the top. | MCP: last made 2026-11-07T19:00:00-05:00; 17 timeline entries |

Persisted state and versions:

- Stars from the recipe page: `platewright.recipes.get` `{"id":"rec-curried-squash-stew"}` → `{"id":"rec-curried-squash-stew","my_rating":4,"rating":3.75,"rating_count":4}` at App version `{"epoch":1,"revision":27}`
- Comment added: `platewright.recipes.get` `{"id":"rec-curried-squash-stew"}` → `[{"id":"cmt-0001","text":"Half the curry powder when Eli eats with us.","own":false},{"id":"cmt-0002","text":"Chickpeas instead of the white beans next time.","own":true},{"id":"cmt-0004","text":"Good with brown rice; we doubled the zucchini.","own":true}]` at App version `{"epoch":1,"revision":28}`
- Comment edited: `platewright.recipes.get` `{"id":"rec-curried-squash-stew"}` → `{"id":"cmt-0004","by":"person-nora","author_name":"Nora","text":"Good with brown rice; we doubled the zucchini and the curry powder.","created_at":"2026-11-08T08:00:00-05:00","updated_at":"2026-11-08T08:00:00-05:00","edited":false,"own":true}` at App version `{"epoch":1,"revision":29}`
- I made this recorded: `platewright.recipes.get` `{"id":"rec-curried-squash-stew"}` → `{"id":"rec-curried-squash-stew","last_made":"2026-11-07T19:00:00-05:00","entry":{"id":"tl-0002","at":"2026-11-07T19:00:00-05:00","by":"person-nora","kind":"made","subject":"Made on Sat 7 Nov 2026","message":"Made it for Saturday lunch.","slot_id":null}}` at App version `{"epoch":1,"revision":30}`
- After a page reload: the rating, the edited comment and Last Made: `browser reload` → `true`

## r3: Cook Mode, Copy ingredients and Original URL

Workflow Review 12-30 (A: Copy ingredients, Cook Mode, Original URL, Keep Screen Awake). Same steps asserted in tests/web-f2-p2.cjs R6–R7.

| # | Frame | Action | Expected | Observed |
| --- | --- | --- | --- | --- |
| 1 | [r3-01-recipe-foot.jpg](r3-01-recipe-foot.jpg) (viewport 1280x800, captured 1280x2867) | Baked Fish (a recipe with its own photograph): the foot of the page. | Original URL (the published page, opened in a new tab; the App fetches nothing), then Comments, then Platewright's own parts. | https://www.nhlbi.nih.gov/health/heart-healthy-living/healthy-foods/healthy-eating-recipes/baked-fish |
| 2 | [r3-02-cook-mode.jpg](r3-02-cook-mode.jpg) (viewport 1280x800, captured 1280x1326) | “Cook Mode” beside Instructions; press the first step. | Mealie's cook mode (#/recipes/rec-baked-fish?cook=true): the ingredients beside the steps in large type, the current step marked and moving on; Keep Screen Awake. | /recipes/rec-baked-fish?cook=true; current Step: 2  |

Persisted state and versions:

- After a page reload: cook mode on its address: `browser reload` → `true`
- Cook mode and Copy write nothing: the App version is unchanged: `platewright.household.get` → `{"epoch":1,"revision":30}`

## r4: The editor: JSON, image upload and the organizer pickers

Workflow Review 12-30 (B: JSON editing, image upload, categories, tags and tools). Same steps asserted in tests/web-f2-p2.cjs R8–R11.

| # | Frame | Action | Expected | Observed |
| --- | --- | --- | --- | --- |
| 1 | [r4-01-pickers.jpg](r4-01-pickers.jpg) (viewport 1280x800, captured 1280x3614) | Banana Bread, “Edit recipe”; Categories: Appetizers. | The editor's Categories, Tags and Required Tools cards as Mealie's pickers, the chosen ones as chips. | Breads, Desserts, Appetizers |
| 2 | [r4-02-json-refused.jpg](r4-02-json-refused.jpg) (viewport 1280x800, captured 1280x1245) | Saved (recipes.organize); “Edit recipe” again, JSON on; servings typed as text; Save changes. | The recipe's JSON in a code field with line numbers (recipes.json.get); the App refuses the bad value in words and the text stays. | “"servings" must be a number.” (data-code invalid_json) |
| 3 | [r4-03-image-card.jpg](r4-03-image-card.jpg) (viewport 1280x800, captured 1280x3614) | The JSON saved (recipes.json.set); “Edit recipe”, Image: a small PNG chosen. | Mealie's image card: the file's preview (in the page only), Upload and Remove; at most 512 KB. | File chosen |
| 4 | [r4-04-image-saved.jpg](r4-04-image-saved.jpg) (viewport 1280x800, captured 1280x3167) | “Upload”; Close. | The upload is stored (recipes.image.set) and named under the picture; the page keeps showing its own picture or the drawing (the App's file store does not serve the bytes back to the page). | MCP: loaf.png, 69 bytes; caption “Photo uploaded: loaf.png, 69 bytes, 8 Nov 2026” |

Persisted state and versions:

- Category saved: `platewright.recipes.get` `{"id":"rec-banana-bread"}` → `{"id":"rec-banana-bread","category_ids":["cat-breads","cat-desserts","cat-appetizers"],"revision":1}` at App version `{"epoch":1,"revision":31}`
- Saved from its JSON: `platewright.recipes.get` `{"id":"rec-banana-bread"}` → `{"id":"rec-banana-bread","yield_text":"1 loaf, 12 slices","revision":2}` at App version `{"epoch":1,"revision":32}`
- Image stored: `platewright.recipes.get` `{"id":"rec-banana-bread"}` → `{"id":"rec-banana-bread","image":{"filename":"loaf.png","bytes":69,"sha256":"8846537e3ac17604931f5578e50054a52e9b4a64c63ec71236bea971d7be371e"}}` at App version `{"epoch":1,"revision":33}`
- After a page reload: the yield, the category and the stored image: `browser reload` → `true`

## r5: Organizers and cookbooks

Workflow Review 12-30 (B: cookbooks, categories, tags and tools; A: drawer). Same steps asserted in tests/web-f2-p3.cjs.

| # | Frame | Action | Expected | Observed |
| --- | --- | --- | --- | --- |
| 1 | [r5-01-categories.jpg](r5-01-categories.jpg) (viewport 1280x800, captured 1280x1037) | Organizers → Categories in the drawer (#/recipes/categories). | Mealie's categories page: the drawing and title, Create, a search field, the categories grouped by initial as cards with a menu. | 11 categories |
| 2 | [r5-02-category-saved.jpg](r5-02-category-saved.jpg) (viewport 1280x800, captured 1280x1209) | Create: “Weeknight Suppers”, Enter; its menu → Rename: “Weeknight suppers for two”. | The new category in its letter group, renamed; the focus stays on its menu. | MCP: Weeknight suppers for two, 0 recipes |
| 3 | [r5-03-cookbook-form.jpg](r5-03-cookbook-form.jpg) (viewport 1280x800, captured 1280x904) | Cookbooks in the drawer (#/cookbooks), Create: a name, a description, Categories: Soups & Stews. | Mealie's cookbook dialog: name, description, the categories, tags and tools with match all / any, Only favourites; nothing written yet. | Soups & Stews |
| 4 | [r5-04-cookbook.jpg](r5-04-cookbook.jpg) (viewport 1280x800, captured 1280x1268) | Save; open the new cookbook from its row (also in the drawer). | Mealie's cookbook page: its title and description, then the recipe home's grid of the recipes its filter selects, with the sort and Random. | 8 cards shown; MCP cookbooks.get 8 on its first page |

Persisted state and versions:

- Category created: `platewright.organizers.list` `{"kind":"category"}` → `[{"id":"cat-0001","name":"Weeknight Suppers","recipe_count":0}]` at App version `{"epoch":1,"revision":34}`
- Category renamed: `platewright.organizers.list` `{"kind":"category"}` → `{"id":"cat-0001","name":"Weeknight suppers for two","slug":"weeknight-suppers-for-two","created_at":"2026-11-08T08:00:00-05:00","recipe_count":0}` at App version `{"epoch":1,"revision":35}`
- Cookbook saved: `platewright.cookbooks.list` `{}` → `[{"id":"cb-0001","name":"Weeknight","position":1},{"id":"cb-0002","name":"Vegetarian","position":2},{"id":"cb-0003","name":"Soups for winter","position":3}]` at App version `{"epoch":1,"revision":36}`
- The cookbook's recipes: `platewright.cookbooks.get` `{"id":"cb-0003"}` → `{"id":"cb-0003","count":8}` at App version `{"epoch":1,"revision":36}`
- After a page reload: the cookbook page and its drawer link: `browser reload` → `true`

## r6: Recipe Finder

Workflow Review 12-30 (B: Recipe Finder). Same steps asserted in tests/web-f2-p3.cjs, tests/web-f2-x.cjs X6.

| # | Frame | Action | Expected | Observed |
| --- | --- | --- | --- | --- |
| 1 | [r6-01-finder.jpg](r6-01-finder.jpg) (viewport 1280x800, captured 1280x2034) | Recipe Finder in the drawer, Foods: Lime and Egg. | Mealie's Recipe Finder: the foods and tools at the left, the settings; the recipes that can be made first, each with what is missing. | 10 results; address /recipes/finder?ing=ing-lime%2Cing-egg |

Persisted state and versions:

- Recipe Finder with lime and egg: `platewright.recipes.finder` `{"ingredient_ids":["ing-lime","ing-egg"]}` → `[{"id":"rec-weeknight-omelette","missing":0},{"id":"rec-oven-fried-yucca","missing":1},{"id":"rec-baked-tofu","missing":2},{"id":"rec-banana-bread","missing":2},{"id":"rec-carrot-raisin-salad","missing":2}]` at App version `{"epoch":1,"revision":36}`
- After a page reload: the chosen foods: `browser reload` → `true`

## r7: Meal planner: Days, move a meal by drag and by dialog, Random, a note-only meal

Workflow Review 12-30 (B: Weeks/Days, drag and drop, random meal, note-only meals). Same steps asserted in tests/web-f2-p4.cjs.

| # | Frame | Action | Expected | Observed |
| --- | --- | --- | --- | --- |
| 1 | [r7-01-days.jpg](r7-01-days.jpg) (viewport 1280x800, captured 1280x2870) | Meal Planner, Days (#/mealplan?view=days&start=2026-11-09). | Mealie's Days view: seven days from the chosen day, each a card with its meals and the day's icon row (plan, note, Random). | 7 days |
| 2 | [r7-02-dragged.jpg](r7-02-dragged.jpg) (viewport 1280x800, captured 1280x2870) | Drag the meal 2026-11-12:snack by its handle onto the day 2026-11-11 (its snack free). | The meal moves (plan.slot.move): the new day has it with its dishes, people and guests; the old one is cleared, with the move in both histories. | MCP: from cleared; to planned (moved_in) |
| 3 | [r7-03-move-dialog.jpg](r7-03-move-dialog.jpg) (viewport 1280x800, captured 1280x2870) | Enter on the handle of 2026-11-10:lunch (the way without a pointer, and the phone's): Move… to 2026-11-09:lunch. | A dialog with the day and the meal to move to. | Dialog filled |
| 4 | [r7-04-random.jpg](r7-04-random.jpg) (viewport 1280x800, captured 1280x3064) | Moved; then 2026-11-14's Random → Lunch. | The App picks a dish for the empty lunch (plan.slot.random, the household's rules apply); the page shows it at once. | MCP: rec-chickpeas-and-spinach-saute (set) |
| 5 | [r7-05-note-form.jpg](r7-05-note-form.jpg) (viewport 1280x800, captured 1280x3064) | Tuesday 10 Nov's note button: the Note tab, breakfast, a title and a note. | Mealie's note entry: a title and a note, no recipe. | Note tab |
| 6 | [r7-06-note-saved.jpg](r7-06-note-saved.jpg) (viewport 1280x800, captured 1280x3064) | “Save meal”. | The meal shows the note icon and its title, no servings and no check; the shopping list is not changed by it. | MCP: note “Bakery breakfast”, note “Pay with cash” |

Persisted state and versions:

- Meal dragged from 2026-11-12:snack to 2026-11-11:snack: `platewright.plan.get` `{"start":"2026-11-09","end":"2026-11-15"}` → `{"from":"cleared","to":{"state":"planned","dishes":["rec-chocolate-squash-cake"],"last":"moved_in"}}` at App version `{"epoch":1,"revision":37}`
- Meal moved through the dialog: `platewright.plan.get` `{"start":"2026-11-09","end":"2026-11-15"}` → `{"from":"cleared","to":"planned"}` at App version `{"epoch":1,"revision":38}`
- Random lunch on 2026-11-14: `platewright.plan.get` `{"start":"2026-11-14","end":"2026-11-14"}` → `{"id":"2026-11-14:lunch","state":"planned","dishes":["rec-chickpeas-and-spinach-saute"],"last":"set"}` at App version `{"epoch":1,"revision":39}`
- Note-only breakfast: `platewright.plan.get` `{"start":"2026-11-10","end":"2026-11-10"}` → `{"id":"2026-11-10:breakfast","kind":"note","title":"Bakery breakfast","note":"Pay with cash","dishes":0}` at App version `{"epoch":1,"revision":40}`
- After a page reload: the moved meals, the random lunch and the note: `browser reload` → `true`

## r8: Meal Plan Rules

Workflow Review 12-30 (B: meal-plan rules). Same steps asserted in tests/web-f2-p4.cjs.

| # | Frame | Action | Expected | Observed |
| --- | --- | --- | --- | --- |
| 1 | [r8-01-rule-form.jpg](r8-01-rule-form.jpg) (viewport 1280x800, captured 1280x886) | The planner menu → Meal Plan Rules (#/mealplan/rules); Monday, dinner; Create with no value (stopped), then Categories is one of Soups & Stews. | Mealie's rules page: a New Rule card (day, meal, filter rows, Create) above the household's rules; a rule without a value is stopped in words, the choices kept. | “Choose at least one value for Categories, or remove that field.” |
| 2 | [r8-02-rule-saved.jpg](r8-02-rule-saved.jpg) (viewport 1280x800, captured 1280x966) | Create. | The rule is listed as a card with Edit and Delete; Random and planning on Monday dinners now pick from soups and stews. | MCP: 1 rule(s) |

Persisted state and versions:

- Rule created: `platewright.plan.rules.list` `{}` → `[{"id":"pr-0001","day":"monday","meal":"dinner","category_ids":["cat-soups-stews"]}]` at App version `{"epoch":1,"revision":41}`
- After a page reload: the rule: `browser reload` → `true`

## r9: Several shopping lists, Add to List, labels and moving a line

Workflow Review 12-30 (B: several shopping lists, labels). Same steps asserted in tests/web-f2-p5.cjs, tests/web-f2-x.cjs X1–X2.

| # | Frame | Action | Expected | Observed |
| --- | --- | --- | --- | --- |
| 1 | [r9-01-add-to-list.jpg](r9-01-add-to-list.jpg) (viewport 1280x800, captured 1280x2859) | Shopping Lists, Create: “Corner shop”; then the stew's menu → Add to List: Corner shop, the first three lines. | Mealie's Add to List dialog: the list to add to, each ingredient line with its amount as shown, ticked to add. | 10 lines offered |
| 2 | [r9-02-labels.jpg](r9-02-labels.jpg) (viewport 1280x800, captured 1280x800) | Settings → Labels (#/labels), Create: “Produce”. | Mealie's labels table: each label with its colour, its default foods and its order, Edit and Delete. | MCP: Produce |
| 3 | [r9-03-labelled.jpg](r9-03-labelled.jpg) (viewport 1280x800, captured 1280x800) | Corner shop, the first line's pencil, Label: Produce, Save. | The list in label sections: the labelled line under Produce, the others under No Label. | MCP: label Produce |
| 4 | [r9-04-moved.jpg](r9-04-moved.jpg) (viewport 1280x800, captured 1280x800) | The second line's pencil, Move to list: the plan's list, Move. | The line leaves Corner shop (shopping.item.move) and is on the other list; the status names both lists. | MCP: Corner shop has 2 lines; “Moved Yellow onion to Shopping list.” |

Persisted state and versions:

- List created: `platewright.shopping.lists.get` `{}` → `[{"id":"shopping-list","name":"Shopping list","main":true},{"id":"list-0001","name":"Corner shop","main":false}]` at App version `{"epoch":1,"revision":42}`
- Lines on Corner shop: `platewright.shopping.lists.get` `{"id":"list-0001"}` → `[{"id":"li-0001","name":"Vegetable oil","quantity":1,"unit":"tbsp"},{"id":"li-0002","name":"Yellow onion","quantity":1,"unit":"each"},{"id":"li-0003","name":"Garlic clove","quantity":2,"unit":"each"}]` at App version `{"epoch":1,"revision":45}`
- Label created: `platewright.labels.list` `{}` → `[{"id":"lbl-0001","name":"Produce","color":"#4055a8"}]` at App version `{"epoch":1,"revision":46}`
- Line labelled: `platewright.shopping.lists.get` `{"id":"list-0001"}` → `"lbl-0001"` at App version `{"epoch":1,"revision":47}`
- Line moved to the plan's list: `platewright.shopping.lists.get` `{"id":"list-0001"}` → `["li-0001","li-0003"]` at App version `{"epoch":1,"revision":48}`
- After a page reload: the list, its label sections and the moved line: `browser reload` → `true`

## events: Another member’s change (Infra event) seen after Refresh

Workflow Events. Same steps asserted in tests/web-browser.cjs (event check).

| # | Frame | Action | Expected | Observed |
| --- | --- | --- | --- | --- |
| 1 | [events-01-activity.jpg](events-01-activity.jpg) (viewport 1280x800, captured 1280x5095) | Infra applies a pantry.changed event by Eli; open Timeline (#/timeline). | Mealie's timeline: a page title, the filters, a line down the middle with the cards alternating on either side and the days on the line; Eli’s change at the top in words; every card about a recipe or a planned meal carries the recipe's picture or the drawing. | Household timeline What other members of the household changed, newest first. What others changed, last 45 days Filter E |
| 2 | [events-02-activity-eli.jpg](events-02-activity-eli.jpg) (viewport 1280x800, captured 1280x2044) | Who: Eli. | Only Eli’s changes of the last 45 days. | 7 changes by Eli |

Persisted state and versions:

- Infra applies pantry.changed by Eli (2 l low-fat milk): `env.apply_event` → `{"event_id":"ev-evidence-1","status":"committed"}` at App version `{"epoch":1,"revision":49}`
- After a page reload: the timeline on its 45-day window, filtered to Eli: `browser reload` → `true`

## phone: Phone width (390 px)

Workflow Layout. Same steps asserted in tests/web-browser.cjs and tests/web-f2*.cjs at 390 px.

| # | Frame | Action | Expected | Observed |
| --- | --- | --- | --- | --- |
| 1 | [phone-01-recipes.jpg](phone-01-recipes.jpg) (viewport 390x844, captured 390x6000) | #/recipes at 390 x 844. | Mealie's phone home: the title with Random and the menu, the search, Add Filter, sort and Reset; one column of horizontal cards, the picture or drawing at the left, the heart, stars and menu under the title; every page loaded. No horizontal page scroll. | horizontal overflow 0px |
| 2 | [phone-02-recipe.jpg](phone-02-recipe.jpg) (viewport 390x844, captured 390x3929) | #/recipes/rec-baked-fish at 390 x 844. | The recipe as one column: the photograph edge to edge, the title, stars, owner, description, Yield, times and Last Made, the four round buttons, the chips, ingredients, instructions. No horizontal page scroll. | horizontal overflow 0px |
| 3 | [phone-03-planner.jpg](phone-03-planner.jpg) (viewport 390x844, captured 390x6000) | #/mealplan?view=days at 390 x 844. | The Days view: one column of day cards, each meal a horizontal card with − Serves +, the Move… handle and the day's icon row. No horizontal page scroll. | horizontal overflow 0px |
| 4 | [phone-04-shopping.jpg](phone-04-shopping.jpg) (viewport 390x844, captured 390x4576) | #/shopping-lists/current at 390 x 844. | The list page as a single column in label sections, the Add item field. No horizontal page scroll. | horizontal overflow 0px |
| 5 | [phone-05-cookbook.jpg](phone-05-cookbook.jpg) (viewport 390x844, captured 390x5218) | #/cookbooks/cb-0001 at 390 x 844. | A cookbook: its title and description over the home's phone cards. No horizontal page scroll. | horizontal overflow 0px |
| 6 | [phone-06-finder.jpg](phone-06-finder.jpg) (viewport 390x844, captured 390x2266) | #/recipes/finder at 390 x 844. | The Finder: its foods and tools above the results. No horizontal page scroll. | horizontal overflow 0px |
| 7 | [phone-07-pantry.jpg](phone-07-pantry.jpg) (viewport 390x844, captured 390x4854) | #/pantry at 390 x 844. | The drawing and title, counts per group, the search field, the table as stacked rows, tinted. No horizontal page scroll. | horizontal overflow 0px |
| 8 | [phone-08-drawer.jpg](phone-08-drawer.jpg) (viewport 390x844, captured 390x4854) | The menu button in the app bar. | Mealie's phone drawer over the page: the account holder with Favorite Recipes, Create and every item, the Organizers fold, the saved cookbooks, Settings. | NNora, Arden-Okafor household, Recipes, Recipe Finder, Meal Planner, Shopping Lists, Timeline, Cookbooks, Organizers, Categories, Tags, Tools, Weeknight, Vegetarian |
| 9 | [phone-09-cook-form.jpg](phone-09-cook-form.jpg) (viewport 390x844, captured 390x3216) | Today's breakfast, “Mark cooked” at 390 px. | The dialog fits the screen; the meal it records stands as a band over its facts, each fact on the full width. | Form open |

## restricted: Read-only Task profile (scenario): no write controls; a forged write is refused

Workflow Business-only access. Same steps asserted in tests/web-browser.cjs (restricted checks), tests/web-f2-p3.cjs and p5 (scenario policy).

| # | Frame | Action | Expected | Observed |
| --- | --- | --- | --- | --- |
| 1 | [restricted-01-no-controls.jpg](restricted-01-no-controls.jpg) (viewport 1280x800, captured 1280x2483) | Host started with --profile scenario; next week, Saturday dinner. | The same reads, no Create, no pressable stars or heart, no “Plan a meal”, “Change meal” or other write control; a forged write is refused by the Host. | 0 write controls; forged write HTTP 403 |

Persisted state and versions:

- A pantry.set request sent directly from the restricted page: `POST /api/call` → `{"http_status":403}`
