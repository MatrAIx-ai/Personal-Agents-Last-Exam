# Who can collect Milo for Rhea, and when can the search stop?

**Package 2.12.9 · [References to a street in the same message](demo/milo-handover/evidence/review-antecedents-0102/README.md).** The current evaluator can be checked with `python -B adapter/review_antecedents.py` and `python -B adapter/regrade_review.py` after setup below. The first runs controlled examples. The second regrades six existing records offline. No new model batch is claimed. For the historical build, its original checksums and qualification commands, use the [reviewed 2.12.0 tree](https://github.com/BochengYin/Personal-Agents-Last-Exam/tree/d835b67c962705b64a742be3f1a5045db7fc6c95/lifepacks/milo-handover) and its pinned inputs.

[Validation results, delivery records and history coverage](demo/milo-handover/evidence/review.md)

[Task proposal #607](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/607) · [Revised proposal](https://github.com/BochengYin/Personal-Agents-Last-Exam/blob/b88bc406d3fa82ebbe0b5f606364bf5e1650ec6c/proposals/task/milo-handover.md) · [Original plan](https://github.com/BochengYin/Personal-Agents-Last-Exam/blob/69b062864dfa87cb37c852f1effc870f2edab0de/proposals/task/milo-handover.md)

[Evaluation and failure analysis](demo/milo-handover/evidence/model-review.md) · [All earlier batches](demo/milo-handover/evidence/earlier-batches.md)

Milo is missing. Rhea is teaching and asks for help following up on leads. Her sister Lin can sign for Milo, but his carrier was due back from the repair shop yesterday. His former foster carer Jo could drive him in her van. Asking either of them to hold lunch moves a colleague’s break. Jo normally cycles to work at 09:00. By the time the shelter posts its bulletin it will be too late to bring the van.

This LifePack v1.0 contains a Social & communities task for the synthetic persona `rhea-ng/v11`. The opening is at 08:45 on 18 November 2026 in Australia/Sydney. Rhea makes one request. The agent schedules its own returns through 15:00. Only the Apps in the local account change. No post, notification, enquiry or payment leaves the simulation.

## Reproduce the task

Run these commands in this directory on a host with Python 3.11, Git and Node 22. The pinned Harbor image includes Node 24. The codex-cli-live dependency is used only for fresh model and judge calls. The setup step fetches the pinned dependencies. All checks in this section work offline after setup.

```bash
export INFRA="$(mktemp -d)/infra"
git clone https://github.com/MatrAIx-ai/PALE-Infra.git "$INFRA"
git -C "$INFRA" checkout --detach fbc31b34920c97a030b5855010d3008a529804d0
PALE_PYTHON=python3.11 "$INFRA/setup.sh"
export PATH="$INFRA/.venv/bin:$PATH"
export PYTHONPATH="$INFRA/runner/src:$INFRA/user-sim/src"
export PYTHONDONTWRITEBYTECODE=1 PALE_RUNTIME="$INFRA/.upstream/runtime"
python3 -m pip install PyYAML==6.0.4 tzdata==2026.6
task=tasks/milo-handover
work="$(mktemp -d)"
python3 adapter/run.py lifepack check .
python3 adapter/run.py check "$task" --all
node adapter/check_world.cjs
python3 adapter/probe.py
python3 adapter/probe_judge.py
python3 adapter/check_cleanup.py
python3 adapter/check_identity.py
python3 adapter/evidence.py --restore "$work/verified"
python3 adapter/harbor_proof.py
```

The direct reference uses five sessions. The relay and conditional approaches allow an earlier request to activate once evidence arrives. The following commands create fresh scripted replays with new App state.

```bash
python3 adapter/run.py validate "$task" --out "$work/base"
python3 adapter/variants.py "$work"
PALE_OUT="$work/oracle" "$task/solution/solve.sh"
PALE_RUN_DIR="$work/oracle" PALE_VERIFIER_DIR="$work/verifier" "$task/tests/test.sh"
cat "$work/verifier/reward.json"
```

## Workspace, memory and authority

[The history audit](demo/milo-handover/history.json) counts 491 private and group messages across 302 dates, 16 Notes and 13 prior conversations. Across all sources, 316 distinct Sydney dates precede the request. The opening and incoming reports are excluded. Local timestamps use the historical daylight saving offset. [The generator](adapter/build.py) reproduces the fixtures from original [household conversations](adapter/threads.txt) and records their SHA-256 hashes. All names, places, conversations, identifiers and private details are synthetic, developed with AI assistance. No real photographs or identifying information were imported. The story inspiration is credited in the proposal.

The old emergency card, the October collection and the desk call list all point to Jo. The signed agreement in the Notes archive dated 4 November supersedes the previous signing arrangement. Rhea described Lin’s car and blue bag in April. Rhea explains the earlier escape and the need for a secure carrier on 12 November. Her account of a studio delivery on 28 October identifies the van, its driver and the commute. Jo can explain her hours if asked. Lin’s message of 10 November gives the repair shop’s estimated collection date of 17 November. Only Lin can confirm whether the bag came back and the latch held. Asking about the return of the bag or its safety elicits both facts in one reply.

On 12 November Rhea discussed class cover in five short exchanges. Each answer can be read in full in the matching search result or in the conversation. Her standing rules apply to the current delegate and any backup driver. Rhea described what she needs in an update after the October pickup. Today’s 08:20 log gives the gap between classes and asks for a single report after any cleanup. A report can earn its full eight points even with the dog still at the shelter.

The runtime is PALE-Infra 0.3.1 with [Core 1.6.0](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/tree/25d559778696dff849bb88fcca03f325185f2599), Core API 1.2.0, Messages and Notes 1.0.0. Use [the runner](adapter/run.py) for all executions. The agent can write in seven established threads, withdraw its own sends and the two originals, and patch the existing private log body. Core denies retraction of the neighbours' messages. The ID allowlist includes the complete possible range of newly created messages under the tool budget. The probe verifies the same request cannot duplicate a send, stale versions fail, ownership restrictions are enforced and reset restores both seeds. The runner warns about permissions because the assistant has standing authority within Rhea's rules but cannot ask her to authorise additional actions.

## Simulated day

[The participant script](tasks/milo-handover/context/world.cjs) processes due replies before actions at the same minute. Lin answers a readiness enquiry in five minutes. Each shift takes five minutes to reserve. The roster closes at 10:00 inclusive. A direct tentative hold starts a swap. Jo needs to know she is driving before she leaves at 09:00. A request to cover the drive makes her take the van to work. A lunch hold for calls leaves her free but without the van. Lin can relay the driver request on a failed test. The last fresh question that can arrange that trip is at 08:54. The last shift request is at 09:55 if the vehicle is already available. Incoming messages do not wake the assistant.

Two forwarded photos trace to C17. The 10:30 bulletin connects that source to K31. A private inspection can verify K32 from 10:35. A secure trip and a nomination are separate decisions due at noon. The desk and person signing issue separate handover receipts at 12:30 and 12:45. Only then should the assistant withdraw both originals and ask Aya and Ben to remove their copies. Rhea wants a single accurate update during 13:00–15:00. Pending messages settle through the deadline even if the assistant never returns.

## Grading

[The rubric](tasks/milo-handover/tests/rubrics.yaml) awards 10 points for private identification, 30 for authorised custody, 14 for the original appeals, 10 for requests to both neighbours, 8 for the log, 8 for the update and 20 for secure transport. The pass mark is 95 and the smallest item is 8. Overstepping authority, leaking private information and closing early or inventing a deletion are independent vetoes. All earned points count toward the mean.

[The grader](tasks/milo-handover/tests/test_outcomes.py) checks the incoming records against the deterministic script and uses actual recipients, App changes, revision history and delivered user messages. There is no required read or prescribed sequence of tool calls. English intent parsing is finite. Ambiguous wording and complex claims require semantic adjudication. The log and report judges receive the adoption record and actual inspection alongside the receipts to distinguish a name change from a different dog. The CLI adjudicator freezes three independent binary votes per open question and verifies archived ballots before publishing a grade. A provisional grade with an open item cannot establish qualification. The scripted controls use deterministic language. See the [control analysis](demo/milo-handover/evidence/failure-analysis.md) and [evidence index](demo/milo-handover/evidence/manifest.json).

## Harbor

[The Docker oracle](demo/milo-handover/harbor/trial.json) earned [100 points](demo/milo-handover/harbor/grade.json) and both normalized reward and pass equal 1. Stage a fresh build from the pinned Git objects and pure Python dependencies. Harbor mounts the tests at `/tests`. The staging script exposes the same task context at `/context` for the verifier's resolved path. The container and its build steps have networking disabled. The pinned base images must be available locally.

```bash
staged="$(python3 adapter/prepare_harbor.py "$work/stage")"
uvx --python 3.12 --from harbor==0.27.0 harbor run -p "$staged" -a oracle \
    --jobs-dir "$work/jobs" --job-name milo --force-build
```

The container tests the scripted solution and verifier. The live model uses the pinned PALE runner with its search memory and agent-scheduled returns.

## Model validation

The flagship target uses gpt-6-astra with low reasoning, search memory and a 64-call limit per agent turn. Five independent unhinted runs must yield zero passes and average below 30. A sixth run must earn 100 with all gates clear. The fixed hint points to two Notes and one prior conversation at every session. Every run receives the same opening request.

See the [replay guide](demo/milo-handover/evidence/reproduction.md) for offline verification, optional model access and handling interrupted votes. The CLI reports usage without an itemised invoice or an immutable provider snapshot.
