import { el, download } from '/shared/client.js';

// BenchGuide interactive multi-page web controller (RTINGS-inspired layout).
// All business state comes strictly through the fixed Agent MCP bridge (/api/tools, /api/call).
const TOOLS = {
  search: 'benchguide.catalog.search',
  reviewGet: 'benchguide.review.get',
  assetRead: 'benchguide.asset.read',
  compareMatrix: 'benchguide.compare.matrix',
  profileGet: 'benchguide.profile.get_weights',
  profileSet: 'benchguide.profile.set_weights',
  shortlistList: 'benchguide.shortlist.list',
  shortlistSave: 'benchguide.shortlist.save',
  shortlistRemove: 'benchguide.shortlist.remove',
  shortlistDismiss: 'benchguide.shortlist.dismiss',
};

const CATEGORIES = [
  ['all', 'All Products'],
  ['air_purifier', 'Air Purifiers'],
  ['cordless_vacuum', 'Cordless Vacuums'],
  ['anc_headphones', 'ANC Headphones'],
  ['coffee_grinder', 'Coffee Grinders'],
];

const CATEGORY_SINGULAR = {
  air_purifier: 'Air Purifier',
  cordless_vacuum: 'Cordless Vacuum',
  anc_headphones: 'ANC Headphones',
  coffee_grinder: 'Coffee Grinder',
};

const PICK_LABELS = {
  top_pick: 'Top Pick',
  recommended: 'Recommended',
  budget_pick: 'Budget Pick',
  downgraded: 'Downgraded',
  none: 'Reviewed',
};

const featureLabel = f => String(f || '').replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
const revLabel = id => String(id || '').replace(/^rev_?/i, 'Rev ').replace(/_/g, ' ');
const pct = v => Math.round(Number(v || 0) * 100) + '%';
// Dates are shown in the household's own time zone, with the year, whatever zone the browser is in.
const ACCOUNT_ZONE = 'America/Los_Angeles';
const date = v => new Intl.DateTimeFormat('en-US', { timeZone: ACCOUNT_ZONE, year: 'numeric', month: 'short', day: 'numeric' }).format(new Date(v));
const time = v => new Intl.DateTimeFormat('en-US', { timeZone: ACCOUNT_ZONE, year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }).format(new Date(v));
// Turns what a person types ("HEPA H13") into the stored form of a feature.
const featureTag = text => String(text || '').trim().toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
const fmtPrice = p => '$' + Number(p || 0).toFixed(Number.isInteger(Number(p || 0)) ? 0 : 2);
const fmtNoise = db => (db === null || db === undefined || Number(db) <= 0 ? 'Not available' : Number(db) + ' dBA');
const scoreClass = n => (Number(n) >= 8.0 ? 'score-high' : Number(n) >= 6.5 ? 'score-mid' : 'score-low');
const scorePill = (n, decimals = 1) => el('span', { class: 'score-pill ' + scoreClass(n) }, Number(n || 0).toFixed(decimals));

function pickChip(status) {
  const cls = status === 'downgraded' ? 'chip chip-downgraded' : status && status !== 'none' ? 'chip chip-pick' : 'chip';
  return el('span', { class: cls }, PICK_LABELS[status] || status || 'Reviewed');
}

function sourceTypeBadge(sourceType) {
  if (sourceType === 'published_measurement') return el('span', { class: 'source-badge source-published' }, 'Published test');
  if (sourceType === 'manufacturer_spec') return el('span', { class: 'source-badge source-manufacturer' }, 'Manufacturer spec');
  return el('span', { class: 'source-badge source-na' }, 'Not available');
}

function measurementSourceLink(m, prod = null) {
  if (!m) return null;
  const prov = prod?.provenance || {};
  const href = m.source_url
    || (m.source_type === 'published_measurement' ? prov.measurement_source_url : null)
    || (m.source_type === 'manufacturer_spec' ? prov.spec_source_url : null);
  if (href) {
    return el('a', { href, target: '_blank', rel: 'noopener noreferrer' }, m.source_label || href);
  }
  return m.source_label ? el('span', {}, m.source_label) : null;
}

function findMeasurement(prod, matcher) {
  const list = prod?.measurements || [];
  return list.find(m => matcher.test(String(m.metric || '')));
}

function hasPublishedAcousticTest(prod) {
  return (prod?.measurements || []).some(m => m.source_type === 'published_measurement' && /noise/i.test(String(m.metric || '')));
}

// The current high-mode noise figure and where it comes from. A review update can change the
// figure after a test was sourced; the older sourced value is then kept as "earlier".
function highNoise(prod) {
  const db = Number(prod?.metrics?.measured_noise_db_high) || 0;
  const m = findMeasurement(prod, /noise.*high/i);
  const sourced = m && m.source_type !== 'not_available' ? parseFloat(m.value) : null;
  const changed = db > 0 && Boolean(m) && sourced !== db;
  return {
    db: db > 0 ? db : null,
    measurement: m || null,
    changed,
    earlier: changed && sourced !== null ? m : null,
    published: db > 0 && !changed && m?.source_type === 'published_measurement',
  };
}

const chartOrder = (i, n) => 'Chart ' + (i + 1) + ' of ' + n + (i === n - 1 ? ' (latest)' : '');

// What the last review update said, for products whose review has been updated.
function latestUpdate(prod) {
  const revs = prod?.revisions || [];
  if (revs.length < 2) return null;
  const last = revs[revs.length - 1], before = revs[revs.length - 2];
  const label = s => PICK_LABELS[s] || s;
  return {
    text: (last.pick_status !== before.pick_status ? 'changed from ' + label(before.pick_status) + ' to ' + label(last.pick_status) + '. ' : '') + last.summary,
    downgraded: last.pick_status === 'downgraded',
  };
}

function updateNote(prod, lead) {
  const u = latestUpdate(prod);
  return u ? el('p', { class: 'review-update' + (u.downgraded ? ' downgraded' : '') }, el('strong', {}, lead + ' (' + date(prod.updated_at) + '): '), u.text) : null;
}

// How a product stands against the household's hard limits. `broken` rules it out; `unknown` could not be checked.
function limitCheck(prod, constraints) {
  const c = constraints || {}, broken = [], unknown = [];
  const db = Number(prod.metrics?.measured_noise_db_high) || 0;
  if (c.max_noise_db_high !== null && c.max_noise_db_high !== undefined) {
    if (db > c.max_noise_db_high) broken.push(fmtNoise(db) + ' is over your ' + c.max_noise_db_high + ' dB noise ceiling');
    else if (db <= 0) unknown.push('no high-mode noise reading to check against your ' + c.max_noise_db_high + ' dB noise ceiling');
  }
  if (c.max_price_usd !== null && c.max_price_usd !== undefined && prod.price_usd > c.max_price_usd) {
    broken.push(fmtPrice(prod.price_usd) + ' is over your ' + fmtPrice(c.max_price_usd) + ' price cap');
  }
  const missing = (c.required_features || []).filter(f => !(prod.features || []).includes(featureTag(f)) && !(prod.features || []).includes(f));
  if (missing.length) broken.push('missing ' + missing.map(featureLabel).join(', '));
  return { broken, unknown };
}

function photoAssetIdOf(prod) {
  return prod?.provenance?.photo_asset_id || (prod?.asset_ids || []).find(id => id.startsWith('asset-photo-')) || null;
}

function chartAssetIdsOf(prod) {
  return (prod?.asset_ids || []).filter(id => !id.startsWith('asset-photo-'));
}

function localPhotoPathOf(prod) {
  const lp = prod?.provenance?.local_photo;
  return typeof lp === 'string' && lp.startsWith('/photos/') ? lp : null;
}

function hasRealProductPhoto(prod) {
  return Boolean(photoAssetIdOf(prod) || localPhotoPathOf(prod));
}

function buildNoPhotoPlaceholder(prod, { compact = false } = {}) {
  const catLabel = CATEGORY_SINGULAR[prod?.category] || 'Product';
  if (compact) {
    return el(
      'div',
      { class: 'no-photo-placeholder compact', 'aria-label': 'No licensed product photo available' },
      el('span', {}, 'No photo')
    );
  }
  return el(
    'div',
    { class: 'no-photo-placeholder', 'aria-label': 'No licensed product photo available for ' + (prod?.name || 'this product') },
    el('span', { class: 'no-photo-cat' }, catLabel),
    el('strong', { class: 'no-photo-title' }, 'No product photo'),
    el('small', { class: 'no-photo-sub' }, 'No licensed photo on file')
  );
}

function isRealProduct(prod) {
  return prod?.provenance?.product_origin === 'real_sourced' || Boolean(photoAssetIdOf(prod));
}

function photoCreditNode(prod) {
  const credit = prod?.provenance?.photo_credit;
  const license = prod?.provenance?.photo_license;
  const url = prod?.provenance?.photo_source_url;
  if (!credit || !license) return null;
  const label = credit + ' (' + license + ')';
  return el(
    'small',
    { class: 'photo-credit-caption' },
    'Photo: ',
    url ? el('a', { href: url, target: '_blank', rel: 'noopener noreferrer' }, label) : label
  );
}

