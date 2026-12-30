// PalePay interactive web GUI over the PALE Web Host's authenticated MCP bridge.
// Single authoritative state: every read/write calls the 30 MCP tools via /api/call.
// Zero browser storage (no localStorage/sessionStorage), zero inline styles/HTML.
import {
  formatUsd,
  parseDollarsToCents,
  instantFeeCents,
  formatDate,
  formatDateTime,
  formatJoinDate,
  audienceLabel,
  audienceDescription,
  fundingLabel,
  statusLabel,
  decisionLabel,
  approvalStatusLabel,
  formatReason,
  initials,
  avatarColorClass,
  humanError,
} from './format.mjs';

const el = (tag, attrs = {}, ...children) => {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === false || v == null) continue;
    if (k === 'class') node.className = v;
    else if (k === 'checked') node.checked = Boolean(v);
    else if (k === 'value') node.value = String(v);
    else if (k === 'onsubmit') {
      let busy = false;
      node.addEventListener('submit', async event => {
        event.preventDefault();
        if (busy) return;
        busy = true;
        try { await v(event); } finally { busy = false; }
      });
    } else if (k.startsWith('on')) node.addEventListener(k.slice(2), v);
    else node.setAttribute(k, v === true ? '' : String(v));
  }
  for (const child of children.flat(Infinity)) {
    if (child == null || child === false) continue;
    node.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }
  return node;
};

// ---- Session & MCP Bridge ----
let csrf = '';
let reqSeq = 0;

async function ensureSession() {
  const hash = window.location.hash || '';
  const m = hash.match(/access=([a-f0-9]+)/i);
  if (m) {
    const r = await fetch('/session', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: m[1] }),
    });
    const out = await r.json();
    if (!r.ok) throw new Error(out.error || 'Session exchange failed');
    csrf = out.csrf;
    history.replaceState(null, '', window.location.pathname + window.location.search);
    return;
  }
  const r = await fetch('/session');
  const out = await r.json();
  if (!r.ok) throw new Error(out.error || 'Open the access link printed by the Host');
  csrf = out.csrf;
}

async function rawCall(name, args = {}) {
  try {
    const r = await fetch('/api/call', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Pale-CSRF': csrf },
      body: JSON.stringify({ name, arguments: args }),
    });
    let out = null;
    try {
      out = await r.json();
    } catch {
      return { status: r.ok || r.status >= 500 || r.status === 408 ? 'network_error' : 'http_error' };
    }
    if (r.status >= 500 || r.status === 408 || (r.ok && !out?.status)) return { status: 'network_error' };
    if (!r.ok) return { status: 'http_error' };
    return out;
  } catch {
    return { status: 'network_error', message: 'Connection lost before a response arrived' };
  }
}

const pendingWrites = new Map();
function getPendingWrite(actionKey, fingerprint) {
  if (actionKey && pendingWrites.get(actionKey)?.fingerprint === fingerprint) {
    return pendingWrites.get(actionKey);
  }
  const entry = {
    fingerprint,
    request_id: 'ui-' + Date.now() + '-' + ++reqSeq,
    expected_version: store.version,
  };
  if (actionKey) pendingWrites.set(actionKey, entry);
  return entry;
}

function clearPendingWrite(actionKey) {
  if (actionKey) pendingWrites.delete(actionKey);
}

// ---- Application Store (in-memory only; authoritative state lives in Core) ----
const store = {
  version: null,
  settings: null,
  accountId: null,
  ownerProfileId: null,
  ownerPersonId: null,
  virtualNow: null,
  balance: null,
  people: [],
  peopleById: new Map(),
  friends: { friends: [], pending_requests: [], blocked: [] },
  payments: [],
  paymentsTotal: 0,
  paymentsCursor: null,
  requests: [],
  splits: [],
  transfers: [],
  approvals: [],
  credits: [],
  // Route-scoped UI states
  banner: null, // { kind: 'ok'|'error'|'warn'|'info', text }
  activityFilter: { audience: 'all', scope: 'all', query: '' },
  activityDetail: null,
  payForm: {
    mode: 'pay', // 'pay' | 'request'
    query: '',
    to_profile_id: '',
    amount: '',
    note: '',
    audience: '',
    audienceTouched: false,
    funding_source: 'balance',
    preview: null,
    previewError: null,
    stalePreview: false,
  },
  requestsTab: 'incoming',
  requestsStatus: 'open',
  acceptPreview: null, // { request, preview, audience, funding_source, note, error, stale }
  pendingRender: false,
  splitsFormOpen: false,
  splitForm: {
    title: '',
    note: '',
    total: '',
    mode: 'equal',
    include_self: true,
    query: '',
    selectedIds: [],
    statedAmounts: {},
    selfAmount: '',
    error: null,
  },
  splitDetail: null,
  splitEdit: { total: '', selfAmount: '', stated: {}, note: '', error: null },
  balanceForm: {
    amount: '',
    speed: 'standard',
    preview: null,
    previewError: null,
    stalePreview: false,
  },
  peopleTab: 'directory',
  peopleQuery: '',
  peopleResults: null,
  personDetail: null,
  personPayments: [],
  settingsForm: { default_audience: 'friends', email_notices: true },
};

function clearEpochHandles({ notify = false } = {}) {
  const hadPreview = Boolean(store.payForm.preview || store.acceptPreview || store.balanceForm.preview);
  pendingWrites.clear();
  store.payForm.preview = null;
  store.payForm.previewError = null;
  store.payForm.stalePreview = false;
  store.acceptPreview = null;
  store.balanceForm.preview = null;
  store.balanceForm.previewError = null;
  store.balanceForm.stalePreview = false;
  store.splitEdit.dirty = false;
  if (notify || hadPreview) {
    setBanner('warn', humanError({ status: 'epoch_reset' }));
  }
}

function updateVersion(res) {
  if (res && res.version && typeof res.version.epoch === 'number') {
    const current = store.version;
    if (current && res.version.epoch > current.epoch) {
      clearEpochHandles();
    }
    if (!current || res.version.epoch > current.epoch ||
        (res.version.epoch === current.epoch && res.version.revision >= current.revision)) {
      store.version = res.version;
    }
  }
}

async function readTool(name, args = {}) {
  const res = await rawCall(name, args);
  updateVersion(res);
  return res;
}

async function readAllPages(name, listKey, baseArgs = {}) {
  const items = [];
  let cursor = null;
  let lastRes = null;
  for (let page = 0; page < 20; page++) {
    const args = { ...baseArgs, limit: 100 };
    if (cursor) args.cursor = cursor;
    const res = await readTool(name, args);
    lastRes = res;
    if (res.status !== 'ok') return res;
    if (Array.isArray(res[listKey])) items.push(...res[listKey]);
    if (!res.next_cursor) break;
    cursor = res.next_cursor;
  }
  return { ...(lastRes || { status: 'ok' }), [listKey]: items, next_cursor: null };
}

let writeQueue = Promise.resolve();
const inFlight = new Map();

function writeTool(name, args = {}, { retryStale = false, actionKey = null, expectedEpoch = undefined } = {}) {
  // Capture the epoch at click/enqueue time so a write can never cross an env.reset epoch boundary.
  const enqueuedEpoch = expectedEpoch !== undefined ? expectedEpoch : (store.version ? store.version.epoch : null);
  // Coalesce identical clicks within the same epoch before queueing. A retry must also match the original payload.
  args = structuredClone(args);
  const fingerprint = JSON.stringify([enqueuedEpoch, name, args]);
  if (inFlight.has(fingerprint)) return inFlight.get(fingerprint);
  const run = async () => {
    if (!store.version) {
      await readTool('palepay.settings.get');
    }
    // Guard 1: epoch advanced while this write was queued (or since the preview was created).
    if (enqueuedEpoch !== null && store.version && store.version.epoch !== enqueuedEpoch) {
      clearPendingWrite(actionKey);
      clearEpochHandles({ notify: true });
      return { status: 'epoch_reset', current_version: store.version };
    }
    const pending = getPendingWrite(actionKey, fingerprint);
    // Guard 2: saved retry entry belongs to an older epoch.
    if (pending.expected_version && store.version && pending.expected_version.epoch !== store.version.epoch) {
      clearPendingWrite(actionKey);
      clearEpochHandles({ notify: true });
      return { status: 'epoch_reset', current_version: store.version };
    }
    const sentVersion = pending.expected_version || store.version;
    const sentEpoch = sentVersion ? sentVersion.epoch : null;
    const full = {
      request_id: pending.request_id,
      expected_version: sentVersion,
      ...args,
    };
    let res = await rawCall(name, full);
    if (res.status === 'stale_version' && res.current_version) {
      // Guard 3: cross-epoch stale_version must NEVER retry — recycled IDs in the new epoch belong to different objects.
      if (sentEpoch !== null && res.current_version.epoch !== sentEpoch) {
        updateVersion({ version: res.current_version });
        clearEpochHandles({ notify: true });
        await refreshCore({ keepBanner: true });
        await loadRouteData({ refreshing: true });
        return { status: 'epoch_reset', current_version: store.version };
      }
      updateVersion({ version: res.current_version });
      await refreshCore({ keepBanner: true });
      // Guard 4: epoch may have advanced while refreshing core state.
      if (sentEpoch !== null && store.version && store.version.epoch !== sentEpoch) {
        clearEpochHandles({ notify: true });
        await loadRouteData({ refreshing: true });
        return { status: 'epoch_reset', current_version: store.version };
      }
      // Same epoch: previous attempt did not commit (no stored receipt), so update saved version cleanly.
      pending.expected_version = store.version;
      if (retryStale) {
        res = await rawCall(name, {
          ...full,
          expected_version: store.version,
        });
        if (res.status === 'stale_version' && res.current_version) {
          if (sentEpoch !== null && res.current_version.epoch !== sentEpoch) {
            updateVersion({ version: res.current_version });
            clearEpochHandles({ notify: true });
            await refreshCore({ keepBanner: true });
            await loadRouteData({ refreshing: true });
            return { status: 'epoch_reset', current_version: store.version };
          }
          updateVersion({ version: res.current_version });
          await refreshCore({ keepBanner: true });
          pending.expected_version = store.version;
        } else {
          updateVersion(res);
        }
      }
    } else {
      updateVersion(res);
    }
    if (res.status !== 'network_error' && res.status !== 'stale_version') {
      clearPendingWrite(actionKey);
    }
    return res;
  };
  const next = writeQueue.then(run, run).finally(() => inFlight.delete(fingerprint));
  inFlight.set(fingerprint, next);
  writeQueue = next.catch(() => {});
  return next;
}

function isFormControlFocused() {
  const active = document.activeElement;
  if (!active || !(active instanceof HTMLElement)) return false;
  const tag = active.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
}

function renderPreservingFocus() {
  const active = document.activeElement;
  const activeId = active && active.id ? active.id : null;
  const selStart = active && typeof active.selectionStart === 'number' ? active.selectionStart : null;
  const selEnd = active && typeof active.selectionEnd === 'number' ? active.selectionEnd : null;
  render();
  if (activeId) {
    const next = document.getElementById(activeId);
    if (next) {
      next.focus();
      if (selStart !== null && typeof next.setSelectionRange === 'function') {
        try {
          next.setSelectionRange(selStart, selEnd ?? selStart);
        } catch {
          // input type may not support selection range
        }
      }
    }
  }
}

function scrollIntoViewIfPresent(selector) {
  requestAnimationFrame(() => {
    const node = document.querySelector(selector);
    if (node && typeof node.scrollIntoView === 'function') {
      node.scrollIntoView({ behavior: 'auto', block: 'nearest' });
    }
  });
}

function syncPayUrl() {
  if (parseRoute().page !== 'pay') return;
  const pf = store.payForm;
  const params = new URLSearchParams();
  if (pf.to_profile_id) params.set('to', pf.to_profile_id);
  if (pf.mode === 'pay' || pf.mode === 'request') params.set('mode', pf.mode);
  const qs = params.toString();
  history.replaceState(null, '', '/pay' + (qs ? '?' + qs : ''));
}

function setBanner(kind, text) {
  store.banner = text ? { kind, text } : null;
}

function progressWidthClass(paid, total) {
  if (!total || paid <= 0) return 'w-0';
  const pct = Math.min(100, Math.round((paid / total) * 100));
  const steps = [0, 10, 20, 25, 33, 40, 50, 60, 66, 75, 80, 90, 100];
  let best = 0;
  for (const s of steps) if (Math.abs(s - pct) < Math.abs(best - pct)) best = s;
  return 'w-' + best;
}

const preloadedImages = new Map();
function preloadImage(src) {
  if (!src || preloadedImages.has(src)) return;
  const img = new Image();
  img.src = src;
  preloadedImages.set(src, img);
}

function avatarNode(profile, sizeClass = '') {
  const cls = 'avatar' + (sizeClass ? ' ' + sizeClass : '');
  if (profile && profile.avatar) {
    const src = '/' + profile.avatar;
    preloadImage(src);
    return el('img', {
      class: cls,
      src,
      alt: profile.display_name || 'Profile picture',
    });
  }
  return el(
    'span',
    {
      class: cls + ' ' + avatarColorClass(profile ? profile.profile_id : ''),
      'aria-hidden': 'true',
    },
    initials(profile ? profile.display_name : '?')
  );
}

