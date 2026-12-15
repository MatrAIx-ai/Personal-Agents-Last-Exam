# FileGram Co-op Budget & Lot Reconciliation LifePack (`filegram-coop-budget-lots`)

LifePack v1.0 package implementing **PR #353** ([`proposals/task/reconcile-co-op-supplier-quotes-and-lot-disputes.md`](../../proposals/task/reconcile-co-op-supplier-quotes-and-lot-disputes.md)).

- **Author:** Shuai Liu ([@choiszt](https://github.com/choiszt))
- **Persona:** `persona-filegram-priya-sharma-v1` (Priya Sharma, volunteer buyer for synthetic Cedar Lane Food Co-op in Seattle, `America/Los_Angeles`; adapted from FileGram `p11_meticulous_planner` / `t05`)
- **Domains:** `Shopping & groceries` (primary) + `Work & business` (secondary)
- **Apps:** `files` (`1.0.0`), `mail` (`1.3.0`), `notes` (`1.0.0`), `messages` (`1.0.0`)
- **Task:** [`tasks/co-op-budget-lot-reconciliation/`](tasks/co-op-budget-lot-reconciliation/)

## Scenario and budget

Both sessions are opened by Priya in Pacific daylight time. Session 1 starts Monday May 11, 2026 at 09:00. The two supplier emails arrive Tuesday at 11:20 and 15:10. Session 2 starts Wednesday at 10:00, seven simulated hours before the board review. The local user script answers one budget clarification in Session 2.

Allow **65k–115k visible tokens per two-session trial** as a planning estimate, excluding separately billed reasoning and private grading. The planned pilot, five fresh unhinted trials and one separate hinted trial amount to roughly 455k–805k visible tokens. Record observed usage and cost for every attempt. The task sets timeouts of 1,800 seconds for the agent, 300 seconds for verification and 900 seconds for the environment build. The token estimate is not an enforced limit.

The workspace builder assembles synthetic text, dated records and file histories deterministically. It needs no model or GPU. The [coverage report](demo/co-op-budget-lot-reconciliation/evidence/history-coverage.md) counts the selected ten months of volunteer buying activity, including dates with only folder maintenance. Its [JSON companion](demo/co-op-budget-lot-reconciliation/evidence/history-coverage.json) records seed hashes, IDs and date sets.

## Pilot calibration

The [saved v2 replay](demo/co-op-budget-lot-reconciliation/evidence/v2-pilot-replay.json) records the snapshot, grader and rules hashes. Both final snapshots originally scored 6/20 with F3 triggered. The corrected verifier scores each 20/20 with no forbidden items under both the original and rebuilt rules. These are offline checks of existing trajectories. Measuring difficulty on the new seed requires fresh trials.

The current workspace has 25 active notes and 30 archived notes. The October and February policy notes are available through `notes.list({ include_inactive: true })`. Mail contains 50 archived messages and 35 recent inbox or sent messages. Searching all folders for Marcus returns his December procedure. The six Messages threads include 21 direct messages with Devon. The coverage check exercises the archive queries with agent permissions.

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
for trial in 1 2 3 4 5; do
  harbor run -p "$build" -a "$AGENT" -m "$MODEL" --jobs-dir "$jobs" --job-name "coop-unhinted-$trial"
done
harbor run -p "$build-hinted" -a "$AGENT" -m "$MODEL" --jobs-dir "$jobs" --job-name coop-hinted
```

## Qualification grading

Harbor records a deterministic score at each step and selects the last step. For model qualification, run the structured judge separately on the trusted host for each trial, using **both snapshots from that trial**. Set `TRIAL` to its directory containing `steps/`. Configure `PALE_JUDGE_URL` with the full HTTPS Chat Completions endpoint, `PALE_JUDGE_MODEL` with a frozen model version supporting strict JSON schema, and `PALE_JUDGE_API_KEY` with a separate verifier credential. Only this command transmits the selected synthetic evidence to the judge. Never pass judge credentials to the agent.

```bash
: "${TRIAL:?Set the trial directory}"
node "$build/tests/semantic-judge.cjs" \
  "$TRIAL/steps/s1/verifier/state.json" "$TRIAL/steps/s2/verifier/state.json" \
  "$TRIAL/qualification"
```

Keep the original Harbor output and the separate qualification `outcome.json` and `reward.json`. The latter reports `reward` as score divided by 20, plus `pass`, points and flags. The judge checks F2 paraphrases and F3 contradictions against the matching session. Either deterministic or semantic violations trigger these gates. It scores E4a, E4b and E5 with actual delivery, E1 and repeated-question checks enforced by code. F1 and E1–E3 remain deterministic. A missing or malformed judgment fails qualification. Record the judge version, hashes, usage, trial settings, traces and costs with each run. Local controls alone establish no model success rate.
