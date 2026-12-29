// Agency website pages: emergency rule changes, stocking and creel reports, and
// places to fish. Reads only; a rule written for a task is labelled as simulated.
import {read} from './bridge.js';
import {el, link, fmtDate, fmtLong, fmtDateTime, fmtNumDate, species, speciesList, status, field, select, ACTIONS, KINDS} from './ui.js';
const MONTH = new Intl.DateTimeFormat('en-US', {timeZone: 'America/Los_Angeles', month: 'long', year: 'numeric'});
const sim = r => r.source === 'task' ? el('span', {class: 'badge badge-sim'}, 'Simulated rule change') : null;
const replaceQuery = (path, values, refresh) => {
  const u = new URLSearchParams();
  for (const [k, v] of Object.entries(values)) if (v) u.set(k, v);
  history.replaceState({}, '', path + (u.toString() ? '?' + u : ''));
  refresh();
};
export async function rules({query, refresh}) {
  const kw = (query.get('q') || '').toLowerCase(), scope = query.get('scope') || '', st = query.get('status') || '';
  const [r, ws] = await Promise.all([read('creelpass.rules.changes', {limit: 500, ...(st ? {status: st} : {})}), read('creelpass.waters.search', {limit: 200})]);
  const kindOf = new Map(ws.waters.map(w => [w.water_id, w.kind]));
  const name = new Map(ws.waters.map(w => [w.water_id, w.name]));
  let list = r.changes.filter(c => !kw || (c.summary + ' ' + c.waters.map(w => name.get(w) || w).join(' ')).toLowerCase().includes(kw));
  if (scope === 'freshwater') list = list.filter(c => c.waters.some(w => kindOf.get(w) !== 'marine_area'));
  if (scope === 'saltwater') list = list.filter(c => c.waters.some(w => kindOf.get(w) === 'marine_area') && !c.species.includes('dungeness_crab'));
  if (scope === 'shellfish') list = list.filter(c => c.species.includes('dungeness_crab'));
  const months = new Map();
  for (const c of list) { const m = MONTH.format(new Date(c.published_at)); if (!months.has(m)) months.set(m, []); months.get(m).push(c); }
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
        el('p', {}, el('strong', {}, 'This list shows every rule change published so far,'), ' newest first, each marked upcoming, in effect or ended. Rule changes written for a task are labelled "Simulated rule change".')),
        el('figure', {class: 'a-figure'}, el('img', {src: '/maps/overview.jpg', alt: 'Puget Sound region map', width: 430, height: 287}), el('figcaption', {}, 'Map: U.S. Geological Survey, The National Map'))),
      f,
      months.size ? [...months.entries()].map(([m, rows]) => el('section', {class: 'a-month'}, el('h2', {}, m),
        el('ul', {class: 'a-links'}, rows.map(c => el('li', {}, link('/rules/' + encodeURIComponent(c.rule_id), c.summary.length > 140 ? c.summary.slice(0, 137) + '…' : c.summary), ' ', status(c.status), ' ', sim(c))))))
        : el('p', {}, 'No rule changes match.'))};
}
export async function rule({params}) {
  const r = await read('creelpass.rules.changes', {rule_id: params.id});
  const c = r.changes[0];
  const ws = await read('creelpass.waters.search', {limit: 200});
  const name = id => ws.waters.find(w => w.water_id === id)?.name || id;
  const p = c.params || {}, details = [];
  if ('daily_limit' in p) details.push('Daily limit ' + p.daily_limit);
  if (p.retain === false) details.push('Release all; no retention');
  if (p.marked_only) details.push('Only adipose-clipped (marked) fish may be kept');
  if (p.days_of_week) details.push('Open ' + p.days_of_week.map(d => ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][d]).join(', '));
  if (p.gear) details.push(p.gear);
  return {title: c.summary.slice(0, 80), crumbs: [['/rules', 'Fishing & Shellfishing'], ['/rules', 'Emergency fishing and shellfishing rules'], ['/rules/' + c.rule_id, c.order_no]],
    node: el('article', {class: 'a-rule'},
      el('h1', {}, c.summary.split(':')[0]), el('p', {class: 'a-date'}, fmtLong(c.published_at), ' ', sim(c), ' ', status(c.status)),
      el('p', {}, el('strong', {}, 'Action: '), ACTIONS[c.action] + '. ' + (c.summary.includes(':') ? c.summary.split(':').slice(1).join(':').trim() : c.summary)),
      details.length ? el('ul', {}, details.map(d => el('li', {}, d))) : null,
      el('p', {}, el('strong', {}, 'Effective date: '), fmtDateTime(c.effective_from) + (c.effective_until ? ' through ' + fmtDateTime(new Date(new Date(c.effective_until).getTime() - 60000)) : ', until further notice') + '.'),
      el('p', {}, el('strong', {}, 'Species affected: '), speciesList(c.species) + '.'),
      el('p', {}, el('strong', {}, 'Locations: ')), el('ul', {}, c.waters.map(w => el('li', {}, link('/waters/' + w, name(w))))),
      c.reason ? el('p', {}, el('strong', {}, 'Reason for action: '), c.reason) : null,
      c.rescinded ? el('p', {class: 'alert alert-warn'}, 'Rescinded effective ' + fmtDateTime(c.rescinded.effective_at) + ': ' + c.rescinded.summary) : null,
      el('p', {}, el('strong', {}, 'Order: '), c.order_no + (c.citation?.wsr_number ? ', filed as WSR ' + c.citation.wsr_number + ' on ' + fmtDate(c.citation.filed) : '') + '. ', c.citation?.url ? el('span', {class: 'small'}, '(Source: Washington State Register)') : null),
      el('p', {class: 'small'}, 'Published ' + fmtDateTime(c.published_at) + '. Rule ID ' + c.rule_id + '.'))};
}
export async function reports() {
  return {title: 'Fishing and stocking reports', crumbs: [['/rules', 'Fishing & Shellfishing'], ['/reports', 'Fishing and stocking reports']], node: el('div', {},
    el('h1', {}, 'Fishing and stocking reports'), el('p', {}, 'Stocking and creel survey results for the Puget Sound region, as published.'),
    el('ul', {class: 'a-links'}, el('li', {}, link('/reports/stocking', 'Catchable trout plant reports')), el('li', {}, link('/reports/creel', 'Creel and catch reports')), el('li', {}, link('/rules', 'Emergency rule changes'))))};
}
export async function stocking({query, refresh}) {
  const args = {limit: 200}, lake = query.get('lake') || '', county = query.get('county') || '', sp = query.get('species') || '', from = query.get('from') || '';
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
    el('p', {class: 'small'}, r.total + ' plants match' + (r.total > r.plants.length ? '; showing the newest ' + r.plants.length : '') + '.'))};
}
export async function creel({query, refresh}) {
  const water = query.get('water') || '';
  const [r, ws] = await Promise.all([read('creelpass.creel.list', {limit: 150, ...(water ? {water_id: water} : {})}), read('creelpass.waters.search', {kind: 'river', limit: 50})]);
  const sel = select([['', 'All waters'], ...ws.waters.map(w => [w.water_id, w.name])], water, {name: 'water'});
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
    el('p', {class: 'small'}, 'Catch shows kept/released. ' + r.total + ' surveys match.'))};
}
export async function waters({query, refresh}) {
  const q = query.get('q') || '', county = query.get('county') || '', kind = query.get('kind') || '', sp = query.get('species') || '', within = query.get('within') || '', stocked = query.get('stocked') || '';
  const args = {limit: 200, near_home: true};
  if (q) args.query = q; if (county) args.county = county; if (kind) args.kind = kind; if (within) args.within_km = Number(within); if (stocked) { args.stocked_since = stocked; if (sp) args.species = sp; }
  const r = await read('creelpass.waters.search', args);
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
    el('figure', {class: 'a-hero'}, el('img', {src: '/maps/overview.jpg', alt: 'Map of the Puget Sound region', width: 875, height: 490}), el('figcaption', {}, 'Map: U.S. Geological Survey, The National Map')),
    el('div', {class: 'a-buttons'}, link('/rules', el('span', {class: 'btn btn-green'}, 'Rule changes')), link('/reports/stocking', el('span', {class: 'btn btn-green'}, 'Stocking reports')), link('/catalog', el('span', {class: 'btn btn-green'}, 'Buy a license'))),
    el('hr'), el('h2', {}, 'Find waters'), f,
    el('ul', {class: 'a-results'}, r.waters.map(w => el('li', {class: 'a-result'}, el('div', {}, link('/waters/' + w.water_id, w.name), el('br'),
      el('small', {}, KINDS[w.kind] + (w.county ? ' · ' + w.county + ' County' : '') + (w.wdfw_code ? ' · code ' + w.wdfw_code : '') + (w.crc_area ? ' · CRC area ' + w.crc_area : ''))),
      el('div', {class: 'a-result-meta'}, w.distance_km !== undefined ? w.distance_km + ' km' : '', w.last_stocked ? el('div', {class: 'small'}, 'Stocked ' + fmtDate(w.last_stocked.released_on)) : null)))),
    el('p', {class: 'small'}, r.total + ' waters.'))};
}
export async function water({params}) {
  const r = await read('creelpass.waters.get', {water_id: params.id}), w = r.water;
  return {title: w.name, crumbs: [['/rules', 'Fishing & Shellfishing'], ['/waters', 'Places to go fishing'], ['/waters/' + w.water_id, w.name]], node: el('div', {},
    el('h1', {}, w.name), el('p', {}, KINDS[w.kind] + (w.county ? ' · ' + w.county + ' County' : '') + (w.wdfw_code ? ' · WDFW code ' + w.wdfw_code : '') + (w.crc_area ? ' · catch record card area ' + w.crc_area : '') +
      ' · ' + w.distance_km + ' km from home'),
    el('div', {class: 'a-intro'},
      el('div', {}, el('h2', {}, 'Rules in effect now'), r.rules_now.length ? el('table', {class: 'a-table'}, el('thead', {}, el('tr', {}, ['Species', 'Status', 'Keep', 'Daily limit', 'Min. size'].map(h => el('th', {}, h)))),
        el('tbody', {}, r.rules_now.map(x => el('tr', {}, el('td', {}, x.species_name), el('td', {}, x.status), el('td', {}, x.retain ? (x.marked_only ? 'Marked only' : 'Yes') : 'No'), el('td', {}, x.daily_limit ?? 'None'),
          el('td', {}, x.min_size_in ? x.min_size_in + ' in.' : 'None'))))) : el('p', {}, 'No encoded rules.'),
        el('p', {class: 'small'}, 'Location: USGS GNIS ' + (w.location.source_id || '') + ' (' + w.location.lat.toFixed(4) + ', ' + w.location.lon.toFixed(4) + ')' + (w.location.name ? ', ' + w.location.name : '') + '.'),
        el('p', {}, link('/trips/new?water=' + w.water_id, el('span', {class: 'btn btn-green'}, 'Plan a trip here')))),
      el('figure', {class: 'a-figure'}, w.map ? el('img', {src: '/' + w.map, alt: 'Map of ' + w.name, width: 430, height: 287}) : el('div', {class: 'nomap'}, 'No map for this water'),
        el('figcaption', {}, w.map ? 'Map: U.S. Geological Survey, The National Map' : ''), w.photo ? [el('img', {src: '/' + w.photo.file, alt: w.photo.title, width: 430}), el('figcaption', {}, w.photo.credit + ' · ' + w.photo.license)] : null)),
    el('h2', {}, 'Recent rule changes'), r.rule_changes.length ? el('ul', {class: 'a-links'}, r.rule_changes.map(c => el('li', {}, link('/rules/' + encodeURIComponent(c.rule_id), c.summary.slice(0, 140)), ' ', status(c.status), ' ', sim(c)))) : el('p', {}, 'None published.'),
    el('h2', {}, 'Stocking'), r.stocking.length ? el('table', {class: 'a-table'}, el('thead', {}, el('tr', {}, ['Date', 'Species', 'Number', 'Fish per pound', 'Hatchery'].map(h => el('th', {}, h)))),
      el('tbody', {}, r.stocking.map(p => el('tr', {}, el('td', {}, fmtDate(p.released_on)), el('td', {}, species(p.species)), el('td', {}, p.count.toLocaleString('en-US')), el('td', {}, p.fish_per_lb ?? '—'), el('td', {}, p.facility || '—'))))) : el('p', {}, 'No stocking reported.'),
    el('h2', {}, 'Creel surveys'), r.creel.length ? el('table', {class: 'a-table'}, el('thead', {}, el('tr', {}, ['Date', 'Fishery', 'Anglers', 'Catch (kept/released)'].map(h => el('th', {}, h)))),
      el('tbody', {}, r.creel.map(s => el('tr', {}, el('td', {}, fmtDate(s.survey_date)), el('td', {}, s.fishery || s.site || ''), el('td', {}, String(s.anglers)),
        el('td', {}, s.catch.map(c => species(c.species) + ' ' + (c.kept_hatchery + c.kept_wild) + '/' + (c.released_hatchery + c.released_wild)).join(', ')))))) : el('p', {}, 'No creel surveys for this water.'))};
}
