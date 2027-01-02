import { download } from '/shared/client.js';
import { NOAA_HOME_MAP_SVG } from '/src/home-map.js';

const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => [...document.querySelectorAll(sel)];
const main = $('#app-main');
const msgEl = $('#message');
const modalEl = $('#photo-modal');

const NOAA_NO_DATA_MSG =
  'No data was found. This product may not be offered at this station, or there may not be any data available during the requested time period.';

const esc = (v) =>
  String(v ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

let csrf = '';
let version = { epoch: 1, revision: 0 };
let serverClock = '2026-11-18T17:00:00Z';
let account = {
  preferred_datum: 'MLLW',
  units: 'standard',
  time_zone_pref: 'LST_LDT',
  clock_format: '12h',
  auto_refresh: true,
};
let favoriteIds = new Set();
let catalogCache = null;
let allWlCache = null;
let alertDismissed = false;
let currentPlotPoints = [];
let openChartMenuId = '';

const uiState = {
  wlShowListing: false,
  wlShowResidual: false,
  showNearby: false,
  stationsHistoricMode: false,
  stationsSort: 'id',
  stationsFilter: '',
  cpAnnualTab: false,
  favTab: 'conditions',
  inundationTab: 'water',
  sltTab: 'trends',
  portsFilter: 'all',
  portsShowMode: 'table',
  mapLayer: 'water_levels',
  datumsEpoch: 'present',
  datumsRef: 'MLLW',
  harconPhase: 'local',
};

const MONTH_ABBR = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function toast(text = '', isError = false) {
  msgEl.textContent = text;
  msgEl.className = isError ? 'error' : '';
  if (isError && text) window.scrollTo(0, 0);
}

async function apiPost(url, body) {
  const res = await fetch(
    url,
    body
      ? {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-Pale-CSRF': csrf },
          body: JSON.stringify(body),
        }
      : {},
  );
  const json = await res.json();
  if (!res.ok || json.error) throw new Error(json.error || `HTTP ${res.status}`);
  return json;
}

const pendingReqs = new Map();
async function callTool(op, args = {}, isWrite = false) {
  let payload = { ...args };
  const key = JSON.stringify([op, args, version]);
  if (isWrite) {
    if (!pendingReqs.has(key)) pendingReqs.set(key, crypto.randomUUID());
    payload = { ...payload, request_id: pendingReqs.get(key), expected_version: version };
  }
  const r = await apiPost('/api/call', { name: 'datumline.' + op, arguments: payload });
  if (isWrite) pendingReqs.delete(key);
  if (!['ok', 'committed'].includes(r.status)) {
    throw new Error(`${r.status} · ${r.message || 'Operation rejected'}`);
  }
  if (r.version) version = r.version;
  if (r.virtual_now) serverClock = r.virtual_now;
  if (r.account) account = r.account;
  if (r.favorite_ids) favoriteIds = new Set(r.favorite_ids);
  if (Array.isArray(r.favorites)) favoriteIds = new Set(r.favorites.map((f) => f.station_id));
  return r;
}

async function ensureCatalog() {
  if (catalogCache) return catalogCache;
  const [wlRes, tpRes, cpRes] = await Promise.all([
    callTool('stations.search', { catalog: 'water_levels', limit: 600 }),
    callTool('stations.search', { catalog: 'tide_predictions', limit: 4000 }),
    callTool('currents.search', { limit: 6500 }),
  ]);
  catalogCache = {
    wl: wlRes.stations,
    tp: tpRes.stations,
    cp: cpRes.bins,
    cpStates: cpRes.states,
    cpRegions: cpRes.regions,
    counts: wlRes.counts,
  };
  return catalogCache;
}

async function ensureActiveAndHistoricWl() {
  if (allWlCache) return allWlCache;
  const res = await callTool('stations.search', { catalog: 'active_and_historic_wl', limit: 4500 });
  allWlCache = res.stations;
  return allWlCache;
}

function parseRoute() {
  const raw = (location.hash || '#/').slice(1);
  const [pathPart, qs = ''] = raw.split('?');
  const path = pathPart.startsWith('/') ? pathPart : '/' + pathPart;
  const query = Object.fromEntries(new URLSearchParams(qs));
  return { path, query, full: raw };
}

function syncHeaderActiveNav(path) {
  let key = 'products';
  if (path === '/' || path === '') key = 'home';
  else if (path.startsWith('/about')) key = 'about';
  else if (path.startsWith('/news')) key = 'news';
  else if (path.startsWith('/education') || path.startsWith('/publications')) key = 'education';
  for (const el of $$('.nav-top[data-nav]')) {
    el.classList.toggle('active', el.dataset.nav === key);
  }
}

let navigatingHash = false;
let rerenderQueued = false;

function goHash(h) {
  const next = h.startsWith('#') ? h : '#/' + h.replace(/^\/+/, '');
  main.setAttribute('inert', '');
  if (location.hash === next) {
    renderApp();
    return;
  }
  navigatingHash = true;
  location.hash = next;
}

function defaultDatePair() {
  const base = Date.parse(serverClock);
  const d0 = new Date(base - 86400000).toISOString().slice(0, 10);
  const d1 = new Date(base).toISOString().slice(0, 10);
  return [d0, d1];
}

function shiftIsoDate(dStr, deltaDays) {
  const ms = Date.parse(dStr + 'T00:00:00Z') + deltaDays * 86400000;
  return new Date(ms).toISOString().slice(0, 10);
}

/* ---------- Month / Day / Year <select> Date Controls + Calendar Button ---------- */
function renderDateSelects(name, isoVal, labelText) {
  const clean = /^\d{4}-\d{2}-\d{2}$/.test(String(isoVal || '')) ? isoVal : defaultDatePair()[0];
  const [yr, mo, dy] = clean.split('-').map(Number);
  const years = [2025, 2026];
  if (!years.includes(yr)) years.push(yr);
  years.sort();
  return `
  <div class="noaa-date-group" data-date-group="${esc(name)}">
    <span class="noaa-date-label">${esc(labelText)}</span>
    <div class="noaa-date-selects">
      <select data-date-part="month" data-target="${esc(name)}" aria-label="${esc(labelText)} Month">
        ${MONTH_ABBR.map((m, idx) => `<option value="${String(idx + 1).padStart(2, '0')}" ${idx + 1 === mo ? 'selected' : ''}>${m}</option>`).join('')}
      </select>
      <select data-date-part="day" data-target="${esc(name)}" aria-label="${esc(labelText)} Day">
        ${Array.from({ length: 31 }, (_, i) => i + 1)
          .map((d) => `<option value="${String(d).padStart(2, '0')}" ${d === dy ? 'selected' : ''}>${String(d).padStart(2, '0')}</option>`)
          .join('')}
      </select>
      <select data-date-part="year" data-target="${esc(name)}" aria-label="${esc(labelText)} Year">
        ${years.map((y) => `<option value="${y}" ${y === yr ? 'selected' : ''}>${y}</option>`).join('')}
      </select>
      <button type="button" class="cal-quick-btn" data-action="cycle-cal-preset" data-target="${esc(name)}" title="Choose preset date" aria-label="Calendar date presets">📅</button>
    </div>
    <input type="hidden" name="${esc(name)}" value="${esc(clean)}" />
  </div>`;
}

/* ---------- Public-Domain Static Station Map & National Multi-Inset Pin Map ---------- */
function renderStationLocatorMap(station) {
  const latDmm = station.lat_dmm || `${Math.abs(Number(station.latitude || 0)).toFixed(2)}°`;
  const lonDmm = station.lon_dmm || `${Math.abs(Number(station.longitude || 0)).toFixed(2)}°`;
  if (station.map_image) {
    return `
    <div class="static-map-box">
      <img src="/assets/maps/${esc(station.map_image)}" alt="Location map for ${esc(station.name)} (${esc(station.station_id)})" />
      <div class="map-coord-caption">${esc(latDmm)}, ${esc(lonDmm)} · ${esc(station.name)} (${esc(station.station_id)})</div>
    </div>`;
  }
  return `
  <div class="static-map-box">
    <svg viewBox="0 0 380 220" role="img" aria-label="Location map for ${esc(station.name)}">
      <rect width="380" height="220" fill="#c4e2f5"/>
      <line x1="0" y1="73" x2="380" y2="73" stroke="#9ac0d9" stroke-width="0.8"/>
      <line x1="0" y1="146" x2="380" y2="146" stroke="#9ac0d9" stroke-width="0.8"/>
      <line x1="126" y1="0" x2="126" y2="220" stroke="#9ac0d9" stroke-width="0.8"/>
      <line x1="253" y1="0" x2="253" y2="220" stroke="#9ac0d9" stroke-width="0.8"/>
      <path d="M190 112 C182 98, 178 90, 178 84 A12 12 0 1 1 202 84 C202 90, 198 98, 190 112 Z" fill="#154992" stroke="#ffffff" stroke-width="2"/>
      <circle cx="190" cy="84" r="4" fill="#ffffff"/>
    </svg>
    <div class="map-coord-caption">${esc(latDmm)}, ${esc(lonDmm)} · ${esc(station.name)} (${esc(station.station_id)})</div>
  </div>`;
}

function renderMapThumbSvg() {
  return `<a href="#/map" title="Open Tides and Currents Map"><svg class="u-s1" width="68" height="44" viewBox="0 0 68 44"><path d="M8 8 L58 8 L60 28 L44 37 L12 34 Z" fill="#e9d6af" stroke="#b99a64"/><circle cx="34" cy="21" r="5" fill="#154992" stroke="#fff"/></svg></a>`;
}

function projectPinToNationalSvg(lat, lon) {
  const la = Number(lat),
    lo = Number(lon);
  if (!Number.isFinite(la) || !Number.isFinite(lo)) return null;
  // Continental US & Great Lakes -> main frame x:[15..645], y:[12..390]
  if (la >= 24 && la <= 51 && lo >= -126 && lo <= -65) {
    const x = 15 + ((lo + 126) / 61) * 630;
    const y = 12 + ((51 - la) / 27) * 375;
    return [x, y];
  }
  // Alaska inset -> x:[8..110], y:[394..465]
  if (la >= 50 && la <= 72 && (lo <= -129 || lo >= 170)) {
    const adjLo = lo > 0 ? lo - 360 : lo;
    const x = 10 + ((adjLo + 188) / 60) * 98;
    const y = 395 + ((72 - la) / 22) * 68;
    return [x, y];
  }
  // Caribbean & Bermuda inset -> x:[500..660], y:[395..465]
  if (la >= 16 && la <= 34 && lo >= -70 && lo <= -60) {
    const x = 505 + ((lo + 70) / 10) * 150;
    const y = 396 + ((34 - la) / 18) * 66;
    return [x, y];
  }
  // Hawaii & Pacific Islands inset -> x:[125..485], y:[395..465]
  const normLo = lo < 0 ? lo + 360 : lo; // 130E..210E (150W)
  const x = 128 + ((Math.max(130, Math.min(210, normLo)) - 130) / 80) * 350;
  const y = 396 + ((30 - Math.max(-18, Math.min(30, la))) / 48) * 66;
  return [x, y];
}

/* ---------- Next-Tide Graphic Widget ---------- */
function renderNextTideWidget(todaysTides, unitLabel = 'ft') {
  const nt = todaysTides?.next_tide;
  const isHigh = !nt || nt.type === 'high';
  const dotX = isHigh ? 105 : 68;
  const dotY = isHigh ? 16 : 36;
  return `
  <div class="next-tide-widget" aria-label="Next tide graphic">
    <div class="nt-head">next tide at</div>
    <strong>${esc(nt ? nt.time : '—')}</strong>
    <div class="u-s2">${esc(nt ? `${nt.type} (${nt.height} ${unitLabel})` : 'harmonic')}</div>
    <svg viewBox="0 0 150 48" width="150" height="48">
      <path d="M0 32 Q38 8, 75 26 T150 22 L150 48 L0 48 Z" fill="#7fc97f" opacity="0.55"/>
      <path d="M0 32 Q38 8, 75 26 T150 22" fill="none" stroke="#154992" stroke-width="2.2"/>
      <circle cx="${dotX}" cy="${dotY}" r="4.5" fill="#d93025" stroke="#fff" stroke-width="1.2"/>
    </svg>
  </div>`;
}

/* ---------- Shared Station Header (Open-Tab Active Item + Strict OFS Binding) ---------- */
function renderStationHeader(station, productCrumb = '', activeKey = '') {
  const sid = station.station_id;
  const isFav = favoriteIds.has(sid);
  const favList = [...favoriteIds];
  const infoActive = ['station-home', 'inventory'].includes(activeKey);
  const wlActive = ['water-levels', 'predictions', 'harcon', 'datums', 'benchmarks', 'reports', 'astronomical'].includes(activeKey);
  const floodActive = ['inundation', 'htf', 'htf-monthly', 'inundation-analysis', 'sltrends', 'extremes'].includes(activeKey);

  return `
  <div class="crumb-bar">
    <a href="#/">Home</a> <span>/</span>
    <a href="#/products">Products</a> <span>/</span>
    ${productCrumb ? `${productCrumb} <span>/</span>` : ''}
    <span><strong>${esc(sid)} ${esc(station.name)}${station.state ? ', ' + esc(station.state) : ''}</strong></span>
    <button type="button" class="star-btn ${isFav ? 'fav' : ''}" data-action="toggle-fav" data-station="${esc(sid)}" title="${isFav ? 'Remove from Favorite Stations' : 'Add to Favorite Stations'}" aria-label="Toggle Favorite Station">${isFav ? '★' : '☆'}</button>
    <div class="fav-dropdown">
      <button type="button" class="fav-trigger">Favorite Stations ▾</button>
      <div class="fav-menu">
        <button type="button" data-action="toggle-fav" data-station="${esc(sid)}">${isFav ? '★ Remove current station' : '☆ Add current station'}</button>
        <hr class="u-s3"/>
        ${
          favList.length
            ? favList.map((fid) => `<a href="#/station/${esc(fid)}">★ Station ${esc(fid)}</a>`).join('')
            : '<span class="u-s4">No favorites saved</span>'
        }
        <hr class="u-s3"/>
        <a href="#/favorites"><strong>Manage Favorites (${favList.length})</strong></a>
      </div>
    </div>
  </div>
  <div class="station-subnav" role="tablist">
    <div class="nav-dropdown ${infoActive ? 'active' : ''}">
      <a class="station-tab" href="#/station/${esc(sid)}">Station Info ▾</a>
      <div class="dropdown-menu">
        <a href="#/station/${esc(sid)}">Station Home Page</a>
        <a href="#/station/${esc(sid)}/inventory">Data Inventory</a>
      </div>
    </div>
    <div class="nav-dropdown ${wlActive ? 'active' : ''}">
      <a class="station-tab" href="#/station/${esc(sid)}/water-levels">Tides/Water Levels ▾</a>
      <div class="dropdown-menu">
        <a href="#/station/${esc(sid)}/water-levels">Water Levels</a>
        <a href="#/station/${esc(sid)}/predictions">NOAA Tide Predictions</a>
        <a href="#/station/${esc(sid)}/harcon">Harmonic Constituents</a>
        <a href="#/station/${esc(sid)}/datums">Datums</a>
        <a href="#/station/${esc(sid)}/benchmarks">Bench Mark Sheets</a>
        <a href="#/station/${esc(sid)}/reports">Reports</a>
        <a href="#/station/${esc(sid)}/astronomical">Astronomical Data</a>
      </div>
    </div>
    <div class="nav-dropdown ${floodActive ? 'active' : ''}">
      <a class="station-tab" href="#/station/${esc(sid)}/inundation">Sea Level/Coastal Flooding ▾</a>
      <div class="dropdown-menu">
        <a href="#/station/${esc(sid)}/inundation">Coastal Inundation Dashboard</a>
        <a href="#/station/${esc(sid)}/htf-monthly">Monthly High Tide Flooding Outlook</a>
        <a href="#/station/${esc(sid)}/htf">Annual High Tide Flooding Outlook</a>
        <a href="#/station/${esc(sid)}/inundation-analysis">Inundation Analysis</a>
        <a href="#/station/${esc(sid)}/sltrends">Sea Level Trends</a>
        <a href="#/station/${esc(sid)}/extremes">Extreme Water Levels</a>
      </div>
    </div>
    <a class="station-tab ${activeKey === 'meteorological' ? 'active' : ''}" href="#/station/${esc(sid)}/meteorological">Meteorological Obs.</a>
    <a class="station-tab ${activeKey === 'physocean' ? 'active' : ''}" href="#/station/${esc(sid)}/physocean">Phys. Oceanography</a>
    ${station.ports_code ? `<a class="station-tab ${activeKey === 'ports' ? 'active' : ''}" href="#/station/${esc(sid)}/ports">PORTS®</a>` : ''}
    ${station.ofs_code ? `<a class="station-tab ${activeKey === 'ofs' ? 'active' : ''}" href="#/station/${esc(sid)}/ofs">OFS</a>` : ''}
  </div>`;
}

function renderProductsAvailableFooter(station, activeKey = '') {
  const sid = station.station_id;
  const cls = (k) => (activeKey === k ? 'class="active"' : '');
  return `
  <div class="products-available" id="sec-products">
    <h4>Products available at ${esc(sid)} ${esc(station.name)}${station.state ? ', ' + esc(station.state) : ''}</h4>
    <div class="products-four-col">
      <div>
        <h5>TIDES/WATER LEVELS</h5>
        <a ${cls('water-levels')} href="#/station/${esc(sid)}/water-levels">Water Levels</a>
        <a ${cls('predictions')} href="#/station/${esc(sid)}/predictions">NOAA Tide Predictions</a>
        <a ${cls('harcon')} href="#/station/${esc(sid)}/harcon">Harmonic Constituents</a>
        <a ${cls('datums')} href="#/station/${esc(sid)}/datums">Datums</a>
        <a ${cls('benchmarks')} href="#/station/${esc(sid)}/benchmarks">Bench Mark Sheets</a>
        <a ${cls('reports')} href="#/station/${esc(sid)}/reports">Reports</a>
        <a ${cls('astronomical')} href="#/station/${esc(sid)}/astronomical">Astronomical Data</a>
      </div>
      <div>
        <h5>METEOROLOGICAL/OTHER</h5>
        <a ${cls('meteorological')} href="#/station/${esc(sid)}/meteorological">Meteorological Observations</a>
        <a ${cls('physocean')} href="#/station/${esc(sid)}/physocean">Water Temp/Conductivity</a>
        <h5 class="sub">PORTS®</h5>
        ${
          station.ports_code
            ? `<a ${cls('ports')} href="#/station/${esc(sid)}/ports">${esc(station.ports_name || 'PORTS® Harbor Dashboard')}</a>`
            : '<span class="disabled-prod">Not assigned to a PORTS® harbor</span>'
        }
        <a href="#/ports">All NOAA PORTS® Programs</a>
      </div>
      <div>
        <h5>SEA LEVEL / COASTAL FLOODING</h5>
        <a ${cls('inundation')} href="#/station/${esc(sid)}/inundation">Coastal Inundation Dashboard</a>
        <a ${cls('htf-monthly')} href="#/station/${esc(sid)}/htf-monthly">Monthly High Tide Flooding Outlook</a>
        <a ${cls('htf')} href="#/station/${esc(sid)}/htf">Annual High Tide Flooding Outlook</a>
        <a ${cls('inundation-analysis')} href="#/station/${esc(sid)}/inundation-analysis">Inundation Analysis</a>
        <a ${cls('sltrends')} href="#/station/${esc(sid)}/sltrends">Sea Level Trends</a>
        <a ${cls('extremes')} href="#/station/${esc(sid)}/extremes">Extreme Water Levels</a>
      </div>
      <div>
        ${
          station.ofs_code
            ? `<h5>OPERATIONAL FORECAST SYSTEMS</h5>
               <a ${cls('ofs')} href="#/station/${esc(sid)}/ofs">${esc(station.ofs_name)}</a>
               <a href="#/models">All NOAA OFS Models</a>`
            : `<h5>OPERATIONAL FORECAST SYSTEMS</h5>
               <a href="#/models">Browse All NOAA OFS Models</a>`
        }
        <h5 class="sub">INFORMATION</h5>
        <a ${cls('station-home')} href="#/station/${esc(sid)}">Station Home Page</a>
        <a ${cls('inventory')} href="#/station/${esc(sid)}/inventory">Data Inventory</a>
      </div>
    </div>
  </div>`;
}

function renderNearbyPanel(station) {
  const nearby = station.nearby || [];
  return `
  <div class="u-s5">
    <button type="button" data-action="toggle-nearby">📍 ${uiState.showNearby ? 'Hide nearby stations' : 'Show nearby stations'}</button>
    ${
      uiState.showNearby
        ? `<div class="well-box u-s6">
            <strong>Nearby NOAA CO-OPS Stations (${nearby.length})</strong>
            <div class="table-wrap u-s7">
              <table class="noaa-table">
                <thead><tr><th>Station ID</th><th>Name</th><th>Distance</th><th>Station Type</th></tr></thead>
                <tbody>
                  ${
                    nearby.length
                      ? nearby
                          .map(
                            (n) =>
                              `<tr><td><a href="#/station/${esc(n.station_id)}">${esc(n.station_id)}</a></td><td><a href="#/station/${esc(n.station_id)}">${esc(n.name)}</a></td><td>${n.distance_km} km</td><td>${esc(n.type)}</td></tr>`,
                          )
                          .join('')
                      : '<tr><td colspan="4">No nearby stations listed within 50 km.</td></tr>'
                  }
                </tbody>
              </table>
            </div>
          </div>`
        : ''
    }
  </div>`;
}

/* ---------- Round-Number Y-Axis Scale, Preliminary Watermark, Wind Arrows & Chart Export Menu ---------- */
function computeNiceScale(rawMin, rawMax) {
  let lo = rawMin,
    hi = rawMax;
  if (!Number.isFinite(lo) || !Number.isFinite(hi)) return { min: 0, max: 10, ticks: [0, 2, 4, 6, 8, 10], decimals: 0 };
  if (hi - lo < 0.2) {
    lo -= 0.5;
    hi += 0.5;
  } else {
    const pad = (hi - lo) * 0.08;
    lo -= pad;
    hi += pad;
  }
  const span = hi - lo;
  const candidates = [0.1, 0.2, 0.25, 0.5, 1, 2, 5, 10, 20, 25, 50, 100, 200, 500];
  let step = candidates.find((s) => span / s <= 7) || 1000;
  const niceMin = Math.floor(lo / step) * step;
  const niceMax = Math.ceil(hi / step) * step;
  const ticks = [];
  const decimals = step < 0.5 ? (step === 0.25 ? 2 : 1) : step === 0.5 ? 1 : 0;
  for (let v = niceMin; v <= niceMax + step * 0.01; v += step) {
    ticks.push(Number(v.toFixed(decimals)));
  }
  return { min: ticks[0], max: ticks.at(-1), ticks, decimals };
}

let chartSeq = 0;
function renderLineChartSvg({
  title,
  subtitle = '',
  yLabel = '',
  series = [],
  height = 250,
  nowMs = null,
  thresholdVal = null,
  extraLines = [],
  extremaLabels = [],
  windArrows = [],
  preliminaryWatermark = false,
  interactive = false,
  onReturnScale = null,
}) {
  const allPts = series.flatMap((s) => s.points.filter((p) => p.y != null && Number.isFinite(p.y)));
  if (!allPts.length) {
    return `<div class="well-box u-s8">${esc(NOAA_NO_DATA_MSG)}</div>`;
  }
  const xs = allPts.map((p) => p.x);
  const ys = allPts.map((p) => p.y);
  if (thresholdVal != null && Number.isFinite(thresholdVal)) ys.push(thresholdVal);
  for (const ln of extraLines) {
    if (Number.isFinite(ln.y)) ys.push(ln.y);
  }
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs) === minX ? minX + 3600000 : Math.max(...xs);
  const scale = computeNiceScale(Math.min(...ys), Math.max(...ys));
  const minY = scale.min,
    maxY = scale.max;

  const W = 820;
  const H = height;
  const L = 58,
    R = 795,
    T = 42,
    B = H - 34;
  if (onReturnScale) onReturnScale({ minY, maxY, T, B, H });

  const mapX = (x) => L + ((x - minX) / (maxX - minX)) * (R - L);
  const mapY = (y) => B - ((y - minY) / Math.max(1e-6, maxY - minY)) * (B - T);

  const gridLines = [];
  for (const val of scale.ticks) {
    const py = mapY(val).toFixed(1);
    gridLines.push(`<line x1="${L}" y1="${py}" x2="${R}" y2="${py}" stroke="#e2e8f0" stroke-width="1"/>`);
    gridLines.push(`<text x="${L - 7}" y="${+py + 4}" text-anchor="end" font-size="11" fill="#334155">${val.toFixed(scale.decimals)}</text>`);
  }

  const labelSource = series.find((s) => s.points.length)?.points || allPts;
  const tickCount = Math.min(6, labelSource.length);
  for (let i = 0; i < tickCount; i++) {
    const idx = Math.floor((i * (labelSource.length - 1)) / Math.max(1, tickCount - 1));
    const pt = labelSource[idx];
    if (!pt) continue;
    const px = mapX(pt.x).toFixed(1);
    gridLines.push(`<line x1="${px}" y1="${T}" x2="${px}" y2="${B}" stroke="#f1f5f9" stroke-width="1"/>`);
    gridLines.push(`<text x="${px}" y="${B + 17}" text-anchor="middle" font-size="10.5" fill="#334155">${esc(pt.label || '')}</text>`);
  }

  const paths = series
    .map((s) => {
      let d = '';
      let open = false;
      let prevX = null;
      for (const p of s.points) {
        if (p.y == null || !Number.isFinite(p.y)) {
          open = false;
          continue;
        }
        if (prevX != null && s.maxGapMs && p.x - prevX > s.maxGapMs) open = false;
        d += `${open ? 'L' : 'M'}${mapX(p.x).toFixed(1)},${mapY(p.y).toFixed(1)} `;
        open = true;
        prevX = p.x;
      }
      return d
        ? `<path d="${d}" fill="none" stroke="${s.color}" stroke-width="${s.width || 1.9}" ${s.dash ? `stroke-dasharray="${s.dash}"` : ''}/>`
        : '';
    })
    .join('');

  // Wind direction arrows along wind speed series
  const validArrows = windArrows.filter((p) => p.y != null && Number.isFinite(p.y) && p.deg != null && Number.isFinite(p.deg));
  const arrowStride = Math.max(1, Math.ceil(validArrows.length / 18));
  const arrowsSvg = validArrows
    .filter((_, idx) => idx % arrowStride === 0)
    .map((p) => {
      const px = mapX(p.x).toFixed(1);
      const py = mapY(p.y).toFixed(1);
      // Meteorological wind_dir_deg is direction FROM -> vector blows toward deg + 180
      const rot = (Number(p.deg) + 180) % 360;
      return `<g transform="translate(${px},${py}) rotate(${rot})"><line x1="0" y1="7" x2="0" y2="-7" stroke="#0f366d" stroke-width="1.4"/><polygon points="0,-9 -3,-3 3,-3" fill="#0f366d"/></g>`;
    })
    .join('');

  const watermarkSvg = preliminaryWatermark
    ? `<text x="${(L + R) / 2}" y="${(T + B) / 2 + 12}" text-anchor="middle" font-size="38" font-weight="800" fill="#cbd5e1" opacity="0.42" letter-spacing="4">PRELIMINARY</text>`
    : '';

  const nowLine =
    nowMs != null && nowMs >= minX && nowMs <= maxX
      ? `<line x1="${mapX(nowMs).toFixed(1)}" y1="${T}" x2="${mapX(nowMs).toFixed(1)}" y2="${B}" stroke="#2ca02c" stroke-width="1.8"/><text x="${(mapX(nowMs) + 4).toFixed(1)}" y="${T + 12}" font-size="10" fill="#1b7837" font-weight="700">Current Time</text>`
      : '';

  const threshLine =
    thresholdVal != null && Number.isFinite(thresholdVal) && thresholdVal >= minY && thresholdVal <= maxY
      ? `<line x1="${L}" y1="${mapY(thresholdVal).toFixed(1)}" x2="${R}" y2="${mapY(thresholdVal).toFixed(1)}" stroke="#d9534f" stroke-width="1.5" stroke-dasharray="5 4"/>`
      : '';

  const extraSvg = extraLines
    .filter((ln) => Number.isFinite(ln.y) && ln.y >= minY && ln.y <= maxY)
    .map(
      (ln) =>
        `<line x1="${L}" y1="${mapY(ln.y).toFixed(1)}" x2="${R}" y2="${mapY(ln.y).toFixed(1)}" stroke="${ln.color || '#dc2626'}" stroke-width="1.3" stroke-dasharray="4 3"/><text x="${R - 4}" y="${(mapY(ln.y) - 3).toFixed(1)}" text-anchor="end" font-size="9.5" font-weight="700" fill="${ln.color || '#dc2626'}">${esc(ln.label)}</text>`,
    )
    .join('');

  const marks = extremaLabels
    .filter((m) => m.x >= minX && m.x <= maxX && Number.isFinite(m.y))
    .slice(0, 24)
    .map((m) => `<text x="${mapX(m.x).toFixed(1)}" y="${(mapY(m.y) - 6).toFixed(1)}" text-anchor="middle" font-size="10" font-weight="700" fill="#111">${m.y}</text>`)
    .join('');

  const legend = series
    .filter((s) => s.showInLegend !== false && s.points.some((p) => p.y != null))
    .map(
      (s) =>
        `<span class="chart-legend-item"><svg width="16" height="6" viewBox="0 0 16 6" aria-hidden="true"><line x1="0" y1="3" x2="16" y2="3" stroke="${s.color}" stroke-width="3"/></svg> ${esc(s.name)}</span>`,
    )
    .join('');

  const cid = `chart-${++chartSeq}`;
  const menuOpen = openChartMenuId === cid;

  return `
  <div class="chart-box" data-chart-box="${cid}">
    <div class="chart-menu-wrap">
      <button type="button" class="chart-menu-btn" data-action="toggle-chart-menu" data-chart-id="${cid}" aria-label="Chart export menu" title="Chart context menu">☰</button>
      <div class="chart-menu-pop" ${menuOpen ? '' : 'hidden'}>
        <button type="button" data-action="download-chart-svg" data-chart-id="${cid}">Download SVG Image</button>
        <button type="button" data-action="print-chart">Print Chart</button>
      </div>
    </div>
    <svg id="svg-${cid}" viewBox="0 0 ${W} ${H}" ${interactive ? 'data-interactive-svg="1" tabindex="0"' : ''} role="img" aria-label="${esc(title)}">
      <rect width="${W}" height="${H}" fill="#ffffff" stroke="#e5e5e5"/>
      <text x="${W / 2}" y="16" text-anchor="middle" font-size="11.5" font-weight="700" fill="#111">${esc(title)}</text>
      ${subtitle ? `<text x="${W / 2}" y="30" text-anchor="middle" font-size="10.5" fill="#333">${esc(subtitle)}</text>` : ''}
      ${yLabel ? `<text x="14" y="${(T + B) / 2}" text-anchor="middle" font-size="10.5" fill="#444" transform="rotate(-90 14 ${(T + B) / 2})">${esc(yLabel)}</text>` : ''}
      ${gridLines.join('')}
      ${watermarkSvg}
      ${threshLine}
      ${extraSvg}
      ${nowLine}
      ${paths}
      ${arrowsSvg}
      ${marks}
      ${interactive ? `<line id="chart-cursor" x1="0" y1="${T}" x2="0" y2="${B}" stroke="#333" stroke-dasharray="3 3" visibility="hidden"/>` : ''}
      <text x="${R - 4}" y="${B - 4}" text-anchor="end" font-size="9" fill="#666">NOAA/NOS/Center for Operational Oceanographic Products and Services</text>
    </svg>
    <div class="u-s9">${legend}</div>
    ${interactive ? '<div id="chart-readout" class="chart-readout">Move pointer over plot or press Left/Right arrow keys to inspect values.</div>' : ''}
  </div>`;
}

