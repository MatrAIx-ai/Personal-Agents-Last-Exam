// Cornerpost Interactive Web GUI — Plain ES Module on PALE Web Host MCP bridge.
// Zero browser storage for business state; every read/write calls the 22 Agent tools.

const CATEGORY_LABELS = {
  auto_transport_moving: 'Auto Transport & Moving',
  home_repair: 'Home Repair & Contractors',
  clinics: 'Clinics & Urgent Care',
};
const CATEGORY_CARDS = [
  {
    id: 'auto_transport_moving',
    title: 'Auto Transport & Moving',
    desc: 'Vehicle carriers, local movers, packing crews & climate-controlled storage',
    photo: '/photos/mov-01.jpg',
  },
  {
    id: 'home_repair',
    title: 'Home Repair & Contractors',
    desc: 'Plumbing, electrical panels, kitchen remodels, roofing & carpentry',
    photo: '/photos/hom-01.jpg',
  },
  {
    id: 'clinics',
    title: 'Clinics & Urgent Care',
    desc: 'Walk-in urgent care, family medicine, dental studios & outpatient imaging',
    photo: '/photos/cli-02.jpg',
  },
];
const REPORT_REASONS = [
  { value: 'spam', label: 'Spam or promotional content' },
  { value: 'fake_or_paid', label: 'Suspected fake or paid review' },
  { value: 'conflict_of_interest', label: 'Conflict of interest' },
  { value: 'harassment', label: 'Harassment or abusive language' },
  { value: 'wrong_business', label: 'Posted on the wrong business' },
  { value: 'other', label: 'Other policy issue' },
];

// ---- DOM helper (text-only safe, zero innerHTML) ----
// The saved value each form field was last rendered from, so a later save can tell whether it changed elsewhere.
const baseValues = new WeakMap();

function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === false || v == null) continue;
    if (k === 'class') node.className = v;
    else if (k === 'onsubmit') {
      let busy = false;
      node.addEventListener('submit', async event => {
        event.preventDefault();
        if (busy) return;
        busy = true;
        try { await v(event); } finally { busy = false; }
      });
    } else if (k.startsWith('on') && typeof v === 'function') node.addEventListener(k.slice(2), v);
    else if (k === 'checked' || k === 'disabled' || k === 'selected' || k === 'required') node[k] = Boolean(v);
    else if (k === 'value') {
      node.value = String(v);
      baseValues.set(node, node.value);
    }
    else node.setAttribute(k, String(v));
  }
  for (const child of children.flat(Infinity)) {
    if (child == null || child === false) continue;
    node.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }
  return node;
}

// ---- Formatting (Yelp-style human dates from Core's clock, never raw ISO) ----
const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
function formatDate(iso) {
  if (!iso) return '';
  const d = new Date(Date.parse(iso));
  if (Number.isNaN(d.getTime())) return '';
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Los_Angeles',
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  }).formatToParts(d);
  const g = (t) => parts.find((p) => p.type === t)?.value || '';
  return `${g('month')} ${g('day')}, ${g('year')}`;
}
function formatMonthYear(iso) {
  if (!iso) return '';
  const d = new Date(Date.parse(iso));
  if (Number.isNaN(d.getTime())) return '';
  const parts = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Los_Angeles', year: 'numeric', month: 'numeric' }).formatToParts(d);
  const month = Number(parts.find((p) => p.type === 'month')?.value || 1);
  const year = parts.find((p) => p.type === 'year')?.value || '';
  return `${SHORT_MONTHS[month - 1]} ${year}`;
}
const DAY_LABELS = { mon: 'Mon', tue: 'Tue', wed: 'Wed', thu: 'Thu', fri: 'Fri', sat: 'Sat', sun: 'Sun' };
function humanize(slug) {
  return String(slug || '')
    .split(/[_-]+/)
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}
function categoryLabel(slug) {
  return Object.hasOwn(CATEGORY_LABELS, slug) ? CATEGORY_LABELS[slug] : humanize(slug);
}
function reportReasonLabel(value) {
  return REPORT_REASONS.find((r) => r.value === value)?.label || humanize(value);
}

// ---- Accessible form fields: every control gets a real <label for> ----
let fieldSeq = 0;
function ensureId(control) {
  if (!control.id) control.id = 'cp-f-' + ++fieldSeq;
  return control.id;
}
function field(labelText, control, ...rest) {
  return el('div', { class: 'cp-field' }, el('label', { for: ensureId(control) }, labelText), control, ...rest);
}
function filterGroup(labelText, control) {
  return el('div', { class: 'cp-filter-group' }, el('label', { for: ensureId(control) }, labelText), control);
}

// ---- Human error messages (never raw codes, internal IDs, or tool names) ----
const ERROR_MESSAGES = {
  already_reviewed: 'You have already reviewed this business. Use "Edit Your Review" to change it.',
  already_in_list: 'This business is already saved in that list.',
  already_exists: 'A saved list with that name already exists. Choose a different name.',
  already_reported: 'You already have an open report on this review.',
  report_closed: 'This report is already closed and can no longer be withdrawn.',
  not_author: 'Only the author can change or delete this item.',
  invalid_state: 'This review was removed by moderation and can no longer be edited or deleted.',
  invalid_attachment: 'That photo could not be read. Please upload a valid PNG or JPEG image.',
  not_found: 'That item no longer exists. Refresh the page to see the latest information.',
  stale_version: 'Cornerpost changed in another session. Refresh to load the latest version before retrying.',
  permission_denied: 'That action is not available in this session.',
  unsupported_capability: 'Photo uploads are not available in this session.',
};
function friendlyError(err) {
  if (err?.reset) return 'This session was reset. Refresh to load the new session before trying again.';
  const code = String(err?.code || '');
  if (ERROR_MESSAGES[code]) return ERROR_MESSAGES[code];
  if (code.startsWith('http_')) return 'That action is not available in this session.';
  const msg = String(err?.message || '');
  if (code === 'invalid_arguments' || /inputSchema|Arguments do not match/i.test(msg)) {
    if (/at most 4 photos/i.test(msg)) return 'A review can hold at most 4 photos.';
    if (/No changes/i.test(msg)) return 'No changes to save. Update the rating, text, or photo first.';
    if (/report your own/i.test(msg)) return 'You cannot report your own review.';
    return 'Some details are missing or too long. Please check the form and try again.';
  }
  if (!code && msg && !/\b[a-z]+_[a-z_]+\b|\b(rv|pl|lst|qn|rp|ph|u)-[\w-]+|cornerpost\./i.test(msg)) return msg;
  return 'Something went wrong. Please try again.';
}

// Stable short hash of a payload for idempotent retry keys (FNV-1a 32-bit)
function hashKey(value) {
  const str = typeof value === 'string' ? value : JSON.stringify(value);
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0') + ':' + str.length;
}
function confirmAction(message) {
  return window.confirm(message);
}
function formatStatus(status) {
  if (status === 'open') return { text: 'Open', cls: 'open' };
  if (status === 'temporarily_closed') return { text: 'Temporarily Closed', cls: 'warn' };
  return { text: 'Closed', cls: 'closed' };
}
function initials(name) {
  const parts = String(name || '?').trim().split(/\s+/);
  return ((parts[0]?.[0] || '') + (parts[1]?.[0] || '')).toUpperCase() || '?';
}

function starWidget(rating, { large = false, countText = null, showNum = false } = {}) {
  const rounded = rating == null ? 0 : Math.round(rating);
  const cls = `cp-stars ${large ? 'lg' : ''} r${Math.max(1, Math.min(5, rounded || 1))}`;
  const boxes = [];
  for (let i = 1; i <= 5; i++) {
    boxes.push(el('span', { class: 'cp-star-box' + (i <= rounded ? ' on' : ''), 'aria-hidden': 'true' }, '★'));
  }
  return el(
    'span',
    { class: cls, 'aria-label': rating == null ? 'No rating yet' : `${rating} out of 5 stars` },
    ...boxes,
    showNum && rating != null ? el('span', { class: 'cp-rating-num' }, Number(rating).toFixed(1)) : null,
    countText != null ? el('span', { class: 'cp-rating-count' }, countText) : null
  );
}

// ---- App Session & MCP Bridge ----
const state = {
  csrf: '',
  version: null,
  renderedEpoch: null,
  asOf: null,
  listsSummary: [],
  knownCategories: new Set(Object.keys(CATEGORY_LABELS)),
  photoCredits: null,
  banner: null, // { kind: 'ok'|'warn'|'error', text, stale?: boolean }
  activeBlobUrls: [],
  viewer: null,
  activeDialogOpen: false,
  formDirty: false,
  pendingReqIds: new Map(),
  unresolvedWrites: new Map(),
  createdLists: new Map(), // list name -> { id, at }: lists created by a Save to List whose add step has not finished
  renderSeq: 0,
};

function clearPendingWrites() {
  state.pendingReqIds.clear();
  state.unresolvedWrites.clear();
  state.createdLists.clear();
}

function clearBlobs() {
  for (const u of state.activeBlobUrls) URL.revokeObjectURL(u);
  state.activeBlobUrls = [];
}

function closeOpenDialogs() {
  for (const dlg of document.querySelectorAll('dialog.cp-dialog')) {
    if (dlg.open) dlg.close();
    dlg.remove();
  }
  state.activeDialogOpen = false;
}

async function initSession() {
  const hash = window.location.hash || '';
  const m = hash.match(/access=([a-f0-9]+)/i);
  if (m) {
    const token = m[1];
    const r = await fetch('/session', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token }),
    });
    const out = await r.json();
    if (!r.ok) throw new Error(out.error || 'Could not authenticate session.');
    state.csrf = out.csrf;
    history.replaceState(null, '', window.location.pathname + window.location.search);
    return;
  }
  const r = await fetch('/session');
  const out = await r.json();
  if (!r.ok) throw new Error(out.error || 'Open the access link printed by the Host.');
  state.csrf = out.csrf;
}

async function callTool(name, args = {}, { syncVersion = true } = {}) {
  const r = await fetch('/api/call', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Pale-CSRF': state.csrf },
    body: JSON.stringify({ name, arguments: args }),
  });
  let out = null;
  try {
    out = await r.json();
  } catch {
    // A proxy or gateway may answer with HTML; keep the HTTP status so the retry rules can use it.
    if (!r.ok) throw Object.assign(new Error('Request failed'), { code: 'http_' + r.status });
    throw new Error('Unreadable response from the Host.');
  }
  if (!r.ok) {
    throw Object.assign(new Error(out.error || 'Request failed'), { code: 'http_' + r.status });
  }
  if (!['ok', 'committed', 'ready'].includes(out.status)) {
    const err = new Error(out.message || out.status);
    err.code = out.status;
    err.version = out.version || null;
    err.current_version = out.current_version || null;
    throw err;
  }
  const v = out.version;
  const current = state.version;
  if (syncVersion && v && (state.renderedEpoch == null || v.epoch === state.renderedEpoch) &&
      (!current || v.epoch !== current.epoch || v.revision >= current.revision)) {
    state.version = v;
    if (out.as_of) state.asOf = out.as_of;
  }
  return out;
}

// A retry after a lost response must replay the exact request Core already fingerprinted, so the pending entry
// keeps the request id, the version the first attempt carried and the arguments it was built from. Only the most
// recent write is kept: starting any different write drops the older entry, so a lost response can only be replayed
// by retrying that same action right away, never after the user has gone on to something else.
const PENDING_REQUEST_TTL_MS = 2 * 60 * 1000;
// Writes the server cannot recognize as a repeat without their original request ID keep that ID until they get
// a definite answer, however long that takes and whatever else is saved meanwhile: posting a question (duplicate
// questions are allowed) and updating a review with a photo upload (each fresh request ID allocates a new photo).
function keepsRequestIdUntilAnswered(name, args) {
  return name === 'cornerpost.questions.ask' ||
    (name === 'cornerpost.reviews.update' && Boolean(args?.photo));
}
function hasUnresolvedWrite(key, args) {
  const existing = state.unresolvedWrites.get(key);
  return Boolean(existing && existing.fingerprint === JSON.stringify(args));
}
function stableRequest(key, args, { name, version } = {}) {
  const fingerprint = JSON.stringify(args);
  const now = Date.now();
  const unresolved = keepsRequestIdUntilAnswered(name, args);
  const entries = unresolved ? state.unresolvedWrites : state.pendingReqIds;
  const existing = entries.get(key);
  // An entry older than the TTL is a stale lost-response record: replaying it could hide a newer, deliberate write.
  if (existing && existing.fingerprint === fingerprint && (unresolved || now - existing.created_at < PENDING_REQUEST_TTL_MS)) return existing;
  const rand = crypto.randomUUID ? crypto.randomUUID().slice(0, 12) : String(now);
  const entry = { id: 'gui-' + rand, version: version || state.version, fingerprint, created_at: now };
  if (!unresolved) entries.clear();
  entries.set(key, entry);
  return entry;
}
// Only the attempt that owns the entry may clear it; a slower earlier attempt must not drop a newer one.
function clearRequestId(key, owner) {
  for (const entries of [state.pendingReqIds, state.unresolvedWrites]) {
    if (!owner || entries.get(key) === owner) entries.delete(key);
  }
}

