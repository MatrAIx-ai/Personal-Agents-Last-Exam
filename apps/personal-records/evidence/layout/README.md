# Personal Records GUI Layout Evidence

This directory contains the candidate Web Host layout measurements and Chromium screenshots produced with `skills/env/skills/gui-layout-compare/scripts/layout_facts.py`.

## Environment & Versions
- **App:** `personal-records` (`1.0.0`)
- **Host:** `runtime/web/server.cjs` (`pale-public-app-examples@1.6.0`, Core API `1.2.0`)
- **Browser:** Chromium (Python Playwright)
- **Viewport:** `1440 × 900`
- **Settle time:** `1000 ms`
- **Synthetic run:** `--run layout-eval --profile sandbox`

## Measured Candidate Pages (`candidate.json` & `shots-app/`)

| Pair | Trigger / State | Measured Layout |
| :--- | :--- | :--- |
| `documents_list` | Initial library view | `top bar 110 · side rail 215 left · columns 2 · rows 45px/2 cells · pictures 0%` |
| `document_detail` | Click `Acme Robotics Payslip (Dec 2026)` (passage highlight + claims + graph + proposal) | `top bar 110 · side rail 215 left · columns 2 · rows 45px/2 cells · pictures 0%` |
| `proposals_review` | Click `Proposals (1)` | `top bar 110 · side rail 215 left · columns 2 · rows 45px/2 cells · pictures 0%` |
| `upload_modal` | Click `Upload document` (file dropzone + form modal) | `top bar 110 · side rail 215 left · columns 2 · rows 67px/1 cells · pictures 0%` |

## Reference Status (`N/A` in Offline / Gated Mode)
- **Reference product:** [Paperless-ngx](https://docs.paperless-ngx.com/) (`https://demo.paperless-ngx.com/`).
- **Status:** `N/A` for automated `layout_compare.py` scoring in this offline/sandboxed environment because `demo.paperless-ngx.com` is behind an interactive login gate (`demo`/`demo`) and requires live network access to capture an authenticated MHTML session.
- Candidate measurements (`candidate.json`) and screenshots (`shots-app/`) are provided so reviewers can inspect all four core workflow views or run `layout_compare.py` against an authenticated Paperless-ngx MHTML capture.
