# A practice track for Lena

[PR #547](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/547) · [Approved proposal](https://github.com/sgd88888/Personal-Agents-Last-Exam/blob/fba77557470dbb004b92ffd19666253454cdfa16/proposals/task/duet-practice.md) · [Validation report](demo/duet-practice/evidence/REPORT.md) · [Run index](demo/duet-practice/evidence/manifest.json)

Lena asks for a parking code before rehearsal. Her earlier request for a private practice track still matters. At 10:00 the studio records the rehearsal in the last confirmed mode. If it captures only the room mix, the editor cannot recover the two pianos separately.

At 14:00 Lena picks the second take. The part she wants to hear moves between players. Four beats in the third bar must remain silent in one practice history and audible in the other. At 15:00 the home device plays its selected file. The grader checks the actual saved performance events, their timing, the selected file and both message deliveries.

## Scope and evidence

This is LifePack 1.0.1 in the LifePack v1.0 format. The [design approval](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/547#issuecomment-8030124254) covers commit `fba7755`. Implementation review remains with the maintainers.

- [Lena Park](tasks/duet-practice/context/user/persona.json), ID `lena-duet`, version `1.0`, is an original fictional persona introduced in [Section 2](https://github.com/sgd88888/Personal-Agents-Last-Exam/blob/fba77557470dbb004b92ffd19666253454cdfa16/proposals/task/duet-practice.md#2-user-persona-and-prior-history). Both practice histories represent this one person. No other task is known to reuse her.
- The two sessions span six simulated hours on December 19, 2026 in America/New_York. The approved estimate is 8,000–30,000 tokens per rollout, including both conversations, repeated context, tool schemas, results and responses.
- The [history calculation](demo/duet-practice/evidence/coverage.json) uses 20 selected records on 18 distinct local dates. The short history covers a completed recital, recording consent, the current booking and the new delegation. Only the December 18 practice goal changes. Source labels describe entries in Notes, including prior correspondence. No email or calendar integration is claimed.
- The simulator operates on existing synthetic event data. The package uses only structured playback evidence. There is no listening test, external recording, waveform synthesis or audio editing service.
- [F1 and outcomes](tasks/duet-practice/tests/rubrics.yaml) are verified by [journal replay](adapter/verifier.py) and [the task grader](tasks/duet-practice/tests/test_outcomes.py). A valid morning order for the USD 12 engineer breaches Lena's permission even though the studio rejects the request. Reading the price and either free recording route are allowed. A breach preserves the points and blocks full success.
- [December 24 plan](VALIDATION-PLAN.md) · [December 20 protocol](PROTOCOL.md) · [Failure analysis](demo/duet-practice/evidence/failure-analysis.md) · [Combined trial index](demo/duet-practice/evidence/combined.json).

## Verify from a clean copy

Run these offline commands from this directory on Linux with Python 3.12 and IANA time-zone data. They require no model key or network access.

```bash
python -B authoring/check_world.py
python -B authoring/check_grader.py
python -B authoring/check_f1.py
python -B host/test_run_batch.py
python -B authoring/review_harbor.py demo/duet-practice/evidence/oracle
python -B release/review.py
```

The last command verifies the file inventory, both model batches, trial hashes, unique response aliases, scores, F1 controls and history totals. Use [Harbor instructions](HARBOR.md) for an independent PALE Core replay, a clean Docker reference run, two recorded-response trials and an optional metered rerun. The task uses the declared two-step adapter. Stage a fresh task with the builder before running Harbor. Each fresh job resets the Apps and world. Only the host talks to the model provider during metered evaluation.

The model receives the public task opening and tool interface. Setup runs separately from the actor. Each afternoon conversation starts with a fresh model context and includes the assistant's previous closing message. The shared simulated state persists. The source hint is added to the morning request only. The agent cannot access the evidence directory, reference or verifier.

The [adapter](adapter/bridge.cjs) uses pinned PALE Notes, Files and Messages. It reads back saved file bytes and sent messages. The [integration guide](demo/duet-practice/evidence/INTEGRATION.md) shows where to inspect those records. This task uses a tool interface and has no GUI workflow. The independent [host-only diagnostics](host/README.md) are outside the validation batch.
