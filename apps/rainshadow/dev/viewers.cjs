#!/usr/bin/env node
'use strict';
// Authoring-time script, never run by the App or the host.
//   node dev/viewers.cjs --raw DIR           write gui/www/info/{glossary-*,glossary-words,digital,air,timeseries,
//                                            textproduct,climate}.js and gui/www/img/help/
//   node dev/viewers.cjs --raw DIR --check   exit 1 if a committed file differs from a fresh build
// DIR is the collection folder of the evaluation dataset; its r9/viewers holds the words of weather.gov's own programs as
// they were on 31 December 2026: the glossary, the help pages of the viewer of the National Digital Forecast Database, of the air
// quality viewer, of the time series viewer and of the text product viewer, and the climate page. They are works of the U.S. National Weather Service in the public domain.
// A page is kept as a small tree in the form dev/site.cjs writes, without markup, script or style sheet. A picture that
// shows a page of the service with its emblems is left out, and so is one with another owner's map under the forecast.
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const WWW = path.resolve(__dirname, '../gui/www');
const argv = process.argv.slice(2), arg = n => { const i = argv.indexOf(n); return i < 0 ? null : argv[i + 1]; };

const ENTITY = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', copy: '©', deg: '°', ndash: '–', mdash: '—', rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“', frac12: '½', plusmn: '±', times: '×', micro: 'µ', hellip: '…', bull: '•', middot: '·' };
const unescape_ = t => t.replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (m, e) => (e[0] === '#' ? String.fromCodePoint(e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : Number(e.slice(1))) : ENTITY[e] ?? m));
const VOID = new Set(['br', 'hr', 'img', 'input', 'area', 'col', 'link', 'meta']), KEEP = new Set(['p', 'div', 'span', 'b', 'strong', 'i', 'em', 'u', 'h1', 'h2', 'h3', 'h4', 'ul', 'ol', 'li', 'table', 'thead', 'tbody', 'tr', 'td', 'th', 'br', 'hr', 'img', 'a', 'sup', 'sub', 'dl', 'dt', 'dd', 'pre']);
const RENAME = { center: ['div', 'text-align:center'], font: ['span', ''] }, SIZE = { 1: '10px', 2: '13px', 3: '16px', 4: '18px', 5: '24px' };
const CLOSES = { li: ['li'], dt: ['dt', 'dd'], dd: ['dt', 'dd'], tr: ['tr', 'td', 'th'], td: ['td', 'th'], th: ['td', 'th'], p: ['p'] };
const attr = (tag, name) => { const m = new RegExp('\\s' + name + '\\s*=\\s*(?:"([^"]*)"|\'([^\']*)\'|([^\\s>]+))', 'i').exec(tag); return m ? unescape_(m[1] ?? m[2] ?? m[3]) : null; };

