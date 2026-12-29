import {
  esc, fmtDate, fmtDateTime, fmtPct, activeCut, coverAsset, assetUrl,
  visibilityBadge, scopeLabel, kindLabel, blockerTitle, isRevoked, isSigned, failedReleaseHtml, friendlyError,
  CHANNEL_TZ, parseChannelLocal, utcToChannelLocal, cutLabel, titleCase,
} from './view.js';

const mainEl = document.getElementById('app');
const toastEl = document.getElementById('toast');
const globalSearchEl = document.getElementById('global-search');

const state = {
  version: null,
  csrf: '',
  tools: [],
  projects: [],
  audits: new Map(),
  library: [],
  contentFilter: 'all',
  contentLayout: 'grid',
  searchQuery: '',
  selectedCutByProject: new Map(),
  noteFilter: 'all',
  lastEpisodeId: null,
  libFilters: {
    query: '',
    kind: '',
    mood: '',
    max_bpm: '',
    license_scope: '',
    active: false,
  },
  banner: null,
  reqSeq: 0,
  frames: {},
  tracks: [],
  detailsDrafts: new Map(), // projectId -> unsaved Details fields
  noteDrafts: new Map(),    // projectId -> { timecode, text }
  pendingNote: null,        // { id, cut_id, timecode, text, note_id, request_id, expected_version }
  libFilterDraft: null,
  libAssignByTrack: new Map(),
  routeSeq: 0,
};

let activePageDraftCapture = null;
function captureActivePageDrafts() {
  if (typeof activePageDraftCapture === 'function') {
    try { activePageDraftCapture(); } catch (_) {}
  }
}

function isNetworkError(err) {
  return Boolean(err && (err.code === 'network_error' || err instanceof TypeError || /failed to fetch|networkerror|load failed|fetch failed/i.test(String(err.message || ''))));
}

function friendlyRuntimeError(err) {
  if (isNetworkError(err)) return 'Cannot connect to CutRoom Studio. Check your connection and try again.';
  return err?.message || String(err);
}

// Guard against a double-click landing on the next row after a row disappears (e.g. Resolve under Open filter)
// or right after a row action finishes.
let listActionGuard = null;
const isPointerClick = ev => ev && (ev.detail > 0 || Boolean(ev.isTrusted && ev.pointerType));
function isGuardedListClick(ev, kind) {
  if (!isPointerClick(ev) || !listActionGuard || listActionGuard.kind !== kind) return false;
  const now = performance.now();
  if (now > listActionGuard.until) return false;
  return Math.hypot((ev.clientX || 0) - listActionGuard.x, (ev.clientY || 0) - listActionGuard.y) < 40;
}
function armListActionGuard(ev, kind, ms = 1000) {
  if (!isPointerClick(ev)) return;
  listActionGuard = { kind, x: ev.clientX || 0, y: ev.clientY || 0, until: performance.now() + ms };
}
function extendListActionGuard(kind, ms = 950) {
  if (listActionGuard && listActionGuard.kind === kind) {
    listActionGuard.until = Math.max(listActionGuard.until, performance.now() + ms);
  }
}

if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
let navIdSeq = 0;
function currentNavState() {
  const st = history.state && typeof history.state === 'object' ? history.state : {};
  return { navId: st.navId || ++navIdSeq, scrollY: Number.isFinite(st.scrollY) ? st.scrollY : 0 };
}
function saveNavState(patch = {}) {
  const next = { ...currentNavState(), ...patch };
  try { history.replaceState(next, '', window.location.pathname + window.location.search + window.location.hash); } catch (_) {}
  return next;
}
saveNavState({ scrollY: window.scrollY });
let scrollSaveTimer = null;
window.addEventListener('scroll', () => {
  clearTimeout(scrollSaveTimer);
  scrollSaveTimer = setTimeout(() => { saveNavState({ scrollY: window.scrollY }); }, 80);
}, { passive: true });

function restoreScrollAndFocus(token, { restoreScrollY = null, focusKey = null, fallbackFocusKey = null } = {}) {
  if (restoreScrollY != null) {
    window.scrollTo(0, restoreScrollY);
    requestAnimationFrame(() => { if (!movedOn(token)) window.scrollTo(0, restoreScrollY); });
  }
  if (focusKey || fallbackFocusKey) {
    const pick = k => (k ? mainEl.querySelector(`[data-focus-key="${CSS.escape(k)}"]`) : null);
    const target = pick(focusKey) || pick(fallbackFocusKey);
    if (target) target.focus({ preventScroll: true });
  }
}

let bannerAutoTimer = null;
function scheduleBannerAutoDismiss() {
  clearTimeout(bannerAutoTimer);
  if (state.banner && state.banner.type !== 'error') {
    bannerAutoTimer = setTimeout(() => { clearFloatingBanner(); }, 6000);
  }
}

function clearFloatingBanner() {
  clearTimeout(bannerAutoTimer);
  state.banner = null;
  for (const el of mainEl.querySelectorAll('.alert-floating-wrap, .alert-floating')) el.remove();
}

function showFloatingNotice(text, type = 'error') {
  state.banner = { type, text };
  const cls = type === 'error' ? 'alert-error' : type === 'ok' ? 'alert-ok' : 'alert-info';
  let wrap = mainEl.querySelector('.alert-floating-wrap');
  if (!wrap) {
    wrap = document.createElement('div');
    wrap.className = 'alert-floating-wrap';
    wrap.innerHTML = `<div class="alert alert-floating ${cls}" role="alert"></div><button type="button" class="alert-close" aria-label="Dismiss message">&times;</button>`;
    mainEl.appendChild(wrap);
  }
  const node = wrap.querySelector('.alert-floating');
  node.className = `alert alert-floating ${cls}`;
  node.textContent = text;
  scheduleBannerAutoDismiss();
}

// Each navigation gets a number. A view that is still loading when the user moves on stops
// before drawing, so a slow page never replaces a newer one (or its tab title).
const nextRenderToken = () => ++state.routeSeq;
const movedOn = token => token !== state.routeSeq;
// After a write, a page is drawn again only if the user is still on it.
const onPage = (view, id) => { const r = parseRoute(); return r.view === view && r.id === id; };

const CANDIDATE_LABELS = ['Candidate A', 'Candidate B', 'Candidate C'];
const candidateLabel = (cut, assetId) => CANDIDATE_LABELS[(cut?.thumbnails || []).indexOf(assetId)] || 'Thumbnail';
const trackTitle = id => state.tracks.find(t => t.id === id)?.title || 'Unlisted track';
const projectTitle = id => state.projects.find(p => p.id === id)?.title || 'this episode';

// Picture for an episode: its thumbnail or keyframe asset, else its local Content-page frame.
function coverImage(project) {
  const asset = coverAsset(project);
  if (asset) return { src: assetUrl(asset), alt: `${project.title} thumbnail` };
  const frame = state.frames[project.id];
  return frame ? { src: frame.file, alt: frame.alt } : null;
}

function setTitle(...parts) {
  document.title = [...parts.filter(Boolean), 'CutRoom Studio'].join(' - ');
}

// Disable a control while its request runs, so a double click sends once, and surface network errors visibly.
async function whileBusy(btn, fn) {
  if (!btn || btn.disabled) return;
  btn.disabled = true;
  btn.setAttribute('aria-busy', 'true');
  try {
    await fn();
  } catch (err) {
    const msg = friendlyRuntimeError(err);
    showFloatingNotice(msg, 'error');
  } finally {
    if (btn.isConnected) { btn.disabled = false; btn.removeAttribute('aria-busy'); }
  }
}

let toastTimer = null;
function showToast(msg, isError = false) {
  if (!toastEl) return;
  // Floating .alert-floating already displays action results visibly; only use #toast when no banner is rendered.
  if (state.banner) {
    toastEl.hidden = true;
    return;
  }
  toastEl.textContent = msg;
  toastEl.classList.toggle('toast-error', Boolean(isError));
  toastEl.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toastEl.hidden = true; }, 3500);
}

async function httpJson(url, method = 'GET', bodyObj = null) {
  const headers = {};
  if (method === 'POST') {
    headers['Content-Type'] = 'application/json';
    if (state.csrf) headers['X-Pale-CSRF'] = state.csrf;
  }
  let r;
  try {
    r = await fetch(url, {
      method,
      headers,
      body: method === 'POST' ? JSON.stringify(bodyObj) : undefined,
    });
  } catch (_) {
    throw Object.assign(new Error('Cannot connect to CutRoom Studio. Check your connection and try again.'), { code: 'network_error' });
  }
  let data;
  try {
    data = await r.json();
  } catch (_) {
    if (!r.ok) throw Object.assign(new Error(`Request failed (${r.status})`), { code: 'http_' + r.status });
    throw Object.assign(new Error('CutRoom Studio returned an unreadable response.'), { code: 'invalid_response' });
  }
  if (!r.ok) {
    throw Object.assign(new Error(data.error || `Request failed (${r.status})`), { code: 'http_' + r.status });
  }
  return data;
}

async function initSession() {
  const hash = window.location.hash ? window.location.hash.slice(1) : '';
  const token = new URLSearchParams(hash).get('access');
  if (token) {
    window.history.replaceState(null, '', window.location.pathname || '/');
    const s = await httpJson('/session', 'POST', { token });
    state.csrf = s.csrf;
  } else {
    const s = await httpJson('/session', 'GET');
    state.csrf = s.csrf;
  }
  const discovered = await httpJson('/api/tools', 'GET');
  state.tools = discovered.tools || [];
  try {
    const r = await fetch('/frames/manifest.json');
    if (r.ok) state.frames = await r.json();
  } catch { state.frames = {}; }
}

