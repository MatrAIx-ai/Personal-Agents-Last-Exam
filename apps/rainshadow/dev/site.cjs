#!/usr/bin/env node
'use strict';
// Authoring-time script, never run by the App or the host.
//   node dev/site.cjs --raw DIR --playwright DIR [--chrome PATH] [--hidden] [--check]
//       write gui/www/site/ and gui/www/img/site/ from the pages of weather.gov kept under DIR/r9/site (dev/packs.cjs puts
//       the pages and their pictures into files by section); with --only /path one page is made and printed
//
// The pages behind weather.gov's Safety, Information, Education and About, with its text and its pictures, as they were on
// 30 December 2026. They are works of the U.S. National Weather Service in the public domain. A page is kept as a small
// tree: its elements, their words, and of their looks only what differs from a browser's own (read from the page laid out
// with its own style sheets in Chromium, at authoring time). No markup, script or style sheet of the site is carried.
//
// A link to another carried page or to a page that Rainshadow has itself opens it; any other link opens a page of the App
// that names the address and says that it is not available here. The controls of a page go on working: tabs, folds, picture
// windows, slide shows, tables that sort, a field that filters a list, the place and site searches. A field of any other
// form keeps its place and says that nothing is sent; so do a player, and a list or a map that a script of the page fills.
// Left out: the strip with the site's news of the day (the App shows its own clock's); pages about private persons
// (survivors' stories, staff portraits, lists of volunteers and of contacts); pages of the weather of the day they are
// opened; and the emblems and logos of the agencies and of others, where a picture is nothing else.
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto'), { pack } = require('./packs.cjs');
const ROOT = path.resolve(__dirname, '..'), WWW = path.join(ROOT, 'gui/www'), OUT = path.join(WWW, 'site'), PICS = path.join(WWW, 'img/site');
const argv = process.argv.slice(2), arg = n => { const i = argv.indexOf(n); return i < 0 ? null : argv[i + 1]; };

// ---- which pages ---------------------------------------------------------------------------------------------------------
const PERSONS = [/^\/careers\/(?!(meteorology|hydrology|physical-science|tech|hiring-tip-tricks|support)$)./, /survivor/, /^\/organization\/(?!afs$)./, /^\/wrn\/(current-ambassadors|ambassador_recognition|success-stories|success-stories-archive)$/, /^\/marine\/blog$/,
  /^\/people(\/|$)/, /^\/biographies$/, /\/(IAO_staff|itic_staff|itp_hawaii_alumni|awips_noaaport_techcontacts)$/, /^\/itic-car\/staff$/, /^\/spotterguide\/myFO$/, /^\/(iscs|nwws|emwin)\/contacts$/i];
// Pages that show the weather of the day they are opened: charts, pictures and reports with their own times.
const TODAY = [/^\/(aawu|vaac)(\/|$)/];
// A forecast office's own front page that a link of the national pages opens.
const OFFICE = [/^\/ict$/];
// Pages the App has of its own, on its own records: the front page, the current conditions, the search.
const OWN = new Set(['/', '/search', '/wrh/climate', '/marine/point', '/disclaimer', '/privacy', '/credits', '/glossary', '/current', '/winter', '/nws', '/climate']);
// Pages whose pictures the site draws anew all day: the App draws the same in the same places, from its own records.
const DRAWN = {
  '/forecastmaps': [[/national_forecast\.jpg/, { what: 'chart' }], [/92f_sm/, { what: 'chart', hours: 12 }], [/90fbw_sm/, { what: 'surface' }], [/MaxT1_conus/, { what: 'high' }], [/Wx4_conus/, { what: 'weather' }], [/WindSpd4_conus/, { what: 'wind' }], [/PoP121_conus/, { what: 'pop' }], [/QPF2_conus|fill_94qwbg/, { what: 'amount' }], [/Sky4_conus/, { what: 'sky' }]],
  '/briefing': [[/noaad1\.png/, { what: 'chart', hours: 12 }], [/noaad2\.png/, { what: 'chart', hours: 36 }], [/outlook\/day1otlk/, { what: 'words', type: 'SWODY1' }], [/outlook\/day2otlk/, { what: 'words', type: 'SWODY2' }], [/outlook\/day3otlk/, { what: 'words', type: 'SWODY3' }],
    [/94ewbg/, { what: 'words', type: 'QPFERD', part: 'Day 1' }], [/98ewbg/, { what: 'words', type: 'QPFERD', part: 'Day 2' }], [/99ewbg/, { what: 'words', type: 'QPFERD', part: 'Day 3' }], [/two_atl/, { what: 'words', type: 'TWOAT' }], [/two_pac/, { what: 'words', type: 'TWOEP' }],
    [/day1otlk_fire/, { what: 'words', type: 'FWDDY1' }], [/day2otlk_fire/, { what: 'words', type: 'FWDDY2' }], [/day38otlk_fire/, { what: 'words', type: 'FWDD38' }], [/current_usdm/, { what: 'drought' }], [/off15_/, { what: 'words', type: 'PMD30D' }]],
  '/satellite': [[/CONUS\/13\/1250x750/, { what: 'satellite', ratio: 500 / 1167 }]],
};
// Pictures of the site itself that show the day they were read.
const OF_THE_DAY = /images\/owp\/FHO\//;
// Lists by date: an item stands on the page from its own date on, by the clock of the App.
const DATED = { '/news': 'news', '/notification': 'notices' };
// Lists and tables that a script of the page writes from a file of the site: their place stays, and says so.
const FILLED = { '/emwin': '#emwin_home_notices', '/iscs': '#iscs_home_notices', '/nwws': '#nwws_home_notices', '/pca/sites': '#wfo_list', '/iscs/FAQ': '#iscs_faq_content', '/iscs/drg': '#recent>div, #drg_data>div', '/nwr/outages': '#detail, #notices>ol',
  '/nwr/stations': '#state_stations', '/nwr/station_search': '#xmitters', '/nwr/county_coverage': '#individual_counties', '/gis/cloudgiswebservices': '#GISLinks .linkTable',
  '/nwr/wfo_nwr': '#Southern_list, #Central_list, #Eastern_list, #Pacific_list, #Alaska_list, #Western_list' };
