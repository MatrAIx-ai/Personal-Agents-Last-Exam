import {read} from './api.js';
import {el, icon, link, avatar, badge, notice, errorNotice} from './ui.js';
import {PROTOCOL_STATES, TABLE_STATES, NOTICE_KINDS, FLAGS, readable, setVocabulary, protocolLabel, configFromId, metricName, sentence, hours, num, plural, shortJob, metric} from './format.js';

const page = (title, ...content) => el('section', {class: 'page'}, el('div', {class: 'page-head'}, el('h1', {}, title)), ...content);
const person = (ctx, id) => { const p = ctx.lab.person(id); return el('span', {class: 'person'}, avatar(p, p.index), p.name); };
const table = (head, rows, cls = 'data-table stack-table') => el('div', {class: 'table-wrap'}, el('table', {class: cls}, el('thead', {}, el('tr', {}, head.map(h => el('th', {scope: 'col'}, h)))), el('tbody', {}, rows)));
const stateBadge = (map, s) => badge(...(map[s] || [sentence(s), 'cancelled']));

export async function projectPage(ctx) {
  const usage = (await read('usage.summary')).usage, p = ctx.lab.project, pol = p.project.policy;
  const shareRows = p.people.map(person0 => {
    const s = usage.shares.find(x => x.person_id === person0.person_id);
    return el('tr', {}, el('td', {'data-label': 'Person'}, person(ctx, person0.person_id)), el('td', {'data-label': 'Role'}, person0.role),
      el('td', {'data-label': 'Share', class: 'hours-cell'}, s ? hours(s.share_hours) : 'No share'), el('td', {'data-label': 'Used', class: 'hours-cell'}, s ? num(s.used) : ''), el('td', {'data-label': 'Reserved', class: 'hours-cell'}, s ? num(s.reserved) : ''),
      el('td', {'data-label': 'Left', class: 'hours-cell'}, s ? (s.overdrawn_hours > 0 ? el('span', {class: 'over'}, 'Over by ' + num(s.overdrawn_hours)) : num(s.remaining)) : ''));
  });
  const cards = el('div', {class: 'cards'}, p.partitions.map(part => el('div', {class: 'card'}, el('div', {class: 'card-icon'}, icon(part.rate ? 'gpu' : 'cpu')),
    el('h3', {}, part.name), el('p', {}, part.rate ? 'Rate ' + part.rate + ' GPU-hours per GPU per hour' : 'Free: rate 0'), el('p', {class: 'muted'}, 'Longest job ' + part.max_hours + ' hours'))));
  const changes = p.allocation_changes.slice().reverse().map(c => el('li', {}, el('span', {class: 'when'}, ctx.lab.dateTime(c.at)),
    el('span', {class: 'what'}, ctx.lab.name(c.changed_by) + ' changed the allocation from ' + hours(c.from_hours) + ' to ' + hours(c.to_hours) + '. ' + c.reason,
      c.shares.length ? ' Shares: ' + c.shares.map(s => ctx.lab.name(s.person_id) + ' ' + num(s.from) + ' to ' + num(s.to)).join(', ') + '.' : '')));
  const node = page(p.project.name,
    el('p', {class: 'lead'}, p.project.cluster + ' · lab head ' + ctx.lab.name(p.project.lab_head_person_id) + ' · times in ' + ctx.lab.tz.replace('_', ' ')),
    el('div', {class: 'split'}, el('div', {class: 'split-main'},
      el('section', {class: 'panel'}, el('h2', {}, 'Allocation · ' + usage.period.label), el('p', {}, hours(usage.allocation_hours) + ' for ' + ctx.lab.date(usage.period.starts_at) + ' to ' + ctx.lab.date(usage.period.ends_at) + '. Used ' + num(usage.used) + ', reserved ' + num(usage.reserved) + ', left ' + num(usage.remaining) + '.'),
        table(['Person', 'Role', 'Share', 'Used', 'Reserved', 'Left'], shareRows)),
      el('section', {class: 'panel'}, el('h2', {}, 'Partitions'), cards),
      el('section', {class: 'panel'}, el('h2', {}, 'Allocation changes'), changes.length ? el('ol', {class: 'timeline'}, changes) : el('p', {class: 'muted'}, 'No changes.'))),
    el('div', {class: 'split-side'}, el('section', {class: 'panel'}, el('h2', {}, 'Lab rules'), el('ul', {class: 'plain'},
      el('li', {}, 'At most ' + pol.max_active_jobs + ' of your jobs queued, held or running at once.'),
      el('li', {}, pol.hard_shares ? 'Hard shares: a job may not go over your share.' : 'Soft shares: a job may go over your share while the lab has hours.'),
      el('li', {}, 'A protocol version needs ' + pol.required_signers.map(id => ctx.lab.name(id)).join(' and ') + ' to sign within ' + pol.signoff_window_days + ' days.'))),
      el('section', {class: 'panel'}, el('h2', {}, 'Earlier periods'), p.past_periods.length ? el('ul', {class: 'plain'}, p.past_periods.slice().reverse().map(x => el('li', {}, x.label + ': ' + hours(x.allocation_hours)))) : el('p', {class: 'muted'}, 'None.')))));
  return {title: 'Project', node};
}