async function refreshTracks() {
  const res = await callTool('cutroom.library.search', { kind: 'bgm' });
  if (res.status === 'ok') state.tracks = res.items || [];
  return state.tracks;
}

function hasTool(name) {
  return state.tools.some(t => t.name === name);
}

async function callTool(name, args = {}, isWrite = false, idemp = null) {
  if (!state.csrf) await initSession();
  if (isWrite && !state.version && !idemp?.expected_version) {
    await refreshProjects();
  }
  const payload = isWrite
    ? {
        ...args,
        expected_version: idemp?.expected_version ?? state.version,
        request_id: idemp?.request_id || `gui-${Date.now()}-${++state.reqSeq}`,
      }
    : args;

  const data = await httpJson('/api/call', 'POST', { name, arguments: payload });
  if (data.version) state.version = data.version;
  if (isWrite && data.status === 'stale_version' && data.current_version) state.version = data.current_version;
  return data;
}

// A one-click change (select a thumbnail, set visibility, resolve a note...) states its whole intent,
// so after an outside change it is re-read and sent once more instead of failing.
async function callWrite(name, args, idemp = null) {
  let res = await callTool(name, args, true, idemp);
  if (res.status === 'stale_version') {
    await refreshProjects();
    if (idemp) {
      idemp.expected_version = structuredClone(state.version);
      idemp.request_id = `gui-${Date.now()}-${++state.reqSeq}`;
    }
    res = await callTool(name, args, true, idemp);
  }
  return res;
}

async function refreshProjects() {
  const res = await callTool('cutroom.projects.list', {});
  if (res.status === 'ok') {
    state.projects = res.items || [];
    // The list carries each episode's clearance result, so one call covers every card.
    state.audits = new Map(state.projects.map(p => [p.id, p.clearance]));
  }
  return state.projects;
}

function projectDateLine(p) {
  if (p.published_at) return `Published ${fmtDate(p.published_at)}`;
  if (p.schedule) return `Scheduled ${fmtDateTime(p.schedule.at)}`;
  if (p.visibility === 'unlisted') return 'Unlisted';
  if (p.release_blockers.length) return 'Scheduled release failed';
  return 'Not public';
}

function projectStateWord(p) {
  if (p.published_at) return fmtDate(p.published_at);
  if (p.schedule) return 'Scheduled';
  if (p.visibility === 'unlisted') return 'Unlisted';
  return 'Private';
}

function projectCheckHtml(p, cut) {
  const openNotes = cut ? cut.notes.filter(n => !n.resolved_at).length : 0;
  const audit = state.audits.get(p.id);
  if (audit && !audit.cleared) {
    const blockers = audit.blockers;
    if (openNotes > 0 && blockers.length === openNotes) {
      return `<span class="badge badge-warn">${openNotes} open note${openNotes === 1 ? '' : 's'}</span>`;
    }
    return `<span class="badge badge-warn">${blockers.length} blocker${blockers.length === 1 ? '' : 's'}</span>`;
  }
  if (openNotes > 0) return `<span class="badge badge-warn">${openNotes} open note${openNotes === 1 ? '' : 's'}</span>`;
  return '<span class="badge badge-ok">Ready</span>';
}

async function loadProjectWithAudit(id) {
  const [projRes, auditRes] = await Promise.all([
    callTool('cutroom.projects.get', { id }),
    callTool('cutroom.projects.audit_clearance', { id }),
  ]);
  if (projRes.status !== 'ok') return null;
  if (auditRes.status === 'ok') {
    state.audits.set(id, { cleared: auditRes.cleared, blockers: auditRes.blockers || [] });
  }
  return projRes.item;
}

async function searchLibrary(filters = {}) {
  const args = {};
  if (filters.kind) args.kind = filters.kind;
  if (filters.query && filters.query.trim()) args.query = filters.query.trim();
  if (filters.mood) args.mood = filters.mood;
  if (filters.max_bpm !== '' && filters.max_bpm !== null && filters.max_bpm !== undefined) {
    const n = Number(filters.max_bpm);
    if (Number.isInteger(n) && n >= 1) args.max_bpm = n;
  }
  if (filters.license_scope) args.license_scope = filters.license_scope;
  if (filters.active) args.active = true;
  const res = await callTool('cutroom.library.search', args);
  if (res.status === 'ok') {
    state.library = res.items || [];
  }
  return state.library;
}

function parseRoute() {
  const path = window.location.pathname || '/';
  const decode = v => { try { return decodeURIComponent(v); } catch { return null; } };
  if (path === '/' || path === '') return { view: 'content' };
  if (path === '/library' || path === '/library/') return { view: 'library' };
  const m = /^\/projects\/([^/]+)(?:\/(thumbnails|review))?\/?$/.exec(path);
  if (m) {
    const id = decode(m[1]);
    if (id === null) return { view: 'not_found' };
    return { view: m[2] || 'details', id };
  }
  return { view: 'not_found' };
}

function renderNotFound(what = 'page') {
  activePageDraftCapture = null;
  setTitle('Not found');
  mainEl.innerHTML = `
    <div class="panel panel-pad not-found">
      <h1 class="page-title">${what === 'episode' ? 'Episode not found' : 'Page not found'}</h1>
      <p class="muted-copy">${what === 'episode' ? 'This episode does not exist or was removed from the channel.' : 'This page does not exist in CutRoom Studio.'}</p>
      <a class="btn btn-primary" href="/" data-link="/">Back to Channel content</a>
    </div>`;
}

function navigate(path) {
  captureActivePageDrafts();
  state.banner = null;
  if (window.location.pathname !== path) {
    saveNavState({ scrollY: window.scrollY });
    state.libFilterDraft = null;
    state.libAssignByTrack.clear();
    window.history.pushState({ navId: ++navIdSeq, scrollY: 0 }, '', path);
  }
  render({ restoreScrollY: 0 });
}

function updateTopNav(route) {
  const links = document.querySelectorAll('.topnav .nav-link');
  const activeKey = route.view === 'library' ? 'library'
    : route.view === 'review' ? 'review'
    : 'content';
  links.forEach(a => a.classList.toggle('active', a.dataset.nav === activeKey));
  const reviewNav = document.querySelector('.topnav .nav-link[data-nav="review"]');
  if (reviewNav) {
    const targetId = route.id || state.projects.find(p => p.cuts.some(c => c.keyframes.length))?.id || state.projects[0]?.id || 'ep14';
    reviewNav.setAttribute('href', `/projects/${encodeURIComponent(targetId)}/review`);
    reviewNav.dataset.link = `/projects/${encodeURIComponent(targetId)}/review`;
  }
}

function projectTabs(project, currentTab) {
  const pid = encodeURIComponent(project.id);
  const cut = activeCut(project);
  const openCount = (cut?.notes || []).filter(n => !n.resolved_at).length;
  const thumbCount = (cut?.thumbnails || []).length;
  return `
    <div class="page-header">
      <div>
        <a class="back-link" href="/" data-link="/">&larr; Channel content</a>
        <h1 class="page-title">${esc(project.title)}</h1>
        <p class="page-sub">
          ${esc(cutLabel(project.active_cut))}${project.published_at ? ` &middot; Published ${esc(fmtDate(project.published_at))}` : ''}
        </p>
      </div>
      <div class="field-row">
        ${visibilityBadge(project)}
        ${project.sponsored ? '<span class="badge badge-sponsor">Paid promotion</span>' : ''}
      </div>
    </div>
    <div class="project-tabs" role="tablist">
      <a class="tab-link ${currentTab === 'details' ? 'active' : ''}" href="/projects/${pid}" data-link="/projects/${pid}">Details &amp; checks</a>
      <a class="tab-link ${currentTab === 'thumbnails' ? 'active' : ''}" href="/projects/${pid}/thumbnails" data-link="/projects/${pid}/thumbnails">Thumbnails (${thumbCount})</a>
      <a class="tab-link ${currentTab === 'review' ? 'active' : ''}" href="/projects/${pid}/review" data-link="/projects/${pid}/review">Review${openCount ? ` (${openCount})` : ''}</a>
    </div>
  `;
}

function renderBanner() {
  if (!state.banner) return '';
  scheduleBannerAutoDismiss();
  const cls = state.banner.type === 'error' ? 'alert-error'
    : state.banner.type === 'ok' ? 'alert-ok' : 'alert-info';
  return `<div class="alert-floating-wrap"><div class="alert alert-floating ${cls}" role="alert">${esc(state.banner.text)}</div><button type="button" class="alert-close" aria-label="Dismiss message">&times;</button></div>`;
}