// Pages that are small programs with a header of their own.
const SCRIPTED = new Set(['/translate/infographics.html', '/greatlakes']);
// Why a page of the site is not carried, or null.
const left = p => (SCRIPTED.has(p) ? 'script' : PERSONS.some(re => re.test(p)) ? 'persons' : TODAY.some(re => re.test(p)) ? 'today' : OFFICE.some(re => re.test(p)) ? 'office' : null);
const LONGEST = 400000;
// The App's address of a page: the site's own, without the ending of a file, which the App's host would look for on disk.
const address = p => p.replace(/\.(s?html?|php)$/i, '');
// Another site's or section's address and the App's page for the same thing.
const HERE = [
  [/^(www\.)?weather\.gov\/current\/?$/, '/current'], [/^(www\.)?weather\.gov\/winter\/?$/, '/forecast/winter'],
  [/^(www\.)?weather\.gov\/?(nws\/?)?$/, '/'], [/^(www\.)?weather\.gov\/(alerts|alerts-beta)/, '/alerts'], [/^(www\.)?weather\.gov\/os\/notification\/?$/, '/notification'],
  [/^(www\.)?weather\.gov\/(disclaimer|privacy)/, m => '/about/' + m[2]], [/^(www\.)?weather\.gov\/credits/, '/about/rainshadow'], [/^(www\.)?weather\.gov\/glossary/, '/about/glossary'], [/^(www\.)?noaa\.gov\/jetstream\/?$/, '/education/jetstream'],
  [/^(www\.)?weather\.gov\/search/, '/find'], [/^(www\.)?weather\.gov\/(wrh\/)?climate.*/, '/past'], [/^(www\.)?weather\.gov\/marine\/point/, '/forecast/marine'],
  [/^(www\.)?weather\.gov\/(mtr|bou|sew|lox|psr|fwd|lot|okx|lwx|mfl|hgx|phi|ewx|sgx)\/?$/i, m => '/' + m[2].toLowerCase()],
  [/^forecast\.weather\.gov\/?$/, '/'], [/^forecast\.weather\.gov\/glossary/, '/about/glossary'], [/^forecast\.weather\.gov\/(product|stations)/, '/products'], [/^forecast\.weather\.gov\//, '/'], [/^(w1|w2)\.weather\.gov\/glossary/, '/about/glossary'], [/^alerts(-v2)?\.weather\.gov/, '/alerts'],
  [/^radar\.weather\.gov/, '/radar'], [/^(www\.)?(water|water\.weather)\.(noaa\.)?gov|^water\.weather\.gov/, '/forecast/rivers'], [/^(www\.)?nhc\.noaa\.gov\/?$/, '/forecast/hurricanes'], [/^(www\.)?spc\.noaa\.gov\/?$/, '/forecast/severe'], [/^(www\.)?spc\.(ncep\.)?noaa\.gov\/products\/(outlook|fire_wx)/, m => (/fire/.test(m[0]) ? '/forecast/fire' : '/forecast/severe')],
  [/^(www\.)?wpc\.ncep\.noaa\.gov\/?$/, '/forecast/chart'], [/^(www\.)?cpc\.ncep\.noaa\.gov\/?$/, '/forecast/climate'], [/^(www\.)?swpc\.noaa\.gov\/?$/, '/forecast/space'], [/^(www\.)?aviationweather\.gov\/?$/, '/forecast/aviation'], [/^airquality\.weather\.gov/, '/air'], [/^digital\.weather\.gov/, '/forecast/graphical'], [/^graphical\.weather\.gov/, '/forecast/graphical'],
  [/^(www\.)?(tsunami|wcatwc\.arh\.noaa)\.gov\/?$/, '/forecast/tsunami'], [/^(www\.)?drought\.gov\/?$/, '/forecast/drought'], [/^(www\.)?goes\.noaa\.gov|^(www\.)?star\.nesdis\.noaa\.gov\/goes/i, '/satellite'], [/^ocean\.weather\.gov\/?$/, '/forecast/marine'],
];
// The maps and charts of the centers, by the whole of their address.
const ELEMENT = { T: 'high', Wx: 'weather', WindSpd: 'wind', PoP12: 'pop', QPF: 'amount', Sky: 'sky' };
const HELD = ['MTR', 'BOU', 'SEW', 'LOX', 'PSR', 'FWD', 'LOT', 'OKX', 'LWX', 'MFL', 'HGX', 'PHI', 'EWX', 'SGX'];
const WHOLE = [
  [/^(forecast|www|w1)\.weather\.gov\/glossary(\/index)?(\.php)?\/?\?.*?\b(word|letter)=([^&]+)/i, m => '/about/glossary?' + m[4].toLowerCase() + '=' + encodeURIComponent(decodeURIComponent(m[5].replace(/\+/g, ' ')))],
  [/^forecast\.weather\.gov\/wwamap\/wwatxtget\.php\?cwa=usa&wwa=([^&]+)/i, m => (/^all$/i.test(m[1]) ? '/alerts' : '/alerts?event=' + encodeURIComponent(decodeURIComponent(m[1].replace(/\+/g, ' '))))],
  [/^radar\.weather\.gov\/station\/(k[a-z]{3})\/standard/i, m => '/radar?station=' + m[1].toUpperCase()],
  [/^forecast\.weather\.gov\/product\.php\?(.*)/i, m => { const q = new URLSearchParams(m[1]), o = (q.get('issuedby') || q.get('site') || '').toUpperCase(), t = (q.get('product') || '').toUpperCase(); return HELD.includes(o) && /^[A-Z0-9]{3}$/.test(t) ? '/products?office=' + o + '&type=' + t : '/products'; }],
  [/^graphical\.weather\.gov\/sectors\/conus\.php\?element=(\w+)/, m => '/forecast/graphical' + (ELEMENT[m[1]] ? '?show=' + ELEMENT[m[1]] : '')], [/^graphical\.weather\.gov\/sectors\/(aktrimmed|hawaii|guam|puertorico)/, '/not-available/outlying'],
  [/^(www\.)?wpc\.ncep\.noaa\.gov\/basicwx\/(92|94|96|98)f\.gif/, m => '/forecast/chart?hours=' + { 92: 12, 94: 24, 96: 36, 98: 48 }[m[2]]], [/^(www\.)?wpc\.ncep\.noaa\.gov\/(basicwx\/basicwx|\/?noaa\/noaa\.gif|html\/fntcodes2)/, '/forecast/chart'],
  [/^(www\.)?wpc\.ncep\.noaa\.gov\/national_forecast\/natfcst\.php(\?day=2)?/, m => '/forecast/chart' + (m[2] ? '?hours=36' : '')], [/^(www\.)?wpc\.ncep\.noaa\.gov\/threats/, '/not-available/hazards-outlooks'], [/^(www\.)?cpc\.ncep\.noaa\.gov\/products\/predictions\/30day/, '/forecast/climate'], [/^(www\.)?spaceweather\.gov/, '/forecast/space'],
  [/^(www\.)?wpc\.ncep\.noaa\.gov\/medr\//, '/forecast/long-range'], [/^(www\.)?wpc\.ncep\.noaa\.gov\/qpf\/(excessive|ero)/, '/forecast/rainfall'], [/^(www\.)?wpc\.ncep\.noaa\.gov\/qpf\//, '/forecast/graphical?show=amount'], [/^(www\.)?wpc\.ncep\.noaa\.gov\/(sfc\/|html\/sfc)/, '/current/surface'],
  [/^(www\.)?wpc\.ncep\.noaa\.gov\/discussions\/hpcdiscussions\.php\?disc=(pmdspd|pmdepd)/, m => (m[2] === 'pmdspd' ? '/products?type=PMDSPD' : '/products?type=PMDEPD')], [/^(www\.)?wpc\.ncep\.noaa\.gov\/heatrisk/, '/not-available/heat-risk'], [/^(www\.)?wpc\.ncep\.noaa\.gov\/wwd\/wssi/, '/not-available/storm-severity'],
  [/^(www\.)?cpc\.ncep\.noaa\.gov\/products\/predictions\/(610day|814day)/, '/forecast/long-range?day=6-14'], [/^(www\.)?cpc\.ncep\.noaa\.gov\/products\/predictions\/threats/, '/not-available/hazards-outlooks'], [/^(www\.)?cpc\.ncep\.noaa\.gov\/products\/predictions\/long_range/, '/forecast/climate?day=season'],
  [/^droughtmonitor\.unl\.edu/, '/forecast/drought'], [/^aviationweather\.gov\/gfa/, '/forecast/aviation'],
  [/^forecast\.weather\.gov\/product_sites\.php\?.*product=FWF/, '/forecast/fire'], [/^forecast\.weather\.gov\/product_sites\.php\?.*product=RFW/, '/alerts?event=Red%20Flag%20Warning'],
];
// The file server's text products of an office, and its forecast of one marine zone.
HERE.push([/^tgftp\.nws\.noaa\.gov\/data\/raw\/\w\w\/\w+\.\w{4}\.(\w{3})\.(mtr|bou|sew|lox|psr|fwd|lot|okx|lwx|mfl|hgx|phi|ewx|sgx)\.txt$/i, m => '/products?office=' + m[2].toUpperCase() + '&type=' + m[1].toUpperCase()],
  [/^tgftp\.nws\.noaa\.gov\/data\/forecasts\/marine\/\w+\/\w\w\/(\w{3}\d{3})\.txt$/i, m => '/forecast/marine?zone=' + m[1].toUpperCase()]);
const LOGO = /(logo(?!-the-front)|seal|emblem|nws_brand|noaa_brand|^skywarn-[0-9a-f]{6}|^cs-img04|^sky-5fd9f7|^allhazardsnwr|cocorahs-(?!sm)|170707-wrnambassadors-2d7df3|192703-emergency-intro|aviation-key-stakeholders|aware-sub-link|banner-whoweare|justanotherday|resource-img-201805-01|^usa-gov|^usda-|^doi-|va-img45|vd-img-01-)/i, KEEP_LOGO = /allhazards_logo_info|lightning-toolkits/;
// Whose emblem a picture is, for the box that keeps its place on the page where the site gives it no words.
const EMBLEMS = [[/usnic_logo/i, 'U.S. National Ice Center'], [/^skywarn|172907-skywarn|cs-img04|sky-5fd9f7/i, 'SKYWARN'], [/srd-logo/i, 'SKYWARN Recognition Day'], [/cocorahs/i, 'CoCoRaHS'], [/aviation-key/i, 'Partners in aviation weather'], [/aware-sub/i, 'Aware: subscribe or unsubscribe'], [/whoweare/i, 'Who We Are'], [/justanotherday/i, 'NOAA and the National Weather Service: weather.gov/heritage'], [/resource-img-201805/i, 'GOES-R'], [/usa-gov/i, 'USA.gov'], [/usda/i, 'USDA'], [/doi-/i, 'U.S. Department of the Interior'], [/va-img45|vd-img-01/i, 'National Weather Service'], [/^sr-logo|stormready/i, 'StormReady'], [/^trlogo/i, 'TsunamiReady'], [/cooperative-observer/i, 'Cooperative Observer'], [/wrn-logo300|amb-logo|wrnambassadors/i, 'Weather-Ready Nation Ambassador'], [/wrn-logo/i, 'Weather-Ready Nation'], [/nwrlogo|allhazardsnwr/i, 'NOAA Weather Radio All Hazards'], [/nthmp/i, 'National Tsunami Hazard Mitigation Program'], [/seeflash/i, 'See a Flash, Dash Inside!'], [/nsbc/i, 'Wear It: life jackets'], [/wea-logo|emergency-intro/i, 'Wireless Emergency Alerts'], [/aviationlogo/i, 'Aviation Weather Services'], [/usaid/i, 'USAID'], [/noaa/i, 'NOAA']];
// Pictures that show the staff one by one, and known persons.
const PORTRAIT = /careers\/banner|172607-careers|careers-01-|matt-hawk|260710-nws-anl|(portrait|headshot|bio[-_]|graham|mainelli|uccellini|survivor|knudsen)/i;
// Pictures whose figures belong to somebody else, or that show known athletes: what the box in their place says.
const OTHERS = [[/marktrail|172807-radio-e|dataresources-img-18-/i, 'Mark Trail'], [/(golf|mediate|singh|torii)-poster|siriposter/i, 'Lightning Kills, Play It Safe'], [/resource-img-22-/i, 'Monster Guard'], [/weather-gov-socialmedia2/i, 'Get social media updates from your local NWS office!']];
// The marks of other companies' sites beside a link to them: a mark of the App's own stands there.
const MARK = /^(x-5aa86f|facebook-|youtube-|twitter-|fb-2-|fb-5a6a74|instagram|ig-|bluesky)/i;
// The pictures of the last collection that are left out for the same reasons, listed one by one after a look at each.
const LISTED = require('./site-pictures.json'), sign = f => (/-([0-9a-f]{6})\.\w+$/.exec(f) ?? [])[1], listed = (lists, f) => Object.entries(lists).find(([, signs]) => signs.includes(sign(f)))?.[0];
const isEmblem = f => LOGO.test(f) || !!listed(LISTED.emblems, f), emblemOf = f => listed(LISTED.emblems, f) ?? EMBLEMS.find(([re]) => re.test(f))?.[1];
const isPortrait = f => PORTRAIT.test(f) || LISTED.persons.includes(sign(f)), othersOf = f => listed(LISTED.others, f) ?? OTHERS.find(([re]) => re.test(f))?.[1];

const sha = b => crypto.createHash('sha256').update(b).digest('hex');

// ---- reading a laid-out page (runs in Chromium) ----------------------------------------------------------------------------
function read({ html, css, menus, dated, filled }) {
  document.open(); document.write('<!doctype html><html><head><base href="https://www.weather.gov/"></head><body></body></html>'); document.close();
  const plain = document.createElement('iframe'); plain.style.width = '960px'; document.body.append(plain);
  const bare = plain.contentDocument; bare.open(); bare.write('<!doctype html><html><head></head><body></body></html>'); bare.close();
  for (const text of css) { const s = document.createElement('style'); s.textContent = text.replace(/url\([^)]*\)/g, 'none').replace(/@import[^;]+;/g, ''); document.head.append(s); }
  const still = document.createElement('style'); still.textContent = '*{transition:none!important;animation:none!important}'; document.head.append(still);
  const outer = document.createElement('div'); outer.className = 'center'; outer.style.width = '960px';
  const root = document.createElement('div'); root.className = 'center-content'; root.innerHTML = html.replace(/<(\/?)(iframe|video|audio|object|embed)\b/gi, '<$1x-$2'); outer.append(root); document.body.append(outer);
  // The bar and the list of links that a script of the page puts in.
  for (const { id, items } of menus) {
    const box = root.querySelector('#' + id); if (!box) continue; box.replaceChildren();
    for (const [text, href] of items) { const a = document.createElement('a'); a.href = href; a.textContent = text; if (id === 'hmenu') { const d = document.createElement('div'); d.className = 'newmenu'; d.append(a); box.append(d); } else box.append(a); }
  }
  const OWN = ['display', 'float', 'clear', 'position', 'width', 'max-width', 'min-width', 'height', 'min-height', 'margin-top', 'margin-right', 'margin-bottom', 'margin-left', 'padding-top', 'padding-right', 'padding-bottom', 'padding-left',
    'border-top-width', 'border-right-width', 'border-bottom-width', 'border-left-width', 'border-top-style', 'border-right-style', 'border-bottom-style', 'border-left-style', 'border-top-color', 'border-right-color', 'border-bottom-color', 'border-left-color',
    'border-top-left-radius', 'border-top-right-radius', 'border-bottom-left-radius', 'border-bottom-right-radius', 'background-color', 'vertical-align', 'box-sizing', 'flex-direction', 'flex-wrap', 'justify-content', 'align-items', 'flex-grow', 'flex-shrink', 'flex-basis', 'row-gap', 'column-gap', 'grid-template-columns', 'table-layout', 'overflow-x', 'overflow-y', 'text-decoration-line', 'opacity', 'top', 'left', 'right', 'bottom', 'z-index', 'column-count', 'transform', 'opacity', 'box-shadow', 'background-image', 'background-size', 'background-repeat', 'background-position-x', 'background-position-y'];
  const FROM = ['color', 'font-size', 'font-weight', 'font-style', 'line-height', 'text-align', 'text-transform', 'white-space', 'letter-spacing', 'text-indent', 'list-style-type', 'list-style-position', 'border-collapse', 'border-spacing', 'visibility'];
  const TAGS = new Set('div p span a img h1 h2 h3 h4 h5 h6 ul ol li dl dt dd table thead tbody tfoot tr td th caption colgroup col br hr strong b em i u sup sub small big blockquote pre code tt kbd figure figcaption section article aside header footer nav main address map area abbr cite q del ins s strike center font label fieldset legend button'.split(' '));
  const CONTROLS = new Set(['button', 'input', 'select', 'textarea']), TYPED = new Set(['pre', 'code', 'tt', 'kbd']), typed = map => /mono|courier|consolas|menlo|lucida console/i.test(value(map, 'font-family'));
  const value = (map, p) => { const v = map.get(p); return v === null ? '' : String(v); };
  const defaults = new Map();
  const standard = (tag, deep = 0) => {
    const key = deep ? tag + deep : tag;
    if (!defaults.has(key)) {
      const holder = bare.createElement('div'); let at = holder;
      for (const t of { li: ['ul'], tr: ['table', 'tbody'], td: ['table', 'tbody', 'tr'], th: ['table', 'tbody', 'tr'], tbody: ['table'], thead: ['table'], tfoot: ['table'], caption: ['table'], colgroup: ['table'], col: ['table', 'colgroup'], dt: ['dl'], dd: ['dl'], area: ['map'] }[tag] ?? Array.from({ length: 2 * deep }, (_, i) => (i % 2 ? 'li' : 'ul'))) { const n = bare.createElement(t); at.append(n); at = n; }
      const el = bare.createElement(tag); if (tag === 'a') el.href = 'https://example.com/'; at.append(el); bare.body.append(holder);
      const m = el.computedStyleMap(), up = at.computedStyleMap(), own = {}, from = {};
      for (const p of OWN) own[p] = value(m, p);
      for (const p of FROM) { const a = value(m, p), b = value(up, p); if (a !== b) from[p] = p === 'font-size' ? parseFloat(a) / parseFloat(b) : a; }
      // A browser shows typed text smaller only as long as no style sheet has touched it; the App's has.
      if (TYPED.has(tag)) from['font-size'] = 1; else if (CONTROLS.has(tag)) from['font-size'] = 0;
      defaults.set(key, { own, from }); holder.remove();
    }
    return defaults.get(key);
  };
  const styles = [''], index = new Map([['', 0]]), px = v => v.replace(/(\d+\.\d{2})\d+px/g, '$1px');
  const hidden = [];
  // What the site's scripts do with a page, read from its marks: a heading that opens a part ("+ Alt text", an accordion),
  // the pictures of a gallery that a small one opens or that take turns in a frame, the drop-downs of a section's menu.
  const opened = new Map(), mark = (el, what) => { const x = document.createElement('x-own'); x.dataset.what = what; el.replaceWith(x); };
  const search = root.querySelector('#forecast-lookup'), news = root.querySelector('#topnews'), mine = root.querySelector('#myfcst-widget');
  // A program with headlines of its own (marine) keeps them; the row where it can be followed is drawn by the App.
  const program = news?.querySelector('#localnews') ? '1' : '';
  for (const row of root.querySelectorAll('.communication-links')) {
    const x = document.createElement('x-own'); x.dataset.what = 'follow'; x.dataset.links = JSON.stringify([...row.querySelectorAll('a')].map(a => [a.textContent.replace(/\s+/g, ' ').trim(), a.getAttribute('href')]));
    const box = row.parentElement; [...box.children].every(c => c === row || !c.textContent.trim()) && box !== root ? box.replaceWith(x) : row.replaceWith(x);
  }
  if (search) { mark(search.closest('.one-sixth-first') ?? search, 'top'); if (program) root.querySelector('x-own[data-what="top"]').dataset.program = program; if (news) (news.closest('.five-sixth-last') ?? news).remove(); } else if (news) mark(news.closest('.five-sixth-last') ?? news, 'news');
  if (mine) mark(mine, 'customize');
  // The time at which the page was opened, which a script writes.
  const stamp = root.querySelector('#timestamp'); if (stamp && !stamp.textContent.trim()) mark(stamp, 'loaded');
  for (const a of root.querySelectorAll('a.toggle[id^="#"]')) { const d = root.querySelector('[id="' + CSS.escape(a.id.slice(1)) + '"]:not(a)'); if (d) { a.dataset.open = d.id; opened.set(d, 1); } }
  [...root.querySelectorAll('div.toggle')].forEach((d, i) => { if (opened.has(d) && i === 0 && d.style.display !== 'none') opened.set(d, 0); });
  [...root.querySelectorAll('#accordion')].forEach((box, b) => [...box.children].forEach((h, i) => { const d = h.nextElementSibling; if (!/^H[1-6]$/.test(h.tagName) || !d) return; d.id ||= 'part-' + b + '-' + i; h.dataset.open = d.id; h.dataset.bar = '1'; opened.set(d, 1); }));
  // A button that a picture and words fill, as a link with the button's own frame.
  const faced = (b, more = []) => { const c = getComputedStyle(b), a = document.createElement('a'); a.style.cssText = ['display', 'border', 'border-radius', 'box-shadow', 'padding', 'background-color', 'color', 'text-align', 'box-sizing', ...more].map(k => k + ':' + c.getPropertyValue(k)).join(';') + ';text-decoration:none'; a.append(...b.childNodes); return a; };
  for (const b of root.querySelectorAll('button[onclick*="location.href="]')) { const to = /location\.href\s*=\s*'([^']+)'/.exec(b.getAttribute('onclick')); if (to && b.querySelector('img')) { const a = faced(b); a.setAttribute('href', to[1]); b.replaceWith(a); } }
  // A button with a window of its own: the window's words open below it.
  [...root.querySelectorAll('button.myBtn_multi')].forEach((b, i) => {
    const w = b.parentElement.nextElementSibling; if (!w?.classList.contains('modal_multi')) return;
    const a = faced(b), d = document.createElement('div'); d.id = 'window-' + i; d.style.cssText = 'margin:8px 0 14px;padding:8px 14px;border:1px solid #0062a7;background:#f5f5f5;text-align:left';
    for (const x of w.querySelectorAll('.close')) x.remove(); for (const part of w.querySelectorAll('.modal-header, .modal-body')) d.append(...part.childNodes);
    a.dataset.open = d.id; b.replaceWith(a); w.replaceWith(d); opened.set(d, 1);
  });
  // A bar that opens the part after it, and a button that names the part it opens.
  [...root.querySelectorAll('button.accordion, button[data-div]')].forEach((b, i) => {
    const d = b.dataset.div ? root.querySelector('#' + CSS.escape(b.dataset.div)) : b.nextElementSibling; if (!d || (!b.dataset.div && !d.classList.contains('panel'))) return;
    const a = faced(b, ['width', 'margin', 'font-size', 'font-weight', 'line-height']); d.id ||= 'fold-' + i; a.dataset.open = d.id; opened.set(d, 1); b.replaceWith(a);
  });
  // The folds of Bootstrap, of which one opens and shuts the others; a label that opens the part after its box; a help window.
  for (const a of root.querySelectorAll('[data-toggle="collapse"]')) { const d = root.querySelector(a.dataset.target || a.getAttribute('href')); if (!d?.classList.contains('panel-collapse')) continue; a.dataset.open = d.id; if (a.dataset.parent) a.dataset.group = '1'; opened.set(d, d.classList.contains('in') ? 0 : 1); }
  for (const c of root.querySelectorAll('.collapsey input[type=checkbox][id]')) { const l = root.querySelector('label[for="' + c.id + '"]'), d = c.nextElementSibling; if (!l || !d) continue; d.id ||= 'part-' + c.id; l.dataset.open = d.id; opened.set(d, 1); c.checked = true; c.dataset.skip = '1'; }
  const help = root.querySelector('dialog#help'), ask = root.querySelector('#info_button');
  if (help && ask) { const d = document.createElement('div'); d.id = 'help'; d.style.cssText = 'margin:0 0 10px;padding:0 1rem 1rem;border:1px solid #69f;background:#fff'; for (const b of help.querySelectorAll('button')) b.remove(); d.append(...help.childNodes); help.remove(); ask.closest('table').before(d); ask.dataset.open = d.id; opened.set(d, 1); }
  for (const li of root.querySelectorAll('.tabs-menu>li')) {
    const a = li.querySelector('a[href^="#"]'), d = a && root.querySelector(a.getAttribute('href')); if (!d) continue;
    const c = getComputedStyle(a); a.style.cssText = ['color', 'text-decoration', 'padding', 'display', 'font-weight'].map(k => k + ':' + c.getPropertyValue(k)).join(';'); a.removeAttribute('href');
    li.dataset.tab = d.id; if (li.classList.contains('current')) li.dataset.first = '1'; li.classList.remove('current'); d.dataset.pane = '1'; opened.set(d, li.dataset.first ? 0 : 1);
  }
  // Forms that this site can answer: a place's forecast, the search of the site. A field that shows only the rows with its word.
  const wire = (field, button, what) => { if (field && button) { field.dataset.form = what; button.dataset.form = what; } };
  for (const f of root.querySelectorAll('form[action*="zipcity.php"]')) wire(f.querySelector('input[type=text]'), f.querySelector('[type=submit]') ?? f.closest('tr')?.querySelector('[type=submit]'), 'place');
  wire(root.querySelector('input#address.css-input'), root.querySelector('#gobuttonhere'), 'place');
  for (const f of root.querySelectorAll('form[action*="search.usa.gov"]')) { wire(f.querySelector('input[type=text]'), f.querySelector('[type=submit]'), 'site'); for (const r of f.querySelectorAll('input[type=radio]')) r.dataset.form = 'site'; }
  const rowsOf = root.querySelector('table#myTable'); if (rowsOf) for (const f of root.querySelectorAll('input[onkeyup="myFunction()"]')) f.dataset.filter = 'myTable';
  // A table that sorts by each of its heads, and the field above it; the numbers a style sheet puts before questions; two
  // pictures one over the other, with a bar between them.
  [...root.querySelectorAll('table.sortable')].forEach((t, i) => { t.id ||= 'sorted-' + i; [...(t.tHead?.rows[0]?.cells ?? [])].forEach((c, k) => { c.dataset.sort = k; c.append(' \u25b4\u25be'); }); const f = root.querySelector('input#searchInput'); if (f && !i) { f.dataset.filter = t.id; f.placeholder = f.value; } });
  [...root.querySelectorAll('*')].filter(e => /^counter\([\w-]+\) "\. "$/.test(getComputedStyle(e, '::before').content)).forEach((e, i) => e.prepend(i + 1 + '. '));
  for (const b of root.querySelectorAll('.comparison-container')) { const two = [...b.querySelectorAll('img')]; if (two.length !== 2) continue; const x = document.createElement('x-compare'); x.style.cssText = 'display:block;margin:' + getComputedStyle(b).margin; x.dataset.w = Math.round(b.getBoundingClientRect().width); x.dataset.h = Math.round(b.getBoundingClientRect().height); x.append(...two); b.replaceWith(x); }
  // Tabs: a button each for the parts of a row, or the n-th name for the n-th part. The first stands open.
  for (const b of root.querySelectorAll('button[onclick*="openCity"]')) { const d = root.querySelector('#' + /'(\w+)'/.exec(b.getAttribute('onclick'))[1]); if (!d) continue; const first = d === root.querySelector('.tabcontent'); b.dataset.tab = d.id; b.removeAttribute('id'); if (first) b.dataset.first = '1'; d.dataset.pane = '1'; opened.set(d, first ? 0 : 1); }
  for (const box of root.querySelectorAll('.c-tabs')) {
    const names = [...box.querySelectorAll('.c-tabs-nav__link')], panes = [...box.querySelectorAll('.c-tab')]; if (names.length < 2) continue;
    names.forEach((b, i) => { const d = panes[i]; if (!d) return; b.classList.remove('is-active'); d.id = 'tab-' + i; b.dataset.tab = d.id; if (!i) b.dataset.first = '1'; d.dataset.pane = '1'; opened.set(d, i ? 1 : 0); });
  }
  // The pictures of a window that a picture or a word of the page opens.
  for (const w of root.querySelectorAll('.modal[id]')) {
    const list = [...w.querySelectorAll('.modal-body img:not(.svg)')], from = root.querySelectorAll('[data-target="#' + w.id + '"], a[href="#' + w.id + '"]'); if (!list.length || !from.length) continue;
    const x = document.createElement('x-gallery'); x.dataset.id = w.id; x.append(...list); w.replaceWith(x); for (const a of from) a.dataset.gallery = w.id;
  }
  // What a script of the page writes.
  if (filled) for (const m of root.querySelectorAll(filled)) if (!m.textContent.trim()) { const x = document.createElement('x-iframe'); x.setAttribute('src', 'https://www.weather.gov/#own-list'); x.style.cssText = 'display:block;width:auto;height:auto'; m.replaceChildren(x); if (m.localName === 'ul' || m.localName === 'ol') { const d = document.createElement('div'); d.append(x); m.replaceWith(d); } }
  // A player or a frame keeps the size the page gives it.
  for (const f of root.querySelectorAll('x-iframe, x-video, x-audio, x-object, x-embed')) {
    const size = (k, none) => { const v = f.getAttribute(k); if (!f.style[k]) f.style[k] = v && /%$/.test(v) ? v : (parseFloat(v) || none) + 'px'; };
    if (!f.style.display) f.style.display = 'inline-block'; size('width', 300); size('height', f.localName === 'x-audio' ? 54 : 150);
  }
  // A map that a script of the page draws: its place, in its size.
  for (const m of root.querySelectorAll('#wfo_maps>div:not(#info)')) {
    const r = m.getBoundingClientRect(), x = document.createElement('x-iframe'); x.setAttribute('src', 'https://www.weather.gov/#own-map'); x.style.cssText = 'display:block;width:auto;height:' + Math.round(r.height - 50) + 'px'; m.style.height = 'auto'; m.append(x);
  }
  for (const m of root.querySelectorAll('#map, #beachForecastMap, #beachForecastMapOL, #marineMap')) {
    if (m.textContent.trim() || m.querySelector('img, x-iframe')) continue;
    const r = m.getBoundingClientRect(), x = document.createElement('x-iframe'); x.setAttribute('src', 'https://www.weather.gov/#own-map'); x.style.cssText = 'display:inline-block;width:' + Math.round(r.width) + 'px;height:' + Math.round(r.height) + 'px'; m.replaceWith(x);
  }
  // A question whose answer unfolds.
  // (Its list is styled for having such questions: that look is kept before they are taken apart.)
  for (const x of new Set([...root.querySelectorAll('li>details')].flatMap(q => [q.parentElement, q.parentElement.parentElement]))) { const c = getComputedStyle(x); x.style.cssText += ';' + ['margin', 'padding', 'list-style-type'].map(k => k + ':' + c.getPropertyValue(k)).join(';'); }
  [...root.querySelectorAll('details')].forEach((q, i) => {
    const head = q.querySelector(':scope>summary'); if (!head) return;
    // The margins of both states: what an open one adds stands inside the part that opens.
    const was = q.open, side = (e, k) => parseFloat(getComputedStyle(e)[k]) || 0; q.open = true; const under = side(head, 'marginBottom'), after = side(q, 'marginBottom'); q.open = false;
    const c = getComputedStyle(q), h = getComputedStyle(head), box = document.createElement('div'), a = document.createElement('a'), line = document.createElement('div'), d = document.createElement('div'); a.append(...head.childNodes);
    box.style.cssText = 'margin:' + c.margin + ';padding:' + c.padding; line.style.cssText = ['font-size', 'font-weight', 'line-height', 'text-indent', 'margin', 'padding'].map(k => k + ':' + h.getPropertyValue(k)).join(';');
    d.style.cssText = 'padding:' + Math.max(0, under - side(head, 'marginBottom')) + 'px 0 ' + Math.max(0, after - side(q, 'marginBottom')) + 'px'; line.append(a); head.remove();
    d.id = 'answer-' + i; d.append(...q.childNodes); a.dataset.open = d.id; a.dataset.mark = '1'; opened.set(d, was ? 0 : 1); box.append(line, d); q.replaceWith(box);
  });
  // Pictures that take turns in one frame.
  for (const b of root.querySelectorAll('#coin-slider, .carousel')) {
    const list = b.id === 'coin-slider' ? [...b.querySelectorAll('img')].map(i => { const a = i.closest('a[href]'); if (!a || !b.contains(a)) return i; const c = a.cloneNode(false); c.append(i); return c; }) : [...b.querySelectorAll('.carousel-inner > .item')];
    if (list.length < 2) continue;
    const x = document.createElement('x-turn'), first = list[0].localName === 'img' ? list[0] : list[0].querySelector('img') ?? list[0], r = first.getBoundingClientRect(); x.style.display = 'block'; x.dataset.w = Math.round(parseFloat(first.style?.width) || r.width); x.dataset.h = Math.round(parseFloat(first.style?.height) || r.height);
    for (const one of list) { const d = document.createElement('div'); if (one.classList.contains('item')) { one.className = ''; one.style.setProperty('display', 'block', 'important'); } d.append(one); x.append(d); }
    b.replaceWith(x);
  }
  // The items of a list by date, each with its date; the years of the news are parts that a button each shows.
  const MONTHS = 'JanFebMarAprMayJunJulAugSepOctNovDec', dayOf = (m, d, y) => { const k = MONTHS.indexOf(m.slice(0, 3)); return k < 0 ? null : y + '-' + String(k / 3 + 1).padStart(2, '0') + '-' + String(+d).padStart(2, '0'); };
  if (dated === 'news') {
    for (const p of root.querySelectorAll('.tabcontent p')) { const m = /^\s*([A-Z][a-z]{2,8})\.? (\d{1,2}), (20\d\d)/.exec(p.textContent.replace(/\u00a0/g, ' ')), day = m && dayOf(m[1], m[2], m[3]); if (day) (p.parentElement.classList.contains('tabcontent') ? p : p.parentElement).dataset.date = day; }
  }
  if (dated === 'notices') for (const ul of root.querySelectorAll('h2 ~ ul')) {
    let h = ul.previousElementSibling; while (h && h.tagName !== 'H2') h = h.previousElementSibling; const year = /(20\d\d)/.exec(h?.textContent ?? '')?.[1];
    if (year) for (const li of ul.children) { const m = /^\s*([A-Z][a-z]{2})[a-z]*\.? (\d{1,2})/.exec(li.textContent.replace(/\u00a0/g, ' ')), day = m && dayOf(m[1], m[2], year); if (day) li.dataset.date = day; }
  }
  // Tabs made of radio buttons: a label shows its part and hides the others.
  const tabs = [...root.querySelectorAll('input[type=radio][name=tabs]')];
  for (const r of tabs) { const d = root.querySelector('#content' + r.id.replace(/\D/g, '')), l = root.querySelector('label[for="' + r.id + '"]'); if (d && l) { l.dataset.tab = d.id; d.dataset.pane = '1'; opened.set(d, r.checked ? 0 : 1); } }
  // A list whose entries put one part of the page in the same place: the satellite pictures. The picture that is held comes first.
  for (const a of root.querySelectorAll('a[href^="#"]')) { const d = root.querySelector('#satellite_' + CSS.escape(a.getAttribute('href').slice(1)) + '_container.source-container'); if (!d) continue; const first = /irGOESe/.test(d.id); a.dataset.tab = d.id; if (first) a.dataset.first = '1'; d.dataset.pane = '1'; opened.set(d, first ? 0 : 1); }
  for (const d of opened.keys()) d.style.setProperty('display', 'block', 'important');
  const lookOf = (el, tag, m, parent) => {
    let deep = 0; if (tag === 'ul' || tag === 'ol') for (let e = el.parentElement; e && e !== root; e = e.parentElement) if (e.localName === 'ul' || e.localName === 'ol') deep++;
    const d = standard(tag, Math.min(deep, 2)), out = [], size = parseFloat(value(m, 'font-size'));
    for (const p of OWN) {
      const v = value(m, p);
      const edge = /^border-.*-color$/.test(p);
      if ((v === d.own[p] && !edge) || !v) continue;
      if (/-color$/.test(p) && p.startsWith('border') && value(m, p.replace('color', 'style')) === 'none') continue;
      if (/-width$/.test(p) && p.startsWith('border') && value(m, p.replace('width', 'style')) === 'none') continue;
      if (edge && v === value(m, 'color')) continue;
      if (['top', 'left', 'right', 'bottom', 'z-index'].includes(p) && !['absolute', 'relative'].includes(value(m, 'position'))) continue;
      if (p === 'position' && v !== 'absolute' && v !== 'relative') continue;
      if (p === 'background-image' && !/gradient|^url\("https:\/\/www\.weather\.gov\/images\//.test(v)) continue;
      if (/^background-(size|repeat|position)/.test(p) && !/^url/.test(value(m, 'background-image'))) continue;
      if (/^overflow/.test(p) && v !== 'hidden' && v !== 'auto' && v !== 'scroll') continue;
      if (tag === 'img' && (p === 'width' || p === 'height')) continue;
      out.push(p + ':' + px(v));
    }
    for (const p of FROM) {
      const v = value(m, p), up = value(parent, p);
      if (p === 'font-size') { const want = parseFloat(up) * (d.from[p] ?? 1); if (Math.abs(size - want) > 0.2) out.push('font-size:' + Math.round(size * 100) / 100 + 'px'); continue; }
      if (tag === 'a' && p === 'color' && v === 'rgb(0, 0, 238)') continue;
      if (v !== (d.from[p] ?? up)) out.push(p + ':' + px(v));
    }
    // Floats that a style sheet clears after an element stay inside it.
    if (value(m, 'display') === 'block') { const c = getComputedStyle(el, '::after'); if (c.content !== 'none' && c.content !== 'normal' && c.clear === 'both') out.push('display:flow-root'); }
    if (typed(m) !== (TYPED.has(tag) || typed(parent))) out.push('font-family:' + (typed(m) ? 'monospace' : 'Arial,Helvetica,sans-serif'));
    // Four equal sides are written once.
    const map = new Map(out.map(x => [x.slice(0, x.indexOf(':')), x.slice(x.indexOf(':') + 1)]));
    for (const base of ['margin-*', 'padding-*', 'border-*-width', 'border-*-style', 'border-*-color']) {
      const keys = ['top', 'right', 'bottom', 'left'].map(s => base.replace('*', s)), v = keys.map(k => map.get(k));
      if (v.every(x => x !== undefined)) { for (const k of keys) map.delete(k); map.set(base.replace('-*', ''), v[0] === v[1] && v[1] === v[2] && v[2] === v[3] ? v[0] : v[0] === v[2] && v[1] === v[3] ? v[0] + ' ' + v[1] : v.join(' ')); }
    }
    const r = ['top-left', 'top-right', 'bottom-left', 'bottom-right'].map(k => 'border-' + k + '-radius'), rv = r.map(k => map.get(k));
    if (rv[0] !== undefined && rv.every(x => x === rv[0])) { for (const k of r) map.delete(k); map.set('border-radius', rv[0]); }
    const text = [...map].map(([k, v]) => k + ':' + v).join(';');
    if (!index.has(text)) { index.set(text, styles.length); styles.push(text); }
    return index.get(text);
  };
  const walk = (el, parent) => {
    const out = [];
    for (const n of el.childNodes) {
      if (n.nodeType === 3) { const t = n.data.replace(/[ \t\r\n]+/g, value(parent, 'white-space').startsWith('pre') ? m => m : ' '); if (t) out.push(t); continue; }
      if (n.nodeType !== 1) continue;
      let tag = n.localName;
      if (['script', 'style', 'noscript', 'link', 'meta', 'template', 'applet'].includes(tag)) continue;
      if (['select', 'input', 'button'].includes(tag) && value(n.computedStyleMap(), 'display') === 'none') continue;
      // A list of addresses goes on working; the button of a form or a script stays and says that it is not available.
      if (tag === 'select') { const list = [...n.options].map(o => [o.textContent.trim(), o.getAttribute('value') || '']).filter(([t]) => t && !/^_+$/.test(t)); if (list.some(([, v]) => /^(\/|https?:)/.test(v))) out.push(['pick', 0, { options: list.map(([t, v]) => [t, /^(\/|https?:)/.test(v) ? new URL(v, document.baseURI).href : '']) }]); else if (list.length && !n.hidden) out.push(['field', 0, { kind: 'choice', options: list.slice(0, 80).map(([t]) => t) }]); continue; }
      if (n.dataset?.skip) continue;
      if (tag === 'input' && /^(submit|button)$/.test(n.type)) { if (n.value) out.push(['act', lookOf(n, 'button', n.computedStyleMap(), parent), { text: n.value, ...(n.dataset.form ? { form: n.dataset.form } : {}) }]); continue; }
      // A field of a form keeps its place and its size.
      if (tag === 'input' || (tag === 'textarea' && value(n.computedStyleMap(), 'display') !== 'none')) { const r = n.getBoundingClientRect(); if (/^(text|search|email|tel|url|number|date|checkbox|radio|textarea)$/.test(n.type) && r.width > 6) out.push(['field', /^(checkbox|radio)$/.test(n.type) ? 0 : lookOf(n, tag, n.computedStyleMap(), parent), { kind: n.dataset.filter ? 'filter' : /^(checkbox|radio)$/.test(n.type) ? n.type : tag === 'textarea' ? 'area' : 'text', w: Math.round(r.width), h: Math.round(r.height), ...(n.placeholder || (n.type === 'text' && n.value) ? { hint: n.placeholder || n.value } : {}), ...(n.checked ? { on: 1 } : {}), ...(n.dataset.form ? { form: n.dataset.form } : {}), ...(n.type === 'radio' ? { value: n.value } : {}), ...(n.dataset.filter ? { filter: n.dataset.filter } : {}) }]); continue; }
      if (tag === 'button' && !n.dataset.tab) { const code = n.getAttribute('onclick') || ''; out.push(['act', lookOf(n, 'button', n.computedStyleMap(), parent), { ...(n.dataset.form ? { form: n.dataset.form } : {}), ...(n.dataset.open ? { open: n.dataset.open } : {}), text: n.textContent.replace(/\s+/g, ' ').trim(), ...(/topFunction/.test(code) ? { top: 1 } : /expandAll/.test(code) ? { all: 'open' } : /collapseAll/.test(code) ? { all: 'shut' } : {}) }]); continue; }
      // The mark of another company's site inside a link to it.
      if (tag === 'svg' && n.closest('a[href]')) { out.push(['mark', 0, { alt: n.closest('a').title || '', w: Math.round(n.getBoundingClientRect().width) || 16 }]); continue; }
      if (tag === 'x-own') { out.push(['own', 0, { what: n.dataset.what, ...(n.dataset.program ? { program: 1 } : {}), ...(n.dataset.links ? { links: JSON.parse(n.dataset.links) } : {}) }]); continue; }
      if (n.classList.contains('sub') && n.closest('#subMenuNav')) { out.push(['drop', 0, 0, ...[...n.querySelectorAll('a[href]')].map(a => ['a', 0, { href: a.href }, a.textContent.replace(/\s+/g, ' ').trim()])]); continue; }
      if (n.id === 'myModal') { out.push(['slides', 0, 0, ...[...n.querySelectorAll('.infoSlides, .mySlides')].map(x => { const i = [...x.querySelectorAll('img')].filter(y => !y.closest('.dload')).at(-1); return i ? ['img', 0, { src: i.src, alt: (i.alt || '').trim(), w: 'auto', h: 'auto' }] : 0; })]); continue; }
      if (tag === 'x-gallery') { out.push(['slides', 0, { id: n.dataset.id }, ...[...n.querySelectorAll('img')].map(i => ['img', 0, { src: i.src, alt: (i.alt || '').trim(), w: 'auto', h: 'auto' }])]); continue; }
      if (/^x-(iframe|video|audio|object|embed)$/.test(tag)) { const src = n.getAttribute('src') || n.querySelector('source')?.getAttribute('src') || ''; if (!src || value(n.computedStyleMap(), 'display') === 'none') continue; const r = n.getBoundingClientRect(); out.push(['player', lookOf(n, 'div', n.computedStyleMap(), parent), { src: new URL(src, document.baseURI).href, title: n.title || '', size: Math.round(r.width) + ' ' + Math.round(r.height) }]); continue; }
      const m = n.computedStyleMap();
      // A list folded under an entry of a list opens on hover there, and here.
      const folded = value(m, 'display') === 'none' && tag === 'ul' && n.parentElement.localName === 'li' && n.querySelector('a');
      if (folded) { n.style.setProperty('display', 'block', 'important'); n.style.setProperty('visibility', 'visible', 'important'); } else if (value(m, 'display') === 'none') { const t = n.textContent.trim().replace(/\s+/g, ' '); if (t) hidden.push([tag + (n.id ? '#' + n.id : '') + (n.className && typeof n.className === 'string' ? '.' + n.className.trim().split(/\s+/)[0] : ''), t.length, t.slice(0, 70)]); continue; }
      if (tag === 'x-compare') { out.push(['compare', lookOf(n, 'div', m, parent), { w: +n.dataset.w, h: +n.dataset.h }, ...[...n.querySelectorAll('img')].map(i => ['img', 0, { src: i.src, alt: (i.alt || '').trim(), w: 'auto', h: 'auto' }])]); continue; }
      if (tag === 'x-turn') { out.push(['turn', lookOf(n, 'div', m, parent), { w: +n.dataset.w, h: +n.dataset.h }, ...walk(n, m).filter(k => Array.isArray(k))]); continue; }
      if (!TAGS.has(tag)) { out.push(...walk(n, m)); continue; }
      const radio = n.dataset.tab ? tabs.find(r => r.id === n.htmlFor) : null, was = tabs.find(r => r.checked); let chosen = null;
      if (radio) { radio.checked = true; chosen = lookOf(n, 'div', n.computedStyleMap(), parent); (tabs.find(r => r !== radio) ?? radio).checked = true; }
      const look = lookOf(n, tag === 'font' || tag === 'big' ? 'span' : tag === 'center' || tag === 'button' || tag === 'label' || tag === 'fieldset' || tag === 'legend' ? 'div' : tag, m, parent), a = {};
      if (radio) { a.tab = n.dataset.tab; a.on = chosen; if (was === radio) a.chosen = 1; was.checked = true; }
      if (tag === 'center') tag = 'div'; if (tag === 'font' || tag === 'big' || tag === 'label') tag = 'span'; if (tag === 'button' || tag === 'fieldset' || tag === 'legend') tag = 'div'; if (tag === 'tt' || tag === 'kbd') tag = 'code'; if (tag === 'strike' || tag === 'del') tag = 's'; if (tag === 'main') tag = 'div';
      if (tag === 'a') { if (n.hasAttribute('href')) a.href = n.href; const id = n.id || n.getAttribute('name'); if (id) a.id = id; }
      else if (n.id) a.id = n.id;
      if (folded) a.fold = 1;
      if (n.classList.contains('sitename')) a.head = 1;
      if (menus.length && (n.id === 'hmenu' || n.id === 'id01')) a.menu = 1;
      if (n.dataset.date) a.date = n.dataset.date;
      const lit = !n.dataset.tab ? null : n.localName === 'button' ? 'active' : n.localName === 'li' ? 'current' : n.classList.contains('c-tabs-nav__link') ? 'is-active' : null;
      if (lit) { n.classList.add(lit); a.on = lookOf(n, 'div', n.computedStyleMap(), parent); n.classList.remove(lit); }
      if (n.dataset.gallery) { a.gallery = n.dataset.gallery; delete a.href; }
      const sorts = /^sortTable\((\d+),\s*(true|false),\s*(true|false)\)/.exec(n.getAttribute('onclick') || ''); if (sorts) a.sort = [+sorts[1], sorts[2] === 'true' ? 'number' : sorts[3] === 'true' ? 'date' : 'text', 2]; else if (n.dataset.sort) a.sort = [+n.dataset.sort, 'any', 0];
      if (n.dataset.tab && !radio) { a.tab = n.dataset.tab; if (n.dataset.first) a.chosen = 1; delete a.href; }
      if (n.dataset.open) { a.open = n.dataset.open; delete a.href; delete a.id; if (n.dataset.bar) a.bar = 1; if (n.dataset.mark) a.mark = 1; if (n.dataset.group) a.group = 1; }
      if (opened.get(n)) a.shut = 1;
      if (n.dataset.pane) a.pane = 1;
      if (n.classList.contains('control') && n.parentElement.dataset.open) a.sign = 1;
      if (tag === 'img') { const c = /currentSlide\((\d+)\)/.exec(n.getAttribute('onclick') || ''); if (c) a.show = +c[1]; }
      if (tag === 'img' && n.src.startsWith('data:')) continue;
      if (tag === 'img') { a.src = n.src; a.alt = (n.alt || '').trim(); a.w = value(m, 'width'); a.h = value(m, 'height'); if (/^auto$|%$/.test(a.w) && !n.naturalWidth) a.room = Math.round(n.closest('div, td, li').clientWidth - parseFloat(getComputedStyle(n.closest('div, td, li')).paddingLeft) * 2); if (n.useMap) a.map = n.useMap.replace('#', ''); }
      if (tag === 'map') a.name = n.name || n.id;
      if (tag === 'area') { if (!n.hasAttribute('href')) continue; a.href = n.href; a.shape = n.shape || 'rect'; a.coords = n.coords; a.alt = n.alt || n.title || ''; }
      for (const k of ['colspan', 'rowspan', 'scope', 'start', 'span']) if (n.hasAttribute(k) && ['td', 'th', 'ol', 'col', 'colgroup'].includes(tag)) a[k] = n.getAttribute(k);
      const kids = tag === 'img' || tag === 'br' || tag === 'hr' || tag === 'area' || tag === 'col' ? [] : walk(n, m);
      if (!kids.length && ['span', 'strong', 'b', 'em', 'i', 'u', 'small', 'font'].includes(tag)) continue;
      if (tag === 'span' && !look && !Object.keys(a).length) { out.push(...kids); continue; }
      out.push([tag, look, Object.keys(a).length ? a : 0, ...kids]);
    }
    // Neighbouring texts are one; white space at the edges of blocks goes.
    const merged = [];
    for (const x of out) { if (typeof x === 'string' && typeof merged.at(-1) === 'string') merged[merged.length - 1] = (merged.at(-1) + x).replace(/ {2,}/g, ' '); else merged.push(x); }
    return merged;
  };
  const top = root.computedStyleMap(), base = Object.fromEntries(['color', 'font-size', 'line-height', 'text-align'].map(p => [p, value(top, p)]));
  const tree = walk(root, top);
  return { base, tree, styles, hidden };
}

// ---- cleaning a tree ----------------------------------------------------------------------------------------------------
const BLOCK = new Set(['div', 'p', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'ul', 'ol', 'li', 'table', 'tbody', 'thead', 'tr', 'td', 'th', 'dl', 'dt', 'dd', 'blockquote', 'section', 'article', 'header', 'footer', 'nav', 'figure', 'figcaption']);
const EMPTY = new Set(['div', 'p', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'ul', 'ol', 'li', 'a', 'span', 'strong', 'b', 'em', 'i', 'u', 'section', 'article', 'figure']);
const { words: fixText } = require('./words.cjs');

function build(raw, playwright, chrome) {
  return (async () => {
    const dir = path.join(raw, 'r9/site'), rounds = name => fs.readdirSync(dir).filter(f => new RegExp('^' + name + '(-\\d+)?\\.json$').test(f)).sort((a, b) => a.length - b.length || (a < b ? -1 : 1)).map(f => JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')));
    const src = { pages: Object.assign({}, ...rounds('pages').map(r => r.pages)), css: Object.assign({}, ...rounds('pages').map(r => r.css)) }, pics = Object.assign({}, ...rounds('pictures').map(r => r.pictures)), gone = Object.assign({}, ...rounds('pages').map(r => r.gone ?? {}));
    // A picture by its address, however the page spells it.
    const plain = u => { let t = u.replace(/^https?:\/\//, '').replace(/^www\.nws\.noaa\.gov\/|^weather\.gov\//, 'www.weather.gov/'); try { t = decodeURIComponent(t); } catch { /* as it is */ } return t.replace(/\/{2,}/g, '/'); };
    const byPlain = new Map(Object.entries(pics).map(([u, p]) => [plain(u), p])), held = u => pics[u] ?? byPlain.get(plain(u));
    // The menus that the site's scripts put into a page: which scripts it loads, and the entries in them.
    const code = Object.assign({ pages: {}, files: {} }, ...rounds('scripts')), menusOf = (name, page) => [...new Set([...(code.pages[name] ?? []), ...[...page.html.matchAll(/<script[^>]*src="([^"]+)"/g)].map(m => m[1])])].flatMap(u => {
      const m = /renderMenu\(\s*"(\w+)"/.exec(code.files[u] ?? ''); return m ? [{ id: m[1], items: [...code.files[u].matchAll(/"display"\s*:\s*"([^"]*)"\s*,\s*"url"\s*:\s*"([^"]*)"/g)].map(x => [x[1].trim(), x[2].trim()]) }] : [];
    });
    // Pictures that the site itself no longer has.
    const dead = new Set(rounds('pictures').flatMap(r => r.errors ?? []).filter(e => /^404 /.test(e)).map(e => 'www.weather.gov' + e.slice(4)));
    // A page that the site answers with another one is that one's second address.
    const lower = new Map(Object.keys(src.pages).map(p => [p.toLowerCase(), p])), second = p => { const f = lower.get((src.pages[p].final || p).toLowerCase()); return f && f !== p ? f : null; };
    const only = arg('--only'), names = Object.keys(src.pages).filter(p => (!only || p === only) && !OWN.has(p) && !SCRIPTED.has(p) && !second(p) && !left(p)).sort();
    const { chromium } = require(require.resolve('playwright', { paths: [playwright] })), browser = await chromium.launch({ ...(chrome ? { executablePath: chrome } : {}), args: ['--no-sandbox', '--disable-background-networking', '--disable-component-update'] });
    const tab = await browser.newPage({ viewport: { width: 1300, height: 900 } });
    await tab.route('**/*', r => (r.request().url().startsWith('about:') ? r.continue() : r.abort()));
    const pages = new Map(), used = new Map(), carried = new Map(), skipped = [], links = new Map(), lost = new Map(), unpainted = new Set();
    const known = p => { const k = lower.get(p.toLowerCase().replace(/\/$/, '').replace(/\/index\.html?$/, '')), t = k && (second(k) ?? k); return t && (names.includes(t) || only) && !OWN.has(t) && !left(t) ? t : undefined; };
    // The App's address for a link, or null for the page that says it is not here.
    const place = href => {
      let u; try { u = new URL(href); } catch { return null; }
      if (u.protocol === 'javascript:') return undefined;
      // An address to write to and a number to call can be opened like the rest, and say that this site does neither.
      if (/^(mailto|tel):$/.test(u.protocol)) { const at = decodeURIComponent(u.pathname).trim(); return at ? '/not-available/site?kind=' + (u.protocol === 'tel:' ? 'phone' : 'mail') + '&address=' + encodeURIComponent(at) : undefined; }
      const bare = u.host + decodeURIComponent(u.pathname);
      if (/^(www\.)?weather\.gov$/.test(u.host) || u.host === 'www.nws.noaa.gov') { const k = known(decodeURIComponent(u.pathname)); if (k && !skipped.some(s => s.path === k)) return address(k) + (u.hash && u.hash !== '#' ? u.hash : ''); }
      for (const [re, to] of WHOLE) { const m = re.exec(bare.replace(/\/{2,}/g, '/') + u.search); if (m) return typeof to === 'function' ? to(m) : to; }
      for (const [re, to] of HERE) { const m = re.exec(bare); if (m) return typeof to === 'function' ? to(m) : to; }
      return null;
    };
    const outline = [];
    for (const name of names) {
      const page = src.pages[name], css = [...page.css.map(h => src.css[h] ?? ''), ...(page.styles ?? [])];
      await tab.goto('about:blank');
      const got = await tab.evaluate(read, { html: page.html.replace(/src="(data:image\/[^"]+)"/g, (m, d) => 'src="https://www.weather.gov/inline/' + sha(d).slice(0, 16) + '"'), css, menus: menusOf(name, page), dated: DATED[name] ?? null, filled: FILLED[name] ?? null });
      outline.push([name, page, got]);
    }
    await browser.close();
    for (const [name, page, got] of outline) if (JSON.stringify(got.tree).length > LONGEST) skipped.push({ path: name, why: 'long' });
    // The address a link opens in the App, or null where it opens nothing (the top of the page itself, a script).
    const addressOf = href => {
      const out = /nwsexit\.php\?.*?url=(.+)$/.exec(href); if (out) href = decodeURIComponent(out[1]);
      if (/^https:\/\/www\.weather\.gov\/#/.test(href)) { const h = '#' + href.split('#')[1]; return h === '#' ? null : h; }
      const file = held(href);
      if (file && !isEmblem(file.file) && !isPortrait(file.file) && !othersOf(file.file)) { used.set(file.file, { url: href, ...file }); return '/img/site/' + file.file; }
      const own = place(href); if (own === undefined) return null; if (own !== null) return own;
      const to = href.replace(/^https?:\/\//, '').replace(/\/$/, ''); links.set(to.split('/')[0], (links.get(to.split('/')[0]) ?? 0) + 1);
      return '/not-available/site?address=' + encodeURIComponent(to.slice(0, 200));
    };
    for (const [name, page, got] of outline) {
      if (skipped.some(s => s.path === name)) continue;
      const ids = new Set(), refs = new Set();
      const find = n => { if (typeof n === 'string' || !n) return; if (n[2] && n[2].open) refs.add(n[2].open); if (n[2] && n[2].tab) refs.add(n[2].tab); if (n[2] && n[2].filter) refs.add(n[2].filter); const h = n[2] && n[2].href; if (h) { try { const u = new URL(h); if (u.hash.length > 1) refs.add(decodeURIComponent(u.hash.slice(1))); } catch { /* not an address */ } } n.slice(3).forEach(find); };
      got.tree.forEach(find);
      const clean = (n, block) => {
        if (typeof n === 'string') return fixText(n);
        if (!n) return n;
        let [tag, look, a, ...kids] = n; a = a ? { ...a } : {};
        if (tag === 'player' && /weather\.gov\/wrh\/hazards/.test(a.src)) return ['nation', 0, { w: 860, h: 566 }];
        if (tag === 'player') {
          const [w, h] = a.size.split(' ').map(Number), own = /#own-(map|list)$/.exec(a.src)?.[1], kind = own ?? (/arcgis|viewer\.weather/.test(a.src) ? 'map' : /docs\.google\.com/.test(a.src) ? 'form' : /\.pdf/.test(a.src) ? 'file' : /\/\/www\.weather\.gov\//.test(a.src) ? 'page' : 'video');
          return ['away', look, { kind, to: own ? 'www.weather.gov' + name : a.src.replace(/^https?:\/\//, '').replace(/[?#].*$/, ''), ...(a.title && !own ? { title: fixText(a.title) } : {}), ...(w > 60 && h > 30 ? { w, h } : {}) }];
        }
        // The row where the weather service can be followed: names and addresses; the nation's own has two more since.
        if (tag === 'own') { if (!a.links) return n; const feed = (a.links.find(([t]) => / RSS Feed$/.test(t)) ?? [''])[0].replace(/ RSS Feed$/, ''), of = a.links.filter(([t]) => /^Follow us on /.test(t)).map(([t, u]) => [t.replace(/^Follow us on /, ''), u.replace(/^.*?url=/, '').replace(/^https?:\/\//, '')]); return ['own', 0, { what: 'follow', feed, ...(feed === 'NWS' ? {} : { links: of }) }]; }
        if (tag === 'mark') return ['img', 0, { own: 'img/follow.svg', alt: fixText(a.alt), w: a.w }];
        if (tag === 'act') return ['act', look, { ...a, text: fixText(a.text), ...(a.top || a.all || a.form || a.open ? {} : { to: 'www.weather.gov' + name }) }];
        if (tag === 'field') return ['field', look, { ...a, ...(a.hint ? { hint: fixText(a.hint) } : {}), ...(a.options ? { options: a.options.map(fixText) } : {}), ...(a.form || a.filter ? {} : { to: 'www.weather.gov' + name }) }];
        if (tag === 'pick') return ['pick', 0, { options: a.options.map(([t, v]) => [fixText(t), v ? addressOf(v) : '']) }];
        if (tag === 'drop') return ['drop', 0, 0, ...kids.map(k => [k[3], addressOf(k[2].href)])];
        if (tag === 'slides') { const list = kids.map(k => (k ? clean(k) : 0) || 0); return list.some(Boolean) ? ['slides', 0, a.id ? { id: a.id } : 0, ...list] : null; }
        if (tag === 'compare') { const list = kids.map(k => clean(k)).filter(k => k && k[0] === 'img'); return list.length === 2 ? ['compare', look, a, ...list] : list[0] ?? null; }
        if (tag === 'turn') { const list = kids.map(k => clean(k, true)).filter(Boolean); return list.length > 1 ? ['turn', look, a, ...list] : list[0] ?? null; }
        if (a.id !== undefined && !refs.has(a.id)) delete a.id; else if (a.id !== undefined) { if (ids.has(a.id)) delete a.id; else ids.add(a.id); }
        if (DRAWN[name] && tag === 'map') return null;
        if (tag === 'img') {
          const drawn = DRAWN[name]?.find(([re]) => re.test(a.src))?.[1], wide = Math.round(/%$/.test(a.w) && a.room ? a.room * parseFloat(a.w) / 100 : parseFloat(a.w) || Math.min(a.room || 130, 440));
          if (drawn) { const { ratio, ...what } = drawn; return ['drawn', look, { ...what, w: wide, h: Math.round(ratio ? wide * ratio : parseFloat(a.h) || wide * .66) }]; }
          if (DRAWN[name] && (OF_THE_DAY.test(a.src) || !held(a.src))) { a.w = wide + 'px'; a.h = Math.round(parseFloat(a.h) || wide * .66) + 'px'; }
          if (/wwamap\/png\/US\.png$/.test(a.src)) return ['nation', look, { w: parseFloat(a.w) || 320, h: parseFloat(a.h) || 200 }];
          if (/\/tile_hold\.png$/.test(a.src)) return ['img', look, { own: 'img/logo.svg', alt: '', w: 84 }];
          const p = OF_THE_DAY.test(a.src) ? undefined : held(a.src);
          // The room a picture takes that is not shown: a box with words, or a small empty frame.
          const room = q => { const h = parseFloat(a.h) || 0, w = /%$/.test(a.w) ? 9.6 * parseFloat(a.w) : parseFloat(a.w) || (h && q ? h * q.w0 / q.h0 : q?.w0 ?? 0); return [Math.round(w), Math.round(h || (q ? w * q.h0 / q.w0 : w * .75))]; };
          const instead = (kind, title, [w, h]) => (w >= 60 && h >= 40 ? ['away', look, { kind, ...(title ? { title } : {}), w, h }] : w >= 24 ? ['away', look, { kind: 'small', ...(title ? { title } : {}), w, h }] : null);
          if (PORTRAIT.test(a.src) || (p && isPortrait(p.file))) {
            return instead('portrait', '', room(p));
          }
          if (p && MARK.test(p.file)) return ['img', look, { own: 'img/follow.svg', alt: '', w: Math.min(40, Math.round(parseFloat(a.w) || p.w0)) }];
          const theirs = p && othersOf(p.file);
          if (/^(Excel|PDF) file$/.test(theirs ?? '')) return ['img', look, { own: 'img/file.svg', alt: theirs, w: Math.round(parseFloat(a.h) || 40) * 31 / 40 }];
          if (theirs) return instead('theirs', theirs, room(p));
          if (p && isEmblem(p.file) && !KEEP_LOGO.test(name)) {
            return instead('emblem', emblemOf(p.file) || fixText(a.alt), room(p));
          }
          if (!p) {
            const w = parseFloat(a.w) || 0, to = a.src.replace(/^https?:\/\//, '').replace(/[?#].*$/, '');
            if (w >= 60 && LOGO.test(to) && !dead.has(to)) return instead('emblem', emblemOf(to) || fixText(a.alt), room());
            if (w >= 60 && /\/images\/careers\//i.test(to)) return instead('portrait', '', room());
            if (name === '/news' && w >= 40 && w < 90) return ['away', look, { kind: 'small', lost: 1, w: Math.round(w), h: Math.round(parseFloat(a.h) || w) }];
            if ((w && w < 90) || dead.has(to) || LOGO.test(to) || PORTRAIT.test(to) || /icon|button|spacer|arrow|badge|\/images\/careers\//i.test(to)) return null;
            lost.set(to, (lost.get(to) ?? 0) + 1);
            return ['away', 0, { kind: 'picture', to, ...(a.alt ? { title: fixText(a.alt) } : {}), ...(w > 60 && parseFloat(a.h) > 40 ? { w: Math.round(w), h: Math.round(parseFloat(a.h)) } : {}), ...(place(a.src) ? { here: place(a.src) } : {}) }];
          }
          used.set(p.file, { url: a.src, ...p });
          const w = /px$/.test(a.w) ? Math.round(parseFloat(a.w)) : /%$/.test(a.w) ? a.w : null, h = /px$/.test(a.h) ? Math.round(parseFloat(a.h)) : null, width = w ?? (h && p.h0 ? Math.round(h * p.w0 / p.h0) : p.w0);
          return ['img', look, { src: p.file, alt: fixText(a.alt), w: width, ...(typeof width === 'number' ? { r: +(width / (h ?? width * p.h0 / p.w0)).toFixed(4) } : {}), ...(a.map ? { map: a.map } : {}), ...(a.show ? { show: a.show } : {}) }];
        }
        if (a.href !== undefined) {
          const to = addressOf(a.href); if (to === null) delete a.href; else a.href = to;
        }
        if (tag === 'a' && a.href === '/' && kids.length === 1 && /^\s*Weather\.gov\s*$/.test(kids[0])) kids = ['Rainshadow'];
        kids = kids.map(k => clean(k, BLOCK.has(tag))).filter(k => k !== null && k !== '' && k !== 0);
        if (BLOCK.has(tag)) { if (typeof kids[0] === 'string') kids[0] = kids[0].replace(/^ +/, ''); if (typeof kids.at(-1) === 'string') kids[kids.length - 1] = kids.at(-1).replace(/ +$/, ''); kids = kids.filter(k => k !== ''); }
        if (EMPTY.has(tag) && !kids.length && !a.id && !(tag === 'div' && /height|clear/.test(got.styles[look]))) return null;
        return [tag, look, Object.keys(a).length ? a : 0, ...kids];
      };
      const tree = got.tree.map(n => clean(n, true)).filter(n => n !== null && !(typeof n === 'string' && !n.trim()));
      // A picture behind an element, from the package; without it the look goes on without it.
      const painted = look => look.replace(/background-image:url\("([^"]+)"\)/, (m, u) => { const p = held(u); if (!p || isEmblem(p.file) || isPortrait(p.file) || othersOf(p.file)) { unpainted.add(u); return 'background-image:none'; } used.set(p.file, { url: u, ...p }); return 'background-image:url("/img/site/' + p.file + '")'; });
      // Only the looks that are still used, numbered anew.
      const order = new Map([[0, 0]]), looks = [''];
      const renumber = i => { if (!order.has(i)) { order.set(i, looks.length); looks.push(painted(got.styles[i])); } return order.get(i); };
      const number = n => { if (typeof n === 'string' || !n || n[0] === 'drop') return; if (n[2] && n[2].on) n[2].on = renumber(n[2].on); n[1] = renumber(n[1]); n.slice(3).forEach(number); };
      tree.forEach(number);
      const title = fixText((page.title || name).replace(/\s+/g, ' ').trim()), made = { path: name, title, read: page.at.slice(0, 10), base: got.base, looks, tree }, text = JSON.stringify(made);
      pages.set(address(name), { page: made, shows: [...new Set([...text.matchAll(/[^"\/\\]+\.webp/g)].map(m => m[0]))].filter(f => used.has(f)) });
      carried.set(name, { title, hidden: got.hidden, size: text.length });
    }
    const pictures = new Map([...used].map(([file]) => [file, fs.readFileSync(path.join(dir, 'pictures', file))])), { files, archives, where, home } = pack(pages, pictures);
    // The table of pages, and why a page of the site is not carried.
    const why = p => (left(p) ?? skipped.find(s => s.path === p)?.why ?? null), index = { pages: Object.fromEntries([...carried].map(([p, c]) => [address(p), [where.get(address(p)), c.title]])), out: { ...Object.fromEntries(Object.keys(src.pages).filter(p => !OWN.has(p) && why(p)).map(p => [p, why(p)])), ...Object.fromEntries(Object.keys(gone).sort().filter(p => !lower.has(p.toLowerCase())).map(p => [p, 'gone'])) },
      also: Object.fromEntries(Object.keys(src.pages).filter(p => second(p) && carried.has(second(p))).map(p => [p, address(second(p))])) };
    // What a program of the site has on each of its pages: its headlines, and the lists at the foot.
    const foot = JSON.parse(fs.readFileSync(path.join(dir, 'foot.json'), 'utf8')), to = u => addressOf(new URL(u, 'https://www.weather.gov/').href), bare = h => h.replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/&amp;/g, '&');
    index.programs = {};
    for (const [name, page] of [['marine', src.pages['/marine']]]) {
      const list = /<div id="localnews">([\s\S]*?)<div id="additionalNews"/.exec(page.html)[1];
      index.programs[name] = { news: [...list.matchAll(/<li( class="hidden-news-link")?[^>]*>\s*<a href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/g)].map(m => [fixText(bare(m[3]).replace(/\s+/g, ' ').trim()), to(m[2]), ...(m[1] ? [1] : [])]),
        foot: foot[name].map(([head, u, items]) => [head, /^#?$/.test(u) ? null : to(u), items.map(([t, x]) => [t, to(x)])]) };
    }
    files.set('index.js', '// Generated by dev/site.cjs: the pages of www.weather.gov that Rainshadow carries, and those it leaves out\nexport default ' + JSON.stringify(index) + ';\n');
    const credits = [...used].sort((a, b) => (a[0] < b[0] ? -1 : 1)).map(([file, p]) => ({ file: 'img/site/' + home.get(file), picture: file, source: p.url, source_sha256: p.sha256, author: 'National Weather Service (weather.gov)', licence: 'Public domain (a work of the U.S. federal government)', changes: 'converted to WebP' + (p.w < p.w0 ? ' and scaled from ' + p.w0 + ' to ' + p.w + ' pixels wide' : '') }));
    return { files, archives, pages, pictures, credits, carried, skipped, links, lost, unpainted, index };
  })();
}

if (require.main === module) (async () => {
  const raw = arg('--raw'), pw = arg('--playwright');
  if (!raw || !pw) { console.error('usage: node dev/site.cjs --raw DIR --playwright DIR [--chrome PATH] [--check]'); process.exit(2); }
  const made = await build(path.resolve(raw), path.resolve(pw), arg('--chrome')), creditsText = JSON.stringify({ schema: 'rainshadow.picture-credits.v2', files: made.credits.map(c => ({ ...c, sha256: sha(made.pictures.get(c.picture)) })) }, null, 1) + '\n';
  if (arg('--only')) { console.log([...made.pages.values()].map(p => JSON.stringify(p.page, null, 1)).join('\n')); return; }
  made.files.set('credits.json', creditsText);
  const written = [[OUT, made.files], [PICS, made.archives]];
  if (argv.includes('--check')) {
    const bad = written.flatMap(([dir, list]) => [...[...list].filter(([f, b]) => !fs.existsSync(path.join(dir, f)) || !fs.readFileSync(path.join(dir, f)).equals(Buffer.from(b))).map(([f]) => f), ...fs.readdirSync(dir).filter(f => !list.has(f))]);
    if (bad.length) { console.error('gui/www/site and gui/www/img/site differ from the raw pages: ' + bad.join(', ')); process.exit(1); }
    console.log(made.pages.size + ' pages in ' + (made.files.size - 2) + ' files and ' + made.pictures.size + ' pictures in ' + made.archives.size + ' archives match.'); return;
  }
  for (const [dir, list] of written) { fs.mkdirSync(dir, { recursive: true }); for (const f of fs.readdirSync(dir)) if (!list.has(f)) fs.unlinkSync(path.join(dir, f)); for (const [f, b] of list) fs.writeFileSync(path.join(dir, f), b); }
  const kb = n => Math.round(n / 1024) + ' KB';
  console.log(made.carried.size + ' pages (' + kb([...made.carried.values()].reduce((s, c) => s + c.size, 0)) + ') in ' + (made.files.size - 2) + ' files, ' + made.pictures.size + ' pictures (' + kb([...made.pictures.values()].reduce((s, b) => s + b.length, 0)) + ') in ' + made.archives.size + ' archives, left out: ' + JSON.stringify(made.skipped));
  console.log('pictures not held: ' + made.lost.size + ': ' + [...made.lost].sort((a, b) => b[1] - a[1]).slice(0, 60).map(([p, n]) => p + ' ' + n).join(', '));
  if (made.unpainted.size) console.log('pictures behind an element not held: ' + [...made.unpainted].join(', '));
  if (argv.includes('--hidden')) for (const [p, c] of made.carried) for (const [what, n, t] of c.hidden) console.log('hidden ' + p + ' ' + what + ' ' + n + ' ' + t);
  console.log('links to other sites: ' + [...made.links].sort((a, b) => b[1] - a[1]).slice(0, 40).map(([h, n]) => h + ' ' + n).join(', '));
})().catch(e => { console.error(e); process.exit(1); });
module.exports = { build, HERE, WHOLE, address };
