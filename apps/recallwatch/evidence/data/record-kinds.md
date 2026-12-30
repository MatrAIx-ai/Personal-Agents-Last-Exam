# Record kinds: RecallWatch, mirroring U.S. CPSC Recalls (cpsc.gov)

Collected: 2026-12-13. Seed: `fixtures/full-window.json`.
Window: 2025-01-01 to 2026-12-31. Counting timezone: UTC.

| Record kind | Public? | Time-sensitive? | Source IDs / URLs | Collected locally | In the seed | Real / mixed / filled / synthetic | Reason if synthetic |
| --- | --- | --- | --- | ---: | ---: | --- | --- |
| recalls | yes | no | `cpsc-official-api` (`https://www.saferproducts.gov/RestWebServices/Recall`) | 978 | 377 | 0 / 357 / 0 / 20 | 357 CPSC notices are labeled `mixed` because official CPSC notice facts and photos are verbatim while RecallWatch portal workflow fields (`proof_required`, `remedy_deadline_at`, `remedy_types`, `severity`, `category`) are simulated, and 20 synthetic notices support deterministic household lot-matching and claim tests. |
| inventory | no | no | | | 76 | 0 / 0 / 0 / 76 | Private household inventory owned by the synthetic account. |
| watchlists | no | no | | | 6 | 0 / 0 / 0 / 6 | Private household alert watchlists owned by the synthetic account. |
| claims | no | no | | | 32 | 0 / 0 / 0 / 32 | Private household remedy claims, proof references, and simulated decisions owned by the synthetic account. |

## Local collection and selection rule

- Local raw archive (kept outside the repository): `cpsc_recalls_2025_2026.json` (`978` public U.S. CPSC recall notices spanning `2025-01` through `2026-12`, `3 MB`, collected `2026-12-13T23:26:00+00:00`, public domain under 17 U.S.C. 105).
- Selection rule: 14 real CPSC notices per month across `2025-01` through `2026-10` and `2026-12`, plus all 35 real CPSC notices in the scenario anchor month `2026-11`, giving 357 real CPSC notices across all 24 months (`94.7%` of all 377 recalls). All 357 CPSC notices include their official public-domain CPSC product photographs (56 bundled as standalone JPEG files under `assets/cpsc/` within the 64-asset runtime cap, and all 357 available offline via `gui/src/app.js`). Synthetic scenario notices without an agency photo render the neutral `No Official Photo` fallback.
- Official facts vs. simulated fields: Every CPSC record preserves verbatim `brand`, `product_name`, `hazard`, `summary`, `announcement_id`, `published_at`, `source_url`, `source_credit`, `upc`, and official product photo. Portal filing fields (`proof_required`, `remedy_deadline_at`, `remedy_types`) are clearly separated in the GUI under a dedicated Scenario Policy notice box.

## Automated checker report

- Manifest: [real-data.json](real-data.json)
- Per-record labels: [labels.json](labels.json)
- Exact-head report: [real-data-report.md](real-data-report.md) and [real-data-report.html](real-data-report.html)
- Drawn side-by-side examples: [CPSC-25473.png](examples/CPSC-25473.png), [CPSC-25472.png](examples/CPSC-25472.png), [CPSC-25433.png](examples/CPSC-25433.png)
