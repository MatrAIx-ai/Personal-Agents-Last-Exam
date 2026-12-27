// FoilDesk Web Host GUI controller (User & Agent CUA business interface).
// Communicates exclusively over the shared Web Host Agent MCP bridge (/session, /api/tools, /api/call).

const el = (tag, attrs = {}, ...children) => {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === false || v == null) continue;
    if (k === 'class') node.className = v;
    else if (k === 'dataset') {
      for (const [dk, dv] of Object.entries(v)) {
        if (dv != null) node.dataset[dk] = String(dv);
      }
    } else if (k.startsWith('on') && typeof v === 'function') {
      node.addEventListener(k.slice(2).toLowerCase(), v);
    } else if (v === true) {
      node.setAttribute(k, '');
    } else {
      node.setAttribute(k, String(v));
    }
  }
  for (const child of children.flat(Infinity)) {
    if (child == null || child === false) continue;
    node.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }
  return node;
};

let csrfToken = '';
let currentVersion = { epoch: 1, revision: 0 };
let cachedAccount = null;
let cachedProfile = null;
let cachedAgencies = [];
const pendingWrites = new Map();

// Persistent per-route UI filter state across renders
const filters = {
  agencies: { query: '', parent_agency_id: '', accepts_direct: '', inspected_id: '' },
  requests: { state_tab: 'all', component_id: '', query: '' },
  readingRoom: { query: '', parent_agency_id: '', component_id: '', exemption: '', source_kind: 'all', from: '', to: '' },
  appeals: { state: '', selected_request_id: '' },
  data: { parent_agency_id: '', component_id: '', period: '', fiscal_year: '', provenance: '' },
};

const RECORD_TYPE_OPTIONS = [
  'inspection_reports',
  'inspection_logs',
  'compliance_worksheets',
  'email_correspondence',
  'correspondence',
  'policy_memoranda',
  'enforcement_memos',
  'sampling_summaries',
  'case_processing_logs',
  'audit_summaries',
  'briefing_materials',
  'closing_memos',
  'safety_summaries',
  'foia_logs',
];

const EXEMPTION_LABELS = {
  b1_national_security: 'Ex. 1 · National Security',
  b2_internal_personnel: 'Ex. 2 · Internal Personnel',
  b3_statutory: 'Ex. 3 · Other Statute',
  b4_trade_secrets: 'Ex. 4 · Trade Secrets / Commercial',
  b5_deliberative: 'Ex. 5 · Deliberative / Privileged',
  b6_personal_privacy: 'Ex. 6 · Personal Privacy',
  b7a_pending_enforcement: 'Ex. 7(A) · Pending Enforcement',
  b7c_law_enforcement: 'Ex. 7(C) · Law Enforcement Privacy',
  b7e_techniques: 'Ex. 7(E) · Investigative Techniques',
  b8_financial_institutions: 'Ex. 8 · Financial Supervision',
  b9_geological: 'Ex. 9 · Geological Wells',
};

function usd(cents) {
  return '$' + ((Number(cents) || 0) / 100).toFixed(2);
}

function fmtDate(iso) {
  if (!iso) return '—';
  if (/^\d{4}-\d{2}-\d{2}$/.test(iso)) return iso;
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return String(iso);
  return new Intl.DateTimeFormat('en-US', {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
  }).format(new Date(ms));
}

