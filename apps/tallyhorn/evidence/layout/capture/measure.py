#!/usr/bin/env python3
"""Measure Tallyhorn's layout pairs with the skill's own FACTS, load, shoot and shot_name (scripts/layout_facts.py).

    python3 measure.py ref    OUT.json SHOTS_DIR [--phone] [--mhtml DIR]
    python3 measure.py app    OUT.json SHOTS_DIR ACCESS_URL [INJURY_ACCESS_URL] [--phone]
    python3 measure.py before OUT.json SHOTS_DIR ACCESS_URL [--phone]     (SHOTS_DIR "-": no pictures)

Run from the repository root with Playwright 1.56 and installed Google Chrome (channel "chrome", headless): it imports
the skill's unmodified scripts from skills/env/skills/gui-layout-compare/scripts (or from LAYOUT_SCRIPTS) and
measures at 1360x900, the viewport of the GUI evidence, or at 390x844 with --phone. It writes the JSON shape of
layout_facts.py: each pair's facts, or a measurement_error, and the path of its picture relative to OUT.json.

ref: ESPN's public NBA pages, live, signed out (the URLs in PAGES). Before measuring, the script removes what is not
the page, and records each removal and what it changed in the facts in OUT.cleaning.json:
  - the transparent 99999 x 99999 SVG <img> that ESPN stretches over the window from <body> (a viewport probe, not
    content; the skill counts it as a picture covering the first window);
  - the advertising slots (Google ad iframes in ESPN's .Ad containers and ad-slot-* wrappers);
  - the Taboola sponsored feed under the page (its thumbnails count as pictures, its rows as a list);
  - the OneTrust consent layer.
ESPN's own pictures (news and video thumbnails in its right rail, team logos, player headshots) stay for the
measurement. A page that shows a bot check, a queue or "Access Denied" is kept with measurement_error, as the skill
does; nothing works around it. With --mhtml DIR, a pair whose page was saved by hand as DIR/<name>.mhtml (Chrome's
"Save as, Webpage, Single File", signed out) is measured from that file instead, named by its file name only.

After measuring and before the picture, the script blurs, in the picture only, every third-party photo and piece of
artwork and every person's name that is not a listing: each <img>, <picture>, <video>, <canvas> and <iframe> and each
element with a background image (player headshots, team logos, news photos, video thumbnails), each byline or author
line, each news note that credits a reporter by name (ESPN's injury comments, the player page's Rotowire notes) and
each referee's name (the box score's officiating crew). Players' names in the listings stay readable, as team names do. The treatment is one CSS filter, blur(10px), on both viewports. Interface text, headlines, team names and
scores stay readable, and ESPN's interface icons (inline SVG) stay as they are. The facts are measured before it, so
it changes no fact and no score. App pictures are Tallyhorn's own artwork and are not blurred.

app: Tallyhorn's pages on the public Web Host, opened through the access URL the Host prints, in the evaluation
dataset at its clock (Monday 30 November 2026, 12:00 Pacific, Ines Albarran's account). Each route is opened
directly; lazy pictures are loaded before the picture is taken. The injuries pair is measured in a second run of the
same dataset at Sunday 1 November 2026, 12:00 Pacific (INJURY_ACCESS_URL): the dataset never holds more than three
injured players at once, and holds three, on three teams, then; at its own clock it holds one. Without
INJURY_ACCESS_URL the injuries pair is measured in the first run.

before: the same routes, for the package pushed before this round (343d097). It had no injury page; its nearest
equivalent, the Dunmore Wrens' team page with its Injuries list, is measured for that pair (the last column of PAGES).
"""
import asyncio, json, os, sys
sys.path.insert(0, os.environ.get("LAYOUT_SCRIPTS", "skills/env/skills/gui-layout-compare/scripts"))
from layout_facts import FACTS, CHALLENGE, load, shoot, shot_name, summary  # noqa: E402
from playwright.async_api import async_playwright  # noqa: E402

DESKTOP = {"viewport": {"width": 1360, "height": 900}, "device_scale_factor": 1}
PHONE = {"viewport": {"width": 390, "height": 844}, "device_scale_factor": 1}
REF_SETTLE, APP_SETTLE = 2500, 1500
ESPN = "https://www.espn.com"

