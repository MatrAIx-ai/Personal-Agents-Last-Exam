#!/usr/bin/env python3
"""Turn the skill's raw measurements into the committed layout files: pictures blurred where they show people or the
contributor's account, and facts with no local path or access link.

    python3 apps/wirewalk/evidence/layout/capture/publish.py \
        --skill skills/env/skills/gui-layout-compare/scripts --raw RAW_DIR --mhtml MHTML_DIR --hosts HOSTS.json \
        --out apps/wirewalk/evidence/layout

RAW_DIR holds what `layout_facts.py` wrote (unchanged skill, installed Chrome): reference.json (the five X pages, from
their saved MHTML files), cand-a.json and cand-b.json (Wirewalk, runs A and B of capture/wirewalk-hosts.cjs) and
before.json (the pushed page, measured the same way). Nothing is measured differently here:

- Each page is opened again in installed Chrome at the evidence viewport with the skill's own load(), the skill's own
  FACTS is evaluated, and the result must equal the raw measurement; otherwise the script stops. This proves that the
  picture shows the measured state.
- The picture is the first screen, 1360 x 900. Chrome paints these saved X pages about one window lower than their
  layout when it captures beyond the window (the skill's full-page shot shows the timeline from the middle), so both
  sides get first-screen pictures, at the size the reviewer's side-by-sides use.
- On X pages, before the picture is taken, the page itself blurs every post (author names, handles, avatars, text and
  media), every avatar, the account row, the right-hand personalised panels, the profile header and the personal
  topic tabs on Home. On Bookmarks every saved post is blurred more strongly. Wirewalk's pages show only invented
  people and are not blurred. The blur is CSS on the page, so it changes no measurement.
- The facts keep everything the skill measured except two fields: "url" becomes the public X address or the
  Wirewalk route, and "shot" the committed picture's path. The MHTML files, their paths and the access links stay out.

Then run layout_compare.py on the files this writes.
"""
import argparse
import asyncio
import importlib.util
import json
import os
import re

from playwright.async_api import async_playwright

PUBLIC = {  # the pages the contributor saved, by pair name
    "home": "https://x.com/home",
    "post": "https://x.com/NASA/status/2127855687975747659",
    "profile": "https://x.com/NASA",
    "search": "https://x.com/search?q=train%20canceled&src=typed_query&f=live",
    "bookmarks": "https://x.com/i/history",
}
BLUR = """
[data-testid="tweet"], [data-testid="cellInnerDiv"], [data-testid^="UserAvatar-Container"],
[data-testid="SideNav_AccountSwitcher_Button"], [data-testid="sidebarColumn"] section,
[data-testid="sidebarColumn"] aside, [data-testid="news_sidebar"], [data-testid="trend"], [data-testid="UserCell"],
[data-testid="UserName"], [data-testid="UserDescription"], [data-testid="UserProfileHeader_Items"],
a[href$="/header_photo"], a[href$="/photo"], a[href$="/following"], a[href$="/verified_followers"],
a[href*="followers_you_follow"], [data-testid="primaryColumn"] h2 { filter: blur(9px) !important; }
[data-testid="tweetPhoto"], [data-testid="videoPlayer"], [data-testid="videoComponent"], [data-testid^="card."] { filter: blur(24px) !important; }
"""
EXTRA = {  # per page
    "home": '[data-testid="primaryColumn"] [data-testid="ScrollSnap-List"] > [role="presentation"]:nth-child(n+3) '
            '{ filter: blur(7px) !important; }',
    "bookmarks": '[data-testid="cellInnerDiv"] { filter: blur(26px) !important; }',
}
KEEP_TITLES = {"Post", "Home", "History", "Bookmarks", "Explore"}  # interface headings left readable
# What must be blurred before a picture is taken, and selectors that must match on a page (so a renamed X element
# cannot slip through unblurred).
MUST_BLUR = ['[data-testid="tweet"]', '[data-testid^="UserAvatar-Container"]', '[data-testid="SideNav_AccountSwitcher_Button"]',
             '[data-testid="sidebarColumn"] section', '[data-testid="UserName"]', '[data-testid="UserDescription"]']
MUST_MATCH = {"home": ['[data-testid="tweet"]', '[data-testid="primaryColumn"] [data-testid="ScrollSnap-List"] > [role="presentation"]:nth-child(n+3)'],
              "post": ['[data-testid="tweet"]'], "search": ['[data-testid="tweet"]'], "bookmarks": ['[data-testid="cellInnerDiv"]'],
              "profile": ['[data-testid="UserName"]', 'a[href*="followers_you_follow"]', 'a[href$="/header_photo"]']}


def skill(path):
    spec = importlib.util.spec_from_file_location("layout_facts", os.path.join(path, "layout_facts.py"))
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def same(raw, now):
    strip = lambda f: {k: v for k, v in f.items() if k not in ("url", "shot")}
    return json.dumps(strip(raw), sort_keys=True) == json.dumps(strip(now), sort_keys=True)