// True when the write may have committed even though the page got no answer: a network failure, a timeout or a
// server error. The Host answers 400 when its MCP call throws, which can happen after dispatch, so that is unknown
// too. Keeping the entry after a call that never ran is harmless. A Core status such as stale_version is definite.
function outcomeUnknown(err) {
  if (!err.code) return true;
  return /^http_(5\d\d|408|400)$/.test(String(err.code));
}

function ensureSameEpoch(expectedEpoch = state.renderedEpoch, version = null) {
  if ((expectedEpoch != null && state.renderedEpoch != null && state.renderedEpoch !== expectedEpoch) ||
      (state.version && expectedEpoch != null && state.version.epoch !== expectedEpoch) ||
      (state.version && state.renderedEpoch != null && state.version.epoch !== state.renderedEpoch) ||
      (version && expectedEpoch != null && version.epoch !== expectedEpoch) ||
      (version && state.renderedEpoch != null && version.epoch !== state.renderedEpoch)) {
    clearPendingWrites();
    state.banner = {
      kind: 'warn',
      text: 'This session was reset. Refresh to load the new session before trying again.',
      stale: true,
    };
    renderBannerOnly();
    const err = new Error('stale_version');
    err.code = 'stale_version';
    err.reset = true;
    throw err;
  }
}

async function readForWrite(name, args, expectedEpoch = state.renderedEpoch) {
  try {
    const read = await callTool(name, args);
    ensureSameEpoch(expectedEpoch, read.version);
    return read;
  } catch (err) {
    if (err?.version) ensureSameEpoch(expectedEpoch, err.version);
    throw err;
  }
}

async function writeTool(name, args, reqKey, expectedEpoch = state.renderedEpoch, version = null) {
  ensureSameEpoch(expectedEpoch, version);
  const key = reqKey || name + JSON.stringify(args);
  const pending = stableRequest(key, args, { name, version });
  ensureSameEpoch(expectedEpoch, pending.version);
  const payload = { ...args, request_id: pending.id, expected_version: pending.version };
  try {
    const res = await callTool(name, payload);
    clearRequestId(key, pending);
    return res;
  } catch (err) {
    if (outcomeUnknown(err)) pending.created_at = Date.now();
    else clearRequestId(key, pending);
    if (err.code === 'stale_version') {
      const epochChanged = Boolean(err.current_version && state.renderedEpoch != null && err.current_version.epoch !== state.renderedEpoch);
      if (epochChanged) {
        clearPendingWrites();
        err.reset = true;
      }
      state.banner = {
        kind: 'warn',
        text: epochChanged
          ? 'This session was reset. Refresh to load the new session before trying again.'
          : 'Your information changed in another session. Refresh before trying again.',
        stale: true,
      };
      renderBannerOnly();
    }
    throw err;
  }
}

async function loadCreditsOnce() {
  if (state.photoCredits) return state.photoCredits;
  try {
    const r = await fetch('/photos/credits.json');
    if (r.ok) state.photoCredits = await r.json();
  } catch {
    state.photoCredits = { photos: [] };
  }
  return state.photoCredits;
}

async function refreshListsSummary() {
  const res = await callTool('cornerpost.lists.list', {}, { syncVersion: false });
  state.listsSummary = res.lists || [];
  if (res.viewer) state.viewer = res.viewer;
  return res;
}

async function encodeImageFile(file) {
  if (file.size > 512 * 1024) throw new Error('Photo must be under 512 KiB.');
  const mime = file.type || (file.name.toLowerCase().endsWith('.png') ? 'image/png' : 'image/jpeg');
  if (!['image/png', 'image/jpeg'].includes(mime)) throw new Error('Only PNG and JPEG photos are supported.');
  const buf = await file.arrayBuffer();
  const bytes = new Uint8Array(buf);
  const hashBuf = await crypto.subtle.digest('SHA-256', buf);
  const sha256 = Array.from(new Uint8Array(hashBuf), (b) => b.toString(16).padStart(2, '0')).join('');
  let bin = '';
  for (let i = 0; i < bytes.length; i += 8192) bin += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return { filename: file.name, mime_type: mime, base64: btoa(bin), sha256 };
}

function recordCategories(res) {
  if (!res?.facets?.categories) return;
  for (const c of res.facets.categories) {
    if (c?.category) state.knownCategories.add(c.category);
  }
}

// ---- Navigation ----
const SEARCH_DRAFTS = new Set(['q', 'area', 'review-search-input', 'other-reviews']);
function hasUnsavedEdits() {
  if (state.formDirty) return true;
  const main = document.getElementById('main-content');
  if (!main) return false;
  for (const node of main.querySelectorAll('[data-draft]')) {
    if (!SEARCH_DRAFTS.has(node.dataset.draft) && edited.has(node)) return true;
  }
  return false;
}

function navigate(url, { replace = false, force = false } = {}) {
  const target = new URL(url, window.location.origin);
  const leavingPath = target.pathname !== window.location.pathname;
  if (!force && leavingPath && hasUnsavedEdits()) {
    if (!confirmAction('You have unsaved changes on this page. Leave and discard them?')) return;
  }
  const sameUrl = target.pathname === window.location.pathname && target.search === window.location.search;
  state.formDirty = false;
  if (replace || sameUrl) {
    history.replaceState({ ...(history.state || {}), scrollY: sameUrl ? window.scrollY : 0 }, '', url);
  } else {
    history.replaceState({ ...(history.state || {}), scrollY: window.scrollY }, '', window.location.pathname + window.location.search);
    history.pushState({ scrollY: 0 }, '', url);
  }
  renderRoute({ scrollY: sameUrl ? window.scrollY : 0 });
}

function link(href, attrs, ...children) {
  return el(
    'a',
    {
      href,
      ...attrs,
      onclick: (e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
        e.preventDefault();
        navigate(href);
      },
    },
    ...children
  );
}

// ---- Shell Components ----
let bannerSlot = null;
function setBanner(kind, text, extra = {}) {
  state.banner = kind ? { kind, text, ...extra } : null;
  renderBannerOnly();
}

function renderBannerOnly() {
  if (!bannerSlot) return;
  bannerSlot.replaceChildren();
  if (!state.banner) return;
  const b = state.banner;
  bannerSlot.append(
    el(
      'div',
      { class: 'cp-banner ' + b.kind, role: b.kind === 'error' || b.kind === 'warn' ? 'alert' : 'status', 'data-testid': 'cp-banner' },
      el('span', {}, b.text),
      el(
        'div',
        { class: 'cp-banner-actions' },
        b.stale
          ? el(
              'button',
              {
                type: 'button',
                class: 'cp-btn sm primary',
                'data-testid': 'banner-refresh',
                onclick: () => {
                  state.banner = null;
                  renderRoute();
                },
              },
              'Refresh now'
            )
          : null,
        el(
          'button',
          {
            type: 'button',
            class: 'cp-btn sm',
            onclick: () => {
              state.banner = null;
              renderBannerOnly();
            },
          },
          'Dismiss'
        )
      )
    )
  );
}

function renderHeader(currentPath, initialQuery = '', initialArea = '') {
  const qInput = el('input', {
    type: 'text',
    class: 'cp-search-q',
    name: 'q', 'data-draft': 'q',
    placeholder: 'Movers, auto transport, plumbers, clinics…',
    'aria-label': 'Search businesses',
    value: initialQuery,
  });
  const areaInput = el('input', {
    type: 'text',
    class: 'cp-search-area',
    name: 'area', 'data-draft': 'area',
    placeholder: 'Neighborhood or area',
    'aria-label': 'Area filter',
    value: initialArea,
  });
  const searchForm = el(
    'form',
    {
      class: 'cp-searchbar',
      role: 'search',
      onsubmit: (e) => {
        e.preventDefault();
        const params = new URLSearchParams();
        if (qInput.value.trim()) params.set('q', qInput.value.trim());
        if (areaInput.value.trim()) params.set('area', areaInput.value.trim());
        const qs = params.toString();
        forgetDraft(qInput, areaInput);
        navigate('/search' + (qs ? '?' + qs : ''));
      },
    },
    qInput,
    el('span', { class: 'cp-search-divider', 'aria-hidden': 'true' }),
    areaInput,
    el('button', { type: 'submit', class: 'cp-search-btn' }, 'Search')
  );

  const listCount = state.listsSummary.length;
  return el(
    'header',
    { class: 'cp-header' },
    el(
      'div',
      { class: 'cp-header-inner' },
      link('/', { class: 'cp-brand', 'aria-label': 'Cornerpost Home' },
        el('img', { src: '/favicon.svg', alt: '', class: 'cp-brand-icon' }),
        'Cornerpost'
      ),
      searchForm,
      el(
        'nav',
        { class: 'cp-nav', 'aria-label': 'Primary navigation' },
        link('/search', { class: currentPath === '/search' ? 'active' : '' }, 'Browse'),
        link('/lists', { class: currentPath.startsWith('/lists') ? 'active' : '' }, `Saved Lists (${listCount})`),
        state.viewer
          ? link('/reviewers/' + encodeURIComponent(state.viewer.reviewer_id), { class: 'cp-user-pill', title: 'Your reviewer profile' },
              el('span', { class: 'cp-avatar-xs', 'aria-hidden': 'true' }, initials(state.viewer.display_name)),
              state.viewer.display_name
            )
          : null
      )
    ),
    el('nav', { class: 'cp-categories', 'aria-label': 'Browse by category' },
      ...CATEGORY_CARDS.map(c => link('/search?category=' + c.id, {}, c.title)))
  );
}

function renderFooter() {
  const creditCount = state.photoCredits?.photos?.length || 33;
  return el(
    'footer',
    { class: 'cp-footer' },
    el(
      'div',
      { class: 'cp-footer-inner' },
      el('div', {},
        el('strong', {}, 'Cornerpost'),
        ' — Independent local business reviews. ',
        state.asOf ? `As of ${formatDate(state.asOf)}.` : ''
      ),
      el('div', {},
        `Photographs: ${creditCount} openly licensed Wikimedia Commons images (PD / CC0 / CC BY / CC BY-SA). `,
        el('a', { href: '/photos/credits.json', target: '_blank', rel: 'noopener' }, 'Photo credits')
      )
    )
  );
}

// Only display local catalog photos. A business without one should not inherit another listing's image.
function hasPhoto(src) {
  return Boolean(src && state.photoCredits?.photos?.some(photo => photo.gui_url === src));
}
function coverLink(place, className = '') {
  if (!hasPhoto(place.cover_photo)) return el('span', { class: className }, 'No photo available');
  return link('/places/' + encodeURIComponent(place.place_id), {},
    el('img', { src: place.cover_photo, alt: place.name, class: className }));
}

// ---- Review Card & Photo Loader ----
function loadReviewPhotoInto(imgEl, reviewId, photoId) {
  callTool('cornerpost.reviews.photo.get', { review_id: reviewId, photo_id: photoId })
    .then((res) => {
      if (!imgEl.isConnected) return;
      const bin = atob(res.photo.base64);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      const blobUrl = URL.createObjectURL(new Blob([bytes], { type: res.photo.mime_type }));
      state.activeBlobUrls.push(blobUrl);
      imgEl.src = blobUrl;
      imgEl.dataset.loaded = 'true';
    })
    .catch(() => {
      if (imgEl.isConnected) imgEl.alt = 'Photo unavailable';
    });
}

function openPhotoLightbox(src, caption, credit, title = 'Review Photo') {
  const dlg = el(
    'dialog',
    { class: 'cp-dialog', 'aria-label': title },
    el('div', { class: 'cp-dialog-head' },
      el('h2', {}, title),
      el('button', { type: 'button', class: 'cp-btn sm', onclick: () => dlg.close() }, 'Close')
    ),
    el('img', { src, alt: caption || 'Review photo', class: 'cp-lightbox-img' }),
    caption ? el('p', {}, caption) : null,
    credit ? el('p', { class: 'cp-author-meta' }, credit) : null
  );
  dlg.addEventListener('close', () => {
    state.activeDialogOpen = false;
    dlg.remove();
  });
  document.body.append(dlg);
  state.activeDialogOpen = true;
  dlg.showModal();
}

