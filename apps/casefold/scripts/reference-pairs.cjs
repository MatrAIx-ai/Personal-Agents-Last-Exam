'use strict';
// Builds evidence/reference/pairs/: one side-by-side image per plan workflow that has a captured reference, with
// the real reference screenshot on the left (evidence/reference/*.jpg, unchanged except for blurred names) and the
// matching Casefold screenshot from the captured sequences on the right (evidence/sequences/, real browser
// screenshots). Each image is captioned with the reference source as recorded (TaxDome by Help Center article title
// and breadcrumb, since the saved PDFs print no URL; SmartVault by URL), the capture date, the Casefold commit the
// screenshot was taken from and the viewport. Nothing is drawn or generated: the page only places the two
// screenshots and the captions, and blurs the sample-data names listed in REDACT.
// Also writes pairs/pairs.json, the record of each image (sources, their SHA-256, redactions, commit, viewport).
// No times are written and the same inputs give the same bytes. Run after tests/evidence.capture.cjs:
//   node scripts/reference-pairs.cjs
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto'), {execFileSync} = require('node:child_process');
const {pkg, root} = require('../examples/lib/run.cjs');
const EV = path.join(pkg, 'evidence'), OUT = path.join(EV, 'reference/pairs');
const sha = f => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');
const git = args => { try { return execFileSync('git', args, {cwd: root, encoding: 'utf8'}).trim(); } catch { return null; } };

// Names of people in the vendors' sample data, blurred (x, y, width, height in the reference image's pixels).
// Company and team names and the vendors' own UI text are kept.
const REDACT = {
  'reference/taxdome-client-requests.jpg': [{box: [102, 34, 72, 24], what: 'sample client name in the account header'}],
  'reference/taxdome-client-chat.jpg': [
    {box: [33, 184, 30, 30], what: 'initials avatar of a sample contact'}, {box: [68, 208, 98, 22], what: 'sample contact name'},
    {box: [33, 283, 30, 30], what: 'initials avatar of a sample contact'}, {box: [68, 305, 92, 22], what: 'sample contact name'},
    {box: [68, 425, 104, 22], what: 'sample contact name'}, {box: [554, 523, 108, 24], what: 'sample contact name'}],
  'reference/smartvault-client-upload.jpg': [{box: [37, 177, 52, 16], what: 'first name in the sample file name'}]
};

// The pairs, in the plan's order: [workflow in references.json, reference role, Casefold sequence, step name, what it compares].
const PAIRS = [
  {file: 'w1-request-list-taxdome.jpg', workflow: 'W1 Requested documents list', role: 'primary', seq: '1-requests', step: 'case',
    compares: 'W1 request list: the firm\'s list of a client\'s requests (TaxDome) and the client\'s list of requested documents in one case (Casefold), items that need a file first'},
  {file: 'w1-request-list-smartvault.jpg', workflow: 'W1 Requested documents list', role: 'secondary', seq: '1-requests', step: 'case',
    compares: 'W1 request list: the client home with pending requests (SmartVault) and the client\'s case with an Upload button on each requested item (Casefold)'},
  {file: 'w2-upload-taxdome.jpg', workflow: 'W2 Upload page', role: 'primary', seq: '2-submissions', step: 'choose',
    compares: 'W2 upload: the upload dialog (TaxDome) and the upload form opened from a requested item (Casefold)'},
  {file: 'w2-upload-smartvault.jpg', workflow: 'W2 Upload page', role: 'secondary', seq: '2-submissions', step: 'after-reload',
    compares: 'W2 upload result: a requested item marked uploaded (SmartVault) and the items marked received with their receipt link after a page reload (Casefold)'},
  {file: 'w2-receipt-taxdome.jpg', workflow: 'W2 Upload page', role: 'primary', seq: '2-submissions', step: 'receipt',
    compares: 'W2 confirmation: the upload in progress (TaxDome) and the receipt Casefold shows after Send'},
  {file: 'w3-notes-taxdome.jpg', workflow: 'W3 Secure messages', role: 'primary', seq: '3-reviews', step: 'notes',
    compares: 'W3 messages: the firm\'s chat thread (TaxDome) and the notes between the client and the firm on the case (Casefold)'}
];

