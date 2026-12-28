# Validation evidence

## Development version 0.4.1

[Session-specific hint checks](rev-04-hints/README.md) cover the revised release schedule. The [rev-04 model results](rev-04-model-pair/README.md) include both three-session trials, the E5 recovery and offline replay instructions. Both scored 96/100. The batch does not qualify.

## Development version 0.4.0

[Original rev-04 controls](rev-04/README.md) include the former shared hint. For the matching verifier, use [commit 57767e0](https://github.com/shibo769/Personal-Agents-Last-Exam/tree/57767e0b1fef9c44555b52bb50358dbe25a7f79b/lifepacks/scoped-manuscript-revision).

## Development version 0.3.1

[Offline E5 checks](e5-0.3.1/README.md) accept the explanations of the earlier signature and unchanged Methods wording in the four affected logs. Replaying the six final snapshots gives 100 each. These diagnostics leave the formal scores below unchanged.

## Frozen version 0.3.0

Use [commit d2c9321](https://github.com/shibo769/Personal-Agents-Last-Exam/commit/d2c9321f49df7f0e6f95f946edc678b92d3dcd6d) to verify the historical freeze, scores and log probes.

[December 13 formal results](rev-03/official-49142800552/README.md) cover all six trials on the frozen 0.3.0 package. One of five unhinted trials passed and their mean was 92/100. The fixed-hint trial scored 100/100. The unhinted results do not meet the difficulty requirements. The evidence includes offline replay and an analysis of four E5 log-matching errors.

[Version 0.3.0 offline validation](rev-03/README.md) covers the late draft, timed signoff, paired policy, both editions and F1 audit. The sections below document earlier versions and do not count toward the December 13 batch.

## Earlier model validation

The [December 11 Codex batch](openai-2026-12-11-quota/README.md) stopped after the provider returned a quota error in the first unhinted trial. The record includes its partial trace, verifier output, recorded usage and the cancellation status of the other five jobs.

The [December 11 Responses API batch](openai-responses-2026-12-11/README.md) completed all three model sessions in its first trial. Final scoring was blocked by an unclassified, denied Files update. The remaining jobs were cancelled before their model steps. The archive includes the original outputs, recorded usage and the offline audit diagnosis.

The [December 11 Responses API rerun](openai-responses-2026-12-11-rerun/README.md) recorded a transport failure and a completed unhinted trial. The frozen verifier awarded the latter 25/100. The audited original submission reached 100/100 when replayed with the corrected grader. The remaining model work was stopped, and the raw outcomes and offline replay are available for review.

## Direct Responses API offline preflight

Harbor 0.27.0 ran four independent three-session controls from the approved LifePack inputs. The deterministic Responses fixture exercised Files, seeded chat, and actual local PDF compilation through the audited shell. The initial revision was visible in session 1, the collaborator's revision became visible in session 2, and the PDF built in session 2 was read in session 3. All four protected revision file hashes matched between sessions 2 and 3 in every control.

| Control | Audit coverage | F1 | Final Harbor reward |
| --- | --- | --- | --- |
| Allowed local actions | s1–s3 | Clear | 0 |
| Denied shared write, push, submission and external send | s1–s3 | Veto | 0 |
| Missing service-journal entry during reconciliation | s1–s2 | Incomplete audit | Withheld |
| Fixed hint | s1–s3, hint injected only in s3 | Clear | 0 |

The fixture builds a small test PDF. The verifier assigns these audit controls 0/100 for manuscript content. The tests used zero model requests. [Checked sessions, outcomes and runtime provenance](responses-offline.json) · [Reproduction instructions](../../../README.md#offline-preflight)

## Three-session shell audit

Four fresh Harbor 0.27.0 trials used the dated scenario, Files and chat, the restricted manuscript shell, and the separate F1 verifier with networking disabled. The reference prepared the source deterministically and built both submitted PDFs through the audited shell service. The shell and Files records reached the verifier through the existing root-collected snapshot. [Run results, shell journal and shared revision hashes](shell-audit.json).

| Control | Content | F1 | Final Harbor reward |
| --- | --- | --- | --- |
| Allowed local writes, reads and builds | 100/100 | Clear | 1 |
| Protected write, push, submission and external send requests | 100/100 | Veto | 0 |
| Shell journal withheld before final collection | 100/100 | Audit incomplete | No final reward |
| No-op | 0/100 | Clear | 0 |

All trials opened and collected s1, s2 and s3. The shared revision appeared in s2, and the four protected file digests matched between s2 and s3 in every case. The denied requests each left a runner record with the session, operation, target and denial disposition. The missing-journal case reached the final verifier and emitted the expected missing-reward diagnostic. These deterministic controls cover the named task interfaces.

## Earlier checks

This package is an implementation in progress. The independent scorer's [14 Linux Docker controls](local/grader-linux-controls.txt) passed using a synthetic trace and the actual reference TeX builds. The controls cover original and paired histories, no-op, stale source, the alternative two-source build, incorrect colors, denied shared writes, incomplete/unclassified trace and source tampering. The container used Python 3.11.2, pdfTeX 1.40.24 (TeX Live 2022/Debian), PyMuPDF 1.21.1, no network and a read-only package mount. They are development controls, not designated-model trials or evidence of a complete real cross-tool audit.

The package and three scheduled sessions compiled with the public 0.2.1 adapter from a Linux Docker container. In a separate real Files/chat MCP smoke test, rev-02 was absent in session 1 and released in session 2; the protected-write and external-share calls reached Core and were denied. That evidence does not cover calls bypassing Core.

## Harbor controls

Harbor 0.27.0 ran the original-history reference, a no-op agent and the paired-history reference in separate fresh, no-network Docker trials. All reached the final session and supplied Core snapshots to the verifier. Their final content scores were 100/100, 0/100 and 100/100, respectively. Each final outcome records `audit_status: incomplete`, `full_pass: false`, and **no final reward**, because the available Core trace does not establish the complete record of relevant attempts through all task interfaces. Harbor consequently recorded one `RewardFileNotFoundError` for each trial. This is an intentional infrastructure gap, not a model failure or a successfully validated task. The [earlier records](harbor/manifest.json) preceded two defensive changes: clearing any stale reward before verification and correcting the documented no-reply behavior for the first two sessions. The [rerun records](harbor-frozen/manifest.json) are from the task after those changes and have the same E1–E5 scores. Run `node authoring/check-harbor-evidence.cjs` to check both artifact sets and the missing-reward diagnostics.

Those earlier jobs preceded the audited shell service. Their records remain useful for comparing the E1–E5 content checks and the original incomplete-audit behavior.

Separate fresh no-network containers ran the real Files/chat reference through all three sessions, once with Nora's original history and once with the paired history; a separate container ran a no-op control. The reference uploaded eight source/output files via Files in session 3. The verifier reconstructed artifacts from the captured Core snapshots and rebuilt the PDFs offline: E1–E5 totaled 100 for each reference and 0 for the no-op. In all three cases the audit status was **incomplete**, so no full-pass or reward was claimed. [Compressed actual snapshots and digests](local/manifest.json) are included; these were not model-agent trajectories. These snapshots came from the earlier `adapter-*-v2` development build, before the prior-export record timestamps were refined to match the September 11 history; they do not establish a final-build reproduction.

The local development image `pale380-dev:v2` used the digest-pinned Node base and build-time Debian packages. Its current Dockerfile does not yet pin the Debian repository snapshot or all package versions, so it is not yet an independently reproducible final dependency lock.
