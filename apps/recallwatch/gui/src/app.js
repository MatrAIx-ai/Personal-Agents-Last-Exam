import { el } from '/shared/client.js';

// RecallWatch 4-view interactive Consumer Product Safety & Recalls Portal backed exclusively by Agent MCP tools via /api/call.
// Uses constructable CSSStyleSheet (document.adoptedStyleSheets, CSP style-src 'self' compliant) with zero inline styles/scripts.

function installRecallWatchStyles() {
  if (typeof CSSStyleSheet === 'undefined' || !('adoptedStyleSheets' in document)) return;
  const sheet = new CSSStyleSheet();
  sheet.replaceSync(`
    :root {
      --rw-bg: #ffffff;
      --rw-bar: #f0f0f0;
      --rw-surface: #f7f8fa;
      --rw-border: #d5dce2;
      --rw-ink: #1b1b1b;
      --rw-muted: #525d68;
      --rw-blue: #005ea2;
      --rw-blue-dark: #1a4480;
      --rw-red: #b50909;
      --rw-red-bg: #fdf1f1;
      --rw-amber: #8a5300;
      --rw-amber-bg: #fff6e5;
      --rw-ok: #1b5e3c;
      --rw-ok-bg: #e9f5ee;
    }
    html, body {
      margin: 0;
      padding: 0;
      background: var(--rw-bg);
      color: var(--rw-ink);
      font-family: "Public Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      font-size: 16px;
      line-height: 1.5;
    }
    .app-shell {
      display: block;
      min-height: 100vh;
      background: var(--rw-bg);
    }
    .rw-header {
      width: 100%;
      background: var(--rw-bar);
      border-bottom: 1px solid var(--rw-border);
    }
    .rw-utility {
      background: #e6e8eb;
      border-bottom: 1px solid var(--rw-border);
      height: 32px;
      display: flex;
      align-items: center;
      font-size: 13px;
      color: var(--rw-muted);
    }
    .rw-utility-inner,
    .rw-brand-inner,
    .rw-nav-inner,
    .rw-main,
    .rw-footer-inner {
      width: 100%;
      max-width: 1206px;
      margin: 0 auto;
      padding-left: 12px;
      padding-right: 12px;
      box-sizing: border-box;
    }
    .rw-utility-inner {
      display: flex;
      justify-content: space-between;
      align-items: center;
    }
    .rw-brand-band {
      background: #ffffff;
      min-height: 118px;
      display: flex;
      align-items: center;
    }
    .rw-brand-inner {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 20px;
      padding-top: 14px;
      padding-bottom: 14px;
    }
    .rw-brand-left {
      display: flex;
      align-items: center;
      gap: 14px;
    }
    .rw-brand-mark {
      width: 48px;
      height: 48px;
      border-radius: 10px;
      background: var(--rw-blue-dark);
      color: #ffffff;
      font-size: 24px;
      font-weight: 800;
      display: flex;
      align-items: center;
      justify-content: center;
      flex: 0 0 auto;
    }
    .rw-brand-title {
      font-size: 24px;
      font-weight: 800;
      color: var(--rw-blue-dark);
      line-height: 1.15;
    }
    .rw-brand-sub {
      font-size: 14px;
      color: var(--rw-muted);
    }
    .rw-brand-right {
      display: flex;
      align-items: center;
      gap: 12px;
      flex-wrap: wrap;
    }
    .rw-nav-band {
      background: var(--rw-bar);
      border-top: 1px solid var(--rw-border);
      min-height: 58px;
      display: flex;
      align-items: center;
    }
    .rw-nav-inner {
      display: flex;
      align-items: center;
      gap: 8px;
      flex-wrap: wrap;
    }
    .rw-nav-inner button {
      background: transparent;
      border: 1px solid transparent;
      border-bottom: 3px solid transparent;
      border-radius: 4px 4px 0 0;
      padding: 12px 16px;
      font-size: 15px;
      font-weight: 700;
      color: var(--rw-ink);
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      gap: 8px;
    }
    .rw-nav-inner button[aria-current="page"] {
      color: var(--rw-blue-dark);
      border-bottom-color: var(--rw-blue);
      background: #ffffff;
    }
    .rw-nav-inner button small {
      background: #dce8f5;
      color: var(--rw-blue-dark);
      border-radius: 999px;
      padding: 1px 8px;
      font-size: 12px;
      font-weight: 700;
    }
    .rw-main {
      padding-top: 24px;
      padding-bottom: 48px;
    }
    .rw-page-head {
      margin-bottom: 16px;
    }
    .rw-page-head h1 {
      margin: 0 0 6px 0;
      font-size: 32px;
      line-height: 1.2;
      font-weight: 800;
      color: var(--rw-ink);
    }
    .rw-page-head p {
      margin: 0;
      color: var(--rw-muted);
      font-size: 16px;
    }
    .rw-search-bar {
      display: flex;
      align-items: stretch;
      gap: 8px;
      margin: 16px 0 18px 0;
      flex-wrap: wrap;
    }
    .rw-search-group {
      display: flex;
      flex: 1 1 320px;
      max-width: 720px;
      min-width: 0;
      flex-wrap: nowrap;
    }
    .rw-search-group input[type="search"] {
      flex: 1 1 auto;
      min-width: 0;
      padding: 10px 14px;
      border: 2px solid var(--rw-blue-dark);
      border-right: none;
      border-radius: 6px 0 0 6px;
      font-size: 15px;
      color: var(--rw-ink);
      background: #ffffff;
    }
    .rw-search-group button {
      flex: 0 0 auto;
      white-space: nowrap;
      min-width: 88px;
      border-radius: 0 6px 6px 0;
      padding: 10px 20px;
      background: var(--rw-blue);
      color: #ffffff;
      border: 2px solid var(--rw-blue-dark);
      font-weight: 700;
      font-size: 15px;
      cursor: pointer;
    }
    .rw-search-group button:hover {
      background: var(--rw-blue-dark);
    }
    #status {
      margin: 0 0 18px 0;
      padding: 10px 14px;
      border-radius: 6px;
      background: var(--rw-ok-bg);
      color: var(--rw-ok);
      border: 1px solid #bddfcf;
      font-size: 14px;
      font-weight: 600;
    }
    #status[data-error="true"] {
      background: var(--rw-red-bg);
      color: var(--rw-red);
      border-color: #f1b5b5;
    }
    button {
      font-family: inherit;
      font-size: 14px;
      padding: 8px 14px;
      border-radius: 6px;
      border: 1px solid var(--rw-border);
      background: #ffffff;
      color: var(--rw-ink);
      cursor: pointer;
    }
    button.primary,
    .actions button.primary,
    .detail-actions button.primary,
    .rw-form-footer button.primary,
    .rw-brand-right button.primary {
      background: var(--rw-blue);
      color: #ffffff;
      border-color: var(--rw-blue-dark);
      font-weight: 700;
    }
    button.primary:hover,
    .actions button.primary:hover,
    .detail-actions button.primary:hover,
    .rw-form-footer button.primary:hover,
    .rw-brand-right button.primary:hover {
      background: var(--rw-blue-dark);
      color: #ffffff;
    }
    .rw-cat-grid {
      display: grid;
      grid-template-columns: repeat(6, minmax(0, 1fr));
      gap: 12px;
      margin-bottom: 22px;
    }
    .rw-cat-card {
      display: flex;
      flex-direction: column;
      justify-content: center;
      align-items: flex-start;
      text-align: left;
      padding: 14px 14px;
      min-height: 102px;
      border: 1px solid var(--rw-border);
      border-top: 4px solid var(--rw-blue);
      border-radius: 6px;
      background: var(--rw-surface);
      gap: 4px;
    }
    .rw-cat-card[aria-pressed="true"] {
      background: #ebf3fa;
      border-color: var(--rw-blue);
      border-top-color: var(--rw-red);
    }
    .rw-cat-card strong {
      font-size: 14px;
      color: var(--rw-blue-dark);
      line-height: 1.25;
    }
    .rw-cat-card small {
      font-size: 12px;
      color: var(--rw-muted);
    }
    .rw-recall-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 16px;
      margin-bottom: 24px;
    }
    .rw-recall-card {
      display: grid;
      grid-template-columns: 124px minmax(0, 1fr);
      gap: 14px;
      text-align: left;
      padding: 14px;
      border: 1px solid var(--rw-border);
      border-radius: 8px;
      background: #ffffff;
      align-items: start;
    }
    .rw-recall-card[aria-pressed="true"] {
      border: 2px solid var(--rw-blue);
      background: #f5f9fd;
    }
    .rw-product-art {
      display: block;
      width: 124px;
      height: 102px;
      border-radius: 6px;
      border: 1px solid var(--rw-border);
      background: #f4f6f8;
      object-fit: cover;
    }
    .rw-detail-media {
      margin: 14px 0;
    }
    .rw-detail-photo {
      display: block;
      width: 100%;
      max-width: 320px;
      height: auto;
      border-radius: 8px;
      border: 1px solid var(--rw-border);
      background: #ffffff;
    }
    .rw-photo-credit {
      margin: 6px 0 0 0;
      font-size: 12px;
      color: var(--rw-muted);
    }
    .rw-source-link {
      color: var(--rw-blue);
      font-weight: 600;
      text-decoration: underline;
      word-break: break-word;
    }
    .rw-recall-body {
      display: flex;
      flex-direction: column;
      gap: 6px;
      min-width: 0;
    }
    .rw-recall-meta {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 8px;
      font-size: 12px;
      color: var(--rw-muted);
      font-weight: 600;
    }
    .rw-recall-title {
      font-size: 16px;
      font-weight: 800;
      color: var(--rw-ink);
      line-height: 1.3;
    }
    .rw-hazard-box {
      padding: 6px 10px;
      border-left: 4px solid var(--rw-red);
      background: var(--rw-red-bg);
      color: #7d0a0a;
      font-size: 13px;
      font-weight: 600;
      border-radius: 0 4px 4px 0;
    }
    .rw-hazard-box[data-severity="class_ii"] {
      border-left-color: var(--rw-amber);
      background: var(--rw-amber-bg);
      color: var(--rw-amber);
    }
    .rw-hazard-box[data-severity="class_iii"] {
      border-left-color: var(--rw-blue);
      background: #eef5fc;
      color: var(--rw-blue-dark);
    }
    .tags, .row-bottom {
      display: flex;
      gap: 6px;
      flex-wrap: wrap;
      margin-top: 4px;
    }
    .tag {
      display: inline-block;
      padding: 2px 9px;
      border-radius: 999px;
      background: #eef3f7;
      color: var(--rw-blue-dark);
      font-size: 12px;
      font-weight: 700;
    }
    .tag-danger {
      background: var(--rw-red-bg);
      color: var(--rw-red);
      border: 1px solid #f0b8b8;
    }
    .workspace {
      display: grid;
      grid-template-columns: 380px minmax(0, 1fr);
      gap: 20px;
      align-items: start;
    }
    .collection, .detail {
      border: 1px solid var(--rw-border);
      border-radius: 8px;
      background: #ffffff;
      padding: 18px 20px;
      margin-bottom: 20px;
    }
    .collection-head {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 12px;
      padding-bottom: 10px;
      border-bottom: 1px solid var(--rw-border);
    }
    .section-title {
      margin: 0;
      font-size: 18px;
    }
    .collection-count {
      background: #dce8f5;
      color: var(--rw-blue-dark);
      border-radius: 999px;
      padding: 2px 10px;
      font-size: 13px;
      font-weight: 700;
    }
    .record {
      display: block;
      width: 100%;
      text-align: left;
      padding: 10px 12px;
      margin-bottom: 8px;
      border-radius: 6px;
    }
    .record[aria-pressed="true"] {
      border-color: var(--rw-blue);
      background: #f0f6fc;
    }
    .row-top {
      display: flex;
      justify-content: space-between;
      font-size: 13px;
      color: var(--rw-muted);
      margin-bottom: 3px;
    }
    .record-title {
      display: block;
      font-weight: 700;
      font-size: 15px;
      color: var(--rw-ink);
    }
    .record-subtitle {
      display: block;
      font-size: 13px;
      color: var(--rw-muted);
    }
    .detail-actions {
      margin-bottom: 14px;
      padding-bottom: 12px;
      border-bottom: 1px solid var(--rw-border);
    }
    .actions {
      display: flex;
      gap: 8px;
      flex-wrap: wrap;
    }
    .kicker {
      display: block;
      font-size: 12px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      color: var(--rw-blue);
      margin-bottom: 4px;
    }
    .metadata-line {
      display: flex;
      justify-content: space-between;
      gap: 12px;
      padding: 8px 0;
      border-bottom: 1px solid #edf1f4;
      font-size: 14px;
    }
    .metadata-line span {
      color: var(--rw-muted);
    }
    .fields {
      display: flex;
      flex-direction: column;
      gap: 10px;
      margin-top: 12px;
    }
    .field {
      display: flex;
      flex-direction: column;
      gap: 4px;
      font-size: 14px;
      font-weight: 600;
      color: var(--rw-muted);
    }
    .field input, .field select, .field textarea {
      padding: 9px 11px;
      border: 1px solid var(--rw-border);
      border-radius: 6px;
      font-size: 14px;
      color: var(--rw-ink);
      background: #ffffff;
      width: 100%;
      max-width: 520px;
      box-sizing: border-box;
    }
    .field input.rw-input-invalid,
    .field select.rw-input-invalid {
      border: 2px solid var(--rw-red);
      background: #fff9f9;
    }
    .rw-form-section {
      border: 1px solid var(--rw-border);
      border-radius: 8px;
      background: var(--rw-surface);
      padding: 11px 14px;
      margin-bottom: 10px;
    }
    .rw-form-section-head {
      display: flex;
      align-items: center;
      gap: 8px;
      margin-bottom: 8px;
    }
    .rw-step-num {
      width: 24px;
      height: 24px;
      border-radius: 999px;
      background: var(--rw-blue-dark);
      color: #ffffff;
      font-size: 12px;
      font-weight: 800;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      flex: 0 0 auto;
    }
    .rw-form-section-head h3 {
      margin: 0;
      font-size: 15px;
      font-weight: 800;
      color: var(--rw-ink);
    }
    .rw-lot-summary {
      margin-top: 10px;
      padding: 8px 12px;
      border-radius: 6px;
      background: #ffffff;
      border: 1px solid var(--rw-border);
      font-size: 13px;
      color: var(--rw-muted);
      display: flex;
      flex-wrap: wrap;
      gap: 8px 16px;
    }
    .rw-lot-summary strong {
      color: var(--rw-ink);
    }
    .rw-field-error {
      margin-top: 6px;
      padding: 8px 12px;
      border-left: 4px solid var(--rw-red);
      border-radius: 0 6px 6px 0;
      background: var(--rw-red-bg);
      color: var(--rw-red);
      font-size: 13px;
      font-weight: 700;
      max-width: 520px;
      box-sizing: border-box;
    }
    .rw-field-hint {
      font-size: 12px;
      font-weight: 400;
      color: var(--rw-muted);
    }
    .rw-form-footer {
      display: flex;
      align-items: center;
      gap: 12px;
      flex-wrap: wrap;
      margin-top: 16px;
      padding-top: 14px;
      border-top: 1px solid var(--rw-border);
    }
    .rw-receipt-banner {
      margin: 0 0 16px 0;
      padding: 14px 16px;
      border-radius: 8px;
      background: var(--rw-ok-bg);
      border: 2px solid #2b7a4b;
      color: var(--rw-ok);
    }
    .rw-receipt-banner-label {
      font-size: 12px;
      font-weight: 800;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      margin-bottom: 4px;
    }
    .rw-receipt-code {
      font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
      font-size: 20px;
      font-weight: 800;
      color: #0e3d24;
      letter-spacing: 0.02em;
      word-break: break-all;
    }
    .rw-receipt-sub {
      margin-top: 4px;
      font-size: 13px;
      color: #1f5135;
    }
    .rw-footer {
      background: var(--rw-bar);
      border-top: 1px solid var(--rw-border);
      padding: 20px 0;
      font-size: 13px;
      color: var(--rw-muted);
    }
    @media (max-width: 960px) {
      .rw-cat-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); }
      .rw-recall-grid, .workspace { grid-template-columns: 1fr; }
    }
    @media (max-width: 600px) {
      .rw-utility { height: auto; padding: 6px 0; }
      .rw-utility-inner, .rw-brand-inner { flex-direction: column; align-items: flex-start; gap: 8px; }
      .rw-cat-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
      .rw-recall-card { grid-template-columns: 1fr; }
      .rw-product-art { width: 100%; height: 150px; }
      .rw-search-group { flex: 1 1 100%; }
      .rw-form-footer button { flex: 1 1 auto; }
      .metadata-line { flex-direction: column; gap: 2px; }
    }
  `);
  document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
}