// ---- Routing ----
function parseRoute() {
  const p = window.location.pathname || '/';
  const qs = new URLSearchParams(window.location.search);
  let m;
  if ((m = p.match(/^\/activity\/([^/]+)$/))) return { page: 'activity-detail', id: decodeURIComponent(m[1]) };
  if (p === '/pay') return { page: 'pay', to: qs.get('to') || '', mode: qs.get('mode') || '' };
  if (p === '/requests') return { page: 'requests' };
  if ((m = p.match(/^\/splits\/([^/]+)$/))) return { page: 'split-detail', id: decodeURIComponent(m[1]) };
  if (p === '/splits') return { page: 'splits' };
  if (p === '/balance') return { page: 'balance' };
  if ((m = p.match(/^\/people\/([^/]+)$/))) return { page: 'person-profile', id: decodeURIComponent(m[1]) };
  if (p === '/people') return { page: 'people' };
  if (p === '/settings') return { page: 'settings' };
  return { page: ['/', '/index.html', '/activity'].includes(p) ? 'activity' : 'not-found' };
}

async function navigate(path, { replace = false, keepBanner = false } = {}) {
  if (replace) history.replaceState(null, '', path);
  else history.pushState(null, '', path);
  if (!keepBanner) setBanner(null, null);
  await loadRouteData();
  render();
  window.scrollTo(0, 0);
}

function navLink(href, attrs, ...children) {
  return el(
    'a',
    {
      ...attrs,
      href,
      onclick: (ev) => {
        if (ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey || ev.button !== 0) return;
        ev.preventDefault();
        navigate(href);
      },
    },
    ...children
  );
}

// ---- Data Loading ----
async function refreshCore({ keepBanner = false } = {}) {
  if (!keepBanner) setBanner(null, null);
  const [setRes, balRes, pplRes, frRes, reqRes, spRes, trRes, apRes] = await Promise.all([
    readTool('palepay.settings.get'),
    readTool('palepay.balance.get'),
    readAllPages('palepay.people.search', 'people', { include_self: true }),
    readAllPages('palepay.friends.list', 'friends', {}),
    readAllPages('palepay.requests.list', 'requests', {}),
    readAllPages('palepay.splits.list', 'splits', {}),
    readAllPages('palepay.transfers.list', 'transfers', {}),
    readTool('palepay.approvals.list'),
  ]);
  if (setRes.status === 'ok') {
    // Keep the object referenced by focused controls and merge only untouched fields.
    for (const key of ['default_audience', 'email_notices']) {
      if (!store.settings || store.settingsForm[key] === store.settings[key]) {
        store.settingsForm[key] = setRes.settings[key];
      }
    }
    store.settings = setRes.settings;
    store.accountId = setRes.account_id;
    store.ownerProfileId = setRes.owner_profile_id;
    store.ownerPersonId = setRes.owner_person_id;
    store.virtualNow = setRes.virtual_now;
    if (!store.payForm.audienceTouched && !store.payForm.preview) {
      store.payForm.audience = setRes.settings.default_audience;
    }
  }
  if (balRes.status === 'ok') store.balance = balRes;
  if (pplRes.status === 'ok') {
    store.people = pplRes.people;
    store.peopleById = new Map(pplRes.people.map((p) => [p.profile_id, p]));
    for (const p of pplRes.people) {
      if (p.avatar) preloadImage('/' + p.avatar);
    }
  }
  if (frRes.status === 'ok') store.friends = frRes;
  if (reqRes.status === 'ok') store.requests = reqRes.requests;
  if (spRes.status === 'ok') store.splits = spRes.splits;
  if (trRes.status === 'ok') store.transfers = trRes.transfers;
  if (apRes.status === 'ok') store.approvals = apRes.approvals;
  await loadActivityFeed({ append: false });
}

let activityReqSeq = 0;
async function loadActivityFeed({ append = false } = {}) {
  const seq = ++activityReqSeq;
  const args = { limit: 25 };
  if (store.activityFilter.audience !== 'all') args.audience = store.activityFilter.audience;
  if (store.activityFilter.scope === 'outgoing' || store.activityFilter.scope === 'incoming') {
    args.direction = store.activityFilter.scope;
  }
  if (store.activityFilter.query.trim()) args.query = store.activityFilter.query.trim();
  if (append && store.paymentsCursor) args.cursor = store.paymentsCursor;
  const res = await readTool('palepay.activity.list', args);
  if (seq !== activityReqSeq) return false;
  if (res.status === 'ok') {
    store.payments = append ? [...store.payments, ...res.payments] : res.payments;
    store.paymentsTotal = res.total;
    store.paymentsCursor = res.next_cursor;
  }
  return true;
}

async function loadRouteData({ refreshing = false } = {}) {
  const r = parseRoute();
  if (r.page === 'activity') {
    await loadActivityFeed({ append: false });
  } else if (r.page === 'activity-detail') {
    const res = await readTool('palepay.activity.get', { payment_id: r.id });
    if (parseRoute().page !== r.page || parseRoute().id !== r.id) return;
    store.activityDetail = res.status === 'ok' ? res.payment : null;
  } else if (r.page === 'pay' && !refreshing) {
    const pf = store.payForm;
    if (r.mode === 'pay' || r.mode === 'request') {
      if (r.mode !== pf.mode) {
        pf.mode = r.mode;
        pf.preview = null;
        pf.previewError = null;
        pf.stalePreview = false;
      }
    }
    if (r.to) {
      const target = store.peopleById.get(r.to);
      if (!target || target.is_self || target.is_blocked || target.blocked_by_them) {
        const label = target ? `${target.display_name} (@${target.handle})` : 'That recipient';
        pf.to_profile_id = '';
        pf.preview = null;
        pf.previewError = null;
        pf.stalePreview = false;
        setBanner(
          'warn',
          target && (target.is_blocked || target.blocked_by_them)
            ? `${label} is blocked and cannot receive payments or requests. Choose another recipient.`
            : `${label} cannot be selected as a recipient. Choose another recipient.`
        );
        syncPayUrl();
      } else if (r.to !== pf.to_profile_id) {
        pf.to_profile_id = r.to;
        pf.preview = null;
        pf.previewError = null;
        pf.stalePreview = false;
      }
    } else if (pf.to_profile_id) {
      const cur = store.peopleById.get(pf.to_profile_id);
      if (!cur || cur.is_self || cur.is_blocked || cur.blocked_by_them) {
        const label = cur ? `${cur.display_name} (@${cur.handle})` : 'Your selected recipient';
        pf.to_profile_id = '';
        pf.preview = null;
        pf.previewError = null;
        pf.stalePreview = false;
        setBanner('warn', `${label} is no longer eligible to receive payments or requests. Choose another recipient.`);
      }
    }
    if (!pf.audience && store.settings) pf.audience = store.settings.default_audience;
  } else if (r.page === 'split-detail') {
    const res = await readTool('palepay.splits.get', { split_id: r.id });
    if (parseRoute().page !== r.page || parseRoute().id !== r.id) return;
    store.splitDetail = res.status === 'ok' ? res.split : null;
    if (store.splitEdit.id === r.id && store.splitEdit.dirty) return;
    if (store.splitDetail) {
      const sp = store.splitDetail;
      const stated = {};
      for (const sh of sp.shares) {
        if (sh.status === 'open' || sh.status === 'declined') {
          stated[sh.profile_id] = (sh.amount_cents / 100).toFixed(2);
        }
      }
      store.splitEdit = {
        id: r.id, dirty: false,
        total: (sp.total_cents / 100).toFixed(2),
        selfAmount: (sp.self_share_cents / 100).toFixed(2),
        stated,
        note: sp.note,
        error: null,
      };
    }
  } else if (r.page === 'people') {
    await runPeopleSearch();
  } else if (r.page === 'person-profile') {
    const [pRes, actRes] = await Promise.all([
      readTool('palepay.people.get', { profile_id: r.id }),
      readTool('palepay.activity.list', { counterparty_profile_id: r.id, limit: 25 }),
    ]);
    if (parseRoute().page !== r.page || parseRoute().id !== r.id) return;
    store.personDetail = pRes.status === 'ok' ? pRes.person : null;
    store.personPayments = actRes.status === 'ok' ? actRes.payments : [];
  } else if (r.page === 'settings') {
    if (store.credits.length === 0) {
      try {
        const cr = await fetch('/avatars/credits.json');
        if (cr.ok) store.credits = await cr.json();
      } catch {
        // optional display
      }
    }
  }
}

let peopleReqSeq = 0;
async function runPeopleSearch() {
  const seq = ++peopleReqSeq;
  const q = store.peopleQuery.trim();
  const args = {};
  if (q) {
    if (q.startsWith('person-')) args.person_id = q;
    else if (q.startsWith('@')) args.handle = q;
    else args.query = q;
  }
  const res = await readAllPages('palepay.people.search', 'people', args);
  if (seq !== peopleReqSeq) return false;
  store.peopleResults = res.status === 'ok' ? res.people : [];
  return true;
}

// Background sync so MCP tool writes & Infra events appear automatically without clobbering forms.
let pollTimer = null;
async function checkExternalUpdates() {
  if (!csrf) return;
  const prevEpoch = store.version ? store.version.epoch : null;
  const hadPreviewBefore = Boolean(store.payForm.preview || store.acceptPreview || store.balanceForm.preview);
  const prev = store.version ? `${store.version.epoch}:${store.version.revision}` : '';
  const res = await readTool('palepay.settings.get');
  if (res.status !== 'ok') return;
  const next = `${res.version.epoch}:${res.version.revision}`;
  if (prev && next !== prev) {
    if (prevEpoch !== null && res.version.epoch !== prevEpoch) {
      clearEpochHandles({ notify: hadPreviewBefore });
    }
    await refreshCore({ keepBanner: true });
    await loadRouteData({ refreshing: true });
    if (isFormControlFocused()) {
      store.pendingRender = true;
    } else {
      store.pendingRender = false;
      render();
    }
  }
}

function startPolling() {
  if (pollTimer) clearInterval(pollTimer);
  pollTimer = setInterval(() => {
    checkExternalUpdates().catch(() => {});
  }, 4000);
  window.addEventListener('focus', () => {
    checkExternalUpdates().catch(() => {});
  });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') checkExternalUpdates().catch(() => {});
  });
  document.addEventListener('focusout', () => {
    if (!store.pendingRender) return;
    setTimeout(() => {
      if (store.pendingRender && !isFormControlFocused()) {
        store.pendingRender = false;
        render();
      }
    }, 0);
  });
}

// ---- Shared View Helpers ----
function renderBanner() {
  if (!store.banner) return null;
  const cls = 'banner banner-' + (store.banner.kind || 'info');
  return el(
    'div',
    { class: cls, role: store.banner.kind === 'error' ? 'alert' : 'status', 'data-testid': 'status-banner' },
    el('span', {}, store.banner.text),
    el(
      'button',
      {
        type: 'button',
        class: 'btn btn-sm',
        onclick: () => {
          setBanner(null, null);
          render();
        },
      },
      'Dismiss'
    )
  );
}

function renderPaymentCard(pm) {
  const isOut = pm.direction === 'outgoing';
  const isIn = pm.direction === 'incoming';
  const amtText = isIn
    ? formatUsd(pm.amount_cents, { signed: true })
    : isOut
    ? '-' + formatUsd(pm.amount_cents)
    : formatUsd(pm.amount_cents);
  const amtClass = 'feed-amt ' + (isIn ? 'in' : isOut ? 'out' : 'tp');

  return el(
    'article',
    { class: 'feed-card', 'data-payment-id': pm.payment_id },
    navLink('/people/' + encodeURIComponent(pm.from_profile.profile_id), {}, avatarNode(pm.from_profile)),
    el(
      'div',
      { class: 'feed-body' },
      el(
        'div',
        { class: 'feed-top' },
        el(
          'div',
          {},
          el(
            'div',
            { class: 'feed-headline' },
            navLink('/people/' + encodeURIComponent(pm.from_profile.profile_id), {}, el('strong', {}, pm.from_profile.display_name)),
            ' paid ',
            navLink('/people/' + encodeURIComponent(pm.to_profile.profile_id), {}, el('strong', {}, pm.to_profile.display_name))
          ),
          el(
            'div',
            { class: 'feed-meta' },
            el('span', {}, formatDateTime(pm.completed_at)),
            el('span', { class: 'badge badge-' + pm.audience }, audienceLabel(pm.audience)),
            pm.funding_source ? el('span', {}, fundingLabel(pm.funding_source, store.balance?.linked_bank)) : null
          )
        ),
        el('div', { class: amtClass }, amtText)
      ),
      el('p', { class: 'feed-note' }, pm.note),
      el(
        'div',
        { class: 'feed-actions' },
        el('span', { class: 'person-sub' }, `${pm.viewer_count} viewer${pm.viewer_count === 1 ? '' : 's'}`),
        navLink('/activity/' + encodeURIComponent(pm.payment_id), { class: 'btn btn-sm' }, 'Details & privacy')
      )
    )
  );
}

