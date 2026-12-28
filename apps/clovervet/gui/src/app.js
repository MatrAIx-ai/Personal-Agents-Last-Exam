// CloverVet 4-view interactive Pet-Owner & Pet-Travel Web GUI backed exclusively by Agent MCP tools via /api/call.
// Uses constructable CSSStyleSheet (adoptedStyleSheets, CSP style-src 'self' compliant) with zero inline styles/scripts.

function installCloverVetStyles() {
  if (typeof CSSStyleSheet === 'undefined' || !('adoptedStyleSheets' in document)) return;
  const sheet = new CSSStyleSheet();
  sheet.replaceSync(`
    :root {
      --cv-bg: #ffffff;
      --cv-surface: #f5f7f6;
      --cv-bar: #13442b;
      --cv-bar-dark: #0d311f;
      --cv-border: #d8e0dc;
      --cv-ink: #212529;
      --cv-muted: #52605a;
      --cv-primary: #1b5e3c;
      --cv-primary-dark: #13442b;
      --cv-accent-bg: #e8f4ed;
      --cv-danger: #9b1c1c;
      --cv-danger-bg: #fde8e8;
      --cv-warn-bg: #fef6e4;
      --cv-warn-ink: #7a4c08;
    }
    html, body {
      margin: 0;
      padding: 0;
      background: var(--cv-bg);
      color: var(--cv-ink);
      font-family: "DejaVu Sans", "Liberation Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
      font-size: 16px;
      line-height: 1.5;
    }
    .app-shell {
      display: flex;
      flex-direction: column;
      min-height: 100vh;
      background: var(--cv-bg);
    }
    .cv-header {
      width: 100%;
      background: #ffffff;
      color: var(--cv-ink);
      min-height: 98px;
      display: flex;
      flex-direction: column;
      justify-content: center;
    }
    .cv-header-inner,
    .cv-main,
    .cv-footer-inner {
      width: 100%;
      max-width: 1180px;
      margin: 0 auto;
      padding-left: 20px;
      padding-right: 20px;
      box-sizing: border-box;
    }
    .cv-header-top {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 14px;
      padding: 6px 0 3px 0;
    }
    .cv-brand-left {
      display: flex;
      align-items: center;
      gap: 10px;
    }
    .cv-brand-mark {
      width: 38px;
      height: 38px;
      border-radius: 8px;
      background: var(--cv-primary);
      color: #ffffff;
      font-weight: 800;
      font-size: 17px;
      display: flex;
      align-items: center;
      justify-content: center;
      flex: 0 0 auto;
      letter-spacing: -0.02em;
    }
    .cv-brand-title {
      font-size: 20px;
      font-weight: 700;
      color: var(--cv-bar);
      line-height: 1.15;
    }
    .cv-brand-sub {
      font-size: 12px;
      color: var(--cv-muted);
    }
    .cv-search-controls {
      display: flex;
      align-items: center;
      gap: 8px;
      flex-wrap: wrap;
      justify-content: flex-end;
    }
    .cv-search-controls input[type="search"] {
      width: 240px;
      max-width: 100%;
      padding: 7px 12px;
      border: 1px solid #c5d1cb;
      border-radius: 999px;
      font-size: 13px;
      color: var(--cv-ink);
      background: var(--cv-surface);
    }
    .cv-header-btn {
      background: #ffffff;
      color: var(--cv-bar);
      border: 1px solid #c5d1cb;
      border-radius: 999px;
      padding: 6px 12px;
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
    }
    .cv-header-btn:hover {
      background: var(--cv-accent-bg);
      border-color: var(--cv-primary);
    }
    .cv-nav-inner {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      padding: 4px 0 8px 0;
      border-bottom: 1px solid #e6ece9;
      flex-wrap: wrap;
    }
    .cv-nav-links {
      display: flex;
      align-items: center;
      gap: 6px;
      flex-wrap: wrap;
    }
    .cv-nav-links button {
      background: transparent;
      border: 1px solid transparent;
      border-radius: 999px;
      padding: 7px 14px;
      font-size: 14px;
      font-weight: 600;
      color: var(--cv-ink);
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      gap: 6px;
    }
    .cv-nav-links button:hover {
      background: var(--cv-surface);
      color: var(--cv-bar);
    }
    .cv-nav-links button[aria-current="page"] {
      background: var(--cv-primary);
      color: #ffffff;
      border-color: var(--cv-primary);
    }
    .cv-nav-links button small {
      background: var(--cv-surface);
      color: var(--cv-muted);
      border-radius: 999px;
      padding: 1px 7px;
      font-size: 11px;
      font-weight: 700;
    }
    .cv-nav-links button[aria-current="page"] small {
      background: rgba(255, 255, 255, 0.22);
      color: #ffffff;
    }
    .cv-account-pill {
      font-size: 12px;
      color: var(--cv-muted);
      font-weight: 600;
    }
    .cv-main {
      flex: 1 1 auto;
      padding-top: 24px;
      padding-bottom: 44px;
    }
    .cv-page-head {
      margin-bottom: 16px;
    }
    .cv-page-head h1 {
      margin: 0 0 6px 0;
      font-size: 34px;
      line-height: 1.18;
      font-weight: 700;
      color: var(--cv-ink);
    }
    .cv-page-head p {
      margin: 0;
      color: var(--cv-muted);
      font-size: 15px;
    }
    #status {
      margin: 0 0 18px 0;
      padding: 10px 14px;
      border-radius: 6px;
      background: var(--cv-accent-bg);
      color: var(--cv-primary-dark);
      border: 1px solid #c5dfd0;
      font-size: 14px;
      font-weight: 500;
    }
    #status.cv-status-empty {
      display: none;
    }
    #status[data-error="true"] {
      background: var(--cv-danger-bg);
      color: var(--cv-danger);
      border-color: #f3b8b8;
    }
    .cv-pet-picker,
    .cv-pill-row {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
    }
    .cv-pet-pill {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      padding: 6px 12px 6px 8px;
      border-radius: 999px;
      border: 1px solid var(--cv-border);
      background: #ffffff;
      color: var(--cv-ink);
      font-size: 13px;
      font-weight: 600;
      cursor: pointer;
    }
    .cv-pet-pill:hover {
      border-color: var(--cv-primary);
      background: #f6fbf8;
    }
    .cv-pet-pill[aria-pressed="true"] {
      border-color: var(--cv-primary);
      background: var(--cv-accent-bg);
      color: var(--cv-primary-dark);
      box-shadow: 0 0 0 1px var(--cv-primary);
    }
    .cv-pet-pill small {
      font-weight: 500;
      color: var(--cv-muted);
      font-size: 12px;
    }
    .cv-choice-pill {
      display: inline-flex;
      align-items: center;
      padding: 7px 14px;
      border-radius: 999px;
      border: 1px solid var(--cv-border);
      background: #ffffff;
      color: var(--cv-ink);
      font-size: 13px;
      font-weight: 600;
      cursor: pointer;
    }
    .cv-choice-pill:hover {
      border-color: var(--cv-primary);
      background: #f6fbf8;
    }
    .cv-choice-pill[aria-pressed="true"] {
      border-color: var(--cv-primary);
      background: var(--cv-primary);
      color: #ffffff;
    }
    .cv-select-wrap {
      position: relative;
      width: 100%;
    }
    .cv-select-btn {
      width: 100%;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      padding: 10px 14px;
      border-radius: 10px;
      border: 1px solid #b8c5be;
      background: #ffffff;
      color: var(--cv-ink);
      font-size: 14px;
      font-weight: 500;
      text-align: left;
      cursor: pointer;
      box-sizing: border-box;
    }
    .cv-select-btn:hover,
    .cv-select-btn[aria-expanded="true"] {
      border-color: var(--cv-primary);
      box-shadow: 0 0 0 2px rgba(27, 94, 60, 0.14);
    }
    .cv-select-label {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .cv-select-caret {
      flex: 0 0 auto;
      font-size: 11px;
      color: var(--cv-muted);
    }
    .cv-select-menu {
      position: absolute;
      top: calc(100% + 4px);
      left: 0;
      right: 0;
      z-index: 40;
      background: #ffffff;
      border: 1px solid var(--cv-border);
      border-radius: 10px;
      box-shadow: 0 10px 26px rgba(13, 49, 31, 0.14);
      max-height: 260px;
      overflow-y: auto;
      padding: 4px;
    }
    .cv-select-opt {
      width: 100%;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      padding: 8px 10px;
      border: 0;
      border-radius: 6px;
      background: transparent;
      color: var(--cv-ink);
      font-size: 13px;
      text-align: left;
      cursor: pointer;
    }
    .cv-select-opt:hover {
      background: var(--cv-surface);
    }
    .cv-select-opt[aria-selected="true"] {
      background: var(--cv-accent-bg);
      color: var(--cv-primary-dark);
      font-weight: 600;
    }
    button {
      font-family: inherit;
      font-size: 14px;
      padding: 8px 14px;
      border-radius: 6px;
      border: 1px solid #b8c5be;
      background: #ffffff;
      color: var(--cv-ink);
      cursor: pointer;
    }
    button.primary,
    .actions button.primary,
    .detail-actions button.primary {
      background: var(--cv-primary);
      color: #ffffff;
      border-color: var(--cv-primary-dark);
      font-weight: 600;
    }
    button.primary:hover,
    .actions button.primary:hover,
    .detail-actions button.primary:hover {
      background: var(--cv-primary-dark);
      color: #ffffff;
    }
    button[aria-pressed="true"] {
      border-color: var(--cv-primary);
      background: var(--cv-accent-bg);
      color: var(--cv-primary-dark);
      font-weight: 600;
    }
    .actions {
      display: flex;
      align-items: center;
      gap: 8px;
      flex-wrap: wrap;
    }
    .tags, .row-bottom {
      display: flex;
      gap: 6px;
      flex-wrap: wrap;
      margin: 6px 0;
    }
    .tag {
      display: inline-block;
      padding: 2px 9px;
      border-radius: 999px;
      background: var(--cv-accent-bg);
      color: var(--cv-primary-dark);
      font-size: 12px;
      font-weight: 600;
    }
    .tag.warn {
      background: var(--cv-warn-bg);
      color: var(--cv-warn-ink);
    }
    .tag.danger {
      background: var(--cv-danger-bg);
      color: var(--cv-danger);
    }
    .kicker {
      display: block;
      font-size: 12px;
      font-weight: 700;
      color: var(--cv-primary);
      text-transform: uppercase;
      letter-spacing: 0.04em;
      margin-bottom: 3px;
    }
    .cv-photo-figure {
      margin: 0;
      display: flex;
      flex-direction: column;
      gap: 4px;
    }
    .cv-photo-credit {
      font-size: 11px;
      color: var(--cv-muted);
      line-height: 1.3;
    }
    .cv-pet-banner {
      display: flex;
      align-items: flex-start;
      gap: 16px;
      margin-bottom: 12px;
    }
    .cv-pet-portrait {
      width: 96px;
      height: 96px;
      border-radius: 12px;
      object-fit: cover;
      border: 2px solid var(--cv-border);
      flex: 0 0 auto;
      background: var(--cv-accent-bg);
    }
    .cv-pet-avatar-sm {
      width: 44px;
      height: 44px;
      border-radius: 50%;
      object-fit: cover;
      border: 2px solid var(--cv-border);
      flex: 0 0 auto;
    }
    .cv-pet-avatar-xs {
      width: 30px;
      height: 30px;
      border-radius: 50%;
      object-fit: cover;
      border: 1px solid var(--cv-border);
      flex: 0 0 auto;
      vertical-align: middle;
    }
    .cv-vitals-strip {
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: 10px;
      margin: 14px 0 18px 0;
    }
    .cv-vital-box {
      background: var(--cv-surface);
      border: 1px solid var(--cv-border);
      border-radius: 8px;
      padding: 10px 12px;
    }
    .cv-vital-label {
      font-size: 11px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      color: var(--cv-muted);
      margin-bottom: 3px;
    }
    .cv-vital-value {
      font-size: 15px;
      font-weight: 700;
      color: var(--cv-ink);
    }
    .cv-booking-band {
      background: var(--cv-surface);
      border: 1px solid var(--cv-border);
      border-radius: 10px;
      padding: 22px 24px;
      margin-bottom: 24px;
      display: grid;
      grid-template-columns: minmax(0, 1.15fr) minmax(0, 0.85fr);
      gap: 24px;
      align-items: start;
    }
    .cv-booking-band h2 {
      margin: 0 0 6px 0;
      font-size: 22px;
      color: var(--cv-ink);
    }
    .cv-booking-band p.cv-sub {
      margin: 0 0 14px 0;
      font-size: 14px;
      color: var(--cv-muted);
    }
    .cv-clinic-photo {
      width: 100%;
      height: 280px;
      object-fit: cover;
      border-radius: 8px;
      border: 1px solid var(--cv-border);
      display: block;
    }
    .cv-clinic-card {
      background: #ffffff;
      border: 1px solid var(--cv-border);
      border-radius: 8px;
      padding: 12px;
    }
    .cv-clinic-card h3 {
      margin: 10px 0 4px 0;
      font-size: 16px;
      color: var(--cv-ink);
    }
    .cv-clinic-card p {
      margin: 0 0 6px 0;
      font-size: 13px;
      color: var(--cv-muted);
    }
    .cv-section-block {
      background: #ffffff;
      border: 1px solid var(--cv-border);
      border-radius: 10px;
      padding: 20px 22px;
      margin-bottom: 22px;
    }
    .cv-section-head {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
      flex-wrap: wrap;
      margin-bottom: 14px;
    }
    .cv-section-head h2 {
      margin: 0;
      font-size: 20px;
      color: var(--cv-ink);
    }
    .cv-visit-item {
      border: 1px solid var(--cv-border);
      border-left: 4px solid var(--cv-primary);
      border-radius: 8px;
      padding: 14px 16px;
      margin-bottom: 12px;
      background: #fcfefd;
    }
    .cv-visit-top {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 12px;
      flex-wrap: wrap;
    }
    .cv-visit-controls {
      margin-top: 12px;
      padding-top: 12px;
      border-top: 1px solid #e5ece8;
      display: flex;
      align-items: flex-end;
      gap: 10px;
      flex-wrap: wrap;
    }
    .cv-table-wrap {
      width: 100%;
      overflow-x: auto;
    }
    table.cv-table {
      width: 100%;
      border-collapse: collapse;
      font-size: 14px;
    }
    table.cv-table th {
      text-align: left;
      font-size: 12px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.03em;
      color: var(--cv-muted);
      padding: 8px 10px;
      border-bottom: 2px solid var(--cv-border);
      background: var(--cv-surface);
    }
    table.cv-table td {
      padding: 10px;
      border-bottom: 1px solid #eaf0ed;
      vertical-align: middle;
    }
    table.cv-table tr.cv-row-selectable {
      cursor: pointer;
    }
    table.cv-table tr.cv-row-selectable:hover {
      background: #f5faf7;
    }
    table.cv-table tr.cv-row-selected {
      background: var(--cv-accent-bg);
    }
    .cv-pet-cell {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      font-weight: 600;
    }
    .cv-timeline {
      display: flex;
      flex-direction: column;
      gap: 8px;
      margin-top: 8px;
    }
    .cv-timeline-item {
      padding: 10px 12px;
      border-left: 3px solid var(--cv-primary);
      background: var(--cv-surface);
      border-radius: 0 6px 6px 0;
      display: flex;
      justify-content: space-between;
      gap: 12px;
      font-size: 13px;
    }
    .cv-doc-sheet {
      border: 2px solid #2b6e49;
      border-radius: 8px;
      padding: 16px 18px;
      background: #fcfefd;
      margin-top: 14px;
    }
    .cv-doc-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
      padding-bottom: 10px;
      margin-bottom: 12px;
      border-bottom: 2px solid var(--cv-border);
    }
    .cv-doc-seal {
      display: inline-block;
      padding: 4px 10px;
      border-radius: 999px;
      background: var(--cv-accent-bg);
      color: var(--cv-primary-dark);
      border: 1px solid #96c7ab;
      font-size: 12px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.04em;
    }
    .cv-hero-visual {
      width: 100%;
      margin: 0 0 18px 0;
      border-radius: 8px;
      overflow: hidden;
      border: 1px solid var(--cv-border);
      background: #eef6f1;
    }
    .cv-hero-visual svg {
      display: block;
      width: 100%;
      height: 112px;
    }
    .cv-filter-bar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      flex-wrap: wrap;
      margin-bottom: 16px;
    }
    .cv-cert-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 12px;
      margin-bottom: 18px;
    }
    .cv-cert-card {
      display: flex;
      align-items: flex-start;
      gap: 12px;
      text-align: left;
      padding: 14px;
      border: 1px solid var(--cv-border);
      border-radius: 8px;
      background: #ffffff;
    }
    .cv-cert-card[aria-pressed="true"] {
      border: 2px solid var(--cv-primary);
      background: #f5fbf7;
    }
    .cv-pet-pills {
      display: flex;
      gap: 10px;
      flex-wrap: wrap;
      margin-bottom: 18px;
    }
    .cv-pet-pill {
      padding: 9px 15px;
      border-radius: 999px;
      font-size: 14px;
    }
    .cv-profile-card,
    .detail {
      border: 1px solid var(--cv-border);
      border-radius: 8px;
      background: #ffffff;
      padding: 20px 22px;
      margin-bottom: 18px;
    }
    .cv-profile-top {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 18px;
      flex-wrap: wrap;
      margin-bottom: 14px;
    }
    .cv-meta-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 8px 22px;
      margin: 12px 0;
    }
    .metadata-line {
      display: flex;
      justify-content: space-between;
      gap: 12px;
      padding: 6px 0;
      border-bottom: 1px solid #edf2ef;
      font-size: 14px;
    }
    .metadata-line strong {
      color: var(--cv-ink);
      font-weight: 600;
      text-align: right;
    }
    .metadata-line span {
      color: var(--cv-muted);
    }
    .cv-ledger-section {
      margin-top: 18px;
      padding-top: 14px;
      border-top: 1px solid var(--cv-border);
    }
    .cv-ledger-section h3,
    .fields h3 {
      margin: 0 0 10px 0;
      font-size: 17px;
      color: var(--cv-ink);
    }
    .fields {
      display: flex;
      flex-direction: column;
      gap: 10px;
      margin-top: 12px;
    }
    .cv-form-box {
      background: var(--cv-surface);
      border: 1px solid var(--cv-border);
      border-radius: 8px;
      padding: 14px 16px;
      margin-top: 14px;
    }
    .field {
      display: flex;
      flex-direction: column;
      gap: 4px;
      font-size: 13px;
      font-weight: 600;
      color: var(--cv-muted);
    }
    .field input,
    .field select {
      padding: 8px 10px;
      border: 1px solid #b8c5be;
      border-radius: 6px;
      font-size: 14px;
      color: var(--cv-ink);
      background: #ffffff;
      max-width: 100%;
    }
    .cv-split-view {
      display: grid;
      grid-template-columns: 310px minmax(0, 1fr);
      gap: 20px;
      align-items: start;
    }
    .collection {
      border: 1px solid var(--cv-border);
      border-radius: 8px;
      background: var(--cv-surface);
      padding: 12px;
    }
    .collection-head {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 10px;
    }
    .section-title {
      margin: 0;
      font-size: 16px;
    }
    .record {
      display: flex;
      align-items: flex-start;
      gap: 10px;
      width: 100%;
      text-align: left;
      margin-bottom: 8px;
      padding: 10px 12px;
      border-radius: 6px;
    }
    .record-body {
      flex: 1 1 auto;
      min-width: 0;
    }
    .row-top {
      display: flex;
      justify-content: space-between;
      font-size: 12px;
      color: var(--cv-muted);
      margin-bottom: 3px;
      gap: 8px;
    }
    .record-title {
      display: block;
      font-weight: 700;
      font-size: 14px;
      color: var(--cv-ink);
    }
    .record-subtitle {
      display: block;
      font-size: 12px;
      color: var(--cv-muted);
      margin-top: 2px;
    }
    .detail-actions {
      margin-bottom: 14px;
      padding-bottom: 12px;
      border-bottom: 1px solid var(--cv-border);
    }
    .cv-footer {
      background: var(--cv-bar-dark);
      color: #cce3d6;
      padding: 18px 0;
      font-size: 12px;
      line-height: 1.5;
    }
    .cv-footer-sub {
      margin-top: 4px;
      color: #9ec0ae;
      font-size: 11px;
    }
    @media (max-width: 820px) {
      .cv-header-top {
        flex-direction: column;
        align-items: flex-start;
      }
      .cv-booking-band,
      .cv-vitals-strip,
      .cv-cert-grid,
      .cv-meta-grid,
      .cv-split-view {
        grid-template-columns: 1fr;
      }
      .cv-page-head h1 {
        font-size: 25px;
      }
    }
  `);
  document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
}

installCloverVetStyles();

let csrfToken = '';
let isPopNavigating = false;
let state = {
  tab: 'pets',
  version: null,
  query: '',
  includeInactive: false,
  selectedId: null,
  selectedPetForSlot: 'pet-mochi',
  selectedOpenSlotId: '',
  selectedVisitType: '',
  apptSubTab: 'book',
  visitFilter: 'all',
  rescheduleSlots: {},
  refillMode: 'clinic_pickup',
  refillAddress: '142 Maple Terrace, Exampleton, MA 02100',
  amendMode: 'home_delivery',
  amendAddress: '142 Maple Terrace, Exampleton, MA 02100',
  amendNote: '',
  petEditWeight: '',
  petEditNotes: '',
  petEditForId: null,
  clearanceFilter: 'all',
  showIssueClearance: false,
  issuePetId: 'pet-biscuit',
  issueType: 'boarding_stay',
  issueStart: '2026-11-26',
  issueEnd: '2026-12-01',
  pets: [],
  allPets: [],
  petDetails: {},
  vaccinations: [],
  labResults: [],
  appointments: [],
  slots: [],
  clearances: [],
  clearanceEff: {},
  prescriptions: [],
  refills: [],
  notice: '',
  noticeError: false,
  openDropdown: null,
};

document.addEventListener('click', (ev) => {
  if (state.openDropdown && !ev.target.closest('.cv-select-wrap')) {
    state.openDropdown = null;
    render(true);
  }
});

