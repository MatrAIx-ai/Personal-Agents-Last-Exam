// Curbline's map of the fictional Ashford metro area, drawn on a canvas: districts, the river and the bay,
// parks, arterials and both airports, with the trip's pickup, drop-off, route and (when assigned) the car.
// Place positions come from each place's district (zone_id) and a fixed offset per place.

const W = 1000, H = 700; // world units
export const ZONES = {
  'z-ngi': {x: 250, y: 120, name: 'Northgate', airport: true},
  'z-westfield': {x: 170, y: 345, name: 'Westfield'},
  'z-elm': {x: 410, y: 250, name: 'Elm Park'},
  'z-midtown': {x: 600, y: 330, name: 'Midtown'},
  'z-harbor': {x: 790, y: 380, name: 'Harborview'},
  'z-riverside': {x: 540, y: 545, name: 'Riverside'},
  'z-oakridge': {x: 300, y: 590, name: 'Oak Ridge'},
  'z-bfa': {x: 820, y: 630, name: 'Bayfield', airport: true}};
const RIVER = [[-20, 450], [120, 462], [260, 478], [380, 470], [470, 452], [580, 470], [680, 505], [760, 548], [840, 572], [940, 590], [1030, 600]];
const COAST = [[915, -20], [890, 90], [905, 200], [878, 300], [896, 420], [930, 520], [990, 560], [1030, 570], [1030, -20]];
const PARKS = [
  [[360, 205], [440, 196], [468, 240], [448, 290], [380, 296], [350, 250]],
  [[640, 250], [672, 246], [680, 274], [646, 280]],
  [[150, 420], [196, 412], [204, 440], [156, 446]],
  [[700, 470], [744, 486], [732, 512], [694, 500]],
  [[250, 520], [300, 512], [314, 545], [262, 552]],
  [[560, 160], [600, 150], [616, 186], [570, 194]]];
const HIGHWAYS = [
  [[250, 150], [300, 230], [410, 300], [520, 330], [600, 345], [700, 360], [790, 395]],
  [[170, 360], [300, 340], [410, 300]],
  [[600, 345], [590, 440], [545, 545], [430, 600], [300, 610]],
  [[700, 360], [760, 470], [810, 600]],
  [[300, 610], [200, 520], [170, 360], [200, 220], [250, 150]]];
const SHIELDS = [[[352, 268], '84'], [[555, 460], '12'], [[178, 470], '9'], [[752, 452], '84']];

function hash(s) { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0; return h; }
function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// A place's map position: its district centre plus a fixed offset. Airport terminals line up along the apron.
export function position(place) {
  if (!place) return null;
  const z = ZONES[place.zone_id];
  if (!z) return {x: 60, y: 60};
  if (place.kind === 'airport_terminal') {
    const t = String(place.terminal || '1'), i = /\d/.test(t) ? Number(t) - 1 : t.charCodeAt(0) - 65;
    return {x: z.x - 36 + i * 22, y: z.y + 30};
  }
  const h = hash(place.place_id), a = (h % 360) * Math.PI / 180, r = 18 + (h >>> 9) % 52;
  return {x: z.x + Math.cos(a) * r, y: z.y + Math.sin(a) * r * 0.8};
}

// Streets per district: a slightly rotated grid around the district centre, fixed per district.
const STREETS = Object.fromEntries(Object.entries(ZONES).map(([id, z]) => {
  const r = rng(hash(id)), ang = (r() - 0.5) * 0.6, lines = [], R = z.airport ? 80 : 150, step = z.airport ? 26 : 9 + r() * 3;
  let i = 0;
  for (let k = -R; k <= R; k += step, i++) {
    for (const dir of [0, 1]) {
      const h = Math.sqrt(Math.max(0, R * R - k * k)) * (0.7 + r() * 0.3), c = Math.cos(ang + dir * Math.PI / 2), s = Math.sin(ang + dir * Math.PI / 2);
      lines.push([z.x + (-s * k) - c * h, z.y + (c * k) - s * h, z.x + (-s * k) + c * h, z.y + (c * k) + s * h, i % 5 === 2]);
    }
  }
  return [id, lines];
}));
// Neighbourhood names around each district centre.
const HOODS = [['Linden Hill', 360, 300], ['Willow Bend', 455, 205], ['Grove Street', 470, 290], ['Clock Tower', 640, 300], ['Station Row', 560, 380], ['Office Park', 655, 395],
  ['Quayside', 815, 340], ['Gull Point', 760, 440], ['Market Hall', 830, 410], ['Mill District', 500, 590], ['Ferry Landing', 600, 520], ['Arena', 560, 610],
  ['Orchard Row', 130, 300], ['West Avenue', 215, 395], ['Aquatic Center', 110, 380], ['University Heights', 330, 640], ['Maple Grove', 250, 560], ['Ridge Avenue', 380, 560],
  ['Airport Hotels', 330, 170], ['Bayfield', 760, 670]];