const esc = s => String(s).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
const dataUri = f => 'data:image/jpeg;base64,' + fs.readFileSync(f).toString('base64');
const dims = f => { const b = fs.readFileSync(f); for (let i = 2; i < b.length;) { const m = b[i + 1], len = b.readUInt16BE(i + 2); if (m >= 0xc0 && m <= 0xc3) return {height: b.readUInt16BE(i + 5), width: b.readUInt16BE(i + 7)}; i += 2 + len; } throw Error('no JPEG size: ' + f); };

function page(p) {
  const ref = p.ref, refSize = dims(path.join(EV, ref.screenshot)), LEFT = 1000, RIGHT = 1100;
  // The reference is shown at its own size up to the column width; a small one is enlarged at most 2x.
  const scale = Math.min(LEFT / refSize.width, 2), w = Math.round(refSize.width * scale), h = Math.round(refSize.height * scale);
  const blur = (REDACT[ref.screenshot] || []).map(r => { const [x, y, bw, bh] = r.box; return `<div class="redact" style="left:${(x * scale).toFixed(1)}px;top:${(y * scale).toFixed(1)}px;width:${(bw * scale).toFixed(1)}px;height:${(bh * scale).toFixed(1)}px"></div>`; }).join('');
  const refLines = ref.role === 'primary'
    ? [`<b>Reference: ${esc(ref.product)} (primary, product documentation)</b>`, `Help Center article "${esc(ref.article_title)}", help.taxdome.com`, `Breadcrumb: ${esc(ref.breadcrumb)}`, `Captured ${esc(ref.captured_on)} from the public article; page ${ref.page}, crop ${esc(ref.crop)}`]
    : [`<b>Reference: ${esc(ref.product)} (secondary, public marketing page)</b>`, esc(ref.url), `Captured ${esc(ref.captured_on)}`];
  if (blur) refLines.push('Names in the vendor\'s sample data are blurred.');
  const ours = [`<b>Casefold GUI (this App)</b>`, `Commit ${esc(p.commit)}; sequence ${esc(p.seq)}, step ${p.stepNo} (${esc(p.step)})`, `Viewport ${esc(p.viewport)}, Chromium ${esc(p.browser)}; synthetic data`];
  return `<!doctype html><html><head><meta charset="utf-8"><style>
*{box-sizing:border-box}body{margin:0;background:#fff;font:15px/1.45 "DejaVu Sans",Arial,sans-serif;color:#1f2a3c}
#pair{width:${LEFT + RIGHT + 72}px;padding:20px 24px 22px;background:#fff}
h1{font-size:19px;margin:0 0 14px}
.cols{display:grid;grid-template-columns:${LEFT}px ${RIGHT}px;gap:24px;align-items:start}
.shot{position:relative;border:1px solid #c9d1dc;line-height:0}.shot img{display:block}
.redact{position:absolute;backdrop-filter:blur(7px);background:#ffffff40;border-radius:3px}
.cap{margin-top:10px;font-size:14px;color:#3a4558}.cap div{margin:1px 0}
</style></head><body><div id="pair"><h1>${esc(p.compares)}</h1><div class="cols">
<div><div class="shot" style="width:${w + 2}px"><img src="${dataUri(path.join(EV, ref.screenshot))}" width="${w}" height="${h}">${blur}</div><div class="cap">${refLines.map(l => `<div>${l}</div>`).join('')}</div></div>
<div><div class="shot"><img src="${dataUri(path.join(EV, p.ours))}" width="${RIGHT - 2}"></div><div class="cap">${ours.map(l => `<div>${l}</div>`).join('')}</div></div>
</div></div></body></html>`;
}