// Bundled real Wikimedia Commons pet breed portraits & veterinary clinic photographs (CSP blob: URLs).
const CLOVER_PHOTOS_B64 = {"br-harbor": "/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/2wBDAQkJCQwLDBgNDRgyIRwhMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjL/wAARCAH4AWgDASIAAhEBAxEB/8QAHAAAAQUBAQEAAAAAAAAAAAAABAACAwUGBwEI/8QARxAAAgEDAwIEAwUFBQUJAAIDAQIDAAQRBRIhMUEGE1FhInGBFDKRobEHI0JSwRUz0eHwFkNicpIkJTRTY4KisvEXwlSD4v/EABoBAAIDAQEAAAAAAAAAAAAAAAIDAAEEBQb/xAAxEQACAgEEAQMDAwMFAAMAAAAAAQIRAwQSITFBEyJRBTJhI3GBFEKRM1KhwfAVYtH/2gAMAwEAAhEDEQA/AJQjucngVKMg4A4rwyIP4h+NMNxEv8Q/GlMMnYb1IPcVPYyfuNpIypoD7bEB1r2z1GBp3TPPyq0Uy7Vh65p4Ydj+VArfQL3pratbp/EPq1FyVYezexoaRuehoGbXrZR/eJ/1VWXHiG35xKn0NU0RNF5NIPJPIGKksZi8quWGwrisdP4hHlOFJIx1FWGlaofsik8Y96tAuSNNpUgQ3EZbo+eKsS4x1NYI+IpLPULj9y7KwyDSHiW/un/7NZll92IqUTcbWaVVU5J/Gq37XEJsbu/rWYuLvxBKp22iKPqar9mvM2fJ2+44qmiJnSNNkSR2k3Lj5VbLPEo+8PwrnmhW2q31u8a3LwyA/EOpz3q4HhjUZf73Upz8jirsFuRrP7QhQ8yfoKhn1m1jU5mUfNxWXbwbCxBmvJ3YdvMxUcfg+1FyHZ2YDsTxV2Dcgi81pJLkbCGTPUHNWdn4gs7KENNIoY47VRah4cVyBBIYwOPhNW+haIkWLe6XzHHRmHWomX7gqTxxagnbvb/ljNAyeN5XkxFaXbe4jxWpj0a2XpAPwFFx6bCB/dCrtk2P5OeX/irVpYWEel3jZ6c4oHw/ql5czSnULWS3VTw0vf5V0u4so3bYkaD3pk/he3v7NoZFGyRSDjvU57YNJOl2Z13eUBorobTzxRFtoWpanGHttT2r3GBR9j4Ht4AGjdlVBt27iR6dKsrHwwYWZrS6kt5Afu5yM1G0SMHfIBF4Cu2ANxq8/P8ALxVjF4BslH727upPnIRVj9o1e0t3W5tRcAD4XiPJ+Yqx029S7son5VyOUbgg+4pe1M0JuJQWfgy207Vo72GWTYpHwO2ehyKvdX1CHS9Lnu5jhI1JOe/tRjsqjLYArl37U9fhMdvpsbk5/eS46ADp+lDJbE6DTc5KzFvfefcXN9cYDSsXbPYelYjxN42PmPa6Wygjh5toP0X/ABqr8S+JpL4mztn226cMy9XP+FZfJHwgflUx46XJJzt8EkszTyGSRmd2GXZjkk+tR4BPAwe1J2bjPp6UzNOFE2GCAk9DlR/rtXsryxgKSVDANgcdelR5A65J9q9OZcYBLZwAKhB0LqHG/O0dcelXsGoXVjHDc2jGMgkgkblYehGeBWdGQcflVtYXCvataOeH+71Jz6AVCHS/D+uLrGn+e4VJkIWRFz9CPY/0xV8FVsd8+lco0i4udJ1NYCzI8bEkEYLrnkY6E8V0yymWcbjjnow6Hv8ASkyjQyMrDMEDj4hQN9fC3j2r/eNwFNFXNwltEWOM44AqvsbRryZrqcZz90Y6CgCGWOnMVaab+9bnJ7VarGuwZGMdxRSx7VCjBFBXEv2aIhThzwoNQgBfb7iZbWP4kzlzSo20tfIh3OMSPy1KoQyKya1K3w20mD7UQlprkjZEDD510KExSLlNuD6VOIxkcD8KbbFUjny6TrsvUKn/ALqfFouqCUI8u1n43iugBP8AWKHuY8bW5GDU3Mm1Gfi8H3Lf3t9IaJTwRA397cSt/wC7FaeKPeqsDwRRCxCpbJSMwngrTVAB3N83p58JaRH/ALhCfU81pXUKOOT8qiS3LEls1ZDI3/hW2aDFuNmDkgDqKVh4WjVlV5pCrHjnFa+WEGMjFAxMAo9UNUmU0AQaXEmq+XgYxxk+1WC6WsbZCKB+NKb93rNvKB8LjHSrjk9jULKSWORSQAMdsUxspEdy9v5au3U9xn5mg54g0bfCM+xqNkopo7kafKLgAKHI3YPfpV9b3JuArMcA+ucVJDo9ve2apKuQPUVYQaUkSbUxx70QFMjgsEkIYuDRb2aouQDn5CoxYurZyfrzQV5NdxyFVHw+uD/WoWeNBvuFGD1PUUfcQC2vIJQMA4B/Sq3T7mVrv4lBxjtir2+uIXsP3iEFeQVbpURTZZxxKVDY4+VNklUfu4xlvahbe9e9gSO3TnozY6VZx2yWsBzy2Mk4FF0Bblwinmdw6xLncxwSOavbeIJEqkdueKpYB9p1Ldx8PqMfpV+i8cn8qq7DSSGWQyHBHepjBhty9aHsG4kG08Me1HDkVAkeKdwqCayguJEkkT405VgcGnyh4wZEG4919aeHBUHpkZquPJZjfHeqajomkyT2suUCN1OCD25/13r5i8R6/dahNKrzMzSH97nrjsvyrrf7cPGqRwLodsweUvvYkcBduAevPOa+fnlY5LHJPUnrQxVu/AT9qryMdskjOT8q83ZHvTc5pUwA9JJ615jjNegE444qR9yIowQCMj3qEGcjGR9DTxkEHcABxxXivtxu59qZxnmoQkkbAAQYX17mprO8lgkGJCOwPXHuPSoC58vGBz7U2P744zzUIaq9m86zSQb3ZAGjKR8Ljsx659s8VovDurxXMSyxuuQu2aLHxKeMMBn8T6mstpjJND5Mz8chAFPQ9aK0OOK1uLoK0qbVIAdMDIB7j5Z9fao1ZFwb5bK6vLxvMimRU52MpB+eKvEtJLeMh4nQhck7TwPf8RTvDWoza1o8a3DAuyNHIwfnpt3Z/Or3R7jLLbvMHe3JimzyDgVypalqe2jrx0Klj37vyUDOFUsfujkmq6Jlurxp5P7tfug07Urhp5jBaKRucnGOgycU4Q+VGoI6elbEc5kskrvlYhn3NKvDMI07YFKrsqiwNm0R3W7n5d/86dFePGSJUYY7gfqKsFjAHb8ac8Mci4dQaZYFEcVxHKMqwP1pXCb4jgdvWoW0/wAtt8DEH0HB/wA6at20eVlB49B/SqIHac+6DB/hNGlsLx1qj0+5R7iREPB71dRRnHI5+VEl8g2SIoIya94H/wCU8IcdD+NNK9f8apsshYjB/wAKq443FzLtAKsM1aNHQ0UbLISD0PrURGezIDBBIQNyNg1cBV2ggD8KqLlSbaRR1zuFW1spe1jYjkqO1WUNbABoSbGCOf1o104PH5UNKnwj50PkssbGECBSB29KPROO/wCQqKyUeQgx29KORAe1GUM7f/8AVV98N3GF/OrgrgVUX0ojcsx+QyajIN0yFIw0kgwvzqWSA6pceWmREp5J5zUdjDLeAiT4Yu3PWote8UWeg2gggmiNwR8Kj4iB64qnJRXJSi5OkaKC3hsYtqKFA68d6H1C7SOE7nVQe5xXI9Y8Yanqlu0cN0YFODtQ7N/Pfvz7VnBrd79pFtLOWt0UyupckZHHGe9Jef4NC078nc9H1DTDu23sBkLEYD960SOm0EY5r5nubxRGWhjcGRfhwdpA6ngd6tbDx3r2n2ccEWpHaq7kDKCTg/d5FVHP8ot6d+Dv9oR+8AGDmiq5f4e/ahaMyR6pE0bSLuaVDuCnvkda6TaXttfWyXFrOk0TjIdDkGnQyKQqcHHsmrNeL9aOhabLeFsRpGSQOue3065rSk8Vwr9vmv7La30eJyJZX+MDpsAyR+n51J/BePu2cO8Qazca3rNzqNwf3kzZx2UdhVUFLEAd6OW2kmY8Z5o+20woNxGTVuSii445TdlYbUpHkqTnpUDREYNaI2UhUrlQB09aFmthtOFZn757ChU7CnioplC4YkNnA246Z96YTxRUwwAvbrUG09COg4piEs8lADjAwMA/lTOhzREqBkUgHcFz819agC5P+JxVlEi8rg4+Z7U6O2mI8wRSGMHlwpwPrRWmQQtJLPON8MC7yo/iPYVZx6zrOxpbVClunVY4sqo9+KCUn0h0MaauTBtOvBDITnI+7gHjH+uat7GS2lluZYD8Pl8q5x65PuPYcig7qGDV7CTUbaFILy3Xdcwx8LIvTzFHYjjP41DbTRraqUTznIwIzg4Oeo79KKMlIDJBwdM6D4F1lY5HsVQhQ/7kuvVScdu/f5UvHvjq80XUk0/TFgVGj3zkc789AfTgE4681idM1J7G+S7d2jdGO/AO1R0wPx/SqrX73+0dfurp5mlDsDvIwWAUCsv9OvXczW9S3plj8ovrP9oWowSDzba3cDk4ypx1x39a6DYavb6xpiXkPCsPiUnlD6GuGbmdx8XJNdA8LTSyNNaRqUjMaEg87mHVvTuOBT5wVWZIy5NLcyS3r+RbEhf4mpVZ2dmIk4wMfnSpQZqUDEdTUgX1NKMZAI6Gp1WjFkIjz2pkwTbtKAn5dKlmk8vIX71NhhJwz9ferS+Smwe0tkhuQ2MZq6UqB0/KgZAFZSKOjQFQeKtsiRKCOwppOP8A9p4Wmsnv+dCWDueelMt03PKvqM1M6DPWlagC84NXHsjApZNsZJ7deau7JQ1nH7Aiq29g/c3EYHO044ovQ5fO0uNz170VgoKlUAUFIo4+dWEo4oOTjaO+aHyWXtrGvkp8Pai1UChLYvsGfSvLq/S2XaPikPAAo0US3d1HaxFnbnsKpVtmvpfMlBCk5Ao1LSSYCe4GWPRewoTWdUi0yzkIkYMB6cE0M5qJcYuRB4m1uLQdAmFvNGt4EAWPcC3PGQvWuK3uq3d1qgkubl8sRjeOAAMEe1SeItVbV9RnuWBWSZgSysOmMCqOcxtPDMZmP7sKPiySe/H9azSk5vk2Y4KCLWSYMPOil3RchQP9fjQl4z3MsLxdfvqccKe+fnSQN5IVI9pkOQM4wT1OKYWLru3cBOiDv/jSqod2eyXTw328qr7V3AHPPrj/AF2oad9xYodq84TGAR6imNcTGcgKQqkDHX/QqRgNzFpv3mQRxnHNEkCx1tcsHjJcF2T4uvY4H48/hWw8FeMrjQLnMW+WHdtmidvvgnqPQj1rACfcrbXVnUYDY4IzRVhcK90XVT8SbivbdR15QFp8M+rYtatLvRP7Ut2DweWX68jjofQ9q+XPHN2+t+Pbpy25YVXjqASNxH6VuPDutvZwzWjPi3uT8S/whh0P9DWK1Sxa38V6srHLmfr7bRR+o2rYEMVSrwVtrYIgy3JovyduRwPpRfk+THk8Z6ZqLAI7n1Jpbvya0klwDmFdueuBVTqCgIcP8Oc9ORV/tyD69MD0oaSyDuDsLd8HoDRxdC8kN3RjJI2IAGT86Y0DKvxEhvlzW1XTgfiOM57LwPpQF9pDAblKZ9uM01ZEZpYJJWZiHd5rIMsTGy/IY/yofHx4wPXirP7HNFIdg5ZWXOMckVJp+ly3lyVA6dTTbXYja7on0e1DWcwkHwSqcn0GP8qOstds9OiNvCwl3HlmB21axaY9pjpuVQEVT949+tZaXT7b7S64lidCd6EfdPpWW1Juzek4RW1GgtRBHfW+pW0Y+zO3lXMWcja3wsPkQTWbcyaJrF3ZMWEaSNDIMclQcfj71o9It5YbR7NkcSyFQ24YHUECovF2nLPqd7cwgsTM5J+RosLptA6uNxTKTyJMgRMWhDFhnuPU+361WXILSO5HU9MdKOsZpDGYtxAA2hRzu56fKnXiDytiqi5bBOBuY5/H2rSYCoHFafRdfl0q7guJIw9opETIn8vUnP8AN3569Kz91B5MmAec4IzyOle28zRo6MpaMjO3Pfsarsh3q3minjSWBg0bqGVh3BpUBpSfZtKs4s8LGuM5zSrO+x6Zr7Ri0IBPIqaSfZ8IPxUAZGtbgovRvyo2C2Z2DsOe3tTa8iL8Do4Sx3tn5elT7OlTrFxivRHxQt2EkCyodnyom2ZmjHpTmiDKRXtn8O5COaiIydc0ijNzRKx57V75Zx0qWQBaEmmwxmO9U9jRxQ1E6kXEZqIpjNQUxMHxkMMGvPD6lbaWLH3WqyvLdZLXPdTmgdMdU1Jof51z9aLwUHyKcdKGdNzJx3q0kQBOcfWqe6laR1itvvk4zVJWy2+CynvxCqwQrumIxgdqkstNcP59x8Uh5x2FS6Zpq2w82T4pm5JNWq4pgJA0fwcjgDNcg/alrEluEgg5VmIIHUGuxXUyR28js4VQpOSelfMfi+4kvtavEErSxGQtEc55xyKTk5dD8SKyMl4YrpT0JRh23Y/0aF2OyohALPHvY+n+eK80p53t7qzZVOSr5zjGO4+lWFtFsMkitzIMbSO570qXDHx5PUnZn4bzJNoYEcEH1qUxBSj/AALuOVCnGDUWlfZbdiruzkcbNuCPnV15asqgwrtIIHz7ClSHwRWIkSo7Zw/VuME+lA3OVZUVSTnIOO1ab7IrQCKQYcdiKAl04oScHrwT24q4lyjZlnglLsxUbdp49afYuVyYx8SoeAeg9Pwo+7gKhii8g4z61WpiOKRCFI+Et7+1PXKMsltZp9DuJVnX4CAPuhvlzmiryJD4h1AhmYeaDljk/dBP61T6TNItxGBhnZt/HQjNWcjMdXvgeCzZI+gpdUxsHYPeMGfk4wfw9qbsJbA7UVDblweCTn8KIe22KcrjI79qtjUyuEY3HP40/aQBt69MU6WaOHsG9cUO14vZcH3pdjUidUbdzjPXPpXogD5GASelQx3Ac5BOPU1YQkNzVpWU2V9xpUcg6Lz1pLCsAUKB15J71bMoPO3A6AV59nDkZXgfnVtvoFKN2VeqW8klqSuc5DjjkY/yqna7EmpK9xbmR43HmO2QWCjCj3/yraNb77ZhjtWb1EQxHzLghE+6WPPNCrQTSYckwjaW+cArF8ae7dFH4kfgaoLhkRG3yK7kHOT1z7etF3dwp0WG3hkY+ZJ5hfGCychP/wCxPyrI6k0qvtG4qDTsaM2eQLu2zYhJAzkHPFSyLK6RTAqAMBcclj1zQG4n4atrGIyy2MZbALM7eyLj/A1txxt8nOkxmrafJHfXssEBFrDKVJXkJz0+WaAim2OpfJVTwB+dabU7vZpRtEXm4bzJmHU5O4IP1P0qlfRrhmUwAOjKGyWAx7HnrTsuncZe3kXDJa5Nz4T8RNcWsttNOX8oho/MbLbT2OfSlWHggutNu/iUBiuMqwPX5UqySwSvoesqo7VB4giZEaZWLg8/Cav7bxPpxVQZAp9+KszpVkVI8lfwoa20awM7I0Iz8qq0wEqHL4i00/79P+qiF1ewcAiZfxFP/wBnbBgR9nH4Co/9lLDtAv8A01KRfIRFqFm5wJl/GnwXNr9p/vFoJvB1rI2VG35cUpPBsSAMsjj3DGrSRVs0KzW/H71fxqbfCRw6/jVKngwPGCt1KCf+M09fBlwBxqMw/wDd/lVbUXbLVjGejqfrUE4AKEEdfWq5vCWoo2U1GTHvg0NcaBrUYyt6W57qKm1FWzVookhIyOR61jZ9Sj0/xCm9+h5qf+yPEaoNl2pB7FKob3w3rAuWnkCSOepPFEkim2bBtYGqExWZyM/Ew7UbaWYhmiGcsetYaxvtQ0RGU2gbJ7GjH8X3JQEWUwbtgVVc0iflnT0QVKqDBrmGl/tACTYvC6qPvBlIxW20/wAS2F6f3cq/eVeT1LdB86t8Fp2R+MA6+HpkizluCR2rg+oWDWsT3jgK/AcKQSoPY+lfQ+rGN9OndiQEQtkd8DpXB7mG0l+0WsbEz4ZmJ6sx6jPt6VlzNqSN+lgpQbfgxKyRxTTPDlW5yA3arOK3m+xKSN7HDE9MVBb6RIZ0jaMFweCO1b/TbCKCBI5E3NgZyKGXIWOLMvYWeJy6vhm64UY/OtBHpm9fjkDL2yvT5elTraFGYBBtzgUVH8KDIAOOfahr5HqIM1iQAGZn+ZqCawUxnOcVbblA+dD3DDy/l3o0kE0ZK9sVAPGRmspNaO8pAGGzgn8q3Vzhie4zQJ0xLlmABy2BxVwYGaCaKnS7UR3CTSEgIoVcHg9gBVrqds6TW98wbZOux2xjDr/iP0r2/wBJktJYfLyoLAhlHRR6e9bSXRReeDNQaNNz2qCdO+SvJH/TmrmZoPa7MnFcw2sZknHAXJqkn1Rr5iMhY8/CoNR6s5khCpypGOtVeksrX32ec4DKSD8u1Ck5Ic3tkWMZLHoSB3xwKhuzFEN8hwScADr9KG1PW47JSsKAn+HPehvD8M2r6g17eMTHCN3sD2AFCsfFsJ5Ve1dmgsbdlAbBJb+bmreEZUdjUX7tOOFA96IhIOPWgT5GNcHjkpnJHrxUH2shsdOemaNkTMRzkY64qnYN5nFE2VFWXEFyDHsbv7VHcR20kbq8EbqV6OAQfxqsNx5WQTjHfNSWzyX0bSRnMfKD3YbeMn/mByatSTpMixtvgqruIrJGjBdsTeTgd87n+vBxmqHVYC+WA/KtgbAS7jIRIokJV4JA2xtoyNrAF+OcLzj86LVrZreZ4ZCDhQ6upyrqeQw9iKN+2VIXLG1HkxJGJyMdO1WIn+ywEAjziBEBj7qjlj9ScfjQKDzLo47k/hTpH8yZn/hHCn2roY+KOTPmwvzzu3ltz9mI5+lMkuCxAaTIPPXgUzySyM7SBUU4yT1PYCn2VoLq425Ygcsfb50+eVpWwIw3NJB2nW0krFnGyPpuH3vp/U0quIotiqAAFHAApVysmrm5e18HVx6OCj7lyfRKwjuajkjEcqyAUKdVjUctTX1RJF2+tNimYGaOIqyAjGCKlAQ9xWXh1KZBs5I7UQt5M4GAaNQYNo0YeJO4/GvJLiIxkcVQg3D9zT1tJ5O5o1iYLmi5tr1AuCRgUT/aEQ/izVRFpspAGGo2PSJT1BovT/JW8fJqsYHwjNBS6k0ilQp61Zx6MccgVPHoyKPixVbYryXbZSi/nChQDQ11c3BiJOTWpGlQ969bSLVl2suRQtR8FqzC6fC9/LIZRkLwKsBoi43bRj3FaNdIt7Lc8IIDdRVhHBGqAbAfcipwWcyGiM2oSeZbHy2IG5RnH0rXaDp0P2eRjatG+/PxpzkDAIrSBQOgA+Ve1T5IlRV6ugi0S8PJKwtg9+lcVi0h11O4YY2H95kjnB6Cu73ih7KdCu7dGw2+vFcoSzkivJPNyGVfLYZz3zWfNHlHR0c6hJFPY6YlvPvwehwDVh5YJx3NTSrtcfOg75pIV3qM4GaT0zVVLgkaFmB2np61CQV4IwaCh1XLESI647ipn1FCoLYK+3WrtMnK7HliM5NCXMpwR2qd3Vl3KfhPQ1W3Em0kZ5q6CBnO5un1o3T0R5lVumari3IFWmjxGS7Xb9aOC5FZX7S5uNPSR7dCqnbz6/Kt7oNpbx6d9kYBoypVwOmCMEVVWejrd3MJEnliNd7N+nFaSCzkt42Jk3jrwNuT8qkr3GBtbaPnbWtObRtYutJvF8p4ZCiB+kifwMD7jFVs2kooDJw45yO1dg/arokGs6TFqEWBeWaMShHLxd1+Y+8B865zomLzS42b4nR2jJ9cHj8qqUa5Q/FPfxIxY8LXF3cyO8hRQRjfk5z79q1NrZwaXbJaREFcbmOfvH1q/kQRQkbAy9GHqKBTTrN903mOQ3PLZxUlJyiFCCjKyv8A75juBwDkDsaJikZCACD8xUsgt48LHjAHahpZ0C7VXGO9ZmuTWnaDGm/djP40C7HecYGe45zUBvRnAI+vavDICueOKK+Ckiu1KXj2UU7Qr4nwxqcZyzx3AcAfyunP/wBKG1EZhb3OKp9P1RtJu2dlZoJRslCHDDByGX3B9eDyO9Hs3RFepsmm2aKz8Qw3k6QCRmEsyO0Rg3MHBHKP0XOO/Sh/Et4q6fByC/ly7MfyNK236dcUN/bOjwK0kKo7uDlLe3MTN7FiTtB77azuoXs+o3BkkxukIAVBhVA4VQOwAp0YXL/35Az5koNXbZHBH5dpJMepUgfp/j+FMRS7pGozz09TU142xI7ZeNi/H35zTbZPgeVvkPn6/rXQivByW/JJK4Z1SMZVPhQDv7++a0Gn2X2aEIOT1Y4xk1W6RbGa4acnAj4HuTWjVNowB+NZNZl/sRu0eL+9jVQ/50qJRCQDilXNbOkkdWtdGvJjxA5q3t/DF4+P3QFdEWKNBhUUfSn11UcIx9t4WmyPNIFWsPh6FANzk1d0qLcytqAI9ItI/wCDPzolbWFBxGKmpVW5kpHgVR0Ar2lSqixUqVKoQVKlSqEI5hmM08dKbKcRtTh0FQh7SpUqhDzHFc5vrVLPUbi3jd3VHOGc5PPOPpXRXdUQsxAAGSSa5tfy7riWTu7ljn3NLn0PwfcV92B5o6dajnRZIeme3FR3cpL8HAzmo1uSBjGfUVnb9x0lFuJnftUNhctHKCIyT8R7GhNWuIoSHRxzyCp60ZrVmbxTtRtx44Gc1TW3hbULhkWQlYEGACetWopi5SafJLZ3swYHdmI9vQ0VLJvyc9elWKaHHp9gxkJLdSazbalC87BDu2nHFWol70lZaW8DStwM5ra+H9JI8vEe52OAKyei3Je4QFAQx7Hmu1+HbFEtIrlo9shXC5Hb1p0YmXLmLCysUtLVY8BmxktjvQusXH2SyZgMkEdBk/696t6z+ugvqemQlf3ckwD+49KJrgyJ8mF1uWdrydZVbynw0YPpjiqdbNE0xJEgji2zyDCLgYKow6fWuzz6baXKBZYEIAwOKx3jLRIdP0LzbOPC/aVaQegKlc/iRVNOqDxtKSZy2/tZZgV85wWHCxrVF9oksZBa3G7p8DMMZ+dXGqX91brtgBLE4HoKoTDcXsge6cORnnHFLWJ1ybHmV0uxXFy0bcnJ9Qar5dQJbbR09iW3fGqjtnmqua2ELgiaGYfyhSD+ND6aJ60mO80hs+tGRynHxEAnvQ+1SnGOBn5ih2mCuAM4NKlEdCfyEXiblOCCDms9dWkucBcirW4ucDGe1CySjZmig2heRKRSmHyAWb71S2KgStO/CxLnOOh/1imXcm9iByelT3KGDRlB6ySjn1wD/jW7Cne5+Dn5Wl7UV5bdlmOST1qVW/cYz0HSoUGcLj2qx0i3+16pGmMoG3nuML/oUzdtVi1Hc6RptMs/stnHGVw2NzD/AIj1qwVMjgc16q+p6nnmplHHtXIyScnbO3jhtSSPAtKpcAD2pUkcfRsN3PH1lLZ/m5oxb1+4U1VRkgDPGKnUndxXQjKjiNFotznqv51IJlPUEVXo2aeHpyYFB4dT3p2RQSPz1qQNVlBNKohIMV6JByc8VCEhryq241u0hJVX8xh/L0H1qln1mR5Cd52k8AHAp0ME5/gRkzxj+TWZpEgDJPFYxtcntjuEhI9Kgv8AX7h4WBkO0jsaN6aSfYC1UWujUyatYPmIXKBjwCQcZ+dTR6lZPK0K3cJkQfEoccVzqO5LJ1+dAXmpLp9jJckgsXO0ep7VctOkrsqGolKSilyzpeqeINO0q2M1xcIT/DGjAsx+VYC78e65q0l0NGS1git03MZHUMQemCep46AVhYpbnW7tw0pWIHMjjv7CryNI4GiVFCqh2qMdBSXj9jka5TjDKsfkv7XUdWuLPZqGoyzluWXIC/LgVDPMZGLH8agEpVeDiommHl/lWDdZ1PTUXwNlYPyDxQTvsz79RT5Zdq8EYoCVnlO1TQeTTF0FLqSROOcH1q6tpw8GCdxI6msy1mlsI7m4YsqtlsDOBV5byRzQrNFKpQ8gg8UUWDKMZciv7a4utP1L7Mu+WC0d0AH8RGB/WuZ6Lp00s6IIi4PXjJFdaku003T7ORDmW9ldy4HGEwAPzrzTvs0OpF7e3URyPuKY+6T1ApyajwZJxcnZceFvC1s0EDSW6bY2y7Hkt7A+ldAChQAAABwAKgs4hFbKNgQnkqOxoinIwydsVVmpRh9Q0xj/AAzH/wCpqzoC/wD/ABdgf/WP/wBTUBD6jngiuoHhmjWSJxtZGGQRTxXtQhz/AMSeBbdIRPpVqvGfMjOXPsRk9PasPfaELcGcR7Ij0UDgH0/I8V3jFAanpFpqsIjuUJ2nKspwRVp+GS2uUfNWo2k9y7LHGI0HBkfqPkPWq19ItoYxv3vIeSzNXTfEugPp9w0IVhHGTsJHUev1rBXsZ80/CarJGuh+OSfZQTxvA5dTlfegX/vMgnByee1XdygCYx86o5SFl6456Vm7NL4B5XzJyelC3c4RMZqaZwpJqouJDLJgc0UY2KyTpEtmpluGf+UEj59qsdVCmx2IeI3QjjqCg/wH40+yslSyCb1WWXBIPTkcAn5EfjUOryQCOK2inEvknG4Hg8flW+KUYfuYG7kVqDbluMgdfc1pPCdqfJmuSPvERr8hyf6VmZDhV9T8RroOj2n2XSbaMrhtgds+p5/rWTUTqNfJs0sLnfwFBeTUiDA7V6VweacBkDtXOZ1InuB35pUhz8u1KgGH0FlWNTKDxihFf4elTJOCRz0rYpcnHaCV+Ek1KGzihklBJyRUwkX2o4yAaJe/WnhuM1AGJOc055EjjMkjhEUZJPamxd9C3x2OmuEghaWRtqLySazd/rUt020HZEOiA9fn60Jqmrfb5dsZKwxnCj1PqarTIQa6GDBtW6XZzdRqNz2x6C5LkBNx7VA9yGjODkjmhnkyCD0oAT7Mk9Bwa1GXcHXMpltiw9M0K9xvsYnHeksg2kA5VuRQFrIX0tgf4JXA+WaGT4LT5LGOTAbmsb4k1IyeVAhyEXcQP5icCtYpxGzZ7ZrnUW7UNahjH+8mz9FrPqH7VH5Ol9MivUllf9qbNZpFqbG2CkgZ+JifWjbr4Y9w+dTrEFkdcA4IPIz160yVAUAHPzprjxRz3kbnv8kiy5jB9Rmh2cksvryPeho5zDO1u56Dcvypk0u1gwb5VwpxcJNM9ZjyLLjUl5FNDJMAfMKr7VB9mES+ZDcyecv8MhyjfMUbBdRyIMEdelQ3saMhaNyr+woGqdj4uxn9sAxvbtAVucYMRPDe4PpTrWyvG00lHijdjnBz0qnXTLm+nUXlhJLErY3YIH4ggitJpPhzV7nVEtdLS4OnKBva4b90jegY8nA7Cjir5F5Zxh0xsX2m9ktLEoxW1VggHJdnIJP5D8K3GjaWuj7ZZgst5nIU8rF/i36UfZ6Ra6HBI0ZEt5J8LXDdSe4A7ConY+Y3bnpVOSXRmlNz/Ytk1yXoY0PyyKmXXBnDQ/g1UOcc14zjFWsrFPGvg0R1yBRlo3Hywaqr3xBDLdWrIjBIpdxB6njFVs0nwdao2kPmnnvTYTbdMVOFLg6ZFqllKoKzgZ/mGKnW5gf7sqH61g7aU+SDmp1uj60W8mw3IdT0YH5GvaxBu3PQmkNQmQ8SMP8A3Ve9FbGanU9LttVtjDcJ/wArDqp9q4l400M6FqRhYhgy7kYfxD/QNdE/tW5B4nkH/uqn1+zh8Q2giv5ZQ6ZMU6YLx56jB4ZfY49jVeqqoKONp2cQ1G6CnNZ2efzbjj15rra/sz0+S58y+1a5uIh/uoIRCW+bEtj6CmeJvCvg/wAP6Fe6qdJkzGmIoTfSlGkPC989eevY0MXG6Qyc5NHGrmRmyAfhBxmvLRoWkMbpuj5O7OCoHOT6ih5bh55S7bQFHwqq4VfkKl0yH7RdpbjH7wEEnsOp/IGnxj4M0pXyPu726uHKZCI3IRFwMf8A5j8KgEByoY4JPPy70fIp+2zNgHanA9+OBUcylBJnaNuIwffvk/0960Sx12LUrBrWE3eqQQY/vJVXHpk11NYgF6cdq5v4fIXxJZk9A/8AQ11EKGTI6VztT3R0dHwmwMpk01hg0RIMH51BIfjJrG2dCI3oPUUq8NKgDOtLrcw/hH41Kuuv3jqzPhOH+GSoz4Tx0lrp+nE4O9gY1wk8oRUqa6gOSDTz4Um5xLTD4XuwPhYGq9OJN7CY9fQtgZ/wqn1PWZr2VUDbYt2FXt8zQt2UtHe3EgZwcMw6D2qvdyrByMDIAFdDTYIxW59nM1epcnsXQbGdsSDPPJ5716ZKH39q8DZB9q2GJj3bmhZTtmDdn/WpS3ANQzjfGwHXqKogyNgkUgXojUPpH7zRlZv95JI3/wAjUUMpLXa+iK9E6UBFodnuIH7rcSffJqURMkdvLs5i3G1G5+lYDSJWj17TmXnI5+RNX2vaxcNYTfZAqwf3bSt/FnjCj+tZnR5T/b1q+DsjZUPHAz0rJma9WETu6KDWizZPng6dgm6YdtteSlSNoO5x2A6U9hidW9Rip1J6AD161qOG2Z/Vrd1hS6X78R5/5T1qonu8rWyntxKrRsPhcYP1rK3OiSRlk544rmazH7lL5O79LztwcPgrbeecz5jY+/pWitLF75wqXHlnvlciqjyI7OFpLhwijqSaltf7d1Zlh0iA2Nu/W9uBtOPVF6k1jjGUnUTpZM0Ma3SdFx4sv7nw14V3adMr3KyKsspQHYp4JAPfOK0/grxRdXWnWTTXbSJIu3nGARWP/aRDFpfhQWUW4oYhEGbksRzkn1PWof2byPc+HIzuOIpWU8dDwQa1wxbJqLOdk1Hr6ec1xTR1q7clmdcnBPU520HknvXkV19quXhtgCEAMsxPCn0HrSneJVaWFiyD7ykcr/lSNRpnF7o9A6XVqS2z7EDg4prGoBdxNjDA14bhSeorIjfY6Y/BVHK+JjVtLKCvBqjncfaG5p2N8iprgubYsYR6UQvTk1BaEG3Wpj86GUqCSHk4HFM27s5r3uOa9yAaXubCoYYwRUbQHHBok4OOa925GM0d8FAiQgmuS/tj1nNxaaJCfgiHnT47ueFX6Dn612GV4rS2luJmCxQoZHPsBk18zeKL6TU9VnvJSS8jl29iTnH0GBWjTY7ufwJzTqolFFE8uVQZOefYep9q0Hhu1jB1C63bvs1sfiA43uyoAPU8sfpVTGzjTJlUcBgx/SrXQpGi0HUQMjzriBcj/hEjH+lbsSW+JkyP2sQRVuQWxhjuOenHPX6UBeIY7aJCyliS5wMfl9BRaM/nEJkHYxUquW+n+uKg1ZGzGBzsQdD145+dPy8gQ4K+zn+z38M5/gcE/KuuafIJtLikBySvX1rjXeun+GJSfD1mCckKev8AzGuVqPk6Wl5e0sZR8RPPPah24yO9FSYOCaGIG8nHesDOpHo89uM0qRHXNKgCo60usagoB3nB6ZFTLr1+O4OPnR0hgMNpmMZOe3WnWS20jTL5YzzzT39MzdRzs8n7l5BU8R3noD9arvE/jW9sPDtxNBEqyhlUlu6k4OCOhq7srOFY5xInI5FU+paXa6v4T1a3dHMvls8ewZO5ORj6iph0mrxZYb8tr4Jc/kx2m60ms2sc0SFDnDqexFH3DgxHHUHpmucaFqUuk3cqgEBiGMZ7juPYitzFcx3CB4ycHjB6r7GvRwnceTn5I7Z8FoG3gMPSnq2GwaCjcoNvtxU3mDaCaYAStkEqahZzGcN3otdk0AkB5HBoHUiYoNxK8HjnmrKsAkUw394o/jtgV+rEURfRsUttMi6CMeYR2UcD8TQttM11qka9YxCNx/8AcT/Sp7ORptflnH3XUrj0C8CoVYDrNh9sv9F0SI7PtM+Xx/Cg6n6DJ+lZbQZY5n1mVMhY5Y54ef4BJgf/ABatLcXRfxBq16jYNlYtBCf/AFJPgGP+tj9Kx2f7KunVeEltDGwHt/oVzslvI8vhOj1OBbcENL5lFv8Al8r/AIO0WMMdzb+Y2OBmoQwSUEqCvSmeG7nz9LjbOd8Y/SnDLtswM5OM10fB5eXDaJ1jUt1BHaoJLae7uniiVVTAJkY5/AU5nmgPxW3w46pyKUc8iTrcw8hPvp3I9aVkxLJSkNwameFtw8gcOiWqXYaaHzpVPDSjOPkOlaG6tcwW84IyHCk+lOuVWQwXtsAVJDFfUd6LWMYkz/ds+8A9uKuOOMVUUDPNPI7m7MZ47tU1OXT7OfmN7hd3uB1rO+B7GZJb2ytGKJHeNgA8Fckf0rT+IbX7bexsxJSHJAz3qs/Z86w6zeJgBVEuPo+f61nyx98X+To6KX6OWP4/7NvdTpp8SWUGFJ5cjua8trkRyABfNm7Cqa7ne61FhENxB4NWcJj06A5YGUjLt6UxoxJ0iPU9LwHurVsNHg3ESnhc/wAQqsxPtDKGI9RzV14buTdT37TDKzJtAPTFW+naTHYxS26rujV8xlufh7Vgz40nuSOlps8n7GYS4e8VTjf+FBW0rvvMhJOe9dIu7SLacxr+FZHV7ZIrkbFAyO1IVGxttAMVxdqCELbe3BqYX14vU/rWx0mzifT4yYlJI64o46ZbOMmFfwqnFPwTc0YQapdDrinf2pN3ArbHR7RhzCKqL/TIEf8AdxgCq9OLJvZRLq8wH3acNccDmM0aumRNnKinf2RblT8H5VbxIOMm1aMf418U/Z9BNsFO+5bBHTKLy34nA+tcbltX+yKZTs3l5CzDG7pwPetz+0F7mLxJNazWvlWdrbI8TFsecCwy2fTccHHTbWEuLqS88yU4Uk9hj6D2roYYxjjSRjyNudsdBaqLYxnmSZMA9hkcfoKMiZrXSbG2CHB3zyY6l2JX64VR+JqptLgxShW4A+IV1MW3gvTdOsYNUexe8jhiM6s0rtuYb2HwjAxv47DvTcW3sCSfRzolWZtxwNhyGz7fj06UtRZROCAwypwSRn/KtvrM/hSfw7dHTTplvdzgzLD5beYpDKQu5hx0OR0PbisHekGKF924so5xgen9KOT8lVTorZdu4/CMmt74VctotuOOAw/+RrBy9Ae5rf8Ag+L/ALiibGclj+dc3V9HQ0b95byn4fehxkg/KiJ+Tj05qIdK5cjsR6Gk4x6d+KVIdeTSqiztk2Ht7NGG0gdfpUNm5iuBu+6XIzRaXlpLpahiPMVcD2oKC6hjsEDj4t+6ujDU4m4tTXVnkbRbSshurkIRgLz+FC6RbN5cbhgMk/XJp9nLbzi7lL4LLimqI45rMJLhVPIFaLUpLIn1wXxdnGf2h6JJo3ia61KOMi0mk3Lgcb2+8vt0yK0WhtZ6hoMt1AuMy7Cf+IKM/rWj/aHp0mr+HtRs7RlZ0ZLkLjlwnUD0rI+CRt8ExgLg/aZd3PU5HNVly/pumaNHhjkzqwnLRttcYz37Gp0AJPHXtnp9amQKThlBB7EdaebIYPlNtJ7HkVen+orrIO1v0Rr3YP8AAMJmtJSeWQ/eB44oLXbhPsWVIIPxKQetHz7oV/fJ+PI/GqS/8pYSdwG7kx+vyrpxnGSuLs8/kxTg9s1TIdAlLQXswYHaQgI7cZI/OrDSZkgiubp+EhiyT7VT+HPLj8Ou8KMsck0jKGOSRnGfyr2f7RJ4f+zwqPOvZigGcZVQWI+uKqc9kHIZp8Hq6iOH5YHZXE39m3E8vkRRT3IkeWeUIGKg/CO5xu7CgdXhjvYY7i1ntpVVyrtHLuChhjnOCOfaiNd0y6murW2tmQx2trGipnOXZQ7t6csx/Cs9d6Tf6WPtTJsXOHKN2Nc5QzLE14Z6iep0ctbHinGld/B1D9n955uhRgsC0ZMZ+Yq6Zvh3jPD5rEfs3mZINStif7uRXA9mH+VbYf8AhjXRwy3Y1I8zrsXp6icPyWUbkwkqQehwa8iRDdKY2Kk5wD0+VRWDI8CrIcADjJ4Ppmobtnt7kH2yKZ2ZKLuAfZ4wqjAH61JM5EYqGKYTRLIDww5pksmFwahEANHvujkdqwuhXDWesaltyHDS4z7hT/Q1vxzJmsPpNkbzxleRs2yNyZhnj4NrDBPrwD9ay6jhL9zqfTGt04y8xZqtO22lkLiT778rn9abcXAlUr5n3uoqJrpJFLEhVA4HoKHi/eyFx0/hplGNccmg02JltBFFw9w4TI7KOWNajSJTcQXPdY52RflgVn7IiA4zzHHtHzPJq68LfFZXLdjLn8qTnj7B2mk/VQVepiI1jdWQNc/Stxfr+5NY3U1zc/Q1za5OuujWaPF/3XCfaj1iqHRVzpMH/KKsNuKZQIMYvQVV3trwTjvV/sOOlVeobk4A478VcVTsnZReR8YAHeiPsahc5IHepxLaiaNhMp9Qe1TteWQgbzGXGcHFFui3yFtnFcGO8f6Lpd14L1G61K2WaOzt3nibO1kfGBg+5xkd6+b5fKZIzDnYUGSx53/xD6Hp7Yrv37atWt7X9ni2dtKC1/dJEQDzsX42/Rfxr54tX8pirgmN/vgdR7j3H+VOxMVJPz2NS1e6vYLeP780ixr8ycD9a0OuMj6reGAgxJM0cfbKr8I/IUzw/pt9c+JIFsYVnuIFa5UbgoKgcMC2BjJFWY8Ea+zyB4rRQuMs14hyT7jP51oxKkxU+WjMgskqH0YEZ7Cm3mfskfJIVmXJ+8cHv+Nab/YfV7iddxsowz7VY3IAPpgYzz2HWqDUtoinjVACkrKcLge+PXlTzVS5Vl009r7KlyHhY55Uj866P4WQxeHbYHGWXd+JNc0Uj41J/hP49a61psQttKtYe6RKD+Fc3Vy4Oho4+5nkoy2cUwEZwakblznNeDk1zGdhdEJHrSp/O4Z78Uqsh21fDM6HiQH6U5vDk56lP+mtVilVv6Lo3/b/AMnmPRiZA+GJ8krt/CvP9nrxcY2nHTk1sa9of/hNN4tfyT0YmNOhXvOUByMHnrWbn0MeHrT7Eg2oztKi+gY9K6uOuaxHjs4ubc/+kf1o8eghpYycJPnwzXocSjnTRkIyN+O9FqRj2qvRjvFHx/EvyoE+T0jXB5MNy47Gsd4ogS1067uITtkjjJA7Zx6VsmH4Vk/FK+ZayxdnZVP1YVswSamtrObrscJY25q6BLWJrDQIrc5HlRgZHrjmimR7aHQ9sXmus3KE4yTG2eaDunaedbVSuJZAPvc4zzgVrdO0qLVdc0q2leVIluQ2YmweEbjPbNdvMv02jyuiyRhqY5JdWZ3TwZy0zptZv4SeR2qbV4Ul0yZSuQUYflUpjWzvrqJN3lxzOi5OTgMQPnxT7tfMt8Ho2etOgv00vwZ8s92oc18/9lV4DRfNvHVQoa1twcDHOGya2a8wsKzXg/TbvToZDdx7TNbQPH8Wfgw2Pl8q0o/umGaXp1WJD/qc4z1UpRfBFcjOkMo6iRSD+NCJNczlEcZVT94mibw7dObB6SJ+pqGAknd602jDZe6ZLmAoT900p5fjNC6c213X1FOkOZGqy0gbUbtobGTY2JH+BT6Zqo8OJa6raa7HcXaW93bTxyQzySbFMe0B0J6dB+dLXJGeSCFTjqxPoOlUGhSRPr+oW8DlInVW5/iIyP1xWfKrjRq0vGRUafWrVrHxLeadnEMMnwAH+EgEfkaPs0USBj9xBuP0qvv4ZH8S6g8jF3Eu0tnOSFAo5sxxRxKcGRtzn0Uf4n9KNKkLl26LNZzHbs5PxNyfnWq8LfBatCfvFBIfqax1ohvrpVPEKfEx9q2fhgmY3dx0ViFUegHSl5vsYzT/AOqixvl/ctWN1Bd11gelbe+X9w3yrG3Y/wC249q5j7OwjY6Iv/dMH/KKsNtBaKMaVb/8tWFMKGgUFe7VPKghuOaPoW7TemO+KKHfIM728GduLCF7mTZbqQYzzigf7PiWKIorfFnII9q0aEWyjzWGanVA8akKpz0op40/2H6fWOFWuj50/bBBfXOs6dY2tpPJFFA0mUQkbmbHy6KPxrC2fh65SQTarG9lYqcySSLkt0+BQOSxyB27mtL438dXl74u1VIIrZ7RLiSGEyoSdqnb2OOx/GqJNR1HWbyNLhzIC2Vt4kCqW7cDr16mtGOEUkkIz5nkm5s0MGtPGZdT/s+3DJZPbQWrMWRUBXduOMt19v8AEa58c60VlS3trC2DEYZIS7DHbLE5+o78UdqenWun6NsScT3qwNHdBXysJLI5Xjv8SgnPtWSlwf5t3qBnNaUo1wZbd8l1D+0DXLfe0kNjcTGUSNJNG2Wx0HDAcdsDPNZi9kkuTdXE2xWmKzFVY9WOenYfEcURIhLAhc8jkHJoeWF/s+/ylRDACH7kg4+vT5UnIqVDYy3St9lZZRma/gjA+/Iq/ia60vC9a5p4dgM2vWygZCsX/AH/ACrpmMR468VyNU+aOtolw2QnJkzkV4vQnHencFl47814RgNz1xWBs6SGswI46578UqTdCSM4pVdkPpilXgZP5h+NLcvdhXWPOjs0s0zcn8w/GvNy+oqEH7qxXjkF7m2A/wDKP61sw6+orJeL8SXduccCI/rSc/MGjTpHWVMwoXBHY0dAcrihWAMuBRMI7Vy0+T0lXElk+7msf4mlCJnp+8X9a10zERmsF40l2WoweTItbNM/1Ec7Xr9CQ7RJY7vUxsy6oC249sVvvDzhPEmnHt56j8QR/WsD4PiPkzTEdwo/U1r7Cc299b3A6xTRt/8AIV6GfugzxUPbOK/IFc4GpXr5Izcyf/c0y5dBbf8AFXskmLq7OR/fPyeO9Q3DowReCcU2KqKM2R+5mhkiES6fjqdLtj+Kk/1poHwmpLiQO9mo6pp1qp/6DUa9KDF9gzNW9geqts0mZvR4z/8AKgrS9Q8dx2o7VVDaRcg/8H/2FUFvtSYBjx2NGL6NPZXC+f14IINTyNtUsfnVHC+ACCPkDTtS1OS3st+QG6ZobCj2Vmp3Za+eMdSoT5DOTVLps0Om+JPtV4HFkoAmkRc7AT+Z74r2C5eQT30x3YBIz6Cqm0MmoTRzTo8+6TaiKmQvqcepJxk0jK6jRr00W5uXwdCTX9G1jxNdjTrwus0u6LzEKFgQM4B+tT+c17eSGMnylOxcdwOP8a5tJcLbnz4JUF9aOJFkhHwqw6rnv6H1rp+gOk8IvGhSJH/eCNPugnnA9qrHNvhl58aj7l5LkqLKxWAcSzfe9h6VqvDsywNFbZGWTc3zPSsjAGv9QTvk/hVtp93nX3bOFLKq/IcUc1cWhMJbZpm0vhiJvlWKvWxfr71uLob4CfUVib9P+3oa5kuztp8Gw0Q50mA/8NWNVmhZ/sqLJzR4bLEHpV2QkpjqGPNe59KWQc1aZASWGNnCyKCvXmnXLJBZTSxgExxswA9hU0kSyLg1j/2k6gfD/wCzzVryJsTeWscZP87MAP1o1y0hbtPhcHzPH4V1e7uDLMkNvGxLySyzLhBnJYgHoK0mkS2mi3SW2hgT3DqBPqcx/ERJ2HI5J6+tU1hNq2vSJHc3E88LNnyI1wGA6/Co5yTitbZ6LBYtHe61cRwJLP5Mdqo3ySkHbsGOvPUrnHrW9KKdsS5N8In0zQIdU8JmVp76Nrp3lCrsIOHG4jP3RhUGWIySfah5fAmk2/mvc3t8ixx+Ywklhj4PuRkD3xg4PpQfjCC30zSbTTIIwrSvulG7khRgA469cfQ1ixbwgj4UzxziiSaATTVm3bRvA6PvGrxThIt0iTXpVVbPGSoBbnPC9uay/iSyskv5P7LWF7Ew7UkhkLoOM4XJ55znvzQLKvlAqMKD1HH50Mbk/Z44g7bTMy4HCjOD09eenpS8nti0x1qUrSosPBtuH1W4kPIij2/if8q20hB4FZXwTHttruTHJkAz8h/nWnY5HB59xXC1UrmzuaONY0NIwQRzzXmDyCOnFOxhsgjBNNzycY4rIbSNhkHnuOKVetkpkevcUqso1a6hrqdNRJPvT/7T1/P/AI8Gq02ZHS8f/qpfZ5P/APMf8aLe/wDzNPowfx/gtBquu4/8YKQ1nXgcfalP1qqEUw4F2341YaVFjUYjdTu8A+8KJTbpf9i54YRi3S/wb7SYLiS3V5b8szLkgY4oDVEaM/FN5p2nDelHRT6akTixBZSMN7VWX6RpBiIfCQTWeEof1MlfKMEFKk64M/jMo4opBgVAoHmAURjAqo8s60nUUiK4PwGsF4xG8QqO8g6ewrczv8J9azF9ai6vHkcZSBTIa26XmZy/qLrCybw/bG30iIEctlj9atQcI+O2D+BFC6ec2MXPVM4ohvuSD/hNekr2UeKcven+SO5AS5vDjI81uKBB8ws3TaO3yqbUbomefYOXO4/I0/SbU3t9aW56TTqp9lzk/kDVxl7ExeSH6rj+S4kk/wC9ruLtBHBD/wBMYz+dPBqtsLn7ZfajdH/fzs4+WePyxR5brxUh9pJu5NgmrTCPR7liP5f/ALCqSN0m2sgbbj4qstbcppE2M54P51RabdBocOACjEK3TIq7BaLSJjHJt3bl68jkVFrkElxp5EXJU7iPVe9S25D3Y/lK4NF48pzGewyG7YqmRdmYmt/+w+UPukYPuKzk8V5ojm3nMnkM+Y5InwScf4YyK2d1DumVLfDZcHZnH4VT+IbFrrUrCwnYK6RmWbyzk/EcDn5Ck5EpLjs06ecscueir0+GfWL1bZEdYmO6ZnAyR9PlXSxKI4o7WHoBjiq7TdNtbG3WO2jCrjt3q1toRuAHfqaqENoeTK8j/BodDg8uGWY/eVOD7mhoZDDqMaNwVOSx9e1W9rH5enEbeG54/CshqF+RrCwwo9xdg7RDEMsT7+lG2qEVbOsyXsKWSb5VB2561jr68ha/UK4OPSjV8Oaze6dbvdSQRXAjw6KSQvoPpVd/sLqUUpkNzDz7GubNW+DtY/tVmn0XVrCDTAslyqsGOQTRraxHGVMUUkqt02CsLN4C1RpI5xcw4Rgx4PNbSw0+4t4ogzKWA7UNNhpqyafVLqG2luBp0zBFJ2cZNcd1z9ul8ZAmn6PLbOjEHzWVtwzjHHSuwzW+oStJH9rVFZSAAnNcZ0HwfcXGo6jK4SQwTyR4Ycn4uvtUjGXjkJyht57C9K/b5xKmqaRcf+m8OGzx3GeKXiPxXD+0/wALGyto5rC0trlZb2WZRnAViqqAeTnHtULaPpcRIm02PKnDAKOtUXiXTYbfT4Daw+XBNeJugBwrsFbbkd+a3R07UkzK8qcWFR50pIbXRTFBbLHme6ZA0svT4VJ4VBg849apNJSXUPEu+LMwtviZnJJOPjbk5PChjgewq1i0y+1ZZzE6xwj4Gnkxjj0HfkH0HHWq/wAHXFnZeIL9bee4mtIIijXCjLs7ujO2BwRhQnHbJHWnze3iPLExTl7pdFX4ouPtOotIzbiCQMdgemP9d6osd8dMnJP1rpN2PCuq3DS3H9lGaSQjEkhhc4OPiXK8+2Bjp71Wx2XhVIjJMuhxMWTakl4ZvgJ6/f79R6fxdzU9RBrHSMBPLwyhgT6YxgdaEjglmjZkI+Bg67RncTxgH14FdMu9T8MQRpBHqOjrGJ2xHHbFkxjgttBzj16HPHtU+IPEGlajp0dtZahLLcIx8pJICi59TwAOmQevPNKm1J8jVHak0ReGIhDYSkfxzuePnjH5VdMR61VaAVOjwkHIO47h3+I1Ys2O/FcDO/cz0GmXsR6Dkdeaj6HqaRbGOtIEjjrSTQJiM49O9KmEYPWlUJReGOwI/vOfnTNlhn+8/OpfN0sj7h/A0z/uxj0P51bS/BtWSX/2EI7A9ZgP/dWp8NTWmmwuZLR5lc5DYzWYW306Zgibmc9AM1u9I16CIW9mbFskhQStMxRp3dGHW5W4bUm/3Li1vreRJJEsXRcfd29arNXuVmiUrCYvgPwmtykUYUYRRx6VlfFyAXEG1QMxMPzpjwOG6d3f4OZgyqWRKujHR8yZqdzheKC8xoXI28+9etdO6kbRmuepJdndlbRDNLuzVVcPt028kHSSQR/TvRDykSyKwIJGQDQd8xXSbdF6u7OfxNdPQq5nF+qTrFRJDcLBZBw2FGFy3IUHuanjug4yCJF5Bdf8KBsY3ZNvZhg5qHzr7RNUjvrIFHiORtHB4weDx0rt3Jco8v8Ap1Uu/klugwWOSQFVdAVJ5BAHPPzo/SbgRadc6iFaNY1a3hd+N0rjBx8lyT86Y/iK01Fkku/DunM6A4fdIiknk5jU46+lV2pXFzqk0ck8gCQAiGKNdscY9FUdP1qoue1RrgqbxqbmnbLfRlxC+3pnirNid3XrVbo4xbgD61YEZdacmZ6K3XT/AN1zD2H61nNKw1ryMjJrW63Eq6PNI2MDb+tYsBrCZinML8kfympZGuC7tXxJnPA4omeQSKATgDoe9VMM56EEVM82QMnj3oZyLguQi1kELtO7Isagjex4UdyfpVHb3P8Aamt3epKCIXIWMn+UDA/x+tRaxOLpodPWYLHIdzqOrgc4+VXGn2scVuFAAwOBS48ux8uFRa2s7hcGrnTQC6uxxtdc/KqqG3eXBjiOPU1odGtx548zBzgEduKVl1OOHDZowaLNm6VL5NfFo0mpWSx+e9vAFZH8v77Ddn4T2z61c6doml6NCq2NnFCDyzAZdj6ljyan09gtmnwnn0opj8Iwv0pLyOfJqjgjitIXwmM7elJ8AqW6U1WbH3fpT/iKnjmhGDSoaFh2NNjBSVUx8IHBqQFt2NvFIls9KllfkqNc1yy0KA3V9MkQ5Cbj1rmPgbxSl94i1eWM71urhpUjUdAeP6V1u6sobxlM9vHKF6bxnFcibSX0D9sbf2fEkdvdwgsoOBuzycfSjjVAvs0d5pJur4uLWYqxzx0oDxLpFja6Olxe2lw0UMySBUBO9gCAvtmuki2mVWw69OPnWG8Vz3MfhK9F2Y3eGQOoU5OMn+hp8ckptJMCSUV0co8RazfSXMMUQS2EscpS1iAKqojZVZ/5m5wOw5xzzWd8OX62ukmGHAeRt7nPJJAxn2yTVtq1hJaCTWdQuka4MSxx2o/hBGGYnuQTj5mg9I16x1KwtdK15IreOFPIgvIkAMZGAuewyOucg98Hmj3RjPcitrcdrKzUmjnuJXI3FmJIx6+lVbRoDwoyOgrRX/hfVo4luLVFvreRSyPEcOR/yE7jxzxkVm52a3fZco8LjgrIhUj6Go5pkUWiBxgBV28VCy7cOrfEOQMd6cZUbJ3L6YzT10+9nUeVZ3LgnhkibBPbnFLk0MSZs9DdP7HiMa7Y8ttHoM1YFwfWqjw9a3dnp7QXkLRNvLorEZ2kenbnPWrInB4ri6iLU3Z3dLJPGiQnPSm7iR1po9COadkDms5qHZ4HQmlTd2CfwpVKKLSXUtKBx5LA/wDKaFbUdOJ4Vh9DV499oUpG6NOP+EVG8+gMCBCn/SKzf1OW/wDTf/A+412wTR76O1u/tUNtNMoGOFJrSw+LSbmMnTLgYYf7uhLLxDpdha+THEFA6fDR1p4htZdPlumiBVGI4GelbMOdV7vb+5zdTFyle2/5NV//ACTo0WEmLo4HIKmhb/X7PX/KnsyWSPKEnjrXNdUbz71rjGFk+6Par3ww4S2mTP8AEDXb1OmjHT+onycfS5m9RsaD79AJ9w70F0znHPSra5Cyp0BIqtMZJwRXnM0fdZ6vDkuNEUsCTx4PXse9ASWMjKsLDOMDPtkmrIDaSBn8alBUj0NO0uf0p8mPX6VZ4UuysiRY5GiUDKcZ9aZPg9egr0K8FzIknUnKt6ivJvuZHU16jHJOCaPEZouM3F+AdLOKc5dT8xU0lhAkXCkfWpIAQM9qmmYeXg9hTPBnFpgCIFz0o1QN/sT2oCxH7snPQ0fCCXyTxmhQygXxEivobwyYZZJEXHrzmssbHETLGzAY4VuRWm8QP+6tYvVyx+g/zqrjXFQhQmHUlwqWTSDplHBx+NFJYXwXdKyR+zZzV7vCqGHHqKbcXn7gjGSaCr7Duilli0ywiP2hhNdzptjfZxH8vc+tabSbOKOFHYbnxyxFZi5i85kZhk7h2962VmAsIB61g1snFKKOt9KhGbc5Kwpj2onTXxdAe9BGVQcd/Sp7Fh9pU9s1ym+T0UTYXXiyx0d4rW5u4omCA4dgODVnba2t7Cs1vKrxsOGA61yv9oWl2V3qNtcXEYZzbhBkdhW88B2MKeFbTC8BAB8q7NbcUZfJ56dPLJGgiubhgSzjrxxUjS3Bf4JAF+VSiGNegpbF9KDe/gvYiBnuT/vsfSoJJp063J+gqS9RTbkb9hPQ0PMFVVQENxy1DPO4Rui44oydWUd14huIbmWESM20ZzmuPXHiufWfHEV/IzRJHKIASeSATkn61vdVuGgvblliZyQQAveuR6lYT6ZslkTbLNMz49MnNLw6qTl7xs9PFRuJ9AxarnBkuZG+HbkSdqyM14sJ1V4gLpowXWNn5bHOAT0PvXGL3W9TtmUR3EoDdcOcVLFqV+QswnbeCG69SOea2LJBKjN6ciTWJbi5nma4xmVDhIhhU+LdtUdhnn3zms7CzfEm4hWwwB9e3+Fau/ikv7qGOxTzJJTvjGcfD1yT2A5zWfvrKayubuKWMlonxuUZQ5PHI45wceuKPI1fBULrkKttQu7aHy7a7liU8lM5XPrtPAPyq7Xx7eu8Rv7VJfLYMzwvsLDvkMGXJ46Yx261Upokl9BBdabeW0/nkD7OzhJkY5yMHg9DyDzkVBPomrwSYk024JxyUXePyzQWmHyuzSN+0ZcpnSZQwUggXQA/4cfD+Pf3qpv/ABzd3hjLWEI+7vJlZ9+05GPQVnpt8T4lRkb/AI1IP50O0ilf4cnriqk74YUZOPRr9E8QXWq3gtrlLdRHCSnlR7TkEf0J4HFXj+461gvDM/l+I7QD7sjGM49CMVv5sAkY5Fc3VfdZ0tE/bRDuO7pin5x15qMYDA+lOJ9sisR0T3vnnpSpAbhwcilRWQtv9kJ8Z+1R/wDTReneF2hvopJ7iN4wfiG2qSS11cAAyS/9ZqH7Nqx482X/AKzWRY9Z/uX+Brljkq3HUfsOjqvKRHj0qBG0mK3nACCEZzjpmuam11QDmaQ//wCw1e2dpOfDMiM3xlySSaZkyZ4qPqU+V4Mj02FW4zBLyZZbyTy/7oH4flVhpFz5M4XOA4wapX+CUqD0qeJsEe1e29KOTDs+UeRWV4825eGbWOQszHPAGKUseBu/H51W6de+ahBPxLgN8vWrNH8xR8zXk8+F45PHLtHrtPmWSCyR6YK4OMYHPWoVba45PHGKKaMjqc+9DyoetYpKjanYy4j8+H4eXXlf8KrC+4ijj5sRyOlCzRAsZU7n4lx09xXZ+m6ql6cv4PO/WdE3+tBfuTqMKKjmkwMHvTVl55qO4YHB712nI81QfYj923PVjRife+VVmnSfuiPc1aQ4LVUWXVFXrmZL2ID+CP8AU0Jtwooy/YS3rEDoAKgcfDVXwFXJBKx2H0xQ+N5BPSiGXKkUkjwo9KpdhNcA8kYGzjq4/Wr1ZNqbQaprkbfK/wCcVYK2cYHaubr37kdr6Sqg/wByYN8WSxJNG2T/ABjFVw46+tH2f365Euz0EY0h/jpGNlYXPUFSma6D4GwfCNkR3QVivGyK3hCCQ8NHJuBrYeAJQ3gywP8A6Y/Su/uvSw/k87kjWpmabgCoJZljUkmhNX1A2OnyzoAzKOBWGuPE+qTKH8uMcZxmsWXLsVLsdjx7ufBqdVvYI4hJcErGDxiqeXVVuIgljllP8VZjUtSv9UtTDOwVT1Kmora8vLS1WCEJtAxk9cVkyZsqW2PJuWDB6al/d8fguWiKyuSdzEcmubftAZ4bmzjRMqxO41r2ur8gspTaaqdX0Zb8wvePvJ6e1Fiddu6FTjfCOe4jc4YA/OmMqqG2kVsZPBNkX4jb6N/nUsHgrQp3YSiZNo/hcitPrxM7wyRndM1P7JoM8Vvb779mHkuG5wDnbjuOpwOvNZ+G7mgvJ57wfbYbgFbiORiNxzkEEdHB5GOnfgkHqdromieEN1/ZRySXTIVjMjFtgPUgHufWubanbNPcOIAkEJyREDjHPb2rRDJGXDFyxySbRm3LLIxTkpyGHBHfIx0+VF23iTU7aSJ1u5WMTbkEjbwOvZs+ppmpBLVYoowcsmSx9Mkf0oZLRpLKW5XZtiZFbLfESwOOO4+E89uPWrlw+AFyjQL491Mupmit5kUN8DKQpJAGcA9cjP1NRSeKftLRSvp2nBkJLIIgA+euePw54rPBDIpc9BgE1sNH8CXd7bpc38ZsbVhld4/eyD/hU9B7n6ZqXS5Zfb4JdA1kalqyQx6XbwxoGcvEPuKB7D1/WruVizMRxk9KIWOz0e3Fpp8IijHJHVmPqxPU0LlpG39/lXP1GXezq6XC4Lk8K46Z604A/SvQBjPbtXq4JNZkbUOUYwMUqQJ29aVXRDqh1LwnxmaI4/4hXn9reEogGLxHPuK5nBaws+HwBRM1vaRqAj8/Ou28MFKjy6zSas6M2teEFQkmLPzFCxaz4dwzCMmHPXBxWERYgUiGMsRk+ldPt7TTf7ACEpnZUnhhGrRaySfTMP4t1HR71of7MRQQeSBWeR8URf2scUjmJgV3nH40GqnPFdfDDbBI5uSW6Vl/4eXzLq4yekPA981Z72jYr0FU/h5XF87fw+U2avFQShweuMiuX9S03qztdnT+na30OJfayVJgc5xzTXQ8kYIoVgY8A9eoqaOUngk4rz8otPbJcnqMc1JboO0Rsgz8X4UwwgYxwRzmjWjDAMvX0qEgk8UlxrobakqZXz224EoNrjkjsarZZCGIPpV7ICCcYH51X3dslwu7hJfXsfnXW0mvaWzJ/k899Q+k2/UwL+P/AMGWJxEKs4ZNpzVXDHJAAGGcdwc0TJLsgYr94jArqxmmrTOFPHKLqSoH83zZ3fqNxxTyMnIqBMRqFA6VKrnuODRXwBXIguTnoaeqcc4NOAJxREFu8zAfTNVZCFLE3FvPOQSsSEj515COK1BtEjshbx9CCrn3IrLx/Dhe44rn62PTOx9Kne5DmwM56UZp5DyrjPWgJeuT930qy0ld0inbjJrk17j0V+0P8fMsXhFIcqC2MZOKvf2ezgeC7ME8KgrIftUuRBoVkoUEvIBz2wO1F+B9QMfhC1G4Z2Diu4uNPFfk89k5zNms8Q3YbS5+eAprlng3Uri/1O7F9MHiT7i4xjrWl1bVjLa3EZz9081j/B1lJcalcND2HIFcfJFyySp/Bux+3GjaiOG6u0jjQqGOB71Hp2nfavGkmnSygWMMIeU55JJ4H4AmtVb2VhZ6Kby9IR0XOT2rnGjG5vbq/wBSEkipdSHbzyU6D8q04sCVRYieZ02i78S3FrbS+RoahhHnduPHyqg0/VZL+3zcRhZ42IZfSreHTnZvQVR6nanR9SN1tPkkfvAP1rROGHHkTa4YqE8s4NJ8osptRitYGnuCERRyTQmmXi385kjP7phuB9qrLfRb7xXOLm8DQacjZjgPBk9zVra2i2Auto2pH8Cj070GXFC1KCpDMWSTTjJ8lf4o1PafLjPOMEVhp/iznJNW+pytcXbMearHQgHPFZpTtm+ENsaKK9g34LDO0YHPQelQRWN3Ndx2lrG8txORHHEi5LewHz/Sr+LT7jUrpLSzhaaeQ4VF/Mk9AB3J4FdCstNsPDETXAEc+rSRhJrlTwnGCseeg9T1PsOK048ntbkYsuL3JRAvD/hHT/C8K3WoGK71T72PvRWzeig8M3/F0Hb1p2oatPdSOAzAHqxPJoe5upLmQkk7enXtUIXAyR71my5nLhG7BplDlkQTLc5OenPSpBGRkD6VKEBwccete7fhHHSs/ZqIwvbpTQCABUrMNvHyoZmyCM/nREsczbc96VDPLnNKqollzGpBVjGSvfii1iLjK2559q2g0uADGwY+VTLYRKMBRj5V1Z6mLdnnI4HE53LaTliwjIHsKsoJLl7eOBvNC9GwetbI2MWOFH4V6tigHCj8KJ6rdSZFhadoymp2Ie2QRQYI9BVadNl2bljOa3xtl6YzTltUA+7TsWveNUgMmieR2zH6Paz2qXEswK7tqKD37mj4DtucZ6gijtTwkgRRgKM1Uhtrbh1BzTVN5Pc/JjyR2Pb8BkgBjw2KgQhTjt71M+Q5/Go2XPXg0vNpoZo0+xul1uTTS9vXwFo4EZHY16EXAPXNAxT7JBG/QnAPpRsfGRmuLlwSxz2zPTYNVDNDfAhmRSu5W49COaGEZYkhOB1o53Vx8KdeueMc1BKyoFJGQWC8e9IkqZri77IvJVec/Shr2JQECkB2zj3x1o4yck9cjPSgtX2papNk7onyp+YIx+lMw5ZY5XEXqNLjzx2yQNHEW6/WpxFg1Ck6OiuhwSAR6Gjbdg5y3Brt4c8Mytdnk9Vo8mmlUlx8jorUykdhitDpVgDIu5eANx+lBWkQc4A4HNaC3cQW8snGduBWlIwyZUySlZGAHLVm7tPLu5B2LZHyNX5YNvb+LpVXq8JXypiPvDaT8qy6yFwNv0zJty18lZKC7ZBxVvo5DSr86qiDt4GasdHJS6QH7pPOa4S+89W37DT6zpFrq/lJcxLIsa5AIzih7bQ7a0iEUMRVB0UDAq6gDyFyiZxgH8KIWCQjJWujudUceaW4yWtadDFpNy4jwwQ1lv2aCQ3t8w56f1rofiW3ZfDt4/HEbfpWI/ZbbPNJfMvqP0pb+5BR+xlv4zlmk0+GwBJlupBEoz0B6n8KurDR47WxhgEYAVRxVallNrPjUgHMVgn03t/gP1q113VF0OBfM+OeQ7Y4k5Zm9BRqT5YLUegXV7yx0azaafGeiqOSx9AO5rM/2Vq2sWFxfXyLDG/91AOqr7+9XOmeG9Qvb0atrQ3SdYYAcrEP6n3rQSrL5exk2oRgelDO5qmFDbB2ii8KyJdacLeVVWWD4WH9azHim9hgWVIioDsfrVv9nuNP1OcoSqMhyfasF4huBJeFFbIHWq3y9PkZDHF5OCldyeSTjvXtrazajdpa2qbpWB5bgKB1YnsB3NeJFJcyJDEheRztVR3NaOOOHR7Zra3YPNJgzzAffI/hH/CPz6mkxXlmyb8IOt/snh2wa3sCZJpMefcMMNJjoB/Ko54+pyaq5pnnfLHjtURcuTlifYU9cZHNSc2+C8WNR58nqqcD8qeMFaS5I7Y/WmswAB5/wpQ8eeDwDn2ppcY/OmGQDPaoSw+LoBVkHM2CSKFdmVyOmRUrOCSAMfWh2wTnioUyN2IAwAM0qjOCADkEcjNKiAs70Y+4NebD6VB5p7U4St/NWijlOVk+wAZ20sgdqiErY6175h68VOSk0SEjPSkDTVclugpl3fx2NrJPNtVEGc1dBrIvgotab/trDPHFVDn7xPSjLy4+0lLgjHmKGx86AfJJHrXUxKoI4ed3NhqPvgjc+mD8xSLAc0JA58oof4WzxUhfjGc0+JnfY2QB80Stw2xGBG7GDx3oXdxkGkH3bkHU8ismuxb8e5do6X0rN6eba+pf+RM9zIkxOA0XfHUfKo7hvPtZFVsHGVI9R0NeyMpBx86EV8NjPTke4/yrg9s9ddKgyCXzYlc9wD8qVy6PbTIed0T8Acng9B69KHikwGjX733lH6ihLy9RJFWIlnHoMYqPhhR5RnrHUZYUFvcxvDcRnDxyAqy/MfLFaiykka386H4gBz6GqrUoYNSiQXS7pAAFlVtsiewPcexoKG+TRYlRbtpoF4KyEbwO+MdR+dXdPdF0ySgskdk1aOn6SVmtVnQYWReh7diKJvJgsYjBrEaV4sttOjIdw1tId2FGSD6j1oo+MtMnkx/2kKP4zDwfpnNd7Bq8coLc6Z43WfTs2LM4xVrxReQjdIB1zzVhqGlm68N3LIP3seJE9yOo+ozVdo1za6lKfsc6TMv3lU/EvzB5FGeMHWPwu5KM6RTxFlXPJzx098Ueea9KUlzwZsEZLNGPTsoIZbezjTzSu48j4dxPrgf1pzeJdPhLRzG4iJ4EjR/D9SM4qhMpkmZnPxuck+poiNh5gj5JPPsB6mvHLQ73vySdns+lSOgaLrttgPDMr20o3EyDa3A98Vp47yCRAxHBGQR0rjFzdbSFLAgHJzVr4T8RC3vprS6ZltJPiRsZEb/L0Irqaa8a2N2Y82nUvcbvxabdvDN4Vbnyzx9Kw37Mbu3sdO1SeZtu3n/41p/Eu1/DdxJHIro0ZIZTkEYrkOnahdCOfSrSMtJdcDHyrRKXuTMyilGjpGl+I7bSNEmulVptUv5WdIk5ZiTwPYAY5qw8P6ZJ9q/tjWj51+4+Ff4Yh/Kv+Peh/CvhKDSLVJ7uXzrsjlm/h9h6CtPiP+arXiybUHHUYivCEGhLi5WZQGOFXmo8R4+9VL4g1OGytGXeFAGXJPb0o7vgFxS6M74s12OBXKMAx+FRXM2868uQsaNJLIcKq8ljReqajNql8XILDO2NAP0oqGMafEQuDcuMO/XaP5R/U96ROW5/g14obI/lj4YY9JiKpIsl264lkX7qD+Rfb1Pf5UNkySEtn517gyckg/OnAd/yFLch8IVyeLHwffvXvA6//te8jOcYpr5PTtQDUe+Zg8dK8Zx7YqBsnGDjnqK83HBz1+VCWSFhuPf0qF3PIIOc01pMdM/pURlDYB4+dQg5m5yc+majd+MZ4prOcY6gVC8hokA2emQYPPUUqCkm2Dk49cUqYosU5pHewSCacCT0zVDpviWG7cRhgzsegHAq8+0HOQB7U2Pu6Zz5Lb2iZdx7GpADjoaHE79sV4ZpMfe/Ki2SB3xXgKwcVjvHl6yW9rZAkC4lVSc9s81ommfON5rK+IIvtXiDTN/xRw7pWU9DgcfnVxxuyRzQjK5LhBt8RG4TsowPwoEvl8DtzRF426Qk1XlxyQTuJ+mK6kejiz5dhSOATk8Hg1CZ2jcpJ+NRSSZGexpsh8+IMD8acH39DTEKaCFlGOtIyc7uhqtE7IdrVMJwRVlJ10HNccBwDn+ID9a8+GVcxnBzkHHQ0EJwCKkW5jVst9SOn1rlZ9E092Pr4PQ6T6tFpQzcP58EsmGOMlXHOAefmD6VSX0jW6vMJcMOu8A81byMsoBUhuOMH9DVDf2txfXiwqoEQG52kyNv+JrAoScttcnZ9fHCDm3wUFzr1zOGEsexOm6M9foalsdKjlQX1y0kiuMpG67cj35NW02mafZ7Xkj805+ESHgn5VKW8xEDAljzhR+VHni8ft6ZkwZ1mW5dEVvbPdyCKFFXg4UDA47UVBpV4IHllj8sJ/F1zRukgLfRZAAz/Wtd4ldINMCDALc8DvWWNOLd9D5ykppfJzq2u54rtGjlaOaM5SRGKMPkRzWsvfEV/faMIJirBpA0so4MmOgIHQ55OOtZW6hZ8vFHkL3/AKUJJq7WDo5+KIjbIjHqP6Gm4pzqoPhicuPHuUpx5QffajHYhWkJyQWAHU+351Y2lzJDZK0uBcS8vn+H0H0FUxittUu7e8jm3rCCREwAbJ5GfX1p1xqUao4YnjnjnNTbXBs3RkrDbm+Plnb8Tudqj1NXHhl4XjHmc4Y7m9WrD75JW8xztYcrg52/51qPDqz2mmAznaRnAPXk5yfemVtoQ5KdpGuurlbfw7fW0RMkYkG0H+AEc/mPzqs8B6ZBNq8l6xBES7VP5/4VQ3XiKTTZSwnUCUiMlxuzxnp3+taHStdu/JaaGSPZj7yxqAT9BzToyjuTkZcmGdOmdIzD6mlvhHqaznhvXH1mxnaZFWe3l8qQoMK3AIP4VcNIEUsxwqjJJ7CunDBjlHcjmTzTjLax19fwWdu0p6gcZrkHiPXJdXujDESYg2MDqxqy8U+JW1Cc2VnuZnO34ew9B71nUVLJSEbdcEYZx0X1C/41z881bjDo6Gng63T7JIIVslycG5IxnORGO4Hv716FJGTj5UxASwJ+VT7gFBP/AOVlbNsY/J4BxxkU12Ga8Z8dx/jULzepFCMRIXAPNRlsZIP0qJ5AMjP49qjaTHOaqyyRn+I4zn9aiZzg5qIuSeT88VG8h7ZqqJY95MHrULuMdaY79eahaXknP50SQDkSGU9aFll5wpznsKbJMWGB9aYXSFC7sB6k06MTPOY7yhnc5yR27UqqLzVHlysOVX17mlT1hk+TK88U+DbeHtTePy2LhC3FdNsbjzoVZWDY7ivn+21Fx/ASB6HpXWPDXiSyezit9yoVXHLUhx2O30G36keOzZh2xnNOWUKMnmgY51ugDHIuKleCbb2I9jTYu+UzLJNOmiWSdGOQAKrrtI5btJs52qF/OnyQz84jNBLFKk0hkRlBAxmnQ+5Ccn2sEvp8O5HrigXO1AR0xUuoP++ZfU1CB+5YfhW5M5rPPMJXP4V7HL5cgcDIPBHqKj2nyl5696iZyjYI4NFYLQVNEA2Ryp5U1C0TdqJhPnwlO6/dpinGQexq7AaAZI5RyOaj82RRhlNWyoGHUZrwwAjLACrJQBHIO2RRB3hC+SQBnFFfZgH2hRn1p0yrBau7dFGaGbUIuTChB5JqC8mFuGvtS162tyu8GTO1OgAGa1cCx28vlli7Zwcdazlvem3vr25jjDSJbkLk4HLAHn61XSavdRXoZ0/fKW81FB4wTxknngZzXnckMuoVo9dB4tNUWb+0hJ1aHH3cg5I689Kv/FcTSWsZBJUZzj8aoPCN2NQ1KNvvZTd0/OtT4hXbosrAHIOBx0pWLG/Rkn2HlyfrRoxjfubRd2AT37CqfV9ITUNNlkt5QZ0BYJ/N8qC1rWJ3b7NapvkRCzD0A5P5VVWWuXbXCpsUjjOOoPcjHapg0+VR9RF58+Jy9J+SbwtcxsTDI7RyYwTnGMdD9Kj8RwSzRNPExV4z+9jX+L/iH9fxoGHdbeIJY9u1t3T/AF86s7+82XkhUjKtu+hANbOY5LXnky1eOv4BNG0uWFo7u8ldACGSHPX/AJvT5VqJNdRIG3NtRBkk1ltRmaFVnjaV4XHJJzg+hqhuLyW4+FmIUdFpixyyS3MjzQww2x7LG4uLzxDqkcVuhOTiJM9B3JP5k10izcaTo8FiJEk8lMM6jG89SeaxXhKa1him8xtkhPLA4JA6DPpmvNW8SjMkVpk84DE5xVzTk9sVwiY3GEPUm7bO2/s8ZLvQrkxtD5gu33qHBf7q4JHX2p/i3V4rO2Nmjl3c4cJ/9c9B7n6VwnwhfapZ6o1xYyvHjmSXOAvz9c+netdqut3eqzhpWARBhURdqj3wO9OlmeOO2zLjw+rPfRArpbmXyiWllyZJW6t7D0H616g3YyeagRCRzyaLRMJkisLdnUjHaSgjB4/Ko3n4IzyaZJIBznGO9DPJnkdqFhEjTn6UxpN3f3qBpM4/OoyTnkjrzVF2TGUgnPQ0xnxioi3B4rwt056VRW4RfvTGk/1iopJR9fWh2mPbkmmKNipTolllA/ioYyMenSoZ50gG+YkseijqaqLi9luCQfhT+UGtEMRlyZ6LKfUY4eEw79MDoKr5p3uMl2PsOwoU9qehz1NaYQijHPJKQtuPTFKnEdKVOoXZbQeUrbRjBFErFt49O+aq43+H3FWURMgUk8hea5800dDHJMvdJ1qazfy1kcr23HpXRNH1J76HBkO8D161yuC3eWQNH1HX3rZeHJhDcQjzOWGCvvS4LbJNF5Vui0bfdKOfNNMnhlFr5zEtgjjFTQRNK4yfhonUPghEKc544osmVxyRjH5McYXjk5GH1PmQMDnPNNjf4Sp7ip9XgaJ0AVscAHFAs+2XB7V1U7RyZKmTPjC49OlQyLvK+1eSyZCcjHbFOD5HFWVQ+Hej7l9alnI8zK9xz86H34PWlvol0CyXcR0PNPExIAbnvQ+73p455qyghZmx3xQmq3mLQw93Vj8sDNEIjZBPAP51U63lJZFIx5UOR6nfxWTWz24mvk3fTce/UJ/HJUaOY21RbWZRsuYpIDu75AwKin8MahHesqSK6OfL3E/EV9/ar3wnZwTSfaJI90yMdhJ4XI649a6Dpmixk/aZeSTmuYo5YKLh1I7c8mHJKUZdxK/wjoZ0i0LyIVYqFQMOdo7/AFrQzxx3EDxSLlGGDU0nAJHTtUAJ+7mjrbwLct3Jx/xD4Vli1T4x5ayHl8cexFRWOjx6bFLM2WfByxHQetdavrGK8j8uZcj1rG+IdNj07Sr8nO1bdyOevwmlZFkVR/tH45Y/ur3HL0mGoeI3nU4UyhwT6CiNTc/bpXAIyBx68UJoER+1+aR8KDcalvpi8uW4wMYHzrTJL1El4Rmi36bb8sjtpgsphl+KGRCjL7dR9c1WXMBt5imcjqp9RUzSLjIIzXt+Qxt8fe8vn6kmnR4YiXMQIEjuas9J0eTUmMjkx2yHDyY5PsPU/pUmk6M15ie43JbA9uC/sPb3rUgCNEREVUXhVAwAPagy5lHhdjcGnc+ZdHiJHDClvBGI4V+6o559T6mpo484rxEO7n86IAC1jbbds6cYqPCH428k+9eSSYGV6/pUUkwHTpQ5lJA6VVl0Pkk3HHNQGQZ46UxnxnJ/Go2fAGCCDzxUqyrHuxPTrUZkPJ449e9ML9cfjUZbnj8KNRAcqJWkyvSoXm4A4pjHt+lC3FxDbnMrfF/KvU0yOMTPJSJS5bPp3+VCXF7FFbkxSq0p4UKM496r7m+luMrnZH/KP60IOtaY467MU8zfRaaoiMkM8Y+GSNWIz0bGCPyz9arKsmlWe2jihPSP94p9s8/nVbTmZ0OI/dr8zxXgzninxjdG444+KmqcGokWSDoN350qcDkDpSp1C7JI87ue9FJM0UyZ6Z59xXXbf9iVghBn1y6fH/lwKv65qyg/Y14cRg013qUx95FUfkKyODZoWRI5/pxjRnfIxtz0oc6iqXkLx/CA43fPNdhi/Z54chUj7LcOMYO+dqkj8D+FYDldFt2Oc5csx/OlLBK7Y16mNUh2moPsizMeCoIqGW43SHGMDvV2sUEMQijhRUUYCgcComEaDiNfwFViwZIycpsTPJFx2xRmr34rWY99tYEX863jJJaysvTzFQ11G9AliK4AqmeyVjy5+laVafDE7YuNNGOY/CpAPJycjFSRtIzKqKzMxwFHJJ9K0zaVbv8AeY/hROnaZbWeoRXSsSyZ2g9ASOtOWQQ8HwZGYyxXRt5EdJg20xkfFn0xUJulB5YDBxXRUFu+oGZ7OMzYOJioz+NCXXhnSbx2Z7GPk/wtg+5olkBenMGNQg7yoMe9WNlPE5OAXP8ADgZFW9x4T0XTYGujphmAZQBtLbecZx3rR2FpEzKqBUUj7yqMfhU9VFf01mRhjvJHcrazEEcHbVP4ht5Y7VJp0aOVlEJDfxAHdmupG3dcBl5I9awf7Q4PL+wx7tu7e7egHAzWXWS3Yjb9PxennTK3wY0cs1xb7gSqhxkHHXB/UV0uCTybJEfghS307VybwtMY/EdrGq4SUNGFxycg4J+oFdQ1GYpbmWMAsUyFPHPpWeDvGvwbcsKzN/JU6j4w0mwuXt7u72OoByASOecfOq1/H2jLefZvOyCQBICNp/yqqudEsLya4vrmCOZ5H8wJIPhT4QCcDrnGaY/h3R8+T9it40UKysq4ZcjOc9+ver9ppjpMrVOkb2OcSRbh8QPQ1mfH9vJP4VvZIWKvEi7wP4k3DIqx0i8M1uqs2WHGMc/6NVXjy9WHQzZKwEt5IBtBwfLTliPqAKFVViZwcZOPk5HBfzRQGC3g2sevGK9XTr67Xc7qg9TVzbWicMy/hRzAABVAFBLNT9qHR0tr3MoLXw6hkzc3TBR2jTJP41cLpulJHxZmaX/zZ5Ccf+0YFSpGc1KOQMULzzYS0mNCUFj2x0wOw9Papgi/LA700LtX3pGQA0o0JKhxIU9qjaT3xjpTHcEn1qJmxip2TgdI5JzUW7HVjTS3NRljjv1olEXKVHrvke9R8nJqZYHc/CrH0AGTUFzMlqzxsrtKi7jGBg4+Zp0YNmeeVIcRkZ7+1QTSxxMA7Ybso5Jqrk1ee4bamIUPZep+tNVtvxbsnrT44vkyz1H+0Ma4kkYoF8sdjnmqSSNmkbblhnr3o2W5ZkLKckcGoUfyI9x5JOR706MUuEZpSb5YGRgkEYNeVJLJ5khbGM1HVvsoJtNzO8K/71dv55/pTLmIQXMkYOQrEZryOTy2DDtRtxOrBQbK3BKj4kBGcD59fWrrjgryARvsbOAa8OVNE7U80IYlU4zxmvbiKOJ1RldTgZAwaumSwYOR0pU8iLPwmT6gUqu2Tg+vpJxGhZm4HYDr7VFFfpNLNEMgwYWQjpvPJA+X61VajqLRLm3w8u4xwKOcv3b5L+tT2FqtjZpFks33nY927mmOCUbfbEbrlS6LLeG6E/jTGBPalHjb86cfnSxhA4IFBT79x+I4o5xkmhZUYihZYEyZPJJrzyl6YqUqc4r0LULIhAn8op626Z6AVKFFSAYq6RVkQtlpC0XNTjrTgQO4qEIfscbDDZI+dTwwxwMGRcMOhr0MPWnBh6GqotHrAE5IrK+M9Em1q0ga1QtJDuBTpuBx09+OnvWqyfSlyfShnBTjtYUJuEtyOceFPB17baouo6ghiETboo85Z2xgE+gGfqcVea1q+n24+zPMSykglV3Kp9CR3+XSrXxJeS2WhTyQsRIxEYYcFQc5Irmmt2cNtZwzRZJVwJDnrnufXmssksa2I34k8z9WTrwixvYZbRPvL9nlGYpFOUfPYHpn2oG+v4o5N7yKEKopAOSSFAIwO9Vllr0+nCSAtHLaS/3lvOu+NhjrjsfcVJFrdjDJHLbaTpsMw5yEZiDnsCcf/lApRo3vUZU+lZpY9Ri0TTlvrxSgmwYYSMSOPXHYe5rF6lqN3rd893d4BOBGi9I1HQD/AFzTrueTUbpri4meaZ+WZzn/AEKSx8AYHFBKfhFKLlLfLs9iG3BOOle4DMc9qTcHrxmvASO9KaG/glAAApfd4pm/IzTXOBx9MmoiNnryD5VGXznJxUTZwc9femZdzhRRKIpzocznHHzppYnp8jV7o/hHU9XAlVVggP8AvpsgH5Dq36e9WOp+AtRhmgj02dZUZcyzOApBz2HOB+dOjibM2TUxiY+V44U3TyKinpu6n5DvQZ1TbnyIAAOd0nJ/DoPzrY6t+zqKz0W4uXvDLcR5cyOO3YVi9N0241HUotPsonnuJm8tFUfiT8qfHGoqzHPPKfBfeGFuZk+2SylyeSrNwR6UH4ph2PDqUP0z3HamXF1/srLc6dcW9xHexsUaCRSuPme4PUYzVnCB4i8BCSMrJd2QxcIOu3cdrfhxVKMlKw8mSEoKK7Of3KrHO3l5CH4l+VR+YeOTxU90hVF3DlSVodVDMASBnuaeZAy3CFG9O4qK6lVztXoKimURSFUfcPUVHUIO3DYF2jOetNpV7ioQ8rX+HFiudAuYZI0fy7gN8Sg4BX/KsjWo8IPmPUYeOUR+fZsf1puH70Ly/YDXVrGsuUTbx/CccUBOgdtzYyAB6Vb3gIkcHnk1WS4BH51plFCYyYCy7TwPzpU9x/hSpLSHJn0TbbLnxNHKnJSPy41A+GKIckD1JOCWPyFaUdRk0FY6elinAG5vvEnJPzNHDk4OPpUyz3PgDHDauSZWBGQCKWf9ZrzBI65FIjA5pdMYeMSfSoZM89KlNQuMDOKlMgO2c9q8APr+VesPxrzNUWehfc04AA9/xrzd70s81CDwF9BTunTAqPNOB96og8NThzUY4PqKeGA61CDwTTvrTAaRaoWMuraC8tpLa4TfFIMFen1B7Gue+INCEQeKG7aW3A+JJYx19Bg8/lXQpH2xswPasjrDFm2KudxCgepPA/Ok5YxfY/BknHhPg55p/hg61qhjE8y2sJzOcBSPRR7n9K28GjadZxfZ7aCOJQADt6/U9TRlpp0dhA8cbY+JiW7u3QsfmRgegAqPTbmIWjNIQ8jSyMQeoAO0fp+dAqSSHU22zGa9YC31dQnA8sNx35IoIkKuKs/F2oW76zarAwOLTLMrAjlzgfkao2mLIWBrPlT3G3BJbB8jjFMWTj4jmoPNySK8ZsnrQbQ3PyFGUetNLknjmhw+Pn71LCrzzRxJjfIwVV6ZJolAXLMSY3YyfoO9XWm28FlqFqt1GCZCcIwzg9sipLS2tNPG7LSXI4LOMbfkP69aG+2x/wC0mmrvXd5oUqTzzx/WtEcdIzzyX2dVs38yFTgjI70SQMe9D2YHlLgjp2NTu+QB0FORhfZlvHN/FZeF70O6h5Yykak/eY1g/wBmGqf2f430w7o1SWbyGPqHG3n8RXUPF3gy28S+DJJWJi1C0El1BJj7wC8ofYhePQ1yLR9MWIRXSr8Qw6/PqPzxQ5ZOND9Pj9ROjvHjjwNpnjfTvLuAINRiGILtR8S/8LDuvt+FcU8LafqHgvx+2ia1CYVvI2g9Ulz9xlPcZ/XFfR9tMup6NZ6rCS0VzEsh9UJHIP1zVLruh6f4itFttQTDxMJLedP7y3cHIZT+o6GnupK0ZOYumcs8S+DNMi8L6vPBDidY/PQjqpQjI+WM1xqOFpMkdBX03PtWQ2900cxK7JiowrgjDce/pXDb7RjpuqXVgy828rID6jsfwxS26JJ0ZxbMnuamWwHHU1eR2WO1TC06ECgcgHMpBp8eMMpr0aKJOUYitCLEEAmpFgVMY6VW5g7zM/2DPnhhirvw9YmyuZlYcyQMv6GrBU/CibZNsyke4/EUeObU0ypSbi0Z+/UNK2MevWqiQdSOvftV9qCoJMY7DpVNInJyAcHqa6EuwI9AEnOPzpV7IO1KlDkfWxkwMnGBTDMpIwfyoN72IDKTtn61H/aEZbmRz7AE5pvBCw8znFQzSOCQkRPv2oU3rH+5tpXPqyYFeGe9fpa4+ZA/rVECEaRj8YAprNvYkHCrwPnSkk2ggHkjn2pABUAzSsk/CLSIZGOcZFRkn2qRzzz+FRfSkhiJpBsdzUiQPIhfhY16uTgD2pjYU4AZj6tx/nVEFuOOnX1NOD80gjd/JHsVJ/rSztBZ4kKjqYyQcfI1CDw/0p2QVx1qA7c/CxYHoTSD47mpZAkHHemtIRx2qHf700kVCUPlfMZxVHcxESCZeTG24DGckcj88VcHlG+VVzFtxwBSp8jsZnr3VriExxW9sbpTw+HCGM+mMZwcnn2qk8SXtgmmqsySrLMWcQRnG44AJJ4wD8u1aiays9Vu4obxGy244ilaN0YDIIZfl+dDHwDojXLTSy6jMW5YSXAJPzbbn86BQb5HvJGLpo5TCGklaVht7AAYAHYD2FG7iF29veurp4S8PRxhf7JgfHd2dj+JamP4P8PS5H9mqh9Y5XX/APtVvA3yUtTFdI5SO/GDXuCWCLlnJwFAySfYV07/AGJ0kcJZbsfzzOf60ZaeExB8Nrb2tvnglRgn69apYWW9Sjndt4evZWVp8QJ1IPLfh2Pzq6t7GGxBMECmRVO1nPOfXNdBt/C8KgedK0jfyqMVTawuk2xeGABrnoViG4j5noKYsdCfWtnPdTl1KZHZrlYeCAkYG4/M/wCFUnhTTp7nxXbyIA/2dvOkL5PA/qSa3smnpdsFe3AVuNxOCPwq60jQ7HS4ttuhyxyzk5Zj6k1VNMOWSLjz2XenyEoA8ZU/lRp4lBb7vp7U23ZTGB+dNmyZFx0xzRoQ+QvTvE1tPoEMd7L5Oo26tE3moSkygkYOOnHf3rFxeGtxCadc2n2X/dtIzb1X0IxzgcUtT3RalOo6bunzGaBhkltZdwLBGOcelVKKkqkHjySxtuPk6nod8mh2VvZQ5kghjCFWPL+p9jyaMv4oWjW7tWY2snb/AMtvQ+lYaw1EuoEh+IdDVtDq8lqkgRsrIu11YZVqaqEO2C3trGJ965yTgjP9KxfjrRXhlg1PBKSKIZH29x90n5jj6CtZJc7mCngdqORhLE0MyLLDIu10cZDA9QR3oZJPgqSbRxlY2C8U8oBjGa1PiTwq2mb7uwDy2I5aM8tD/ivv27+tZ1SGHIwaztNOmIaoeAPLHemmIYznr2py52mvQPXiqsoaIgO1PRdpBz0Oa9JGeDTh92pZCl1IBZXA/mPNUsnOR+FX+rJ+8BHVlB4/17VQzcSN/rFdVvckyQ6K+QD060q9m6cUqW+xiPqhpgozg/8ASaHM7Z4jlOc/dWgylzJ8f23g8ZRaYLNWP72ed/m2BTGwqDXuin3lCcfxyKPyGalSYNCsmVwRnIPFAJZ26sR5CY9WbcT9Kmkk3YjHQct/QUMpUrLochLv09zUjvgfDj2rxF2rnv1NeHODjGOoNZm7DIiT35pu7rTpOO9QFxngihLCnv44Y2kkUlIIx5SAZGT1PzrOTanPPKX8zZnsDVxuPr1pu2Pdkomf+UVGyUVsGoXAYAZl+QyatElleLDJ5e4YIJ5xTtwAwAB8hTC2apEHb8HA/CvQ3rUfTpx9abnqcn61ZAhWzSY8VCGPGCK93cVCDwT5THP+sUGVG9iTRJkVY9p7gt+eKCgkWXfnqrlfyBFLl2Nxp1Y6IxC8ZQo83y94OOozg/0/GiGYgUHFNE15Kq8vEgDH0yen5ZqVpecYpkegMialTPTK2MEYz6GnxN5jhOQe3vQx5BINSxsUII5IokwGuA+IMH2kfEDhhR6MEiyT9BQcsZSOK4XmNgASSevb/XtVXqV829khbHyonwCuRa3qt1fA2NjM0MeD5ssZwfTGfxqiWCPT50tLZBLMV3MWJ+Eep9z2FJbie0uDIsQlQjBUDkUNHqaRalPetuME4Hw8Aqy8D8qzynzybYYrXBeW9k8pBkADeg6VZ28KIMcZrP8A+0IleJbOF3UjMjMNu329zR6XJxnOCeuKtMTJUXRkijXOaja5QKSCC35VUtc7up56VE1yQOBmiAG3EeZnkZgzscnihyu7ggYqRpCxyabn15qyHkZ8mQZ6etHTXAKDDAnHQUHjOR2poUg7W+lQgda3A+0IXQOgPK7sbvr2q2ARFEkHMR4IPVD71R26HcDxVpE7RsCDg9Pn7USBZYxTMV4OAetY/X/CYUveaamR1ktlHT3Qfqv4elacMoUsg+Huv8v+VSBs4qSipKmC42coSJuWHT0r3yyT6Zrb6xoSXTtc2wC3B5Zegk/wP61lXUxtsZSrA4IYYIPoazyg0Z3FpgnksAakQRbMSJk+1OcSBsdBUbAgdRQJPyXKl0V2smNDEY1baQV57GsxM2ScYNajV1LWJYAZRgfpWOnYg8Y5rfjncESKsbLzn0+VKomk3AgnmlV2Mo+kmuyz4G9R/KyqCfzz+VRiSR8Ab2O7nk8e3wgA4+dMMtsCSZ5m7/Cu3+gp9sYJnEkSEFDgsxyc4zjP15FFYdBi4gi2qOB7k8/WvY1PA7k5NQBxI+eqr09zUyYHJ7+tKm23QSJy+MkgZI7UxpSevAppZd27dyKXAHIOaBpljZPvc9KiJA4H5U5mHXioy30qiHjZ9QKb97k8n9KY74BCj3NJSecD6UJY4H3zSB9+velx2Fece1WUP3cYpHpTcA07tyKsgiQp5/SvMg8ivSMnmvGGBUIMkw3I/kAH4mgZ4kikL7ypkwgVepPOMe/WiZEDHJLZxjg8UNa2FtazyToHaV+C8khcgegz0HyoNrbGxybVwSW1nFaROsYO6Rt7szZLH5+1PK57VKBn2pEY96ZVC223bIguB3pZCnjNJnCjk1E0gI4qii0TW4Y9ButPmRmdz+7P8o68e4I/A1nizb23dc8+9PdfMbgZwetNaNiAOePSpdlpDg2MHHPyqKeGOZizKCx7mneXzkAA9qcFA6849aphJgyQeX05xUoJB5zUjcelMPJqEbsQJxSPpXo6V4cVCjzOemDilux2pcU1/aoQfvwaROeDUSkMSOaePeoUGwKQoLEFf5qMB5AA5x0zVdDPs4P3T2oqAOx+AK8h+4CwAx6knpRIphHmFW+E/EPel55UZHA7j0+VV8kl0pPmWoI6nZIGIqFdStlYCR3hP8rocij2sGy284ke1Ver6ZHqKb1YR3IHDno3s3+PaiTLbxsM3G0nor4GT7c17vzjuT2FC1fDI0mY5hJA7QXClXXgg9qgkTuDxWt1CyivYtr/AAyqPgccke3uKys0M1pc+VOuCPwYeopMo0LcfDAbhQ0DxddykVirlCrEZwa3csaud0f4Vkdag8m8cAcHn8aZhfaKScWURPPNKvZQM+/zpUyxp9FQWduELT277t2AGbOfwqS4uEtUWONAC33QowBzj+tKlTiE8UmR98ADoApNSLIWJOcqDgZGOe9KlQkHZ5A9f0pxbilSpM3yWiKRsn7xB9jUO8/EcH2zSpUBYwAtkkYxSQ/wgn8aVKqLHZC8bqeAO9KlURB9e4zxmlSoij2vCB6nPpSpVCEbR9P60zy9pycUqVQsY7gDgciomlJyQaVKqshGwZgcqSB3xUPDH2pUqoseGGOOB6Ut3FKlVoojZ89BTC2RwKVKoWhZzx3pY5pUqhDzGBSzSpVCDe+a8xx8RpUqhB6rjtS2juaVKoURuViUu7qiLyzE9BWYXxHqOo6z5Vk/lwIxWNU6v7sev0pUq36OEXcmhOVtIv8AUrq80+eBdQmljZojI22PzF24yCc9Oh7/AEqa0n069whupZXOP3czlevONowPpSpUU4JrcCm+gq5sLf8As+5jht4kZonwVjAOcZHPXqBXkVx5saSH+NQ4+ozSpVll0MXYQjKx+Lnihb+zS6j8uZSR/C46qfWlSpbCqzI3trNYTASDKn7kg6N/n7VnvEKiZYpVX4vutjv6UqVBjXvoS+ODJyjmlSpUxjUf/9k=", "br-oakwood": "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", "pet-biscuit": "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", "pet-cleopatra": "/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/2wBDAQkJCQwLDBgNDRgyIRwhMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjL/wAARCADwAWgDASIAAhEBAxEB/8QAHAAAAgIDAQEAAAAAAAAAAAAABAUDBgABAgcI/8QARBAAAgEDAgMGAwUGBAUEAgMAAQIDAAQREiEFMUEGEyJRYXEygZEUI6GxwQcVQlLR8GJy4fEzQ4KSoiREssIWNGNzg//EABkBAAMBAQEAAAAAAAAAAAAAAAABAgMEBf/EACMRAQEBAQACAgIDAAMAAAAAAAABEQIhMQMSBEEiUWEyM3H/2gAMAwEAAhEDEQA/APR5T4q7Ucq4mUhjWo36V5/V/k4LPIxOVD3n/CO/Spo84NR3QzEanrpfM8vP+M//ALIPrUUB8NE8bXE/zoSA7VD3vx/+uCuldwf8aowa6jOJRQ069VZLTSI6x9yRUdkoMTO76I1GpnPJR5mkN720tYpGSy4d34BwJZnIDc+g5Daurib5ePebe7iwA4rRXbNILftlYu2LuykgOMl4H1qP+k7/AI0/hlhurdZ7aVZoGO0ijb2PkfQ1o1+1k8uXj1KaQcQi0uatBXCZpJxGPJJrD5PMbfB8v8iD0rQTVzogxZblXLAJ9a558d6r0OvlkhlwciFyT0qxxcaSPI1YqlfaigIU86hNwzk+I713/Fx9eceZ83f3616AvaGNFJ1dKDuO2RRSqHkKpYaQruxod8+dbS2McWlO0twzazKfPnXNxx+6nXAlPLzqqqHHImmEMZMeae0sMhxOaNc96cgedQtxm5yfvGPzpdcEqPah0ulwQ3OjTw6h4tNnJc/WuzxaSSUEudvWk0cgZufOuJJRHJRoxZ14zI5ALHb1oiDjh70BnOB61Sp7148EUI/EnD7kjNH2GPVW7UoiaVfflzotO00aRgtJXjknEXAzqNdnisjxgazmn9y+j26347FOAAwpvBMsiAg14fwjjjxuFZjmvQuE8bXuF1PvT560rMXUMCayltnerMMlqMSdGOAwqkpiBWjis1A8jXJYUBwc5qNsk1KOVRu2FzSNpQc12x2AoEXX3mM1OJNRpipicKaiA1GunOAKwEBaZNFcVyUz1rotvXOrNAchMVlbY+GspkU3C70MudW1HTJqqFE8W9eR8v8AyY2JIwcVu4X7o1KiV1NHmI1nRLleecfGJM+tLIG2pz2kTST70hgbaple7+N5+MerbV3FvKBQytU9uwNwoo1t1P40d2guGtOy7IpINxIIsgdMZOfSqPpZlfCsc+JscsZ/051bu2Td1wTh7EeEzPzOBnRVbj0yQjUWaUnHLyG5+XT3rsl/jHm/HNpXLbSImtcBieYOxPp+X1qG04zxHhF138Ny0cpOptByp6YKnmMe9NrqIuSfCCceJtgPICoHs+83Cqw1YBY7+m3yqftY6fpzYuPBO2cPGFNvcJHBdAjSynEcmeQHk23LkfStcQ4iuplwQQSCGGCPcdKo13ZuRIIBoEZxp3Hv8vz5+WDuHcUN832K+c/aztDO7bED+Fj18s9Kvm82sOvhvH8obfbdZ2riSVmXIrcfD5xIFZGRuoYYIpkvCX0gk/KuicYxvdvsk71m2wc1JErDcjFNG4doPhFQtaylxgbCqyp0KdQJ8qxE1NvRUsEun4cAUFr0MR5UsAwrFGm9cNdoqaVIpbcSswJyaWTXEkZ3NKmezSqU570slOSSKDN6Tjc1huNRyTS08Tx3hRudTG5VzqJ3pa+CurNQIzk89qNPDV5dYzzFLrqQSNt0rsXIC6TQ87rqyKCxuGXJ0tW86ZfSht9Jda5juQ8gDdKDOrdlzkc6d2XEnjIUscVVhLhgVNHxT5AOd6JRZr0G0460SABqMj49MTlTmvPhfN4QDR8PFlhQKTvWk6RY9Jte0YCYc70XDx6OV8ZrzuO+V1B1c6Kiv0U+E/jVanHp8d5E6/Fua6eRGXntVCg4k4UEP+NFjjb6cE4plixkoHJBFERSqSADVMl4swJOupLbjDA41VOGuUky5wTXSuGGxqpTcSlzqDbV3BxzC+I0xi0FhnGa6GBVdj4wjvu1Hx3qONmo0sMmfbArKFWQHBzWU9LE3c6hWLbYPKjkQaa60jyry/kl+zntoVYduVbkizGdulE6a5YbGsrEvPO1UOEY4qoRHnV+7VxfcSfOqBGME1Ee9+Dd+MUrbVPab3Se9DJRdqjLKr+W9E8urvxzRvbiIjstZyj+C6Cnfoynb51TrK51kKeTgZz+O3PPL0q8ccdeI9lrq3Ge8iAmQDqVPL2wTXnlpILdgpUq2CCT5Dnn57DzyK7eZfrNeV8V83T4yK8zDu8tsNZA2B8uePpXc8auFgTUudmb0Pp1Pnz2oJcwhZO+MsuCwGrSoPTPkPWirNykDzyMrSEAkAYCj/X8qMbaAulb7S7qHwTkLo333G1Jr6PMp20OD4lH60z4iXSCSXSCZX3IXc4Jzn5Y5UrmOmFhJ8WQMHcrnkP9KjPLbnrx5O+C9qI7N47a9kMtsfCrgeKPPLfy8/wq6Wl9ZXlxJZxXKG7jALQk4YgjIZf5lPmK8fltW8TKxIIyvmKLtpze2UPetIl5Zf8AClVsEITyzz2O/wAzW3Hy3iefLH5PhnV8PXpYfDsBXAjCqdhVH4f234hw9e64jbDiEYOFlD93IPc4w3vzq4cG4/w3j8LyWfeJJFvNBKAHj9dtiPUV1cfLx16cvfxd8e43JGZARo2pbdcN7wgIpBqy/dMuVINdrHC67r4hWmRntUu44WQmNBJpRd8LJG2c9a9JaCKTwBdyOdAT8DDIxU4JqLxP0c6eXzW7K2gDlUBVhnyFXm87OiJHfBZvIVU5+GXQLOUIXO2elZ3mxpOi9Zs7VppcbCi24bJHCZW28qXSxlDsc1OGlxnAqCQsHxjapY5NwDzruZVKEbZpaEcRGgigJVKS5FSiQqSM1OtsZl1UEit5z1plDJr2B5UELYqDXMbvHyPKgzQSEE+lD9+7SjJ2BrUM6kHPOtEgkkUBYrANMo8WBTRIVj8ZaqnFdyIo0sQKZw3TSxY1mrlicNxxIRvpVtqkkvMx6tRzSZIwXySTTJIFlUA1c8lUtrctcvpOcU2MQRMod6CtbQRbjlRSks2mqSjN7IPASTW0kYjNT/Zk+LGTQsk+liirUqcTXLpKMEiioeLSxEbmgm3PiqPYsMcqCWS3467Dc1lV7WwYBOVZVE9njI013isW208ia67thXL38Vt1heHBrk1IUNcMCOYrk+Tiz2izFR7ULmB686VfvCK9O7RxF4HABO3SqDHYSd5kqRv1FY8823w9j8HuTjy5igzg1OwMWKMFuUQbVC0DSOARtmu/4fx880vn/It8RLZxPK2hgDHKpjbPkwwa85lhawv3glOqSGR4iJBuMEf18+leov8A+kt10EZ57mqJ25iIlHEVidVut3ddgWGxHsRgV0fJzJJjl+Pry57zvokVSCWOpiNxsPPoAPxqaN2mUxNlEZtlbOonz+lKba6dpBFDpCoNzjl/oBj60yssYExYkhAuVPU8hk79edc+N9E3EbPbqIowZlcIB0TPU+wyaV3dio4PKSQqsygFiM55knHXxDHvTjuO9shGxVWlZJpgNsjOMfgdqg4i0SoVcFu6iMrYOxOfCAPXb5DFTip0rNwBDAyFhlfixnbPTf33qPhyxJG8s0jCMAZGckjON8+/4Gu7i3DiPVKx7yJpXJHwrq+I/wDkR5k0q4hMVka3I0cnKL/AeQU+w29yaf1O9Hk/FLR7krFaQKmoKW3yNt/ypvbXcIEF1ZrHacThXMbLskincxt5qf1rzhJmSUAHG+cUfHduPvCMYA5bZIqpziOutj3G04jZXADoe6wAzKTupI3Hy5UwhubNS+mTUc4NePWvHhJa6A2JCfFk7kcwPbNPuE3c62dxcMrZbCqOvrWv2rDHoiyLLIrxvpU8wedErJrCrnzyT+FUawv3hRnlLjTn688U4h4o0QLydAdgNvOqnVKw9kKFihTnzPOh5uHwTxmMopJ6UtPEcyxuxJVgARjlvRyS/fmSIliF8O/SrnRWFHE+z7TR6B4VHQVUrzs6YpQsYYL1Y16SLxXID79K1JZwXeQcBaVkolrx24tGSc6F8K7E+tCPrDlTXql12Zg7thGm2cmq7xXs1IkWY0w3liovCp0ossWnBzz6UVbzFUA6URNw+WGQK6HUa7WxY4AG9TVOWZSvPc0MYz0Gxoia2aFdZ9hW4nUsoakAQhcNneiolOMMMCjX7pt1xtQjsWOBsKAnMKaQFrqNJEbbOKjtWVXyxpms0bDIFAbgchctzphazZO5xSK4uCJRjlWG8OQFJqpSsXBLnTtnauvtQjOoUitJCy+Jq4muyGKA1X2Th+vEwzFTUFxxCNThcFqrzXDpgjJkf4QOfvULXBD4Zhnrilp4eT3mAANyfKiLR1CFpOdKLaaIkF2ziipb+DThSAaejDIT62wu1ZSh55IVGsiLPLX8R9l51lVpY+kMCs0g1lZmpJmgeVcmMHpWy2BWu8GKeaVkCXFlHKPEtU/jyw2WcACrhf38VpCXdgNq8t47xgcRuZAGwo2FH15k9FzcuRCL/vpdKipdZjBYjnSyzAVwxzjzqW9uQAU148jWk8QXzXNzeuzFQcihLqBr/gs9uGzKjd7Gc8tt/wC/ShizsdQznP1ou01JeKp0hmx61F8qnhQ7aX7PqRkyunBB56hzBHpvTmzuU0Aag0+rO+4XPmfqaU9orZuF8anWSM90+WRlJC4J+L+ordrdqkKtBGFnfq38Ixuw9fLyrnxvLqyJdRySfZhl5ZSO8OcbnYD6DG3LelzzLdJK4cJHLL38kxXOI1ypC+g5588c+VDxh1Vlh0hmQICcjfGDy8h+ddPCkkn2ZCxt4wEdgcFyBv7eXpmkGIAZHkMbraRKupCCSEVQQuepJXfPnSK84ZMXNy+rvpiZTANiNskk+XTA3qyvOYUKrhpWOrSRpAJ5j9Pc11Z2yrfTEMAC6uAxyy6lOlsdNtII9TThWqt+4LnuJZAjH7lZdKjOxGf6/hSqUOIYn2IKHO/Igkb/AEr2aW1jMMIiKZJLRqeRGwK59V1AeuKqPGeAwFBJbKsZkcq8THAySfEP5Tk7jlketNOqzwS1DGKSQjJY4XHPG29XdLqOJkgiAyvibHQ4/Kqjw2ZU4dIzriWFWVvDt8YwfxNTrfNLL3ceAQwBBO/n/fvTJaI7uIyfE+knIGdgdxv6VNeTO5WFD8A04zknG/55pLYlRcSWrI4lIGcHYbDOfPOfwqy2NpGDqlfLLkBhsdsHce29MgsU1wJSd/hU6juMnl8t6d8ON2qDUwVl5g8hg4+dSpBauqRgp8QVyPUb1L3X3ffh2wzEAE9d8/lVQD9MbwBgOXhUHnjmTQ7yzQ3IBJK4yNth/ZqUzmEKAfCQBn8xU0rJcxmVIyQxCqoOBj9T/WqiUFvxMSkoTsOZpjGIZlzJjlVbaExyPpwd9KKNtR8/RahfikkLOGPhU6dRG3tT0YZXfBLWR+8ABYnY0tueCJGrNGAD1OOddpxoSYVeXnmi4eKQybNuRStlNWZ+Ds8RDqABuDSmbhAghMjnB6DrXpam2liHeKCSdhSu57Otd3XexkAY2B5Cl9f6PXm0sckRzg79KhncRqAeflXo57KqhLzEE9B5VTuPcEaO5+6JJPOpvNg1XRM+vO+KLF6wUIvOo3tmQHUMAfjUZiZMHB35VKhkZDNqYk1NqjB1E+1LRK0fOp7ZZb2XuoImkkA1EL/CPMk7KPU4FEBhDeuOR2qTvNbxOyswkOIox8Ux9P8ACOrfSoIYoklEUWi9ujkhVP3KY5kk41gcydlHUmt3UbhDN36hJhiW+nJUSj+SIY1FP8o39BtTkLU9xMMnQ4aQjDyLy9l9PXrS5lnuVbuI2fTzfkq+7HAH1qaG6tEUrFGZ3H/MuBhflGD/APIn2oK5nkuJFM8rSBfhU7Kvso2HyFGmLtoY4lHe3TSt/Lb8vm7bfQGiGvJIRi3RLfP8SZLn/rO/0xQCThUJNDSXpdtIolBispALk5J5k8zWVqy0uAGGaymT6urROBWi2BQV1epCpyRWsjK3E1xcrHAz55CqnxDtbFBGwVvEKS8Y7RzRSyxI3gbpVIu7mSWQ5O5NO3PRSb7PuL9prniOyk48qSxMrZeTOPSuFUIqk53oxFiAyB75qZ5V6SRzquMZZetcSush2IxmuSyYI1Aad6hJ0qXBDpirJ08cayBWc6SeY86OsQHukDgbHc4pch1ARFTgkEGn1jDhsgqcDByORpZo1V+3PD/tds9zEMtB8XqpqhrdvG4cFgUBBYnmBt/ftXq/FFjkvESRS0b5RgD57cuR3wa8sv7Rra7uIGj+8VzHjSRrGeeD5Vh1PLXm+B0PFI0iDagVXIUjzo20uPtDKkbYZsH588n+nniq7bwTMdARWBG8ZIDMOnzo+ztZ7K7DBmSOXaOV1IGcciOhyRkeuanF6bXVpJb3AeINL9phc2mc+EqAxX/MMNz5nFM+AzA8JSZXWSaCVYJJDvkKCwz55BG/tRXEp4ZeHF2BQRSrK2n+FhjIHUHIB382+S0Ilmby3RERGutD7EDIQFW/DHy9aEmd1drHZNGMqkeGRlOSEcZBHqp2PuKWcUuJZYsjm6CRpAOuSCQPx9q4aTu0EUwJBPwgbFSMHSeoIIOPMelblWQ20QdgygMuDlcbn+/72DxXViPjZQqThSDGdg+Tnb3/AArQt2SV5Inw8JHdK4w2NyoIPUDYeeNulN/sXeWxSRCxDAF06/0YZ+hqe3s9cbK2XdMLkA55c8fhT0rGWzd5aJMmY3WLSdLYwOX13z7GrLbTNI/iGEOlv5enMemxHypdbcOeXTHgMhONugOOf9+VFyhoItotXhJ8XLAP9Nsf0plg8X9vY8yvhTOc8iclRj++dBvxptfdoXeNW3Pvkn8x71WppJr+40EFQ2eh8Qz/AFz9KfW1iogaRmOWzqHLDA09LDO0uBextGwZVxqJ1c+f6598U2tbt0eNDGFCjBIz8hjpz/Gq4khh1IoDKSCQp/E++KsMY75QASxIwMnGM8z/AE96J0LBdyY3Yn71jpwXwM49PLNK+IWDMqO+lQcsIuiAjdj67UeriLJDAooOCoyMg867ukjKmMDcgbbk49f6VfslOEeZyijSiJkkLQqzSKxZRpA9atPEIUigEMaKS2fi/hA5n+/OqrcyR6u7iHeHqFHM+1RfCoMseKyCXUznSOp5VZouNiFR3hIYjZOvufKqWJDaz9yFWS8G7fy2/wChb8B71EbxlkLd6Gz1znNE6wZr0BOKfaM6myT0oSaxjuWZsZ2xmqhDxYJJhS2ryFWKw4hlBrfn0qp1pZhHxXg+jJ0gqDkbUnl4dcNiRlIjr0s26XxTKjCjU2TgKPMnoK6eKCJcWuAw/wCcRgj/AC/y+/P2ovMo15jNwhLYhuIGRHxkWkeBKR/iJ2jHuC3kvWoES4voZY0EFlwyFh3rHKwRnpqO7SSHoPEx6ACrhxThdrwzXNfB3dvElnG2l3z1dv4FP/cemOdUritxdXs8azhUiiBWG3iTTHCPJV6epOSepNLMGu5uM2dpC1rwmBtJx3l1dKDJMR10bqqjoDqxz570suLia4ZpZXeSVvid2LMfma4eLQ24rbHUu3KptNFDJokOTXUkuptuVCmJ1kznauZJQEIDqT5A5NA1NLckjSDRdlAJnX160ttbe5ncabeYg9REx/SrLa2MsKAmORT5shH6UCDYIYoExzNZQb3yQsULAt71lVBX1RK4RCTVD7ScQKSkI/OrPxed4rdiM8q8r4pePLcOGYnetvUYTyBvrlpWOdzQqp3i6wMsK1M4OK0Iykfelvas/wBtBkJA+Ncbc81xcSKScak2wCOVBtP1AJU8wKHmnY58uQqiSi4bVpceIdalSN5Ix3bDSTnY8qARjKwVsgfzA8qc8M4dN3ys2juzvknY0/Yo3h8eIwsqluudPM04hQpCXdQzgZGARUkdqDGmIwCDvg5xXUoCo3eOoQYwCxHz86vEKpxK4knvAndlcZwy4O9JeLRzSOsVzF3rNHkOwGpTjbcDlVqThQu+LQsWZkYkaVJOoc+fOk3apBb3sghUBwNnfkDjoM8ztWPcac1SZGSFA0qJIRs4AyGHng7n3H4Uz4VftEJAHcRSBUaFpM58t+XsfWlFwssjGdCHlAA8JyD67/lUdqpUqy5OBvgnl5fT8aysaSr1cSRfZJJguv7SR3+hcZYLpIK/wnP1pZJMk8WoZdcBZCeYZRgHz6fnS6O/a3nMsLpMWwGVh4ZAeYYdf79Kkdo5w8ljGuQCZIWOplA5kZGWUf8AcOuedLDEyNHJbhteWQ6JEySMH4W5bdR8q2kqTW7AZbRJhwowVBHQ9dx5Uugudbgyyl4SCr7b6T1HmQcH5UygiSCZraZggddDEHbfBVvUZxj0pwamiijEUsjONCjB5EMD54P+tEpIojllI+EAtoySBnzPP2pW0oE7awqocjPUbY3+ddQXIhixLGjtLLiTWdiANj77/LamS2WlxHaymQEFFHizt/Dux8ts59vWouJX5gtXljUS4ZVx6n+gBNJ7G+jeSXScxlQxyfhGDuR1O2P96j4khuUt7O0jZppplIAOdWoncAeYA+VBej7gp4ffxPMqk3BOHkLY5HoPLnW+JfdadGQg1Zx1zgV59NDxvsrxBpJlOhHOsAY0b8iOmK9Ds7yLtFwQTwbMQUdSOWQNjippyy+gDXKtIZGAGkAMM4Axtypja3f3iYfCk4J5496rFwXS5ELnI0jKruVPlnoc0XbXLvDvkNp5g4xjbP1oNd4pkMCnmAckkcv7xQ73pSeR5DnTsSzfCT5nz/IUJw64Wcd1gaFyCV6n+8UPxJXkuV1MPATjPwpt+OOfuafPSbHfExJcWMkpZ5JnYAAbDHTYflSqaN7APHb6Bdqv383NbYHp6ufIcvflZuGxpJEz5cBFLZHxe+fOq1xxi8oijj7iCLcRJyHmT5nzJq7NmpnvFamnMRKJlYuZz8TnzP8ATpQnfFsOMr79a3cSprbGefPzoQzanAAJIrNZzZFe9LO/TJp7YlZFadpRFBFjvZyM6c8lUfxOei/M4G9V3hyLJ3s07GKzhx30oGSCfhRR1dsHA8gSdhTSNbrjLpbWcMcUUSM6Iz4itY/4pHc/ix3Y7AchTM8TjNxfNHaWkLhC33cKnU7nzY9Tj2Cjlgb01j4uljgRSxzXQO8ynMcf+T+Y/wCPl5edUybiMcED2HCmYwP4bi8ddMl16AfwR+S8zzbyEDXpjXY/Dzp6WLy8EN2Gk+OV99zk586VP2fUSs0oDMaD4Je3LxPKmBHGfvJpW0xx/wCZj19Bk+lWGz4layZdCLmQ/wDMlTSg/wAqHc+7fStJ5R6UrifBLmSV2t4VEIOGndhHEvu52z6DJ9KWvDw20QCaea6flptk7tP+9xk/JfnXol1Yi/mE08plk6FjnSPIDkPlQUvZW1nVn0am8+lF5Erz2W9SM6rTh1jF/ikQ3D/WQkfRRQz8a4o66V4hPGPKEiIfRAKt952PP/K6c6TTdl7sT6YoiQObdBSyn4Kbe+vA+ZL67Yn+a4c/rTJOK3caE/apwP8A+5v60HPwm6inIKHA2FQTQzsCrYUe9TlGmo4lc3EJYztL6SgOPxBrKSLcND92CPrWU9ofUnaCSSKFsHII868u4gS1wxzua9I7QzJJbsC2CK8xv9RuNQYMc8q36Y8BHYaTrB+VR64wgDSMB5kZrc2l9Snr+FDM2lAgA2Gx51m1SN4XOJNjywKEdmcnQo9Qa7JkaIjIXG5A50LqmBGMso5kDemRhaxL3ytmNjy04q3WVsRGIzJ6jw4zj3qs8KOufJQBwPiINWfh0r3Al0gtGNjkYJPoaqJqU8RFtMofvolxg5xgj35VFcyPcuk0BcxMfhjIx8zmh72GaBC5mUEDOiQhxj2NAWV1NLK0cUbSSyNp8EmlVHXH+lP7Fh7YwQi+Mz6tzpCuoAz7dfntVR7XSs8pt0ZtZLMTuWPmc/rsOgq3mKVYkiB1P0jjAZR7+dU7tRMluWijkjLMMyPjJ9scgPqfyqO/SophtZGaNrdQ6BdmDDxfLp865YCHLOkIPJgWA29Tt6fSmH2SN4tUkoYMd1D7jPLA6f3yoSaQxNpUxDBxpQZA+ZO59gayW2lzHjGorjclZPCB6+Z9s1KJELxSWr93NnUMNvnzXAH1FBCRXkAe2DY3APiAPn5D5U0ttSqVhDFV2Zgp3J/xUAdBAL2UM6x296dgMhVnPp/K/p8Leh5yHNxH3SCNp4sgRsG1sBnUhHmOYHPmPKuUeZIzGR3kWnxJIO8Ug9CD09t6Pja1uwO+LwXSYVJCS2rbYMcb46E7jHMjklNLwv8AeAFzDrKsMTLndGwQT/iB2OR5N5VDxPhTWtvCWViNWXYjbmPLnypnYzrBKxilVHJBIBKam6so5A+3rTSC7t7szQzhO8dlZQRjDbjBxtuT+JpWhUIjEbh1Xlle8UDGANyCPXHTzpjwCeYdpIp9oJ4y84076Tqwvy2O3lU1xwxbaS5k+Aph0fHyB+VIp+GX95xm8/dlwIbuyjTSSdnJ5jPT096VvguvS5dtpP3xcy3j2qRNJGElC5IJxgHeqR2MvZOGcfk4e5ISVsL6f2BinUPGuJPw9rDjFotvOGJU7jWBvzPX2O9ViGQf/l9u8Yzh9WBSn+o48H3Gvu+KTd0GwzAkr588f351lpJos5lcBZVJCavhCry99zW+KpI3HZCFzJGRzOckkfoTQ9solkDp4YljbODv5/lVNFm4BIRbJq2aTc+mOlGXT99dNGoUhdkB3x/iPrSbgk40yTAhVTGA2+39ii7Cdru+nlCKoUZHUfP8fqKk1s4BbjuZxuybBc9dunpvVT7RcPna5kjGVgB8ZQE5P5tV84NH3dqozljuW86XdqbSV4g8LFEXLMF/i+n5Vtz5mMr4ryK+UW7mBIQrjnqIL/PGw9qBsLV7y6MPfRwoEMs07jKwxj4nOOYGQABuSQBzoviSd3K8KkPPI2AkfibJOAoA5sTgfhU8PDri5u4+zPDnVpNYk4hOp1I0oOAu3NIydIA+NyxHTEYvRPD7OXtNew2FjH9n4faK0gac4S3jPxzTEfxtjJ9go2Wi+McQhNmOF8IDR8KRwzyyDEl44/5knp/KnIe9R8U4rbQWn/49wVtPDYn1XVxqBa9lHUkc1B5AbHG2wGV7W0/EXS1tlBCr3kjM2lY05anY7KvTJ5k4GSQKL7NzBIkjBY0ZizaUwMliegHU0XcpacNl0XwN1dr/AOwjfCof/wCZxy/yLv5laKuu54BB3Md59gd1wbuSMm7kB2IhhyGiQ/zOVZvQbUgbidjYRFOG8NR3x/x78iZh692MRr8w3vRJhWiXv+JcZnVIYZLkRDSkNpCe6hHkqr4V/PzJphbR3Npg3Nza2x/lkuFZh/0pqNLYYeL8VtFuL64cWZ+Ga7l7m2Hoi7BvZFNZLc8JsgET7RxCQdBm2g/WRv8AwpzQttjxS3V1Rr8yu3JYrdiT7ZIJ+lWeK4WOEd60kAI/9wEjJ/6S2r8K8xteP3KEpG8dnCecdnH3QPu3xt82NHWV6WdpAcb4z51X3LHpEUtkwwZ5HB5lYQPxJ/SutfD86VCnz7wkfkKqFtxBifCcnoKmS57qUyvIC56E8qc6LFgfh9tMSyW1ofI6A3/yzVfveEXLXLPGsQHIKLeMf/WjIeItJsqs2OZCk0bDeTo/gRwD5qfyxVaTz/ivDuIW7trEOME4NrEf/rWV6PcQWt4oWdNyNyBisp4NWDtFE5RgdvUV5zcwffudR2PSva+JcOS8t2XA1EbV4/2j4dxDhl0xkhIiJwHHKn0z4I5bhdTaiBjqaBaVCSw059DXU6B8MwIHnjNDOJFbZBpHUnFRGomCJZCTJIRnkBtmpoljXOnUQD/CaDQOxwAWAPMcqOgk+zLlSoOfIU6RlZSBp1yPu8bgZP8ApVus8pb6o3GMfCSAFX1PnVJ4Y015fLESWyeo2FXop3ViYoxnA8UgBy3njyFOJquXf2me40ZCRmQsoXUC3zxj6mj4La2t2Sd42bcDSCHZfTPT86glaORSUmkRVOdCuyqT+tcxyK9wY2kSRgAwR1yM+v8AYogMbyaadcJAI438Q31FvLHhOB8qrPHYEbA74hCdRRcA/Xf3p7f3YeWMPcrFyVg2efou6498+1LOIxStH9zEkavkmRzl3z5DO3z/AAqevKopVyVRyYzGAAxSPvNTD3x+poBIHZu8EQYnYahjHtVhbh7YZ7mRNuau428vXOd9qGmg0uiqq618OrTg8uZBxj29ahQOK27qdSFL4ORqOy+nrRrqUuGZwjlW8IDErnzznyqOODU4nlcOeRfljp7D5fSmCaHkeR1dl6lmxn0Hp7YpBuLh8tyCWcsw3Kjbf3x60fDwa4jZmZpEYYGhSNs+Z5/U1r98W6SIk8S45aI2JyfLlTu2ZZXOqzbAOQpBbA9sD8TSMjuLKRI0iXvSFbOqXnn1zkfQ0vWGaOJnUBXxqYFCoG+2SdvY7VcmjR4g0is+xyZGOV9Ao2NL5Vt410d3Lg+IsrYYHzwT/UVNqo3wyZuKcPZGGLiIEKSNiD0I3zggVXuBzmDtHxxJAfjXY8xuauHZ+2jWJt0QMcAqOvqNx8warXavg19wntBNxawX7qVQJkUavw+QNRm+C6mzwm4xxkC0aMYOc46getVPs0gl459pZWOFIjwM/OhuK3s12wjWSPu2YKQkYVvXODtVt7IW1gHmDgq4QH4cjFOc3meS59lvErnVxqRkDDU5QEjAJGN8+9DQE20DaNRUNvqO+ef6YxUvGpTFd3JKnus4XI5ahtjzFCJcIrMB4tTKHIO+Dtj8a0noHNrffZ7Xu1J1uNxjfJPX++tOezytEHEhDs6gsc/Eep+lVW2niMwdUY63AQ55jG+asfDyUdUDjUMjLDGGB3+vT2NTYcek2c8KKkCMCw2ODzP9Of0qLtDCJuGMT3jADlHv+FVvhl2bSV3Jw+k7npnkPxNW+3lTiNsF1Np0DXp2J35D1/rV8XyjqY8gh4bJbObmxtJhxO51JZGZ1UwqARJcnGyBRlVJ66m/hFQ8SNj2a4L+57M6LudczOD99pIwC38hYHZTuiH+aRiL72ifiPDjNLYxJJMwVFQDWAV+Fccu7jADHPxvpHwqc+UQcGkQ/vXtBJPBayOzDLZuL185ITPr8Uh2XO2TgVfoTy1wnhUl2klxNcR2fDoGC3F5MpKRk8kVRu7kckHzwN6eT9poorFrbgNq1haRnJuJTqurhh/GzDZD5BfhHIik5kve0d9HbQwKIoFPcWtuNMNrH1OWOFH8zsck7k1NJLw/hUZEBj4rcrzldCbWI/4VODMfVsJ/hbnUf+KLIeGXnEl+33Dx2Vg7HF1ckgSHroAy0rf5QfUijXu7LhMY/d1p3sucC8v41ZgfNId0T3bWfal8V7dcX4uXmee8vpdhsZHIHIBRyHoAAKZ3vA5rdx++by14VtkQTt3twf8A/FMsOX8RWie/BFF9fT3MhuLiea5uXGDLK5ZseWTyHoNqjtYJ7mURRRPPcHlFChdvoMmi3u+DWj4teHyX0g2E3EX0p7iGM+3xOfaiG47xGe2MTXjw23L7PaqLeLfppjAB+eaPXsDYOz9xaL3nEntrE9Fu51Rv+wZf8KYxjg8MeJOJTzYO62VmQD/1SFf/AI1V4wGuEjSEmQ7iNFyWPsNzTAW9xE+bhlhA/wCUp1vn1A2HzPypHFli4jwq0YLb8Nu5Cf4rm7H5KuK6m44kSExWSLkZ8ExGPmADSe3mQPr2QAbktlm+fT5UDxC77yNhGwxnktEow6PHpZAEa11Kx3LXUx/+1EW/FITctizOrGAVuH/XNVe3mRUAZ9+dG2MrTOzxJhc7tnmKejFxhnVnVQZ0J3wJQ35gVlIxdSRODnGfKsqvsnH0bufalnFuFW/E7ZoZVBDDypmRt5/OtbCt4weE9rOzNxwWQ6A0luTkEdKqK3B7zxgsudugr6V4nw+HiFq8ciAkjHKvA+2HA5uCX7SSBktyfCFGc1n1znlpz1vgta4lc4WPwnckHlXKO2pimCMYJIyB9aXfblckAlfcV0LgTSYxkDy61OrW7s3Cpu1bWdfMYGc/oKvVy7S2uh9WnHiOBj5VTOzMYkIKgayAfDglR7VbuJOERIhiQAYIHU+XvVz0m+yS9uozIsEPdoEOSQNTEegwc/WoIVj7zVNHIXB/4WjP1bOAfWtP3EEj4LmQt8GAscZ8mOPyrqylVwAoMgU6S8OSCT0UH86WgdD9omVooeHx2sSr8CnU557knp1oK+vIo0aTQs7rtrcDRtyAQdfr1qZkgDmGNIyzHVKkb5GnnlmH9cVDf3DtqYXXdIAAo2XA+fIUqcVySGS4kMshmjkYkqoiALeZzjao1SJN5IwGC8lY8j18yfQUdoi8SpJlSuMscIfYD9agEUEc0hQQscfHgPp8uukb/wC9Qae3s+/t2aZolBJbBAHzJ8/ID/SgLuzW2eQWtw08hzrCIzNj5DAHpnb1rBKolUyXAZw2VVcvkDfJ8v8AWuJOJywqIzA2NWDhxqY5zjJH4YpKcxi+jIP2Z4gBhmxuPQH2qGLiVxl0jln0tsWkm5+/QCtzyrfMqTPLCMHAlZQNvTy+Vdg2EUasQku5Gtsqo9ASMH6YpAZBxOKONY1t4HlIGXd9GD78z19Kxpmy8iSgqx0tjYAZHXnml9lcMJsW0PdRP/FqXJ/D9aYvbW7yM2qWd2Gfvt2X1wOnz61Klg4BeyRTyMVdNOcBht7+oq33KW3GIDCWQvgZ31Ee2NxXnRtdKHxKMcw+TyO+MHY07sbx7dSWy0YTOZFIOfl+tKwaVcX7KSWc5nSKN0lz3nhPn1wMjzz6Untnn4fdd4irg41Mr7jB/iHKvRrfjJuY8SlOWQufD5b56VUeNWMc0jzpEIGzkmJjhscjjr6cqe74pFF9Ab+N7gOxfTspfAXB55/Wg47VYm7stHGq4xgEjJGQfl/ZotLa4WQpLI7gjAJ8QYDmcDr7UUtn3oBcuHwCvixpGMg4HIe1MBIo1CBIu8HhCqCuGwOZ/wBaaWyszNmT4sc9sAg4G1Za8N1Mch0CgEajgbnPqSff6U4gsDEq5JBA3XHLfmfpypUBEuh3gbGAAMA74HX5cse1WngnEjHbiAZ+0Hdz/KD+uNqp95FKLr7uQK4QMFbbB2HT3z86dyleFcDzsJGGA4B8THqT50eh7W61C3c3jUPGFwsYPx48z0FVDtz2Qtrnia3sslwZmQLiAhmWJBnSinwxrv8AExCqP5mOKuHZWynj4dHLcgqzAEAjBPqR0HpRXaeCwbgV1Pf2yzQImp49OouARgYzg7423ycbHlV/H5nln14vh4pFZfvaH7DYq7WIfez4cMQluhluJAO9f2VsfwgV1cr2Y7Otp4mI7u7XnYWrGZwfJ5H8K/8AaD/hqDiXHONcTmW1QLwyBwUjtFkCzOP5SFGtv8qqq/4aWT9mra3m18R4pDYkD/8AXjtzLL/2ZGP+rTVUxN1284lJE0HDYbfglk3h7jhi92zD/HKAGY/QelVv7Vd3M5jt3uJJWORGmXYn2GSaZXV92ds3+54dd37/AM13cLEmfPu0Bz82NQv2hkmhMCJPa25H/BtJ1gQ+4SME/Mmjz+6ES8EvIfHfPb2Gd8XkoVz/ANAy/wCFFwScNhIAee+cdAv2eL8cuf8AxpMJLXXhIZ0Gdz3qt/8AUVM8yKNKS6WX+df1Gak4c/bbu4zDCI7K3OzJbLoDf5m+JvmTXMrGCNYlIIO1LormWW3OlVwOeOtSAMoDOGyevlU3TguTwoGYnyA6Co53wyquAhG+OtDTSDJiZ2K4yDQCu2tl7w5ByKILR4lCnCDIPPNMbed44DHHyI50kgXx5diurkaaRzBcBBqXkT0piGsNwyx5lOrO1ZSe6upEQBSFB22PSsoGvrvugAdIG/nXBVl20k/OiOlaZQQRXRrDAr5896r3aTgVpxi1K3EKyD+EeVWkx6ts7elQy22oEDrT2VOWPl/tF2dn4LfuyQ5twSSRvSSCbWSFUeI4r6D7Y8Deayk7nZ22AxsK8I4zwWfhHE0jJDIWzWdmNOetXngFq8EEKxyLhiGZl8vejLu9eW6ZEfEcWwcjcZ8qU8IuyItQTU5TG+yj0FSosxiHeyKHY7g9fr0o1TTyQTTxiKJrnLbKzEknzwKmd7qW6CuTv4SmDpx0GBz963MFgty0RJcZBlPgGryHLlS6GRYHLTBpQ3xYbmPXHSgGqutvbsgU6WPiCxawDvzJOnP9jzoK+kXQd2lI2y+AqDGc7YPLyqNL03BVVCxISdLyDIHpk8/riiF4vaShe/mDxgjTq8Kk45AHOR8qVp4W20bXMwkFk8yDDd5K2lQPPfb8akYYtvtFzNE8abiOCPUP+7GCfSpb7tPFIVjgC3EoIIDj4CPQnb350LLxO+kj13Kd7Ic93b+JUQEc8g5yfIdOeKk43ClzdltcP2WNxlTMMEj0yAAPkee1KbhreHYBpNHMQQlcnpliSaKn4jeSKsk9vHLjZEjXwgD25chzNDw8XuZpUjiswGBLNqkZQOv8W1TplccsHSBhITu7gkjPvy/CtpHHE7rJNMQeaOWUHHQk/wClT3pt2mBlHfiQaiUdi2TzyRsfSpoo0eAGO4lCkjCSktj5MNvxoGO4ZtbFdYK7k6fFpwPPp86J722eMROEYhcKcqxA89ON64gWRYHysMGvCiVRgP8AIA+ta+ypqnSK3wQSY3j8JBA3I8v99qRjIL11AUaY4wuGAGjOMYHI/hn1xTGzvmMqrNpIJBZ40OnA32JwPLflSCLum0sWBZl5SHBY8j+hou3kRVGsfeIMhWABX0xv1H5UEtkN1bgF9LsG+8+8IPMHmTv7AVuWVG0JlAwOcYBAHXf9KUQSSeCPvFLdAB4iepPl0pnagOpDJ90V3w2/njf5fjQEE0QlXXo1SIdWpTsoxz/2pNc22J+9L6Sj5wGIwPL/AEqxG1Zt4mV84Vhjce569OfKhr+1iaNXQKWUYGDkY6+ooGhuHzwujYmbkAoO2OR39cA08jmCrkNsxBx6kflvk1VI4p7G52iLRFgDpA8O+M+vvTyHilqZYrc5QyrrVsjBbkQx/HFFCJLdOIcSNw0kixa0ONOCQvr5bfjTyG2PG+IQmJVb7M/gDfBq/mx10jkPPGetQtEkZLyqHiUYGXzqyPp18qYdm+IrZSN3qfeTNhEXcAAbD0HkB0FL9mvMKd1GsYLM5G7Hcn1qDjck0PBrg26F3Cn/ANwIB833IHsM1PbyGRQ7batyDQnGBDLw2YzCDu0UnXMisE9fFkfga159sq8Kumt457i1g4pb8OViRNacFsJndx5NIQjOPnj0odOCQxwERcL7RNGd9ctrFap9XP60z4z2iuBIbVeLFYtOy/vB4EP+XREMj+9qqV0IrqRmXg1hduf4l4jJKT8i4J+lOz+zie44Lw7UWllt7dj0uOIQyEfJH/Shbjh9hHEETtDwkFuYW1mBA91jb8DUZdbdcTcEitx5FrhR+L1kYt7hwTw6LHmtzL/U1NsOak/cVuiB/wB8Wsw55ht5n/DAP4VqOxsZNQ/esRJ5arSZf0NRXktro0mybPIabk7fVTQ8NzbhlRhcKvTWVcj57Gl4Brb2dvD4Uv7JtR/id4z/AOagfjXV3ZX2C8ULNGvNosSLj3Un8aCMyG2OG1FDkHTiorW/WG8imTKsRpLKcH6ikeubvME8cmQysu4FcrCkkhK7NkbGm3E5muYAZ4kuCvIt4Xx6ON/rmhEjS4VJLRizDYxuMOPbGzfLf0oDkodKRKmWzg+1anuFsEESjUSdmo2MLC41dTvSniCrK5KdNzRDdPMHjzIurVvjOMe1ZUWvXbrqHLbNZTJ9qVlaDCsDDNbMm6w1lZSDmSJJEKuisp6EVSO0H7LeC8b1PG81rMTqDA6gPryFXnes50B4Fc9g+0fA7l7ia2a4sw5VTAwfSg5FsedKLufQ8xGsOOZIORjp7mvpTGDVf4/2Q4Vx+2dZYVhnYeGeJcMD+tKw9/t89tdPLHqVyirt4jvg9N6jF0XbRCYyA24MgG/rjmfSvR+M/smuLG2E/DLt7l1B1oEwxHmB1rzXiFtd2crQXFrc25Tm8sJUnPlkYpWLllTvNIRK1wkjrjCsGTxHyOqls1xBJIY0AB3A1NnHmc4/0qOZO7ijaWWJIujKgdj1yDj8vrUawwoAxWYnpvnn+X4GpNPFJo1lWZsDGUwPrzpha3Maxq6tLEVb4tWSfmf0A+dL01L93oUgDcK2CMe3612iOSiKCrE6VBO5PkB/vSpm/wC8oO9YNrkYscM7HB9diNvVq6eKK71sp1YOMg4Cj/McA+wpfPZNDGVA043ZFOcf5sbfKl00EpAkkjc8wpLfhU4ZhcWjxAusrscZJV81qO47tiTcNggjxLuPn0pdDfGB370EqQAc528tuX0pza2Ed+izKFLscFW5k/TypejgeW4md/G5lGdiwP8AYrFDsuV1lA2SdedJ8/75VYrTg0alA0hBI3G4x8qLn4RCEzGQSToIOR9fSl9oeK39mjki1HY6Sw3yB7qPrUjwOjogZi/eAICxPmcH0xmiGtTbzTOCGwpCjJ5ZwceRG1agndyWABbBBwPh3/2+lPUu7X/00oQtHrxkeLSBg9OoHU9Ke2t0iqIx4yADrLZHPz+VIIEgNwXVA+no3Jt87/31p4FzH4AqsCMqMY/D6Uyom44hJ3WkJjIxuwOfy86VC81oNB1N02AB33FRSlu8LmMalO+g+Eg+YJzmhkUF2Zcgsw2TGeXmNsAjY86ZJZJ+7Q6izADI1b7cvbGaBlvxMWSQDCHUmej9CD0PvUV/el4G0xKjMdwGzuTgE460qvA8FjGyKXK3IZ9OT4QCd8U/8En7er9mUF/wmMzMXmIJIXHhGeRHTfYDmcU+tuztytxDPJ3aHVuqknSnkB0JPM1XP2e3UMquIRqXUMZHwbcv19sV6Ozr4UUj1wanmafVsb0hEC/xY335VXO1F5PHw51tWGsqcHIJBx0BByadXV0lvES+fQAUtuJIpLBmlXKj15/61cuVGPBOIXJaaRJre7hZifHdos/i89PMevOk8sZKh54IJFPwvExAPt0+WBVz7Ti0vb94rf7OZgdkhjKuB6/03pQnBL7Qf/QzmMncshUfjR1fJwgikkgI7iSaIeSyEflt+FNoJ5Z4sSFH9WQEn54zWS8Ja3fLvEq/4pB/v+FTwCHGlXJxvhFwD8z/AEqacBXMC6d4kBPUAj9aVTWuH6fKrM7QyL41/wBKWTxx6gFUHyIoh0p0y6CBnehMNG/I7Gnax42HPyqG6hIGStMhlpMLq07tvi0kiooY1EpQ4y2496Bt5nt5MjlUv2jWwYDlSBncSGbPebON9R6n1/rSuddJUgEajk0SkwZ11GhJCTrQk+BsrRAG16CV86ytOdTbjcVlMPtvat4FRnPSuq3YuqzNR5NbFI3fPrW65rY2oDdZiszmszSDKjngjuYminjWSNuauAR+NSczWUB5px39jfCeKTGezvJbSUtqOVDD2qlcZ/ZH2k4Xb9/Zy29+IxkiBSHPXOk8z869/wB8VnKlYctj5PsrG4KyC57y1SLeWSUEaTnZdOcljg4Xn7AE0bbyw5KxRyW8OyyOhDSuDyBI5f5VwB686+gu1HYzhfaq1Ed3GY50JaOeMYKk7HI5GvNuLfsn45bY/dj212ucE6+7cL7HmfnUXlc6hAFsESOFYTJIOcbvqK+45Z+uK5urO3SB5nHi1BFQYYg+W2Bn54pZecM4jwGZ/t1rPZlfCqy/xN03Gx3PTnXFpMxjM16+Yo8CONshcE8h5knPLc1FipTBeG2gAcwlVY6fEMZPlttQ19xFeGuYbGJGlALFV5KPM+VR3F73KFCWkuMZCAaVX335en1zypbJeRW9k2pT9ply0pc+Inrn9BUU9Kr/AI3xRZkKXJBO2w5/WiLPtRxaI4nYygjAYAAg9Pfy9qi4ZwuXit53hyIIhlmI50+vY+GWbRocFgQSAOQ3/pVf4U33pZLx+8uUbvFjVWG7jmOnKt2V9Ptq3BI1H8iPpWjJG/i7sKS2BnA0kjce+1cxqgGlHLrgnbbpn8vyqsLTU3471gr+MruD59P79Kmi4u0bSNIuFOVfBzjH5+lK5Lb7QiSRgd4oKgdSBvgfnUj21xIuHbIIDHUCCvy+lIzxr1LjxRMGCjGNA1EeZ5cvOhJruKJXLZ1/CSrb5+RoKOyu7ZlkhUyptkBssSegqO6jZ0BSPCnZgE06T54p6WImme+vSCxPkOZPrUs00/DpGkVdaN8QAyRt1palre3g7i31xxgAOyHdvQnnj0p/w7sdxadVDyukAJXVgMRvjkdxS2arPA3sDxZLW+kijyQ7kLpGcKfMehz1r1xOIxrB3jMFwNhp3PsK8lseyrWDmaGdlY51SBt9jsSNs1Jc9oOKSF7dY2GdiFbckdB77/705nsr58LnPxp+JXxETAxR/DlTuaZ38XecLzIs0mMkxpIU1eeSN8elVfstEulZAdYfBIwMg/5v0NXmQyLYt3MkcbkYDOTgH5VMu9CzI8n4pxS/tlkSC2HC4DsmiNVLfMAH6VXGledXM0rzE7hmYsD9afdrbi5e9ZZLq0bbGYXwW9OrH2zVUjLIdSnAPP1q6UFyJlAqgAdRQ6yG3foRUszfcBh8WaBZiQR1pQDoydWtfEp6GuJo1Dl1GAenrXUJKGP1G9anlB1LjY0GHVw0mW5eddXKjuyoOcih4yC45+oqW5I2wdqCLZBjeodTDcUTOPWh2UgbUwwTEIT1FbZ+8Acc8b1EOddxKS2BQSMnHPlWUW1oQpJ61lAfaI2rOdarvkK3ZNYArXXat863yFIMrK0DXXSg45NbrDWhtQG6wVvpWqQZW81gFaOxoDKytHJrNwKAjuLa3vIWhuYI5omGCkihgaq15+zTsveYKWTWzL8BhkICHGMgHaraCetbow3knFP2MTd237q4uGJ/huo8/wDkKod1+zTjnDLppuLxZtlOcwkuG9/SvpgH1rl0WRSrgMDzBqLxD+1fKl/eLHqtrQGCNPCcNgt5ZH6UEkYBwq6XGDqZvDnzI6/7V9J8S7AdnOJymWbh4jlIILwMUO/PlVJ4v+xkazPwm+1Pkt3dwMewDDlS+uH9nlT2yvGqI5M2CUQDJwdizL09M79TUqWjasiPKq+CBjc4O3virHN2N47wm5EM1mYk5h4lLRr0znPib3/Cg7yxGiO0tI5zEp0iR9jK38Tfh02wPnU1UL7aPABXUGBzvv6D9acwoJQWkXCYJUZB/vltS9ImRyG05ZgQpzgD+meXtTRu7QKc6lB0rhue25qVONcSRnZiChOzbNnfnzPWuP3bwgd4ywrk5Vjg9TzH4ml7Xkl/dJBCjsSCTqxqIG/4/lUi6kEcJkZ3lGnyXGMls+/5UqcPrS3sbCELGF1DLAgb4JPX2zToXTEyImMGQ7DbxY33pFw63kWFVlLFip5jc7AKPbfNWOw4Z3comuCNKJq39Bz96mQ7XRC2XCZnkjGcZ0NjDeeMjHy/rVOtrS3a9kkZNKtpdQg2AO+fTy+VWfjF6t/MYI8aI+qnY7f7GobDhrK5bScYwmenkKu39Jn9nlhZrD4sLv4iwHXNLu014AjQIiTSKvjhDsrafMAc/bkad2ykqMeHOaB4p2ag4nAyTZU5ykgOGQ+h6U+J+09V4neXLi4kQIioScBBt771qNw4BI2Aq+cW/ZnO7ma0uhk7kMOZ+VVa77H8bstRa3MijqhzTolKnmBOkHatImZMsNsVGFeOU95Gw0nBBB2rYmGlj9KAmeQxx79DkUO8jP4s1rWZThjyFajdc6aAlhTfURWXB2BXn1FYzhFyvOuIj30gB60BHFB9qfSnxfy07suxl/fLlIyB61auy3ZtEC3EuTncKcEVfI+7ijCqoAHlS0nkdz+zXi0SmSLRL10cjQK9kOMWj95LYSd3zyN69qa97pMsNvasW6iuVIJx70tPHjTcKuXUKLeTy+Gsr1K+n+xvuisjcjisp/YZXrewFYDmsxWDauli3yrfOtc6zOKA3WVlZSDKysrdBs5VlarAaWBusO9ZzFZQGuVZzrqtcqAzauSM1ut0Bzg+dbGaytjnQGiTWbGtnetAYNAcsARgjNKL7s1wu/dpZLZFmYY7xRg052JrRFGaHnd5+z/unkeHEyfFp5EmqB2psZ7e6SMWjxIGJYyeEN5AdP7NfQeKHuLO3u0MdxBHKh6OoIqbxL6VOrHzQ1zHAXihw08owTz2zk/kKZWPDu6uUEhLTEAGMnOhTzGOhP5V7Pcdh+AyzrMthFG4OfCMA1Vrn9nVxb3s9zYzqqu2oIRnHzNZ346ufJANosFsQHwZGJZia4veMBkdI2B1DHpWrnsdxlCXNxqY46frWRdjeJqhaZ4hnou9LLBoHh0MaROxYAhsAMfYVZrAo8CqpQt55pTb9kb/AF5L6UznBbnTe37OSRkEuwA2INElFsMkjOGGnOo5znape7IGkkkj0qODhEkIGm5Y42wV5ijVtZEbJDHA23Bq5EIfspIyMnbyrhrAvzB+lMBEwONwcddqkCHA3x51WFquzdnrWXOYIjq2OVquX37NuG3RZhAyM3WM4r0XQcb7gVsBRvuMdaf0H2rxDin7MLhGzZTEYGMOOdVi67E8dsyW+zd6v+A19LNGjnLYz5muTa277NFHy36UvoPu+VZ7O/g2mtZVx/hqbgduLziUMTEjxbjFfS9x2d4Zc4Mtpy5joaRzfs84f9p7+zcQyZzgDeleOjncUa+44eDaYQRoxgYo/hXHFk4ibWaaMPpzpBortL+zXiF8C1u0UhAyAdt6pMnZHtLYXUcy8Nuu+TrpyD9OdY3jqe2svN/b0t2EqjxDfflzoNiIgfEBjpVRbtFf21qVuLOeOZeeUOwFKbjtFe3SgP8AcqSSMjfFTlqov9xPHdxd3IdmGPCcGsrz+DjpgKBp9Srzz1rKr60q/9k=", "pet-mochi": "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", "pet-oliver": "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", "pet-pepper": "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"};

