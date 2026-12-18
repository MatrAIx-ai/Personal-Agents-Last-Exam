#!/usr/bin/env python3
"""Measure pages with the repository's layout skill, for evidence/layout/: Dropbox Sign's pages saved as MHTML, or
Inkwell's own pages on the shared Web Host.

    python3 evidence/tools/measure-pages.py OUT.json NAME=URL ... [--reference --private-terms FILE --source NAME=URL]
        [--first URL] [--width 1280] [--height 900] [--settle-ms 2500] [--shots DIR] [--browser chrome|chromium]

It does what skills/env/skills/gui-layout-compare/scripts/layout_facts.py does for a list of pages (the same FACTS
code, the same bot-check test, the same picture of the first 2400 px through its own shoot()), with what these pages
need and that script has no option for:

- Pictures. Before a page is measured the window is scrolled to 2400 px and back, and every picture above that depth
  must be decoded (evidence/tools/pictures.py), so that no report picture shows a picture still loading. A saved
  MHTML page runs no script of its own, so it is scrolled from here instead.
- --reference: the pages are Dropbox Sign pages of the author's own account, saved from a signed-in session with CDP
  Page.captureSnapshot (MHTML). The MHTML files hold the account's name and email address and stay outside the
  repository. AFTER a page has been measured and before its picture is taken, everything that shows the account
  holder is blurred: every picture (rendered document pages, avatars), every element whose own text or value is an
  email address or contains one of the terms in --private-terms (a file kept outside the repository, one term per
  line; a term of three characters or fewer, such as initials, must be the whole text), and the cookie notice is
  hidden, not accepted (a cookie notice in a frame of its own is hidden before the page is measured). This is done in
  every frame of the page and in open shadow roots, and covers text split over several elements, text drawn by CSS
  (::before, ::after), the label a <select> shows, CSS background pictures and SVG drawings. A blur moves no box, so the
  facts are those of the page as it was. The page is then searched again, and the picture is refused if any text,
  value or picture that matches is still sharp; each page's facts record that search as mask_check (frames searched,
  elements blurred, and sharp, which is always 0 in a page that has a picture). The page title and the
  source address are written without the terms and without the documents' IDs.
- --first URL opens URL first in the same browser session (Inkwell's access link), as layout_facts.py does.

Nothing is typed into a page and nothing is clicked.
"""
import argparse
import asyncio
import importlib.util
import json
import os
import re
import sys

DEPTH = 2400   # what shoot() photographs

