// Trailhead Parks & Rec interactive Web GUI backed exclusively by Agent MCP tools via /api/call.
// Uses adoptedStyleSheets (CSP style-src 'self' compliant, zero inline styles/scripts) and hash routing
// (#/programs, #/programs/<id>, #/courts, #/enrollments, #/household) so every view is linkable and
// persists across browser reloads.

const TRAILHEAD_CSS = `
:root {
  --th-green: #7ab317;
  --th-green-dark: #5e8f10;
  --th-navy: #003c8f;
  --th-navy-dark: #002b6b;
  --th-link: #0066cc;
  --th-bg: #ffffff;
  --th-surface: #f7f8fa;
  --th-border: #dce1e7;
  --th-ink: #313741;
  --th-muted: #66707c;
  --th-err-bg: #fdeceb;
  --th-err-ink: #9c2b1c;
  --th-ok-bg: #eef7e8;
  --th-ok-ink: #2c6218;
  --th-warn-bg: #fdf6dc;
  --th-warn-ink: #6b4e00;
}
html, body {
  margin: 0;
  padding: 0;
  background: var(--th-bg);
  color: var(--th-ink);
  font-family: "Liberation Sans", Arial, "Helvetica Neue", Helvetica, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "DejaVu Sans", sans-serif;
  font-size: 14px;
  font-weight: 400;
  line-height: 1.5;
}
.app-shell {
  display: flex;
  flex-direction: column;
  min-height: 100vh;
  background: var(--th-bg);
}
.th-header {
  width: 100%;
  background: #ffffff;
}
.th-header-wrap {
  width: 100%;
  max-width: 920px;
  margin: 0 auto;
  padding: 6px 20px 0 20px;
  box-sizing: border-box;
}
.th-header.th-header-wide .th-header-wrap {
  max-width: 100%;
  padding: 6px 0 0 0;
}
.th-header.th-header-wide .th-utility-row,
.th-header.th-header-wide .th-top-brand {
  padding-left: 28px;
  padding-right: 28px;
}
.th-header.th-header-wide .th-nav-bar {
  padding-left: 14px;
}
.th-utility-row {
  display: flex;
  justify-content: flex-end;
  align-items: center;
  gap: 8px;
  font-size: 12px;
  color: var(--th-muted);
  margin-bottom: 4px;
}
.th-utility-row select {
  width: auto;
  padding: 2px 6px;
  border-radius: 3px;
  border: 1px solid var(--th-border);
  background: #ffffff;
  color: var(--th-ink);
  font-size: 12px;
}
.th-utility-link {
  border: none;
  background: transparent;
  padding: 0;
  color: var(--th-muted);
  font-size: 12px;
  white-space: nowrap;
  cursor: pointer;
}
.th-utility-link:hover {
  color: var(--th-link);
  text-decoration: underline;
}
.th-top-brand {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 2px 0 10px 0;
}
.th-brand-left {
  display: flex;
  align-items: center;
  gap: 10px;
  text-decoration: none;
  color: inherit;
  cursor: pointer;
}
.th-brand-mark {
  width: 32px;
  height: 32px;
  border-radius: 50%;
  background: var(--th-navy);
  color: #ffffff;
  font-weight: 600;
  font-size: 15px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex: 0 0 auto;
}
.th-brand-name {
  font-size: 15px;
  font-weight: 600;
  color: var(--th-ink);
  line-height: 1.15;
}
.th-brand-sub {
  font-size: 11px;
  color: var(--th-muted);
}
.th-nav-bar {
  background: var(--th-green);
  height: 36px;
  display: flex;
  align-items: stretch;
  justify-content: space-between;
}
.th-nav-links {
  display: flex;
  align-items: stretch;
  gap: 0;
}
.th-nav-links button {
  background: transparent;
  border: none;
  border-radius: 0;
  padding: 0 14px;
  font-size: 13px;
  font-weight: 400;
  color: #ffffff;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  white-space: nowrap;
}
.th-nav-links button:hover {
  background: rgba(0, 0, 0, 0.08);
}
.th-nav-links button[aria-current="page"] {
  background: var(--th-green-dark);
  color: #ffffff;
}
.th-cart-btn {
  background: var(--th-navy);
  color: #ffffff;
  padding: 0 16px;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 12.5px;
  font-weight: 500;
  white-space: nowrap;
  border: none;
  border-radius: 0;
  cursor: pointer;
}
.th-cart-btn:hover {
  background: var(--th-navy-dark);
}
.th-main {
  flex: 1 1 auto;
  width: 100%;
  max-width: 920px;
  margin: 0 auto;
  padding: 14px 20px 56px 20px;
  box-sizing: border-box;
}
.th-main.th-main-wide {
  max-width: 1360px;
}
.th-ico {
  width: 13px;
  height: 13px;
  display: inline-block;
  vertical-align: -2px;
  margin-right: 5px;
  fill: none;
  stroke: #5b6572;
  stroke-width: 1.7;
  stroke-linecap: round;
  stroke-linejoin: round;
  flex: 0 0 auto;
}
.th-ico-cart {
  stroke: #ffffff;
  margin-right: 2px;
}
.th-activenet-row {
  border: 1px solid var(--th-border);
  border-radius: 4px;
  background: #ffffff;
  padding: 14px 18px;
  margin-bottom: 10px;
  display: flex;
  flex-direction: column;
  gap: 5px;
}
.th-activenet-row-top {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 16px;
}
.th-activenet-row-bottom {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
}
.th-fee-link {
  border: none;
  background: transparent;
  padding: 2px 4px;
  color: var(--th-link);
  font-size: 13px;
  font-weight: 400;
  cursor: pointer;
  white-space: nowrap;
}
.th-fee-link:hover {
  text-decoration: underline;
}
.th-fee-drawer {
  margin-top: 6px;
  padding: 10px 14px;
  background: var(--th-surface);
  border: 1px solid var(--th-border);
  border-radius: 4px;
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
  font-size: 13px;
}
.th-fav-btn {
  border: none;
  background: transparent;
  padding: 2px 6px;
  font-size: 17px;
  line-height: 1;
  color: var(--th-muted);
  cursor: pointer;
}
.th-fav-btn[aria-pressed="true"] {
  color: #c62828;
}
.th-fav-btn-lg {
  font-size: 24px;
  padding: 2px 6px;
}
.th-detail-title-row {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 10px;
}
.th-detail-title-row .th-detail-title {
  margin: 0;
}
.th-row-title-wrap {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}
.th-info-btn {
  border: none;
  background: transparent;
  padding: 2px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  color: var(--th-link);
  cursor: pointer;
  flex: 0 0 auto;
}
.th-ico-info {
  width: 15px;
  height: 15px;
  margin-right: 0;
  stroke: var(--th-link);
}
.th-reg-grid {
  margin-top: 12px;
  border: 1px solid var(--th-border);
  border-radius: 4px;
  overflow: hidden;
  font-size: 13px;
  background: #ffffff;
}
.th-reg-row {
  display: grid;
  grid-template-columns: 1.2fr 1fr 1fr;
  gap: 8px;
  padding: 8px 14px;
  border-bottom: 1px solid var(--th-border);
}
.th-reg-row:last-child {
  border-bottom: none;
}
.th-reg-head {
  background: var(--th-surface);
  color: var(--th-muted);
  font-weight: 500;
  font-size: 12px;
}
.th-view-toggle {
  display: inline-flex;
  border: 1px solid var(--th-border);
  border-radius: 999px;
  overflow: hidden;
  background: #ffffff;
}
.th-view-toggle button {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  border: none;
  border-radius: 0;
  padding: 4px 12px;
  font-size: 12.5px;
  background: #ffffff;
  color: var(--th-ink);
}
.th-view-toggle button[aria-pressed="true"] {
  background: #e8f1fb;
  color: var(--th-navy);
  font-weight: 500;
}
.th-map-svg-wrap {
  width: 100%;
  border: 1px solid var(--th-border);
  border-radius: 4px;
  background: #f2f6fa;
  overflow: hidden;
  margin-top: 10px;
}
.th-map-svg {
  display: block;
  width: 100%;
  height: 220px;
}
.th-map-pin-g {
  cursor: pointer;
}
.th-map-panel {
  border: 1px solid var(--th-border);
  border-radius: 4px;
  background: var(--th-surface);
  padding: 16px 18px;
  margin-bottom: 14px;
}
.th-map-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
  margin-top: 10px;
}
.th-map-pin {
  background: #ffffff;
  border: 1px solid var(--th-border);
  border-radius: 4px;
  padding: 10px 12px;
}
.th-detail-banner {
  background: var(--th-warn-bg);
  border: 1px solid #ead79c;
  color: var(--th-warn-ink);
  border-radius: 3px;
  padding: 9px 14px;
  margin: 0 0 16px 0;
  font-size: 13px;
  font-weight: 400;
}
.th-detail-main {
  background: #ffffff;
  padding: 0;
}
.th-detail-title {
  margin: 0 0 10px 0;
  font-size: 28px;
  line-height: 1.25;
  font-weight: 400;
  color: var(--th-ink);
}
.th-detail-subbar {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 14px;
  font-size: 13px;
  color: var(--th-ink);
}
.th-activity-pill {
  display: inline-block;
  padding: 2px 9px;
  border-radius: 999px;
  background: var(--th-link);
  color: #ffffff;
  font-size: 11px;
  font-weight: 500;
}
.th-detail-meta-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px 24px;
  margin: 12px 0 22px;
  font-size: 13px;
  color: var(--th-ink);
}
.th-detail-meta-item {
  display: flex;
  align-items: center;
  gap: 4px;
}
.th-detail-section {
  margin: 22px 0 0 0;
}
.th-detail-section h3 {
  margin: 0 0 10px 0;
  font-size: 18px;
  font-weight: 400;
  color: var(--th-ink);
}
.th-detail-section p {
  margin: 0 0 10px 0;
  font-size: 13.5px;
  color: var(--th-ink);
  line-height: 1.55;
}
.th-meeting-box {
  border: 1px solid var(--th-border);
  border-radius: 4px;
  background: #ffffff;
  overflow: hidden;
}
.th-meeting-top {
  padding: 12px 16px;
  display: flex;
  gap: 28px;
  flex-wrap: wrap;
  font-size: 13px;
}
.th-meeting-foot {
  padding: 8px 16px;
  background: #f5f6f8;
  border-top: 1px solid var(--th-border);
  font-size: 12px;
  color: var(--th-muted);
}
.th-info-box {
  border: 1px solid var(--th-border);
  border-radius: 4px;
  background: #ffffff;
  padding: 14px 16px;
  margin-top: 12px;
}
.th-info-box h3 {
  margin: 0 0 10px 0;
  font-size: 16px;
  font-weight: 500;
  color: var(--th-ink);
}
.th-kv-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px 24px;
  padding: 12px 16px;
  border: 1px solid var(--th-border);
  border-radius: 4px;
  background: #ffffff;
  font-size: 13px;
}
.th-kv-item {
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.th-kv-label {
  font-size: 11.5px;
  color: var(--th-muted);
}
.th-kv-val {
  color: var(--th-ink);
  font-weight: 400;
}
.th-notes-box {
  margin-top: 12px;
  padding: 12px 16px;
  border: 1px solid var(--th-border);
  border-left: 3px solid var(--th-link);
  border-radius: 4px;
  background: var(--th-surface);
  font-size: 13px;
  color: var(--th-ink);
}
.th-notes-box strong {
  display: block;
  font-size: 12px;
  color: var(--th-muted);
  margin-bottom: 4px;
  font-weight: 500;
}
.th-share-row {
  margin-top: 14px;
  padding-top: 12px;
  border-top: 1px solid var(--th-border);
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 12.5px;
  color: var(--th-muted);
}
.th-inline-link {
  border: none;
  background: transparent;
  padding: 0;
  color: var(--th-link);
  font-size: inherit;
  cursor: pointer;
  text-align: left;
}
.th-inline-link:hover {
  text-decoration: underline;
}
.th-fac-strip {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 10px;
  margin-bottom: 14px;
}
.th-fac-card {
  border: 1px solid var(--th-border);
  border-radius: 4px;
  background: #ffffff;
  overflow: hidden;
  cursor: pointer;
  text-align: left;
  padding: 0;
  display: flex;
  flex-direction: row;
  align-items: center;
  height: 58px;
}
.th-fac-card[aria-pressed="true"] {
  border-color: var(--th-navy);
  box-shadow: 0 0 0 1px var(--th-navy);
}
.th-fac-card img {
  width: 68px;
  height: 58px;
  object-fit: cover;
  display: block;
  flex: 0 0 68px;
}
.th-fac-card-body {
  padding: 6px 10px;
  font-size: 11.5px;
  min-width: 0;
}
.th-fac-card-body strong {
  display: block;
  font-size: 12.5px;
  font-weight: 500;
  color: var(--th-ink);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.th-fac-card-body span {
  color: var(--th-muted);
}
.th-fac-row {
  position: relative;
  border: 1px solid var(--th-border);
  border-left: 3px solid var(--th-navy);
  border-radius: 4px;
  background: #ffffff;
  padding: 18px 18px 14px 18px;
  margin-top: 14px;
  margin-bottom: 12px;
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 16px;
  align-items: center;
}
.th-fac-top-tag {
  position: absolute;
  top: -10px;
  left: 14px;
  background: #edf7e8;
  color: #2c6218;
  border: 1px solid #c5e1b6;
  padding: 1px 9px;
  border-radius: 3px;
  font-size: 11px;
  font-weight: 500;
  line-height: 1.4;
}
.th-fac-tab-bar {
  display: flex;
  align-items: center;
  gap: 18px;
  border-bottom: 1px solid var(--th-border);
  margin-bottom: 12px;
}
.th-fac-tab {
  padding: 6px 2px 8px 2px;
  font-size: 13.5px;
  font-weight: 500;
  color: var(--th-navy);
  border-bottom: 2px solid var(--th-navy);
}
.th-search-submit-navy {
  flex: 0 0 auto;
  border: none;
  border-radius: 0;
  background: var(--th-navy);
  color: #ffffff;
  font-weight: 500;
  padding: 0 24px;
  white-space: nowrap;
  cursor: pointer;
}
.th-search-submit-navy:hover {
  background: var(--th-navy-dark);
}
.th-pill-wrap {
  position: relative;
  display: inline-flex;
  align-items: center;
}
.th-pill-select {
  appearance: none;
  -webkit-appearance: none;
  width: auto;
  padding: 5px 28px 5px 13px;
  border-radius: 999px;
  border: 1px solid var(--th-border);
  background: #ffffff;
  color: var(--th-ink);
  font-size: 12.5px;
  line-height: 1.3;
  cursor: pointer;
}
.th-pill-wrap.th-pill-active .th-pill-select {
  background: #e8f1fb;
  border-color: #9ec5f0;
  color: var(--th-navy);
  font-weight: 500;
}
.th-pill-chevron {
  position: absolute;
  right: 9px;
  width: 12px;
  height: 12px;
  margin-right: 0;
  pointer-events: none;
  stroke: currentColor;
}
.th-pill-wrap.th-pill-active .th-pill-chevron {
  stroke: var(--th-navy);
}
.th-results-indented {
  max-width: 780px;
  margin-left: auto;
  margin-right: auto;
}
.th-footer-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 20px;
  text-align: left;
  padding: 18px 0 12px 0;
}
.th-footer-col h4 {
  margin: 0 0 8px 0;
  font-size: 13px;
  font-weight: 600;
  color: var(--th-ink);
}
.th-footer-col p,
.th-footer-col div {
  margin: 0 0 4px 0;
  font-size: 12px;
  color: var(--th-muted);
  line-height: 1.45;
}
.th-footer-bottom {
  border-top: 1px solid var(--th-border);
  padding-top: 10px;
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  font-size: 11.5px;
  color: var(--th-muted);
}
.th-acct-kpis {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 14px;
  margin-bottom: 20px;
}
.th-kpi-card {
  border: 1px solid var(--th-border);
  border-radius: 4px;
  background: var(--th-surface);
  padding: 12px 16px;
}
.th-kpi-card strong {
  display: block;
  font-size: 22px;
  font-weight: 500;
  color: var(--th-ink);
  margin-top: 4px;
}
.th-acct-card {
  border: 1px solid var(--th-border);
  border-radius: 4px;
  background: #ffffff;
  padding: 14px 18px;
  margin-bottom: 12px;
}
.th-acct-card-head {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 16px;
  flex-wrap: wrap;
  margin-bottom: 8px;
}
.th-member-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(360px, 1fr));
  gap: 14px;
  margin-bottom: 22px;
}
.th-avatar {
  width: 36px;
  height: 36px;
  border-radius: 50%;
  background: var(--th-navy);
  color: #ffffff;
  font-weight: 500;
  font-size: 13px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: 0 0 auto;
}
.th-pass-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
  gap: 12px;
}
.th-res-table {
  width: 100%;
  border-collapse: collapse;
  background: #ffffff;
  border: 1px solid var(--th-border);
  border-radius: 4px;
  overflow: hidden;
  font-size: 13px;
}
.th-res-table th,
.th-res-table td {
  padding: 9px 12px;
  border-bottom: 1px solid var(--th-border);
  text-align: left;
}
.th-res-table th {
  background: var(--th-surface);
  color: var(--th-muted);
  font-weight: 500;
}
.th-breadcrumb {
  font-size: 12px;
  color: var(--th-muted);
  margin: 0 0 10px 0;
  display: flex;
  align-items: center;
  gap: 6px;
}
.th-breadcrumb button {
  border: none;
  background: transparent;
  padding: 0;
  color: var(--th-muted);
  font-size: 12px;
  cursor: pointer;
}
.th-breadcrumb button:hover {
  color: var(--th-link);
  text-decoration: underline;
}
.th-page-title {
  margin: 0 0 10px 0;
  font-size: 32px;
  line-height: 1.2;
  font-weight: 400;
  color: var(--th-ink);
}
.th-page-intro {
  margin: 0 0 16px 0;
  font-size: 13.5px;
  color: var(--th-muted);
}
#status {
  margin: 0 0 14px 0;
  padding: 9px 14px;
  border-radius: 4px;
  background: var(--th-ok-bg);
  color: var(--th-ok-ink);
  border: 1px solid #c5e1b6;
  font-size: 13px;
  font-weight: 400;
}
#status:empty {
  display: none;
}
#status[data-error="true"] {
  background: var(--th-err-bg);
  color: var(--th-err-ink);
  border-color: #f3c0bd;
}
button {
  font-family: inherit;
  font-size: 13.5px;
  padding: 7px 13px;
  border-radius: 4px;
  border: 1px solid var(--th-border);
  background: #ffffff;
  color: var(--th-ink);
  cursor: pointer;
}
button.primary,
.actions button.primary {
  background: var(--th-navy);
  color: #ffffff;
  border: 1px solid var(--th-navy-dark);
  font-weight: 500;
}
button.primary:hover,
.actions button.primary:hover {
  background: var(--th-navy-dark);
  color: #ffffff;
}
.th-search-bar {
  display: flex;
  align-items: stretch;
  border: 1px solid #c5ccd4;
  border-radius: 6px;
  background: #ffffff;
  overflow: hidden;
  margin-bottom: 12px;
}
.th-search-field {
  flex: 1 1 0;
  min-width: 0;
  padding: 8px 12px;
  border-right: 1px solid #e6eaef;
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.th-search-field:last-of-type {
  border-right: none;
  flex: 1.5 1 0;
}
.th-search-field label {
  font-size: 10.5px;
  font-weight: 600;
  letter-spacing: 0.03em;
  text-transform: uppercase;
  color: var(--th-ink);
}
.th-search-field input,
.th-search-field select {
  border: none;
  outline: none;
  padding: 2px 0;
  font-size: 13.5px;
  color: var(--th-muted);
  background: transparent;
  width: 100%;
}
.th-search-submit {
  flex: 0 0 auto;
  border: none;
  border-radius: 0;
  background: #ffffff;
  color: var(--th-link);
  font-weight: 500;
  padding: 0 18px;
  border-left: 1px solid #e6eaef;
  white-space: nowrap;
  cursor: pointer;
}
.th-search-submit:hover {
  background: #f4f8fc;
}
.th-filter-pills {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  margin-bottom: 14px;
  padding-bottom: 10px;
  border-bottom: 1px solid var(--th-border);
}
.th-filter-label {
  font-size: 12.5px;
  font-weight: 400;
  color: var(--th-muted);
  margin-right: 4px;
}
.th-pill {
  padding: 4px 11px;
  border-radius: 999px;
  border: 1px solid var(--th-border);
  background: #ffffff;
  color: var(--th-ink);
  font-size: 12.5px;
  font-weight: 400;
}
.th-pill[aria-pressed="true"] {
  background: #e8f1fb;
  border-color: #9ec5f0;
  color: var(--th-navy);
  font-weight: 500;
}
.th-results-bar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 10px;
  font-size: 12.5px;
  color: var(--th-muted);
}
.th-results-bar select {
  width: auto;
  border: none;
  background: transparent;
  color: var(--th-link);
  font-size: 12.5px;
  cursor: pointer;
}
.th-results-list {
  display: flex;
  flex-direction: column;
  gap: 0;
}
.th-row-info {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}
.th-row-badges {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}
.th-badge {
  display: inline-block;
  padding: 1px 7px;
  border-radius: 3px;
  font-size: 11px;
  font-weight: 500;
  background: #eef2f6;
  color: #4a5562;
}
.th-badge-open {
  background: #edf7e8;
  color: #2c6218;
}
.th-badge-full {
  background: #fdebe4;
  color: #b43b18;
}
.th-badge-closed {
  background: #eceff2;
  color: #5c6672;
}
.th-row-title {
  margin: 0;
  padding: 0;
  border: none;
  background: transparent;
  text-align: left;
  font-size: 16.5px;
  font-weight: 500;
  color: var(--th-link);
  cursor: pointer;
}
.th-row-title:hover {
  text-decoration: underline;
}
.th-row-subid {
  font-size: 12px;
  color: var(--th-muted);
}
.th-row-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 18px;
  font-size: 12.5px;
  color: var(--th-ink);
}
.th-row-right {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  justify-content: center;
  gap: 6px;
  text-align: right;
}
.th-price {
  font-size: 17px;
  font-weight: 600;
  color: var(--th-ink);
}
.th-price-sub {
  font-size: 12px;
  color: var(--th-muted);
}
.th-detail-grid {
  display: grid;
  grid-template-columns: minmax(0, 620px) minmax(240px, 1fr);
  gap: 28px;
  align-items: start;
}
.th-enroll-box {
  background: #ffffff;
  border: 1px solid var(--th-border);
  border-radius: 4px;
  padding: 16px 18px;
}
.th-enroll-box h3 {
  margin: 0 0 8px 0;
  font-size: 17px;
  font-weight: 500;
  color: var(--th-link);
}
.th-enroll-box .th-status-full {
  color: #c62828;
  font-size: 14px;
  font-weight: 500;
  margin-bottom: 6px;
}
.section-title {
  margin: 0 0 12px 0;
  font-size: 17px;
  font-weight: 500;
  color: var(--th-ink);
}
.actions {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
  align-items: center;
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
  font-size: 12.5px;
  font-weight: 500;
  color: var(--th-muted);
}
.field input, .field select {
  padding: 7px 10px;
  border: 1px solid var(--th-border);
  border-radius: 4px;
  font-size: 13.5px;
  color: var(--th-ink);
  background: #ffffff;
}
.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
}
.th-footer {
  background: #f5f6f8;
  border-top: 1px solid var(--th-border);
  padding: 18px 0;
  font-size: 12px;
  color: var(--th-muted);
}
.th-footer-inner {
  width: 100%;
  max-width: 920px;
  margin: 0 auto;
  padding: 0 20px;
  box-sizing: border-box;
}
@media (max-width: 960px) {
  .th-detail-grid { grid-template-columns: 1fr; }
}
@media (max-width: 640px) {
  .th-nav-bar { height: auto; flex-wrap: wrap; }
  .th-nav-links { flex-wrap: wrap; }
  .th-nav-links button { padding: 8px 10px; }
  .th-search-bar { flex-direction: column; }
  .th-search-field { border-right: none; border-bottom: 1px solid #e6eaef; }
  .th-search-submit { padding: 10px 14px; border-left: none; border-top: 1px solid #e6eaef; }
  .th-acct-kpis, .th-detail-meta-grid, .th-map-grid { grid-template-columns: 1fr; }
  .th-fac-row { grid-template-columns: 1fr; }
}
`;

