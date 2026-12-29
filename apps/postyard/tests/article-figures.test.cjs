'use strict';
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const posts = require('../data/real/posts.json');
const credits = require('../gui/web/public/CREDITS.json');
const {figureProblems} = require('./article-figures.cjs');
const root = path.resolve(__dirname, '..');
const inBody = post => (post.figures || []).filter(f => f.placement === 'body');

// Render with attributes kept, so the pictures in the tree can be inspected.
function renderTree(bodyText, body) {
  global.document = {
    createElement: tag => ({tag, attrs: {}, children: [], setAttribute(k, v) { this.attrs[k] = v; },
      append(...children) { this.children.push(...children); }}),
    createTextNode: text => text,
  };
  try { return bodyText(body); } finally { delete global.document; }
}
const textOf = n => typeof n === 'string' ? n : n.children.map(textOf).join('');

test('no shown excerpt points to a missing picture or keeps image markup or diagram source', () => {
  for (const post of posts) assert.deepEqual(figureProblems(post.body, inBody(post)), [], post.source_path);
});

test('the picture check catches dangling references, markup and diagram source', () => {
  const cases = [
    ['Intro.\n\nAs you can see from the screenshot above, it works.', 2],
    ['As you can see in the following diagram, it works.\n\nEnd.', 2],
    ['The before-and-after screenshots below show it.\n\nEnd.', 2],
    ['As seen in the following graph, usage is flat.\n\nEnd.', 2],
  ];
  for (const [body, line] of cases) {
    assert.notDeepEqual(figureProblems(body, []), [], body);
    assert.deepEqual(figureProblems(body, [{line}]), [], body);
  }
  assert.notDeepEqual(figureProblems('See the diagram above.\n\nEnd.', [{line: 2}]), [], 'wrong side');
  for (const body of ['![A chart](chart.png)', '<img src="a.png">', '{{< figure src="a.png" >}}',
    'sequenceDiagram participant Client', '```mermaid\ngraph LR\nA --> B\n```']) {
    assert.notDeepEqual(figureProblems(body, []), [], body);
  }
  assert.deepEqual(figureProblems('We figure out the dependency graph. Use `#![no_std]`.', []), []);
});

test('every picture kept from an article exists locally with credit, licence and source', () => {
  const manifest = new Map(credits.map(e => [e.file, e]));
  const used = new Set();
  let originals = 0;
  for (const post of posts) {
    if (!post.source_figures) {
      assert.equal(post.figures, undefined);
      continue;
    }
    originals++;
    assert.ok(post.figures.length <= post.source_figures);
    for (const f of post.figures) {
      const entry = manifest.get(f.file);
      assert.ok(entry, 'not credited: ' + f.file);
      assert.ok(fs.statSync(path.join(root, f.file)).size > 0, f.file);
      for (const key of ['alt', 'author', 'license', 'license_url', 'source_url', 'original_url']) assert.ok(entry[key], f.file + ' ' + key);
      assert.equal(entry.license, post.license);
      if (f.placement === 'header') {
        assert.match(f.file, /^gui\/web\/public\/covers\//);
        assert.equal(entry.source_url, post.source_url);
        continue;
      }
      assert.equal(f.placement, 'body');
      used.add(f.file);
      assert.equal(entry.source_url, post.source_url);
      assert.equal(entry.source_repository, post.source_repository);
      assert.equal(entry.source_commit, post.source_commit);
      assert.equal(entry.source_path, post.source_path);
      assert.ok(entry.changes && entry.retrieved_at);
      const bytes = fs.readFileSync(path.join(root, f.file));
      assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'), entry.sha256, f.file);
      assert.equal(bytes.toString('latin1', 8, 12), 'WEBP');
      if (entry.kind === 'diagram') {
        assert.equal(entry.rendered_from, 'mermaid');
        assert.ok(entry.diagram_source);
        assert.ok(!post.body.includes(entry.diagram_source.split('\n')[0]));
      } else {
        assert.ok(entry.download_url.startsWith('https://'));
        if (!entry.origin) assert.ok(entry.download_url.includes(entry.file_commit), f.file);
      }
    }
  }
  assert.equal(originals, 96);
  assert.deepEqual(credits.filter(e => e.kind).map(e => e.file).sort(), [...used].sort());
});

test('the article view renders each picture at its place with alt text', async () => {
  const {bodyText} = await import('../gui/web/blog.js');
  const manifest = new Map(credits.map(e => [e.file, e]));
  for (const post of posts) {
    const shown = renderTree(bodyText, post.body).filter(n => n.tag === 'figure');
    assert.deepEqual(shown.map(n => 'gui/web/public' + n.children[0].attrs.src), inBody(post).map(f => f.file), post.source_path);
    inBody(post).forEach((f, i) => {
      assert.equal(shown[i].children[0].attrs.alt, manifest.get(f.file).alt);
      if (f.caption) assert.equal(textOf(shown[i].children[1]), f.caption);
    });
  }
  const around = (source, phrase, side) => {
    const post = posts.find(p => p.source_path.includes(source));
    const tree = renderTree(bodyText, post.body);
    const at = tree.findIndex(n => n.tag !== 'figure' && textOf(n).includes(phrase));
    assert.ok(at >= 0, phrase);
    assert.equal(tree[at + side].tag, 'figure', phrase);
    return tree;
  };
  around('crates-io-development-update-2025/', 'screenshot above', -1);
  around('cloud-controller-manager-chicken-egg-problem', 'following diagram', 1);
  around('inliner.md', 'screenshots below', 1);
  around('psi-metrics-ga', 'following graph', 1);
  around('http-connection-reuse', 'looks something like this', 1);
  around('mixed-version-proxy', 'peer API server that can serve it', 1);
  // Other text that merely quotes the credit gets no pictures.
  const sample = posts.find(p => inBody(p).length);
  assert.equal(renderTree(bodyText, 'Quoted. ' + sample.body).filter(n => n.tag === 'figure').length, 0);
});