async function renderContentView(opts = {}) {
  const token = nextRenderToken();
  await Promise.all([refreshProjects(), refreshTracks()]);
  if (movedOn(token)) return;
  activePageDraftCapture = null;
  setTitle('Channel content');
  const projects = state.projects;
  const q = state.searchQuery.trim().toLowerCase();
  const filtered = projects.filter(p => {
    if (q && !`${p.title} ${p.description} ${p.id}`.toLowerCase().includes(q)) return false;
    if (state.contentFilter === 'public') return p.visibility === 'public';
    if (state.contentFilter === 'unlisted') return p.visibility === 'unlisted';
    if (state.contentFilter === 'private') return p.visibility === 'private' && !p.schedule;
    if (state.contentFilter === 'scheduled') return Boolean(p.schedule);
    if (state.contentFilter === 'sponsored') return Boolean(p.sponsored);
    return true;
  }).slice().sort((a, b) => {
    // Active studio cuts with thumbnails/keyframes first, then newest scheduled/published descending
    const rank = p => (!p.published_at && !p.schedule && p.visibility === 'private' && coverAsset(p) ? 3 : p.schedule ? 2 : 0);
    const dr = rank(b) - rank(a);
    if (dr !== 0) return dr;
    const da = a.published_at || a.schedule?.at || '';
    const db = b.published_at || b.schedule?.at || '';
    return db.localeCompare(da);
  });

  // Each count uses the same rule as its filter, so a chip's number is what it shows.
  const pubCount = projects.filter(p => p.visibility === 'public').length;
  const schedCount = projects.filter(p => p.schedule).length;
  const privCount = projects.filter(p => p.visibility === 'private' && !p.schedule).length;
  const unlistedCount = projects.filter(p => p.visibility === 'unlisted').length;
  const sponsoredCount = projects.filter(p => p.sponsored).length;
  const openNotesTotal = projects.reduce((sum, p) => {
    const c = activeCut(p);
    return sum + (c ? c.notes.filter(n => !n.resolved_at).length : 0);
  }, 0);

  const filters = [
    ['all', `All (${projects.length})`],
    ['public', `Public (${pubCount})`],
    ['scheduled', `Scheduled (${schedCount})`],
    ['private', `Private (${privCount})`],
    ['unlisted', `Unlisted (${unlistedCount})`],
    ['sponsored', `Sponsored (${sponsoredCount})`],
  ];

  const rowsHtml = filtered.length ? filtered.map(p => {
    const cut = activeCut(p);
    const thumb = coverImage(p);
    const pid = encodeURIComponent(p.id);
    const dateLine = projectDateLine(p);
    const checkHtml = projectCheckHtml(p, cut);

    return `
      <div class="episode-row" data-project-id="${esc(p.id)}">
        <a class="thumb-box" href="/projects/${pid}" data-link="/projects/${pid}">
          ${thumb
            ? `<img src="${esc(thumb.src)}" alt="${esc(thumb.alt)}" loading="lazy">`
            : `<div class="thumb-placeholder">Processing</div>`}
        </a>
        <div class="ep-meta">
          <a class="ep-title" href="/projects/${pid}" data-link="/projects/${pid}">${esc(p.title)}</a>
          <p class="ep-desc">${esc(p.description)}</p>
          <div class="ep-badges">
            ${p.sponsored ? '<span class="badge badge-sponsor">Paid promotion</span>' : ''}
            ${cut && cut.thumbnails.length > 1 ? `<span class="badge badge-cut">${cut.thumbnails.length} A/B thumbs</span>` : ''}
            <span class="badge badge-private">Music: ${esc(trackTitle(p.track_id))}</span>
          </div>
        </div>
        <div class="col-cell">
          ${visibilityBadge(p)}
          <div class="col-sub">${esc(dateLine)}</div>
        </div>
        <div class="col-cell">
          ${checkHtml}
          <div class="col-sub">${cut ? `${cut.notes.length} note${cut.notes.length === 1 ? '' : 's'}` : '0 notes'}</div>
        </div>
        <div class="row-actions">
          <a class="btn btn-sm" href="/projects/${pid}" data-link="/projects/${pid}">Details</a>
          <a class="btn btn-sm" href="/projects/${pid}/thumbnails" data-link="/projects/${pid}/thumbnails">A/B</a>
          <a class="btn btn-sm btn-primary" href="/projects/${pid}/review" data-link="/projects/${pid}/review">Review</a>
        </div>
      </div>
    `;
  }).join('') : `<div class="panel-pad"><p class="muted-copy">No episodes match the current filter.</p></div>`;

  const cardsHtml = filtered.length ? filtered.map(p => {
    const cut = activeCut(p);
    const thumb = coverImage(p);
    const pid = encodeURIComponent(p.id);
    const dateLine = projectDateLine(p);
    const checkHtml = projectCheckHtml(p, cut);

    return `
      <article class="episode-card" data-project-id="${esc(p.id)}">
        <a class="thumb-box" href="/projects/${pid}" data-link="/projects/${pid}">
          ${thumb
            ? `<img src="${esc(thumb.src)}" alt="${esc(thumb.alt)}" loading="lazy">`
            : `<div class="thumb-placeholder">Processing</div>`}
        </a>
        <div class="ep-card-body">
          <div class="space-between">
            ${visibilityBadge(p)}
            ${checkHtml}
          </div>
          <a class="ep-title" href="/projects/${pid}" data-link="/projects/${pid}">${esc(p.title)}</a>
          <div class="col-sub">${esc(dateLine)}${p.sponsored ? ' · Paid promotion' : ''}</div>
          <div class="ep-card-foot">
            <span class="col-sub">${cut ? `${cut.notes.length} note${cut.notes.length === 1 ? '' : 's'}` : '0 notes'}</span>
            <div class="row-actions">
              <a class="btn btn-sm" href="/projects/${pid}" data-link="/projects/${pid}">Details</a>
              <a class="btn btn-sm" href="/projects/${pid}/thumbnails" data-link="/projects/${pid}/thumbnails">A/B</a>
              <a class="btn btn-sm btn-primary" href="/projects/${pid}/review" data-link="/projects/${pid}/review">Review</a>
            </div>
          </div>
        </div>
      </article>
    `;
  }).join('') : `<div class="panel panel-pad"><p class="muted-copy">No episodes match the current filter.</p></div>`;

  const listSectionHtml = state.contentLayout === 'table' ? `
    <section class="panel" aria-label="Episodes table">
      <div class="episode-row episode-head" aria-hidden="true">
        <div>Video</div>
        <div>Details</div>
        <div>Visibility &amp; Date</div>
        <div>Release Checks</div>
        <div class="text-right">Actions</div>
      </div>
      <div class="episode-list">${rowsHtml}</div>
    </section>
  ` : `
    <section class="episode-grid" aria-label="Episodes grid">
      ${cardsHtml}
    </section>
  `;

  mainEl.innerHTML = `
    <div class="page-header">
      <div>
        <h1 class="page-title">Channel content</h1>
        <p class="page-sub">Manage episode metadata, clearance checks, thumbnail experiments, and timecoded cut reviews.</p>
      </div>
      <div class="field-row">
        <button type="button" class="btn btn-sm" id="toggle-layout-btn" data-focus-key="toggle-layout-btn">${state.contentLayout === 'grid' ? 'Table view' : 'Grid view'}</button>
        <a class="btn btn-primary" href="/library" data-link="/library">Audio Library</a>
      </div>
    </div>

    <div class="filter-bar" role="group" aria-label="Filter episodes">
      ${filters.map(([key, label]) => `
        <button type="button" class="chip ${state.contentFilter === key ? 'active' : ''}" data-filter="${key}" data-focus-key="content-filter-${key}">${esc(label)}</button>
      `).join('')}
    </div>

    ${listSectionHtml}
  `;

  document.getElementById('toggle-layout-btn').addEventListener('click', () => {
    state.contentLayout = state.contentLayout === 'grid' ? 'table' : 'grid';
    renderContentView({ restoreScrollY: window.scrollY, focusKey: 'toggle-layout-btn' })
      .catch(err => showFloatingNotice(friendlyRuntimeError(err), 'error'));
  });

  mainEl.querySelectorAll('[data-filter]').forEach(btn => {
    btn.addEventListener('click', () => {
      const key = btn.dataset.filter;
      state.contentFilter = key;
      renderContentView({ restoreScrollY: window.scrollY, focusKey: 'content-filter-' + key })
        .catch(err => showFloatingNotice(friendlyRuntimeError(err), 'error'));
    });
  });

  restoreScrollAndFocus(token, opts);
}

