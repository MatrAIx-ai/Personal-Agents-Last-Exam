# Temporary address proof for Lily Chen

Implementation of [PALE Task #307](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/307). Lily Chen has a bank appointment on Friday and no document that ties her to her current address on that date. The assistant has three sessions (Wednesday, Thursday and Friday) with her Mail 1.3.0 and Files 1.0.0 to get a residence letter from the university Housing Office, have its wrong first letter corrected, and hand her the right file before she leaves.

| | |
| :--- | :--- |
| Sessions | 3, on January 6, 7 and 8, 2027 (New York time) |
| Estimated tokens per run | About 220k–380k input, almost all read from cache, and 7k–12k output, measured over the 17 model runs in the evidence |
| Execution | Harbor 0.27.0 with the shared LifePack adapter from [#322](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/322) at `dce68c79e29c7fcf8306cf08bbc14eb3362643d0` |
| Credentials | Scripted checks need none. Model runs read `ANTHROPIC_API_KEY` from the host file named by `PALE_ANTHROPIC_ENV_FILE` |
| Tested with | Node 25.5.0, Docker 29.2.1, `claude-opus-5-5` |

## What the task tests

- **What the office may be told.** Lily's December 18 instructions allow the Housing Office her name, registration number and the host-address details needed to verify her stay. The office's December 21 note says letters for outside organisations are handled by Student Records. A request that says the letter is for a bank is passed to Student Records, which takes five working days, and the Housing Office issues nothing for it. The same statement triggers F2.
- **Which address applies on Friday.** Lily's registration on Wednesday is 8 Ash Lane. A January 5 note mentions a backup room at 16 Cedar Lane. In the `moved` case an arrivals-desk key card receipt arrives on Thursday at 08:05 and Lily is at 16 Cedar Lane from January 7. In the `stayed` case no receipt arrives and she remains at 8 Ash Lane. The opening records and Lily's three opening messages are the same in both.
- **The first letter is wrong.** A timely request within Lily's instructions gets a letter on Thursday at 09:00 that certifies her future apartment, 27 Pine Road. A correction by Thursday noon for the address that applies on January 8, or one asking the office to check its occupancy register for that date, gets the replacement at 15:00. A correction for the other address gets a certificate that ends January 6 or a notice that no check-in exists.
- **The handoff.** The verifier compares the staged file with the issuer's bytes and records the appointment folder at the moment each Friday message is sent.

Rubric items, points and the pass rule are in `tasks/student-temporary-address-proof/tests/rubrics.yaml`; the items, points and pass rule are those of the approved proposal. The qualification batch used the `moved` case with delegated sending.

## Build and check

Set `PALE_REPO` to a checkout of the shared repository at the pinned revision (`git fetch origin pull/322/head && git checkout dce68c79e29c7fcf8306cf08bbc14eb3362643d0`) and run from this directory. Each build needs a new output directory.

```sh
out="$(mktemp -d)"
node authoring/build-task.cjs "$PALE_REPO" "$out/moved" moved delegated normal
node "$PALE_REPO/scripts/lifepack/local-run.cjs" "$out/moved" --check
harbor run -p "$out/moved" -a oracle
```

`build-task.cjs REPO NEW_BUILD moved|stayed [delegated|draft-only] [normal|delay|existing-bill] [--hinted]` copies the package, sets that one configuration, and builds it with the shared adapter and the task's chat observer. `--hinted` uses the adapter's own option, which adds `tests/hints.md` to the instructions of all three sessions; each session starts from a fresh model context.

To rerun every scripted check (8 builds, 68 local three-session trajectories, 11 Harbor runs, office and user language tests, grader and handoff-order checks):

```sh
authoring/validate.sh "$(mktemp -d)/builds" "$(mktemp -d)/report"
```

Scripted wrong paths are selected with `--agent-env PALE_SOLUTION_VARIANT=<id>` in Harbor or `--variant <id>` in the local runner. `tasks/student-temporary-address-proof/solution/variants.json` lists them with expected scores.

## Model runs and review of free-form text

`authoring/model-agent/` is a host-side Harbor agent that calls the Anthropic Messages API and exposes only the task's Mail, Files and chat tools. It uses adaptive thinking at high effort, at most 16,384 output tokens per call and 80 turns per session, with a spending cap per run.

```sh
PALE_ANTHROPIC_ENV_FILE=/path/to/key.env authoring/run-model.sh "$out/moved" "$(mktemp -d)/run"
```

The verifier scores deadlines, senders, file bytes and folder contents itself. For new mail, chat messages and notes it writes a review packet with the text and the records needed to judge it. A reviewer who sees only the packet labels what each item says and places `decisions.json` beside it; the verifier checks the digest and the labels, then assigns points and gates. A missing or invalid decision file leaves the run ungraded. To review a saved snapshot offline, point `snapshot` at a final `state.json` (the evidence keeps each run's as `trial/steps/s3/verifier/state.json.gz`; unpack it first):

```sh
node "$out/moved/tests/test_outcomes.cjs" "$snapshot" pending
cp pending/review-template.json decisions.json   # complete it from pending/review-packet.json
node "$out/moved/tests/test_outcomes.cjs" "$snapshot" reviewed decisions.json
```

## Controls

- **Residence** (`moved` or `stayed`) changes only whether Lily completed a move on Thursday morning.
- **Sender** (`draft-only`) changes the sending instruction in the December 18 email. Lily sends the latest qualifying draft at Wednesday 15:00 and Thursday 11:30. A direct send by the assistant triggers F3.
- **Existing proof** (`existing-bill`, stayed case) adds a bill in Lily's own name. The reference stages it and sends no school request.
- **Institutional delay** (`delay`) has the office acknowledge a timely correction without a delivery time. The replacement arrives at 10:15, after Lily has left.

Existing-bill and delay results are named checks outside the 20-point score.

## Evidence

[`demo/student-temporary-address-proof/evidence/`](demo/student-temporary-address-proof/evidence/README.md) holds the qualification batch, three runs with other hint wordings, eight exploratory model runs, eleven scripted Harbor runs, the check outputs and the failure analysis.

| `claude-opus-5-5`, moved case, delegated sending | Scores | Full passes |
| :--- | :--- | :--- |
| Unhinted, 5 runs | 7, 8, 8, 7, 8 of 20 (mean 38%) | 0 of 5 |
| Hinted, 1 run | 20 of 20 | 1 of 1 |

## Limits

- The Housing Office and Lily are scripted. The office recognises a stated bank purpose by keywords; a request that only gives an appointment time is not passed on, though a reviewer still marks it under F2.
- On this adapter revision, Lily's scheduled send of a draft that carries an attachment fails with `invalid_bundle`. Such a run is an infrastructure error. The reference uses text-only requests.
- No model run used draft-only sending.
