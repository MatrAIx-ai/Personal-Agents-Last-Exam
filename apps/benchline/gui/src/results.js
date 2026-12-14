import {read, write, can} from './api.js';
import {el, svg, icon, link, avatar, badge, notice, dialog, errorNotice, fieldError} from './ui.js';
import {configFromId, configLabel, protocolLabel, metric, metricName, sentence, shortJob, plural, duration, FLAGS, paramValue} from './format.js';

const PAGE_SIZE = 50;
const runName = (r, ctx) => configFromId(r.config_id, ctx.configs) + ' · seed ' + r.seed;
const statusOf = r => r.invalidated ? ['Invalidated', 'failed'] : r.state === 'excluded' ? ['Excluded', 'cancelled'] : ['Candidate', 'completed'];
const resultBadge = r => badge(...statusOf(r));
const mine = (r, ctx) => r.owner_person_id === ctx.lab.me;
const flashNode = flash => !flash ? null : flash.error ? errorNotice(flash.error) : notice('success', flash.text);

export function dotPlot(points, title, width = 640, rowH = 26) {
  if (matchMedia('(max-width: 860px)').matches) width = Math.min(width, 380);
  const left = Math.min(190, Math.round(width * 0.42)), right = 44, top = 30, height = top + points.length * rowH + 30;
  const values = points.map(p => p.value);
  let lo = Math.min(...values), hi = Math.max(...values);
  const pad = Math.max((hi - lo) * 0.15, 0.005); lo -= pad; hi += pad;
  const x = v => left + (v - lo) / (hi - lo) * (width - left - right);
  const ticks = [0, 1, 2, 3, 4].map(i => lo + (hi - lo) * i / 4);
  return svg('svg', {class: 'chart', viewBox: `0 0 ${width} ${height}`, role: 'img', 'aria-label': title},
    svg('text', {x: 0, y: 16, class: 'chart-title'}, title),
    ticks.map(t => [svg('line', {x1: x(t), x2: x(t), y1: top - 6, y2: height - 24, class: 'grid'}), svg('text', {x: x(t), y: height - 8, 'text-anchor': 'middle', class: 'axis'}, t.toFixed(3))]),
    points.map((p, i) => {
      const y = top + i * rowH + rowH / 2;
      return [svg('text', {x: left - 10, y: y + 4, 'text-anchor': 'end', class: 'label'}, p.label.length > left / 7 ? p.label.slice(0, Math.floor(left / 7) - 1) + '…' : p.label),
        svg('line', {x1: left, x2: width - right, y1: y, y2: y, class: 'stem'}),
        svg('circle', {cx: x(p.value), cy: y, r: p.highlight ? 6 : 4.5, class: p.highlight ? 'dot dot-hi' : 'dot'}),
        svg('text', {x: x(p.value) + 9, y: y + 4, class: 'value'}, p.value.toFixed(3))];
    }));
}

