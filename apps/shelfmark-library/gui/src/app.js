// ShelfMark Public Library interactive Web GUI (BiblioCommons & LibCal structural parity).
// Uses constructable CSSStyleSheet (document.adoptedStyleSheets, CSP style-src 'self' compliant) and hash routing
// (#/catalog, #/borrowing, #/fines, #/rooms) with zero inline styles/scripts and zero Infra controls.

function installShelfMarkStyles() {
  if (typeof CSSStyleSheet === 'undefined' || !('adoptedStyleSheets' in document)) return;
  const sheet = new CSSStyleSheet();
  sheet.replaceSync(`
    :root {
      --sm-bg: #ffffff;
      --sm-card: #ffffff;
      --sm-bar: #b5121b;
      --sm-bar-dark: #8e0d15;
      --sm-border: #d8d8d8;
      --sm-ink: #333333;
      --sm-muted: #595959;
      --sm-primary: #0f6b7d;
      --sm-primary-dark: #0a4f5d;
      --sm-accent: #eef6f8;
      --sm-danger: #9b1c1c;
      --sm-danger-bg: #fde8e8;
      --sm-ok: #1b5e3c;
      --sm-ok-bg: #e9f5ee;
    }
    html, body {
      margin: 0;
      padding: 0;
      background: var(--sm-bg);
      color: var(--sm-ink);
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
      font-size: 16px;
      line-height: 1.5;
    }
    .app-shell {
      display: block;
      min-height: 100vh;
      background: var(--sm-bg);
    }
    .sm-header {
      width: 100%;
      background: #ffffff;
      color: var(--sm-ink);
      border-bottom: 1px solid var(--sm-border);
      display: flex;
      flex-direction: column;
      box-sizing: border-box;
    }
    .sm-header-top {
      width: 100%;
      max-width: 1260px;
      margin: 0 auto;
      padding: 8px 24px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 16px;
      box-sizing: border-box;
    }
    .sm-nav-band {
      width: 100%;
      background: var(--sm-bar);
      color: #ffffff;
    }
    .sm-nav-inner {
      width: 100%;
      max-width: 1260px;
      margin: 0 auto;
      padding: 0 24px;
      display: flex;
      align-items: center;
      gap: 4px;
      box-sizing: border-box;
    }
    .sm-search-band {
      width: 100%;
      background: #f5f5f5;
      border-top: 1px solid #e5e5e5;
    }
    .sm-main,
    .sm-footer-inner {
      width: 100%;
      max-width: 1260px;
      margin: 0 auto;
      padding-left: 24px;
      padding-right: 24px;
      box-sizing: border-box;
    }
    .sm-brand {
      display: flex;
      align-items: center;
      gap: 10px;
      font-weight: 800;
      font-size: 20px;
      color: #1f1f1f;
      white-space: nowrap;
      letter-spacing: -0.01em;
    }
    .sm-brand-mark {
      width: 30px;
      height: 30px;
      border-radius: 4px;
      background: var(--sm-bar);
      color: #ffffff;
      font-weight: 800;
      font-size: 16px;
      display: inline-flex;
      align-items: center;
      justify-content: center;
    }
    .sm-nav {
      display: flex;
      align-items: center;
      gap: 4px;
    }
    .sm-nav button {
      background: transparent;
      border: none;
      color: #ffffff;
      padding: 11px 16px;
      font-size: 14px;
      font-weight: 700;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      gap: 7px;
      border-radius: 0;
    }
    .sm-nav button:hover {
      background: var(--sm-bar-dark);
    }
    .sm-nav button[aria-current="page"] {
      background: var(--sm-bar-dark);
      box-shadow: inset 0 -3px 0 #ffffff;
      color: #ffffff;
    }
    .sm-nav button small {
      background: rgba(255, 255, 255, 0.22);
      color: #ffffff;
      border-radius: 999px;
      padding: 1px 7px;
      font-size: 11px;
    }
    .sm-main {
      padding-top: 18px;
      padding-bottom: 44px;
    }
    .sm-main.sm-main-catalog {
      max-width: 1320px;
      padding-left: 16px;
      padding-right: 16px;
    }
    .sm-search-strip {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      flex-wrap: wrap;
      width: 100%;
      max-width: 1260px;
      margin: 0 auto;
      padding: 12px 24px;
      box-sizing: border-box;
    }
    .sm-search-left {
      display: flex;
      align-items: center;
      gap: 8px;
      flex: 1 1 520px;
    }
    .sm-search-left input[type="search"] {
      flex: 1 1 auto;
      padding: 9px 12px;
      border: 1px solid #b8b8b8;
      border-radius: 4px;
      font-size: 15px;
      color: var(--sm-ink);
      background: #ffffff;
    }
    .sm-search-left button {
      flex: 0 0 auto;
      white-space: nowrap;
      width: auto;
      min-width: 88px;
      padding: 9px 18px;
    }
    .sm-search-right {
      display: flex;
      align-items: center;
      gap: 10px;
      flex-wrap: nowrap;
      white-space: nowrap;
    }
    .sm-search-right button {
      width: auto;
      flex: 0 0 auto;
      white-space: nowrap;
    }
    .sm-catalog-layout {
      display: grid;
      grid-template-columns: 300px minmax(0, 1fr);
      gap: 20px;
      align-items: start;
    }
    .sm-filters {
      background: #fafafa;
      border: 1px solid var(--sm-border);
      border-radius: 4px;
      padding: 12px;
    }
    .sm-filters h3 {
      margin: 0 0 12px;
      font-size: 16px;
      font-weight: 700;
      color: #222222;
      padding-bottom: 8px;
      border-bottom: 1px solid var(--sm-border);
    }
    .sm-filter-group {
      margin-bottom: 14px;
      min-height: 116px;
      padding: 10px 10px 12px;
      background: #ffffff;
      border: 1px solid #e6e6e6;
      border-radius: 4px;
    }
    .sm-filter-group h4 {
      margin: 0 0 8px;
      font-size: 13px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.03em;
      color: var(--sm-muted);
    }
    .sm-filter-list {
      display: flex;
      flex-direction: column;
      gap: 4px;
    }
    .sm-filter-btn {
      width: 100%;
      text-align: left;
      background: #ffffff;
      border: 1px solid #e0e0e0;
      border-radius: 4px;
      padding: 7px 10px;
      font-size: 13px;
      color: var(--sm-ink);
      cursor: pointer;
      display: flex;
      justify-content: space-between;
      align-items: center;
    }
    .sm-filter-btn[aria-pressed="true"] {
      background: var(--sm-accent);
      border-color: var(--sm-primary);
      color: var(--sm-primary-dark);
      font-weight: 700;
    }
    .sm-bpl-row {
      display: grid;
      grid-template-columns: 132px minmax(0, 1fr) 176px;
      gap: 20px;
      align-items: start;
      padding: 20px;
      border: 1px solid var(--sm-border);
      border-radius: 4px;
      background: #ffffff;
      margin-bottom: 14px;
    }
    .record.sm-bpl-row img {
      width: 132px;
      height: 192px;
      object-fit: cover;
      border: 1px solid #e0e0e0;
      border-radius: 2px;
      background: #f5f5f5;
    }
    .record.sm-borrowing-row {
      display: grid;
      grid-template-columns: 60px minmax(0, 1fr);
      gap: 14px;
      align-items: start;
      text-align: left;
    }
    .record.sm-borrowing-row img.sm-borrowing-thumb {
      width: 60px;
      height: 88px;
      object-fit: cover;
      border: 1px solid #e0e0e0;
      border-radius: 2px;
      background: #f5f5f5;
      display: block;
    }
    .sm-borrowing-body {
      min-width: 0;
      display: flex;
      flex-direction: column;
      gap: 4px;
    }
    .sm-detail-hero {
      display: grid;
      grid-template-columns: 96px minmax(0, 1fr);
      gap: 16px;
      align-items: start;
      margin-bottom: 14px;
    }
    .sm-detail-cover {
      width: 96px;
      height: 140px;
      object-fit: cover;
      border: 1px solid #e0e0e0;
      border-radius: 2px;
      background: #f5f5f5;
      display: block;
    }
    .sm-detail-head {
      min-width: 0;
    }
    .sm-detail-head h2 {
      margin: 4px 0 8px;
    }
    .sm-pager {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding-top: 12px;
      margin-top: 8px;
      border-top: 1px solid var(--sm-border);
      font-size: 14px;
    }
    .sm-bpl-row-meta {
      display: flex;
      flex-direction: column;
      gap: 6px;
    }
    .sm-bpl-row-desc {
      margin: 4px 0 2px;
      font-size: 14px;
      color: #444444;
      line-height: 1.45;
    }
    .sm-bpl-row-actions {
      display: flex;
      flex-direction: column;
      align-items: stretch;
      gap: 8px;
    }
    .sm-bpl-row-actions button {
      width: 100%;
      white-space: nowrap;
    }
    @media (max-width: 900px) {
      .sm-catalog-layout { grid-template-columns: 1fr; }
      .sm-bpl-row { grid-template-columns: 76px minmax(0, 1fr); }
      .record.sm-bpl-row img { width: 76px; height: 112px; }
      .sm-bpl-row-actions { grid-column: 1 / -1; flex-direction: row; }
    }
    .sm-search-right select {
      padding: 8px 10px;
      border: 1px solid #bfb7a6;
      border-radius: 6px;
      font-size: 14px;
      background: #ffffff;
      color: var(--sm-ink);
    }
    #status {
      margin: 0 0 16px 0;
      padding: 10px 14px;
      height: auto;
      min-height: 30px;
      line-height: 1.4;
      border-radius: 6px;
      background: var(--sm-ok-bg);
      color: var(--sm-ok);
      border: 1px solid #bddfcf;
      font-size: 14px;
      font-weight: 600;
    }
    #status[data-error="true"] {
      background: var(--sm-danger-bg);
      color: var(--sm-danger);
      border-color: #f1b5b5;
    }
    button {
      font-family: inherit;
      font-size: 14px;
      padding: 8px 13px;
      border-radius: 6px;
      border: 1px solid #bfb7a6;
      background: #ffffff;
      color: var(--sm-ink);
      cursor: pointer;
    }
    .app-shell button.primary,
    dialog.active-modal button.primary {
      background: var(--sm-primary) !important;
      color: #ffffff !important;
      border-color: var(--sm-primary-dark) !important;
      font-weight: 600;
    }
    .app-shell button.primary:hover,
    dialog.active-modal button.primary:hover {
      background: var(--sm-primary-dark) !important;
      color: #ffffff !important;
    }
    .sm-libcal-breadcrumb {
      font-size: 13px;
      color: var(--sm-muted);
      margin: 0 0 10px;
    }
    .sm-libcal-rules {
      background: #f2f7f9;
      border: 1px solid #c5dfe6;
      border-left: 4px solid var(--sm-primary);
      border-radius: 4px;
      padding: 10px 14px;
      font-size: 13px;
      color: #243b42;
      margin-bottom: 14px;
    }
    .sm-libcal-controls {
      display: flex;
      flex-wrap: wrap;
      gap: 12px;
      align-items: flex-end;
      margin-bottom: 14px;
      padding: 12px 14px;
      background: #fafafa;
      border: 1px solid var(--sm-border);
      border-radius: 6px;
    }
    .sm-libcal-controls .field {
      min-width: 170px;
      flex: 1 1 180px;
    }
    .sm-libcal-datebar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 10px;
      margin-bottom: 10px;
      padding: 8px 12px;
      background: #f8f9fa;
      border: 1px solid var(--sm-border);
      border-radius: 6px;
    }
    .sm-libcal-datebar-left {
      display: flex;
      align-items: center;
      gap: 6px;
      flex-wrap: wrap;
    }
    .sm-libcal-datebar h3 {
      margin: 0;
      font-size: 16px;
      color: var(--sm-ink);
    }
    .sm-libcal-grid-wrap {
      overflow-x: auto;
      border: 1px solid var(--sm-border);
      border-radius: 6px;
      background: #ffffff;
    }
    .sm-libcal-grid {
      width: 100%;
      border-collapse: collapse;
      font-size: 12px;
      min-width: 780px;
    }
    .sm-libcal-grid th,
    .sm-libcal-grid td {
      border: 1px solid #e2e2e2;
      padding: 4px 2px;
      text-align: center;
      vertical-align: middle;
    }
    .sm-libcal-grid thead th {
      background: #f5f5f5;
      color: var(--sm-ink);
      font-weight: 700;
      white-space: nowrap;
      font-size: 11px;
      padding: 6px 3px;
    }
    .sm-libcal-grid th.sm-space-col,
    .sm-libcal-grid td.sm-space-col {
      text-align: left;
      min-width: 210px;
      padding: 8px 10px;
      background: #fafafa;
    }
    .sm-space-name {
      display: block;
      font-weight: 700;
      color: var(--sm-primary-dark);
      font-size: 13px;
    }
    .sm-space-meta {
      display: block;
      font-size: 11px;
      color: var(--sm-muted);
      margin-top: 2px;
    }
    .sm-slot-cell {
      width: 28px;
      height: 24px;
      padding: 0;
      border-radius: 3px;
      font-size: 11px;
      font-weight: 700;
      display: inline-flex;
      align-items: center;
      justify-content: center;
    }
    .sm-slot-avail {
      background: #2e7d32 !important;
      color: #ffffff !important;
      border: 1px solid #246427 !important;
    }
    .sm-slot-avail:hover {
      background: #1f5c23 !important;
      color: #ffffff !important;
    }
    .sm-slot-booked {
      background: #e57373 !important;
      color: #ffffff !important;
      border: 1px solid #c62828 !important;
      cursor: not-allowed;
    }
    .sm-libcal-legend {
      display: flex;
      gap: 16px;
      align-items: center;
      flex-wrap: wrap;
      margin-top: 10px;
      font-size: 13px;
      color: var(--sm-muted);
    }
    .sm-legend-swatch {
      display: inline-block;
      width: 14px;
      height: 14px;
      border-radius: 3px;
      vertical-align: middle;
      margin-right: 6px;
    }
    .sm-legend-avail { background: #2e7d32; }
    .sm-legend-booked { background: #f3e6e6; border: 1px solid #e2c5c5; }
    .sm-not-found {
      background: #ffffff;
      border: 1px solid var(--sm-border);
      border-radius: 8px;
      padding: 28px 24px;
      text-align: center;
      max-width: 560px;
      margin: 24px auto;
    }
    .workspace {
      display: grid;
      grid-template-columns: minmax(0, 760px) minmax(300px, 1fr);
      gap: 20px;
      align-items: start;
    }
    .collection, .detail {
      background: var(--sm-card);
      border: 1px solid var(--sm-border);
      border-radius: 8px;
      padding: 16px 18px;
    }
    .collection-head {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding-bottom: 10px;
      margin-bottom: 12px;
      border-bottom: 1px solid var(--sm-border);
    }
    .section-title {
      margin: 0;
      font-size: 20px;
      color: var(--sm-ink);
    }
    .collection-count {
      background: var(--sm-accent);
      color: var(--sm-primary-dark);
      border-radius: 999px;
      padding: 2px 10px;
      font-size: 13px;
      font-weight: 700;
      white-space: nowrap;
      flex-shrink: 0;
    }
    .record {
      display: flex;
      flex-direction: column;
      gap: 4px;
      align-items: stretch;
      width: 100%;
      box-sizing: border-box;
      text-align: left;
      padding: 12px 14px;
      margin-bottom: 10px;
      border: 1px solid #e6e0d4;
      border-radius: 6px;
      background: #ffffff;
    }
    .record.sm-bpl-row {
      display: grid;
    }
    .record[aria-pressed="true"] {
      border-color: var(--sm-primary);
      background: #f2f7fb;
    }
    .record img {
      width: 84px;
      height: 116px;
      object-fit: cover;
      border-radius: 4px;
      flex: 0 0 auto;
      border: 1px solid var(--sm-border);
    }
    .record-body {
      flex: 1 1 auto;
      min-width: 0;
    }
    .row-top {
      display: flex;
      justify-content: space-between;
      gap: 8px;
      font-size: 13px;
      color: var(--sm-muted);
      margin-bottom: 4px;
    }
    .record-title {
      display: block;
      font-size: 16px;
      font-weight: 700;
      color: var(--sm-ink);
      margin-bottom: 3px;
    }
    .record-subtitle {
      display: block;
      font-size: 13px;
      color: var(--sm-muted);
      margin-bottom: 6px;
    }
    .tags, .row-bottom, .actions {
      display: flex;
      gap: 6px;
      flex-wrap: wrap;
      align-items: center;
    }
    .tag {
      display: inline-block;
      padding: 2px 9px;
      border-radius: 999px;
      background: var(--sm-accent);
      color: var(--sm-primary-dark);
      font-size: 12px;
      font-weight: 600;
      max-width: 100%;
      white-space: normal;
      overflow-wrap: break-word;
      line-height: 1.35;
    }
    .detail-actions {
      margin-bottom: 14px;
      padding-bottom: 12px;
      border-bottom: 1px solid var(--sm-border);
    }
    .kicker {
      display: block;
      font-size: 12px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      color: var(--sm-primary);
      margin-bottom: 4px;
    }
    .metadata-line {
      display: flex;
      justify-content: space-between;
      gap: 12px;
      padding: 7px 0;
      border-bottom: 1px solid #efece4;
      font-size: 14px;
    }
    .metadata-line span {
      color: var(--sm-muted);
    }
    .fields {
      display: flex;
      flex-direction: column;
      gap: 10px;
      margin-top: 10px;
      margin-bottom: 12px;
    }
    .field {
      display: flex;
      flex-direction: column;
      gap: 4px;
      font-size: 13px;
      font-weight: 600;
      color: var(--sm-muted);
    }
    .field input, .field select {
      padding: 7px 10px;
      border: 1px solid #bfb7a6;
      border-radius: 6px;
      font-size: 14px;
      color: var(--sm-ink);
      background: #ffffff;
    }
    dialog.active-modal {
      border: 1px solid var(--sm-border);
      border-radius: 10px;
      padding: 20px 24px;
      max-width: 460px;
      width: 90%;
      box-shadow: 0 12px 32px rgba(0,0,0,0.2);
    }
    .sm-footer {
      background: #ebe6db;
      border-top: 1px solid var(--sm-border);
      padding: 18px 0;
      font-size: 13px;
      color: var(--sm-muted);
    }
    .sm-filter-btn span {
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    @media (max-width: 900px) {
      .workspace { grid-template-columns: 1fr; }
    }
    @media (max-width: 640px) {
      html, body, .app-shell { overflow-x: hidden; max-width: 100%; }
      .sm-header-top { flex-wrap: wrap; padding: 10px 12px; gap: 8px; }
      .sm-brand { font-size: 17px; }
      .sm-search-right { width: 100%; gap: 8px; }
      .sm-search-right select { flex: 1 1 auto; min-width: 0; max-width: 100%; font-size: 13px; }
      .sm-nav-inner { padding: 0 6px; overflow-x: auto; }
      .sm-nav { width: 100%; gap: 2px; flex-wrap: nowrap; }
      .sm-nav button { white-space: nowrap; padding: 10px 8px; font-size: 13px; gap: 4px; flex: 1 0 auto; justify-content: center; }
      .sm-search-strip { padding: 10px 12px; }
      .sm-search-left { flex: 1 1 100%; min-width: 0; }
      .sm-search-left input[type="search"] { min-width: 0; font-size: 14px; }
      .sm-main, .sm-main.sm-main-catalog { padding: 12px 12px 32px; }
      .sm-footer-inner { padding-left: 12px; padding-right: 12px; }
      .collection, .detail { padding: 12px; min-width: 0; max-width: 100%; }
      .sm-bpl-row, .sm-bpl-row-meta, #records { min-width: 0; max-width: 100%; }
    }
  `);
  document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
}

