#!/usr/bin/env python3
"""Route sweep in installed Google Chrome, the browser reviewers use: every route of a running Dayline page, then the lead's
menu, with failed requests, HTTP errors, console errors, page errors, the favicon and broken pictures listed. Then, at
1360x900 and 390x844, the More actions menu of the bottom-most edition in the first screen of each page that has one,
measured against the window (a menu must open wholly inside it).

    node apps/dayline/examples/web.cjs --port 4422 &      # prints the access link
    python3 docs/validation/dayline/evidence/chrome-sweep.py "<access link>" > docs/validation/dayline/evidence/chrome-sweep.txt

Run from the repository root. Needs Python with Playwright 1.56, Node, and Google Chrome installed (channel "chrome").
chrome-sweep.txt is its output for this evidence commit; its first lines name the browser and the package it ran on."""
# python3 chrome-sweep.py ACCESS_LINK
import asyncio, subprocess, sys
from playwright.async_api import async_playwright


def package():
    # The package under test, as the browser test reports it: its last commit and SHA-256 (runtime/verify.cjs).
    commit = subprocess.run(["git", "log", "-1", "--format=%H", "--", "apps/dayline"], capture_output=True, text=True).stdout.strip()
    sha = subprocess.run(["node", "-e", "process.stdout.write(require('./runtime/verify.cjs').digestTree('apps/dayline'))"], capture_output=True, text=True).stdout.strip()
    return commit, sha

ROUTES = ["#/front/local", "#/front/state", "#/front/national", "#/front/world", "#/front/sports", "#/story/gulls-owls",
          "#/story/gulls-owls/gulls-recap-1", "#/edition/gulls-recap-1", "#/edition/strike-faro-1", "#/search/Gulls",
          "#/search/%2A/section%3Dsports%26published_after%3D2026-10-13", "#/saved", "#/history", "#/history/100",
          "#/history/200", "#/outlets", "#/edition/no-such-edition", "#/front/nope", "#/nonsense"]
MENU_ROUTES = ["#/front/local", "#/front/state", "#/front/national", "#/front/world", "#/front/sports", "#/story/gulls-owls",
               "#/search/rail", "#/saved", "#/history"]


