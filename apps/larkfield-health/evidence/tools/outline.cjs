'use strict';
const WIDTH = 3;
const OFFSETS = [-3, 3, 2, 4, 1, 0, 5, 6, 8, 10, 12];

const MEASURE = e => {
  const plain = r => ({ left: r.left, top: r.top, right: r.right, bottom: r.bottom });
  const texts = [];
  const bar = n => { for (let p = n; p; p = p.parentElement) if (['fixed', 'sticky'].includes(getComputedStyle(p).position)) return p; return null; };
  const clipOf = n => {
    const c = { left: 0, top: -Infinity, right: innerWidth, bottom: Infinity };
    for (let p = n; p && p !== document.body && p !== document.documentElement; p = p.parentElement) {
      const s = getComputedStyle(p), r = p.getBoundingClientRect();
      if (s.overflowX !== 'visible') { c.left = Math.max(c.left, r.left); c.right = Math.min(c.right, r.right); }
      if (s.overflowY !== 'visible') { c.top = Math.max(c.top, r.top); c.bottom = Math.min(c.bottom, r.bottom); }
    }
    return c;
  };
  const add = (whole, owner, text) => {
    const c = clipOf(owner), r = { left: Math.max(whole.left, c.left), top: Math.max(whole.top, c.top), right: Math.min(whole.right, c.right), bottom: Math.min(whole.bottom, c.bottom) };
    r.width = r.right - r.left;
    r.height = r.bottom - r.top;
    if (r.width < 2 || r.height < 2 || r.right <= 0 || r.left >= innerWidth || r.bottom <= 0 || r.top >= innerHeight) return;
    const hit = document.elementFromPoint(Math.min(innerWidth - 1, Math.max(0, (r.left + r.right) / 2)), Math.min(innerHeight - 1, Math.max(0, (r.top + r.bottom) / 2)));
    if (hit && (hit.contains(owner) || owner.contains(hit))) texts.push({ ...plain(r), text: text.trim().slice(0, 40) });
  };
  const seen = n => { const over = bar(n); return n.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && (!over || over.contains(e)); };
  const pen = document.createElement('canvas').getContext('2d');
  const ink = (r, owner, text) => {
    pen.font = getComputedStyle(owner).font;
    const m = pen.measureText(text), base = r.top + (r.height - m.fontBoundingBoxAscent - m.fontBoundingBoxDescent) / 2 + m.fontBoundingBoxAscent;
    return { left: r.left, right: r.right, top: base - m.actualBoundingBoxAscent, bottom: base + m.actualBoundingBoxDescent };
  };
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const n = walker.currentNode, owner = n.parentElement;
    if (!n.textContent.trim() || !owner || !seen(owner)) continue;
    const range = document.createRange();
    range.selectNodeContents(n);
    for (const r of range.getClientRects()) add(ink(r, owner, n.textContent.trim()), owner, n.textContent);
  }
  for (const n of document.querySelectorAll('input:not([type=checkbox]):not([type=radio]), textarea, select')) {
    if (!seen(n)) continue;
    const r = n.getBoundingClientRect(), s = getComputedStyle(n), inset = side => parseFloat(s['border' + side + 'Width']) + parseFloat(s['padding' + side]);
    const left = r.left + inset('Left'), top = r.top + inset('Top'), right = r.right - inset('Right'), bottom = r.bottom - inset('Bottom');
    add({ left, top, right, bottom, width: right - left, height: bottom - top }, n, n.value || n.placeholder || n.name || 'field');
  }
  const clip = clipOf(e.parentElement);
  return { box: plain(e.getBoundingClientRect()), texts, clip: { left: clip.left, right: clip.right, top: Number.isFinite(clip.top) ? clip.top : null, bottom: Number.isFinite(clip.bottom) ? clip.bottom : null } };
};

function strips(box, offset) {
  const o = { left: box.left - offset - WIDTH, top: box.top - offset - WIDTH, right: box.right + offset + WIDTH, bottom: box.bottom + offset + WIDTH };
  return [{ ...o, bottom: o.top + WIDTH }, { ...o, top: o.bottom - WIDTH }, { ...o, right: o.left + WIDTH }, { ...o, left: o.right - WIDTH }];
}
const overlap = (a, b) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 0.5 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 0.5;
const covered = (m, offset) => [...new Set(m.texts.filter(t => strips(m.box, offset).some(s => overlap(s, t))).map(t => t.text))];
const fits = (m, offset) => offset < 0 || (m.box.left - offset - WIDTH >= m.clip.left && m.box.right + offset + WIDTH <= m.clip.right && (m.clip.top === null || m.box.top - offset - WIDTH >= m.clip.top) && (m.clip.bottom === null || m.box.bottom + offset + WIDTH <= m.clip.bottom));

function choose(m) {
  const offset = OFFSETS.find(o => fits(m, o) && !covered(m, o).length);
  return offset === undefined ? { offset: OFFSETS[0], covers: covered(m, OFFSETS[0]) } : { offset, covers: [] };
}

async function mark(handle) {
  const chosen = choose(await handle.evaluate(MEASURE));
  await handle.evaluate((e, offset) => { e.dataset.evidenceOutline = e.style.outline || ''; e.style.outline = '3px solid #d9480f'; e.style.outlineOffset = offset + 'px'; }, chosen.offset);
  return chosen;
}
const unmark = handle => handle.evaluate(e => { e.style.outline = e.dataset.evidenceOutline; e.style.outlineOffset = ''; delete e.dataset.evidenceOutline; }).catch(() => {});
const framed = (box, offset) => { const g = offset + WIDTH; return { x: box.x - g, y: box.y - g, width: box.width + 2 * g, height: box.height + 2 * g }; };

module.exports = { WIDTH, OFFSETS, MEASURE, strips, covered, choose, mark, unmark, framed };