if (typeof CSSStyleSheet !== 'undefined' && 'adoptedStyleSheets' in document) {
  const sheet = new CSSStyleSheet();
  sheet.replaceSync(TRAILHEAD_CSS);
  document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
}

// Embedded real Wikimedia Commons CC/Public-Domain facility & activity photographs (CSP blob: URLs)
const TRAILHEAD_PHOTOS_B64 = {"cat-aquatics": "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", "cat-fitness": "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", "cat-lap-swim": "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", "cat-outdoor": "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", "cat-pickleball": "/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBUODAsLDBkSEw8VHhsgHx4bHR0hJTApISMtJB0dKjkqLTEzNjY2ICg7Pzo0PjA1NjP/2wBDAQkJCQwLDBgODhgzIh0iMzMzMzMzMzMzMzMzMzMzMzMzMzMzMzMzMzMzMzMzMzMzMzMzMzMzMzMzMzMzMzMzMzP/wAARCADKAWgDASIAAhEBAxEB/8QAHAAAAgMBAQEBAAAAAAAAAAAABAUCAwYBAAcI/8QARxAAAgECBAIHBQQIBAUDBQAAAQIDBBEABRIhMUEGEyJRYXGBFDKRobEjQlLBBxVicoKS0fAkM0PhFmOiwvElU9I1RFRzsv/EABoBAAMBAQEBAAAAAAAAAAAAAAECAwAEBQb/xAAvEQACAgEDAwEHBAMBAQAAAAAAAQIRAxIhQQQxURMFFCIyQmGRUoGhsWLB8CNx/9oADAMBAAIRAxEAPwCxJ1W6sbgcT7tvPu3t5Gx4HF6kj3d9+FvHkORvfbkbjnjPhI5YAIKmFioFmjZkYW4cbDnbyNuGIU0+YpBEJEkeSxEmmzgedt7kbegPEY8/Uzr0rg0IWFttCAcQCLgc9u8c/IkcseFNGP8AKZ4zw0q5HPh+V/FTzwklzN0X7XUDx7cZU8ePnz878icUL0hCC5CuNgQreY522t8j4YKlYNLHMmWxyX1JDIRzaEBu/iLHhf1UjAcuVS01N1NJFB1TPaRJJGKgE2JHHmR4WbF1PncMyrJ9qL730G/fy57X81P4sHJWU8g0ao2B20arA8reW9vJkPLBtG3MHP0YzWsiOvMDCrEq0UkPWBCNrahvwXu5YIyfI6/KZhN7XFUG4Nkk07ggjZvLGxD2n9/UJbDWfxixVvUWJ/ixYFhkSzKALWNxuo/2/wCw4LlaoVKnYqQzLCFkSoiXTpvo1WGkrxFuRX+QY77a6uWEkUhDaygOnmrEb259Z6MMNPZYVOrq9HNtBKkczw8nH8Ix56JXHalY2BBDqH4A34j9lvlhNL4Y+peBd7cwgcaHNlIV13BIUgHbxiQ/xDHKiUT0NasR7AaTT4A2cD4MMFPk4jYuscGpCTdC0Z21dxI+6eXdgWoWroVZVpHqEbUXBnW4sCNiRz0nAcWzWiqozPqK7UDHJHL2wrDjwb/v+eGUNHRVkcT9SultINtjxiB+p+OMVV9H83rKiLrq6gp1iTSoETxm1gOHC9lA422xqcrp5qSlhhEjTGO3bQq190PAH9j54pJ6UBKy4ZUssUarPJZlXsv21uRHyP75+GAkywUsiyLTwvcA9m6cl7v3sMElmg6sP90KDqUrwEff+4fiMdaYtERo1WWwKm99j3fuj4jC60+4dLRD25XjQSQTR6bWbSJR5ngeWOxz05IWOaG62spYoRYjk37o/s4COYw01asbvpVmtvtzI+h+eHd6atiDtHHIDvYgef1DD1wHCPAdT5Fc0UiIWVXAVNmK3AsBvcbfdU+h78ZiUwr0noWmBtQU7VIQ8mCmTUfKyKO8g8hvpqvKKTWqQmSHU4DdW5AZedx3WsfjjIVFMi1ueVW7e0LGqMx30S6W/wD5Vh8MGKp9zPsL+jVWj5vQyTEIEnR3Ynh2hcnGmoaOJ8wkaVhpJLfvC+w+O5+GA8kyeNF66Gn0rbcqbjz3592/j3YbU9FNTzSSTTIG4IpVlst78RcXw8nuLFbUMplXVG44A2Ph/f8ATFTQRzOUeNT37b4oqklFHIYkLldx1TBt/Tf5Yogr2jmtK4Ridw+1vjbGUjaQkUDJI3UytERuNJO+IyU9VpImjilU8Tax+WLjWAFXC6rcbf3a2C2mjkhJY224chjarNVCN6SCQg6ZIHtbWAb/AMw3GKjQVjUwpqeoSemW14NjqA+6bWa3eOeH8wW6KtmvtbEv1dBItyg1d4w6m49mK4KXdCA18qViy1tLJaEXhih7Q1cCxDWN+Q5DBFJmZLmSF4Zs1qOyL300y91jY2HHvY+HBjJSSKthLrUfdkGr64Xz0MUq6ZIBbuThfyOLx6mXO5F9PH6SzXFplghndaeMlqytdrNI33hfv7zwUWA34dFRpEMgR44/dpaaPsvIbcT3bcjwG57sLzl7IkaQVLLFGwZYZB2L8tjtjxavgaSWRA0snZapUboncg90fHjub4suog/sSeGS+44iq50CUZKTFZBLOqHTHGO4txJtsOe5O2LjW0tVG0sqJeRxFE7jTEi96gbnibeRPawiWspygh0MsIa0dM5s0zfikY7W9fO+wwJmGeCmmMUDLU5gVtqX3Ih3L3DvP1Owo9DVsn8V0P62shyygaeWqUQLJaKCRetaokHAJHx4Ebnhfjywl/4kzeOcLlKrTxyszsslyNRF2UJc6rW5Gw4c8KI4gtW3tD9dXFbyEgkQqfxW3FzwUdpja9sOKF/Z6555RGtQidm9g1MgHNvdRje5tvtxsMccoKTelbHTGVfMdfNKiqppGlpnqHqm1SmKhRW1Gy/fa68uA4DBFFlmbZlAxoUishIZZcyRWUjiCqLcHBiSZdW6UaJYHkB6oEMgVBxkY+/ITyuAOHliuTJH632miqFk0JqUTPoMSEf5jOptHc8ATfwwksWnsh1k1CmfIszhnAr0oqY6tILiSXV4hjtiuTo7IgDVOdaFJ/0qdFv4Ak4cnPs6o5o4aqEtE0IKmuTU2k2BYGwDXtsWFsEUUvR+sWF4aifLqprKpqrMrEk7A+6OFuzpxHVJFKTMdNkFQVZ1krZYgTu7FDbv0jEcxpmi9hVqZJkWljGhxc8zz/PG9qcurKYCSWASRWuJoBqHmRxHzxRmVBDUSqzKC4hRQbbjsg/nzxvUs2gxVEaNneMLGkgY9kIAAPDbBxhAJZD2uYJ2bzx6uyE7lO2BzBsw/vwwPS0+ZiQpTwS1Sjiuk3X14fHD2LTLJKITRaigUHivEX/LHsM4oDBZqmeKByLGIHrWPgVG3zx7CaxtJ8/os3zCJxokF+I1Eqcayi6T1EkYFVRrIb2LRSKSPHv/ALv5xo+iFNPDRzLPPpnIIEMS6gpUsDYvfYj54Oh6KUjLNLT1NVMyN1emSLTZxxv5bd98dM8U+Yv8EYZI8SQXDnDSDse0Rnw4Hnwv/e47sECYTMVnhjkItqDQhjY3tuBfext37d+wcfRtjs04XwYAf9uCP+Dq+S8tDXKsltlR1APnz9cc0rT3Lx37BSUtDJbq4obngYnK34ePiPiPG1q0yoAqtPpPC7hwfiB3j+wbCS9HOkdMLgTTLwOwbbhw3wPJFncFzNRK/feO1+Pd5n4nE9mNug+oW0YYKZFJFxo0EXN9VweRYn1OIQ1U8jGQEJqYlkedQQdrix5Gx/mPfhWM2rIJCk9FMwN2O53BPDf1H8RxCHOdPWmfWyEi7BRcnh7oN/xXPe17YKh4NqNLFPVxoLhnOxuY9QvtxKnmQPie/HnzHqrEaduAY6b28x+yP5jhJFnNI8euTQr27QsVJPOx9W+WGaVkLqAJ1OtdShagMN/Anx+C+OBTXJrTD6bN4n7JBIB4izXHp4Kf5sWyTxSoFZrEmxvtxAB4+JbC7q4veVRx4tCD393gPniuepeONlAhV7XG7DcW2sTv3YNs1Ia9ck1PG91Ysl+/ipP/AHDF4p6WRgHhjYauY/awkiRpY7ShiFYheq0kWvtx35DnyGCUfSqlZJVHEakbxPK/ecHVIGleQ+OkjEQMcksZ037EhtfSDwxx6Jyx+2R7HjLEO/vFvDAsdQQNK1MbbWsXF+FudsErNUMGPV6r3Nxe3Dwv3YDkuUHS+BTmOQPXEsWaN++GT8m8u/EKKKTLexJMzKCPfhIPG/FT+WHHtw1sGUgkna+/Ll6YEzCZDHrS4I3vY+eCnFqjVJAtZXRLF1kEgdiRELEkA6WYjcAjsKfiMIlpzUUuWtsFlijlmD9kfZx6FUnxYsT4A4KmrXqIxGty70MlRbucuqISfBdXxwzyiljAihE0jLDGUQ6iN7327sGKoLZ6hzGEq0KlHaFtLabAEkA3t/fDBgrYWrYA1wbNsRxxa+XwuhcgOTYtrRWvbz3xQ2TwpJriFmYWBSRl27ueDTF2YW0dFO1jHHtvcbH+/wCmAqqmB2RmDXtuA1vQ4sGWyxsXTrLniSA/z2OF5jqY81Czl+olNyY0YWsDsb8L+fLxxlfg1LySjoWmm6sRwGM3swHVFiOY0kfTHZstqYoWRJZU/fUSj4ixxXSy5m9fJV1VI0cYa0MSWk0Lyvp54YHMftSsoKC2wIK3+OBa5DuJ3SvinEmmKUDhok0kejW+uDI80mgjAqI5I73N3Q2+PD54ZSVUMwVCAQ2263viNLQ0717KLxGIdtYmsEJGwP7R4+GNaMDpXxzIWBVh3q2KFqIZahU1WB+f+2G8+VRSKTqVx+3GCSfMWOFX/D8YrRNA0odBuEk1KfRv64KsGwe0KML7HAklIBdlup/ZNsdqRNS0y1LTIITxaRGXT5kXHDfuwpqquesij01kMGXst5KhX1GQ32ROZJtgKTDpAa6qeaqNLRQRVUg/zXcWSMDjdhgCkoS8zvlgANQ+9Slzw2CxA8B+0eXDDZqmhMS0oMcNPxFON2c97na/lwGDZGipx1Ckidl7VxYopHC3IkW27rDvwyl4FcRIlNUUEXUUeh473kljNpGPPSeXcCQTxPPHYZWWKYtE9OsMZfq9GtFJYC9ju7+Jw0CqwubMPDEtIHWC99Ue4Iv94Yr6skqJenFuxR7XEFdbrIWPbUvrBP8AzGG8jfsL2Ri6DNWhdWjlYaHD3ci2ocCRYqLclUE+OLJssp5lJeBQfxKbH+/XAaZSzjVSzs4GwLDb47beAOKev5E9EfwdIgFMdUgkVmBkLDVduckik9t/wqxIH4cXxrk+YKOqd6WViBo2bc3NiGsGbmT9mqjvxnHyyWmXVL1jW2AgS+3mbW9B53xQuZx07gRRGNxwLE6x5Ajb4fHCOUZdkMoyj3NABmWQKJKKsjjpyAFWLtoxA2Ajbe2/EbE8DhvU1VNUJM09K0s4s+tGMbRbAW5b7+PyxlafpClLL1ys8ci3u5IJH8R4G3MWtyGGUfTGOsjHXUC1NODYTsuhAb8FvuxJtsvHidXDE5Ym92x1kS2SHlPldTWQK1HNRSsLakD9ZKo7yCAAedsCzUcLO0NXU1DSgbxzvoIv3KLD64QtS1Gc5yrxVrUZiQKCaohoyAbAcGPLURpA2GDcyi6SQUyxVErzxcWaTVIt+Z1XuOHO2JODHU7Ba7J4bExyxsBwF7Nj2L4KQ10YWHPooprWWKpp2QE9wYSEf+Rj2DdAqy7o9HXP0fpHhrY+yrIsc9OGCWYiwZSGtt44aZbS1VMlQ1VJA0k05l0wKQqXAFhfc8L4A6HyNJkJDWDJUSA28bN+eH4GPqsMU4xl9j53NJqUkQ03HAHEeqT8IHpi7Tj2nF3T7kbrsQVWTdHZfJiPocWioql4VEv89/qMcAx22JS6fDLvFfgpHPlj2kzj1kvuylXJ4aoFYfEYHK0rlusy6kbUbkhCt8Wyj7MkC5G+PFd8c8vZ3TN/KWXX50u4I2WZPMd8vCn/AJU/5HAsnRbJ5ERYzWwhf2RICO7jhrouBcY91YB2UDyxN+y8D7Nr9yi9pZl3p/sIH6IUqXMOaNF+/EyfMYFl6KZipJp83glUrYo82zdwIa+NSEsLC4HdfHdBtbUfXf64k/ZC+mf8Iqvab5iZCPJ+kdPoCwrIABddQe58xb4csWtUZ5Qr9vlcmhQO0NQty8cakwqeMcZPfosfli1HlT3JJF/dlb6YlL2Tk4kn+UVj7Tx8pmQ/XskZtUUNQo4b2PDzAx1M8yxmGtSh4kmIj6HGx66Y7PIzA/iVW+owPNS0tQCJ6Olkvx1U9j8jiEvZnULi/wByq9oYHz/AjgzWidOzX6DfgZjsP4hiuoeOQKIKqnLuwVdSKd72v2SNh34bS5HlEu7ZdAP/ANTsv5Yoj6O0ENQfY4pklfk7hhYbtZiLjY/LHNl6XNjWqUdjox9TiyOoyMe9RTZeBLNOY5aqFVgFwHihHBt9gSbkbd2GmUUkMeWaMrmmPMSSEOdXebHCuv6GVeb5pV1sT0pV5mZYwrMUX7qm23C23ji3LOi2Z0hMaTwRg7gNIV5eIAwJRSVDqTuzRrUVMRYNKhN76TdbfEfnioV+ZpUC1IskQPZKOCd/I4qXKuktPdoYoKiw/wBN1Y/I4jJNn1OtqjJZTbiwUnEtuBxx+s2QAzRNGO9ha/ri6Gup5h1jN/N/f97YzP65CSD2nL3jF+cZuD392D06Q5ZMpQzyA89Zvv63xnqRth/FNR1O32TBTzAxc1PTOhsWVednNvgcZxK/KmZjHPEPErb6EYvjAqjeKr0xDaysQSfW9vLAtmpDCPKgasVMEphspUdhRe/PYccTgyM00BjpiVjuTtKSSTxJ1A3J774ojFXYdXPdRwBAIPzGCvbK6Je0iN4kEflbAbvgKX3KJqaviF1bYbgMm3xUn6YWUuZVlFUt7b7ONbWQiZRq+Nji+u6QzxxSrFTiWp0diFJVJb0vfn8sZ9My1QpLU1KtUyHaVU1xx72OjazEHYHhe/G2GpUbe9wt86qoZerrILxSFkhogb9YhOxlP3BzHPbbBitQT6K5Kg1NNIumJha0eke6APdbtb94IOLadaWOHWhbtCxklJDseGok7kkYKXLhJFMkYiRJ10uJCCGHiBvfc2NwRfA/+ABxS0xAkZlNrkF7MB5A9x+YwprMspjI5AYTOLsY3ZTvvc8Rc3w2qMjhlLrDKHlAAXQWCR24A3Jvw4f1x1clr6WKP2aphaUDtyTRk628LHsjwA9cMrA6EEWQ5k6rJBK0acLTpvb+H8xi1qeuomZTFJUhwAWVkBNt9hfVg96npHTyrB7HS1Ds1i6SGyDvYECwxCaUu5GYxVjJz0wkI3rubefwwXfIF9gEZlTRgLVU3VnvmB3+OGMWaUsq3Egt3nFpzzJ5EdHqYkRBZ+tNgPQ4QVxyurQHLqKMI7WWqdWiVj+wq2Zz5C2MgMdy1FKkLStJHHGB2pC2kYzeYZhS1KAwQJJDe3tFRdEPgthdj5DEXyZQ0s5QyPGCUepkMmm3NE4bm+7XPhiHsmY00/WslNI5Halec3Qc76rWHl8MNsB2CxZQrTGZKfVqN0FQSVTusn5t8MSngrozrRjUTEWM190HC0Y+74nbwsOJkmZxwNpkgmRecrxFQ/jzAHri6KvpJxcSqw8Df54O4NhPBK9NDUB2Knqgo2sBdhzw1y3pZmWX26uqeVPwSjULefLF5WKZXtYg6RvvzJ/LCyro6SI7GzngsQJJ/h54133BXg0J6QZNm4/9RojSyHjPASLn0Fj6g49jGvTVfWBUIjHMzCzD+EY9gUvJtUjddDpDCMzgZCYkqAwKi5UkW+HZ5DGpDRuLoQw7wb4zHQ95/wBb5lDBDLI0sUcumMXJsTvax78ambrY3DzU0sTtftNGoLfFN8e10+aSgklZ5HUY46226I6OdvliCHWCdDLZivatvY8djiU8dQepqJqSVEBOmURFVOoWHMeeJe1R2ACL4DQf/li66iTfysjLDFL5iNjjtvDE/aYRuVUd19Q/rjntdMTbUnpIf/jh/eP8X+BPR+6/JzRcWtxxTHcxrfjbfBImgPM+jj8wMVq0QLAlh2jb3f6jB94j9/wwejLj+yIHLHdOOlYtRZH0uRa5W4PnY39ceMo1Rqi3ZmsytcWFibjY34DGXUQ5ZvQnwjmnHdOLurW+ovbbYEMPyx3Sl/8AMjv+8MOuoxvlAeCa4KAuOhcEBEPB0Pk4/riYhuNt8MssHyL6cvANox0L3fLGhyGlpWknFbFDYlBCzixBsbi577C22AMyihXNqlKVlkhVI9AW1gbMCNh3jEl1UXk0FX07WPWABTimoEi/5SFpDHIqjxKj8r4YdVimdNE0LXt/mb/wHC9Y7wSD0qrNEpSlSJWWEGNWbUdPPEJIRH9oZXAG1gLlieQ7ycHyBIY9bXtcAAC5YngAOZOIQ07NJ1s1utGwQG4iB5DvJ5n0G2NPBhk/l3DDPmS+bYo9neaUSTlSANogosN77kcfH+nG4x3Nwka/uFl+hwRoGoLzIuMT6rbCroun8De+Z/IIYyeTkX/92+38QOKZMtp5QddPC1/xwofoBhl1eO9XhX7P6d8DLr8/kzk3RbKpZg5y+Ecd1Vk+hwNN0PoGDPDDUKd7tFOTw8xjXCPgMWRx2jW48cRl7NxcNlV7SycpGGHQ+aI/YV9enO5Cvf4HHDk+c08qxrm7M5F0iaEgstwCb8OYxuFj6twhHZb3PA8x+YwHWDTmF7DsUhbw/wAwf0xy5uixxxuSbtHRi62c8ii1szETZaXpZSI6ty/vSydg1B5KTa4TjsNu+98UQR59RxhUy2n6tbDTDJckDYc9tsfRsvaKooIZoH1xyKGDC/Pf8+GLjAj21RqRfmAfrh4+zlKNqQr9o1KnH/vwfMp6lZ//AKjkFW6j77RCS3lzwOs2RGSzyT0WkkaVDLfzINvhj6jHl0MkYcimU6tO4Kknw0jFf6ngqI7qInSxPZnHAcfePniMuhkttSKx66L+lnzpKymVlWj6QyAJwjbSwPoQPrg1KrNnF1r6KZb7L7pI8SpPyw/r+j+S0jhK2nMEB2apkiTq0bkLnSXJO1kvbjjJZjl/R6B5UipqjrY4md7Dq2W1tiNRsd+B4bXsdhxyjTo61K1YzfPK7L6ZpKmip0hTcsk4Vf8AqtgGr6WTSqggoOr6wXWecgg/uKt2c/Id+BP1HS0jzyyvG3sqiUtUuzGFGvZgu4PDiASL8sRloJHlQ0OYwRNPMYgZIizSyBQxFyb8Cu3iBx2wEggsdZT11V/iKzrJC3aWWPWdvwr7q2798MJMopJWMpkn69k0db1xLkc97/QcMA+15iIkZcxyioRr6D1/VswBsbBj37YpeCS7NJ0diZrk9ZTVALX57g3vjGDP1LWgFIJ5zGbW1qp0+O9rjzxGTLcyFglNFVqG2V2BI/aY+7/ewwubNKSlk6mQ5zTzEahFq1XHgDe4xYc8zVUYe3NAgW4EkSOyr3m2w+eNTBYRVtPACa6KsiiU7vFGNPod/pgSWbKCmuOgedlNjNOBEgPi7AX9AcBtVNUVAZpIq2X8ck5d18hp0j0GCpJgUBmoJZG4XMRk+u5+mCYjJRmanWZaiRFFutjjkKqByNyNWnfw+YwEhljlKU0UTqfuxsyk+bWJPqcTWSkpar2lYVp5t7meQpqB2IKgEWPzwMJXKdTAzMDxJdt/Qi9sYAalUiFYjAQ99wguov5cfp549iEEVSJIlZ4wNYuqppJ38749jJIDZPozny5fnUiItIwaDRpqKcMH4G1iRuCPDH0hekmY16qz5VlUyJHdZBRMQFNre642xkOleUjLc3eCQrMF6uTUV4hlv9cazKc46K9H6D9W5/FEayI+0KerJvFIqspDEgE9o7DfDqbaTTFcUtmgqgrJsxrVymbLqajjqJEJmp4JEcNqFrFmIt4YUTdMq2jpDUS9D8uqY0klWR1mlIUoRqLDew7S78N8OWzvII8zpjl4eJ59Bpi0ciBmF221cRYDwwvziKq6Pw5rVieOSnWrcNCbgW6xotTbHVbULrsCAL3tjepNdmZQi1uqBIOnWXrSJUZl0Xp6aF79UROWkqTb7qlPd722A7ydsLT+lDo46Bh0aqoZAb3gr4yfgyWt6d2FK1EWZ1yLT1KVGYWjEXUsw1abhi2oDiptYWAsNsLZMty+pkrqOCgnklpyZEj0hmVlNpFZhto8eRPhiscs1yLLDB8GsH6U+jcm8mXZohP7FK3x7Ivi0fpI6FsRJPSZ0jkW1LS09jbjcau/uxg4Mno6ir6uhmkZC1ozqG9xcE/um19txvgr/h064VmeeGKVwHIRbhSbMNVrDnx24HnhvXknVi+7xrsfRp+kvQ+CjhqWq83amn9yVaWNgGtcobN2WH4SL8xcb4PizDo9mOULmOWzVU6qXLnqD2NFi4I1EhtHaA+8Abdwy+U5JQT1E0WX11dNHoTrYKmkh6udNgLgkahzuNxxBGNLk3Remy/K6wUkztHLOWWNjGdF4JVtrQ2I3vqO+3DnhX1OSu5l02NcIFl6R9DKaV4JukTxypIVYNSSLp8PdO/L447Hn3RN9BTprCtxcCVJACf5eHjj5t006MVdPmD1cWXywRTsXChNI3O2m2xB48b4G6KdD6rpNO1IKiSleCIudcQa41W4Fl+V8VXUZGrsR9PjXB9aGc9Hn9zphkzm+13ZT/1YKp58omI0dJckkYk2/wATCD4DcjGCH6Hq5rtFm0TWJBPUbXHEbOcUn9FFdDJBI+Z0XacBQ8TC5424ne2M+olz/Rlgg+39n1FKShl9zOcoYW3/AMRET5dljiyGjdg0VPPHMyMQw16SLm+/a3432x8P6Qfo/wAyyako5RJS1CVc3URmnRm5Ek7i1rA43fSr9G1ZX5tS1s2ZZetPHTU9K4DsZOwmm47Nt7bE/O2F9dp26/AXhj2HGcZrmeU5u9E6wgBUYAFntcX46t/hiFFnMuYV0cU2kqqu11B37JHM4x0XR7P10w0NbkkEcbHRCJCdK34amS5PG5O5vy4YZZbTZjluZTVIEM2lWPVRuZSFYEDtgDcc+zyxzzyXe5eOLTWx9Lgyav8As554ZetK2VAAwQG1wNtz3sPpj0uWVcRV5DIik2Y2A5Ejgdzytj4rlr5/luaz5aanMq8Exo0azSLIQVJ+zO5VhyPA8CCCcbytoukGUdBc1eHN66XMethMchqdJjjv2gCWJViuzAniNib79C6lqqIPpl3f+jXLT1BvcMv78BF/g2JrTzXIYKPExPbHxTL+kf6QK6OUUuc15YaAAatRa5Hf4H54so+lfT52LNndczFV0jTCSdTaRfV47ee2K+9S/wCZP3WJ9qFNKOPV/wAri/yxWqlJ2jd4F1WKgswJNtwLjwxhsiznp/mMcbGoq+pYkPPPSREcwCoWO7cDw4W8sO8+zDpvTZllkWWJrgelIrJvYUkJkEj9lBsSSqggcN7nbAXWyboL6OKVmjEDhjsrEjgJfoDi9YHCgdVyH3l/rj5JU/pE6bxZy9A+SUqVF2YUslCDIqAXJ2YEkDe/ng7K/wBI/SuoWCSpySnWCo1LHUxUUrIpAFmIVjdQdjbcDflbD+9yQnukWfTJKe8dpFKKxADFlHavtbfjfhjO5hVA1srPGw00DghgRcq12BH3TYrsd98JunPTHNMvyPK5UpYPacwp9UqxB5UgsbNZlbZiTYW5X3wj6OZzWz09Sa+n9n9oieQRwUpUNfSA2m/GxbuuAMcmbqMmRb9jow9PDG9hzH0tq6XMTRxJTVJgMKJSyx3JRlU2VwQQF1WsQbDfcXto8t6YUFc0HXZXUIJg/VzQUrSxvp5jTuBysRe4PdfHw2pz3pAM1KNVVqyiXqxOE6ttjpBuo228fDAE9XnVd1pWTM6qJDZ3aokYbd/L0xouS7MeUIvg/SiZvl0PszhoHZpCilXKBAQTfS5BO3EC5Hxxlq/pPT1pmo3r8pq4SRIHlkjKLYj7NY1LFhx7UlwDyxlc8zOtH6IsipqOCVqqrkmWqL0y9aLKAxuLkaibatiwJvhDFltGKCFYsuU1EsFuzSuSW078BxBwJSlLZs0YKO6Ro8xziCLRVz50WzMppjcJIVTckOikAEgEACwAtfewxm4fYF9pC1M0rSxMHZqZQwDEXIOs3+G998JYejGfMQIKBmIA7VlQEG/4rdx44Y5TQ5kX01KUkIkYRKTNEpZllXVffawVvA22vgJJcjOzRdJ51pM7eo01AemKLDabTGz6bk2A4AEXJ43A78ZTMc3krOpWXLoCkJYxq0sgUFmLEgbXJY8fAchh50ppKqr6QVdctNFV0yIWTVWAKqqlzsLWtubXucBR9G3WCWWVsuhqAUYRx1tyFJXbmu4IsSeJwqmkFwbEE2Z1JkWV6KhS+2pqdXtuTtqJPM7+OGXR6trquqlo3QEVChoHVBGFnXdBcC1mtptw3GNAeivROnjkmbpSGcKStqJXjvfmb347d+2O0WQ5ek+t85gkmVh1MUFG9i5PYYW4m/DuwJZlRo4mLKnLI6zIpa6SOZZDVusixre4ADbkDs7sfDbhjOVNYYlVIqmWKNd1jpyQBtvc34+d/TH0zN48urMqpmlkqFp2qJKlDFEbamYrvcWAuCRe1+WMXPlFLT05nglkmUrqAMbELe5ubHwO2+Mp77hlHbYQpWzyL1fWTMnMOFIPyvhhS9bM0nUllWNCbKQuo72Fxa3DGhocnyiooKOaanqKuKqhYtol0FLNYMBqF77i29sEPk+TpUFKSCWOGQuJjcfaKu3ZB4efO+FeWIVjkZiA6GBeOFWb74mO3mSSW+QxJJI5OuHVUziNC1pCrarWv3W88aP2Loy0Z6rIRrO13LE379zbB1DHlEUEvUZZTRhkEbMBfUNQJHlYHbCPMvBT0X5EWTq0+bU1I0cEEhkVTArktuRxA2tj2NjlkFM/SPJaeGCLUtSC0yNcyADUSR/fDHsJLJ4EcKZV0/kimzWGWMnS9Om7KRwZhz8LYQ9JMt/Wtdl0yVMYc5dTgo0libJbba22nc41X6WD1MWWSyGyskiC45gg/mcD9H66TqMtanr6SiFRlS9a9RIiK7JO6feBu1jw7sdHTfEkkJl2tg3Q6OYdIcmpa2Okljo6edFCjrQvu6Tcjjbntx8cF5LRjM63pBkVxVVD1clqeSW7OmoH7x4AqMGyVuupRajpFlSzxJ1UXW1iISpINgbC4uB8MGw9HMySSd4ZKRJJCeukUnUb2J303324d2OhdNTtzQkuo1VUGF0v6PIYalJDkVOjIVZH7F1IPEeOx3x49CHo8yq6mLJY0mniks6lftC1rg2PAk4FGUVtNK0QzGjhZt2tIQGv4kYupYc3prxUmeU6OpLtHFMSV2AN+z3L8sZ9P/mv5E9Z/pYPR9A5MvrJWo8iiiZguhldQwsSLg6tueCq7ofVZjmFO09FIpjjYrqlVrE25Ai/IYLCdIuuvF0hklbZSVSW/Ow3j39McnXpNTyRvUZvVISoOsRMSoOwFrDe/rhZYE3etX+4VmlVaWZuu6NjJ/Z4qox0ysQi3nAPfYHVta/lbGgy6gpMto6pa6enp2ksyl6pANXbXazcg2FtZ0dzitqvaqmWtlDI6WaIgEtsxsGFtQFje2wxRT9Bc21LIoqJUMJgXrJ9IEbcVsDwIsPELjPAmqckFZX4YP0fyfMc0yekraX/ABPtEA651qQSNgSLauybqeW242w3o+jvSGlq6aVctkVgranEqGxuCo97f3cdo+gub0dFDTQSwmOQ21ON3b9o6dztx4bDB1HkWbwVMnsmbpDUKLP1SG48OyLcjgvFD9aN6kv0spiyrpLFUDrIWjhe5dInAIYnYbNsOBsNuNuOKIKPOkqI6b9XNBUtThpYmdW+61iGvy+V8OpMj6QTQhp+kFTJHflGzAG+3MHwvbFM/RjMY6h5Zc2qNTHqXlMBswta19XC22+E9LH+tfyFZZ8R/oT13R7OaorDUUkskMUl7demlRp42v4nbFMuVGszRqGKNFeipKcyL1y33UG9ttuI27saBOilet2XNX0rctpgW/pZv7tjh6Dy1PWEZi5NQgjkkMahmW3D3rkWPywvo4+Zr+R/Wmvp/oRDo1WqoYU7RlQxA1o21zZve5i2H3RalkoxmqyqRMZEF7j3eqBFrE7XuePPFUfQ6SliSEZzUwmRdAbcA7WtcNsbfXFnR8/q5Gpqhq+Uv1YQyx6pAipp3ttw7uWI5YY4QbUtykJ5JvdCnpHktfmXSOY08DSI0kfaSWNW/wAvfYm/H64EXIq/LstrqR0aH2xY26pnTtNqA43sOPPli410lTSRV+Yx10D1IsTA0YV2Ts3CHewAte+54Yano/JU0q9XWukUnZK1t1BBtxAUjlwvikMUHFfFX5Flkkm1pEMXR2oy2hkeXIo9CpdwSrW2uSQrcrfLGZrc+o8qpw0dPlz1EjELA5sSLbHh334c8fRR0dr4Kynhkr1iasLIjxlu3ZCxB24WB449SdF8rr5Z6cViTzU8himRY0+zccR2h9MVWLEu87/JP1ZvtGj56+YdJavJhU0UrUEMsZmktI9nDMQQLg2FrcLAadueG2cpm9BkuQzLXVaVskfs87RykNq6wPq221HrHBPdYDnj6JF0PCRj/H10caHshXQBRzIA2+GLR0LR3BetriwN1vIuxv324254b/xTVPt/Iqlk31HzDo91c3Sd2zSjqaurkR2Stq9RCdkmy323vtYbb4+gwUkLRjsDZdwBw8sERdFzVwLPBVZhockapajiAbXtbn48sXjodTtGUaSt7yDVbfC2ObqenxZpuSlX2o6un6qeGGlq/wBzLZ/kpzXKa/LqRY1mp0SKKVwSQpbW2wHZG9rDlhjkuS5TlUVHHUJDNUCnjSQyAym+kXsoGwv4YYzdCqGWytMCpuGM9SSfCw5+vdg2Gnno50gpYaQ08axgTipEYYgb9kAna2ITxqC+F2FZdfdUfFczqR0n6cZNkETTU1PBXSxkrex1Ss2wuNrIB64x2TUktPU11RORPTwNNAQZSuuSxIawNyotckcLi+PvVfkfR6kzGlhrqemqHqpGZpo5raST+G3eeN8NIugXR+nAVKGGNbklV5m2/AbHHWtCVav4INyu6PivSNoRR5aS4ijRAdQkIA1IrEkjjuNr4EpM6p6BKeCWkfrdUquWJcnUAALHjsDw388fYqzotTuZI4Mp7YRrGaLrI2YAaR74IH9jAdZ0NyOdIBUdGkNS4BCSU8hVTtquVk3524HbCyljaqwx1pnzGtzqNIdS0SSRzM0SxpCJNWmxJ38wQfDGn6DZBl2a9GEraiI2lqpPs0AQWD23Nr+HLhg+Do/0U7dNX9H3p3p5JAsFTHOkPeCHNwNW3EnfYXOGlFm2RZJQex0lBPR0MUt4ijyFHLHU1i6axY8mHliMkkvhe5aTtrbb/Zlun8NNledzU1BS6Iny27KrixZmsDve25H/AIvgLOoJsqgEVVKxlqX1xwOyvpVCNVypI2sPE38MazOqbodnztnVblUlZMAsLP7Q0ZBtdV4rvbgQCO/ApyH9F0U3UvBXxTqoaSCGplkdDbgwS+4/LASg6FbkmCS5TXVX+IoUMZQ36wVEaoNlI2uNXHgL8sU0XRzP0YVDzU/sSm8jyTpqZWO2x7ttiBe4PLHKjof0RavajGX5q0iMAC9UdKhuBYmPYG/C+L4cn6PHMI6eSlqY3WVk6tJEeOPewBZkbuH3jxwHHGHVJj/N+ilC9HSEPLLVsY42MhDD/LvpANgd/HGUzTovI0oppzl/2n2kVKXWGWUDs2AGo8TsduGNb0uqcpzzLIqZqtU6qbWsdVlzToxC6bC2wt34y2UUVBlmZ01cy5UVpqhJdKUxiZ7XtpP3SCefpjRX1Ab2oLruhmYwUnUZZlujsaIE9vB6tTuAoN9W9yb28MDv0KmpcimqanM6hq+NUiSEKHQs7qBf8XvDgPLBXt8MFHXpDWZclRV1SzdYlRGjEAEWYahY9o8CMM6vOJKxa1qAU3WStGkOqrjARFIO/wBpYbDiAD44Mm2+xk65MpH0dmirZ6aSWAz000cTghgpL7rbw8/S+LEyWspcwEUFS0DErIkmhZYgBqCgg7Ekj+74bxV1Y9U5bK6nS0isWKiQsyAhTdTc24A8uWBqXpLMldPHVTSRRJ1YEdRGwBYagzHb08sJLs6RRPyxjl2Xy0P6Q4KWSUSrBE8itYAnsAXKj3d+AOPY70akjr+mGZZjTrGpkpdcrBTvI77nx2AGPYSTFSsY1mVo9M1NmNXFTiQrrWNSCVYXvqLHTtzta/ljNz5V+juhqaZzVy088TawzVzksLWKmykG4P3fHCs5XTy3ebLJqh+XtdSzg/FiB8MGUcTUpHU5fRUq8xERf5DFYKGNfACWqfzM2FM3RGjoC1DXxVIlUSprlckm50gLbsgc777YOqq7JbtLTNCx1AmPtsJQLH3GARSd+V8ZFJZiCNQXuIPHzx54pZLWmkTbewBv8RjSyyfIFjRsv1tkkQL08EMLO9yscJ1KDfgdOx4cPHEYeksaiWN2qmRX0wuyayyWFyd9t+GMisBVe1JLIe8vb6WxB4kAJaNDtxZifqcJ6jY/pxRuV6Y5c0Z9pM8DsBcKwcAi1u658cUt05yxmkBp5WvdBpIfWthYkcAb3xgZK+lhuItLt/y0Fvj/AEvgRq6tqbrGZVXuiU/XFYwm/sTk4I+kv+kDLYwUakqgNAGllXe3hfj8MCt+kTLzFGn6rqNC76daLbfY3vfux83kjenUtKjRjmZSEv8AHAUmaUkd/wDEKx5iIFjjoWGJFzPpFZ+kHrjGkMFRHHYrIy1ALspA2Btt54vpv0h0lJCkVLkpjiXgoqAPMnbc+PHHyWXpFEo+zpZ5P35Fjv6XJ+WJw1XSKvA9hyUaTwdlZh8TYYPpQS3Bqb7H1pf0k2cMuVG/7VRe48exiZ/SNO0V1ymEb8PaGIP/AE4+Xx5H0uqLddW0NIp5awT/ANIP1wZH0VqpLrW551trXRUIHDxOFawrkdKb4N0f0k1cTgtTUUVvxzNiofpLkkDosVFIrC2mOB5Qp8bcvpjNU/RikitpkQnmRCTg9MoW2kVcwHckNhhdWEOmfgJqf0hdIHSSmGTUoQ7EVAVVI5H3iSPG2KY+mnSjUGFRl1PY3Ajp3lN/NmGJnK4RAsUkk7AG6MdIKd4v3HjY8OXPHTlFFFtI81xxDSqD8LYZSxeAaZeQKmnoUghSUVMcyEs1WX6/WxN7sluAJPZGGFVn+eUNZ1FPmdLUpINSdTPHHqHDSA6XvYAkeOILQ5eFuFa/IPOQfkMVVUGWRU/WVMdCsCkHVNLIRf4b4Oze0X+AXWzkvyD1XSXMoa7LXknEUoqHAEkyhVPVPuQoFtrj1GAMo6X5rS12bxyTxmKozWWdjHNfuU6dr2uBvfAGc9I8tnqIRT0EVSYjdahhItrXHAm7DfmQMZeCLM8wzZhTIZi87zLFFToAoYgm4PZA29Lc8dMMdx3gRlNJ7SPqknTuoypdbVsis57KzOWUnw2/PFa9NZJx1lTRqUYe9BVzILctwSvywFlj6Kdqeo6p5r3aBYFi0+Ytv5jBySxxj7GMLvsQeHwAxKUV9MR1JfVIY5dmWX1cIip6nM6ZIIncg6KhNKi5G1jjjUUFZq6vNaWUsbkVKyQE/EAfPFNGyyTTXhj1GlmGoe9bqzz44DhmqHaUxVEyRh9CjUJFNuJs9+e3HlhEsnCG1Q8h1R0drh2qLK3mQDjFVRSXPgL3HwwG+WZpCSZ8tqYU/E+30FscTMJxM0aPQzSruyW6px3X94YLTpBm1NYKtdGv/LlEi/Af0xnjm+6RllS7MVVMFNNC0dVVxCMjdZZgQDy5k38t8IYc86QZLVGCOvnmp1P2Q64uun9l9r+RGNwnTOoJtLPRu34KqEKx+IU49U5hl2a05jzTIaWeIm/2czIAe8EE29DgKDT3WwzyJ9hPlfT+shl018tbTA7daNMg9QNwPQ41NP0jnlh9ogq5KmN99awa1Pra30xkK7Keg8ceuWizuhU/6lPKKhF8wbkfDA9PlHReGfrcp6ePQSH/APLpjHfwPug+uFlhjxaNHK+UmfRI+kdS8ehkpJFJ3EiWPwubfDHq3NqWojZK+gy6pUsSR1gZr8Li693MHCSgynMamMdVnmU5h+F6WoIv5qdQHocSqMkz1CQ2XwTne2oxm/zUnEtDXZj64+BgxyuVVMVDV06Jey0lYETcWsQNiAOF+F8CRZVkFOVmpoKqOpDtIJZESRtR5luPwOFjU1RTOPactip2YXFpShYDmBc39MDP0myyBiJc3gRl2ZHIcqe4gAG/ngOE/AylDyVTNVw6zNlOZlC5d+qqevje/vdldwPDh3g4A/4kginaPrIgZJGkYZlTNFoG3YFtrDexNzvzwY3TfJowb1yy+KUzj87YHqOn+VyqYzSPVKfuyMgB/mvg6JNU4A1RXaQY+fUokQ09Pl1SNIvomdWU23AAQ3F+Yt5DHZs8SBWYZfJdRfTDV9prkDZWCknfGSq83yWpu0XR0wNyeOqKkfybYXpnVVTuepzCpSLlHKwkA9WXG93bN66N5V59l9NO8E0OYTKp09ZTxiZD6g3HkRjhzDImjMrmSIDi0tIy29dJxiJOkFXNa1RAp744kUnzsMDvnWZkaevQgcC0LL81OB7rMKzxPoUlNQ19PeJDIjrdZURhsb7q1rX288YXpYY8rMMOXZzXtIB9tA80j3JIAsQthYXvhRVVNRUBvapqcqwAuZG2t3dx8uPPADUkOoNBVKhtYlJTf4k4pjwuLtk55U1SPrf6MaeSOizGeWpWpYukYmQtZwLtcagDzA3GPYO/R3B7P0QhdiWaWV2LNxa1lv8AI49jlybzZaHyi9UFr9TIf4P6nHboravZ5Dbn2R9Wxi5emuZVDaKWkgQnh70h/LAL9Ic3mbQ+ZOG/9qkRS3xA2+OKrpsjA88EfRfaWVNSUcxA4nUoHx4YCq+kMFD/AJ608Pd11al/RQCfljAmjzqvOo084/5lTLdvix29Bi6n6JVDtqmqYIyeOhWdj6m2LR6NfUyT6nwjSy9OaFRcSwufwxpI/wAzpGF0/TxzfqqaMD/mg2+RxBOi+Xw2M8s0p8XCA/D+uGEGW5dTAGKhhB7ymo/9V8VXTYkSfUTYpXpdntWbUaRgnnBRaz8WJx4wdKswH+Jr6tEPJ5ljH8qY0mpyptso492PBybhLk8bW5eWKrHBdkTeSb5M/F0RUnXV5hIW56Fufi39MNKfo9k8FtVLNUnn11SxHwWwwU78mZvXY4mhCSKHvqJ2UAk4LSFUn5CKb2SjJFNl9JTkcGWLf48cFitlY7hDvx03+uBTqWx0s2o2ARb/ABvi4LsOyfC+F9OHgb1JeS8Vcw2D2/dUD8sdaWRCRrYE7m218QSMahcWHPEKieFJtJYEniAcFQjwganyy3rnNru5/iOPatXEk4pV3duzE1rXJ0MfpjlTMtJEXq2FPEeHW9ln8hcHDpMW0EDs/dGLGr6WKnArqiOCJdo53NtJ7u8r5cMZGv6VSkmOgjghX/3ppQzeii4HrfCOSWSpkMlRWl3PF9LMfmBhljb7m1JdjS5r0qekmlpaSmKyKbNJP8iq8x3E/DGXqKyavkM1TO8zfic8PLkPTBcTUtRClHU1Ug07U9Q0YAi/ZbcnQT/LxxdSPl2T1J/WFHU1NbGdkYqIo+4gH3vM7d2OiLSIyiW5P0Zqsx0zTXp6U76yO2/7o/M/PG6oKKmy2nEFJCqJxYndnPex5nGSfp06MQKEC/OSW/0xRJ04rXP2cNIh8QxPzOM1KQnY3cyQ1KBKiCNwPduN18jxHpgCohmpED00jTJwMcw1W8nG49b+eMY/S3OZAdNSiDuSJR9cCSZ9mswIlr5yCeAa23pgekuRtb4PoWXVzPJMeqEcq0sxCdYpJJQqthz3I/O2FntcseV9Rl0kXWooi62ZSdDD3tS/ivfY4T5TURV0LJPUBqmOORo9ThZFa3Z0nmeW2JNSwpJJKiyRzsbtMsjdY37xN7+oOLYumg5PaxMmeSSt0RoMsraHN2zIZmsssm0gkjJ6xTyJ9MP4cxhAKs0jT3KlUYEX47XtyOELVFVCLBVqVHHTaOQDy90/LAMGbQLVOBrWWSsKrE66HsQq8D3W3t3YGbFBUkq3NiyTabbvY0VT0opadjFNSVbjueIAH13wpl6RZYWLJk5je/vo7IfgoGOZtPppX1Ui1KLvoJI9djyxkZapppC0ZeJDb7MSswHxOJ5MEIOiuPLKSs1idJp0j6sdWRYgGopixI7jcWPywpeVyXaO4Um5WJLAeAtwHhfCczytxlf0Y4hqI3Bse+5vhNCH1MYSyoWJMUjEH3mXn54tps8r6IaqTMK6ALuBHUOvf3H8sLva5PvtqF/vjVz8cRM0bAgpYgcr9x78K8YVIH6Q9IK7Mq6M1U8s0lMgjSSRgSACSALAcCTh3muYw5pWJVU3XmE08SA1IQyNpQLc6RbljHZlZ8wk0nZjsDyxoYPtqdHjjCpYhQg2AGw+mJQSUtik3scYIxuYxcc8c0x/h49++JkDgRvitgb2ufhi1Ejn2am2lQfhjvWlPdLL4hsVPEG44p0FCLOR5jApGsJaeQ33v5gHFfXSDjGh8iRivrSTY3J5WxcKWqZdRheNfxSWQfO2FcUMmyHtB/DIv7r48JVZgNZJJt2kB/LFgpFABkqVP7MSFj8TYfXHhHTB1CRyE396R/yAxKWkdWbOh6W5rl2WQUdNURRwwqQo6hSeJPEjfjj2MzS9dWOsNNDJPIfuRIXPyx7EnDHykUUpmmjy/L41CCkiC8bMSwPnfj64IRliQKmgRjgFFh8tsWiKLVcyzkdw0Lf64tApNRIpySDuXlJ38gMNqSEpsqRA9zpsPLE2J2W4Ud1zglXjDf5EIHLVqb6nHWqtF+rWNSB92JQPpjKX2BQIIlO2sFjxsL4Jgo6iobTDSykc3dGVceNZUgEo7IOfax4vJKQJJHkA5EkjDb0CkRno6pSFihEPeBIL+fK2Ox5d2dU00escjKOflfExEBa+kd3LHdSkje9+4XxtzbEkooUUWmBPLSjt9bYvRYIuyJZbfsoqj5k4ouGsB9MXJGxtcbc8EBJTDvZZPVwL/BcWBlv2YVAO1iWP5jHFjHFQ1xyDcfTCvOMxholMUs0cbEbxA6pG9Bw9bYyVm7DWOri64KBTBl4nsi3LicD1udwUDN7RKINrroN2f90AXt48MY9c9qrN7MUp1ItdAC9vPl6YTyEtIzG5Y8WLEk+Z54qsQms0mY9LqmoBio0MKDfXI2t/QcB88Z2RnnlaWRmkkY9p3NyfXHkF2HLErWGm5Pniqil2FbI6mUDYj1xIXvwsRzOIOgewYX+WJIoA7IsO7lg0Cz2qVjcdXbv4nDGmmgqoUo8ykIVBaCqIuYP2SOafMcsAgW5DHiSTa/ywVEFk6qinoZmp6hY1YC40Jsw/EDzBxQYh91ip7xhtQ1kE9OuW5i5FOD/h6gbtTE/VDzHL6CV1HPl1U1POo1AXVh7rr+IeGKR8MR+UAlZ412cP4WvjxmsO3GVHfi65J3Ixzci1zY8hhq8Asr1xtYE78gRY4Lhr6unWyTlk/DJ2x88D2W3Dfvx7bnfDK0K6DTnFUVICQC/EhD/XAlTVz1SGOYo6E30mNbYjp2BF/M44V57euM91uZbdipairhUxpOzxH/TlJb4NfUPjgVpFZyXVoP2mYyJ8bXHrg5owRsdsD++OHkcSlGysZFJuF1XV0/FG2ofEcPXFZYEXU/DFklOocyKAr/jUlT8RihhMGJLLIO9xY/FfzGJO0UVM6HIYjV8fTHhIAp1AHxuMUNOo7ToVUH3gQ6j1G49cWxxSVCaoymj8RcBcJrQ2limvfVWyEfiw8oyopIBbcRjfCKtXRVyLqR7HihuPTGmphRxU8NqdpX0LcyzG17fhW2JRkk22O4toi1RbZnv4NY/XEwJGXUadgv4r6B/1bYn7dJFdYljhuf8ARQL8+PzwKDJVT6IkkmmP3UBdvlc4zyGUC8rCN2qBfmqpqPxG2BZamnibenMzftOQLeQ/rh5R9Dc/rSCaVaVTzqX0n+UXPyw9ov0YU4JkzHMZp2vcpTqIx8Tc/IYjLqEuSscTfBhRnDxghE9nXkYlCfPj88F5dlucZy+qiyuqmv8A6pFk9XbbH1fL+i+TZZZqbLoA44SSL1r377te3phudT+81wOF2xzy6jwVjh8nzii/R1mMtmzCupqZeaQ3mf47KPicaOh6DZJRsrvTPWTLweqfUPRBZfjfGj0kEbket8d1lee/iMRllnLkqscUVwwLBCI4UWKMfcjUKvwGPYs1gWOq/kuPYkUpGSCavueoxekLDcmxI3xFWPDUbeGJmSy20oOYvffnvj0TgJ9Sq8dyOVr2xS8MIZbkhuO3HHGlDWPZHHcXJOILaxtxJ5c8MosDkjpCNZVUnuxIKbDxtYDc/wC+OiMk3YX/ACwQsK6baQDyPAjDdhGUiKRzfSbYvWDQLuNZ5DhfEkuFBVSbGw774V5h0ky+iZo2kM86/wCnCBZfM8Bh6YL8jjq2LC5OnkiMAMLswzygy4lZpi8oH+RFZmHnyX1xkMx6TV9cGRG9mhP+nCTcjuLcT8sJgONgB5YeOPyK5D+v6VV1VqSnAo4TtpiPbPm39LYSX5nn88QGw78TA4XxZRSEbL1I09wxAk3JHxOJKbAm/K3liB23OGoUlfUd7d+O6huPlfEdRxy/EgDfDJAsnqsNjiWsnYYovcb46GtggLATvtwx4OPTyxy+OX8d8GjHdZsSUP8ADvh1luYw1VKuVZqbU/8A9tUW7VO3cb/d/wDB24JLC9+B78euQPev33wGrMnQdmNBU5ZVGmqFAcbq4N1kHeP72wHqPiPG+HeW5hT1lKuUZqW6nYU09xqhbkLnl57cjysszLL6nK6xqeoWx30OBZXHePzHLBjLhmceUDlm8z546SOI3J7sVBizhV7THkNz8Bg6HJM2qRqWjMUQO8lSwiHn2uPwxnNLkyi2CCYjYbeB5YmZFexK7/iQ2OCJaCipTatzeAEcFpUMxPqbD64GOYZRASKfL56lxwarkIU/wr/XEpZ4oosTI3HANuTbU21/Xvxd+rKxwJEhKRkbtIerTz1NbFAzusZQsHVUi2I00sQT57nATgSvrlZpG/EzFsRefwUWLyMfZoAzA1iSuqlmSjjaYgDjc7AeeKYjQTSBI4QFAv1ldPoUnkLIOeBBG8h0QpIz8AsYYk+G2DqbozmlQjGWmipxyeaS1hb8O5wjyTkPoigWTOKhFTStLHGwtohjVbeDW3+eElQsWrrIlWJtydLGwPgScbin6FU0JU1NVI45iJdAPqbn6Yb0uT5dQFWp6OFGH+oV1N8WvhdLYbPm9DkGb5zOq0VDNMzn32ARSf3msMfQaD9HWayaTmVXSUqgW0wgzP8AIhfmcMHu2zG57yb/APjDOgz6SmCxVOuSIbaj7y+vPyxPJGaXwjwcb+I9SdBckgAMqS1bDnUMbfyrYfXD6mpUpIhFTRxRxgWCRIEHwFsWQ1EFVCJoJVlj56Rw8xxBxxnTazsQedtscEpyfc7IxilsSA3sU0g24bXxxnAtb3u7FTOeZ4/s/DES66RcDyGFsNFofSeG/hjnW/XFMEFRWNanhZ14XA29Tww3pujjOAaqYkcxH/XngWjCpqlYytyBc2APE4vhpKyqAZYWVSffk7IPx3xoafLqSh09RAita2rcsb+J3wQFJdrjnYEYVvwYUwZJEFBnYuw4quy3/PHsOXZV7jvj2AGz5KS5AHu7XG17YtRb23IvvYHFkwOt76dFhuDvfmSOAGOBlUna7X+GPXTR5rTIsh2C8/UeXhgqKG12cBe4HligVAjuzEBVBN7iwt3/AN92E1f0tpackU6mql8Gsg825+mCtwNUaTUo24m3Hw/sYR1/SegpNUaOamQH3IT2V824fC+MhXZzmGZFhUS2iP8ApR9lf9/XAIW2wAsOQ4DFI40hHJsa5j0hzDMFKvN1UJ/0oSQD5nicKQnO3gByGJgcL4mMVSFbKwOWJAd1sS0jzx0LbgcPQLOAYsRTcd2OAd+Og7c8FIWyxRxPO+/PFbbniMWDsEqbeYN/mMVNpthgHrjhcY7aw+mK7qDtbEg9h4YNmo6RyxG+k2GJJqnbTEjSNwtGpY/LBydHsylXW8KwR2vrmcKB9cK5pBUWwANfjjzGwvY7DfDP9W5fT7VWbCQ80pY9Q/mO2Ompyylv7PlfWMDtJVvqvv3DYYR5kOsTFUJM5AiDOTwCgn5YZRZNXyKGaFYE5tPIqAfHfE3zyrkIUTQwqBwiQIAPIC+BZpdZHW3cgE6ydRBxN5mOsSCVy6hjb/EZoJP2KWPV6ajt8sMZ87p2oo6M0ZrIYraGrZNRFuHu93DyxnwSGBQcLnwx5WZyERWLDYBQSR6DnibySY6ikNjndaiFYHipUHBaOIJ8xucKqmuYK01RI8nizaifji9MmzSr92BYBYAPUNYb/si5+mDouh8RKvXZhLUEfciURqPXf6DC7sOyMnJM0rF5pCByBOwwZTZXmFWv+FpJnB/1NNlH8RsDjb0uV5dQWNPRxI342XW3hu2DjUMWBLE+LEk4Kx+QajN5d0YrkRvbmoljdChVRqk37mFrH44ZU/RvLaWNYnDVWj70rW494W1/W+GXWI/aJPA8f6440gUm5vy1Af3/AHbFNCBqOxFIEKQRCJBxCAL9BvipiFIFjz4Db1x0udrbk8AdyP64qMkhJA5eF7jng0gNsmzWv32viLE3IOx4Y5e9jte44HlinUAu99vAj5YDMiTMQtzbyGB2a/fbE2IIsOW9zzxUXDe6CW/CNzhBi2nq56OTrIJWjbw4EeI540GX9JI6l1iq7Qu2we/YY9x7sZ2KnkmY6kaNQSDq2P8Avg2npUjAIW7EWLnj/tiGTHGS37lYTlHsb6DJqqoILWhjb7zi3yw1gyKhgKdYHmZyQNYuBYE7ju2+mJ9H6012UU9Qx+0QCN/MDY/DDFkOok+VseZK06Z2J2iOlFXSosALCwtiKjsXvxPPEytuHG2Bqiqjp42Z3Crf1wAFjgXAO22A6iripVu7E3OwG5OFNbnDSqFgvGGNgxPaI5mw/PCCszCKmYtUVBBF27btc39d/oMFKxuw3r85kcNobqktsNQBPrj2MfJmFfmIBpNNPTnVrlk94gcSveBj2G0ryCywhUiklmdVUE3aQgKu3eeHfhHX9K6aC6ZfH17AW6xgVT+rfLGWq66pr5OsqZnmYcNZ2HkOAxTzHfj2FiS7nmOfgJrcwqsxfVVSF7cFAAUeg/3wKBfiNvLHd7f0xKxA44qkI2ex2/Z58e7Hb+GI/HBASBHPHi4GOFr+GOG3hg7gLA/l8cd1eNsQhV6htMEUs7d0SFsMIcizBwS8CU6X3aeQL8sDVQVGwIEd+/G+JOwCm5IFrE92DWpctpE1VWYiRuaU6/Um9sBVWaUSQgUFK4dmuJ5yCVHIAcvPA9VJB9Ns9EryuEiR5G4WRS30weuSZhIpd4FgTmZnC/Ljhe/SXM1ISJ4ol06bRIAdvHA0maiZR15lc23Z2LAeW+FebwMsSHQy7L4bNV5lr33Skj1+l98T9qyqmuabKjMw3ElW+r5cMJI8yprKBcLw7Q/IeWOHMoSD2XO/IWG//jE3kbHUEh3J0gzB1YRyLAnJIY1UDfvwvnnM0t55nkbiC7E+u+Fy1dRUSaaemaU8AEuzX9MMqfI85mYM8cFMCRYykFr+Qub4W2xuxX7qKLE2ubhgbHl+WOOwJ1MbX30m1iePz3w6g6MwqqNWV88tjcpH9kN/Hdj8sM6bLqCiCmClija3+Yy6n87tc4ZRYLRl6eiq6hL01NM+19YWynv3O2GcHRqpdlMtXHFbgEu7X48dgDh8zMfecC3EtufPEhpCFSASNrk8fDBUUCwODJ6GMjrI2nY7/att43AsMGExwI4hiSOMbsE289h6Y8XDKT7wFjvtiCvGzamBABuoDA3/ALBOHSSBbJpKFchdnYEgaTsMSLk8H8P7GB7gW7Q47gDY46rnSTYjbcHe4xgFomD2vvbbniMjrzvYje+/05Yr1MOdwTuAPgcQEpZQVGoHme7kfHBswQTZTcgncnbERIZOCiw7hfA7MQe1wtse/wDu+OhgOIOnvI+BvjACGcP2W2I5+OPNx1Da/C+B9QF2JDA7G48ce1Mq3Jvew248eeMEtLHVpbme/FYJdmAUkjfbljy9vYXI8dse5k7b93PCmJLTK5AY8dyF5HzwbHToltC2uLdnn/XEaRBrBYXF+fLBpVne4vbmTwwrGRSkdwxBAUHliMYK7MVL8yB/f9jFo3jNzxvY3t8sDS1FPSrod1c6QGXiSPH+uEoazedCwYcuq5GISNphuTztufmMPqquipkLSSBV5k4xuUZ7H+oYEpNLtYvKBvYk8/hiNTVTzhtUx02I1BygW2/EY8rJbmzuxpKKHFXnzPEyU6sDewkYWB77f1wpmnkkcmWRmY9x3t+QwpfNqEyqY6rr2kAUaJC6nw8/AC+FM9ZU17iKGyxs2y6yrPv3W24fTGjBhckh7POEUtoFge+255Ann4YXUuSVOY1fXS9qz3CvcqgvfYA7+u2D8p6OSyrHUVTabgFbbG1+Ww57795xrqSmjgjSCBEUb8FAv5nBbrsDuV0mQZcz9e8LtILXDSEgm3Hx7/yx7Den0qjKOWPYmY/MQPmccJsNtz3Xtjx90eeOeGPoDyTyXBuTdj8sSL22JA8cdPH0w0yyGI5eZDGmsW7WkX49+A3QyVixUllNo45G7iF2GCEy2dwDK0MQJ+81z8Be2GCuzPOpYlVksATsBvthS8sjzoruzLr4E3HA4RzYygg9aDLod6qvdyDbRCv57nBEVTlcQb2fK1lYffqGuL8Od8AU4BkUEAgHh64AzKR42QI7KBwCm1sTc2x9KQ9qukFatOyxSpTRqP8ASTh5XwlObddqaQyysDZVc3JHx2wrmkd5SGdmCgWub23xKPcm++3/AHDC2Eulneewa1gSQgB35cef+2K24gA2sTbfht88WoB1kgsLab4qmJEwF9sYx1iBa+kctsF0+VZjVqPZ6SYq332GhSPM22xsOjNLTtlUs5giMwG0hQahw54NdmZJGLEnWBcnxGGSBZmaXojKWBqqtIxa5WJdZHqbD4Ya03R7LadVYwGZuOqZtV/TYfLDiTZttuyMRBsLjY6AcOooFnkIhXRGgiUixVBYfLbEQVsBIACV7VtsRbaG44k3OKCeyvl+WGoVhAcE/eUEcRzOOtIpuvCxufjis7KgHAbAeFjjqAGcEjfWMMY4zbkA6bDa5x1pt1QkAG5XlfkcRquXgpt4bDEdIDPsPfOAYm0hIsApa48vPEGYoC3ZXlv2TfkMdv8Aav4E28LDbA6uzUtyxJ7yf2jgmJq2pmW5uRtc46snaPaC8xY+9bFUgHXjb72Lo+y4A2F1O3fcYBiTsANQINxdze54bnFaygHTov5m9/XHWNmmI5cMDk2nYDYarWGNZi8OALdrSPvAcBxxw7HdrKALd579sVSH/EyryDAW9BityeqBvvbjggCgSU2S4NlUnc/7Y71YaVJBGmobgW4bWOLAB1trC223pia/5uAYmvV9WpZ7ADcadXp3YsdUeQEA+9ue/vxWm5a/eBjshKwAqbdsjbzOCYNjtG/aWwAsq+GK8wzaGjh1Fxa44ce7+7YURO/sDHU1/aXHHl1jYX1m3WgbAAgDu4YWg2Ez5xLMoEHvA3JW9hvwJ/pz54WTI5rSrzE7bSMlxcdw4E7jnidJ2oqkNvZ2AvyGFtAzNmJViStmFidtm2wGFGiyqvgyqW07Bkd1Z9gG1Xsp9L4bVFfJmIT2Lr401C9VdgBa99wbEAE7C24G+MRWgF+H37el8abowxbN4IWJMQJsh90emOXLBfMXxyfY09Fk88sj1FJVTTySe/KyhXUC2wI4XuNgPC5w+yrozSZdHqkp1lmY3u9m39B4Yc0kMUQRY40QGLUQqgXPf54MhA6jVztx9Djz5TZ0pIhFASAZFvYet8XqoUiNVsLDfvx6P3QP2cS+8DzwgwHlzOxq5Wbs9ZYDltj2CpAFgfSLXBJtzOPYxj//2Q==", "cat-tennis": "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", "cat-youth-sports": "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", "fac-aquatics": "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", "fac-civicgym": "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", "fac-fieldhouse": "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", "fac-pinecourts": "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"};
const photoUrlCache = new Map();