async def main():
    access = sys.argv[1]
    async with async_playwright() as pw:
        browser = await pw.chromium.launch(channel="chrome", headless=True)
        commit, sha = package()
        print("browser: Google Chrome " + browser.version + " (installed, channel chrome)")
        print("package: apps/dayline at " + commit + ", SHA-256 " + sha)
        page = await browser.new_page(viewport={"width": 1360, "height": 900})
        console, failed, errors, icons = [], [], [], []
        page.on("console", lambda m: console.append(m.text) if m.type in ("error", "warning") else None)
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.on("requestfailed", lambda r: failed.append(r.url.split("#")[0] + " " + (r.failure or "")))
        page.on("response", lambda r: failed.append(str(r.status) + " " + r.url.split("#")[0]) if r.status >= 400 else None)
        page.on("response", lambda r: icons.append(str(r.status) + " " + r.url.split("/")[-1]) if "favicon" in r.url else None)
        await page.goto(access)
        await page.wait_for_function("() => Number(document.querySelector('#app')?.dataset.renders) > 0 && document.querySelector('#app').getAttribute('aria-busy') === 'false'")
        base = access.split("#")[0]
        for h in ROUTES:
            await page.goto(base + h)
            await page.wait_for_function("h => document.querySelector('#app').dataset.rendered === h && document.querySelector('#app').getAttribute('aria-busy') === 'false'", arg=h, timeout=60000)
            r = await page.evaluate("""async () => {
              const imgs = [...document.querySelectorAll('main img')];
              await Promise.all(imgs.map(i => { i.loading = 'eager'; return i.complete ? 0 : new Promise(d => { i.onload = i.onerror = d; }); }));
              return {title: document.querySelector('#page-title')?.textContent || document.querySelector('.detail h2')?.textContent || '',
                      tab: document.querySelector('.dl-tabs [aria-current=page]')?.textContent || null,
                      imgs: imgs.length, broken: imgs.filter(i => i.naturalWidth === 0).length};
            }""")
            print(h, r)
        # The lead edition's menu on the Valley page, then Escape.
        await page.goto(base + "#/front/local")
        await page.wait_for_function("() => document.querySelector('#app').dataset.rendered === '#/front/local' && document.querySelector('#app').getAttribute('aria-busy') === 'false'")
        await page.locator("button[aria-label^='More actions']").first.click()
        print("menu:", await page.locator("[role=menu]:not([hidden]) [role=menuitem], [role=menu]:not([hidden]) button").all_inner_texts())
        await page.keyboard.press("Escape")
        # Menus open where they can be seen: on each page scrolled to the top, a click at the bottom-most More actions
        # button wholly in the first screen (no scrolling), and the menu measured against the window.
        phone = await browser.new_page(viewport={"width": 390, "height": 844})
        for p in (phone,):
            p.on("console", lambda m: console.append(m.text) if m.type in ("error", "warning") else None)
            p.on("pageerror", lambda e: errors.append(str(e)))
            p.on("requestfailed", lambda r: failed.append(r.url.split("#")[0] + " " + (r.failure or "")))
            p.on("response", lambda r: failed.append(str(r.status) + " " + r.url.split("#")[0]) if r.status >= 400 else None)
        await phone.goto(access)
        await phone.wait_for_function("() => Number(document.querySelector('#app')?.dataset.renders) > 0 && document.querySelector('#app').getAttribute('aria-busy') === 'false'")
        menus = []
        for name, pg in (("1360x900", page), ("390x844", phone)):
            for h in MENU_ROUTES:
                await pg.goto(base + h)
                await pg.wait_for_function("h => document.querySelector('#app').dataset.rendered === h && document.querySelector('#app').getAttribute('aria-busy') === 'false'", arg=h, timeout=60000)
                await pg.evaluate("scrollTo(0, 0)")
                at = await pg.evaluate("""() => [...document.querySelectorAll('[data-action=menu]')].map(b => b.getBoundingClientRect())
                  .filter(r => r.height > 0 && r.top >= 0 && r.bottom <= innerHeight).sort((p, q) => q.bottom - p.bottom)
                  .map(r => ({x: (r.left + r.right) / 2, y: (r.top + r.bottom) / 2, bottom: Math.round(r.bottom)}))[0] || null""")
                if not at:
                    print("menu " + name + " " + h + ": no More actions button in the first screen")
                    continue
                await pg.mouse.click(at["x"], at["y"])
                await pg.wait_for_selector(".menu:not([hidden])")
                m = await pg.eval_on_selector(".menu:not([hidden])", """e => { const r = e.getBoundingClientRect();
                  return {top: Math.round(r.top), bottom: Math.round(r.bottom), left: Math.round(r.left), right: Math.round(r.right), above: e.classList.contains('up'),
                          inside: r.top >= 0 && r.left >= 0 && r.bottom <= innerHeight && r.right <= innerWidth}; }""")
                menus.append(m["inside"])
                print("menu " + name + " " + h + ": button bottom " + str(at["bottom"]) + " px, menu " + str(m["top"]) + "-" + str(m["bottom"]) + " px x " +
                      str(m["left"]) + "-" + str(m["right"]) + " px" + (", opened above" if m["above"] else "") + (", inside the window" if m["inside"] else ", OUT OF VIEW"))
                await pg.keyboard.press("Escape")
                await pg.wait_for_selector(".menu", state="hidden")
        print("menus in view: " + str(sum(menus)) + " of " + str(len(menus)) + " bottom-most first-screen menus wholly inside the window")
        await page.wait_for_timeout(4000)  # one idle re-read (every 3 s)
        print("favicon requests:", icons or "none")
        print("console errors/warnings:", console or "none")
        print("page errors:", errors or "none")
        print("failed requests or HTTP errors:", failed or "none")
        await browser.close()

asyncio.run(main())
