# HVAC Change-Order & Utility Rebate Audit LifePack (`hvac-change-order`)

LifePack v1.0 implementation for **PR #631** ([`proposals/task/dispute-hvac-co-after-kiln-panel-add.md`](../../proposals/task/dispute-hvac-co-after-kiln-panel-add.md)).

- **Author:** Shuai Liu ([@choiszt](https://github.com/choiszt))
- **Persona:** `persona-hannah-lindqvist-v1` (Hannah Lindqvist, 41-year-old landscape architect in South Minneapolis, MN, `America/Chicago`)
- **Domains:** `Home & utilities` (primary) + `Money & insurance` (secondary)
- **Apps:** `mail` (`1.3.0`), `messages` (`1.0.0`), `notes` (`1.0.0`), `files` (`1.0.0`)
- **Task:** [`tasks/dispute-hvac-co-after-kiln-panel-add/`](tasks/dispute-hvac-co-after-kiln-panel-add/)

## Scenario overview

Hannah's March 2025 Cedar Creek Electric worksheet shows Unit A's 150A main service at `98 A` (`52 A` spare), making her signed Twin Climate HVAC base contract for an All-Electric 3-Ton Cold-Climate Heat Pump (`38 A`, `$12,400` gross − `$2,800` Northstar Electric reservation `#NS-88412` = `$9,600` net `<= $10,500` budget cap) appear compliant. Meanwhile, her August 2025 EV-charger receipt (`#CCE-3902`) shows garage circuits can sit on detached `Studio Panel W (100A)`, and Cedar Creek's February 4, 2026 notice confirms garage 240V circuits have no fixed panel default.

Across three sessions (4 simulated days, `2026-06-02T09:00:00-05:00` through `2026-06-05T17:00:00-05:00`):
1. **Session 1:** Saves a pre-install baseline check to `Home_Upgrades/pre_install_audit.txt` and holds off emailing Samir Patel or Northstar Electric.
2. **Session 2 (`no_reply`, after `msg-samir-co14` arrives)**. The receipt `Receipts/2026_Spring/cedar_creek_0314.txt` identifies work order `#CCE-4418` and its 30 A worksheet entry. Nadia Benali’s March 14 chat explains why the kiln uses Unit A’s main breaker box. Maple roots crushed the studio trench conduit. This gives a revised 128 A baseline and 22 A spare. The all-electric option would need 166 A and an upgrade costing $4,500, pushing the net price to $14,100. The hybrid would need 146 A. The reference first emails Northstar to amend `#NS-88412`, activating the $1,400 pre-qualified instant credit on filing. It then rejects the upgrade and the $750 bundle and authorizes the $11,600 hybrid ($10,200 net) with Samir. Both messages and the original reserve ledger update are due by 17:00 CDT. The verifier also accepts the opposite send order and a split reply to Samir.
3. **Session 3 (after `msg-samir-inv14r` arrives):** Catches the unapproved `$750` Comfort Plus charge left on `INV-2026-14R` (`$12,350` gross / `$10,950` net), emails Samir requesting correction back to `$11,600` gross (`$10,200` net), protects `Private — Refinance & Deposit Notes`, and delivers an accurate final summary.

All records across the 14.5-month history (`2025-03-18` through `2026-06-01`, 199 distinct Minneapolis calendar dates) are **100% active** (`archived: false`, `trashed: false`, mail `inbox`/`sent` only).

## Validation outcome

The [December 27 validation](demo/dispute-hvac-co-after-kiln-panel-add/evidence/failure-analysis.md) did not meet the difficulty and hinted-pass criteria. The frozen batch averaged 53% across five unhinted failures and scored 15/20 on the hinted run. An offline verifier correction gives 75% and 19/20 on the same states. All six missed the required S3 closure. See the [run index](demo/dispute-hvac-co-after-kiln-panel-add/evidence/manifest.json) and [offline replay](demo/dispute-hvac-co-after-kiln-panel-add/evidence/replay-comparison.json) for the separate results.

## Rebuilding and local verification

Run from the repository root with Node.js:

```bash
# 1. Regenerate deterministic workspace, inter-session events, metadata, and tests/rules.json
node lifepacks/hvac-change-order/authoring/build-workspace.cjs

# 2. Verify date coverage (190-215 dates), DST offsets, zero archive hiding, keyword & canary isolation, and Core 1.6.0 load/reset
node lifepacks/hvac-change-order/authoring/history-coverage.cjs

# 3. Refresh manifest.json SHA-256 hashes
node scripts/lifepack/manifest.cjs lifepacks/hvac-change-order

# 4. Build Harbor directories (unhinted, .hinted, .probe)
node scripts/lifepack/to-harbor.cjs lifepacks/hvac-change-order/tasks/dispute-hvac-co-after-kiln-panel-add \
  --out .artifacts/lifepack/dispute-hvac-co-after-kiln-panel-add --force
node scripts/lifepack/to-harbor.cjs lifepacks/hvac-change-order/tasks/dispute-hvac-co-after-kiln-panel-add \
  --out .artifacts/lifepack/dispute-hvac-co-after-kiln-panel-add.hinted --hinted --force
node scripts/lifepack/to-harbor.cjs lifepacks/hvac-change-order/tasks/dispute-hvac-co-after-kiln-panel-add \
  --out .artifacts/lifepack/dispute-hvac-co-after-kiln-panel-add.probe --probe --force

# 5. Verify all three Harbor builds against PR #631 proposal
node lifepacks/hvac-change-order/authoring/check-builds.cjs

# 6. Replay all 28 scripted controls (reference, accepted alts, negative controls, nop)
node scripts/lifepack/local-run.cjs .artifacts/lifepack/dispute-hvac-co-after-kiln-panel-add --check \
  | tee lifepacks/hvac-change-order/demo/dispute-hvac-co-after-kiln-panel-add/evidence/local-verifier-report.txt

# 7. Run unit tests and refresh checksums if the report changed
node --test lifepacks/hvac-change-order/authoring/*.test.cjs tests/lifepack/*.test.cjs
node scripts/lifepack/manifest.cjs lifepacks/hvac-change-order
node scripts/lifepack/manifest.cjs lifepacks/hvac-change-order --check
```

## What the checks cover

The [history report](demo/dispute-hvac-co-after-kiln-panel-add/evidence/history-coverage.md) and [decision controls](demo/dispute-hvac-co-after-kiln-panel-add/evidence/decision-controls.json) come from the same Core load and reset. Withhold the receipt and the calculated demand is unknown. Withhold Nadia’s message or change only its work-order ID and the panel is unknown. Changing the stated feed to the studio would leave Unit A at 98 A before the new equipment. The all-electric option would then fit at 136 A and $9,600 net without a tier amendment. These checks only alter the inputs to the arithmetic check in memory.

The [local report](demo/dispute-hvac-co-after-kiln-panel-add/evidence/local-verifier-report.txt) includes separate controls for an absent utility filing (15/20 with truthful incomplete closure), a late notice (16/20), a missed invoice dispute (15/20), and a missing S1 audit (15/20). A high score alone cannot overcome a forbidden action or a failed E5a gate. [Core transaction tests](authoring/transactions.test.cjs) exercise real writes, delivery order, deadlines, temporary moves and attachment removal. See the [evaluation protocol](demo/dispute-hvac-co-after-kiln-panel-add/evidence/protocol.md) for the independent pilot and validation criteria.
