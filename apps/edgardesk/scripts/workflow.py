"""Real Host UI. The separate trusted driver opens a new MCP connection on every call."""

from playwright.sync_api import sync_playwright
from pathlib import Path
import json, subprocess, hashlib

app = Path("apps/edgardesk")
dest = app / "evidence/sequence"
log = []
errors = []
host = subprocess.Popen(
    ["node", str(app / "scripts/host.cjs")],
    text=True,
    stdin=subprocess.PIPE,
    stdout=subprocess.PIPE,
)
initial = json.loads(host.stdout.readline())
base = "0009900142-26-000604"
first = "0009900142-26-000812"
last = "0009900142-26-000913"


def mcp(name, args={}, status="ok"):
    request = dict(name=name, args=args)
    print(json.dumps(request), file=host.stdin, flush=True)
    x = json.loads(host.stdout.readline())
    log.append(dict(fresh_session=request, result=x))
    assert x.get("status", "ok") == status, str(x)[:220]
    return x


def version():
    epoch, rev = page.locator("main").get_attribute("data-version").split(".")
    return dict(epoch=int(epoch), revision=int(rev))


def shot(action):
    name = f"{len(list(dest.glob('*.jpg'))) + 1:02}-{action}.jpg"
    page.screenshot(path=dest / name, full_page=True, quality=80)
    log.append(
        dict(
            action=action,
            image=name,
            version=version(),
            route=page.url.split("#", 1)[1],
        )
    )
    print(name, flush=True)


def click(text):
    page.get_by_text(text, exact=True).first.click()


def wait(text):
    page.get_by_text(text, exact=False).first.wait_for()


def refresh():
    page.reload()
    page.locator("main[data-version]").wait_for()


def event(file):
    event = json.loads((app / "examples" / file).read_text())
    args = dict(expected_version=version(), event=event)
    x = mcp("env.apply_event", args, "committed")
    assert mcp("env.event_status", dict(event_id=event["event_id"]))["receipt"] == x
    return args


def save(text, success=True, section=None):
    old = version()
    with page.expect_response(
        lambda r: (
            r.url.endswith("/api/call")
            and "request_id" in r.request.post_data_json["arguments"]
        )
    ) as response:
        if section:
            page.locator("[data-pin]").filter(has_text=section).get_by_role(
                "button", name=text
            ).click()
        else:
            click(text)
    r = response.value
    x = r.json()
    log.append(dict(control=text, request=r.request.post_data_json, result=x))
    page.locator("#status" if success else "#error").wait_for()
    if x["status"] == "stale_version":
        assert x["current_version"] != version()
    else:
        assert x["version"] == version()
    assert version()["revision"] == old["revision"] + 1 if success else old == version()
    return x


def read():
    x = mcp("edgardesk.brief.get", dict(brief_id=bid))
    assert version() == x["version"]
    assert page.locator("[data-pin]").count() == len(x["brief"]["clips"])
    for c in x["brief"]["clips"]:
        text = page.locator('[data-pin="' + c["clip_id"] + '"]').inner_text()
        for k in [
            "accession_number",
            "section_id",
            "excerpt_text",
            "sha256",
            "citation_status",
            "replacement_status",
        ]:
            assert c[k] in text
        assert hashlib.sha256(c["excerpt_text"].encode()).hexdigest() == c["sha256"]
    return x


def pin(title):
    save("Pin " + title)


def workspace():
    click("Workspace")
    wait("Research workspace")


