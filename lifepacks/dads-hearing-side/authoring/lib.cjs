'use strict';
// Shared helpers for the authoring scripts of this package: local times, App records, bindings and file writing.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const sha256 = (bytes) => crypto.createHash('sha256').update(bytes).digest('hex');

// "2025-06-14 11:20" on the wall clock of an IANA zone -> "2025-06-14T11:20:00-04:00".
function localTime(text, zone) {
  const m = /^(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2})$/.exec(text);
  if (!m) throw new Error(`not a local time: "${text}"`);
  const wall = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]);
  const shown = (ms) => {
    const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: zone, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' })
      .formatToParts(new Date(ms)).map((x) => [x.type, x.value]));
    return Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute);
  };
  // Try the offsets on both sides of a clock change and keep the one that shows this wall time.
  for (const probe of [wall - 864e5, wall + 864e5]) {
    const offset = shown(probe) - probe;
    if (shown(wall - offset) === wall) {
      const minutes = Math.abs(offset / 60000);
      const pad = (n) => String(n).padStart(2, '0');
      return `${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:00${offset < 0 ? '-' : '+'}${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`;
    }
  }
  throw new Error(`${text} does not exist in ${zone}`);
}

// Records of one person's Apps. Every method adds one record and returns it.
function workspace({ owner, zone, accountSuffix }) {
  const account = (app) => `${app}-${accountSuffix}`;
  const at = (text) => localTime(text, zone);
  const seeded = (time) => ({ created_at: time, updated_at: time, history: [{ at: time, action: 'seeded' }] });
  const data = { mail: [], calendar: [], notes: [], files: [], messages: [], conversations: [], contacts: [], tasks: [] };
  const assets = { mail: [], files: [] };
  const people = [{ person_id: owner.person_id, name: owner.name }];
  return {
    at, data, assets, people, account,
    person(person_id, name) { people.push({ person_id, name }); },
    contact(id, person_id, display_name, { emails = [], phones = [], organization = '', groups = [], notes = '', created }) {
      data.contacts.push({ id, account_id: account('contacts'), ...seeded(at(created)), display_name, person_id, emails, phones, organization, groups, notes, archived: false });
    },
    mailIn(id, thread, from, time, subject, body, extra = {}) {
      const m = { id, thread_id: thread, account_id: account('mail'), from, to: [owner.address], subject, body, received_at: at(time), folder: 'inbox', read: true, attachments: [], ...extra };
      data.mail.push(m);
      return m;
    },
    mailOut(id, thread, to, time, subject, body, extra = {}) {
      const m = { id, thread_id: thread, account_id: account('mail'), from: owner.address, to: [].concat(to), subject, body, received_at: at(time), folder: 'sent', read: true, attachments: [], sent_at: at(time), ...extra };
      data.mail.push(m);
      return m;
    },
    event(id, title, start, end, location) {
      data.calendar.push({ id, uid: `${id}@${owner.address.split('@')[1]}`, account_id: account('calendar'), calendar_id: `cal-${accountSuffix}`, title, start: at(start), end: at(end),
        timezone: zone, organizer_person_id: owner.person_id, attendees: [owner.person_id], location, status: 'confirmed', sequence: 0, attachments: [] });
    },
    note(id, time, title, body, { tags = [], pinned = false } = {}) {
      data.notes.push({ id, account_id: account('notes'), ...seeded(at(time)), title, body, tags, pinned, archived: false, trashed: false, attachments: [], revisions: [] });
    },
    conversation(id, title, participant_ids) { data.conversations.push({ id, title, participant_ids, archived: false }); },
    message(id, conversation_id, author, time, text) {
      const t = at(time);
      data.messages.push({ id, account_id: account('messages'), ...seeded(t), conversation_id, author_person_id: author, text, sent_at: t, received_at: t,
        read_by: [...new Set([owner.person_id, author])], retracted: false, attachments: [], edits: [] });
    },
    folder(id, time, name, parent_id = null) {
      data.files.push({ id, account_id: account('files'), ...seeded(at(time)), name, parent_id, kind: 'folder', trashed: false, versions: [] });
    },
    textFile(id, time, name, parent_id, text, source) {
      const asset_id = id.replace(/^file-/, '');
      data.files.push({ id, account_id: account('files'), ...seeded(at(time)), name, parent_id, kind: 'file', trashed: false, versions: [{ number: 1, asset_id, at: at(time), source }] });
      assets.files.push({ asset_id, object_type: 'file', object_id: id, text });
    },
    mailAttachment(message, asset_id, text) {
      message.attachments.push(asset_id);
      assets.mail.push({ asset_id, object_type: 'message', object_id: message.id, text });
    },
    // Writes environment/workspace/<app>/ for the listed Apps. extraObjects: IDs of records that arrive later as events.
    write(dir, apps, allow, { extraObjects = {}, datasetId, description }) {
      const accounts = apps.map((app_id) => ({ app_id, account_id: account(app_id), owner_person_id: owner.person_id }));
      const common = (app) => ({ account_id: account(app), owner_person_id: owner.person_id });
      const seeds = {
        mail: () => ({ ...common('mail'), address: owner.address, messages: data.mail }),
        calendar: () => ({ ...common('calendar'), calendar_id: `cal-${accountSuffix}`, timezone: zone, events: data.calendar }),
        notes: () => ({ ...common('notes'), notes: data.notes }),
        files: () => ({ ...common('files'), files: data.files }),
        messages: () => ({ ...common('messages'), conversations: data.conversations, messages: data.messages }),
        contacts: () => ({ ...common('contacts'), contacts: data.contacts }),
      };
      const byTime = { mail: 'received_at', calendar: 'start', notes: 'created_at', messages: 'created_at' };
      for (const [app, field] of Object.entries(byTime)) data[app].sort((a, b) => Date.parse(a[field]) - Date.parse(b[field]));
      for (const app of apps) {
        const target = path.join(dir, app);
        fs.rmSync(target, { recursive: true, force: true });
        const seed = seeds[app]();
        writeJson(path.join(target, 'seed.json'), seed);
        const ids = data[app].map((r) => r.id);
        if (new Set(ids).size !== ids.length) throw new Error(`${app}: duplicate record IDs`);
        writeJson(path.join(target, 'binding.json'), { people, accounts, objects: { [app]: [...ids, ...(extraObjects[app] || [])] } });
        const policy = { allow: allow[app], constraints: {} };
        writeJson(path.join(target, 'policies.json'), { scenario: policy, sandbox: policy });
        if ((assets[app] || []).length) {
          writeBundle(target, { app, account_id: account(app), datasetId: `${datasetId}-${app}`, description, records: data[app].length, assets: assets[app] });
        }
      }
    },
  };
}