installRecallWatchStyles();

const root = document.getElementById('app');
let csrfToken = '';

const PERSON_NAMES = {
  'person-priya': 'Priya Nair',
  'person-dev': 'Dev Nair',
  'person-anika': 'Anika Nair',
};

const TOKEN_LABELS = {
  class_i: 'Class I (High Risk)',
  class_ii: 'Class II (Moderate Risk)',
  class_iii: 'Class III (Low Risk)',
  active: 'Active',
  expanded: 'Expanded',
  closed: 'Closed',
  archived: 'Archived',
  matched_active: 'Active Recall Match',
  matched_archived: 'Archived Match',
  unaffected: 'No Active Recall',
  draft: 'Draft',
  submitted: 'Submitted',
  approved_refund: 'Refund Approved',
  approved_replacement: 'Replacement Approved',
  denied: 'Denied',
  withdrawn: 'Withdrawn',
  refund: 'Full Refund',
  replacement: 'Product Replacement',
  repair_kit: 'Repair Kit',
  receipt_ref: 'Purchase Receipt',
  file_ref: 'Document File',
  asset_ref: 'Photo / Attachment',
  immediate: 'Immediate Alert',
  daily_digest: 'Daily Digest',
  weekly_digest: 'Weekly Digest',
  original_payment: 'Original Payment Method',
  check: 'Mailed Check',
};

function labelOf(token) {
  if (!token) return 'None';
  const key = String(token).toLowerCase();
  if (TOKEN_LABELS[key]) return TOKEN_LABELS[key];
  return String(token)
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

function personName(ref) {
  return PERSON_NAMES[ref] || 'Household Member';
}

function formatDate(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso);
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
}

function metaRow(label, value) {
  return el('div', { class: 'metadata-line' },
    el('span', {}, label),
    typeof value === 'string' ? el('strong', {}, value) : value
  );
}

async function initSession() {
  const hash = location.hash || '';
  const m = hash.match(/access=([^&]+)/);
  if (m) {
    const r = await fetch('/session', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: decodeURIComponent(m[1]) }),
    });
    const out = await r.json();
    if (!r.ok) throw new Error(out.error || 'Session auth failed');
    csrfToken = out.csrf;
    history.replaceState(null, '', location.pathname + location.search);
  } else {
    const r = await fetch('/session');
    const out = await r.json();
    if (!r.ok) throw new Error(out.error || 'Session unavailable');
    csrfToken = out.csrf;
  }
}

const client = {
  async call(name, args = {}) {
    const r = await fetch('/api/call', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Pale-CSRF': csrfToken },
      body: JSON.stringify({ name, arguments: args }),
    });
    return r.json();
  },
};

const state = {
  tab: 'recalls',
  version: null,
  query: '',
  categoryFilter: 'all',
  selectedId: null,
  showNewClaimForm: false,
  recalls: [],
  inventory: [],
  exposures: [],
  watchlists: [],
  claims: [],
  statusMessage: '',
  isError: false,
  claimProofError: '',
  claimFormError: '',
  lastReceipt: null,
  claimForm: {
    recall_id: 'RW-2026-014',
    item_id: 'item-oat-daycare',
    remedy_type: 'refund',
    proof_kind: 'receipt_ref',
    proof_id: '',
    proof_version: '1',
    recipient_name: 'Priya Nair',
    recipient_person_ref: 'person-priya',
    shipping_address: '410 Maple Ave, Apt 3B, Exampleton, MA 02100',
    payout_method: 'original_payment',
    notes: 'Submitted through RecallWatch portal',
  },
};