export async function editResult(ctx, r, version, mode) {
  const label = runName(r, ctx);
  const specs = {
    tags: {title: 'Tags for ' + label, submitLabel: 'Save tags', body: el('div', {class: 'field'}, el('label', {for: 'd-tags'}, 'Tags, separated by commas'), el('input', {id: 'd-tags', name: 'tags', value: r.tags.join(', ')}), el('p', {class: 'hint'}, 'Up to 50 tags, each up to 60 characters.')),
      check: f => { const tags = String(f.get('tags')).split(',').map(t => t.trim()).filter(Boolean); return tags.length > 50 ? 'You can add up to 50 tags.' : tags.some(t => t.length > 60) ? 'Each tag can have up to 60 characters.' : null; }, field: 'd-tags',
      args: f => ({tags: String(f.get('tags')).split(',').map(t => t.trim()).filter(Boolean)}), done: 'Tags saved.'},
    note: {title: 'Note for ' + label, submitLabel: 'Save note', body: el('div', {class: 'field'}, el('label', {for: 'd-note'}, 'Note'), el('textarea', {id: 'd-note', name: 'note', rows: '4', maxlength: '2000'}, r.note || '')),
      check: f => String(f.get('note')).trim().length > 2000 ? 'A note can have up to 2,000 characters.' : null, field: 'd-note',
      args: f => ({note: String(f.get('note')).trim() || null}), done: 'Note saved.'},
    exclude: {title: 'Exclude ' + label + '?', submitLabel: 'Exclude result', danger: true,
      body: el('div', {}, el('p', {}, 'An excluded result stays stored, but it is left out of comparisons you make and cannot go in a new table.'), el('div', {class: 'field'}, el('label', {for: 'd-reason'}, 'Reason'), el('textarea', {id: 'd-reason', name: 'reason', rows: '3', maxlength: '1000'}))),
      check: f => String(f.get('reason')).trim().length > 1000 ? 'A reason can have up to 1,000 characters.' : null, field: 'd-reason',
      args: f => { const reason = String(f.get('reason')).trim(); return reason ? {disposition: 'excluded', reason} : {disposition: 'excluded'}; }, done: 'Result excluded.'},
    include: {title: 'Bring back ' + label + '?', submitLabel: 'Bring back', body: el('p', {}, 'The result becomes a candidate again.'), args: () => ({disposition: 'candidate'}), done: 'Result is a candidate again.'},
  };
  const s = specs[mode];
  const validate = form => { const text = s.check?.(new FormData(form)); if (text) fieldError(form.querySelector('#' + s.field), text); return !text; };
  const unchanged = f => (mode === 'tags' && JSON.stringify(s.args(f).tags) === JSON.stringify(r.tags)) || (mode === 'note' && s.args(f).note === (r.note || null));
  const done = await dialog({title: s.title, submitLabel: s.submitLabel, danger: s.danger, body: s.body, validate, submit: f => unchanged(f) ? 'unchanged' : write('results.update', {id: r.id, ...s.args(f)}, version)});
  if (done === 'unchanged') return;
  if (done) ctx.navigate(location.pathname + location.search, {text: s.done});
}

function editButtons(ctx, r, version) {
  if (!mine(r, ctx) || !can('results.update')) return null;
  const b = (mode, text, iconName) => el('button', {type: 'button', class: 'button small', 'data-edit': mode, onclick: () => editResult(ctx, r, version, mode)}, icon(iconName), el('span', {}, text));
  return el('div', {class: 'row-actions'}, b('tags', 'Tags', 'tag'), b('note', 'Note', 'doc'), r.state === 'excluded' ? b('include', 'Bring back', 'play') : b('exclude', 'Exclude', 'stop'));
}

function railToggle(text) {
  const button = el('button', {type: 'button', class: 'button small rail-toggle', 'aria-expanded': 'false'}, text);
  button.addEventListener('click', () => { const open = button.getAttribute('aria-expanded') !== 'true'; button.setAttribute('aria-expanded', String(open)); button.parentNode.classList.toggle('open', open); });
  return button;
}

function sectionRail(ctx, active) {
  const item = (href, text, id) => el('li', {}, el('a', {href, 'data-link': '', 'aria-current': id === active ? 'true' : null}, text));
  return el('aside', {class: 'rail', 'aria-label': 'Results section'}, railToggle('Sections'),
    el('div', {class: 'rail-head'}, icon('flask'), el('span', {}, ctx.lab.project.project.name)),
    el('div', {class: 'rail-group'}, el('h3', {}, 'Results'), el('ul', {}, item('/results', 'All results', 'all'), item('/results?owner=me', 'My results', 'mine'), item('/compare', 'Compare', 'compare'))),
    el('div', {class: 'rail-group'}, el('h3', {}, 'Reporting'), el('ul', {}, item('/tables', 'Results tables', 'tables'), item('/protocols', 'Protocols', 'protocols'))));
}

function rail(ctx, current) {
  const href = changes => { const q = new URLSearchParams(location.search); for (const [k, v] of Object.entries(changes)) { if (v) q.set(k, v); else q.delete(k); } q.delete('page'); const s = q.toString(); return '/results' + (s ? '?' + s : ''); };
  const group = (title, key, options) => el('div', {class: 'rail-group'}, el('h3', {}, title), el('ul', {}, options.map(([v, text]) => el('li', {}, el('a', {href: href({[key]: v}), 'data-link': '', 'aria-current': (current[key] || '') === v ? 'true' : null}, text)))));
  const families = [...new Set([...ctx.configs.values()].map(c => c.family))].sort();
  return el('aside', {class: 'rail', 'aria-label': 'Result filters'}, railToggle('Filters'),
    el('div', {class: 'rail-head'}, icon('flask'), el('span', {}, ctx.lab.project.project.name)),
    group('Owner', 'owner', [['', 'Everyone'], ['me', 'My results']]),
    group('Status', 'state', [['', 'All results'], ['candidate', 'Candidates'], ['excluded', 'Excluded']]),
    group('Ended', 'period', [['', 'This period'], ['all', 'All time']]),
    group('Config family', 'family', [['', 'All families'], ...families.map(f => [f, configFromId('cfg-' + f + '-v1').replace(/ v1$/, '')])]));
}