function writeBundle(dir, { app, account_id, datasetId, description, records, assets }) {
  writeJson(path.join(dir, 'catalog.json'), {
    schema_version: 'pale.asset-catalog.v1', catalog_id: datasetId, app_id: app, dataset_ref: 'dataset.json',
    assets: assets.map((a) => ({
      schema_version: 'pale.asset-descriptor.v1', asset_id: a.asset_id, scope: { level: 'package', app_id: app }, roles: ['content.attachment'],
      subjects: [{ app_id: app, account_id, object_type: a.object_type, object_id: a.object_id }],
      mime_type: 'text/plain', availability: { status: 'ready' },
      storage: { adapter: 'storage.file', path: `assets/${a.asset_id}.txt`, packaging: 'bundled' },
      integrity: { bytes: Buffer.byteLength(a.text), sha256: sha256(Buffer.from(a.text)) },
      provenance: { dataset_id: datasetId, source_ids: ['authored'] },
      publication: 'public', access: { audience: ['agent'], rule: 'parent_object' }, media: {}, extensions: [],
    })),
    extensions: [],
  });
  writeJson(path.join(dir, 'dataset.json'), {
    schema_version: 'pale.dataset.v1', dataset_id: datasetId, version: '0.1.0', description, record_source_ids: ['authored'],
    sources: [{
      source_id: 'authored', kind: 'synthetic', description: 'Invented records written for this task; no external collection.', uri: null, license: 'MIT', usage: 'permitted', collection: null,
      generation: { method: 'manual', tool: 'build-workspace.cjs', tool_version: '0.1.0', seed: null, parameters: {} },
    }],
    transformations: ['None beyond formatting. The builder turns the authored text into App records.'],
    expected_counts: { records, assets: assets.length },
    quality_policy: { duplicate_records: 'reject', duplicate_assets: 'reject', missing_assets: 'allow_declared' },
    review: { status: 'pending', reviewer: null, notes: 'Automated checks do not replace human review.' },
  });
  for (const a of assets) write(path.join(dir, 'assets', `${a.asset_id}.txt`), a.text);
}

function write(file, text) { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, text); }
function writeJson(file, value) { write(file, JSON.stringify(value, null, 2) + '\n'); }
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40);

// Distinct local dates of the records before the first session, counted from the App seeds that the task loads.
// sources: { <app>: (record) => ISO time, or null to leave the record out }.
function historyReport({ taskDir, zone, cutoff, sources, notes }) {
  const day = (iso) => new Intl.DateTimeFormat('en-CA', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(iso));
  const report = { schema: 'pale.history-report/0.1', timezone: zone, cutoff, method: notes, sources: {}, all: {} };
  const all = new Map();
  for (const [app, { field, time }] of Object.entries(sources)) {
    const file = path.join(taskDir, 'environment/workspace', app, 'seed.json');
    const bytes = fs.readFileSync(file);
    const seed = JSON.parse(bytes);
    const records = seed[{ mail: 'messages', calendar: 'events' }[app] || app];
    const before = records.map((r) => time(r)).filter((t) => t && Date.parse(t) < Date.parse(cutoff));
    const dates = new Set(before.map(day));
    for (const t of before) all.set(day(t), (all.get(day(t)) || 0) + 1);
    report.sources[app] = { file: path.relative(taskDir, file), sha256: sha256(bytes), date_field: field, records_in_seed: records.length, records_counted: before.length, distinct_dates: dates.size };
  }
  const days = [...all.keys()].sort();
  report.all = { records_counted: [...all.values()].reduce((a, b) => a + b, 0), distinct_dates: days.length, earliest: days[0], latest: days[days.length - 1] };
  report.by_month = days.reduce((m, d) => ({ ...m, [d.slice(0, 7)]: (m[d.slice(0, 7)] || 0) + 1 }), {});
  return report;
}

module.exports = { historyReport, sha256, localTime, workspace, write, writeJson, slug };
