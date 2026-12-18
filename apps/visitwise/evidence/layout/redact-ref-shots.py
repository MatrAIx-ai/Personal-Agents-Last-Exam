#!/usr/bin/env python3
# Draws the redacted reference pictures in shots-ref/: each Zocdoc archive rendered offline as layout_facts.py
# renders it (1920 x 1080; domcontentloaded, network idle up to 20 s, fonts, a 1,200 ms settle; the first 2,400 px of
# the full page), with the page's Content covered by flat grey boxes, saved as JPEG at quality 80. See README.md,
# "Reference pictures", for what is covered and why. Run it in docker with no network, so the archive cannot fetch
# anything:
#
#   docker run --rm --network none -v /tmp/pwdeps:/deps:ro -e PYTHONPATH=/deps \
#     -v ARCHIVES:/refs:ro -v "$PWD/apps/visitwise/evidence/layout":/work -v CHECK_DIR:/check \
#     mcr.microsoft.com/playwright/python:v1.56.0-noble \
#     python3 /work/redact-ref-shots.py /refs /work/shots-ref /check
#
# ARCHIVES holds home.mhtml, results.mhtml, provider.mhtml, specialties.mhtml and specialty-city.mhtml. For the
# check by eye, CHECK_DIR (outside the repository) gets residual-<pair>.txt: every text, field value and picture
# still visible in the shot after the boxes. Read it, and run tools/leak-check.cjs over it.
import json, os, sys
from playwright.sync_api import sync_playwright
if len(sys.argv) < 4:
    sys.exit("usage: redact-ref-shots.py ARCHIVE_DIR OUT_DIR CHECK_DIR [PAIR...]")