// HTML to a tree: [element, number of its look, attributes, ...children], as gui/src/app.js draws it (siteTree).
function tree(html, { looks, place, pic }) {
  const look = css => { if (!css) return 0; let i = looks.indexOf(css); if (i < 0) i = looks.push(css) - 1; return i; };
  const root = ['div', 0, {}], open = [{ tag: '#', node: root }], top = () => open.at(-1).node;
  const add = t => { const n = top(), last = n.at(-1); if (n.length > 3 && typeof last === 'string') n[n.length - 1] = (last + t).replace(/  +/g, ' '); else n.push(t); };
  for (const m of html.replace(/<(script|style|noscript)[\s\S]*?<\/\1>/gi, '').replace(/<!--[\s\S]*?-->/g, '').matchAll(/<(\/?)([a-zA-Z][a-zA-Z0-9]*)([^>]*)>|([^<]+)/g)) {
    if (m[4] !== undefined && open.some(o => o.tag === 'pre')) { top().push(unescape_(m[4]).replace(/\r/g, '')); continue; }
    if (m[4] !== undefined) { const t = unescape_(m[4]).replace(/[\s\u00a0]+/g, ' '); if (t !== ' ' || typeof top().at(-1) !== 'object' || top().length > 3) add(t); continue; }
    const tag = m[2].toLowerCase(), [as, css] = RENAME[tag] ?? [tag, ''];
    if (!KEEP.has(as)) continue;
    if (m[1]) { const i = open.findLastIndex(o => o.tag === tag); if (i > 0) open.length = i; continue; }
    if (CLOSES[tag]) { const stop = open.findLastIndex(o => ['ul', 'ol', 'dl', 'table', 'div', '#'].includes(o.tag)), i = open.findLastIndex(o => CLOSES[tag].includes(o.tag)); if (i > stop) open.length = open.findIndex((o, k) => k > stop && CLOSES[tag].includes(o.tag)); }
    const a = {}; let style = css;
    if (tag === 'font') style = [attr(m[0], 'color') ? 'color:' + ({ red: 'rgb(200, 0, 0)' }[attr(m[0], 'color').toLowerCase()] ?? attr(m[0], 'color')) : '', attr(m[0], 'size') ? 'font-size:' + (SIZE[attr(m[0], 'size')] ?? '16px') : ''].filter(Boolean).join(';');
    if (tag === 'a') { const h = attr(m[0], 'href'), to = h && place(h); if (to) a.href = to; }
    if (tag === 'img') { const p = pic(attr(m[0], 'src'), attr(m[0], 'alt') ?? ''); if (!p) continue; if (p.kind) { top().push(['away', 0, p]); continue; } Object.assign(a, p); }
    for (const k of ['colspan', 'rowspan']) if (/^t[dh]$/.test(tag) && attr(m[0], k)) a[k] = Number(attr(m[0], k));
    if (tag === 'table') style = 'border-collapse:collapse';
    if (/^t[dh]$/.test(tag)) style = 'vertical-align:top;padding:3px 8px';
    const node = [as, look(style), a]; top().push(node); if (!VOID.has(tag)) open.push({ tag, node });
  }
  // Empty parts go, and more than two line breaks after another.
  const clean = n => { const out = n.slice(0, 3); let breaks = 0; for (const k of n.slice(3)) { if (typeof k === 'string') { if (n[0] === 'pre') { out.push(k); continue; } if (k.trim()) breaks = 0; if (k !== ' ' || out.length > 3) out.push(k); continue; } const c = clean(k); if (c[0] === 'br') { if (++breaks > 2) continue; } else if (!['img', 'hr', 'away', 'td', 'th'].includes(c[0]) && c.slice(3).every(x => x === ' ') && !c[2].id) continue; else breaks = 0; out.push(c); } return out; };
  return clean(root).slice(3);
}

