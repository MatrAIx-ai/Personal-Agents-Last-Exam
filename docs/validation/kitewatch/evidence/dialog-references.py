#!/usr/bin/env python3
"""Reference screenshots of two YouTube dialogs, each beside Kitewatch's own dialog in the same state, for the GUI
evidence index. They are reference pictures, not layout pairs.

    python3 docs/validation/kitewatch/evidence/dialog-references.py --mhtml-dir DIR [--out DIR] [--port N]
    python3 docs/validation/kitewatch/evidence/dialog-references.py --dry-run-with FILE.mhtml --out SCRATCH_DIR
    python3 docs/validation/kitewatch/evidence/dialog-references.py --kitewatch-only --out SCRATCH_DIR [--port N]

The dialogs:
- save:  YouTube's watch page with Save open (nothing ticked), from save-dialog.mhtml;
         Kitewatch's watch page of ESA's "MTM’s selfie footage of BepiColombo’s eight-year journey", a video in no playlist, with
         Save open (nothing ticked).
- pause: YouTube's History with the "Pause watch history" confirmation open (not confirmed), from pause-dialog.mhtml;
         Kitewatch's History with its "Pause watch history?" confirmation open, then cancelled.
- not-found: YouTube's watch page for a video that does not exist (https://www.youtube.com/watch?v=Kitewatch00), live and
         signed out, with the public pages' treatment of capture/youtube.py (BLUR_PUBLIC); Kitewatch's Not found for a
         video that does not exist.

The MHTML files are pages saved by hand in the contributor's Brave browser (Chromium), signed in ("Webpage, Single File"). They stay
outside the repository (--mhtml-dir); the result names each page by its YouTube path only, never the local file.
A missing file leaves its reference "pending capture"; Kitewatch's dialog is still taken.

Rendering, in installed Google Chrome at 1360x900 with the layout comparison's own loader (apps/kitewatch/evidence/
layout/capture/skill.py), then the one blur treatment of the published reference pictures (the layout README states it):
- everything but the dialog: blurred at 20 px (every element beside the dialog or beside one of its containers, up
  to the page), so the page behind it, the guide, the account and the watched video cannot be read, whatever the
  page's layout;
- in the dialog: every picture (thumbnail, avatar) at 20 px; every row of a list (in the Save dialog, a playlist,
  that is the contributor's saved items) at 8 px; every other text at 8 px except the dialog's title, its buttons
  and, in a confirmation dialog, its explanation; any text holding an "@" (an email address or a handle) at 8 px.
  So the dialog's structure and interface text stay readable and nothing of the account can be read. A text with an
  "@" names the account: it, and any text in the dialog holding one of its words (the account's name), is blurred at
  20 px. The result names each saved page by its path without its query, so the watched video is not named.
Kitewatch's pictures are Commons photographs and are not blurred. Writes reference-dialog-<name>.jpg,
kitewatch-dialog-<name>.jpg, reference-not-found.jpg, kitewatch-not-found.jpg and dialog-references.json into --out
(default: this folder).

--dry-run-with renders one existing MHTML for both references, to check the loader and the treatment before the
real files exist; it does not require a dialog, and its output must go to a scratch folder, never this one.
--kitewatch-only takes Kitewatch's side only (no YouTube page is loaded, saved or live), for a new Kitewatch package
beside the YouTube pictures already published; each row's reference is "kept".
"""
import argparse
import asyncio
import datetime
import json
import os
import re
import shutil
import sys
import tempfile

sys.dont_write_bytecode = True   # no __pycache__ beside the package's capture scripts (it would change the package hash)

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, "..", "..", "..", ".."))
sys.path.insert(0, os.path.join(ROOT, "apps", "kitewatch", "evidence", "layout", "capture"))
from skill import CHALLENGE, load, DESKTOP, SETTLE  # noqa: E402
from kitewatch import start_host, ready, NO_TOAST  # noqa: E402
from youtube import BLUR_PUBLIC, BLUR_ACCOUNT, INTERFACE  # noqa: E402
from playwright.async_api import async_playwright  # noqa: E402

