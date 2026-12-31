import { download } from '/shared/client.js';

const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => [...document.querySelectorAll(sel)];
const main = $('#app-main');
const msgEl = $('#message');
const modalEl = $('#photo-modal');

const esc = (v) =>
  String(v ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

let csrf = '';
let version = { epoch: 1, revision: 0 };
let virtualNow = '2026-11-18T17:00:00Z';
let account = {
  preferred_datum: 'MLLW',
  units: 'standard',
  time_zone_pref: 'LST_LDT',
  clock_format: '12h',
  auto_refresh: true,
};
let favoriteIds = new Set();
let catalogCache = null; // { wl, tp, cp, counts }
let alertDismissed = false;
let currentPlotPoints = [];

// Local view state persisted across interactive clicks
const uiState = {
  wlShowListing: false,
  wlShowResidual: false,
  showNearby: false,
  stationsHistoricMode: false,
  stationsSort: 'id',
  stationsFilter: '',
  tpDirFilter: '',
  tpDirState: '',
  cpAnnualTab: false,
  favTab: 'conditions',
  inundationTab: 'water',
  datumsEpoch: 'present',
  datumsRef: 'MLLW',
  harconPhase: 'local',
};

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
  if (r.virtual_now) virtualNow = r.virtual_now;
  if (r.account) account = r.account;
  if (r.favorite_ids) favoriteIds = new Set(r.favorite_ids);
  if (Array.isArray(r.favorites)) favoriteIds = new Set(r.favorites.map((f) => f.station_id));
  return r;
}

