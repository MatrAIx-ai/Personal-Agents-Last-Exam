'use strict';
// Builds data/frames.store.json, the catalogue's facts, from material kept on the collector's machine:
//   --list <file>   the reference store's eyeglasses list page, saved from a browser ("Save Page As")
//   --pages <file>  the records read from the page of each colour of each frame on that list page
// Run by hand:  node apps/framewright/scripts/data/parse-store.cjs --list <file> --pages <file> [--write]
//
// A record of --pages is what one colour's page states: its structured data (schema.org Product: barcode, colour,
// material, brand, audience, list price, offer price) and the rows of its "Product details" (Material, Shape, Color,
// Size, Lens width, Bridge width, Temple length). Nothing else is taken: no picture, no description, no review.
// Two things are worked out here and marked as such in evidence/data/labels.json: the colour family and the
// material family, which are this store's filter values, read from the stated colour name and the stated material.
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const arg = name => {const i = process.argv.indexOf(name); return i < 0 ? null : process.argv[i + 1];};
const listFile = arg('--list'), pagesFile = arg('--pages');
if (!listFile || !pagesFile) {console.error('Usage: parse-store.cjs --list <saved list page> --pages <colour page records> [--write]'); process.exit(2);}
const sha = b => crypto.createHash('sha256').update(b).digest('hex');
const unescape = s => s.replace(/&amp;/g, '&').replace(/&#39;/g, '\'').replace(/&quot;/g, '"').replace(/&trade;/g, '™');
const cents = s => Math.round(parseFloat(String(s).replace(/[$,]/g, '')) * 100);
const mm = s => {const m = /^(\d{2,3}) mm/.exec(s || ''); if (!m) throw new Error('No size in "' + s + '"'); return +m[1];};

// ---- the list page: the order of the frames and their badges -----------------------------------------------------
const listRaw = fs.readFileSync(listFile), list = listRaw.toString('utf8');
const starts = [...list.matchAll(/<li class="ais-Hits-item"/g)].map(m => m.index);
const order = [];   // one entry per frame: the barcodes of its colours, in the order the list shows them
starts.forEach((at, i) => {
  let block = list.slice(at, starts[i + 1] ?? list.length);
  if (!/<div class="product frame products_holder[^"]*"[^>]*product-type="EYEWEAR"/.test(block)) return;
  if (block.includes('skeleton-product')) block = block.slice(0, block.indexOf('skeleton-product'));
  const upcs = [...new Set([...block.matchAll(/href="https:\/\/www\.[a-z]+\.com\/lc-us\/[^"]+\/(\d+)"/g)].map(m => m[1]))];
  // The badges are those of the first colour, the one the tile opens on: each colour has its own block of badges.
  const own = new RegExp('id="badges_' + upcs[0] + '">([\\s\\S]*?)</a>').exec(block);
  const badges = [...new Set([...(own ? own[1] : '').matchAll(/data-mnt-product-badge="([^"]*)"/g)].map(m => unescape(m[1])))];
  order.push({upcs, badges});
});
const count = /([\d,]+) RESULTS/i.exec(list.replace(/<[^>]+>/g, ' '));

// ---- the colour pages ----------------------------------------------------------------------------------------------
const FAMILY = [['tortoise', ['havana', 'tortoise']], ['black', ['black']], ['blue', ['blue', 'navy']], ['red', ['red', 'burgundy', 'bordeaux']], ['purple', ['violet', 'purple', 'lilac']], ['pink', ['pink', 'rose']],
  ['green', ['green', 'olive']], ['gold', ['gold']], ['silver', ['silver']], ['gunmetal', ['gunmetal', 'grey', 'gray', 'asphalt']], ['brown', ['brown', 'beige', 'sand', 'caramel', 'honey']], ['clear', ['crystal', 'clear', 'transparent']]];
// A pattern name (havana, tortoise) decides first; then the first colour word, in the order the name gives them
// ("Brown/pink" is brown); "transparent" decides only when no colour is named.
const family = name => {
  const words = name.toLowerCase().split(/[\s/]+/), of = w => (FAMILY.find(([, list]) => list.includes(w)) || [null])[0];
  if (words.some(w => of(w) === 'tortoise')) return 'tortoise';
  return words.map(of).find(f => f && f !== 'clear') || (words.some(w => of(w) === 'clear') ? 'clear' : null);
};
const MATERIAL = [['mixed', /acetate.*metal|metal.*acetate/i], ['acetate', /acetate/i], ['titanium', /titanium/i], ['metal', /metal|steel/i], ['plastic', /injected|propionate|nylon|o matter|plastic/i]];
const materialFamily = stated => {const hit = MATERIAL.find(([, re]) => re.test(stated)); return hit ? hit[0] : null;};
const GENDER = {Female:'women', Male:'men', unisex:'unisex', Unisex:'unisex'};
const SMART = /\bMeta\b/;   // glasses with a camera and speakers are electronics, outside this store's plan

const pages = JSON.parse(fs.readFileSync(pagesFile, 'utf8'));
const byUpc = new Map(pages.map(p => [p.u, p]));
const frames = [], left = [];
for (const entry of order) {
  const recs = entry.upcs.map(u => byUpc.get(u)).filter(Boolean);
  if (!recs.length || recs.some(r => SMART.test(r.t) || SMART.test(r.b))) {left.push(entry.upcs[0]); continue;}
  const first = recs[0], name = first.t.startsWith(first.b + ' ') ? first.t.slice(first.b.length + 1) : first.t;
  const code = /^([A-Z]{2}) (\S+)/.exec(name) ? name.split(' ').slice(0, 2).join(' ') : name.split(' ')[0];
  const colors = recs.map(r => {
    const fam = family(r.c);
    if (!fam) throw new Error('No colour family for "' + r.c + '"');
    return {gtin:r.u, name:r.c, family:fam, lens_width_mm:mm(r.d['Lens width']), bridge_mm:mm(r.d['Bridge width']), temple_mm:mm(r.d['Temple length']), list_price_cents:cents(r.lp), price_cents:cents(r.op),
      one_size_only:/One size only/.test(r.d.Size || ''), read_at:r.at, page:r.path, record_sha256:sha(JSON.stringify(r))};
  });
  const stated = first.d.Material, mf = materialFamily(stated);
  if (!mf) throw new Error('No material family for "' + stated + '"');
  frames.push({brand:first.b, brand_path:first.path.split('/')[2], name, model_code:code, shape:first.d.Shape, material:stated, material_family:mf, gender:GENDER[first.g] ?? null, badges:entry.badges, colors});
}
const out = {source_id:'store', collected_at:pages.map(p => p.at).sort()[0].slice(0, 10), list_page:{saved_from:(/<!-- saved from url=\(\d+\)(\S+)/.exec(list) || [])[1] || null, sha256:sha(listRaw), frames_on_page:order.length, results_stated:count ? +count[1].replace(/,/g, '') : null}, frames};
console.log('list page: ' + order.length + ' frames, the store states ' + out.list_page.results_stated + ' results');
console.log('frames kept: ' + frames.length + ' with ' + frames.reduce((n, f) => n + f.colors.length, 0) + ' colours; left out: ' + left.length + ' (smart glasses or not read)');
for (const f of frames) console.log('  ' + (f.brand + ' ' + f.name).padEnd(40) + f.shape.padEnd(10) + f.material.padEnd(18) + f.colors.map(c => c.name + ' ' + c.lens_width_mm + '-' + c.bridge_mm + '-' + c.temple_mm + ' $' + c.price_cents / 100 + (c.price_cents < c.list_price_cents ? ' (was $' + c.list_price_cents / 100 + ')' : '') + ' [' + c.family + ']').join('; '));
if (process.argv.includes('--write')) {
  const target = path.resolve(__dirname, '..', '..', 'data', 'frames.store.json');
  fs.mkdirSync(path.dirname(target), {recursive:true});
  fs.writeFileSync(target, JSON.stringify(out, null, 1) + '\n');
  console.log('wrote data/frames.store.json');
}
