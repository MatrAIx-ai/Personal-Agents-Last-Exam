# Layout evidence (gui-layout-compare)

**Status: incomplete.** The App side is measured; the reference side is not. This container's network does not
allow www.cpsc.gov or www.saferproducts.gov (the proxy refuses the connection), so no live page or MHTML of the
original could be captured here. A layout run with missing reference pages is incomplete by the skill's rule, so
no score or pass is claimed.

## What is here

| File | Content |
| --- | --- |
| `candidate.json` | `layout_facts.py` output (facts version 9) for the App pages below, 1440 x 900 |
| `shots-app/` | The picture of each measured App page |

Measured with the skill in `skills/env/skills/gui-layout-compare/` on 2026-12-28, from the PR checkout at base
commit 2f51282 plus the Stage 4 to 6 working tree, on the shared Web Host (`runtime/web/server.cjs`), Python
Playwright 1.63.0 with its Chromium 158.0.8127.88 (headless), viewport 1440 x 900, settle 1200 ms (default).
Synthetic run: seed hh-01 (generated consumer Lena Ortiz), virtual time 2026-12-28 09:00 ET.

```sh
node runtime/web/server.cjs --app product-safety-board --registry apps/product-safety-board/registry.json \
  --run layout-capture --state-dir <tmp> --port 8791
python3 skills/env/skills/gui-layout-compare/scripts/layout_facts.py apps/product-safety-board/evidence/layout/candidate.json \
  --width 1440 --height 900 --browser chromium --shots apps/product-safety-board/evidence/layout/shots-app \
  --first "http://127.0.0.1:8791/#access=<printed token>" \
  home="http://127.0.0.1:8791/#/" recalls="http://127.0.0.1:8791/#/recalls" \
  recall-detail="http://127.0.0.1:8791/#/recalls/psb-rcl-27112" account="http://127.0.0.1:8791/#/account"
```

## Pairs

| Pair | App page | Reference page | Status |
| --- | --- | --- | --- |
| home | `#/` | https://www.cpsc.gov/ | App measured; reference to capture |
| recalls | `#/recalls` | https://www.cpsc.gov/Recalls | App measured; reference to capture |
| recall-detail | `#/recalls/psb-rcl-27112` | the same recall on cpsc.gov (the record's source URL, Recalls/2027/Harppa-Expands-Recall-of-Convertible-High-Chairs...) | App measured; reference to capture |
| account | `#/account` | the author's registered account page, personal data redacted | App measured; reference to capture |
| news release, warning, report form, alert sign-up | `#/news`, `#/warnings`, `#/report`, `#/account/subscriptions` | cpsc.gov / saferproducts.gov | App pages built; reference to capture. News and warning pages show the empty-dataset note until real items are imported |
| My Products, product detail, registration, remedy claims | `#/account/products...`, `#/account/claims...` | none | N/A: the real site has no such page (proposal, Web / app construction row; `docs/gui-standard.md` section 3) |

## To finish the run (needs a machine that can reach cpsc.gov)

```sh
python3 skills/env/skills/gui-layout-compare/scripts/layout_facts.py apps/product-safety-board/evidence/layout/reference.json \
  --width 1440 --height 900 --shots apps/product-safety-board/evidence/layout/shots-ref \
  home=https://www.cpsc.gov/ recalls=https://www.cpsc.gov/Recalls \
  recall-detail="https://www.cpsc.gov/Recalls/2027/Harppa-Expands-Recall-of-Convertible-High-Chairs-Due-to-Risk-of-Serious-Injury-or-Death-from-Fall-and-Entrapment-Hazards-Violate-Mandatory-Standard-for-High-Chairs" \
  account=file:///path/to/redacted-account.mhtml
python3 skills/env/skills/gui-layout-compare/scripts/layout_compare.py apps/product-safety-board/evidence/layout/reference.json \
  apps/product-safety-board/evidence/layout/candidate.json --title "Product Safety Board and cpsc.gov" \
  > apps/product-safety-board/evidence/layout/layout-compare.txt
```

That writes `report/index.html`. Keep MHTML captures outside the repository and record where they are kept.
