#!/usr/bin/env python3
"""Measure Tidepool's layout pairs with the skill's own FACTS, load, shoot and shot_name (scripts/layout_facts.py).

    python3 measure.py ref OUT.json SHOTS_DIR --mhtml DIR [--only NAME]
    python3 measure.py app OUT.json SHOTS_DIR ACCESS_URL [--only NAME]

--only NAME measures that one pair and replaces only its entry in OUT (and in OUT.cleaning.json); every other entry
stays as it was.

Run from the repository root with Playwright 1.56 and installed Google Chrome (channel "chrome", headless). It imports
the skill's unmodified scripts from skills/env/skills/gui-layout-compare/scripts (or from LAYOUT_SCRIPTS) and measures
at 1360x900, the viewport of the GUI evidence. It writes the JSON shape of layout_facts.py: each pair's facts, or a
measurement_error, and the path of its picture relative to OUT.json.

ref: the 14 original pages, all saved by hand as MHTML (DIR/<NAME>.mhtml, or DIR/<FILES[NAME]>.mhtml, "Save as, Webpage, Single File"; Spotify's
and Pocket Casts' signed-in pages and the public Apple Podcasts pages). The MHTML files stay
outside the repository. A page is named by its file name only. Before measuring, the script removes what is not the
page, and records each removal and what it changed in OUT.cleaning.json:
  - the cookie-consent bar of pocketcasts.com ("As an open source company, we take your privacy seriously ...");
  - plans only (Spotify Premium, saved at https://www.spotify.com/us/premium/#plans): the page's sections above its plan
    chooser (the element with id "plans"), so that the plan cards, which sit about 13,000 px down the marketing page, are
    in the first 2,400 px the skill measures. The site's top bar stays. This is an edit of the reference, recorded with
    what it changed; Tidepool's #/plan page is not changed for it.
After measuring and before the picture, the script blurs, in the picture only (so no fact and no score changes):
  - every third-party photo and piece of artwork: <img>, <picture>, <video>, <canvas>, <iframe>, and each element with
    a background image (covers, artist photographs, show art, the Pocket Casts account's photograph);
  - everything that carries the account holder's name or avatar (the account button is also filled with a flat colour,
    so its initials cannot be read through the blur): any element whose text, aria-label, title or alt
    contains the name (Spotify's library entry "Playlist . <name>", the playlist's owner, the account button) and the
    account button itself (Spotify's user widget).
After the blur, personalised areas are covered with an opaque flat box (COVER below): Spotify's Your Library sidebar, the
account buttons (also the profile button of spotify.com's own site, which the signed-in Premium page shows), the Home shelves made for the account, follow and save state, the plan, account and billing groups of
Spotify's account overview, and Pocket Casts' followed shows, queue, new episodes and player bar.
Apple Podcasts, signed in (the Library page): each followed show's tile and the account's name and picture are covered.
App pictures are Commons photographs and are not blurred.

app: Tidepool's pages on the public Web Host, opened through the access URL the Host prints, in the evaluation
dataset at its clock (Nov. 24, 2026, 7:00 PM Pacific), in Priya's account. Each route is opened directly; lazy pictures
are loaded before the picture is taken.
"""
import asyncio, json, os, re, sys
sys.path.insert(0, os.environ.get("LAYOUT_SCRIPTS", "skills/env/skills/gui-layout-compare/scripts"))
from layout_facts import FACTS, CHALLENGE, load, shoot, shot_name, summary  # noqa: E402
from playwright.async_api import async_playwright  # noqa: E402

DESKTOP = {"viewport": {"width": 1360, "height": 900}, "device_scale_factor": 1}
REF_SETTLE, APP_SETTLE = 2500, 1500

