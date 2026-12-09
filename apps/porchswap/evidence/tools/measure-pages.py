#!/usr/bin/env python3
"""Measure pages with the repository's layout skill, for evidence/layout/: OfferUp's public pages, or Porchswap's.

    python3 evidence/tools/measure-pages.py OUT.json NAME=URL ... [--offerup] [--first URL] [--follow NAME=CSS]
        [--redact NAME] [--width 1280] [--height 900] [--settle-ms 2500] [--shots DIR] [--browser chrome|chromium]

It does what skills/env/skills/gui-layout-compare/scripts/layout_facts.py does for a list of pages (the same FACTS
code, the same bot-check test, the same picture of the first 2400 px through its own shoot()), with what these pages
need and that script has no option for:

- Pictures. Both sites load a listing's picture only when its tile comes near the window, so a page measured as it
  first opens shows empty tiles further down. Before a page is measured, the window is scrolled down to 2400 px and
  back and every picture box above 2400 px must hold a decoded picture (evidence/tools/pictures.py); a page where one
  never does is not measured and gets no picture ("a picture box without a decoded picture"). The picture boxes are
  OfferUp's listing tiles with --offerup, and Porchswap's photo boxes (`[data-photo]`, which also marks "No photo")
  otherwise. What was found is written into OUT.json as `picture_check`.
- --offerup: OfferUp shows the place it guesses from the visitor's network address, so its own location cookies are
  set to Seattle, WA first. Other people's photos, names, pictures, telephone numbers and their own description of a
  listing are blurred, and the cookie notice is hidden (not accepted), AFTER the page has been measured and before its picture is taken; a blur moves no
  box. OfferUp's own category pictures (static.offerup.com) are left as they are.
- Bars fixed to the bottom of the window are hidden for the picture (on both sides), because a picture of the whole
  page would draw them part-way down; this too is done after the page was measured.
- --first URL opens URL first in the same browser session (Porchswap's access link), as layout_facts.py does.
- --follow NAME=CSS opens the URL given for NAME and measures the page behind the first link that matches CSS;
  "CSS1 -> CSS2" follows a second link from that page. --redact NAME writes that page's address into OUT.json without
  the member's or listing's ID, which identify a real person.

Nothing is typed into a site, nothing is clicked except by --follow's link, and no account is used on OfferUp. Pages
are measured in a fresh browser profile.
"""
import argparse
import asyncio
import importlib.util
import json
import os
import re
import sys
import urllib.parse

