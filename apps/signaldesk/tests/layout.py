"""Capture public evidence or measure matching local routes with PALE's layout facts."""
import asyncio
import base64
import json
import os
import sys
from datetime import datetime, timezone
from pathlib import Path

from playwright.async_api import async_playwright

APP = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(APP.parents[1] / "skills/env/skills/gui-layout-compare/scripts"))
from layout_facts import CHALLENGE, FACTS, shoot, shot_name

LAYOUT = APP / "evidence/layout"
REF = APP / "evidence/references"
PAGES = {
    "plans": "https://fi.google.com/about/plans/",
    "roles": "https://support.google.com/fi/answer/7131470?co=GENIE.Platform%3DAndroid&hl=en",
    "usage": "https://fi.sds.modeaondemand.com/en-us/tutorial/app-googlefi-android-smartphone/v171/feature_data_usage-checking-an-account-member-s-data-usage/",
    "changes": "https://support.google.com/fi/answer/9462005?hl=en",
    "statement": "https://support.google.com/fi/answer/6079367?hl=en",
    "passes": "https://www.t-mobile.com/support/plans-features/data-passes",
}
ROUTES = {"plans": "/catalog"}
SIZES = [(1366, 900), (390, 844)]


def save(path, value):
    path.write_text(json.dumps(value, indent=2) + "\n", encoding="utf8")


async def facts(page, name, folder):
    result = await page.evaluate(FACTS)
    path = Path(folder) / shot_name(name)
    await shoot(page, str(LAYOUT / path), result)
    result["shot"] = path.as_posix()
    return result


async def full_scroll(page, scroller, path):
    """Join native screenshot tiles in an isolated blank page, keeping the header once."""
    width, height, top, total = await scroller.evaluate(
        "e=>[innerWidth,innerHeight,Math.round(e.getBoundingClientRect().top),e.scrollHeight]")
    tiles = []
    previous = 0
    while True:
        await page.wait_for_timeout(180)
        offset = await scroller.evaluate("e=>Math.round(e.scrollTop)")
        skip = 0 if not tiles else top + previous - offset
        png = await page.screenshot(clip={"x":0,"y":skip,"width":width,"height":height-skip})
        tiles.append(base64.b64encode(png).decode())
        previous = offset + height - top
        if previous >= total - 1:
            break
        await scroller.evaluate("(e,y)=>e.scrollTo({top:y,behavior:'instant'})",previous)
        if await scroller.evaluate("e=>e.scrollTop") <= offset:
            raise ValueError("Scroll stopped before the footer")
    await scroller.evaluate("e=>e.scrollTo({top:0,behavior:'instant'})")
    blank = await page.context.browser.new_page()
    try:
        data = await blank.evaluate("""async ([width,height,tiles])=>{
          const canvas=document.createElement('canvas');
          canvas.width=width; canvas.height=height;
          const ctx=canvas.getContext('2d');
          let y=0;
          for (const tile of tiles) {
            const image=new Image();
            image.src='data:image/png;base64,'+tile;
            await image.decode();
            ctx.drawImage(image,0,y);
            y+=image.height;
          }
          if(Math.abs(y-height)>1) throw Error('Incomplete page capture');
          return canvas.toDataURL('image/jpeg',.72).split(',')[1];
        }""",[width,top+total,tiles])
        path.write_bytes(base64.b64decode(data))
    finally:
        await blank.close()


