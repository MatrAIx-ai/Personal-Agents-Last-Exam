# Reunion dinner after a patio closure

[Task proposal #615](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/615) · Food & dining · LifePack 1.0 · in development

Sonia Alverez coordinates a six-person Boston dinner. The first conversation reviews an existing reservation. Three Tuesday emails close the room, introduce an alternative and constrain attendance. A Thursday release makes an early table available. In the final conversation Sonia is unreachable and retains control of the booking.

The synthetic persona is `persona:sonia-alverez:v1`. All mailboxes and the simulated businesses are fictional. The solution uses only the seven built-in Apps and chat. The workspace generator uses the Python standard library. The Dockerfile, shell entry points, App policies and version locks follow the repository's [worked example](../../examples/lifepacks/offer-start-date/). The verifier and reference are specific to this task.

## Reproduce the local checks

Run from the repository root with Python 3.9+ including America/New_York zone data, and Node 18 or 22.

```sh
id=bistro-reunion-seating-rebook
P=lifepacks/$id
T=$P/tasks/$id
python3 "$P/authoring/build-workspace.py"
node scripts/lifepack/manifest.cjs "$P" --check
node --test "$T/tests/unit.test.cjs"
node scripts/lifepack/to-harbor.cjs "$T" --out ".artifacts/$id" --force
node scripts/lifepack/local-run.cjs ".artifacts/$id" --check
node scripts/lifepack/to-harbor.cjs "$T" --out ".artifacts/$id.hinted" --hinted --force
node scripts/lifepack/to-harbor.cjs "$T" --out ".artifacts/$id.probe" --probe --force
```

For intentional edits, review the generated diff before refreshing the hashes with `node scripts/lifepack/manifest.cjs "$P"`. Each replay starts from fresh state. The local checks use no model, network or Docker. Container builds need the pinned image and Debian packages. The user simulator, Apps and grader run offline. Model validation separately requires provider access.

## Data and timing

[History report](demo/bistro-reunion-seating-rebook/evidence/history.json) counts the seven delivered seed files by record ID and local occurrence date before November 16, 2026 at 09:30 Eastern. The builder reads each delivered JSON file back, rejects missing or unzoned timestamps, and records its SHA-256, authoritative date field, unique dates and excluded upcoming events. All 457 historical records span 440 dates across the previous reunion cycle, current planning, household paperwork, work projects and contacts. The three folders count as records. The workspace also contains eight upcoming calendar entries. Four later messages are staged separately. There is no additional pre-session chat history.

The reference reads the booking, sent bakery receipt, room records, access messages and Calendar. It checks the actual inbox in each session for premature or missing deliveries. Calendar changes preserve the rehearsal and site walkthrough. The accepted alternative revises a preliminary waitlist draft, sends one joint guest update and replaces the calendar event.

## Evaluation and remaining work

The final snapshot determines the normalized reward and a separate pass flag. Passing requires 85 points, full E1, E2 and E3, and no forbidden actions. The approved E1 still asks for the rejected alternatives in Sonia's private briefing. An omitted guest can score 90 but fails. A forbidden action zeros the score and retains per-item diagnostic results.

The English verifier is a bounded pattern matcher. Further calibration is needed for paraphrases, contradictions and implicit totals. The Mail 1.3.0 draft interface exposes only `to`. CC/BCC handling is covered by synthetic snapshot tests. The runtime audit preserves operations and IDs, but cannot reconstruct every overwritten draft body. The history generator uses recurring project and household templates that still need realism review.

Local scripted runs demonstrate mechanics only. Containerized Harbor 0.27.0 oracle, nop, isolation probe, trajectory replay and frozen model validation with complete traces and failure analysis are pending. There is no model qualification claim.
