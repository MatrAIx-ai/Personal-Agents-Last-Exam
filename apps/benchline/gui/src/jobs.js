import {read, write, can, BenchError} from './api.js';
import {el, icon, link, avatar, badge, notice, dialog, errorNotice, setBusy, fieldError} from './ui.js';
import {JOB_STATES, ACTIVE, HOLD_REASONS, FLAGS, configFromId, configLabel, family, protocolLabel, hours, num, duration, shortJob, plural, metric, metricName, sentence, paramValue} from './format.js';

const PAGE_SIZE = 50;
export const FAILURES = {
  time_limit_too_long: 'The time limit is longer than this partition allows.',
  protocol_mismatch: 'The config or the seed does not fit the protocol version (dataset, split or seed list).',
  too_many_active: 'You already have the most jobs that can be queued, held or running at the same time.',
  over_allocation: 'The lab allocation does not have enough GPU-hours left for this job.',
  over_share: 'This job goes over your share, and the lab uses hard shares.',
  protocol_not_signed: 'This protocol version is not signed.',
};

export function stateBadge(job) { const [label, tone] = JOB_STATES[job.state] || [sentence(job.state), 'cancelled']; return badge(label, tone); }
export const jobName = (job, ctx) => configFromId(job.config_id, ctx.configs) + ' · seed ' + job.seed;

function flashNode(flash) {
  if (!flash) return null;
  return flash.error ? errorNotice(flash.error) : notice('success', flash.text);
}

function timeUsed(job, now) {
  if (job.state === 'running') return duration(job.starts_at, now);
  if (job.starts_at && job.ends_at) return duration(job.starts_at, job.ends_at);
  return job.state === 'held' ? 'On hold' : job.state === 'queued' ? 'Waiting' : 'Did not run';
}

const mine = (job, ctx) => job.owner_person_id === ctx.lab.me;
const narrow = () => matchMedia('(max-width: 860px)').matches;

// The current version on purpose: the App's state check (invalid_state) answers a job that changed meanwhile.
const current = async () => (await read('usage.summary')).version;
async function act(ctx, job, action) {
  const label = shortJob(job.id);
  if (action === 'cancel') {
    const done = await dialog({
      title: 'Cancel job ' + label + '?', submitLabel: 'Cancel job', danger: true,
      body: el('p', {}, jobName(job, ctx) + ' on ' + ctx.lab.partition(job.partition_id) + '. ' + (job.state === 'running' ? 'It stops now and is charged for the hours it ran.' : job.state === 'held' ? 'It leaves the queue. It reserves no hours.' : 'It leaves the queue and its reserved hours go back to the lab.')),
      submit: async () => write('jobs.cancel', {id: job.id}, await current()),
    });
    if (done) ctx.navigate(location.pathname + location.search, {text: 'Job ' + label + ' was cancelled.'});
    return;
  }
  setBusy(true);
  try {
    await write('jobs.' + action, {id: job.id}, await current());
    ctx.navigate(location.pathname + location.search, {text: action === 'hold' ? 'Job ' + label + ' is on hold. It reserves no hours until you release it.' : 'Job ' + label + ' was released and is back in the queue.'});
  } catch (error) { ctx.navigate(location.pathname + location.search, {error}); }
}

function actions(ctx, job, compact) {
  if (!mine(job, ctx)) return compact ? el('span', {class: 'muted'}, 'View only') : null;
  if (!ACTIVE.includes(job.state) || !can('jobs.cancel')) return compact ? el('span', {class: 'muted'}, '') : null;
  const button = (action, text, iconName, extra = '') => el('button', {type: 'button', class: 'button small ' + extra, 'aria-label': text + ' job ' + shortJob(job.id), onclick: () => act(ctx, job, action)}, icon(iconName), el('span', {}, text));
  return el('div', {class: 'row-actions'},
    job.state === 'queued' ? button('hold', 'Hold', 'pause') : null,
    job.state === 'held' ? button('release', 'Release', 'play') : null,
    button('cancel', 'Cancel', 'stop', 'danger-outline'));
}

function usageBar(used, reserved, total, label) {
  const bar = el('div', {class: 'meter', role: 'img', 'aria-label': label});
  const part = (value, cls) => { const s = el('span', {class: cls}); s.style.width = Math.min(100, total > 0 ? value / total * 100 : 0) + '%'; return s; };
  bar.append(part(used, 'meter-used'), part(reserved, 'meter-reserved'));
  return bar;
}

