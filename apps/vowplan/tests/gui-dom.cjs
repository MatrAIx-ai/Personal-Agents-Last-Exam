'use strict';
// Just enough DOM to run gui/src/app.js unchanged under node --test: the
// elements, events and selectors that file uses, nothing else. It is not a
// browser (no layout, tab order or styling); see scripts/control-sweep.py
// for that. Two browser rules it does keep: a removed or disabled element
// loses the focus, and `spot` stands in for a place on the screen: the n-th
// button, so when a control goes, the next one takes its place.
const fs = require('node:fs'), path = require('node:path');
class Node {
  constructor(tag, text = '') { Object.assign(this, { tag, text, attrs: {}, children: [],
    parent: null, on: {}, className: '', disabled: false, checked: false }); }
  setAttribute(k, v) { this.attrs[k] = String(v);
    if (k === 'checked' || k === 'disabled') this[k] = true; }
  getAttribute(k) { return this.attrs[k] ?? null; }
  removeAttribute(k) { delete this.attrs[k]; }
  get parentElement() { return this.parent; }
  contains(n) { for (; n; n = n.parent) if (n === this) return true; return false; }
  closest(sel) { const is = matcher(sel); let n = this; while (n && !is(n)) n = n.parent; return n; }
  querySelector(sel) { return this.all(matcher(sel))[0] || null; }
  get value() { if (this.typed !== undefined) return this.typed;
    if (this.tag !== 'select') return this.attrs.value ?? '';
    return (this.children.find(o => 'selected' in o.attrs) || this.children[0]).attrs.value; }
  set value(v) { this.typed = String(v); }
  append(...nodes) { for (const n of nodes) { const c = n instanceof Node ? n : new Node('#text', String(n));
    if (c.parent) c.parent.children.splice(c.parent.children.indexOf(c), 1);
    c.parent = this; this.children.push(c); } }
  replaceChildren(...nodes) { for (const c of this.children) c.parent = null;
    this.children = []; this.append(...nodes); }
  replaceWith(n) { const p = this.parent; p.children[p.children.indexOf(this)] = n;
    n.parent = p; this.parent = null; }
  get isConnected() { return this === document.root || !!this.parent?.isConnected; }
  get textContent() { return this.text + this.children.map(c => c.textContent).join(''); }
  set textContent(t) { this.replaceChildren(t); }
  addEventListener(type, fn) { (this.on[type] ||= []).push(fn); }
  dispatch(type, event = {}) { for (const fn of this.on[type] || []) fn({ preventDefault() {}, ...event }); }
  click(event = {}) { if (this.disabled) return; this.focus(); this.dispatch('click', event); }
  focus() { if (this.isConnected && !this.disabled) document.focused = this; }
  all(test) { return this.children.flatMap(c => [...(test(c) ? [c] : []), ...c.all(test)]); }
}
function matcher(sel) {
  const m = /^#([\w-]+)$/.exec(sel); if (m) return n => n.attrs.id === m[1];
  const a = /^\[([\w-]+)="([^"]*)"\]$/.exec(sel); if (a) return n => n.attrs[a[1]] === a[2];
  const has = /^\[([\w-]+)\]$/.exec(sel); if (has) return n => has[1] in n.attrs;
  if (/^\w+$/.test(sel)) return n => n.tag === sel;
  throw Error('gui-dom: unsupported selector ' + sel);
}
const document = { root: new Node('body'), focused: null,
  get activeElement() { const n = this.focused;
    return n && n.isConnected && !n.disabled ? n : this.root; },
  elementFromPoint: spot => document.querySelectorAll('button')[spot] || null,
  createElement: tag => new Node(tag), createTextNode: t => new Node('#text', t),
  querySelectorAll: sel => document.root.all(matcher(sel)),
  querySelector: sel => document.querySelectorAll(sel)[0] || null };
// The same `el` the host serves at /shared/client.js.
const CLIENT = `export const el=(tag,attrs={},...children)=>{const n=document.createElement(tag);for(const[k,v]of Object.entries(attrs)){if(k==='class')n.className=v;else if(k.startsWith('on'))n.addEventListener(k.slice(2),v);else if(v!==false&&v!=null)n.setAttribute(k,v);}for(const c of children.flat())if(c!=null)n.append(c instanceof Node?c:document.createTextNode(String(c)));return n;};`;
const PICTURES = [{ file: 'a.jpg', attribution: 'Ann — CC0', license: 'CC0', source_url: 'https://example.org/a' }];
const wait = ms => new Promise(r => setTimeout(r, ms));
const settle = () => wait(20);
// Loads the page on a route; `api(name, args)` answers /api/call. It may
// return a promise (a slow answer) or throw (no answer reaches the page).
async function openGui(route, api) {
  const app = new Node('div'); app.setAttribute('id', 'app'); document.root.replaceChildren(app);
  const listeners = {};
  Object.assign(globalThis, { Node, document, location: { hash: '#/' + route, pathname: '/' },
    history: { replaceState() {} }, addEventListener: (t, fn) => { listeners[t] = fn; },
    fetch: async (url, init) => {
      const out = url === '/api/call'
        ? await api(JSON.parse(init.body).name, JSON.parse(init.body).arguments)
        : url === '/pictures/manifest.json' ? { pictures: PICTURES } : { csrf: 'test' };
      return { ok: true, status: 200, json: async () => out };
    } });
  globalThis.crypto ??= require('node:crypto').webcrypto;
  const src = f => fs.readFileSync(path.join(__dirname, '../gui/src', f), 'utf8');
  const url = js => 'data:text/javascript;base64,' + Buffer.from(js).toString('base64');
  // A fresh module per page: the trailing comment makes the URL unique.
  await import(url(src('app.js').replace("'/shared/client.js'", JSON.stringify(url(CLIENT)))
    .replace("'/src/view.js'", JSON.stringify(url(src('view.js')))) + '\n//' + Math.random()));
  await settle();
  const byText = (tag, text, within = document.root) =>
    within.all(n => n.tag === tag && n.textContent === text)[0];
  const field = label => document.root.all(n => n.attrs['aria-label'] === label)[0];
  return { byText, field, settle,
    status: () => document.querySelector('#status').textContent,
    row: (tag, text) => document.root.all(n => n.tag === tag && n.textContent.includes(text)).at(-1),
    type: (label, value, event = 'input') => { const f = field(label); f.value = value; f.dispatch(event); },
    press: async (text, within) => { byText('button', text, within).click(); await settle(); },
    // Two pointer presses on one spot of the screen, `gap` ms apart; `detail`
    // is the click count a browser reports for the second.
    pressTwice: async (text, within, gap, detail = 1) => {
      const spot = document.querySelectorAll('button').indexOf(byText('button', text, within));
      document.elementFromPoint(spot).click({ detail: 1, clientX: spot, clientY: 0 });
      await wait(gap);
      document.elementFromPoint(spot)?.click({ detail, clientX: spot, clientY: 0 });
      await settle();
    },
    focused: () => document.activeElement.textContent || document.activeElement.attrs['aria-label'] || '',
    text: () => document.root.textContent, address: r => { location.hash = '#/' + r; listeners.hashchange(); },
    goto: async r => { location.hash = '#/' + r; listeners.hashchange(); await settle(); } };
}
module.exports = { openGui, wait };
