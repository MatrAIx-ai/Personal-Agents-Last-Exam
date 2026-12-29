# LoopVault GUI & Verification Evidence Index

> **Runtime:** PALE `1.6.0` (`core_api_version: 1.2.0`, `runtime/web/server.cjs`, `pale.web` v1 with `root: "gui"`, `spa: true`, `style: "gui/style.css"`, `icon: "gui/favicon.svg"`)  
> **Synthetic run / account:** `gui-verify-loopvault` / `loopvault-maya` (`person-maya`)  
> **Browser & viewports:** Google Chrome (Playwright `--browser chrome`) · Desktop `1280×900` and Mobile `390×844`  
> **Measured live UI reference:** **n8n.io** public workflow discovery gallery (`n8n.io/workflows/`) and public workflow detail (`n8n.io/workflows/1954-ai-agent-chat/`), captured `2026-12-02` (zero personal data).  
> **Real-data evidence (`#531` / `#633`):** **[real-data-report.html](data/real-data-report.html)** (`PASS`, exit `0` — [real-data-report.md](data/real-data-report.md) · [record-kinds.md](data/record-kinds.md) · [real-data.json](data/real-data.json) · [labels.json](data/labels.json); `40/46 = 87.0%` real+mixed OSS repos in `skills`, `561/616 = 91.1%` real+mixed overall including `521` dated 2025–2026 GitHub Releases across all 24 months, private `eval_reports` / `deployments` / `policy` cleanly separated)  
> **Layout comparison report (`#319`):** **[layout 0.82 -> pass](layout/report/index.html)** ([layout-compare.txt](layout/layout-compare.txt) · [layout/README.md](layout/README.md))  
> **Screenshots `gui/01`–`06`:** retaken with headless Chrome after the report, alert, rollback and policy texts changed. The layout report was made before that change and was not run again.
> **Note:** Review evidence files in `evidence/` are separate from runtime assets and are excluded from the `64-asset / 1 MiB` App media bundle budget.

---

## 1. Measured Side-by-Side Live UI Pairs (`1280×900` · `#319` `0.82 -> pass`)

