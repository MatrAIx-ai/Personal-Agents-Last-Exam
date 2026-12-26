// How wide a page is laid out in its window, for redact-ref-shots.py (Zocdoc's saved pages) and app-shots.py
// (Visitwise's pages). Evaluated in the page as a function; with withSamples true it also names up to 8 of the
// elements counted, by the start of their text, for Visitwise's own pages only.
//
//   page.laid_out      the document's width (scrollWidth); more than the window means the page scrolls sideways
//   beyond_window      elements with text whose right edge passes the window and that no ancestor clips: they make
//                      the page wider than the screen
//   cut                elements with text that straddle the right edge of an ancestor that hides its overflow
//                      (part of the text is cut off), other than an ellipsis the page draws on purpose and a box
//                      that scrolls sideways on its own (a carousel or a chip row)
//   widest_text_right  the right edge of the furthest text outside such a scroller
(withSamples) => {
  const W = innerWidth;
  const docW = Math.max(document.documentElement.scrollWidth, document.body.scrollWidth);
  const samples = [];
  let beyond = 0, cut = 0, widest = 0;
  const shown = el => { for (let e = el; e; e = e.parentElement) { const cs = getComputedStyle(e); if (cs.display === 'none' || cs.visibility === 'hidden' || +cs.opacity === 0) return false; } return true; };
  for (const el of document.body.querySelectorAll('*')) {
    if (el.closest('script, style, noscript, svg')) continue;
    if (![...el.childNodes].some(n => n.nodeType === 3 && n.nodeValue.trim())) continue;
    const r = el.getBoundingClientRect();
    if (r.width < 2 || r.height < 2 || !shown(el)) continue;
    let clipper = null, scroller = false, ellipsis = getComputedStyle(el).textOverflow === 'ellipsis';
    for (let a = el.parentElement; a && a !== document.documentElement; a = a.parentElement) {
      const cs = getComputedStyle(a);
      if (cs.textOverflow === 'ellipsis') ellipsis = true;
      if (/auto|scroll/.test(cs.overflowX) && a.scrollWidth > a.clientWidth + 1) { scroller = true; break; }
      if (/hidden|clip/.test(cs.overflowX) && !clipper) clipper = a;
    }
    if (scroller) continue;
    widest = Math.max(widest, Math.round(r.right));
    const name = () => (el.innerText || el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 40);
    if (!clipper && r.right > W + 1) {
      beyond++;
      if (withSamples && samples.length < 8) samples.push({kind: 'beyond_window', right: Math.round(r.right), text: name()});
      continue;
    }
    if (clipper && !ellipsis) {
      const c = clipper.getBoundingClientRect();
      if (c.width >= 20 && c.height >= 2 && r.top < c.bottom && r.bottom > c.top && r.left < c.right - 1 && r.right > c.right + 1) {
        cut++;
        if (withSamples && samples.length < 8) samples.push({kind: 'cut', right: Math.round(r.right), edge: Math.round(c.right), text: name()});
      }
    }
  }
  const out = {page: {window: W, laid_out: docW, scrolls_sideways: docW > W + 1, height: Math.max(document.documentElement.scrollHeight, document.body.scrollHeight)},
    beyond_window: beyond, cut, widest_text_right: widest};
  if (withSamples) out.samples = samples;
  return out;
}