function allocation(ctx, usage) {
  const share = usage.shares.find(s => s.person_id === ctx.lab.me);
  const block = (title, total, used, reserved, remaining, over) => el('div', {class: 'alloc'},
    el('div', {class: 'alloc-head'}, el('span', {class: 'alloc-title'}, title), el('span', {class: 'alloc-total'}, hours(total))),
    usageBar(used, reserved, total, title + ': ' + num(used) + ' used, ' + num(reserved) + ' reserved of ' + num(total)),
    el('div', {class: 'alloc-legend'}, el('span', {}, el('i', {class: 'key key-used'}), 'Used ' + num(used)), el('span', {}, el('i', {class: 'key key-reserved'}), 'Reserved ' + num(reserved)),
      over > 0 ? el('span', {class: 'over'}, 'Over by ' + num(over)) : el('span', {}, 'Left ' + num(remaining))));
  return el('section', {class: 'alloc-strip', 'aria-label': 'GPU hours'},
    block('Lab allocation · ' + usage.period.label, usage.allocation_hours, usage.used, usage.reserved, usage.remaining, usage.overdrawn_hours),
    share ? block('My share', share.share_hours, share.used, share.reserved, share.remaining, share.overdrawn_hours) : el('div', {class: 'alloc'}, el('span', {class: 'alloc-title'}, 'My share'), el('p', {class: 'muted'}, 'You have no share in this period.')));
}

function selectFilter(name, label, value, options, onchange) {
  return el('label', {class: 'filter'}, el('span', {}, label),
    el('select', {name, onchange}, options.map(([v, text]) => el('option', {value: v, selected: v === value}, text))));
}