function path(ctx, pts, close) { ctx.beginPath(); pts.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); if (close) ctx.closePath(); }
function smooth(ctx, pts) {
  ctx.beginPath(); ctx.moveTo(...pts[0]);
  for (let i = 1; i < pts.length - 1; i++) { const [x, y] = pts[i], [nx, ny] = pts[i + 1]; ctx.quadraticCurveTo(x, y, (x + nx) / 2, (y + ny) / 2); }
  ctx.lineTo(...pts[pts.length - 1]);
}

// A street-following route: leave along the pickup's axis, turn once, and arrive, with rounded corners.
function route(a, b) {
  const mid = Math.abs(b.x - a.x) > Math.abs(b.y - a.y) ? [{x: a.x, y: a.y + (b.y - a.y) * 0.25}, {x: b.x, y: a.y + (b.y - a.y) * 0.25}] : [{x: a.x + (b.x - a.x) * 0.3, y: a.y}, {x: a.x + (b.x - a.x) * 0.3, y: b.y}];
  return [a, ...mid, b].map(p => [p.x, p.y]);
}

function label(ctx, x, y, text, scale, below) {
  ctx.save(); ctx.setTransform(scale.dpr, 0, 0, scale.dpr, 0, 0);
  const sx = (x - scale.ox) * scale.k, sy = (y - scale.oy) * scale.k;
  ctx.font = '500 13px system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif';
  const t = text.length > 30 ? text.slice(0, 29) + '…' : text, w = ctx.measureText(t).width + 34, h = 30;
  let bx = sx + 12, by = below ? sy + 10 : sy - h - 10;
  bx = Math.min(Math.max(bx, 8), scale.cw - w - 8); by = Math.min(Math.max(by, 8), scale.ch - h - 8);
  ctx.shadowColor = 'rgba(0,0,0,.18)'; ctx.shadowBlur = 8; ctx.shadowOffsetY = 2;
  ctx.fillStyle = '#fff'; ctx.fillRect(bx, by, w, h); ctx.shadowColor = 'transparent';
  ctx.fillStyle = '#111'; ctx.fillText(t, bx + 10, by + 19); ctx.fillText('›', bx + w - 16, by + 19);
  ctx.restore();
}

