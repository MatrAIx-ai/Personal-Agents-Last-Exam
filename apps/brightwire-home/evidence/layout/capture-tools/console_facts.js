/* console_facts.js
 *
 * Paste this whole file into the DevTools console on each live SmartThings
 * page. It runs the layout skill's FACTS function (version 9, copied from
 * layout_facts.py), masks device and location UUIDs in the URL, and
 * downloads st-<page>.json through a blob link into the browser's download folder.
 * (Chrome's "Ask where to save each file before downloading" must be off.)
 * The JSON is also copied to the clipboard as a fallback.
 *
 * Target viewport: 1920 x 1072 CSS pixels, devicePixelRatio 1.
 * That is the size recorded on 2026-12-05 (reference.json stores the width
 * as `viewport: 1920`; five of the six pages have scroll_h 1072, so the
 * window height was 1072) and the size Playwright uses for Brightwire.
 * Layout scores are in absolute pixels, not fractions of the window, and
 * some structure tests use 60% of innerHeight, so both sides need this size.
 *
 * Do not use the device toolbar. On this box it cannot hold 1920 x 1072:
 * at 100% zoom it reported inner 1880 x 985 and devicePixelRatio 2, and at
 * 75% zoom the width became 1920 but the height followed the window
 * (1313) and ignored the height field. Turn the toolbar off (Ctrl+Shift+M
 * or the phone/tablet icon) and leave DevTools undocked.
 *
 * The X screen on DISPLAY=:10 is 1920 x 1200, with a 41 px panel at the
 * bottom, so the work area is 1920 x 1159. That is large enough for a
 * normal Chrome window with inner size 1920 x 1072. (The earlier 1280 x 800
 * figure was the assumed display; the screen is larger, which is why the
 * existing screenshots could already be 1920 px wide.)
 *
 * Before the first download, read the size line this file prints. If the inner size is not 1920 x 1072 at dpr 1,
 * resize the Chrome window with the window manager, then paste this file again. A difference of
 * 2 px is accepted; 1880 x 985 is not.
 *
 * Page names come from the URL:
 *   home      /location/<id>
 *   rooms     /location/<id>/rooms
 *   devices   /advanced/devices
 *   device    /location/<id>/rooms/device/<id>   (Living lamp dialog open)
 *   activity  /advanced/locations/<id>
 *   scenes    /location/<id>/installedapps
 */
