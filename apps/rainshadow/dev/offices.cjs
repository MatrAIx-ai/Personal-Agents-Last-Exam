#!/usr/bin/env node
'use strict';
// Authoring-time script, never run by the App or the host.
//   node dev/offices.cjs --raw DIR [--check]
//       write gui/www/info/office-menus.js and the pictures of the tiles (gui/www/img/offices) from the 14 forecast offices'
//       pages of weather.gov kept as DIR/r9/site/offices.json, with their pictures (pictures-offices.json)
//
// The drop-down menus under a forecast office's name (Current Hazards, Current Conditions, Radar, Forecasts, Rivers and
// Lakes, Climate and Past Weather, Local Programs) with every entry the office has there, in its order and its words, and
// the neighbors that the arrows beside its map lead to, the picture tiles at the foot of its page and its addresses on
// other sites, as they were on 31 December 2026. An entry leads to the page of Rainshadow that holds the same thing for the same office.
// One that has none here keeps its place, and its row says why; it opens the page that says so in full.
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const ROOT = path.resolve(__dirname, '..'), FILE = path.join(ROOT, 'gui/www/info/office-menus.js'), PICS = path.join(ROOT, 'gui/www/img/offices');
const argv = process.argv.slice(2), arg = n => { const i = argv.indexOf(n); return i < 0 ? null : argv[i + 1]; };

// What the records hold: the product types of each office at some clock, and the forecast point of each airport.
const SEEDS = path.join(ROOT, 'datasets/full-window/seeds');
function held() {
  const types = {}, stations = new Map();
  for (const f of fs.readdirSync(SEEDS).filter(f => /^\d{4}-\d\d(-.*)?\.json$/.test(f)).sort()) {
    const s = JSON.parse(fs.readFileSync(path.join(SEEDS, f), 'utf8'));
    for (const p of s.products) if (p.office_id) (types[p.office_id] ??= new Set()).add(p.type);
    for (const p of s.places) if (p.station?.id || p.station) stations.set(p.station?.id ?? p.station, p.id);
  }
  return { types, stations };
}

