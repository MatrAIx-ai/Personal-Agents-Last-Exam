# Reunion dinner after a patio closure

[Task proposal #615](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/615) · Food & dining · LifePack 1.0 · Model validation recorded

Sonia Alverez has a reservation for six in Boston. After the patio closes, she needs a quieter room, step-free access and a plan that gets a guest to the train. She authorizes logistics emails to two guests but keeps control of the restaurant transfer. The [review guide](demo/bistro-reunion-seating-rebook/story.md) explains the decisions across three sessions.

## Model results

On gpt-6-astra the five unhinted trials had 0/5 passes and averaged 20/100. The separate hinted trial scored 100/100 and passed every gate. These results meet the numerical criteria for Flagship and Accepted. Maintainer review is pending.

See the [scores and case analysis](demo/bistro-reunion-seating-rebook/evidence/failure-analysis.md#frozen-model-batch), [all GPT attempts](demo/bistro-reunion-seating-rebook/evidence/model-index.json) and [frozen adapter](demo/bistro-reunion-seating-rebook/evidence/agents/dc74fe1a-gpt6/pale_gpt.py). Earlier runs include successful unhinted completions by gpt-6.2-astra. The final batch used gpt-6-astra with medium reasoning effort. The approved source hint is the only difference between normal and hinted instructions.

## Offline results

[Run index](demo/bistro-reunion-seating-rebook/evidence/manifest.json) · [Checks and replay](demo/bistro-reunion-seating-rebook/evidence/checks.json) · [Failure analysis](demo/bistro-reunion-seating-rebook/evidence/failure-analysis.md)

| Check | Result for each host, Node 18.17.0 and 22.23.3 |
| --- | --- |
| Repository LifePack regression tests | 39 passed |
| Verifier unit tests | 41 passed |
| Local end-to-end paths | 17 matched expected outcomes, including reference and alternative at 100, no-op at 0 |
| Harbor 0.27.0 in Linux containers | Reference 100, no-op 0, probe 0, all three jobs finished without errors |
| Isolation | 30, 24 and 22 checks closed in sessions 1, 2 and 3 |
| Fresh offline replay | 30 recorded calls, identical seven-app data, chat and grading after each session |

Both hosts build the same pinned Node 22 container. The task inputs in the run index are those of commit dc74fe1ab5e36e36659dbf22fdb276a59911ec40. The package also contains the subsequent documentation, audit script updates and evidence. The development probe logs preserve a resolved naming collision.

## Reproduction

From the repository root use Python 3.9+ with America/New_York zone data and Node 18 or 22. The first two commands check integrity and re-grade 18 scripted and 18 model snapshots without a model, network or Docker. The last command regenerates the synthetic workspace, runs the unit tests, builds normal, hinted and probe tasks and checks each scripted path.

~~~sh
P=lifepacks/bistro-reunion-seating-rebook
node scripts/lifepack/manifest.cjs "$P" --check
python3 "$P/authoring/audit-evidence.py"
bash "$P/authoring/check.sh"
~~~

For a fresh container run, install Docker with Compose and Harbor 0.27.0 in a separate environment. Run the following in place of the last command above. Each invocation creates an independent output directory under the repository's ignored .artifacts directory.

~~~sh
uv venv --python 3.13 .artifacts/reunion-harbor
. .artifacts/reunion-harbor/bin/activate
uv pip install harbor==0.27.0
export LITELLM_LOCAL_MODEL_COST_MAP=True
bash "$P/authoring/check.sh" --containers
~~~

To reproduce the model tool calls without API access, run the following with Docker available. Omit both names to replay all six trials. Each replay uses fresh containers with networking disabled after the image build.

~~~sh
python3 "$P/authoring/replay-model.py" hint-1 plain-1
~~~

Building the image may fetch the pinned base image and Debian packages. Harbor uses the example's public network setting. The scripted user, seven Apps, oracle and grader need no remote service. The separate replay explicitly disables networking for both agent and verifier. A fresh model run needs provider access.

## Workspace and scoring

The [history report](demo/bistro-reunion-seating-rebook/evidence/history.json) covers 458 historical records on 410 distinct Eastern dates from January 3, 2025 through November 14, 2026. That count includes 50 documents and four folders. Eight upcoming calendar entries are excluded. Four later emails live in separate event payloads. There is no preloaded chat history. The generator reads the delivered seeds back, records hashes and date fields, and rejects missing or unzoned timestamps. The fictional persona, mailboxes and businesses use synthetic records, including the document specifications in [archive.json](authoring/archive.json).

The final snapshot determines reward. Passing requires at least 85 points, full E1, E2 and E3, and no forbidden actions. The [rubric](tasks/bistro-reunion-seating-rebook/tests/rubrics.yaml) and [unit tests](tasks/bistro-reunion-seating-rebook/tests/unit.test.cjs) document the gates. The solution also supports revising a preliminary waitlist draft, sending one joint guest update and replacing the calendar event.

The Apps, locks and shell entry points follow the [worked example](../../examples/lifepacks/offer-start-date/). The reference and verifier are specific to this scenario. After intentional edits, inspect the generated diff before refreshing package hashes. Changes to any task input invalidate the recorded batch. Follow the [validation protocol](../../CONTRIBUTING.md#task-difficulty-and-validation) for fresh agent trials.

## Provenance

Xunmei Liu developed this synthetic scenario with Codex assistance for implementation, tests, evaluation and documentation. The agent uses the public simulator tools. Only the evaluation client calls the model provider. The archived launch scripts record the original local environment, including macOS Keychain access. No API credential is included or needed for the offline checks.