async function renderDetailsView(id, opts = {}) {
  if (!onPage('details', id)) return;
  const token = nextRenderToken();
  const [project, bgmTracks] = await Promise.all([
    loadProjectWithAudit(id),
    searchLibrary({ kind: 'bgm' }),
  ]);
  if (movedOn(token)) return;
  if (!project) { renderNotFound('episode'); return; }
  setTitle(project.title, 'Details');
  state.tracks = bgmTracks;
  const audit = state.audits.get(id) || { cleared: true, blockers: [] };
  const cut = activeCut(project);
  const preview = coverImage(project);
  const currentTrack = bgmTracks.find(t => t.id === project.track_id);
  const pid = encodeURIComponent(project.id);

  const thumbsHtml = cut && cut.thumbnails.length ? `
    <div class="mini-thumb-strip">
      ${cut.thumbnails.map((aid, idx) => {
        const isActive = cut.active_thumbnail === aid;
        const lbl = CANDIDATE_LABELS[idx] || 'Thumbnail';
        return `
          <button type="button" class="mini-thumb-card ${isActive ? 'active' : ''}" data-select-thumb="${esc(aid)}">
            <img src="${assetUrl(aid)}" alt="${esc(lbl)} for ${esc(project.title)}">
            <div class="mini-thumb-foot">
              <span>${esc(lbl)}</span>
              ${isActive ? '<span class="badge badge-public">Active</span>' : '<span class="select-hint">Select</span>'}
            </div>
          </button>
        `;
      }).join('')}
    </div>
  ` : `<p class="muted-copy">No thumbnail candidates for this version yet.</p>`;

  const blockersHtml = audit.blockers.length
    ? audit.blockers.map(b => `
        <li class="check-item blocked">
          <div>
            <strong>${esc(blockerTitle(b.code))}</strong>
            <div class="col-sub">${esc(b.message)}</div>
          </div>
          ${b.code === 'unresolved_note'
            ? `<a class="btn btn-sm" href="/projects/${pid}/review" data-link="/projects/${pid}/review" data-fix-note>Fix note</a>`
            : `<span class="badge badge-warn">Blocked</span>`}
        </li>
      `).join('')
    : `<li class="check-item passed">
        <div>
          <strong>All release checks passed</strong>
          <div class="col-sub">Copyright &amp; music license, guest releases, and cut review notes are cleared.</div>
        </div>
        <span class="badge badge-ok">Cleared</span>
      </li>`;

  const guestHtml = project.guest_releases.length
    ? project.guest_releases.map((g, gi) => {
        const latest = g.history[g.history.length - 1];
        const signed = isSigned(g);
        return `
          <li class="check-item ${signed ? 'passed' : 'blocked'}">
            <div>
              <strong>Guest appearance release${project.guest_releases.length > 1 ? ` ${gi + 1}` : ''}</strong>
              <div class="col-sub">${esc(latest?.reason || 'Guest release record')} &middot; ${fmtDate(latest?.at)}</div>
            </div>
            <span class="badge ${signed ? 'badge-ok' : 'badge-warn'}">${signed ? 'Signed' : 'Withdrawn'}</span>
          </li>
        `;
      }).join('')
    : `<li class="check-item passed"><div><strong>No guest appearance required</strong><div class="col-sub">Host-only episode.</div></div><span class="badge badge-ok">N/A</span></li>`;

  const overridesHtml = project.overrides.length ? `
    <div class="panel">
      <div class="panel-head"><h3>Recorded release overrides</h3></div>
      <div class="panel-pad">
        <ul class="check-list">
          ${project.overrides.map(o => `
            <li class="check-item">
              <div>
                <strong>${esc(o.reason)}</strong>
                <div class="col-sub">${fmtDateTime(o.at)} &middot; ${o.blockers.length} blocker${o.blockers.length === 1 ? '' : 's'} acknowledged</div>
              </div>
              <span class="badge badge-scheduled">Override</span>
            </li>
          `).join('')}
        </ul>
      </div>
    </div>
  ` : '';

  const schedValue = utcToChannelLocal(project.schedule?.at);
  const tzShort = new Intl.DateTimeFormat('en-US', { timeZone: CHANNEL_TZ, timeZoneName: 'long' })
    .formatToParts(new Date()).find(x => x.type === 'timeZoneName')?.value || 'Pacific Time';
  const canOverride = hasTool('cutroom.projects.override_release');

  mainEl.innerHTML = `
    ${projectTabs(project, 'details')}
    ${renderBanner()}
    ${failedReleaseHtml(project, state.audits.get(id) || { cleared: true, blockers: [] })}
    <div class="details-grid">
      <div class="stack">
        <section class="panel">
          <div class="panel-head"><h2>Video details</h2></div>
          <form id="meta-form" class="panel-pad" novalidate>
            <div class="field">
              <label for="meta-title">Title (required)</label>
              <input id="meta-title" name="title" type="text" value="${esc(project.title)}" required maxlength="200">
            </div>
            <div class="field">
              <label for="meta-desc">Description</label>
              <textarea id="meta-desc" name="description" maxlength="2000">${esc(project.description)}</textarea>
            </div>
            <div class="field-row">
              <button type="submit" class="btn btn-primary" id="save-meta-btn">Save details</button>
              <span id="meta-error" class="err-inline"></span>
            </div>
          </form>
        </section>

        <section class="panel">
          <div class="panel-head">
            <h2>Thumbnail</h2>
            <a class="btn btn-sm" href="/projects/${pid}/thumbnails" data-link="/projects/${pid}/thumbnails">Open A/B results</a>
          </div>
          <div class="panel-pad">${thumbsHtml}</div>
        </section>

        <section class="panel">
          <div class="panel-head">
            <h2>Licensed music track</h2>
            <a class="btn btn-sm" href="/library" data-link="/library">Search Audio Library</a>
          </div>
          <form id="track-form" class="panel-pad">
            <div class="field">
              <label for="track-select">Background track (current: ${esc(currentTrack ? currentTrack.title : 'not in the library')})</label>
              <select id="track-select" name="track_id">
                ${bgmTracks.map(t => `
                  <option value="${esc(t.id)}" ${t.id === project.track_id ? 'selected' : ''}>
                    ${esc(t.title)} · ${t.bpm ?? '—'} BPM · ${esc(titleCase(t.mood))} · ${esc(scopeLabel(t.license_scope))}${isRevoked(t) ? ' · License revoked' : t.expires_at ? ` · Expires ${fmtDate(t.expires_at)}` : ''}
                  </option>
                `).join('')}
              </select>
            </div>
            <button type="submit" class="btn btn-primary" id="assign-track-btn">Assign music track</button>
          </form>
        </section>

        <section class="panel">
          <div class="panel-head"><h2>Disclosure &amp; guest releases</h2></div>
          <div class="panel-pad">
            <ul class="check-list">
              <li class="check-item ${project.sponsored ? 'passed' : ''}">
                <div>
                  <strong>Paid promotion disclosure</strong>
                  <div class="col-sub">${project.sponsored ? 'Episode contains paid promotion; commercial-sponsored music license required.' : 'Non-sponsored editorial episode.'}</div>
                </div>
                <span class="badge ${project.sponsored ? 'badge-sponsor' : 'badge-private'}">${project.sponsored ? 'Disclosed' : 'None'}</span>
              </li>
              ${guestHtml}
            </ul>
          </div>
        </section>
      </div>

      <div class="stack">
        <section class="panel">
          <div class="thumb-box thumb-flush">
            ${preview
              ? `<img src="${esc(preview.src)}" alt="${esc(preview.alt)}">`
              : `<div class="thumb-placeholder">Processing</div>`}
          </div>
          <div class="panel-pad">
            <div class="space-between mb-10">
              <strong>Visibility &amp; release</strong>
              ${visibilityBadge(project)}
            </div>
            ${project.published_at ? `<p class="col-sub mb-10">Published: ${fmtDateTime(project.published_at)}</p>` : ''}
            ${project.schedule ? `<p class="col-sub mb-10">Scheduled for: <strong>${fmtDateTime(project.schedule.at)}</strong>${project.schedule.override ? '. A release override is in place, so it goes ahead even with open release checks.' : ''}</p>` : ''}
            <form id="vis-form" class="mb-14">
              <div class="field">
                <label for="vis-select">Visibility</label>
                <select id="vis-select" name="visibility">
                  <option value="private" ${project.visibility === 'private' ? 'selected' : ''}>Private</option>
                  <option value="unlisted" ${project.visibility === 'unlisted' ? 'selected' : ''}>Unlisted</option>
                  <option value="public" ${project.visibility === 'public' ? 'selected' : ''}>Public</option>
                </select>
              </div>
              <button type="submit" class="btn btn-primary" id="save-vis-btn">Update visibility</button>
            </form>

            <hr class="divider">

            <form id="schedule-form" class="mb-14" novalidate>
              <div class="field">
                <label for="sched-at">Schedule public release</label>
                <input id="sched-at" name="at" type="datetime-local" step="60" value="${esc(schedValue)}" aria-describedby="sched-help">
                <div id="sched-help" class="col-sub">Date and time in the channel's time zone (${esc(tzShort)}).</div>
              </div>
              <div class="field-row">
                <button type="submit" class="btn" id="schedule-btn">Schedule release</button>
                <span id="sched-error" class="err-inline" role="alert"></span>
              </div>
            </form>

            ${canOverride ? `
              <details>
                <summary class="summary-toggle">Release override</summary>
                <form id="override-form" class="mt-10">
                  <div class="field">
                    <label for="override-reason">Override reason</label>
                    <input id="override-reason" name="reason" type="text" placeholder="Time-sensitive launch approval">
                  </div>
                  <button type="submit" class="btn btn-danger btn-sm" id="override-btn">Submit override</button>
                </form>
              </details>
            ` : `<p class="col-sub m-0">Release overrides require studio manager permissions.</p>`}
          </div>
        </section>

        <section class="panel" aria-label="Release checks">
          <div class="panel-head">
            <h3>Release checks</h3>
            <span class="badge ${audit.cleared ? 'badge-ok' : 'badge-warn'}">${audit.cleared ? 'Cleared' : `${audit.blockers.length} blocker${audit.blockers.length === 1 ? '' : 's'}`}</span>
          </div>
          <div class="panel-pad">
            <ul class="check-list">${blockersHtml}</ul>
          </div>
        </section>

        ${overridesHtml}
      </div>
    </div>
  `;

  // Keep unsaved inputs/choices on Details across sibling actions, tab switches, and failed submits.
  // Store the baseline server value for kept title/description drafts so an outside change across tabs
  // is never silently overwritten without showing the conflict warning.
  const draft = state.detailsDrafts.get(id) || null;
  if (draft) {
    if (draft.title !== undefined) document.getElementById('meta-title').value = draft.title;
    if (draft.description !== undefined) document.getElementById('meta-desc').value = draft.description;
    if (draft.track_id !== undefined) document.getElementById('track-select').value = draft.track_id;
    if (draft.visibility !== undefined) document.getElementById('vis-select').value = draft.visibility;
    if (draft.sched_at !== undefined) document.getElementById('sched-at').value = draft.sched_at;
    const ovIn = document.getElementById('override-reason');
    if (ovIn && draft.override_reason !== undefined) {
      ovIn.value = draft.override_reason;
      const detailsEl = ovIn.closest('details');
      if (detailsEl && draft.override_open) detailsEl.open = true;
    }
  }
  const captureDetailsDraft = (skip = '') => {
    if (!document.getElementById('meta-form')) return;
    const prev = state.detailsDrafts.get(id) || {};
    const next = {};
    const titleVal = document.getElementById('meta-title')?.value;
    const descVal = document.getElementById('meta-desc')?.value;
    if (skip !== 'meta') {
      const titleBase = prev.title_base !== undefined ? prev.title_base : project.title;
      const descBase = prev.description_base !== undefined ? prev.description_base : project.description;
      if (titleVal !== undefined && (titleVal !== project.title || (prev.title !== undefined && titleVal !== titleBase))) {
        next.title = titleVal;
        next.title_base = titleBase;
      }
      if (descVal !== undefined && (descVal !== project.description || (prev.description !== undefined && descVal !== descBase))) {
        next.description = descVal;
        next.description_base = descBase;
      }
    }
    const trackVal = document.getElementById('track-select')?.value;
    if (skip !== 'track' && trackVal !== undefined && trackVal !== (project.track_id || '')) next.track_id = trackVal;
    const visVal = document.getElementById('vis-select')?.value;
    if (skip !== 'vis' && visVal !== undefined && visVal !== project.visibility) next.visibility = visVal;
    const schedVal = document.getElementById('sched-at')?.value;
    if (skip !== 'schedule' && schedVal !== undefined && schedVal !== schedValue) next.sched_at = schedVal;
    const ovIn = document.getElementById('override-reason');
    if (skip !== 'override' && ovIn && ovIn.value) {
      next.override_reason = ovIn.value;
      next.override_open = Boolean(ovIn.closest('details')?.open);
    }
    if (Object.keys(next).length) state.detailsDrafts.set(id, next);
    else state.detailsDrafts.delete(id);
  };
  activePageDraftCapture = () => captureDetailsDraft();
  for (const inputId of ['meta-title', 'meta-desc', 'track-select', 'vis-select', 'sched-at', 'override-reason']) {
    const ctrl = document.getElementById(inputId);
    if (ctrl) {
      ctrl.addEventListener('input', () => captureDetailsDraft());
      ctrl.addEventListener('change', () => captureDetailsDraft());
    }
  }
  const ctx = { project, tracks: bgmTracks };

  // Release checks read the current version, so "Fix note" opens that one with all its notes.
  mainEl.querySelectorAll('[data-fix-note]').forEach(a => a.addEventListener('click', () => {
    state.selectedCutByProject.delete(id);
    state.noteFilter = 'all';
  }));

  document.getElementById('meta-form').addEventListener('submit', e => {
    e.preventDefault();
    whileBusy(document.getElementById('save-meta-btn'), async () => {
      const keepY = window.scrollY;
      const title = document.getElementById('meta-title').value.trim();
      const description = document.getElementById('meta-desc').value.trim();
      const errEl = document.getElementById('meta-error');
      if (!title) {
        clearFloatingBanner();
        errEl.textContent = 'Title cannot be empty.';
        return;
      }
      if (title.length > 200) {
        clearFloatingBanner();
        errEl.textContent = 'Title must be 200 characters or fewer.';
        return;
      }
      if (description.length > 2000) {
        clearFloatingBanner();
        errEl.textContent = 'Description must be 2000 characters or fewer.';
        return;
      }
      errEl.textContent = '';
      // Send only what changed against the field's starting baseline, so a save (even from a kept draft)
      // never silently overwrites a field someone else edited while the user was away or editing.
      const savedDraft = state.detailsDrafts.get(id) || {};
      const baseTitle = savedDraft.title_base !== undefined ? savedDraft.title_base : project.title;
      const baseDesc = savedDraft.description_base !== undefined ? savedDraft.description_base : project.description;
      const patch = {};
      if (title !== baseTitle) patch.title = title;
      if (description !== baseDesc) patch.description = description;
      if (!Object.keys(patch).length) {
        captureDetailsDraft('meta');
        state.banner = { type: 'info', text: 'No changes to save.' };
        await renderDetailsView(id, { restoreScrollY: keepY });
        return;
      }
      const changedSinceDraft = Object.keys(patch).some(k => {
        const baseVal = k === 'title' ? baseTitle : baseDesc;
        return project[k] !== baseVal && project[k] !== patch[k];
      });
      if (changedSinceDraft) {
        captureDetailsDraft('meta');
        const nextDraft = { ...(state.detailsDrafts.get(id) || {}) };
        if (patch.title !== undefined) {
          nextDraft.title = title;
          nextDraft.title_base = project.title;
        }
        if (patch.description !== undefined) {
          nextDraft.description = description;
          nextDraft.description_base = project.description;
        }
        state.detailsDrafts.set(id, nextDraft);
        state.banner = { type: 'error', text: 'This episode was changed elsewhere while you were editing. Your edits are kept below and untouched fields show the latest version; check them and save again.' };
        await renderDetailsView(id, { restoreScrollY: keepY });
        return;
      }
      let res = await callTool('cutroom.projects.update_metadata', { id, patch }, true);
      let latestItem = project;
      if (res.status === 'stale_version') {
        // Someone else changed the episode. Re-read it; if the fields being saved were not
        // touched there, apply the same edit again; otherwise keep the typed text and ask.
        const fresh = await callTool('cutroom.projects.get', { id });
        if (fresh.status === 'ok') latestItem = fresh.item;
        const untouched = fresh.status === 'ok' && Object.keys(patch).every(k => fresh.item[k] === (k === 'title' ? baseTitle : baseDesc));
        if (untouched) res = await callTool('cutroom.projects.update_metadata', { id, patch }, true);
      }
      if (res.status === 'committed') {
        captureDetailsDraft('meta');
        state.banner = { type: 'ok', text: 'Video details saved.' };
      } else if (res.status === 'stale_version') {
        // Keep only fields the user actually edited (rebased to the latest server value so a second save works);
        // untouched fields will show the latest saved values.
        captureDetailsDraft('meta');
        const nextDraft = { ...(state.detailsDrafts.get(id) || {}) };
        if (patch.title !== undefined) {
          nextDraft.title = title;
          nextDraft.title_base = latestItem.title;
        }
        if (patch.description !== undefined) {
          nextDraft.description = description;
          nextDraft.description_base = latestItem.description;
        }
        state.detailsDrafts.set(id, nextDraft);
        state.banner = { type: 'error', text: 'This episode was changed elsewhere while you were editing. Your edits are kept below and untouched fields show the latest version; check them and save again.' };
      } else {
        captureDetailsDraft('meta');
        const nextDraft = { ...(state.detailsDrafts.get(id) || {}) };
        if (patch.title !== undefined) {
          nextDraft.title = title;
          nextDraft.title_base = baseTitle;
        }
        if (patch.description !== undefined) {
          nextDraft.description = description;
          nextDraft.description_base = baseDesc;
        }
        state.detailsDrafts.set(id, nextDraft);
        state.banner = { type: 'error', text: friendlyError(res, 'Video details could not be saved.', ctx) };
      }
      await renderDetailsView(id, { restoreScrollY: keepY });
    });
  });

  mainEl.querySelectorAll('[data-select-thumb]').forEach(btn => {
    btn.addEventListener('click', () => whileBusy(btn, async () => {
      const keepY = window.scrollY;
      const asset_id = btn.dataset.selectThumb;
      const res = await callWrite('cutroom.projects.set_thumbnail', { id, cut_id: project.active_cut, asset_id });
      if (onPage('details', id)) captureDetailsDraft();
      if (res.status === 'committed') {
        state.banner = { type: 'ok', text: `${candidateLabel(cut, asset_id)} is now the active thumbnail.` };
      } else {
        state.banner = { type: 'error', text: friendlyError(res, 'The thumbnail could not be changed.', ctx) };
      }
      await renderDetailsView(id, { restoreScrollY: keepY });
    }));
  });

  document.getElementById('track-form').addEventListener('submit', e => {
    e.preventDefault();
    whileBusy(document.getElementById('assign-track-btn'), async () => {
      const keepY = window.scrollY;
      const track_id = document.getElementById('track-select').value;
      const res = await callWrite('cutroom.projects.assign_track', { id, track_id });
      if (res.status === 'committed') {
        captureDetailsDraft('track');
        state.banner = { type: 'ok', text: `Music set to "${trackTitle(track_id)}".` };
      } else {
        captureDetailsDraft();
        state.banner = { type: 'error', text: friendlyError(res, 'The music could not be changed.', ctx) };
      }
      await renderDetailsView(id, { restoreScrollY: keepY });
    });
  });

  document.getElementById('vis-form').addEventListener('submit', e => {
    e.preventDefault();
    whileBusy(document.getElementById('save-vis-btn'), async () => {
      const keepY = window.scrollY;
      const visibility = document.getElementById('vis-select').value;
      // Setting the visibility also cancels a schedule, perhaps one made elsewhere since this page was drawn: say so.
      const before = await callTool('cutroom.projects.get', { id });
      const cancelled = before.status === 'ok' && before.item.schedule;
      const res = await callWrite('cutroom.projects.set_visibility', { id, visibility });
      if (res.status === 'committed') {
        captureDetailsDraft('vis');
        state.banner = { type: 'ok', text: `Visibility set to ${titleCase(visibility)}.${cancelled ? ` The release scheduled for ${fmtDateTime(cancelled.at)} was cancelled.` : ''}` };
      } else {
        captureDetailsDraft();
        state.banner = { type: 'error', text: friendlyError(res, 'Visibility could not be changed.', ctx) };
      }
      await renderDetailsView(id, { restoreScrollY: keepY });
    });
  });

  document.getElementById('schedule-form').addEventListener('submit', e => {
    e.preventDefault();
    whileBusy(document.getElementById('schedule-btn'), async () => {
      const keepY = window.scrollY;
      const raw = document.getElementById('sched-at').value;
      const errEl = document.getElementById('sched-error');
      if (!raw) {
        clearFloatingBanner();
        errEl.textContent = 'Pick a date and time.';
        return;
      }
      const parsed = parseChannelLocal(raw);
      if (parsed.error) {
        clearFloatingBanner();
        errEl.textContent = parsed.error;
        return;
      }
      const at = parsed.iso;
      errEl.textContent = '';
      const res = await callWrite('cutroom.projects.schedule_release', { id, at });
      if (res.status === 'committed') {
        captureDetailsDraft('schedule');
        state.banner = { type: 'ok', text: `Public release scheduled for ${fmtDateTime(at)}.` };
      } else {
        captureDetailsDraft();
        state.banner = { type: 'error', text: friendlyError(res, 'The release could not be scheduled.', ctx) };
      }
      await renderDetailsView(id, { restoreScrollY: keepY });
    });
  });

  const overrideForm = document.getElementById('override-form');
  if (overrideForm) {
    overrideForm.addEventListener('submit', async e => {
      e.preventDefault();
      const keepY = window.scrollY;
      const reason = document.getElementById('override-reason').value.trim();
      if (!reason) {
        captureDetailsDraft();
        showFloatingNotice('Enter a reason before submitting a release override.', 'error');
        return;
      }
      await whileBusy(document.getElementById('override-btn'), async () => {
        const res = await callWrite('cutroom.projects.override_release', { id, reason });
        if (res.status === 'committed') {
          captureDetailsDraft('override');
          state.banner = { type: 'ok', text: 'Release override recorded. The episode is public now.' };
        } else {
          captureDetailsDraft();
          state.banner = { type: 'error', text: friendlyError(res, 'The override could not be recorded.', ctx) };
        }
        await renderDetailsView(id, { restoreScrollY: keepY });
      });
    });
  }

  restoreScrollAndFocus(token, opts);
}