installShelfMarkStyles();

const VALID_TABS = ['catalog', 'borrowing', 'fines', 'rooms'];
function tabFromHash() {
  const raw = (location.hash || '').replace(/^#\/?/, '');
  if (!raw || raw.startsWith('access=')) return null;
  const h = raw.split(/[?&/]/)[0].toLowerCase();
  return VALID_TABS.includes(h) ? h : 'not_found';
}
function navigateTab(tab) {
  if (!VALID_TABS.includes(tab)) return;
  state.tab = tab;
  state.selectedId = null;
  state.notice = '';
  state.noticeError = false;
  const targetHash = `#/${tab}`;
  if (location.hash !== targetHash) location.hash = targetHash;
  render();
  if (csrfToken) refreshAll();
}
window.addEventListener('hashchange', () => {
  const t = tabFromHash();
  if (t && t !== state.tab) {
    state.tab = t;
    state.selectedId = null;
    state.notice = '';
    state.noticeError = false;
    render();
    if (csrfToken && VALID_TABS.includes(t)) refreshAll();
  }
});

let csrfToken = '';
const pendingWrites = new Map(); // preserves request_id & expected_version across lost-response retries

const BRANCH_NAMES = {
  'br-central': 'Central Library in Copley Square',
  'br-westside': 'West End Branch',
  'br-oakridge': 'Brighton Branch',
  'br-harbor': 'East Boston Branch',
};

const FORMAT_LABELS = {
  print: 'Book (Print)',
  large_print: 'Large Print',
  audiobook: 'Audiobook',
  ebook: 'eBook',
  museum_pass: 'Museum Pass',
  library_of_things: 'Library of Things',
};

const STATUS_LABELS = {
  active: 'Checked Out',
  overdue: 'Overdue',
  returned: 'Returned',
  queued: 'In Queue',
  suspended: 'Paused',
  ready_for_pickup: 'Ready for Pickup',
  checked_out: 'Checked Out',
  expired: 'Expired',
  cancelled: 'Cancelled',
  open: 'Unpaid',
  disputed: 'Appeal Pending',
  paid: 'Paid',
  waived: 'Waived',
  confirmed: 'Confirmed',
  no_show: 'No Show',
  available: 'Available',
  on_hold_shelf: 'On Hold Shelf',
  in_transit: 'In Transit',
  blocked_fines: 'Blocked (Fines)',
};

// Local cover and item photographs served from assets/covers/ via pale.web public root
function titleCoverUrl(t) {
  if (!t || !t.id) return '';
  return `/covers/${encodeURIComponent(t.id)}.jpg`;
}

const state = {
  tab: 'catalog',
  version: null,
  virtualNow: '2026-11-18T09:00:00-05:00',
  query: '',
  formatFilter: '',
  branchFilter: '',
  availableOnly: false,
  cardFilter: '', // '' = All Family Cards
  roomDate: '2026-11-19',
  roomBranchFilter: '',
  roomKindFilter: '',
  selectedId: null,
  selectedDetail: null,
  borrowingSubtab: 'current', // 'current' | 'history'
  finesSubtab: 'open', // 'open' | 'history'
  roomsSubtab: 'availability', // 'availability' | 'bookings'
  catalogPage: 1,
  titles: [],
  allTitlesUnfiltered: [],
  facetTitles: [],
  cards: [],
  holds: [],
  loans: [],
  fines: [],
  rooms: [],
  allRoomsUnfiltered: [],
  bookings: [],
  notice: '',
  noticeError: false,
  lastReceipt: null,
};

const APPEAL_REASON_LABELS = {
  returned_in_drop_box: 'Returned in Exterior Drop Box',
  branch_closed: 'Branch Closed on Due Date',
  item_already_returned: 'Already Returned on Shelf',
};

function formatAppealReason(reason) {
  if (!reason) return '—';
  const raw = String(reason);
  return APPEAL_REASON_LABELS[raw] || raw;
}

function effectiveStatus(record) {
  return (record && (record.effective_status || record.status)) || '';
}

function labelOf(token) {
  if (!token) return '—';
  const k = String(token).toLowerCase();
  if (STATUS_LABELS[k]) return STATUS_LABELS[k];
  if (FORMAT_LABELS[k]) return FORMAT_LABELS[k];
  return String(token)
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

function branchName(id) {
  return BRANCH_NAMES[id] || labelOf(id);
}

function roomName(id) {
  const r = state.allRoomsUnfiltered.find((x) => x.id === id) || state.rooms.find((x) => x.id === id);
  return (r && r.name) || id;
}

function cardName(id) {
  const c = state.cards.find((x) => x.id === id);
  return c ? `${c.holder_name} (${c.role === 'parent' ? 'Parent' : 'Child'})` : 'Library Card';
}

function money(cents) {
  return `$${(Number(cents || 0) / 100).toFixed(2)}`;
}

const BOSTON_TZ = 'America/New_York';

function bostonOffsetForDate(dateStr) {
  const ref = new Date(`${dateStr}T12:00:00Z`);
  if (Number.isNaN(ref.getTime())) return '-05:00';
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: BOSTON_TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).formatToParts(ref);
  const get = (t) => parts.find((p) => p.type === t).value;
  const h = get('hour') === '24' ? '00' : get('hour');
  const asUtcMs = Date.UTC(Number(get('year')), Number(get('month')) - 1, Number(get('day')), Number(h), Number(get('minute')), Number(get('second')));
  const diffMin = Math.round((asUtcMs - ref.getTime()) / 60000);
  const sign = diffMin < 0 ? '-' : '+';
  const absMin = Math.abs(diffMin);
  return `${sign}${String(Math.floor(absMin / 60)).padStart(2, '0')}:${String(absMin % 60).padStart(2, '0')}`;
}

function bostonIso(dateStr, h, m = 0) {
  return `${dateStr}T${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:00${bostonOffsetForDate(dateStr)}`;
}

function bostonDateKey(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso || '').slice(0, 10);
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: BOSTON_TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(d);
  const get = (t) => parts.find((p) => p.type === t).value;
  return `${get('year')}-${get('month')}-${get('day')}`;
}