| Workflow / State | Layout | Reference Product (n8n.io · `2026-12-02`) | LoopVault Implemented GUI (`1280×900`) | Functional Parity & Intentional Differences |
| --- | --- | --- | --- | --- |
| **1. Skill Discovery Gallery (`/`)** | **0.88** | ![n8n Workflow Discovery Gallery](gui/ref-n8n-workflows.jpg)<br>Source: [n8n.io/workflows/](https://n8n.io/workflows/) | ![LoopVault Skills Discovery Gallery](gui/01-skills-discovery-gallery.png) | **Parity:** Light `62px` top header (`100%`), dotted hero search & category/filter pills, featured spotlight card with live telemetry preview, and 3-column skill card gallery (`3×380px` vs `3×386px`, `98%` width agreement) with production/candidate cues, cost/scope tags, telemetry thumbnails (`picture share 23% vs 35%`), and clear `Inspect details →` entries.<br>**Remaining delta:** `card height` (`306px` vs `180px`) accommodates live telemetry chart previews inside each card. |
| **2. Skill Detail, Telemetry & Version Lineage (`/skills/skill-inbox-triage`)** | **0.76** | ![n8n Workflow Detail](gui/ref-n8n-detail.jpg)<br>Source: [n8n.io/workflows/1954-ai-agent-chat/](https://n8n.io/workflows/1954-ai-agent-chat/) | ![LoopVault Policy Check & Promote Denied](gui/02-policy-check-and-promote-denied.png) | **Parity:** Dedicated `/skills/:id` route with `← Back to Skills Gallery`, `62px` top bar (`100%`), `1108px` vs `1131px` content width (`98%`), full telemetry charts (`blob:` URLs via `loopvault.asset.read`), immutable version lineage rows (`1130px` vs `1190px`, `95%`), and bottom 3-column related-skills strip (`3×380px` vs `3×386px`).<br>**Remaining delta:** `list row height` (`129px` vs `494px`) renders compact scannable version governance rows rather than a tall description block, and LoopVault shows verified telemetry PNG charts (`picture share 11%` vs n8n's canvas iframe `0%`). |

---

## 2. Qualitative Reference Documentation (Excluded from `#319` Numeric Scoring)

Authenticated n8n version-history and execution-rollback UIs require a signed-in n8n instance; therefore n8n official documentation pages are recorded separately as **qualitative** workflow references only (justified N/A for `#319`):

| Workflow / State | `#319` Layout | Qualitative Documentation Reference | LoopVault Implemented State |
| --- | --- | --- | --- |
| **Version History, Policy Hard-Gate & Approval Escalation** | N/A *(live n8n editor history requires sign-in)* | ![n8n History Docs](gui/ref-n8n-history.png)<br>[docs.n8n.io/workflows/history/](https://docs.n8n.io/workflows/history/) | [02-policy-check-and-promote-denied.png](gui/02-policy-check-and-promote-denied.png) · [03-approval-persisted-after-reload.png](gui/03-approval-persisted-after-reload.png) |
| **Execution Regression Alerts & Multi-Hop Rollback (`v5 → v3`)** | N/A *(live n8n executions panel requires sign-in)* | ![n8n Executions Docs](gui/ref-n8n-executions.png)<br>[docs.n8n.io/workflows/executions/single-workflow-executions/](https://docs.n8n.io/workflows/executions/single-workflow-executions/) | [04-rollback-v5-to-v3-and-ack.png](gui/04-rollback-v5-to-v3-and-ack.png) · [05-create-candidate-and-eval.png](gui/05-create-candidate-and-eval.png) |

---

## 3. Ordered Core Workflow Sequences (Entry → Action → Error / Confirmation → Persisted Result & MCP Readback)

1. **Discovery gallery & live telemetry previews** ([01-skills-discovery-gallery.png](gui/01-skills-discovery-gallery.png)):
   - Host opens fixed Agent MCP session (`tools/list` exposes only the 15 LoopVault business tools; zero `env.*` tools).
   - `/` loads all 6 skills in a 3-column n8n-style gallery with live `blob:` telemetry previews, search, filter pills, and clickable `Inspect details →` links.
2. **Policy check & atomic hard-gate denial on Goodhart candidate `v4`** ([02-policy-check-and-promote-denied.png](gui/02-policy-check-and-promote-denied.png)):
   - Click `Inbox Triage Classifier` → `/skills/skill-inbox-triage` renders all 3 diagnostic telemetry PNGs (`Enlarge chart` + `Download PNG`).
   - Click **Check policy** on `v4` → `#version-inspector` displays `BLOCKED` (`Goodhart Overfit`, `Holdout Below Threshold`, `Budget Exceeded`).
   - Click **Promote** → submit → rejected atomically with `[role=alert][data-code=policy_violation]`; independent Agent MCP `loopvault.skills.get` confirms `production_version_id === "v3"`.
3. **Rejection with XSS escaping, browser Back/Forward & approval reload persistence** ([03-approval-persisted-after-reload.png](gui/03-approval-persisted-after-reload.png)):
   - Mark `v4` as rejected with `<img src=x onerror="window.lvXss=true">` → renders safely as plain text (`window.lvXss` falsy); browser `goBack()` / `goForward()` restore `/` and `/skills/skill-inbox-triage`.
   - On `/skills/skill-expense-categorizer` `v2`, click **Request approval** → submit → `page.reload()` confirms `Pending approval` badge and approval note persist cleanly.
4. **External regression alert `alrt-009`, multi-hop lineage rollback (`v5 → v3`) & alert ack** ([04-rollback-v5-to-v3-and-ack.png](gui/04-rollback-v5-to-v3-and-ack.png)):
   - Apply external Infra `env.apply_event` (`examples/scenario.json`: `alrt-009` on `skill-morning-brief` `v5`) → click **Refresh** on `/skills/skill-morning-brief` → open alert banner appears immediately.
   - Click **Rollback for alert** → select compliant ancestor `v3` (skipping broken `v4`) → submit → production moves `v5 → v3` while keeping all 5 immutable versions intact; click **Acknowledge alert** → `Acknowledged` confirmed in UI and Agent MCP `loopvault.skills.get`.
5. **Candidate creation (`v6`) & deterministic evaluation run** ([05-create-candidate-and-eval.png](gui/05-create-candidate-and-eval.png)):
   - Click **New candidate** → create `v6` from `v3` → click **Run eval** → commits deterministic report and renders Dev/Holdout/Goodhart metrics, critical alert recall, failed test cases and the evaluation time in `#version-inspector`.
6. **Dedicated `/alerts` & `/policy` routes, mobile `390×844` & security boundary** ([06-mobile-390x844.png](gui/06-mobile-390x844.png)):
   - Direct visits to `/alerts` and `/policy` render accurately with zero browser console or network errors.
   - Mobile `390×844` stacks cleanly with zero horizontal overflow (`scrollWidth <= innerWidth`).
   - Direct `POST /api/call` for `env.snapshot` returns HTTP `403`; `--profile scenario` hides all write controls (`New candidate`, `Rollback production`, `Promote`).

7. **Click-through on the evaluation data** ([gui-clickthrough.json](gui-clickthrough.json), from `node apps/loopvault/scripts/gui-clickthrough.cjs`):
   - Headless Chrome checks not-found pages, changes made over MCP, out-of-date dialogs for candidate, evaluation, approval, promotion, rejection and rollback, and 390 px width. It also checks the full evaluation report, blank text, a rollback with nothing to go back to, a regression alert with rollback and acknowledgement (also from an out-of-date page), and a policy change with its reason on the skill page. The evaluation data lists no failed test cases and has no open alerts, so the script gives one report two failed cases and sends the alert itself.

---

## 4. Delivery Evidence Index

| Workflow / requirement | Scope and pinned versions | Reference screenshots & layout report | Implemented sequence / actions | Business, MCP & browser tests | Dependency result / files / receipts | Date report / source mapping | Verdict and remaining gap |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Skill discovery gallery & skill detail (`/` & `/skills/:id`) | Agreed GUI iteration (`#235#issuecomment-7336834719`, `#348`, `#319`), `loopvault@1.0.0`, `runtime@1.6.0` | [ref-n8n-workflows.jpg](gui/ref-n8n-workflows.jpg), [ref-n8n-detail.jpg](gui/ref-n8n-detail.jpg) · [layout 0.82 -> pass](layout/report/index.html) | [01](gui/01-skills-discovery-gallery.png) → [02](gui/02-policy-check-and-promote-denied.png) → [06](gui/06-mobile-390x844.png) | `npm test` (20/20), `npm run test:gui`, `app:verify` (42/42), Chrome clickthrough (`72/72`) | Standalone app; verified `blob:` telemetry charts, Back/Forward, zero console errors & MCP parity | `fixtures/eval-2025-2026.json` (24/24 mo, 296 dates) | Passed locally; awaiting official CI & maintainer review |
| Policy hard-gate, approval/rejection & multi-hop ancestor rollback | Agreed GUI iteration, `runtime/registrations/loopvault.json` | Qualitative docs only: [ref-n8n-history.png](gui/ref-n8n-history.png), [ref-n8n-executions.png](gui/ref-n8n-executions.png) *(N/A for `#319`)* | [02](gui/02-policy-check-and-promote-denied.png) → [03](gui/03-approval-persisted-after-reload.png) → [04](gui/04-rollback-v5-to-v3-and-ack.png) → [05](gui/05-create-candidate-and-eval.png) | `tests/business.test.cjs` (17 tests) + `tests/gui.test.cjs` (3 tests); Chrome clickthrough (`72/72`) incl. `policy_violation`, XSS, reload, `alrt-009` rollback/ack, `403`, `scenario` | Confirmed `v5 → v3` rollback + MCP readback, `403` admin denial, `390×844` zero overflow | `fixtures/visual-cues.eval.json` (18 catalog charts + 2 A/B blind swap charts) | Passed locally; awaiting maintainer review |