# Blurs what shows the account holder, then says what was done and what is still sharp. It runs in every frame of the
# page (see run()). It reaches into open shadow roots; it reads text split over several elements, text drawn by ::before
# and ::after, the label a <select> shows, and short terms such as initials as a word of their own in a short text
# ("JA (you)") or whatever their case ("ja" set in capitals by CSS). A blur on a display: contents box does nothing, so the
# box drawn around it is blurred instead. Besides <img>, <picture>, <canvas> and <video>, a CSS background picture no
# larger than an avatar or a signature and an SVG drawing larger than an icon (a drawn signature; not a brand mark in a
# bar or a link) are blurred.
MASK = r"""(terms) => {
  const done = new Set(), hidden = new Set();
  const NAME = "the account holder's name, initials and email addresses blurred", LABEL = 'labels naming the account holder blurred';
  const PICTURE = 'every picture blurred (rendered document pages, avatars, drawn signatures)';
  const email = /[^\s@<>()"']+@[^\s@<>()"']+\.[a-z]{2,}/i;
  const long = terms.filter(t => t.length > 3).map(t => t.toLowerCase()), short = terms.filter(t => t.length <= 3);
  const word = short.map(t => new RegExp('(^|[^\\p{L}\\p{N}])' + t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '($|[^\\p{L}\\p{N}])', 'u'));
  const hit = text => {
    const t = (text || '').trim(), low = t.toLowerCase();
    if (!t) return false;
    if (email.test(t) || long.some(w => low.includes(w))) return true;
    return short.some((s, i) => low === s.toLowerCase() || (t.length <= 40 && word[i].test(t)));
  };
  // Every element, in the document and in open shadow roots, and the roots themselves.
  const roots = [document], all = [];
  const visit = root => { for (const n of root.querySelectorAll('*')) { all.push(n); if (n.shadowRoot) { roots.push(n.shadowRoot); visit(n.shadowRoot); } } };
  visit(document);
  const up = n => n.parentElement || (n.getRootNode() instanceof ShadowRoot ? n.getRootNode().host : null);
  const skip = n => n.closest('head, script, style, noscript, template');
  const blur = (n, why) => {
    let e = n;
    while (e && getComputedStyle(e).display === 'contents') e = up(e);
    if (!e) return;
    e.style.setProperty('filter', 'blur(12px)', 'important'); done.add(why); hidden.add(e);
  };
  const pseudo = n => ['::before', '::after'].map(p => getComputedStyle(n, p).content).filter(c => c && c !== 'none' && c !== 'normal').join(' ');
  const listed = n => (n.matches('select') ? [...n.options].map(o => o.text + ' ' + o.value).join(' ') : '');
  // An SVG larger than an icon, outside the bars and links that carry a brand mark: a drawn signature or a rendered page.
  const drawing = (n, r) => n.matches('svg') && !up(n)?.closest('svg') && !n.closest('a, button, header, nav, [role=banner], [role=navigation]') && r.width >= 64 && r.height >= 32;
  const painted = (n, r) => /url\(/.test(getComputedStyle(n).backgroundImage) && r.width > 0 && r.width * r.height <= 640 * 240;
  const style = 'img, picture, canvas, video, svg image, [style*="background-image"] { filter: blur(12px) !important; }';
  for (const root of roots) { const s = document.createElement('style'); s.textContent = style; (root === document ? document.head : root).append(s); }
  done.add(PICTURE);
  for (const n of all) {
    if (skip(n)) continue;
    const own = [...n.childNodes].filter(c => c.nodeType === 3).map(c => c.textContent).join(' '), r = n.getBoundingClientRect();
    if (hit(own)) blur(n, NAME);
    // A term split over several elements ("Jor<b>dan</b>"): the smallest element that holds the whole of it.
    else if (n.textContent.length < 4000 && hit(n.textContent) && ![...n.children].some(c => hit(c.textContent))) blur(n, NAME);
    if (n.matches('input, textarea') && hit(n.value)) blur(n, NAME);
    if (n.matches('select') && (hit(n.value) || hit(listed(n)))) blur(n, NAME);
    if (hit(pseudo(n))) blur(n, NAME);
    if (['title', 'aria-label', 'alt', 'placeholder'].some(a => hit(n.getAttribute(a)))) blur(n, LABEL);
    if (drawing(n, r) || painted(n, r)) blur(n, PICTURE);
  }
  for (const n of document.querySelectorAll('div, section, aside, [role=dialog], [role=region]')) {
    const t = n.innerText || '', s = getComputedStyle(n);
    if (t.length < 1500 && /cookie/i.test(t) && (['fixed', 'sticky'].includes(s.position) || n.getAttribute('role') === 'dialog')) { n.style.setProperty('visibility', 'hidden', 'important'); done.add('cookie notice hidden, not accepted'); }
  }
  // Search again: anything that matches and is shown must have a blur on itself or on a box drawn around it.
  const blurred = n => { for (let e = n; e; e = up(e)) { const s = getComputedStyle(e); if ((s.filter.includes('blur') && s.display !== 'contents') || s.visibility === 'hidden' || s.display === 'none') return true; } return false; };
  const shown = n => { const r = n.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
  const drawn = t => { const range = document.createRange(); range.selectNodeContents(t); const r = range.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
  const sharp = [];
  for (const root of roots) {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let t = walker.nextNode(); t; t = walker.nextNode()) if (t.parentElement && !skip(t.parentElement) && hit(t.textContent) && drawn(t) && !blurred(t.parentElement)) sharp.push('text');
  }
  for (const n of all) {
    if (skip(n) || blurred(n)) continue;
    const r = n.getBoundingClientRect(), seen = r.width > 0 && r.height > 0;
    if (n.textContent.length < 4000 && hit(n.textContent) && ![...n.children].some(c => hit(c.textContent)) && [...n.childNodes].some(c => c.nodeType === 3 ? drawn(c) : c.getBoundingClientRect().width > 0)) sharp.push('text');
    else if (seen && hit(pseudo(n))) sharp.push('text');
    if (seen && n.matches('input, textarea') && hit(n.value)) sharp.push('value');
    if (seen && n.matches('select') && (hit(n.value) || hit(listed(n)))) sharp.push('value');
    if (seen && (n.matches('img, canvas, video, picture') || drawing(n, r) || painted(n, r))) sharp.push('picture');
  }
  for (const n of all) if (n.matches('img, picture, canvas, video, svg image, [style*="background-image"]')) hidden.add(n);
  return { masked: [...done], blurred: hidden.size, sharp: sharp.length };
}"""