let reqSeq = 1;
const nextReq = (tag) => `web-rw-${String(tag).toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${Date.now()}-${reqSeq++}`;

async function callTool(name, args = {}) {
  const res = await client.call(name, args);
  if (res.version) state.version = res.version;
  return res;
}

function recallTitle(id) {
  const r = state.recalls.find((x) => x.id === id);
  return r ? `${r.brand} — ${r.product_name}` : id;
}

function itemLabel(id) {
  const it = state.inventory.find((x) => x.id === id);
  return it ? `${it.brand} ${it.product_name} (Lot ${it.lot_code})` : id;
}

async function refreshAll() {
  const [recalls, inv, watchlists, claims] = await Promise.all([
    callTool('recallwatch.recall.search', state.query ? { query: state.query } : {}),
    callTool('recallwatch.inventory.list', { include_archived: true }),
    callTool('recallwatch.watchlist.list', {}),
    callTool('recallwatch.claim.list', {}),
  ]);
  state.recalls = recalls.items || [];
  state.inventory = inv.items || [];
  state.exposures = inv.exposures || [];
  state.watchlists = watchlists.items || [];
  state.claims = claims.items || [];
  render();
}

async function runWrite(label, tool, args) {
  state.isError = false;
  try {
    const res = await callTool(tool, {
      ...args,
      expected_version: state.version,
      request_id: nextReq(label),
    });
    if (res.status === 'committed') {
      if (res.claim_receipt_id) {
        state.lastReceipt = res.claim_receipt_id;
        state.statusMessage = `Remedy claim submitted. Confirmation Receipt: ${res.claim_receipt_id}`;
      } else {
        state.statusMessage = `${label} completed.`;
      }
      state.isError = false;
    } else {
      const code = res.code || (res.error && res.error.code) || res.status;
      const msg = res.message || (res.error && res.error.message) || 'Request could not be completed.';
      state.statusMessage = `${label} blocked (${code}): ${msg}`;
      state.isError = true;
    }
    await refreshAll();
    return res;
  } catch (err) {
    state.statusMessage = `${label} failed: ${err.message}`;
    state.isError = true;
    render();
    return null;
  }
}

async function submitProofClaimFlow() {
  state.isError = false;
  state.claimProofError = '';
  state.claimFormError = '';
  const f = state.claimForm;
  const proofRef = f.proof_id.trim()
    ? { kind: f.proof_kind, id: f.proof_id.trim(), version: Number.parseInt(f.proof_version, 10) || 1 }
    : null;

  const preview = await callTool('recallwatch.claim.preview', {
    recall_id: f.recall_id,
    item_id: f.item_id,
    remedy_type: f.remedy_type,
    ...(proofRef ? { proof_ref: proofRef } : {}),
  });
  if (preview.status !== 'ok' || !preview.eligible) {
    const reasonList = Array.isArray(preview.reasons) && preview.reasons.length ? preview.reasons : [preview.code || 'ineligible'];
    const reasons = reasonList.join(', ');
    if (reasonList.includes('PROOF_REQUIRED')) {
      state.claimProofError = 'Proof of purchase reference is required for this recall before submitting (no claim was created).';
    } else if (reasonList.includes('PROOF_REFERENCE_INVALID')) {
      state.claimProofError = 'Proof reference format is invalid. Use letters, digits, hyphens, underscores, or periods with no spaces.';
    } else {
      state.claimFormError = `Claim cannot be submitted (${reasons}).`;
    }
    state.statusMessage = `Claim validation failed (${reasons}): please review the highlighted field below.`;
    state.isError = true;
    render();
    return;
  }

  const draft = await runWrite('Create claim draft', 'recallwatch.claim.create_draft', {
    recall_id: f.recall_id,
    item_id: f.item_id,
    remedy_type: f.remedy_type,
    ...(proofRef ? { proof_ref: proofRef } : {}),
    recipient_person_ref: f.recipient_person_ref,
    recipient_name: f.recipient_name,
    shipping_address: f.shipping_address,
    payout_method: f.payout_method,
    notes: f.notes,
  });
  const draftId = draft && (draft.id || (draft.item && draft.item.id));
  if (!draft || draft.status !== 'committed' || !draftId) return;

  const submitted = await runWrite('Submit claim', 'recallwatch.claim.submit', { id: draftId });
  if (submitted && submitted.status === 'committed') {
    state.selectedId = draftId;
    state.showNewClaimForm = false;
    state.claimProofError = '';
    state.claimFormError = '';
    render();
  }
}

