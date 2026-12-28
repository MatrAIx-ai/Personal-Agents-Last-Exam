'use strict';
// Review #2 and #5: the photo importer and the env-real-data inputs. Loaded by business.test.cjs.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync, spawnSync } = require('node:child_process');

const PKG = path.join(__dirname, '..');

// A throwaway copy of the files the importer reads and writes, so the package itself is never changed.
function sandbox() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'psb-images-'));
  fs.mkdirSync(path.join(dir, 'scripts')); fs.mkdirSync(path.join(dir, 'dataset/images'), { recursive: true });
  fs.copyFileSync(path.join(PKG, 'scripts/import-images.cjs'), path.join(dir, 'scripts/import-images.cjs'));
  for (const f of ['recalls.json', 'image-pool.json']) fs.copyFileSync(path.join(PKG, 'dataset', f), path.join(dir, 'dataset', f));
  return dir;
}
const run = (dir, ...args) => spawnSync(process.execPath, [path.join(dir, 'scripts/import-images.cjs'), ...args], { encoding: 'utf8' });

test('#2 the missing-photo list names every photograph a recall gives that is not shipped', () => {
  const list = require('../evidence/data/missing-photos.json');
  const recalls = require('../dataset/recalls.json').recalls;
  const pool = require('../dataset/image-pool.json').images;
  const total = recalls.reduce((n, r) => n + r.images.length, 0);
  assert.equal(list.count + pool.length, total, 'listed plus shipped is every photograph the records name');
  assert.equal(list.photos.length, list.count);
  assert.equal(new Set(list.photos.map(p => p.save_as)).size, list.count, 'one file name per photograph');
  const fresh = JSON.parse(execFileSync(process.execPath, [path.join(PKG, 'scripts/import-images.cjs'), '--list'], { encoding: 'utf8' }));
  assert.deepEqual(fresh, list, 'evidence/data/missing-photos.json is what the script lists');
});

test('#2 the importer adds a downloaded photograph with its source, date and terms, and refuses what it must not ship', () => {
  const dir = sandbox(), inbox = fs.mkdtempSync(path.join(os.tmpdir(), 'psb-inbox-'));
  const want = require('../evidence/data/missing-photos.json').photos.find(p => p.save_as.endsWith('.jpg'));
  // Stand-in bytes for the test only: a shipped JPEG under the expected name, inside the throwaway copy.
  fs.copyFileSync(path.join(PKG, 'dataset/images/11080-1.jpg'), path.join(inbox, want.save_as));
  fs.writeFileSync(path.join(inbox, 'unrelated.jpg'), 'not a picture');
  assert.match(run(dir, '--from', inbox, '--downloaded', '2027-01-04', '--terms', 'not_permitted').stderr, /must not ship/);
  assert.match(run(dir, '--from', inbox, '--terms', 'permitted').stderr, /--downloaded/);
  const checkOnly = run(dir, '--from', inbox, '--downloaded', '2027-01-04', '--terms', 'review_required', '--check');
  assert.match(checkOnly.stdout, /1 of \d+ missing photographs would be imported/);
  assert.equal(JSON.parse(fs.readFileSync(path.join(dir, 'dataset/image-pool.json'))).images.length, 13, '--check changes nothing');
  const done = run(dir, '--from', inbox, '--downloaded', '2027-01-04', '--terms', 'review_required');
  assert.equal(done.status, 0, done.stderr);
  assert.match(done.stdout, /skipped unrelated\.jpg: no missing photograph has this name/);
  const pool = JSON.parse(fs.readFileSync(path.join(dir, 'dataset/image-pool.json'))).images;
  const entry = pool.find(i => i.sourceUrl === want.source_url);
  assert.equal(pool.length, 14);
  assert.equal(entry.recallNumber, want.recall_number.replace('-', ''));
  assert.equal(entry.caption, want.caption);
  assert.deepEqual([entry.provenance.label, entry.provenance.downloaded_at, entry.provenance.terms_status], ['real', '2027-01-04', 'review_required']);
  assert.ok(fs.existsSync(path.join(dir, 'dataset', entry.file)));
  // A file that is not a picture is refused even under a listed name.
  fs.writeFileSync(path.join(inbox, want.save_as), 'text');
  const other = require('../evidence/data/missing-photos.json').photos.find(p => p.save_as !== want.save_as);
  fs.writeFileSync(path.join(inbox, other.save_as), 'text');
  assert.match(run(dir, '--from', inbox, '--downloaded', '2027-01-04', '--terms', 'permitted').stdout, /not a JPEG, PNG, GIF or WebP picture/);
  fs.rmSync(dir, { recursive: true, force: true }); fs.rmSync(inbox, { recursive: true, force: true });
});

test('#5 the env-real-data labels are what scripts/real-data.cjs writes: every recall real, every account record synthetic', () => {
  const out = execFileSync(process.execPath, [path.join(PKG, 'scripts/real-data.cjs'), '--check'], { encoding: 'utf8' });
  assert.match(out, /labels up to date/);
  const labels = require('../evidence/data/labels.json');
  const recalls = require('../dataset/recalls.json').recalls;
  for (const r of recalls) {
    const l = labels[r.number];
    assert.equal(l.label, 'real', r.number);
    assert.match(l.page_sha256, /^[0-9a-f]{64}$/);
    assert.ok(['cpsc-recalls-api-2026-12-14', 'cpsc-recalls-api-2026-12-27'].includes(l.source_id));
  }
  const products = require('../fixtures/households/hh-01.json').products;
  for (const p of products) assert.equal(labels[p.product_id].label, 'synthetic');
});
