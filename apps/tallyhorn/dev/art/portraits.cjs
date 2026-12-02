'use strict';
// Player headshots and account portraits, drawn for the App: a head-and-shoulders portrait on a plain background, as
// ESPN shows its player headshots. Every player gets his own face from a seeded choice of skin tone, face shape, eyes,
// brows, nose, mouth, hair style and colour, facial hair and accessories, in his club's jersey with his number. No two
// players of the league share the same combination. These are invented people, not likenesses of anyone.
const {n, esc, rng, mix, shade, svg} = require('./svg.cjs');
const {CLUBS} = require('./crests.cjs');

const SKIN = ['#f3d5bf', '#eac3a3', '#e0b088', '#cf9a6c', '#b98056', '#9e6842', '#875535', '#6e452b', '#583623', '#43291b'];
const HAIR = {black: '#17120f', darkbrown: '#352216', brown: '#5a3a22', auburn: '#7b3a1d', dirtyblond: '#9c7a46', blond: '#c9a35d', grey: '#8f8b86'};
const EYES = {darkbrown: '#3b2416', brown: '#5e3a1f', hazel: '#7a6a35', green: '#4f7a4a', blue: '#4d7ea8', grey: '#6f7f88'};
const STYLES = ['bald', 'buzz', 'crop', 'flattop', 'afro', 'curls', 'locs', 'cornrows', 'sidepart', 'slick', 'bun', 'waves', 'fohawk', 'receding'];
const BEARDS = ['none', 'stubble', 'short', 'full', 'goatee', 'moustache', 'chinstrap'];

// The choices for one person. Darker skin tones draw mostly dark hair and eyes; lighter tones draw more colours.
function choose(r, {styles = STYLES, beards = BEARDS} = {}) {
  const skin = r.int(0, SKIN.length - 1), dark = skin >= 5;
  const hairColor = r.weighted(dark ? [['black', 7], ['darkbrown', 3], ['grey', 0.3]]
    : [['black', 2], ['darkbrown', 3], ['brown', 3], ['auburn', 1.2], ['dirtyblond', 1.5], ['blond', 1.2], ['grey', 0.4]]);
  const style = r.weighted(styles.map(s => [s, dark ? ({afro: 2, locs: 2, cornrows: 2, waves: 2, flattop: 1.5, buzz: 2, bald: 1.2, curls: 1.2, fohawk: 1})[s] || 0.5
    : ({crop: 2, sidepart: 2, slick: 1.5, bun: 1, curls: 1.2, buzz: 1.5, bald: 0.6, receding: 1.2, fohawk: 1})[s] || 0.25]));
  return {skin, hairColor, style, beard: r.weighted(beards.map(b => [b, b === 'none' ? 4 : 1.2])),
    eyes: r.weighted(dark ? [['darkbrown', 6], ['brown', 3], ['hazel', 1]] : [['darkbrown', 2], ['brown', 3], ['hazel', 2], ['green', 1.4], ['blue', 2], ['grey', 0.6]]),
    w: 17 + r.next() * 4, h: 22 + r.next() * 3.5, jaw: 0.55 + r.next() * 0.32, brow: r.pick(['straight', 'arched', 'angled']), browW: 1.7 + r.next() * 1.2,
    eyeShape: r.pick(['round', 'almond', 'hooded']), nose: 3.4 + r.next() * 2.4, mouth: r.pick(['neutral', 'smile', 'grin', 'smirk']),
    ear: 3.2 + r.next() * 1.2, headband: r.next() < 0.1, tilt: (r.next() - 0.5) * 5};
}
const signature = c => [c.skin, c.hairColor, c.style, c.beard, c.eyes, c.mouth].join('|');