// Public-domain U.S. CPSC recall product photos (17 U.S.C. § 105) decoded to CSP-compliant blob: URLs.
const CPSC_PHOTOS_B64 = {"asset-cpsc-27065": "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", "asset-cpsc-27067": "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", "asset-cpsc-27068": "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", "asset-cpsc-27070": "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", "asset-cpsc-27071": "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", "asset-cpsc-27072": "/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBUODAsLDBkSEw8VHhsgHx4bHR0hJTApISMtJB0dKjkqLTEzNjY2ICg7Pzo0PjA1NjP/2wBDAQkJCQwLDBgODhgzIh0iMzMzMzMzMzMzMzMzMzMzMzMzMzMzMzMzMzMzMzMzMzMzMzMzMzMzMzMzMzMzMzMzMzP/wAARCAEvAUADASIAAhEBAxEB/8QAHAABAAEFAQEAAAAAAAAAAAAAAAMBAgQFBgcI/8QARBAAAgEDAQQGBQoFAgUFAAAAAAECAwQRBRIhMVEGE0FhcZEHIjJSgRQjM0JicpShsdEVFlWSwSQ0RFOChPA1RWOTov/EABYBAQEBAAAAAAAAAAAAAAAAAAABAv/EABYRAQEBAAAAAAAAAAAAAAAAAAARAf/aAAwDAQACEQMRAD8A9/AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAFMrmhtLmgKgptR5jajzAqCm1HmNqPNAVBTK5oqAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAOf6UazV0y3p07dfO1W1tckBvpVIR9qSRiVtWsqH0lxTX/UedfK7y6y6txN9ze4pGnv3tthK7er0p0+n7MpT+7Ew6nS6O/qrab8Wkc1GK7ESxiylZlz04uoycadtHK8WYE+mWr1H6lOlDxwYcbOpUv61GMlGKgpZ5ZyQTtq1Grs7L8gjNfSPXavC5hHwLf4pr1T/AI6fwizH+djxcvMpty7ZS82Bku412XG/r/2s11bWNUU3GOqVdzw3ksvbt011cZS2nx38Eafq6bjOOZes8+AHQwvNdcVKOpXDT4PZbL1qfSCn/wC4VP8AqizSRrOMUoykkuCyXdfP35+bA3sekPSCn/xkJfeRPT6X65T9pUanhg56NavLhOfmVxcTmo+tv7gOuodONQTSq2kV37zbUul83FOpaSX3ZZOIrW9zbUrZOpnrKqi1yz2G4hOUIKOdyQHV0ulllP6SM4eMTPo65p9f2biGeWTh+sT9qEWWSjRlxg14Ba9IhXpVFmNSL+JIeYTjOnTboXE4S7MSaN50T126q3b0+8m6sXHNOo+K7mQrswAFAAAAAAAAAAAAAAAAAAAAAA4HpfW63VoU1whH9TvZPEW+SPN9Yk62sV58UngJrGowxAvlJU+O98iSEMRSIdnam2VE9OSdLbaec42UT0qlOWVKM4tdjIKcViSfIvoZnRSWMuTX5gZNFRncylFYSilwMmVJS9pZIbRYqTXcjMwgrFdpTfYQVrOlCDk0u42DwYN1U2p7K4R/Ug009KhUk5SSbbyzV1La1jWcdis49s1HcjpjVTrSjWhSWGpwm8+BU0p6VRcE1jDXImjpdKPYvIzaOHRg1w2SRYAxI2NJdhLCjCn7K3k24YQGJd4Uac5b1GaZSdzQjDKjNvOEkit/uoL7yMGbcKNXLS9TaQGXGtGcJPEoSis7Mi2ncRm8NYZh057VGDb3tZD5gbFvcWaVVdvrVGXD1sFIS24J80QOXVXlOfKSYHrEXtRT5oqQWVTrbOlPnEnI0AAAAAAAAAAAAAAAAAAAAAIrmexbzlyR5xV+cupy5yO+1aexp9R81g4SCzVb7wmr2sRb5IggjKlhR3rOewtW/sXkUQVakYQbTz4EFrcOlU2anDaynyZsVjtKvZwQT2n0kt/YZTZq3LYeY7nzRLQvXKahU7eDAyqtTYg5GvySXtZQjmTworLNHWvalVtJuMeSKMu8vYU6coQnHa4OWd0Tma2qNX9OrTTdKktlJ/WT4m0WyvqfkX4j7n5BGTp1/SdJQdROn9ST7O5mzTTWTROMX9X8i+ldVKG6Dez7rW4K3eRkioVo16SnHdzXIx729+Tvq4Yc3xz2EF2oPNGK3e0jn9RvVsuhCW1LGzJrsXLxM2VWVWW1Ue0+8vjsrsXkVIwbO424pSaTjueTMbTW5p+DJfVKZS37vIhE1CWaS7iO53SjIuoyi8pJJ8d3aWXPsZKPSdAq9bpNJ54bjZnO9Eau3p7hyOiI0AAAAAAAAAAAAAAAAAAAAANTr89mzUebOPpQbk9x1PSCe6EeSbObpNbwik6U5S3NJCNu+2XkiXbS4ljuaUeNSK+JReqEe1tlepp8s+JC72glnrMkctQpLhtP4EGU6dNfURHJQXCMV8DDqanBcIv4sw6+ruMJNQj5lGRUltzlJ7y1Go/i0uGzEs/i1TO5QCVvMjJof4tV96HkVWsVOcfIDeg0X8Xq8dqHkXrVqqxlQBW64FsoQk8yjFvvRqnq0kt8Yh6u48YRf/UBtOoovjTj5FHa0X9THgzXR1mnwcH8GSLV7fOHtIDL+SQ7JSRa7N9lTzRHDVLWbeKuMccoljeUJPEa0M+IFkbarCSacXjvLriD6tk6qKXBp+BbUeYNAdL0OqYc6b91HXHEdFp7F9Be9HB25GsAAAAAAAAAAAAAAAAAAAAAHKdJa+zcbCeHsPGTjHcXrT9aTX2EdJ0jq7WpzXJYNFTrqy+cmpNLe9lZZU1rZ1qknvnLPeysKkuZDcXEKt1OpGMlCUt2d2BGp2KLfg0EZSmw5vBF1mI52X4ZI5XUFxjJAXVqr2TT31xNqMd29mbWuYyjuyae5ntVkuSCKqpJv9iu0285Is4W/gWqvB8H57iifa8QpbjGdzHOFF+ZXrn2QkwMjO7i/MZfNmPK4UeMZFVcQxlvHcBkOcs8fzLJ1ZLfuyUUlJZTyiyYE9GrJpvtL9p43bvAxaFTEnHDbwZHW/ZYF23LGOJZOpNLGdw6xcmWymscGAjXqxllVJLweDaW9xqUoLq51Gt3trdj4mhp3NOpWjGKlva4naVprYpRTytjd5Abro3cyhqFCNSSc879lbj0k8o0mo4anRf2kerReYRfNGWsVAAUAAAAAAAAAAAAAAAAD3IFs3inJ9wHn2tT29RrvlLBrK0JS2cLKxwMnUKm1eXD51GQynjD5RKy0d/OTqYUMJbs4MaLwjMqTy457d5X1Wt6T+AGC5t8WWTrSjy8jLlSpP6pBVoQfBtAYU6ycW2llPsNZUqt1pNLKzzNlVtVsTxPs7UYFOznLae1F7wiOVbdiSwn25InU2IpLG13oyLmzqxUMJPfzMatb1lUSVN8Ci1zc8bWPgh3ZKKnVUvo5eRa4VPcl5EF+04Ldx7y6hUdRuMmvIs2ZOG+MvItobSuV6r8ijNjPY9SPrYLZVX7u7xKxj8/JYfDkW3EXGm3svyAilPDbUmizrXnK3vvyVqxklhRfkR04zcl6kvICaVdtetB7u4pGfqN8OWC7qqufo5eRWnb15ZTp4QEuk9VO6UasIyT5rgdJCu1cdQ+xZRztpa1oXGcJbs8e03roTWp05uSxu/MDd2j2LuE+1SR6zbS2rak+cUeSReKn5nqumz29OoS+yZaxlgAKAAAAAAAAAAAAAAAAEdd4oTfcSGPey2bKq/ssDy+5m5XE++Tf5ltxLZozf2CyT2q7feW3Us2rlziistbUe+Pgiu1uIqks7L+A2twRe5EFWRWUjHqz3oCOrP1Km/sIbd+18ClSXzdR/AW+7a8f8FF11L6L7xDUfzvwJbr2Kb+0Q1fpPgAT3jLKL2hkCRP1OJFTaVxHxDe4jUvnkBsoy+feORS5fzT+BDby2qkn9kmqr5vafNYQGNXeWRU3wZJUeZOXYZMKSjFyjjhloCDOcZK03hGZBp9iJJNcgMZRxsT4bzZzkutg+2MUv8AJbP/ANLW5fSf4I5z+fkuSj+mANo5YqxfM9S0Ge3pFB9x5OpZVOXcj1HoxPa0Wl3EaxuQARQAAAAAAAAAAAAAAAAw9Vls6bXf2H+hmGv1p40m4f2H+gHl21iTly3kVSe3psXy3PzKVp7NOb7iOEtrTase2LT8yste5Zj4NldtcyJ5Umnu7SmUwispkFWe8Ta7DHqywyi2cs033yJKPs+LbMdv1IeLZPSfqrwAvuv9v3ppmPVeXF9xkVfWpTXcYjzKjHHEC5P1xnvI4yWUu0q0svcBeyKLzNl0vV4FlKLc94GZar2uWceRkb5rOc5IbRrZX2sknWdXJRkvV95IClKLe0uOXjeZE0oU2+xIhg8PaXDswXVqqcVTzve94Ajp1YYWZ4JHVp9kzGcWsLil2riTKEHaznmTeUlvAyJ16U6dKMJPaziXJllOpt1qr5t/+fkYkaiUk+WStpPFV57cAb2g9q3pvluPUOiMtrRo9zPK7SWbdrlM9Q6GvOj/ABJq46MAEaAAAAAAAAAAAAAAAADW688aPcfcZsjU9I3jRbj7rA8ovJ4glzkWWslUo3Uex7P64Ib2ea8I54byK1qNULxp8Ixx5lZY9ao3WqyfvP8AUs2yGtVTqza+s84LdtY4lRWU97InLNRp8MlJTy3vI5T2ZN9oFZ7tlckzIp8TDcspfdMmEsMCeTzF+BgqT6hJGU57mYUN9DjzALKkmXt72RRntYRc5Lae8C+o+PgXUnul4MiqSwX0vopPO/AGVRWaEF3FylODzP14fmR0JfMw39hWcvVApKu9uTjzMeFw28y48yjljaf2jH2sTeOYGzhPaw1vZmRowlbSnJtS20sJ9mGYVv7KJ3LE0wMOc8LZ5srRnir38CCq/nF4l0JYmu5gb6yqbTqLm1I9U6FPOlNd55HaVEqsccHuPWOg7zpk13k1cdUACNAAAAAAAAAAAAAAAABz/SW8hKwu7eLzKnS2pPll8DZ6pfLT7KVbdtv1YJ8zz7VNWjT0++p1Zt1q9PMe/flgcRdXCnctL60vyLqNTZsLmXvzjFfqaqFwqtaVVPKe6PgS/K4fJ+qUt+02ysLaks9pmWNpG42p1nJU1uWO1mrnVy9282unSlO3inuWXgC2/s6Nuk6O23xab7DVzeGzb3Mp5jCUcN7WH8DRybb+BRNTe1DvSNhp1KNdylLDwljPA1VCWJpPgbbSJbMasG8etuaAu1GnClsNJJyTzg1lT1KMYruNhqdTakk3uSwaqrJykmuHECsYOVSMYb5S3JG9o6PaTo7UqlXa7WmaSxlJ3tLC7To6dKSgm9+/gBz9en1VWVPLaXBvtQtZLMovgy6+m5VIS+zw+JjUpNSzwQGzsIRnUjCayknuZkXtKMKW2kl63YjEs6iVfaj2v9TL1J4s5YbbeOIGnqT9TPNkcXmXxKVZqSSUWsJIshJba3gdFpVqrlNzbUE8LHaZGpWMbWEalNyaziSf6jRqmzaxJdVr/wCmkuaZFc1Wl65WEssgnPak0k20+xCFTDwVG0p1tiWPCSPV+huo07axo7bxCtU2M8njceM1K2Kaa9qLz8DvOjmqUq2j0rWMm6jm5r7pNXHsYNToGoO9s3TqSzVo4UnzXYzbEaAAAAAAAAAAAAAAAAazXYRqWChOKknNbmc7PoxZX1P1tqD7t50etP8A0kPvogtPYQHBX3ovhObqWtVKT5PZZz976PtUtm5KlOS5pZ/Q9piTRA+cLjQNSt5NOln8mW0I1LaKjcUq8Gnxw8H0jUtbe4jitQp1F9qKZrbjoto9xnNpGDfbBtBI8Aua1KXrRrt4T3POTWuq3xf5HvN16O9Mr56upOP3oqRpLr0VweXRnRl3NOIpHke0oz3cO82mlTxttvizsbj0ZXtPOzbqa+y0zXy6F6naNuNtUj402y1I56+mnV3712o11aNOPsvGWdJcdHLtyzUpzTXiv1RgVujdw+DkvIUjUW0sXMU5NJPijeqcYxy5yxzUzDXR68hUUk/yMyOnXsY4xn4CkaW7k1VSTb7+ZZTUXPEs/A2dXQrurPaf6F9Lo7cbWXl+SFIx6DjGtFRSSz2GXqM822F3GVR6O3O0nGEm1/5yM+PRPUrvCdCbjyUGKRxUquEUprMtryR6Hb+ji7m8u3a+80jb23o0k8dbUpRXi3+gpHC6fVVO3jtPZ3du4kua3XwcacZVJYaWE3xPULX0d6fSx1lVy+7BL9TcW/RPSbfH+nc2vflklWPCqOiX1WT2KcltdjNvZdAtTuWn1c8c9k9wpWFrbrFG3pQ+7BIkcQR5ZZei7OHd1FjlKWf0Oos+h1hZQ+tJrluR1DRHNeqwqHRrelbSrQpQUI7uBtjW6b9PW8EbIAAAAAAAAAAAAAAAADWa2/8ATUl/8hDaewSa4/mKP3/8EVr7AGZFksWQJl6YGRGRIpGMpF6kBPkpki2w5gXyaIZMORY2BZJRb3pPxOVlq8oTlRuLa0nPrZw2pPCpJTaTq7vVTWMPtOokyCckk28YfHvA5OjrFOoqtWdhazp9a0oR+kjBJbUksb4rEt5Wpf06E6lSen2zpyhCdKi1io003lLG9bk3yydDWVO4pzpzinCa2ZLmuRiutU25S34i2kuxdz8d3mBqaWq02ntafYUpKtGko1J4ectNtY3LdnL4ok/j1KmqklbWWxByxJT9tKWz6qx7XbjkdE4Ljhb+OUXRS5LyAkjBR4JfBE0URxJogXxSJUiOJKgLki7BRFwFjRZJEjLJARSIp+yyaSIp+ywI9O/3NbwRsjW6f/uqv3f8myAAAAAAAAAAAAAAAAA0+vVIRjbQlOKlKb2U3hvd2Ftsmob1g5b0x2kq/Q6FxDO1b3EZZXFJpo8SsOmPSPTXs2utXkIrhGVTbXlLIH06mXpngFp6W+lNvhVZ2d0l/wA2hh+aZu7X023UcK70OjPm6Ndx/VMD2ZMuTPMLb006JUx8p02/ovt2diov1Rt7f0r9Ea+Nq+r0G/8Am20l+mQO52im0c3Q6edFbjHV6/YpvsnPY/XBsaOu6RcLNHVbGp924i/8gbJyLGyKNzQn7NxRl4VE/wDJdtwf14f3IBI0lzezlWezs7Ky1DDy0nhvJuKk4qnJ7cc495HP61sWWl3eoU6adxTp/NvO7abST82n8AKVL+5uLupZ6VSp1alJ7Ne4rN9VRfu4W+Uu5cO0njoep1GqstenGsuDjaU9lfB7/wAzYaPpdLTtPoWsN/Vx9aT4ylxcn3t5ZtI092QOYnqF/o9SMdZVGdpKSjG+oJxjFvclUi/Z+8txNX1Xqb7qIwUkuKW+Xly4vPcby6tKN1b1KFemp0qsXCcJcGnxRzXRy3jV0+dvc5q1dPualttyftKPst9+y0gOipvMU+xrJNEhjKK+tH+5EinD34f3ICeJJExncUIe1XpR8aiX+SCrrelW6zW1Syp4964gv8gbNFcnN1+nnRS1+l6QafldkKqk/wAsmrufSz0Ot87OpVK75Ubeb/VIDt2yxs8zuvTd0fpp/JrDUa774xgvzbNLd+nOrLKs9BhHk69w3+SQHsUmRS3p43+B4Ld+mTpRcZ6iNhap+5RcmvjJnP3/AE86VahGSr65dqL+rSkqa/8AykB9J2FSC1CpSc49Z1edjO/GeODanjvoPt6lWerajWlOpNqFPbnJyb4t738D2IAAAAAAAAAAAAAAAADSdLtN/i3RTUbNLMp0W4+K3r9D5Tq03Tryi1jDPsdrKwz5m9IfR+WhdKLqlGDVCrLraT5xf7b0Bx4AAAAAU2Y+7HyKgAklwWPAu25r68v7mWgC51KmN1Sf97JrW+urWvTqfKKzjCSk4OpJp4eeGTHKoD6u0XULfVtLtr63mpUq9NTTX5r4M2iTxg+a+h3T7UOiUnQVNXVhOWZUZSw4vnF9h6bT9NHR1223OhexqY+j6tN58cgeg3NWnQpTq1JKFOEXKUnwSXFny30i1qrqfSHULy3uK0aFevKcYxnKKx2bk+R03TL0nXvSW3nYWdGVnYy9v1szqLk3y7kcA9wF3W1HxqVG++bG3P35/wBzLQAe/jv8d5TZj7sfIqAAAAAoAKhLJTBuOjmj1tb1q1sKMW5Vqii+5dr8gPefRPpb07oPb1JxxUu5yrPw4L8kdyQ2lrTsrOja0VinRgoRXclgmAAAAAAAAAAAAAAAAAHJ9PeiEOlWj4pJRvqGXRk/rc4vxOsAHyJqWl3WmXU7e7oVKNSDw4zi0Yew+T8j7Cq21Cv9NRp1PvwT/U5K89GHRq9va11Vt6qqVZuclGq4rL5JAfNLSW5tJ97KZj7y8z6u0zojoek2fyW30+jOntOWa0FN5fezLeg6Q+Ol2X/0R/YD5G3e8vMbua8z62fR3RXx0ixf/bx/YtfRrQnx0ew/Dx/YD5L3c15jdzXmfWb6L6A+Oi6f+Hj+xT+Vej/9E0/8PH9gPk3dzXmPivM+sf5T6Pf0TT/w0f2Kfyl0d/oenfho/sB8pKWOOPMu2444n1X/ACj0c/oenfh4/sU/lHo5/Q9O/Dx/YD5Tck+GPMt+K8z6u/lHo5/Q9O/Dx/Yr/KXR3+h6d+Gj+wHyfu5rzG7mvM+sf5T6Pf0PT/w0f2H8qdH/AOiaf+Hj+wHydu5rzG73l5n1mui+gLhoun/h4/sVXRnQlw0ew/Dx/YD5L3e8vMZj7y8z62XRzRFw0ixX/bx/YuWg6OuGlWX4eP7AfI6w9yab8S7YlyfkfWV50a0a9s6trU062jTqx2ZOnSjGWO5pbjnY+ijotGSl8mrvHOtID50trWrdVo06MJVJt4Sgm3+R796M+g0uj9q9Sv6ezfVo4hB8aUf3Z3lCytbZLqbelDCwnGCTMgAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA/9k=", "asset-cpsc-27082": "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", "asset-cpsc-27084": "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", "asset-cpsc-27085": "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", "asset-cpsc-27086": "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", "asset-cpsc-27087": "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", "asset-cpsc-27088": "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"};
const cpscPhotoUrlCache = new Map();