function renderVisualDatumsSvg(station, datum, units, chartScale) {
  const dMap = station.datums_mllw_ft || {};
  const off = dMap[datum] ?? 0;
  const uLabel = units === 'metric' ? 'm' : 'ft';
  const keys = ['HAT', 'MHHW', 'MHW', 'MTL', 'MSL', 'MLW', 'MLLW', 'NAVD88', 'LAT'].filter(
    (k) => dMap[k] != null && Number.isFinite(dMap[k]),
  );
  const { minY, maxY, T, B, H } = chartScale || { minY: -2, maxY: 8, T: 42, B: 276, H: 310 };
  const mapY = (y) => B - ((y - minY) / Math.max(1e-6, maxY - minY)) * (B - T);

  const items = keys
    .map((k) => {
      const val = units === 'metric' ? (dMap[k] - off) * 0.3048 : dMap[k] - off;
      const rawY = Math.max(T + 4, Math.min(B - 4, mapY(val)));
      return { k, val: val.toFixed(2), trueY: rawY, labelY: rawY };
    })
    .sort((a, b) => a.trueY - b.trueY);

  // De-collide text labels while keeping tick pointer anchored at trueY
  for (let i = 1; i < items.length; i++) {
    if (items[i].labelY - items[i - 1].labelY < 14) {
      items[i].labelY = items[i - 1].labelY + 14;
    }
  }

  return `
  <div class="visual-datums-box" aria-label="Visual Datums Elevation Column">
    <svg viewBox="0 0 175 ${H + 22}">
      <rect width="175" height="${H + 22}" fill="#f8fafc" stroke="#e2e8f0"/>
      <text x="87" y="18" text-anchor="middle" font-size="11.5" font-weight="700" fill="#154992">Datums (${esc(datum)}, ${uLabel})</text>
      <line x1="26" y1="${T}" x2="26" y2="${B}" stroke="#64748b" stroke-width="2"/>
      ${items
        .map(
          (it) => `
          <circle cx="26" cy="${it.trueY.toFixed(1)}" r="3" fill="#154992"/>
          <line x1="12" y1="${it.trueY.toFixed(1)}" x2="42" y2="${it.labelY.toFixed(1)}" stroke="#154992" stroke-width="1.2"/>
          <text x="46" y="${(it.labelY + 3.5).toFixed(1)}" font-size="10.5" font-weight="700" fill="#0f172a">${esc(it.k)}</text>
          <text x="166" y="${(it.labelY + 3.5).toFixed(1)}" text-anchor="end" font-size="10.5" fill="#334155">${it.val}</text>`,
        )
        .join('')}
    </svg>
  </div>`;
}

/* ---------- 1. HOME PAGE (#/) ---------- */
async function renderHomePage() {
  main.className = 'home-full';
  const [, newsRes] = await Promise.all([ensureCatalog(), callTool('products.get', { section: 'news' })]);
  const featured = newsRes.data.featured;
  const recent = (newsRes.data.articles || []).slice(1, 4);

  return `
  ${
    !alertDismissed
      ? `<div class="alert-banner">
          <img src="/assets/ui/high_low_water_alert_white.png" alt="" />
          <a href="#/inundation">High and Low Water Conditions.</a>
          <button type="button" class="alert-close" data-action="dismiss-alert" aria-label="Dismiss banner">×</button>
        </div>`
      : ''
  }
  <section class="home-hero">
    <div class="home-hero-copy">
      <h2>Choose a region on the map</h2>
      <p>to access your local water levels, tide and current predictions, and other oceanographic and meteorological conditions, or search below.</p>
      <form id="home-search-form" class="home-search-box" autocomplete="off">
        <label for="home-q">Search:</label>
        <div class="home-search-input-row">
          <input id="home-q" name="q" placeholder="Station ID/City/State/Territory/Zip" aria-label="Search station ID, city, state, territory, ZIP, or coordinates" />
          <button type="submit" aria-label="Search"><img src="/assets/ui/search.png" width="16" height="16" alt="" /></button>
        </div>
      </form>
    </div>
    <div class="us-map-wrap">
      <div class="map-region-pills" aria-label="Regional map shortcuts">
        <a href="#/map?region=West+Coast">West Coast</a>
        <a href="#/map?region=Mid-Atlantic+%26+Southeast">Mid-Atlantic &amp; Southeast</a>
        <a href="#/map?region=New+England">New England</a>
        <a href="#/map?region=Gulf+Coast">Gulf Coast</a>
        <a href="#/map?region=Great+Lakes">Great Lakes</a>
        <a href="#/map?region=Alaska">Alaska</a>
        <a href="#/map?region=Hawaii+%26+Pacific+Islands">Hawaii &amp; Pacific</a>
        <a href="#/map?region=Caribbean">Caribbean</a>
      </div>
      ${NOAA_HOME_MAP_SVG}
    </div>
  </section>

  <section class="home-gateways-band">
    <div class="home-gateways">
      <article class="gateway-card">
        <img class="gateway-icon-img" src="/assets/ui/ports.jpg" alt="PORTS icon" />
        <div>
          <h3><a href="#/ports">PORTS®</a></h3>
          <p>An integrated system of sensors concentrated in seaports across the U.S. that provide accurate and reliable real-time information about environmental conditions.</p>
        </div>
      </article>
      <article class="gateway-card">
        <img class="gateway-icon-img" src="/assets/ui/coastal-inundation-dashboard.png" alt="Coastal Inundation Dashboard icon" />
        <div>
          <h3><a href="#/inundation">Coastal Inundation Dashboard</a></h3>
          <p>Provides real-time and historical coastal flood information at select National Water Level Observation Network locations.</p>
        </div>
      </article>
      <article class="gateway-card">
        <img class="gateway-icon-img" src="/assets/ui/tidesandwaterlevels.jpg" alt="Tide Predictions icon" />
        <div>
          <h3><a href="#/tide-predictions">Tide Predictions</a></h3>
          <p>Official U.S. high and low harmonic and subordinate tide predictions, sub-hourly curves, and published annual tide tables.</p>
        </div>
      </article>
      <article class="gateway-card">
        <img class="gateway-icon-img" src="/assets/ui/high-tide-bulletin.png" alt="High Tide Flooding Outlooks icon" />
        <div>
          <h3><a href="#/htf-annual">High Tide Flooding Outlooks</a></h3>
          <p>Show when, where, and how often high tide flooding may occur at coastal locations with annual and monthly projections.</p>
        </div>
      </article>
      <article class="gateway-card">
        <img class="gateway-icon-img" src="/assets/ui/operationalfortcastsystems.jpg" alt="Operational Forecast Systems icon" />
        <div>
          <h3><a href="#/models">Operational Forecast Systems</a></h3>
          <p>Nowcast and forecast model guidance on water levels, currents, wind, salinity, and water temperature across U.S. coastal waters and the Great Lakes.</p>
        </div>
      </article>
    </div>
  </section>

  ${
    featured
      ? `<section class="home-news-feature">
          <div class="home-news-grid">
            <div class="home-news-photo-wrap">
              ${featured.image ? `<img src="/assets/news/${esc(featured.image)}" alt="${esc(featured.title)}" />` : ''}
            </div>
            <div class="home-news-copy">
              <div class="featured-news-kicker">Featured News</div>
              <h3>${esc(featured.title)}</h3>
              <div class="home-news-date">${esc(featured.date_display)}</div>
              <p>${esc(featured.summary)}</p>
              <a class="btn btn-primary" href="#/news?id=${featured.article_id}">Read More</a>
            </div>
          </div>
        </section>`
      : ''
  }

  <section class="home-recent-news">
    <div class="home-recent-head">
      <h4>Recent News</h4>
      <hr/>
      <a href="#/news">[ Click Here for More News ]</a>
    </div>
    <div class="three-panels">
      ${recent
        .map(
          (art) => `
          <div>
            <strong><a href="#/news?id=${art.article_id}">${esc(art.title)}</a></strong>
            <div class="muted">${esc(art.date_display)}</div>
            <p class="muted">${esc(art.summary)}</p>
          </div>`,
        )
        .join('')}
    </div>
  </section>`;
}

