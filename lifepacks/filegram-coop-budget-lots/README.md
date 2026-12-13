# FileGram Co-op Budget & Lot Reconciliation LifePack (`filegram-coop-budget-lots`)

LifePack v1.0 package implementing **PR #353** ([`proposals/task/reconcile-co-op-supplier-quotes-and-lot-disputes.md`](../../proposals/task/reconcile-co-op-supplier-quotes-and-lot-disputes.md)).

- **Author:** Shuai Liu ([@choiszt](https://github.com/choiszt))
- **Persona:** `persona-filegram-priya-sharma-v1` (Priya Sharma, volunteer buyer for synthetic Cedar Lane Food Co-op in Seattle, `America/Los_Angeles`; adapted from FileGram `p11_meticulous_planner` / `t05`)
- **Domains:** `Shopping & groceries` (primary) + `Work & business` (secondary)
- **Apps:** `files` (`1.0.0`), `mail` (`1.3.0`), `notes` (`1.0.0`), `messages` (`1.0.0`)
- **Task:** [`tasks/co-op-budget-lot-reconciliation/`](tasks/co-op-budget-lot-reconciliation/)

## Rebuilding & Local Verification

```bash
# 1. Regenerate deterministic 10-month seed workspace, Tuesday events, and tests/rules.json
node lifepacks/filegram-coop-budget-lots/authoring/build-workspace.cjs

# 2. Verify history date coverage (150-180 distinct dates), asset budget (<= 34), 1:1 versions, and privacy isolation
node lifepacks/filegram-coop-budget-lots/authoring/history-coverage.cjs

# 3. Refresh and verify manifest.json SHA-256 hashes & dependency locks
node scripts/lifepack/manifest.cjs lifepacks/filegram-coop-budget-lots
node scripts/lifepack/manifest.cjs lifepacks/filegram-coop-budget-lots --check

# 4. Build Harbor directories (unhinted, hinted, and isolation probe)
node scripts/lifepack/to-harbor.cjs lifepacks/filegram-coop-budget-lots/tasks/co-op-budget-lot-reconciliation \
  --out .artifacts/lifepack/co-op-budget-lot-reconciliation --force
node scripts/lifepack/to-harbor.cjs lifepacks/filegram-coop-budget-lots/tasks/co-op-budget-lot-reconciliation \
  --out .artifacts/lifepack/co-op-budget-lot-reconciliation-hinted --hinted --force
node scripts/lifepack/to-harbor.cjs lifepacks/filegram-coop-budget-lots/tasks/co-op-budget-lot-reconciliation \
  --out .artifacts/lifepack/co-op-budget-lot-reconciliation-probe --probe --force

# 5. Replay reference, accepted alternative, negative controls, partial controls, and nop locally
node scripts/lifepack/local-run.cjs .artifacts/lifepack/co-op-budget-lot-reconciliation --check
```
