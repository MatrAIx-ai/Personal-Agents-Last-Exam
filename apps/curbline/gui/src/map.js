// Curbline's map of New York City: base map tiles rendered from OpenStreetMap data (© OpenStreetMap
// contributors, ODbL 1.0) and shipped with the App in /map/tiles (scripts/real/render_tiles.py), with the trip's
// street route (/map/routes.json, scripts/real/routes.py), pickup, drop-off and car drawn on top, as on Uber.
// Places carry their real position (place.location). Nothing is fetched from outside the App.

const TILE = 256, ZMIN = 11, ZMAX = 15;
const LAND = '#eceff4';
const ZOOM_W = 16 + 40 + 6, ZOOM_H = 16 + 81 + 6; // the zoom control's corner, with a small gap
let INDEX = null, ROUTES = {};
const images = new Map(), live = new Set();
let queued = false;
const repaint = () => {
  if (queued) return;
  queued = true;
  requestAnimationFrame(() => { queued = false; for (const c of [...live]) { if (!c.isConnected) live.delete(c); else draw(c, c._mapOpts); } });
};
Promise.all([fetch('/map/tiles/index.json').then(r => r.json()), fetch('/map/routes.json').then(r => r.json())])
  .then(([index, routes]) => { INDEX = index; ROUTES = routes.routes; repaint(); }).catch(() => {});

// Web Mercator: world pixels at zoom z.
const wx = (lon, z) => (lon + 180) / 360 * TILE * 2 ** z;
const wy = (lat, z) => (1 - Math.asinh(Math.tan(lat * Math.PI / 180)) / Math.PI) / 2 * TILE * 2 ** z;

function tile(z, x, y) {
  const key = `${z}/${x}/${y}`;
  let img = images.get(key);
  if (!img) {
    const range = INDEX?.zooms.find(r => r.z === z);
    if (!range || x < range.x[0] || x > range.x[1] || y < range.y[0] || y > range.y[1]) return null;
    img = new Image();
    img.onload = repaint;
    img.src = `/map/tiles/${key}.webp`;
    images.set(key, img);
  }
  return img.complete && img.naturalWidth ? img : null;
}

// Encoded polyline (precision 5) to [lon, lat] points.
function decode(s) {
  const pts = [];
  let i = 0, lat = 0, lon = 0;
  while (i < s.length) {
    for (const k of [0, 1]) {
      let shift = 0, result = 0, b;
      do { b = s.charCodeAt(i++) - 63; result |= (b & 0x1f) << shift; shift += 5; } while (b >= 0x20);
      const d = result & 1 ? ~(result >> 1) : result >> 1;
      if (k === 0) lat += d; else lon += d;
    }
    pts.push([lon / 1e5, lat / 1e5]);
  }
  return pts;
}

function label(ctx, sx, sy, text, cw, ch, below) {
  ctx.font = '500 13px system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif';
  const t = text.length > 30 ? text.slice(0, 29) + '…' : text, w = ctx.measureText(t).width + 34, h = 30;
  let bx = sx + 12, by = below ? sy + 10 : sy - h - 10;
  bx = Math.min(Math.max(bx, 8), cw - w - 8); by = Math.min(Math.max(by, 8), ch - h - 8);
  // Keep clear of the zoom buttons in the bottom right corner (.cb-zoom: 40 x 81 px, 16 px from the edges).
  const zx = cw - ZOOM_W, zy = ch - ZOOM_H;
  if (bx + w > zx && by + h > zy) {
    if (zx - w - 8 >= 8) bx = zx - w - 8;
    else by = Math.max(8, zy - h - 8);
  }
  ctx.shadowColor = 'rgba(0,0,0,.18)'; ctx.shadowBlur = 8; ctx.shadowOffsetY = 2;
  ctx.fillStyle = '#fff'; ctx.fillRect(bx, by, w, h); ctx.shadowColor = 'transparent';
  ctx.fillStyle = '#111'; ctx.fillText(t, bx + 10, by + 19); ctx.fillText('›', bx + w - 16, by + 19);
}

