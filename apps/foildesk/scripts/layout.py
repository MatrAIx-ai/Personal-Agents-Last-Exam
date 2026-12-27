#!/usr/bin/env python3
"""Measure FoilDesk GUI layout against live U.S. federal .gov FOIA references (and optional local MHTMLs)
at 1280x800 and 390x844 using unmodified PALE gui-layout-compare FACTS v9 and layout_compare.py.

IMPORTANT: Never attempts to solve, wait out, or bypass Cloudflare/CAPTCHA challenges on third-party sites.
"""
import argparse
import asyncio
import json
import subprocess
import sys
from pathlib import Path
from playwright.async_api import async_playwright

sys.path.insert(0, "skills/env/skills/gui-layout-compare/scripts")
from layout_facts import CHALLENGE, FACTS, load, shoot, shot_name

APP_DIR = Path("apps/foildesk")
LAYOUT_DIR = APP_DIR / "evidence/layout"

# Accessible U.S. Government (.gov) FOIA reference pages (zero CAPTCHA / Turnstile)
LIVE_GOV_PAIRS = [
    ("home", "https://www.foia.gov/", "/", ["Do research before you request"]),
    ("agency_search", "https://www.foia.gov/agency-search.html", "/agencies", []),
    (
        "request_form",
        "https://www.foia.gov/wizard.html",
        "/requests/new?component=doi-blm",
        ["Begin"],
    ),
    (
        "reading_room",
        "https://www.fda.gov/regulatory-information/freedom-information/electronic-reading-room",
        "/reading-room",
        [],
    ),
    ("annual_data", "https://www.foia.gov/data.html", "/data", []),
]

# Optional MHTML-backed pairs when the human reviewer/author supplies local Chrome "Save as Single File" MHTMLs
OPTIONAL_MHTML_PAIRS = [
    ("request_list", "request_list.mhtml", "/requests"),
    ("request_detail", "request_detail.mhtml", "/requests/req-2025-002"),
    ("appeals", "appeals.mhtml", "/appeals"),
]


