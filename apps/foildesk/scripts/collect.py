#!/usr/bin/env python3
"""Sequential FOIA.gov JSON:API + Federal Electronic Reading Room collector.

Run from the repository root. Stores raw responses and SHA-256 metadata under
.artifacts/raw/foildesk/ (kept local per docs/gui-standard.md).
"""
import datetime
import hashlib
import json
import subprocess
import time
from pathlib import Path

RAW_DIR = Path(".artifacts/raw/foildesk")
RAW_DIR.mkdir(parents=True, exist_ok=True)

UA = "FoilDeskBenchmarkBuilder/1.0 (hithejunwei@gmail.com)"
FOIA_KEY = "mUPoczW5VDRQOvroK6srQIjEGc5xBP0KDHgE34fv"

TARGET_AGENCIES = {
    "DOJ": "0f2d33d4-234a-45a1-9655-8f482af498d8",
    "DHS": "8b20a183-9a24-4dec-bbf6-62626e6f03ec",
    "DOI": "b303a456-09df-4063-958b-5a713e3b89e2",
    "EPA": "c2f1eb45-d4c4-451d-83ca-ab704dee3a04",
    "HHS": "2e21acb7-4eec-422a-8536-b0853e3d59c3",
    "FTC": "0adf31cf-2c55-41a6-a7eb-89f9ca2d7bf7",
    "SEC": "50e08713-8f62-4ba1-9976-9937e8511e90",
    "DOT": "cfc1ac52-70a7-4d94-a083-62f53156b87c",
}


def fetch(name, url, ext=".json", foia_api=False):
    out_path = RAW_DIR / (name + ext)
    meta_path = RAW_DIR / (name + ".meta.json")
    if out_path.exists() and meta_path.exists():
        return out_path.read_bytes(), json.loads(meta_path.read_text())

    time.sleep(0.22)
    cmd = ["curl", "-gfsSL", "--compressed", "--retry", "2", "--retry-delay", "1", "--max-time", "45", "-A", UA]
    if foia_api:
        cmd += [
            "-H", f"X-API-Key: {FOIA_KEY}",
            "-H", "Referer: https://www.foia.gov/",
            "-H", "Origin: https://www.foia.gov",
        ]
    cmd.append(url)
    body = subprocess.check_output(cmd)
    if ext == ".json":
        json.loads(body)
    meta = {
        "name": name,
        "file": out_path.name,
        "url": url,
        "bytes": len(body),
        "sha256": hashlib.sha256(body).hexdigest(),
        "collected_at": datetime.datetime.now(datetime.timezone.utc).isoformat(timespec="seconds"),
    }
    out_path.write_bytes(body)
    meta_path.write_text(json.dumps(meta, indent=2) + "\n")
    print(f"collected {out_path.name} ({len(body)} bytes) sha256={meta['sha256'][:12]}...", flush=True)
    return body, meta


def main():
    # 1. FOIA.gov agency_components catalog (all pages)
    for page_idx, offset in enumerate(range(0, 700, 50)):
        url = (
            "https://api.foia.gov/api/agency_components"
            f"?include=agency&page[limit]=50&page[offset]={offset}"
        )
        raw, _ = fetch(f"foia_components_p{page_idx}", url, ".json", foia_api=True)
        if not json.loads(raw).get("data"):
            break

    # 2. FOIA.gov quarterly FOIA reports for FY2025 & FY2026 per target agency (with per-component breakdown)
    for abbr, ag_uuid in TARGET_AGENCIES.items():
        for fy in (2025, 2026):
            url = (
                "https://api.foia.gov/api/quarterly_foia_report"
                f"?include=field_agency,field_quarterly_component_data,field_quarterly_component_data.field_agency_component"
                f"&filter[field_agency.id]={ag_uuid}"
                f"&filter[field_quarterly_year]={fy}&page[limit]=50"
            )
            fetch(f"foia_quarterly_{abbr.lower()}_fy{fy}", url, ".json", foia_api=True)

    # 3. FOIA.gov annual FOIA reports for FY2025 & FY2026 per target agency
    for abbr, ag_uuid in TARGET_AGENCIES.items():
        for fy in (2025, 2026):
            url = (
                "https://api.foia.gov/api/annual_foia_report"
                f"?include=field_agency,field_foia_requests_vb1,field_foia_requests_vb3,field_req_viiib,field_proc_req_viia"
                f"&filter[field_agency.id]={ag_uuid}"
                f"&filter[field_foia_annual_report_yr]={fy}&page[limit]=10"
            )
            fetch(f"foia_annual_{abbr.lower()}_fy{fy}", url, ".json", foia_api=True)

    # 4. Official Federal Register FOIA & Public-Records disclosures across our 8 federal agencies (2025-01-01..2026-12-31)
    agency_slugs = [
        ("doj", "justice-department"),
        ("dhs", "homeland-security-department"),
        ("doi", "interior-department"),
        ("epa", "environmental-protection-agency"),
        ("hhs", "health-and-human-services-department"),
        ("ftc", "federal-trade-commission"),
        ("sec", "securities-and-exchange-commission"),
        ("faa", "federal-aviation-administration"),
    ]
    for short, slug in agency_slugs:
        for tag, order in [("p1", "newest"), ("oldest", "oldest")]:
            url = (
                "https://www.federalregister.gov/api/v1/documents.json"
                f"?conditions[agencies][]={slug}"
                "&conditions[term]=Freedom+of+Information+Act+OR+records+OR+disclosure+OR+inspection"
                "&conditions[publication_date][gte]=2025-01-01"
                "&conditions[publication_date][lte]=2026-12-31"
                f"&per_page=100&page=1&order={order}"
            )
            fetch(f"fedreg_{short}_{tag}", url, ".json", foia_api=False)

    ag_query = "&".join(f"conditions[agencies][]={slug}" for _, slug in agency_slugs)
    mid_url = (
        "https://www.federalregister.gov/api/v1/documents.json?"
        + ag_query
        + "&conditions[term]=Freedom+of+Information+Act+OR+records+OR+disclosure+OR+inspection"
        + "&conditions[publication_date][gte]=2025-09-01"
        + "&conditions[publication_date][lte]=2026-03-31"
        + "&per_page=100&page=1&order=oldest"
    )
    fetch("fedreg_bridge_mid", mid_url, ".json", foia_api=False)

    # 5. Agency Electronic Reading Room index pages (.gov 200 OK sources)
    reading_rooms = [
        ("rr_sec_logs", "https://www.sec.gov/foia-services/frequently-requested-documents/foia-logs"),
        ("rr_fda_err", "https://www.fda.gov/regulatory-information/freedom-information/electronic-reading-room"),
        ("rr_ftc_foia", "https://www.ftc.gov/legal-library/browse?search_api_fulltext=FOIA"),
        ("rr_epa_foia", "https://www.epa.gov/foia"),
        ("rr_blm_foia", "https://www.blm.gov/about/foia"),
        ("rr_nps_foia", "https://www.nps.gov/aboutus/foia/foia-reading-room.htm"),
        ("rr_uscis_err", "https://www.uscis.gov/records/electronic-reading-room"),
        ("rr_cbp_foia", "https://www.cbp.gov/site-policy-notices/foia/records"),
        ("rr_cms_foia", "https://www.cms.gov/regulations-and-guidance/legislation/foia"),
    ]
    for name, url in reading_rooms:
        try:
            fetch(name, url, ".html", foia_api=False)
        except subprocess.CalledProcessError as exc:
            print(f"warn: {name} failed ({exc})")


if __name__ == "__main__":
    main()
