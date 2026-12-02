'use strict';
// Team crests for Tallyhorn's twelve invented clubs, drawn by hand for the App. Each crest has its own shield shape,
// colours, a scene from its home town behind the emblem, the emblem itself (the animal or object of the club's name)
// and a ribbon with the nickname, as a sports crest does. Nothing is copied from a real club's mark.
const {n, esc, mix, shade, svg} = require('./svg.cjs');

const SHIELDS = {
  heater: 'M12 8H108V56C108 86 86 104 60 114C34 104 12 86 12 56Z',
  roundel: 'M60 6A54 54 0 1 1 59.9 6Z',
  octagon: 'M38 8H82L112 38V82L82 112H38L8 82V38Z',
  pennant: 'M16 8H104Q110 8 110 14V78L60 113L10 78V14Q10 8 16 8Z',
  arch: 'M12 112V48C12 22 34 8 60 8C86 8 108 22 108 48V112Z',
  badge: 'M60 6L108 22V64C108 88 88 104 60 114C32 104 12 88 12 64V22Z'
};

// Scenes from the home towns, drawn behind the emblem in a lighter shade of the crest.
const SCENES = {
  harbour: c => [0, 1, 2].map(i => '<path d="M0 ' + (64 + i * 9) + 'q10 -6 20 0t20 0t20 0t20 0t20 0t20 0" fill="none" stroke="' + c + '" stroke-width="3"/>').join('')
    + '<path d="M86 22h6v26h-6z M84 20h10l-5 -7z" fill="' + c + '"/>',
  bay: c => '<path d="M60 40L4 8M60 40L116 8M60 40L60 0M60 40L20 0M60 40L100 0" stroke="' + c + '" stroke-width="5"/>'
    + [0, 1].map(i => '<path d="M0 ' + (70 + i * 10) + 'q15 -7 30 0t30 0t30 0t30 0" fill="none" stroke="' + c + '" stroke-width="3"/>').join(''),
  hills: c => '<path d="M0 74C20 54 40 52 62 70C80 58 100 56 120 66V120H0Z" fill="' + c + '"/><path d="M0 86C30 70 60 72 120 84V120H0Z" fill="' + c + '"/>',
  river: c => '<path d="M-4 30C30 40 20 58 50 64C84 70 72 92 124 98" fill="none" stroke="' + c + '" stroke-width="12"/>',
  moor: c => Array.from({length: 18}, (_, i) => { const x = 8 + (i * 37) % 104, y = 22 + (i * 23) % 60; return '<path d="M' + x + ' ' + y + 'l-3 -7M' + x + ' ' + y + 'l0 -8M' + x + ' ' + y + 'l3 -7" stroke="' + c + '" stroke-width="1.6"/>'; }).join(''),
  sunburst: c => Array.from({length: 16}, (_, i) => { const a = i * Math.PI / 8; return '<path d="M60 50L' + n(60 + 90 * Math.cos(a - 0.09)) + ' ' + n(50 + 90 * Math.sin(a - 0.09)) + 'L' + n(60 + 90 * Math.cos(a + 0.09)) + ' ' + n(50 + 90 * Math.sin(a + 0.09)) + 'Z" fill="' + c + '"/>'; }).join(''),
  roofs: c => '<path d="M0 84V70L10 62L20 70V60H26V66L36 56L46 66V72L56 64L66 72V58L76 48L86 58V70L96 62L106 70V64L114 58L120 62V84Z" fill="' + c + '"/>',
  clouds: c => '<path d="M14 34a10 10 0 0 1 18 -6a12 12 0 0 1 22 4a8 8 0 0 1 2 16H16a8 8 0 0 1 -2 -14Z M70 26a9 9 0 0 1 16 -4a10 10 0 0 1 18 6a7 7 0 0 1 0 14H72a7 7 0 0 1 -2 -16Z" fill="' + c + '"/>'
    + '<path d="M40 50l-6 12h6l-4 10" fill="none" stroke="' + c + '" stroke-width="2.5"/>',
  pines: c => [10, 26, 90, 106, 18, 98].map((x, i) => { const y = i < 4 ? 80 : 64, h = i < 4 ? 34 : 24; return '<path d="M' + x + ' ' + (y - h) + 'L' + (x - 9) + ' ' + y + 'H' + (x + 9) + 'Z" fill="' + c + '"/>'; }).join(''),
  peaks: c => '<path d="M-4 84L28 34L48 62L70 22L104 74L124 52V120H-4Z" fill="' + c + '"/><path d="M70 22L62 36L70 32L76 38Z M28 34L22 44L29 41L33 46Z" fill="#ffffff" opacity=".6"/>',
  reeds: c => [12, 20, 98, 106, 28].map((x, i) => '<path d="M' + x + ' 96C' + (x - 2) + ' 70 ' + (x + 3) + ' 50 ' + (x + (i % 2 ? 4 : -4)) + ' ' + (28 + i * 5) + '" fill="none" stroke="' + c + '" stroke-width="2.4"/>'
    + '<rect x="' + (x - 2.5 + (i % 2 ? 2 : -2)) + '" y="' + (40 + i * 4) + '" width="5" height="12" rx="2.5" fill="' + c + '"/>').join(''),
  marsh: c => [0, 1, 2].map(i => '<path d="M0 ' + (58 + i * 11) + 'q8 -4 16 0t16 0t16 0t16 0t16 0t16 0t16 0t16 0" fill="none" stroke="' + c + '" stroke-width="2.4"/>').join('')
};