/* ---------- 1b. TIDES & CURRENTS MAP (#/map — ALL Pins, Zero 160-Pin Cap!) ---------- */
async function renderTidesCurrentsMapPage(query) {
  main.className = '';
  const region = (query.region || '').trim();
  const q = (query.q || '').trim();
  const layer = query.layer || uiState.mapLayer || 'water_levels';
  uiState.mapLayer = layer;

  const res = await callTool('stations.search', {
    catalog: layer,
    ...(region ? { region } : {}),
    ...(q ? { query: q } : {}),
    limit: 6000,
  });

  const pinsHtml = res.stations
    .map((s) => {
      const xy = projectPinToNationalSvg(s.latitude, s.longitude);
      if (!xy) return '';
      const href =
        s.catalog === 'currents'
          ? `#/currents/predictions?id=${encodeURIComponent(s.station_id)}`
          : s.catalog === 'tide_predictions'
            ? `#/station/${encodeURIComponent(s.station_id)}/predictions`
            : `#/station/${encodeURIComponent(s.station_id)}`;
      const fill = s.status === 'historic' ? '#64748b' : s.catalog === 'currents' ? '#d93025' : '#154992';
      return `<a href="${esc(href)}"><circle cx="${xy[0].toFixed(1)}" cy="${xy[1].toFixed(1)}" r="3.3" fill="${fill}" stroke="#ffffff" stroke-width="0.7"><title>${esc(s.station_id + ' ' + s.name + (s.state ? ', ' + s.state : ''))}</title></circle></a>`;
    })
    .join('');

  const mapWithPins = NOAA_HOME_MAP_SVG.replace('</svg>', `<g class="all-station-pins">${pinsHtml}</g></svg>`);

  return `
  <div class="crumb-bar"><a href="#/">Home</a> <span>/</span> <a href="#/products">Products</a> <span>/</span> <strong>Tides &amp; Currents Map</strong></div>
  <div class="u-s47 u-s5">
    <h1 class="u-s22">Tides &amp; Currents Map ${region ? `— ${esc(region)}` : ''} (${res.total} stations)</h1>
    <div class="seg-group">
      ${[
        ['water_levels', `Active Water Levels (${res.counts.active_water_levels})`],
        ['active_and_historic_wl', `Active & Historic (${res.counts.total_water_levels})`],
        ['tide_predictions', `Tide Predictions (${res.counts.tide_predictions})`],
        ['currents', `Currents (${res.counts.current_bins})`],
        ['ports', 'PORTS®'],
      ]
        .map(
          ([k, lbl]) =>
            `<button type="button" class="${layer === k ? 'active' : ''}" data-action="map-layer" data-layer="${k}">${esc(lbl)}</button>`,
        )
        .join('')}
    </div>
  </div>
  <form id="map-filter-form" class="filter-bar">
    <div class="u-s78">
      <label class="u-s17">Region:
        <select name="region" class="u-s18">
          <option value="">All Regions Nationwide</option>
          ${[
            'West Coast',
            'Mid-Atlantic & Southeast',
            'Mid-Atlantic',
            'Southeast',
            'New England',
            'Gulf Coast',
            'Great Lakes',
            'Alaska',
            'Hawaii & Pacific Islands',
            'Caribbean',
          ]
            .map((r) => `<option value="${esc(r)}" ${region.toLowerCase() === r.toLowerCase() ? 'selected' : ''}>${esc(r)}</option>`)
            .join('')}
        </select>
      </label>
      <label class="u-s17">Search:
        <input name="q" class="u-s18" value="${esc(q)}" placeholder="Station ID, city, ZIP, or lat,lon" />
      </label>
      <input type="hidden" name="layer" value="${esc(layer)}" />
      <button type="submit" class="btn-primary">Filter Map</button>
      ${region || q ? `<a class="btn" href="#/map?layer=${encodeURIComponent(layer)}">Reset</a>` : ''}
    </div>
    <span class="muted">Showing all ${res.stations.length} matching station pins on map</span>
  </form>
  <div class="national-map-box">${mapWithPins}</div>
  <div class="table-wrap u-s42">
    <table class="noaa-table">
      <thead><tr><th>Station ID</th><th>Name</th><th>State / Area</th><th>Region</th><th>Coordinates</th><th>Status / Type</th>${res.search_origin ? '<th>Distance</th>' : ''}</tr></thead>
      <tbody>
        ${
          res.stations.length
            ? res.stations
                .slice(0, 800)
                .map((s) => {
                  const href =
                    s.catalog === 'currents'
                      ? `#/currents/predictions?id=${encodeURIComponent(s.station_id)}`
                      : s.catalog === 'tide_predictions'
                        ? `#/station/${encodeURIComponent(s.station_id)}/predictions`
                        : `#/station/${encodeURIComponent(s.station_id)}`;
                  return `<tr>
                    <td><a href="${esc(href)}"><strong>${esc(s.station_id)}</strong></a></td>
                    <td><a href="${esc(href)}">${esc(s.name)}</a></td>
                    <td>${esc(s.area || s.state || '')}</td>
                    <td>${esc(s.region || '')}</td>
                    <td>${esc(s.lat_dmm || '')}, ${esc(s.lon_dmm || '')}</td>
                    <td><span class="badge-pill ${s.status === 'historic' ? 'badge-hist' : ''}">${esc(s.status === 'historic' ? 'Historic' : s.prediction_type || s.catalog)}</span></td>
                    ${res.search_origin ? `<td>${s.distance_km ?? '—'} km</td>` : ''}
                  </tr>`;
                })
                .join('')
            : `<tr><td colspan="7">${esc(NOAA_NO_DATA_MSG)}</td></tr>`
        }
      </tbody>
    </table>
  </div>`;
}

/* ---------- 2. WATER LEVELS STATION SELECTION (#/stations & #/all-stations) ---------- */
async function renderStationsDirectory(query, isAllStationsPage = false) {
  main.className = '';
  const cat = await ensureCatalog();
  const q = (query.q ?? uiState.stationsFilter ?? '').trim();
  const regFilter = (query.region || '').trim();
  const stFilter = (query.state || '').trim();

  if (isAllStationsPage || (q && !query.area && !query.mode)) {
    // Universal search across ALL station types (Active WL, Historic WL, Tide Predictions, Currents, ZIP, lat,lon, city)
    const searchCat = query.catalog || 'all';
    const res = await callTool('stations.search', {
      catalog: searchCat,
      ...(q ? { query: q } : {}),
      ...(regFilter ? { region: regFilter } : {}),
      ...(stFilter ? { state: stFilter } : {}),
      limit: 1200,
    });
    return `
    <div class="crumb-bar"><a href="#/">Home</a> <span>/</span> <a href="#/products">Products</a> <span>/</span> <strong>${isAllStationsPage ? 'All Stations' : 'Station Search Results'}</strong></div>
    <div class="dir-header">
      <h3>${isAllStationsPage ? 'All NOAA Tides & Currents Stations' : `Search Results${q ? ` for "${esc(q)}"` : ''}`} (${res.total} matching)</h3>
      ${res.search_origin ? `<p class="muted">Sorted by distance from ${res.search_origin.kind === 'zip' ? `ZIP ${esc(res.search_origin.zip)}` : 'coordinates'} (${res.search_origin.latitude.toFixed(3)}°, ${res.search_origin.longitude.toFixed(3)}°)</p>` : ''}
    </div>
    <form id="all-stations-form" class="filter-bar">
      <div class="u-s78">
        <input name="q" class="u-s58" value="${esc(q)}" placeholder="Station ID, city, ZIP, or lat,lon" />
        <select name="catalog" class="u-s79">
          ${[
            ['all', 'All Station Types'],
            ['water_levels', `Active Water Levels (${cat.counts.active_water_levels})`],
            ['active_and_historic_wl', `Active & Historic Water Levels (${cat.counts.total_water_levels})`],
            ['historic_water_levels', `Historic Water Levels (${cat.counts.historic_water_levels})`],
            ['tide_predictions', `Tide Predictions (${cat.counts.tide_predictions})`],
            ['currents', `Current Bins (${cat.counts.current_bins})`],
            ['ports', 'PORTS® Stations'],
          ]
            .map(([k, lbl]) => `<option value="${k}" ${searchCat === k ? 'selected' : ''}>${esc(lbl)}</option>`)
            .join('')}
        </select>
        <button type="submit" class="btn-primary">Search</button>
        <a class="btn" href="#/stations">Water Levels Directory</a>
      </div>
    </form>
    <div class="table-wrap u-s42">
      <table class="noaa-table">
        <thead><tr><th>ID</th><th>Station Name</th><th>Catalog / Status</th><th>State / Area</th><th>Coordinates</th>${res.search_origin ? '<th>Distance</th>' : ''}</tr></thead>
        <tbody>
          ${
            res.stations.length
              ? res.stations
                  .map((s) => {
                    const href =
                      s.catalog === 'currents'
                        ? `#/currents/predictions?id=${encodeURIComponent(s.station_id)}`
                        : s.catalog === 'tide_predictions'
                          ? `#/station/${encodeURIComponent(s.station_id)}/predictions`
                          : `#/station/${encodeURIComponent(s.station_id)}`;
                    return `<tr>
                      <td><a href="${esc(href)}"><strong>${esc(s.station_id)}</strong></a></td>
                      <td><a href="${esc(href)}">${esc(s.name)}</a></td>
                      <td><span class="badge-pill ${s.status === 'historic' ? 'badge-hist' : ''}">${esc(s.status === 'historic' ? `Historic (${s.established || ''}–${s.removed || ''})` : s.catalog)}</span></td>
                      <td>${esc(s.area || s.state || '')}</td>
                      <td>${esc(s.lat_dmm || '')}, ${esc(s.lon_dmm || '')}</td>
                      ${res.search_origin ? `<td>${s.distance_km ?? '—'} km</td>` : ''}
                    </tr>`;
                  })
                  .join('')
              : `<tr><td colspan="6">${esc(NOAA_NO_DATA_MSG)}</td></tr>`
          }
        </tbody>
      </table>
    </div>`;
  }

  let list = uiState.stationsHistoricMode ? [...(await ensureActiveAndHistoricWl())] : [...cat.wl];
  if (regFilter || stFilter) {
    const rFiltered = await callTool('stations.search', {
      catalog: uiState.stationsHistoricMode ? 'active_and_historic_wl' : 'water_levels',
      ...(regFilter ? { region: regFilter } : {}),
      ...(stFilter ? { state: stFilter } : {}),
      limit: 5000,
    });
    list = rFiltered.stations;
  }

  list.sort((a, b) =>
    uiState.stationsSort === 'name' ? a.name.localeCompare(b.name) : a.station_id.localeCompare(b.station_id),
  );

  const byArea = new Map();
  for (const s of list) {
    const area = s.area || s.state || 'Other';
    let arr = byArea.get(area);
    if (!arr) {
      arr = [];
      byArea.set(area, arr);
    }
    arr.push(s);
  }
  const areas = [...byArea.keys()].sort((a, b) => a.localeCompare(b));
  const favStations = cat.wl.filter((s) => favoriteIds.has(s.station_id));

  return `
  <div class="crumb-bar">
    <a href="#/">Home</a> <span>/</span> <a href="#/products">Products</a> <span>/</span> <strong>Water Levels</strong>
  </div>
  <div class="dir-header">
    <h3>Water Levels - Station Selection</h3>
    <p class="u-s13">NOAA provides real-time water level information that is updated every 6 minutes. Search for a station below by name, or use the <a href="#/map">Tides &amp; Currents Map</a> to browse by region.</p>
    <div class="seg-group">
      <button type="button" class="${!uiState.stationsHistoricMode ? 'active' : ''}" data-action="stations-mode" data-mode="active">Active Stations Only (${cat.counts.active_water_levels})</button>
      <button type="button" class="${uiState.stationsHistoricMode ? 'active' : ''}" data-action="stations-mode" data-mode="historic">Active &amp; Historic Stations (${cat.counts.total_water_levels})</button>
    </div>
  </div>

  <div class="mobile-jump-bar">
    <label for="mobile-area-select">
      Jump to area:
      <select id="mobile-area-select">
        <option value="">Select state or Great Lakes area (${areas.length})…</option>
        ${areas.map((a) => `<option value="area-${esc(a.replace(/[^a-zA-Z0-9]+/g, '-'))}">${esc(a)} (${byArea.get(a).length})</option>`).join('')}
      </select>
    </label>
  </div>

  <div class="dir-layout">
    <aside class="dir-sidebar desktop-area-sidebar" aria-label="Jump to area">
      <span class="side-head">JUMP TO AREA</span>
      <a href="#/favorites"><strong>★ Favorite Stations (${favoriteIds.size})</strong></a>
      ${regFilter || stFilter ? `<a class="u-s15" href="#/stations">✕ Clear region filter</a>` : ''}
      ${areas.map((a) => `<a href="#/stations?area=${encodeURIComponent(a)}" data-jump-area="${esc(a)}">${esc(a)} (${byArea.get(a).length})</a>`).join('')}
    </aside>
    <div>
      <div class="filter-bar">
        <div>
          Sort by
          <div class="seg-group u-s16">
            <button type="button" class="${uiState.stationsSort === 'name' ? 'active' : ''}" data-action="stations-sort" data-sort="name">Name</button>
            <button type="button" class="${uiState.stationsSort === 'id' ? 'active' : ''}" data-action="stations-sort" data-sort="id">Station ID</button>
          </div>
          <span class="u-s44">Showing <strong>${list.length}</strong> stations across <strong>${areas.length}</strong> areas</span>
        </div>
        <label class="u-s17">
          Filter
          <input class="u-s18" id="stations-filter-input" value="${esc(uiState.stationsFilter)}" placeholder="Enter a station name or ID" />
        </label>
      </div>

      ${
        favStations.length && !regFilter && !stFilter
          ? `<section class="area-section">
              <h2>★ Favorite Stations</h2>
              <div class="area-grid">
                ${favStations.map((s) => `<a href="#/station/${esc(s.station_id)}">${esc(s.station_id)} ${esc(s.name)}, ${esc(s.state)}</a>`).join('')}
              </div>
            </section>`
          : ''
      }

      <div id="stations-results">
        ${
          areas.length
            ? areas
                .map(
                  (area) => `
                  <section class="area-section" id="area-${esc(area.replace(/[^a-zA-Z0-9]+/g, '-'))}">
                    <h2>${esc(area)} <small class="muted">(${byArea.get(area).length})</small></h2>
                    <div class="area-grid">
                      ${byArea
                        .get(area)
                        .map(
                          (s) =>
                            `<a href="#/station/${esc(s.station_id)}">${esc(s.station_id)} ${esc(s.name)}${s.state && s.state !== area ? ', ' + esc(s.state) : ''}${s.status === 'historic' ? ' (H)' : ''}</a>`,
                        )
                        .join('')}
                    </div>
                  </section>`,
                )
                .join('')
            : `<div class="well-box">${esc(NOAA_NO_DATA_MSG)}</div>`
        }
      </div>
    </div>
  </div>`;
}

/* ---------- 3. STATION HOME (#/station/:id) ---------- */
async function renderStationHome(stationId) {
  main.className = '';
  const res = await callTool('station.get', { station_id: stationId, units: account.units });
  const s = res.station;
  if (s.station_kind === 'current') {
    goHash(`currents/predictions?id=${encodeURIComponent(s.bin_id || s.station_id)}`);
    return '';
  }
  if (s.station_kind === 'tide_prediction') {
    goHash(`station/${encodeURIComponent(s.station_id)}/predictions`);
    return '';
  }

  const units = account.units;
  const uLen = units === 'metric' ? 'm' : 'ft.';
  const uWind = units === 'metric' ? 'm/s' : 'kn.';
  const uTemp = units === 'metric' ? '°C' : '°F';
  const photos = s.photos || [];
  const resolvedPhotos = await ensureStationPhotoUrls(photos);
  const primaryPhoto = photos[0] ? resolvedPhotos[photos[0]] || `/assets/photos/${photos[0]}` : null;
  const moreCount = Math.max(0, photos.length - 1);
  const obs = res.latest_observations;

  const wlPtsAll = (obs.series_36h?.water || []).map((p) => ({
    x: Date.parse(p.timestamp),
    y: p.observed,
    p: p.predicted,
    quality: p.quality,
    label: p.label,
  }));
  const wlVerifiedPts = wlPtsAll.map((p) => ({ x: p.x, y: p.quality === 'verified' ? p.y : null, label: p.label }));
  const wlPrelimPts = wlPtsAll.map((p) => ({ x: p.x, y: p.quality !== 'verified' ? p.y : null, label: p.label }));
  const wlPredPts = wlPtsAll.map((p) => ({ x: p.x, y: p.p, label: p.label }));
  const hasPrelimWl = wlPrelimPts.some((p) => p.y != null);

  const metPts = (obs.series_36h?.met || []).map((p) => ({
    x: Date.parse(p.timestamp),
    label: p.label,
    ...p,
  }));

  const plotRow = (label, bigVal, sub1, sub2, chartHtml) => `
    <div class="obs-plot-row">
      <div class="obs-readout">
        <strong class="label">${esc(label)}</strong>
        <span class="big-val">${esc(bigVal)}</span>
        <small><strong>${esc(sub1)}</strong></small>
        <small>${esc(sub2)}</small>
      </div>
      <div>${chartHtml}</div>
    </div>`;

  const wlLatest = obs.water_level;
  const windLatest = obs.wind;
  const airLatest = obs.air_temp;
  const pressLatest = obs.air_pressure;
  const waterTempLatest = obs.water_temp;

  const plotsHtml = [
    plotRow(
      'Water Levels',
      wlLatest ? `${wlLatest.observed} ${uLen}` : '—',
      'MLLW',
      wlLatest ? `as of ${wlLatest.label} LST/LDT` : 'No recent readings',
      renderLineChartSvg({
        title: `NOAA/NOS/CO-OPS Water Levels at ${s.station_id}, ${s.name} ${s.state || ''}`,
        yLabel: `Height (${uLen} MLLW)`,
        preliminaryWatermark: hasPrelimWl,
        series: [
          { name: 'Predictions', color: '#1e88e5', points: wlPredPts },
          { name: 'Verified', color: '#2ca02c', points: wlVerifiedPts },
          { name: 'Preliminary', color: '#d93025', points: wlPrelimPts },
        ],
        height: 220,
      }),
    ),
    plotRow(
      'Winds',
      windLatest ? `${windLatest.wind_speed}${uWind}` : '—',
      windLatest?.wind_dir ? `from ${windLatest.wind_dir} (${windLatest.wind_dir_deg ?? ''}°)` : 'Wind sensor',
      windLatest ? `as of ${windLatest.label} LST/LDT` : 'Sensor unavailable',
      renderLineChartSvg({
        title: `NOAA/NOS/CO-OPS Wind at ${s.station_id}, ${s.name} ${s.state || ''}`,
        yLabel: `Speed (${uWind})`,
        windArrows: metPts.map((p) => ({ x: p.x, y: p.wind_speed, deg: p.wind_dir_deg })),
        series: [
          { name: 'Wind Speed', color: '#1e88e5', points: metPts.map((p) => ({ x: p.x, y: p.wind_speed, label: p.label })) },
          { name: 'Gusts', color: '#d93025', points: metPts.map((p) => ({ x: p.x, y: p.wind_gust, label: p.label })) },
        ],
        height: 210,
      }),
    ),
    plotRow(
      'Air Temp',
      airLatest ? `${airLatest.air_temp}${uTemp}` : '—',
      'Air Temperature',
      airLatest ? `as of ${airLatest.label} LST/LDT` : 'Sensor unavailable',
      renderLineChartSvg({
        title: `NOAA/NOS/CO-OPS Air Temperature at ${s.station_id}, ${s.name} ${s.state || ''}`,
        yLabel: `Degrees (${uTemp})`,
        series: [{ name: 'Air Temp', color: '#2b8cbe', points: metPts.map((p) => ({ x: p.x, y: p.air_temp, label: p.label })) }],
        height: 205,
      }),
    ),
    pressLatest || !waterTempLatest
      ? plotRow(
          'Air Pressure',
          pressLatest ? `${pressLatest.air_pressure}` : '—',
          'millibars',
          pressLatest ? `as of ${pressLatest.label} LST/LDT` : 'Sensor unavailable',
          renderLineChartSvg({
            title: `NOAA/NOS/CO-OPS Barometric Pressure at ${s.station_id}, ${s.name} ${s.state || ''}`,
            yLabel: 'Millibars (mb)',
            series: [{ name: 'Barometric Pressure', color: '#2b8cbe', points: metPts.map((p) => ({ x: p.x, y: p.air_pressure, label: p.label })) }],
            height: 205,
          }),
        )
      : plotRow(
          'Water Temp',
          `${waterTempLatest.water_temp}${uTemp}`,
          'Water Temperature',
          `as of ${waterTempLatest.label} LST/LDT`,
          renderLineChartSvg({
            title: `NOAA/NOS/CO-OPS Water Temperature at ${s.station_id}, ${s.name} ${s.state || ''}`,
            yLabel: `Degrees (${uTemp})`,
            series: [{ name: 'Water Temp', color: '#e6550d', points: metPts.map((p) => ({ x: p.x, y: p.water_temp, label: p.label })) }],
            height: 205,
          }),
        ),
  ].join('');

  return `
  ${renderStationHeader(s, '', 'station-home')}
  <h1 class="station-title">${esc(s.name)}${s.state ? ', ' + esc(s.state) : ''} - Station ID: ${esc(s.station_id)}</h1>

  <div class="jump-tabs">
    <a class="active" href="#/station/${esc(s.station_id)}" data-scroll="sec-info">Station Info</a>
    <a href="#/station/${esc(s.station_id)}" data-scroll="sec-tides">Today's Tides</a>
    <a href="#/station/${esc(s.station_id)}" data-scroll="sec-photo">Photos</a>
    <a href="#/station/${esc(s.station_id)}" data-scroll="sec-sensors">Sensor Information</a>
    <a href="#/station/${esc(s.station_id)}" data-scroll="sec-obs">Observations</a>
    <a href="#/station/${esc(s.station_id)}" data-scroll="sec-directions">Directions and Map</a>
    <a href="#/station/${esc(s.station_id)}" data-scroll="sec-products">Available Products</a>
  </div>

  <div class="three-panels" id="sec-info">
    <section class="summary-card">
      <table class="info-table">
        <tbody>
          <tr><td>Established:</td><td>${esc(s.established || 'N/A')}</td></tr>
          <tr><td>Time Meridian:</td><td>${esc(s.time_meridian || 'N/A')}</td></tr>
          <tr><td>Present Installation:</td><td>${esc(s.present_installation || 'N/A')}</td></tr>
          <tr><td>Date Removed:</td><td>${esc(s.removed || 'N/A')}</td></tr>
          <tr><td>Water Level Max (ref MHHW):</td><td>${esc(s.max_wl_mhhw || 'N/A')}</td></tr>
          <tr><td>Water Level Min (ref MLLW):</td><td>${esc(s.min_wl_mllw || 'N/A')}</td></tr>
          <tr><td>Mean Range:</td><td>${s.mean_range_ft != null ? `${units === 'metric' ? (s.mean_range_ft * 0.3048).toFixed(2) + ' m' : s.mean_range_ft + ' ft.'}` : 'N/A'}</td></tr>
          <tr><td>Diurnal Range:</td><td>${s.diurnal_range_ft != null ? `${units === 'metric' ? (s.diurnal_range_ft * 0.3048).toFixed(2) + ' m' : s.diurnal_range_ft + ' ft.'}` : 'N/A'}</td></tr>
          <tr><td>Latitude:</td><td>${esc(s.lat_dmm)}</td></tr>
          <tr><td>Longitude:</td><td>${esc(s.lon_dmm)}</td></tr>
          <tr><td>Met Site Elevation:</td><td>${esc(s.met_site_elevation || 'N/A')}</td></tr>
          <tr><td>NOAA Chart / SHEF:</td><td>${esc(s.noaa_chart || '—')} / ${esc(s.shef_code || '—')}</td></tr>
        </tbody>
      </table>
    </section>

    <section class="summary-card well-box" id="sec-tides">
      <div class="u-s20">Today's Tides: ${esc(res.todays_tides.date)} (LST/LDT)</div>
      ${renderNextTideWidget(res.todays_tides, units === 'metric' ? 'm' : 'ft.')}
      <table class="noaa-table">
        <thead><tr><th>Time</th><th>H/L</th><th>Height</th></tr></thead>
        <tbody>
          ${
            res.todays_tides.turns.length
              ? res.todays_tides.turns
                  .map(
                    (t) =>
                      `<tr class="${res.todays_tides.next_tide?.utc_ms === t.utc_ms ? 'highlight' : ''}"><td>${esc(t.time)}</td><td>${esc(t.type)}</td><td>${t.height} ${uLen}</td></tr>`,
                  )
                  .join('')
              : '<tr><td colspan="3">Non-tidal / Great Lakes water level gauge</td></tr>'
          }
        </tbody>
      </table>
    </section>

    <section class="summary-card photo-card" id="sec-photo">
      ${
        primaryPhoto
          ? `<img src="${esc(primaryPhoto)}" alt="NOAA photograph of station ${esc(s.station_id)} ${esc(s.name)}" data-action="open-photos" data-photos="${esc(photos.join(','))}" data-title="${esc(s.name + (s.state ? ', ' + s.state : ''))}" />`
          : renderStationLocatorMap(s)
      }
      <h3>${esc(s.name)}${s.state ? ', ' + esc(s.state) : ''}</h3>
      ${
        photos.length > 1
          ? `<button type="button" class="more-photos" data-action="open-photos" data-photos="${esc(photos.join(','))}" data-title="${esc(s.name + (s.state ? ', ' + s.state : ''))}">${moreCount} more station photo${moreCount === 1 ? '' : 's'} available, click to view.</button>`
          : photos.length === 1
            ? `<button type="button" class="more-photos" data-action="open-photos" data-photos="${esc(photos.join(','))}" data-title="${esc(s.name + (s.state ? ', ' + s.state : ''))}">1 NOAA station photograph available, click to enlarge.</button>`
            : '<span class="u-s21">No station photograph published by NOAA CO-OPS for this site.</span>'
      }
    </section>
  </div>

  ${
    (s.sensors || []).length
      ? `<h2 class="section-heading" id="sec-sensors">Sensor Information</h2>
        <div class="table-wrap">
          <table class="noaa-table">
            <thead><tr><th>Sensor</th><th>Sensor ID</th><th>DCP#</th><th>Sensor Height</th><th>Status</th></tr></thead>
            <tbody>
              ${s.sensors
                .map(
                  (sn) =>
                    `<tr><td><strong>${esc(sn.name)}</strong></td><td>${esc(sn.sensor_id)}</td><td>${esc(sn.dcp)}</td><td>${esc(sn.height)}</td><td>${sn.enabled ? '✔ Enabled' : '✖ Disabled'}${sn.message ? ' - ' + esc(sn.message) : ''}</td></tr>`,
                )
                .join('')}
            </tbody>
          </table>
        </div>`
      : ''
  }

  <div class="obs-header-bar" id="sec-obs">
    <h2 class="section-heading u-s22">Observations</h2>
    <div class="obs-controls">
      <div class="toggle-pill">
        <span>Turn off refresh:</span>
        <button type="button" class="switch-track ${!account.auto_refresh ? 'on' : ''}" data-action="toggle-refresh" aria-pressed="${!account.auto_refresh}" aria-label="Turn off refresh"></button>
      </div>
      <div class="seg-group" role="group" aria-label="Units">
        <button type="button" class="${units === 'standard' ? 'active' : ''}" data-action="set-units" data-units="standard">Standard</button>
        <button type="button" class="${units === 'metric' ? 'active' : ''}" data-action="set-units" data-units="metric">Metric</button>
      </div>
    </div>
  </div>

  ${s.active_notice ? `<div class="disclaimer-box u-s23"><strong>Station Sensor Notice:</strong> ${esc(s.active_notice)}</div>` : ''}
  ${s.disclaimer ? `<div class="disclaimer-box"><strong>Disclaimer for ${esc(s.name)} (${esc(s.station_id)}):</strong> ${esc(s.disclaimer)}</div>` : ''}

  ${
    obs.has_observations
      ? plotsHtml
      : `<div class="well-box u-s24">${esc(obs.no_data_message || NOAA_NO_DATA_MSG)}</div>`
  }

  <div class="directions-row" id="sec-directions">
    <div>
      <p class="u-s25"><strong>How to reach:</strong> ${esc(s.to_reach || `Station ${s.station_id} (${s.name}${s.state ? ', ' + s.state : ''}) is located at ${s.lat_dmm}, ${s.lon_dmm}. Refer to published Bench Mark Sheets for monument descriptions.`)}</p>
      ${renderNearbyPanel(s)}
    </div>
    ${renderStationLocatorMap(s)}
  </div>

  ${renderProductsAvailableFooter(s, 'station-home')}`;
}

/* ---------- 4. WATER LEVELS (#/station/:id/water-levels) ---------- */
async function renderWaterLevelsPage(stationId, query) {
  main.className = '';
  const cat = await ensureCatalog();
  const [defFrom, defTo] = defaultDatePair();
  const interval = query.interval || '6m';
  const datum = query.datum || 'MLLW';
  const tz = query.tz || 'GMT';
  const units = query.units || account.units || 'standard';
  const from = query.from || (interval === 'monthly' ? '2025-01-01' : interval === 'daily' ? '2026-11-01' : defFrom);
  const to = query.to || defTo;

  const r = await callTool('water_levels.query', {
    station_id: stationId,
    range_start: from,
    range_end: to,
    interval,
    datum,
    units,
    time_zone: tz,
  });
  const s = r.station;
  const uLabel = r.meta.unit_label;

  currentPlotPoints = r.levels.map((x, idx) => ({
    x: x.utc_ms || Date.parse(x.iso || x.timestamp) || idx * 3600000,
    label: String(x.timestamp).slice(5),
    observed: x.observed,
    predicted: x.predicted,
    residual: x.residual,
    timestamp: x.timestamp,
    quality: x.quality,
  }));

  const maxGap = interval === '6m' ? 3600000 : 86400000 * 40;
  const verifiedPts = currentPlotPoints.map((p) => ({
    x: p.x,
    y: p.quality === 'verified' ? p.observed : null,
    label: p.label,
  }));
  const prelimPts = currentPlotPoints.map((p) => ({
    x: p.x,
    y: p.quality === 'preliminary' || p.quality === 'synthetic' ? p.observed : null,
    label: p.label,
  }));
  const hasPrelim = prelimPts.some((p) => p.y != null);

  const chartSeries = [
    { name: 'Predictions', color: '#1e88e5', points: currentPlotPoints.map((p) => ({ x: p.x, y: p.predicted, label: p.label })) },
    { name: 'Verified', color: '#2ca02c', points: verifiedPts, maxGapMs: maxGap },
    { name: 'Preliminary', color: '#d93025', points: prelimPts, maxGapMs: maxGap },
  ];
  if (uiState.wlShowResidual) {
    chartSeries.push({
      name: 'Verified/Prelim - Predicted',
      color: '#6a3d9a',
      dash: '4 3',
      points: currentPlotPoints.map((p) => ({ x: p.x, y: p.residual, label: p.label })),
    });
  }

  let capturedScale = null;
  const chartHtml = r.meta.no_data_message && !r.meta.has_observed
    ? `<div class="well-box u-s8">${esc(r.meta.no_data_message)}</div>`
    : renderLineChartSvg({
        title: `NOAA/NOS/CO-OPS Water Levels at ${s.station_id}, ${s.name} ${s.state || ''}`,
        subtitle: `From ${from} to ${to} (${tz}) · Datum: ${datum} (${uLabel})`,
        yLabel: `Height in ${units === 'metric' ? 'meters' : 'feet'} (${datum})`,
        series: chartSeries,
        height: 315,
        nowMs: Date.parse(serverClock),
        preliminaryWatermark: hasPrelim,
        interactive: true,
        onReturnScale: (sc) => {
          capturedScale = sc;
        },
      });

  const selectorStations = cat.wl.some((x) => x.station_id === s.station_id) ? cat.wl : [s, ...cat.wl];

  return `
  ${renderStationHeader(s, '<a href="#/stations">Water Levels</a>', 'water-levels')}
  ${s.disclaimer ? `<div class="disclaimer-box"><strong>Disclaimer for ${esc(s.name)} (${esc(s.station_id)}):</strong> ${esc(s.disclaimer)}</div>` : ''}

  <div class="plot-with-side">
    <div>
      ${chartHtml}
      <div class="u-s9">
        <label class="u-s26"><input type="checkbox" id="toggle-residual" ${uiState.wlShowResidual ? 'checked' : ''}/> Show (Observed - Predicted) Residual Curve</label>
      </div>
    </div>
    ${renderVisualDatumsSvg(s, datum, units, capturedScale)}
  </div>

  <form id="wl-options-form" class="options-well">
    <div>
      <label class="ctl">Options for
        <select name="station_id">
          ${selectorStations.map((x) => `<option value="${esc(x.station_id)}" ${x.station_id === s.station_id ? 'selected' : ''}>${esc(x.station_id)} ${esc(x.name)}${x.state ? ', ' + esc(x.state) : ''}</option>`).join('')}
        </select>
      </label>
      ${renderDateSelects('from', from, 'Begin Date:')}
      ${renderDateSelects('to', to, 'End Date:')}
    </div>
    <div>
      <label class="ctl">Units
        <select name="units">
          <option value="standard" ${units === 'standard' ? 'selected' : ''}>Standard (Feet)</option>
          <option value="metric" ${units === 'metric' ? 'selected' : ''}>Metric (Meters)</option>
        </select>
      </label>
      <label class="ctl">Timezone
        <select name="tz">
          <option value="GMT" ${tz === 'GMT' ? 'selected' : ''}>GMT</option>
          <option value="LST" ${tz === 'LST' ? 'selected' : ''}>LST</option>
          <option value="LST_LDT" ${tz === 'LST_LDT' ? 'selected' : ''}>LST/LDT</option>
        </select>
      </label>
      <label class="ctl">Datum
        <select name="datum">
          ${['MLLW', 'MHHW', 'MHW', 'MTL', 'MSL', 'MLW', 'STND', 'NAVD88'].map((d) => `<option value="${d}" ${d === datum ? 'selected' : ''}>${d}</option>`).join('')}
        </select>
      </label>
    </div>
    <div>
      <div class="u-s29">Shift dates</div>
      <div class="u-s30">
        <button type="button" data-action="wl-shift" data-days="-1">⏮ Back 1 Day</button>
        <button type="button" data-action="wl-shift" data-days="1">Forward 1 Day ⏭</button>
      </div>
      <div class="u-s29">Interval</div>
      <div class="seg-group u-s31" role="group" aria-label="Water level interval">
        ${[
          ['6m', '6 min'],
          ['1h', '1 hr'],
          ['hilo', 'H/L'],
          ['daily', 'Day'],
          ['monthly', 'Month'],
        ]
          .map(([val, lbl]) => `<button type="button" class="${interval === val ? 'active' : ''}" data-action="wl-interval" data-interval="${val}">${lbl}</button>`)
          .join('')}
      </div>
      <input type="hidden" name="interval" value="${esc(interval)}" />
      <div class="u-s29">Update</div>
      <button type="submit" class="btn-primary">↻ Plot</button>
      <button type="button" class="btn-primary" data-action="wl-data-only">↻ Data Only</button>
    </div>
  </form>

  <div class="u-s32">
    <button type="button" id="toggle-wl-listing-btn" data-action="toggle-wl-listing">▤ ${uiState.wlShowListing ? 'Hide Data Listing' : 'Show Data Listing'} (${r.levels.length} rows)</button>
    <div>
      <button type="button" data-action="wl-export" data-fmt="csv">⬇ Download CSV</button>
      <button type="button" data-action="wl-export" data-fmt="txt">⬇ Download TXT</button>
      <button type="button" data-action="wl-export" data-fmt="xml">⬇ Download XML</button>
    </div>
  </div>

  ${
    uiState.wlShowListing
      ? `<div id="wl-data-listing" class="table-wrap u-s33">
          <table class="noaa-table">
            <thead>
              <tr>
                <th>Date/Time (${esc(tz)})</th>
                <th>Predicted (${uLabel})</th>
                <th>Observed (${uLabel})</th>
                <th>Observed - Predicted (${uLabel})</th>
                <th>${interval === 'hilo' ? 'Type' : interval === 'daily' ? 'High / Low' : 'Status'}</th>
              </tr>
            </thead>
            <tbody>
              ${
                r.levels.length
                  ? r.levels
                      .map(
                        (row) =>
                          `<tr>
                            <td>${esc(row.timestamp)}</td>
                            <td>${row.predicted ?? '—'}</td>
                            <td>${row.observed ?? '—'}</td>
                            <td>${row.residual ?? '—'}</td>
                            <td>${esc(row.type || (row.daily_high != null ? `${row.daily_high} / ${row.daily_low}` : row.quality))}</td>
                          </tr>`,
                      )
                      .join('')
                  : `<tr><td colspan="5">${esc(NOAA_NO_DATA_MSG)}</td></tr>`
              }
            </tbody>
          </table>
        </div>`
      : ''
  }

  <div class="disclaimer-box">Preliminary water level data have not been subjected to the National Ocean Service's quality control or quality assurance procedures and do not meet the criteria and standards of official National Ocean Service data.</div>
  ${renderNearbyPanel(s)}
  ${renderProductsAvailableFooter(s, 'water-levels')}`;
}

/* ---------- 5. TIDE PREDICTIONS DIRECTORY (#/tide-predictions — All 3,502 Stations Nationwide!) ---------- */
async function renderTidePredictionsDirectory(query) {
  main.className = '';
  const cat = await ensureCatalog();
  const selState = (query.state || '').trim();
  const selReg = (query.region || '').trim();
  const q = (query.q || '').trim();

  let filtered = cat.tp;
  let searchOrigin = null;
  if (q || selState || selReg) {
    const sr = await callTool('stations.search', {
      catalog: 'tide_predictions',
      ...(q ? { query: q } : {}),
      ...(selState ? { state: selState } : {}),
      ...(selReg ? { region: selReg } : {}),
      limit: 4000,
    });
    filtered = sr.stations;
    searchOrigin = sr.search_origin;
  }

  const byState = new Map();
  for (const s of cat.tp) {
    const k = `${s.state}|${s.state_name || s.area || s.state}`;
    byState.set(k, (byState.get(k) || 0) + 1);
  }
  const stateEntries = [...byState.entries()]
    .map(([k, count]) => {
      const [code, nm] = k.split('|');
      return { code, name: nm, count };
    })
    .sort((a, b) => a.name.localeCompare(b.name));

  return `
  <div class="crumb-bar">
    <a href="#/">Home</a> <span>/</span> <a href="#/products">Products</a> <span>/</span> <strong>Tide Predictions</strong>
  </div>
  <div class="dir-layout u-s34">
    <aside class="dir-sidebar">
      <a class="blue-side-btn" href="#/education?page=water_level_info">User Guide</a>
      <a class="blue-side-btn" href="#/education?page=faq">FAQ</a>
      <a class="blue-side-btn" href="#/historic-tide-tables">Historic Tide Tables</a>
      <span class="side-head">STATES &amp; AREAS</span>
      <a href="#/tide-predictions"><strong>All Stations (${cat.tp.length})</strong></a>
      ${stateEntries.map((st) => `<a href="#/tide-predictions?state=${encodeURIComponent(st.code)}">${esc(st.name)} (${st.count})</a>`).join('')}
      <span class="side-head">REGIONS</span>
      <a href="#/tide-predictions?region=West+Coast">West Coast</a>
      <a href="#/tide-predictions?region=Alaska">Alaska</a>
      <a href="#/tide-predictions?region=Pacific+Islands">Hawaii &amp; Pacific Islands</a>
      <a href="#/tide-predictions?region=New+England">New England</a>
      <a href="#/tide-predictions?region=Mid-Atlantic">Mid-Atlantic</a>
      <a href="#/tide-predictions?region=Southeast">Southeast</a>
      <a href="#/tide-predictions?region=Gulf+Coast">Gulf Coast</a>
      <a href="#/tide-predictions?region=Caribbean">Caribbean &amp; Bermuda</a>
    </aside>

    <div>
      <div class="dir-header">
        <h3>NOAA Tide Predictions</h3>
        <p class="u-s35">Choose a station using our <a href="#/map?layer=tide_predictions">Tides and Currents Map</a>, click on a state or region, or search by station name, ID, ZIP code, or latitude,longitude (e.g. <code>38,-122</code>).</p>
        <form class="u-s36" id="tp-dir-search">
          ${renderMapThumbSvg()}
          <span>Or search:</span>
          <input class="u-s37" name="q" value="${esc(q)}" placeholder="Name, ID, ZIP, or lat,lon" />
          <button type="submit" class="btn-primary">Go</button>
          ${q || selState || selReg ? `<a class="btn" href="#/tide-predictions">Reset</a>` : ''}
        </form>
      </div>

      <h4 class="u-s41">${selState || selReg || q ? 'Filtered Tide Prediction Stations' : 'Nationwide Harmonic & Subordinate Tide Prediction Stations'} (${filtered.length} of ${cat.tp.length} stations)${searchOrigin ? ` · near (${searchOrigin.latitude.toFixed(2)}°, ${searchOrigin.longitude.toFixed(2)}°)` : ''}</h4>
      <div class="table-wrap u-s42">
        <table class="noaa-table">
          <thead><tr><th>Station Name</th><th>Station ID</th><th>State / Area</th><th>Type</th><th>Latitude</th><th>Longitude</th><th>Reference</th>${searchOrigin ? '<th>Dist</th>' : ''}</tr></thead>
          <tbody>
            ${
              filtered.length
                ? filtered
                    .slice(0, 600)
                    .map(
                      (s) =>
                        `<tr>
                          <td><a href="#/station/${esc(s.station_id)}/predictions">${esc(s.name)}</a></td>
                          <td><a href="#/station/${esc(s.station_id)}/predictions">${esc(s.station_id)}</a></td>
                          <td>${esc(s.area || s.state_name || s.state)}</td>
                          <td>${esc(s.prediction_type)}</td>
                          <td>${esc(s.lat_dmm)}</td>
                          <td>${esc(s.lon_dmm)}</td>
                          <td>${esc(s.ref_station_id || s.station_id)}</td>
                          ${searchOrigin ? `<td>${s.distance_km ?? '—'} km</td>` : ''}
                        </tr>`,
                    )
                    .join('')
                : `<tr><td colspan="8">${esc(NOAA_NO_DATA_MSG)}</td></tr>`
            }
          </tbody>
        </table>
      </div>
    </div>
  </div>`;
}

/* ---------- 6. STATION TIDE PREDICTIONS (#/station/:id/predictions) ---------- */
async function renderStationPredictionsPage(stationId, query) {
  main.className = '';
  const cat = await ensureCatalog();
  const [defFrom, defTo] = defaultDatePair();
  const from = query.from || defFrom;
  const to = query.to || defTo;
  const interval = query.interval || 'hilo';
  const datum = query.datum || 'MLLW';
  const units = query.units || account.units || 'standard';
  const tz = query.tz || 'LST_LDT';
  const clockFmt = query.clock || account.clock_format || '12h';
  const viewMode = query.view || 'daily';
  const threshDir = query.tdir || 'gte';
  const threshVal = query.tval !== undefined && query.tval !== '' ? Number(query.tval) : undefined;

  const [r, curveRes, stSummary] = await Promise.all([
    callTool('tide_predictions.query', {
      station_id: stationId,
      range_start: from,
      range_end: to,
      interval,
      datum,
      units,
      time_zone: tz,
      clock_format: clockFmt,
      view_mode: viewMode,
      ...(Number.isFinite(threshVal) ? { threshold_direction: threshDir, threshold_value: threshVal } : {}),
    }),
    viewMode === 'daily' && ['hilo', 'high', 'low'].includes(interval)
      ? callTool('tide_predictions.query', {
          station_id: stationId,
          range_start: from,
          range_end: to,
          interval: '30m',
          datum,
          units,
          time_zone: tz,
        })
      : Promise.resolve(null),
    callTool('station.get', { station_id: stationId, units }),
  ]);

  const s = stSummary.station;
  const uLabel = r.meta.unit_label;
  const plotSource = curveRes ? curveRes.predictions : r.predictions;
  const plotPts = plotSource.map((p) => ({
    x: p.utc_ms,
    y: p.predicted,
    label: `${p.iso_date.slice(5)} ${p.time24}`,
  }));
  const extremaMarks = r.extrema.map((e) => ({ x: e.utc_ms, y: e.predicted }));

  const selectorList = [s, ...cat.wl.filter((w) => w.station_id !== s.station_id), ...cat.tp.slice(0, 300).filter((x) => x.station_id !== s.station_id)];

  return `
  ${renderStationHeader(s, '<a href="#/tide-predictions">NOAA Tide Predictions</a>', 'predictions')}

  <div class="u-s43">
    <div>
      <a href="#/tide-predictions">Back to Station Listing</a> &nbsp;|&nbsp; <a href="#/education?page=water_level_info">User Guide</a>
      ${s.prediction_type === 'Subordinate' ? `<span class="u-s44">(Subordinate station referenced to <a href="#/station/${esc(s.ref_station_id)}/predictions">${esc(s.ref_station_id)}</a>)</span>` : ''}
    </div>
    <div class="u-s45">
      <button type="button" class="btn-primary" data-action="tp-view" data-view="daily">Printer / Daily View</button>
      <button type="button" class="btn-primary" data-action="tp-view" data-view="annual">Click Here for Annual Published Tide Tables</button>
    </div>
  </div>

  ${
    viewMode === 'calendar'
      ? `<div class="well-box">
          <div class="u-s46">
            <h3 class="u-s22">Monthly Tide Calendar — ${esc(s.station_id)} ${esc(s.name)} (${esc(from.slice(0, 7))}, ${esc(datum)}, ${uLabel})</h3>
            <button type="button" data-action="tp-view" data-view="daily">Back to Daily Plot</button>
          </div>
          <div class="calendar-grid">
            ${r.calendar_days
              .map(
                (d) =>
                  `<div class="cal-cell">
                    <strong class="day-num">${esc(d.weekday)} ${esc(d.date)}</strong>
                    ${d.turns.map((t) => `<div><b>${t.type}</b> ${esc(t.time)}: <strong>${t.predicted}</strong></div>`).join('')}
                  </div>`,
              )
              .join('')}
          </div>
        </div>`
      : viewMode === 'annual'
        ? `<div class="well-box">
            <div class="u-s47">
              <h3 class="u-s22">Annual Published Tide Table (${esc(from.slice(0, 4))}) — ${esc(s.station_id)} ${esc(s.name)} (${esc(datum)}, ${uLabel})</h3>
              <div>
                <button type="button" data-action="tp-export" data-fmt="txt" data-view="annual">⬇ Download Annual TXT</button>
                <button type="button" data-action="tp-view" data-view="daily">Back to Daily Plot</button>
              </div>
            </div>
            <p class="u-s48">Total annual High/Low turning points for ${esc(from.slice(0, 4))}: <strong>${r.predictions.length}</strong> predictions shown in Data Listing below.</p>
          </div>`
        : `<div class="plot-with-tidebox">
            ${renderLineChartSvg({
              title: `NOAA/NOS/CO-OPS Tide Predictions at ${s.station_id}, ${s.name} ${s.state || ''}`,
              subtitle: `From ${from} to ${to} (${tz}) · Interval: ${interval.toUpperCase()}`,
              yLabel: `Height in ${units === 'metric' ? 'meters' : 'feet'} (${datum})`,
              series: [{ name: 'Tide Predictions', color: '#154992', points: plotPts }],
              height: 300,
              nowMs: Date.parse(serverClock),
              thresholdVal: Number.isFinite(threshVal) ? threshVal : null,
              extremaLabels: extremaMarks,
            })}
            <section class="well-box">
              <div class="u-s49">Today's Tides: ${esc(stSummary.todays_tides.date)} (${esc(tz)})</div>
              ${renderNextTideWidget(stSummary.todays_tides, uLabel)}
              <table class="noaa-table">
                <thead><tr><th>Time</th><th>H/L</th><th>Height (${esc(datum)})</th></tr></thead>
                <tbody>
                  ${stSummary.todays_tides.turns
                    .map((t) => `<tr><td>${esc(t.time)}</td><td>${esc(t.type)}</td><td>${t.height} ${uLabel}</td></tr>`)
                    .join('')}
                </tbody>
              </table>
            </section>
          </div>`
  }

  <form id="tp-options-form" class="options-well">
    <div>
      <label class="ctl">Options for
        <select name="station_id">
          ${selectorList.map((x) => `<option value="${esc(x.station_id)}" ${x.station_id === s.station_id ? 'selected' : ''}>${esc(x.station_id)} ${esc(x.name)}${x.state ? ', ' + esc(x.state) : ''}</option>`).join('')}
        </select>
      </label>
      ${renderDateSelects('from', from, 'From:')}
      ${renderDateSelects('to', to, 'To:')}
      <div class="u-s50">Note: The maximum daily range is 31 days.</div>
    </div>
    <div>
      <label class="ctl">Units
        <select name="units">
          <option value="standard" ${units === 'standard' ? 'selected' : ''}>Feet</option>
          <option value="metric" ${units === 'metric' ? 'selected' : ''}>Meters</option>
        </select>
      </label>
      <label class="ctl">Timezone
        <select name="tz">
          <option value="LST_LDT" ${tz === 'LST_LDT' ? 'selected' : ''}>LST/LDT</option>
          <option value="LST" ${tz === 'LST' ? 'selected' : ''}>LST</option>
          <option value="GMT" ${tz === 'GMT' ? 'selected' : ''}>GMT</option>
        </select>
      </label>
      <label class="ctl">Datum
        <select name="datum">
          ${['MLLW', 'MHHW', 'MHW', 'MTL', 'MSL', 'MLW', 'STND', 'NAVD88'].map((d) => `<option value="${d}" ${d === datum ? 'selected' : ''}>${d}</option>`).join('')}
        </select>
      </label>
      <label class="ctl">12 Hour/24 Hour Clock
        <select name="clock">
          <option value="12h" ${clockFmt === '12h' ? 'selected' : ''}>12 Hour</option>
          <option value="24h" ${clockFmt === '24h' ? 'selected' : ''}>24 Hour</option>
        </select>
      </label>
      <label class="ctl">Data Interval
        <select name="interval">
          <option value="hilo" ${interval === 'hilo' ? 'selected' : ''}>High/Low</option>
          <option value="6m" ${interval === '6m' ? 'selected' : ''}>6 min</option>
          <option value="15m" ${interval === '15m' ? 'selected' : ''}>15 min</option>
          <option value="30m" ${interval === '30m' ? 'selected' : ''}>30 min</option>
          <option value="1h" ${interval === '1h' ? 'selected' : ''}>1 hour</option>
          <option value="high" ${interval === 'high' ? 'selected' : ''}>High Only</option>
          <option value="low" ${interval === 'low' ? 'selected' : ''}>Low Only</option>
        </select>
      </label>
    </div>
    <div>
      <div class="u-s51">Shift Dates</div>
      <div class="u-s52">
        <button type="button" data-action="tp-shift" data-days="-1">⏮ Back 1 Day</button>
        <button type="button" data-action="tp-shift" data-days="1">Forward 1 Day ⏭</button>
      </div>
      <label class="ctl">Threshold Direction
        <select name="tdir">
          <option value="gte" ${threshDir === 'gte' ? 'selected' : ''}>&gt;=</option>
          <option value="lte" ${threshDir === 'lte' ? 'selected' : ''}>&lt;=</option>
        </select>
      </label>
      <label class="ctl">Threshold Value
        <input type="number" step="any" name="tval" value="${Number.isFinite(threshVal) ? threshVal : ''}" placeholder="Optional (${uLabel})" />
      </label>
      <input type="hidden" name="view" value="${esc(viewMode === 'annual' ? 'daily' : viewMode)}" />
      <div class="u-s29">Update</div>
      <div class="u-s53">
        <button type="submit" class="btn-primary">↻ Plot Daily</button>
        <button type="button" class="btn-primary" data-action="tp-view" data-view="calendar">↻ Plot Calendar</button>
        <button type="button" class="btn-primary" data-action="tp-data-only">↻ Data Only</button>
      </div>
    </div>
  </form>

  <div id="tp-data-listing-wrap">
    <div class="u-s54">
      <strong>Data Listing (${r.predictions.length} rows · Interval: ${esc(interval)})</strong>
      <div>
        <button type="button" data-action="tp-export" data-fmt="txt">▤ Download TXT</button>
        <button type="button" data-action="tp-export" data-fmt="xml">▤ Download XML</button>
      </div>
    </div>
    <div class="table-wrap u-s55">
      <table class="noaa-table">
        <thead>
          <tr>
            <th>Date</th>
            <th>Day of the Week</th>
            <th>Time (${esc(tz)})</th>
            <th>Predicted (${esc(datum)}, ${uLabel})</th>
            <th>High/Low</th>
          </tr>
        </thead>
        <tbody>
          ${
            r.predictions.length
              ? r.predictions
                  .slice(0, 1500)
                  .map(
                    (p) =>
                      `<tr><td>${esc(p.date)}</td><td>${esc(p.day)}</td><td>${esc(p.time)}</td><td>${p.predicted}</td><td>${esc(p.type)}</td></tr>`,
                  )
                  .join('')
              : `<tr><td colspan="5">${esc(NOAA_NO_DATA_MSG)}</td></tr>`
          }
        </tbody>
      </table>
    </div>
  </div>

  <div class="disclaimer-box">Disclaimer: The predictions from NOAA Tide Predictions are based upon the latest harmonic constants and subordinate offsets available.</div>
  ${s.station_kind === 'water_level' ? renderNearbyPanel(s) : ''}
  ${renderProductsAvailableFooter(s, 'predictions')}`;
}

/* ---------- 7. CURRENTS DIRECTORY (#/currents & #/currents/active-historic — All 5,860 Bins incl. 334 CA!) ---------- */
async function renderCurrentsDirectory(query, includeHistoric = false) {
  main.className = '';
  const q = (query.q || '').trim();
  const state = (query.state || query.g || '').trim();
  const region = (query.region || '').trim();

  const res = await callTool('currents.search', {
    ...(q ? { query: q } : {}),
    ...(state ? { state } : {}),
    ...(region ? { region } : {}),
    ...(includeHistoric ? { include_historic: true } : {}),
    limit: 1200,
  });

  const hasSearch = Boolean(q || state || region);
  const shownBins = hasSearch ? res.bins : res.bins.filter((b) => b.station_id === 'SFB1203' || b.state === 'CA').slice(0, 35);
  const totalEntries = res.states.reduce((a, x) => a + x.count, 0);

  return `
  <div class="crumb-bar">
    <a href="#/products">Back</a> <span>/</span>
    <a href="#/">Home</a> <span>/</span>
    <a href="#/products">Products</a> <span>/</span>
    <strong>${includeHistoric ? 'Active & Historic Current Stations' : 'Current Predictions'}</strong>
  </div>
  <div class="dir-header">
    <h3>${includeHistoric ? 'Active and Historic Current Stations' : 'NOAA Current Predictions'}</h3>
  </div>

  <div class="currents-layout">
    <aside class="dir-sidebar">
      <a class="blue-side-btn" href="#/education?page=currents_info">User Guide</a>
      <a class="blue-side-btn" href="#/education?page=faq">FAQ</a>
      <span class="side-head">NAVIGATION</span>
      <a href="#/currents">Current Prediction Stations (${totalEntries})</a>
      <a href="#/currents/active-historic">Active &amp; Historic Survey Stations</a>
      <a href="#/education?page=currents_info">Prediction Uncertainty</a>
      <span class="side-head">STATES (${res.states.length})</span>
      ${res.states
        .map((st) => `<a href="#/currents?state=${encodeURIComponent(st.state)}">${esc(st.state_name)} (${st.count})</a>`)
        .join('')}
      <span class="side-head">REGIONS</span>
      ${res.regions.map((rg) => `<a href="#/currents?region=${encodeURIComponent(rg.region)}">${esc(rg.region)} (${rg.count})</a>`).join('')}
    </aside>

    <div>
      <p class="u-s56">Choose a station using our <a href="#/map?layer=currents">Tides and Currents Map</a>, click on a state on the left, or search by station name, ID, ZIP, or coordinates.</p>
      <form class="u-s57" id="currents-search-form">
        ${renderMapThumbSvg()}
        <input class="u-s58" id="currents-q-input" name="q" value="${esc(q)}" placeholder="Search by Name, ID, ZIP, or lat,lon" />
        <button type="submit" class="btn-primary">Search Stations</button>
        ${hasSearch ? `<a class="btn" href="#/currents">Reset</a>` : ''}
      </form>

      ${
        includeHistoric && res.historic_stations?.length
          ? `<div class="well-box u-s75"><strong>Active &amp; Historic Current Meter Survey Sites (${res.historic_stations.length} shown):</strong> Short-term and real-time ADCP deployment sites surveyed by CO-OPS alongside the ${totalEntries} Current Prediction station-bins below.</div>`
          : ''
      }

      <p class="u-s59">Showing <strong>${hasSearch ? res.total : shownBins.length}</strong> ${hasSearch ? 'matching station depth-bins' : `featured depth-bins (select a state on the left to browse all ${totalEntries} nationwide station-bins)`}.</p>

      <div class="table-wrap u-s42">
        <table class="noaa-table">
          <thead>
            <tr><th>NAME</th><th>ID</th><th>BIN#</th><th>LAT</th><th>LON</th><th>PREDICTIONS</th></tr>
          </thead>
          <tbody>
            ${shownBins
              .map(
                (b) =>
                  `<tr>
                    <td><a href="#/currents/predictions?id=${encodeURIComponent(b.bin_id)}">${esc(b.name)}${b.depth_ft != null ? ` (Depth ${b.depth_ft}ft)` : ''}</a></td>
                    <td><a href="#/currents/predictions?id=${encodeURIComponent(b.bin_id)}">${esc(b.station_id)}</a></td>
                    <td>${esc(b.bin)}</td>
                    <td>${esc(b.lat_dmm)}</td>
                    <td>${esc(b.lon_dmm)}</td>
                    <td><strong>${esc(b.prediction_type)}</strong></td>
                  </tr>`,
              )
              .join('')}
          </tbody>
        </table>
      </div>
    </div>
  </div>`;
}

/* ---------- 8. DEDICATED CURRENT PREDICTIONS PAGE (#/currents/predictions?id=SFB1203_18) ---------- */
async function renderCurrentPredictionsPage(query) {
  main.className = '';
  const id = query.id || 'SFB1203_18';
  const beginDate = query.from || defaultDatePair()[0];
  const rangeHours = Number(query.range || 48);
  const interval = query.interval || 'max_slack';
  const units = query.units || 'knots';
  const tz = query.tz || 'LST_LDT';
  const clockFmt = query.clock || '12h';
  const threshDir = query.tdir || 'lte';
  const threshVal = query.tval !== undefined && query.tval !== '' ? Number(query.tval) : undefined;
  const annualYear = uiState.cpAnnualTab ? Number(beginDate.slice(0, 4)) : undefined;

  const r = await callTool('currents.query', {
    id,
    begin_date: beginDate,
    range_hours: rangeHours === 168 ? 168 : 48,
    interval,
    units,
    time_zone: tz,
    clock_format: clockFmt,
    ...(annualYear ? { annual_year: annualYear } : {}),
    ...(Number.isFinite(threshVal) ? { threshold_direction: threshDir, threshold_value: threshVal } : {}),
  });
  const b = r.bin;
  const uLabel = r.meta.unit_label;

  const curvePts = r.curve;
  let speedSvg = '';
  if (!curvePts.length) {
    speedSvg = `<div class="well-box u-s60">${esc(r.meta.no_data_message || NOAA_NO_DATA_MSG)}</div>`;
  } else {
    const xs = curvePts.map((p) => p.utc_ms);
    const ys = curvePts.map((p) => p.speed);
    const minX = Math.min(...xs),
      maxX = Math.max(...xs);
    const scale = computeNiceScale(Math.min(-1.5, ...ys), Math.max(1.5, ...ys));
    const maxAbs = Math.max(Math.abs(scale.min), Math.abs(scale.max));
    const symScale = computeNiceScale(-maxAbs, maxAbs);
    const minY = symScale.min,
      maxY = symScale.max;

    const W = 740,
      H = 340,
      L = 56,
      R = 715,
      T = 56,
      B = 296;
    const mapX = (x) => L + ((x - minX) / Math.max(1, maxX - minX)) * (R - L);
    const mapY = (y) => B - ((y - minY) / Math.max(1e-6, maxY - minY)) * (B - T);
    const zeroY = mapY(0).toFixed(1);

    let grid = '';
    for (const val of symScale.ticks) {
      const py = mapY(val).toFixed(1);
      grid += `<line x1="${L}" y1="${py}" x2="${R}" y2="${py}" stroke="${val === 0 ? '#154992' : '#e5e5e5'}" stroke-width="${val === 0 ? 1.6 : 1}"/>`;
      grid += `<text x="${L - 7}" y="${+py + 4}" text-anchor="end" font-size="10.5" fill="#444">${val.toFixed(symScale.decimals)}</text>`;
    }
    for (let i = 0; i < 6; i++) {
      const idx = Math.floor((i * (curvePts.length - 1)) / 5);
      const pt = curvePts[idx];
      if (pt) {
        grid += `<text x="${mapX(pt.utc_ms).toFixed(1)}" y="${B + 18}" text-anchor="middle" font-size="10" fill="#444">${esc(pt.timestamp.slice(5))}</text>`;
      }
    }
    const dPath = curvePts.map((p, idx) => `${idx ? 'L' : 'M'}${mapX(p.utc_ms).toFixed(1)},${mapY(p.speed).toFixed(1)}`).join(' ');
    const nowMs = Date.parse(serverClock);
    const nowMark =
      nowMs >= minX && nowMs <= maxX
        ? `<line x1="${mapX(nowMs).toFixed(1)}" y1="${T}" x2="${mapX(nowMs).toFixed(1)}" y2="${B}" stroke="#2ca02c" stroke-width="1.6"/>`
        : '';

    const cid = `chart-${++chartSeq}`;
    speedSvg = `
    <div class="chart-box">
      <div class="chart-menu-wrap">
        <button type="button" class="chart-menu-btn" data-action="toggle-chart-menu" data-chart-id="${cid}" aria-label="Chart export menu">☰</button>
        <div class="chart-menu-pop" ${openChartMenuId === cid ? '' : 'hidden'}>
          <button type="button" data-action="download-chart-svg" data-chart-id="${cid}">Download SVG Image</button>
          <button type="button" data-action="print-chart">Print Chart</button>
        </div>
      </div>
      <svg id="svg-${cid}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Tidal Current Predictions Speed Curve">
        <rect width="${W}" height="${H}" fill="#fff" stroke="#ddd"/>
        <text x="${W / 2}" y="17" text-anchor="middle" font-size="11" font-weight="700">NOAA / NOS / CO-OPS</text>
        <text x="${W / 2}" y="30" text-anchor="middle" font-size="11" font-weight="700">Tidal Current Predictions at ${esc(b.station_id)}, ${esc(b.name)}${b.depth_ft != null ? '; Depth: ' + b.depth_ft + ' feet' : ''}</text>
        <text x="${W / 2}" y="43" text-anchor="middle" font-size="10.5">From ${esc(beginDate)} (${esc(tz)}) · Mean Flood Dir: ${b.flood_bearing ?? '—'}° (T); Mean Ebb Dir: ${b.ebb_bearing ?? '—'}° (T)</text>
        <rect x="${L}" y="${T}" width="${R - L}" height="${Math.max(0, +zeroY - T)}" fill="#eef7ff" opacity="0.45"/>
        <rect x="${L}" y="${zeroY}" width="${R - L}" height="${Math.max(0, B - +zeroY)}" fill="#fff5f0" opacity="0.45"/>
        ${grid}
        <text x="${(L + R) / 2}" y="${T + 18}" text-anchor="middle" font-size="14" font-weight="700" fill="#6c7a89">Flood</text>
        <text x="${(L + R) / 2}" y="${B - 10}" text-anchor="middle" font-size="14" font-weight="700" fill="#6c7a89">Ebb</text>
        ${nowMark}
        <path d="${dPath}" fill="none" stroke="#d9534f" stroke-width="1.6"/>
        <text x="15" y="${(T + B) / 2}" text-anchor="middle" font-size="11" font-weight="700" transform="rotate(-90 15 ${(T + B) / 2})">Speed (${esc(uLabel)})</text>
        <text x="${(L + R) / 2}" y="${H - 8}" text-anchor="middle" font-size="11" font-weight="700">Date/Time (${esc(tz)})</text>
      </svg>
    </div>`;
  }

  return `
  <div class="crumb-bar">
    <a href="#/currents">Back</a> <span>/</span>
    <a href="#/">Home</a> <span>/</span>
    <a href="#/products">Products</a> <span>/</span>
    <a href="#/currents">Current Predictions</a> <span>/</span>
    <span>${esc(b.name)} (${esc(b.station_id)})${b.depth_ft != null ? ` Depth: ${b.depth_ft} feet` : ''}</span>
  </div>

  <div class="station-subnav">
    <a class="station-tab" href="#/currents">Stations</a>
    <a class="station-tab" href="#/education?page=currents_info">User Guide</a>
    <a class="station-tab" href="#/education?page=faq">FAQ</a>
    <a href="#/currents/predictions?id=${encodeURIComponent(b.bin_id)}" class="station-tab ${!uiState.cpAnnualTab ? 'active' : ''}" data-action="cp-tab" data-tab="plots">Prediction Plots</a>
    <a href="#/currents/predictions?id=${encodeURIComponent(b.bin_id)}" class="station-tab ${uiState.cpAnnualTab ? 'active' : ''}" data-action="cp-tab" data-tab="annual">Annual Prediction Tables</a>
  </div>

  <div class="current-pred-top">
    <div>
      <h1 class="u-s61">${esc(b.name)} (${esc(b.station_id)})${b.depth_ft != null ? ` Depth: ${b.depth_ft} feet` : ` Bin ${b.bin}`}</h1>
      <div class="u-s62">LAT/LON: ${esc(b.lat_dmm)}, ${esc(b.lon_dmm)}</div>
      ${
        r.sibling_bins.length > 1
          ? `<div class="u-s63">
              <strong>Available Depth Bins at ${esc(b.station_id)}:</strong>
              ${r.sibling_bins
                .map(
                  (sb) =>
                    `<a href="#/currents/predictions?id=${encodeURIComponent(sb.bin_id)}" class="btn ${sb.bin_id === b.bin_id ? 'btn-primary' : ''} u-s64">Bin ${esc(sb.bin)}${sb.depth_ft != null ? ` (${sb.depth_ft} ft)` : ''}</a>`,
                )
                .join('')}
            </div>`
          : ''
      }
      <p class="u-s65"><span class="u-s66">Note:</span> Depth source is measured ${esc(b.depth_type || 'below chart datum')}.</p>
      ${speedSvg}
      <p class="u-s67"><strong>Disclaimer:</strong> The predictions from NOAA Current Predictions are based upon the latest harmonic constants and subordinate offsets available as of the date of your request.</p>
    </div>

    <div>
      <h3 class="u-s68"><a href="#/education?page=currents_info">Prediction Uncertainty</a></h3>
      <div class="u-s69">
        DOWNLOAD:
        <a href="#/currents/predictions?id=${encodeURIComponent(b.bin_id)}" data-action="cp-export" data-fmt="txt"><strong>TEXT</strong></a> |
        <a href="#/currents/predictions?id=${encodeURIComponent(b.bin_id)}" data-action="cp-export" data-fmt="csv"><strong>CSV</strong></a> |
        <a href="#/currents/predictions?id=${encodeURIComponent(b.bin_id)}" data-action="cp-export" data-fmt="xml"><strong>XML</strong></a>
      </div>
      <div class="table-wrap u-s70">
        <table class="noaa-table">
          <thead><tr><th>Time (${esc(tz)})</th><th>Event</th><th>Speed (${esc(uLabel)})</th></tr></thead>
          <tbody>
            ${r.rows
              .slice(0, 800)
              .map(
                (row) =>
                  `<tr>
                    <td>${esc(row.timestamp)}</td>
                    <td>${esc(row.event)}</td>
                    <td>${row.event === 'slack' && interval === 'max_slack' ? '-' : row.speed}</td>
                  </tr>`,
              )
              .join('')}
          </tbody>
        </table>
      </div>
    </div>
  </div>

  <form id="cp-options-form" class="options-well">
    <div>
      <input type="hidden" name="id" value="${esc(b.bin_id)}" />
      ${renderDateSelects('from', beginDate, 'Plot From:')}
      <div class="u-s71">
        <label class="ctl">Range:
          <select name="range">
            <option value="48" ${rangeHours !== 168 ? 'selected' : ''}>48 Hours</option>
            <option value="168" ${rangeHours === 168 ? 'selected' : ''}>Weekly</option>
          </select>
        </label>
        <label class="ctl">Time Units:
          <select name="clock">
            <option value="12h" ${clockFmt === '12h' ? 'selected' : ''}>AM/PM</option>
            <option value="24h" ${clockFmt === '24h' ? 'selected' : ''}>24 Hour</option>
          </select>
        </label>
      </div>
      <label class="ctl">Data Interval (Optional):
        <select name="interval">
          <option value="max_slack" ${interval === 'max_slack' ? 'selected' : ''}>Max/Slack</option>
          <option value="6m" ${interval === '6m' ? 'selected' : ''}>6 min</option>
          <option value="30m" ${interval === '30m' ? 'selected' : ''}>30 min</option>
          <option value="60m" ${interval === '60m' ? 'selected' : ''}>60 min</option>
        </select>
      </label>
    </div>
    <div>
      <label class="ctl">Units:
        <select name="units">
          <option value="knots" ${units === 'knots' ? 'selected' : ''}>knots</option>
          <option value="cm_sec" ${units === 'cm_sec' ? 'selected' : ''}>cm/sec</option>
        </select>
      </label>
      <label class="ctl">Time Zone:
        <select name="tz">
          <option value="LST_LDT" ${tz === 'LST_LDT' ? 'selected' : ''}>LST/LDT</option>
          <option value="LST" ${tz === 'LST' ? 'selected' : ''}>LST</option>
          <option value="GMT" ${tz === 'GMT' ? 'selected' : ''}>GMT</option>
        </select>
      </label>
      <div class="ctl">
        <span class="u-s72">Threshold Type and Value (Optional):</span>
        <div class="u-s73">
          <select class="u-s74" name="tdir">
            <option value="lte" ${threshDir === 'lte' ? 'selected' : ''}>&lt;=</option>
            <option value="gte" ${threshDir === 'gte' ? 'selected' : ''}>&gt;=</option>
          </select>
          <input type="number" step="any" name="tval" value="${Number.isFinite(threshVal) ? threshVal : ''}" placeholder="Speed" />
        </div>
      </div>
    </div>
    <div>
      <div class="u-s29">Shift Plot:</div>
      <div class="u-s75">
        <button class="u-s76" type="button" data-action="cp-shift" data-days="-1">Back 1 Day</button>
        <button class="u-s76" type="button" data-action="cp-shift" data-days="1">Forward 1 Day</button>
      </div>
      <div class="u-s29">Create Predictions:</div>
      <button type="submit" class="btn-primary">Submit</button>
    </div>
  </form>`;
}

/* ---------- 9. FAVORITE STATIONS (#/favorites) ---------- */
async function renderFavoritesPage() {
  main.className = '';
  const [cat, favRes] = await Promise.all([ensureCatalog(), callTool('favorites.list', { units: account.units })]);
  const units = account.units;
  const uLen = units === 'metric' ? 'm' : 'ft.';
  const uWind = units === 'metric' ? 'm/s' : 'kn.';
  const uTemp = units === 'metric' ? '°C' : '°F';

  return `
  <div class="crumb-bar">
    <a href="#/">Home</a> <span>/</span> <strong>Favorite Stations</strong>
  </div>

  <div class="u-s77">
    <div class="seg-group">
      <button type="button" class="${uiState.favTab === 'conditions' ? 'active' : ''}" data-action="fav-tab" data-tab="conditions">Conditions</button>
      <button type="button" class="${uiState.favTab === 'manage' ? 'active' : ''}" data-action="fav-tab" data-tab="manage">Manage (${favRes.favorites.length})</button>
    </div>
    <form class="u-s78" id="fav-add-form">
      <select class="u-s79" name="station_id">
        ${cat.wl.map((s) => `<option value="${esc(s.station_id)}">${esc(s.station_id)} ${esc(s.name)} ${esc(s.state)}</option>`).join('')}
      </select>
      <button type="submit" class="btn-primary">Add</button>
      <div class="seg-group u-s80">
        <button type="button" class="${units === 'standard' ? 'active' : ''}" data-action="set-units" data-units="standard">Standard</button>
        <button type="button" class="${units === 'metric' ? 'active' : ''}" data-action="set-units" data-units="metric">Metric</button>
      </div>
    </form>
  </div>

  ${
    !favRes.favorites.length
      ? `<div class="disclaimer-box u-s81">
          <h3 class="u-s56">Favorite Stations</h3>
          <p class="u-s82">No favorite stations are currently configured. Select a station from the list above and click Add, or click the ☆ star icon on any Station Home page.</p>
        </div>`
      : uiState.favTab === 'manage'
        ? `<div class="table-wrap">
            <table class="noaa-table">
              <thead><tr><th>Station ID</th><th>Station Name</th><th>Coordinates</th><th>Added</th><th>Actions</th></tr></thead>
              <tbody>
                ${favRes.favorites
                  .map(
                    (f) =>
                      `<tr>
                        <td><a href="#/station/${esc(f.station_id)}">${esc(f.station_id)}</a></td>
                        <td><a href="#/station/${esc(f.station_id)}">${esc(f.name)}, ${esc(f.state || '')}</a></td>
                        <td>${esc(f.lat_dmm || '')}, ${esc(f.lon_dmm || '')}</td>
                        <td>${esc(f.added_at.slice(0, 16).replace('T', ' '))}</td>
                        <td><button type="button" data-action="remove-fav" data-station="${esc(f.station_id)}">Remove</button></td>
                      </tr>`,
                  )
                  .join('')}
              </tbody>
            </table>
          </div>`
        : `<div class="table-wrap">
            <table class="noaa-table">
              <thead><tr><th>Station</th><th>Latest Water Level (MLLW)</th><th>Next Tide</th><th>Wind</th><th>Air Temp</th><th>Water Temp</th><th>Pressure</th><th>Remove</th></tr></thead>
              <tbody>
                ${favRes.favorites
                  .map(
                    (f) =>
                      `<tr>
                        <td><a href="#/station/${esc(f.station_id)}"><strong>${esc(f.station_id)} ${esc(f.name)}, ${esc(f.state || '')}</strong></a></td>
                        <td>${f.water_level ? `<strong>${f.water_level.observed} ${uLen}</strong> <small>(${esc(f.water_level.label)})</small>` : '—'}</td>
                        <td>${f.next_tide ? `${esc(f.next_tide.type)} ${f.next_tide.height} ${uLen} at ${esc(f.next_tide.time)}` : '—'}</td>
                        <td>${f.wind ? `${f.wind.wind_speed} ${uWind} ${esc(f.wind.wind_dir || '')}` : '—'}</td>
                        <td>${f.air_temp ? `${f.air_temp.air_temp}${uTemp}` : '—'}</td>
                        <td>${f.water_temp ? `${f.water_temp.water_temp}${uTemp}` : '—'}</td>
                        <td>${f.air_pressure ? `${f.air_pressure.air_pressure} mb` : '—'}</td>
                        <td><button type="button" data-action="remove-fav" data-station="${esc(f.station_id)}">✕</button></td>
                      </tr>`,
                  )
                  .join('')}
              </tbody>
            </table>
          </div>`
  }`;
}

/* ---------- 10. REAL PORTS® NATIONAL DIRECTORY & HARBOR DASHBOARD (#/ports, #/ports/:code, #/station/:id/ports) ---------- */
async function renderPortsPage({ code = '', stationId = '', query = {} } = {}) {
  main.className = '';
  const pFilter = query.filter || uiState.portsFilter || 'all';
  uiState.portsFilter = pFilter;
  const [res, stRes] = await Promise.all([
    callTool('products.get', {
      section: 'ports',
      ...(code ? { code } : {}),
      ...(stationId ? { station_id: stationId } : {}),
      product_filter: pFilter,
      units: account.units,
    }),
    stationId ? callTool('station.get', { station_id: stationId, units: account.units }) : Promise.resolve(null),
  ]);

  const sys = res.data.selected;
  const systems = res.data.systems || [];

  if (!sys) {
    return `
    <div class="crumb-bar"><a href="#/">Home</a> <span>/</span> <a href="#/products">Products</a> <span>/</span> <strong>PORTS®</strong></div>
    <h1>Physical Oceanographic Real-Time System (PORTS®) — ${systems.length} Active Programs</h1>
    <p>NOAA PORTS® is a decision-support program that integrates real-time water levels, currents, bridge air gap, visibility, winds, and meteorological measurements across major U.S. seaports.</p>
    <div class="table-wrap">
      <table class="noaa-table">
        <thead><tr><th>PORTS® Program</th><th>Code</th><th>State / Region</th><th>Harbor Stations</th><th>Open Dashboard</th></tr></thead>
        <tbody>
          ${systems
            .map(
              (p) =>
                `<tr>
                  <td><a href="#/ports/${esc(p.code)}"><strong>${esc(p.name)}</strong></a></td>
                  <td><code>${esc(p.code.toUpperCase())}</code></td>
                  <td>${esc(p.state ? `${p.state} · ${p.region}` : p.region)}</td>
                  <td>${p.station_count} stations</td>
                  <td><a class="btn btn-primary" href="#/ports/${esc(p.code)}">Open ${esc(p.code.toUpperCase())} PORTS®</a></td>
                </tr>`,
            )
            .join('')}
        </tbody>
      </table>
    </div>`;
  }

  const uLen = account.units === 'metric' ? 'm' : 'ft';
  const uWind = account.units === 'metric' ? 'm/s' : 'kn';
  const uTemp = account.units === 'metric' ? '°C' : '°F';

  return `
  ${stRes ? renderStationHeader(stRes.station, '<a href="#/ports">PORTS®</a>', 'ports') : `<div class="crumb-bar"><a href="#/">Home</a> <span>/</span> <a href="#/ports">PORTS®</a> <span>/</span> <strong>${esc(sys.name)}</strong></div>`}
  <div class="u-s47">
    <div>
      <h1 class="u-s22">${esc(sys.name)}</h1>
      <span class="muted">${sys.stations.length} active sensors shown · <a href="#/ports">Browse all ${systems.length} NOAA PORTS® programs →</a></span>
    </div>
    <div class="u-s78">
      <label class="u-s17">Filter Products:
        <select id="ports-filter-select" class="u-s18" data-ports-code="${esc(sys.code)}" data-station-id="${esc(stationId)}">
          ${[
            ['all', 'All Products'],
            ['waterlevel', 'Water Levels'],
            ['wind', 'Winds'],
            ['currents', 'Currents'],
            ['air_temp', 'Air Temperature'],
            ['water_temp', 'Water Temperature'],
            ['pressure', 'Barometric Pressure'],
            ['air_gap', 'Bridge Air Gap'],
          ]
            .map(([k, lbl]) => `<option value="${k}" ${pFilter === k ? 'selected' : ''}>${esc(lbl)}</option>`)
            .join('')}
        </select>
      </label>
      <label class="u-s17">Show Data:
        <select id="ports-show-select" class="u-s18">
          <option value="table" ${uiState.portsShowMode === 'table' ? 'selected' : ''}>Harbor Map &amp; Summary Table</option>
          <option value="cards" ${uiState.portsShowMode === 'cards' ? 'selected' : ''}>Real-Time Sensor Cards</option>
        </select>
      </label>
    </div>
  </div>

  <div class="current-pred-top u-s99 u-s24">
    <div>
      <div class="static-map-box">
        <img src="/assets/maps/${esc(sys.map_image)}" alt="Harbor map for ${esc(sys.name)}" />
        <div class="map-coord-caption">
          <strong>Legend:</strong>
          <span class="u-s16">🔵 Water Level / Met</span>
          <span class="u-s16">🔴 Currents</span>
          <span class="u-s16">🔷 Air Gap / Aux</span>
        </div>
      </div>
    </div>
    <div>
      ${
        uiState.portsShowMode === 'cards'
          ? `<div class="three-panels">
              ${sys.stations
                .map(
                  (ps) => `
                  <div class="well-box">
                    <strong><a href="#/station/${esc(ps.station_id)}">${esc(ps.name)} (${esc(ps.station_id)})</a></strong>
                    <div class="muted">${esc(ps.lat_dmm)}, ${esc(ps.lon_dmm)}</div>
                    <div class="u-s7">
                      ${ps.live?.water_level ? `<div>WL: <strong>${ps.live.water_level.observed} ${uLen}</strong></div>` : ''}
                      ${ps.live?.wind ? `<div>Wind: <strong>${ps.live.wind.wind_speed} ${uWind} ${esc(ps.live.wind.wind_dir || '')}</strong></div>` : ''}
                      ${ps.live?.air_temp ? `<div>Air: ${ps.live.air_temp.air_temp}${uTemp}</div>` : ''}
                      ${ps.live?.next_current ? `<div>Current: ${esc(ps.live.next_current.event)} ${ps.live.next_current.speed} kn</div>` : ''}
                    </div>
                  </div>`,
                )
                .join('')}
            </div>`
          : `<div class="table-wrap u-s42">
              <table class="noaa-table">
                <thead><tr><th>Station ID</th><th>Harbor Location</th><th>Sensors</th><th>Latest Conditions</th></tr></thead>
                <tbody>
                  ${sys.stations
                    .map((ps) => {
                      const tags = Object.entries(ps.products || {})
                        .filter(([, on]) => on)
                        .map(([k]) => k.replace('_', ' '))
                        .join(', ');
                      const cond = [
                        ps.live?.water_level ? `WL ${ps.live.water_level.observed} ${uLen}` : '',
                        ps.live?.wind ? `Wind ${ps.live.wind.wind_speed} ${uWind} ${ps.live.wind.wind_dir || ''}` : '',
                        ps.live?.air_temp ? `Air ${ps.live.air_temp.air_temp}${uTemp}` : '',
                        ps.live?.next_current ? `${ps.live.next_current.event} ${ps.live.next_current.speed} kn` : '',
                      ]
                        .filter(Boolean)
                        .join(' · ');
                      return `<tr>
                        <td><a href="#/station/${esc(ps.station_id)}"><strong>${esc(ps.station_id)}</strong></a></td>
                        <td><a href="#/station/${esc(ps.station_id)}">${esc(ps.name)}</a><br/><small class="muted">${esc(ps.lat_dmm)}, ${esc(ps.lon_dmm)}</small></td>
                        <td>${esc(tags || 'PORTS sensor')}</td>
                        <td>${esc(cond || 'Active telemetry')}</td>
                      </tr>`;
                    })
                    .join('')}
                </tbody>
              </table>
            </div>`
      }
    </div>
  </div>
  ${stRes ? renderProductsAvailableFooter(stRes.station, 'ports') : ''}`;
}

/* ---------- 11. REAL OFS NATIONAL DIRECTORY & SAVED FORECAST PLOTS (#/models, #/ofs/:code, #/station/:id/ofs) ---------- */
async function renderOfsPage({ code = '', stationId = '' } = {}) {
  main.className = '';
  const [res, stRes] = await Promise.all([
    callTool('products.get', {
      section: 'ofs',
      ...(code ? { code } : {}),
      ...(stationId ? { station_id: stationId } : {}),
    }),
    stationId ? callTool('station.get', { station_id: stationId, units: account.units }) : Promise.resolve(null),
  ]);

  const models = res.data.models || [];
  const model = res.data.selected;

  if (!model) {
    if (stRes) {
      return `
      ${renderStationHeader(stRes.station, '<a href="#/models">Operational Forecast Systems</a>', 'ofs')}
      <div class="well-box u-s24">
        <strong>${esc(res.data.message || NOAA_NO_DATA_MSG)}</strong>
        <p class="u-s7"><a href="#/models">Browse all ${models.length} active NOAA Operational Forecast Systems →</a></p>
      </div>
      ${renderProductsAvailableFooter(stRes.station, 'ofs')}`;
    }
    return `
    <div class="crumb-bar"><a href="#/">Home</a> <span>/</span> <a href="#/products">Products</a> <span>/</span> <strong>Operational Forecast Systems (OFS)</strong></div>
    <h1>NOAA Operational Forecast Systems (${models.length} Models)</h1>
    <p>CO-OPS operates three-dimensional hydrodynamic nowcast and forecast models across U.S. estuaries, coastal shelves, and the Great Lakes.</p>
    <div class="three-panels">
      ${models
        .map(
          (m) => `
          <div class="well-box">
            ${m.domain_map ? `<a href="#/ofs/${esc(m.code)}"><img src="/assets/ofs/${esc(m.domain_map)}" alt="${esc(m.full_name)} domain" class="u-s88" /></a>` : ''}
            <h3 class="u-s7"><a href="#/ofs/${esc(m.code)}">${esc(m.upper)} — ${esc(m.name)}</a></h3>
            <p class="muted">${esc(m.full_name)} (${esc(m.region)}) · ${m.station_count} forecast locations</p>
            <div class="muted"><strong>Guidance:</strong> ${esc((m.parameters || []).join(', '))}</div>
          </div>`,
        )
        .join('')}
    </div>`;
  }

  const featuredPlots = [];
  if (res.data.station_forecast?.plots?.length) {
    for (const fn of res.data.station_forecast.plots) {
      featuredPlots.push({ station: res.data.station_forecast.name, station_id: res.data.station_forecast.station_id, file: fn });
    }
  }
  if (!featuredPlots.length) {
    for (const st of model.stations || []) {
      for (const fn of st.plots || []) {
        featuredPlots.push({ station: st.name, station_id: st.station_id, file: fn });
        if (featuredPlots.length >= 6) break;
      }
      if (featuredPlots.length >= 6) break;
    }
  }

  return `
  ${stRes ? renderStationHeader(stRes.station, `<a href="#/models">OFS</a> <span>/</span> <a href="#/ofs/${esc(model.code)}">${esc(model.upper)}</a>`, 'ofs') : `<div class="crumb-bar"><a href="#/">Home</a> <span>/</span> <a href="#/models">Operational Forecast Systems</a> <span>/</span> <strong>${esc(model.upper)}</strong></div>`}
  <div class="u-s47">
    <div>
      <h1 class="u-s22">${esc(model.full_name)} (${esc(model.upper)})</h1>
      <span class="muted">Region: ${esc(model.region)} · Disseminated Parameters: ${esc((model.parameters || []).join(', '))} · <a href="#/models">All ${models.length} NOAA OFS Models</a></span>
    </div>
  </div>

  <div class="current-pred-top u-s99 u-s24">
    <div class="well-box">
      <strong>${esc(model.upper)} Model Domain</strong>
      ${model.domain_map ? `<img src="/assets/ofs/${esc(model.domain_map)}" alt="${esc(model.full_name)} domain map" class="u-s88" />` : ''}
      <p class="muted u-s7">${model.station_count} NOAA CO-OPS station time-series forecast points within ${esc(model.upper)}.</p>
    </div>
    <div>
      <h3 class="u-s56">NOAA ${esc(model.upper)} Nowcast / Forecast Time-Series Guidance</h3>
      ${
        featuredPlots.length
          ? `<div class="ofs-plots-grid">
              ${featuredPlots
                .map(
                  (pl) => `
                  <div class="ofs-plot-card">
                    <strong>${esc(pl.station)} (${esc(pl.station_id)})</strong>
                    <img src="/assets/ofs/${esc(pl.file)}" alt="${esc(model.upper)} forecast plot for ${esc(pl.station)}" />
                  </div>`,
                )
                .join('')}
            </div>`
          : `<div class="well-box">${esc(NOAA_NO_DATA_MSG)}</div>`
      }
    </div>
  </div>

  <h3 class="section-heading">Stations in ${esc(model.upper)} Domain (${(model.stations || []).length} listed)</h3>
  <div class="table-wrap u-s93">
    <table class="noaa-table">
      <thead><tr><th>Station ID</th><th>Location Name</th><th>Water Level</th><th>Currents</th><th>Winds</th><th>Water Temp</th><th>Salinity</th></tr></thead>
      <tbody>
        ${(model.stations || [])
          .map(
            (st) =>
              `<tr>
                <td>${/^\d{7}$/.test(st.station_id) ? `<a href="#/station/${esc(st.station_id)}/ofs">${esc(st.station_id)}</a>` : esc(st.station_id)}</td>
                <td>${esc(st.name)}</td>
                <td>${st.waterlevel ? '✔' : '—'}</td>
                <td>${st.currents ? '✔' : '—'}</td>
                <td>${st.wind ? '✔' : '—'}</td>
                <td>${st.water_temp ? '✔' : '—'}</td>
                <td>${st.salinity ? '✔' : '—'}</td>
              </tr>`,
          )
          .join('')}
      </tbody>
    </table>
  </div>
  ${stRes ? renderProductsAvailableFooter(stRes.station, 'ofs') : ''}`;
}

/* ---------- 12. FOUR DISTINCT FLOODING PRODUCTS ---------- */
async function renderCoastalInundationDashboard(stationId, query) {
  main.className = '';
  const sid = stationId || query.station || '9414290';
  const units = query.units || account.units || 'standard';
  const uLen = units === 'metric' ? 'm' : 'ft';
  const tab = query.tab || uiState.inundationTab || 'water';
  uiState.inundationTab = tab;

  const [defFrom, defTo] = defaultDatePair();
  const [stRes, wlRes, htfRes, ewlRes, slRes] = await Promise.all([
    callTool('station.get', { station_id: sid, units }),
    callTool('water_levels.query', { station_id: sid, range_start: defFrom, range_end: defTo, interval: '6m', datum: 'MHHW', units, time_zone: 'LST_LDT' }).catch(() => null),
    callTool('flooding_outlook.get', { station_id: sid, units }),
    callTool('extreme_levels.get', { station_id: sid, datum: 'MHHW', units }),
    callTool('sea_level_trends.get', { station_id: sid, units }),
  ]);
  const s = stRes.station;
  const mhhwFt = s.datums_mllw_ft?.MHHW ?? 0;
  const floodLines = [];
  for (const [k, label, color] of [
    ['minor', 'NOS Minor Flood', '#f59e0b'],
    ['moderate', 'NOS Moderate Flood', '#ea580c'],
    ['major', 'NOS Major Flood', '#dc2626'],
  ]) {
    const fMllw = s.flood_mllw_ft?.[k];
    if (fMllw != null) {
      const val = units === 'metric' ? (fMllw - mhhwFt) * 0.3048 : fMllw - mhhwFt;
      floodLines.push({ y: Number(val.toFixed(2)), label: `${label} (${val.toFixed(2)} ${uLen})`, color });
    }
  }

  let tabBody = '';
  if (tab === 'water') {
    const pts = (wlRes?.levels || []).map((x) => ({ x: x.utc_ms, obs: x.observed, pred: x.predicted, qual: x.quality, label: String(x.timestamp).slice(5) }));
    tabBody = pts.some((p) => p.obs != null)
      ? renderLineChartSvg({
          title: `Real-Time Coastal Inundation Water Levels at ${s.station_id} ${s.name} (ref. MHHW)`,
          yLabel: `Height above MHHW (${uLen})`,
          extraLines: floodLines,
          preliminaryWatermark: pts.some((p) => p.qual !== 'verified'),
          nowMs: Date.parse(serverClock),
          series: [
            { name: 'Predictions (MHHW)', color: '#1e88e5', points: pts.map((p) => ({ x: p.x, y: p.pred, label: p.label })) },
            { name: 'Verified', color: '#2ca02c', points: pts.map((p) => ({ x: p.x, y: p.qual === 'verified' ? p.obs : null, label: p.label })) },
            { name: 'Preliminary', color: '#d93025', points: pts.map((p) => ({ x: p.x, y: p.qual !== 'verified' ? p.obs : null, label: p.label })) },
          ],
          height: 300,
        })
      : `<div class="well-box">${esc(NOAA_NO_DATA_MSG)}</div>`;
  } else if (tab === 'historical') {
    tabBody = htfRes.annual_counts.length
      ? renderLineChartSvg({
          title: `Historical Annual High-Tide Flood Days (1950–2025) at ${s.station_id} ${s.name}`,
          yLabel: 'Flood Days / Meteorological Year',
          series: [
            { name: 'Minor Flood Days', color: '#154992', points: htfRes.annual_counts.map((c) => ({ x: Date.UTC(c.year, 0, 1), y: c.minor, label: String(c.year) })) },
            { name: 'Moderate Flood Days', color: '#ea580c', points: htfRes.annual_counts.map((c) => ({ x: Date.UTC(c.year, 0, 1), y: c.moderate, label: String(c.year) })) },
            { name: 'Major Flood Days', color: '#dc2626', points: htfRes.annual_counts.map((c) => ({ x: Date.UTC(c.year, 0, 1), y: c.major, label: String(c.year) })) },
          ],
          height: 290,
        })
      : `<div class="well-box">${esc(NOAA_NO_DATA_MSG)}</div>`;
  } else if (tab === 'frequency') {
    const decs = htfRes.frequency_duration?.by_decade || [];
    tabBody = decs.length
      ? `<div class="table-wrap">
          <table class="noaa-table">
            <thead><tr><th>Decade</th><th>Sampled Years</th><th>Avg Minor Days/Yr</th><th>Avg Moderate Days/Yr</th><th>Avg Major Days/Yr</th><th>Est. Inundation Hours/Yr</th></tr></thead>
            <tbody>
              ${decs.map((d) => `<tr><td><strong>${esc(d.decade)}</strong></td><td>${d.years_sampled}</td><td>${d.avg_minor_days_yr}</td><td>${d.avg_moderate_days_yr}</td><td>${d.avg_major_days_yr}</td><td>${d.est_inundation_hours_yr} hrs</td></tr>`).join('')}
            </tbody>
          </table>
        </div>`
      : `<div class="well-box">${esc(NOAA_NO_DATA_MSG)}</div>`;
  } else if (tab === 'topten') {
    tabBody = ewlRes.top_ten.length
      ? `<div class="table-wrap">
          <table class="noaa-table">
            <thead><tr><th>Rank</th><th>Date &amp; Time (GMT)</th><th>Peak Height (${uLen} MHHW)</th><th>Storm / Event</th></tr></thead>
            <tbody>
              ${ewlRes.top_ten.map((x) => `<tr><td>#${x.rank}</td><td>${esc(x.date)} ${esc(x.time || '')}</td><td><strong>${x.height} ${uLen}</strong></td><td>${esc(x.event || x.category || 'Observed Peak')}</td></tr>`).join('')}
            </tbody>
          </table>
        </div>`
      : `<div class="well-box">${esc(NOAA_NO_DATA_MSG)}</div>`;
  } else if (tab === 'sltrend') {
    const tr = slRes.trend;
    tabBody = slRes.published && tr
      ? `<div class="well-box u-s75"><strong>Relative Sea Level Trend:</strong> ${esc(tr.display_rate)} (${esc(tr.start_date)} – ${esc(tr.end_date)}) · <a href="#/station/${esc(s.station_id)}/sltrends">Open full Sea Level Trends page →</a></div>` +
        renderLineChartSvg({
          title: `Historical Monthly Mean Sea Level at ${s.station_id} ${s.name}`,
          yLabel: `Monthly MSL (${uLen})`,
          series: [{ name: 'Monthly Mean Sea Level', color: '#154992', points: slRes.monthly_means.filter((_, i) => i % 2 === 0).map((m) => ({ x: Date.parse(m.month + '-15T00:00:00Z'), y: m.msl, label: m.month })) }],
        })
      : `<div class="well-box">No sea level trend is published for station ${esc(s.station_id)} ${esc(s.name)}.</div>`;
  } else {
    tabBody = ewlRes.high_exceedance.length
      ? `<div class="current-pred-top u-s94">
          <div>
            <h4>High Water Exceedance Probabilities (above MHHW, ${uLen})</h4>
            <table class="noaa-table">
              <thead><tr><th>Return Period</th><th>Annual Probability</th><th>Level (${uLen} MHHW)</th></tr></thead>
              <tbody>${ewlRes.high_exceedance.map((x) => `<tr><td>${x.return_period_yr}-yr</td><td>${(x.probability * 100).toFixed(1)}%</td><td><strong>${x.level}</strong></td></tr>`).join('')}</tbody>
            </table>
          </div>
          <div>
            <h4>Low Water Exceedance Probabilities (rel. MHHW, ${uLen})</h4>
            <table class="noaa-table">
              <thead><tr><th>Return Period</th><th>Annual Probability</th><th>Level (${uLen} MHHW)</th></tr></thead>
              <tbody>${ewlRes.low_exceedance.map((x) => `<tr><td>${x.return_period_yr}-yr</td><td>${(x.probability * 100).toFixed(1)}%</td><td><strong>${x.level}</strong></td></tr>`).join('')}</tbody>
            </table>
          </div>
        </div>`
      : `<div class="well-box">${esc(NOAA_NO_DATA_MSG)}</div>`;
  }

  return `
  ${renderStationHeader(s, '<a href="#/inundation">Coastal Inundation Dashboard</a>', 'inundation')}
  <div class="u-s47">
    <h1 class="u-s22">Coastal Inundation Dashboard — ${esc(s.name)}, ${esc(s.state || '')} (${esc(s.station_id)})</h1>
    <div class="u-s78">
      <label class="u-s17">Switch Station:
        <select id="inund-station-select" class="u-s79">
          ${htfRes.national_outlooks.map((x) => `<option value="${esc(x.station_id)}" ${x.station_id === s.station_id ? 'selected' : ''}>${esc(x.station_id)} ${esc(x.name)}</option>`).join('')}
        </select>
      </label>
    </div>
  </div>

  <div class="product-tabs" role="tablist">
    ${[
      ['water', 'Water Level Data'],
      ['historical', 'Historical Flood Days'],
      ['frequency', 'Inundation Frequency & Duration'],
      ['topten', 'Top-10 Water Levels'],
      ['sltrend', 'Sea Level Trend'],
      ['exceedance', 'Exceedance Probabilities'],
    ]
      .map(([k, lbl]) => `<button type="button" class="${tab === k ? 'active' : ''}" data-action="inund-tab" data-tab="${k}" data-station="${esc(s.station_id)}">${esc(lbl)}</button>`)
      .join('')}
  </div>

  ${tabBody}
  ${renderProductsAvailableFooter(s, 'inundation')}`;
}

async function renderMonthlyHtfPage(stationId, query) {
  main.className = '';
  const sid = stationId || query.station || '9414290';
  const month = query.month || '2026-11';
  const units = account.units;
  const [stRes, htfRes] = await Promise.all([
    callTool('station.get', { station_id: sid, units }),
    callTool('flooding_outlook.get', { station_id: sid, month, units }),
  ]);
  const s = stRes.station;
  const cur = htfRes.monthly_outlooks.find((x) => x.station_id === s.station_id) || null;

  return `
  ${renderStationHeader(s, '<a href="#/htf-monthly">Monthly High Tide Flooding Outlook</a>', 'htf-monthly')}
  <div class="u-s47">
    <h1 class="u-s22">Monthly High Tide Flooding Outlook — ${esc(month)}</h1>
    <div class="seg-group">
      <button type="button" class="${month === '2026-11' ? 'active' : ''}" data-action="htf-month" data-month="2026-11" data-station="${esc(s.station_id)}">November 2026</button>
      <button type="button" class="${month === '2026-12' ? 'active' : ''}" data-action="htf-month" data-month="2026-12" data-station="${esc(s.station_id)}">December 2026</button>
    </div>
  </div>
  <div class="three-panels u-s24">
    <div class="well-box">
      <strong>${esc(s.name)} (${esc(s.station_id)}) — ${esc(month)}</strong>
      <div class="u-s95">${cur ? `${cur.projected_flood_days} Projected Days` : 'Not in Monthly HTF Set'}</div>
      <small>Likelihood: <strong>${esc(cur?.likelihood || 'N/A')}</strong> (Historical month average: ${cur?.historical_month_avg ?? '—'} days)</small>
    </div>
    <div class="well-box">
      <strong>Peak Astronomical Spring-Tide Watch Dates</strong>
      <p class="u-s7">${cur?.likely_dates?.length ? cur.likely_dates.map((d) => `<span class="badge-pill">${esc(d)}</span>`).join(' ') : 'No astronomical tides within 0.55 ft of NOS Minor Flood threshold during this month.'}</p>
    </div>
    <div class="well-box">
      <strong>Related Flooding Tools</strong>
      <div class="u-s7"><a href="#/station/${esc(s.station_id)}/htf">Annual High Tide Flooding Outlook →</a></div>
      <div><a href="#/station/${esc(s.station_id)}/inundation">Coastal Inundation Dashboard →</a></div>
      <div><a href="#/station/${esc(s.station_id)}/inundation-analysis">Custom Inundation Analysis →</a></div>
    </div>
  </div>
  <h3 class="section-heading">National Monthly High Tide Flooding Outlook (${htfRes.monthly_outlooks.length} Stations · ${esc(month)})</h3>
  <div class="table-wrap u-s98">
    <table class="noaa-table">
      <thead><tr><th>Station ID</th><th>Station Name</th><th>State</th><th>Projected Days (${esc(month)})</th><th>Likelihood</th><th>Historical Month Avg</th></tr></thead>
      <tbody>
        ${htfRes.monthly_outlooks
          .map(
            (x) =>
              `<tr class="${x.station_id === s.station_id ? 'highlight' : ''}">
                <td><a href="#/station/${esc(x.station_id)}/htf-monthly?month=${encodeURIComponent(month)}">${esc(x.station_id)}</a></td>
                <td>${esc(x.name)}</td>
                <td>${esc(x.state)}</td>
                <td><strong>${x.projected_flood_days}</strong></td>
                <td>${esc(x.likelihood)}</td>
                <td>${x.historical_month_avg}</td>
              </tr>`,
          )
          .join('')}
      </tbody>
    </table>
  </div>
  ${renderProductsAvailableFooter(s, 'htf-monthly')}`;
}

async function renderAnnualHtfPage(stationId, query) {
  main.className = '';
  const sid = stationId || query.station || '9414290';
  const units = account.units;
  const [stRes, htfRes] = await Promise.all([
    callTool('station.get', { station_id: sid, units }),
    callTool('flooding_outlook.get', { station_id: sid, units }),
  ]);
  const s = stRes.station;
  const out = htfRes.outlook;

  return `
  ${renderStationHeader(s, '<a href="#/htf-annual">Annual High Tide Flooding Outlook</a>', 'htf')}
  <h1>2026–2027 Annual High Tide Flooding Outlook — ${esc(s.name)}, ${esc(s.state || '')} (${esc(s.station_id)})</h1>
  <div class="three-panels">
    <div class="well-box">
      <strong>Projected Annual Flood Days (Met Year 2026)</strong>
      <div class="u-s95">${out ? `${out.low_conf_days} – ${out.high_conf_days} Days` : 'Not Published'}</div>
      <small>${esc(out ? `Method: ${out.method} (Published ${out.project_date})` : 'Annual outlook published for 110 long-record tide gauges')}</small>
    </div>
    <div class="well-box">
      <strong>NOS Flood Thresholds</strong>
      <div class="u-s96">
        Minor: <strong>${out?.flood_thresholds?.minor ?? s.flood_mllw_ft?.minor ?? 'N/A'} ${out?.flood_thresholds?.units || 'ft MLLW'}</strong><br/>
        Moderate: <strong>${out?.flood_thresholds?.moderate ?? s.flood_mllw_ft?.moderate ?? 'N/A'}</strong><br/>
        Major: <strong>${out?.flood_thresholds?.major ?? s.flood_mllw_ft?.major ?? 'N/A'}</strong>
      </div>
    </div>
    <div class="well-box">
      <strong>Recent 5-Year Observed Average</strong>
      <div class="u-s95">${htfRes.frequency_duration?.recent_5yr_avg_days ?? 0} Days/Yr</div>
      <small><a href="#/station/${esc(s.station_id)}/htf-monthly">Open Monthly High Tide Flooding Outlook →</a></small>
    </div>
  </div>
  ${
    htfRes.annual_counts.length
      ? renderLineChartSvg({
          title: `Historical Annual High-Tide Flood Days at ${s.station_id} ${s.name}`,
          yLabel: 'Flood Days / Year',
          series: [
            { name: 'Minor Flood Days', color: '#154992', points: htfRes.annual_counts.map((c) => ({ x: Date.UTC(c.year, 0, 1), y: c.minor, label: String(c.year) })) },
            { name: 'Moderate Flood Days', color: '#ea580c', points: htfRes.annual_counts.map((c) => ({ x: Date.UTC(c.year, 0, 1), y: c.moderate, label: String(c.year) })) },
          ],
        })
      : ''
  }
  <h3 class="section-heading">National Annual High Tide Flooding Outlook (${htfRes.national_outlooks.length} Stations)</h3>
  <div class="table-wrap u-s98">
    <table class="noaa-table">
      <thead><tr><th>Station ID</th><th>Name</th><th>State</th><th>Met Year</th><th>Projected Range</th><th>Method</th></tr></thead>
      <tbody>
        ${htfRes.national_outlooks
          .map(
            (x) =>
              `<tr class="${x.station_id === s.station_id ? 'highlight' : ''}">
                <td><a href="#/station/${esc(x.station_id)}/htf">${esc(x.station_id)}</a></td>
                <td>${esc(x.name)}</td>
                <td>${esc(x.state)}</td>
                <td>${x.met_year}</td>
                <td><strong>${x.low_conf_days} – ${x.high_conf_days} days</strong></td>
                <td>${esc(x.method)}</td>
              </tr>`,
          )
          .join('')}
      </tbody>
    </table>
  </div>
  ${renderProductsAvailableFooter(s, 'htf')}`;
}

async function renderInundationAnalysisPage(stationId, query) {
  main.className = '';
  const cat = await ensureCatalog();
  const sid = stationId || query.station || '9414290';
  const datum = query.datum || 'MHHW';
  const units = query.units || account.units || 'standard';
  const from = query.from || '2026-01-01';
  const to = query.to || '2026-11-18';
  const thresh = query.threshold !== undefined && query.threshold !== '' ? Number(query.threshold) : undefined;

  const [stRes, htfRes] = await Promise.all([
    callTool('station.get', { station_id: sid, units }),
    callTool('flooding_outlook.get', {
      station_id: sid,
      datum,
      range_start: from,
      range_end: to,
      units,
      ...(Number.isFinite(thresh) ? { threshold_value: thresh } : {}),
    }),
  ]);
  const s = stRes.station;
  const ia = htfRes.inundation_analysis;

  return `
  ${renderStationHeader(s, '<a href="#/inundation-analysis">Inundation Analysis</a>', 'inundation-analysis')}
  <h1>Inundation Analysis Tool — ${esc(s.station_id)} ${esc(s.name)}, ${esc(s.state || '')}</h1>
  <p>Identify and tabulate observed high-water inundation events exceeding a chosen vertical datum threshold, including peak elevation and total duration in hours.</p>

  <form id="inund-analysis-form" class="options-well">
    <div>
      <label class="ctl">Station:
        <select name="station_id">
          ${cat.wl.map((x) => `<option value="${esc(x.station_id)}" ${x.station_id === s.station_id ? 'selected' : ''}>${esc(x.station_id)} ${esc(x.name)}, ${esc(x.state)}</option>`).join('')}
        </select>
      </label>
      ${renderDateSelects('from', from, 'Begin Date:')}
      ${renderDateSelects('to', to, 'End Date:')}
    </div>
    <div>
      <label class="ctl">Vertical Datum:
        <select name="datum">
          ${['MHHW', 'MLLW', 'MHW', 'MSL', 'STND', 'NAVD88'].map((d) => `<option value="${d}" ${d === datum ? 'selected' : ''}>${d}</option>`).join('')}
        </select>
      </label>
      <label class="ctl">Elevation Threshold (${units === 'metric' ? 'm' : 'ft'} above ${esc(datum)}):
        <input type="number" step="0.05" name="threshold" value="${ia?.threshold ?? 1.0}" required />
      </label>
      <label class="ctl">Units:
        <select name="units">
          <option value="standard" ${units === 'standard' ? 'selected' : ''}>Feet</option>
          <option value="metric" ${units === 'metric' ? 'selected' : ''}>Meters</option>
        </select>
      </label>
    </div>
    <div>
      <div class="u-s29">Run Analysis</div>
      <button type="submit" class="btn-primary">Analyze Inundation Events</button>
    </div>
  </form>

  ${
    !ia || ia.no_data_message
      ? `<div class="well-box">${esc(ia?.no_data_message || NOAA_NO_DATA_MSG)}</div>`
      : `<div class="three-panels">
          <div class="well-box"><strong>Exceedance Events</strong><div class="u-s95">${ia.total_events}</div><small>Above ${ia.threshold} ${ia.units} ${esc(ia.datum)}</small></div>
          <div class="well-box"><strong>Total Inundation Duration</strong><div class="u-s95">${ia.total_hours} hrs</div><small>${esc(ia.range_start)} to ${esc(ia.range_end)}</small></div>
          <div class="well-box"><strong>Highest Observed Peak</strong><div class="u-s95">${ia.max_peak != null ? `${ia.max_peak} ${ia.units}` : '—'}</div><small>Relative to ${esc(ia.datum)}</small></div>
        </div>
        <div class="table-wrap u-s98">
          <table class="noaa-table">
            <thead><tr><th>Event #</th><th>Start Time (LST/LDT)</th><th>Peak Time</th><th>Peak Level (${esc(ia.datum)})</th><th>Above Threshold</th><th>Predicted Tide</th><th>Duration</th></tr></thead>
            <tbody>
              ${
                ia.events.length
                  ? ia.events
                      .map(
                        (ev) =>
                          `<tr><td>#${ev.event_num}</td><td>${esc(ev.start_time)}</td><td>${esc(ev.peak_time)}</td><td><strong>${ev.peak_level} ${ia.units}</strong></td><td>+${ev.above_threshold} ${ia.units}</td><td>${ev.predicted_at_peak ?? '—'} ${ia.units}</td><td>${ev.duration_hours} hrs</td></tr>`,
                      )
                      .join('')
                  : '<tr><td colspan="7">Zero water-level readings exceeded the selected threshold during this period. Lower the threshold or widen the date range to inspect minor high-water peaks.</td></tr>'
              }
            </tbody>
          </table>
        </div>`
  }
  ${renderProductsAvailableFooter(s, 'inundation-analysis')}`;
}

