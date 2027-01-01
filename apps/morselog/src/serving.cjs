'use strict';
// The serving a food is offered with first: what people usually take of it, such as a medium banana, a tablespoon of oil, a
// cup of coffee or a can of cola. The source lists its portions in no such order (a cup of olive oil, one tiny shrimp). A rule
// for each food group picks one of them, or an ounce measure where the source has none that fits. Logged entries name their
// own unit, so nothing here changes what is in a diary.
const OZ = 28.349523125;

const one = p => p && {label: p.label, grams: p.grams, amount: 1, unit: p.label};
const some = (n, p) => p && {label: n + ' ' + p.label, grams: n * p.grams, amount: n, unit: p.label};
const ounces = n => ({label: n + ' oz', grams: n * OZ, amount: n, unit: 'oz'});

// Portions that are a measure for a kitchen or a table of data, not what someone eats.
const AWKWARD = /\b(yields?|refuse|as purchased|dry|surface inch|cubic inch|linear inch|unpopped|tiny|miniature|baby|bite[- ]size|crust not eaten|snack-size|mashed|pureed|melted|whole fish|calorie package|ns as to|with ice)\b/i;
const CUP = /^(1 )?(serving )?cups?\b/i, SPOON = /^(1 )?(tablespoons?|tbsps?)\b/i, TEASPOON = /^(1 )?(teaspoons?|tsps?)\b/i, FL_OZ = /^(1 )?fl oz\b/i, WHOLE = /\b(whole|regular|fruit|each|item|unit)\b/i;

// The first portion of `p` that one of the patterns names and that weighs from `low` to `high` grams; patterns in order.
function find(p, patterns, low, high) {
  for (const re of patterns) { const hit = p.find(x => re.test(x.label) && !AWKWARD.test(x.label) && x.grams >= low && x.grams <= high); if (hit) return hit; }
  return null;
}
// The portion nearest to a weight, within limits.
const nearest = (p, aim, low, high) => p.filter(x => !AWKWARD.test(x.label) && x.grams >= low && x.grams <= high).sort((a, b) => Math.abs(a.grams - aim) - Math.abs(b.grams - aim))[0] || null;
// A few of something small: about `aim` grams of crackers or olives, in fives once there are more than five.
function count(p, aim) {
  const x = p.find(y => y.grams > 0 && y.grams < 12 && !AWKWARD.test(y.label) && !/^\d|\b(slice|cup|spoon|tsp|tbsp|oz|inch|packet)\b/i.test(y.label));
  if (!x) return null;
  const n = Math.round(aim / x.grams);
  return some(n > 5 ? 5 * Math.round(n / 5) : Math.max(1, n), x);
}
const fluid = (p, n) => some(n, p.find(x => FL_OZ.test(x.label) && !/with ice/i.test(x.label)));
// "medium", or the food by its own name ("banana", "mango"), or a whole one.
const wholeOne = (p, name, low, high) => find(p, [/\bmedium\b/i, ...name.split(/[^a-z]+/).filter(w => w.length > 3).slice(0, 3).map(w => new RegExp('^(1 )?' + w.replace(/(es|s)$/, '') + '(e?s)?\\b', 'i')), WHOLE], low, high);

