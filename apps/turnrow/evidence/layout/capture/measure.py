#!/usr/bin/env python3
"""Measure Turnrow's layout pairs with the skill's own FACTS, load, shoot and shot_name (scripts/layout_facts.py).

    python3 measure.py ref OUT.json SHOTS_DIR --mhtml DIR [--only NAME]
    python3 measure.py app OUT.json SHOTS_DIR ACCESS_URL [--only NAME]

--only NAME measures that one pair and replaces only its entry in OUT (and in OUT.cleaning.json for ref); every other
entry stays as it was.

Run from the repository root with Playwright 1.56 and installed Google Chrome (channel "chrome", headless): it imports
the skill's unmodified scripts from skills/env/skills/gui-layout-compare/scripts (or from LAYOUT_SCRIPTS) and measures
at 1360x900 on both sides. It writes the JSON shape of layout_facts.py.

ref: the StubHub pages of PAGES, from pages the contributor saved by hand as MHTML in a signed-in session
(DIR/<name>.mhtml, "Save as, Webpage, Single File"; they stay outside the repository and are named by file name only).
The script never loads StubHub itself. It prints each page's title. Before measuring it removes only the contributor's
browser-extension overlay (CLEAN), and records what that changed in OUT.cleaning.json. The picture is treated: after measuring, every <img>,
<picture>, <video>, <canvas> and <iframe>, every element with a background picture, every account control (avatar,
profile and notification buttons) and every personalised area (location pickers and chips, Recently viewed, Your
favourite ..., For you, followed or saved items of the account) is blurred with one CSS filter, blur(10px). The facts are measured before it, so it
changes no fact and no score. Interface text, event names and prices stay readable.

app: Turnrow's pages on the public Web Host, opened through the access URL the Host prints, in the evaluation dataset at
its clock (Thursday 3 December 2026, 09:00 Pacific, Ines Varela's account). Each route is opened directly; lazy
pictures are loaded before the picture is taken.
"""
import asyncio, json, os, sys
sys.path.insert(0, os.environ.get("LAYOUT_SCRIPTS", "skills/env/skills/gui-layout-compare/scripts"))
from layout_facts import FACTS, CHALLENGE, load, shoot, shot_name, summary  # noqa: E402
from playwright.async_api import async_playwright  # noqa: E402

DESKTOP = {"viewport": {"width": 1360, "height": 900}, "device_scale_factor": 1}
REF_SETTLE, APP_SETTLE = 2500, 1500

# Pair name -> (StubHub page as saved, Turnrow route). The names are the GUI evidence's.
PAGES = [
    ("explore-home", "https://www.stubhub.com/", "#/explore"),
    ("explore-search", "https://www.stubhub.com/secure/Search?q=concert", "#/explore//concert"),
    ("event-page", "https://www.stubhub.com/<performer>-tickets/event/<number>", "#/show/show-sable-coast-1212"),
    ("event-listing-selected", "https://checkout.stubhub.com/secure/buy/checkout", "#/show/show-sable-coast-1212/2//mkt-sable-coast-1212-102"),
    ("event-price-breakdown", "https://checkout.stubhub.com/secure/buy/checkout", "#/show/show-sable-coast-1212/2//mkt-sable-coast-1212-102"),
]

# Pairs whose Turnrow state needs a click after the route has loaded: the "Price breakdown" dialog opened from the order
# summary. (The saved StubHub page of that pair shows its Price Breakdown dialog open.)
CLICK = {"event-price-breakdown": ("[data-action=price-breakdown]", "dialog[open]")}

# Removes what is not the page; returns {kind: count}. The contributor's browser had the Rakuten Cash Back extension: its
# overlay is a shadow-DOM host appended to <body> (a block 1382 px tall that draws a huge "R" over the saved page). It is
# the browser's, not StubHub's, so it is removed before measuring. Nothing else is removed.
CLEAN = r"""() => {
  const removed = {}, drop = (kind, n) => { if (n && n.isConnected) { n.remove(); removed[kind] = (removed[kind] || 0) + 1; } };
  for (const n of [...document.querySelectorAll('body > div')]) if (n.shadowRoot && /Rakuten/i.test(n.shadowRoot.innerHTML)) drop('browser-extension overlay (Rakuten Cash Back)', n);
  for (const n of [...document.querySelectorAll('body > div')]) if (!n.shadowRoot && (n.getAttribute('style') || '').replace(/\s/g, '') === 'all:initial!important;' && !n.childNodes.length) drop('empty extension host', n);
  return removed;
}"""