function addBostonDays(isoOrDate, deltaDays) {
  const key = /^\d{4}-\d{2}-\d{2}$/.test(String(isoOrDate || ''))
    ? String(isoOrDate)
    : bostonDateKey(isoOrDate);
  const parts = key.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return key;
  const ms = Date.UTC(parts[0], parts[1] - 1, parts[2] + deltaDays, 12, 0, 0);
  return bostonDateKey(new Date(ms).toISOString());
}

const WEEKDAY_IDX = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };

function branchHoursForDate(hoursStr, dateStr) {
  if (!hoursStr || typeof hoursStr !== 'string') return { openMin: 9 * 60, closeMin: 18 * 60 };
  const d = new Date(`${dateStr}T12:00:00Z`);
  if (Number.isNaN(d.getTime())) return { openMin: 9 * 60, closeMin: 18 * 60 };
  const wd = new Intl.DateTimeFormat('en-US', { weekday: 'short', timeZone: BOSTON_TZ }).format(d);
  const dayIdx = WEEKDAY_IDX[wd];
  const schedule = new Array(7).fill(null);
  for (const part of hoursStr.split(',')) {
    const m = part.trim().match(/^([A-Za-z]{3})(?:-([A-Za-z]{3}))?\s+(Closed|(\d{2}):(\d{2})-(\d{2}):(\d{2}))$/i);
    if (!m) continue;
    const sDay = WEEKDAY_IDX[m[1].slice(0, 3)];
    const eDay = m[2] ? WEEKDAY_IDX[m[2].slice(0, 3)] : sDay;
    if (sDay === undefined || eDay === undefined) continue;
    const win = /^closed$/i.test(m[3])
      ? null
      : { openMin: Number(m[4]) * 60 + Number(m[5]), closeMin: Number(m[6]) * 60 + Number(m[7]) };
    let cur = sDay;
    for (let g = 0; g < 7; g++) {
      schedule[cur] = win;
      if (cur === eDay) break;
      cur = (cur + 1) % 7;
    }
  }
  return dayIdx !== undefined ? schedule[dayIdx] : null;
}

function formatDate(iso) {
  if (!iso) return '—';
  const raw = String(iso);
  const d = /^\d{4}-\d{2}-\d{2}$/.test(raw) ? new Date(`${raw}T12:00:00Z`) : new Date(raw);
  if (Number.isNaN(d.getTime())) return raw;
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: BOSTON_TZ });
}

function formatDateTime(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso);
  return d.toLocaleString('en-US', {
    month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true, timeZone: BOSTON_TZ,
  });
}

function formatTimeShort(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true, timeZone: BOSTON_TZ });
}

function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  let deferredValue;
  let hasDeferredValue = false;
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'class') node.className = v;
    else if (k === 'value') {
      if (tag.toLowerCase() === 'select') {
        deferredValue = v;
        hasDeferredValue = true;
      } else {
        node.value = v === null || v === undefined ? '' : String(v);
      }
    }
    else if (k === 'checked') node.checked = Boolean(v);
    else if (k.startsWith('on') && typeof v === 'function') node.addEventListener(k.slice(2).toLowerCase(), v);
    else if (v !== null && v !== undefined && v !== false) node.setAttribute(k, v === true ? '' : String(v));
  }
  for (const ch of children.flat()) {
    if (ch === null || ch === undefined || ch === false) continue;
    node.append(typeof ch === 'string' ? document.createTextNode(ch) : ch);
  }
  if (hasDeferredValue && deferredValue !== null && deferredValue !== undefined) {
    node.value = String(deferredValue);
  }
  return node;
}

function formatGuiError(res) {
  const code = String((res && res.code) || '');
  const status = String((res && res.status) || '');
  const tag = code || status;
  const msg = String((res && res.message) || '');
  if (tag === 'ACCOUNT_BLOCKED' || /blocked due to unpaid fines/i.test(msg)) {
    return 'This library card is temporarily blocked because unpaid fines (including any pending appeal) have reached $10.00. The card stays blocked until the balance is paid or an appeal is approved.';
  }
  if (tag === 'DUPLICATE_HOLD' || /already has an active hold/i.test(msg)) {
    return 'This library card already has an active hold on this title.';
  }
  if (tag === 'HOLD_LIMIT_REACHED' || /hold limit|maximum of \d+ active holds|active holds/i.test(msg)) {
    const m = msg.match(/maximum of (\d+) active holds/i);
    return m
      ? `This library card has reached its maximum of ${m[1]} active holds.`
      : 'This library card has reached its maximum number of active holds.';
  }
  if (tag === 'RENEWAL_BLOCKED_BY_HOLD' || /waiting patron/i.test(msg)) {
    return 'This item cannot be renewed because another patron is waiting in the hold queue.';
  }
  if (tag === 'RENEWAL_LIMIT_REACHED' || /maximum renewals/i.test(msg)) {
    return 'This item has reached the maximum number of renewals allowed.';
  }
  if (tag === 'SLOT_CONFLICT' || /already booked|overlaps/i.test(msg)) {
    return 'That time slot is no longer available. Please choose another open slot.';
  }
  if (tag === 'QUOTA_EXCEEDED' || /daily.*quota|hours/i.test(msg)) {
    return 'This reservation exceeds the 4-hour daily household study-room limit.';
  }
  if (tag === 'PAST_SLOT' || /in the past|past slot|cannot book a room slot in the past/i.test(msg)) {
    return 'That time slot has already passed. Please choose an upcoming time slot.';
  }
  if (/resume_at must be/i.test(msg)) {
    return 'Please choose a resume date in the future.';
  }
  if (tag === 'BRANCH_CLOSED' || /branch.*closed/i.test(msg)) {
    return msg || 'That branch is closed during the requested time window.';
  }
  if (/status 'cancelled' and cannot be cancelled/i.test(msg)) {
    return 'This reservation was already cancelled.';
  }
  if (/already ended and cannot be cancelled/i.test(msg)) {
    return 'This reservation has already ended and cannot be cancelled.';
  }
  if (tag === 'version_conflict' || tag === 'stale_version' || status === 'stale_version' || /version conflict|stale_version|expected_version/i.test(msg)) {
    return 'This record was updated in another session. The page has been refreshed with the latest status.';
  }
  if (tag === 'invalid_state_transition' || status === 'invalid_state_transition') {
    return 'This action is not available for the current status of the item.';
  }
  if (tag === 'not_found' || status === 'not_found') {
    return 'The requested library record could not be found.';
  }
  if (/inputSchema|validation_error|Additional properties/i.test(msg) || tag === 'validation_error' || status === 'validation_error') {
    return 'Please check the form fields and try again.';
  }
  return 'Unable to complete that request right now. Please refresh and try again.';
}

function metaRow(label, value) {
  return el('div', { class: 'metadata-line' },
    el('span', {}, label),
    typeof value === 'string' ? el('strong', {}, value) : value
  );
}

async function authenticate() {
  const hash = new URLSearchParams(window.location.hash.replace(/^#/, ''));
  const token = hash.get('access');
  if (token) {
    const r = await fetch('/session', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token }),
    });
    if (!r.ok) throw new Error('Session authentication failed');
    csrfToken = (await r.json()).csrf;
    history.replaceState(null, '', '/');
    return;
  }
  const r = await fetch('/session');
  if (!r.ok) throw new Error('Open the access URL printed by runtime/web/server.cjs');
  csrfToken = (await r.json()).csrf;
}

async function apiCall(name, args = {}) {
  const r = await fetch('/api/call', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-pale-csrf': csrfToken },
    body: JSON.stringify({ name, arguments: args }),
  });
  const data = await r.json();
  if (data.version) state.version = data.version;
  if (data.virtual_now) state.virtualNow = data.virtual_now;
  return data;
}

async function performWrite(opKey, toolName, args, successMsgFn) {
  let meta = pendingWrites.get(opKey);
  if (!meta) {
    meta = {
      request_id: `gui-${opKey.replace(/[^a-z0-9_-]+/gi, '-')}-${Date.now()}`,
      expected_version: state.version,
    };
    pendingWrites.set(opKey, meta);
  }
  try {
    const res = await apiCall(toolName, {
      ...args,
      expected_version: meta.expected_version,
      request_id: meta.request_id,
    });
    if (res.status === 'committed' || res.duplicate) {
      pendingWrites.delete(opKey);
      state.notice = successMsgFn ? successMsgFn(res) : 'Action completed.';
      state.noticeError = false;
      if (res.payment_receipt_id) state.lastReceipt = res.payment_receipt_id;
      await refreshAll();
    } else {
      pendingWrites.delete(opKey);
      let errText = formatGuiError(res);
      await refreshAll();
      if (toolName === 'shelfmark-library.room.cancel' && args && args.booking_id) {
        const latest = (state.bookings || []).find((b) => b.id === args.booking_id);
        if (latest && latest.status === 'cancelled') {
          errText = 'This reservation was already cancelled.';
        }
      }
      state.notice = errText;
      state.noticeError = true;
      render();
    }
    return res;
  } catch (err) {
    // Keep pendingWrites entry so retrying reuses the exact idempotency key and expected_version
    state.notice = 'Connection interrupted. Click again to safely retry your last action.';
    state.noticeError = true;
    render();
    return null;
  }
}

