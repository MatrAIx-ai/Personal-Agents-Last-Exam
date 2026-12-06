'use strict';
// Builds the side-by-side comparison images in evidence/reference/pairs/: the real Zendesk screenshot on the left
// (evidence/reference/zendesk-*.jpg, from scripts/reference-capture.cjs) and Counterline's page on the right
// (evidence/sequences/8-reference-views/, from tests/evidence.capture.cjs), each captioned with the reference link,
// the capture date and viewport, and the commit and viewport of our capture. It only composes screenshots that
// exist; nothing is drawn or generated. No network. Part of `npm run evidence`, after the capture:
//   node apps/counterline/scripts/reference-pairs.cjs
// Writes pairs/<nn>-<name>.jpg and pairs/pairs.json. The output depends only on its inputs, so a second run on the
// same commit writes the same bytes.
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const pkg = path.resolve(__dirname, '..'), EVIDENCE = path.join(pkg, 'evidence'), OUT = path.join(EVIDENCE, 'reference/pairs');
const sha = b => crypto.createHash('sha256').update(b).digest('hex');
const read = f => JSON.parse(fs.readFileSync(path.join(EVIDENCE, f), 'utf8'));
const esc = s => String(s).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));

// Each pair: the reference captures (by capture.json id) and the GUI step (sequence 8, by step name).
const PAIRS = [
  {file: '01-help-article-1280.jpg', title: 'Help center: an article', workflow: 'Help-center search and article', refs: ['zendesk-hc-article-1280'], gui: 'help-article'},
  {file: '02-help-article-390.jpg', title: 'Help center: an article at phone width', workflow: 'Help-center search and article', refs: ['zendesk-hc-article-390'], gui: 'help-article-phone'},
  {file: '03-help-search.jpg', title: 'Help center: search results', workflow: 'Help-center search and article', refs: ['zendesk-hc-search-results'], gui: 'help-search'},
  {file: '04-case-intake.jpg', title: 'Opening a case', workflow: 'Opening a case and chatting', refs: ['zendesk-request-form'], gui: 'case-intake'},
  {file: '05-conversation-390.jpg', title: 'Customer-service conversation with suggested replies', workflow: 'Opening a case and chatting', refs: ['zendesk-messaging-quick-replies'], gui: 'conversation-phone'},
  {file: '06-offered-terms.jpg', title: 'Offer with actions (offered terms, Accept and Decline)', workflow: 'Offers with accept or decline', refs: ['zendesk-messaging-buttons'], gui: 'offered-terms'},
  {file: '07-case-status.jpg', title: 'Case list and case status (with confirmed commitments)', workflow: 'Status inquiry; confirmed commitments', refs: ['zendesk-request-list', 'zendesk-request-view'], gui: 'case-status'}
];

