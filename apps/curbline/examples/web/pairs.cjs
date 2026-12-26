'use strict';
// Side-by-side pairs for the GUI evidence: the first screenful of a Curbline phone capture on the left and
// the original Uber and Lyft screens it follows on the right (evidence/gui/reference/, see sources.json).
//
//   node examples/web/pairs.cjs [gui_evidence_dir]      (after capture.cjs; writes <dir>/pairs/*.jpg)
const fs = require('node:fs'), path = require('node:path');
const pkg = path.resolve(__dirname, '../..'), repo = path.resolve(pkg, '../..');
const {chromium} = require(require.resolve('playwright', {paths: [repo, process.cwd()]}));
const dir = path.resolve(process.argv[2] || path.join(pkg, 'evidence/gui'));

const PAIRS = [
  ['1-booking-entry', 'Booking entry', ['home'], ['uber-02-home-english', 'lyft-01-home']],
  ['2-pickup-time', 'Pickup time', ['when'], ['uber-04-choose-time', 'lyft-02-choose-pickup-time']],
  ['3-choose-a-ride', 'Choose a ride', ['vehicle-classes'], ['uber-07-choose-a-ride', 'lyft-03-choose-ride-type']],
  ['4-rules-and-confirm', 'Terms and confirm', ['confirm'], ['uber-03-reserve-terms', 'lyft-02-choose-pickup-time']],
  ['5-booked', 'Booked', ['booked'], ['uber-08-reservation-confirmed', 'lyft-04-ride-scheduled']],
  ['6-flight', 'Flight pickups', ['needs-attention'], ['uber-05-which-airline', 'uber-06-find-flight', 'lyft-05-airport-pickup']],
  ['7-trip-status', 'Trip status', ['driver-assigned', 'driver-arrived'], ['uber-09-trip-status']]];

(async () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(dir, 'manifest.json')));
  const phone = manifest.viewports.find(v => v.id === 'phone').screenshots;
  fs.mkdirSync(path.join(dir, 'pairs'), {recursive: true});
  const browser = await chromium.launch();
  const page = await browser.newPage({viewport: {width: 1600, height: 900}});
  const H = 760, tmp = path.join(dir, 'pairs', '.compose.html');
  try {
    for (const [file, title, steps, refs] of PAIRS) {
      const ours = steps.map(step => { const s = phone.find(x => x.step === step); if (!s) throw Error('no phone capture for ' + step); return s; });
      const cell = (src, label, crop) => `<figure><div class="frame${crop ? ' crop' : ''}"><img src="${src}"></div><figcaption>${label}</figcaption></figure>`;
      const html = `<!doctype html><meta charset="utf-8"><style>
        body{margin:0;padding:20px 24px;font:15px/1.3 Helvetica,Arial,sans-serif;background:#fff;color:#111;display:inline-block}
        h1{font-size:20px;margin:0 0 14px} .row{display:flex;gap:22px;align-items:flex-start} figure{margin:0}
        .frame{height:${H}px;border:1px solid #ddd;border-radius:10px;overflow:hidden;background:#f6f6f6}
        .frame img{height:${H}px;display:block} .frame.crop{width:${Math.round(H * 390 / 844)}px} .frame.crop img{width:100%;height:auto}
        figcaption{margin-top:6px;color:#555;font-size:13px} .sep{width:2px;align-self:stretch;background:#111;margin:0 4px}</style>
        <h1>${title}: Curbline (left) and the original screens it follows</h1><div class="row">
        ${ours.map(s => cell('file://' + path.join(dir, s.file), 'Curbline · ' + s.file.split('/')[1], true)).join('')}<div class="sep"></div>
        ${refs.map(r => cell('file://' + path.join(dir, 'reference', r + '.png'), r.startsWith('uber') ? 'Uber · ' + r : 'Lyft · ' + r)).join('')}</div>`;
      fs.writeFileSync(tmp, html);
      await page.goto('file://' + tmp); await page.waitForTimeout(300);
      await page.locator('body').screenshot({path: path.join(dir, 'pairs', file + '.jpg'), type: 'jpeg', quality: 78});
      console.log(file, ours.map(s => s.file).join(', '));
    }
  } finally { fs.rmSync(tmp, {force: true}); await browser.close(); }
})().catch(e => { console.error(e); process.exit(1); });
