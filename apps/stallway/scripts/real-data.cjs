'use strict';
// Says record by record what is real, in the form the repository's env-real-data check reads. No dependencies.
//   node scripts/real-data.cjs                 write labels, manifest, record view and the counts in the documents
//   node scripts/real-data.cjs --check         compare them with the data, write nothing
//   node scripts/real-data.cjs --raw RAW TMP   first read the raw downloads again (RAW/abo, RAW/amazon2023; TMP holds the parsed lines)
//   node scripts/real-data.cjs --report        run the check, draw the pictures it asks for (needs playwright), write both reports
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto'), zlib = require('node:zlib'), readline = require('node:readline'), {spawnSync} = require('node:child_process');
const root = path.resolve(__dirname, '..'), repo = path.resolve(root, '../..'), tool = path.join(repo, 'skills/env/skills/env-real-data/scripts'), at = f => path.join(root, f), args = process.argv.slice(2);
const read = f => JSON.parse(fs.readFileSync(at(f), 'utf8')), sha = b => crypto.createHash('sha256').update(b).digest('hex'), die = m => { console.error(m); process.exit(1); };
const OUT = {view: 'evidence/data/loaded-records.json', labels: 'evidence/data/labels.json', manifest: 'evidence/data/real-data.json', raw: 'evidence/data/raw-files.json'};
const ABO = 'abo-listings', AMAZON = 'amazon-reviews-2023';
const source = read('data/sources/abo/products.json'), pictures = read('data/sources/abo/pictures.json'), asked = read('data/sources/amazon-2023/prices.json'), facts = read('data/sources/public-facts-2026.json');
const products = read('data/catalog/products.json'), stores = read('data/catalog/stores.json'), reviews = read('data/catalog/reviews.json'), seed = read('fixtures/minimal.json'), clock = read('fixtures/clock.json').initial_time;
const collected = Object.fromEntries(read('contribution/dataset.json').sources.filter(s => s.collection).map(s => [s.source_id, s.collection.collected_at]));
for (const id of [ABO, AMAZON]) if (!collected[id]) die('contribution/dataset.json has no collected source ' + id + '.');

// ---- which source product stands behind a catalogue product: its pictures say it ----
const keyOf = new Map(pictures.map(p => [p.file, p.key])), byKey = new Map(source.map(p => [p.key, p]));
const behind = p => byKey.get(keyOf.get(p.pictures[0].file)) || die('No source for ' + p.product_id);

// ---- the raw downloads, on the contributor's machine only ----
async function raw(folder, temporary) {
  fs.mkdirSync(temporary, {recursive: true});
  const wanted = new Set(products.map(p => behind(p).rows[0].item_id)), brands = new Set(products.map(p => p.brand).filter(Boolean)), files = {}, listing = {}, parsed = path.join(temporary, 'parsed.jsonl'), out = fs.createWriteStream(parsed);
  const english = v => (v || []).find(x => x.language_tag === 'en_US') || (v || []).find(x => String(x.language_tag || '').startsWith('en'));
  const line = async (id, page, brand) => { const name = String(brand || '').replace(/ by Amazon(\.com)?$/, ''); if (!out.write(JSON.stringify({kind: 'products', source_id: id, collected_at: collected[id], page, date: null, fields: {brand: brands.has(name) ? name : 'a brand not in the catalogue'}}) + '\n')) await new Promise(r => out.once('drain', r)); };
  const note = page => { const b = fs.readFileSync(path.join(folder, page)); files[page] = {bytes: b.length, sha256: sha(b)}; return b; };
  const list = (dir, end) => fs.readdirSync(path.join(folder, dir)).filter(f => f.endsWith(end)).sort().map(f => dir + '/' + f);
  for (const page of list('abo/listings/metadata', '.json.gz')) for (const row of zlib.gunzipSync(note(page)).toString('utf8').split('\n')) {
    if (!row) continue; const d = JSON.parse(row); if (wanted.has(d.item_id)) listing[d.item_id] ||= page;
    if (d.country === 'US' && d.main_image_id && english(d.item_name)) await line(ABO, page, english(d.brand)?.value);
  }
  const seen = new Set();
  for (const page of [...list('amazon2023/hits', '.jsonl'), ...list('amazon2023/pool', '.jsonl')]) {
    note(page); for await (const row of readline.createInterface({input: fs.createReadStream(path.join(folder, page)), crlfDelay: Infinity})) { if (!row) continue; const d = JSON.parse(row), [id, brand] = Array.isArray(d) ? [d[0], d[3]] : [d.parent_asin, d.store]; if (seen.has(id)) continue; seen.add(id); await line(AMAZON, page, brand); }
  }
  await new Promise(r => out.end(r));
  const missing = [...wanted].filter(id => !listing[id]); if (missing.length) die(missing.length + ' listings are not in the raw files, e.g. ' + missing[0]);
  fs.writeFileSync(at(OUT.raw), JSON.stringify({_about: 'Raw files on the contributor\'s machine, and the file that holds the first listing of each product. The amazon2023 files are the rows kept while the public metadata files were read, not the full download. Written by scripts/real-data.cjs --raw.', files, listing: Object.fromEntries(Object.entries(listing).sort())}, null, 1) + '\n');
  return parsed;
}