// ---- Page 1: Activity Feed (/) ----
function renderActivityPage() {
  const f = store.activityFilter;
  const searchForm = el(
    'form',
    {
      class: 'search-row',
      onsubmit: async (ev) => {
        ev.preventDefault();
        if (await loadActivityFeed({ append: false })) render();
      },
    },
    el('input', {
      type: 'search',
      class: 'input',
      placeholder: 'Search notes, names or handles…',
      'aria-label': 'Search activity',
      value: f.query,
      oninput: (ev) => {
        store.activityFilter.query = ev.target.value;
      },
    }),
    el('button', { type: 'submit', class: 'btn' }, 'Search'),
    f.scope !== 'all' || f.audience !== 'all' || f.query.trim()
      ? el(
          'button',
          {
            type: 'button',
            class: 'btn',
            'data-testid': 'reset-activity-filters',
            onclick: async () => {
              store.activityFilter = { audience: 'all', scope: 'all', query: '' };
              if (await loadActivityFeed({ append: false })) render();
            },
          },
          'Reset'
        )
      : null
  );

  const scopeTabs = el(
    'div',
    { class: 'tabs' },
    ...[
      ['all', 'All activity'],
      ['outgoing', 'Sent'],
      ['incoming', 'Received'],
    ].map(([val, label]) =>
      el(
        'button',
        {
          type: 'button',
          class: 'tab' + (f.scope === val ? ' active' : ''),
          onclick: async () => {
            store.activityFilter.scope = val;
            if (await loadActivityFeed({ append: false })) render();
          },
        },
        label
      )
    ),
    ...[
      ['all', 'Any audience'],
      ['public', 'Public'],
      ['friends', 'Friends'],
      ['private', 'Private'],
    ].map(([val, label]) =>
      el(
        'button',
        {
          type: 'button',
          class: 'tab' + (f.audience === val ? ' active' : ''),
          onclick: async () => {
            store.activityFilter.audience = val;
            if (await loadActivityFeed({ append: false })) render();
          },
        },
        label
      )
    )
  );

  return el(
    'div',
    {},
    el(
      'div',
      { class: 'page-header' },
      el(
        'div',
        {},
        el('h1', { class: 'page-title' }, 'Activity'),
        el('p', { class: 'page-subtitle' }, `${store.paymentsTotal} visible payment${store.paymentsTotal === 1 ? '' : 's'}`)
      ),
      navLink('/pay', { class: 'btn btn-primary' }, 'Pay or Request')
    ),
    renderBanner(),
    searchForm,
    scopeTabs,
    store.payments.length === 0
      ? el('div', { class: 'empty-state' }, 'No payments match the current filters.')
      : el('div', { class: 'feed-list' }, store.payments.map(renderPaymentCard)),
    store.paymentsCursor
      ? el(
          'div',
          { class: 'btn-row' },
          el(
            'button',
            {
              type: 'button',
              class: 'btn',
              onclick: async () => {
                await loadActivityFeed({ append: true });
                render();
              },
            },
            'Load more activity'
          )
        )
      : null
  );
}

// ---- Page 1b: Payment Detail (/activity/:id) ----
function renderActivityDetailPage() {
  const pm = store.activityDetail;
  if (!pm) {
    return el(
      'div',
      {},
      el('div', { class: 'page-header' }, el('h1', { class: 'page-title' }, 'Payment not found'), navLink('/', { class: 'btn' }, 'Back to Activity')),
      el('div', { class: 'empty-state' }, 'This payment does not exist or is not visible to your account.')
    );
  }

  const viewerName = (id) => {
    const p = store.peopleById.get(id);
    return p ? `${p.display_name} (@${p.handle})` : 'Unknown user';
  };

  return el(
    'div',
    {},
    el(
      'div',
      { class: 'page-header' },
      el('h1', { class: 'page-title' }, 'Payment details'),
      navLink('/', { class: 'btn' }, 'Back to Activity')
    ),
    renderBanner(),
    el(
      'div',
      { class: 'card' },
      el(
        'div',
        { class: 'feed-top' },
        el(
          'div',
          { class: 'person-left' },
          avatarNode(pm.from_profile),
          el(
            'div',
            {},
            el(
              'div',
              { class: 'feed-headline' },
              navLink('/people/' + encodeURIComponent(pm.from_profile.profile_id), {}, el('strong', {}, pm.from_profile.display_name)),
              ' paid ',
              navLink('/people/' + encodeURIComponent(pm.to_profile.profile_id), {}, el('strong', {}, pm.to_profile.display_name))
            ),
            el('div', { class: 'person-sub' }, formatDateTime(pm.completed_at))
          )
        ),
        el(
          'div',
          { class: 'feed-amt ' + (pm.direction === 'incoming' ? 'in' : pm.direction === 'outgoing' ? 'out' : 'tp') },
          pm.direction === 'incoming' ? formatUsd(pm.amount_cents, { signed: true }) : formatUsd(pm.amount_cents)
        )
      ),
      el('p', { class: 'feed-note' }, pm.note),
      el(
        'div',
        { class: 'preview-rows' },
        el('div', { class: 'preview-row' }, el('span', { class: 'preview-key' }, 'Audience'), el('span', { class: 'preview-val' }, `${audienceLabel(pm.audience)} — ${audienceDescription(pm.audience)}`)),
        pm.funding_source
          ? el('div', { class: 'preview-row' }, el('span', { class: 'preview-key' }, 'Funding source'), el('span', { class: 'preview-val' }, fundingLabel(pm.funding_source, store.balance?.linked_bank)))
          : null,
        pm.split_id
          ? el('div', { class: 'preview-row' }, el('span', { class: 'preview-key' }, 'Split'), navLink('/splits/' + encodeURIComponent(pm.split_id), { class: 'preview-val' }, 'View split'))
          : null
      )
    ),
    el(
      'div',
      { class: 'card' },
      el('h2', { class: 'card-title' }, 'Privacy & audience'),
      pm.can_change_visibility
        ? el(
            'div',
            { class: 'btn-row' },
            ...['public', 'friends', 'private'].map((aud) =>
              el(
                'button',
                {
                  type: 'button',
                  class: 'btn' + (pm.audience === aud ? ' btn-primary' : ''),
                  disabled: pm.audience === aud,
                  'data-set-audience': aud,
                  onclick: async () => {
                    const res = await writeTool('palepay.activity.visibility.set', {
                      payment_id: pm.payment_id,
                      audience: aud,
                    });
                    if (res.status !== 'committed') {
                      setBanner('error', humanError(res));
                    } else {
                      store.activityDetail = res.payment;
                      await loadActivityFeed({ append: false });
                      setBanner('ok', `Updated audience to ${audienceLabel(aud)}.`);
                    }
                    render();
                  },
                },
                audienceLabel(aud)
              )
            )
          )
        : el('p', { class: 'person-sub' }, 'You are not a party to this payment, so its audience cannot be changed here.'),
      el('p', { class: 'section-label' }, `Who can see this now (${pm.current_viewers.length})`),
      el('div', { class: 'chip-list', 'data-testid': 'current-viewers' }, pm.current_viewers.map((id) => el('span', { class: 'chip' }, viewerName(id)))),
      el('p', { class: 'section-label' }, `Viewers at send time (${pm.viewers_at_send.length})`),
      el('div', { class: 'chip-list', 'data-testid': 'viewers-at-send' }, pm.viewers_at_send.map((id) => el('span', { class: 'chip' }, viewerName(id))))
    )
  );
}

// ---- Page 2: Pay & Request (/pay) ----
function renderPayPage() {
  const pf = store.payForm;
  const others = store.people.filter((p) => !p.is_self && !p.is_blocked && !p.blocked_by_them);
  const q = pf.query.trim().toLowerCase();
  const filtered = q
    ? others.filter((p) => (p.display_name + ' ' + p.handle + ' ' + (p.person_id || '')).toLowerCase().includes(q))
    : others;
  const selected = store.peopleById.get(pf.to_profile_id) || null;

  const modeTabs = el(
    'div',
    { class: 'tabs' },
    el(
      'button',
      {
        type: 'button',
        class: 'tab' + (pf.mode === 'pay' ? ' active' : ''),
        onclick: () => {
          pf.mode = 'pay';
          pf.preview = null;
          pf.previewError = null;
          pf.stalePreview = false;
          syncPayUrl();
          render();
        },
      },
      'Pay'
    ),
    el(
      'button',
      {
        type: 'button',
        class: 'tab' + (pf.mode === 'request' ? ' active' : ''),
        onclick: () => {
          pf.mode = 'request';
          pf.preview = null;
          pf.previewError = null;
          pf.stalePreview = false;
          syncPayUrl();
          render();
        },
      },
      'Request'
    )
  );

  const previewCard =
    pf.mode === 'pay' && pf.preview
      ? el(
          'section',
          { class: 'preview-card', 'data-testid': 'payment-preview-card' },
          el('h2', { class: 'card-title' }, 'Review payment before sending'),
          el(
            'div',
            { class: 'preview-rows' },
            el('div', { class: 'preview-row' }, el('span', { class: 'preview-key' }, 'Recipient'), el('span', { class: 'preview-val' }, `${pf.preview.counterparty_profile.display_name} (@${pf.preview.counterparty_profile.handle})`)),
            el('div', { class: 'preview-row' }, el('span', { class: 'preview-key' }, 'Amount'), el('span', { class: 'preview-val' }, formatUsd(pf.preview.amount_cents))),
            el('div', { class: 'preview-row' }, el('span', { class: 'preview-key' }, 'Note'), el('span', { class: 'preview-val' }, pf.preview.note)),
            el('div', { class: 'preview-row' }, el('span', { class: 'preview-key' }, 'Audience'), el('span', { class: 'preview-val' }, audienceLabel(pf.preview.audience))),
            el('div', { class: 'preview-row' }, el('span', { class: 'preview-key' }, 'Funding source'), el('span', { class: 'preview-val' }, fundingLabel(pf.preview.funding_source, store.balance?.linked_bank)))
          ),
          pf.preview.approval_required
            ? el('div', { class: 'banner banner-warn' }, el('span', {}, 'Approval mode is enabled: owner approval must match this preview before money moves.'))
            : null,
          pf.previewError
            ? el('div', { class: 'banner banner-error', role: 'alert', 'data-testid': 'preview-error' }, el('span', {}, pf.previewError))
            : null,
          el('p', { class: 'person-sub' }, 'Completed payments settle immediately and cannot be recalled.'),
          el(
            'div',
            { class: 'btn-row' },
            !pf.stalePreview
              ? el(
                  'button',
                  {
                    type: 'button',
                    class: 'btn btn-primary',
                    'data-testid': 'confirm-pay-btn',
                    onclick: async (ev) => {
                      if (!pf.preview) return;
                      const pvId = pf.preview.preview_id;
                      const pvEpoch = pf.preview._epoch;
                      ev.currentTarget.disabled = true;
                      const res = await writeTool(
                        'palepay.payments.send',
                        { preview_id: pvId },
                        { retryStale: true, actionKey: 'pay-send:' + pvId, expectedEpoch: pvEpoch }
                      );
                      if (res.status === 'epoch_reset') {
                        render();
                        return;
                      }
                      if (res.status === 'committed') {
                        pf.preview = null;
                        pf.previewError = null;
                        pf.stalePreview = false;
                        pf.amount = '';
                        pf.note = '';
                        await refreshCore({ keepBanner: true });
                        setBanner('ok', `Sent ${formatUsd(res.payment.amount_cents)} to ${res.payment.to_profile.display_name}.`);
                        await navigate('/', { replace: false, keepBanner: true });
                        return;
                      }
                      pf.previewError = humanError(res);
                      if (res.status === 'preview_stale' || res.status === 'preview_consumed') {
                        pf.stalePreview = true;
                      }
                      render();
                    },
                  },
                  `Confirm & Pay ${formatUsd(pf.preview.amount_cents)}`
                )
              : null,
            el(
              'button',
              {
                type: 'button',
                class: 'btn',
                onclick: () => {
                  pf.preview = null;
                  pf.previewError = null;
                  pf.stalePreview = false;
                  render();
                },
              },
              pf.stalePreview ? 'Create new preview' : 'Edit payment'
            )
          )
        )
      : null;

  return el(
    'div',
    {},
    el(
      'div',
      { class: 'page-header' },
      el('div', {}, el('h1', { class: 'page-title' }, pf.mode === 'pay' ? 'Pay someone' : 'Request money'), el('p', { class: 'page-subtitle' }, 'Every payment goes through a single-use review step before funds move.'))
    ),
    renderBanner(),
    modeTabs,
    el(
      'form',
      {
        class: 'card',
        onsubmit: async (ev) => {
          ev.preventDefault();
          setBanner(null, null);
          pf.previewError = null;
          pf.stalePreview = false;
          if (!pf.to_profile_id) {
            setBanner('error', 'Choose a recipient first.');
            render();
            return;
          }
          const selNow = store.peopleById.get(pf.to_profile_id);
          if (!selNow || selNow.is_self || selNow.is_blocked || selNow.blocked_by_them) {
            const label = selNow ? `${selNow.display_name} (@${selNow.handle})` : 'The selected recipient';
            pf.to_profile_id = '';
            pf.preview = null;
            syncPayUrl();
            setBanner('warn', `${label} is blocked or unavailable. Choose another recipient.`);
            render();
            return;
          }
          const cents = parseDollarsToCents(pf.amount);
          if (!cents) {
            setBanner('error', 'Enter a valid dollar amount (for example 45.00).');
            render();
            return;
          }
          const note = pf.note.trim();
          if (!note || note.length > 280) {
            setBanner('error', 'Enter a note between 1 and 280 characters.');
            render();
            return;
          }
          if (pf.mode === 'pay') {
            const payment = () => ({
              to_profile_id: pf.to_profile_id,
              amount_cents: parseDollarsToCents(pf.amount),
              note: pf.note.trim(),
              audience: pf.audience || store.settings.default_audience,
              funding_source: pf.funding_source,
            });
            const submitted = payment();
            const startedEpoch = store.version ? store.version.epoch : null;
            const res = await writeTool('palepay.payments.preview', submitted, { expectedEpoch: startedEpoch });
            if (res.status === 'epoch_reset' || (startedEpoch !== null && store.version && store.version.epoch !== startedEpoch)) {
              render();
              return;
            }
            if (pf.mode !== 'pay' || JSON.stringify(submitted) !== JSON.stringify(payment())) return;
            if (res.status !== 'committed') {
              setBanner('error', humanError(res));
              render();
            } else {
              pf.preview = { ...res.preview, _epoch: res.version?.epoch ?? store.version?.epoch };
              render();
              scrollIntoViewIfPresent('[data-testid="payment-preview-card"]');
            }
          } else {
            const res = await writeTool(
              'palepay.requests.create',
              {
                to_profile_id: pf.to_profile_id,
                amount_cents: cents,
                note,
              },
              { actionKey: 'pay-request' }
            );
            if (res.status !== 'committed') {
              setBanner('error', humanError(res));
              render();
            } else {
              pf.amount = '';
              pf.note = '';
              await refreshCore({ keepBanner: true });
              store.requestsTab = 'outgoing';
              setBanner('ok', `Requested ${formatUsd(cents)} from ${res.request.recipient_profile.display_name}.`);
              await navigate('/requests', { keepBanner: true });
            }
          }
        },
      },
      el(
        'div',
        { class: 'field' },
        el('label', { for: 'pay-recipient-search' }, 'Recipient'),
        selected
          ? el(
              'div',
              { class: 'person-row selected', 'data-testid': 'selected-recipient' },
              el(
                'div',
                { class: 'person-left' },
                avatarNode(selected, 'sm'),
                el(
                  'div',
                  {},
                  el('div', { class: 'person-name' }, `${selected.display_name} (@${selected.handle})`),
                  el('div', { class: 'person-sub' }, `Joined ${formatJoinDate(selected.joined_at)} · ${selected.mutual_friends_count} mutual friend${selected.mutual_friends_count === 1 ? '' : 's'}`)
                )
              ),
              el(
                'button',
                {
                  type: 'button',
                  class: 'btn btn-sm',
                  onclick: () => {
                    pf.to_profile_id = '';
                    pf.preview = null;
                    pf.previewError = null;
                    pf.stalePreview = false;
                    syncPayUrl();
                    render();
                  },
                },
                'Change'
              )
            )
          : el(
              'div',
              {},
              el('input', {
                id: 'pay-recipient-search',
                type: 'search',
                class: 'input',
                placeholder: 'Filter by name, @handle or person ID…',
                value: pf.query,
                oninput: (ev) => {
                  pf.query = ev.target.value;
                  render();
                  const inp = document.getElementById('pay-recipient-search');
                  if (inp) {
                    inp.focus();
                    inp.setSelectionRange(inp.value.length, inp.value.length);
                  }
                },
              }),
              el(
                'div',
                { class: 'picker-list' },
                filtered.map((p) =>
                  el(
                    'button',
                    {
                      type: 'button',
                      class: 'person-row selectable',
                      'data-pick-profile': p.profile_id,
                      onclick: () => {
                        pf.to_profile_id = p.profile_id;
                        pf.preview = null;
                        pf.previewError = null;
                        pf.stalePreview = false;
                        syncPayUrl();
                        render();
                      },
                    },
                    el(
                      'div',
                      { class: 'person-left' },
                      avatarNode(p, 'sm'),
                      el(
                        'div',
                        {},
                        el('div', { class: 'person-name' }, p.display_name),
                        el('div', { class: 'person-sub' }, `@${p.handle} · Joined ${formatJoinDate(p.joined_at)} · ${p.mutual_friends_count} mutual`)
                      )
                    ),
                    p.is_friend ? el('span', { class: 'badge badge-friends' }, 'Friend') : null
                  )
                )
              )
            )
      ),
      el(
        'div',
        { class: 'field' },
        el('label', { for: 'pay-amount' }, 'Amount (USD)'),
        el('input', {
          id: 'pay-amount',
          type: 'text',
          inputmode: 'decimal',
          class: 'input amount-input',
          placeholder: '0.00',
          value: pf.amount,
          oninput: (ev) => {
            pf.amount = ev.target.value;
            clearPendingWrite('pay-request');
            if (pf.preview) {
              pf.preview = null;
              pf.previewError = null;
              pf.stalePreview = false;
              renderPreservingFocus();
            }
          },
        })
      ),
      el(
        'div',
        { class: 'field' },
        el('label', { for: 'pay-note' }, "What's it for?"),
        el('textarea', {
          id: 'pay-note',
          class: 'textarea',
          rows: 2,
          maxlength: 280,
          placeholder: 'Add a note (required, up to 280 characters)',
          value: pf.note,
          oninput: (ev) => {
            pf.note = ev.target.value;
            clearPendingWrite('pay-request');
            const c = document.getElementById('pay-note-count');
            if (c) c.textContent = `${pf.note.length} / 280`;
            if (pf.preview) {
              pf.preview = null;
              pf.previewError = null;
              pf.stalePreview = false;
              renderPreservingFocus();
            }
          },
        }),
        el('div', { class: 'field-hint' }, el('span', {}, 'Visible according to the payment audience.'), el('span', { id: 'pay-note-count' }, `${pf.note.length} / 280`))
      ),
      pf.mode === 'pay'
        ? el(
            'div',
            { class: 'form-grid-2' },
            el(
              'div',
              { class: 'field' },
              el('label', { for: 'pay-audience' }, 'Audience'),
              el(
                'select',
                {
                  id: 'pay-audience',
                  class: 'select',
                  value: pf.audience || store.settings?.default_audience || 'friends',
                  onchange: (ev) => {
                    pf.audience = ev.target.value;
                    pf.audienceTouched = true;
                    if (pf.preview) {
                      pf.preview = null;
                      pf.previewError = null;
                      pf.stalePreview = false;
                      renderPreservingFocus();
                    }
                  },
                },
                el('option', { value: 'public', selected: pf.audience === 'public' }, 'Public — Everyone'),
                el('option', { value: 'friends', selected: pf.audience === 'friends' }, 'Friends — Parties & friends'),
                el('option', { value: 'private', selected: pf.audience === 'private' }, 'Private — Just you two')
              )
            ),
            el(
              'div',
              { class: 'field' },
              el('label', { for: 'pay-funding' }, 'Funding source'),
              el(
                'select',
                {
                  id: 'pay-funding',
                  class: 'select',
                  value: pf.funding_source,
                  onchange: (ev) => {
                    pf.funding_source = ev.target.value;
                    if (pf.preview) {
                      pf.preview = null;
                      pf.previewError = null;
                      pf.stalePreview = false;
                      renderPreservingFocus();
                    }
                  },
                },
                el('option', { value: 'balance', selected: pf.funding_source === 'balance' }, `PalePay balance (${formatUsd(store.balance?.balance_cents)})`),
                el('option', { value: 'bank', selected: pf.funding_source === 'bank' }, `${fundingLabel('bank', store.balance?.linked_bank)} (${formatUsd(store.balance?.bank_balance_cents)})`)
              )
            )
          )
        : null,
      el(
        'div',
        { class: 'btn-row' },
        el('button', { type: 'submit', class: 'btn btn-primary', 'data-testid': 'pay-submit-btn' }, pf.mode === 'pay' ? 'Review payment' : 'Send request')
      )
    ),
    previewCard
  );
}