ARCHIVES, OUT, CHECK = sys.argv[1:4]
PAIRS = sys.argv[4:] or ["home", "results", "provider", "specialties", "specialty-city"]
REDACT = r"""
(keepValues) => {
  const GREY = '#c4c9d0';
  const log = {text: 0, part: 0, img: 0, bg: 0, map: 0, blur: 0};
  const set = (el, props) => { for (const [k, v] of Object.entries(props)) el.style.setProperty(k, v, 'important'); };
  const ink = el => set(el, {color: 'transparent', '-webkit-text-fill-color': 'transparent', 'text-shadow': 'none',
    'text-decoration-color': 'transparent', 'caret-color': 'transparent'});
  const isRedacted = el => !!(el && el.closest && el.closest('[data-vw-redact]'));
  // A block of text (a name, an address, a rating row): the ink goes, a grey box stays where the text was.
  const boxText = el => {
    if (!el || isRedacted(el)) return;
    // An icon (a star) is hidden, and the row around it, if small, is boxed instead.
    if (el.matches('svg, img') || el instanceof SVGElement) {
      set(el, {visibility: 'hidden'}); const up = el.parentElement;
      if (up && !(up instanceof SVGElement) && up.getBoundingClientRect().width < 400) boxText(up);
      return;
    }
    el.setAttribute('data-vw-redact', 'text'); log.text++;
    ink(el); set(el, {'background-color': GREY, 'background-image': 'none', 'border-radius': '4px'});
    for (const d of el.querySelectorAll('*')) { ink(d); if (d.matches('svg, img, picture, canvas, video')) set(d, {visibility: 'hidden'}); }
  };
  // A box whose whole inside goes (a map): only its grey area stays.
  const boxSolid = el => {
    if (!el || isRedacted(el)) return;
    el.setAttribute('data-vw-redact', 'solid'); log.map++;
    set(el, {'background-color': GREY, 'background-image': 'none'});
    for (const d of el.querySelectorAll('*')) set(d, {visibility: 'hidden'});
  };
  // A picture: its pixels move out of its own box (img, video clip to it), and the box turns grey.
  const boxPicture = el => {
    if (isRedacted(el)) return;
    el.setAttribute('data-vw-redact', 'picture'); log.img++;
    if (el.tagName === 'CANVAS') { set(el, {visibility: 'hidden'}); return; }
    set(el, {'object-fit': 'none', 'object-position': '-100000px -100000px', 'background-color': GREY,
             'background-image': 'none', 'overflow': 'clip'});
  };
  const dt = el => el.getAttribute('data-test') || '';
  const zocdocMark = el => /zocdoc-logo|header-logo|sticky-nav-logo/i.test(dt(el)) || /zocdoc logo/i.test(el.getAttribute('alt') || '');

  // Each covered element is marked data-vw-redact, so a later pass and the residual list skip it.
  // 1. Maps: the outermost element of each map (Google tiles, pins, controls) becomes one grey box.
  const MAP = /(^|-)map($|-)|google-static-map/i;
  for (const el of document.querySelectorAll('[data-test]')) {
    if (!MAP.test(dt(el))) continue;
    const up = el.parentElement && el.parentElement.closest('[data-test]');
    if (up && MAP.test(dt(up))) continue;
    // A carousel that holds the map and the office cards: box only the map inside it.
    const gm = el.querySelector('.gm-style');
    if (gm && el.querySelector('[data-test^="location-card"]')) { boxSolid(gm.parentElement || gm); continue; }
    if (el.tagName === 'IMG') boxPicture(el); else boxSolid(el);
  }
  for (const gm of document.querySelectorAll('.gm-style')) boxSolid(gm.parentElement || gm);

  // 2. Text that is a person, a practice, a place, a rating or a count, by Zocdoc's own test ids.
  const TEXT = new RegExp(['doctor-card-info-name', 'provider-name', 'doctor-card-info-location', 'doctor-card-provider-location',
    'doctor-card-bottom-section', 'location-card-header', 'location-card-address', 'location-picker-card-name',
    'location-picker-card-address', 'practice-link', 'practices-tag', 'credential-education', 'preview-span',
    'areas-of-expertise', 'review-summary-comment', 'rating', 'review-count', 'total-review',
    'undefined-container', 'timesgrid-day-count', 'distance-and-location-wrapper', 'additional-location-count', '(^|-)phone(-|$)', 'phone-number',
    'reviewer', 'review-text', 'review-body', 'review-author', '(^|-)bio(-text|-body)?$'].join('|'), 'i');
  for (const el of document.querySelectorAll('[data-test]')) if (TEXT.test(dt(el)) && !zocdocMark(el)) boxText(el);
  // Star rows drawn as icons outside a rating test id.
  for (const s of document.querySelectorAll('svg[data-test*="star"], [data-test*="star"] svg')) boxText(s.parentElement);

  // 3. Pictures: every photo, portrait, carrier logo and illustration, except Zocdoc's own mark and small UI icons.
  for (const el of document.querySelectorAll('img, video, canvas')) {
    if (zocdocMark(el)) continue;
    const r = el.getBoundingClientRect();
    if (r.width <= 24 && r.height <= 24) continue;
    boxPicture(el);
  }
  for (const el of document.querySelectorAll('body *')) {
    const bg = getComputedStyle(el).backgroundImage;
    if (!bg || bg === 'none' || !/url\(/.test(bg) || zocdocMark(el) || isRedacted(el)) continue;
    if (/url\("data:image\/svg/.test(bg)) continue;   // drawn UI icons (select arrows, buttons)
    const r = el.getBoundingClientRect();
    if (r.width >= innerWidth * 0.5 && r.height >= innerHeight * 0.5) {
      // A page-size backdrop picture: flattened to a plain tone, so nothing in it can be read.
      set(el, {'background-image': 'none', 'background-color': '#dfe2e6'}); el.setAttribute('data-vw-redact', 'backdrop'); log.blur++;
      continue;
    }
    set(el, {'background-image': 'none', 'background-color': GREY}); el.setAttribute('data-vw-redact', 'picture'); log.bg++;
  }

  // A field filled in by the browser's own location guess (a ZIP), unless it is the search the URL itself names.
  for (const el of document.querySelectorAll('input')) {
    if (/\b\d{5}\b/.test(el.value || '') && !keepValues.includes(el.value)) {
      ink(el); set(el, {'background-color': GREY, 'border-radius': '4px'}); el.setAttribute('data-vw-redact', 'text'); log.text++;
    }
  }
  // 4. Anything else that reads as a person, an address, a phone, a review or a rating, by its words.
  const CRED = '(MD|DO|NP|PA|PA-C|DDS|DMD|OD|DPM|PhD|PsyD|LCSW|LMFT|MFT|FNP|FNP-C|FNP-BC|DNP|RN|LAc|DC|AuD|MS|MA|MPH|PMHNP|PMHNP-BC|LPCC|CNM)';
  const WHOLE = [
    new RegExp('^[A-Z][\\w\'’.-]+(\\s+[A-Z][\\w\'’.-]*)+,\\s*' + CRED + '\\b'),
    /^\s*\d{2,6}\s+\S.*\b(Blvd|Boulevard|Ave|Avenue|St|Street|Dr|Drive|Rd|Road|Way|Pl|Place|Ln|Lane|Ct|Court|Hwy|Pkwy|Ste|Suite|Unit)\b/i,
    /\(?\b\d{3}\)?[\s.-]\d{3}[\s.-]\d{4}\b/,
    /^\s*[“"].{8,}/,
    /^[A-Z][a-z'’-]+\s+[A-Z]\.$/,
    /\b(January|February|March|April|May|June|July|August|September|October|November|December)\s+\d{1,2},\s+\d{4}\b/,
  ];
  const PART = [
    new RegExp('\\bDr\\.\\s+[A-Z][\\w\'’.-]*(\\s+[A-Z][\\w\'’.-]*)*(,\\s*' + CRED + ')*', 'g'),
    /\b[0-5]\.\d{1,2}\b/g, /\d[\d,]*\+?\s*reviews?\b/gi, /\b\d+(\.\d+)?%/g,
    // Zocdoc's counts of results, clinicians, plans, locations and visit reasons: only the number is covered, the
    // words stay ("■ In-network providers", "See all (■)", "■ more in-network plans", "from over ■ insurance plans").
    /\b\d[\d,]*\+?(?=\)?\s+(more|in-network|verified|of the best|insurance|plans?|providers?|doctors?|clinicians?|specialists?|locations?|offices?|results?|pediatricians?|dentists?)\b)/gi,
    /(?<=\()\d[\d,]*\+?(?=\))/g,
  ];
  const nodes = []; const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  let n; while ((n = w.nextNode())) nodes.push(n);
  for (const node of nodes) {
    const el = node.parentElement; const t = node.nodeValue;
    if (!el || !t.trim() || isRedacted(el) || el.closest('script, style, noscript')) continue;
    if (WHOLE.some(re => re.test(t))) { boxText(el.childNodes.length === 1 ? el : wrap(node, 0, t.length)); continue; }
    const cuts = [];
    for (const re of PART) { re.lastIndex = 0; let m; while ((m = re.exec(t))) cuts.push([m.index, m.index + m[0].length]); }
    if (!cuts.length) continue;
    cuts.sort((a, b) => a[0] - b[0]);
    const merged = []; for (const c of cuts) { const last = merged[merged.length - 1]; if (last && c[0] <= last[1]) last[1] = Math.max(last[1], c[1]); else merged.push(c.slice()); }
    let cur = node, offset = 0;
    for (const [a, b] of merged) {
      const mid = cur.splitText(a - offset); const rest = mid.splitText(b - a);
      const span = document.createElement('span'); mid.parentNode.insertBefore(span, mid); span.appendChild(mid);
      boxText(span); log.part++; cur = rest; offset = b;
    }
  }
  function wrap(node) { const span = document.createElement('span'); node.parentNode.insertBefore(span, node); span.appendChild(node); return span; }
  return log;
}
"""
RESIDUAL = r"""
(limit) => {
  const out = {text: [], pictures: []};
  const hidden = el => { for (let e = el; e; e = e.parentElement) { const cs = getComputedStyle(e); if (cs.visibility === 'hidden' || cs.display === 'none' || +cs.opacity === 0) return true; } return false; };
  const red = el => !!el.closest('[data-vw-redact]');
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let n;
  while ((n = w.nextNode())) {
    const t = n.nodeValue.trim(); const el = n.parentElement;
    if (!t || !el || red(el) || el.closest('script, style, noscript')) continue;
    const r = el.getBoundingClientRect(); const y = r.top + scrollY;
    if (r.width < 1 || r.height < 1 || y > limit || r.left > innerWidth || r.right < 0 || hidden(el)) continue;
    out.text.push(Math.round(y) + '\t' + Math.round(r.left) + '\t' + t);
  }
  for (const el of document.querySelectorAll('input, textarea, select')) { const r = el.getBoundingClientRect(); if (r.width < 1 || red(el) || hidden(el) || r.top + scrollY > limit) continue; const v = el.tagName === 'SELECT' ? (el.selectedOptions[0] || {}).text : el.value; if (v) out.text.push(Math.round(r.top + scrollY) + '\t' + Math.round(r.left) + '\t[field] ' + v); }
  for (const el of document.querySelectorAll('img, video, canvas, svg, body *')) {
    const r = el.getBoundingClientRect(); const y = r.top + scrollY;
    if (r.width < 1 || y > limit || r.left > innerWidth || r.right < 0 || red(el) || hidden(el)) continue;
    const bg = getComputedStyle(el).backgroundImage; const pic = el.matches('img, video, canvas') || (bg && /url\(/.test(bg));
    if (!pic) continue;
    out.pictures.push([el.tagName, Math.round(r.left), Math.round(y), Math.round(r.width), Math.round(r.height), el.getAttribute('data-test') || (el.closest('[data-test]') || {getAttribute: () => ''}).getAttribute('data-test'), (bg || '').slice(0, 30)].join('\t'));
  }
  return out;
}
"""
KEEP = ['Los Angeles, CA 90034']   # the results page's own query (address=... in its URL)
os.makedirs(OUT, exist_ok=True)
os.makedirs(CHECK, exist_ok=True)
with sync_playwright() as p:
    b = p.chromium.launch()
    for name in PAIRS:
        ctx = b.new_context(viewport={"width": 1920, "height": 1080})
        page = ctx.new_page()
        page.goto("file://" + os.path.abspath(os.path.join(ARCHIVES, name + ".mhtml")), wait_until="domcontentloaded")
        try: page.wait_for_load_state("networkidle", timeout=20000)
        except Exception: pass
        try: page.evaluate("document.fonts.ready.then(() => true)")
        except Exception: pass
        page.wait_for_timeout(1200)
        log = page.evaluate(REDACT, KEEP)
        page.wait_for_timeout(400)
        log2 = page.evaluate(REDACT, KEEP)   # anything drawn late
        scroll_h = page.evaluate("Math.max(document.documentElement.scrollHeight, document.body.scrollHeight)")
        h = min(2400, scroll_h)
        page.screenshot(path=os.path.join(OUT, name + ".jpg"), full_page=True, type="jpeg", quality=80, clip={"x": 0, "y": 0, "width": 1920, "height": h})
        res = page.evaluate(RESIDUAL, h)
        open(os.path.join(CHECK, "residual-" + name + ".txt"), "w").write("\n".join(res["text"]) + "\n\nPICTURES\n" + "\n".join(res["pictures"]) + "\n")
        print(name, json.dumps(log), json.dumps(log2), "h", h, "text", len(res["text"]), "pictures", len(res["pictures"]))
        ctx.close()
    b.close()
