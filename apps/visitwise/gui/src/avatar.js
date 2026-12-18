// Deterministic illustrated portraits. Every provider id gives one headshot in a circle, the same on every page:
// skin tone, face shape, hair style and colour, brows, eyes, smile, facial hair, glasses, attire (white coat over a
// shirt or blouse, or scrubs in one of nine colours), a stethoscope and the background tint all come from a hash of
// the id, and hair styles and facial hair follow the provider's gender as CMS lists it. Built with createElementNS
// and presentation attributes only (the Host's CSP forbids style attributes); nothing is fetched.
import {s} from './dom.js';

// FNV-1a (32-bit) of a string, then mulberry32 for a stream of draws.
export function fnv1a(text) {
  let x = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) { x ^= text.charCodeAt(i); x = Math.imul(x, 0x01000193) >>> 0; }
  return x >>> 0;
}
function prng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const pick = (r, xs) => xs[Math.floor(r() * xs.length)];
function weighted(r, pairs) {
  const total = pairs.reduce((a, [, w]) => a + w, 0);
  let x = r() * total;
  for (const [v, w] of pairs) { if ((x -= w) < 0) return v; }
  return pairs[pairs.length - 1][0];
}
const f1 = x => Math.round(x * 10) / 10;

// [skin, shade, lip]
const SKINS = [
  ['#F8DCC6', '#E9BFA1', '#D98C82'], ['#F1CBAA', '#DFAE8A', '#CF8577'], ['#E7B68F', '#D29C74', '#C47868'],
  ['#D9A27A', '#C08660', '#B06A5A'], ['#C58A62', '#A9704C', '#9C5B4C'], ['#A9704C', '#8D5939', '#84483D'],
  ['#8C5838', '#72452A', '#6E3B33'], ['#6E4229', '#58331F', '#5A2F29'], ['#F4D3B5', '#E2B793', '#D38A7E'],
  ['#BE8E6A', '#A27352', '#985E50']
];
const HAIRS = {
  black: '#1E1916', espresso: '#33241B', brown: '#553825', chestnut: '#744526', auburn: '#8A3A21',
  honey: '#A57B45', blonde: '#CBA56A', ash: '#8E8A84', silver: '#C6C3BD', salt: '#6E6A65'
};
const BACKGROUNDS = ['#DCEAF5', '#DFF0E8', '#F5E5D8', '#EAE2F4', '#F5EED6', '#DDEDEF', '#F4DFE3', '#E5ECD9', '#DCE2F3', '#EFE8DF', '#E2F1F0', '#F2E6EF'];
const SHIRTS = ['#BBD5EA', '#F3F5F6', '#F1C7CF', '#D3CAE9', '#CBE7DA', '#2E3F5C', '#4A4F57', '#7A2E3A', '#E9DFC7', '#9EC3C4'];
const TIES = ['#22345A', '#9E2B2B', '#1F6F72', '#B98A2A', '#5B3A7A', '#2F4A2F', '#6B6F78'];
const SCRUBS = [['#7EA6CF', '#6A92BB'], ['#283C63', '#1E2E4E'], ['#2F8F8A', '#257671'], ['#7A2943', '#621F35'],
  ['#2F5D46', '#244A37'], ['#2E2F33', '#202124'], ['#3756A6', '#2B4689'], ['#5B3A6E', '#4A2E5A'], ['#2BA3B0', '#218894']];
const FRAMES = ['#222326', '#5C3B28', '#A98A57', '#505A68', '#7A2E3A', '#2C4C6B'];
const HIJABS = ['#2E4B6B', '#7A2E3A', '#3F6B5A', '#C9A36A', '#6E5A8A', '#D9C7B5', '#2F2F33'];

const isFemale = g => /^f/i.test(String(g || ''));

