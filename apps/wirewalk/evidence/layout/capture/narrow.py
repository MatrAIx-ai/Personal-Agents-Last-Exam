#!/usr/bin/env python3
"""Publish the phone-width pairs, Home and Bookmarks at 390 x 844, into evidence/layout/narrow/: the skill's own
pictures, X's blurred, and facts with no local path or access link. The phone counterpart of publish.py.

    python3 apps/wirewalk/evidence/layout/capture/narrow.py \
        --skill skills/env/skills/gui-layout-compare/scripts --raw RAW_DIR --mhtml MHTML_DIR --hosts HOSTS.json \
        --out apps/wirewalk/evidence/layout/narrow

RAW_DIR holds what `layout_facts.py --width 390 --height 844` wrote (unchanged skill, installed Chrome):
reference.json (X's Home and Bookmarks, from the saved phone pages home-narrow.mhtml and bookmarks-narrow.mhtml in
MHTML_DIR), cand-a.json (Wirewalk's Home, run A of capture/wirewalk-hosts.cjs), cand-b.json (Wirewalk's Bookmarks,
run B) and before.json (the page before the phone alignment, measured the same way). Nothing is measured differently:

- Each page is opened again in installed Chrome at 390 x 844 with the skill's own load(), the skill's own FACTS is
  evaluated, and the result must equal the raw measurement; otherwise the script stops.
- On X's pages the blur below is applied as CSS, FACTS is evaluated again and must still equal the raw measurement,
  and the checks below must pass before and after the picture; the picture is deleted if a check fails afterwards.
- The picture is the skill's own shoot(): the first 2400 px at the window's width. Wirewalk's pages are not blurred.
- The facts keep everything the skill measured except "url" (the public X address or the Wirewalk route) and "shot".

X's phone pages have no right-hand column and show no account name, so publish.py's checks of those do not apply.
The rule here is stricter: on X's pages nothing stays readable but X's own interface words (INTERFACE).
- blurred: every post 9 px and its pictures 24 px, every saved post on Bookmarks 40 px (publish.py's BLUR and EXTRA);
  the account's avatar button; and every other visible text 9 px (Home's topic and list tabs, the notification count);
- checked: every visible image, video, canvas and background image is under a blur; no unblurred visible text other
  than INTERFACE; no handle readable; the account's handle, read at run time from the avatar button's link and never
  stored, readable nowhere; the selectors in MUST_MATCH find something.
"""
import argparse
import asyncio
import importlib.util
import json
import os
import re
import sys

from playwright.async_api import async_playwright

sys.dont_write_bytecode = True  # importing publish.py below must leave no __pycache__ in the package
HERE = os.path.dirname(os.path.abspath(__file__))
spec = importlib.util.spec_from_file_location("publish", os.path.join(HERE, "publish.py"))
publish = importlib.util.module_from_spec(spec)
spec.loader.exec_module(publish)

VIEW = {"width": 390, "height": 844}
PAGES = {"home": "home-narrow.mhtml", "bookmarks": "bookmarks-narrow.mhtml"}  # pair name -> saved phone page
PUBLIC = {"home": "https://x.com/home", "bookmarks": "https://x.com/i/history"}  # their public addresses
ACCOUNT = '[data-testid="DashButton_ProfileIcon_Link"]'  # the account's avatar button, top left on Home
BLUR = publish.BLUR + f"{ACCOUNT} {{ filter: blur(9px) !important; }}\n"
EXTRA = {"bookmarks": publish.EXTRA["bookmarks"]}
# X's own interface words, left readable: the top bar, Home's two timeline tabs, History's two tabs, the back button's
# label, and the screen-reader headings X lays out.
INTERFACE = ["Subscribe", "For you", "Following", "History", "Bookmarks", "Likes", "Back", "See new posts",
             "View keyboard shortcuts", "To view keyboard shortcuts, press question mark", "Your Home Timeline"]
MUST_MATCH = {"home": ['[data-testid="tweet"]', ACCOUNT, '[data-testid="ScrollSnap-List"] [role="tab"]'],
              "bookmarks": ['[data-testid="tweet"]', '[data-testid="app-bar-back"]', '[data-testid="ScrollSnap-List"] [role="tab"]']}