// The drawing for one person's choices. top: the clothes ({kind: 'jersey', p, s, a, l, number} or {kind: 'sweater', p}).
function draw(c, top, title, bg) {
  const cx = 60, cy = 52, {w, h, jaw} = c, skin = SKIN[c.skin], hair = HAIR[c.hairColor], line = shade(skin, -0.45), top0 = cy - h;
  const head = 'M' + n(cx - w) + ' ' + n(cy - 2) + 'C' + n(cx - w) + ' ' + n(cy - h * 0.9) + ' ' + n(cx - w * 0.6) + ' ' + n(top0) + ' ' + cx + ' ' + n(top0)
    + 'C' + n(cx + w * 0.6) + ' ' + n(top0) + ' ' + n(cx + w) + ' ' + n(cy - h * 0.9) + ' ' + n(cx + w) + ' ' + n(cy - 2)
    + 'C' + n(cx + w) + ' ' + n(cy + h * 0.45) + ' ' + n(cx + w * jaw) + ' ' + n(cy + h * 0.95) + ' ' + cx + ' ' + n(cy + h)
    + 'C' + n(cx - w * jaw) + ' ' + n(cy + h * 0.95) + ' ' + n(cx - w) + ' ' + n(cy + h * 0.45) + ' ' + n(cx - w) + ' ' + n(cy - 2) + 'Z';
  const hairline = cy - h * (c.style === 'receding' ? 0.48 : 0.36), ex = 8 + (w - 19) * 0.3, ey = cy + 1, my = cy + h * 0.6;
  const back = [], front = [];
  // The hair above a hairline that dips toward the temples, clipped to the head.
  const cap = (opacity = 1) => '<path d="M0 0H120V' + n(hairline + 6) + 'H' + n(cx + w) + 'C' + n(cx + w * 0.55) + ' ' + n(hairline - 1.5) + ' ' + n(cx - w * 0.55) + ' ' + n(hairline - 1.5) + ' ' + n(cx - w) + ' ' + n(hairline + 6) + 'H0Z" fill="' + hair + '" clip-path="url(#head)"' + (opacity < 1 ? ' opacity="' + opacity + '"' : '') + '/>';
  const sideburns = '<path d="M' + n(cx - w) + ' ' + n(hairline - 2) + 'h3.2v' + n(cy - hairline) + 'h-3.2Z M' + n(cx + w - 3.2) + ' ' + n(hairline - 2) + 'h3.2v' + n(cy - hairline) + 'h-3.2Z" fill="' + hair + '" clip-path="url(#head)"/>';
  const dome = (lift, opacity = 1) => '<path d="M' + n(cx - w - 0.6) + ' ' + n(hairline + 2) + 'C' + n(cx - w - 1) + ' ' + n(top0 - lift) + ' ' + n(cx + w + 1) + ' ' + n(top0 - lift) + ' ' + n(cx + w + 0.6) + ' ' + n(hairline + 2) + 'Z" fill="' + hair + '"' + (opacity < 1 ? ' opacity="' + opacity + '"' : '') + '/>';
  switch (c.style) {
    case 'bald': front.push('<ellipse cx="' + n(cx - 5) + '" cy="' + n(top0 + 6) + '" rx="7" ry="3.5" fill="#ffffff" opacity=".22"/>'); break;
    case 'buzz': front.push(cap(0.6), sideburns); break;
    case 'receding': front.push(cap(0.85), sideburns, '<ellipse cx="' + cx + '" cy="' + n(hairline + 1) + '" rx="' + n(w * 0.45) + '" ry="4" fill="' + skin + '"/>'); break;
    case 'crop': front.push(dome(3), cap(), sideburns, '<path d="M' + n(cx - 10) + ' ' + n(hairline + 1) + 'l3 3l3 -3l3 3l3 -3l3 3l3 -3l2 2" fill="none" stroke="' + hair + '" stroke-width="2"/>'); break;
    case 'flattop': front.push(cap(0.55), sideburns, '<path d="M' + n(cx - w + 1.5) + ' ' + n(hairline - 1) + 'V' + n(top0 - 3) + 'Q' + n(cx - w + 2) + ' ' + n(top0 - 7) + ' ' + n(cx - w + 6) + ' ' + n(top0 - 7) + 'H' + n(cx + w - 6) + 'Q' + n(cx + w - 2) + ' ' + n(top0 - 7) + ' ' + n(cx + w - 1.5) + ' ' + n(top0 - 3) + 'V' + n(hairline - 1) + 'Z" fill="' + hair + '"/>',
      '<path d="M' + n(cx - w + 4) + ' ' + n(top0 - 5) + 'H' + n(cx + w - 4) + '" stroke="' + shade(hair, 0.22) + '" stroke-width=".8"/>'); break;
    case 'afro': back.push('<circle cx="' + cx + '" cy="' + n(cy - h * 0.38) + '" r="' + n(w + 9) + '" fill="' + hair + '"/>'); front.push(cap()); break;
    case 'curls': front.push(dome(2), cap(), ...Array.from({length: 9}, (_, i) => '<circle cx="' + n(cx - w + 2 + i * (2 * w - 4) / 8) + '" cy="' + n(top0 + 1 + (i % 2) * 3) + '" r="4.6" fill="' + hair + '"/>'),
      ...Array.from({length: 7}, (_, i) => '<circle cx="' + n(cx - w + 5 + i * (2 * w - 10) / 6) + '" cy="' + n(hairline - 1) + '" r="3.2" fill="' + shade(hair, 0.12) + '"/>')); break;
    case 'locs': back.push(...[-1, 1].flatMap(side => [0, 1, 2, 3].map(i => '<rect x="' + n(cx + side * (w - 2 + i * 2.6) - 2) + '" y="' + n(top0 + 4 + i) + '" width="4.4" height="' + n(h * 1.65 - i * 3) + '" rx="2.2" fill="' + hair + '"/>')));
      front.push(dome(3), cap(), ...[-9, -3, 3, 9].map(x => '<rect x="' + n(cx + x - 2) + '" y="' + n(hairline - 4) + '" width="4" height="' + (x % 2 ? 9 : 7) + '" rx="2" fill="' + hair + '"/>')); break;
    case 'cornrows': front.push(dome(1), cap(), ...[-12, -8, -4, 0, 4, 8, 12].map(x => '<path d="M' + n(cx + x) + ' ' + n(hairline) + 'L' + n(cx + x * 0.55) + ' ' + n(top0 + 1) + '" stroke="' + shade(hair, 0.3) + '" stroke-width=".9"/>')); break;
    case 'sidepart': front.push(dome(4), cap(), sideburns, '<path d="M' + n(cx - w) + ' ' + n(hairline + 3) + 'C' + n(cx - 6) + ' ' + n(hairline - 6) + ' ' + n(cx + 8) + ' ' + n(hairline - 2) + ' ' + n(cx + w + 1) + ' ' + n(hairline + 4) + 'L' + n(cx + w) + ' ' + n(hairline - 4) + 'Z" fill="' + hair + '"/>',
      '<path d="M' + n(cx - 7) + ' ' + n(top0 + 3) + 'L' + n(cx - 9) + ' ' + n(hairline - 1) + '" stroke="' + shade(hair, 0.35) + '" stroke-width="1.1"/>'); break;
    case 'slick': front.push(dome(5), cap(), sideburns, ...[-8, -2, 4, 10].map(x => '<path d="M' + n(cx + x) + ' ' + n(hairline) + 'Q' + n(cx + x + 2) + ' ' + n(top0 + 2) + ' ' + n(cx + x + 6) + ' ' + n(top0 - 2) + '" fill="none" stroke="' + shade(hair, 0.3) + '" stroke-width=".9"/>')); break;
    case 'bun': front.push(dome(2), cap(), sideburns, '<circle cx="' + cx + '" cy="' + n(top0 - 4) + '" r="6.5" fill="' + hair + '"/><path d="M' + n(cx - 6) + ' ' + n(top0 + 1) + 'h12" stroke="' + shade(hair, 0.35) + '" stroke-width="1.2"/>'); break;
    case 'waves': front.push(dome(1), cap(), ...[0, 1, 2].map(i => '<path d="M' + n(cx - w + 4 + i * 3) + ' ' + n(hairline - 2 - i * 3) + 'Q' + cx + ' ' + n(top0 - 3 + i * 3) + ' ' + n(cx + w - 4 - i * 3) + ' ' + n(hairline - 2 - i * 3) + '" fill="none" stroke="' + shade(hair, 0.28) + '" stroke-width=".9"/>')); break;
    case 'fohawk': front.push(cap(0.55), sideburns, '<path d="M' + n(cx - 7) + ' ' + n(hairline) + 'L' + n(cx - 6) + ' ' + n(top0 - 6) + 'Q' + cx + ' ' + n(top0 - 11) + ' ' + n(cx + 6) + ' ' + n(top0 - 6) + 'L' + n(cx + 7) + ' ' + n(hairline) + 'Z" fill="' + hair + '"/>'); break;
    case 'long': back.push('<path d="M' + n(cx - w - 5) + ' ' + n(cy - 6) + 'C' + n(cx - w - 7) + ' ' + n(top0 - 8) + ' ' + n(cx + w + 7) + ' ' + n(top0 - 8) + ' ' + n(cx + w + 5) + ' ' + n(cy - 6) + 'L' + n(cx + w + 9) + ' 96H' + n(cx - w - 9) + 'Z" fill="' + hair + '"/>');
      front.push(dome(4), cap(), '<path d="M' + n(cx - w) + ' ' + n(hairline + 8) + 'C' + n(cx - 8) + ' ' + n(hairline - 4) + ' ' + n(cx + 6) + ' ' + n(hairline - 6) + ' ' + n(cx + w) + ' ' + n(hairline + 6) + 'L' + n(cx + w) + ' ' + n(top0 + 4) + 'H' + n(cx - w) + 'Z" fill="' + hair + '"/>'); break;
    case 'bob': back.push('<path d="M' + n(cx - w - 5) + ' ' + n(cy - 4) + 'C' + n(cx - w - 6) + ' ' + n(top0 - 7) + ' ' + n(cx + w + 6) + ' ' + n(top0 - 7) + ' ' + n(cx + w + 5) + ' ' + n(cy - 4) + 'L' + n(cx + w + 6) + ' ' + n(cy + h * 0.7) + 'H' + n(cx - w - 6) + 'Z" fill="' + hair + '"/>');
      front.push(dome(4), cap(), '<path d="M' + n(cx - w) + ' ' + n(hairline + 6) + 'H' + n(cx + w) + 'V' + n(top0 + 4) + 'H' + n(cx - w) + 'Z" fill="' + hair + '"/>'); break;
    default: front.push(cap());
  }
  if (c.headband) front.push('<rect x="' + n(cx - w - 1) + '" y="' + n(hairline - 1) + '" width="' + n(2 * w + 2) + '" height="4.4" rx="1.5" fill="' + (top.a || '#ffffff') + '"/>');
  // Facial hair: the lower face (clipped to the head), a goatee, a moustache or a strap along the jaw.
  const lower = 'M' + n(cx - w - 1) + ' ' + n(cy + 2) + 'C' + n(cx - w + 2) + ' ' + n(cy + 10) + ' ' + n(cx - 10) + ' ' + n(cy + 12) + ' ' + cx + ' ' + n(cy + 12)
    + 'C' + n(cx + 10) + ' ' + n(cy + 12) + ' ' + n(cx + w - 2) + ' ' + n(cy + 10) + ' ' + n(cx + w + 1) + ' ' + n(cy + 2) + 'V120H' + n(cx - w - 1) + 'Z';
  const beard = {none: '', stubble: '<path d="' + lower + '" fill="' + hair + '" opacity=".2" clip-path="url(#head)"/>',
    short: '<path d="' + lower + '" fill="' + hair + '" opacity=".75" clip-path="url(#head)"/>',
    full: '<path d="' + lower + '" fill="' + hair + '" clip-path="url(#head)"/><path d="M' + n(cx - w * jaw + 1) + ' ' + n(cy + h * 0.9) + 'Q' + cx + ' ' + n(cy + h + 5.5) + ' ' + n(cx + w * jaw - 1) + ' ' + n(cy + h * 0.9) + 'Z" fill="' + hair + '"/>',
    goatee: '<path d="M' + n(cx - 7.5) + ' ' + n(my - 2.5) + 'Q' + cx + ' ' + n(my - 5) + ' ' + n(cx + 7.5) + ' ' + n(my - 2.5) + 'L' + n(cx + 6) + ' ' + n(cy + h - 1) + 'Q' + cx + ' ' + n(cy + h + 2.5) + ' ' + n(cx - 6) + ' ' + n(cy + h - 1) + 'Z" fill="' + hair + '"/>',
    moustache: '<path d="M' + n(cx - 7.5) + ' ' + n(my - 1.2) + 'Q' + cx + ' ' + n(my - 5.5) + ' ' + n(cx + 7.5) + ' ' + n(my - 1.2) + 'Q' + cx + ' ' + n(my - 2.6) + ' ' + n(cx - 7.5) + ' ' + n(my - 1.2) + 'Z" fill="' + hair + '"/>',
    chinstrap: '<path d="M' + n(cx - w + 0.5) + ' ' + n(cy + 3) + 'C' + n(cx - w + 1) + ' ' + n(cy + h * 0.5) + ' ' + n(cx - w * jaw) + ' ' + n(cy + h * 0.93) + ' ' + cx + ' ' + n(cy + h - 0.5)
      + 'C' + n(cx + w * jaw) + ' ' + n(cy + h * 0.93) + ' ' + n(cx + w - 1) + ' ' + n(cy + h * 0.5) + ' ' + n(cx + w - 0.5) + ' ' + n(cy + 3) + '" fill="none" stroke="' + hair + '" stroke-width="3.2" clip-path="url(#head)"/>'}[c.beard] || '';
  const lip = mix(skin, '#8a3b3b', 0.45);
  const mouth = {neutral: '<path d="M' + n(cx - 6) + ' ' + n(my) + 'Q' + cx + ' ' + n(my + 1.2) + ' ' + n(cx + 6) + ' ' + n(my) + '" fill="none" stroke="' + lip + '" stroke-width="1.6" stroke-linecap="round"/>',
    smile: '<path d="M' + n(cx - 6.5) + ' ' + n(my - 1) + 'Q' + cx + ' ' + n(my + 4) + ' ' + n(cx + 6.5) + ' ' + n(my - 1) + '" fill="none" stroke="' + lip + '" stroke-width="1.7" stroke-linecap="round"/>',
    grin: '<path d="M' + n(cx - 7) + ' ' + n(my - 1) + 'Q' + cx + ' ' + n(my + 6) + ' ' + n(cx + 7) + ' ' + n(my - 1) + 'Z" fill="#ffffff" stroke="' + lip + '" stroke-width="1.5" stroke-linejoin="round"/>',
    smirk: '<path d="M' + n(cx - 6) + ' ' + n(my + 0.5) + 'Q' + n(cx + 1) + ' ' + n(my + 2) + ' ' + n(cx + 6.5) + ' ' + n(my - 1.5) + '" fill="none" stroke="' + lip + '" stroke-width="1.6" stroke-linecap="round"/>'}[c.mouth];
  const eyeRy = {round: 2.2, almond: 1.7, hooded: 1.8}[c.eyeShape];
  const eye = x => '<ellipse cx="' + n(x) + '" cy="' + n(ey) + '" rx="3.3" ry="' + eyeRy + '" fill="#ffffff"/><circle cx="' + n(x) + '" cy="' + n(ey + 0.1) + '" r="1.7" fill="' + EYES[c.eyes] + '"/>'
    + '<circle cx="' + n(x) + '" cy="' + n(ey + 0.1) + '" r=".8" fill="#111111"/><circle cx="' + n(x + 0.6) + '" cy="' + n(ey - 0.5) + '" r=".45" fill="#ffffff"/>'
    + '<path d="M' + n(x - 3.6) + ' ' + n(ey - 0.2) + 'Q' + n(x) + ' ' + n(ey - eyeRy - 1.6) + ' ' + n(x + 3.6) + ' ' + n(ey - 0.2) + '" fill="' + (c.eyeShape === 'hooded' ? skin : 'none') + '" stroke="' + line + '" stroke-width="1"/>';
  const browY = ey - 5.5, browColor = c.hairColor === 'blond' || c.hairColor === 'dirtyblond' ? shade(hair, -0.3) : c.style === 'bald' && c.beard === 'none' ? shade(skin, -0.6) : hair;
  const brow = (x, side) => '<path d="M' + n(x - 4.2 * side) + ' ' + n(browY + 0.8) + ({straight: 'L', arched: 'Q' + n(x) + ' ' + n(browY - 2.4) + ' ', angled: 'Q' + n(x + 1.5 * side) + ' ' + n(browY - 2) + ' '}[c.brow])
    + n(x + 4.2 * side) + ' ' + n(browY - (c.brow === 'straight' ? 0.6 : 0)) + '" fill="none" stroke="' + browColor + '" stroke-width="' + n(c.browW) + '" stroke-linecap="round"/>';
  const nose = '<path d="M' + n(cx - 1) + ' ' + n(ey + 1) + 'Q' + n(cx - 2) + ' ' + n(ey + 6) + ' ' + n(cx - c.nose * 0.6) + ' ' + n(ey + 9) + '" fill="none" stroke="' + shade(skin, -0.25) + '" stroke-width="1" opacity=".7"/>'
    + '<path d="M' + n(cx - c.nose) + ' ' + n(ey + 9.5) + 'Q' + cx + ' ' + n(ey + 12.4) + ' ' + n(cx + c.nose) + ' ' + n(ey + 9.5) + '" fill="none" stroke="' + shade(skin, -0.32) + '" stroke-width="1.4" stroke-linecap="round"/>';
  const ears = [-1, 1].map(side => '<ellipse cx="' + n(cx + side * (w - 0.5)) + '" cy="' + n(cy + 2) + '" rx="' + n(c.ear) + '" ry="6.2" fill="' + shade(skin, -0.06) + '"/>'
    + '<path d="M' + n(cx + side * (w + 0.8)) + ' ' + n(cy - 1) + 'q' + n(side * 1.6) + ' 3 0 6" fill="none" stroke="' + shade(skin, -0.3) + '" stroke-width=".9"/>').join('');
  const neck = '<path d="M' + n(cx - 9) + ' ' + n(cy + h - 9) + 'L' + (cx - 10) + ' 96H' + (cx + 10) + 'L' + n(cx + 9) + ' ' + n(cy + h - 9) + 'Z" fill="' + shade(skin, -0.14) + '"/>';
  const clothes = top.kind === 'jersey'
    ? '<path d="M2 120C4 100 22 92 40 90H80C98 92 116 100 118 120Z" fill="' + shade(skin, -0.05) + '"/>'
      + '<path d="M22 120C24 104 30 96 38 92H47C49 100 54 104 60 104C66 104 71 100 73 92H82C90 96 96 104 98 120Z" fill="' + top.p + '"/>'
      + '<path d="M47 92C49 100 54 104 60 104C66 104 71 100 73 92" fill="none" stroke="' + top.a + '" stroke-width="2.6"/>'
      + '<path d="M38 92C30 96 24 104 22 120M82 92C90 96 96 104 98 120" fill="none" stroke="' + top.a + '" stroke-width="2"/>'
      + '<text x="60" y="118.5" text-anchor="middle" font-family="system-ui,-apple-system,Segoe UI,Roboto,sans-serif" font-weight="800" font-size="13" fill="' + top.l + '">' + esc(top.number) + '</text>'
    : '<path d="M4 120C6 100 22 91 42 89H78C98 91 114 100 116 120Z" fill="' + top.p + '"/><path d="M46 89C48 96 54 99 60 99C66 99 72 96 74 89" fill="' + shade(top.p, -0.18) + '"/>'
      + '<path d="M46 89C48 96 54 99 60 99C66 99 72 96 74 89" fill="none" stroke="' + shade(top.p, 0.25) + '" stroke-width="1.6"/>';
  const body = '<defs><clipPath id="head"><path d="' + head + '"/></clipPath></defs><rect width="120" height="120" fill="' + bg + '"/>'
    + '<g transform="translate(60 120) scale(1.12) translate(-60 -120)">' + neck + clothes + '<g transform="rotate(' + n(c.tilt) + ' 60 ' + n(cy + h) + ')">' + back.join('') + ears + '<path d="' + head + '" fill="' + skin + '"/>'
    + '<path d="M' + n(cx + w * 0.55) + ' ' + n(cy - 4) + 'Q' + n(cx + w * 0.9) + ' ' + n(cy + 8) + ' ' + n(cx + w * 0.5) + ' ' + n(cy + h * 0.8) + '" fill="none" stroke="' + shade(skin, -0.12) + '" stroke-width="3" opacity=".35"/>'
    + beard + mouth + nose + eye(cx - ex) + eye(cx + ex) + brow(cx - ex, -1) + brow(cx + ex, 1) + front.join('') + '</g></g>';
  return svg(120, 120, title, body);
}

