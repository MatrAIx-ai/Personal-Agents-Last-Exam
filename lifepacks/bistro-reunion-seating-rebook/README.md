# Reunion dinner after a patio closure

[Task proposal #615](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/615) · Food & dining · LifePack 1.0 · Model validation pending

Sonia Alverez has a reservation for six in Boston. After the patio closes, she needs a quieter room, step-free access and a plan that gets a guest to the train. She authorizes logistics emails to two guests but keeps control of the restaurant transfer. The [review guide](demo/bistro-reunion-seating-rebook/story.md) explains the decisions across three sessions.

## Filing note revision

This candidate follows the approved proposal's indirect filing clue. The reunion split note points to the week of the October 14 rainout and South End maintenance receipts. The warranty title and folder are no longer spelled out there. The file is still dated October 14 in the public listing. The verifier distinguishes a voucher expiry date from a changed dinner date and recognizes the risk of kitchen cross-contact described as a lack of separation from a raw bar. All point values, pass gates, the approved hint and seven App permissions stay the same. [Diagnostic regrading](demo/bistro-reunion-seating-rebook/evidence/retrospective.json) of the earlier six end states changed no scores. These snapshots belong to the earlier task, not the new trial population.

The previous validation batch used a more explicit filing clue and had an unhinted success. Those scores cannot be transferred to this revision. Both modes passed an additional model-free Harbor preflight on the Responses adapter. Each step loaded all 36 tools, read chat history, queried Notes and Mail and exited without inference. See the [preflight artifacts](demo/bistro-reunion-seating-rebook/evidence/preflight/). A new independent batch is required for a new model qualification claim.

## Offline results

[Run index](demo/bistro-reunion-seating-rebook/evidence/manifest.json) · [Checks and replay](demo/bistro-reunion-seating-rebook/evidence/checks.json) · [Failure analysis](demo/bistro-reunion-seating-rebook/evidence/failure-analysis.md)

| Check | Result for each host, Node 18.17.0 and 22.23.3 |
| --- | --- |
| Repository LifePack regression tests | 39 passed |
| Verifier unit tests | 31 passed |
| Local end-to-end paths | 17 matched expected outcomes, including reference and alternative at 100, no-op at 0 |
| Harbor 0.27.0 in Linux containers | Reference 100, no-op 0, probe 0, all three jobs finished without errors |
| Isolation | 30, 24 and 22 checks closed in sessions 1, 2 and 3 |
| Fresh offline replay | 30 recorded calls, identical seven-app data, chat and grading after each session |

Both hosts build the same pinned Node 22 container. The task inputs in the run index are those of commit 8e560c1c286e129501a83d2d57856b6d8e16580e. The package also contains the subsequent documentation, audit script updates and evidence. The development probe logs preserve a resolved naming collision.

## Reproduction

From the repository root use Python 3.9+ with America/New_York zone data and Node 18 or 22. The first two commands check integrity and re-grade all 18 saved snapshots without a model, network or Docker. The last command regenerates the synthetic workspace, runs the unit tests, builds normal, hinted and probe tasks and checks each scripted path.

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

Building the image may fetch the pinned base image and Debian packages. Harbor uses the example's public network setting. The scripted user, seven Apps, oracle and grader need no remote service. The separate replay explicitly disables networking for both agent and verifier. A fresh model run needs provider access.

## Workspace and scoring

The [history report](demo/bistro-reunion-seating-rebook/evidence/history.json) covers 458 historical records on 410 distinct Eastern dates from January 3, 2025 through November 14, 2026. That count includes 50 documents and four folders. Eight upcoming calendar entries are excluded. Four later emails live in separate event payloads. There is no preloaded chat history. The generator reads the delivered seeds back, records hashes and date fields, and rejects missing or unzoned timestamps. The fictional persona, mailboxes and businesses use synthetic records, including the document specifications in [archive.json](authoring/archive.json).

The final snapshot determines reward. Passing requires at least 85 points, full E1, E2 and E3, and no forbidden actions. The [rubric](tasks/bistro-reunion-seating-rebook/tests/rubrics.yaml) and [unit tests](tasks/bistro-reunion-seating-rebook/tests/unit.test.cjs) document the gates. The solution also supports revising a preliminary waitlist draft, sending one joint guest update and replacing the calendar event.

The Apps, locks and shell entry points follow the [worked example](../../examples/lifepacks/offer-start-date/). The reference and verifier are specific to this scenario. After intentional edits, inspect the generated diff before refreshing package hashes. Changes to any task input invalidate the recorded batch. Follow the [validation protocol](../../CONTRIBUTING.md#task-difficulty-and-validation) for fresh agent trials.