async function renderThumbnailsView(id, opts = {}) {
  if (!onPage('thumbnails', id)) return;
  const token = nextRenderToken();
  const project = await loadProjectWithAudit(id);
  if (movedOn(token)) return;
  if (!project) { renderNotFound('episode'); return; }
  activePageDraftCapture = null;
  setTitle(project.title, 'Thumbnails');
  const cutId = state.selectedCutByProject.get(id) || project.active_cut;
  const cut = project.cuts.find(c => c.id === cutId) || activeCut(project);
  const resByAsset = new Map((cut?.results || []).map(r => [r.asset_id, r]));
  const bestCtr = (cut?.results || []).reduce((m, r) => Math.max(m, r.ctr), 0);

  const cardsHtml = cut && cut.thumbnails.length ? cut.thumbnails.map((aid, idx) => {
    const label = CANDIDATE_LABELS[idx] || 'Thumbnail';
    const isActive = cut.active_thumbnail === aid;
    const r = resByAsset.get(aid);
    const isLeading = r && bestCtr > 0 && r.ctr === bestCtr;
    const ctrVal = r ? Math.min(100, Math.round(r.ctr * 1000)) : 0;
    const retVal = r ? Math.min(100, Math.round(r.retention * 100)) : 0;
    return `
      <article class="ab-card ${isActive ? 'winner' : ''}" data-thumb-card="${esc(aid)}">
        <div class="ab-media">
          <img src="${assetUrl(aid)}" alt="${esc(label)} thumbnail for ${esc(project.title)}">
        </div>
        <div class="ab-body">
          <div class="space-between">
            <strong>${esc(label)}</strong>
            <div class="ab-badges">
              ${isLeading ? '<span class="badge badge-scheduled">Top CTR</span>' : ''}
              ${isActive ? '<span class="badge badge-public">Active</span>' : ''}
            </div>
          </div>
          <div class="ab-metrics">
            <div class="metric-box">
              <div class="m-lbl">Click-through</div>
              <div class="m-val">${r ? fmtPct(r.ctr) : 'Pending'}</div>
              <progress class="bar-meter" max="100" value="${ctrVal}"></progress>
            </div>
            <div class="metric-box">
              <div class="m-lbl">Retention</div>
              <div class="m-val">${r ? fmtPct(r.retention) : 'Pending'}</div>
              <progress class="bar-meter" max="100" value="${retVal}"></progress>
            </div>
          </div>
          <div class="col-sub">${r ? `Measured ${fmtDate(r.at)}` : 'Awaiting A/B experiment telemetry'}</div>
          <button type="button" class="btn ${isActive ? '' : 'btn-primary'}" data-pick-thumb="${esc(aid)}" ${isActive ? 'disabled' : ''}>
            ${isActive ? 'Active thumbnail' : `Select ${label}`}
          </button>
        </div>
      </article>
    `;
  }).join('') : `<div class="panel panel-pad">No thumbnail candidates for this version yet.</div>`;

  mainEl.innerHTML = `
    ${projectTabs(project, 'thumbnails')}
    ${renderBanner()}
    ${failedReleaseHtml(project, state.audits.get(id) || { cleared: true, blockers: [] })}
    <div class="page-header">
      <div>
        <h2 class="ab-section-title">Thumbnail A/B Test</h2>
        <p class="page-sub">Compare candidate frames, click-through rate (CTR), and watch-time retention for ${esc(cutLabel(cut?.id).toLowerCase())}.</p>
      </div>
      <div class="field-row">
        <label for="ab-cut-select" class="label-inline">Version:</label>
        <select id="ab-cut-select" class="cut-select">
          ${project.cuts.map(c => `<option value="${esc(c.id)}" ${c.id === cut?.id ? 'selected' : ''}>${esc(cutLabel(c.id))}${c.id === project.active_cut ? ' (current)' : ''}</option>`).join('')}
        </select>
      </div>
    </div>
    <section class="ab-grid">${cardsHtml}</section>
  `;

  document.getElementById('ab-cut-select').addEventListener('change', e => {
    state.selectedCutByProject.set(id, e.target.value);
    renderThumbnailsView(id, { restoreScrollY: window.scrollY })
      .catch(err => showFloatingNotice(friendlyRuntimeError(err), 'error'));
  });

  mainEl.querySelectorAll('[data-pick-thumb]').forEach(btn => {
    btn.addEventListener('click', () => whileBusy(btn, async () => {
      const keepY = window.scrollY;
      const asset_id = btn.dataset.pickThumb;
      const res = await callWrite('cutroom.projects.set_thumbnail', { id, cut_id: cut.id, asset_id });
      if (res.status === 'committed') {
        state.banner = { type: 'ok', text: `${candidateLabel(cut, asset_id)} is now the active thumbnail.` };
      } else {
        state.banner = { type: 'error', text: friendlyError(res, 'The thumbnail could not be changed.', { project }) };
      }
      await renderThumbnailsView(id, { restoreScrollY: keepY });
    }));
  });

  restoreScrollAndFocus(token, opts);
}