# Pair name -> (original page's address, Tidepool route). The names are the GUI evidence's.
PAGES = [
    ("home", "https://open.spotify.com/", "#/home"),
    ("playlist", "https://open.spotify.com/playlist/<the account's own playlist>", "#/playlist/pl-family-car"),
    ("album", "https://open.spotify.com/album/<an album>", "#/album/alb-saltline-1"),
    ("artist", "https://open.spotify.com/artist/<an artist>", "#/artist/art-saltline"),
    ("track", "https://open.spotify.com/track/<a track>", "#/track/tr-saltline-01"),
    ("search-all", "https://open.spotify.com/search/harbor", "#/search/HAIM"),
    ("search-shows", "https://open.spotify.com/search/harbor/podcastAndEpisodes", "#/search/a/podcasts"),
    ("show", "https://podcasts.apple.com/us/podcast/the-daily/id1200361736", "#/show/show-fieldnotes"),
    ("episode", "https://podcasts.apple.com/us/podcast/topic-287-safe-travels-in-disney/id1503198324?i=1000737577929", "#/episode/ep-fieldnotes-112"),
    ("upnext", "https://pocketcasts.com/podcast/99-invisible/<account id>", "#/upnext"),
    ("podcasts", "https://podcasts.apple.com/us/library/shows", "#/library/podcasts"),
    ("new-releases", "https://pocketcasts.com/new-releases", "#/notifications"),
    ("plan", "https://www.spotify.com/us/family/", "#/family"),
    ("plans", "https://www.spotify.com/us/premium/#plans", "#/plan"),
]
# The saved file of a pair, when it is not <pair>.mhtml (the contributor's replacement captures of 2026-12-06).
FILES = {"playlist": "playlist-new", "podcasts": "podcasts-apple-library", "plan": "plan-family", "plans": "plans-a"}
# The account holder's name, as it appears in the saved pages (given on the command line of the capture, not stored here).
NAME = re.compile(os.environ.get("PRIVATE_NAME_RE", r"(?!)"), re.I)

CLEAN = r"""(name) => {
  const removed = {};
  // plans: keep the site's top bar (outside <main>) and the plan chooser; inside <main>, remove everything laid out before
  // the chooser (the hero and the feature sections). A background laid over the chooser's section (absolutely
  // positioned) stays, since it does not move the chooser.
  const chooser = name === 'plans' && document.getElementById('plans');
  const main = chooser && chooser.closest('main');
  if (chooser && main) {
    for (let n = chooser; n && n !== main; n = n.parentElement) {
      for (const sib of [...n.parentElement.children]) {
        if (sib === n) break;
        if (/^(SCRIPT|STYLE|LINK|META)$/.test(sib.tagName) || /^(absolute|fixed)$/.test(getComputedStyle(sib).position)) continue;
        sib.remove(); removed['section above the plan chooser'] = (removed['section above the plan chooser'] || 0) + 1;
      }
    }
    window.scrollTo(0, 0);
  }
  for (const n of [...document.querySelectorAll('div, section, aside')]) {
    if (n.isConnected && /As an open source company, we take your privacy seriously/.test(n.textContent || '') && n.textContent.length < 900) {
      n.remove(); removed['cookie-consent bar'] = (removed['cookie-consent bar'] || 0) + 1; break;
    }
  }
  return removed;
}"""

BLUR = r"""(re) => {
  const rx = new RegExp(re, 'i'), out = {}, blur = (kind, n) => { n.style.setProperty('filter', 'blur(10px)', 'important'); out[kind] = (out[kind] || 0) + 1; };
  for (const n of document.querySelectorAll('img, picture, video, canvas, iframe')) blur('picture', n);
  for (const n of document.querySelectorAll('body *')) {
    if (/^(IMG|PICTURE|VIDEO|CANVAS|IFRAME)$/.test(n.tagName)) continue;
    const r = n.getBoundingClientRect();
    if (r.width >= 12 && r.height >= 12 && (getComputedStyle(n).backgroundImage || '').includes('url(')) blur('background picture', n);
  }
  for (const n of document.querySelectorAll('[data-testid="user-widget-link"], [data-testid^="user-widget"], [aria-label="Profile"]:not(a)')) { blur('the account button', n); n.style.setProperty('background', '#2a2a2a', 'important'); for (const c of n.querySelectorAll('*')) c.style.setProperty('visibility', 'hidden', 'important'); n.style.setProperty('color', 'transparent', 'important'); }
  if (re !== '(?!)') {
    for (const n of document.querySelectorAll('body *')) {
      const own = [...n.childNodes].filter(c => c.nodeType === 3).map(c => c.textContent).join(' ');
      const attrs = [n.getAttribute('aria-label'), n.getAttribute('title'), n.getAttribute('alt')].join(' ');
      if (rx.test(own) || rx.test(attrs)) blur("the account holder's name", n);
    }
  }
  return out;
}"""