function getPhotoUrl(key) {
  if (!key || !TRAILHEAD_PHOTOS_B64[key]) return null;
  if (photoUrlCache.has(key)) return photoUrlCache.get(key);
  const bin = atob(TRAILHEAD_PHOTOS_B64[key]);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  const url = URL.createObjectURL(new Blob([bytes], { type: 'image/jpeg' }));
  photoUrlCache.set(key, url);
  return url;
}

function photoKeyForProgram(p) {
  if (!p) return 'cat-outdoor';
  if (p.card_asset_id === 'badge-lap-swim') return 'cat-lap-swim';
  if (p.card_asset_id === 'badge-swim-l3') return 'cat-aquatics';
  if (p.card_asset_id === 'photo-pickleball') return 'cat-pickleball';
  if (p.card_asset_id === 'photo-tennis') return 'cat-tennis';
  if (p.card_asset_id === 'photo-youth-sports') return 'cat-youth-sports';
  if (p.card_asset_id === 'photo-fitness') return 'cat-fitness';
  if (p.card_asset_id === 'photo-outdoor') return 'cat-outdoor';
  const cat = String(p.category || '').toLowerCase();
  const title = String(p.title || '').toLowerCase();
  if (cat === 'aquatics') return title.includes('lap') ? 'cat-lap-swim' : 'cat-aquatics';
  if (cat === 'racquet_sports') return title.includes('pickle') ? 'cat-pickleball' : 'cat-tennis';
  if (cat === 'youth_sports') return title.includes('basket') ? 'fac-civicgym' : 'cat-youth-sports';
  if (cat === 'fitness') return 'cat-fitness';
  if (cat === 'outdoor') return 'cat-outdoor';
  return p.facility_id && TRAILHEAD_PHOTOS_B64[p.facility_id] ? p.facility_id : 'cat-outdoor';
}