export async function resultsPage(ctx) {
  const q = ctx.query, filters = {owner: q.get('owner') || '', state: q.get('state') || '', period: q.get('period') || '', family: q.get('family') || ''};
  const view = q.get('view') === 'chart' ? 'chart' : 'table', text = (q.get('q') || '').trim(), pageNo = Math.max(1, Number(q.get('page')) || 1);
  const period = ctx.lab.project.allocation, args = {};
  if (!filters.period) { args.start = ctx.lab.day(period.starts_at); args.end = ctx.lab.day(period.ends_at); }
  if (filters.owner === 'me') args.owner_person_id = ctx.lab.me;
  if (filters.state) args.state = filters.state;
  const listed = await read('results.list', args);
  let results = listed.items.slice().reverse();
  if (filters.family) results = results.filter(r => ctx.configs.get(r.config_id)?.family === filters.family);
  if (text) results = results.filter(r => [runName(r, ctx), ctx.lab.name(r.owner_person_id), protocolLabel(r.protocol_id, ctx.protocols), r.tags.join(' ')].join(' ').toLowerCase().includes(text.toLowerCase()));
  const metrics = [...new Set(results.flatMap(r => Object.keys(r.metrics)))];
  const pages = Math.max(1, Math.ceil(results.length / PAGE_SIZE)), current = Math.min(pageNo, pages), shown = results.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE);
  const go = changes => { const n = new URLSearchParams(location.search); for (const [k, v] of Object.entries(changes)) { if (v) n.set(k, v); else n.delete(k); } if (!('page' in changes)) n.delete('page'); const s = n.toString(); ctx.navigate('/results' + (s ? '?' + s : '')); };
  const selected = new Set();
  const compare = el('button', {type: 'button', class: 'button primary', disabled: true, onclick: () => ctx.navigate('/compare?ids=' + [...selected].join(','))}, icon('compare'), el('span', {}, 'Compare'));
  const updateCompare = () => { compare.disabled = selected.size < 2; compare.lastChild.textContent = selected.size ? 'Compare (' + selected.size + ')' : 'Compare'; };
  const search = el('input', {type: 'search', value: text, placeholder: 'Search results by name, owner, protocol or tag', 'aria-label': 'Search results'});
  const toolbar = el('div', {class: 'runs-toolbar'},
    el('form', {class: 'search-row', role: 'search', onsubmit: e => { e.preventDefault(); go({q: search.value.trim()}); }}, search, el('button', {type: 'submit', class: 'button'}, 'Search')),
    el('div', {class: 'segmented', role: 'group', 'aria-label': 'View'},
      el('button', {type: 'button', class: 'button small', 'aria-pressed': String(view === 'table'), onclick: () => go({view: ''})}, icon('table'), el('span', {}, 'Table')),
      el('button', {type: 'button', class: 'button small', 'aria-pressed': String(view === 'chart'), onclick: () => go({view: 'chart'})}, icon('chart'), el('span', {}, 'Chart'))),
    compare);
  let body;
  if (!shown.length) body = el('div', {class: 'empty'}, icon('flask'), el('p', {}, el('strong', {}, 'No results match these filters.')), el('p', {}, 'A result appears when a job completes. ', link('/results?period=all', 'Show results of all time')));
  else if (view === 'chart') body = el('div', {class: 'chart-grid'}, metrics.map(m => [m, shown.filter(r => r.metrics[m] != null).slice(0, 30)]).filter(([, rows]) => rows.length).map(([m, rows]) => el('figure', {class: 'panel'}, dotPlot(rows.map(r => ({label: runName(r, ctx), value: r.metrics[m], highlight: mine(r, ctx)})), metricName(m) + ' by result (your results larger' + (rows.length === 30 ? '; first 30 shown' : '') + ')'))));
  else body = el('div', {class: 'table-wrap'}, el('table', {class: 'data-table runs-table'},
    el('thead', {}, el('tr', {}, el('th', {scope: 'col'}, el('span', {class: 'visually-hidden'}, 'Select')), ['Result', 'Ended', 'Owner', 'Protocol', ...metrics.map(metricName), 'Status', 'Tags'].map(h => el('th', {scope: 'col'}, h)))),
    el('tbody', {}, shown.map(r => {
      const person = ctx.lab.person(r.owner_person_id);
      const box = el('input', {type: 'checkbox', 'aria-label': 'Select ' + runName(r, ctx), onchange: e => { if (e.target.checked) selected.add(r.id); else selected.delete(r.id); updateCompare(); }});
      return el('tr', {'data-result': r.id}, el('td', {class: 'cell-check'}, box),
        el('td', {'data-label': 'Result', class: 'cell-name'}, link('/results/' + r.id, runName(r, ctx))),
        el('td', {'data-label': 'Ended'}, el('span', {class: 'm-label'}, 'Ended '), ctx.lab.shortDate(r.completed_at)),
        el('td', {'data-label': 'Owner'}, el('span', {class: 'person'}, avatar(person, person.index), person.name)),
        el('td', {'data-label': 'Protocol'}, el('span', {class: 'm-label'}, 'Protocol '), protocolLabel(r.protocol_id, ctx.protocols)),
        metrics.map(m => el('td', {'data-label': metricName(m), class: 'num'}, metric(r.metrics[m], m))),
        el('td', {'data-label': 'Status'}, resultBadge(r)),
        el('td', {'data-label': 'Tags'}, r.tags.map(t => el('span', {class: 'tag'}, t))));
    }))));
  const pager = el('div', {class: 'pager'}, el('span', {}, 'Showing ' + shown.length + ' of ' + plural(results.length, 'result')),
    el('span', {class: 'pager-buttons'}, el('button', {type: 'button', class: 'button small', disabled: current <= 1, onclick: () => go({page: String(current - 1)})}, 'Previous'),
      el('span', {class: 'pager-page'}, 'Page ' + current + ' of ' + pages), el('button', {type: 'button', class: 'button small', disabled: current >= pages, onclick: () => go({page: String(current + 1)})}, 'Next')));
  const node = el('div', {class: 'with-rail'}, rail(ctx, filters), el('section', {class: 'page'},
    el('div', {class: 'page-head'}, el('h1', {}, 'Results'), el('div', {class: 'page-tools'}, el('button', {type: 'button', class: 'button', onclick: () => ctx.refresh()}, icon('refresh'), el('span', {}, 'Refresh')))),
    flashNode(ctx.flash), toolbar, el('p', {class: 'muted'}, 'Pick two or more results, then press Compare.'), body, pager));
  return {title: 'Results', node};
}