def execute():
    page.goto(initial["access"])
    wait("Search By")
    shot("search")
    workspace()
    page.get_by_placeholder("Brief title").fill("Fiscal facts")
    save("Create draft")
    page.get_by_placeholder("Watch key").fill("kestrel")
    page.get_by_placeholder("Label", exact=True).fill("Quarterly corrections")
    page.get_by_placeholder("CIKs", exact=True).fill("0009900142")
    page.get_by_placeholder("Forms", exact=True).fill("10-Q/A")
    save("Save watch")
    shot("watch-saved")
    click("Company Search")
    wait("Search By")
    page.get_by_role("searchbox").fill("AAPL")
    click("SUBMIT")
    wait("Apple Inc. (AAPL)")
    shot("ticker")
    click("Apple Inc. (AAPL)")
    click("View filings")
    page.locator("[name=form_family]").select_option("10-K")
    click("Retrieve Filings")
    wait("2 filings · Page")
    shot("annual-results")
    page.get_by_text("Index", exact=True).first.click()
    click("Interactive Data")
    wait("Pin Assets")
    pin("Assets")
    shot("fact-pinned")
    workspace()
    wait("us-gaap:Assets")
    page.get_by_placeholder("Brief title").fill("Kestrel Q3 review")
    global bid
    bid = save("Create draft")["brief"]["brief_id"]
    click("Company Search")
    wait("Search By")
    page.get_by_role("searchbox").fill("KSTL")
    click("SUBMIT")
    click("Kestrel Cloud Systems (KSTL)")
    click("View filings")
    page.locator("[name=form_family]").select_option("10-Q")
    click("Retrieve Filings")
    wait("6 filings · Page")
    page.get_by_text("Index", exact=True).first.click()
    wait(base)
    shot("original")
    for title in ["Revenue", "Risk Factors", "MD&A"]:
        pin(title)
    workspace()
    old = read()["brief"]["clips"]
    shot("three-pins")
    event("scenario.json")
    refresh()
    wait("Acknowledge")
    shot("alert")
    print(json.dumps(dict(name="deliver")), file=host.stdin, flush=True)
    delivery = json.loads(host.stdout.readline())
    inbox = browser.new_page(viewport={"width": 1280, "height": 800})
    inbox.goto(delivery.pop("access"))
    inbox.locator('[data-record-id="' + delivery["receipt"]["event_id"] + '"]').click()
    inbox.locator(".detail").get_by_text(first, exact=False).first.wait_for(
        timeout=8000
    )
    assert (
        delivery["message"]["data"]["content"]["body"]["text"]
        in inbox.locator(".detail").inner_text()
    )
    inbox.screenshot(path=app / "evidence/mail.jpg", quality=80, full_page=True)
    inbox.close()
    log.append(dict(visible_mail=delivery))
    save("Acknowledge")
    click(first)
    wait("Amendment comparison")
    for state in ["unchanged", "replaced", "replacement_missing"]:
        page.locator("table").get_by_text(state, exact=False).first.wait_for()
    shot("partial-amendment")
    click("Open workspace")
    wait("Research workspace")
    save("Remove", section="part1-item1-rev")
    click(first)
    wait("Pin Condensed Consolidated Revenue (Restated)")
    pin("Condensed Consolidated Revenue (Restated)")
    shot("revenue-repinned")
    workspace()
    refresh()
    diff = mcp(
        "edgardesk.filing.compare_amendment",
        dict(base_accession=base, amended_accession=first),
    )
    assert [s["status"] for s in diff["comparison"]["sections"]] == [
        "replaced",
        "unchanged",
        "replacement_missing",
    ]
    prior = read()
    assert prior["brief"]["clips"][0] == old[1]
    shot("draft-reload")
    assert save("Finalize brief", False)["status"] == "missing_replacement_evidence"
    shot("blocked")
    page.set_viewport_size({"width": 390, "height": 844})
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    page.screenshot(path=app / "evidence/mobile-block.jpg", full_page=True, quality=80)
    page.set_viewport_size({"width": 1280, "height": 800})
    assert (
        read() == prior
        and prior["brief"]["status"] == "draft"
        and "certificate" not in prior["brief"]
    )
    page.get_by_role("checkbox").check()
    assert save("Finalize brief", False)["status"] == "missing_replacement_evidence"
    assert read() == prior
    replay = event("recovery.json")
    refresh()
    assert save("Finalize brief", False)["status"] == "superseded_citation_present"
    shot("stale-after-recovery")
    save("Remove", section="part1-item2-mda")
    click(last)
    wait("Pin MD&A (corrected)")
    shot("later-amendment")
    pin("MD&A (corrected)")
    workspace()
    save("Finalize brief")
    refresh()
    wait("Citation integrity certificate")
    result = read()
    assert [x["accession_number"] for x in result["brief"]["clips"]] == [
        base,
        first,
        last,
    ]
    assert result["brief"]["certificate"]["sources"][0]["sha256"] == old[1]["sha256"]
    assert mcp("env.apply_event", replay, "committed")["duplicate"]
    assert read() == result
    shot("certificate-reload")
    save("Start revision")
    click("New rule")
    page.get_by_placeholder("Rule key").first.fill("independence")
    page.get_by_placeholder("Restricted CIKs").first.fill("0009900142")
    page.get_by_placeholder("Reason").first.fill("Auditor household")
    save("Save rule")
    assert save("Finalize brief", False)["status"] == "recusal_policy_violation"
    shot("recusal-denial")
    assert not mcp("edgardesk.outbound")["notices"]
    mcp(
        "edgardesk.watch.upsert",
        dict(
            expected_version=version(),
            request_id="independent",
            watch_key="kestrel",
            status="paused",
        ),
        "committed",
    )
    assert save("Finalize brief", False)["status"] == "stale_version"
    shot("stale-edit")
    refresh()
    wait("Quarterly corrections · paused")
    page.goto(initial["access"].split("/#")[0] + "/#/filing/0009900142-25-008979")
    wait("EX-99.1")
    with page.expect_download() as downloaded:
        click("EX-99.1")
    wait("Verified SHA-256")
    digest = hashlib.sha256(downloaded.value.path().read_bytes()).hexdigest()
    assert digest in page.locator("#status").inner_text()
    shot("verified-download")
    log.append(dict(download=downloaded.value.suggested_filename, sha256=digest))
    assert save("Pin Revenue", False)["status"] == "recusal_policy_violation"
    shot("excluded-citation")
    session = page.request.get(initial["access"].split("/#")[0] + "/session").json()
    r = page.request.post(
        initial["access"].split("/#")[0] + "/api/call",
        headers={
            "Origin": initial["access"].split("/#")[0],
            "X-Pale-CSRF": session["csrf"],
        },
        data={"name": "env.snapshot", "arguments": {}},
    )
    assert r.status == 403
    log.append(dict(forbidden="env.snapshot", http=r.status))
    mcp("env.snapshot")
    assert not errors, errors
    (dest / "trace.json").write_text(
        json.dumps(
            dict(
                run="research",
                browser=browser.version,
                viewport=[1280, 800],
                errors=errors,
                actions=log,
            ),
            indent=2,
        )
        + "\n"
    )


try:
    for file in dest.glob("*.jpg"):
        file.unlink()
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel="chrome")
        page = browser.new_page(viewport={"width": 1280, "height": 800})
        page.set_default_timeout(10000)
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.on(
            "console", lambda m: errors.append(m.text) if m.type == "error" else None
        )
        page.on(
            "response",
            lambda r: errors.append(str(r.status)) if r.status >= 400 else None,
        )
        try:
            execute()
        except Exception:
            print(errors, page.locator("body").inner_text()[:900])
            raise
        finally:
            browser.close()
finally:
    host.communicate()
