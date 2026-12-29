#!/usr/bin/env python3
"""Control sweep for the MeepleTable GUI on the shared Web Host.

Starts the evidence host (MeepleTable + Mail, cafe-001 seed loaded), then in a
real Chromium: exercises every navigation item, tab, pill, filter, sort,
pagination control and form; checks reload, back/forward and direct route
visits; and verifies one write each way between the GUI and the MCP tools.
Writes evidence/validation/control-sweep.json and screenshots.

Requires: pip install playwright && python3 -m playwright install chromium
Run: python3 apps/meepletable/scripts/control-sweep.py
"""
import asyncio
import json
import os
import subprocess
import sys
import tempfile
import time

APP = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ROOT = os.path.abspath(os.path.join(APP, "..", ".."))
OUT = os.path.join(APP, "evidence", "validation")
SHOTS = os.path.join(OUT, "shots")
checks = []
console_errors = []
failed_requests = []


def check(name, ok, detail=""):
    checks.append({"name": name, "passed": bool(ok), "detail": str(detail)[:300]})
    print(("PASS " if ok else "FAIL ") + name + (f" — {detail}" if detail else ""), flush=True)


def mcp(host, tool, args=None):
    out = subprocess.run(
        ["node", os.path.join(APP, "scripts", "mcp-call.cjs"), host["registry"],
         host["stateDir"], host["run"], tool, json.dumps(args or {})],
        capture_output=True, text=True, timeout=120, cwd=ROOT)
    if out.returncode != 0:
        raise RuntimeError(f"mcp {tool}: {out.stderr[-400:]}")
    return json.loads(out.stdout)


def advance_time(host, virtual_now):
    out = subprocess.run(
        ["node", os.path.join(APP, "scripts", "advance-time.cjs"), host["registry"],
         host["stateDir"], host["run"], virtual_now],
        capture_output=True, text=True, timeout=120, cwd=ROOT)
    if out.returncode != 0:
        raise RuntimeError(f"advance_time {virtual_now}: {out.stderr[-400:]}")
    return json.loads(out.stdout)


async def wait_text(page, needle=None, absent=None, timeout=90):
    # The host CSP (script-src 'self') blocks wait_for_function string eval;
    # poll innerText from Python instead.
    deadline = time.time() + timeout
    while time.time() < deadline:
        text = await page.evaluate("document.body.innerText")
        if (needle is None or needle in text) and (absent is None or absent not in text):
            return text
        await page.wait_for_timeout(400)
    raise TimeoutError(f"waiting for {needle!r} absent {absent!r}")


async def wait_status(page, needle, timeout=90):
    await wait_text(page, needle, timeout=timeout)