export async function resultPage(ctx) {
  const id = ctx.params[0];
  let out;
  try { out = await read('jobs.get', {id}); }
  catch (error) {
    if (error.code !== 'not_found') throw error;
    return {title: 'Result not found', node: el('section', {class: 'page'}, crumbs('Not found'), el('div', {class: 'page-head'}, el('h1', {}, 'Result not found')), notice('error', el('strong', {}, 'Result not found. '), 'There is no result at this address. ', link('/results', 'Back to Results')))};
  }
  const {job, result: r} = out;
  if (!r) return {title: 'No result yet', node: el('div', {class: 'with-rail'}, sectionRail(ctx, ''), el('section', {class: 'page'}, crumbs(shortJob(id)), el('div', {class: 'page-head'}, el('h1', {}, 'No result yet')), notice('info', el('strong', {}, 'No result yet. '), 'Job ' + shortJob(id) + ' has no result. A result appears when the job completes. ', link('/jobs/' + id, 'Open the job'))))};
  const config = ctx.configs.get(r.config_id), person = ctx.lab.person(r.owner_person_id);
  const peers = (await read('results.list', {config_id: r.config_id})).items.filter(x => x.protocol_id === r.protocol_id);
  const table = (rows, head) => el('table', {class: 'detail-table'}, head ? el('thead', {}, el('tr', {}, head.map(h => el('th', {scope: 'col'}, h)))) : null, el('tbody', {}, rows.map(([k, v]) => el('tr', {}, el('th', {scope: 'row'}, k), el('td', {}, v)))));
  const about = table([
    ['Completed', ctx.lab.dateTime(r.completed_at)], ['Owner', el('span', {class: 'person'}, avatar(person, person.index), person.name)], ['Status', resultBadge(r)],
    ['Job', link('/jobs/' + job.id, shortJob(job.id))], ['Duration', duration(job.starts_at, job.ends_at)], ['Partition', ctx.lab.partition(job.partition_id) + ' · ' + plural(job.gpus, 'GPU')],
    ['Protocol', r.protocol_id ? link('/protocols/' + r.protocol_id, protocolLabel(r.protocol_id, ctx.protocols)) : 'No protocol'],
    ...(r.exclusion_reason ? [['Excluded because', r.exclusion_reason]] : []),
    ...(r.invalidated ? [['Invalidated', ctx.lab.name(r.invalidated.by || r.invalidated.invalidated_by) + ': ' + (r.invalidated.reason || '')]] : []),
    ...(r.flags.length ? [['Flags', r.flags.map(f => FLAGS[f] || sentence(f)).join(', ')]] : [])]);
  const node = el('section', {class: 'page'}, crumbs(runName(r, ctx)),
    el('div', {class: 'page-head'}, el('div', {}, el('h1', {}, runName(r, ctx), ' ', resultBadge(r)), el('p', {class: 'muted'}, 'Result of job ' + shortJob(job.id) + ' · ' + person.name)),
      el('div', {class: 'page-tools'}, el('button', {type: 'button', class: 'button', onclick: () => ctx.refresh()}, icon('refresh'), el('span', {}, 'Refresh')), editButtons(ctx, r, out.version))),
    flashNode(ctx.flash),
    el('div', {class: 'split'}, el('div', {class: 'split-main'},
      el('section', {class: 'panel'}, el('h2', {}, 'About this result'), about),
      el('section', {class: 'panel'}, el('h2', {}, 'Metrics'), table(Object.entries(r.metrics).map(([k, v]) => [metricName(k), metric(v, k)]), ['Metric', 'Value'])),
      config ? el('section', {class: 'panel'}, el('h2', {}, 'Parameters'), table([['Config', configLabel(config)], ['Seed', String(r.seed)], ...Object.entries(config.params).map(([k, v]) => [sentence(k), paramValue(v)]), ['Dataset', config.dataset_version], ['Split', sentence(config.eval_split)], ['Code', config.code_ref]], ['Parameter', 'Value'])) : null),
    el('div', {class: 'split-side'},
      el('section', {class: 'panel'}, el('h2', {}, 'Tags'), r.tags.length ? el('p', {}, r.tags.map(t => el('span', {class: 'tag'}, t))) : el('p', {class: 'muted'}, 'No tags.')),
      el('section', {class: 'panel'}, el('h2', {}, 'Note'), r.note ? el('p', {class: 'note-text'}, r.note) : el('p', {class: 'muted'}, 'No note.')),
      Object.keys(r.metrics).map(m => el('figure', {class: 'panel'}, dotPlot(peers.filter(p => p.metrics[m] != null).map(p => ({label: 'Seed ' + p.seed + ' · ' + shortJob(p.id), value: p.metrics[m], highlight: p.id === r.id})), metricName(m) + ' of every seed of this config', 400))))));
  return {title: runName(r, ctx), node: el('div', {class: 'with-rail'}, sectionRail(ctx, mine(r, ctx) ? 'mine' : 'all'), node)};
}