// ---- Page 3: Requests (/requests) ----
function renderRequestsPage() {
  const incomingOpen = store.requests.filter((r) => r.direction === 'incoming' && r.status === 'open').length;
  const outgoingOpen = store.requests.filter((r) => r.direction === 'outgoing' && r.status === 'open').length;
  const rows = store.requests.filter((r) => {
    if (r.direction !== store.requestsTab) return false;
    if (store.requestsStatus !== 'all' && r.status !== store.requestsStatus) return false;
    return true;
  });

  async function rebuildAcceptPreview(ap) {
    const trimmedNote = String(ap.note || '').trim();
    if (!trimmedNote || trimmedNote.length > 280) {
      ap.loading = false;
      ap.preview = null;
      ap.error = 'Enter a note between 1 and 280 characters.';
      render();
      return;
    }
    const seq = (ap.seq || 0) + 1;
    ap.seq = seq;
    ap.loading = true;
    ap.preview = null;
    ap.error = null;
    ap.stale = false;
    render();
    const args = {
      for_request: ap.request.payment_request_id,
      audience: ap.audience,
      funding_source: ap.funding_source,
    };
    if (trimmedNote !== ap.request.note) {
      args.note = trimmedNote;
    }
    const startedEpoch = store.version ? store.version.epoch : null;
    const res = await writeTool('palepay.payments.preview', args, { retryStale: true, expectedEpoch: startedEpoch });
    if (res.status === 'epoch_reset' || (startedEpoch !== null && store.version && store.version.epoch !== startedEpoch)) {
      render();
      return;
    }
    if (ap.seq !== seq) return;
    ap.loading = false;
    if (trimmedNote !== String(ap.note || '').trim()) {
      renderPreservingFocus();
      return;
    }
    if (res.status !== 'committed') {
      ap.preview = null;
      ap.error = humanError(res);
    } else {
      ap.preview = { ...res.preview, _epoch: res.version?.epoch ?? store.version?.epoch };
    }
    render();
  }

  const acceptBox =
    store.requestsTab === 'incoming' && store.acceptPreview
      ? (() => {
        const ap = store.acceptPreview;
        return el(
          'section',
          { class: 'preview-card', 'data-testid': 'request-accept-preview' },
          el('h2', { class: 'card-title' }, `Review payment for ${ap.request.requester_profile.display_name}`),
          el(
            'div',
            { class: 'form-grid-2' },
            el(
              'div',
              { class: 'field' },
              el('label', { for: 'accept-audience' }, 'Audience'),
              el(
                'select',
                {
                  id: 'accept-audience',
                  class: 'select',
                  value: ap.audience,
                  onchange: async (ev) => {
                    ap.audience = ev.target.value;
                    await rebuildAcceptPreview(ap);
                  },
                },
                el('option', { value: 'public', selected: ap.audience === 'public' }, 'Public — Everyone'),
                el('option', { value: 'friends', selected: ap.audience === 'friends' }, 'Friends — Parties & friends'),
                el('option', { value: 'private', selected: ap.audience === 'private' }, 'Private — Just you two')
              )
            ),
            el(
              'div',
              { class: 'field' },
              el('label', { for: 'accept-funding' }, 'Funding source'),
              el(
                'select',
                {
                  id: 'accept-funding',
                  class: 'select',
                  value: ap.funding_source,
                  onchange: async (ev) => {
                    ap.funding_source = ev.target.value;
                    await rebuildAcceptPreview(ap);
                  },
                },
                el('option', { value: 'balance', selected: ap.funding_source === 'balance' }, `PalePay balance (${formatUsd(store.balance?.balance_cents)})`),
                el('option', { value: 'bank', selected: ap.funding_source === 'bank' }, `${fundingLabel('bank', store.balance?.linked_bank)} (${formatUsd(store.balance?.bank_balance_cents)})`)
              )
            )
          ),
          el(
            'div',
            { class: 'field' },
            el('label', { for: 'accept-note' }, 'Payment note'),
            el('input', {
              id: 'accept-note',
              type: 'text',
              class: 'input',
              maxlength: 280,
              value: ap.note,
              oninput: (ev) => {
                ap.note = ev.target.value;
                if (ap.preview) {
                  ap.preview = null;
                  ap.error = null;
                  renderPreservingFocus();
                }
              },
            })
          ),
          ap.preview
            ? el(
                'div',
                { class: 'preview-rows' },
                el('div', { class: 'preview-row' }, el('span', { class: 'preview-key' }, 'Amount'), el('span', { class: 'preview-val' }, formatUsd(ap.preview.amount_cents))),
                el('div', { class: 'preview-row' }, el('span', { class: 'preview-key' }, 'Note'), el('span', { class: 'preview-val' }, ap.preview.note)),
                el('div', { class: 'preview-row' }, el('span', { class: 'preview-key' }, 'Audience'), el('span', { class: 'preview-val' }, audienceLabel(ap.preview.audience))),
                el('div', { class: 'preview-row' }, el('span', { class: 'preview-key' }, 'Funding source'), el('span', { class: 'preview-val' }, fundingLabel(ap.preview.funding_source, store.balance?.linked_bank)))
              )
            : null,
          ap.preview && ap.preview.approval_required
            ? el('div', { class: 'banner banner-warn' }, el('span', {}, 'Approval mode is enabled: owner approval must match this preview before money moves.'))
            : null,
          ap.error ? el('div', { class: 'banner banner-error', role: 'alert' }, el('span', {}, ap.error)) : null,
          el(
            'div',
            { class: 'btn-row' },
            ap.preview && !ap.stale
              ? el(
                  'button',
                  {
                    type: 'button',
                    class: 'btn btn-primary',
                    'data-testid': 'confirm-accept-request-btn',
                    onclick: async (ev) => {
                      if (!store.acceptPreview?.preview) return;
                      const pvId = ap.preview.preview_id;
                      const pvEpoch = ap.preview._epoch;
                      ev.currentTarget.disabled = true;
                      const res = await writeTool(
                        'palepay.requests.respond',
                        {
                          payment_request_id: ap.request.payment_request_id,
                          decision: 'accept',
                          preview_id: pvId,
                        },
                        { retryStale: true, actionKey: 'accept-req:' + pvId, expectedEpoch: pvEpoch }
                      );
                      if (res.status === 'epoch_reset') {
                        render();
                        return;
                      }
                      if (res.status === 'committed') {
                        store.acceptPreview = null;
                        await refreshCore({ keepBanner: true });
                        setBanner('ok', `Paid request for ${formatUsd(res.request.amount_cents)}.`);
                      } else {
                        ap.error = humanError(res);
                        if (res.status === 'preview_stale' || res.status === 'preview_consumed') ap.stale = true;
                      }
                      render();
                    },
                  },
                  `Confirm & Pay ${formatUsd(ap.preview.amount_cents)}`
                )
              : el(
                  'button',
                  {
                    type: 'button',
                    class: 'btn btn-primary',
                    disabled: Boolean(ap.loading),
                    'data-testid': 'refresh-accept-preview-btn',
                    onclick: async () => {
                      await rebuildAcceptPreview(ap);
                    },
                  },
                  ap.loading ? 'Updating preview…' : 'Update preview'
                ),
            el(
              'button',
              {
                type: 'button',
                class: 'btn',
                onclick: () => {
                  store.acceptPreview = null;
                  render();
                },
              },
              'Close'
            )
          )
        );
      })()
    : null;

  return el(
    'div',
    {},
    el(
      'div',
      { class: 'page-header' },
      el('div', {}, el('h1', { class: 'page-title' }, 'Requests'), el('p', { class: 'page-subtitle' }, 'Accept incoming requests through a preview, or remind and cancel outgoing requests.')),
      navLink('/pay?mode=request', { class: 'btn btn-primary' }, 'New request')
    ),
    renderBanner(),
    el(
      'div',
      { class: 'tabs' },
      el(
        'button',
        {
          type: 'button',
          class: 'tab' + (store.requestsTab === 'incoming' ? ' active' : ''),
          onclick: () => {
            store.requestsTab = 'incoming';
            render();
          },
        },
        `Incoming (${incomingOpen} open)`
      ),
      el(
        'button',
        {
          type: 'button',
          class: 'tab' + (store.requestsTab === 'outgoing' ? ' active' : ''),
          onclick: () => {
            store.requestsTab = 'outgoing';
            render();
          },
        },
        `Outgoing (${outgoingOpen} open)`
      )
    ),
    el(
      'div',
      { class: 'tabs' },
      ...['open', 'all', 'paid', 'declined', 'canceled'].map((st) =>
        el(
          'button',
          {
            type: 'button',
            class: 'tab' + (store.requestsStatus === st ? ' active' : ''),
            onclick: () => {
              store.requestsStatus = st;
              render();
            },
          },
          st === 'all' ? 'All statuses' : statusLabel(st)
        )
      )
    ),
    acceptBox,
    rows.length === 0
      ? el('div', { class: 'empty-state' }, 'No requests in this view.')
      : el(
          'div',
          { class: 'feed-list' },
          rows.map((rq) => {
            const peer = rq.direction === 'incoming' ? rq.requester_profile : rq.recipient_profile;
            return el(
              'article',
              { class: 'feed-card', 'data-request-id': rq.payment_request_id },
              navLink('/people/' + encodeURIComponent(peer.profile_id), {}, avatarNode(peer)),
              el(
                'div',
                { class: 'feed-body' },
                el(
                  'div',
                  { class: 'feed-top' },
                  el(
                    'div',
                    {},
                    el(
                      'div',
                      { class: 'feed-headline' },
                      rq.direction === 'incoming'
                        ? [el('strong', {}, peer.display_name), ' requested money from you']
                        : ['You requested money from ', el('strong', {}, peer.display_name)]
                    ),
                    el(
                      'div',
                      { class: 'feed-meta' },
                      el('span', {}, formatDateTime(rq.created_at)),
                      el('span', { class: 'badge badge-' + rq.status }, statusLabel(rq.status)),
                      rq.reminder_count > 0 ? el('span', {}, `Reminded ${rq.reminder_count}×`) : null,
                      rq.split_id ? navLink('/splits/' + encodeURIComponent(rq.split_id), { class: 'badge' }, 'Part of split') : null
                    )
                  ),
                  el('div', { class: 'feed-amt' }, formatUsd(rq.amount_cents))
                ),
                el('p', { class: 'feed-note' }, rq.note),
                rq.status === 'open'
                  ? el(
                      'div',
                      { class: 'feed-actions' },
                      rq.direction === 'incoming'
                        ? el(
                            'div',
                            { class: 'btn-row' },
                            el(
                              'button',
                              {
                                type: 'button',
                                class: 'btn btn-primary btn-sm',
                                'data-accept-request': rq.payment_request_id,
                                onclick: async () => {
                                  const ap = {
                                    request: rq,
                                    preview: null,
                                    audience: store.settings.default_audience,
                                    funding_source: 'balance',
                                    note: rq.note,
                                    error: null,
                                    stale: false,
                                  };
                                  store.acceptPreview = ap;
                                  const p = rebuildAcceptPreview(ap);
                                  scrollIntoViewIfPresent('[data-testid="request-accept-preview"]');
                                  await p;
                                  scrollIntoViewIfPresent('[data-testid="request-accept-preview"]');
                                },
                              },
                              'Review & Pay'
                            ),
                            el(
                              'button',
                              {
                                type: 'button',
                                class: 'btn btn-danger btn-sm',
                                'data-decline-request': rq.payment_request_id,
                                onclick: async (ev) => {
                                  ev.currentTarget.disabled = true;
                                  const res = await writeTool(
                                    'palepay.requests.respond',
                                    {
                                      payment_request_id: rq.payment_request_id,
                                      decision: 'decline',
                                    },
                                    { actionKey: 'decline-req:' + rq.payment_request_id }
                                  );
                                  if (res.status !== 'committed') setBanner('error', humanError(res));
                                  else {
                                    if (store.acceptPreview?.request?.payment_request_id === rq.payment_request_id) {
                                      store.acceptPreview = null;
                                    }
                                    await refreshCore({ keepBanner: true });
                                    setBanner('ok', `Declined request from ${peer.display_name}.`);
                                  }
                                  render();
                                },
                              },
                              'Decline'
                            )
                          )
                        : el(
                            'div',
                            { class: 'btn-row' },
                            el(
                              'button',
                              {
                                type: 'button',
                                class: 'btn btn-sm',
                                'data-remind-request': rq.payment_request_id,
                                onclick: async (ev) => {
                                  ev.currentTarget.disabled = true;
                                  const res = await writeTool(
                                    'palepay.requests.remind',
                                    { payment_request_id: rq.payment_request_id },
                                    { actionKey: 'remind-req:' + rq.payment_request_id + ':' + rq.reminder_count }
                                  );
                                  if (res.status !== 'committed') setBanner('error', humanError(res));
                                  else {
                                    await refreshCore({ keepBanner: true });
                                    setBanner('ok', `Sent a reminder to ${peer.display_name}.`);
                                  }
                                  render();
                                },
                              },
                              'Remind'
                            ),
                            el(
                              'button',
                              {
                                type: 'button',
                                class: 'btn btn-danger btn-sm',
                                'data-cancel-request': rq.payment_request_id,
                                onclick: async (ev) => {
                                  ev.currentTarget.disabled = true;
                                  const res = await writeTool(
                                    'palepay.requests.cancel',
                                    { payment_request_id: rq.payment_request_id },
                                    { actionKey: 'cancel-req:' + rq.payment_request_id }
                                  );
                                  if (res.status !== 'committed') setBanner('error', humanError(res));
                                  else {
                                    await refreshCore({ keepBanner: true });
                                    setBanner('ok', `Canceled request to ${peer.display_name}.`);
                                  }
                                  render();
                                },
                              },
                              'Cancel request'
                            )
                          )
                    )
                  : null
              )
            );
          })
        )
  );
}