function photoKeyForFacility(facId) {
  return TRAILHEAD_PHOTOS_B64[facId] ? facId : 'fac-pinecourts';
}

const VIRTUAL_NOW_MS = Date.parse('2026-11-18T12:00:00+00:00');
const LOCAL_TZ = 'America/New_York';

function loadFavorites() {
  try {
    const raw = window.localStorage.getItem('trailhead_favorites');
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function toggleFavorite(programId) {
  state.favorites[programId] = !state.favorites[programId];
  try {
    window.localStorage.setItem('trailhead_favorites', JSON.stringify(state.favorites));
  } catch {
    // ignore storage errors in restricted contexts
  }
  render();
}

let csrfToken = '';
const state = {
  tab: 'programs',
  programDetailId: null,
  version: null,
  query: '',
  whenFilter: 'all',
  ageFilter: 'all',
  priceFilter: 'all',
  regFilter: 'open_or_all',
  dateSlotFilter: 'all',
  courtSettingFilter: 'all',
  courtSortBy: 'name',
  sortBy: 'name',
  viewMode: 'list',
  expandedFees: {},
  favorites: loadFavorites(),
  categoryFilter: 'all',
  facilityFilter: 'all',
  sportFilter: 'all',
  openOnly: false,
  hidePastSeasons: true,
  selectedMember: '',
  selectedId: null,
  transferTarget: '',
  rescheduleSlot: '',
  selectedPass: '',
  editMemberRef: null,
  editEmergencyContact: '',
  editPreferredFacility: '',
  programs: [],
  facilities: [],
  credit: 0,
  members: [],
  passes: [],
  passEff: {},
  enrollments: [],
  enrEff: {},
  slots: [],
  bookings: [],
  notice: '',
  noticeError: false,
};

function parseRoute() {
  const rawHash = (window.location.hash || '').replace(/^#/, '');
  if (!rawHash || rawHash.startsWith('access=')) return;
  const clean = rawHash.replace(/^\/+/, '');
  const parts = clean.split('/').filter(Boolean);
  const head = parts[0] || 'programs';
  if (head === 'programs') {
    state.tab = 'programs';
    state.programDetailId = parts[1] || null;
  } else if (head === 'courts') {
    state.tab = 'courts';
    state.programDetailId = null;
  } else if (head === 'enrollments') {
    state.tab = 'enrollments';
    state.programDetailId = null;
  } else if (head === 'household') {
    state.tab = 'household';
    state.programDetailId = null;
  } else if (head === 'credits') {
    state.tab = 'credits';
    state.programDetailId = null;
  }
}

function navigateTo(tab, detailId = null) {
  state.tab = tab;
  state.programDetailId = detailId;
  state.selectedId = detailId || null;
  const targetHash = detailId ? `#/${tab}/${encodeURIComponent(detailId)}` : `#/${tab}`;
  if (window.location.hash !== targetHash) {
    history.pushState(null, '', targetHash);
  }
  render();
}

window.addEventListener('hashchange', () => {
  parseRoute();
  render();
});
window.addEventListener('popstate', () => {
  parseRoute();
  render();
});

const TOKEN_LABELS = {
  aquatics: 'Aquatics',
  youth_sports: 'Youth Sports',
  racquet_sports: 'Racquet Sports',
  fitness: 'Fitness & Wellness',
  outdoor: 'Outdoor & Trails',
  outdoor_skills: 'Outdoor & Trails',
  pickleball: 'Pickleball',
  tennis: 'Tennis',
  basketball: 'Basketball',
  badminton: 'Badminton',
  pickleball_intro: 'Pickleball Intro',
  swim_level_2: 'Swim Level 2',
  swim_level_3: 'Swim Level 3',
  general_liability: 'General Liability',
  aquatics_general: 'Aquatics General',
  aquatics_allergy: 'Aquatics Allergy & Safety',
  youth_sports_concussion: 'Youth Sports Concussion',
  '10_visit_lap_swim': '10-Visit Lap Swim Pass',
  monthly_gym_pass: 'Monthly Gym Pass',
  court_single_visit: 'Single-Visit Court Pass',
  offer_pending: 'Waitlist Offer Pending',
  offer_expired: 'Offer Expired',
  enrolled: 'Enrolled',
  waitlisted: 'Waitlisted',
  withdrawn: 'Withdrawn',
  transferred: 'Transferred',
  declined: 'Declined',
  confirmed: 'Confirmed',
  cancelled: 'Cancelled',
  credited_closure: 'Credited Closure',
  active: 'Active',
  expired: 'Expired',
  depleted: 'Depleted',
  signed: 'Signed',
  missing: 'Not Signed',
};

function labelOf(token) {
  if (!token) return 'None';
  if (TOKEN_LABELS[token]) return TOKEN_LABELS[token];
  return String(token).replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

function money(cents) {
  return `$${(Number(cents || 0) / 100).toFixed(2)}`;
}

function formatDate(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso);
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: LOCAL_TZ });
}

function formatDateTime(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso);
  const datePart = d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric', timeZone: LOCAL_TZ });
  const timePart = d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true, timeZone: LOCAL_TZ });
  return `${datePart} · ${timePart} ET`;
}

