'use strict';

const notice = 'For the best experience, view this blog post in a browser with JavaScript enabled.';
// Flag whole blocks of sentence-like text, including indented headings.
const proseBlock = /^[A-Z][\p{L}\d\s,'’.!?-]+$/u;

// bodyText needs only element creation, attributes and text children.
function render(bodyText, body) {
  const document = global.document;
  global.document = {
    createElement(tag) {
      return {tag, children: [], setAttribute() {}, append(...children) { this.children.push(...children); }};
    },
    createTextNode: text => text,
  };
  try {
    return bodyText(body);
  } finally {
    if (document) global.document = document;
    else delete global.document;
  }
}

function scan(bodyText, post) {
  const findings = {backslashesOrTex: [], strayBackticks: [], proseCodeBlocks: [], javascriptNotices: []};
  const text = node => typeof node === 'string' ? node : node.children.map(text).join('');
  function visit(node) {
    if (typeof node === 'string') {
      // A quoted Windows path, a waving emoticon and a linker diagnostic contain literal punctuation.
      const prose = node.replaceAll('\\o/', '').replaceAll('\\foo', '').replaceAll("`open64'", '');
      findings.backslashesOrTex.push(...(prose.match(/\\/g) || []));
      findings.strayBackticks.push(...(prose.match(/`/g) || []));
    } else if (node.tag === 'pre') {
      const block = text(node);
      if (proseBlock.test(block) && block.trim().split(/\s+/).length >= 4)
        findings.proseCodeBlocks.push(block);
      if (/\\(?:times|frac|left|right)\b/.test(block)) findings.backslashesOrTex.push(block);
    } else if (node.tag !== 'code') node.children.forEach(visit);
  }
  for (const node of render(bodyText, post.body)) {
    if (text(node).includes(notice)) findings.javascriptNotices.push(notice);
    visit(node);
  }
  return findings;
}

module.exports = {scan, render};