const PHOTO_CREDITS = {
  'pet-mochi': 'Photo: Jason Hargrove (CC BY 2.0)',
  'pet-biscuit': 'Photo: Pete Markham (CC BY-SA 2.0)',
  'pet-cleopatra': 'Photo: 350z33 (CC BY-SA 3.0)',
  'pet-pepper': 'Photo: Ctran6553 (CC BY-SA 4.0)',
  'pet-oliver': 'Photo: Ruth Ellison (CC BY 2.0)',
  'br-oakwood': 'Photo: Veterinarian Pet Alliance (CC BY 4.0)',
  'br-harbor': 'Photo: MC2 Eric C. Tretter, U.S. Navy (Public domain)',
};

const blobUrlCache = {};
function photoBlobUrl(key) {
  if (!key || !CLOVER_PHOTOS_B64[key]) return null;
  if (!blobUrlCache[key]) {
    const bin = atob(CLOVER_PHOTOS_B64[key]);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    blobUrlCache[key] = URL.createObjectURL(new Blob([bytes], { type: 'image/jpeg' }));
  }
  return blobUrlCache[key];
}
function petPhotoUrl(petId) {
  return photoBlobUrl(petId) || photoBlobUrl('pet-mochi');
}
function branchPhotoUrl(branchId) {
  return photoBlobUrl(branchId) || photoBlobUrl('br-oakwood');
}
function photoCredit(key) {
  return PHOTO_CREDITS[key] || '';
}

