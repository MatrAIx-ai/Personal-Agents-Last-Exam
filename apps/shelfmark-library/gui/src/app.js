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
      flex-wrap: wrap;
      gap: 10px 12px;
      padding-top: 12px;
      margin-top: 8px;
      border-top: 1px solid var(--sm-border);
      font-size: 14px;
    }
    .sm-pager button {
      flex: 0 0 auto;
      white-space: nowrap;
      width: auto;
    }
    .sm-pager span {
      flex: 1 1 auto;
      text-align: center;
      min-width: 140px;
    }
    .sm-collection-head-right {
      display: flex;
      align-items: center;
      gap: 8px;
      flex-wrap: wrap;
      justify-content: flex-end;
    }
    .sm-clear-search-btn {
      padding: 4px 10px;
      font-size: 12px;
      white-space: nowrap;
    }
    .field-error, .dialog-error {
      margin: 4px 0 0;
      color: var(--sm-danger);
      font-size: 13px;
      font-weight: 600;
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
    #status.sm-status-toast {
      position: fixed;
      right: 16px;
      bottom: 16px;
      z-index: 60;
      margin: 0;
      max-width: min(520px, calc(100vw - 32px));
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: 12px;
      box-shadow: 0 8px 28px rgba(0, 0, 0, 0.22);
    }
    #status.sm-status-toast .sm-status-dismiss {
      flex: 0 0 auto;
      padding: 2px 8px;
      font-size: 13px;
      line-height: 1.2;
      border-radius: 4px;
      border: 1px solid currentColor;
      background: transparent;
      color: inherit;
    }
    .tag-warn {
      background: #fef3c7 !important;
      color: #92400e !important;
      border: 1px solid #f59e0b;
    }
    .sm-inline-warn {
      margin: 6px 0 0;
      padding: 8px 10px;
      border-radius: 6px;
      background: #fef3c7;
      color: #92400e;
      border: 1px solid #f59e0b;
      font-size: 13px;
      font-weight: 600;
    }
    .field-hint {
      font-size: 12px;
      font-weight: 400;
      color: var(--sm-muted);
    }
    @media (max-width: 640px) {
      #status.sm-status-toast {
        left: 12px;
        right: 12px;
        bottom: 12px;
        max-width: none;
      }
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
    .detail {
      position: sticky;
      top: 16px;
      max-height: calc(100vh - 32px);
      overflow-y: auto;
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
      #records { max-height: none !important; overflow: visible !important; }
      .detail { position: static; max-height: none; overflow: visible; }
      .sm-inline-detail { margin: 4px 0 12px; border: 2px solid var(--sm-navy); border-radius: 8px; background: #ffffff; box-shadow: 0 4px 14px rgba(0,0,0,0.08); }
    }
    .sm-branch-avail-row { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 6px; }
    .sm-branch-pill { display: inline-block; font-size: 11px; padding: 2px 7px; border-radius: 4px; border: 1px solid #d4cbb8; background: #f7f4ed; color: var(--sm-ink); }
    .sm-branch-pill-avail { background: #e8f5e9; border-color: #81c784; color: #1b5e20; font-weight: 600; }
    .sm-branch-pill-out { background: #fef3c7; border-color: #f59e0b; color: #92400e; }
    .sm-amenity-tags { display: flex; flex-wrap: wrap; gap: 4px; margin-top: 4px; }
    .sm-amenity-tag { display: inline-block; font-size: 10px; padding: 1px 6px; border-radius: 999px; background: #eef2f6; border: 1px solid #cbd5e1; color: #1e3a5f; font-weight: 600; }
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
  if (state.tab === 'catalog' && tab !== 'catalog') {
    saveCatalogReturnScroll();
  }
  const returningToCatalog = state.tab !== 'catalog' && tab === 'catalog';
  state.tab = tab;
  state.selectedId = null;
  state.notice = '';
  state.noticeError = false;
  if (returningToCatalog && savedCatalogReturnScroll) {
    state.pendingRestoreCatalogScroll = true;
  }
  const targetHash = `#/${tab}`;
  if (location.hash !== targetHash) location.hash = targetHash;
  render();
  if (csrfToken) refreshAll();
}
window.addEventListener('hashchange', () => {
  const t = tabFromHash();
  if (t && t !== state.tab) {
    if (state.tab === 'catalog' && t !== 'catalog') {
      saveCatalogReturnScroll();
    }
    const returningToCatalog = state.tab !== 'catalog' && t === 'catalog';
    state.tab = t;
    state.selectedId = null;
    state.notice = '';
    state.noticeError = false;
    if (returningToCatalog && savedCatalogReturnScroll) {
      state.pendingRestoreCatalogScroll = true;
    }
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

const AMENITY_LABELS = {
  whiteboard: 'Whiteboard',
  monitor: 'Monitor',
  hdmi: 'HDMI',
  power: 'Power Outlets',
  quiet_zone: 'Quiet Zone',
  audio_booth: 'Audio Booth',
  family_admission_4: 'Family Admission (4)',
  emailed_qr_pass: 'Emailed QR Pass',
  adult_15_youth_10: 'Discounted Admission',
  digital_promo_code: 'Digital Promo Code',
};

const isNarrowViewport = () => typeof window !== 'undefined' && window.innerWidth <= 900;
let lastNarrowState = isNarrowViewport();
if (typeof window !== 'undefined') {
  window.addEventListener('resize', () => {
    const nowNarrow = isNarrowViewport();
    if (nowNarrow !== lastNarrowState) {
      lastNarrowState = nowNarrow;
      if (typeof render === 'function') render();
    }
  });
}

const state = {
  tab: 'catalog',
  version: null,
  virtualNow: '2026-11-18T09:00:00-05:00',
  query: '',
  appliedQuery: '',
  formatFilter: '',
  branchFilter: '',
  availableOnly: false,
  cardFilter: '', // '' = All Family Cards
  roomDate: '2026-11-19',
  roomBranchFilter: '',
  roomKindFilter: '',
  roomAmenityFilter: '',
  selectedId: null,
  selectedDetail: null,
  borrowingSubtab: 'current', // 'current' | 'history'
  finesSubtab: 'open', // 'open' | 'history'
  roomsSubtab: 'availability', // 'availability' | 'bookings'
  catalogPage: 1,
  branches: [],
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
  inFlightWrite: false,
  pastBookingsOpen: false,
  pendingScrollToResults: false,
  pendingRestoreCatalogScroll: false,
  roomDateError: '',
};

let roomDateTyping = false;
let pendingRenderAfterDateTyping = false;
let refreshSeq = 0;
let savedCatalogReturnScroll = null;
let lastDialogReturnFocus = null;
let lastNonToastFocus = null;

if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
  document.addEventListener('focusin', (e) => {
    const t = e && e.target;
    if (!t || t === document.body || t === document.documentElement) return;
    if (t.closest && (t.closest('#status') || t.closest('dialog.active-modal'))) return;
    const desc = describeFocusNode(t);
    if (desc) lastNonToastFocus = desc;
  });
}

function branchClosureInfo(branchId, hold) {
  if (hold && hold.pickup_branch_closed_now && hold.pickup_branch_closed_until) {
    return {
      closedNow: true,
      closedUntil: hold.pickup_branch_closed_until,
      reason: hold.pickup_branch_closure_reason || '',
    };
  }
  const b = (state.branches || []).find((x) => x.id === branchId);
  if (b && b.closed_now && b.closed_until) {
    return {
      closedNow: true,
      closedUntil: b.closed_until,
      reason: b.closure_reason || '',
    };
  }
  if (b && b.closed_until && Date.parse(b.closed_until) > Date.parse(state.virtualNow)) {
    return {
      closedNow: true,
      closedUntil: b.closed_until,
      reason: b.closure_reason || '',
    };
  }
  return { closedNow: false, closedUntil: null, reason: '' };
}

function branchOptionLabel(branchId, fallbackName) {
  const base = fallbackName || branchName(branchId);
  const c = branchClosureInfo(branchId);
  if (c.closedNow && c.closedUntil) {
    return `${base} — Closed until ${formatDate(c.closedUntil)}`;
  }
  return base;
}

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
  let data;
  try {
    data = await r.json();
  } catch {
    throw new Error(`Server returned invalid response (${r.status})`);
  }
  if (!r.ok && !data.status && !data.code) {
    throw new Error(data.error || `Request failed (${r.status})`);
  }
  if (data.version) state.version = data.version;
  if (data.virtual_now) state.virtualNow = data.virtual_now;
  return data;
}

function isStaleVersionResponse(res) {
  if (!res) return false;
  const tag = String(res.code || res.status || '');
  const msg = String(res.message || '');
  return tag === 'stale_version' || tag === 'version_conflict' || /stale_version|version conflict|expected_version/i.test(msg);
}

function snapshotWriteTarget(toolName, args) {
  if (!args) return null;
  if (toolName === 'shelfmark-library.loan.renew' && args.loan_id) {
    const l = (state.loans || []).find((x) => x.id === args.loan_id);
    return l ? { kind: 'loan', id: l.id, renewals_used: l.renewals_used, status: effectiveStatus(l), due_at: l.due_at } : null;
  }
  if (/^shelfmark-library\.hold\.(suspend|resume|change_branch|cancel)$/.test(toolName) && args.hold_id) {
    const h = (state.holds || []).find((x) => x.id === args.hold_id);
    return h ? { kind: 'hold', id: h.id, status: effectiveStatus(h), pickup_branch_id: h.pickup_branch_id } : null;
  }
  if (toolName === 'shelfmark-library.fine.pay' && Array.isArray(args.fine_ids)) {
    const snap = args.fine_ids.map((id) => {
      const f = (state.fines || []).find((x) => x.id === id);
      return f ? `${f.id}:${f.status}:${f.amount_cents}` : `${id}:missing`;
    });
    return { kind: 'fines', fine_ids: args.fine_ids.slice(), sig: snap.join('|') };
  }
  if (toolName === 'shelfmark-library.fine.dispute' && args.fine_id) {
    const f = (state.fines || []).find((x) => x.id === args.fine_id);
    return f ? { kind: 'fine', id: f.id, status: f.status, amount_cents: f.amount_cents } : null;
  }
  if (toolName === 'shelfmark-library.room.cancel' && args.booking_id) {
    const b = (state.bookings || []).find((x) => x.id === args.booking_id);
    return b ? { kind: 'booking', id: b.id, status: b.status, end_at: b.end_at } : null;
  }
  if (toolName === 'shelfmark-library.hold.place' || toolName === 'shelfmark-library.room.book') {
    return { kind: 'create' };
  }
  return null;
}

function writeTargetUnchangedAfterRefresh(snap) {
  if (!snap) return false;
  if (snap.kind === 'create') return true;
  if (snap.kind === 'loan') {
    const l = (state.loans || []).find((x) => x.id === snap.id);
    return Boolean(l && l.renewals_used === snap.renewals_used && effectiveStatus(l) === snap.status && l.due_at === snap.due_at);
  }
  if (snap.kind === 'hold') {
    const h = (state.holds || []).find((x) => x.id === snap.id);
    return Boolean(h && effectiveStatus(h) === snap.status && h.pickup_branch_id === snap.pickup_branch_id);
  }
  if (snap.kind === 'fines') {
    const sig = snap.fine_ids.map((id) => {
      const f = (state.fines || []).find((x) => x.id === id);
      return f ? `${f.id}:${f.status}:${f.amount_cents}` : `${id}:missing`;
    }).join('|');
    return sig === snap.sig;
  }
  if (snap.kind === 'fine') {
    const f = (state.fines || []).find((x) => x.id === snap.id);
    return Boolean(f && f.status === snap.status && f.amount_cents === snap.amount_cents);
  }
  if (snap.kind === 'booking') {
    const b = (state.bookings || []).find((x) => x.id === snap.id);
    return Boolean(b && b.status === snap.status && b.end_at === snap.end_at && Date.parse(b.end_at) > Date.parse(state.virtualNow));
  }
  return false;
}

async function performWrite(opKey, toolName, args, successMsgFn, options = {}) {
  if (state.inFlightWrite) return { status: 'ignored_in_flight' };
  const originFocus = captureFocusTarget() || lastDialogReturnFocus;
  const targetSnap = snapshotWriteTarget(toolName, args);
  const allowRetryOnStale = options.retryOnUnrelatedStale !== false;
  refreshSeq += 1; // invalidate any earlier in-flight refreshAll so it cannot clobber pendingWrites or newer state
  state.inFlightWrite = true;
  render();
  let meta = pendingWrites.get(opKey);
  if (!meta) {
    meta = {
      request_id: `gui-${opKey.replace(/[^a-z0-9_-]+/gi, '-')}-${Date.now()}`,
      expected_version: state.version,
    };
    pendingWrites.set(opKey, meta);
  }
  try {
    let res = await apiCall(toolName, {
      ...args,
      expected_version: meta.expected_version,
      request_id: meta.request_id,
    });
    if (allowRetryOnStale && isStaleVersionResponse(res)) {
      pendingWrites.delete(opKey);
      const refreshed = await refreshAll({ keepNotice: true, suppressErrorNotice: true });
      if (refreshed && writeTargetUnchangedAfterRefresh(targetSnap)) {
        const retryMeta = {
          request_id: `gui-${opKey.replace(/[^a-z0-9_-]+/gi, '-')}-${Date.now()}-r1`,
          expected_version: state.version,
        };
        pendingWrites.set(opKey, retryMeta);
        res = await apiCall(toolName, {
          ...args,
          expected_version: retryMeta.expected_version,
          request_id: retryMeta.request_id,
        });
      }
    }
    if (res.status === 'committed' || res.duplicate) {
      const successMsg = successMsgFn ? successMsgFn(res) : 'Action completed.';
      if (res.payment_receipt_id) state.lastReceipt = res.payment_receipt_id;
      const refreshed = await refreshAll({ keepNotice: true, suppressErrorNotice: true });
      if (refreshed) {
        state.notice = successMsg;
        state.noticeError = false;
        pendingWrites.delete(opKey);
        render();
      } else {
        // Write succeeded on the server, only the reload failed: keep pendingWrites so a retry is an idempotent replay,
        // and clearly report that the action itself succeeded.
        state.notice = `${successMsg} Connection was interrupted before the page could reload; click Refresh to view the updated status.`;
        state.noticeError = true;
        render();
      }
    } else {
      let errText = formatGuiError(res);
      const refreshed = await refreshAll({ keepNotice: true, suppressErrorNotice: true });
      pendingWrites.delete(opKey);
      if (toolName === 'shelfmark-library.room.cancel' && args && args.booking_id) {
        const latest = (state.bookings || []).find((b) => b.id === args.booking_id);
        if (latest && latest.status === 'cancelled') {
          errText = 'This reservation was already cancelled.';
        }
      }
      if (toolName === 'shelfmark-library.fine.pay' && Array.isArray(args && args.fine_ids) && args.fine_ids.length === 1) {
        const latest = (state.fines || []).find((f) => f.id === args.fine_ids[0]);
        if (latest && latest.status === 'paid') errText = 'This fine has already been paid. Your account has been refreshed.';
        else if (latest && latest.status === 'waived') errText = 'This fine has already been waived. Your account has been refreshed.';
      }
      if (!refreshed) {
        errText = `${errText} Unable to reload updated data; click Refresh once reconnected.`;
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
  } finally {
    state.inFlightWrite = false;
    render();
    if (!document.querySelector('dialog.active-modal[open]') && originFocus && (!document.activeElement || document.activeElement === document.body || document.activeElement === document.documentElement)) {
      restoreFocusTarget(originFocus);
    }
  }
}

async function refreshAll(options = {}) {
  const mySeq = ++refreshSeq;
  const q = state.appliedQuery.trim();
  const catArgs = {};
  if (q) catArgs.query = q;
  if (state.formatFilter) catArgs.format = state.formatFilter;
  if (state.branchFilter) catArgs.branch_id = state.branchFilter;
  if (state.availableOnly) catArgs.available_only = true;

  const roomArgs = {};
  if (state.roomBranchFilter) roomArgs.branch_id = state.roomBranchFilter;
  if (state.roomKindFilter) roomArgs.kind = state.roomKindFilter;
  if (state.roomAmenityFilter) roomArgs.amenity = state.roomAmenityFilter;

  try {
    const [allCat, queryOnlyCat, cat, cards, holds, loans, fines, allRooms, rooms, bookings] = await Promise.all([
      apiCall('shelfmark-library.catalog.search', {}),
      q
        ? apiCall('shelfmark-library.catalog.search', { query: q })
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

    if (mySeq !== refreshSeq) return false;

    state.branches = allCat.branches || [];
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

    // Successful refresh reflects latest server state: retire interrupted write keys and clear stale connection errors.
    pendingWrites.clear();
    if (!options.keepNotice && state.noticeError && /connection/i.test(state.notice)) {
      state.notice = '';
      state.noticeError = false;
    }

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

    if (roomDateTyping && state.tab === 'rooms' && state.roomsSubtab === 'availability') {
      pendingRenderAfterDateTyping = true;
    } else {
      render(options.preserveWindowScroll ? { preserveWindowScroll: true } : {});
    }
    return true;
  } catch (err) {
    if (!options.suppressErrorNotice) {
      state.notice = 'Connection interrupted. Unable to reach the library server. Please check your connection and try again.';
      state.noticeError = true;
      render();
    }
    return false;
  }
}

const DIALOG_CONFIRM_ARM_DELAY_MS = 500;

function openDialog(title, contentNodes, onSubmitLabel, onSubmit) {
  const existing = document.querySelector('dialog.active-modal');
  if (existing) existing.remove();
  const returnFocus = captureFocusTarget() || lastNonToastFocus;
  lastDialogReturnFocus = returnFocus;
  const dialogErr = el('p', {
    id: 'dialog-error',
    class: 'form-error dialog-error',
    role: 'alert',
    hidden: true,
  });
  const setError = (txt) => {
    dialogErr.textContent = txt || '';
    dialogErr.hidden = !txt;
  };
  let dialogBusy = false;
  let openedAt = Date.now();
  const confirmBtn = onSubmit
    ? el('button', {
        type: 'button',
        class: 'primary',
        id: 'dialog-confirm-btn',
        onClick: async () => {
          if (Date.now() - openedAt < DIALOG_CONFIRM_ARM_DELAY_MS) return;
          if (dialogBusy || state.inFlightWrite) return;
          dialogBusy = true;
          confirmBtn.disabled = true;
          try {
            const keepOpen = (await onSubmit(dlg)) === false;
            if (!keepOpen) dlg.close();
            else confirmBtn.disabled = false;
          } finally {
            dialogBusy = false;
            if (dlg.open) confirmBtn.disabled = false;
          }
        },
      }, onSubmitLabel)
    : null;
  const dlg = el('dialog', { class: 'active-modal' },
    el('h2', {}, title),
    el('div', { class: 'fields' }, ...contentNodes),
    dialogErr,
    el('div', { class: 'form-actions' },
      el('button', {
        type: 'button',
        onClick: () => {
          if (Date.now() - openedAt < DIALOG_CONFIRM_ARM_DELAY_MS) return;
          dlg.close();
        },
      }, 'Cancel'),
      confirmBtn
    )
  );
  dlg.setError = setError;
  dlg.addEventListener('close', () => {
    dlg.remove();
    const targetToRestore = returnFocus || lastDialogReturnFocus;
    lastDialogReturnFocus = null;
    if (targetToRestore) restoreFocusTarget(targetToRestore);
  });
  document.body.appendChild(dlg);
  dlg.showModal();
  openedAt = Date.now();
  return dlg;
}

async function submitDialogWrite(dlg, opKey, toolName, args, successMsgFn, options = {}) {
  if (dlg && typeof dlg.setError === 'function') dlg.setError('');
  const res = await performWrite(opKey, toolName, args, successMsgFn, options);
  if (res && res.status === 'ignored_in_flight') return false;
  const ok = !!(res && (res.status === 'committed' || res.duplicate));
  if (!ok) {
    if (dlg && typeof dlg.setError === 'function') {
      dlg.setError(state.notice || 'Unable to complete that request right now.');
    }
    return false;
  }
  return true;
}

function openPlaceHoldDialog(title) {
  let chosenCard = state.cardFilter || (state.cards[0] ? state.cards[0].id : 'card-maya');
  let chosenBranch = 'br-westside';
  const branchWarnEl = el('p', { id: 'hold-branch-closure-warn', class: 'sm-inline-warn', hidden: true });
  const updateBranchWarn = () => {
    const c = branchClosureInfo(chosenBranch);
    if (c.closedNow && c.closedUntil) {
      const reasonText = c.reason ? ` (${c.reason})` : '';
      branchWarnEl.textContent = `${branchName(chosenBranch)} is currently closed until ${formatDateTime(c.closedUntil)}${reasonText}. Pickups will wait until the branch reopens.`;
      branchWarnEl.hidden = false;
    } else {
      branchWarnEl.textContent = '';
      branchWarnEl.hidden = true;
    }
  };
  updateBranchWarn();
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
        el('select', {
          id: 'hold-branch-select',
          value: chosenBranch,
          onChange: (e) => { chosenBranch = e.target.value; updateBranchWarn(); },
        },
          ...Object.entries(BRANCH_NAMES).map(([id, name]) => el('option', { value: id }, branchOptionLabel(id, name)))
        ),
        branchWarnEl
      ),
    ],
    'Confirm Hold',
    async (dlg) => submitDialogWrite(
      dlg,
      `hold-place-${title.id}-${chosenCard}`,
      'shelfmark-library.hold.place',
      { title_id: title.id, card_id: chosenCard, pickup_branch_id: chosenBranch },
      (res) => {
        const pos = (res.hold && res.hold.queue_position) || res.queue_position || 1;
        return `Hold placed on "${title.title}" for pickup at ${branchName(chosenBranch)} (Position #${pos}).`;
      }
    )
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
    async (dlg) => {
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
      return submitDialogWrite(
        dlg,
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
  const branchWarnEl = el('p', { id: 'change-branch-closure-warn', class: 'sm-inline-warn', hidden: true });
  const updateBranchWarn = () => {
    const c = branchClosureInfo(nextBranch);
    if (c.closedNow && c.closedUntil) {
      const reasonText = c.reason ? ` (${c.reason})` : '';
      branchWarnEl.textContent = `${branchName(nextBranch)} is currently closed until ${formatDateTime(c.closedUntil)}${reasonText}.`;
      branchWarnEl.hidden = false;
    } else {
      branchWarnEl.textContent = '';
      branchWarnEl.hidden = true;
    }
  };
  updateBranchWarn();
  openDialog(
    `Change Pickup Branch`,
    [
      el('label', { class: 'field' },
        el('span', {}, 'New Pickup Branch'),
        el('select', {
          id: 'change-branch-select',
          value: nextBranch,
          onChange: (e) => { nextBranch = e.target.value; updateBranchWarn(); },
        },
          ...Object.entries(BRANCH_NAMES).map(([id, name]) => el('option', { value: id }, branchOptionLabel(id, name)))
        ),
        branchWarnEl
      ),
    ],
    'Update Branch',
    async (dlg) => submitDialogWrite(
      dlg,
      `hold-branch-${hold.id}`,
      'shelfmark-library.hold.change_branch',
      { hold_id: hold.id, pickup_branch_id: nextBranch },
      () => `Pickup branch updated to ${branchName(nextBranch)}.`
    )
  );
}

function openCancelHoldDialog(hold) {
  openDialog(
    `Cancel Hold?`,
    [el('p', {}, `Cancel the hold on "${hold.title_name || hold.title_id}" at ${branchName(hold.pickup_branch_id)}? You will lose your place in the queue.`)],
    'Cancel Hold',
    async (dlg) => submitDialogWrite(
      dlg,
      `hold-cancel-${hold.id}`,
      'shelfmark-library.hold.cancel',
      { hold_id: hold.id },
      () => `Hold on "${hold.title_name || hold.title_id}" cancelled.`
    )
  );
}

function fineLoanContext(fine) {
  const loan = fine && fine.loan_id ? (state.loans || []).find((l) => l.id === fine.loan_id) : null;
  const titleId = (fine && fine.title_id) || (loan && loan.title_id) || null;
  const titleObj = titleId ? (state.allTitlesUnfiltered || []).find((t) => t.id === titleId) : null;
  const titleName = (fine && fine.title_name) || (loan && loan.title_name) || (titleObj && titleObj.title) || null;
  const checkedOutAt = (fine && fine.loan_checked_out_at) || (loan && loan.checked_out_at) || null;
  const dueAt = (fine && fine.loan_due_at) || (loan && loan.due_at) || null;
  const returnedAt = (fine && fine.loan_returned_at) || (loan && loan.returned_at) || null;
  const dateParts = [];
  if (checkedOutAt) dateParts.push(`Borrowed ${formatDate(checkedOutAt)}`);
  if (dueAt) dateParts.push(`Due ${formatDate(dueAt)}`);
  if (returnedAt) dateParts.push(`Returned ${formatDate(returnedAt)}`);
  return {
    titleName,
    checkedOutAt,
    dueAt,
    returnedAt,
    datesSummary: dateParts.join(' · '),
  };
}

async function openPayFineDialog(fine) {
  let preview;
  try {
    preview = await apiCall('shelfmark-library.fine.preview_payment', {
      card_id: fine.card_id,
      fine_ids: [fine.id],
    });
  } catch (err) {
    state.notice = 'Connection interrupted. Unable to load payment preview. Please check your connection and try again.';
    state.noticeError = true;
    render();
    return;
  }
  if (!preview || typeof preview.total_cents !== 'number' || preview.code || (preview.status && preview.status !== 'ok')) {
    const rawMsg = String((preview && preview.message) || '');
    let noticeMsg;
    if (/status 'paid'/i.test(rawMsg)) {
      noticeMsg = 'This fine has already been paid. Your account has been refreshed.';
    } else if (/status 'waived'/i.test(rawMsg)) {
      noticeMsg = 'This fine has already been waived. Your account has been refreshed.';
    } else if (/status 'disputed'/i.test(rawMsg)) {
      noticeMsg = 'This fine is currently under appeal and cannot be paid right now. Your account has been refreshed.';
    } else {
      noticeMsg = formatGuiError(preview);
    }
    state.notice = noticeMsg;
    state.noticeError = true;
    await refreshAll({ keepNotice: true });
    return;
  }
  const remainingCents = typeof preview.remaining_unpaid_cents === 'number' ? preview.remaining_unpaid_cents : 0;
  const statusAfterPayment = preview.will_unblock_card
    ? (preview.current_card_status === 'blocked_fines' ? 'Card will be unblocked immediately' : 'Remains active')
    : (preview.current_card_status === 'blocked_fines'
        ? `Stays blocked: ${money(remainingCents)} still unpaid`
        : remainingCents > 0
          ? `Remains active (${money(remainingCents)} still unpaid)`
          : 'Remains active');
  const fCtx = fineLoanContext(fine);
  openDialog(
    'Confirm Fine Payment',
    [
      metaRow('Cardholder', cardName(fine.card_id)),
      fCtx.titleName ? metaRow('Title', fCtx.titleName) : null,
      fCtx.datesSummary ? metaRow('Loan Dates', fCtx.datesSummary) : null,
      metaRow('Reason', labelOf(fine.reason)),
      metaRow('Amount Due', money(preview.total_cents)),
      metaRow('Card Status After Payment', statusAfterPayment),
    ].filter(Boolean),
    `Pay ${money(preview.total_cents)}`,
    async (dlg) => submitDialogWrite(
      dlg,
      `fine-pay-${fine.id}`,
      'shelfmark-library.fine.pay',
      { card_id: fine.card_id, fine_ids: [fine.id], payment_method: 'card_on_file' },
      (res) => `Payment confirmed (${money(res.total_paid_cents || res.paid_cents || fine.amount_cents)}). Receipt recorded on your account.`
    )
  );
}

function openAppealFineDialog(fine) {
  let reason = 'returned_in_drop_box';
  let note = '';
  const APPEAL_NOTE_MAX = 500;
  const fCtx = fineLoanContext(fine);
  openDialog(
    'Appeal / Dispute Fine',
    [
      fCtx.titleName ? metaRow('Title', fCtx.titleName) : null,
      fCtx.datesSummary ? metaRow('Loan Dates', fCtx.datesSummary) : null,
      metaRow('Fine', `${money(fine.amount_cents)} · ${labelOf(fine.reason)}`),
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
        }),
        el('small', { class: 'field-hint' }, `Maximum ${APPEAL_NOTE_MAX} characters.`)
      ),
    ],
    'Submit Appeal',
    async (dlg) => {
      const trimmedNote = String(note || '').trim();
      if (trimmedNote.length > APPEAL_NOTE_MAX) {
        const msg = `Explanation must be ${APPEAL_NOTE_MAX} characters or fewer (currently ${trimmedNote.length}).`;
        if (dlg && typeof dlg.setError === 'function') dlg.setError(msg);
        return false;
      }
      const args = { fine_id: fine.id, reason };
      if (trimmedNote) args.evidence_note = trimmedNote;
      return submitDialogWrite(
        dlg,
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

  const roomAmenities = (room.amenities || []).map((a) => AMENITY_LABELS[a] || labelOf(a));
  openDialog(
    `Reserve ${room.name}`,
    [
      metaRow('Branch', branchName(room.branch_id)),
      metaRow('Capacity', `${room.capacity} ${room.capacity === 1 ? 'person' : 'people'}`),
      roomAmenities.length ? metaRow('Amenities', roomAmenities.join(' · ')) : null,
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
        el('input', { type: 'text', id: 'room-purpose-input', value: purpose, onInput: (e) => { purpose = e.target.value; } }),
        el('small', { class: 'field-hint' }, 'Maximum 300 characters.')
      ),
    ],
    'Confirm Reservation',
    async (dlg) => {
      const endIso = toIso(chosenEndMinutes);
      const trimmedPurpose = String(purpose || '').trim();
      if (trimmedPurpose.length > 300) {
        const msg = `Purpose must be 300 characters or fewer (currently ${trimmedPurpose.length}).`;
        if (dlg && typeof dlg.setError === 'function') dlg.setError(msg);
        return false;
      }
      const bookArgs = { room_id: room.id, card_id: chosenCard, start_at: startIso, end_at: endIso };
      if (trimmedPurpose) bookArgs.purpose = trimmedPurpose;
      return submitDialogWrite(
        dlg,
        `room-book-${room.id}-${startIso}`,
        'shelfmark-library.room.book',
        bookArgs,
        (res) => `Reserved ${room.name} (${formatDate(startIso)}, ${formatTimeShort(startIso)}–${formatTimeShort(endIso)}). Confirmation: ${(res.booking && res.booking.confirmation_code) || res.confirmation_code || res.booking_id || 'confirmed'}.`,
        { retryOnUnrelatedStale: true }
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
    async (dlg) => submitDialogWrite(
      dlg,
      `room-cancel-${bkg.id}`,
      'shelfmark-library.room.cancel',
      { booking_id: bkg.id },
      () => `Reservation ${bkg.confirmation_code} cancelled.`
    )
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

  const applyCatalogFilter = (mutateFn) => {
    savedCatalogReturnScroll = null;
    state.pendingRestoreCatalogScroll = false;
    state.pendingScrollToResults = false;
    mutateFn();
    state.catalogPage = 1;
    state.selectedId = null;
    refreshAll({ preserveWindowScroll: true });
  };

  const filterSidebar = el('aside', { class: 'sm-filters', 'aria-label': 'Filter catalog results' },
    el('h3', {}, 'Filter your results'),
    el('div', { class: 'sm-filter-group' },
      el('h4', {}, 'Availability'),
      el('div', { class: 'sm-filter-list' },
        el('button', {
          type: 'button',
          class: 'sm-filter-btn',
          'data-focus-key': 'filter-avail-all',
          'aria-pressed': !state.availableOnly ? 'true' : 'false',
          onClick: () => applyCatalogFilter(() => { state.availableOnly = false; }),
        }, el('span', {}, 'All Catalog Items'), el('small', {}, String(facetBase.length))),
        el('button', {
          type: 'button',
          class: 'sm-filter-btn',
          id: 'available-only-btn',
          'data-focus-key': 'filter-avail-now',
          'aria-pressed': state.availableOnly ? 'true' : 'false',
          onClick: () => applyCatalogFilter(() => { state.availableOnly = !state.availableOnly; }),
        }, el('span', {}, state.availableOnly ? '✓ Available Now' : 'Available Now'), el('small', {}, String(facetBase.filter((t) => (t.copies || []).some((c) => (!state.branchFilter || c.branch_id === state.branchFilter) && c.status === 'available')).length)))
      )
    ),
    el('div', { class: 'sm-filter-group' },
      el('h4', {}, 'Format'),
      el('div', { class: 'sm-filter-list' },
        el('button', {
          type: 'button',
          class: 'sm-filter-btn',
          'data-focus-key': 'filter-format-all',
          'aria-pressed': !state.formatFilter ? 'true' : 'false',
          onClick: () => applyCatalogFilter(() => { state.formatFilter = ''; }),
        }, el('span', {}, 'All Formats'), el('small', {}, String(facetBase.length))),
        ...Object.entries(formatCounts).map(([fmt, cnt]) =>
          el('button', {
            type: 'button',
            class: 'sm-filter-btn',
            'data-focus-key': `filter-format-${fmt}`,
            'aria-pressed': state.formatFilter === fmt ? 'true' : 'false',
            onClick: () => applyCatalogFilter(() => { state.formatFilter = state.formatFilter === fmt ? '' : fmt; }),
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
          'data-focus-key': 'filter-branch-all',
          'aria-pressed': !state.branchFilter ? 'true' : 'false',
          onClick: () => applyCatalogFilter(() => { state.branchFilter = ''; }),
        }, el('span', {}, 'All Branches'), el('small', {}, String(facetBase.length))),
        ...Object.entries(branchCounts).map(([bid, cnt]) =>
          el('button', {
            type: 'button',
            class: 'sm-filter-btn',
            'data-focus-key': `filter-branch-${bid}`,
            'aria-pressed': state.branchFilter === bid ? 'true' : 'false',
            onClick: () => applyCatalogFilter(() => { state.branchFilter = state.branchFilter === bid ? '' : bid; }),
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
  const activeSearchTerm = state.appliedQuery.trim();

  const listPane = el('section', { class: 'collection', 'data-view': 'catalog', 'aria-label': 'Library catalog results' },
    el('div', { class: 'collection-head' },
      el('h2', { class: 'section-title' }, activeSearchTerm ? `Catalog Results for "${activeSearchTerm}"` : 'Catalog Results'),
      el('div', { class: 'sm-collection-head-right' },
        activeSearchTerm
          ? el('button', {
              type: 'button',
              id: 'clear-search-btn',
              class: 'sm-clear-search-btn',
              onClick: () => {
                state.query = '';
                state.appliedQuery = '';
                state.catalogPage = 1;
                savedCatalogReturnScroll = null;
                refreshAll({ preserveWindowScroll: true });
              },
            }, 'Clear search')
          : null,
        el('span', { class: 'collection-count' }, rangeText)
      )
    ),
    el('div', { id: 'records' },
      pageItems.length
        ? pageItems.map((t) => {
            const copies = t.copies || [];
            const avail = copies.filter((c) => c.status === 'available').length;
            const totalCopies = copies.length;
            const byBranch = new Map();
            for (const c of copies) {
              const b = byBranch.get(c.branch_id) || { available: 0, checked_out: 0, on_hold: 0, total: 0 };
              b.total += 1;
              if (c.status === 'available') b.available += 1;
              else if (c.status === 'on_hold_shelf') b.on_hold += 1;
              else b.checked_out += 1;
              byBranch.set(c.branch_id, b);
            }
            const branchEntries = Array.from(byBranch.entries());
            const chosenBranch = state.branchFilter || '';
            const chosenInfo = chosenBranch ? (byBranch.get(chosenBranch) || { available: 0, total: 0 }) : null;
            const otherAvailBranches = chosenBranch
              ? branchEntries.filter(([bid, info]) => bid !== chosenBranch && info.available > 0)
              : [];
            let availBadgeText;
            if (chosenBranch) {
              if (chosenInfo.available > 0) {
                availBadgeText = `${chosenInfo.available} available at ${branchName(chosenBranch)}`;
              } else if (otherAvailBranches.length > 0) {
                const otherSummary = otherAvailBranches.map(([bid, info]) => `${branchName(bid)} (${info.available})`).join(', ');
                availBadgeText = `0 at ${branchName(chosenBranch)} · Available at ${otherSummary}`;
              } else {
                availBadgeText = `0 at ${branchName(chosenBranch)} · Waitlist (${t.queued_patrons || 0} ${(t.queued_patrons || 0) === 1 ? 'hold' : 'holds'})`;
              }
            } else {
              availBadgeText = avail > 0
                ? `${avail} available now`
                : `Waitlist · ${t.queued_patrons || 0} ${(t.queued_patrons || 0) === 1 ? 'hold' : 'holds'}`;
            }
            const active = selected && selected.id === t.id;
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
              tabindex: '0',
              'data-record-id': t.id,
              'data-focus-key': `cat-row-${t.id}`,
              'aria-pressed': active ? 'true' : 'false',
              onClick: () => { state.selectedId = t.id; render(); },
              onKeydown: (ev) => {
                if (ev.target === ev.currentTarget && (ev.key === 'Enter' || ev.key === ' ')) {
                  ev.preventDefault();
                  state.selectedId = t.id;
                  render();
                }
              },
            },
              coverNode,
              el('div', { class: 'sm-bpl-row-meta' },
                el('span', { class: 'record-title' }, t.title),
                el('span', { class: 'record-subtitle' }, subtitleText),
                t.description ? el('p', { class: 'sm-bpl-row-desc' }, t.description) : null,
                el('div', { class: 'tags' },
                  ...(t.subjects || []).slice(0, 3).map((s) => el('span', { class: 'tag' }, s))
                ),
                el('div', { class: 'sm-branch-avail-row', 'aria-label': 'Branch copy availability' },
                  ...branchEntries.map(([bid, info]) => el('span', {
                    class: `sm-branch-pill ${info.available > 0 ? 'sm-branch-pill-avail' : 'sm-branch-pill-out'}`,
                  }, info.available > 0
                    ? `${branchName(bid)}: ${info.available} of ${info.total} available`
                    : `${branchName(bid)}: Checked out`
                  ))
                ),
                active ? el('div', { class: 'row-bottom' },
                  el('small', { class: 'muted' }, `Loan period: ${t.loan_days} ${t.loan_days === 1 ? 'day' : 'days'} (${renewalText}) · ${avail} of ${totalCopies} ${totalCopies === 1 ? 'copy' : 'copies'} available system-wide`)
                ) : null
              ),
              el('div', { class: 'sm-bpl-row-actions' },
                el('span', { class: 'tag' }, availBadgeText),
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
            'data-focus-key': 'catalog-page-prev',
            disabled: curPage <= 1,
            onClick: () => { state.catalogPage = curPage - 1; state.pendingScrollToResults = true; render({ resetScroll: true, scrollToResults: true }); },
          }, 'Previous'),
          el('span', {}, `Page ${curPage} of ${totalPages} (${rangeText})`),
          el('button', {
            type: 'button',
            'data-focus-key': 'catalog-page-next',
            disabled: curPage >= totalPages,
            onClick: () => { state.catalogPage = curPage + 1; state.pendingScrollToResults = true; render({ resetScroll: true, scrollToResults: true }); },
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
  const nowBorrowMs = Date.parse(state.virtualNow);
  const overdueCount = currentLoans.filter((l) => effectiveStatus(l) === 'overdue' || Date.parse(l.due_at) < nowBorrowMs).length;
  const dueSoonCount = currentLoans.filter((l) => {
    if (effectiveStatus(l) === 'overdue') return false;
    const diff = Date.parse(l.due_at) - nowBorrowMs;
    return diff >= 0 && diff <= 4 * 86400000;
  }).length;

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

  const narrow = isNarrowViewport();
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
        disabled: state.inFlightWrite,
        onClick: () => performWrite(`resume-${h.id}`, 'shelfmark-library.hold.resume', { hold_id: h.id }, () => `Hold on "${h.title_name || h.title_id}" resumed in queue.`),
      }, 'Resume Hold'));
    }
    if (['queued', 'suspended', 'ready_for_pickup'].includes(hStatus)) {
      actions.push(el('button', { type: 'button', id: 'cancel-hold-btn', onClick: () => openCancelHoldDialog(h) }, 'Cancel Hold'));
    }
    const hClosure = branchClosureInfo(h.pickup_branch_id, h);
    const showHoldClosure = hClosure.closedNow && ['ready_for_pickup', 'queued', 'suspended'].includes(hStatus);
    const closureReasonSuffix = hClosure.reason ? ` (${hClosure.reason})` : '';
    const pickupExtendedByClosure = Array.isArray(h.closure_event_ids) && h.closure_event_ids.length > 0;
    detailPane = el('section', { class: narrow ? 'detail sm-inline-detail' : 'detail', 'aria-label': 'Hold details' },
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
              el('span', { class: 'tag' }, branchName(h.pickup_branch_id)),
              showHoldClosure ? el('span', { class: 'tag tag-warn' }, `Closed until ${formatDate(hClosure.closedUntil)}`) : null
            )
          )
        ),
        showHoldClosure
          ? el('p', { class: 'sm-inline-warn', id: 'hold-branch-closure-banner' },
              `${branchName(h.pickup_branch_id)} is temporarily closed until ${formatDateTime(hClosure.closedUntil)}${closureReasonSuffix}.${pickupExtendedByClosure ? ' Your pickup deadline has been extended accordingly.' : ''}`
            )
          : null,
        metaRow('Cardholder', cardName(h.card_id)),
        metaRow('Pickup Branch', showHoldClosure ? `${branchName(h.pickup_branch_id)} (Closed until ${formatDateTime(hClosure.closedUntil)}${closureReasonSuffix})` : branchName(h.pickup_branch_id)),
        metaRow('Placed On', formatDate(h.placed_at)),
        h.ready_at ? metaRow('Ready Since', formatDate(h.ready_at)) : null,
        h.pickup_expires_at ? metaRow('Pickup Deadline', pickupExtendedByClosure ? `${formatDateTime(h.pickup_expires_at)} (extended due to branch closure)` : formatDateTime(h.pickup_expires_at)) : null,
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
        disabled: state.inFlightWrite || l.renewals_used >= maxRen,
        onClick: () => performWrite(
          `renew-${l.id}`,
          'shelfmark-library.loan.renew',
          { loan_id: l.id },
          (res) => `Loan renewed. New due date: ${formatDate((res.loan && res.loan.due_at) || res.due_at)}.`
        ),
      }, l.renewals_used >= maxRen ? 'Max Renewals Reached' : 'Renew Loan'));
    }
    detailPane = el('section', { class: narrow ? 'detail sm-inline-detail' : 'detail', 'aria-label': 'Loan details' },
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
        overdueCount > 0 ? el('span', { class: 'tag tag-warn' }, `${overdueCount} overdue`) : null,
        el('span', { class: 'tag' }, `${readyCount} ready for pickup`)
      )
    ),
    el('div', { id: 'records' },
      visibleItems.length
        ? visibleItems.flatMap((item) => {
            const active = selected && selected.id === item.id;
            let rowNode;
            if (item.kind === 'hold') {
              const h = item.data;
              const hStatus = effectiveStatus(h);
              const hClosure = branchClosureInfo(h.pickup_branch_id, h);
              const showClosure = hClosure.closedNow && ['ready_for_pickup', 'queued', 'suspended'].includes(hStatus);
              const dateLabel = hStatus === 'ready_for_pickup' && h.pickup_expires_at
                ? `Pick up by ${formatDate(h.pickup_expires_at)}`
                : `Placed ${formatDate(h.placed_at)}`;
              rowNode = el('button', {
                class: 'record sm-borrowing-row',
                type: 'button',
                'data-record-id': h.id,
                'data-focus-key': `borrow-h-${h.id}`,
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
                  el('span', { class: 'record-subtitle' }, showClosure ? `${branchName(h.pickup_branch_id)} · Closed until ${formatDate(hClosure.closedUntil)}` : branchName(h.pickup_branch_id)),
                  el('div', { class: 'row-bottom' },
                    el('span', { class: 'tag' }, labelOf(hStatus)),
                    showClosure ? el('span', { class: 'tag tag-warn' }, `Branch closed until ${formatDate(hClosure.closedUntil)}`) : null,
                    hStatus === 'queued' ? el('span', { class: 'tag' }, `Queue #${h.queue_position}`) : null
                  )
                )
              );
            } else {
              const l = item.data;
              const lStatus = effectiveStatus(l);
              const dateLabel = lStatus === 'returned' ? `Returned ${formatDate(l.returned_at)}` : `Due ${formatDate(l.due_at)}`;
              rowNode = el('button', {
                class: 'record sm-borrowing-row',
                type: 'button',
                'data-record-id': l.id,
                'data-focus-key': `borrow-l-${l.id}`,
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
            }
            return narrow && active ? [rowNode, detailPane] : [rowNode];
          })
        : el('div', { class: 'empty', 'data-empty': 'borrowing' },
            el('h3', {}, 'No borrowing records here'),
            el('p', {}, 'Switch cardholder filter or browse the catalog to borrow or place a hold.')
          )
    )
  );

  return el('div', { class: 'workspace' }, listPane, narrow && selected ? null : detailPane);
}

function renderFinesView() {
  const allFines = filterByCard(state.fines);
  const openFines = allFines.filter((f) => ['open', 'disputed'].includes(f.status));
  const historyFines = allFines.filter((f) => ['paid', 'waived'].includes(f.status));
  const visible = state.finesSubtab === 'open' ? openFines : historyFines;
  const selected = visible.find((f) => f.id === state.selectedId) || visible[0] || null;
  if (selected && state.selectedId !== selected.id) state.selectedId = selected.id;

  const openTotal = openFines.reduce((s, f) => s + f.amount_cents, 0);
  const narrow = isNarrowViewport();

  let detailPane;
  if (!selected) {
    detailPane = el('section', { class: 'detail' }, el('div', { class: 'empty' }, el('h3', {}, 'Select a fine record')));
  } else {
    const selCtx = fineLoanContext(selected);
    const actions = [];
    if (selected.status === 'open') {
      actions.push(el('button', { type: 'button', class: 'primary', id: 'pay-fine-btn', onClick: () => openPayFineDialog(selected) }, `Pay ${money(selected.amount_cents)}`));
      actions.push(el('button', { type: 'button', id: 'appeal-fine-btn', onClick: () => openAppealFineDialog(selected) }, 'Appeal Fine'));
    }
    detailPane = el('section', { class: narrow ? 'detail sm-inline-detail' : 'detail', 'aria-label': 'Fine details' },
      el('div', { class: 'detail-actions' }, el('div', { class: 'actions' }, ...actions)),
      el('article', {},
        el('span', { class: 'kicker' }, `Fine · ${cardName(selected.card_id)}`),
        el('h2', {}, selCtx.titleName ? `${money(selected.amount_cents)} — ${selCtx.titleName}` : `${money(selected.amount_cents)} — ${labelOf(selected.reason)}`),
        el('div', { class: 'tags' },
          el('span', { class: 'tag' }, labelOf(selected.status)),
          el('span', { class: 'tag' }, labelOf(selected.reason)),
          selected.payment_receipt_id ? el('span', { class: 'tag' }, 'Receipt on file') : null
        ),
        selCtx.titleName ? metaRow('Title', selCtx.titleName) : null,
        metaRow('Reason', labelOf(selected.reason)),
        selCtx.checkedOutAt ? metaRow('Checked Out', formatDate(selCtx.checkedOutAt)) : null,
        selCtx.dueAt ? metaRow('Loan Due Date', formatDate(selCtx.dueAt)) : null,
        selCtx.returnedAt ? metaRow('Returned On', formatDate(selCtx.returnedAt)) : null,
        metaRow('Cardholder', cardName(selected.card_id)),
        metaRow('Assessed On', formatDate(selected.assessed_at)),
        selected.paid_at ? metaRow('Paid On', formatDate(selected.paid_at)) : null,
        selected.payment_receipt_id ? metaRow('Payment Status', 'Confirmed (receipt on file)') : null,
        selected.dispute_reason ? metaRow('Appeal Reason', formatAppealReason(selected.dispute_reason)) : null,
        selected.dispute_note ? metaRow('Appeal Note', selected.dispute_note) : null,
        selected.status !== 'disputed' && selected.decision_note ? metaRow('Staff Decision', selected.decision_note) : null
      )
    );
  }

  const listPane = el('section', { class: 'collection', 'data-view': 'fines', 'aria-label': 'Fines and fees' },
    el('div', { class: 'collection-head' },
      el('h2', { class: 'section-title' }, 'Fines & Fees'),
      el('span', { class: 'collection-count' }, money(openTotal))
    ),
    el('div', { class: 'detail-actions' },
      el('div', { class: 'actions' },
        el('button', {
          type: 'button',
          id: 'fines-open-btn',
          class: state.finesSubtab === 'open' ? 'primary' : '',
          onClick: () => { state.finesSubtab = 'open'; state.selectedId = null; render(); },
        }, `Unpaid & Disputed (${openFines.length})`),
        el('button', {
          type: 'button',
          id: 'fines-history-btn',
          class: state.finesSubtab === 'history' ? 'primary' : '',
          onClick: () => { state.finesSubtab = 'history'; state.selectedId = null; render(); },
        }, `Paid & Waived (${historyFines.length})`)
      )
    ),
    el('div', { id: 'records' },
        ...visible.flatMap((f) => {
            const active = selected && selected.id === f.id;
            const fCtx = fineLoanContext(f);
            const subLine = [
              labelOf(f.reason),
              fCtx.datesSummary || `Assessed ${formatDate(f.assessed_at)}`,
              f.payment_receipt_id ? 'Payment confirmed' : '',
            ].filter(Boolean).join(' · ');
            const rowNode = el('button', {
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
              el('span', { class: 'record-title' }, fCtx.titleName || labelOf(f.reason)),
              el('span', { class: 'record-subtitle' }, subLine),
              el('div', { class: 'row-bottom' },
                el('span', { class: 'tag' }, labelOf(f.status))
              )
            );
            return narrow && active ? [rowNode, detailPane] : [rowNode];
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

  return el('div', { class: 'workspace' }, listPane, narrow && selected ? null : detailPane);
}

function renderRoomsView() {
  const allBkgs = filterByCard(state.bookings);
  const nowMs = Date.parse(state.virtualNow);
  const upcomingBkgs = allBkgs
    .filter((b) => b.status === 'confirmed' && Date.parse(b.end_at) > nowMs)
    .sort((a, b) => Date.parse(a.start_at) - Date.parse(b.start_at));
  const pastBkgs = allBkgs
    .filter((b) => !(b.status === 'confirmed' && Date.parse(b.end_at) > nowMs))
    .sort((a, b) => Date.parse(b.start_at) - Date.parse(a.start_at));

  if (state.roomsSubtab === 'bookings') {
    const selected = [...upcomingBkgs, ...pastBkgs].find((b) => b.id === state.selectedId) || upcomingBkgs[0] || pastBkgs[0] || null;
    if (selected && state.selectedId !== selected.id) state.selectedId = selected.id;
    const narrow = isNarrowViewport();

    let detailPane;
    if (!selected) {
      detailPane = el('section', { class: 'detail' }, el('div', { class: 'empty' }, el('h3', {}, 'No bookings found')));
    } else {
      const isUpcoming = selected.status === 'confirmed' && Date.parse(selected.end_at) > nowMs;
      const roomObj = (state.allRoomsUnfiltered || state.rooms || []).find((r) => r.id === selected.room_id);
      const bAmenities = roomObj && Array.isArray(roomObj.amenities)
        ? roomObj.amenities.map((a) => AMENITY_LABELS[a] || labelOf(a))
        : [];
      detailPane = el('section', { class: narrow ? 'detail sm-inline-detail' : 'detail', 'aria-label': 'Booking details' },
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
          bAmenities.length ? metaRow('Amenities', bAmenities.join(' · ')) : null,
          metaRow('Free Cancellation Until', formatDateTime(selected.free_cancel_cutoff_at)),
          selected.purpose && String(selected.purpose).trim() ? metaRow('Purpose', String(selected.purpose).trim()) : null,
          selected.note ? metaRow('Notes', selected.note) : null
        )
      );
    }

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
        ...upcomingBkgs.flatMap((b) => {
          const active = selected && selected.id === b.id;
          const rowNode = el('button', {
            class: 'record',
            type: 'button',
            'data-record-id': b.id,
            'aria-pressed': active ? 'true' : 'false',
            onClick: () => { state.selectedId = b.id; render(); },
          },
            el('div', { class: 'row-top' },
              el('strong', {}, cardName(b.card_id)),
              el('time', {}, formatDate(b.start_at))
            ),
            el('span', { class: 'record-title' }, roomName(b.room_id)),
            el('span', { class: 'record-subtitle' }, `${formatTimeShort(b.start_at)}–${formatTimeShort(b.end_at)} · ${branchName(b.branch_id)}`),
            el('div', { class: 'row-bottom' }, el('span', { class: 'tag' }, 'Upcoming'), el('span', { class: 'tag' }, b.confirmation_code))
          );
          return narrow && active ? [rowNode, detailPane] : [rowNode];
        }),
        pastBkgs.length
          ? el('details', {
              class: 'more-actions',
              open: state.pastBookingsOpen,
              onToggle: (e) => { state.pastBookingsOpen = Boolean(e.currentTarget.open); },
            },
              el('summary', {}, `Past Booking History (${pastBkgs.length})`),
              ...pastBkgs.flatMap((b) => {
                const active = selected && selected.id === b.id;
                const rowNode = el('button', {
                  class: 'record',
                  type: 'button',
                  'data-record-id': b.id,
                  'aria-pressed': active ? 'true' : 'false',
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
                );
                return narrow && active ? [rowNode, detailPane] : [rowNode];
              })
            )
          : null
      )
    );

    return el('div', { class: 'workspace' }, listPane, narrow && selected ? null : detailPane);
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

  function formatRoomDateHeading(dateStr) {
    const d = new Date(`${dateStr}T12:00:00Z`);
    return Number.isNaN(d.getTime())
      ? dateStr
      : d.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric', timeZone: BOSTON_TZ });
  }

  function buildRoomsGridTable(dateStr) {
    let minOpen = Infinity;
    let maxClose = -Infinity;
    for (const r of rooms) {
      const win = branchHoursForDate(r.branch_hours, dateStr);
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

    const gridRows = rooms.map((r) => {
      const dayBkgs = state.bookings.filter(
        (b) => b.room_id === r.id && b.status === 'confirmed' && bostonDateKey(b.start_at) === dateStr
      );
      const branchWin = branchHoursForDate(r.branch_hours, dateStr);
      const closureUntilMs = r.branch_closed_until ? Date.parse(r.branch_closed_until) : NaN;
      let rowHasClosure = false;
      const cells = gridSlots.map(([sMin, eMin, , fullLbl]) => {
        const sh = Math.floor(sMin / 60);
        const sm = sMin % 60;
        const eh = Math.floor(eMin / 60);
        const em = eMin % 60;
        const sMs = Date.parse(bostonIso(dateStr, sh, sm));
        const eMs = Date.parse(bostonIso(dateStr, eh, em));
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
        const bookStartMs = Date.parse(bostonIso(dateStr, Math.floor(bookStart / 60), bookStart % 60));
        const bookEndMs = Date.parse(bostonIso(dateStr, Math.floor(bookEnd / 60), bookEnd % 60));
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
            onClick: () => openBookSlotDialog(r, dateStr, bookStart, bookEnd, dayBkgs, closeMin),
          }, isSquareBooked ? '×' : (isBlockUnavailable ? '—' : ''))
        );
      });
      const closureNote = rowHasClosure
        ? ` · Closed until ${formatDateTime(r.branch_closed_until)}${r.branch_closure_reason ? ` (${r.branch_closure_reason})` : ''}`
        : '';
      return el('tr', { 'data-room-id': r.id },
        el('th', { scope: 'row', class: 'sm-space-col' },
          el('span', { class: 'sm-space-name' }, r.name),
          el('span', { class: 'sm-space-meta' }, `${branchName(r.branch_id)} · ${labelOf(r.kind)} · Cap. ${r.capacity}${closureNote}`),
          (r.amenities || []).length
            ? el('div', { class: 'sm-amenity-tags' },
                ...(r.amenities || []).map((am) => el('span', { class: 'sm-amenity-tag' }, AMENITY_LABELS[am] || labelOf(am)))
              )
            : null
        ),
        ...cells
      );
    });

    return el('table', { class: 'sm-libcal-grid', id: 'room-slot-bar' },
      el('thead', {},
        el('tr', {},
          el('th', { class: 'sm-space-col' }, 'Space'),
          ...gridSlots.map(([, , lbl]) => el('th', {}, lbl))
        )
      ),
      el('tbody', {}, ...gridRows)
    );
  }

  function syncRoomsDateInPlace() {
    const headingEl = document.getElementById('room-date-heading');
    if (headingEl) headingEl.textContent = formatRoomDateHeading(state.roomDate);
    const prevBtn = document.querySelector('[data-focus-key="rooms-date-prev"]');
    if (prevBtn) prevBtn.disabled = state.roomDate <= todayKey;
    const errEl = document.getElementById('room-date-error');
    if (errEl) {
      errEl.textContent = state.roomDateError || '';
      errEl.hidden = !state.roomDateError;
    }
    const gridWrap = document.querySelector('.sm-libcal-grid-wrap');
    if (gridWrap && rooms.length) {
      const savedLeft = gridWrap.scrollLeft;
      gridWrap.replaceChildren(buildRoomsGridTable(state.roomDate));
      gridWrap.scrollLeft = savedLeft;
    }
  }

  function commitRoomDateInput(inputEl, finalize = false) {
    const badInput = Boolean(inputEl.validity && inputEl.validity.badInput);
    const val = String(inputEl.value || '').trim();
    const isFullDate = /^\d{4}-\d{2}-\d{2}$/.test(val) && Number(val.slice(0, 4)) >= 1000;
    if (!finalize) {
      if (isFullDate && val >= todayKey) {
        state.roomDate = val;
        state.roomDateError = '';
        syncRoomsDateInPlace();
      }
      return;
    }
    if (badInput || !isFullDate) {
      inputEl.value = state.roomDate;
      state.roomDateError = `Please enter a valid calendar date. Showing ${formatDate(state.roomDate)}.`;
      syncRoomsDateInPlace();
      return;
    }
    if (val < todayKey) {
      state.roomDate = todayKey;
      inputEl.value = todayKey;
      state.roomDateError = `Past dates cannot be reserved. Showing ${formatDate(todayKey)} instead.`;
      syncRoomsDateInPlace();
      return;
    }
    if (val === state.roomDate && !state.roomDateError) return;
    state.roomDate = val;
    state.roomDateError = '';
    inputEl.value = val;
    syncRoomsDateInPlace();
  }

  function shiftRoomDate(deltaDays) {
    const nextDate = addBostonDays(state.roomDate, deltaDays);
    state.roomDate = nextDate < todayKey ? todayKey : nextDate;
    state.roomDateError = '';
    render();
  }
  const dateHeading = formatRoomDateHeading(state.roomDate);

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
        el('span', {}, 'Amenity'),
        el('select', {
          id: 'room-amenity-select',
          value: state.roomAmenityFilter,
          onChange: (e) => { state.roomAmenityFilter = e.target.value; refreshAll(); },
        },
          el('option', { value: '' }, 'Any Amenity'),
          el('option', { value: 'whiteboard' }, 'Whiteboard'),
          el('option', { value: 'monitor' }, 'Monitor'),
          el('option', { value: 'power' }, 'Power Outlets'),
          el('option', { value: 'quiet_zone' }, 'Quiet Zone'),
          el('option', { value: 'hdmi' }, 'HDMI'),
          el('option', { value: 'audio_booth' }, 'Audio Booth')
        )
      ),
      el('label', { class: 'field' },
        el('span', {}, 'Go To Date'),
        el('input', {
          type: 'date',
          id: 'room-date-input',
          min: todayKey,
          value: state.roomDate,
          onKeydown: (e) => {
            if (/^[0-9]$/.test(e.key) || e.key === 'Backspace' || e.key === 'Delete' || e.key.startsWith('Arrow')) {
              roomDateTyping = true;
            } else if (e.key === 'Enter') {
              roomDateTyping = false;
              commitRoomDateInput(e.target, true);
            }
          },
          onInput: (e) => {
            commitRoomDateInput(e.target, false);
          },
          onChange: (e) => {
            commitRoomDateInput(e.target, !roomDateTyping);
          },
          onBlur: (e) => {
            roomDateTyping = false;
            commitRoomDateInput(e.target, true);
            if (pendingRenderAfterDateTyping) {
              pendingRenderAfterDateTyping = false;
              const rel = e.relatedTarget;
              const clickedInsideGrid = Boolean(rel && rel.closest && rel.closest('.sm-libcal-grid-wrap'));
              if (!clickedInsideGrid) syncRoomsDateInPlace();
            }
          },
        }),
        el('p', {
          id: 'room-date-error',
          class: 'field-error',
          role: 'alert',
          hidden: !state.roomDateError,
        }, state.roomDateError || '')
      )
    ),
    el('div', { class: 'sm-libcal-datebar' },
      el('div', { class: 'sm-libcal-datebar-left' },
        el('button', { type: 'button', 'data-focus-key': 'rooms-date-prev', disabled: state.roomDate <= todayKey, onClick: () => shiftRoomDate(-1) }, '‹ Prev'),
        el('button', { type: 'button', 'data-focus-key': 'rooms-date-tomorrow', onClick: () => { state.roomDate = addBostonDays(state.virtualNow, 1); state.roomDateError = ''; render(); } }, 'Tomorrow'),
        el('button', { type: 'button', 'data-focus-key': 'rooms-date-next', onClick: () => shiftRoomDate(1) }, 'Next ›')
      ),
      el('h3', { id: 'room-date-heading' }, dateHeading)
    ),
    rooms.length
      ? el('div', { class: 'sm-libcal-grid-wrap' }, buildRoomsGridTable(state.roomDate))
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

let lastRenderedViewKey = '';
let lastRenderedSelectedId = null;

function currentViewKey() {
  if (state.tab === 'catalog') {
    return `catalog:${state.appliedQuery}:${state.catalogPage}:${state.formatFilter}:${state.branchFilter}:${state.availableOnly}:${state.cardFilter}`;
  }
  if (state.tab === 'borrowing') return `borrowing:${state.borrowingSubtab}:${state.cardFilter}`;
  if (state.tab === 'fines') return `fines:${state.finesSubtab}:${state.cardFilter}`;
  if (state.tab === 'rooms') return `rooms:${state.roomsSubtab}:${state.roomBranchFilter}:${state.roomKindFilter}:${state.cardFilter}`;
  return String(state.tab);
}

function saveCatalogReturnScroll() {
  const rec = document.getElementById('records');
  savedCatalogReturnScroll = {
    winX: window.scrollX,
    winY: window.scrollY,
    recordsTop: rec ? rec.scrollTop : 0,
    recordsLeft: rec ? rec.scrollLeft : 0,
  };
}

function describeFocusNode(node) {
  if (!node || node === document.body || node === document.documentElement) return null;
  if (node.closest && node.closest('dialog.active-modal')) return null;
  let selectionStart = null;
  let selectionEnd = null;
  const tag = node.tagName ? node.tagName.toLowerCase() : '';
  const type = (node.type || '').toLowerCase();
  if (tag === 'textarea' || (tag === 'input' && ['text', 'search', 'url', 'tel', 'password'].includes(type))) {
    try {
      if (typeof node.selectionStart === 'number') {
        selectionStart = node.selectionStart;
        selectionEnd = node.selectionEnd;
      }
    } catch {}
  }
  const desc = {
    id: node.id || null,
    focusKey: node.getAttribute ? node.getAttribute('data-focus-key') : null,
    tab: node.getAttribute ? node.getAttribute('data-tab') : null,
    recordId: node.getAttribute ? node.getAttribute('data-record-id') : null,
    action: node.getAttribute ? node.getAttribute('data-action') : null,
    titleId: node.getAttribute ? node.getAttribute('data-title-id') : null,
    slotHour: node.getAttribute ? node.getAttribute('data-slot-hour') : null,
    selectedRecordId: state.selectedId ? String(state.selectedId).replace(/^[hl]:/, '') : null,
    selectionStart,
    selectionEnd,
  };
  if (!desc.id && !desc.focusKey && !desc.tab && !desc.recordId && !desc.action) return null;
  return desc;
}

function captureFocusTarget() {
  return describeFocusNode(document.activeElement);
}

function isFocusableVisible(node) {
  if (!node || typeof node.focus !== 'function' || node.disabled) return false;
  const closedDetails = typeof node.closest === 'function' ? node.closest('details:not([open])') : null;
  if (closedDetails) {
    const ownSummary = node.closest('summary');
    if (!ownSummary || ownSummary.parentElement !== closedDetails) return false;
  }
  if (typeof node.getClientRects === 'function' && node.getClientRects().length === 0) return false;
  return true;
}

function restoreFocusTarget(desc) {
  if (!desc) return;
  if (document.querySelector('dialog.active-modal[open]')) return;
  const esc = (v) => (typeof CSS !== 'undefined' && typeof CSS.escape === 'function' ? CSS.escape(v) : String(v).replace(/"/g, '\\"'));
  let target = null;
  if (desc.id) target = document.getElementById(desc.id);
  if (!isFocusableVisible(target) && desc.focusKey) target = document.querySelector(`[data-focus-key="${esc(desc.focusKey)}"]`);
  if (!isFocusableVisible(target) && desc.tab) target = document.querySelector(`button[data-tab="${esc(desc.tab)}"]`);
  if (!isFocusableVisible(target) && desc.action && desc.titleId) {
    target = document.querySelector(`[data-action="${esc(desc.action)}"][data-title-id="${esc(desc.titleId)}"]`);
  }
  if (!isFocusableVisible(target) && desc.recordId && desc.slotHour) {
    target = document.querySelector(`[data-record-id="${esc(desc.recordId)}"][data-slot-hour="${esc(desc.slotHour)}"]`);
  }
  if (!isFocusableVisible(target) && desc.recordId) target = document.querySelector(`[data-record-id="${esc(desc.recordId)}"]`);
  // If the original control was removed, disabled, or moved inside a closed <details> disclosure,
  // move focus cleanly to a visible record row, first available room slot, My Bookings tab, or active tab.
  if (!isFocusableVisible(target)) {
    target = null;
    if (desc.recordId && desc.slotHour) {
      const slot = document.querySelector(`tr[data-room-id="${esc(desc.recordId)}"] .sm-slot-avail:not([disabled])`);
      if (isFocusableVisible(slot)) target = slot;
    }
    if (!target && desc.selectedRecordId) {
      const rec = document.querySelector(`#records [data-record-id="${esc(desc.selectedRecordId)}"]`);
      if (isFocusableVisible(rec)) target = rec;
    }
    if (!target && state.selectedId) {
      const curId = String(state.selectedId).replace(/^[hl]:/, '');
      const rec = document.querySelector(`#records [data-record-id="${esc(curId)}"]`);
      if (isFocusableVisible(rec)) target = rec;
    }
    if (!target) {
      const allRecs = document.querySelectorAll('#records [data-record-id]');
      for (const rec of allRecs) {
        if (isFocusableVisible(rec)) {
          target = rec;
          break;
        }
      }
    }
    if (!target && state.tab === 'rooms' && state.roomsSubtab === 'bookings') {
      const myTabBtn = document.getElementById('rooms-my-tab-btn');
      if (isFocusableVisible(myTabBtn)) target = myTabBtn;
    }
    if (!target) {
      target = document.querySelector(`button[data-tab="${esc(state.tab)}"]`);
    }
  }
  if (isFocusableVisible(target)) {
    try {
      target.focus({ preventScroll: true });
      if (desc.selectionStart !== null && typeof target.setSelectionRange === 'function') {
        target.setSelectionRange(desc.selectionStart, desc.selectionEnd ?? desc.selectionStart);
      }
    } catch {}
  }
}

function runCatalogSearch() {
  savedCatalogReturnScroll = null;
  state.pendingRestoreCatalogScroll = false;
  const nextQuery = state.query.trim();
  state.appliedQuery = nextQuery;
  state.catalogPage = 1;
  state.selectedId = null;
  state.notice = '';
  state.noticeError = false;
  state.tab = 'catalog';
  state.pendingScrollToResults = true;
  const targetHash = '#/catalog';
  if (location.hash !== targetHash) location.hash = targetHash;
  render({ resetScroll: true });
  if (csrfToken) refreshAll();
}

function render(renderOptions = {}) {
  const savedFocus = renderOptions.restoreFocus || captureFocusTarget();
  const viewKey = currentViewKey();
  const sameView = viewKey === lastRenderedViewKey;
  const prevWinX = window.scrollX;
  const prevWinY = window.scrollY;
  const prevRecEl = document.getElementById('records');
  const prevRecTop = prevRecEl ? prevRecEl.scrollTop : 0;
  const prevRecLeft = prevRecEl ? prevRecEl.scrollLeft : 0;
  const prevGridEl = document.querySelector('.sm-libcal-grid-wrap');
  const prevGridLeft = prevGridEl ? prevGridEl.scrollLeft : 0;
  const prevGridTop = prevGridEl ? prevGridEl.scrollTop : 0;
  const prevDetailEl = (sameView && state.selectedId === lastRenderedSelectedId) ? document.querySelector('.detail') : null;
  const prevDetailTop = prevDetailEl ? prevDetailEl.scrollTop : 0;
  const prevNavEl = document.querySelector('.sm-nav-inner');
  const prevNavLeft = prevNavEl ? prevNavEl.scrollLeft : 0;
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

  const hasToast = Boolean(state.notice);
  const statusNode = hasToast
    ? el('div', {
        id: 'status',
        class: 'sm-status-toast',
        role: state.noticeError ? 'alert' : 'status',
        'aria-live': state.noticeError ? 'assertive' : 'polite',
        'data-error': state.noticeError ? 'true' : 'false',
      },
        el('span', { class: 'sm-status-text' }, state.notice),
        el('button', {
          type: 'button',
          class: 'sm-status-dismiss',
          'aria-label': 'Dismiss status message',
          onClick: () => {
            state.notice = '';
            state.noticeError = false;
            const fallback = lastNonToastFocus || { tab: state.tab };
            render({ restoreFocus: fallback });
          },
        }, '×')
      )
    : el('div', {
        id: 'status',
        role: 'status',
        'data-error': 'false',
      }, `${activeLoansCount} checked out · ${activeHoldsCount} active ${activeHoldsCount === 1 ? 'hold' : 'holds'} · ${openFinesCount} open ${openFinesCount === 1 ? 'fine' : 'fines'}`);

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
            el('button', { type: 'button', id: 'refresh-btn', onClick: () => refreshAll() }, 'Refresh')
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
                onInput: (e) => {
                  state.query = e.target.value;
                  if (state.query.trim() === '' && state.appliedQuery !== '') {
                    state.appliedQuery = '';
                    state.catalogPage = 1;
                    savedCatalogReturnScroll = null;
                    if (csrfToken) refreshAll({ preserveWindowScroll: true });
                  }
                },
                onKeydown: (e) => { if (e.key === 'Enter') runCatalogSearch(); },
              }),
              el('button', {
                type: 'button',
                class: 'primary',
                id: 'catalog-search-btn',
                onClick: runCatalogSearch,
              }, 'Search')
            )
          )
        )
      ),
      el('main', { class: state.tab === 'catalog' ? 'sm-main sm-main-catalog' : 'sm-main' },
        statusNode,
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
  const nextNavEl = document.querySelector('.sm-nav-inner');
  if (nextNavEl && prevNavLeft > 0) nextNavEl.scrollLeft = prevNavLeft;

  const nextRecordsEl = document.getElementById('records');
  const nextGridEl = document.querySelector('.sm-libcal-grid-wrap');
  const nextDetailEl = document.querySelector('.detail');

  if (state.tab === 'catalog' && state.pendingRestoreCatalogScroll && savedCatalogReturnScroll) {
    if (nextRecordsEl) {
      nextRecordsEl.scrollTop = savedCatalogReturnScroll.recordsTop;
      nextRecordsEl.scrollLeft = savedCatalogReturnScroll.recordsLeft;
    }
    window.scrollTo(savedCatalogReturnScroll.winX, savedCatalogReturnScroll.winY);
    if (sameView) {
      state.pendingRestoreCatalogScroll = false;
      savedCatalogReturnScroll = null;
    }
  } else if (renderOptions.preserveWindowScroll) {
    if (nextRecordsEl) {
      nextRecordsEl.scrollTop = 0;
      nextRecordsEl.scrollLeft = 0;
    }
    window.scrollTo(prevWinX, prevWinY);
  } else if (renderOptions.resetScroll || state.pendingScrollToResults) {
    if (nextRecordsEl) {
      nextRecordsEl.scrollTop = 0;
      nextRecordsEl.scrollLeft = 0;
    }
    const resultsSection = state.tab === 'catalog' ? document.querySelector('section[data-view="catalog"]') : null;
    if ((state.pendingScrollToResults || renderOptions.scrollToResults) && resultsSection && window.innerWidth <= 900 && typeof resultsSection.scrollIntoView === 'function') {
      resultsSection.scrollIntoView({ behavior: 'instant', block: 'start' });
      if (renderOptions.scrollToResults || !renderOptions.resetScroll) {
        state.pendingScrollToResults = false;
      }
    } else {
      window.scrollTo(0, 0);
      if (renderOptions.scrollToResults || (!renderOptions.resetScroll && state.pendingScrollToResults)) {
        state.pendingScrollToResults = false;
      }
    }
  } else if (sameView) {
    if (nextRecordsEl) {
      nextRecordsEl.scrollTop = prevRecTop;
      nextRecordsEl.scrollLeft = prevRecLeft;
    }
    if (nextGridEl) {
      nextGridEl.scrollLeft = prevGridLeft;
      nextGridEl.scrollTop = prevGridTop;
    }
    if (nextDetailEl && state.selectedId === lastRenderedSelectedId) {
      nextDetailEl.scrollTop = prevDetailTop;
    }
    if (prevWinY > 0 || prevWinX > 0) window.scrollTo(prevWinX, prevWinY);
  } else {
    if (nextRecordsEl) {
      nextRecordsEl.scrollTop = 0;
      nextRecordsEl.scrollLeft = 0;
    }
    window.scrollTo(0, 0);
  }
  restoreFocusTarget(savedFocus);
  lastRenderedViewKey = viewKey;
  lastRenderedSelectedId = state.selectedId;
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