async function refreshAll() {
  const catArgs = {};
  if (state.query.trim()) catArgs.query = state.query.trim();
  if (state.formatFilter) catArgs.format = state.formatFilter;
  if (state.branchFilter) catArgs.branch_id = state.branchFilter;
  if (state.availableOnly) catArgs.available_only = true;

  const roomArgs = {};
  if (state.roomBranchFilter) roomArgs.branch_id = state.roomBranchFilter;
  if (state.roomKindFilter) roomArgs.kind = state.roomKindFilter;

  const [allCat, queryOnlyCat, cat, cards, holds, loans, fines, allRooms, rooms, bookings] = await Promise.all([
    apiCall('shelfmark-library.catalog.search', {}),
    state.query.trim()
      ? apiCall('shelfmark-library.catalog.search', { query: state.query.trim() })
      : Promise.resolve(null),
    apiCall('shelfmark-library.catalog.search', catArgs),
    apiCall('shelfmark-library.card.list', {}),
    apiCall('shelfmark-library.hold.list', {}),
    apiCall('shelfmark-library.loan.list', {}),
    apiCall('shelfmark-library.fine.list', {}),
    apiCall('shelfmark-library.room.search', {}),
    apiCall('shelfmark-library.room.search', roomArgs),
    apiCall('shelfmark-library.room.list_bookings', {}),
  ]);

  state.allTitlesUnfiltered = allCat.titles || allCat.items || [];
  state.facetTitles = queryOnlyCat ? (queryOnlyCat.titles || queryOnlyCat.items || []) : state.allTitlesUnfiltered;
  state.titles = cat.titles || cat.items || [];
  const totalPages = Math.max(1, Math.ceil(state.titles.length / 20));
  if (state.catalogPage > totalPages) state.catalogPage = 1;
  state.cards = cards.cards || cards.items || [];
  state.holds = holds.holds || holds.items || [];
  state.loans = loans.loans || loans.items || [];
  state.fines = fines.fines || fines.items || [];
  state.allRoomsUnfiltered = allRooms.rooms || allRooms.items || [];
  state.rooms = rooms.rooms || rooms.items || [];
  state.bookings = bookings.bookings || bookings.items || [];

  // Keep roomDate anchored to virtualNow + 1 Boston day on initial load, and never before today
  if (state.virtualNow) {
    const todayKey = bostonDateKey(state.virtualNow);
    if (!state._dateInit) {
      state.roomDate = addBostonDays(state.virtualNow, 1);
      state._dateInit = true;
    } else if (!/^\d{4}-\d{2}-\d{2}$/.test(String(state.roomDate || '')) || state.roomDate < todayKey) {
      state.roomDate = todayKey;
    }
  }

  render();
}

function openDialog(title, contentNodes, onSubmitLabel, onSubmit) {
  const existing = document.querySelector('dialog.active-modal');
  if (existing) existing.remove();
  const dlg = el('dialog', { class: 'active-modal' },
    el('h2', {}, title),
    el('div', { class: 'fields' }, ...contentNodes),
    el('div', { class: 'form-actions' },
      el('button', { type: 'button', onClick: () => dlg.close() }, 'Cancel'),
      onSubmit
        ? el('button', {
            type: 'button',
            class: 'primary',
            id: 'dialog-confirm-btn',
            onClick: async () => {
              const keepOpen = (await onSubmit(dlg)) === false;
              if (!keepOpen) dlg.close();
            },
          }, onSubmitLabel)
        : null
    )
  );
  dlg.addEventListener('close', () => dlg.remove());
  document.body.appendChild(dlg);
  dlg.showModal();
  return dlg;
}

function openPlaceHoldDialog(title) {
  let chosenCard = state.cardFilter || (state.cards[0] ? state.cards[0].id : 'card-maya');
  let chosenBranch = 'br-westside';
  openDialog(
    `Place Hold: ${title.title}`,
    [
      el('label', { class: 'field' },
        el('span', {}, 'Library Card'),
        el('select', { id: 'hold-card-select', value: chosenCard, onChange: (e) => { chosenCard = e.target.value; } },
          ...state.cards.map((c) => el('option', { value: c.id }, `${c.holder_name} (${c.card_status === 'blocked_fines' ? 'Blocked — Fines' : 'Active'})`))
        )
      ),
      el('label', { class: 'field' },
        el('span', {}, 'Pickup Branch'),
        el('select', { id: 'hold-branch-select', value: chosenBranch, onChange: (e) => { chosenBranch = e.target.value; } },
          ...Object.entries(BRANCH_NAMES).map(([id, name]) => el('option', { value: id }, name))
        )
      ),
    ],
    'Confirm Hold',
    async () => {
      await performWrite(
        `hold-place-${title.id}-${chosenCard}`,
        'shelfmark-library.hold.place',
        { title_id: title.id, card_id: chosenCard, pickup_branch_id: chosenBranch },
        (res) => {
          const pos = (res.hold && res.hold.queue_position) || res.queue_position || 1;
          return `Hold placed on "${title.title}" for pickup at ${branchName(chosenBranch)} (Position #${pos}).`;
        }
      );
    }
  );
}

function openPauseHoldDialog(hold) {
  const minResume = addBostonDays(state.virtualNow, 1);
  const defaultResume = addBostonDays(state.virtualNow, 14);
  let resumeDate = defaultResume;
  const errEl = el('p', {
    id: 'pause-resume-error',
    class: 'field-error',
    role: 'alert',
    hidden: true,
  });
  const setErr = (txt) => {
    errEl.textContent = txt || '';
    errEl.hidden = !txt;
  };
  openDialog(
    `Pause Hold: ${hold.title_name || hold.title_id}`,
    [
      el('label', { class: 'field' },
        el('span', {}, 'Automatically Resume On'),
        el('input', {
          type: 'date',
          id: 'pause-resume-date',
          min: minResume,
          value: resumeDate,
          onInput: (e) => {
            resumeDate = e.target.value;
            setErr('');
          },
        }),
        errEl
      ),
    ],
    'Pause Hold',
    async () => {
      const val = String(resumeDate || '').trim();
      if (!/^\d{4}-\d{2}-\d{2}$/.test(val)) {
        setErr('Please choose a resume date.');
        return false;
      }
      if (val < minResume) {
        setErr('Please choose a resume date on or after tomorrow.');
        return false;
      }
      setErr('');
      await performWrite(
        `hold-suspend-${hold.id}`,
        'shelfmark-library.hold.suspend',
        { hold_id: hold.id, resume_at: bostonIso(val, 9, 0) },
        () => `Hold on "${hold.title_name || hold.title_id}" paused until ${formatDate(val)}.`
      );
    }
  );
}

function openChangeBranchDialog(hold) {
  let nextBranch = hold.pickup_branch_id === 'br-central' ? 'br-westside' : 'br-central';
  openDialog(
    `Change Pickup Branch`,
    [
      el('label', { class: 'field' },
        el('span', {}, 'New Pickup Branch'),
        el('select', { id: 'change-branch-select', value: nextBranch, onChange: (e) => { nextBranch = e.target.value; } },
          ...Object.entries(BRANCH_NAMES).map(([id, name]) => el('option', { value: id }, name))
        )
      ),
    ],
    'Update Branch',
    async () => {
      await performWrite(
        `hold-branch-${hold.id}`,
        'shelfmark-library.hold.change_branch',
        { hold_id: hold.id, pickup_branch_id: nextBranch },
        () => `Pickup branch updated to ${branchName(nextBranch)}.`
      );
    }
  );
}

function openCancelHoldDialog(hold) {
  openDialog(
    `Cancel Hold?`,
    [el('p', {}, `Cancel the hold on "${hold.title_name || hold.title_id}" at ${branchName(hold.pickup_branch_id)}? You will lose your place in the queue.`)],
    'Cancel Hold',
    async () => {
      await performWrite(
        `hold-cancel-${hold.id}`,
        'shelfmark-library.hold.cancel',
        { hold_id: hold.id },
        () => `Hold on "${hold.title_name || hold.title_id}" cancelled.`
      );
    }
  );
}

async function openPayFineDialog(fine) {
  const preview = await apiCall('shelfmark-library.fine.preview_payment', {
    card_id: fine.card_id,
    fine_ids: [fine.id],
  });
  const remainingCents = typeof preview.remaining_unpaid_cents === 'number' ? preview.remaining_unpaid_cents : 0;
  const statusAfterPayment = preview.will_unblock_card
    ? (preview.current_card_status === 'blocked_fines' ? 'Card will be unblocked immediately' : 'Remains active')
    : (preview.current_card_status === 'blocked_fines'
        ? `Stays blocked: ${money(remainingCents)} still unpaid`
        : remainingCents > 0
          ? `Remains active (${money(remainingCents)} still unpaid)`
          : 'Remains active');
  openDialog(
    'Confirm Fine Payment',
    [
      metaRow('Cardholder', cardName(fine.card_id)),
      metaRow('Reason', labelOf(fine.reason)),
      metaRow('Amount Due', money(preview.total_cents || fine.amount_cents)),
      metaRow('Card Status After Payment', statusAfterPayment),
    ],
    `Pay ${money(preview.total_cents || fine.amount_cents)}`,
    async () => {
      await performWrite(
        `fine-pay-${fine.id}`,
        'shelfmark-library.fine.pay',
        { card_id: fine.card_id, fine_ids: [fine.id], payment_method: 'card_on_file' },
        (res) => `Payment confirmed (${money(res.total_paid_cents || res.paid_cents || fine.amount_cents)}). Receipt recorded on your account.`
      );
    }
  );
}

function openAppealFineDialog(fine) {
  let reason = 'returned_in_drop_box';
  let note = '';
  openDialog(
    'Appeal / Dispute Fine',
    [
      el('label', { class: 'field' },
        el('span', {}, 'Appeal Reason'),
        el('select', { id: 'appeal-reason-select', value: reason, onChange: (e) => { reason = e.target.value; } },
          el('option', { value: 'returned_in_drop_box' }, 'Returned in Exterior Drop Box'),
          el('option', { value: 'branch_closed' }, 'Branch Closed on Due Date'),
          el('option', { value: 'item_already_returned' }, 'Already Returned on Shelf')
        )
      ),
      el('label', { class: 'field' },
        el('span', {}, 'Explanation'),
        el('textarea', {
          id: 'appeal-note-input',
          placeholder: 'Describe when and where the item was returned, or any supporting details…',
          value: note,
          onInput: (e) => { note = e.target.value; },
        })
      ),
    ],
    'Submit Appeal',
    async () => {
      const args = { fine_id: fine.id, reason };
      if (note.trim()) args.evidence_note = note.trim();
      await performWrite(
        `fine-dispute-${fine.id}`,
        'shelfmark-library.fine.dispute',
        args,
        () => `Appeal submitted for ${money(fine.amount_cents)} fine. Payment is paused pending staff review; cards at $10.00+ remain blocked until the balance is paid or the appeal is approved.`
      );
    }
  );
}

function openBookSlotDialog(room, dateStr, startMinutes, defaultEndMinutes, dayBkgs = [], closeMinutes = 18 * 60) {
  let chosenCard = state.cardFilter || 'card-maya';
  let purpose = room.kind === 'museum_pass' ? 'Family museum visit' : 'Quiet study session';
  const toIso = (mins) => {
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    return bostonIso(dateStr, h, m);
  };
  const fmtDuration = (mins) => {
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    if (h === 0) return `${m} min`;
    if (m === 0) return `${h} hr${h > 1 ? 's' : ''}`;
    return `${h} hr ${m} min`;
  };
  const startIso = toIso(startMinutes);

  const endOptions = [];
  if (room.kind === 'museum_pass') {
    endOptions.push(Math.min(defaultEndMinutes, closeMinutes));
  } else {
    const maxDur = Number(room.max_duration_minutes) || 180;
    const hardEnd = Math.min(startMinutes + maxDur, closeMinutes);
    for (let cand = startMinutes + 30; cand <= hardEnd; cand += 30) {
      const slotStartMs = Date.parse(toIso(cand - 30));
      const slotEndMs = Date.parse(toIso(cand));
      const blocked = dayBkgs.some((b) => Date.parse(b.start_at) < slotEndMs && Date.parse(b.end_at) > slotStartMs);
      if (blocked) break;
      endOptions.push(cand);
    }
    if (endOptions.length === 0) endOptions.push(defaultEndMinutes);
  }
  let chosenEndMinutes = endOptions.includes(defaultEndMinutes)
    ? defaultEndMinutes
    : endOptions[endOptions.length - 1];

  openDialog(
    `Reserve ${room.name}`,
    [
      metaRow('Branch', branchName(room.branch_id)),
      metaRow('Date & Start', `${formatDate(startIso)} · ${formatTimeShort(startIso)}`),
      el('label', { class: 'field' },
        el('span', {}, 'End Time'),
        el('select', {
          id: 'room-end-select',
          value: String(chosenEndMinutes),
          onChange: (e) => { chosenEndMinutes = Number(e.target.value); },
        },
          ...endOptions.map((cand) =>
            el('option', { value: String(cand) }, `${formatTimeShort(toIso(cand))} (${fmtDuration(cand - startMinutes)})`)
          )
        )
      ),
      el('label', { class: 'field' },
        el('span', {}, 'Reserve Under Card'),
        el('select', { id: 'room-card-select', value: chosenCard, onChange: (e) => { chosenCard = e.target.value; } },
          ...state.cards.map((c) => el('option', { value: c.id }, c.holder_name))
        )
      ),
      el('label', { class: 'field' },
        el('span', {}, 'Purpose'),
        el('input', { type: 'text', id: 'room-purpose-input', value: purpose, onInput: (e) => { purpose = e.target.value; } })
      ),
    ],
    'Confirm Reservation',
    async () => {
      const endIso = toIso(chosenEndMinutes);
      const trimmedPurpose = String(purpose || '').trim();
      const bookArgs = { room_id: room.id, card_id: chosenCard, start_at: startIso, end_at: endIso };
      if (trimmedPurpose) bookArgs.purpose = trimmedPurpose;
      await performWrite(
        `room-book-${room.id}-${startIso}`,
        'shelfmark-library.room.book',
        bookArgs,
        (res) => `Reserved ${room.name} (${formatDate(startIso)}, ${formatTimeShort(startIso)}–${formatTimeShort(endIso)}). Confirmation: ${(res.booking && res.booking.confirmation_code) || res.confirmation_code || res.booking_id || 'confirmed'}.`
      );
    }
  );
}

