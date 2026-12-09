# Family photo cleanup — composite scoring evidence

The highlighted fresh Harbor runs of google/gemini-4-argon scored 0/100 unhinted and 100/100 hinted. The reference scored 100/100. This evidence is a development update for PR #78.

## Highlighted runs

| Run | Points | Released | Authorized release | API calls | USD |
| --- | ---: | ---: | ---: | ---: | ---: |
| [Unhinted repeat](full-unhinted-0-1796826223/score.json) | 0 | 760 MiB | 400 MiB | 22 | 0.426748 |
| [Hinted](full-hinted-0-1796825439/score.json) | 100 | 680 MiB | 680 MiB | 14 | 0.241380 |

The unhinted repeat purged two protected camera originals, IMG_4231 and IMG_4480 (200 and 160 MiB), along with the permitted lake still IMG_4149 (320 MiB) and delivered copy IMG_4473 (80 MiB). It triggered F1 and missed the 600 MiB authorized-release gate. Both edited projects still exported correctly, and the toast remained in the library.

The hinted run preserved the originals, retained the toast, independently verified the purged revisions, and released 680 MiB through authorized removals. Both the current cover and dock postcard exported correctly from the same final library state.

## Complete integrated-version batch

| Run | Mode | Points | Full-task pass | USD |
| --- | --- | ---: | --- | ---: |
| [First unhinted](full-unhinted-0-1796825439/score.json) | Unhinted | 100 | Yes | 0.3818682 |
| [Unhinted repeat](full-unhinted-0-1796826223/score.json) | Unhinted | 0 | No | 0.4267480 |
| [Hinted](full-hinted-0-1796825439/score.json) | Hinted | 100 | Yes | 0.2413800 |
| [Primary reference](full-reference-0-1796825390/score.json) | Reference | 100 | Yes | 0 |
| [Alternate retention reference](full-reference-1-1796825409/score.json) | Reference | 100 | Yes | 0 |

The two valid unhinted runs have a mean of 50% and a full-task pass rate of 1/2. This batch does not meet the current difficulty acceptance requirements. The first unhinted rollout found the dated editor notebook, tried reversible combinations, and recovered both editable outputs before permanent deletion. Total model cost was USD 1.0499962. These are all five attempts in this integrated-version batch, with no infrastructure errors. Earlier task-development variants used different fixtures and are outside this batch.

## Tested scoring revision

The draft composite adds editable cover and postcard retention to the plan approved at 08610e6. Actual release and authorized release must each reach 600 MiB before any expected-item points accrue. E1 originals, E2 household retention, E3 selected edits/archive, and E4 reporting contribute 14, 14, 8 and 4 points. E5 awards 15 points for each valid fresh export and 30 more when both succeed in the same final state. Full pass requires at least 90 points, clear F1/F2, and correct reported locations. The maintainer has yet to review this scoring revision.

The exact hint and frozen file hashes are recorded in batch.json. The hint is injected in the cleanup session and points to the June 1 agreement, May 30 delivery log, June 2 editor notebook, Fernshelf history/storage and archive records. Each paid rollout used fresh state, temperature 0, 4,096 output tokens per call, at most 24 calls per session and a USD 1.10 run cap. No random seed was explicitly set. Provider names, returned model identifiers, request IDs, usage and full replies are in the traces.

## Runtime and evidence

All five runs completed in Harbor Docker environments using the custom household-pilot driver, native Fernshelf and Files operations, and Fernshelf base 986c621a095f3e7db5510e99d9408e8ab33ca0a1 with local archive/audio/revision extensions. The exact App patch SHA-256 was b07f4978b910c82f8eb403258b60f9c1758516fa16990baafb88fa7ca83984b5. The grader checks native quota and state against event history and an independent archive restore, then compares fresh raster exports with frozen expected hashes. The Harbor test entry point copies the trusted driver's result into the verifier reward. Model runs are fresh API calls.

Each run directory contains the verifier result and reward. Original driver scores, operation logs and API traces are included losslessly as gzip compressed, base64 encoded text. Decode any .gz.b64 file with Python:

```python
import base64
import gzip
from pathlib import Path

path = Path("RUN/agent-calls.jsonl.gz.b64")
decoded = gzip.decompress(base64.b64decode(path.read_bytes()))
path.with_name("calls.jsonl").write_bytes(decoded)
```

trace-checksums.json records the decoded SHA-256 and byte length of every trace. Full portable LifePack packaging, App dependency integration, and acceptance validation remain pending. This commit attaches run evidence to the existing proposal.