// draw(canvas, {places, pickup, dropoff, car, zoom, compact}): pickup and dropoff are place objects.
export function draw(canvas, opts = {}) {
  const dpr = window.devicePixelRatio || 1, cw = canvas.clientWidth || canvas.width, ch = canvas.clientHeight || canvas.height;
  if (!cw || !ch) return;
  canvas.width = Math.round(cw * dpr); canvas.height = Math.round(ch * dpr);
  const ctx = canvas.getContext('2d');
  const pts = [opts.pickup, opts.dropoff].map(position).filter(Boolean);
  // Fit the trip (or the whole area) with padding, then apply the zoom buttons.
  let x0 = 0, y0 = 0, x1 = W, y1 = H;
  if (pts.length) {
    x0 = Math.min(...pts.map(p => p.x)); x1 = Math.max(...pts.map(p => p.x)); y0 = Math.min(...pts.map(p => p.y)); y1 = Math.max(...pts.map(p => p.y));
    const pad = opts.compact ? 40 : 120, minSpan = opts.compact ? 160 : 420;
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, span = Math.max(x1 - x0 + pad * 2, (y1 - y0 + pad * 2) * cw / ch, minSpan);
    x0 = cx - span / 2; x1 = cx + span / 2; y0 = cy - span * ch / cw / 2; y1 = cy + span * ch / cw / 2;
  } else if (opts.center) {
    const span = 640, cx = opts.center.x, cy = opts.center.y; x0 = cx - span / 2; x1 = cx + span / 2; y0 = cy - span * ch / cw / 2; y1 = cy + span * ch / cw / 2;
  }
  let k = Math.max(cw / (x1 - x0), ch / (y1 - y0));
  const z = Math.pow(1.4, opts.zoom || 0), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  k *= z;
  const ox = cx - cw / 2 / k, oy = cy - ch / 2 / k;
  const scale = {k, ox, oy, dpr, cw, ch};
  ctx.setTransform(dpr * k, 0, 0, dpr * k, -ox * dpr * k, -oy * dpr * k);
  const px = 1 / k; // one screen pixel in world units

  ctx.fillStyle = '#eceff4'; ctx.fillRect(ox - 10, oy - 10, cw / k + 20, ch / k + 20);
  // streets (water is drawn over them)
  for (const [id, lines] of Object.entries(STREETS)) for (const [a, b, c, d, major] of lines) {
    if (opts.compact && !major) continue;
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = (major ? 2.6 : 1.1) * px * Math.min(1.8, Math.max(1, k * 0.8)); ctx.beginPath(); ctx.moveTo(a, b); ctx.lineTo(c, d); ctx.stroke();
  }
  ctx.fillStyle = '#bfe3b4'; for (const p of PARKS) { path(ctx, p, true); ctx.fill(); }
  // airports: aprons and runways
  for (const zn of Object.values(ZONES).filter(z => z.airport)) {
    ctx.fillStyle = '#d9dde5'; ctx.beginPath(); ctx.roundRect(zn.x - 82, zn.y - 56, 164, 96, 18); ctx.fill();
    ctx.fillStyle = '#c3c9d3'; ctx.save(); ctx.translate(zn.x, zn.y - 14); ctx.rotate(-0.25); ctx.fillRect(-78, -4, 156, 8); ctx.rotate(0.9); ctx.fillRect(-56, -3.5, 112, 7); ctx.restore();
    ctx.fillStyle = '#cdd2da'; ctx.fillRect(zn.x - 46, zn.y + 22, 92, 16);
  }
  // water over the streets: the bay, the coast and the river
  ctx.fillStyle = '#a8d1f6'; path(ctx, COAST, true); ctx.fill();
  ctx.beginPath(); ctx.ellipse(950, 615, 120, 58, -0.2, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#a8d1f6'; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.lineWidth = 22; smooth(ctx, RIVER); ctx.stroke();
  // arterials
  for (const h of HIGHWAYS) { ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 6.5 * px * Math.max(1, k * 0.6); smooth(ctx, h); ctx.stroke(); ctx.strokeStyle = '#8fa1e3'; ctx.lineWidth = 3.6 * px * Math.max(1, k * 0.6); smooth(ctx, h); ctx.stroke(); }
  // bridges
  ctx.strokeStyle = '#c7ccd6'; ctx.lineWidth = 6 * px; for (const [x, y] of [[590, 462], [760, 548], [430, 462]]) { ctx.beginPath(); ctx.moveTo(x - 4, y - 18); ctx.lineTo(x + 4, y + 18); ctx.stroke(); }

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const S = (x, y) => [(x - ox) * k, (y - oy) * k];
  if (!opts.compact) {
    // route shields and district names
    for (const [[x, y], n] of SHIELDS) { const [sx, sy] = S(x, y); ctx.fillStyle = '#fff'; ctx.strokeStyle = '#7d8aa8'; ctx.lineWidth = 1; ctx.beginPath(); ctx.roundRect(sx - 12, sy - 9, 24, 18, 4); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#4a5677'; ctx.font = '600 11px system-ui, Arial, sans-serif'; ctx.textAlign = 'center'; ctx.fillText(n, sx, sy + 4); }
    ctx.textAlign = 'center'; ctx.letterSpacing = '1px';
    ctx.font = '600 11px system-ui, Arial, sans-serif'; ctx.fillStyle = '#8393bd';
    if (cw >= 560) for (const [n, x, y] of HOODS) { const [sx, sy] = S(x, y); if (sx > 20 && sx < cw - 20 && sy > 14 && sy < ch - 8) ctx.fillText(n.toUpperCase(), sx, sy); }
    ctx.font = `700 ${cw < 560 ? 12 : 14}px system-ui, Arial, sans-serif`; ctx.fillStyle = '#56628a';
    for (const zn of Object.values(ZONES)) { const [sx, sy] = S(zn.x, zn.y - (zn.airport ? 64 : 0)); ctx.fillText(zn.airport ? zn.name + ' Airport' : zn.name, sx, sy); }
    ctx.letterSpacing = '0px';
    ctx.font = 'italic 500 12px system-ui, Arial, sans-serif'; ctx.fillStyle = '#4f86bf'; { const [sx, sy] = S(330, 490); ctx.fillText('Ashford River', sx, sy); } { const [sx, sy] = S(965, 330); ctx.fillText('Ashford Bay', sx, sy); }
    ctx.textAlign = 'left';
  }
  if (pts.length === 2) {
    const line = route(pts[0], pts[1]).map(([x, y]) => S(x, y));
    ctx.strokeStyle = '#111'; ctx.lineWidth = opts.compact ? 3 : 4.5; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(...line[0]);
    for (let i = 1; i < line.length - 1; i++) ctx.arcTo(...line[i], ...line[i + 1], 14);
    ctx.lineTo(...line[line.length - 1]); ctx.stroke();
  }
  const [p, d] = [opts.pickup, opts.dropoff].map(position);
  if (d) { const [sx, sy] = S(d.x, d.y); ctx.fillStyle = '#111'; ctx.fillRect(sx - 7, sy - 7, 14, 14); ctx.fillStyle = '#fff'; ctx.fillRect(sx - 2.5, sy - 2.5, 5, 5); }
  if (p) { const [sx, sy] = S(p.x, p.y); ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc(sx, sy, 8, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(sx, sy, 3, 0, Math.PI * 2); ctx.fill(); }
  if (opts.car && p) {
    const [sx, sy] = S(p.x + (opts.car.arrived ? 6 : -34), p.y + (opts.car.arrived ? -10 : 22));
    ctx.save(); ctx.translate(sx, sy); ctx.rotate(-0.5); ctx.fillStyle = '#111'; ctx.beginPath(); ctx.roundRect(-11, -6, 22, 12, 4); ctx.fill(); ctx.fillStyle = '#fff'; ctx.fillRect(-4, -4, 7, 8); ctx.restore();
  }
  if (!opts.compact) {
    if (p && opts.pickup) label(ctx, p.x, p.y, 'From ' + opts.pickup.name, scale, p.y > (d ? d.y : 0));
    if (d && opts.dropoff) label(ctx, d.x, d.y, 'To ' + opts.dropoff.name, scale, d.y > p?.y);
  }
}