async def picture(lf, browser, url, dest, raw, blur=None, first=None, name=None):
    ctx = await browser.new_context(viewport={"width": 1360, "height": 900}, device_scale_factor=1)
    page = await ctx.new_page()
    try:
        if first:
            await lf.load(page, first, 400)  # the access link opens the session
        await lf.load(page, url, 1200)
        now = await page.evaluate(lf.FACTS)
        if not same(raw, now):
            raise SystemExit(f"{dest}: the page measures differently now than in the raw facts; measure again")
        if blur:
            # A <style> element added directly: Playwright's add_style_tag waits for a load event that a saved page
            # never fires.
            await page.evaluate("css => { const s = document.createElement('style'); s.textContent = css; document.head.append(s); }", blur)
            await page.evaluate("""keep => { for (const h of document.querySelectorAll('[data-testid="primaryColumn"] h2'))
                if (keep.includes(h.textContent.trim())) h.style.setProperty('filter', 'none', 'important'); }""",
                                sorted(KEEP_TITLES))
            # The right-hand column holds personalised panels (news, trends, accounts to follow): everything in it is
            # blurred except the search box and X's own "Search filters" box.
            await page.evaluate("""() => {
              const side = document.querySelector('[data-testid="sidebarColumn"]');
              const personal = '[data-testid="trend"], [data-testid^="news_sidebar"], [data-testid="UserCell"], img';
              const walk = n => { for (const c of n.children) {
                if (c.querySelector('[data-testid="SearchBox_Search_Input"]')) walk(c);
                else if (/^Search filters/.test(c.textContent.trim()) && !c.querySelector(personal)) continue;
                else if (c.textContent.trim() || c.querySelector('img, svg')) c.style.setProperty('filter', 'blur(9px)', 'important');
              } };
              if (side) walk(side);
            }""")
            await page.wait_for_timeout(300)
            check = await page.evaluate("""([blur, match]) => {
              const bare = [];
              for (const sel of blur) for (const n of document.querySelectorAll(sel)) {
                let hidden = false; // inside a blurred ancestor is blurred too
                for (let a = n; a && !hidden; a = a.parentElement) hidden = getComputedStyle(a).filter.includes('blur');
                if (!hidden && n.getBoundingClientRect().width) bare.push(sel);
              }
              // No readable text may remain in the right-hand column outside the search box and "Search filters".
              const side = document.querySelector('[data-testid="sidebarColumn"]');
              if (side) {
                const walker = document.createTreeWalker(side, NodeFilter.SHOW_TEXT);
                for (let t = walker.nextNode(); t; t = walker.nextNode()) {
                  if (!t.textContent.trim() || !t.parentElement.getBoundingClientRect().width) continue;
                  let ok = false;
                  for (let a = t.parentElement; a && a !== side && !ok; a = a.parentElement)
                    ok = getComputedStyle(a).filter.includes('blur') || !!a.querySelector('[data-testid="SearchBox_Search_Input"]') && a.children.length <= 2
                      || /^Search filters/.test(a.textContent.trim()) && a.parentElement && !/Today|happening|Live|follow|might like/.test(a.textContent);
                  if (!ok) bare.push('sidebar text: ' + t.textContent.trim().length + ' characters');
                }
              }
              return {bare: [...new Set(bare)], missing: match.filter(sel => !document.querySelector(sel))};
            }""", [MUST_BLUR, MUST_MATCH.get(name, [])])
            if check["bare"] or check["missing"]:
                raise SystemExit(f"{dest}: not blurred {check['bare']}, selectors that found nothing {check['missing']}")
        await page.evaluate("window.scrollTo(0, 0)")
        await page.screenshot(path=dest, type="jpeg", quality=70)
    finally:
        await ctx.close()


def route(url):
    return "Wirewalk " + url[url.index("#"):] if "#" in url else url


async def main():
    ap = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    for name in ("--skill", "--raw", "--mhtml", "--hosts", "--out"):
        ap.add_argument(name, required=True)
    a = ap.parse_args()
    lf = skill(a.skill)
    read = lambda name: json.load(open(os.path.join(a.raw, name)))
    hosts = json.load(open(a.hosts))
    shots = os.path.join(a.out, "shots")
    os.makedirs(shots, exist_ok=True)
    for f in os.listdir(shots):
        os.remove(os.path.join(shots, f))
    ref = read("reference.json")
    cand = {**read("cand-a.json"), **read("cand-b.json")}
    async with async_playwright() as p:
        browser = await p.chromium.launch(channel="chrome", headless=True)
        out_ref, out_cand = {}, {}
        for name, facts in ref.items():
            path = os.path.join(a.mhtml, name + ".mhtml")
            await picture(lf, browser, "file://" + os.path.abspath(path), os.path.join(shots, f"ref-{name}.jpg"), facts,
                          BLUR + EXTRA.get(name, ""), name=name)
            out_ref[name] = {**facts, "url": PUBLIC[name], "shot": f"shots/ref-{name}.jpg"}
        for name, facts in cand.items():
            run = "b" if name == "bookmarks" else "a"
            await picture(lf, browser, facts["url"], os.path.join(shots, f"app-{name}.jpg"), facts, first=hosts[run])
            out_cand[name] = {**facts, "url": route(facts["url"]), "shot": f"shots/app-{name}.jpg"}
        await browser.close()
    before = {name: {k: v for k, v in f.items() if k != "shot"} | {"url": route(f["url"])} for name, f in read("before.json").items()}
    os.makedirs(os.path.join(a.out, "before"), exist_ok=True)
    for target, data in ((os.path.join(a.out, "reference.json"), out_ref), (os.path.join(a.out, "candidate.json"), out_cand),
                         (os.path.join(a.out, "before", "candidate.json"), before)):
        text = json.dumps(data, indent=1) + "\n"
        local = "|".join(re.escape(x) for x in ("/" + "Users/", "/" + "private/", "file" + "://", "access=", "127.0.0.1"))
        if re.search(local, text):
            raise SystemExit(target + " still holds a local path or an access link")
        with open(target, "w") as fh:
            fh.write(text)
    print("wrote reference.json, candidate.json, before/candidate.json and", len(os.listdir(shots)), "pictures")


asyncio.run(main())