(() => {
  const EXPECT_W = 1920;
  const EXPECT_H = 1072;
  const TOL = 2;

  const FACTS = () => {
  // Measure from the top, whatever a click scrolled to; positions below are page coordinates.
  window.scrollTo({top: 0, left: 0, behavior: 'instant'});
  const W = innerWidth, H = innerHeight, LIMIT = 2400;
  const px = v => Math.round(parseFloat(v) || 0);
  // Opacity is composited through ancestors but is not inherited in computed style.
  // Cache the product so transparent app shells do not leave their children measurable.
  const opacities = new WeakMap();
  const opacity = n => {
    if (!n) return 1;
    if (!opacities.has(n)) opacities.set(n, +getComputedStyle(n).opacity * opacity(n.parentElement));
    return opacities.get(n);
  };
  const vis = n => {
    const r = n.getBoundingClientRect();
    const s = getComputedStyle(n);
    return r.width > 1 && r.height > 1 && s.visibility !== 'hidden' && s.display !== 'none' && opacity(n) > 0.05;
  };
  const top = r => r.top + scrollY;
  const mid = arr => arr.slice().sort((x, y) => x - y)[Math.floor(arr.length / 2)];
  // The blocks laid out inside an element: its children, with a display: contents wrapper replaced by what it holds.
  const kidsOf = p => {
    const out = [];
    for (const k of p.children) {
      if (getComputedStyle(k).display === 'contents') out.push(...kidsOf(k));
      else out.push(k);
    }
    return out;
  };
  // A block's kind: its tag and first class. The items of one list or grid share it; a page's sections do not.
  const kind = n => n.tagName + '.' + (String(typeof n.className === 'string' ? n.className
    : (n.className && n.className.baseVal) || '').trim().split(/\s+/)[0] || '');
  const alpha = c => {
    const n = (c || '').match(/[\d.]+/g);
    return !n || n.length < 3 ? 0 : n.length > 3 ? +n[3] : 1;
  };
  // The boxes that show: visible, not cut away by an ancestor's overflow: hidden (a carousel's other slides), and
  // outside the site footer, which repeats on every page of a site. Content in a scrolling container counts.
  const boxes = new Map(), childClip = new Map(), INF = {l: -1e9, t: -1e9, r: 1e9, b: 1e9};
  for (const n of document.body.querySelectorAll('*')) {
    const clip = childClip.get(n.parentElement) || INF;
    const r = n.getBoundingClientRect(), s = getComputedStyle(n);
    let c = clip;
    if (r.width > 0 && r.height > 0 && s.display !== 'contents') {
      if (/hidden|clip/.test(s.overflowX)) {
        c = Object.assign({}, c, {l: Math.max(c.l, r.left), r: Math.min(c.r, r.right)});
      }
      if (/hidden|clip/.test(s.overflowY)) {
        c = Object.assign({}, c, {t: Math.max(c.t, top(r)), b: Math.min(c.b, top(r) + r.height)});
      }
    }
    childClip.set(n, c);
    const inside = r.right > clip.l + 1 && r.left < clip.r - 1 && top(r) + r.height > clip.t + 1 && top(r) < clip.b - 1;
    if (inside && vis(n) && !n.closest('footer, [role=contentinfo]')) boxes.set(n, r);
  }

  // The page colour is what shows behind the content: the deepest opaque background among the root element, the
  // body and the in-flow wrappers that fill the page below it (an app shell, say). A page that paints none shows the
  // browser's white canvas.
  let pageBg = 'rgb(255, 255, 255)';
  for (const c of [getComputedStyle(document.documentElement).backgroundColor,
                   getComputedStyle(document.body).backgroundColor]) {
    if (alpha(c) > 0) pageBg = c;
  }
  for (let n = document.body; n; ) {
    const fill = [...n.children].filter(k => {
      const r = k.getBoundingClientRect(), s = getComputedStyle(k);
      return vis(k) && s.position !== 'fixed' && s.position !== 'absolute'
        && r.width >= W * 0.98 && r.height >= H * 0.98;
    });
    if (fill.length !== 1) break;
    n = fill[0];
    const c = getComputedStyle(n).backgroundColor;
    if (alpha(c) >= 0.95) pageBg = c;
  }

  // A box stands apart from the page when it is fixed or sticky, casts a shadow, has its own background, or has a
  // border on the given edge.
  const apart = (s, edge) => s.position === 'fixed' || s.position === 'sticky' || (s.boxShadow || 'none') !== 'none'
    || (alpha(s.backgroundColor) > 0.5 && s.backgroundColor !== pageBg)
    || (parseFloat(s[edge + 'Width']) > 0 && s[edge + 'Style'] !== 'none' && alpha(s[edge + 'Color']) > 0);

  // Top bar: the band of bars across the top of the page (a header, a navigation bar, a strip above them). A bar
  // spans the page, is 24-220 px tall, and is a header or navigation element or stands apart from the page.
  const bars = [];
  for (const [n, r] of boxes) {
    if (top(r) > 300 || r.width < W * 0.85 || r.height < 24 || r.height > 220) continue;
    const s = getComputedStyle(n);
    const named = n.tagName === 'HEADER' || n.tagName === 'NAV'
      || ['banner', 'navigation'].includes(n.getAttribute('role'));
    if (named || apart(s, 'borderBottom')) bars.push({t: top(r), b: top(r) + r.height, bg: s.backgroundColor});
  }
  bars.sort((x, y) => x.t - y.t);
  let topH = 0, topBg = null;
  for (const bar of bars) {
    if (bar.t > topH + 2) continue;
    topH = Math.max(topH, bar.b);
    if (!topBg && alpha(bar.bg) > 0.5) topBg = bar.bg;
  }
  topH = Math.round(Math.min(topH, 300));

  // Side rail: a column on the left or right edge of the page from the top bar down, 120 px to 40% of the page wide
  // and at least 70% of the window tall, that is a navigation or aside element or stands apart. A rail on the right
  // is given as a negative width.
  let side = 0, sideEl = null;
  for (const [n, r] of boxes) {
    const left = r.left <= 2, right = r.right >= W - 2;
    if (left === right || r.width < 120 || r.width > W * 0.4 || r.height < H * 0.7 || top(r) > topH + 4) continue;
    const s = getComputedStyle(n);
    const named = ['NAV', 'ASIDE'].includes(n.tagName)
      || ['navigation', 'complementary'].includes(n.getAttribute('role'));
    if (!(named || apart(s, left ? 'borderRight' : 'borderLeft'))) continue;
    if (r.width > Math.abs(side)) { side = Math.round(left ? r.width : -r.width); sideEl = n; }
  }
  const inRail = n => !!sideEl && (sideEl === n || sideEl.contains(n));
  const mainL = side > 0 ? side : 0, mainR = side < 0 ? W + side : W, mainW = mainR - mainL;
  const inMain = r => r.left >= mainL - 4 && r.right <= mainR + 4;

  // The page's text, where it is drawn: the box of every visible piece of text outside the footer and the side rail.
  // Boxes of the text itself, not of its elements, so a link with an icon or a cell with a badge counts as text.
  const texts = [];
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  for (let t = walker.nextNode(); t; t = walker.nextNode()) {
    const el = t.parentElement;
    if (!t.textContent.trim() || !el || !boxes.has(el) || inRail(el)) continue;
    range.selectNodeContents(t);
    const r = range.getBoundingClientRect();
    if (r.width < 8 || r.height < 4 || top(r) > LIMIT) continue;
    if (r.left < -4 || r.right > W + 4) continue;   // off-canvas menus and carousel overhang
    texts.push({r, el});
  }

  // The content column: where the main area's text starts, from the main area's left edge, and how wide it runs
  // (the 5th and 95th percentile of the text's left and right edges), below the top bar and in the first 2400 px.
  const leaves = texts.filter(({r}) => !topH || top(r) >= topH - 2).map(({r}) => r);
  let content = null;
  if (leaves.length >= 12) {
    const q = (arr, f) => arr.sort((x, y) => x - y)[Math.floor((arr.length - 1) * f)];
    const x0 = q(leaves.map(r => r.left), 0.05), x1 = q(leaves.map(r => r.right), 0.95);
    content = {x: Math.round(x0 - mainL), w: Math.round(x1 - x0)};
  }

  // Columns: the largest row of 2 to 4 blocks side by side in the main area, each at least 15% of it wide and 25%
  // of the window tall, the tallest at least 60% of it, together filling at least 60% of their container, which
  // spans at least 40% of the main area. A shorter band, such as a picture beside a paragraph, is not a column
  // layout, and three or more blocks of one kind or one width are a card grid. Without such a row the main area is
  // one column.
  let cols = 1, colW = content ? content.w : 0, colArea = 0;
  for (const [p, pr] of boxes) {
    if (pr.width < mainW * 0.4) continue;
    const kids = kidsOf(p).filter(k => boxes.has(k) && !inRail(k) && !(sideEl && k.contains(sideEl)))
      .map(k => [k, boxes.get(k)])
      .filter(([k, r]) => r.width >= mainW * 0.15 && r.height >= H * 0.25 && top(r) < LIMIT && inMain(r))
      .sort((x, y) => x[1].left - y[1].left);
    if (kids.length < 2) continue;
    const row = [kids[0]];
    for (const kr of kids.slice(1)) {
      const last = row[row.length - 1][1], r = kr[1];
      const shared = Math.min(last.bottom, r.bottom) - Math.max(last.top, r.top);
      if (r.left >= last.right - 2 && shared >= 0.5 * Math.min(last.height, r.height)) row.push(kr);
    }
    if (row.length < 2 || row.length > 4 || Math.max(...row.map(([k, r]) => r.height)) < H * 0.6) continue;
    const ws = row.map(([k, r]) => r.width);
    if (ws.reduce((a, w) => a + w, 0) < pr.width * 0.6) continue;
    if (row.length >= 3 && (new Set(row.map(([k]) => kind(k))).size === 1
        || Math.max(...ws) - Math.min(...ws) <= Math.max(4, Math.max(...ws) * 0.06))) continue;
    const area = row.reduce((a, [k, r]) => a + r.width * r.height, 0);
    if (area > colArea) { colArea = area; cols = row.length; colW = Math.round(Math.max(...ws)); }
  }

  // Repeated blocks, in two kinds kept apart on purpose: a grid of cards (150-520 px wide, at least 80 px tall) and
  // a list of rows (wider than 520 px, 24 px to 60% of the window tall, one under another in a single column; a
  // taller block is a section of the page, not a row). Either is the largest
  // set of at least three siblings of one kind and one width in the main area and the first 2400 px; their heights
  // may differ, as a list's items do with their content, and the median counts.
  const group = (fits, stacked) => {
    let best = null;
    for (const p of boxes.keys()) {
      if (inRail(p)) continue;
      const kinds = new Map();
      for (const k of kidsOf(p)) {
        const r = boxes.get(k);
        if (!r || !fits(r) || top(r) >= LIMIT || !inMain(r)) continue;
        kinds.set(kind(k), (kinds.get(kind(k)) || []).concat([[k, r]]));
      }
      for (const set of kinds.values()) {
        if (set.length < 3) continue;
        const w = mid(set.map(([k, r]) => r.width));
        let same = set.filter(([k, r]) => Math.abs(r.width - w) <= Math.max(4, w * 0.06));
        if (stacked && same.length) {
          // one under another in a single column: blocks of one kind side by side are a grid, not a list
          if (new Set(same.map(([k, r]) => Math.round(r.left / 8))).size > 1) continue;
          same = same.slice().sort((a, b) => a[1].top - b[1].top);
          same = same.filter(([k, r], i) => i === 0 || r.top >= same[i - 1][1].bottom - 2);
        }
        if (same.length < 3) continue;
        const score = same.length * Math.min(w, 400);
        if (best && score <= best.score) continue;
        const rs = same.map(([k, r]) => r);
        const firstLine = rs.filter(r => Math.abs(r.top - rs[0].top) < 12);
        const xs = [...new Set(firstLine.map(r => Math.round(r.left)))];
        best = {score, cols: xs.length || 1, w: Math.round(w), h: Math.round(mid(rs.map(r => r.height))),
                els: same.map(([k]) => k)};
      }
    }
    return best;
  };
  const cardGroup = group(r => r.width >= 150 && r.width <= 520 && r.height >= 80, false);
  const rowGroup = group(r => r.width > 520 && r.height >= 24 && r.height <= H * 0.6, true);
  // Cells per row: a table row's cells, or the separate columns of text in any other row.
  let cells = 0;
  if (rowGroup) {
    const counts = rowGroup.els.slice(0, 30).map(row => {
      if (row.tagName === 'TR') return [...row.children].filter(c => boxes.has(c)).length;
      const xs = texts.filter(({el}) => row.contains(el)).map(({r}) => r.left).sort((x, y) => x - y);
      let k = 0, last = -1e9;
      for (const x of xs) if (x - last > 24) { k++; last = x; }
      return k;
    }).sort((x, y) => x - y);
    cells = counts[Math.floor(counts.length / 2)];
  }

  // Pictures: the share of the page's first 2400 px covered by images, video, canvas, embedded frames, SVG and
  // background images stretched over their box (cover, contain, 50% or more), each at least 100 px on each side:
  // photos, maps, banners. A repeating background is a texture, and a fixed layer over the whole window is an
  // overlay; neither counts.
  const pageH = Math.min(LIMIT, document.documentElement.scrollHeight), G = 20;
  const gw = Math.ceil(W / G), gh = Math.max(1, Math.ceil(pageH / G)), cover = new Uint8Array(gw * gh);
  for (const [n, r] of boxes) {
    if (r.width < 100 || r.height < 100 || top(r) >= pageH) continue;
    const s = getComputedStyle(n);
    if (s.position === 'fixed' && r.width >= W * 0.9 && r.height >= H * 0.9) continue;
    const stretched = (s.backgroundImage || '').includes('url(') && !/^repeat/.test(s.backgroundRepeat)
      && /cover|contain|\b(100|[5-9]\d)%/.test(s.backgroundSize);
    const picture = ['IMG', 'VIDEO', 'CANVAS', 'IFRAME', 'PICTURE'].includes(n.tagName)
      || n instanceof SVGSVGElement || stretched;
    if (!picture) continue;
    const x0 = Math.max(0, Math.floor(r.left / G)), x1 = Math.min(gw, Math.ceil(r.right / G));
    const y0 = Math.max(0, Math.floor(top(r) / G)), y1 = Math.min(gh, Math.ceil((top(r) + r.height) / G));
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) cover[y * gw + x] = 1;
  }
  const pictures = cover.reduce((a, v) => a + v, 0) / cover.length;

  const body = getComputedStyle(document.body);
  const h1 = [...document.querySelectorAll('h1, h2')].filter(vis)[0];

  return {
    facts_version: 9,
    url: location.href,
    viewport: W,
    scroll_h: document.documentElement.scrollHeight,
    top: {h: topH, bg: topBg},
    side: {w: side},
    columns: {n: cols, w: colW},
    content: content,
    cards: cardGroup ? {cols: cardGroup.cols, w: cardGroup.w, h: cardGroup.h} : null,
    rows: rowGroup ? {w: rowGroup.w, h: rowGroup.h, cells: cells} : null,
    pictures: Math.round(pictures * 1000) / 1000,
    type: {body_px: px(body.fontSize), heading_px: h1 ? px(getComputedStyle(h1).fontSize) : null},
    palette: {page_bg: pageBg, text: body.color}
  };
}

  const facts = FACTS();

  const mask = (value) => String(value || '').replace(
    /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/ig,
    '<id>'
  );
  facts.url = mask(facts.url);

  const path = (() => {
    try { return new URL(location.href).pathname; } catch (e) { return location.pathname || ''; }
  })();
  let name = 'page';
  if (/\/advanced\/devices\/?$/.test(path)) name = 'devices';
  else if (/\/advanced\/locations(\/|$)/.test(path)) name = 'activity';
  else if (/\/rooms\/device(\/|$)/.test(path)) name = 'device';
  else if (/\/rooms\/?$/.test(path)) name = 'rooms';
  else if (/\/installedapps\/?$/.test(path)) name = 'scenes';
  else if (/\/location(\/[^/]+)?\/?$/.test(path)) name = 'home';

  const w = innerWidth, h = innerHeight, dpr = devicePixelRatio;
  const uiW = outerWidth - w, uiH = outerHeight - h;
  const ok = Math.abs(w - EXPECT_W) <= TOL && Math.abs(h - EXPECT_H) <= TOL && Math.abs(dpr - 1) < 0.01;
  const filename = 'st-' + name + '.json';
  const summary = [
    (ok ? 'OK' : 'VIEWPORT MISMATCH'),
    'page ' + name,
    'inner ' + w + ' x ' + h,
    'dpr ' + dpr,
    'outer ' + outerWidth + ' x ' + outerHeight,
    'ui ' + uiW + ' x ' + uiH,
    'scroll_h ' + facts.scroll_h,
    'top ' + (facts.top && facts.top.h),
    'file ' + filename
  ].join(' | ');

  if (ok) {
    console.log(summary);
  } else {
    const hints = [];
    if (dpr > 1.01) hints.push('devicePixelRatio is ' + dpr + ', expected 1. Turn the device toolbar off and check that its DPR field is not 2.');
    if (Math.abs(w - 1880) < 5 || Math.abs(h - 985) < 5) hints.push('This looks like the device toolbar shrink. Turn it off (Ctrl+Shift+M) and use a normal window.');
    if (h > 1200 && w === 1920) hints.push('The height is following the window, not 1072. That happens with the device toolbar at a zoom other than 100%. Turn the toolbar off.');
    if (hints.length === 0) hints.push('Resize the SmartThings Chrome window so inner is 1920 x 1072. If the probe reported ui 0xN, the outer height should be 1072+N.');
    console.warn(summary + '  ' + hints.join(' '));
    return summary;
  }

  const json = JSON.stringify(facts, null, 2);
  const blob = new Blob([json], {type: 'application/json'});
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.rel = 'noopener';
  document.documentElement.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);

  if (typeof copy === 'function') {
    copy(json);
    console.log('Also copied the JSON to the clipboard, as a fallback if the download did not appear.');
  }
  return summary;
})();
