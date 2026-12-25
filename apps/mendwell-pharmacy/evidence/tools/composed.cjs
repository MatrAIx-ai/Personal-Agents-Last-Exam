'use strict';

function composed() {
  const E = Element.prototype, N = Node.prototype, D = Document.prototype;
  const parentNode = Object.getOwnPropertyDescriptor(N, 'parentNode').get, matches = E.matches;
  const nodes = n => {
    if (n.shadowRoot) return [...n.shadowRoot.childNodes];
    if (n.localName === 'slot' && n.getRootNode() instanceof ShadowRoot) { const given = n.assignedNodes(); if (given.length) return given; }
    return n.nodeType === 1 ? [...n.childNodes] : [];
  };
  const parent = n => {
    if (n.assignedSlot) return n.assignedSlot;
    const p = parentNode.call(n);
    return p instanceof ShadowRoot ? p.host : p && p.nodeType === 1 ? p : null;
  };
  const below = function* (n) { for (const k of nodes(n)) { yield k; yield* below(k); } };
  const all = (n, selector) => [...below(n)].filter(k => k.nodeType === 1 && matches.call(k, selector));
  Object.defineProperty(E, 'children', { configurable: true, get() { return nodes(this).filter(k => k.nodeType === 1); } });
  Object.defineProperty(N, 'parentElement', { configurable: true, get() { return parent(this); } });
  N.contains = function (other) { for (let n = other; n; n = parent(n)) if (n === this) return true; return false; };
  E.closest = function (selector) { for (let n = this; n; n = parent(n)) if (matches.call(n, selector)) return n; return null; };
  E.querySelectorAll = function (selector) { return all(this, selector); };
  D.querySelectorAll = function (selector) { return all(this.documentElement, selector); };
  D.createTreeWalker = function (root) { const texts = [...below(root)].filter(n => n.nodeType === 3); let i = 0; return { nextNode: () => texts[i++] || null }; };
  return [...below(document.documentElement)].filter(n => n.shadowRoot).length;
}

module.exports = { COMPOSED: '(' + composed + ')()' };