# Dropbox Sign's cookie notice is a frame of its own (dropbox.com/ccpa_iframe). On the desktop pages it was closed
# with its x button before they were saved; at phone width it has no x button, so the frame is hidden before the page
# is measured (as if closed; nothing in it was chosen or accepted). In a saved MHTML page a frame's src is rewritten
# to a cid: address, so the frame is also known by its own address and by what it says (see hide_consent()).
CONSENT = r"""() => {
  let n = 0;
  for (const f of document.querySelectorAll('iframe')) if (/ccpa|cookie|consent/i.test(f.src || f.getAttribute('src') || '')) { f.style.setProperty('display', 'none', 'important'); n++; }
  return n;
}"""


# A bar fixed to the bottom of the window would be drawn part-way down a picture of the whole page; it is hidden for the
# picture only, after the page was measured.
BARS = r"""() => {
  let n = 0;
  for (const el of document.querySelectorAll('body *')) {
    const s = getComputedStyle(el);
    if (s.position !== 'fixed' && s.position !== 'sticky') continue;
    const r = el.getBoundingClientRect();
    if (r.height > 0 && r.height < innerHeight / 3 && r.width > innerWidth / 2 && Math.abs(r.bottom - innerHeight) < 2) { el.style.setProperty('visibility', 'hidden', 'important'); n++; }
  }
  return n;
}"""