export async function jobsPage(ctx) {
  const q = ctx.query, owner = q.get('owner') || 'me', state = q.get('state') || 'active', period = q.get('period') || 'current', text = (q.get('q') || '').trim();
  const pageNo = Math.max(1, Number(q.get('page')) || 1);
  const usage = (await read('usage.summary')).usage;
  const args = {};
  if (period === 'current') { args.start = ctx.lab.day(usage.period.starts_at); args.end = ctx.lab.day(usage.period.ends_at); }
  if (owner !== 'all') args.owner_person_id = owner === 'me' ? ctx.lab.me : owner;
  if (state !== 'active' && state !== 'all') args.state = state;
  const listed = await read('jobs.list', args);
  let jobs = listed.items.filter(j => state !== 'active' || ACTIVE.includes(j.state)).reverse();
  if (text) jobs = jobs.filter(j => [j.id, jobName(j, ctx), ctx.lab.name(j.owner_person_id), ctx.lab.partition(j.partition_id)].join(' ').toLowerCase().includes(text.toLowerCase()));
  const pages = Math.max(1, Math.ceil(jobs.length / PAGE_SIZE)), current = Math.min(pageNo, pages), shown = jobs.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE);
  const go = changes => { const next = new URLSearchParams(location.search); for (const [k, v] of Object.entries(changes)) { if (v) next.set(k, v); else next.delete(k); } if (!('page' in changes)) next.delete('page'); const s = next.toString(); ctx.navigate('/jobs' + (s ? '?' + s : '')); };
  const people = [...ctx.lab.people.values()].filter(p => p.person_id !== ctx.lab.me).map(p => [p.person_id, p.name]);
  const filterText = el('input', {type: 'search', name: 'q', value: text, placeholder: 'Filter by name, ID or partition', 'aria-label': 'Filter jobs'});
  const filters = el('form', {class: 'filters', role: 'search', onsubmit: e => { e.preventDefault(); go({q: filterText.value.trim()}); }},
    selectFilter('owner', 'Owner', owner, [['me', 'Your jobs'], ['all', 'All jobs'], ...people], e => go({owner: e.target.value === 'me' ? '' : e.target.value})),
    selectFilter('state', 'State', state, [['active', 'Active (queued, held, running)'], ['all', 'All states'], ...Object.entries(JOB_STATES).map(([k, [l]]) => [k, l])], e => go({state: e.target.value === 'active' ? '' : e.target.value})),
    selectFilter('period', 'Submitted', period, [['current', 'This period (' + usage.period.label + ')'], ['all', 'All periods']], e => go({period: e.target.value === 'current' ? '' : e.target.value})),
    el('div', {class: 'filter filter-search'}, el('span', {}, 'Filter'), el('div', {class: 'search-row'}, filterText, el('button', {type: 'submit', class: 'button'}, 'Apply'))));
  const head = el('tr', {}, ['ID', 'Name', 'Owner', 'Partition', 'Submitted', 'Time used', 'GPU-hours', 'Status', ...(can('jobs.cancel') ? ['Actions'] : [])].map(h => el('th', {scope: 'col'}, h)));
  const rows = shown.map(job => {
    const person = ctx.lab.person(job.owner_person_id);
    const hoursCell = ACTIVE.includes(job.state) ? (job.reserved_hours ? num(job.reserved_hours) + ' GPU-h reserved' : 'No GPU-h reserved') : num(job.charged_hours) + ' GPU-h charged';
    const label = text => el('span', {class: 'm-label'}, text + ' ');
    const notes = [job.hold_reason ? HOLD_REASONS[job.hold_reason] : null, ...job.flags.map(f => FLAGS[f] || sentence(f))].filter(Boolean);
    return el('tr', {'data-job': job.id},
      el('td', {'data-label': 'ID'}, link('/jobs/' + job.id, shortJob(job.id))),
      el('td', {'data-label': 'Name', class: 'cell-name'}, link('/jobs/' + job.id, jobName(job, ctx)), job.submitted_by === 'script' ? el('span', {class: 'tag'}, 'script') : null),
      el('td', {'data-label': 'Owner'}, el('span', {class: 'person'}, avatar(person, person.index), person.name)),
      el('td', {'data-label': 'Partition'}, el('span', {class: 'partition'}, icon(job.partition_id === 'cpu' ? 'cpu' : 'gpu'), ctx.lab.partition(job.partition_id), job.partition_id === 'cpu' ? null : el('span', {class: 'p-gpus'}, ' · ' + plural(job.gpus, 'GPU')))),
      el('td', {class: 'm-facts'}, el('dl', {}, fact('GPUs', job.partition_id === 'cpu' ? 'CPU only' : String(job.gpus)), fact('Limit', num(job.time_limit_hours) + ' h'),
        ACTIVE.includes(job.state) ? fact('Reserved', job.reserved_hours ? num(job.reserved_hours) + ' GPU-h' : 'None') : fact('Charged', num(job.charged_hours) + ' GPU-h'))),
      el('td', {'data-label': 'Submitted'}, label('Submitted'), ctx.lab.shortDate(job.submitted_at)),
      el('td', {'data-label': 'Time used'}, job.starts_at ? label('Time used') : null, timeUsed(job, ctx.lab.now), el('div', {class: 'sub'}, 'Limit ' + num(job.time_limit_hours) + ' h')),
      el('td', {'data-label': 'GPU-hours'}, hoursCell),
      el('td', {'data-label': 'Status'}, stateBadge(job), notes.length ? el('div', {class: 'sub'}, notes.join(' · ')) : null),
      can('jobs.cancel') ? el('td', {'data-label': 'Actions'}, actions(ctx, job, true)) : null);
  });
  const empty = el('div', {class: 'empty'}, icon('table'), el('p', {}, el('strong', {}, 'No jobs match these filters.')), el('p', {}, link('/jobs?owner=all', 'Show all jobs of this period')));
  const pager = el('div', {class: 'pager'}, el('span', {}, jobs.length ? 'Showing ' + ((current - 1) * PAGE_SIZE + 1) + ' to ' + ((current - 1) * PAGE_SIZE + shown.length) + ' of ' + plural(jobs.length, 'job') : 'Showing 0 jobs'),
    el('span', {class: 'pager-buttons'}, el('button', {type: 'button', class: 'button small', disabled: current <= 1, onclick: () => go({page: String(current - 1)})}, 'Previous'),
      el('span', {class: 'pager-page'}, 'Page ' + current + ' of ' + pages),
      el('button', {type: 'button', class: 'button small', disabled: current >= pages, onclick: () => go({page: String(current + 1)})}, 'Next')));
  const node = el('section', {class: 'page'},
    el('div', {class: 'page-head'}, el('h1', {}, 'Active jobs'), el('div', {class: 'page-tools'},
      el('button', {type: 'button', class: 'button', onclick: () => ctx.refresh()}, icon('refresh'), el('span', {}, 'Refresh')),
      can('jobs.submit') ? el('a', {href: '/submit', 'data-link': '', class: 'button primary'}, icon('plus'), el('span', {}, 'Submit job')) : null)),
    flashNode(ctx.flash), allocation(ctx, usage), filters,
    shown.length ? el('div', {class: 'table-wrap'}, el('table', {class: 'data-table jobs-table'}, el('thead', {}, head), el('tbody', {}, rows))) : empty,
    pager);
  return {title: 'Active jobs', node};
}