// ---- labels ----
const MADE_SIZES = new Set(['womens-shoes', 'mens-shoes', 'rings']), counts = {own: 0, similar: 0, other: 0, rated: 0};
function productLabel(p, rawFiles) {
  const s = behind(p), id = s.rows[0].item_id, page = rawFiles.listing[id], row = asked[s.key] || {prices: []}, cents = row.prices.map(x => Math.round(x.usd * 100)), basis = new Set(row.prices.map(x => x.basis));
  // A price counts as sourced only when the catalogue really carries the recorded number.
  const same = cents.length > 0 && p.variants.every(v => cents.includes(v.price_cents)), kind = !same ? 'other' : basis.size === 1 && basis.has('own') ? 'own' : 'similar', rated = !!(p.rated && row.rating && p.rated.average === row.rating.average && p.rated.count === row.rating.count);
  counts[kind]++; counts.rated += rated;
  const fields = {store_id: 'invented: the shop is not real', 'variants.stock': 'invented: no source has it', title: 'shortened', description: 'shortened from the listing', details: 'seller promises left out', category: 'assigned'};
  if (kind === 'similar') fields['variants.price_cents'] = 'asked for a like product, not for this one'; if (kind === 'other') fields['variants.price_cents'] = 'not the number in the source file';
  if (MADE_SIZES.has(p.category)) fields['variants.size'] = 'usual size range, not from the listing'; if (p.rated && !rated) fields.rated = 'not the number in the source file';
  return {label: 'mixed', source_id: ABO, collected_at: collected[ABO], page: page || null, page_sha256: page ? rawFiles.files[page].sha256 : null, item_id: id, picture_sha256: pictures.find(x => x.file === p.pictures[0].file).source_sha256, fields,
    reason: 'Real product facts, brand and pictures, placed in an invented shop.',
    price: {basis: kind, ...(kind !== 'other' && {source_id: AMAZON, item_ids: [...new Set(row.prices.map(x => x.id))], from: 2023})}, rating: rated ? {source_id: AMAZON, item_id: row.rating.id, matched_by: row.rating.matched_by, from: 2023} : null};
}

// ---- kinds. The package's catalogue is not in the seed file, so the view puts both together: what the App holds once the seed is loaded. ----
const INVENTED = {stores: 'an invented shop; the rules of real ones were read and do not allow taking their data', reviews: 'written for this product; the source states no licence, so no review was taken', store_terms: 'a change made by an invented shop', store_sales: 'a sale of an invented shop', price_and_stock: 'price or stock of one option after the invented history; no source has it'};
const PRIVATE = {codes: 'sent to this buyer', addresses: 'the household\'s own', payments: 'the buyer\'s own', bag: 'the buyer\'s own', saved: 'the buyer\'s own lists', follows: 'the buyer\'s own', orders: 'the buyer\'s own, with their parcels', returns: 'the buyer\'s own', problem_reports: 'the buyer\'s own', refunds: 'the buyer\'s own', credits: 'the buyer\'s own', notices: 'sent to this buyer', activity: 'the App\'s log of this account'};
const named = (kind, rows, id) => rows.map((r, i) => ({record_id: kind + ':' + (id ? r[id] : i + 1), ...r}));
const view = {_about: 'What the App holds once the seed is loaded: data/catalog and fixtures/minimal.json, row for row. record_id is added where a row has no ID of its own. For the env-real-data check only; the App does not read it. Written by scripts/real-data.cjs.', account: seed.account,
  products, stores, reviews, store_terms: named('terms', seed.terms, 'store_id'), store_sales: seed.sales, price_and_stock: named('offer', seed.offers, 'variant_id'),
  codes: named('code', seed.codes), addresses: seed.addresses, payments: seed.payments, bag: named('bag', seed.bag.lines), saved: named('saved', seed.saved), follows: named('follow', seed.follows, 'store_id'), orders: seed.orders, returns: seed.returns, problem_reports: seed.claims, refunds: seed.refunds, credits: seed.credits, notices: seed.notices, activity: named('activity', seed.activity, 'seq')};