// The features of one id. Exported for the uniqueness check in the README (node: import and compare signatures).
export function features(id, gender) {
  const r = prng(fnv1a('visitwise-avatar:' + String(id)));
  const female = isFemale(gender);
  const skin = Math.floor(r() * SKINS.length);
  const older = r() < 0.28;
  const hairColor = older ? weighted(r, [['silver', 3], ['ash', 3], ['salt', 4], ['espresso', 1]])
    : weighted(r, [['black', skin >= 5 ? 9 : 5], ['espresso', 6], ['brown', 5], ['chestnut', 3], ['auburn', skin <= 2 ? 2 : 0.4],
      ['honey', skin <= 3 ? 2 : 0.3], ['blonde', skin <= 2 ? 2.2 : 0.2]]);
  const hair = female
    ? weighted(r, [['long', 5], ['wavy', 4], ['bob', 4], ['bun', 4], ['pony', 3], ['pixie', 2], ['curly', skin >= 4 ? 4 : 1.5],
      ['layered', 4], ['locs', skin >= 5 ? 2.5 : 0.2], ['hijab', 0.9]])
    : weighted(r, [['crop', 5], ['part', 5], ['quiff', 3], ['buzz', 3], ['curly', skin >= 4 ? 3.5 : 1.5], ['bald', older ? 3 : 0.8],
      ['receding', older ? 4 : 1], ['slick', 2.5], ['wavy', 2.5], ['fade', skin >= 5 ? 3 : 1]]);
  const facial = female ? 'none' : weighted(r, [['none', 11], ['beard', 3], ['short-beard', 3], ['goatee', 1.5], ['mustache', 1.5], ['stubble', 3]]);
  const glasses = weighted(r, [['none', 17], ['round', 2.5], ['rect', 3], ['browline', 1.5], ['oval', 1.5]]);
  const attire = weighted(r, [['coat', 11], ['scrubs', 6], ['blazer', 2]]);
  const face = {rx: f1(18 + r() * 2.6 - (female ? 0.8 : 0)), ry: f1(22.6 + r() * 2.6 - (female ? 0.6 : 0)),
    jawW: f1(0.55 + r() * 0.35), jawD: f1(0.3 + r() * 0.3)};
  return {
    female, skin, older, hairColor, hair, facial, glasses, attire, face,
    bg: Math.floor(r() * BACKGROUNDS.length),
    shirt: Math.floor(r() * SHIRTS.length), tie: female ? -1 : (r() < 0.55 ? Math.floor(r() * TIES.length) : -1),
    scrubs: Math.floor(r() * SCRUBS.length), frame: Math.floor(r() * FRAMES.length), hijab: Math.floor(r() * HIJABS.length),
    stetho: r() < (attire === 'blazer' ? 0.05 : 0.45),
    brow: Math.floor(r() * 3), smile: Math.floor(r() * 4), eyeGap: f1(6.6 + r() * 1.6), part: r() < 0.5 ? -1 : 1,
    blush: r() < 0.35, lashes: female && r() < 0.8
  };
}
export const signature = f => JSON.stringify(f);

let uid = 0;