function formatTimeRange(startIso, endIso) {
  if (!startIso) return '—';
  const s = new Date(startIso);
  const e = endIso ? new Date(endIso) : null;
  if (Number.isNaN(s.getTime())) return String(startIso);
  const day = s.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric', timeZone: LOCAL_TZ });
  const t1 = s.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true, timeZone: LOCAL_TZ });
  if (!e || Number.isNaN(e.getTime())) return `${day} · ${t1} ET`;
  const t2 = e.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true, timeZone: LOCAL_TZ });
  return `${day} · ${t1}–${t2} ET`;
}

function isProgramPast(p) {
  if (!p) return false;
  if (p.ends_at && Date.parse(p.ends_at) < VIRTUAL_NOW_MS) return true;
  if (p.registration_closes_at && !p.is_drop_in && Date.parse(p.registration_closes_at) < VIRTUAL_NOW_MS) return true;
  return false;
}

function memberName(ref) {
  const m = state.members.find((x) => x.person_ref === ref);
  return m ? m.name : 'Household Member';
}

function facilityName(id, fallbackName = '') {
  if (fallbackName) return fallbackName;
  const f = state.facilities.find((x) => x.id === id);
  return f ? f.name : labelOf(id);
}

function programTitle(id) {
  const p = state.programs.find((x) => x.id === id);
  return p ? p.title : labelOf(id);
}

function formatErrorNotice(label, res) {
  const code = String((res && (res.code || res.status)) || '').toLowerCase();
  if (code === 'duplicate_enrollment') {
    return `${label} could not be completed: this household member is already registered for that program.`;
  }
  if (code === 'eligibility_failed') {
    return `${label} could not be completed: participant does not meet the age range or prerequisite skill for this program.`;
  }
  if (code === 'program_closed') {
    return `${label} could not be completed: registration for this past-season program has closed.`;
  }
  if (code === 'waiver_consent_required') {
    return `${label} could not be completed: a signed waiver is required on file before registering.`;
  }
  if (code === 'insufficient_credit') {
    return `${label} could not be completed: household credit balance is insufficient for this fee.`;
  }
  if (code === 'program_full') {
    return `${label} could not be completed: the target program currently has no open seats.`;
  }
  if (code === 'offer_expired') {
    return `${label} could not be completed: this 24-hour waitlist offer has expired.`;
  }
  if (code === 'cancellation_window_closed') {
    return `${label} could not be completed: the free modification and cancellation window for this reservation has closed.`;
  }
  if (code === 'facility_closed') {
    return `${label} could not be completed: this facility is currently closed for weather.`;
  }
  if (code === 'slot_conflict' || code === 'slot_in_past') {
    return `${label} could not be completed: this court slot is no longer available.`;
  }
  if (code === 'pass_unavailable') {
    return `${label} could not be completed: the selected facility pass is expired or has no remaining visits.`;
  }
  if (code === 'stale_version' || code === 'version_conflict') {
    return 'Records were updated in another session. The portal has been refreshed—please review and try again.';
  }
  return `${label} could not be completed. Please review eligibility and try again.`;
}

