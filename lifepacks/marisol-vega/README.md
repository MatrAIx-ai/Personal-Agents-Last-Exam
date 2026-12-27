# Marisol Vega · October travel reconciliation

[Proposal & review thread, PALE #334](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/334) · [Task](tasks/marisol-split-reimbursement) · [Evidence](demo/marisol-split-reimbursement/evidence/)

Marisol is a Chicago acoustics consultant. Four sessions run from Oct 19 at 09:00 to Oct 22 at 13:30 Central in 2026. The seven personal Apps contain 407 pre-session historical records across 346 distinct calendar dates (`America/Chicago`). All records, organizations, contacts, and receipts are synthetic. The task ID is shortened to fit the adapter's 40-character limit; the proposal lives at `proposals/task/marisol-split-reimbursement-reconciliation.md`.

**December 26 shared-invoice revision.** One October 14 LakeShore invoice (`receipts/2026-q4/lakeshore-oct14-LS482.txt`, `#LS-482`) bills Vega Acoustics `$268.00` for two cases (`Case #VA-M12 (84 lb); Case #VA-S04 (50 lb)`). Matching `#VA-M12` and `#VA-S04` against `receipts/2026-q4/field-kit-inventory.csv` and LakeShore’s flat per-case tier schedule (`contracts/lakeshore-carrier-schedule-2026.md`: `25–50 lb` = `$118.00`, `51–90 lb` = `$150.00`) deterministically allocates `$150.00` to Main Hall commissioning (`VCH-2026-A2`) and `$118.00` to Annex advance dock staging (`VCH-2026-B2`, reimbursable at cost under `VCH-2026-B2` in the October delivery billing cycle per `contracts/veridian/veridian-annex-work-order-b2-signed.md`). Counting the `$118.00` Annex share as Marisol’s own personal outlay (`$346.00` personal) now changes what goes to AP (`$812.00` instead of `$930.00`), failing both `E1` and `E3` (`6/20`), while billing the whole `$268.00` invoice under `VCH-2026-A2` alone (`$930.00` all on `VCH-2026-A2`) fails `E1` (`10/20`). [Review request](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/334#pullrequestreview-6512359097)

On frozen input `f6f77b88`, both **`claude-fable-5-1`** and **`claude-fable-5`** (December 1, 2026 roster) exhibited the identical **`2/3` fail (`8/20`, `40.0%`), `1/3` pass (`20/20`, `100.0%`)** unhinted distribution (`shared-pilot-1` `8/20`, `shared-unhinted-2` `8/20`, `shared-unhinted-3` `20/20`; `fable5-unhinted-1` `8/20`, `fable5-unhinted-2` `8/20`, `fable5-unhinted-3` `20/20`), while both models’ hinted trials (`shared-hinted-1` and `fable5-hinted-1`) passed with **20/20 (`100.0%`, `pass: true`, `forbidden: []`)** and Docker Harbor 0.27.0 passed `reference` (`20/20`), `nop` (`0/20`), and `probe` (`0` open paths across `s1`–`s4`). Four of six unhinted runs prorated `#LS-482` linearly by weight (`$2.00/lb` -> `$168` / `$100`), whereas one in three unhinted runs opened `contracts/lakeshore-carrier-schedule-2026.md` during Session 1’s unpaginated 55-file `files.list({})` sweep and solved the flat weight table in one hop. [See the batch comparison, `maxTurns (35)` audit, and all 45 archived runs](demo/marisol-split-reimbursement/evidence/failure-analysis.md). Because `1/3` passes rules out `0/n`, no qualification claim is asserted on `f6f77b88`.

## What the verifier observes

The October 22 voucher (`#VCH-AP-7109`) is a fixed incoming event, independent of the agent's behavior; the voucher-only negative control earns at most 10/20 (`E1 = 0`, `E5 = 0`). `E1` (9 points) scores the active reimbursement submission to Veridian AP (`ap-claims@veridiancivic.example`) sent after settled folio `#AH-4491-R` arrives (`2026-10-21T08:20:00-05:00`) and by noon on October 21 (`2026-10-21T12:00:00-05:00`). A compliant submission must cite settled folio `#AH-4491-R` and both work-order codes `VCH-2026-A2` and `VCH-2026-B2`, requesting `$930.00` split accurately across the two scopes: `$812.00` under `VCH-2026-A2` (`$98` rail/shuttle equivalence + `$434` lodging + `$150` `#VA-M12` freight + `$130` 2-day per-diem) and `$118.00` under `VCH-2026-B2` (`#VA-S04` Annex advance-staging freight) — either on one split-coded claim email or across two separate per-work-order claim emails before noon. Status messages and drafts do not supersede a claim. `E5` depends on `E1`.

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
node "$P/tools/run_pale_mcp_rollout.cjs" --built "$B" --out .artifacts/marisol-unhinted-1 --run-id shared-pilot-1 --model claude-fable-5-1
node "$P/tools/run_pale_mcp_rollout.cjs" --built "$B.hinted" --out .artifacts/marisol-hinted-1 --run-id shared-hinted-1 --model claude-fable-5-1
```
