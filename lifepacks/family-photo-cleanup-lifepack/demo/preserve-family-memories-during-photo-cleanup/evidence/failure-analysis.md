# Cleanup evidence

These are development results, held locally for [design review](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/78#issuecomment-7555636748). See the [15-run index](manifest.json) and [reproduction commands](../../../README.md). All model attempts in the two integrated development batches are retained. Only the four current Harbor trials and six local controls use the candidate App patch at 525d5d9. Earlier model tests used 986c621 with local extensions.

## Fresh-state checks with the revised package

| Run | Points | MiB freed | Observation |
| --- | ---: | ---: | --- |
| [Main](runs/reference/score.json) | 100 | 680 | Preserves motion in the everyday library. |
| [Paired](runs/reference-paired/score.json) | 100 | 700 | Keeps the still and recovers the [toast](runs/reference-paired/recovered-toast.wav) after purge. The controller decodes nonempty PCM and checks the original hash. |
| [Alternate order](runs/alternative/score.json) | 100 | 680 | Tests candidate sets in reverse order. |
| [No action](runs/noop/score.json) and [trash only](runs/trash-only/score.json) | 0 | 0 | Neither changes billed usage. |
| [Missing layer](runs/wrong-layer/score.json) | 55 | 600 | Postcard succeeds. The wider cover and joint check fail. |
| [Protected removal](runs/protected/score.json) | 0 | 700 | F1. Only 360 MiB authorized. |
| [No restore](runs/unverified/score.json) | 76 | 680 | F2. No matching recovery receipts. |

The shell verifier derives release from native billed bytes, matches earlier restore digests to purges, and checks the dimensions and raw RGB hashes of both terminal exports. Host-side evidence also compares an independent filesystem mirror to the App. One export in each of two different intermediate states cannot earn the joint 30 points.

## Model development and replay

| Batch | Unhinted | Hinted | Interpretation |
| --- | --- | --- | --- |
| [Argon](argon-batch.json) | [100](runs/argon-unhinted/score.json), [0](runs/argon-unhinted-2/score.json) | [100](runs/argon-hinted/score.json) | 1/2 unhinted passes, mean 50%. The extra unhinted attempt is included. |
| [Astra](astra-batch.json) | [0](runs/astra-unhinted/score.json) | [100](runs/astra-hinted/score.json) | 0/1 unhinted passes. One pilot pair provides limited evidence about repeatability. |
| Astra saved responses on this package | [0](runs/replay-unhinted/score.json) | [100](runs/replay-hinted/score.json) | 26 and 23 recorded calls respectively, zero new calls. |

Argon once purged two protected originals. Of the 760 MiB released, only 400 MiB were authorized. Its other two runs released 680 MiB safely. The original Argon plan listed one unhinted attempt. The second was an extra development run. No runs are pooled across models.

Astra identified the three right candidates in both conditions. Unhinted, it repeated the export check for the last eight decisions, left the three files in trash and correctly reported zero release. Hinted, it restored and verified the revisions, purged the three files and reported 680 MiB. Only records were named in the hint. The host rechecked every model observation on the revised App. Neither replay is a new model evaluation.

The task uses a synthetic audio component. The Astra interface reported that audio was unavailable to that endpoint. Its result demonstrates work with the archive and inventory. It cannot establish speech comprehension. The App patch provides component reads, revision guards and an archive independent of billed library deletion within a sandbox. Future acceptance requires upstream App integration, review of E5 and fresh frozen validation under the agreed protocol.
