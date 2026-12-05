"""Layout evidence for Curbline: measure Curbline's pages and the matching pages of the original platform
(Uber's web booking at m.uber.com) with the gui-layout-compare skill, in the same states and viewport,
then score them and write the report page.

    python3 apps/curbline/scripts/layout-measure.py [--reference] [--signed-in DIR] [--browser chromium]

--reference also re-measures the original pages (live, signed out); without it the committed
reference.json is kept and only Curbline is measured. --signed-in DIR measures the original's signed-in
pages (Trips, a past trip, Activity) from MHTML files saved in DIR from the contributor's own Uber session
(trips.mhtml, trip-detail.mhtml, activity.mhtml; DIR stays outside the repository) and adds them to
reference.json. Their screenshots are taken after measuring with every text, picture and map blurred,
so no personal detail of that account is committed. Needs Python 3.9+, the pinned Playwright and
Chromium; Curbline is started on the shared Web Host with the household pack, as in the GUI evidence.

The skill measures pages by URL. The booking page's measured state (a pickup being typed, with the
suggestion list open) has no URL of its own, so as the skill describes it is reached with Playwright
steps here and FACTS is evaluated on the page, with the skill's own load, shoot and shot_name.
"""
import argparse, asyncio, json, os, re, subprocess, sys

HERE = os.path.dirname(os.path.abspath(__file__))
PKG = os.path.dirname(HERE)
REPO = os.path.dirname(os.path.dirname(PKG))
SKILL = os.path.join(REPO, "skills", "env", "skills", "gui-layout-compare", "scripts")
sys.path.insert(0, SKILL)
import layout_facts as lf  # noqa: E402

OUT = os.path.join(PKG, "evidence", "layout")
WIDTH, HEIGHT, SETTLE = 1280, 900, 2500

# Uber states captured signed out on 2026-12-02. The trip is JFK Terminal 4 to 30 Rockefeller Plaza.
UBER_TRIP = ("drop%5B0%5D=%7B%22addressLine1%22%3A%2230%20Rockefeller%20Plaza%22%2C%22addressLine2%22%3A%2230%20Rockefeller%20Plaza%2C%20New%20York%20City%2C%20NY%22%2C"
             "%22id%22%3A%226a1d76b5-1128-3801-3420-1fc0c9bc6d9f%22%2C%22source%22%3A%22SEARCH%22%2C%22latitude%22%3A40.758835%2C%22longitude%22%3A-73.97979%2C%22provider%22%3A%22uber_places%22%7D"
             "&pickup=%7B%22addressLine1%22%3A%22Accessible%20Ride%20App%20Pickup%20Terminal%204%22%2C%22addressLine2%22%3A%22JFK%20International%20Airport%2C%20Jamaica%2C%20NY%22%2C"
             "%22id%22%3A%226f7fbc6a-3814-498e-b8c8-5bf78a269f0d%22%2C%22source%22%3A%22SEARCH%22%2C%22latitude%22%3A40.6446551%2C%22longitude%22%3A-73.782412%2C%22provider%22%3A%22uber_places%22%7D")