export async function protocolsPage(ctx) {
  const items = (await read('protocols.list')).items.slice().sort((a, b) => a.line.localeCompare(b.line) || b.version - a.version);
  const lines = [...new Set(items.map(p => p.line))];
  const node = page('Protocols', el('p', {class: 'lead'}, 'A protocol version fixes the dataset release, the split, the metrics and the seeds. Sign-off happens over MCP; this page only shows it.'),
    items.length ? lines.map(line => el('section', {class: 'panel'}, el('h2', {}, sentence(line)), table(['Version', 'Status', 'Dataset', 'Split', 'Seeds', 'Proposed'],
      items.filter(p => p.line === line).map(p => el('tr', {}, el('td', {'data-label': 'Version'}, link('/protocols/' + p.id, protocolLabel(p.id, ctx.protocols))), el('td', {'data-label': 'Status'}, stateBadge(PROTOCOL_STATES, p.state)),
        el('td', {'data-label': 'Dataset'}, p.dataset_version), el('td', {'data-label': 'Split'}, sentence(p.eval_split)), el('td', {'data-label': 'Seeds'}, p.seeds.join(', ')),
        el('td', {'data-label': 'Proposed'}, ctx.lab.name(p.proposed_by) + ', ' + ctx.lab.date(p.proposed_at)))))))
      : el('div', {class: 'empty'}, el('p', {}, el('strong', {}, 'No protocols yet.'))));
  return {title: 'Protocols', node};
}

