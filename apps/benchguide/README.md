# BenchGuide (PALE Environment Track App)

Multimodal lab-testing publication, constraint-aware weighted product recommender, and revision-tracking buying guide built for PALE Core `1.2.0` (`runtime 1.6.0`, interactive Web GUI via `runtime/web/server.cjs` + `pale.web` v1, zero external dependencies, MIT License). See [evidence/README.md](evidence/README.md) for side-by-side GUI comparisons and workflow verification.

## Package Highlights

- **30 consumer products** across 4 categories (`air_purifier`, `cordless_vacuum`, `anc_headphones`, `coffee_grinder`) in `fixtures/minimal.json` + **2nd household weight-profile seed** (`fixtures/seed-value.json`), plus a **majority-real 24-month evaluation catalog** (`fixtures/eval-2025-2026.json` — **`85.7%` real+mixed in products (`132/154`), `79.3%` real+mixed by record count, `74.6%` by dated events**; see [evidence/coverage.md](evidence/coverage.md) and [evidence/data/real-data-report.html](evidence/data/real-data-report.html)) combining **132 real consumer hardware products & 147 real dated review revisions** (RTINGS, HouseFresh, The Coffee Chronicler, Wikimedia Commons across all 24/24 months `2025-01`–`2026-12`, including **22 visually verified CC-licensed Wikimedia Commons photos** across `assets/` and `gui/photos/` and **9 air purifiers with verified multi-speed HouseFresh 1 m SPL acoustic measurements**) with the 22 controlled synthetic evaluation fixtures and private user shortlist/profile:
  - **8 real sourced consumer products** (`purifier-levoit-core-300`, `purifier-xiaomi-2s`, `purifier-rowenta-intense`, `vac-dyson-v8`, `vac-dyson-v10-absolute`, `hp-apple-airpods-max`, `hp-bose-qc35-ii`, `grinder-baratza-encore`) with real Wikimedia Commons photographs (`CC0` / `CC BY 2.0` / `CC BY-SA 2.0` / `CC BY-SA 4.0`), verifiable manufacturer specifications, and published independent 1 m SPL noise measurements where available (`Not available` otherwise).
  - **22 synthetic evaluation products** (including the deterministic `visual-blind-a` / `visual-blind-b` matched pair) preserved for controlled PALE scoring, revision, and visual-cue evaluations.
- **38 local verified media assets** (`assets/`: 8 real product JPEGs + 30 Noise Profile / measurement PNGs, SHA-256 cataloged in `contribution/assets.catalog.json`, strictly within the `64-asset / 1 MiB` budget).
- **Evaluation-only visual cue sheet** (`fixtures/visual-cues.eval.json`) recording chart types, curve values, threshold compliance, and visual traps — never exposed to Agent-facing tools.
- **10 MCP tools** (6 read-only, 4 versioned writes) + **2 Infra events** (`benchguide.review.revise`, `benchguide.catalog.publish`).
- **MCP Resources image delivery:** Agents list and inspect media assets via `resources/list` and `resources/read` on `pale://<run>/benchguide/assets/<asset_id>` (backed by `runtime/registrations/benchguide.json`). `benchguide.review.get` returns both `asset_ids` and resolved `resource_uris`. `benchguide.asset.read` is additionally exposed for deterministic JSON/SHA-256 verification via `ctx.assets.read`.

## Data & Media Provenance

Customer-facing UI pages render concise product-guide labels (`Published test`, `Manufacturer spec`, `Not available`) plus small license credits only where a real photograph is attached. Complete provenance is recorded below and in [contribution/dataset.json](contribution/dataset.json).

### Published Measurements & Manufacturer Specs (Featured Compare Pair)