# Personalised areas are covered with a flat, opaque box (not blurred) in the picture only, after the facts were taken, so
# no fact and no score changes. A cover is a <div> laid over the element's box; the element itself is left as it is.
COVER = r"""() => {
  const out = {}, bump = k => { out[k] = (out[k] || 0) + 1; };
  // The element's box (a shelf's box also takes in its scrolling row), clipped by every ancestor that clips (a scrolling
  // pane), so a shelf that runs past the pane does not hide the player bar below it.
  const box = n => {
    let l = Infinity, t = Infinity, rr = -Infinity, bb = -Infinity;
    for (const e of [n, ...n.querySelectorAll('[data-testid="carousel-scroller"]')]) {
      const r = e.getBoundingClientRect();
      if (r.width < 1 || r.height < 1) continue;
      l = Math.min(l, r.left); t = Math.min(t, r.top); rr = Math.max(rr, r.right); bb = Math.max(bb, r.bottom);
    }
    for (let a = n.parentElement; a && a !== document.documentElement; a = a.parentElement) {
      const c = getComputedStyle(a);
      if (/(hidden|auto|scroll|clip)/.test(c.overflowX + c.overflowY)) {
        const r = a.getBoundingClientRect();
        l = Math.max(l, r.left); t = Math.max(t, r.top); rr = Math.min(rr, r.right); bb = Math.min(bb, r.bottom);
      }
    }
    return {left: l, top: t, width: rr - l, height: bb - t};
  };
  const cover = (n, kind, round, onTop) => {
    const r = box(n);
    if (!(r.width >= 4 && r.height >= 4)) return;
    // Only what is on top at its centre: a page behind an open panel (Up Next) is not in the picture, so it gets no cover.
    const top = document.elementFromPoint(Math.min(innerWidth - 1, Math.max(0, r.left + r.width / 2)), Math.min(innerHeight - 1, Math.max(0, r.top + r.height / 2)));
    if (onTop && (!top || !(n === top || n.contains(top) || top.contains(n)))) return;
    const d = document.createElement('div');
    d.setAttribute('data-cover', kind);
    // style.setProperty, not cssText or a style attribute: the saved pages' Content Security Policy blocks those.
    // display and visibility are set because a saved page's own rules can hide an element added to its body.
    const css = {display: 'block', visibility: 'visible', opacity: '1', position: 'absolute', left: (r.left + scrollX) + 'px', top: (r.top + scrollY) + 'px', width: r.width + 'px', height: r.height + 'px', background: '#3a3a3a', 'z-index': '2147483647', 'pointer-events': 'none', 'border-radius': round ? '50%' : '0'};
    for (const k in css) d.style.setProperty(k, css[k], 'important');
    document.body.appendChild(d); bump(kind);
  };
  const PERSONAL = /for you|you might|recent|your |made for|jump back|because you|based on|continue|more like|picked/i;
  // Spotify's player: the Your Library sidebar and its entries, the account button, the shelves made for the account.
  for (const n of document.querySelectorAll('#Desktop_LeftSidebar_Id, [data-testid="left-sidebar"]')) cover(n, 'Your Library sidebar');
  for (const n of document.querySelectorAll('[data-testid="user-widget-link"]')) cover(n, 'account button', true);
  // spotify.com's own site (the Premium page), signed in: its profile button.
  for (const n of document.querySelectorAll('button[aria-controls="profileMenu"]')) cover(n, 'account button', true);
  for (const s of document.querySelectorAll('[data-testid="component-shelf"]')) {
    const h = s.querySelector('h1, h2, h3, [role="heading"]');
    if (h && PERSONAL.test(h.textContent)) cover(s, 'shelf made for the account');
  }
  // Spotify's follow and save state of the account.
  for (const n of document.querySelectorAll('button, [role="button"]')) {
    const t = (n.textContent || '') + ' ' + (n.getAttribute('aria-label') || '');
    if (/^\s*(following|unfollow|saved|liked)\b/i.test(t) || /remove (.* )?from (your library|liked songs)|^unfollow/i.test(t)) cover(n, 'follow or save state');
  }
  // Spotify's account overview: the plan card, the account, payment, security and advertising groups.
  for (const n of document.querySelectorAll('[data-testid="compact-plan-card"], [data-testid^="menu-group-"]')) cover(n, 'plan, account and billing area');
  // Pocket Casts: the account photograph, the followed shows, the queue and the new episodes of followed shows.
  for (const n of document.querySelectorAll('[class*="_profileWrapper"]')) cover(n, 'account button', true);
  for (const n of document.querySelectorAll('[class*="_tileWrapper"], [class*="_episodeInfo"], [class*="_episodeThumbnail"], [class*="_podcastHeader"], [class*="_podcastDetails"], [class*="grid-item-image"]')) cover(n, 'followed shows, queue and new episodes', false, true);
  for (const n of document.querySelectorAll('[class*="_layoutFooter"]')) cover(n, 'player bar (what is playing)');
  // Apple Podcasts, signed in: the account's name and picture, and the shows of its Library (each tile, with its title and update time).
  // Only when the account menu is there, so the public show and episode pages, saved signed out, are left as they are.
  const signedIn = document.querySelector('.account-menu [data-testid="account-menu-trigger"], .account-menu .user__name');
  if (signedIn) {
    for (const n of document.querySelectorAll('.account-menu')) cover(n, 'account button', true);
    for (const n of document.querySelectorAll('li.grid-item')) cover(n, 'followed show');
  }
  return out;
}"""

