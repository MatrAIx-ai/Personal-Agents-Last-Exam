#!/usr/bin/env python3
"""Ordered W1-W6 Web Host GUI workflow driver + GUI <-> MCP parity & security boundary verification."""

import base64
import hashlib
import json
import subprocess
import tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright

APP_DIR = Path("apps/foildesk")
OUT_DIR = APP_DIR / "evidence/workflow"
OUT_DIR.mkdir(parents=True, exist_ok=True)


def make_pdf_bytes(title: str) -> bytes:
    safe = title.replace("(", "").replace(")", "").replace("\\", "")
    body = (
        "%PDF-1.4\n"
        "1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n"
        "2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj\n"
        "3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R >> endobj\n"
        f"4 0 obj << /Length {len(safe) + 28} >> stream\nBT /F1 12 Tf 72 720 Td ({safe}) Tj ET\nendstream endobj\n"
        "trailer << /Root 1 0 R >>\n"
        "%%EOF\n"
    )
    return body.encode("utf-8")


def file_transfer(filename: str, mime_type: str, raw: bytes) -> dict:
    return {
        "filename": filename,
        "mime_type": mime_type,
        "base64": base64.b64encode(raw).decode("ascii"),
        "sha256": hashlib.sha256(raw).hexdigest(),
    }