function renderReviewCard(review, { showPlaceLink = false, onReport, onWithdrawReport, onEditMine } = {}) {
  const editDetails =
    review.edit_history && review.edit_history.length
      ? el(
          'details',
          { class: 'cp-edit-history' },
          el('summary', {}, `Updated ${formatDate(review.edited_at)} (${review.edit_history.length} earlier version${review.edit_history.length === 1 ? '' : 's'})`),
          ...review.edit_history.map((eh) =>
            el('div', {}, el('strong', {}, `${eh.rating}★ on ${formatDate(eh.edited_at)}: `), eh.text)
          )
        )
      : null;

  const photosWrap = review.photos?.length
    ? el(
        'div',
        { class: 'cp-review-photos' },
        ...review.photos.map((ph) => {
          const img = el('img', { alt: ph.caption || 'Customer review photo', 'data-photo-id': ph.photo_id });
          loadReviewPhotoInto(img, review.review_id, ph.photo_id);
          const openBtn = el(
            'button',
            {
              type: 'button',
              class: 'cp-photo-open',
              'aria-label': 'Open photo: ' + (ph.caption || 'review photo'),
              onclick: () => {
                if (img.src) openPhotoLightbox(img.src, ph.caption, ph.credit);
              },
            },
            img
          );
          return el(
            'figure',
            { class: 'cp-review-photo-card' },
            openBtn,
            el('figcaption', { class: 'cp-review-photo-cap' },
              ph.caption || 'Review photo',
              ph.credit ? el('div', {}, ph.credit) : null
            )
          );
        })
      )
    : null;

  const ownerReply = review.owner_reply
    ? el(
        'div',
        { class: 'cp-owner-reply', 'data-testid': 'owner-reply' },
        el('div', { class: 'cp-owner-reply-head' }, `Response from ${review.place_name} · ${formatDate(review.owner_reply.replied_at)}`),
        el('p', {}, review.owner_reply.text)
      )
    : null;

  let reportControl = null;
  if (!review.is_mine && onReport) {
    if (review.my_report && review.my_report.status === 'open') {
      reportControl = el(
        'span',
        { class: 'cp-review-foot' },
        el('span', { class: 'cp-pill warn', 'data-testid': 'report-status-pill' }, `Reported: ${reportReasonLabel(review.my_report.reason)} · Open`),
        el(
          'button',
          {
            type: 'button',
            class: 'cp-btn sm',
            'data-testid': 'withdraw-report-btn',
            onclick: () => onWithdrawReport(review.my_report),
          },
          'Withdraw report'
        )
      );
    } else if (review.my_report && review.my_report.status === 'resolved') {
      reportControl = el(
        'span',
        { class: 'cp-pill', 'data-testid': 'report-status-pill' },
        review.my_report.outcome === 'removed' ? 'Your report was resolved: review removed' : 'Your report was resolved: review kept'
      );
    } else {
      reportControl = el(
        'button',
        {
          type: 'button',
          class: 'cp-btn sm',
          'data-testid': 'report-review-btn',
          onclick: () => onReport(review),
        },
        'Report review'
      );
    }
  }

  const byline = showPlaceLink
    ? el('div', { class: 'cp-review-rating-line' },
        link('/places/' + encodeURIComponent(review.place_id), { class: 'cp-author-name' }, review.place_name),
        el('span', {}, `· ${categoryLabel(review.place_category)} · ${review.place_area}`),
        !review.recommended ? el('span', { class: 'cp-pill warn' }, 'Not recommended') : null)
    : el('div', { class: 'cp-review-author' },
        el('span', { class: 'cp-avatar', 'aria-hidden': 'true' }, initials(review.reviewer.display_name)),
        el('div', {},
          link('/reviewers/' + encodeURIComponent(review.reviewer.reviewer_id), { class: 'cp-author-name' }, review.reviewer.display_name),
          el('div', { class: 'cp-author-meta' },
            `${review.reviewer.area} · ${review.reviewer.review_count} review${review.reviewer.review_count === 1 ? '' : 's'} · Joined ${formatMonthYear(review.reviewer.joined_at)}`)));

  return el(
    'article',
    { class: 'cp-review-card', 'data-review-id': review.review_id },
    el('div', { class: 'cp-review-author-row' },
      byline,
      review.is_mine && onEditMine
        ? link('/places/' + encodeURIComponent(review.place_id) + '/review', { class: 'cp-btn sm' }, 'Edit / Delete your review')
        : reportControl),
    el(
      'div',
      { class: 'cp-review-rating-line' },
      starWidget(review.rating),
      el('span', {}, formatDate(review.posted_at)),
      review.edited_at ? el('span', { class: 'cp-pill' }, 'Edited') : null,
      review.status === 'removed' ? el('span', { class: 'cp-pill closed' }, 'Removed') : null
    ),
    el('p', { class: 'cp-review-text' }, review.text),
    photosWrap,
    editDetails,
    ownerReply
  );
}

// ---- Dialogs on Place Detail ----
function openAskQuestionDialog(place, onDone) {
  const formEpoch = state.renderedEpoch;
  const textarea = el('textarea', {
    rows: 4,
    required: true,
    maxlength: 1200,
    placeholder: `Ask ${place.name} or the community a public question…`,
    'data-testid': 'question-input',
  });
  const errP = el('p', { class: 'cp-banner error', role: 'alert' });
  errP.hidden = true;
  const submitBtn = el('button', { type: 'submit', class: 'cp-btn primary', 'data-testid': 'question-submit' }, 'Post Question');

  const form = el(
    'form',
    {
      onsubmit: async (e) => {
        e.preventDefault();
        errP.hidden = true;
        const text = textarea.value.trim();
        if (!text) return;
        submitBtn.disabled = true;
        try {
          const posted = await writeTool('cornerpost.questions.ask', { place_id: place.place_id, text }, 'ask:' + place.place_id + ':' + hashKey(text), formEpoch);
          dlg.close();
          setBanner('ok', posted.duplicate
            ? 'That question was already posted. If it has since been deleted, post it again.'
            : 'Your public question was posted.');
          await onDone();
        } catch (err) {
          errP.textContent = friendlyError(err);
          errP.hidden = false;
        } finally {
          submitBtn.disabled = false;
        }
      },
    },
    field('Your Question', textarea),
    errP,
    el('div', { class: 'cp-dialog-foot' },
      el('button', { type: 'button', class: 'cp-btn', onclick: () => dlg.close() }, 'Cancel'),
      submitBtn
    )
  );

  const dlg = el(
    'dialog',
    { class: 'cp-dialog', 'aria-label': 'Ask a question', 'data-testid': 'ask-question-dialog' },
    el('div', { class: 'cp-dialog-head' }, el('h2', {}, `Ask a question about ${place.name}`)),
    form
  );
  dlg.addEventListener('close', () => {
    state.activeDialogOpen = false;
    dlg.remove();
  });
  document.body.append(dlg);
  state.activeDialogOpen = true;
  dlg.showModal();
  textarea.focus();
}

function openReportReviewDialog(review, onDone) {
  const formEpoch = state.renderedEpoch;
  const select = el(
    'select',
    { 'data-testid': 'report-reason-select' },
    ...REPORT_REASONS.map((r) => el('option', { value: r.value }, r.label))
  );
  const detail = el('textarea', {
    rows: 3,
    maxlength: 1000,
    placeholder: 'Optional details explaining why this review should be checked…',
    'data-testid': 'report-detail-input',
  });
  const errP = el('p', { class: 'cp-banner error', role: 'alert' });
  errP.hidden = true;
  const submitBtn = el('button', { type: 'submit', class: 'cp-btn primary', 'data-testid': 'report-submit' }, 'Submit Report');

  const form = el(
    'form',
    {
      onsubmit: async (e) => {
        e.preventDefault();
        errP.hidden = true;
        submitBtn.disabled = true;
        try {
          await writeTool(
            'cornerpost.reviews.report',
            { review_id: review.review_id, reason: select.value, detail: detail.value.trim() },
            'report:' + review.review_id + ':' + select.value,
            formEpoch
          );
          dlg.close();
          setBanner('ok', 'Review report submitted.');
          await onDone();
        } catch (err) {
          errP.textContent = friendlyError(err);
          errP.hidden = false;
        } finally {
          submitBtn.disabled = false;
        }
      },
    },
    field('Reason', select),
    field('Details (optional)', detail),
    errP,
    el('div', { class: 'cp-dialog-foot' },
      el('button', { type: 'button', class: 'cp-btn', onclick: () => dlg.close() }, 'Cancel'),
      submitBtn
    )
  );

  const dlg = el(
    'dialog',
    { class: 'cp-dialog', 'aria-label': 'Report review', 'data-testid': 'report-review-dialog' },
    el('div', { class: 'cp-dialog-head' }, el('h2', {}, 'Report review')),
    form
  );
  dlg.addEventListener('close', () => {
    state.activeDialogOpen = false;
    dlg.remove();
  });
  document.body.append(dlg);
  state.activeDialogOpen = true;
  dlg.showModal();
}

function openSaveToListDialog(place, onDone) {
  const formEpoch = state.renderedEpoch;
  const errP = el('p', { class: 'cp-banner error', role: 'alert' });
  errP.hidden = true;
  const noteInput = el('textarea', {
    rows: 2,
    maxlength: 2000,
    placeholder: 'Optional private note for this listing…',
    'data-testid': 'save-note-input',
  });
  const listSelect = el(
    'select',
    { 'data-testid': 'save-list-select' },
    ...state.listsSummary.map((l) => {
      const already = l.place_ids.includes(place.place_id);
      return el(
        'option',
        { value: l.list_id, disabled: already },
        `${l.name} (${l.item_count} saved)${already ? ' — already saved here' : ''}`
      );
    })
  );
  const firstOpen = state.listsSummary.find((l) => !l.place_ids.includes(place.place_id));
  listSelect.value = firstOpen ? firstOpen.list_id : '';
  const newListName = el('input', { type: 'text', maxlength: 100, placeholder: 'Or type a new list name…', 'data-testid': 'save-new-list-name' });
  const submitBtn = el('button', { type: 'submit', class: 'cp-btn primary', 'data-testid': 'save-list-submit' }, 'Save to List');

  const form = el(
    'form',
    {
      onsubmit: async (e) => {
        e.preventDefault();
        errP.hidden = true;
        submitBtn.disabled = true;
        try {
          let targetListId = listSelect.value;
          const freshName = newListName.value.trim();
          if (freshName) {
            const remembered = state.createdLists.get(freshName.toLowerCase());
            let resumeId = null;
            if (remembered && Date.now() - remembered.at < PENDING_REQUEST_TTL_MS) {
              // An earlier attempt created this list; resume at the add step so its pending request is replayed,
              // but only if that list still exists under the same name.
              const refreshed = await refreshListsSummary();
              ensureSameEpoch(formEpoch, refreshed?.version);
              const still = state.listsSummary.find((l) => l.list_id === remembered.id);
              if (still && still.name.toLowerCase() === freshName.toLowerCase()) resumeId = remembered.id;
            }
            if (resumeId) {
              targetListId = resumeId;
            } else {
              const created = await writeTool('cornerpost.lists.create', { name: freshName, description: '' }, 'create-list:' + freshName.toLowerCase(), formEpoch);
              targetListId = created.list.list_id;
              state.createdLists.set(freshName.toLowerCase(), { id: targetListId, at: Date.now() });
            }
          }
          if (!targetListId) throw new Error('Choose an existing list or enter a new list name.');
          await writeTool(
            'cornerpost.lists.item.add',
            { list_id: targetListId, place_id: place.place_id, note: noteInput.value.trim() },
            'add-item:' + targetListId + ':' + place.place_id,
            formEpoch
          );
          if (freshName) state.createdLists.delete(freshName.toLowerCase());
          await refreshListsSummary();
          dlg.close();
          setBanner('ok', `Saved ${place.name} to your list.`);
          await onDone();
        } catch (err) {
          errP.textContent = friendlyError(err);
          errP.hidden = false;
        } finally {
          submitBtn.disabled = false;
        }
      },
    },
    state.listsSummary.length ? field('Choose a list', listSelect) : null,
    field('Or create a new list', newListName),
    field('Private note (optional)', noteInput),
    errP,
    el('div', { class: 'cp-dialog-foot' },
      el('button', { type: 'button', class: 'cp-btn', onclick: () => dlg.close() }, 'Cancel'),
      submitBtn
    )
  );

  const dlg = el(
    'dialog',
    { class: 'cp-dialog', 'aria-label': 'Save business to list', 'data-testid': 'save-to-list-dialog' },
    el('div', { class: 'cp-dialog-head' }, el('h2', {}, `Save ${place.name}`)),
    form
  );
  dlg.addEventListener('close', () => {
    state.activeDialogOpen = false;
    dlg.remove();
  });
  document.body.append(dlg);
  state.activeDialogOpen = true;
  dlg.showModal();
}