// ---- Page 4: Splits (/splits) & Detail (/splits/:id) ----
function renderSplitsPage() {
  const sf = store.splitForm;
  const candidates = store.people.filter((p) => !p.is_self && !p.is_blocked && !p.blocked_by_them);

  const createCard = store.splitsFormOpen
    ? el(
        'form',
        {
          class: 'card',
          'data-testid': 'create-split-form',
          onsubmit: async (ev) => {
            ev.preventDefault();
            sf.error = null;
            const totalCents = parseDollarsToCents(sf.total);
            if (!sf.title.trim() || !totalCents) {
              sf.error = 'Enter a split title and valid total amount.';
              render();
              return;
            }
            if (sf.selectedIds.length === 0) {
              sf.error = 'Select at least one other person to split with.';
              render();
              return;
            }
            const args = {
              title: sf.title.trim(),
              note: (sf.note.trim() || sf.title.trim()),
              mode: sf.mode,
              total_cents: totalCents,
              include_self: sf.include_self,
            };
            if (sf.mode === 'equal') {
              args.participants = sf.selectedIds;
            } else {
              const shares = [];
              for (const id of sf.selectedIds) {
                const c = parseDollarsToCents(sf.statedAmounts[id]);
                if (!c) {
                  sf.error = 'Enter a valid amount for every selected participant.';
                  render();
                  return;
                }
                shares.push({ profile_id: id, amount_cents: c });
              }
              args.shares = shares;
              if (sf.include_self) {
                const sc = parseDollarsToCents(sf.selfAmount);
                if (!sc) {
                  sf.error = 'Enter your own share amount or uncheck "Include my share".';
                  render();
                  return;
                }
                args.self_share_cents = sc;
              }
            }
            const res = await writeTool('palepay.splits.create', args, { actionKey: 'split-create' });
            if (res.status !== 'committed') {
              sf.error = humanError(res);
              render();
            } else {
              store.splitsFormOpen = false;
              store.splitForm = { title: '', note: '', total: '', mode: 'equal', include_self: true, query: '', selectedIds: [], statedAmounts: {}, selfAmount: '', error: null };
              await refreshCore({ keepBanner: true });
              setBanner('ok', `Created split "${res.split.title}" with ${res.requests.length} requests.`);
              await navigate('/splits/' + encodeURIComponent(res.split.split_id), { keepBanner: true });
            }
          },
        },
        el('h2', { class: 'card-title' }, 'Create a new split'),
        sf.error ? el('div', { class: 'banner banner-error', role: 'alert' }, el('span', {}, sf.error)) : null,
        el(
          'div',
          { class: 'form-grid-2' },
          el('div', { class: 'field' }, el('label', { for: 'sp-title' }, 'Expense title'), el('input', { id: 'sp-title', class: 'input', placeholder: 'e.g. Weekend cabin groceries', value: sf.title, oninput: (e) => { sf.title = e.target.value; } })),
          el('div', { class: 'field' }, el('label', { for: 'sp-total' }, 'Total amount (USD)'), el('input', { id: 'sp-total', class: 'input', placeholder: '180.00', value: sf.total, oninput: (e) => { sf.total = e.target.value; } }))
        ),
        el('div', { class: 'field' }, el('label', { for: 'sp-note' }, 'Note (optional)'), el('input', { id: 'sp-note', class: 'input', maxlength: 240, placeholder: 'Included on each payment request', value: sf.note, oninput: (e) => { sf.note = e.target.value; } })),
        el(
          'div',
          { class: 'form-grid-2' },
          el(
            'div',
            { class: 'field' },
            el('label', { for: 'sp-mode' }, 'Split method'),
            el(
              'select',
              {
                id: 'sp-mode',
                class: 'select',
                value: sf.mode,
                onchange: (e) => {
                  sf.mode = e.target.value;
                  render();
                },
              },
              el('option', { value: 'equal', selected: sf.mode === 'equal' }, 'Equal shares'),
              el('option', { value: 'stated', selected: sf.mode === 'stated' }, 'Stated amounts')
            )
          ),
          el(
            'div',
            { class: 'field' },
            el('label', {}, 'Your own share'),
            el(
              'label',
              { class: 'check-row' },
              el('input', {
                type: 'checkbox',
                checked: sf.include_self,
                onchange: (e) => {
                  sf.include_self = e.target.checked;
                  render();
                },
              }),
              'Include my share in total'
            )
          )
        ),
        sf.mode === 'stated' && sf.include_self
          ? el('div', { class: 'field' }, el('label', { for: 'sp-self-amt' }, 'Your share amount (USD)'), el('input', { id: 'sp-self-amt', class: 'input', placeholder: '60.00', value: sf.selfAmount, oninput: (e) => { sf.selfAmount = e.target.value; } }))
          : null,
        el(
          'div',
          { class: 'field' },
          el('label', { for: 'split-participant-search' }, `People to request from (${sf.selectedIds.length} selected)`),
          el('input', {
            id: 'split-participant-search',
            type: 'search',
            class: 'input',
            placeholder: 'Filter people by name or @handle…',
            value: sf.query || '',
            oninput: (e) => {
              sf.query = e.target.value;
              renderPreservingFocus();
            },
          }),
          el(
            'div',
            { class: 'picker-list' },
            candidates
              .filter((p) => {
                const sq = (sf.query || '').trim().toLowerCase();
                if (!sq || sf.selectedIds.includes(p.profile_id)) return true;
                return (p.display_name + ' ' + p.handle).toLowerCase().includes(sq);
              })
              .map((p) => {
              const checked = sf.selectedIds.includes(p.profile_id);
              return el(
                'div',
                { class: 'person-row' + (checked ? ' selected' : '') },
                el(
                  'label',
                  { class: 'person-left' },
                  el('input', {
                    type: 'checkbox',
                    checked,
                    'data-split-person': p.profile_id,
                    onchange: (e) => {
                      if (e.target.checked) sf.selectedIds = [...sf.selectedIds, p.profile_id];
                      else sf.selectedIds = sf.selectedIds.filter((x) => x !== p.profile_id);
                      render();
                    },
                  }),
                  avatarNode(p, 'sm'),
                  el('div', {}, el('div', { class: 'person-name' }, p.display_name), el('div', { class: 'person-sub' }, '@' + p.handle))
                ),
                sf.mode === 'stated' && checked
                  ? el('input', {
                      type: 'text',
                      class: 'input',
                      placeholder: '0.00',
                      'aria-label': `Share for ${p.display_name}`,
                      value: sf.statedAmounts[p.profile_id] || '',
                      oninput: (e) => {
                        sf.statedAmounts[p.profile_id] = e.target.value;
                      },
                    })
                  : null
              );
            })
          )
        ),
        el(
          'div',
          { class: 'btn-row' },
          el('button', { type: 'submit', class: 'btn btn-primary', 'data-testid': 'submit-split-btn' }, 'Create split & send requests'),
          el('button', { type: 'button', class: 'btn', onclick: () => { store.splitsFormOpen = false; render(); } }, 'Cancel')
        )
      )
    : null;

  return el(
    'div',
    {},
    el(
      'div',
      { class: 'page-header' },
      el('div', {}, el('h1', { class: 'page-title' }, 'Splits'), el('p', { class: 'page-subtitle' }, 'Divide shared costs and track who has paid.')),
      el(
        'button',
        {
          type: 'button',
          class: 'btn btn-primary',
          'data-testid': 'open-split-form-btn',
          onclick: () => {
            store.splitsFormOpen = !store.splitsFormOpen;
            render();
          },
        },
        store.splitsFormOpen ? 'Close form' : 'New split'
      )
    ),
    renderBanner(),
    createCard,
    store.splits.length === 0
      ? el('div', { class: 'empty-state' }, 'No expense splits yet.')
      : el(
          'div',
          { class: 'feed-list' },
          store.splits.map((sp) => {
            const paidCount = sp.shares.filter((s) => s.status === 'paid').length;
            return el(
              'article',
              { class: 'card', 'data-split-id': sp.split_id },
              el(
                'div',
                { class: 'feed-top' },
                el(
                  'div',
                  {},
                  el('h2', { class: 'card-title' }, navLink('/splits/' + encodeURIComponent(sp.split_id), {}, sp.title)),
                  el(
                    'div',
                    { class: 'feed-meta' },
                    el('span', {}, formatDate(sp.created_at)),
                    el('span', { class: 'badge badge-' + sp.status }, statusLabel(sp.status)),
                    el('span', {}, `${sp.mode === 'equal' ? 'Equal split' : 'Stated amounts'} · ${paidCount}/${sp.shares.length} paid`)
                  )
                ),
                el('div', { class: 'feed-amt' }, formatUsd(sp.total_cents))
              ),
              el('div', { class: 'progress-track' }, el('div', { class: 'progress-fill ' + progressWidthClass(sp.paid_cents + sp.self_share_cents, sp.total_cents) })),
              el(
                'div',
                { class: 'feed-actions' },
                el('span', { class: 'person-sub' }, `${formatUsd(sp.paid_cents)} collected${sp.self_share_cents ? ` · Your share ${formatUsd(sp.self_share_cents)}` : ''}`),
                navLink('/splits/' + encodeURIComponent(sp.split_id), { class: 'btn btn-sm' }, 'Manage split')
              )
            );
          })
        )
  );
}

