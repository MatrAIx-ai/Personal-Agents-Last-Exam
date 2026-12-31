'use strict';
// Chooses one openly licensed Wikimedia Commons photo for every photo slot in scripts/photo-candidates.json and
// writes scripts/photo-selection.json. Run by hand, with network, on a machine whose requests Commons accepts:
//   node scripts/collect-photos.cjs --cache <work dir> [--offline yes] [--only lf-chi-0023,lf-exp-001]
// Then download, look at the contact sheet, list rejects in scripts/photo-exclusions.json and build:
//   node scripts/build-photos.cjs --images <image dir> --download yes --sheet <contact-sheet.jpg>
//   node scripts/build-photos.cjs --images <image dir>
// For each slot it opens the slot's categories in order and reads file pages until one is acceptable: licence CC0,
// public domain, CC BY or CC BY-SA; author named; at least 640 px wide; no file name or category about people,
// events, signs, maps or artworks; for an exterior, no interior; never a file already chosen for another slot or
// listed in scripts/photo-exclusions.json. Requests are sequential, at most one every 1.5 s, cached on disk, and
// send a descriptive User-Agent; on HTTP 429 the script waits and retries, then stops asking.
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const args = Object.fromEntries(process.argv.slice(2).reduce((a, x, i, all) => (x.startsWith('--') ? [...a, [x.slice(2), all[i + 1]]] : a), []));
if (!args.cache) { console.error('usage: node scripts/collect-photos.cjs --cache <work dir> [--offline yes] [--only ID,ID]'); process.exit(2); }
const UA = 'LanternfieldPhotoCollector/1.0 (open-licence photo collection for a simulated stays site)';
const CACHE = path.resolve(args.cache), PAGES = path.join(CACHE, 'pages');
fs.mkdirSync(PAGES, { recursive: true });
const candidates = JSON.parse(fs.readFileSync(path.join(__dirname, 'photo-candidates.json'), 'utf8'));
const EXCLUDED = new Set(Object.keys(JSON.parse(fs.readFileSync(path.join(__dirname, 'photo-exclusions.json'), 'utf8')).files));
const ONLY = args.only ? new Set(args.only.split(',')) : null;
const OFFLINE = args.offline === 'yes';

