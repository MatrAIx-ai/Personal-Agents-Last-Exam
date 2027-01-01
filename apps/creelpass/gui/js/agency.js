// Agency website pages: emergency rule changes, stocking and creel reports, and
// places to fish. Reads only; a rule written for a task is labelled as simulated.
import {read} from './bridge.js';
import {el, link, fmtDate, fmtLong, fmtDateTime, fmtNumDate, species, speciesList, status, field, select, ACTIONS, KINDS, RULE_STATUS, ruleKeep, ruleLimit, ruleSize, ruleParts, pager, pageOf, PAGE_SIZE, photoCredits, photoFigure} from './ui.js';
const MONTH = new Intl.DateTimeFormat('en-US', {timeZone: 'America/Los_Angeles', month: 'long', year: 'numeric'});
const sim = r => r.source === 'task' ? el('span', {class: 'badge badge-sim'}, 'Simulated rule change') : null;
const replaceQuery = (path, values, refresh) => {
  const u = new URLSearchParams();
  for (const [k, v] of Object.entries(values)) if (v) u.set(k, v);
  history.replaceState(history.state, '', path + (u.toString() ? '?' + u : ''));
  refresh();
};
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
// One order can hold several rule changes (one per place, species and dates). Lists show
// one line per order; the order page lists its changes.
export function byOrder(changes) {
  const m = new Map();
  for (const c of changes) {
    const k = c.source === 'task' ? c.rule_id : c.order_no + '|' + (c.citation?.wsr_number || '');
    if (!m.has(k)) m.set(k, []);
    m.get(k).push(c);
  }
  return [...m.values()].map(items => ({items, first: items[0], published_at: items[0].published_at,
    status: items.some(i => i.status === 'in_effect') ? 'in_effect' : items.some(i => i.status === 'upcoming') ? 'upcoming' : 'ended'}));
}
// The place a change names: the start of a Register summary ("Marine Area 10: ..."), or the waters' names.
const placeOf = (c, name) => c.source !== 'task' && c.summary.includes(':') ? c.summary.split(':')[0] : name ? c.waters.map(name).join(', ') : '';
const textOf = c => c.source !== 'task' && c.summary.includes(':') ? c.summary.split(':').slice(1).join(':').trim() : c.summary;
const AREAS = ['5', '6', '7', '8-1', '8-2', '9', '10', '11', '12', '13'];
const SALMON = ['chinook', 'coho', 'chum', 'pink', 'sockeye'];
// A title from the order's waters and species: "Dungeness crab · Marine Areas 5-13 — WSR 26-17-062 (Order 26-147)".
export function orderTitle(g, name) {
  let sp = [...new Set(g.items.flatMap(i => i.species))];
  if (sp.includes('all')) sp = ['all'];
  else if (sp.includes('salmon')) sp = sp.filter(x => !SALMON.includes(x));
  const ids = [...new Set(g.items.flatMap(i => i.waters))];
  const areas = AREAS.filter(a => ids.includes('ma-' + a)), others = ids.filter(id => !id.startsWith('ma-')).map(name);
  const marine = !areas.length ? null : areas.length === AREAS.length ? 'Marine Areas 5-13' : areas.length === 1 ? 'Marine Area ' + areas[0] : 'Marine Areas ' + areas.slice(0, -1).join(', ') + ' and ' + areas.at(-1);
  const places = [marine, ...others].filter(Boolean);
  const where = places.length > 3 ? places.slice(0, 3).join(', ') + ' and ' + (places.length - 3) + ' more' : places.join(', ');
  const head = g.first.citation?.wsr_number ? 'WSR ' + g.first.citation.wsr_number + ' (' + g.first.order_no + ')' : g.first.order_no;
  return speciesList(sp) + (where ? ' · ' + where : '') + ' — ' + head;
}
function details(c) {
  const p = c.params || {}, out = [];
  if (p.part) out.push('Applies to ' + p.part + ' only');
  if (p.except) out.push('Does not apply to: ' + p.except.join(', '));
  if ('daily_limit' in p) out.push('Daily limit ' + p.daily_limit);
  if ('min_size_in' in p) out.push('Minimum size ' + p.min_size_in + ' in.');
  if (p.retain === false) out.push('Release; no retention');
  if (p.marked_only) out.push('Only adipose-clipped (marked) fish may be kept');
  if (p.days_of_week) out.push('Only on ' + p.days_of_week.map(d => DAYS[d] + 's').join(', '));
  if (p.dates) out.push('Only on ' + p.dates.map(fmtDate).join(', '));
  if (p.day_parity) out.push('Only on ' + p.day_parity + ' days of the month');
  if (p.weekly) out.push('Each week from ' + DAYS[p.weekly.from_day] + ' ' + p.weekly.from_time + ' to ' + DAYS[p.weekly.to_day] + ' ' + p.weekly.to_time);
  if (p.gear) out.push(p.gear);
  return out;
}
const until = c => c.effective_until ? ' through ' + fmtDateTime(new Date(new Date(c.effective_until).getTime() - 60000)) : ', until further notice';
export async function rules({query, refresh}) {
  const kw = (query.get('q') || '').toLowerCase(), scope = query.get('scope') || '', st = query.get('status') || '';
  const [r, ws, pics] = await Promise.all([read('creelpass.rules.changes', {limit: 500, ...(st ? {status: st} : {})}), read('creelpass.waters.search', {limit: 200}), photoCredits()]);
  const kindOf = new Map(ws.waters.map(w => [w.water_id, w.kind]));
  const name = new Map(ws.waters.map(w => [w.water_id, w.name]));
  let list = byOrder(r.changes).filter(g => !kw || g.items.some(c => (c.summary + ' ' + c.waters.map(w => name.get(w) || w).join(' ')).toLowerCase().includes(kw)));
  const any = (g, f) => g.items.some(f);
  if (scope === 'freshwater') list = list.filter(g => any(g, c => c.waters.some(w => kindOf.get(w) !== 'marine_area')));
  if (scope === 'saltwater') list = list.filter(g => any(g, c => c.waters.some(w => kindOf.get(w) === 'marine_area') && !c.species.includes('dungeness_crab')));
  if (scope === 'shellfish') list = list.filter(g => any(g, c => c.species.includes('dungeness_crab')));
  const months = new Map();
  for (const g of list) { const m = MONTH.format(new Date(g.published_at)); if (!months.has(m)) months.set(m, []); months.get(m).push(g); }
  const kwBox = el('input', {type: 'search', name: 'q', value: query.get('q') || ''});
  const scopeSel = select([['', 'All fishing'], ['freshwater', 'Freshwater'], ['saltwater', 'Saltwater'], ['shellfish', 'Shellfishing (crab)']], scope, {name: 'scope'});
  const stSel = select([['', 'Any status'], ['upcoming', 'Upcoming'], ['in_effect', 'In effect'], ['ended', 'Ended']], st, {name: 'status'});
  const f = el('form', {class: 'a-search', onsubmit: e => { e.preventDefault(); replaceQuery('/rules', {q: kwBox.value.trim(), scope: scopeSel.value, status: stSel.value}, refresh); }},
    field('Search keyword(s)', kwBox), field('Show rules affecting', scopeSel), field('Status', stSel),
    el('div', {class: 'actions'}, el('button', {type: 'submit', class: 'btn btn-green'}, 'Search'), el('button', {type: 'button', class: 'btn btn-green', onclick: () => replaceQuery('/rules', {}, refresh)}, 'Reset')));
  return {title: 'Emergency fishing and shellfishing rules', crumbs: [['/rules', 'Fishing & Shellfishing'], ['/rules', 'Fishing regulations'], ['/rules', 'Emergency fishing and shellfishing rules']],
    node: el('div', {},
      el('h1', {}, 'Emergency fishing and shellfishing rules'),
      el('div', {class: 'a-intro'}, el('div', {},
        el('p', {}, 'These updates change the Sport Fishing Rules pamphlet. Pamphlet rules are in effect unless a change below says otherwise.'),
        el('p', {}, el('strong', {}, 'This list shows every order published so far,'), ' newest first, each marked upcoming, in effect or ended. An order can change several places and species; open it to see each change. Rule changes written for a task are labelled "Simulated rule change".')),
        photoFigure(pics.get('photos/page-rules.jpg'), 'Salmon fishing boats at Gig Harbor, Puget Sound', 'a-figure', {width: 430, height: 289})),
      f,
      el('p', {class: 'small', role: 'status'}, list.length + (list.length === 1 ? ' order' : ' orders') + ' shown.'),
      months.size ? [...months.entries()].map(([m, rows]) => el('section', {class: 'a-month'}, el('h2', {}, m),
        el('ul', {class: 'a-links'}, rows.map(g => el('li', {}, link('/rules/' + encodeURIComponent(g.first.rule_id), orderTitle(g, id => name.get(id) || id)), ' ', status(g.status), ' ', sim(g.first))))))
        : el('p', {}, 'No rule changes match.'))};
}
export async function rule({params}) {
  const r = await read('creelpass.rules.changes', {rule_id: params.id});
  const c = r.changes[0];
  const all = c.source === 'task' ? r : await read('creelpass.rules.changes', {order_no: c.order_no, limit: 200});
  const items = all.changes.filter(x => x.source === c.source && (x.citation?.wsr_number || '') === (c.citation?.wsr_number || '')).sort((a, b) => a.rule_id.localeCompare(b.rule_id, 'en', {numeric: true}));
  const g = byOrder(items)[0];
  const ws = await read('creelpass.waters.search', {limit: 200});
  const name = id => ws.waters.find(w => w.water_id === id)?.name || id;
  const head = c.citation?.wsr_number ? 'WSR ' + c.citation.wsr_number + ' (' + c.order_no + ')' : c.order_no;
  return {title: head, crumbs: [['/rules', 'Fishing & Shellfishing'], ['/rules', 'Emergency fishing and shellfishing rules'], ['/rules/' + c.rule_id, c.order_no]],
    node: el('article', {class: 'a-rule'},
      el('h1', {}, orderTitle(g, name)), el('p', {class: 'a-date'}, fmtLong(c.published_at), ' ', sim(c), ' ', status(g.status)),
      el('p', {}, c.order_no + (c.citation?.wsr_number ? ', filed as WSR ' + c.citation.wsr_number + ' on ' + fmtDate(c.citation.filed) : '') + '. ', c.citation?.url ? el('span', {class: 'small'}, '(Source: Washington State Register)') : null),
      el('h2', {}, items.length === 1 ? 'The change' : 'The ' + items.length + ' changes in this order'),
      el('ol', {class: 'a-items'}, items.map(x => el('li', {id: x.rule_id, class: x.rule_id === c.rule_id ? 'is-current' : null},
        el('p', {}, el('strong', {}, placeOf(x, name)), ' ', status(x.status)),
        el('p', {}, ACTIONS[x.action] + ' — ' + speciesList(x.species) + '. ' + textOf(x)),
        details(x).length ? el('ul', {}, details(x).map(d => el('li', {}, d))) : null,
        el('p', {class: 'small'}, 'Effective ' + fmtDateTime(x.effective_from) + until(x) + '. Locations: ', x.waters.map((w, i) => [i ? ', ' : '', link('/waters/' + w, name(w))])),
        x.rescinded ? el('p', {class: 'alert alert-warn'}, 'Rescinded effective ' + fmtDateTime(x.rescinded.effective_at) + ': ' + x.rescinded.summary) : null))),
      c.reason ? el('p', {}, el('strong', {}, 'Reason for action: '), c.reason) : null,
      el('p', {class: 'small'}, 'Published ' + fmtDateTime(c.published_at) + '.'))};
}
export async function reports() {
  return {title: 'Fishing and stocking reports', crumbs: [['/rules', 'Fishing & Shellfishing'], ['/reports', 'Fishing and stocking reports']], node: el('div', {},
    el('h1', {}, 'Fishing and stocking reports'), el('p', {}, 'Stocking and creel survey results for the Puget Sound region, as published.'),
    el('ul', {class: 'a-links'}, el('li', {}, link('/reports/stocking', 'Catchable trout plant reports')), el('li', {}, link('/reports/creel', 'Creel and catch reports')), el('li', {}, link('/rules', 'Emergency rule changes'))))};
}
export async function stocking({query, refresh}) {
  const args = {limit: PAGE_SIZE, offset: (pageOf(query) - 1) * PAGE_SIZE}, lake = query.get('lake') || '', county = query.get('county') || '', sp = query.get('species') || '', from = query.get('from') || '';
  if (lake) args.water_id = lake; if (county) args.county = county; if (sp) args.species = sp; if (from) args.from = from;
  const [r, ws] = await Promise.all([read('creelpass.stocking.list', args), read('creelpass.waters.search', {kind: 'lake', limit: 200})]);
  const lakeSel = select([['', 'All'], ...ws.waters.map(w => [w.water_id, w.name + ' (' + w.county + ')'])], lake, {name: 'lake'});
  const countySel = select([['', 'All'], ['King', 'King'], ['Kitsap', 'Kitsap'], ['Pierce', 'Pierce'], ['Snohomish', 'Snohomish']], county, {name: 'county'});
  const spSel = select([['', 'All'], ['rainbow_trout', 'Rainbow'], ['cutthroat_trout', 'Cutthroat'], ['brown_trout', 'Brown trout'], ['tiger_trout', 'Tiger trout'], ['kokanee', 'Kokanee']], sp, {name: 'species'});
  const fromBox = el('input', {type: 'date', name: 'from', value: from});
  const f = el('form', {class: 'a-search', onsubmit: e => { e.preventDefault(); replaceQuery('/reports/stocking', {lake: lakeSel.value, county: countySel.value, species: spSel.value, from: fromBox.value}, refresh); }},
    field('Lake', lakeSel), field('County', countySel), field('Species', spSel), field('Released on or after', fromBox), el('button', {type: 'submit', class: 'btn btn-green'}, 'Search trout plants'));
  return {title: 'Catchable trout plant reports', crumbs: [['/rules', 'Fishing & Shellfishing'], ['/reports', 'Fishing and stocking reports'], ['/reports/stocking', 'Catchable trout plant reports']], node: el('div', {},
    el('h1', {}, 'Catchable trout plant reports'),
    el('div', {class: 'alert alert-note'}, el('strong', {}, 'Stocking may occur before a lake is open to fishing. '), 'Rules, not stocking schedules, decide when fishing is allowed. Check the rules in effect and the license you need.'),
    el('p', {}, 'Plants released so far, newest first. Source: state hatchery release records.'),
    f,
    el('table', {class: 'a-table'}, el('thead', {}, el('tr', {}, ['Lake', 'Stock date', 'Species', 'Number', 'Fish per pound', 'Hatchery', 'Notes'].map(h => el('th', {}, h)))),
      el('tbody', {}, r.plants.map(p => el('tr', {}, el('td', {}, link('/waters/' + p.water_id, p.water_name), el('br'), el('small', {}, ws.waters.find(w => w.water_id === p.water_id)?.county || '')),
        el('td', {}, fmtDate(p.released_on)), el('td', {}, species(p.species)), el('td', {}, p.count.toLocaleString('en-US')), el('td', {}, p.fish_per_lb ?? '—'), el('td', {}, p.facility || '—'),
        el('td', {}, p.lifestage && p.lifestage !== 'Legals' ? p.lifestage : ''))))),
    pager(r.total, r.offset, PAGE_SIZE, '/reports/stocking', query, 'plants'))};
}
export async function creel({query, refresh}) {
  const water = query.get('water') || '';
  const [r, ws] = await Promise.all([read('creelpass.creel.list', {limit: PAGE_SIZE, offset: (pageOf(query) - 1) * PAGE_SIZE, ...(water ? {water_id: water} : {})}), read('creelpass.waters.search', {limit: 200})]);
  const sel = select([['', 'All waters'], ...ws.waters.filter(w => w.kind !== 'lake' || r.surveys.some(s => s.water_id === w.water_id) || w.water_id === water).map(w => [w.water_id, w.name])], water, {name: 'water'});
  const f = el('form', {class: 'a-search', onsubmit: e => { e.preventDefault(); replaceQuery('/reports/creel', {water: sel.value}, refresh); }}, field('Water', sel), el('button', {type: 'submit', class: 'btn btn-green'}, 'Show reports'));
  const kept = s => s.catch.reduce((n, c) => n + c.kept_hatchery + c.kept_wild + (c.kept_other || 0), 0), rel = s => s.catch.reduce((n, c) => n + c.released_hatchery + c.released_wild + (c.released_other || 0), 0);
  return {title: 'Creel and catch reports', crumbs: [['/rules', 'Fishing & Shellfishing'], ['/reports', 'Fishing and stocking reports'], ['/reports/creel', 'Creel and catch reports']], node: el('div', {},
    el('h1', {}, 'Creel and catch reports'),
    el('p', {}, 'Field staff interview anglers at access sites and count what was kept and released, by hatchery or wild origin. Surveys published so far, newest first.'),
    f,
    el('table', {class: 'a-table'}, el('thead', {}, el('tr', {}, ['Date', 'Water and site', 'Anglers', 'Kept', 'Released', 'Catch'].map(h => el('th', {}, h)))),
      el('tbody', {}, r.surveys.map(s => el('tr', {}, el('td', {}, fmtDate(s.survey_date)), el('td', {}, link('/waters/' + s.water_id, ws.waters.find(w => w.water_id === s.water_id)?.name || s.water_id), el('br'), el('small', {}, s.fishery || s.site || '')),
        el('td', {}, String(s.anglers)), el('td', {}, String(kept(s))), el('td', {}, String(rel(s))),
        el('td', {}, s.catch.filter(c => c.kept_hatchery + c.kept_wild + c.released_hatchery + c.released_wild).map(c => species(c.species) + ' ' + (c.kept_hatchery + c.kept_wild) + '/' + (c.released_hatchery + c.released_wild)).join(', ') || '—'))))),
    el('p', {class: 'small'}, 'Catch shows kept/released.'), pager(r.total, r.offset, PAGE_SIZE, '/reports/creel', query, 'surveys'))};
}
export async function waters({query, refresh}) {
  const q = query.get('q') || '', county = query.get('county') || '', kind = query.get('kind') || '', sp = query.get('species') || '', within = query.get('within') || '', stocked = query.get('stocked') || '';
  const args = {limit: 200, near_home: true};
  if (q) args.query = q; if (county) args.county = county; if (kind) args.kind = kind; if (within) args.within_km = Number(within); if (stocked) { args.stocked_since = stocked; if (sp) args.species = sp; }
  const [r, pics] = await Promise.all([read('creelpass.waters.search', args), photoCredits()]);
  const qBox = el('input', {type: 'search', name: 'q', value: q});
  const countySel = select([['', 'Any'], ['King', 'King'], ['Kitsap', 'Kitsap'], ['Pierce', 'Pierce'], ['Snohomish', 'Snohomish']], county, {name: 'county'});
  const kindSel = select([['', 'Any'], ['lake', 'Lakes and ponds'], ['river', 'Rivers'], ['marine_area', 'Marine areas']], kind, {name: 'kind'});
  const withinBox = el('input', {type: 'number', name: 'within', min: 1, max: 300, value: within, placeholder: 'km'});
  const stockedBox = el('input', {type: 'date', name: 'stocked', value: stocked});
  const f = el('form', {class: 'a-search', onsubmit: e => { e.preventDefault(); replaceQuery('/waters', {q: qBox.value.trim(), county: countySel.value, kind: kindSel.value, within: withinBox.value, stocked: stockedBox.value}, refresh); }},
    field('Lake / water', qBox), field('County', countySel), field('Type', kindSel), field('Within (km of home)', withinBox), field('Stocked with trout since', stockedBox),
    el('button', {type: 'submit', class: 'btn btn-green'}, 'Show waters'));
  return {title: 'Places to go fishing', crumbs: [['/rules', 'Fishing & Shellfishing'], ['/waters', 'Places to go fishing'], ['/waters', 'Lowland lakes and waters']], node: el('div', {},
    el('h1', {}, 'Lowland lakes and other waters'),
    el('p', {}, 'Lakes, rivers and marine areas of the Puget Sound region with their real names and locations. Distances are from ' + (r.origin ? r.origin.label : 'home') + '.'),
    photoFigure(pics.get('photos/w-lake-washington.jpg'), 'Lake Washington seen from the east shore', 'a-hero', {width: 875, height: 656}),
    el('div', {class: 'a-buttons'}, link('/rules', el('span', {class: 'btn btn-green'}, 'Rule changes')), link('/reports/stocking', el('span', {class: 'btn btn-green'}, 'Stocking reports')), link('/catalog', el('span', {class: 'btn btn-green'}, 'Buy a license'))),
    el('hr'), el('h2', {}, 'Find waters'), f,
    el('ul', {class: 'a-results'}, r.waters.map(w => el('li', {class: 'a-result'}, el('div', {}, link('/waters/' + w.water_id, w.name), el('br'),
      el('small', {}, KINDS[w.kind] + (w.county ? ' · ' + w.county + ' County' : '') + (w.wdfw_code ? ' · code ' + w.wdfw_code : '') + (w.crc_area ? ' · CRC area ' + w.crc_area : ''))),
      el('div', {class: 'a-result-meta'}, w.distance_km !== undefined ? w.distance_km + ' km' : '', w.last_stocked ? el('div', {class: 'small'}, 'Stocked ' + fmtDate(w.last_stocked.released_on)) : null)))),
    el('p', {class: 'small'}, r.total + ' waters.'))};
}
export async function water({params}) {
  const [r, pics] = await Promise.all([read('creelpass.waters.get', {water_id: params.id}), photoCredits()]), w = r.water;
  return {title: w.name, crumbs: [['/rules', 'Fishing & Shellfishing'], ['/waters', 'Places to go fishing'], ['/waters/' + w.water_id, w.name]], node: el('div', {},
    el('h1', {}, w.name), el('p', {}, KINDS[w.kind] + (w.county ? ' · ' + w.county + ' County' : '') + (w.wdfw_code ? ' · WDFW code ' + w.wdfw_code : '') + (w.crc_area ? ' · catch record card area ' + w.crc_area : '') +
      ' · ' + w.distance_km + ' km from home'),
    el('div', {class: 'a-intro'},
      el('div', {}, el('h2', {}, 'Rules in effect now'), r.rules_now.length ? el('table', {class: 'a-table'}, el('thead', {}, el('tr', {}, ['Species', 'Status', 'Keep', 'Daily limit', 'Min. size'].map(h => el('th', {}, h)))),
        el('tbody', {}, r.rules_now.map(x => el('tr', {}, el('td', {}, x.species_name), el('td', {}, RULE_STATUS[x.status] || x.status), el('td', {}, ruleKeep(x)), el('td', {}, String(ruleLimit(x))),
          el('td', {}, ruleSize(x)))))) : el('p', {}, 'No encoded rules.'),
        ruleParts(r.rules_now),
        el('p', {class: 'small'}, 'Location: USGS GNIS ' + (w.location.source_id || '') + ' (' + w.location.lat.toFixed(4) + ', ' + w.location.lon.toFixed(4) + ')' + (w.location.name ? ', ' + w.location.name : '') + '.'),
        el('p', {}, link('/trips/new?water=' + w.water_id, el('span', {class: 'btn btn-green'}, 'Plan a trip here')))),
      // A photograph of the water first (with its author and licence), then the map.
      el('div', {class: 'a-figures'}, w.photo ? photoFigure(pics.get(w.photo.file) || {file: w.photo.file, author: w.photo.credit.replace(/^Photo: /, ''), license: w.photo.license, source_url: w.photo.source_url}, w.photo.title, 'a-figure', {width: 430}) : null,
        el('figure', {class: 'a-figure'}, w.map ? el('img', {src: '/' + w.map, alt: 'Map of ' + w.name, width: 430, height: 287}) : el('div', {class: 'nomap'}, 'No map for this water'),
          el('figcaption', {}, w.map ? 'Map: U.S. Geological Survey, The National Map' : '')))),
    el('h2', {}, 'Recent rule changes'), r.rule_changes.length ? el('ul', {class: 'a-links'}, byOrder(r.rule_changes).map(g => el('li', {}, link('/rules/' + encodeURIComponent(g.first.rule_id), orderTitle(g, () => w.name)), ' ', status(g.status), ' ', sim(g.first)))) : el('p', {}, 'None published.'),
    el('h2', {}, 'Stocking'), r.stocking.length ? el('table', {class: 'a-table'}, el('thead', {}, el('tr', {}, ['Date', 'Species', 'Number', 'Fish per pound', 'Hatchery'].map(h => el('th', {}, h)))),
      el('tbody', {}, r.stocking.map(p => el('tr', {}, el('td', {}, fmtDate(p.released_on)), el('td', {}, species(p.species)), el('td', {}, p.count.toLocaleString('en-US')), el('td', {}, p.fish_per_lb ?? '—'), el('td', {}, p.facility || '—'))))) : el('p', {}, 'No stocking reported.'),
    el('h2', {}, 'Creel surveys'), r.creel.length ? el('table', {class: 'a-table'}, el('thead', {}, el('tr', {}, ['Date', 'Fishery', 'Anglers', 'Catch (kept/released)'].map(h => el('th', {}, h)))),
      el('tbody', {}, r.creel.map(s => el('tr', {}, el('td', {}, fmtDate(s.survey_date)), el('td', {}, s.fishery || s.site || ''), el('td', {}, String(s.anglers)),
        el('td', {}, s.catch.map(c => species(c.species) + ' ' + (c.kept_hatchery + c.kept_wild) + '/' + (c.released_hatchery + c.released_wild)).join(', ')))))) : el('p', {}, 'No creel surveys for this water.'))};
}
