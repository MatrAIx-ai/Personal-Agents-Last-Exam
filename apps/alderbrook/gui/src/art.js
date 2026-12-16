import {svg, el} from './ui.js';
import {vehicleName} from './format.js';

export function hash(text) { let h = 2166136261; for (const ch of String(text)) { h ^= ch.codePointAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }

const BODIES = {
  sedan: {
    body: 'M18 80Q18 67 30 65L62 61L84 43Q90 39 100 39L140 39Q150 39 157 45L176 61L196 65Q204 67 204 76V82Q204 86 200 86H22Q18 86 18 82Z',
    windows: ['M90 46Q93 44 100 44H117V60H76Z', 'M122 44H139Q146 44 151 49L163 60H122Z'], wheels: [58, 164], light: [196, 70],
  },
  suv: {
    body: 'M16 80Q16 64 28 62L52 58L68 32Q71 28 78 28H168Q176 28 179 34L190 58Q204 60 204 72V82Q204 86 200 86H20Q16 86 16 80Z',
    windows: ['M75 36H110V56H61Z', 'M116 36H150V56H116Z', 'M156 36H170Q173 36 174 40L180 56H156Z'], wheels: [56, 168], light: [197, 66],
  },
  wagon: {
    body: 'M18 80Q18 66 30 64L58 60L78 38Q82 34 90 34H176Q184 34 187 42L194 62Q204 64 204 74V82Q204 86 200 86H22Q18 86 18 82Z',
    windows: ['M86 41H118V58H70Z', 'M124 41H156V58H124Z', 'M162 41H178Q181 41 182 45L186 58H162Z'], wheels: [58, 166], light: [197, 69],
  },
  truck: {
    body: 'M16 80Q16 64 28 62L50 58L62 32Q65 28 72 28H118Q122 28 122 32V58H204V82Q204 86 200 86H20Q16 86 16 80Z',
    windows: ['M68 36H114V56H56Z'], wheels: [52, 172], light: [200, 64], bed: true,
  },
};
const SHAPES = [[/F-150|Silverado|Ram|Tacoma|Tundra/i, 'truck'], [/Outback|Crosstrek|Golf/i, 'wagon'],
  [/Camry|Corolla|Civic|Accord|Malibu|Elantra|Jetta|Altima|Sentra|Sonata|Mazda3/i, 'sedan']];
const PAINTS = ['#45708f', '#9a4a42', '#5d7d4c', '#686d76', '#a9802f', '#2f4a5c', '#7b5e8e', '#9aa3ab', '#36615c', '#8c5a2b'];
const SKIES = ['#e8f1f6', '#eef3e6', '#f5efe4', '#ecebf4', '#e6f2ef', '#f4ece9'];

export const bodyOf = model => (SHAPES.find(([re]) => re.test(model)) || [null, 'suv'])[1];

// One drawing per vehicle: the body shape follows the model, the paint and the backdrop follow the vehicle.
export function vehicleArt(v, size = 'md') {
  const h = hash(vehicleName(v)), shape = BODIES[bodyOf(v.model)], paint = PAINTS[h % PAINTS.length], sky = SKIES[(h >>> 4) % SKIES.length];
  const hills = 'M0 ' + (70 + h % 9) + ' Q 60 ' + (52 + (h >>> 3) % 14) + ' 120 ' + (66 + (h >>> 6) % 8) + ' T 220 ' + (60 + (h >>> 9) % 12) + ' V110 H0Z';
  return svg('svg', {class: 'art vehicle-art size-' + size, viewBox: '0 0 220 110', role: 'img', 'aria-label': 'Drawing of the ' + vehicleName(v)},
    svg('rect', {x: 0, y: 0, width: 220, height: 110, rx: 10, fill: sky}),
    svg('path', {d: hills, fill: paint, 'fill-opacity': 0.12}),
    svg('rect', {x: 0, y: 92, width: 220, height: 18, fill: '#d9dcd6'}),
    svg('path', {d: 'M10 100H44M70 100H104M130 100H164M190 100H214', stroke: '#fff', 'stroke-width': 2.5, 'stroke-dasharray': '1 0'}),
    svg('ellipse', {cx: 110, cy: 91, rx: 96, ry: 4, fill: '#000', 'fill-opacity': 0.12}),
    svg('path', {d: shape.body, fill: paint}),
    shape.bed ? svg('path', {d: 'M128 60V82', stroke: '#000', 'stroke-opacity': 0.2, 'stroke-width': 2}) : null,
    shape.windows.map(d => svg('path', {d, fill: '#dfe9f0', 'fill-opacity': 0.92})),
    svg('path', {d: 'M30 72H196', stroke: '#fff', 'stroke-opacity': 0.25, 'stroke-width': 2}),
    svg('circle', {cx: shape.light[0], cy: shape.light[1], r: 3.2, fill: '#f6e7a8'}),
    shape.wheels.map(x => [svg('circle', {cx: x, cy: 86, r: 13, fill: '#2b2d30'}), svg('circle', {cx: x, cy: 86, r: 5.5, fill: '#c9cdd2'})]));
}

// The building of an insured address, with the unit's own window marked.
export function propertyArt(address, size = 'md') {
  const line = address.line || '', unit = /Apt\s*(\d+)([A-Z])/i.exec(line), floor = unit ? Number(unit[1]) : 1, col = unit ? unit[2].toUpperCase().charCodeAt(0) - 65 : 0;
  const floors = Math.min(8, Math.max(4, floor + 1)), h = hash(line), wall = ['#b9846a', '#9d8f7f', '#c2a57a', '#8f9ba0'][h % 4];
  const top = 92 - floors * 9 - 6, cells = [];
  for (let f = 1; f <= floors; f++) for (let c = 0; c < 4; c++) {
    const mine = f === floor && c === col % 4, x = 74 + c * 19, y = 92 - f * 9 - 2;
    if (f === 1 && (c === 1 || c === 2)) continue;
    cells.push(svg('rect', {x, y, width: 11, height: 6, rx: 1, fill: mine ? '#f2c14e' : '#e3ecf1', stroke: mine ? '#7a4f00' : null, 'stroke-width': mine ? 1 : null}));
  }
  return svg('svg', {class: 'art property-art size-' + size, viewBox: '0 0 220 110', role: 'img', 'aria-label': 'Drawing of the building at ' + line + ', with the unit marked'},
    svg('rect', {x: 0, y: 0, width: 220, height: 110, rx: 10, fill: SKIES[(h >>> 5) % SKIES.length]}),
    svg('rect', {x: 0, y: 92, width: 220, height: 18, fill: '#cfd8c8'}),
    svg('rect', {x: 66, y: top, width: 88, height: 92 - top, fill: wall}),
    svg('rect', {x: 62, y: top - 5, width: 96, height: 6, fill: '#5b4b40'}),
    cells,
    svg('rect', {x: 99, y: 80, width: 22, height: 12, fill: '#4b3a2f'}),
    [30, 186].map((x, i) => [svg('rect', {x: x - 2, y: 74, width: 4, height: 18, fill: '#6b4f36'}), svg('circle', {cx: x, cy: 68 - (h >>> i) % 6, r: 13, fill: '#6f9a64'})]));
}

export function itemArt(policy, id, size) {
  const v = policy.vehicles.find(x => x.id === id);
  if (v) return vehicleArt(v, size);
  return policy.insured_address ? propertyArt(policy.insured_address, size) : null;
}

const TYPE_PATHS = {
  collision: ['M3 15l2-4h6l2 3v3H3zM5.5 17.5h.01M10.5 17.5h.01', 'M21 9l-2-4h-6l-2 3v3h10zM18.5 11.5h.01M13.5 11.5h.01', 'M11.5 12.5l1.5-1M12 14.5l2 .3M10.5 11l.2-1.8'],
  comprehensive: ['M12 3l7 3v5c0 5-3.5 8.5-7 10-3.5-1.5-7-5-7-10V6z', 'M13 7.5l-3 5h3.5l-2 4.5'],
  personal_property: ['M4 8l8-4 8 4v8l-8 4-8-4zM4 8l8 4 8-4M12 12v8', 'M8 6l8 4'],
};
const TYPE_TONES = {collision: 'red', comprehensive: 'blue', personal_property: 'amber'};
export function typeIcon(coverage, size = 'md') {
  return el('span', {class: 'type-icon tone-' + (TYPE_TONES[coverage] || 'blue') + ' size-' + size, 'aria-hidden': 'true'},
    svg('svg', {viewBox: '0 0 24 24', class: 'icon'}, (TYPE_PATHS[coverage] || TYPE_PATHS.comprehensive).map(d => svg('path', {d, fill: 'none', stroke: 'currentColor', 'stroke-width': 1.7, 'stroke-linecap': 'round', 'stroke-linejoin': 'round'}))));
}

// A wide band for the overview: the insured items of the policies in force, in one drawn street.
export function heroArt(policies) {
  const items = [];
  for (const p of policies) {
    if (p.insured_address) items.push({kind: 'home', key: p.insured_address.line});
    for (const v of p.vehicles) items.push({kind: 'car', key: vehicleName(v), v});
  }
  const h = hash(items.map(i => i.key).join('|')), parts = [];
  items.slice(0, 5).forEach((item, i) => {
    const x = 40 + i * 92;
    if (item.kind === 'home') {
      parts.push(svg('rect', {x, y: 40, width: 62, height: 70, fill: '#c9a983'}), svg('rect', {x: x - 3, y: 36, width: 68, height: 5, fill: '#6a5546'}));
      for (let f = 0; f < 4; f++) for (let c = 0; c < 3; c++) parts.push(svg('rect', {x: x + 7 + c * 18, y: 47 + f * 14, width: 11, height: 7, rx: 1, fill: '#eef4f7'}));
    } else {
      const shape = BODIES[bodyOf(item.v.model)], paint = PAINTS[hash(item.key) % PAINTS.length];
      parts.push(svg('g', {transform: `translate(${x - 10} 72) scale(0.4)`}, svg('path', {d: shape.body, fill: paint}), shape.windows.map(d => svg('path', {d, fill: '#e6eef3'})),
        shape.wheels.map(wx => svg('circle', {cx: wx, cy: 86, r: 13, fill: '#25282b'}))));
    }
  });
  return svg('svg', {class: 'hero-art', viewBox: '0 0 520 130', role: 'img', 'aria-label': 'Drawing of your insured cars and home'},
    svg('path', {d: 'M0 96Q90 ' + (60 + h % 20) + ' 200 88T420 78T520 84V130H0Z', fill: '#d4e4d2'}),
    svg('circle', {cx: 470, cy: 30, r: 16, fill: '#f6d77d'}),
    svg('rect', {x: 0, y: 110, width: 520, height: 20, fill: '#b8c2bf'}), parts);
}