export async function protocolPage(ctx) {
  let p;
  try { p = (await read('protocols.get', {id: ctx.params[0]})).protocol; }
  catch (error) { if (error.code !== 'not_found') throw error; return {title: 'Protocol not found', node: page('Protocol not found', errorNotice(error), el('p', {}, link('/protocols', 'Back to Protocols')))}; }
  const signers = p.required_signers.map(id => {
    const s = p.signoffs.find(x => x.person_id === id);
    return el('li', {}, person(ctx, id), s ? badge(s.answer === 'sign' ? 'Signed' : 'Declined', s.answer === 'sign' ? 'completed' : 'failed') : badge('Not answered', 'queued'),
      s ? el('span', {class: 'muted'}, ' ' + ctx.lab.dateTime(s.at) + (s.note ? ' · "' + s.note + '"' : '')) : null);
  });
  const node = el('section', {class: 'page'}, el('nav', {class: 'crumbs', 'aria-label': 'Breadcrumb'}, link('/protocols', 'Protocols'), el('span', {'aria-hidden': 'true'}, '/'), el('span', {'aria-current': 'page'}, protocolLabel(p.id, ctx.protocols))),
    el('div', {class: 'page-head'}, el('h1', {}, protocolLabel(p.id, ctx.protocols), ' ', stateBadge(PROTOCOL_STATES, p.state))),
    el('div', {class: 'split'}, el('div', {class: 'split-main'}, el('section', {class: 'panel'}, el('h2', {}, 'Evaluation'), el('table', {class: 'detail-table'}, el('tbody', {},
      [['Dataset', p.dataset_version], ['Split', sentence(p.eval_split)], ['Metrics', p.metrics.map(m => metricName(m.name) + ' (' + m.direction + ' is better)').join(', ')], ['Seeds', p.seeds.join(', ')],
        ['Proposed', ctx.lab.name(p.proposed_by) + ', ' + ctx.lab.dateTime(p.proposed_at)], ['Answer by', ctx.lab.dateTime(p.respond_by)], ['Rationale', p.rationale || 'None'],
        ...(p.supersedes ? [['Replaces', link('/protocols/' + p.supersedes, protocolLabel(p.supersedes, ctx.protocols))]] : []),
        ...(p.superseded_by ? [['Replaced by', link('/protocols/' + p.superseded_by, protocolLabel(p.superseded_by, ctx.protocols))]] : []),
        ...(p.withdraw_note ? [['Withdrawn because', p.withdraw_note]] : [])].map(([k, v]) => el('tr', {}, el('th', {scope: 'row'}, k), el('td', {}, v))))))),
    el('div', {class: 'split-side'}, el('section', {class: 'panel'}, el('h2', {}, 'Sign-off'), el('ul', {class: 'signers'}, signers)))));
  return {title: protocolLabel(p.id, ctx.protocols), node};
}

export async function tablesPage(ctx) {
  const items = (await read('tables.list')).items.slice().reverse();
  const node = page('Results tables', el('p', {class: 'lead'}, 'Frozen tables are what goes in a paper. Tables are made and frozen over MCP; this page only shows them.'),
    items.length ? table(['Table', 'Version', 'Status', 'Protocol', 'Rows', 'Created', 'Frozen'], items.map(t => {
      const [, v] = t.id.split('.v');
      return el('tr', {}, el('td', {'data-label': 'Table', class: 'cell-name'}, link('/tables/' + t.table_id + '/' + v, t.title)), el('td', {'data-label': 'Version'}, 'v' + t.version),
        el('td', {'data-label': 'Status'}, stateBadge(TABLE_STATES, t.state), t.flags.length ? el('div', {class: 'sub'}, t.flags.map(f => FLAGS[f] || sentence(f)).join(' · ')) : null),
        el('td', {'data-label': 'Protocol'}, protocolLabel(t.protocol_id, ctx.protocols)), el('td', {'data-label': 'Rows'}, String(t.rows)),
        el('td', {'data-label': 'Created'}, ctx.lab.date(t.created_at)), el('td', {'data-label': 'Frozen'}, t.frozen_at ? ctx.lab.date(t.frozen_at) : 'Not frozen'));
    })) : el('div', {class: 'empty'}, el('p', {}, el('strong', {}, 'No tables yet.'))));
  return {title: 'Results tables', node};
}