const PERSON_NAMES = {
  'person-hannah': 'Hannah Brooks',
  'person-sam': 'Sam Brooks',
  'person-claire': 'Claire Okafor',
};

const BRANCH_NAMES = {
  'br-oakwood': 'CloverVet Oakwood Clinic',
  'br-harbor': 'CloverVet Harbor Feline & General',
};

const BRANCH_INFO = {
  'br-oakwood': '410 Oakwood Ave, Exampleton, MA · Mon–Sat 8:00 AM–6:00 PM ET · Fear-Free Certified Exam Rooms',
  'br-harbor': '88 Harbor View Rd, Exampleton, MA · Mon–Sat 8:30 AM–5:30 PM ET · Dedicated Cat-Only Quiet Wing',
};

const VET_NAMES = {
  'vet-lin': 'Dr. Grace Lin, DVM',
  'vet-patel': 'Dr. Rohan Patel, DVM',
  'vet-morales': 'Dr. Elena Morales, DVM',
  'vet-park': 'Dr. Daniel Park, DVM',
};

const TOKEN_LABELS = {
  dog: 'Dog',
  cat: 'Cat',
  beef_protein: 'Beef Protein',
  sulfa_drugs: 'Sulfa Drugs',
  fear_free_room: 'Fear-Free Room',
  cat_only_slot: 'Cat-Only Slot',
  full: 'Full Access',
  routine_visits: 'Routine Visits',
  pickup_only: 'Pickup Only',
  wellness_exam: 'Wellness Exam',
  vaccine_booster: 'Vaccine Booster',
  dental_cleaning: 'Dental Cleaning',
  sick_visit: 'Sick Visit',
  travel_certificate_exam: 'Travel Certificate Exam',
  boarding_stay: 'Boarding Stay Clearance',
  interstate_travel: 'Interstate Travel Certificate',
  clinic_pickup: 'Clinic Pickup',
  home_delivery: 'Home Delivery',
  active: 'Active',
  transferred: 'Transferred',
  deceased: 'Deceased',
  scheduled: 'Scheduled',
  completed: 'Completed',
  cancelled: 'Cancelled',
  issued: 'Issued',
  draft: 'Draft',
  expired: 'Expired',
  revoked: 'Revoked',
  requested: 'Requested',
  vet_review: 'Pending Vet Review',
  approved: 'Approved',
  approved_pickup: 'Approved for Pickup',
  approved_delivery: 'Approved for Delivery',
  pending_vet_review: 'Pending Vet Review',
  denied: 'Denied',
  rabies: 'Rabies',
  dhpp: 'DHPP',
  bordetella: 'Bordetella',
  fvrcp: 'FVRCP',
  leptospirosis: 'Leptospirosis',
  canine_influenza: 'Canine Influenza',
  heartworm_antigen: 'Heartworm Antigen',
  pre_anesthetic_bloodwork: 'Pre-Anesthetic Bloodwork',
  fecal_parasite: 'Fecal Parasite Screen',
  cleared: 'Cleared',
  negative: 'Negative',
  preventive: 'Preventive',
  therapeutic_diet: 'Therapeutic Diet',
  flea_tick: 'Flea & Tick',
  VACCINE_EXPIRES_BEFORE_END: 'a required vaccination expires before the end of the stay',
  VACCINE_MISSING: 'a required vaccination is missing or expired',
  WAITING_PERIOD_UNMET: 'the post-vaccination waiting period has not elapsed yet',
  EXAM_EXPIRED: 'the annual physical exam has expired',
  EXAM_WINDOW_EXCEEDED: 'a physical exam within 10 days of travel is required',
  REFERENCE_INVALID: 'the attached requirement reference is invalid',
};

