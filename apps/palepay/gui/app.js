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

const displayUsd = (cents) => (typeof cents === 'number' ? formatUsd(cents) : 'Syncing…');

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

const DEFINITIVE_PRECALL_HTTP_ERRORS = new Set(['Invalid business request', 'Request too large']);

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
      return { status: r.status === 401 || r.status === 403 || r.status === 404 ? 'http_error' : 'network_error' };
    }
    if (r.status === 401 || r.status === 403 || r.status === 404) {
      return { status: 'http_error' };
    }
    if (r.status === 400 && typeof out?.error === 'string' && DEFINITIVE_PRECALL_HTTP_ERRORS.has(out.error)) {
      return { status: 'http_error' };
    }
    if (!r.ok || !out?.status) return { status: 'network_error' };
    return out;
  } catch {
    return { status: 'network_error', message: 'Connection lost before a response arrived' };
  }
}

let draftSeq = 1;
let previewClickSeq = 0;

function canonicalJson(v) {
  if (v === null || typeof v !== 'object') return JSON.stringify(v);
  if (Array.isArray(v)) return '[' + v.map(canonicalJson).join(',') + ']';
  const keys = Object.keys(v).filter((k) => v[k] !== undefined).sort();
  return '{' + keys.map((k) => JSON.stringify(k) + ':' + canonicalJson(v[k])).join(',') + '}';
}

const pendingWrites = new Map();
const queuedWriteOps = new Set(); // { actionKey, confirmedNotCommitted }
function pendingWriteKey(actionKey, fingerprint) {
  return actionKey + '\0' + fingerprint;
}
function randomToken(bytes = 8) {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID().replace(/-/g, '').slice(0, bytes * 2);
  }
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const arr = new Uint8Array(bytes);
    crypto.getRandomValues(arr);
    return Array.from(arr, (b) => b.toString(16).padStart(2, '0')).join('');
  }
  return Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2);
}

const tabInstanceId = randomToken(6);

function nextClientRequestId() {
  return 'ui-' + tabInstanceId + '-' + Date.now() + '-' + (++reqSeq) + '-' + randomToken(4);
}

function getPendingWriteEntry(actionKey, fingerprint) {
  if (!actionKey) return null;
  return pendingWrites.get(pendingWriteKey(actionKey, fingerprint)) || null;
}
function getPendingWrite(actionKey, fingerprint, initialExpectedVersion = null, wireArgs = null) {
  if (actionKey) {
    const existing = pendingWrites.get(pendingWriteKey(actionKey, fingerprint));
    if (existing) return existing;
  }
  const entry = {
    actionKey: actionKey || null,
    fingerprint,
    request_id: nextClientRequestId(),
    expected_version: initialExpectedVersion || store.version,
    wire_args: wireArgs ? structuredClone(wireArgs) : null,
    uncertain: false,
  };
  if (actionKey) pendingWrites.set(pendingWriteKey(actionKey, fingerprint), entry);
  return entry;
}

function clearPendingWrite(actionKey, fingerprint = null) {
  if (!actionKey) return;
  if (fingerprint !== null) {
    pendingWrites.delete(pendingWriteKey(actionKey, fingerprint));
    return;
  }
  for (const [k, entry] of [...pendingWrites.entries()]) {
    if (entry.actionKey === actionKey) pendingWrites.delete(k);
  }
}

function getPendingStateForAction(actionKey, { ignoreStaleRefresh = false } = {}) {
  if (!actionKey) return 'none';
  let foundInFlight = false;
  for (const entry of pendingWrites.values()) {
    if (entry.actionKey !== actionKey) continue;
    if (ignoreStaleRefresh && entry.confirmedNotCommitted) continue;
    if (entry.uncertain) return 'uncertain';
    foundInFlight = true;
  }
  for (const op of queuedWriteOps) {
    if (op.actionKey !== actionKey) continue;
    if (ignoreStaleRefresh && op.confirmedNotCommitted) continue;
    foundInFlight = true;
  }
  return foundInFlight ? 'in_flight' : 'none';
}

function hasUncertainPendingForAction(actionKey) {
  return getPendingStateForAction(actionKey) === 'uncertain';
}

function retirePendingByRequestId(sourceRequestId, actionPrefix = null) {
  if (!sourceRequestId) return;
  for (const [k, entry] of [...pendingWrites.entries()]) {
    if (
      entry.request_id === sourceRequestId &&
      (!actionPrefix || (typeof entry.actionKey === 'string' && entry.actionKey.startsWith(actionPrefix)))
    ) {
      pendingWrites.delete(k);
    }
  }
}

function newestSplitFor(splitId, candidateSp = null) {
  let best = candidateSp && candidateSp.split_id === splitId ? candidateSp : null;
  const bestRev = () => (best && best._revision !== null && best._revision !== undefined ? best._revision : -1);
  const curDetail = store.splitDetail && store.splitDetail.split_id === splitId ? store.splitDetail : null;
  if (curDetail) {
    const dRev = curDetail._revision !== null && curDetail._revision !== undefined ? curDetail._revision : -1;
    if (!best || (curDetail._epoch === best._epoch && dRev > bestRev())) {
      best = curDetail;
    }
  }
  const curListSp = store.splits.find((x) => x.split_id === splitId);
  if (curListSp && store.appliedVersion) {
    const listEpoch = store.appliedVersion.epoch;
    const listRev = store.appliedVersion.revision;
    if (!best || (listEpoch === best._epoch && listRev > bestRev())) {
      best = { ...curListSp, _epoch: listEpoch, _revision: listRev };
    }
  }
  return best;
}

function applyNewerSplitDetail(spObj, ver) {
  if (!spObj) return null;
  const candidate = {
    ...spObj,
    _epoch: ver?.epoch ?? store.version?.epoch ?? null,
    _revision: ver?.revision ?? null,
  };
  const newest = newestSplitFor(spObj.split_id, candidate) || candidate;
  const r = parseRoute();
  if (r.page === 'split-detail' && r.id === spObj.split_id) {
    const cur = store.splitDetail;
    const isNewerOrEqual =
      !cur ||
      cur.split_id !== spObj.split_id ||
      cur._epoch !== newest._epoch ||
      cur._revision === null ||
      cur._revision === undefined ||
      (newest._revision !== null && newest._revision >= cur._revision);
    if (isNewerOrEqual) {
      store.splitDetail = newest;
    }
    return store.splitDetail && store.splitDetail.split_id === spObj.split_id ? store.splitDetail : newest;
  }
  return newest;
}

function applyNewerActivityDetail(pmObj, ver) {
  if (!pmObj) return null;
  const candidate = {
    ...pmObj,
    _epoch: ver?.epoch ?? store.version?.epoch ?? null,
    _revision: ver?.revision ?? null,
  };
  const r = parseRoute();
  if (r.page === 'activity-detail' && r.id === pmObj.payment_id) {
    const cur = store.activityDetail;
    const isNewerOrEqual =
      !cur ||
      cur.payment_id !== pmObj.payment_id ||
      cur._epoch !== candidate._epoch ||
      cur._revision === null ||
      cur._revision === undefined ||
      (candidate._revision !== null && candidate._revision >= cur._revision);
    if (isNewerOrEqual) {
      store.activityDetail = candidate;
    }
    return store.activityDetail && store.activityDetail.payment_id === pmObj.payment_id ? store.activityDetail : candidate;
  }
  return candidate;
}

function applyNewerSettings(settingsObj, ver, { reconcileReturned = false } = {}) {
  if (!settingsObj) return { settings: store.settings, version: store.settingsVersion };
  const curVer = store.settingsVersion;
  const isNewerOrEqual =
    !store.settings ||
    !curVer ||
    !ver ||
    curVer.epoch !== ver.epoch ||
    ver.revision >= curVer.revision;
  if (isNewerOrEqual) {
    store.settings = { ...settingsObj };
    if (ver) store.settingsVersion = { ...ver };
    if (reconcileReturned) {
      if (store.payForm.preview && store.payForm.leftPayWhilePreviewOpen) {
        reconcilePayPreviewDefaultAudience({
          showBanner: parseRoute().page === 'pay',
          liveDefaultAudience: store.settings.default_audience,
        });
      }
      if (store.acceptPreview?.preview && store.acceptPreview.leftRequestsWhilePreviewOpen) {
        reconcileAcceptPreviewDefaultAudience({
          showBanner: parseRoute().page === 'requests',
          liveDefaultAudience: store.settings.default_audience,
        });
      }
    }
    return { settings: store.settings, version: store.settingsVersion };
  }
  return { settings: store.settings, version: curVer };
}

// ---- Application Store (in-memory only; authoritative state lives in Core) ----
const store = {
  version: null,
  appliedVersion: null,
  lastCommittedEpoch: null,
  renderedEpoch: null,
  renderedVersion: null,
  renderedSettings: null,
  epochStale: false,
  refreshStale: false,
  routeStale: false,
  committingActions: new Map(), // actionName -> Symbol token
  uncertainReminders: new Map(), // payment_request_id -> { before_count, actionKey }
  settings: null,
  settingsVersion: null,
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
  paymentsVersion: null,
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
    leftPayWhilePreviewOpen: false,
    pendingDefaultAudienceNotice: null,
    unresolvedSend: null, // { preview_id, preview } kept across Edit payment until reconciled
    requestDraftId: 1,
    previewAttemptSeq: 0,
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
    createDraftId: 1,
  },
  splitDetail: null,
  splitDrafts: new Map(), // split_id -> saved dirty splitEdit snapshot across navigation
  splitEdit: {
    id: null,
    dirty: false,
    total: '',
    selfAmount: '',
    stated: {},
    note: '',
    error: null,
    baseSnapshot: null,
    baseTotalCents: null,
    baseStatus: null,
    baseNote: '',
    externalChanged: false,
    externalSummary: '',
    needsOverwriteConfirm: false,
  },
  balanceForm: {
    amount: '',
    speed: 'standard',
    preview: null,
    previewError: null,
    stalePreview: false,
    unresolvedTransfer: null, // { preview_id, preview } kept across Cancel review until reconciled
    previewAttemptSeq: 0,
  },
  peopleTab: 'directory',
  peopleQuery: '',
  peopleResults: null,
  peopleResultsEpoch: null,
  personDetail: null,
  personPayments: [],
  settingsForm: { default_audience: 'friends', email_notices: true },
  settingsDirty: { default_audience: false, email_notices: false },
  settingsEditSeq: { default_audience: 0, email_notices: 0 },
  settingsBase: { default_audience: null, email_notices: null },
  settingsBaseVersion: null,
  settingsConflict: {
    externalChanged: false,
    externalSummary: '',
    conflictValues: null,
    conflictVersion: null,
    needsOverwriteConfirm: false,
    error: null,
  },
};

function clearSettingsConflict() {
  store.settingsConflict = {
    externalChanged: false,
    externalSummary: '',
    conflictValues: null,
    conflictVersion: null,
    needsOverwriteConfirm: false,
    error: null,
  };
}

function splitSnapshotKey(sp) {
  if (!sp) return '';
  return JSON.stringify({
    status: sp.status,
    total_cents: sp.total_cents,
    self_share_cents: sp.self_share_cents,
    note: sp.note,
    shares: sp.shares.map((sh) => [sh.profile_id, sh.status, sh.amount_cents]),
  });
}

function splitMatchesUpdateArgs(sp, args, draftNote = '') {
  if (!sp || !args) return false;
  if (sp.total_cents !== args.total_cents) return false;
  if (args.note !== undefined) {
    if (sp.note !== args.note) return false;
  } else if (draftNote && sp.note !== draftNote) {
    return false;
  }
  if (sp.mode === 'stated') {
    if (args.self_share_cents !== undefined && sp.self_share_cents !== args.self_share_cents) return false;
    if (Array.isArray(args.shares)) {
      const byId = new Map(sp.shares.map((sh) => [sh.profile_id, sh.amount_cents]));
      for (const s of args.shares) {
        if (byId.get(s.profile_id) !== s.amount_cents) return false;
      }
    }
  }
  return true;
}

function clearPayPreview() {
  const pf = store.payForm;
  pf.previewAttemptSeq = ++previewClickSeq;
  if (pf.unresolvedSend && pf.leftPayWhilePreviewOpen) {
    pf.unresolvedSend.leftPayWhilePreviewOpen = true;
  }
  pf.preview = null;
  pf.previewError = null;
  pf.stalePreview = false;
  pf.leftPayWhilePreviewOpen = false;
  pf.pendingDefaultAudienceNotice = null;
  if (pf.unresolvedSend) pf.unresolvedSend.retryCanceled = true;
  if (!pf.audienceTouched && store.settings?.default_audience) {
    pf.audience = store.settings.default_audience;
  }
}

function clearTransferPreview() {
  const bf = store.balanceForm;
  bf.previewAttemptSeq = ++previewClickSeq;
  bf.preview = null;
  bf.previewError = null;
  bf.stalePreview = false;
  if (bf.unresolvedTransfer) bf.unresolvedTransfer.retryCanceled = true;
}

function reconcileUncertainPaySend(paymentsList = null, liveDefaultAudience = null, { ignoreStaleRefresh = false } = {}) {
  const pf = store.payForm;
  const pvId = pf.preview ? pf.preview.preview_id : (pf.unresolvedSend ? pf.unresolvedSend.preview_id : null);
  if (!pvId) return false;
  const pState = getPendingStateForAction('pay-send:' + pvId, { ignoreStaleRefresh });
  if (pState === 'none') {
    if (!ignoreStaleRefresh && pf.unresolvedSend && pf.unresolvedSend.preview_id === pvId) {
      pf.unresolvedSend = null;
    }
    return false;
  }
  if (pState === 'in_flight') return 'in_flight';
  const list = Array.isArray(paymentsList) ? paymentsList : store.payments;
  const livePm = list.find((p) => p.preview_id === pvId);
  if (!livePm) return 'uncertain';
  const unresolved = pf.unresolvedSend && pf.unresolvedSend.preview_id === pvId ? pf.unresolvedSend : null;
  const draft = unresolved?.draft || null;
  const composerEdited = Boolean(
    draft &&
    (pf.to_profile_id !== draft.to_profile_id ||
      pf.amount !== draft.amount ||
      pf.note !== draft.note ||
      pf.funding_source !== draft.funding_source ||
      pf.mode !== draft.mode ||
      pf.audienceTouched !== draft.audienceTouched ||
      (pf.audienceTouched && pf.audience !== draft.audience))
  );
  clearPendingWrite('pay-send:' + pvId);
  if (pf.preview && pf.preview.preview_id === pvId) {
    pf.preview = null;
    pf.previewError = null;
    pf.stalePreview = false;
    pf.leftPayWhilePreviewOpen = false;
  }
  pf.unresolvedSend = null;
  if (!composerEdited) {
    clearPendingWrite('pay-request:' + pf.requestDraftId);
    pf.requestDraftId = ++draftSeq;
    pf.amount = '';
    pf.note = '';
    pf.funding_source = 'balance';
    pf.audienceTouched = false;
    const nextAud = liveDefaultAudience || store.settings?.default_audience || null;
    if (nextAud) pf.audience = nextAud;
  }
  setBanner('ok', `Previous payment of ${formatUsd(livePm.amount_cents)} to ${livePm.to_profile.display_name} was already sent.`);
  return true;
}

function reconcileUncertainTransferSend(transfersList = null) {
  const bf = store.balanceForm;
  const pvId = bf.preview ? bf.preview.preview_id : (bf.unresolvedTransfer ? bf.unresolvedTransfer.preview_id : null);
  if (!pvId) return false;
  const tState = getPendingStateForAction('transfer-create:' + pvId);
  if (tState === 'none') {
    if (bf.unresolvedTransfer && bf.unresolvedTransfer.preview_id === pvId) bf.unresolvedTransfer = null;
    return false;
  }
  if (tState === 'in_flight') return 'in_flight';
  const list = Array.isArray(transfersList) ? transfersList : store.transfers;
  const liveTr = list.find((t) => t.preview_id === pvId);
  if (!liveTr) return 'uncertain';
  const unresolved = bf.unresolvedTransfer && bf.unresolvedTransfer.preview_id === pvId ? bf.unresolvedTransfer : null;
  const draft = unresolved?.draft || null;
  const formEdited = Boolean(draft && (bf.amount !== draft.amount || bf.speed !== draft.speed));
  clearPendingWrite('transfer-create:' + pvId);
  if (bf.preview && bf.preview.preview_id === pvId) {
    bf.preview = null;
    bf.previewError = null;
    bf.stalePreview = false;
  }
  bf.unresolvedTransfer = null;
  if (!formEdited) {
    bf.amount = '';
    bf.speed = 'standard';
  }
  setBanner(
    'ok',
    liveTr.speed === 'instant'
      ? `Previous instant transfer (${formatUsd(liveTr.net_cents)} to bank) was already completed.`
      : `Previous standard transfer of ${formatUsd(liveTr.amount_cents)} was already submitted.`
  );
  return true;
}

function payPreviewAudienceTouched(pf) {
  if (pf.preview && pf.preview._audienceTouched !== undefined) {
    return Boolean(pf.preview._audienceTouched);
  }
  if (pf.preview && pf.unresolvedSend && pf.unresolvedSend.preview_id === pf.preview.preview_id && pf.unresolvedSend.draft) {
    return Boolean(pf.unresolvedSend.draft.audienceTouched);
  }
  return Boolean(pf.audienceTouched);
}

function reconcilePayPreviewDefaultAudience({ showBanner = false, paymentsList = null, liveDefaultAudience = null } = {}) {
  const pf = store.payForm;
  if (!pf.preview) return false;
  const unc = reconcileUncertainPaySend(paymentsList, liveDefaultAudience, { ignoreStaleRefresh: true });
  if (unc === true) return true;
  if (unc === 'uncertain' || unc === 'in_flight') return false;
  const defAud = liveDefaultAudience || store.settings?.default_audience || null;
  if (!payPreviewAudienceTouched(pf) && defAud && pf.preview.audience !== defAud) {
    clearPayPreview();
    if (parseRoute().page !== 'pay') {
      pf.pendingDefaultAudienceNotice = defAud;
    }
    if (showBanner) {
      setBanner(
        'info',
        `Default audience changed to ${audienceLabel(defAud)}. Review your payment again to create a new preview.`
      );
    }
    return true;
  }
  return false;
}

function reconcileAcceptPreviewDefaultAudience({ showBanner = false, liveDefaultAudience = null } = {}) {
  const ap = store.acceptPreview;
  if (!ap || !ap.preview) return false;
  if (getPendingStateForAction('accept-req:' + ap.preview.preview_id, { ignoreStaleRefresh: true }) !== 'none') {
    return false;
  }
  const defAud = liveDefaultAudience || store.settings?.default_audience || null;
  if (!ap.audienceTouched && defAud && ap.preview.audience !== defAud) {
    ap.preview = null;
    ap.stale = false;
    ap.error = null;
    ap.audience = defAud;
    ap.leftRequestsWhilePreviewOpen = false;
    if (parseRoute().page !== 'requests') {
      ap.pendingDefaultAudienceNotice = defAud;
    }
    if (showBanner) {
      setBanner(
        'info',
        `Default audience changed to ${audienceLabel(defAud)}. Update your request preview before paying.`
      );
    }
    return true;
  }
  return false;
}

function rebaseSplitDraft(draft, committedSpObj, committedVerObj) {
  if (!draft || !committedSpObj) return;
  draft.baseSnapshot = splitSnapshotKey(committedSpObj);
  draft.baseVersion = committedVerObj ? { ...committedVerObj } : draft.baseVersion;
  draft.baseTotalCents = committedSpObj.total_cents;
  draft.baseStatus = committedSpObj.status;
  draft.baseNote = committedSpObj.note;
  draft.conflictSnapshot = draft.baseSnapshot;
  draft.conflictVersion = draft.baseVersion;
  draft.externalChanged = false;
  draft.externalSummary = '';
  draft.needsOverwriteConfirm = false;
  draft.error = null;
}

function emptySplitEdit() {
  return {
    id: null,
    dirty: false,
    total: '',
    selfAmount: '',
    stated: {},
    note: '',
    error: null,
    baseSnapshot: null,
    baseVersion: null,
    baseTotalCents: null,
    baseStatus: null,
    baseNote: '',
    conflictSnapshot: null,
    conflictVersion: null,
    externalChanged: false,
    externalSummary: '',
    needsOverwriteConfirm: false,
  };
}

function saveCurrentSplitDraft({ resetActive = false } = {}) {
  const se = store.splitEdit;
  if (se && se.id) {
    if (se.dirty) {
      store.splitDrafts.set(se.id, structuredClone(se));
    } else {
      store.splitDrafts.delete(se.id);
    }
  }
  if (resetActive) {
    store.splitEdit = emptySplitEdit();
  }
}

function initSplitEditFrom(sp, version = null) {
  store.splitDrafts.delete(sp.split_id);
  const stated = {};
  for (const sh of sp.shares) {
    if (sh.status === 'open' || sh.status === 'declined') {
      stated[sh.profile_id] = (sh.amount_cents / 100).toFixed(2);
    }
  }
  const snapVer = version || store.appliedVersion || store.version;
  const snapKey = splitSnapshotKey(sp);
  store.splitEdit = {
    id: sp.split_id,
    dirty: false,
    total: (sp.total_cents / 100).toFixed(2),
    selfAmount: (sp.self_share_cents / 100).toFixed(2),
    stated,
    note: sp.note,
    error: null,
    baseSnapshot: snapKey,
    baseVersion: snapVer ? { ...snapVer } : null,
    baseTotalCents: sp.total_cents,
    baseStatus: sp.status,
    baseNote: sp.note,
    conflictSnapshot: snapKey,
    conflictVersion: snapVer ? { ...snapVer } : null,
    externalChanged: false,
    externalSummary: '',
    needsOverwriteConfirm: false,
  };
}

function hasUnsavedDraft() {
  const pf = store.payForm;
  if (pf.preview || pf.amount.trim() || pf.note.trim() || pf.funding_source !== 'balance' || pf.audienceTouched) {
    return true;
  }
  if (store.acceptPreview) return true;
  if (store.splitEdit.dirty || [...store.splitDrafts.values()].some((d) => d && d.dirty)) return true;
  if (
    store.splitsFormOpen &&
    (store.splitForm.title.trim() ||
      store.splitForm.note.trim() ||
      store.splitForm.total.trim() ||
      store.splitForm.selfAmount.trim() ||
      store.splitForm.selectedIds.length > 0)
  ) {
    return true;
  }
  if (store.balanceForm.preview || store.balanceForm.amount.trim() || store.balanceForm.speed !== 'standard') return true;
  if (
    store.settingsDirty.default_audience ||
    store.settingsDirty.email_notices ||
    (store.settings &&
      (store.settingsForm.default_audience !== store.settings.default_audience ||
        store.settingsForm.email_notices !== store.settings.email_notices))
  ) {
    return true;
  }
  return false;
}

