# Layout comparison

Measured with the repository's `gui-layout-compare` skill (facts version 9) on 2026-12-29, after the review fixes.

- **Result:** 10 of 10 pairs scored, average **0.83**, pass mark 0.50 (`layout-compare.txt`, report `report/index.html`).
- **Viewport:** 1280 x 900 on both sides, Google Chrome (Playwright, Python), default settle time.
- **App:** `apps/creelpass` at the submitted commit, public Web Host `runtime/web/server.cjs` (runtime 1.6.0), run `layout`
  loaded with the evaluation seed cut at 2026-08-13 20:00 (`node dev/cut-seed.cjs --as-of 2026-08-13T20:00:00-07:00`),
  with one Annual Shellfish/Seaweed License for Greta in the cart (the reference cart's state).

| Pair | Reference (source, capture date) | Creelpass page | Score |
| --- | --- | --- | --- |
| landing | https://fishhunt.dfw.wa.gov/ (live, 2026-12-28) | `/` | 0.81 |
| rules_list | https://wdfw.wa.gov/fishing/regulations/emergency-rules (live, 2026-12-28) | `/rules` | 0.82 |
| rule_detail | https://wdfw.wa.gov/fishing/regulations/emergency-rules/marine-area-9-admiralty-inlet-and-marine-area-12-hood-canal-shellfish-beaches-update-2026-12 (live, 2026-12-28) | `/rules/wsr-26-17-062-00x-1-1` | 0.84 |
| stocking | https://wdfw.wa.gov/fishing/reports/stocking/trout-plants (live, 2026-12-28) | `/reports/stocking` | 0.95 |
| creel | https://wdfw.wa.gov/fishing/reports/creel (live, 2026-12-28) | `/reports/creel` | 0.77 |
| waters | https://wdfw.wa.gov/fishing/locations/lowland-lakes (live, 2026-12-28) | `/waters` | 0.87 |
| catalog | WILD signed-out product catalog, "View Available Products" (author's MHTML, 2026-12-12) | `/catalog` | 1.00 |
| account | WILD customer home, the author's own account (MHTML, 2026-12-12, personal fields redacted) | `/account` | 0.65 |
| catalog_in | WILD product catalog signed in (MHTML, 2026-12-12, redacted) | `/catalog?for=m-greta` | 0.95 |
| cart | WILD customer checkout before payment (MHTML, 2026-12-12, redacted; nothing bought) | `/cart` | 0.60 |

The three signed-in captures come from the author's own WILD account with name, address, username, WILD ID and
customer number replaced before measurement; the raw MHTML files stay on the author's machine. The App-only screens
(licenses, card detail and entries, report preview) have no signed-out WDFW page; they are N/A in scoring and shown in
`../gui/`.

Reproduce (from the repository root, with the run above served by the Web Host):

```sh
S=skills/env/skills/gui-layout-compare/scripts
python3 $S/layout_facts.py reference.json --width 1280 --height 900 --shots shots-ref landing=https://fishhunt.dfw.wa.gov/ ... cart=file://<redacted checkout>.mhtml
python3 $S/layout_facts.py candidate.json --width 1280 --height 900 --shots shots-app --first "<access URL>" landing=<host>/ rules_list=<host>/rules ... cart=<host>/cart
python3 $S/layout_compare.py reference.json candidate.json --title "Creelpass and WDFW (WILD and wdfw.wa.gov)" > layout-compare.txt
```

Differences kept on purpose: the agency name, logo and colours are Creelpass's own; the account home shows a
"Simulated account" status; the checkout has no donation panel; the landing page has no username or password fields
because the run has one simulated account.
