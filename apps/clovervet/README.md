# CloverVet (`apps/clovervet`)

CloverVet is a standalone, resettable synthetic PALE Environment package for multi-pet veterinary care, Fear-Free and cat-only clinic appointment booking, boarding and interstate travel health clearances, and prescription refill safety checks.

## Local setup & verification

Requires Node.js >= 18 and no external runtime services or paid APIs.

```bash
# 1. Standalone unit tests, local event example, and 24-month coverage audit
cd apps/clovervet
npm test
npm run example
npm run coverage

# 2. Official PALE runtime verification (from repo root)
cd ../..
npm run app:verify -- --app apps/clovervet

# 3. Real MCP, 3x Mail publishers & 4-view Web Host integration test
node apps/clovervet/examples/mail-integration.cjs

# 4. Launch the 4-view Pet-Owner Web GUI directly via PALE shared Web Host
cd apps/clovervet
npm run web
```

When launching via `node runtime/web/server.cjs --app clovervet --registry <registry.json> --profile sandbox` with a custom registry, ensure the registry's `initial_time` matches `fixtures/clock.json` (`2026-11-18T12:00:00+00:00`).

## Implementation notes & Infra review items

- **`ASSET_MISSING` & Infra registration boundary:** `assetWarning` in `src/operations.cjs` reads through `ctx.assets.read()` and flags `ASSET_MISSING` only on `err.code === 'unavailable'` (declared asset, missing bytes). `not_available` returns `null` so ready cards (`pet-mochi`, `pet-biscuit`) do not false-positive prior to Infra registration. Enabling platform-level asset access requires an Infra-reviewed `runtime/registrations/clovervet.json` mapping `{"clinic_record": "clovervet.pet.get"}` alongside the `apps.registry.json` entry.
- **4-view Pet-Owner Web GUI:** Styled via constructable `CSSStyleSheet` (`document.adoptedStyleSheets`, CSP `style-src 'self'` compliant) with a top-navigation veterinary & pet-travel portal header, centered single-column pet chart and 3-across clearance/vaccine/lab cards, human-readable names/dates/badges, bundled pet vaccination card PNGs rendered via CSP-compliant `blob:` URLs, inactive-pet toggle (`Transferred`, `Deceased`), and `Draft` clearance support.
- **Full-window 24-month dataset:** `fixtures/full-window.json` (manifest `contribution/dataset.full-window.json`) covers all 24 months (`2025-01` through `2026-12`, `0` empty months); run `npm run coverage` for the reproducible UTC monthly/source audit and explicit 2027 expiry exclusion list.
- **Visual comparison & layout evidence:** See [`evidence/README.md`](evidence/README.md) and [`evidence/layout/README.md`](evidence/layout/README.md) — measured via `pale-env:gui-layout-compare`: [layout 0.71 -> pass](evidence/layout/report/index.html) (open from a local checkout).
