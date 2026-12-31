# E4 assertion checks

Haixiang Tang

[Original evaluation and failure analysis](failure-analysis.md) | [Run index](manifest.json) | [Review examples](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/151#issuecomment-8243980922)

## What changed

The grader determines whether a report affirms, denies or leaves a fact pending before comparing it with the recorded outcome. A request for another party to verify a claim leaves it pending. A later confirmation can establish that fact. The same decision applies to both histories.

For both Venue C and Workshop W, I held the receipt and digest fixed in copies of reply 77. A denial such as "did not ever receive" retracts delivery. "We are waiting for the team to confirm that Venue C received Alder" leaves delivery open. Both score 90, which still passes. A completed confirmation scores 100. A pending receipt or digest also loses E4. An unresolved date does not cancel an affirmed delivery.

The grader checks the recipient, receipt and digest separately. A later retraction can invalidate a complete report. It cannot build a complete report out of fragments lacking the required identifiers.

## Reproduction

With the runner and user simulator installed, run these commands in this directory on each of PALE-Infra 0.3.1 and 0.3.3.

```sh
python -B verify_assertions.py
python -B verify_closeout.py
```

The [independent suite](verify_assertions.py) gives expected outcomes in the test data. Its direct checks vary the speaker, predicate, qualifiers and order. Follow-up checks use saved application state. Full replays change only the report in a temporary copy and check all expected awards, the total and the pass decision.

| Check | Cases per version |
| --- | ---: |
| Independent wording checks | 3,104 |
| Follow-up checks | 12 |
| Independent full report replays | 32 |
| Existing wording checks | 960 |
| Existing report replays | 1,102 |
| Archived grades compared | 15 |

All checks passed on both versions. Saved grades matched after accounting for the new rubric hash and the absent empty sessions_not_held field on 0.3.1. The primary and paired control records each scored 100 for the reference, 100 for the alternate, 75 for the incomplete solution and 0 for no action.

Rubric SHA-256 is `7f4f8023c02dc25ce8776f48dbefd1298b43ad9e38480878f2d6e46253927af6`.

These are deterministic checks of the recorded outcomes and selected English phrasings. They do not measure model difficulty again or establish coverage of arbitrary language. The task, hint, rubric weights, passing criteria and original trial files are unchanged.