async def capture_all(access_url: str, mhtml_dir: Path | None, refresh_refs: bool):
    base_host = access_url.split("#")[0]
    pairs = list(LIVE_GOV_PAIRS)
    if mhtml_dir:
        for name, fname, app_route in OPTIONAL_MHTML_PAIRS:
            fpath = (mhtml_dir / fname).resolve()
            if fpath.exists():
                pairs.append((name, f"file://{fpath}", app_route, []))

    async with async_playwright() as pw:
        browser = await pw.chromium.launch(channel="chrome", headless=True)
        print("Chrome version:", browser.version, flush=True)

        for width, height, sub in [(1280, 800, ""), (390, 844, "mobile")]:
            out_folder = LAYOUT_DIR / sub if sub else LAYOUT_DIR
            out_folder.mkdir(parents=True, exist_ok=True)
            ref_shots = out_folder / "shots-ref"
            cand_shots = out_folder / "shots-app"
            ref_shots.mkdir(exist_ok=True)
            cand_shots.mkdir(exist_ok=True)

            # 1. Reference measurements (reuse valid cached entries unless refresh_refs is set)
            ref_file = out_folder / "reference.json"
            existing_refs = json.loads(ref_file.read_text()) if (ref_file.exists() and not refresh_refs) else {}
            need_ref = [
                (name, ref_url, r, clicks)
                for (name, ref_url, r, clicks) in pairs
                if name not in existing_refs
                or existing_refs[name].get("url") != ref_url
                or "measurement_error" in existing_refs[name]
                or not (out_folder / existing_refs[name].get("shot", "__missing__")).exists()
            ]
            if need_ref:
                ref_ctx = await browser.new_context(
                    viewport={"width": width, "height": height},
                    device_scale_factor=1,
                )
                ref_out = dict(existing_refs)
                for name, ref_url, _, clicks in need_ref:
                    page = await ref_ctx.new_page()
                    try:
                        await load(page, ref_url, 3500)
                        await page.wait_for_function(
                            "() => !document.body || !document.body.innerText.includes('Loading progress')",
                            timeout=20000,
                        )
                        await page.wait_for_timeout(800)
                        for click_txt in clicks:
                            loc = page.get_by_text(click_txt)
                            await loc.first.wait_for(state="visible", timeout=10000)
                            await loc.first.click()
                            await page.wait_for_timeout(1800)
                        seen = await page.evaluate(
                            "() => (document.title + ' ' + (document.body ? document.body.innerText : '')).slice(0, 2000)"
                        )
                        if CHALLENGE.search(seen):
                            ref_out[name] = {
                                "facts_version": 9,
                                "url": ref_url,
                                "measurement_error": "the page is a bot check or queue, not the page itself",
                            }
                        else:
                            facts = await page.evaluate(FACTS)
                            facts["url"] = ref_url
                            sname = shot_name(name)
                            await shoot(page, str(ref_shots / sname), facts)
                            facts["shot"] = f"shots-ref/{sname}"
                            ref_out[name] = facts
                            print(f"REF {width}x{height} {name}: top={facts['top']['h']} side={facts['side']['w']} cards={facts['cards']} rows={facts['rows']}", flush=True)
                    except Exception as exc:
                        ref_out[name] = {
                            "facts_version": 9,
                            "url": ref_url,
                            "measurement_error": f"{type(exc).__name__}: {str(exc)[:140]}",
                        }
                    await page.close()
                # Keep only active pair keys in deterministic order
                ordered_refs = {name: ref_out[name] for name, _, _, _ in pairs if name in ref_out}
                ref_file.write_text(json.dumps(ordered_refs, indent=2) + "\n")
                await ref_ctx.close()

            # 2. Candidate measurements on the live shared Web Host
            cand_ctx = await browser.new_context(
                viewport={"width": width, "height": height},
                device_scale_factor=1,
            )
            boot_page = await cand_ctx.new_page()
            await load(boot_page, access_url, 900)
            await boot_page.wait_for_function(
                "() => { const m = document.querySelector('#main-content'); return m && !m.hasAttribute('aria-busy') && m.dataset.route !== 'loading'; }"
            )
            await boot_page.close()

            cand_out = {}
            for name, _, app_route, _ in pairs:
                c_url = f"{base_host}#{app_route}"
                page = await cand_ctx.new_page()
                await load(page, c_url, 800)
                await page.wait_for_function(
                    "() => { const m = document.querySelector('#main-content'); return m && !m.hasAttribute('aria-busy') && m.dataset.route !== 'loading'; }"
                )
                facts = await page.evaluate(FACTS)
                facts["url"] = c_url
                sname = shot_name(name)
                await shoot(page, str(cand_shots / sname), facts)
                facts["shot"] = f"shots-app/{sname}"
                cand_out[name] = facts
                print(f"APP {width}x{height} {name}: top={facts['top']['h']} side={facts['side']['w']} cards={facts['cards']} rows={facts['rows']}", flush=True)
                await page.close()

            # Also capture full-route gallery shots for the 3 post-filing routes (#/requests, #/requests/req-2025-002, #/appeals)
            extra_dir = out_folder / "unpaired-routes"
            extra_dir.mkdir(exist_ok=True)
            for ename, eroute in [
                ("request_list", "/requests"),
                ("request_detail", "/requests/req-2025-002"),
                ("appeals", "/appeals"),
            ]:
                if ename in cand_out:
                    continue
                page = await cand_ctx.new_page()
                await load(page, f"{base_host}#{eroute}", 800)
                await page.wait_for_function(
                    "() => { const m = document.querySelector('#main-content'); return m && !m.hasAttribute('aria-busy') && m.dataset.route !== 'loading'; }"
                )
                efacts = await page.evaluate(FACTS)
                await shoot(page, str(extra_dir / f"{ename}.jpg"), efacts)
                await page.close()

            (out_folder / "candidate.json").write_text(json.dumps(cand_out, indent=2) + "\n")
            await cand_ctx.close()

        await browser.close()


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--mhtml-dir", type=Path, default=None, help="Directory of human-saved MHTML captures for Cloudflare-gated MuckRock pages")
    ap.add_argument("--candidate-only", action="store_true", help="Reuse committed reference.json and re-measure only FoilDesk candidate")
    ap.add_argument("--refresh-refs", action="store_true", help="Force re-fetching all live reference pages from scratch")
    args = ap.parse_args()

    # Record retained failure metadata for Cloudflare-gated MuckRock & timed-out justice.gov URLs
    LAYOUT_DIR.mkdir(parents=True, exist_ok=True)
    challenged = {
        "request_list": {
            "facts_version": 9,
            "url": "https://www.muckrock.com/foi/list/",
            "measurement_error": "Cloudflare Turnstile anti-bot challenge served to automated headless browser; retained per gui-layout-compare policy without bypass attempt.",
        },
        "request_detail": {
            "facts_version": 9,
            "url": "https://www.muckrock.com/foi/list/",
            "measurement_error": "Cloudflare Turnstile anti-bot challenge on muckrock.com; supply local MHTML via --mhtml-dir to score.",
        },
        "appeals": {
            "facts_version": 9,
            "url": "https://www.muckrock.com/foi/list/?status=appealed",
            "measurement_error": "Cloudflare Turnstile anti-bot challenge on muckrock.com; supply local MHTML via --mhtml-dir to score.",
        },
        "doj_oip_foia_library": {
            "facts_version": 9,
            "url": "https://www.justice.gov/oip/foia-library",
            "measurement_error": "HTTPS connection timeout from build host; scored reading_room against official HHS FDA Electronic Reading Room (fda.gov, in-scope federal component).",
        },
        "foia_gov_direct_component_submit_form": {
            "facts_version": 9,
            "url": "https://www.foia.gov/agency-search.html?id=d42a8692-bf5a-4d97-aeee-1389a96a9fba&type=component",
            "measurement_error": "Direct component submission form embeds Google reCAPTCHA challenge; request_form is scored against FOIA.gov's un-gated Request Wizard (https://www.foia.gov/wizard.html, Begin).",
        },
    }
    (LAYOUT_DIR / "challenged-references.json").write_text(json.dumps(challenged, indent=2) + "\n")

    host_proc = subprocess.Popen(
        ["node", str(APP_DIR / "scripts/host.cjs"), "2026-12-15T12:00:00-05:00"],
        stdin=subprocess.PIPE,
        stdout=subprocess.PIPE,
        text=True,
    )
    try:
        boot = json.loads(host_proc.stdout.readline())
        asyncio.run(capture_all(boot["access"], args.mhtml_dir, refresh_refs=args.refresh_refs))
    finally:
        try:
            host_proc.stdin.write(json.dumps({"name": "close"}) + "\n")
            host_proc.stdin.flush()
            host_proc.stdin.close()
        except Exception:
            pass
        try:
            host_proc.wait(timeout=8)
        except subprocess.TimeoutExpired:
            host_proc.kill()

    for sub, label in [("", "1280x800"), ("mobile", "390x844")]:
        folder = LAYOUT_DIR / sub if sub else LAYOUT_DIR
        cmd = [
            sys.executable,
            "skills/env/skills/gui-layout-compare/scripts/layout_compare.py",
            str(folder / "reference.json"),
            str(folder / "candidate.json"),
            "--title",
            f"Federal FOIA Portals (FOIA.gov / FDA Reading Room) and FoilDesk ({label})",
        ]
        out_txt = subprocess.check_output(cmd, text=True)
        (folder / "layout-compare.txt").write_text(out_txt)
        print(f"=== Layout compare ({label}) ===")
        print("\n".join(out_txt.strip().splitlines()[-8:]))


if __name__ == "__main__":
    main()