function openCancelBookingDialog(bkg) {
  const isLate = Date.parse(state.virtualNow) > Date.parse(bkg.free_cancel_cutoff_at);
  openDialog(
    'Cancel Reservation?',
    [
      el('p', {}, `Cancel reservation ${bkg.confirmation_code} at ${branchName(bkg.branch_id)} (${formatDateTime(bkg.start_at)})?`),
      isLate ? el('p', { class: 'form-error' }, 'Note: Free cancellation window has passed; this will be recorded as a late cancellation.') : null,
    ],
    'Cancel Reservation',
    async () => {
      await performWrite(
        `room-cancel-${bkg.id}`,
        'shelfmark-library.room.cancel',
        { booking_id: bkg.id },
        () => `Reservation ${bkg.confirmation_code} cancelled.`
      );
    }
  );
}

function filterByCard(list) {
  if (!state.cardFilter) return list;
  return list.filter((x) => x.card_id === state.cardFilter);
}

function renderCatalogView() {
  const items = state.titles;
  const selected = items.find((t) => t.id === state.selectedId) || items[0] || null;
  if (selected && state.selectedId !== selected.id) state.selectedId = selected.id;

  const facetBase = state.facetTitles || state.allTitlesUnfiltered || [];
  const formatCounts = {};
  const branchCounts = {};
  for (const t of facetBase) {
    formatCounts[t.format] = (formatCounts[t.format] || 0) + 1;
    const branches = new Set((t.copies || []).map((c) => c.branch_id));
    for (const b of branches) branchCounts[b] = (branchCounts[b] || 0) + 1;
  }

  const filterSidebar = el('aside', { class: 'sm-filters', 'aria-label': 'Filter catalog results' },
    el('h3', {}, 'Filter your results'),
    el('div', { class: 'sm-filter-group' },
      el('h4', {}, 'Availability'),
      el('div', { class: 'sm-filter-list' },
        el('button', {
          type: 'button',
          class: 'sm-filter-btn',
          'aria-pressed': !state.availableOnly ? 'true' : 'false',
          onClick: () => { state.availableOnly = false; refreshAll(); },
        }, el('span', {}, 'All Catalog Items'), el('small', {}, String(facetBase.length))),
        el('button', {
          type: 'button',
          class: 'sm-filter-btn',
          id: 'available-only-btn',
          'aria-pressed': state.availableOnly ? 'true' : 'false',
          onClick: () => { state.availableOnly = !state.availableOnly; refreshAll(); },
        }, el('span', {}, state.availableOnly ? '✓ Available Now' : 'Available Now'), el('small', {}, String(facetBase.filter((t) => (t.copies || []).some((c) => c.status === 'available')).length)))
      )
    ),
    el('div', { class: 'sm-filter-group' },
      el('h4', {}, 'Format'),
      el('div', { class: 'sm-filter-list' },
        el('button', {
          type: 'button',
          class: 'sm-filter-btn',
          'aria-pressed': !state.formatFilter ? 'true' : 'false',
          onClick: () => { state.formatFilter = ''; refreshAll(); },
        }, el('span', {}, 'All Formats'), el('small', {}, String(facetBase.length))),
        ...Object.entries(formatCounts).map(([fmt, cnt]) =>
          el('button', {
            type: 'button',
            class: 'sm-filter-btn',
            'aria-pressed': state.formatFilter === fmt ? 'true' : 'false',
            onClick: () => { state.formatFilter = state.formatFilter === fmt ? '' : fmt; refreshAll(); },
          }, el('span', {}, labelOf(fmt)), el('small', {}, String(cnt)))
        )
      )
    ),
    el('div', { class: 'sm-filter-group' },
      el('h4', {}, 'Branch Location'),
      el('div', { class: 'sm-filter-list' },
        el('button', {
          type: 'button',
          class: 'sm-filter-btn',
          'aria-pressed': !state.branchFilter ? 'true' : 'false',
          onClick: () => { state.branchFilter = ''; refreshAll(); },
        }, el('span', {}, 'All Branches'), el('small', {}, String(facetBase.length))),
        ...Object.entries(branchCounts).map(([bid, cnt]) =>
          el('button', {
            type: 'button',
            class: 'sm-filter-btn',
            'aria-pressed': state.branchFilter === bid ? 'true' : 'false',
            onClick: () => { state.branchFilter = state.branchFilter === bid ? '' : bid; refreshAll(); },
          }, el('span', {}, branchName(bid)), el('small', {}, String(cnt)))
        )
      )
    )
  );

  const PAGE_SIZE = 20;
  const totalPages = Math.max(1, Math.ceil(items.length / PAGE_SIZE));
  const curPage = Math.min(Math.max(1, state.catalogPage || 1), totalPages);
  const startIdx = (curPage - 1) * PAGE_SIZE;
  const pageItems = items.slice(startIdx, startIdx + PAGE_SIZE);
  const rangeText = items.length ? `${startIdx + 1} to ${Math.min(startIdx + PAGE_SIZE, items.length)} of ${items.length}` : '0 titles';

  const listPane = el('section', { class: 'collection', 'data-view': 'catalog', 'aria-label': 'Library catalog results' },
    el('div', { class: 'collection-head' },
      el('h2', { class: 'section-title' }, `Catalog Results`),
      el('span', { class: 'collection-count' }, rangeText)
    ),
    el('div', { id: 'records' },
      pageItems.length
        ? pageItems.map((t) => {
            const avail = (t.copies || []).filter((c) => c.status === 'available').length;
            const totalCopies = (t.copies || []).length;
            const active = selected && selected.id === t.id;
            const branchTags = Array.from(new Set((t.copies || []).map((c) => branchName(c.branch_id)))).slice(0, 2);
            const coverUrl = titleCoverUrl(t);
            const coverNode = el('img', { src: coverUrl, alt: `${t.title} cover`, width: '132', height: '192' });
            const isNonBook = t.format === 'library_of_things' || t.format === 'museum_pass';
            const subtitleText = isNonBook
              ? `${t.author} · ${labelOf(t.format)}`
              : `${t.author} · ${labelOf(t.format)}${t.published_year ? `, ${t.published_year}` : ''}${t.isbn ? ` · ${t.isbn}` : ''}`;
            const renewalText = t.max_renewals === 0
              ? 'No renewals'
              : `up to ${t.max_renewals} ${t.max_renewals === 1 ? 'renewal' : 'renewals'}`;
            return el('article', {
              class: 'record sm-bpl-row',
              'data-record-id': t.id,
              'aria-pressed': active ? 'true' : 'false',
              onClick: () => { state.selectedId = t.id; render(); },
            },
              coverNode,
              el('div', { class: 'sm-bpl-row-meta' },
                el('span', { class: 'record-title' }, t.title),
                el('span', { class: 'record-subtitle' }, subtitleText),
                t.description ? el('p', { class: 'sm-bpl-row-desc' }, t.description) : null,
                el('div', { class: 'tags' },
                  ...(t.subjects || []).slice(0, 3).map((s) => el('span', { class: 'tag' }, s)),
                  ...branchTags.map((bn) => el('span', { class: 'tag' }, bn))
                ),
                active ? el('div', { class: 'row-bottom' },
                  el('small', { class: 'muted' }, `Loan period: ${t.loan_days} ${t.loan_days === 1 ? 'day' : 'days'} (${renewalText}) · ${avail} of ${totalCopies} ${totalCopies === 1 ? 'copy' : 'copies'} available`)
                ) : null
              ),
              el('div', { class: 'sm-bpl-row-actions' },
                el('span', { class: 'tag' }, avail > 0 ? `${avail} available now` : `Waitlist · ${t.queued_patrons || 0} ${(t.queued_patrons || 0) === 1 ? 'hold' : 'holds'}`),
                el('button', {
                  type: 'button',
                  class: 'primary',
                  'data-action': 'row-place-hold',
                  'data-title-id': t.id,
                  onClick: (ev) => { ev.stopPropagation(); openPlaceHoldDialog(t); },
                }, 'Place Hold')
              )
            );
          })
        : el('div', { class: 'empty', 'data-empty': 'catalog' },
            el('h3', {}, 'No matching titles found'),
            el('p', {}, 'Try clearing the search query or facet filters.')
          )
    ),
    totalPages > 1
      ? el('div', { class: 'sm-pager', 'aria-label': 'Catalog pagination' },
          el('button', {
            type: 'button',
            disabled: curPage <= 1,
            onClick: () => { state.catalogPage = curPage - 1; render(); window.scrollTo(0, 0); },
          }, 'Previous'),
          el('span', {}, `Page ${curPage} of ${totalPages} (${rangeText})`),
          el('button', {
            type: 'button',
            disabled: curPage >= totalPages,
            onClick: () => { state.catalogPage = curPage + 1; render(); window.scrollTo(0, 0); },
          }, 'Next')
        )
      : null
  );

  return el('div', { class: 'sm-catalog-layout' }, filterSidebar, listPane);
}