function getCpscPhotoUrl(assetId) {
  if (!assetId || !CPSC_PHOTOS_B64[assetId]) return null;
  if (cpscPhotoUrlCache.has(assetId)) return cpscPhotoUrlCache.get(assetId);
  const bin = atob(CPSC_PHOTOS_B64[assetId]);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  const url = URL.createObjectURL(new Blob([bytes], { type: 'image/jpeg' }));
  cpscPhotoUrlCache.set(assetId, url);
  return url;
}

function makeRecallThumb(recall) {
  const url = getCpscPhotoUrl(recall.label_asset_id);
  if (url) {
    return el('img', {
      class: 'rw-product-art',
      src: url,
      alt: `${recall.brand} ${recall.product_name} (U.S. CPSC recall photo)`,
    });
  }
  return makeProductSvg(recall);
}

function makeProductSvg(recall) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 124 102');
  svg.setAttribute('class', 'rw-product-art');
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', `${recall.brand} ${recall.product_name} illustration`);

  const sev = String(recall.severity || '').toLowerCase();
  const accent = sev === 'class_i' ? '#b50909' : sev === 'class_ii' ? '#9a5b00' : '#005ea2';
  const bgFill = sev === 'class_i' ? '#fdf2f2' : sev === 'class_ii' ? '#fff8ec' : '#eef5fc';

  const bg = document.createElementNS(ns, 'rect');
  bg.setAttribute('width', '124');
  bg.setAttribute('height', '102');
  bg.setAttribute('fill', bgFill);
  svg.appendChild(bg);

  const topBar = document.createElementNS(ns, 'rect');
  topBar.setAttribute('width', '124');
  topBar.setAttribute('height', '18');
  topBar.setAttribute('fill', accent);
  svg.appendChild(topBar);

  const sevText = document.createElementNS(ns, 'text');
  sevText.setAttribute('x', '8');
  sevText.setAttribute('y', '13');
  sevText.setAttribute('fill', '#ffffff');
  sevText.setAttribute('font-size', '10');
  sevText.setAttribute('font-weight', '700');
  sevText.textContent = sev === 'class_i' ? 'CLASS I ALERT' : sev === 'class_ii' ? 'CLASS II' : 'CLASS III';
  svg.appendChild(sevText);

  const textHint = `${recall.category || ''} ${recall.product_name || ''}`.toLowerCase();
  if (/food|oat|milk|snack|grocery|formula|beverage|tea|spice/.test(textHint)) {
    const box = document.createElementNS(ns, 'rect');
    box.setAttribute('x', '38'); box.setAttribute('y', '28'); box.setAttribute('width', '48'); box.setAttribute('height', '58');
    box.setAttribute('rx', '5'); box.setAttribute('fill', '#ffffff'); box.setAttribute('stroke', accent); box.setAttribute('stroke-width', '2');
    svg.appendChild(box);
    const band = document.createElementNS(ns, 'rect');
    band.setAttribute('x', '38'); band.setAttribute('y', '46'); band.setAttribute('width', '48'); band.setAttribute('height', '16');
    band.setAttribute('fill', accent); band.setAttribute('opacity', '0.18');
    svg.appendChild(band);
  } else if (/battery|charger|power|electronics|lamp|heater|kettle|appliance|fryer|blender/.test(textHint)) {
    const body = document.createElementNS(ns, 'rect');
    body.setAttribute('x', '32'); body.setAttribute('y', '30'); body.setAttribute('width', '60'); body.setAttribute('height', '52');
    body.setAttribute('rx', '8'); body.setAttribute('fill', '#ffffff'); body.setAttribute('stroke', '#1a4480'); body.setAttribute('stroke-width', '2');
    svg.appendChild(body);
    const dial = document.createElementNS(ns, 'circle');
    dial.setAttribute('cx', '62'); dial.setAttribute('cy', '56'); dial.setAttribute('r', '14');
    dial.setAttribute('fill', bgFill); dial.setAttribute('stroke', accent); dial.setAttribute('stroke-width', '2');
    svg.appendChild(dial);
  } else {
    const shield = document.createElementNS(ns, 'rect');
    shield.setAttribute('x', '36'); shield.setAttribute('y', '30'); shield.setAttribute('width', '52'); shield.setAttribute('height', '54');
    shield.setAttribute('rx', '10'); shield.setAttribute('fill', '#ffffff'); shield.setAttribute('stroke', accent); shield.setAttribute('stroke-width', '2');
    svg.appendChild(shield);
    const dot = document.createElementNS(ns, 'circle');
    dot.setAttribute('cx', '62'); dot.setAttribute('cy', '57'); dot.setAttribute('r', '10');
    dot.setAttribute('fill', accent); dot.setAttribute('opacity', '0.25');
    svg.appendChild(dot);
  }

  const label = document.createElementNS(ns, 'text');
  label.setAttribute('x', '62');
  label.setAttribute('y', '95');
  label.setAttribute('text-anchor', 'middle');
  label.setAttribute('fill', '#3b4652');
  label.setAttribute('font-size', '9');
  label.setAttribute('font-weight', '600');
  label.textContent = String(recall.brand || 'Product').slice(0, 16);
  svg.appendChild(label);
  return svg;
}