// ---- the pages ---------------------------------------------------------------------------------------------------------------
// The pages of weather.gov that the site carries, and its rules for the addresses that lead to a page of its own.
const site = require('./site.cjs'), carried = new Map(fs.readdirSync(path.join(WWW, 'site')).filter(f => f !== 'index.js').map(f => (/"path":"([^"]+)"/.exec(fs.readFileSync(path.join(WWW, 'site', f), 'utf8').slice(0, 2000)) ?? [])[1]).filter(Boolean).map(p => [site.address(p).toLowerCase().replace(/\/(index)?$/, ''), site.address(p)]));
// Entries of the big list that the menu of the site has too, or that a page of its own answers.
const MENU = [[/solcalc\/sunrise/, '/forecast/sun'], [/past-weather-zip-code/, '/past/certified'], [/OUTLOOKS_index/, '/forecast/climate'], [/ocean\.weather\.gov\/marine_areas/, '/forecast/marine'], [/mag\.ncep\.noaa\.gov/, '/information/models'], [/cpc\.ncep\.noaa\.gov\/products\/Drought/, '/forecast/drought'], [/uv_index/, '/forecast/uv'],
  [/wpc\.ncep\.noaa\.gov\/ww\.shtml/, '/forecast/winter'], [/swpc\.noaa\.gov\/products\/alerts/, '/forecast/space'], [/weather\.gov\/jetstream/, '/education/jetstream'], [/om\/hazstats/, '/hazstat'], [/om\/winter/, '/safety/winter'], [/weather\.gov\/airquality/, '/safety/airquality'], [/om\/marine\/home/, '/marine'], [/^(www\.)?ncep\.noaa\.gov\/$/, '/ncep'], [/nws-best-practices/, '/not-available/nws-employees']];
const NWS = 'National Weather Service', PD = 'Public domain (a work of the U.S. federal government)';
// Screen pictures with the maps of Google or Esri under the forecast: their place says so.
const THEIRS = new Set(['ndfdtempmap', 'transparency', 'zoomroam', 'pointinformation', 'layersmenu', 'mouseoverandpopup'].map(n => '/staticimages/' + n + '.png'));
// Pictures of a whole page of the service with its emblems at the top.
const PAGES = new Set(['/staticimages/helpmainpage.png', '/staticimages/mainpage.png', '/images/wrh/timeseries/withchart.png', '/images/wrh/timeseries/withoutchart.png']);
const LEFT = new Set(['/css/images/header.png', '/css/images/header_doc.png']);
function build(raw) {
  const read = f => JSON.parse(fs.readFileSync(path.join(raw, 'r9/viewers', f), 'utf8')), files = new Map(), credits = [];
  const put = (rel, body, credit) => { files.set(rel, Buffer.isBuffer(body) ? body : Buffer.from(body)); if (credit) credits.push({ file: rel, sha256: crypto.createHash('sha256').update(files.get(rel)).digest('hex'), ...credit }); };
  const head = (what, from) => '// Generated by dev/viewers.cjs from ' + from + ' (31 December 2026; public domain, National Weather Service): ' + what + '\n';
  const place = href => {
    if (/^(mailto|javascript|tel):/i.test(href)) return null;
    if (/^#/.test(href)) return null;
    let u; try { u = new URL(href.trim(), 'https://digital.weather.gov/'); } catch { return null; }
    const host = u.host.replace(/^www\./, ''), bare = u.host + decodeURIComponent(u.pathname);
    if (host === 'weather.gov' && u.pathname === '/') return '/';
    for (const [re, to] of MENU) if (re.test(bare.replace(/\/{2,}/g, '/'))) return to;
    if (['weather.gov', 'nws.noaa.gov'].includes(host)) { const k = carried.get(site.address(decodeURIComponent(u.pathname).replace(/^\/om\//, '/')).toLowerCase().replace(/\/(index)?$/, '')); if (k) return k; }
    for (const [re, to] of site.WHOLE) { const m = re.exec(bare.replace(/\/{2,}/g, '/') + u.search); if (m) return typeof to === 'function' ? to(m) : to; }
    for (const [re, to] of site.HERE) { const m = re.exec(bare); if (m) return typeof to === 'function' ? to(m) : to; }
    if (/glossary/.test(u.pathname) && /weather\.gov$/.test(host)) return '/about/glossary' + (u.searchParams.get('word') ? '?word=' + encodeURIComponent(u.searchParams.get('word')) : '');
    if (host === 'digital.weather.gov' && u.pathname === '/') return '/forecast/graphical';
    if (host === 'airquality.weather.gov' && u.pathname === '/') return '/air';
    return '/not-available/site?address=' + encodeURIComponent(u.host + u.pathname + u.search);
  };
  const pages = (src, set, from) => {
    const looks = [''], pic = (at, alt) => {
      const p = '/' + at.replace(/^(\.\.\/|\/)+/, '');
      if (LEFT.has(p) || !src.pics[p]) return null;
      if (THEIRS.has(p) || PAGES.has(p)) return { kind: PAGES.has(p) ? 'header' : 'theirs', title: alt, w: 320, h: 60 };
      const body = Buffer.from(src.pics[p], 'base64'), size = dimensions(body), rel = 'img/help/' + set + '-' + path.basename(p).replace(/[^\w.-]/g, '_').toLowerCase();
      if (!files.has(rel)) put(rel, body, { what: alt || 'Picture of the help of ' + from, source: 'https://' + from + p, author: NWS, licence: PD, changes: 'none' });
      return { own: rel, alt, w: Math.min(size[0], 860), r: +(size[0] / size[1]).toFixed(4) };
    };
    return { looks, page: (html, title) => ({ base: { 'font-size': '13.3333px', 'line-height': '1.35' }, title, looks, tree: tree(html, { looks, place, pic }) }) };
  };
  const between = (html, from, to) => { const h = html.replace(/<!--[\s\S]*?-->/g, ''), i = h.indexOf(from), j = to ? h.indexOf(to, i) : h.length; if (i < 0 || j < 0) throw Error('no ' + from); return h.slice(i + from.length, j); };

  // The viewer of the forecast database: its definitions, words about it, questions, help and data access.
  const d = read('digital.json'), dp = pages(d, 'digital', 'digital.weather.gov'), out = {};
  for (const [k, title] of [['definitions', 'National Digital Forecast Database Definitions'], ['about', 'About the National Digital Forecast Database'], ['faq', 'NDFD Frequently Asked Questions'], ['help', 'National Digital Forecast Database Page Help'], ['mapservices', 'NDFD Data Access and Web Map Service (WMS)']]) {
    const html = between(d[k], '<div class="div-full">', '<div class="full-width-first communication-links">').replace(/^[\s\S]*?location-breadcrumb[\s\S]*?<div class="div-full">/, '');
    // A definition starts with its term as a heading in front of the sentence.
    out[k] = dp.page(k === 'definitions' ? html.replace(/<h3>/g, '<b>').replace(/<\/h3>/g, '</b>') : html, title);
  }
  // The list of the service's pages at the foot of the viewer: its heads and their entries.
  out.list = [];
  for (const m of between(d.faq, 'NWS RSS Feed', 'usa_gov.png').matchAll(/<a[^>]*href="([^"]+)"[^>]*>([^<]+)<\/a>/g)) { const label = unescape_(m[2]).trim(), to = place(unescape_(m[1])); if (label === label.toUpperCase() && /[A-Z]{4}/.test(label)) out.list.push([label, to, []]); else out.list.at(-1)[2].push([label, to]); }
  put('info/digital.js', head('the help pages of the viewer of the National Digital Forecast Database', 'digital.weather.gov') + 'export default ' + JSON.stringify(out) + ';\n');

  // The air quality viewer: its help, and the places of its list of locations.
  const a = read('air.json'), ap = pages(a, 'air', 'airquality.weather.gov');
  const stations = a.list.filter(([at]) => /^-?[\d.]+\/-?[\d.]+$/.test(at)).map(([at, name]) => { const [lat, lon] = at.split('/').map(Number); return [+lat.toFixed(2), +lon.toFixed(2), name.replace(/\s+/g, ' ').trim()]; }).filter(x => Number.isFinite(x[0]) && Number.isFinite(x[1]) && x[2]);
  put('info/air.js', head('the help of the air quality viewer and its list of locations: latitude, longitude, name', 'airquality.weather.gov') + 'export default ' + JSON.stringify({ help: ap.page(between(a.help, 'Page Help</div>', null), 'Air Quality Forecast Guidance Page Help'), stations }) + ';\n');

  // The viewers of time series and of text products: "About This Page", a tab after the other.
  for (const [file, host, what] of [['timeseries', 'www.weather.gov/wrh/timeseries', 'the time series viewer'], ['textproduct', 'www.weather.gov/wrh/TextProduct', 'the viewer of text products']]) {
    const t = read(file + '.json'), tp = pages(t, file, 'www.weather.gov'), names = [...t.about.matchAll(/c-tabs-nav__link[^>]*>\s*(?:<span>)?([^<]+)</g)].map(m => unescape_(m[1]).trim()), tabs = t.about.split(/<div class="c-tab__content">/).slice(1);
    if (!tabs.length || names.length !== tabs.length) throw Error('tabs of ' + what);
    put('info/' + file + '.js', head('what ' + what + ' says about itself, tab by tab', host) + 'export default ' + JSON.stringify(names.map((n, i) => [n, tp.page(tabs[i], n)])) + ';\n');
  }

  // The climate page of an office: the lists under its tabs and the stations of its charts; the menu of the regional headquarters.
  const c = read('climate.json'), cp = pages(c, 'climate', 'www.weather.gov'), lists = html => cp.page(html.replace(/<(\/?)h2>/g, '<$1h3>'), '');
  const away = u => place(u.startsWith('/') ? 'https://www.weather.gov' + u : u);
  put('info/climate.js', head('the climate page: its lists of links, the stations of its charts, the offices of its map, and the menu of the Western Region Headquarters', 'www.weather.gov/wrh/climate') + 'export default ' + JSON.stringify({
    prediction: lists(c.prediction), variability: lists(c.variability), resources: lists(c.resources), local: Object.fromEntries(Object.entries(c.local).map(([o, h]) => [o, lists(h)])), cities: c.cities, stations: c.stations, offices: c.offices,
    menus: c.menus.map(([l, list]) => [l, list.map(([n, u]) => [n, away(u)])]), foot: c.foot.map(([l, u, list]) => [l, u ? away(u.replace(/^\/\//, 'https://')) : null, list.map(([n, x]) => [n, away(x.replace(/^\/\//, 'https://'))])]) }) + ';\n');

  // The glossary, a module for each letter, and the list of its words, which marks them in the text products.
  const g = read('glossary.json'), looks = [''], words = [];
  for (const [letter, html] of Object.entries(g)) {
    const list = [];
    for (const m of between(html, '<dl>', '</dl>').matchAll(/<dt>([\s\S]*?)<\/dt>\s*<dd>([\s\S]*?)<\/dd>/g)) {
      const term = unescape_(m[1].replace(/<[^>]+>/g, '')).replace(/\s+/g, ' ').trim(), plain = !/<(?!br\b|\/?p\b)[a-z]/i.test(m[2]);
      const text = plain ? unescape_(m[2].replace(/<br\s*\/?>|<\/?p[^>]*>/gi, '\u0001')).replace(/\s+/g, ' ').split('\u0001').map(x => x.trim()).filter(Boolean).join('\n') : tree(m[2], { looks, place, pic: () => null });
      if (!term || !text.length) continue;
      list.push([term, text]); words.push(term);
    }
    put('info/glossary-' + letter + '.js', head('the glossary, ' + (letter === 'number' ? 'numbers' : letter.toUpperCase()), 'forecast.weather.gov/glossary.php') + 'export default ' + JSON.stringify(list) + ';\n');
  }
  put('info/glossary-words.js', head('the words of the glossary', 'forecast.weather.gov/glossary.php') + 'export default ' + JSON.stringify([...new Set(words)]) + ';\n');
  // The list of text products by their identifiers, and the forecast offices as the site lists them.
  const l = read('producttypes.json');
  put('info/products.js', head('the list of text products by their identifiers, and the offices that issue a forecast discussion', 'forecast.weather.gov/product_types.php and product_sites.php') + 'export default ' + JSON.stringify({ types: l.types, offices: l.afd }) + ';\n');
  put('img/help/credits.json', JSON.stringify(credits, null, 1) + '\n');
  return files;
}
// Width and height of a PNG, GIF or JPEG.
function dimensions(b) {
  if (b[0] === 0x89) return [b.readUInt32BE(16), b.readUInt32BE(20)];
  if (b[0] === 0x47) return [b.readUInt16LE(6), b.readUInt16LE(8)];
  for (let i = 2; i < b.length;) { if (b[i] !== 0xff) { i++; continue; } if (b[i + 1] >= 0xc0 && b[i + 1] <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(b[i + 1])) return [b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)]; i += 2 + b.readUInt16BE(i + 2); }
  throw Error('unknown picture');
}

if (require.main === module) {
  if (!arg('--raw')) { console.error('Use --raw DIR'); process.exit(2); }
  const files = build(path.resolve(arg('--raw'))), old = fs.existsSync(path.join(WWW, 'img/help')) ? fs.readdirSync(path.join(WWW, 'img/help')).map(f => 'img/help/' + f) : [], stale = old.filter(f => !files.has(f));
  if (argv.includes('--check')) {
    const bad = [...files].filter(([f, b]) => !fs.existsSync(path.join(WWW, f)) || !fs.readFileSync(path.join(WWW, f)).equals(b)).map(([f]) => f).concat(stale);
    if (bad.length) { console.error('Differs from a fresh build: ' + bad.join(', ')); process.exit(1); }
    console.log(files.size + ' files match the raw pages.');
  } else {
    for (const f of stale) fs.unlinkSync(path.join(WWW, f));
    for (const [f, b] of files) { fs.mkdirSync(path.dirname(path.join(WWW, f)), { recursive: true }); fs.writeFileSync(path.join(WWW, f), b); }
    console.log('Wrote ' + files.size + ' files (' + Math.round([...files.values()].reduce((n, b) => n + b.length, 0) / 1024) + ' KB).');
  }
}
module.exports = { build };