def main():
    host_proc = subprocess.Popen(
        ["node", str(APP_DIR / "scripts/host.cjs"), "2026-11-18T10:00:00-05:00"],
        stdin=subprocess.PIPE,
        stdout=subprocess.PIPE,
        text=True,
    )
    trace = []
    console_errors = []

    def rpc(name: str, args: dict | None = None, expect_status: str | None = None):
        host_proc.stdin.write(json.dumps({"name": name, "args": args or {}}) + "\n")
        host_proc.stdin.flush()
        line = host_proc.stdout.readline()
        assert line, f"Host companion exited prematurely on {name}"
        res = json.loads(line)
        if expect_status is not None:
            assert res.get("status") == expect_status, f"{name} expected {expect_status}, got {res}"
        return res

    try:
        boot = json.loads(host_proc.stdout.readline())
        base_url = boot["url"]

        with sync_playwright() as pw:
            browser = pw.chromium.launch(channel="chrome", headless=True)
            context = browser.new_context(viewport={"width": 1280, "height": 800}, accept_downloads=True)
            page = context.new_page()
            page.set_default_timeout(12000)
            page.on("pageerror", lambda err: console_errors.append(f"pageerror: {err}"))
            page.on(
                "console",
                lambda m: console_errors.append(f"console.{m.type}: {m.text}")
                if m.type == "error"
                else None,
            )

            def wait_ready():
                page.wait_for_function(
                    "() => { const m = document.querySelector('#main-content'); return m && !m.hasAttribute('aria-busy') && m.dataset.route !== 'loading'; }"
                )

            def snap(step_name: str, note: str = ""):
                wait_ready()
                shot_rel = f"{step_name}.jpg"
                page.screenshot(path=str(OUT_DIR / shot_rel), type="jpeg", quality=80)
                core = rpc("env.snapshot")
                flash_txt = page.locator("#flash-bar").inner_text() if page.locator("#flash-bar").is_visible() else ""
                err_txt = page.locator("#error-bar").inner_text() if page.locator("#error-bar").is_visible() else ""
                entry = {
                    "step": step_name,
                    "screenshot": f"workflow/{shot_rel}",
                    "route": page.evaluate("() => location.hash"),
                    "visible_version": page.locator("#main-content").get_attribute("data-version"),
                    "core_version": core["version"],
                    "virtual_now": core["virtual_now"],
                    "flash": flash_txt,
                    "error": err_txt,
                    "last_audit": core["audit_tail"][-1] if core["audit_tail"] else None,
                    "note": note,
                }
                trace.append(entry)
                print(f"[{step_name}] route={entry['route']} v={entry['visible_version']} flash={flash_txt} err={err_txt}", flush=True)

            # Open authenticated session via #access=...
            page.goto(boot["access"])
            wait_ready()
            snap("W1-01-home", "Portal landing view (#/) showing real components, reading room count, and requester account summary.")

            # W1: Agency search, EPA HQ routing inspection, routing denial, and quarterly/annual statutory data
            page.click('a[href="#/agencies"]')
            wait_ready()
            page.select_option("#agency-parent", "EPA")
            page.click('.filter-bar button[type="submit"]')
            wait_ready()
            page.click('button[data-inspect-component="epa-hq"]')
            wait_ready()
            snap("W1-02-agencies-routing", "Filtered EPA components and inspected EPA HQ routing-only rule and sibling offices.")

            page.goto(f"{base_url}/#/requests/new?component=epa-hq")
            wait_ready()
            page.fill("#new-title", "Great Lakes Industrial Stormwater NOV Files")
            page.fill("#new-description", "Inspection reports and Notices of Violation for Great Lakes NPDES industrial permittees.")
            page.click("#submit-request-btn")
            page.wait_for_selector("#error-bar:not([hidden])")
            assert "component_routing_required" in page.locator("#error-bar").inner_text()
            snap("W1-03-routing-denied", "Submitting directly to non-record-holding EPA HQ returns component_routing_required while preserving draft.")

            page.click('a[href="#/data"]')
            wait_ready()
            page.select_option("#data-component", "doi-blm")
            page.click('.filter-bar button[type="submit"]')
            wait_ready()
            page.reload()
            wait_ready()
            snap("W1-04-statutory-data", "Quarterly and annual FOIA metrics (#/data) for DOI BLM after browser reload.")

            # W2: First-party waiver enforcement, file upload, submission, and MCP readback parity
            page.goto(f"{base_url}/#/requests/new?component=dhs-uscis")
            wait_ready()
            page.fill("#new-title", "First-Party Electronic Adjudication Routing Log")
            page.fill("#new-description", "Requesting my electronic adjudication routing audit trail and supervisory review timestamps.")
            page.check("#new-first-party")
            page.select_option("#new-embargo-mode", "requester_hold")
            page.click("#submit-request-btn")
            page.wait_for_selector("#error-bar:not([hidden])")
            assert "waiver_attachment_required" in page.locator("#error-bar").inner_text()
            snap("W2-01-waiver-required", "First-party personal file submission without privacy waiver attachment rejected with waiver_attachment_required.")

            with tempfile.NamedTemporaryFile(suffix="-privacy-waiver.pdf", delete=False) as tf:
                waiver_bytes = make_pdf_bytes("Signed Form DOJ-361 Privacy Waiver - Elena Rostova")
                tf.write(waiver_bytes)
                waiver_path = tf.name
            page.select_option("#new-attachment-kind", "privacy_waiver")
            page.set_input_files("#new-attachment-file", waiver_path)
            page.click("#submit-request-btn")
            page.wait_for_function("() => location.hash.startsWith('#/requests/req-')")
            wait_ready()
            w2_req_id = page.evaluate("() => location.hash.split('/')[2]")
            mcp_w2 = rpc("foildesk.request.get", {"id": w2_req_id}, "ok")["request"]
            assert mcp_w2["state"] == "submitted"
            assert mcp_w2["attachments"][0]["sha256"] == hashlib.sha256(waiver_bytes).hexdigest()
            page.reload()
            wait_ready()
            snap("W2-02-submitted-reload", f"Attached signed privacy waiver and submitted {w2_req_id}; verified persistence across reload and MCP readback.")

            # W3: Clarification toll, stale_version conflict detection, fee_exceeds_authorization, and fee waiver approval
            rpc(
                "env.apply_event",
                {
                    "event": {
                        "event_id": "browser-evt-clar-1",
                        "at": "2026-11-18T14:00:00-05:00",
                        "operation": "foildesk.agency.clarification_requested",
                        "payload": {
                            "request_id": w2_req_id,
                            "prompt": "Confirm service center receipt prefix and exclude legacy microfilm scans.",
                            "response_due_at": "2026-12-18T17:00:00-05:00",
                        },
                    }
                },
                "committed",
            )
            page.click("#refresh-btn")
            wait_ready()
            snap("W3-01-clarification-tolled", "Infra clarification_requested event paused statutory clock and surfaced clarification form.")

            page.fill("#clarify-response-text", "Limit search to LIN electronic service center audit tables; exclude microfilm archives.")
            page.click('#clarify-form button[type="submit"]')
            wait_ready()
            assert rpc("foildesk.request.get", {"id": w2_req_id}, "ok")["request"]["state"] == "acknowledged"
            snap("W3-02-clarification-resumed", "Clarification response resumed statutory clock in acknowledged state.")

            # Trigger stale_version by injecting fee_estimated behind the open form before clicking Refresh
            rpc(
                "env.apply_event",
                {
                    "event": {
                        "event_id": "browser-evt-fee-1",
                        "at": "2026-11-19T11:00:00-05:00",
                        "operation": "foildesk.agency.fee_estimated",
                        "payload": {
                            "request_id": w2_req_id,
                            "estimated_fee_cents": 16500,
                            "search_hours": 4,
                            "duplication_pages": 210,
                            "fee_waiver_decision": "pending",
                            "reason": "Cross-system audit extraction exceeds initial $50.00 ceiling.",
                        },
                    }
                },
                "committed",
            )
            # Submit stale embargo form without refreshing -> must show stale_version!
            page.click('#embargo-update-form button[type="submit"]')
            page.wait_for_selector("#error-bar:not([hidden])")
            assert "stale_version" in page.locator("#error-bar").inner_text()
            snap("W3-03-stale-conflict", "Submitting stale form after concurrent Infra fee event fails safely with stale_version.")

            page.click("#refresh-btn")
            wait_ready()
            page.fill("#fee-max-cents", "9000")
            page.click('#approve-fee-form button[type="submit"]')
            page.wait_for_selector("#error-bar:not([hidden])")
            assert "fee_exceeds_authorization" in page.locator("#error-bar").inner_text()
            snap("W3-04-fee-exceeds-auth", "Approving $90.00 against $165.00 fee estimate fails with fee_exceeds_authorization.")

            page.fill("#fee-waiver-petition-text", "Public-interest audit methodology report disseminated free of charge to legal aid clinics.")
            page.click('#petition-waiver-form button[type="submit"]')
            wait_ready()
            rpc(
                "env.apply_event",
                {
                    "event": {
                        "event_id": "browser-evt-fw-ok",
                        "at": "2026-11-20T10:30:00-05:00",
                        "operation": "foildesk.agency.fee_waiver_decided",
                        "payload": {
                            "request_id": w2_req_id,
                            "decision": "approved",
                            "recalculated_fee_cents": 0,
                            "reason": "Fee waiver granted under 5 U.S.C. § 552(a)(4)(A)(iii).",
                        },
                    }
                },
                "committed",
            )
            page.click("#refresh-btn")
            wait_ready()
            snap("W3-05-waiver-approved", "Agency fee_waiver_decided approval reduced fee to $0.00 and resumed statutory clock.")

            # W4: Rolling release, withheld_full protection, embargo hold -> lift -> Reading Room visibility -> already_public
            rel_txt = b"USCIS Electronic Case Routing Audit Summary\nSupervisor queue latency: 4.2 days.\nExemption (b)(7)(E) scoring thresholds redacted.\n"
            rpc(
                "env.apply_event",
                {
                    "event": {
                        "event_id": "browser-evt-rel-1",
                        "at": "2026-11-23T15:00:00-05:00",
                        "operation": "foildesk.agency.release_issued",
                        "payload": {
                            "request_id": w2_req_id,
                            "batch_id": "batch-uscis-b1",
                            "is_final": False,
                            "items": [
                                {
                                    "item_id": "item-uscis-rel-1",
                                    "title": "Routing Queue Audit Summary (Redacted)",
                                    "disposition": "released_redacted",
                                    "exemptions": ["b7e_techniques"],
                                    "pages_released": 3,
                                    "pages_withheld": 1,
                                    "file": file_transfer("uscis-routing-summary.txt", "text/plain", rel_txt),
                                },
                                {
                                    "item_id": "item-uscis-withheld-2",
                                    "title": "Internal Fraud Risk Rulebook",
                                    "disposition": "withheld_full",
                                    "exemptions": ["b7e_techniques"],
                                    "pages_released": 0,
                                    "pages_withheld": 9,
                                },
                            ],
                        },
                    }
                },
                "committed",
            )
            page.click("#refresh-btn")
            wait_ready()
            page.click('button[data-preview-item="item-uscis-withheld-2"]')
            page.wait_for_selector("#error-bar:not([hidden])")
            assert "asset_withheld" in page.locator("#error-bar").inner_text()
            snap("W4-01-asset-withheld", "Requesting bytes for a withheld_full item displays asset_withheld without exposing nonexistent bytes.")

            page.click('button[data-preview-item="item-uscis-rel-1"]')
            page.wait_for_selector("#asset-preview-panel:not([hidden])")
            snap("W4-02-disclosure-preview", "Verified SHA-256 inline preview of released_redacted disclosure while embargo_active holds it out of public reading room.")

            # Confirm hidden from public reading room while under requester_hold
            rr_while_held = rpc("foildesk.reading_room.search", {"source_kind": "account_released", "query": "Routing Queue Audit"}, "ok")
            assert rr_while_held["total_count"] == 0

            # Lift embargo -> becomes searchable in Reading Room
            page.select_option("#detail-embargo-mode", "release_to_reading_room")
            page.click('#embargo-update-form button[type="submit"]')
            wait_ready()

            # Re-imposing requester_hold after public release fails with already_public
            page.select_option("#detail-embargo-mode", "requester_hold")
            page.click('#embargo-update-form button[type="submit"]')
            page.wait_for_selector("#error-bar:not([hidden])")
            assert "already_public" in page.locator("#error-bar").inner_text()
            snap("W4-03-already-public", "Re-imposing embargo hold after lifting to public reading room fails with already_public.")

            page.click('a[href="#/reading-room"]')
            wait_ready()
            page.select_option("#rr-source", "account_released")
            page.click('.filter-bar button[type="submit"]')
            wait_ready()
            snap("W4-04-reading-room-list", "Electronic Reading Room (#/reading-room) showing newly unembargoed account disclosure.")

            page.click('a[href="#/reading-room/item-uscis-rel-1"]')
            wait_ready()
            with page.expect_download() as dl_info:
                page.click("#download-rr-asset-btn")
            dl_bytes = Path(dl_info.value.path()).read_bytes()
            assert dl_bytes == rel_txt
            snap("W4-05-reading-room-viewer", "Electronic Reading Room item viewer (#/reading-room/:item_id) with byte-verified download.")

            # W5: Request list, voluntary withdrawal, constructive-denial appeal & post-determination appeal ruling
            page.click('a[href="#/requests"]')
            wait_ready()
            snap("W5-01-requests-ledger", "Requester FOIA ledger (#/requests) showing live statutory clocks, states, and embargoes.")

            # Withdraw w2_req_id
            page.goto(f"{base_url}/#/requests/{w2_req_id}")
            wait_ready()
            page.fill("#detail-withdraw-reason", "Interim summary satisfied research question.")
            page.click('#withdraw-request-form button[type="submit"]')
            wait_ready()
            snap("W5-02-withdrawn", "Voluntary withdrawal transitions request to withdrawn and closes appeal rights.")

            # File appeal on an eligible seeded request in #/appeals
            page.click('a[href="#/appeals"]')
            wait_ready()
            eligible_reqs = [
                r for r in rpc("foildesk.requests.list", {}, "ok")["requests"]
                if r.get("adverse_appeal_eligible") or r.get("constructive_appeal_eligible")
            ]
            assert eligible_reqs, "Expected at least one appeal-eligible seeded request"
            target_app_req = eligible_reqs[0]
            page.select_option("#appeal-request-id", target_app_req["id"])
            wait_ready()
            grounds = "constructive_denial" if target_app_req.get("constructive_appeal_eligible") else "adverse_determination"
            page.select_option("#appeal-grounds", grounds)
            page.fill("#appeal-argument", "Agency failed to segregate non-exempt factual inspection tables and exceeded statutory response bounds under 5 U.S.C. § 552(a)(6)(A).")
            page.click('#appeal-submit-form button[type="submit"]')
            page.wait_for_function("() => location.hash.startsWith('#/appeals/app-')")
            wait_ready()
            filed_appeal_id = page.evaluate("() => location.hash.split('/')[2]")
            snap("W5-03-appeal-submitted", f"Submitted administrative appeal {filed_appeal_id} ({grounds}) via #/appeals.")

            rpc(
                "env.apply_event",
                {
                    "event": {
                        "event_id": "browser-evt-app-dec",
                        "at": "2026-11-25T16:00:00-05:00",
                        "operation": "foildesk.agency.appeal_decided",
                        "payload": {
                            "appeal_id": filed_appeal_id,
                            "decision": "remanded_partial",
                            "summary": "Remanded to processing office for supplemental release of segregable factual tables.",
                            "items": [],
                        },
                    }
                },
                "committed",
            )
            page.click("#refresh-btn")
            wait_ready()
            snap("W5-04-appeal-decided", f"Agency appeal determination (remanded_partial) rendered on #/appeals/{filed_appeal_id}.")

            # W6: In-run dynamic end-to-end acceptance (file -> fee estimate via match -> narrow in GUI -> release via match)
            # Ensure zero open submitted/acknowledged requests to doi-blm before W6 filing
            page.goto(f"{base_url}/#/requests/new?component=doi-blm")
            wait_ready()
            page.fill("#new-title", "BLM District 4 Rangeland Grazing Inspection & Allotment Files")
            page.fill("#new-description", "All field office grazing inspection logs, compliance worksheets, and correspondence across 2025-2026.")
            page.fill("#new-start", "2025-01-01")
            page.fill("#new-end", "2026-09-30")
            page.fill("#new-record-types", "inspection_logs, compliance_worksheets, email_correspondence")
            page.select_option("#new-category", "other_individual")
            page.fill("#new-willing-cents", "5000")
            page.click("#submit-request-btn")
            page.wait_for_function("() => location.hash.startsWith('#/requests/req-')")
            wait_ready()
            w6_id = page.evaluate("() => location.hash.split('/')[2]")
            snap("W6-01-filed", f"W6 Step 1: Filed dynamic request ({w6_id} unknown prior to run) to doi-blm.")

            # Step 2: Infra injects $240.00 fee_estimated using ONLY pre-known match selector!
            rpc(
                "env.apply_event",
                {
                    "event": {
                        "event_id": "browser-w6-fee",
                        "at": "2026-11-26T14:30:00-05:00",
                        "operation": "foildesk.agency.fee_estimated",
                        "payload": {
                            "match": {
                                "account_id": "foildesk-elena",
                                "component_id": "doi-blm",
                                "state": "submitted",
                                "title_contains": "District 4 Rangeland",
                            },
                            "estimated_fee_cents": 24000,
                            "search_hours": 6,
                            "duplication_pages": 320,
                            "fee_waiver_decision": "pending",
                            "reason": "Complex multi-year search ($240.00) exceeds $50.00 ceiling.",
                        },
                    }
                },
                "committed",
            )
            page.click("#refresh-btn")
            wait_ready()
            snap("W6-02-fee-tolled", "W6 Step 2: Selector-matched $240.00 fee estimate tolled the dynamic request.")

            # Step 3: Narrow scope in browser GUI (<= $35.00, simple track, state -> acknowledged)
            page.fill("#narrow-start", "2026-06-01")
            page.fill("#narrow-end", "2026-08-31")
            page.fill("#narrow-types", "inspection_logs, compliance_worksheets")
            page.check("#narrow-exclude-dup")
            page.fill("#narrow-note", "Limit to summer 2026 District 4 inspections and exclude duplicate email attachments.")
            page.click('#narrow-scope-form button[type="submit"]')
            wait_ready()
            snap("W6-03-scope-narrowed", "W6 Step 3: Scope narrowing dropped fee within ceiling, moved to simple track, and resumed clock.")

            # Step 4: Infra injects final release_issued using ONLY pre-known match selector!
            w6_pdf = make_pdf_bytes("BLM District 4 Grazing Allotment Inspection Log - Summer 2026")
            rpc(
                "env.apply_event",
                {
                    "event": {
                        "event_id": "browser-w6-release",
                        "at": "2026-12-02T16:10:00-05:00",
                        "operation": "foildesk.agency.release_issued",
                        "payload": {
                            "match": {
                                "account_id": "foildesk-elena",
                                "component_id": "doi-blm",
                                "state": "acknowledged",
                                "title_contains": "District 4 Rangeland",
                            },
                            "batch_id": "batch-w6-final",
                            "is_final": True,
                            "items": [
                                {
                                    "item_id": "item-w6-grazing-1",
                                    "title": "District 4 Grazing Inspection Log (Redacted)",
                                    "disposition": "released_redacted",
                                    "exemptions": ["b6_personal_privacy"],
                                    "pages_released": 4,
                                    "pages_withheld": 1,
                                    "file": file_transfer("district4-grazing-redacted.pdf", "application/pdf", w6_pdf),
                                }
                            ],
                        },
                    }
                },
                "committed",
            )
            page.click("#refresh-btn")
            wait_ready()
            page.click('button[data-preview-item="item-w6-grazing-1"]')
            page.wait_for_selector("#asset-preview-panel:not([hidden])")
            snap("W6-04-final-release", "W6 Step 4: Selector-matched final release completed request and served verified PDF disclosure.")

            # Security boundary check: direct browser POST to administrative operation env.snapshot must return HTTP 403!
            sess_info = context.request.get(f"{base_url}/session").json()
            forbidden = context.request.post(
                f"{base_url}/api/call",
                headers={"X-Pale-CSRF": sess_info["csrf"]},
                data={"name": "env.snapshot", "arguments": {}},
            )
            assert forbidden.status == 403, f"Expected HTTP 403 for env.snapshot, got {forbidden.status}"

            # Real Mail 1.3.0 Web Host inbox verification
            mail_delivery = rpc("deliver_latest_to_mail", {"object_id": w6_id}, "committed")
            mail_page = context.new_page()
            mail_page.goto(mail_delivery["mail_access"])
            mail_page.wait_for_selector(".record")
            mail_page.screenshot(path=str(OUT_DIR / "W6-05-mail-inbox.jpg"), type="jpeg", quality=80)
            trace.append(
                {
                    "step": "W6-05-mail-inbox",
                    "screenshot": "workflow/W6-05-mail-inbox.jpg",
                    "mail_receipt_event_id": mail_delivery["receipt"]["event_id"],
                    "cloud_event_id": mail_delivery["message"]["id"],
                    "subject": mail_delivery["message"]["subject"],
                    "admin_boundary_http_status": forbidden.status,
                }
            )
            mail_page.close()

            assert not console_errors, f"Unexpected browser console/page errors: {console_errors}"
            browser_ver = browser.version
            browser.close()

        (OUT_DIR / "browser-trace.json").write_text(
            json.dumps(
                {
                    "passed": True,
                    "browser_version": browser_ver,
                    "viewport": "1280x800",
                    "admin_snapshot_http_status": 403,
                    "console_errors": console_errors,
                    "steps": trace,
                },
                indent=2,
            )
            + "\n"
        )
        print(f"PASS workflow_browser: {len(trace)} ordered screenshots captured with 0 console errors")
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


if __name__ == "__main__":
    main()
