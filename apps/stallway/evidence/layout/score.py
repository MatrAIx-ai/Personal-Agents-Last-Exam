#!/usr/bin/env python3
"""Measure four pages of Stallway in the states of the captured Shop pages, and score them.

    python3 apps/stallway/evidence/layout/score.py                 start the App, measure, compare, write the report
    python3 apps/stallway/evidence/layout/score.py reference NAME=URL ...    capture public Shop pages again

Needs Node 18 or later, Google Chrome, and a Python 3.9 or later with `pip install playwright`. When that is another
Python than the one on the path, name it: LAYOUT_PYTHON=/path/to/venv/bin/python python3 .../score.py

The first form starts the App with the public runtime on a free port and with a new temporary state folder, stops only
that process, and writes candidate.json, scores.txt, shots-app/ and report/ here. It opens no page of Shop. The access
link of the App is never printed or stored. It ends with the score table in Markdown, to paste into README.md.

The second form opens the given pages of shop.com in a new signed-out browser and writes reference.json, shots-ref/ and
../reference/. It stops at a refusal or a bot check and leaves that page's earlier capture as it was.

Both sides go through the same steps: load, settle, close the advertisement if there is one, check the state, measure
with the FACTS of the repository's gui-layout-compare, take the picture.
"""
import asyncio
import datetime
import hashlib
import json
import os
import pathlib
import re
import subprocess
import sys
import tempfile
import threading

HERE = pathlib.Path(__file__).resolve().parent
ROOT = HERE.parents[3]
TOOL = ROOT / "skills/env/skills/gui-layout-compare/scripts"
REFERENCE = HERE.parent / "reference"
VIEW = {"width": 1280, "height": 900}
SETTLE_MS = 2500

try:
    from playwright.async_api import async_playwright
except ImportError:
    other = os.environ.get("LAYOUT_PYTHON")
    if not other or os.environ.get("LAYOUT_PYTHON_TRIED"):
        sys.exit("Playwright is missing: pip install playwright, or set LAYOUT_PYTHON to a Python that has it.")
    os.environ["LAYOUT_PYTHON_TRIED"] = "1"
    os.execv(other, [other, *sys.argv])

sys.dont_write_bytecode = True
sys.path.insert(0, str(TOOL))
from layout_facts import CHALLENGE, FACTS, load, shoot, summary  # noqa: E402

# Our page for each reference page, and what has to be on it for the pair to be in the same state.
PAGES = {
    "home": ("", "main h1, main h2"),
    "search": ("search?q=boots", "main .grid > :nth-child(24)"),
    "product": ("product/casual-suede-ankle-boots?size=8", "main .size[aria-current=true]"),
    "store": ("store/tilde", "main .banner"),
}
# Nothing of this may be on a measured page of ours.
UNWANTED = "dialog[open], .toast, [role=alert], .alert"
# Shop lays an advertisement for its phone app over every page; it has a button to close it.
CLOSE_ADVERTISEMENT = r"""() => {
  const seen = n => n.getBoundingClientRect().width > 1;
  let box = [...document.querySelectorAll('div, section, aside')].filter(n => seen(n)
    && /^\s*Download the Shop app/.test(n.innerText || '')).pop();
  for (; box && box !== document.body; box = box.parentElement) {
    const button = [...box.querySelectorAll('button')].filter(seen).pop();
    if (button) { button.click(); return true; }
  }
  return false;
}"""

# Shop guesses a delivery ZIP code from the visitor's address, and shows reviewers' first names. Dots replace both
# after measuring and before the pictures.
MASK = r"""() => {
  const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n; (n = walk.nextNode());) {
    const line = n.parentElement.closest('div, p, button, li')?.innerText || '';
    if (/^\s*\d{5}\s*$/.test(n.data) || /Ships to/.test(n.data)) n.data = n.data.replace(/\d{5}/, '\u2022'.repeat(5));
    else if (/^[^\n]{1,40}\s·\s\d+ \w+ ago\s*$/.test(line) && !/^\s*(·|\d+ \w+ ago)/.test(n.data))
      n.data = n.data.replace(/^[^·]+/, '\u2022\u2022\u2022\u2022 ');
  }
}"""
MASKED = "the delivery ZIP code Shop guesses, and reviewers' first names, where the page shows them"
# Pictures below the window load late; the tall picture should not show them as empty boxes.
LOAD_PICTURES = r"""() => Promise.race([new Promise(done => setTimeout(done, 8000)),
  Promise.all([...document.images].map(i => { i.loading = 'eager'; return i.decode().catch(() => {}); }))])"""


class Refused(Exception):
    pass


async def measure(page, name, url, shots, required=None, window_shot=None):
    """Returns the facts of one page; both sides use this."""
    status = []
    page.on("response", lambda r: status.append(r.status)
            if r.request.is_navigation_request() and r.frame == page.main_frame else None)
    await load(page, url, SETTLE_MS)
    text = await page.evaluate("() => (document.title + ' ' + document.body.innerText).slice(0, 2000)")
    if CHALLENGE.search(text) or any(s in (401, 403, 429) for s in status):
        raise Refused(f"{name}: the site refused or shows a check; stopping")
    if required:
        if not await page.locator(required).count():
            raise RuntimeError(f"{name}: not in the expected state, nothing matches {required}")
        for found in await page.locator(UNWANTED).all():
            if await found.is_visible():
                raise RuntimeError(f"{name}: a message or dialog is open")
    elif await page.evaluate(CLOSE_ADVERTISEMENT):
        await page.wait_for_timeout(800)
    facts = await page.evaluate(FACTS)
    if not required:
        await page.evaluate(MASK)
    await page.evaluate(LOAD_PICTURES)
    if window_shot:
        await page.screenshot(path=window_shot, type="jpeg", quality=80)
    shots.mkdir(exist_ok=True)
    await shoot(page, str(shots / f"{name}.jpg"), facts)
    facts["shot"] = f"{shots.name}/{name}.jpg"
    print(f"{summary(name, facts)}  title \"{(await page.title())[:60]}\"", flush=True)
    return facts


