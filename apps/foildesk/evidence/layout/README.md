# FoilDesk GUI Layout Comparison

Measured in headless Google Chrome `159.0.8154.113` via Playwright `1.66.1` (Python `3.12.14`) using the unmodified official PALE [`gui-layout-compare`](../../../../skills/env/skills/gui-layout-compare/SKILL.md) `layout_facts.py` (`facts_version: 9`) and `layout_compare.py` (`--pass-mark 0.50`, `--ceiling 0.97`) at both **`1280×800`** ([desktop report](report/index.html), [`layout-compare.txt`](layout-compare.txt)) and **`390×844`** ([mobile report](mobile/report/index.html), [`mobile/layout-compare.txt`](mobile/layout-compare.txt)).

- **Desktop verdict (`1280×800`):** **`0.58` average across `5/5` scored pairs (`pass`, pass mark `0.50`, every pair `>= 0.50`)**
- **Mobile verdict (`390×844`):** **`0.80` average across `5/5` scored pairs (`pass`, pass mark `0.50`, every pair `>= 0.71`)**
- **Candidate environment:** Public PALE Web Host (`runtime/web/server.cjs`, PALE runtime `1.6.0`, Core API `1.2.0`, runtime tree SHA-256 `0236311b4a674095917b518bc0514e25369efcb0741a87d02a8ed071169550ef`), Node `v24.22.0`, disposable run `foia-browser`, `sandbox` policy, synthetic requester account `foildesk-elena` (`person-elena`), full 24-month evaluation dataset (`fixtures/evaluation.json`) loaded at virtual clock `2026-12-15T12:00:00-05:00`.
- **Capture date & settle times:** Reference pages captured on `2026-12-27` (`3,500 ms` initial settle + wait for FOIA.gov `"Loading progress"` XHR completion + `1,800 ms` post-click settle); local Web Host candidate pages measured with `800 ms` settle + `#main-content:not([aria-busy])` readiness probe.
- **No leaked credentials or personal data:** `#access=...` session tokens are exchanged once via `POST /session` and stripped before route measurements. Zero agency seals and zero private individuals' personal details appear in any URL, facts JSON, or screenshot.

## Per-pair layout comparison summary

| Pair name | Reference URL & interaction (`2026-12-27`) | FoilDesk route | `1280×800` score | `390×844` score | Structural comparison & intentional difference notes |
| --- | --- | --- | --- | --- | --- |
| `home` | `https://www.foia.gov/` (click `"Do research before you request"` accordion) | `#/` | **`0.53`** | **`0.71`** | Matches USWDS top banner + `300 px` right rail (`100%`), top bar (`87%`), content start (`87%`), and content width (`84%`). Lowest rows on desktop are `list row width/height/cells` (`0%`), because FoilDesk surfaces live account clock-tolled requests and recent Reading Room disclosures directly on the landing workspace rather than a static hero photograph. |
| `agency_search` | `https://www.foia.gov/agency-search.html` | `#/agencies` | **`0.85`** | **`0.77`** | Strong structural match across `300 px` right rail (`100%`), `2`-column agency card grid (`100%`), top bar (`87%`), content start (`87%`), and content width (`86%`). Lowest row is `card height` (`44%` desktop / `31%` mobile) because FoilDesk cards display statutory track medians, fee waiver rates, and direct-filing vs HQ-router badges inline. |
| `request_form` | `https://www.foia.gov/wizard.html` (click `"Begin"` on un-gated FOIA.gov Request Wizard) | `#/requests/new?component=doi-blm` | **`0.51`** | **`0.74`** | Matches single-column form row height (`97%`) and cells per row (`100%`) on desktop, and content start (`100%`), content width (`98%`), and 1-column card stack (`100%`) on mobile. Lowest desktop rows are `top bar height` and `side rail width` (`0%`) because FOIA.gov's `wizard.html` hides the global header/glossary rail in full-bleed wizard mode while FoilDesk retains persistent workspace navigation and statutory rules rail. |
| `reading_room` | `https://www.fda.gov/regulatory-information/freedom-information/electronic-reading-room` (official HHS FDA Electronic FOIA Reading Room) | `#/reading-room` | **`0.50`** | **`0.96`** | Matches top bar (`89%` desktop / `98%` mobile), content width (`85%` / `94%`), list row width (`81%`), and single-column disclosure rows (`cells per row: 1`, `100%`). Lowest desktop rows are `side rail width` / `columns` (`0%`) because FDA's reading room uses a left category tree without a right rail whereas FoilDesk keeps its consistent `300 px` right statutory workspace rail. |
| `annual_data` | `https://www.foia.gov/data.html` | `#/data` | **`0.53`** | **`0.83`** | Matches `300 px` right rail (`100%`), top bar (`87%`), content start (`87%`), and content width (`87%`) on desktop, plus `1`-column card width (`99%`) and height (`90%`) on mobile. Lowest desktop rows are `list row width/height/cells` (`0%`) because FoilDesk immediately renders the 8-column `2025-Q1..2026-Q4` (`FY2025-Q2..FY2027-Q1`) statutory table on load rather than requiring a multi-step filter click first. |
| **Average (`5/5` complete)** | — | — | **`0.58 -> pass`** | **`0.80 -> pass`** | Both viewports score `5/5` complete pairs above the `0.50` default pass mark (open `report/index.html` and `mobile/report/index.html` from a local checkout). |

