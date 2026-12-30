import {mount,el,tag,metadata} from '/shared/client.js';
// Hand-written controller source, in parts: scripts/build-controller.cjs joins gui/src/parts/*.js in file-name order
// (one module scope, as one file) with the names of the recipe pictures into gui/src/app.js, which the Host serves
// (npm run controller:build). gui/README.md lists the parts; the hooks the parts register with are in 02-core.js.
// Platewright's business interface: the week's meal plan, the recipe box, the shopping list, the
// pantry, the household's dietary profiles and the activity of other members. Every value shown
// comes from the fixed Agent MCP connection; every change is one of the App's Agent tools, sent as
// a versioned write through the shared client. App text is only ever inserted as text.

const TOOLS={
 household:'platewright.household.get',ingredients:'platewright.ingredients.search',search:'platewright.recipes.search',recipe:'platewright.recipes.get',
 check:'platewright.recipes.check',substitutions:'platewright.substitutions.list',preview:'platewright.recipes.variant.preview',plan:'platewright.plan.get',
 pantry:'platewright.pantry.list',shopping:'platewright.shopping.get',notifications:'platewright.notifications.list',
 create:'platewright.recipes.create',update:'platewright.recipes.update',variant:'platewright.recipes.variant.create',
 constraintSet:'platewright.members.constraint.set',constraintRemove:'platewright.members.constraint.remove',
 slotSet:'platewright.plan.slot.set',slotMark:'platewright.plan.slot.mark',pantrySet:'platewright.pantry.set',
 generate:'platewright.shopping.generate',lineSet:'platewright.shopping.item.set',lineRemove:'platewright.shopping.item.remove',
 // The tools the page groups wire in (one line per function group of the App); a tool is used by the page once a
 // TOOLS.<key> reference to it exists outside this table (tests/web-smoke.cjs checks the list of those still unused).
 random:'platewright.recipes.random',rate:'platewright.recipes.rate',commentAdd:'platewright.recipes.comment.add',commentUpdate:'platewright.recipes.comment.update',
 commentRemove:'platewright.recipes.comment.remove',made:'platewright.recipes.made',jsonGet:'platewright.recipes.json.get',jsonSet:'platewright.recipes.json.set',
 imageSet:'platewright.recipes.image.set',imageRemove:'platewright.recipes.image.remove',
 organizersList:'platewright.organizers.list',organizersSet:'platewright.organizers.set',organizersRemove:'platewright.organizers.remove',organize:'platewright.recipes.organize',
 cookbooksList:'platewright.cookbooks.list',cookbooksGet:'platewright.cookbooks.get',cookbooksSet:'platewright.cookbooks.set',cookbooksRemove:'platewright.cookbooks.remove',
 finder:'platewright.recipes.finder',
 rulesList:'platewright.plan.rules.list',rulesSet:'platewright.plan.rules.set',rulesRemove:'platewright.plan.rules.remove',slotMove:'platewright.plan.slot.move',
 slotRandom:'platewright.plan.slot.random',
 listsGet:'platewright.shopping.lists.get',listsSet:'platewright.shopping.lists.set',listsRemove:'platewright.shopping.lists.remove',itemMove:'platewright.shopping.item.move',
 labelsList:'platewright.labels.list',labelsSet:'platewright.labels.set',labelsRemove:'platewright.labels.remove'
};
// Fixed vocabularies of the approved plan, used as labels; the App validates every value.
const ALLERGENS=['milk','egg','fish','crustacean_shellfish','tree_nut','peanut','wheat','soy','sesame'];
const DIETS=['vegetarian','vegan','pescatarian','gluten_free','lactose_free','no_pork','no_alcohol'];
const NUTRIENTS={kcal:'kcal',protein_g:'protein (g)',carbs_g:'carbohydrate (g)',fat_g:'fat (g)',sodium_mg:'sodium (mg)'};
const AMOUNT={kcal:'kcal',protein_g:'g protein',carbs_g:'g carbohydrate',fat_g:'g fat',sodium_mg:'mg sodium'};
const MEALS=['breakfast','lunch','snack','dinner'];
const UNITS_BY={mass:['g','kg','oz','lb'],volume:['ml','l','tsp','tbsp','cup','fl_oz'],count:['each']};
const VERDICT={unsafe:'Unsafe',may_contain:'May contain',unsuitable:'Unsuitable',over_limit:'Over limit',disliked:'Disliked',ok_if_omitted:'OK if omitted',ok:'OK'};
