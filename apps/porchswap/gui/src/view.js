// The reviewer renderer that contribution/gui.json names as renderer_ref: a
// plain, escaped listing of records for hosts that do not run the web page.
// The page people use is index.html with src/app.js.
(function (root, factory) {
  const view = factory();
  if (typeof module === 'object' && module.exports) module.exports = view;
  else { root.PaleAppViews = root.PaleAppViews || {}; root.PaleAppViews.porchswap = view; }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const escape = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  // Porchswap records carry their own ID field: listing_id, offer_id, thread_id, order_id and so on.
  const idOf = item => item.id || item[Object.keys(item).find(key => /_id$/.test(key))] || '';
  function render(items) {
    return '<section aria-label="porchswap records">' + items.map(item =>
      '<article data-record-id="' + escape(idOf(item)) + '"><h3>' + escape(item.title || item.listing_title || item.name || idOf(item)) +
      '</h3><pre>' + escape(JSON.stringify(item, null, 2)) + '</pre></article>').join('') + '</section>';
  }
  return { render };
});