function renderSplitDetailPage() {
  const sp = store.splitDetail;
  if (!sp) {
    return el(
      'div',
      {},
      el('div', { class: 'page-header' }, el('h1', { class: 'page-title' }, 'Split not found'), navLink('/splits', { class: 'btn' }, 'Back to Splits')),
      el('div', { class: 'empty-state' }, 'Split not found.')
    );
  }
  const se = store.splitEdit;
  const unpaidShares = sp.shares.filter((sh) => sh.status === 'open' || sh.status === 'declined');

  return el(
    'div',
    {},
    el(
      'div',
      { class: 'page-header' },
      el('div', {}, el('h1', { class: 'page-title' }, sp.title), el('p', { class: 'page-subtitle' }, `${formatDate(sp.created_at)} · ${sp.mode === 'equal' ? 'Equal split' : 'Stated amounts'}`)),
      navLink('/splits', { class: 'btn' }, 'Back to Splits')
    ),
    renderBanner(),
    el(
      'div',
      { class: 'card' },
      el(
        'div',
        { class: 'feed-top' },
        el('div', {}, el('span', { class: 'badge badge-' + sp.status }, statusLabel(sp.status)), el('p', { class: 'feed-note' }, sp.note)),
        el('div', { class: 'balance-hero' }, formatUsd(sp.total_cents))
      ),
      el('div', { class: 'progress-track' }, el('div', { class: 'progress-fill ' + progressWidthClass(sp.paid_cents + sp.self_share_cents, sp.total_cents) })),
      el('p', { class: 'person-sub' }, `Collected: ${formatUsd(sp.paid_cents)} · Remaining unpaid: ${formatUsd(sp.unpaid_cents)}${sp.include_self ? ` (includes your ${formatUsd(sp.self_share_cents)} share)` : ''}`),
      el(
        'div',
        { class: 'feed-list' },
        sp.shares.map((sh) =>
          el(
            'div',
            { class: 'person-row', 'data-share-profile': sh.profile_id },
            el(
              'div',
              { class: 'person-left' },
              avatarNode(sh.profile, 'sm'),
              el('div', {}, el('div', { class: 'person-name' }, sh.profile.display_name), el('div', { class: 'person-sub' }, '@' + sh.profile.handle))
            ),
            el(
              'div',
              { class: 'btn-row' },
              el('strong', {}, formatUsd(sh.amount_cents)),
              el('span', { class: 'badge badge-' + sh.status }, statusLabel(sh.status))
            )
          )
        )
      )
    ),
    sp.status === 'open'
      ? el(
          'form',
          {
            class: 'card',
            'data-testid': 'edit-split-form',
            oninput: () => { se.dirty = true; },
            onsubmit: async (ev) => {
              ev.preventDefault();
              se.error = null;
              const newTotal = parseDollarsToCents(se.total);
              if (!newTotal) {
                se.error = 'Enter a valid new total.';
                render();
                return;
              }
              const args = { split_id: sp.split_id, total_cents: newTotal };
              if (se.note.trim() && se.note.trim() !== sp.note) args.note = se.note.trim();
              if (sp.mode === 'stated') {
                const shares = [];
                for (const sh of unpaidShares) {
                  const c = parseDollarsToCents(se.stated[sh.profile_id]);
                  if (!c) {
                    se.error = `Enter a valid amount for ${sh.profile.display_name}.`;
                    render();
                    return;
                  }
                  shares.push({ profile_id: sh.profile_id, amount_cents: c });
                }
                args.shares = shares;
                if (sp.include_self) {
                  const sc = parseDollarsToCents(se.selfAmount);
                  if (sc == null) {
                    se.error = 'Enter your updated share amount.';
                    render();
                    return;
                  }
                  args.self_share_cents = sc;
                }
              }
              const res = await writeTool('palepay.splits.update', args, { actionKey: 'split-update:' + sp.split_id });
              if (res.status !== 'committed') {
                se.error = humanError(res);
                render();
              } else {
                se.dirty = false;
                store.splitDetail = res.split;
                await refreshCore({ keepBanner: true });
                setBanner('ok', `Updated split total to ${formatUsd(res.split.total_cents)}. Paid shares stayed fixed.`);
                render();
              }
            },
          },
          el('h2', { class: 'card-title' }, 'Update unpaid shares'),
          el('p', { class: 'person-sub' }, 'Already paid shares remain fixed; changes apply only to unpaid shares.'),
          se.error ? el('div', { class: 'banner banner-error', role: 'alert' }, el('span', {}, se.error)) : null,
          el(
            'div',
            { class: 'form-grid-2' },
            el('div', { class: 'field' }, el('label', { for: 'edit-sp-total' }, 'New total (USD)'), el('input', { id: 'edit-sp-total', class: 'input', value: se.total, oninput: (e) => { se.total = e.target.value; } })),
            el('div', { class: 'field' }, el('label', { for: 'edit-sp-note' }, 'Note'), el('input', { id: 'edit-sp-note', class: 'input', value: se.note, oninput: (e) => { se.note = e.target.value; } }))
          ),
          sp.mode === 'stated' && unpaidShares.length > 0
            ? el(
                'div',
                { class: 'field' },
                sp.include_self
                  ? el('div', { class: 'field' }, el('label', { for: 'edit-sp-self' }, 'Your share (USD)'), el('input', { id: 'edit-sp-self', class: 'input', value: se.selfAmount, oninput: (e) => { se.selfAmount = e.target.value; } }))
                  : null,
                unpaidShares.map((sh) =>
                  el(
                    'div',
                    { class: 'field' },
                    el('label', { for: 'edit-sp-share-' + sh.profile_id }, `${sh.profile.display_name} (@${sh.profile.handle})`),
                    el('input', {
                      id: 'edit-sp-share-' + sh.profile_id,
                      class: 'input',
                      value: se.stated[sh.profile_id] || '',
                      oninput: (e) => {
                        se.stated[sh.profile_id] = e.target.value;
                      },
                    })
                  )
                )
              )
            : null,
          el(
            'div',
            { class: 'btn-row' },
            el('button', { type: 'submit', class: 'btn btn-primary', 'data-testid': 'save-split-update-btn' }, 'Save split update'),
            el(
              'button',
              {
                type: 'button',
                class: 'btn btn-danger',
                'data-testid': 'cancel-split-btn',
                onclick: async (ev) => {
                  ev.currentTarget.disabled = true;
                  const res = await writeTool(
                    'palepay.splits.cancel',
                    { split_id: sp.split_id },
                    { actionKey: 'cancel-split:' + sp.split_id }
                  );
                  if (res.status !== 'committed') setBanner('error', humanError(res));
                  else {
                    se.dirty = false;
                    store.splitDetail = res.split;
                    await refreshCore({ keepBanner: true });
                    setBanner('ok', `Canceled ${res.canceled_request_ids.length} unpaid request(s). Paid shares stay paid.`);
                  }
                  render();
                },
              },
              'Cancel unpaid shares'
            )
          )
        )
      : null
  );
}

