#!/usr/bin/env python3
"""Measure Kitewatch's pages for the layout comparison, with the skill's own FACTS, load and shoot (capture/skill.py),
in installed Google Chrome, and write the facts in layout_facts.py's JSON shape.

    python3 kitewatch.py OUT.json [--shots DIR] [--phone] [--root REPO] [--port PORT]

It starts the App the way its README does, from the repository root REPO (default: this checkout):
`node apps/kitewatch/examples/web.cjs --run <new run> --clock 2026-11-25T09:00:00-08:00 --port PORT`, which loads
Ines Calder's evaluation dataset at the example requests' clock, and opens the access link it prints once (the link
is never written anywhere). Every page is then measured in that session, in the state of the matching YouTube page:
- desktop (1360x900): Home, search results for "skywatching", the Jet Propulsion Laboratory's channel page, the watch page
  of What's Up: November 2026 (as it opens, with its transcript searched for "meteors", and after Ines posts a question),
  Subscriptions, the bell's notifications panel open over Home (as YouTube's opens over the page below it; a package
  without the bell, such as 2d18a4c, is measured on its Notifications page), History, Playlists, Watch Later and the
  public playlist Night-sky guides (pl-ines-joinery);
- phone (390x844, --phone): search results, the watch page, the channel page and the playlist, and the pages paired with
  the signed-in phone pages: Home, Subscriptions, History, Playlists and Watch Later.
Each page is scrolled through the measured 2400 px and back before the facts, so its lazy pictures load, as YouTube's
lists are (YouTube's watch page is measured as it opens; scrolling it loads more videos and the comments, the comments state).
The same recipe measures the package before this round (--root pointing at a checkout of it): the transcript state is
reached by typing in its search box, and the comment by posting it, which both packages offer. Packages from A3 on
confirm the comment in a toast that hides itself after 4 s; the facts are taken after it has gone. Pictures are Commons photographs
and are not blurred. The Host is stopped at the end.
"""
import argparse
import asyncio
import json
import os
import re
import shutil
import subprocess
import sys

sys.dont_write_bytecode = True   # no __pycache__ in the package: it would change the package hash
import tempfile

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from skill import FACTS, load, shoot, shot_name, summary, ROOT, DESKTOP, PHONE, SETTLE  # noqa: E402
from playwright.async_api import async_playwright  # noqa: E402

CLOCK = "2026-11-25T09:00:00-08:00"   # the example requests' clock, as in the GUI evidence
CARD = "vid-c202766198"               # What's Up: November 2026 (JPL), the first video of example 2
QUESTION = "Will the December supermoon look as big as this one?"
DESKTOP_PAGES = [("home", "#/home", None), ("search", "#/search/skywatching", None), ("channel", "#/channel/ch-nasa-jpl", None),
                 ("watch", "#/video/" + CARD, None), ("transcript", "#/video/" + CARD, "transcript"), ("comments", "#/video/" + CARD, "comment"),
                 ("subscriptions", "#/subscriptions", None), ("notifications", "#/home", "bell"), ("history", "#/history", None),
                 ("playlists", "#/playlists", None), ("watch-later", "#/playlist/pl-ines-watch-later", None), ("playlist", "#/playlist/pl-ines-joinery", None)]
PHONE_PAGES = [("search", "#/search/skywatching", None), ("channel", "#/channel/ch-nasa-jpl", None), ("watch", "#/video/" + CARD, None),
               ("playlist", "#/playlist/pl-ines-joinery", None),
               # the signed-in pages, paired with the phone-site pages the contributor saved (YouTube's phone site has no bell,
               # and its notifications address opens an empty page, so #/notices has no phone pair)
               ("home", "#/home", None), ("subscriptions", "#/subscriptions", None), ("history", "#/history", None),
               ("playlists", "#/playlists", None), ("watch-later", "#/playlist/pl-ines-watch-later", None)]
READY = ("() => { const a = document.querySelector('#app'); return !!a && !!a.dataset.renders && a.getAttribute('aria-busy') === 'false'"
         " && !document.querySelector('[data-loading]'); }")
# packages from A3 on confirm a write in a toast that hides itself after 4 s; earlier packages have none
NO_TOAST = "() => { const t = document.querySelector('#toast'); return !t || t.hidden; }"


async def ready(page):
    await page.wait_for_function(READY, timeout=30000)
    await page.wait_for_timeout(SETTLE)


async def scroll(page):
    # lazy pictures load as they come into view: scroll through the measured 2400 px and back, as for the references
    for _ in range(5):
        await page.mouse.wheel(0, 500)
        await page.wait_for_timeout(400)
    await page.evaluate("window.scrollTo(0, 0)")
    await page.wait_for_timeout(SETTLE)


