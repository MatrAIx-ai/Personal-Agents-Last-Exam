'use strict';
const assert = require('node:assert/strict');
const test = require('node:test');
const posts = require('../data/real/posts.json');

const assetLabels = /^\s*\[(?:png|svg|jpe?g|gif|webp|pdf)\](?:\s*\[[^\[\]\n]+\])*\s*$/i;
const indented = /^(?: {4}|\t)/;

function scanBody(body, source) {
  const lines = body.split('\n');
  let close;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (close) {
      if (close.test(line)) close = null;
      continue;
    }
    const fence = line.match(/^([ \t]*(?:>[ \t]*)*)(`{3,}|~{3,})/);
    if (fence) {
      close = new RegExp('^' + fence[1] + fence[2][0] + '{' + fence[2].length + ',}\\s*$');
      continue;
    }
    if (line.trim() && indented.test(line) && !lines[i - 1]?.trim() && !/^\s*(?:[-+*]|\d+[.)])\s/.test(line)) {
      const sample = [line];
      while (i + 1 < lines.length && (!lines[i + 1].trim() || indented.test(lines[i + 1]))) {
        sample.push(lines[++i]);
      }
      assert.ok(sample.some(text => text.trim() && !assetLabels.test(text)), source + ': orphan image labels');
      continue;
    }
    assert.doesNotMatch(line, assetLabels, source);
    const prose = line.replace(/(?<![\\`])(`+)(?!`).*?(?<!`)\1(?!`)/g, '');
    assert.doesNotMatch(prose, /\\[#\[\]`]/, source);
  }
}

test('archived prose has no Markdown escapes or orphaned image labels', () => {
  for (const post of posts) scanBody(post.body, post.source_path);
});

test('bodyText renders quotes, nested lists and rules and preserves code', async () => {
  const {bodyText} = await import('../gui/web/blog.js');
  // Only the createElement/append portion of the DOM is needed for this fixture.
  global.document = {createElement(tag) {
    return {tag, children: [], append(...children) { this.children.push(...children); }};
  }};
  const tree = n => typeof n === 'string' ? n : [n.tag, ...n.children.filter(c => c !== '').map(tree)];
  const sample = '> raw\n  - raw\n---\n\\# [PNG] [SVG]';
  try {
    const body = ['> A `quote`', '>', '> Another paragraph', '1. Parent', '',
      '   - First child', '     1. Grandchild', '   - Second child', '2. Sibling', '---',
      '````text', sample, '```', '````', '', '    > indented sample'].join('\n');
    assert.deepEqual(bodyText(body).map(tree), [
      ['blockquote', ['p', 'A ', ['code', 'quote']], ['p', 'Another paragraph']],
      ['ol', ['li', 'Parent', ['ul', ['li', 'First child', ['ol', ['li', 'Grandchild']]],
        ['li', 'Second child']]], ['li', 'Sibling']],
      ['hr'], ['pre', ['code', sample + '\n```']], ['pre', ['code', '> indented sample']],
    ]);
    assert.deepEqual(bodyText("undefined reference to `open64' in `getrandom`").map(tree),
      [['p', "undefined reference to `open64' in ", ['code', 'getrandom']]]);
  } finally {
    delete global.document;
  }
});