const ID = {products: 'product_id', stores: 'store_id', reviews: 'review_id', store_sales: 'sale_id', addresses: 'address_id', payments: 'payment_id', orders: 'order_id', returns: 'return_id', problem_reports: 'claim_id', refunds: 'refund_id', credits: 'entry_id', notices: 'notice_id'};
const DATE = {reviews: 'date', store_terms: 'changed_at', store_sales: 'starts_at', price_and_stock: 'updated_at', codes: 'issued_at', bag: 'added_at', saved: 'saved_at', follows: 'followed_at', orders: 'placed_at', returns: 'requested_at', problem_reports: 'opened_at', refunds: 'at', credits: 'at', notices: 'at', activity: 'at'};
const known = new Set(Object.keys(view).concat('account_id', 'offers', 'sales', 'terms', 'claims', 'counters')); for (const k of Object.keys(seed)) if (!known.has(k)) die('The seed has a part this script does not know: ' + k);

function build() {
  for (const k in counts) counts[k] = 0;
  const rawFiles = fs.existsSync(at(OUT.raw)) ? read(OUT.raw) : {files: {}, listing: {}}, before = fs.existsSync(at(OUT.manifest)) ? read(OUT.manifest) : {}, labels = {};
  const put = (id, l) => { if (labels[id]) die('Two records share the ID ' + id); labels[id] = l; };
  const kinds = [];
  for (const kind of ['products', ...Object.keys(INVENTED), ...Object.keys(PRIVATE)]) {
    const id = ID[kind] || 'record_id', open = kind === 'products' || kind in INVENTED; if (!view[kind].length) continue;
    for (const r of view[kind]) put(r[id], kind === 'products' ? productLabel(r, rawFiles) : open ? {label: 'synthetic', reason: INVENTED[kind]} : {label: 'synthetic'});
    kinds.push({kind, path: kind, id_field: id, date_field: DATE[kind] || null, public: open, ...(!open && {reason: PRIVATE[kind], people: 'invented'}), ...(kind === 'reviews' && {people_fields: ['author'], people: 'invented', text_fields: ['text'], text_policy: 'rewritten'}),
      ...(kind === 'products' && {catalogue: true, filters: ['category', 'brand', 'store_id'], distribution_fields: ['brand'], time_sensitive: true, text_fields: ['title', 'description', 'details'], text_policy: 'licensed', picture_fields: ['pictures'], public_fields: [], identifying_fields: []})});
  }
  for (const [id, s] of Object.entries(facts.sources)) put('public-facts-2026:' + id, {label: 'real', url: s.url, collected_at: s.read_on, page_sha256: s.page_sha256, represents: s.represents});
  const manifest = {schema: 'pale.real-data.v1', app: 'stallway', product: 'Shop', timezone: 'America/Chicago', seed_files: [OUT.view], labels: OUT.labels, kinds, clocks: {[OUT.view]: clock},
    selection: products.length + ' products in ' + stores.length + ' shops: listings with a US English name and a picture were grouped by color and size, shared out to shops by kind of product, and picked by looking at their pictures. Only makers whose listings were picked are in, so the spread of brands is not that of the source.',
    pictures: {policy: 'Pictures of the picked listings, trimmed and made smaller', licence: 'CC-BY-4.0'}, product_domains: ['shop.com', 'shopify.com', 'myshopify.com', 'shop.app'], product_counts: [],
    note: 'Shop prints no number of results, so product_counts is empty. The metadata of ' + AMAZON + ' is from 2023; the dates here are the days of collection.', local_collection: before.local_collection || [], ...(before.local_distributions && {local_distributions: before.local_distributions}), leak_scan: before.leak_scan || {}};
  const rows = o => '{\n' + Object.entries(o).map(([k, v]) => JSON.stringify(k) + ': ' + (Array.isArray(v) && v.length ? '[\n' + v.map(x => JSON.stringify(x)).join(',\n') + '\n]' : JSON.stringify(v))).join(',\n') + '\n}\n';
  return {[OUT.view]: rows(view), [OUT.labels]: rows(labels), [OUT.manifest]: JSON.stringify(manifest, null, 1) + '\n', ...documents(kinds)};
}

