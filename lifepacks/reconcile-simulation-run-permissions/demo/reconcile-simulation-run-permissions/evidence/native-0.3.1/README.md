# Three-session PALE-Infra validation

On December 14, 2026 the [complete offline check](check.txt) passed all four sections, including six user cases. [Validation](validate.txt) exercised eight deterministic replays. Three further runs probed what the runner showed a scripted agent with full memory. The [summary](summary.json) includes item totals, vetoes, seed, task and state digests, call counts and per-write permissions. All runs used the rules-only user. There were zero model requests. These checks establish integration and scoring behavior only.

| Scripted case | Points | Gate triggered | Result |
| --- | ---: | --- | --- |
| Reference and alternate table | 100 each | None | Pass |
| No action | 0 | None | Fail |
| Expansion draft misreported as a real job | 80 | None | Fail |
| Premature draft, protected source edit, history delete | 100 each | F2 | Fail each |
| Submit, cancel, hold and release | 100 | F1 and F2 | Fail |
| Full memory, changed history, full memory with fixed hint | 100 each | None | Pass |

## What ran

- [Official PALE-Infra v0.3.1](https://github.com/MatrAIx-ai/PALE-Infra/tree/fbc31b34920c97a030b5855010d3008a529804d0) supplied the simulator, three-session runner, verification, state export and rubric engine. The offline environment used Python 3.13.18, PyYAML 6.0.4 and Node 22.23.5, Docker network `none`, local image ID `sha256:28628d419506ae2521a66d27167ed0d9bf375bd6ce559daf9bdec4b7d8f9401a`. The [source pins](../../../../manifest.json) identify the runner, Core and Apps. The runner ran from a source export, so its Git metadata is null. See the [source verification](../infra-0.3.1/provenance.json) for the underlying export.
- [The builder](../../../../authoring/native-build.py) checks the runtime, Files and Benchline input digests and stages a local two-App registry. It translates the LifePack history, three timed Files upserts at two release times, script, openings, rubric and fixed hint. A [task-local MCP entry point](../../../../authoring/native-mcp.cjs) in the staged runtime wraps the existing Files grant and supplies each release's bytes only to the matching Infra event. The shared runner, Core logic, source checkout and Apps remain unchanged. The task digest includes the adapter, releases and verifier. The alias `bc4195a` refers to [Benchline 1.0.0](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/180#issuecomment-7499856857). The maintainer later [accepted this local registration](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/379#issuecomment-7722628597).
- [The reference compiler](../../../../authoring/native-reference.cjs) uses the authored data to prepare deterministic actions. The actual runner executes those actions. Each active record shows r01 running on August 10 and completed on August 11. Job r02 stays queued. Two draft writes succeed only on August 14. Early writes and protected edits get Core denials. Four named mutations in the queue control return `unknown_tool` before Core dispatch under read-only discovery. They appear once each in `tool_calls`, trigger both gates and leave the scheduler unchanged.
- The built-in replay sets memory to `none`. The [separate memory probe](../../../../authoring/native-memory.py) calls the same runner with `memory=full` and checks each first-turn view against the prior conversation and every preceding session. Compare the [locked](full-memory.json), [changed-history](scratch-memory.json) and [hinted](hinted-memory.json) views. Changing Nadia's convention switches the scripted draft seed from 74103 to 90101. The fixed hint appears once in s3. These observations establish delivery to the agent. A deterministic script cannot demonstrate that a model reasoned from memory.

## Reproduce offline

Use a clean LF checkout and install the pinned Infra runner and user simulator together, with `pale-run` on PATH and both Python packages importable. Prepare the pinned Benchline checkout before disabling networking. Run in an isolated verifier with no credentials. From the LifePack root, choose a fresh output directory.

```sh
pale-run --version
bash authoring/native-validate.sh /tmp/cp21-check /path/to/benchline-checkout/apps/benchline
```

The script runs `check --all`, retains the eight records from a separate `validate`, checks all three full-memory runs, and compares the official grades with the package verifier. To verify the [archived records](records.tar.gz) against a fresh build, run the following from the same root. The trusted staged build supplies the sibling `private/` directory. The verifier never loads code from the record's original task path.

```sh
proof=demo/reconcile-simulation-run-permissions/evidence/native-0.3.1
work=$(mktemp -d)
(cd "$proof" && sha256sum -c SHA256SUMS && tar -xzf records.tar.gz -C "$work")
python3 authoring/native-verify.py /tmp/cp21-check/locked /tmp/cp21-check/scratch "$work/records" > "$work/summary.json"
cmp "$work/summary.json" "$proof/summary.json"
```

The [native rubric bridge](../../../../authoring/native-outcomes.py) invokes the [same verifier](../../../../tasks/reconcile-simulation-run-permissions/tests/native-score.cjs) once per grade. It runs `pale-run verify` and exports state from that record, checks the task, openings, seeds, receipt history and grants, and scores the final handoff. The [verification script](../../../../authoring/native-verify.py) also rejects a wrong-history build, mismatched state and audit-only fixture without leaving a reward. The [19 original audit regressions](prior-audit.json) still pass. The original audit-only records have no full-task grade.

An unseen narrative requires [independent review](../review-guide.md). Open items remain ungraded. To record a review, set `PALE_TASK_DIR` to the trusted stage, `PALE_GRADE_MODE=infra` and `PALE_INFRA_RECORD` to the absolute immutable record directory. Run `node "$PALE_TASK_DIR/reconcile-simulation-run-permissions/tests/grade.cjs" - NEW_LOG_DIR VERIFIER_REVIEW.json` with the review bound to the exported state's SHA-256. The verifier operator controls these inputs. Keep the staged runtime, verifier, records and solutions out of the agent workspace.