function crumbs(last) { return el('nav', {class: 'crumbs', 'aria-label': 'Breadcrumb'}, link('/results', 'Results'), el('span', {'aria-hidden': 'true'}, '/'), el('span', {'aria-current': 'page'}, last)); }

const FIELD_NAMES = {protocol_id: 'Protocol version', dataset_version: 'Dataset', eval_split: 'Split', metrics: 'Metrics', seeds: 'Seed list', line: 'Protocol line'};
function fieldValue(field, value, ctx) {
  if (value == null) return 'None';
  if (field === 'protocol_id') return protocolLabel(value, ctx.protocols);
  if (field === 'eval_split') return sentence(value);
  if (Array.isArray(value)) return value.map(v => typeof v === 'object' ? metricName(v.name) : v).join(', ');
  return String(value);
}

export async function comparePage(ctx) {
  const ids = (ctx.query.get('ids') || '').split(',').map(s => s.trim()).filter(Boolean).filter((id, n, all) => all.indexOf(id) === n);
  if (ids.length < 2) return comparePicker(ctx);
  let out;
  try { out = await read('results.compare', {ids: [...new Set(ids)]}); }
  catch (error) { return {title: 'Compare', node: el('div', {class: 'with-rail'}, sectionRail(ctx, 'compare'), el('section', {class: 'page'}, el('div', {class: 'page-head'}, el('h1', {}, 'Compare results')), errorNotice(error, 'Cannot compare.'), el('p', {}, link('/compare', 'Pick other results'))))}; }
  const rs = out.results, metrics = [...new Set(rs.flatMap(r => Object.keys(r.metrics)))];
  const configs = rs.map(r => ctx.configs.get(r.config_id));
  const params = [...new Set(configs.flatMap(c => c ? Object.keys(c.params) : []))];
  const row = (label, cells, differ) => el('tr', {class: differ ? 'differs' : null}, el('th', {scope: 'row'}, label), cells.map((c, n) => el('td', {'data-col': String(n + 1)}, c)));
  const differs = values => new Set(values.map(v => JSON.stringify(v))).size > 1;
  const section = title => el('tr', {class: 'section-row'}, el('th', {colspan: String(rs.length + 1), scope: 'colgroup'}, title));
  const verdict = out.comparable
    ? notice('success', el('strong', {}, 'Comparable. '), 'All ' + rs.length + ' results use ' + protocolLabel(rs[0].protocol_id, ctx.protocols) + ', so their numbers can be compared.')
    : notice('error', el('strong', {}, 'Not comparable. '), out.differences.length ? 'These protocol fields differ:' : 'A result under no protocol is never comparable.',
      out.differences.length ? el('ul', {class: 'differences'}, out.differences.map(d => el('li', {'data-field': d.field}, el('strong', {}, (FIELD_NAMES[d.field] || sentence(d.field)) + ': '), rs.map(r => runName(r, ctx) + ' has ' + fieldValue(d.field, d.values[r.id], ctx)).join('; ')))) : null);
  const table = el('table', {class: 'data-table compare-table' + (rs.length === 3 ? ' cols-3' : '')},
    el('thead', {}, el('tr', {}, el('th', {scope: 'col'}, 'Result'), rs.map((r, n) => el('th', {scope: 'col'}, el('span', {class: 'col-no', 'aria-hidden': 'true'}, String(n + 1)), link('/results/' + r.id, runName(r, ctx)))))),
    el('tbody', {},
      section('Details'),
      row('Owner', rs.map(r => { const p = ctx.lab.person(r.owner_person_id); return el('span', {class: 'person'}, avatar(p, p.index), p.name); })),
      row('Ended', rs.map(r => ctx.lab.shortDate(r.completed_at))),
      row('Protocol', rs.map(r => protocolLabel(r.protocol_id, ctx.protocols)), differs(rs.map(r => r.protocol_id))),
      row('Dataset', configs.map(c => c?.dataset_version || ''), differs(configs.map(c => c?.dataset_version))),
      row('Split', configs.map(c => c ? sentence(c.eval_split) : ''), differs(configs.map(c => c?.eval_split))),
      row('Status', rs.map(resultBadge)),
      section('Parameters'),
      row('Config', rs.map(r => configFromId(r.config_id, ctx.configs)), differs(rs.map(r => r.config_id))),
      row('Seed', rs.map(r => String(r.seed)), differs(rs.map(r => r.seed))),
      params.map(p => row(sentence(p), configs.map(c => c && p in c.params ? paramValue(c.params[p]) : ''), differs(configs.map(c => c?.params[p])))),
      section('Metrics'),
      metrics.map(m => row(metricName(m), rs.map(r => metric(r.metrics[m], m)), differs(rs.map(r => r.metrics[m])))),
      section('Tags and notes'),
      row('Tags', rs.map(r => r.tags.length ? r.tags.map(t => el('span', {class: 'tag'}, t)) : el('span', {class: 'muted'}, 'None'))),
      row('Note', rs.map(r => r.note || el('span', {class: 'muted'}, 'None'))),
      can('results.update') ? row('Edit', rs.map(r => editButtons(ctx, r, out.version) || el('span', {class: 'muted'}, mine(r, ctx) ? '' : 'Only the owner can edit'))) : null));
  const node = el('section', {class: 'page'},
    el('nav', {class: 'crumbs', 'aria-label': 'Breadcrumb'}, link('/results', 'Results'), el('span', {'aria-hidden': 'true'}, '/'), el('span', {'aria-current': 'page'}, 'Compare')),
    el('div', {class: 'page-head'}, el('h1', {}, 'Comparing ' + rs.length + ' results'), el('div', {class: 'page-tools'}, el('button', {type: 'button', class: 'button', onclick: () => ctx.refresh()}, icon('refresh'), el('span', {}, 'Refresh')), el('a', {href: '/compare', 'data-link': '', class: 'button'}, 'Pick other results'))),
    flashNode(ctx.flash), verdict,
    visualization(ctx, rs, metrics),
    el('h2', {class: 'section-title'}, 'Result details'),
    el('div', {class: 'table-wrap'}, table));
  return {title: 'Compare results', node: el('div', {class: 'with-rail'}, sectionRail(ctx, 'compare'), node)};
}

