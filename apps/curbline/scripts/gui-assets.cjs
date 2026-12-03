'use strict';
// Draws Curbline's GUI pictures and renders them to PNG in Chromium:
//   gui/public/img/cars/<body>-<color>.png   one side view per vehicle body and paint colour in the packs
//   gui/public/img/people/<name>.png         one portrait per driver first name and per account person
//   gui/src/assets.js                        the index the page reads
// The drawings are original vector illustrations made here; nothing is copied from another service.
//
//   node scripts/gui-assets.cjs          (needs the repository's pinned Playwright + Chromium)
const fs = require('node:fs'), path = require('node:path');
const pkg = path.resolve(__dirname, '..'), repo = path.resolve(pkg, '../..');
const {chromium} = require(require.resolve('playwright', {paths: [repo, process.cwd()]}));
const out = path.join(pkg, 'gui/public/img');

const PAINT = {grey: ['#8a9099', '#5f656d'], white: ['#f4f5f6', '#c9ccd1'], black: ['#3a3d42', '#16181b'], blue: ['#3d6fb6', '#244a85'],
  silver: ['#c8ccd2', '#90969e'], red: ['#c8423a', '#8e2622']};
// Side views facing left. x: nose, rear; y: belt line, roof; cabin: windshield base, roof start, roof end, rear glass base.
const BODY = {
  'sedan': {nose: 16, rear: 224, sill: 98, belt: 70, roof: 42, ws: 70, r1: 100, r2: 162, rg: 196, hood: 66, deck: 70, wheels: [60, 182], r: 17},
  'hybrid-sedan': {nose: 16, rear: 224, sill: 98, belt: 69, roof: 40, ws: 66, r1: 98, r2: 166, rg: 204, hood: 66, deck: 68, wheels: [60, 182], r: 17, aero: true},
  'electric-hatchback': {nose: 26, rear: 212, sill: 98, belt: 68, roof: 38, ws: 74, r1: 104, r2: 184, rg: 208, hood: 66, deck: 52, wheels: [64, 176], r: 17, aero: true, ev: true},
  'compact-suv': {nose: 18, rear: 222, sill: 94, belt: 62, roof: 30, ws: 70, r1: 96, r2: 196, rg: 214, hood: 58, deck: 40, wheels: [60, 182], r: 20},
  'minivan': {nose: 12, rear: 228, sill: 96, belt: 62, roof: 24, ws: 46, r1: 82, r2: 214, rg: 222, hood: 64, deck: 30, wheels: [52, 190], r: 18, slide: true},
  'wheelchair-van': {nose: 12, rear: 228, sill: 94, belt: 60, roof: 18, ws: 44, r1: 80, r2: 216, rg: 224, hood: 62, deck: 26, wheels: [52, 190], r: 19, slide: true, access: true}};