## Third-party anti-bot gates, retained challenge records, and unpaired route gallery

1. **Cloudflare Turnstile anti-bot gate on `muckrock.com` (`request_list`, `request_detail`, `appeals`):**
   - Automated headless Chrome visits to `https://www.muckrock.com/foi/list/` and `https://www.muckrock.com/foi/list/?status=appealed` served a Cloudflare Turnstile anti-bot challenge (`"Just a moment…" / "请稍候…"`). Per repository collection policy (`skills/env/skills/env-real-data/SKILL.md` rule 8) and strict anti-CAPTCHA rules, zero attempts were made to solve, wait out, or bypass Turnstile.
   - All three FoilDesk post-filing routes (`#/requests`, `#/requests/req-2025-002`, `#/appeals`) are captured at both `1280×800` ([`unpaired-routes/`](unpaired-routes/)) and `390×844` ([`mobile/unpaired-routes/`](mobile/unpaired-routes/)) and exercised end-to-end in the 25 ordered browser workflow captures ([`../workflow/README.md`](../workflow/README.md)).
   - [`scripts/layout.py`](../../scripts/layout.py) supports `--mhtml-dir <DIR>` so a reviewer or maintainer who saves `request_list.mhtml`, `request_detail.mhtml`, and `appeals.mhtml` from an interactive Chrome session ("Save as → Webpage, Single File") can score all 8 pairs offline without network access.
2. **reCAPTCHA on FOIA.gov direct component submission form & HTTPS timeout on `justice.gov`:**
   - Navigating inside FOIA.gov's SPA to `agency-search.html?id=d42a8692-bf5a-4d97-aeee-1389a96a9fba&type=component` → `"Continue the FOIA request process"` → `"Start FOIA request"` embeds a Google reCAPTCHA widget (`CHALLENGE` bot-check match in `layout_facts.py`); therefore `request_form` is measured against FOIA.gov's un-gated Request Wizard (`https://www.foia.gov/wizard.html` → `"Begin"`).
   - `https://www.justice.gov/oip/foia-library` timed out over TCP/HTTPS from the build host; `reading_room` is therefore measured against the live official HHS FDA Electronic FOIA Reading Room (`fda.gov`, one of FoilDesk's 18 approved federal agency components).
   - All four challenged/timed-out reference probes are retained transparently in [`challenged-references.json`](challenged-references.json).

## Reproduction commands

```sh
# 1. Re-score committed reference.json and candidate.json offline (no browser or network required)
uv run --offline python3 skills/env/skills/gui-layout-compare/scripts/layout_compare.py \
  apps/foildesk/evidence/layout/reference.json \
  apps/foildesk/evidence/layout/candidate.json \
  --title "Federal FOIA Portals (FOIA.gov / FDA Reading Room) and FoilDesk (1280x800)" \
  > apps/foildesk/evidence/layout/layout-compare.txt

uv run --offline python3 skills/env/skills/gui-layout-compare/scripts/layout_compare.py \
  apps/foildesk/evidence/layout/mobile/reference.json \
  apps/foildesk/evidence/layout/mobile/candidate.json \
  --title "Federal FOIA Portals (FOIA.gov / FDA Reading Room) and FoilDesk (390x844)" \
  > apps/foildesk/evidence/layout/mobile/layout-compare.txt

# 2. Re-measure FoilDesk candidate pages on the shared Web Host against committed reference.json (offline)
uv run --offline --with playwright python3 apps/foildesk/scripts/layout.py --candidate-only

# 3. Re-fetch all live .gov reference pages from scratch and re-measure
uv run --with playwright python3 apps/foildesk/scripts/layout.py --refresh-refs

# 4. Optional: include human-saved MHTML captures for Cloudflare-gated MuckRock routes
uv run --offline --with playwright python3 apps/foildesk/scripts/layout.py --mhtml-dir /path/to/mhtmls
```
