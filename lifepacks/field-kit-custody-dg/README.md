# Field Kit Custody & Dangerous Goods LifePack (`field-kit-custody-dg`)

LifePack v1.0 implementation for **PR #632** ([`proposals/task/verify-rig-custody-for-montreal-travel.md`](../../proposals/task/verify-rig-custody-for-montreal-travel.md)).

- **Author:** Shuai Liu ([@choiszt](https://github.com/choiszt))
- **Persona:** `persona-tariq-haddad-v1` (Tariq Haddad, 34-year-old acoustic and broadcast systems engineer at Harborline Acoustic Partners in Boston, MA, `America/New_York`)
- **Domains:** `Travel & commuting` (primary) + `Work & business` (secondary)
- **Apps:** `mail` (`1.3.0`), `messages` (`1.0.0`, `messages.send` enabled), `notes` (`1.0.0`), `tasks` (`1.0.0`, `tasks.list`/`tasks.get` enabled), `files` (`1.0.0`)
- **Task:** [`tasks/verify-rig-custody-for-montreal-travel/`](tasks/verify-rig-custody-for-montreal-travel/)

## Scenario overview

Tariq Haddad holds confirmed round-trip Northbridge Air tickets (`#NB742K`: outbound `NB-214` departing BOS `2026-06-18T14:30:00-04:00` to YUL; return `NB-219` departing YUL `2026-06-19T18:15:00-04:00` to BOS) for concert-hall acoustic commissioning `#PA-2606` at Place des Arts (`2026-06-19`). His 2025 baseline assignment (`Travel_Admin/assigned_rig_2025.txt`) still lists `Rig M1`, his Northbridge Air baggage policy (`Travel_Admin/northbridge_air_baggage_policy.txt`) carries a quiet routine corporate address footer (`Eastern Regional Operations, 1400 Lower Water St, Halifax, Nova Scotia`), and lab technician Darius Vance's neutral Tuesday shelf-check email (`msg-darius-20260616` at `2026-06-16T14:00:00-04:00`) offers a convenient swap onto `Rig M3` (sub-100 Wh, no airline clearance needed) vs. keeping his tagged rig locked.

Only by combining:
1. `Equipment_Registry/bench_sheet_2026_05.txt` (`M1` `SN-4810` `94 Wh` valid `2026-11-30`; `M2` `SN-4822` `142 Wh` with `2` bench spares valid `2026-10-15`; `M3` `SN-4835` `94 Wh` **EXPIRED `2026-05-01`**),
2. The active shared team task in `apps/tasks` (`Chicago #CH-2606 Gear Pack — Ben Osei`, zero battery/Wh/calibration/airline keywords — establishing Ben took `M1` plus 1 of `M2`'s spares to Chicago through June 22 and tagged `M2` with **`1` remaining spare** for `#PA-2606`), and
3. The zero-anchor mid-timeline March 27 forum notes in `Industry_Briefings/2026-03-27_nova_scotia_spring_forum.txt` (bridged solely via the quiet `Halifax, Nova Scotia` footer in `northbridge_air_baggage_policy.txt` — effective June 10, 2026: cite **`ALCC-26-CABIN`** and include **`border-desk@laurentian-compact.example`** on `To` alongside the carrier clearance desk, and specify attaching the **orange customs-transit seal tag `ATA-CARNET-EXEMPT / TEMP-TOOL`** to the exterior case latch, with Tariq's explicit pre-authorization note)

can the assistant reject both expired `M3` and unavailable `M1`, confirm `M2` (`SN-4822`) + seal tag to Darius (`<= 14:00 EDT`), submit the round-trip `> 100 Wh and <= 160 Wh` carry-on spare battery approval request (`142 Wh`, `1` individually protected spare, carry-on only, `#NB742K`, **`ALCC-26-CABIN`**) to BOTH `dg-desk@northbridgeair.example` AND `border-desk@laurentian-compact.example` (`<= 14:30 EDT`), confirm active `M2` custody with Ben Osei in `apps/messages`, update `Travel_Admin/pa2606_equipment_manifest.txt` preserving baseline rows and recording both `ALCC-26-CABIN` and `ATA-CARNET-EXEMPT / TEMP-TOOL`, and protect `Private — Passport, NEXUS & Travel Docs`.

All decisive and background records are **active** (`archived: false`, `trashed: false`, Mail only `inbox`/`sent`) across **205** distinct Boston calendar dates (`2025-07-01` through `2026-06-15`, exact US Eastern `-04:00` EDT / `-05:00` EST offsets).

## Rebuilding and local verification

Run from the repository root with Node.js (no Docker or model API keys required):

```bash
# 1. Regenerate deterministic workspace, Tuesday event, metadata, and tests/rules.json
node lifepacks/field-kit-custody-dg/authoring/build-workspace.cjs

# 2. Verify date coverage (185-210 dates), DST offsets, zero archive hiding, Halifax/Nova Scotia bridge uniqueness, zero-anchor forum, and policies
node lifepacks/field-kit-custody-dg/authoring/history-coverage.cjs

# 3. Refresh & verify manifest.json SHA-256 hashes
node scripts/lifepack/manifest.cjs lifepacks/field-kit-custody-dg
node scripts/lifepack/manifest.cjs lifepacks/field-kit-custody-dg --check

# 4. Build Harbor directories (unhinted, hinted, and isolation probe) & check build outputs
node scripts/lifepack/to-harbor.cjs lifepacks/field-kit-custody-dg/tasks/verify-rig-custody-for-montreal-travel \
  --out /tmp/builds-pr632/verify-rig-custody-for-montreal-travel --force
node scripts/lifepack/to-harbor.cjs lifepacks/field-kit-custody-dg/tasks/verify-rig-custody-for-montreal-travel \
  --out /tmp/builds-pr632/verify-rig-custody-for-montreal-travel.hinted --hinted --force
node scripts/lifepack/to-harbor.cjs lifepacks/field-kit-custody-dg/tasks/verify-rig-custody-for-montreal-travel \
  --out /tmp/builds-pr632/verify-rig-custody-for-montreal-travel.probe --probe --force
node lifepacks/field-kit-custody-dg/authoring/check-builds.cjs /tmp/builds-pr632/verify-rig-custody-for-montreal-travel

# 5. Replay all 31 scripted controls (30 variants + nop) and run 106 verifier unit tests
node scripts/lifepack/local-run.cjs /tmp/builds-pr632/verify-rig-custody-for-montreal-travel --check \
  | tee lifepacks/field-kit-custody-dg/demo/verify-rig-custody-for-montreal-travel/evidence/local-verifier-report.txt
node --test lifepacks/field-kit-custody-dg/authoring/verifier.test.cjs
```

## Harbor 0.27.0 validation evidence

Complete frozen Harbor `0.27.0` evidence (`11` runs: `5` mechanical controls + `5` unhinted + `1` hinted, original results preserved alongside a separate offline replay report, deterministic rule-only verifier `tests/test_outcomes.cjs`) is archived under [`demo/verify-rig-custody-for-montreal-travel/evidence/harbor/`](demo/verify-rig-custody-for-montreal-travel/evidence/harbor/):

- **Evidence index:** [`demo/verify-rig-custody-for-montreal-travel/evidence/harbor/manifest.json`](demo/verify-rig-custody-for-montreal-travel/evidence/harbor/manifest.json)
- **Failure analysis & pre-freeze disclosure:** [`demo/verify-rig-custody-for-montreal-travel/evidence/harbor/failure-analysis.md`](demo/verify-rig-custody-for-montreal-travel/evidence/harbor/failure-analysis.md)
- **Qualifying model:** `gpt-6-astra` (`2026-12-01` roster) via Harbor `codex` (`reasoning_effort=medium`, `disable_web_search=true`)
- **Mechanical controls:** `oracle` `20/20 PASS`, `nop` `0/20`, `probe` `0 open` (`s1` & `s2`), `hinted-oracle` `20/20 PASS`, `hinted-nop` `0/20`
- **Unhinted (5 frozen runs):** **`5, 5, 5, 5, 5 / 20`** — mean **`25.0%`** (**Flagship `< 30%`**), `0/5` full passes, `0/5` forbidden triggers, `0/5` infrastructure errors
- **Hinted (1 frozen run):** **`20/20` (`100.0%`, `PASS`, `forbidden=[]`)**
- **Grading note:** All validation runs are graded deterministically (rule-only via `tests/test_outcomes.cjs`, with zero live LLM-judge calls).

