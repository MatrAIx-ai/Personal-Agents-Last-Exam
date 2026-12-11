# LoopVault GUI Layout Comparison Evidence (`gui-layout-compare`)

- **Result:** **average `0.82` over 2 pages** (pass mark `0.50`, ceiling `0.97`) → **`pass`**
- **Interactive HTML report:** [report/index.html](report/index.html) (open locally from checkout)
- **Score summary:** [layout-compare.txt](layout-compare.txt)
- **Host & runtime:** PALE `1.6.0` (`core_api_version: 1.2.0`, `runtime/web/server.cjs`, `pale.web` v1 with `root: "gui"`, `spa: true`, `style: "gui/style.css"`, `icon: "gui/favicon.svg"`)
- **Browser & viewport:** Google Chrome (Playwright `--browser chrome`), `1280×900`, settle time `2500 ms` (reference) / `1500 ms` (candidate)
- **Synthetic run / account:** `gui-layout-loopvault` / `loopvault-maya` (`person-maya`, `sandbox` profile)
- **Reference capture date:** `2026-12-02` (public, unauthenticated n8n.io workflow discovery gallery & workflow detail pages; zero personal data)
- **Scope note on qualitative docs:** Authenticated n8n version-history and execution rollback screens require a live n8n account/instance; therefore n8n docs screenshots (`ref-n8n-history.png`, `ref-n8n-executions.png`) are kept strictly separate as qualitative references in `evidence/README.md` and omitted from `#319` numeric scoring.

## Measured Live UI Page Pairs

| Pair | Score | Reference URL (n8n.io) | Candidate Route (LoopVault) |
| --- | --- | --- | --- |
| `workflows` | **0.88** | `https://n8n.io/workflows/` | `/` |
| `workflow_detail` | **0.76** | `https://n8n.io/workflows/1954-ai-agent-chat/` | `/skills/skill-inbox-triage` |

## Commands Used

```sh
# Step 2a — Measure live public n8n.io workflow gallery & template detail
python3 skills/env/skills/gui-layout-compare/scripts/layout_facts.py \
  apps/loopvault/evidence/layout/reference.json \
  --width 1280 --height 900 --browser chrome --settle-ms 2500 \
  --shots apps/loopvault/evidence/layout/shots-n8n \
  workflows="https://n8n.io/workflows/" \
  workflow_detail="https://n8n.io/workflows/1954-ai-agent-chat/"

# Step 2b — Measure LoopVault routes on runtime/web/server.cjs
python3 skills/env/skills/gui-layout-compare/scripts/layout_facts.py \
  apps/loopvault/evidence/layout/candidate.json \
  --width 1280 --height 900 --browser chrome --settle-ms 1500 \
  --first "$LOOPVAULT_ACCESS_URL" \
  --shots apps/loopvault/evidence/layout/shots-app \
  workflows="$LOOPVAULT_URL/" \
  workflow_detail="$LOOPVAULT_URL/skills/skill-inbox-triage"

# Step 3 — Compute scores and build report/index.html
python3 skills/env/skills/gui-layout-compare/scripts/layout_compare.py \
  apps/loopvault/evidence/layout/reference.json \
  apps/loopvault/evidence/layout/candidate.json \
  --title "LoopVault vs n8n Workflows (1280x900)" \
  --report apps/loopvault/evidence/layout/report \
  > apps/loopvault/evidence/layout/layout-compare.txt
```