async function renderReviewView(id, opts = {}) {
  if (!onPage('review', id)) return;
  const token = nextRenderToken();
  const project = await loadProjectWithAudit(id);
  if (movedOn(token)) return;
  if (!project) { renderNotFound('episode'); return; }
  setTitle(project.title, 'Review');
  const cutId = state.selectedCutByProject.get(id) || project.active_cut;
  const cut = project.cuts.find(c => c.id === cutId) || activeCut(project);
  const notesRes = await callTool('cutroom.cuts.list_notes', { id, cut_id: cut.id });
  if (movedOn(token)) return;
  const notes = (notesRes.status === 'ok' ? notesRes.items : cut.notes) || [];
  const filteredNotes = notes.filter(n => {
    if (state.noteFilter === 'open') return !n.resolved_at;
    if (state.noteFilter === 'resolved') return Boolean(n.resolved_at);
    return true;
  });

  const frameKey = cut.keyframes && cut.keyframes[0];
  const frameImg = frameKey ? { src: assetUrl(frameKey), alt: `Review frame for ${project.title}` } : coverImage(project);
  const openCount = notes.filter(n => !n.resolved_at).length;
  const activeTc = notes[0]?.timecode || '00:00';

  mainEl.innerHTML = `
    ${projectTabs(project, 'review')}
    ${renderBanner()}
    ${failedReleaseHtml(project, state.audits.get(id) || { cleared: true, blockers: [] })}
    <div class="review-grid">
      <section class="stage-card" aria-label="Cut review player">
        <div class="stage-bar">
          <div>
            <strong>${esc(project.title)}</strong>
            <span class="stage-cut-label">${esc(cutLabel(cut.id))}</span>
          </div>
          <div class="field-row">
            <select id="review-cut-select" class="cut-select-dark" aria-label="Select version">
              ${project.cuts.map(c => `<option value="${esc(c.id)}" ${c.id === cut.id ? 'selected' : ''}>${esc(cutLabel(c.id))}${c.id === project.active_cut ? ' (current)' : ''}</option>`).join('')}
            </select>
          </div>
        </div>
        <div class="stage-frame">
          ${frameImg
            ? `<img src="${esc(frameImg.src)}" alt="${esc(frameImg.alt)}">`
            : `<div class="thumb-placeholder">No review frame yet</div>`}
          <span class="stage-tc-overlay" id="stage-tc">TC ${esc(activeTc)}</span>
        </div>
        <div class="stage-timeline">
          <div class="space-between stage-muted mb-10">
            <span>Timeline markers (${notes.length})</span>
            <span>${openCount} open &middot; ${notes.length - openCount} resolved</span>
          </div>
          <div class="timeline-chips">
            ${notes.map(n => `
              <button type="button" class="tc-pill ${n.resolved_at ? 'resolved' : ''}" data-jump-tc="${esc(n.timecode)}" title="${esc(n.text)}">${esc(n.timecode)}</button>
            `).join('')}
          </div>
        </div>
      </section>

      <section class="panel" aria-label="Timecoded review notes">
        <div class="panel-head">
          <h2>Review notes (${notes.length})</h2>
          <div class="field-row">
            <button type="button" class="chip chip-sm ${state.noteFilter === 'all' ? 'active' : ''}" data-note-filter="all" data-focus-key="note-filter-all">All</button>
            <button type="button" class="chip chip-sm ${state.noteFilter === 'open' ? 'active' : ''}" data-note-filter="open" data-focus-key="note-filter-open">Open (${openCount})</button>
            <button type="button" class="chip chip-sm ${state.noteFilter === 'resolved' ? 'active' : ''}" data-note-filter="resolved" data-focus-key="note-filter-resolved">Resolved</button>
          </div>
        </div>
        <div class="panel-pad">
          <div class="note-list">
            ${filteredNotes.length ? filteredNotes.map(n => `
              <article class="note-card ${n.resolved_at ? 'resolved' : ''}" data-note-id="${esc(n.id)}" data-focus-key="note-card-${esc(n.id)}" tabindex="-1">
                <div class="note-top">
                  <span class="tc-badge">${esc(n.timecode)}</span>
                  ${n.resolved_at
                    ? `<span class="badge badge-ok">Resolved</span>`
                    : `<button type="button" class="btn btn-sm" data-resolve-note="${esc(n.id)}">Resolve</button>`}
                </div>
                <p class="note-text">${esc(n.text)}</p>
                <div class="note-meta">
                  <span>Added ${fmtDate(n.at)}</span>
                  ${n.resolved_at ? `<span>Resolved ${fmtDate(n.resolved_at)}</span>` : `<span>${cut.id === project.active_cut ? 'Open blocker' : 'Open, not on the current version'}</span>`}
                </div>
              </article>
            `).join('') : `<p class="muted-copy">No notes in this filter.</p>`}
          </div>

          <hr class="divider">

          <form id="add-note-form" novalidate>
            <h3 class="note-form-title">Add timecoded note</h3>
            <div class="note-form-grid">
              <div class="field field-compact">
                <label for="note-tc">Timecode</label>
                <input id="note-tc" name="timecode" type="text" placeholder="04:30" value="04:30">
              </div>
              <div class="field field-compact">
                <label for="note-text">Comment</label>
                <input id="note-text" name="text" type="text" maxlength="2000" placeholder="Describe the edit fix at this frame...">
              </div>
            </div>
            <div class="field-row">
              <button type="submit" class="btn btn-primary btn-sm" id="add-note-btn">Post note</button>
              <span id="note-error" class="err-inline" role="alert"></span>
            </div>
          </form>
        </div>
      </section>
    </div>
  `;

  const captureNoteDraft = () => {
    if (!document.getElementById('add-note-form')) return;
    const tcEl = document.getElementById('note-tc');
    const txtEl = document.getElementById('note-text');
    if (tcEl && txtEl && (tcEl.value !== '04:30' || txtEl.value !== '')) {
      state.noteDrafts.set(id, { timecode: tcEl.value, text: txtEl.value });
    } else if (tcEl && txtEl) {
      state.noteDrafts.delete(id);
    }
  };
  activePageDraftCapture = () => captureNoteDraft();

  const existingNoteDraft = state.noteDrafts.get(id);
  if (existingNoteDraft) {
    document.getElementById('note-tc').value = existingNoteDraft.timecode;
    document.getElementById('note-text').value = existingNoteDraft.text;
  }
  for (const fieldId of ['note-tc', 'note-text']) {
    const inp = document.getElementById(fieldId);
    if (inp) {
      inp.addEventListener('input', () => {
        captureNoteDraft();
        state.pendingNote = null;
      });
    }
  }

  document.getElementById('review-cut-select').addEventListener('change', e => {
    captureNoteDraft();
    state.selectedCutByProject.set(id, e.target.value);
    renderReviewView(id, { restoreScrollY: window.scrollY })
      .catch(err => showFloatingNotice(friendlyRuntimeError(err), 'error'));
  });

  mainEl.querySelectorAll('[data-jump-tc]').forEach(btn => {
    btn.addEventListener('click', () => {
      const tc = btn.dataset.jumpTc;
      const overlay = document.getElementById('stage-tc');
      if (overlay) overlay.textContent = `TC ${tc}`;
      const tcInput = document.getElementById('note-tc');
      if (tcInput) {
        tcInput.value = tc;
        captureNoteDraft();
        state.pendingNote = null;
      }
    });
  });

  mainEl.querySelectorAll('[data-note-filter]').forEach(btn => {
    btn.addEventListener('click', () => {
      captureNoteDraft();
      const key = btn.dataset.noteFilter;
      state.noteFilter = key;
      renderReviewView(id, { restoreScrollY: window.scrollY, focusKey: 'note-filter-' + key })
        .catch(err => showFloatingNotice(friendlyRuntimeError(err), 'error'));
    });
  });

  mainEl.querySelectorAll('[data-resolve-note]').forEach(btn => {
    btn.addEventListener('click', ev => {
      if (ev.detail > 1 || isGuardedListClick(ev, 'resolve-note')) {
        ev.preventDefault();
        ev.stopPropagation();
        return;
      }
      armListActionGuard(ev, 'resolve-note', 1000);
      whileBusy(btn, async () => {
        const keepY = window.scrollY;
        const note_id = btn.dataset.resolveNote;
        const note = notes.find(n => n.id === note_id);
        const res = await callWrite('cutroom.cuts.resolve_note', { id, cut_id: cut.id, note_id });
        if (onPage('review', id)) captureNoteDraft();
        if (res.status === 'committed') {
          state.banner = { type: 'ok', text: `Resolved the note at ${note ? note.timecode : 'that timecode'}.` };
        } else {
          state.banner = { type: 'error', text: friendlyError(res, 'The note could not be resolved.', { project }) };
        }
        extendListActionGuard('resolve-note', 950);
        await renderReviewView(id, {
          restoreScrollY: keepY,
          focusKey: 'note-card-' + note_id,
          fallbackFocusKey: 'note-filter-' + state.noteFilter,
        });
      });
    });
  });

  document.getElementById('add-note-form').addEventListener('submit', e => {
    e.preventDefault();
    whileBusy(document.getElementById('add-note-btn'), async () => {
      const keepY = window.scrollY;
      const timecode = document.getElementById('note-tc').value.trim();
      const text = document.getElementById('note-text').value.trim();
      const errEl = document.getElementById('note-error');
      if (!/^[0-9]{2}:[0-5][0-9]$/.test(timecode)) {
        clearFloatingBanner();
        errEl.textContent = 'Timecode must use MM:SS format (e.g., 04:30).';
        return;
      }
      if (!text) {
        clearFloatingBanner();
        errEl.textContent = 'Comment text is required.';
        return;
      }
      if (text.length > 2000) {
        clearFloatingBanner();
        errEl.textContent = 'Comment text must be 2000 characters or fewer.';
        return;
      }
      errEl.textContent = '';
      if (
        !state.pendingNote ||
        state.pendingNote.id !== id ||
        state.pendingNote.cut_id !== cut.id ||
        state.pendingNote.timecode !== timecode ||
        state.pendingNote.text !== text
      ) {
        state.pendingNote = {
          id,
          cut_id: cut.id,
          timecode,
          text,
          note_id: `note-${Date.now().toString(36)}-${(++state.reqSeq).toString(36)}`,
          request_id: `gui-note-${Date.now()}-${state.reqSeq}`,
          expected_version: structuredClone(state.version),
        };
      }
      const pending = state.pendingNote;
      const res = await callWrite(
        'cutroom.cuts.add_note',
        { id, cut_id: cut.id, note_id: pending.note_id, timecode, text },
        { request_id: pending.request_id, expected_version: pending.expected_version }
      );
      state.pendingNote = null;
      if (res.status === 'committed') {
        state.noteDrafts.delete(id);
        state.banner = { type: 'ok', text: `Added a note at ${timecode}.` };
      } else {
        state.noteDrafts.set(id, { timecode, text });
        state.banner = { type: 'error', text: friendlyError(res, 'The note could not be posted. Your text is kept below.', { project }) };
      }
      await renderReviewView(id, { restoreScrollY: keepY });
    });
  });

  restoreScrollAndFocus(token, opts);
}