| Product | Measurement / Spec | Value | Source Type | Method & Source |
| --- | --- | --- | --- | --- |
| Levoit Core 300 (`purifier-levoit-core-300`) | Noise — Speed 1 / 2 / 3 (High) | `37.1` / `40.5` / `50.2 dBA` | `published_measurement` | SPL meter at 1 m (~35 dBA ambient floor) — [HouseFresh Review](https://housefresh.com/levoit-core-300-review/) |
| Levoit Core 300 (`purifier-levoit-core-300`) | Rated Noise / CADR / Coverage | `24–50 dB` · `141 CFM (240 m³/h)` · `219 sq ft (4.8 ACH)` · `45 W` · `3.4 kg` | `manufacturer_spec` | Official datasheet — [Levoit Core 300](https://levoit.com/products/core300-p-air-purifier) |
| Xiaomi Mi Air Purifier 2S (`purifier-xiaomi-2s`) | Independent 1 m SPL Noise | `Not available` | `not_available` | No comparable independent 1 m SPL test sourced |
| Xiaomi Mi Air Purifier 2S (`purifier-xiaomi-2s`) | Rated Noise / CADR / Coverage | `31–66 dB(A)` · `310 m³/h (~182 CFM)` · `21–37 m²` · `29 W` · `4.5 kg` | `manufacturer_spec` | Official datasheet — [Xiaomi Mi Air Purifier 2S Specs](https://www.mi.com/global/product/mi-air-purifier-2s/specs) |

### Licensed Product Photographs (Wikimedia Commons)

| Product ID | Model | Author / Credit | License | Source |
| --- | --- | --- | --- | --- |
| `purifier-levoit-core-300` | Levoit Core 300 | Home Air Quality Guides | CC BY-SA 2.0 | https://commons.wikimedia.org/wiki/File:Levoit_Core_300_Air_Purifier.jpg |
| `purifier-xiaomi-2s` | Xiaomi Mi Air Purifier 2S | GEEK KAZU | CC BY 2.0 | https://commons.wikimedia.org/wiki/File:Xiaomi_Smart_Air_Purifier_2S.jpg |
| `purifier-rowenta-intense` | Rowenta Intense Pure Air | Morn | CC0 | https://commons.wikimedia.org/wiki/File:Rowenta_Intense_Pure_Air_air_purifier.jpg |
| `vac-dyson-v8` | Dyson V8 | Your Best Digs | CC BY 2.0 | https://commons.wikimedia.org/wiki/File:Dyson_V8_handstick_vacuum.jpg |
| `vac-dyson-v10-absolute` | Dyson Cyclone V10 Absolute | MattClayt | CC BY-SA 4.0 | https://commons.wikimedia.org/wiki/File:Dyson_V10_Absolute.jpg |
| `hp-apple-airpods-max` | Apple AirPods Max | SimonWaldherr | CC BY-SA 4.0 | https://commons.wikimedia.org/wiki/File:Apple_AirPods_Max_Space_Grey.jpg |
| `hp-bose-qc35-ii` | Bose QuietComfort 35 II | Carsonjp21 | CC BY-SA 4.0 | https://commons.wikimedia.org/wiki/File:Bose_QuietComfort_35_II_Headphones.jpg |
| `grinder-baratza-encore` | Baratza Encore | massage-techniques | CC BY-SA 2.0 | https://commons.wikimedia.org/wiki/File:Baratza_Encore_conical_burr_coffee_grinder.jpg |

> **Separation of synthetic evaluation records:** The remaining 22 catalog entries (including `visual-blind-a` and `visual-blind-b`) are authored synthetic evaluation records with generated Matplotlib charts for deterministic weighted-scoring and visual-cue testing. They carry no product photographs and omit photo-provenance panels in the UI.

## Key Behavioral Guarantees

1. **Deterministic weighted scoring (`benchguide.catalog.search`, `benchguide.compare.matrix`):** Computes `weighted_score = round2((m.noise_score * w.noise_score + m.performance_score * w.performance_score + m.reliability_score * w.reliability_score + m.value_score * w.value_score) / sum(w))` strictly from structured metrics (never hidden visual cues), breaking ties by lexicographical ascending `product_id`.
2. **Immutable versioned revisions (`benchguide.review.revise`):** Appends dated revisions while preserving prior `revisions[]` entries, updates `pick_status`, `updated_at`, optional `metric_updates`, and optional `add_asset_id` (keeping `review.get` `asset_ids`/`resource_uris` and `plugin.assetReferences` in sync), and rejects unknown `product_id`, duplicate `revision_id`, unknown metric fields, or backwards timestamps atomically as `invalid_event`.
3. **Atomic user-state writes & idempotency:** `profile.set_weights` normalizes positive weight vectors and rejects zero-sum vectors with zero state mutation; `shortlist.save` is idempotent on `product_id` and takes the SKU off the dismissed list if present; `shortlist.dismiss` removes the SKU from `shortlist` if present and records the dismissal reason. A product is therefore never in both lists. Notes and reasons are stored without surrounding spaces, and a reason of only spaces is rejected as `invalid_arguments`.

## Local Setup & Verification

Requires Node.js 18+ (no `npm install` needed).

```bash
# Standalone App-only checks (inside apps/benchguide)
cd apps/benchguide
npm test
npm run example
node scripts/coverage-report.cjs
node scripts/verify-eval-runtime-mcp.cjs

# Start interactive Web GUI via PALE Business Web Host (from repo root)
node runtime/web/server.cjs --app benchguide --registry apps/benchguide/benchguide.registry.json --run benchguide-demo --profile sandbox

# Web GUI click-through in headless Chrome on the evaluation data (from repo root; writes evidence/gui-clickthrough.json)
node apps/benchguide/scripts/gui-clickthrough.cjs

# Full PALE public runtime verification (from repo root)
npm run app:verify -- --app apps/benchguide --output .artifacts/benchguide.json

# Direct MCP stdio launch (Infra / Agent)
node apps/benchguide/service.cjs --role infra --run demo
node apps/benchguide/service.cjs --role agent --run demo
```

## Workflow-to-Test Mapping

| Proposal workflow / acceptance check | Covered in |
| --- | --- |
| Example 1: Bedroom air purifiers `<= 58 dB` weighted re-rank (`purifier-pureleaf-s1` above louder Top Pick `purifier-clearair-x9`) + MCP `resource_uris` | `tests/business.test.cjs` test 1 |
| `benchguide.asset.read` verified PNG magic header & cross-product access rejection | `tests/business.test.cjs` test 2 |
| `benchguide.compare.matrix` side-by-side comparison & weighted winner | `tests/business.test.cjs` test 3 |
| Example 2: `benchguide.review.revise` downgrades `vac-aeroglide-s4` preserving `rev_1` + `rev_2` + atomic invalid-event controls | `tests/business.test.cjs` test 4, `examples/run.cjs` |
| `benchguide.review.revise` `add_asset_id` URI/ref sync & `benchguide.catalog.publish` duplicate rejection | `tests/business.test.cjs` test 5 |
| Example 3: `multipoint_bluetooth` filter, idempotent `shortlist.save`, `shortlist.dismiss` removal & `exclude_dismissed` | `tests/business.test.cjs` test 6 |
| `profile.set_weights` normalization & zero-sum atomic rejection | `tests/business.test.cjs` test 7 |
| A product is never both shortlisted and dismissed; blank reasons, notes and required features | `tests/business.test.cjs` tests 12 & 13 |
| Review revision and catalog publication as shown on the pages, household limits, search, filters, stale dialogs | `scripts/gui-clickthrough.cjs` (needs Chrome; result in `evidence/gui-clickthrough.json`) |
| 2nd household weight-profile seed (`seed-value.json`) & evaluation visual-cues manifest (`visual-cues.eval.json`) | `tests/business.test.cjs` tests 8 & 9 |
| Core MCP `resources/list` + `resources/read`, `env.load_seed`, `env.apply_event`, `env.advance_time`, `env.reset`, idempotency | `npm run app:verify` |

## Scope & Limitations

- Synthetic lab-testing publication only; no checkout, live e-commerce prices, crowd reviews, or external network access.
- Interactive Web GUI (`gui/index.html`, `gui/src/app.js`, `contribution/gui.json`) mounted on PALE's public Business Web Host (`runtime/web/server.cjs`); standalone on Core `runtime 1.6.0` (optional Mail export deferred post-v1). See [evidence/README.md](evidence/README.md).
- Local asset bundle budget: at most 64 assets / 1 MiB decoded bytes.
