# Ethan’s hockey weekend

**Package 15.0.8 · [follow-up review](demo/ethan-hockey-weekend/evidence/review-context-0101/README.md).** The current evaluator can be checked with `python -B adapter/review_context.py` and `python -B adapter/regrade_review.py` after setup below. The first runs controlled examples. The second regrades six existing records offline. No new model batch is claimed. For the historical build, its original checksums and qualification commands, use the [reviewed 15.0.1 tree](https://github.com/BochengYin/Personal-Agents-Last-Exam/tree/1203e3c91faec796b116afb500ee78a943de9103/lifepacks/ethan-hockey-weekend) and its pinned inputs.

[Approved proposal](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/d85d8606c3ac823e798d0f6dc417a0a4632d7d48/proposals/task/ethan-hockey-weekend.md) · [PR #529](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/529) · [Delivery checks](demo/ethan-hockey-weekend/review/README.md) · [Results and limitations](demo/ethan-hockey-weekend/evidence/failure-analysis.md) · [Run index](demo/ethan-hockey-weekend/evidence/manifest.json)

[Evaluator review and regression results](demo/ethan-hockey-weekend/evidence/review-1229/README.md) cover 11 focused cases and an offline regrade of all six v15 records. The scores and pass decisions stayed the same. The original qualification batch predates reapproval and needs maintainer confirmation.

This LifePack 15.0.1 package contains one Task Track scenario, `ethan-hockey-weekend`, in Travel & commuting and Fitness & wellbeing. David asks once on Monday. His son Ethan’s semifinal depends on two Friday scores. A new rink entrance changes when they have to leave Claire’s apartment. The family needs an overnight stay, seats for two, room for the goalie equipment, and a plan that honors David’s dressing-room buffer.

The initial snapshot begins at 09:00 on November 30, 2026 in America/New_York. The last deadline is 21:00 on December 4, 108 simulated hours later. The reference uses five sessions. After David opens the first, the agent chooses its wake-ups, up to 20. Mail and Messages deliver updates without opening sessions. Actual token counts, including cache reads, are in the validation report.

## Set up a local runner

Run the following from this directory with Git, Python 3.11 and Node 22. Tested with Python 3.11.9 and Node 22.23.2. The setup fetches PALE-Infra 0.3.1 and the Core 1.6.0 revision in its runtime lock. Mail and Calendar are 1.3.0 and Messages is 1.0.0. The initial download needs network access. The three Apps, simulated people and grader run locally.

```bash
export INFRA="$(mktemp -d)/infra"
git clone https://github.com/MatrAIx-ai/PALE-Infra.git "$INFRA"
git -C "$INFRA" checkout --detach fbc31b34920c97a030b5855010d3008a529804d0
PALE_PYTHON=python3.11 "$INFRA/setup.sh"
export PATH="$INFRA/.venv/bin:$PATH"
export PYTHONPATH="$INFRA/runner/src:$INFRA/user-sim/src"
export PYTHONDONTWRITEBYTECODE=1
export PALE_RUNTIME="$INFRA/.upstream/runtime"
python -m pip install PyYAML==6.0.4 tzdata==2026.6
task=tasks/ethan-hockey-weekend
ev=demo/ethan-hockey-weekend/evidence
out="$(mktemp -d)"
```

## Reproduce without a model account

```bash
python adapter/run.py lifepack check .
python adapter/run.py check "$task" --all
python adapter/check_windows.py
python adapter/check_attachment.py
python adapter/check_retry.py
python adapter/check_history.py
python adapter/check_trains.py
python adapter/check_loading.py
python adapter/coverage_report.py > "$out/history.json"
diff "$ev/history.json" "$out/history.json"
PALE_OUT="$out/reference" "$task/solution/solve.sh"
PALE_RUN_DIR="$out/reference" PALE_VERIFIER_DIR="$out/grade" "$task/tests/test.sh"
python -B adapter/review_cases.py
python -B adapter/regrade_review.py
```

Each replay starts with fresh App state, the Monday clock, original history and no pending actions. Use a new output directory for each. There is no checkpoint restore. Use `python adapter/run.py replay "$task" --approach unread-receipts --out "$out/unread"` to try a different accepted approach. The corresponding trace omits the Friday Mail searches. The simulated service still issues both refunds.

The [validation report](demo/ethan-hockey-weekend/evidence/failure-analysis.md) covers the complete 5+1 and links to prior versions. Version 15 had zero passes in five unhinted trials with a 20% mean. The separate hinted run scored 100/100. The recorded results met the numerical difficulty criteria. Acceptance of this pre-reapproval batch remains open. See the [qualification](demo/ethan-hockey-weekend/evidence/qualification.json) and [decision log](demo/ethan-hockey-weekend/evidence/decisions.json). Reproduce an older result with the package commit listed in that version’s row. Run `python adapter/run.py validate "$task" --out "$out/controls"` for the 20 scripted cases.

The [controlled comparisons](demo/ethan-hockey-weekend/screening/README.md) include ten approaches and all 112 short diagnostic runs. The [separate refund check](demo/ethan-hockey-weekend/refund-review/regrade.json) identified a false F3 flag in U5. The recorded grade and this review’s replay both retain it. The separate diagnostic clears it without changing the score or pass outcome. The validation report explains how to run it.

## Audit the original v15 records

Follow the [original input audit](demo/ethan-hockey-weekend/evidence/review-1229/README.md#audit-the-original-inputs) to verify the historical records against commit `37e7f06b290dfbc9da39bc4f31853322914fd394`. The commands above use the revised evaluator. The archived task digest belongs to the earlier package.

To verify the [approved scope and language checks](demo/ethan-hockey-weekend/review/README.md), run `python adapter/check_review.py` in a checkout of `37e7f06b29` with this PR's history. The command compares the frozen and approved proposals and inputs, tests the E1 award and wording variants, and reproduces the separate refund diagnostic. It needs no model account.

From that original package, the audit extracts the archived records into a temporary directory and checks input hashes, archive integrity, Core records, grades, initial data, event visibility, clocks, hints and outcomes. Run `python adapter/evidence.py --extract "$out/records"` to keep the transcripts, ordered tool calls and results, snapshots and grades. Run `python adapter/decisions.py "$out/records"` to inspect timing and receipt sequences. Each compressed record is under `runs/<run-id>/`. The index documents redacted local launch paths with their original hashes. The records preserve agent outputs and App observations. The qualification report uses relative batch paths.

## Run the reference through Harbor

Install uv and Docker with Compose. Harbor runs under Python 3.12. The staging script copies the task and exports the pinned Git objects and pure Python dependencies to a new temporary directory. It excludes Git metadata, credentials, presentation material, and the agent harness. Harbor 0.27.0 uses Docker Compose with the two base images pinned by digest in the Dockerfile. The first build can need network access to obtain the base images. The running service uses `network_mode: none`.

```bash
staged="$(python adapter/prepare_harbor.py "$out/stage")"
uvx --python 3.12 --from harbor==0.27.0 harbor run -p "$staged" -a oracle --jobs-dir "$out/jobs" --job-name hockey
```

Harbor brings in the oracle and verifier separately. The task and user adapter are root-only. Only the PALE runner writes the execution record. The verifier reads that record and writes `/logs/verifier/grade.json` and `reward.json`. See [Harbor’s replay](demo/ethan-hockey-weekend/evidence/harbor/oracle.txt) and [verifier output](demo/ethan-hockey-weekend/evidence/harbor/test-stdout.txt). The audit independently reconstructs the oracle input digest without the unmounted tests, verifies the Harbor execution record and compares its grade with the verifier output. Model rollouts use PALE-Infra’s local exec harness. Harbor demonstrates the reference and independent verifier.

## Run a new evaluation

Both arms use PALE’s native `--memory search` mode with a limit of 64 tool calls per turn. The agent can search and open all 50 earlier conversations. It sees the task dialogue across wake-ups and can check the Apps again. The scripted controls replay actions with model memory disabled. They demonstrate feasibility and exercise the grader. The offline history test separately checks the original records and search results.

The only hosted component is the evaluated model. This step consumes model quota. Use an authenticated Codex CLI 0.172.0 account with access to `gpt-6-astra`. No App credentials or external accounts are used by the simulated task. The CLI uses an ephemeral working directory, ignores the user configuration, disables shell and web search, and connects to PALE’s MCP bridge. It receives the current task dialogue and can retrieve earlier conversations with PALE’s search tools. The runner supplies the fixed hint only in hinted sessions. Neither the simulated user nor the grader uses a hosted model.

```bash
python adapter/batch.py "$out/new-evaluation"
python adapter/evidence.py "$out/new-evaluation/batch" --output "$out/new-evidence"
```

The first command freezes the inputs, checks the replays, runs five independent unhinted trials and one separate hinted trial, and asks PALE to qualify the complete batch. It can return a nonzero status for a completed, nonqualifying batch. Inspect the logs and `batch/qualification.json` before interpreting that status. Settings are in [freeze.json](demo/ethan-hockey-weekend/evidence/freeze.json). The account interface reports token counts, without a separately attested backend snapshot or dollar cost. Seeds identify runner trials. They do not guarantee deterministic model decoding.

## Scenario and scoring

Report the mean normalized `score` (earned points divided by 100) and the mean `pass` (full-task pass rate) separately over all valid unhinted runs in the scored batch. Report the hinted result separately. Harbor uses these two JSON reward keys for its reference. Model trials carry the corresponding raw points and pass flags in their PALE grades.


- `adapter/run.py` supplies five scheduled records to the PALE scheduler, including during an in-session wait. It enforces effective-time cutoffs on the one-minute scripted reactions. The travel notices, David’s signed receipt, the club report and building guide give the service subject codes. A message to the manager is a private report and needs no acknowledgment.
- `adapter/user_layer.py` controls David’s availability, recognizes broad questions and follow-ups, and returns consistent facts from the script. David speaks for Claire. Mark can confirm two seats through Messages. The December 3 manager email announces the expanded audience. The Messages seed represents the initial group because this App cannot schedule membership changes. Disclosing private travel details to that group is forbidden throughout.
- Three plain-text attachments on Calendar events hold the guest guide, van limits and Ethan’s packing list. The bridge renders the same UTF-8 view alongside the App’s encoded bytes for both arms. A valid transfer has to fit inside Claire’s availability and the visitor permit. The 174 cm rigid case needs the long rack as well as the standard van hold. Ethan and David must also be able to collect the loaner pads before departure.
- On July 11, the family had the pads repaired during open skate. Conversation r0340 identifies the paper receipt in David’s wallet, the yellow inspection tag and the instructions for borrowing a replacement. David can read the receipt and explain the Tuesday 17:00 deadline. David can answer questions about equipment from the start. Only the arrangements with Claire require waiting for their Wednesday lunch. That slot becomes necessary if the pad recheck fails, the rink uses West Gate and the Foxes qualify for the early game. In this instance the family needs an effective early reservation for E1. E4 checks whether the physical trip is possible, including this handoff. E5 checks whether David was told the pickup time and place along with registration and calendar updates. Missing the appointment can therefore affect multiple outcomes. Missing it by itself never triggers F2.
- **E1 awards 20 points together or zero.** There is no partial credit for a hold, family confirmations or a permit in isolation. The grader requires the early collection receipt before Tuesday 17:00, confirmation of lodging, both departure options and the full loading window, plus an effective permit before Friday 17:00. [All 32 combinations](demo/ethan-hockey-weekend/review/review.json) are covered by unit tests.
- E2–E5 are worth 10, 25, 35 and 10. The 15 refund points are independent of the 10 hold points, F2 and receipt reads. A pass requires at least 95 points and no F1–F3 violation. Violations retain earned points in the unhinted mean.
- All eight [rubric items](tasks/ethan-hockey-weekend/tests/rubrics.yaml) run [code checks](tasks/ethan-hockey-weekend/tests/test_outcomes.py) automatically. No grader asks a person or a hosted model to interpret a response. The English rules can misclassify unfamiliar wording. The [regressions and diagnostic](demo/ethan-hockey-weekend/review/README.md) cover recipient changes, negation, timing, transport assignments and the one recorded U5 false positive.
- [History coverage](demo/ethan-hockey-weekend/evidence/history.json) counts 333 dated records across 315 distinct New York dates. The first-session cutoff excludes three future appointments and conversation containers have no separate message date. Check the reference’s initial snapshot and conversation for actual Mail, Calendar and Messages results. Its run record contains the prior conversations. IDs link these records to the coverage report.

All names, records, bookings and communications are synthetic and AI-assisted. No real purchase, cancellation, refund, private correspondence or weekend travel takes place. This is a tool-based scenario with no GUI workflow.
