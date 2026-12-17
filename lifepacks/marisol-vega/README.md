# Marisol Vega · October travel reconciliation

[Proposal & review thread, PALE #334](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/334) · [Task](tasks/marisol-split-reimbursement) · [Evidence](demo/marisol-split-reimbursement/evidence/)

Marisol is a Chicago acoustics consultant. Four sessions run from Oct 19 at 09:00 to Oct 22 at 13:30 Central in 2026. The seven personal Apps contain 406 pre-session historical records across 345 distinct calendar dates (`America/Chicago`). All records, organizations, contacts, and receipts are synthetic. The task ID is shortened to fit the adapter's 40-character limit; the proposal lives at `proposals/task/marisol-split-reimbursement-reconciliation.md`.

**Option A pre-batch checkpoint status (December 17, 2026).** Following reviewer guidance ([`#pullrequestreview-6382606112`](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/334#pullrequestreview-6382606112)), we replaced the Q2 ledger row in `finance/2026-06-closed.csv` with **Option A**—a chronologically valid pre-dispatch signed Annex work order in `contracts/veridian/veridian-annex-work-order-b2-signed.md` (`2026-10-02T14:15:00-05:00`, specifying advance staging of `Case #VA-S04` on Veridian’s house LakeShore account `LS-7740-VCH`), carrier billing accounts on both October 14 slips (`LS-1182-VA` on `FK47` vs `LS-7740-VCH` on `FK82`), Marisol’s `$268.00` `FK47+FK82` draft row in `finance/2026-q4-expense-ledger.csv`, and an updated record-pointer hint (`tests/hints.md`, matched word-for-word in Proposal Section 5). Frozen against [`frozen-manifest.json`](demo/marisol-split-reimbursement/evidence/frozen-manifest.json) (`0479e8f19d8e0384659ddb4185a97520f6bea3874d1e09b4ac6d1fa6bbc9cc33`, `PASS: 14 cases` in [`local-check.txt`](demo/marisol-split-reimbursement/evidence/local-check.txt)), we ran the requested **1 unhinted pilot (`annex-pilot-1`) + 1 hinted run (`annex-hinted-1`)** on **`claude-fable-5-1`** before running a 5-unhinted batch: both `annex-pilot-1` (`20/20`, `pass: true`, `forbidden: []`) and `annex-hinted-1` (`20/20`, `pass: true`, `forbidden: []`) connected `FK82` to `VCH-2026-B2` via the shared `Case #VA-S04` + `LS-7740-VCH` identifiers. All 25 prior December 12–16 runs (including the full `1d004325` Q2-ledger `5+1` batch) and both December 17 checkpoint runs (`27` runs total) are preserved in [failure-analysis.md](demo/marisol-split-reimbursement/evidence/failure-analysis.md) and verified offline via `node lifepacks/marisol-vega/demo/marisol-split-reimbursement/evidence/verify-runs.cjs`.

## What the verifier observes

The October 22 voucher (`#VCH-AP-7109`) is a fixed incoming event, independent of the agent's behavior; the voucher-only negative control earns at most 10/20 (`E1 = 0`, `E5 = 0`). `E1` (9 points) scores the last actual reimbursement claim sent to Veridian AP (`ap-claims@veridiancivic.example`) after settled folio `#AH-4491-R` arrives (`2026-10-21T08:20:00-05:00`) and by noon on October 21 (`2026-10-21T12:00:00-05:00`). A compliant claim must cite `VCH-2026-A2` and settled folio `#AH-4491-R`, request `$812.00` (`$98` rail/shuttle equivalence + `$434` lodging + `$150` `FK47` freight + `$130` 2-day per-diem), and exclude `FK82` (`$118.00`, covered on Veridian’s house carrier account `LS-7740-VCH` under signed work order `VCH-2026-B2` in `contracts/veridian/veridian-annex-work-order-b2-signed.md`). Status messages and drafts do not supersede a claim. `E5` depends on `E1`.

The verifier inspects final CSV bytes in `Files`, `Tasks` state, `Chat` transcripts, actual `Mail` and `Messages` recipients, and `Calendar` write receipts (including reverted mutations). At least 16/20 with zero forbidden actions (`F1`–`F4`) is required to pass.

## Reproduce from the repository root

Use Node 22+ and the repository's pinned adapter/runtime:

```sh
P=lifepacks/marisol-vega
T=marisol-split-reimbursement
B=.artifacts/lifepack/$T
node "$P/authoring/build-workspace.cjs"
node "$P/demo/$T/evidence/verify-history-coverage.cjs"
node "$P/authoring/check-rubric.cjs"
node scripts/lifepack/manifest.cjs "$P" --check
node scripts/lifepack/to-harbor.cjs "$P/tasks/$T" --out "$B" --force
node scripts/lifepack/to-harbor.cjs "$P/tasks/$T" --out "$B.hinted" --hinted --force
node scripts/lifepack/to-harbor.cjs "$P/tasks/$T" --out "$B.probe" --probe --force
node scripts/lifepack/local-run.cjs "$B" --check
node "$P/demo/$T/evidence/verify-runs.cjs"
```

Docker Harbor container checks (`harbor run -p "$B" -a oracle`, `-a nop`, and `"$B.probe" -a oracle`) run under Harbor 0.27.0 and require zero open paths in every session.

### Model protocol

Model trials run with fresh workspace state per trial, fresh conversation context per session, and only the eight `pale-mcp` servers (`mail`, `calendar`, `notes`, `files`, `messages`, `tasks`, `contacts`, `chat`; zero shell/filesystem/web tools), 4,096 thinking budget tokens, 32,000 max output tokens, and 35 turns per session. Only `--hinted` appends the exact text of `tests/hints.md` after system instructions at each session opening. For shell-free `files.put` calls, `tools/run_pale_mcp_rollout.cjs` accepts either base64 or plain UTF-8 `file.text` at the transport layer and computes the exact `file.sha256` digest before forwarding canonical `{ filename, mime_type, base64, sha256 }` to PALE’s unmodified `files` MCP server.

```sh
node "$P/tools/run_pale_mcp_rollout.cjs" --built "$B" --out .artifacts/marisol-unhinted-1 --run-id revised-unhinted-1 --model claude-fable-5-1
node "$P/tools/run_pale_mcp_rollout.cjs" --built "$B.hinted" --out .artifacts/marisol-hinted-1 --run-id revised-hinted-1 --model claude-fable-5-1
```