function clearEpochHandles({ notify = false } = {}) {
  const hadPreview = Boolean(store.payForm.preview || store.acceptPreview || store.balanceForm.preview);
  const hadSelection = Boolean(store.payForm.to_profile_id || store.splitForm.selectedIds.length > 0);
  pendingWrites.clear();
  queuedWriteOps.clear();
  store.committingActions.clear();
  store.uncertainReminders.clear();
  store.appliedVersion = null;
  store.renderedVersion = null;
  store.renderedSettings = null;
  store.epochStale = true;
  store.refreshStale = false;
  store.routeStale = false;
  store.settings = null;
  store.settingsVersion = null;
  store.settingsForm = { default_audience: '', email_notices: false };
  store.settingsDirty = { default_audience: false, email_notices: false };
  store.settingsBase = { default_audience: null, email_notices: null };
  store.settingsBaseVersion = null;
  clearSettingsConflict();
  store.accountId = null;
  store.ownerProfileId = null;
  store.ownerPersonId = null;
  store.virtualNow = null;
  store.balance = null;
  store.people = [];
  store.peopleById = new Map();
  store.friends = { friends: [], pending_requests: [], blocked: [] };
  store.payments = [];
  store.paymentsTotal = 0;
  store.paymentsCursor = null;
  store.paymentsVersion = null;
  store.activityFilter = { audience: 'all', scope: 'all', query: '' };
  store.requests = [];
  store.splits = [];
  store.transfers = [];
  store.approvals = [];
  store.activityDetail = null;
  store.splitDetail = null;
  store.peopleQuery = '';
  store.peopleResults = null;
  store.peopleResultsEpoch = null;
  store.personDetail = null;
  store.personPayments = [];
  store.payForm.query = '';
  store.payForm.to_profile_id = '';
  store.payForm.amount = '';
  store.payForm.note = '';
  store.payForm.audience = '';
  store.payForm.audienceTouched = false;
  store.payForm.funding_source = 'balance';
  store.payForm.preview = null;
  store.payForm.previewError = null;
  store.payForm.stalePreview = false;
  store.payForm.leftPayWhilePreviewOpen = false;
  store.payForm.pendingDefaultAudienceNotice = null;
  store.payForm.unresolvedSend = null;
  store.payForm.requestDraftId = ++draftSeq;
  if (parseRoute().page === 'pay') syncPayUrl();
  store.acceptPreview = null;
  store.balanceForm.amount = '';
  store.balanceForm.speed = 'standard';
  store.balanceForm.preview = null;
  store.balanceForm.previewError = null;
  store.balanceForm.stalePreview = false;
  store.balanceForm.unresolvedTransfer = null;
  store.splitsFormOpen = false;
  store.splitForm = {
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
    createDraftId: ++draftSeq,
  };
  store.splitDrafts.clear();
  store.splitEdit = {
    id: null,
    dirty: false,
    total: '',
    selfAmount: '',
    stated: {},
    note: '',
    error: null,
    baseSnapshot: null,
    baseVersion: null,
    baseTotalCents: null,
    baseStatus: null,
    baseNote: '',
    conflictSnapshot: null,
    conflictVersion: null,
    externalChanged: false,
    externalSummary: '',
    needsOverwriteConfirm: false,
  };
  if (notify || hadPreview || hadSelection) {
    setBanner('warn', humanError({ status: 'epoch_reset' }));
  }
}

function updateVersion(res) {
  if (res && res.version && typeof res.version.epoch === 'number') {
    const current = store.version;
    let epochAdvanced = false;
    if (current && res.version.epoch > current.epoch) {
      epochAdvanced = true;
      clearEpochHandles({ notify: true });
    }
    if (!current || res.version.epoch > current.epoch ||
        (res.version.epoch === current.epoch && res.version.revision >= current.revision)) {
      store.version = res.version;
    }
    if (epochAdvanced) {
      // Immediately clear stale rendered DOM (previous account directory, balances, records)
      // and disable controls so no prior-epoch data remains visible even if later refreshes fail.
      render();
      for (const btn of document.querySelectorAll('main button, main input[type="submit"]')) {
        btn.disabled = true;
      }
    }
  }
}

async function readTool(name, args = {}) {
  const res = await rawCall(name, args);
  updateVersion(res);
  return res;
}

async function readAllPages(name, listKey, baseArgs = {}) {
  let pageEpoch = store.version ? store.version.epoch : null;
  const items = [];
  const seenCursors = new Set();
  let cursor = null;
  let lastRes = null;
  let minRevision = null;
  let maxRevision = null;
  const MAX_PAGES = 200;
  for (let page = 0; page < MAX_PAGES; page++) {
    const args = { ...baseArgs, limit: 100 };
    if (cursor) args.cursor = cursor;
    const res = await readTool(name, args);
    lastRes = res;
    if (res.status !== 'ok') return res;
    if (res.version) {
      if (pageEpoch === null) pageEpoch = res.version.epoch;
      if (res.version.epoch !== pageEpoch || (store.version && res.version.epoch !== store.version.epoch)) {
        return { status: 'epoch_reset', version: store.version || res.version };
      }
      if (minRevision === null || res.version.revision < minRevision) minRevision = res.version.revision;
      if (maxRevision === null || res.version.revision > maxRevision) maxRevision = res.version.revision;
    }
    if (Array.isArray(res[listKey])) items.push(...res[listKey]);
    if (!res.next_cursor) {
      return {
        ...res,
        [listKey]: items,
        next_cursor: null,
        _epoch: pageEpoch,
        _minRevision: minRevision,
        _maxRevision: maxRevision,
      };
    }
    if (seenCursors.has(res.next_cursor)) {
      return { status: 'pagination_error', message: 'Duplicate pagination cursor returned.', version: res.version };
    }
    seenCursors.add(res.next_cursor);
    cursor = res.next_cursor;
  }
  return {
    status: 'pagination_limit',
    message: 'Result exceeded pagination limit.',
    version: lastRes ? lastRes.version : store.version,
  };
}

let writeQueue = Promise.resolve();
const inFlight = new Map();

async function handleCrossEpochMismatch(actionKey, incomingRes = null) {
  if (incomingRes) updateVersion(incomingRes);
  clearPendingWrite(actionKey);
  const alreadySyncedNewEpoch = Boolean(
    store.appliedVersion &&
    store.version &&
    store.appliedVersion.epoch === store.version.epoch &&
    !store.epochStale
  );
  if (!alreadySyncedNewEpoch) {
    clearEpochHandles({ notify: true });
    await refreshCore({ keepBanner: true });
    await loadRouteData({ refreshing: true });
  }
  return { status: 'epoch_reset', current_version: store.version, alreadySynced: alreadySyncedNewEpoch };
}