def load_module(name, path):
    spec = importlib.util.spec_from_file_location(name, path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def skill_scripts(start):
    for d in [start, *map(str, __import__('pathlib').Path(start).resolve().parents)]:
        p = os.path.join(d, 'skills', 'env', 'skills', 'gui-layout-compare', 'scripts', 'layout_facts.py')
        if os.path.exists(p):
            return p
    sys.exit('skills/env/skills/gui-layout-compare/scripts/layout_facts.py was not found above ' + start)


def withhold(text, terms):
    text = re.sub(r'[0-9a-f]{20,}', '<id withheld>', text or '')
    for t in sorted(terms, key=len, reverse=True):
        text = re.sub(re.escape(t), '<withheld>', text, flags=re.I) if len(t) > 3 else re.sub(r'\b' + re.escape(t) + r'\b', '<withheld>', text)
    return text


async def hide_consent(page):
    """Hides the cookie notice before the page is measured: a frame whose src, own address or short text says so."""
    n = await page.evaluate(CONSENT)
    for frame in page.frames[1:]:
        try:
            said = await frame.evaluate("() => (document.body ? document.body.innerText : '').slice(0, 1600)")
        except Exception:
            said = ''
        if re.search(r'ccpa|cookie|consent', frame.url, re.I) or (len(said) < 1500 and re.search(r'cookie', said, re.I)):
            holder = await frame.frame_element()
            if await holder.evaluate("f => getComputedStyle(f).display !== 'none'"):
                await holder.evaluate("f => f.style.setProperty('display', 'none', 'important')")
                n += 1
    return n


async def mask(page, terms):
    """Runs MASK in every frame of the page. A frame that cannot be read is blurred whole from the page around it.
    Returns what was masked, how many frames were searched, how many elements were blurred and how many matches are still
    sharp; mask_check in the facts records the last three."""
    done, sharp, blurred = [], 0, 0
    for frame in page.frames:
        try:
            m = await frame.evaluate(MASK, terms)
        except Exception:
            if frame == page.main_frame:
                raise
            holder = await frame.frame_element()
            await holder.evaluate("f => f.style.setProperty('filter', 'blur(12px)', 'important')")
            m = {'masked': ['a frame that could not be read blurred whole'], 'blurred': 1, 'sharp': 0}
        sharp += m['sharp']
        blurred += m['blurred']
        done += [x for x in m['masked'] if x not in done]
    return {'masked': done, 'frames': len(page.frames), 'blurred': blurred, 'sharp': sharp}


async def run(a, lf, pictures, terms):
    from playwright.async_api import async_playwright
    jobs = lf.parse_jobs(a.pages)
    source = dict(x.split('=', 1) for x in a.source)
    got = {}
    shots_rel = os.path.relpath(a.shots, os.path.dirname(os.path.abspath(a.out))) if a.shots else None
    if a.shots:
        os.makedirs(a.shots, exist_ok=True)
    async with async_playwright() as pw:
        browser = await (pw.chromium.launch(channel='chrome', headless=True) if a.browser == 'chrome' else pw.chromium.launch(headless=True))
        context = await browser.new_context(viewport={'width': a.width, 'height': a.height}, device_scale_factor=1, locale='en-US', timezone_id='America/Los_Angeles')
        if a.first:
            page = await context.new_page()
            await lf.load(page, a.first, a.settle_ms)
            print(f"opened first: {page.url.split('#')[0]}", flush=True)
            await page.close()
        for name, url in jobs:
            shown_url = withhold(source.get(name, url if not url.startswith('file:') else os.path.basename(url)), terms)
            failed = {'facts_version': 9, 'url': shown_url}
            page = await context.new_page()
            try:
                await lf.load(page, url, a.settle_ms)
                seen = await page.evaluate("() => (document.title + ' ' + (document.body ? document.body.innerText : '')).slice(0, 2000)")
                if lf.CHALLENGE.search(seen):
                    got[name] = {**failed, 'measurement_error': 'the page is a bot check or queue, not the page itself'}
                    print(f'{name}: not measured: bot check', flush=True)
                    await page.close()
                    continue
                hidden = await hide_consent(page) if a.reference else 0
                shown = await (pictures.ready_static(page, DEPTH) if url.startswith('file:') else pictures.ready(page, DEPTH, 'img'))
                facts = await page.evaluate(lf.FACTS)
                masked, checked = [], None
                if a.reference:
                    m = await mask(page, terms)
                    if m['sharp']:
                        raise RuntimeError(f"{m['sharp']} personal text, values or pictures still sharp after masking; no picture taken")
                    masked = m['masked']
                    checked = {'frames': m['frames'], 'elements_blurred': m['blurred'], 'sharp': m['sharp'],
                               'searched': 'every frame and open shadow root, after masking'}
                if await page.evaluate(BARS):
                    masked.append('a bar fixed to the bottom of the window hidden (a picture of the whole page would draw it part-way down)')
                await page.wait_for_timeout(300)
                if a.shots:
                    await lf.shoot(page, os.path.join(a.shots, lf.shot_name(name)), facts)
                    facts['shot'] = os.path.join(shots_rel, lf.shot_name(name))
                facts['url'] = shown_url
                facts['picture_check'] = {**shown, 'depth': DEPTH}
                if hidden:
                    masked.insert(0, 'cookie notice frame hidden before measuring, not accepted')
                if masked:
                    facts['masked_in_picture'] = masked
                if checked:
                    facts['mask_check'] = checked
                facts['title'] = withhold((await page.title()).strip(), terms)[:80]
                got[name] = facts
                print(f'{lf.summary(name, facts)}  pictures {shown["images"]}, {shown["decoded"]} decoded  title "{facts["title"][:50]}"', flush=True)
            except Exception as e:
                got[name] = {**failed, 'measurement_error': withhold(f'{type(e).__name__} {e}', terms)[:300]}
                print(f'{name}: not measured: {withhold(str(e), terms)}'[:300], flush=True)
            await page.close()
        await browser.close()
    return got


def main():
    ap = argparse.ArgumentParser(description=__doc__.split('\n\n')[0])
    ap.add_argument('out')
    ap.add_argument('pages', nargs='+')
    ap.add_argument('--reference', action='store_true', help="the pages are the author's own Dropbox Sign pages")
    ap.add_argument('--private-terms', help='file outside the repository with the terms to blur, one per line')
    ap.add_argument('--source', action='append', default=[], metavar='NAME=URL', help='the live address a saved page came from')
    ap.add_argument('--first')
    ap.add_argument('--width', type=int, default=1280)
    ap.add_argument('--height', type=int, default=900)
    ap.add_argument('--settle-ms', type=int, default=2500)
    ap.add_argument('--shots')
    ap.add_argument('--browser', choices=['chrome', 'chromium'], default='chrome')
    a = ap.parse_args()
    terms = []
    if a.reference:
        if not a.private_terms:
            sys.exit('--reference needs --private-terms: the pages show the account holder')
        with open(a.private_terms) as fh:
            terms = [t.strip() for t in fh if t.strip()]
    here = os.path.dirname(os.path.abspath(__file__))
    lf = load_module('layout_facts', skill_scripts(here))
    pictures = load_module('pictures', os.path.join(here, 'pictures.py'))
    got = asyncio.run(run(a, lf, pictures, terms))
    with open(a.out, 'w') as fh:
        json.dump(got, fh, indent=1)
    measured = sum('measurement_error' not in f for f in got.values())
    print(f'{measured} of {len(got)} pages measured -> {a.out}')
    sys.exit(0 if measured == len(got) else 1)


if __name__ == '__main__':
    main()
