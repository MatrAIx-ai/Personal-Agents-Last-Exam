import asyncio, json, time, sys
from pathlib import Path
from playwright.async_api import async_playwright
from collect import ua

sys.path.insert(0, "skills/env/skills/gui-layout-compare/scripts")
from layout_facts import FACTS, shoot, shot_name, CHALLENGE

base = Path("apps/edgardesk/evidence/layout")
raw = Path(".artifacts/reference")
raw.mkdir(exist_ok=True, parents=True)
urls = {
    "filing_search": ("/edgar/searchedgar/companysearch", "/"),
    "entity_landing": ("/edgar/browse/?CIK=0000320193", "/entity/0000320193"),
    "latest_filings": ("/cgi-bin/browse-edgar?action=getcurrent", "/latest"),
    "filing_index": (
        "/Archives/edgar/data/320193/000114036126042798/0001140361-26-042798-index.htm",
        "/filing/0001140361-26-042798",
    ),
    "inline_xbrl": (
        "/ixviewer-plus/ix.xhtml?doc=/Archives/edgar/data/320193/000032019326000026/aapl-20260926.htm",
        "/filing/0000320193-26-000026/facts",
    ),
}


async def run(access=None):
    async with async_playwright() as pw:
        b = await pw.chromium.launch(channel="chrome")
        lock = asyncio.Lock()

        async def throttle(route):
            from urllib.parse import urlparse

            host = urlparse(route.request.url).hostname or ""
            if host not in (
                "code.jquery.com",
                "cdn.datatables.net",
                "cdnjs.cloudflare.com",
                "stackpath.bootstrapcdn.com",
                "cdn.jsdelivr.net",
                "fonts.googleapis.com",
                "fonts.gstatic.com",
                "sec.gov",
            ) and not host.endswith(".sec.gov"):
                return await route.abort()
            async with lock:
                await asyncio.sleep(0.26)
                await route.continue_()

        result = {}
        for w, h in [(1280, 800), (390, 844)]:
            ctx = await b.new_context(
                viewport=dict(width=w, height=h),
                user_agent=ua if not access else None,
                service_workers="block",
            )
            if not access:
                await ctx.route("**/*", throttle)
            else:
                p = await ctx.new_page()
                await p.goto(access)
                await p.wait_for_selector("main h1")
            for name, (ref, app) in urls.items():
                key = f"{name}-{w}"
                url = (
                    access.split("#")[0] + "#" + app
                    if access
                    else "https://www.sec.gov" + ref
                )
                p = await ctx.new_page()
                try:
                    r = await p.goto(url, wait_until="domcontentloaded", timeout=90000)
                    try:
                        await p.wait_for_load_state("networkidle", timeout=30000)
                    except Exception:
                        pass
                    await p.wait_for_timeout(1800)
                    seen = await p.inner_text("body")
                    print(key, r.status, seen[:320], flush=True)
                    if not access:
                        (raw / (key + ".txt")).write_text(seen)
                    directory = base / "implemented" if access else raw
                    directory.mkdir(exist_ok=True)
                    facts = await p.evaluate(FACTS)
                    await shoot(p, str(directory / shot_name(key)), facts)
                    facts["shot"] = (
                        str(directory.relative_to(base) / shot_name(key))
                        if access
                        else str(Path("reference") / shot_name(key))
                    )
                    if r.status >= 400 or CHALLENGE.search(seen[:2000]):
                        facts = dict(
                            url=url,
                            measurement_error="HTTP " + str(r.status) + " or challenge",
                            facts_version=9,
                        )
                    result[key] = facts
                except Exception as e:
                    print(key, str(e)[:180], flush=True)
                    result[key] = dict(
                        url=url, measurement_error=str(e)[:160], facts_version=9
                    )
                await p.close()
                (raw / ("candidate.json" if access else "reference.json")).write_text(
                    json.dumps(result, indent=2)
                )
            await ctx.close()
        await b.close()


if __name__ == "__main__":
    asyncio.run(run(*sys.argv[1:]))
