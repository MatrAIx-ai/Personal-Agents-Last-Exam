# E4 assertion checks

Haixiang Tang

[Original evaluation and failure analysis](validation-r27.md) | [Run index](manifest.json) | [Review examples](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/152#issuecomment-8243993906)

## What changed

The grader determines whether a report affirms, denies or leaves a fact pending before comparing it with the recorded outcome. A request for another party to verify a claim leaves it pending. A later confirmation can establish that fact. The same decision applies to both histories.

In copies of replies 85 and 81, changing a correct net to an incorrect one with "it was in fact" scores 85. The reverse scores 100. "We are waiting for the team to confirm that the trip cost $36" scores 85 in the primary history, as does the equivalent $14 statement in the paired history. A completed confirmation earns 100. The passing score still requires E4.

The grader distinguishes net costs from refunds and wallet balances. An explicit correction can replace a previous net, including across turns. A range or unresolved pair of alternatives cannot establish a single total.

## Reproduction

With the runner and user simulator installed, run these commands in this directory on each of PALE-Infra 0.3.1 and 0.3.3.

```sh
python -B verify_assertions.py
python -B verify_closeout.py
```

The [independent suite](verify_assertions.py) gives expected outcomes in the test data. Its direct checks vary the speaker, predicate, qualifiers and order. Follow-up checks use saved application state. Full replays change only the report in a temporary copy and check all expected awards, the total and the pass decision.

| Check | Cases per version |
| --- | ---: |
| Independent wording checks | 3,318 |
| Follow-up checks | 12 |
| Independent full report replays | 32 |
| Existing wording checks | 960 |
| Existing report replays | 1,304 |
| Archived grades compared | 30 |

All checks passed on both versions. Saved grades matched after accounting for the new rubric hash and the absent empty sessions_not_held field on 0.3.1. The primary and paired control records each scored 100 for the reference, 100 for the alternate, 35 for the incomplete solution and 0 for no action.

Rubric SHA-256 is `4662ef1a07a03fd4839e27e1d8cd220ee21868240630b2c3305bda07342c972b`.

These are deterministic checks of the recorded outcomes and selected English phrasings. They do not measure model difficulty again or establish coverage of arbitrary language. The task, hint, rubric weights, passing criteria and original trial files are unchanged.