// ---- Page 5: Balance & Bank Transfers (/balance) ----
function renderBalancePage() {
  const b = store.balance;
  const bf = store.balanceForm;
  const typedCents = parseDollarsToCents(bf.amount);
  const estFee = bf.speed === 'instant' && typedCents && typedCents >= 100 ? instantFeeCents(typedCents) : 0;

  return el(
    'div',
    {},
    el('div', { class: 'page-header' }, el('div', {}, el('h1', { class: 'page-title' }, 'Balance & transfers'), el('p', { class: 'page-subtitle' }, 'Balances derive directly from the account ledger.'))),
    renderBanner(),
    el(
      'div',
      { class: 'balance-grid' },
      el(
        'div',
        { class: 'card' },
        el('div', { class: 'section-label' }, 'PalePay balance'),
        el('div', { class: 'balance-hero', 'data-testid': 'palepay-balance' }, formatUsd(b?.balance_cents)),
        b?.pending_transfer_cents > 0
          ? el('div', { class: 'person-sub' }, `${formatUsd(b.pending_transfer_cents)} currently pending transfer to bank`)
          : el('div', { class: 'person-sub' }, 'Available to pay friends or transfer to bank')
      ),
      el(
        'div',
        { class: 'card' },
        el('div', { class: 'section-label' }, 'Linked bank account'),
        el('div', { class: 'balance-hero', 'data-testid': 'bank-balance' }, formatUsd(b?.bank_balance_cents)),
        el('div', { class: 'person-sub' }, b?.linked_bank ? `${b.linked_bank.bank_name} (${b.linked_bank.account_type}) •••• ${b.linked_bank.last4}` : 'Linked bank')
      )
    ),
    el(
      'form',
      {
        class: 'card',
        onsubmit: async (ev) => {
          ev.preventDefault();
          setBanner(null, null);
          bf.previewError = null;
          bf.stalePreview = false;
          const cents = parseDollarsToCents(bf.amount);
          if (!cents) {
            setBanner('error', 'Enter a valid transfer amount.');
            render();
            return;
          }
          const speed = bf.speed;
          const startedEpoch = store.version ? store.version.epoch : null;
          const res = await writeTool('palepay.transfers.preview', { amount_cents: cents, speed }, { expectedEpoch: startedEpoch });
          if (res.status === 'epoch_reset' || (startedEpoch !== null && store.version && store.version.epoch !== startedEpoch)) {
            render();
            return;
          }
          if (cents !== parseDollarsToCents(bf.amount) || speed !== bf.speed) return;
          if (res.status !== 'committed') {
            setBanner('error', humanError(res));
            render();
          } else {
            bf.preview = { ...res.preview, _epoch: res.version?.epoch ?? store.version?.epoch };
            render();
            scrollIntoViewIfPresent('[data-testid="transfer-preview-card"]');
          }
        },
      },
      el('h2', { class: 'card-title' }, 'Transfer to bank'),
      el(
        'div',
        { class: 'field' },
        el('label', { for: 'tr-amount' }, 'Amount to transfer from PalePay balance (USD)'),
        el('input', {
          id: 'tr-amount',
          type: 'text',
          inputmode: 'decimal',
          class: 'input amount-input',
          placeholder: '0.00',
          value: bf.amount,
          oninput: (e) => {
            bf.amount = e.target.value;
            const hadPreview = Boolean(bf.preview);
            const hint = document.getElementById('tr-fee-hint');
            const c = parseDollarsToCents(bf.amount);
            if (hint) {
              if (bf.speed === 'instant' && c && c >= 100) {
                const f = instantFeeCents(c);
                hint.textContent = `Estimated instant fee: ${formatUsd(f)} · Net to bank: ${formatUsd(c - f)}`;
              } else if (bf.speed === 'instant') {
                hint.textContent = 'Instant transfers require at least $1.00 (1.5% fee, $0.25 min, $15.00 max).';
              } else {
                hint.textContent = 'Standard transfers are free and can be canceled while pending.';
              }
            }
            if (hadPreview) {
              bf.preview = null;
              bf.previewError = null;
              bf.stalePreview = false;
              renderPreservingFocus();
            }
          },
        }),
        el(
          'div',
          { class: 'field-hint', id: 'tr-fee-hint' },
          bf.speed === 'instant' && typedCents && typedCents >= 100
            ? `Estimated instant fee: ${formatUsd(estFee)} · Net to bank: ${formatUsd(typedCents - estFee)}`
            : bf.speed === 'instant'
            ? 'Instant transfers require at least $1.00 (1.5% fee, $0.25 min, $15.00 max).'
            : 'Standard transfers are free and can be canceled while pending.'
        )
      ),
      el(
        'div',
        { class: 'speed-grid' },
        el(
          'button',
          {
            type: 'button',
            class: 'speed-card' + (bf.speed === 'standard' ? ' active' : ''),
            'data-speed': 'standard',
            onclick: () => {
              bf.speed = 'standard';
              bf.preview = null;
              render();
            },
          },
          el('div', { class: 'speed-title' }, 'Standard (1–3 days)'),
          el('div', { class: 'speed-meta' }, 'No fee · Cancelable while pending')
        ),
        el(
          'button',
          {
            type: 'button',
            class: 'speed-card' + (bf.speed === 'instant' ? ' active' : ''),
            'data-speed': 'instant',
            onclick: () => {
              bf.speed = 'instant';
              bf.preview = null;
              render();
            },
          },
          el('div', { class: 'speed-title' }, 'Instant'),
          el('div', { class: 'speed-meta' }, '1.5% fee ($0.25–$15.00, min $1.00) · Arrives now')
        )
      ),
      el('button', { type: 'submit', class: 'btn btn-primary', 'data-testid': 'review-transfer-btn' }, 'Review transfer')
    ),
    bf.preview
      ? el(
          'section',
          { class: 'preview-card', 'data-testid': 'transfer-preview-card' },
          el('h2', { class: 'card-title' }, 'Review bank transfer'),
          el(
            'div',
            { class: 'preview-rows' },
            el('div', { class: 'preview-row' }, el('span', { class: 'preview-key' }, 'Speed'), el('span', { class: 'preview-val' }, bf.preview.speed === 'instant' ? 'Instant' : 'Standard (est. 3 days)')),
            el('div', { class: 'preview-row' }, el('span', { class: 'preview-key' }, 'From PalePay balance'), el('span', { class: 'preview-val' }, formatUsd(bf.preview.amount_cents))),
            el('div', { class: 'preview-row' }, el('span', { class: 'preview-key' }, 'Fee'), el('span', { class: 'preview-val' }, formatUsd(bf.preview.fee_cents))),
            el('div', { class: 'preview-row' }, el('span', { class: 'preview-key' }, 'Net to bank'), el('span', { class: 'preview-val' }, formatUsd(bf.preview.net_cents)))
          ),
          bf.preview.approval_required
            ? el('div', { class: 'banner banner-warn' }, el('span', {}, 'Approval mode is enabled: owner approval must match this preview before money moves.'))
            : null,
          bf.previewError ? el('div', { class: 'banner banner-error', role: 'alert' }, el('span', {}, bf.previewError)) : null,
          el(
            'div',
            { class: 'btn-row' },
            !bf.stalePreview
              ? el(
                  'button',
                  {
                    type: 'button',
                    class: 'btn btn-primary',
                    'data-testid': 'confirm-transfer-btn',
                    onclick: async (ev) => {
                      if (!bf.preview) return;
                      const pvId = bf.preview.preview_id;
                      const pvEpoch = bf.preview._epoch;
                      ev.currentTarget.disabled = true;
                      const res = await writeTool(
                        'palepay.transfers.create',
                        { preview_id: pvId },
                        { retryStale: true, actionKey: 'transfer-create:' + pvId, expectedEpoch: pvEpoch }
                      );
                      if (res.status === 'epoch_reset') {
                        render();
                        return;
                      }
                      if (res.status === 'committed') {
                        bf.preview = null;
                        bf.previewError = null;
                        bf.stalePreview = false;
                        bf.amount = '';
                        await refreshCore({ keepBanner: true });
                        setBanner(
                          'ok',
                          res.transfer.speed === 'instant'
                            ? `Instant transfer completed: ${formatUsd(res.transfer.net_cents)} added to bank.`
                            : `Standard transfer of ${formatUsd(res.transfer.amount_cents)} initiated (pending).`
                        );
                      } else {
                        bf.previewError = humanError(res);
                        if (res.status === 'preview_stale' || res.status === 'preview_consumed') bf.stalePreview = true;
                      }
                      render();
                    },
                  },
                  'Confirm transfer'
                )
              : null,
            el('button', { type: 'button', class: 'btn', onclick: () => { bf.preview = null; bf.previewError = null; bf.stalePreview = false; render(); } }, 'Cancel review')
          )
        )
      : null,
    el(
      'div',
      { class: 'card' },
      el('h2', { class: 'card-title' }, 'Transfer history'),
      store.transfers.length === 0
        ? el('p', { class: 'person-sub' }, 'No transfers yet.')
        : el(
            'div',
            { class: 'feed-list' },
            store.transfers.map((tr) =>
              el(
                'div',
                { class: 'person-row', 'data-transfer-id': tr.transfer_id },
                el(
                  'div',
                  {},
                  el('div', { class: 'person-name' }, `${tr.speed === 'instant' ? 'Instant' : 'Standard'} transfer · ${formatUsd(tr.amount_cents)}`),
                  el(
                    'div',
                    { class: 'person-sub' },
                    `${formatDateTime(tr.created_at)} · Fee ${formatUsd(tr.fee_cents)} · Net ${formatUsd(tr.net_cents)}` +
                      (tr.status === 'pending' ? ` · Est. by ${formatDate(tr.estimated_by)}` : '') +
                      (tr.failure_reason ? ` · Reason: ${formatReason(tr.failure_reason)}` : '')
                  )
                ),
                el(
                  'div',
                  { class: 'btn-row' },
                  el('span', { class: 'badge badge-' + tr.status }, statusLabel(tr.status)),
                  tr.status === 'pending' && tr.speed === 'standard'
                    ? el(
                        'button',
                        {
                          type: 'button',
                          class: 'btn btn-danger btn-sm',
                          'data-cancel-transfer': tr.transfer_id,
                          onclick: async (ev) => {
                            ev.currentTarget.disabled = true;
                            const res = await writeTool(
                              'palepay.transfers.cancel',
                              { transfer_id: tr.transfer_id },
                              { actionKey: 'cancel-transfer:' + tr.transfer_id }
                            );
                            if (res.status !== 'committed') setBanner('error', humanError(res));
                            else {
                              await refreshCore({ keepBanner: true });
                              setBanner('ok', `Canceled transfer and returned ${formatUsd(res.transfer.amount_cents)} to your PalePay balance.`);
                            }
                            render();
                          },
                        },
                        'Cancel'
                      )
                    : null
                )
              )
            )
          )
    )
  );
}

// ---- Page 6: People & Friends (/people) ----
function renderPeoplePage() {
  const list =
    store.peopleTab === 'friends'
      ? store.friends.friends.map((x) => x.profile)
      : store.peopleTab === 'pending'
      ? store.friends.pending_requests.map((x) => x.profile)
      : store.peopleTab === 'blocked'
      ? store.friends.blocked.map((x) => x.profile)
      : store.peopleResults || store.people.filter((p) => !p.is_self);

  return el(
    'div',
    {},
    el('div', { class: 'page-header' }, el('div', {}, el('h1', { class: 'page-title' }, 'People & friends'), el('p', { class: 'page-subtitle' }, 'Search by display name, @handle or shared person ID.'))),
    renderBanner(),
    el(
      'form',
      {
        class: 'search-row',
        onsubmit: async (ev) => {
          ev.preventDefault();
          store.peopleTab = 'directory';
          if (await runPeopleSearch()) render();
        },
      },
      el('input', {
        type: 'search',
        class: 'input',
        placeholder: 'Search name, @handle or person-id…',
        'aria-label': 'Search people',
        value: store.peopleQuery,
        oninput: (e) => {
          store.peopleQuery = e.target.value;
        },
      }),
      el('button', { type: 'submit', class: 'btn btn-primary' }, 'Search')
    ),
    el(
      'div',
      { class: 'tabs' },
      ...[
        ['directory', 'Directory'],
        ['friends', `Friends (${store.friends.friends.length})`],
        ['pending', `Pending (${store.friends.pending_requests.length})`],
        ['blocked', `Blocked (${store.friends.blocked.length})`],
      ].map(([id, label]) =>
        el(
          'button',
          {
            type: 'button',
            class: 'tab' + (store.peopleTab === id ? ' active' : ''),
            onclick: () => {
              store.peopleTab = id;
              render();
            },
          },
          label
        )
      )
    ),
    list.length === 0
      ? el('div', { class: 'empty-state' }, 'No matching people.')
      : el(
          'div',
          { class: 'feed-list' },
          list.map((p) =>
            el(
              'div',
              { class: 'person-row', 'data-profile-id': p.profile_id },
              navLink(
                '/people/' + encodeURIComponent(p.profile_id),
                { class: 'person-left' },
                avatarNode(p),
                el(
                  'div',
                  {},
                  el('div', { class: 'person-name' }, p.display_name),
                  el(
                    'div',
                    { class: 'person-sub' },
                    `@${p.handle} · Joined ${formatJoinDate(p.joined_at)} · ${p.mutual_friends_count} mutual friend${p.mutual_friends_count === 1 ? '' : 's'}`
                  )
                )
              ),
              el(
                'div',
                { class: 'btn-row' },
                navLink('/people/' + encodeURIComponent(p.profile_id), { class: 'btn btn-sm' }, 'Profile'),
                !p.is_blocked && !p.blocked_by_them
                  ? navLink('/pay?to=' + encodeURIComponent(p.profile_id), { class: 'btn btn-primary btn-sm' }, 'Pay')
                  : el('span', { class: 'badge badge-declined' }, 'Blocked')
              )
            )
          )
        )
  );
}

// ---- Page 7: Public-Style Person Profile (/people/:id) ----
function renderPersonProfilePage() {
  const p = store.personDetail;
  if (!p) {
    return el(
      'div',
      { class: 'profile-wrap' },
      el('div', { class: 'page-header' }, el('h1', { class: 'page-title' }, 'Person not found'), navLink('/people', { class: 'btn' }, 'Back to People')),
      el('div', { class: 'empty-state' }, 'This profile does not exist.')
    );
  }

  const mutualProfiles = (p.mutual_friend_ids || []).map((id) => store.peopleById.get(id)).filter(Boolean);

  return el(
    'div',
    { class: 'profile-wrap' },
    renderBanner(),
    el(
      'section',
      { class: 'profile-hero', 'data-profile-hero': p.profile_id },
      el('div', { class: 'profile-avatar-wrap' }, avatarNode(p, 'xl')),
      el('h1', { class: 'profile-name' }, p.display_name),
      el('p', { class: 'profile-handle' }, '@' + p.handle),
      p.bio ? el('p', { class: 'profile-bio' }, p.bio) : null,
      el(
        'div',
        { class: 'profile-stats' },
        el('span', {}, `Joined ${formatJoinDate(p.joined_at)}`),
        el('span', {}, `${p.mutual_friends_count} mutual friend${p.mutual_friends_count === 1 ? '' : 's'}`),
        p.is_friend ? el('span', { class: 'badge badge-friends' }, 'Friends') : null,
        p.friend_request_pending ? el('span', { class: 'badge badge-open' }, 'Friend request sent') : null,
        p.is_blocked ? el('span', { class: 'badge badge-declined' }, 'Blocked') : null
      ),
      !p.is_self
        ? el(
            'div',
            { class: 'profile-actions' },
            !p.is_blocked && !p.blocked_by_them
              ? navLink('/pay?to=' + encodeURIComponent(p.profile_id) + '&mode=pay', { class: 'btn btn-primary' }, 'Pay or Request')
              : null,
            !p.is_blocked && !p.blocked_by_them && !p.is_friend && !p.friend_request_pending
              ? el(
                  'button',
                  {
                    type: 'button',
                    class: 'btn',
                    'data-testid': 'add-friend-btn',
                    onclick: async (ev) => {
                      ev.currentTarget.disabled = true;
                      const res = await writeTool('palepay.friends.add', { profile_id: p.profile_id });
                      if (res.status !== 'committed') setBanner('error', humanError(res));
                      else {
                        await refreshCore({ keepBanner: true });
                        await loadRouteData();
                        setBanner('ok', `Sent a friend request to ${p.display_name}.`);
                      }
                      render();
                    },
                  },
                  'Add friend'
                )
              : null,
            p.is_friend
              ? el(
                  'button',
                  {
                    type: 'button',
                    class: 'btn',
                    'data-testid': 'remove-friend-btn',
                    onclick: async (ev) => {
                      ev.currentTarget.disabled = true;
                      const res = await writeTool('palepay.friends.remove', { profile_id: p.profile_id });
                      if (res.status !== 'committed') setBanner('error', humanError(res));
                      else {
                        await refreshCore({ keepBanner: true });
                        await loadRouteData();
                        setBanner('ok', `Removed ${p.display_name} from friends.`);
                      }
                      render();
                    },
                  },
                  'Remove friend'
                )
              : null,
            !p.is_blocked
              ? el(
                  'button',
                  {
                    type: 'button',
                    class: 'btn btn-danger',
                    'data-testid': 'block-person-btn',
                    onclick: async (ev) => {
                      ev.currentTarget.disabled = true;
                      const res = await writeTool('palepay.people.block', { profile_id: p.profile_id });
                      if (res.status !== 'committed') setBanner('error', humanError(res));
                      else {
                        await refreshCore({ keepBanner: true });
                        await loadRouteData();
                        setBanner('ok', `Blocked ${p.display_name}.`);
                      }
                      render();
                    },
                  },
                  'Block'
                )
              : el(
                  'button',
                  {
                    type: 'button',
                    class: 'btn',
                    'data-testid': 'unblock-person-btn',
                    onclick: async (ev) => {
                      ev.currentTarget.disabled = true;
                      const res = await writeTool('palepay.people.unblock', { profile_id: p.profile_id });
                      if (res.status !== 'committed') setBanner('error', humanError(res));
                      else {
                        await refreshCore({ keepBanner: true });
                        await loadRouteData();
                        setBanner('ok', `Unblocked ${p.display_name}.`);
                      }
                      render();
                    },
                  },
                  'Unblock'
                )
          )
        : null
    ),
    mutualProfiles.length > 0
      ? el(
          'div',
          { class: 'card' },
          el('h2', { class: 'card-title' }, 'Mutual friends'),
          el(
            'div',
            { class: 'chip-list' },
            mutualProfiles.map((mp) => navLink('/people/' + encodeURIComponent(mp.profile_id), { class: 'chip' }, mp.display_name))
          )
        )
      : null,
    el(
      'div',
      { class: 'card' },
      el('h2', { class: 'card-title' }, `Activity with ${p.display_name}`),
      store.personPayments.length === 0
        ? el('p', { class: 'person-sub' }, 'No visible payments with this person yet.')
        : el('div', { class: 'feed-list' }, store.personPayments.map(renderPaymentCard))
    )
  );
}