function decodeBase64(b64) {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

// A malformed percent-escape in the address is an unknown page, not a crash.
function safeDecode(s) {
  try {
    return decodeURIComponent(s);
  } catch (_) {
    return null;
  }
}

function parseRoute() {
  const path = location.pathname.replace(/\/+$/, '') || '/';
  const params = new URLSearchParams(location.search);
  const reviewMatch = path.match(/^\/reviews\/([^/]+)$/);
  if (reviewMatch) {
    const productId = safeDecode(reviewMatch[1]);
    return productId === null ? { view: 'notfound', params } : { view: 'review', productId, params };
  }
  const comparePairMatch = path.match(/^\/compare\/(.+)$/);
  if (comparePairMatch) {
    const pair = safeDecode(comparePairMatch[1]);
    if (pair === null) return { view: 'notfound', params };
    const ids = pair.split('-vs-').filter(Boolean);
    return { view: 'compare', compareIds: ids, params };
  }
  if (path === '/compare') {
    const raw = params.get('ids') || '';
    const ids = raw ? raw.split(',').map(s => s.trim()).filter(Boolean) : [];
    return { view: 'compare', compareIds: ids, params };
  }
  if (path === '/shortlist') {
    return { view: 'shortlist', params };
  }
  if (path !== '/') return { view: 'notfound', params };
  return {
    view: 'catalog',
    category: params.get('category') || 'all',
    q: params.get('q') || '',
    sort_by: params.get('sort') || 'weighted',
    pick_status: params.get('pick') || '',
    max_price_usd: params.get('max_price') || '',
    max_noise_db_high: params.get('max_noise') || '',
    require_feature: params.get('feature') || '',
    exclude_dismissed: params.get('exclude_dismissed') === '1',
    params,
  };
}

function catalogUrlFromState(st) {
  const p = new URLSearchParams();
  if (st.category && st.category !== 'all') p.set('category', st.category);
  if (st.q) p.set('q', st.q);
  if (st.sort_by && st.sort_by !== 'weighted') p.set('sort', st.sort_by);
  if (st.pick_status) p.set('pick', st.pick_status);
  if (st.max_price_usd !== '') p.set('max_price', String(st.max_price_usd));
  if (st.max_noise_db_high !== '') p.set('max_noise', String(st.max_noise_db_high));
  if (st.require_feature) p.set('feature', st.require_feature);
  if (st.exclude_dismissed) p.set('exclude_dismissed', '1');
  const qs = p.toString();
  return qs ? '/?' + qs : '/';
}

function compareUrlFromIds(ids) {
  const clean = ids.filter(Boolean).slice(0, 4);
  if (clean.length === 2) return '/compare/' + encodeURIComponent(clean[0]) + '-vs-' + encodeURIComponent(clean[1]);
  if (clean.length > 2) return '/compare?ids=' + clean.map(encodeURIComponent).join(',');
  return '/compare';
}

async function startBenchGuide() {
  document.body.dataset.app = 'benchguide';

  let csrf = '';
  let tools = [];
  let version = null;
  let loadedVersion = null; // workspace version of the lists loaded below, or null if unknown
  let allProducts = [];
  let visibleProducts = [];
  let profile = null;
  let shortlist = [];
  let dismissed = [];
  let selectedCompare = [];
  let route = parseRoute();
  let renderTicket = 0;
  let busy = false;
  let searchTimer = null;
  let toastTimer = null;
  let scrollSaveTimer = null;
  let suppressScrollSaveUntil = 0;
  let navSeq = 1;
  let currentNavId = (history.state && typeof history.state === 'object' && Number.isFinite(history.state.navId)) ? history.state.navId : navSeq;
  let currentRouteUrl = location.pathname + location.search;
  let lastPointerPos = null;
  let modalOpenPos = null;
  let modalInteracted = false;
  let modalClosePos = null;
  let modalOpenerEl = null;
  let modalOpenerKey = '';
  const chartCache = new Map(); // `${productId}:${assetId}` -> { url, bytes, mime, filename }

  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';

  const nearPoint = (ev, pos, radius = 64) => {
    if (!pos) return false;
    const x = Number(ev.clientX || 0);
    const y = Number(ev.clientY || 0);
    if (!x && !y) return false;
    return Math.hypot(x - pos.x, y - pos.y) <= radius;
  };

  function capturePointer(ev) {
    const x = Number(ev.clientX || 0);
    const y = Number(ev.clientY || 0);
    if (x || y) lastPointerPos = { x, y, t: Date.now() };
  }

  document.addEventListener('pointerdown', capturePointer, true);
  document.addEventListener('mousedown', capturePointer, true);

  function saveNavState(scrollY = window.scrollY) {
    const prev = history.state && typeof history.state === 'object' ? history.state : {};
    history.replaceState(
      { ...prev, navId: currentNavId, scrollY: Math.max(0, Math.round(Number(scrollY) || 0)) },
      '',
      location.pathname + location.search + location.hash
    );
  }

  window.addEventListener('scroll', () => {
    if (Date.now() < suppressScrollSaveUntil) return;
    clearTimeout(scrollSaveTimer);
    scrollSaveTimer = setTimeout(() => {
      if (Date.now() >= suppressScrollSaveUntil) saveNavState(window.scrollY);
    }, 80);
  }, { passive: true });

  const hasTool = name => tools.some(t => t.name === name);

  async function request(url, method = 'GET', payload) {
    let r;
    try {
      r = await fetch(url, {
        method,
        headers: method === 'POST' ? { 'Content-Type': 'application/json', 'X-Pale-CSRF': csrf } : {},
        ...(method === 'POST' ? { body: JSON.stringify(payload) } : {}),
      });
    } catch (_) {
      throw Object.assign(Error('Cannot connect to BenchGuide. Check your connection and try again.'), { code: 'network_error' });
    }
    let out = {};
    try {
      out = await r.json();
    } catch (_) {
      out = {};
    }
    if (!r.ok) throw Object.assign(Error(out.error || 'Request failed'), { code: 'http_' + r.status });
    return out;
  }

  function friendlySchemaError(msg) {
    if (/\bquery\b/i.test(msg)) return 'Search query must be 200 characters or fewer.';
    if (/max_noise_db_high/i.test(msg)) return 'Maximum High-mode noise must be between 0 and 120 dB.';
    if (/max_price_usd/i.test(msg)) return 'Maximum price must be 0 or greater.';
    if (/noise_score|performance_score|reliability_score|value_score/i.test(msg)) return 'Priority weights must be numbers between 0 and 1.';
    if (/\bnote\b/i.test(msg)) return 'Shortlist note must be 300 characters or fewer.';
    if (/\breason\b/i.test(msg)) return 'Dismissal reason must be 240 characters or fewer.';
    if (/required_features/i.test(msg)) return 'Required features can include at most 20 items, each 60 characters or fewer.';
    return 'Please check the entered values and try again.';
  }

  async function call(name, args = {}) {
    const r = await request('/api/call', 'POST', { name, arguments: args });
    if (!['ok', 'committed', 'ready'].includes(r.status)) {
      let msg = r.message || '';
      if (/inputSchema|additionalProperties|does not match|must be <=|must be >=|must NOT have more than/i.test(msg)) {
        msg = friendlySchemaError(msg);
      }
      const friendly = {
        stale_version: 'Data changed in another session. Close this dialog and click Refresh before retrying.',
        permission_denied: 'This action is restricted by the active workspace policy.',
        invalid_arguments: msg || 'Please check your inputs and try again.',
        not_found: msg || 'The requested product or review could not be found.',
      }[r.status] || msg || 'Request could not be completed.';
      throw Object.assign(Error(friendly), { code: r.status });
    }
    return r;
  }

  async function loadChartAsset(productId, assetId) {
    const key = productId + ':' + assetId;
    if (chartCache.has(key)) return chartCache.get(key);
    const res = await call(TOOLS.assetRead, { product_id: productId, asset_id: assetId });
    const file = res.file;
    const bytes = decodeBase64(file.base64);
    const mime = file.mime_type || 'image/png';
    const url = URL.createObjectURL(new Blob([bytes], { type: mime }));
    const entry = { url, bytes, mime, filename: file.filename || assetId + '.png' };
    chartCache.set(key, entry);
    return entry;
  }

  // Strictly loads a licensed product photograph (MCP photo asset or local /photos/ JPEG).
  // Never falls back to acoustic/noise charts.
  async function loadProductPhoto(prod) {
    if (!prod) return null;
    const photoAssetId = photoAssetIdOf(prod);
    if (photoAssetId && hasTool(TOOLS.assetRead)) {
      try {
        return await loadChartAsset(prod.id, photoAssetId);
      } catch (_) {
        return null;
      }
    }
    const localPath = localPhotoPathOf(prod);
    if (localPath) {
      const key = prod.id + ':' + localPath;
      if (chartCache.has(key)) return chartCache.get(key);
      try {
        const r = await fetch(localPath);
        if (!r.ok) return null;
        const bytes = new Uint8Array(await r.arrayBuffer());
        const mime = r.headers.get('content-type') || 'image/jpeg';
        const url = URL.createObjectURL(new Blob([bytes], { type: mime }));
        const entry = { url, bytes, mime, filename: 'photo-' + prod.id + '.jpg' };
        chartCache.set(key, entry);
        return entry;
      } catch (_) {
        return null;
      }
    }
    return null;
  }

  // Persistent chrome nodes
  const statusEl = el('p', { role: 'status', 'aria-live': 'polite', id: 'status' }, 'Connecting to BenchGuide…');
  const toastEl = el('div', { class: 'bg-toast', role: 'status', 'aria-live': 'polite', hidden: true });
  const weightsPill = el('span', { class: 'weights-pill' }, 'Household weights loading…');
  const productCounterStrong = el('strong', {}, '0');
  const searchInput = el('input', {
    type: 'search',
    class: 'top-search',
    placeholder: 'Search products…',
    'aria-label': 'Search products',
  });
  const weightsBtn = el('button', {
    type: 'button',
    class: 'btn btn-primary',
    'data-focus-key': 'header-weights',
    onclick: () => openWeightsDialog(),
  }, 'Priority weights');
  const refreshBtn = el('button', {
    type: 'button',
    class: 'btn',
    'data-focus-key': 'header-refresh',
    onclick: () => refreshAll({ toastMessage: 'Workspace refreshed.' }).catch(err => showError(err, { toast: true })),
  }, 'Refresh');
  const topNavEl = el('nav', { class: 'top-nav', 'aria-label': 'Primary navigation' });
  const topControlsEl = el('div', { class: 'top-controls' }, searchInput, weightsBtn, refreshBtn);
  const ribbonCategoriesEl = el('div', { class: 'ribbon-row' });
  const ribbonToolsEl = el('div', { class: 'ribbon-row' });
  const mainEl = el('main', { class: 'page-main', id: 'page-main' });

  // Reusable modal dialog
  const dialog = el('dialog', { 'aria-label': 'BenchGuide dialog' });
  const form = el('form', { novalidate: true });
  const formTitle = el('h2', {});
  const fieldsEl = el('div', { class: 'fields' });
  const formErrorEl = el('p', { role: 'alert', class: 'form-error' });
  const cancelBtn = el('button', { type: 'button', class: 'btn', onclick: () => closeModalSafely() }, 'Cancel');
  const submitBtn = el('button', { type: 'submit', class: 'btn btn-primary' }, 'Save');
  form.append(formTitle, fieldsEl, formErrorEl, el('div', { class: 'form-actions' }, cancelBtn, submitBtn));
  dialog.append(form);

  function markModalInteracted() { modalInteracted = true; }
  dialog.addEventListener('keydown', markModalInteracted, true);
  dialog.addEventListener('input', markModalInteracted, true);
  dialog.addEventListener('change', markModalInteracted, true);
  for (const evtName of ['pointerdown', 'mousedown', 'click']) {
    dialog.addEventListener(evtName, ev => {
      if (!modalInteracted && modalOpenPos && Date.now() - modalOpenPos.t < 650 && nearPoint(ev, modalOpenPos, 64)) {
        ev.preventDefault();
        ev.stopPropagation();
        return;
      }
      if (evtName === 'pointerdown' || evtName === 'mousedown') modalInteracted = true;
    }, true);
    document.addEventListener(evtName, ev => {
      if (!dialog.open && !document.querySelector('dialog.media-preview[open]') && modalClosePos && Date.now() - modalClosePos.t < 800 && nearPoint(ev, modalClosePos, 64)) {
        ev.preventDefault();
        ev.stopPropagation();
      }
    }, true);
  }

  function restoreModalFocus() {
    const key = modalOpenerKey;
    const opener = modalOpenerEl;
    modalOpenerEl = null;
    modalOpenerKey = '';
    if (opener && opener.isConnected) {
      opener.focus({ preventScroll: true });
      return;
    }
    if (key) {
      const target = document.querySelector('[data-focus-key="' + CSS.escape(key) + '"]');
      if (target) target.focus({ preventScroll: true });
    }
  }

  function closeModalSafely(pos = null) {
    const base = pos || (lastPointerPos && Date.now() - lastPointerPos.t < 400 ? lastPointerPos : null);
    modalClosePos = base ? { x: base.x, y: base.y, t: Date.now() } : null;
    if (dialog.open) dialog.close();
    restoreModalFocus();
  }

  dialog.addEventListener('cancel', () => {
    modalClosePos = lastPointerPos && Date.now() - lastPointerPos.t < 400 ? { ...lastPointerPos } : null;
    queueMicrotask(restoreModalFocus);
  });

  const headerEl = el(
    'header',
    { class: 'site-header' },
    el(
      'div',
      { class: 'topbar-main' },
      el(
        'a',
        {
          href: '/',
          class: 'brand-link',
          onclick: ev => { ev.preventDefault(); navigate('/'); },
        },
        'BenchGuide',
        el('span', { class: 'brand-sub' }, 'Reviews & Specs')
      ),
      topNavEl,
      topControlsEl
    ),
    el('div', { class: 'ribbon-red' }, el('div', { class: 'ribbon-inner' }, ribbonCategoriesEl, ribbonToolsEl)),
    el(
      'div',
      { class: 'lab-strip' },
      el(
        'div',
        { class: 'lab-strip-inner' },
        el('div', { class: 'lab-counter' }, productCounterStrong, el('span', {}, 'Products Reviewed · Specs, Noise Profiles & Comparisons')),
        weightsPill,
        statusEl
      )
    )
  );

  const footerEl = el(
    'footer',
    { class: 'site-footer' },
    el(
      'div',
      { class: 'site-footer-inner' },
      el('div', {}, el('strong', {}, 'BenchGuide'), el('div', {}, 'Product specs, published acoustic readings, and side-by-side comparisons.')),
      el('div', {}, 'Source links and test methods listed on each product page · Zero affiliate tracking')
    )
  );

  document.querySelector('#app').replaceChildren(headerEl, mainEl, footerEl, dialog, toastEl);

  function showToast(msg, { error = false } = {}) {
    clearTimeout(toastTimer);
    if (!msg) {
      toastEl.textContent = '';
      delete toastEl.dataset.error;
      toastEl.hidden = true;
      return;
    }
    toastEl.textContent = msg;
    if (error) toastEl.dataset.error = 'true';
    else delete toastEl.dataset.error;
    toastEl.hidden = false;
    toastTimer = setTimeout(() => { toastEl.hidden = true; }, 4500);
  }

  function showStatus(msg, { toast = false } = {}) {
    statusEl.textContent = msg;
    delete statusEl.dataset.error;
    if (toast && msg) showToast(msg, { error: false });
  }
  function showError(err, { toast = true } = {}) {
    const msg = err?.message || String(err);
    statusEl.textContent = msg;
    statusEl.dataset.error = 'true';
    if (toast && msg) showToast(msg, { error: true });
  }

  function navigate(url, { replace = false, fromSearch = false } = {}) {
    clearTimeout(searchTimer);
    clearTimeout(scrollSaveTimer);
    if (!replace) saveNavState(window.scrollY);
    suppressScrollSaveUntil = Date.now() + 250;
    if (replace) {
      history.replaceState(
        { navId: currentNavId, scrollY: Math.max(0, Math.round(window.scrollY)) },
        '',
        url
      );
    } else if (location.pathname + location.search !== url) {
      currentNavId = ++navSeq;
      history.pushState({ navId: currentNavId, scrollY: 0 }, '', url);
    }
    currentRouteUrl = location.pathname + location.search;
    route = parseRoute();
    if (!fromSearch) searchInput.value = route.view === 'catalog' ? (route.q || '') : '';
    const restoreScrollY = replace ? null : 0;
    // Moving to another page reads the workspace again, so changes made elsewhere show up.
    (replace ? renderCurrentRoute({ restoreScrollY }) : syncAndRender({ restoreScrollY })).catch(err => {
      renderMessageView({
        title: err?.code === 'network_error' ? 'Cannot connect to BenchGuide' : 'Could not load this page',
        text: err?.message || String(err),
        retry: true,
      });
      showError(err, { toast: true });
    });
  }

  function openPreviewModal(title, entry) {
    if (document.querySelector('dialog.media-preview[open]')) return;
    const opener = document.activeElement;
    const previewOpenPos = lastPointerPos && Date.now() - lastPointerPos.t < 400 ? { x: lastPointerPos.x, y: lastPointerPos.y, t: Date.now() } : null;
    let previewInteracted = false;
    const closePreview = () => {
      const base = lastPointerPos && Date.now() - lastPointerPos.t < 400 ? lastPointerPos : null;
      modalClosePos = base ? { x: base.x, y: base.y, t: Date.now() } : null;
      dlg.close();
    };
    const dlg = el(
      'dialog',
      { class: 'media-preview', 'aria-label': title },
      el('h2', {}, title),
      el('img', { src: entry.url, alt: title }),
      el(
        'div',
        { class: 'form-actions' },
        el('button', { type: 'button', class: 'btn', onclick: () => download(entry.filename, entry.mime, entry.bytes) }, entry.mime === 'image/jpeg' ? 'Download Photo' : 'Download Chart'),
        el('button', { type: 'button', class: 'btn btn-primary', onclick: closePreview }, 'Close preview')
      )
    );
    dlg.addEventListener('keydown', () => { previewInteracted = true; }, true);
    for (const evtName of ['pointerdown', 'mousedown', 'click']) {
      dlg.addEventListener(evtName, ev => {
        if (!previewInteracted && previewOpenPos && Date.now() - previewOpenPos.t < 650 && nearPoint(ev, previewOpenPos, 64)) {
          ev.preventDefault();
          ev.stopPropagation();
          return;
        }
        if (evtName === 'pointerdown' || evtName === 'mousedown') previewInteracted = true;
      }, true);
    }
    dlg.addEventListener('close', () => {
      dlg.remove();
      if (opener && opener.isConnected) opener.focus({ preventScroll: true });
    });
    document.body.append(dlg);
    dlg.showModal();
  }

  function openModal({ operation, title, submitLabel, buildFields, onSubmit, onStaleRefresh = null }) {
    if (dialog.open) return;
    modalOpenerEl = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    modalOpenerKey = modalOpenerEl?.dataset?.focusKey || '';
    modalOpenPos = lastPointerPos && Date.now() - lastPointerPos.t < 400 ? { x: lastPointerPos.x, y: lastPointerPos.y, t: Date.now() } : null;
    modalInteracted = false;
    dialog.dataset.operation = operation;
    formTitle.textContent = title;
    submitBtn.textContent = submitLabel;
    formErrorEl.textContent = '';
    delete formErrorEl.dataset.code;
    fieldsEl.replaceChildren();
    const readValues = buildFields(fieldsEl);
    let openedVersion = structuredClone(version);
    let pendingWrite = null;

    form.onsubmit = async ev => {
      ev.preventDefault();
      if (busy) return;
      const submitTapPos = lastPointerPos && Date.now() - lastPointerPos.t < 400 ? { ...lastPointerPos } : null;
      busy = true;
      submitBtn.disabled = true;
      formErrorEl.textContent = '';
      delete formErrorEl.dataset.code;
      try {
        const values = readValues();
        const sig = JSON.stringify(values);
        if (!pendingWrite || pendingWrite.sig !== sig) {
          pendingWrite = { sig, request_id: 'web-' + crypto.randomUUID() };
        }
        await onSubmit(values, openedVersion, pendingWrite.request_id);
        closeModalSafely(submitTapPos);
      } catch (err) {
        let message = err.message || String(err);
        if (err.code === 'stale_version') {
          // Load the newer data behind the dialog and keep what the person typed.
          try {
            await refreshAll();
            if (onStaleRefresh) onStaleRefresh();
            openedVersion = structuredClone(version);
            pendingWrite = null;
            message = 'Something changed in another session, so nothing was saved. The page behind this dialog now shows the latest data. Check it, then press “' + submitLabel + '” again.';
          } catch (_) { /* keep the original message: the reload failed too */ }
        }
        formErrorEl.textContent = message;
        formErrorEl.dataset.code = err.code || 'request_failed';
      } finally {
        busy = false;
        submitBtn.disabled = false;
      }
    };
    dialog.showModal();
    fieldsEl.querySelector('input,textarea,select')?.focus();
  }

  function defaultComparePair(preferredCategory) {
    const cat = preferredCategory || 'air_purifier';
    const inCat = allProducts.filter(p => p.category === cat);
    const realInCat = inCat.filter(isRealProduct);
    if (realInCat.length >= 2) return [realInCat[0].id, realInCat[1].id];
    if (inCat.length >= 2) return [inCat[0].id, inCat[1].id];
    return allProducts.slice(0, 2).map(p => p.id);
  }

  function renderHeader() {
    const navLink = (label, href, active) => el('a', {
      href,
      'aria-current': active ? 'page' : false,
      onclick: ev => { ev.preventDefault(); navigate(href); },
    }, label);

    const compareHref = selectedCompare.length >= 2
      ? compareUrlFromIds(selectedCompare)
      : compareUrlFromIds(defaultComparePair('air_purifier'));

    topNavEl.replaceChildren(
      navLink('Results Table', '/', route.view === 'catalog'),
      navLink('Compare Tool', compareHref, route.view === 'compare'),
      navLink('Shortlist (' + shortlist.length + ')', '/shortlist', route.view === 'shortlist')
    );

    // Keep the search box and header buttons mounted so typing and keyboard activation never drop focus.
    if (searchInput.parentNode !== topControlsEl) topControlsEl.prepend(searchInput);
    weightsBtn.hidden = !hasTool(TOOLS.profileSet);
    if (weightsBtn.parentNode !== topControlsEl) topControlsEl.append(weightsBtn);
    if (refreshBtn.parentNode !== topControlsEl) topControlsEl.append(refreshBtn);

    // Ribbon row 1: Categories
    ribbonCategoriesEl.replaceChildren(el('span', { class: 'ribbon-label' }, 'Categories'));
    const activeCat = route.view === 'catalog' ? route.category : '';
    for (const [catId, catLabel] of CATEGORIES) {
      const targetUrl = catId === 'all' ? '/' : '/?category=' + encodeURIComponent(catId);
      const count = catId === 'all' ? allProducts.length : allProducts.filter(p => p.category === catId).length;
      ribbonCategoriesEl.append(
        el('a', {
          href: targetUrl,
          class: 'ribbon-link',
          'aria-current': activeCat === catId ? 'true' : false,
          onclick: ev => { ev.preventDefault(); navigate(targetUrl); },
        }, catLabel + ' (' + count + ')')
      );
    }

    // Ribbon row 2: Tools & Quick Jumps
    ribbonToolsEl.replaceChildren(
      el('span', { class: 'ribbon-label' }, 'Tools'),
      el('a', {
        href: '/?category=air_purifier',
        class: 'ribbon-link',
        onclick: ev => { ev.preventDefault(); navigate('/?category=air_purifier'); },
      }, 'Air Purifier Table'),
      el('a', {
        href: compareHref,
        class: 'ribbon-link',
        'aria-current': route.view === 'compare' ? 'true' : false,
        onclick: ev => { ev.preventDefault(); navigate(compareHref); },
      }, 'Side-by-Side Compare'),
      el('a', {
        href: '/?category=air_purifier&max_noise=58',
        class: 'ribbon-link',
        onclick: ev => { ev.preventDefault(); navigate('/?category=air_purifier&max_noise=58'); },
      }, 'Quiet Bedroom <= 58 dB'),
      el('a', {
        href: '/shortlist',
        class: 'ribbon-link',
        'aria-current': route.view === 'shortlist' ? 'true' : false,
        onclick: ev => { ev.preventDefault(); navigate('/shortlist'); },
      }, 'Saved Shortlist & Dismissed')
    );

    productCounterStrong.textContent = String(allProducts.length);
    if (profile?.weights) {
      const w = profile.weights;
      weightsPill.textContent =
        'Active weights: Noise ' + pct(w.noise_score) + ' · Perf ' + pct(w.performance_score) +
        ' · Rel ' + pct(w.reliability_score) + ' · Val ' + pct(w.value_score);
    }
  }

  // ─── VIEW 1: Results Table (/ or /?category=...) ─────────────────────────
  async function renderCatalogView(ticket, onDomReady = null) {
    const args = { sort_by: route.sort_by || 'weighted' };
    if (route.category && route.category !== 'all') args.category = route.category;
    if (route.q) args.query = route.q;
    if (route.pick_status) args.pick_status = route.pick_status;
    if (route.max_price_usd !== '' && Number.isFinite(Number(route.max_price_usd))) args.max_price_usd = Number(route.max_price_usd);
    if (route.max_noise_db_high !== '' && Number.isFinite(Number(route.max_noise_db_high))) args.max_noise_db_high = Number(route.max_noise_db_high);
    if (route.require_feature) args.require_feature = route.require_feature;
    if (route.exclude_dismissed) args.exclude_dismissed = true;

    let res;
    try {
      res = await call(TOOLS.search, args);
    } catch (err) {
      if (ticket !== renderTicket) return;
      if (err.code === 'invalid_arguments') {
        renderMessageView({ title: 'These filters cannot be used', text: 'A category, sort order, status or limit in this address is not valid. Go back to the full list and choose the filters there.' });
        if (onDomReady) onDomReady();
        return;
      }
      renderMessageView({
        title: err.code === 'network_error' ? 'Cannot connect to BenchGuide' : 'Could not load the catalog',
        text: err.message || 'The request failed.',
        retry: true,
      });
      if (onDomReady) onDomReady();
      return;
    }
    if (ticket !== renderTicket) return;
    version = res.version;
    visibleProducts = res.items || [];
    if (document.activeElement !== searchInput) searchInput.value = route.q || '';

    const catEntry = CATEGORIES.find(c => c[0] === route.category) || CATEGORIES[0];
    const headingTitle = route.category && route.category !== 'all'
      ? (CATEGORY_SINGULAR[route.category] || catEntry[1]) + ' Results Table'
      : 'Products Results Table';
    document.title = headingTitle + ' · BenchGuide';
    mainEl.className = 'page-main';

    const shortlistIds = new Set(shortlist.map(s => s.product_id));
    const dismissedIds = new Set(dismissed.map(d => d.product_id));

    // Presets bar
    const presets = el('div', { class: 'preset-group' });
    for (const [catId, catLabel] of CATEGORIES) {
      presets.append(
        el('button', {
          type: 'button',
          class: 'preset-pill',
          'data-focus-key': 'preset-' + catId,
          'aria-pressed': String(route.category === catId && !route.max_noise_db_high),
          onclick: () => navigate(catalogUrlFromState({ ...route, category: catId, max_noise_db_high: '' })),
        }, catLabel)
      );
    }
    presets.append(
      el('button', {
        type: 'button',
        class: 'preset-pill',
        'data-focus-key': 'preset-quiet',
        'aria-pressed': String(route.category === 'air_purifier' && String(route.max_noise_db_high) === '58'),
        onclick: () => navigate(catalogUrlFromState({ ...route, category: 'air_purifier', max_noise_db_high: '58' })),
      }, 'Quiet Bedroom <= 58 dB')
    );

    const compareBtnLabel = selectedCompare.length >= 2
      ? 'Compare selected (' + selectedCompare.length + ')'
      : 'Compare top 2';
    const compareBtn = el('button', {
      type: 'button',
      class: 'btn btn-blue',
      onclick: () => {
        const ids = selectedCompare.length >= 2
          ? selectedCompare.slice(0, 4)
          : (visibleProducts.length >= 2 ? visibleProducts.slice(0, 2).map(p => p.id) : defaultComparePair(route.category !== 'all' ? route.category : 'air_purifier'));
        navigate(compareUrlFromIds(ids));
      },
    }, compareBtnLabel);

    const filterBtn = el('button', { type: 'button', class: 'btn', 'data-focus-key': 'catalog-filters', onclick: () => openFilterDialog() }, 'Filters & Sort');

    const clearSelBtn = selectedCompare.length > 0
      ? el('button', {
        type: 'button',
        class: 'btn',
        onclick: () => {
          selectedCompare = [];
          renderHeader();
          renderCatalogView(renderTicket).catch(showError);
        },
      }, 'Clear selection (' + selectedCompare.length + ')')
      : null;

    const activeChips = el('div', { class: 'active-filter-row' });
    const sortLabels = { weighted: 'Sort: Weighted Score', overall: 'Sort: Overall Score', price_asc: 'Sort: Price Low-High' };
    activeChips.append(el('span', { class: 'chip' }, sortLabels[route.sort_by] || 'Sort: Weighted Score'));
    if (route.q) activeChips.append(el('span', { class: 'chip' }, 'Query: ' + route.q));
    if (route.max_noise_db_high !== '') activeChips.append(el('span', { class: 'chip' }, 'Max High-mode noise: ' + route.max_noise_db_high + ' dB'));
    if (route.max_price_usd !== '') activeChips.append(el('span', { class: 'chip' }, 'Max price: $' + route.max_price_usd));
    if (route.pick_status) activeChips.append(el('span', { class: 'chip' }, 'Pick: ' + (PICK_LABELS[route.pick_status] || route.pick_status)));
    if (route.require_feature) activeChips.append(el('span', { class: 'chip' }, 'Feature: ' + featureLabel(route.require_feature)));
    if (route.exclude_dismissed) activeChips.append(el('span', { class: 'chip' }, 'Hiding dismissed'));

    // Results table (10 aligned columns matching RTINGS Results Table, with product photos)
    const tbody = el('tbody', {});
    const thumbJobs = [];
    for (const p of visibleProducts) {
      const isShort = shortlistIds.has(p.id);
      const isDism = dismissedIds.has(p.id);
      const isComp = selectedCompare.includes(p.id);

      const cb = el('input', {
        type: 'checkbox',
        'aria-label': 'Compare ' + p.name,
        checked: isComp ? 'checked' : false,
        onchange: () => {
          if (cb.checked) {
            if (selectedCompare.length >= 4) {
              cb.checked = false;
              showError(Error('Select up to 4 products for side-by-side comparison.'));
              return;
            }
            if (!selectedCompare.includes(p.id)) selectedCompare.push(p.id);
          } else {
            selectedCompare = selectedCompare.filter(id => id !== p.id);
          }
          compareBtn.textContent = selectedCompare.length >= 2 ? 'Compare selected (' + selectedCompare.length + ')' : 'Compare top 2';
          renderHeader();
        },
      });

      const reviewHref = '/reviews/' + encodeURIComponent(p.id);
      const statusCell = el('div', {}, pickChip(p.pick_status));
      if (isShort) statusCell.append(' ', el('span', { class: 'chip chip-shortlist' }, 'Shortlisted'));
      if (isDism) statusCell.append(' ', el('span', { class: 'chip chip-dismissed' }, 'Dismissed'));
      const limits = limitCheck(p, profile?.constraints);
      if (limits.broken.length) statusCell.append(' ', el('span', { class: 'chip chip-limit', title: limits.broken.join('; ') }, 'Outside your limits'));

      const thumbSlot = el('div', { class: 'product-thumb-slot' }, buildNoPhotoPlaceholder(p, { compact: true }));
      if (hasRealProductPhoto(p)) thumbJobs.push({ prod: p, slot: thumbSlot });

      const tr = el(
        'tr',
        { 'data-product-id': p.id, class: isDism ? 'is-dismissed' : '' },
        el('td', {}, cb),
        el(
          'td',
          {},
          el(
            'div',
            { class: 'product-cell-wrap' },
            thumbSlot,
            el(
              'div',
              { class: 'product-cell-text' },
              el('a', {
                href: reviewHref,
                class: 'product-cell-link',
                onclick: ev => { ev.preventDefault(); navigate(reviewHref); },
              }, p.name),
              el('span', { class: 'product-cell-sub' },
                (CATEGORY_SINGULAR[p.category] || p.category) + ' · ' +
                (p.features || []).slice(0, 2).map(featureLabel).join(', ')
              )
            )
          )
        ),
        el('td', {}, scorePill(p.weighted_score, 2)),
        el('td', {}, scorePill(p.metrics.overall_score, 1)),
        el('td', {}, fmtNoise(p.metrics.measured_noise_db_high)),
        el('td', {}, scorePill(p.metrics.noise_score, 1)),
        el('td', {}, scorePill(p.metrics.performance_score, 1)),
        el('td', {}, scorePill(p.metrics.reliability_score, 1)),
        el('td', {}, scorePill(p.metrics.value_score, 1)),
        el(
          'td',
          {},
          el('strong', {}, fmtPrice(p.price_usd)),
          ' ',
          statusCell
        )
      );
      tbody.append(tr);
    }

    const noReading = route.max_noise_db_high === '' ? 0 : visibleProducts.filter(p => !(p.metrics.measured_noise_db_high > 0)).length;
    const tableBlock = visibleProducts.length
      ? el(
        'div',
        { class: 'table-wrap' },
        el(
          'table',
          { class: 'results-table' },
          el(
            'thead',
            {},
            el(
              'tr',
              {},
              el('th', {}, 'Cmp'),
              el('th', {}, 'Product (' + visibleProducts.length + ')'),
              el('th', {}, 'Weighted'),
              el('th', {}, 'Overall'),
              el('th', {}, 'Max Noise'),
              el('th', {}, 'Noise'),
              el('th', {}, 'Perf'),
              el('th', {}, 'Rel'),
              el('th', {}, 'Value'),
              el('th', {}, 'Price & Pick')
            )
          ),
          tbody
        )
      )
      : el(
        'div',
        { class: 'empty-state' },
        el('h3', {}, 'No products match these filters'),
        el('p', {}, 'Relax your search, noise ceiling, or price cap to see matching products.'),
        el('button', { type: 'button', class: 'btn btn-blue', onclick: () => navigate('/') }, 'Reset filters')
      );

    const activeFocusKey = mainEl.contains(document.activeElement) ? (document.activeElement?.dataset?.focusKey || '') : '';
    mainEl.replaceChildren(
      el(
        'div',
        { class: 'breadcrumb' },
        el('a', { href: '/', onclick: ev => { ev.preventDefault(); navigate('/'); } }, 'Home'),
        ' » ',
        el('span', {}, catEntry[1]),
        ' » ',
        el('span', {}, 'Results Table')
      ),
      el('h1', { class: 'page-hero-title' }, headingTitle),
      el('p', { class: 'page-hero-sub' }, 'Ranked by your household priority weights. Select 2–4 products to compare side by side, or click any product name for full specs, noise profiles, and revision history.'),
      el('div', { class: 'table-toolbar' }, presets, el('div', { class: 'toolbar-actions' }, filterBtn, compareBtn, clearSelBtn)),
      activeChips,
      ...(noReading ? [el('p', { class: 'page-hero-sub' }, noReading + (noReading === 1 ? ' product here has' : ' products here have') + ' no high-mode noise reading, so the noise limit could not be checked for ' + (noReading === 1 ? 'it' : 'them') + '.')] : []),
      tableBlock
    );
    if (activeFocusKey) {
      mainEl.querySelector('[data-focus-key="' + CSS.escape(activeFocusKey) + '"]')?.focus({ preventScroll: true });
    }
    if (onDomReady) onDomReady();
    showStatus('Showing ' + visibleProducts.length + ' of ' + allProducts.length + ' products.');
    // Two photos at a time, stopping when the page changes, so another page never waits behind them.
    const queue = thumbJobs.slice();
    const worker = async () => {
      while (queue.length && ticket === renderTicket) {
        const { prod, slot } = queue.shift();
        const entry = await loadProductPhoto(prod);
        if (ticket !== renderTicket || !slot.isConnected) return;
        if (entry) slot.replaceChildren(el('img', { src: entry.url, alt: prod.name + ' product photograph' }));
      }
    };
    await Promise.all([worker(), worker()]);
  }

  // ─── Unknown address, missing record, or failed load ─────────────────────
  function renderMessageView({ title, text, retry = false }) {
    document.title = title + ' · BenchGuide';
    mainEl.className = 'page-main page-main-narrow';
    mainEl.replaceChildren(
      el(
        'section',
        { class: 'panel-card', 'data-message-view': retry ? 'load-error' : 'not-found' },
        el('h1', {}, title),
        el('p', {}, text),
        el(
          'div',
          { class: 'message-actions' },
          retry ? el('button', { type: 'button', class: 'btn', onclick: () => refreshAll().catch(showError) }, 'Try again') : null,
          el('a', { href: '/', class: 'btn btn-blue', onclick: ev => { ev.preventDefault(); navigate('/'); } }, '← Back to all guides')
        )
      )
    );
  }

  function renderNotFoundView() {
    renderMessageView({ title: 'Page not found', text: 'There is no page at this address. Check the link, or go back and pick from the list.' });
  }

  // ─── VIEW 2: Product Lab Review (/reviews/:product_id) ───────────────────
  async function renderReviewView(ticket, onDomReady = null) {
    let res;
    try {
      res = await call(TOOLS.reviewGet, { product_id: route.productId });
    } catch (err) {
      if (ticket !== renderTicket) return;
      if (['not_found', 'invalid_arguments'].includes(err.code)) {
        renderMessageView({ title: 'Product review not found', text: 'No product review matches this address. It may have been mistyped.' });
      } else {
        renderMessageView({
          title: err.code === 'network_error' ? 'Cannot connect to BenchGuide' : 'Could not load this review',
          text: err.message || 'The request failed.',
          retry: true,
        });
      }
      if (onDomReady) onDomReady();
      return;
    }
    if (ticket !== renderTicket) return;
    version = res.version;
    const p = res.product;
    const savedEntry = shortlist.find(s => s.product_id === p.id);
    const dismissedEntry = dismissed.find(d => d.product_id === p.id);

    document.title = p.name + ' Review · BenchGuide';
    mainEl.className = 'page-main page-main-narrow';

    const catUrl = '/?category=' + encodeURIComponent(p.category);
    const peer = allProducts.find(x => x.category === p.category && x.id !== p.id && isRealProduct(x))
      || allProducts.find(x => x.category === p.category && x.id !== p.id);
    const comparePeerUrl = peer ? compareUrlFromIds([p.id, peer.id]) : '/compare';

    const tocActions = el('div', { class: 'toc-actions' });
    if (hasTool(TOOLS.compareMatrix)) {
      tocActions.append(
        el('button', {
          type: 'button',
          class: 'btn btn-blue',
          onclick: () => navigate(comparePeerUrl),
        }, peer ? 'Compare vs ' + peer.name : 'Compare product')
      );
    }
    if (hasTool(TOOLS.shortlistSave)) {
      tocActions.append(
        el('button', {
          type: 'button',
          class: 'btn',
          'data-focus-key': 'review-save-shortlist',
          onclick: () => openSaveShortlistDialog(p, savedEntry),
        }, savedEntry ? 'Edit shortlist note' : 'Save to shortlist')
      );
    }
    if (savedEntry && hasTool(TOOLS.shortlistRemove)) {
      tocActions.append(
        el('button', {
          type: 'button',
          class: 'btn',
          'data-focus-key': 'review-remove-shortlist',
          onclick: () => openRemoveShortlistDialog(p),
        }, 'Remove from shortlist')
      );
    }
    if (hasTool(TOOLS.shortlistDismiss)) {
      tocActions.append(
        el('button', {
          type: 'button',
          class: 'btn',
          'data-focus-key': 'review-dismiss',
          onclick: () => openDismissDialog(p, dismissedEntry),
        }, dismissedEntry ? 'Update dismissal' : 'Dismiss product')
      );
    }

    const tocRail = el(
      'div',
      { class: 'review-toc' },
      el('h3', { class: 'toc-heading' }, 'Review Sections'),
      el(
        'ul',
        { class: 'toc-links' },
        el('li', {}, el('a', { href: '#overview' }, 'Overview')),
        el('li', {}, el('a', { href: '#verdict' }, 'Our Verdict')),
        el('li', {}, el('a', { href: '#measurements' }, 'Product Specs')),
        el('li', {}, el('a', { href: '#noise-profile' }, 'Noise Profile')),
        el('li', {}, el('a', { href: '#changelog' }, 'Revision Changelog (' + p.revisions.length + ')'))
      ),
      tocActions,
      el(
        'div',
        { class: 'toc-meta' },
        el('div', {}, el('strong', {}, 'Street price: '), fmtPrice(p.price_usd)),
        el('div', {}, el('strong', {}, 'Published: '), date(p.published_at)),
        el('div', {}, el('strong', {}, 'Updated: '), date(p.updated_at))
      )
    );

    const chartHolder = el('div', { class: 'chart-figure', id: 'overview' }, el('small', {}, 'Loading product image…'));

    const noise = highNoise(p);
    const highNoiseSub = noise.db !== null
      ? 'High mode: ' + fmtNoise(noise.db) + (noise.changed ? ' (Review update)' : noise.published ? ' (Published test)' : '')
      : 'Independent high-mode test: Not available';

    const scoreStack = el(
      'div',
      { class: 'score-stack' },
      el(
        'div',
        { class: 'score-row-card featured' },
        el('div', {}, el('div', { class: 'score-row-label' }, 'Household Weighted Score'), el('div', { class: 'score-row-sub' }, 'Based on your active priority weights')),
        scorePill(res.weighted_score, 2)
      ),
      el(
        'div',
        { class: 'score-row-card' },
        el('div', {}, el('div', { class: 'score-row-label' }, 'Composite Score'), el('div', { class: 'score-row-sub' }, 'Balanced multi-factor rating')),
        scorePill(p.metrics.overall_score, 1)
      ),
      el(
        'div',
        { class: 'score-row-card' },
        el('div', {}, el('div', { class: 'score-row-label' }, 'Acoustic / Noise'), el('div', { class: 'score-row-sub' }, highNoiseSub)),
        scorePill(p.metrics.noise_score, 1)
      ),
      el(
        'div',
        { class: 'score-row-card' },
        el('div', {}, el('div', { class: 'score-row-label' }, 'Performance'), el('div', { class: 'score-row-sub' }, 'Category effectiveness rating')),
        scorePill(p.metrics.performance_score, 1)
      ),
      el(
        'div',
        { class: 'score-row-card' },
        el('div', {}, el('div', { class: 'score-row-label' }, 'Reliability'), el('div', { class: 'score-row-sub' }, 'Build quality & serviceability')),
        scorePill(p.metrics.reliability_score, 1)
      ),
      el(
        'div',
        { class: 'score-row-card' },
        el('div', {}, el('div', { class: 'score-row-label' }, 'Value'), el('div', { class: 'score-row-sub' }, 'Price-to-feature ratio at ' + fmtPrice(p.price_usd))),
        scorePill(p.metrics.value_score, 1)
      )
    );

    const verdictTags = el('div', { class: 'active-filter-row' }, pickChip(p.pick_status));
    if (savedEntry) verdictTags.append(el('span', { class: 'chip chip-shortlist' }, 'Shortlisted'));
    if (dismissedEntry) verdictTags.append(el('span', { class: 'chip chip-dismissed' }, 'Dismissed'));
    for (const feat of p.features || []) verdictTags.append(el('span', { class: 'chip' }, featureLabel(feat)));

    const limits = limitCheck(p, profile?.constraints);
    const limitLine = limits.broken.length || limits.unknown.length
      ? el('p', { class: 'limit-note' + (limits.broken.length ? ' broken' : '') }, el('strong', {}, limits.broken.length ? 'Outside your limits: ' : 'Your limits: '), [...limits.broken, ...limits.unknown].join('; ') + '.')
      : null;

    const verdictCard = el(
      'section',
      { class: 'verdict-card', id: 'verdict' },
      el('h2', {}, 'Our Verdict'),
      verdictTags,
      updateNote(p, 'Latest review update'),
      el('p', {}, latestUpdate(p) ? el('strong', {}, 'Review summary: ') : null, p.summary),
      limitLine,
      savedEntry ? el('p', {}, el('strong', {}, 'Your shortlist note: '), savedEntry.note || '(Saved without note)') : null,
      dismissedEntry ? el('p', {}, el('strong', {}, 'Dismissal reason: '), dismissedEntry.reason) : null
    );

    const specRows = [];
    if (Array.isArray(p.measurements) && p.measurements.length > 0) {
      if (noise.changed) {
        specRows.push(el('tr', {}, el('td', {}, el('strong', {}, 'Noise — High (current)')), el('td', {}, fmtNoise(noise.db)), el('td', {}, el('span', { class: 'chip' }, 'Review update')), el('td', {}, 'Changed by a review update. See the Revision Changelog.')));
      }
      for (const m of p.measurements) {
        const srcCell = el('td', {});
        const link = measurementSourceLink(m, p);
        if (link) srcCell.append(link);
        if (m.method) srcCell.append(el('div', { class: 'spec-method' }, m.method));
        if (!link && !m.method) srcCell.append('—');
        specRows.push(
          el(
            'tr',
            {},
            el('td', {}, el('strong', {}, m.metric + (m === noise.earlier ? ' (before the review update)' : ''))),
            el('td', {}, m.value),
            el('td', {}, sourceTypeBadge(m.source_type)),
            srcCell
          )
        );
      }
      specRows.push(
        el(
          'tr',
          {},
          el('td', {}, el('strong', {}, 'Street Price')),
          el('td', {}, fmtPrice(p.price_usd)),
          el('td', {}, el('span', { class: 'chip' }, 'Catalog price')),
          el('td', {}, 'Reference retail price')
        )
      );
    } else {
      specRows.push(
        el('tr', {}, el('td', {}, el('strong', {}, 'High-Mode Noise')), el('td', {}, fmtNoise(p.metrics.measured_noise_db_high)), el('td', {}, el('span', { class: 'chip' }, 'Catalog spec')), el('td', {}, 'High-mode acoustic reading')),
        el('tr', {}, el('td', {}, el('strong', {}, 'Street Price')), el('td', {}, fmtPrice(p.price_usd)), el('td', {}, el('span', { class: 'chip' }, 'Catalog price')), el('td', {}, 'Reference retail price')),
        el('tr', {}, el('td', {}, el('strong', {}, 'Household Weighted Score')), el('td', {}, Number(res.weighted_score).toFixed(2) + ' / 10'), el('td', {}, scorePill(res.weighted_score, 2)), el('td', {}, 'Recomputed from your priority weights')),
        el('tr', {}, el('td', {}, el('strong', {}, 'Composite Score')), el('td', {}, Number(p.metrics.overall_score).toFixed(1) + ' / 10'), el('td', {}, scorePill(p.metrics.overall_score, 1)), el('td', {}, CATEGORY_SINGULAR[p.category] || p.category))
      );
    }

    const measurementsCard = el(
      'section',
      { class: 'section-card', id: 'measurements' },
      el('h2', {}, 'Product Specs'),
      el(
        'div',
        { class: 'table-wrap' },
        el(
          'table',
          { class: 'spec-table' },
          el('thead', {}, el('tr', {}, el('th', {}, 'Specification / Measurement'), el('th', {}, 'Value'), el('th', {}, 'Source Type'), el('th', {}, 'Method & Source'))),
          el('tbody', {}, ...specRows)
        )
      )
    );

    const revList = el('div', { class: 'revision-list' });
    for (const rev of p.revisions || []) {
      revList.append(
        el(
          'div',
          { class: 'revision-row' + (rev.pick_status === 'downgraded' ? ' downgraded' : '') },
          el('strong', {}, revLabel(rev.revision_id)),
          pickChip(rev.pick_status),
          el('div', {}, rev.summary),
          el('small', {}, time(rev.published_at))
        )
      );
    }
    const changelogCard = el(
      'section',
      { class: 'section-card', id: 'changelog' },
      el('h2', {}, 'Revision Changelog (' + (p.revisions?.length || 0) + ')'),
      revList
    );

    const noiseProfileSubtitle = hasPublishedAcousticTest(p)
      ? 'Published 1 m sound-pressure readings across fan speeds.'
      : isRealProduct(p)
        ? 'Manufacturer-rated operating range (independent 1 m SPL test: Not available).'
        : 'Acoustic profile across operating modes.';

    const supportingChartsCard = el(
      'section',
      { class: 'section-card', id: 'noise-profile' },
      el('h2', {}, 'Noise Profile'),
      el('p', { class: 'page-hero-sub' }, noiseProfileSubtitle),
      el('div', { class: 'supporting-charts-body' }, el('small', {}, 'Loading noise profile…'))
    );
    const supportingChartsBody = supportingChartsCard.querySelector('.supporting-charts-body');

    mainEl.replaceChildren(
      el(
        'div',
        { class: 'breadcrumb' },
        el('a', { href: '/', onclick: ev => { ev.preventDefault(); navigate('/'); } }, 'Home'),
        ' » ',
        el('a', { href: catUrl, onclick: ev => { ev.preventDefault(); navigate(catUrl); } }, CATEGORY_SINGULAR[p.category] || p.category),
        ' » ',
        el('span', {}, p.name)
      ),
      el('h1', { class: 'page-hero-title' }, p.name + ' — ' + (CATEGORY_SINGULAR[p.category] || p.category) + ' Review'),
      el('p', { class: 'page-hero-sub' },
        (CATEGORY_SINGULAR[p.category] || p.category) + ' · Street price ' + fmtPrice(p.price_usd) + ' · Updated ' + date(p.updated_at)
      ),
      el(
        'div',
        { class: 'review-layout' },
        tocRail,
        el('div', { class: 'review-body' }, el('div', { class: 'review-hero-grid' }, chartHolder, scoreStack), verdictCard, measurementsCard, supportingChartsCard, changelogCard)
      )
    );
    if (onDomReady) onDomReady();

    // Load product photograph strictly (never fall back to an acoustic chart as a product photo)
    const chartIds = chartAssetIdsOf(p);
    if (hasRealProductPhoto(p)) {
      const entry = await loadProductPhoto(p);
      if (ticket !== renderTicket || !chartHolder.isConnected) return;
      if (entry) {
        const credit = photoCreditNode(p);
        chartHolder.replaceChildren(
          el('img', {
            src: entry.url,
            alt: p.name + ' product photograph',
            onclick: () => openPreviewModal(p.name, entry),
          }),
          el(
            'div',
            { class: 'chart-caption-row' },
            credit || el('span', {}, p.name),
            el(
              'div',
              { class: 'toolbar-actions' },
              el('button', { type: 'button', class: 'btn btn-sm', onclick: () => openPreviewModal(p.name, entry) }, 'Enlarge photo'),
              el('button', { type: 'button', class: 'btn btn-sm', onclick: () => download(entry.filename, entry.mime, entry.bytes) }, 'Download JPEG')
            )
          )
        );
      } else {
        chartHolder.replaceChildren(buildNoPhotoPlaceholder(p));
      }
    } else {
      chartHolder.replaceChildren(buildNoPhotoPlaceholder(p));
    }

    if (hasTool(TOOLS.assetRead) && chartIds.length) {
      supportingChartsBody.replaceChildren();
      const publishedM = (p.measurements || []).find(m => m.source_type === 'published_measurement');
      const mfgM = (p.measurements || []).find(m => m.source_type === 'manufacturer_spec');
      const chartSource = publishedM || mfgM || null;
      for (const [i, assetId] of chartIds.entries()) {
        const slot = el('div', { class: 'chart-figure' }, el('small', {}, 'Loading noise profile…'));
        supportingChartsBody.append(slot);
        try {
          const entry = await loadChartAsset(p.id, assetId);
          if (ticket !== renderTicket || !slot.isConnected) return;
          const captionLeft = chartSource
            ? el('span', {}, chartSource.source_type === 'published_measurement' ? 'Source: ' : 'Manufacturer spec: ', measurementSourceLink(chartSource, p))
            : el('span', {}, p.name + ' — Noise Profile');
          slot.replaceChildren(
            el('img', {
              src: entry.url,
              alt: p.name + ' noise profile chart',
              onclick: () => openPreviewModal(p.name + ' — Noise Profile', entry),
            }),
            el(
              'div',
              { class: 'chart-caption-row' },
              el('div', {}, chartIds.length > 1 ? el('strong', {}, chartOrder(i, chartIds.length) + ' · ') : null, captionLeft),
              el(
                'div',
                { class: 'toolbar-actions' },
                el('button', { type: 'button', class: 'btn btn-sm', onclick: () => openPreviewModal(p.name + ' — Noise Profile', entry) }, 'Enlarge chart'),
                el('button', { type: 'button', class: 'btn btn-sm', onclick: () => download(entry.filename, entry.mime, entry.bytes) }, 'Download PNG')
              )
            )
          );
        } catch (err) {
          slot.replaceChildren(el('small', {}, 'Chart unavailable: ' + err.message));
        }
      }
    } else {
      supportingChartsBody.replaceChildren(el('small', {}, 'No acoustic profile chart attached for this model.'));
    }

    showStatus('Loaded review for ' + p.name + '.');
  }

  // ─── VIEW 3: Parallel Side-by-Side Comparison (/compare/a-vs-b) ──────────
  async function renderCompareView(ticket, onDomReady = null) {
    const asked = [...new Set(route.compareIds || [])];
    let ids = asked.filter(id => allProducts.some(p => p.id === id));
    // An address that names products must show those products or say it cannot; only a bare /compare picks a pair.
    if (asked.length && (ids.length < asked.length || ids.length < 2)) {
      renderMessageView({
        title: 'Comparison not found',
        text: ids.length < asked.length
          ? 'At least one product in this address does not exist, so there is nothing to compare. Pick 2 to 4 products from the results table.'
          : 'A comparison needs at least two different products. Pick 2 to 4 products from the results table.',
      });
      if (onDomReady) onDomReady();
      return;
    }
    if (ids.length > 4) {
      renderMessageView({ title: 'Too many products to compare', text: 'This address names ' + ids.length + ' products. A comparison holds up to 4. Pick 2 to 4 products from the results table.' });
      if (onDomReady) onDomReady();
      return;
    }
    if (ids.length < 2) {
      ids = selectedCompare.length >= 2 ? selectedCompare.slice(0, 4) : defaultComparePair('air_purifier');
      history.replaceState({ navId: currentNavId, scrollY: 0 }, '', compareUrlFromIds(ids));
      currentRouteUrl = location.pathname + location.search;
      route = parseRoute();
    }
    ids = [...new Set(ids)].slice(0, 4);
    selectedCompare = ids.slice();

    let matrixRes, reviewDetails;
    try {
      [matrixRes, ...reviewDetails] = await Promise.all([
        call(TOOLS.compareMatrix, { product_ids: ids }),
        ...ids.map(id => call(TOOLS.reviewGet, { product_id: id })),
      ]);
    } catch (err) {
      if (ticket !== renderTicket) return;
      if (['not_found', 'invalid_arguments'].includes(err.code)) {
        renderMessageView({ title: 'Comparison not found', text: 'At least one product in this address could not be found.' });
      } else {
        renderMessageView({
          title: err.code === 'network_error' ? 'Cannot connect to BenchGuide' : 'Could not load this comparison',
          text: err.message || 'The request failed.',
          retry: true,
        });
      }
      if (onDomReady) onDomReady();
      return;
    }
    if (ticket !== renderTicket) return;
    version = matrixRes.version;

    const rows = matrixRes.rows || [];
    const detailById = new Map(reviewDetails.map(d => [d.product.id, d.product]));
    const winner = rows.find(r => r.product_id === matrixRes.winner_id);
    const sameCategory = rows.every(r => r.category === rows[0]?.category);
    const catName = sameCategory ? (CATEGORY_SINGULAR[rows[0]?.category] || 'Product') : 'Product';
    const titleStr = rows.map(r => r.name).join(' vs ');
    document.title = titleStr + ' Comparison · BenchGuide';
    mainEl.className = 'page-main page-main-narrow';

    // Parallel product columns in FIRST VIEW: product photos alongside aligned price & key specs + winner badge
    const parallelGrid = el('div', {
      class: 'compare-parallel-grid' + (rows.length === 3 ? ' cols-3' : rows.length >= 4 ? ' cols-4' : ''),
    });

    const noiseById = new Map(rows.map(r => [r.product_id, highNoise(detailById.get(r.product_id) || r)]));
    const limitsById = new Map(rows.map(r => [r.product_id, limitCheck(r, profile?.constraints)]));
    const imageSlots = [];
    const supportingChartSlots = [];
    const weightedOrder = rows.slice().sort((a, b) => (b.weighted_score - a.weighted_score) || a.product_id.localeCompare(b.product_id));
    const weightedRankById = new Map(weightedOrder.map((r, i) => [r.product_id, i + 1]));

    rows.forEach((row, idx) => {
      const fullProd = detailById.get(row.product_id);
      const isWinner = row.product_id === matrixRes.winner_id;
      const wRank = weightedRankById.get(row.product_id) || (idx + 1);

      const selectEl = el(
        'select',
        {
          class: 'compare-slot-select',
          'aria-label': 'Select product ' + (idx + 1),
          onchange: () => {
            const next = ids.slice();
            const picked = selectEl.value;
            if (next.includes(picked)) {
              const otherIdx = next.indexOf(picked);
              next[otherIdx] = next[idx];
            }
            next[idx] = picked;
            navigate(compareUrlFromIds(next));
          },
        },
        ...allProducts.map(p => el('option', { value: p.id, selected: p.id === row.product_id ? 'selected' : false }, p.name + ' (' + (CATEGORY_SINGULAR[p.category] || p.category) + ')'))
      );

      // Fixed 2-row header on every card so winner badge never shifts peer cards out of alignment
      const headTop = el('div', { class: 'compare-head-top' }, selectEl);
      const rankBar = el(
        'div',
        { class: 'compare-rank-bar' },
        isWinner
          ? el('span', { class: 'winner-badge', 'data-winner-id': row.product_id }, '★ Weighted Pick')
          : el('span', { class: 'rank-peer-badge' }, 'Weighted #' + wRank),
        el('span', { class: 'compare-head-cat' }, CATEGORY_SINGULAR[row.category] || row.category)
      );

      const photoStage = el('div', { class: 'compare-photo-stage' }, buildNoPhotoPlaceholder(fullProd || row));
      const captionSlot = el('small', { class: 'photo-credit-caption' }, hasRealProductPhoto(fullProd) ? 'Loading photo credit…' : 'Photo unavailable · Specs & scores sourced');
      const imgWrap = el('div', { class: 'compare-col-image' }, photoStage, captionSlot);
      imageSlots.push({ prod: fullProd, row, photoStage, captionSlot });

      const cadrM = findMeasurement(fullProd, /cadr/i);
      // Identical 4-metric layout across every compared card (Price, High dBA, Composite, Weighted)
      const highNoiseText = row.metrics.measured_noise_db_high > 0
        ? fmtNoise(row.metrics.measured_noise_db_high)
        : 'Not avail.';
      const keyMetricsStrip = el(
        'div',
        { class: 'compare-key-metrics' },
        el('div', { class: 'compare-km-cell' }, el('span', { class: 'compare-km-label' }, 'Price'), el('strong', { class: 'compare-km-val' }, fmtPrice(row.price_usd))),
        el('div', { class: 'compare-km-cell' }, el('span', { class: 'compare-km-label' }, 'High dBA'), el('strong', { class: 'compare-km-val' + (highNoiseText === 'Not avail.' ? ' is-na' : '') }, highNoiseText)),
        el('div', { class: 'compare-km-cell' }, el('span', { class: 'compare-km-label' }, 'Composite'), scorePill(row.metrics.overall_score, 1)),
        el('div', { class: 'compare-km-cell' }, el('span', { class: 'compare-km-label' }, 'Weighted'), scorePill(row.weighted_score, 2))
      );

      const reviewHref = '/reviews/' + encodeURIComponent(row.product_id);
      const footActions = el(
        'div',
        { class: 'compare-col-foot' },
        el('div', {}, pickChip(row.pick_status), limitsById.get(row.product_id).broken.length ? el('span', { class: 'chip chip-limit' }, 'Outside your limits') : null),
        el('a', {
          href: reviewHref,
          onclick: ev => { ev.preventDefault(); navigate(reviewHref); },
        }, 'Full review ›')
      );

      const removeBtn = rows.length > 2
        ? el('button', {
          type: 'button',
          class: 'btn btn-sm',
          onclick: () => navigate(compareUrlFromIds(ids.filter(x => x !== row.product_id))),
        }, 'Remove')
        : null;

      const metaSummary = cadrM
        ? 'CADR: ' + cadrM.value + ' (Manufacturer spec)'
        : noiseById.get(row.product_id).published
          ? 'Independent 1 m SPL noise data verified'
          : noiseById.get(row.product_id).changed
            ? 'Noise figure changed by a review update'
            : 'No independent 1 m SPL noise test on file';

      parallelGrid.append(
        el(
          'section',
          { class: 'compare-col-card', 'data-compare-id': row.product_id },
          el('div', { class: 'compare-col-head slot-' + (idx % 4) }, headTop, rankBar),
          imgWrap,
          keyMetricsStrip,
          el(
            'div',
            { class: 'compare-col-meta' },
            el('span', { class: 'compare-meta-text' }, metaSummary),
            removeBtn
          ),
          footActions
        )
      );

      const chartBadge = hasPublishedAcousticTest(fullProd)
        ? sourceTypeBadge('published_measurement')
        : isRealProduct(fullProd)
          ? sourceTypeBadge('manufacturer_spec')
          : el('span', { class: 'chip' }, 'Noise profile');

      const supportSlot = el('div', { class: 'compare-chart-card' },
        el('div', { class: 'compare-chart-head' }, el('strong', {}, row.name), chartBadge),
        el('div', { class: 'compare-chart-body' }, el('small', {}, 'Loading noise profile…'))
      );
      supportingChartSlots.push({ prod: fullProd, row, bodyEl: supportSlot.querySelector('.compare-chart-body'), cardEl: supportSlot });
    });

    // Optional "+ Add product" toolbar control (up to 4 products)
    const remaining = allProducts.filter(p => !ids.includes(p.id));
    const toolbarRight = el('div', { class: 'toolbar-actions' });
    if (ids.length < 4 && remaining.length > 0) {
      const addSel = el(
        'select',
        { class: 'btn', 'aria-label': 'Add another product to comparison' },
        el('option', { value: '' }, '+ Add product to compare…'),
        ...remaining.map(p => el('option', { value: p.id }, p.name))
      );
      addSel.onchange = () => {
        if (addSel.value) navigate(compareUrlFromIds([...ids, addSel.value]));
      };
      toolbarRight.append(addSel);
    }
    toolbarRight.append(
      el('button', {
        type: 'button',
        class: 'btn',
        onclick: () => navigate(sameCategory ? '/?category=' + encodeURIComponent(rows[0].category) : '/'),
      }, 'Back to results table')
    );

    const hasAnyMeasurements = rows.some(r => (detailById.get(r.product_id)?.measurements || []).length > 0);
    const renderSpecCell = (prod, matcher, fallbackText = 'Not available') => {
      const m = findMeasurement(prod, matcher);
      if (!m) return el('span', { class: 'spec-method' }, fallbackText);
      const wrap = el('div', {}, el('strong', {}, m.value), ' ', sourceTypeBadge(m.source_type));
      const link = measurementSourceLink(m, prod);
      if (link) wrap.append(el('span', { class: 'spec-sub' }, link));
      return wrap;
    };

    // Aligned Specs, Measurements & Comparison Table
    const metricDefs = [
      {
        label: 'Street Price',
        best: 'min',
        value: r => Number(r.price_usd),
        render: r => el('strong', {}, fmtPrice(r.price_usd)),
      },
      {
        label: 'Noise — High mode',
        best: 'min',
        requireLikeForLike: true,
        value: r => noiseById.get(r.product_id).db,
        render: r => {
          const n = noiseById.get(r.product_id);
          if (n.changed) return el('div', {}, el('strong', {}, fmtNoise(n.db)), ' ', el('span', { class: 'chip' }, 'Review update'), n.earlier ? el('span', { class: 'spec-sub' }, 'Earlier test: ' + n.earlier.value) : null);
          if (n.measurement) return renderSpecCell(detailById.get(r.product_id), /noise.*high/i);
          return n.db === null ? el('span', { class: 'spec-method' }, 'Not available') : el('div', {}, el('strong', {}, fmtNoise(n.db)), ' ', el('span', { class: 'chip' }, 'Catalog spec'));
        },
      },
      ...(hasAnyMeasurements ? [
        {
          label: 'Independent Noise — Sleep / Low (1 m SPL)',
          best: null,
          value: () => null,
          render: r => renderSpecCell(detailById.get(r.product_id), /noise.*(sleep|low)/i),
        },
        {
          label: 'Rated Noise Range (Manufacturer Spec)',
          best: null,
          value: () => null,
          render: r => renderSpecCell(detailById.get(r.product_id), /rated noise/i),
        },
        {
          label: 'CADR (Manufacturer Spec)',
          best: null,
          value: () => null,
          render: r => renderSpecCell(detailById.get(r.product_id), /cadr/i),
        },
        {
          label: 'Room Coverage & Power (Manufacturer Spec)',
          best: null,
          value: () => null,
          render: r => renderSpecCell(detailById.get(r.product_id), /coverage|suction|battery|burrs/i),
        },
      ] : []),
      {
        label: 'Household Weighted Score',
        best: 'max',
        value: r => Number(r.weighted_score),
        render: r => scorePill(r.weighted_score, 2),
      },
      {
        label: 'Composite Score',
        best: 'max',
        value: r => Number(r.metrics.overall_score),
        render: r => scorePill(r.metrics.overall_score, 1),
      },
      {
        label: 'Acoustic / Noise Score',
        best: 'max',
        value: r => Number(r.metrics.noise_score),
        render: r => scorePill(r.metrics.noise_score, 1),
      },
      {
        label: 'Performance Score',
        best: 'max',
        value: r => Number(r.metrics.performance_score),
        render: r => scorePill(r.metrics.performance_score, 1),
      },
      {
        label: 'Reliability Score',
        best: 'max',
        value: r => Number(r.metrics.reliability_score),
        render: r => scorePill(r.metrics.reliability_score, 1),
      },
      {
        label: 'Value Score',
        best: 'max',
        value: r => Number(r.metrics.value_score),
        render: r => scorePill(r.metrics.value_score, 1),
      },
      {
        label: 'Editorial Pick Status',
        best: null,
        value: () => null,
        render: r => pickChip(r.pick_status),
      },
      {
        label: 'Key Features',
        best: null,
        value: () => null,
        render: r => el('span', {}, (r.features || []).map(featureLabel).join(', ') || '—'),
      },
    ];

    const cmpTbody = el('tbody', {});
    for (const def of metricDefs) {
      const nums = rows.map(def.value).filter(v => v !== null && Number.isFinite(v));
      const requirePair = Boolean(def.requireLikeForLike);
      const comparable = requirePair ? nums.length === rows.length : nums.length >= 1;
      const bestVal = !comparable ? null
        : def.best === 'max' ? Math.max(...nums)
          : def.best === 'min' ? Math.min(...nums) : null;
      const leaderRow = !comparable && requirePair
        ? 'Not comparable (missing reading)'
        : bestVal !== null
          ? rows.filter(r => def.value(r) === bestVal).map(r => r.name).join(' / ')
          : '—';
      const cells = rows.map(r => {
        const v = def.value(r);
        const isBest = bestVal !== null && v === bestVal && nums.some(x => x !== bestVal);
        return el('td', { class: isBest ? 'compare-leader-cell' : '' }, def.render(r));
      });
      cmpTbody.append(
        el(
          'tr',
          {},
          el('td', { class: 'compare-metric-name' }, def.label),
          ...cells,
          el('td', {}, leaderRow)
        )
      );
    }

    const compareTable = el(
      'div',
      { class: 'table-wrap' },
      el(
        'table',
        { class: 'compare-table' },
        el(
          'thead',
          {},
          el(
            'tr',
            {},
            el('th', {}, 'Product Specs & Scores'),
            ...rows.map(r => el('th', {}, r.name + (r.product_id === matrixRes.winner_id ? ' ★' : ''))),
            el('th', {}, 'Leader')
          )
        ),
        cmpTbody
      )
    );

    const noNoiseRows = rows.filter(r => noiseById.get(r.product_id).db === null);
    const untestedRows = rows.filter(r => !noiseById.get(r.product_id).published);
    const isLikeForLikeMeasured = rows.length >= 2 && untestedRows.length === 0;
    const lowestDb = noNoiseRows.length ? null : Math.min(...rows.map(r => noiseById.get(r.product_id).db));
    const lowestNames = rows.filter(r => noiseById.get(r.product_id).db === lowestDb).map(r => r.name).join(' and ');
    const noiseList = rows.map(r => r.name + ': ' + fmtNoise(noiseById.get(r.product_id).db)).join(' vs ');
    const hasFigure = lowestNames.includes(' and ') ? ' have' : ' has';
    const noiseNote = isLikeForLikeMeasured
      ? 'All ' + rows.length + ' compared models have independent 1 m High-mode SPL readings (' + noiseList + '). ' + lowestNames + hasFigure + ' the lowest reading at ' + fmtNoise(lowestDb) + '.'
      : noNoiseRows.length
        ? 'Not a like-for-like acoustic comparison — ' + noNoiseRows.map(r => r.name).join(', ') + (noNoiseRows.length === 1 ? ' has' : ' have') + ' no high-mode noise reading. The weighted pick above reflects composite subscores rather than directly comparable lab noise tests.'
        : 'Not a like-for-like acoustic comparison — ' + untestedRows.map(r => r.name).join(', ') + (untestedRows.length === 1 ? ' has' : ' have') + ' no independent 1 m test behind the current figure (' + noiseList + '). ' + lowestNames + hasFigure + ' the lowest figure at ' + fmtNoise(lowestDb) + '.';

    const limitLines = rows.map(r => ({ r, l: limitsById.get(r.product_id) })).filter(x => x.l.broken.length || x.l.unknown.length);
    const winnerBreaks = winner && limitsById.get(winner.product_id).broken.length > 0;
    const within = weightedOrder.find(r => !limitsById.get(r.product_id).broken.length);
    const limitNote = limitLines.length
      ? el('div', { class: 'limit-note' + (winnerBreaks ? ' broken' : '') },
        el('p', {}, el('strong', {}, 'Your limits: '),
          !winnerBreaks ? 'the weighted pick breaks none of your limits' + (limitsById.get(winner.product_id).unknown.length ? ' that could be checked.' : '.')
            : within ? winner.name + ' has the best weighted score but is outside your limits. ' + within.name + ' is the best scoring product here that is not.'
              : 'every product compared here is outside your limits.'),
        el('ul', {}, ...limitLines.map(({ r, l }) => el('li', {}, r.name + ': ' + [...l.broken, ...l.unknown].join('; ') + '.'))))
      : null;

    const verdictBox = el(
      'section',
      { class: 'compare-verdict-box' },
      el(
        'div',
        { class: 'verdict-head-row' },
        el('h2', {}, 'Our Verdict'),
        isLikeForLikeMeasured
          ? el('span', { class: 'source-badge source-published' }, 'Like-for-like 1 m SPL measurements')
          : el('span', { class: 'source-badge source-partial' }, 'Weighted recommendation · Partial measurement coverage')
      ),
      el(
        'p',
        {},
        el('strong', {}, 'Weighted recommendation: '),
        winner
          ? winner.name + ' leads under your active household priority weights at ' + Number(winner.weighted_score).toFixed(2) + ' / 10 (' + fmtPrice(winner.price_usd) + '). Use the product selectors above or Priority weights in the header to re-rank live.'
          : 'Compare side-by-side product specs and weighted scores across your selected models.'
      ),
      el(
        'p',
        { class: 'verdict-measurement-note' },
        el('strong', {}, 'Like-for-like measurement check: '),
        noiseNote
      ),
      limitNote,
      ...rows.map(r => updateNote(detailById.get(r.product_id), r.name + ', latest review update'))
    );

    const supportingChartsSection = el(
      'section',
      { class: 'section-card compare-charts-section', id: 'noise-profile' },
      el('h2', {}, 'Noise Profile'),
      el('p', { class: 'page-hero-sub' }, 'Published 1 m acoustic measurements where available; manufacturer-rated noise ranges otherwise.'),
      el('div', { class: 'compare-charts-grid' }, ...supportingChartSlots.map(s => s.cardEl))
    );

    mainEl.replaceChildren(
      el(
        'div',
        { class: 'breadcrumb' },
        el('a', { href: '/', onclick: ev => { ev.preventDefault(); navigate('/'); } }, 'Home'),
        ' » ',
        el('span', {}, catName),
        ' » ',
        el('span', {}, 'Side-by-Side Comparison')
      ),
      el('div', { class: 'compare-toolbar' }, el('div', {}, el('h1', { class: 'page-hero-title' }, titleStr), el('p', { class: 'page-hero-sub' }, 'Which ' + catName + ' Is Better? Side-by-side specs, published acoustic readings, and weighted comparison scores.')), toolbarRight),
      parallelGrid,
      verdictBox,
      compareTable,
      supportingChartsSection
    );
    if (onDomReady) onDomReady();

    // Load parallel first-screen product photos (strictly real photos; never acoustic charts) & noise profile charts concurrently
    await Promise.all([
      ...imageSlots.map(async ({ prod, row, photoStage, captionSlot }) => {
        if (!hasRealProductPhoto(prod)) {
          photoStage.replaceChildren(buildNoPhotoPlaceholder(prod || row));
          captionSlot.textContent = 'Photo unavailable · Specs & scores sourced';
          return;
        }
        const entry = await loadProductPhoto(prod);
        if (ticket !== renderTicket || !photoStage.isConnected) return;
        if (!entry) {
          photoStage.replaceChildren(buildNoPhotoPlaceholder(prod || row));
          captionSlot.textContent = 'Photo unavailable · Specs & scores sourced';
          return;
        }
        photoStage.replaceChildren(
          el('img', {
            src: entry.url,
            alt: row.name + ' product photograph',
            onclick: () => openPreviewModal(row.name, entry),
          })
        );
        const creditNode = photoCreditNode(prod);
        if (creditNode) {
          captionSlot.replaceChildren(...creditNode.childNodes);
        } else {
          captionSlot.textContent = row.name + ' product photo';
        }
      }),
      ...supportingChartSlots.map(async ({ prod, row, bodyEl }) => {
        const chartIds = chartAssetIdsOf(prod);
        if (!chartIds.length || !hasTool(TOOLS.assetRead)) {
          const highDb = row.metrics?.measured_noise_db_high;
          const lowDb = row.metrics?.measured_noise_db_low;
          const msg = highDb !== null && highDb !== undefined
            ? 'No acoustic curve chart image on file. Published 1 m SPL readings (' +
              (lowDb !== null && lowDb !== undefined ? lowDb.toFixed(1) + ' dBA low / ' : '') +
              highDb.toFixed(1) + ' dBA high) are shown in the table above.'
            : 'No acoustic chart or 1 m SPL measurement on file.';
          bodyEl.replaceChildren(el('small', {}, msg));
          return;
        }
        try {
          // Every chart on file, oldest first, as on the review page.
          const entries = [];
          for (const id of chartIds) {
            entries.push(await loadChartAsset(row.product_id, id));
            if (ticket !== renderTicket || !bodyEl.isConnected) return;
          }
          const publishedM = (prod?.measurements || []).find(m => m.source_type === 'published_measurement');
          const mfgM = (prod?.measurements || []).find(m => m.source_type === 'manufacturer_spec');
          const srcM = publishedM || mfgM || null;
          const caption = srcM
            ? el('small', { class: 'photo-credit-caption' }, srcM.source_type === 'published_measurement' ? 'Source: ' : 'Manufacturer spec: ', measurementSourceLink(srcM, prod))
            : el('small', { class: 'photo-credit-caption' }, row.name + ' — Noise Profile');
          bodyEl.replaceChildren(
            ...entries.flatMap((entry, i) => [
              el('img', {
                src: entry.url,
                alt: row.name + ' noise profile chart',
                onclick: () => openPreviewModal(row.name + ' — Noise Profile', entry),
              }),
              entries.length > 1 ? el('small', {}, chartOrder(i, entries.length)) : null,
            ].filter(Boolean)),
            caption
          );
        } catch (err) {
          bodyEl.replaceChildren(el('small', {}, 'Chart unavailable: ' + err.message));
        }
      }),
    ]);

    showStatus('Comparing ' + rows.length + ' products side by side.');
  }

  // ─── VIEW 4: Household Shortlist & Dismissed (/shortlist) ────────────────
  async function renderShortlistView(onDomReady = null) {
    document.title = 'Saved Shortlist · BenchGuide';
    mainEl.className = 'page-main page-main-narrow';
    const byId = new Map(allProducts.map(p => [p.id, p]));

    const shortListEl = el('div', { class: 'shortlist-grid' });
    if (!shortlist.length) {
      shortListEl.append(
        el('div', { class: 'empty-state' }, el('h3', {}, 'Your shortlist is empty'), el('p', {}, 'Open any product review to save it with a household note.'))
      );
    } else {
      for (const entry of shortlist) {
        const p = byId.get(entry.product_id);
        if (!p) continue;
        const reviewHref = '/reviews/' + encodeURIComponent(p.id);
        const itemLimits = limitCheck(p, profile?.constraints);
        const btns = el('div', { class: 'toolbar-actions' });
        btns.append(el('a', { href: reviewHref, class: 'btn btn-blue', onclick: ev => { ev.preventDefault(); navigate(reviewHref); } }, 'Open review'));
        if (hasTool(TOOLS.shortlistSave)) {
          btns.append(el('button', { type: 'button', class: 'btn', 'data-focus-key': 'shortlist-save-' + p.id, onclick: () => openSaveShortlistDialog(p, entry) }, 'Edit shortlist note'));
        }
        if (hasTool(TOOLS.shortlistRemove)) {
          btns.append(el('button', { type: 'button', class: 'btn', 'data-focus-key': 'shortlist-remove-' + p.id, onclick: () => openRemoveShortlistDialog(p) }, 'Remove'));
        }
        shortListEl.append(
          el(
            'div',
            { class: 'shortlist-item', 'data-shortlist-id': p.id },
            el(
              'div',
              {},
              el('strong', {}, p.name + ' · ' + fmtPrice(p.price_usd) + ' · Weighted ' + Number(p.weighted_score).toFixed(2) + '/10'),
              el('div', { class: 'product-cell-sub' }, (CATEGORY_SINGULAR[p.category] || p.category) + ' · ' + fmtNoise(p.metrics.measured_noise_db_high)),
              el('p', {}, entry.note || '(Saved without note)'),
              pickChip(p.pick_status),
              itemLimits.broken.length ? el('p', { class: 'limit-note broken' }, el('strong', {}, 'Outside your limits: '), itemLimits.broken.join('; ') + '.') : null,
              Date.parse(p.updated_at) >= Date.parse(entry.saved_at) ? updateNote(p, 'Review updated since you saved it') : null
            ),
            btns
          )
        );
      }
    }

    const dismissedEl = el('div', { class: 'shortlist-grid' });
    if (!dismissed.length) {
      dismissedEl.append(el('p', { class: 'product-cell-sub' }, 'No products dismissed in this workspace.'));
    } else {
      for (const d of dismissed) {
        const p = byId.get(d.product_id);
        if (!p) continue;
        const reviewHref = '/reviews/' + encodeURIComponent(p.id);
        dismissedEl.append(
          el(
            'div',
            { class: 'shortlist-item' },
            el(
              'div',
              {},
              el('strong', {}, p.name),
              el('div', { class: 'product-cell-sub' }, 'Dismissed ' + date(d.dismissed_at)),
              el('p', {}, 'Reason: ' + d.reason),
              pickChip(p.pick_status),
              Date.parse(p.updated_at) >= Date.parse(d.dismissed_at) ? updateNote(p, 'Review updated since you dismissed it') : null
            ),
            el('a', { href: reviewHref, class: 'btn', onclick: ev => { ev.preventDefault(); navigate(reviewHref); } }, 'Open review')
          )
        );
      }
    }

    mainEl.replaceChildren(
      el('div', { class: 'breadcrumb' }, el('a', { href: '/', onclick: ev => { ev.preventDefault(); navigate('/'); } }, 'Home'), ' » ', el('span', {}, 'Shortlist & Dismissed')),
      el('h1', { class: 'page-hero-title' }, 'Household Shortlist (' + shortlist.length + ')'),
      shortListEl,
      el('h2', {}, 'Dismissed Products (' + dismissed.length + ')'),
      dismissedEl
    );
    if (onDomReady) onDomReady();
    showStatus('Loaded ' + shortlist.length + ' shortlisted and ' + dismissed.length + ' dismissed products.');
  }

  // ─── Dialogs ─────────────────────────────────────────────────────────────
  function openFilterDialog() {
    openModal({
      operation: 'benchguide.filters',
      title: 'Filter & Sort Catalog',
      submitLabel: 'Apply filters',
      buildFields: root => {
        const sortSel = el(
          'select',
          { 'data-field': 'sort_by' },
          el('option', { value: 'weighted' }, 'Weighted score (your profile)'),
          el('option', { value: 'overall' }, 'Composite score'),
          el('option', { value: 'price_asc' }, 'Price: low to high')
        );
        sortSel.value = route.sort_by || 'weighted';

        const pickSel = el(
          'select',
          { 'data-field': 'pick_status' },
          el('option', { value: '' }, 'Any editorial status'),
          ...Object.entries(PICK_LABELS).map(([k, v]) => el('option', { value: k }, v))
        );
        pickSel.value = route.pick_status || '';

        const maxPrice = el('input', { type: 'number', min: '0', step: 'any', 'data-field': 'max_price_usd', value: route.max_price_usd || '' });
        const maxNoise = el('input', { type: 'number', min: '0', max: '120', step: 'any', 'data-field': 'max_noise_db_high', value: route.max_noise_db_high || '' });
        const features = [...new Set([...allProducts.flatMap(p => p.features || []), route.require_feature].filter(Boolean))].sort();
        const reqFeat = el('select', { 'data-field': 'require_feature' }, el('option', { value: '' }, 'Any features'), ...features.map(f => el('option', { value: f }, featureLabel(f))));
        reqFeat.value = route.require_feature || '';
        const exclSel = el(
          'select',
          { 'data-field': 'exclude_dismissed' },
          el('option', { value: 'false' }, 'Show dismissed products'),
          el('option', { value: 'true' }, 'Hide dismissed products')
        );
        exclSel.value = String(Boolean(route.exclude_dismissed));

        const resetBtn = el('button', {
          type: 'button',
          class: 'btn',
          onclick: () => {
            sortSel.value = 'weighted';
            pickSel.value = '';
            maxPrice.value = '';
            maxNoise.value = '';
            reqFeat.value = '';
            exclSel.value = 'false';
          },
        }, 'Reset all filters');

        root.append(
          el('label', { class: 'field' }, el('span', {}, 'Sort order'), sortSel),
          el('label', { class: 'field' }, el('span', {}, 'Editorial pick status'), pickSel),
          el('label', { class: 'field' }, el('span', {}, 'Maximum price (USD)'), maxPrice),
          el('label', { class: 'field' }, el('span', {}, 'Maximum High-mode noise (dB)'), maxNoise),
          el('label', { class: 'field' }, el('span', {}, 'Required feature'), reqFeat),
          el('label', { class: 'field' }, el('span', {}, 'Dismissed products'), exclSel),
          resetBtn
        );
        return () => {
          if (maxPrice.validity?.badInput) {
            throw Object.assign(Error('Maximum price must be a valid number 0 or greater.'), { code: 'invalid_arguments' });
          }
          const mp = maxPrice.value.trim();
          if (mp !== '' && (!Number.isFinite(Number(mp)) || Number(mp) < 0)) {
            throw Object.assign(Error('Maximum price must be 0 or greater.'), { code: 'invalid_arguments' });
          }
          if (maxNoise.validity?.badInput) {
            throw Object.assign(Error('Maximum High-mode noise must be a valid number between 0 and 120 dB.'), { code: 'invalid_arguments' });
          }
          const mn = maxNoise.value.trim();
          if (mn !== '' && (!Number.isFinite(Number(mn)) || Number(mn) < 0 || Number(mn) > 120)) {
            throw Object.assign(Error('Maximum High-mode noise must be between 0 and 120 dB.'), { code: 'invalid_arguments' });
          }
          const q = searchInput.value.trim();
          if (q.length > 200) {
            throw Object.assign(Error('Search query must be 200 characters or fewer (currently ' + q.length + ').'), { code: 'invalid_arguments' });
          }
          return {
            category: route.view === 'catalog' ? route.category : 'all',
            q,
            sort_by: sortSel.value,
            pick_status: pickSel.value,
            max_price_usd: mp,
            max_noise_db_high: mn,
            require_feature: reqFeat.value,
            exclude_dismissed: exclSel.value === 'true',
          };
        };
      },
      onSubmit: async vals => {
        navigate(catalogUrlFromState(vals));
      },
    });
  }

  function openWeightsDialog() {
    const w = profile?.weights || { noise_score: 0.25, performance_score: 0.25, reliability_score: 0.25, value_score: 0.25 };
    const c = profile?.constraints || { max_noise_db_high: null, max_price_usd: null, required_features: [] };
    const dirty = new Set();
    const initial = {
      'weights.noise_score': String(w.noise_score),
      'weights.performance_score': String(w.performance_score),
      'weights.reliability_score': String(w.reliability_score),
      'weights.value_score': String(w.value_score),
      'constraints.max_noise_db_high': String(c.max_noise_db_high ?? ''),
      'constraints.max_price_usd': String(c.max_price_usd ?? ''),
      'constraints.required_features': (c.required_features || []).map(featureLabel).join(', '),
    };
    let inputs = null;
    openModal({
      operation: TOOLS.profileSet,
      title: 'Household Priority Weights',
      submitLabel: 'Save profile',
      onStaleRefresh: () => {
        if (!inputs || !profile) return;
        const rw = profile.weights || w;
        const rc = profile.constraints || c;
        const syncIfClean = (node, key, nextVal) => {
          if (!dirty.has(key) && node.value === initial[key]) {
            node.value = nextVal;
            initial[key] = nextVal;
          }
        };
        syncIfClean(inputs.noiseIn, 'weights.noise_score', String(rw.noise_score));
        syncIfClean(inputs.perfIn, 'weights.performance_score', String(rw.performance_score));
        syncIfClean(inputs.relIn, 'weights.reliability_score', String(rw.reliability_score));
        syncIfClean(inputs.valIn, 'weights.value_score', String(rw.value_score));
        syncIfClean(inputs.maxNoiseIn, 'constraints.max_noise_db_high', String(rc.max_noise_db_high ?? ''));
        syncIfClean(inputs.maxPriceIn, 'constraints.max_price_usd', String(rc.max_price_usd ?? ''));
        syncIfClean(inputs.featIn, 'constraints.required_features', (rc.required_features || []).map(featureLabel).join(', '));
      },
      buildFields: root => {
        const track = (node, key) => {
          const mark = () => dirty.add(key);
          node.addEventListener('input', mark);
          node.addEventListener('change', mark);
          return node;
        };
        const noiseIn = track(el('input', { type: 'number', min: '0', max: '1', step: 'any', required: true, 'data-field': 'weights.noise_score', value: String(w.noise_score) }), 'weights.noise_score');
        const perfIn = track(el('input', { type: 'number', min: '0', max: '1', step: 'any', required: true, 'data-field': 'weights.performance_score', value: String(w.performance_score) }), 'weights.performance_score');
        const relIn = track(el('input', { type: 'number', min: '0', max: '1', step: 'any', required: true, 'data-field': 'weights.reliability_score', value: String(w.reliability_score) }), 'weights.reliability_score');
        const valIn = track(el('input', { type: 'number', min: '0', max: '1', step: 'any', required: true, 'data-field': 'weights.value_score', value: String(w.value_score) }), 'weights.value_score');
        const maxNoiseIn = track(el('input', { type: 'number', min: '0', max: '120', step: 'any', 'data-field': 'constraints.max_noise_db_high', value: c.max_noise_db_high ?? '' }), 'constraints.max_noise_db_high');
        const maxPriceIn = track(el('input', { type: 'number', min: '0', step: 'any', 'data-field': 'constraints.max_price_usd', value: c.max_price_usd ?? '' }), 'constraints.max_price_usd');
        const featIn = track(el('input', { type: 'text', placeholder: 'e.g. HEPA H13, Sleep Mode', 'data-field': 'constraints.required_features', value: (c.required_features || []).map(featureLabel).join(', ') }), 'constraints.required_features');
        inputs = { noiseIn, perfIn, relIn, valIn, maxNoiseIn, maxPriceIn, featIn };

        root.append(
          el('p', {}, 'Weights are normalized automatically to 100%. At least one weight must be greater than 0. Hard limits do not change the scores: products outside them are marked.'),
          el('label', { class: 'field' }, el('span', {}, 'Noise / Quietness weight (0–1)'), noiseIn),
          el('label', { class: 'field' }, el('span', {}, 'Performance weight (0–1)'), perfIn),
          el('label', { class: 'field' }, el('span', {}, 'Reliability weight (0–1)'), relIn),
          el('label', { class: 'field' }, el('span', {}, 'Value weight (0–1)'), valIn),
          el('label', { class: 'field' }, el('span', {}, 'Hard noise ceiling (dB, optional)'), maxNoiseIn),
          el('label', { class: 'field' }, el('span', {}, 'Hard price cap (USD, optional)'), maxPriceIn),
          el('label', { class: 'field' }, el('span', {}, 'Required features, separated by commas (optional)'), featIn)
        );
        return () => {
          const checkWeight = (input, label) => {
            if (input.validity?.badInput) {
              throw Object.assign(Error(label + ' must be a valid number between 0 and 1.'), { code: 'invalid_arguments' });
            }
            const raw = input.value.trim();
            const n = Number(raw);
            if (raw === '' || !Number.isFinite(n) || n < 0 || n > 1) {
              throw Object.assign(Error(label + ' must be a number between 0 and 1.'), { code: 'invalid_arguments' });
            }
            return n;
          };
          const weights = {
            noise_score: checkWeight(noiseIn, 'Noise / Quietness weight'),
            performance_score: checkWeight(perfIn, 'Performance weight'),
            reliability_score: checkWeight(relIn, 'Reliability weight'),
            value_score: checkWeight(valIn, 'Value weight'),
          };
          if (weights.noise_score + weights.performance_score + weights.reliability_score + weights.value_score <= 0) {
            throw Object.assign(Error('At least one priority weight must be greater than 0.'), { code: 'invalid_arguments' });
          }
          if (maxNoiseIn.validity?.badInput) {
            throw Object.assign(Error('Hard noise ceiling must be a valid number between 0 and 120 dB.'), { code: 'invalid_arguments' });
          }
          const mnRaw = maxNoiseIn.value.trim();
          const maxNoiseVal = mnRaw === '' ? null : Number(mnRaw);
          if (maxNoiseVal !== null && (!Number.isFinite(maxNoiseVal) || maxNoiseVal < 0 || maxNoiseVal > 120)) {
            throw Object.assign(Error('Hard noise ceiling must be between 0 and 120 dB.'), { code: 'invalid_arguments' });
          }
          if (maxPriceIn.validity?.badInput) {
            throw Object.assign(Error('Hard price cap must be a valid number 0 or greater.'), { code: 'invalid_arguments' });
          }
          const mpRaw = maxPriceIn.value.trim();
          const maxPriceVal = mpRaw === '' ? null : Number(mpRaw);
          if (maxPriceVal !== null && (!Number.isFinite(maxPriceVal) || maxPriceVal < 0)) {
            throw Object.assign(Error('Hard price cap must be 0 or greater.'), { code: 'invalid_arguments' });
          }
          const reqFeatures = [...new Set(featIn.value.split(',').map(featureTag).filter(Boolean))];
          if (reqFeatures.length > 20) {
            throw Object.assign(Error('Required features can include at most 20 items.'), { code: 'invalid_arguments' });
          }
          const tooLong = reqFeatures.find(f => f.length > 60);
          if (tooLong) {
            throw Object.assign(Error('Each required feature must be 60 characters or fewer.'), { code: 'invalid_arguments' });
          }
          return {
            weights,
            constraints: {
              max_noise_db_high: maxNoiseVal,
              max_price_usd: maxPriceVal,
              required_features: reqFeatures,
            },
          };
        };
      },
      onSubmit: async (vals, expectedVersion, requestId) => {
        await call(TOOLS.profileSet, {
          weights: vals.weights,
          constraints: vals.constraints,
          expected_version: expectedVersion,
          request_id: requestId,
        });
        await refreshAll();
        showStatus('Household priority weights saved and scores recalculated.', { toast: true });
      },
    });
  }

  function openSaveShortlistDialog(product, existing) {
    openModal({
      operation: TOOLS.shortlistSave,
      title: existing ? 'Edit Shortlist Note' : 'Save to Shortlist',
      submitLabel: 'Save to shortlist',
      buildFields: root => {
        const noteIn = el('textarea', {
          rows: '4',
          maxlength: '300',
          placeholder: 'Optional note (e.g. Fits bedroom noise ceiling and budget)',
          'data-field': 'note',
        });
        noteIn.value = existing?.note || '';
        root.append(
          el('p', {}, 'Product: ' + product.name + ' (' + fmtPrice(product.price_usd) + ')'),
          dismissed.some(d => d.product_id === product.id) ? el('p', {}, 'You dismissed this product. Saving it takes it off the dismissed list.') : '',
          el('label', { class: 'field' }, el('span', {}, 'Shortlist note'), noteIn)
        );
        return () => {
          const note = noteIn.value;
          if (note.length > 300) {
            throw Object.assign(Error('Shortlist note must be 300 characters or fewer (currently ' + note.length + ').'), { code: 'invalid_arguments' });
          }
          return { product_id: product.id, note };
        };
      },
      onSubmit: async (vals, expectedVersion, requestId) => {
        await call(TOOLS.shortlistSave, {
          product_id: vals.product_id,
          note: vals.note,
          expected_version: expectedVersion,
          request_id: requestId,
        });
        await refreshAll();
        showStatus('Saved ' + product.name + ' to shortlist.', { toast: true });
      },
    });
  }

  function openRemoveShortlistDialog(product) {
    openModal({
      operation: TOOLS.shortlistRemove,
      title: 'Remove from Shortlist',
      submitLabel: 'Remove',
      buildFields: root => {
        root.append(el('p', {}, 'Remove ' + product.name + ' from your household shortlist?'));
        return () => ({ product_id: product.id });
      },
      onSubmit: async (vals, expectedVersion, requestId) => {
        await call(TOOLS.shortlistRemove, {
          product_id: vals.product_id,
          expected_version: expectedVersion,
          request_id: requestId,
        });
        await refreshAll();
        showStatus('Removed ' + product.name + ' from shortlist.', { toast: true });
      },
    });
  }

  function openDismissDialog(product, existing) {
    openModal({
      operation: TOOLS.shortlistDismiss,
      title: existing ? 'Update Dismissal Reason' : 'Dismiss Product',
      submitLabel: 'Dismiss product',
      buildFields: root => {
        const reasonIn = el('input', {
          type: 'text',
          required: true,
          maxlength: '240',
          placeholder: 'e.g. Too loud for bedroom use (> 58 dB)',
          'data-field': 'reason',
          value: existing?.reason || '',
        });
        root.append(
          el('p', {}, 'Dismissing ' + product.name + ' records your reason and removes it from your shortlist if present.'),
          el('label', { class: 'field' }, el('span', {}, 'Reason'), reasonIn)
        );
        return () => {
          const reason = reasonIn.value.trim();
          if (!reason) {
            throw Object.assign(Error('Dismissal reason cannot be blank.'), { code: 'invalid_arguments' });
          }
          if (reason.length > 240) {
            throw Object.assign(Error('Dismissal reason must be 240 characters or fewer (currently ' + reason.length + ').'), { code: 'invalid_arguments' });
          }
          return { product_id: product.id, reason };
        };
      },
      onSubmit: async (vals, expectedVersion, requestId) => {
        await call(TOOLS.shortlistDismiss, {
          product_id: vals.product_id,
          reason: vals.reason,
          expected_version: expectedVersion,
          request_id: requestId,
        });
        await refreshAll();
        showStatus('Dismissed ' + product.name + '.', { toast: true });
      },
    });
  }

  async function loadWorkspaceState(probe = null) {
    if (!probe) tools = (await request('/api/tools')).tools || [];
    const [allRes, profRes, listRes] = await Promise.all([
      call(TOOLS.search, { sort_by: 'weighted' }),
      hasTool(TOOLS.profileGet) ? call(TOOLS.profileGet, {}) : Promise.resolve(null),
      probe || (hasTool(TOOLS.shortlistList) ? call(TOOLS.shortlistList, {}) : null),
    ]);
    version = allRes.version;
    loadedVersion = [profRes, listRes].every(r => !r || sameVersion(r.version, version)) ? version : null;
    allProducts = allRes.items || [];
    if (profRes) profile = profRes.profile;
    if (listRes) {
      shortlist = listRes.shortlist || [];
      dismissed = listRes.dismissed || [];
    }
  }

  async function renderCurrentRoute({ restoreScrollY = null } = {}) {
    const ticket = ++renderTicket;
    if (route.view !== 'catalog' && document.activeElement !== searchInput) searchInput.value = '';
    showStatus('');
    renderHeader();
    const onDomReady = () => {
      if (restoreScrollY !== null && Number.isFinite(restoreScrollY)) {
        suppressScrollSaveUntil = Date.now() + 250;
        window.scrollTo(0, restoreScrollY);
        requestAnimationFrame(() => window.scrollTo(0, restoreScrollY));
      }
    };
    if (route.view === 'review') await renderReviewView(ticket, onDomReady);
    else if (route.view === 'compare') await renderCompareView(ticket, onDomReady);
    else if (route.view === 'shortlist') await renderShortlistView(onDomReady);
    else if (route.view === 'notfound') {
      renderNotFoundView();
      onDomReady();
    } else await renderCatalogView(ticket, onDomReady);
  }

  const sameVersion = (a, b) => a != null && JSON.stringify(a) === JSON.stringify(b);

  // One small read tells whether anything changed since the lists were loaded; reload only then.
  async function syncAndRender({ restoreScrollY = null } = {}) {
    const asked = route;
    ++renderTicket; // stops the previous page's remaining image loads, which would delay this one
    const probe = hasTool(TOOLS.shortlistList) ? await call(TOOLS.shortlistList, {}) : null;
    if (asked !== route) return; // a newer navigation has taken over
    if (!sameVersion(loadedVersion, probe?.version)) await loadWorkspaceState(probe);
    if (asked !== route) return;
    await renderCurrentRoute({ restoreScrollY });
  }

  async function ensureSession() {
    if (csrf) return;
    const token = new URLSearchParams(location.hash.slice(1)).get('access');
    if (token) {
      const out = await request('/session', 'POST', { token });
      csrf = out.csrf;
      history.replaceState({ navId: currentNavId, scrollY: 0 }, '', location.pathname + location.search);
    } else {
      saveNavState(0);
      csrf = (await request('/session')).csrf;
    }
  }

  async function refreshAll({ toastMessage = '' } = {}) {
    await ensureSession();
    await loadWorkspaceState();
    await renderCurrentRoute();
    if (toastMessage) showStatus(toastMessage, { toast: true });
  }

  // Search box navigates to catalog route with query param
  searchInput.addEventListener('input', () => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => {
      const q = searchInput.value.trim();
      if (q.length > 200) {
        showError(Error('Search query must be 200 characters or fewer (currently ' + q.length + ').'), { toast: true });
        return;
      }
      const base = route.view === 'catalog' ? route : { category: 'all', sort_by: 'weighted', pick_status: '', max_price_usd: '', max_noise_db_high: '', require_feature: '', exclude_dismissed: false };
      navigate(catalogUrlFromState({ ...base, q }), { replace: route.view === 'catalog', fromSearch: true });
    }, 180);
  });

  window.addEventListener('popstate', () => {
    clearTimeout(searchTimer);
    clearTimeout(scrollSaveTimer);
    if (dialog.open) dialog.close();
    for (const preview of document.querySelectorAll('dialog.media-preview[open]')) preview.close();
    const nextUrl = location.pathname + location.search;
    if (nextUrl === currentRouteUrl) return; // same-route #hash fragment anchor (e.g. Review Sections TOC)
    currentRouteUrl = nextUrl;
    suppressScrollSaveUntil = Date.now() + 300;
    currentNavId = (history.state && typeof history.state === 'object' && Number.isFinite(history.state.navId)) ? history.state.navId : ++navSeq;
    const targetScrollY = (history.state && typeof history.state === 'object' && Number.isFinite(history.state.scrollY)) ? history.state.scrollY : 0;
    route = parseRoute();
    searchInput.value = route.view === 'catalog' ? (route.q || '') : '';
    syncAndRender({ restoreScrollY: targetScrollY }).catch(err => {
      renderMessageView({
        title: err?.code === 'network_error' ? 'Cannot connect to BenchGuide' : 'Could not load this page',
        text: err?.message || String(err),
        retry: true,
      });
      showError(err, { toast: true });
    });
  });

  // Authenticate session using Host access token or existing cookie
  try {
    await refreshAll();
  } catch (err) {
    renderMessageView({
      title: err?.code === 'network_error' ? 'Cannot connect to BenchGuide' : 'Could not load BenchGuide',
      text: err?.message || String(err),
      retry: true,
    });
    showError(err, { toast: true });
  }
}

startBenchGuide();