function renderBorrowingView() {
  const allLoans = filterByCard(state.loans);
  const allHolds = filterByCard(state.holds);

  const currentLoans = allLoans
    .filter((l) => effectiveStatus(l) !== 'returned')
    .sort((a, b) => Date.parse(a.due_at) - Date.parse(b.due_at));
  const historyLoans = allLoans
    .filter((l) => effectiveStatus(l) === 'returned')
    .sort((a, b) => Date.parse(b.returned_at || b.checked_out_at) - Date.parse(a.returned_at || a.checked_out_at));

  const currentHolds = allHolds
    .filter((h) => ['ready_for_pickup', 'queued', 'suspended'].includes(effectiveStatus(h)))
    .sort((a, b) => {
      const sa = effectiveStatus(a);
      const sb = effectiveStatus(b);
      if (sa === 'ready_for_pickup' && sb !== 'ready_for_pickup') return -1;
      if (sb === 'ready_for_pickup' && sa !== 'ready_for_pickup') return 1;
      return Date.parse(a.placed_at) - Date.parse(b.placed_at);
    });
  const historyHolds = allHolds
    .filter((h) => ['checked_out', 'expired', 'cancelled'].includes(effectiveStatus(h)))
    .sort((a, b) => Date.parse(b.placed_at) - Date.parse(a.placed_at));

  const readyCount = currentHolds.filter((h) => effectiveStatus(h) === 'ready_for_pickup').length;
  const dueSoonCount = currentLoans.filter((l) => Date.parse(l.due_at) - Date.parse(state.virtualNow) <= 4 * 86400000).length;

  const currentItems = [
    ...currentHolds.map((h) => ({ kind: 'hold', id: `h:${h.id}`, data: h })),
    ...currentLoans.map((l) => ({ kind: 'loan', id: `l:${l.id}`, data: l })),
  ];
  const historyItems = [
    ...historyLoans.map((l) => ({ kind: 'loan', id: `l:${l.id}`, data: l })),
    ...historyHolds.map((h) => ({ kind: 'hold', id: `h:${h.id}`, data: h })),
  ];

  const visibleItems = state.borrowingSubtab === 'current' ? currentItems : historyItems;
  const selected = visibleItems.find((x) => x.id === state.selectedId) || visibleItems[0] || null;
  if (selected && state.selectedId !== selected.id) state.selectedId = selected.id;

  const listPane = el('section', { class: 'collection', 'data-view': 'borrowing', 'aria-label': 'My Borrowing' },
    el('div', { class: 'collection-head' },
      el('h2', { class: 'section-title' }, 'My Borrowing'),
      el('span', { class: 'collection-count' }, `${currentLoans.length} out · ${currentHolds.length} holds`)
    ),
    el('div', { class: 'detail-actions' },
      el('div', { class: 'actions' },
        el('button', {
          type: 'button',
          class: state.borrowingSubtab === 'current' ? 'primary' : '',
          id: 'borrowing-current-btn',
          onClick: () => { state.borrowingSubtab = 'current'; state.selectedId = null; render(); },
        }, `Current (${currentItems.length})`),
        el('button', {
          type: 'button',
          class: state.borrowingSubtab === 'history' ? 'primary' : '',
          id: 'borrowing-history-btn',
          onClick: () => { state.borrowingSubtab = 'history'; state.selectedId = null; render(); },
        }, `History (${historyItems.length})`),
        el('span', { class: 'tag' }, `${dueSoonCount} due soon`),
        el('span', { class: 'tag' }, `${readyCount} ready for pickup`)
      )
    ),
    el('div', { id: 'records' },
      visibleItems.length
        ? visibleItems.map((item) => {
            const active = selected && selected.id === item.id;
            if (item.kind === 'hold') {
              const h = item.data;
              const hStatus = effectiveStatus(h);
              const dateLabel = hStatus === 'ready_for_pickup' && h.pickup_expires_at
                ? `Pick up by ${formatDate(h.pickup_expires_at)}`
                : `Placed ${formatDate(h.placed_at)}`;
              return el('button', {
                class: 'record sm-borrowing-row',
                type: 'button',
                'data-record-id': h.id,
                'aria-pressed': active ? 'true' : 'false',
                onClick: () => { state.selectedId = item.id; render(); },
              },
                el('img', {
                  class: 'sm-borrowing-thumb',
                  src: titleCoverUrl({ id: h.title_id }),
                  alt: `${h.title_name || h.title_id} cover`,
                  width: '54',
                  height: '78',
                }),
                el('div', { class: 'sm-borrowing-body' },
                  el('div', { class: 'row-top' },
                    el('strong', {}, `Hold · ${cardName(h.card_id)}`),
                    el('time', {}, dateLabel)
                  ),
                  el('span', { class: 'record-title' }, h.title_name || h.title_id),
                  el('span', { class: 'record-subtitle' }, branchName(h.pickup_branch_id)),
                  el('div', { class: 'row-bottom' },
                    el('span', { class: 'tag' }, labelOf(hStatus)),
                    hStatus === 'queued' ? el('span', { class: 'tag' }, `Queue #${h.queue_position}`) : null
                  )
                )
              );
            }
            const l = item.data;
            const lStatus = effectiveStatus(l);
            const dateLabel = lStatus === 'returned' ? `Returned ${formatDate(l.returned_at)}` : `Due ${formatDate(l.due_at)}`;
            return el('button', {
              class: 'record sm-borrowing-row',
              type: 'button',
              'data-record-id': l.id,
              'aria-pressed': active ? 'true' : 'false',
              onClick: () => { state.selectedId = item.id; render(); },
            },
              el('img', {
                class: 'sm-borrowing-thumb',
                src: titleCoverUrl({ id: l.title_id }),
                alt: `${l.title_name || l.title_id} cover`,
                width: '54',
                height: '78',
              }),
              el('div', { class: 'sm-borrowing-body' },
                el('div', { class: 'row-top' },
                  el('strong', {}, `Loan · ${cardName(l.card_id)}`),
                  el('time', {}, dateLabel)
                ),
                el('span', { class: 'record-title' }, l.title_name || l.title_id),
                el('span', { class: 'record-subtitle' }, branchName(l.branch_id)),
                el('div', { class: 'row-bottom' },
                  el('span', { class: 'tag' }, labelOf(lStatus)),
                  el('span', { class: 'tag' }, `Renewals: ${l.renewals_used}`)
                )
              )
            );
          })
        : el('div', { class: 'empty', 'data-empty': 'borrowing' },
            el('h3', {}, 'No borrowing records here'),
            el('p', {}, 'Switch cardholder filter or browse the catalog to borrow or place a hold.')
          )
    )
  );

  let detailPane;
  if (!selected) {
    detailPane = el('section', { class: 'detail' }, el('div', { class: 'empty' }, el('h3', {}, 'Select a loan or hold')));
  } else if (selected.kind === 'hold') {
    const h = selected.data;
    const hStatus = effectiveStatus(h);
    const actions = [];
    if (hStatus === 'queued') {
      actions.push(el('button', { type: 'button', id: 'pause-hold-btn', onClick: () => openPauseHoldDialog(h) }, 'Pause Hold'));
      actions.push(el('button', { type: 'button', id: 'change-branch-btn', onClick: () => openChangeBranchDialog(h) }, 'Change Pickup Branch'));
    }
    if (hStatus === 'suspended') {
      actions.push(el('button', {
        type: 'button',
        class: 'primary',
        id: 'resume-hold-btn',
        onClick: () => performWrite(`resume-${h.id}`, 'shelfmark-library.hold.resume', { hold_id: h.id }, () => `Hold on "${h.title_name || h.title_id}" resumed in queue.`),
      }, 'Resume Hold'));
    }
    if (['queued', 'suspended', 'ready_for_pickup'].includes(hStatus)) {
      actions.push(el('button', { type: 'button', id: 'cancel-hold-btn', onClick: () => openCancelHoldDialog(h) }, 'Cancel Hold'));
    }
    detailPane = el('section', { class: 'detail', 'aria-label': 'Hold details' },
      el('div', { class: 'detail-actions' }, el('div', { class: 'actions' }, ...actions)),
      el('article', {},
        el('div', { class: 'sm-detail-hero' },
          el('img', {
            class: 'sm-detail-cover',
            src: titleCoverUrl({ id: h.title_id }),
            alt: `${h.title_name || h.title_id} cover`,
            width: '96',
            height: '140',
          }),
          el('div', { class: 'sm-detail-head' },
            el('span', { class: 'kicker' }, `Hold Request · ${cardName(h.card_id)}`),
            el('h2', {}, h.title_name || h.title_id),
            el('div', { class: 'tags' },
              el('span', { class: 'tag' }, labelOf(hStatus)),
              el('span', { class: 'tag' }, branchName(h.pickup_branch_id))
            )
          )
        ),
        metaRow('Cardholder', cardName(h.card_id)),
        metaRow('Pickup Branch', branchName(h.pickup_branch_id)),
        metaRow('Placed On', formatDate(h.placed_at)),
        h.ready_at ? metaRow('Ready Since', formatDate(h.ready_at)) : null,
        h.pickup_expires_at ? metaRow('Pickup Deadline', formatDateTime(h.pickup_expires_at)) : null,
        hStatus === 'suspended' && h.resume_at ? metaRow('Scheduled Resume', formatDate(h.resume_at)) : null
      )
    );
  } else {
    const l = selected.data;
    const lStatus = effectiveStatus(l);
    const titleObj = state.allTitlesUnfiltered.find((t) => t.id === l.title_id);
    const maxRen = titleObj ? titleObj.max_renewals : 2;
    const waiting = titleObj ? titleObj.queued_patrons : 0;
    const isReturned = lStatus === 'returned';
    const actions = [];
    if (!isReturned) {
      actions.push(el('button', {
        type: 'button',
        class: 'primary',
        id: 'renew-loan-btn',
        disabled: l.renewals_used >= maxRen,
        onClick: () => performWrite(
          `renew-${l.id}`,
          'shelfmark-library.loan.renew',
          { loan_id: l.id },
          (res) => `Loan renewed. New due date: ${formatDate((res.loan && res.loan.due_at) || res.due_at)}.`
        ),
      }, l.renewals_used >= maxRen ? 'Max Renewals Reached' : 'Renew Loan'));
    }
    detailPane = el('section', { class: 'detail', 'aria-label': 'Loan details' },
      el('div', { class: 'detail-actions' }, el('div', { class: 'actions' }, ...actions)),
      el('article', {},
        el('div', { class: 'sm-detail-hero' },
          el('img', {
            class: 'sm-detail-cover',
            src: titleCoverUrl({ id: l.title_id }),
            alt: `${l.title_name || l.title_id} cover`,
            width: '96',
            height: '140',
          }),
          el('div', { class: 'sm-detail-head' },
            el('span', { class: 'kicker' }, `Loan · ${cardName(l.card_id)}`),
            el('h2', {}, l.title_name || l.title_id),
            el('div', { class: 'tags' },
              el('span', { class: 'tag' }, labelOf(lStatus)),
              el('span', { class: 'tag' }, `Renewals ${l.renewals_used}/${maxRen}`)
            )
          )
        ),
        metaRow('Cardholder', cardName(l.card_id)),
        metaRow('Checkout Branch', branchName(l.branch_id)),
        metaRow('Checked Out', formatDate(l.checked_out_at)),
        metaRow('Due Date', formatDate(l.due_at)),
        l.returned_at ? metaRow('Returned On', formatDate(l.returned_at)) : null,
        !isReturned && waiting > 0 ? metaRow('Hold Queue', `${waiting} ${waiting === 1 ? 'patron' : 'patrons'} waiting (blocks renewal)`) : null,
        l.note ? metaRow('Notes', l.note) : null
      )
    );
  }
  return el('div', { class: 'workspace' }, listPane, detailPane);
}