COMMON = """
  const blurred = n => { for (let a = n; a; a = a.parentElement) if (getComputedStyle(a).filter.includes('blur')) return true; return false; };
  const shown = n => { const r = n.getBoundingClientRect(), s = getComputedStyle(n);
    return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.opacity !== '0'; };
  const texts = () => { const out = [], w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let t = w.nextNode(); t; t = w.nextNode()) { const s = t.textContent.trim(), el = t.parentElement;
      if (s && el && shown(el) && !blurred(el)) out.push([s, el]); } return out; };
"""
# Every visible text that is not one of X's interface words is blurred where it stands. The account's handle is read
# from the avatar button's link only to check, below, that it is readable nowhere.
APPLY = """(allowed) => {""" + COMMON + """
  const hide = new Set(texts().filter(([s]) => !allowed.includes(s)).map(([, el]) => el));
  for (const el of hide) el.style.setProperty('filter', 'blur(9px)', 'important');
  const a = document.querySelector('""" + ACCOUNT.replace("'", "\\'") + """');
  const handle = a ? new URL(a.getAttribute('href') || '', location.href).pathname.split('/').filter(Boolean)[0] || '' : '';
  return {texts: hide.size, account: /^[A-Za-z0-9_]{2,15}$/.test(handle) ? [handle] : []};
}"""
CHECK = """([posts, pictures, account, allowed, match, needAccount]) => {""" + COMMON + """
  const bare = new Set();
  for (const sel of [posts, pictures]) for (const n of document.querySelectorAll(sel)) if (shown(n) && !blurred(n)) bare.add('not blurred: ' + sel.slice(0, 50));
  for (const n of document.querySelectorAll('body *'))
    if ((/^(IMG|VIDEO|CANVAS|PICTURE)$/.test(n.tagName) || /url\\(/.test(getComputedStyle(n).backgroundImage)) && shown(n) && !blurred(n))
      bare.add('picture not blurred: ' + n.tagName.toLowerCase());
  const lower = account.map(s => s.toLowerCase());
  for (const [s] of texts()) {
    if (lower.some(h => s.toLowerCase().includes(h))) bare.add('the account handle is readable');
    if (/@\\w{2,}/.test(s)) bare.add('a handle is readable');
    if (!allowed.includes(s)) bare.add('readable text outside X\\'s interface words');
  }
  if (needAccount && !account.length) bare.add('no account handle found on the avatar button');
  return {bare: [...bare], missing: match.filter(sel => !document.querySelector(sel))};
}"""


async def picture(lf, browser, url, dest, raw, name, x=False, first=None):
    ctx = await browser.new_context(viewport=VIEW, device_scale_factor=1)
    page = await ctx.new_page()
    try:
        if first:
            await lf.load(page, first, 400)  # the access link opens the session
        await lf.load(page, url, 1200)
        now = await page.evaluate(lf.FACTS)
        if not publish.same(raw, now):
            raise SystemExit(f"{dest}: the page measures differently now than in the raw facts; measure again")
        if x:
            await page.evaluate("css => { const s = document.createElement('style'); s.textContent = css; document.head.append(s); }",
                                BLUR + EXTRA.get(name, ""))
            await page.wait_for_timeout(300)
            applied = await page.evaluate(APPLY, INTERFACE)
            await page.wait_for_timeout(300)
            if not publish.same(raw, await page.evaluate(lf.FACTS)):
                raise SystemExit(f"{dest}: the blur changes the measured layout")
            args = [publish.POSTS, publish.PICTURES, applied["account"], INTERFACE, MUST_MATCH[name], name == "home"]
            check = await page.evaluate(CHECK, args)
            if check["bare"] or check["missing"]:
                raise SystemExit(f"{dest}: {check['bare']}, selectors that found nothing {check['missing']}")
        await lf.shoot(page, dest, now)  # the skill's own picture: the first 2400 px at the window's width
        if x:
            check = await page.evaluate(CHECK, args)
            if check["bare"] or check["missing"]:
                os.remove(dest)
                raise SystemExit(f"{dest}: after the picture, {check['bare']}, selectors that found nothing {check['missing']}")
    finally:
        await ctx.close()


async def main():
    ap = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    for name in ("--skill", "--raw", "--mhtml", "--hosts", "--out"):
        ap.add_argument(name, required=True)
    a = ap.parse_args()
    lf = publish.skill(a.skill)
    read = lambda name: json.load(open(os.path.join(a.raw, name)))
    hosts = json.load(open(a.hosts))
    shots = os.path.join(a.out, "shots")
    os.makedirs(shots, exist_ok=True)
    for f in os.listdir(shots):
        os.remove(os.path.join(shots, f))
    ref, cand = read("reference.json"), {**read("cand-a.json"), **read("cand-b.json")}
    out_ref, out_cand = {}, {}
    async with async_playwright() as p:
        browser = await p.chromium.launch(channel="chrome", headless=True)
        for name, facts in ref.items():
            path = os.path.abspath(os.path.join(a.mhtml, PAGES[name]))
            await picture(lf, browser, "file://" + path, os.path.join(shots, f"ref-{name}.jpg"), facts, name, x=True)
            out_ref[name] = {**facts, "url": PUBLIC[name], "shot": f"shots/ref-{name}.jpg"}
        for name, facts in cand.items():
            await picture(lf, browser, facts["url"], os.path.join(shots, f"app-{name}.jpg"), facts, name,
                          first=hosts["b" if name == "bookmarks" else "a"])
            out_cand[name] = {**facts, "url": publish.route(facts["url"]), "shot": f"shots/app-{name}.jpg"}
        await browser.close()
    before = {name: {k: v for k, v in f.items() if k != "shot"} | {"url": publish.route(f["url"])} for name, f in read("before.json").items()}
    os.makedirs(os.path.join(a.out, "before"), exist_ok=True)
    local = "|".join(re.escape(x) for x in ("/" + "Users/", "/" + "private/", "file" + "://", "access=", "127.0.0.1"))
    for target, data in ((os.path.join(a.out, "reference.json"), out_ref), (os.path.join(a.out, "candidate.json"), out_cand),
                         (os.path.join(a.out, "before", "candidate.json"), before)):
        text = json.dumps(data, indent=1) + "\n"
        if re.search(local, text):
            raise SystemExit(target + " still holds a local path or an access link")
        with open(target, "w") as fh:
            fh.write(text)
    print("wrote reference.json, candidate.json, before/candidate.json and", len(os.listdir(shots)), "pictures")


if __name__ == "__main__":
    asyncio.run(main())