function labelOf(token) {
  if (!token) return 'None';
  if (TOKEN_LABELS[token]) return TOKEN_LABELS[token];
  return String(token)
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

function personName(ref) {
  return PERSON_NAMES[ref] || 'Authorized Caretaker';
}

function branchName(id) {
  return BRANCH_NAMES[id] || labelOf(id);
}

function vetName(id) {
  return VET_NAMES[id] || labelOf(id);
}

function petName(id) {
  const pool = state.allPets.length ? state.allPets : state.pets;
  const p = pool.find((x) => x.id === id);
  return p ? p.name : 'Pet';
}

function humanizeMessage(text) {
  if (!text) return '';
  let out = String(text);
  const pool = state.allPets.length ? state.allPets : state.pets;
  for (const p of pool) out = out.replaceAll(p.id, p.name);
  for (const r of state.prescriptions) out = out.replaceAll(r.id, r.medication_name);
  for (const [k, v] of Object.entries(PERSON_NAMES)) out = out.replaceAll(k, v);
  for (const [k, v] of Object.entries(BRANCH_NAMES)) out = out.replaceAll(k, v);
  for (const [k, v] of Object.entries(VET_NAMES)) out = out.replaceAll(k, v);
  for (const [k, v] of Object.entries(TOKEN_LABELS)) {
    if (k.includes('_')) out = out.replaceAll(k, v);
  }
  out = out.replace(/\b(rfl|rx|slot|appt|cert|pet|vax|lab)-[a-z0-9-]+\b/gi, 'selected record');
  return out;
}

function formatErrorNotice(label, res) {
  const code = res && (res.code || res.error_code || res.status);
  const rawMsg = (res && res.message) || '';
  if (code === 'ALLERGEN_CONFLICT') {
    const clean = humanizeMessage(rawMsg);
    return `${label} could not be submitted: ${clean || 'This medication conflicts with a recorded pet allergy.'}`;
  }
  if (code === 'HEARTWORM_TEST_OVERDUE') {
    return `${label} could not be submitted: a current negative heartworm antigen test within the past 12 months is required.`;
  }
  if (code === 'WEIGHT_BAND_MISMATCH') {
    return `${label} could not be submitted: ${humanizeMessage(rawMsg) || 'the pet weight is outside the approved dosage band.'}`;
  }
  if (code === 'NO_REFILLS_REMAINING') {
    return `${label} could not be submitted: no refills remain on this prescription. Please contact the clinic for a renewal.`;
  }
  if (code === 'DUPLICATE_ACTIVE_REFILL') {
    return `${label} could not be submitted: an active refill request is already open for this prescription.`;
  }
  if (code === 'PRESCRIPTION_EXPIRED') {
    return `${label} could not be submitted: this prescription has expired.`;
  }
  if (code === 'HANDLING_CONSTRAINT_MISMATCH') {
    return `${label} could not be booked: ${humanizeMessage(rawMsg) || 'this clinic slot does not match the pet’s handling requirements.'}`;
  }
  if (code === 'LAB_PREREQUISITE_MISSING') {
    return `${label} could not be booked: cleared pre-anesthetic bloodwork within 30 days is required before dental cleaning.`;
  }
  if (code === 'SLOT_CONFLICT') {
    return `${label} could not be completed: this clinic time slot is unavailable or overlaps another appointment.`;
  }
  if (code === 'stale_version' || code === 'version_conflict') {
    return 'Records were updated in another session. The portal has been refreshed—please review and try again.';
  }
  if (TOKEN_LABELS[code]) {
    return `${label} could not be completed: ${TOKEN_LABELS[code]}.`;
  }
  const clean = humanizeMessage(rawMsg);
  return clean ? `${label} could not be completed: ${clean}` : `${label} could not be completed.`;
}

const CLINIC_TZ = 'America/New_York';

function formatDate(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso);
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: CLINIC_TZ });
}