function renderRecallsView(searchBarNode) {
  const matchedRecallIds = new Set();
  for (const e of state.exposures || []) {
    if (e.exposure_status === 'matched_active') {
      for (const rid of e.matched_recall_ids || []) matchedRecallIds.add(rid);
    }
  }

  const allItems = [...state.recalls].sort((a, b) => {
    const dt = String(b.published_at || '').localeCompare(String(a.published_at || ''));
    if (dt !== 0) return dt;
    const aReal = a.data_source === 'cpsc_official_api' ? 0 : 1;
    const bReal = b.data_source === 'cpsc_official_api' ? 0 : 1;
    return aReal - bReal;
  });
  const categories = [
    { id: 'all', title: 'All Recalls', sub: `${allItems.length} advisories`, match: () => true },
    { id: 'class_i', title: 'Class I High Risk', sub: 'Urgent safety alerts', match: (r) => r.severity === 'class_i' },
    { id: 'matched', title: 'Household Matched', sub: `${matchedRecallIds.size} active matches`, match: (r) => matchedRecallIds.has(r.id) },
    { id: 'food', title: 'Food & Grocery', sub: 'Allergens & pantry', match: (r) => /food|grocery|oat|milk|snack|pantry|beverage/i.test(`${r.category || ''} ${r.product_name}`) },
    { id: 'appliances', title: 'Home & Appliances', sub: 'Kitchen & electronics', match: (r) => /appliance|kitchen|electronics|battery|heater|kettle|charger|fryer|blender/i.test(`${r.category || ''} ${r.product_name}`) },
    { id: 'nursery', title: 'Baby & Nursery', sub: 'Child & family gear', match: (r) => /baby|child|nursery|toy|stroller|crib/i.test(`${r.category || ''} ${r.product_name}`) },
  ];
  const activeCat = categories.find((c) => c.id === state.categoryFilter) || categories[0];
  const items = allItems.filter((r) => activeCat.match(r));
  const selected = items.find((r) => r.id === state.selectedId) || items[0] || null;
  if (selected && state.selectedId !== selected.id) state.selectedId = selected.id;

  const pageHead = el('div', { class: 'rw-page-head' },
    el('h1', {}, 'Recalls & Product Safety Warnings'),
    el('p', {}, 'Search official product recalls, inspect hazard severity, check household exposure matches, and file remedy claims.')
  );

  const catGrid = el('section', { class: 'rw-cat-grid', 'aria-label': 'Recall categories' },
    ...categories.map((c) => {
      const btn = el('button', {
        class: 'rw-cat-card',
        type: 'button',
        'aria-pressed': activeCat.id === c.id ? 'true' : 'false',
      },
        el('strong', {}, c.title),
        el('small', {}, c.sub)
      );
      btn.addEventListener('click', () => {
        state.categoryFilter = c.id;
        state.selectedId = null;
        render();
      });
      return btn;
    })
  );

  const resultsSection = el('section', { 'data-view': 'recalls', 'aria-label': 'Product safety recalls' },
    el('div', { class: 'collection-head' },
      el('h2', { class: 'section-title' }, `${activeCat.title} (${items.length})`),
      el('span', { class: 'collection-count' }, String(items.length))
    ),
    el('div', { id: 'records', class: items.length ? 'rw-recall-grid' : '' },
      items.length
        ? items.map((r) => {
            const active = selected && selected.id === r.id;
            const isMatched = matchedRecallIds.has(r.id);
            const btn = el('button', {
              class: 'record rw-recall-card',
              type: 'button',
              'data-record-id': r.id,
              'aria-pressed': active ? 'true' : 'false',
            },
              makeRecallThumb(r),
              el('div', { class: 'rw-recall-body' },
                el('div', { class: 'rw-recall-meta' },
                  el('span', {}, r.announcement_id ? `CPSC #${r.announcement_id} · ${r.brand}` : `${r.brand} · ${r.id}`),
                  el('time', {}, r.published_at ? `Published ${formatDate(r.published_at)}` : `Remedy by ${formatDate(r.remedy_deadline_at)}`)
                ),
                el('span', { class: 'rw-recall-title' }, r.product_name),
                el('div', { class: 'rw-hazard-box', 'data-severity': String(r.severity || '').toLowerCase() },
                  `HAZARD: ${labelOf(r.hazard)}`
                ),
                el('div', { class: 'row-bottom' },
                  el('span', { class: r.severity === 'class_i' ? 'tag tag-danger' : 'tag' }, labelOf(r.severity)),
                  r.data_source === 'cpsc_official_api' ? el('span', { class: 'tag' }, 'Official CPSC') : el('span', { class: 'tag' }, labelOf(r.status)),
                  isMatched ? el('span', { class: 'tag tag-danger' }, 'Household Matched') : null,
                  r.proof_required ? el('span', { class: 'tag' }, 'Proof Required') : null
                )
              )
            );
            btn.addEventListener('click', () => { state.selectedId = r.id; render(); });
            return btn;
          })
        : el('div', { class: 'empty', 'data-empty': 'recalls' },
            el('h3', {}, 'No matching recalls found'),
            el('p', {}, `No product safety advisories match "${state.query}". Clear the search box to browse all recalls.`)
          )
    )
  );

  let detailPane;
  if (!selected) {
    detailPane = el('section', { class: 'detail' },
      el('div', { class: 'empty' }, el('h3', {}, 'No recall selected'), el('p', {}, 'Search or select a safety advisory from the list.'))
    );
  } else {
    const startClaimBtn = el('button', { type: 'button', class: 'primary', id: 'start-claim-from-recall-btn' }, 'Start Remedy Claim');
    startClaimBtn.addEventListener('click', () => {
      state.claimForm.recall_id = selected.id;
      const matchedExp = state.exposures.find((e) => (e.matched_recall_ids || []).includes(selected.id));
      if (matchedExp) state.claimForm.item_id = matchedExp.item_id;
      state.tab = 'claims';
      state.showNewClaimForm = true;
      render();
    });

    const detailPhotoUrl = getCpscPhotoUrl(selected.label_asset_id);
    detailPane = el('section', { class: 'detail', 'aria-label': 'Recall details' },
      el('div', { class: 'detail-actions' }, el('div', { class: 'actions' }, startClaimBtn)),
      el('article', {},
        el('span', { class: 'kicker' }, `${rNoticeKicker(selected)}`),
        el('h2', {}, `${selected.brand} — ${selected.product_name}`),
        detailPhotoUrl
          ? el('div', { class: 'rw-detail-media' },
              el('img', {
                class: 'rw-detail-photo',
                src: detailPhotoUrl,
                alt: `${selected.brand} ${selected.product_name} (U.S. CPSC recall photo)`,
              }),
              el('p', { class: 'rw-photo-credit' },
                selected.source_credit || 'Photo credit: U.S. Consumer Product Safety Commission (public domain)'
              )
            )
          : null,
        el('div', { class: 'rw-hazard-box', 'data-severity': String(selected.severity || '').toLowerCase() },
          `HAZARD: ${labelOf(selected.hazard)}`
        ),
        el('div', { class: 'tags' },
          el('span', { class: selected.severity === 'class_i' ? 'tag tag-danger' : 'tag' }, labelOf(selected.severity)),
          el('span', { class: 'tag' }, labelOf(selected.status)),
          selected.data_source === 'cpsc_official_api' ? el('span', { class: 'tag' }, 'Official CPSC Recall') : null,
          el('span', { class: 'tag' }, selected.proof_required ? 'Proof of Purchase Required' : 'No Proof Required')
        ),
        selected.announcement_id ? metaRow('CPSC Recall Number', selected.announcement_id) : null,
        metaRow('Hazard Description', labelOf(selected.hazard)),
        metaRow('UPC / Barcode', selected.upc || 'Not published in notice'),
        metaRow('Affected Models / Lots', (selected.affected_lots || []).join(', ') || 'See official recall notice'),
        metaRow('Remedy Deadline', formatDate(selected.remedy_deadline_at)),
        selected.published_at ? metaRow('Published Date', formatDate(selected.published_at)) : null,
        selected.source_url
          ? metaRow('Official Notice', el('a', {
              class: 'rw-source-link',
              href: selected.source_url,
              target: '_blank',
              rel: 'noopener noreferrer',
            }, selected.source_url))
          : null,
        selected.summary ? el('p', { class: 'body-text' }, selected.summary) : null
      )
    );
  }
  return el('div', {}, pageHead, searchBarNode, catGrid, resultsSection, detailPane);
}

function rNoticeKicker(r) {
  return `Recall Notice ${r.id} · ${labelOf(r.category || 'consumer_product')}`;
}

function renderInventoryView() {
  const expById = new Map((state.exposures || []).map((e) => [e.item_id, e]));
  const items = state.inventory;
  const selected = items.find((it) => it.id === state.selectedId) || items[0] || null;
  if (selected && state.selectedId !== selected.id) state.selectedId = selected.id;

  const listPane = el('section', { class: 'collection', 'data-view': 'inventory', 'aria-label': 'Household inventory' },
    el('div', { class: 'collection-head' },
      el('h2', { class: 'section-title' }, 'Household Inventory'),
      el('span', { class: 'collection-count' }, String(items.length))
    ),
    el('div', { id: 'records' },
      items.map((it) => {
        const exp = expById.get(it.id);
        const active = selected && selected.id === it.id;
        const btn = el('button', {
          class: 'record',
          type: 'button',
          'data-record-id': it.id,
          'aria-pressed': active ? 'true' : 'false',
        },
          el('div', { class: 'row-top' },
            el('strong', {}, personName(it.holder_person_ref)),
            el('time', {}, `Lot ${it.lot_code}`)
          ),
          el('span', { class: 'record-title' }, `${it.brand} ${it.product_name}`),
          el('span', { class: 'record-subtitle' }, `UPC ${it.upc}`),
          el('div', { class: 'row-bottom' },
            el('span', { class: 'tag' }, labelOf(exp ? exp.exposure_status : 'unaffected')),
            el('span', { class: 'tag' }, labelOf(it.status))
          )
        );
        btn.addEventListener('click', () => { state.selectedId = it.id; render(); });
        return btn;
      })
    )
  );

  let detailPane;
  if (!selected) {
    detailPane = el('section', { class: 'detail' }, el('div', { class: 'empty' }, el('h3', {}, 'Select an inventory item')));
  } else {
    const exp = expById.get(selected.id);
    const matchedIds = (exp && exp.matched_recall_ids) || [];
    const actions = [];
    if (matchedIds.length) {
      const claimBtn = el('button', { type: 'button', class: 'primary' }, 'Start Remedy Claim');
      claimBtn.addEventListener('click', () => {
        state.claimForm.recall_id = matchedIds[0];
        state.claimForm.item_id = selected.id;
        state.tab = 'claims';
        state.showNewClaimForm = true;
        render();
      });
      actions.push(claimBtn);
    }
    if (selected.status !== 'archived') {
      const archBtn = el('button', { type: 'button', 'data-action': 'archive-item', 'data-id': selected.id }, 'Archive Item');
      archBtn.addEventListener('click', () =>
        runWrite('Archive item', 'recallwatch.inventory.archive', { id: selected.id, disposal_note: 'Disposed via RecallWatch portal' })
      );
      actions.push(archBtn);
    }

    detailPane = el('section', { class: 'detail', 'aria-label': 'Inventory item details' },
      el('div', { class: 'detail-actions' }, el('div', { class: 'actions' }, ...actions)),
      el('article', {},
        el('span', { class: 'kicker' }, `${selected.brand} · Household Item`),
        el('h2', {}, selected.product_name),
        el('div', { class: 'tags' },
          el('span', { class: 'tag' }, labelOf(exp ? exp.exposure_status : 'unaffected')),
          el('span', { class: 'tag' }, labelOf(selected.status))
        ),
        metaRow('Household Member', personName(selected.holder_person_ref)),
        metaRow('Lot Code', selected.lot_code || '—'),
        metaRow('UPC / Barcode', selected.upc || '—'),
        metaRow('Matched Advisories', matchedIds.length ? matchedIds.map(recallTitle).join('; ') : 'None'),
        selected.purchased_at ? metaRow('Purchased On', formatDate(selected.purchased_at)) : null
      )
    );
  }
  return el('div', { class: 'workspace' }, listPane, detailPane);
}