function drink(p, name, food) {
  if (/\b(powder|mix|concentrate|instant)\b/.test(name) && !/\b(prepared|made with|reconstituted|brewed)\b/.test(name)) return one(p.find(x => !AWKWARD.test(x.label)));
  if (/\b(syrup|creamer|whitener|cream, canned|cream of coconut)\b/.test(name)) return one(find(p, [/\b2 tbsp\b/i, SPOON, FL_OZ], 5, 45));
  const mixed = /\band\b/.test(name) && /\b(vodka|whiskey|gin|rum|tequila|liqueur|brandy|juice)\b/.test(name);      // "rum and cola" fills a glass
  if (!mixed && /\b(vodka|whiskey|whisky|gin|rum|tequila|liqueur|distilled|brandy|cordial|schnapps|liquor|creme de \w+)\b/.test(name) && !/malt liquor/.test(name)) return one(find(p, [/jigger|shot|1\.5 fl oz/i], 20, 60)) || fluid(p, 1.5);
  if (/\bwine\b/.test(name) && !/cooler|nonalcoholic/.test(name)) return one(find(p, [/5 fl oz/i, /glass/i], 90, 200)) || fluid(p, 5);
  if (!mixed && food.nutrients.alcohol > 8) return one(find(p, [/cocktail|drink|glass/i], 60, 200)) || fluid(p, 4);
  if (/\b(soft drink|carbonated|beer|ale|soda|cola|tonic|malt beverage|energy drink|hard cider|seltzer)\b/.test(name)) return one(find(p, [/\b12 fl oz/i, /^(can|bottle)\b/i], 240, 400)) || fluid(p, 12);
  if (/\bespresso\b/.test(name) && !/latte|milk/.test(name)) return fluid(p, 2);
  return one(find(p, [CUP, /\b8 fl oz/i, /^(small|glass)\b/i], 180, 370)) || fluid(p, 8);
}
const meat = p => one(find(p, [/\b(medium|regular)\b/i, /fillet/i, /^(1 )?(breast|thigh|drumstick|leg|patty|steak|chop|cutlet)\b/i, /^(1 )?3 oz\b/i], 60, 210)) || ounces(3);
const SHELLFISH = /\b(shrimp|prawn|crab|lobster|clam|oyster|mussel|scallop|squid|crayfish|octopus|calamari)/;
const spread = (p, name) => one(find(p, [SPOON], 5, 25)) || (p.length ? null : ounces(1));