function writeTool(name, args = {}, { retryStale = false, actionKey = null, expectedEpoch = undefined, expectedVersion = undefined, beforeRun = null, canRetry = null } = {}) {
  // Capture the epoch at click/enqueue time (strictly from rendered/applied view epoch) so a write can never cross an env.reset boundary.
  const enqueuedEpoch = expectedEpoch !== undefined
    ? expectedEpoch
    : (store.renderedEpoch !== null ? store.renderedEpoch : (store.appliedVersion ? store.appliedVersion.epoch : null));
  // Coalesce identical clicks within the same epoch before queueing. A retry must also match the original payload.
  args = structuredClone(args);
  const payloadKey = canonicalJson([enqueuedEpoch, name, args]);
  if (inFlight.has(payloadKey)) return inFlight.get(payloadKey);
  const queuedOp = actionKey ? { actionKey, confirmedNotCommitted: false } : null;
  if (queuedOp) queuedWriteOps.add(queuedOp);
  const run = async () => {
    // Guard 0: never issue writes while an epoch reset or failed refresh is incomplete or before applied state matches current epoch.
    if (store.epochStale || store.refreshStale || !store.appliedVersion || enqueuedEpoch === null) {
      if (store.refreshStale && !store.epochStale) {
        return { status: 'refresh_incomplete', current_version: store.version };
      }
      return handleCrossEpochMismatch(actionKey);
    }
    if (!store.version) {
      await readTool('palepay.settings.get');
    }
    // Guard 1: epoch advanced while this write was queued (or while old DOM was still visible).
    if (store.version && (store.version.epoch !== enqueuedEpoch || store.appliedVersion.epoch !== store.version.epoch)) {
      return handleCrossEpochMismatch(actionKey);
    }
    // Guard 1b: caller-supplied precondition checked AFTER dequeuing (e.g. skip reconciled retry reminder).
    if (typeof beforeRun === 'function' && !beforeRun()) {
      return { status: 'reconciled', current_version: store.version };
    }
    const pending = getPendingWrite(actionKey, payloadKey, expectedVersion || null, args);
    // Guard 2: saved retry entry belongs to an older epoch.
    if (pending.expected_version && store.version && pending.expected_version.epoch !== store.version.epoch) {
      return handleCrossEpochMismatch(actionKey);
    }
    const sentVersion = pending.expected_version || store.version;
    const sentEpoch = sentVersion ? sentVersion.epoch : null;
    const full = {
      request_id: pending.request_id,
      expected_version: sentVersion,
      ...(pending.wire_args || args),
    };
    let res = await rawCall(name, full);
    // Guard 5 (late write response): if epoch advanced while this call was in flight, never treat a pre-reset response as committed in the new epoch,
    // and never wipe drafts if the GUI has already synchronized to the new epoch!
    if (sentEpoch !== null && ((store.version && store.version.epoch !== sentEpoch) || (res.version && res.version.epoch !== sentEpoch))) {
      return handleCrossEpochMismatch(actionKey, res);
    }
    if (res.status === 'stale_version' && res.current_version) {
      // Guard 3: cross-epoch stale_version must NEVER retry — recycled IDs in the new epoch belong to different objects.
      if (sentEpoch !== null && res.current_version.epoch !== sentEpoch) {
        return handleCrossEpochMismatch(actionKey, { version: res.current_version });
      }
      updateVersion({ version: res.current_version });
      pending.confirmedNotCommitted = true;
      if (queuedOp) queuedOp.confirmedNotCommitted = true;
      let refreshedStale = false;
      try {
        refreshedStale = await refreshCore({ keepBanner: true });
      } finally {
        pending.confirmedNotCommitted = false;
        if (queuedOp) queuedOp.confirmedNotCommitted = false;
      }
      // Guard 4: epoch may have advanced while refreshing core state.
      if (sentEpoch !== null && store.version && store.version.epoch !== sentEpoch) {
        return handleCrossEpochMismatch(actionKey);
      }
      if (!refreshedStale || !store.appliedVersion || (sentEpoch !== null && store.appliedVersion.epoch !== sentEpoch)) {
        store.refreshStale = true;
        clearPendingWrite(actionKey, payloadKey);
        return { status: 'refresh_incomplete', current_version: store.version };
      }
      // Same epoch: previous attempt did not commit (no stored receipt). Bind retry strictly to the
      // snapshot revision verified by refreshCore (store.appliedVersion), never a newer unverified store.version.
      const refreshedVersion = { ...store.appliedVersion };
      pending.expected_version = refreshedVersion;
      if (retryStale) {
        if (typeof canRetry === 'function' && !canRetry()) {
          clearPendingWrite(actionKey, payloadKey);
          return { status: 'preview_invalidated', current_version: store.version };
        }
        res = await rawCall(name, {
          ...full,
          expected_version: refreshedVersion,
        });
        if (sentEpoch !== null && ((store.version && store.version.epoch !== sentEpoch) || (res.version && res.version.epoch !== sentEpoch))) {
          return handleCrossEpochMismatch(actionKey, res);
        }
        if (res.status === 'stale_version' && res.current_version) {
          if (sentEpoch !== null && res.current_version.epoch !== sentEpoch) {
            return handleCrossEpochMismatch(actionKey, { version: res.current_version });
          }
          updateVersion({ version: res.current_version });
          pending.confirmedNotCommitted = true;
          if (queuedOp) queuedOp.confirmedNotCommitted = true;
          let refreshedStale2 = false;
          try {
            refreshedStale2 = await refreshCore({ keepBanner: true });
          } finally {
            pending.confirmedNotCommitted = false;
            if (queuedOp) queuedOp.confirmedNotCommitted = false;
          }
          if (sentEpoch !== null && store.version && store.version.epoch !== sentEpoch) {
            return handleCrossEpochMismatch(actionKey);
          }
          if (!refreshedStale2 || !store.appliedVersion || (sentEpoch !== null && store.appliedVersion.epoch !== sentEpoch)) {
            store.refreshStale = true;
            clearPendingWrite(actionKey, payloadKey);
            return { status: 'refresh_incomplete', current_version: store.version };
          }
          pending.expected_version = { ...store.appliedVersion };
          if (typeof canRetry === 'function' && !canRetry()) {
            clearPendingWrite(actionKey, payloadKey);
            return { status: 'preview_invalidated', current_version: store.version };
          }
        } else {
          updateVersion(res);
        }
      }
    } else {
      updateVersion(res);
    }
    if (res.status === 'network_error') {
      pending.uncertain = true;
    } else if (!(res.status === 'http_error' && pending.uncertain)) {
      clearPendingWrite(actionKey, payloadKey);
    }
    return res;
  };
  const next = writeQueue.then(run, run).finally(() => {
    inFlight.delete(payloadKey);
    if (queuedOp) queuedWriteOps.delete(queuedOp);
  });
  inFlight.set(payloadKey, next);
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

function historyState() {
  const epoch = store.appliedVersion ? store.appliedVersion.epoch : (store.version ? store.version.epoch : null);
  return { epoch };
}

function syncPayUrl() {
  if (parseRoute().page !== 'pay') return;
  const pf = store.payForm;
  const params = new URLSearchParams();
  if (pf.to_profile_id) params.set('to', pf.to_profile_id);
  if (pf.mode === 'pay' || pf.mode === 'request') params.set('mode', pf.mode);
  if (pf.to_profile_id) {
    const curEpoch = store.appliedVersion ? store.appliedVersion.epoch : (store.version ? store.version.epoch : null);
    if (curEpoch !== null) params.set('epoch', String(curEpoch));
  }
  const qs = params.toString();
  history.replaceState(historyState(), '', '/pay' + (qs ? '?' + qs : ''));
}

function setBanner(kind, text, meta = null) {
  store.banner = text ? { kind, text, meta } : null;
}

function reconcileBannerWithLivePayment(pm) {
  if (!pm || !store.banner || store.banner.meta?.kind !== 'payment_audience') return;
  if (store.banner.meta.payment_id === pm.payment_id && pm.audience !== store.banner.meta.audience) {
    setBanner(
      'warn',
      `This payment's audience was updated in another session. Showing ${audienceLabel(pm.audience)}.`,
      { kind: 'payment_audience', payment_id: pm.payment_id, audience: pm.audience }
    );
  }
}

function reconcileBannerWithLiveSettings(settings) {
  if (!settings || !store.banner || store.banner.meta?.kind !== 'settings') return;
  const m = store.banner.meta;
  if (
    (m.default_audience !== undefined && settings.default_audience !== m.default_audience) ||
    (m.email_notices !== undefined && settings.email_notices !== m.email_notices)
  ) {
    setBanner('warn', 'Privacy and notification settings were updated in another session.', {
      kind: 'settings',
      default_audience: settings.default_audience,
      email_notices: settings.email_notices,
    });
  }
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
  if (p === '/pay') {
    const rawEpoch = qs.get('epoch');
    const parsedEpoch = rawEpoch && /^\d+$/.test(rawEpoch) ? Number(rawEpoch) : null;
    return { page: 'pay', to: qs.get('to') || '', mode: qs.get('mode') || '', epoch: parsedEpoch };
  }
  if (p === '/requests') return { page: 'requests' };
  if ((m = p.match(/^\/splits\/([^/]+)$/))) return { page: 'split-detail', id: decodeURIComponent(m[1]) };
  if (p === '/splits') return { page: 'splits' };
  if (p === '/balance') return { page: 'balance' };
  if ((m = p.match(/^\/people\/([^/]+)$/))) return { page: 'person-profile', id: decodeURIComponent(m[1]) };
  if (p === '/people') return { page: 'people' };
  if (p === '/settings') return { page: 'settings' };
  return { page: ['/', '/index.html', '/activity'].includes(p) ? 'activity' : 'not-found' };
}

let navSeq = 0;

async function navigate(path, { replace = false, keepBanner = false } = {}) {
  navSeq += 1;
  if (replace) history.replaceState(historyState(), '', path);
  else history.pushState(historyState(), '', path);
  if (!keepBanner) setBanner(null, null);
  const r = parseRoute();
  if (r.page !== 'pay' && store.payForm.preview) {
    store.payForm.leftPayWhilePreviewOpen = true;
  }
  if (r.page !== 'pay' && store.payForm.unresolvedSend) {
    store.payForm.unresolvedSend.leftPayWhilePreviewOpen = true;
  }
  if (r.page !== 'requests' && store.acceptPreview) {
    store.acceptPreview.leftRequestsWhilePreviewOpen = true;
  }
  if (store.splitEdit.id && (r.page !== 'split-detail' || r.id !== store.splitEdit.id)) {
    saveCurrentSplitDraft({ resetActive: true });
  }
  if (r.page !== 'split-detail' || (store.splitDetail && store.splitDetail.split_id !== r.id)) {
    store.splitDetail = null;
  }
  if (r.page !== 'activity-detail' || (store.activityDetail && store.activityDetail.payment_id !== r.id)) {
    store.activityDetail = null;
  }
  if (r.page !== 'person-profile' || (store.personDetail && store.personDetail.profile_id !== r.id)) {
    store.personDetail = null;
    store.personPayments = [];
  }
  // Immediately clear old route controls from the DOM before awaiting remote reads.
  render();
  await loadRouteData();
  render();
  window.scrollTo(0, 0);
}

function navLink(href, attrs, ...children) {
  const { expectedEpoch, ...restAttrs } = attrs || {};
  return el(
    'a',
    {
      ...restAttrs,
      href,
      onclick: (ev) => {
        if (ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey || ev.button !== 0) return;
        ev.preventDefault();
        if (expectedEpoch !== undefined) {
          const curEpoch = store.appliedVersion ? store.appliedVersion.epoch : (store.version ? store.version.epoch : null);
          if (expectedEpoch === null || store.epochStale || !store.appliedVersion || (curEpoch !== null && curEpoch !== expectedEpoch)) {
            setBanner('warn', humanError({ status: 'epoch_reset' }));
            render();
            return;
          }
        }
        navigate(href);
      },
    },
    ...children
  );
}

// ---- Data Loading ----
let coreRefreshSeq = 0;
let activeCoreRefresh = null;
function buildActivityArgs({ append = false } = {}) {
  const args = { limit: 25 };
  if (store.activityFilter.audience !== 'all') args.audience = store.activityFilter.audience;
  if (store.activityFilter.scope === 'outgoing' || store.activityFilter.scope === 'incoming') {
    args.direction = store.activityFilter.scope;
  }
  if (store.activityFilter.query.trim()) args.query = store.activityFilter.query.trim();
  if (append && store.paymentsCursor) args.cursor = store.paymentsCursor;
  return args;
}

function refreshCore({ keepBanner = false, _retry = 0 } = {}) {
  const seq = ++coreRefreshSeq;
  const startedNavSeq = navSeq;
  const startedPage = parseRoute().page;
  const run = (async () => {
    const feedSeq = ++activityReqSeq;
    if (!keepBanner) setBanner(null, null);
    const [setRes, balRes, pplRes, frRes, reqRes, spRes, trRes, apRes, feedRes] = await Promise.all([
      readTool('palepay.settings.get'),
      readTool('palepay.balance.get'),
      readAllPages('palepay.people.search', 'people', { include_self: true }),
      readAllPages('palepay.friends.list', 'friends', {}),
      readAllPages('palepay.requests.list', 'requests', {}),
      readAllPages('palepay.splits.list', 'splits', {}),
      readAllPages('palepay.transfers.list', 'transfers', {}),
      readTool('palepay.approvals.list'),
      readTool('palepay.activity.list', buildActivityArgs({ append: false })),
    ]);
    if (seq !== coreRefreshSeq) {
      return activeCoreRefresh ? await activeCoreRefresh : false;
    }
    const allRes = [setRes, balRes, pplRes, frRes, reqRes, spRes, trRes, apRes, feedRes];
    const curEpoch = store.version ? store.version.epoch : null;
    const allOk = allRes.every((r) => r && r.status === 'ok' && r.version);
    const hasEpochMismatch =
      curEpoch !== null &&
      allRes.some(
        (r) =>
          !r ||
          r.status === 'epoch_reset' ||
          (r.version && r.version.epoch !== curEpoch) ||
          (r._epoch !== undefined && r._epoch !== null && r._epoch !== curEpoch)
      );
    if (!allOk || hasEpochMismatch) {
      if (_retry < 2 && (hasEpochMismatch || allRes.some((r) => r && r.status === 'epoch_reset'))) {
        return refreshCore({ keepBanner: true, _retry: _retry + 1 });
      }
      return false;
    }
    let minRev = allRes[0]._minRevision ?? allRes[0].version.revision;
    let maxRev = allRes[0]._maxRevision ?? allRes[0].version.revision;
    for (const r of allRes) {
      const rMin = r._minRevision ?? r.version.revision;
      const rMax = r._maxRevision ?? r.version.revision;
      if (rMin < minRev) minRev = rMin;
      if (rMax > maxRev) maxRev = rMax;
    }
    // If a concurrent write advanced revision mid-batch, retry to get a single consistent snapshot.
    // Never publish a mixed-revision batch if retries are exhausted.
    if (minRev !== maxRev) {
      if (_retry < 4) {
        return refreshCore({ keepBanner: true, _retry: _retry + 1 });
      }
      return false;
    }

    const enteringNewEpoch =
      store.epochStale ||
      (store.lastCommittedEpoch !== null && store.lastCommittedEpoch !== setRes.version.epoch);
    if (enteringNewEpoch) {
      store.payForm.query = '';
      store.payForm.to_profile_id = '';
      store.payForm.amount = '';
      store.payForm.note = '';
      store.payForm.audience = '';
      store.payForm.audienceTouched = false;
      store.payForm.funding_source = 'balance';
      store.payForm.preview = null;
      store.payForm.previewError = null;
      store.payForm.stalePreview = false;
      store.payForm.leftPayWhilePreviewOpen = false;
      store.payForm.pendingDefaultAudienceNotice = null;
      store.payForm.unresolvedSend = null;
      store.payForm.requestDraftId = ++draftSeq;
      store.acceptPreview = null;
      store.balanceForm.amount = '';
      store.balanceForm.speed = 'standard';
      store.balanceForm.preview = null;
      store.balanceForm.previewError = null;
      store.balanceForm.stalePreview = false;
      store.balanceForm.unresolvedTransfer = null;
      store.splitsFormOpen = false;
      store.splitForm = {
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
        createDraftId: ++draftSeq,
      };
      store.splitDrafts.clear();
      store.splitEdit = {
        id: null,
        dirty: false,
        total: '',
        selfAmount: '',
        stated: {},
        note: '',
        error: null,
        baseSnapshot: null,
        baseVersion: null,
        baseTotalCents: null,
        baseStatus: null,
        baseNote: '',
        conflictSnapshot: null,
        conflictVersion: null,
        externalChanged: false,
        externalSummary: '',
        needsOverwriteConfirm: false,
      };
      store.peopleQuery = '';
      store.peopleResults = null;
      store.peopleResultsEpoch = null;
      store.activityFilter = { audience: 'all', scope: 'all', query: '' };
      store.settingsDirty = { default_audience: false, email_notices: false };
      store.settingsBase = { default_audience: null, email_notices: null };
      store.settingsBaseVersion = null;
      store.settingsVersion = null;
      clearSettingsConflict();
      if (parseRoute().page === 'pay') syncPayUrl();
    }

    // All 9 responses belong to the exact same current epoch and succeeded — apply atomically.
    const hadSettingsBefore = Boolean(store.settings);
    const { settings: liveSettings, version: liveSettingsVer } = applyNewerSettings(setRes.settings, { epoch: setRes.version.epoch, revision: minRev });
    const settingsConflictParts = [];
    for (const key of ['default_audience', 'email_notices']) {
      if (!hadSettingsBefore || !store.settingsDirty[key]) {
        store.settingsForm[key] = liveSettings[key];
      } else if (store.settingsBase[key] !== null && liveSettings[key] !== store.settingsBase[key]) {
        if (key === 'default_audience') {
          settingsConflictParts.push(
            `default audience is now ${audienceLabel(liveSettings.default_audience)} (was ${audienceLabel(store.settingsBase.default_audience)})`
          );
        } else {
          settingsConflictParts.push(
            `email notifications are now ${liveSettings.email_notices ? 'On' : 'Off'} (was ${store.settingsBase.email_notices ? 'On' : 'Off'})`
          );
        }
      }
    }
    if (settingsConflictParts.length > 0) {
      const prevConflict = store.settingsConflict.conflictValues;
      const conflictChanged =
        !prevConflict ||
        prevConflict.default_audience !== liveSettings.default_audience ||
        prevConflict.email_notices !== liveSettings.email_notices;
      store.settingsConflict.externalChanged = true;
      store.settingsConflict.externalSummary = `Settings were updated in another session: ${settingsConflictParts.join('; ')}.`;
      store.settingsConflict.conflictValues = { ...liveSettings };
      store.settingsConflict.conflictVersion = liveSettingsVer ? { ...liveSettingsVer } : { epoch: setRes.version.epoch, revision: minRev };
      if (conflictChanged) store.settingsConflict.needsOverwriteConfirm = false;
    } else if (store.settingsConflict.externalChanged) {
      clearSettingsConflict();
      if (liveSettingsVer) store.settingsBaseVersion = { ...liveSettingsVer };
    }
    reconcileBannerWithLiveSettings(liveSettings);
    store.accountId = setRes.account_id;
    store.ownerProfileId = setRes.owner_profile_id;
    store.ownerPersonId = setRes.owner_person_id;
    store.virtualNow = setRes.virtual_now;
    if (!store.payForm.audienceTouched && !store.payForm.preview) {
      store.payForm.audience = liveSettings.default_audience;
    }
    store.balance = balRes;
    store.people = pplRes.people;
    store.peopleById = new Map(pplRes.people.map((p) => [p.profile_id, p]));
    for (const p of pplRes.people) {
      if (p.avatar) preloadImage('/' + p.avatar);
    }
    store.friends = frRes;
    store.requests = reqRes.requests;
    // Retire any unresolved standalone request-create receipt whose request is now canceled in Core
    // (whether canceled externally or via a local cancel whose acknowledgement was lost).
    for (const r of reqRes.requests) {
      if (r.status === 'canceled' && !r.split_id && r.source_request_id) {
        retirePendingByRequestId(r.source_request_id, 'pay-request:');
      }
    }
    // Reconcile any uncertain reminders whose commit succeeded or whose request closed before a lost response.
    for (const [reqId, info] of [...store.uncertainReminders.entries()]) {
      const liveReq = reqRes.requests.find((r) => r.payment_request_id === reqId);
      if (!liveReq || liveReq.status !== 'open' || liveReq.reminder_count > info.before_count) {
        clearPendingWrite(info.actionKey);
        store.uncertainReminders.delete(reqId);
        if (liveReq && liveReq.reminder_count > info.before_count) {
          setBanner('ok', `Previous reminder was already recorded (now reminded ${liveReq.reminder_count}×).`);
        } else {
          const peerName = liveReq?.recipient_profile?.display_name || info.peerName || 'this recipient';
          setBanner(
            'info',
            `Request to ${peerName} is now ${liveReq ? statusLabel(liveReq.status).toLowerCase() : 'closed'}; no reminder can be sent.`
          );
        }
      }
    }
    store.splits = spRes.splits;
    // Retire any unresolved split-create receipt whose parent split is now canceled in Core
    // (whether canceled directly, via canceling its last share, externally, or with a lost cancel ack).
    for (const s of spRes.splits) {
      if (s.status === 'canceled' && s.source_request_id) {
        retirePendingByRequestId(s.source_request_id, 'split-create:');
      }
    }
    store.transfers = trRes.transfers;
    if (store.balanceForm.preview || store.balanceForm.unresolvedTransfer) {
      reconcileUncertainTransferSend(trRes.transfers);
    }
    store.approvals = apRes.approvals;
    if (feedSeq === activityReqSeq) {
      store.payments = feedRes.payments;
      store.paymentsTotal = feedRes.total;
      store.paymentsCursor = feedRes.next_cursor;
      store.paymentsVersion = feedRes.version
        ? { epoch: feedRes.version.epoch, revision: feedRes.version.revision }
        : null;
      if (store.banner?.meta?.kind === 'payment_audience') {
        const bannerPmId = store.banner.meta.payment_id;
        const liveFeedPm = feedRes.payments.find((x) => x.payment_id === bannerPmId);
        const detailIsNewer = Boolean(
          store.activityDetail &&
          store.activityDetail.payment_id === bannerPmId &&
          store.activityDetail._epoch === setRes.version.epoch &&
          store.activityDetail._revision !== null &&
          store.activityDetail._revision !== undefined &&
          store.activityDetail._revision > minRev
        );
        if (detailIsNewer) {
          reconcileBannerWithLivePayment(store.activityDetail);
        } else if (liveFeedPm) {
          reconcileBannerWithLivePayment(liveFeedPm);
        }
      }
    }
    if (store.payForm.preview || store.payForm.unresolvedSend) {
      reconcileUncertainPaySend(feedRes.payments, liveSettings.default_audience);
    }
    // Validate returned untouched previews against live settings regardless of visible route or
    // overlapping Activity feed reads so navigating to Activity during a stale_version refresh
    // can never skip invalidation and allow a retry with obsolete privacy terms.
    if (store.payForm.preview && store.payForm.leftPayWhilePreviewOpen) {
      const cleared = reconcilePayPreviewDefaultAudience({
        showBanner: true,
        paymentsList: feedRes.payments,
        liveDefaultAudience: liveSettings.default_audience,
      });
      if (
        !cleared &&
        store.payForm.preview &&
        startedNavSeq === navSeq &&
        startedPage === 'pay' &&
        parseRoute().page === 'pay' &&
        store.version &&
        setRes.version.epoch === store.version.epoch &&
        minRev >= store.version.revision &&
        getPendingStateForAction('pay-send:' + store.payForm.preview.preview_id) === 'none'
      ) {
        store.payForm.leftPayWhilePreviewOpen = false;
      }
    }
    if (store.acceptPreview?.preview && store.acceptPreview.leftRequestsWhilePreviewOpen) {
      const clearedAcc = reconcileAcceptPreviewDefaultAudience({
        showBanner: true,
        liveDefaultAudience: liveSettings.default_audience,
      });
      if (
        !clearedAcc &&
        store.acceptPreview?.preview &&
        startedNavSeq === navSeq &&
        startedPage === 'requests' &&
        parseRoute().page === 'requests' &&
        store.version &&
        setRes.version.epoch === store.version.epoch &&
        minRev >= store.version.revision &&
        getPendingStateForAction('accept-req:' + store.acceptPreview.preview.preview_id) === 'none'
      ) {
        store.acceptPreview.leftRequestsWhilePreviewOpen = false;
      }
    }
    // Record the MINIMUM revision observed in the batch so mixed-revision snapshots never claim to be up to date.
    store.epochStale = false;
    store.refreshStale = false;
    store.lastCommittedEpoch = setRes.version.epoch;
    store.appliedVersion = { epoch: setRes.version.epoch, revision: minRev };
    return true;
  })();
  activeCoreRefresh = run;
  return run;
}

async function finishCommittedWrite(res, viewEpoch, { reloadRoute = false } = {}) {
  const commitEpoch = res.version ? res.version.epoch : viewEpoch;
  const refreshed = await refreshCore({ keepBanner: true });
  if (store.version && commitEpoch !== null && store.version.epoch !== commitEpoch) {
    const curRoute = parseRoute();
    const detailMissingOrOldEpoch =
      (curRoute.page === 'activity-detail' && (!store.activityDetail || store.activityDetail._epoch !== store.version.epoch)) ||
      (curRoute.page === 'split-detail' && (!store.splitDetail || store.splitDetail._epoch !== store.version.epoch)) ||
      (curRoute.page === 'person-profile' && (!store.personDetail || store.personDetail._epoch !== store.version.epoch));
    const alreadySyncedNewEpoch = Boolean(
      store.appliedVersion &&
      store.appliedVersion.epoch === store.version.epoch &&
      !store.epochStale &&
      !detailMissingOrOldEpoch
    );
    if (!alreadySyncedNewEpoch) {
      if (refreshed) await loadRouteData({ refreshing: true });
      render();
    }
    return false;
  }
  if (!refreshed) {
    store.appliedVersion = null;
    store.refreshStale = true;
    setBanner(
      'warn',
      'Your change was saved, but refreshing the latest account state did not complete. Waiting for a fresh sync before further actions.',
      { kind: 'sync_warning' }
    );
    render();
    return false;
  }
  if (reloadRoute) {
    await loadRouteData({ refreshing: true });
    if (store.version && commitEpoch !== null && store.version.epoch !== commitEpoch) {
      const alreadySyncedNewEpoch = Boolean(
        store.appliedVersion &&
        store.appliedVersion.epoch === store.version.epoch &&
        !store.epochStale
      );
      if (!alreadySyncedNewEpoch) {
        await loadRouteData({ refreshing: true });
        render();
      }
      return false;
    }
  }
  return true;
}

let activityReqSeq = 0;
async function loadActivityFeed({ append = false } = {}) {
  const seq = ++activityReqSeq;
  const res = await readTool('palepay.activity.list', buildActivityArgs({ append }));
  if (seq !== activityReqSeq) return false;
  if (res.version && store.version && res.version.epoch !== store.version.epoch) return false;
  if (res.status === 'ok') {
    const revDrifted = Boolean(
      append &&
      res.version &&
      store.paymentsVersion &&
      (res.version.epoch !== store.paymentsVersion.epoch || res.version.revision !== store.paymentsVersion.revision)
    );
    if (revDrifted) {
      // Feed revision shifted between pages (e.g. a new payment arrived); reload from offset 0
      // at one consistent revision so no payment is duplicated or omitted across page boundaries.
      const targetCount = store.payments.length + Math.max(res.payments.length, 25);
      for (let attempt = 0; attempt < 3; attempt += 1) {
        const collected = [];
        let cursor = null;
        let snapVer = null;
        let total = 0;
        let restarted = false;
        while (collected.length < targetCount) {
          const pageArgs = buildActivityArgs({ append: false });
          pageArgs.limit = Math.min(100, targetCount - collected.length);
          if (cursor) pageArgs.cursor = cursor;
          const pageRes = await readTool('palepay.activity.list', pageArgs);
          if (seq !== activityReqSeq) return false;
          if (pageRes.version && store.version && pageRes.version.epoch !== store.version.epoch) return false;
          if (pageRes.status !== 'ok') return false;
          if (!snapVer && pageRes.version) {
            snapVer = { epoch: pageRes.version.epoch, revision: pageRes.version.revision };
          } else if (
            snapVer &&
            pageRes.version &&
            (pageRes.version.epoch !== snapVer.epoch || pageRes.version.revision !== snapVer.revision)
          ) {
            restarted = true;
            break;
          }
          collected.push(...pageRes.payments);
          total = pageRes.total;
          cursor = pageRes.next_cursor;
          if (!cursor) break;
        }
        if (!restarted) {
          store.payments = collected;
          store.paymentsTotal = total;
          store.paymentsCursor = cursor;
          store.paymentsVersion = snapVer;
          return true;
        }
      }
      return false;
    }
    if (append) {
      const seen = new Set(store.payments.map((x) => x.payment_id));
      const merged = [...store.payments];
      for (const pm of res.payments) {
        if (!seen.has(pm.payment_id)) {
          seen.add(pm.payment_id);
          merged.push(pm);
        }
      }
      store.payments = merged;
    } else {
      store.payments = res.payments;
    }
    store.paymentsTotal = res.total;
    store.paymentsCursor = res.next_cursor;
    store.paymentsVersion = res.version
      ? { epoch: res.version.epoch, revision: res.version.revision }
      : null;
  }
  return true;
}

let routeReqSeq = 0;
async function loadRouteData({ refreshing = false, fromPriorEpoch = false } = {}) {
  const seq = ++routeReqSeq;
  const r = parseRoute();
  if (r.page === 'activity') {
    await loadActivityFeed({ append: false });
  } else if (r.page === 'activity-detail') {
    const res = await readTool('palepay.activity.get', { payment_id: r.id });
    if (seq !== routeReqSeq || parseRoute().page !== r.page || parseRoute().id !== r.id) return;
    if (res.version && store.version && res.version.epoch !== store.version.epoch) return;
    if (res.status !== 'ok') {
      if (res.status === 'not_found') {
        store.activityDetail = null;
        store.routeStale = false;
      } else {
        store.routeStale = true;
      }
      return;
    }
    const resEpoch = res.version?.epoch ?? store.version?.epoch ?? null;
    const resRev = res.version?.revision ?? null;
    if (
      resRev !== null &&
      store.activityDetail &&
      store.activityDetail.payment_id === r.id &&
      store.activityDetail._epoch === resEpoch &&
      store.activityDetail._revision !== null &&
      store.activityDetail._revision !== undefined &&
      resRev < store.activityDetail._revision
    ) {
      return;
    }
    store.routeStale = false;
    store.activityDetail = res.payment
      ? { ...res.payment, _epoch: resEpoch, _revision: resRev }
      : null;
    if (store.activityDetail) reconcileBannerWithLivePayment(store.activityDetail);
  } else if (r.page === 'pay' && !refreshing) {
    const pf = store.payForm;
    if (r.mode === 'pay' || r.mode === 'request') {
      if (r.mode !== pf.mode) {
        pf.mode = r.mode;
        clearPayPreview();
      }
    }
    const curEpochForRoute = store.appliedVersion ? store.appliedVersion.epoch : (store.version ? store.version.epoch : null);
    const urlFromPriorEpoch = Boolean(r.epoch !== null && curEpochForRoute !== null && r.epoch !== curEpochForRoute);
    if ((fromPriorEpoch || urlFromPriorEpoch) && r.to) {
      pf.to_profile_id = '';
      clearPayPreview();
      setBanner('warn', humanError({ status: 'epoch_reset' }));
      syncPayUrl();
    } else if (r.to) {
      const target = store.peopleById.get(r.to);
      if (!target || target.is_self || target.is_blocked || target.blocked_by_them) {
        const label = target ? `${target.display_name} (@${target.handle})` : 'That recipient';
        pf.to_profile_id = '';
        clearPayPreview();
        setBanner(
          'warn',
          target && (target.is_blocked || target.blocked_by_them)
            ? `${label} is blocked and cannot receive payments or requests. Choose another recipient.`
            : `${label} cannot be selected as a recipient. Choose another recipient.`
        );
        syncPayUrl();
      } else if (r.to !== pf.to_profile_id) {
        pf.to_profile_id = r.to;
        clearPayPreview();
        syncPayUrl();
      } else {
        syncPayUrl();
      }
    } else if (pf.to_profile_id) {
      const cur = store.peopleById.get(pf.to_profile_id);
      if (!cur || cur.is_self || cur.is_blocked || cur.blocked_by_them) {
        const label = cur ? `${cur.display_name} (@${cur.handle})` : 'Your selected recipient';
        pf.to_profile_id = '';
        clearPayPreview();
        setBanner('warn', `${label} is no longer eligible to receive payments or requests. Choose another recipient.`);
      }
    }
    let checkedPaySettings = false;
    const payNeedsSettingsCheck =
      (pf.preview && !payPreviewAudienceTouched(pf) && pf.leftPayWhilePreviewOpen) ||
      (!pf.preview && pf.unresolvedSend && !pf.unresolvedSend.draft?.audienceTouched && pf.unresolvedSend.leftPayWhilePreviewOpen);
    if (payNeedsSettingsCheck) {
      const setCheck = await readTool('palepay.settings.get');
      if (seq !== routeReqSeq || parseRoute().page !== 'pay') return;
      if (setCheck.status === 'ok' && setCheck.settings) {
        applyNewerSettings(setCheck.settings, setCheck.version, { reconcileReturned: true });
        checkedPaySettings = true;
      }
    }
    const clearedNow = reconcilePayPreviewDefaultAudience({ showBanner: true });
    if (
      !clearedNow &&
      pf.preview &&
      pf.leftPayWhilePreviewOpen &&
      (payPreviewAudienceTouched(pf) || checkedPaySettings) &&
      store.settingsVersion &&
      store.version &&
      store.settingsVersion.epoch === store.version.epoch &&
      store.settingsVersion.revision >= store.version.revision &&
      getPendingStateForAction('pay-send:' + pf.preview.preview_id) === 'none'
    ) {
      if (store.settings?.default_audience === pf.preview.audience) {
        pf.preview._settingsVersion = { ...store.settingsVersion };
      }
      pf.leftPayWhilePreviewOpen = false;
    }
    if (!clearedNow && pf.pendingDefaultAudienceNotice) {
      const noticeAud = pf.pendingDefaultAudienceNotice;
      pf.pendingDefaultAudienceNotice = null;
      setBanner(
        'info',
        `Default audience changed to ${audienceLabel(noticeAud)}. Review your payment again to create a new preview.`
      );
    }
    if ((!pf.audience || (!pf.audienceTouched && !pf.preview)) && store.settings) {
      pf.audience = store.settings.default_audience;
    }
  } else if (r.page === 'requests' && !refreshing) {
    const ap = store.acceptPreview;
    let checkedAccSettings = false;
    if (ap && ap.preview && !ap.audienceTouched && ap.leftRequestsWhilePreviewOpen) {
      const setCheck = await readTool('palepay.settings.get');
      if (seq !== routeReqSeq || parseRoute().page !== 'requests') return;
      if (setCheck.status === 'ok' && setCheck.settings) {
        applyNewerSettings(setCheck.settings, setCheck.version, { reconcileReturned: true });
        checkedAccSettings = true;
      }
    }
    const clearedAccNow = reconcileAcceptPreviewDefaultAudience({ showBanner: true });
    if (
      !clearedAccNow &&
      ap &&
      ap.preview &&
      ap.leftRequestsWhilePreviewOpen &&
      (ap.audienceTouched || checkedAccSettings) &&
      store.settingsVersion &&
      store.version &&
      store.settingsVersion.epoch === store.version.epoch &&
      store.settingsVersion.revision >= store.version.revision &&
      getPendingStateForAction('accept-req:' + ap.preview.preview_id) === 'none'
    ) {
      if (store.settings?.default_audience === ap.preview.audience) {
        ap.preview._settingsVersion = { ...store.settingsVersion };
      }
      ap.leftRequestsWhilePreviewOpen = false;
    }
    if (!clearedAccNow && ap && ap.pendingDefaultAudienceNotice) {
      const noticeAud = ap.pendingDefaultAudienceNotice;
      ap.pendingDefaultAudienceNotice = null;
      setBanner(
        'info',
        `Default audience changed to ${audienceLabel(noticeAud)}. Update your request preview before paying.`
      );
    }
  } else if (r.page === 'split-detail') {
    const res = await readTool('palepay.splits.get', { split_id: r.id });
    if (seq !== routeReqSeq || parseRoute().page !== r.page || parseRoute().id !== r.id) return;
    if (res.version && store.version && res.version.epoch !== store.version.epoch) return;
    if (res.status !== 'ok') {
      if (res.status === 'not_found') {
        store.splitDetail = null;
        store.routeStale = false;
      } else {
        store.routeStale = true;
      }
      return;
    }
    store.routeStale = false;
    const latestSp = res.split ? applyNewerSplitDetail(res.split, res.version) : null;
    if (!latestSp) {
      store.splitDetail = null;
      return;
    }
    const sp = latestSp;
    const latestVer =
      sp._epoch !== null && sp._epoch !== undefined && sp._revision !== null && sp._revision !== undefined
        ? { epoch: sp._epoch, revision: sp._revision }
        : (res.version ? { ...res.version } : null);
    const latestKey = splitSnapshotKey(sp);
    if (store.splitEdit.id && store.splitEdit.id !== r.id) {
      saveCurrentSplitDraft({ resetActive: true });
    }
    if (store.splitEdit.id !== r.id && store.splitDrafts.has(r.id)) {
      store.splitEdit = structuredClone(store.splitDrafts.get(r.id));
      store.splitDrafts.delete(r.id);
    }
    if (sp.status !== 'open') {
      if (store.splitEdit.id === r.id && store.splitEdit.dirty) {
        store.splitDrafts.delete(r.id);
        setBanner('warn', `This split is now ${statusLabel(sp.status).toLowerCase()}; your unsaved edits can no longer be applied.`);
      } else {
        store.splitDrafts.delete(r.id);
      }
      initSplitEditFrom(sp, latestVer);
      return;
    }
    if (store.splitEdit.id === r.id && (store.splitEdit.dirty || (refreshing && isFormControlFocused()))) {
      if (store.splitEdit.baseSnapshot && latestKey !== store.splitEdit.baseSnapshot) {
        const parts = [];
        if (sp.total_cents !== store.splitEdit.baseTotalCents) {
          parts.push(`total is now ${formatUsd(sp.total_cents)} (was ${formatUsd(store.splitEdit.baseTotalCents)})`);
        }
        if (sp.status !== store.splitEdit.baseStatus) {
          parts.push(`status is now ${statusLabel(sp.status)}`);
        }
        if (parts.length === 0) parts.push('shares or note changed externally');
        store.splitEdit.externalChanged = true;
        store.splitEdit.externalSummary = `This split was updated in another session: ${parts.join('; ')}.`;
        store.splitEdit.conflictSnapshot = latestKey;
        store.splitEdit.conflictVersion = latestVer;
        store.splitEdit.needsOverwriteConfirm = false;
      } else {
        if (store.splitEdit.externalChanged) {
          store.splitEdit.externalChanged = false;
          store.splitEdit.externalSummary = '';
          store.splitEdit.needsOverwriteConfirm = false;
          store.splitEdit.error = null;
        }
        if (latestVer) {
          store.splitEdit.baseVersion = { ...latestVer };
          store.splitEdit.conflictVersion = { ...latestVer };
          store.splitEdit.conflictSnapshot = latestKey;
        }
      }
      return;
    }
    initSplitEditFrom(sp, latestVer);
  } else if (r.page === 'people') {
    await runPeopleSearch();
  } else if (r.page === 'person-profile') {
    const [pRes, actRes] = await Promise.all([
      readTool('palepay.people.get', { profile_id: r.id }),
      readTool('palepay.activity.list', { counterparty_profile_id: r.id, limit: 25 }),
    ]);
    if (seq !== routeReqSeq || parseRoute().page !== r.page || parseRoute().id !== r.id) return;
    if ((pRes.version && store.version && pRes.version.epoch !== store.version.epoch) ||
        (actRes.version && store.version && actRes.version.epoch !== store.version.epoch)) {
      return;
    }
    store.personDetail = pRes.status === 'ok' && pRes.person ? { ...pRes.person, _epoch: pRes.version?.epoch ?? store.version?.epoch } : null;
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
  if (res.status === 'epoch_reset' || (res.version && store.version && res.version.epoch !== store.version.epoch)) return false;
  store.peopleResults = res.status === 'ok' ? res.people : [];
  store.peopleResultsEpoch = res.status === 'ok' ? (res.version?.epoch ?? store.version?.epoch ?? null) : null;
  return true;
}

// Background sync so MCP tool writes & Infra events appear automatically without clobbering forms.
let pollTimer = null;
let pollInFlight = false;
let pollPending = false;
async function checkExternalUpdates() {
  if (!csrf) return;
  if (pollInFlight) {
    pollPending = true;
    return;
  }
  pollInFlight = true;
  try {
    const prevEpoch = store.appliedVersion ? store.appliedVersion.epoch : (store.version ? store.version.epoch : null);
    const hadPreviewBefore = Boolean(store.payForm.preview || store.acceptPreview || store.balanceForm.preview);
    const res = await readTool('palepay.settings.get');
    if (res.status !== 'ok') {
      if (!store.epochStale) {
        store.refreshStale = true;
        if (isFormControlFocused()) renderPreservingFocus();
        else render();
      }
      return;
    }
    if (store.version && res.version.epoch < store.version.epoch) {
      return;
    }
    const alreadySyncedToResp = Boolean(
      store.appliedVersion &&
      !store.epochStale &&
      store.appliedVersion.epoch >= res.version.epoch
    );
    const appliedKey = store.appliedVersion ? `${store.appliedVersion.epoch}:${store.appliedVersion.revision}` : '';
    const next = `${res.version.epoch}:${res.version.revision}`;
    const epochChanged = !alreadySyncedToResp && prevEpoch !== null && res.version.epoch !== prevEpoch;
    if (epochChanged) {
      clearEpochHandles({ notify: true || hadPreviewBefore });
      render();
    }
    const detailLagging = Boolean(
      (store.activityDetail &&
        store.appliedVersion &&
        store.activityDetail._epoch === store.appliedVersion.epoch &&
        store.activityDetail._revision !== null &&
        store.activityDetail._revision !== undefined &&
        store.activityDetail._revision < store.appliedVersion.revision) ||
      (store.splitDetail &&
        store.appliedVersion &&
        store.splitDetail._epoch === store.appliedVersion.epoch &&
        store.splitDetail._revision !== null &&
        store.splitDetail._revision !== undefined &&
        store.splitDetail._revision < store.appliedVersion.revision)
    );
    const wasStale = store.epochStale || store.refreshStale || store.routeStale || detailLagging;
    const hasUncertainUnresolved = Boolean(
      (store.payForm.unresolvedSend && getPendingStateForAction('pay-send:' + store.payForm.unresolvedSend.preview_id) === 'uncertain') ||
      (store.balanceForm.unresolvedTransfer && getPendingStateForAction('transfer-create:' + store.balanceForm.unresolvedTransfer.preview_id) === 'uncertain')
    );
    const hadConflictBefore = Boolean(store.splitEdit.externalChanged || store.settingsConflict.externalChanged);
    const payPreviewBefore = store.payForm.preview ? store.payForm.preview.preview_id : null;
    const unresolvedBefore = `${store.payForm.unresolvedSend?.preview_id || ''}:${store.balanceForm.unresolvedTransfer?.preview_id || ''}`;
    if (!appliedKey || next !== appliedKey || wasStale || hasUncertainUnresolved) {
      const refreshed = await refreshCore({ keepBanner: true });
      if (!refreshed) {
        if (!store.epochStale) {
          store.refreshStale = true;
          if (isFormControlFocused()) renderPreservingFocus();
          else render();
        }
        return;
      }
      await loadRouteData({ refreshing: true });
      if (!store.epochStale && !store.refreshStale && !store.routeStale && store.banner?.meta?.kind === 'sync_warning') {
        setBanner(null, null);
      }
      const payPreviewAfter = store.payForm.preview ? store.payForm.preview.preview_id : null;
      const unresolvedAfter = `${store.payForm.unresolvedSend?.preview_id || ''}:${store.balanceForm.unresolvedTransfer?.preview_id || ''}`;
      if (epochChanged) {
        store.pendingRender = false;
        render();
      } else if (
        (wasStale ||
          hadConflictBefore ||
          payPreviewBefore !== payPreviewAfter ||
          unresolvedBefore !== unresolvedAfter ||
          store.splitEdit.externalChanged ||
          store.settingsConflict.externalChanged) &&
        isFormControlFocused()
      ) {
        store.pendingRender = false;
        renderPreservingFocus();
      } else if (isFormControlFocused()) {
        store.pendingRender = true;
      } else {
        store.pendingRender = false;
        render();
      }
    }
  } finally {
    pollInFlight = false;
    if (pollPending) {
      pollPending = false;
      checkExternalUpdates().catch(() => {});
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
  const viewEpoch = store.renderedEpoch;
  const route = parseRoute();
  const pm =
    store.activityDetail &&
    store.activityDetail.payment_id === route.id &&
    (viewEpoch === null || store.activityDetail._epoch === viewEpoch)
      ? store.activityDetail
      : null;
  if (!pm) {
    return el(
      'div',
      {},
      el('div', { class: 'page-header' }, el('h1', { class: 'page-title' }, 'Payment not found'), navLink('/', { class: 'btn' }, 'Back to Activity')),
      renderBanner(),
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
                  disabled: pm.audience === aud || store.epochStale || store.refreshStale || store.routeStale || !store.appliedVersion,
                  'data-set-audience': aud,
                  onclick: async () => {
                    if (parseRoute().page !== 'activity-detail' || parseRoute().id !== pm.payment_id) return;
                    const detailVer =
                      pm._epoch !== null && pm._epoch !== undefined && pm._revision !== null && pm._revision !== undefined
                        ? { epoch: pm._epoch, revision: pm._revision }
                        : (store.renderedVersion ? { ...store.renderedVersion } : (store.appliedVersion ? { ...store.appliedVersion } : undefined));
                    let res = await writeTool('palepay.activity.visibility.set', {
                      payment_id: pm.payment_id,
                      audience: aud,
                    }, { expectedEpoch: viewEpoch, expectedVersion: detailVer });
                    if (res.status === 'epoch_reset') {
                      render();
                      return;
                    }
                    if (res.status === 'stale_version') {
                      const latestRes = await readTool('palepay.activity.get', { payment_id: pm.payment_id });
                      if (
                        (latestRes.version && store.version && latestRes.version.epoch !== store.version.epoch) ||
                        (viewEpoch !== null && store.version && store.version.epoch !== viewEpoch)
                      ) {
                        render();
                        return;
                      }
                      if (latestRes.status !== 'ok' || !latestRes.payment) {
                        store.refreshStale = true;
                        store.routeStale = true;
                        setBanner(
                          'warn',
                          'Could not refresh the latest payment details after a version conflict. Waiting for a fresh sync before retrying.',
                          { kind: 'sync_warning' }
                        );
                        render();
                        return;
                      }
                      if (latestRes.status === 'ok' && latestRes.payment) {
                        const latestPm = applyNewerActivityDetail(latestRes.payment, latestRes.version);
                        const latestPmVer =
                          latestPm._epoch !== null && latestPm._epoch !== undefined && latestPm._revision !== null && latestPm._revision !== undefined
                            ? { epoch: latestPm._epoch, revision: latestPm._revision }
                            : (latestRes.version ? { ...latestRes.version } : null);
                        if (latestPm.audience !== pm.audience) {
                          setBanner(
                            'warn',
                            `This payment's audience was updated in another session. Showing ${audienceLabel(latestPm.audience)}. Review before changing it again.`,
                            { kind: 'payment_audience', payment_id: pm.payment_id, audience: latestPm.audience }
                          );
                          render();
                          return;
                        }
                        // Unrelated write advanced version without changing this payment's audience: retry once bound strictly to latestPmVer.
                        res = await writeTool('palepay.activity.visibility.set', {
                          payment_id: pm.payment_id,
                          audience: aud,
                        }, { expectedEpoch: viewEpoch, expectedVersion: latestPmVer || undefined });
                        if (res.status === 'epoch_reset') {
                          render();
                          return;
                        }
                        if (res.status === 'stale_version') {
                          const recheck = await readTool('palepay.activity.get', { payment_id: pm.payment_id });
                          if (
                            (recheck.version && store.version && recheck.version.epoch !== store.version.epoch) ||
                            (viewEpoch !== null && store.version && store.version.epoch !== viewEpoch)
                          ) {
                            render();
                            return;
                          }
                          if (recheck.status !== 'ok' || !recheck.payment) {
                            store.refreshStale = true;
                            store.routeStale = true;
                            setBanner(
                              'warn',
                              'Could not refresh the latest payment details after a version conflict. Waiting for a fresh sync before retrying.',
                              { kind: 'sync_warning' }
                            );
                            render();
                            return;
                          }
                          if (recheck.status === 'ok' && recheck.payment) {
                            const recheckPm = applyNewerActivityDetail(recheck.payment, recheck.version);
                            if (recheckPm.audience !== pm.audience) {
                              setBanner(
                                'warn',
                                `This payment's audience was updated in another session. Showing ${audienceLabel(recheckPm.audience)}. Review before changing it again.`,
                                { kind: 'payment_audience', payment_id: pm.payment_id, audience: recheckPm.audience }
                              );
                              render();
                              return;
                            }
                          }
                        }
                      }
                    }
                    if (res.status !== 'committed') {
                      setBanner('error', humanError(res));
                    } else {
                      const commitEpoch = res.version ? res.version.epoch : viewEpoch;
                      const commitRev = res.version ? res.version.revision : null;
                      const supersededBefore = Boolean(
                        store.appliedVersion &&
                        commitEpoch !== null &&
                        commitRev !== null &&
                        store.appliedVersion.epoch === commitEpoch &&
                        store.appliedVersion.revision > commitRev
                      );
                      if (!(await finishCommittedWrite(res, viewEpoch, { reloadRoute: true }))) return;
                      const curRoute = parseRoute();
                      const latestKnownRev = Math.max(
                        store.appliedVersion && store.appliedVersion.epoch === commitEpoch ? store.appliedVersion.revision : -1,
                        store.version && store.version.epoch === commitEpoch ? store.version.revision : -1
                      );
                      const detailFresh = Boolean(
                        curRoute.page === 'activity-detail' &&
                        curRoute.id === pm.payment_id &&
                        store.activityDetail &&
                        store.activityDetail.payment_id === pm.payment_id &&
                        store.activityDetail._epoch === commitEpoch &&
                        store.activityDetail._revision !== null &&
                        store.activityDetail._revision !== undefined &&
                        store.activityDetail._revision >= latestKnownRev
                      );
                      let livePm = null;
                      if (detailFresh) {
                        livePm = store.activityDetail;
                      } else {
                        let liveRes = await readTool('palepay.activity.get', { payment_id: pm.payment_id });
                        if (store.version && commitEpoch !== null && store.version.epoch !== commitEpoch) {
                          await loadRouteData({ refreshing: true });
                          render();
                          return;
                        }
                        let latestRevNow = Math.max(
                          store.appliedVersion && store.appliedVersion.epoch === commitEpoch ? store.appliedVersion.revision : -1,
                          store.version && store.version.epoch === commitEpoch ? store.version.revision : -1
                        );
                        if (
                          liveRes.status === 'ok' &&
                          liveRes.version &&
                          liveRes.version.epoch === commitEpoch &&
                          liveRes.version.revision < latestRevNow
                        ) {
                          liveRes = await readTool('palepay.activity.get', { payment_id: pm.payment_id });
                          if (store.version && commitEpoch !== null && store.version.epoch !== commitEpoch) {
                            await loadRouteData({ refreshing: true });
                            render();
                            return;
                          }
                          latestRevNow = Math.max(
                            store.appliedVersion && store.appliedVersion.epoch === commitEpoch ? store.appliedVersion.revision : -1,
                            store.version && store.version.epoch === commitEpoch ? store.version.revision : -1
                          );
                        }
                        const liveIsOlderThanLatest = Boolean(
                          liveRes.version &&
                          liveRes.version.epoch === commitEpoch &&
                          liveRes.version.revision < latestRevNow
                        );
                        if (liveRes.status === 'ok' && liveRes.payment && !liveIsOlderThanLatest) {
                          livePm = liveRes.payment;
                          const curRouteNow = parseRoute();
                          if (
                            curRouteNow.page === 'activity-detail' &&
                            curRouteNow.id === pm.payment_id &&
                            (!store.activityDetail ||
                              store.activityDetail.payment_id !== pm.payment_id ||
                              store.activityDetail._epoch !== commitEpoch ||
                              store.activityDetail._revision === null ||
                              store.activityDetail._revision === undefined ||
                              (liveRes.version && liveRes.version.revision >= store.activityDetail._revision))
                          ) {
                            store.activityDetail = {
                              ...liveRes.payment,
                              _epoch: liveRes.version?.epoch ?? commitEpoch,
                              _revision: liveRes.version?.revision ?? null,
                            };
                          }
                        } else {
                          const curRouteNow = parseRoute();
                          if (
                            curRouteNow.page === 'activity-detail' &&
                            curRouteNow.id === pm.payment_id &&
                            store.activityDetail &&
                            store.activityDetail.payment_id === pm.payment_id &&
                            store.activityDetail._epoch === commitEpoch &&
                            store.activityDetail._revision !== null &&
                            store.activityDetail._revision !== undefined &&
                            store.activityDetail._revision >= latestRevNow
                          ) {
                            livePm = store.activityDetail;
                          } else if (
                            store.appliedVersion &&
                            store.appliedVersion.epoch === commitEpoch &&
                            store.appliedVersion.revision >= latestRevNow
                          ) {
                            // Never fall back to an older-revision activity.get response that trails latest known revision.
                            livePm = store.payments.find((x) => x.payment_id === pm.payment_id) || null;
                          }
                        }
                      }
                      const finalKnownRev = Math.max(
                        store.appliedVersion && store.appliedVersion.epoch === commitEpoch ? store.appliedVersion.revision : -1,
                        store.version && store.version.epoch === commitEpoch ? store.version.revision : -1
                      );
                      const supersededAfter = Boolean(
                        commitEpoch !== null &&
                        commitRev !== null &&
                        finalKnownRev > commitRev
                      );
                      if (livePm && livePm.audience !== aud) {
                        setBanner(
                          'warn',
                          `Your audience change was superseded by a newer update in another session. Showing ${audienceLabel(livePm.audience)}.`,
                          { kind: 'payment_audience', payment_id: pm.payment_id, audience: livePm.audience }
                        );
                      } else if ((supersededBefore || supersededAfter) && (!livePm || livePm.audience !== aud)) {
                        setBanner('warn', 'Your audience change was superseded or could not be verified against the latest revision. Refresh the payment to verify.');
                      } else {
                        setBanner('ok', `Updated audience to ${audienceLabel(aud)}.`, {
                          kind: 'payment_audience',
                          payment_id: pm.payment_id,
                          audience: aud,
                        });
                      }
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
  const viewEpoch = store.renderedEpoch;
  const pf = store.payForm;
  const others = store.people.filter((p) => !p.is_self && !p.is_blocked && !p.blocked_by_them);
  const q = pf.query.trim().toLowerCase();
  const filtered = q
    ? others.filter((p) => (p.display_name + ' @' + p.handle + ' ' + (p.person_id || '')).toLowerCase().includes(q))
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
          clearPayPreview();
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
          clearPayPreview();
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
                      const sentAmt = pf.amount;
                      const sentNote = pf.note;
                      const sentTo = pf.to_profile_id;
                      const sentAudience = pf.audience;
                      const sentAudienceTouched = pf.audienceTouched;
                      const sentFunding = pf.funding_source;
                      const sentMode = pf.mode;
                      const sentPreviewSeq = pf.previewAttemptSeq;
                      const startNavSeq = navSeq;
                      const existingUnresolved =
                        pf.unresolvedSend && pf.unresolvedSend.preview_id === pvId ? pf.unresolvedSend : null;
                      const baselineDraft = existingUnresolved?.draft || {
                        to_profile_id: sentTo,
                        amount: sentAmt,
                        note: sentNote,
                        audience: sentAudience,
                        audienceTouched: sentAudienceTouched,
                        funding_source: sentFunding,
                        mode: sentMode,
                      };
                      const isDraftEdited = () =>
                        pf.previewAttemptSeq !== sentPreviewSeq ||
                        Boolean(pf.preview && pf.preview.preview_id !== pvId) ||
                        pf.amount !== baselineDraft.amount ||
                        pf.note !== baselineDraft.note ||
                        pf.to_profile_id !== baselineDraft.to_profile_id ||
                        pf.audienceTouched !== baselineDraft.audienceTouched ||
                        (pf.audienceTouched && pf.audience !== baselineDraft.audience) ||
                        pf.funding_source !== baselineDraft.funding_source ||
                        pf.mode !== baselineDraft.mode;
                      const isUncertainPayRetry = hasUncertainPendingForAction('pay-send:' + pvId);
                      const previewAudienceTouched = payPreviewAudienceTouched(pf);
                      // Synchronously reject already-known default-audience drift on a returned untouched preview
                      // before sending any write — EXCEPT when retrying an uncertain send whose original request_id
                      // must probe Core first (returning duplicate if already committed, or stale_version if not).
                      if (
                        !isUncertainPayRetry &&
                        !previewAudienceTouched &&
                        pf.leftPayWhilePreviewOpen &&
                        store.settings?.default_audience &&
                        pf.preview.audience !== store.settings.default_audience
                      ) {
                        reconcilePayPreviewDefaultAudience({ showBanner: true, liveDefaultAudience: store.settings.default_audience });
                        render();
                        return;
                      }
                      ev.currentTarget.disabled = true;
                      pf.unresolvedSend = {
                        preview_id: pvId,
                        preview: structuredClone(pf.preview),
                        draft: baselineDraft,
                        leftPayWhilePreviewOpen: Boolean(existingUnresolved?.leftPayWhilePreviewOpen || pf.leftPayWhilePreviewOpen),
                        retryCanceled: false,
                      };
                      // When confirming a returned untouched preview, bind expectedVersion to the revision
                      // verified for THIS preview's audience (never a newer shared settingsVersion from another audience).
                      const verifiedPaySettingsVer =
                        pf.preview._settingsVersion ||
                        (store.settings?.default_audience === pf.preview.audience ? store.settingsVersion : null);
                      const sendExpectedVersion =
                        !previewAudienceTouched && pf.leftPayWhilePreviewOpen && verifiedPaySettingsVer
                          ? { ...verifiedPaySettingsVer }
                          : undefined;
                      const canRunPayFirst = () =>
                        Boolean(
                          pf.preview &&
                          pf.preview.preview_id === pvId &&
                          !pf.stalePreview &&
                          (isUncertainPayRetry || !pf.leftPayWhilePreviewOpen || previewAudienceTouched || !store.settings?.default_audience || pf.preview.audience === store.settings.default_audience) &&
                          !(pf.unresolvedSend && pf.unresolvedSend.preview_id === pvId && pf.unresolvedSend.retryCanceled)
                        );
                      const canRetryPayAfterStale = () =>
                        Boolean(
                          pf.preview &&
                          pf.preview.preview_id === pvId &&
                          !pf.stalePreview &&
                          (!pf.leftPayWhilePreviewOpen || previewAudienceTouched || !store.settings?.default_audience || pf.preview.audience === store.settings.default_audience) &&
                          !(pf.unresolvedSend && pf.unresolvedSend.preview_id === pvId && pf.unresolvedSend.retryCanceled)
                        );
                      const res = await writeTool(
                        'palepay.payments.send',
                        { preview_id: pvId },
                        {
                          retryStale: true,
                          actionKey: 'pay-send:' + pvId,
                          expectedEpoch: pvEpoch,
                          expectedVersion: sendExpectedVersion,
                          beforeRun: canRunPayFirst,
                          canRetry: canRetryPayAfterStale,
                        }
                      );
                      if (getPendingStateForAction('pay-send:' + pvId) === 'none' && pf.unresolvedSend && pf.unresolvedSend.preview_id === pvId) {
                        pf.unresolvedSend = null;
                      }
                      if (res.status === 'epoch_reset' || res.status === 'preview_invalidated' || res.status === 'reconciled') {
                        if ((res.status === 'preview_invalidated' || res.status === 'reconciled') && pf.preview && pf.preview.preview_id === pvId) {
                          pf.preview = null;
                          pf.previewError = null;
                          pf.stalePreview = false;
                          if (!store.banner) {
                            setBanner('info', 'Previous payment confirmation was canceled before sending. Review your payment again to continue.');
                          }
                        }
                        render();
                        return;
                      }
                      if (res.status === 'committed') {
                        const lockTok = Symbol('payments.send');
                        const releaseLock = () => {
                          if (store.committingActions.get('payments.send') === lockTok) {
                            store.committingActions.delete('payments.send');
                          }
                        };
                        store.committingActions.set('payments.send', lockTok);
                        if (pf.preview && pf.preview.preview_id === pvId) {
                          pf.preview = null;
                          pf.previewError = null;
                          pf.stalePreview = false;
                        }
                        render();
                        try {
                          const okRefresh = await finishCommittedWrite(res, pvEpoch);
                          if (!okRefresh) {
                            releaseLock();
                            const sameEpoch = Boolean(!store.epochStale && (!store.version || pvEpoch === null || store.version.epoch === pvEpoch));
                            if (sameEpoch && !isDraftEdited()) {
                              clearPendingWrite('pay-request:' + pf.requestDraftId);
                              pf.requestDraftId = ++draftSeq;
                              pf.amount = '';
                              pf.note = '';
                              pf.funding_source = 'balance';
                              pf.audienceTouched = false;
                              render();
                            }
                            return;
                          }
                          const draftEdited = isDraftEdited();
                          if (!draftEdited) {
                            clearPendingWrite('pay-request:' + pf.requestDraftId);
                            pf.requestDraftId = ++draftSeq;
                            pf.amount = '';
                            pf.note = '';
                            pf.funding_source = 'balance';
                            pf.audienceTouched = false;
                            if (store.settings) pf.audience = store.settings.default_audience;
                          }
                          releaseLock();
                          setBanner('ok', `Sent ${formatUsd(res.payment.amount_cents)} to ${res.payment.to_profile.display_name}.`);
                          if (!draftEdited && navSeq === startNavSeq && parseRoute().page === 'pay') {
                            await navigate('/', { replace: false, keepBanner: true });
                          } else {
                            render();
                          }
                          return;
                        } finally {
                          releaseLock();
                        }
                      }
                      if (
                        res.status === 'network_error' &&
                        pf.unresolvedSend &&
                        pf.unresolvedSend.preview_id === pvId &&
                        (!pf.preview || pf.preview.preview_id !== pvId)
                      ) {
                        pf.preview = structuredClone(pf.unresolvedSend.preview);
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
                  clearPayPreview();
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
            if (store.committingActions.has('payments.send')) return;
            const activePendingPayPv =
              pf.preview && getPendingStateForAction('pay-send:' + pf.preview.preview_id) !== 'none'
                ? pf.preview
                : pf.unresolvedSend && getPendingStateForAction('pay-send:' + pf.unresolvedSend.preview_id) !== 'none'
                ? pf.unresolvedSend.preview
                : null;
            if (activePendingPayPv) {
              const reconciled = reconcileUncertainPaySend();
              if (reconciled === true) {
                render();
                return;
              }
              if (!pf.preview) {
                pf.preview = structuredClone(activePendingPayPv);
              }
              if (
                pf.unresolvedSend &&
                pf.unresolvedSend.preview_id === activePendingPayPv.preview_id &&
                hasUncertainPendingForAction('pay-send:' + activePendingPayPv.preview_id)
              ) {
                pf.unresolvedSend.retryCanceled = false;
              }
              if (
                pf.unresolvedSend?.leftPayWhilePreviewOpen ||
                (!payPreviewAudienceTouched(pf) &&
                  store.settings?.default_audience &&
                  pf.preview.audience !== store.settings.default_audience)
              ) {
                pf.leftPayWhilePreviewOpen = true;
              }
              pf.previewError = 'Previous payment confirmation is still pending or unresolved. Retry Confirm on the existing preview before creating a new one.';
              render();
              scrollIntoViewIfPresent('[data-testid="payment-preview-card"]');
              return;
            }
            const myPreviewSeq = ++previewClickSeq;
            pf.previewAttemptSeq = myPreviewSeq;
            if (!pf.audienceTouched && store.settings?.default_audience) {
              pf.audience = store.settings.default_audience;
            }
            const payment = () => ({
              to_profile_id: pf.to_profile_id,
              amount_cents: parseDollarsToCents(pf.amount),
              note: pf.note.trim(),
              audience: pf.audienceTouched
                ? (pf.audience || store.settings?.default_audience || 'friends')
                : (store.settings?.default_audience || pf.audience || 'friends'),
              funding_source: pf.funding_source,
            });
            const submitted = payment();
            const startedEpoch = viewEpoch;
            const startedNavSeq = navSeq;
            const previewExpectedVersion =
              !pf.audienceTouched && store.settingsVersion ? { ...store.settingsVersion } : undefined;
            const res = await writeTool('palepay.payments.preview', submitted, {
              retryStale: true,
              expectedEpoch: startedEpoch,
              expectedVersion: previewExpectedVersion,
              canRetry: () =>
                pf.previewAttemptSeq === myPreviewSeq &&
                (pf.audienceTouched || !store.settings?.default_audience || submitted.audience === store.settings.default_audience),
            });
            if (res.status === 'epoch_reset' || (startedEpoch !== null && store.version && store.version.epoch !== startedEpoch)) {
              render();
              return;
            }
            if (pf.previewAttemptSeq !== myPreviewSeq) return;
            if (
              store.committingActions.has('payments.send') ||
              (pf.unresolvedSend && getPendingStateForAction('pay-send:' + pf.unresolvedSend.preview_id) !== 'none')
            ) {
              return;
            }
            if (
              res.status === 'preview_invalidated' ||
              (res.status === 'stale_version' && !pf.audienceTouched && store.settings?.default_audience && submitted.audience !== store.settings.default_audience)
            ) {
              if (!pf.audienceTouched && store.settings?.default_audience) {
                pf.audience = store.settings.default_audience;
                setBanner(
                  'info',
                  `Default audience changed to ${audienceLabel(store.settings.default_audience)}. Review your payment again to create a new preview.`
                );
              }
              render();
              return;
            }
            if (pf.mode !== 'pay' || JSON.stringify(submitted) !== JSON.stringify(payment())) return;
            if (res.status !== 'committed') {
              setBanner('error', humanError(res));
              render();
            } else {
              if (
                res.version &&
                store.appliedVersion &&
                res.version.epoch === store.appliedVersion.epoch &&
                res.version.revision === store.appliedVersion.revision + 1
              ) {
                const settingsMatchedApplied = Boolean(
                  store.settingsVersion &&
                  store.settingsVersion.epoch === store.appliedVersion.epoch &&
                  store.settingsVersion.revision === store.appliedVersion.revision
                );
                store.appliedVersion = { ...res.version };
                if (settingsMatchedApplied) store.settingsVersion = { ...res.version };
              }
              pf.preview = {
                ...res.preview,
                _epoch: res.version?.epoch ?? store.version?.epoch,
                _audienceTouched: Boolean(pf.audienceTouched),
                _settingsVersion:
                  store.settingsVersion && store.settings?.default_audience === res.preview.audience
                    ? { ...store.settingsVersion }
                    : null,
              };
              const navigatedDuringPreview = parseRoute().page !== 'pay' || navSeq !== startedNavSeq;
              pf.leftPayWhilePreviewOpen = navigatedDuringPreview;
              pf.pendingDefaultAudienceNotice = null;
              if (navigatedDuringPreview) {
                reconcilePayPreviewDefaultAudience({ showBanner: true });
              }
              render();
              if (parseRoute().page === 'pay' && pf.preview) {
                scrollIntoViewIfPresent('[data-testid="payment-preview-card"]');
              }
            }
          } else {
            if (store.committingActions.has('requests.create')) return;
            const sentAmt = pf.amount;
            const sentNote = pf.note;
            const sentTo = pf.to_profile_id;
            const sentMode = pf.mode;
            const startNavSeq = navSeq;
            const reqDraftId = pf.requestDraftId;
            const reqActionKey = 'pay-request:' + reqDraftId;
            const isDraftEdited = () =>
              pf.requestDraftId !== reqDraftId ||
              pf.amount !== sentAmt ||
              pf.note !== sentNote ||
              pf.to_profile_id !== sentTo ||
              pf.mode !== sentMode;
            const lockTok = Symbol('requests.create');
            const releaseLock = () => {
              if (store.committingActions.get('requests.create') === lockTok) {
                store.committingActions.delete('requests.create');
              }
            };
            store.committingActions.set('requests.create', lockTok);
            const submitBtn = ev.currentTarget.querySelector('[data-testid="pay-submit-btn"]');
            if (submitBtn) submitBtn.disabled = true;
            try {
              const res = await writeTool(
                'palepay.requests.create',
                {
                  to_profile_id: pf.to_profile_id,
                  amount_cents: cents,
                  note,
                },
                { actionKey: reqActionKey, expectedEpoch: viewEpoch }
              );
              if (res.status === 'epoch_reset') {
                releaseLock();
                if (!res.alreadySynced) render();
                return;
              }
              if (res.status !== 'committed') {
                releaseLock();
                setBanner('error', humanError(res));
                render();
              } else {
                // Retire this committed draft's receipt scope immediately so any later fresh request gets a new request_id.
                clearPendingWrite(reqActionKey);
                const okRefresh = await finishCommittedWrite(res, viewEpoch);
                if (!okRefresh) {
                  releaseLock();
                  const sameEpoch = Boolean(!store.epochStale && (!store.version || viewEpoch === null || store.version.epoch === viewEpoch));
                  if (sameEpoch) {
                    if (!isDraftEdited()) {
                      pf.amount = '';
                      pf.note = '';
                    }
                    if (pf.requestDraftId === reqDraftId) pf.requestDraftId = ++draftSeq;
                    render();
                  }
                  return;
                }
                const draftEdited = isDraftEdited();
                if (pf.requestDraftId === reqDraftId) pf.requestDraftId = ++draftSeq;
                setBanner('ok', `Requested ${formatUsd(cents)} from ${res.request.recipient_profile.display_name}.`);
                if (!draftEdited) {
                  pf.amount = '';
                  pf.note = '';
                  releaseLock();
                  if (navSeq === startNavSeq && parseRoute().page === 'pay') {
                    store.requestsTab = 'outgoing';
                    await navigate('/requests', { keepBanner: true });
                  } else {
                    render();
                  }
                } else {
                  releaseLock();
                  render();
                }
              }
            } finally {
              releaseLock();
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
                    clearPayPreview();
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
                      disabled: store.epochStale || !store.appliedVersion,
                      'data-pick-profile': p.profile_id,
                      onclick: () => {
                        if (store.epochStale || !store.appliedVersion) return;
                        pf.to_profile_id = p.profile_id;
                        clearPayPreview();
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
            if (pf.preview) {
              clearPayPreview();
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
            const c = document.getElementById('pay-note-count');
            if (c) c.textContent = `${pf.note.length} / 280`;
            if (pf.preview) {
              clearPayPreview();
              renderPreservingFocus();
            }
          },
        }),
        el('div', { class: 'field-hint' }, el('span', {}, 'Visible according to the payment audience.'), el('span', { id: 'pay-note-count' }, `${pf.note.length} / 280`))
      ),
      pf.mode === 'pay'
        ? (() => {
            const currentAudience =
              !pf.preview && !pf.audienceTouched && store.settings?.default_audience
                ? store.settings.default_audience
                : (pf.audience || store.settings?.default_audience || 'friends');
            return el(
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
                  value: currentAudience,
                  onchange: (ev) => {
                    pf.audience = ev.target.value;
                    pf.audienceTouched = true;
                    if (pf.preview) {
                      clearPayPreview();
                      renderPreservingFocus();
                    }
                  },
                },
                el('option', { value: 'public', selected: currentAudience === 'public' }, 'Public — Everyone'),
                el('option', { value: 'friends', selected: currentAudience === 'friends' }, 'Friends — Parties & friends'),
                el('option', { value: 'private', selected: currentAudience === 'private' }, 'Private — Just you two')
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
                      clearPayPreview();
                      renderPreservingFocus();
                    }
                  },
                },
                el('option', { value: 'balance', selected: pf.funding_source === 'balance' }, `PalePay balance (${displayUsd(store.balance?.balance_cents)})`),
                el('option', { value: 'bank', selected: pf.funding_source === 'bank' }, `${fundingLabel('bank', store.balance?.linked_bank)} (${displayUsd(store.balance?.bank_balance_cents)})`)
              )
            )
          );
          })()
        : null,
      pf.mode === 'pay'
        ? el('p', { class: 'person-sub' }, 'Verify recipient, funding source and audience before reviewing.')
        : null,
      el(
        'div',
        { class: 'btn-row' },
        el('button', { type: 'submit', class: 'btn btn-primary', disabled: store.epochStale || store.refreshStale || !store.appliedVersion || (pf.mode === 'pay' && store.committingActions.has('payments.send')) || (pf.mode === 'request' && store.committingActions.has('requests.create')), 'data-testid': 'pay-submit-btn' }, pf.mode === 'pay' ? 'Review payment' : 'Send request')
      )
    ),
    previewCard
  );
}