DIALOGS = [
    {"name": "save", "mhtml": "save-dialog.mhtml", "youtube": "A watch page with Save open, nothing ticked (a video from the contributor's history, so neither it nor its address is shown)",
     "route": "#/video/vid-c199187015", "kitewatch": "MTM’s selfie footage of BepiColombo’s eight-year journey (`#/video/…`), a video in no playlist, with Save open (nothing ticked)", "open": "[data-action=save]"},
    {"name": "pause", "mhtml": "pause-dialog.mhtml", "youtube": "History with the \"Pause watch history\" confirmation open, not confirmed",
     "route": "#/history", "kitewatch": "History (`#/history`) with the \"Pause watch history?\" confirmation open, then cancelled", "open": "[data-action=pause]"},
    {"name": "not-found", "live": "https://www.youtube.com/watch?v=Kitewatch00", "youtube": "The watch page of a video that does not exist, signed out",
     "route": "#/video/vid-c0000000", "kitewatch": "The watch page of a video that does not exist (`#/video/…`): Not found", "wait": "[data-not-found]"},
    # last: pausing changes the run's state
    {"name": "paused", "mhtml": "paused-history.mhtml", "page": True, "youtube": "Watch history with history paused (the contributor paused it for the capture and turned it on again)",
     "route": "#/history", "kitewatch": "History (`#/history`) after Pause watch history and confirm", "pause": True, "wait": "[data-paused]"},
]
SEEN = "() => document.title + ' ' + (document.body ? document.body.innerText.slice(0, 3000) : '')"

# The page behind the dialog: as BLUR_ACCOUNT in capture/youtube.py, without the popup container that holds the dialog.
TREAT = r"""() => {
  const st = document.createElement('style');
  st.textContent = 'ytd-page-manager, #guide, tp-yt-app-drawer, ytd-mini-guide-renderer, #masthead #end, #country-code,'
    + ' ytd-notification-topbar-button-renderer, #avatar-btn, ytd-topbar-logo-renderer, #masthead #logo {filter: blur(20px) !important}';
  document.head.appendChild(st);
  const seen = e => { const r = e.getBoundingClientRect(), s = getComputedStyle(e); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none'; };
  // the dialog: the largest visible box in the popup container
  const boxes = [...document.querySelectorAll('ytd-popup-container tp-yt-paper-dialog, ytd-popup-container tp-yt-iron-dropdown, ytd-popup-container [role=dialog]')]
    .filter(seen).map(e => [e, e.getBoundingClientRect()]).filter(([, r]) => r.width >= 200 && r.height >= 100).sort((a, b) => b[1].width * b[1].height - a[1].width * a[1].height);
  const blur = (e, px) => { e.style.setProperty('filter', 'blur(' + px + 'px)', 'important'); };
  if (!boxes.length) {
    // no dialog: blur the whole page, so nothing of the account can show
    for (const e of document.body.children) blur(e, 20);
    return {dialog: false};
  }
  const d = boxes[0][0], confirm = !!d.querySelector('yt-confirm-dialog-renderer, ytd-confirm-dialog-renderer');
  // Everything but the dialog: each element beside the dialog or beside one of its containers, up to the page, is
  // blurred at 20 px. This holds whatever the page's layout (on a watch page the title, the channel and the related
  // videos sit outside the containers named above).
  const chain = new Set(), up = x => x.parentElement || (x.getRootNode && x.getRootNode().host) || null;
  for (let x = d; x && x !== document.documentElement; x = up(x)) chain.add(x);
  let behind = 0;
  for (const a of chain) {
    const par = a.parentElement || a.parentNode;
    if (!par || !par.children) continue;
    for (const sib of par.children) if (!chain.has(sib) && !['STYLE', 'SCRIPT', 'LINK', 'META'].includes(sib.tagName)) { blur(sib, 20); behind++; }
  }
  let pictures = 0, texts = 0, kept = [];
  for (const i of d.querySelectorAll('img, yt-img-shadow, yt-avatar-shape, [class*=thumbnail], [class*=avatar]')) { blur(i, 20); pictures++; }
  // a row of the Save dialog (a playlist the contributor saves to) is always blurred, whatever its markup
  const ROW = 'ytd-playlist-add-to-option-renderer, yt-list-item-view-model, .ytListItemViewModelLayoutWrapper, [class^=ytListItemViewModel], [role=listitem], [role=option], [role=menuitemcheckbox], [role=checkbox], tp-yt-paper-checkbox';
  const keep = e => !e.closest(ROW) && !!e.closest('h1, h2, h3, [role=heading], #title, #header, [id*=title], [class*=title-text], [class*=header], button, [role=button], yt-button-shape, tp-yt-paper-button, a.yt-spec-button-shape-next')
    || (confirm && !!e.closest('#content, #main, yt-formatted-string#text, [id*=dialog-text], [class*=body]'));
  const walk = document.createTreeWalker(d, NodeFilter.SHOW_TEXT);
  const parents = new Set();
  for (let n; (n = walk.nextNode());) if (n.data.trim() && n.parentElement) parents.add(n.parentElement);
  // The account: a text with an "@" names it (a name and an email address). Its words are the account's name; any text
  // in the dialog holding one of them is blurred fully (20 px), as is the line itself.
  const names = new Set();
  for (const p of parents) if (/@/.test(p.textContent)) for (const w of p.textContent.split(/[\s()<>,;:]+/)) if (w.length >= 2 && !/@/.test(w)) names.add(w);
  const esc = w => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const holdsName = t => [...names].some(w => new RegExp('(^|[^\\p{L}])' + esc(w) + '($|[^\\p{L}])', 'u').test(t));
  let account = 0;
  for (const p of parents) {
    const t = p.textContent.trim();
    if (/@/.test(t) || holdsName(t)) { blur(p, 20); account++; }
    else if (!keep(p)) { blur(p, 8); texts++; } else kept.push(t.slice(0, 60));
  }
  return {dialog: true, confirm, behind, pictures, texts, account, kept: [...new Set(kept)].slice(0, 12), box: boxes[0][1].width + 'x' + boxes[0][1].height};
}"""


