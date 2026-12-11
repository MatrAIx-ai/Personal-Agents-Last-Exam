"""Re-capture the StayReady side from the repository root into a fresh directory."""
import argparse
import asyncio
import json
from pathlib import Path
import sys

from playwright.async_api import async_playwright

sys.path.insert(0, str(Path("skills/env/skills/gui-layout-compare/scripts").resolve()))
from layout_facts import FACTS, CHALLENGE, load, shot_name, shoot

DESKTOP = {"width": 1360, "height": 920}
PHONE = {"width": 390, "height": 844}
ROUTES = {
    "hotel-details": ("/hotel", "Hotel information"),
    "hotel-photos": ("/hotel/photos/exterior", "Hotel photos"),
    "hotel-map": ("/hotel/map", "OpenStreetMap"),
    "hotel-mobile": ("/hotel", "Hotel information"),
    "breakfast-options": ("/services/breakfast", "Breakfast for your stay"),
    "stay-overview": ("/stay", "Choose services"),
    "service-selection": ("/services", "Choose arrival"),
    "requests-inbox": ("/requests", "Hotel arrangements"),
}
for route_name in ["stay-overview", "service-selection", "requests-inbox"]:
    ROUTES[route_name + "-mobile"] = ROUTES[route_name]
EXPECTED = [*ROUTES, "arrival-review", "arrival-receipt",
            "arrival-review-mobile", "arrival-receipt-mobile"]


async def measure(browser, out, host, urls, facts):
    context = await browser.new_context(viewport=DESKTOP, device_scale_factor=1)
    page = await context.new_page()
    page.set_default_timeout(12000)
    await load(page, urls["access"], 2000)
    if "access=" in page.url:
        raise ValueError("Host has not established the browser session")

    async def event(name):
        host.stdin.write((name + "\n").encode())
        await host.stdin.drain()
        if (await host.stdout.readline()).strip() != b"committed":
            raise ValueError("Infra event did not commit: " + name)

    def button(text):
        return page.get_by_role("button", name=text, exact=True)

    async def record(name, label):
        await page.evaluate("document.fonts.ready")
        await page.wait_for_timeout(2000)
        visible = await page.locator("body").inner_text()
        if label not in visible or CHALLENGE.search(visible[:2000]):
            raise ValueError("Unexpected page, missing " + label)
        result = await page.evaluate(FACTS)
        relative = "shots-app/" + shot_name(name)
        await shoot(page, str(out / relative), result)
        facts[name] = dict(result, shot=relative)
        print(name, page.url.split("#")[-1], flush=True)

    for name, (route, label) in ROUTES.items():
        try:
            await page.set_viewport_size(PHONE if name.endswith("-mobile") else DESKTOP)
            await page.goto(urls["url"] + "/#" + route)
            await page.locator('body[data-route="' + route + '"]').wait_for()
            await record(name, label)
        except Exception as error:
            facts[name]["measurement_error"] = str(error)[:200]

    await page.set_viewport_size(DESKTOP)
    await event("arrival")
    await page.goto(urls["url"] + "/#/services/arrival")
    await page.reload()
    await button("Edit preferences").click()
    await button("Save preferences").click()
    await page.locator("dialog[open]").wait_for(state="hidden")
    await button("Review request").click()
    await button("Send to hotel").wait_for()
    await record("arrival-review", "00:20")
    await page.set_viewport_size(PHONE)
    await record("arrival-review-mobile", "00:20")
    await page.set_viewport_size(DESKTOP)
    await button("Send to hotel").click()
    await page.wait_for_url("**/#/requests/*")
    await record("arrival-receipt", "Sent · awaiting hotel")

    await page.set_viewport_size(PHONE)
    await record("arrival-receipt-mobile", "Sent · awaiting hotel")
    # Upstay embeds a phone in a demo shell. These pairs are visual checks only.
    for name, label in [("pending", "Sent · awaiting hotel"),
                        ("acknowledgment", "Received · not yet confirmed"),
                        ("confirmed", "Hotel confirmed")]:
        if name != "pending":
            await event("confirmation" if name == "confirmed" else name)
            await page.reload()
        await page.locator(".detail").get_by_text(label, exact=True).first.wait_for()
        await page.evaluate("document.fonts.ready")
        await page.wait_for_timeout(2000)
        await page.screenshot(path=str(out / "manual" / (name + "-stayready.jpg")),
                              full_page=True, type="jpeg", quality=92)
    async def manual(name):
        await page.evaluate("document.fonts.ready")
        await page.evaluate("Promise.all([...document.images].map(img => img.decode()))")
        await page.screenshot(path=str(out / "manual" / (name + "-stayready.jpg")),
                              full_page=True, animations="disabled", type="jpeg", quality=92)

    await page.goto(urls["url"] + "/#/services/arrival/change")
    await button("Send to hotel").wait_for()
    await manual("change-table-draft")
    await button("Send to hotel").click()
    await page.wait_for_url("**/#/requests/*")
    await button("Withdraw request").click()
    dialog = page.locator("dialog[open]")
    await dialog.wait_for()
    await manual("withdraw-review")
    await dialog.get_by_role("button", name="Withdraw request", exact=True).click()
    await dialog.wait_for(state="hidden")
    await page.locator(".request-status[data-status=withdrawn]").wait_for()

    await page.goto(urls["url"] + "/#/services/access/person-1/cancel")
    await button("Send cancellation request").wait_for()
    await manual("cancel-table-draft")
    await button("Send cancellation request").click()
    await page.wait_for_url("**/#/requests/*")
    await page.locator(".request-status[data-status=submitted]").wait_for()
    await manual("cancel-table-pending")
    await context.close()


async def main(out, report):
    (out / "manual").mkdir(parents=True, exist_ok=True)
    (out / "shots-app").mkdir(exist_ok=True)
    facts = {name: {"facts_version": 9, "measurement_error": "Capture interrupted"}
             for name in EXPECTED}
    host = await asyncio.create_subprocess_exec(
        "node", str(Path(__file__).with_name("layout-host.cjs")), str(report),
        stdin=asyncio.subprocess.PIPE, stdout=asyncio.subprocess.PIPE)
    try:
        urls = json.loads(await host.stdout.readline())
        async with async_playwright() as pw:
            browser = await pw.chromium.launch(channel="chrome")
            print("Chrome", browser.version, flush=True)
            await measure(browser, out, host, urls, facts)
            await browser.close()
    finally:
        (out / "candidate.json").write_text(json.dumps(facts, indent=1) + "\n")
        host.stdin.close()
        await host.wait()
    if host.returncode or any("measurement_error" in f for f in facts.values()):
        raise SystemExit("Incomplete capture, see candidate.json")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("out", type=Path)
    parser.add_argument("--report", type=Path,
                        default=Path("apps/stayready/evidence/runs/browser/report.json"))
    args = parser.parse_args()
    asyncio.run(main(args.out, args.report))