# Pair name -> (ESPN page, Tallyhorn route[, route in 343d097 when it differs]). The names are the GUI evidence's.
# States: ESPN's scoreboard and box score are of Tuesday 1 December 2026, a day of finals (the day before the
# capture); Tallyhorn's are of Friday 20 November 2026, a day of three finals with box scores. Where to Watch is of
# Wednesday 2 December 2026 before tip-off on both sides (ESPN's on the capture day; Tallyhorn's three games of that
# day seen at its clock, Monday noon Pacific).
PAGES = [
    ("scoreboard", ESPN + "/nba/scoreboard/_/date/20261201", "#/scores/2026-11-20"),
    ("game", ESPN + "/nba/boxscore/_/gameId/401910068", "#/game/g-20261120-grs-cbl"),
    ("standings", ESPN + "/nba/standings", "#/standings"),
    ("schedule", ESPN + "/nba/team/schedule/_/name/gs", "#/club/tm-herons"),
    ("player", ESPN + "/nba/player/_/id/3975/stephen-curry", "#/player/pl-dario-venn"),
    ("watch", ESPN + "/where-to-watch/leagues/nba/_/dates/20261202", "#/watch/2026-12-02"),
    ("injuries", ESPN + "/nba/injuries", "#/injuries", "#/club/tm-wrens"),
    # W2's blackout guide is N/A, so it is in neither list: signed out, nba.com/watch/league-pass-stream redirects to the
    # League Pass purchase page, whose only blackout content is a block about the viewer's own location, and nba.com
    # refuses a scripted browser. ESPN's Where to Watch (watch) covers the channels of a day (README, N/A pairs).
]
# The phone pairs (390 x 844) the proposal promised: the same pages and states.
PHONE_PAIRS = ("scoreboard", "game", "standings")

# Removes what is not the page; returns {kind: count}.
CLEAN = r"""() => {
  const removed = {}, drop = (kind, n) => { if (n && n.isConnected) { n.remove(); removed[kind] = (removed[kind] || 0) + 1; } };
  for (const i of [...document.images]) if (/^data:image\/svg\+xml/.test(i.getAttribute('src') || '') && i.naturalWidth >= 99999) drop('viewport-probe image', i);
  for (const n of [...document.querySelectorAll('.Ad, [id^="ad-slot"], [id^="google_ads_iframe"]')]) drop('ad slot', n);
  for (const n of [...document.querySelectorAll('[id^="taboola"], [class*="taboola" i], .trc_related_container, .trc_rbox_outer')]) drop('Taboola sponsored feed', n);
  for (const n of [...document.querySelectorAll('#onetrust-consent-sdk, #onetrust-banner-sdk')]) drop('OneTrust consent layer', n);
  document.documentElement.style.overflow = ''; document.body.style.overflow = '';
  return removed;
}"""

# The one blur treatment of the published reference pictures (after measuring); returns {kind: count}.
BLUR = r"""() => {
  const out = {}, blur = (kind, n) => { n.style.setProperty('filter', 'blur(10px)', 'important'); out[kind] = (out[kind] || 0) + 1; };
  for (const n of document.querySelectorAll('img, picture, video, canvas, iframe')) blur('picture', n);
  for (const n of document.querySelectorAll('body *')) {
    if (/^(IMG|PICTURE|VIDEO|CANVAS|IFRAME)$/.test(n.tagName)) continue;
    const r = n.getBoundingClientRect();
    if (r.width >= 12 && r.height >= 12 && (getComputedStyle(n).backgroundImage || '').includes('url(')) blur('background picture', n);
  }
  for (const n of document.querySelectorAll('[class*="byline" i], [class*="author" i]')) blur('byline', n);
  // A news note that credits a reporter by name ("…, Brad Rowland of the Locked On Podcast Network reports", "per …"):
  // ESPN's injury comments and the player page's Rotowire notes. The whole note is blurred; player and team names in
  // the listings stay readable.
  const credited = /\breport(s|ed)?\b|\bper [A-Z][a-z]+ [A-Z]|\b[A-Z][a-z]+ [A-Z][\w'’.-]+ of (the )?[A-Z]/;
  for (const n of document.querySelectorAll('td, p, li, div, span')) {
    if (n.querySelector('td, p, li, div, table')) continue;
    const text = n.textContent || '';
    if (text.length > 20 && text.length < 1500 && credited.test(text) && !n.closest('[data-blur-done]')) { blur('note crediting a reporter', n); n.setAttribute('data-blur-done', ''); }
    else if (/^\s*Referee:/.test(text)) blur("referee's name", n);  // the box score's officiating crew
  }
  return out;
}"""

EAGER = "() => Promise.all([...document.images].map(i => {i.loading = 'eager'; return i.decode().catch(() => {});}))"


async def tallyhorn_idle(page):
    await page.wait_for_function("() => { const a = document.querySelector('#app'); return a && a.getAttribute('aria-busy') === 'false' && Number(a.dataset.renders) > 0; }", timeout=60000)
    await page.wait_for_timeout(APP_SETTLE)


async def bot_check(page):
    seen = await page.evaluate("() => (document.title + ' ' + (document.body ? document.body.innerText : '')).slice(0, 2000)")
    return bool(CHALLENGE.search(seen))