def youtube_path(mhtml):
    with open(mhtml, "rb") as fh:
        head = fh.read(4000).decode("latin-1")
    m = re.search(r"Snapshot-Content-Location: (\S+)", head)
    url = m.group(1) if m else ""
    if not re.match(r"https://(www|m)\.youtube\.com/", url):
        raise RuntimeError("the saved page is not a YouTube page")
    # the path only, without its query: a watch page's video, from the contributor's history, is not named
    return re.sub(r"[?#].*$", "", re.sub(r"^https://[^/]+", "", url))


async def main():
    ap = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    ap.add_argument("--mhtml-dir")
    ap.add_argument("--dry-run-with", help="render this one MHTML for both references (a check before the real files exist)")
    ap.add_argument("--out", default=HERE)
    ap.add_argument("--kitewatch-only", action="store_true", help="take Kitewatch's side only; load no YouTube page")
    ap.add_argument("--port", type=int, default=4523)
    a = ap.parse_args()
    if a.dry_run_with and os.path.abspath(a.out) == HERE:
        raise SystemExit("a dry run writes to a scratch folder, never to the evidence folder")
    os.makedirs(a.out, exist_ok=True)
    now = lambda: datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    result = {"viewport": DESKTOP, "dry_run": bool(a.dry_run_with), "dialogs": []}
    state = tempfile.mkdtemp(prefix="kitewatch-dialogs-")
    proc, access, run = start_host(ROOT, a.port, state)
    origin = access.split("#")[0].rstrip("/")
    try:
        async with async_playwright() as pw:
            browser = await pw.chromium.launch(channel="chrome", headless=True)
            result["browser"] = "Google Chrome " + browser.version + ", headless, Playwright (Python)"
            context = await browser.new_context(viewport=DESKTOP, device_scale_factor=1)
            first = await context.new_page()
            await load(first, access, SETTLE)
            await ready(first)
            await first.close()
            for d in DIALOGS:
                row = {k: d[k] for k in ("name", "youtube", "kitewatch")}
                if a.kitewatch_only:
                    row["reference"] = "kept"
                elif d.get("live"):
                    page = await context.new_page()
                    await load(page, d["live"], SETTLE)
                    if CHALLENGE.search(await page.evaluate(SEEN)):
                        raise RuntimeError(d["name"] + ": the page is a bot check, not the page")
                    shown = await page.evaluate(SEEN)
                    if "available" not in shown:
                        raise RuntimeError(d["name"] + ": YouTube did not show its unavailable-video message")
                    blurred = await page.evaluate(BLUR_PUBLIC, "")
                    await page.wait_for_timeout(500)
                    await page.screenshot(path=os.path.join(a.out, f"reference-{d['name']}.jpg"), type="jpeg", quality=75)
                    row.update({"reference": "reference-" + d["name"] + ".jpg", "youtube_url": d["live"], "rendered_at": now(), "treatment": {"public_marks": blurred}})
                    await page.close()
                elif not (src := a.dry_run_with or (os.path.join(a.mhtml_dir, d["mhtml"]) if a.mhtml_dir else None)) or not os.path.exists(src):
                    row["reference"] = "pending capture"
                else:
                    page = await context.new_page()
                    await load(page, "file://" + os.path.abspath(src), SETTLE)
                    if CHALLENGE.search(await page.evaluate(SEEN)):
                        raise RuntimeError(d["name"] + ": the saved page is a bot check, not the page")
                    if d.get("page"):   # a whole signed-in page: the six layout pages' treatment (capture/youtube.py)
                        treated = {"page": await page.evaluate(BLUR_ACCOUNT, INTERFACE)}
                    else:
                        treated = await page.evaluate(TREAT)
                        if not treated["dialog"] and not a.dry_run_with:
                            raise RuntimeError(d["name"] + ": no open dialog in the saved page")
                    await page.wait_for_timeout(500)
                    ref = ("reference-" if d.get("page") else "reference-dialog-") + d["name"] + ".jpg"
                    await page.screenshot(path=os.path.join(a.out, ref), type="jpeg", quality=75)
                    row.update({"reference": ref, "youtube_path": youtube_path(src), "rendered_at": now(), "treatment": treated})
                    await page.close()
                page = await context.new_page()
                await load(page, origin + "/" + d["route"], SETTLE)
                await ready(page)
                if d.get("open"):
                    await page.click(d["open"])
                    await page.wait_for_selector("dialog[open]", timeout=30000)
                elif d.get("pause"):
                    await page.click("[data-action=pause]")
                    await page.wait_for_selector("dialog[open]", timeout=30000)
                    await page.click("dialog[open] [data-action=dialog-ok]")
                    await page.wait_for_selector(d["wait"], timeout=30000)
                    await ready(page)
                    # the confirmation toast hides itself after 4 s; YouTube's saved page has none, so the picture waits for it
                    await page.wait_for_function(NO_TOAST, timeout=15000)
                else:
                    await page.wait_for_selector(d["wait"], timeout=30000)
                await page.wait_for_timeout(SETTLE)
                kpic = ("kitewatch-dialog-" if d.get("open") else "kitewatch-") + d["name"] + ".jpg"
                if d.get("pause"):
                    await page.evaluate("window.scrollTo(0, 0)")
                await page.screenshot(path=os.path.join(a.out, kpic), type="jpeg", quality=75)
                if d["name"] == "save" and await page.locator("dialog[open] input[type=checkbox]:checked").count():
                    raise RuntimeError("save: a box is ticked in Kitewatch's dialog; the state must be nothing ticked")
                row.update({"kitewatch_picture": kpic, "kitewatch_taken_at": now(),
                            "kitewatch_text": (await page.inner_text("dialog[open]" if d.get("open") else d["wait"])).strip().replace("\n", " · ")[:200]})
                cancel = await page.query_selector("dialog[open] [data-action=dialog-cancel], dialog[open] button[value=cancel]")
                if cancel:
                    await cancel.click()
                await page.close()
                result["dialogs"].append(row)
                print(d["name"] + ": " + json.dumps({k: row.get(k) for k in ("reference", "youtube_path", "youtube_url", "treatment", "kitewatch_text")}), flush=True)
            await browser.close()
    finally:
        proc.terminate()
        proc.wait(timeout=20)
        shutil.rmtree(state, ignore_errors=True)
    with open(os.path.join(a.out, "dialog-references.json"), "w") as fh:
        json.dump(result, fh, indent=1)
        fh.write("\n")


if __name__ == "__main__":
    asyncio.run(main())
