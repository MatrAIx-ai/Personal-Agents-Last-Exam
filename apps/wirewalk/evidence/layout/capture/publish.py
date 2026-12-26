#!/usr/bin/env python3
"""Turn the skill's raw measurements into the committed layout files: the skill's own pictures, taken again with X's
people, third-party pictures and the contributor's account blurred, and facts with no local path or access link.

    python3 apps/wirewalk/evidence/layout/capture/publish.py \
        --skill skills/env/skills/gui-layout-compare/scripts --raw RAW_DIR --mhtml MHTML_DIR --hosts HOSTS.json \
        --out apps/wirewalk/evidence/layout

RAW_DIR holds what `layout_facts.py` wrote (unchanged skill, installed Chrome): reference.json (the five X pages, from
their saved MHTML files), cand-a.json and cand-b.json (Wirewalk, runs A and B of capture/wirewalk-hosts.cjs) and
before.json (the pushed page, measured the same way). Nothing is measured differently here:

- Each page is opened again in installed Chrome at the evidence viewport with the skill's own load(), the skill's own
  FACTS is evaluated, and the result must equal the raw measurement; otherwise the script stops.
- On X pages the blur below is applied to the page as CSS. FACTS is evaluated again and must still equal the raw
  measurement, so the blur moves nothing. Then the script checks that the blur took, and stops otherwise.
- The picture is taken by the skill's own shoot() (the first 2400 px at the window's width), as layout_facts.py
  --shots takes it. On X pages the check runs again after the picture, and the picture is deleted if it fails.
- Wirewalk's pages show only invented people and Commons photographs, and are not blurred.
- The facts keep everything the skill measured except two fields: "url" becomes the public X address or the
  Wirewalk route, and "shot" the committed picture's path. The MHTML files, their paths and the access links stay out.

The blur, one treatment for every X picture:
- blurred: every post (author name, handle, avatar, text and media); every picture on the page (avatars, photos,
  video, link-card images, banners); the account row; the people and topics X picks for the account (the right-hand
  panels' contents, the "Followed by" line on a profile, the personal topic tabs and topic panels on Home); and every
  saved post on Bookmarks, more strongly;
- readable: X's interface (navigation, tabs, buttons, X's own panel headings, the search box and its filters) and the
  profiled public organization's own name and profile text, which its public address in reference.json names anyway.

The checks, before and after each picture:
- every visible image, video, canvas and background image is under a blur;
- neither the account's name nor its handle, read from the account row at run time and never stored, is readable;
- no other handle is readable, except the profiled organization's own;
- in the right-hand column, no text is readable except X's own headings, the search box, the search filters, X's
  interface-only boxes and the footer links;
- the selectors that must find something on a page do, so a renamed X element cannot slip through unblurred.

Then run layout_compare.py on the files this writes.

With --screens DIR it writes only the X reference screens of the GUI evidence index instead: the first screen
(1360 x 900) of each saved page, checked against the raw facts and blurred and checked exactly as above, under the
evidence index's names (SCREENS). Nothing in the layout folder changes.

    python3 apps/wirewalk/evidence/layout/capture/publish.py \
        --skill skills/env/skills/gui-layout-compare/scripts --raw RAW_DIR --mhtml MHTML_DIR \
        --screens docs/validation/wirewalk/evidence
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
OWN = {"profile": "NASA"}  # the public organization whose own profile the page is
SCREENS = {  # the GUI evidence index's reference screens, by pair name
    "home": "reference-w1-01.jpg",
    "post": "reference-w1-03.jpg",
    "profile": "reference-w1-05.jpg",
    "search": "reference-w2-01.jpg",
    "bookmarks": "reference-w3-02.jpg",
}
POSTS = '[data-testid="tweet"]'
PICTURES = ('[data-testid^="UserAvatar-Container"], [data-testid="tweetPhoto"], [data-testid="videoPlayer"], '
            '[data-testid="videoComponent"], [data-testid^="card."], a[href$="/header_photo"], a[href$="/photo"], '
            'main img, main video, [data-testid="sidebarColumn"] img')
PERSONAL = ('[data-testid="SideNav_AccountSwitcher_Button"], a[href*="followers_you_follow"], '
            '[data-testid="UserCell"], [data-testid="trend"], [data-testid^="news_sidebar_article"]')
BLUR = (f"{POSTS}, {PERSONAL} {{ filter: blur(9px) !important; }}\n"
        f"{PICTURES} {{ filter: blur(24px) !important; }}\n")
EXTRA = {  # per page
    "home": '[data-testid="primaryColumn"] [data-testid="ScrollSnap-List"] > [role="presentation"]:nth-child(n+3):has([role="tab"]) '
            '{ filter: blur(9px) !important; }',
    "bookmarks": '[data-testid="cellInnerDiv"]:has([data-testid="tweet"]) { filter: blur(40px) !important; }',
}
# X's own headings, left readable. Any other heading (a topic panel's title, for example) is blurred.
HEADINGS = ["Home", "Post", "History", "Bookmarks", "Explore", "Search filters", "Subscribe to Premium",
            "What’s happening", "What's happening", "Who to follow", "You might like", "Relevant people",
            "Today’s News", "Today's News", "Trends for you"]
# X's right-hand boxes that hold only interface text.
INTERFACE_BOXES = r"^(Search filters|Subscribe to Premium)"
MUST_MATCH = {"home": ['[data-testid="tweet"]', '[data-testid="primaryColumn"] [data-testid="ScrollSnap-List"] > [role="presentation"]:nth-child(n+3):has([role="tab"])'],
              "post": ['[data-testid="tweet"]'], "search": ['[data-testid="tweet"]'], "bookmarks": ['[data-testid="tweet"]'],
              "profile": ['a[href*="followers_you_follow"]', 'a[href$="/header_photo"]', 'a[href$="/photo"]']}

# X's own labels in the right-hand column: the search filters' group names and link.
LABELS = ["People", "Location", "Advanced search"]
# Shared by APPLY and CHECK: what in the right-hand column stays readable. X's own headings, the search box, the footer
# links, the search filters' choices and labels, and X's boxes that hold only interface text ("Subscribe to Premium").
SIDE = """
  const labels = """ + repr(LABELS).replace("'", '"') + """;
  const keepHeading = h => { const t = h.textContent.trim(); return headings.includes(t) || (own && t.startsWith(own)); };
  const personal = 'img, video, [data-testid="UserCell"], [data-testid="trend"], [data-testid^="news_sidebar_article"], [style*="background-image"]';
  const interfaceBox = n => new RegExp(boxes).test(n.textContent.trim()) && n.textContent.trim().length < 300 && !n.querySelector(personal);
  const interfaceText = n => !n.querySelector(personal) && (labels.includes(n.textContent.trim()) || n.matches('[role="radiogroup"]'));
  const readable = n => n.matches('h2, [role="heading"]') && keepHeading(n) || n.matches('nav, form, [role="search"]')
    || interfaceBox(n) || interfaceText(n);
  const holdsReadable = n => [...n.querySelectorAll('h2, [role="heading"]')].some(keepHeading) || !!n.querySelector('nav, form, [role="search"], [role="radiogroup"]')
    || [...n.querySelectorAll('div, section, aside, span, a')].some(x => interfaceBox(x) || interfaceText(x));