def write_json(path, value):
    path.write_text(json.dumps(value, indent=1, ensure_ascii=False) + "\n", encoding="utf-8")


async def capture_reference(jobs):
    facts_file, list_file = HERE / "reference.json", REFERENCE / "captures.json"
    facts = json.loads(facts_file.read_text("utf-8")) if facts_file.exists() else {}
    listing = json.loads(list_file.read_text("utf-8"))
    async with async_playwright() as pw:
        browser = await pw.chromium.launch(channel="chrome", headless=True)
        page = await (await browser.new_context(viewport=VIEW, device_scale_factor=1, locale="en-US")).new_page()
        try:
            for name, url in jobs:
                picture = REFERENCE / f"shop-{name}.jpg"
                facts[name] = await measure(page, name, url, HERE / "shots-ref", window_shot=str(picture))
                entry = next(c for c in listing["captures"] if c["file"] == picture.name)
                entry.update(source_url=url, viewport=VIEW, signed_in=False, masked=MASKED, sha256=hashlib.sha256(
                    picture.read_bytes()).hexdigest(), captured_at=datetime.datetime.now(
                    datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"))
                facts[name]["url"] = url
                write_json(facts_file, {n: facts[n] for n in PAGES if n in facts})
                write_json(list_file, listing)
                for link in await page.evaluate(
                        "() => [...document.querySelectorAll('a[href*=\"/products/\"]')].slice(0, 30).map(a =>"
                        " a.href.split('?')[0] + '  ' + a.innerText.replace(/\\s+/g, ' ').slice(0, 90))"):
                    print("   ", link)
        finally:
            await browser.close()


async def measure_app(access_url):
    origin = access_url.split("/#")[0]
    facts = {}
    async with async_playwright() as pw:
        browser = await pw.chromium.launch(channel="chrome", headless=True)
        head, node = (subprocess.run(c, cwd=ROOT, text=True, stdout=subprocess.PIPE).stdout.strip()
                      for c in (["git", "rev-parse", "--short", "HEAD"], ["node", "--version"]))
        print(f"Measured {datetime.date.today()} on commit {head}: Chrome {browser.version}, Node {node}, "
              f"{VIEW['width']} x {VIEW['height']}, settle {SETTLE_MS} ms", flush=True)
        try:
            context = await browser.new_context(viewport=VIEW, device_scale_factor=1, locale="en-US")
            page = await context.new_page()
            try:
                await load(page, access_url, SETTLE_MS)
            except Exception as error:  # its text would hold the access link
                raise RuntimeError(f"the App did not open ({type(error).__name__})") from None
            await page.close()
            for name, (path, required) in PAGES.items():
                page = await context.new_page()
                facts[name] = await measure(page, name, f"{origin}/#/{path}", HERE / "shots-app", required)
                facts[name]["url"] = f"http://127.0.0.1/#/{path}"  # without the port, which differs in each run
                await page.close()
        finally:
            await browser.close()
    return facts


def score():
    with tempfile.TemporaryDirectory(prefix="stallway-layout-") as state:
        host = subprocess.Popen(
            ["node", "runtime/web/server.cjs", "--app", "stallway", "--registry", "apps/stallway/registry.json",
             "--run", "layout", "--profile", "sandbox", "--state-dir", state],
            cwd=ROOT, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True)
        timer = threading.Timer(60, host.kill)
        timer.start()
        try:
            found = next(filter(None, (re.search(r"http://127\S+#access=\S+", line) for line in host.stdout)), None)
            timer.cancel()
            if not found:
                sys.exit("The App did not start:\n" + re.sub(r"access=\S+", "access=...", host.stderr.read()))
            write_json(HERE / "candidate.json", asyncio.run(measure_app(found.group(0))))
        finally:
            timer.cancel()
            host.terminate()
            host.wait(20)

    for old in (HERE / "report" / "shots").glob("*.jpg"):
        old.unlink()
    command = [sys.executable, "-B", str(TOOL / "layout_compare.py"), "reference.json", "candidate.json"]

    def run(*more):
        return subprocess.run([*command, *more], cwd=HERE, check=True, text=True, stdout=subprocess.PIPE).stdout

    (HERE / "scores.txt").write_text(run("--title", "Stallway and Shop").lstrip("\n"), encoding="utf-8")
    result = json.loads(run("--json", "--no-report"))
    print("\n| Page | Shop | Stallway | Score |\n| --- | --- | --- | --- |")
    for name in PAGES:
        value = result["pages"][name]["score"]
        print(f"| {name.capitalize()} | [picture](shots-ref/{name}.jpg) | [picture](shots-app/{name}.jpg) | "
              f"{'not scored' if value is None else format(value, '.2f')} |")
    print(f"| **Average** | | | **{result['average']:.2f}, {result['status']}, pass mark {result['pass_mark']:.2f}** |")


if __name__ == "__main__":
    try:
        if len(sys.argv) == 1:
            score()
        elif sys.argv[1] == "reference" and len(sys.argv) > 2:
            wanted = [a.split("=", 1) for a in sys.argv[2:]]
            if any(len(j) != 2 or j[0] not in PAGES or not j[1].startswith("https://shop.com/") for j in wanted):
                sys.exit("Give NAME=https://shop.com/..., NAME one of " + ", ".join(PAGES))
            asyncio.run(capture_reference(wanted))
        else:
            sys.exit(__doc__)
    except (Refused, RuntimeError) as error:
        sys.exit(str(error))
