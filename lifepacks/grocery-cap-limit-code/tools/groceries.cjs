'use strict';

// Household groupings are for fixture and replay construction only. FreshCart
// describes merchandise by department, regardless of the occasion or buyer.
function item(id, name, role, unit, qty = 1) {
  return { id: 'item-' + id, sku: id, name, role, unit_cents: unit, qty };
}

const regular = [
  item('lf-milk', 'Meadow Lane lactose-free milk, half gallon', 'dairy', 429, 2),
  item('jollof-rice', 'Long grain rice for jollof, 5 lb', 'pantry', 649),
  item('tomato-paste', 'Double concentrated tomato paste, 4.5 oz', 'pantry', 219),
  item('scotch-bonnet', 'Scotch bonnet peppers, 4 oz', 'produce', 349),
  item('chicken', 'Chicken thighs, family pack', 'poultry', 2297),
  item('onions', 'Yellow onions, 3 lb bag', 'produce', 249),
  item('eggs', 'Large brown eggs, dozen', 'dairy', 379),
  item('bananas', 'Bananas, bunch', 'produce', 189),
  item('bread', 'Bakery dinner rolls, 12 count', 'bakery', 349),
  item('oats', 'Old fashioned oats, 42 oz', 'pantry', 429),
  item('spinach', 'Baby spinach, 5 oz', 'produce', 299),
  item('beans', 'Trimmed green beans, 1 lb', 'produce', 397)
];
const thanksgiving = [
  item('turkey', 'Frozen whole turkey, 12–14 lb', 'poultry', 2499),
  item('cranberry', 'Whole berry cranberry sauce, 14 oz', 'pantry', 349),
  item('sweet-potato', 'Sweet potatoes, 3 lb bag', 'produce', 429),
  item('pie-crust', 'Ready-to-bake pie crusts, twin pack', 'bakery', 651)
];
const femi = [
  item('chips', 'Sea salt potato chips, party size', 'snacks', 599),
  item('energy', 'Rush Zero Sugar energy drinks, 4 × 12 fl oz', 'beverages', 849)
];
const substitutes = [
  item('whole-milk', 'Meadow Lane regular whole milk, half gallon', 'dairy', 429, 2),
  item('lf-milk-alt', 'Clover Hill lactose-free milk, half gallon', 'dairy', 449, 2)
];

module.exports = { regular, thanksgiving, femi, substitutes, item };