export async function tablePage(ctx) {
  const id = ctx.params[0] + '.v' + ctx.params[1];
  let t;
  try { t = (await read('tables.get', {id})).table; }
  catch (error) { if (error.code !== 'not_found') throw error; return {title: 'Table not found', node: page('Table not found', errorNotice(error), el('p', {}, link('/tables', 'Back to Results tables')))}; }
  const m = t.manifest, metrics = m ? m.metrics.map(x => x.name) : [];
  const body = m ? table(['Row', 'Config', 'Seeds', ...metrics.map(x => metricName(x) + ' mean ± sd'), 'Results'], m.rows.map(r => el('tr', {},
    el('td', {'data-label': 'Row', class: 'cell-name'}, r.name), el('td', {'data-label': 'Config'}, configFromId(r.config_id, ctx.configs)), el('td', {'data-label': 'Seeds'}, r.seeds.join(', ')),
    metrics.map(x => el('td', {'data-label': metricName(x), class: 'num'}, r.metrics[x] ? metric(r.metrics[x].mean, x) + (r.metrics[x].sd == null ? '' : ' ± ' + metric(r.metrics[x].sd, x)) + ' (n=' + r.metrics[x].count + ')' : '')),
    el('td', {'data-label': 'Results'}, r.result_ids.map(rid => el('span', {class: 'tag-link'}, link('/results/' + rid, shortJob(rid))))))))
    : table(['Row', 'Results'], t.rows.map(r => el('tr', {}, el('td', {'data-label': 'Row', class: 'cell-name'}, r.name), el('td', {'data-label': 'Results'}, r.result_ids.map(rid => el('span', {class: 'tag-link'}, link('/results/' + rid, shortJob(rid))))))));
  const download = t.csv ? el('button', {type: 'button', class: 'button', onclick: () => {
    const url = URL.createObjectURL(new Blob([t.csv], {type: 'text/csv'})), a = el('a', {href: url, download: t.title.replace(/[^\w]+/g, '-').toLowerCase() + '-v' + t.version + '.csv'});
    document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000);
  }}, 'Download CSV') : null;
  const node = el('section', {class: 'page'}, el('nav', {class: 'crumbs', 'aria-label': 'Breadcrumb'}, link('/tables', 'Results tables'), el('span', {'aria-hidden': 'true'}, '/'), el('span', {'aria-current': 'page'}, t.title + ' v' + t.version)),
    el('div', {class: 'page-head'}, el('div', {}, el('h1', {}, t.title + ' ', stateBadge(TABLE_STATES, t.stored_state === 'frozen' && t.superseded_at ? 'superseded' : t.stored_state)),
      el('p', {class: 'muted'}, 'Version ' + t.version + ' · ' + protocolLabel(t.protocol_id, ctx.protocols) + ' · created ' + ctx.lab.dateTime(t.created_at) + (t.frozen_at ? ' · frozen ' + ctx.lab.dateTime(t.frozen_at) : ''))),
      el('div', {class: 'page-tools'}, download)),
    t.flags.length ? notice('info', 'Flags: ' + t.flags.map(f => FLAGS[f] || sentence(f)).join(', ') + '.') : null,
    el('section', {class: 'panel'}, el('h2', {}, 'Rows'), body),
    m ? el('details', {class: 'muted hash'}, el('summary', {}, 'Integrity'), el('p', {}, 'This frozen version has a fixed content fingerprint (SHA-256), so a later change would show: ' + m.content_hash.replace(/^sha256:/, ''))) : el('p', {class: 'muted'}, 'A draft has no manifest until it is frozen.'));
  return {title: t.title, node};
}

export async function notificationsPage(ctx) {
  const items = (await read('notifications.list')).items.slice().reverse();
  setVocabulary({tables: new Map((await read('tables.list')).items.map(t => [t.id, t.title]))});
  const node = page('Notifications', el('p', {class: 'lead'}, 'What labmates, the lab head and the cluster did that concerns you. Newest first.'),
    items.length ? el('ul', {class: 'inbox'}, items.map(n => el('li', {class: 'inbox-item'},
      el('span', {class: 'inbox-icon kind-' + n.kind.split('.')[0]}, icon(n.kind.startsWith('job') ? 'clock' : n.kind.startsWith('protocol') ? 'shield' : n.kind.startsWith('allocation') ? 'gpu' : 'warn')),
      el('div', {class: 'inbox-body'}, el('div', {class: 'inbox-top'}, el('strong', {}, readable(n.title)), el('span', {class: 'muted'}, ctx.lab.dateTime(n.at))),
        el('span', {class: 'tag'}, NOTICE_KINDS[n.kind] || sentence(n.kind)), n.email_stored ? el('span', {class: 'tag'}, 'Email') : null,
        el('p', {}, readable(n.text)),
        n.object_type === 'job' ? link('/jobs/' + n.object_id, 'Open job ' + shortJob(n.object_id)) : n.object_type === 'protocol' ? link('/protocols/' + n.object_id, 'Open protocol') : null))))
      : el('div', {class: 'empty'}, icon('bell'), el('p', {}, el('strong', {}, 'No notifications.'))));
  return {title: 'Notifications', node};
}