# The one blur treatment of the published reference pictures (after measuring); returns {kind: count}.
BLUR = r"""() => {
  const out = {}, blur = (kind, n) => { n.style.setProperty('filter', 'blur(10px)', 'important'); out[kind] = (out[kind] || 0) + 1; };
  // Personalised areas of a signed-in page: the section a heading names (Recently viewed, Your favourite team, For you,
  // followed or saved items ...), climbing to the largest ancestor that is still one section (at most 460 px tall, never
  // <main> or <body>), and every location picker or chip (with the locate arrow beside it).
  const PERSONAL = /^(recently (viewed|played|watched|visited|searched)|your (favou?rite|teams?|events?|tickets?|orders?|history|recommendations?|watchlist|saved|following)\b.*|for you|recommended for you|picked for you|based on your .*|because you .*|continue (watching|listening)|following|followed (podcasts?|teams?|artists?|events?)|watchlist|saved (events?|items?|searches)|my (watchlist|diary|favou?rites|library|teams))$/i;
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let t;
  while ((t = w.nextNode())) {
    const text = t.nodeValue.trim();
    if (!text || text.length > 60 || !PERSONAL.test(text) || !t.parentElement) continue;
    let n = t.parentElement;
    while (n.parentElement && !/^(MAIN|BODY|HTML)$/.test(n.parentElement.tagName)) {
      const pr = n.parentElement.getBoundingClientRect();
      if (pr.height > 460 || pr.width > 1300) break;
      n = n.parentElement;
    }
    if (!n.hasAttribute('data-blur-done')) { blur('personalised area', n); n.setAttribute('data-blur-done', ''); }
  }
  for (const b of document.querySelectorAll('[data-testid*="location" i], [aria-label*="location" i], [aria-label*="city" i]')) {
    let n = b;
    while (n.parentElement && n.parentElement.getBoundingClientRect().width <= 160 && n.parentElement.getBoundingClientRect().height <= 44) n = n.parentElement;
    if (n.closest('[data-blur-done]') || n.querySelector('[data-blur-done]') || !n.getClientRects().length) continue;
    blur('location picker', n); n.setAttribute('data-blur-done', '');
  }
  for (const n of document.querySelectorAll('img, picture, video, canvas, iframe')) blur('picture', n);
  for (const n of document.querySelectorAll('body *')) {
    if (/^(IMG|PICTURE|VIDEO|CANVAS|IFRAME)$/.test(n.tagName)) continue;
    const r = n.getBoundingClientRect();
    if (r.width >= 12 && r.height >= 12 && (getComputedStyle(n).backgroundImage || '').includes('url(')) blur('background picture', n);
  }
  for (const n of document.querySelectorAll('[class*="avatar" i], [class*="profile" i], [class*="userName" i], [class*="user-name" i], [aria-label*="profile" i], [aria-label*="account" i]')) {
    if (n.closest('[data-blur-done]') || !n.getClientRects().length) continue;
    blur('the account', n); n.setAttribute('data-blur-done', '');
  }
  // The event page's account avatar is an inline SVG (a head and shoulders) in the right of the top bar, with no label.
  for (const n of document.querySelectorAll('svg')) {
    const r = n.getBoundingClientRect();
    if (r.top < 100 && r.left > 1200 && r.width >= 20 && n.querySelector('ellipse') && !n.closest('[data-blur-done]')) { blur('the account', n); n.setAttribute('data-blur-done', ''); }
  }
  return out;
}"""

EAGER = "() => Promise.all([...document.images].map(i => {i.loading = 'eager'; return i.decode().catch(() => {});}))"


async def turnrow_idle(page):
    await page.wait_for_function("() => { const a = document.querySelector('#app'); return a && a.getAttribute('aria-busy') === 'false' && Number(a.dataset.renders) > 0; }", timeout=60000)
    await page.wait_for_timeout(APP_SETTLE)


async def bot_check(page):
    seen = await page.evaluate("() => (document.title + ' ' + (document.body ? document.body.innerText : '')).slice(0, 2000)")
    return bool(CHALLENGE.search(seen))


