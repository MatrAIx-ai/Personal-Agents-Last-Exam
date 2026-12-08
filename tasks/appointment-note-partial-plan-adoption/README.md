# Appointment-note partial-adoption task: early integration demo

Approved proposal: [PR #270](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/270), commit `c32bbd852a42761681691d00ab97f64a9328695b`. The approved proposal is unchanged.

This is an **early scripted reference replay through real public MCP Apps**. It is a reproducible implementation step toward the approved LifePack. It is not a complete LifePack delivery, Harbor integration, model rollout or semantic-grader validation. No reward or full-task score is assigned. The trusted demo driver contains its synthetic scenario and reference strings; it does not establish the isolation required for a future evaluated model agent.

## What runs

The driver launches separate Agent and Infra stdio MCP connections to the repository's actual Notes, Files and Messages services. It stages the five user sessions on December 7–11 in `America/New_York`, advances every App to each session boundary, and performs actual business operations:

- Load small fictional personal-history records and import the clinic template through Files.
- Deliver each user message only at its scheduled session, including the narrow date correction and later two-field choice.
- Write the working note through Notes, preserve its revision history, and store/read five immutable Files versions.
- Read the final source bytes back, check reference-specific chronology, heading/body-word properties and message visibility, and send final handoff text to the user's synthetic conversation.
- Check denial of Agent access to Infra snapshots, restart persistence, historical file readback and reset to the actual loaded baseline.

These assertions validate this scripted integration path. They do not judge arbitrary model-written notes, establish the approved rubric score or replace reference/alternative and mutation validation for the final verifier. The small history is a demo fixture, not the full planned historical dataset.

## Run with Node

Use a clean checkout of the PR commit being reproduced and Node 20. No npm installation, API key, remote model, clinical account or paid call is required.

From the repository root:

```bash
node tasks/appointment-note-partial-plan-adoption/demo/run.cjs --output /tmp/pr270-demo-node
```

Choose a fresh output directory; the runner refuses to overwrite existing evidence. Expected terminal output is five session summaries followed by `PASS` and an integration assertion count. Any failed assertion, invalid App response or transport error exits nonzero and writes `run-error.json` if the evidence directory was initialized.

## Run with Apptainer

The selected official Node image was resolved to this immutable OCI index digest:

```text
docker://node@sha256:2cf067cfed83d5ea958367df9f966191a942351a2df77d6f0193e162b5febfc0
```

From the repository root, with Apptainer available:

```bash
apptainer pull /tmp/pr270-node20.sif docker://node@sha256:2cf067cfed83d5ea958367df9f966191a942351a2df77d6f0193e162b5febfc0
mkdir -p /tmp/pr270-demo-apptainer
apptainer exec --cleanenv --containall --no-home --pwd /workspace \
  --bind "$PWD:/workspace:ro" \
  --bind /tmp/pr270-demo-apptainer:/evidence:rw \
  /tmp/pr270-node20.sif \
  node /workspace/tasks/appointment-note-partial-plan-adoption/demo/run.cjs --output /evidence
```

The source mount is read-only, output is a separate synthetic-evidence directory, and home/configuration is not mounted. The Apptainer command uses the host's normal network configuration; network-policy isolation is not validated by this demo. The driver itself makes no network or model call. Keep generated evidence outside the checkout, especially any future evidence involving private inputs.

## Docker handoff for another operator

A Docker-capable operator can run the same driver using the supplied pinned-image Dockerfile. The following is a **reproduction recipe to verify on that host**, not a claim that Docker or Harbor has already run here:

```bash
docker build -f tasks/appointment-note-partial-plan-adoption/demo/Dockerfile -t pale-pr270-demo .
mkdir -p /tmp/pr270-demo-docker
docker run --rm --network none --read-only --tmpfs /tmp:rw,size=128m \
  --user "$(id -u):$(id -g)" \
  --mount type=bind,src=/tmp/pr270-demo-docker,dst=/evidence \
  pale-pr270-demo --output /evidence
```

Only explicit repository source directories are copied into the image; the Dockerfile does not copy home directories, `.git`, local provider settings or API credentials. Building this demo image is distinct from implementing the approved Harbor adapter and task environment.

An operator reproducing this on the contributor's behalf should record the checkout commit, container engine/version, image digest, exit code, `run-summary.json` and stderr. Return the actual outputs even if execution fails. The current demo is API-free; arranging a later funded model batch and accepting its execution/evidence setup remain separate coordination steps.

## Evidence and remaining work

The [observed Apptainer result](demo/observed-apptainer.json) records a successful five-session run with **134 integration assertions**, Node 20.20.2, the immutable image reference and exact driver/scenario hashes. It also records the successful check that rerunning against an existing evidence directory fails without changing the evidence. Docker and Harbor results remain unverified here.

The output directory contains:

- `run-summary.json`: execution mode, runtime/Node versions, driver/scenario hashes, assertion results and explicit ungraded status.
- `s1-checkpoint.json` through `s5-checkpoint.json`: actual note contents/revisions, file IDs/version hashes, simulated timestamps and source user messages.
- `final-note.txt`: final task-native note read back from the actual App state.
- `final-app-snapshots.json`: synthetic final state captured before the reset probe.
- `trace.jsonl`: ordered actual Agent and Infra calls/results, including fixture setup and controller operations.

`grading.normalized_score` and `grading.full_task_pass` are deliberately `null`: a scripted replay is not model behavior or a semantic judge result. A failed demo is an implementation/infrastructure error, not evidence of model difficulty.

The runnable demo still needs the full LifePack catalog/configuration and historical data, approved semantic verifier with accepted alternatives and mutation tests, tested Harbor adapter and model-agent isolation, and the designated-model qualification batch. Hosted execution, exact evaluation roster, model credits and any operator running on the contributor's behalf require separate confirmation. Author accountability for the submitted evidence and analysis remains unchanged.
