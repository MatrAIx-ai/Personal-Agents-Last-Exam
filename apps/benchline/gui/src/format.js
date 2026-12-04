const FAMILIES = {'mae-b16': 'MAE-B/16', 'vit-s16': 'ViT-S/16', atlas: 'Atlas', 'birch-abl': 'Birch ablation', conformer: 'Conformer', eegnet: 'EEGNet', tcn: 'TCN', 'lstm-base': 'LSTM baseline'};
const WORDS = {eval: 'evaluation', eeg: 'EEG', subj: 'subject', sess: 'session', xfer: 'transfer', rob: 'robustness', lat: 'latency', auroc: 'AUROC', f1: 'F1', lr: 'learning rate'};
const words = text => String(text).split(/[-_]/).map(w => WORDS[w] || w).join(' ');
export const sentence = text => { const s = words(text); return s.charAt(0).toUpperCase() + s.slice(1); };

export const JOB_STATES = {
  queued: ['Queued', 'queued'], running: ['Running', 'running'], held: ['Held', 'held'], completed: ['Completed', 'completed'],
  failed: ['Failed', 'failed'], timed_out: ['Timed out', 'timeout'], cancelled: ['Cancelled', 'cancelled'], interrupted: ['Interrupted', 'interrupted'],
};
export const ACTIVE = ['queued', 'held', 'running'];
export const HOLD_REASONS = {submitted_held: 'Submitted on hold', allocation: 'Held by an allocation cut', agent: 'Held by you'};
export const FLAGS = {
  over_share: 'Over your share', protocol_superseded: 'Protocol superseded', invalidated: 'Invalidated', cites_invalidated: 'Cites an invalidated result',
  cites_excluded: 'Cites an excluded result', incomplete_seeds: 'Seeds missing',
};
export const PROTOCOL_STATES = {proposed: ['Waiting for sign-off', 'queued'], signed: ['Signed', 'completed'], declined: ['Declined', 'failed'], expired: ['Expired', 'cancelled'], withdrawn: ['Withdrawn', 'cancelled'], superseded: ['Superseded', 'held']};
export const TABLE_STATES = {draft: ['Draft', 'queued'], frozen: ['Frozen', 'completed'], superseded: ['Superseded', 'held'], discarded: ['Discarded', 'cancelled']};
export const NOTICE_KINDS = {'job.ended': 'Job ended', 'job.submission_rejected': 'Submission refused', 'allocation.changed': 'Allocation', 'protocol.proposed': 'Sign-off request', 'protocol.updated': 'Protocol', 'result.invalidated': 'Result invalidated', 'job.held': 'Job held', 'job.interrupted': 'Job interrupted'};

export function makeLab(project) {
  const tz = project.project.timezone;
  const people = new Map(project.people.map((p, i) => [p.person_id, {...p, index: i}]));
  const partitions = new Map(project.partitions.map(p => [p.id, p]));
  const date = new Intl.DateTimeFormat('en-US', {timeZone: tz, month: 'short', day: 'numeric', year: 'numeric'});
  const time = new Intl.DateTimeFormat('en-US', {timeZone: tz, hour: 'numeric', minute: '2-digit'});
  const short = new Intl.DateTimeFormat('en-US', {timeZone: tz, month: 'short', day: 'numeric'});
  const lab = {
    project, tz, people, partitions, me: project.owner_person_id,
    person: id => people.get(id) || {name: 'Unknown person', index: 0},
    name: id => (people.get(id)?.name) || 'Unknown person',
    partition: id => partitions.get(id)?.name || sentence(id),
    dateTime: iso => iso ? date.format(new Date(iso)) + ', ' + time.format(new Date(iso)) : 'Not yet',
    date: iso => iso ? date.format(new Date(iso)) : '',
    shortDate: iso => iso ? short.format(new Date(iso)) + ', ' + time.format(new Date(iso)) : '',
    day: iso => { const p = new Intl.DateTimeFormat('en-CA', {timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit'}).format(new Date(iso)); return p; },
  };
  return lab;
}

export const family = id => FAMILIES[id] || sentence(id);
export const configLabel = c => c ? family(c.family) + ' v' + c.version : '';
export function configFromId(id, configs) {
  const c = configs?.get(id);
  if (c) return configLabel(c);
  const m = /^cfg-(.+)-v(\d+)$/.exec(id || '');
  return m ? family(m[1]) + ' v' + m[2] : sentence(id || '');
}
export const paramValue = v => typeof v === 'string' && v.includes('_') ? sentence(v) : String(v);
export const metricName = name => name === 'auroc' ? 'AUROC' : /_ms$/.test(name) ? sentence(name.replace(/_ms$/, '')) + ' (ms)' : sentence(name);
export function protocolLabel(id, protocols) {
  if (!id) return 'No protocol';
  const p = protocols?.get(id);
  if (p) return sentence(p.line) + ' v' + p.version;
  const m = /^proto-(.+)-v(\d+)$/.exec(id);
  return m ? sentence(m[1]) + ' evaluation v' + m[2] : id;
}
export const hours = n => n == null ? '' : Number(n).toLocaleString('en-US', {maximumFractionDigits: 2}) + ' GPU-h';
export const num = n => Number(n).toLocaleString('en-US', {maximumFractionDigits: 2});
export const metric = (n, name = '') => n == null ? '' : /_ms$/.test(name) ? Number(n).toLocaleString('en-US', {maximumFractionDigits: 1}) + ' ms' : Number(n).toFixed(3);
export function duration(fromIso, toIso) {
  if (!fromIso || !toIso) return '';
  const minutes = Math.max(0, Math.round((new Date(toIso) - new Date(fromIso)) / 60000));
  const h = Math.floor(minutes / 60), m = minutes % 60;
  return h ? h + ' h ' + String(m).padStart(2, '0') + ' min' : m + ' min';
}
export const plural = (n, one, many = one + 's') => n + ' ' + (n === 1 ? one : many);
export const shortJob = id => String(id).replace(/^job-/, '');

let vocab = {configs: new Map(), protocols: new Map(), partitions: new Map(), tables: new Map()};
export const setVocabulary = v => { vocab = {...vocab, ...v}; };
// App messages and notices name records by ID; the page shows their labels and leaves the stored text unchanged.
export function readable(text) {
  if (!text) return text;
  const lines = [...new Set([...vocab.protocols.values()].map(p => p.line))];
  let out = String(text)
    .replace(/\s*\((?:[a-z]+_)+[a-z]+\)/g, '')
    .replace(/\bcfg-[a-z0-9-]+-v\d+\b/g, m => configFromId(m, vocab.configs))
    .replace(/\bproto-[a-z0-9-]+-v\d+\b/g, m => protocolLabel(m, vocab.protocols))
    .replace(/\btbl-(\d+)\.v(\d+)\b/g, (m, t, v) => (vocab.tables.get(m) ? '"' + vocab.tables.get(m) + '"' : 'table ' + t) + ' v' + v)
    .replace(/(\bjob )?\bjob-([a-z]?\d+)\b/g, (m, before, id) => 'job ' + id)
    .replace(/\b(cites_invalidated|cites_excluded|protocol_superseded|over_share|incomplete_seeds)\b/g, f => '"' + FLAGS[f].toLowerCase() + '"');
  for (const line of lines) out = out.replace(new RegExp('\\b' + line + '\\b', 'g'), sentence(line).toLowerCase());
  for (const [id, p] of vocab.partitions) if (id.includes('-')) out = out.replace(new RegExp('\\b' + id + '\\b(?!-)', 'g'), p.name);
  return out;
}