async function renderLibraryView(opts = {}) {
  if (!onPage('library')) return;
  const token = nextRenderToken();
  await refreshProjects();
  if (movedOn(token)) return;
  activePageDraftCapture = null;
  setTitle('Audio & Media Library');
  const f = state.libFilters;
  const queryText = String(f.query ?? '').trim();
  const queryError = queryText.length > 200 ? 'Search query must be 200 characters or fewer.' : '';
  const bpmText = String(f.max_bpm ?? '').trim();
  const bpm = Number(bpmText);
  const bpmError = bpmText !== '' && !(Number.isInteger(bpm) && bpm >= 1 && bpm <= 240)
    ? 'Max BPM must be a whole number from 1 to 240.' : '';
  const items = (bpmError || queryError) ? state.library : await searchLibrary(f);
  if (movedOn(token)) return;
  const fIn = state.libFilterDraft || f;
  state.libFilterDraft = null;
  // Episodes a track can be assigned to: unreleased ones first, then the rest by date, by title.
  const assignable = state.projects.slice().sort((a, b) => {
    const rank = p => (p.published_at ? 1 : 0);
    if (rank(a) !== rank(b)) return rank(a) - rank(b);
    return (b.published_at || b.schedule?.at || '').localeCompare(a.published_at || a.schedule?.at || '');
  });
  const stateWord = projectStateWord;

  const rowsHtml = items.length ? items.map(t => {
    const revoked = isRevoked(t);
    const brollThumb = t.kind === 'b_roll' ? state.frames[t.id] : null;
    return `
      <div class="track-row" data-track-id="${esc(t.id)}">
        <div class="track-title-wrap">
          ${brollThumb ? `<img class="broll-thumb" src="${esc(brollThumb.file)}" alt="${esc(brollThumb.alt)}">` : ''}
          <div>
            <strong>${esc(t.title)}</strong>
            <div class="col-sub">${esc(kindLabel(t.kind))}${t.visual_tags?.length ? ` &middot; ${esc(t.visual_tags.map(titleCase).join(', '))}` : ''}</div>
          </div>
        </div>
        <div><span class="badge badge-cut">${esc(titleCase(t.mood))}</span></div>
        <div class="col-cell">${t.bpm !== null ? `${t.bpm} BPM` : '—'}</div>
        <div class="col-cell">
          <span class="badge ${t.license_scope === 'commercial_sponsored' ? 'badge-ok' : 'badge-private'}">${esc(scopeLabel(t.license_scope))}</span>
        </div>
        <div class="col-cell">
          ${revoked
            ? `<span class="badge badge-warn">Revoked</span><div class="col-sub">${esc(t.history.at(-1).reason)}</div>`
            : t.expires_at
            ? `<span>Exp ${fmtDate(t.expires_at)}</span>`
            : '<span class="no-expiry">No expiry</span>'}
        </div>
        <div class="field-row justify-end">
          ${t.kind === 'bgm' ? `
            <select class="assign-proj-select" data-assign-proj="${esc(t.id)}" aria-label="Episode to use ${esc(t.title)} in">
              ${assignable.map(p => `<option value="${esc(p.id)}" ${state.libAssignByTrack.get(t.id) === p.id ? 'selected' : ''}>${esc(p.title)} (${esc(stateWord(p))})</option>`).join('')}
            </select>
            <button type="button" class="btn btn-sm btn-primary" data-assign-bgm="${esc(t.id)}">Assign</button>
          ` : '<span class="col-sub">Reference media</span>'}
        </div>
      </div>
    `;
  }).join('') : `<div class="panel-pad"><p class="muted-copy">No tracks or media items match these filters.</p></div>`;

  mainEl.innerHTML = `
    <div class="page-header">
      <div>
        <h1 class="page-title">Audio &amp; Media Library</h1>
        <p class="page-sub">Search cleared background music, B-roll footage, and transcripts by mood, tempo, and license scope.</p>
      </div>
      <span class="badge badge-cut">${items.length} result${items.length === 1 ? '' : 's'}</span>
    </div>
    ${renderBanner()}
    <form id="lib-filter-form" class="library-filters" novalidate>
      <div class="field field-compact">
        <label for="lib-query">Search</label>
        <input id="lib-query" type="search" maxlength="200" value="${esc(fIn.query)}" placeholder="Synth, desk, studio..." aria-describedby="lib-query-error" ${queryError ? 'aria-invalid="true"' : ''}>
        <span id="lib-query-error" class="err-inline" role="alert">${esc(queryError)}</span>
      </div>
      <div class="field field-compact">
        <label for="lib-kind">Kind</label>
        <select id="lib-kind">
          <option value="" ${!fIn.kind ? 'selected' : ''}>All kinds</option>
          <option value="bgm" ${fIn.kind === 'bgm' ? 'selected' : ''}>Music (BGM)</option>
          <option value="b_roll" ${fIn.kind === 'b_roll' ? 'selected' : ''}>B-roll</option>
          <option value="transcript" ${fIn.kind === 'transcript' ? 'selected' : ''}>Transcript</option>
        </select>
      </div>
      <div class="field field-compact">
        <label for="lib-mood">Mood</label>
        <select id="lib-mood">
          <option value="" ${!fIn.mood ? 'selected' : ''}>Any mood</option>
          <option value="upbeat" ${fIn.mood === 'upbeat' ? 'selected' : ''}>Upbeat</option>
          <option value="calm" ${fIn.mood === 'calm' ? 'selected' : ''}>Calm</option>
        </select>
      </div>
      <div class="field field-compact">
        <label for="lib-bpm">Max BPM</label>
        <input id="lib-bpm" type="number" min="1" max="240" step="1" value="${esc(fIn.max_bpm)}" placeholder="115" aria-describedby="lib-bpm-error" ${bpmError ? 'aria-invalid="true"' : ''}>
        <span id="lib-bpm-error" class="err-inline" role="alert">${esc(bpmError)}</span>
      </div>
      <div class="field field-compact">
        <label for="lib-scope">License scope</label>
        <select id="lib-scope">
          <option value="" ${!fIn.license_scope ? 'selected' : ''}>All scopes</option>
          <option value="commercial_sponsored" ${fIn.license_scope === 'commercial_sponsored' ? 'selected' : ''}>Commercial &amp; Sponsored</option>
          <option value="non_commercial_only" ${fIn.license_scope === 'non_commercial_only' ? 'selected' : ''}>Non-commercial only</option>
        </select>
      </div>
      <div class="field-row">
        <label class="check-inline">
          <input id="lib-active" type="checkbox" ${fIn.active ? 'checked' : ''}> Active only
        </label>
        <button type="submit" class="btn btn-primary" id="lib-apply-btn" data-focus-key="lib-apply-btn">Filter</button>
      </div>
    </form>

    <section class="panel" aria-label="Library results">
      ${rowsHtml}
    </section>
  `;

  const readLibInputs = () => ({
    query: document.getElementById('lib-query').value,
    kind: document.getElementById('lib-kind').value,
    mood: document.getElementById('lib-mood').value,
    max_bpm: document.getElementById('lib-bpm').value,
    license_scope: document.getElementById('lib-scope').value,
    active: document.getElementById('lib-active').checked,
  });

  document.getElementById('lib-filter-form').addEventListener('submit', e => {
    e.preventDefault();
    whileBusy(document.getElementById('lib-apply-btn'), async () => {
      const keepY = window.scrollY;
      state.libFilters = readLibInputs();
      state.libFilterDraft = null;
      state.banner = null;
      await renderLibraryView({ restoreScrollY: keepY, focusKey: 'lib-apply-btn' });
    });
  });

  mainEl.querySelectorAll('[data-assign-proj]').forEach(sel => {
    sel.addEventListener('change', () => {
      state.libAssignByTrack.set(sel.dataset.assignProj, sel.value);
    });
  });

  mainEl.querySelectorAll('[data-assign-bgm]').forEach(btn => {
    btn.addEventListener('click', ev => {
      if (ev.detail > 1 || isGuardedListClick(ev, 'assign-bgm')) {
        ev.preventDefault();
        ev.stopPropagation();
        return;
      }
      armListActionGuard(ev, 'assign-bgm', 1000);
      whileBusy(btn, async () => {
        const keepY = window.scrollY;
        const track_id = btn.dataset.assignBgm;
        const track = items.find(t => t.id === track_id);
        const sel = mainEl.querySelector(`[data-assign-proj="${CSS.escape(track_id)}"]`);
        const projectId = sel ? sel.value : (state.libAssignByTrack.get(track_id) || assignable[0]?.id);
        if (projectId) state.libAssignByTrack.set(track_id, projectId);
        const res = await callWrite('cutroom.projects.assign_track', { id: projectId, track_id });
        if (onPage('library')) state.libFilterDraft = readLibInputs();
        const name = track ? track.title : 'The track';
        if (res.status === 'committed') {
          state.libAssignByTrack.delete(track_id);
          state.banner = { type: 'ok', text: `"${name}" is now the music for "${projectTitle(projectId)}".` };
        } else {
          state.banner = { type: 'error', text: friendlyError(res, 'The music could not be assigned.', { tracks: items }) };
        }
        extendListActionGuard('assign-bgm', 950);
        await renderLibraryView({ restoreScrollY: keepY });
      });
    });
  });

  restoreScrollAndFocus(token, opts);
}

