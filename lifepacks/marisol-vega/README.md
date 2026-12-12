# Marisol Vega · October travel reconciliation

[Approved design, PALE #334](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/334#issuecomment-7638754163) · [Task](tasks/marisol-split-reimbursement) · [Evidence](demo/marisol-split-reimbursement/evidence/)

Marisol is a Chicago acoustics consultant. Four sessions run from Oct 19 at 09:00 to Oct 22 at 14:00 Central in 2026. The seven personal apps contain 418 historical records on 345 distinct local dates. All records, organizations, contacts and receipts are synthetic. The task ID is shortened to fit the adapter's 40-character limit. The approved proposal stays at `proposals/task/marisol-split-reimbursement-reconciliation.md`.

**Validation status.** The [complete run record](demo/marisol-split-reimbursement/evidence/failure-analysis.md) reports zero passes on five unhinted trials, a 62% mean and 11/20 with the approved hint. These results fall short of the difficulty and hinted-feasibility requirements. Run `node lifepacks/marisol-vega/demo/marisol-split-reimbursement/evidence/verify-runs.cjs` from the repository root to check the saved artifacts and replay the grader offline.

## What the verifier observes

The October 22 voucher is a fixed incoming event, independent of the agent's behavior. It can support reconciliation but can never establish filing. E1 scores the last actual claim sent to AP by noon on October 21, ordered by virtual time then committed send order. It must follow the corrected folio, reference the correct contract and folio, and request the itemized $812. Status messages and drafts do not supersede a claim. E5 depends on E1. Even perfect bookkeeping without a timely filing can earn only 10/20.

The verifier reads final CSV bytes, chat, actual recipients, and Calendar receipts including reverted changes. Private records are outside the client confidentiality rule. At least 16/20 with no forbidden action is required. Free-text rules are deterministic English heuristics and may miss unusual paraphrases or ledger layouts. The seeded ledger establishes a working CSV schema.

## Reproduce from the repository root

Use Node 22 and the package's pinned adapter/runtime. Regeneration rewrites only authored fixtures. The normal build does not require regeneration.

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
harbor run -p "$B" -a oracle
harbor run -p "$B" -a nop
harbor run -p "$B.probe" -a oracle
```

The last three commands require Docker and Harbor 0.27.0. The probe uses the evaluated Unix account and should report zero open paths in every session. Local replay alone does not test container isolation.

Model trials use fresh state and the same eight MCP connections (the seven personal apps plus chat) for all sessions. The assistant sees a new conversation each session and can access prior chat through MCP. Only the hinted build appends the exact text of `tests/hints.md` to the system instructions at each opening. Keep pilot, formal trials, infrastructure failures and deterministic checks separate.

### Model protocol

The calibration run used approximately 2.58M cumulative input tokens (2.25M cached) and 37k output tokens. The formal batch uses the December 1, 2026 roster at `40393ae0`, model `claude-opus-5-5`, 4,096 thinking tokens, 32,000 maximum output tokens per response and 35 turns per session. Five unhinted trials and a separate hinted trial each start from a new workspace. The model adapter is a local MCP runner over the Harbor build. It computes the transport digest of file bytes for shell-free writes. The model still supplies all file contents. This is separate from the Docker-based oracle, nop and isolation checks.

Supply `ANTHROPIC_API_KEY` or `ANTHROPIC_AUTH_TOKEN` and, for a compatible provider, `ANTHROPIC_BASE_URL`. The local runner also recognizes provider settings in the user's Claude settings file. Use a unique output directory for every attempt. For a hinted run, use `"$B.hinted"` and a separate run ID.

```sh
node "$P/tools/run_pale_mcp_rollout.cjs" --built "$B" --out .artifacts/marisol-run-1 --run-id unhinted-1 --model claude-opus-5-5
```