// ---- where an entry leads ------------------------------------------------------------------------------------------------
// [address, page] in the order they are tried. {o} is the office, {point} its first forecast point. A page that starts with
// "!" is a reason: own (a page of the office's own), map or program (a program of the site that draws itself), site (another
// site), file, form, product (a text product that the records of the office do not have), station (an airport whose reports
// they do not have). A page of weather.gov that is carried (gui/www/site) is the entry's page as it is.
const PRODUCT = (type, o, has) => (has.has(type) ? `/products?office=${o}&type=${type}` : '!product');
const RULES = [
  [/product=RWR/i, '/current?office={o}'],
  [/(forecast|marine)\.weather\.gov\/product\.php\?(.*)/i, (m, o, has) => { const q = new URLSearchParams(m[2]); const t = (q.get('product') || '').toUpperCase(), by = (q.get('issuedby') || '').toUpperCase(); return by && by !== o ? '!product' : PRODUCT(t, o, has); }],
  [/wrh\/TextProduct\?product=(\w{3})(\w*)/i, (m, o, has) => (has.has(m[1].toUpperCase()) ? '/wrh/TextProduct?product=' + (m[1] + (m[2] || o)).toUpperCase() : '!product')],
  [/(crh\/outlooks|product=HWO)/i, (m, o, has) => (has.has('HWO') ? PRODUCT('HWO', o, has) : '!product')],
  [/lsrmap\.html/i, (m, o, has) => PRODUCT('LSR', o, has)],
  [/weather\.gov\/briefing/i, '/briefing'], [/weather\.gov\/forecastmaps/i, '/forecast/graphical'], [/^https?:\/\/(www\.)?weather\.gov\/?$/, '/'],
  [/wrh\/hazards\?.*(\bobs=true|tab=observation)/i, '/current?office={o}'], [/wrh\.noaa\.gov\/map/i, '/current?office={o}'], [/wrh\/hazards\?/i, '/alerts?office={o}'],
  [/wrh\/timeseries\?site=(\w+)/i, (m, o, has, seen) => (seen.has(m[1].toUpperCase()) ? '/places/' + seen.get(m[1].toUpperCase()) + '/history' : '!station')],
  [/wrh\/climate\?wfo=|climate\/(index|xmacis|local_data)\.php\?wfo=/i, '/past?office={o}'], [/weather\.gov\/(wrh\/)?climate\/?$/i, '/past'],
  [/wrh\/fire\?wfo=/i, '/forecast/fire?office={o}'], [/weather\.gov\/winter\?sid=/i, '/forecast/winter'], [/gridpoint\.php/i, '/places/{point}/graph'],
  [/(wcatwc\.arh\.noaa|www\.tsunami|\/\/tsunami)\.gov/i, '/forecast/tsunami'], [/radar\.weather\.gov\/?.*(ridge\/standard\/CONUS|region\/conus|station\/conus|national)/i, '/radar'], [/radar\.weather\.gov|weather\.gov\/radarliteloop/i, '/radar?office={o}'], [/weather\.gov\/(radar|radar_lite)\/?$/i, '/radar'],
  [/^https?:\/\/(www\.)?(digital|graphical)\.weather\.gov\/?$/i, '/forecast/graphical'], [/graphical\.weather\.gov|digital\.(mdl\.nws\.noaa|weather)\.gov/i, '/forecast/graphical?office={o}'], [/product_types\.php/i, '/products?office={o}'],
  [/water\.noaa\.gov\/(#.*)?precip|water\.noaa\.gov\/#.*precip/i, '/current/precipitation'], [/water\.(noaa|weather)\.gov.*(wfo|office)[\/=]/i, '/forecast/rivers?office={o}'], [/water\.(noaa|weather)\.gov/i, '/forecast/rivers'],
  [/nationalfloodoutlook/i, '/forecast/rivers'], [/excessive_rainfall/i, '/forecast/rainfall'], [/wpc\.ncep\.noaa\.gov\/medr/i, '/forecast/long-range'], [/wpc\.ncep\.noaa\.gov\/basicwx/i, '/forecast/chart'],
  [/wpc\.ncep\.noaa\.gov\/heatrisk/i, '/not-available/heat-risk'], [/wssi/i, '/not-available/storm-severity'], [/wpc\.ncep\.noaa\.gov\/Prob_Precip/i, '!map'], [/wpc\.ncep\.noaa\.gov/i, '/forecast/chart'],
  [/predictions\/threats/i, '/not-available/hazards-outlooks'], [/sdo_summary|droughtmonitor\.unl\.edu|(www\.)?drought\.gov/i, '/forecast/drought'], [/cpc\.ncep\.noaa\.gov/i, '/forecast/climate'],
  [/spc\.noaa\.gov\/products\/wwa/i, '/alerts'], [/spc\.noaa\.gov.*fire/i, '/forecast/fire?office={o}'], [/spc\.noaa\.gov/i, '/forecast/severe'], [/nhc\.noaa\.gov|srh\/tropical/i, '/forecast/hurricanes'], [/swpc\.noaa\.gov/i, '/forecast/space'],
  [/mag\.ncep\.noaa\.gov/i, '/not-available/model-charts'], [/aviationweather\.gov\/metar/i, '/current?office={o}'], [/aviationweather\.gov/i, '/forecast/aviation'],
  [/star\.nesdis\.noaa\.gov.*(wfo=|sector=)|GOES16\/ABI\/SECTOR/i, '/satellite?office={o}'], [/star\.nesdis\.noaa\.gov|goes\.noaa\.gov|weather\.gov\/satellite/i, '/satellite'], [/weather\.rap\.ucar\.edu\/upper|\w{3}_sounding/i, '/current/upper-air'], [/ndbc\.noaa\.gov/i, '/current/marine'], [/weather\.gov\/news\/?$/i, '/news'],
  [/crh\/pqpf|erh\/ghwo|\/ghwo\?|crh\/snowfall|snowmap\.html|icemap\.html|erh\/coastalflood|wrh\/travel|wrh\/wxtable|crh\/hazardmap|\/pnsmap|weather\.gov\/source\//i, '!map'], [/weather\.gov\/translate|lox\/snooper/i, '!program'],
  [/^mailto:|sasr|stormreport|SubmitStormReport|ReportSevereWeather|skywarn-report|storm-?report/i, '!form'], [/\.(pdf|docx?|png|jpe?g|gif|kml|xlsx?)(\?|$)/i, '!file'],
];
// A page of the office's own on weather.gov that shows what a page of Rainshadow shows for it: by the end of its address.
const LOCAL = [[/^(aviation|avndashboard|aviation_main|avn)$/i, '/forecast/aviation?office={o}'], [/^(marine|Marine_\w+)$/i, '/forecast/marine?office={o}'], [/^(fire|fireweather|firewx|firewxbrief|fire2)$/i, '/forecast/fire?office={o}'],
  [/^(tropical|hurricane)$/i, '/forecast/hurricanes'], [/^(satellite|quick_satellite|SatelliteViewer)$/i, '/satellite?office={o}'], [/^(observations|obs|hrr|localobs|obs_and_climate)$/i, '/current?office={o}'], [/^(products|forecasts?|ProductIndex)$/i, '/products?office={o}'], [/^forecastgraphics$/i, '/forecast/graphical?office={o}'], [/^(cliplot|WeatherStats)$/i, '/past?office={o}'],
  [/^(river|rivers|hydro|hydrology)$/i, '/forecast/rivers?office={o}'], [/^(climate|local_climate)$/i, '/past?office={o}'], [/^(drought|DroughtInformationStatement#?|drought_info)$/i, '/forecast/drought'], [/^(hazards|hazardSummary)$/i, '/alerts?office={o}'], [/^radar$/i, '/radar?office={o}'], [/^allhazards\w+$/i, '/products?office={o}']];
// The same by the entry's words, where the address says nothing.
const NAMED = [[/^Aviation$/, '/forecast/aviation?office={o}'], [/^Text Products$/, '/products?office={o}']];
const coast = has => has.has('CWF') || has.has('NSH');

// The pages of weather.gov that are carried, by their address in small letters.
const carried = new Map([...fs.readFileSync(path.join(ROOT, 'gui/www/site/index.js'), 'utf8').matchAll(/"(\/[^"]*)":\["/g)].map(m => [m[1].toLowerCase(), m[1]]));

function lead(label, href, office, has, seen) {
  const url = new URL(href.trim(), `https://www.weather.gov/${office.toLowerCase()}/`), text = url.href, low = office.toLowerCase();
  const own = new RegExp('^https?://(www\\.)?weather\\.gov/' + low + '/(.+?)/?$', 'i').exec(text.replace(/[?#].*$/, '')), page = /^(www\.)?weather\.gov$/.test(url.host) && !url.search && carried.get(url.pathname.toLowerCase().replace(/\/$/, ''));
  let to = page || null;
  if (!to) for (const [re, page] of RULES) { const m = re.exec(text); if (m) { to = typeof page === 'function' ? page(m, office, has, seen) : page; break; } }
  if (!to && own) to = LOCAL.find(([re]) => re.test(own[2]))?.[1];
  if (!to && /weather\.gov$/.test(url.host)) to = NAMED.find(([re]) => re.test(label))?.[1];
  if (to === '/forecast/marine?office={o}' && !coast(has)) to = '!own';
  if (/^\/forecast\/fire\?/.test(to || '') && !has.has('FWF')) to = '!product';
  if (!to) to = /(^|\.)weather\.gov$/.test(url.host) ? '!own' : '!site';
  if (to[0] !== '!') return [label, to.replace('{o}', office)];
  return [label, '/not-available/site?address=' + encodeURIComponent((url.host + url.pathname).replace(/\/$/, '').slice(0, 180)) + (to === '!form' ? '&kind=form' : to === '!map' && /weather\.gov$/.test(url.host) ? '&kind=map' : ''), to.slice(1)];
}

// ---- reading a menu ------------------------------------------------------------------------------------------------------
const words = t => t.replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&#0?39;|&rsquo;/g, '’').replace(/&nbsp;/g, ' ').replace(/&quot;/g, '"').replace(/&ntilde;/g, 'ñ').replace(/'/g, '’').replace(/\s+/g, ' ').trim();
function menus(html) {
  const nav = html.slice(html.indexOf('id="subMenuNav"')), out = [];
  const heads = [...nav.matchAll(/<div class="subMenuNavList[^"]*">\s*<a[^>]*>([\s\S]*?)<\/a>\s*<\/div>/g)];
  heads.forEach((h, i) => {
    const part = nav.slice(h.index + h[0].length, heads[i + 1]?.index ?? undefined), sub = /<div class="sub">([\s\S]*?)<\/ul>/.exec(part);
    out.push([words(h[1]), sub ? [...sub[1].matchAll(/<a\s[^>]*?href="([^"]*)"[^>]*>([\s\S]*?)<\/a>/g)].map(a => [words(a[2]), a[1].replace(/&amp;/g, '&')]) : []]);
  });
  return out;
}

// The arrows beside the office's map: direction -> [office, name]; a direction without a neighbor is left out.
function around(html) {
  const out = {};
  for (const m of html.matchAll(/<div class="wwamap-arrow">([\s\S]*?)<\/div>/g)) {
    const at = /wwamap\/(\w+)\.gif/.exec(m[1])[1], to = /href="[^"]*\/(\w{3})\/?"/.exec(m[1]), name = /title="([^"]*)"/.exec(m[1]);
    if (to && to[1] !== 'nws') out[at] = [to[1].toUpperCase(), words(name[1]).replace(/^(National Weather Service|NWS) /, '')];
  }
  return out;
}

// The tiles at the foot of the office's page: [name, address, why it is not available here, the site's picture]. A picture
// that the office draws anew all day is left out: the App draws its own there, from its records.
const DAILY = /wxstory|graphicast|graphidss|\/products\/|ghwo|cliplot|StormTotal|latest|climate_K|co_airquality/i;
// Emblems, other companies' marks and another owner's map stay out as well.
const THEIRS = /^(logo-spn|skywarn|social-big|stayconnected|em1|drought)-/i;
function tiles(html, office, has, stations, held, used) {
  const part = html.slice(html.indexOf('mod-image-tiles"')), out = [];
  for (const m of part.matchAll(/<div class="one-sixth-first">\s*<a[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/g)) {
    const name = words(m[2]), src = /<img[^>]*src="([^"]+)"/.exec(m[2])?.[1]; if (!name || !src || /Follow us on/.test(name)) continue;
    const [label, to, why] = lead(name, m[1].replace(/&amp;/g, '&'), office, has, stations), url = new URL(src, 'https://www.weather.gov/');
    const found = url.host === 'www.weather.gov' && !DAILY.test(url.pathname) ? held[url.href] : null, pic = found && !THEIRS.test(found.file) ? found : null; if (pic) used.set(pic.file, { url: url.href, ...pic });
    out.push([label, to, why ?? 0, pic ? pic.file : 0]);
  }
  return out;
}
// Where the office can be followed, from the row at the foot of its page: [site, address].
const follow = html => [...html.matchAll(/<a[^>]*href="([^"]+)"[^>]*>\s*<img[^>]*alt="Follow us on (\w+)"/g)].map(m => [m[2], decodeURIComponent(m[1].replace(/&amp;/g, '&')).replace(/^.*nwsexit\.php\?url=/, '').replace(/^https?:\/\//, '').replace(/\/$/, '')]);

function build(raw) {
  const dir = path.join(raw, 'r9/site'), pages = JSON.parse(fs.readFileSync(path.join(dir, 'offices.json'), 'utf8')).pages, out = {}, used = new Map(), { types, stations } = held();
  const kept = fs.existsSync(path.join(dir, 'pictures-offices.json')) ? JSON.parse(fs.readFileSync(path.join(dir, 'pictures-offices.json'), 'utf8')).pictures : {};
  for (const [p, page] of Object.entries(pages).sort()) {
    const office = p.replace(/\//g, '').toUpperCase(), has = types[office] ?? new Set();
    out[office] = { menus: menus(page.html).map(([name, rows]) => [name, rows.map(([label, href]) => lead(label, href, office, has, stations))]), around: around(page.html), follow: follow(page.html), tiles: tiles(page.html, office, has, stations, kept, used) };
  }
  const text = '// The drop-down menus of the forecast offices and the neighbors beside their maps, as weather.gov had them on December 31, 2026: made by dev/offices.cjs.\n// menus: [menu, [[entry, address, why it is not available here]]]; {point} stands for the first forecast point of the office.\nexport default {\n'
    + Object.entries(out).map(([o, x]) => JSON.stringify(o) + ':{"around":' + JSON.stringify(x.around) + ',"follow":' + JSON.stringify(x.follow) + ',"tiles":' + JSON.stringify(x.tiles) + ',"menus":[\n' + x.menus.map(([n, rows]) => ' [' + JSON.stringify(n) + ',[' + rows.map(r => JSON.stringify(r)).join(',') + ']]').join(',\n') + ']}').join(',\n') + '};\n';
  const list = [...used].sort((a, b) => (a[0] < b[0] ? -1 : 1)), pictures = new Map(list.map(([file]) => [file, fs.readFileSync(path.join(dir, 'pictures', file))]));
  const credits = JSON.stringify({ schema: 'rainshadow.picture-credits.v2', files: list.map(([file, p]) => ({ file: 'img/offices/' + file, source: p.url, source_sha256: p.sha256, author: 'National Weather Service (weather.gov)', licence: 'Public domain (a work of the U.S. federal government)', changes: 'converted to WebP' + (p.w < p.w0 ? ' and scaled from ' + p.w0 + ' to ' + p.w + ' pixels wide' : ''), sha256: crypto.createHash('sha256').update(pictures.get(file)).digest('hex') })) }, null, 1) + '\n';
  return { text, pictures, credits };
}

const raw = arg('--raw');
if (!raw) { console.error('usage: node dev/offices.cjs --raw DIR [--check]'); process.exit(2); }
const { text, pictures, credits } = build(raw), files = new Map([...pictures, ...(pictures.size ? [['credits.json', Buffer.from(credits)]] : [])]);
if (argv.includes('--check')) {
  const bad = [...(fs.existsSync(FILE) && fs.readFileSync(FILE, 'utf8') === text ? [] : ['info/office-menus.js']), ...[...files].filter(([f, b]) => !fs.existsSync(path.join(PICS, f)) || !fs.readFileSync(path.join(PICS, f)).equals(b)).map(([f]) => 'img/offices/' + f)];
  console.log(bad.length ? 'gui/www differs from the raw pages: ' + bad.join(', ') : 'gui/www/info/office-menus.js and ' + pictures.size + ' pictures match.'); process.exit(bad.length ? 1 : 0);
}
fs.writeFileSync(FILE, text); fs.rmSync(PICS, { recursive: true, force: true }); if (files.size) fs.mkdirSync(PICS, { recursive: true }); for (const [f, b] of files) fs.writeFileSync(path.join(PICS, f), b);
const all = [...text.replace(/"tiles":.*?,"menus"/g, '"menus"').matchAll(/\["(?:[^"\\]|\\.)*","\/(?:[^"\\]|\\.)*"(,"\w+")?\]/g)];
console.log(all.length + ' entries of 14 offices, ' + all.filter(m => !m[1]).length + ' with a page here');