function formatDateTime(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso);
  const datePart = d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric', timeZone: CLINIC_TZ });
  const timePart = d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true, timeZone: CLINIC_TZ });
  return `${datePart} · ${timePart} ET`;
}

function formatTimeRange(startIso, endIso) {
  if (!startIso) return '—';
  const s = new Date(startIso);
  const e = endIso ? new Date(endIso) : null;
  if (Number.isNaN(s.getTime())) return String(startIso);
  const day = s.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric', timeZone: CLINIC_TZ });
  const t1 = s.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true, timeZone: CLINIC_TZ });
  if (!e || Number.isNaN(e.getTime())) return `${day} · ${t1} ET`;
  const t2 = e.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true, timeZone: CLINIC_TZ });
  return `${day} · ${t1}–${t2} ET`;
}

function formatShortTime(startIso, endIso) {
  if (!startIso) return '';
  const s = new Date(startIso);
  const e = endIso ? new Date(endIso) : null;
  if (Number.isNaN(s.getTime())) return '';
  const t1 = s.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true, timeZone: CLINIC_TZ });
  if (!e || Number.isNaN(e.getTime())) return `${t1} ET`;
  const t2 = e.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true, timeZone: CLINIC_TZ });
  return `${t1}–${t2} ET`;
}

function renderCustomSelect(dropdownId, options, selectedValue, onSelect, ariaLabel) {
  const isOpen = state.openDropdown === dropdownId;
  const current = options.find((o) => o.value === selectedValue) || options[0] || { value: '', label: 'None available' };
  return el('div', { class: 'cv-select-wrap' },
    el('button', {
      type: 'button',
      class: 'cv-select-btn',
      'aria-label': ariaLabel,
      'aria-haspopup': 'listbox',
      'aria-expanded': isOpen ? 'true' : 'false',
      onClick: (ev) => {
        ev.stopPropagation();
        state.openDropdown = isOpen ? null : dropdownId;
        render(true);
      },
    },
      el('span', { class: 'cv-select-label' }, current.label),
      el('span', { class: 'cv-select-caret', 'aria-hidden': 'true' }, isOpen ? '▲' : '▼')
    ),
    isOpen
      ? el('div', { class: 'cv-select-menu', role: 'listbox', 'aria-label': ariaLabel },
          ...options.map((opt) =>
            el('button', {
              type: 'button',
              role: 'option',
              class: 'cv-select-opt',
              'aria-selected': opt.value === current.value ? 'true' : 'false',
              onClick: (ev) => {
                ev.stopPropagation();
                state.openDropdown = null;
                onSelect(opt.value);
              },
            },
              el('span', {}, opt.label),
              opt.value === current.value ? el('span', { 'aria-hidden': 'true' }, '✓') : null
            )
          )
        )
      : null
  );
}