// The emblems, one per club, on a 120 x 120 grid above the ribbon. k = the crest's colours.
const EMBLEMS = {
  heron: k => '<path d="M60 80L58 66M66 80L70 66" stroke="' + k.a + '" stroke-width="2.6" stroke-linecap="round"/>'
    + '<path d="M48 50C58 42 78 46 82 58C84 66 74 70 62 68C54 67 48 60 48 54Z" fill="' + k.l + '"/>'
    + '<path d="M56 52C64 50 74 54 78 60" fill="none" stroke="' + k.s + '" stroke-width="2"/><path d="M80 58L94 66L78 64Z" fill="' + k.l + '"/>'
    + '<path d="M51 28C43 36 57 42 51 50" fill="none" stroke="' + k.l + '" stroke-width="6.5" stroke-linecap="round"/>'
    + '<circle cx="50" cy="25" r="5.5" fill="' + k.l + '"/><path d="M47 23L28 27L47 29Z" fill="' + k.a + '"/><path d="M53 21L67 16" stroke="' + k.s + '" stroke-width="2" stroke-linecap="round"/>'
    + '<circle cx="49" cy="24" r="1.3" fill="' + k.s + '"/><path d="M50 80q6 -3 12 0t12 0" fill="none" stroke="' + k.l + '" stroke-width="1.6"/>',
  lantern: k => '<path d="M36 44L28 40M35 55H25M84 44L92 40M85 55H95" stroke="' + k.a + '" stroke-width="2.6" stroke-linecap="round"/>'
    + '<circle cx="60" cy="19" r="4.2" fill="none" stroke="' + k.l + '" stroke-width="2.6"/><path d="M44 34H76L70 24H50Z" fill="' + k.l + '"/>'
    + '<rect x="45" y="34" width="30" height="34" rx="3" fill="' + k.a + '"/><path d="M60 40C67 48 66 58 60 61C54 58 53 48 60 40Z" fill="#fff3c4"/>'
    + '<path d="M60 48C63 52 62 57 60 58C58 57 57 52 60 48Z" fill="' + shade(k.a, -0.25) + '"/>'
    + '<path d="M52.5 34V68M67.5 34V68" stroke="' + k.s + '" stroke-width="2"/><rect x="45" y="34" width="30" height="34" rx="3" fill="none" stroke="' + k.l + '" stroke-width="3"/>'
    + '<path d="M42 68H78L72 77H48Z" fill="' + k.l + '"/>',
  kestrel: k => '<path d="M58 46C46 36 30 34 16 40C28 43 36 48 42 53C34 54 27 58 22 63C34 62 46 60 56 58Z" fill="' + k.l + '"/>'
    + '<path d="M62 46C74 36 90 34 104 40C92 43 84 48 78 53C86 54 93 58 98 63C86 62 74 60 64 58Z" fill="' + k.l + '"/>'
    + '<path d="M30 42h0.1M38 45h0.1M46 48h0.1M90 42h0.1M82 45h0.1M74 48h0.1" stroke="' + k.s + '" stroke-width="3.2" stroke-linecap="round"/>'
    + '<path d="M54 68H66L71 82H49Z" fill="' + k.l + '"/><path d="M50 78H70" stroke="' + k.s + '" stroke-width="2"/>'
    + '<ellipse cx="60" cy="56" rx="8" ry="15" fill="' + k.a + '"/><circle cx="60" cy="40" r="7.5" fill="' + k.l + '"/>'
    + '<path d="M57 42H63L60 48Z" fill="' + k.a + '"/><circle cx="57.3" cy="39" r="1.4" fill="' + k.s + '"/><circle cx="62.7" cy="39" r="1.4" fill="' + k.s + '"/>'
    + '<path d="M55.5 42L54.5 46.5M64.5 42L65.5 46.5" stroke="' + k.s + '" stroke-width="1.6" stroke-linecap="round"/>',
  sawbill: k => '<path d="M36 48L22 40L32 52L18 55L32 60L20 67L34 66Z" fill="' + k.a + '"/>'
    + '<path d="M30 70C28 50 42 36 58 38C70 40 77 48 78 56L77 66C72 74 62 78 50 78C38 78 30 76 30 70Z" fill="' + k.a + '"/>'
    + '<path d="M77 56.5L98 60C100 60.8 100 62.6 98 63.2L77 65.5Z" fill="#d9472b"/>'
    + '<path d="M80 63.6l2 1l2 -1l2 1l2 -1l2 1l2 -1l2 1" fill="none" stroke="#ffffff" stroke-width="1"/>'
    + '<circle cx="62" cy="52" r="3.4" fill="#ffffff"/><circle cx="62.6" cy="52" r="1.9" fill="' + k.s + '"/>'
    + '<path d="M33 76C43 82 60 82 71 74L73 80C61 88 42 88 31 82Z" fill="#ffffff"/>',
  grebe: k => '<path d="M20 80q7 -4 14 0t14 0t14 0t14 0t14 0t14 0" fill="none" stroke="' + k.l + '" stroke-width="2.4"/>'
    + '<path d="M30 76C32 62 52 60 70 64C78 66 84 70 86 76Z" fill="' + k.l + '"/><path d="M34 71C44 63 62 63 72 67C60 67 46 69 34 73Z" fill="' + k.s + '" opacity=".55"/>'
    + '<path d="M70 66C68 54 70 44 76 38" fill="none" stroke="' + k.l + '" stroke-width="7" stroke-linecap="round"/>'
    + '<path d="M74 32L66 21L76 29L74 17L81 29Z" fill="' + k.a + '"/><circle cx="77" cy="36" r="6.2" fill="' + k.l + '"/>'
    + '<path d="M72 38C70 45 77 47 81 42Z" fill="' + k.a + '"/><path d="M82 34.5L96 36.5L82 38.5Z" fill="' + k.s + '"/><circle cx="79" cy="35" r="1.5" fill="#c0392b"/>',
  wren: k => '<path d="M26 82L96 78" stroke="' + k.s + '" stroke-width="3.2" stroke-linecap="round"/><ellipse cx="90" cy="75" rx="5" ry="2.4" transform="rotate(-25 90 75)" fill="' + k.l + '"/>'
    + '<path d="M70 56L86 30L92 34L76 60Z" fill="' + k.a + '"/><path d="M76 46L82 50M79 41L85 45M82 36L88 40" stroke="' + k.s + '" stroke-width="1.6"/>'
    + '<circle cx="60" cy="62" r="16" fill="' + k.a + '"/><ellipse cx="56" cy="69" rx="10" ry="7" fill="' + k.l + '"/>'
    + '<path d="M58 54L66 58M60 50L70 55M64 64L72 66" stroke="' + k.s + '" stroke-width="1.4" opacity=".7"/>'
    + '<circle cx="46" cy="52" r="10" fill="' + k.a + '"/><path d="M39 47Q47 43 54 47" fill="none" stroke="' + k.l + '" stroke-width="2"/>'
    + '<path d="M37 51L27 50L37 54Z" fill="' + k.s + '"/><circle cx="43" cy="50.5" r="1.7" fill="' + k.s + '"/><path d="M58 77L56 80M64 77L64 80" stroke="' + k.s + '" stroke-width="1.8"/>',
  plover: k => '<path d="M88 46H100M90 52H104M88 58H98" stroke="' + k.l + '" stroke-width="2.6" stroke-linecap="round" opacity=".85"/>'
    + '<path d="M58 64L52 76L45 78M66 64L74 74L81 72" fill="none" stroke="' + k.a + '" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>'
    + '<path d="M80 50L91 47L82 57Z" fill="' + k.s + '"/><ellipse cx="62" cy="54" rx="20" ry="12" fill="' + k.l + '"/>'
    + '<path d="M44 56C50 66 72 68 82 58C74 62 54 62 44 56Z" fill="#ffffff"/><circle cx="44" cy="42" r="9" fill="' + k.l + '"/>'
    + '<path d="M38 50C46 56 56 56 62 50" fill="none" stroke="' + k.s + '" stroke-width="4.5"/><path d="M37 37L50 35" stroke="' + k.s + '" stroke-width="2.6"/>'
    + '<path d="M36 41L26 42.5L36 45Z" fill="' + k.a + '"/><path d="M28 42.2L26 42.5L28 43.4Z" fill="' + k.s + '"/><circle cx="42" cy="41" r="1.7" fill="' + k.s + '"/>',
  marten: k => '<path d="M36 41C30 26 44 20 51 32Z M84 41C90 26 76 20 69 32Z" fill="' + k.a + '"/><path d="M38 38C35 30 42 27 46 33Z M82 38C85 30 78 27 74 33Z" fill="' + k.l + '"/>'
    + '<path d="M30 48C30 34 44 28 60 28C76 28 90 34 90 48C90 64 76 76 60 82C44 76 30 64 30 48Z" fill="' + k.a + '"/>'
    + '<path d="M46 58C48 50 72 50 74 58C74 68 66 76 60 78C54 76 46 68 46 58Z" fill="' + k.l + '"/>'
    + '<ellipse cx="60" cy="60" rx="4.6" ry="3.3" fill="' + k.s + '"/><path d="M60 63V67M56 68Q60 70.5 64 68" fill="none" stroke="' + k.s + '" stroke-width="1.5"/>'
    + '<ellipse cx="47" cy="48" rx="3.8" ry="3.1" fill="' + k.s + '"/><ellipse cx="73" cy="48" rx="3.8" ry="3.1" fill="' + k.s + '"/>'
    + '<circle cx="48.2" cy="47" r="1.1" fill="#ffffff"/><circle cx="74.2" cy="47" r="1.1" fill="#ffffff"/>'
    + '<path d="M52 63L38 61M52 65L39 67M68 63L82 61M68 65L81 67" stroke="' + k.l + '" stroke-width="1" opacity=".9"/>',
  shrike: k => '<path d="M24 82L98 78" stroke="' + k.s + '" stroke-width="3.5" stroke-linecap="round"/><path d="M40 81L42 75L44 81Z M70 79L72 85L74 79Z M88 78L90 72L92 78Z" fill="' + k.s + '"/>'
    + '<path d="M74 66L98 78L94 82L70 72Z" fill="' + k.s + '"/><path d="M46 52C56 44 74 48 78 60C80 70 72 78 60 78C52 78 46 70 46 62Z" fill="' + k.l + '"/>'
    + '<path d="M56 56C66 52 76 56 78 64C70 62 62 62 56 60Z" fill="' + k.s + '"/><rect x="64" y="57.5" width="5" height="3" fill="#ffffff"/>'
    + '<ellipse cx="58" cy="69" rx="12" ry="7" fill="#ffffff" opacity=".7"/><circle cx="44" cy="46" r="10" fill="' + shade(k.l, -0.18) + '"/>'
    + '<path d="M33 44L56 42L55 48L35 49Z" fill="' + k.s + '"/><path d="M35 45L26 46.5C24.5 47.5 25.5 50 27.5 49.5L35 48.5Z" fill="' + k.s + '"/><circle cx="40" cy="45.6" r="1" fill="#ffffff"/>',
  bittern: k => [[28, 30], [34, 38], [86, 34], [92, 28]].map(([x, y]) => '<path d="M' + x + ' 84V' + y + '" stroke="' + k.a + '" stroke-width="2.2"/><rect x="' + (x - 2.6) + '" y="' + (y + 4) + '" width="5.2" height="12" rx="2.6" fill="' + k.s + '"/>').join('')
    + '<path d="M52 84C48 70 48 56 52 46C54 40 60 36 64 38C68 42 70 58 68 72C67 80 64 84 62 84Z" fill="' + k.l + '"/>'
    + '<path d="M56 50L55 76M60 48V78M64 50V74" stroke="' + k.s + '" stroke-width="1.5" opacity=".7"/><circle cx="61" cy="34" r="5.6" fill="' + k.l + '"/>'
    + '<path d="M56 32C58 28 64 28 66 32Z" fill="' + k.s + '"/><path d="M59 30L62 11L65 30Z" fill="' + k.a + '"/><circle cx="63" cy="34" r="1.3" fill="' + k.s + '"/>',
  ibex: k => '<path d="M50 62C46 72 46 80 48 86H66C66 82 64 80 62 78Z" fill="' + k.a + '"/>'
    + '<path d="M60 44C52 30 56 14 72 12C86 11 94 22 92 36" fill="none" stroke="' + shade(k.l, -0.25) + '" stroke-width="6.5" stroke-linecap="round" transform="translate(5 2)"/>'
    + '<path d="M56 44C48 30 52 14 68 12C82 11 90 22 88 36" fill="none" stroke="' + k.l + '" stroke-width="7.5" stroke-linecap="round"/>'
    + '<path d="M51 33L58 32M51 25L58 26M56 17L61 21M64 13L66 19M73 12L72 18M81 15L78 20M86 21L82 24" stroke="' + k.s + '" stroke-width="1.5"/>'
    + '<path d="M48 54C48 46 54 42 62 44C72 47 80 55 87 64C90 69 87 74 81 72C77 77 71 80 65 78C57 76 50 68 48 60Z" fill="' + k.a + '"/>'
    + '<path d="M78 62C82 64 86 66 87 64C88 69 86 73 81 72C79 70 78 66 78 62Z" fill="' + k.l + '" opacity=".8"/>'
    + '<path d="M44 50L54 46L53 54Z" fill="' + shade(k.a, -0.25) + '"/><circle cx="66" cy="54" r="2.3" fill="' + k.s + '"/>'
    + '<circle cx="84" cy="66" r="1.1" fill="' + k.s + '"/><path d="M70 77L66 93L77 79Z" fill="' + k.s + '"/>',
  crane: k => '<path d="M76 58L104 62M76 60L104 66" stroke="' + k.s + '" stroke-width="2"/><path d="M76 54L89 52L78 60Z" fill="' + k.s + '"/>'
    + '<path d="M58 52C52 34 62 20 80 16C76 28 72 40 68 52Z" fill="' + k.l + '"/><path d="M80 16C77 22 75 26 74 31L83 21Z" fill="' + k.s + '"/>'
    + '<ellipse cx="62" cy="56" rx="15" ry="7" fill="' + k.l + '"/><path d="M60 60C58 74 66 82 80 86C74 76 72 68 70 60Z" fill="' + shade(k.l, -0.12) + '"/>'
    + '<path d="M50 55L28 48" stroke="' + k.l + '" stroke-width="4.5" stroke-linecap="round"/><circle cx="26" cy="47" r="4.6" fill="' + k.l + '"/>'
    + '<circle cx="26" cy="44.8" r="2.1" fill="' + k.a + '"/><path d="M22 46L9 48.2L22 49.4Z" fill="' + k.s + '"/>'
};