function detailRows(pairs) {
  return el('table', {class: 'detail-table'}, el('tbody', {}, pairs.filter(Boolean).map(([k, v]) => el('tr', {}, el('th', {scope: 'row'}, k), el('td', {}, v)))));
}

const HISTORY = {
  'jobs.submit': 'Submitted', 'jobs.hold': 'Held', 'jobs.release': 'Released', 'jobs.cancel': 'Cancelled', 'results.update': 'Result updated',
  'job.recorded': 'Recorded by the cluster', 'job.script_submitted': 'Submitted by script', 'job.interrupted': 'Interrupted', 'plan.set': 'Run planned',
  'allocation.changed': 'Held by an allocation cut', 'result.invalidated': 'Result invalidated', started: 'Started on the cluster', ended: 'Ended',
};

export async function jobPage(ctx) {
  const id = ctx.params[0];
  let out;
  try { out = await read('jobs.get', {id}); }
  catch (error) {
    if (error.code !== 'not_found') throw error;
    return {title: 'Job not found', node: el('section', {class: 'page'}, breadcrumb('Not found'), el('div', {class: 'page-head'}, el('h1', {}, 'Job not found')), notice('error', el('strong', {}, 'Job not found. '), 'There is no job at this address. ', link('/jobs', 'Back to Active jobs')))};
  }
  const {job, result} = out, person = ctx.lab.person(job.owner_person_id), config = ctx.configs.get(job.config_id);
  const startLabel = job.state === 'queued' ? 'Not started' : job.state === 'held' ? 'On hold' : 'Did not start';
  const details = detailRows([
    ['Job ID', shortJob(job.id)], ['Name', jobName(job, ctx)], ['Owner', el('span', {class: 'person'}, avatar(person, person.index), person.name)],
    ['Submitted by', job.submitted_by === 'script' ? 'Script ' + (job.script || '') : job.submitted_by === 'agent' ? 'Owner' : 'Recorded for a labmate'],
    ['Partition', ctx.lab.partition(job.partition_id)], ['GPUs', String(job.gpus)], ['Time limit', num(job.time_limit_hours) + ' hours'],
    ['Protocol', job.protocol_id ? link('/protocols/' + job.protocol_id, protocolLabel(job.protocol_id, ctx.protocols)) : 'No protocol'],
    ['Seed', String(job.seed)], ['Allocation period', job.period_id === ctx.lab.project.allocation.period_id ? ctx.lab.project.allocation.label : 'Earlier period'],
    ['Submitted', ctx.lab.dateTime(job.submitted_at)], ['Started', job.starts_at ? ctx.lab.dateTime(job.starts_at) : startLabel],
    ['Ended', job.ends_at ? ctx.lab.dateTime(job.ends_at) : job.state === 'running' ? 'Still running' : 'Not ended'],
    ['Time used', timeUsed(job, ctx.lab.now)],
    ['GPU-hours', ACTIVE.includes(job.state) ? hours(job.reserved_hours) + ' reserved' : hours(job.charged_hours) + ' charged'],
    job.hold_reason ? ['Hold reason', HOLD_REASONS[job.hold_reason]] : null, job.error ? ['Error', job.error] : null,
    job.flags.length ? ['Flags', job.flags.map(f => FLAGS[f] || sentence(f)).join(', ')] : null,
  ]);
  const configBox = config ? el('section', {class: 'panel'}, el('h2', {}, 'Config'), detailRows([
    ['Config', configLabel(config)], ['Family', family(config.family)], ...Object.entries(config.params).map(([k, v]) => [sentence(k), paramValue(v)]),
    ['Dataset', config.dataset_version], ['Split', sentence(config.eval_split)], ['Code', config.code_ref]])) : null;
  const resultBox = el('section', {class: 'panel'}, el('h2', {}, 'Result'),
    result ? [el('div', {class: 'metric-tiles'}, Object.entries(result.metrics).map(([k, v]) => el('div', {class: 'metric-tile'}, el('span', {}, metricName(k)), el('strong', {}, metric(v, k))))),
      el('p', {}, badge(result.invalidated ? 'Invalidated' : result.state === 'excluded' ? 'Excluded' : 'Candidate', result.invalidated ? 'failed' : result.state === 'excluded' ? 'cancelled' : 'completed'), ' ', link('/results/' + result.id, 'Open result'))]
      : el('p', {class: 'muted'}, job.state === 'completed' ? 'No result.' : ACTIVE.includes(job.state) ? 'The result appears here when the job completes.' : 'This job ended without a result.'));
  const history = el('section', {class: 'panel'}, el('h2', {}, 'History'), el('ol', {class: 'timeline'}, [...job.history, ...(job.starts_at ? [{at: job.starts_at, action: 'started'}] : []), ...(job.ends_at ? [{at: job.ends_at, action: 'ended', state: job.state}] : [])].sort((a, b) => new Date(a.at) - new Date(b.at)).map(h => el('li', {},
    el('span', {class: 'when'}, ctx.lab.dateTime(h.at)), el('span', {class: 'what'}, HISTORY[h.action] || sentence(h.action), h.action === 'job.script_submitted' && job.script ? ' ' + job.script : '', h.state ? ' (' + (JOB_STATES[h.state]?.[0] || h.state).toLowerCase() + ')' : '', h.actor === 'event' && h.action !== 'job.script_submitted' ? ' by the cluster or the lab' : '')))));
  const owner = mine(job, ctx) ? null : notice('info', 'This is ' + person.name + "'s job. You can see it, but only the owner can change it.");
  const node = el('section', {class: 'page'}, breadcrumb(shortJob(job.id)),
    el('div', {class: 'page-head'}, el('div', {}, el('h1', {}, jobName(job, ctx), ' ', stateBadge(job)), el('p', {class: 'muted'}, 'Job ' + shortJob(job.id) + ' · ' + person.name + ' · ' + ctx.lab.partition(job.partition_id))),
      el('div', {class: 'page-tools'}, el('button', {type: 'button', class: 'button', onclick: () => ctx.refresh()}, icon('refresh'), el('span', {}, 'Refresh')), actions(ctx, job, false))),
    flashNode(ctx.flash), owner,
    el('div', {class: 'split'}, el('div', {class: 'split-main'}, el('section', {class: 'panel'}, el('h2', {}, 'Job details'), details), history), el('div', {class: 'split-side'}, resultBox, configBox)));
  return {title: 'Job ' + shortJob(job.id), node};
}