async def capture(browser, key, width, height):
    page = await browser.new_page(viewport={"width": width, "height": height})
    name = key + ("-mobile" if width == 390 else "")
    source = {"url": PAGES[key], "viewport": [width, height]}
    try:
        response = await page.goto(PAGES[key], wait_until="domcontentloaded", timeout=60000)
        await page.wait_for_timeout(2500)
        await page.evaluate("document.fonts.ready")
        if "t-mobile.com" in page.url:
            reject = page.get_by_role("button", name="Reject", exact=True)
            if await reject.count() and await reject.first.is_visible():
                await reject.first.click()
                await reject.first.wait_for(state="hidden")
                source["cookie_dialog"] = "Rejected optional cookies in isolated browser"
        if key in ("usage", "statement"):
            # The Help article's old "latest" usage embed returns an error.
            # Use the working tutorial linked by Fi's public Android tutorial index.
            frame = page
            if key == "statement":
                iframe = page.locator('iframe[src*="modeaondemand"]').first
                await iframe.scroll_into_view_if_needed()
                frame = await (await iframe.element_handle()).content_frame()
            await frame.wait_for_function("""() => [...document.images].some(i =>
                i.complete && i.naturalWidth > 100 && i.getBoundingClientRect().width > 100)""")
            if "Please try again later" in await frame.locator("body").inner_text():
                raise ValueError("Tutorial unavailable")
            source["tutorial"] = frame.url
        title = await page.title()
        text = await page.locator("body").inner_text()
        if not response.ok or CHALLENGE.search(title + text[:1800]) or len(text) < 400:
            raise ValueError(f"Unexpected response {response.status} {title}")
        source.update(title=title, final_url=page.url)
        if key == "plans":
            # Fi scrolls inside a C-WIZ panel. Walk it at normal height to load images.
            # Expand the browser viewport only, with the same height on the local side.
            scroller = await page.evaluate_handle("""
              () => [...document.querySelectorAll('*')].find(e =>
                e.scrollHeight > innerHeight * 2 && e.clientWidth >= innerWidth * .8 &&
                getComputedStyle(e).overflowY === 'auto') || document.scrollingElement
            """)
            await scroller.evaluate("""async e => {
              for (let y=0; y<e.scrollHeight; y+=innerHeight*.75) {
                e.scrollTo({top:y,behavior:'instant'});
                await new Promise(resolve=>setTimeout(resolve,90));
              }
              e.scrollTo({top:0,behavior:'instant'});
            }""")
            await page.wait_for_timeout(700)
            await page.screenshot(path=REF / (name+"-first-screen.jpg"), quality=72)
            # The footer follows a 100vh minimum-height body, so increasing the
            # viewport alone always cuts off the footer. Capture the native scroll
            # range at the original viewport before measuring the expanded grid.
            await full_scroll(page, scroller, REF / (name+".jpg"))
            height = await scroller.evaluate("e=>e.scrollHeight+innerHeight-e.clientHeight")
            await page.set_viewport_size({"width":width,"height":height})
            await page.wait_for_timeout(900)
            if "Select a plan" not in text or height <= 2500:
                raise ValueError("Missing live plan grid")
        else:
            await page.evaluate("""async () => {
              for (let y=0; y<document.body.scrollHeight; y+=innerHeight*.8) {
                scrollTo({top:y,behavior:'instant'});
                await new Promise(resolve=>setTimeout(resolve,90));
              }
              scrollTo({top:0,behavior:'instant'});
            }""")
        await page.wait_for_timeout(950)
        if await page.get_by_text("Cookies and other technologies",exact=True).first.is_visible():
            raise ValueError("Consent panel still covers the product")
        source.update(measured_viewport=[width,height], shot=name+".jpg",
                      document_height=await page.evaluate("document.documentElement.scrollHeight"))
        if key == "statement":
            # This embed unmounts its contents outside the viewport.
            await iframe.scroll_into_view_if_needed()
            await frame.wait_for_function("""() => [...document.images].some(i =>
                i.complete && i.naturalWidth > 100 && i.getBoundingClientRect().width > 100)""")
            await page.wait_for_timeout(1100)
        if key != "plans":
            await page.screenshot(path=REF / source["shot"], full_page=True, quality=65, timeout=60000)
        result = await facts(page,name,"ref-shots") if key in ROUTES else None
        print(name, source["document_height"], title[:65], flush=True)
        return name,source,result
    except Exception as exc:
        source["error"] = str(exc).splitlines()[0]
        print(name, source["error"], flush=True)
        return name,source,{"measurement_error":source["error"],"url":PAGES[key]} if key in ROUTES else None
    finally:
        await page.close()


async def references(browser):
    limit = asyncio.Semaphore(3)
    async def one(*args):
        async with limit:
            return await capture(browser,*args)
    results = await asyncio.gather(*(one(k,w,h) for k in PAGES for w,h in SIZES))
    save(REF/"sources.json", {"captured_utc":datetime.now(timezone.utc).isoformat(),
        "browser":browser.version, "pages":{name:s for name,s,_ in results}})
    save(LAYOUT/"reference.json",{name:f for name,_,f in results if f})
    if any("error" in s for _,s,_ in results):
        raise ValueError("Inspect the failed captures in sources.json")


async def candidate(browser):
    sources = json.loads((REF/"sources.json").read_text())["pages"]
    access = os.environ["SIGNALDESK_ACCESS"]
    page = await browser.new_page()
    await page.goto(access)
    await page.locator('.app-shell[aria-busy="false"]').wait_for()
    output = {}
    for key, route in ROUTES.items():
        for width,height in SIZES:
            name = key + ("-mobile" if width==390 else "")
            w,h = sources[name].get("measured_viewport",(width,height))
            await page.set_viewport_size({"width":w,"height":h})
            await page.goto(access.split("/#")[0]+route)
            await page.locator('.app-shell[aria-busy="false"]').wait_for()
            await page.locator("main img").first.wait_for()
            await page.evaluate("Promise.all([...document.images].map(i=>i.decode()))")
            await page.evaluate("document.fonts.ready")
            output[name] = await facts(page,name,"app-shots")
    save(LAYOUT/"candidate.json",output)


async def main():
    async with async_playwright() as pw:
        browser = await pw.chromium.launch(channel="chrome")
        try:
            await (candidate(browser) if "SIGNALDESK_ACCESS" in os.environ else references(browser))
        finally:
            await browser.close()


if __name__ == "__main__":
    asyncio.run(main())