// ==================== PAGE RENDERERS ====================

// 1. HOME (/)
async function renderHome() {
  const [topPlaces] = await Promise.all([
    callTool('cornerpost.places.search', { limit: 9, sort: 'reviews' }),
    loadCreditsOnce(),
  ]);
  recordCategories(topPlaces);

  const hero = el(
    'section',
    { class: 'cp-hero' },
    el('img', { src: '/photos/hom-02.jpg', alt: 'Local service scene', class: 'cp-hero-img' }),
    el('div', { class: 'cp-hero-scrim', 'aria-hidden': 'true' }),
    el(
      'div',
      { class: 'cp-hero-content' },
      el('h1', {}, 'Read every side before you book'),
      el('p', {}, 'Independent local listings, chronological customer reviews, reviewer histories, owner replies, and not-recommended reviews in your neighborhood.'),
      el(
        'div',
        { class: 'cp-hero-actions' },
        link('/search?category=auto_transport_moving', { class: 'cp-btn primary' }, 'Auto Transport & Moving'),
        link('/search?category=home_repair', { class: 'cp-btn' }, 'Home Repair'),
        link('/search?category=clinics', { class: 'cp-btn' }, 'Clinics & Urgent Care')
      )
    )
  );

  const catGrid = el(
    'section',
    {},
    el('h2', { class: 'cp-section-title' }, 'Categories'),
    el(
      'div',
      { class: 'cp-cat-grid' },
      ...CATEGORY_CARDS.map((c) =>
        link(
          '/search?category=' + encodeURIComponent(c.id),
          { class: 'cp-cat-card' },
          el('img', { src: c.photo, alt: c.title }),
          el('div', { class: 'cp-cat-card-body' }, el('h3', {}, c.title), el('p', {}, c.desc))
        )
      )
    )
  );

  const featuredGrid = el(
    'section',
    {},
    el(
      'div',
      { class: 'cp-section-head' },
      el('h2', {}, 'Most Reviewed Local Businesses'),
      link('/search', {}, `Browse all ${topPlaces.total} businesses →`)
    ),
    el(
      'div',
      { class: 'cp-place-grid' },
      ...topPlaces.places.slice(0, 6).map((p) => {
        const st = formatStatus(p.status);
        return el(
          'article',
          { class: 'cp-place-card' },
          coverLink(p),
          el(
            'div',
            { class: 'cp-place-card-body' },
            link('/places/' + encodeURIComponent(p.place_id), { class: 'cp-place-card-title' }, p.name),
            starWidget(p.rating_average, { showNum: true, countText: `(${p.review_count} reviews)` }),
            el('div', { class: 'cp-place-card-meta' }, `${p.price_tier} · ${categoryLabel(p.category)} · ${p.area}`),
            el('div', { class: 'cp-place-card-meta' },
              el('span', { class: 'cp-pill ' + st.cls }, st.text),
              p.not_recommended_count > 0 ? ` · ${p.not_recommended_count} not recommended` : ''
            ),
            el('p', { class: 'cp-place-card-desc' }, p.description)
          )
        );
      })
    )
  );

  return el('div', {}, hero, catGrid, featuredGrid);
}

function currentPage(params) {
  const n = Number(params.get('page'));
  return Number.isSafeInteger(n) && n > 0 ? n : 1;
}

function pagination({ page, limit, total, count, label, onPage }) {
  const pages = Math.max(1, Math.ceil(total / limit));
  const offset = (page - 1) * limit;
  return el('nav', { class: 'cp-pager', 'aria-label': 'Pages of ' + label },
    el('span', {}, count ? `Showing ${offset + 1}–${offset + count} of ${total} ${label}` : `No ${label} on this page`),
    el('div', { class: 'cp-banner-actions' },
      el('button', { type: 'button', class: 'cp-btn sm', disabled: page <= 1,
        onclick: () => onPage(Math.min(page - 1, pages)) }, 'Previous'),
      el('span', {}, `Page ${page} of ${pages}`),
      el('button', { type: 'button', class: 'cp-btn sm', disabled: page >= pages,
        onclick: () => onPage(page + 1) }, 'Next')));
}

function weeklyHours(place) {
  return el('table', { class: 'cp-hours-table', 'aria-label': 'Hours for ' + place.name },
    ...Object.entries(DAY_LABELS).map(([day, label]) =>
      el('tr', {}, el('th', { scope: 'row' }, label), el('td', {}, place.hours[day] || 'Closed'))));
}

// Compare the leading matches in the current page's order, without additional tool calls.
function compareMatches(places, rows) {
  if (places.length < 2) return null;
  const matches = places.slice(0, 4);
  return el('details', { class: 'cp-compare', open: matchMedia('(min-width: 961px)').matches, 'data-panel': 'comparison' },
    el('summary', {}, `Compare ${matches.length === places.length ? '' : 'the first '}${matches.length} businesses`),
    el('div', { class: 'cp-compare-grid' }, ...matches.map((place, i) =>
      el('article', { class: 'cp-compare-card' },
        coverLink(place, 'cp-compare-photo'),
        el('div', { class: 'cp-compare-body' },
          link('/places/' + encodeURIComponent(place.place_id), { class: 'cp-compare-name' }, place.name),
          starWidget(place.rating_average, { showNum: true, countText: `(${place.review_count})` }),
          el('span', {}, `${place.price_tier} · ${place.area}`),
          el('div', { class: 'cp-weekend' },
            el('span', {}, 'Sat'), el('span', {}, place.hours.sat || 'Closed'),
            el('span', {}, 'Sun'), el('span', {}, place.hours.sun || 'Closed')),
          el('button', { type: 'button', class: 'cp-btn sm', 'aria-label': 'Show listing for ' + place.name,
            onclick: () => {
              rows[i].querySelector('.cp-result-name').focus({ preventScroll: true });
              rows[i].scrollIntoView({ block: 'start' });
            }
          }, 'Show listing')
        )
      )
    )));
}

// 2. SEARCH RESULTS (/search)
async function renderSearch(params) {
  const category = params.get('category') || '';
  const query = params.get('q') || '';
  const area = params.get('area') || '';
  const price = params.get('price') || '';
  const openOnly = params.get('open') === '1';
  const sort = params.get('sort') || 'rating';
  const page = currentPage(params);
  const limit = 8;
  const offset = (page - 1) * limit;

  const toolArgs = { limit, offset, sort };
  if (category) toolArgs.category = category;
  if (query) toolArgs.query = query;
  if (area) toolArgs.area = area;
  if (price) toolArgs.price_tier = price;
  if (openOnly) toolArgs.open_only = true;

  const res = await callTool('cornerpost.places.search', toolArgs);
  recordCategories(res);

  const pushFilters = (patch) => {
    const next = new URLSearchParams(params);
    next.delete('page');
    for (const [k, v] of Object.entries(patch)) {
      if (v === '' || v === false || v == null) next.delete(k);
      else next.set(k, v === true ? '1' : String(v));
    }
    navigate('/search' + (next.toString() ? '?' + next.toString() : ''));
  };

  const catSlugs = [...state.knownCategories];
  if (category && !state.knownCategories.has(category)) catSlugs.push(category);
  const catSel = el(
    'select',
    { 'aria-label': 'Filter by category', onchange: (e) => pushFilters({ category: e.target.value }) },
    el('option', { value: '', selected: category === '' }, 'All categories'),
    ...catSlugs.map((k) => el('option', { value: k, selected: category === k }, categoryLabel(k)))
  );
  const priceSel = el(
    'select',
    { 'aria-label': 'Filter by price', onchange: (e) => pushFilters({ price: e.target.value }) },
    el('option', { value: '', selected: price === '' }, 'Any price'),
    ...['$', '$$', '$$$', '$$$$'].map((p) => el('option', { value: p, selected: price === p }, p))
  );
  const sortSel = el(
    'select',
    { 'aria-label': 'Sort results', onchange: (e) => pushFilters({ sort: e.target.value }) },
    el('option', { value: 'rating', selected: sort === 'rating' }, 'Highest Rated'),
    el('option', { value: 'reviews', selected: sort === 'reviews' }, 'Most Reviewed'),
    el('option', { value: 'name', selected: sort === 'name' }, 'Name (A–Z)')
  );
  const openChk = el('input', { type: 'checkbox', id: 'cp-open-only', checked: openOnly, onchange: (e) => pushFilters({ open: e.target.checked }) });

  const rail = el(
    'aside',
    { class: 'cp-filter-rail', 'aria-label': 'Search filters' },
    el('h2', {}, 'Filters'),
    filterGroup('Category', catSel),
    filterGroup('Price', priceSel),
    el('div', { class: 'cp-filter-group' }, el('label', { class: 'cp-check-row', for: 'cp-open-only' }, openChk, 'Open businesses only')),
    (category || query || area || price || openOnly)
      ? el('button', {
          type: 'button',
          class: 'cp-btn sm',
          onclick: () => {
            forgetDraft(...document.querySelectorAll('header [data-draft]'));
            navigate('/search');
          },
        }, 'Clear all filters')
      : null
  );

  const headingParts = [];
  if (query) headingParts.push(`"${query}"`);
  else if (category) headingParts.push(categoryLabel(category));
  else headingParts.push('All Local Businesses');
  if (area) headingParts.push(`in ${area}`);

  const rows = res.places.length
    ? res.places.map((p) => {
        const st = formatStatus(p.status);
        return el(
          'article',
          { class: 'cp-result-row', 'data-place-id': p.place_id },
          coverLink(p, 'cp-result-thumb'),
          el(
            'div',
            { class: 'cp-result-body' },
            el(
              'div',
              { class: 'cp-result-top' },
              link('/places/' + encodeURIComponent(p.place_id), { class: 'cp-result-name' }, p.name),
              el('span', { class: 'cp-pill ' + st.cls }, st.text)
            ),
            el(
              'div',
              {},
              starWidget(p.rating_average, { showNum: true, countText: `(${p.review_count} reviews)` }),
              p.not_recommended_count > 0 ? el('span', { class: 'cp-rating-count' }, ` · ${p.not_recommended_count} not recommended`) : null
            ),
            el(
              'div',
              { class: 'cp-result-sub' },
              el('span', {}, p.price_tier),
              el('span', {}, '·'),
              el('span', {}, p.subcategories.join(', ')),
              el('span', {}, '·'),
              el('span', {}, p.area),
              p.claimed ? el('span', { class: 'cp-pill claimed' }, 'Claimed') : null
            ),
            el('p', { class: 'cp-result-desc' }, p.description),
            el('details', { class: 'cp-result-hours', 'data-panel': 'hours-' + p.place_id },
              el('summary', {}, 'Weekly hours'), weeklyHours(p)),
            el(
              'div',
              { class: 'cp-result-foot' },
              el('span', { class: 'cp-author-meta' }, `${p.address} · ${p.phone}`),
              el('div', {},
                p.saved_in_list_ids.length ? el('span', { class: 'cp-pill' }, `Saved in ${p.saved_in_list_ids.length} list${p.saved_in_list_ids.length === 1 ? '' : 's'}`) : null,
                ' ',
                link('/places/' + encodeURIComponent(p.place_id), { class: 'cp-btn sm' }, 'View Details')
              )
            )
          )
        );
      })
    : [el('div', { class: 'cp-boot' }, 'No businesses matched these filters. Try clearing a filter or searching another area.')];

  return el(
    'div',
    { class: 'cp-search-layout' },
    el('div', { class: 'cp-results-head' },
      el('h1', {}, headingParts.join(' ')),
      el('span', { class: 'cp-author-meta' }, `${res.total} result${res.total === 1 ? '' : 's'}`),
      el('label', {}, 'Sort by ', sortSel)),
    rail,
    el(
      'section',
      { class: 'cp-results', 'aria-label': 'Search results' },
      compareMatches(res.places, rows),
      el('div', { class: 'cp-results-list' }, ...rows),
      pagination({ page, limit, total: res.total, count: res.places.length, label: 'businesses',
        onPage: page => pushFilters({ page }) })
    )
  );
}