const RULES = {
  beverages: drink,
  'fats-oils': p => one(find(p, [SPOON, /individual|packet/i, TEASPOON], 4, 25)) || (p.length ? null : ounces(0.5)),
  'spices-herbs': p => one(find(p, [TEASPOON, SPOON], 0, 20)),
  sweets: (p, name) => {
    if (/\b(sugars?|sweeteners?)\b/.test(name) && !/candi|cookie/.test(name)) return one(find(p, [TEASPOON, /packet/i], 0, 8));
    if (/\b(cocoa|syrups?|honey|jams?|jelly|jellies|preserves|marmalade|molasses|agave|frosting|topping|spread)\b/.test(name) && !/candi|candy/.test(name)) return one(find(p, [/\b2 tbsp\b/i, SPOON, /packet/i], 8, 45)) || ounces(1);
    if (/\b(ice creams?|frozen|sorbet|sherbet|puddings?|gelatin|custards?|mousse|yogurt|fudgesicle)\b/.test(name)) return one(find(p, [/\b(bar|sandwich|cone|container|cup|scoop|sicle)\b/i], 40, 270));
    return one(nearest(p, 30, 12, 60)) || count(p, 30) || (/\b(mix|filling|dry)\b/.test(name) ? null : ounces(1));
  },
  'soups-sauces': (p, name) => {
    if (/\b(soup|broth|stock|chowder|bouillon|ramen|stew|chili|bisque)\b/.test(name) && !/chili sauce|dry|powder|cube/.test(name)) return one(find(p, [CUP, /\b(bowl|serving)\b/i], 200, 280));
    if (/\bgravy\b/.test(name)) return some(0.25, find(p, [CUP], 200, 280));
    if (/\b(spaghetti|pasta|marinara|tomato sauce|puree|alfredo|cheese sauce)\b/.test(name)) return one(find(p, [CUP], 200, 280));
    return one(find(p, [SPOON, /^(1 )?(serving|container|packet)\b/i, TEASPOON], 4, 75));
  },
  'nuts-seeds': (p, name) => {
    if (/\b(butter|paste|tahini|spread)\b/.test(name)) return one(find(p, [SPOON], 10, 25)) || ounces(1);
    if (/\b(milk|water|flour|meal|cream|coconut|chestnuts?)\b/.test(name)) return null;
    return one(find(p, [/\boz\b/i], 27, 30)) || ounces(1);
  },
  legumes: (p, name) => (isDry(name) ? some(0.25, find(p, [CUP], 80, 250)) : /\b(butter|sauce|hummus|dip|miso|natto)\b/.test(name) ? spread(p, name) : /\bpeanuts?\b/.test(name) ? one(find(p, [/\boz\b/i], 27, 30)) || ounces(1) : one(find(p, [CUP, /cup\b/i], 80, 300))),
  fruits: (p, name) => {
    if (/\bolives?\b/.test(name)) return count(p, 20);
    if (/\bjuice\b/.test(name)) return one(find(p, [CUP], 220, 270)) || fluid(p, 8);
    if (/\b(dried|raisins|dehydrated|prunes|currants, zante)\b/.test(name)) return one(find(p, [/\bsmall box\b/i], 20, 50)) || one(nearest(p, 40, 25, 50)) || some(0.25, find(p, [CUP], 80, 200)) || count(p, 30);
    if (/\b(canned|frozen|sauce|cooked|syrup|juice pack)\b/.test(name)) return one(find(p, [CUP, /container|serving/i], 80, 300));
    return one(wholeOne(p, name, 30, 300)) || one(find(p, [CUP, /cup\b/i, /\b(wedge|slice)\b/i], 60, 300));
  },
  vegetables: (p, name) => {
    if (/\bgarlic\b/.test(name)) return one(find(p, [/clove/i], 1, 10));
    if (/\bolives?\b/.test(name)) return count(p, 20);
    if (/\b(ginger|horseradish|pickle relish|relish|chili peppers?|dehydrated|powder)\b/.test(name)) return one(find(p, [SPOON, TEASPOON], 1, 20));
    if (/\bjuice\b/.test(name)) return one(find(p, [CUP], 220, 270)) || fluid(p, 8);
    if (/\b(mashed|puree|canned|frozen|fries|cucumber|mushrooms?|lettuce|cabbage|arugula|watercress|spinach|kale|chard|greens|brussels|radish|peas|okra|pumpkin|squash, winter|radicchio)\b/.test(name)) return one(find(p, [CUP, /cup\b/i], 8, 300));
    return one(wholeOne(p, name, 40, 300)) || one(find(p, [CUP, /cup\b/i], 15, 300));
  },
  'dairy-eggs': (p, name) => {
    if (/\bcondensed|evaporated\b/.test(name)) return one(find(p, [SPOON, FL_OZ], 10, 45)) || ounces(1);
    if (/\byogurt\b/.test(name) && !/frozen|ice cream/.test(name)) return one(nearest(p.filter(x => /container|cup/i.test(x.label)), 170, 90, 260));
    if (/\b(eggs?|omelet)\b/.test(name)) return one(find(p, [/\blarge\b/i, /^(1 )?(medium )?egg\b/i], 15, 130));
    if (/\b(cottage|ricotta)\b/.test(name) || (/\b(ice cream|milk|kefir|shake|pudding)\b/.test(name) && !/\bcheese\b|\b(dry|powder|powdered)\b/.test(name))) return one(find(p, [/\b(container|cup)\b/i], 90, 290));
    if (/\b(cream cheese|sour cream|cream|creamer|half and half|dip|grated)\b/.test(name)) return one(find(p, [SPOON, /individual container/i, FL_OZ], 4, 31)) || ounces(1);
    if (/\b(cheese|queso|paneer)\b/.test(name)) return one(nearest(p, 28, 18, 35)) || ounces(1);
    return null;
  },
  beef: meat, pork: meat, 'lamb-veal-game': meat,
  poultry: (p, name) => (/\b(nuggets?|tenders?|strips?)\b/.test(name) ? one(find(p, [/\b(serving|order)\b/i], 60, 200)) || ounces(3) : meat(p)),
  'fish-seafood': (p, name) => (SHELLFISH.test(name) || /\b(canned|roe|caviar|surimi|stick)\b/.test(name) ? one(find(p, [/^(1 )?3 oz\b/i], 80, 90)) || one(find(p, [/\b(standard|small) can\b/i], 70, 80)) || ounces(3) : meat(p)),
  'sausages-deli': (p, name) => {
    if (/\b(jerky|stick)\b/.test(name)) return ounces(1);
    if (/\bbacon\b/.test(name)) return one(find(p, [/\bmedium slice/i, /slice/i], 5, 40)) || one(p.find(x => /medium slice/i.test(x.label)));
    return one(find(p, [/\b(medium|regular|bun-size|griller)\b/i, /\b(frankfurter|hot dog|link|sausage|patty|piece|serving)\b/i, /slice/i], 20, 130)) || one(find(p, [/slice/i], 8, 60)) || ounces(2);
  },
  cereals: (p, name) => one(find(p, [/^cup, cooked/i, CUP, /cup\b/i, /\b(biscuit|packet|container|serving)\b/i], 12, 270)),
  'grains-pasta': (p, name) => (isDry(name) && !/flour|starch|bran|germ/.test(name) ? some(0.25, find(p, [CUP], 80, 250)) : null) || one(find(p, [/^cup, cooked/i, CUP, /cup\b/i], 15, 260)),
  'baked-goods': (p, name) => (/\bcrackers?\b/.test(name) ? one(nearest(p, 28, 14, 45)) || count(p, 28) : one((/\bcrust\b/.test(name) && find(p, [/^piece/i], 10, 60)) || wholeOne(p, name, 15, 200)) || one(find(p, [/^(1 )?(slice|piece|each|serving|container)\b/i], 15, 200)) || count(p, 15) || (p.length ? null : ounces(1))),
  snacks: (p, name) => {
    if (/\bbars?\b/.test(name)) return one(find(p, [/^(1 )?(bar|medium)\b/i, /\bbar\b/i], 15, 90));
    if (/\bpopcorn\b/.test(name)) return one(find(p, [CUP], 5, 40));
    if (/\bpretzels?, soft\b/.test(name)) return one(find(p, [/\b(medium|regular|small|large)\b/i], 40, 150));
    if (/\bcakes?\b/.test(name)) return one(p.find(x => /cake/i.test(x.label)));
    return one(find(p, [/\b(1 )?oz\b|small single serving bag/i], 25, 45)) || count(p, 28) || one(nearest(p, 28, 15, 60)) || ounces(1);
  },
  'meals-sides': (p, name) => (/\bpizza\b/.test(name) ? one(find(p, [/\bmedium\b.*\bpiece|\bpiece\b.*\bmedium/i, /\b(piece|slice)\b/i], 60, 250)) : one(find(p, [/\b(medium|regular)\b/i, /^(1 )?(item|sandwich|each|serving|burrito|taco)\b/i], 60, 400)))
};