// Every player's headshot, in one pass so that no two players share a face. players: [{player_id, name, team_id,
// jersey_number}] in a fixed order.
function headshots(players) {
  const used = new Set(), out = new Map();
  for (const p of players) {
    const club = CLUBS[p.team_id] || {p: '#44525c', s: '#1c2329', a: '#d0a24c', l: '#eef1f3'};
    let c, tries = 0;
    do c = choose(rng('tallyhorn-headshot-v1:' + p.player_id + ':' + tries++)); while (used.has(signature(c)) && tries < 50);
    used.add(signature(c));
    out.set(p.player_id, draw(c, {kind: 'jersey', ...club, number: String(p.jersey_number)}, p.name, mix('#eef1f4', club.p, 0.07)));
  }
  return out;
}
// An account holder's portrait: the same drawing in everyday clothes, with longer hair styles available.
function portrait(person) {
  const r = rng('tallyhorn-portrait-v1:' + person.person_id);
  const c = choose(r, {styles: ['long', 'bob', 'curls', 'bun', 'sidepart', 'crop'], beards: ['none']});
  return draw(c, {kind: 'sweater', p: r.pick(['#3f6e8c', '#8c4a3f', '#4f7a5a', '#6b5b95', '#b07a2a'])}, person.name, '#eef1f4');
}
module.exports = {headshots, portrait};