function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'class') node.className = v;
    else if (k === 'value') node.value = v;
    else if (k === 'checked') node.checked = Boolean(v);
    else if (k.startsWith('on') && typeof v === 'function') node.addEventListener(k.slice(2).toLowerCase(), v);
    else if (v !== null && v !== undefined && v !== false) node.setAttribute(k, v === true ? '' : String(v));
  }
  for (const ch of children.flat()) {
    if (ch === null || ch === undefined || ch === false) continue;
    node.append(typeof ch === 'string' ? document.createTextNode(ch) : ch);
  }
  return node;
}

function metaRow(label, value) {
  return el('div', { class: 'metadata-line' },
    el('span', {}, label),
    typeof value === 'string' ? el('strong', {}, value) : value
  );
}

const VALID_TABS = new Set(['pets', 'appointments', 'clearances', 'prescriptions']);

function parseRoute() {
  const raw = (window.location.hash || '').replace(/^#/, '');
  if (!raw || raw.startsWith('access=')) return;
  const parts = raw.replace(/^\/+/, '').split('/').filter(Boolean);
  if (parts[0] && VALID_TABS.has(parts[0])) {
    state.tab = parts[0];
    state.selectedId = parts[1] ? decodeURIComponent(parts[1]) : null;
    if (state.tab === 'pets' && state.selectedId) {
      const targetPet = state.allPets.find((p) => p.id === state.selectedId);
      if (targetPet && targetPet.status !== 'active') state.includeInactive = true;
    }
  }
}

function syncRoute(replace = false) {
  const target = state.selectedId
    ? `#/${state.tab}/${encodeURIComponent(state.selectedId)}`
    : `#/${state.tab}`;
  if (window.location.hash !== target) {
    if (replace || isPopNavigating) history.replaceState(null, '', target);
    else history.pushState(null, '', target);
  }
}

function handleHistoryEvent() {
  isPopNavigating = true;
  parseRoute();
  render();
  isPopNavigating = false;
}

window.addEventListener('popstate', handleHistoryEvent);
window.addEventListener('hashchange', handleHistoryEvent);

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
    const nextRoute = hash.get('route');
    const targetHash = nextRoute && nextRoute.startsWith('/') ? `#${nextRoute}` : '#/pets';
    history.replaceState(null, '', targetHash);
    parseRoute();
    return;
  }
  const r = await fetch('/session');
  if (!r.ok) throw new Error('Open the access URL printed by the CloverVet web launcher.');
  csrfToken = (await r.json()).csrf;
  parseRoute();
  syncRoute(true);
}

async function callTool(name, args = {}) {
  const r = await fetch('/api/call', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-pale-csrf': csrfToken },
    body: JSON.stringify({ name, arguments: args }),
  });
  const data = await r.json();
  if (data.version) state.version = data.version;
  return data;
}

function reqId(prefix) {
  return `${prefix}-${Date.now()}-${Math.floor(Math.random() * 10000)}`;
}

async function refreshAll() {
  const [pets, allPetsRes, appts, slots, clrs, vaxes, rxs] = await Promise.all([
    callTool('clovervet.pet.list', { include_inactive: state.includeInactive }),
    callTool('clovervet.pet.list', { include_inactive: true }),
    callTool('clovervet.appointment.list', {}),
    callTool('clovervet.slot.search', {}),
    callTool('clovervet.clearance.list', {}),
    callTool('clovervet.vaccination.list', {}),
    callTool('clovervet.prescription.list', {}),
  ]);
  state.pets = pets.items || [];
  state.allPets = allPetsRes.items || state.pets;
  state.appointments = appts.items || [];
  state.slots = slots.items || [];
  state.clearances = clrs.items || [];
  state.clearanceEff = Object.fromEntries((clrs.effective_statuses || []).map((c) => [c.id, c.effective_status]));
  state.vaccinations = vaxes.vaccinations || [];
  state.labResults = vaxes.lab_results || [];
  state.prescriptions = rxs.prescriptions || rxs.items || [];
  state.refills = rxs.refill_requests || [];

  const details = await Promise.all(state.allPets.map((p) => callTool('clovervet.pet.get', { id: p.id })));
  state.petDetails = Object.fromEntries(state.allPets.map((p, i) => [p.id, details[i]]));

  // If deep-linked directly to an inactive pet (e.g., #/pets/pet-pepper), keep it accessible immediately.
  if (state.tab === 'pets' && state.selectedId) {
    const targetPet = state.allPets.find((p) => p.id === state.selectedId);
    if (targetPet && targetPet.status !== 'active' && !state.includeInactive) {
      state.includeInactive = true;
      state.pets = state.allPets;
    }
  }
  render(true);
}

async function runWrite(label, name, args) {
  const res = await callTool(name, { ...args, expected_version: state.version, request_id: reqId('gui') });
  if (res.status === 'committed') {
    state.notice = `${label} saved.`;
    state.noticeError = false;
  } else {
    state.notice = formatErrorNotice(label, res);
    state.noticeError = true;
  }
  await refreshAll();
}

function matchesQuery(text) {
  const q = state.query.trim().toLowerCase();
  return !q || String(text).toLowerCase().includes(q);
}

function makeHeroSvg(titleText, subText) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 924 112');
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', titleText);

  const bg = document.createElementNS(ns, 'rect');
  bg.setAttribute('width', '924');
  bg.setAttribute('height', '112');
  bg.setAttribute('fill', '#eaf4ee');
  svg.appendChild(bg);

  const stripe = document.createElementNS(ns, 'rect');
  stripe.setAttribute('x', '0');
  stripe.setAttribute('y', '0');
  stripe.setAttribute('width', '8');
  stripe.setAttribute('height', '112');
  stripe.setAttribute('fill', '#1b5e3c');
  svg.appendChild(stripe);

  const badge = document.createElementNS(ns, 'circle');
  badge.setAttribute('cx', '60');
  badge.setAttribute('cy', '56');
  badge.setAttribute('r', '28');
  badge.setAttribute('fill', '#1b5e3c');
  svg.appendChild(badge);

  const monogram = document.createElementNS(ns, 'text');
  monogram.setAttribute('x', '60');
  monogram.setAttribute('y', '63');
  monogram.setAttribute('text-anchor', 'middle');
  monogram.setAttribute('fill', '#ffffff');
  monogram.setAttribute('font-size', '20');
  monogram.setAttribute('font-weight', '700');
  monogram.textContent = 'CV';
  svg.appendChild(monogram);

  const t1 = document.createElementNS(ns, 'text');
  t1.setAttribute('x', '108');
  t1.setAttribute('y', '50');
  t1.setAttribute('fill', '#13442b');
  t1.setAttribute('font-size', '20');
  t1.setAttribute('font-weight', '700');
  t1.textContent = titleText;
  svg.appendChild(t1);

  const t2 = document.createElementNS(ns, 'text');
  t2.setAttribute('x', '108');
  t2.setAttribute('y', '76');
  t2.setAttribute('fill', '#42524b');
  t2.setAttribute('font-size', '13.5');
  t2.textContent = subText;
  svg.appendChild(t2);

  return svg;
}

function renderPetsView() {
  const pool = state.includeInactive ? state.allPets : state.pets;
  const deepLinkedInactive = state.selectedId
    ? state.allPets.find((p) => p.id === state.selectedId && !pool.some((x) => x.id === p.id))
    : null;
  const visiblePool = deepLinkedInactive ? [...pool, deepLinkedInactive] : pool;
  const items = visiblePool.filter((p) =>
    matchesQuery(`${p.name} ${p.breed} ${labelOf(p.species)} ${labelOf(p.status)}`)
  );
  const selected = items.find((p) => p.id === state.selectedId) || items[0] || null;
  if (selected && state.selectedId !== selected.id) state.selectedId = selected.id;

  const pageHead = el('div', { class: 'cv-page-head' },
    el('h1', {}, 'Pet Health Chart & Travel Readiness'),
    el('p', {}, 'Review each pet’s clinical chart, visit timeline, immunization dates, lab validity, and authorized caretakers.')
  );

  const petPills = el('div', { class: 'cv-pet-pills', id: 'records', role: 'tablist', 'aria-label': 'Household pets' },
    ...items.map((p) => {
      const active = selected && selected.id === p.id;
      return el('button', {
        class: 'cv-pet-pill',
        type: 'button',
        'aria-pressed': active ? 'true' : 'false',
        onClick: () => { state.selectedId = p.id; state.petEditForId = null; render(); },
      }, `${p.name} · ${labelOf(p.species)} (${labelOf(p.status)})`);
    })
  );

  let detailPane;
  if (!selected) {
    detailPane = el('section', { class: 'cv-profile-card' }, el('div', { class: 'empty' }, el('h3', {}, 'Select a pet')));
  } else {
    if (state.petEditForId !== selected.id) {
      state.petEditForId = selected.id;
      state.petEditWeight = String(selected.weight_kg);
      state.petEditNotes = selected.notes || '';
    }
    const det = state.petDetails[selected.id] || {};
    const vaxes = det.vaccinations || [];
    const labs = det.lab_results || [];
    const petClrs = state.clearances.filter((c) => c.pet_id === selected.id);
    const petRxs = state.prescriptions.filter((r) => r.pet_id === selected.id);
    const cardUrl = petPhotoUrl(selected.id);
    const petAppts = state.appointments
      .filter((a) => a.pet_id === selected.id)
      .sort((a, b) => String(b.starts_at || '').localeCompare(String(a.starts_at || '')));
    const caretakers = (selected.authorized_caretakers || []).map((c) => `${personName(c.person_ref)} (${labelOf(c.scope)})`);
    const nextAppt = state.appointments.find((a) => a.pet_id === selected.id && a.status === 'scheduled');

    detailPane = el('section', { class: 'cv-profile-card', 'aria-label': 'Pet profile details' },
      el('div', { class: 'cv-profile-top' },
        el('div', { class: 'cv-pet-banner' },
          cardUrl
            ? el('figure', { class: 'cv-photo-figure' },
                el('img', { class: 'cv-pet-portrait', src: cardUrl, alt: `${selected.name} (${selected.breed})` }),
                el('figcaption', { class: 'cv-photo-credit' }, photoCredit(selected.id))
              )
            : null,
          el('div', {},
            el('span', { class: 'kicker' }, `${labelOf(selected.species)} · ${selected.breed}`),
            el('h2', {}, selected.name),
            el('div', { class: 'tags' },
              el('span', { class: selected.status === 'active' ? 'tag' : 'tag warn' }, labelOf(selected.status)),
              el('span', { class: 'tag' }, `${selected.weight_kg} kg`),
              ...(selected.handling_flags || []).length
                ? selected.handling_flags.map((h) => el('span', { class: 'tag' }, labelOf(h)))
                : [el('span', { class: 'tag' }, 'Standard Handling')]
            ),
            el('div', { class: 'actions' },
              el('button', {
                type: 'button',
                class: 'primary',
                onClick: () => { state.tab = 'appointments'; state.selectedPetForSlot = selected.id; state.selectedId = null; render(); },
              }, `Book Visit for ${selected.name}`),
              el('button', {
                type: 'button',
                onClick: () => { state.tab = 'clearances'; state.selectedId = null; render(); },
              }, 'Clearances & Labs'),
              el('button', {
                type: 'button',
                onClick: () => { state.tab = 'prescriptions'; state.selectedId = null; render(); },
              }, 'Prescriptions')
            )
          )
        ),
        selected.card_asset_id === 'card-missing-optional'
          ? el('div', { class: 'cv-form-box' },
              el('strong', {}, 'Prior-Clinic Scan Unavailable'),
              el('div', { class: 'cv-photo-credit' }, 'Structured vaccination and lab records are listed below.')
            )
          : null
      ),
      el('div', { class: 'cv-vitals-strip' },
        el('div', { class: 'cv-vital-box' },
          el('div', { class: 'cv-vital-label' }, 'Recorded Weight'),
          el('div', { class: 'cv-vital-value' }, `${selected.weight_kg} kg`)
        ),
        el('div', { class: 'cv-vital-box' },
          el('div', { class: 'cv-vital-label' }, 'Last Physical Exam'),
          el('div', { class: 'cv-vital-value' }, formatDate(selected.last_exam_at))
        ),
        el('div', { class: 'cv-vital-box' },
          el('div', { class: 'cv-vital-label' }, 'Annual Exam Valid Until'),
          el('div', { class: 'cv-vital-value' }, formatDate(selected.exam_valid_until))
        ),
        el('div', { class: 'cv-vital-box' },
          el('div', { class: 'cv-vital-label' }, 'Next Visit'),
          el('div', { class: 'cv-vital-value' }, nextAppt ? formatDate(nextAppt.starts_at) : 'None scheduled')
        )
      ),
      el('div', { class: 'cv-meta-grid' },
        metaRow('Primary Clinic', branchName(selected.primary_branch_id)),
        metaRow('Primary Veterinarian', vetName(selected.primary_vet_id)),
        metaRow('Microchip Number', selected.microchip_id || 'None on file'),
        metaRow('Allergies', (selected.allergies || []).length ? selected.allergies.map(labelOf).join(', ') : 'None recorded'),
        metaRow('Authorized Caretakers', caretakers.join(' · ') || 'Owner only'),
        selected.notes ? metaRow('Owner Notes', selected.notes) : metaRow('Owner Notes', 'None recorded')
      ),
      selected.status === 'active'
        ? el('div', { class: 'cv-form-box' },
            el('h3', {}, `Update ${selected.name}'s Profile`),
            el('div', { class: 'cv-meta-grid' },
              el('label', { class: 'field' },
                el('span', {}, 'Recorded Weight (kg)'),
                el('input', {
                  type: 'number',
                  step: '0.1',
                  value: state.petEditWeight,
                  onInput: (ev) => { state.petEditWeight = ev.target.value; },
                })
              ),
              el('label', { class: 'field' },
                el('span', {}, 'Care & Handling Notes'),
                el('input', {
                  type: 'text',
                  value: state.petEditNotes,
                  placeholder: 'Optional clinic or handling note',
                  onInput: (ev) => { state.petEditNotes = ev.target.value; },
                })
              )
            ),
            el('div', { class: 'actions' },
              el('button', {
                type: 'button',
                class: 'primary',
                onClick: () => {
                  const weight = Number(state.petEditWeight);
                  const patch = { notes: state.petEditNotes };
                  if (Number.isFinite(weight) && weight > 0) patch.weight_kg = weight;
                  runWrite(`Update ${selected.name}'s profile`, 'clovervet.pet.update', { id: selected.id, patch });
                },
              }, 'Save profile changes')
            )
          )
        : null,
      el('div', { class: 'cv-ledger-section' },
        el('h3', {}, `Visit Timeline (${petAppts.length})`),
        petAppts.length
          ? el('div', { class: 'cv-timeline' },
              ...petAppts.map((a) =>
                el('div', { class: 'cv-timeline-item' },
                  el('div', {},
                    el('strong', {}, `${labelOf(a.visit_type)} · ${branchName(a.branch_id)}`),
                    el('div', {}, `${vetName(a.vet_id)}${a.notes ? ` — ${a.notes}` : ''}`)
                  ),
                  el('div', {},
                    el('span', { class: 'tag' }, labelOf(a.status)),
                    el('div', {}, formatDate(a.starts_at))
                  )
                )
              )
            )
          : metaRow('Visits', 'No clinic visits recorded yet')
      ),
      el('div', { class: 'cv-ledger-section' },
        el('h3', {}, `Vaccination Record (${vaxes.length})`),
        vaxes.length
          ? el('div', { class: 'cv-table-wrap' },
              el('table', { class: 'cv-table' },
                el('thead', {},
                  el('tr', {},
                    el('th', {}, 'Vaccine'),
                    el('th', {}, 'Clinic'),
                    el('th', {}, 'Administered'),
                    el('th', {}, 'Expires')
                  )
                ),
                el('tbody', {},
                  ...vaxes.map((v) =>
                    el('tr', {},
                      el('td', {}, el('strong', {}, labelOf(v.vaccine_type))),
                      el('td', {}, branchName(v.clinic_branch_id)),
                      el('td', {}, formatDate(v.administered_at)),
                      el('td', {}, formatDate(v.expires_at))
                    )
                  )
                )
              )
            )
          : metaRow('Vaccinations', 'No vaccination records on file')
      ),
      el('div', { class: 'cv-ledger-section' },
        el('h3', {}, `Lab Results (${labs.length})`),
        labs.length
          ? el('div', { class: 'cv-table-wrap' },
              el('table', { class: 'cv-table' },
                el('thead', {},
                  el('tr', {},
                    el('th', {}, 'Diagnostic Panel'),
                    el('th', {}, 'Result'),
                    el('th', {}, 'Collected'),
                    el('th', {}, 'Valid Until')
                  )
                ),
                el('tbody', {},
                  ...labs.map((l) =>
                    el('tr', {},
                      el('td', {}, el('strong', {}, labelOf(l.panel_type))),
                      el('td', {}, el('span', { class: 'tag' }, labelOf(l.status))),
                      el('td', {}, formatDate(l.collected_at)),
                      el('td', {}, formatDate(l.valid_until))
                    )
                  )
                )
              )
            )
          : metaRow('Lab Results', 'No lab panels on file')
      ),
      petClrs.length
        ? el('div', { class: 'cv-ledger-section' },
            el('h3', {}, `Health Certificates (${petClrs.length})`),
            el('div', { class: 'cv-meta-grid' },
              ...petClrs.map((c) => {
                const eff = state.clearanceEff[c.id] || c.status;
                return metaRow(
                  `${labelOf(c.clearance_type)} (${labelOf(eff)})`,
                  `Stay ${formatDate(c.stay_start_at)} – ${formatDate(c.stay_end_at)} · Valid until ${formatDate(c.valid_until)}`
                );
              })
            )
          )
        : null,
      petRxs.length
        ? el('div', { class: 'cv-ledger-section' },
            el('h3', {}, `Prescriptions (${petRxs.length})`),
            el('div', { class: 'cv-meta-grid' },
              ...petRxs.map((r) =>
                metaRow(r.medication_name, `${r.refills_remaining} refills left · ${r.min_weight_kg}–${r.max_weight_kg} kg band`)
              )
            )
          )
        : null
    );
  }
  return el('div', {}, pageHead, petPills, detailPane);
}

function renderAppointmentsView() {
  // Strictly separate OPEN bookable clinic slots from MY VISITS (upcoming + past).
  const openSlots = state.slots
    .filter((s) => s.status === 'open')
    .filter((s) => matchesQuery(`${branchName(s.branch_id)} ${vetName(s.vet_id)} ${(s.visit_types || []).map(labelOf).join(' ')}`));

  const activePets = state.allPets.filter((p) => p.status === 'active');
  const chosenPet = activePets.find((p) => p.id === state.selectedPetForSlot) || activePets[0] || null;
  const chosenSlot = openSlots.find((s) => s.id === state.selectedOpenSlotId) || openSlots[0] || null;
  if (chosenSlot && state.selectedOpenSlotId !== chosenSlot.id) state.selectedOpenSlotId = chosenSlot.id;

  const slotVisitTypes = (chosenSlot && chosenSlot.visit_types && chosenSlot.visit_types.length)
    ? chosenSlot.visit_types
    : ['wellness_exam'];
  const visitType = slotVisitTypes.includes(state.selectedVisitType) ? state.selectedVisitType : slotVisitTypes[0];
  const featuredBranch = chosenSlot ? chosenSlot.branch_id : 'br-oakwood';

  const matchingVisits = state.appointments
    .filter((a) => matchesQuery(`${petName(a.pet_id)} ${labelOf(a.visit_type)} ${branchName(a.branch_id)} ${vetName(a.vet_id)} ${labelOf(a.status)}`))
    .sort((a, b) => String(b.starts_at || '').localeCompare(String(a.starts_at || '')));
  const upcomingVisits = matchingVisits.filter((a) => a.status === 'scheduled');
  const pastVisits = matchingVisits.filter((a) => a.status !== 'scheduled');

  const pageHead = el('div', { class: 'cv-page-head' },
    el('h1', {}, 'Clinic Appointments & Scheduling'),
    el('p', {}, 'Book an open clinic slot at Oakwood or Harbor clinics, or manage and reschedule your household’s veterinary visits.')
  );

  const subTabs = el('div', { class: 'cv-filter-bar' },
    el('div', { class: 'actions' },
      el('button', {
        type: 'button',
        class: state.apptSubTab === 'book' ? 'primary' : '',
        'aria-pressed': state.apptSubTab === 'book' ? 'true' : 'false',
        onClick: () => { state.apptSubTab = 'book'; render(true); },
      }, `Book an Appointment (${openSlots.length} open)`),
      el('button', {
        type: 'button',
        class: state.apptSubTab === 'visits' ? 'primary' : '',
        'aria-pressed': state.apptSubTab === 'visits' ? 'true' : 'false',
        onClick: () => { state.apptSubTab = 'visits'; render(true); },
      }, `My Visits (${upcomingVisits.length} upcoming · ${pastVisits.length} past)`)
    )
  );

  const bookingNotes = el('div', { class: 'cv-booking-notes', 'aria-label': 'Clinic scheduling policies' },
    el('p', {},
      el('strong', {}, 'Handling & clinic matching: '),
      'CloverVet automatically enforces Fear-Free Room and Cat-Only Slot preferences when booking or rescheduling your pet. Dental cleaning visits require cleared pre-anesthetic bloodwork within 30 days.'
    ),
    el('p', {},
      el('strong', {}, 'Two local clinics: '),
      'CloverVet Oakwood Clinic (410 Oakwood Ave) and CloverVet Harbor Feline & General (88 Harbor View Rd). Need to reschedule or cancel an existing visit? Open the My Visits tab above.'
    )
  );

  const shortBranch = (id) => (id === 'br-oakwood' ? 'Oakwood Clinic' : id === 'br-harbor' ? 'Harbor Clinic' : branchName(id));
  const slotOptions = openSlots.map((s) => ({
    value: s.id,
    label: `${formatDate(s.starts_at)} · ${formatShortTime(s.starts_at, s.ends_at)} · ${shortBranch(s.branch_id)} · ${vetName(s.vet_id)}`,
  }));

  const bookingBand = el('section', { class: 'cv-booking-band', 'aria-label': 'Book an appointment' },
    el('div', {},
      el('h2', {}, 'Book an Open Clinic Slot'),
      el('p', { class: 'cv-sub' }, `${openSlots.length} open time slots currently available across Oakwood & Harbor clinics (all times Eastern Time).`),
      el('div', { class: 'fields' },
        el('div', { class: 'cv-book-pet field' },
          el('span', {}, 'Select Pet'),
          el('div', { class: 'cv-pet-picker', role: 'group', 'aria-label': 'Select pet for appointment' },
            ...activePets.map((p) =>
              el('button', {
                type: 'button',
                class: 'cv-pet-pill',
                'aria-pressed': chosenPet && chosenPet.id === p.id ? 'true' : 'false',
                onClick: () => { state.selectedPetForSlot = p.id; render(true); },
              },
                el('img', { class: 'cv-pet-avatar-xs', src: petPhotoUrl(p.id), alt: '' }),
                el('span', {}, p.name),
                el('small', {}, p.breed)
              )
            )
          )
        ),
        el('div', { class: 'cv-book-slot field' },
          el('span', {}, 'Available Clinic Slot'),
          renderCustomSelect(
            'book-slot',
            slotOptions,
            chosenSlot ? chosenSlot.id : '',
            (val) => { state.selectedOpenSlotId = val; state.selectedVisitType = ''; render(true); },
            'Available Clinic Slot'
          )
        ),
        el('div', { class: 'cv-book-visit field' },
          el('span', {}, 'Visit Type'),
          el('div', { class: 'cv-pill-row', role: 'group', 'aria-label': 'Select visit type' },
            ...slotVisitTypes.map((vt) =>
              el('button', {
                type: 'button',
                class: 'cv-choice-pill',
                'aria-pressed': visitType === vt ? 'true' : 'false',
                onClick: () => { state.selectedVisitType = vt; render(true); },
              }, labelOf(vt))
            )
          )
        ),
        chosenSlot
          ? el('div', { class: 'tags' },
              el('span', { class: 'tag' }, formatTimeRange(chosenSlot.starts_at, chosenSlot.ends_at)),
              chosenSlot.fear_free_room ? el('span', { class: 'tag' }, 'Fear-Free Room') : null,
              chosenSlot.cat_only_slot ? el('span', { class: 'tag' }, 'Cat-Only Slot') : null
            )
          : null,
        el('div', { class: 'actions' },
          chosenPet && chosenSlot
            ? el('button', {
                type: 'button',
                class: 'primary',
                onClick: () => runWrite(`Book ${labelOf(visitType)} for ${chosenPet.name}`, 'clovervet.appointment.book', {
                  pet_id: chosenPet.id,
                  slot_id: chosenSlot.id,
                  visit_type: visitType,
                }),
              }, `Book Appointment for ${chosenPet.name}`)
            : el('span', { class: 'cv-photo-credit' }, 'No matching open slots available.')
        )
      )
    ),
    el('div', { class: 'cv-clinic-card' },
      el('figure', { class: 'cv-photo-figure' },
        el('img', {
          class: 'cv-clinic-photo',
          src: branchPhotoUrl(featuredBranch),
          alt: `${branchName(featuredBranch)} exam room`,
        }),
        el('figcaption', { class: 'cv-photo-credit' }, photoCredit(featuredBranch))
      ),
      el('h3', {}, branchName(featuredBranch)),
      el('p', {}, BRANCH_INFO[featuredBranch] || 'Accredited CloverVet clinic facility.'),
      chosenSlot ? el('div', { class: 'cv-photo-credit' }, `Attending: ${vetName(chosenSlot.vet_id)}`) : null
    )
  );

  const upcomingSection = el('section', { class: 'cv-section-block', id: 'records', 'aria-label': 'Upcoming scheduled appointments' },
    el('div', { class: 'cv-section-head' },
      el('h2', {}, `Upcoming Visits (${upcomingVisits.length})`),
      el('div', { class: 'actions' },
        ...[
          ['all', `Show All (${matchingVisits.length})`],
          ['upcoming', `Upcoming Only (${upcomingVisits.length})`],
          ['past', `Past & Cancelled (${pastVisits.length})`],
        ].map(([fid, flabel]) =>
          el('button', {
            type: 'button',
            'aria-pressed': state.visitFilter === fid ? 'true' : 'false',
            onClick: () => { state.visitFilter = fid; render(); },
          }, flabel)
        )
      )
    ),
    state.visitFilter !== 'past'
      ? (upcomingVisits.length
          ? el('div', {},
              ...upcomingVisits.map((a) => {
                const reschedId = openSlots.some((s) => s.id === state.rescheduleSlots[a.id])
                  ? state.rescheduleSlots[a.id]
                  : (openSlots[0] ? openSlots[0].id : '');
                return el('article', { class: 'cv-visit-item' },
                  el('div', { class: 'cv-visit-top' },
                    el('div', { class: 'cv-pet-banner' },
                      el('img', { class: 'cv-pet-avatar-sm', src: petPhotoUrl(a.pet_id), alt: petName(a.pet_id) }),
                      el('div', {},
                        el('span', { class: 'kicker' }, `Confirmation ${a.confirmation_code}`),
                        el('strong', {}, `${petName(a.pet_id)} · ${labelOf(a.visit_type)}`),
                        el('div', { class: 'cv-photo-credit' }, `${branchName(a.branch_id)} · ${vetName(a.vet_id)} · Caretaker: ${personName(a.caretaker_person_ref)}`)
                      )
                    ),
                    el('div', {},
                      el('span', { class: 'tag' }, labelOf(a.status)),
                      el('div', { class: 'cv-photo-credit' }, formatTimeRange(a.starts_at, a.ends_at))
                    )
                  ),
                  a.notes ? el('div', { class: 'cv-photo-credit' }, `Notes: ${a.notes}`) : null,
                  el('div', { class: 'cv-visit-controls' },
                    openSlots.length
                      ? el('div', { class: 'field' },
                          el('span', {}, 'Move to Open Slot'),
                          renderCustomSelect(
                            `resched-${a.id}`,
                            slotOptions,
                            reschedId,
                            (val) => { state.rescheduleSlots[a.id] = val; render(true); },
                            `Move ${petName(a.pet_id)} appointment to open slot`
                          )
                        )
                      : null,
                    openSlots.length
                      ? el('button', {
                          type: 'button',
                          class: 'primary',
                          onClick: () => runWrite('Reschedule appointment', 'clovervet.appointment.reschedule', {
                            id: a.id,
                            new_slot_id: reschedId,
                          }),
                        }, 'Reschedule appointment')
                      : null,
                    el('button', {
                      type: 'button',
                      onClick: () => runWrite('Cancel appointment', 'clovervet.appointment.cancel', {
                        id: a.id,
                        reason: 'Cancelled in portal',
                      }),
                    }, 'Cancel appointment')
                  )
                );
              })
            )
          : el('p', { class: 'cv-photo-credit' }, 'No upcoming scheduled appointments.'))
      : null,
    state.visitFilter !== 'upcoming'
      ? el('div', { class: 'cv-ledger-section' },
          el('h3', {}, `Past & Cancelled Visits (${pastVisits.length})`),
          pastVisits.length
            ? el('div', { class: 'cv-table-wrap' },
                el('table', { class: 'cv-table' },
                  el('thead', {},
                    el('tr', {},
                      el('th', {}, 'Pet'),
                      el('th', {}, 'Visit Type'),
                      el('th', {}, 'Clinic & Veterinarian'),
                      el('th', {}, 'Date'),
                      el('th', {}, 'Status')
                    )
                  ),
                  el('tbody', {},
                    ...pastVisits.map((a) =>
                      el('tr', {},
                        el('td', {},
                          el('span', { class: 'cv-pet-cell' },
                            el('img', { class: 'cv-pet-avatar-xs', src: petPhotoUrl(a.pet_id), alt: petName(a.pet_id) }),
                            el('span', {}, petName(a.pet_id))
                          )
                        ),
                        el('td', {}, labelOf(a.visit_type)),
                        el('td', {}, `${branchName(a.branch_id)} · ${vetName(a.vet_id)}`),
                        el('td', {}, formatDate(a.starts_at)),
                        el('td', {}, el('span', { class: a.status === 'cancelled' ? 'tag warn' : 'tag' }, labelOf(a.status)))
                      )
                    )
                  )
                )
              )
            : el('p', { class: 'cv-photo-credit' }, 'No past visits recorded.')
        )
      : null
  );

  return state.apptSubTab === 'book'
    ? el('div', {}, pageHead, subTabs, bookingBand, bookingNotes)
    : el('div', {}, pageHead, subTabs, upcomingSection);
}

