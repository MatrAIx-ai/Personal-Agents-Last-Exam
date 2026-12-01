# LoopVault GUI & Verification Evidence Index

> **Runtime:** PALE `1.6.0` (`core_api_version: 1.2.0`, `runtime/web/server.cjs`, `pale.web` v1)  
> **Synthetic run / account:** `gui-verify-loopvault` / `loopvault-maya` (`person-maya`)  
> **Browser & viewports:** Chromium `156.0.8078.4` · Desktop `1280×900` and Mobile `390×844`  
> **Reference product:** **n8n** public automation workflow gallery and workflow version history / execution docs (captured `2026-11-30T03:21Z`, zero personal data)  
> **Note:** Review evidence files in `evidence/` are separate from runtime assets and are excluded from the `64-asset / 1 MiB` App media bundle budget.

---

## 1. Side-by-Side Reference vs. Implemented GUI Comparison

| Workflow / State | Reference Product (n8n · `1280×900` · `2026-11-30`) | LoopVault Implemented GUI (`1280×900` / `390×844`) | Functional Parity & Intentional Differences |
| --- | --- | --- | --- |
| **1. Automation / Skill Discovery & Overview** | ![n8n Workflow Discovery](gui/ref-n8n-workflows.png)<br>Source: [n8n.io/workflows/](https://n8n.io/workflows/) | ![LoopVault Skills Discovery & Telemetry](gui/01-skills-discovery-and-detail.png) | **Parity:** Searchable skill catalog, filterable status views (`All skills`, `Needs attention`, `Compliant`, `Auto-run`, `Open alerts`), active production vs. candidate version badges, and inline diagnostic telemetry charts.<br>**Intentional differences:** Personal AI-skill evaluation and anti-Goodhart governance focus; no visual node-graph editor or live OAuth credentials. |
| **2. Version History, Policy Hard-Gate & Rollback** | ![n8n Change History Docs](gui/ref-n8n-history.png)<br>Source: [docs.n8n.io/workflows/history/](https://docs.n8n.io/workflows/history/) | ![LoopVault Policy Check & Promote Denied](gui/02-policy-check-and-promote-denied.png) | **Parity:** Immutable append-only version list with parent lineage diffs, deterministic policy checks (`goodhart_overfit`, `budget_exceeded`, `unauthorized_write_scope`, `holdout_below_threshold`), visible atomic rejection on non-compliant promote, and approval/rejection escalation. |
| **3. Execution Regression Alerts & Remediation** | ![n8n Workflow Executions Docs](gui/ref-n8n-executions.png)<br>Source: [docs.n8n.io/workflows/executions/single-workflow-executions/](https://docs.n8n.io/workflows/executions/single-workflow-executions/) | ![LoopVault Rollback v5 to v3 & Alert Ack](gui/04-rollback-v5-to-v3-and-ack.png) | **Parity:** Surfaces production regression alerts per skill, supports ancestor rollback along `parent_id` lineage (`v5 → v3` preserving immutable `v4`/`v5`), and records alert acknowledgment with resolution notes. |

---

## 2. Ordered Core Workflow Sequences (Entry → Action → Error / Confirmation → Persisted Result)

1. **Skill discovery, policy summary & inline telemetry charts** ([01-skills-discovery-and-detail.png](gui/01-skills-discovery-and-detail.png)):
   - Host opens fixed Agent MCP session (`tools/list` exposes only business tools; zero `env.*` tools).
   - All 6 skills load (`loopvault.skills.list`), standing policy thresholds appear in sidebar footer and **Workspace policy** modal (`loopvault.policy.get`), and all 3 diagnostic PNG charts for `Inbox Triage Classifier` render inline via authorized `loopvault.asset.read` (`blob:` URLs) with **Enlarge chart** and **Download PNG**.
2. **Policy check & atomic hard-gate denial on non-compliant promotion** ([02-policy-check-and-promote-denied.png](gui/02-policy-check-and-promote-denied.png)):
   - On `Inbox Triage Classifier` `v4` (`96%` dev vs. `64%` holdout, `$36/mo`), click **Check policy** → renders `BLOCKED` with `Goodhart Overfit`, `Holdout Below Threshold`, and `Budget Exceeded`.
   - Click **Promote** → submit → backend rejects atomically with `policy_violation`, displaying `[role=alert][data-code=policy_violation]`; Infra `env.snapshot` confirms `production_version_id` remains `v3`.
3. **Rejection with XSS escaping & human approval reload persistence** ([03-approval-persisted-after-reload.png](gui/03-approval-persisted-after-reload.png)):
   - Mark `v4` `rejected_regression` with untrusted `<img src=x onerror="window.lvXss=true">` → rendered as plain text (`window.lvXss` remains falsy).
   - Switch to `Daily Expense Categorizer` `v2` (`bank.transfer`, `$48/mo`) → click **Request approval** → submit → reload browser (`page.reload()`) → `Pending approval` badge and note remain persisted.
4. **External regression alert event, multi-hop ancestor rollback (`v5 → v3`) & alert ack** ([04-rollback-v5-to-v3-and-ack.png](gui/04-rollback-v5-to-v3-and-ack.png)):
   - Apply external Infra `env.apply_event` (`examples/scenario.json`: `loopvault.run.regression_alert` `alrt-009` on `skill-morning-brief` `v5`) → click **Refresh** → open alert card appears immediately.
   - Click **Rollback for alert** → select compliant ancestor `v3` (skipping broken `v4`) → submit → production moves `v5 → v3` while keeping all 5 immutable versions intact; click **Acknowledge alert** → alert updates to `ACKNOWLEDGED` and verified in MCP `env.snapshot`.
5. **Candidate creation & deterministic evaluation run** ([05-create-candidate-and-eval.png](gui/05-create-candidate-and-eval.png)):
   - Click **New candidate** → create `v6` from `v3` → click **Run eval** → commits deterministic report (`rep-morning-brief-v6-*`) and displays dev/holdout/recall metrics inline.
6. **Security boundary & responsive mobile layout** ([06-mobile-390x844.png](gui/06-mobile-390x844.png)):
   - Direct `POST /api/call` for `env.snapshot` from authenticated business session returns HTTP `403`.
   - Launching Host with `--profile scenario` hides all unauthorized write controls (`New candidate`, `Promote`, `Rollback production`).
   - Narrow viewport `390×844` renders cleanly with `documentElement.scrollWidth <= window.innerWidth` (zero horizontal overflow) and zero uncaught JS/CSP errors.

---

## 3. Reproduce Locally

```bash
# 1. Start the interactive Web GUI on PALE's public Business Web Host (from repo root)
node runtime/web/server.cjs --app loopvault --registry /path/to/local-registry.json --run web-demo --profile sandbox

# 2. Run standalone business tests, Web Host boundary/controller tests, and full runtime verification
cd apps/loopvault
npm test
npm run example
PALE_RUNTIME_ROOT=../../runtime npm run test:gui

# 3. Full PALE public runtime verification (from repo root)
npm run app:verify -- --app apps/loopvault --output .artifacts/loopvault.json
```

---

## 4. Delivery Evidence Index

| Workflow / requirement | Scope and pinned versions | Reference screenshots | Implemented sequence / actions | Business and MCP tests | Dependency result / files / receipts | Date report / source mapping | Verdict and remaining gap |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Skill discovery, policy overview & inline telemetry charts | Agreed GUI addition (`#235#issuecomment-7264279861`), `loopvault@1.0.0`, `runtime@1.6.0` | [ref-n8n-workflows.png](gui/ref-n8n-workflows.png) | [01](gui/01-skills-discovery-and-detail.png) → [05](gui/05-create-candidate-and-eval.png) | `npm test` (13/13), `npm run test:gui`, `app:verify` (42/42), Chromium Playwright (17/17) | Standalone app; verified PNG `blob:` rendering & MCP parity | `datasets/eval-2025-2026.json` (24/24 mo, 47 dates) | Passed locally; awaiting official CI run on PR |
| Policy hard-gate, approval/rejection & ancestor rollback | Agreed GUI addition, `runtime/registrations/loopvault.json` | [ref-n8n-history.png](gui/ref-n8n-history.png), [ref-n8n-executions.png](gui/ref-n8n-executions.png) | [02](gui/02-policy-check-and-promote-denied.png) → [03](gui/03-approval-persisted-after-reload.png) → [04](gui/04-rollback-v5-to-v3-and-ack.png) → [06](gui/06-mobile-390x844.png) | `tests/business.test.cjs` tests 1–8; Playwright rollback/alert/reload/403 checks | Confirmed `policy_violation` denial, reload persistence, `403` admin block, `390×844` zero overflow | `fixtures/visual-cues.eval.json` (18 charts + A/B blind swap) | Passed locally; awaiting maintainer review |