/* ---------- 13. SEA LEVEL TRENDS (#/sltrends & #/station/:id/sltrends — Plot + Map + Trends/Extremes/Variability Tabs + Null Handling!) ---------- */
async function renderSeaLevelTrendsPage(stationId, query) {
  main.className = '';
  const sid = stationId || query.station || '9414290';
  const units = query.units || account.units || 'standard';
  const uLen = units === 'metric' ? 'm' : 'ft';
  const tab = query.tab || uiState.sltTab || 'trends';
  uiState.sltTab = tab;

  const [stRes, slRes, ewlRes] = await Promise.all([
    callTool('station.get', { station_id: sid, units }),
    callTool('sea_level_trends.get', { station_id: sid, units }),
    callTool('extreme_levels.get', { station_id: sid, datum: 'MHHW', units }).catch(() => ({ high_exceedance: [], low_exceedance: [], top_ten: [] })),
  ]);
  const s = stRes.station;
  const tr = slRes.trend;

  // Interactive national sea-level trend station map
  const slPins = slRes.stations
    .map((x) => {
      const xy = projectPinToNationalSvg(x.latitude, x.longitude);
      if (!xy) return '';
      const col = !x.published ? '#94a3b8' : x.trend_mm_yr >= 4 ? '#dc2626' : x.trend_mm_yr >= 0 ? '#154992' : '#059669';
      const r = x.station_id === s.station_id ? 6 : 3.8;
      return `<a href="#/station/${esc(x.station_id)}/sltrends"><circle cx="${xy[0].toFixed(1)}" cy="${xy[1].toFixed(1)}" r="${r}" fill="${col}" stroke="#fff" stroke-width="1"><title>${esc(`${x.station_id} ${x.name}: ${x.display_rate}`)}</title></circle></a>`;
    })
    .join('');
  const slMapSvg = NOAA_HOME_MAP_SVG.replace('</svg>', `<g>${slPins}</g></svg>`);

  let tabContent = '';
  if (tab === 'extremes') {
    tabContent = ewlRes.high_exceedance.length || ewlRes.top_ten.length
      ? `<div class="current-pred-top u-s94">
          <div>
            <h3>Annual Exceedance Probability Levels (${uLen} above MHHW)</h3>
            <table class="noaa-table">
              <thead><tr><th>Return Period</th><th>Annual Probability</th><th>High Water (${uLen} MHHW)</th></tr></thead>
              <tbody>${ewlRes.high_exceedance.map((x) => `<tr><td>${x.return_period_yr}-yr</td><td>${(x.probability * 100).toFixed(1)}%</td><td><strong>${x.level}</strong></td></tr>`).join('')}</tbody>
            </table>
          </div>
          <div>
            <h3>Top-10 Observed Storm Water Levels (${uLen} above MHHW)</h3>
            <table class="noaa-table">
              <thead><tr><th>Rank</th><th>Date</th><th>Height (${uLen} MHHW)</th><th>Event</th></tr></thead>
              <tbody>${ewlRes.top_ten.map((x) => `<tr><td>#${x.rank}</td><td>${esc(x.date)}</td><td><strong>${x.height}</strong></td><td>${esc(x.event || x.category || 'Peak')}</td></tr>`).join('')}</tbody>
            </table>
          </div>
        </div>`
      : `<div class="well-box">Extreme water level exceedance curves are not published for station ${esc(s.station_id)} ${esc(s.name)}.</div>`;
  } else if (tab === 'variability') {
    const ia = slRes.interannual_variability || [];
    const sc = tr?.seasonal_cycle || [];
    tabContent =
      (ia.length
        ? renderLineChartSvg({
            title: `Interannual Sea Level Variability (Detrended Anomaly) at ${s.station_id} ${s.name}`,
            yLabel: `Residual Anomaly (${uLen})`,
            series: [
              { name: 'Monthly Detrended Anomaly', color: '#94a3b8', points: ia.map((p) => ({ x: Date.parse(p.month + '-15T00:00:00Z'), y: p.anomaly, label: p.month })) },
              { name: '12-Month Running Mean', color: '#154992', width: 2.3, points: ia.map((p) => ({ x: Date.parse(p.month + '-15T00:00:00Z'), y: p.running_1yr, label: p.month })) },
            ],
          })
        : `<div class="well-box">Insufficient multi-decade monthly mean sea level series for interannual variability analysis at ${esc(s.name)}.</div>`) +
      '<div class="u-s83"></div>' +
      (sc.length
        ? renderLineChartSvg({
            title: `Average Seasonal Cycle of Mean Sea Level at ${s.station_id} ${s.name}`,
            yLabel: `Seasonal Deviation (${uLen})`,
            series: [
              {
                name: 'Average Seasonal Cycle',
                color: '#0284c7',
                points: sc.map((m) => ({
                  x: Date.UTC(2026, m.month - 1, 15),
                  y: m.value,
                  label: MONTH_ABBR[m.month - 1],
                })),
              },
            ],
          })
        : '');
  } else {
    // Trends tab
    if (!slRes.published || !tr) {
      tabContent = `<div class="well-box u-s24">
        <strong>No sea level trend is published for ${esc(s.station_id)} ${esc(s.name)}${s.state ? ', ' + esc(s.state) : ''}.</strong>
        <p class="u-s7">NOAA CO-OPS requires a minimum of 30 years of continuous, datum-controlled water-level observations to publish an official linear relative sea level trend rate.</p>
      </div>`;
    } else {
      const mm = slRes.monthly_means || [];
      let trendLinePts = [];
      if (mm.length >= 2) {
        const slopePerYr = units === 'metric' ? tr.trend_mm_yr / 1000 : tr.trend_mm_yr / 304.8;
        const meanY = mm.reduce((a, p) => a + p.year, 0) / mm.length;
        const meanV = mm.reduce((a, p) => a + p.msl, 0) / mm.length;
        trendLinePts = [mm[0], mm.at(-1)].map((p) => ({
          x: Date.parse(p.month + '-15T00:00:00Z'),
          y: Number((meanV + slopePerYr * (p.year - meanY)).toFixed(3)),
          label: p.month,
        }));
      }
      tabContent = `
      <div class="three-panels">
        <div class="well-box"><strong>Relative Sea Level Trend</strong><div class="u-s90">${esc(tr.display_rate)}</div><small>Analysis period: ${esc(tr.start_date)} – ${esc(tr.end_date)}</small></div>
        <div class="well-box"><strong>Metric Rate (95% CI)</strong><div class="u-s91">${tr.trend_mm_yr} ± ${tr.trend_err_mm_yr} mm/yr</div><small>${tr.trend_in_decade} inches / decade</small></div>
        <div class="well-box"><strong>Observed Total Change</strong><div class="u-s92">POR: ${tr.change_por_ft ?? '—'} ft · NTDE: ${tr.change_ntde_ft ?? '—'} ft</div><small>Period of Record &amp; Datum Epoch</small></div>
      </div>
      ${
        mm.length
          ? renderLineChartSvg({
              title: `Monthly Mean Sea Level & Linear Trend (${mm[0].month} to ${mm.at(-1).month}) at ${s.station_id} ${s.name}`,
              yLabel: `Monthly Mean Sea Level (${uLen} MSL)`,
              series: [
                {
                  name: 'Monthly Mean Sea Level',
                  color: '#64748b',
                  width: 1.2,
                  points: mm.filter((_, idx) => mm.length <= 700 || idx % 2 === 0 || idx === mm.length - 1).map((p) => ({
                    x: Date.parse(p.month + '-15T00:00:00Z'),
                    y: p.msl,
                    label: p.month,
                  })),
                },
                { name: `Linear Trend (${tr.display_rate})`, color: '#dc2626', width: 2.5, points: trendLinePts },
              ],
              height: 295,
            })
          : ''
      }`;
    }
  }

  return `
  ${renderStationHeader(s, '<a href="#/sltrends">Sea Level Trends</a>', 'sltrends')}
  <div class="u-s47">
    <h1 class="u-s22">Sea Level Trends &amp; Extremes — ${esc(s.name)}${s.state ? ', ' + esc(s.state) : ''} (${esc(s.station_id)})</h1>
    <div class="seg-group">
      <button type="button" class="${units === 'standard' ? 'active' : ''}" data-action="set-units" data-units="standard">Feet/Century</button>
      <button type="button" class="${units === 'metric' ? 'active' : ''}" data-action="set-units" data-units="metric">mm/Year</button>
    </div>
  </div>

  <div class="product-tabs" role="tablist">
    <button type="button" class="${tab === 'trends' ? 'active' : ''}" data-action="slt-tab" data-tab="trends" data-station="${esc(s.station_id)}">Trends</button>
    <button type="button" class="${tab === 'extremes' ? 'active' : ''}" data-action="slt-tab" data-tab="extremes" data-station="${esc(s.station_id)}">Extremes</button>
    <button type="button" class="${tab === 'variability' ? 'active' : ''}" data-action="slt-tab" data-tab="variability" data-station="${esc(s.station_id)}">Variability</button>
  </div>

  ${tabContent}

  <h3 class="section-heading">Interactive Sea Level Trends Station Map (${slRes.stations.length} NOAA Stations)</h3>
  <div class="national-map-box">${slMapSvg}</div>

  <div class="table-wrap u-s93">
    <table class="noaa-table">
      <thead><tr><th>Station ID</th><th>Name</th><th>State</th><th>Published Trend Rate</th><th>Record Span</th></tr></thead>
      <tbody>
        ${slRes.stations
          .map(
            (x) =>
              `<tr class="${x.station_id === s.station_id ? 'highlight' : ''}">
                <td><a href="#/station/${esc(x.station_id)}/sltrends">${esc(x.station_id)}</a></td>
                <td><a href="#/station/${esc(x.station_id)}/sltrends">${esc(x.name)}</a></td>
                <td>${esc(x.state)}</td>
                <td>${x.published ? `<strong>${esc(x.display_rate)}</strong>` : '<span class="muted">No sea level trend published</span>'}</td>
                <td>${x.published ? `${esc(x.start_date)} – ${esc(x.end_date)}` : '—'}</td>
              </tr>`,
          )
          .join('')}
      </tbody>
    </table>
  </div>
  ${renderProductsAvailableFooter(s, 'sltrends')}`;
}

/* ---------- 14. OTHER STATION PRODUCT PAGES (Met, PhysOcean, Harcon, Datums, Benchmarks, Extremes, Reports, Inventory, Astronomical) ---------- */
async function renderStationProductPage(stationId, product, query) {
  main.className = '';
  const units = query.units || account.units || 'standard';
  const uLen = units === 'metric' ? 'm' : 'ft';

  if (product === 'inundation') return renderCoastalInundationDashboard(stationId, query);
  if (product === 'htf-monthly') return renderMonthlyHtfPage(stationId, query);
  if (product === 'htf') return renderAnnualHtfPage(stationId, query);
  if (product === 'inundation-analysis') return renderInundationAnalysisPage(stationId, query);
  if (product === 'sltrends') return renderSeaLevelTrendsPage(stationId, query);
  if (product === 'ports') return renderPortsPage({ stationId, query });
  if (product === 'ofs') return renderOfsPage({ stationId });
  if (product === 'astronomical') return renderAstronomicalPage(stationId, query);

  if (product === 'meteorological' || product === 'physocean') {
    const [defFrom, defTo] = defaultDatePair();
    const from = query.from || defFrom;
    const to = query.to || defTo;
    const interval = query.interval || '6m';
    const tz = query.tz || 'GMT';
    const r = await callTool('meteorology.query', {
      station_id: stationId,
      range_start: from,
      range_end: to,
      interval,
      units,
      time_zone: tz,
    });
    const s = r.station;
    const pts = r.series.map((p) => ({ x: Date.parse(p.iso), label: p.timestamp.slice(5), ...p }));
    const isPhys = product === 'physocean';
    const title = isPhys ? 'Physical Oceanography (Water Temp / Conductivity)' : 'Meteorological Observations';

    return `
    ${renderStationHeader(s, esc(title), product)}
    <h2>${esc(title)} — ${esc(s.station_id)} ${esc(s.name)}${s.state ? ', ' + esc(s.state) : ''}</h2>
    <form id="met-options-form" class="options-well" data-product="${esc(product)}">
      <div>
        <input type="hidden" name="station_id" value="${esc(s.station_id)}" />
        ${renderDateSelects('from', from, 'Begin Date:')}
        ${renderDateSelects('to', to, 'End Date:')}
      </div>
      <div>
        <label class="ctl">Units:
          <select name="units"><option value="standard" ${units === 'standard' ? 'selected' : ''}>Standard</option><option value="metric" ${units === 'metric' ? 'selected' : ''}>Metric</option></select>
        </label>
        <label class="ctl">Timezone:
          <select name="tz"><option value="GMT" ${tz === 'GMT' ? 'selected' : ''}>GMT</option><option value="LST" ${tz === 'LST' ? 'selected' : ''}>LST</option><option value="LST_LDT" ${tz === 'LST_LDT' ? 'selected' : ''}>LST/LDT</option></select>
        </label>
      </div>
      <div>
        <label class="ctl">Interval:
          <select name="interval"><option value="6m" ${interval === '6m' ? 'selected' : ''}>6 min</option><option value="1h" ${interval === '1h' ? 'selected' : ''}>1 hr</option></select>
        </label>
        <button type="submit" class="btn-primary">Update Plots</button>
        <button type="button" data-action="met-export" data-fmt="csv">⬇ Download CSV</button>
      </div>
    </form>
    ${
      !pts.length
        ? `<div class="well-box">${esc(r.meta.no_data_message || NOAA_NO_DATA_MSG)}</div>`
        : isPhys
          ? renderLineChartSvg({
              title: `Observed Water Temperature at ${s.station_id}, ${s.name}`,
              yLabel: `Degrees (°${r.meta.temp_unit})`,
              preliminaryWatermark: true,
              series: [{ name: 'Water Temperature', color: '#e6550d', points: pts.map((p) => ({ x: p.x, y: p.water_temp, label: p.label })) }],
            }) +
            '<div class="u-s83"></div>' +
            renderLineChartSvg({
              title: `Observed Conductivity at ${s.station_id}, ${s.name}`,
              yLabel: 'Conductivity (mS/cm)',
              preliminaryWatermark: true,
              series: [{ name: 'Conductivity', color: '#31a354', points: pts.map((p) => ({ x: p.x, y: p.conductivity, label: p.label })) }],
            })
          : renderLineChartSvg({
              title: `Winds at ${s.station_id}, ${s.name} (${from} to ${to} ${tz})`,
              yLabel: `Speed (${r.meta.wind_unit})`,
              preliminaryWatermark: true,
              windArrows: pts.map((p) => ({ x: p.x, y: p.wind_speed, deg: p.wind_dir_deg })),
              series: [
                { name: 'Wind Speed', color: '#1e88e5', points: pts.map((p) => ({ x: p.x, y: p.wind_speed, label: p.label })) },
                { name: 'Gusts', color: '#d93025', points: pts.map((p) => ({ x: p.x, y: p.wind_gust, label: p.label })) },
              ],
            }) +
            '<div class="u-s83"></div>' +
            renderLineChartSvg({
              title: `Air Temperature at ${s.station_id}, ${s.name}`,
              yLabel: `Degrees (°${r.meta.temp_unit})`,
              preliminaryWatermark: true,
              series: [{ name: 'Air Temperature', color: '#2b8cbe', points: pts.map((p) => ({ x: p.x, y: p.air_temp, label: p.label })) }],
            }) +
            '<div class="u-s83"></div>' +
            renderLineChartSvg({
              title: `Barometric Pressure at ${s.station_id}, ${s.name}`,
              yLabel: 'Millibars (mb)',
              preliminaryWatermark: true,
              series: [{ name: 'Barometric Pressure', color: '#006d2c', points: pts.map((p) => ({ x: p.x, y: p.air_pressure, label: p.label })) }],
            })
    }
    ${renderProductsAvailableFooter(s, product)}`;
  }

  if (product === 'harcon') {
    const r = await callTool('harmonics.get', {
      station_id: stationId,
      units,
      phase_zone: uiState.harconPhase,
    });
    const s = r.station;
    return `
    ${renderStationHeader(s, 'Harmonic Constituents', 'harcon')}
    <div class="current-pred-top">
      <div>
        <h2>Harmonic Constituents for ${esc(s.station_id)}, ${esc(s.name)} ${esc(s.state || '')}</h2>
        <p><strong>Amplitude:</strong> One-half the range of a tidal constituent (${esc(r.units)}).<br/>
        <strong>Phase:</strong> Phase lag relative to theoretical equilibrium tide (${esc(r.phase_zone)} degrees).<br/>
        <strong>Speed:</strong> Rate of phase change in degrees per hour.</p>
      </div>
      <div class="well-box">
        <strong>Options</strong>
        <div class="u-s84">Units:
          <button type="button" class="${units === 'standard' ? 'btn-primary' : ''}" data-action="set-units" data-units="standard">Feet</button>
          <button type="button" class="${units === 'metric' ? 'btn-primary' : ''}" data-action="set-units" data-units="metric">Meters</button>
        </div>
        <div>Timezone Phase:
          <button type="button" class="${uiState.harconPhase === 'local' ? 'btn-primary' : ''}" data-action="harcon-phase" data-phase="local">Local</button>
          <button type="button" class="${uiState.harconPhase === 'GMT' ? 'btn-primary' : ''}" data-action="harcon-phase" data-phase="GMT">GMT</button>
        </div>
      </div>
    </div>
    <div class="table-wrap">
      <table class="noaa-table">
        <thead><tr><th>Constituent #</th><th>Name</th><th>Amplitude (${esc(r.units)})</th><th>Phase (° ${esc(r.phase_zone)})</th><th>Speed (°/hr)</th><th>Description</th></tr></thead>
        <tbody>
          ${
            r.constituents.length
              ? r.constituents
                  .map(
                    (c) =>
                      `<tr><td>${c.number}</td><td><strong>${esc(c.name)}</strong></td><td>${c.amplitude}</td><td>${c.phase}</td><td>${c.speed}</td><td>${esc(c.description)}</td></tr>`,
                  )
                  .join('')
              : `<tr><td colspan="6">${esc(NOAA_NO_DATA_MSG)}</td></tr>`
          }
        </tbody>
      </table>
    </div>
    ${renderProductsAvailableFooter(s, 'harcon')}`;
  }

  if (product === 'datums' || product === 'benchmarks') {
    const refReq = query.datum || uiState.datumsRef || 'MLLW';
    let r;
    try {
      r = await callTool('datums.get', {
        station_id: stationId,
        epoch_mode: uiState.datumsEpoch,
        reference_datum: refReq,
        units,
      });
    } catch {
      uiState.datumsRef = 'MLLW';
      r = await callTool('datums.get', {
        station_id: stationId,
        epoch_mode: uiState.datumsEpoch,
        reference_datum: 'MLLW',
        units,
      });
    }
    const s = r.station;

    if (product === 'benchmarks') {
      return `
      ${renderStationHeader(s, 'Bench Mark Sheets', 'benchmarks')}
      <div class="u-s85">
        <h2>Bench Mark Sheet for ${esc(s.station_id)}, ${esc(s.name)} ${esc(s.state || '')}</h2>
        <div class="seg-group">
          <button type="button" class="${uiState.datumsEpoch === 'present' ? 'active' : ''}" data-action="datums-epoch" data-epoch="present">Present Epoch (${esc(s.epoch || '1983-2001')})</button>
          <button type="button" class="${uiState.datumsEpoch === 'superseded' ? 'active' : ''}" data-action="datums-epoch" data-epoch="superseded">Superseded Epoch (${esc(s.superseded_epoch || '1960-1978')})</button>
        </div>
      </div>
      <div class="directions-row">
        <div class="well-box"><strong>How to reach:</strong> ${esc(r.to_reach || 'Refer to published monument descriptions below.')}</div>
        ${renderStationLocatorMap(s)}
      </div>
      <div class="table-wrap">
        <table class="noaa-table">
          <thead><tr><th>Designation</th><th>VM#</th><th>Stamping</th><th>Condition</th><th>Setting / Description</th></tr></thead>
          <tbody>
            ${
              r.benchmarks.length
                ? r.benchmarks
                    .map(
                      (bm) =>
                        `<tr><td><strong>${esc(bm.designation)}</strong></td><td>${esc(bm.vm ?? '—')}</td><td>${esc(bm.stamping || '—')}</td><td>${esc(bm.condition || 'Good')}</td><td>${esc(bm.description || 'Published tidal bench mark')}</td></tr>`,
                    )
                    .join('')
                : `<tr><td colspan="5">${esc(NOAA_NO_DATA_MSG)}</td></tr>`
            }
          </tbody>
        </table>
      </div>
      ${renderProductsAvailableFooter(s, 'benchmarks')}`;
    }

    const ex = r.extremes || {};
    return `
    ${renderStationHeader(s, 'Datums', 'datums')}
    <div class="u-s47">
      <h2>Datums for ${esc(s.station_id)}, ${esc(s.name)} ${esc(s.state || '')}</h2>
      <div class="u-s86">
        <label class="u-s17">Datum:
          <select id="datums-ref-select" class="u-s18">
            ${(r.available_datums || ['MLLW']).map((d) => `<option value="${esc(d)}" ${d === r.reference_datum ? 'selected' : ''}>${esc(d)}</option>`).join('')}
          </select>
        </label>
        <div class="seg-group">
          <button type="button" class="${uiState.datumsEpoch === 'present' ? 'active' : ''}" data-action="datums-epoch" data-epoch="present">Present Epoch</button>
          <button type="button" class="${uiState.datumsEpoch === 'superseded' ? 'active' : ''}" data-action="datums-epoch" data-epoch="superseded">Superseded Epoch</button>
        </div>
        <div class="seg-group">
          <button type="button" class="${units === 'standard' ? 'active' : ''}" data-action="set-units" data-units="standard">Feet</button>
          <button type="button" class="${units === 'metric' ? 'active' : ''}" data-action="set-units" data-units="metric">Meters</button>
        </div>
      </div>
    </div>
    <div class="disclaimer-box">Elevations on ${esc(r.reference_datum)} (${uLen}) · National Tidal Datum Epoch: <strong>${esc(r.epoch || '1983-2001')}</strong> · Accepted: <strong>${esc(r.accepted || 'Published')}</strong>.</div>
    <div class="current-pred-top u-s87">
      <div class="table-wrap">
        <table class="noaa-table">
          <thead><tr><th>Datum / Extreme</th><th>Value (${uLen})</th><th>Date / Time</th><th>Description</th></tr></thead>
          <tbody>
            ${ex.max_tide ? `<tr class="highlight"><td><strong>Max Tide</strong></td><td><strong>${ex.max_tide.value}</strong></td><td>${esc(ex.max_tide.date)} ${esc(ex.max_tide.time)}</td><td>Highest Observed Water Level</td></tr>` : ''}
            ${r.datums
              .map(
                (d) =>
                  `<tr><td><strong>${esc(d.name)}</strong></td><td>${d.value}${d.units === 'hr' ? ' hr' : ''}</td><td>${esc(d.date ? `${d.date} ${d.time || ''}` : '')}</td><td>${esc(d.description)}</td></tr>`,
              )
              .join('')}
            ${ex.min_tide ? `<tr class="highlight"><td><strong>Min Tide</strong></td><td><strong>${ex.min_tide.value}</strong></td><td>${esc(ex.min_tide.date)} ${esc(ex.min_tide.time)}</td><td>Lowest Observed Water Level</td></tr>` : ''}
          </tbody>
        </table>
      </div>
      <div class="well-box">
        <strong>Tidal Datum Elevation Profile (${esc(s.name)})</strong>
        ${renderVisualDatumsSvg(s, r.reference_datum, units, { minY: ex.min_tide?.value ?? -3, maxY: ex.max_tide?.value ?? 10, T: 36, B: 280, H: 295 })}
        <div class="u-s89">
          <strong>NOS Flood Stages (rel. ${esc(r.reference_datum)}):</strong>
          Minor: ${r.flood_levels.minor ?? 'N/A'} ${uLen} · Moderate: ${r.flood_levels.moderate ?? 'N/A'} ${uLen} · Major: ${r.flood_levels.major ?? 'N/A'} ${uLen}
        </div>
      </div>
    </div>
    ${renderProductsAvailableFooter(s, 'datums')}`;
  }

  if (product === 'extremes') {
    const r = await callTool('extreme_levels.get', { station_id: stationId, datum: 'MHHW', units });
    const s = r.station;
    return `
    ${renderStationHeader(s, 'Extreme Water Levels', 'extremes')}
    <h2>Extreme Water Levels &amp; Top-10 Historical Storm Peaks — ${esc(s.station_id)} ${esc(s.name)}</h2>
    <div class="current-pred-top u-s94">
      <div>
        <h3>Annual Exceedance Probability Levels (above MHHW, ${uLen})</h3>
        <table class="noaa-table">
          <thead><tr><th>Return Period (Years)</th><th>Annual Probability</th><th>High Exceedance (${uLen} MHHW)</th></tr></thead>
          <tbody>
            ${
              r.high_exceedance.length
                ? r.high_exceedance.map((x) => `<tr><td>${x.return_period_yr}-yr</td><td>${(x.probability * 100).toFixed(1)}%</td><td><strong>${x.level}</strong></td></tr>`).join('')
                : `<tr><td colspan="3">${esc(NOAA_NO_DATA_MSG)}</td></tr>`
            }
          </tbody>
        </table>
      </div>
      <div>
        <h3>Top-10 Historical Observed Water Levels (rel. MHHW, ${uLen})</h3>
        <table class="noaa-table">
          <thead><tr><th>Rank</th><th>Date (GMT)</th><th>Height (${uLen} MHHW)</th><th>Storm Category / Event</th></tr></thead>
          <tbody>
            ${
              r.top_ten.length
                ? r.top_ten.map((x) => `<tr><td>#${x.rank}</td><td>${esc(x.date)} ${esc(x.time || '')}</td><td><strong>${x.height}</strong></td><td>${esc(x.event || x.category || 'Observed Peak')}</td></tr>`).join('')
                : `<tr><td colspan="4">${esc(NOAA_NO_DATA_MSG)}</td></tr>`
            }
          </tbody>
        </table>
      </div>
    </div>
    ${renderProductsAvailableFooter(s, 'extremes')}`;
  }

  if (product === 'reports') {
    const [stRes, mmRes] = await Promise.all([
      callTool('station.get', { station_id: stationId, units }),
      callTool('water_levels.query', {
        station_id: stationId,
        range_start: '2025-01-01',
        range_end: '2026-11-18',
        interval: 'monthly',
        units,
      }),
    ]);
    const s = stRes.station;
    return `
    ${renderStationHeader(s, 'Reports', 'reports')}
    <div class="u-s85">
      <h2>Published Monthly Means &amp; Extreme Reports — ${esc(s.station_id)} ${esc(s.name)}</h2>
      ${mmRes.levels.length ? `<button type="button" data-action="reports-download" data-station="${esc(s.station_id)}">⬇ Download Monthly Report CSV</button>` : ''}
    </div>
    <div class="table-wrap">
      <table class="noaa-table">
        <thead><tr><th>Month</th><th>Highest (${uLen})</th><th>MHHW (${uLen})</th><th>MSL (${uLen})</th><th>MLLW (${uLen})</th><th>Lowest (${uLen})</th></tr></thead>
        <tbody>
          ${
            mmRes.levels.length
              ? mmRes.levels.map((m) => `<tr><td><strong>${esc(m.timestamp)}</strong></td><td>${m.highest ?? '—'}</td><td>${m.mhhw ?? '—'}</td><td>${m.msl ?? '—'}</td><td>${m.mllw ?? '—'}</td><td>${m.lowest ?? '—'}</td></tr>`).join('')
              : `<tr><td colspan="6">${esc(NOAA_NO_DATA_MSG)}</td></tr>`
          }
        </tbody>
      </table>
    </div>
    ${renderProductsAvailableFooter(s, 'reports')}`;
  }

  if (product === 'inventory') {
    const invRes = await callTool('products.get', { section: 'inventory', station_id: stationId });
    const s = invRes.data.station;
    const rows = invRes.data.inventory || [];

    // Build NOAA year-by-year timeline bar chart SVG
    let timelineSvg = '';
    if (rows.length) {
      const years = rows.flatMap((r) => (r.segments || []).flatMap(([a, b]) => [Number(a.slice(0, 4)), Number(b.slice(0, 4))])).filter((y) => y >= 1850 && y <= 2026);
      const minYr = Math.min(...years, 2000);
      const maxYr = 2027;
      const L = 215,
        R = 795,
        rowH = 26;
      const H = 56 + rows.length * rowH;
      const mapYr = (str) => {
        const y = Number(str.slice(0, 4)) + (Number(str.slice(5, 7) || 1) - 1) / 12;
        return L + ((Math.max(minYr, Math.min(maxYr, y)) - minYr) / Math.max(1, maxYr - minYr)) * (R - L);
      };
      const yrStep = maxYr - minYr > 90 ? 15 : maxYr - minYr > 45 ? 10 : 5;
      let ticks = '';
      for (let y = Math.ceil(minYr / yrStep) * yrStep; y <= 2026; y += yrStep) {
        const px = (L + ((y - minYr) / Math.max(1, maxYr - minYr)) * (R - L)).toFixed(1);
        ticks += `<line x1="${px}" y1="30" x2="${px}" y2="${H - 22}" stroke="#e2e8f0"/><text x="${px}" y="${H - 7}" text-anchor="middle" font-size="10" fill="#334155">${y}</text>`;
      }
      const bars = rows
        .map((row, idx) => {
          const py = 36 + idx * rowH;
          const segRects = (row.segments || [])
            .map(([a, b]) => {
              const x0 = mapYr(a);
              const x1 = Math.max(x0 + 3, mapYr(b));
              return `<rect x="${x0.toFixed(1)}" y="${py}" width="${(x1 - x0).toFixed(1)}" height="14" rx="2" fill="#154992"><title>${esc(`${row.name}: ${a} to ${b}`)}</title></rect>`;
            })
            .join('');
          return `<text x="${L - 8}" y="${py + 11}" text-anchor="end" font-size="11" font-weight="600" fill="#1e293b">${esc(row.name)}</text><rect x="${L}" y="${py}" width="${R - L}" height="14" fill="#f1f5f9"/>${segRects}`;
        })
        .join('');
      timelineSvg = `<div class="chart-box u-s75"><svg viewBox="0 0 820 ${H}" role="img" aria-label="NOAA Data Inventory Timeline by Year"><rect width="820" height="${H}" fill="#fff" stroke="#ddd"/><text x="410" y="18" text-anchor="middle" font-size="12" font-weight="700" fill="#111">Historical Data Inventory Timeline (${minYr}–2026) — ${esc(s.station_id)} ${esc(s.name)}</text>${ticks}${bars}</svg></div>`;
    }

    return `
    ${renderStationHeader(s, 'Data Inventory', 'inventory')}
    <h2>Data Inventory — ${esc(s.station_id)} ${esc(s.name)}${s.state ? ', ' + esc(s.state) : ''}</h2>
    <p>Established: <strong>${esc(s.established || 'N/A')}</strong> · Present Installation: <strong>${esc(s.present_installation || 'N/A')}</strong> · Date Removed: <strong>${esc(s.removed || 'N/A')}</strong></p>
    ${timelineSvg}
    <div class="table-wrap">
      <table class="noaa-table">
        <thead><tr><th>Data Parameter / Product</th><th>First Record (GMT)</th><th>Latest Record (GMT)</th><th>Deployments</th></tr></thead>
        <tbody>
          ${
            rows.length
              ? rows.map((r) => `<tr><td><strong>${esc(r.name)}</strong></td><td>${esc(r.first)}</td><td>${esc(r.last)}</td><td>${(r.segments || []).length} period(s)</td></tr>`).join('')
              : `<tr><td colspan="4">${esc(NOAA_NO_DATA_MSG)}</td></tr>`
          }
        </tbody>
      </table>
    </div>
    ${renderProductsAvailableFooter(s, 'inventory')}`;
  }

  return renderStationHome(stationId);
}

/* ---------- 15. ASTRONOMICAL DATA, NEWS, PRODUCTS OVERVIEW & DEDICATED ABOUT/EDUCATION PAGES ---------- */
async function renderAstronomicalPage(stationId, query) {
  main.className = '';
  const cat = await ensureCatalog();
  const sid = stationId || query.station || '9414290';
  const year = Number(query.year || 2026);
  const month = Number(query.month || 11);
  const res = await callTool('products.get', { section: 'astronomical', station_id: sid, year, month });
  const d = res.data;
  const s = d.station;

  return `
  ${stationId ? renderStationHeader(s, '<a href="#/astronomical">Astronomical Data</a>', 'astronomical') : `<div class="crumb-bar"><a href="#/">Home</a> <span>/</span> <a href="#/products">Products</a> <span>/</span> <strong>Astronomical Data</strong></div>`}
  <div class="u-s47">
    <h1 class="u-s22">Astronomical Data — ${esc(s.name)} (${esc(s.station_id)}) · ${MONTH_ABBR[month - 1]} ${year}</h1>
    <form id="astro-form" class="u-s78">
      <select name="station" class="u-s79">
        ${cat.wl.map((w) => `<option value="${esc(w.station_id)}" ${w.station_id === s.station_id ? 'selected' : ''}>${esc(w.station_id)} ${esc(w.name)}, ${esc(w.state)}</option>`).join('')}
      </select>
      <select name="month">
        ${MONTH_ABBR.map((m, idx) => `<option value="${idx + 1}" ${idx + 1 === month ? 'selected' : ''}>${m}</option>`).join('')}
      </select>
      <select name="year">
        <option value="2025" ${year === 2025 ? 'selected' : ''}>2025</option>
        <option value="2026" ${year === 2026 ? 'selected' : ''}>2026</option>
      </select>
      <button type="submit" class="btn-primary">Update</button>
    </form>
  </div>
  <p class="muted">Coordinates: ${esc(s.lat_dmm)}, ${esc(s.lon_dmm)} · Local Standard/Daylight Time (LST/LDT)</p>

  <div class="well-box u-s75">
    <strong>Primary Lunar Phases (${MONTH_ABBR[month - 1]} ${year}):</strong>
    ${(d.phases || []).map((p) => `<span class="badge-pill u-s16">${esc(p.phase)}: ${esc(p.date)} ${esc(p.time)}</span>`).join(' ')}
  </div>

  <div class="table-wrap u-s42">
    <table class="noaa-table">
      <thead><tr><th>Date</th><th>Civil Twilight Begin</th><th>Sunrise</th><th>Sunset</th><th>Civil Twilight End</th><th>Moonrise</th><th>Moonset</th><th>Lunar Illumination</th></tr></thead>
      <tbody>
        ${(d.days || [])
          .map(
            (row) =>
              `<tr><td><strong>${esc(row.date)}</strong></td><td>${esc(row.civil_twilight_begin)}</td><td>${esc(row.sunrise)}</td><td>${esc(row.sunset)}</td><td>${esc(row.civil_twilight_end)}</td><td>${esc(row.moonrise)}</td><td>${esc(row.moonset)}</td><td>${row.illumination_pct}%</td></tr>`,
          )
          .join('')}
      </tbody>
    </table>
  </div>
  ${stationId ? renderProductsAvailableFooter(s, 'astronomical') : ''}`;
}

async function renderNewsPage(query) {
  main.className = '';
  const articleId = query.id ? Number(query.id) : undefined;
  const res = await callTool('products.get', { section: 'news', ...(articleId ? { article_id: articleId } : {}) });
  const single = res.data.article;
  const articles = res.data.articles || [];

  if (single) {
    return `
    <div class="crumb-bar"><a href="#/">Home</a> <span>/</span> <a href="#/news">News</a> <span>/</span> <strong>${esc(single.title)}</strong></div>
    <article class="doc-article">
      <h1>${esc(single.title)}</h1>
      <div class="muted u-s75">Published ${esc(single.date_display)} · Center for Operational Oceanographic Products and Services</div>
      ${single.image ? `<div class="home-news-photo-wrap u-s75"><img src="/assets/news/${esc(single.image)}" alt="${esc(single.title)}" /></div>` : ''}
      ${(single.paragraphs || []).map((p) => `<p>${esc(p)}</p>`).join('')}
      <p><a class="btn btn-primary" href="#/news">← Back to All CO-OPS News</a></p>
    </article>`;
  }

  return `
  <div class="crumb-bar"><a href="#/">Home</a> <span>/</span> <strong>News</strong></div>
  <h1>NOAA Tides &amp; Currents News (${articles.length} Articles)</h1>
  <div>
    ${articles
      .map(
        (art) => `
        <article class="news-list-card">
          <div>
            ${art.image ? `<a href="#/news?id=${art.article_id}"><img src="/assets/news/${esc(art.image)}" alt="${esc(art.title)}" /></a>` : '<div class="well-box">CO-OPS News</div>'}
          </div>
          <div>
            <h3 class="u-s56"><a href="#/news?id=${art.article_id}">${esc(art.title)}</a></h3>
            <div class="muted u-s52">${esc(art.date_display)}</div>
            <p class="u-s12">${esc(art.summary)}</p>
            <a class="btn btn-primary" href="#/news?id=${art.article_id}">Read More</a>
          </div>
        </article>`,
      )
      .join('')}
  </div>`;
}

async function renderOfficialDocPage(sectionKind, slug) {
  main.className = '';
  const res = await callTool('products.get', { section: 'page', slug });
  const pg = res.data;

  const sideLinks =
    sectionKind === 'about'
      ? [
          ['#/about', 'About CO-OPS', 'about_us'],
          ['#/about?page=navigation_services', 'Navigation Services', 'navigation_services'],
          ['#/about?page=coastal_hazards', 'Coastal Hazards', 'coastal_hazards'],
          ['#/about?page=mapping_and_charting', 'Mapping and Charting', 'mapping_and_charting'],
          ['#/about?page=strategic_plan', 'Strategic Plan', 'strategic_plan'],
          ['#/about?page=privacy', 'Privacy Policy', 'privacy'],
          ['#/about?page=disclaimers', 'Disclaimers', 'disclaimers'],
          ['#/about?page=contact', 'Contact Us', 'contact'],
        ]
      : sectionKind === 'education'
        ? [
            ['#/education?page=tac_videos', 'Educational Videos & Tutorials', 'tac_videos'],
            ['#/publications', 'CO-OPS Technical Publications', 'pub'],
            ['#/education?page=glossary', 'Tide & Current Glossary', 'glossary'],
            ['#/education?page=faq', 'Frequently Asked Questions', 'faq'],
            ['#/education?page=web_services_info', 'Data Retrieval & Web Services', 'web_services_info'],
            ['#/education?page=water_level_info', 'Tides & Water Levels Guide', 'water_level_info'],
            ['#/education?page=currents_info', 'Tidal Currents Guide', 'currents_info'],
            ['#/education?page=ports_info', 'PORTS® Overview', 'ports_info'],
            ['#/education?page=sea_level_info', 'Sea Level & Flooding Guide', 'sea_level_info'],
            ['#/education?page=met_info', 'Meteorological Data Guide', 'met_info'],
            ['#/education?page=forecast_info', 'OFS Forecast Models Guide', 'forecast_info'],
          ]
        : [
            ['#/products', 'All Tides & Currents Products', 'products'],
            ['#/stations', 'Water Levels', 'stations'],
            ['#/1min', '1-Minute Water Level Data', '1min_water_levels'],
            ['#/tide-predictions', 'NOAA Tide Predictions', 'tp'],
            ['#/historic-tide-tables', 'Historic Tide Tables', 'historic_tide_tables'],
            ['#/currents', 'NOAA Current Predictions', 'cp'],
            ['#/currents/active-historic', 'Active & Historic Current Stations', 'cph'],
            ['#/astronomical', 'Astronomical Data', 'astro'],
          ];

  return `
  <div class="crumb-bar"><a href="#/">Home</a> <span>/</span> <strong>${esc(pg.title)}</strong></div>
  <div class="dir-layout u-s34">
    <aside class="dir-sidebar">
      <span class="side-head">${esc(sectionKind.toUpperCase())}</span>
      ${sideLinks.map(([href, lbl, k]) => `<a href="${esc(href)}">${k === slug ? `<strong>${esc(lbl)}</strong>` : esc(lbl)}</a>`).join('')}
    </aside>
    <article class="doc-article">
      <h1 class="u-s56">${esc(pg.title)}</h1>
      ${(pg.paragraphs || []).map((p) => `<p>${esc(p)}</p>`).join('')}
      ${(pg.sections || [])
        .map(
          (sec) => `
          <section class="doc-section">
            <h3>${esc(sec.heading)}</h3>
            ${(sec.paragraphs || []).map((p) => `<p>${esc(p)}</p>`).join('')}
          </section>`,
        )
        .join('')}
      ${
        slug === 'historic_tide_tables'
          ? `<p><a class="btn btn-primary" href="#/station/9414290/predictions?view=annual">Open 2026 Annual Published Tide Table (9414290 San Francisco) →</a></p>`
          : slug === '1min_water_levels'
            ? `<p><a class="btn btn-primary" href="#/stations">Open 6-Minute &amp; Hourly Water Levels Directory →</a></p>`
            : ''
      }
    </article>
  </div>`;
}

async function renderProductsOverviewPage() {
  main.className = '';
  const cat = await ensureCatalog();
  const totalCp = cat.cpStates.reduce((a, x) => a + x.count, 0);
  return `
  <div class="crumb-bar"><a href="#/">Home</a> <span>/</span> <strong>Data and Products</strong></div>
  <div class="dir-layout u-s100">
    <aside class="dir-sidebar">
      <span class="side-head">TIDES / WATER LEVELS</span>
      <a href="#/stations">Water Levels (${cat.counts.active_water_levels} Active / ${cat.counts.total_water_levels} Total)</a>
      <a href="#/1min">1-Minute Water Level Data</a>
      <a href="#/tide-predictions">NOAA Tide Predictions (${cat.counts.tide_predictions})</a>
      <a href="#/historic-tide-tables">Historic Tide Tables</a>
      <a href="#/station/9414290/harcon">Harmonic Constituents</a>
      <a href="#/station/9414290/datums">Datums</a>
      <a href="#/station/9414290/benchmarks">Bench Mark Sheets</a>
      <a href="#/station/9414290/reports">Reports</a>
      <a href="#/astronomical">Astronomical Data</a>
      <span class="side-head">CURRENTS</span>
      <a href="#/currents">NOAA Current Predictions (${totalCp})</a>
      <a href="#/currents/active-historic">Active &amp; Historic Current Stations</a>
      <span class="side-head">FLOODING &amp; SEA LEVEL</span>
      <a href="#/inundation">Coastal Inundation Dashboard</a>
      <a href="#/htf-monthly">Monthly High Tide Flooding Outlook</a>
      <a href="#/htf-annual">Annual High Tide Flooding Outlook</a>
      <a href="#/inundation-analysis">Inundation Analysis</a>
      <a href="#/sltrends">Sea Level Trends</a>
      <a href="#/station/9414290/extremes">Extreme Water Levels</a>
      <span class="side-head">PORTS, OFS &amp; TOOLS</span>
      <a href="#/ports">PORTS® (${cat.counts.ports_systems})</a>
      <a href="#/models">Operational Forecast Systems (${cat.counts.ofs_systems})</a>
      <a href="#/map">Tides &amp; Currents Map</a>
      <a href="#/all-stations">All Stations</a>
      <a href="#/publications">Publications</a>
      <a href="#/favorites">Favorite Stations</a>
    </aside>
    <div>
      <h1 class="u-s56">Tides &amp; Currents Products</h1>
      <p>NOAA's Center for Operational Oceanographic Products and Services (CO-OPS) collects, analyzes, and distributes observations and predictions of water levels, tidal currents, meteorology, and coastal inundation across the United States and its territories.</p>
      <h3>Tides &amp; Water Levels</h3>
      <p><strong><a href="#/stations">Water Levels (${cat.counts.active_water_levels} Active &amp; ${cat.counts.historic_water_levels} Historic Stations)</a>:</strong> Six-minute and hourly water-level heights referenced to MLLW, MHHW, MSL, STND, and NAVD88 across coastal and Great Lakes gauges, plus <a href="#/1min">1-Minute Water Level Data</a>.</p>
      <p><strong><a href="#/tide-predictions">NOAA Tide Predictions (${cat.counts.tide_predictions} Nationwide Stations)</a> &amp; <a href="#/historic-tide-tables">Historic Tide Tables</a>:</strong> High/low and sub-hourly astronomical predictions, monthly calendar grids, and annual published tide tables across every U.S. coastal state and island territory.</p>
      <p><strong><a href="#/station/9414290/datums">Datums</a>, <a href="#/station/9414290/harcon">Harmonic Constituents</a>, <a href="#/station/9414290/benchmarks">Bench Mark Sheets</a> &amp; <a href="#/astronomical">Astronomical Data</a>:</strong> Accepted and superseded tidal datum epochs (including HAT, LAT, and extreme observed tides), 37 harmonic constituents, monument descriptions, and sunrise/sunset/lunar phase tables.</p>
      <h3>Tidal Currents</h3>
      <p><strong><a href="#/currents">NOAA Current Predictions (${totalCp} Nationwide Station-Bins)</a> &amp; <a href="#/currents/active-historic">Active and Historic Current Stations</a>:</strong> Flood, slack, and ebb velocity curves and tables for every sensor depth bin across all 24 coastal state groups (including all 334 California bins).</p>
      <h3>Sea Level &amp; Coastal Flooding</h3>
      <p><strong><a href="#/inundation">Coastal Inundation Dashboard</a>, <a href="#/htf-monthly">Monthly High Tide Flooding Outlook</a>, <a href="#/htf-annual">Annual High Tide Flooding Outlook</a>, <a href="#/inundation-analysis">Inundation Analysis</a>, <a href="#/sltrends">Sea Level Trends</a> &amp; <a href="#/station/9414290/extremes">Extreme Water Levels</a>:</strong> Six-tab flood monitoring, monthly and annual projections, custom threshold exceedance duration analysis, historical monthly MSL series, and GEV exceedance probabilities.</p>
      <h3>PORTS®, Operational Forecast Systems &amp; Station Tools</h3>
      <p><strong><a href="#/ports">PORTS® (${cat.counts.ports_systems} Programs)</a>, <a href="#/models">Operational Forecast Systems (${cat.counts.ofs_systems} Models)</a>, <a href="#/map">Tides &amp; Currents Map</a> &amp; <a href="#/all-stations">All Stations</a>:</strong> Real-time harbor dashboards, 3D estuarine forecast guidance plots, nationwide station map, and <a href="#/publications">CO-OPS Technical Publications</a>.</p>
    </div>
  </div>`;
}

/* ---------- Photo Gallery Lightbox & Indexed Photo Shard Loader ---------- */
let photoPackIndex = null;
const photoPackBuffers = new Map();
const photoResolvedUrls = new Map();

async function ensureStationPhotoUrls(filenames) {
  const names = (filenames || []).filter(Boolean);
  if (!names.length) return {};
  if (!photoPackIndex) {
    try {
      const r = await fetch('/assets/photo_packs/index.json');
      photoPackIndex = r.ok ? await r.json() : {};
    } catch {
      photoPackIndex = {};
    }
  }
  const out = {};
  for (const fn of names) {
    if (photoResolvedUrls.has(fn)) {
      out[fn] = photoResolvedUrls.get(fn);
      continue;
    }
    const meta = photoPackIndex[fn];
    if (!meta || meta[3] === 1) {
      const direct = `/assets/photos/${fn}`;
      photoResolvedUrls.set(fn, direct);
      out[fn] = direct;
      continue;
    }
    const [shard, offset, length] = meta;
    let packBuf = photoPackBuffers.get(shard);
    if (!packBuf) {
      try {
        const pr = await fetch(`/assets/photo_packs/pack_${shard}.bin`);
        packBuf = pr.ok ? await pr.arrayBuffer() : null;
        if (packBuf) photoPackBuffers.set(shard, packBuf);
      } catch {
        packBuf = null;
      }
    }
    if (packBuf && offset + length <= packBuf.byteLength) {
      const blobUrl = URL.createObjectURL(new Blob([packBuf.slice(offset, offset + length)], { type: 'image/jpeg' }));
      photoResolvedUrls.set(fn, blobUrl);
      out[fn] = blobUrl;
    } else {
      out[fn] = `/assets/photos/${fn}`;
    }
  }
  return out;
}

async function openPhotoModal(photosCsv, title, startIdx = 0) {
  const list = photosCsv.split(',').filter(Boolean);
  if (!list.length) return;
  const resolved = await ensureStationPhotoUrls(list);
  const idx = Math.max(0, Math.min(startIdx, list.length - 1));
  modalEl.hidden = false;
  modalEl.innerHTML = `
    <div class="modal-card" role="dialog" aria-label="Station photographs">
      <div class="u-s101">
        <strong>${esc(title)} — NOAA Station Photograph ${idx + 1} of ${list.length}</strong>
        <button type="button" data-action="close-modal">✕ Close</button>
      </div>
      <img src="${esc(resolved[list[idx]] || `/assets/photos/${list[idx]}`)}" alt="${esc(title)} photo ${idx + 1}" />
      <div class="modal-thumbs">
        ${list
          .map(
            (fn, i) =>
              `<img src="${esc(resolved[fn] || `/assets/photos/${fn}`)}" alt="Thumbnail ${i + 1}" class="${i === idx ? 'active' : ''}" data-action="switch-photo" data-photos="${esc(photosCsv)}" data-title="${esc(title)}" data-idx="${i}" />`,
          )
          .join('')}
      </div>
    </div>`;
}

/* ---------- Interactive Chart Cursor ---------- */
function bindInteractiveChart() {
  const svg = $('[data-interactive-svg="1"]');
  if (!svg || !currentPlotPoints.length) return;
  let curIdx = currentPlotPoints.length - 1;
  const cursor = $('#chart-cursor');
  const out = $('#chart-readout');
  if (!cursor || !out) return;
  const minX = Math.min(...currentPlotPoints.map((p) => p.x));
  const maxX = Math.max(...currentPlotPoints.map((p) => p.x)) || minX + 1;

  const showAt = (i) => {
    curIdx = Math.max(0, Math.min(i, currentPlotPoints.length - 1));
    const pt = currentPlotPoints[curIdx];
    const px = 58 + ((pt.x - minX) / Math.max(1, maxX - minX)) * (795 - 58);
    cursor.setAttribute('x1', px.toFixed(1));
    cursor.setAttribute('x2', px.toFixed(1));
    cursor.setAttribute('visibility', 'visible');
    out.textContent = `${pt.timestamp} · Predicted: ${pt.predicted ?? '—'} · Observed: ${pt.observed ?? '—'} · Residual: ${pt.residual ?? '—'} (${pt.quality})`;
  };

  svg.addEventListener('mousemove', (ev) => {
    const rect = svg.getBoundingClientRect();
    const frac = Math.max(0, Math.min(1, (((ev.clientX - rect.left) / rect.width) * 820 - 58) / (795 - 58)));
    const targetX = minX + frac * (maxX - minX);
    let best = 0,
      bestDist = Infinity;
    for (let i = 0; i < currentPlotPoints.length; i++) {
      const d = Math.abs(currentPlotPoints[i].x - targetX);
      if (d < bestDist) {
        bestDist = d;
        best = i;
      }
    }
    showAt(best);
  });
  svg.addEventListener('keydown', (ev) => {
    if (ev.key === 'ArrowRight') {
      ev.preventDefault();
      showAt(curIdx + 1);
    } else if (ev.key === 'ArrowLeft') {
      ev.preventDefault();
      showAt(curIdx - 1);
    }
  });
}

/* ---------- Main Router ---------- */
let rendering = false;
let lastScrollKey = '';
async function renderApp() {
  if (rendering) {
    rerenderQueued = true;
    return;
  }
  rendering = true;
  main.setAttribute('inert', '');
  try {
    do {
      rerenderQueued = false;
      chartSeq = 0;
      const { path, query, full } = parseRoute();
      syncHeaderActiveNav(path);
      let html = '';

      if (path === '/' || path === '') {
        html = await renderHomePage();
      } else if (path === '/map') {
        html = await renderTidesCurrentsMapPage(query);
      } else if (path === '/stations') {
        html = await renderStationsDirectory(query, false);
      } else if (path === '/all-stations') {
        html = await renderStationsDirectory(query, true);
      } else if (path === '/tide-predictions') {
        html = await renderTidePredictionsDirectory(query);
      } else if (path === '/historic-tide-tables') {
        html = await renderOfficialDocPage('products', 'historic_tide_tables');
      } else if (path === '/1min') {
        html = await renderOfficialDocPage('products', '1min_water_levels');
      } else if (path === '/currents') {
        html = await renderCurrentsDirectory(query, false);
      } else if (path === '/currents/active-historic') {
        html = await renderCurrentsDirectory(query, true);
      } else if (path === '/currents/predictions') {
        html = await renderCurrentPredictionsPage(query);
      } else if (path === '/ports') {
        html = await renderPortsPage({ code: query.code || '', query });
      } else if (path.startsWith('/ports/')) {
        html = await renderPortsPage({ code: decodeURIComponent(path.split('/')[2] || ''), query });
      } else if (path === '/models') {
        html = await renderOfsPage({ code: query.code || '' });
      } else if (path.startsWith('/ofs/')) {
        html = await renderOfsPage({ code: decodeURIComponent(path.split('/')[2] || '') });
      } else if (path === '/inundation') {
        html = await renderCoastalInundationDashboard('', query);
      } else if (path === '/htf-monthly') {
        html = await renderMonthlyHtfPage('', query);
      } else if (path === '/htf-annual') {
        html = await renderAnnualHtfPage('', query);
      } else if (path === '/inundation-analysis') {
        html = await renderInundationAnalysisPage('', query);
      } else if (path === '/sltrends') {
        html = await renderSeaLevelTrendsPage('', query);
      } else if (path === '/astronomical') {
        html = await renderAstronomicalPage('', query);
      } else if (path === '/publications') {
        html = await renderOfficialDocPage('education', 'pub');
      } else if (path === '/favorites') {
        html = await renderFavoritesPage();
      } else if (path === '/products') {
        html = await renderProductsOverviewPage();
      } else if (path === '/news') {
        html = await renderNewsPage(query);
      } else if (path === '/about') {
        html = await renderOfficialDocPage('about', query.page || 'about_us');
      } else if (path === '/education') {
        html = await renderOfficialDocPage('education', query.page || 'tac_videos');
      } else if (path.startsWith('/station/')) {
        const parts = path.split('/').filter(Boolean);
        const sid = decodeURIComponent(parts[1] || '9414290');
        const prod = parts[2] || '';
        if (!prod) html = await renderStationHome(sid);
        else if (prod === 'water-levels') html = await renderWaterLevelsPage(sid, query);
        else if (prod === 'predictions') html = await renderStationPredictionsPage(sid, query);
        else html = await renderStationProductPage(sid, prod, query);
      } else {
        html = await renderHomePage();
      }

      if (html) {
        const scrollKey = `${path}::${query.view || ''}::${query.tab || ''}`;
        const shouldResetScroll = scrollKey !== lastScrollKey;
        lastScrollKey = scrollKey;
        if (shouldResetScroll) uiState.showNearby = false;
        main.innerHTML = html;
        main.dataset.version = `${version.epoch}.${version.revision}`;
        main.dataset.route = full;
        bindInteractiveChart();
        if (query.area) {
          const target = document.getElementById('area-' + query.area.replace(/[^a-zA-Z0-9]+/g, '-'));
          if (target) target.scrollIntoView({ block: 'start' });
        } else if (shouldResetScroll) {
          window.scrollTo(0, 0);
        }
      }
    } while (rerenderQueued);
  } catch (err) {
    toast(err.message || String(err), true);
    main.dataset.version = `${version.epoch}.${version.revision}`;
  } finally {
    rendering = false;
    if (!navigatingHash) main.removeAttribute('inert');
  }
}

/* ---------- Sync Month/Day/Year Date <select> Triplets ---------- */
function syncDateGroupHiddenInput(targetName) {
  const grp = document.querySelector(`[data-date-group="${CSS.escape(targetName)}"]`);
  if (!grp) return;
  const yr = grp.querySelector('[data-date-part="year"]')?.value || '2026';
  const mo = grp.querySelector('[data-date-part="month"]')?.value || '11';
  let dy = Number(grp.querySelector('[data-date-part="day"]')?.value || '18');
  const maxDay = new Date(Date.UTC(Number(yr), Number(mo), 0)).getUTCDate();
  if (dy > maxDay) {
    dy = maxDay;
    grp.querySelector('[data-date-part="day"]').value = String(dy).padStart(2, '0');
  }
  const hidden = grp.querySelector(`input[type="hidden"][name="${CSS.escape(targetName)}"]`);
  if (hidden) hidden.value = `${yr}-${mo}-${String(dy).padStart(2, '0')}`;
}

/* ---------- Event Delegation ---------- */
document.addEventListener('click', async (ev) => {
  const btn = ev.target.closest('[data-action], [data-scroll], #mobile-menu-btn');
  if ($('#search-suggest') && !ev.target.closest('#header-search-form')) {
    $('#search-suggest').hidden = true;
  }
  if (openChartMenuId && !ev.target.closest('.chart-menu-wrap')) {
    openChartMenuId = '';
    for (const pop of $$('.chart-menu-pop')) pop.hidden = true;
  }
  if (!btn) {
    const link = ev.target.closest('a[href^="#/"]');
    if (link && link.getAttribute('href') !== location.hash) {
      navigatingHash = true;
      main.setAttribute('inert', '');
    }
    return;
  }

  if (btn.id === 'mobile-menu-btn') {
    $('#site-nav').classList.toggle('open');
    return;
  }

  if (btn.dataset.scroll) {
    ev.preventDefault();
    document.getElementById(btn.dataset.scroll)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    return;
  }

  const action = btn.dataset.action;
  if (action === 'toggle-chart-menu') {
    const cid = btn.dataset.chartId;
    openChartMenuId = openChartMenuId === cid ? '' : cid;
    for (const box of $$('[data-chart-box]')) {
      const pop = box.querySelector('.chart-menu-pop');
      if (pop) pop.hidden = box.dataset.chartBox !== openChartMenuId;
    }
    return;
  }
  if (action === 'download-chart-svg') {
    const svgEl = document.getElementById('svg-' + btn.dataset.chartId);
    if (svgEl) {
      download(`NOAA_${btn.dataset.chartId}.svg`, 'image/svg+xml', svgEl.outerHTML);
      toast('Downloaded chart SVG image');
    }
    openChartMenuId = '';
    return;
  }
  if (action === 'print-chart') {
    openChartMenuId = '';
    for (const pop of $$('.chart-menu-pop')) pop.hidden = true;
    toast('Prepared chart view for printing');
    return;
  }
  if (action === 'cycle-cal-preset') {
    const targetName = btn.dataset.target;
    const grp = document.querySelector(`[data-date-group="${CSS.escape(targetName)}"]`);
    if (grp) {
      const hidden = grp.querySelector(`input[type="hidden"][name="${CSS.escape(targetName)}"]`);
      const presets = ['2026-11-18', '2026-11-15', '2026-11-01', '2025-06-10', '2025-01-01'];
      const next = presets[(presets.indexOf(hidden.value) + 1) % presets.length];
      const [y, m, d] = next.split('-');
      grp.querySelector('[data-date-part="year"]').value = y;
      grp.querySelector('[data-date-part="month"]').value = m;
      grp.querySelector('[data-date-part="day"]').value = d;
      hidden.value = next;
    }
    return;
  }

  main.setAttribute('inert', '');
  try {
    if (action === 'dismiss-alert') {
      alertDismissed = true;
      await renderApp();
    } else if (action === 'open-photos') {
      await openPhotoModal(btn.dataset.photos, btn.dataset.title, 0);
    } else if (action === 'switch-photo') {
      await openPhotoModal(btn.dataset.photos, btn.dataset.title, Number(btn.dataset.idx));
    } else if (action === 'close-modal') {
      modalEl.hidden = true;
    } else if (action === 'map-layer') {
      const { query } = parseRoute();
      query.layer = btn.dataset.layer;
      goHash(`map?${new URLSearchParams(query)}`);
    } else if (action === 'inund-tab') {
      uiState.inundationTab = btn.dataset.tab;
      goHash(`station/${btn.dataset.station}/inundation?tab=${encodeURIComponent(btn.dataset.tab)}`);
    } else if (action === 'slt-tab') {
      uiState.sltTab = btn.dataset.tab;
      goHash(`station/${btn.dataset.station}/sltrends?tab=${encodeURIComponent(btn.dataset.tab)}`);
    } else if (action === 'htf-month') {
      goHash(`station/${btn.dataset.station}/htf-monthly?month=${encodeURIComponent(btn.dataset.month)}`);
    } else if (action === 'toggle-fav') {
      const sid = btn.dataset.station;
      if (favoriteIds.has(sid)) {
        await callTool('favorite.remove', { station_id: sid }, true);
        toast(`Removed ${sid} from Favorite Stations`);
      } else {
        await callTool('favorite.add', { station_id: sid }, true);
        toast(`Added ${sid} to Favorite Stations`);
      }
      if (catalogCache) {
        for (const s of catalogCache.wl) s.is_favorite = favoriteIds.has(s.station_id);
      }
      await renderApp();
    } else if (action === 'remove-fav') {
      await callTool('favorite.remove', { station_id: btn.dataset.station }, true);
      toast(`Removed ${btn.dataset.station} from Favorite Stations`);
      await renderApp();
    } else if (action === 'set-units') {
      await callTool('preferences.update', { units: btn.dataset.units }, true);
      const { path, query } = parseRoute();
      if (query.units) {
        query.units = btn.dataset.units;
        goHash(`${path}?${new URLSearchParams(query)}`);
      } else {
        await renderApp();
      }
    } else if (action === 'toggle-refresh') {
      await callTool('preferences.update', { auto_refresh: !account.auto_refresh }, true);
      toast(account.auto_refresh ? 'Live observation auto-refresh enabled' : 'Turned off observation auto-refresh');
      await renderApp();
    } else if (action === 'toggle-nearby') {
      uiState.showNearby = !uiState.showNearby;
      await renderApp();
    } else if (action === 'stations-mode') {
      uiState.stationsHistoricMode = btn.dataset.mode === 'historic';
      await renderApp();
    } else if (action === 'stations-sort') {
      uiState.stationsSort = btn.dataset.sort;
      await renderApp();
    } else if (action === 'toggle-wl-listing') {
      uiState.wlShowListing = !uiState.wlShowListing;
      await renderApp();
    } else if (action === 'wl-data-only') {
      uiState.wlShowListing = true;
      await renderApp();
      $('#wl-data-listing')?.scrollIntoView({ block: 'start' });
    } else if (action === 'wl-interval') {
      const f = $('#wl-options-form');
      const fd = new FormData(f);
      const nextInt = btn.dataset.interval;
      fd.set('interval', nextInt);
      if (nextInt === 'monthly') fd.set('from', '2025-01-01');
      else if (nextInt === 'daily' && fd.get('from') === fd.get('to')) fd.set('from', shiftIsoDate(fd.get('to'), -14));
      const sid = fd.get('station_id');
      fd.delete('station_id');
      goHash(`station/${sid}/water-levels?${new URLSearchParams(fd)}`);
    } else if (action === 'wl-shift') {
      const f = $('#wl-options-form');
      const fd = new FormData(f);
      const d = Number(btn.dataset.days);
      fd.set('from', shiftIsoDate(fd.get('from'), d));
      fd.set('to', shiftIsoDate(fd.get('to'), d));
      const sid = fd.get('station_id');
      fd.delete('station_id');
      goHash(`station/${sid}/water-levels?${new URLSearchParams(fd)}`);
    } else if (action === 'wl-export') {
      const f = $('#wl-options-form');
      const fd = new FormData(f);
      const fmt = btn.dataset.fmt;
      const r = await callTool('water_levels.query', {
        station_id: fd.get('station_id'),
        range_start: fd.get('from'),
        range_end: fd.get('to'),
        interval: fd.get('interval'),
        datum: fd.get('datum'),
        units: fd.get('units'),
        time_zone: fd.get('tz'),
        format: fmt,
      });
      const mime = fmt === 'xml' ? 'application/xml' : fmt === 'csv' ? 'text/csv' : 'text/plain';
      download(`CO-OPS_${fd.get('station_id')}_wl.${fmt}`, mime, r.export_text);
      toast(`Downloaded CO-OPS_${fd.get('station_id')}_wl.${fmt}`);
    } else if (action === 'tp-shift') {
      const f = $('#tp-options-form');
      const fd = new FormData(f);
      const d = Number(btn.dataset.days);
      fd.set('from', shiftIsoDate(fd.get('from'), d));
      fd.set('to', shiftIsoDate(fd.get('to'), d));
      const sid = fd.get('station_id');
      fd.delete('station_id');
      goHash(`station/${sid}/predictions?${new URLSearchParams(fd)}`);
    } else if (action === 'tp-view') {
      const f = $('#tp-options-form');
      const fd = new FormData(f);
      fd.set('view', btn.dataset.view);
      const sid = fd.get('station_id');
      fd.delete('station_id');
      goHash(`station/${sid}/predictions?${new URLSearchParams(fd)}`);
    } else if (action === 'tp-data-only') {
      $('#tp-data-listing-wrap')?.scrollIntoView({ block: 'start' });
    } else if (action === 'tp-export') {
      const f = $('#tp-options-form');
      const fd = new FormData(f);
      const fmt = btn.dataset.fmt;
      const view = btn.dataset.view || fd.get('view') || 'daily';
      const tval = fd.get('tval');
      const r = await callTool('tide_predictions.query', {
        station_id: fd.get('station_id'),
        range_start: fd.get('from'),
        range_end: fd.get('to'),
        interval: fd.get('interval'),
        datum: fd.get('datum'),
        units: fd.get('units'),
        time_zone: fd.get('tz'),
        clock_format: fd.get('clock'),
        view_mode: view,
        ...(tval !== '' ? { threshold_direction: fd.get('tdir'), threshold_value: Number(tval) } : {}),
        format: fmt,
      });
      download(`CO-OPS_${fd.get('station_id')}_tide_pred.${fmt}`, fmt === 'xml' ? 'application/xml' : 'text/plain', r.export_text);
      toast(`Downloaded CO-OPS_${fd.get('station_id')}_tide_pred.${fmt}`);
    } else if (action === 'cp-shift') {
      const f = $('#cp-options-form');
      const fd = new FormData(f);
      fd.set('from', shiftIsoDate(fd.get('from'), Number(btn.dataset.days)));
      goHash(`currents/predictions?${new URLSearchParams(fd)}`);
    } else if (action === 'cp-tab') {
      ev.preventDefault();
      uiState.cpAnnualTab = btn.dataset.tab === 'annual';
      await renderApp();
    } else if (action === 'cp-export') {
      ev.preventDefault();
      const f = $('#cp-options-form');
      const fd = new FormData(f);
      const fmt = btn.dataset.fmt;
      const tval = fd.get('tval');
      const r = await callTool('currents.query', {
        id: fd.get('id'),
        begin_date: fd.get('from'),
        range_hours: Number(fd.get('range')),
        interval: fd.get('interval'),
        units: fd.get('units'),
        time_zone: fd.get('tz'),
        clock_format: fd.get('clock'),
        ...(tval !== '' ? { threshold_direction: fd.get('tdir'), threshold_value: Number(tval) } : {}),
        format: fmt,
      });
      const mime = fmt === 'xml' ? 'application/xml' : fmt === 'csv' ? 'text/csv' : 'text/plain';
      download(`CO-OPS_${fd.get('id')}_currents.${fmt}`, mime, r.export_text);
      toast(`Downloaded CO-OPS_${fd.get('id')}_currents.${fmt}`);
    } else if (action === 'fav-tab') {
      uiState.favTab = btn.dataset.tab;
      await renderApp();
    } else if (action === 'harcon-phase') {
      uiState.harconPhase = btn.dataset.phase;
      await renderApp();
    } else if (action === 'datums-epoch') {
      uiState.datumsEpoch = btn.dataset.epoch;
      await renderApp();
    } else if (action === 'met-export') {
      const f = $('#met-options-form');
      const fd = new FormData(f);
      const r = await callTool('meteorology.query', {
        station_id: fd.get('station_id'),
        range_start: fd.get('from'),
        range_end: fd.get('to'),
        interval: fd.get('interval'),
        units: fd.get('units'),
        time_zone: fd.get('tz'),
        format: 'csv',
      });
      download(`CO-OPS_${fd.get('station_id')}_met.csv`, 'text/csv', r.export_text);
      toast(`Downloaded CO-OPS_${fd.get('station_id')}_met.csv`);
    } else if (action === 'reports-download') {
      const r = await callTool('water_levels.query', {
        station_id: btn.dataset.station,
        range_start: '2025-01-01',
        range_end: '2026-11-18',
        interval: 'monthly',
        format: 'csv',
      });
      download(`CO-OPS_${btn.dataset.station}_monthly_report.csv`, 'text/csv', r.export_text);
    }
  } catch (err) {
    toast(err.message || String(err), true);
  } finally {
    if (!rendering && !navigatingHash) main.removeAttribute('inert');
  }
});

document.addEventListener('change', async (ev) => {
  const t = ev.target;
  if (t.dataset.datePart) {
    syncDateGroupHiddenInput(t.dataset.target);
    return;
  }
  if (t.id === 'toggle-residual') {
    uiState.wlShowResidual = t.checked;
    await renderApp();
  } else if (t.id === 'mobile-area-select') {
    if (t.value) {
      document.getElementById(t.value)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  } else if (t.id === 'datums-ref-select') {
    uiState.datumsRef = t.value;
    await renderApp();
  } else if (t.id === 'ports-filter-select') {
    uiState.portsFilter = t.value;
    const sid = t.dataset.stationId;
    const code = t.dataset.portsCode;
    if (sid) goHash(`station/${sid}/ports?filter=${encodeURIComponent(t.value)}`);
    else goHash(`ports/${code}?filter=${encodeURIComponent(t.value)}`);
  } else if (t.id === 'ports-show-select') {
    uiState.portsShowMode = t.value;
    await renderApp();
  } else if (t.id === 'inund-station-select') {
    goHash(`station/${t.value}/inundation?tab=${encodeURIComponent(uiState.inundationTab)}`);
  }
});

let suggestTimer = null;
document.addEventListener('input', async (ev) => {
  if (ev.target.id === 'stations-filter-input') {
    uiState.stationsFilter = ev.target.value;
    const pool = uiState.stationsHistoricMode ? await ensureActiveAndHistoricWl() : (await ensureCatalog()).wl;
    const q = ev.target.value.trim().toLowerCase();
    const matches = pool.filter((s) => !q || `${s.station_id} ${s.name} ${s.state} ${s.area} ${s.search_tags || ''}`.toLowerCase().includes(q));
    const box = $('#stations-results');
    if (box) {
      box.innerHTML = matches.length
        ? `<section class="area-section"><div class="area-grid">${matches
            .slice(0, 600)
            .map(
              (s) =>
                `<a href="#/station/${esc(s.station_id)}">${esc(s.station_id)} ${esc(s.name)}${s.state ? ', ' + esc(s.state) : ''}${s.status === 'historic' ? ' (H)' : ''}</a>`,
            )
            .join('')}</div></section>`
        : `<div class="well-box">${esc(NOAA_NO_DATA_MSG)}</div>`;
    }
  } else if (ev.target.id === 'header-search-input') {
    const q = ev.target.value.trim();
    const box = $('#search-suggest');
    if (!q) {
      box.hidden = true;
      return;
    }
    clearTimeout(suggestTimer);
    suggestTimer = setTimeout(async () => {
      try {
        const res = await callTool('stations.search', { query: q, catalog: 'all', limit: 14 });
        if (!res.stations.length) {
          box.hidden = true;
          return;
        }
        box.innerHTML = res.stations
          .map((s) => {
            const href =
              s.catalog === 'currents'
                ? `#/currents/predictions?id=${encodeURIComponent(s.station_id)}`
                : s.catalog === 'tide_predictions'
                  ? `#/station/${encodeURIComponent(s.station_id)}/predictions`
                  : `#/station/${encodeURIComponent(s.station_id)}`;
            const tag =
              s.catalog === 'currents'
                ? `Current Bin ${s.bin || ''}`
                : s.catalog === 'tide_predictions'
                  ? 'Tide Pred'
                  : s.status === 'historic'
                    ? 'Historic WL'
                    : 'Water Levels';
            const distTxt = s.distance_km != null ? ` · ${s.distance_km} km` : '';
            return `<a href="${esc(href)}"><span>${esc(s.station_id)} ${esc(s.name)}${s.state ? ', ' + esc(s.state) : ''}${esc(distTxt)}</span><small class="u-s102">${esc(tag)}</small></a>`;
          })
          .join('');
        box.hidden = false;
      } catch {
        box.hidden = true;
      }
    }, 110);
  }
});

