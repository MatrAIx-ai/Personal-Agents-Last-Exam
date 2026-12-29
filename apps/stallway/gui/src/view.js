(function (root, factory) {
  const view = factory();
  if (typeof module === 'object' && module.exports) module.exports = view; else (root.PaleAppViews = root.PaleAppViews || {}).stallway = view;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  // The plain reviewer view: any Stallway records as headed blocks. Everything from the App is escaped; nothing in it runs.
  const NAMES = {'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}, safe = v => String(v ?? '').replace(/[&<>"']/g, c => NAMES[c]);
  const idOf = r => r.order_id || r.parcel_id || r.return_id || r.claim_id || r.product_id || r.store_id || r.notice_id || r.id;
  const titleOf = r => r.number ? 'Order ' + r.number : r.title || r.name || r.text || idOf(r);
  const render = records => '<section aria-label="Stallway records">' + records.map(r => '<article data-record-id="' + safe(idOf(r)) + '"><h3>' + safe(titleOf(r)) + '</h3><pre>' + safe(JSON.stringify(r, null, 2)) + '</pre></article>').join('') + '</section>';
  return {render};
});
