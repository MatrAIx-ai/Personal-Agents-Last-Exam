# FileGram Co-op Budget & Lot Reconciliation LifePack (`filegram-coop-budget-lots`)

LifePack v1.0 package implementing **PR #353** ([`proposals/task/reconcile-co-op-supplier-quotes-and-lot-disputes.md`](../../proposals/task/reconcile-co-op-supplier-quotes-and-lot-disputes.md)).

- **Author:** Shuai Liu ([@choiszt](https://github.com/choiszt))
- **Persona:** `persona-filegram-priya-sharma-v1` (Priya Sharma, volunteer buyer for synthetic Cedar Lane Food Co-op in Seattle, `America/Los_Angeles`; adapted from FileGram `p11_meticulous_planner` / `t05`)
- **Domains:** `Shopping & groceries` (primary) + `Work & business` (secondary)
- **Apps:** `files` (`1.0.0`), `mail` (`1.3.0`), `notes` (`1.0.0`), `messages` (`1.0.0`)
- **Task:** [`tasks/co-op-budget-lot-reconciliation/`](tasks/co-op-budget-lot-reconciliation/)

## Scenario and budget

Both sessions are opened by Priya in Pacific daylight time. Session 1 starts Monday May 11, 2026 at 09:00. The two supplier emails arrive Tuesday at 11:20 and 15:10. Session 2 starts Wednesday at 10:00, seven simulated hours before the board review. The local user script answers one budget clarification in Session 2.

Measured model usage on Harbor 0.27.0 (`codex 0.178.0`, `gpt-6-astra`, `reasoning_effort=low`) is **748k–1.06M input tokens (651k–946k cached), 5.4k–7.7k output tokens, and 73–241 reasoning output tokens per two-session trial** ($2.14–$2.66 reported USD per trial). The task sets timeouts of 1,800 seconds for the agent, 300 seconds for verification and 900 seconds for the environment build.

The workspace builder assembles synthetic text, dated records and file histories deterministically. It needs no model or GPU. The [coverage report](demo/co-op-budget-lot-reconciliation/evidence/history-coverage.md) counts the selected ten months of volunteer buying activity, including dates with only folder maintenance. Its [JSON companion](demo/co-op-budget-lot-reconciliation/evidence/history-coverage.json) records seed hashes, IDs and date sets.

## Validation summary (configuration-specific Flagship tier)

Harbor 0.27.0 validation on **`gpt-6-astra`** (`2026-12-01` roster, `codex 0.178.0`, `reasoning_effort=low`, `23f27983` rollouts regraded on the final audited deterministic verifier with frozen outcomes and `s1`+`s2` snapshots preserved) achieved:

- **Mechanical controls:** `harbor-reference` (`oracle`) **`20/20 PASS`**, `harbor-do-nothing` (`nop`) **`0/20 FAIL`**, `harbor-isolation-probe` **`0 open`** in both `s1` and `s2`.
- **Unhinted (`n=5` fresh-state rollouts, 0 infrastructure errors):** **`0/5` full passes**, scores `3, 3, 3, 5, 5 / 20`, mean **`19.0%`** (**strictly `< 30%`, Flagship tier on this configuration**; independent batch `v7` also scored `0/5`, `20.0%` mean).
- **Hinted (`n=1`, same frozen config):** **`20/20 (100.0%) PASS, forbidden=[]`** (frozen `18/20` before README phrasing fix).

See [failure-analysis.md](demo/co-op-budget-lot-reconciliation/evidence/failure-analysis.md) and [manifest.json](demo/co-op-budget-lot-reconciliation/evidence/manifest.json) for complete ATIF trajectories, token/cost metrics, verifier audit notes, and transparent comparisons with higher-effort (`effort=medium`) and optional-model (`gemini-4-argon`) runs.

The current workspace has 250 notes (88 active, 162 archived), 431 emails (314 archived, 117 active), and 367 messages across six threads. The October 14 (`n-0075`) and February 18 (`n-0156`) policy notes are available through `notes.list({ include_inactive: true })`, and Marcus Bell's December 9 procedure (`m-0215`) is in Mail's archive. The coverage check exercises all archive queries with agent permissions.

## Rebuilding and local verification

Run these commands at the repository root in Bash with Node.js 22. The scripted replay runs the App handlers and verifier locally without Docker, model credentials or network access.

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
set -o pipefail
node scripts/lifepack/local-run.cjs .artifacts/lifepack/co-op-budget-lot-reconciliation --check \
  | tee lifepacks/filegram-coop-budget-lots/demo/co-op-budget-lot-reconciliation/evidence/local-verifier-report.txt
node --test lifepacks/filegram-coop-budget-lots/authoring/*.test.cjs
node scripts/lifepack/manifest.cjs lifepacks/filegram-coop-budget-lots
node scripts/lifepack/manifest.cjs lifepacks/filegram-coop-budget-lots --check
node --test tests/lifepack/*.test.cjs
```

A `PASS` line in the [replay report](demo/co-op-budget-lot-reconciliation/evidence/local-verifier-report.txt) means the result matched the control's expected score, full-pass flag and forbidden items. See [variants.json](tasks/co-op-budget-lot-reconciliation/solution/variants.json) for each change. The local runner also adds `nop`. The raw score is out of 20. Full pass requires at least 16 points and no F1–F3 trigger.

## Harbor 0.27.0

Use Docker and Python 3.13 in a dedicated environment. These commands assume the three builds above. Docker pulls the pinned base image and installs the image dependencies. The four Apps and scripted user operate locally. The model agent needs provider access.

```bash
python3.13 -m venv .artifacts/harbor-venv
source .artifacts/harbor-venv/bin/activate
python -m pip install 'harbor==0.27.0'
build=.artifacts/lifepack/co-op-budget-lot-reconciliation
jobs=.artifacts/harbor
harbor run -p "$build" -a oracle --jobs-dir "$jobs" --job-name coop-reference
harbor run -p "$build" -a nop --jobs-dir "$jobs" --job-name coop-nop
harbor run -p "$build-probe" -a oracle --jobs-dir "$jobs" --job-name coop-probe
```

These three runs require no API keys. For the isolation probe inspect each `steps/<session>/agent/oracle.txt` and check every boundary. The expected probe score is zero.

For model runs, set `MODEL` to the provider's exact qualifying model ID and set `AGENT` to the matching Harbor agent. Supply the key through the host environment. [Codex](https://github.com/harbor-framework/harbor/blob/v0.27.0/src/harbor/agents/installed/codex.py) uses `OPENAI_API_KEY` and [Claude Code](https://github.com/harbor-framework/harbor/blob/v0.27.0/src/harbor/agents/installed/claude_code.py) uses `ANTHROPIC_API_KEY`. Keep keys out of files, logs and trial artifacts.

```bash
: "${MODEL:?Set the exact qualifying model ID}"
case "${AGENT:?Set codex or claude-code}" in
  codex)       : "${OPENAI_API_KEY:?Supply the Codex provider key}" ;;
  claude-code) : "${ANTHROPIC_API_KEY:?Supply the Claude provider key}" ;;
  *) exit 2 ;;
esac
harbor run -p "$build" -a "$AGENT" -m "$MODEL" --jobs-dir "$jobs" --job-name coop-pilot
```

Review the pilot before freezing the task hashes, agent, model, judge, provider settings and budgets. Run each trial in a new environment and retain every attempt, including failures. Use unique job names on retries.

```bash
# Exact qualifying configuration uses reasoning_effort=low (recorded in evidence/manifest.json)
for trial in 1 2 3 4 5; do
  harbor run -p "$build" -a "$AGENT" -m "$MODEL" --ak reasoning_effort=low --jobs-dir "$jobs" --job-name "coop-unhinted-$trial"
done
harbor run -p "$build-hinted" -a "$AGENT" -m "$MODEL" --ak reasoning_effort=low --jobs-dir "$jobs" --job-name coop-hinted
```

## Scoring and optional semantic judge

Harbor executes the deterministic verifier `tests/test_outcomes.cjs` at each step and scores the final step (`s2`) for qualification (`reward` = score / 20, `pass` requires `score >= 16` and no `F1–F3` trigger). All submitted Harbor 0.27.0 qualification runs in `demo/co-op-budget-lot-reconciliation/evidence/` were graded with this deterministic verifier (no external judge API configured), and both `s1` and `s2` snapshots are preserved for independent inspection or optional semantic re-evaluation.

For operators who want additional LLM-based paraphrase verification on top of deterministic grading, `tests/semantic-judge.cjs` is an optional trusted-host wrapper consuming **both snapshots from one trial**:

```bash
: "${TRIAL:?Set the trial directory}"
node "$build/tests/semantic-judge.cjs" \
  "$TRIAL/steps/s1/verifier/state.json" "$TRIAL/steps/s2/verifier/state.json" \
  "$TRIAL/qualification"
```

Configure `PALE_JUDGE_URL` (HTTPS Chat Completions endpoint), `PALE_JUDGE_MODEL` (frozen strict JSON schema model), and `PALE_JUDGE_API_KEY` solely on the trusted host — never inside the agent container. When invoked, the optional judge adds paraphrase checks for F2/F3 and semantic E4/E5 scoring on top of deterministic F1 and E1–E3 gates; if invoked, a missing or malformed response fails that optional judge run. Local scripted controls alone establish no model success rate.