// The twelve clubs: shield, colours (p field, s dark detail, a accent, l light), home-town scene and emblem.
const CLUBS = {
  'tm-herons': {shield: 'heater', p: '#0f5e6e', s: '#14232e', a: '#e3b448', l: '#f4efe2', scene: 'harbour', emblem: 'heron'},
  'tm-lanterns': {shield: 'arch', p: '#1b2a4a', s: '#0c1426', a: '#f2a93b', l: '#fbe7b5', scene: 'bay', emblem: 'lantern'},
  'tm-kestrels': {shield: 'badge', p: '#9c3b26', s: '#2b2b2b', a: '#e8c79a', l: '#f6ead8', scene: 'hills', emblem: 'kestrel'},
  'tm-sawbills': {shield: 'octagon', p: '#1f5a3a', s: '#10261a', a: '#c46a2b', l: '#f1ebdd', scene: 'river', emblem: 'sawbill'},
  'tm-grebes': {shield: 'roundel', p: '#4b2e83', s: '#21123d', a: '#f0c419', l: '#f5f0ff', scene: 'marsh', emblem: 'grebe'},
  'tm-wrens': {shield: 'pennant', p: '#556b2f', s: '#2b1d12', a: '#b07a45', l: '#f3e6c8', scene: 'moor', emblem: 'wren'},
  'tm-plovers': {shield: 'roundel', p: '#2f7fc1', s: '#0f2740', a: '#f08c2e', l: '#e9d5ad', scene: 'sunburst', emblem: 'plover'},
  'tm-martens': {shield: 'heater', p: '#7a1f2b', s: '#2a0b10', a: '#8a5a33', l: '#efe2cf', scene: 'roofs', emblem: 'marten'},
  'tm-shrikes': {shield: 'octagon', p: '#c8342a', s: '#161616', a: '#8d959a', l: '#dfe3e6', scene: 'clouds', emblem: 'shrike'},
  'tm-bitterns': {shield: 'arch', p: '#5b6b2f', s: '#2a2414', a: '#7d5a2c', l: '#d9be8c', scene: 'pines', emblem: 'bittern'},
  'tm-ibex': {shield: 'badge', p: '#3d4a55', s: '#1a1f24', a: '#c4733a', l: '#efe9df', scene: 'peaks', emblem: 'ibex'},
  'tm-cranes': {shield: 'pennant', p: '#b0243a', s: '#1c2733', a: '#e2333f', l: '#f7f4f0', scene: 'reeds', emblem: 'crane'}
};