EAGER = "() => Promise.all([...document.images].map(i => {i.loading = 'eager'; return i.decode().catch(() => {});}))"


async def tidepool_idle(page):
    await page.wait_for_function("() => { const a = document.querySelector('#app'); return a && a.getAttribute('aria-busy') === 'false' && Number(a.dataset.renders) > 0; }", timeout=60000)
    await page.wait_for_timeout(APP_SETTLE)


def changed(raw, clean):
    keys = ("top", "side", "columns", "content", "cards", "rows", "pictures")
    return {k: {"raw": raw.get(k), "clean": clean.get(k)} for k in keys if raw.get(k) != clean.get(k)}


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
            await tidepool_idle(page)
            base = source.split("#")[0]
        for name, original, route in pairs:
            note = ""
            try:
                await page.goto("about:blank")
                if side == "ref":
                    saved = os.path.join(mhtml, FILES.get(name, name) + ".mhtml")
                    if not os.path.exists(saved):
                        raise FileNotFoundError(saved)
                    await load(page, "file://" + os.path.abspath(saved), REF_SETTLE)
                    seen = await page.evaluate("() => (document.title + ' ' + (document.body ? document.body.innerText : '')).slice(0, 2000)")
                    if CHALLENGE.search(seen):
                        raise RuntimeError("the page is a bot check or queue, not the page itself")
                    raw = await page.evaluate(FACTS)
                    removed = await page.evaluate(CLEAN, name)
                    await page.wait_for_timeout(500)
                    facts = await page.evaluate(FACTS)
                    facts["url"] = name + ".mhtml"  # a saved page is named by its file name only
                    cleaning[name] = {"url": facts["url"], "removed": removed, "changed": changed(raw, facts)}
                    note = "removed " + (", ".join(f"{v} {k}" for k, v in removed.items()) or "nothing")
                    blurred = await page.evaluate(BLUR, NAME.pattern)
                    cleaning[name]["blurred_in_picture"] = blurred
                    covered = await page.evaluate(COVER)
                    cleaning[name]["covered_in_picture"] = covered
                    note += "; blurred " + (", ".join(f"{v} {k}" for k, v in blurred.items()) or "nothing")
                    note += "; covered " + (", ".join(f"{v} {k}" for k, v in covered.items()) or "nothing")
                    await page.wait_for_timeout(300)
                else:
                    await load(page, base + route, APP_SETTLE)
                    await tidepool_idle(page)
                    facts = await page.evaluate(FACTS)
                    await page.evaluate(EAGER)
                    await page.wait_for_timeout(500)
                    facts["url"] = route  # the Host's port changes from run to run; the route is the page
                    note = "as loaded"
                await shoot(page, os.path.join(shots, shot_name(name)), facts)
                facts["shot"] = os.path.join(rel, shot_name(name))
                got[name] = facts
                title = (await page.title()).strip()[:60]
                print(f'{summary(name, facts)}  title "{title}"  ({note})', flush=True)
            except Exception as e:
                got[name] = {"facts_version": 9, "url": name + ".mhtml" if side == "ref" else route, "measurement_error": f"{type(e).__name__} {e}"[:200]}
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