DEPTH = 2400   # what shoot() photographs
SEATTLE = '{"city":"Seattle","state":"WA","zipCode":"98101","longitude":-122.3321,"latitude":47.6062,"source":"zipcode"}'
MASK = r"""(person) => {
  const done = new Set();
  // Sellers' photos come from images.offerup.com and adverts from other sites; OfferUp's own category pictures come
  // from static.offerup.com and show no one's belongings, so they are left sharp.
  const own = '[src*="static.offerup.com"]';
  const style = document.createElement('style');
  style.textContent = `img:not(${own}), picture:not(:has(img${own})), video, canvas, iframe, [style*="background-image"]:not([style*="static.offerup.com"]) { filter: blur(14px) !important; }`;
  document.head.append(style);
  done.add("sellers' photos and adverts blurred; OfferUp's own category pictures left as they are");
  const names = new Set(person ? [person] : []);
  for (const a of document.querySelectorAll('a[href^="/p/"], a[href*="offerup.com/p/"]')) {
    a.style.setProperty('filter', 'blur(14px)', 'important'); done.add('member names and pictures blurred');
    const first = (a.innerText || '').split('\n').map(t => t.trim()).find(t => t.length > 1);
    if (first && !/^\d/.test(first)) names.add(first);
  }
  // A member's name is also written as plain text: their own page's heading and breadcrumb, and "<first name>'s other
  // offers" under a listing. Every element that holds a name found is blurred, and so is that heading.
  for (const n of document.body.querySelectorAll('h1, h2, h3, h4, p, span, div')) {
    if (!n.children.length && /['’]s other (offers|items)$/i.test((n.textContent || '').trim())) { n.style.setProperty('filter', 'blur(14px)', 'important'); done.add("members' names blurred wherever they are written"); }
  }
  for (const name of names) {
    for (const n of document.body.querySelectorAll('*')) {
      const text = n.textContent || '';
      if (text.includes(name) && ![...n.children].some(c => (c.textContent || '').includes(name))) { n.style.setProperty('filter', 'blur(14px)', 'important'); done.add("members' names blurred wherever they are written"); }
    }
  }
  // A seller's own words under "Description" can say where they live ("five minutes from ..."): blurred, up to the
  // next heading.
  for (const h of document.body.querySelectorAll('h1, h2, h3, h4, h5, p, span, div')) {
    if (h.children.length || (h.textContent || '').trim() !== 'Description') continue;
    let n = h.nextElementSibling || (h.parentElement && h.parentElement.nextElementSibling);
    for (let i = 0; n && i < 4 && !/^(Details|Condition|Item details)\b/.test((n.innerText || '').trim()); i++, n = n.nextElementSibling) {
      n.style.setProperty('filter', 'blur(9px)', 'important'); done.add("the seller's own description blurred");
    }
  }
  // A seller's telephone number (a business seller shows one on its page).
  for (const n of document.body.querySelectorAll('a[href^="tel:"], button, a, span, p, div')) {
    const own = [...n.childNodes].filter(c => c.nodeType === 3).map(c => c.textContent).join(' ');
    if (n.matches('a[href^="tel:"]') || /\(?\b\d{3}\)?[\s.-]*\d{3}[\s.-]\d{4}\b/.test(own)) { n.style.setProperty('filter', 'blur(14px)', 'important'); done.add('telephone numbers blurred'); }
  }
  for (const n of document.querySelectorAll('div, section, aside, [role=dialog]')) {
    const t = n.innerText || '', s = getComputedStyle(n);
    if (t.length < 600 && /cookie/i.test(t) && !/log in|sign up|sign in/i.test(t) && (['fixed', 'sticky'].includes(s.position) || n.getAttribute('role') === 'dialog')) {
      n.style.setProperty('visibility', 'hidden', 'important'); done.add('cookie notice hidden, not accepted');
    }
  }
  return [...done];
}"""


# A bar fixed to the bottom of the window (Porchswap's tab bar on a phone, OfferUp's Ask and Make offer bar) would be
# drawn part-way down a picture of the whole page, across whatever is there. It is hidden for the picture only, after
# the page was measured; hiding it moves no box.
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