// One club's crest as SVG text. Falls back to a plain field for an unknown club, so a new seed still renders.
function crest(team) {
  const k = CLUBS[team.team_id] || {shield: 'heater', p: '#44525c', s: '#1c2329', a: '#d0a24c', l: '#eef1f3', scene: 'hills', emblem: 'lantern'};
  const shape = SHIELDS[k.shield], word = esc(String(team.nickname || team.name).toUpperCase());
  const size = word.length > 8 ? 8.6 : word.length > 6 ? 10 : 11;
  const body = '<defs><clipPath id="field"><path d="' + shape + '"/></clipPath></defs>'
    + '<path d="' + shape + '" fill="' + k.p + '"/>'
    + '<g clip-path="url(#field)" opacity=".28">' + SCENES[k.scene](shade(k.p, 0.55)) + '</g>'
    + '<g clip-path="url(#field)">' + EMBLEMS[k.emblem](k) + '</g>'
    + '<path d="M14 84H106L100 92L106 100H14L20 92Z" fill="' + k.s + '"/><path d="M14 84H106L100 92L106 100H14L20 92Z" fill="none" stroke="' + k.a + '" stroke-width="1.2"/>'
    + '<text x="60" y="95.6" text-anchor="middle" font-family="system-ui,-apple-system,Segoe UI,Roboto,sans-serif" font-weight="800" font-size="' + size + '" letter-spacing=".8" fill="' + k.l + '">' + word + '</text>'
    + '<path d="' + shape + '" fill="none" stroke="' + k.s + '" stroke-width="4"/><path d="' + shape + '" fill="none" stroke="' + mix(k.a, k.l, 0.3) + '" stroke-width="1.2" transform="translate(6 6) scale(.9)"/>';
  return svg(120, 120, team.name + ' crest', body);
}
module.exports = {crest, CLUBS};