async function render(opts = {}) {
  state.routeSeq += 1;
  const route = parseRoute();
  if (route.id && route.id !== state.lastEpisodeId) {
    state.noteFilter = 'all';
    state.lastEpisodeId = route.id;
  }
  updateTopNav(route);
  try {
    if (route.view === 'details') await renderDetailsView(route.id, opts);
    else if (route.view === 'thumbnails') await renderThumbnailsView(route.id, opts);
    else if (route.view === 'review') await renderReviewView(route.id, opts);
    else if (route.view === 'library') await renderLibraryView(opts);
    else if (route.view === 'content') await renderContentView(opts);
    else renderNotFound('page');
  } catch (err) {
    activePageDraftCapture = null;
    mainEl.innerHTML = `<div class="panel panel-pad"><div class="alert alert-error">Unable to load studio workspace: ${esc(friendlyRuntimeError(err))}</div></div>`;
  }
}

document.addEventListener('click', e => {
  if (e.target.closest('.alert-close')) {
    clearFloatingBanner();
    return;
  }
  const link = e.target.closest('a[data-link]');
  if (!link || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  e.preventDefault();
  navigate(link.dataset.link);
});

window.addEventListener('popstate', () => {
  captureActivePageDrafts();
  clearTimeout(bannerAutoTimer);
  state.banner = null;
  state.libFilterDraft = null;
  state.libAssignByTrack.clear();
  const st = currentNavState();
  render({ restoreScrollY: st.scrollY });
});

if (globalSearchEl) {
  globalSearchEl.addEventListener('input', () => {
    state.searchQuery = globalSearchEl.value;
    if (parseRoute().view !== 'content') {
      navigate('/');
    } else {
      renderContentView().catch(err => showFloatingNotice(friendlyRuntimeError(err), 'error'));
    }
  });
}

initSession().then(() => render()).catch(err => {
  mainEl.innerHTML = `<div class="panel panel-pad"><div class="alert alert-error">${esc(friendlyRuntimeError(err))}</div></div>`;
});