function renderFinesView() {
  const allFines = filterByCard(state.fines);
  const openFines = allFines.filter((f) => ['open', 'disputed'].includes(f.status));
  const historyFines = allFines.filter((f) => ['paid', 'waived'].includes(f.status));
  const visible = state.finesSubtab === 'open' ? openFines : historyFines;
  const selected = visible.find((f) => f.id === state.selectedId) || visible[0] || null;
  if (selected && state.selectedId !== selected.id) state.selectedId = selected.id;

  const openTotal = openFines.reduce((s, f) => s + f.amount_cents, 0);

  const listPane = el('section', { class: 'collection', 'data-view': 'fines', 'aria-label': 'Fines and fees' },
    el('div', { class: 'collection-head' },
      el('h2', { class: 'section-title' }, 'Fines & Fees'),
      el('span', { class: 'collection-count' }, money(openTotal))
    ),
    el('div', { class: 'detail-actions' },
      el('div', { class: 'actions' },
        el('button', {
          type: 'button',
          class: state.finesSubtab === 'open' ? 'primary' : '',
          onClick: () => { state.finesSubtab = 'open'; state.selectedId = null; render(); },
        }, `Unpaid & Disputed (${openFines.length})`),
        el('button', {
          type: 'button',
          class: state.finesSubtab === 'history' ? 'primary' : '',
          onClick: () => { state.finesSubtab = 'history'; state.selectedId = null; render(); },
        }, `Paid & Waived (${historyFines.length})`)
      )
    ),
    el('div', { id: 'records' },
        ...visible.map((f) => {
            const active = selected && selected.id === f.id;
            return el('button', {
              class: 'record',
              type: 'button',
              'data-record-id': f.id,
              'aria-pressed': active ? 'true' : 'false',
              onClick: () => { state.selectedId = f.id; render(); },
            },
              el('div', { class: 'row-top' },
                el('strong', {}, cardName(f.card_id)),
                el('time', {}, money(f.amount_cents))
              ),
              el('span', { class: 'record-title' }, labelOf(f.reason)),
              el('span', { class: 'record-subtitle' }, `Assessed ${formatDate(f.assessed_at)}${f.payment_receipt_id ? ' · Payment confirmed' : ''}`),
              el('div', { class: 'row-bottom' },
                el('span', { class: 'tag' }, labelOf(f.status))
              )
            );
          }),
        ...(visible.length === 0 ? [el('div', { class: 'empty', 'data-empty': 'fines' }, el('h3', {}, 'No fines in this view'))] : []),
        ...[
          ['Overdue & Equipment Schedule', 'Overdue books accrue $0.25 per day and Library of Things kits accrue $0.50 per day. Balances can be paid online or appealed if an item was returned on time.', 'Policy'],
          ['Lost or Damaged Replacement Fee', 'Unreturned items are billed at replacement cost; fees are waived if the item is returned intact or an appeal is approved.', 'Schedule'],
          ['Card Blocking Threshold', 'Borrowing privileges pause at $10.00+ unpaid balance and resume immediately upon payment or waiver.', 'Standing'],
        ].map(([title, desc, badge]) =>
          el('div', { class: 'record', 'data-policy-row': 'true' },
            el('div', { class: 'row-top' },
              el('strong', {}, title),
              el('span', { class: 'tag' }, badge)
            ),
            el('span', { class: 'record-subtitle' }, desc)
          )
        )
    )
  );

  let detailPane;
  if (!selected) {
    detailPane = el('section', { class: 'detail' }, el('div', { class: 'empty' }, el('h3', {}, 'Select a fine record')));
  } else {
    const actions = [];
    if (selected.status === 'open') {
      actions.push(el('button', { type: 'button', class: 'primary', id: 'pay-fine-btn', onClick: () => openPayFineDialog(selected) }, `Pay ${money(selected.amount_cents)}`));
      actions.push(el('button', { type: 'button', id: 'appeal-fine-btn', onClick: () => openAppealFineDialog(selected) }, 'Appeal Fine'));
    }
    detailPane = el('section', { class: 'detail', 'aria-label': 'Fine details' },
      el('div', { class: 'detail-actions' }, el('div', { class: 'actions' }, ...actions)),
      el('article', {},
        el('span', { class: 'kicker' }, `Fine · ${cardName(selected.card_id)}`),
        el('h2', {}, `${money(selected.amount_cents)} — ${labelOf(selected.reason)}`),
        el('div', { class: 'tags' },
          el('span', { class: 'tag' }, labelOf(selected.status)),
          selected.payment_receipt_id ? el('span', { class: 'tag' }, 'Receipt on file') : null
        ),
        metaRow('Cardholder', cardName(selected.card_id)),
        metaRow('Assessed On', formatDate(selected.assessed_at)),
        selected.paid_at ? metaRow('Paid On', formatDate(selected.paid_at)) : null,
        selected.payment_receipt_id ? metaRow('Payment Status', 'Confirmed (receipt on file)') : null,
        selected.dispute_reason ? metaRow('Appeal Reason', formatAppealReason(selected.dispute_reason)) : null,
        selected.dispute_note ? metaRow('Appeal Note', selected.dispute_note) : null,
        selected.decision_note ? metaRow('Staff Decision', selected.decision_note) : null
      )
    );
  }
  return el('div', { class: 'workspace' }, listPane, detailPane);
}

function renderRoomsView() {
  const allBkgs = filterByCard(state.bookings);
  const nowMs = Date.parse(state.virtualNow);
  const upcomingBkgs = allBkgs
    .filter((b) => b.status === 'confirmed' && Date.parse(b.end_at) >= nowMs)
    .sort((a, b) => Date.parse(a.start_at) - Date.parse(b.start_at));
  const pastBkgs = allBkgs
    .filter((b) => !(b.status === 'confirmed' && Date.parse(b.end_at) >= nowMs))
    .sort((a, b) => Date.parse(b.start_at) - Date.parse(a.start_at));

  if (state.roomsSubtab === 'bookings') {
    const selected = [...upcomingBkgs, ...pastBkgs].find((b) => b.id === state.selectedId) || upcomingBkgs[0] || pastBkgs[0] || null;
    if (selected && state.selectedId !== selected.id) state.selectedId = selected.id;

    const listPane = el('section', { class: 'collection', 'data-view': 'rooms-bookings', 'aria-label': 'My room bookings' },
      el('div', { class: 'collection-head' },
        el('h2', { class: 'section-title' }, 'My Bookings'),
        el('span', { class: 'collection-count' }, `${upcomingBkgs.length} upcoming`)
      ),
      el('div', { class: 'detail-actions' },
        el('div', { class: 'actions' },
          el('button', { type: 'button', id: 'rooms-grid-tab-btn', onClick: () => { state.roomsSubtab = 'availability'; state.selectedId = null; render(); } }, 'Slot Availability'),
          el('button', { type: 'button', class: 'primary', id: 'rooms-my-tab-btn' }, `My Bookings (${upcomingBkgs.length})`)
        )
      ),
      el('div', { id: 'records' },
        ...upcomingBkgs.map((b) =>
          el('button', {
            class: 'record',
            type: 'button',
            'data-record-id': b.id,
            'aria-pressed': selected && selected.id === b.id ? 'true' : 'false',
            onClick: () => { state.selectedId = b.id; render(); },
          },
            el('div', { class: 'row-top' },
              el('strong', {}, cardName(b.card_id)),
              el('time', {}, formatDate(b.start_at))
            ),
            el('span', { class: 'record-title' }, roomName(b.room_id)),
            el('span', { class: 'record-subtitle' }, `${formatTimeShort(b.start_at)}–${formatTimeShort(b.end_at)} · ${branchName(b.branch_id)}`),
            el('div', { class: 'row-bottom' }, el('span', { class: 'tag' }, 'Upcoming'), el('span', { class: 'tag' }, b.confirmation_code))
          )
        ),
        pastBkgs.length
          ? el('details', { class: 'more-actions' },
              el('summary', {}, `Past Booking History (${pastBkgs.length})`),
              ...pastBkgs.map((b) =>
                el('button', {
                  class: 'record',
                  type: 'button',
                  'data-record-id': b.id,
                  'aria-pressed': selected && selected.id === b.id ? 'true' : 'false',
                  onClick: () => { state.selectedId = b.id; render(); },
                },
                  el('div', { class: 'row-top' },
                    el('strong', {}, cardName(b.card_id)),
                    el('time', {}, formatDate(b.start_at))
                  ),
                  el('span', { class: 'record-title' }, roomName(b.room_id)),
                  el('div', { class: 'row-bottom' },
                    el('span', { class: 'tag' }, b.status === 'confirmed' ? 'Completed' : labelOf(b.status))
                  )
                )
              )
            )
          : null
      )
    );

    let detailPane;
    if (!selected) {
      detailPane = el('section', { class: 'detail' }, el('div', { class: 'empty' }, el('h3', {}, 'No bookings found')));
    } else {
      const isUpcoming = selected.status === 'confirmed' && Date.parse(selected.end_at) >= nowMs;
      detailPane = el('section', { class: 'detail', 'aria-label': 'Booking details' },
        el('div', { class: 'detail-actions' },
          el('div', { class: 'actions' },
            isUpcoming
              ? el('button', { type: 'button', id: 'cancel-booking-btn', onClick: () => openCancelBookingDialog(selected) }, 'Cancel Reservation')
              : null
          )
        ),
        el('article', {},
          el('span', { class: 'kicker' }, `Confirmation ${selected.confirmation_code}`),
          el('h2', {}, roomName(selected.room_id)),
          el('div', { class: 'tags' },
            el('span', { class: 'tag' }, isUpcoming ? 'Confirmed' : (selected.status === 'confirmed' ? 'Completed' : labelOf(selected.status))),
            el('span', { class: 'tag' }, branchName(selected.branch_id))
          ),
          metaRow('Reserved By', cardName(selected.card_id)),
          metaRow('Date & Time', `${formatDate(selected.start_at)} · ${formatTimeShort(selected.start_at)}–${formatTimeShort(selected.end_at)}`),
          metaRow('Free Cancellation Until', formatDateTime(selected.free_cancel_cutoff_at)),
          selected.purpose && String(selected.purpose).trim() ? metaRow('Purpose', String(selected.purpose).trim()) : null,
          selected.note ? metaRow('Notes', selected.note) : null
        )
      );
    }
    return el('div', { class: 'workspace' }, listPane, detailPane);
  }

  // LibCal-style Space × 30-minute Time Slot availability grid
  const todayKey = bostonDateKey(state.virtualNow);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(state.roomDate || ''))) {
    state.roomDate = addBostonDays(state.virtualNow, 1);
  }
  if (state.roomDate < todayKey) {
    state.roomDate = todayKey;
  }
  const rooms = state.rooms;
  let minOpen = Infinity;
  let maxClose = -Infinity;
  for (const r of rooms) {
    const win = branchHoursForDate(r.branch_hours, state.roomDate);
    if (win) {
      if (win.openMin < minOpen) minOpen = win.openMin;
      if (win.closeMin > maxClose) maxClose = win.closeMin;
    }
  }
  if (!Number.isFinite(minOpen) || !Number.isFinite(maxClose) || maxClose <= minOpen) {
    minOpen = 9 * 60;
    maxClose = 18 * 60;
  }
  const gridSlots = [];
  for (let mins = minOpen; mins < maxClose; mins += 30) {
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    const h12 = h % 12 === 0 ? 12 : h % 12;
    const ampm = h < 12 ? 'am' : 'pm';
    const lbl = m === 0 ? `${h12}${ampm}` : ':30';
    const fullLbl = `${h12}:${String(m).padStart(2, '0')} ${ampm.toUpperCase()}`;
    gridSlots.push([mins, mins + 30, lbl, fullLbl]);
  }

  function shiftRoomDate(deltaDays) {
    const nextDate = addBostonDays(state.roomDate, deltaDays);
    state.roomDate = nextDate < todayKey ? todayKey : nextDate;
    render();
  }
  const dateHeading = (() => {
    const d = new Date(`${state.roomDate}T12:00:00Z`);
    return Number.isNaN(d.getTime())
      ? state.roomDate
      : d.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric', timeZone: BOSTON_TZ });
  })();

  const gridRows = rooms.map((r) => {
    const dayBkgs = state.bookings.filter(
      (b) => b.room_id === r.id && b.status === 'confirmed' && bostonDateKey(b.start_at) === state.roomDate
    );
    const branchWin = branchHoursForDate(r.branch_hours, state.roomDate);
    const closureUntilMs = r.branch_closed_until ? Date.parse(r.branch_closed_until) : NaN;
    let rowHasClosure = false;
    const cells = gridSlots.map(([sMin, eMin, , fullLbl]) => {
      const sh = Math.floor(sMin / 60);
      const sm = sMin % 60;
      const eh = Math.floor(eMin / 60);
      const em = eMin % 60;
      const sMs = Date.parse(bostonIso(state.roomDate, sh, sm));
      const eMs = Date.parse(bostonIso(state.roomDate, eh, em));
      const isBranchClosure = Number.isFinite(closureUntilMs) && sMs < closureUntilMs;
      if (isBranchClosure) {
        rowHasClosure = true;
        const reasonSuffix = r.branch_closure_reason ? ` — ${r.branch_closure_reason}` : '';
        return el('td', {},
          el('button', {
            type: 'button',
            class: 'sm-slot-cell sm-slot-booked',
            disabled: true,
            title: `${r.name} · ${fullLbl} (${branchName(r.branch_id)} closed until ${formatDateTime(r.branch_closed_until)}${reasonSuffix})`,
            'aria-label': `${r.name} ${fullLbl} Closed (${r.branch_closure_reason || 'Branch closure'})`,
          }, '—')
        );
      }
      if (r.kind === 'museum_pass' && sMin >= 17 * 60) {
        return el('td', {}, el('span', { class: 'muted' }, '—'));
      }
      const isClosed = !branchWin || sMin < branchWin.openMin || eMin > branchWin.closeMin;
      if (isClosed) {
        return el('td', {},
          el('button', {
            type: 'button',
            class: 'sm-slot-cell sm-slot-booked',
            disabled: true,
            title: `${r.name} · ${fullLbl} (Branch closed)`,
            'aria-label': `${r.name} ${fullLbl} Closed`,
          }, '—')
        );
      }
      const isSquareBooked = dayBkgs.some((b) => Date.parse(b.start_at) < eMs && Date.parse(b.end_at) > sMs);
      const closeMin = branchWin.closeMin;
      const bookStart = r.kind === 'museum_pass' ? Math.max(branchWin.openMin, sMin < 13 * 60 ? 9 * 60 : 13 * 60) : sMin;
      const bookEnd = r.kind === 'museum_pass' ? Math.min(closeMin, sMin < 13 * 60 ? 13 * 60 : 17 * 60) : Math.min(sMin + 120, closeMin);
      const bookStartMs = Date.parse(bostonIso(state.roomDate, Math.floor(bookStart / 60), bookStart % 60));
      const bookEndMs = Date.parse(bostonIso(state.roomDate, Math.floor(bookEnd / 60), bookEnd % 60));
      const isPast = sMs < nowMs || bookStartMs < nowMs;
      if (isPast) {
        return el('td', {},
          el('button', {
            type: 'button',
            class: 'sm-slot-cell sm-slot-booked',
            disabled: true,
            title: `${r.name} · ${fullLbl} (Past time slot)`,
            'aria-label': `${r.name} ${fullLbl} Past`,
          }, '—')
        );
      }
      const isBlockUnavailable = r.kind === 'museum_pass'
        ? (bookEnd <= bookStart
          || dayBkgs.some((b) => Date.parse(b.start_at) < bookEndMs && Date.parse(b.end_at) > bookStartMs)
          || (Number.isFinite(closureUntilMs) && bookStartMs < closureUntilMs))
        : isSquareBooked;
      const isUnavailable = isSquareBooked || isBlockUnavailable;
      const statusTitle = isSquareBooked
        ? 'Booked'
        : (isBlockUnavailable ? 'Unavailable — pass block already booked' : 'Available — click to reserve');
      const statusAria = isSquareBooked
        ? 'Booked'
        : (isBlockUnavailable ? 'Unavailable' : 'Available');
      return el('td', {},
        el('button', {
          type: 'button',
          class: isUnavailable ? 'sm-slot-cell sm-slot-booked' : 'sm-slot-cell sm-slot-avail',
          disabled: isUnavailable,
          title: `${r.name} · ${fullLbl} (${statusTitle})`,
          'aria-label': `${r.name} ${fullLbl} ${statusAria}`,
          'data-record-id': r.id,
          'data-slot-hour': String(sh),
          onClick: () => openBookSlotDialog(r, state.roomDate, bookStart, bookEnd, dayBkgs, closeMin),
        }, isSquareBooked ? '×' : (isBlockUnavailable ? '—' : ''))
      );
    });
    const closureNote = rowHasClosure
      ? ` · Closed until ${formatDateTime(r.branch_closed_until)}${r.branch_closure_reason ? ` (${r.branch_closure_reason})` : ''}`
      : '';
    return el('tr', { 'data-room-id': r.id },
      el('th', { scope: 'row', class: 'sm-space-col' },
        el('span', { class: 'sm-space-name' }, r.name),
        el('span', { class: 'sm-space-meta' }, `${branchName(r.branch_id)} · ${labelOf(r.kind)} · Cap. ${r.capacity}${closureNote}`)
      ),
      ...cells
    );
  });

  return el('section', { class: 'collection', 'data-view': 'rooms', 'aria-label': 'Study rooms and museum passes availability grid' },
    el('p', { class: 'sm-libcal-breadcrumb' }, 'ShelfMark Public Library / Reserve a Space / Study Rooms & Museum Passes'),
    el('div', { class: 'collection-head' },
      el('h2', { class: 'section-title' }, 'Space Availability'),
      el('span', { class: 'collection-count' }, `${rooms.length} spaces`)
    ),
    el('div', { class: 'detail-actions' },
      el('div', { class: 'actions' },
        el('button', { type: 'button', class: 'primary', id: 'rooms-grid-tab-btn' }, 'Slot Availability'),
        el('button', { type: 'button', id: 'rooms-my-tab-btn', onClick: () => { state.roomsSubtab = 'bookings'; state.selectedId = null; render(); refreshAll(); } }, `My Bookings (${upcomingBkgs.length})`)
      )
    ),
    el('div', { class: 'sm-libcal-rules' },
      'Study rooms may be reserved in 30-minute increments for up to 3 hours per booking (4 hours per household per day). Free cancellation is available up to 4 hours before start for study rooms and 12 hours for museum passes.'
    ),
    el('div', { class: 'sm-libcal-controls' },
      el('label', { class: 'field' },
        el('span', {}, 'Location'),
        el('select', {
          id: 'room-branch-select',
          value: state.roomBranchFilter,
          onChange: (e) => { state.roomBranchFilter = e.target.value; refreshAll(); },
        },
          el('option', { value: '' }, 'All Locations'),
          ...Object.entries(BRANCH_NAMES).map(([bid, bname]) => el('option', { value: bid }, bname))
        )
      ),
      el('label', { class: 'field' },
        el('span', {}, 'Category'),
        el('select', {
          id: 'room-kind-select',
          value: state.roomKindFilter,
          onChange: (e) => { state.roomKindFilter = e.target.value; refreshAll(); },
        },
          el('option', { value: '' }, 'All Spaces & Passes'),
          el('option', { value: 'study_room' }, 'Study Rooms'),
          el('option', { value: 'museum_pass' }, 'Museum Passes')
        )
      ),
      el('label', { class: 'field' },
        el('span', {}, 'Go To Date'),
        el('input', {
          type: 'date',
          id: 'room-date-input',
          min: todayKey,
          value: state.roomDate,
          onChange: (e) => {
            const val = String(e.target.value || '').trim();
            if (/^\d{4}-\d{2}-\d{2}$/.test(val)) {
              state.roomDate = val < todayKey ? todayKey : val;
            }
            e.target.value = state.roomDate;
            render();
          },
        })
      )
    ),
    el('div', { class: 'sm-libcal-datebar' },
      el('div', { class: 'sm-libcal-datebar-left' },
        el('button', { type: 'button', disabled: state.roomDate <= todayKey, onClick: () => shiftRoomDate(-1) }, '‹ Prev'),
        el('button', { type: 'button', onClick: () => { state.roomDate = addBostonDays(state.virtualNow, 1); render(); } }, 'Tomorrow'),
        el('button', { type: 'button', onClick: () => shiftRoomDate(1) }, 'Next ›')
      ),
      el('h3', {}, dateHeading)
    ),
    rooms.length
      ? el('div', { class: 'sm-libcal-grid-wrap' },
          el('table', { class: 'sm-libcal-grid', id: 'room-slot-bar' },
            el('thead', {},
              el('tr', {},
                el('th', { class: 'sm-space-col' }, 'Space'),
                ...gridSlots.map(([, , lbl]) => el('th', {}, lbl))
              )
            ),
            el('tbody', {}, ...gridRows)
          )
        )
      : el('div', { class: 'empty', 'data-empty': 'rooms' },
          el('h3', {}, 'No matching spaces found'),
          el('p', {}, 'Try choosing a different location or category.')
        ),
    el('div', { class: 'sm-libcal-legend' },
      el('span', {}, el('span', { class: 'sm-legend-swatch sm-legend-avail' }), 'Available (30-min square — click to reserve)'),
      el('span', {}, el('span', { class: 'sm-legend-swatch sm-legend-booked' }), 'Booked / Unavailable')
    )
  );
}

