(function (root) {
  'use strict';
  const escape = value => String(value ?? '').replace(/[&<>"']/g, character => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[character]));
  const render = papers => '<section aria-label="Papers">' +
    papers.map(paper => '<article><h3>' + escape(paper.title) + '</h3></article>').join('') +
    '</section>';
  if (typeof module === 'object' && module.exports) module.exports = {render};
  else (root.PaleAppViews ||= {}).submissiondesk = {render};
})(globalThis);
