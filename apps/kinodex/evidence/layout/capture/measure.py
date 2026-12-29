#!/usr/bin/env python3
"""Measure Kinodex's layout pairs with the skill's own FACTS, load, shoot and shot_name (scripts/layout_facts.py).

    python3 measure.py ref OUT.json SHOTS_DIR --mhtml DIR [--only NAME]
    python3 measure.py app OUT.json SHOTS_DIR ACCESS_URL [--only NAME]

--only NAME measures that one pair and replaces only its entry in OUT (and in OUT.cleaning.json for ref); every other
entry stays as it was.

Run from the repository root with Playwright 1.56 and installed Google Chrome (channel "chrome", headless): it imports
the skill's unmodified scripts from skills/env/skills/gui-layout-compare/scripts (or from LAYOUT_SCRIPTS) and measures
at 1360x900 on both sides. It writes the JSON shape of layout_facts.py.

ref: the thirteen IMDb, Letterboxd and JustWatch pages of PAGES, from pages the contributor saved by hand as MHTML
(DIR/<name>.mhtml, "Save as, Webpage, Single File"; they stay outside the repository and are named by file name only).
The Letterboxd pages were saved signed in. The script never loads the original sites itself. It prints each page's title.
Before measuring it removes what is not the page (CLEAN: IMDb's advertising slots; a browser-extension overlay if one
is present) and records each removal and the facts it changed in OUT.cleaning.json. After measuring, and in the
picture only, it blurs with one CSS filter, blur(10px) (BLUR): every picture (<img>, <picture>, <video>, <canvas>,
<iframe>, background pictures: posters, stills, avatars) and everything personal or personalised to the contributor's
account: the signed-in Letterboxd account chip, the "YOU" column of a diary, the list page's "You've watched" panel,
members' and reviewers' names on Letterboxd, JustWatch's "My Services" line, service chips, region picker and account
icon, and IMDb's "Recently viewed" section. The facts are measured before it, so it changes no fact and no score.
Interface text, titles, dates, ratings and prices stay readable.

A pair may name filter chips to click after its route opens (CLICKS): Where to watch keeps its filters in the page, not in
the address, and both start on (My services, My watchlist). The watch-title pair turns both off, so that one title's
offers across every service show, as JustWatch's title page does.

app: Kinodex's pages on the public Web Host, opened through the access URL the Host prints, in the evaluation dataset at
its clock (2026-12-01T09:00-08:00, Dana Marsh's account). Each route is opened directly; pictures are decoded before
the picture is taken.
"""
import asyncio, json, os, sys
sys.path.insert(0, os.environ.get("LAYOUT_SCRIPTS", "skills/env/skills/gui-layout-compare/scripts"))
from layout_facts import FACTS, CHALLENGE, load, shoot, shot_name, summary  # noqa: E402
from playwright.async_api import async_playwright  # noqa: E402

DESKTOP = {"viewport": {"width": 1360, "height": 900}, "device_scale_factor": 1}
REF_SETTLE, APP_SETTLE = 2500, 1500

# Pair name -> (original page as saved: the address pattern, Kinodex route). The names are the GUI evidence's.
PAGES = [
    ("title", "https://www.imdb.com/title/tt0111161/", "#/title/tt-moana"),
    ("title-series", "https://www.imdb.com/title/tt0903747/", "#/title/tt-the-pitt"),
    ("credits", "https://www.imdb.com/title/tt0111161/fullcredits/", "#/title/tt-moana/credits"),
    ("person", "https://www.imdb.com/name/nm0000209/", "#/person/pp-0381"),
    ("search", "https://www.imdb.com/find/?q=lighthouse&s=tt", "#/titles/harry"),
    ("guide", "https://www.imdb.com/title/tt0111161/parentalguide/", "#/title/tt-moana/guide"),
    ("episodes", "https://www.imdb.com/title/tt0903747/episodes/?season=1", "#/title/tt-the-pitt/episodes/1"),
    ("watch-search", "https://www.justwatch.com/us/search?q=shawshank", "#/watch/destiny"),
    ("watch-title", "https://www.justwatch.com/us/movie/the-shawshank-redemption", "#/watch/pikachu", ("My services", "My watchlist")),
    ("diary", "https://letterboxd.com/<member>/films/diary/", "#/diary"),
    ("lists", "https://letterboxd.com/<member>/lists/", "#/lists"),
    ("list", "https://letterboxd.com/<member>/list/<ranked-list>/", "#/list/ls-01"),
    ("reviews", "https://letterboxd.com/film/the-shawshank-redemption/reviews/by/activity/", "#/reviews"),
    ("watchlist", "https://letterboxd.com/<member>/watchlist/", "#/watchlist"),
]

# Removes what is not the page; returns {kind: count}. IMDb's advertising slots (a 250 px black .nas-slot under the
# top bar, and the fixed adhesion ad at the foot of the window) and, on Letterboxd, the fixed ad rail at the foot of the
# window and the corner video ad (the Playwire tags .pw-tag inside fixed boxes) are not content. A browser-extension
# overlay (a shadow-DOM host appended to <body>) would be removed too; none of the 14 saved pages has one.
CLEAN = r"""() => {
  const removed = {}, drop = (kind, n) => { if (n && n.isConnected) { n.remove(); removed[kind] = (removed[kind] || 0) + 1; } };
  for (const n of [...document.querySelectorAll('.nas-slot')]) drop('IMDb advertising slot', n);
  for (const n of [...document.querySelectorAll('[class*="DesktopAdhesionAdSlot"]')]) drop('IMDb adhesion ad', n);
  for (const n of [...document.querySelectorAll('#pw-oop-bottom_rail')]) drop('Letterboxd bottom ad rail', n);
  for (const n of [...document.querySelectorAll('.pw-corner-ad-video')]) drop('Letterboxd corner video ad', n);
  for (const n of [...document.querySelectorAll('body > div')]) if (n.shadowRoot) drop('browser-extension overlay', n);
  return removed;
}"""

