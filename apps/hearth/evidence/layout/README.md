# Hearth GUI Layout Comparison Evidence

This directory contains the browser layout measurements, reference/candidate screenshots, and side-by-side comparison report produced using `pale-env:gui-layout-compare`.

## Environment & Versions
- **App:** `hearth` (`1.0.0`, base commit `a6d67ac` with Home Assistant-aligned GUI update in `apps/hearth/gui/src/app.js`)
- **Host:** `runtime/web/server.cjs` (`pale-public-app-examples@1.6.0`, Core API `1.2.0`)
- **Browser:** `Chromium 158.0.8127.88` (Playwright `1.65.3`)
- **Viewport:** `1336 × 950`
- **Settle time:** `1200 ms` (candidate), `4000 ms` (reference SPA)
- **Synthetic run:** `--run layout-eval --profile sandbox`
- **Capture date:** `2026-12-04`

## Reference Sources
- `overview`: `https://demo.home-assistant.io/#/lovelace/home` (Home Assistant Demo)
- `budget`: `https://demo.home-assistant.io/#/energy` (Home Assistant Demo)
- `rooms`, `inventory`, `maintenance`, `residents`: Hearth-specific domain workflows (`N/A` on the generic Home Assistant demo; candidate views are captured in `shots-app/` for visual consistency inspection).

## Commands Run

### 1. Measure reference pages
```sh
python3 skills/env/skills/gui-layout-compare/scripts/layout_facts.py \
  apps/hearth/evidence/layout/reference.json \
  --browser chromium --width 1336 --height 950 --settle-ms 4000 \
  --shots apps/hearth/evidence/layout/shots-ref \
  overview="https://demo.home-assistant.io/#/lovelace/home" \
  budget="https://demo.home-assistant.io/#/energy"
```

### 2. Measure candidate Hearth pages (via `runtime/web/server.cjs`)
```sh
node runtime/web/server.cjs --app hearth --run layout-eval --profile sandbox --port 4319
```
```sh
python3 skills/env/skills/gui-layout-compare/scripts/layout_facts.py \
  apps/hearth/evidence/layout/candidate.json \
  --browser chromium --width 1336 --height 950 \
  --shots apps/hearth/evidence/layout/shots-app \
  --first "http://127.0.0.1:4319/#access=<TOKEN>" \
  --click "rooms=☰" --click "rooms=Rooms & Floor Plan" \
  --click "inventory=☰" --click "inventory=Inventory" \
  --click "maintenance=☰" --click "maintenance=Maintenance" \
  --click "budget=☰" --click "budget=Budget & Purchases" \
  --click "residents=☰" --click "residents=Residents" \
  overview="http://127.0.0.1:4319/" \
  rooms="http://127.0.0.1:4319/" \
  inventory="http://127.0.0.1:4319/" \
  maintenance="http://127.0.0.1:4319/" \
  budget="http://127.0.0.1:4319/" \
  residents="http://127.0.0.1:4319/"
```

### 3. Compare and generate side-by-side report
```sh
python3 skills/env/skills/gui-layout-compare/scripts/layout_compare.py \
  apps/hearth/evidence/layout/reference.json \
  apps/hearth/evidence/layout/candidate.json \
  --title "Hearth vs Home Assistant Demo" \
  --report apps/hearth/evidence/layout/report \
  > apps/hearth/evidence/layout/layout-compare.txt
```

## Notes on Unscored Reference Pages
`layout_facts.py` inspects `document.body.querySelectorAll('*')`. Because `demo.home-assistant.io` renders its UI inside Lit/Polymer Shadow DOM (`<home-assistant>`), the DOM scanner reports `content: null, cards: null, rows: null` on the reference side, so `layout_compare.py` marks those pairs `unscored: the reference shows no content column, card grid or list`.

Opening [report/index.html](report/index.html) from a checkout shows the side-by-side screenshots (`shots-ref/` vs `shots-app/`), where Hearth reproduces Home Assistant's 56px top bar, collapsible left icon rail, centered summary pill chips, Welcome card, and 3-column room sections with 2-column rounded tile cards (`3 × 397 px` measured on `overview`).
