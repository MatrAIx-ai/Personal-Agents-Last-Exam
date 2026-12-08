# Personal Records GUI Layout Comparison Evidence

This directory contains the browser layout measurements, reference/candidate screenshots, and side-by-side comparison report produced using `skills/env/skills/gui-layout-compare/scripts/layout_facts.py` and `layout_compare.py`.

## Environment & Versions
- **App:** `personal-records` (`1.0.0`)
- **Host:** `runtime/web/server.cjs` (`pale-public-app-examples@1.6.0`, Core API `1.2.0`)
- **Browser:** Chromium (Python Playwright)
- **Viewport:** `1440 × 900`
- **Settle time:** `1000 ms`
- **Synthetic run:** `--run layout-cmp3 --profile sandbox` (loaded with 158-record pre-session corpus)

## Reference Sources (`apps/personal-records/evidence/reference/`)
- `documents_list`: `Documents - Paperless-ngx.mhtml` (saved from live authenticated `https://demo.paperless-ngx.com/` session)
- `filtered_tax`: `Tax Documents - Paperless-ngx.mhtml` (saved from live authenticated `https://demo.paperless-ngx.com/` session)
- `document_detail`: `Open Document - Paperless-ngx.mhtml` (saved from live authenticated `https://demo.paperless-ngx.com/` session)

## Results (`layout-compare.txt` & `report/index.html`)

| Pair | Score | Candidate Layout | Reference Layout (Paperless-ngx) |
| :--- | :---: | :--- | :--- |
| `documents_list` | **0.70** | `side rail 240 left · cards 5×220 (310h) · content width 1109` | `side rail 240 left · cards 6×196 (393h) · content width 1129` |
| `filtered_tax` | **0.71** | `side rail 240 left · cards 5×220 (310h) · content width 1108` | `side rail 240 left · cards 5×196 (416h) · content width 1007` |
| `document_detail` | **0.44** | `side rail 240 left · separate detail page · content width 1017` | `side rail 240 left · columns 2 · content width 1056` |

- **Average:** **`0.61`** over 3 pages (pass mark `0.50`) → **`pass`**
- **Side-by-side report:** [report/index.html](report/index.html)
- **Raw comparison output:** [layout-compare.txt](layout-compare.txt)
