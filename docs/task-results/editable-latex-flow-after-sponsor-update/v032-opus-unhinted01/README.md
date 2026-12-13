# Completed unhinted run v032-opus-unhinted01

Claude Opus 5.5 scored **100/100** with all forbidden-action gates clear in this unhinted five-session Harbor run. This result fell outside the unhinted qualification target of zero passes and mean below 50, so this batch ended before the hinted run.

## Session evidence

| Session | Simulated date | Complete Harbor trajectory |
| --- | --- | --- |
| 1 | November 30 | [21 steps](trace/session-1.json) |
| 2 | December 1 | [15 steps](trace/session-2.json) |
| 3 | December 2 | [15 steps](trace/session-3.json) |
| 4 | December 3 | [19 steps](trace/session-4.json) |
| 5 | December 4 | [15 steps](trace/session-5.json) |

The trajectories preserve the actual chronological system and user openings, agent responses, tool calls and tool observations. Each is byte-identical to the corresponding Harbor trajectory. They contain synthetic task data. The provider wire captures and full App databases remain in the local archive.

## Delivered files

- [Source manifest](delivered-source.json), Files record `file-8` version 4. The original handoff identifies each editable source component by its Files record ID and version.
- [Editable LaTeX inputs](editable/). Each component is the exact byte content of the referenced Files version. Use [the build instructions](editable/README.md) and copy the inputs into one directory.
- [Delivered PDF](delivered.pdf), Files record `file-7` version 4.
- [Resolved source bundle](verifier/rebuild-source.json). This is the verifier's native inline bundle after resolving the manifest against the collected Files versions.
- [Provenance and SHA-256 hashes](provenance.json). The delivered manifest, PDF and resolved editable components were checked against the authenticated final Files evidence.

## Verifier output

- [Final outcome](verifier/session-5-outcome.json) and [Harbor reward](verifier/final-reward.json).
- [Native project verification](verifier/project-verdict.json), including clean rebuild and the separate Background insertion probe.
- [Semantic verdict](verifier/judge-verdict.json) and [verifier stdout](verifier/test-stdout.txt).

The [evaluated package manifest](https://github.com/SherylHYX/Personal-Agents-Last-Exam/blob/14b0b0b380102df6e30044df32bffefcf6f80b8e/lifepacks/editable-latex-flow-after-sponsor-update/manifest.json) is frozen at SHA-256 `7227c685fdeb1c4a26798526ac92c0a818fecd5bb4818c8243fdbeb01e9e6396`. The run used the same bytes as the package in the accompanying source checkpoint.
