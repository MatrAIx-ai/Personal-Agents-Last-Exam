import '/trace.js';
const {decode,locate,lengths}=globalThis.LyftTrace;
let driver=null, frame=0, progress=0, distances;
function track(next) {
  cancelAnimationFrame(frame);
  const same=next && driver && next.trip_id===driver.trip_id && next.phase===driver.phase &&
    next.path.length===driver.path.length && String(next.path.at(-1))===String(driver.path.at(-1));
  driver=next;
  if (!next) {
    delete canvas.dataset.driverPhase;
    delete canvas.dataset.driverPosition;
    return;
  }
  canvas.dataset.driverPhase=next.phase;
  canvas.dataset.driverPosition=next.longitude+','+next.latitude;
  distances=lengths(next.path);
  const start=performance.now(), previous=progress;
  if (!same || matchMedia('(prefers-reduced-motion: reduce)').matches) { progress=next.fraction; return; }
  // Interpolate only between committed virtual-clock samples.
  function animate(now) {
    const t=Math.min(1,(now-start)/850);
    progress=previous+(next.fraction-previous)*t;
    draw();
    if(t<1) frame=requestAnimationFrame(animate);
  }
  frame=requestAnimationFrame(animate);
}
function car(project) {
  const {point,next}=locate(driver.path,progress,distances);
  const [x,y]=project(point), [u,v]=project(driver.path[next] || point);
  ctx.save(); ctx.translate(x,y);
  ctx.fillStyle='#ffffff'; ctx.shadowColor='#23103d55'; ctx.shadowBlur=8;
  ctx.beginPath(); ctx.arc(0,0,17,0,Math.PI*2); ctx.fill(); ctx.shadowBlur=0;
  ctx.rotate(Math.atan2(v-y,u-x));
  ctx.fillStyle='#271443'; ctx.beginPath(); ctx.roundRect(-13,-7,26,14,5); ctx.fill();
  ctx.fillStyle='#d4b9ff'; ctx.fillRect(3,-5,4,10); ctx.fillRect(-9,-5,3,10);
  ctx.fillStyle='#fc008b'; ctx.fillRect(-4,-6,5,12);
  ctx.fillStyle='#fff'; ctx.fillRect(10,-5,2,3); ctx.fillRect(10,2,2,3);
  ctx.restore();
}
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
let picker=null, projections=[];
export function stopPicking() {
  if (!picker) return;
  picker=null; projections=[]; dragging=null;
  document.querySelector('.map-picker')?.remove();
  delete canvas.dataset.picking;
  resetCamera();draw();
}
export function pickPlace(locations,onSelect) {
  stopPicking();
  const controls=document.createElement('div');
  controls.className='map-picker';
  const label=document.createElement('select');
  label.setAttribute('aria-label','Map location');
  label.append(new Option('Tap or drag to a place',''));
  for (const p of locations) label.append(new Option(p.name,p.id));
  const confirm=document.createElement('button');
  confirm.textContent='Use place';confirm.disabled=true;
  const cancel=document.createElement('button');
  cancel.textContent='×';cancel.setAttribute('aria-label','Cancel map selection');
  cancel.onclick=stopPicking;
  confirm.onclick=()=>{
    const id=label.value;
    if(!id) return;
    stopPicking();onSelect(id);
  };
  label.onchange=()=>{confirm.disabled=!label.value;draw();};
  controls.append(label,confirm,cancel);
  canvas.parentNode.append(controls);
  picker={locations,label};
  canvas.dataset.picking='true';
  resetCamera(); draw(); canvas.scrollIntoView({block:'nearest'});
}
function snapToPlace(e) {
  const rect=canvas.getBoundingClientRect();
  const distance=([x,y])=>Math.hypot(x-e.clientX+rect.left,y-e.clientY+rect.top);
  const closest=projections.reduce((best,p,i)=>distance(p)<distance(projections[best]) ? i : best,0);
  picker.label.value=picker.locations[closest].id;
  picker.label.onchange();
}
function draw() {
  const w = canvas.clientWidth, h = canvas.clientHeight, ratio = window.devicePixelRatio || 1;
  if (!w || !h) return;
  // Keep pins and labels above the legend and clear of the zoom controls.
  const right = document.querySelector('.map-controls').offsetLeft - 8;
  const bottom = document.querySelector('.map-key').offsetTop - 6;
  canvas.width = Math.round(w * ratio); canvas.height = Math.round(h * ratio); ctx.scale(ratio, ratio);
  ctx.fillStyle = '#eaf0f5'; ctx.fillRect(0, 0, w, h);
  let coordinates = focus && route.length ? route : points.length ? points.map(p => [p.longitude, p.latitude]) : [[city.selection_bbox.west, city.selection_bbox.south], [city.selection_bbox.east, city.selection_bbox.north]];
  if (picker) coordinates=picker.locations.map(p=>[p.longitude,p.latitude]);
  if (driver && ['pickup','waiting'].includes(driver.phase)) coordinates = [...coordinates,...driver.path];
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
    ctx.globalAlpha = .74; ctx.drawImage(basemap.image, x, y, x2 - x, y2 - y); ctx.globalAlpha = 1;
  }
  if (picker) {
    projections=picker.locations.map(p=>project([p.longitude,p.latitude]));
    const selected=picker.locations.findIndex(p=>p.id===picker.label.value);
    function dot(i,r,color) {
      ctx.beginPath();ctx.arc(...projections[i],r,0,2*Math.PI);
      ctx.fillStyle=color;ctx.fill(); ctx.strokeStyle='white';ctx.lineWidth=2;ctx.stroke();
    }
    projections.forEach((_,i)=>dot(i,6,'#5626df'));
    if(selected>=0) dot(selected,11,'#ec008b');
    return;
  }
  if (route.length) { path(route); ctx.strokeStyle = '#fff'; ctx.lineWidth = 8; ctx.stroke(); path(route); ctx.strokeStyle = '#5934dd'; ctx.lineWidth = 4; ctx.stroke(); }
  if (driver?.phase==='pickup') {
    ctx.setLineDash([6,6]); path(driver.path); ctx.strokeStyle='#cb007e'; ctx.lineWidth=3; ctx.stroke(); ctx.setLineDash([]);
  }
  const pins = points.map(p => project([p.longitude, p.latitude]));
  // Separate nearby markers while keeping leader lines anchored to the exact coordinates.
  if (pins.length === 2 && Math.hypot(pins[0][0] - pins[1][0], pins[0][1] - pins[1][1]) < 32) {
    const sign = pins[0][0] <= pins[1][0] ? -1 : 1;
    for (const [i,pin] of pins.entries()) {
      const [x,y] = pin;
      pin[0] += (i ? -sign : sign) * 24;
      ctx.beginPath(); ctx.moveTo(x,y); ctx.lineTo(...pin);
      ctx.strokeStyle = i ? '#cb007e' : '#532bc8'; ctx.lineWidth = 2; ctx.stroke();
    }
  }
  const labels = [];
  for (let i = 0; i < points.length; i++) {
    const p = points[i], [x, y] = pins[i];
    ctx.beginPath(); ctx.arc(x, y, 13, 0, Math.PI * 2); ctx.fillStyle = '#fff'; ctx.fill();
    ctx.beginPath(); ctx.arc(x, y, 9, 0, Math.PI * 2); ctx.fillStyle = i ? '#cb007e' : '#532bc8'; ctx.fill();
    ctx.font = 'bold 10px Arial'; ctx.fillStyle = '#fff'; ctx.fillText(String.fromCharCode(65+i), x, y + 3.5);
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
  if (driver) car(project);
}
async function leg(from,to) {
  if (!cache.has(from)) {
    const response=await fetch(city.map_path+'/'+encodeURIComponent(from)+'.json');
    if (!response.ok) throw Error('Route graphics unavailable');
    cache.set(from,await response.json());
  }
  return decode(cache.get(from)[to]);
}
export async function showMap(locations, quote = null, tracking = null) {
  track(tracking);
  points = locations.filter(Boolean);
  const key = quote ? JSON.stringify([quote.origin_id,quote.stop_id,quote.destination_id,quote.geometry]) : '';
  if (key !== routeKey) {
    routeKey = key; route = []; resetCamera(); const ticket = ++serial;
    if (quote) {
      try {
        const first=quote.stop_id ? await leg(quote.origin_id,quote.stop_id) : [];
        const last=quote.geometry || await leg(quote.stop_id || quote.origin_id,quote.destination_id);
        if (ticket !== serial) return;
        route=first.concat(last);
        focus = true;
      } catch { if (ticket !== serial) return; }
    }
  }
  const distance = quote && (quote.distance_m < 161 ? Math.max(1, Math.round(quote.distance_m / .3048)) + ' ft' : (quote.distance_m / 1609.344).toFixed(1) + ' mi');
  document.querySelector('#map-caption').textContent = quote ? (route.length ? distance + ' · ' + Math.ceil(quote.duration_s / 60) + ' min drive' : 'Route graphic unavailable · endpoints shown') : 'Choose your pickup and destination';
  canvas.setAttribute('aria-label', points.length >= 2 ? 'Route map from ' + points.map(p=>p.name).join(' to ') + (driver ? ', simulated driver '+driver.phase.replaceAll('_',' ') : '') : 'Offline ' + city.name + ' road map');
  draw();
}
new ResizeObserver(draw).observe(canvas);
document.querySelector('#map-fit').addEventListener('click', () => { focus = true; resetCamera(); canvas.dataset.zoom = '1'; draw(); });
document.querySelector('#map-zoom-in').addEventListener('click', () => zoomBy(1.4));
document.querySelector('#map-zoom-out').addEventListener('click', () => zoomBy(1 / 1.4));
canvas.addEventListener('pointerdown', event => { dragging = {x: event.clientX, y: event.clientY}; canvas.setPointerCapture(event.pointerId); if(picker) snapToPlace(event); });
canvas.addEventListener('pointermove', event => { if (!dragging) return; if(picker) return snapToPlace(event); panX += event.clientX - dragging.x; panY += event.clientY - dragging.y; dragging = {x: event.clientX, y: event.clientY}; draw(); });
canvas.addEventListener('pointerup', () => { dragging = null; });
canvas.addEventListener('pointercancel', () => { dragging = null; });