// ---- numbers in the documents: <!--n:name-->123<!--/n--> and the block <!--kinds-->...<!--/kinds--> ----
function documents(kinds) {
  const num = n => n.toLocaleString('en-US'), listings = new Set(source.flatMap(p => p.rows.map(r => r.item_id))).size;
  const N = {products: products.length, options: products.reduce((n, p) => n + p.variants.length, 0), pictures: pictures.length, stores: stores.length, reviews: reviews.length, brands: new Set(products.map(p => p.brand).filter(Boolean)).size, listings, orders: seed.orders.length, own: counts.own, similar: counts.similar, other: counts.other, rated: counts.rated, unrated: products.length - counts.rated, 'own-share': Math.round(100 * counts.own / products.length) + '%', 'similar-share': Math.round(100 * counts.similar / products.length) + '%', 'rated-share': Math.round(100 * counts.rated / products.length) + '%'};
  const table = ['| Kind | Public? | Records | Real | Mixed | Synthetic | Why synthetic, or what was changed |', '| --- | --- | ---: | ---: | ---: | ---: | --- |',
    ...kinds.map(k => { const n = view[k.kind].length, p = k.kind === 'products'; return `| \`${k.kind}\` | ${k.public ? 'yes' : 'no'} | ${num(n)} | 0 | ${p ? num(n) : 0} | ${p ? 0 : num(n)} | ${p ? 'Shop, stock and category are ours; texts shortened; most prices are those of a like product' : k.public ? INVENTED[k.kind] : k.reason} |`; }),
    `| public facts of 2026 | yes | ${Object.keys(facts.sources).length} pages | ${Object.keys(facts.sources).length} | 0 | 0 | Used by the rules, not records of the App, so not in the check's own table |`].join('\n');
  const out = {};
  for (const f of ['README.md', 'data/README.md', 'evidence/README.md', 'evidence/data/record-kinds.md', '../../proposals/environment/stallway.md']) {
    out[f] = fs.readFileSync(at(f), 'utf8').replace(/<!--n:([\w-]+)-->.*?<!--\/n-->/g, (_, k) => `<!--n:${k}-->${k in N ? typeof N[k] === 'number' ? num(N[k]) : N[k] : die('Unknown number in ' + f + ': ' + k)}<!--/n-->`).replace(/<!--kinds-->[\s\S]*?<!--\/kinds-->/, () => `<!--kinds-->\n${table}\n<!--/kinds-->`);
  }
  return out;
}
function write(files) { let bad = 0; for (const [f, text] of Object.entries(files)) { const old = fs.existsSync(at(f)) ? fs.readFileSync(at(f), 'utf8') : null; if (old === text) continue; if (args.includes('--check')) { console.error('Out of date: ' + f); bad = 1; } else fs.writeFileSync(at(f), text); } return bad; }
const python = (script, more) => spawnSync('python3', [path.join(tool, script), '--app', root, ...more], {encoding: 'utf8', maxBuffer: 1 << 26, env: {...process.env, PYTHONDONTWRITEBYTECODE: '1'}});