// 3. BUSINESS DETAIL (/places/:id)
// Reports against reviews that are no longer shown on the page.
function removedReportsPanel(reports, onWithdraw) {
  if (!reports.length) return null;
  const statusText = (rp) => rp.status === 'resolved'
    ? (rp.outcome === 'removed' ? 'Resolved: the review was removed' : 'Resolved: the review was kept')
    : (rp.status === 'withdrawn' ? 'You withdrew this report' : 'Still open; the review has since been removed');
  return el(
    'section',
    { class: 'cp-form-card', 'data-testid': 'removed-reports' },
    el('h2', { class: 'cp-section-title' }, 'Your reports on removed reviews'),
    ...reports.map(({ reviewer_name, report }) => el(
      'p',
      { 'data-testid': 'removed-report' },
      `Review by ${reviewer_name} · Reported ${formatDate(report.created_at)} · ${statusText(report)}`,
      report.resolution_note ? ` · Moderator note: ${report.resolution_note}` : null,
      report.status === 'open'
        ? el('button', { type: 'button', class: 'cp-btn sm', 'data-testid': 'withdraw-removed-report', onclick: () => onWithdraw(report) }, 'Withdraw report')
        : null
    ))
  );
}

async function renderPlaceDetail(placeId, params, formEpoch = state.renderedEpoch) {
  const sort = params.get('sort') || 'relevant';
  const starsParam = params.get('stars') || '';
  const revQ = params.get('rq') || '';
  const page = currentPage(params);
  const limit = 8;
  const offset = (page - 1) * limit;
  const qaPageRaw = Number(params.get('qpage'));
  const qaPage = Number.isSafeInteger(qaPageRaw) && qaPageRaw > 0 ? qaPageRaw : 1;
  const qaLimit = 10;

  const revArgs = { place_id: placeId, section: 'recommended', sort, limit, offset };
  if (starsParam) revArgs.stars = Number(starsParam);
  if (revQ) revArgs.query = revQ;

  const [placeRes, revRes, qaRes] = await Promise.all([
    callTool('cornerpost.places.get', { place_id: placeId }),
    callTool('cornerpost.reviews.list', revArgs),
    callTool('cornerpost.questions.list', { place_id: placeId, limit: qaLimit, offset: (qaPage - 1) * qaLimit }),
  ]);

  const place = placeRes.place;
  const st = formatStatus(place.status);
  const gallery = (place.gallery_photos || []).filter(hasPhoto).slice(0, 3);
  if (!gallery.length && hasPhoto(place.cover_photo)) gallery.push(place.cover_photo);
  const reviewsHeading = el('h2', { class: 'cp-section-title', tabindex: -1 }, 'Recommended Reviews');
  const hero = el(
    'section',
    { class: 'cp-detail-hero' },
    el('h1', {}, place.name),
    el('div', { class: 'cp-detail-hero-meta' },
      starWidget(place.rating_average, { large: true, showNum: true }),
      el('button', { type: 'button', class: 'cp-review-jump', onclick: () => {
        reviewsHeading.focus({ preventScroll: true });
        reviewsHeading.scrollIntoView({ block: 'start' });
      } }, `${place.review_count} recommended review${place.review_count === 1 ? '' : 's'}`),
      place.claimed ? el('span', { class: 'cp-pill claimed' }, '✓ Claimed') : el('span', { class: 'cp-pill' }, 'Unclaimed')),
    el('div', { class: 'cp-detail-hero-meta' },
      el('span', { class: 'cp-pill ' + st.cls }, st.text),
      el('span', {}, `${place.price_tier} · ${place.subcategories.join(', ')} · ${place.area}`))
  );

  const photos = gallery.length ? el('div', { class: 'cp-photo-strip' },
    ...gallery.map(src => {
      const photo = state.photoCredits.photos.find(item => item.gui_url === src);
      return el('button', { type: 'button', class: 'cp-photo-open', 'aria-label': 'Enlarge ' + photo.subject,
        onclick: () => openPhotoLightbox(src, photo.subject, photo.author + ' · ' + photo.license, place.name)
      }, el('img', { src, alt: photo.subject }));
    })) : null;

  const actionBar = el(
    'div',
    { class: 'cp-action-bar' },
    !place.my_review_id && place.my_removed_review_id
      ? el('span', { class: 'cp-pill closed', 'data-testid': 'review-removed-note' }, 'Your review was removed by moderation')
      : link(
          '/places/' + encodeURIComponent(place.place_id) + '/review',
          { class: 'cp-btn primary', 'data-testid': 'write-review-link' },
          place.my_review_id ? '★ Edit Your Review' : '★ Write a Review'
        ),
    el(
      'button',
      {
        type: 'button',
        class: 'cp-btn',
        'data-testid': 'save-to-list-btn',
        onclick: () => openSaveToListDialog(place, () => renderRoute()),
      },
      place.saved_in_lists.length ? `Saved (${place.saved_in_lists.length})` : 'Save to List'
    ),
    el(
      'button',
      {
        type: 'button',
        class: 'cp-btn',
        'data-testid': 'ask-question-btn',
        onclick: () => openAskQuestionDialog(place, () => renderRoute()),
      },
      'Ask a Question'
    ),
    link('/search?category=' + encodeURIComponent(place.category), { class: 'cp-btn' }, `More in ${categoryLabel(place.category)}`)
  );

  // Rating Distribution
  const distRows = [5, 4, 3, 2, 1].map((s) => {
    const cnt = place.rating_distribution[String(s)] || 0;
    const pct = place.review_count ? Math.round((cnt / place.review_count) * 100) : 0;
    return el(
      'div',
      { class: 'cp-dist-row' },
      el('span', {}, `${s} stars`),
      el('progress', { class: 'cp-dist-progress', max: 100, value: pct, 'aria-label': `${s} stars: ${cnt}` }),
      el('span', {}, String(cnt))
    );
  });

  const distBox = el(
    'div',
    { class: 'cp-dist-box' },
    el(
      'div',
      { class: 'cp-dist-big' },
      el('div', { class: 'cp-dist-big-num', 'data-testid': 'place-rating-avg' }, place.rating_average == null ? '—' : place.rating_average.toFixed(1)),
      starWidget(place.rating_average),
      el('div', { class: 'cp-author-meta', 'data-testid': 'place-review-count' }, `${place.review_count} recommended review${place.review_count === 1 ? '' : 's'}`)
    ),
    el('div', { class: 'cp-dist-bars' }, ...distRows)
  );

  // Review Filters & Sort
  const updateRevParams = (patch) => {
    const next = new URLSearchParams(params);
    next.delete('page');
    for (const [k, v] of Object.entries(patch)) {
      if (!v) next.delete(k);
      else next.set(k, String(v));
    }
    navigate('/places/' + encodeURIComponent(place.place_id) + (next.toString() ? '?' + next.toString() : ''));
  };

  const revSearchInput = el('input', {
    type: 'search',
    placeholder: 'Search within reviews…',
    'aria-label': 'Search within reviews',
    value: revQ,
    'data-draft': 'review-search-input', 'data-testid': 'review-search-input',
  });
  const revSearchForm = el(
    'form',
    {
      class: 'cp-reviews-toolbar',
      onsubmit: (e) => {
        e.preventDefault();
        forgetDraft(revSearchInput);
        updateRevParams({ rq: revSearchInput.value.trim() });
      },
    },
    revSearchInput,
    el('button', { type: 'submit', class: 'cp-btn sm' }, 'Filter'),
    el(
      'select',
      { 'aria-label': 'Filter by star rating', 'data-testid': 'review-stars-filter', onchange: (e) => updateRevParams({ stars: e.target.value }) },
      el('option', { value: '', selected: starsParam === '' }, 'All ratings'),
      ...[5, 4, 3, 2, 1].map((s) => el('option', { value: String(s), selected: starsParam === String(s) }, `${s} star${s === 1 ? '' : 's'}`))
    ),
    el(
      'select',
      { 'aria-label': 'Sort reviews', 'data-testid': 'review-sort-select', onchange: (e) => updateRevParams({ sort: e.target.value }) },
      el('option', { value: 'relevant', selected: sort === 'relevant' }, 'Cornerpost Sort (Most Relevant)'),
      el('option', { value: 'newest', selected: sort === 'newest' }, 'Newest First'),
      el('option', { value: 'highest', selected: sort === 'highest' }, 'Highest Rated'),
      el('option', { value: 'lowest', selected: sort === 'lowest' }, 'Lowest Rated')
    )
  );

  const handleWithdraw = async (rp) => {
    try {
      await writeTool('cornerpost.reviews.report.withdraw', { report_id: rp.report_id }, 'withdraw:' + rp.report_id, formEpoch);
      setBanner('ok', 'Report withdrawn.');
      await renderRoute();
    } catch (err) {
      if (err.code !== 'stale_version') setBanner('error', friendlyError(err));
    }
  };

  const reviewCards = revRes.reviews.length
    ? revRes.reviews.map((r) =>
        renderReviewCard(r, {
          onReport: (rev) => openReportReviewDialog(rev, () => renderRoute()),
          onWithdrawReport: handleWithdraw,
          onEditMine: true,
        })
      )
    : [el('p', { class: 'cp-author-meta' }, 'No recommended reviews matched your filter.')];

  const notRecBanner = el(
    'div',
    { class: 'cp-not-rec-link' },
    el('span', {}, `${place.not_recommended_count} other review${place.not_recommended_count === 1 ? '' : 's'} that ${place.not_recommended_count === 1 ? 'is' : 'are'} not currently recommended`),
    link(
      '/places/' + encodeURIComponent(place.place_id) + '/not-recommended',
      { class: 'cp-btn sm', 'data-testid': 'not-recommended-link' },
      `View ${place.not_recommended_count} Not Recommended →`
    )
  );

  // Q&A section
  const qaItems = qaRes.questions.length
    ? qaRes.questions.map((q) =>
        el(
          'article',
          { class: 'cp-qa-card', 'data-question-id': q.question_id },
          el('p', { class: 'cp-qa-q' }, 'Q: ' + q.text),
          el(
            'div',
            { class: 'cp-qa-meta' },
            el('span', {}, `Asked by ${q.author.display_name} · ${formatDate(q.asked_at)}`),
            q.is_mine
              ? el(
                  'button',
                  {
                    type: 'button',
                    class: 'cp-btn sm danger',
                    'data-testid': 'delete-question-btn',
                    onclick: async () => {
                      if (!confirmAction('Delete your public question? This cannot be undone.')) return;
                      try {
                        await writeTool('cornerpost.questions.delete', { question_id: q.question_id }, 'del-q:' + q.question_id, formEpoch);
                        setBanner('ok', 'Question deleted.');
                        await renderRoute();
                      } catch (err) {
                        if (err.code !== 'stale_version') setBanner('error', friendlyError(err));
                      }
                    },
                  },
                  'Delete question'
                )
              : null
          ),
          ...(q.answers.length
            ? q.answers.map((a) =>
                el(
                  'div',
                  { class: 'cp-qa-ans' },
                  el('div', { class: 'cp-owner-reply-head' }, `${a.author.display_name} · ${formatDate(a.answered_at)}`),
                  el('div', {}, a.text)
                )
              )
            : [el('div', { class: 'cp-author-meta' }, 'No answers yet.')])
        )
      )
    : [el('p', { class: 'cp-author-meta' }, 'No community questions yet.')];

  const qaPager = qaRes.total > qaLimit || qaPage > 1
    ? pagination({
        page: qaPage,
        limit: qaLimit,
        total: qaRes.total,
        count: qaRes.questions.length,
        label: 'questions',
        onPage: (nextQPage) => {
          const next = new URLSearchParams(params);
          if (nextQPage <= 1) next.delete('qpage');
          else next.set('qpage', String(nextQPage));
          navigate('/places/' + encodeURIComponent(place.place_id) + (next.toString() ? '?' + next.toString() : ''));
        },
      })
    : null;

  const qaSection = el(
    'section',
    { class: 'cp-qa-section', 'aria-label': 'Ask the Community' },
    el(
      'div',
      { class: 'cp-section-head' },
      el('h2', {}, `Ask the Community (${qaRes.total})`),
      el('button', { type: 'button', class: 'cp-btn sm', onclick: () => openAskQuestionDialog(place, () => renderRoute()) }, 'Ask a Question')
    ),
    ...qaItems,
    qaPager
  );

  // Right Business Info Rail
  const savedBox = place.saved_in_lists.length
    ? el(
        'div',
        { class: 'cp-info-row' },
        el('div', { class: 'cp-info-label' }, 'Saved in Your Lists'),
        ...place.saved_in_lists.map((s) =>
          el('div', {},
            link('/lists/' + encodeURIComponent(s.list_id), {}, s.name),
            s.note ? el('div', { class: 'cp-author-meta' }, 'Note: ' + s.note) : null
          )
        )
      )
    : null;

  const historyBox = el(
    'div',
    { class: 'cp-info-row' },
    el(
      'details',
      {},
      el('summary', { class: 'cp-info-label' }, `Listing Change History (${place.history.length})`),
      place.history.length
        ? el(
            'ul',
            { class: 'cp-history-list' },
            ...place.history.slice().reverse().map((h) =>
              el('li', {}, el('strong', {}, formatDate(h.changed_at)), el('div', {}, h.summary))
            )
          )
        : el('p', { class: 'cp-author-meta' }, 'No recorded changes.')
    )
  );

  const infoRail = el(
    'aside',
    { class: 'cp-info-rail', 'aria-label': 'Business information' },
    el('h2', {}, 'Location & Hours'),
    el('dl', { class: 'cp-contact' },
      el('dt', {}, 'Address'), el('dd', {}, place.address),
      el('dt', {}, 'Phone'), el('dd', {}, place.phone),
      place.website ? [el('dt', {}, 'Website'), el('dd', {}, place.website.replace(/^https?:\/\//i, ''))] : null),
    weeklyHours(place),
    el('section', { class: 'cp-about' },
      el('h2', {}, 'About the Business'),
      el('p', {}, place.description),
      el('div', { class: 'cp-author-meta' }, 'Listed since ' + formatDate(place.created_at)),
      place.external_ref
        ? el('div', { class: 'cp-author-meta', 'data-testid': 'external-ref' },
            `Linked to a ${humanize(place.external_ref.object_type).toLowerCase()} record in ${humanize(place.external_ref.app_id)}`)
        : null),
    savedBox,
    historyBox
  );

  return el(
    'div',
    { class: 'cp-detail-layout' },
    el('div', { class: 'cp-business' }, hero, actionBar, photos),
    infoRail,
    el(
      'div',
      { class: 'cp-business-reviews' },
      reviewsHeading,
      distBox,
      revSearchForm,
      el('div', { class: 'cp-review-list', 'data-testid': 'recommended-reviews-list', 'data-sort': sort }, ...reviewCards),
      pagination({ page, limit, total: revRes.total, count: revRes.reviews.length, label: 'recommended reviews',
        onPage: page => updateRevParams({ page }) }),
      notRecBanner,
      removedReportsPanel(place.my_removed_reports, handleWithdraw),
      qaSection
    )
  );
}

// 4. NOT-RECOMMENDED REVIEWS (/places/:id/not-recommended)
async function renderNotRecommended(placeId, params, formEpoch = state.renderedEpoch) {
  const sort = params.get('sort') || 'relevant';
  const starsParam = params.get('stars') || '';
  const revQ = params.get('rq') || '';
  const page = currentPage(params);
  const limit = 10;
  const offset = (page - 1) * limit;

  const revArgs = { place_id: placeId, section: 'not_recommended', sort, limit, offset };
  if (starsParam) revArgs.stars = Number(starsParam);
  if (revQ) revArgs.query = revQ;

  const [placeRes, revRes] = await Promise.all([
    callTool('cornerpost.places.get', { place_id: placeId }),
    callTool('cornerpost.reviews.list', revArgs),
  ]);
  const place = placeRes.place;

  const updateParams = (patch) => {
    const next = new URLSearchParams(params);
    next.delete('page');
    for (const [k, v] of Object.entries(patch)) {
      if (!v) next.delete(k);
      else next.set(k, String(v));
    }
    navigate('/places/' + encodeURIComponent(placeId) + '/not-recommended' + (next.toString() ? '?' + next.toString() : ''));
  };

  const qInput = el('input', { type: 'search', maxlength: 200, 'aria-label': 'Search not-recommended reviews', 'data-draft': 'other-reviews', placeholder: 'Search not-recommended reviews…', value: revQ });
  const toolbar = el(
    'form',
    {
      class: 'cp-reviews-toolbar',
      onsubmit: (e) => {
        e.preventDefault();
        forgetDraft(qInput);
        updateParams({ rq: qInput.value.trim() });
      },
    },
    qInput,
    el('button', { type: 'submit', class: 'cp-btn sm' }, 'Filter'),
    el(
      'select',
      { 'aria-label': 'Filter by stars', onchange: (e) => updateParams({ stars: e.target.value }) },
      el('option', { value: '', selected: starsParam === '' }, 'All ratings'),
      ...[5, 4, 3, 2, 1].map((s) => el('option', { value: String(s), selected: starsParam === String(s) }, `${s} star${s === 1 ? '' : 's'}`))
    ),
    el(
      'select',
      { 'aria-label': 'Sort not-recommended reviews', 'data-testid': 'not-rec-sort', onchange: (e) => updateParams({ sort: e.target.value }) },
      el('option', { value: 'relevant', selected: sort === 'relevant' }, 'Cornerpost Sort (Most Relevant)'),
      el('option', { value: 'newest', selected: sort === 'newest' }, 'Newest First'),
      el('option', { value: 'highest', selected: sort === 'highest' }, 'Highest Rated'),
      el('option', { value: 'lowest', selected: sort === 'lowest' }, 'Lowest Rated')
    )
  );

  const cards = revRes.reviews.length
    ? revRes.reviews.map((r) =>
        renderReviewCard(r, {
          onReport: (rev) => openReportReviewDialog(rev, () => renderRoute()),
          onEditMine: true,
          onWithdrawReport: async (rp) => {
            try {
              await writeTool('cornerpost.reviews.report.withdraw', { report_id: rp.report_id }, 'withdraw:' + rp.report_id, formEpoch);
              setBanner('ok', 'Report withdrawn.');
              await renderRoute();
            } catch (err) {
              if (err.code !== 'stale_version') setBanner('error', friendlyError(err));
            }
          },
        })
      )
    : [el('p', { class: 'cp-author-meta' }, 'No not-recommended reviews matched this filter.')];

  return el(
    'div',
    {},
    el('div', { class: 'cp-place-return' },
      hasPhoto(place.cover_photo) ? coverLink(place, 'cp-return-photo') : null,
      link('/places/' + encodeURIComponent(place.place_id), {}, `← Back to ${place.name}`)),
    el('h1', { class: 'cp-section-title' }, `${revRes.total} Other Reviews Not Currently Recommended for ${place.name}`),
    el('div', { class: 'cp-banner warn' },
      el('span', {}, `These reviews do not factor into ${place.name}'s overall ${place.rating_average ?? '—'} star rating or its ${place.review_count} recommended review count.`)
    ),
    toolbar,
    el('div', { class: 'cp-review-list cp-other-reviews', 'data-testid': 'not-recommended-list' }, ...cards),
    pagination({ page, limit, total: revRes.total, count: revRes.reviews.length, label: 'other reviews',
      onPage: page => updateParams({ page }) })
  );
}

// 5. REVIEWER PROFILE (/reviewers/:id)
async function renderReviewerProfile(reviewerId, params) {
  const page = currentPage(params);
  const limit = 10;
  const res = await callTool('cornerpost.reviewers.get', { reviewer_id: reviewerId, limit, offset: (page - 1) * limit });
  const u = res.reviewer;

  const card = el(
    'aside',
    { class: 'cp-profile-card' },
    el('div', { class: 'cp-avatar-lg', 'aria-hidden': 'true' }, initials(u.display_name)),
    el('h1', {}, u.display_name),
    el('div', { class: 'cp-author-meta' }, u.area),
    el('p', {}, `Member since ${formatDate(u.joined_at)}`),
    el('div', { class: 'cp-info-row' }, el('strong', {}, String(u.review_count)), ` total visible review${u.review_count === 1 ? '' : 's'}`),
    el('div', { class: 'cp-author-meta' }, `${u.recommended_review_count} recommended · ${u.not_recommended_review_count} not recommended`)
  );

  const revList = u.reviews.length
    ? u.reviews.map((r) => renderReviewCard(r, { showPlaceLink: true, onEditMine: true }))
    : [el('p', { class: 'cp-author-meta' }, 'This reviewer has not posted any visible reviews yet.')];

  return el(
    'div',
    { class: 'cp-profile-layout' },
    card,
    el(
      'section',
      {},
      el('h2', { class: 'cp-section-title' }, `Reviews by ${u.display_name} (${u.total_reviews})`),
      el('div', { class: 'cp-review-list', 'data-testid': 'reviewer-reviews-list' }, ...revList),
      pagination({ page, limit, total: u.total_reviews, count: u.reviews.length, label: 'reviews',
        onPage: page => navigate('/reviewers/' + encodeURIComponent(reviewerId) + '?page=' + page) })
    )
  );
}

// 6. WRITE / EDIT REVIEW (/places/:id/review)
async function renderWriteReview(placeId, formEpoch = state.renderedEpoch) {
  const placeRes = await callTool('cornerpost.places.get', { place_id: placeId });
  const place = placeRes.place;
  let existing = null;
  if (place.my_review_id) {
    existing = (await callTool('cornerpost.reviews.get', { review_id: place.my_review_id })).review;
  }
  if (!existing && place.my_removed_review_id) {
    let removedReview = null;
    try {
      removedReview = (await callTool('cornerpost.reviews.get', { review_id: place.my_removed_review_id })).review;
    } catch {
      removedReview = null;
    }
    return el(
      'div',
      { class: 'cp-form-card' },
      el('p', {}, link('/places/' + encodeURIComponent(place.place_id), {}, `← Back to ${place.name}`)),
      el('h1', { class: 'cp-section-title' }, `Your review of ${place.name} was removed`),
      el('p', {}, 'Cornerpost moderation removed your earlier review of this business, so it can no longer be edited, deleted, or replaced from this account.'),
      removedReview
        ? el(
            'div',
            { class: 'cp-review-card', 'data-testid': 'removed-review-summary' },
            el(
              'div',
              { class: 'cp-review-rating-line' },
              starWidget(removedReview.rating),
              el('span', {}, formatDate(removedReview.posted_at)),
              el('span', { class: 'cp-pill closed' }, 'Removed'),
              removedReview.removed_reason ? el('span', { class: 'cp-author-meta' }, humanize(removedReview.removed_reason)) : null
            ),
            el('p', { class: 'cp-review-text' }, removedReview.text)
          )
        : null
    );
  }

  let rating = existing ? existing.rating : 0;
  const ratingLabel = el('span', { class: 'cp-author-meta' }, rating ? `${rating} out of 5 stars` : 'Select a star rating');
  const starButtons = [1, 2, 3, 4, 5].map((n) =>
    el(
      'button',
      {
        type: 'button',
        class: 'cp-star-pick' + (n <= rating ? ' on' : ''),
        'aria-label': `${n} star${n === 1 ? '' : 's'}`,
        'data-star': String(n),
        onclick: () => {
          rating = n;
          state.formDirty = true;
          ratingLabel.textContent = `${n} out of 5 stars`;
          starButtons.forEach((b, idx) => {
            b.className = 'cp-star-pick' + (idx + 1 <= rating ? ' on' : '');
          });
        },
      },
      '★'
    )
  );

  const textarea = el('textarea', {
    rows: 6,
    required: true,
    maxlength: 5000,
    placeholder: `Share concrete details about your experience with ${place.name} (timing, written quotes, communication, quality)…`,
    value: existing ? existing.text : '',
    'data-testid': 'review-text-input',
    oninput: () => {
      state.formDirty = true;
      charCounter.textContent = `${textarea.value.length} characters`;
    },
  });
  const charCounter = el('div', { class: 'cp-author-meta' }, `${(existing ? existing.text : '').length} characters`);

  const removedPhotoIds = new Set();
  const existingPhotos = existing?.photos || [];
  const photoLimitNote = el('div', { class: 'cp-author-meta', 'data-testid': 'photo-limit-note' });
  const fileInput = el('input', { type: 'file', onchange: () => { state.formDirty = true; }, accept: 'image/png,image/jpeg', 'data-testid': 'review-photo-file' });
  const captionInput = el('input', { type: 'text', oninput: () => { state.formDirty = true; }, maxlength: 240, placeholder: 'Optional photo caption…', 'data-testid': 'review-photo-caption' });

  const syncPhotoQuota = () => {
    const kept = existingPhotos.length - removedPhotoIds.size;
    const atCap = kept >= 4;
    fileInput.disabled = atCap;
    captionInput.disabled = atCap;
    photoLimitNote.textContent = atCap
      ? '4 of 4 photos attached. Mark an existing photo for removal to upload a replacement.'
      : `${kept} of 4 photos attached.`;
  };
  syncPhotoQuota();

  const existingPhotosField = existingPhotos.length
    ? el(
        'fieldset',
        { class: 'cp-field cp-fieldset', 'data-testid': 'existing-review-photos' },
        el('legend', {}, `Attached Photos (${existingPhotos.length})`),
        el(
          'div',
          { class: 'cp-edit-photo-grid' },
          ...existingPhotos.map((ph, idx) => {
            const img = el('img', { alt: ph.caption || `Attached review photo ${idx + 1}`, 'data-photo-id': ph.photo_id });
            loadReviewPhotoInto(img, existing.review_id, ph.photo_id);
            const chkId = 'cp-rem-ph-' + idx;
            const chk = el('input', {
              type: 'checkbox',
              id: chkId,
              'data-testid': 'remove-photo-' + ph.photo_id,
              onchange: () => {
                if (chk.checked) removedPhotoIds.add(ph.photo_id);
                else removedPhotoIds.delete(ph.photo_id);
                state.formDirty = true;
                syncPhotoQuota();
              },
            });
            return el(
              'div',
              { class: 'cp-edit-photo-item' },
              img,
              ph.caption ? el('div', { class: 'cp-review-photo-cap' }, ph.caption) : null,
              el('label', { class: 'cp-check-row cp-photo-remove-label', for: chkId }, chk, 'Remove photo')
            );
          })
        )
      )
    : null;

  const errBox = el('p', { class: 'cp-banner error', role: 'alert' });
  errBox.hidden = true;

  const submitBtn = el('button', { type: 'submit', class: 'cp-btn primary', 'data-testid': 'review-submit-btn' }, existing ? 'Save Changes' : 'Post Review');

  const form = el(
    'form',
    {
      onsubmit: async (e) => {
        e.preventDefault();
        errBox.hidden = true;
        if (!rating) {
          errBox.textContent = 'Please select a star rating from 1 to 5.';
          errBox.hidden = false;
          return;
        }
        const text = textarea.value.trim();
        if (!text) {
          errBox.textContent = 'Please write your review text.';
          errBox.hidden = false;
          return;
        }
        submitBtn.disabled = true;
        try {
          let photo = undefined;
          if (!fileInput.disabled && fileInput.files && fileInput.files.length > 0) {
            const enc = await encodeImageFile(fileInput.files[0]);
            photo = { ...enc, caption: captionInput.value.trim() };
          }
          if (existing) {
            const removeList = [...removedPhotoIds];
            const payload = { review_id: existing.review_id, rating, text };
            if (photo) payload.photo = photo;
            if (removeList.length) payload.remove_photo_ids = removeList;
            const reqKey = 'rev-upd:' + existing.review_id + ':' + hashKey({ rating, text, photo: photo?.sha256 || null, removeList });
            const read = await readForWrite('cornerpost.reviews.get', { review_id: existing.review_id }, formEpoch);
            const saved = read.review;
            const pendingUnresolved = hasUnresolvedWrite(reqKey, payload);
            const existingPhotoIds = existingPhotos.map((p) => p.photo_id).join(',');
            const savedPhotoIds = (saved.photos || []).map((p) => p.photo_id).join(',');
            const textOrRatingChangedElsewhere = (saved.text !== existing.text || saved.rating !== existing.rating) && (saved.text !== text || saved.rating !== rating);
            const photosChangedElsewhere = !pendingUnresolved && savedPhotoIds !== existingPhotoIds;
            if (textOrRatingChangedElsewhere || photosChangedElsewhere) {
              const promptMsg = textOrRatingChangedElsewhere
                ? `This review was changed in another session. It now reads: ${saved.rating} stars, “${saved.text}”. Replace it with your version?`
                : `The photos on this review were changed in another session (now ${saved.photos.length} photo${saved.photos.length === 1 ? '' : 's'}). Save your changes anyway?`;
              if (!confirmAction(promptMsg)) {
                submitBtn.disabled = false;
                errBox.textContent = 'Not saved. Your review was changed in another session; reload the page to see the newer version.';
                errBox.hidden = false;
                return;
              }
            }
            const updated = await writeTool(
              'cornerpost.reviews.update',
              payload,
              reqKey,
              formEpoch,
              read.version
            );
            setBanner('ok', updated.duplicate ? 'Your review update was already saved.' : 'Your review has been updated.');
          } else {
            const payload = { place_id: place.place_id, rating, text };
            if (photo) payload.photo = photo;
            await writeTool('cornerpost.reviews.create', payload, 'rev-new:' + place.place_id + ':' + hashKey({ rating, text, photo: photo?.sha256 || null }), formEpoch);
            setBanner('ok', 'Your review has been posted.');
          }
          navigate('/places/' + encodeURIComponent(place.place_id), { force: true });
        } catch (err) {
          errBox.textContent = friendlyError(err);
          errBox.hidden = false;
        } finally {
          submitBtn.disabled = false;
        }
      },
    },
    el('fieldset', { class: 'cp-field cp-fieldset' }, el('legend', {}, 'Overall Rating'), el('div', { class: 'cp-star-picker' }, ...starButtons), ' ', ratingLabel),
    field('Your Review', textarea, charCounter),
    existingPhotosField,
    field('Attach Photo (optional PNG or JPEG)', fileInput, photoLimitNote),
    field('Photo Caption (optional)', captionInput),
    errBox,
    el(
      'div',
      { class: 'cp-action-bar' },
      submitBtn,
      link('/places/' + encodeURIComponent(place.place_id), { class: 'cp-btn' }, 'Cancel'),
      existing
        ? el(
            'button',
            {
              type: 'button',
              class: 'cp-btn danger',
              'data-testid': 'delete-review-btn',
              onclick: async () => {
                if (!confirmAction('Delete your review? This cannot be undone.')) return;
                try {
                  await writeTool('cornerpost.reviews.delete', { review_id: existing.review_id }, 'rev-del:' + existing.review_id, formEpoch);
                  setBanner('ok', 'Your review was deleted.');
                  navigate('/places/' + encodeURIComponent(place.place_id), { force: true });
                } catch (err) {
                  errBox.textContent = friendlyError(err);
                  errBox.hidden = false;
                }
              },
            },
            'Delete Review'
          )
        : null
    )
  );

  return el(
    'div',
    { class: 'cp-form-card' },
    el('p', {}, link('/places/' + encodeURIComponent(place.place_id), {}, `← Back to ${place.name}`)),
    el('h1', { class: 'cp-section-title' }, `${existing ? 'Edit Your Review of' : 'Write a Review for'} ${place.name}`),
    form
  );
}

// 7. SAVED LISTS (/lists)
async function renderListsIndex(formEpoch = state.renderedEpoch) {
  await refreshListsSummary();

  const nameInput = el('input', { type: 'text', required: true, maxlength: 100, placeholder: 'e.g. Moving shortlist', 'data-draft': 'new-list-name', 'data-testid': 'new-list-name' });
  const descInput = el('input', { type: 'text', maxlength: 400, placeholder: 'Optional description…', 'data-draft': 'new-list-desc', 'data-testid': 'new-list-desc' });
  const errBox = el('p', { class: 'cp-banner error', role: 'alert' });
  errBox.hidden = true;

  const createForm = el(
    'form',
    {
      class: 'cp-form-card',
      onsubmit: async (e) => {
        e.preventDefault();
        errBox.hidden = true;
        const name = nameInput.value.trim();
        if (!name) return;
        try {
          await writeTool('cornerpost.lists.create', { name, description: descInput.value.trim() }, 'list-create:' + name, formEpoch);
          forgetDraft(nameInput, descInput);
          await refreshListsSummary();
          setBanner('ok', `Created list "${name}".`);
          await renderRoute();
        } catch (err) {
          errBox.textContent = friendlyError(err);
          errBox.hidden = false;
        }
      },
    },
    el('h2', {}, 'Create a Saved List'),
    field('List Name', nameInput),
    field('Description (optional)', descInput),
    errBox,
    el('button', { type: 'submit', class: 'cp-btn primary', 'data-testid': 'create-list-btn' }, 'Create List')
  );

  const listCards = state.listsSummary.length
    ? state.listsSummary.map((l) =>
        el(
          'article',
          { class: 'cp-list-card', 'data-list-id': l.list_id },
          link('/lists/' + encodeURIComponent(l.list_id), { class: 'cp-result-name' }, l.name),
          l.description ? el('p', { class: 'cp-result-desc' }, l.description) : null,
          el('div', { class: 'cp-author-meta' }, `${l.item_count} saved business${l.item_count === 1 ? '' : 'es'} · Updated ${formatDate(l.updated_at)}`),
          el(
            'div',
            { class: 'cp-banner-actions' },
            link('/lists/' + encodeURIComponent(l.list_id), { class: 'cp-btn sm primary' }, 'Open List'),
            el(
              'button',
              {
                type: 'button',
                class: 'cp-btn sm danger',
                'data-testid': 'delete-list-btn',
                onclick: async () => {
                  if (!confirmAction(`Delete the saved list "${l.name}" and its private notes?`)) return;
                  try {
                    await writeTool('cornerpost.lists.delete', { list_id: l.list_id }, 'list-del:' + l.list_id, formEpoch);
                    await refreshListsSummary();
                    setBanner('ok', `Deleted list "${l.name}".`);
                    await renderRoute();
                  } catch (err) {
                    if (err.code !== 'stale_version') setBanner('error', friendlyError(err));
                  }
                },
              },
              'Delete'
            )
          )
        )
      )
    : [el('p', { class: 'cp-author-meta' }, 'No saved lists yet.')];

  return el(
    'div',
    {},
    el('h1', { class: 'cp-section-title' }, 'Your Saved Lists & Private Notes'),
    el('div', { class: 'cp-list-grid', 'data-testid': 'saved-lists-grid' }, ...listCards),
    el('div', { class: 'cp-action-bar' }),
    createForm
  );
}

// 8. LIST DETAIL (/lists/:id)
async function renderListDetail(listId, formEpoch = state.renderedEpoch) {
  const [listRes, allPlacesRes] = await Promise.all([
    callTool('cornerpost.lists.get', { list_id: listId }),
    callTool('cornerpost.places.search', { limit: 50, sort: 'name' }),
  ]);
  const list = listRes.list;

  const renameInput = el('input', { type: 'text', maxlength: 100, value: list.name, 'aria-label': 'List name', 'data-draft': 'rename-list-input', 'data-testid': 'rename-list-input' });
  const descInput = el('input', { type: 'text', maxlength: 400, value: list.description, 'aria-label': 'List description', 'data-draft': 'edit-list-desc-input', 'data-testid': 'edit-list-desc-input' });
  const renameForm = el(
    'form',
    {
      class: 'cp-reviews-toolbar',
      onsubmit: async (e) => {
        e.preventDefault();
        try {
          const read = await readForWrite('cornerpost.lists.get', { list_id: list.list_id }, formEpoch);
          if (!confirmOverwrite([[renameInput, read.list.name], [descInput, read.list.description]])) return;
          await writeTool(
            'cornerpost.lists.update',
            { list_id: list.list_id, name: renameInput.value.trim(), description: descInput.value.trim() },
            'list-upd:' + list.list_id + ':' + renameInput.value.trim(),
            formEpoch,
            read.version
          );
          forgetDraft(renameInput, descInput);
          await refreshListsSummary();
          setBanner('ok', 'List details updated.');
          await renderRoute();
        } catch (err) {
          if (err.code !== 'stale_version') setBanner('error', friendlyError(err));
        }
      },
    },
    renameInput,
    descInput,
    el('button', { type: 'submit', class: 'cp-btn sm primary', 'data-testid': 'save-list-meta-btn' }, 'Save Name')
  );

  // Quick-add listing picker
  const savedIds = new Set(list.items.map((x) => x.place_id));
  const addable = allPlacesRes.places.filter((p) => !savedIds.has(p.place_id));
  const addSel = el('select', { 'aria-label': 'Choose a business to add', 'data-draft': 'add-place-select', 'data-testid': 'add-place-select' }, ...addable.map((p) => el('option', { value: p.place_id }, `${p.name} (${p.area})`)));
  const addNote = el('input', { type: 'text', maxlength: 2000, 'aria-label': 'Optional private note', placeholder: 'Optional private note…', 'data-draft': 'add-place-note', 'data-testid': 'add-place-note' });
  const addForm = addable.length
    ? el(
        'form',
        {
          class: 'cp-reviews-toolbar',
          onsubmit: async (e) => {
            e.preventDefault();
            try {
              await writeTool(
                'cornerpost.lists.item.add',
                { list_id: list.list_id, place_id: addSel.value, note: addNote.value.trim() },
                'add:' + list.list_id + ':' + addSel.value,
                formEpoch
              );
              forgetDraft(addSel, addNote);
              await refreshListsSummary();
              setBanner('ok', 'Added business to list.');
              await renderRoute();
            } catch (err) {
              if (err.code !== 'stale_version') setBanner('error', friendlyError(err));
            }
          },
        },
        addSel,
        addNote,
        el('button', { type: 'submit', class: 'cp-btn sm primary', 'data-testid': 'add-place-btn' }, 'Add to List')
      )
    : null;

  const items = list.items.length
    ? list.items.map((it) => {
        const p = it.place;
        const noteArea = el('textarea', {
          rows: 2,
          maxlength: 2000,
          value: it.note,
          placeholder: 'Write a private note about this business…',
          'data-testid': 'item-note-input-' + p.place_id,
          'data-draft': 'note-' + p.place_id,
        });
        return el(
          'article',
          { class: 'cp-saved-item', 'data-saved-place-id': p.place_id },
          el(
            'div',
            { class: 'cp-result-top' },
            el('div', {},
              link('/places/' + encodeURIComponent(p.place_id), { class: 'cp-result-name' }, p.name),
              el('div', {}, starWidget(p.rating_average, { showNum: true, countText: `(${p.review_count} reviews · ${p.not_recommended_count} not recommended)` })),
              el('div', { class: 'cp-author-meta' }, `${p.price_tier} · ${p.area} · ${p.phone} · Saved ${formatDate(it.added_at)}`)
            ),
            el(
              'button',
              {
                type: 'button',
                class: 'cp-btn sm danger',
                'data-testid': 'remove-item-btn-' + p.place_id,
                onclick: async () => {
                  if (!confirmAction(`Remove ${p.name} from this list?`)) return;
                  try {
                    await writeTool('cornerpost.lists.item.remove', { list_id: list.list_id, place_id: p.place_id }, 'rem:' + list.list_id + ':' + p.place_id, formEpoch);
                    await refreshListsSummary();
                    setBanner('ok', `Removed ${p.name} from list.`);
                    await renderRoute();
                  } catch (err) {
                    if (err.code !== 'stale_version') setBanner('error', friendlyError(err));
                  }
                },
              },
              'Remove'
            )
          ),
          el(
            'form',
            {
              class: 'cp-note-box',
              onsubmit: async (e) => {
                e.preventDefault();
                try {
                  const read = await readForWrite('cornerpost.lists.get', { list_id: list.list_id }, formEpoch);
                  const saved = read.list.items.find((x) => x.place.place_id === p.place_id);
                  if (saved && !confirmOverwrite([[noteArea, saved.note]])) return;
                  await writeTool(
                    'cornerpost.lists.item.note',
                    { list_id: list.list_id, place_id: p.place_id, note: noteArea.value.trim() },
                    'note:' + list.list_id + ':' + p.place_id + ':' + hashKey(noteArea.value.trim()),
                    formEpoch,
                    read.version
                  );
                  forgetDraft(noteArea);
                  setBanner('ok', `Saved private note for ${p.name}.`);
                  await renderRoute();
                } catch (err) {
                  if (err.code !== 'stale_version') setBanner('error', friendlyError(err));
                }
              },
            },
            field('Private Note', noteArea),
            el('button', { type: 'submit', class: 'cp-btn sm', 'data-testid': 'save-note-btn-' + p.place_id }, 'Save Private Note')
          )
        );
      })
    : [el('p', { class: 'cp-author-meta' }, 'This list has no saved businesses yet.')];

  return el(
    'div',
    {},
    el('p', {}, link('/lists', {}, '← Back to all saved lists')),
    el('h1', { class: 'cp-section-title' }, list.name),
    renameForm,
    addForm,
    el('div', { 'data-testid': 'list-items' }, ...items)
  );
}

// Reads the saved values again just before an overwrite. `checks` pairs a draft field with its current saved value.
function confirmOverwrite(checks) {
  const changed = checks.filter(([field, saved]) => saved !== baseValues.get(field) && saved !== field.value.trim());
  if (!changed.length) return true;
  const current = changed.map(([, saved]) => saved ? `“${saved}”` : '(empty)').join(', ');
  if (confirmAction(`This was changed in another session. It now reads ${current}. Replace it with your text?`)) return true;
  setBanner('warn', `Not saved. The newer version reads ${current}.`);
  return false;
}

// Keep edits only within the current page. Each form clears just its own fields on success.
const edited = new WeakSet();
function forgetDraft(...fields) {
  for (const field of fields) edited.delete(field);
}
function rememberEdit(event) {
  const field = event.target;
  if (!field.dataset.draft) return;
  edited.add(field);
  // A new note must remain paired with the business it was written for.
  if (field.dataset.draft === 'add-place-note') edited.add(field.form.querySelector('select'));
}
document.addEventListener('input', rememberEdit);
document.addEventListener('change', rememberEdit);

function carryDrafts(root, header, main) {
  const drafts = new Map();
  for (const field of root.querySelectorAll('[data-draft]')) {
    if (edited.has(field)) drafts.set(field.dataset.draft, field);
  }
  const carriedKeys = new Set();
  for (const field of [...header.querySelectorAll('[data-draft]'), ...main.querySelectorAll('[data-draft]')]) {
    const old = drafts.get(field.dataset.draft);
    if (!old) continue;
    carriedKeys.add(field.dataset.draft);
    const prevValue = old.value;
    const base = baseValues.get(old);
    if (base !== undefined) {
      if (field.value !== base && field.value !== prevValue) {
        state.banner = {
          kind: 'warn',
          text: 'Something you are editing was changed in another session. Your unsaved text is kept; saving will ask before replacing the newer version.',
        };
      }
      // The draft was written against the old value, so keep comparing against that one.
      baseValues.set(field, base);
    }
    const prevLabel = old.tagName === 'SELECT' ? (old.selectedOptions?.[0]?.textContent || '') : '';
    field.value = prevValue;
    if (field.tagName === 'SELECT' && prevValue && !field.value) {
      field.required = true;
      field.prepend(el('option', { value: '', selected: true }, 'Choose another business'));
      state.banner = {
        kind: 'warn',
        text: `${prevLabel || 'Your selected business'} is already in this list. Choose another business before adding your note.`,
      };
    }
    edited.add(field);
  }
  if ((drafts.has('add-place-note') || drafts.has('add-place-select')) && !carriedKeys.has('add-place-select')) {
    state.banner = {
      kind: 'warn',
      text: 'All businesses are now saved in this list, so your quick-add draft can no longer be added.',
    };
  }
}

// ==================== ROUTER & LIVE SYNC ====================
async function renderRoute({ silent = false, scrollY = null } = {}) {
  const seq = ++state.renderSeq;
  const root = document.getElementById('app');
  const pathname = window.location.pathname || '/';
  const params = new URLSearchParams(window.location.search);

  let summary = null;
  try {
    summary = await refreshListsSummary();
    const nextVersion = summary?.version || null;
    const pageEpoch = nextVersion?.epoch ?? state.renderedEpoch;
    const epochChanged = Boolean(nextVersion && state.renderedEpoch != null && nextVersion.epoch !== state.renderedEpoch);
    if (epochChanged && !(silent && (state.formDirty || state.activeDialogOpen))) {
      state.knownCategories = new Set(Object.keys(CATEGORY_LABELS));
    }
    let content;
    let m;
    if (pathname === '/' || pathname === '/index.html') {
      content = await renderHome();
    } else if (pathname === '/search') {
      content = await renderSearch(params);
    } else if ((m = pathname.match(/^\/places\/([^/]+)\/not-recommended$/))) {
      content = await renderNotRecommended(decodeURIComponent(m[1]), params, pageEpoch);
    } else if ((m = pathname.match(/^\/places\/([^/]+)\/review$/))) {
      content = await renderWriteReview(decodeURIComponent(m[1]), pageEpoch);
    } else if ((m = pathname.match(/^\/places\/([^/]+)$/))) {
      content = await renderPlaceDetail(decodeURIComponent(m[1]), params, pageEpoch);
    } else if ((m = pathname.match(/^\/reviewers\/([^/]+)$/))) {
      content = await renderReviewerProfile(decodeURIComponent(m[1]), params);
    } else if (pathname === '/lists') {
      content = await renderListsIndex(pageEpoch);
    } else if ((m = pathname.match(/^\/lists\/([^/]+)$/))) {
      content = await renderListDetail(decodeURIComponent(m[1]), pageEpoch);
    } else {
      content = el('div', { class: 'cp-boot' }, el('h1', {}, 'Page not found'), el('p', {}, 'The requested Cornerpost route does not exist.'), link('/', { class: 'cp-btn primary' }, 'Return Home'));
    }

    if (seq !== state.renderSeq || (silent && (state.formDirty || state.activeDialogOpen))) return;
    clearBlobs();

    if (epochChanged) {
      const hadEdits = hasUnsavedEdits();
      clearPendingWrites();
      state.formDirty = false;
      state.version = nextVersion;
      state.renderedEpoch = nextVersion.epoch;
      if (summary?.as_of) state.asOf = summary.as_of;
      if (hadEdits) {
        state.banner = {
          kind: 'warn',
          text: 'This session was reset. Unsaved edits from the previous session were cleared.',
        };
      }
    } else if (nextVersion) {
      if (!state.version || nextVersion.epoch !== state.version.epoch || nextVersion.revision >= state.version.revision) {
        state.version = nextVersion;
      }
      state.renderedEpoch = nextVersion.epoch;
      if (summary?.as_of) state.asOf = summary.as_of;
    }

    const header = renderHeader(pathname, params.get('q') || '', params.get('area') || '');
    bannerSlot = el('div', { class: 'cp-banner-wrap' });
    const main = el('main', { class: 'cp-main', id: 'main-content' }, content);
    const footer = renderFooter();
    if (!epochChanged && root.dataset.path === pathname) carryDrafts(root, header, main);
    renderBannerOnly();
    if (silent && !epochChanged && root.dataset.path === pathname) {
      const panels = new Map([...root.querySelectorAll('details[data-panel]')].map(d => [d.dataset.panel, d.open]));
      for (const panel of main.querySelectorAll('details[data-panel]')) {
        if (panels.has(panel.dataset.panel)) panel.open = panels.get(panel.dataset.panel);
      }
    }
    const focus = document.activeElement;
    const restore = silent && !epochChanged && focus?.dataset.draft && edited.has(focus)
      ? [focus.dataset.draft, focus.selectionStart, focus.selectionEnd] : null;
    if (!silent || epochChanged) closeOpenDialogs();
    root.dataset.path = pathname;
    root.replaceChildren(header, bannerSlot, main, footer);
    if (restore) {
      const field = [...root.querySelectorAll('[data-draft]')].find(f => f.dataset.draft === restore[0]);
      field?.focus({ preventScroll: true });
      if (field && restore[1] != null) field.setSelectionRange(restore[1], restore[2]);
    } else if (!silent && typeof scrollY === 'number') {
      window.scrollTo(0, scrollY);
    }
    document.title = main.querySelector('h1').textContent.trim() + ' — Cornerpost';
  } catch (err) {
    if (silent || seq !== state.renderSeq) return;
    closeOpenDialogs();
    if (summary?.version) {
      if (state.renderedEpoch != null && summary.version.epoch !== state.renderedEpoch) {
        clearPendingWrites();
        state.formDirty = false;
        state.knownCategories = new Set(Object.keys(CATEGORY_LABELS));
      }
      state.version = summary.version;
      state.renderedEpoch = summary.version.epoch;
      if (summary.as_of) state.asOf = summary.as_of;
    }
    document.title = 'Unable to load — Cornerpost';
    const header = renderHeader(pathname);
    bannerSlot = el('div', { class: 'cp-banner-wrap' });
    root.replaceChildren(
      header,
      bannerSlot,
      el('main', { class: 'cp-main' }, el('h1', { class: 'cp-section-title' }, 'Unable to load'), el('div', { class: 'cp-banner error', role: 'alert' }, el('span', {}, friendlyError(err))))
    );
  }
}

async function boot() {
  try {
    if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
    await initSession();
    await loadCreditsOnce();
    await renderRoute();
    window.addEventListener('popstate', (event) => {
      closeOpenDialogs();
      state.formDirty = false;
      const scrollY = typeof event.state?.scrollY === 'number' ? event.state.scrollY : 0;
      renderRoute({ scrollY });
    });
    window.addEventListener('beforeunload', (event) => {
      if (hasUnsavedEdits()) {
        event.preventDefault();
        event.returnValue = '';
      }
    });
    window.addEventListener('focus', () => {
      if (!state.activeDialogOpen && !state.formDirty) renderRoute({ silent: true });
    });
    setInterval(async () => {
      if (state.activeDialogOpen || state.formDirty || document.hidden) return;
      try {
        const before = state.version ? `${state.version.epoch}:${state.version.revision}` : '';
        const res = await callTool('cornerpost.lists.list', {}, { syncVersion: false });
        const after = res.version ? `${res.version.epoch}:${res.version.revision}` : '';
        if (after && before && after !== before) {
          await renderRoute({ silent: true });
        }
      } catch {
        // Ignore transient poll errors
      }
    }, 5000);
  } catch (err) {
    document.title = 'Cornerpost Access Required — Cornerpost';
    document.getElementById('app').replaceChildren(
      el('main', { class: 'cp-boot' }, el('h1', {}, 'Cornerpost Access Required'), el('p', {}, 'Open your Cornerpost access link to continue.'))
    );
  }
}

boot();