function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  let hasValue = false;
  let savedValue;
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'class') node.className = v;
    else if (k === 'value') {
      hasValue = true;
      savedValue = v;
    } else if (k === 'style' && !v) {
      continue;
    } else if (k.startsWith('on') && typeof v === 'function') {
      node.addEventListener(k.slice(2).toLowerCase(), v);
    } else if (v !== null && v !== undefined && v !== false) {
      node.setAttribute(k, v === true ? '' : String(v));
    }
  }
  for (const ch of children.flat()) {
    if (ch === null || ch === undefined || ch === false) continue;
    node.append(typeof ch === 'string' ? document.createTextNode(ch) : ch);
  }
  if (hasValue && savedValue !== undefined && savedValue !== null) {
    node.value = String(savedValue);
  }
  return node;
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
    const nextRoute = hash.get('route');
    const targetHash = nextRoute && nextRoute.startsWith('/') ? `#${nextRoute}` : '#/programs';
    history.replaceState(null, '', targetHash);
    parseRoute();
    return;
  }
  const r = await fetch('/session');
  if (!r.ok) throw new Error('Open the access URL printed by runtime/web/server.cjs');
  csrfToken = (await r.json()).csrf;
  parseRoute();
  if (!window.location.hash) {
    history.replaceState(null, '', `#/${state.tab}`);
  }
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
  const [prgs, hh, enrs, slots, bkgs] = await Promise.all([
    callTool('trailhead-rec.program.search', {}),
    callTool('trailhead-rec.household.get', {}),
    callTool('trailhead-rec.enrollment.list', {}),
    callTool('trailhead-rec.court.search', {}),
    callTool('trailhead-rec.court.list_bookings', {}),
  ]);
  state.programs = prgs.items || [];
  state.facilities = hh.facilities || [];
  state.credit = hh.household_credit_cents || 0;
  state.members = hh.members || [];
  state.passes = hh.passes || [];
  state.passEff = Object.fromEntries((hh.effective_pass_statuses || []).map((p) => [p.id, p.effective_status]));
  state.enrollments = enrs.items || [];
  state.enrEff = Object.fromEntries((enrs.effective_statuses || []).map((e) => [e.id, e.effective_status]));
  state.slots = slots.items || [];
  state.bookings = bkgs.items || [];
  if (!state.selectedMember && state.members.length) {
    state.selectedMember = state.members[0].person_ref;
  }
  render();
}

async function runWrite(label, name, args) {
  state.noticeError = false;
  const res = await callTool(name, {
    ...args,
    expected_version: state.version,
    request_id: reqId('web'),
  });
  if (res.status === 'committed') {
    state.notice = `${label} completed.`;
    state.noticeError = false;
  } else {
    state.notice = formatErrorNotice(label, res);
    state.noticeError = true;
  }
  await refreshAll();
  return res;
}

function activePassesFor(personRef, facilityId) {
  return state.passes.filter(
    (ps) => ps.person_ref === personRef && ps.facility_id === facilityId && (state.passEff[ps.id] || ps.status) === 'active'
  );
}

function matchesQuery(text) {
  const q = state.query.trim().toLowerCase();
  if (!q) return true;
  return String(text || '').toLowerCase().includes(q);
}

const FACILITY_PHOTO_CREDITS = {
  'fac-aquatics': {
    title: 'Riverbend Aquatics Center',
    credit: 'Wikimedia Commons (Public domain)',
    license: 'Public Domain',
  },
  'fac-pinecourts': {
    title: 'Pinecrest Outdoor Courts',
    credit: 'John Phelan, Wikimedia Commons',
    license: 'CC BY 4.0',
  },
  'fac-fieldhouse': {
    title: 'Cedar Ridge Indoor Fieldhouse',
    credit: 'Staff Sgt. Barbara Pendl, U.S. Army (Wikimedia Commons)',
    license: 'Public Domain',
  },
  'fac-civicgym': {
    title: 'Meadowbrook Community Gym',
    credit: 'User:STB-1, Wikimedia Commons',
    license: 'CC BY-SA 3.0',
  },
};

function activityNumber(p) {
  return (p && p.activity_number) ? String(p.activity_number) : '';
}

function to12Hour(hhmm) {
  const m = String(hhmm).match(/^(\d{1,2}):(\d{2})$/);
  if (!m) return hhmm;
  let h = Number(m[1]);
  const mins = m[2];
  const suffix = h >= 12 ? 'PM' : 'AM';
  h = h % 12 || 12;
  return `${h}:${mins} ${suffix}`;
}

function formatSchedule12h(scheduleText) {
  return String(scheduleText || '').replace(/(\d{1,2}:\d{2})\s*[-–]\s*(\d{1,2}:\d{2})/g, (_, a, b) => `${to12Hour(a)} - ${to12Hour(b)}`);
}

function programDateRange(p, sep = ' to ') {
  const startMs = Date.parse(p.starts_at || '');
  const endMs = Date.parse(p.ends_at || '');
  const fmt = (d) => d.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: LOCAL_TZ });
  if (Number.isFinite(startMs) && Number.isFinite(endMs)) {
    return `${fmt(new Date(startMs))}${sep}${fmt(new Date(endMs))}`;
  }
  if (Number.isFinite(startMs)) {
    return fmt(new Date(startMs));
  }
  return p.season || 'Winter 2026-27';
}

function iconSvg(kind, extraClass = '') {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 16 16');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('class', extraClass ? `th-ico ${extraClass}` : 'th-ico');
  const add = (tag, attrs) => {
    const n = document.createElementNS(ns, tag);
    for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
    svg.appendChild(n);
  };
  if (kind === 'pin') {
    add('path', { d: 'M8 14s4.5-4.1 4.5-7.5a4.5 4.5 0 1 0-9 0C3.5 9.9 8 14 8 14z' });
    add('circle', { cx: '8', cy: '6.5', r: '1.6' });
  } else if (kind === 'calendar') {
    add('rect', { x: '2', y: '3', width: '12', height: '11', rx: '1.5' });
    add('path', { d: 'M2 6.5h12M5.5 1.8v2.4M10.5 1.8v2.4' });
  } else if (kind === 'clock') {
    add('circle', { cx: '8', cy: '8', r: '6' });
    add('path', { d: 'M8 4.5V8l2.5 1.5' });
  } else if (kind === 'person') {
    add('circle', { cx: '8', cy: '5.2', r: '2.6' });
    add('path', { d: 'M3 13.5c.6-2.5 2.4-3.8 5-3.8s4.4 1.3 5 3.8' });
  } else if (kind === 'tag') {
    add('path', { d: 'M2.5 8.2V3a.5.5 0 0 1 .5-.5h5.2l5.3 5.3-5.2 5.2-5.8-4.8z' });
    add('circle', { cx: '5.5', cy: '5.5', r: '0.9' });
  } else if (kind === 'cart') {
    add('path', { d: 'M2 3h2l1.4 6.5h7.1l1.2-4.5H5' });
    add('circle', { cx: '6.5', cy: '12.5', r: '1' });
    add('circle', { cx: '11.5', cy: '12.5', r: '1' });
  } else if (kind === 'search') {
    add('circle', { cx: '7', cy: '7', r: '4.5' });
    add('path', { d: 'M10.4 10.4L14 14' });
  } else if (kind === 'list') {
    add('path', { d: 'M3 4.5h10M3 8h10M3 11.5h10' });
  } else if (kind === 'share') {
    add('circle', { cx: '12', cy: '3.5', r: '1.6' });
    add('circle', { cx: '4', cy: '8', r: '1.6' });
    add('circle', { cx: '12', cy: '12.5', r: '1.6' });
    add('path', { d: 'M5.5 7.2l5-2.8M5.5 8.8l5 2.8' });
  } else if (kind === 'info') {
    add('circle', { cx: '8', cy: '8', r: '6.2' });
    add('path', { d: 'M8 7.2v3.6M8 5.2h.01' });
  } else if (kind === 'chevron') {
    add('path', { d: 'M4.5 6.5L8 10l3.5-3.5' });
  }
  return svg;
}

function pillSelect(attrs, active, ...options) {
  return el('span', { class: active ? 'th-pill-wrap th-pill-active' : 'th-pill-wrap' },
    el('select', { ...attrs, class: 'th-pill-select' }, ...options),
    iconSvg('chevron', 'th-pill-chevron')
  );
}

async function copyTextToClipboard(text) {
  if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {}
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.className = 'sr-only';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}

function renderProgramDetail(p) {
  const seatsOpen = Math.max(0, p.capacity - p.enrolled_count);
  const past = isProgramPast(p);
  const chosenMember = state.members.find((m) => m.person_ref === state.selectedMember) || state.members[0];
  const eligiblePasses = chosenMember ? activePassesFor(chosenMember.person_ref, p.facility_id) : [];
  const fac = state.facilities.find((f) => f.id === p.facility_id);
  const isFav = Boolean(state.favorites[p.id]);
  const actNum = activityNumber(p);
  const dateRange = programDateRange(p, ' to ');
  const sched12 = formatSchedule12h(p.schedule_text);
  const ageText = p.max_age >= 99 ? `${p.min_age} yrs +` : `Ages ${p.min_age}-${p.max_age}`;

  const hasBookableSlots = state.slots.some((s) => s.facility_id === p.facility_id);
  const regCloseLabel = p.registration_closes_at ? formatDate(p.registration_closes_at) : formatDate(p.ends_at);
  const regRows = [
    { group: 'Members', opens: formatDate(p.registration_members_at || p.registration_opens_at || p.created_at), closes: regCloseLabel },
    { group: 'Residents', opens: formatDate(p.registration_opens_at || p.created_at), closes: regCloseLabel },
    { group: 'Non-Residents', opens: formatDate(p.registration_nonresident_at || p.registration_opens_at || p.created_at), closes: regCloseLabel },
  ];

  const leftCol = el('section', { class: 'th-detail-main', 'aria-label': 'Activity overview' },
    el('div', { class: 'th-detail-title-row' },
      el('h1', { class: 'th-detail-title' }, p.title),
      el('button', {
        type: 'button',
        class: 'th-fav-btn th-fav-btn-lg',
        'aria-label': isFav ? 'Remove from favorites' : 'Add to favorites',
        'aria-pressed': isFav ? 'true' : 'false',
        onClick: () => toggleFavorite(p.id),
      }, isFav ? '♥' : '♡')
    ),
    el('div', { class: 'th-detail-subbar' },
      el('span', { class: 'th-activity-pill' }, 'Activity'),
      el('span', {}, `${p.season}`),
      el('span', { class: 'th-row-subid' }, `|  #${actNum}`)
    ),
    el('div', { class: 'th-detail-meta-grid' },
      el('div', { class: 'th-detail-meta-item' }, iconSvg('calendar'), el('span', {}, dateRange)),
      el('div', { class: 'th-detail-meta-item' },
        iconSvg('pin'),
        el('button', {
          type: 'button',
          class: 'th-inline-link',
          title: hasBookableSlots ? 'View bookable court slots at this facility' : 'View all activities at this facility',
          onClick: () => {
            state.facilityFilter = p.facility_id;
            navigateTo(hasBookableSlots ? 'courts' : 'programs');
          },
        }, facilityName(p.facility_id, p.facility_name))
      ),
      el('div', { class: 'th-detail-meta-item' }, iconSvg('person'), el('span', {}, ageText)),
      el('div', { class: 'th-detail-meta-item' }, iconSvg('tag'), el('span', {}, labelOf(p.category)))
    ),
    el('article', { class: 'th-detail-section' },
      el('h3', {}, 'Description'),
      el('p', {}, p.description || `${p.title} at ${facilityName(p.facility_id, p.facility_name)}.`)
    ),
    el('div', { class: 'th-detail-section' },
      el('h3', {}, 'Activity meeting dates'),
      el('div', { class: 'th-meeting-box' },
        el('div', { class: 'th-meeting-top' },
          el('span', {}, iconSvg('calendar'), dateRange),
          el('span', {}, iconSvg('clock'), sched12)
        ),
        el('div', { class: 'th-meeting-foot' },
          `100% refund cutoff: ${formatDate(p.full_refund_cutoff_at)} · 50% refund cutoff: ${formatDate(p.partial_refund_cutoff_at)}`
        )
      )
    ),
    el('aside', { class: 'th-detail-section' },
      el('h3', {}, 'More Information'),
      el('div', { class: 'th-kv-grid' },
        el('div', { class: 'th-kv-item' },
          el('span', { class: 'th-kv-label' }, 'Supervisor'),
          el('span', { class: 'th-kv-val' }, p.supervisor || 'Parks & Recreation Staff')
        ),
        el('div', { class: 'th-kv-item' },
          el('span', { class: 'th-kv-label' }, 'Department'),
          el('span', { class: 'th-kv-val' }, p.department || labelOf(p.category))
        ),
        el('div', { class: 'th-kv-item' },
          el('span', { class: 'th-kv-label' }, 'Number of sessions'),
          el('span', { class: 'th-kv-val' }, `${p.num_sessions || 8} sessions`)
        ),
        el('div', { class: 'th-kv-item' },
          el('span', { class: 'th-kv-label' }, 'Enrollment capacity'),
          el('span', { class: 'th-kv-val' }, `${p.enrolled_count} enrolled of ${p.capacity} max (${seatsOpen} opening${seatsOpen === 1 ? '' : 's'})`)
        ),
        el('div', { class: 'th-kv-item' },
          el('span', { class: 'th-kv-label' }, 'Facility address'),
          el('span', { class: 'th-kv-val' }, fac ? fac.address : facilityName(p.facility_id, p.facility_name))
        ),
        p.prerequisite_skill
          ? el('div', { class: 'th-kv-item' },
              el('span', { class: 'th-kv-label' }, 'Prerequisite skill'),
              el('span', { class: 'th-kv-val' }, labelOf(p.prerequisite_skill))
            )
          : null,
        p.required_waiver
          ? el('div', { class: 'th-kv-item' },
              el('span', { class: 'th-kv-label' }, 'Required waiver'),
              el('span', { class: 'th-kv-val' }, labelOf(p.required_waiver))
            )
          : null
      ),
      el('div', { class: 'th-reg-grid', role: 'group', 'aria-label': 'Registration dates' },
        el('div', { class: 'th-reg-row th-reg-head' },
          el('span', {}, 'Registration Dates'),
          el('span', {}, 'Opens'),
          el('span', {}, 'Closes')
        ),
        ...regRows.map((row) =>
          el('div', { class: 'th-reg-row' },
            el('span', {}, row.group),
            el('span', {}, row.opens),
            el('span', {}, row.closes)
          )
        )
      ),
      p.notes
        ? el('div', { class: 'th-notes-box' },
            el('strong', {}, 'Notes'),
            el('div', {}, p.notes)
          )
        : null
    )
  );

  const rightCol = el('aside', { class: 'th-enroll-box', 'aria-label': 'Registration checkout' },
    el('h3', {}, 'View fee details'),
    past
      ? el('div', { class: 'th-status-full' }, 'Season Ended')
      : seatsOpen === 0
        ? el('div', { class: 'th-status-full' }, 'Full')
        : el('div', { class: 'th-price' }, money(p.resident_fee_cents)),
    el('div', { class: 'th-price-sub' }, `Resident ${money(p.resident_fee_cents)} · Non-resident ${money(p.non_resident_fee_cents)}`),
    el('div', { class: 'th-price-sub' }, past ? 'Registration has ended.' : seatsOpen > 0 ? `${seatsOpen} spot(s) open` : 'Waiting List registration is open.'),
    el('div', { class: 'fields' },
      el('label', { class: 'field' },
        el('span', {}, 'Participant'),
        el('select', {
          value: state.selectedMember,
          onChange: (ev) => { state.selectedMember = ev.target.value; render(); },
        },
          ...state.members.map((m) => el('option', { value: m.person_ref }, `${m.name} (Age ${m.age})`))
        )
      ),
      eligiblePasses.length
        ? el('label', { class: 'field' },
            el('span', {}, 'Payment Method'),
            el('select', {
              value: state.selectedPass,
              onChange: (ev) => { state.selectedPass = ev.target.value; },
            },
              el('option', { value: '' }, `Household Credit (${money(state.credit)})`),
              ...eligiblePasses.map((ps) =>
                el('option', { value: ps.id }, `${labelOf(ps.pass_type)} (${ps.remaining_visits} visits left)`)
              )
            )
          )
        : null,
      chosenMember && !past
        ? el('button', {
            type: 'button',
            class: 'primary',
            onClick: () => runWrite(
              `Enroll ${chosenMember.name} in ${p.title}`,
              'trailhead-rec.enrollment.enroll',
              {
                program_id: p.id,
                person_ref: chosenMember.person_ref,
                ...(state.selectedPass && eligiblePasses.some((ps) => ps.id === state.selectedPass) ? { use_pass_id: state.selectedPass } : {}),
              }
            ),
          }, seatsOpen > 0 ? `Enroll ${chosenMember.name}` : `+ Waiting List`)
        : el('div', { class: 'th-price-sub' }, `Season Ended (${p.season})`)
    ),
    el('div', { class: 'th-share-row' },
      el('span', {}, 'Share this activity'),
      el('button', {
        type: 'button',
        class: 'th-fee-link',
        onClick: async () => {
          const shareUrl = `${window.location.origin}${window.location.pathname}#/programs/${p.id}`;
          const copied = await copyTextToClipboard(shareUrl);
          state.notice = copied
            ? `Copied ${shareUrl} to clipboard.`
            : `Activity URL: ${shareUrl}`;
          state.noticeError = false;
          render();
        },
      }, iconSvg('share'), 'Copy link')
    )
  );

  return el('div', {},
    el('div', { class: 'th-breadcrumb' },
      el('button', { type: 'button', onClick: () => navigateTo('programs') }, 'Home'),
      el('span', {}, '>'),
      el('button', { type: 'button', onClick: () => navigateTo('programs') }, 'Activity search'),
      el('span', {}, '>'),
      el('span', {}, 'Activity detail')
    ),
    past
      ? el('div', { class: 'th-detail-banner' }, `Registration for ${p.season} has ended.`)
      : seatsOpen === 0
        ? el('div', { class: 'th-detail-banner' }, "We're sorry, but this Activity is full.")
        : null,
    el('div', { class: 'th-detail-grid' }, leftCol, rightCol)
  );
}

function renderFacilitySvgMap(facilities, items) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 760 220');
  svg.setAttribute('class', 'th-map-svg');
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', 'Exampleton Parks & Recreation facility map');
  const add = (tag, attrs, text) => {
    const n = document.createElementNS(ns, tag);
    for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, String(v));
    if (text) n.textContent = text;
    svg.appendChild(n);
    return n;
  };
  add('rect', { x: 0, y: 0, width: 760, height: 220, fill: '#eef4f8' });
  add('path', { d: 'M0 165 Q 200 130 390 155 T 760 135 L 760 220 L 0 220 Z', fill: '#d6e9f7' });
  add('path', { d: 'M40 35 H 720 M 40 105 H 720 M 190 15 V 205 M 440 15 V 205 M 610 15 V 205', stroke: '#ffffff', 'stroke-width': 6 });
  add('rect', { x: 95, y: 45, width: 80, height: 50, rx: 6, fill: '#d9ecd0' });
  add('rect', { x: 465, y: 40, width: 120, height: 55, rx: 6, fill: '#d9ecd0' });
  const coords = {
    'fac-aquatics': [140, 145],
    'fac-pinecourts': [525, 68],
    'fac-fieldhouse': [315, 72],
    'fac-civicgym': [655, 118],
  };
  facilities.forEach((f, idx) => {
    const [cx, cy] = coords[f.id] || [120 + idx * 170, 90];
    const count = items.filter((p) => p.facility_id === f.id).length;
    const selected = state.facilityFilter === f.id;
    const g = document.createElementNS(ns, 'g');
    g.setAttribute('class', 'th-map-pin-g');
    g.addEventListener('click', () => {
      state.facilityFilter = selected ? 'all' : f.id;
      render();
    });
    const pin = document.createElementNS(ns, 'circle');
    pin.setAttribute('cx', String(cx));
    pin.setAttribute('cy', String(cy));
    pin.setAttribute('r', selected ? '15' : '12');
    pin.setAttribute('fill', selected ? '#7ab317' : '#003c8f');
    pin.setAttribute('stroke', '#ffffff');
    pin.setAttribute('stroke-width', '2.5');
    g.appendChild(pin);
    const num = document.createElementNS(ns, 'text');
    num.setAttribute('x', String(cx));
    num.setAttribute('y', String(cy + 4));
    num.setAttribute('text-anchor', 'middle');
    num.setAttribute('fill', '#ffffff');
    num.setAttribute('font-size', '11');
    num.setAttribute('font-weight', '600');
    num.textContent = String(count);
    g.appendChild(num);
    const lbl = document.createElementNS(ns, 'text');
    lbl.setAttribute('x', String(cx));
    lbl.setAttribute('y', String(cy - 18));
    lbl.setAttribute('text-anchor', 'middle');
    lbl.setAttribute('fill', '#313741');
    lbl.setAttribute('font-size', '11');
    lbl.setAttribute('font-weight', '600');
    lbl.textContent = f.name;
    g.appendChild(lbl);
    svg.appendChild(g);
  });
  return svg;
}

