'use strict';
// Chooses one openly licensed Wikimedia Commons photo per car class and one Home hero (review point 1). Run by hand,
// on a machine that Wikimedia Commons answers:
//   node scripts/collect-photos.cjs --cache <work dir>            writes scripts/photo-selection.json
//   node scripts/build-photos.cjs --images <image dir> --download yes --sheet <sheet.jpg>
//   (look at every picture of the sheet; list rejects in scripts/photo-exclusions.json; run both again)
//   node scripts/build-photos.cjs --images <image dir>             writes gui/public/photos/
// For each slot of scripts/photo-candidates.json the Commons categories are read in order (ordinary category and
// file pages, not the API). The first file that passes is chosen: a JPEG at least 800 px wide, licence CC0, public
// domain, CC BY or CC BY-SA, with an author, not in a category or with a name about people, interiors, details,
// accidents, races, police or taxis, and not listed in scripts/photo-exclusions.json. The file page gives the
// licence, licence URL, author, original file and size. Requests are sequential, at most one every 2 s, cached on
// disk, and send a generic User-Agent. An HTTP 429 or any refusal stops the run at once (no retry); run it again
// later and the cache keeps what was already read.
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const args = Object.fromEntries(process.argv.slice(2).reduce((a, x, i, all) => (x.startsWith('--') ? [...a, [x.slice(2), all[i + 1]]] : a), []));
if (!args.cache) { console.error('usage: node scripts/collect-photos.cjs --cache <work dir> [--offline yes]'); process.exit(2); }
const UA = 'OpenLicencePhotoCheck/1.0 (choosing openly licensed car photos for a simulated rental site)';
const CACHE = path.resolve(args.cache);
fs.mkdirSync(CACHE, { recursive: true });
const candidates = JSON.parse(fs.readFileSync(path.join(__dirname, 'photo-candidates.json'), 'utf8'));
const EXCLUDED = new Set(Object.keys(JSON.parse(fs.readFileSync(path.join(__dirname, 'photo-exclusions.json'), 'utf8')).files));
const OFFLINE = args.offline === 'yes';
const sleep = ms => new Promise(r => setTimeout(r, ms));
class Refused extends Error {}
let last = 0;
async function get(url) {
  const file = path.join(CACHE, crypto.createHash('sha1').update(url).digest('hex') + '.html');
  if (fs.existsSync(file + '.status')) { const status = Number(fs.readFileSync(file + '.status', 'utf8')); return { status, body: status === 200 ? fs.readFileSync(file, 'utf8') : '' }; }
  if (OFFLINE) return { status: 0, body: '' };
  const wait = last + 2000 - Date.now(); if (wait > 0) await sleep(wait);
  last = Date.now();
  const r = await fetch(url, { headers: { 'User-Agent': UA } });
  if (r.status === 429 || r.status === 403 || r.status >= 500) throw new Refused(`Wikimedia Commons answered HTTP ${r.status} for ${url}; stopped without retrying.`);
  const body = await r.text();
  if (r.status === 200) fs.writeFileSync(file, body);
  fs.writeFileSync(file + '.status', String(r.status));
  return { status: r.status, body };
}
const W = 'https://commons.wikimedia.org/wiki/';
const title = t => encodeURIComponent(t.replace(/ /g, '_')).replace(/%2C/g, ',').replace(/%3A/g, ':').replace(/%2F/g, '/').replace(/%28/g, '(').replace(/%29/g, ')');
const decode = s => s.replace(/&#95;/g, '_').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#039;|&#39;/g, "'").replace(/&nbsp;/g, ' ');
const text = html => decode(html.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
const filesIn = html => [...new Set([...html.matchAll(/href="\/wiki\/(File:[^"#?]+)"/g)].map(m => decodeURIComponent(decode(m[1]))))].filter(f => /\.jpe?g$/i.test(f));
const AVOID = /\b(people|person|portrait|men|women|man|woman|driver|crowd|interior|inside|dashboard|cockpit|seat|seats|engine|wheel|wheels|badge|emblem|logo|detail|details|tail ?light|headlight|accident|crash|damaged|wreck|race|racing|rally|police|taxi|cab|ambulance|tuning|modified|show|auto show|motor show|exhibition|toy|model car|scale model|drawing|sketch|advert|brochure)\b/i;
const OPEN = /^(CC0|CC Zero|Public domain|PD|CC BY(?:-SA)? \d(?:\.\d)?(?: [A-Za-z-]+)?)$/i;
const words = f => f.replace(/[_.,()-]+/g, ' ');

async function filePage(f) {
  const r = await get(W + title(f));
  if (r.status !== 200) return null;
  const h = decode(r.body);
  const short = (/class="licensetpl_short"[^>]*>([\s\S]*?)<\/span>/.exec(h) || [])[1];
  const link = (/class="licensetpl_link"[^>]*>([\s\S]*?)<\/span>/.exec(h) || [])[1];
  const author = (/id="fileinfotpl_aut"[\s\S]*?<\/td>\s*<td[^>]*>([\s\S]*?)<\/td>/.exec(h) || [])[1];
  const original = (/class="fullMedia"[\s\S]*?href="(https:\/\/upload\.wikimedia\.org\/wikipedia\/commons\/[^"?]+)/.exec(h) || [])[1];
  const cats = [...(/mw-normal-catlinks([\s\S]*?)<\/div>/.exec(h) || ['', ''])[1].matchAll(/title="Category:([^"]+)"/g)].map(m => m[1]);
  const size = /\(([\d,]+) × ([\d,]+) pixels/.exec(h);
  return { file: f, page: W + title(f), licence: short ? text(short) : null, licence_url: link ? text(link) : null, author: author ? text(author).slice(0, 160) : null,
    original, categories: cats, width: size ? Number(size[1].replace(/,/g, '')) : null, height: size ? Number(size[2].replace(/,/g, '')) : null };
}
const acceptable = p => p && p.original && p.licence && p.author && OPEN.test(p.licence.trim()) && !p.categories.some(c => AVOID.test(c)) && !AVOID.test(words(p.file)) && (!p.width || p.width >= 800) && (!p.width || !p.height || p.width >= p.height);

(async () => {
  const out = { schema: 'roadmere.photo-selection.v1', retrieved_on: new Date().toISOString().slice(0, 10), user_agent: UA, slots: {} };
  const used = new Set();
  try {
    for (const [slot, c] of Object.entries(candidates.slots)) {
      let chosen = null;
      for (const cand of c.categories) {
        const cat = await get(W + 'Category:' + title(cand.category));
        if (cat.status !== 200) { console.log('no category', slot, cand.category, cat.status); continue; }
        let tried = 0;
        for (const f of filesIn(cat.body)) {
          if (used.has(f) || EXCLUDED.has(f) || AVOID.test(words(f))) continue;
          if (++tried > 8) break;
          const p = await filePage(f);
          if (acceptable(p)) { chosen = { kind: cand.kind, shows: cand.shows, category: cand.category, category_url: W + 'Category:' + title(cand.category), ...p }; break; }
        }
        if (chosen) break;
      }
      if (chosen) { used.add(chosen.file); out.slots[slot] = chosen; }
      console.log(slot, chosen ? `${chosen.kind}: ${chosen.file} (${chosen.licence}, ${chosen.author})` : 'nothing chosen');
    }
  } catch (e) {
    if (!(e instanceof Refused)) throw e;
    console.log(e.message);
    out.stopped = e.message;
  }
  fs.writeFileSync(path.join(__dirname, 'photo-selection.json'), JSON.stringify(out, null, 1) + '\n');
  console.log(`chosen ${Object.keys(out.slots).length} of ${Object.keys(candidates.slots).length}; written scripts/photo-selection.json`);
})();
