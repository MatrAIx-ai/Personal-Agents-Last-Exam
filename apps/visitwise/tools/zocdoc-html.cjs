'use strict';
// A small, tolerant HTML tree builder and query helpers for the saved Zocdoc pages. Node built-ins only.
//
// Chrome serialises the rendered DOM into the MHTML archive, so the markup is well formed (every element closed,
// attributes quoted); this parser relies on that and stays simple. Script and style contents are kept as raw text
// and never evaluated. The page is untrusted data: it is only read.
//
//   const H = require('./zocdoc-html.cjs');
//   const doc = H.parse(html);
//   H.all(doc, n => H.attr(n, 'data-test') === 'x')   every element matching the predicate, in document order
//   H.first(doc, pred)                                the first match or null
//   H.byTest(doc, 'x') / H.byTestPrefix(doc, 'x-')     elements by their data-test attribute
//   H.text(node)                                      visible text, whitespace collapsed (script/style skipped)
//   H.texts(node)                                     the text runs in order, one per text node, trimmed

const VOID = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'param', 'source', 'track', 'wbr']);
const RAW = new Set(['script', 'style', 'textarea', 'title', 'noscript']);
const NAMED = {amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: '\u00a0', ndash: '\u2013', mdash: '\u2014',
  rsquo: '\u2019', lsquo: '\u2018', rdquo: '\u201d', ldquo: '\u201c', hellip: '\u2026', middot: '\u00b7', bull: '\u2022',
  copy: '\u00a9', reg: '\u00ae', trade: '\u2122', times: '\u00d7', eacute: '\u00e9', ntilde: '\u00f1', deg: '\u00b0'};

function decodeEntities(s) {
  if (s.indexOf('&') < 0) return s;
  return s.replace(/&(#x[0-9a-fA-F]+|#[0-9]+|[a-zA-Z][a-zA-Z0-9]*);/g, (all, e) => {
    if (e[0] === '#') {
      const cp = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return Number.isFinite(cp) && cp > 0 && cp < 0x110000 ? String.fromCodePoint(cp) : all;
    }
    return Object.prototype.hasOwnProperty.call(NAMED, e) ? NAMED[e] : all;
  });
}

function parseAttrs(src) {
  const attrs = {};
  const re = /([^\s"'>\/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
  let m;
  while ((m = re.exec(src))) {
    const name = m[1].toLowerCase();
    if (attrs[name] !== undefined) continue;
    const v = m[2] !== undefined ? m[2] : m[3] !== undefined ? m[3] : m[4] !== undefined ? m[4] : '';
    attrs[name] = decodeEntities(v);
  }
  return attrs;
}

function parse(html) {
  const root = {tag: '#root', attrs: {}, children: [], parent: null};
  let cur = root;
  let i = 0;
  const n = html.length;
  const pushText = t => { if (t) cur.children.push({tag: '#text', text: decodeEntities(t), parent: cur}); };
  while (i < n) {
    const lt = html.indexOf('<', i);
    if (lt < 0) { pushText(html.slice(i)); break; }
    if (lt > i) pushText(html.slice(i, lt));
    if (html.startsWith('<!--', lt)) {
      const e = html.indexOf('-->', lt + 4);
      i = e < 0 ? n : e + 3;
      continue;
    }
    if (html[lt + 1] === '!' || html[lt + 1] === '?') {
      const e = html.indexOf('>', lt);
      i = e < 0 ? n : e + 1;
      continue;
    }
    if (html[lt + 1] === '/') {
      const e = html.indexOf('>', lt);
      const name = html.slice(lt + 2, e < 0 ? n : e).trim().toLowerCase();
      i = e < 0 ? n : e + 1;
      // Close up to the nearest open element of that name; a stray close tag is ignored.
      let p = cur;
      while (p && p.tag !== name) p = p.parent;
      if (p && p.parent) cur = p.parent;
      continue;
    }
    const m = /^<([a-zA-Z][a-zA-Z0-9:-]*)/.exec(html.slice(lt, lt + 64));
    if (!m) { pushText('<'); i = lt + 1; continue; }
    // Find the end of the tag, skipping quoted attribute values.
    let j = lt + m[0].length, q = null;
    for (; j < n; j++) {
      const c = html[j];
      if (q) { if (c === q) q = null; continue; }
      if (c === '"' || c === "'") { q = c; continue; }
      if (c === '>') break;
    }
    const tag = m[1].toLowerCase();
    let inner = html.slice(lt + m[0].length, j);
    const selfClose = /\/\s*$/.test(inner);
    if (selfClose) inner = inner.replace(/\/\s*$/, '');
    const el = {tag, attrs: parseAttrs(inner), children: [], parent: cur};
    cur.children.push(el);
    i = j + 1;
    if (RAW.has(tag)) {
      const close = html.toLowerCase().indexOf('</' + tag, i);
      const end = close < 0 ? n : close;
      el.children.push({tag: '#text', text: tag === 'title' || tag === 'textarea' ? decodeEntities(html.slice(i, end)) : html.slice(i, end), parent: el, raw: true});
      const gt = close < 0 ? n : html.indexOf('>', close);
      i = gt < 0 ? n : gt + 1;
      continue;
    }
    if (!VOID.has(tag) && !selfClose) cur = el;
  }
  return root;
}

function walk(node, fn) {
  const stack = [node];
  while (stack.length) {
    const x = stack.pop();
    if (fn(x) === false) continue;
    if (x.children) for (let k = x.children.length - 1; k >= 0; k--) stack.push(x.children[k]);
  }
}
function all(node, pred) {
  const out = [];
  walk(node, x => { if (x.tag[0] !== '#' && pred(x)) out.push(x); });
  return out;
}
function first(node, pred) {
  let hit = null;
  walk(node, x => { if (hit) return false; if (x.tag[0] !== '#' && pred(x)) { hit = x; return false; } });
  return hit;
}
const attr = (node, name) => (node && node.attrs && node.attrs[name] !== undefined ? node.attrs[name] : null);
const byTest = (node, name) => all(node, x => x.attrs['data-test'] === name);
const firstTest = (node, name) => first(node, x => x.attrs['data-test'] === name);
const byTestPrefix = (node, prefix) => all(node, x => (x.attrs['data-test'] || '').startsWith(prefix));
const HIDDEN = new Set(['script', 'style', 'noscript', 'template', 'svg']);

function texts(node) {
  const out = [];
  walk(node, x => {
    if (HIDDEN.has(x.tag)) return false;
    if (x.tag === '#text') { const t = x.text.replace(/\s+/g, ' ').trim(); if (t) out.push(t); }
  });
  return out;
}
const text = node => (node ? texts(node).join(' ').replace(/\s+([,.;:!?)])/g, '$1').replace(/\(\s+/g, '(').trim() : '');
const closest = (node, pred) => { let p = node; while (p && p.tag !== '#root') { if (pred(p)) return p; p = p.parent; } return null; };

module.exports = {parse, walk, all, first, attr, byTest, firstTest, byTestPrefix, text, texts, closest, decodeEntities};
