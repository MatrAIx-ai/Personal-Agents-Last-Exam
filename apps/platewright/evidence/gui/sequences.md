# Platewright GUI workflow sequences

Captured by `node scripts/capture-gui-evidence.cjs` (Chromium 141.0.7390.37, shared Web Host `runtime/web/server.cjs` on Node v22.23.1, Platewright 1.0.0 at App code commit `96b1f37d27ad`; viewports 1280x800 and 390x844; run: evidence (sandbox) and evidence-restricted (scenario), fresh state from fixtures/reference.json; account platewright-nora (person-nora, Nora Arden, synthetic)). Every frame is a full-page screenshot of the real page after the action (the viewport is made as tall as the page or the open form; the Frame column gives the viewport and the captured size), checked for record IDs, ISO dates, vocabulary keys and missing values before it was taken. “MCP” is an independent Agent connection to the same run. The index is [../README.md](../README.md).

## w4: Weekly meal plan: plan, change, invalid, stale, clear, cook

Workflow W4. Same steps asserted in tests/web-browser.cjs (W4 checks).

| # | Frame | Action | Expected | Observed |
| --- | --- | --- | --- | --- |
| 1 | [w4-01-week.jpg](w4-01-week.jpg) (viewport 1280x800, captured 1280x1261) | Open the App: Meal plan, the week of 2–8 Nov 2026 (loaded time Sun 8 Nov, 08:00). | A top bar across the page (name, search, the account and household) with the side rail below it. The week opens with This week as its first block, its sections side by side: today's meals, what is coming up, the list to buy with its stale notice, what expires before use, what was cooked most. Below it the earlier days fold into one line and today's card shows each meal with its picture, meal-type chip, who eats it, servings and state. | Mon 2 – Sat 7 Nov · 11 meals: 11 cooked Show earlier days / Shopping list for 9 Nov – 15 Nov 33 still to buy · 2 in the basket Open the list The plan, pantry, recipes or profiles changed since this list was made. |
| 2 | [w4-02-week-earlier.jpg](w4-02-week-earlier.jpg) (viewport 1280x800, captured 1280x2262) | “Show earlier days”. | Monday to Saturday open before today as day cards two across, each meal with its picture, each cooked. | 7 days shown |
| 3 | [w4-03-flags.jpg](w4-03-flags.jpg) (viewport 1280x800, captured 1280x1386) | Next week (›), select Saturday 14 Nov dinner. | The meal opens in a sheet over the week; the check names each guest the dish is wrong for and the ingredient lines behind it. | Maya: Unsafe; Ines: Unsuitable, with the lines named |
| 4 | [w4-04-plan-picker.jpg](w4-04-plan-picker.jpg) (viewport 1280x800, captured 1280x1386) | “+ Plan a meal” on Tuesday 10 Nov; Meal: breakfast; type “pancakes” in the recipe picker. | The picker lists the matching recipes with their tile, time and tags. | 1 matching recipe(s) |
| 5 | [w4-05-plan-form.jpg](w4-05-plan-form.jpg) (viewport 1280x800, captured 1280x1386) | Choose Banana oat pancakes; “+ Add a guest” Priya with an egg allergy. | The chosen recipe as a card with its allergens and how it checks for the table (Priya unsafe); the members and the guest with her need; nothing is written yet. | Banana oat pancakes 15 min · serves 2 · breakfast · vegetarian Contains egg Priya: Unsafe Change |
| 6 | [w4-06-planned.jpg](w4-06-planned.jpg) (viewport 1280x800, captured 1280x1560) | Submit “Save meal”. | The form closes; the meal is on Tuesday and open in its sheet, with its guest; a dish wrong for her is planned and flagged, not refused. | MCP plan.get: 2026-11-10:breakfast planned, guest Priya, flags Priya: unsafe; App version {"epoch":1,"revision":0} → {"epoch":1,"revision":1} |
| 7 | [w4-07-change-form.jpg](w4-07-change-form.jpg) (viewport 1280x800, captured 1280x1643) | After a reload, select Saturday 14 Nov dinner (Sweet potato green curry; guests Ines, vegetarian, and Maya, strict tree-nut allergy), “Change meal”, Recipe: Nut-free green curry. | The form opens with the saved dish, the people at the table and each guest with her needs; the dish is switched to the variant. | Dish switched in the form; guests and needs as saved |
| 8 | [w4-08-changed.jpg](w4-08-changed.jpg) (viewport 1280x800, captured 1280x1560) | Submit “Save meal”. | The guests and their needs are kept; Maya is no longer flagged; the history shows the earlier plan and the change. | MCP: dishes rec-nut-free-green-curry; guests Ines (vegetarian), Kofi, Lea, Maya (strict tree nut); flags Ines: unsuitable; history set, guest_added, replaced |
| 9 | [w4-09-invalid.jpg](w4-09-invalid.jpg) (viewport 1280x800, captured 1280x1863) | “Change meal”, “+ Add a guest” with a 121-character name, submit. | The form names the limit in words and sends nothing. | “Each guest name can be at most 120 characters.”; App version unchanged {"epoch":1,"revision":2} |
| 10 | [w4-10-stale.jpg](w4-10-stale.jpg) (viewport 1280x800, captured 1280x1661) | “Change meal”, type a note; meanwhile another connection commits a pantry write; submit. | The form says the record changed and writes nothing. | “This record changed. Close this form and refresh before trying again.” (data-code stale_version); MCP: the meal has no note |
| 11 | [w4-11-clear-confirm.jpg](w4-11-clear-confirm.jpg) (viewport 1280x800, captured 1280x1507) | Refresh, select the breakfast, “Clear”. | A confirmation naming the meal and saying it stays in the history as cleared. | Clear Tue 10 Nov breakfast (Banana oat pancakes)? |
| 12 | [w4-12-cleared.jpg](w4-12-cleared.jpg) (viewport 1280x800, captured 1280x1560) | “Clear this meal”. | The meal reads Cleared; its history keeps what was planned. | MCP: cleared; history set, cleared |
| 13 | [w4-13-cook-form.jpg](w4-13-cook-form.jpg) (viewport 1280x800, captured 1280x800) | This week, today’s dinner (Chicken noodle soup), “Mark cooked”, tick “Take the ingredients from the pantry”. | A form page of its own in one column, in place of the week: the meal it records, portions made and eaten, and the pantry option. | Form filled |
| 14 | [w4-14-cooked.jpg](w4-14-cooked.jpg) (viewport 1280x800, captured 1280x1334) | Submit “Mark cooked”. | Back on the week (the meal's sheet closed): cooked; what the pantry lacked is reported in the status line as a note, not as an error. | “Cooked. Short in the pantry: Chicken breast 300 g (not in the pantry), Chicken stock 1.5 l (not in the pantry), Celery stalk 2 (not in the pantry), Egg noodles, dry 120 g (not in the pantry), Thyme 2 g (not in the pantry)”; MCP: cooked, deducted true |

Persisted state and versions:

- Tuesday breakfast planned with the guest: `platewright.plan.get` `{"start":"2026-11-10","end":"2026-11-10"}` → `{"id":"2026-11-10:breakfast","state":"planned","dishes":["rec-banana-pancakes"],"guests":["Priya"],"flags":["Priya: unsafe"]}` at App version `{"epoch":1,"revision":1}`
- After a page reload: the planned Tuesday breakfast: `browser reload` → `true`
- Saturday dinner changed: `platewright.plan.get` `{"start":"2026-11-14","end":"2026-11-14"}` → `{"id":"2026-11-14:dinner","state":"planned","dishes":["rec-nut-free-green-curry"],"guests":["Ines (vegetarian)","Kofi","Lea","Maya (strict tree nut)"],"flags":["Ines: unsuitable"],"history":["set","guest_added","replaced"]}` at App version `{"epoch":1,"revision":2}`
- Independent MCP write while the form is open (pantry: 7 limes): `platewright.pantry.set` → `{"id":"ing-lime","status":"committed"}` at App version `{"epoch":1,"revision":3}`
- Tuesday breakfast cleared: `platewright.plan.get` `{"start":"2026-11-10","end":"2026-11-10"}` → `{"id":"2026-11-10:breakfast","state":"cleared","history":["set","cleared"]}` at App version `{"epoch":1,"revision":4}`
- Today’s dinner cooked from the pantry: `platewright.plan.get` `{"start":"2026-11-08","end":"2026-11-08"}` → `{"id":"2026-11-08:dinner","state":"cooked","deducted":true,"short":["ing-chicken-breast","ing-chicken-stock","ing-celery","ing-egg-noodles","ing-thyme"]}` at App version `{"epoch":1,"revision":5}`

## w1: Recipe box: search, scale, create (invalid then valid), edit, archive and restore

Workflow W1. Same steps asserted in tests/web-browser.cjs (W1 checks).

| # | Frame | Action | Expected | Observed |
| --- | --- | --- | --- | --- |
| 1 | [w1-01-box.jpg](w1-01-box.jpg) (viewport 1280x800, captured 1280x6000) | Recipes. | The recipe box as cards with tiles, grouped by course with counts. | Breakfast and brunch (8), Lunch (8), Dinner (38), Soups (4), Snacks (1), Baking and desserts (5) |
| 2 | [w1-02-search.jpg](w1-02-search.jpg) (viewport 1280x800, captured 1280x800) | Search “green curry”. | The matching recipes only. | 3 cards |
| 3 | [w1-03-recipe.jpg](w1-03-recipe.jpg) (viewport 1280x800, captured 1280x1520) | Open Sweet potato green curry. | The recipe on the full width: tile, title, time and servings row, actions; ingredients beside the numbered steps; nutrition per serving; allergens; the check for the table; revisions. | Sweet potato green curry |
| 4 | [w1-04-scale.jpg](w1-04-scale.jpg) (viewport 1280x800, captured 1280x1520) | Servings 5, then “+”. | The lines for 6 servings with the conversions kept exact; coconut milk 1050 ml. | 1050 ml shown |
| 5 | [w1-05-check.jpg](w1-05-check.jpg) (viewport 1280x800, captured 1280x1630) | “Check” for the four members on the default day (today). | A verdict per person naming the ingredient behind it (the W2 check). | Nora OK Evan OK Eli OK Ada Disliked disliked (spicy): Green curry paste |
| 6 | [w1-06-create-invalid.jpg](w1-06-create-invalid.jpg) (viewport 1280x800, captured 1280x1128) | “New recipe”: title, 3 eggs, two steps, no method ticked; submit. | The form names what is missing and sends nothing. | “Tick at least one method.”; App version unchanged |
| 7 | [w1-07-created.jpg](w1-07-created.jpg) (viewport 1280x800, captured 1280x1231) | Tick a method, submit “Save recipe”. | The new recipe is saved at revision 1 and shown. | MCP recipes.search: Weeknight omelette, revision 1 |
| 8 | [w1-08-edit-form.jpg](w1-08-edit-form.jpg) (viewport 1280x800, captured 1280x1635) | Select the curry, “Edit recipe”, change the title. | The form holds the current recipe; only changed fields are sent. | Title changed in the form |
| 9 | [w1-09-edited.jpg](w1-09-edited.jpg) (viewport 1280x800, captured 1280x1613) | Submit “Save changes”. | A new revision; the earlier ones stay readable. | MCP: “Sweet potato green curry for Saturdays”, revision 3 |
| 10 | [w1-10-archive-confirm.jpg](w1-10-archive-confirm.jpg) (viewport 1280x800, captured 1280x1177) | Open the omelette, “Archive”. | A confirmation naming the recipe: it stays readable and in past plans. | Archive Weeknight omelette? |
| 11 | [w1-11-archived.jpg](w1-11-archived.jpg) (viewport 1280x800, captured 1280x1271) | “Archive recipe”. | The recipe moves to Archived recipes, with a Restore action; no new revision. | MCP: archived, revision 1 |
| 12 | [w1-12-restored.jpg](w1-12-restored.jpg) (viewport 1280x800, captured 1280x1560) | “Restore”, then reload and search “saturdays”. | The omelette is active again; after a reload the edited curry title is still there. | MCP: omelette active; curry found after reload |

Persisted state and versions:

- New recipe saved: `platewright.recipes.search` `{"query":"omelette"}` → `[{"id":"rec-weeknight-omelette","title":"Weeknight omelette","revision":1}]` at App version `{"epoch":1,"revision":6}`
- Recipe edited: `platewright.recipes.get` `{"id":"rec-green-curry"}` → `{"id":"rec-green-curry","title":"Sweet potato green curry for Saturdays","revision":3,"revisions":3}` at App version `{"epoch":1,"revision":7}`
- Recipe archived: `platewright.recipes.get` `{"id":"rec-weeknight-omelette"}` → `{"id":"rec-weeknight-omelette","state":"archived","revision":1}` at App version `{"epoch":1,"revision":8}`
- Recipe restored: `platewright.recipes.get` `{"id":"rec-weeknight-omelette"}` → `{"id":"rec-weeknight-omelette","state":"active","revision":1}` at App version `{"epoch":1,"revision":9}`
- After a page reload: the restored recipe and the edited title: `browser reload` → `true`

## w3: Substitutions: preview a swap per person, save a variant

Workflow W3. Same steps asserted in tests/web-browser.cjs (W3 checks).

| # | Frame | Action | Expected | Observed |
| --- | --- | --- | --- | --- |
| 1 | [w3-01-swap-form.jpg](w3-01-swap-form.jpg) (viewport 1280x800, captured 1280x1560) | On the curry, “Swap ingredients”. | Each ingredient line that has an applicable rule, with “keep” and each substitute as a choice and the rule's note under it. | Green curry paste, Fish sauce, Cashews |
| 2 | [w3-02-preview.jpg](w3-02-preview.jpg) (viewport 1280x800, captured 1280x1560) | Fish sauce → Tamari, “Preview”. | Each person before → after; the preview writes nothing. | Sweet potato green curry for Saturdays (Tamari for Fish sauce) Nora OK → OK Evan OK → OK Eli OK → Unsafe Ada Disliked → Disliked |
| 3 | [w3-03-saved.jpg](w3-03-saved.jpg) (viewport 1280x800, captured 1280x1578) | Submit “Save as a variant”. | A new variant recording the base, its revision and the swap. | MCP: Green curry with tamari; Sweet potato green curry for Saturdays (Tamari for Fish sauce) |

Persisted state and versions:

- Variant saved: `platewright.recipes.search` `{"query":"tamari","limit":100}` → `[{"id":"rec-green-curry-with-tamari","title":"Green curry with tamari"},{"id":"rec-sweet-potato-green-curry-for-saturdays-tamari-for-fish-sauce","title":"Sweet potato green curry for Saturdays (Tamari for Fish sauce)"}]` at App version `{"epoch":1,"revision":10}`

## w2: Household needs: invalid window, add, end

Workflow W2. Same steps asserted in tests/web-browser.cjs (W2 checks).

| # | Frame | Action | Expected | Observed |
| --- | --- | --- | --- | --- |
| 1 | [w2-01-member.jpg](w2-01-member.jpg) (viewport 1280x800, captured 1280x1462) | Household (one table of members), select Evan. | His page: portion factor and needs with state, dates, notes and history, with a way back to the table. | Evan |
| 2 | [w2-02-invalid.jpg](w2-02-invalid.jpg) (viewport 1280x800, captured 1280x1462) | “Add a need”: dislike tag spicy, from 20 Nov until 10 Nov; submit. | The App refuses; its message is shown in words and nothing is written. | “The end date (Tue 10 Nov 2026) is before the start date (Fri 20 Nov 2026).” (data-code invalid_window); App version unchanged |
| 3 | [w2-03-saved.jpg](w2-03-saved.jpg) (viewport 1280x800, captured 1280x1714) | Until 30 Nov, submit. | The need is saved as scheduled from 20 Nov. | MCP: scheduled, 2026-11-20 to 2026-11-30 |
| 4 | [w2-04-end-confirm.jpg](w2-04-end-confirm.jpg) (viewport 1280x800, captured 1280x1714) | “End” on the new need. | A confirmation naming the person and the need: it stops applying from today and keeps its history. | End Evan’s need: dislikes spicy? |
| 5 | [w2-05-ended.jpg](w2-05-ended.jpg) (viewport 1280x800, captured 1280x1730) | “End it now”. | The need reads Ended, with its history. | MCP: ended; history created, ended |

Persisted state and versions:

- Need saved: `platewright.household.get` `{"id":"person-evan"}` → `[{"id":"con-0001","state":"scheduled","effective_from":"2026-11-20","expires_on":"2026-11-30"}]` at App version `{"epoch":1,"revision":11}`
- Need ended: `platewright.household.get` `{"id":"person-evan"}` → `{"id":"con-0001","state":"ended","history":["created","ended"]}` at App version `{"epoch":1,"revision":12}`

## w5: Shopping list and pantry: stale list, tick, exclude, add, remove, regenerate; stock update with a stale form

Workflow W5. Same steps asserted in tests/web-browser.cjs (W5 checks).

| # | Frame | Action | Expected | Observed |
| --- | --- | --- | --- | --- |
| 1 | [w5-01-stale-list.jpg](w5-01-stale-list.jpg) (viewport 1280x800, captured 1280x2933) | Shopping list. | One column at the full width: the list for 9–15 Nov with a notice that the plan or pantry changed since it was made; still to buy grouped by aisle with counts, the dishes under each line, the basket folded, a field to add an item. | The plan, pantry, recipes or profiles changed since this list was made. Update the list / Produce · 15, Bakery · 1, Dairy and eggs · 5, Grains and pulses · 1, Canned · 3, Sauces · 2, Baking · 2, Herbs and spices · 2, Added by hand · 2 |
| 2 | [w5-02-ticked.jpg](w5-02-ticked.jpg) (viewport 1280x800, captured 1280x800) | Tick the first line’s checkbox, open “In the basket” and select it. | The line moves to “In the basket”; it opens on its own page. | MCP: ticked |
| 3 | [w5-03-exclude-form.jpg](w5-03-exclude-form.jpg) (viewport 1280x800, captured 1280x800) | Select a line still to buy, “Not buying”, give a reason. | A form asking why. | Reason entered |
| 4 | [w5-04-excluded.jpg](w5-04-excluded.jpg) (viewport 1280x800, captured 1280x824) | “Leave it off”. | The line reads Excluded with the reason; “Buy it after all” puts it back. | MCP: excluded (“Still have some at work”) |
| 5 | [w5-05-add-form.jpg](w5-05-add-form.jpg) (viewport 1280x800, captured 1280x3105) | Type “Paper napkins” in the field at the top of the list, “Add…”. | The add form opens with the text typed; quantity and unit to choose. | Form prefilled |
| 6 | [w5-06-added.jpg](w5-06-added.jpg) (viewport 1280x800, captured 1280x824) | “Add”: Paper napkins, 1 each. | The item added by hand opens on its own page, with Edit and Remove. | The page shows “Paper napkins”; MCP: manual line, needed |
| 7 | [w5-07-regenerate-confirm.jpg](w5-07-regenerate-confirm.jpg) (viewport 1280x800, captured 1280x3105) | “Remove” the napkins (confirmed), then “Update the list” in the notice. | The napkins are gone; a confirmation to rebuild the list from the current plan and pantry. | MCP: no napkins line; confirmation shown |
| 8 | [w5-08-regenerated.jpg](w5-08-regenerated.jpg) (viewport 1280x800, captured 1280x3260) | “Update the list”. | The notice is gone; ticks and the exclusion are kept on lines still needed. | MCP: stale false, 39 lines, exclusion kept |
| 9 | [w5-09-pantry.jpg](w5-09-pantry.jpg) (viewport 1280x800, captured 1280x2161) | Pantry. | Counts per freshness group above the list; rows past use-by and to use soon tinted; columns for quantity and use-by date; a “Used up” button on each row in stock. | 1 past use-by 4 use soon 21 fresh 11 no use-by date 3 used up |
| 10 | [w5-10-used-up-confirm.jpg](w5-10-used-up-confirm.jpg) (viewport 1280x800, captured 1280x2161) | “Used up” on the Firm tofu row. | A confirmation naming the item. | Mark Firm tofu used up? |
| 11 | [w5-11-used-up-stale.jpg](w5-11-used-up-stale.jpg) (viewport 1280x800, captured 1280x2161) | Meanwhile another connection sets 8 limes; “Mark used up”. | The confirmation says the record changed and writes nothing. | “This record changed. Close this form and refresh before trying again.”; MCP: tofu still in_stock |
| 12 | [w5-12-used-up.jpg](w5-12-used-up.jpg) (viewport 1280x800, captured 1280x2171) | Refresh, “Used up” on the row again, “Mark used up”. | Firm tofu moves to Used up. | MCP: out, quantity 0 |
| 13 | [w5-13-stock-form.jpg](w5-13-stock-form.jpg) (viewport 1280x800, captured 1280x1067) | Pantry, Eggs, “Update stock”: 18. | The form with quantity, unit and use-by date. | Form filled |
| 14 | [w5-14-stock-stale.jpg](w5-14-stock-stale.jpg) (viewport 1280x800, captured 1280x1067) | Meanwhile another connection sets 9 limes; submit “Save”. | The stale form says the record changed and writes nothing. | “This record changed. Close this form and refresh before trying again.”; MCP: eggs still 12 |
| 15 | [w5-15-refreshed.jpg](w5-15-refreshed.jpg) (viewport 1280x800, captured 1280x1014) | Cancel, “Refresh”, back to the list, select Lime. | The independent change is shown. | Lime9Use by 9 Nov 2026 · 1 day leftUse soonUsed up |
| 16 | [w5-16-stock-saved.jpg](w5-16-stock-saved.jpg) (viewport 1280x800, captured 1280x1014) | Eggs, “Update stock” again: 18, “Save”; reload. | 18 eggs, with a new history row; still there after a reload. | MCP: 18 each, 14 history rows |

Persisted state and versions:

- Line ticked: `platewright.shopping.get` `{}` → `{"id":"sl-0002","state":"ticked"}` at App version `{"epoch":1,"revision":13}`
- Line left off: `platewright.shopping.get` `{}` → `{"id":"sl-0003","state":"excluded","reason":"Still have some at work"}` at App version `{"epoch":1,"revision":14}`
- Item added by hand: `platewright.shopping.get` `{}` → `[{"id":"sl-0037","state":"needed","kind":"manual"}]` at App version `{"epoch":1,"revision":15}`
- Item removed: `platewright.shopping.get` `{}` → `0` at App version `{"epoch":1,"revision":16}`
- List regenerated: `platewright.shopping.get` `{}` → `{"stale":false,"lines":39,"ticked":3,"excluded":["sl-0001","sl-0003"]}` at App version `{"epoch":1,"revision":17}`
- Independent MCP write while the confirmation is open (pantry: 8 limes): `platewright.pantry.set` → `{"id":"ing-lime","status":"committed"}` at App version `{"epoch":1,"revision":18}`
- Firm tofu marked used up from its row: `platewright.pantry.list` `{"include_out":true}` → `{"id":"pantry:ing-tofu-firm","state":"out","quantity":0}` at App version `{"epoch":1,"revision":19}`
- Independent MCP write while the form is open (pantry: 9 limes): `platewright.pantry.set` → `{"id":"ing-lime","status":"committed"}` at App version `{"epoch":1,"revision":20}`
- Stock saved: `platewright.pantry.list` `{}` → `{"id":"pantry:ing-egg","quantity":18,"unit":"each","history_rows":14}` at App version `{"epoch":1,"revision":21}`
- After a page reload: the 18 eggs: `browser reload` → `true`

## events: Another member’s change (Infra event) seen after Refresh

Workflow Events. Same steps asserted in tests/web-browser.cjs (event check).

| # | Frame | Action | Expected | Observed |
| --- | --- | --- | --- | --- |
| 1 | [events-01-activity.jpg](events-01-activity.jpg) (viewport 1280x800, captured 1280x2457) | Infra applies a pantry.changed event by Eli; open Activity. | One centred column of cards: Eli’s change is listed, in words, at the top, with who made it and the kind of change. | What others changed, last 45 days Show older Everyone Eli Evan Nora Not a member Every kind Pantry Needs Recipes Plan Gu |
| 2 | [events-02-activity-eli.jpg](events-02-activity-eli.jpg) (viewport 1280x800, captured 1280x1235) | Who: Eli. | Only Eli’s changes of the last 45 days. | 7 changes by Eli |

Persisted state and versions:

- Infra applies pantry.changed by Eli (2 l milk): `env.apply_event` → `{"event_id":"ev-evidence-1","status":"committed"}` at App version `{"epoch":1,"revision":22}`
- After a page reload: Activity on its 45-day window: `browser reload` → `true`

## phone: Phone width (390 px)

Workflow Layout. Same steps asserted in tests/web-browser.cjs (overflow checks).

| # | Frame | Action | Expected | Observed |
| --- | --- | --- | --- | --- |
| 1 | [phone-01-week.jpg](phone-01-week.jpg) (viewport 390x844, captured 390x2039) | Meal plan at 390 x 844. | One bar at the top with the name mark, search and account; today on the first screen, the earlier days folded, This week after the days; navigation is a tab bar at the bottom. No horizontal page scroll. | horizontal overflow 0px |
| 2 | [phone-02-shopping.jpg](phone-02-shopping.jpg) (viewport 390x844, captured 390x3368) | Shopping list at 390 x 844. | The list as a single column, grouped by aisle. No horizontal page scroll. | horizontal overflow 0px |
| 3 | [phone-03-recipes.jpg](phone-03-recipes.jpg) (viewport 390x844, captured 390x6000) | Recipes at 390 px. | Two cards a row, grouped by course. | horizontal overflow 0px |
| 4 | [phone-04-recipe.jpg](phone-04-recipe.jpg) (viewport 390x844, captured 390x2308) | Open the curry at 390 px. | The recipe as one column: tile, title, time and servings row, ingredients, then the numbered steps; no sideways scroll. | horizontal overflow 0px |
| 5 | [phone-05-pantry.jpg](phone-05-pantry.jpg) (viewport 390x844, captured 390x3851) | Pantry at 390 px. | Counts per group, tinted rows, a “Used up” button on each row in stock. | 3 use soon 22 fresh 11 no use-by date 4 used up |
| 6 | [phone-06-more.jpg](phone-06-more.jpg) (viewport 390x844, captured 390x3851) | “More” in the tab bar. | Household, Activity and Archived recipes open above the bar. | ☺Household, ◷Activity, ▣Archived recipes |
| 7 | [phone-07-form.jpg](phone-07-form.jpg) (viewport 390x844, captured 390x1063) | Pantry, Eggs, “Update stock” at 390 px. | The form fits the screen. | Form open |

## restricted: Read-only Task profile (scenario): no write controls; a forged write is refused

Workflow Business-only access. Same steps asserted in tests/web-browser.cjs (restricted checks).

| # | Frame | Action | Expected | Observed |
| --- | --- | --- | --- | --- |
| 1 | [restricted-01-no-controls.jpg](restricted-01-no-controls.jpg) (viewport 1280x800, captured 1280x1360) | Host started with --profile scenario; next week, Saturday dinner. | The same reads, no “Plan a meal”, “Change meal” or other write control; a forged write is refused by the Host. | 0 write controls; forged write HTTP 403 |

Persisted state and versions:

- A pantry.set request sent directly from the restricted page: `POST /api/call` → `{"http_status":403}`
