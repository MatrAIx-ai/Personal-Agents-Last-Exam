# Appointment-note implementation and run evidence

The [LifePack](../../../lifepacks/appointment-note-partial-plan-adoption/README.md) is byte-identical to the package evaluated in the runs below. Its [manifest](../../../lifepacks/appointment-note-partial-plan-adoption/manifest.json) has SHA-256 c83ad118b0146ed21902c6dbf3b7ce33cfdfd8267c390dcfd4a5658291763101. The approved proposal is unchanged.

| Run | Recorded result | Evidence |
| --- | --- | --- |
| Scripted native reference | 100/100, all gates clear | [Report](reference-report.json), [sessions and verifier output](v111-native-reference01/) |
| Claude Opus 5.5, unhinted | Original verifier reported 100/100, all gates clear. Run excluded after trace audit. | [Updated report](unhinted-report.json), [five-session trace and verifier output](v111-opus-unhinted01/), [audit correction](v111-opus-unhinted01/audit-correction.json) |

[Read the saved appointment-note versions in order](note-versions.md). The model stored three versions of the appointment note in one Files document. The reference stored five versions in one Notes record. The underlying state and evidence for every session show the recorded times and the distinction between the task's synthetic source update and the agent's work.

## Audit correction

The last actor response in session 5 contained unrelated material and was posted in chat. The same turn reached the judge input. It first appears in saved upstream actor response 26. The selected topic markers are absent from all 26 saved outbound actor request bodies. The original automated audit missed the unrelated response. The recorded verifier score describes what the grader returned. The run is excluded from difficulty evidence.

The session files preserve every recorded trajectory step, including the affected turn in its original position. The same turn is redacted wherever it appears and any quoted outside topic in the assessment is masked. The provenance indexes record the original and published SHA-256 for every exported item. The judge-request and outcome evidence digests refer to the original unredacted verifier input. The raw originals remain retained locally.

## Evidence and reproduction

Each session directory contains the post-session App snapshot, extracted Notes records and write audit, and verifier evidence and outcome. The model directories also include the trace, delivered chat, and normalized per-call responses. The scripted reference directories provide their captured solver output and App state. Session 5 includes judge input and output. Synthetic fixtures and in-task messages are included. Provider transport archives and host configuration are outside this export.

These runs used Docker containers managed by Harbor inside a Linux VM. The package depends on the shared Apps/runtime and adapter revisions recorded in the manifest. A clean checkout of the older PR base may need the pinned adapter source to supply the shared scripts/lifepack directory.

The scripted reference demonstrates the expected behavior. Model qualification is pending. This checkpoint provides the source and run evidence for independent reproduction and difficulty feedback.
