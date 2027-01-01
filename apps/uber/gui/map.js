const canvas = document.querySelector('#map'), ctx = canvas.getContext('2d');
let basemap = null, loading = false, points = [], route = [], focus = false, routeKey = '', serial = 0;
const cache = new Map();
let zoom = 1, panX = 0, panY = 0, dragging = null;
function resetCamera() { zoom = 1; panX = panY = 0; }
function zoomBy(factor) { zoom = Math.max(.5, Math.min(8, zoom * factor)); canvas.dataset.zoom = String(zoom); draw(); }
let city = {id: 'chicago', name: 'Chicago', map_path: '/maps', selection_bbox: {west: -87.7, south: 41.83, east: -87.6, north: 41.94}};
export function configureCity(next) {
  if (city.id === next.id && (basemap || loading)) return;
  loading = true;
  city = next; resetCamera(); basemap = null; route = []; routeKey = ''; serial++; cache.clear();
  delete canvas.dataset.basemap;
  const image = new Image();
  image.src = next.map_path + '/topo.jpg';
  Promise.all([image.decode(), fetch(next.map_path + '/topo.json').then(r => r.json())])
    .then(([, meta]) => {
      if (city !== next) return;
      if (image.naturalWidth !== meta.width || image.naturalHeight !== meta.height) throw Error('Map size mismatch');
      basemap = {image, bbox: meta.bbox};
      canvas.dataset.basemap = city.id;
      draw();
    }).catch(() => {
      if (city === next) document.querySelector('#map-caption').textContent = 'Offline road map unavailable';
    }).finally(() => { if (city === next) loading = false; });
}
function decode(encoded) {
  let i = 0, lat = 0, lon = 0; const output = [];
  function value() { let result = 0, shift = 0, b; do { b = encoded.charCodeAt(i++) - 63; result |= (b & 31) << shift; shift += 5; } while (b >= 32); return result & 1 ? ~(result >> 1) : result >> 1; }
  while (i < encoded.length) { lat += value(); lon += value(); output.push([lon / 1e6, lat / 1e6]); }
  return output;
}
function draw() {
  const w = canvas.clientWidth, h = canvas.clientHeight, ratio = window.devicePixelRatio || 1;
  if (!w || !h) return;
  // Keep pins and labels above the legend and clear of the zoom controls.
  const right = document.querySelector('.map-controls').offsetLeft - 8;
  const bottom = document.querySelector('.map-key').offsetTop - 6;
  canvas.width = Math.round(w * ratio); canvas.height = Math.round(h * ratio); ctx.scale(ratio, ratio);
  ctx.fillStyle = '#eaf0f5'; ctx.fillRect(0, 0, w, h);
  const coordinates = focus && route.length ? route : points.length ? points.map(p => [p.longitude, p.latitude]) : [[city.selection_bbox.west, city.selection_bbox.south], [city.selection_bbox.east, city.selection_bbox.north]];
  let west = Math.min(...coordinates.map(p => p[0])), east = Math.max(...coordinates.map(p => p[0]));
  let south = Math.min(...coordinates.map(p => p[1])), north = Math.max(...coordinates.map(p => p[1]));
  const center = [(west + east) / 2, (south + north) / 2];
  const longitudeScale = Math.cos(center[1] * Math.PI / 180);
  const xRange = Math.max((east - west) * longitudeScale, .02), yRange = Math.max(north - south, .014);
  const scale = Math.min(right / (xRange * 1.7), bottom / (yRange * 1.8)) * zoom;
  const project = p => [(p[0] - center[0]) * longitudeScale * scale + right / 2 + panX, (center[1] - p[1]) * scale + bottom / 2 + panY];
  function path(coords) { ctx.beginPath(); coords.forEach((p, i) => { const q = project(p); i ? ctx.lineTo(...q) : ctx.moveTo(...q); }); }
  ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.textAlign = 'center';
  if (basemap) {
    // USGS exports use geographic coordinates. Project both image corners exactly like route vertices.
    const [left, bottom, right, top] = basemap.bbox;
    const [x, y] = project([left, top]), [x2, y2] = project([right, bottom]);
    ctx.drawImage(basemap.image, x, y, x2 - x, y2 - y);
  }
  if (route.length) { path(route); ctx.strokeStyle = '#fff'; ctx.lineWidth = 8; ctx.stroke(); path(route); ctx.strokeStyle = '#111'; ctx.lineWidth = 4; ctx.stroke(); }
  const pins = points.map(p => project([p.longitude, p.latitude]));
  const labels = [];
  for (let i = 0; i < points.length; i++) {
    const p = points[i], [x, y] = pins[i];
    ctx.beginPath(); ctx.arc(x, y, 13, 0, Math.PI * 2); ctx.fillStyle = '#fff'; ctx.fill();
    ctx.beginPath(); ctx.arc(x, y, 9, 0, Math.PI * 2); ctx.fillStyle = '#111'; ctx.fill();
    ctx.font = 'bold 10px Arial'; ctx.fillStyle = '#fff'; ctx.fillText(i ? 'B' : 'A', x, y + 3.5);
    if (x < 0 || x > w || y < 0 || y > h) continue;
    ctx.font = '12px Arial';
    let name = p.name;
    while (name.length > 2 && ctx.measureText(name).width + 22 > right - 8) name = name.slice(0, -2) + '…';
    const width = ctx.measureText(name).width + 22;
    const bx = Math.max(8, Math.min(right - width, x - width / 2));
    const candidates = [y + 17, y - 47];
    if (pins.length === 2 && y < pins[1 - i][1]) candidates.reverse();
    const by = candidates.find(top => top >= 4 && top + 30 <= bottom &&
      !pins.some(([px, py]) => px > bx - 15 && px < bx + width + 15 && py > top - 15 && py < top + 45) &&
      !labels.some(l => l.left < bx + width + 4 && l.right > bx - 4 && Math.abs(l.top - top) < 34));
    if (by === undefined) continue;
    labels.push({left: bx, right: bx + width, top: by});
    ctx.fillStyle = '#ffffffed'; ctx.beginPath(); ctx.roundRect(bx, by, width, 30, 5); ctx.fill();
    ctx.fillStyle = '#111'; ctx.fillText(name, bx + width / 2, by + 19);
  }
}
export async function showMap(locations, quote = null) {
  points = locations.filter(Boolean);
  const key = quote ? quote.origin_id + '/' + quote.destination_id : '';
  if (key !== routeKey) {
    routeKey = key; route = []; resetCamera(); const ticket = ++serial;
    if (quote) {
      try {
        if (!cache.has(quote.origin_id)) {
          const response = await fetch(city.map_path + '/' + encodeURIComponent(quote.origin_id) + '.json');
          if (!response.ok) throw new Error('Route graphics unavailable'); cache.set(quote.origin_id, await response.json());
        }
        if (ticket !== serial) return;
        const encoded = cache.get(quote.origin_id)[quote.destination_id]; if (encoded) route = decode(encoded);
        focus = true;
      } catch { if (ticket !== serial) return; }
    }
  }
  document.querySelector('#map-caption').textContent = quote ? (route.length ? (quote.distance_m / 1000).toFixed(1) + ' km · ' + Math.ceil(quote.duration_s / 60) + ' min drive' : 'Route graphic unavailable · endpoints shown') : 'Choose your pickup and destination';
  canvas.setAttribute('aria-label', points.length === 2 ? 'Route map from ' + points[0].name + ' to ' + points[1].name : 'Offline ' + city.name + ' road map');
  draw();
}
new ResizeObserver(draw).observe(canvas);
document.querySelector('#map-fit').addEventListener('click', () => { focus = true; resetCamera(); canvas.dataset.zoom = '1'; draw(); });
document.querySelector('#map-zoom-in').addEventListener('click', () => zoomBy(1.4));
document.querySelector('#map-zoom-out').addEventListener('click', () => zoomBy(1 / 1.4));
canvas.addEventListener('pointerdown', event => { dragging = {x: event.clientX, y: event.clientY}; canvas.setPointerCapture(event.pointerId); });
canvas.addEventListener('pointermove', event => { if (!dragging) return; panX += event.clientX - dragging.x; panY += event.clientY - dragging.y; dragging = {x: event.clientX, y: event.clientY}; draw(); });
canvas.addEventListener('pointerup', () => { dragging = null; });
canvas.addEventListener('pointercancel', () => { dragging = null; });