"""
# Headings outside X's own list are blurred; in the right-hand column everything else is blurred, down to the readable
# parts.
APPLY = """([headings, boxes, own]) => {""" + SIDE + """
  for (const h of document.querySelectorAll('main h2, main [role="heading"]'))
    if (!keepHeading(h)) h.style.setProperty('filter', 'blur(9px)', 'important');
  const side = document.querySelector('[data-testid="sidebarColumn"]');
  let blurred = 0;
  const walk = n => { for (const c of n.children) {
    if (readable(c)) continue;
    if (holdsReadable(c)) walk(c);
    else if (c.textContent.trim() || c.querySelector('img, svg, video') || /url\\(/.test(getComputedStyle(c).backgroundImage)) {
      c.style.setProperty('filter', 'blur(9px)', 'important'); blurred++;
    }
  } };
  if (side) walk(side);
  // The account row names the account: its name and handle are read here only to check that they are not readable.
  const row = document.querySelector('[data-testid="SideNav_AccountSwitcher_Button"]');
  const lines = row ? row.innerText.split('\\n').map(s => s.trim()).filter(Boolean) : [];
  return {panels: blurred, account: lines.filter(s => s !== '…' && s.length > 1).slice(0, 2)};
}"""
CHECK = """([posts, pictures, personalSel, match, account, headings, boxes, own]) => {""" + SIDE + """
  const blurred = n => { for (let a = n; a; a = a.parentElement) if (getComputedStyle(a).filter.includes('blur')) return true; return false; };
  const shown = n => { const r = n.getBoundingClientRect(); const s = getComputedStyle(n);
    return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.opacity !== '0'; };
  const bare = new Set();
  for (const sel of [posts, pictures, personalSel]) for (const n of document.querySelectorAll(sel)) if (shown(n) && !blurred(n)) bare.add('not blurred: ' + sel.slice(0, 50));
  for (const n of document.querySelectorAll('body *'))
    if ((/^(IMG|VIDEO|CANVAS|PICTURE)$/.test(n.tagName) || /url\\(/.test(getComputedStyle(n).backgroundImage)) && shown(n) && !blurred(n))
      bare.add('picture not blurred: ' + n.tagName.toLowerCase());
  const side = document.querySelector('[data-testid="sidebarColumn"]');
  const lower = account.map(s => s.toLowerCase());
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let t = walker.nextNode(); t; t = walker.nextNode()) {
    const text = t.textContent.trim(), el = t.parentElement;
    if (!text || !shown(el) || blurred(el)) continue;
    if (lower.some(s => text.toLowerCase().includes(s))) bare.add('the account name or handle is readable');
    for (const h of text.match(/@\\w{2,}/g) || []) if (!own || h.toLowerCase() !== '@' + own.toLowerCase()) bare.add('a handle is readable');
    if (side && side.contains(el)) {
      let ok = false;
      for (let a = el; a && a !== side && !ok; a = a.parentElement) ok = readable(a);
      if (!ok) bare.add('right-hand text readable outside X\\'s own headings and boxes');
    }
  }
  if (!account.length) bare.add('no account row found');
  return {bare: [...bare], missing: match.filter(sel => !document.querySelector(sel))};
}"""


def skill(path):
    spec = importlib.util.spec_from_file_location("layout_facts", os.path.join(path, "layout_facts.py"))
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def same(raw, now):
    strip = lambda f: {k: v for k, v in f.items() if k not in ("url", "shot")}
    return json.dumps(strip(raw), sort_keys=True) == json.dumps(strip(now), sort_keys=True)


async def picture(lf, browser, url, dest, raw, name, blur=None, first=None, screen=False):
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
            own = OWN.get(name)
            applied = await page.evaluate(APPLY, [HEADINGS, INTERFACE_BOXES, own])
            if not applied["panels"]:
                raise SystemExit(f"{dest}: nothing found to blur in the right-hand column")
            await page.wait_for_timeout(300)
            if not same(raw, await page.evaluate(lf.FACTS)):
                raise SystemExit(f"{dest}: the blur changes the measured layout")
            args = [POSTS, PICTURES, PERSONAL, MUST_MATCH.get(name, []), applied["account"], HEADINGS, INTERFACE_BOXES, own]
            check = await page.evaluate(CHECK, args)
            if check["bare"] or check["missing"]:
                raise SystemExit(f"{dest}: {check['bare']}, selectors that found nothing {check['missing']}")
        if screen:  # the first screen, as the evidence index pairs it with Wirewalk's 1360 x 900 screenshots
            await page.evaluate("window.scrollTo(0, 0)")
            await page.screenshot(path=dest, type="jpeg", quality=80)
        else:
            await lf.shoot(page, dest, now)  # the skill's own picture: the first 2400 px at the window's width
        if blur:
            check = await page.evaluate(CHECK, args)
            if check["bare"] or check["missing"]:
                os.remove(dest)
                raise SystemExit(f"{dest}: after the picture, {check['bare']}, selectors that found nothing {check['missing']}")
    finally:
        await ctx.close()


def route(url):
    return "Wirewalk " + url[url.index("#"):] if "#" in url else url


async def main():
    ap = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    for name in ("--skill", "--raw"):
        ap.add_argument(name, required=True)
    ap.add_argument("--mhtml")
    ap.add_argument("--reuse-reference", action="store_true",
                    help="keep the committed X reference (reference.json, shots/ref-*.jpg, before/) and publish only Wirewalk's "
                         "pages: for a re-measure when the saved X files are not at hand")
    ap.add_argument("--hosts")
    ap.add_argument("--out")
    ap.add_argument("--screens", metavar="DIR", help="write only the evidence index's X reference screens to DIR")
    a = ap.parse_args()
    if not a.screens and not (a.hosts and a.out):
        ap.error("--hosts and --out are required unless --screens is given")
    if not a.reuse_reference and not a.mhtml:
        ap.error("--mhtml is required unless --reuse-reference is given")
    lf = skill(a.skill)
    read = lambda name: json.load(open(os.path.join(a.raw, name)))
    if a.screens:
        ref = read("reference.json")
        async with async_playwright() as p:
            browser = await p.chromium.launch(channel="chrome", headless=True)
            for name, file in SCREENS.items():
                path = os.path.join(a.mhtml, name + ".mhtml")
                await picture(lf, browser, "file://" + os.path.abspath(path), os.path.join(a.screens, file), ref[name], name,
                              blur=BLUR + EXTRA.get(name, ""), screen=True)
            await browser.close()
        print("wrote", len(SCREENS), "reference screens:", ", ".join(SCREENS.values()))
        return
    hosts = json.load(open(a.hosts))
    shots = os.path.join(a.out, "shots")
    os.makedirs(shots, exist_ok=True)
    for f in os.listdir(shots):
        if not (a.reuse_reference and f.startswith("ref-")):
            os.remove(os.path.join(shots, f))
    ref = read("reference.json")
    cand = {**read("cand-a.json"), **read("cand-b.json")}
    async with async_playwright() as p:
        browser = await p.chromium.launch(channel="chrome", headless=True)
        out_ref, out_cand = {}, {}
        for name, facts in ({} if a.reuse_reference else ref).items():
            path = os.path.join(a.mhtml, name + ".mhtml")
            await picture(lf, browser, "file://" + os.path.abspath(path), os.path.join(shots, f"ref-{name}.jpg"), facts, name,
                          blur=BLUR + EXTRA.get(name, ""))
            out_ref[name] = {**facts, "url": PUBLIC[name], "shot": f"shots/ref-{name}.jpg"}
        for name, facts in cand.items():
            run = "b" if name == "bookmarks" else "a"
            await picture(lf, browser, facts["url"], os.path.join(shots, f"app-{name}.jpg"), facts, name, first=hosts[run])
            out_cand[name] = {**facts, "url": route(facts["url"]), "shot": f"shots/app-{name}.jpg"}
        await browser.close()
    if a.reuse_reference:  # the committed X side and the earlier package's facts stay as they are
        text = json.dumps(out_cand, indent=1) + "\n"
        if re.search("|".join(re.escape(x) for x in ("/" + "Users/", "/" + "private/", "file" + "://", "access=", "127.0.0.1")), text):
            raise SystemExit("candidate.json still holds a local path or an access link")
        with open(os.path.join(a.out, "candidate.json"), "w") as fh:
            fh.write(text)
        print("wrote candidate.json and", len(out_cand), "pictures; reference side kept")
        return
    before = {name: {k: v for k, v in f.items() if k != "shot"} | {"url": route(f["url"])} for name, f in read("before.json").items()}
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