async function main() {
  const refs = JSON.parse(fs.readFileSync(path.join(EV, 'reference/references.json'), 'utf8'));
  const seq = JSON.parse(fs.readFileSync(path.join(EV, 'sequences/sequences.json'), 'utf8'));
  const head = git(['rev-parse', '--short', 'HEAD']);
  const clean = git(['status', '--porcelain', '--', 'apps/casefold', 'runtime/registrations/casefold.json', ':!apps/casefold/evidence']) === '';
  const commit = clean ? head : `${head} plus uncommitted changes`;
  const viewport = `${seq.viewport} at device scale factor ${seq.device_scale_factor}`;
  let chromium; try { ({chromium} = require(require.resolve('playwright', {paths: [root]}))); } catch { ({chromium} = require('playwright')); }
  fs.rmSync(OUT, {recursive: true, force: true}); fs.mkdirSync(OUT, {recursive: true});
  const browser = await chromium.launch({headless: true});
  const out = [];
  try {
    const context = await browser.newContext({viewport: {width: 2200, height: 1200}, deviceScaleFactor: 1});
    const tab = await context.newPage();
    for (const def of PAIRS) {
      const c = refs.comparisons.find(x => x.workflow === def.workflow);
      const ref = c && c.references.find(r => r.role === def.role);
      if (!ref) throw Error(`no ${def.role} reference for ${def.workflow}`);
      const s = seq.sequences.find(x => x.id === def.seq), st = s && s.steps.find(x => x.name === def.step);
      if (!st) throw Error(`no step ${def.seq}/${def.step}`);
      const p = {...def, ref, ours: st.screenshot, stepNo: st.step, commit, viewport, browser: seq.browser};
      await tab.setContent(page(p), {waitUntil: 'load'});
      await tab.locator('#pair').screenshot({path: path.join(OUT, def.file), type: 'jpeg', quality: 82, animations: 'disabled'});
      out.push({file: 'reference/pairs/' + def.file, workflow: def.workflow, compares: def.compares,
        reference: {role: ref.role, product: ref.product, ...(ref.article_title ? {article_title: ref.article_title, breadcrumb: ref.breadcrumb, source: ref.source} : {url: ref.url}),
          captured_on: ref.captured_on, screenshot: ref.screenshot, sha256: ref.sha256, redacted: (REDACT[ref.screenshot] || []).map(r => ({box: r.box, what: r.what}))},
        casefold: {screenshot: st.screenshot, sha256: sha(path.join(EV, st.screenshot)), sequence: def.seq, step: st.step, step_name: st.name, action: st.action, commit, viewport, browser: `Chromium ${seq.browser}`},
        sha256: sha(path.join(OUT, def.file))});
    }
  } finally { await browser.close(); }
  const record = {schema: 'casefold.reference-pairs.v1', method: 'scripts/reference-pairs.cjs: each image places the recorded reference screenshot (left) and the captured Casefold screenshot (right) on one page in headless Chromium and takes a JPEG of it; the only change to a reference is the blur over the listed sample-data names. No mock-up or generated image.',
    not_paired: refs.described.map(d => ({workflow: d.workflow, reason: 'No public page shows this view from the client\'s side; the reference is described from the public text', source_url: d.source_url, quote: d.quote, casefold: d.implemented})),
    pairs: out};
  const text = JSON.stringify(record, null, 2) + '\n';
  if (/\u2014/.test(text)) throw Error('pairs.json contains an em dash');
  fs.writeFileSync(path.join(OUT, 'pairs.json'), text);
  return record;
}
if (require.main === module) main().then(r => console.log(`Wrote evidence/reference/pairs/: ${r.pairs.length} side-by-side images and pairs.json.`)).catch(e => { console.error(e); process.exit(1); });
module.exports = {main};