document.addEventListener('submit', async (ev) => {
  ev.preventDefault();
  const f = ev.target;
  toast('');
  main.setAttribute('inert', '');
  try {
    if (f.id === 'header-search-form' || f.id === 'home-search-form') {
      const fd = new FormData(f);
      const q = String(fd.get('q') || '').trim();
      $('#search-suggest').hidden = true;
      if (!q) {
        goHash('all-stations');
        return;
      }
      const res = await callTool('stations.search', { query: q, catalog: 'all', limit: 20 });
      const exact = res.stations.find(
        (s) => s.station_id.toLowerCase() === q.toLowerCase() || String(s.base_station_id || '').toLowerCase() === q.toLowerCase(),
      );
      const single = exact || (res.stations.length === 1 ? res.stations[0] : null);
      if (single) {
        if (single.catalog === 'currents') return goHash(`currents/predictions?id=${encodeURIComponent(single.station_id)}`);
        if (single.catalog === 'tide_predictions') return goHash(`station/${encodeURIComponent(single.station_id)}/predictions`);
        return goHash(`station/${encodeURIComponent(single.station_id)}`);
      }
      goHash(`all-stations?q=${encodeURIComponent(q)}`);
    } else if (f.id === 'map-filter-form') {
      const fd = new FormData(f);
      goHash(`map?${new URLSearchParams(fd)}`);
    } else if (f.id === 'all-stations-form') {
      const fd = new FormData(f);
      goHash(`all-stations?${new URLSearchParams(fd)}`);
    } else if (f.id === 'wl-options-form') {
      const fd = new FormData(f);
      const sid = fd.get('station_id');
      await callTool('water_levels.query', {
        station_id: sid,
        range_start: fd.get('from'),
        range_end: fd.get('to'),
        interval: fd.get('interval'),
        datum: fd.get('datum'),
        units: fd.get('units'),
        time_zone: fd.get('tz'),
      });
      fd.delete('station_id');
      goHash(`station/${sid}/water-levels?${new URLSearchParams(fd)}`);
    } else if (f.id === 'tp-options-form') {
      const fd = new FormData(f);
      const sid = fd.get('station_id');
      const tval = fd.get('tval');
      await callTool('tide_predictions.query', {
        station_id: sid,
        range_start: fd.get('from'),
        range_end: fd.get('to'),
        interval: fd.get('interval'),
        datum: fd.get('datum'),
        units: fd.get('units'),
        time_zone: fd.get('tz'),
        clock_format: fd.get('clock'),
        ...(tval !== '' ? { threshold_direction: fd.get('tdir'), threshold_value: Number(tval) } : {}),
      });
      fd.delete('station_id');
      if (tval === '') fd.delete('tval');
      goHash(`station/${sid}/predictions?${new URLSearchParams(fd)}`);
    } else if (f.id === 'tp-dir-search') {
      const fd = new FormData(f);
      goHash(`tide-predictions?q=${encodeURIComponent(fd.get('q') || '')}`);
    } else if (f.id === 'currents-search-form') {
      const fd = new FormData(f);
      goHash(`currents?q=${encodeURIComponent(fd.get('q') || '')}`);
    } else if (f.id === 'cp-options-form') {
      const fd = new FormData(f);
      if (!fd.get('tval')) fd.delete('tval');
      uiState.cpAnnualTab = false;
      goHash(`currents/predictions?${new URLSearchParams(fd)}`);
    } else if (f.id === 'fav-add-form') {
      const fd = new FormData(f);
      const sid = fd.get('station_id');
      await callTool('favorite.add', { station_id: sid }, true);
      toast(`Added ${sid} to Favorite Stations`);
      await renderApp();
    } else if (f.id === 'met-options-form') {
      const fd = new FormData(f);
      const sid = fd.get('station_id');
      const prod = f.dataset.product || 'meteorological';
      fd.delete('station_id');
      goHash(`station/${sid}/${prod}?${new URLSearchParams(fd)}`);
    } else if (f.id === 'inund-analysis-form') {
      const fd = new FormData(f);
      const sid = fd.get('station_id');
      fd.delete('station_id');
      goHash(`station/${sid}/inundation-analysis?${new URLSearchParams(fd)}`);
    } else if (f.id === 'astro-form') {
      const fd = new FormData(f);
      const { path } = parseRoute();
      if (path.startsWith('/station/')) {
        goHash(`station/${fd.get('station')}/astronomical?month=${fd.get('month')}&year=${fd.get('year')}`);
      } else {
        goHash(`astronomical?${new URLSearchParams(fd)}`);
      }
    }
  } catch (err) {
    toast(err.message || String(err), true);
  } finally {
    if (!rendering && !navigatingHash) main.removeAttribute('inert');
  }
});

window.addEventListener('hashchange', () => {
  navigatingHash = false;
  $('#site-nav')?.classList.remove('open');
  toast('');
  renderApp();
});

(async function boot() {
  try {
    const token = new URLSearchParams(location.hash.slice(1)).get('access');
    let sess;
    if (token) {
      history.replaceState(null, '', location.pathname + '#/');
      sess = await apiPost('/session', { token });
    } else {
      sess = await apiPost('/session');
    }
    csrf = sess.csrf;
    await ensureCatalog();
    await renderApp();
  } catch (err) {
    toast(err.message || String(err), true);
  }
})();
