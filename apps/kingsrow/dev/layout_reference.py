#!/usr/bin/env python3
"""Measure the Lichess reference captures for evidence/layout with the gui-layout-compare skill's own code,
and save their pictures with usernames and uploaded pictures blurred.

    python3 -I apps/kingsrow/dev/layout_reference.py CAPTURES_DIR OUT.json SHOTS_DIR [--width 1440 --height 900]

CAPTURES_DIR holds the 13 MHTML files saved from Chrome (listed in PAGES). They stay outside the repository.
Each page is loaded, settled and measured exactly as skills/env/skills/gui-layout-compare/scripts/layout_facts.py
does (its load(), FACTS and shoot() are imported, not copied). Only after FACTS has run, every username on the page
is blurred with a CSS filter, which repaints without moving any box, and the picture is taken. The facts are the
same as an unredacted run's. The recorded URL names the capture file only, not this machine's folders.
"""
import argparse
import asyncio
import importlib.util
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
SKILL = os.path.join(HERE, "../../../skills/env/skills/gui-layout-compare/scripts/layout_facts.py")

# NAME, capture file: the 13 layout pairs of the approved plan, in its order
PAGES = [
    ("game-finished", "01-game-finished.mhtml"),
    ("game-in-progress", "02-game-in-progress.mhtml"),
    ("analysis", "03-analysis.mhtml"),
    ("challenge", "04-challenge.mhtml"),
    ("profile", "05-profile.mhtml"),
    ("following", "06-following.mhtml"),
    ("team", "07-team.mhtml"),
    ("swiss", "08-swiss.mhtml"),
    ("puzzle", "09-puzzle.mhtml"),
    ("puzzle-dashboard", "10-puzzle-dashboard.mhtml"),
    ("studies", "11-studies-list.mhtml"),
    ("study", "12-study.mhtml"),
    ("home", "13-home.mhtml"),
]

# Lichess hides its top bar once the window scrolls down (class "hide" on #top). Two captures were saved scrolled;
# facts and pictures are taken at the top of the page, where the bar shows, so it is shown before measuring.
# Without its slide-in transition, so that the bar is in place however soon it is measured.
UNHIDE = r"""() => {
  const top = document.querySelector('header#top.hide');
  if (!top) return false;
  top.style.transition = 'none';
  top.classList.remove('hide', 'scrolled');
  void top.offsetHeight;
  return true;
}"""

# Blur every username and picture people uploaded: profile links, elements whose class names a user (user links,
# player names on mini boards), the signed-in user's tag, chat, streamers, the opponent under a game in play, inputs
# holding a name or a Lichess link, any element whose own text contains a name taken from a /@/<name> link or the signed-in user, and images
# that are not Lichess's own assets. "lichess" itself, the site's account, is not treated as a name.
REDACT = r"""() => {
  const names = new Set();
  for (const a of document.querySelectorAll('a[href]')) {
    const m = a.getAttribute('href').match(/\/@\/([^/?#]+)/);
    if (m) names.add(decodeURIComponent(m[1]).toLowerCase());
  }
  if (document.body.dataset.user) names.add(document.body.dataset.user.toLowerCase());
  names.delete('lichess');
  const list = [...names].filter(n => n.length >= 3);
  const hit = new Set(document.querySelectorAll('#user_tag, .mchat, .chat__members, .now-playing .meta, .lobby__streams a'));
  for (const a of document.querySelectorAll('a[href], [data-href]')) {
    if (/\/@\/[^/?#]+\/?$/.test(a.getAttribute('href') || a.getAttribute('data-href'))) hit.add(a);
  }
  for (const el of document.querySelectorAll('[class]')) {
    if ([...el.classList].some(c => /(^|[_-])user($|[_-])|^ruser|^ulpt$/.test(c)) && el.innerText.length <= 60) hit.add(el);
  }
  for (const el of document.querySelectorAll('input, textarea')) {
    const v = (el.value || '').toLowerCase();
    if (/user=|owner:|lichess\.org\//.test(v) || list.some(n => v.includes(n))) hit.add(el);
  }
  for (const img of document.querySelectorAll('img')) {
    if (!/\/assets\//.test(img.getAttribute('src') || '')) hit.add(img);
  }
  const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let t = walk.nextNode(); t; t = walk.nextNode()) {
    const s = t.nodeValue.toLowerCase();
    if (list.some(n => s.includes(n)) && t.parentElement) hit.add(t.parentElement);
  }
  for (const el of hit) el.style.setProperty('filter', 'blur(6px)', 'important');
  return hit.size;
}"""


def skill():
    spec = importlib.util.spec_from_file_location("layout_facts", SKILL)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


async def measure(captures, out, shots, width, height, settle_ms):
    from playwright.async_api import async_playwright
    lf = skill()
    rel = os.path.relpath(shots, os.path.dirname(os.path.abspath(out)))
    got = {}
    async with async_playwright() as pw:
        browser = await pw.chromium.launch(channel="chrome", headless=True)
        for name, file in PAGES:
            label = "file:///kingsrow-mhtml/" + file
            page = await browser.new_page(viewport={"width": width, "height": height}, device_scale_factor=1)
            try:
                await lf.load(page, "file://" + os.path.join(os.path.abspath(captures), file), settle_ms)
                seen = await page.evaluate("() => (document.title + ' ' + document.body.innerText).slice(0, 2000)")
                if lf.CHALLENGE.search(seen):
                    raise RuntimeError("the page is a bot check or queue, not the page itself")
                unhid = await page.evaluate(UNHIDE)
                if unhid:
                    await page.wait_for_timeout(settle_ms)
                facts = await page.evaluate(lf.FACTS)
                facts["url"] = label
                if unhid:
                    facts["normalised"] = "top bar hidden by scrolling in the capture; shown before measuring"
                blurred = await page.evaluate(REDACT)
                await page.wait_for_timeout(300)
                await lf.shoot(page, os.path.join(shots, lf.shot_name(name)), facts)
                facts["shot"] = os.path.join(rel, lf.shot_name(name))
                got[name] = facts
                print(f"{lf.summary(name, facts)}  blurred {blurred}", flush=True)
            except Exception as e:
                got[name] = {"facts_version": 9, "url": label, "measurement_error": f"{type(e).__name__} {e}"[:200]}
                print(f"{name}: not measured: {got[name]['measurement_error']}", flush=True)
            await page.close()
        await browser.close()
    with open(out, "w") as fh:
        json.dump(got, fh, indent=1)
    print(f"{sum('measurement_error' not in f for f in got.values())} of {len(PAGES)} pages measured -> {out}")


def main():
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("captures")
    ap.add_argument("out")
    ap.add_argument("shots")
    ap.add_argument("--width", type=int, default=1440)
    ap.add_argument("--height", type=int, default=900)
    ap.add_argument("--settle-ms", type=int, default=1200)
    a = ap.parse_args()
    missing = [f for _, f in PAGES if not os.path.exists(os.path.join(a.captures, f))]
    if missing:
        sys.exit("missing captures: " + ", ".join(missing))
    os.makedirs(a.shots, exist_ok=True)
    asyncio.run(measure(a.captures, a.out, a.shots, a.width, a.height, a.settle_ms))


if __name__ == "__main__":
    main()