// ---- pictures: the kept source record beside the App's record ----
async function draw(ids, dir) {
  const {chromium} = require('playwright'), browser = await chromium.launch(), page = await browser.newPage({viewport: {width: 1160, height: 400}}), labels = read(OUT.labels), h = x => String(x ?? 'none').replace(/[&<>]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;'}[c]));
  fs.mkdirSync(dir, {recursive: true}); for (const f of fs.readdirSync(dir)) if (f.endsWith('.png') && !ids.includes(f.slice(0, -4))) fs.unlinkSync(path.join(dir, f));
  for (const id of ids) {
    const p = products.find(x => x.product_id === id), s = behind(p), r = s.rows[0], a = asked[s.key], l = labels[id], t = rows => '<table>' + rows.map(([k, v]) => `<tr><th>${h(k)}</th><td>${h(v)}</td></tr>`).join('') + '</table>';
    const img = 'data:image/webp;base64,' + fs.readFileSync(at('gui/public/pics/' + p.pictures[0].file)).toString('base64'), prices = [...new Set(p.variants.map(v => '$' + (v.price_cents / 100).toFixed(2)))].join(', ');
    await page.setContent(`<style>body{font:14px/1.4 system-ui;margin:20px;display:grid;grid-template-columns:1fr 1fr;gap:28px}h2{font-size:16px;margin:0 0 8px}th{text-align:left;vertical-align:top;width:120px;color:#555;font-weight:500}td{vertical-align:top}img{max-height:150px;max-width:200px;float:right}</style>
<div><h2>Source records, as kept in the package</h2>${t([['ABO item', r.item_id], ['Name', r.name], ['Brand', r.brand], ['Color', r.color], ['Size', r.size.join(', ')], ['Material', r.material.join(', ')], ['Inches', r.inches && Object.entries(r.inches).map(x => x.join(' ')).join(', ')], ['Pounds', r.pounds], ['First point', (r.bullets[0] || '').slice(0, 260)], ...a.prices.slice(0, 4).map(x => ['2023 price', `${x.usd ? '$' + x.usd : 'none'}, ${x.basis === 'own' ? 'its own record' : 'a like product'} ${x.id || ''}: ${x.title || ''}`]), ['2023 rating', a.rating ? `${a.rating.average} from ${a.rating.count}, item ${a.rating.id}` : 'none']])}</div>
<div><h2>Record in Stallway: ${h(l.label)}</h2><img src="${img}">${t([['ID', id], ['Shop (invented)', p.store_id], ['Title', p.title], ['Brand', p.brand], ['Colors', [...new Set(p.variants.map(v => v.color).filter(Boolean))].join(', ') || p.color], ['Material', p.material], ['Inches', p.dimensions_in && Object.entries(p.dimensions_in).map(x => x.join(' ')).join(', ')], ['Pounds', p.weight_lb], ['Description', p.description.slice(0, 260)], ['Price', prices + ' (' + l.price.basis + ')'], ['Rating', p.rated ? `${p.rated.average} from ${p.rated.count}` : 'none'], ['Changed', Object.keys(l.fields).join(', ')]])}</div>`);
    await page.screenshot({path: path.join(dir, id + '.png'), fullPage: true});
  }
  await browser.close();
}

(async () => {
  if (args[0] === '--raw') {
    if (args.length !== 3) die('Usage: --raw RAW_FOLDER TEMPORARY_FOLDER'); const [, folder, temporary] = args, parsed = await raw(path.resolve(folder), path.resolve(temporary)); write(build());
    const r = python('collect_stats.py', ['--raw', path.resolve(folder), '--parsed', parsed, '--write']); process.stdout.write(r.stdout); process.stderr.write(r.stderr); if (r.status) process.exit(r.status);
  }
  const bad = write(build()); console.log(products.length + ' products: ' + counts.own + ' with their own price, ' + counts.similar + ' with the price of a like product, ' + counts.other + ' with neither; ' + counts.rated + ' with a real rating' + (args.includes('--check') && !bad ? ' (up to date)' : ''));
  const missing = products.filter(p => !behind(p) || !fs.existsSync(at(OUT.raw)) || !read(OUT.raw).listing[behind(p).rows[0].item_id]).length; if (missing) console.error(missing + ' products have no raw file on record: run --raw.');
  if (args[0] === '--report') {
    const file = path.join(require('node:os').tmpdir(), 'stallway-real-data.json'), html = at('evidence/data/real-data-report.html');
    let r = python('check_real_data.py', ['--json', file]); if (!fs.existsSync(file) || !r.stdout) die(r.stderr);
    await draw(Object.values(JSON.parse(fs.readFileSync(file, 'utf8')).samples).flat(), at('evidence/data/examples')); fs.unlinkSync(file);
    r = python('check_real_data.py', ['--html', html]); fs.writeFileSync(at('evidence/data/real-data-report.md'), r.stdout); process.stderr.write(r.stderr); console.log(r.stdout.slice(r.stdout.indexOf('## Review notes'))); return;
  }
  process.exit(bad);
})();