async def main():
    try:
        from playwright.async_api import async_playwright
    except ImportError:
        sys.exit("pip install playwright && python3 -m playwright install chromium")
    os.makedirs(SHOTS, exist_ok=True)
    state = tempfile.mkdtemp(prefix="pale-meepletable-sweep-")
    proc = subprocess.Popen(
        ["node", os.path.join(APP, "scripts", "evidence-host.cjs"), "meepletable-sweep", state],
        stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, cwd=ROOT)
    host = None
    try:
        deadline = time.time() + 120
        while time.time() < deadline:
            line = proc.stdout.readline()
            if not line:
                break
            try:
                host = json.loads(line)
                break
            except json.JSONDecodeError:
                print(line.rstrip())
        if not host:
            raise RuntimeError("evidence host did not start")
        async with async_playwright() as pw:
            browser = await pw.chromium.launch(headless=True)
            ctx = await browser.new_context(viewport={"width": 1440, "height": 1000})
            page = await ctx.new_page()
            page.on("console", lambda m: console_errors.append(m.text) if m.type == "error" else None)
            page.on("pageerror", lambda e: console_errors.append(str(e)))
            page.on("requestfailed", lambda r: failed_requests.append(r.url))
            base = host["url"]

            await page.goto(host["accessUrl"], wait_until="domcontentloaded")
            await page.wait_for_selector(".game-row", timeout=180000)
            check("library loads on shared host with game rows", await page.locator(".game-row").count() == 25)
            text = await page.evaluate("document.body.innerText")
            check("no record ids or route ids in library text",
                  "game-0" not in text and "mt-game" not in text and "Synthetic" not in text)
            check("licensed same-game photos on library rows, credited",
                  await page.locator("img.thumb").count() > 0
                  and await page.locator(".cell-thumb").count()
                  == await page.locator("img.thumb").count()
                  and await page.evaluate(
                      "Array.from(document.querySelectorAll('img.thumb'))"
                      ".every(i => /CC0|CC BY/.test(i.title))"),
                  await page.locator("img.thumb").count())
            players_options = await page.evaluate(
                "Array.from(document.querySelectorAll('#f-players option')).map(o => o.textContent)")
            check("players filter writes 1 player", "1 player" in players_options
                  and "1 players" not in players_options, players_options[:3])
            await page.screenshot(path=os.path.join(SHOTS, "library.png"))

            await page.click("[data-complexity='medium']")
            await wait_text(page, "games match", absent="300 games match")
            check("complexity pill filters", True, await page.locator("main p").nth(1).inner_text())
            await page.click("[data-complexity='']")
            await wait_text(page, "300 games match")
            await page.select_option("#f-players", "4")
            await wait_text(page, absent="300 games match")
            check("players filter", True)
            await page.select_option("#f-players", "")
            await wait_text(page, "300 games match")
            await page.select_option("#f-time", "60")
            await wait_text(page, absent="300 games match")
            check("playing-time filter", True)
            await page.select_option("#f-time", "")
            await wait_text(page, "300 games match")
            await page.select_option("#f-category", "Strategy")
            await wait_text(page, absent="300 games match")
            check("category tab filter", True)
            await page.select_option("#f-category", "")
            await page.click("[data-tab='az']")
            await page.click("[data-letter='T']")
            await wait_text(page, "Ticket to Ride")
            check("A/Z tab letter filter", True)
            await page.click("[data-letter='']")
            await page.click("[data-tab='search']")
            await page.fill("#f-query", "Ticket to Ride")
            await page.dispatch_event("#f-query", "change")
            await wait_text(page, "1 game matches")
            check("search tab writes 1 game matches", True)
            await page.click(".game-title")
            await page.wait_for_selector("#incident-form", timeout=60000)
            detail = await page.evaluate("document.body.innerText")
            check("game detail via games.get with copies", "Copy 1" in detail and "TICKET TO RIDE" in detail)
            check("detail shows labels, not raw values",
                  any(x in detail for x in ("Easy", "Medium", "Hard"))
                  and "Available" in detail
                  and "COMPLEXITY medium" not in detail
                  and "COMPLEXITY light" not in detail)
            check("detail shows licensed game photo with credit",
                  await page.locator("img.detail-photo").count() == 1
                  and ("CC BY" in detail or "CC0" in detail))
            await page.screenshot(path=os.path.join(SHOTS, "game-detail.png"))
            await page.click("#incident-form button[type='submit']")
            await page.wait_for_timeout(400)
            check("incident description is required in the form",
                  await page.evaluate("document.querySelector('#incident-note').required"
                                      " && !document.querySelector('#incident-form').checkValidity()"))
            await page.fill("#incident-note", "One train piece missing at return.")
            await page.click("#incident-form button[type='submit']")
            await wait_status(page, "incident was recorded")
            check("incident report from detail", True)
            # Resolve it again over MCP so the flagged copy returns to
            # the shelf for the hold checks below (the GUI form no
            # longer offers the in-session copy, so the available copy
            # is the one flagged).
            resolved = mcp(host, "meepletable.incidents.resolve",
                           {"incident_id": "incident-001"})
            check("incident resolve over MCP returns the copy",
                  resolved.get("status") == "committed",
                  resolved.get("message", resolved.get("status")))
            await page.click("text=Back to the game library")
            await page.wait_for_selector(".game-row", timeout=180000)
            await page.click("[data-tab='search']")
            await page.fill("#f-query", "")
            await page.dispatch_event("#f-query", "change")
            await wait_text(page, "300 games match")
            await page.click("[data-tab='search']")
            await page.fill("#f-query", "10 Days in Africa")
            await page.dispatch_event("#f-query", "change")
            await wait_text(page, "1 game matches")
            await page.click(".game-title")
            await page.wait_for_selector("#incident-form", timeout=60000)
            check("previously unpictured game detail loads without a picture",
                  await page.locator("img.detail-photo").count() == 0
                  and "10 DAYS IN AFRICA" in await page.evaluate("document.body.innerText"))
            await page.click("text=Back to the game library")
            await page.wait_for_selector(".game-row", timeout=180000)
            await page.click("[data-tab='search']")
            await page.fill("#f-query", "")
            await page.dispatch_event("#f-query", "change")
            await wait_text(page, "300 games match")
            await page.select_option("#f-sort", "az")
            await page.wait_for_timeout(500)
            first = await page.locator(".game-title").first.inner_text()
            check("sort A to Z", first[0].isdigit() or first.startswith("A"), first)
            await page.click("#page-next")
            await wait_text(page, "Page 2 of")
            check("pagination next", True)
            await page.click("#page-prev")
            await wait_text(page, "Page 1 of")
            check("pagination previous", True)
            for _ in range(11):
                await page.click("#page-next")
                await page.wait_for_timeout(250)
            await wait_text(page, "Page 12 of")
            check("last library page rows load, pictures credited",
                  await page.locator(".game-row").count() > 0
                  and await page.evaluate(
                      "Array.from(document.querySelectorAll('img.thumb'))"
                      ".every(i => /CC0|CC BY/.test(i.title))"))
            for _ in range(11):
                await page.click("#page-prev")
                await page.wait_for_timeout(150)
            await wait_text(page, "Page 1 of")
            await page.locator("[data-hold]").first.click()
            await wait_status(page, "is held for your group")
            check("hold a copy from library", True)
            await page.locator("[data-release-hold]").first.click()
            await wait_status(page, "Hold released")
            check("release hold from library", True)
            # Unknown and malformed game links show a not-found page.
            await page.goto(f"{base}/#/mt-game-detail/no-such-game", wait_until="domcontentloaded")
            await wait_text(page, "GAME NOT FOUND")
            check("unknown game detail shows not found", True)
            await page.goto(f"{base}/#/mt-game-detail/%20%20", wait_until="domcontentloaded")
            await wait_text(page, "GAME NOT FOUND")
            check("malformed game detail shows not found", True)
            # Best-for outside the player range is hidden (Avalon).
            await page.goto(f"{base}/#/mt-game-detail/avalon", wait_until="domcontentloaded")
            await wait_text(page, "AVALON")
            avalon = await page.evaluate("document.body.innerText")
            check("best-for hidden when outside player range",
                  "Best for: 8" not in avalon and "2 players" in avalon)

            await page.click("text=Reservations")
            await page.wait_for_selector("#reserve-form", timeout=60000)
            await page.screenshot(path=os.path.join(SHOTS, "reserve.png"))
            reserve_text = await page.evaluate("document.body.innerText")
            check("other groups' reservations are read-only",
                  "Another group — read only" in reserve_text
                  and "Your group" in reserve_text and "Confirmed" in reserve_text)
            own_rows = await page.locator(".row-card", has_text="Your group").count()
            check("cancel/check-in/change only on own reservations",
                  await page.locator("[data-cancel]").count() == own_rows
                  and await page.locator("[data-checkin]").count() == own_rows
                  and await page.locator("[data-change]").count() == own_rows,
                  f"own={own_rows}")
            check("cafe photos credited on reserve page",
                  "CC BY" in reserve_text and await page.locator("img.cafe-photo").count() >= 1)
            check("upcoming reservations all shown with a count",
                  "UPCOMING RESERVATIONS (" in reserve_text
                  and await page.locator(".row-card").count() > 12,
                  await page.locator(".row-card").count())
            check("same-day booking end is a time only",
                  await page.evaluate(
                      "/\\w{3}, \\w{3} \\d+, \\d+:\\d+ [AP]M to \\d+:\\d+ [AP]M/"
                      ".test(document.body.innerText)"
                      " && !/to \\w{3}, \\w{3} \\d+,/.test(document.body.innerText)"))
            check("favicon served, no 404",
                  await page.evaluate(
                      "fetch('/favicon.ico').then(r => r.status)") == 200)
            # Change the far-future own reservation through the GUI form.
            dec_row = page.locator(".row-card", has_text="Dec 21").first
            await dec_row.locator("[data-change]").click()
            await wait_text(page, "CHANGE YOUR RESERVATION")
            await page.select_option("#r-time", "19:00")
            await page.select_option("#r-duration", "120")
            await page.click("#reserve-submit")
            await wait_status(page, "Reservation updated")
            check("change reservation from GUI", True,
                  await page.locator(".status").inner_text())
            found = mcp(host, "meepletable.reservations.list", {"status": "confirmed", "limit": 500})
            changed = [r for r in found["items"] if r["starts_at"] == "2026-12-21T19:00:00-08:00"]
            check("GUI change visible over MCP with local-offset ends_at",
                  len(changed) == 1 and changed[0]["ends_at"] == "2026-12-21T21:00:00-08:00",
                  changed[0]["ends_at"] if changed else "none")
            # A past date cannot be submitted from the GUI form.
            await page.fill("#r-date", "2026-11-01")
            check("past reservation date blocked in GUI form",
                  await page.evaluate("!document.querySelector('#reserve-form').checkValidity()"))
            # A refused reservation must keep every chosen field.
            await page.fill("#r-date", "2026-11-25")
            await page.select_option("#r-time", "19:00")
            await page.select_option("#r-size", "6")
            await page.select_option("#r-game", "azul")
            await page.click("#reserve-form button[type='submit']")
            await wait_status(page, "does not fit")
            kept = await page.evaluate(
                "[document.querySelector('#r-date').value,"
                " document.querySelector('#r-time').value,"
                " document.querySelector('#r-size').value,"
                " document.querySelector('#r-game').value]")
            check("refused reservation keeps form values",
                  kept == ["2026-11-25", "19:00", "6", "azul"], kept)
            await page.fill("#r-date", "2026-12-20")
            await page.select_option("#r-time", "18:00")
            await page.select_option("#r-size", "4")
            await page.select_option("#r-game", "ticket-to-ride")
            # Pick a table with no seed booking overlapping that slot.
            busy = {r["table_id"] for r in mcp(host, "meepletable.reservations.list",
                    {"status": "confirmed", "limit": 500})["items"]
                    if r["starts_at"] < "2026-12-20T20:00:00-08:00"
                    and "2026-12-20T18:00:00-08:00" < r["ends_at"]}
            free_table = next(t for t in mcp(host, "meepletable.tables.list",
                              {"limit": 100})["items"]
                              if t["capacity"] >= 4 and t["id"] not in busy)
            await page.select_option("#r-table", free_table["id"])
            # Two submits in the same tick: the in-flight guard must
            # drop the second, so the double click books exactly once
            # (a real dblclick can land its second click after the
            # first booking commits and race the status line instead).
            await page.wait_for_selector("#reserve-submit:enabled", timeout=60000)
            await page.evaluate(
                "const f=document.querySelector('#reserve-form');"
                "f.requestSubmit();f.requestSubmit();")
            await wait_status(page, "will be held at the counter")
            check("reserve table from GUI (double click books once)", True,
                  await page.locator(".status").inner_text())
            found = mcp(host, "meepletable.reservations.list", {"status": "confirmed", "limit": 500})
            gui_res = [r for r in found["items"] if r["starts_at"] == "2026-12-20T18:00:00-08:00" and r["group_size"] == 4]
            check("GUI reservation visible over MCP exactly once", len(gui_res) == 1 and gui_res[0]["ends_at"].endswith("-08:00"), gui_res[0]["ends_at"] if gui_res else "none")

            await page.fill("#r-date", "2027-12-25")
            await page.select_option("#r-time", "19:00")
            await page.select_option("#r-size", "2")
            await page.select_option("#r-game", "")
            await page.click("#reserve-submit")
            # Wait for the status line itself, not the same date in the
            # upcoming list, so the write has really finished.
            await wait_status(page, "for 2 on Sat, Dec 25, 2027")
            check("booking outside current year shows the year", True,
                  await page.locator(".status").inner_text())
            # No copy free: the confirmation must not promise a hold.
            dixit_game = next(g for g in mcp(host, "meepletable.games.list",
                              {"query": "Dixit"})["items"] if g["title"] == "Dixit")
            dixit_holds = []
            for _ in range(dixit_game["copies_available"]):
                held = mcp(host, "meepletable.games.hold", {"game_id": dixit_game["id"]})
                if held.get("status") == "committed":
                    dixit_holds.append(held["id"])
            # The MCP holds moved the shared state; refresh the page so
            # its next write is not (correctly) refused as out of date.
            await page.click("#refresh")
            await wait_status(page, "Refreshed")
            await page.fill("#r-date", "2026-12-22")
            await page.select_option("#r-time", "18:00")
            await page.select_option("#r-size", "4")
            await page.select_option("#r-game", "dixit")
            busy = {r["table_id"] for r in mcp(host, "meepletable.reservations.list",
                    {"status": "confirmed", "limit": 500})["items"]
                    if r["starts_at"] < "2026-12-22T20:00:00-08:00"
                    and "2026-12-22T18:00:00-08:00" < r["ends_at"]}
            free_table = next(t for t in mcp(host, "meepletable.tables.list",
                              {"limit": 100})["items"]
                              if t["capacity"] >= 4 and t["id"] not in busy)
            await page.select_option("#r-table", free_table["id"])
            await page.click("#reserve-submit")
            try:
                await wait_status(page, "No copy of Dixit could be set aside", timeout=30)
            except TimeoutError:
                print("DEBUG dixit holds", dixit_holds,
                      "status:", await page.locator(".status").inner_text(), flush=True)
                raise
            check("no false will-be-held when no copy is free",
                  "will be held" not in await page.locator(".status").inner_text(),
                  await page.locator(".status").inner_text())
            for hold_id in dixit_holds:
                mcp(host, "meepletable.games.release_hold", {"hold_id": hold_id})
            await page.click("text=Waitlist")
            await wait_text(page, "CURRENTLY WAITING (")
            waitlist_text = await page.evaluate("document.body.innerText")
            check("other groups' waitlist entries are read-only",
                  "Another group — read only" in waitlist_text
                  and "Waiting" in waitlist_text)
            check("waiting entries joined that morning, tables busy",
                  "Nov 15" in waitlist_text and "Nov 14" not in waitlist_text)
            check("all waiting entries shown with a count",
                  await page.locator(".row-card").count() >= 60,
                  await page.locator(".row-card").count())
            own_wait = await page.locator(".row-card", has_text="Your group").count()
            check("leave only on own waitlist entries",
                  await page.locator("[data-leave]").count() == own_wait,
                  f"own={own_wait}")
            # The seed already has the group waiting: no Join is offered,
            # and a second join over MCP is refused.
            check("no Join offered while already waiting",
                  await page.locator("#waitlist-form").count() == 0
                  and "YOU'RE ON THE WAITLIST" in waitlist_text)
            dup = mcp(host, "meepletable.waitlist.join", {"group_size": 3})
            check("duplicate waitlist join refused over MCP",
                  dup.get("status") != "committed", dup.get("status"))
            await page.locator("[data-leave]").first.click()
            await page.click("#ask-yes")
            await wait_status(page, "Removed from the waitlist")
            await page.wait_for_selector("#waitlist-form", timeout=60000)
            check("waitlist leave from GUI, Join offered again", True)
            await page.select_option("#w-size", "3")
            await page.select_option("#w-game", "azul")
            await page.wait_for_selector("#waitlist-submit:enabled", timeout=60000)
            await page.evaluate(
                "const f=document.querySelector('#waitlist-form');"
                "f.requestSubmit();f.requestSubmit();")
            await wait_status(page, "on the waitlist")
            check("waitlist join from GUI (double click joins once, no stale-page error)",
                  "out of date" not in await page.evaluate("document.body.innerText"))
            own_entries = [w for w in mcp(host, "meepletable.waitlist.list",
                           {"status": "waiting", "limit": 500})["items"]
                           if w["group_id"] == "group-001"]
            check("exactly one waiting entry for the group after double click",
                  len(own_entries) == 1, len(own_entries))
            await page.screenshot(path=os.path.join(SHOTS, "waitlist.png"))
            # Leave again, then an MCP join must show in the GUI.
            await page.locator("[data-leave]").first.click()
            await page.click("#ask-yes")
            await wait_status(page, "Removed from the waitlist")
            games = mcp(host, "meepletable.games.list", {"query": "Dixit"})
            dixit = games["items"][0]
            joined = mcp(host, "meepletable.waitlist.join", {"group_size": 5, "game_id": dixit["id"]})
            check("waitlist join over MCP", joined.get("status") == "committed", joined.get("status"))
            await page.reload(wait_until="domcontentloaded")
            await wait_text(page, "Party of 5")
            check("MCP waitlist entry visible in GUI after reload", True)
            row = page.locator(".row-card", has_text="Party of 5").filter(has_text="Dixit")
            await row.locator("[data-leave]").click()
            await page.click("#ask-yes")
            await wait_status(page, "Removed from the waitlist")
            check("waitlist leave from GUI", True)

            await page.click("text=Session")
            await page.wait_for_selector("text=READY TO CHECK IN", timeout=60000)
            session_text = await page.evaluate("document.body.innerText")
            check("other groups' bookings are read-only on session page",
                  "Another group — read only" in session_text)
            own_ready = await page.locator(".row-card", has_text="Your group").count()
            check("check-in only on own bookings",
                  await page.locator("[data-checkin]").count() == own_ready,
                  f"own={own_ready}")
            check("ready list only holds in-window bookings",
                  "Dec 21" not in session_text and "Nov 20" not in session_text)
            check("all active sessions shown with a count",
                  "NOW PLAYING (35)" in session_text
                  and await page.locator(".row-card").count() >= 35,
                  await page.locator(".row-card").count())
            await page.locator("[data-checkin]").first.click()
            await wait_status(page, "You're checked in")
            await page.wait_for_selector("[data-extend]", timeout=60000)
            session_text = await page.evaluate("document.body.innerText")
            check("check in from GUI confirms and words early start",
                  "You're checked in" in session_text and "Session starts" in session_text
                  and "Checked in Sun, Nov 15, 9:30" not in session_text)
            azul = next(g for g in mcp(host, "meepletable.games.list", {"query": "Azul"})["items"] if g["title"] == "Azul")
            check("check-in put reserved game copy in session",
                  azul["copies_available"] == azul["copies_total"] - 1,
                  f"{azul['copies_available']} of {azul['copies_total']} available")
            await page.screenshot(path=os.path.join(SHOTS, "session.png"))
            # The in-session copy offers no Release hold, in GUI or MCP.
            await page.goto(f"{base}/#/mt-game-detail/azul", wait_until="domcontentloaded")
            await wait_text(page, "AZUL")
            check("no Release hold for an in-session copy in GUI",
                  await page.locator("[data-release-hold]").count() == 0
                  and "In session" in await page.evaluate("document.body.innerText"))
            azul_holds = [h for h in mcp(host, "meepletable.holds.list",
                          {"status": "active", "limit": 500})["items"]
                          if h["game_id"] == azul["id"] and h["group_id"] == "group-001"]
            refused = mcp(host, "meepletable.games.release_hold",
                          {"hold_id": azul_holds[0]["id"]}) if azul_holds else {}
            check("release of in-session hold refused over MCP",
                  bool(azul_holds) and refused.get("status") != "committed",
                  refused.get("status"))
            # "Report a problem" on the session row reports the copy
            # at your table, preselected and labelled, never the
            # shelf copy.
            await page.goto(f"{base}/#/mt-session", wait_until="domcontentloaded")
            await page.wait_for_selector("[data-extend]", timeout=60000)
            await page.locator("a", has_text="Report a problem").first.click()
            await wait_text(page, "AZUL")
            selected = await page.evaluate(
                "document.querySelector('#incident-copy')"
                ".selectedOptions[0].textContent")
            check("session Report a problem preselects the table copy",
                  "At your table" in selected, selected)
            await page.fill("#incident-note",
                            "Two blue tiles missing from our box")
            await page.click("#incident-form button[type='submit']")
            await wait_status(page, "staff will check your copy")
            azul = next(g for g in mcp(host, "meepletable.games.list", {"query": "Azul"})["items"] if g["title"] == "Azul")
            check("reporting the table copy leaves the shelf copy available",
                  azul["copies_available"] == azul["copies_total"] - 1,
                  f"{azul['copies_available']} of {azul['copies_total']} available")
            await page.goto(f"{base}/#/mt-session", wait_until="domcontentloaded")
            await page.wait_for_selector("[data-extend]", timeout=60000)
            await page.locator("[data-extend]").first.click()
            await wait_status(page, "now booked until")
            check("extend session from GUI", True)
            await page.locator("[data-end]").first.click()
            await page.click("#ask-yes")
            await wait_status(page, "Session ended")
            check("end session from GUI", True)
            azul = next(g for g in mcp(host, "meepletable.games.list", {"query": "Azul"})["items"] if g["title"] == "Azul")
            check("reported table copy flagged for staff after session end",
                  azul["copies_available"] == azul["copies_total"] - 1,
                  f"{azul['copies_available']} of {azul['copies_total']} available")

            await page.reload(wait_until="domcontentloaded")
            await page.wait_for_selector("text=Your Session", timeout=60000)
            check("reload returns same view", True)
            await page.click("text=Waitlist")
            await wait_text(page, "CURRENTLY WAITING")
            await page.click("text=Session")
            await wait_text(page, "READY TO CHECK IN")
            await page.go_back()
            await wait_text(page, "CURRENTLY WAITING")
            check("back navigation", True)
            await page.go_forward()
            await wait_text(page, "READY TO CHECK IN")
            check("forward navigation", True)
            await page.click("text=New arrivals")
            await page.wait_for_selector(".game-row", timeout=180000)
            await page.wait_for_timeout(500)
            sort_value = await page.evaluate("document.querySelector('#f-sort').value")
            check("footer New arrivals opens New Arrivals sort", sort_value == "new", sort_value)
            await page.click("#page-next")
            await wait_text(page, "Page 2 of")
            check("pagination works after New arrivals link", True)
            await page.select_option("#f-sort", "az")
            await page.wait_for_timeout(500)
            sort_value = await page.evaluate("document.querySelector('#f-sort').value")
            check("sort menu not reset by New arrivals link", sort_value == "az", sort_value)
            for route, needle in [("mt-game-library", "GAME LIBRARY"), ("mt-game-detail/ticket-to-ride", "TICKET TO RIDE"),
                                  ("mt-reserve-table", "MAKE A RESERVATION"), ("mt-waitlist", "CURRENTLY WAITING"),
                                  ("mt-session", "READY TO CHECK IN")]:
                await page.goto(f"{base}/#/{route}", wait_until="domcontentloaded")
                await wait_text(page, needle)
                check(f"direct link {route}", True)
            await page.click("#refresh")
            await wait_status(page, "Refreshed")
            check("refresh control", True)
            # Clock advance: a 9:30 booking is Late inside its 30-minute
            # grace, then a no-show past it (gone from Upcoming/Ready,
            # check-in refused), and sessions past their booked end are
            # Overdue, not "time left on the booking".
            late_booking = None
            for table in mcp(host, "meepletable.tables.list",
                             {"limit": 100})["items"]:
                if table["capacity"] < 2:
                    continue
                made = mcp(host, "meepletable.reservations.create",
                           {"table_id": table["id"],
                            "starts_at": "2026-11-15T09:30:00-08:00",
                            "ends_at": "2026-11-15T11:30:00-08:00",
                            "group_size": 2})
                if made.get("status") == "committed":
                    late_booking = made["id"]
                    break
            check("booked a 9:30 table for the clock-advance checks",
                  bool(late_booking), late_booking)
            advance_time(host, "2026-11-15T09:45:00-08:00")
            await page.goto(f"{base}/#/mt-reserve-table",
                            wait_until="domcontentloaded")
            await wait_text(page, "Late — table held until")
            check("late booking labelled with its held-until time",
                  "Late — table held until Sun, Nov 15, 10:00 AM"
                  in await page.evaluate("document.body.innerText"))
            advance_time(host, "2026-11-15T10:20:00-08:00")
            derived = [r for r in mcp(
                host, "meepletable.reservations.list",
                {"status": "confirmed", "limit": 500})["items"]
                if r["id"] == late_booking]
            check("server derives no_show past the 30-minute grace",
                  bool(derived)
                  and derived[0].get("derived_status") == "no_show",
                  derived[0].get("derived_status") if derived else "missing")
            await page.reload(wait_until="domcontentloaded")
            await wait_text(page, "UPCOMING RESERVATIONS")
            reserve_text = await page.evaluate("document.body.innerText")
            check("no-show booking leaves Upcoming with no check-in",
                  "Sun, Nov 15, 9:30 AM" not in reserve_text)
            refused = mcp(host, "meepletable.sessions.check_in",
                          {"reservation_id": late_booking})
            check("check-in refused for a no-show booking",
                  refused.get("status") != "committed"
                  and "no-show" in str(refused.get("message", "")),
                  refused.get("message", refused.get("status")))
            await page.goto(f"{base}/#/mt-session",
                            wait_until="domcontentloaded")
            await wait_text(page, "OVERDUE (")
            session_text = await page.evaluate("document.body.innerText")
            check("sessions past their booked end are overdue in the GUI",
                  "OVERDUE (26)" in session_text
                  and "NOW PLAYING (9)" in session_text
                  and "time left on the booking" not in session_text
                  and "Overdue" in session_text)
            check("no-show booking is not ready to check in",
                  "Sun, Nov 15, 9:30 AM" not in session_text
                  and "READY TO CHECK IN (1)" in session_text)
            await page.screenshot(path=os.path.join(SHOTS, "session-overdue.png"))
            # No-show frees its table: book 12:00 for 3 hours, move to
            # 12:40, then the same table books again for 14:00 and is
            # not reported reserved because of the no-show.
            noshow_table = None
            for table in mcp(host, "meepletable.tables.list",
                             {"limit": 100})["items"]:
                if table["capacity"] < 4:
                    continue
                made = mcp(host, "meepletable.reservations.create",
                           {"table_id": table["id"],
                            "starts_at": "2026-11-15T12:00:00-08:00",
                            "ends_at": "2026-11-15T15:00:00-08:00",
                            "group_size": 4})
                if made.get("status") == "committed":
                    noshow_table = table["id"]
                    break
            advance_time(host, "2026-11-15T12:40:00-08:00")
            rebooked = mcp(host, "meepletable.reservations.create",
                           {"table_id": noshow_table,
                            "starts_at": "2026-11-15T14:00:00-08:00",
                            "ends_at": "2026-11-15T15:00:00-08:00",
                            "group_size": 4}) if noshow_table else {}
            check("no-show booking does not block rebooking its table",
                  rebooked.get("status") == "committed",
                  rebooked.get("message", rebooked.get("status")))
            # The tables.list status filter agrees with the derived
            # status each row returns after the clock moves.
            filter_ok = True
            for wanted in ("free", "reserved", "occupied"):
                rows = mcp(host, "meepletable.tables.list",
                           {"status": wanted, "limit": 100})["items"]
                filter_ok = filter_ok and all(
                    row["status"] == wanted for row in rows)
            check("tables.list status filter matches returned status",
                  filter_ok)
            # Another group's overdue session does not hold its table
            # for good: the seeded sessions were booked until
            # 10:00-10:30, so by 12:40 no table reads occupied, and
            # Window Table 3 (booked until 10:30) can be booked and
            # checked in again.
            occupied = mcp(host, "meepletable.tables.list",
                           {"status": "occupied", "limit": 100})["items"]
            check("overdue sessions no longer occupy tables after the grace",
                  len(occupied) == 0, len(occupied))
            window3 = next(t for t in mcp(host, "meepletable.tables.list",
                                          {"limit": 100})["items"]
                           if t["name"] == "Window Table 3")
            made = mcp(host, "meepletable.reservations.create",
                       {"table_id": window3["id"],
                        "starts_at": "2026-11-15T12:45:00-08:00",
                        "ends_at": "2026-11-15T13:15:00-08:00",
                        "group_size": 4})
            seated = mcp(host, "meepletable.sessions.check_in",
                         {"reservation_id": made.get("id")}) \
                if made.get("status") == "committed" else {}
            check("booking on a cleared overdue table checks in",
                  seated.get("status") == "committed",
                  seated.get("message", seated.get("status")))
            if seated.get("status") == "committed":
                mcp(host, "meepletable.sessions.end",
                    {"session_id": seated.get("id")})
            # Sessions stay inside opening hours: on a table with no
            # later booking today, extending into the next day is
            # capped at 11:00 PM closing.
            confirmed_pm = mcp(host, "meepletable.reservations.list",
                               {"status": "confirmed", "limit": 500})["items"]
            busy_evening = {r["table_id"] for r in confirmed_pm
                            if r["starts_at"] < "2026-11-15T23:00"
                            and "2026-11-15T13:30" < r["ends_at"]}
            cap_session = None
            for table in mcp(host, "meepletable.tables.list",
                             {"limit": 100})["items"]:
                if table["capacity"] < 2 or table["id"] in busy_evening:
                    continue
                made = mcp(host, "meepletable.reservations.create",
                           {"table_id": table["id"],
                            "starts_at": "2026-11-15T13:00:00-08:00",
                            "ends_at": "2026-11-15T13:30:00-08:00",
                            "group_size": 2})
                if made.get("status") != "committed":
                    continue
                seated = mcp(host, "meepletable.sessions.check_in",
                             {"reservation_id": made.get("id")})
                if seated.get("status") == "committed":
                    cap_session = seated.get("id")
                    break
            extended = mcp(host, "meepletable.sessions.extend",
                           {"session_id": cap_session,
                            "new_ends_at": "2026-11-16T09:00:00-08:00"}) \
                if cap_session else {}
            check("extension past closing is capped at 11:00 PM",
                  extended.get("status") == "committed"
                  and extended.get("item", {}).get("ends_at")
                  == "2026-11-15T23:00:00-08:00",
                  extended.get("item", {}).get("ends_at",
                                               extended.get("message",
                                                            extended.get("status"))))
            if cap_session:
                mcp(host, "meepletable.sessions.end",
                    {"session_id": cap_session})
            # Values the cafe cannot serve are refused over MCP.
            refused = mcp(host, "meepletable.waitlist.join",
                          {"group_size": 50})
            check("waitlist group larger than any table is refused",
                  refused.get("status") != "committed"
                  and "largest table seats 8"
                  in str(refused.get("message", "")),
                  refused.get("message", refused.get("status")))
            azul_copy = mcp(host, "meepletable.games.get",
                            {"game_id": azul["id"]})["item"]["copies"][0]
            refused = mcp(host, "meepletable.incidents.report",
                          {"copy_id": azul_copy["id"], "kind": "bogus",
                           "description": "Something odd"})
            check("bogus incident kind is refused",
                  refused.get("status") != "committed",
                  refused.get("message", refused.get("status")))
            # Overdue own session: "Extend 30 min" extends from now and
            # succeeds, and the page never says "No active sessions"
            # above the Overdue section.
            confirmed = mcp(host, "meepletable.reservations.list",
                            {"status": "confirmed", "limit": 500})["items"]
            busy_pm = {r["table_id"] for r in confirmed
                       if r["starts_at"] < "2026-11-15T15:00"
                       and "2026-11-15T12:45" < r["ends_at"]}
            # An active session holds its table too: checking in on
            # one is refused, so pick a table with no active session.
            busy_pm |= {s["table_id"] for s in mcp(
                host, "meepletable.sessions.list",
                {"status": "active", "limit": 500})["items"]}
            own_booking = None
            for table in mcp(host, "meepletable.tables.list",
                             {"limit": 100})["items"]:
                if table["capacity"] < 2 or table["id"] in busy_pm:
                    continue
                made = mcp(host, "meepletable.reservations.create",
                           {"table_id": table["id"],
                            "starts_at": "2026-11-15T12:45:00-08:00",
                            "ends_at": "2026-11-15T13:15:00-08:00",
                            "group_size": 2,
                            "game_id": azul["id"]})
                if made.get("status") == "committed":
                    own_booking = made["id"]
                    break
            checked = mcp(host, "meepletable.sessions.check_in",
                          {"reservation_id": own_booking}) if own_booking else {}
            check("checked in for the overdue-extend checks",
                  checked.get("status") == "committed",
                  checked.get("message", checked.get("status")))
            own_holds = [h for h in mcp(
                host, "meepletable.holds.list",
                {"status": "active", "limit": 500})["items"]
                if h.get("reservation_id") == own_booking]
            own_hold_id = own_holds[0]["id"] if own_holds else None
            advance_time(host, "2026-11-15T13:50:00-08:00")
            await page.reload(wait_until="domcontentloaded")
            await wait_text(page, "OVERDUE (")
            session_text = await page.evaluate("document.body.innerText")
            check("no 'No active sessions' above the Overdue section",
                  "No active sessions" not in session_text)
            # The page and the tools agree on the own overdue
            # session: overdue (not ended) over MCP, its table
            # occupied, and no second table or waitlist place while
            # the group is still seated.
            own_overdue = [x for x in mcp(
                host, "meepletable.sessions.list",
                {"status": "overdue", "limit": 500})["items"]
                if x.get("reservation_id") == own_booking]
            ended_ids = {x["id"] for x in mcp(
                host, "meepletable.sessions.list",
                {"status": "ended", "limit": 500})["items"]}
            check("own overdue session reads overdue over MCP, not ended",
                  bool(own_overdue)
                  and own_overdue[0].get("derived_status") == "overdue"
                  and own_overdue[0]["id"] not in ended_ids,
                  own_overdue[0].get("derived_status") if own_overdue else "missing")
            occupied_ids = {t["id"] for t in mcp(
                host, "meepletable.tables.list",
                {"status": "occupied", "limit": 100})["items"]}
            check("own overdue session keeps its table occupied",
                  bool(own_overdue)
                  and own_overdue[0].get("table_id") in occupied_ids,
                  own_overdue[0].get("table_id") if own_overdue else "missing")
            busy_second = {r["table_id"] for r in mcp(
                host, "meepletable.reservations.list",
                {"status": "confirmed", "limit": 500})["items"]
                if r["starts_at"] < "2026-11-15T14:50"
                and "2026-11-15T13:50" < r["ends_at"]}
            second_table = next(
                t for t in mcp(host, "meepletable.tables.list",
                               {"limit": 100})["items"]
                if t["capacity"] >= 2 and t["id"] not in busy_second
                and t["id"] != (own_overdue[0].get("table_id")
                                if own_overdue else None))
            second = mcp(host, "meepletable.reservations.create",
                         {"table_id": second_table["id"],
                          "starts_at": "2026-11-15T13:50:00-08:00",
                          "ends_at": "2026-11-15T14:50:00-08:00",
                          "group_size": 2})
            check("booking a second table while seated is refused",
                  second.get("status") != "committed"
                  and "one table at a time" in str(second.get("message", "")),
                  second.get("message", second.get("status")))
            join = mcp(host, "meepletable.waitlist.join", {"group_size": 2})
            check("joining the waitlist while seated is refused",
                  join.get("status") != "committed"
                  and "already seated" in str(join.get("message", "")),
                  join.get("message", join.get("status")))
            await page.locator("[data-extend]").first.click()
            await wait_status(page, "now booked until")
            own_sessions = [x for x in mcp(
                host, "meepletable.sessions.list",
                {"status": "active", "limit": 500})["items"]
                if x.get("reservation_id") == own_booking]
            check("Extend 30 min succeeds on a session overdue over 30 minutes",
                  bool(own_sessions)
                  and own_sessions[0].get("derived_status") == "active",
                  own_sessions[0].get("ends_at") if own_sessions else "missing")
            # After closing the own session ends like every other
            # session: next morning it is not overdue on the page or
            # over MCP, its table is not occupied, and a new booking
            # on that table checks in.
            own_table = own_overdue[0]["table_id"] if own_overdue else None
            advance_time(host, "2026-11-16T09:00:00-08:00")
            await page.reload(wait_until="domcontentloaded")
            morning_text = await wait_text(page, "No active sessions")
            check("own session is gone from the session page after closing",
                  "Overdue (" not in morning_text, morning_text[:200])
            check("own session reads ended, not overdue, the next day",
                  not [x for x in mcp(host, "meepletable.sessions.list",
                                      {"status": "overdue", "limit": 500})["items"]
                       if x.get("reservation_id") == own_booking]
                  and bool([x for x in mcp(host, "meepletable.sessions.list",
                                           {"status": "ended", "month": "2026-11",
                                            "limit": 500})["items"]
                            if x.get("reservation_id") == own_booking]))
            check("its table is not occupied the next day",
                  own_table not in {t["id"] for t in mcp(
                      host, "meepletable.tables.list",
                      {"status": "occupied", "limit": 100})["items"]},
                  own_table)
            # Its game hold ended at closing too, before any other
            # write commits the ending: holds.list no longer reads
            # it active, the Azul page offers Hold a copy (not a
            # Release hold that can only fail), and releasing the
            # already-released hold succeeds.
            check("its game hold no longer reads active the next day",
                  bool(own_hold_id)
                  and own_hold_id not in {h["id"] for h in mcp(
                      host, "meepletable.holds.list",
                      {"status": "active", "limit": 500})["items"]}
                  and any(h["id"] == own_hold_id
                          and h.get("status") == "released"
                          and h.get("derived_status") == "released"
                          for h in mcp(host, "meepletable.holds.list",
                                       {"limit": 500})["items"]),
                  own_hold_id)
            await page.goto(f"{base}/#/mt-game-detail/azul",
                            wait_until="domcontentloaded")
            await page.wait_for_selector("#incident-form", timeout=60000)
            azul_text = await page.evaluate("document.body.innerText")
            check("game page offers Hold a copy after closing, not Release hold",
                  await page.locator("[data-release-hold]").count() == 0
                  and await page.locator("[data-hold]").count() == 1
                  and "hold a copy" in azul_text.lower(),
                  f"release={await page.locator('[data-release-hold]').count()}"
                  f" hold={await page.locator('[data-hold]').count()} "
                  + " | ".join(
                      line for line in azul_text.splitlines()
                      if "hold" in line.lower()
                      or "copies available" in line.lower()))
            released = mcp(host, "meepletable.games.release_hold",
                           {"hold_id": own_hold_id}) if own_hold_id else {}
            check("releasing the already-released hold succeeds",
                  released.get("status") == "committed"
                  and released.get("item", {}).get("status") == "released",
                  released.get("message", released.get("status")))
            # Same action twice at the same café time (the clock is
            # still Nov 16 9:00 AM): Hold a copy / Release hold twice
            # from the Azul page. The second release used to fail
            # with duplicate_records because the two hold records
            # were identical except for their id; each record now
            # keeps its write's request id. Reload first so the page
            # version matches the MCP release above.
            await page.reload(wait_until="domcontentloaded")
            await page.wait_for_selector("[data-hold]", timeout=60000)
            for _ in range(2):
                await page.locator("[data-hold]").first.click()
                await wait_status(page, "Azul is held for your group")
                await page.wait_for_selector("[data-release-hold]",
                                             timeout=60000)
                await page.locator("[data-release-hold]").first.click()
                await wait_status(page, "Hold released")
                await page.wait_for_selector("[data-hold]", timeout=60000)
            repeat_holds = [h for h in mcp(
                host, "meepletable.holds.list",
                {"status": "released", "limit": 500})["items"]
                if h["game_id"] == azul["id"]
                and h["group_id"] == "group-001"
                and not h.get("reservation_id")
                and str(h.get("held_at", "")).startswith("2026-11-16")]
            check("hold/release twice at the same café time both work",
                  len(repeat_holds) == 2
                  and len({h.get("request_id") for h in repeat_holds}) == 2
                  and "duplicate_records" not in await page.evaluate(
                      "document.body.innerText"),
                  [(h["id"], h.get("request_id")) for h in repeat_holds])
            next_booking = mcp(host, "meepletable.reservations.create",
                               {"table_id": own_table,
                                "starts_at": "2026-11-16T09:30:00-08:00",
                                "ends_at": "2026-11-16T11:30:00-08:00",
                                "group_size": 2})
            advance_time(host, "2026-11-16T09:30:00-08:00")
            next_checked = mcp(host, "meepletable.sessions.check_in",
                               {"reservation_id": next_booking.get("id")})
            check("a new booking on that table checks in the next day",
                  next_checked.get("status") == "committed",
                  next_checked.get("message", next_checked.get("status")))
            # 390 px: no sideways scroll on any of the five views.
            await page.set_viewport_size({"width": 390, "height": 844})
            widths = {}
            for route in ["mt-game-library", "mt-game-detail/ticket-to-ride",
                          "mt-reserve-table", "mt-waitlist", "mt-session"]:
                await page.goto(f"{base}/#/{route}", wait_until="domcontentloaded")
                await page.wait_for_timeout(700)
                widths[route] = await page.evaluate(
                    "Math.max(document.documentElement.scrollWidth, document.body.scrollWidth)")
            check("no sideways scroll at 390px on any view",
                  all(w <= 390 for w in widths.values()), widths)
            await page.screenshot(path=os.path.join(SHOTS, "library-390.png"))
            await page.set_viewport_size({"width": 1440, "height": 1000})
            check("no console errors", not console_errors, console_errors[:3])
            check("no failed requests", not failed_requests, failed_requests[:3])
            await browser.close()
    finally:
        proc.terminate()
        try:
            proc.wait(timeout=15)
        except subprocess.TimeoutExpired:
            proc.kill()
    result = {"run": "meepletable-sweep", "seed": "dataset/seeds/cafe-001.json",
              "viewport": "1440x1000", "checks": checks,
              "passed": all(c["passed"] for c in checks),
              "console_errors": console_errors, "failed_requests": failed_requests}
    with open(os.path.join(OUT, "control-sweep.json"), "w") as f:
        json.dump(result, f, indent=2)
    print(f"{sum(c['passed'] for c in checks)}/{len(checks)} checks passed")
    if not result["passed"]:
        sys.exit(1)


if __name__ == "__main__":
    asyncio.run(main())