async def reach(page, how):
    """the state; returns what was done and, when the page changed, its new address"""
    if how == "bell":
        if await page.query_selector("[data-action=bell]") is None:
            await page.evaluate("location.hash = '#/notices'")
            await page.wait_for_function("() => document.querySelector('#app').dataset.rendered === '#/notices'", timeout=30000)
            await ready(page)
            return ["no bell in this package: its Notifications page"], "#/notices"
        await page.click("[data-action=bell]")
        await page.wait_for_selector(".notif-panel [data-panel-notice]", timeout=30000)
        await page.wait_for_timeout(SETTLE)
        return ["opened the bell's notifications panel"], None
    if how == "transcript":
        await page.fill("input[name=transcript-query]", "meteors")
        n = await page.evaluate("document.querySelector('#app').dataset.renders")
        await page.press("input[name=transcript-query]", "Enter")
        await page.wait_for_function("n => document.querySelector('#app').dataset.renders !== n", arg=n, timeout=30000)
        await ready(page)
        return ['searched the transcript for "meteors"'], None
    if how == "comment":
        await page.fill("textarea[name=comment]", QUESTION)
        n = await page.evaluate("document.querySelector('#app').dataset.renders")
        await page.click("[data-action=post-comment]")
        await page.wait_for_function("n => document.querySelector('#app').dataset.renders !== n", arg=n, timeout=30000)
        await ready(page)
        await page.wait_for_function(NO_TOAST, timeout=30000)
        return ["posted Ines's question as a comment, and waited until its confirmation hid itself"], None
    return [], None


def start_host(root, port, state):
    run = "layout-" + str(os.getpid())
    proc = subprocess.Popen(["node", "apps/kitewatch/examples/web.cjs", "--run", run, "--state-dir", state, "--clock", CLOCK, "--port", str(port)],
                            cwd=root, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)
    for line in proc.stdout:
        m = re.match(r"Open (\S+)", line.strip())
        if m:
            return proc, m.group(1), run
    proc.kill()
    raise RuntimeError("the Kitewatch Host did not start")


async def main():
    ap = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    ap.add_argument("out")
    ap.add_argument("--shots", help="save a picture of each measured page in this folder")
    ap.add_argument("--phone", action="store_true")
    ap.add_argument("--root", default=ROOT, help="repository root to run Kitewatch from")
    ap.add_argument("--port", type=int, default=4540)
    ap.add_argument("--only", help="measure only these pages (names, comma-separated)")
    a = ap.parse_args()
    if a.shots:
        os.makedirs(a.shots, exist_ok=True)
        rel = os.path.relpath(a.shots, os.path.dirname(os.path.abspath(a.out)))
    view = PHONE if a.phone else DESKTOP
    state = tempfile.mkdtemp(prefix="kitewatch-layout-")
    proc, access, run = start_host(os.path.abspath(a.root), a.port, state)
    origin = access.split("#")[0].rstrip("/")
    got = {}
    try:
        async with async_playwright() as pw:
            browser = await pw.chromium.launch(channel="chrome", headless=True)
            context = await browser.new_context(viewport=view, device_scale_factor=1)
            first = await context.new_page()
            await load(first, access, SETTLE)
            await ready(first)
            await first.close()
            print(f"opened the access link of run {run}", flush=True)
            only = set(a.only.split(",")) if a.only else None
            for name, route, how in (PHONE_PAGES if a.phone else DESKTOP_PAGES):
                if only is not None and name not in only:
                    continue
                url = origin + "/" + route
                page = await context.new_page()
                try:
                    await load(page, url, SETTLE)
                    await ready(page)
                    done, moved = await reach(page, how)
                    if moved:
                        url = origin + "/" + moved
                    await scroll(page)
                    got[name] = await page.evaluate(FACTS)
                    got[name]["url"] = url
                    if a.shots:
                        await shoot(page, os.path.join(a.shots, shot_name(name)), got[name])
                        got[name]["shot"] = os.path.join(rel, shot_name(name))
                    print(f'{summary(name, got[name])}  title "{(await page.title())[:40]}"  ' + "; ".join(done), flush=True)
                except Exception as e:
                    got[name] = {"facts_version": 9, "url": url, "measurement_error": f"{type(e).__name__} {e}"[:200]}
                    print(f"{name}: not measured: {got[name]['measurement_error']}", flush=True)
                await page.close()
            await browser.close()
    finally:
        proc.terminate()
        proc.wait(timeout=20)
        shutil.rmtree(state, ignore_errors=True)
    with open(a.out, "w") as fh:
        json.dump(got, fh, indent=1)
        fh.write("\n")


if __name__ == "__main__":
    asyncio.run(main())