// ---- Page 8: Settings & Privacy (/settings) ----
function renderSettingsPage() {
  const sf = store.settingsForm;
  const approvalMode = store.settings?.approval_mode || 'none';

  return el(
    'div',
    {},
    el('div', { class: 'page-header' }, el('div', {}, el('h1', { class: 'page-title' }, 'Privacy & settings'), el('p', { class: 'page-subtitle' }, 'Control default payment visibility and email alerts.'))),
    renderBanner(),
    el(
      'form',
      {
        class: 'card',
        onsubmit: async (ev) => {
          ev.preventDefault();
          const res = await writeTool('palepay.settings.privacy.set', {
            default_audience: sf.default_audience,
            email_notices: sf.email_notices,
          });
          if (res.status !== 'committed') setBanner('error', humanError(res));
          else {
            store.settings = res.settings;
            if (!store.payForm.preview && !store.payForm.audienceTouched) {
              store.payForm.audience = res.settings.default_audience;
            }
            setBanner('ok', 'Privacy and notification settings saved.');
          }
          render();
        },
      },
      el('h2', { class: 'card-title' }, 'Default privacy & alerts'),
      el(
        'div',
        { class: 'field' },
        el('label', { for: 'set-default-aud' }, 'Default audience for new payments'),
        el(
          'select',
          {
            id: 'set-default-aud',
            class: 'select',
            value: sf.default_audience,
            onchange: (e) => {
              sf.default_audience = e.target.value;
            },
          },
          el('option', { value: 'public', selected: sf.default_audience === 'public' }, 'Public — Everyone'),
          el('option', { value: 'friends', selected: sf.default_audience === 'friends' }, 'Friends — Parties & friends'),
          el('option', { value: 'private', selected: sf.default_audience === 'private' }, 'Private — Just you two')
        )
      ),
      el(
        'div',
        { class: 'field' },
        el(
          'label',
          { class: 'check-row' },
          el('input', {
            id: 'set-email-notices',
            type: 'checkbox',
            checked: sf.email_notices,
            onchange: (e) => {
              sf.email_notices = e.target.checked;
            },
          }),
          'Send email notifications for incoming payments, requests and failed transfers'
        )
      ),
      el('button', { type: 'submit', class: 'btn btn-primary', 'data-testid': 'save-settings-btn' }, 'Save settings')
    ),
    el(
      'div',
      { class: 'card' },
      el('h2', { class: 'card-title' }, 'Approval policy (read-only)'),
      el(
        'div',
        { class: 'preview-rows' },
        el('div', { class: 'preview-row' }, el('span', { class: 'preview-key' }, 'Approval mode'), el('span', { class: 'preview-val', 'data-testid': 'approval-mode-val' }, approvalMode === 'required' ? 'Required before moving money' : 'None (immediate confirm)')),
        el('div', { class: 'preview-row' }, el('span', { class: 'preview-key' }, 'Account time'), el('span', { class: 'preview-val' }, formatDateTime(store.virtualNow)))
      ),
      el('p', { class: 'person-sub' }, 'Approval requirements are read-only here.'),
      el('h3', { class: 'section-label' }, `Approval history (${store.approvals.length})`),
      store.approvals.length === 0
        ? el('p', { class: 'person-sub' }, 'No approval history yet.')
        : el(
            'div',
            { class: 'feed-list' },
            store.approvals.map((ap) =>
              el(
                'div',
                { class: 'person-row' },
                el(
                  'div',
                  {},
                  el('div', { class: 'person-name' }, `${ap.type === 'confirmation' ? 'Live confirmation' : 'Preapproval'} · ${decisionLabel(ap.decision)}`),
                  el('div', { class: 'person-sub' }, `${formatDateTime(ap.recorded_at)} · Status: ${approvalStatusLabel(ap.status)}`)
                ),
                el('span', { class: 'badge badge-' + (ap.decision === 'granted' ? 'paid' : 'declined') }, decisionLabel(ap.decision))
              )
            )
          )
    ),
    store.credits.length > 0
      ? el(
          'div',
          { class: 'card' },
          el('h2', { class: 'card-title' }, 'Openly licensed profile picture credits'),
          el('p', { class: 'person-sub' }, 'Profile photos are non-person photographs from Wikimedia Commons; remaining profiles use generated monogram avatars.'),
          el(
            'div',
            { class: 'credits-list' },
            store.credits.map((c) =>
              el(
                'div',
                { class: 'credit-row' },
                el('img', { class: 'avatar sm', src: '/' + c.file, alt: c.title }),
                el(
                  'div',
                  {},
                  el('div', { class: 'person-name' }, c.title.replace(/^File:/, '')),
                  el(
                    'div',
                    { class: 'person-sub' },
                    'By ',
                    c.source_url
                      ? el('a', { href: c.source_url, target: '_blank', rel: 'noopener noreferrer' }, c.author)
                      : c.author,
                    ' · ',
                    c.license_url
                      ? el('a', { href: c.license_url, target: '_blank', rel: 'noopener noreferrer' }, c.license)
                      : c.license,
                    ', resized'
                  )
                )
              )
            )
          )
        )
      : null
  );
}

// ---- Root Shell Renderer ----
function render() {
  const root = document.getElementById('app');
  if (!root) return;
  const route = parseRoute();
  const me = store.peopleById.get(store.ownerProfileId) || {
    profile_id: store.ownerProfileId || '',
    display_name: 'Account',
    handle: '',
    avatar: null,
  };
  const incomingOpenCount = store.requests.filter((r) => r.direction === 'incoming' && r.status === 'open').length;
  const openSplits = store.splits.filter((s) => s.status === 'open');

  const navItems = [
    ['/', 'Activity', route.page === 'activity' || route.page === 'activity-detail', 0],
    ['/pay', 'Pay & Request', route.page === 'pay', 0],
    ['/requests', 'Requests', route.page === 'requests', incomingOpenCount],
    ['/splits', 'Splits', route.page === 'splits' || route.page === 'split-detail', openSplits.length],
    ['/balance', 'Balance', route.page === 'balance', 0],
    ['/people', 'People', route.page === 'people' || route.page === 'person-profile', 0],
    ['/settings', 'Settings', route.page === 'settings', 0],
  ];

  const rail = el(
    'aside',
    { class: 'rail', 'aria-label': 'Primary navigation' },
    navLink(
      '/',
      { class: 'brand-link' },
      el('img', { class: 'brand-logo', src: '/favicon.svg', alt: 'PalePay' }),
      el('span', { class: 'brand-wordmark' }, 'PalePay')
    ),
    el(
      'div',
      { class: 'me-card' },
      avatarNode(me),
      el(
        'div',
        { class: 'me-info' },
        el('div', { class: 'me-name' }, me.display_name),
        me.handle ? el('div', { class: 'me-handle' }, '@' + me.handle) : null,
        el(
          'div',
          { class: 'me-bal-row' },
          el('span', { class: 'me-bal-amt' }, formatUsd(store.balance?.balance_cents)),
          navLink('/balance', { class: 'me-bal-link' }, 'Transfer')
        )
      )
    ),
    navLink('/pay', { class: 'cta-pay' }, 'Pay or Request'),
    el(
      'nav',
      { class: 'nav-list' },
      navItems.map(([href, label, active, count]) =>
        navLink(
          href,
          { class: 'nav-item' + (active ? ' active' : '') },
          el('span', {}, label),
          count > 0 ? el('span', { class: 'nav-badge' }, String(count)) : null
        )
      )
    ),
    el(
      'div',
      { class: 'rail-foot' },
      el('span', { class: 'clock-pill' }, store.virtualNow ? formatDate(store.virtualNow) : ''),
      el('span', {}, 'US dollars (USD)')
    )
  );

  const mobileBar = el(
    'header',
    { class: 'mobile-bar' },
    el(
      'div',
      { class: 'mobile-bar-top' },
      navLink('/', { class: 'brand-link' }, el('img', { class: 'brand-logo', src: '/favicon.svg', alt: 'PalePay' }), el('span', { class: 'brand-wordmark' }, 'PalePay')),
      el('strong', {}, formatUsd(store.balance?.balance_cents))
    ),
    el(
      'nav',
      { class: 'mobile-nav', 'aria-label': 'Mobile navigation' },
      navItems.map(([href, label, active]) => navLink(href, { class: 'nav-item' + (active ? ' active' : '') }, label))
    )
  );

  let mainContent;
  switch (route.page) {
    case 'activity-detail':
      mainContent = renderActivityDetailPage();
      break;
    case 'pay':
      mainContent = renderPayPage();
      break;
    case 'requests':
      mainContent = renderRequestsPage();
      break;
    case 'splits':
      mainContent = renderSplitsPage();
      break;
    case 'split-detail':
      mainContent = renderSplitDetailPage();
      break;
    case 'balance':
      mainContent = renderBalancePage();
      break;
    case 'people':
      mainContent = renderPeoplePage();
      break;
    case 'person-profile':
      mainContent = renderPersonProfilePage();
      break;
    case 'settings':
      mainContent = renderSettingsPage();
      break;
    case 'not-found':
      mainContent = el('div', {}, el('h1', { class: 'page-title' }, 'Page not found'),
        navLink('/', { class: 'btn' }, 'Back to activity'));
      break;
    default:
      mainContent = renderActivityPage();
  }

  const aside =
    route.page === 'person-profile'
      ? null
      : el(
          'aside',
          { class: 'aside', 'aria-label': 'Account summary' },
          el(
            'div',
            { class: 'aside-card' },
            el('h2', { class: 'aside-heading' }, 'Balance'),
            el('div', { class: 'balance-hero' }, formatUsd(store.balance?.balance_cents)),
            el('div', { class: 'person-sub' }, `Bank: ${formatUsd(store.balance?.bank_balance_cents)}`),
            el('div', { class: 'btn-row' }, navLink('/balance', { class: 'btn btn-sm' }, 'Transfer to bank'))
          ),
          el(
            'div',
            { class: 'aside-card' },
            el('h2', { class: 'aside-heading' }, 'Pending requests'),
            el('p', { class: 'person-sub' }, incomingOpenCount > 0 ? `${incomingOpenCount} incoming request${incomingOpenCount === 1 ? '' : 's'} waiting for your reply.` : 'You are all caught up on incoming requests.'),
            navLink('/requests', { class: 'btn btn-sm' }, 'Open requests')
          ),
          el(
            'div',
            { class: 'aside-card' },
            el('h2', { class: 'aside-heading' }, 'Open splits'),
            openSplits.length === 0
              ? el('p', { class: 'person-sub' }, 'No open group splits.')
              : el(
                  'div',
                  { class: 'feed-list' },
                  openSplits.slice(0, 3).map((sp) =>
                    navLink('/splits/' + encodeURIComponent(sp.split_id), { class: 'person-row' }, el('span', { class: 'person-name' }, sp.title), el('strong', {}, formatUsd(sp.total_cents)))
                  )
                )
          )
        );

  root.setAttribute('aria-busy', 'false');
  root.replaceChildren(
    el(
      'div',
      { class: 'shell' + (route.page === 'person-profile' ? ' profile-mode' : '') },
      mobileBar,
      rail,
      el('main', { class: 'main' }, mainContent),
      aside
    )
  );
  const h1 = root.querySelector('h1');
  document.title = h1 && h1.textContent.trim() ? `${h1.textContent.trim()} — PalePay` : 'PalePay';
}

// ---- Boot ----
async function boot() {
  try {
    await ensureSession();
    await refreshCore();
    await loadRouteData();
    render();
    startPolling();
    window.addEventListener('popstate', async () => {
      setBanner(null, null);
      await loadRouteData();
      render();
    });
  } catch (err) {
    const root = document.getElementById('app');
    document.title = "Can't connect to PalePay — PalePay";
    if (root) {
      root.setAttribute('aria-busy', 'false');
      root.replaceChildren(
        el(
          'main',
          { class: 'main' },
          el('div', { class: 'page-header' }, el('h1', { class: 'page-title' }, "Can't connect to PalePay")),
          el('div', { class: 'banner banner-error', role: 'alert' }, el('span', {}, err.message || 'Failed to connect to PalePay Host.'))
        )
      );
    }
  }
}

boot();
