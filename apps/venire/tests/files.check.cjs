'use strict';
// The Files demonstration: a juror's document goes from Files 1.0.0 to an excuse request, over
// real MCP processes. Venire stores a reference and never opens the file, so the juror's Agent
// carries the file ID, version and SHA-256 from Files to Venire. The run compares all three with
// Files afterwards, also when Files has a newer version.
//
//   npm run check:files          (from apps/venire, inside a public PALE checkout)
//   node tests/files.check.cjs [--output report.json]
//
// Files' sample seed belongs to a different person, so the run loads Files empty for the juror in
// Venire's binding, the way a Task assembles one person's Apps.
const { createHash } = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const APP_DIR = path.resolve(__dirname, '..');
const ROOT = path.resolve(APP_DIR, '../..');
const FILES_DIR = path.join(ROOT, 'apps/files');
const { prepare } = require(path.join(ROOT, 'runtime/prepare.cjs'));
const { Client } = require(path.join(ROOT, 'runtime/client.cjs'));

const i = process.argv.indexOf('--output');
const OUTPUT = i > 0 ? path.resolve(process.argv[i + 1]) : null;
const read = file => JSON.parse(fs.readFileSync(file, 'utf8'));
const binding = read(path.join(APP_DIR, 'fixtures/binding.json'));
const juror = binding.people.find(p => p.person_id === binding.accounts.find(a => a.app_id === 'venire').owner_person_id);
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
const SMN = 'smn-000002';
const ANSWERS = {
  email: 'amara.lindqvist@example.com', date_of_birth: '1988-07-14', mobile_phone: '609-555-0143', text_opt_out: false,
  part1: { county_resident: true, us_citizen: true, age_18_or_older: true, reads_english: true, able_to_serve: true, no_disqualifying_conviction: true },
  part2: { occupation: 'Pharmacy technician', employer_type: 'private', served_before: true, last_service_date: '2025-03-10', accommodation_needed: false, accommodation_note: '' },
};
const checks = [];
function check(name, ok, detail) {
  checks.push({ name, status: ok ? 'passed' : 'failed', ...(detail === undefined ? {} : { detail }) });
  console.log((ok ? 'PASS  ' : 'FAIL  ') + name + (detail === undefined ? '' : '  ->  ' + JSON.stringify(detail)));
}