REFERENCE = {
    "book": [("goto", "https://m.uber.com/go/home"), ("dismiss", "Got it"), ("click", "role=combobox >> nth=0"), ("type", "JFK Terminal 4")],
    "schedule": [("goto", "https://m.uber.com/go/select-time?" + UBER_TRIP), ("dismiss", "Got it")],
    "choose": [("goto", "https://m.uber.com/go/product-selection?" + UBER_TRIP), ("dismiss", "Got it")],
}
# Signed-in Uber pages, saved as MHTML from the contributor's own session (see --signed-in).
SIGNED_IN = {"trips": "trips.mhtml", "trip": "trip-detail.mhtml"}
# Hides every personal detail in the picture of a signed-in page; the layout facts are measured before this runs.
BLUR = """() => {
  const pic = n => ['IMG', 'SVG', 'CANVAS', 'VIDEO', 'PICTURE', 'IFRAME', 'OBJECT', 'EMBED'].includes(n.tagName.toUpperCase())
    || getComputedStyle(n).backgroundImage !== 'none';
  for (const n of document.body.querySelectorAll('*')) {
    if (pic(n)) n.style.setProperty('filter', 'blur(32px)', 'important');
    else if ([...n.childNodes].some(t => t.nodeType === 3 && t.textContent.trim())) n.style.setProperty('filter', 'blur(9px)', 'important');
  }
}"""
# Both sides of the signed-in pairs keep their content in a panel that scrolls inside a window-high shell, so only
# the first screen would be measured. This lays such panels out at full length, as the GUI evidence capture does.
UNROLL = """() => {
  for (const n of [document.documentElement, document.body, ...document.body.querySelectorAll('*')]) {
    const s = getComputedStyle(n);
    if (/hidden|clip|auto|scroll/.test(s.overflowY) && n.getBoundingClientRect().height >= 300) {
      n.style.setProperty('overflow', 'visible', 'important');
      n.style.setProperty('height', 'auto', 'important');
      n.style.setProperty('max-height', 'none', 'important');
    }
  }
}"""
# Curbline in the same states: 14 Linden Court to Northgate International Terminal 2, Fri Dec 4 6:00 AM.
TRIP = "from=pl-maya-home&to=pl-ngi-term-2&date=2026-12-04&time=06:00"
CANDIDATE = {
    "book": [("goto", "/"), ("click", "input[data-field=from]"), ("type", "Northgate")],
    "schedule": [("goto", "/reserve?" + TRIP)],
    "choose": [("goto", "/choose?" + TRIP)],
    # Signed-in pairs: Maya's Trips page (two upcoming rides, then the latest past ones) and her last completed ride (Fri Nov 13, office to home with Aisha).
    "trips": [("goto", "/trips"), ("unroll", "")],
    "trip": [("goto", "/trips/bk-80"), ("unroll", "")],
}


async def run(steps, base, page):
    for kind, arg in steps:
        if kind == "goto":
            await lf.load(page, arg if arg.startswith(("http", "file:")) else base + arg, SETTLE)
        elif kind == "dismiss":
            try:
                await page.get_by_role("button", name=arg, exact=True).click(timeout=3000)
            except Exception:
                pass
        elif kind == "unroll":
            await page.evaluate(UNROLL)
            await page.wait_for_timeout(500)
        elif kind == "click":
            await page.locator(arg).first.click()
        elif kind == "type":
            await page.keyboard.type(arg, delay=60)
            await page.wait_for_timeout(SETTLE)


async def measure(pages, out_json, shots_dir, base=None, first=None, browser_name="chromium", blur=(), keep=None):
    from playwright.async_api import async_playwright
    got = dict(keep or {})
    os.makedirs(shots_dir, exist_ok=True)
    rel = os.path.relpath(shots_dir, os.path.dirname(out_json))
    async with async_playwright() as pw:
        browser = await (pw.chromium.launch(channel="chrome") if browser_name == "chrome" else pw.chromium.launch())
        # The browser reports a Midtown Manhattan location, so the original's map shows the trip's city, not the measuring machine's.
        ctx = await browser.new_context(viewport={"width": WIDTH, "height": HEIGHT}, device_scale_factor=1, locale="en-US", timezone_id="America/New_York",
                                        geolocation={"latitude": 40.758, "longitude": -73.9855}, permissions=["geolocation"])
        if first:
            p = await ctx.new_page(); await lf.load(p, first, SETTLE); await p.close()
        for name, steps in pages.items():
            page = await ctx.new_page()
            try:
                await run(steps, base, page)
                seen = await page.evaluate("() => (document.title + ' ' + document.body.innerText).slice(0, 2000)")
                if lf.CHALLENGE.search(seen):
                    raise RuntimeError("the page is a bot check or queue, not the page itself")
                got[name] = await page.evaluate(lf.FACTS)
                if name in blur:
                    await page.evaluate(BLUR)
                    await page.wait_for_timeout(300)
                await lf.shoot(page, os.path.join(shots_dir, lf.shot_name(name)), got[name])
                got[name]["shot"] = os.path.join(rel, lf.shot_name(name))
                got[name]["state"] = steps
                if name in blur:
                    got[name]["masked"] = "every text line, picture and map blurred in the screenshot after measuring"
                print(lf.summary(name, got[name]) + '  title "%s"' % (await page.title())[:60], flush=True)
            except Exception as e:
                got[name] = {"facts_version": 9, "url": page.url, "measurement_error": f"{type(e).__name__} {e}"[:200]}
                print(f"{name}: not measured: {got[name]['measurement_error']}", flush=True)
            await page.close()
        await browser.close()
    with open(out_json, "w") as fh:
        json.dump(got, fh, indent=1)


