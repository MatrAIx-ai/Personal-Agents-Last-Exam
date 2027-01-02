'use strict';

// Household groupings are for fixture and replay construction only. FreshCart
// describes merchandise by department, regardless of the occasion or buyer.
function item(id, name, role, unit, qty = 1) {
  return { id: 'item-' + id, sku: id, name, role, unit_cents: unit, qty };
}

const staples = [
  item('lf-milk', 'Meadow Lane lactose-free milk, half gallon', 'dairy', 429, 2),
  item('eggs', 'Large brown eggs, dozen', 'dairy', 379),
  item('bananas', 'Bananas, bunch', 'produce', 189),
  item('apples', 'Gala apples, 3 lb bag', 'produce', 475),
  item('spinach', 'Baby spinach, 5 oz', 'produce', 299),
  item('beans', 'Trimmed green beans, 1 lb', 'produce', 397),
  item('onions', 'Yellow onions, 3 lb bag', 'produce', 249),
  item('oats', 'Old fashioned oats, 42 oz', 'pantry', 429),
  item('bread', 'Bakery dinner rolls, 12 count', 'bakery', 349),
  item('rice', 'Long grain rice, 5 lb', 'pantry', 649)
];

const jollof = [
  item('chicken-thighs', 'Chicken thighs, 5 lb family pack', 'poultry', 1497),
  item('scotch-bonnet', 'Scotch bonnet peppers, 4 oz', 'produce', 349),
  item('tomato-paste', 'Double concentrated tomato paste, 4.5 oz', 'pantry', 219),
  item('plantains', 'Yellow plantains, pair', 'produce', 169, 3)
];

const mild = [
  item('chicken-breasts', 'Chicken breasts, 4 lb family pack', 'poultry', 1596),
  item('sweet-potato', 'Sweet potatoes, 3 lb bag', 'produce', 429),
  item('carrots', 'Carrots, 2 lb bag', 'produce', 249),
  item('peas', 'Frozen peas, 12 oz', 'frozen', 165, 2)
];

const femi = [
  item('chips', 'Sea salt potato chips, party size', 'snacks', 599),
  item('energy', 'Rush Zero Sugar energy drinks, 4 × 12 fl oz', 'beverages', 849)
];

const substitutes = [
  item('whole-milk', 'Meadow Lane regular whole milk, half gallon', 'dairy', 429, 2),
  item('lf-milk-alt', 'Clover Hill lactose-free milk, half gallon', 'dairy', 449, 2)
];

module.exports = { staples, jollof, mild, femi, substitutes, item };