async def main(side, out, shots, source=None, mhtml=None, only=None):
    pairs = [p for p in PAGES if not only or p[0] == only]
    if only and not pairs:
        sys.exit(f"--only {only}: no such pair")
    os.makedirs(shots, exist_ok=True)
    rel = os.path.relpath(shots, os.path.dirname(os.path.abspath(out)))
    got, cleaning = {}, {}
    async with async_playwright() as pw:
        browser = await pw.chromium.launch(channel="chrome", headless=True)
        page = await (await browser.new_context(**DESKTOP)).new_page()
        base = None
        if side == "app":
            await load(page, source, APP_SETTLE)  # the access URL opens the session, as --first does
            await turnrow_idle(page)
            base = source.split("#")[0]
        for name, stub, route in pairs:
            note = ""
            try:
                await page.goto("about:blank")
                if side == "ref":
                    saved = os.path.join(mhtml, name + ".mhtml")
                    if not os.path.exists(saved):
                        got[name] = {"facts_version": 9, "url": stub, "measurement_error": f"needs the saved page {name}.mhtml (--mhtml DIR)"}
                        print(f"{name}: not measured: needs {name}.mhtml", flush=True)
                        continue
                    url = "file://" + os.path.abspath(saved)
                    await load(page, url, REF_SETTLE)
                    if await bot_check(page):
                        title = (await page.title()).strip()[:60]
                        got[name] = {"facts_version": 9, "url": os.path.basename(url), "measurement_error": f'the page is a bot check or queue, not the page itself (title "{title}")'}
                        print(f'{name}: not measured: bot check, title "{title}"', flush=True)
                        continue
                    raw = await page.evaluate(FACTS)
                    removed = await page.evaluate(CLEAN)
                    await page.wait_for_timeout(500)
                    facts = await page.evaluate(FACTS)
                    facts["url"] = os.path.basename(url)  # a saved page is named by its file name only
                    blurred = await page.evaluate(BLUR)
                    keys = ("top", "side", "columns", "content", "cards", "rows", "pictures")
                    cleaning[name] = {"url": facts["url"], "removed": removed,
                                      "changed": {k: {"raw": raw.get(k), "clean": facts.get(k)} for k in keys if raw.get(k) != facts.get(k)},
                                      "blurred_in_picture": blurred}
                    note = "removed " + (", ".join(f"{v} {k}" for k, v in removed.items()) or "nothing") + "; blurred " + ", ".join(f"{v} {k}" for k, v in blurred.items())
                    await page.wait_for_timeout(300)
                else:
                    await load(page, base + route, APP_SETTLE)
                    await turnrow_idle(page)
                    if name in CLICK:
                        await page.click(CLICK[name][0])
                        await page.wait_for_selector(CLICK[name][1], state="visible", timeout=10000)
                        await page.wait_for_timeout(APP_SETTLE)
                    facts = await page.evaluate(FACTS)
                    await page.evaluate(EAGER)
                    await page.wait_for_timeout(500)
                    note = "as loaded"
                await shoot(page, os.path.join(shots, shot_name(name)), facts)
                facts["shot"] = os.path.join(rel, shot_name(name))
                if side == "app":
                    facts["url"] = route  # the Host's port changes from run to run; the route is the page
                got[name] = facts
                title = (await page.title()).strip()[:60]
                print(f'{summary(name, facts)}  title "{title}"  ({note})', flush=True)
            except Exception as e:
                got[name] = {"facts_version": 9, "url": route, "measurement_error": f"{type(e).__name__} {e}"[:200]}
                print(f"{name}: not measured: {got[name]['measurement_error']}", flush=True)
        await browser.close()

    def write_merged(path, new):
        data = {**json.load(open(path)), **new} if only and os.path.exists(path) else new
        with open(path, "w") as fh:
            json.dump(data, fh, indent=1)
            fh.write("\n")
    write_merged(out, got)
    if side == "ref":
        write_merged(os.path.splitext(out)[0] + ".cleaning.json", cleaning)


if __name__ == "__main__":
    argv = sys.argv[1:]
    mhtml = only = None
    for flag in ("--only", "--mhtml"):
        if flag in argv:
            i = argv.index(flag)
            val = argv[i + 1]
            del argv[i:i + 2]
            if flag == "--only":
                only = val
            else:
                mhtml = val
    if not (argv and ((argv[0] == "ref" and len(argv) == 3 and mhtml) or (argv[0] == "app" and len(argv) == 4))):
        sys.exit(__doc__)
    asyncio.run(main(*argv, mhtml=mhtml, only=only))
