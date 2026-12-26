(function (root) {
  'use strict';
  const escape = value => String(value ?? '').replace(/[&<>"']/g, char => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[char]));
  const render = cases => '<section aria-label="Replacement requests">' + cases.map(entry =>
    '<article><h3>' + escape(entry.label || 'Replacement request') + '</h3><p>' +
    escape(entry.eligible === false ? 'Not eligible' : 'Service request') + '</p></article>').join('') + '</section>';
  if (typeof module === 'object' && module.exports) module.exports = {render};
  else (root.PaleAppViews ||= {}).warrantydesk = {render};
})(globalThis);