async def run(a, lf, pictures):
    from playwright.async_api import async_playwright
    jobs = lf.parse_jobs(a.pages)
    follow = dict(x.split('=', 1) for x in a.follow)
    boxes = 'a[href*="/item/detail/"]' if a.offerup else '[data-photo]'
    got = {}
    shots_rel = os.path.relpath(a.shots, os.path.dirname(os.path.abspath(a.out))) if a.shots else None
    if a.shots:
        os.makedirs(a.shots, exist_ok=True)
    async with async_playwright() as pw:
        browser = await (pw.chromium.launch(channel='chrome', headless=True) if a.browser == 'chrome' else pw.chromium.launch(headless=True))
        context = await browser.new_context(viewport={'width': a.width, 'height': a.height}, device_scale_factor=1, locale='en-US', timezone_id='America/Los_Angeles')
        if a.offerup:
            await context.add_cookies([{'name': n, 'value': urllib.parse.quote(SEATTLE), 'domain': 'offerup.com', 'path': '/'}
                                       for n in ('ou.location', 'ou.location.jobs', 'ou.location.business.posting')])
        if a.first:
            page = await context.new_page()
            await lf.load(page, a.first, a.settle_ms)
            print(f"opened first: {page.url.split('#')[0]}", flush=True)
            await page.close()
        for name, url in jobs:
            failed = {'facts_version': 9, 'url': re.sub(r'(/p/|/item/detail/)[^/?#]+', r'\1<id withheld>', url) if name in a.redact else url}
            page = await context.new_page()
            try:
                await lf.load(page, url, a.settle_ms)
                found = None
                if name in follow:
                    # Each step opens the first link that matches; "A -> B" follows A, then B on the page A led to.
                    found = url
                    for css in follow[name].split(' -> '):
                        url = await page.eval_on_selector(css, 'a => a.href')
                        await lf.load(page, url, a.settle_ms)
                seen = await page.evaluate("() => (document.title + ' ' + (document.body ? document.body.innerText : '')).slice(0, 2000)")
                if lf.CHALLENGE.search(seen):
                    got[name] = {**failed, 'measurement_error': 'the page is a bot check or queue, not the page itself'}
                    print(f'{name}: not measured: bot check', flush=True)
                    await page.close()
                    continue
                shown = await pictures.ready(page, DEPTH, boxes)
                facts = await page.evaluate(lf.FACTS)
                title = (await page.title()).strip()
                person = (re.match(r'Profile: (.+?) - OfferUp', title) or [None, None])[1] if a.offerup else None
                masked = await page.evaluate(MASK, person) if a.offerup else []
                if await page.evaluate(BARS):
                    masked.append('a bar fixed to the bottom of the window hidden (a picture of the whole page would draw it part-way down)')
                await page.wait_for_timeout(300)
                if a.shots:
                    await lf.shoot(page, os.path.join(a.shots, lf.shot_name(name)), facts)
                    facts['shot'] = os.path.join(shots_rel, lf.shot_name(name))
                if name in a.redact:
                    facts['url'] = re.sub(r'(/p/|/item/detail/)[^/?#]+', r'\1<id withheld>', facts['url'])
                if found:
                    facts['found_through'] = found
                facts['picture_check'] = {**shown, 'depth': DEPTH, 'boxes_are': boxes}
                if masked:
                    facts['masked_in_picture'] = masked
                facts['title'] = (title.replace(person, '<name withheld>') if person else title)[:80]
                got[name] = facts
                print(f'{lf.summary(name, facts)}  pictures {shown["boxes"]} boxes, {shown["decoded"]} decoded  title "{facts["title"][:50]}"', flush=True)
            except Exception as e:
                got[name] = {**failed, 'measurement_error': f'{type(e).__name__} {e}'[:300]}
                print(f'{name}: not measured: {e}'[:300], flush=True)
            await page.close()
        await browser.close()
    return got


def main():
    ap = argparse.ArgumentParser(description=__doc__.split('\n\n')[0])
    ap.add_argument('out')
    ap.add_argument('pages', nargs='+')
    ap.add_argument('--offerup', action='store_true')
    ap.add_argument('--first')
    ap.add_argument('--width', type=int, default=1280)
    ap.add_argument('--height', type=int, default=900)
    ap.add_argument('--settle-ms', type=int, default=2500)
    ap.add_argument('--shots')
    ap.add_argument('--browser', choices=['chrome', 'chromium'], default='chrome')
    ap.add_argument('--follow', action='append', default=[], metavar='NAME=CSS')
    ap.add_argument('--redact', action='append', default=[], metavar='NAME')
    a = ap.parse_args()
    here = os.path.dirname(os.path.abspath(__file__))
    lf = load_module('layout_facts', skill_scripts(here))
    pictures = load_module('pictures', os.path.join(here, 'pictures.py'))
    got = asyncio.run(run(a, lf, pictures))
    with open(a.out, 'w') as fh:
        json.dump(got, fh, indent=1)
    measured = sum('measurement_error' not in f for f in got.values())
    print(f'{measured} of {len(got)} pages measured -> {a.out}')
    sys.exit(0 if measured == len(got) else 1)


if __name__ == '__main__':
    main()
