(function (root) {
  'use strict';
  const escape = value => String(value ?? '').replace(/[&<>"']/g, char => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[char]));
  const render = items => '<section aria-label="Published services">' + items.map(item =>
    '<article><h3>' + escape(item.label) + '</h3><p>' +
    escape(new Intl.DateTimeFormat('en-US', {dateStyle: 'medium', timeStyle: 'short'}).format(new Date(item.depart_at))) +
    '</p></article>').join('') + '</section>';
  if (typeof module === 'object' && module.exports) module.exports = { render };
  else (root.PaleAppViews ||= {}).transitwallet = { render };
})(globalThis);