function renderWatchlistsView() {
  const items = state.watchlists;
  const selected = items.find((w) => w.id === state.selectedId) || items[0] || null;
  if (selected && state.selectedId !== selected.id) state.selectedId = selected.id;

  const listPane = el('section', { class: 'collection', 'data-view': 'watchlists', 'aria-label': 'Alert watchlists' },
    el('div', { class: 'collection-head' },
      el('h2', { class: 'section-title' }, 'Alert Watchlists'),
      el('span', { class: 'collection-count' }, String(items.length))
    ),
    el('div', { id: 'records' },
      items.map((w) => {
        const active = selected && selected.id === w.id;
        const btn = el('button', {
          class: 'record',
          type: 'button',
          'data-record-id': w.id,
          'aria-pressed': active ? 'true' : 'false',
        },
          el('div', { class: 'row-top' },
            el('strong', {}, labelOf(w.delivery_mode || 'immediate')),
            el('time', {}, labelOf(w.status || 'active'))
          ),
          el('span', { class: 'record-title' }, w.name || w.label || labelOf(w.category || 'watchlist')),
          el('div', { class: 'row-bottom' },
            el('span', { class: 'tag' }, `Min: ${labelOf(w.min_severity || 'class_iii')}`),
            el('span', { class: 'tag' }, labelOf(w.status || 'active'))
          )
        );
        btn.addEventListener('click', () => { state.selectedId = w.id; render(); });
        return btn;
      })
    )
  );

  let detailPane;
  if (!selected) {
    detailPane = el('section', { class: 'detail' }, el('div', { class: 'empty' }, el('h3', {}, 'No watchlists configured')));
  } else {
    const delBtn = el('button', { type: 'button', 'data-action': 'delete-watchlist', 'data-id': selected.id }, 'Remove Watchlist');
    delBtn.addEventListener('click', () => runWrite('Remove watchlist', 'recallwatch.watchlist.delete', { id: selected.id }));

    detailPane = el('section', { class: 'detail', 'aria-label': 'Watchlist details' },
      el('div', { class: 'detail-actions' }, el('div', { class: 'actions' }, delBtn)),
      el('article', {},
        el('span', { class: 'kicker' }, 'Household Alert Rule'),
        el('h2', {}, selected.name || selected.label || labelOf(selected.category || 'watchlist')),
        el('div', { class: 'tags' },
          el('span', { class: 'tag' }, labelOf(selected.status || 'active')),
          el('span', { class: 'tag' }, labelOf(selected.delivery_mode || 'immediate'))
        ),
        metaRow('Minimum Severity', labelOf(selected.min_severity || 'class_iii')),
        metaRow('Delivery Cadence', labelOf(selected.delivery_mode || 'immediate')),
        selected.keywords && selected.keywords.length ? metaRow('Tracked Keywords', selected.keywords.join(', ')) : null
      )
    );
  }
  return el('div', { class: 'workspace' }, listPane, detailPane);
}

function renderClaimsView() {
  const f = state.claimForm;
  const items = [...state.claims].reverse();
  const selected = !state.showNewClaimForm ? (items.find((c) => c.id === state.selectedId) || items[0] || null) : null;
  if (selected && state.selectedId !== selected.id) state.selectedId = selected.id;

  const listPane = el('section', { class: 'collection', 'data-view': 'claims', 'aria-label': 'Remedy claims' },
    el('div', { class: 'collection-head' },
      el('h2', { class: 'section-title' }, 'Remedy Claims'),
      el('span', { class: 'collection-count' }, String(items.length))
    ),
    el('div', { id: 'records' },
      items.map((c) => {
        const active = !state.showNewClaimForm && selected && selected.id === c.id;
        const btn = el('button', {
          class: 'record',
          type: 'button',
          'data-record-id': c.id,
          'aria-pressed': active ? 'true' : 'false',
        },
          el('div', { class: 'row-top' },
            el('strong', {}, labelOf(c.remedy_type)),
            el('time', {}, c.claim_receipt_id ? `Receipt ${c.claim_receipt_id}` : 'Draft')
          ),
          el('span', { class: 'record-title' }, recallTitle(c.recall_id)),
          el('span', { class: 'record-subtitle' }, itemLabel(c.item_id)),
          el('div', { class: 'row-bottom' },
            el('span', { class: 'tag' }, labelOf(c.status)),
            c.claim_receipt_id ? el('span', { class: 'tag' }, c.claim_receipt_id) : null
          )
        );
        btn.addEventListener('click', () => { state.showNewClaimForm = false; state.selectedId = c.id; render(); });
        return btn;
      })
    )
  );

  const newClaimBtn = el('button', { type: 'button', class: 'primary', id: 'open-new-claim-btn' }, 'New Remedy Claim');
  newClaimBtn.addEventListener('click', () => {
    state.showNewClaimForm = true;
    state.claimProofError = '';
    state.claimFormError = '';
    state.isError = false;
    state.statusMessage = '';
    render();
  });

  let detailPane;
  if (state.showNewClaimForm || !selected) {
    const selectedRecall = state.recalls.find((r) => r.id === f.recall_id) || state.recalls[0] || null;
    const selectedItem = state.inventory.find((it) => it.id === f.item_id) || state.inventory[0] || null;
    const selectedExp = selectedItem ? state.exposures.find((e) => e.item_id === selectedItem.id) : null;
    const allowedRemedies = (selectedRecall && Array.isArray(selectedRecall.remedy_types) && selectedRecall.remedy_types.length)
      ? selectedRecall.remedy_types
      : ['refund', 'replacement', 'repair_kit'];
    if (!allowedRemedies.includes(f.remedy_type)) f.remedy_type = allowedRemedies[0];

    const recallSelect = el('select', { id: 'claim-recall-id' },
      ...state.recalls.map((r) => el('option', { value: r.id }, `${r.brand} — ${r.product_name} (${r.id})`))
    );
    recallSelect.value = f.recall_id;
    recallSelect.addEventListener('change', () => {
      f.recall_id = recallSelect.value;
      state.claimProofError = '';
      state.claimFormError = '';
      render();
    });

    const itemSelect = el('select', { id: 'claim-item-id' },
      ...state.inventory.map((it) => el('option', { value: it.id }, `${it.brand} ${it.product_name} · Lot ${it.lot_code}`))
    );
    itemSelect.value = f.item_id;
    itemSelect.addEventListener('change', () => {
      f.item_id = itemSelect.value;
      state.claimProofError = '';
      state.claimFormError = '';
      render();
    });

    const remedySelect = el('select', { id: 'claim-remedy-type' },
      ...allowedRemedies.map((rt) => el('option', { value: rt }, labelOf(rt)))
    );
    remedySelect.value = f.remedy_type;
    remedySelect.addEventListener('change', () => { f.remedy_type = remedySelect.value; });

    const proofKind = el('select', { id: 'claim-proof-kind' },
      el('option', { value: 'receipt_ref' }, 'Purchase Receipt'),
      el('option', { value: 'file_ref' }, 'Document File'),
      el('option', { value: 'asset_ref' }, 'Photo / Attachment')
    );
    proofKind.value = f.proof_kind;
    proofKind.addEventListener('change', () => { f.proof_kind = proofKind.value; });

    const proofIdInput = el('input', {
      type: 'text',
      id: 'claim-proof-id',
      class: state.claimProofError ? 'rw-input-invalid' : '',
      'aria-invalid': state.claimProofError ? 'true' : 'false',
      'aria-describedby': state.claimProofError ? 'claim-proof-error' : null,
      placeholder: 'Enter receipt or document reference (e.g. rcpt-oat-daycare-2026)',
      value: f.proof_id,
    });
    proofIdInput.addEventListener('input', () => {
      f.proof_id = proofIdInput.value;
      if (state.claimProofError) {
        state.claimProofError = '';
        const errEl = document.getElementById('claim-proof-error');
        if (errEl) errEl.remove();
        proofIdInput.classList.remove('rw-input-invalid');
        proofIdInput.setAttribute('aria-invalid', 'false');
      }
    });

    const submitBtn = el('button', { type: 'button', class: 'primary', id: 'claim-create-submit-btn' }, 'Submit Remedy Claim');
    submitBtn.addEventListener('click', () => { submitProofClaimFlow(); });

    const cancelBtn = el('button', { type: 'button', id: 'claim-cancel-btn' }, 'Cancel');
    cancelBtn.addEventListener('click', () => {
      state.showNewClaimForm = false;
      state.claimProofError = '';
      state.claimFormError = '';
      state.isError = false;
      state.statusMessage = 'Claim draft cancelled. No changes were saved.';
      render();
    });

    const lotSummary = selectedItem
      ? el('div', { class: 'rw-lot-summary' },
          el('span', {}, 'Selected Lot: ', el('strong', {}, selectedItem.lot_code || '—')),
          el('span', {}, 'UPC: ', el('strong', {}, selectedItem.upc || '—')),
          el('span', {}, 'Status: ', el('strong', {}, labelOf(selectedExp ? selectedExp.exposure_status : 'unaffected')))
        )
      : null;

    detailPane = el('section', { class: 'detail', id: 'new-claim-panel', 'aria-label': 'Submit remedy claim' },
      el('article', {},
        el('span', { class: 'kicker' }, 'Remedy Claim Submission'),
        el('h2', {}, 'File a Product Recall Remedy Claim'),
        state.claimFormError
          ? el('div', { class: 'rw-field-error', id: 'claim-form-error', role: 'alert' }, state.claimFormError)
          : null,
        el('div', { class: 'rw-form-section' },
          el('div', { class: 'rw-form-section-head' },
            el('span', { class: 'rw-step-num' }, '1'),
            el('h3', {}, 'Product & Lot')
          ),
          el('div', { class: 'fields' },
            el('label', { class: 'field' }, el('span', {}, 'Recall Advisory'), recallSelect),
            el('label', { class: 'field' }, el('span', {}, 'Affected Household Item'), itemSelect)
          ),
          lotSummary
        ),
        el('div', { class: 'rw-form-section' },
          el('div', { class: 'rw-form-section-head' },
            el('span', { class: 'rw-step-num' }, '2'),
            el('h3', {}, 'Remedy')
          ),
          el('div', { class: 'fields' },
            el('label', { class: 'field' }, el('span', {}, 'Requested Remedy'), remedySelect),
            el('div', { class: 'rw-lot-summary' },
              el('span', {}, 'Recipient: ', el('strong', {}, f.recipient_name)),
              el('span', {}, 'Remedy Deadline: ', el('strong', {}, selectedRecall ? formatDate(selectedRecall.remedy_deadline_at) : '—'))
            )
          )
        ),
        el('div', { class: 'rw-form-section' },
          el('div', { class: 'rw-form-section-head' },
            el('span', { class: 'rw-step-num' }, '3'),
            el('h3', {}, 'Proof of Purchase')
          ),
          el('div', { class: 'fields' },
            el('label', { class: 'field' }, el('span', {}, 'Proof Type'), proofKind),
            el('label', { class: 'field' },
              el('span', {}, selectedRecall && selectedRecall.proof_required ? 'Proof Reference Number (Required)' : 'Proof Reference Number'),
              proofIdInput,
              state.claimProofError
                ? el('div', { class: 'rw-field-error', id: 'claim-proof-error', role: 'alert' }, state.claimProofError)
                : el('span', { class: 'rw-field-hint' }, 'Provide a receipt, document, or photo reference ID so the manufacturer can verify your purchase.')
            )
          )
        ),
        el('div', { class: 'rw-form-footer' }, submitBtn, cancelBtn)
      )
    );
  } else {
    const actions = [newClaimBtn];
    if (selected.status === 'draft') {
      const subBtn = el('button', { type: 'button', 'data-action': 'submit-claim', 'data-id': selected.id }, 'Submit Claim');
      subBtn.addEventListener('click', () => runWrite('Submit claim', 'recallwatch.claim.submit', { id: selected.id }));
      actions.push(subBtn);
    }
    if (['draft', 'submitted'].includes(selected.status)) {
      const wdBtn = el('button', { type: 'button', 'data-action': 'withdraw-claim', 'data-id': selected.id }, 'Withdraw Claim');
      wdBtn.addEventListener('click', () => runWrite('Withdraw claim', 'recallwatch.claim.withdraw', { id: selected.id, reason: 'Withdrawn by household' }));
      actions.push(wdBtn);
    }

    const receiptBanner = selected.claim_receipt_id
      ? el('div', { class: 'rw-receipt-banner', id: 'claim-receipt-banner', role: 'status' },
          el('div', { class: 'rw-receipt-banner-label' }, 'Confirmation Receipt'),
          el('div', { class: 'rw-receipt-code' }, selected.claim_receipt_id),
          el('div', { class: 'rw-receipt-sub' },
            `${labelOf(selected.status)} · ${labelOf(selected.remedy_type)} · Lot ${selected.lot_code || '—'}`
          )
        )
      : null;

    detailPane = el('section', { class: 'detail', 'aria-label': 'Claim details' },
      el('div', { class: 'detail-actions' }, el('div', { class: 'actions' }, ...actions)),
      el('article', {},
        receiptBanner,
        el('span', { class: 'kicker' }, selected.claim_receipt_id ? `Submitted Remedy Claim · ${selected.id}` : `Draft Remedy Claim · ${selected.id}`),
        el('h2', {}, recallTitle(selected.recall_id)),
        el('div', { class: 'tags' },
          el('span', { class: 'tag' }, labelOf(selected.status)),
          el('span', { class: 'tag' }, labelOf(selected.remedy_type)),
          selected.claim_receipt_id ? el('span', { class: 'tag' }, `Receipt: ${selected.claim_receipt_id}`) : null
        ),
        metaRow('Confirmation Receipt', selected.claim_receipt_id || 'Issued upon submission'),
        metaRow('Household Item', itemLabel(selected.item_id)),
        metaRow('Lot Code', selected.lot_code || '—'),
        metaRow('Remedy Type', labelOf(selected.remedy_type)),
        metaRow('Proof of Purchase', selected.proof_ref ? `${labelOf(selected.proof_ref.kind)} (${selected.proof_ref.id})` : 'None attached'),
        metaRow('Recipient', selected.recipient_name || personName(selected.recipient_person_ref)),
        selected.decision_note ? metaRow('Manufacturer Decision', selected.decision_note) : null
      )
    );
  }
  return el('div', { class: 'workspace' }, listPane, detailPane);
}