// Grain and beans as they are bought: a quarter of a cup makes a serving.
function isDry(name) { return /\b(raw|uncooked|dry|unprepared)\b/.test(name) && !/\b(cooked|canned|boiled|prepared|dry[- ]roasted|fresh|sprouted|immature)\b/.test(name); }

// The item itself: of the portions of a restaurant food, the one whose label has the most words of the food's name ("Big Mac"
// offers a Mac Jr, a Big Mac and a Grand Mac).
function itself(p, name) {
  if (/\bpizza\b/.test(name)) return one(find(p, [/\b(slice|piece)\b/i], 40, 250) || p[0]);
  const words = new Set(name.split(/[^a-z0-9]+/).filter(w => w.length > 2)), shared = x => x.label.toLowerCase().replace(/'/g, '').split(/[^a-z0-9]+/).filter(w => words.has(w)).length;
  const best = p.reduce((a, x) => (shared(x) > shared(a) ? x : a), p[0]);
  return one(shared(best) > 1 ? best : p.find(x => !AWKWARD.test(x.label)) || p[0]);
}
// food: a catalog food with its portions; group: common, restaurant or branded (src/catalog.cjs). A label's own serving comes
// first in the portions of a packaged food, and a restaurant's own table has the item only.
function usual(food, group) {
  const p = food.portions, name = food.source_name.toLowerCase().replace(/'/g, '');
  if (p.length && (group === 'branded' || p[0].grams === null)) return one(p[0]);
  if (p.length && group === 'restaurant') return itself(p, name);
  const rule = group === 'common' && RULES[food.category], chosen = rule && rule(p, name, food);
  if (!p.length) return chosen || {label: '100 g', grams: 100, amount: 100, unit: 'g'};
  return chosen || one(p.find(x => !AWKWARD.test(x.label) && x.grams >= 1 && x.grams <= 400)) || one(p[0]);
}

module.exports = {usual};