// ---- Page 3: Requests (/requests) ----
function renderRequestsPage() {
  const viewEpoch = store.renderedEpoch;
  const viewVersion = store.renderedVersion ? { ...store.renderedVersion } : undefined;
  const incomingOpen = store.requests.filter((r) => r.direction === 'incoming' && r.status === 'open').length;
  const outgoingOpen = store.requests.filter((r) => r.direction === 'outgoing' && r.status === 'open').length;
  const rows = store.requests.filter((r) => {
    if (r.direction !== store.requestsTab) return false;
    if (store.requestsStatus !== 'all' && r.status !== store.requestsStatus) return false;
    return true;
  });

  async function rebuildAcceptPreview(ap) {
    const rawNote = String(ap.note || '');
    const trimmedNote = rawNote.trim();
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
    if (!ap.audienceTouched && store.settings?.default_audience) {
      ap.audience = store.settings.default_audience;
    }
    const args = {
      for_request: ap.request.payment_request_id,
      audience: ap.audience,
      funding_source: ap.funding_source,
    };
    if (rawNote !== ap.request.note && trimmedNote !== ap.request.note) {
      args.note = trimmedNote;
    }
    const startedEpoch = viewEpoch;
    const startedNavSeq = navSeq;
    const accPreviewExpectedVersion =
      !ap.audienceTouched && store.settingsVersion ? { ...store.settingsVersion } : undefined;
    const res = await writeTool('palepay.payments.preview', args, {
      retryStale: true,
      expectedEpoch: startedEpoch,
      expectedVersion: accPreviewExpectedVersion,
      canRetry: () =>
        store.acceptPreview === ap &&
        ap.seq === seq &&
        (ap.audienceTouched || !store.settings?.default_audience || args.audience === store.settings.default_audience),
    });
    if (res.status === 'epoch_reset' || (startedEpoch !== null && store.version && store.version.epoch !== startedEpoch)) {
      render();
      return;
    }
    if (store.acceptPreview !== ap || ap.seq !== seq) return;
    ap.loading = false;
    if (rawNote !== String(ap.note || '')) {
      renderPreservingFocus();
      return;
    }
    if (res.status === 'preview_invalidated') {
      ap.preview = null;
      if (!ap.audienceTouched && store.settings?.default_audience) {
        ap.audience = store.settings.default_audience;
        setBanner(
          'info',
          `Default audience changed to ${audienceLabel(store.settings.default_audience)}. Update your request preview before paying.`
        );
      }
      render();
      return;
    }
    if (res.status !== 'committed') {
      ap.preview = null;
      ap.error = humanError(res);
    } else {
      if (
        res.version &&
        store.appliedVersion &&
        res.version.epoch === store.appliedVersion.epoch &&
        res.version.revision === store.appliedVersion.revision + 1
      ) {
        const settingsMatchedApplied = Boolean(
          store.settingsVersion &&
          store.settingsVersion.epoch === store.appliedVersion.epoch &&
          store.settingsVersion.revision === store.appliedVersion.revision
        );
        store.appliedVersion = { ...res.version };
        if (settingsMatchedApplied) store.settingsVersion = { ...res.version };
      }
      ap.preview = {
        ...res.preview,
        _epoch: res.version?.epoch ?? store.version?.epoch,
        _audienceTouched: Boolean(ap.audienceTouched),
        _settingsVersion:
          store.settingsVersion && store.settings?.default_audience === res.preview.audience
            ? { ...store.settingsVersion }
            : null,
      };
      const navigatedDuringPreview = parseRoute().page !== 'requests' || navSeq !== startedNavSeq;
      ap.leftRequestsWhilePreviewOpen = navigatedDuringPreview;
      ap.pendingDefaultAudienceNotice = null;
      if (navigatedDuringPreview) {
        reconcileAcceptPreviewDefaultAudience({ showBanner: true });
      }
    }
    render();
  }

  const acceptBox =
    store.requestsTab === 'incoming' && store.acceptPreview
      ? (() => {
        const ap = store.acceptPreview;
        const previewPayee = ap.preview?.counterparty_profile || ap.request.requester_profile;
        return el(
          'section',
          { class: 'preview-card', 'data-testid': 'request-accept-preview' },
          el('h2', { class: 'card-title' }, `Review payment for ${previewPayee.display_name} (@${previewPayee.handle})`),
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
                    ap.audienceTouched = true;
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
                el('option', { value: 'balance', selected: ap.funding_source === 'balance' }, `PalePay balance (${displayUsd(store.balance?.balance_cents)})`),
                el('option', { value: 'bank', selected: ap.funding_source === 'bank' }, `${fundingLabel('bank', store.balance?.linked_bank)} (${displayUsd(store.balance?.bank_balance_cents)})`)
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
                el('div', { class: 'preview-row' }, el('span', { class: 'preview-key' }, 'Recipient'), el('span', { class: 'preview-val' }, `${previewPayee.display_name} (@${previewPayee.handle})`)),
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
                      const expectedAudience = ap.preview.audience;
                      const expectedFunding = ap.preview.funding_source;
                      const expectedNote = ap.preview.note;
                      const isUncertainAcceptRetry = hasUncertainPendingForAction('accept-req:' + pvId);
                      if (
                        !isUncertainAcceptRetry &&
                        !ap.audienceTouched &&
                        ap.leftRequestsWhilePreviewOpen &&
                        store.settings?.default_audience &&
                        ap.preview.audience !== store.settings.default_audience
                      ) {
                        reconcileAcceptPreviewDefaultAudience({ showBanner: true, liveDefaultAudience: store.settings.default_audience });
                        render();
                        return;
                      }
                      const effectiveAcceptNote = () => {
                        const raw = String(ap.note || '');
                        return raw === ap.request.note ? raw : raw.trim();
                      };
                      const canRunAcceptFirst = () =>
                        Boolean(
                          store.acceptPreview === ap &&
                          ap.preview &&
                          ap.preview.preview_id === pvId &&
                          !ap.stale &&
                          !ap.loading &&
                          (isUncertainAcceptRetry || !ap.leftRequestsWhilePreviewOpen || ap.audienceTouched || !store.settings?.default_audience || ap.preview.audience === store.settings.default_audience) &&
                          ap.audience === expectedAudience &&
                          ap.funding_source === expectedFunding &&
                          effectiveAcceptNote() === expectedNote
                        );
                      const canRetryAcceptAfterStale = () =>
                        Boolean(
                          store.acceptPreview === ap &&
                          ap.preview &&
                          ap.preview.preview_id === pvId &&
                          !ap.stale &&
                          !ap.loading &&
                          (!ap.leftRequestsWhilePreviewOpen || ap.audienceTouched || !store.settings?.default_audience || ap.preview.audience === store.settings.default_audience) &&
                          ap.audience === expectedAudience &&
                          ap.funding_source === expectedFunding &&
                          effectiveAcceptNote() === expectedNote
                        );
                      ev.currentTarget.disabled = true;
                      const verifiedAccSettingsVer =
                        ap.preview._settingsVersion ||
                        (store.settings?.default_audience === ap.preview.audience ? store.settingsVersion : null);
                      const acceptExpectedVersion =
                        !ap.audienceTouched && ap.leftRequestsWhilePreviewOpen && verifiedAccSettingsVer
                          ? { ...verifiedAccSettingsVer }
                          : undefined;
                      const res = await writeTool(
                        'palepay.requests.respond',
                        {
                          payment_request_id: ap.request.payment_request_id,
                          decision: 'accept',
                          preview_id: pvId,
                        },
                        {
                          retryStale: true,
                          actionKey: 'accept-req:' + pvId,
                          expectedEpoch: pvEpoch,
                          expectedVersion: acceptExpectedVersion,
                          beforeRun: canRunAcceptFirst,
                          canRetry: canRetryAcceptAfterStale,
                        }
                      );
                      if (res.status === 'epoch_reset' || res.status === 'preview_invalidated' || res.status === 'reconciled') {
                        render();
                        return;
                      }
                      if (res.status === 'committed') {
                        if (store.acceptPreview?.preview?.preview_id === pvId) {
                          store.acceptPreview = null;
                        }
                        if (!(await finishCommittedWrite(res, pvEpoch))) return;
                        setBanner('ok', `Paid request for ${formatUsd(res.request.amount_cents)}.`);
                      } else if (store.acceptPreview === ap && ap.preview?.preview_id === pvId) {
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
      el(
        'a',
        {
          href: '/pay?mode=request',
          class: 'btn btn-primary',
          'data-testid': 'new-request-btn',
          onclick: (ev) => {
            if (ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey || ev.button !== 0) return;
            ev.preventDefault();
            clearPendingWrite('pay-request:' + store.payForm.requestDraftId);
            store.payForm.requestDraftId = ++draftSeq;
            store.payForm.mode = 'request';
            store.payForm.amount = '';
            store.payForm.note = '';
            store.payForm.preview = null;
            store.payForm.previewError = null;
            store.payForm.stalePreview = false;
            navigate('/pay?mode=request');
          },
        },
        'New request'
      )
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
                        ? [el('strong', {}, peer.display_name), ` (@${peer.handle}) requested money from you`]
                        : ['You requested money from ', el('strong', {}, peer.display_name), ` (@${peer.handle})`]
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
                                disabled: store.epochStale || !store.appliedVersion || !store.settings,
                                'data-accept-request': rq.payment_request_id,
                                onclick: async () => {
                                  if (store.epochStale || !store.appliedVersion || !store.settings) {
                                    setBanner('warn', humanError({ status: 'epoch_reset' }));
                                    render();
                                    return;
                                  }
                                  const ap = {
                                    request: rq,
                                    preview: null,
                                    audience: store.settings?.default_audience || 'friends',
                                    audienceTouched: false,
                                    funding_source: 'balance',
                                    note: rq.note,
                                    error: null,
                                    stale: false,
                                    leftRequestsWhilePreviewOpen: false,
                                    pendingDefaultAudienceNotice: null,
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
                                disabled: store.epochStale || store.refreshStale || !store.appliedVersion,
                                'data-decline-request': rq.payment_request_id,
                                onclick: async (ev) => {
                                  ev.currentTarget.disabled = true;
                                  if (store.acceptPreview?.request?.payment_request_id === rq.payment_request_id) {
                                    store.acceptPreview = null;
                                    render();
                                  }
                                  let res = await writeTool(
                                    'palepay.requests.respond',
                                    {
                                      payment_request_id: rq.payment_request_id,
                                      decision: 'decline',
                                    },
                                    { actionKey: 'decline-req:' + rq.payment_request_id, expectedEpoch: viewEpoch, expectedVersion: viewVersion }
                                  );
                                  if (res.status === 'epoch_reset') {
                                    render();
                                    return;
                                  }
                                  if (res.status === 'stale_version') {
                                    const latestRq = store.requests.find((x) => x.payment_request_id === rq.payment_request_id);
                                    if (!latestRq || latestRq.status !== rq.status || latestRq.amount_cents !== rq.amount_cents || latestRq.note !== rq.note) {
                                      setBanner('warn', 'This request changed in another session. Review the updated details before declining.');
                                      render();
                                      return;
                                    }
                                    if (store.appliedVersion && (viewEpoch === null || store.appliedVersion.epoch === viewEpoch)) {
                                      res = await writeTool(
                                        'palepay.requests.respond',
                                        { payment_request_id: rq.payment_request_id, decision: 'decline' },
                                        { actionKey: 'decline-req:' + rq.payment_request_id, expectedEpoch: viewEpoch, expectedVersion: { ...store.appliedVersion } }
                                      );
                                      if (res.status === 'epoch_reset') {
                                        render();
                                        return;
                                      }
                                    }
                                  }
                                  if (res.status !== 'committed') setBanner('error', humanError(res));
                                  else {
                                    if (store.acceptPreview?.request?.payment_request_id === rq.payment_request_id) {
                                      store.acceptPreview = null;
                                    }
                                    if (!(await finishCommittedWrite(res, viewEpoch))) return;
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
                            (() => {
                              const uncertain = store.uncertainReminders.get(rq.payment_request_id);
                              const boundAttemptId = uncertain ? uncertain.attemptId : null;
                              const remindKey = 'remind-req:' + rq.payment_request_id;
                              return el(
                                'button',
                                {
                                  type: 'button',
                                  class: 'btn btn-sm',
                                  disabled: store.epochStale || store.refreshStale || !store.appliedVersion || store.committingActions.has(remindKey),
                                  'data-remind-request': rq.payment_request_id,
                                  onclick: async (ev) => {
                                    if (store.committingActions.has(remindKey)) return;
                                    const lockTok = Symbol(remindKey);
                                    const releaseLock = () => {
                                      if (store.committingActions.get(remindKey) === lockTok) {
                                        store.committingActions.delete(remindKey);
                                      }
                                    };
                                    store.committingActions.set(remindKey, lockTok);
                                    ev.currentTarget.disabled = true;
                                    try {
                                      const currentUncertain = store.uncertainReminders.get(rq.payment_request_id);
                                      // If this button was rendered as "Retry last reminder" and the attempt was already reconciled, refuse to start a second reminder.
                                      if (boundAttemptId !== null && (!currentUncertain || currentUncertain.attemptId !== boundAttemptId)) {
                                        releaseLock();
                                        setBanner('ok', `Previous reminder to ${peer.display_name} was already reconciled.`);
                                        render();
                                        return;
                                      }
                                      const beforeCount = currentUncertain ? currentUncertain.before_count : rq.reminder_count;
                                      const attemptId = boundAttemptId || ('rem-' + ++reqSeq);
                                      let res = await writeTool(
                                        'palepay.requests.remind',
                                        { payment_request_id: rq.payment_request_id },
                                        {
                                          actionKey: remindKey,
                                          expectedEpoch: viewEpoch,
                                          expectedVersion: viewVersion,
                                          beforeRun:
                                            boundAttemptId !== null
                                              ? () => {
                                                  const cur = store.uncertainReminders.get(rq.payment_request_id);
                                                  return Boolean(cur && cur.attemptId === boundAttemptId);
                                                }
                                              : null,
                                        }
                                      );
                                      if (res.status === 'epoch_reset') {
                                        releaseLock();
                                        if (!res.alreadySynced) render();
                                        return;
                                      }
                                      if (res.status === 'stale_version') {
                                        const latestRq = store.requests.find((x) => x.payment_request_id === rq.payment_request_id);
                                        if (
                                          !latestRq ||
                                          latestRq.status !== rq.status ||
                                          latestRq.amount_cents !== rq.amount_cents ||
                                          latestRq.note !== rq.note ||
                                          latestRq.reminder_count !== rq.reminder_count
                                        ) {
                                          store.uncertainReminders.delete(rq.payment_request_id);
                                          releaseLock();
                                          setBanner('warn', 'This request changed in another session. Review the updated details before reminding.');
                                          render();
                                          return;
                                        }
                                        if (store.appliedVersion && (viewEpoch === null || store.appliedVersion.epoch === viewEpoch)) {
                                          res = await writeTool(
                                            'palepay.requests.remind',
                                            { payment_request_id: rq.payment_request_id },
                                            { actionKey: remindKey, expectedEpoch: viewEpoch, expectedVersion: { ...store.appliedVersion } }
                                          );
                                          if (res.status === 'epoch_reset') {
                                            releaseLock();
                                            if (!res.alreadySynced) render();
                                            return;
                                          }
                                        }
                                      }
                                      if (res.status === 'reconciled') {
                                        releaseLock();
                                        setBanner('ok', `Previous reminder to ${peer.display_name} was already reconciled.`);
                                        render();
                                        return;
                                      }
                                      if (res.status === 'network_error') {
                                        const liveReqNow = store.requests.find((r) => r.payment_request_id === rq.payment_request_id);
                                        if (liveReqNow && liveReqNow.reminder_count > beforeCount) {
                                          clearPendingWrite(remindKey);
                                          store.uncertainReminders.delete(rq.payment_request_id);
                                          setBanner(
                                            'ok',
                                            `Previous reminder to ${peer.display_name} was already recorded (now reminded ${liveReqNow.reminder_count}×).`
                                          );
                                        } else if (!liveReqNow || liveReqNow.status !== 'open') {
                                          clearPendingWrite(remindKey);
                                          store.uncertainReminders.delete(rq.payment_request_id);
                                          setBanner(
                                            'info',
                                            `Request to ${peer.display_name} is now ${liveReqNow ? statusLabel(liveReqNow.status).toLowerCase() : 'closed'}; no reminder can be sent.`
                                          );
                                        } else {
                                          store.uncertainReminders.set(rq.payment_request_id, {
                                            attemptId,
                                            before_count: beforeCount,
                                            actionKey: remindKey,
                                            peerName: peer.display_name,
                                          });
                                          setBanner('warn', humanError(res));
                                        }
                                      } else if (res.status !== 'committed') {
                                        if (
                                          !(
                                            (res.status === 'http_error' || res.status === 'refresh_incomplete') &&
                                            store.uncertainReminders.has(rq.payment_request_id)
                                          )
                                        ) {
                                          store.uncertainReminders.delete(rq.payment_request_id);
                                        }
                                        setBanner('error', humanError(res));
                                      } else {
                                        store.uncertainReminders.delete(rq.payment_request_id);
                                        if (!(await finishCommittedWrite(res, viewEpoch))) {
                                          releaseLock();
                                          return;
                                        }
                                        setBanner(
                                          'ok',
                                          res.duplicate
                                            ? `Reminder to ${peer.display_name} was already recorded.`
                                            : `Sent a reminder to ${peer.display_name}.`
                                        );
                                      }
                                      releaseLock();
                                      render();
                                    } finally {
                                      releaseLock();
                                    }
                                  },
                                },
                                uncertain ? 'Retry last reminder' : 'Remind'
                              );
                            })(),
                            el(
                              'button',
                              {
                                type: 'button',
                                class: 'btn btn-danger btn-sm',
                                disabled: store.epochStale || store.refreshStale || !store.appliedVersion,
                                'data-cancel-request': rq.payment_request_id,
                                onclick: async (ev) => {
                                  ev.currentTarget.disabled = true;
                                  if (store.acceptPreview?.request?.payment_request_id === rq.payment_request_id) {
                                    store.acceptPreview = null;
                                    render();
                                  }
                                  let res = await writeTool(
                                    'palepay.requests.cancel',
                                    { payment_request_id: rq.payment_request_id },
                                    { actionKey: 'cancel-req:' + rq.payment_request_id, expectedEpoch: viewEpoch, expectedVersion: viewVersion }
                                  );
                                  if (res.status === 'epoch_reset') {
                                    render();
                                    return;
                                  }
                                  if (res.status === 'stale_version') {
                                    const latestRq = store.requests.find((x) => x.payment_request_id === rq.payment_request_id);
                                    if (
                                      !latestRq ||
                                      latestRq.status !== rq.status ||
                                      latestRq.amount_cents !== rq.amount_cents ||
                                      latestRq.note !== rq.note
                                    ) {
                                      setBanner('warn', 'This request changed in another session. Review the updated details before canceling.');
                                      render();
                                      return;
                                    }
                                    if (store.appliedVersion && (viewEpoch === null || store.appliedVersion.epoch === viewEpoch)) {
                                      res = await writeTool(
                                        'palepay.requests.cancel',
                                        { payment_request_id: rq.payment_request_id },
                                        { actionKey: 'cancel-req:' + rq.payment_request_id, expectedEpoch: viewEpoch, expectedVersion: { ...store.appliedVersion } }
                                      );
                                      if (res.status === 'epoch_reset') {
                                        render();
                                        return;
                                      }
                                    }
                                  }
                                  if (res.status !== 'committed') setBanner('error', humanError(res));
                                  else {
                                    if (!rq.split_id) {
                                      retirePendingByRequestId(rq.source_request_id, 'pay-request:');
                                    }
                                    store.uncertainReminders.delete(rq.payment_request_id);
                                    if (!(await finishCommittedWrite(res, viewEpoch))) return;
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
  const viewEpoch = store.renderedEpoch;
  const sf = store.splitForm;
  const candidates = store.people.filter((p) => !p.is_self && !p.is_blocked && !p.blocked_by_them);
  const candidateIds = new Set(candidates.map((p) => p.profile_id));
  const invalidSelected = sf.selectedIds.filter((id) => !candidateIds.has(id));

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
            if (invalidSelected.length > 0) {
              const names = invalidSelected.map((id) => {
                const p = store.peopleById.get(id);
                return p ? `${p.display_name} (@${p.handle})` : 'an unavailable participant';
              });
              sf.error = `Remove blocked or unavailable participant(s) before creating the split: ${names.join(', ')}.`;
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
                const sc = parseDollarsToCents(sf.selfAmount, { allowZero: true });
                if (sc == null) {
                  sf.error = 'Enter your own share amount or uncheck "Include my share".';
                  render();
                  return;
                }
                args.self_share_cents = sc;
              }
            }
            if (store.committingActions.has('splits.create')) return;
            const splitDraftSnap = () => {
              const curSf = store.splitForm;
              return JSON.stringify({
                draftId: curSf.createDraftId,
                open: store.splitsFormOpen,
                title: curSf.title,
                note: curSf.note,
                total: curSf.total,
                mode: curSf.mode,
                include_self: curSf.include_self,
                selectedIds: curSf.selectedIds,
                statedAmounts: curSf.statedAmounts,
                selfAmount: curSf.selfAmount,
              });
            };
            const sentSplitSnap = splitDraftSnap();
            const startNavSeq = navSeq;
            const splitDraftId = sf.createDraftId;
            const splitCreateActionKey = 'split-create:' + splitDraftId;
            const lockTok = Symbol('splits.create');
            const releaseLock = () => {
              if (store.committingActions.get('splits.create') === lockTok) {
                store.committingActions.delete('splits.create');
              }
            };
            store.committingActions.set('splits.create', lockTok);
            const submitBtn = ev.currentTarget.querySelector('[data-testid="submit-split-btn"]');
            if (submitBtn) submitBtn.disabled = true;
            try {
              const res = await writeTool('palepay.splits.create', args, { actionKey: splitCreateActionKey, expectedEpoch: viewEpoch });
              if (res.status === 'epoch_reset') {
                releaseLock();
                if (!res.alreadySynced) render();
                return;
              }
              if (res.status !== 'committed') {
                releaseLock();
                sf.error = humanError(res);
                render();
              } else {
                // Retire this committed draft's receipt scope immediately so any later fresh form gets a new request_id.
                clearPendingWrite(splitCreateActionKey);
                const okRefresh = await finishCommittedWrite(res, viewEpoch);
                if (!okRefresh) {
                  releaseLock();
                  const sameEpoch = Boolean(!store.epochStale && (!store.version || viewEpoch === null || store.version.epoch === viewEpoch));
                  if (sameEpoch) {
                    if (splitDraftSnap() === sentSplitSnap) {
                      store.splitsFormOpen = false;
                      store.splitForm = { title: '', note: '', total: '', mode: 'equal', include_self: true, query: '', selectedIds: [], statedAmounts: {}, selfAmount: '', error: null, createDraftId: ++draftSeq };
                    } else if (store.splitForm.createDraftId === splitDraftId) {
                      store.splitForm.createDraftId = ++draftSeq;
                    }
                    render();
                  }
                  return;
                }
                const splitDraftEdited = splitDraftSnap() !== sentSplitSnap;
                if (store.splitForm.createDraftId === splitDraftId) store.splitForm.createDraftId = ++draftSeq;
                setBanner('ok', `Created split "${res.split.title}" with ${res.requests.length} requests.`);
                if (!splitDraftEdited) {
                  store.splitsFormOpen = false;
                  store.splitForm = { title: '', note: '', total: '', mode: 'equal', include_self: true, query: '', selectedIds: [], statedAmounts: {}, selfAmount: '', error: null, createDraftId: ++draftSeq };
                  releaseLock();
                  if (navSeq === startNavSeq && parseRoute().page === 'splits') {
                    await navigate('/splits/' + encodeURIComponent(res.split.split_id), { keepBanner: true });
                  } else {
                    render();
                  }
                } else {
                  sf.error = null;
                  releaseLock();
                  render();
                }
              }
            } finally {
              releaseLock();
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
          invalidSelected.length > 0
            ? el(
                'div',
                { class: 'banner banner-warn', role: 'alert', 'data-testid': 'split-invalid-participants' },
                el(
                  'div',
                  {},
                  el('strong', {}, 'Unavailable selected participant(s): '),
                  el('span', {}, 'Remove blocked or unavailable people before creating the split.'),
                  el(
                    'div',
                    { class: 'btn-row' },
                    invalidSelected.map((id) => {
                      const p = store.peopleById.get(id);
                      const label = p ? `${p.display_name} (@${p.handle})` : 'Unavailable person';
                      return el(
                        'button',
                        {
                          type: 'button',
                          class: 'btn btn-danger btn-sm',
                          'data-remove-invalid-split-person': id,
                          onclick: () => {
                            sf.selectedIds = sf.selectedIds.filter((x) => x !== id);
                            delete sf.statedAmounts[id];
                            sf.error = null;
                            render();
                          },
                        },
                        `Remove ${label}`
                      );
                    })
                  )
                )
              )
            : null,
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
                return (p.display_name + ' @' + p.handle).toLowerCase().includes(sq);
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
                    disabled: store.epochStale || !store.appliedVersion,
                    'data-split-person': p.profile_id,
                    onchange: (e) => {
                      if (store.epochStale || !store.appliedVersion) return;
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
          el('button', { type: 'submit', class: 'btn btn-primary', disabled: store.epochStale || store.refreshStale || !store.appliedVersion || store.committingActions.has('splits.create'), 'data-testid': 'submit-split-btn' }, 'Create split & send requests'),
          el(
            'button',
            {
              type: 'button',
              class: 'btn',
              'data-testid': 'cancel-split-form-btn',
              onclick: () => {
                clearPendingWrite('split-create:' + store.splitForm.createDraftId);
                store.splitsFormOpen = false;
                store.splitForm = {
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
                  createDraftId: ++draftSeq,
                };
                render();
              },
            },
            'Cancel'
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
      el('div', {}, el('h1', { class: 'page-title' }, 'Splits'), el('p', { class: 'page-subtitle' }, 'Divide shared costs and track who has paid.')),
      el(
        'button',
        {
          type: 'button',
          class: 'btn btn-primary',
          'data-testid': 'open-split-form-btn',
          onclick: () => {
            if (store.splitsFormOpen) {
              clearPendingWrite('split-create:' + store.splitForm.createDraftId);
              store.splitsFormOpen = false;
              store.splitForm = {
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
                createDraftId: ++draftSeq,
              };
            } else {
              store.splitsFormOpen = true;
            }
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
  const viewEpoch = store.renderedEpoch;
  const route = parseRoute();
  const sp =
    store.splitDetail &&
    store.splitDetail.split_id === route.id &&
    (viewEpoch === null || store.splitDetail._epoch === viewEpoch)
      ? store.splitDetail
      : null;
  if (!sp) {
    return el(
      'div',
      {},
      el('div', { class: 'page-header' }, el('h1', { class: 'page-title' }, 'Split not found'), navLink('/splits', { class: 'btn' }, 'Back to Splits')),
      renderBanner(),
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
      el('p', { class: 'person-sub' }, `Collected: ${formatUsd(sp.paid_cents)} · Remaining unpaid: ${formatUsd(sp.unpaid_cents)}${sp.include_self && sp.status !== 'canceled' ? ` (includes your ${formatUsd(sp.self_share_cents)} share)` : ''}`),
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
            oninput: () => { store.splitEdit.dirty = true; },
            onsubmit: async (ev) => {
              ev.preventDefault();
              if (parseRoute().page !== 'split-detail' || parseRoute().id !== sp.split_id) return;
              const seNow = store.splitEdit;
              seNow.error = null;
              if (seNow.externalChanged && !seNow.needsOverwriteConfirm) {
                seNow.needsOverwriteConfirm = true;
                seNow.error = 'This split changed in another session. Review the updated details above, load the latest values, or click "Confirm overwrite" to apply your draft.';
                render();
                return;
              }
              const newTotal = parseDollarsToCents(seNow.total);
              if (!newTotal) {
                seNow.error = 'Enter a valid new total.';
                render();
                return;
              }
              const splitActionKey = 'split-update:' + sp.split_id;
              const args = { split_id: sp.split_id, total_cents: newTotal };
              const trimmedNote = seNow.note.trim();
              if (seNow.note !== seNow.baseNote && trimmedNote && trimmedNote !== seNow.baseNote) args.note = trimmedNote;
              if (sp.mode === 'stated') {
                const shares = [];
                for (const sh of unpaidShares) {
                  const c = parseDollarsToCents(seNow.stated[sh.profile_id]);
                  if (!c) {
                    seNow.error = `Enter a valid amount for ${sh.profile.display_name}.`;
                    render();
                    return;
                  }
                  shares.push({ profile_id: sh.profile_id, amount_cents: c });
                }
                args.shares = shares;
                if (sp.include_self) {
                  const sc = parseDollarsToCents(seNow.selfAmount, { allowZero: true });
                  if (sc == null) {
                    seNow.error = 'Enter your updated share amount.';
                    render();
                    return;
                  }
                  args.self_share_cents = sc;
                }
              }
              const savedTotal = seNow.total;
              const savedNote = seNow.note;
              const savedSelf = seNow.selfAmount;
              const savedStated = JSON.stringify(seNow.stated);
              const liveSplitNow = store.splitDetail && store.splitDetail.split_id === sp.split_id ? store.splitDetail : sp;
              const targetVersion = seNow.needsOverwriteConfirm
                ? (seNow.conflictVersion || seNow.baseVersion || undefined)
                : (seNow.baseVersion || undefined);
              const expectedSnap = seNow.needsOverwriteConfirm ? seNow.conflictSnapshot : seNow.baseSnapshot;
              const splitWriteEpoch =
                viewEpoch !== undefined && viewEpoch !== null
                  ? viewEpoch
                  : (store.renderedEpoch !== null ? store.renderedEpoch : (store.appliedVersion ? store.appliedVersion.epoch : null));
              // If an unresolved uncertain receipt exists for this exact split update WITH args.note included,
              // preserve args.note so retrying after a poll saw our committed note replays that receipt cleanly.
              if (args.note === undefined && trimmedNote) {
                const withNoteFp = canonicalJson([splitWriteEpoch, 'palepay.splits.update', { ...args, note: trimmedNote }]);
                const pendingWithNote = getPendingWriteEntry(splitActionKey, withNoteFp);
                if (pendingWithNote && pendingWithNote.uncertain) {
                  const olderThanConflict = Boolean(
                    seNow.needsOverwriteConfirm &&
                    !splitMatchesUpdateArgs(liveSplitNow, { ...args, note: trimmedNote }, trimmedNote) &&
                    pendingWithNote.expected_version &&
                    targetVersion &&
                    pendingWithNote.expected_version.epoch === targetVersion.epoch &&
                    pendingWithNote.expected_version.revision < targetVersion.revision
                  );
                  if (!olderThanConflict) {
                    args.note = trimmedNote;
                  }
                }
              }
              // When the user explicitly confirms an overwrite against a live split that differs from their draft,
              // bind a brand-new write to the reviewed conflictVersion instead of replaying an older receipt.
              if (seNow.needsOverwriteConfirm && !splitMatchesUpdateArgs(liveSplitNow, args, seNow.note)) {
                if (seNow.note !== liveSplitNow.note && trimmedNote && trimmedNote !== liveSplitNow.note) {
                  args.note = trimmedNote;
                }
                const candidateFp = canonicalJson([splitWriteEpoch, 'palepay.splits.update', args]);
                const existingPending = getPendingWriteEntry(splitActionKey, candidateFp);
                const pendingIsOlderThanConflict = Boolean(
                  existingPending &&
                  existingPending.expected_version &&
                  targetVersion &&
                  existingPending.expected_version.epoch === targetVersion.epoch &&
                  existingPending.expected_version.revision < targetVersion.revision
                );
                if (pendingIsOlderThanConflict) {
                  clearPendingWrite(splitActionKey, candidateFp);
                }
              }
              const stillOnSplit = () =>
                parseRoute().page === 'split-detail' &&
                parseRoute().id === sp.split_id &&
                store.splitEdit.id === sp.split_id;
              let res = await writeTool('palepay.splits.update', args, {
                actionKey: splitActionKey,
                expectedEpoch: viewEpoch,
                expectedVersion: targetVersion,
              });
              if (res.status === 'epoch_reset') {
                render();
                return;
              }
              if (res.status === 'stale_version') {
                // Version moved since the displayed snapshot: check whether THIS split changed before deciding to retry or block.
                const latestRes = await readTool('palepay.splits.get', { split_id: sp.split_id });
                if (
                  (latestRes.version && store.version && latestRes.version.epoch !== store.version.epoch) ||
                  (viewEpoch !== null && store.version && store.version.epoch !== viewEpoch)
                ) {
                  render();
                  return;
                }
                if (latestRes.status !== 'ok' || !latestRes.split) {
                  store.refreshStale = true;
                  store.routeStale = true;
                  if (stillOnSplit()) {
                    store.splitEdit.error = 'Could not refresh the latest split details after a version conflict. Waiting for a fresh sync before retrying.';
                  }
                  render();
                  return;
                }
                if (latestRes.status === 'ok' && latestRes.split) {
                  const latestSp = applyNewerSplitDetail(latestRes.split, latestRes.version);
                  const latestVer =
                    latestSp._epoch !== null && latestSp._epoch !== undefined && latestSp._revision !== null && latestSp._revision !== undefined
                      ? { epoch: latestSp._epoch, revision: latestSp._revision }
                      : (latestRes.version ? { ...latestRes.version } : null);
                  const latestKey = splitSnapshotKey(latestSp);
                  if (expectedSnap && latestKey !== expectedSnap) {
                    if (latestSp.status !== 'open') {
                      if (stillOnSplit()) initSplitEditFrom(latestSp, latestVer);
                      setBanner('info', `This split is now ${statusLabel(latestSp.status).toLowerCase()} and can no longer be edited.`);
                      render();
                      return;
                    }
                    if (stillOnSplit()) {
                      const parts = [];
                      if (latestSp.total_cents !== store.splitEdit.baseTotalCents) {
                        parts.push(`total is now ${formatUsd(latestSp.total_cents)} (was ${formatUsd(store.splitEdit.baseTotalCents)})`);
                      }
                      if (latestSp.status !== store.splitEdit.baseStatus) {
                        parts.push(`status is now ${statusLabel(latestSp.status)}`);
                      }
                      if (parts.length === 0) parts.push('shares or note changed externally');
                      store.splitEdit.externalChanged = true;
                      store.splitEdit.externalSummary = `This split was updated in another session: ${parts.join('; ')}.`;
                      store.splitEdit.conflictSnapshot = latestKey;
                      store.splitEdit.conflictVersion = latestVer;
                      store.splitEdit.needsOverwriteConfirm = true;
                      store.splitEdit.error = 'This split changed in another session. Review the updated details above, load the latest values, or click "Confirm overwrite" to apply your draft.';
                    } else {
                      setBanner('warn', `"${latestSp.title}" changed in another session (now ${formatUsd(latestSp.total_cents)}).`);
                    }
                    render();
                    return;
                  }
                  // Unrelated state change in same epoch: bind retry strictly to latestVer (never stale version!)
                  // so a concurrent split edit that happened after latestRes was read will still be rejected by Core!
                  const retryVer = latestVer;
                  if (stillOnSplit()) {
                    if (store.splitEdit.needsOverwriteConfirm) store.splitEdit.conflictVersion = retryVer;
                    else store.splitEdit.baseVersion = retryVer;
                  }
                  res = await writeTool('palepay.splits.update', args, {
                    actionKey: splitActionKey,
                    expectedEpoch: viewEpoch,
                    expectedVersion: retryVer || undefined,
                  });
                  if (res.status === 'epoch_reset') {
                    render();
                    return;
                  }
                  if (res.status === 'stale_version') {
                    const recheck = await readTool('palepay.splits.get', { split_id: sp.split_id });
                    if (
                      (recheck.version && store.version && recheck.version.epoch !== store.version.epoch) ||
                      (viewEpoch !== null && store.version && store.version.epoch !== viewEpoch)
                    ) {
                      render();
                      return;
                    }
                    if (recheck.status !== 'ok' || !recheck.split) {
                      store.refreshStale = true;
                      store.routeStale = true;
                      if (stillOnSplit()) {
                        store.splitEdit.error = 'Could not refresh the latest split details after a version conflict. Waiting for a fresh sync before retrying.';
                      }
                      render();
                      return;
                    }
                    if (recheck.status === 'ok' && recheck.split) {
                      const recheckSp = applyNewerSplitDetail(recheck.split, recheck.version);
                      const recheckVer =
                        recheckSp._epoch !== null && recheckSp._epoch !== undefined && recheckSp._revision !== null && recheckSp._revision !== undefined
                          ? { epoch: recheckSp._epoch, revision: recheckSp._revision }
                          : (recheck.version ? { ...recheck.version } : null);
                      const recheckKey = splitSnapshotKey(recheckSp);
                      if (expectedSnap && recheckKey !== expectedSnap) {
                        if (recheckSp.status !== 'open') {
                          if (stillOnSplit()) initSplitEditFrom(recheckSp, recheckVer);
                          setBanner('info', `This split is now ${statusLabel(recheckSp.status).toLowerCase()} and can no longer be edited.`);
                          render();
                          return;
                        }
                        if (stillOnSplit()) {
                          const parts = [];
                          if (recheckSp.total_cents !== store.splitEdit.baseTotalCents) {
                            parts.push(`total is now ${formatUsd(recheckSp.total_cents)} (was ${formatUsd(store.splitEdit.baseTotalCents)})`);
                          }
                          if (recheckSp.status !== store.splitEdit.baseStatus) {
                            parts.push(`status is now ${statusLabel(recheckSp.status)}`);
                          }
                          if (parts.length === 0) parts.push('shares or note changed externally');
                          store.splitEdit.externalChanged = true;
                          store.splitEdit.externalSummary = `This split was updated in another session: ${parts.join('; ')}.`;
                          store.splitEdit.conflictSnapshot = recheckKey;
                          store.splitEdit.conflictVersion = recheckVer;
                          store.splitEdit.needsOverwriteConfirm = true;
                          store.splitEdit.error = 'This split changed in another session. Review the updated details above, load the latest values, or click "Confirm overwrite" to apply your draft.';
                        } else {
                          setBanner('warn', `"${recheckSp.title}" changed in another session (now ${formatUsd(recheckSp.total_cents)}).`);
                        }
                        render();
                        return;
                      }
                    }
                  }
                }
              }
              if (res.status !== 'committed') {
                if (stillOnSplit()) {
                  store.splitEdit.error = humanError(res);
                } else {
                  setBanner('error', humanError(res));
                }
                render();
              } else {
                const commitEpoch = res.version ? res.version.epoch : viewEpoch;
                const commitRev = res.version ? res.version.revision : null;
                const applyCommittedDraftRebase = (committedSpObj, committedVerObj) => {
                  if (!committedSpObj) return;
                  const savedDraftNow = store.splitDrafts.get(sp.split_id);
                  if (savedDraftNow) {
                    const matchesSaved =
                      savedDraftNow.total === savedTotal &&
                      savedDraftNow.note === savedNote &&
                      savedDraftNow.selfAmount === savedSelf &&
                      JSON.stringify(savedDraftNow.stated) === savedStated;
                    if (matchesSaved) {
                      store.splitDrafts.delete(sp.split_id);
                    } else {
                      rebaseSplitDraft(savedDraftNow, committedSpObj, committedVerObj);
                    }
                  }
                  if (store.splitEdit.id === sp.split_id) {
                    const activeMatchesSaved =
                      store.splitEdit.total === savedTotal &&
                      store.splitEdit.note === savedNote &&
                      store.splitEdit.selfAmount === savedSelf &&
                      JSON.stringify(store.splitEdit.stated) === savedStated;
                    if (activeMatchesSaved) {
                      initSplitEditFrom(committedSpObj, committedVerObj);
                    } else {
                      rebaseSplitDraft(store.splitEdit, committedSpObj, committedVerObj);
                    }
                  }
                };
                // Immediately apply our same-epoch write receipt to any navigated-away saved draft BEFORE awaiting refresh
                // so a failed post-commit refresh cannot leave a stale baseline behind.
                if (
                  !stillOnSplit() &&
                  res.split &&
                  !store.epochStale &&
                  (!store.version || commitEpoch === null || store.version.epoch === commitEpoch)
                ) {
                  applyCommittedDraftRebase(res.split, res.version || null);
                }
                if (!(await finishCommittedWrite(res, viewEpoch))) {
                  if (
                    res.split &&
                    !store.epochStale &&
                    (!store.version || commitEpoch === null || store.version.epoch === commitEpoch)
                  ) {
                    applyCommittedDraftRebase(res.split, res.version || null);
                  }
                  return;
                }
                // Only update split-detail state if the user is STILL on this exact split route,
                // and preserve any new draft edits typed while the save or detail read was in flight.
                if (stillOnSplit()) {
                  // Keep store.splitEdit.dirty intact during loadRouteData so an external superseding update
                  // cannot silently discard the user's draft before we compare live state vs res.split.
                  await loadRouteData({ refreshing: true });
                  if (store.version && commitEpoch !== null && store.version.epoch !== commitEpoch) {
                    await loadRouteData({ refreshing: true });
                    render();
                    return;
                  }
                  // Re-check route & editor identity AFTER awaiting loadRouteData so a delayed response
                  // from Split A can never overwrite Split B's editor!
                  if (stillOnSplit()) {
                    const detailFailed = Boolean(store.routeStale);
                    const newerCommitExists = Boolean(
                      store.appliedVersion &&
                      commitRev !== null &&
                      store.appliedVersion.revision > commitRev
                    );
                    // Only treat store.splitDetail as authoritative post-commit state if its revision is >= BOTH
                    // commitRev and the latest applied revision observed in this epoch!
                    let refreshedSp = null;
                    const requiredRev = Math.max(
                      commitRev !== null ? commitRev : -1,
                      store.appliedVersion && (commitEpoch === null || store.appliedVersion.epoch === commitEpoch)
                        ? store.appliedVersion.revision
                        : -1
                    );
                    const detailIsCurrent = Boolean(
                      !detailFailed &&
                      store.splitDetail &&
                      store.splitDetail.split_id === sp.split_id &&
                      (requiredRev < 0 ||
                        (store.splitDetail._revision !== null &&
                          store.splitDetail._revision !== undefined &&
                          store.splitDetail._revision >= requiredRev))
                    );
                    if (detailIsCurrent) {
                      refreshedSp = store.splitDetail;
                    } else if (newerCommitExists) {
                      // Direct un-cancelable read so an overlapping poll cannot mask a newer external edit.
                      const directRes = await readTool('palepay.splits.get', { split_id: sp.split_id });
                      if (store.version && commitEpoch !== null && store.version.epoch !== commitEpoch) {
                        await loadRouteData({ refreshing: true });
                        render();
                        return;
                      }
                      if (!stillOnSplit()) {
                        // Fall through to navigated-away banner check below.
                        refreshedSp = null;
                      } else if (directRes.status === 'ok' && directRes.split) {
                        refreshedSp = applyNewerSplitDetail(directRes.split, directRes.version);
                        store.routeStale = false;
                      } else {
                        setBanner(
                          'warn',
                          'Could not confirm the latest split state after a newer external change. Waiting for a fresh sync before updating.',
                          { kind: 'sync_warning' }
                        );
                        render();
                        return;
                      }
                    } else if (res.split) {
                      // No newer commit exists in Core: our committed res.split IS the latest revision.
                      store.splitDetail = {
                        ...res.split,
                        _epoch: commitEpoch,
                        _revision: commitRev,
                      };
                      store.routeStale = false;
                      refreshedSp = store.splitDetail;
                    }
                    if (!stillOnSplit()) {
                      // User navigated away during directRes; fall through to navigated-away banner below.
                    } else {
                      const curSeNow = store.splitEdit;
                      const draftUnchangedNow =
                        curSeNow.total === savedTotal &&
                        curSeNow.note === savedNote &&
                        curSeNow.selfAmount === savedSelf &&
                        JSON.stringify(curSeNow.stated) === savedStated;
                      const supersededLive = Boolean(
                        refreshedSp &&
                        res.split &&
                        splitSnapshotKey(refreshedSp) !== splitSnapshotKey(res.split)
                      );
                      if (supersededLive) {
                        if (refreshedSp.status !== 'open') {
                          const finalVer =
                            refreshedSp._epoch !== null && refreshedSp._epoch !== undefined && refreshedSp._revision !== null && refreshedSp._revision !== undefined
                              ? { epoch: refreshedSp._epoch, revision: refreshedSp._revision }
                              : (store.appliedVersion ? { ...store.appliedVersion } : curSeNow.conflictVersion);
                          initSplitEditFrom(refreshedSp, finalVer);
                          setBanner(
                            'info',
                            `Your split update was superseded — this split is now ${statusLabel(refreshedSp.status).toLowerCase()} and can no longer be edited.`
                          );
                          render();
                          return;
                        }
                        const parts = [];
                        if (refreshedSp.total_cents !== res.split.total_cents) {
                          parts.push(`total is now ${formatUsd(refreshedSp.total_cents)} (was ${formatUsd(res.split.total_cents)})`);
                        }
                        if (refreshedSp.status !== res.split.status) {
                          parts.push(`status is now ${statusLabel(refreshedSp.status)}`);
                        }
                        if (parts.length === 0) parts.push('shares or note changed externally');
                        curSeNow.dirty = true;
                        curSeNow.externalChanged = true;
                        curSeNow.externalSummary = `This split was updated in another session: ${parts.join('; ')}.`;
                        curSeNow.conflictSnapshot = splitSnapshotKey(refreshedSp);
                        curSeNow.conflictVersion =
                          refreshedSp._epoch !== null && refreshedSp._epoch !== undefined && refreshedSp._revision !== null && refreshedSp._revision !== undefined
                            ? { epoch: refreshedSp._epoch, revision: refreshedSp._revision }
                            : (store.appliedVersion ? { ...store.appliedVersion } : curSeNow.conflictVersion);
                        curSeNow.needsOverwriteConfirm = true;
                        setBanner(
                          'warn',
                          `Your split update was superseded by a newer change in another session (${parts.join('; ')}). Review the updated split or click Confirm overwrite to apply your draft.`
                        );
                        render();
                        return;
                      }
                      const finalSp = refreshedSp || res.split;
                      const finalVer =
                        refreshedSp && refreshedSp._epoch !== null && refreshedSp._epoch !== undefined && refreshedSp._revision !== null && refreshedSp._revision !== undefined
                          ? { epoch: refreshedSp._epoch, revision: refreshedSp._revision }
                          : (res.version ? { ...res.version } : curSeNow.baseVersion);
                      if (draftUnchangedNow) {
                        initSplitEditFrom(finalSp, finalVer);
                      } else {
                        curSeNow.baseSnapshot = splitSnapshotKey(finalSp);
                        curSeNow.baseVersion = finalVer ? { ...finalVer } : curSeNow.baseVersion;
                        curSeNow.baseTotalCents = finalSp.total_cents;
                        curSeNow.baseStatus = finalSp.status;
                        curSeNow.baseNote = finalSp.note;
                        curSeNow.conflictSnapshot = curSeNow.baseSnapshot;
                        curSeNow.conflictVersion = curSeNow.baseVersion;
                        curSeNow.externalChanged = false;
                        curSeNow.needsOverwriteConfirm = false;
                      }
                      setBanner('ok', `Updated split total to ${formatUsd(finalSp.total_cents)}. Paid shares stayed fixed.`);
                      render();
                      return;
                    }
                  }
                }
                // User navigated away from this split before completion: compare against live refreshed store.splits
                // so a superseded replay never announces a stale total.
                const liveListSp = store.splits.find((x) => x.split_id === sp.split_id);
                const savedDraft = store.splitDrafts.get(sp.split_id);
                const savedDraftMatchesCommit = Boolean(
                  savedDraft &&
                  savedDraft.total === savedTotal &&
                  savedDraft.note === savedNote &&
                  savedDraft.selfAmount === savedSelf &&
                  JSON.stringify(savedDraft.stated) === savedStated
                );
                if (liveListSp && res.split && splitSnapshotKey(liveListSp) !== splitSnapshotKey(res.split)) {
                  if (liveListSp.status !== 'open') {
                    store.splitDrafts.delete(sp.split_id);
                    setBanner(
                      'info',
                      `Your split update was superseded — "${liveListSp.title}" is now ${statusLabel(liveListSp.status).toLowerCase()}.`
                    );
                  } else {
                    if (savedDraft && res.split) {
                      savedDraft.baseSnapshot = splitSnapshotKey(res.split);
                      savedDraft.baseVersion = res.version ? { ...res.version } : savedDraft.baseVersion;
                      savedDraft.baseTotalCents = res.split.total_cents;
                      savedDraft.baseStatus = res.split.status;
                      savedDraft.baseNote = res.split.note;
                    }
                    setBanner(
                      'warn',
                      `Your split update was superseded by a newer change in another session ("${liveListSp.title}" is now ${formatUsd(liveListSp.total_cents)}).`
                    );
                  }
                } else {
                  const committedSp = liveListSp || res.split;
                  const committedVer = res.version || store.appliedVersion || null;
                  if (savedDraftMatchesCommit) {
                    store.splitDrafts.delete(sp.split_id);
                  } else if (savedDraft && committedSp) {
                    rebaseSplitDraft(savedDraft, committedSp, committedVer);
                  }
                  if (store.splitEdit.id === sp.split_id) {
                    if (
                      store.splitEdit.total === savedTotal &&
                      store.splitEdit.note === savedNote &&
                      store.splitEdit.selfAmount === savedSelf &&
                      JSON.stringify(store.splitEdit.stated) === savedStated
                    ) {
                      initSplitEditFrom(committedSp, committedVer);
                    } else if (committedSp) {
                      rebaseSplitDraft(store.splitEdit, committedSp, committedVer);
                    }
                  }
                  setBanner('ok', `Updated split total to ${formatUsd(res.split.total_cents)}. Paid shares stayed fixed.`);
                }
                render();
              }
            },
          },
          el('h2', { class: 'card-title' }, 'Update unpaid shares'),
          el('p', { class: 'person-sub' }, 'Already paid shares remain fixed; changes apply only to unpaid shares.'),
          se.externalChanged
            ? el(
                'div',
                { class: 'banner banner-warn', role: 'alert', 'data-testid': 'split-conflict-banner' },
                el('span', {}, se.externalSummary || 'This split was modified in another session. Review the changes before saving.'),
                el(
                  'button',
                  {
                    type: 'button',
                    class: 'btn btn-sm',
                    'data-testid': 'reload-split-latest-btn',
                    onclick: () => {
                      const newestSp = newestSplitFor(sp.split_id, store.splitDetail || sp) || sp;
                      if (parseRoute().page === 'split-detail' && parseRoute().id === sp.split_id) {
                        store.splitDetail = newestSp;
                      }
                      const newestVer =
                        newestSp._epoch !== null && newestSp._epoch !== undefined && newestSp._revision !== null && newestSp._revision !== undefined
                          ? { epoch: newestSp._epoch, revision: newestSp._revision }
                          : (store.splitEdit.conflictVersion || null);
                      initSplitEditFrom(newestSp, newestVer);
                      render();
                    },
                  },
                  'Load latest values'
                )
              )
            : null,
          se.error ? el('div', { class: 'banner banner-error', role: 'alert' }, el('span', {}, se.error)) : null,
          el(
            'div',
            { class: 'form-grid-2' },
            el('div', { class: 'field' }, el('label', { for: 'edit-sp-total' }, 'New total (USD)'), el('input', { id: 'edit-sp-total', class: 'input', value: se.total, oninput: (e) => { store.splitEdit.dirty = true; store.splitEdit.total = e.target.value; } })),
            el('div', { class: 'field' }, el('label', { for: 'edit-sp-note' }, 'Note'), el('input', { id: 'edit-sp-note', class: 'input', value: se.note, oninput: (e) => { store.splitEdit.dirty = true; store.splitEdit.note = e.target.value; } }))
          ),
          sp.mode === 'stated' && unpaidShares.length > 0
            ? el(
                'div',
                { class: 'field' },
                sp.include_self
                  ? el('div', { class: 'field' }, el('label', { for: 'edit-sp-self' }, 'Your share (USD)'), el('input', { id: 'edit-sp-self', class: 'input', value: se.selfAmount, oninput: (e) => { store.splitEdit.dirty = true; store.splitEdit.selfAmount = e.target.value; } }))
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
                        store.splitEdit.dirty = true;
                        store.splitEdit.stated[sh.profile_id] = e.target.value;
                      },
                    })
                  )
                )
              )
            : null,
          el(
            'div',
            { class: 'btn-row' },
            el(
              'button',
              { type: 'submit', class: 'btn btn-primary', disabled: store.epochStale || store.refreshStale || !store.appliedVersion, 'data-testid': 'save-split-update-btn' },
              se.needsOverwriteConfirm ? 'Confirm overwrite' : 'Save split update'
            ),
            el(
              'button',
              {
                type: 'button',
                class: 'btn btn-danger',
                disabled: store.epochStale || store.refreshStale || store.routeStale || !store.appliedVersion,
                'data-testid': 'cancel-split-btn',
                onclick: async (ev) => {
                  if (parseRoute().page !== 'split-detail' || parseRoute().id !== sp.split_id) return;
                  ev.currentTarget.disabled = true;
                  const splitViewVer =
                    sp._epoch !== null && sp._epoch !== undefined && sp._revision !== null && sp._revision !== undefined
                      ? { epoch: sp._epoch, revision: sp._revision }
                      : (store.renderedVersion ? { ...store.renderedVersion } : undefined);
                  const origSnap = splitSnapshotKey(sp);
                  let res = await writeTool(
                    'palepay.splits.cancel',
                    { split_id: sp.split_id },
                    { actionKey: 'cancel-split:' + sp.split_id, expectedEpoch: viewEpoch, expectedVersion: splitViewVer }
                  );
                  if (res.status === 'epoch_reset') {
                    render();
                    return;
                  }
                  if (res.status === 'stale_version') {
                    const latestRes = await readTool('palepay.splits.get', { split_id: sp.split_id });
                    if (
                      (latestRes.version && store.version && latestRes.version.epoch !== store.version.epoch) ||
                      (viewEpoch !== null && store.version && store.version.epoch !== viewEpoch)
                    ) {
                      render();
                      return;
                    }
                    if (latestRes.status !== 'ok' || !latestRes.split) {
                      store.refreshStale = true;
                      store.routeStale = true;
                      setBanner(
                        'warn',
                        'Could not refresh the latest split details after a version conflict. Waiting for a fresh sync before retrying.',
                        { kind: 'sync_warning' }
                      );
                      render();
                      return;
                    }
                    const latestSp = applyNewerSplitDetail(latestRes.split, latestRes.version);
                    const latestVer =
                      latestSp._epoch !== null && latestSp._epoch !== undefined && latestSp._revision !== null && latestSp._revision !== undefined
                        ? { epoch: latestSp._epoch, revision: latestSp._revision }
                        : (latestRes.version ? { ...latestRes.version } : null);
                    if (parseRoute().page === 'split-detail' && parseRoute().id === sp.split_id) {
                      const latestKey = splitSnapshotKey(latestSp);
                      if (store.splitEdit.id === sp.split_id && (store.splitEdit.dirty || isFormControlFocused())) {
                        if (store.splitEdit.baseSnapshot && latestKey !== store.splitEdit.baseSnapshot) {
                          const parts = [];
                          if (latestSp.total_cents !== store.splitEdit.baseTotalCents) {
                            parts.push(`total is now ${formatUsd(latestSp.total_cents)} (was ${formatUsd(store.splitEdit.baseTotalCents)})`);
                          }
                          if (latestSp.status !== store.splitEdit.baseStatus) {
                            parts.push(`status is now ${statusLabel(latestSp.status)}`);
                          }
                          if (parts.length === 0) parts.push('shares or note changed externally');
                          store.splitEdit.externalChanged = true;
                          store.splitEdit.externalSummary = `This split was updated in another session: ${parts.join('; ')}.`;
                          store.splitEdit.conflictSnapshot = latestKey;
                          store.splitEdit.conflictVersion = latestVer;
                          store.splitEdit.needsOverwriteConfirm = false;
                        }
                      } else {
                        initSplitEditFrom(latestSp, latestVer);
                      }
                    }
                    if (splitSnapshotKey(latestSp) !== origSnap) {
                      setBanner('warn', 'This split changed in another session. Review the updated shares before canceling.');
                      render();
                      return;
                    }
                    res = await writeTool(
                      'palepay.splits.cancel',
                      { split_id: sp.split_id },
                      { actionKey: 'cancel-split:' + sp.split_id, expectedEpoch: viewEpoch, expectedVersion: latestVer || undefined }
                    );
                    if (res.status === 'epoch_reset') {
                      render();
                      return;
                    }
                  }
                  if (res.status !== 'committed') setBanner('error', humanError(res));
                  else {
                    // Retire ONLY the exact pending split-create receipt whose request_id created this canceled split.
                    retirePendingByRequestId(sp.source_request_id, 'split-create:');
                    const commitEpoch = res.version ? res.version.epoch : viewEpoch;
                    if (!(await finishCommittedWrite(res, viewEpoch))) return;
                    const curRoute = parseRoute();
                    if (curRoute.page === 'split-detail' && curRoute.id === sp.split_id) {
                      store.splitDrafts.delete(sp.split_id);
                    if (store.splitEdit.id === sp.split_id) store.splitEdit.dirty = false;
                      await loadRouteData({ refreshing: true });
                      if (store.version && commitEpoch !== null && store.version.epoch !== commitEpoch) {
                        await loadRouteData({ refreshing: true });
                        render();
                        return;
                      }
                    }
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
  const viewEpoch = store.renderedEpoch;
  const viewVersion = store.renderedVersion ? { ...store.renderedVersion } : undefined;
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
        el('div', { class: 'balance-hero', 'data-testid': 'palepay-balance' }, displayUsd(b?.balance_cents)),
        b?.pending_transfer_cents > 0
          ? el('div', { class: 'person-sub' }, `${formatUsd(b.pending_transfer_cents)} currently pending transfer to bank`)
          : el('div', { class: 'person-sub' }, 'Available to pay friends or transfer to bank')
      ),
      el(
        'div',
        { class: 'card' },
        el('div', { class: 'section-label' }, 'Linked bank account'),
        el('div', { class: 'balance-hero', 'data-testid': 'bank-balance' }, displayUsd(b?.bank_balance_cents)),
        el('div', { class: 'person-sub' }, b?.linked_bank ? `${b.linked_bank.bank_name} (${b.linked_bank.account_type}) •••• ${b.linked_bank.last4}` : 'Linked bank')
      )
    ),
    el(
      'form',
      {
        class: 'card',
        onsubmit: async (ev) => {
          ev.preventDefault();
          if (store.committingActions.has('transfers.create')) return;
          setBanner(null, null);
          const activePendingTrPv =
            bf.preview && getPendingStateForAction('transfer-create:' + bf.preview.preview_id) !== 'none'
              ? bf.preview
              : bf.unresolvedTransfer && getPendingStateForAction('transfer-create:' + bf.unresolvedTransfer.preview_id) !== 'none'
              ? bf.unresolvedTransfer.preview
              : null;
          if (activePendingTrPv) {
            const reconciledTr = reconcileUncertainTransferSend();
            if (reconciledTr === true) {
              render();
              return;
            }
            if (!bf.preview) {
              bf.preview = structuredClone(activePendingTrPv);
            }
            bf.previewError = 'Previous transfer confirmation is still pending or unresolved. Retry Confirm transfer on the existing preview before creating a new one.';
            render();
            scrollIntoViewIfPresent('[data-testid="transfer-preview-card"]');
            return;
          }
          bf.previewError = null;
          bf.stalePreview = false;
          const cents = parseDollarsToCents(bf.amount);
          if (!cents) {
            setBanner('error', 'Enter a valid transfer amount.');
            render();
            return;
          }
          const speed = bf.speed;
          const startedEpoch = viewEpoch;
          const myPreviewSeq = ++previewClickSeq;
          bf.previewAttemptSeq = myPreviewSeq;
          const res = await writeTool('palepay.transfers.preview', { amount_cents: cents, speed }, { expectedEpoch: startedEpoch });
          if (res.status === 'epoch_reset' || (startedEpoch !== null && store.version && store.version.epoch !== startedEpoch)) {
            render();
            return;
          }
          if (bf.previewAttemptSeq !== myPreviewSeq) return;
          if (
            store.committingActions.has('transfers.create') ||
            (bf.unresolvedTransfer && getPendingStateForAction('transfer-create:' + bf.unresolvedTransfer.preview_id) !== 'none')
          ) {
            return;
          }
          if (cents !== parseDollarsToCents(bf.amount) || speed !== bf.speed) return;
          if (res.status !== 'committed') {
            setBanner('error', humanError(res));
            render();
          } else {
            if (
              res.version &&
              store.appliedVersion &&
              res.version.epoch === store.appliedVersion.epoch &&
              res.version.revision === store.appliedVersion.revision + 1
            ) {
              const settingsMatchedApplied = Boolean(
                store.settingsVersion &&
                store.settingsVersion.epoch === store.appliedVersion.epoch &&
                store.settingsVersion.revision === store.appliedVersion.revision
              );
              store.appliedVersion = { ...res.version };
              if (settingsMatchedApplied) store.settingsVersion = { ...res.version };
            }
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
              clearTransferPreview();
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
              clearTransferPreview();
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
              clearTransferPreview();
              render();
            },
          },
          el('div', { class: 'speed-title' }, 'Instant'),
          el('div', { class: 'speed-meta' }, '1.5% fee ($0.25–$15.00, min $1.00) · Arrives now')
        )
      ),
      el('button', { type: 'submit', class: 'btn btn-primary', disabled: store.epochStale || !store.appliedVersion || store.committingActions.has('transfers.create'), 'data-testid': 'review-transfer-btn' }, 'Review transfer')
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
                      const sentAmt = bf.amount;
                      const sentSpeed = bf.speed;
                      const sentPreviewSeq = bf.previewAttemptSeq;
                      const existingUnresolved =
                        bf.unresolvedTransfer && bf.unresolvedTransfer.preview_id === pvId ? bf.unresolvedTransfer : null;
                      const baselineDraft = existingUnresolved?.draft || { amount: sentAmt, speed: sentSpeed };
                      const isTransferEdited = () =>
                        bf.previewAttemptSeq !== sentPreviewSeq ||
                        Boolean(bf.preview && bf.preview.preview_id !== pvId) ||
                        bf.amount !== baselineDraft.amount ||
                        bf.speed !== baselineDraft.speed;
                      ev.currentTarget.disabled = true;
                      bf.unresolvedTransfer = {
                        preview_id: pvId,
                        preview: structuredClone(bf.preview),
                        draft: baselineDraft,
                        retryCanceled: false,
                      };
                      const canSendTransfer = () =>
                        Boolean(
                          bf.preview &&
                          bf.preview.preview_id === pvId &&
                          !bf.stalePreview &&
                          !(bf.unresolvedTransfer && bf.unresolvedTransfer.preview_id === pvId && bf.unresolvedTransfer.retryCanceled)
                        );
                      const res = await writeTool(
                        'palepay.transfers.create',
                        { preview_id: pvId },
                        {
                          retryStale: true,
                          actionKey: 'transfer-create:' + pvId,
                          expectedEpoch: pvEpoch,
                          beforeRun: canSendTransfer,
                          canRetry: canSendTransfer,
                        }
                      );
                      if (getPendingStateForAction('transfer-create:' + pvId) === 'none' && bf.unresolvedTransfer && bf.unresolvedTransfer.preview_id === pvId) {
                        bf.unresolvedTransfer = null;
                      }
                      if (res.status === 'epoch_reset' || res.status === 'preview_invalidated' || res.status === 'reconciled') {
                        if ((res.status === 'preview_invalidated' || res.status === 'reconciled') && bf.preview && bf.preview.preview_id === pvId) {
                          bf.preview = null;
                          bf.previewError = null;
                          bf.stalePreview = false;
                          if (!store.banner) {
                            setBanner('info', 'Previous transfer confirmation was canceled before sending. Review your transfer again to continue.');
                          }
                        }
                        render();
                        return;
                      }
                      if (res.status === 'committed') {
                        const lockTok = Symbol('transfers.create');
                        const releaseLock = () => {
                          if (store.committingActions.get('transfers.create') === lockTok) {
                            store.committingActions.delete('transfers.create');
                          }
                        };
                        store.committingActions.set('transfers.create', lockTok);
                        if (bf.preview && bf.preview.preview_id === pvId) {
                          bf.preview = null;
                          bf.previewError = null;
                          bf.stalePreview = false;
                        }
                        render();
                        try {
                          const okRefresh = await finishCommittedWrite(res, pvEpoch);
                          if (!okRefresh) {
                            releaseLock();
                            const sameEpoch = Boolean(!store.epochStale && (!store.version || pvEpoch === null || store.version.epoch === pvEpoch));
                            if (sameEpoch && !isTransferEdited()) {
                              bf.amount = '';
                              bf.speed = 'standard';
                              render();
                            }
                            return;
                          }
                          if (!isTransferEdited()) {
                            bf.amount = '';
                            bf.speed = 'standard';
                          }
                          releaseLock();
                          setBanner(
                            'ok',
                            res.transfer.speed === 'instant'
                              ? `Instant transfer completed: ${formatUsd(res.transfer.net_cents)} added to bank.`
                              : `Standard transfer of ${formatUsd(res.transfer.amount_cents)} initiated (pending).`
                          );
                          render();
                          return;
                        } finally {
                          releaseLock();
                        }
                      } else {
                        if (
                          res.status === 'network_error' &&
                          bf.unresolvedTransfer &&
                          bf.unresolvedTransfer.preview_id === pvId &&
                          (!bf.preview || bf.preview.preview_id !== pvId)
                        ) {
                          bf.preview = structuredClone(bf.unresolvedTransfer.preview);
                        }
                        bf.previewError = humanError(res);
                        if (res.status === 'preview_stale' || res.status === 'preview_consumed') bf.stalePreview = true;
                      }
                      render();
                    },
                  },
                  'Confirm transfer'
                )
              : null,
            el('button', { type: 'button', class: 'btn', onclick: () => { clearTransferPreview(); render(); } }, 'Cancel review')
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
                          disabled: store.epochStale || store.refreshStale || !store.appliedVersion,
                          'data-cancel-transfer': tr.transfer_id,
                          onclick: async (ev) => {
                            ev.currentTarget.disabled = true;
                            let res = await writeTool(
                              'palepay.transfers.cancel',
                              { transfer_id: tr.transfer_id },
                              { actionKey: 'cancel-transfer:' + tr.transfer_id, expectedEpoch: viewEpoch, expectedVersion: viewVersion }
                            );
                            if (res.status === 'epoch_reset') {
                              render();
                              return;
                            }
                            if (res.status === 'stale_version') {
                              const latestTr = store.transfers.find((x) => x.transfer_id === tr.transfer_id);
                              if (!latestTr || latestTr.status !== tr.status || latestTr.amount_cents !== tr.amount_cents) {
                                setBanner('warn', 'This transfer changed in another session. Review the updated status before canceling.');
                                render();
                                return;
                              }
                              if (store.appliedVersion && (viewEpoch === null || store.appliedVersion.epoch === viewEpoch)) {
                                res = await writeTool(
                                  'palepay.transfers.cancel',
                                  { transfer_id: tr.transfer_id },
                                  { actionKey: 'cancel-transfer:' + tr.transfer_id, expectedEpoch: viewEpoch, expectedVersion: { ...store.appliedVersion } }
                                );
                                if (res.status === 'epoch_reset') {
                                  render();
                                  return;
                                }
                              }
                            }
                            if (res.status !== 'committed') setBanner('error', humanError(res));
                            else {
                              if (!(await finishCommittedWrite(res, viewEpoch))) return;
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
  const viewEpoch = store.renderedEpoch;
  const freshResults =
    store.peopleResults !== null && (viewEpoch === null || store.peopleResultsEpoch === viewEpoch)
      ? store.peopleResults
      : null;
  const list =
    viewEpoch === null || store.epochStale || !store.appliedVersion
      ? []
      : store.peopleTab === 'friends'
      ? store.friends.friends.map((x) => x.profile)
      : store.peopleTab === 'pending'
      ? store.friends.pending_requests.map((x) => x.profile)
      : store.peopleTab === 'blocked'
      ? store.friends.blocked.map((x) => x.profile)
      : freshResults || store.people.filter((p) => !p.is_self);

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
                { class: 'person-left', expectedEpoch: viewEpoch },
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
                navLink('/people/' + encodeURIComponent(p.profile_id), { class: 'btn btn-sm', expectedEpoch: viewEpoch }, 'Profile'),
                !p.is_blocked && !p.blocked_by_them
                  ? navLink('/pay?to=' + encodeURIComponent(p.profile_id) + '&mode=pay' + (viewEpoch !== null ? '&epoch=' + encodeURIComponent(String(viewEpoch)) : ''), { class: 'btn btn-primary btn-sm', expectedEpoch: viewEpoch }, 'Pay')
                  : el('span', { class: 'badge badge-declined' }, 'Blocked')
              )
            )
          )
        )
  );
}

// ---- Page 7: Public-Style Person Profile (/people/:id) ----
function renderPersonProfilePage() {
  const viewEpoch = store.renderedEpoch;
  const route = parseRoute();
  const p =
    store.personDetail &&
    store.personDetail.profile_id === route.id &&
    (viewEpoch === null || store.personDetail._epoch === viewEpoch)
      ? store.personDetail
      : null;
  if (!p) {
    return el(
      'div',
      { class: 'profile-wrap' },
      el('div', { class: 'page-header' }, el('h1', { class: 'page-title' }, 'Person not found'), navLink('/people', { class: 'btn' }, 'Back to People')),
      renderBanner(),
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
              ? navLink('/pay?to=' + encodeURIComponent(p.profile_id) + '&mode=pay' + (viewEpoch !== null ? '&epoch=' + encodeURIComponent(String(viewEpoch)) : ''), { class: 'btn btn-primary', expectedEpoch: viewEpoch }, 'Pay or Request')
              : null,
            !p.is_blocked && !p.blocked_by_them && !p.is_friend && !p.friend_request_pending
              ? el(
                  'button',
                  {
                    type: 'button',
                    class: 'btn',
                    disabled: store.epochStale || !store.appliedVersion,
                    'data-testid': 'add-friend-btn',
                    onclick: async (ev) => {
                      if (parseRoute().page !== 'person-profile' || parseRoute().id !== p.profile_id) return;
                      ev.currentTarget.disabled = true;
                      const res = await writeTool('palepay.friends.add', { profile_id: p.profile_id }, { expectedEpoch: viewEpoch });
                      if (res.status === 'epoch_reset') { render(); return; }
                      if (res.status !== 'committed') setBanner('error', humanError(res));
                      else {
                        if (!(await finishCommittedWrite(res, viewEpoch, { reloadRoute: true }))) return;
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
                    disabled: store.epochStale || !store.appliedVersion,
                    'data-testid': 'remove-friend-btn',
                    onclick: async (ev) => {
                      if (parseRoute().page !== 'person-profile' || parseRoute().id !== p.profile_id) return;
                      ev.currentTarget.disabled = true;
                      const res = await writeTool('palepay.friends.remove', { profile_id: p.profile_id }, { expectedEpoch: viewEpoch });
                      if (res.status === 'epoch_reset') { render(); return; }
                      if (res.status !== 'committed') setBanner('error', humanError(res));
                      else {
                        if (!(await finishCommittedWrite(res, viewEpoch, { reloadRoute: true }))) return;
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
                    disabled: store.epochStale || !store.appliedVersion,
                    'data-testid': 'block-person-btn',
                    onclick: async (ev) => {
                      if (parseRoute().page !== 'person-profile' || parseRoute().id !== p.profile_id) return;
                      ev.currentTarget.disabled = true;
                      const res = await writeTool('palepay.people.block', { profile_id: p.profile_id }, { expectedEpoch: viewEpoch });
                      if (res.status === 'epoch_reset') { render(); return; }
                      if (res.status !== 'committed') setBanner('error', humanError(res));
                      else {
                        if (!(await finishCommittedWrite(res, viewEpoch, { reloadRoute: true }))) return;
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
                    disabled: store.epochStale || !store.appliedVersion,
                    'data-testid': 'unblock-person-btn',
                    onclick: async (ev) => {
                      if (parseRoute().page !== 'person-profile' || parseRoute().id !== p.profile_id) return;
                      ev.currentTarget.disabled = true;
                      const res = await writeTool('palepay.people.unblock', { profile_id: p.profile_id }, { expectedEpoch: viewEpoch });
                      if (res.status === 'epoch_reset') { render(); return; }
                      if (res.status !== 'committed') setBanner('error', humanError(res));
                      else {
                        if (!(await finishCommittedWrite(res, viewEpoch, { reloadRoute: true }))) return;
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
  const viewEpoch = store.renderedEpoch;
  const sf = store.settingsForm;
  const sc = store.settingsConflict;
  const approvalMode = store.settings ? store.settings.approval_mode : null;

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
          sc.error = null;
          const sendAud = store.settingsDirty.default_audience;
          const sendEmail = store.settingsDirty.email_notices;
          if (!sendAud && !sendEmail) {
            setBanner('info', 'No settings changes to save.');
            render();
            return;
          }
          const submittedAud = sf.default_audience;
          const submittedEmail = sf.email_notices;
          const audEditSeq = store.settingsEditSeq.default_audience;
          const emailEditSeq = store.settingsEditSeq.email_notices;
          const payload = {};
          if (sendAud) payload.default_audience = submittedAud;
          if (sendEmail) payload.email_notices = submittedEmail;

          const expectedBaseline = sc.needsOverwriteConfirm
            ? (sc.conflictValues || store.settingsBase)
            : store.settingsBase;
          const dirtyConflictParts = (latest) => {
            const parts = [];
            if (sendAud && expectedBaseline && expectedBaseline.default_audience !== null && latest.default_audience !== expectedBaseline.default_audience) {
              parts.push(`default audience is now ${audienceLabel(latest.default_audience)} (was ${audienceLabel(expectedBaseline.default_audience)})`);
            }
            if (sendEmail && expectedBaseline && expectedBaseline.email_notices !== null && latest.email_notices !== expectedBaseline.email_notices) {
              parts.push(`email notifications are now ${latest.email_notices ? 'On' : 'Off'} (was ${expectedBaseline.email_notices ? 'On' : 'Off'})`);
            }
            return parts;
          };
          const markSettingsConflict = (latest, latestVer, parts) => {
            const applied = applyNewerSettings(latest, latestVer);
            const newestSettings = applied.settings || latest;
            const newestVer = applied.version || (latestVer ? { ...latestVer } : null);
            const newestParts = dirtyConflictParts(newestSettings);
            const summaryParts = newestParts.length > 0 ? newestParts : parts;
            sc.externalChanged = true;
            sc.externalSummary = `Settings were updated in another session: ${summaryParts.join('; ')}.`;
            sc.conflictValues = { ...newestSettings };
            sc.conflictVersion = newestVer ? { ...newestVer } : null;
            sc.needsOverwriteConfirm = true;
            sc.error = 'Settings changed in another session. Review the current settings above, click "Load latest settings", or click "Confirm overwrite" to apply your draft.';
          };

          if (sc.externalChanged && !sc.needsOverwriteConfirm) {
            const latestRes = await readTool('palepay.settings.get');
            if (
              (latestRes.version && store.version && latestRes.version.epoch !== store.version.epoch) ||
              (viewEpoch !== null && store.version && store.version.epoch !== viewEpoch)
            ) {
              render();
              return;
            }
            if (latestRes.status === 'ok' && latestRes.settings) {
              const applied = applyNewerSettings(latestRes.settings, latestRes.version);
              const newestSettings = applied.settings || latestRes.settings;
              const newestVer = applied.version || latestRes.version;
              const parts = dirtyConflictParts(newestSettings);
              if (parts.length > 0) {
                markSettingsConflict(newestSettings, newestVer, parts);
                render();
                return;
              }
            }
          }

          const targetVersion = sc.needsOverwriteConfirm
            ? (sc.conflictVersion || store.settingsBaseVersion || store.appliedVersion || undefined)
            : (store.settingsBaseVersion || store.appliedVersion || undefined);
          let res = await writeTool('palepay.settings.privacy.set', payload, {
            expectedEpoch: viewEpoch,
            expectedVersion: targetVersion,
          });
          if (res.status === 'epoch_reset') { render(); return; }
          if (res.status === 'stale_version') {
            const latestRes = await readTool('palepay.settings.get');
            if (
              (latestRes.version && store.version && latestRes.version.epoch !== store.version.epoch) ||
              (viewEpoch !== null && store.version && store.version.epoch !== viewEpoch)
            ) {
              render();
              return;
            }
            if (latestRes.status === 'ok' && latestRes.settings) {
              const applied = applyNewerSettings(latestRes.settings, latestRes.version);
              const newestSettings = applied.settings || latestRes.settings;
              const newestVer = applied.version || latestRes.version;
              const parts = dirtyConflictParts(newestSettings);
              if (parts.length > 0) {
                markSettingsConflict(newestSettings, newestVer, parts);
                render();
                return;
              }
              const retryVer = newestVer ? { ...newestVer } : null;
              if (sc.needsOverwriteConfirm) sc.conflictVersion = retryVer;
              else store.settingsBaseVersion = retryVer;
              res = await writeTool('palepay.settings.privacy.set', payload, {
                expectedEpoch: viewEpoch,
                expectedVersion: retryVer || undefined,
              });
              if (res.status === 'epoch_reset') { render(); return; }
              if (res.status === 'stale_version') {
                const recheck = await readTool('palepay.settings.get');
                if (
                  (recheck.version && store.version && recheck.version.epoch !== store.version.epoch) ||
                  (viewEpoch !== null && store.version && store.version.epoch !== viewEpoch)
                ) {
                  render();
                  return;
                }
                if (recheck.status === 'ok' && recheck.settings) {
                  const applied2 = applyNewerSettings(recheck.settings, recheck.version);
                  const newestSettings2 = applied2.settings || recheck.settings;
                  const newestVer2 = applied2.version || recheck.version;
                  const parts2 = dirtyConflictParts(newestSettings2);
                  if (parts2.length > 0) {
                    markSettingsConflict(newestSettings2, newestVer2, parts2);
                    render();
                    return;
                  }
                }
              }
            }
          }
          if (res.status !== 'committed') {
            setBanner('error', humanError(res));
          } else {
            clearSettingsConflict();
            if (res.settings) applyNewerSettings(res.settings, res.version);
            // Clear dirty flags for committed fields that have not been edited locally again,
            // even if the subsequent refresh fails, so future polls can sync remote changes.
            if (sendAud && store.settingsEditSeq.default_audience === audEditSeq) {
              store.settingsDirty.default_audience = false;
              store.settingsBase.default_audience = null;
            } else if (sendAud && res.settings) {
              store.settingsBase.default_audience = res.settings.default_audience;
            }
            if (sendEmail && store.settingsEditSeq.email_notices === emailEditSeq) {
              store.settingsDirty.email_notices = false;
              store.settingsBase.email_notices = null;
            } else if (sendEmail && res.settings) {
              store.settingsBase.email_notices = res.settings.email_notices;
            }
            if (!store.settingsDirty.default_audience && !store.settingsDirty.email_notices) {
              store.settingsBaseVersion = null;
            } else if (res.version) {
              store.settingsBaseVersion = { ...res.version };
            }
            const commitEpoch = res.version ? res.version.epoch : viewEpoch;
            const commitRev = res.version ? res.version.revision : null;
            const supersededBefore = Boolean(
              store.appliedVersion &&
              commitEpoch !== null &&
              commitRev !== null &&
              store.appliedVersion.epoch === commitEpoch &&
              store.appliedVersion.revision > commitRev
            );
            if (!(await finishCommittedWrite(res, viewEpoch))) return;
            const supersededAfter = Boolean(
              store.appliedVersion &&
              commitEpoch !== null &&
              commitRev !== null &&
              store.appliedVersion.epoch === commitEpoch &&
              store.appliedVersion.revision > commitRev
            );
            // Only sync form fields that have had ZERO local edits since Submit was clicked.
            if (store.settings) {
              if (store.settingsEditSeq.default_audience === audEditSeq) {
                store.settingsDirty.default_audience = false;
                store.settingsBase.default_audience = null;
                store.settingsForm.default_audience = store.settings.default_audience;
              }
              if (store.settingsEditSeq.email_notices === emailEditSeq) {
                store.settingsDirty.email_notices = false;
                store.settingsBase.email_notices = null;
                store.settingsForm.email_notices = store.settings.email_notices;
              }
              if (!store.settingsDirty.default_audience && !store.settingsDirty.email_notices) {
                store.settingsBaseVersion = null;
              }
            }
            const settingsChangedByOther = Boolean(
              store.settings &&
              ((sendAud && store.settings.default_audience !== submittedAud) ||
                (sendEmail && store.settings.email_notices !== submittedEmail))
            );
            if ((supersededBefore || supersededAfter) && settingsChangedByOther) {
              setBanner('warn', 'Your settings change was superseded by a newer update in another session. Showing the latest settings.');
            } else {
              const savedMeta = { kind: 'settings' };
              if (sendAud) savedMeta.default_audience = submittedAud;
              if (sendEmail) savedMeta.email_notices = submittedEmail;
              setBanner('ok', 'Privacy and notification settings saved.', savedMeta);
            }
          }
          render();
        },
      },
      el('h2', { class: 'card-title' }, 'Default privacy & alerts'),
      sc.externalChanged
        ? el(
            'div',
            { class: 'banner banner-warn', role: 'alert', 'data-testid': 'settings-conflict-banner' },
            el('span', {}, sc.externalSummary || 'Settings were updated in another session. Review the changes before saving.'),
            el(
              'button',
              {
                type: 'button',
                class: 'btn btn-sm',
                'data-testid': 'reload-settings-latest-btn',
                onclick: () => {
                  if (store.settings) {
                    store.settingsForm.default_audience = store.settings.default_audience;
                    store.settingsForm.email_notices = store.settings.email_notices;
                  }
                  store.settingsDirty = { default_audience: false, email_notices: false };
                  store.settingsBase = { default_audience: null, email_notices: null };
                  store.settingsBaseVersion = null;
                  clearSettingsConflict();
                  render();
                },
              },
              'Load latest settings'
            )
          )
        : null,
      sc.error ? el('div', { class: 'banner banner-error', role: 'alert', 'data-testid': 'settings-conflict-error' }, el('span', {}, sc.error)) : null,
      el(
        'div',
        { class: 'field' },
        el('label', { for: 'set-default-aud' }, 'Default audience for new payments'),
        store.settings === null
          ? el(
              'select',
              { id: 'set-default-aud', class: 'select', disabled: true, value: '' },
              el('option', { value: '', selected: true }, 'Syncing…')
            )
          : el(
              'select',
              {
                id: 'set-default-aud',
                class: 'select',
                value: sf.default_audience,
                onchange: (e) => {
                  if (!store.settingsDirty.default_audience) {
                    const visibleSet = store.renderedSettings || store.settings;
                    const visibleVer = store.renderedVersion || store.appliedVersion;
                    store.settingsBase.default_audience = visibleSet ? visibleSet.default_audience : null;
                    if (!store.settingsBaseVersion && visibleVer) {
                      store.settingsBaseVersion = { ...visibleVer };
                    }
                  }
                  sf.default_audience = e.target.value;
                  store.settingsDirty.default_audience = true;
                  store.settingsEditSeq.default_audience += 1;
                  if (
                    store.settings &&
                    store.settingsBase.default_audience !== null &&
                    store.settings.default_audience !== store.settingsBase.default_audience
                  ) {
                    store.settingsConflict.externalChanged = true;
                    store.settingsConflict.externalSummary = `Settings were updated in another session: default audience is now ${audienceLabel(store.settings.default_audience)} (was ${audienceLabel(store.settingsBase.default_audience)}).`;
                    store.settingsConflict.conflictValues = { ...store.settings };
                    store.settingsConflict.conflictVersion = store.appliedVersion ? { ...store.appliedVersion } : null;
                    store.settingsConflict.needsOverwriteConfirm = false;
                  }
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
            disabled: store.settings === null,
            checked: store.settings === null ? false : sf.email_notices,
            onchange: (e) => {
              if (!store.settingsDirty.email_notices) {
                const visibleSet = store.renderedSettings || store.settings;
                const visibleVer = store.renderedVersion || store.appliedVersion;
                store.settingsBase.email_notices = visibleSet ? visibleSet.email_notices : null;
                if (!store.settingsBaseVersion && visibleVer) {
                  store.settingsBaseVersion = { ...visibleVer };
                }
              }
              sf.email_notices = e.target.checked;
              store.settingsDirty.email_notices = true;
              store.settingsEditSeq.email_notices += 1;
              if (
                store.settings &&
                store.settingsBase.email_notices !== null &&
                store.settings.email_notices !== store.settingsBase.email_notices
              ) {
                store.settingsConflict.externalChanged = true;
                store.settingsConflict.externalSummary = `Settings were updated in another session: email notifications are now ${store.settings.email_notices ? 'On' : 'Off'} (was ${store.settingsBase.email_notices ? 'On' : 'Off'}).`;
                store.settingsConflict.conflictValues = { ...store.settings };
                store.settingsConflict.conflictVersion = store.appliedVersion ? { ...store.appliedVersion } : null;
                store.settingsConflict.needsOverwriteConfirm = false;
              }
            },
          }),
          store.settings === null
            ? 'Syncing email notification preference…'
            : 'Send email notifications for incoming payments, requests and failed transfers'
        )
      ),
      el(
        'button',
        { type: 'submit', class: 'btn btn-primary', disabled: store.epochStale || store.refreshStale || !store.appliedVersion, 'data-testid': 'save-settings-btn' },
        sc.needsOverwriteConfirm ? 'Confirm overwrite' : 'Save settings'
      )
    ),
    el(
      'div',
      { class: 'card' },
      el('h2', { class: 'card-title' }, 'Approval policy (read-only)'),
      el(
        'div',
        { class: 'preview-rows' },
        el('div', { class: 'preview-row' }, el('span', { class: 'preview-key' }, 'Approval mode'), el('span', { class: 'preview-val', 'data-testid': 'approval-mode-val' }, approvalMode === null ? 'Syncing account policy…' : approvalMode === 'required' ? 'Required before moving money' : 'None (immediate confirm)')),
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
                    `By ${c.author} · ${c.license} (Wikimedia Commons, resized)`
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
  store.renderedEpoch = store.appliedVersion ? store.appliedVersion.epoch : null;
  store.renderedVersion = store.appliedVersion ? { ...store.appliedVersion } : null;
  store.renderedSettings = store.settings ? { ...store.settings } : null;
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
          el('span', { class: 'me-bal-amt' }, displayUsd(store.balance?.balance_cents)),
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
      el('strong', {}, displayUsd(store.balance?.balance_cents))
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
            el('div', { class: 'balance-hero' }, displayUsd(store.balance?.balance_cents)),
            el('div', { class: 'person-sub' }, `Bank: ${displayUsd(store.balance?.bank_balance_cents)}`),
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
    const prevHistEpoch = history.state && typeof history.state.epoch === 'number' ? history.state.epoch : null;
    await ensureSession();
    const ok = await refreshCore();
    if (!ok) {
      throw new Error('Could not load a consistent initial account snapshot. Refresh the page to retry.');
    }
    const curEpoch = store.appliedVersion ? store.appliedVersion.epoch : (store.version ? store.version.epoch : null);
    const fromPriorEpoch = prevHistEpoch !== null && curEpoch !== null && prevHistEpoch !== curEpoch;
    await loadRouteData({ fromPriorEpoch });
    history.replaceState(historyState(), '', window.location.pathname + window.location.search);
    render();
    startPolling();
    window.addEventListener('beforeunload', (ev) => {
      if (!hasUnsavedDraft()) return;
      ev.preventDefault();
      ev.returnValue = '';
    });
    window.addEventListener('popstate', async () => {
      navSeq += 1;
      setBanner(null, null);
      const histEpoch = history.state && typeof history.state.epoch === 'number' ? history.state.epoch : null;
      const curEpochNow = store.appliedVersion ? store.appliedVersion.epoch : (store.version ? store.version.epoch : null);
      const fromPrior = histEpoch !== null && curEpochNow !== null && histEpoch !== curEpochNow;
      const r = parseRoute();
      if (r.page !== 'pay' && store.payForm.preview) {
        store.payForm.leftPayWhilePreviewOpen = true;
      }
      if (r.page !== 'pay' && store.payForm.unresolvedSend) {
        store.payForm.unresolvedSend.leftPayWhilePreviewOpen = true;
      }
      if (r.page !== 'requests' && store.acceptPreview) {
        store.acceptPreview.leftRequestsWhilePreviewOpen = true;
      }
      if (store.splitEdit.id && (r.page !== 'split-detail' || r.id !== store.splitEdit.id)) {
        saveCurrentSplitDraft({ resetActive: true });
      }
      if (r.page !== 'split-detail' || (store.splitDetail && store.splitDetail.split_id !== r.id)) {
        store.splitDetail = null;
      }
      if (r.page !== 'activity-detail' || (store.activityDetail && store.activityDetail.payment_id !== r.id)) {
        store.activityDetail = null;
      }
      if (r.page !== 'person-profile' || (store.personDetail && store.personDetail.profile_id !== r.id)) {
        store.personDetail = null;
        store.personPayments = [];
      }
      render();
      await loadRouteData({ fromPriorEpoch: fromPrior });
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