async function ensureCatalog() {
  if (catalogCache) return catalogCache;
  const [wlRes, tpRes, cpRes] = await Promise.all([
    callTool('stations.search', { catalog: 'water_levels', limit: 500 }),
    callTool('stations.search', { catalog: 'tide_predictions', limit: 2000 }),
    callTool('currents.search', { limit: 2000 }),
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

function parseRoute() {
  const raw = (location.hash || '#/').slice(1);
  const [pathPart, qs = ''] = raw.split('?');
  const path = pathPart.startsWith('/') ? pathPart : '/' + pathPart;
  const query = Object.fromEntries(new URLSearchParams(qs));
  return { path, query, full: raw };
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
  const base = Date.parse(virtualNow);
  const d0 = new Date(base - 86400000).toISOString().slice(0, 10);
  const d1 = new Date(base).toISOString().slice(0, 10);
  return [d0, d1];
}

function shiftIsoDate(dStr, deltaDays) {
  const ms = Date.parse(dStr + 'T00:00:00Z') + deltaDays * 86400000;
  return new Date(ms).toISOString().slice(0, 10);
}

/* ---------- Deterministic Offline Geographic SVG Maps ---------- */
function renderUsRegionalMapSvg(wlStations = []) {
  // Stylized accurate US continental + Great Lakes + coastal outline with clickable regions & real station dots
  const pins = wlStations
    .filter((s) => s.latitude >= 24 && s.latitude <= 50 && s.longitude >= -126 && s.longitude <= -66)
    .slice(0, 160)
    .map((s) => {
      const x = Math.round(70 + ((s.longitude + 126) / 60) * 650);
      const y = Math.round(35 + ((50 - s.latitude) / 26) * 305);
      return `<a href="#/station/${esc(s.station_id)}"><circle cx="${x}" cy="${y}" r="2.8" fill="#003087" stroke="#fff" stroke-width="0.7"><title>${esc(s.station_id + ' ' + s.name + ', ' + s.state)}</title></circle></a>`;
    })
    .join('');

  return `
  <div class="us-map-wrap">
    <svg viewBox="0 0 780 375" role="img" aria-label="NOAA Tides and Currents United States regional station map">
      <rect width="780" height="375" fill="#ffffff"/>
      <!-- Interior states silhouette -->
      <path d="M120 55 L655 55 L678 92 L642 175 L615 268 L560 315 L445 305 L385 340 L320 295 L180 278 L102 215 L88 120 Z" fill="#ebd5b3" stroke="#ffffff" stroke-width="1.5"/>
      <!-- Pacific Coast (WA/OR/CA) -->
      <a href="#/stations?region=West+Coast">
        <path d="M88 60 L142 58 L138 145 L156 235 L132 268 L92 215 L78 130 Z" fill="#f5911e" stroke="#fff" stroke-width="1.5">
          <title>West Coast (CA, OR, WA)</title>
        </path>
      </a>
      <!-- Gulf Coast (TX/LA/MS/AL/FL) -->
      <a href="#/stations?region=Gulf+Coast">
        <path d="M320 275 L575 265 L612 338 L585 345 L552 296 L440 298 L385 345 L330 305 Z" fill="#f5911e" stroke="#fff" stroke-width="1.5">
          <title>Gulf Coast (TX, LA, MS, AL, FL)</title>
        </path>
      </a>
      <!-- Southeast & Mid-Atlantic -->
      <a href="#/stations?region=East+Coast">
        <path d="M565 155 L645 145 L650 205 L595 272 L555 265 L568 205 Z" fill="#f5911e" stroke="#fff" stroke-width="1.5">
          <title>Mid-Atlantic &amp; Southeast Coast</title>
        </path>
      </a>
      <!-- New England & NY/NJ -->
      <a href="#/stations?region=New+England">
        <path d="M615 72 L708 42 L720 88 L665 145 L612 145 Z" fill="#f5911e" stroke="#fff" stroke-width="1.5">
          <title>Northeast &amp; New England (ME, NH, MA, RI, CT, NY, NJ)</title>
        </path>
      </a>
      <!-- Great Lakes States & Blue Lakes -->
      <a href="#/stations?region=Great+Lakes">
        <path d="M430 62 L595 65 L605 152 L455 155 Z" fill="#f5911e" stroke="#fff" stroke-width="1.5"/>
        <ellipse cx="485" cy="82" rx="34" ry="13" fill="#0b4f9c"/>
        <ellipse cx="507" cy="118" rx="13" ry="28" fill="#0b4f9c"/>
        <ellipse cx="536" cy="108" rx="18" ry="22" fill="#0b4f9c"/>
        <ellipse cx="566" cy="132" rx="20" ry="9" fill="#0b4f9c"/>
        <ellipse cx="595" cy="115" rx="16" ry="7" fill="#0b4f9c"/>
      </a>
      ${pins}
    </svg>
    <div class="map-insets">
      <a class="map-inset" href="#/stations?state=AK"><strong>Alaska</strong><br/>27 Active Stations</a>
      <a class="map-inset" href="#/stations?region=Pacific"><strong>Hawaii &amp; Pacific Islands</strong><br/>HI · Guam · American Samoa · Wake · Kwajalein</a>
      <a class="map-inset" href="#/stations?region=Caribbean"><strong>Caribbean &amp; Atlantic</strong><br/>Puerto Rico · USVI · Bermuda</a>
    </div>
  </div>`;
}

function renderStationLocatorMapSvg(station, nearby = [], showNearbyPins = false) {
  const lat = Number(station.latitude) || 37.8;
  const lng = Number(station.longitude) || -122.46;
  const latDir = lat >= 0 ? 'N' : 'S';
  const lngDir = lng >= 0 ? 'E' : 'W';
  // Deterministic coastal headland polygon seeded from station lat/lng so each location has distinct coastline geometry
  const seed = Math.abs(Math.round(lat * 1000 + lng * 1000));
  const p1 = 45 + (seed % 35);
  const p2 = 95 + ((seed * 7) % 45);
  const p3 = 140 + ((seed * 13) % 40);

  const nearbyMarkers = showNearbyPins
    ? nearby.slice(0, 8).map((n) => {
        const dx = Math.max(-155, Math.min(155, ((n.lng - lng) * 420)));
        const dy = Math.max(-85, Math.min(85, ((lat - n.lat) * 420)));
        return `<a href="#/station/${esc(n.station_id)}"><circle cx="${Math.round(180 + dx)}" cy="${Math.round(110 + dy)}" r="5" fill="#d9534f" stroke="#fff" stroke-width="1.4"><title>${esc(n.station_id + ' ' + n.name)}</title></circle></a>`;
      }).join('')
    : '';

  return `
  <div class="static-map-box">
    <svg viewBox="0 0 360 220" role="img" aria-label="Static location map for ${esc(station.name)}">
      <rect width="360" height="220" fill="#bfe2f7"/>
      <!-- Landmass -->
      <path d="M0 0 L${p3 + 70} 0 C${p3 + 40} ${p1}, ${p2 + 80} ${p2}, 205 112 C235 138, ${p3 + 60} 175, 290 220 L360 220 L360 0 Z" fill="#e6eed8" stroke="#9ab38c" stroke-width="1.2"/>
      <path d="M0 165 C55 152, 95 178, 138 220 L0 220 Z" fill="#e6eed8" stroke="#9ab38c" stroke-width="1"/>
      <!-- Graticule -->
      <line x1="0" y1="110" x2="360" y2="110" stroke="#7eaac7" stroke-dasharray="3 3" stroke-width="0.8"/>
      <line x1="180" y1="0" x2="180" y2="220" stroke="#7eaac7" stroke-dasharray="3 3" stroke-width="0.8"/>
      ${nearbyMarkers}
      <!-- Primary NOAA Station Marker -->
      <path d="M180 110 C172 96, 168 88, 168 82 A12 12 0 1 1 192 82 C192 88, 188 96, 180 110 Z" fill="#1e88e5" stroke="#ffffff" stroke-width="1.8"/>
      <circle cx="180" cy="82" r="4.2" fill="#ffffff"/>
      <rect x="8" y="8" width="26" height="44" rx="3" fill="#fff" stroke="#bbb"/>
      <text x="21" y="25" text-anchor="middle" font-size="15" font-weight="700" fill="#333">+</text>
      <line x1="11" y1="30" x2="31" y2="30" stroke="#ddd"/>
      <text x="21" y="46" text-anchor="middle" font-size="15" font-weight="700" fill="#333">−</text>
      <rect x="6" y="196" width="348" height="19" fill="rgba(255,255,255,0.86)"/>
      <text x="12" y="209" font-size="10.5" fill="#223">${Math.abs(lat).toFixed(4)}° ${latDir}, ${Math.abs(lng).toFixed(4)}° ${lngDir} · ${esc(station.name)} (${esc(station.station_id)}) · Offline Static Map</text>
    </svg>
  </div>`;
}

function renderMapThumbSvg() {
  return `<svg class="u-s1" width="68" height="44" viewBox="0 0 68 44"><path d="M10 6 L54 8 L58 26 L40 38 L14 33 Z" fill="#e8d6b3" stroke="#b99a64"/><circle cx="34" cy="21" r="5" fill="#d93025" stroke="#fff"/></svg>`;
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
      <path d="M0 32 Q38 8, 75 26 T150 22" fill="none" stroke="#005999" stroke-width="2.2"/>
      <circle cx="${dotX}" cy="${dotY}" r="4.5" fill="#d93025" stroke="#fff" stroke-width="1.2"/>
    </svg>
  </div>`;
}

/* ---------- Shared Station Header (Breadcrumb + Favorites + Subnav + 4-Column Products) ---------- */
function renderStationHeader(station, productCrumb = '', activeKey = '') {
  const sid = station.station_id;
  const isFav = favoriteIds.has(sid);
  const favList = [...favoriteIds];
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
  <div class="station-subnav">
    <div class="nav-dropdown">
      <a href="#/station/${esc(sid)}">Station Info ▾</a>
      <div class="dropdown-menu">
        <a href="#/station/${esc(sid)}">Station Home Page</a>
        <a href="#/station/${esc(sid)}/inventory">Data Inventory</a>
      </div>
    </div>
    <div class="nav-dropdown">
      <a href="#/station/${esc(sid)}/water-levels">Tides/Water Levels ▾</a>
      <div class="dropdown-menu">
        <a href="#/station/${esc(sid)}/water-levels">Water Levels</a>
        <a href="#/station/${esc(sid)}/predictions">NOAA Tide Predictions</a>
        <a href="#/station/${esc(sid)}/harcon">Harmonic Constituents</a>
        <a href="#/station/${esc(sid)}/datums">Datums</a>
        <a href="#/station/${esc(sid)}/benchmarks">Bench Mark Sheets</a>
        <a href="#/station/${esc(sid)}/reports">Reports</a>
      </div>
    </div>
    <div class="nav-dropdown">
      <a href="#/station/${esc(sid)}/inundation">Sea Level/Coastal Flooding ▾</a>
      <div class="dropdown-menu">
        <a href="#/station/${esc(sid)}/inundation">Coastal Inundation Dashboard</a>
        <a href="#/station/${esc(sid)}/htf">High Tide Flooding Outlooks</a>
        <a href="#/station/${esc(sid)}/sltrends">Sea Level Trends</a>
        <a href="#/station/${esc(sid)}/extremes">Extreme Water Levels</a>
      </div>
    </div>
    <a class="${activeKey === 'meteorological' ? 'active' : ''}" href="#/station/${esc(sid)}/meteorological">Meteorological Obs.</a>
    <a class="${activeKey === 'physocean' ? 'active' : ''}" href="#/station/${esc(sid)}/physocean">Phys. Oceanography</a>
    <a class="${activeKey === 'ports' ? 'active' : ''}" href="#/station/${esc(sid)}/ports">PORTS®</a>
    <a class="${activeKey === 'ofs' ? 'active' : ''}" href="#/station/${esc(sid)}/ofs">OFS</a>
  </div>`;
}

function renderProductsAvailableFooter(station, activeKey = '') {
  const sid = station.station_id;
  const pName = station.ports_name || `${station.name} PORTS®`;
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
      </div>
      <div>
        <h5>METEOROLOGICAL/OTHER</h5>
        <a ${cls('meteorological')} href="#/station/${esc(sid)}/meteorological">Meteorological Observations</a>
        <a ${cls('physocean')} href="#/station/${esc(sid)}/physocean">Water Temp/Conductivity</a>
        <h5 class="sub">PORTS®</h5>
        <a ${cls('ports')} href="#/station/${esc(sid)}/ports">${esc(pName)}</a>
        <a href="#/products?sec=ports">PORTS® product page</a>
      </div>
      <div>
        <h5>SEA LEVEL / COASTAL FLOODING</h5>
        <a ${cls('inundation')} href="#/station/${esc(sid)}/inundation">Coastal Inundation Dashboard</a>
        <a ${cls('htf')} href="#/station/${esc(sid)}/htf">Monthly High Tide Flooding Outlook</a>
        <a ${cls('htf-annual')} href="#/station/${esc(sid)}/htf?view=annual">Annual High Tide Flooding Outlook</a>
        <a ${cls('sltrends')} href="#/station/${esc(sid)}/sltrends">Sea Level Trends</a>
        <a ${cls('extremes')} href="#/station/${esc(sid)}/extremes">Extreme Water Levels</a>
        <a href="#/station/${esc(sid)}/inundation?tab=exceedance">Inundation Analysis</a>
      </div>
      <div>
        <h5>OPERATIONAL FORECAST SYSTEMS</h5>
        <a ${cls('ofs')} href="#/station/${esc(sid)}/ofs">${esc(station.name)} OFS Forecast</a>
        <a href="#/products?sec=ofs">OFS product page</a>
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
                      : '<tr><td colspan="4">No nearby gauges within 50 km in active catalog.</td></tr>'
                  }
                </tbody>
              </table>
            </div>
          </div>`
        : ''
    }
  </div>`;
}

/* ---------- SVG Chart Helpers ---------- */
function renderLineChartSvg({
  title,
  subtitle = '',
  yLabel = '',
  series = [],
  height = 240,
  nowMs = null,
  thresholdVal = null,
  extremaLabels = [],
  interactive = false,
}) {
  const allPts = series.flatMap((s) => s.points.filter((p) => p.y != null && Number.isFinite(p.y)));
  if (!allPts.length) {
    return `<div class="well-box u-s8"><strong>${esc(title)}</strong><br/>No sensor observations recorded in the selected interval.</div>`;
  }
  const xs = allPts.map((p) => p.x);
  const ys = allPts.map((p) => p.y);
  if (thresholdVal != null && Number.isFinite(thresholdVal)) ys.push(thresholdVal);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs) === minX ? minX + 3600000 : Math.max(...xs);
  let minY = Math.min(...ys);
  let maxY = Math.max(...ys);
  const padY = Math.max(0.4, (maxY - minY) * 0.14);
  minY -= padY;
  maxY += padY;

  const W = 820;
  const H = height;
  const L = 58,
    R = 795,
    T = 40,
    B = H - 34;
  const mapX = (x) => L + ((x - minX) / (maxX - minX)) * (R - L);
  const mapY = (y) => B - ((y - minY) / (maxY - minY)) * (B - T);

  const gridLines = [];
  for (let i = 0; i <= 5; i++) {
    const val = minY + ((maxY - minY) * i) / 5;
    const py = mapY(val).toFixed(1);
    gridLines.push(`<line x1="${L}" y1="${py}" x2="${R}" y2="${py}" stroke="#e6e6e6"/>`);
    gridLines.push(`<text x="${L - 7}" y="${+py + 4}" text-anchor="end" font-size="10.5" fill="#555">${val.toFixed(1)}</text>`);
  }

  const labelSource = series[0].points;
  const tickCount = Math.min(6, labelSource.length);
  for (let i = 0; i < tickCount; i++) {
    const idx = Math.floor((i * (labelSource.length - 1)) / Math.max(1, tickCount - 1));
    const pt = labelSource[idx];
    if (!pt) continue;
    const px = mapX(pt.x).toFixed(1);
    gridLines.push(`<text x="${px}" y="${B + 17}" text-anchor="middle" font-size="10" fill="#555">${esc(pt.label || '')}</text>`);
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

  const nowLine =
    nowMs != null && nowMs >= minX && nowMs <= maxX
      ? `<line x1="${mapX(nowMs).toFixed(1)}" y1="${T}" x2="${mapX(nowMs).toFixed(1)}" y2="${B}" stroke="#2ca02c" stroke-width="1.8"/><text x="${(mapX(nowMs) + 4).toFixed(1)}" y="${T + 12}" font-size="10" fill="#1b7837" font-weight="700">Current Time</text>`
      : '';

  const threshLine =
    thresholdVal != null && Number.isFinite(thresholdVal) && thresholdVal >= minY && thresholdVal <= maxY
      ? `<line x1="${L}" y1="${mapY(thresholdVal).toFixed(1)}" x2="${R}" y2="${mapY(thresholdVal).toFixed(1)}" stroke="#d9534f" stroke-width="1.5" stroke-dasharray="5 4"/>`
      : '';

  const marks = extremaLabels
    .filter((m) => m.x >= minX && m.x <= maxX && Number.isFinite(m.y))
    .slice(0, 24)
    .map((m) => `<text x="${mapX(m.x).toFixed(1)}" y="${(mapY(m.y) - 6).toFixed(1)}" text-anchor="middle" font-size="10" font-weight="700" fill="#111">${m.y}</text>`)
    .join('');

  const legend = series
    .map(
      (s) =>
        `<span class="chart-legend-item"><svg width="16" height="6" viewBox="0 0 16 6" aria-hidden="true"><line x1="0" y1="3" x2="16" y2="3" stroke="${s.color}" stroke-width="3"/></svg> ${esc(s.name)}</span>`,
    )
    .join('');

  return `
  <div class="chart-box">
    <svg viewBox="0 0 ${W} ${H}" ${interactive ? 'id="interactive-chart" tabindex="0"' : ''} role="img" aria-label="${esc(title)}">
      <rect width="${W}" height="${H}" fill="#ffffff" stroke="#e5e5e5"/>
      <text x="${W / 2}" y="16" text-anchor="middle" font-size="11.5" font-weight="700" fill="#111">${esc(title)}</text>
      ${subtitle ? `<text x="${W / 2}" y="30" text-anchor="middle" font-size="10.5" fill="#333">${esc(subtitle)}</text>` : ''}
      ${yLabel ? `<text x="14" y="${(T + B) / 2}" text-anchor="middle" font-size="10.5" fill="#444" transform="rotate(-90 14 ${(T + B) / 2})">${esc(yLabel)}</text>` : ''}
      ${gridLines.join('')}
      ${threshLine}
      ${nowLine}
      ${paths}
      ${marks}
      ${interactive ? `<line id="chart-cursor" x1="0" y1="${T}" x2="0" y2="${B}" stroke="#333" stroke-dasharray="3 3" visibility="hidden"/>` : ''}
      <text x="${R - 4}" y="${B - 4}" text-anchor="end" font-size="9" fill="#666">NOAA/NOS/Center for Operational Oceanographic Products and Services</text>
    </svg>
    <div class="u-s9">${legend}</div>
    ${interactive ? '<div id="chart-readout" class="chart-readout">Move pointer over plot or press Left/Right arrow keys to inspect values.</div>' : ''}
  </div>`;
}

/* ---------- 1. HOME PAGE (#/) ---------- */
async function renderHomePage() {
  main.className = 'home-full';
  const cat = await ensureCatalog();
  return `
  ${
    !alertDismissed
      ? `<div class="alert-banner">
          <span>🌊 <a href="#/stations">High and Low Water Conditions — Monitor active gauges across ${cat.wl.length} US coastal &amp; Great Lakes stations.</a></span>
          <button type="button" class="alert-close" data-action="dismiss-alert" aria-label="Dismiss banner">×</button>
        </div>`
      : ''
  }
  <section class="home-hero">
    <div class="home-hero-copy">
      <h2>Choose a region on the map <span title="Click any highlighted region or station marker">ⓘ</span></h2>
      <p>to access your local water levels, tide and current predictions, and other oceanographic and meteorological conditions, or search below.</p>
      <form id="home-search-form" class="home-search-box">
        <label for="home-q">Search:</label>
        <input id="home-q" name="q" placeholder="Station ID/City/State/Territory/Zip" />
        <label for="home-region">Or jump to region:</label>
        <select id="home-region" name="region">
          <option value="">Select a coastal region…</option>
          <option value="West Coast">West Coast (CA, OR, WA)</option>
          <option value="Gulf Coast">Gulf Coast (TX, LA, MS, AL, FL)</option>
          <option value="New England">New England (ME, NH, MA, RI, CT)</option>
          <option value="East Coast">Mid-Atlantic &amp; Southeast</option>
          <option value="Great Lakes">Great Lakes</option>
          <option value="Alaska">Alaska</option>
          <option value="Pacific">Hawaii &amp; Pacific Islands</option>
          <option value="Caribbean">Caribbean &amp; Atlantic</option>
        </select>
        <button type="submit" class="btn-primary">Find Stations</button>
      </form>
    </div>
    ${renderUsRegionalMapSvg(cat.wl)}
  </section>

  <section class="home-gateways-band">
    <div class="home-gateways">
      <article class="gateway-card">
        <div class="gateway-icon">🚢</div>
        <div>
          <h3><a href="#/station/9414290/ports">PORTS®</a></h3>
          <p>An integrated system of sensors concentrated in seaports across the U.S. that provide accurate and reliable real-time information about environmental conditions.</p>
        </div>
      </article>
      <article class="gateway-card">
        <div class="gateway-icon">🏠</div>
        <div>
          <h3><a href="#/station/9414290/inundation">Coastal Inundation Dashboard</a></h3>
          <p>Provides real-time and historical coastal flood information at select National Water Level Observation Network locations.</p>
        </div>
      </article>
      <article class="gateway-card">
        <div class="gateway-icon">📏</div>
        <div>
          <h3><a href="#/tide-predictions">Tide Predictions</a></h3>
          <p>Official U.S. high and low harmonic and subordinate tide predictions, sub-hourly curves, and published annual tide tables.</p>
        </div>
      </article>
      <article class="gateway-card">
        <div class="gateway-icon">🌊</div>
        <div>
          <h3><a href="#/station/9414290/htf">High Tide Flooding Outlooks</a></h3>
          <p>Show when, where, and how often high tide flooding may occur at coastal locations with annual and monthly projections.</p>
        </div>
      </article>
      <article class="gateway-card">
        <div class="gateway-icon">🔭</div>
        <div>
          <h3><a href="#/station/9414290/ofs">Coastal Condition Forecasts</a></h3>
          <p>Nowcast and forecast model guidance on water levels, currents, wind, salinity, and water temperature across U.S. estuaries.</p>
        </div>
      </article>
    </div>
  </section>

  <section class="home-news-banner u-s10">
    <div class="home-news-card">
      <div class="home-news-box">
        <small>Featured News</small>
        <h3>Autumn King Tides &amp; Coastal Water Level Monitoring</h3>
        <div class="u-s11">November 2026</div>
        <p class="u-s12">Explore real-time 6-minute observations, harmonic predictions, and inundation thresholds across ${cat.wl.length} active NWLON stations.</p>
        <a class="btn btn-primary" href="#/news">Read More</a>
      </div>
    </div>
  </section>

  <section class="home-recent-news">
    <div class="home-recent-head">
      <h4>Recent News</h4>
      <hr/>
      <a href="#/news">[ Click Here for More News ]</a>
    </div>
    <div class="three-panels">
      <div><strong><a href="#/station/9414290/htf">2026–2027 Annual High Tide Flooding Outlook Released</a></strong><p class="muted">Projected annual minor, moderate, and major flood days across 110 coastal gauges.</p></div>
      <div><strong><a href="#/currents">Updated Tidal Current Predictions &amp; Multi-Bin Depth Profiles</a></strong><p class="muted">Inspect flood, slack, and ebb speeds across California, Gulf Coast, and New England.</p></div>
      <div><strong><a href="#/stations">Active &amp; Historic Water Level Network Directory</a></strong><p class="muted">Browse all ${cat.wl.length} active real-time water level gauges and station photographs.</p></div>
    </div>
  </section>`;
}

/* ---------- 2. WATER LEVELS STATION SELECTION (#/stations) ---------- */
async function renderStationsDirectory(query) {
  main.className = '';
  const cat = await ensureCatalog();
  const q = (query.q ?? uiState.stationsFilter ?? '').trim();
  const regFilter = (query.region || '').trim().toLowerCase();
  const stFilter = (query.state || '').trim().toLowerCase();

  let list = [...cat.wl];
  if (regFilter) {
    list = list.filter((s) => `${s.region} ${s.area}`.toLowerCase().includes(regFilter));
  }
  if (stFilter) {
    list = list.filter((s) => s.state.toLowerCase() === stFilter || s.area.toLowerCase() === stFilter);
  }
  if (q) {
    const ql = q.toLowerCase();
    list = list.filter((s) => `${s.station_id} ${s.name} ${s.state} ${s.area}`.toLowerCase().includes(ql));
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
    <p class="u-s13">NOAA provides real-time water level information that is updated every 6 minutes. Search for a station below by name, or click on the map icon to search for a station by region.</p>
    <div class="seg-group">
      <button type="button" class="${!uiState.stationsHistoricMode ? 'active' : ''}" data-action="stations-mode" data-mode="active">Active Stations Only</button>
      <button type="button" class="${uiState.stationsHistoricMode ? 'active' : ''}" data-action="stations-mode" data-mode="historic">Active &amp; Historic Stations</button>
    </div>
    ${
      uiState.stationsHistoricMode
        ? `<div class="disclaimer-box u-s14">Showing <strong>${cat.counts.active_water_levels}</strong> currently active operational gauges across <strong>${areas.length}</strong> areas (out of <strong>${cat.counts.active_water_levels + cat.counts.historic_water_levels}</strong> active &amp; historic NWLON stations). Superseded epoch datums and historic bench mark records are available on each station's Datums and Data Inventory pages.</div>`
        : ''
    }
  </div>

  <div class="dir-layout">
    <aside class="dir-sidebar" aria-label="Jump to area">
      <span class="side-head">JUMP TO AREA</span>
      <a href="#/favorites"><strong>★ Favorite Stations (${favoriteIds.size})</strong></a>
      ${(regFilter || stFilter || q ? `<a class="u-s15" href="#/stations">✕ Clear region filter</a>` : '')}
      ${areas.map((a) => `<a href="#/stations?area=${ encodeURIComponent(a) }" data-jump-area="${esc(a)}">${esc(a)}</a>`).join('')}
    </aside>
    <div>
      <div class="filter-bar">
        <div>
          Sort by
          <div class="seg-group u-s16">
            <button type="button" class="${uiState.stationsSort === 'name' ? 'active' : ''}" data-action="stations-sort" data-sort="name">Name</button>
            <button type="button" class="${uiState.stationsSort === 'id' ? 'active' : ''}" data-action="stations-sort" data-sort="id">Station ID</button>
          </div>
        </div>
        <label class="u-s17">
          Filter
          <input class="u-s18" id="stations-filter-input" value="${esc(q)}" placeholder="Enter a station name or ID" />
        </label>
      </div>

      ${
        favStations.length && !q && !regFilter && !stFilter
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
                    <h2><span class="u-s19">🗺️</span> ${esc(area)}</h2>
                    <div class="area-grid">
                      ${byArea
                        .get(area)
                        .map((s) => `<a href="#/station/${esc(s.station_id)}">${esc(s.station_id)} ${esc(s.name)}${s.state ? ', ' + esc(s.state) : ''}</a>`)
                        .join('')}
                    </div>
                  </section>`,
                )
                .join('')
            : '<div class="well-box">No water-level stations matched your filter.</div>'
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
  const primaryPhoto = photos[0] ? `/assets/photos/${photos[0]}` : null;
  const moreCount = Math.max(0, photos.length - 1);
  const obs = res.latest_observations;

  // Build 4 Observation Plots (Water Levels, Winds, Air Temp, Barometric Pressure / Water Temp)
  const wlPts = (obs.series_36h?.water || []).map((p) => ({
    x: Date.parse(p.timestamp),
    y: p.observed,
    p: p.predicted,
    label: p.label,
  }));
  const wlPredPts = wlPts.map((p) => ({ x: p.x, y: p.p, label: p.label }));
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
      wlLatest ? `as of ${wlLatest.label} LST/LDT` : 'See Water Levels archive',
      renderLineChartSvg({
        title: `NOAA/NOS/CO-OPS Observed Water Levels at ${s.station_id}, ${s.name} ${s.state}`,
        yLabel: `Height (${uLen} MLLW)`,
        series: [
          { name: 'Water Levels', color: '#d93025', points: wlPts },
          { name: 'Predictions', color: '#1e88e5', points: wlPredPts },
        ],
        height: 215,
      }),
    ),
    plotRow(
      'Winds',
      windLatest ? `${windLatest.wind_speed}${uWind}` : '—',
      windLatest?.wind_dir ? `from ${windLatest.wind_dir}` : 'Wind sensor',
      windLatest ? `as of ${windLatest.label} LST/LDT` : 'Not equipped / historical archive',
      renderLineChartSvg({
        title: `NOAA/NOS/CO-OPS Observed Wind at ${s.station_id}, ${s.name} ${s.state}`,
        yLabel: `Speed (${uWind})`,
        series: [
          { name: 'Winds', color: '#1e88e5', points: metPts.map((p) => ({ x: p.x, y: p.wind_speed, label: p.label })) },
          { name: 'Gusts', color: '#d93025', points: metPts.map((p) => ({ x: p.x, y: p.wind_gust, label: p.label })) },
        ],
        height: 205,
      }),
    ),
    plotRow(
      'Air Temp',
      airLatest ? `${airLatest.air_temp}${uTemp}` : '—',
      'Air Temperature',
      airLatest ? `as of ${airLatest.label} LST/LDT` : 'Not equipped / historical archive',
      renderLineChartSvg({
        title: `NOAA/NOS/CO-OPS Observed Air Temperature at ${s.station_id}, ${s.name} ${s.state}`,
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
          pressLatest ? `as of ${pressLatest.label} LST/LDT` : 'Not equipped / historical archive',
          renderLineChartSvg({
            title: `NOAA/NOS/CO-OPS Observed Barometric Pressure at ${s.station_id}, ${s.name} ${s.state}`,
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
            title: `NOAA/NOS/CO-OPS Observed Water Temperature at ${s.station_id}, ${s.name} ${s.state}`,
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
    <a href="#/station/${esc(s.station_id)}" data-scroll="sec-info">Station Info</a>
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
          <tr><td>Latitude:</td><td>${Number(s.latitude).toFixed(4)}° N</td></tr>
          <tr><td>Longitude:</td><td>${Math.abs(Number(s.longitude)).toFixed(4)}° W</td></tr>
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
          ? `<img src="${esc(primaryPhoto)}" alt="NOAA photograph of station ${esc(s.station_id)} ${esc(s.name)}" data-action="open-photos" data-photos="${esc(photos.join(','))}" data-title="${esc(s.name + ', ' + s.state)}" />`
          : renderStationLocatorMapSvg(s, s.nearby, false)
      }
      <h3>${esc(s.name)}${s.state ? ', ' + esc(s.state) : ''}</h3>
      ${
        photos.length > 1
          ? `<button type="button" class="more-photos" data-action="open-photos" data-photos="${esc(photos.join(','))}" data-title="${esc(s.name + ', ' + s.state)}">${moreCount} more station photo${moreCount === 1 ? '' : 's'} available, click to view.</button>`
          : photos.length === 1
            ? `<button type="button" class="more-photos" data-action="open-photos" data-photos="${esc(photos.join(','))}" data-title="${esc(s.name + ', ' + s.state)}">1 NOAA station photograph available, click to enlarge.</button>`
            : '<span class="u-s21">No station photograph published by NOAA CO-OPS for this site.</span>'
      }
    </section>
  </div>

  <h2 class="section-heading" id="sec-sensors">Sensor Information</h2>
  <div class="table-wrap">
    <table class="noaa-table">
      <thead><tr><th>Sensor</th><th>Sensor ID</th><th>DCP#</th><th>Sensor Height</th><th>Status</th></tr></thead>
      <tbody>
        ${
          (s.sensors || []).length
            ? s.sensors
                .map(
                  (sn) =>
                    `<tr><td><strong>${esc(sn.name)}</strong></td><td>${esc(sn.sensor_id)}</td><td>${esc(sn.dcp)}</td><td>${esc(sn.height)}</td><td>${sn.enabled ? '✔ Enabled' : '✖ Disabled'}${sn.message ? ' - ' + esc(sn.message) : ''}</td></tr>`,
                )
                .join('')
            : `<tr><td>Primary Water Level</td><td>A1</td><td>1</td><td> Acoustic / Microwave above orifice</td><td>✔ Enabled (${esc(s.sensor_status)})</td></tr>`
        }
      </tbody>
    </table>
  </div>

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
      : `<div class="well-box u-s24">
          <strong>Archive Summary for ${esc(s.station_id)} ${esc(s.name)}, ${esc(s.state)}:</strong>
          Station metadata, survey datums, sensors, harmonic constituents, photos, and bench marks are loaded from NOAA CO-OPS. Continuous 6-minute and hourly observation time-series in this offline evaluation package are archived for the 30 regional core gauges across California, Gulf of Mexico, and New England (e.g. <a href="#/station/9414290">9414290 San Francisco</a>, <a href="#/station/8771450">8771450 Galveston Pier 21</a>, <a href="#/station/8443970">8443970 Boston</a>). <a href="#/station/${esc(s.station_id)}/predictions">View NOAA Tide Predictions for ${esc(s.name)} →</a>
        </div>`
  }

  <div class="directions-row" id="sec-directions">
    <div>
      <p class="u-s25"><strong>How to reach:</strong> ${esc(s.to_reach || `Proceed to coastal waterfront gauge ${s.station_id} (${s.name}, ${s.state}) at ${s.latitude}° N, ${s.longitude}° E. Refer to Bench Mark Sheets for monument descriptions.`)}</p>
      ${renderNearbyPanel(s)}
    </div>
    ${renderStationLocatorMapSvg(s, s.nearby, uiState.showNearby)}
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
  let from = query.from || (interval === 'monthly' ? '2025-01-01' : interval === 'daily' ? '2026-11-01' : defFrom);
  let to = query.to || defTo;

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

  const chartSeries = [
    { name: 'Predictions', color: '#1e88e5', points: currentPlotPoints.map((p) => ({ x: p.x, y: p.predicted, label: p.label })) },
    { name: 'Verified / Preliminary', color: '#d93025', points: currentPlotPoints.map((p) => ({ x: p.x, y: p.observed, label: p.label })), maxGapMs: interval === '6m' ? 3600000 : 86400000 * 40 },
  ];
  if (uiState.wlShowResidual) {
    chartSeries.push({
      name: '(Observed - Predicted)',
      color: '#6a3d9a',
      dash: '4 3',
      points: currentPlotPoints.map((p) => ({ x: p.x, y: p.residual, label: p.label })),
    });
  }

  const dMap = s.datums_mllw_ft || {};
  const off = dMap[datum] ?? 0;
  const datumRailKeys = ['MHHW', 'MHW', 'MSL', 'MTL', 'MLW', 'MLLW', 'NAVD88'].filter((k) => dMap[k] != null);

  return `
  ${renderStationHeader(s, '<a href="#/stations">Water Levels</a>', 'water-levels')}
  ${s.disclaimer ? `<div class="disclaimer-box"><strong>Disclaimer for ${esc(s.name)} (${esc(s.station_id)}):</strong> ${esc(s.disclaimer)}</div>` : ''}

  <div class="plot-with-side">
    <div>
      ${renderLineChartSvg({
        title: `NOAA/NOS/CO-OPS Observed Water Levels at ${s.station_id}, ${s.name} ${s.state}`,
        subtitle: `From ${from} to ${to} (${tz}) · Datum: ${datum} (${uLabel})`,
        yLabel: `Height in ${units === 'metric' ? 'meters' : 'feet'} (${datum})`,
        series: chartSeries,
        height: 310,
        nowMs: Date.parse(virtualNow),
        interactive: true,
      })}
      <div class="u-s9">
        <label class="u-s26"><input type="checkbox" id="toggle-residual" ${uiState.wlShowResidual ? 'checked' : ''}/> Show (Observed - Predicted) Residual Curve</label>
      </div>
    </div>
    <div class="datums-rail">
      <strong class="u-s27">Datums<br/>(${esc(datum)}, ${uLabel})</strong>
      ${datumRailKeys
        .map((k) => {
          const v = units === 'metric' ? ((dMap[k] - off) * 0.3048).toFixed(2) : (dMap[k] - off).toFixed(2);
          return `<div class="d-row"><strong>${k}</strong> <span class="u-s28">${v}</span></div>`;
        })
        .join('')}
    </div>
  </div>

  <form id="wl-options-form" class="options-well">
    <div>
      <label class="ctl">Options for
        <select name="station_id">
          ${cat.wl.map((x) => `<option value="${esc(x.station_id)}" ${x.station_id === s.station_id ? 'selected' : ''}>${esc(x.station_id)} ${esc(x.name)}, ${esc(x.state)}</option>`).join('')}
        </select>
      </label>
      <label class="ctl">From:
        <input type="date" name="from" value="${esc(from)}" required />
      </label>
      <label class="ctl">To:
        <input type="date" name="to" value="${esc(to)}" required />
      </label>
    </div>
    <div>
      <label class="ctl">Units
        <select name="units">
          <option value="standard" ${units === 'standard' ? 'selected' : ''}>Standard</option>
          <option value="metric" ${units === 'metric' ? 'selected' : ''}>Metric</option>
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
                <th>Residual (${uLabel})</th>
                <th>${interval === 'hilo' ? 'Type' : interval === 'daily' ? 'High / Low' : 'Quality'}</th>
              </tr>
            </thead>
            <tbody>
              ${r.levels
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
                .join('')}
            </tbody>
          </table>
        </div>`
      : ''
  }

  <div class="disclaimer-box">Preliminary water level observations have not been subjected to the National Ocean Service's final annual quality control and are released for evaluation use.</div>
  ${renderNearbyPanel(s)}
  ${renderProductsAvailableFooter(s, 'water-levels')}`;
}

/* ---------- 5. TIDE PREDICTIONS DIRECTORY (#/tide-predictions) ---------- */
async function renderTidePredictionsDirectory(query) {
  main.className = '';
  const cat = await ensureCatalog();
  const stateNames = {
    CA: 'California',
    TX: 'Texas',
    LA: 'Louisiana',
    MS: 'Mississippi',
    AL: 'Alabama',
    FL: 'Florida',
    ME: 'Maine',
    NH: 'New Hampshire',
    MA: 'Massachusetts',
    RI: 'Rhode Island',
    CT: 'Connecticut',
  };
  const selState = query.state || '';
  const q = (query.q || '').trim().toLowerCase();

  let filtered = cat.tp;
  if (selState) filtered = filtered.filter((s) => s.state === selState);
  if (q) filtered = filtered.filter((s) => `${s.station_id} ${s.name} ${s.state} ${s.region}`.toLowerCase().includes(q));

  return `
  <div class="crumb-bar">
    <a href="#/">Home</a> <span>/</span> <a href="#/products">Products</a> <span>/</span> <strong>Tide Predictions</strong>
  </div>
  <div class="dir-layout u-s34">
    <aside class="dir-sidebar">
      <a class="blue-side-btn" href="#/education">User Guide</a>
      <a class="blue-side-btn" href="#/education?sec=faq">FAQ</a>
      <span class="side-head">STATES</span>
      <a href="#/tide-predictions"><strong>All 3 Regions (${cat.tp.length})</strong></a>
      ${Object.entries(stateNames)
        .sort((a, b) => a[1].localeCompare(b[1]))
        .map(([code, nm]) => `<a href="#/tide-predictions?state=${code}">${esc(nm)} (${cat.tp.filter((x) => x.state === code).length})</a>`)
        .join('')}
      <span class="side-head">REGIONS</span>
      <a href="#/tide-predictions?q=California">U.S. West Coast (CA)</a>
      <a href="#/tide-predictions?q=New+England">U.S. East Coast (New England)</a>
      <a href="#/tide-predictions?q=Gulf">U.S. Gulf Coast</a>
    </aside>

    <div>
      <div class="dir-header">
        <h3>NOAA Tide Predictions</h3>
        <p class="u-s35">Choose a station using our <a href="#/">Tides and Currents Map</a>, click on a state below, or search by station name, ID, or latitude/longitude.</p>
        <form class="u-s36" id="tp-dir-search">
          ${renderMapThumbSvg()}
          <span>Or search:</span>
          <input class="u-s37" name="q" value="${esc(query.q || '')}" placeholder="Station name, ID, or state" />
          <button type="submit">Go</button>
        </form>
      </div>

      <div class="three-panels u-s38">
        <div>
          <strong class="u-s39">U.S. West Coast</strong>
          <a href="#/tide-predictions?state=CA">California (${cat.tp.filter((x) => x.state === 'CA').length} stations)</a>
        </div>
        <div>
          <strong class="u-s39">U.S. East Coast (New England)</strong>
          ${['ME', 'NH', 'MA', 'RI', 'CT']
            .map((c) => `<div class="u-s40"><a href="#/tide-predictions?state=${c}">${stateNames[c]} (${cat.tp.filter((x) => x.state === c).length})</a></div>`)
            .join('')}
        </div>
        <div>
          <strong class="u-s39">U.S. Gulf Coast</strong>
          ${['AL', 'MS', 'LA', 'TX', 'FL']
            .map((c) => `<div class="u-s40"><a href="#/tide-predictions?state=${c}">${stateNames[c]} (${cat.tp.filter((x) => x.state === c).length})</a></div>`)
            .join('')}
        </div>
      </div>

      <h4 class="u-s41">${selState ? `${stateNames[selState] || selState} Tide Prediction Stations` : 'Harmonic & Subordinate Tide Prediction Stations'} (${filtered.length} matching of ${cat.counts.national_tide_predictions} nationwide)</h4>
      <div class="table-wrap u-s42">
        <table class="noaa-table">
          <thead><tr><th>Station Name</th><th>Station ID</th><th>State</th><th>Type</th><th>Latitude</th><th>Longitude</th><th>Reference</th></tr></thead>
          <tbody>
            ${filtered
              .slice(0, 400)
              .map(
                (s) =>
                  `<tr>
                    <td><a href="#/station/${esc(s.station_id)}/predictions">${esc(s.name)}</a></td>
                    <td><a href="#/station/${esc(s.station_id)}/predictions">${esc(s.station_id)}</a></td>
                    <td>${esc(s.state)}</td>
                    <td>${esc(s.prediction_type)}</td>
                    <td>${Number(s.latitude).toFixed(4)}°</td>
                    <td>${Number(s.longitude).toFixed(4)}°</td>
                    <td>${esc(s.ref_station_id || s.station_id)}</td>
                  </tr>`,
              )
              .join('')}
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

  // Build station selector combining current station + WL + TP stations
  const selectorList = [...cat.wl, ...cat.tp.filter((x) => !cat.wl.some((w) => w.station_id === x.station_id))];
  if (!selectorList.some((x) => x.station_id === s.station_id)) selectorList.unshift(s);

  return `
  ${renderStationHeader(s, '<a href="#/tide-predictions">NOAA Tide Predictions</a>', 'predictions')}

  <div class="u-s43">
    <div>
      <a href="#/tide-predictions">Back to Station Listing</a> &nbsp;|&nbsp; <a href="#/education">User Guide</a>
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
              series: [{ name: 'Tide Predictions', color: '#0066cc', points: plotPts }],
              height: 300,
              nowMs: Date.parse(virtualNow),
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
          ${selectorList.map((x) => `<option value="${esc(x.station_id)}" ${x.station_id === s.station_id ? 'selected' : ''}>${esc(x.station_id)} ${esc(x.name)}, ${esc(x.state || '')}</option>`).join('')}
        </select>
      </label>
      <label class="ctl">From:
        <input type="date" name="from" value="${esc(from)}" required />
      </label>
      <label class="ctl">To:
        <input type="date" name="to" value="${esc(to)}" required />
      </label>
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
          ${r.predictions
            .slice(0, 1500)
            .map(
              (p) =>
                `<tr><td>${esc(p.date)}</td><td>${esc(p.day)}</td><td>${esc(p.time)}</td><td>${p.predicted}</td><td>${esc(p.type)}</td></tr>`,
            )
            .join('')}
        </tbody>
      </table>
    </div>
  </div>

  <div class="disclaimer-box">Disclaimer: The predictions from NOAA Tide Predictions are based upon the latest harmonic constants and subordinate offsets available.</div>
  ${wlLiteFooter(s)}`;
}

function wlLiteFooter(s) {
  return s.station_kind === 'water_level' ? renderNearbyPanel(s) + renderProductsAvailableFooter(s, 'predictions') : renderProductsAvailableFooter(s, 'predictions');
}

/* ---------- 7. CURRENTS DIRECTORY (#/currents) ---------- */
async function renderCurrentsDirectory(query) {
  main.className = '';
  const q = (query.q || '').trim();
  const state = (query.state || query.g || '').trim();
  const region = (query.region || '').trim();

  const res = await callTool('currents.search', {
    ...(q ? { query: q } : {}),
    ...(state ? { state } : {}),
    ...(region ? { region } : {}),
    limit: 600,
  });

  const hasSearch = Boolean(q || state || region);
  const shownBins = hasSearch ? res.bins : res.bins.filter((b) => b.station_id === 'SFB1203' || b.state === 'CA').slice(0, 25);

  return `
  <div class="crumb-bar">
    <a href="#/products">Back</a> <span>/</span>
    <a href="#/">Home</a> <span>/</span>
    <a href="#/products">Products</a> <span>/</span>
    <strong>Current Predictions</strong>
  </div>
  <div class="dir-header">
    <h3>NOAA Current Predictions</h3>
  </div>

  <div class="currents-layout">
    <aside class="dir-sidebar">
      <a class="blue-side-btn" href="#/education">User Guide</a>
      <a class="blue-side-btn" href="#/education?sec=faq">FAQ</a>
      <span class="side-head">NAVIGATION</span>
      <a href="#/currents">Stations</a>
      <a href="#/education?sec=uncertainty">Prediction Uncertainty</a>
      <span class="side-head">STATES</span>
      ${res.states
        .map((st) => `<a href="#/currents?state=${encodeURIComponent(st.state)}">${esc(st.state_name)} (${st.count})</a>`)
        .join('')}
      <span class="side-head">REGIONS</span>
      ${res.regions.map((rg) => `<a href="#/currents?region=${encodeURIComponent(rg.region)}">${esc(rg.region)} (${rg.count})</a>`).join('')}
    </aside>

    <div>
      <p class="u-s56">Choose a station using our <a href="#/">Tides and Currents Map</a>, click on a state on the left, or search by station name, or ID.</p>
      <form class="u-s57" id="currents-search-form">
        ${renderMapThumbSvg()}
        <input class="u-s58" id="currents-q-input" name="q" value="${esc(q)}" placeholder="Search by Name or ID" />
        <button type="submit">Search Stations</button>
        ${hasSearch ? `<a class="u-s35" href="#/currents">Reset</a>` : ''}
      </form>

      <p class="u-s59">There were <strong>${hasSearch ? res.total : shownBins.length}</strong> station depth-bins ${hasSearch ? 'found' : 'featured (select a state or search above to browse all ' + res.states.reduce((a, x) => a + x.count, 0) + ' packaged station-bins)'}.</p>

      <div class="table-wrap">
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
                    <td>${Number(b.latitude).toFixed(4)}° N</td>
                    <td>${Math.abs(Number(b.longitude)).toFixed(4)}° W</td>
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

  // Build Current Speed SVG plot with Flood & Ebb bands matching NOAA's exact Current Predictions page
  const curvePts = r.curve;
  let speedSvg = '';
  if (!curvePts.length) {
    speedSvg = `<div class="well-box u-s60"><strong>Weak and Variable Tidal Currents (&lt; 0.5 knots)</strong><br/>NOAA does not publish harmonic Flood/Ebb turning points for weak-current bin ${esc(b.bin_id)}.</div>`;
  } else {
    const xs = curvePts.map((p) => p.utc_ms);
    const ys = curvePts.map((p) => p.speed);
    const minX = Math.min(...xs),
      maxX = Math.max(...xs);
    const maxAbs = Math.max(1.5, ...ys.map((v) => Math.abs(v))) * 1.18;
    const W = 740,
      H = 340,
      L = 56,
      R = 715,
      T = 56,
      B = 296;
    const mapX = (x) => L + ((x - minX) / Math.max(1, maxX - minX)) * (R - L);
    const mapY = (y) => B - ((y + maxAbs) / (2 * maxAbs)) * (B - T);
    const zeroY = mapY(0).toFixed(1);

    let grid = '';
    for (let i = -4; i <= 4; i++) {
      const val = (i * maxAbs) / 4;
      const py = mapY(val).toFixed(1);
      grid += `<line x1="${L}" y1="${py}" x2="${R}" y2="${py}" stroke="${i === 0 ? '#2b579a' : '#e5e5e5'}" stroke-width="${i === 0 ? 1.6 : 1}"/>`;
      grid += `<text x="${L - 7}" y="${+py + 4}" text-anchor="end" font-size="10.5" fill="#444">${val.toFixed(1)}</text>`;
    }
    for (let i = 0; i < 6; i++) {
      const idx = Math.floor((i * (curvePts.length - 1)) / 5);
      const pt = curvePts[idx];
      if (pt) {
        grid += `<text x="${mapX(pt.utc_ms).toFixed(1)}" y="${B + 18}" text-anchor="middle" font-size="10" fill="#444">${esc(pt.timestamp.slice(5))}</text>`;
      }
    }
    const dPath = curvePts.map((p, idx) => `${idx ? 'L' : 'M'}${mapX(p.utc_ms).toFixed(1)},${mapY(p.speed).toFixed(1)}`).join(' ');
    const nowMs = Date.parse(virtualNow);
    const nowMark =
      nowMs >= minX && nowMs <= maxX
        ? `<line x1="${mapX(nowMs).toFixed(1)}" y1="${T}" x2="${mapX(nowMs).toFixed(1)}" y2="${B}" stroke="#2ca02c" stroke-width="1.6"/>`
        : '';

    speedSvg = `
    <div class="chart-box">
      <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Tidal Current Predictions Speed Curve">
        <rect width="${W}" height="${H}" fill="#fff" stroke="#ddd"/>
        <text x="${W / 2}" y="17" text-anchor="middle" font-size="11" font-weight="700">NOAA / NOS / CO-OPS</text>
        <text x="${W / 2}" y="30" text-anchor="middle" font-size="11" font-weight="700">Tidal Current Predictions at ${esc(b.station_id)}, ${esc(b.name)}${b.depth_ft != null ? '; Depth: ' + b.depth_ft + ' feet' : ''}</text>
        <text x="${W / 2}" y="43" text-anchor="middle" font-size="10.5">From ${esc(beginDate)} (${esc(tz)}) · Mean Flood Dir: ${b.flood_bearing ?? '—'}° (T); Mean Ebb Dir: ${b.ebb_bearing ?? '—'}° (T)</text>
        <!-- Flood & Ebb Shaded Bands -->
        <rect x="${L}" y="${T}" width="${R - L}" height="${+zeroY - T}" fill="#eef7ff" opacity="0.45"/>
        <rect x="${L}" y="${zeroY}" width="${R - L}" height="${B - +zeroY}" fill="#fff5f0" opacity="0.45"/>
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
    <a href="#/currents">Stations</a>
    <a href="#/education">User Guide</a>
    <a href="#/education?sec=faq">FAQ</a>
    <a href="#/currents/predictions?id=${encodeURIComponent(b.bin_id)}" class="${!uiState.cpAnnualTab ? 'active' : ''}" data-action="cp-tab" data-tab="plots">Prediction Plots</a>
    <a href="#/currents/predictions?id=${encodeURIComponent(b.bin_id)}" class="${uiState.cpAnnualTab ? 'active' : ''}" data-action="cp-tab" data-tab="annual">Annual Prediction Tables</a>
  </div>

  <div class="current-pred-top">
    <div>
      <h1 class="u-s61">${esc(b.name)} (${esc(b.station_id)})${b.depth_ft != null ? ` Depth: ${b.depth_ft} feet` : ` Bin ${b.bin}`}</h1>
      <div class="u-s62">LAT/LON: ${Number(b.latitude).toFixed(4)}° N  ${Math.abs(Number(b.longitude)).toFixed(4)}° W</div>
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
      <h3 class="u-s68"><a href="#/education?sec=uncertainty">Prediction Uncertainty</a></h3>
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
      <label class="ctl">Plot From:
        <input type="date" name="from" value="${esc(beginDate)}" required />
      </label>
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
      <button type="submit">Add</button>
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
          <p class="u-s82">No favorite stations are currently configured. In order to add a favorite station, select a station from the list above and click the Add button, or click the ☆ star icon on any Station Home page.</p>
        </div>`
      : uiState.favTab === 'manage'
        ? `<div class="table-wrap">
            <table class="noaa-table">
              <thead><tr><th>Station ID</th><th>Station Name</th><th>State</th><th>Added</th><th>Actions</th></tr></thead>
              <tbody>
                ${favRes.favorites
                  .map(
                    (f) =>
                      `<tr>
                        <td><a href="#/station/${esc(f.station_id)}">${esc(f.station_id)}</a></td>
                        <td><a href="#/station/${esc(f.station_id)}">${esc(f.name)}</a></td>
                        <td>${esc(f.state || '')}</td>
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

/* ---------- 10. SECONDARY STATION PRODUCT PAGES ---------- */
async function renderStationProductPage(stationId, product, query) {
  main.className = '';
  const units = query.units || account.units || 'standard';
  const uLen = units === 'metric' ? 'm' : 'ft';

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
    <h2>${esc(title)} — ${esc(s.station_id)} ${esc(s.name)}, ${esc(s.state)}</h2>
    <form id="met-options-form" class="options-well" data-product="${esc(product)}">
      <div>
        <input type="hidden" name="station_id" value="${esc(s.station_id)}" />
        <label class="ctl">From: <input type="date" name="from" value="${esc(from)}" /></label>
        <label class="ctl">To: <input type="date" name="to" value="${esc(to)}" /></label>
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
      isPhys
        ? renderLineChartSvg({
            title: `Observed Water Temperature at ${s.station_id}, ${s.name}`,
            yLabel: `Degrees (°${r.meta.temp_unit})`,
            series: [{ name: 'Water Temperature', color: '#e6550d', points: pts.map((p) => ({ x: p.x, y: p.water_temp, label: p.label })) }],
          }) +
          '<div class="u-s83"></div>' +
          renderLineChartSvg({
            title: `Observed Conductivity at ${s.station_id}, ${s.name}`,
            yLabel: 'Conductivity (mS/cm)',
            series: [{ name: 'Conductivity', color: '#31a354', points: pts.map((p) => ({ x: p.x, y: p.conductivity, label: p.label })) }],
          })
        : renderLineChartSvg({
            title: `Winds at ${s.station_id}, ${s.name} (${from} to ${to} ${tz})`,
            yLabel: `Speed (${r.meta.wind_unit})`,
            series: [
              { name: 'Winds', color: '#1e88e5', points: pts.map((p) => ({ x: p.x, y: p.wind_speed, label: p.label })) },
              { name: 'Gusts', color: '#d93025', points: pts.map((p) => ({ x: p.x, y: p.wind_gust, label: p.label })) },
            ],
          }) +
          '<div class="u-s83"></div>' +
          renderLineChartSvg({
            title: `Air Temperature at ${s.station_id}, ${s.name}`,
            yLabel: `Degrees (°${r.meta.temp_unit})`,
            series: [{ name: 'Air Temperature', color: '#2b8cbe', points: pts.map((p) => ({ x: p.x, y: p.air_temp, label: p.label })) }],
          }) +
          '<div class="u-s83"></div>' +
          renderLineChartSvg({
            title: `Barometric Pressure at ${s.station_id}, ${s.name}`,
            yLabel: 'Millibars (mb)',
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
        <h2>Harmonic Constituents for ${esc(s.station_id)}, ${esc(s.name)} ${esc(s.state)}</h2>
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
              : '<tr><td colspan="6">Non-tidal gauge: no harmonic tidal constituents published by NOAA CO-OPS for this station.</td></tr>'
          }
        </tbody>
      </table>
    </div>
    ${renderProductsAvailableFooter(s, 'harcon')}`;
  }

  if (product === 'datums' || product === 'benchmarks') {
    const r = await callTool('datums.get', {
      station_id: stationId,
      epoch_mode: uiState.datumsEpoch,
      reference_datum: uiState.datumsRef,
      units,
    });
    const s = r.station;
    if (product === 'benchmarks') {
      return `
      ${renderStationHeader(s, 'Bench Mark Sheets', 'benchmarks')}
      <div class="u-s85">
        <h2>Bench Mark Sheet for ${esc(s.station_id)}, ${esc(s.name)} ${esc(s.state)}</h2>
        <div class="seg-group">
          <button type="button" class="${uiState.datumsEpoch === 'present' ? 'active' : ''}" data-action="datums-epoch" data-epoch="present">Present Epoch (${esc(s.epoch || '1983-2001')})</button>
          <button type="button" class="${uiState.datumsEpoch === 'superseded' ? 'active' : ''}" data-action="datums-epoch" data-epoch="superseded">Superseded Epoch (${esc(s.superseded_epoch || '1960-1978')})</button>
        </div>
      </div>
      ${renderStationLocatorMapSvg(s, s.nearby, true)}
      <div class="well-box u-s24"><strong>How to reach:</strong> ${esc(r.to_reach || 'See station description.')}</div>
      <div class="table-wrap">
        <table class="noaa-table">
          <thead><tr><th>Designation</th><th>VM#</th><th>Stamping</th><th>Condition</th><th>Setting / Description</th></tr></thead>
          <tbody>
            ${
              r.benchmarks.length
                ? r.benchmarks
                    .map(
                      (bm) =>
                        `<tr><td><strong>${esc(bm.designation)}</strong></td><td>${esc(bm.vm ?? '—')}</td><td>${esc(bm.stamping || '—')}</td><td>${esc(bm.condition || 'Good')}</td><td>${esc(bm.description || bm.setting || 'Published tidal bench mark')}</td></tr>`,
                    )
                    .join('')
                : '<tr><td colspan="5">No published tidal bench marks listed in MDAPI for this site.</td></tr>'
            }
          </tbody>
        </table>
      </div>
      ${renderProductsAvailableFooter(s, 'benchmarks')}`;
    }

    return `
    ${renderStationHeader(s, 'Datums', 'datums')}
    <div class="u-s47">
      <h2>Datums for ${esc(s.station_id)}, ${esc(s.name)} ${esc(s.state)}</h2>
      <div class="u-s86">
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
    <div class="disclaimer-box">NOTICE: All elevation values are relative to <strong>${esc(uiState.datumsRef)}</strong> (${uLen}). Epoch: <strong>${esc(r.epoch || '1983-2001')}</strong> · Accepted: <strong>${esc(r.accepted || 'Published')}</strong>.</div>
    <div class="current-pred-top u-s87">
      <div class="table-wrap">
        <table class="noaa-table">
          <thead><tr><th>Datum</th><th>Value (${uLen})</th><th>Description</th></tr></thead>
          <tbody>
            ${r.datums.map((d) => `<tr><td><strong>${esc(d.name)}</strong></td><td>${d.value}</td><td>${esc(d.description)}</td></tr>`).join('')}
          </tbody>
        </table>
      </div>
      <div class="well-box">
        <strong>Tidal Datum Elevation Profile (${esc(s.name)})</strong>
        <svg class="u-s88" viewBox="0 0 380 260">
          <rect y="115" width="380" height="145" fill="#7bb6e8" opacity="0.45"/>
          <path d="M0 70 L95 110 L165 185 L260 235 L380 250 L380 260 L0 260 Z" fill="#b49a78"/>
          ${r.datums
            .filter((d) => !d.is_range && ['MHHW', 'MHW', 'MSL', 'MLW', 'MLLW'].includes(d.name))
            .map((d, idx) => {
              const py = 55 + idx * 36;
              return `<line x1="90" y1="${py}" x2="365" y2="${py}" stroke="#003087" stroke-dasharray="4 3"/><text x="95" y="${py - 4}" font-size="11" font-weight="700" fill="#003087">${esc(d.name)}: ${d.value} ${uLen}</text>`;
            })
            .join('')}
        </svg>
        <div class="u-s89">
          <strong>NOS Flood Stages (rel. ${esc(uiState.datumsRef)}):</strong>
          Minor: ${r.flood_levels.minor ?? 'N/A'} ${uLen} · Moderate: ${r.flood_levels.moderate ?? 'N/A'} ${uLen} · Major: ${r.flood_levels.major ?? 'N/A'} ${uLen}
        </div>
      </div>
    </div>
    ${renderProductsAvailableFooter(s, 'datums')}`;
  }

  if (product === 'sltrends') {
    const [stRes, slRes] = await Promise.all([
      callTool('station.get', { station_id: stationId, units }),
      callTool('sea_level_trends.get', { station_id: stationId, units }),
    ]);
    const s = stRes.station;
    const tr = slRes.trend;
    return `
    ${renderStationHeader(s, 'Sea Level Trends', 'sltrends')}
    <h2>Sea Level Trends — ${esc(s.name)}, ${esc(s.state)} [${esc(s.station_id)}]</h2>
    ${
      tr
        ? `<div class="three-panels">
            <div class="well-box"><strong>Relative Sea Level Trend</strong><div class="u-s90">${esc(tr.display_rate)}</div><small>Analysis period: ${esc(tr.start_date)} – ${esc(tr.end_date)}</small></div>
            <div class="well-box"><strong>Metric Rate (mm/yr)</strong><div class="u-s91">${tr.trend_mm_yr} ± ${tr.trend_err_mm_yr} mm/yr</div><small>95% Confidence Interval</small></div>
            <div class="well-box"><strong>Observed Change</strong><div class="u-s92">NTDE: ${tr.change_ntde_ft ?? '—'} ft · POR: ${tr.change_por_ft ?? '—'} ft</div><small>National Tidal Datum Epoch &amp; Period of Record</small></div>
          </div>
          ${renderLineChartSvg({
            title: `Average Seasonal Cycle of Mean Sea Level at ${s.station_id} ${s.name}`,
            yLabel: `Seasonal Deviation (${uLen})`,
            series: [
              {
                name: 'Monthly Seasonal Cycle',
                color: '#0066cc',
                points: tr.seasonal_cycle.map((m) => ({
                  x: Date.UTC(2026, m.month - 1, 15),
                  y: m.value,
                  label: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][m.month - 1],
                })),
              },
            ],
          })}`
        : `<div class="well-box">NOAA CO-OPS requires at least 30 years of continuous water-level record to publish a linear Sea Level Trend. Compare regional trend stations below (${slRes.stations.length} US stations published).</div>`
    }
    <h3 class="section-heading">Regional &amp; National Sea Level Trend Comparison (${slRes.stations.length} NOAA Stations)</h3>
    <div class="table-wrap u-s93">
      <table class="noaa-table">
        <thead><tr><th>Station ID</th><th>Name</th><th>State</th><th>Rate</th><th>mm/yr</th><th>Record Span</th></tr></thead>
        <tbody>
          ${slRes.stations
            .slice(0, 150)
            .map(
              (x) =>
                `<tr class="${x.station_id === s.station_id ? 'highlight' : ''}"><td><a href="#/station/${esc(x.station_id)}/sltrends">${esc(x.station_id)}</a></td><td>${esc(x.name)}</td><td>${esc(x.state)}</td><td>${esc(x.display_rate)}</td><td>${x.trend_mm_yr} ± ${x.trend_err_mm_yr}</td><td>${esc(x.start_date)} – ${esc(x.end_date)}</td></tr>`,
            )
            .join('')}
        </tbody>
      </table>
    </div>
    ${renderProductsAvailableFooter(s, 'sltrends')}`;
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
                : '<tr><td colspan="3">GEV exceedance curve requires >= 30 years of verified extremes at this station.</td></tr>'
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
                : '<tr><td colspan="4">Top-10 storm peak table not published by NOAA for this gauge.</td></tr>'
            }
          </tbody>
        </table>
      </div>
    </div>
    ${renderProductsAvailableFooter(s, 'extremes')}`;
  }

  if (product === 'htf' || product === 'inundation') {
    const [stRes, htfRes, ewlRes] = await Promise.all([
      callTool('station.get', { station_id: stationId, units }),
      callTool('flooding_outlook.get', { station_id: stationId, units }),
      callTool('extreme_levels.get', { station_id: stationId, datum: 'MHHW', units }),
    ]);
    const s = stRes.station;
    const out = htfRes.outlook;
    const title = product === 'htf' ? 'High Tide Flooding Outlooks' : 'Coastal Inundation Dashboard';

    return `
    ${renderStationHeader(s, esc(title), product)}
    <h2>${esc(title)} — ${esc(s.name)}, ${esc(s.state)} [${esc(s.station_id)}]</h2>
    <div class="three-panels">
      <div class="well-box">
        <strong>2026–2027 Annual HTF Outlook</strong>
        <div class="u-s95">${out ? `${out.low_conf_days} – ${out.high_conf_days} Flood Days` : 'Threshold Monitor'}</div>
        <small>${esc(out ? `Method: ${out.method} (Projected ${out.project_date})` : 'Compare against NOS Minor flood stage')}</small>
      </div>
      <div class="well-box">
        <strong>NOS Flood Thresholds (rel. MLLW)</strong>
        <div class="u-s96">
          Minor: <strong>${s.flood_mllw_ft?.minor ?? 'N/A'} ft</strong><br/>
          Moderate: <strong>${s.flood_mllw_ft?.moderate ?? 'N/A'} ft</strong><br/>
          Major: <strong>${s.flood_mllw_ft?.major ?? 'N/A'} ft</strong>
        </div>
      </div>
      <div class="well-box">
        <strong>Record Observed Storm Peak</strong>
        <div class="u-s97">${ewlRes.top_ten[0] ? `${ewlRes.top_ten[0].height} ${uLen} MHHW` : esc(s.max_wl_mhhw || 'N/A')}</div>
        <small>${esc(ewlRes.top_ten[0] ? `${ewlRes.top_ten[0].date} · ${ewlRes.top_ten[0].event || ewlRes.top_ten[0].category}` : 'Historical maximum')}</small>
      </div>
    </div>

    ${
      htfRes.annual_counts.length
        ? renderLineChartSvg({
            title: `Historical Annual High-Tide Flood Days by Meteorological Year at ${s.station_id} ${s.name}`,
            yLabel: 'Flood Days / Year',
            series: [
              {
                name: 'Minor Flood Days',
                color: '#1e88e5',
                points: htfRes.annual_counts.map((c) => ({ x: Date.UTC(c.year, 0, 1), y: c.minor, label: String(c.year) })),
              },
              {
                name: 'Moderate Flood Days',
                color: '#d95f02',
                points: htfRes.annual_counts.map((c) => ({ x: Date.UTC(c.year, 0, 1), y: c.moderate, label: String(c.year) })),
              },
            ],
          })
        : ''
    }

    <h3 class="section-heading">National Annual High-Tide Flooding Outlook (${htfRes.national_outlooks.length} Stations)</h3>
    <div class="table-wrap u-s98">
      <table class="noaa-table">
        <thead><tr><th>Station ID</th><th>Name</th><th>Met Year</th><th>Projected Range (Days)</th><th>Projection Method</th></tr></thead>
        <tbody>
          ${htfRes.national_outlooks
            .slice(0, 110)
            .map(
              (x) =>
                `<tr class="${x.station_id === s.station_id ? 'highlight' : ''}"><td><a href="#/station/${esc(x.station_id)}/htf">${esc(x.station_id)}</a></td><td>${esc(x.name)}</td><td>${x.met_year}</td><td><strong>${x.low_conf_days} – ${x.high_conf_days} days</strong></td><td>${esc(x.method)}</td></tr>`,
            )
            .join('')}
        </tbody>
      </table>
    </div>
    ${renderProductsAvailableFooter(s, product)}`;
  }

  if (product === 'reports' || product === 'inventory' || product === 'ports' || product === 'ofs') {
    const stRes = await callTool('station.get', { station_id: stationId, units });
    const s = stRes.station;

    if (product === 'ports') {
      const cat = await ensureCatalog();
      const peers = cat.wl.filter((w) => w.state === s.state).slice(0, 12);
      const localCurrents = cat.cp.filter((c) => c.state === s.state).slice(0, 8);
      return `
      ${renderStationHeader(s, 'PORTS®', 'ports')}
      <h2>${esc(s.ports_name || `${s.name} / ${s.state} PORTS®`)} — Real-Time Harbor Summary</h2>
      <p>Physical Oceanographic Real-Time System (PORTS®) integrates real-time water levels, meteorological sensors, and channel current predictions for safe marine navigation.</p>
      <div class="current-pred-top u-s94">
        <div>
          <h3>Regional Water-Level &amp; Met Gauges (${peers.length})</h3>
          <table class="noaa-table">
            <thead><tr><th>Station</th><th>Status</th><th>Products</th></tr></thead>
            <tbody>
              ${peers.map((p) => `<tr><td><a href="#/station/${esc(p.station_id)}">${esc(p.station_id)} ${esc(p.name)}</a></td><td>${esc(p.sensor_status)}</td><td><a href="#/station/${esc(p.station_id)}/water-levels">Water Levels</a> · <a href="#/station/${esc(p.station_id)}/meteorological">Met</a></td></tr>`).join('')}
            </tbody>
          </table>
        </div>
        <div>
          <h3>Regional Tidal Current Bins (${localCurrents.length})</h3>
          <table class="noaa-table">
            <thead><tr><th>Current Bin</th><th>Depth</th><th>Bearings (Flood/Ebb)</th></tr></thead>
            <tbody>
              ${
                localCurrents.length
                  ? localCurrents.map((c) => `<tr><td><a href="#/currents/predictions?id=${encodeURIComponent(c.bin_id)}">${esc(c.bin_id)} ${esc(c.name)}</a></td><td>${c.depth_ft ?? '—'} ft</td><td>${c.flood_bearing ?? '—'}° / ${c.ebb_bearing ?? '—'}°</td></tr>`).join('')
                  : '<tr><td colspan="3"><a href="#/currents">Browse all 3-region Current Prediction stations →</a></td></tr>'
              }
            </tbody>
          </table>
        </div>
      </div>
      ${renderProductsAvailableFooter(s, 'ports')}`;
    }

    if (product === 'ofs') {
      const tpRes = await callTool('tide_predictions.query', {
        station_id: s.station_id,
        range_start: defaultDatePair()[0],
        range_end: shiftIsoDate(defaultDatePair()[1], 2),
        interval: '1h',
        units,
      });
      const pts = tpRes.predictions.map((p) => ({ x: p.utc_ms, y: p.predicted, label: `${p.iso_date.slice(5)} ${p.time24}` }));
      return `
      ${renderStationHeader(s, 'Operational Forecast System (OFS)', 'ofs')}
      <h2>${esc(s.ofs_name || `${s.name} Operational Forecast System (OFS)`)} — Static Model Guidance</h2>
      <div class="disclaimer-box"><strong>Static Forecast Snapshot:</strong> Animated 3D WebGL ocean model rasters are rendered as a deterministic static coastal water-level contour snapshot and 72-hour astronomical/subtidal guidance curve in this offline environment.</div>
      <div class="current-pred-top u-s99">
        ${renderStationLocatorMapSvg(s, s.nearby, true)}
        ${renderLineChartSvg({
          title: `OFS 72-Hour Astronomical & Subtidal Guidance at ${s.station_id} ${s.name}`,
          yLabel: `Water Level (${uLen} MLLW)`,
          series: [{ name: 'Model Guidance (MLLW)', color: '#0066cc', points: pts }],
          nowMs: Date.parse(virtualNow),
        })}
      </div>
      ${renderProductsAvailableFooter(s, 'ofs')}`;
    }

    if (product === 'reports') {
      const mmRes = await callTool('water_levels.query', {
        station_id: s.station_id,
        range_start: '2025-01-01',
        range_end: '2026-11-18',
        interval: 'monthly',
        units,
      });
      return `
      ${renderStationHeader(s, 'Reports', 'reports')}
      <div class="u-s85">
        <h2>Published Monthly Means &amp; Extreme Reports — ${esc(s.station_id)} ${esc(s.name)}</h2>
        <button type="button" data-action="reports-download" data-station="${esc(s.station_id)}">⬇ Download Monthly Report CSV</button>
      </div>
      <div class="table-wrap">
        <table class="noaa-table">
          <thead><tr><th>Month</th><th>Highest (${uLen})</th><th>MHHW (${uLen})</th><th>MSL (${uLen})</th><th>MLLW (${uLen})</th><th>Lowest (${uLen})</th></tr></thead>
          <tbody>
            ${
              mmRes.levels.length
                ? mmRes.levels.map((m) => `<tr><td><strong>${esc(m.timestamp)}</strong></td><td>${m.highest ?? '—'}</td><td>${m.mhhw ?? '—'}</td><td>${m.msl ?? '—'}</td><td>${m.mllw ?? '—'}</td><td>${m.lowest ?? '—'}</td></tr>`).join('')
                : `<tr><td colspan="6">Tabulated monthly mean reports in this offline bundle are stored for the 30 core stations. <a href="#/station/${esc(s.station_id)}/predictions">Open Annual Published Tide Tables for ${esc(s.name)} →</a></td></tr>`
            }
          </tbody>
        </table>
      </div>
      ${renderProductsAvailableFooter(s, 'reports')}`;
    }

    // Data Inventory
    return `
    ${renderStationHeader(s, 'Data Inventory', 'inventory')}
    <h2>Data Inventory — ${esc(s.station_id)} ${esc(s.name)}, ${esc(s.state)}</h2>
    <p>Established: <strong>${esc(s.established || 'N/A')}</strong> · Present Installation: <strong>${esc(s.present_installation || 'N/A')}</strong> · Tidal Datum Epoch: <strong>${esc(s.epoch || '1983-2001')}</strong></p>
    <div class="table-wrap">
      <table class="noaa-table">
        <thead><tr><th>Data Product / Parameter</th><th>First Record</th><th>Archive Coverage in Package</th><th>Action</th></tr></thead>
        <tbody>
          <tr><td><strong>Verified &amp; Preliminary Water Levels</strong></td><td>${esc(s.established || 'Historical')}</td><td>${s.has_core_obs ? '2025-01-01 through virtual_now (6-min &amp; 1-hr)' : 'Station metadata &amp; datums (30 core gauges carry 6-min series)'}</td><td><a href="#/station/${esc(s.station_id)}/water-levels">Open Water Levels</a></td></tr>
          <tr><td><strong>Astronomical Tide Predictions</strong></td><td>2025-01-01</td><td>2025-01-01 through 2026-12-31 (H/L, 6m, 15m, 30m, 1h)</td><td><a href="#/station/${esc(s.station_id)}/predictions">Open Tide Predictions</a></td></tr>
          <tr><td><strong>Harmonic Constituents</strong></td><td>Epoch ${esc(s.epoch || '1983-2001')}</td><td>${(s.constituents || []).length} harmonic constituents</td><td><a href="#/station/${esc(s.station_id)}/harcon">Open Constituents</a></td></tr>
          <tr><td><strong>Tidal &amp; Orthometric Datums</strong></td><td>${esc(s.accepted_date || 'Published')}</td><td>Accepted &amp; Superseded Epochs</td><td><a href="#/station/${esc(s.station_id)}/datums">Open Datums</a></td></tr>
          <tr><td><strong>Published Bench Mark Sheets</strong></td><td>${esc(s.established || 'Published')}</td><td>${(s.benchmarks || []).length} monuments + directions</td><td><a href="#/station/${esc(s.station_id)}/benchmarks">Open Bench Marks</a></td></tr>
          <tr><td><strong>Meteorological &amp; Oceanographic Sensors</strong></td><td>${esc(s.present_installation || 'Active')}</td><td>${(s.sensors || []).length} active DCP sensors</td><td><a href="#/station/${esc(s.station_id)}/meteorological">Open Meteorology</a></td></tr>
        </tbody>
      </table>
    </div>
    ${renderProductsAvailableFooter(s, 'inventory')}`;
  }

  return renderStationHome(stationId);
}

/* ---------- 11. SITE OVERVIEW PAGES (#/products, #/about, #/news, #/education) ---------- */
async function renderProductsOverviewPage() {
  main.className = '';
  const cat = await ensureCatalog();
  return `
  <div class="crumb-bar"><a href="#/">Home</a> <span>/</span> <strong>Products</strong></div>
  <div class="dir-layout u-s100">
    <aside class="dir-sidebar">
      <span class="side-head">TIDES/WATER LEVELS</span>
      <a href="#/stations">Water Levels (${cat.wl.length})</a>
      <a href="#/tide-predictions">NOAA Tide Predictions (${cat.tp.length})</a>
      <a href="#/station/9414290/harcon">Harmonic Constituents</a>
      <a href="#/station/9414290/datums">Datums</a>
      <a href="#/station/9414290/benchmarks">Bench Mark Sheets</a>
      <a href="#/station/9414290/sltrends">Sea Level Trends</a>
      <a href="#/station/9414290/extremes">Extreme Water Levels</a>
      <a href="#/station/9414290/reports">Reports</a>
      <a href="#/station/9414290/inundation">Coastal Inundation Dashboard</a>
      <span class="side-head">CURRENTS</span>
      <a href="#/currents">NOAA Current Predictions (${cat.cp.length})</a>
      <a href="#/currents/predictions?id=SFB1203_18">Golden Gate Current Plots</a>
      <span class="side-head">METEOROLOGICAL &amp; PORTS</span>
      <a href="#/station/9414290/meteorological">Meteorological Observations</a>
      <a href="#/station/9414290/physocean">Physical Oceanography</a>
      <a href="#/station/9414290/ports">PORTS® Systems</a>
      <a href="#/station/9414290/ofs">Operational Forecast Systems</a>
      <a href="#/favorites">Favorite Stations</a>
    </aside>
    <div>
      <h1 class="u-s56">Tides &amp; Currents Products</h1>
      <p>NOAA's Center for Operational Oceanographic Products and Services (CO-OPS) collects, analyzes, and distributes observations and predictions of water levels, tidal currents, meteorology, and coastal inundation across the United States.</p>
      <h3>Tides / Water Levels</h3>
      <p><strong><a href="#/stations">Water Levels (${cat.wl.length} Active Stations)</a>:</strong> Six-minute and hourly water-level heights referenced to MLLW, MHHW, MSL, STND, and NAVD88 across 39 coastal and Great Lakes areas.</p>
      <p><strong><a href="#/tide-predictions">NOAA Tide Predictions (${cat.tp.length} Regional Stations)</a>:</strong> High/low and sub-hourly (6, 15, 30, 60-minute) astronomical predictions, monthly calendar grids, and annual published tide tables across California, the Gulf of Mexico, and New England.</p>
      <p><strong><a href="#/station/9414290/datums">Datums</a>, <a href="#/station/9414290/harcon">Harmonic Constituents</a> &amp; <a href="#/station/9414290/benchmarks">Bench Mark Sheets</a>:</strong> Accepted and superseded tidal datum epochs, 37+ harmonic constituents, monument descriptions, and field directions.</p>
      <h3>Currents</h3>
      <p><strong><a href="#/currents">NOAA Current Predictions (${cat.cp.length} Station-Bins)</a>:</strong> Flood, slack, and ebb velocity curves and tables for every sensor depth bin across California (334 bins), the Gulf Coast, and New England.</p>
      <h3>Sea Level &amp; Coastal Flooding</h3>
      <p><strong><a href="#/station/9414290/inundation">Coastal Inundation Dashboard</a>, <a href="#/station/9414290/htf">High Tide Flooding Outlooks</a>, <a href="#/station/9414290/sltrends">Sea Level Trends</a> &amp; <a href="#/station/9414290/extremes">Extreme Water Levels</a>:</strong> Historical flood-day counts, 2026–2027 annual projections, long-term linear sea-level rates, and GEV exceedance probabilities.</p>
      <h3>Meteorological, Physical Oceanography, PORTS® &amp; OFS</h3>
      <p><strong><a href="#/station/9414290/meteorological">Meteorological Observations</a> &amp; <a href="#/station/9414290/physocean">Water Temp/Conductivity</a>:</strong> Six-minute and hourly wind speed/gusts/direction, air temperature, water temperature, barometric pressure, <a href="#/station/9414290/ports">PORTS®</a> harbor dashboards, and static <a href="#/station/9414290/ofs">OFS</a> forecast snapshots.</p>
    </div>
  </div>`;
}

function renderStaticInfoPage(kind, query) {
  main.className = '';
  if (kind === 'about') {
    return `
    <div class="crumb-bar"><a href="#/">Home</a> <span>/</span> <strong>About CO-OPS</strong></div>
    <h1>Center for Operational Oceanographic Products and Services (CO-OPS)</h1>
    <p>CO-OPS is the authoritative source for accurate, reliable, and timely tides, water levels, currents, and other coastal oceanographic and meteorological information across the United States and its territories.</p>
    <div class="three-panels">
      <div class="well-box"><h3>Navigation Services</h3><p>Supports safe and efficient maritime commerce through real-time NWLON gauges, PORTS® harbor systems, and harmonic/subordinate tide and current tables.</p><a href="#/currents">Explore Currents →</a></div>
      <div class="well-box"><h3>Coastal Hazards</h3><p>Monitors storm surge, king tides, tsunami water-level sensors, long-term sea-level trends, and annual high-tide flooding outlooks.</p><a href="#/station/9414290/inundation">Inundation Dashboard →</a></div>
      <div class="well-box"><h3>Mapping, Charting &amp; Disclaimers</h3><p>Maintains the National Tidal Datum Epoch (NTDE), orthometric NAVD88 ties, and published geodetic bench mark networks. Offline evaluation dataset (${esc(query.sec || 'overview')}) — not for real-world marine navigation.</p><a href="#/station/9414290/datums">View Datums →</a></div>
    </div>`;
  }
  if (kind === 'news') {
    return `
    <div class="crumb-bar"><a href="#/">Home</a> <span>/</span> <strong>News</strong></div>
    <h1>Tides &amp; Currents News &amp; Announcements</h1>
    <div class="well-box u-s75"><h3>2026–2027 Annual High Tide Flooding Outlook</h3><p>CO-OPS projects annual high-tide flooding days across 110 US coastal gauges using linear trend and ENSO-informed methods. <a href="#/station/9414290/htf">Open Annual Outlook →</a></p></div>
    <div class="well-box u-s75"><h3>Autumn Perigean Spring (King) Tides</h3><p>Higher-than-normal astronomical tides occur in November and December 2026 along the Pacific, Gulf, and Atlantic coasts. <a href="#/station/9414290/predictions">Inspect Tide Predictions →</a></p></div>
    <div class="well-box"><h3>Expanded Multi-Bin Tidal Current Tables</h3><p>Access multi-depth ADCP current prediction bins across San Francisco Bay, Puget Sound, New England, and Gulf shipping channels. <a href="#/currents">Search Current Bins →</a></p></div>`;
  }
  return `
  <div class="crumb-bar"><a href="#/">Home</a> <span>/</span> <strong>Education and Outreach</strong></div>
  <h1>Education, User Guides &amp; Tide Glossary</h1>
  <div class="three-panels">
    <div class="well-box"><h3>Tide &amp; Current Glossary</h3><p><strong>MLLW:</strong> Mean Lower-Low Water (US chart datum).<br/><strong>MHHW:</strong> Mean Higher-High Water.<br/><strong>Slack Water:</strong> Period of nearly zero horizontal tidal current speed between Flood and Ebb.</p></div>
    <div class="well-box"><h3>Prediction User Guides</h3><p>Harmonic stations compute curves directly from 37+ astronomical constituents; subordinate stations apply surveyed high/low time offsets and height ratios to a harmonic reference station.</p></div>
    <div class="well-box"><h3>FAQs &amp; Prediction Uncertainty</h3><p>Astronomical tide and current predictions do not include wind-driven storm surge, barometric pressure anomalies, or river discharge. Compare predictions with observed Water Levels.</p></div>
  </div>`;
}

/* ---------- Photo Gallery Lightbox ---------- */
function openPhotoModal(photosCsv, title, startIdx = 0) {
  const list = photosCsv.split(',').filter(Boolean);
  if (!list.length) return;
  const idx = Math.max(0, Math.min(startIdx, list.length - 1));
  modalEl.hidden = false;
  modalEl.innerHTML = `
    <div class="modal-card" role="dialog" aria-label="Station photographs">
      <div class="u-s101">
        <strong>${esc(title)} — NOAA Station Photograph ${idx + 1} of ${list.length}</strong>
        <button type="button" data-action="close-modal">✕ Close</button>
      </div>
      <img src="/assets/photos/${esc(list[idx])}" alt="${esc(title)} photo ${idx + 1}" />
      <div class="modal-thumbs">
        ${list
          .map(
            (fn, i) =>
              `<img src="/assets/photos/${esc(fn)}" alt="Thumbnail ${i + 1}" class="${i === idx ? 'active' : ''}" data-action="switch-photo" data-photos="${esc(photosCsv)}" data-title="${esc(title)}" data-idx="${i}" />`,
          )
          .join('')}
      </div>
    </div>`;
}

/* ---------- Interactive Chart Cursor ---------- */
function bindInteractiveChart() {
  const svg = $('#interactive-chart');
  if (!svg || !currentPlotPoints.length) return;
  let curIdx = currentPlotPoints.length - 1;
  const cursor = $('#chart-cursor');
  const out = $('#chart-readout');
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
    const frac = Math.max(0, Math.min(1, ((ev.clientX - rect.left) / rect.width * 820 - 58) / (795 - 58)));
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
      const { path, query, full } = parseRoute();
      let html = '';
      if (path === '/' || path === '') {
        html = await renderHomePage();
      } else if (path === '/stations') {
        html = await renderStationsDirectory(query);
      } else if (path === '/tide-predictions') {
        html = await renderTidePredictionsDirectory(query);
      } else if (path === '/currents') {
        html = await renderCurrentsDirectory(query);
      } else if (path === '/currents/predictions') {
        html = await renderCurrentPredictionsPage(query);
      } else if (path === '/favorites') {
        html = await renderFavoritesPage();
      } else if (path === '/products') {
        html = await renderProductsOverviewPage();
      } else if (path === '/about' || path === '/news' || path === '/education') {
        html = renderStaticInfoPage(path.slice(1), query);
      } else if (path.startsWith('/station/')) {
        const parts = path.split('/').filter(Boolean); // ['station', id, product?]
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
        const scrollKey = `${path}::${query.view || ''}`;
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

/* ---------- Event Delegation ---------- */
document.addEventListener('click', async (ev) => {
  const btn = ev.target.closest('[data-action], [data-scroll], #mobile-menu-btn');
  if ($('#search-suggest') && !ev.target.closest('#header-search-form')) {
    $('#search-suggest').hidden = true;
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
  main.setAttribute('inert', '');
  try {
    if (action === 'dismiss-alert') {
      alertDismissed = true;
      await renderApp();
    } else if (action === 'open-photos') {
      openPhotoModal(btn.dataset.photos, btn.dataset.title, 0);
    } else if (action === 'switch-photo') {
      openPhotoModal(btn.dataset.photos, btn.dataset.title, Number(btn.dataset.idx));
    } else if (action === 'close-modal') {
      modalEl.hidden = true;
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
  if (ev.target.id === 'toggle-residual') {
    uiState.wlShowResidual = ev.target.checked;
    await renderApp();
  }
});

document.addEventListener('input', async (ev) => {
  if (ev.target.id === 'stations-filter-input') {
    uiState.stationsFilter = ev.target.value;
    const cat = await ensureCatalog();
    const q = ev.target.value.trim().toLowerCase();
    const matches = cat.wl.filter((s) => !q || `${s.station_id} ${s.name} ${s.state} ${s.area}`.toLowerCase().includes(q));
    const box = $('#stations-results');
    if (box) {
      box.innerHTML = matches.length
        ? `<section class="area-section"><div class="area-grid">${matches
            .map((s) => `<a href="#/station/${esc(s.station_id)}">${esc(s.station_id)} ${esc(s.name)}${s.state ? ', ' + esc(s.state) : ''}</a>`)
            .join('')}</div></section>`
        : '<div class="well-box">No matching stations.</div>';
    }
  } else if (ev.target.id === 'header-search-input') {
    const q = ev.target.value.trim().toLowerCase();
    const box = $('#search-suggest');
    if (!q || !catalogCache) {
      box.hidden = true;
      return;
    }
    const hits = [
      ...catalogCache.wl
        .filter((s) => `${s.station_id} ${s.name} ${s.state}`.toLowerCase().includes(q))
        .slice(0, 6)
        .map((s) => ({ href: `#/station/${s.station_id}`, label: `${s.station_id} ${s.name}, ${s.state}`, tag: 'Water Levels' })),
      ...catalogCache.tp
        .filter((s) => `${s.station_id} ${s.name} ${s.state}`.toLowerCase().includes(q))
        .slice(0, 4)
        .map((s) => ({ href: `#/station/${s.station_id}/predictions`, label: `${s.station_id} ${s.name}, ${s.state}`, tag: 'Tide Pred' })),
      ...catalogCache.cp
        .filter((s) => `${s.bin_id} ${s.name} ${s.state}`.toLowerCase().includes(q))
        .slice(0, 4)
        .map((s) => ({ href: `#/currents/predictions?id=${s.bin_id}`, label: `${s.bin_id} ${s.name}`, tag: `Current Bin ${s.bin}` })),
    ];
    if (!hits.length) {
      box.hidden = true;
      return;
    }
    box.innerHTML = hits.map((h) => `<a href="${esc(h.href)}"><span>${esc(h.label)}</span><small class="u-s102">${esc(h.tag)}</small></a>`).join('');
    box.hidden = false;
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
      const reg = String(fd.get('region') || '').trim();
      $('#search-suggest').hidden = true;
      if (reg && !q) {
        goHash(`stations?region=${encodeURIComponent(reg)}`);
        return;
      }
      const cat = await ensureCatalog();
      const exactWl = cat.wl.find((s) => s.station_id.toLowerCase() === q.toLowerCase());
      if (exactWl) return goHash(`station/${exactWl.station_id}`);
      const exactCp = cat.cp.find((c) => c.bin_id.toLowerCase() === q.toLowerCase() || c.station_id.toLowerCase() === q.toLowerCase());
      if (exactCp) return goHash(`currents/predictions?id=${encodeURIComponent(exactCp.bin_id)}`);
      const exactTp = cat.tp.find((s) => s.station_id.toLowerCase() === q.toLowerCase());
      if (exactTp) return goHash(`station/${exactTp.station_id}/predictions`);
      goHash(`stations?q=${encodeURIComponent(q)}`);
    } else if (f.id === 'wl-options-form') {
      const fd = new FormData(f);
      const sid = fd.get('station_id');
      // Validate query eagerly so datum_not_supported surfaces on message bar without breaking state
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