def changed(raw, clean):
    """the facts whose value cleaning changed (the README states them)"""
    keys = ("top", "side", "columns", "content", "cards", "rows", "pictures")
    return {k: {"raw": raw.get(k), "clean": clean.get(k)} for k in keys if raw.get(k) != clean.get(k)}


async def main(side, out, shots, source=None, injury_source=None, phone=False, mhtml=None):
    pairs = [p for p in PAGES if not phone or p[0] in PHONE_PAIRS]
    pictures = shots != "-"
    if pictures:
        os.makedirs(shots, exist_ok=True)
        rel = os.path.relpath(shots, os.path.dirname(os.path.abspath(out)))
    got, cleaning = {}, {}
    async with async_playwright() as pw:
        browser = await pw.chromium.launch(channel="chrome", headless=True)
        ctx = await browser.new_context(**(PHONE if phone else DESKTOP))
        page = await ctx.new_page()
        bases = {}
        if side in ("app", "before"):
            for key, url in (("main", source), ("injuries", injury_source)):
                if url:
                    await load(page, url, APP_SETTLE)  # the access URL opens the session, as --first does
                    await tallyhorn_idle(page)
                    bases[key] = url.split("#")[0]
        for name, espn, route, *old in pairs:
            if side == "before" and old:
                route = old[0]
            url = espn if side == "ref" else bases.get(name, bases.get("main")) + route
            saved = os.path.join(mhtml, name + ".mhtml") if side == "ref" and mhtml else None
            if saved and os.path.exists(saved):
                url = "file://" + os.path.abspath(saved)
            note = ""
            try:
                await page.goto("about:blank")
                if side == "ref":
                    await load(page, url, REF_SETTLE)
                    if await bot_check(page):
                        title = (await page.title()).strip()[:60]
                        got[name] = {"facts_version": 9, "url": url, "measurement_error": f'the page is a bot check or queue, not the page itself (title "{title}")'}
                        print(f'{name}: not measured: bot check or queue, title "{title}"', flush=True)
                        continue
                    raw = await page.evaluate(FACTS)
                    removed = await page.evaluate(CLEAN)
                    await page.wait_for_timeout(500)
                    facts = await page.evaluate(FACTS)
                    if url.startswith("file://"):
                        facts["url"] = os.path.basename(url)  # a saved page is named by its file name only
                    cleaning[name] = {"url": facts["url"], "removed": removed, "changed": changed(raw, facts)}
                    note = "removed " + (", ".join(f"{v} {k}" for k, v in removed.items()) or "nothing")
                else:
                    await load(page, url, APP_SETTLE)
                    await tallyhorn_idle(page)
                    facts = await page.evaluate(FACTS)
                    note = "as loaded"
                if pictures:
                    if side != "ref":
                        await page.evaluate(EAGER)
                        await page.wait_for_timeout(500)
                    else:
                        blurred = await page.evaluate(BLUR)
                        cleaning[name]["blurred_in_picture"] = blurred
                        note += "; blurred " + (", ".join(f"{v} {k}" for k, v in blurred.items()) or "nothing")
                        await page.wait_for_timeout(300)
                    await shoot(page, os.path.join(shots, shot_name(name)), facts)
                    facts["shot"] = os.path.join(rel, shot_name(name))
                if side != "ref":
                    facts["url"] = route  # the Host's port changes from run to run; the route is the page
                got[name] = facts
                title = (await page.title()).strip()[:60]
                print(f'{summary(name, facts)}  title "{title}"  ({note})', flush=True)
            except Exception as e:
                got[name] = {"facts_version": 9, "url": url if side == "ref" else route, "measurement_error": f"{type(e).__name__} {e}"[:200]}
                print(f"{name}: not measured: {got[name]['measurement_error']}", flush=True)
        await browser.close()
    with open(out, "w") as fh:
        json.dump(got, fh, indent=1)
        fh.write("\n")
    if side == "ref":
        with open(os.path.splitext(out)[0] + ".cleaning.json", "w") as fh:
            json.dump(cleaning, fh, indent=1)
            fh.write("\n")


if __name__ == "__main__":
    argv = sys.argv[1:]
    mhtml = None
    if "--mhtml" in argv:
        i = argv.index("--mhtml")
        mhtml = argv[i + 1]
        del argv[i:i + 2]
    args = [a for a in argv if a != "--phone"]
    if not (args and ((args[0] == "ref" and len(args) == 3) or (args[0] == "app" and len(args) in (4, 5)) or (args[0] == "before" and len(args) == 4))):
        sys.exit(__doc__)
    asyncio.run(main(*args, phone="--phone" in argv, mhtml=mhtml))