function renderProgramsView() {
  if (state.programDetailId) {
    const found = state.programs.find((p) => p.id === state.programDetailId);
    if (found) return renderProgramDetail(found);
  }

  const seasons = Array.from(new Set(state.programs.map((p) => p.season)));
  let items = state.programs.filter((p) => {
    if (state.whenFilter === 'all' && state.regFilter !== 'include_past' && state.hidePastSeasons && isProgramPast(p)) return false;
    if (state.whenFilter !== 'all' && p.season !== state.whenFilter) return false;
    if (state.categoryFilter !== 'all' && p.category !== state.categoryFilter) return false;
    if (state.facilityFilter !== 'all' && p.facility_id !== state.facilityFilter) return false;
    if (state.ageFilter === 'youth' && p.min_age >= 18) return false;
    if (state.ageFilter === 'adult' && p.max_age < 18) return false;
    if (state.ageFilter === 'senior' && p.max_age < 60) return false;
    if (state.regFilter === 'open_only' && (p.enrolled_count >= p.capacity || isProgramPast(p))) return false;
    if (state.priceFilter === 'under50' && p.resident_fee_cents >= 5000) return false;
    if (state.priceFilter === '50to75' && (p.resident_fee_cents < 5000 || p.resident_fee_cents > 7500)) return false;
    if (state.priceFilter === 'over75' && p.resident_fee_cents <= 7500) return false;
    return matchesQuery(`${activityNumber(p)} #${activityNumber(p)} ${p.id} ${p.title} ${labelOf(p.category)} ${facilityName(p.facility_id)} ${formatSchedule12h(p.schedule_text)} ${p.season}`);
  });

  items = items.slice().sort((a, b) => {
    if (state.sortBy === 'fee') return a.resident_fee_cents - b.resident_fee_cents;
    if (state.sortBy === 'openings') return (b.capacity - b.enrolled_count) - (a.capacity - a.enrolled_count);
    return a.title.localeCompare(b.title);
  });

  const searchBar = el('div', { class: 'th-search-bar', role: 'search' },
    el('div', { class: 'th-search-field' },
      el('label', { for: 'th-when-select' }, 'WHEN'),
      el('select', {
        id: 'th-when-select',
        value: state.whenFilter,
        onChange: (ev) => { state.whenFilter = ev.target.value; render(); },
      },
        el('option', { value: 'all' }, 'Any time'),
        ...seasons.map((s) => el('option', { value: s }, s))
      )
    ),
    el('div', { class: 'th-search-field' },
      el('label', { for: 'th-fac-select' }, 'WHERE'),
      el('select', {
        id: 'th-fac-select',
        value: state.facilityFilter,
        onChange: (ev) => { state.facilityFilter = ev.target.value; render(); },
      },
        el('option', { value: 'all' }, 'Any location'),
        ...state.facilities.map((f) => el('option', { value: f.id }, f.name))
      )
    ),
    el('div', { class: 'th-search-field' },
      el('label', { for: 'th-age-select' }, 'AGE'),
      el('select', {
        id: 'th-age-select',
        value: state.ageFilter,
        onChange: (ev) => { state.ageFilter = ev.target.value; render(); },
      },
        el('option', { value: 'all' }, 'Any age'),
        el('option', { value: 'youth' }, 'Youth (Under 18)'),
        el('option', { value: 'adult' }, 'Adult (18+)'),
        el('option', { value: 'senior' }, 'Senior (60+)')
      )
    ),
    el('div', { class: 'th-search-field' },
      el('label', { for: 'th-kw-input' }, 'ACTIVITY NAME OR NUMBER'),
      el('input', {
        id: 'th-kw-input',
        type: 'search',
        placeholder: 'Search by keywords or #number',
        value: state.query,
        onInput: (ev) => { state.query = ev.target.value; render(); },
      })
    ),
    el('button', {
      type: 'button',
      class: 'th-search-submit',
      'aria-label': 'Search activities',
      onClick: () => render(),
    }, iconSvg('search'))
  );

  const filterPills = el('div', { class: 'th-filter-pills' },
    el('span', { class: 'th-filter-label' }, 'Filters'),
    pillSelect({
      'aria-label': 'Registration status filter',
      value: state.regFilter,
      onChange: (ev) => {
        state.regFilter = ev.target.value;
        state.openOnly = ev.target.value === 'open_only';
        state.hidePastSeasons = ev.target.value !== 'include_past';
        render();
      },
    },
      true,
      el('option', { value: 'open_or_all' }, 'All registrations'),
      el('option', { value: 'open_only' }, 'Open spots only'),
      el('option', { value: 'include_past' }, 'Include past seasons')
    ),
    pillSelect({
      'aria-label': 'Activities category filter',
      value: state.categoryFilter,
      onChange: (ev) => { state.categoryFilter = ev.target.value; render(); },
    },
      state.categoryFilter !== 'all',
      el('option', { value: 'all' }, 'Activities'),
      ...['aquatics', 'racquet_sports', 'youth_sports', 'fitness', 'outdoor_skills'].map((cat) =>
        el('option', { value: cat }, labelOf(cat))
      )
    ),
    pillSelect({
      'aria-label': 'Price filter',
      value: state.priceFilter,
      onChange: (ev) => { state.priceFilter = ev.target.value; render(); },
    },
      state.priceFilter !== 'all',
      el('option', { value: 'all' }, 'Price'),
      el('option', { value: 'under50' }, 'Under $50'),
      el('option', { value: '50to75' }, '$50 – $75'),
      el('option', { value: 'over75' }, 'Over $75')
    )
  );

  const chosenMember = state.members.find((m) => m.person_ref === state.selectedMember) || state.members[0];

  const mapPanel = state.viewMode === 'map'
    ? el('section', { class: 'th-map-panel th-results-indented', 'aria-label': 'Facility locations map view' },
        el('strong', {}, 'Exampleton Facility Map (click a pin to filter)'),
        el('div', { class: 'th-map-svg-wrap' }, renderFacilitySvgMap(state.facilities, items)),
        el('div', { class: 'th-map-grid' },
          ...state.facilities.map((f) => {
            const count = items.filter((p) => p.facility_id === f.id).length;
            return el('div', { class: 'th-map-pin' },
              el('strong', {}, f.name),
              el('div', { class: 'th-row-meta' }, el('span', {}, f.address)),
              el('div', { class: 'th-row-meta' },
                el('span', {}, `${count} matching activit${count === 1 ? 'y' : 'ies'}`),
                el('button', {
                  type: 'button',
                  class: 'th-fee-link',
                  onClick: () => { state.facilityFilter = state.facilityFilter === f.id ? 'all' : f.id; render(); },
                }, state.facilityFilter === f.id ? 'Clear filter' : 'Filter to facility')
              )
            );
          })
        )
      )
    : null;

  const rows = items.length
    ? items.map((p) => {
        const seatsOpen = Math.max(0, p.capacity - p.enrolled_count);
        const past = isProgramPast(p);
        const feeOpen = Boolean(state.expandedFees[p.id]);
        const isFav = Boolean(state.favorites[p.id]);
        const actNum = activityNumber(p);
        const ageText = p.max_age >= 99 ? `${p.min_age} yrs +` : `Ages ${p.min_age}-${p.max_age}`;
        const dateRange = programDateRange(p, ' to ');
        const sched12 = formatSchedule12h(p.schedule_text);
        return el('article', { class: 'th-activenet-row', 'data-program-id': p.id },
          past || seatsOpen === 0
            ? el('div', { class: 'th-row-badges' },
                el('span', { class: past ? 'th-badge th-badge-closed' : 'th-badge th-badge-full' },
                  past ? 'Season Ended' : 'Full'
                )
              )
            : null,
          el('div', { class: 'th-activenet-row-top' },
            el('div', { class: 'th-row-title-wrap' },
              el('button', {
                type: 'button',
                class: 'th-row-title',
                onClick: () => navigateTo('programs', p.id),
              }, p.title),
              el('button', {
                type: 'button',
                class: 'th-info-btn',
                'aria-label': `More info about ${p.title}`,
                title: 'View activity details',
                onClick: () => navigateTo('programs', p.id),
              }, iconSvg('info', 'th-ico-info'))
            ),
            el('button', {
              type: 'button',
              class: 'th-fee-link',
              'aria-expanded': feeOpen ? 'true' : 'false',
              onClick: () => { state.expandedFees[p.id] = !feeOpen; render(); },
            }, feeOpen ? 'Hide fee details' : 'View fee details')
          ),
          el('div', { class: 'th-row-subid' }, `#${actNum} / ${ageText} / Openings ${seatsOpen}`),
          el('div', { class: 'th-row-meta' },
            el('span', {}, iconSvg('pin'), facilityName(p.facility_id, p.facility_name))
          ),
          el('div', { class: 'th-activenet-row-bottom' },
            el('div', { class: 'th-row-meta' },
              el('span', {}, iconSvg('calendar'), dateRange),
              el('span', {}, iconSvg('clock'), sched12)
            ),
            el('button', {
              type: 'button',
              class: 'th-fav-btn',
              'aria-label': isFav ? `Unfavorite ${p.title}` : `Favorite ${p.title}`,
              'aria-pressed': isFav ? 'true' : 'false',
              onClick: () => toggleFavorite(p.id),
            }, isFav ? '♥' : '♡')
          ),
          feeOpen
            ? el('div', { class: 'th-fee-drawer' },
                el('div', {},
                  el('strong', {}, `Resident ${money(p.resident_fee_cents)}`),
                  el('span', {}, ` · Non-resident ${money(p.non_resident_fee_cents)} · 100% refund until ${formatDate(p.full_refund_cutoff_at)}`)
                ),
                el('div', { class: 'actions' },
                  el('button', { type: 'button', onClick: () => navigateTo('programs', p.id) }, 'Activity detail'),
                  !past && chosenMember
                    ? el('button', {
                        type: 'button',
                        class: 'primary',
                        onClick: () => runWrite(
                          `Enroll ${chosenMember.name} in ${p.title}`,
                          'trailhead-rec.enrollment.enroll',
                          { program_id: p.id, person_ref: chosenMember.person_ref }
                        ),
                      }, seatsOpen > 0 ? `Enroll ${chosenMember.name}` : 'Join Waitlist')
                    : null
                )
              )
            : null
        );
      })
    : [el('div', { class: 'th-info-box' }, el('h3', {}, 'No matching activities'), el('p', {}, 'Clear your search or adjust filters to browse available programs.'))];

  return el('div', {},
    el('div', { class: 'th-breadcrumb' }, el('span', {}, 'Home > Activity search')),
    el('h1', { class: 'th-page-title' }, 'Activity search'),
    el('p', { class: 'th-page-intro' }, 'Browse seasonal classes, youth sports, aquatics, fitness, and outdoor programs across Exampleton Parks & Recreation. Select any title for full schedule and registration details.'),
    searchBar,
    filterPills,
    el('div', { class: 'th-results-bar th-results-indented' },
      el('span', {}, `Found ${items.length} matching result(s)`),
      el('div', { class: 'actions' },
        el('label', { for: 'th-sort-select' }, 'Sort by:'),
        el('select', {
          id: 'th-sort-select',
          value: state.sortBy,
          onChange: (ev) => { state.sortBy = ev.target.value; render(); },
        },
          el('option', { value: 'name' }, 'Name'),
          el('option', { value: 'fee' }, 'Fee: Low to High'),
          el('option', { value: 'openings' }, 'Most Openings')
        ),
        el('div', { class: 'th-view-toggle', role: 'group', 'aria-label': 'Results display mode' },
          el('button', {
            type: 'button',
            'aria-pressed': state.viewMode === 'list' ? 'true' : 'false',
            onClick: () => { state.viewMode = 'list'; render(); },
          }, iconSvg('list'), 'List'),
          el('button', {
            type: 'button',
            'aria-pressed': state.viewMode === 'map' ? 'true' : 'false',
            onClick: () => { state.viewMode = 'map'; render(); },
          }, iconSvg('pin'), 'Map')
        )
      )
    ),
    mapPanel,
    el('div', { id: 'records', class: 'th-results-list th-results-indented' }, ...rows)
  );
}

function renderCourtsView() {
  const uniqueDates = Array.from(new Set(state.slots.map((s) => String(s.starts_at || '').slice(0, 10)).filter(Boolean))).sort();
  let openSlots = state.slots.filter((s) => {
    if (state.facilityFilter !== 'all' && s.facility_id !== state.facilityFilter) return false;
    if (state.sportFilter !== 'all' && s.sport !== state.sportFilter) return false;
    if (state.dateSlotFilter !== 'all' && !String(s.starts_at || '').startsWith(state.dateSlotFilter)) return false;
    if (state.courtSettingFilter === 'indoor' && !s.indoor) return false;
    if (state.courtSettingFilter === 'outdoor' && s.indoor) return false;
    return matchesQuery(`${labelOf(s.sport)} ${facilityName(s.facility_id, s.facility_name)} ${formatTimeRange(s.starts_at, s.ends_at)}`);
  });
  openSlots = openSlots.slice().sort((a, b) => {
    if (state.courtSortBy === 'time') return Date.parse(a.starts_at) - Date.parse(b.starts_at);
    if (state.courtSortBy === 'fee') return a.resident_fee_cents - b.resident_fee_cents;
    return facilityName(a.facility_id, a.facility_name).localeCompare(facilityName(b.facility_id, b.facility_name));
  });
  const bookings = state.bookings.filter((b) => {
    if (state.facilityFilter !== 'all' && b.facility_id !== state.facilityFilter) return false;
    return matchesQuery(`${labelOf(b.sport)} ${facilityName(b.facility_id, b.facility_name)} ${memberName(b.person_ref)} ${b.confirmation_code}`);
  });

  const searchBar = el('div', { class: 'th-search-bar', role: 'search' },
    el('div', { class: 'th-search-field' },
      el('label', { for: 'th-court-date' }, 'DATE AND TIME'),
      el('select', {
        id: 'th-court-date',
        value: state.dateSlotFilter,
        onChange: (ev) => { state.dateSlotFilter = ev.target.value; render(); },
      },
        el('option', { value: 'all' }, 'Any date & time'),
        ...uniqueDates.map((d) => el('option', { value: d }, formatDate(`${d}T12:00:00+00:00`)))
      )
    ),
    el('div', { class: 'th-search-field' },
      el('label', { for: 'th-court-fac' }, 'CENTER / FACILITY'),
      el('select', {
        id: 'th-court-fac',
        value: state.facilityFilter,
        onChange: (ev) => { state.facilityFilter = ev.target.value; render(); },
      },
        el('option', { value: 'all' }, 'Any center'),
        ...state.facilities.map((f) => el('option', { value: f.id }, f.name))
      )
    ),
    el('div', { class: 'th-search-field' },
      el('label', { for: 'th-court-kw' }, 'SEARCH BY KEYWORDS'),
      el('input', {
        id: 'th-court-kw',
        type: 'search',
        placeholder: 'Facility, sport, or confirmation code',
        value: state.query,
        onInput: (ev) => { state.query = ev.target.value; render(); },
      })
    ),
    el('button', { type: 'button', class: 'th-search-submit-navy', onClick: () => render() }, 'Search')
  );

  const filterPills = el('div', { class: 'th-filter-pills' },
    el('span', { class: 'th-filter-label' }, 'Filters'),
    pillSelect({
      'aria-label': 'Facility filter',
      value: state.facilityFilter,
      onChange: (ev) => { state.facilityFilter = ev.target.value; render(); },
    },
      state.facilityFilter !== 'all',
      el('option', { value: 'all' }, 'All facilities'),
      ...state.facilities.map((f) => el('option', { value: f.id }, f.name))
    ),
    pillSelect({
      'aria-label': 'Sport filter',
      value: state.sportFilter,
      onChange: (ev) => { state.sportFilter = ev.target.value; render(); },
    },
      state.sportFilter !== 'all',
      el('option', { value: 'all' }, 'All sports'),
      ...['tennis', 'pickleball', 'basketball', 'badminton'].map((sp) => el('option', { value: sp }, labelOf(sp)))
    ),
    pillSelect({
      'aria-label': 'Indoor or outdoor filter',
      value: state.courtSettingFilter,
      onChange: (ev) => { state.courtSettingFilter = ev.target.value; render(); },
    },
      state.courtSettingFilter !== 'all',
      el('option', { value: 'all' }, 'Indoor & outdoor'),
      el('option', { value: 'indoor' }, 'Indoor only'),
      el('option', { value: 'outdoor' }, 'Outdoor only')
    )
  );

  const facStrip = el('div', { class: 'th-fac-strip', 'aria-label': 'Exampleton recreation centers' },
    ...state.facilities.map((f) => {
      const photoUrl = getPhotoUrl(photoKeyForFacility(f.id));
      const selected = state.facilityFilter === f.id;
      return el('button', {
        type: 'button',
        class: 'th-fac-card',
        'aria-pressed': selected ? 'true' : 'false',
        onClick: () => { state.facilityFilter = selected ? 'all' : f.id; render(); },
      },
        photoUrl ? el('img', { src: photoUrl, alt: f.name }) : null,
        el('div', { class: 'th-fac-card-body' },
          el('strong', {}, f.name),
          el('span', {}, `${f.facility_type || (f.indoor ? 'Indoor Facility' : 'Outdoor Courts')} · Cap. ${f.capacity || 40}`)
        )
      );
    })
  );

  const chosenMember = state.members.find((m) => m.person_ref === state.selectedMember) || state.members[0];

  const slotRows = openSlots.map((s) => {
    const eligiblePasses = chosenMember ? activePassesFor(chosenMember.person_ref, s.facility_id) : [];
    const fac = state.facilities.find((f) => f.id === s.facility_id);
    return el('article', { class: 'th-fac-row', 'data-slot-id': s.id },
      el('span', { class: 'th-fac-top-tag' }, 'Facility'),
      el('div', { class: 'th-row-info' },
        el('div', { class: 'th-row-badges' },
          el('span', { class: 'th-badge' }, fac && fac.facility_type ? fac.facility_type : labelOf(s.sport)),
          el('span', { class: 'th-badge' }, s.indoor ? 'Indoor' : 'Outdoor'),
          fac && fac.capacity ? el('span', { class: 'th-badge' }, `Capacity ${fac.capacity}`) : null
        ),
        el('strong', {}, `${facilityName(s.facility_id, s.facility_name)} — ${s.court_name || labelOf(s.sport)}`),
        el('div', { class: 'th-row-meta' },
          el('span', {}, iconSvg('clock'), formatTimeRange(s.starts_at, s.ends_at)),
          fac ? el('span', {}, iconSvg('pin'), fac.address) : null,
          el('span', {}, `Free cancel until ${formatDateTime(s.free_cancel_cutoff_at)}`)
        )
      ),
      el('div', { class: 'th-row-right' },
        el('div', { class: 'th-price' }, money(s.resident_fee_cents)),
        el('div', { class: 'actions' },
          chosenMember
            ? el('button', {
                type: 'button',
                class: 'primary',
                onClick: () => runWrite(`Book ${labelOf(s.sport)} court`, 'trailhead-rec.court.book', {
                  slot_id: s.id,
                  person_ref: chosenMember.person_ref,
                }),
              }, 'Reserve court')
            : null,
          eligiblePasses.length
            ? el('button', {
                type: 'button',
                onClick: () => runWrite(`Book with ${labelOf(eligiblePasses[0].pass_type)}`, 'trailhead-rec.court.book', {
                  slot_id: s.id,
                  person_ref: chosenMember.person_ref,
                  use_pass_id: eligiblePasses[0].id,
                }),
              }, `Use pass (${eligiblePasses[0].remaining_visits})`)
            : null
        )
      )
    );
  });

  const reservationsTable = bookings.length
    ? el('table', { class: 'th-res-table', 'aria-label': 'Household court reservations' },
        el('thead', {},
          el('tr', {},
            el('th', {}, 'Confirmation'),
            el('th', {}, 'Facility & Sport'),
            el('th', {}, 'Participant'),
            el('th', {}, 'Time (ET)'),
            el('th', {}, 'Fee'),
            el('th', {}, 'Status'),
            el('th', {}, 'Action')
          )
        ),
        el('tbody', {},
          ...bookings.map((b) => {
            const isPast = Date.parse(b.starts_at) < VIRTUAL_NOW_MS;
            const displayStatus = isPast && b.status === 'confirmed' ? 'Completed' : labelOf(b.status);
            const canCancel = !isPast && b.status === 'confirmed';
            return el('tr', {},
              el('td', {}, b.confirmation_code),
              el('td', {}, `${facilityName(b.facility_id, b.facility_name)} · ${labelOf(b.sport)}`),
              el('td', {}, memberName(b.person_ref)),
              el('td', {}, formatTimeRange(b.starts_at, b.ends_at)),
              el('td', {}, money(b.fee_paid_cents)),
              el('td', {}, el('span', { class: canCancel ? 'th-badge th-badge-open' : 'th-badge' }, displayStatus)),
              el('td', {},
                canCancel
                  ? el('button', {
                      type: 'button',
                      onClick: () => runWrite('Cancel court booking', 'trailhead-rec.court.cancel', { id: b.id, reason: 'Cancelled in portal' }),
                    }, 'Cancel booking')
                  : el('span', {}, '—')
              )
            );
          })
        )
      )
    : el('div', { class: 'th-info-box' }, el('p', {}, 'No court reservations match your current filter.'));

  return el('div', {},
    el('div', { class: 'th-breadcrumb' }, el('span', {}, 'Home > Reservations & Availability > Resource search')),
    el('h1', { class: 'th-page-title' }, 'Resource search'),
    el('p', { class: 'th-page-intro' }, 'Reserve athletic courts and community facilities across Exampleton Parks & Recreation. All times shown in Eastern Time (ET).'),
    searchBar,
    el('div', { class: 'th-fac-tab-bar' }, el('span', { class: 'th-fac-tab' }, 'Facilities')),
    filterPills,
    facStrip,
    el('div', { class: 'th-results-bar' },
      el('span', {}, `Found ${openSlots.length} matching result(s)`),
      el('div', { class: 'actions' },
        chosenMember ? el('span', {}, `Booking as: ${chosenMember.name}`) : null,
        el('label', { for: 'th-court-sort' }, 'Sort by:'),
        el('select', {
          id: 'th-court-sort',
          value: state.courtSortBy,
          onChange: (ev) => { state.courtSortBy = ev.target.value; render(); },
        },
          el('option', { value: 'name' }, 'Name ascending'),
          el('option', { value: 'time' }, 'Soonest time'),
          el('option', { value: 'fee' }, 'Fee: Low to High')
        )
      )
    ),
    el('div', { id: 'records', class: 'th-results-list' }, ...slotRows),
    el('div', { class: 'th-info-box' },
      el('h3', {}, `Household Court Reservations & History (${bookings.length})`),
      reservationsTable
    )
  );
}