(async () => {
  const prepared = prepare(APP_DIR, [FILES_DIR]);
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'venire-files-'));
  const clients = [];
  const open = async (app, role) => {
    const c = new Client(app, role, 'venire-files', path.join(stateDir, app), 'venire-files-' + app + '-' + role, { registry: prepared.registry });
    clients.push(c); await c.initialize(); return c;
  };
  try {
    const filesInfra = await open('files', 'infra'), venireInfra = await open('venire', 'infra');
    const dataset = read(path.join(FILES_DIR, 'contribution/dataset.json'));
    dataset.expected_counts = { records: 0, assets: 0 };
    const loaded = await filesInfra.call('env.load_seed', {
      expected_version: (await filesInfra.call('env.snapshot')).version, request_id: 'venire-files',
      data: { account_id: 'files-amara', owner_person_id: juror.person_id, files: [] },
      binding: { people: [juror], accounts: [{ app_id: 'files', account_id: 'files-amara', owner_person_id: juror.person_id }], objects: {} },
      policies: read(path.join(FILES_DIR, 'fixtures/policies.json')),
      bundle: { dataset, catalog: { schema_version: 'pale.asset-catalog.v1', catalog_id: 'venire-files-empty', app_id: 'files', dataset_ref: 'dataset.json', assets: [], extensions: [] }, blobs: {} },
    });
    if (loaded.status !== 'ready') throw new Error('Files did not load: ' + JSON.stringify(loaded).slice(0, 600));
    for (const infra of [filesInfra, venireInfra]) await infra.call('env.reset', { expected_version: (await infra.call('env.snapshot')).version, profile: 'sandbox' });
    const files = await open('files', 'agent'), venire = await open('venire', 'agent');
    let n = 0;
    const write = async (agent, infra, name, input) => {
      const r = await agent.call(name, { ...input, expected_version: (await infra.call('env.snapshot')).version, request_id: 'files-' + (++n) });
      if (r.status !== 'committed') throw new Error(name + ': ' + JSON.stringify(r).slice(0, 600));
      return r;
    };
    const put = (text, id) => {
      const bytes = Buffer.from(text);
      return write(files, filesInfra, 'files.put', { ...(id ? { id } : {}), file: { filename: 'physician-certification.txt', mime_type: 'text/plain', base64: bytes.toString('base64'), sha256: sha256(bytes) } });
    };
    const versions = async () => [(await filesInfra.call('env.snapshot')).version, (await venireInfra.call('env.snapshot')).version];

    // 1. The document is in Files, and the Agent reads it there.
    const { id } = await put('Synthetic physician certification for Amara Lindqvist, dated 2 November 2026.\n');
    const got = await files.call('files.read', { id });
    const bytes = Buffer.from(got.file.base64, 'base64');
    check('Files returns version 1 and its SHA-256 is the digest of the bytes read', got.status === 'ok' && got.number === 1 && got.file.sha256 === sha256(bytes), { file_id: id, version: got.number, sha256: got.file.sha256 });

    // 2. The Agent attaches it to an excuse request.
    await write(venire, venireInfra, 'venire.questionnaire.save', { id: SMN, patch: ANSWERS });
    await write(venire, venireInfra, 'venire.questionnaire.submit', { id: SMN, certify: true });
    const filesBefore = JSON.stringify((await versions())[0]);
    await write(venire, venireInfra, 'venire.excuse.submit', { id: SMN, reason: 'medical', documents: [{ name: got.file.filename, file_id: id, version: got.number, sha256: got.file.sha256 }] });
    const stored = async () => (await venire.call('venire.service_requests.get', { id: 'sr-000001' })).request.documents;
    const doc = (await stored())[0];
    check('the request stores the same file ID, version and SHA-256 that Files returned', doc.file_id === id && doc.version === got.number && doc.sha256 === got.file.sha256, doc);
    check('submitting the request changes nothing in Files', JSON.stringify((await versions())[0]) === filesBefore);

    // 3. The reference leads back to the same bytes, also after the file has a newer version.
    await put('Synthetic physician certification, second draft.\n', id);
    const latest = await files.call('files.read', { id });
    const again = await files.call('files.read', { id: doc.file_id, number: doc.version });
    check('Files now has version 2 with another digest', latest.number === 2 && latest.file.sha256 !== doc.sha256, { version: latest.number, sha256: latest.file.sha256 });
    check('the stored ID and version still read the bytes the juror attached', Buffer.from(again.file.base64, 'base64').equals(bytes) && again.file.sha256 === doc.sha256);
    check('the new version changes nothing in the stored request', JSON.stringify((await stored())[0]) === JSON.stringify(doc));

    // 4. A digest that is not one is refused before anything is stored.
    const before = JSON.stringify((await versions())[1]);
    const bad = await venire.call('venire.service_requests.add_documents', { id: 'sr-000001', documents: [{ name: 'x.txt', file_id: id, version: 1, sha256: 'not-a-digest' }], expected_version: (await versions())[1], request_id: 'files-bad' }).catch(error => ({ status: 'refused', message: error.message }));
    check('a malformed SHA-256 is refused and nothing is stored', bad.status !== 'committed' && JSON.stringify((await versions())[1]) === before, bad.status);
  } catch (error) { check('the run completed', false, error.stack); }
  finally {
    for (const c of clients) await c.close();
    prepared.cleanup(); fs.rmSync(stateDir, { recursive: true, force: true });
  }
  const passed = checks.filter(c => c.status === 'passed').length;
  if (OUTPUT) {
    const version = dir => read(path.join(dir, 'app.json')).version;
    fs.writeFileSync(OUTPUT, JSON.stringify({ app: 'venire', version: version(APP_DIR), files_version: version(FILES_DIR), checks: checks.length, passed, failed: checks.length - passed, results: checks }, null, 2) + '\n');
  }
  console.log(passed + ' of ' + checks.length + ' Files checks passed');
  process.exitCode = passed === checks.length ? 0 : 1;
})();