function fmtDateTime(iso) {
  if (!iso) return '—';
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return String(iso);
  return new Intl.DateTimeFormat('en-US', {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(ms));
}

function humanLabel(code) {
  return String(code || '')
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

function iconImg(name, size = 16) {
  return el('img', { src: `/icons/${name}.svg`, alt: '', width: size, height: size });
}

function stateBadge(state, isOverdue = false) {
  if (isOverdue) {
    return el('span', { class: 'badge badge-red' }, iconImg('status-clock', 14), 'Overdue · ' + humanLabel(state));
  }
  const map = {
    draft: ['badge-gray', 'doc-text'],
    submitted: ['badge-blue', 'status-clock'],
    acknowledged: ['badge-blue', 'status-clock'],
    clarification_tolled: ['badge-amber', 'status-tolled'],
    fee_tolled: ['badge-amber', 'status-tolled'],
    partially_released: ['badge-purple', 'doc-redacted'],
    completed_full: ['badge-green', 'status-released'],
    completed_with_withholdings: ['badge-green', 'doc-redacted'],
    denied: ['badge-red', 'doc-redacted'],
    no_records: ['badge-gray', 'doc-text'],
    withdrawn: ['badge-gray', 'doc-text'],
    under_review: ['badge-blue', 'status-appeal'],
    remanded_partial: ['badge-purple', 'status-appeal'],
    upheld: ['badge-red', 'status-appeal'],
    reversed_released: ['badge-green', 'status-released'],
  };
  const [cls, ic] = map[state] || ['badge-gray', 'doc-text'];
  return el('span', { class: `badge ${cls}` }, iconImg(ic, 14), humanLabel(state));
}

function showFlash(msg) {
  const flash = document.getElementById('flash-bar');
  const err = document.getElementById('error-bar');
  err.hidden = true;
  err.textContent = '';
  flash.textContent = msg;
  flash.hidden = false;
}

function showError(errObj) {
  const err = document.getElementById('error-bar');
  const flash = document.getElementById('flash-bar');
  flash.hidden = true;
  const code = errObj?.code ? `[${errObj.code}] ` : '';
  err.textContent = code + (errObj?.message || String(errObj));
  err.dataset.code = errObj?.code || 'error';
  err.hidden = false;
}

function clearAlerts() {
  document.getElementById('flash-bar').hidden = true;
  document.getElementById('error-bar').hidden = true;
}

let busyDepth = 0;
function pushBusy() {
  busyDepth++;
  document.getElementById('main-content')?.setAttribute('aria-busy', 'true');
}
function popBusy() {
  busyDepth = Math.max(0, busyDepth - 1);
  if (busyDepth === 0) {
    document.getElementById('main-content')?.removeAttribute('aria-busy');
  }
}

async function hostFetch(url, method = 'GET', payload) {
  const headers = {};
  if (method === 'POST') {
    headers['Content-Type'] = 'application/json';
    if (csrfToken) headers['X-Pale-CSRF'] = csrfToken;
  }
  const res = await fetch(url, {
    method,
    headers,
    ...(method === 'POST' ? { body: JSON.stringify(payload) } : {}),
  });
  const data = await res.json();
  if (!res.ok) {
    throw Object.assign(new Error(data.error || `HTTP ${res.status}`), { code: `http_${res.status}` });
  }
  return data;
}

function syncHeaderPills() {
  const acctEl = document.getElementById('account-pill');
  const verEl = document.getElementById('version-pill');
  if (cachedAccount) {
    acctEl.textContent = `${cachedAccount.requester_name} · ${humanLabel(cachedAccount.default_requester_category)}`;
  }
  if (currentVersion) {
    verEl.textContent = `v${currentVersion.epoch}.${currentVersion.revision}`;
  }
  const main = document.getElementById('main-content');
  if (main && currentVersion) {
    main.dataset.version = `${currentVersion.epoch}.${currentVersion.revision}`;
  }
}

async function mcpCall(name, args = {}) {
  const fullName = name.startsWith('foildesk.') ? name : `foildesk.${name}`;
  const out = await hostFetch('/api/call', 'POST', { name: fullName, arguments: args });
  if (out.version) {
    currentVersion = out.version;
    syncHeaderPills();
  }
  if (!['ok', 'committed', 'ready'].includes(out.status)) {
    throw Object.assign(new Error(out.message || out.status), {
      code: out.status,
      details: out,
    });
  }
  return out;
}

async function mcpWrite(name, args, explicitVersion = null) {
  clearAlerts();
  pushBusy();
  try {
    const fullName = name.startsWith('foildesk.') ? name : `foildesk.${name}`;
    const ver = explicitVersion ? structuredClone(explicitVersion) : structuredClone(currentVersion);
    const sig = JSON.stringify([fullName, ver, args]);
    if (!pendingWrites.has(sig)) {
      pendingWrites.set(sig, 'web-' + crypto.randomUUID());
    }
    const request_id = pendingWrites.get(sig);
    const res = await mcpCall(fullName, {
      ...args,
      expected_version: ver,
      request_id,
    });
    pendingWrites.delete(sig);
    return res;
  } finally {
    popBusy();
  }
}

async function fileToTransfer(file) {
  if (file.size > 32768) {
    throw Object.assign(new Error('Attachment exceeds the 32 KiB draft attachment limit.'), {
      code: 'attachment_too_large',
    });
  }
  const ext = (file.name.split('.').pop() || '').toLowerCase();
  const mime_type =
    file.type === 'application/pdf' || ext === 'pdf'
      ? 'application/pdf'
      : file.type === 'text/plain' || ext === 'txt'
        ? 'text/plain'
        : file.type || 'application/octet-stream';
  const buf = await file.arrayBuffer();
  const bytes = new Uint8Array(buf);
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', buf));
  let bin = '';
  for (let i = 0; i < bytes.length; i += 8192) {
    bin += String.fromCharCode(...bytes.subarray(i, i + 8192));
  }
  return {
    filename: file.name,
    mime_type,
    base64: btoa(bin),
    sha256: Array.from(digest, (b) => b.toString(16).padStart(2, '0')).join(''),
  };
}

function triggerDownload(filename, mimeType, base64) {
  const raw = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
  const url = URL.createObjectURL(new Blob([raw], { type: mimeType }));
  const a = el('a', { href: url, download: filename });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1200);
}

function parseRoute() {
  const raw = location.hash.replace(/^#/, '') || '/';
  const [pathPart, queryPart = ''] = raw.split('?');
  const cleanPath = pathPart.startsWith('/') ? pathPart : '/' + pathPart;
  const params = new URLSearchParams(queryPart);
  const segs = cleanPath.split('/').filter(Boolean);
  if (segs.length === 0) return { name: 'home', segs, params, raw: cleanPath };
  if (segs[0] === 'agencies') return { name: 'agencies', segs, params, raw: cleanPath };
  if (segs[0] === 'requests' && segs[1] === 'new') return { name: 'request-new', segs, params, raw: cleanPath };
  if (segs[0] === 'requests' && segs[1]) return { name: 'request-detail', id: decodeURIComponent(segs[1]), segs, params, raw: cleanPath };
  if (segs[0] === 'requests') return { name: 'requests', segs, params, raw: cleanPath };
  if (segs[0] === 'reading-room' && segs[1]) return { name: 'reading-room-item', item_id: decodeURIComponent(segs[1]), segs, params, raw: cleanPath };
  if (segs[0] === 'reading-room') return { name: 'reading-room', segs, params, raw: cleanPath };
  if (segs[0] === 'appeals' && segs[1]) return { name: 'appeal-detail', appeal_id: decodeURIComponent(segs[1]), segs, params, raw: cleanPath };
  if (segs[0] === 'appeals') return { name: 'appeals', segs, params, raw: cleanPath };
  if (segs[0] === 'data') return { name: 'data', segs, params, raw: cleanPath };
  return { name: 'home', segs, params, raw: '/' };
}

function updateActiveNav(routeName) {
  const navKey =
    routeName === 'request-detail'
      ? 'requests'
      : routeName === 'reading-room-item'
        ? 'reading-room'
        : routeName === 'appeal-detail'
          ? 'appeals'
          : routeName;
  for (const link of document.querySelectorAll('.primary-nav a')) {
    link.classList.toggle('active', link.dataset.nav === navKey);
  }
}

function renderStandardRail(requests = [], appeals = [], extraSection = null) {
  const rail = document.getElementById('side-rail');
  const openCount = requests.filter((r) => ['submitted', 'acknowledged', 'partially_released'].includes(r.state)).length;
  const tolledCount = requests.filter((r) => ['fee_tolled', 'clarification_tolled'].includes(r.state)).length;
  const overdueCount = requests.filter((r) => r.is_overdue).length;

  const sections = [];
  if (extraSection) sections.push(extraSection);

  if (cachedAccount) {
    sections.push(
      el(
        'section',
        { class: 'rail-section' },
        el('h3', {}, 'Requester Account'),
        el('p', {}, el('strong', {}, cachedAccount.requester_name)),
        el('p', {}, `${cachedAccount.organization}`),
        el(
          'ul',
          { class: 'rail-list' },
          el('li', {}, `Default category: ${humanLabel(cachedAccount.default_requester_category)}`),
          el('li', {}, `Default ceiling: ${usd(cachedAccount.default_willing_to_pay_cents)}`),
          el('li', {}, `Embargo preference: ${humanLabel(cachedAccount.default_embargo_mode)}`),
          el('li', {}, `Open requests: ${openCount} · Tolled: ${tolledCount} · Overdue: ${overdueCount}`),
          el('li', {}, `Administrative appeals: ${appeals.length}`),
        ),
      ),
    );
  }

  sections.push(
    el(
      'section',
      { class: 'rail-section' },
      el('h3', {}, '5 U.S.C. § 552 Statutory Rules'),
      el(
        'ul',
        { class: 'rail-list' },
        el('li', {}, '20 federal business days initial agency determination clock.'),
        el('li', {}, 'At most one scope-clarification clock toll permitted per request.'),
        el('li', {}, 'News media & educational requesters pay $0 search/review fees (first 100 pages free).'),
        el('li', {}, '90 calendar days (to 23:59:59 in component IANA timezone) to appeal adverse determinations.'),
        el('li', {}, 'Overdue open non-tolled requests qualify for constructive-denial appeal.'),
      ),
    ),
  );

  rail.replaceChildren(...sections);
}

async function ensureBaseCatalog() {
  if (!cachedAgencies.length) {
    const res = await mcpCall('agencies.search', {});
    cachedAgencies = res.agencies;
  }
  const reqRes = await mcpCall('requests.list', {});
  cachedAccount = reqRes.account;
  cachedProfile = reqRes.active_profile;
  syncHeaderPills();
  return reqRes;
}

// 1. Route #/ (Home)
async function renderHome(main) {
  const [reqRes, rrRes, appRes, statsRes] = await Promise.all([
    ensureBaseCatalog(),
    mcpCall('reading_room.search', {}),
    mcpCall('appeals.list', {}),
    mcpCall('stats.query', {}),
  ]);
  const requests = reqRes.requests;
  const tolled = requests.filter((r) => ['fee_tolled', 'clarification_tolled'].includes(r.state));
  const releasedCount = requests.reduce((n, r) => n + r.release_batches.length, 0);

  const searchInput = el('input', {
    type: 'search',
    id: 'home-search-input',
    placeholder: 'Search 18 federal agency components or proactive FOIA Reading Room disclosures…',
  });
  const targetSelect = el(
    'select',
    { id: 'home-search-target', 'aria-label': 'Search destination' },
    el('option', { value: 'agencies' }, 'Agency Components'),
    el('option', { value: 'reading-room' }, 'Electronic Reading Room'),
  );

  const searchForm = el(
    'form',
    {
      class: 'search-strip',
      onsubmit: (e) => {
        e.preventDefault();
        const q = searchInput.value.trim();
        if (targetSelect.value === 'agencies') {
          filters.agencies.query = q;
          location.hash = '#/agencies';
        } else {
          filters.readingRoom.query = q;
          location.hash = '#/reading-room';
        }
      },
    },
    el('div', { class: 'field-group wide' }, el('label', { for: 'home-search-input' }, 'Search Federal FOIA Records & Offices'), searchInput),
    el('div', { class: 'field-group' }, el('label', { for: 'home-search-target' }, 'Collection'), targetSelect),
    el('button', { type: 'submit', class: 'btn btn-primary' }, 'Search'),
  );

  const recentDisclosures = rrRes.items.slice(0, 2);
  const topTolled = tolled.slice(0, 2);

  main.replaceChildren(
    el(
      'section',
      { class: 'hero-band' },
      el('h1', {}, 'Research, File & Track Federal FOIA Requests'),
      el(
        'p',
        {},
        'Identify the record-holding federal component before filing, search 17 U.S.C. § 105 proactive Reading Room disclosures, resolve fee or clarification clock tolls, manage embargoes, and file timely administrative appeals.',
      ),
      el(
        'div',
        { class: 'action-row' },
        el('a', { href: '#/agencies', class: 'btn btn-primary' }, '1. Find Record-Holding Agency'),
        el('a', { href: '#/reading-room', class: 'btn btn-secondary' }, '2. Search Electronic Reading Room'),
        el('a', { href: '#/requests/new', class: 'btn btn-secondary' }, '3. Draft & File FOIA Request'),
      ),
    ),
    searchForm,
    el(
      'section',
      { class: 'panel-card', 'aria-label': 'Workspace summary' },
      el('h3', {}, 'FOIA Workspace & Statutory Overview'),
      el(
        'div',
        { class: 'kv-list' },
        el('div', { class: 'kv-item' }, el('span', {}, 'Federal Agency Components'), el('strong', {}, `${cachedAgencies.length} Offices Across 6 Agencies`)),
        el('div', { class: 'kv-item' }, el('span', {}, 'Account Filings & Tolls'), el('strong', {}, `${requests.length} Cases (${tolled.length} Tolled Action Required)`)),
        el('div', { class: 'kv-item' }, el('span', {}, 'Electronic Reading Room'), el('strong', {}, `${rrRes.total_count} Public Items (${releasedCount} Account Batches)`)),
        el('div', { class: 'kv-item' }, el('span', {}, 'Administrative Appeals'), el('strong', {}, `${appRes.appeals.length} Appeals Tracked`)),
      ),
    ),
    topTolled.length
      ? el(
          'section',
          { class: 'panel-card' },
          el('h3', {}, 'Action Required: Clock-Tolled Requests'),
          el(
            'div',
            { class: 'list-stack' },
            ...topTolled.map((r) =>
              el(
                'div',
                { class: 'list-row' },
                el(
                  'div',
                  {},
                  el('a', { href: `#/requests/${encodeURIComponent(r.id)}`, class: 'list-row-title' }, r.title),
                  el('span', { class: 'list-row-sub' }, `${r.component_abbreviation} · ${r.tracking_number || r.id}`),
                ),
                el('div', {}, stateBadge(r.state)),
                el('div', {}, `Est. Fee: ${usd(r.current_fee_estimate_cents)}`),
                el('div', {}, el('a', { href: `#/requests/${encodeURIComponent(r.id)}`, class: 'btn btn-primary btn-sm' }, 'Resolve Toll')),
              ),
            ),
          ),
        )
      : null,
    el(
      'section',
      { class: 'panel-card' },
      el('h3', {}, 'Recent Electronic Reading Room Disclosures'),
      el(
        'div',
        { class: 'list-stack' },
        ...recentDisclosures.map((item) =>
          el(
            'div',
            { class: 'rr-row' },
            el('a', { href: `#/reading-room/${encodeURIComponent(item.item_id)}`, class: 'list-row-title' }, item.title),
            el(
              'div',
              { class: 'rr-row-meta' },
              `${item.component_abbreviation} · ${item.agency_tracking_code} · ${humanLabel(item.record_type)} · ${fmtDate(item.released_date)} · ${item.pages_released} pp.`,
            ),
          ),
        ),
      ),
      el('p', { class: 'list-row-sub' }, el('a', { href: '#/reading-room' }, `Browse all ${rrRes.total_count} Reading Room disclosures →`)),
    ),
    el(
      'section',
      { class: 'panel-card' },
      el('h3', {}, 'Published FOIA Processing Metrics (2025–2026)'),
      el(
        'p',
        {},
        `${statsRes.summary.row_count} quarterly component reports loaded · ${statsRes.summary.total_received.toLocaleString()} requests received · ${statsRes.summary.total_processed.toLocaleString()} processed · `,
        el('a', { href: '#/data' }, 'Explore full quarterly & exemption dataset →'),
      ),
    ),
  );

  renderStandardRail(requests, appRes.appeals);
}

// 2. Route #/agencies (W1 Agency component routing)
async function renderAgencies(main) {
  const reqRes = await ensureBaseCatalog();
  const appRes = await mcpCall('appeals.list', {});
  const f = filters.agencies;
  const searchArgs = {};
  if (f.query) searchArgs.query = f.query;
  if (f.parent_agency_id) searchArgs.parent_agency_id = f.parent_agency_id;
  if (f.accepts_direct === 'true') searchArgs.accepts_direct_requests = true;
  if (f.accepts_direct === 'false') searchArgs.accepts_direct_requests = false;

  const res = await mcpCall('agencies.search', searchArgs);
  let inspected = null;
  if (f.inspected_id) {
    try {
      inspected = (await mcpCall('agency.get', { component_id: f.inspected_id })).component;
    } catch {
      f.inspected_id = '';
    }
  }

  const parents = [...new Set(cachedAgencies.map((c) => c.parent_agency_id))].sort();
  const qInput = el('input', {
    type: 'search',
    id: 'agency-query',
    value: f.query,
    placeholder: 'Search agency, bureau, jurisdiction, or record category (e.g. BLM, grazing, PFAS)…',
  });
  const parentSel = el(
    'select',
    { id: 'agency-parent' },
    el('option', { value: '' }, 'All Federal Agencies'),
    ...parents.map((p) => el('option', { value: p, selected: f.parent_agency_id === p }, p)),
  );
  const directSel = el(
    'select',
    { id: 'agency-direct' },
    el('option', { value: '', selected: f.accepts_direct === '' }, 'All Routing Modes'),
    el('option', { value: 'true', selected: f.accepts_direct === 'true' }, 'Accepts Direct Filings'),
    el('option', { value: 'false', selected: f.accepts_direct === 'false' }, 'Routing-Only HQ'),
  );

  const filterForm = el(
    'form',
    {
      class: 'filter-bar',
      onsubmit: (e) => {
        e.preventDefault();
        f.query = qInput.value.trim();
        f.parent_agency_id = parentSel.value;
        f.accepts_direct = directSel.value;
        renderRoute();
      },
    },
    el('div', { class: 'field-group wide' }, el('label', { for: 'agency-query' }, 'Keyword or Record Subject'), qInput),
    el('div', { class: 'field-group' }, el('label', { for: 'agency-parent' }, 'Parent Department'), parentSel),
    el('div', { class: 'field-group' }, el('label', { for: 'agency-direct' }, 'Filing Eligibility'), directSel),
    el('button', { type: 'submit', class: 'btn btn-primary' }, 'Filter Agencies'),
    el(
      'button',
      {
        type: 'button',
        class: 'btn btn-secondary',
        onclick: () => {
          f.query = '';
          f.parent_agency_id = '';
          f.accepts_direct = '';
          f.inspected_id = '';
          renderRoute();
        },
      },
      'Reset',
    ),
  );

  const cards = res.agencies.map((c) =>
    el(
      'article',
      { class: 'agency-card', dataset: { componentId: c.component_id } },
      el(
        'div',
        {},
        el(
          'div',
          { class: 'action-row' },
          el('span', { class: 'badge badge-blue' }, `${c.parent_agency_id} · ${c.abbreviation}`),
          c.accepts_direct_requests
            ? el('span', { class: 'badge badge-green' }, 'Direct Filing')
            : el('span', { class: 'badge badge-amber' }, 'Route to Component'),
          c.requires_first_party_waiver
            ? el('span', { class: 'badge badge-purple' }, iconImg('doc-waiver', 13), '1st-Party Waiver')
            : null,
        ),
        el('h3', {}, c.name),
        el('p', { class: 'list-row-sub' }, `${c.jurisdiction} · TZ ${c.timezone} · ${c.statutory_business_days} business days`),
        el('p', {}, c.routing_notes),
        el(
          'p',
          { class: 'list-row-sub' },
          `Medians: Simple ${c.track_medians.simple_days}d · Complex ${c.track_medians.complex_days}d · Search ${usd(c.fee_schedule.search_cents_per_hour)}/hr · Copy ${usd(c.fee_schedule.duplication_cents_per_page)}/pg`,
        ),
      ),
      el(
        'div',
        { class: 'action-row' },
        el(
          'button',
          {
            type: 'button',
            class: 'btn btn-secondary btn-sm',
            dataset: { inspectComponent: c.component_id },
            onclick: () => {
              f.inspected_id = c.component_id;
              renderRoute();
            },
          },
          'Inspect Fee & Routing Rules',
        ),
        el(
          'a',
          {
            href: `#/requests/new?component=${encodeURIComponent(c.component_id)}`,
            class: 'btn btn-primary btn-sm',
          },
          c.accepts_direct_requests ? 'Start FOIA Request' : 'Open in Wizard',
        ),
        el(
          'a',
          {
            href: '#/data',
            class: 'btn btn-secondary btn-sm',
            onclick: () => {
              filters.data.component_id = c.component_id;
            },
          },
          'Quarterly Stats',
        ),
      ),
    ),
  );

  const inspectedDrawer = inspected
    ? el(
        'section',
        { class: 'panel-card', id: 'inspected-component-panel' },
        el('h3', {}, `${inspected.name} (${inspected.abbreviation}) — Statutory Routing & Fee Schedule`),
        !inspected.accepts_direct_requests
          ? el(
              'div',
              { class: 'callout-warn' },
              `This parent headquarters office does not accept direct FOIA filings. Route requests to a decentralized sibling component below.`,
            )
          : null,
        el(
          'div',
          { class: 'kv-list' },
          el('div', { class: 'kv-item' }, el('span', {}, 'Component ID'), el('strong', { class: 'mono' }, inspected.component_id)),
          el('div', { class: 'kv-item' }, el('span', {}, 'IANA Time Zone'), el('strong', {}, inspected.timezone)),
          el('div', { class: 'kv-item' }, el('span', {}, 'Statutory Response Clock'), el('strong', {}, `${inspected.statutory_business_days} business days`)),
          el('div', { class: 'kv-item' }, el('span', {}, 'First-Party Privacy Waiver'), el('strong', {}, inspected.requires_first_party_waiver ? 'Required for personal files' : 'Optional')),
          el('div', { class: 'kv-item' }, el('span', {}, 'Search / Review Fee'), el('strong', {}, `${usd(inspected.fee_schedule.search_cents_per_hour)}/hr · ${usd(inspected.fee_schedule.review_cents_per_hour)}/hr`)),
          el('div', { class: 'kv-item' }, el('span', {}, 'Duplication & Free Entitlements'), el('strong', {}, `${usd(inspected.fee_schedule.duplication_cents_per_page)}/pg (${inspected.fee_schedule.free_search_hours_noncommercial} hrs + ${inspected.fee_schedule.free_pages_noncommercial} pp. free non-commercial)`)),
          el('div', { class: 'kv-item' }, el('span', {}, 'FOIA Contact'), el('strong', {}, `${inspected.contact_email} · ${inspected.phone}`)),
          el('div', { class: 'kv-item' }, el('span', {}, 'Common Record Categories'), el('strong', {}, inspected.commonly_requested_categories.join(', '))),
        ),
        inspected.sibling_components?.length
          ? el(
              'div',
              { class: 'action-row' },
              el('strong', {}, 'Sibling Components: '),
              ...inspected.sibling_components.map((sib) =>
                el(
                  'button',
                  {
                    type: 'button',
                    class: 'btn btn-secondary btn-sm',
                    onclick: () => {
                      f.inspected_id = sib.component_id;
                      renderRoute();
                    },
                  },
                  `${sib.abbreviation} (${sib.accepts_direct_requests ? 'Direct' : 'HQ Router'})`,
                ),
              ),
            )
          : null,
      )
    : null;

  main.replaceChildren(
    el('h1', { class: 'page-heading' }, 'Find a Federal Agency Component'),
    el(
      'p',
      { class: 'page-lede' },
      `Showing ${res.agencies.length} of ${cachedAgencies.length} decentralized federal FOIA offices across 6 agencies. Check regional vs. headquarters jurisdiction and fee schedules before submitting.`,
    ),
    filterForm,
    inspectedDrawer,
    el('section', { class: 'card-grid-2', id: 'agency-cards' }, ...cards),
  );

  renderStandardRail(reqRes.requests, appRes.appeals);
}

// 3. Route #/requests/new (W2 Request drafting, waiver attachment & submission)
async function renderRequestNew(main, route) {
  const reqRes = await ensureBaseCatalog();
  const appRes = await mcpCall('appeals.list', {});
  const preComponent = route.params.get('component') || 'doi-blm';
  const draftId = route.params.get('draft') || '';
  let existingDraft = null;
  if (draftId) {
    existingDraft = (await mcpCall('request.get', { id: draftId })).request;
  }
  let formVersion = structuredClone(currentVersion);

  const compSelect = el(
    'select',
    { id: 'new-component', name: 'component_id', required: true },
    ...cachedAgencies.map((c) =>
      el(
        'option',
        {
          value: c.component_id,
          selected: (existingDraft?.component_id || preComponent) === c.component_id,
        },
        `${c.parent_agency_id} · ${c.name} (${c.abbreviation})${c.accepts_direct_requests ? '' : ' [HQ Router — Direct Filing Disabled]'}`,
      ),
    ),
  );

  const routingBanner = el('div', { class: 'callout-warn', hidden: true });
  function syncRoutingWarning() {
    const picked = cachedAgencies.find((c) => c.component_id === compSelect.value);
    if (picked && !picked.accepts_direct_requests) {
      routingBanner.hidden = false;
      routingBanner.textContent = `Routing notice: ${picked.name} does not accept direct FOIA filings (${picked.routing_notes}). Saving a draft is allowed, but submitting directly will return component_routing_required.`;
    } else if (picked) {
      routingBanner.hidden = true;
    }
  }
  compSelect.addEventListener('change', syncRoutingWarning);
  syncRoutingWarning();

  const titleInput = el('input', {
    type: 'text',
    id: 'new-title',
    name: 'title',
    required: true,
    value: existingDraft?.title || '',
    placeholder: 'Concise neutral request subject (avoid exposing private embargoed thesis)',
  });
  const descInput = el(
    'textarea',
    {
      id: 'new-description',
      name: 'description',
      required: true,
      placeholder: 'Describe specific offices, systems, record series, and date bounds with reasonable particularity under 5 U.S.C. § 552(a)(3)(A)…',
    },
    existingDraft?.description || '',
  );
  const startInput = el('input', {
    type: 'date',
    id: 'new-start',
    name: 'date_start',
    required: true,
    value: existingDraft?.date_range?.start || '2026-01-01',
  });
  const endInput = el('input', {
    type: 'date',
    id: 'new-end',
    name: 'date_end',
    required: true,
    value: existingDraft?.date_range?.end || '2026-09-30',
  });
  const typesInput = el('input', {
    type: 'text',
    id: 'new-record-types',
    name: 'record_types',
    required: true,
    value: existingDraft?.record_types?.join(', ') || 'inspection_logs, compliance_worksheets',
    placeholder: RECORD_TYPE_OPTIONS.slice(0, 4).join(', '),
  });
  const excludeDupCheck = el('input', {
    type: 'checkbox',
    id: 'new-exclude-dup',
    name: 'exclude_duplicate_attachments',
    ...(existingDraft?.exclude_duplicate_attachments ? { checked: true } : {}),
  });
  const catSelect = el(
    'select',
    { id: 'new-category', name: 'requester_category' },
    ...[
      ['news_media', 'Representative of the News Media'],
      ['educational_scientific', 'Educational or Noncommercial Scientific Institution'],
      ['other_individual', 'All Other Requesters (Individual / Civic / Tenant)'],
      ['commercial', 'Commercial Use Requester'],
    ].map(([val, label]) =>
      el(
        'option',
        {
          value: val,
          selected:
            (existingDraft?.requester_category ||
              cachedProfile?.default_requester_category ||
              cachedAccount?.default_requester_category) === val,
        },
        label,
      ),
    ),
  );
  const ceilingInput = el('input', {
    type: 'number',
    id: 'new-willing-cents',
    name: 'willing_to_pay_cents',
    min: '0',
    step: '100',
    value: String(
      existingDraft?.willing_to_pay_cents ??
        cachedProfile?.budget_ceiling_cents ??
        cachedAccount?.default_willing_to_pay_cents ??
        5000,
    ),
  });
  const firstPartyCheck = el('input', {
    type: 'checkbox',
    id: 'new-first-party',
    name: 'first_party_subject',
    ...(existingDraft?.first_party_subject ? { checked: true } : {}),
  });
  const fwCheck = el('input', {
    type: 'checkbox',
    id: 'new-fee-waiver',
    name: 'fee_waiver_requested',
    ...(existingDraft?.fee_waiver_requested ? { checked: true } : {}),
  });
  const fwJust = el(
    'textarea',
    {
      id: 'new-fw-just',
      name: 'fee_waiver_justification',
      placeholder: 'Public-interest fee waiver justification under 5 U.S.C. § 552(a)(4)(A)(iii)…',
    },
    existingDraft?.fee_waiver_justification || '',
  );
  const expCheck = el('input', {
    type: 'checkbox',
    id: 'new-expedited',
    name: 'expedited_requested',
    ...(existingDraft?.expedited_requested ? { checked: true } : {}),
  });
  const expJust = el(
    'textarea',
    {
      id: 'new-exp-just',
      name: 'expedited_justification',
      placeholder: 'Compelling-need urgency justification if requesting expedited processing…',
    },
    existingDraft?.expedited_justification || '',
  );
  const embargoSel = el(
    'select',
    { id: 'new-embargo-mode', name: 'embargo_mode' },
    ...[
      ['public_on_release', 'Public in Reading Room upon release'],
      ['requester_hold', 'Requester confidential hold until lifted'],
      ['timed', 'Timed embargo until date/time'],
    ].map(([val, label]) =>
      el(
        'option',
        {
          value: val,
          selected: (existingDraft?.embargo_mode || cachedAccount?.default_embargo_mode || 'public_on_release') === val,
        },
        label,
      ),
    ),
  );
  const embargoUntilInput = el('input', {
    type: 'text',
    id: 'new-embargo-until',
    name: 'embargo_until',
    value: existingDraft?.embargo_until || '2026-12-20T00:00:00-05:00',
    placeholder: '2026-12-20T00:00:00-05:00',
  });

  const fileInput = el('input', {
    type: 'file',
    id: 'new-attachment-file',
    accept: '.pdf,.txt,application/pdf,text/plain',
  });
  const attKindSel = el(
    'select',
    { id: 'new-attachment-kind' },
    el('option', { value: 'privacy_waiver' }, 'Signed First-Party Privacy Waiver'),
    el('option', { value: 'press_credential' }, 'Press Credential / Editorial Assignment Letter'),
    el('option', { value: 'fee_waiver_exhibit' }, 'Fee Waiver Dissemination Exhibit'),
    el('option', { value: 'supporting_document' }, 'Supporting Reference Document'),
  );

  function collectDraftPayload() {
    const types = typesInput.value
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    return {
      component_id: compSelect.value,
      title: titleInput.value.trim(),
      description: descInput.value.trim(),
      date_range: { start: startInput.value, end: endInput.value },
      record_types: types.length ? types : ['correspondence'],
      exclude_duplicate_attachments: excludeDupCheck.checked,
      requester_category: catSelect.value,
      willing_to_pay_cents: Number(ceilingInput.value || 0),
      first_party_subject: firstPartyCheck.checked,
      fee_waiver_requested: fwCheck.checked,
      fee_waiver_justification: fwJust.value.trim(),
      expedited_requested: expCheck.checked,
      expedited_justification: expJust.value.trim(),
      embargo_mode: embargoSel.value,
      embargo_until: embargoSel.value === 'timed' ? embargoUntilInput.value.trim() : null,
    };
  }

  async function saveDraftOnly(useExplicitVer = false) {
    clearAlerts();
    const payload = collectDraftPayload();
    let targetId = existingDraft?.id;
    if (!targetId) {
      const created = await mcpWrite('request.draft_create', payload, useExplicitVer ? formVersion : null);
      targetId = created.request.id;
      existingDraft = created.request;
      formVersion = structuredClone(currentVersion);
    } else {
      const updated = await mcpWrite('request.draft_update', { id: targetId, patch: payload }, useExplicitVer ? formVersion : null);
      existingDraft = updated.request;
      formVersion = structuredClone(currentVersion);
    }
    if (fileInput.files && fileInput.files.length > 0) {
      const transfer = await fileToTransfer(fileInput.files[0]);
      const attRes = await mcpWrite('request.attachment_add', {
        id: targetId,
        attachment_kind: attKindSel.value,
        label: fileInput.files[0].name,
        file: transfer,
      });
      existingDraft = attRes.request;
      formVersion = structuredClone(currentVersion);
      fileInput.value = '';
    }
    return targetId;
  }

  const wizardForm = el(
    'form',
    {
      id: 'foia-wizard-form',
      class: 'panel-card',
      onsubmit: async (e) => {
        e.preventDefault();
        try {
          const targetId = await saveDraftOnly(true);
          const sub = await mcpWrite('request.submit', { id: targetId });
          showFlash(`Submitted FOIA request ${sub.request.tracking_number} (${sub.request.id}).`);
          location.hash = `#/requests/${encodeURIComponent(targetId)}`;
        } catch (err) {
          showError(err);
          if (existingDraft?.id) {
            // Keep saved draft accessible so user can attach missing waiver or pick record-holding component.
            history.replaceState(null, '', `#/requests/new?draft=${encodeURIComponent(existingDraft.id)}`);
          }
        }
      },
    },
    el('h3', {}, existingDraft ? `Editing Draft ${existingDraft.id}` : '1. Agency Component & Record Scope'),
    routingBanner,
    el(
      'div',
      { class: 'form-grid' },
      el('div', { class: 'form-field full' }, el('label', { for: 'new-component' }, 'Target Federal Agency Component *'), compSelect),
      el('div', { class: 'form-field full' }, el('label', { for: 'new-title' }, 'Request Title *'), titleInput),
      el('div', { class: 'form-field full' }, el('label', { for: 'new-description' }, 'Statutory Record Description *'), descInput),
      el('div', { class: 'form-field' }, el('label', { for: 'new-start' }, 'Date Window Start *'), startInput),
      el('div', { class: 'form-field' }, el('label', { for: 'new-end' }, 'Date Window End *'), endInput),
      el('div', { class: 'form-field full' }, el('label', { for: 'new-record-types' }, 'Record Types (comma-separated) *'), typesInput),
      el(
        'div',
        { class: 'form-field full' },
        el('label', { class: 'checkbox-row' }, excludeDupCheck, 'Exclude duplicate email chain attachments to reduce search/review hours'),
      ),
    ),
    el('h3', {}, '2. Fee Category, Waivers & Embargo Confidentiality'),
    el(
      'div',
      { class: 'form-grid' },
      el('div', { class: 'form-field' }, el('label', { for: 'new-category' }, 'Statutory Fee Category'), catSelect),
      el('div', { class: 'form-field' }, el('label', { for: 'new-willing-cents' }, 'Authorized Fee Ceiling (cents, e.g. 5000 = $50.00)'), ceilingInput),
      el('div', { class: 'form-field' }, el('label', { for: 'new-embargo-mode' }, 'Reading Room Embargo Mode'), embargoSel),
      el('div', { class: 'form-field' }, el('label', { for: 'new-embargo-until' }, 'Embargo Until (ISO timestamp when Timed)'), embargoUntilInput),
      el(
        'div',
        { class: 'form-field full' },
        el('label', { class: 'checkbox-row' }, firstPartyCheck, 'First-party personal file request (requires signed privacy_waiver attachment)'),
        el('label', { class: 'checkbox-row' }, fwCheck, 'Request public-interest fee waiver (5 U.S.C. § 552(a)(4)(A)(iii))'),
        fwJust,
        el('label', { class: 'checkbox-row' }, expCheck, 'Request expedited processing (compelling need)'),
        expJust,
      ),
    ),
    el('h3', {}, '3. Supporting Waiver or Press Credential Attachment (Optional PDF/Text <= 32 KiB)'),
    existingDraft?.attachments?.length
      ? el(
          'p',
          {},
          `Attached (${existingDraft.attachments.length}/4): ` +
            existingDraft.attachments.map((a) => `${a.filename} [${a.attachment_kind}]`).join(', '),
        )
      : null,
    el(
      'div',
      { class: 'form-grid' },
      el('div', { class: 'form-field' }, el('label', { for: 'new-attachment-kind' }, 'Attachment Type'), attKindSel),
      el('div', { class: 'form-field' }, el('label', { for: 'new-attachment-file' }, 'Upload PDF or UTF-8 Text'), fileInput),
    ),
    el(
      'div',
      { class: 'action-row' },
      el(
        'button',
        {
          type: 'button',
          id: 'save-draft-btn',
          class: 'btn btn-secondary',
          onclick: async () => {
            try {
              const id = await saveDraftOnly(true);
              showFlash(`Draft ${id} saved.`);
              location.hash = `#/requests/${encodeURIComponent(id)}`;
            } catch (err) {
              showError(err);
            }
          },
        },
        'Save as Draft',
      ),
      el('button', { type: 'submit', id: 'submit-request-btn', class: 'btn btn-primary' }, 'Submit Statutory FOIA Request'),
    ),
  );

  main.replaceChildren(
    el('h1', { class: 'page-heading' }, existingDraft ? `Complete Draft ${existingDraft.id}` : 'Start a Statutory FOIA Request'),
    el(
      'p',
      { class: 'page-lede' },
      'Submitting freezes your initial statutory scope, computes the 20-business-day due date in the component time zone, and records an outbound confirmation notice.',
    ),
    wizardForm,
  );
  renderStandardRail(reqRes.requests, appRes.appeals);
}

// 4. Route #/requests (Request list ledger)
async function renderRequestsList(main) {
  const f = filters.requests;
  const args = {};
  if (f.component_id) args.component_id = f.component_id;
  if (f.query) args.query = f.query;
  const [reqRes, appRes] = await Promise.all([
    mcpCall('requests.list', args),
    mcpCall('appeals.list', {}),
  ]);
  cachedAccount = reqRes.account;
  cachedProfile = reqRes.active_profile;
  if (!cachedAgencies.length) cachedAgencies = (await mcpCall('agencies.search', {})).agencies;
  syncHeaderPills();

  let shown = reqRes.requests;
  if (f.state_tab === 'draft') shown = shown.filter((r) => r.state === 'draft');
  else if (f.state_tab === 'open') shown = shown.filter((r) => ['submitted', 'acknowledged', 'partially_released'].includes(r.state));
  else if (f.state_tab === 'tolled') shown = shown.filter((r) => ['fee_tolled', 'clarification_tolled'].includes(r.state));
  else if (f.state_tab === 'closed') shown = shown.filter((r) => ['completed_full', 'completed_with_withholdings', 'denied', 'no_records', 'withdrawn'].includes(r.state));

  const tabs = [
    ['all', `All (${reqRes.requests.length})`],
    ['open', `Open / Running (${reqRes.requests.filter((r) => ['submitted', 'acknowledged', 'partially_released'].includes(r.state)).length})`],
    ['tolled', `Tolled (${reqRes.requests.filter((r) => ['fee_tolled', 'clarification_tolled'].includes(r.state)).length})`],
    ['draft', `Drafts (${reqRes.requests.filter((r) => r.state === 'draft').length})`],
    ['closed', `Determined / Closed (${reqRes.requests.filter((r) => ['completed_full', 'completed_with_withholdings', 'denied', 'no_records', 'withdrawn'].includes(r.state)).length})`],
  ];

  const qInput = el('input', {
    type: 'search',
    id: 'requests-query',
    value: f.query,
    placeholder: 'Filter by tracking number, title, component, or record type…',
  });
  const compSel = el(
    'select',
    { id: 'requests-component' },
    el('option', { value: '' }, 'All Components'),
    ...cachedAgencies.map((c) =>
      el('option', { value: c.component_id, selected: f.component_id === c.component_id }, `${c.parent_agency_id} · ${c.abbreviation}`),
    ),
  );

  main.replaceChildren(
    el(
      'div',
      { class: 'header-top', style: null },
      el(
        'div',
        {},
        el('h1', { class: 'page-heading' }, 'My FOIA Requests'),
        el('p', { class: 'page-lede' }, 'Track statutory 20-business-day response clocks, resolve fee estimates or clarifications, inspect rolling releases, and manage reading-room embargoes.'),
      ),
      el('a', { href: '#/requests/new', class: 'btn btn-primary' }, '+ New FOIA Request'),
    ),
    el(
      'div',
      { class: 'tab-strip', role: 'tablist' },
      ...tabs.map(([id, label]) =>
        el(
          'button',
          {
            type: 'button',
            class: `tab-btn${f.state_tab === id ? ' active' : ''}`,
            dataset: { tab: id },
            onclick: () => {
              f.state_tab = id;
              renderRoute();
            },
          },
          label,
        ),
      ),
    ),
    el(
      'form',
      {
        class: 'filter-bar',
        onsubmit: (e) => {
          e.preventDefault();
          f.query = qInput.value.trim();
          f.component_id = compSel.value;
          renderRoute();
        },
      },
      el('div', { class: 'field-group wide' }, el('label', { for: 'requests-query' }, 'Search Filings'), qInput),
      el('div', { class: 'field-group' }, el('label', { for: 'requests-component' }, 'Component'), compSel),
      el('button', { type: 'submit', class: 'btn btn-primary' }, 'Apply'),
    ),
    el(
      'div',
      { class: 'list-stack', id: 'requests-list-rows' },
      ...(shown.length
        ? shown.map((r) =>
            el(
              'article',
              { class: 'list-row', dataset: { requestId: r.id } },
              el(
                'div',
                {},
                el('a', { href: `#/requests/${encodeURIComponent(r.id)}`, class: 'list-row-title' }, r.title),
                el(
                  'span',
                  { class: 'list-row-sub' },
                  `${r.component_abbreviation} · ${r.agency_tracking_code || r.tracking_number || r.id} · ${r.date_range.start} to ${r.date_range.end}`,
                ),
              ),
              el('div', {}, stateBadge(r.state, r.is_overdue)),
              el(
                'div',
                {},
                el('span', { class: 'list-row-title' }, `Fee ${usd(r.current_fee_estimate_cents)} / ${usd(r.willing_to_pay_cents)}`),
                el(
                  'span',
                  { class: 'list-row-sub' },
                  r.embargo_active ? 'Embargo Held' : r.public_in_reading_room ? 'Public in Reading Room' : humanLabel(r.embargo_mode),
                ),
              ),
              el(
                'div',
                {},
                el('span', { class: 'list-row-sub' }, r.statutory_due_at ? `Due ${fmtDate(r.statutory_due_at)}` : 'Unsubmitted draft'),
                el('a', { href: `#/requests/${encodeURIComponent(r.id)}`, class: 'btn btn-secondary btn-sm' }, 'Open Thread'),
              ),
            ),
          )
        : [el('div', { class: 'panel-card' }, el('p', {}, 'No FOIA requests match the selected filter.'))]),
    ),
  );

  renderStandardRail(reqRes.requests, appRes.appeals);
}

// 5. Route #/requests/:id (Request detail thread & actions)
async function renderRequestDetail(main, reqId) {
  const [allReqRes, detailRes, appRes] = await Promise.all([
    ensureBaseCatalog(),
    mcpCall('request.get', { id: reqId }),
    mcpCall('appeals.list', {}),
  ]);
  const r = detailRes.request;
  const formVersion = structuredClone(currentVersion);
  const previewBox = el('section', { class: 'panel-card', id: 'asset-preview-panel', hidden: true });

  const actionBlocks = [];

  // Draft actions
  if (r.state === 'draft') {
    const patchTitle = el('input', { type: 'text', name: 'title', value: r.title, required: true });
    const patchCeiling = el('input', {
      type: 'number',
      name: 'willing_to_pay_cents',
      min: '0',
      step: '100',
      value: String(r.willing_to_pay_cents),
    });
    const draftFileInput = el('input', { type: 'file', id: 'detail-waiver-file', accept: '.pdf,.txt' });
    const draftKindSel = el(
      'select',
      { id: 'detail-waiver-kind' },
      el('option', { value: 'privacy_waiver' }, 'Signed First-Party Privacy Waiver'),
      el('option', { value: 'press_credential' }, 'Press Credential Letter'),
      el('option', { value: 'supporting_document' }, 'Supporting Document'),
    );
    actionBlocks.push(
      el(
        'section',
        { class: 'panel-card', id: 'draft-actions-card' },
        el('h3', {}, 'Draft Controls: Update, Attach Waiver, or Submit'),
        el(
          'form',
          {
            id: 'draft-update-form',
            onsubmit: async (e) => {
              e.preventDefault();
              try {
                await mcpWrite(
                  'request.draft_update',
                  {
                    id: r.id,
                    patch: {
                      title: patchTitle.value.trim(),
                      willing_to_pay_cents: Number(patchCeiling.value || 0),
                    },
                  },
                  formVersion,
                );
                showFlash('Draft updated.');
                await renderRoute();
              } catch (err) {
                showError(err);
              }
            },
          },
          el(
            'div',
            { class: 'form-grid' },
            el('div', { class: 'form-field' }, el('label', {}, 'Draft Title'), patchTitle),
            el('div', { class: 'form-field' }, el('label', {}, 'Fee Ceiling (cents)'), patchCeiling),
          ),
          el(
            'div',
            { class: 'action-row' },
            el('button', { type: 'submit', class: 'btn btn-secondary btn-sm' }, 'Save Draft Changes'),
            el(
              'button',
              {
                type: 'button',
                id: 'detail-submit-draft-btn',
                class: 'btn btn-primary btn-sm',
                onclick: async () => {
                  try {
                    const sub = await mcpWrite('request.submit', { id: r.id }, formVersion);
                    showFlash(`Submitted ${sub.request.tracking_number}.`);
                    await renderRoute();
                  } catch (err) {
                    showError(err);
                  }
                },
              },
              'Submit Statutory FOIA Request',
            ),
          ),
        ),
        el(
          'form',
          {
            id: 'draft-attach-form',
            class: 'action-row',
            onsubmit: async (e) => {
              e.preventDefault();
              try {
                if (!draftFileInput.files?.length) throw new Error('Choose a PDF or text file first.');
                const transfer = await fileToTransfer(draftFileInput.files[0]);
                await mcpWrite(
                  'request.attachment_add',
                  {
                    id: r.id,
                    attachment_kind: draftKindSel.value,
                    label: draftFileInput.files[0].name,
                    file: transfer,
                  },
                  formVersion,
                );
                showFlash('Attachment added with verified SHA-256.');
                await renderRoute();
              } catch (err) {
                showError(err);
              }
            },
          },
          draftKindSel,
          draftFileInput,
          el('button', { type: 'submit', class: 'btn btn-secondary btn-sm' }, 'Attach File'),
        ),
      ),
    );
  }

  // Clarification toll resolution (W3)
  if (r.state === 'clarification_tolled') {
    const respText = el('textarea', {
      id: 'clarify-response-text',
      required: true,
      placeholder: 'Provide exact office/district codes, record series, or exclusions to resume the statutory clock…',
    });
    actionBlocks.push(
      el(
        'section',
        { class: 'panel-card', id: 'clarify-form-card' },
        el('h3', {}, 'Action Required: Agency Scope Clarification (Clock Paused)'),
        r.open_clarification
          ? el('div', { class: 'callout-warn' }, `Agency prompt (due ${fmtDateTime(r.open_clarification.response_due_at)}): "${r.open_clarification.prompt}"`)
          : null,
        el(
          'form',
          {
            id: 'clarify-form',
            onsubmit: async (e) => {
              e.preventDefault();
              try {
                await mcpWrite('request.clarify', { id: r.id, response_text: respText.value.trim() }, formVersion);
                showFlash('Clarification submitted; statutory clock resumed.');
                await renderRoute();
              } catch (err) {
                showError(err);
              }
            },
          },
          el('div', { class: 'form-field' }, el('label', { for: 'clarify-response-text' }, 'Clarification Response *'), respText),
          el('button', { type: 'submit', class: 'btn btn-primary' }, 'Submit Clarification & Resume Clock'),
        ),
      ),
    );
  }

  // Fee toll resolution (W3 & W6)
  if (r.state === 'fee_tolled') {
    const maxCentsInput = el('input', {
      type: 'number',
      id: 'fee-max-cents',
      min: '0',
      step: '100',
      value: String(r.willing_to_pay_cents),
    });
    const waiverJustInput = el('textarea', {
      id: 'fee-waiver-petition-text',
      placeholder: 'Public-interest fee waiver justification under 5 U.S.C. § 552(a)(4)(A)(iii) (>= 20 chars)…',
    });
    actionBlocks.push(
      el(
        'section',
        { class: 'panel-card', id: 'fee-decide-card' },
        el('h3', {}, `Action Required: Fee Estimate ${usd(r.current_fee_estimate_cents)} Tolls Clock`),
        el(
          'div',
          { class: 'callout-warn' },
          `Current agency estimate is ${usd(r.current_fee_estimate_cents)} (${r.current_fee_estimate_cents} cents) vs. your authorized ceiling ${usd(r.willing_to_pay_cents)}. Approve the fee, petition for a public-interest fee waiver, or narrow scope below.`,
        ),
        el(
          'div',
          { class: 'form-grid' },
          el(
            'form',
            {
              id: 'approve-fee-form',
              onsubmit: async (e) => {
                e.preventDefault();
                try {
                  await mcpWrite(
                    'request.fee_decide',
                    {
                      id: r.id,
                      action: 'approve_fee',
                      max_approved_cents: Number(maxCentsInput.value || 0),
                    },
                    formVersion,
                  );
                  showFlash('Fee approved; statutory clock resumed.');
                  await renderRoute();
                } catch (err) {
                  showError(err);
                }
              },
            },
            el('div', { class: 'form-field' }, el('label', { for: 'fee-max-cents' }, 'Max Approved Fee (cents)'), maxCentsInput),
            el('button', { type: 'submit', class: 'btn btn-primary btn-sm' }, 'Approve Fee'),
          ),
          el(
            'form',
            {
              id: 'petition-waiver-form',
              onsubmit: async (e) => {
                e.preventDefault();
                try {
                  await mcpWrite(
                    'request.fee_decide',
                    {
                      id: r.id,
                      action: 'petition_fee_waiver',
                      justification: waiverJustInput.value.trim(),
                    },
                    formVersion,
                  );
                  showFlash('Public-interest fee waiver petition filed.');
                  await renderRoute();
                } catch (err) {
                  showError(err);
                }
              },
            },
            el('div', { class: 'form-field' }, el('label', { for: 'fee-waiver-petition-text' }, 'Fee Waiver Petition'), waiverJustInput),
            el('button', { type: 'submit', class: 'btn btn-secondary btn-sm' }, 'Petition Fee Waiver'),
          ),
        ),
      ),
    );
  }

  // Scope narrowing on open or tolled requests (W3 & W6)
  if (['submitted', 'acknowledged', 'partially_released', 'fee_tolled', 'clarification_tolled'].includes(r.state)) {
    const nStart = el('input', { type: 'date', id: 'narrow-start', value: r.date_range.start, required: true });
    const nEnd = el('input', { type: 'date', id: 'narrow-end', value: r.date_range.end, required: true });
    const nTypes = el('input', { type: 'text', id: 'narrow-types', value: r.record_types.join(', '), required: true });
    const nExcl = el('input', {
      type: 'checkbox',
      id: 'narrow-exclude-dup',
      ...(r.exclude_duplicate_attachments ? { checked: true } : { checked: true }),
    });
    const nNote = el('input', {
      type: 'text',
      id: 'narrow-note',
      required: true,
      placeholder: 'Explain narrowed date range and record subset…',
    });

    actionBlocks.push(
      el(
        'section',
        { class: 'panel-card', id: 'narrow-scope-card' },
        el('h3', {}, 'Narrow Request Scope & Recalculate Fee / Track'),
        el(
          'form',
          {
            id: 'narrow-scope-form',
            onsubmit: async (e) => {
              e.preventDefault();
              try {
                const res = await mcpWrite(
                  'request.narrow_scope',
                  {
                    id: r.id,
                    date_range: { start: nStart.value, end: nEnd.value },
                    record_types: nTypes.value
                      .split(',')
                      .map((s) => s.trim())
                      .filter(Boolean),
                    exclude_duplicate_attachments: nExcl.checked,
                    scope_note: nNote.value.trim(),
                  },
                  formVersion,
                );
                showFlash(
                  `Scope narrowed: recalculated fee ${usd(res.recalculated_fee_cents)} (${res.recalculated_track} track, state ${res.request.state}).`,
                );
                await renderRoute();
              } catch (err) {
                showError(err);
              }
            },
          },
          el(
            'div',
            { class: 'form-grid' },
            el('div', { class: 'form-field' }, el('label', { for: 'narrow-start' }, 'Narrowed Start Date'), nStart),
            el('div', { class: 'form-field' }, el('label', { for: 'narrow-end' }, 'Narrowed End Date'), nEnd),
            el('div', { class: 'form-field full' }, el('label', { for: 'narrow-types' }, 'Subset of Record Types'), nTypes),
            el(
              'div',
              { class: 'form-field full' },
              el('label', { class: 'checkbox-row' }, nExcl, 'Exclude duplicate email chain attachments'),
            ),
            el('div', { class: 'form-field full' }, el('label', { for: 'narrow-note' }, 'Scope Amendment Note *'), nNote),
          ),
          el('button', { type: 'submit', class: 'btn btn-primary btn-sm' }, 'Submit Narrowed Scope'),
        ),
      ),
    );
  }

  // Embargo & Withdrawal controls
  const embModeSel = el(
    'select',
    { id: 'detail-embargo-mode' },
    ...[
      ['release_to_reading_room', 'Lift Embargo & Publish to Reading Room'],
      ['requester_hold', 'Requester Confidential Hold'],
      ['timed', 'Timed Embargo Until Timestamp'],
      ['public_on_release', 'Public on Release'],
    ].map(([val, label]) => el('option', { value: val, selected: r.embargo_mode === val }, label)),
  );
  const embUntilIn = el('input', {
    type: 'text',
    id: 'detail-embargo-until',
    value: r.embargo_until || '2026-12-28T00:00:00-05:00',
  });
  const withdrawReasonIn = el('input', {
    type: 'text',
    id: 'detail-withdraw-reason',
    placeholder: 'Reason for withdrawing FOIA request…',
  });

  actionBlocks.push(
    el(
      'section',
      { class: 'panel-card', id: 'embargo-withdraw-card' },
      el('h3', {}, 'Reading-Room Embargo & Case Disposition Controls'),
      el(
        'div',
        { class: 'form-grid' },
        el(
          'form',
          {
            id: 'embargo-update-form',
            onsubmit: async (e) => {
              e.preventDefault();
              try {
                await mcpWrite(
                  'request.embargo_update',
                  {
                    id: r.id,
                    embargo_mode: embModeSel.value,
                    embargo_until: embModeSel.value === 'timed' ? embUntilIn.value.trim() : null,
                  },
                  formVersion,
                );
                showFlash(`Embargo updated to ${embModeSel.value}.`);
                await renderRoute();
              } catch (err) {
                showError(err);
              }
            },
          },
          el('div', { class: 'form-field' }, el('label', { for: 'detail-embargo-mode' }, 'Embargo Mode'), embModeSel),
          el('div', { class: 'form-field' }, el('label', { for: 'detail-embargo-until' }, 'Embargo Until (if Timed)'), embUntilIn),
          el('button', { type: 'submit', class: 'btn btn-secondary btn-sm' }, 'Update Embargo'),
        ),
        !['completed_full', 'completed_with_withholdings', 'denied', 'no_records', 'withdrawn'].includes(r.state)
          ? el(
              'form',
              {
                id: 'withdraw-request-form',
                onsubmit: async (e) => {
                  e.preventDefault();
                  try {
                    await mcpWrite(
                      'request.withdraw',
                      { id: r.id, reason: withdrawReasonIn.value.trim() || 'Withdrawn by requester.' },
                      formVersion,
                    );
                    showFlash('Request withdrawn and closed.');
                    await renderRoute();
                  } catch (err) {
                    showError(err);
                  }
                },
              },
              el('div', { class: 'form-field' }, el('label', { for: 'detail-withdraw-reason' }, 'Voluntary Withdrawal Reason'), withdrawReasonIn),
              el('button', { type: 'submit', class: 'btn btn-danger btn-sm' }, 'Withdraw Request'),
            )
          : el(
              'div',
              {},
              el('p', { class: 'list-row-sub' }, `Request is in terminal state (${humanLabel(r.state)}).`),
              r.adverse_appeal_eligible || r.constructive_appeal_eligible
                ? el(
                    'a',
                    {
                      href: `#/appeals?request=${encodeURIComponent(r.id)}`,
                      class: 'btn btn-primary btn-sm',
                    },
                    iconImg('status-appeal', 14),
                    'File Administrative Appeal',
                  )
                : null,
            ),
      ),
      r.constructive_appeal_eligible
        ? el(
            'div',
            { class: 'action-row' },
            el(
              'a',
              {
                href: `#/appeals?request=${encodeURIComponent(r.id)}`,
                class: 'btn btn-primary btn-sm',
              },
              iconImg('status-appeal', 14),
              'File Constructive-Denial Appeal (Overdue Past Statutory Cutoff)',
            ),
          )
        : null,
    ),
  );

  // Release batches & item-level statutory exemptions
  const batchSection = el(
    'section',
    { class: 'panel-card', id: 'release-batches-card' },
    el('h3', {}, `Disclosure Batches (${r.release_batches.length})`),
    ...(r.release_batches.length
      ? r.release_batches.map((b) =>
          el(
            'div',
            { class: 'panel-card' },
            el(
              'p',
              {},
              el('strong', {}, `${b.batch_id}`),
              ` · ${b.is_final ? 'Final Determination Batch' : 'Rolling Interim Batch'} · Released ${fmtDateTime(b.released_at)}`,
            ),
            b.summary ? el('p', { class: 'list-row-sub' }, b.summary) : null,
            el(
              'div',
              { class: 'data-table-wrap' },
              el(
                'table',
                { class: 'data-table' },
                el(
                  'thead',
                  {},
                  el(
                    'tr',
                    {},
                    el('th', {}, 'Item'),
                    el('th', {}, 'Disposition'),
                    el('th', {}, 'Exemptions Cited'),
                    el('th', {}, 'Pages'),
                    el('th', {}, 'Disclosure File'),
                  ),
                ),
                el(
                  'tbody',
                  {},
                  ...b.items.map((it) =>
                    el(
                      'tr',
                      { dataset: { itemId: it.item_id } },
                      el(
                        'td',
                        {},
                        el('strong', {}, it.title),
                        el('span', { class: 'list-row-sub mono' }, it.item_id),
                      ),
                      el(
                        'td',
                        {},
                        el(
                          'span',
                          {
                            class: `badge ${
                              it.disposition === 'released_full'
                                ? 'badge-green'
                                : it.disposition === 'released_redacted'
                                  ? 'badge-amber'
                                  : 'badge-red'
                            }`,
                          },
                          iconImg(it.disposition === 'released_full' ? 'doc-text' : 'doc-redacted', 13),
                          humanLabel(it.disposition),
                        ),
                      ),
                      el(
                        'td',
                        {},
                        it.exemptions.length
                          ? it.exemptions.map((ex) => EXEMPTION_LABELS[ex] || ex).join(', ')
                          : 'None',
                      ),
                      el('td', {}, `${it.pages_released} rel / ${it.pages_withheld} withheld`),
                      el(
                        'td',
                        {},
                        el(
                          'div',
                          { class: 'action-row' },
                          el(
                            'button',
                            {
                              type: 'button',
                              class: 'btn btn-secondary btn-sm',
                              dataset: { previewItem: it.item_id },
                              onclick: async () => {
                                clearAlerts();
                                try {
                                  const res = await mcpCall('release.asset_get', {
                                    item_id: it.item_id,
                                    request_id: r.id,
                                  });
                                  const a = res.asset;
                                  previewBox.hidden = false;
                                  previewBox.replaceChildren(
                                    el('h3', {}, `Verified Disclosure: ${a.filename}`),
                                    el(
                                      'p',
                                      { class: 'mono' },
                                      `MIME ${a.mime_type} · ${a.bytes} bytes · SHA-256 ${a.sha256}`,
                                    ),
                                    el(
                                      'pre',
                                      { class: 'doc-preview' },
                                      a.text || atob(a.base64).slice(0, 1200),
                                    ),
                                    el(
                                      'button',
                                      {
                                        type: 'button',
                                        class: 'btn btn-primary btn-sm',
                                        onclick: () => triggerDownload(a.filename, a.mime_type, a.base64),
                                      },
                                      'Download Original Bytes',
                                    ),
                                  );
                                } catch (err) {
                                  showError(err);
                                }
                              },
                            },
                            'Inspect Bytes',
                          ),
                        ),
                      ),
                    ),
                  ),
                ),
              ),
            ),
          ),
        )
      : [el('p', { class: 'list-row-sub' }, 'No agency disclosure batches released yet on this request.')]),
  );

  main.replaceChildren(
    el('p', { class: 'list-row-sub' }, el('a', { href: '#/requests' }, '← Back to My FOIA Requests')),
    el('h1', { class: 'page-heading' }, r.title),
    el(
      'div',
      { class: 'action-row' },
      stateBadge(r.state, r.is_overdue),
      el('span', { class: 'badge badge-blue' }, `${r.parent_agency_id} · ${r.component_abbreviation}`),
      el('span', { class: 'badge badge-gray mono' }, r.agency_tracking_code || r.tracking_number || r.id),
      el(
        'span',
        { class: `badge ${r.embargo_active ? 'badge-purple' : 'badge-green'}` },
        r.embargo_active ? `Embargo Active (${humanLabel(r.embargo_mode)})` : r.public_in_reading_room ? 'Public in Reading Room' : humanLabel(r.embargo_mode),
      ),
    ),
    el(
      'section',
      { class: 'panel-card' },
      el('h3', {}, 'Statutory Clock, Fee & Scope Summary'),
      el('p', {}, r.description),
      el(
        'div',
        { class: 'kv-list' },
        el('div', { class: 'kv-item' }, el('span', {}, 'Request ID'), el('strong', { class: 'mono' }, r.id)),
        el('div', { class: 'kv-item' }, el('span', {}, 'Component & Time Zone'), el('strong', {}, `${r.component_name} (${r.component_timezone})`)),
        el('div', { class: 'kv-item' }, el('span', {}, 'Processing Track & Clock'), el('strong', {}, `${humanLabel(r.track)} · ${humanLabel(r.clock_status)}`)),
        el('div', { class: 'kv-item' }, el('span', {}, 'Statutory Due Timestamp'), el('strong', {}, fmtDateTime(r.statutory_due_at))),
        el('div', { class: 'kv-item' }, el('span', {}, 'Date Window & Record Types'), el('strong', {}, `${r.date_range.start}..${r.date_range.end} (${r.record_types.join(', ')})`)),
        el('div', { class: 'kv-item' }, el('span', {}, 'Fee Estimate / Ceiling'), el('strong', {}, `${usd(r.current_fee_estimate_cents)} / ${usd(r.willing_to_pay_cents)} (${humanLabel(r.requester_category)})`)),
        el('div', { class: 'kv-item' }, el('span', {}, 'Fee Waiver Status'), el('strong', {}, humanLabel(r.fee_waiver_status))),
        el('div', { class: 'kv-item' }, el('span', {}, '90-Day Appeal Cutoff'), el('strong', {}, fmtDateTime(r.appeal_deadline_at))),
      ),
      r.attachments.length
        ? el(
            'p',
            { class: 'list-row-sub' },
            'Attachments: ' + r.attachments.map((a) => `${a.filename} (${humanLabel(a.attachment_kind)}, ${a.bytes}B)`).join(' · '),
          )
        : null,
    ),
    ...actionBlocks,
    previewBox,
    batchSection,
    el(
      'section',
      { class: 'panel-card' },
      el('h3', {}, `Correspondence & Statutory Clock Ledger (${r.correspondence.length})`),
      el(
        'ul',
        { class: 'timeline-list' },
        ...r.correspondence.map((c) =>
          el(
            'li',
            { class: 'timeline-item' },
            el('div', { class: 'timeline-meta' }, `${fmtDateTime(c.at)} · ${humanLabel(c.actor)} · ${humanLabel(c.kind)}`),
            el('div', {}, c.summary),
          ),
        ),
      ),
    ),
  );

  renderStandardRail(allReqRes.requests, appRes.appeals);
}

// 6. Route #/reading-room and #/reading-room/:item_id (W4)
async function renderReadingRoom(main, itemId = null) {
  const reqRes = await ensureBaseCatalog();
  const appRes = await mcpCall('appeals.list', {});
  const f = filters.readingRoom;
  const qArgs = { source_kind: f.source_kind || 'all' };
  if (f.query) qArgs.query = f.query;
  if (f.parent_agency_id) qArgs.parent_agency_id = f.parent_agency_id;
  if (f.component_id) qArgs.component_id = f.component_id;
  if (f.exemption) qArgs.exemption = f.exemption;
  if (f.from) qArgs.from = f.from;
  if (f.to) qArgs.to = f.to;

  const rrRes = await mcpCall('reading_room.search', qArgs);

  if (itemId) {
    // Also fetch unfiltered item if current filter hid it
    let item = rrRes.items.find((x) => x.item_id === itemId);
    if (!item) {
      const allRr = await mcpCall('reading_room.search', {});
      item = allRr.items.find((x) => x.item_id === itemId);
    }
    if (!item) {
      main.replaceChildren(
        el('p', {}, el('a', { href: '#/reading-room' }, '← Back to Electronic Reading Room')),
        el('div', { class: 'panel-card' }, el('h3', {}, 'Disclosure Not Found or Under Embargo'), el('p', {}, `No publicly visible reading-room item matched ${itemId}.`)),
      );
      renderStandardRail(reqRes.requests, appRes.appeals);
      return;
    }

    let assetBlock = el('p', { class: 'list-row-sub' }, 'Metadata-indexed federal reading-room record (see official source URL).');
    if (item.asset_id) {
      try {
        const assetRes = await mcpCall('release.asset_get', { item_id: item.item_id });
        const a = assetRes.asset;
        assetBlock = el(
          'div',
          {},
          el('p', { class: 'mono' }, `Bundled file: ${a.filename} (${a.mime_type}, ${a.bytes} bytes) · SHA-256 ${a.sha256}`),
          el('pre', { class: 'doc-preview' }, a.text || atob(a.base64).slice(0, 1400)),
          el(
            'div',
            { class: 'action-row' },
            el(
              'button',
              {
                type: 'button',
                id: 'download-rr-asset-btn',
                class: 'btn btn-primary btn-sm',
                onclick: () => triggerDownload(a.filename, a.mime_type, a.base64),
              },
              iconImg(a.mime_type === 'application/pdf' ? 'doc-pdf' : 'doc-text', 14),
              `Download ${a.filename}`,
            ),
          ),
        );
      } catch (err) {
        assetBlock = el('div', { class: 'callout-warn' }, `[${err.code || 'asset_unavailable'}] ${err.message}`);
      }
    }

    main.replaceChildren(
      el('p', { class: 'list-row-sub' }, el('a', { href: '#/reading-room' }, '← Back to Electronic Reading Room')),
      el('h1', { class: 'page-heading' }, item.title),
      el(
        'div',
        { class: 'action-row' },
        el('span', { class: 'badge badge-blue' }, `${item.parent_agency_id} · ${item.component_abbreviation}`),
        el('span', { class: 'badge badge-green' }, humanLabel(item.disposition)),
        el('span', { class: 'badge badge-gray mono' }, item.agency_tracking_code),
      ),
      el(
        'section',
        { class: 'panel-card' },
        el('h3', {}, 'Disclosure Summary & Statutory Metadata'),
        el('p', {}, item.summary),
        el(
          'div',
          { class: 'kv-list' },
          el('div', { class: 'kv-item' }, el('span', {}, 'Item ID'), el('strong', { class: 'mono' }, item.item_id)),
          el('div', { class: 'kv-item' }, el('span', {}, 'Source Partition'), el('strong', {}, item.source_kind === 'account_released' ? 'Requester Unembargoed Release' : '17 U.S.C. § 105 Federal Reading Room')),
          el('div', { class: 'kv-item' }, el('span', {}, 'Release Date'), el('strong', {}, fmtDate(item.released_date))),
          el('div', { class: 'kv-item' }, el('span', {}, 'Pages Released / Withheld'), el('strong', {}, `${item.pages_released} released / ${item.pages_withheld} withheld`)),
          el('div', { class: 'kv-item' }, el('span', {}, 'Exemptions Cited'), el('strong', {}, item.exemptions.length ? item.exemptions.map((x) => EXEMPTION_LABELS[x] || x).join(', ') : 'Full Release (None)')),
          el('div', { class: 'kv-item' }, el('span', {}, 'Source Reference'), el('strong', { class: 'mono' }, item.source_url || (item.request_id ? `Account Request ${item.request_id}` : 'Bundled'))),
        ),
      ),
      el('section', { class: 'panel-card' }, el('h3', {}, 'Public-Domain Document Excerpt / File'), assetBlock),
    );
    renderStandardRail(reqRes.requests, appRes.appeals);
    return;
  }

  const parents = [...new Set(cachedAgencies.map((c) => c.parent_agency_id))].sort();
  const qIn = el('input', {
    type: 'search',
    id: 'rr-query',
    value: f.query,
    placeholder: 'Search proactive FOIA disclosures, tracking codes, or unembargoed releases…',
  });
  const parentSel = el(
    'select',
    { id: 'rr-parent' },
    el('option', { value: '' }, 'All Agencies'),
    ...parents.map((p) => el('option', { value: p, selected: f.parent_agency_id === p }, p)),
  );
  const srcSel = el(
    'select',
    { id: 'rr-source' },
    el('option', { value: 'all', selected: f.source_kind === 'all' }, 'All Public Disclosures'),
    el('option', { value: 'agency_reading_room', selected: f.source_kind === 'agency_reading_room' }, 'Federal Reading Rooms'),
    el('option', { value: 'account_released', selected: f.source_kind === 'account_released' }, 'Account Unembargoed Releases'),
  );
  const exSel = el(
    'select',
    { id: 'rr-exemption' },
    el('option', { value: '' }, 'Any Exemption'),
    ...Object.entries(EXEMPTION_LABELS).map(([k, v]) => el('option', { value: k, selected: f.exemption === k }, v)),
  );

  main.replaceChildren(
    el('h1', { class: 'page-heading' }, 'Electronic FOIA Reading Room'),
    el(
      'p',
      { class: 'page-lede' },
      `${rrRes.total_count} publicly visible disclosures (real U.S. federal FOIA reading-room records under 17 U.S.C. § 105 plus account batches whose embargo has lifted or elapsed).`,
    ),
    el(
      'form',
      {
        class: 'filter-bar',
        onsubmit: (e) => {
          e.preventDefault();
          f.query = qIn.value.trim();
          f.parent_agency_id = parentSel.value;
          f.source_kind = srcSel.value;
          f.exemption = exSel.value;
          renderRoute();
        },
      },
      el('div', { class: 'field-group wide' }, el('label', { for: 'rr-query' }, 'Keyword / Tracking Code'), qIn),
      el('div', { class: 'field-group' }, el('label', { for: 'rr-parent' }, 'Agency'), parentSel),
      el('div', { class: 'field-group' }, el('label', { for: 'rr-source' }, 'Source'), srcSel),
      el('div', { class: 'field-group' }, el('label', { for: 'rr-exemption' }, 'Exemption'), exSel),
      el('button', { type: 'submit', class: 'btn btn-primary' }, 'Search'),
    ),
    el(
      'div',
      { class: 'list-stack', id: 'reading-room-rows' },
      ...rrRes.items.slice(0, 45).map((it) =>
        el(
          'article',
          { class: 'rr-row', dataset: { itemId: it.item_id } },
          el('a', { href: `#/reading-room/${encodeURIComponent(it.item_id)}`, class: 'list-row-title' }, it.title),
          el(
            'div',
            { class: 'rr-row-meta' },
            `${it.component_abbreviation} · ${it.agency_tracking_code} · ${humanLabel(it.record_type)} · ${fmtDate(it.released_date)} · ${it.pages_released} pp. · ${it.has_bundled_asset ? 'Bundled Excerpt Available' : 'Catalog Record'}`,
          ),
        ),
      ),
    ),
  );

  renderStandardRail(reqRes.requests, appRes.appeals);
}

// 7. Route #/appeals and #/appeals/:appeal_id (W5)
async function renderAppeals(main, route, appealId = null) {
  const reqRes = await ensureBaseCatalog();
  const appArgs = {};
  if (filters.appeals.state) appArgs.state = filters.appeals.state;
  const appRes = await mcpCall('appeals.list', appArgs);
  const formVersion = structuredClone(currentVersion);

  if (appealId) {
    const detail = (await mcpCall('appeal.get', { appeal_id: appealId })).appeal;
    main.replaceChildren(
      el('p', { class: 'list-row-sub' }, el('a', { href: '#/appeals' }, '← Back to Administrative Appeals')),
      el('h1', { class: 'page-heading' }, `Administrative Appeal ${detail.tracking_number}`),
      el(
        'div',
        { class: 'action-row' },
        stateBadge(detail.state),
        el('span', { class: 'badge badge-purple' }, humanLabel(detail.grounds)),
        el('span', { class: 'badge badge-blue' }, detail.component_abbreviation),
      ),
      el(
        'section',
        { class: 'panel-card' },
        el('h3', {}, 'Appeal Filing & Ruling Details'),
        el(
          'div',
          { class: 'kv-list' },
          el('div', { class: 'kv-item' }, el('span', {}, 'Appeal ID'), el('strong', { class: 'mono' }, detail.appeal_id)),
          el(
            'div',
            { class: 'kv-item' },
            el('span', {}, 'Parent FOIA Request'),
            el(
              'strong',
              {},
              el('a', { href: `#/requests/${encodeURIComponent(detail.foia_request_id)}` }, detail.parent_request?.title || detail.foia_request_id),
            ),
          ),
          el('div', { class: 'kv-item' }, el('span', {}, 'Submitted At'), el('strong', {}, fmtDateTime(detail.submitted_at))),
          el('div', { class: 'kv-item' }, el('span', {}, 'Contested Items'), el('strong', {}, detail.contested_item_ids.length ? detail.contested_item_ids.join(', ') : 'Constructive Denial (Whole Request)')),
          el('div', { class: 'kv-item' }, el('span', {}, 'Decided At'), el('strong', {}, fmtDateTime(detail.decided_at))),
          el('div', { class: 'kv-item' }, el('span', {}, 'Requested Remedy'), el('strong', {}, detail.requested_remedy)),
        ),
        el('h3', {}, 'Statutory Appeal Argument'),
        el('p', {}, detail.argument),
        detail.decision_summary
          ? el('div', { class: 'callout-warn' }, `Agency Appeal Determination (${humanLabel(detail.state)}): ${detail.decision_summary}`)
          : null,
      ),
      el(
        'section',
        { class: 'panel-card' },
        el('h3', {}, 'Appeal Correspondence Thread'),
        el(
          'ul',
          { class: 'timeline-list' },
          ...detail.correspondence.map((c) =>
            el(
              'li',
              { class: 'timeline-item' },
              el('div', { class: 'timeline-meta' }, `${fmtDateTime(c.at)} · ${humanLabel(c.actor)}`),
              el('div', {}, c.summary),
            ),
          ),
        ),
      ),
    );
    renderStandardRail(reqRes.requests, appRes.appeals);
    return;
  }

  const preReqId = route.params.get('request') || filters.appeals.selected_request_id || reqRes.requests.find((r) => r.adverse_appeal_eligible || r.constructive_appeal_eligible)?.id || reqRes.requests[0]?.id || '';
  const reqSelect = el(
    'select',
    { id: 'appeal-request-id', required: true },
    ...reqRes.requests
      .filter((r) => r.state !== 'draft')
      .map((r) =>
        el(
          'option',
          { value: r.id, selected: r.id === preReqId },
          `${r.component_abbreviation} · ${r.title} [${humanLabel(r.state)}${r.constructive_appeal_eligible ? ' — Constructive Eligible' : r.adverse_appeal_eligible ? ' — Adverse Eligible' : ''}]`,
        ),
      ),
  );
  const selectedReq = reqRes.requests.find((r) => r.id === reqSelect.value);
  const defaultGrounds = selectedReq?.constructive_appeal_eligible ? 'constructive_denial' : 'adverse_determination';
  const groundsSel = el(
    'select',
    { id: 'appeal-grounds' },
    el('option', { value: 'adverse_determination', selected: defaultGrounds === 'adverse_determination' }, 'Adverse Determination / Exemption Withholdings (<= 90-day cutoff)'),
    el('option', { value: 'constructive_denial', selected: defaultGrounds === 'constructive_denial' }, 'Constructive Denial (Open Non-Tolled Request Overdue Past Statutory Due Date)'),
  );
  const defaultContested = (selectedReq?.release_batches || [])
    .flatMap((b) => b.items)
    .filter((it) => it.disposition !== 'released_full' || it.exemptions.length > 0)
    .map((it) => it.item_id)
    .join(', ');
  const contestedIn = el('input', {
    type: 'text',
    id: 'appeal-contested-items',
    value: defaultContested,
    placeholder: 'Comma-separated withheld/redacted item IDs (e.g. item-104-1)',
  });
  const argIn = el('textarea', {
    id: 'appeal-argument',
    required: true,
    placeholder: 'State statutory grounds under 5 U.S.C. § 552(a)(6)(A) contesting segregability, exemption scope, or agency non-response (>= 20 chars)…',
  });
  const remedyIn = el('input', {
    type: 'text',
    id: 'appeal-remedy',
    value: 'Segregate and release non-exempt factual portions or issue item-by-item determination.',
  });

  reqSelect.addEventListener('change', () => {
    filters.appeals.selected_request_id = reqSelect.value;
    renderRoute();
  });

  main.replaceChildren(
    el('h1', { class: 'page-heading' }, 'Administrative FOIA Appeals'),
    el(
      'p',
      { class: 'page-lede' },
      'Appeal adverse determinations within 90 calendar days (23:59:59 in the component IANA time zone), or appeal constructive denials whenever an open non-tolled request exceeds statutory_due_at.',
    ),
    el(
      'section',
      { class: 'panel-card', id: 'appeal-submit-card' },
      el('h3', {}, 'File Administrative Appeal'),
      el(
        'form',
        {
          id: 'appeal-submit-form',
          onsubmit: async (e) => {
            e.preventDefault();
            try {
              const contested = contestedIn.value
                .split(',')
                .map((s) => s.trim())
                .filter(Boolean);
              const res = await mcpWrite(
                'appeal.submit',
                {
                  id: reqSelect.value,
                  grounds: groundsSel.value,
                  ...(contested.length ? { contested_item_ids: contested } : {}),
                  argument: argIn.value.trim(),
                  requested_remedy: remedyIn.value.trim(),
                },
                formVersion,
              );
              showFlash(`Filed administrative appeal ${res.appeal.tracking_number}.`);
              location.hash = `#/appeals/${encodeURIComponent(res.appeal.appeal_id)}`;
            } catch (err) {
              showError(err);
            }
          },
        },
        el(
          'div',
          { class: 'form-grid' },
          el('div', { class: 'form-field full' }, el('label', { for: 'appeal-request-id' }, 'Target FOIA Request *'), reqSelect),
          el('div', { class: 'form-field' }, el('label', { for: 'appeal-grounds' }, 'Statutory Appeal Grounds *'), groundsSel),
          el('div', { class: 'form-field' }, el('label', { for: 'appeal-contested-items' }, 'Contested Item IDs (for withholdings)'), contestedIn),
          el('div', { class: 'form-field full' }, el('label', { for: 'appeal-argument' }, 'Administrative Appeal Argument *'), argIn),
          el('div', { class: 'form-field full' }, el('label', { for: 'appeal-remedy' }, 'Requested Remedy'), remedyIn),
        ),
        el('button', { type: 'submit', class: 'btn btn-primary' }, 'Submit Administrative Appeal'),
      ),
    ),
    el(
      'section',
      { class: 'panel-card' },
      el('h3', {}, `Filed Appeals (${appRes.appeals.length})`),
      el(
        'div',
        { class: 'list-stack', id: 'appeals-list-rows' },
        ...(appRes.appeals.length
          ? appRes.appeals.map((ap) =>
              el(
                'article',
                { class: 'list-row', dataset: { appealId: ap.appeal_id } },
                el(
                  'div',
                  {},
                  el('a', { href: `#/appeals/${encodeURIComponent(ap.appeal_id)}`, class: 'list-row-title' }, `${ap.tracking_number} · ${ap.request_title}`),
                  el('span', { class: 'list-row-sub' }, `${ap.component_abbreviation} · ${humanLabel(ap.grounds)}`),
                ),
                el('div', {}, stateBadge(ap.state)),
                el('div', {}, fmtDate(ap.submitted_at)),
                el('div', {}, el('a', { href: `#/appeals/${encodeURIComponent(ap.appeal_id)}`, class: 'btn btn-secondary btn-sm' }, 'Open Ruling')),
              ),
            )
          : [el('p', { class: 'list-row-sub' }, 'No administrative appeals filed yet.')]),
      ),
    ),
  );

  renderStandardRail(reqRes.requests, appRes.appeals);
}

// 8. Route #/data (W1 Quarterly & annual statutory FOIA data)
async function renderDataPage(main) {
  const reqRes = await ensureBaseCatalog();
  const appRes = await mcpCall('appeals.list', {});
  const f = filters.data;
  const qArgs = {};
  if (f.parent_agency_id) qArgs.parent_agency_id = f.parent_agency_id;
  if (f.component_id) qArgs.component_id = f.component_id;
  if (f.period) qArgs.period = f.period;
  if (f.fiscal_year) qArgs.fiscal_year = Number(f.fiscal_year);
  if (f.provenance) qArgs.provenance = f.provenance;

  const statsRes = await mcpCall('stats.query', qArgs);
  const s = statsRes.summary;
  const parents = [...new Set(cachedAgencies.map((c) => c.parent_agency_id))].sort();
  const periods = ['2025-Q1', '2025-Q2', '2025-Q3', '2025-Q4', '2026-Q1', '2026-Q2', '2026-Q3', '2026-Q4'];

  const parentSel = el(
    'select',
    { id: 'data-parent' },
    el('option', { value: '' }, 'All Agencies'),
    ...parents.map((p) => el('option', { value: p, selected: f.parent_agency_id === p }, p)),
  );
  const compSel = el(
    'select',
    { id: 'data-component' },
    el('option', { value: '' }, 'All 18 Components'),
    ...cachedAgencies.map((c) => el('option', { value: c.component_id, selected: f.component_id === c.component_id }, `${c.parent_agency_id} · ${c.abbreviation}`)),
  );
  const periodSel = el(
    'select',
    { id: 'data-period' },
    el('option', { value: '' }, 'All Calendar Quarters'),
    ...periods.map((p) => el('option', { value: p, selected: f.period === p }, p)),
  );
  const provSel = el(
    'select',
    { id: 'data-provenance' },
    el('option', { value: '' }, 'All Partitions'),
    el('option', { value: 'real', selected: f.provenance === 'real' }, 'Real FOIA.gov (FY2025 Q2–FY2026 Q4)'),
    el('option', { value: 'synthetic_completion', selected: f.provenance === 'synthetic_completion' }, 'Synthetic Completion (FY2027 Q1)'),
  );

  main.replaceChildren(
    el('h1', { class: 'page-heading' }, 'Quarterly & Annual FOIA Statutory Data'),
    el(
      'p',
      { class: 'page-lede' },
      'Explore received, processed, ending backlog, track medians, fee-waiver rulings, and statutory exemption counts across 2025-Q1 through 2026-Q4 (mapped to federal fiscal quarters FY2025-Q2 through FY2027-Q1).',
    ),
    el(
      'form',
      {
        class: 'filter-bar',
        onsubmit: (e) => {
          e.preventDefault();
          f.parent_agency_id = parentSel.value;
          f.component_id = compSel.value;
          f.period = periodSel.value;
          f.provenance = provSel.value;
          renderRoute();
        },
      },
      el('div', { class: 'field-group' }, el('label', { for: 'data-parent' }, 'Agency'), parentSel),
      el('div', { class: 'field-group' }, el('label', { for: 'data-component' }, 'Component'), compSel),
      el('div', { class: 'field-group' }, el('label', { for: 'data-period' }, 'Calendar Quarter'), periodSel),
      el('div', { class: 'field-group' }, el('label', { for: 'data-provenance' }, 'Provenance'), provSel),
      el('button', { type: 'submit', class: 'btn btn-primary' }, 'Query'),
      el(
        'button',
        {
          type: 'button',
          class: 'btn btn-secondary',
          onclick: () => {
            f.parent_agency_id = '';
            f.component_id = '';
            f.period = '';
            f.fiscal_year = '';
            f.provenance = '';
            renderRoute();
          },
        },
        'Reset',
      ),
    ),
    el(
      'section',
      { class: 'panel-card' },
      el('h3', {}, 'Quarterly & Annual FOIA Volume Summary'),
      el(
        'div',
        { class: 'kv-list' },
        el('div', { class: 'kv-item' }, el('span', {}, `Requests Received (${s.row_count} quarterly rows)`), el('strong', {}, s.total_received.toLocaleString())),
        el('div', { class: 'kv-item' }, el('span', {}, 'Requests Processed'), el('strong', {}, s.total_processed.toLocaleString())),
        el('div', { class: 'kv-item' }, el('span', {}, 'Fee Waivers Granted'), el('strong', {}, s.fee_waivers_granted.toLocaleString())),
        el('div', { class: 'kv-item' }, el('span', {}, 'Latest Quarter Ending Backlog'), el('strong', {}, s.latest_ending_backlog.toLocaleString())),
      ),
    ),
    el(
      'section',
      { class: 'panel-card' },
      el('h3', {}, 'Statutory Exemptions Cited Across Selected Quarters'),
      el(
        'div',
        { class: 'kv-list' },
        ...Object.entries(s.exemptions_totals).map(([k, val]) =>
          el('div', { class: 'kv-item' }, el('span', {}, EXEMPTION_LABELS[k] || humanLabel(k)), el('strong', {}, val.toLocaleString())),
        ),
      ),
    ),
    el(
      'section',
      { class: 'panel-card' },
      el('h3', {}, 'Component Quarterly FOIA Report Ledger (2025-Q1 through 2026-Q4)'),
      el(
        'div',
        { class: 'data-table-wrap' },
        el(
          'table',
          { class: 'data-table', id: 'stats-table' },
        el(
          'thead',
          {},
          el(
            'tr',
            {},
            el('th', {}, 'Component'),
            el('th', {}, 'Cal. Period'),
            el('th', {}, 'Fiscal Qtr'),
            el('th', {}, 'Received'),
            el('th', {}, 'Processed'),
            el('th', {}, 'Backlog'),
            el('th', {}, 'Simple / Complex Med.'),
            el('th', {}, 'Partition'),
          ),
        ),
        el(
          'tbody',
          {},
          ...statsRes.rows.map((row) =>
            el(
              'tr',
              {},
              el('td', {}, el('strong', {}, row.component_id.toUpperCase())),
              el('td', {}, row.period),
              el('td', {}, row.fiscal_quarter),
              el('td', {}, row.received.toLocaleString()),
              el('td', {}, row.processed.toLocaleString()),
              el('td', {}, row.ending_backlog.toLocaleString()),
              el('td', {}, `${row.simple_median_days}d / ${row.complex_median_days}d`),
              el(
                'td',
                {},
                el(
                  'span',
                  { class: `badge ${row.provenance === 'real' ? 'badge-green' : 'badge-amber'}` },
                  row.provenance === 'real' ? 'Real FOIA.gov' : 'FY27-Q1 Completion',
                ),
                ),
              ),
            ),
          ),
        ),
      ),
    ),
  );

  renderStandardRail(reqRes.requests, appRes.appeals);
}

let renderSeq = 0;
async function renderRoute() {
  const mySeq = ++renderSeq;
  const route = parseRoute();
  updateActiveNav(route.name);
  const main = document.getElementById('main-content');
  main.dataset.route = route.raw;
  pushBusy();
  try {
    if (route.name === 'home') await renderHome(main);
    else if (route.name === 'agencies') await renderAgencies(main);
    else if (route.name === 'request-new') await renderRequestNew(main, route);
    else if (route.name === 'requests') await renderRequestsList(main);
    else if (route.name === 'request-detail') await renderRequestDetail(main, route.id);
    else if (route.name === 'reading-room') await renderReadingRoom(main, null);
    else if (route.name === 'reading-room-item') await renderReadingRoom(main, route.item_id);
    else if (route.name === 'appeals') await renderAppeals(main, route, null);
    else if (route.name === 'appeal-detail') await renderAppeals(main, route, route.appeal_id);
    else if (route.name === 'data') await renderDataPage(main);
    syncHeaderPills();
  } catch (err) {
    if (mySeq === renderSeq) showError(err);
  } finally {
    popBusy();
  }
}

async function bootstrap() {
  document.getElementById('refresh-btn').addEventListener('click', () => {
    clearAlerts();
    cachedAgencies = [];
    renderRoute();
  });

  window.addEventListener('hashchange', () => {
    document.getElementById('error-bar').hidden = true;
    renderRoute();
  });

  try {
    const rawHash = location.hash.slice(1);
    const hashParams = new URLSearchParams(rawHash);
    const token = hashParams.get('access');
    if (token) {
      const sess = await hostFetch('/session', 'POST', { token });
      csrfToken = sess.csrf;
      history.replaceState(null, '', location.pathname + '#/');
    } else {
      const sess = await hostFetch('/session', 'GET');
      csrfToken = sess.csrf;
      if (!location.hash) {
        history.replaceState(null, '', location.pathname + '#/');
      }
    }
    await hostFetch('/api/tools', 'GET');
    await renderRoute();
  } catch (err) {
    showError(err);
  }
}

bootstrap();