function renderEnrollmentsView() {
  const items = state.enrollments.filter((e) => {
    const eff = state.enrEff[e.id] || e.status;
    return matchesQuery(`${programTitle(e.program_id)} ${memberName(e.person_ref)} ${labelOf(eff)} ${e.confirmation_code}`);
  });
  const activeCount = items.filter((e) => ['enrolled', 'offer_pending', 'waitlisted'].includes(state.enrEff[e.id] || e.status)).length;
  const offerCount = items.filter((e) => (state.enrEff[e.id] || e.status) === 'offer_pending').length;
  const transferCandidates = state.programs.filter((p) => !isProgramPast(p) && p.enrolled_count < p.capacity);

  const kpis = el('div', { class: 'th-acct-kpis' },
    el('div', { class: 'th-kpi-card' }, el('span', {}, 'Active & Waitlisted'), el('strong', {}, String(activeCount))),
    el('div', { class: 'th-kpi-card' }, el('span', {}, 'Pending Offers'), el('strong', {}, String(offerCount))),
    el('div', { class: 'th-kpi-card' }, el('span', {}, 'Household Credit'), el('strong', {}, money(state.credit)))
  );

  const cards = items.length
    ? items.map((e) => {
        const eff = state.enrEff[e.id] || e.status;
        const targets = transferCandidates.filter((p) => p.id !== e.program_id);
        const chosenTarget = (state.selectedId === e.id && state.transferTarget) || (targets[0] ? targets[0].id : '');
        return el('article', { class: 'th-acct-card', 'data-enrollment-id': e.id },
          el('div', { class: 'th-acct-card-head' },
            el('div', {},
              el('div', { class: 'th-row-badges' },
                el('span', { class: eff === 'enrolled' ? 'th-badge th-badge-open' : eff === 'offer_pending' ? 'th-badge th-badge-full' : 'th-badge' }, labelOf(eff)),
                el('span', { class: 'th-badge' }, memberName(e.person_ref)),
                el('span', { class: 'th-badge' }, `Conf #${e.confirmation_code}`)
              ),
              el('button', {
                type: 'button',
                class: 'th-row-title',
                onClick: () => navigateTo('programs', e.program_id),
              }, programTitle(e.program_id))
            ),
            el('div', { class: 'th-row-right' },
              el('div', { class: 'th-price' }, money(e.fee_paid_cents)),
              el('div', { class: 'th-price-sub' }, `Enrolled ${formatDate(e.created_at)}${e.refunded_cents ? ` · Refunded ${money(e.refunded_cents)}` : ''}`)
            )
          ),
          e.offer_expires_at && eff === 'offer_pending'
            ? el('div', { class: 'th-detail-banner' }, `Waitlist offer expires ${formatDateTime(e.offer_expires_at)} — respond to claim this seat.`)
            : null,
          el('div', { class: 'actions' },
            eff === 'offer_pending'
              ? el('button', {
                  type: 'button',
                  class: 'primary',
                  onClick: () => runWrite('Accept waitlist offer', 'trailhead-rec.enrollment.accept_offer', { id: e.id }),
                }, 'Accept waitlist offer')
              : null,
            eff === 'offer_pending'
              ? el('button', {
                  type: 'button',
                  onClick: () => runWrite('Decline offer', 'trailhead-rec.enrollment.decline_offer', { id: e.id, reason: 'Declined in portal' }),
                }, 'Decline offer')
              : null,
            ['enrolled', 'waitlisted'].includes(eff)
              ? el('button', {
                  type: 'button',
                  onClick: () => runWrite('Withdraw enrollment', 'trailhead-rec.enrollment.withdraw', { id: e.id, reason: 'Withdrawn in portal' }),
                }, 'Withdraw')
              : null,
            eff === 'enrolled' && targets.length
              ? el('select', {
                  'aria-label': `Transfer target for ${programTitle(e.program_id)}`,
                  value: chosenTarget,
                  onChange: (ev) => { state.selectedId = e.id; state.transferTarget = ev.target.value; },
                }, ...targets.map((p) => el('option', { value: p.id }, `Transfer to: ${p.title} (${money(p.resident_fee_cents)})`)))
              : null,
            eff === 'enrolled' && targets.length
              ? el('button', {
                  type: 'button',
                  class: 'primary',
                  onClick: () => runWrite('Transfer enrollment', 'trailhead-rec.enrollment.transfer', {
                    id: e.id,
                    target_program_id: (state.selectedId === e.id && state.transferTarget) ? state.transferTarget : targets[0].id,
                  }),
                }, 'Transfer')
              : null
          )
        );
      })
    : [el('div', { class: 'th-info-box' }, el('p', {}, 'No enrollments or waitlist entries found.'))];

  return el('div', {},
    el('div', { class: 'th-breadcrumb' }, el('span', {}, 'Home > My Account > Enrollments & Waitlist')),
    el('h1', { class: 'th-page-title' }, 'Enrollments & Waitlist'),
    kpis,
    el('div', { id: 'records' }, ...cards)
  );
}

function renderHouseholdView() {
  const memberCards = state.members.map((m) => {
    const initials = m.name.split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase();
    const isEditing = state.editMemberRef === m.person_ref;
    return el('article', { class: 'th-acct-card', 'data-member-ref': m.person_ref },
      el('div', { class: 'th-acct-card-head' },
        el('div', { class: 'th-brand-left' },
          el('span', { class: 'th-avatar' }, initials),
          el('div', {},
            el('strong', {}, m.name),
            el('div', { class: 'th-row-meta' },
              el('span', {}, `Age ${m.age}`),
              el('span', {}, m.resident ? 'Resident' : 'Non-resident')
            )
          )
        ),
        el('button', {
          type: 'button',
          onClick: () => { state.selectedMember = m.person_ref; navigateTo('programs'); },
        }, `Browse for ${m.name.split(' ')[0]}`)
      ),
      el('div', { class: 'tags' },
        ...(m.completed_skills || []).map((sk) => el('span', { class: 'th-badge th-badge-open' }, `Skill: ${labelOf(sk)}`)),
        ...(m.waivers || []).map((w) => el('span', { class: 'th-badge' }, `${labelOf(w.waiver_type)}: ${labelOf(w.status)}`))
      ),
      el('div', { class: 'th-row-meta' },
        el('span', {}, `Emergency Contact: ${m.emergency_contact || 'Not set'}`),
        el('span', {}, `Preferred Facility: ${m.preferred_facility_id ? facilityName(m.preferred_facility_id) : 'Any'}`)
      ),
      isEditing
        ? el('div', { class: 'fields' },
            el('label', { class: 'field' },
              el('span', {}, 'Emergency Contact'),
              el('input', {
                type: 'text',
                value: state.editEmergencyContact,
                onInput: (ev) => { state.editEmergencyContact = ev.target.value; },
              })
            ),
            el('label', { class: 'field' },
              el('span', {}, 'Preferred Facility'),
              el('select', {
                value: state.editPreferredFacility,
                onChange: (ev) => { state.editPreferredFacility = ev.target.value; },
              }, ...state.facilities.map((f) => el('option', { value: f.id }, f.name)))
            ),
            el('div', { class: 'actions' },
              el('button', {
                type: 'button',
                class: 'primary',
                onClick: () => runWrite(`Update ${m.name}'s profile`, 'trailhead-rec.household.update_member', {
                  person_ref: m.person_ref,
                  patch: {
                    emergency_contact: state.editEmergencyContact,
                    ...(state.editPreferredFacility ? { preferred_facility_id: state.editPreferredFacility } : {}),
                  },
                }),
              }, 'Save changes'),
              el('button', { type: 'button', onClick: () => { state.editMemberRef = null; render(); } }, 'Cancel')
            )
          )
        : el('div', { class: 'actions' },
            el('button', {
              type: 'button',
              onClick: () => {
                state.editMemberRef = m.person_ref;
                state.editEmergencyContact = m.emergency_contact || '';
                state.editPreferredFacility = m.preferred_facility_id || (state.facilities[0] ? state.facilities[0].id : '');
                render();
              },
            }, 'Edit contact & facility')
          )
    );
  });

  const passCards = state.passes.map((ps) => {
    const eff = state.passEff[ps.id] || ps.status;
    return el('article', { class: 'th-acct-card', 'data-pass-id': ps.id },
      el('div', { class: 'th-row-badges' },
        el('span', { class: eff === 'active' ? 'th-badge th-badge-open' : 'th-badge th-badge-closed' }, labelOf(eff)),
        el('span', { class: 'th-badge' }, `${ps.remaining_visits} visit(s) left`)
      ),
      el('strong', {}, labelOf(ps.pass_type)),
      el('div', { class: 'th-row-meta' },
        el('span', {}, memberName(ps.person_ref)),
        el('span', {}, facilityName(ps.facility_id)),
        el('span', {}, `Expires ${formatDate(ps.expires_at)}`)
      )
    );
  });

  return el('div', {},
    el('div', { class: 'th-breadcrumb' }, el('span', {}, 'Home > My Account > Household & Passes')),
    el('h1', { class: 'th-page-title' }, 'Household & Passes'),
    el('div', { class: 'th-acct-kpis' },
      el('div', { class: 'th-kpi-card' }, el('span', {}, 'Household Members'), el('strong', {}, String(state.members.length))),
      el('div', { class: 'th-kpi-card' }, el('span', {}, 'Active Passes'), el('strong', {}, String(state.passes.filter((p) => (state.passEff[p.id] || p.status) === 'active').length))),
      el('div', { class: 'th-kpi-card' }, el('span', {}, 'Household Credit'), el('strong', {}, money(state.credit)))
    ),
    el('h2', { class: 'section-title' }, 'Family Members'),
    el('div', { id: 'records', class: 'th-member-grid' }, ...memberCards),
    el('h2', { class: 'section-title' }, 'Facility Passes'),
    el('div', { class: 'th-pass-grid' }, ...passCards)
  );
}

function renderCreditsView() {
  return el('div', {},
    el('div', { class: 'th-breadcrumb' },
      el('button', { type: 'button', onClick: () => navigateTo('programs') }, 'Home'),
      el('span', {}, '>'),
      el('span', {}, 'Photo & Data Credits')
    ),
    el('h1', { class: 'th-page-title' }, 'Photo & Data Credits'),
    el('p', { class: 'th-page-intro' }, 'Attribution for facility photographs displayed in Trailhead Parks & Recreation.'),
    el('div', { class: 'th-info-box' },
      el('table', { class: 'th-res-table', 'aria-label': 'Facility photograph credits' },
        el('thead', {},
          el('tr', {},
            el('th', {}, 'Facility'),
            el('th', {}, 'Attribution'),
            el('th', {}, 'License')
          )
        ),
        el('tbody', {},
          ...Object.values(FACILITY_PHOTO_CREDITS).map((c) =>
            el('tr', {},
              el('td', {}, c.title),
              el('td', {}, c.credit),
              el('td', {}, c.license)
            )
          )
        )
      )
    )
  );
}

function render() {
  const root = document.getElementById('app');
  if (!root) return;
  root.textContent = '';

  const navItems = [
    { id: 'programs', label: 'Activities' },
    { id: 'courts', label: 'Reservations & Facilities' },
    { id: 'enrollments', label: 'Enrollments' },
    { id: 'household', label: 'Household & Passes' },
  ];

  const mainWide = state.tab === 'courts';
  let viewNode;
  if (state.tab === 'programs') viewNode = renderProgramsView();
  else if (state.tab === 'courts') viewNode = renderCourtsView();
  else if (state.tab === 'enrollments') viewNode = renderEnrollmentsView();
  else if (state.tab === 'credits') viewNode = renderCreditsView();
  else viewNode = renderHouseholdView();

  root.appendChild(
    el('div', { class: 'app-shell' },
      el('header', { class: mainWide ? 'th-header th-header-wide' : 'th-header' },
        el('div', { class: 'th-header-wrap' },
          el('div', { class: 'th-utility-row' },
            state.members.length
              ? el('select', {
                  'aria-label': 'Active household member',
                  value: state.selectedMember,
                  onChange: (ev) => { state.selectedMember = ev.target.value; render(); },
                },
                  ...state.members.map((m) => el('option', { value: m.person_ref }, `${m.name} (Age ${m.age})`))
                )
              : null,
            el('span', {}, '|'),
            el('button', { type: 'button', class: 'th-utility-link', onClick: () => navigateTo('household') }, 'My Household')
          ),
          el('div', { class: 'th-top-brand' },
            el('div', { class: 'th-brand-left', onClick: () => navigateTo('programs') },
              el('span', { class: 'th-brand-mark', 'aria-hidden': 'true' }, 'T'),
              el('div', {},
                el('div', { class: 'th-brand-name' }, 'Trailhead Parks & Recreation'),
                el('div', { class: 'th-brand-sub' }, 'Exampleton Parks & Recreation')
              )
            )
          ),
          el('div', { class: 'th-nav-bar' },
            el('nav', { class: 'th-nav-links', 'aria-label': 'Primary navigation' },
              ...navItems.map((n) =>
                el('button', {
                  type: 'button',
                  'data-tab': n.id,
                  'aria-current': state.tab === n.id ? 'page' : null,
                  onClick: () => navigateTo(n.id),
                }, n.label)
              )
            ),
            el('button', {
              type: 'button',
              class: 'th-cart-btn',
              onClick: () => navigateTo('enrollments'),
            }, iconSvg('cart', 'th-ico-cart'), 'My Enrollments')
          )
        )
      ),
      el('main', { class: mainWide ? 'th-main th-main-wide' : 'th-main' },
        el('div', {
          id: 'status',
          role: state.noticeError ? 'alert' : 'status',
          'data-error': state.noticeError ? 'true' : 'false',
        }, state.notice || ''),
        viewNode
      ),
      el('footer', { class: 'th-footer' },
        el('div', { class: 'th-footer-inner' },
          el('div', { class: 'th-footer-grid' },
            el('div', { class: 'th-footer-col' },
              el('h4', {}, 'Exampleton Parks & Recreation'),
              el('p', {}, '100 Riverbend Pkwy, Suite 200'),
              el('p', {}, 'Exampleton, MA 02100'),
              el('p', {}, '(555) 010-4400 · Mon–Fri 8:00 AM–5:00 PM')
            ),
            el('div', { class: 'th-footer-col' },
              el('h4', {}, 'Payment Methods'),
              el('p', {}, 'Household Credit Balance'),
              el('p', {}, '10-Visit Aquatics & Gym Passes'),
              el('p', {}, 'Single-Visit Court Passes')
            ),
            el('div', { class: 'th-footer-col' },
              el('h4', {}, 'Questions?'),
              el('p', {}, 'parks-support@exampleton.gov'),
              el('p', {}, '100% refund up to 7 days before start'),
              el('p', {}, 'Weather closures auto-credit household accounts')
            ),
            el('div', { class: 'th-footer-col' },
              el('h4', {}, 'Stay Connected'),
              el('div', {}, el('button', { type: 'button', class: 'th-inline-link', onClick: () => navigateTo('programs') }, 'Seasonal Activity Guide')),
              el('div', {}, el('button', { type: 'button', class: 'th-inline-link', onClick: () => navigateTo('courts') }, 'Court & Facility Availability')),
              el('div', {}, el('button', { type: 'button', class: 'th-inline-link', onClick: () => navigateTo('credits') }, 'Photo & Data Credits'))
            )
          ),
          el('div', { class: 'th-footer-bottom' },
            el('span', {}, '© 2026 Exampleton Parks & Recreation · Trailhead Registration Portal'),
            el('button', { type: 'button', class: 'th-inline-link', onClick: () => navigateTo('credits') }, 'Photo & Data Credits')
          )
        )
      )
    )
  );
}

authenticate()
  .then(() => refreshAll())
  .catch((err) => {
    state.notice = err.message;
    state.noticeError = true;
    render();
  });