function render() {
  root.textContent = '';
  const navItems = [
    { id: 'recalls', label: 'Safety Recalls', count: state.recalls.length },
    { id: 'inventory', label: 'Household Inventory', count: state.inventory.length },
    { id: 'watchlists', label: 'Alert Watchlists', count: state.watchlists.length },
    { id: 'claims', label: 'Remedy Claims', count: state.claims.length },
  ];

  const startClaimQuickBtn = el('button', { type: 'button', class: 'primary', id: 'sidebar-new-claim-btn' }, 'Start Remedy Claim');
  startClaimQuickBtn.addEventListener('click', () => {
    state.tab = 'claims';
    state.showNewClaimForm = true;
    render();
  });

  const searchInput = el('input', {
    type: 'search',
    id: 'recall-search',
    placeholder: 'Search recalls by brand, product, UPC, hazard, or lot…',
    value: state.query,
  });
  searchInput.addEventListener('input', () => { state.query = searchInput.value; });
  searchInput.addEventListener('keydown', (ev) => {
    if (ev.key === 'Enter') {
      state.tab = 'recalls';
      refreshAll();
    }
  });

  const searchBtn = el('button', { type: 'button', id: 'recall-search-btn' }, 'Search');
  searchBtn.addEventListener('click', () => {
    state.tab = 'recalls';
    refreshAll();
  });

  const refreshBtn = el('button', { type: 'button', id: 'refresh-btn' }, 'Refresh');
  refreshBtn.addEventListener('click', () => { refreshAll(); });

  const matchedCount = state.exposures.filter((e) => e.exposure_status === 'matched_active').length;
  const defaultStatus = `${state.recalls.length} safety recalls · ${matchedCount} household items matched${state.lastReceipt ? ` · Last receipt: ${state.lastReceipt}` : ''}`;

  const statusNode = el('div', {
    id: 'status',
    role: state.isError ? 'alert' : 'status',
    'data-error': state.isError ? 'true' : 'false',
  }, state.statusMessage || defaultStatus);

  const searchBarNode = el('div', { class: 'rw-search-bar' },
    el('div', { class: 'rw-search-group' }, searchInput, searchBtn),
    refreshBtn
  );

  let workspace;
  if (state.tab === 'recalls') workspace = renderRecallsView(searchBarNode);
  else if (state.tab === 'inventory') workspace = renderInventoryView();
  else if (state.tab === 'watchlists') workspace = renderWatchlistsView();
  else workspace = renderClaimsView();

  root.appendChild(
    el('div', { class: 'app-shell' },
      el('header', { class: 'rw-header' },
        el('div', { class: 'rw-utility' },
          el('div', { class: 'rw-utility-inner' },
            el('span', {}, 'RecallWatch Consumer Product Safety & Recall Portal'),
            el('span', {}, 'Household Account: Priya Nair (Nair Household)')
          )
        ),
        el('div', { class: 'rw-brand-band' },
          el('div', { class: 'rw-brand-inner' },
            el('div', { class: 'rw-brand-left' },
              el('span', { class: 'rw-brand-mark', 'aria-hidden': 'true' }, 'R'),
              el('div', {},
                el('div', { class: 'rw-brand-title' }, 'RecallWatch'),
                el('div', { class: 'rw-brand-sub' }, 'Product Safety Advisories, Household Exposure Matching & Remedy Claims')
              )
            ),
            el('div', { class: 'rw-brand-right' }, startClaimQuickBtn)
          )
        ),
        el('div', { class: 'rw-nav-band' },
          el('nav', { class: 'rw-nav-inner', 'aria-label': 'RecallWatch views' },
            ...navItems.map((n) => {
              const btn = el('button', {
                type: 'button',
                'data-tab': n.id,
                'aria-current': state.tab === n.id ? 'page' : null,
              }, el('span', {}, n.label), el('small', {}, String(n.count)));
              btn.addEventListener('click', () => {
                state.tab = n.id;
                state.showNewClaimForm = false;
                state.selectedId = null;
                render();
              });
              return btn;
            })
          )
        )
      ),
      el('main', { class: 'rw-main' },
        statusNode,
        workspace
      ),
      el('footer', { class: 'rw-footer' },
        el('div', { class: 'rw-footer-inner' },
          'RecallWatch Product Safety Portal · Household Inventory Exposure Matching · Remedy Claims & Watchlist Alerts'
        )
      )
    )
  );
}

initSession()
  .then(() => refreshAll())
  .catch((err) => {
    state.statusMessage = `Unable to connect: ${err.message}`;
    state.isError = true;
    render();
  });