let last = 0, refused = 0;
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function get(url) {
  const key = crypto.createHash('sha1').update(url).digest('hex'), file = path.join(PAGES, key + '.html'), meta = file + '.status';
  if (fs.existsSync(meta)) { const status = Number(fs.readFileSync(meta, 'utf8')); return { status, body: status === 200 ? fs.readFileSync(file, 'utf8') : '' }; }
  if (OFFLINE || refused >= 3) return { status: 0, body: '' };
  for (let attempt = 0; attempt < 3; attempt++) {
    const wait = last + 1500 - Date.now(); if (wait > 0) await sleep(wait);
    last = Date.now();
    let r;
    try { r = await fetch(url, { headers: { 'User-Agent': UA } }); } catch { await sleep(5000); continue; }
    if (r.status === 429 || r.status >= 500) { if (r.status === 429) refused++; await sleep(Math.max(10, Number(r.headers.get('retry-after') || 10)) * 1000); continue; }
    const body = await r.text();
    if (r.status === 200) fs.writeFileSync(file, body);
    fs.writeFileSync(meta, String(r.status));
    return { status: r.status, body };
  }
  if (refused >= 3) console.log('stopped asking: Commons refused repeated requests (HTTP 429); rerun later, cached pages are kept');
  return { status: 0, body: '' };
}
const W = 'https://commons.wikimedia.org/wiki/';
const title = t => encodeURIComponent(t.replace(/ /g, '_')).replace(/%2C/g, ',').replace(/%3A/g, ':').replace(/%2F/g, '/');
const decode = s => s.replace(/&#95;/g, '_').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#039;|&#39;/g, "'").replace(/&nbsp;/g, ' ');
const text = html => decode(html.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
const filesIn = html => [...new Set([...html.matchAll(/href="\/wiki\/(File:[^"#?]+)"/g)].map(m => decodeURIComponent(decode(m[1]))))].filter(f => /\.(jpe?g)$/i.test(f));
const PEOPLE = /\b(people|person|persons|portrait|men|women|man|woman|boy|girl|child|children|kids|crowd|selfie|wedding|bride|protest|parade|march|rally|festival|concert|team|staff|employees|party|celebration|ceremony|visit|band|actor|actress|singer|politician|mayor|governor|president|senator|family|families|logo|sign|signs|map|maps|plan|plans|diagram|postcard|drawing|painting|engraving|illustration|advertisement|poster|aerial|statue|sculpture|nude|olympics|athlete|athletes|player|players|game|games|police|fire|demolition|ruins|damage|accident|crime|funeral|cemetery|grave)\b/i;
const INDOOR = /\b(interior|interiors|lobby|room|rooms|bedroom|kitchen|bathroom|hallway|staircase|museum exhibit)\b/i;
const OPEN = /^(CC0|CC Zero|Public domain|PD|CC BY(?:-SA)? \d(?:\.\d)?(?: [A-Za-z-]+)?)$/i;
const words = f => f.replace(/[_.,()-]+/g, ' ');

async function filePage(f) {
  const r = await get(W + title(f));
  if (r.status !== 200) return null;
  const h = decode(r.body);
  const short = (/class="licensetpl_short"[^>]*>([\s\S]*?)<\/span>/.exec(h) || [])[1];
  const link = (/class="licensetpl_link"[^>]*>([\s\S]*?)<\/span>/.exec(h) || [])[1];
  const autRow = (/id="fileinfotpl_aut"[\s\S]*?<\/td>\s*<td[^>]*>([\s\S]*?)<\/td>/.exec(h) || [])[1];
  const original = (/class="fullMedia"[\s\S]*?href="(https:\/\/upload\.wikimedia\.org\/wikipedia\/commons\/[^"?]+)/.exec(h) || [])[1];
  const cats = [...(/mw-normal-catlinks([\s\S]*?)<\/div>/.exec(h) || ['', ''])[1].matchAll(/title="Category:([^"]+)"/g)].map(m => m[1]);
  const size = /\(([\d,]+) × ([\d,]+) pixels/.exec(h);
  return { file: f, page: W + title(f), licence: short ? text(short) : null, licence_url: link ? text(link) : null, author: autRow ? text(autRow).slice(0, 200) : null,
    original, categories: cats, width: size ? Number(size[1].replace(/,/g, '')) : null, height: size ? Number(size[2].replace(/,/g, '')) : null };
}
function acceptable(p, subject) {
  if (!p || !p.original || !p.licence || !p.author) return false;
  if (!OPEN.test(p.licence.trim())) return false;
  if (p.categories.some(c => PEOPLE.test(c)) || PEOPLE.test(words(p.file))) return false;
  if (subject === 'exterior' && (p.categories.some(c => INDOOR.test(c)) || INDOOR.test(words(p.file)))) return false;
  if (p.width && p.width < 640) return false;
  if (p.width && p.height && p.width < p.height) return false; // landscape only, the slots are 3:2
  return true;
}

(async () => {
  const selFile = path.join(__dirname, 'photo-selection.json');
  const prior = fs.existsSync(selFile) ? JSON.parse(fs.readFileSync(selFile, 'utf8')) : { items: {} };
  const out = { schema: 'lanternfield.photo-selection.v1', retrieved_on: new Date().toISOString().slice(0, 10), user_agent: UA,
    note: 'Chosen by scripts/collect-photos.cjs from Wikimedia Commons pages; images are downloaded, reviewed on the contact sheet and built by scripts/build-photos.cjs.', items: { ...(prior.items || {}) } };
  const used = new Set(Object.values(out.items).flatMap(i => i.slots.map(s => s.file)));
  const listings = {}, rejected = new Set();
  for (const [id, item] of Object.entries(candidates.items)) {
    if (ONLY && !ONLY.has(id)) continue;
    const slots = [];
    for (const s of item.slots) {
      const kept = (out.items[id] || { slots: [] }).slots.find(x => x.slot === s.slot && !EXCLUDED.has(x.file));
      if (kept) { slots.push(kept); continue; }
      let chosen = null, from = null;
      for (const cat of s.categories) {
        if (!listings[cat]) { const r = await get(W + 'Category:' + title(cat)); listings[cat] = r.status === 200 ? filesIn(r.body) : []; }
        let tried = 0;
        for (const f of listings[cat]) {
          if (used.has(f) || rejected.has(f) || EXCLUDED.has(f) || PEOPLE.test(words(f))) continue;
          if (++tried > 12) break;
          const p = await filePage(f);
          if (acceptable(p, s.subject)) { chosen = p; from = cat; break; }
          rejected.add(f);
        }
        if (chosen) break;
      }
      if (chosen) { used.add(chosen.file); slots.push({ slot: s.slot, shows: s.shows, subject: s.subject, category: from, category_url: W + 'Category:' + title(from), ...chosen }); }
    }
    out.items[id] = { kind: item.kind, title: item.title, city_id: item.city_id, slots };
    console.log(id, slots.length + '/' + item.slots.length);
    fs.writeFileSync(selFile, JSON.stringify(out, null, 1) + '\n');
  }
  fs.writeFileSync(selFile, JSON.stringify(out, null, 1) + '\n');
  const n = Object.values(out.items).reduce((a, i) => a + i.slots.length, 0);
  console.log(`selected ${n} of ${candidates.counts.slots} slots; next: node scripts/build-photos.cjs --images <dir> --download yes --sheet <file.jpg>`);
})();