async function main() {
  let chromium;
  try { ({chromium} = require(require.resolve('playwright', {paths: [path.resolve(pkg, '../..')]}))); } catch { ({chromium} = require('playwright')); }
  const capture = read('reference/capture.json'), seq = read('sequences/sequences.json');
  const views = seq.sequences.find(s => s.id === '8-reference-views');
  if (!views) throw Error('sequences.json has no 8-reference-views: run tests/evidence.capture.cjs first');
  const commit = seq.commit ? seq.commit + (seq.code_matches_commit ? '' : ' plus uncommitted changes (regenerate after committing)') : 'unknown';
  fs.rmSync(OUT, {recursive: true, force: true}); fs.mkdirSync(OUT, {recursive: true});
  const browser = await chromium.launch({headless: true, args: ['--disable-partial-raster']});
  const written = [];
  try {
    for (const pair of PAIRS) {
      const refs = pair.refs.map(id => { const c = capture.captures.find(x => x.id === id); if (!c) throw Error('capture.json has no ' + id); return c; });
      const gui = views.steps.find(s => s.name === pair.gui);
      if (!gui) throw Error('sequence 8 has no step ' + pair.gui);
      const img = rel => 'data:image/jpeg;base64,' + fs.readFileSync(path.join(EVIDENCE, rel)).toString('base64');
      const [gw, gh] = gui.viewport.split('x').map(Number);
      const leftW = Math.max(360, ...refs.map(r => r.width)), width = 32 + leftW + 40 + gw + 32;
      const refBlock = r => `<figure><img src="${img(r.file)}" width="${r.width}" height="${r.height}"><figcaption>
        <b>${r.kind === 'page' ? 'Live page' : 'Documentation figure'}</b>: <a>${esc(r.url)}</a><br>
        Captured ${esc(capture.captured_on)} · viewport ${esc(r.viewport)}${r.kind === 'figure' ? ' (figure as the article renders it, ' + r.width + 'x' + r.height + ')' : ''} · file evidence/${esc(r.file)}</figcaption></figure>`;
      const html = `<!doctype html><html><head><meta charset="utf-8"><style>
        *{box-sizing:border-box}body{margin:0;padding:24px 32px;background:#fff;color:#1f2a3a;font:14px/1.45 "DejaVu Sans",Arial,sans-serif;width:${width}px}
        h1{font-size:20px;margin:0 0 4px}.sub{color:#5b677a;margin:0 0 18px}
        .cols{display:flex;gap:40px;align-items:flex-start}.col{flex:none}.left{width:${leftW}px}.right{width:${gw}px}
        h2{font-size:15px;margin:0 0 8px;padding:6px 10px;border-radius:6px}.left h2{background:#f3f4f6}.right h2{background:#e8f0fd}
        figure{margin:0 0 16px}img{display:block;border:1px solid #c9ced6}figcaption{font-size:12px;color:#3d4757;margin-top:6px;overflow-wrap:anywhere}
        footer{margin-top:10px;padding-top:8px;border-top:1px solid #dde1e7;font-size:11px;color:#5b677a}</style></head><body>
        <h1>${esc(pair.title)}</h1><p class="sub">Workflow: ${esc(pair.workflow)}. Real screenshots, not mock-ups. Personal data in the reference is blurred.</p>
        <div class="cols"><div class="col left"><h2>Reference: Zendesk</h2>${refs.map(refBlock).join('')}</div>
        <div class="col right"><h2>Counterline GUI (delivered)</h2><figure><img src="${img(gui.screenshot)}" width="${gw}" height="${gh}"><figcaption>
          <b>Commit ${esc(commit)}</b> · viewport ${esc(gui.viewport)} at scale 1 · Chromium ${esc(seq.browser)} · synthetic data<br>
          Step: ${esc(gui.action)} · file evidence/${esc(gui.screenshot)}</figcaption></figure></div></div>
        <footer>Left: Zendesk's property, kept as review evidence only (evidence/reference/NOTICE); not covered by the MIT License. Right: Counterline, MIT.</footer></body></html>`;
      const context = await browser.newContext({viewport: {width, height: 400}, deviceScaleFactor: 1});
      const page = await context.newPage();
      await page.setContent(html, {waitUntil: 'load'});
      const buf = await page.screenshot({type: 'jpeg', quality: 85, fullPage: true, animations: 'disabled'});
      await context.close();
      fs.writeFileSync(path.join(OUT, pair.file), buf);
      written.push({file: 'reference/pairs/' + pair.file, title: pair.title, workflow: pair.workflow,
        reference: refs.map(r => ({id: r.id, kind: r.kind, url: r.url, image_url: r.image_url || null, viewport: r.viewport, captured_on: capture.captured_on, file: r.file, sha256: r.sha256})),
        gui: {screenshot: gui.screenshot, viewport: gui.viewport, commit: seq.commit, code_matches_commit: seq.code_matches_commit, action: gui.action},
        bytes: buf.length, sha256: sha(buf)});
    }
  } finally { await browser.close(); }
  const manifest = {schema: 'counterline.reference-pairs.v1', note: 'Left: Zendesk screenshots (reference/capture.json). Right: Counterline screenshots (sequences/8-reference-views). Built by scripts/reference-pairs.cjs.', pairs: written};
  fs.writeFileSync(path.join(OUT, 'pairs.json'), JSON.stringify(manifest, null, 2) + '\n');
  return manifest;
}
if (require.main === module) main().then(m => { for (const p of m.pairs) console.log(`${p.file}: ${p.bytes} bytes ${p.sha256.slice(0, 12)}`); })
  .catch(e => { console.error(e); process.exit(1); });
module.exports = {main};