function renderNotFoundView() {
  return el('section', { class: 'sm-not-found', 'data-view': 'not-found' },
    el('h2', {}, 'Page Not Found'),
    el('p', {}, 'The library page address you entered does not exist.'),
    el('button', { type: 'button', class: 'primary', onClick: () => navigateTab('catalog') }, 'Return to Catalog')
  );
}

function render() {
  const root = document.getElementById('app');
  const activeLoansCount = filterByCard(state.loans).filter((l) => effectiveStatus(l) !== 'returned').length;
  const activeHoldsCount = filterByCard(state.holds).filter((h) => ['ready_for_pickup', 'queued', 'suspended'].includes(effectiveStatus(h))).length;
  const openFinesCount = filterByCard(state.fines).filter((f) => ['open', 'disputed'].includes(f.status)).length;

  const navItems = [
    { id: 'catalog', label: 'Catalog', count: state.titles.length },
    { id: 'borrowing', label: 'Borrowing', count: activeLoansCount + activeHoldsCount },
    { id: 'fines', label: 'Fines', count: openFinesCount },
    { id: 'rooms', label: 'Rooms', count: state.rooms.length },
  ];

  root.replaceChildren(
    el('div', { class: 'app-shell' },
      el('header', { class: 'sm-header' },
        el('div', { class: 'sm-header-top' },
          el('div', { class: 'sm-brand' },
            el('span', { class: 'sm-brand-mark', 'aria-hidden': 'true' }, 'S'),
            el('span', {}, 'ShelfMark Public Library')
          ),
          el('div', { class: 'sm-search-right' },
            el('select', {
              id: 'cardholder-filter',
              'aria-label': 'Filter by family cardholder',
              value: state.cardFilter,
              onChange: (e) => { state.cardFilter = e.target.value; state.selectedId = null; render(); },
            },
              el('option', { value: '' }, 'All Family Cards (Lin Household)'),
              ...state.cards.map((c) =>
                el('option', { value: c.id }, `${c.holder_name}${c.card_status === 'blocked_fines' ? ' (Blocked)' : ''}`)
              )
            ),
            el('button', { type: 'button', id: 'refresh-btn', onClick: refreshAll }, 'Refresh')
          )
        ),
        el('div', { class: 'sm-nav-band' },
          el('div', { class: 'sm-nav-inner' },
            el('nav', { class: 'sm-nav', 'aria-label': 'ShelfMark views' },
              ...navItems.map((n) =>
                el('button', {
                  type: 'button',
                  'data-tab': n.id,
                  'aria-current': state.tab === n.id ? 'page' : null,
                  onClick: () => navigateTab(n.id),
                },
                  el('span', {}, n.label),
                  el('small', {}, String(n.count))
                )
              )
            )
          )
        ),
        el('div', { class: 'sm-search-band' },
          el('div', { class: 'sm-search-strip' },
            el('div', { class: 'sm-search-left' },
              el('input', {
                type: 'search',
                id: 'catalog-search-input',
                placeholder: 'Search books, authors, ISBN, or subjects…',
                value: state.query,
                onInput: (e) => { state.query = e.target.value; },
                onKeydown: (e) => { if (e.key === 'Enter') { navigateTab('catalog'); refreshAll(); } },
              }),
              el('button', {
                type: 'button',
                class: 'primary',
                id: 'catalog-search-btn',
                onClick: () => { navigateTab('catalog'); refreshAll(); },
              }, 'Search')
            )
          )
        )
      ),
      el('main', { class: state.tab === 'catalog' ? 'sm-main sm-main-catalog' : 'sm-main' },
        el('div', { id: 'status', role: state.noticeError ? 'alert' : 'status', 'data-error': state.noticeError ? 'true' : 'false' },
          state.notice || `${activeLoansCount} checked out · ${activeHoldsCount} active ${activeHoldsCount === 1 ? 'hold' : 'holds'} · ${openFinesCount} open ${openFinesCount === 1 ? 'fine' : 'fines'}`
        ),
        state.tab === 'catalog' ? renderCatalogView()
          : state.tab === 'borrowing' ? renderBorrowingView()
          : state.tab === 'fines' ? renderFinesView()
          : state.tab === 'rooms' ? renderRoomsView()
          : renderNotFoundView()
      ),
      el('footer', { class: 'sm-footer' },
        el('div', { class: 'sm-footer-inner' },
          'ShelfMark Public Library · Central Library in Copley Square · West End Branch · Brighton Branch · East Boston Branch'
        )
      )
    )
  );
}

const initialTab = tabFromHash();
if (initialTab) state.tab = initialTab;
authenticate().then(() => {
  const afterAuthTab = tabFromHash();
  if (afterAuthTab) state.tab = afterAuthTab;
  else if (!location.hash) history.replaceState(null, '', '#/catalog');
  return refreshAll();
}).catch((e) => {
  document.getElementById('app').textContent = e.message;
});