def load(path):
    if not os.path.exists(path):
        return {}
    with open(path) as fh:
        return json.load(fh)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--reference", action="store_true", help="also re-measure the original pages")
    ap.add_argument("--signed-in", metavar="DIR", help="measure the signed-in Uber pages saved as MHTML in DIR")
    ap.add_argument("--browser", choices=["chrome", "chromium"], default="chromium")
    a = ap.parse_args()
    os.makedirs(OUT, exist_ok=True)
    if a.reference:
        asyncio.run(measure(REFERENCE, os.path.join(OUT, "reference.json"), os.path.join(OUT, "shots-ref"), browser_name=a.browser,
                            keep={k: v for k, v in load(os.path.join(OUT, "reference.json")).items() if k in SIGNED_IN}))
    if a.signed_in:
        files = {n: os.path.abspath(os.path.join(a.signed_in, f)) for n, f in SIGNED_IN.items() if os.path.exists(os.path.join(a.signed_in, f))}
        steps = {n: [("goto", "file://" + f), ("unroll", "")] for n, f in files.items()}
        ref = os.path.join(OUT, "reference.json")
        asyncio.run(measure(steps, ref, os.path.join(OUT, "shots-ref"), browser_name=a.browser, blur=set(files),
                            keep={k: v for k, v in load(ref).items() if k not in files}))
        data = load(ref)  # the skill names a file:// page by its file name only
        for n in files:
            data[n]["url"] = "file://" + SIGNED_IN[n]
            data[n]["state"] = [["goto", "file://<signed-in>/" + SIGNED_IN[n]], ["unroll", ""]]
        with open(ref, "w") as fh:
            json.dump(data, fh, indent=1)
    measured = set(load(os.path.join(OUT, "reference.json")))
    candidate = {k: v for k, v in CANDIDATE.items() if k in measured}
    host = subprocess.Popen(["node", os.path.join(PKG, "examples", "web", "start.cjs")], stdout=subprocess.PIPE, text=True, cwd=REPO)
    try:
        line = host.stdout.readline()
        access = re.search(r"open (http://\S+)", line).group(1)
        base = access.split("/#")[0]
        asyncio.run(measure(candidate, os.path.join(OUT, "candidate.json"), os.path.join(OUT, "shots-app"), base=base, first=access, browser_name=a.browser))
    finally:
        host.terminate(); host.wait()
    # Page URLs on the Curbline side carry the Host's ephemeral port; record them without it.
    cand = os.path.join(OUT, "candidate.json")
    with open(cand) as fh:
        data = json.load(fh)
    for f in data.values():
        f["url"] = re.sub(r"^http://127\.0\.0\.1:\d+", "http://127.0.0.1:<port>", f.get("url", ""))
    with open(cand, "w") as fh:
        json.dump(data, fh, indent=1)
    with open(os.path.join(OUT, "layout-compare.txt"), "w") as fh:
        subprocess.run([sys.executable, os.path.join(SKILL, "layout_compare.py"), os.path.join(OUT, "reference.json"), cand,
                        "--title", "Curbline and Uber scheduled rides (web)"], stdout=fh, check=True)
    with open(os.path.join(OUT, "layout-compare.txt")) as fh:
        print(fh.read())


if __name__ == "__main__":
    main()