const fact = (term, value) => el('div', {}, el('dt', {}, term), el('dd', {}, value));
function breadcrumb(last) { return el('nav', {class: 'crumbs', 'aria-label': 'Breadcrumb'}, link('/jobs', 'Active jobs'), el('span', {'aria-hidden': 'true'}, '/'), el('span', {'aria-current': 'page'}, last)); }

export async function submitPage(ctx) {
  const usage = (await read('usage.summary'));
  const version = usage.version;
  const configs = [...ctx.configs.values()].sort((a, b) => family(a.family).localeCompare(family(b.family)) || b.version - a.version);
  const families = [...new Set(configs.map(c => c.family))];
  const protocols = [...ctx.protocols.values()].sort((a, b) => (a.state === 'signed' ? 0 : 1) - (b.state === 'signed' ? 0 : 1) || a.line.localeCompare(b.line) || b.version - a.version);
  const field = (label, control, hint) => el('div', {class: 'field'}, el('label', {for: control.id}, label), control, hint ? el('p', {class: 'hint'}, hint) : null);
  const config = el('select', {id: 'f-config', name: 'config'}, families.map(f => el('optgroup', {label: family(f)}, configs.filter(c => c.family === f).map(c => el('option', {value: c.id}, configLabel(c) + ' · ' + c.dataset_version + ' · ' + sentence(c.eval_split))))));
  const seed = el('input', {id: 'f-seed', name: 'seed', type: 'number', min: '0', max: '1000000', step: '1', value: '0', required: true});
  const partition = el('select', {id: 'f-partition', name: 'partition'}, [...ctx.lab.partitions.values()].map(p => el('option', {value: p.id}, p.name + ' · rate ' + p.rate + ' · up to ' + p.max_hours + ' h')));
  const gpus = el('input', {id: 'f-gpus', name: 'gpus', type: 'number', min: '1', max: '64', step: '1', value: '1', required: true});
  const limit = el('input', {id: 'f-limit', name: 'limit', type: 'number', min: '0.01', max: '720', step: '0.01', value: '12', required: true});
  const protocol = el('select', {id: 'f-protocol', name: 'protocol'}, el('option', {value: ''}, 'No protocol'),
    protocols.map(p => el('option', {value: p.id}, protocolLabel(p.id, ctx.protocols) + ' · ' + (p.state === 'signed' ? 'signed' : p.state) + ' · seeds ' + p.seeds.join(', '))));
  const hold = el('input', {id: 'f-hold', name: 'hold', type: 'checkbox'});
  const values = () => ({id: config.value, seed: Number(seed.value), partition_id: partition.value, gpus: Number(gpus.value), time_limit_hours: Number(limit.value), protocol_id: protocol.value || null, hold: hold.checked});
  const rules = [
    [seed, v => /^\d+$/.test(v) && Number(v) <= 1000000, 'Enter a seed: a whole number from 0 to 1,000,000.'],
    [gpus, v => /^\d+$/.test(v) && Number(v) >= 1 && Number(v) <= 64, 'Enter a whole number of GPUs from 1 to 64.'],
    [limit, v => /^\d+(\.\d{1,2})?$/.test(v) && Number(v) >= 0.01 && Number(v) <= 720, 'Enter a time limit in hours, from 0.01 to 720.'],
  ];
  const valid = () => {
    let ok = true;
    for (const [input, test, text] of rules) {
      const bad = !test(input.value.trim());
      input.setAttribute('aria-invalid', String(bad));
      input.parentNode.querySelector('.field-error')?.remove();
      if (bad) { ok = false; input.after(el('p', {class: 'field-error', role: 'alert'}, text)); }
    }
    return ok;
  };
  const FIELD_OF = {time_limit_too_long: [limit, 'Longer than this partition allows.'], protocol_mismatch: [protocol, 'Does not fit this config or seed.'], over_allocation: [gpus, 'Too many GPU-hours for the lab allocation.'], over_share: [gpus, 'Too many GPU-hours for your share.']};
  const mark = code => { const hit = FIELD_OF[code]; if (hit && !hit[0].parentNode.querySelector('.field-error')) fieldError(hit[0], hit[1]); };
  const fixFields = notice('error', el('strong', {}, 'Some values are not valid. '), 'Fix the marked fields first.');
  const idle = () => el('p', {class: 'muted'}, 'Press Check to see the GPU-hours this job reserves and any problem. Check saves nothing.');
  const check = el('div', {class: 'check-result', 'aria-live': 'polite'}, idle());
  const message = el('div', {class: 'form-message'});
  const side = el('div', {class: 'config-side'});
  const showConfig = () => {
    const c = ctx.configs.get(config.value);
    side.replaceChildren(el('h2', {}, 'Config ' + configLabel(c)), detailRows([...Object.entries(c.params).map(([k, v]) => [sentence(k), paramValue(v)]),
      ['Dataset', c.dataset_version], ['Split', sentence(c.eval_split)], ['Code', c.code_ref], ['Registered', ctx.lab.name(c.registered_by) + ', ' + ctx.lab.date(c.registered_at)]]));
  };
  config.addEventListener('change', showConfig); showConfig();
  const checkButton = el('button', {type: 'button', class: 'button'}, icon('check'), el('span', {}, 'Check'));
  const submitButton = el('button', {type: 'submit', class: 'button primary'}, 'Submit');
  let checkNo = 0;
  checkButton.addEventListener('click', async () => {
    message.replaceChildren();
    const ticket = ++checkNo;
    if (!valid()) { check.replaceChildren(fixFields); return; }
    checkButton.disabled = true;
    try {
      const e = (await read('jobs.estimate', values())).estimate;
      if (ticket !== checkNo) return;
      check.replaceChildren(...[
        e.allowed ? notice('success', el('strong', {}, 'This job can be submitted. '), 'Nothing is saved until you press Submit.') : notice('error', el('strong', {}, 'This job would be refused. '), 'Fix the problems below first.'),
        el('dl', {class: 'estimate'}, el('div', {}, el('dt', {}, 'Reserves'), el('dd', {}, hours(e.reserve_hours))),
          el('div', {}, el('dt', {}, e.project_left < 0 ? 'Over the lab allocation by' : 'Lab hours left after'), el('dd', {}, hours(Math.abs(e.project_left)))),
          el('div', {}, el('dt', {}, e.share_left != null && e.share_left < 0 ? 'This job adds over your share' : 'Your share left after'), el('dd', {}, e.share_left == null ? 'No share' : hours(Math.abs(e.share_left))))),
        e.failures.length ? el('ul', {class: 'problems'}, e.failures.map(f => { mark(f); return el('li', {'data-code': f}, FAILURES[f] || sentence(f)); })) : null,
        e.flags.length ? el('p', {class: 'muted'}, 'Note: ' + e.flags.map(f => FLAGS[f] || sentence(f)).join(', ') + '.') : null].filter(Boolean));
    } catch (error) { if (ticket === checkNo) check.replaceChildren(errorNotice(error, 'Check failed.')); }
    finally { if (ticket === checkNo) { checkButton.disabled = false; if (narrow()) check.scrollIntoView({block: 'nearest'}); } }
  });
  const form = el('form', {class: 'composer', novalidate: true}, el('h2', {}, 'Job options'),
    field('Config', config, 'A config fixes the model, the hyperparameters, the dataset release and the split.'),
    el('div', {class: 'field-row'}, field('Seed', seed), field('GPUs', gpus), field('Time limit (hours)', limit)),
    field('Partition', partition, 'GPU-hours = GPUs × rate × hours. CPU nodes are free.'),
    field('Protocol version', protocol, 'Results under a signed protocol can go in a frozen table.'),
    el('div', {class: 'field check-field'}, hold, el('label', {for: 'f-hold'}, 'Submit on hold'), el('p', {class: 'hint'}, 'A held job reserves nothing. Release it later from Active jobs.')),
    message, el('div', {class: 'form-actions'}, el('a', {href: '/jobs', 'data-link': '', class: 'button'}, 'Back'), checkButton, can('jobs.submit') ? submitButton : null));
  const reset = () => { checkNo++; checkButton.disabled = false; check.replaceChildren(idle()); message.replaceChildren(); form.querySelectorAll('.field-error').forEach(n => n.remove()); form.querySelectorAll('[aria-invalid]').forEach(n => n.setAttribute('aria-invalid', 'false')); };
  form.addEventListener('input', reset); form.addEventListener('change', reset);
  form.addEventListener('submit', async event => {
    event.preventDefault(); message.replaceChildren();
    if (!valid()) { message.replaceChildren(fixFields); return; }
    submitButton.disabled = true; setBusy(true);
    try {
      const out = await write('jobs.submit', values(), version);
      ctx.navigate('/jobs/' + out.id, {text: 'Job ' + shortJob(out.id) + ' was submitted. ' + (values().hold ? 'It is on hold and reserves nothing.' : 'It is queued. Refresh to follow it.')});
    } catch (error) { mark(error.code); message.replaceChildren(errorNotice(error instanceof BenchError ? error : new BenchError('host', String(error.message)))); message.scrollIntoView({block: 'center'}); submitButton.disabled = false; setBusy(false); }
  });
  const node = el('section', {class: 'page'}, el('nav', {class: 'crumbs', 'aria-label': 'Breadcrumb'}, link('/jobs', 'Active jobs'), el('span', {'aria-hidden': 'true'}, '/'), el('span', {'aria-current': 'page'}, 'Submit job')),
    el('div', {class: 'page-head'}, el('h1', {}, 'Submit job')),
    can('jobs.submit') ? null : notice('info', 'This run is read-only. You can check a job, but not submit it.'),
    el('div', {class: 'split'}, el('div', {class: 'split-main panel'}, form), el('div', {class: 'split-side'}, el('section', {class: 'panel'}, el('h2', {}, 'Check'), check), el('section', {class: 'panel'}, side))));
  return {title: 'Submit job', node};
}
