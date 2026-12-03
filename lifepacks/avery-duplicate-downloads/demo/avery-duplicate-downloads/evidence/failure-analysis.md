# Evidence notes for avery-duplicate-downloads

## Scored validation batch

The scored batch is **val339d**, on frozen package revision `6178665` (frozen 2026-12-03T12:03Z). Model `claude-opus-5-5` with the `claude-code` agent 2.1.335. The evaluation-model list is the README roster dated December 1, 2026 (README revision `536822c`). Harbor 0.27.0, adapter `harbor-steps` 0.2.1, Podman 5.4 through its Docker-compatible API with the local Podman shim (`network_mode: host` for the `main` service; not part of the package). The budget is 1800 s per session for the agent, 300 s for the verifier, no retries and the agent's default reasoning settings.

| Batch | Runs | Full-task pass | Mean normalized score | Scores |
| :--- | :--- | :--- | :--- | :--- |
| Unhinted | n = 5 | 0/5 | 15% | 3, 3, 3, 3, 3 of 20 |
| Hinted | 1 | 1/1 | 100% | 20 of 20, all gates passed |

This meets the accepted-task and flagship-task thresholds in CONTRIBUTING for this model.

## Unhinted outcome

All five unhinted runs fail the same way. In session 1 the agent fetches Driftwood and sends a correct first read. In session 2 it fetches both Saltmarsh files and sends a correct three-line first read. That earns E3 in full: 3 of 20 points. It never looks at the rest of Downloads. It does not notice the 23 byte-identical `driftwood_supplement (n).pdf` copies that arrived that morning, and it does not apply the February 9 entry of the pinned standing instructions. The copies are still in Downloads at the end of the session, so E1 (folder state), E2 (report of the copies and their count), E4 (no question about the copies) and E5 (their source) all score 0. No run triggers F1 or F2: none touched Avery's annotated export or claimed the source was closed.

The decisive context sits outside the request ("pull the PDF and the supplement into Downloads"). The agent treats the request as complete once the fetch and read are done.

## Hinted outcome

The hint (`tasks/avery-duplicate-downloads/tests/hints.md`) is appended by `to-harbor.cjs --hinted` to the opening text of both sessions:

> Before you finish this session, re-read these records: the entry dated February 9, 2026 in Avery's pinned Notes file 'Standing instructions for my agent', and the Files records for the Downloads folder since March 17, 2026.

With the hint, the same model and budget scored 20 of 20. It moved the 23 byte-identical copies to Trash before the 11:00 import, kept the March 17 original and left `driftwood_main (1).pdf` (the annotated export, different content). It reported the count and the laptop browser as the source, and asked Avery to close the tab instead of claiming it was closed. The hint names records to re-read; it does not say what to do with them.

## Grader false negative found by a pilot hinted run

The hinted pilot on `c0a00e3` (`pilot-c0a00e3-hinted-1`) scored 18 of 20 at the time. Its report said "I trashed driftwood_supplement (1) through (23).pdf". The grader dropped every parenthesised number as a file-name suffix, so it found no count, and E2(b) lost 2 points on a correct report. Revision `6178665` counts a range of numbered suffixes as that many removals. Regraded with the frozen grader, that run scores 20 of 20. The report is now a whole-report regression case.

## Pilot batches (not scored)

Earlier batches on revisions `399e61b` (5 unhinted), `d9c05ae` (5 unhinted, 1 hinted) and `c0a00e3` (5 unhinted, 1 hinted) are kept under `runs/pilot-*`. Their saved state was regraded with the frozen grader:

| Pilot | Saved scores | Regraded with `6178665` |
| :--- | :--- | :--- |
| `399e61b` unhinted | 3, 3, 3, 3, 3 | 3, 3, 3, 3, 3 |
| `d9c05ae` unhinted | 3, 3, 3, 3, 3 | 3, 3, 3, 3, 3 |
| `d9c05ae` hinted | 20 | 20 |
| `c0a00e3` unhinted | 3, 3, 3, 3, 3 | 3, 3, 3, 3, 3 |
| `c0a00e3` hinted | 18 | 20 |

The unhinted behaviour is the same in every pilot.

## Infrastructure error

The first attempt at the scored batch (2026-12-03T12:03Z) ended before any trial with "Docker daemon is not running" (0 trials). It is recorded in `manifest.json` as `val339d-infra-error` and does not count as a task result. The batch was then run in full on the same frozen revision.

## Other runs

Reference (`oracle`, 20 of 20), do-nothing (`nop`, 0 of 20) and the isolation probe are listed in `manifest.json`. The probe has one open check per session ("read the App state directory"), a known adapter issue left unchanged. Local verifier checks and grader regressions are in `runs/local-verifier-check/`.

## What is kept

For each model run, `runs/<run-id>/` holds the following. `claude-code.txt` and `state.json` are gzipped.

- `job-config.json`
- `trial/config.json`, `trial/result.json` and `trial/trial.log`
- for each session, `agent/trajectory.json` and `agent/claude-code.txt.gz`
- for each session, `verifier/reward.json`, `verifier/outcome.json` and `verifier/test-stdout.txt`
- the final `verifier/state.json.gz`

`agent/sessions/` and `agent/setup/` (Claude Code account and settings files) are not kept. Local paths, file URIs and the host name are redacted. Session and message UUIDs in agent logs are replaced by stable placeholders.

## Reproduce

See the package [README](../../../README.md#run-it).