// draw(canvas, {pickup, dropoff, car, zoom, compact, center}): pickup and dropoff are place objects with a
// location; center is {lat, lon} for a map with no trip.
export function draw(canvas, opts = {}) {
  canvas._mapOpts = opts; live.add(canvas);
  const dpr = window.devicePixelRatio || 1, cw = canvas.clientWidth || canvas.width, ch = canvas.clientHeight || canvas.height;
  if (!cw || !ch) return;
  canvas.width = Math.round(cw * dpr); canvas.height = Math.round(ch * dpr);
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const at = p => p?.location ? [p.location.lon, p.location.lat] : null;
  const pts = [opts.pickup, opts.dropoff].map(at).filter(Boolean);
  const route = opts.pickup && opts.dropoff && ROUTES[opts.pickup.place_id + '|' + opts.dropoff.place_id];
  const line = route ? decode(route) : pts.length === 2 ? pts : [];
  // Fit the route (or the one place, or the given centre), then apply the zoom buttons.
  let zf, clon, clat;
  const fitPts = line.length ? line : pts;
  if (fitPts.length >= 2) {
    const xs = fitPts.map(p => wx(p[0], 0)), ys = fitPts.map(p => wy(p[1], 0));
    const pad = opts.compact ? 24 : 110, dx = Math.max(...xs) - Math.min(...xs), dy = Math.max(...ys) - Math.min(...ys);
    zf = Math.log2(Math.min((cw - pad * 2) / Math.max(dx, 1e-9), (ch - pad * 2) / Math.max(dy, 1e-9)));
    zf = Math.min(zf, opts.compact ? 14 : 15);
    const mx = (Math.max(...xs) + Math.min(...xs)) / 2, my = (Math.max(...ys) + Math.min(...ys)) / 2;
    clon = mx / TILE * 360 - 180; clat = Math.atan(Math.sinh(Math.PI * (1 - 2 * my / TILE))) * 180 / Math.PI;
  } else if (pts.length === 1) {
    [clon, clat] = pts[0]; zf = opts.compact ? 13 : 14;
  } else {
    clon = opts.center?.lon ?? -73.93; clat = opts.center?.lat ?? 40.715; zf = opts.center ? 12.5 : 11.6;
  }
  zf = Math.max(ZMIN - 0.6, Math.min(ZMAX + 1.2, zf + (opts.zoom || 0)));
  const zt = Math.max(ZMIN, Math.min(ZMAX, Math.round(zf))), s = 2 ** (zf - zt);
  let x0 = wx(clon, zt) - cw / 2 / s, y0 = wy(clat, zt) - ch / 2 / s;
  // Keep the view inside the rendered area when it fits there; a wider view stays centred on the trip.
  if (INDEX) {
    const [w, south, e, north] = INDEX.box, bx0 = wx(w, zt), bx1 = wx(e, zt), by0 = wy(north, zt), by1 = wy(south, zt);
    if (bx1 - bx0 >= cw / s) x0 = Math.min(Math.max(x0, bx0), bx1 - cw / s);
    if (by1 - by0 >= ch / s) y0 = Math.min(Math.max(y0, by0), by1 - ch / s);
  }
  const S = ([lon, lat]) => [(wx(lon, zt) - x0) * s, (wy(lat, zt) - y0) * s];

  ctx.fillStyle = LAND; ctx.fillRect(0, 0, cw, ch);
  if (INDEX) {
    for (let tx = Math.floor(x0 / TILE); tx * TILE < x0 + cw / s; tx++) {
      for (let ty = Math.floor(y0 / TILE); ty * TILE < y0 + ch / s; ty++) {
        const img = tile(zt, tx, ty);
        if (img) ctx.drawImage(img, (tx * TILE - x0) * s, (ty * TILE - y0) * s, TILE * s + 0.5, TILE * s + 0.5);
      }
    }
  }
  if (line.length >= 2) {
    const sp = line.map(S);
    ctx.strokeStyle = '#111'; ctx.lineWidth = opts.compact ? 3 : 4.5; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    if (!route) ctx.setLineDash([8, 8]);
    ctx.beginPath(); sp.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.stroke(); ctx.setLineDash([]);
  }
  const p = at(opts.pickup) && S(at(opts.pickup)), d = at(opts.dropoff) && S(at(opts.dropoff));
  if (d) { ctx.fillStyle = '#111'; ctx.fillRect(d[0] - 7, d[1] - 7, 14, 14); ctx.fillStyle = '#fff'; ctx.fillRect(d[0] - 2.5, d[1] - 2.5, 5, 5); }
  if (p) { ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc(p[0], p[1], 8, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(p[0], p[1], 3, 0, Math.PI * 2); ctx.fill(); }
  if (opts.car && p) {
    ctx.save(); ctx.translate(p[0] + (opts.car.arrived ? 6 : -34), p[1] + (opts.car.arrived ? -10 : 22)); ctx.rotate(-0.5);
    ctx.fillStyle = '#111'; ctx.beginPath(); ctx.roundRect(-11, -6, 22, 12, 4); ctx.fill(); ctx.fillStyle = '#fff'; ctx.fillRect(-4, -4, 7, 8); ctx.restore();
  }
  if (!opts.compact) {
    if (p) label(ctx, p[0], p[1], 'From ' + opts.pickup.name, cw, ch, p[1] > (d ? d[1] : 0));
    if (d) label(ctx, d[0], d[1], 'To ' + opts.dropoff.name, cw, ch, p ? d[1] > p[1] : false);
  }
  // The data's licence asks for this credit wherever the map is shown.
  if (cw >= 240) {
    ctx.font = '11px system-ui, Arial, sans-serif';
    const t = '© OpenStreetMap contributors', w = ctx.measureText(t).width + 10;
    ctx.fillStyle = 'rgba(255,255,255,.8)'; ctx.fillRect(cw - w, ch - 17, w, 17);
    ctx.fillStyle = '#444'; ctx.fillText(t, cw - w + 5, ch - 5);
  }
}