// The portrait as an <svg> of `size` px. `label` is its accessible name (the provider's name); empty means decorative.
export function avatar(id, gender, {size = 96, label = '', cls = 'avatar'} = {}) {
  const f = features(id, gender);
  const [skin, shade, lip] = SKINS[f.skin];
  const hairC = HAIRS[f.hairColor];
  const browC = f.hairColor === 'silver' || f.hairColor === 'ash' ? '#7D776F' : (f.hairColor === 'blonde' || f.hairColor === 'honey') ? '#8A6A3F' : HAIRS[f.hairColor] === HAIRS.salt ? '#4C4843' : hairC;
  const cx = 60, cy = 50, {rx, ry} = f.face;
  const key = 'av' + (++uid);
  const svg = s('svg', {viewBox: '0 0 120 120', width: size, height: size, class: cls, role: label ? 'img' : null,
    'aria-label': label || null, 'aria-hidden': label ? null : 'true', focusable: 'false'});
  const bg = BACKGROUNDS[f.bg];
  svg.append(s('defs', {},
    s('clipPath', {id: key + 'c'}, s('circle', {cx: 60, cy: 60, r: 60})),
    s('radialGradient', {id: key + 'g', cx: '50%', cy: '38%', r: '70%'},
      s('stop', {offset: '0%', 'stop-color': '#FFFFFF', 'stop-opacity': '0.55'}),
      s('stop', {offset: '100%', 'stop-color': '#FFFFFF', 'stop-opacity': '0'}))));
  const clip = s('g', {'clip-path': 'url(#' + key + 'c)'});
  svg.append(clip);
  clip.append(s('rect', {x: 0, y: 0, width: 120, height: 120, fill: bg}), s('rect', {x: 0, y: 0, width: 120, height: 120, fill: 'url(#' + key + 'g)'}));
  // The figure is drawn on a 120-unit grid and zoomed so the head and shoulders fill the circle like a headshot.
  const g = s('g', {transform: 'translate(60 61) scale(1.2) translate(-60 -58)'});
  clip.append(g);
  // Shoulders, neck and attire sit 4 units higher than the grid they are written on.
  const torso = s('g', {transform: 'translate(0 -4)'});

  // Hair behind the head and shoulders (long styles, hijab drape).
  if (f.hair === 'hijab') {
    const hc = HIJABS[f.hijab];
    g.append(s('path', {d: `M${cx - rx - 9} ${cy + 4} C${cx - rx - 12} ${cy - ry - 16} ${cx + rx + 12} ${cy - ry - 16} ${cx + rx + 9} ${cy + 4} L${cx + rx + 16} 104 L${cx - rx - 16} 104 Z`, fill: hc}));
  } else if (['long', 'locs'].includes(f.hair) || (f.hair === 'wavy' && f.female)) {
    const w = f.hair === 'wavy' ? 11 : f.hair === 'locs' ? 10 : 8;
    const end = f.hair === 'long' ? 100 : f.hair === 'locs' ? 104 : 96;
    g.append(s('path', {d: `M${cx - rx - 3} ${cy - 6} C${cx - rx - 6} ${cy - ry - 12} ${cx + rx + 6} ${cy - ry - 12} ${cx + rx + 3} ${cy - 6}`
      + ` C${cx + rx + w} ${cy + 18} ${cx + rx + w + 2} ${end - 12} ${cx + rx + w - 2} ${end} L${cx - rx - w + 2} ${end}`
      + ` C${cx - rx - w - 2} ${end - 12} ${cx - rx - w} ${cy + 18} ${cx - rx - 3} ${cy - 6} Z`, fill: hairC}));
  } else if (f.hair === 'layered' || f.hair === 'curly' && f.female) {
    const w = f.hair === 'curly' ? 13 : 8, end = f.hair === 'curly' ? 82 : 84;
    g.append(s('path', {d: `M${cx - rx - 3} ${cy - 6} C${cx - rx - 8} ${cy - ry - 14} ${cx + rx + 8} ${cy - ry - 14} ${cx + rx + 3} ${cy - 6}`
      + ` C${cx + rx + w} ${cy + 10} ${cx + rx + w} ${end - 6} ${cx + rx + 4} ${end} L${cx - rx - 4} ${end} C${cx - rx - w} ${end - 6} ${cx - rx - w} ${cy + 10} ${cx - rx - 3} ${cy - 6} Z`, fill: hairC}));
  } else if (f.hair === 'pony') {
    g.append(s('path', {d: `M${cx + rx - 2} ${cy - 8} C${cx + rx + 12} ${cy - 4} ${cx + rx + 12} ${cy + 26} ${cx + rx + 4} ${cy + 36} C${cx + rx + 2} ${cy + 22} ${cx + rx} ${cy + 8} ${cx + rx - 4} ${cy} Z`, fill: hairC}));
  }

  // Shoulders and attire.
  const sw = f.female ? 4 : 0;   // narrower shoulders
  const body = `M${4 + sw} 122 C${7 + sw} 101 ${25 + sw} 92 ${46} 88.5 L74 88.5 C${95 - sw} 92 ${113 - sw} 101 ${116 - sw} 122 Z`;
  if (f.attire === 'scrubs') {
    const [sc, sd] = SCRUBS[f.scrubs];
    torso.append(s('path', {d: body, fill: sc}),
      s('path', {d: `M${cx - 9} 88.5 L${cx} 104 L${cx + 9} 88.5 Z`, fill: skin}),
      s('path', {d: `M${cx - 10.5} 88 L${cx} 106 L${cx + 10.5} 88`, fill: 'none', stroke: sd, 'stroke-width': 2.2, 'stroke-linejoin': 'round'}),
      s('path', {d: `M${cx + 18} 104 L${cx + 30} 104 L${cx + 30} 118 L${cx + 18} 118 Z`, fill: 'none', stroke: sd, 'stroke-width': 1.2}));
  } else {
    const coat = f.attire === 'blazer' ? pick(prng(fnv1a(String(id) + ':blazer')), ['#2D3A4F', '#3E4247', '#5A4A3E', '#24384A']) : '#FBFCFC';
    const coatLine = f.attire === 'blazer' ? 'rgba(0,0,0,0.25)' : '#D3DCDF';
    const shirt = SHIRTS[f.shirt];
    torso.append(s('path', {d: body, fill: coat, stroke: coatLine, 'stroke-width': 1}));
    if (f.female) {
      torso.append(s('path', {d: `M${cx - 12} 88.5 L${cx} 112 L${cx + 12} 88.5 Z`, fill: shirt}),
        s('path', {d: `M${cx - 7.5} 88.5 L${cx} 101 L${cx + 7.5} 88.5 Z`, fill: skin}));
    } else {
      torso.append(s('path', {d: `M${cx - 12} 88.5 L${cx} 114 L${cx + 12} 88.5 Z`, fill: shirt}),
        s('path', {d: `M${cx - 8} 88 L${cx - 1} 96 L${cx - 4.5} 99 Z M${cx + 8} 88 L${cx + 1} 96 L${cx + 4.5} 99 Z`, fill: shirt === '#F3F5F6' ? '#E3E7EA' : '#FFFFFF', opacity: 0.85}));
      if (f.tie >= 0) torso.append(s('path', {d: `M${cx - 2.6} 95.5 L${cx + 2.6} 95.5 L${cx + 3.8} 112 L${cx} 117 L${cx - 3.8} 112 Z`, fill: TIES[f.tie]}));
    }
    // Lapels.
    torso.append(s('path', {d: `M${cx - 12} 88.5 L${cx - 3} 115 L${cx - 9} 122 M${cx + 12} 88.5 L${cx + 3} 115 L${cx + 9} 122`, fill: 'none', stroke: coatLine, 'stroke-width': 1.6, 'stroke-linejoin': 'round'}));
  }

  // Neck, with a shadow under the chin.
  torso.append(s('path', {d: `M${cx - 8} ${cy + 12} L${cx - 8.6} 90 Q${cx} 95 ${cx + 8.6} 90 L${cx + 8} ${cy + 12} Z`, fill: skin}),
    s('path', {d: `M${cx - 8.2} ${cy + 15} Q${cx} ${cy + ry + 6} ${cx + 8.2} ${cy + 15} L${cx + 8} ${cy + 12} L${cx - 8} ${cy + 12} Z`, fill: shade, opacity: 0.75}));
  if (f.attire === 'scrubs') torso.append(s('path', {d: `M${cx - 10.5} 88 L${cx} 106 L${cx + 10.5} 88`, fill: 'none', stroke: SCRUBS[f.scrubs][1], 'stroke-width': 2.2, 'stroke-linejoin': 'round'}));

  // Stethoscope around the neck.
  if (f.stetho) {
    torso.append(s('path', {d: `M${cx - 12} 88 C${cx - 15} 99 ${cx - 12} 107 ${cx - 6} 109 M${cx + 12} 88 C${cx + 16} 98 ${cx + 17} 106 ${cx + 17} 112`, fill: 'none', stroke: '#3B4149', 'stroke-width': 2.2, 'stroke-linecap': 'round'}),
      s('circle', {cx: cx + 17, cy: 114.5, r: 3.6, fill: '#AEB6BD', stroke: '#3B4149', 'stroke-width': 1.4}));
  }

  g.append(torso);

  // Ears, head and face shape.
  const head = `M${cx - rx} ${cy} C${cx - rx} ${f1(cy - ry * 1.34)} ${cx + rx} ${f1(cy - ry * 1.34)} ${cx + rx} ${cy}`
    + ` C${cx + rx} ${f1(cy + ry * f.face.jawW)} ${f1(cx + rx * f.face.jawD + 2)} ${cy + ry} ${cx} ${cy + ry}`
    + ` C${f1(cx - rx * f.face.jawD - 2)} ${cy + ry} ${cx - rx} ${f1(cy + ry * f.face.jawW)} ${cx - rx} ${cy} Z`;
  if (f.hair !== 'hijab') {
    for (const side of [-1, 1]) {
      g.append(s('ellipse', {cx: cx + side * (rx - 0.5), cy: cy + 3, rx: 3.6, ry: 5.4, fill: skin}),
        s('ellipse', {cx: cx + side * (rx + 0.4), cy: cy + 3, rx: 1.5, ry: 3, fill: shade, opacity: 0.7}));
    }
  }
  g.append(s('path', {d: head, fill: skin}));
  // A soft shade on one side of the face.
  g.append(s('path', {d: `M${cx + rx * 0.55} ${cy - ry * 0.7} C${cx + rx * 1.05} ${cy - ry * 0.2} ${cx + rx * 1.02} ${cy + ry * 0.6} ${cx + rx * 0.35} ${cy + ry * 0.95} C${cx + rx * 0.8} ${cy + ry * 0.4} ${cx + rx * 0.85} ${cy - ry * 0.2} ${cx + rx * 0.55} ${cy - ry * 0.7} Z`, fill: shade, opacity: 0.35}));

  // Hijab front: frames the face.
  if (f.hair === 'hijab') {
    const hc = HIJABS[f.hijab];
    g.append(s('path', {d: `M${cx - rx - 6} ${cy + 8} C${cx - rx - 8} ${cy - ry - 13} ${cx + rx + 8} ${cy - ry - 13} ${cx + rx + 6} ${cy + 8}`
      + ` C${cx + rx + 6} ${cy + ry + 6} ${cx + 12} 92 ${cx} 93 C${cx - 12} 92 ${cx - rx - 6} ${cy + ry + 6} ${cx - rx - 6} ${cy + 8} Z`
      + ` M${cx - rx + 1.5} ${cy + 2} C${cx - rx + 1} ${cy + ry * 0.9} ${cx - 6} ${cy + ry + 0.5} ${cx} ${cy + ry + 0.5} C${cx + 6} ${cy + ry + 0.5} ${cx + rx - 1} ${cy + ry * 0.9} ${cx + rx - 1.5} ${cy + 2}`
      + ` C${cx + rx - 1} ${cy - ry * 1.0} ${cx - rx + 1} ${cy - ry * 1.0} ${cx - rx + 1.5} ${cy + 2} Z`, fill: hc, 'fill-rule': 'evenodd'}),
      s('path', {d: `M${cx - rx + 2} ${cy - ry * 0.55} C${cx - rx * 0.4} ${cy - ry * 0.95} ${cx + rx * 0.4} ${cy - ry * 0.95} ${cx + rx - 2} ${cy - ry * 0.55}`, fill: 'none', stroke: 'rgba(0,0,0,0.12)', 'stroke-width': 1.4}));
  }

  // Front hair.
  const top = cy - ry;
  const capOuter = v => `M${cx - rx - v} ${cy - 1} C${cx - rx - v} ${f1(cy - ry * 1.38 - v)} ${cx + rx + v} ${f1(cy - ry * 1.38 - v)} ${cx + rx + v} ${cy - 1}`;
  const P = f.part;
  const hairPath = {
    crop: () => capOuter(1.6) + ` L${cx + rx - 0.5} ${cy + 1} L${cx + rx - 1.6} ${f1(cy - ry * 0.3)} C${cx + rx * 0.6} ${f1(cy - ry * 0.72)} ${cx - rx * 0.6} ${f1(cy - ry * 0.72)} ${cx - rx + 1.6} ${f1(cy - ry * 0.3)} L${cx - rx + 0.5} ${cy + 1} Z`,
    buzz: () => capOuter(0.6) + ` L${cx + rx - 0.4} ${cy - 2} C${cx + rx * 0.62} ${f1(cy - ry * 0.78)} ${cx - rx * 0.62} ${f1(cy - ry * 0.78)} ${cx - rx + 0.4} ${cy - 2} Z`,
    fade: () => capOuter(2.2) + ` L${cx + rx - 0.6} ${cy - 5} C${cx + rx * 0.58} ${f1(cy - ry * 0.74)} ${cx - rx * 0.58} ${f1(cy - ry * 0.74)} ${cx - rx + 0.6} ${cy - 5} Z`,
    part: () => capOuter(2.4) + ` L${cx + rx - 0.4} ${cy + 1} L${cx + rx - 1.5} ${f1(cy - ry * 0.32)} C${cx + P * 4 + rx * 0.4} ${f1(cy - ry * 0.95)} ${cx + P * 3} ${f1(cy - ry * 0.62)} ${cx - P * 2} ${f1(cy - ry * 0.66)} C${cx - rx * 0.5} ${f1(cy - ry * 0.7)} ${cx - rx + 1} ${f1(cy - ry * 0.4)} ${cx - rx + 0.4} ${cy + 1} Z`,
    quiff: () => `M${cx - rx - 1.6} ${cy - 1} C${cx - rx - 2} ${f1(top - 8)} ${cx - 4} ${f1(top - 14)} ${cx + 6} ${f1(top - 11)} C${cx + rx + 3} ${f1(top - 8)} ${cx + rx + 2} ${cy - 10} ${cx + rx + 1.4} ${cy - 1}`
      + ` L${cx + rx - 1.4} ${f1(cy - ry * 0.3)} C${cx + rx * 0.5} ${f1(cy - ry * 0.68)} ${cx - rx * 0.5} ${f1(cy - ry * 0.72)} ${cx - rx + 1.4} ${f1(cy - ry * 0.3)} Z`,
    slick: () => capOuter(2) + ` L${cx + rx - 1.4} ${f1(cy - ry * 0.3)} C${cx + rx * 0.7} ${f1(cy - ry * 0.86)} ${cx - rx * 0.7} ${f1(cy - ry * 0.86)} ${cx - rx + 1.4} ${f1(cy - ry * 0.3)} Z`,
    wavy: () => f.female ? null : capOuter(3.6) + ` L${cx + rx} ${cy + 2} L${cx + rx - 1} ${f1(cy - ry * 0.35)} C${cx + rx * 0.5} ${f1(cy - ry * 0.5)} ${cx + 2} ${f1(cy - ry * 0.75)} ${cx - 3} ${f1(cy - ry * 0.6)} C${cx - rx * 0.6} ${f1(cy - ry * 0.5)} ${cx - rx} ${f1(cy - ry * 0.4)} ${cx - rx - 0.5} ${cy + 2} Z`,
    curly: () => null,
    receding: () => `M${cx - rx - 1.2} ${cy + 1} C${cx - rx - 1.6} ${cy - 10} ${cx - rx + 2} ${f1(top + 2)} ${cx - rx + 5} ${f1(cy - ry * 0.55)} L${cx - rx + 3} ${cy + 1} Z`
      + ` M${cx + rx + 1.2} ${cy + 1} C${cx + rx + 1.6} ${cy - 10} ${cx + rx - 2} ${f1(top + 2)} ${cx + rx - 5} ${f1(cy - ry * 0.55)} L${cx + rx - 3} ${cy + 1} Z`
      + ` M${cx - 6} ${f1(top + 1.2)} C${cx - 3} ${f1(top - 1)} ${cx + 3} ${f1(top - 1)} ${cx + 6} ${f1(top + 1.2)} C${cx + 3} ${f1(top + 3.4)} ${cx - 3} ${f1(top + 3.4)} ${cx - 6} ${f1(top + 1.2)} Z`,
    bald: () => `M${cx - rx - 1.2} ${cy + 1} C${cx - rx - 1.4} ${cy - 8} ${cx - rx + 1} ${cy - 12} ${cx - rx + 3} ${cy - 13} L${cx - rx + 3} ${cy + 1} Z`
      + ` M${cx + rx + 1.2} ${cy + 1} C${cx + rx + 1.4} ${cy - 8} ${cx + rx - 1} ${cy - 12} ${cx + rx - 3} ${cy - 13} L${cx + rx - 3} ${cy + 1} Z`,
    // Women's styles: the hairline frames the face, covering the ears for long hair.
    long: () => capOuter(3) + ` L${cx + rx + 3} ${cy + 18} L${cx + rx - 1} ${cy + 16} L${cx + rx - 1.5} ${f1(cy - ry * 0.35)} C${cx + rx * 0.55} ${f1(cy - ry * 0.75)} ${cx + 2} ${f1(cy - ry * 0.85)} ${cx} ${f1(cy - ry * 0.86)} C${cx - 2} ${f1(cy - ry * 0.85)} ${cx - rx * 0.55} ${f1(cy - ry * 0.75)} ${cx - rx + 1.5} ${f1(cy - ry * 0.35)} L${cx - rx + 1} ${cy + 16} L${cx - rx - 3} ${cy + 18} Z`,
    locs: () => capOuter(3.4) + ` L${cx + rx + 3} ${cy + 20} L${cx + rx - 1} ${cy + 16} L${cx + rx - 1.5} ${f1(cy - ry * 0.4)} C${cx + rx * 0.5} ${f1(cy - ry * 0.75)} ${cx - rx * 0.5} ${f1(cy - ry * 0.75)} ${cx - rx + 1.5} ${f1(cy - ry * 0.4)} L${cx - rx + 1} ${cy + 16} L${cx - rx - 3} ${cy + 20} Z`,
    layered: () => capOuter(3.4) + ` L${cx + rx + 3} ${cy + 14} L${cx + rx - 1.4} ${cy + 8} L${cx + rx - 2} ${f1(cy - ry * 0.4)} C${cx + rx * 0.4} ${f1(cy - ry * 0.55)} ${cx - P * 2} ${f1(cy - ry * 0.7)} ${cx - P * 6} ${f1(cy - ry * 0.9)} C${cx - rx * 0.6} ${f1(cy - ry * 0.7)} ${cx - rx + 1} ${f1(cy - ry * 0.4)} ${cx - rx + 1} ${cy + 8} L${cx - rx - 3} ${cy + 14} Z`,
    bob: () => capOuter(4) + ` C${cx + rx + 6} ${cy + 10} ${cx + rx + 5} ${cy + 20} ${cx + rx + 2} ${cy + 22} L${cx + rx - 2} ${cy + 20} L${cx + rx - 2} ${f1(cy - ry * 0.3)} C${cx + rx * 0.3} ${f1(cy - ry * 0.4)} ${cx - rx * 0.2} ${f1(cy - ry * 0.45)} ${cx - rx * 0.6} ${f1(cy - ry * 0.25)} C${cx - rx + 1} ${f1(cy - ry * 0.1)} ${cx - rx + 2} ${cy + 8} ${cx - rx + 2} ${cy + 20} L${cx - rx - 2} ${cy + 22} C${cx - rx - 5} ${cy + 20} ${cx - rx - 6} ${cy + 10} ${cx - rx - 4} ${cy - 1} Z`,
    pixie: () => capOuter(2.6) + ` L${cx + rx - 0.4} ${cy + 3} L${cx + rx - 1.4} ${f1(cy - ry * 0.4)} C${cx + rx * 0.4} ${f1(cy - ry * 0.4)} ${cx - P * 4} ${f1(cy - ry * 0.45)} ${cx - P * 10} ${f1(cy - ry * 0.25)} C${cx - rx * 0.9} ${f1(cy - ry * 0.45)} ${cx - rx + 1} ${f1(cy - ry * 0.5)} ${cx - rx + 0.4} ${cy + 3} Z`,
    bun: () => capOuter(1.8) + ` L${cx + rx - 0.6} ${cy + 2} L${cx + rx - 1.6} ${f1(cy - ry * 0.4)} C${cx + rx * 0.5} ${f1(cy - ry * 0.85)} ${cx - rx * 0.5} ${f1(cy - ry * 0.85)} ${cx - rx + 1.6} ${f1(cy - ry * 0.4)} L${cx - rx + 0.6} ${cy + 2} Z`,
    pony: () => capOuter(1.8) + ` L${cx + rx - 0.6} ${cy + 2} L${cx + rx - 1.6} ${f1(cy - ry * 0.4)} C${cx + rx * 0.4} ${f1(cy - ry * 0.8)} ${cx - P * 3} ${f1(cy - ry * 0.95)} ${cx - P * 5} ${f1(cy - ry * 0.9)} C${cx - rx * 0.6} ${f1(cy - ry * 0.7)} ${cx - rx + 1.6} ${f1(cy - ry * 0.5)} ${cx - rx + 0.6} ${cy + 2} Z`,
    hijab: () => null
  };
  if (f.hair === 'bun') g.append(s('circle', {cx, cy: f1(top - 7), r: 8.5, fill: hairC}));
  if (f.hair === 'curly' || (f.hair === 'wavy' && f.female)) {
    // A ring of curls (or soft waves) around the top of the head.
    const n = f.hair === 'curly' ? 11 : 9, rr = f.hair === 'curly' ? 6.2 : 7;
    const cap = s('g', {fill: hairC});
    for (let i = 0; i < n; i++) {
      const a = Math.PI * (1.02 + i / (n - 1) * 0.96);
      cap.append(s('circle', {cx: f1(cx + Math.cos(a) * (rx + 1.5)), cy: f1(cy - 3 + Math.sin(a) * (ry * 1.02 + 1.5)), r: rr}));
    }
    cap.append(s('path', {d: capOuter(2.5) + ` L${cx + rx - 1} ${cy - 2} C${cx + rx * 0.5} ${f1(cy - ry * 0.62)} ${cx - rx * 0.5} ${f1(cy - ry * 0.62)} ${cx - rx + 1} ${cy - 2} Z`}));
    if (f.female) cap.append(s('path', {d: `M${cx - rx - 2} ${cy - 4} C${cx - rx - 8} ${cy + 8} ${cx - rx - 6} ${cy + 22} ${cx - rx} ${cy + 26} L${cx - rx + 1} ${cy + 4} Z M${cx + rx + 2} ${cy - 4} C${cx + rx + 8} ${cy + 8} ${cx + rx + 6} ${cy + 22} ${cx + rx} ${cy + 26} L${cx + rx - 1} ${cy + 4} Z`}));
    g.append(cap);
  }
  const hp = hairPath[f.hair] && hairPath[f.hair]();
  if (hp) g.append(s('path', {d: hp, fill: hairC, 'fill-rule': 'evenodd'}));

  // Facial hair.
  const fh = f.hairColor === 'silver' ? '#B9B5AE' : f.hairColor === 'blonde' ? '#B08C55' : hairC;
  if (f.facial === 'beard' || f.facial === 'short-beard') {
    const d = f.facial === 'beard' ? 4 : 1.6;
    g.append(s('path', {d: `M${cx - rx + 0.6} ${cy + 2} C${cx - rx + 0.5} ${cy + ry * 0.75} ${cx - 8} ${cy + ry + d} ${cx} ${cy + ry + d} C${cx + 8} ${cy + ry + d} ${cx + rx - 0.5} ${cy + ry * 0.75} ${cx + rx - 0.6} ${cy + 2}`
      + ` C${cx + rx - 3} ${cy + 10} ${cx + 9} ${cy + 12} ${cx + 6} ${cy + 12.5} C${cx + 3} ${cy + 11.5} ${cx - 3} ${cy + 11.5} ${cx - 6} ${cy + 12.5} C${cx - 9} ${cy + 12} ${cx - rx + 3} ${cy + 10} ${cx - rx + 0.6} ${cy + 2} Z`
      + ` M${cx - 5.5} ${cy + 16.2} C${cx - 2} ${cy + 18.6} ${cx + 2} ${cy + 18.6} ${cx + 5.5} ${cy + 16.2} C${cx + 2.5} ${cy + 15.4} ${cx - 2.5} ${cy + 15.4} ${cx - 5.5} ${cy + 16.2} Z`,
      fill: fh, 'fill-rule': 'evenodd', opacity: f.facial === 'beard' ? 1 : 0.9}));
  } else if (f.facial === 'goatee') {
    g.append(s('path', {d: `M${cx - 6} ${cy + 13} C${cx - 3} ${cy + 11.6} ${cx + 3} ${cy + 11.6} ${cx + 6} ${cy + 13} L${cx + 5} ${cy + 14.6} L${cx - 5} ${cy + 14.6} Z M${cx - 4.5} ${cy + 18.4} C${cx - 3} ${cy + ry + 2} ${cx + 3} ${cy + ry + 2} ${cx + 4.5} ${cy + 18.4} C${cx + 2} ${cy + 19.4} ${cx - 2} ${cy + 19.4} ${cx - 4.5} ${cy + 18.4} Z`, fill: fh}));
  } else if (f.facial === 'mustache') {
    g.append(s('path', {d: `M${cx - 7} ${cy + 14} C${cx - 4} ${cy + 11.4} ${cx + 4} ${cy + 11.4} ${cx + 7} ${cy + 14} C${cx + 4} ${cy + 13.4} ${cx - 4} ${cy + 13.4} ${cx - 7} ${cy + 14} Z`, fill: fh, stroke: fh, 'stroke-width': 1.6, 'stroke-linejoin': 'round'}));
  } else if (f.facial === 'stubble') {
    g.append(s('path', {d: `M${cx - rx + 1} ${cy + 4} C${cx - rx + 1} ${cy + ry * 0.8} ${cx - 8} ${cy + ry} ${cx} ${cy + ry} C${cx + 8} ${cy + ry} ${cx + rx - 1} ${cy + ry * 0.8} ${cx + rx - 1} ${cy + 4} C${cx + rx - 5} ${cy + 12} ${cx + 6} ${cy + 11} ${cx} ${cy + 11} C${cx - 6} ${cy + 11} ${cx - rx + 5} ${cy + 12} ${cx - rx + 1} ${cy + 4} Z`, fill: fh, opacity: 0.22}));
  }

  // Brows, eyes, nose, mouth.
  const gap = f.eyeGap, ey = cy + 1.5, by = cy - 4.6;
  const brows = [
    side => `M${cx + side * (gap - 3.6)} ${by + 0.4} Q${cx + side * gap} ${by - 1.6} ${cx + side * (gap + 3.6)} ${by + 0.2}`,
    side => `M${cx + side * (gap - 3.8)} ${by + 0.8} L${cx + side * (gap + 0.5)} ${by - 1.2} L${cx + side * (gap + 3.6)} ${by + 0.4}`,
    side => `M${cx + side * (gap - 3.6)} ${by} L${cx + side * (gap + 3.6)} ${by - 0.6}`
  ][f.brow];
  for (const side of [-1, 1]) {
    g.append(s('path', {d: brows(side), fill: 'none', stroke: browC, 'stroke-width': f.female ? 1.7 : 2.3, 'stroke-linecap': 'round'}),
      s('ellipse', {cx: cx + side * gap, cy: ey, rx: 2.1, ry: 2.5, fill: '#2A211C'}),
      s('circle', {cx: cx + side * gap + 0.7, cy: ey - 0.9, r: 0.7, fill: '#FFFFFF'}));
    if (f.lashes) g.append(s('path', {d: `M${cx + side * (gap + 1.6)} ${ey - 1.8} L${cx + side * (gap + 3.2)} ${ey - 2.9}`, stroke: '#2A211C', 'stroke-width': 0.9, 'stroke-linecap': 'round'}));
    if (f.blush) g.append(s('ellipse', {cx: cx + side * (gap + 2.8), cy: ey + 7, rx: 3.6, ry: 2.2, fill: '#E58E8E', opacity: 0.22}));
  }
  g.append(s('path', {d: `M${cx - 0.6} ${ey + 2} Q${cx - 2.8} ${ey + 8.6} ${cx - 0.6} ${ey + 9.2} Q${cx + 1.4} ${ey + 9.8} ${cx + 2.8} ${ey + 8.6}`, fill: 'none', stroke: shade, 'stroke-width': 1.5, 'stroke-linecap': 'round'}));
  const my = ey + 13.4;
  const mouths = [
    () => s('path', {d: `M${cx - 5.6} ${my} Q${cx} ${my + 4.6} ${cx + 5.6} ${my}`, fill: 'none', stroke: '#7A3B33', 'stroke-width': 1.7, 'stroke-linecap': 'round'}),
    () => s('path', {d: `M${cx - 6.4} ${my - 0.4} Q${cx} ${my + 1.2} ${cx + 6.4} ${my - 0.4} Q${cx} ${my + 7.2} ${cx - 6.4} ${my - 0.4} Z`, fill: '#FFFFFF', stroke: '#7A3B33', 'stroke-width': 1.3, 'stroke-linejoin': 'round'}),
    () => s('path', {d: `M${cx - 4.6} ${my + 0.4} Q${cx} ${my + 3.4} ${cx + 4.6} ${my + 0.4}`, fill: 'none', stroke: '#7A3B33', 'stroke-width': 1.6, 'stroke-linecap': 'round'}),
    () => s('path', {d: `M${cx - 6} ${my - 0.2} Q${cx} ${my + 0.8} ${cx + 6} ${my - 0.2} Q${cx} ${my + 6} ${cx - 6} ${my - 0.2} Z`, fill: lip, stroke: '#7A3B33', 'stroke-width': 1, 'stroke-linejoin': 'round'})
  ];
  if (!(f.facial === 'beard' && f.smile === 2)) g.append(mouths[f.smile]());
  else g.append(mouths[0]());

  // Glasses.
  if (f.glasses !== 'none') {
    const fc = FRAMES[f.frame], gs = s('g', {fill: 'none', stroke: fc, 'stroke-width': f.glasses === 'browline' ? 1.4 : 1.6});
    for (const side of [-1, 1]) {
      const x = cx + side * gap;
      if (f.glasses === 'round') gs.append(s('circle', {cx: x, cy: ey, r: 5.4}));
      else if (f.glasses === 'oval') gs.append(s('ellipse', {cx: x, cy: ey, rx: 6, ry: 4.6}));
      else gs.append(s('rect', {x: x - 6, y: ey - 4.4, width: 12, height: 8.8, rx: f.glasses === 'rect' ? 2.4 : 3.2}));
      if (f.glasses === 'browline') gs.append(s('path', {d: `M${x - 6} ${ey - 3.4} Q${x} ${ey - 5.8} ${x + 6} ${ey - 3.4}`, 'stroke-width': 2.8}));
      gs.append(s('path', {d: `M${x + side * 6} ${ey - 1} L${cx + side * (rx - 0.5)} ${ey - 2}`}));
    }
    gs.append(s('path', {d: `M${cx - gap + 5.6} ${ey - 0.6} Q${cx} ${ey - 2.6} ${cx + gap - 5.6} ${ey - 0.6}`}));
    g.append(gs);
  }
  return svg;
}