function renderClearancesView() {
  const clrItems = state.clearances.map((c) => ({ kind: 'clearance', id: `c:${c.id}`, data: c }));
  const vaxItems = state.vaccinations.map((v) => ({ kind: 'vaccination', id: `v:${v.id}`, data: v }));
  const labItems = state.labResults.map((l) => ({ kind: 'lab', id: `l:${l.id}`, data: l }));

  const filterFn = (item) => {
    if (item.kind === 'clearance') {
      const c = item.data;
      const eff = state.clearanceEff[c.id] || c.status;
      return matchesQuery(`${petName(c.pet_id)} ${labelOf(c.clearance_type)} ${labelOf(eff)} ${c.notes || ''}`);
    }
    if (item.kind === 'vaccination') {
      const v = item.data;
      return matchesQuery(`${petName(v.pet_id)} ${labelOf(v.vaccine_type)} ${branchName(v.clinic_branch_id)}`);
    }
    const l = item.data;
    return matchesQuery(`${petName(l.pet_id)} ${labelOf(l.panel_type)} ${labelOf(l.status)} ${l.note || ''}`);
  };

  const fClrs = clrItems.filter(filterFn);
  const fVaxes = vaxItems.filter(filterFn);
  const fLabs = labItems.filter(filterFn);

  let combined = [...fClrs, ...fVaxes, ...fLabs];
  if (state.clearanceFilter === 'clearances') combined = fClrs;
  else if (state.clearanceFilter === 'vaccinations') combined = fVaxes;
  else if (state.clearanceFilter === 'labs') combined = fLabs;

  const selected = combined.find((x) => x.id === state.selectedId) || combined[0] || null;
  if (selected && state.selectedId !== selected.id) state.selectedId = selected.id;

  const pageHead = el('div', { class: 'cv-page-head' },
    el('h1', {}, 'Vaccinations, Labs & Health Certificates'),
    el('p', {}, 'Verify domestic travel and boarding health certificates, immunization dates, and laboratory screening results.')
  );

  const heroBanner = el('div', { class: 'cv-hero-visual' },
    makeHeroSvg('CloverVet Health Certificate & Immunization Ledger', 'Accredited veterinary certificates, core & rabies vaccine dates, and heartworm lab validity')
  );

  // Single "New certificate" button in the toolbar (no duplicate button inside the detail panel).
  const filterBar = el('div', { class: 'cv-filter-bar' },
    el('div', { class: 'actions' },
      ...[
        ['all', `All (${fClrs.length + fVaxes.length + fLabs.length})`],
        ['clearances', `Certificates (${fClrs.length})`],
        ['vaccinations', `Vaccines (${fVaxes.length})`],
        ['labs', `Labs (${fLabs.length})`],
      ].map(([fid, flabel]) =>
        el('button', {
          type: 'button',
          'aria-pressed': state.clearanceFilter === fid ? 'true' : 'false',
          onClick: () => { state.clearanceFilter = fid; state.selectedId = null; render(); },
        }, flabel)
      )
    ),
    el('button', {
      type: 'button',
      class: 'primary',
      onClick: () => { state.showIssueClearance = !state.showIssueClearance; render(); },
    }, state.showIssueClearance ? 'Hide issue form' : 'New certificate')
  );

  const activePets = state.allPets.filter((p) => p.status === 'active');
  const issueFormBox = state.showIssueClearance
    ? el('section', { class: 'cv-form-box', 'aria-label': 'Issue new health certificate' },
        el('h3', {}, 'Issue New Health Certificate'),
        el('div', { class: 'cv-meta-grid' },
          el('label', { class: 'field' },
            el('span', {}, 'Pet'),
            el('select', {
              value: state.issuePetId,
              onChange: (ev) => { state.issuePetId = ev.target.value; render(); },
            }, ...activePets.map((p) => el('option', { value: p.id }, `${p.name} (${labelOf(p.species)})`)))
          ),
          el('label', { class: 'field' },
            el('span', {}, 'Certificate Type'),
            el('select', {
              value: state.issueType,
              onChange: (ev) => { state.issueType = ev.target.value; render(); },
            },
              el('option', { value: 'boarding_stay' }, 'Boarding Stay Clearance'),
              el('option', { value: 'interstate_travel' }, 'Interstate Travel Certificate')
            )
          ),
          el('label', { class: 'field' },
            el('span', {}, 'Stay / Travel Start Date'),
            el('input', { type: 'date', value: state.issueStart, onInput: (ev) => { state.issueStart = ev.target.value; } })
          ),
          el('label', { class: 'field' },
            el('span', {}, 'Stay / Travel End Date'),
            el('input', { type: 'date', value: state.issueEnd, onInput: (ev) => { state.issueEnd = ev.target.value; } })
          )
        ),
        el('div', { class: 'actions' },
          el('button', {
            type: 'button',
            class: 'primary',
            onClick: () => runWrite(`Issue ${labelOf(state.issueType)}`, 'clovervet.clearance.issue', {
              pet_id: state.issuePetId,
              clearance_type: state.issueType,
              stay_start_at: `${state.issueStart}T12:00:00+00:00`,
              stay_end_at: `${state.issueEnd}T12:00:00+00:00`,
            }),
          }, 'Issue certificate')
        )
      )
    : null;

  // Compact certificate cards (small circular avatar, NOT 148px repeated banners)
  const certSection = (state.clearanceFilter === 'all' || state.clearanceFilter === 'clearances') && fClrs.length
    ? el('section', { class: 'cv-section-block', 'aria-label': 'Health certificates' },
        el('div', { class: 'cv-section-head' }, el('h2', {}, `Health Certificates (${fClrs.length})`)),
        el('div', { class: 'cv-cert-grid', id: 'records' },
          ...fClrs.map((item) => {
            const c = item.data;
            const eff = state.clearanceEff[c.id] || c.status;
            const active = selected && selected.id === item.id;
            return el('button', {
              class: 'cv-cert-card',
              type: 'button',
              'aria-pressed': active ? 'true' : 'false',
              onClick: () => { state.selectedId = item.id; render(); },
            },
              el('img', { class: 'cv-pet-avatar-sm', src: petPhotoUrl(c.pet_id), alt: `${petName(c.pet_id)} portrait` }),
              el('div', { class: 'record-body' },
                el('span', { class: 'kicker' }, petName(c.pet_id)),
                el('span', { class: 'record-title' }, labelOf(c.clearance_type)),
                el('span', { class: 'record-subtitle' }, `Stay: ${formatDate(c.stay_start_at)} – ${formatDate(c.stay_end_at)}`),
                el('div', { class: 'row-bottom' },
                  el('span', { class: eff === 'issued' ? 'tag' : 'tag warn' }, labelOf(eff)),
                  el('span', { class: 'tag' }, `Valid until ${formatDate(c.valid_until)}`)
                )
              )
            );
          })
        )
      )
    : null;

  // Selected certificate / vaccine / lab detail sheet
  let detailPane = null;
  if (selected && selected.kind === 'clearance') {
    const c = selected.data;
    const eff = state.clearanceEff[c.id] || c.status;
    detailPane = el('section', { class: 'detail', 'aria-label': 'Clearance details' },
      el('div', { class: 'detail-actions' },
        el('div', { class: 'actions' },
          el('button', {
            type: 'button',
            onClick: async () => {
              const res = await callTool('clovervet.clearance.check', {
                pet_id: c.pet_id,
                clearance_type: c.clearance_type,
                stay_start_at: c.stay_start_at,
                stay_end_at: c.stay_end_at,
              });
              state.notice = res.eligible
                ? `${petName(c.pet_id)} is eligible for ${labelOf(c.clearance_type)}.`
                : `Not eligible: ${(res.reasons || []).map(labelOf).join('; ')}.`;
              state.noticeError = !res.eligible;
              render();
            },
          }, 'Re-check eligibility'),
          eff === 'issued'
            ? el('button', {
                type: 'button',
                onClick: () => runWrite('Revoke certificate', 'clovervet.clearance.revoke', { id: c.id, reason: 'Revoked in portal' }),
              }, 'Revoke certificate')
            : null
        )
      ),
      el('article', { class: 'cv-doc-sheet' },
        el('div', { class: 'cv-doc-header' },
          el('div', { class: 'cv-pet-banner' },
            el('img', { class: 'cv-pet-avatar-sm', src: petPhotoUrl(c.pet_id), alt: petName(c.pet_id) }),
            el('div', {},
              el('span', { class: 'kicker' }, 'CloverVet Accredited Veterinary Health Certificate'),
              el('h2', {}, `${petName(c.pet_id)} — ${labelOf(c.clearance_type)}`)
            )
          ),
          el('span', { class: 'cv-doc-seal' }, labelOf(eff))
        ),
        el('div', { class: 'cv-meta-grid' },
          metaRow('Pet', petName(c.pet_id)),
          metaRow('Certificate Status', labelOf(eff)),
          metaRow('Stay / Travel Window', `${formatDate(c.stay_start_at)} – ${formatDate(c.stay_end_at)}`),
          metaRow('Issued On', formatDate(c.issued_at)),
          metaRow('Valid Until', formatDate(c.valid_until)),
          c.notes ? metaRow('Clinical Notes', c.notes) : null
        )
      )
    );
  } else if (selected && selected.kind === 'vaccination') {
    const v = selected.data;
    detailPane = el('section', { class: 'detail', 'aria-label': 'Vaccination record details' },
      el('div', { class: 'cv-pet-banner' },
        el('img', { class: 'cv-pet-avatar-sm', src: petPhotoUrl(v.pet_id), alt: petName(v.pet_id) }),
        el('div', {},
          el('span', { class: 'kicker' }, `${petName(v.pet_id)} · Vaccination Record`),
          el('h2', {}, `${labelOf(v.vaccine_type)} Immunization`)
        )
      ),
      el('div', { class: 'cv-meta-grid' },
        metaRow('Clinic Branch', branchName(v.clinic_branch_id)),
        metaRow('Administered On', formatDateTime(v.administered_at)),
        metaRow('Valid Until', formatDate(v.expires_at)),
        metaRow('Post-Vaccine Waiting Period', v.waiting_period_days ? `${v.waiting_period_days} days` : 'None'),
        v.lot_number ? metaRow('Vaccine Lot Number', v.lot_number) : null
      )
    );
  } else if (selected && selected.kind === 'lab') {
    const l = selected.data;
    detailPane = el('section', { class: 'detail', 'aria-label': 'Lab result details' },
      el('div', { class: 'cv-pet-banner' },
        el('img', { class: 'cv-pet-avatar-sm', src: petPhotoUrl(l.pet_id), alt: petName(l.pet_id) }),
        el('div', {},
          el('span', { class: 'kicker' }, `${petName(l.pet_id)} · Diagnostic Lab Panel`),
          el('h2', {}, labelOf(l.panel_type))
        )
      ),
      el('div', { class: 'cv-meta-grid' },
        metaRow('Result', labelOf(l.status)),
        metaRow('Collected On', formatDateTime(l.collected_at)),
        metaRow('Valid Until', formatDate(l.valid_until)),
        l.note ? metaRow('Laboratory Note', l.note) : null
      )
    );
  }

  // Clean medical tables for Vaccinations & Labs (no giant repeated photo banners!)
  const vaxTable = (state.clearanceFilter === 'all' || state.clearanceFilter === 'vaccinations') && fVaxes.length
    ? el('section', { class: 'cv-section-block', 'aria-label': 'Vaccination ledger' },
        el('div', { class: 'cv-section-head' }, el('h2', {}, `Immunization Ledger (${fVaxes.length})`)),
        el('div', { class: 'cv-table-wrap' },
          el('table', { class: 'cv-table' },
            el('thead', {},
              el('tr', {},
                el('th', {}, 'Pet'),
                el('th', {}, 'Vaccine'),
                el('th', {}, 'Clinic'),
                el('th', {}, 'Administered'),
                el('th', {}, 'Expires'),
                el('th', {}, 'Lot')
              )
            ),
            el('tbody', {},
              ...fVaxes.map((item) => {
                const v = item.data;
                const active = selected && selected.id === item.id;
                return el('tr', {
                  class: active ? 'cv-row-selectable cv-row-selected' : 'cv-row-selectable',
                  onClick: () => { state.selectedId = item.id; render(); },
                },
                  el('td', {},
                    el('span', { class: 'cv-pet-cell' },
                      el('img', { class: 'cv-pet-avatar-xs', src: petPhotoUrl(v.pet_id), alt: petName(v.pet_id) }),
                      el('span', {}, petName(v.pet_id))
                    )
                  ),
                  el('td', {}, el('strong', {}, labelOf(v.vaccine_type))),
                  el('td', {}, branchName(v.clinic_branch_id)),
                  el('td', {}, formatDate(v.administered_at)),
                  el('td', {}, formatDate(v.expires_at)),
                  el('td', {}, v.lot_number || '—')
                );
              })
            )
          )
        )
      )
    : null;

  const labTable = (state.clearanceFilter === 'all' || state.clearanceFilter === 'labs') && fLabs.length
    ? el('section', { class: 'cv-section-block', 'aria-label': 'Diagnostic lab results' },
        el('div', { class: 'cv-section-head' }, el('h2', {}, `Diagnostic Lab Results (${fLabs.length})`)),
        el('div', { class: 'cv-table-wrap' },
          el('table', { class: 'cv-table' },
            el('thead', {},
              el('tr', {},
                el('th', {}, 'Pet'),
                el('th', {}, 'Panel'),
                el('th', {}, 'Status'),
                el('th', {}, 'Collected'),
                el('th', {}, 'Valid Until'),
                el('th', {}, 'Notes')
              )
            ),
            el('tbody', {},
              ...fLabs.map((item) => {
                const l = item.data;
                const active = selected && selected.id === item.id;
                return el('tr', {
                  class: active ? 'cv-row-selectable cv-row-selected' : 'cv-row-selectable',
                  onClick: () => { state.selectedId = item.id; render(); },
                },
                  el('td', {},
                    el('span', { class: 'cv-pet-cell' },
                      el('img', { class: 'cv-pet-avatar-xs', src: petPhotoUrl(l.pet_id), alt: petName(l.pet_id) }),
                      el('span', {}, petName(l.pet_id))
                    )
                  ),
                  el('td', {}, el('strong', {}, labelOf(l.panel_type))),
                  el('td', {}, el('span', { class: 'tag' }, labelOf(l.status))),
                  el('td', {}, formatDate(l.collected_at)),
                  el('td', {}, formatDate(l.valid_until)),
                  el('td', {}, l.note || '—')
                );
              })
            )
          )
        )
      )
    : null;

  return el('div', {}, pageHead, heroBanner, filterBar, issueFormBox, certSection, detailPane, vaxTable, labTable);
}

function renderPrescriptionsView() {
  const items = state.prescriptions.filter((r) =>
    matchesQuery(`${r.medication_name} ${petName(r.pet_id)} ${(r.allergen_tags || []).map(labelOf).join(' ')}`)
  );
  const selected = items.find((r) => r.id === state.selectedId) || items[0] || null;
  if (selected && state.selectedId !== selected.id) state.selectedId = selected.id;

  const pageHead = el('div', { class: 'cv-page-head' },
    el('h1', {}, 'Clinic Pharmacy & Prescription Refills'),
    el('p', {}, 'Request clinic pickup or home delivery refills with automated allergy, weight-band, and heartworm safety checks.')
  );

  const listPane = el('section', { class: 'collection', 'aria-label': 'Prescriptions list' },
    el('div', { class: 'collection-head' },
      el('h2', { class: 'section-title' }, 'Active Prescriptions'),
      el('span', { class: 'tag' }, String(items.length))
    ),
    el('div', { id: 'records' },
      items.map((r) => {
        const active = selected && selected.id === r.id;
        return el('button', {
          class: 'record',
          type: 'button',
          'aria-pressed': active ? 'true' : 'false',
          onClick: () => { state.selectedId = r.id; render(); },
        },
          el('img', { class: 'cv-pet-avatar-sm', src: petPhotoUrl(r.pet_id), alt: petName(r.pet_id) }),
          el('div', { class: 'record-body' },
            el('div', { class: 'row-top' },
              el('strong', {}, petName(r.pet_id)),
              el('time', {}, `${r.refills_remaining} left`)
            ),
            el('span', { class: 'record-title' }, r.medication_name),
            el('span', { class: 'record-subtitle' }, `${r.min_weight_kg}–${r.max_weight_kg} kg · ${labelOf(r.category)}`),
            el('div', { class: 'row-bottom' },
              el('span', { class: r.refills_remaining > 0 ? 'tag' : 'tag warn' }, r.refills_remaining > 0 ? 'Refillable' : 'No Refills'),
              ...(r.allergen_tags || []).map((a) => el('span', { class: 'tag danger' }, `Contains ${labelOf(a)}`))
            )
          )
        );
      })
    )
  );

  let detailPane;
  if (!selected) {
    detailPane = el('section', { class: 'detail' }, el('div', { class: 'empty' }, el('h3', {}, 'Select a prescription')));
  } else {
    const petRefills = state.refills.filter((rf) => rf.prescription_id === selected.id);
    const activeRefills = petRefills.filter((rf) => ['requested', 'vet_review'].includes(rf.status));
    detailPane = el('section', { class: 'detail', 'aria-label': 'Prescription details' },
      el('div', { class: 'cv-pet-banner' },
        el('img', { class: 'cv-pet-avatar-sm', src: petPhotoUrl(selected.pet_id), alt: petName(selected.pet_id) }),
        el('div', {},
          el('span', { class: 'kicker' }, `${petName(selected.pet_id)} · ${labelOf(selected.category)}`),
          el('h2', {}, selected.medication_name),
          el('div', { class: 'tags' },
            el('span', { class: selected.refills_remaining > 0 ? 'tag' : 'tag warn' }, `${selected.refills_remaining} refills remaining`),
            el('span', { class: 'tag' }, `${selected.min_weight_kg}–${selected.max_weight_kg} kg dosage band`),
            ...(selected.allergen_tags || []).map((a) => el('span', { class: 'tag danger' }, `Contains ${labelOf(a)}`))
          )
        )
      ),
      el('div', { class: 'cv-meta-grid' },
        metaRow('Approved Weight Band', `${selected.min_weight_kg}–${selected.max_weight_kg} kg`),
        metaRow('Heartworm Test Required', selected.requires_heartworm_test ? 'Yes (within 12 months)' : 'No'),
        metaRow('Prescription Expires', formatDate(selected.expires_at)),
        metaRow('Directions', selected.instructions || 'As directed by veterinarian')
      ),
      el('div', { class: 'cv-form-box' },
        el('h3', {}, 'Request a Refill'),
        el('div', { class: 'cv-meta-grid' },
          el('label', { class: 'field' },
            el('span', {}, 'Fulfillment Method'),
            el('select', {
              value: state.refillMode,
              onChange: (ev) => { state.refillMode = ev.target.value; render(); },
            },
              el('option', { value: 'clinic_pickup' }, 'Clinic Pickup'),
              el('option', { value: 'home_delivery' }, 'Home Delivery')
            )
          ),
          state.refillMode === 'home_delivery'
            ? el('label', { class: 'field' },
                el('span', {}, 'Shipping Address'),
                el('input', {
                  type: 'text',
                  value: state.refillAddress,
                  onInput: (ev) => { state.refillAddress = ev.target.value; },
                })
              )
            : null
        ),
        el('div', { class: 'actions' },
          el('button', {
            type: 'button',
            class: 'primary',
            onClick: () => runWrite(`Request refill for ${selected.medication_name}`, 'clovervet.prescription.request_refill', {
              prescription_id: selected.id,
              fulfillment_mode: state.refillMode,
              shipping_address: state.refillMode === 'home_delivery' ? state.refillAddress : '',
            }),
          }, state.refillMode === 'home_delivery' ? 'Request home delivery refill' : 'Request clinic pickup refill')
        )
      ),
      activeRefills.length
        ? el('div', { class: 'cv-form-box' },
            el('h3', {}, 'Manage Active Refill Request'),
            ...activeRefills.map((rf) =>
              el('div', { class: 'fields' },
                metaRow('Current Request', `${labelOf(rf.fulfillment_mode)} · ${labelOf(rf.status)} (${formatDate(rf.created_at)})`),
                el('div', { class: 'cv-meta-grid' },
                  el('label', { class: 'field' },
                    el('span', {}, 'Change Fulfillment Method'),
                    el('select', {
                      value: state.amendMode,
                      onChange: (ev) => { state.amendMode = ev.target.value; render(); },
                    },
                      el('option', { value: 'clinic_pickup' }, 'Clinic Pickup'),
                      el('option', { value: 'home_delivery' }, 'Home Delivery')
                    )
                  ),
                  el('label', { class: 'field' },
                    el('span', {}, 'Updated Note / Delivery Address'),
                    el('input', {
                      type: 'text',
                      value: state.amendMode === 'home_delivery' ? state.amendAddress : state.amendNote,
                      placeholder: state.amendMode === 'home_delivery' ? 'Shipping address' : 'Pickup note',
                      onInput: (ev) => {
                        if (state.amendMode === 'home_delivery') state.amendAddress = ev.target.value;
                        else state.amendNote = ev.target.value;
                      },
                    })
                  )
                ),
                el('div', { class: 'actions' },
                  el('button', {
                    type: 'button',
                    onClick: () => runWrite('Update refill request', 'clovervet.prescription.amend_refill', {
                      id: rf.id,
                      patch: state.amendMode === 'home_delivery'
                        ? { fulfillment_mode: 'home_delivery', shipping_address: state.amendAddress }
                        : { fulfillment_mode: 'clinic_pickup', notes: state.amendNote || 'Clinic pickup confirmed' },
                    }),
                  }, 'Amend refill'),
                  el('button', {
                    type: 'button',
                    onClick: () => runWrite('Cancel refill request', 'clovervet.prescription.cancel_refill', {
                      id: rf.id,
                      reason: 'Cancelled in portal',
                    }),
                  }, 'Cancel refill')
                )
              )
            )
          )
        : null,
      petRefills.length
        ? el('div', { class: 'cv-ledger-section' },
            el('h3', {}, `Refill History (${petRefills.length})`),
            el('div', { class: 'cv-table-wrap' },
              el('table', { class: 'cv-table' },
                el('thead', {},
                  el('tr', {},
                    el('th', {}, 'Fulfillment'),
                    el('th', {}, 'Status'),
                    el('th', {}, 'Requested'),
                    el('th', {}, 'Notes')
                  )
                ),
                el('tbody', {},
                  ...petRefills.map((rf) =>
                    el('tr', {},
                      el('td', {}, labelOf(rf.fulfillment_mode)),
                      el('td', {}, el('span', { class: 'tag' }, labelOf(rf.status))),
                      el('td', {}, formatDate(rf.created_at)),
                      el('td', {}, rf.notes || '—')
                    )
                  )
                )
              )
            )
          )
        : null
    );
  }
  return el('div', {}, pageHead, el('div', { class: 'cv-split-view' }, listPane, detailPane));
}

function render(replaceHistory = false) {
  const root = document.getElementById('app');
  const navItems = [
    { id: 'pets', label: 'Pets', count: state.pets.length },
    { id: 'appointments', label: 'Appointments', count: state.appointments.filter((a) => a.status === 'scheduled').length },
    { id: 'clearances', label: 'Vaccinations & Clearances', count: state.clearances.length + state.vaccinations.length + state.labResults.length },
    { id: 'prescriptions', label: 'Prescriptions & Refills', count: state.prescriptions.length },
  ];

  root.replaceChildren(
    el('div', { class: 'app-shell' },
      el('header', { class: 'cv-header' },
        el('div', { class: 'cv-header-inner' },
          el('div', { class: 'cv-header-top' },
            el('div', { class: 'cv-brand-left' },
              el('span', { class: 'cv-brand-mark', 'aria-hidden': 'true' }, 'CV'),
              el('div', {},
                el('div', { class: 'cv-brand-title' }, 'CloverVet'),
                el('div', { class: 'cv-brand-sub' }, 'Oakwood & Harbor Veterinary Care Portal')
              )
            ),
            el('div', { class: 'cv-search-controls' },
              el('input', {
                type: 'search',
                placeholder: 'Search pets, visits, vaccines, refills…',
                value: state.query,
                onInput: (ev) => { state.query = ev.target.value; render(true); },
              }),
              el('button', {
                type: 'button',
                class: 'cv-header-btn',
                onClick: () => { state.includeInactive = !state.includeInactive; refreshAll(); },
              }, state.includeInactive ? 'Hide inactive pets' : 'Show inactive pets')
            )
          ),
          el('nav', { class: 'cv-nav-inner', 'aria-label': 'CloverVet views' },
            el('div', { class: 'cv-nav-links' },
              ...navItems.map((n) =>
                el('button', {
                  type: 'button',
                  'aria-current': state.tab === n.id ? 'page' : null,
                  onClick: () => { state.tab = n.id; state.selectedId = null; render(); },
                },
                  el('span', {}, n.label),
                  el('small', {}, String(n.count))
                )
              )
            ),
            el('span', { class: 'cv-account-pill' }, 'Account: Hannah Brooks')
          )
        )
      ),
      el('main', { class: 'cv-main' },
        el('div', {
          id: 'status',
          role: 'status',
          class: state.notice ? '' : 'cv-status-empty',
          'data-error': state.noticeError ? 'true' : 'false',
        }, state.notice || ''),
        state.tab === 'pets' ? renderPetsView()
          : state.tab === 'appointments' ? renderAppointmentsView()
          : state.tab === 'clearances' ? renderClearancesView()
          : renderPrescriptionsView()
      ),
      el('footer', { class: 'cv-footer' },
        el('div', { class: 'cv-footer-inner' },
          el('div', {}, 'CloverVet Oakwood Clinic · CloverVet Harbor Feline & General · Accredited Veterinary Health Certificates & Pet Care Portal'),
          el('div', { class: 'cv-footer-sub' },
            'Photography credits (Wikimedia Commons): Jason Hargrove (CC BY 2.0), Pete Markham (CC BY-SA 2.0), 350z33 (CC BY-SA 3.0), Ctran6553 (CC BY-SA 4.0), Ruth Ellison (CC BY 2.0), Veterinarian Pet Alliance (CC BY 4.0), MC2 Eric C. Tretter / U.S. Navy (Public domain).'
          )
        )
      )
    )
  );
  syncRoute(replaceHistory);
}

authenticate().then(refreshAll).catch((e) => {
  document.getElementById('app').textContent = e.message;
});