# The one blur treatment of the published reference pictures (after measuring); returns {kind: count}.
BLUR = r"""(re) => {
  const out = {}, blur = (kind, n) => { if (n.closest('[data-blur-done]') && n.closest('[data-blur-done]') !== n) return; n.style.setProperty('filter', 'blur(10px)', 'important'); n.setAttribute('data-blur-done', ''); out[kind] = (out[kind] || 0) + 1; };
  const hide = (kind, sel) => { for (const n of document.querySelectorAll(sel)) if (n.getClientRects().length) blur(kind, n); };
  // Personal and personalised first, so a picture inside them is counted once, under its reason.
  hide('the signed-in Letterboxd account (name and avatar)', '.nav-account');
  hide('the "YOU" column of a diary (the signed-in account\'s own marks)', 'table.diary-table th.col-actions, table.diary-table td.col-actions, table.diary-table td.td-actions');
  hide("the list page's 'You've watched' panel", '.progress-panel, .list-progress, .js-list-progress');
  hide('Letterboxd member and reviewer names', '.person-summary .name, .person-summary strong, .attribution-detail .displayname, .attribution .name');
  hide('JustWatch "My Services" filter line', '.search-header h3 span');
  hide("JustWatch's selected-services chips and filters", '.filters-right__icon, .providers-button');
  hide('JustWatch region picker', '.country-switcher__button, .country-switcher__wrapper');
  for (const n of document.querySelectorAll('.navbar button, .navbar a, .navbar [class*="user" i], .navbar [class*="account" i]')) {
    const r = n.getBoundingClientRect();
    if (r.top < 70 && r.left > 1180 && r.width > 0) blur('JustWatch account icon and menu', n);
  }
  hide('IMDb "Recently viewed"', 'section[class*="recently-v" i], .recently-viewed');
  // A member whose public page was saved (the watchlist): any element whose own text, alt, title or label holds the member's name.
  // The name is given on the command line of the capture (PRIVATE_NAME_RE), never stored here.
  if (re !== '(?!)') {
    const rx = new RegExp(re, 'i');
    for (const n of document.querySelectorAll('body *')) {
      const own = [...n.childNodes].filter(c => c.nodeType === 3).map(c => c.textContent).join(' ');
      if (rx.test(own) || rx.test([n.getAttribute('aria-label'), n.getAttribute('title'), n.getAttribute('alt')].join(' '))) blur("the saved member's name", n);
    }
  }
  for (const n of document.querySelectorAll('img, picture, video, canvas, iframe')) blur('picture', n);
  for (const n of document.querySelectorAll('body *')) {
    if (/^(IMG|PICTURE|VIDEO|CANVAS|IFRAME)$/.test(n.tagName)) continue;
    const r = n.getBoundingClientRect();
    if (r.width >= 12 && r.height >= 12 && (getComputedStyle(n).backgroundImage || '').includes('url(')) {
      // A background that is a picture by itself is blurred. One behind text or other pictures (a page wrapper, a hero) is
      // taken off instead: blurring it would blur everything on it, and wipe the page.
      if (!(n.textContent || '').trim() && !n.querySelector('img, picture, video, canvas')) blur('background picture', n);
      else { n.style.setProperty('background-image', 'none', 'important'); out['background picture behind text, taken off'] = (out['background picture behind text, taken off'] || 0) + 1; }
    }
  }
  return out;
}"""

EAGER = "() => Promise.all([...document.images].map(i => {i.loading = 'eager'; return i.decode().catch(() => {});}))"


async def kinodex_idle(page):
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
            await kinodex_idle(page)
            base = source.split("#")[0]
        for name, orig, route, *clicks in pairs:
            note = ""
            try:
                await page.goto("about:blank")
                if side == "ref":
                    saved = os.path.join(mhtml, name + ".mhtml")
                    if not os.path.exists(saved):
                        got[name] = {"facts_version": 9, "url": orig, "measurement_error": f"needs the saved page {name}.mhtml (--mhtml DIR)"}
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
                    blurred = await page.evaluate(BLUR, os.environ.get("PRIVATE_NAME_RE", r"(?!)"))
                    keys = ("top", "side", "columns", "content", "cards", "rows", "pictures")
                    cleaning[name] = {"url": facts["url"], "removed": removed,
                                      "changed": {k: {"raw": raw.get(k), "clean": facts.get(k)} for k in keys if raw.get(k) != facts.get(k)},
                                      "blurred_in_picture": blurred}
                    note = "removed " + (", ".join(f"{v} {k}" for k, v in removed.items()) or "nothing") + "; blurred " + ", ".join(f"{v} {k}" for k, v in blurred.items())
                    await page.wait_for_timeout(300)
                else:
                    await load(page, base + route, APP_SETTLE)
                    await kinodex_idle(page)
                    for chip in (clicks[0] if clicks else ()):  # a state with no address of its own: a filter or a toggle of the page
                        before = await page.evaluate("() => Number(document.querySelector('#app').dataset.renders)")
                        await page.get_by_role("button", name=chip, exact=True).click()
                        await page.wait_for_function("(n) => Number(document.querySelector('#app').dataset.renders) > n", arg=before, timeout=60000)
                        await kinodex_idle(page)
                    if clicks and clicks[0]:  # the pointer rests on the last chip and would draw it as hovered: move it off the page
                        await page.mouse.move(1, 899)
                        await page.evaluate("() => document.activeElement && document.activeElement.blur()")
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
