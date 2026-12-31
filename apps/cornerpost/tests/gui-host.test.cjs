'use strict';
// Static CSP, security, and hygiene checks for Cornerpost's GUI files.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const APP = path.resolve(__dirname, '..');
const GUI = path.join(APP, 'gui');

test('gui/app.js passes Node ES module syntax check', () => {
  const src = fs.readFileSync(path.join(GUI, 'app.js'), 'utf8');
  execFileSync(process.execPath, ['--input-type=module', '--check'], { input: src, stdio: ['pipe', 'pipe', 'pipe'] });
});

test('GUI files contain zero innerHTML, zero browser storage, zero inline scripts/styles, zero external URLs', () => {
  const html = fs.readFileSync(path.join(GUI, 'index.html'), 'utf8');
  const js = fs.readFileSync(path.join(GUI, 'app.js'), 'utf8');
  const css = fs.readFileSync(path.join(GUI, 'style.css'), 'utf8');

  assert.ok(!/<style[\s>]/i.test(html), 'No inline <style> in index.html');
  assert.ok(!/\son[a-z]+\s*=/i.test(html), 'No inline event handlers in index.html');
  assert.ok(!/style\s*=/i.test(html), 'No inline style attributes in index.html');

  assert.ok(!/\.innerHTML\b|\.outerHTML\b|insertAdjacentHTML/.test(js), 'No innerHTML in app.js');
  assert.ok(!/\blocalStorage\b|\bsessionStorage\b/.test(js), 'No browser storage in app.js');
  assert.ok(!/https?:\/\//.test(js), 'No external http(s):// URLs in app.js');
  assert.ok(!/https?:\/\//.test(css), 'No external http(s):// URLs in style.css');
  assert.ok(!/setAttribute\(\s*['"]style['"]/.test(js), 'No inline style attributes set by app.js');
});

test('All 33 GUI photographs exist on disk and match gui/public/photos/credits.json hashes', () => {
  const crypto = require('node:crypto');
  const credits = JSON.parse(fs.readFileSync(path.join(GUI, 'public/photos/credits.json'), 'utf8'));
  assert.equal(credits.photos.length, 33);
  for (const p of credits.photos) {
    const abs = path.join(APP, p.gui_path);
    assert.ok(fs.existsSync(abs), 'Missing GUI photo: ' + p.gui_path);
    const buf = fs.readFileSync(abs);
    assert.ok(buf.length <= 200 * 1024, `GUI photo ${p.gui_path} exceeds 200 KiB (${buf.length})`);
    assert.equal(crypto.createHash('sha256').update(buf).digest('hex'), p.gui_sha256);
    assert.ok(p.source_url && p.author && p.license && p.collected_at, 'Missing provenance fields on ' + p.photo_key);
  }
});

test('All relative links in evidence/README.md and evidence/demos/README.md resolve to existing files', () => {
  for (const relDoc of ['evidence/README.md', 'evidence/demos/README.md']) {
    const absDoc = path.join(APP, relDoc);
    const md = fs.readFileSync(absDoc, 'utf8');
    const dir = path.dirname(absDoc);
    const links = [...md.matchAll(/\]\(([^)]+)\)/g)]
      .map((m) => m[1].split('#')[0])
      .filter((u) => u && !/^https?:\/\//i.test(u));
    assert.ok(links.length > 0, 'Expected relative links in ' + relDoc);
    for (const target of links) {
      assert.ok(fs.existsSync(path.resolve(dir, target)), `Broken relative link in ${relDoc}: ${target}`);
    }
  }
});
