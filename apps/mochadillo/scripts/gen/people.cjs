'use strict';
// Maren's colleagues and what they drink: the lines of office runs, saved orders and her own orders. People appear only
// as line labels, for_name and person_ref (DESIGN.md section 1); Theo (her partner) is a label only.
const P = {Maren:'person-maren', Ruth:'person-ruth', Sam:'person-sam', Dana:'person-dana', Luis:'person-luis', Elise:'person-elise', Priya:'person-priya',
  Owen:'person-owen', Mei:'person-mei', Jonah:'person-jonah'};
const o = (option_id, qty = 1) => ({option_id, qty});
// A line; who is a colleague's first name (label, for_name, person_ref), another label, or null.
function line(item_id, size, options = [], who = null, qty = 1, removed = []) {
  const person = who && P[who] ? P[who] : null;
  return {item_id, size, options, removed, qty, label:who, for_name:person ? who : null, person_ref:person};
}
// Maren's seasonal favorites, in preference order (fall before holiday, so the maple pecan latte holds through November).
const SEASONAL = [['2025-03-20', '2025-05-31', 'itm-lavender-latte'], ['2025-06-01', '2025-08-31', 'itm-coconut-cold-brew'], ['2025-09-04', '2025-11-30', 'itm-apple-chai'],
  ['2025-11-06', '2026-01-06', 'itm-cardamom-mocha'], ['2026-03-19', '2026-05-31', 'itm-honey-almond-latte'], ['2026-06-01', '2026-08-31', 'itm-watermelon-cooler'],
  ['2026-09-03', '2026-11-30', 'itm-maple-pecan-latte'], ['2026-11-05', '2027-01-06', 'itm-gingerbread-oat-latte']];
const seasonalFor = date => (SEASONAL.find(([a, b]) => a <= date && date <= b) || [null, null, null])[2];
const summer = date => date.slice(5) >= '05-20' && date.slice(5) <= '09-10';

function usual(name, date, who = name) {
  switch (name) {
    case 'Maren': return line('itm-latte', 'M', [o('opt-syrup-vanilla')], who);
    case 'Ruth': return date < '2025-06-12' ? line('itm-chai-iced', 'M', [o('opt-foam-sweet')], who) : line('itm-chai-iced', 'M', [o('opt-milk-oat'), o('opt-foam-sweet')], who);
    case 'Sam': return line('itm-latte', 'M', [o('opt-milk-oat')], who);
    case 'Dana': return line('itm-mocha', 'M', [], who);
    case 'Luis': return line('itm-tea-hot', 'L', [], who);
    case 'Elise': return line('itm-drip', 'L', [o('opt-syrup-vanilla')], who);
    case 'Priya': return date < '2026-01-31' ? line('itm-latte', 'M', [o('opt-syrup-toffee', 2)], who) : line('itm-latte', 'M', [o('opt-syrup-caramel', 2)], who);
    case 'Owen': return line('itm-mocha', 'M', [], who);
    case 'Mei': return summer(date) ? line('itm-latte-iced', 'M', [o('opt-milk-almond')], who) : line('itm-latte', 'M', [o('opt-milk-almond')], who);
    case 'Jonah': return line('itm-cold-brew', 'L', [o('opt-foam-sweet')], who);
    default: throw new Error('Unknown colleague ' + name);
  }
}
const SEASONAL_SIZE = {'itm-coconut-cold-brew':'M', 'itm-watermelon-cooler':'M'};
// Maren's own drink on a date: her usual, a seasonal drink, drip or cold brew.
function marenDrink(r, date, who = null) {
  const s = seasonalFor(date);
  const pick = r.weighted([['usual', 45], ['seasonal', s ? 30 : 0], ['drip', 15], ['cold', summer(date) ? 12 : 2], ['chai', 5], ['americano', 4]]);
  if (pick === 'seasonal') return line(s, SEASONAL_SIZE[s] || r.pick(['M', 'M', 'L']), [], who);
  if (pick === 'drip') return line('itm-drip', r.pick(['M', 'M', 'L']), r.chance(0.3) ? [o('opt-splash-oat')] : [], who);
  if (pick === 'cold') return line('itm-cold-brew', 'M', r.chance(0.4) ? [o('opt-foam-sweet')] : [], who);
  if (pick === 'chai') return line('itm-chai-hot', 'M', [o('opt-milk-oat')], who);
  if (pick === 'americano') return line('itm-americano', 'M', [], who);
  return line('itm-latte', r.chance(0.8) ? 'M' : 'L', [o('opt-syrup-vanilla')], who);
}
const PASTRIES = ['itm-croissant', 'itm-muffin', 'itm-scone', 'itm-banana-bread', 'itm-choc-croissant', 'itm-bagel', 'itm-egg-sandwich', 'itm-oatmeal'];
function pastry(r, date, who = null) {
  const pool = PASTRIES.filter(id => id !== 'itm-egg-cups' || date >= '2026-02-02').concat(date >= '2025-11-03' ? ['itm-cinnamon-roll'] : [], date >= '2026-02-02' ? ['itm-egg-cups'] : []);
  const id = r.pick(pool);
  const opts = id === 'itm-croissant' && r.chance(0.3) ? [o('opt-warmed')] : id === 'itm-bagel' ? [o('opt-food-cream-cheese')] : id === 'itm-egg-sandwich' && r.chance(0.4) ? [o('opt-warmed')] : [];
  return line(id, 'one', opts, who);
}
function lunch(r, who = null) {
  const id = r.pick(['itm-turkey-pesto', 'itm-chicken-wrap', 'itm-caprese', 'itm-protein-box']);
  return line(id, 'one', id === 'itm-turkey-pesto' || id === 'itm-caprese' ? [o('opt-warmed')] : [], who);
}
function lunchDrink(r, date, who = null) {
  return r.weighted([[line('itm-tea-iced', 'M', [], who), summer(date) ? 4 : 1], [line('itm-lemonade', 'M', [], who), summer(date) ? 3 : 0.5],
    [line('itm-cooler-berry', 'M', [], who), summer(date) ? 2 : 0.5], [line('itm-tea-green', 'M', [], who), 2], [line('itm-drip', 'M', [], who), 2], [line('itm-cold-brew', 'M', [], who), 2]]);
}
// Theo (Maren's partner) on weekends: a label only.
function theo(r, date) {
  return r.pick([line('itm-americano', 'L', [], 'Theo'), line('itm-cold-brew', 'M', [], 'Theo'), line('itm-cappuccino', 'M', [], 'Theo'), line('itm-flat-white', 'M', [], 'Theo')]);
}
const COLLEAGUES = ['Ruth', 'Sam', 'Dana', 'Luis', 'Elise', 'Priya', 'Owen', 'Mei', 'Jonah'];

module.exports = {P, o, line, usual, marenDrink, pastry, lunch, lunchDrink, theo, seasonalFor, COLLEAGUES, SEASONAL};
