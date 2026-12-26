// DOM and formatting helpers. Text is always inserted as text, never HTML.
export function h(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === false || v == null) continue;
    if (k === 'class') node.className = v;
    else if (k.startsWith('on')) node.addEventListener(k.slice(2), v);
    else if (k === 'dataset') Object.assign(node.dataset, v);
    else node.setAttribute(k, v === true ? '' : v);
  }
  for (const c of children.flat(Infinity)) if (c != null && c !== false) node.append(c instanceof Node ? c : document.createTextNode(String(c)));
  return node;
}

let zone = 'America/Los_Angeles';
export const setZone = z => { zone = z; };
export const getZone = () => zone;
const fmt = (opts, z = zone) => new Intl.DateTimeFormat('en-US', {timeZone: z, ...opts});
export const day = (iso, z) => fmt({weekday: 'short', month: 'short', day: 'numeric'}, z).format(new Date(iso));
export const longDay = (iso, z) => fmt({weekday: 'long', month: 'long', day: 'numeric'}, z).format(new Date(iso));
export const time = (iso, z) => fmt({hour: 'numeric', minute: '2-digit'}, z).format(new Date(iso));
export const dayTime = (iso, z) => `${day(iso, z)}, ${time(iso, z)}`;
export const shortDate = (iso, z) => fmt({month: 'short', day: 'numeric', year: 'numeric'}, z).format(new Date(iso));
export const zoneName = (iso, z) => fmt({timeZoneName: 'short'}, z).formatToParts(new Date(iso)).find(p => p.type === 'timeZoneName')?.value || '';
// A calendar date (YYYY-MM-DD) shown without zone conversion.
export const calDay = (date, opts = {weekday: 'short', month: 'short', day: 'numeric'}) => new Intl.DateTimeFormat('en-US', {timeZone: 'UTC', ...opts}).format(new Date(date + 'T12:00:00Z'));
export const money = cents => (cents < 0 ? '−' : '') + '$' + (Math.abs(cents) / 100).toFixed(2);

// ISO week helpers for routes: "2026w49" in data, "2026-W49" in the address bar.
export const routeWeek = w => w.replace('w', '-W');
export const dataWeek = r => { const m = /^(\d{4})-W(\d{2})$/.exec(r || ''); return m ? `${m[1]}w${m[2]}` : null; };
export function mondayOf(week) {
  const [y, n] = week.split('w').map(Number);
  const jan4 = Date.UTC(y, 0, 4), dow = (new Date(jan4).getUTCDay() + 6) % 7;
  return new Date(jan4 - dow * 864e5 + (n - 1) * 7 * 864e5).toISOString().slice(0, 10);
}
export function weekRange(week) {
  const start = mondayOf(week), end = new Date(Date.parse(start + 'T12:00:00Z') + 6 * 864e5).toISOString().slice(0, 10);
  const a = calDay(start, {month: 'short', day: 'numeric'}), b = calDay(end, start.slice(5, 7) === end.slice(5, 7) ? {day: 'numeric'} : {month: 'short', day: 'numeric'});
  return `${a} – ${b}`;
}
export function countdown(fromIso, toIso) {
  const ms = Date.parse(toIso) - Date.parse(fromIso);
  if (ms <= 0) return 'closed';
  const d = Math.floor(ms / 864e5), hr = Math.floor(ms % 864e5 / 36e5), mi = Math.floor(ms % 36e5 / 6e4);
  return d ? `${d} day${d === 1 ? '' : 's'} ${hr} hr` : hr ? `${hr} hr ${mi} min` : `${mi} min`;
}

export const ALLERGEN_LABEL = {milk: 'Milk', egg: 'Egg', fish: 'Fish', shellfish: 'Shellfish', tree_nut: 'Tree nuts', peanut: 'Peanuts', wheat: 'Wheat', soy: 'Soy', sesame: 'Sesame'};
export const DIET_LABEL = {vegetarian: 'Veggie', vegan: 'Vegan', pescatarian: 'Pescatarian', calorie_smart: 'Calorie Smart', carb_smart: 'Carb Smart',
  family_friendly: 'Family Friendly', quick: 'Quick', spicy: 'Spicy', high_protein: 'High Protein'};
export const STATUS_LABEL = {open: 'Upcoming', skipped: 'Skipped', paused: 'Paused', not_scheduled: 'No delivery', locked: 'Being prepared',
  in_transit: 'On its way', delayed: 'Running late', delivered: 'Delivered', lost: 'Lost in transit', not_shipped: 'Not shipped'};
export const ISSUE_LABEL = {missing_ingredient: 'Missing ingredient', damaged_ingredient: 'Damaged ingredient', late_delivery: 'Late delivery', lost_box: 'Box never arrived'};
export const REASON_LABEL = {too_expensive: 'It\'s too expensive', traveling: 'I\'m traveling', diet_changed: 'My diet changed', too_much_food: 'Too much food',
  quality: 'Quality wasn\'t right', other: 'Something else'};

export function picture(recipe, cls = 'dish') {
  if (recipe.image) return h('img', {class: cls, src: '/' + recipe.image.replace(/^\/+/, ''), alt: recipe.title, loading: 'lazy', width: 640, height: 480});
  return h('div', {class: cls + ' dish-missing', role: 'img', 'aria-label': recipe.title}, h('span', {}, recipe.title));
}