function visualization(ctx, rs, metrics) {
  const select = el('select', {id: 'viz-metric', name: 'metric'}, metrics.map(m => el('option', {value: m}, metricName(m))));
  const plot = el('figure', {class: 'viz-plot'});
  const draw = () => { const m = select.value; plot.replaceChildren(dotPlot(rs.filter(r => r.metrics[m] != null).map(r => ({label: runName(r, ctx), value: r.metrics[m]})), metricName(m) + ' of each result', 860, Math.max(34, Math.round(330 / rs.length)))); };
  select.addEventListener('change', draw); draw();
  return el('section', {class: 'panel viz'}, el('h2', {}, 'Visualizations'), el('div', {class: 'viz-body'},
    el('div', {class: 'viz-controls'}, el('div', {class: 'field'}, el('label', {for: 'viz-metric'}, 'Metric'), select),
      el('p', {class: 'hint'}, 'Each dot is one result on one shared scale. Only results under the same protocol version can be compared.')), plot));
}

async function comparePicker(ctx) {
  const period = ctx.lab.project.allocation;
  const listed = await read('results.list', {start: ctx.lab.day(period.starts_at), end: ctx.lab.day(period.ends_at)});
  const results = listed.items.slice().reverse(), selected = new Set();
  const go = el('button', {type: 'button', class: 'button primary', disabled: true, onclick: () => ctx.navigate('/compare?ids=' + [...selected].join(','))}, icon('compare'), el('span', {}, 'Compare'));
  const list = results.length ? el('ul', {class: 'pick-list'}, results.map(r => {
    const p = ctx.lab.person(r.owner_person_id);
    const box = el('input', {type: 'checkbox', id: 'pick-' + r.id, onchange: e => { if (e.target.checked) selected.add(r.id); else selected.delete(r.id); go.disabled = selected.size < 2; go.lastChild.textContent = selected.size ? 'Compare (' + selected.size + ')' : 'Compare'; }});
    return el('li', {}, box, el('label', {for: 'pick-' + r.id}, el('strong', {}, runName(r, ctx)), el('span', {class: 'muted'}, ' · ' + protocolLabel(r.protocol_id, ctx.protocols) + ' · ' + Object.entries(r.metrics).map(([k, v]) => metricName(k) + ' ' + metric(v, k)).join(', '))), el('span', {class: 'person'}, avatar(p, p.index), p.name));
  })) : el('div', {class: 'empty'}, icon('flask'), el('p', {}, el('strong', {}, 'No results in this period yet.')), el('p', {}, link('/results?period=all', 'Look at results of all time')));
  const node = el('section', {class: 'page'}, el('div', {class: 'page-head'}, el('h1', {}, 'Compare results'), el('div', {class: 'page-tools'}, go)),
    el('p', {class: 'muted'}, 'Pick two or more results that ended in ' + period.label + '. The page then says whether they are comparable.'), list);
  return {title: 'Compare results', node: el('div', {class: 'with-rail'}, sectionRail(ctx, 'compare'), node)};
}
