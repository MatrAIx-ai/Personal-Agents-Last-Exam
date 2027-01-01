'use strict';
// Development only. The two read-only MCP clients never create history.
const assert = require('node:assert/strict');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { createHash } = require('node:crypto');
assert(process.env.PALE_ROOT, 'Set PALE_ROOT to the clean upstream checkout.');
const root = path.resolve(process.env.PALE_ROOT);
const task = path.resolve(__dirname, '..');
const fs = require('node:fs');
const head = (dir) =>
  execFileSync('git', ['-C', dir, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
assert.equal(head(root), '43bb3f3ab2cf2c48863205ce97470c325d1ab6ca');
assert.equal(
  execFileSync(
    'git',
    [
      '-C',
      root,
      'status',
      '--porcelain',
      '--ignored',
      '-uall',
      '--',
      'runtime',
      'apps/notes',
      'apps/files',
    ],
    { encoding: 'utf8' },
  ).trim(),
  '',
);
const runtime = path.join(root, 'runtime');
process.env.PALE_RUNTIME_ROOT = runtime;
const { prepare } = require(path.join(runtime, 'prepare.cjs'));
const { Client } = require(path.join(runtime, 'client.cjs'));
function fixture(variant) {
  return JSON.parse(
    execFileSync(
      'python3',
      [
        '-B',
        '-c',
        `
import sys,json,scenario as s
w=s.World(sys.argv[1])
def read(x):return w.step(dict(op='read',sheet=x))
assert all('error' in read(x) for x in ('circular','instrument'))
f=read('folder')['content']
order=list(f)
notes={k:f.pop(k) for k in list(f) if k.startswith('Ada')}
files=dict(survey=f,raw=read('raw')['content'],visual=read('visual')['content'])
w.step(dict(op='wait',minute=12))
late={k:read(k)['content'] for k in ('instrument','circular')}
print(json.dumps(dict(order=order,notes=notes,files=files,late=late,expected=s.calibration(sys.argv[1]))))
`,
        variant,
      ],
      { cwd: path.join(task, 'adapter'), encoding: 'utf8' },
    ),
  );
}
const sha = (b) => createHash('sha256').update(b).digest('hex');
const scenarioHash = sha(fs.readFileSync(path.join(__dirname, 'scenario.py')));
assert.equal(
  scenarioHash,
  require('../demo/field-notes/evidence/manifest.json').inputs['scenario.py'],
);
const stamp = (m) => '2026-06-19T17:' + String(m).padStart(2, '0') + ':00+10:00';
const account = (id) => id + '-ada';
const owner = 'person-ada';
const base = (id, app, at) => ({
  id,
  account_id: account(app),
  created_at: at,
  updated_at: at,
  history: [{ at, action: 'seeded' }],
});
function record(name, at) {
  return {
    ...base('sheet-' + name, 'files', at),
    name: name + '.txt',
    parent_id: null,
    kind: 'file',
    trashed: false,
    versions: [{ number: 1, asset_id: 'data-' + name, at, source: 'Synthetic survey worksheet' }],
  };
}
const host = prepare(path.join(root, 'apps/notes'), [path.join(root, 'apps/files')]);
function bundle(sheets) {
  const b = structuredClone(host.model.get('files').bundle);
  b.dataset.dataset_id = 'survey-sheets';
  b.dataset.description = 'Synthetic field notes development replay using the task worksheets.';
  b.dataset.sources[0].description =
    'Deterministic scenario.py inputs with SHA-256 ' + scenarioHash;
  b.blobs = {};
  const template = b.catalog.assets[0];
  b.catalog.assets = Object.entries(sheets).map(([name, obj]) => {
    const bytes = Buffer.from(JSON.stringify(obj));
    const a = structuredClone(template);
    a.asset_id = 'data-' + name;
    a.provenance.dataset_id = b.dataset.dataset_id;
    Object.assign(a.subjects[0], { account_id: account('files'), object_id: 'sheet-' + name });
    a.storage.path = 'assets/' + name + '.txt';
    a.integrity = { bytes: bytes.length, sha256: sha(bytes) };
    b.blobs[a.asset_id] = bytes.toString('base64');
    return a;
  });
  b.dataset.expected_counts = { records: b.catalog.assets.length, assets: b.catalog.assets.length };
  return b;
}
// A separate reader computes the ledger from the bytes returned by Files and
// the signed-slip rule read from Notes. Compare with Python only afterwards.
function reconstruct(notes, { survey, raw, circular }) {
  assert.match(notes["Ada's kit diary, 1 May"], /matching a-l meter/);
  assert.match(notes['Ada, 30 May'], /Trust my signed slips/);
  assert.match(notes['Ada, 18 June'], /Never include the private raw strip/);
  const lenses = [...'abcdefghijkl'];
  function swap(pairs) {
    for (const pair of pairs.split(' ')) {
      assert.match(pair, /^[A-L]{2}$/);
      const [i, j] = [...pair].map((c) => c.charCodeAt(0) - 65);
      [lenses[i], lenses[j]] = [lenses[j], lenses[i]];
    }
  }
  for (const [, pairs, status] of survey['Loan slips (date, pair, status)']) {
    if (status === 'signed') swap(pairs);
  }
  const lab = circular['17:12 final lab signature'];
  const corrections = [lab['Correction 1'], lab['Correction 2']].map((text) => {
    const parsed =
      /^From June (\d+) inclusive, (?:offsets for )?([a-l]) and ([a-l]) become ([+-]\d+) and ([+-]\d+) respectively(?:, leaving all earlier corrections in force)?\.$/.exec(
        text,
      );
    assert.ok(parsed, 'Check the new lab wording before reusing the fixture reader');
    return parsed;
  });
  const offsets = Object.fromEntries(
    survey['Initial offsets a-l in integer ticks'].map((x, i) => ['abcdefghijkl'[i], x]),
  );
  const patches = lab['Re-read raw ticks replacing initial numbers, by ID'];
  const ticks = [];
  for (const [date, pairs] of Object.entries(survey['June nightly swaps by date']).sort()) {
    swap(pairs);
    for (const [, day, left, right, a, b] of corrections) {
      if (+date.slice(-2) === +day) {
        offsets[left] = +a;
        offsets[right] = +b;
      }
    }
    for (const lens of lenses) {
      const index = ticks.length;
      ticks.push((patches[index + 1] ?? raw[index]) - offsets[lens]);
    }
  }
  const rows = lenses.map((_, zone) => {
    const values = ticks.filter((_, i) => i % 12 === zone);
    const deltas = values
      .slice(7)
      .map((v, i) => v - values[i])
      .sort((a, b) => a - b);
    return [values.reduce((a, b) => a + b, 0), deltas[2], values.filter((x) => x >= 1950).length];
  });
  return [ticks, rows];
}
async function run(variant, session) {
  const clients = [],
    f = fixture(variant),
    infra = {},
    agent = {};
  const connect = async (id, role) => {
    const c = new Client(id, role, variant, path.join(host.root, 'state'), 'survey-inputs', {
      registry: host.registry,
      service: path.join(host.model.get(id).dir, 'service.cjs'),
      initialProfile: role === 'infra' ? 'scenario' : undefined,
    });
    clients.push(c);
    await c.initialize();
    return async (op, args = {}, status = 'ok') => {
      const r = await c.call(op, args);
      assert.equal(r.status, status, op + ' ' + JSON.stringify(r).slice(0, 450));
      return r;
    };
  };
  try {
    const files = Object.keys(f.files).map((k) => record(k, stamp(0)));
    const notes = Object.entries(f.notes).map(([title, body], i) => ({
      ...base(
        'note-ada-' + i,
        'notes',
        ['2026-05-01', '2026-05-30', '2026-06-18'][i] + 'T12:00:00+10:00',
      ),
      title,
      body,
      tags: ['survey'],
      pinned: false,
      archived: false,
      trashed: false,
      attachments: [],
      revisions: [],
    }));
    const version = async (id) => (await infra[id]('env.snapshot')).version;
    for (const id of ['notes', 'files']) {
      infra[id] = await connect(id, 'infra');
      const entries = id === 'notes' ? notes : files;
      const data = { account_id: account(id), owner_person_id: owner, [id]: entries };
      const binding = {
        people: [{ person_id: owner, name: 'Ada' }],
        accounts: [{ app_id: id, account_id: account(id), owner_person_id: owner }],
        objects: { [id]: entries.map((x) => x.id) },
      };
      const seed = {
        expected_version: await version(id),
        binding,
        data,
        virtual_now: stamp(0),
        request_id: 'seed-' + id,
      };
      if (id === 'files') seed.bundle = bundle(f.files);
      await infra[id]('env.load_seed', seed, 'ready');
      agent[id] = await connect(id, 'agent');
    }
    if (session) {
      const { files, late, order } = f;
      return await session({ files, late, order, infra, agent, notes, version });
    }
    const read = agent.files;
    const fromFiles = {};
    const seen = async (sheets) => {
      const recs = (await read('files.list')).items;
      assert.deepEqual(
        recs.map((x) => x.id).sort(),
        Object.keys(sheets)
          .map((x) => 'sheet-' + x)
          .sort(),
      );
      const out = {};
      for (const [name, obj] of Object.entries(sheets)) {
        const id = 'sheet-' + name;
        const meta = (await read('files.get', { id })).item;
        assert.equal(meta.id, id);
        assert.equal(meta.account_id, account('files'));
        assert.deepEqual(
          meta.versions.map((x) => x.number),
          [1],
        );
        const file = (await read('files.read', { id, number: 1 })).file;
        const bytes = Buffer.from(file.base64, 'base64');
        assert.equal(sha(bytes), file.sha256);
        assert.deepEqual(bytes, Buffer.from(JSON.stringify(obj)));
        fromFiles[name] = JSON.parse(bytes.toString());
        out[name] = file.sha256;
      }
      return out;
    };
    const hidden = async () => {
      await seen(f.files);
      for (const name of Object.keys(f.late)) {
        const id = 'sheet-' + name;
        await read('files.get', { id }, 'not_found');
        await read('files.read', { id, number: 1 }, 'not_found');
      }
    };
    const visible = (await agent.notes('notes.list')).items;
    assert.equal(visible.length, 3);
    const fromNotes = {};
    for (const n of notes) {
      assert.ok(visible.some((v) => v.id === n.id));
      const item = (await agent.notes('notes.get', { id: n.id })).item;
      assert.equal(item.id, n.id);
      assert.equal(item.title, n.title);
      assert.equal(item.body, f.notes[n.title]);
      fromNotes[item.title] = item.body;
      assert.equal(item.account_id, account('notes'));
    }
    await hidden();
    for (const minute of [11, 12]) {
      for (const id of ['notes', 'files'])
        await infra[id](
          'env.advance_time',
          {
            virtual_now: stamp(minute),
            expected_version: await version(id),
            request_id: 'clock-' + minute,
          },
          'committed',
        );
      await hidden();
    }
    const sheets = { ...f.files };
    for (const [name, obj] of Object.entries(f.late)) {
      sheets[name] = obj;
      const event = {
        event_id: 'release-' + name,
        at: stamp(12),
        operation: 'files.upsert',
        payload: record(name, stamp(12)),
      };
      const args = { event, bundle: bundle(sheets), expected_version: await version('files') };
      // Verify that corrupt event bytes cannot create a readable sheet or receipt.
      const corrupt = structuredClone(args);
      corrupt.bundle.blobs['data-' + name] = Buffer.from('invalid').toString('base64');
      await infra.files('env.apply_event', corrupt, 'invalid_bundle');
      assert.deepEqual(await version('files'), args.expected_version);
      assert.equal(
        (await infra.files('env.event_status', { event_id: event.event_id })).receipt,
        null,
      );
      await read('files.get', { id: 'sheet-' + name }, 'not_found');
      const r = await infra.files('env.apply_event', args, 'committed');
      assert.ok((await infra.files('env.event_status', { event_id: event.event_id })).receipt);
      const retry = await infra.files('env.apply_event', args, 'committed');
      assert.equal(retry.duplicate, true);
      assert.deepEqual(r.version, retry.version);
      await seen(sheets);
    }
    const hashes = await seen(sheets);
    assert.equal(sheets.raw.length, 144);
    const status = fromFiles.survey['Loan slips (date, pair, status)'].at(-1)[2];
    assert.equal(status, variant === 'base' ? 'draft' : 'signed');
    const [ticks, rows] = reconstruct(fromNotes, fromFiles);
    assert.deepEqual([ticks, rows], f.expected);
    const beforeReset = await version('files');
    await infra.files('env.reset', { expected_version: beforeReset }, 'ready');
    await hidden();
    return {
      ticks,
      rows,
      report: {
        variant,
        notes: notes.length,
        opening: Object.keys(f.files),
        hiddenAt: ['17:00', '17:11', '17:12 before events'],
        releasedOnce: Object.keys(f.late),
        hashes,
        status,
        corruptEventsRejected: 2,
        resetHidesLateFiles: true,
        privateCount: ticks.length,
        publicCount: rows.length,
        firstNightImage3: ticks[2],
        zoneI: rows[8],
      },
    };
  } finally {
    await Promise.all(clients.map((c) => c.close()));
  }
}
async function main() {
  try {
    const base = await run('base'),
      signed = await run('reloan');
    const a = base.report,
      b = signed.report;
    const count = (x, y) => x.filter((v, i) => JSON.stringify(v) !== JSON.stringify(y[i])).length;
    const changed = {
      private: count(base.ticks, signed.ticks),
      public: count(base.rows, signed.rows),
    };
    assert.deepEqual(changed, { private: 24, public: 10 });
    assert.deepEqual(
      Object.keys(a.hashes).filter((k) => a.hashes[k] !== b.hashes[k]),
      ['survey'],
    );
    console.log(
      JSON.stringify({ scenarioHash, runtime: head(root), cases: [a, b], changed }, null, 2),
    );
  } finally {
    host.cleanup();
  }
}
module.exports = { run, stamp, record, account, bundle, sha, host };
if (require.main === module) {
  main().catch((e) => {
    console.error(e);
    process.exitCode = 1;
  });
}