function car(bodyName, color) {
  const b = BODY[bodyName], [hi, lo] = PAINT[color], dark = color === 'black';
  const id = `${bodyName}-${color}`;
  const glass = dark ? ['#5c6f86', '#26313f'] : ['#7d93ad', '#2f3b4c'];
  // Body outline: nose, hood, windshield, roof, rear glass, deck, rear, sill.
  const body = `M${b.nose},${b.sill - 6} C${b.nose - 2},${b.hood + 6} ${b.nose + 6},${b.hood} ${b.nose + 22},${b.hood - 1}
    L${b.ws},${b.belt - 2} C${b.r1 - 14},${b.roof + 6} ${b.r1 - 8},${b.roof} ${b.r1},${b.roof} L${b.r2},${b.roof}
    C${b.r2 + 12},${b.roof} ${b.rg - 6},${b.deck - 8} ${b.rg},${b.deck} L${b.rear - 6},${b.deck + 2}
    C${b.rear + 1},${b.deck + 4} ${b.rear + 2},${b.sill - 16} ${b.rear},${b.sill - 4} L${b.rear - 4},${b.sill} L${b.nose + 6},${b.sill} Z`;
  // Side glass, split by pillars.
  const gTop = b.roof + 4, gBot = b.belt - 3;
  const glassPath = `M${b.ws + 8},${gBot} C${b.r1 - 10},${gTop + 6} ${b.r1 - 4},${gTop} ${b.r1 + 4},${gTop} L${b.r2 - 2},${gTop}
    C${b.r2 + 8},${gTop} ${b.rg - 12},${gBot - 6} ${b.rg - 8},${gBot} Z`;
  const pillars = [];
  const span = (b.r2 - b.r1);
  const cuts = b.slide ? [b.r1 + span * 0.30, b.r1 + span * 0.68] : [b.r1 + span * 0.48];
  for (const x of cuts) pillars.push(`<rect x="${x - 3}" y="${gTop - 2}" width="6" height="${gBot - gTop + 4}" fill="url(#body-${id})"/>`);
  const doors = (b.slide ? [b.r1 + span * 0.30 - 1, b.r1 + span * 0.68] : [b.r1 + span * 0.48]).map(x => `<path d="M${x},${b.belt - 1} L${x + 2},${b.sill - 6}" stroke="${lo}" stroke-width="1.4" opacity=".7"/>`);
  const handles = cuts.map(x => `<rect x="${x - 22}" y="${b.belt + 5}" width="12" height="3" rx="1.5" fill="${lo}" opacity=".8"/>`);
  const wheel = x => `<g><circle cx="${x}" cy="${b.sill}" r="${b.r + 3}" fill="#1d1f22"/><circle cx="${x}" cy="${b.sill}" r="${b.r - 5}" fill="#9aa1a9"/>
    <circle cx="${x}" cy="${b.sill}" r="${b.r - 9}" fill="#c9ced4"/>${[0, 72, 144, 216, 288].map(a => `<rect x="${x - 1.4}" y="${b.sill - b.r + 6}" width="2.8" height="${b.r - 7}" fill="#7d848c" transform="rotate(${a} ${x} ${b.sill})"/>`).join('')}
    <circle cx="${x}" cy="${b.sill}" r="3" fill="#5d636a"/></g>`;
  const arch = x => `<path d="M${x - b.r - 7},${b.sill} A${b.r + 7},${b.r + 7} 0 0 1 ${x + b.r + 7},${b.sill}" fill="#26282b"/>`;
  const access = b.access ? `<g transform="translate(${b.r1 + span * 0.42},${b.belt + 6})"><rect width="20" height="20" rx="3" fill="#1d5fa8"/>
    <circle cx="10" cy="5" r="2.2" fill="#fff"/><path d="M9,8 L9,13 L13,13 L15,17" stroke="#fff" stroke-width="1.8" fill="none"/><path d="M6.5,10.5 A5,5 0 1 0 13.5,16" stroke="#fff" stroke-width="1.6" fill="none"/></g>` : '';
  const ev = b.ev ? `<path d="M${b.rear - 30},${b.belt + 9} l-4,7 h4 l-3,6 l7,-8 h-4 l3,-5 z" fill="#2f8f5b"/>` : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" width="480" height="260" viewBox="0 0 240 130">
  <defs><linearGradient id="body-${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${hi}"/><stop offset=".55" stop-color="${hi}"/><stop offset="1" stop-color="${lo}"/></linearGradient>
  <linearGradient id="glass-${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${glass[0]}"/><stop offset="1" stop-color="${glass[1]}"/></linearGradient>
  <radialGradient id="shadow-${id}"><stop offset="0" stop-color="#000" stop-opacity=".28"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient></defs>
  <ellipse cx="120" cy="${b.sill + b.r + 2}" rx="112" ry="8" fill="url(#shadow-${id})"/>
  ${b.wheels.map(arch).join('')}
  <path d="${body}" fill="url(#body-${id})" stroke="${lo}" stroke-width="1"/>
  <path d="${glassPath}" fill="url(#glass-${id})"/>
  <path d="M${b.ws + 14},${gBot - 4} L${b.r1 + 10},${gTop + 3}" stroke="#ffffff" stroke-opacity=".25" stroke-width="5"/>
  ${pillars.join('')}${doors.join('')}${handles.join('')}
  <path d="M${b.nose + 4},${b.belt + 12} L${b.rear - 6},${b.belt + 12}" stroke="${color === 'white' ? '#ffffff' : hi}" stroke-opacity=".55" stroke-width="1.5"/>
  <path d="M${b.nose + 3},${b.hood + 6} q6,-3 16,-2 l-2,6 q-8,1 -14,0 z" fill="#fff6d6" stroke="#b9a978" stroke-width=".6"/>
  <rect x="${b.rear - 6}" y="${b.deck + 6}" width="6" height="9" rx="2" fill="#c0392b"/>
  <rect x="${b.nose + 2}" y="${b.sill - 12}" width="${b.rear - b.nose - 8}" height="5" rx="2" fill="${lo}" opacity=".55"/>
  <path d="M${b.ws + 2},${b.belt - 2} l-6,3 l1,4 l7,-1 z" fill="${lo}"/>
  ${access}${ev}
  ${b.wheels.map(wheel).join('')}
</svg>`;
}

// Portraits: flat illustrations varied by a hash of the name (skin, hair, clothes, background).
const SKIN = ['#f6d2b5', '#eac09c', '#d9a77f', '#c18a63', '#9c6a48', '#7a4e33', '#5c3a26'];
const HAIR = ['#1f1a17', '#3b2a20', '#5a3b25', '#8a5a33', '#b98a52', '#d8b679', '#6b6b6b', '#2b2b33'];
const SHIRT = ['#2f5d8a', '#6a4c93', '#2e7d5b', '#b4533c', '#37474f', '#c28a1e', '#8d3b5d', '#3f6e70', '#5b5f97', '#7a5c3e'];
const BG = ['#dfe9f5', '#f3e6da', '#e3efe4', '#efe1ec', '#e8e6f4', '#f5edd5', '#dcefee', '#f1e0dc'];
function hash(s) { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0; return h; }
function portrait(name, style) {
  const h = hash(name), pick = (a, k) => a[(h >>> k) % a.length];
  const skin = pick(SKIN, 0), hair = pick(HAIR, 5), shirt = pick(SHIRT, 9), bg = pick(BG, 13);
  const hairStyle = style ?? (h >>> 17) % 6, glasses = (h >>> 21) % 5 === 0, beard = style === undefined && (h >>> 23) % 4 === 0 && hairStyle < 3;
  const back = {3: `<path d="M48,70 C44,120 50,150 62,160 L138,160 C150,150 156,120 152,70 Z" fill="${hair}"/>`,
    4: `<path d="M52,72 C40,110 46,138 58,150 L142,150 C154,138 160,110 148,72 Z" fill="${hair}"/>`,
    5: `<circle cx="100" cy="40" r="17" fill="${hair}"/>`}[hairStyle] || '';
  const front = [
    `<path d="M58,78 C58,46 80,36 100,36 C122,36 142,46 142,78 C134,62 118,56 100,56 C82,56 66,62 58,78 Z" fill="${hair}"/>`,
    `<path d="M60,82 C56,50 78,34 102,36 C128,38 146,56 140,84 C130,64 112,54 90,58 C76,62 66,70 60,82 Z" fill="${hair}"/>`,
    `<path d="M62,74 C64,52 82,44 100,44 C118,44 136,52 138,74 C126,64 112,60 100,60 C88,60 74,64 62,74 Z" fill="${hair}" opacity=".9"/>`,
    `<path d="M56,90 C52,48 78,34 100,34 C124,34 150,48 144,90 C136,66 120,56 96,58 C78,60 64,70 56,90 Z" fill="${hair}"/>`,
    `${[...Array(9)].map((_, i) => `<circle cx="${62 + i * 9.5}" cy="${54 - Math.sin(i / 8 * Math.PI) * 14}" r="11" fill="${hair}"/>`).join('')}`,
    `<path d="M60,80 C58,50 80,40 100,40 C122,40 142,50 140,80 C130,64 116,58 100,58 C84,58 70,64 60,80 Z" fill="${hair}"/>`][hairStyle];
  return `<svg xmlns="http://www.w3.org/2000/svg" width="160" height="160" viewBox="0 0 200 200">
  <rect width="200" height="200" fill="${bg}"/>${back}
  <path d="M30,200 C34,160 62,146 100,146 C138,146 166,160 170,200 Z" fill="${shirt}"/>
  <path d="M84,128 L84,150 C90,158 110,158 116,150 L116,128 Z" fill="${skin}" filter="brightness(.92)"/>
  <path d="M84,140 C92,148 108,148 116,140 L116,150 C110,158 90,158 84,150 Z" fill="#000" opacity=".08"/>
  <ellipse cx="100" cy="92" rx="38" ry="44" fill="${skin}"/>
  <ellipse cx="62" cy="96" rx="6" ry="9" fill="${skin}"/><ellipse cx="138" cy="96" rx="6" ry="9" fill="${skin}"/>
  ${front}
  <path d="M78,84 q8,-5 15,0" stroke="${hair}" stroke-width="3.2" fill="none" stroke-linecap="round"/>
  <path d="M107,84 q8,-5 15,0" stroke="${hair}" stroke-width="3.2" fill="none" stroke-linecap="round"/>
  <circle cx="86" cy="95" r="3.6" fill="#2a2321"/><circle cx="114" cy="95" r="3.6" fill="#2a2321"/>
  <path d="M100,98 q-4,12 1,14" stroke="#000" stroke-opacity=".16" stroke-width="2.2" fill="none" stroke-linecap="round"/>
  ${beard ? `<path d="M64,100 C66,134 84,138 100,138 C116,138 134,134 136,100 C130,118 118,124 100,124 C82,124 70,118 64,100 Z" fill="${hair}" opacity=".85"/>` : ''}
  <path d="M88,118 q12,9 24,0" stroke="#8a3b34" stroke-width="3" fill="none" stroke-linecap="round"/>
  <ellipse cx="78" cy="108" rx="6" ry="3.5" fill="#e8796b" opacity=".18"/><ellipse cx="122" cy="108" rx="6" ry="3.5" fill="#e8796b" opacity=".18"/>
  ${glasses ? `<g fill="none" stroke="#2b2b2b" stroke-width="2.4"><circle cx="86" cy="95" r="10"/><circle cx="114" cy="95" r="10"/><path d="M96,95 h8"/></g>` : ''}
</svg>`;
}

const DRIVERS = ['Ines', 'Sofia', 'Lucia', 'Aisha', 'Tomas', 'Tariq', 'Olu', 'Jonas', 'Diego', 'Ken', 'Yara', 'Grace', 'Sam', 'Femi', 'Owen', 'Hana',
  'Marco', 'Arjun', 'Mei', 'Leila', 'Ravi', 'Rosa', 'Petra', 'Nadia', 'Wei'];
// Account people, with a hair style chosen so the household reads as distinct people.
const PEOPLE = {maya: 3, ava: 4, jon: 0, ruth: 2, lena: 1, dan: 5, priya: 3, omar: 0};

(async () => {
  fs.mkdirSync(path.join(out, 'cars'), {recursive: true}); fs.mkdirSync(path.join(out, 'people'), {recursive: true});
  const browser = await chromium.launch();
  const page = await browser.newPage({deviceScaleFactor: 1});
  const render = async (svg, file, w, h) => {
    await page.setViewportSize({width: w, height: h});
    await page.setContent(`<!doctype html><html><body style="margin:0;background:transparent">${svg}</body></html>`);
    await page.locator('svg').screenshot({path: file, omitBackground: true});
  };
  const cars = {}, people = {};
  for (const body of Object.keys(BODY)) for (const color of Object.keys(PAINT)) {
    const name = `${body}-${color}`; await render(car(body, color), path.join(out, 'cars', name + '.png'), 480, 260); cars[name] = `/img/cars/${name}.png`;
  }
  for (const name of DRIVERS) { const k = name.toLowerCase(); await render(portrait(name), path.join(out, 'people', k + '.png'), 160, 160); people[k] = `/img/people/${k}.png`; }
  for (const [k, style] of Object.entries(PEOPLE)) { await render(portrait(k + '-account', style), path.join(out, 'people', 'person-' + k + '.png'), 160, 160); people['person-' + k] = `/img/people/person-${k}.png`; }
  await browser.close();
  const index = `// Generated by scripts/gui-assets.cjs. Pictures the page shows; a name with no picture gets its initial.\n` +
    `export const CARS = ${JSON.stringify(cars, null, 1)};\nexport const PEOPLE = ${JSON.stringify(people, null, 1)};\n`;
  fs.writeFileSync(path.join(pkg, 'gui/src/assets.js'), index);
  console.log(`${Object.keys(cars).length} cars, ${Object.keys(people).length} portraits -> ${path.relative(repo, out)}`);
})().catch(e => { console.error(e); process.exit(1); });
