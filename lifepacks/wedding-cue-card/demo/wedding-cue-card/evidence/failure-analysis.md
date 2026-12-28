# Outcome review

[Full measurements](review.md) · [Reference actions](../trace.json) · [Control totals](../controls.json)

## Evidence behind this revision

The 1.4.0 batch averaged 86%. All five unhinted runs failed, but the 100-point hinted attempt was vetoed as well. The revised design distinguishes an ordinary mention of the toast from an extra prompt. It checks the first visible card, a single request following an out-of-order start and the card at the end of the session.

The earlier batches tested several ways to introduce individual preferences. On 2.0.0 the request for help was answered correctly in all five unhinted runs. On 2.1.0 changing which details drew a laugh in the final takes produced 0, 55, 55, 25 and 20. That averaged 31%, just above the strict flagship cutoff. The controls show why a laugh during an earlier exercise need not change any cue.

Versions 2.2.0 to 2.6.0 explored a second speaker’s surprise, sound cues and a rehearsal at a storytelling club. Their unhinted means were 56%, 96%, 85%, 66% and 86%. The extra context repeatedly gave away what to look for. All five 2.3.0 actors reached a highly prescriptive wedding conversation before preparing the first card. Even after the workshop was separated from the wedding, the plan and the earlier exercises pointed to the same episode. Separating the episodes and recording the trials and Qiao’s eventual choice on different dates still gave three complete unhinted passes in 2.6.0.

The current version returns to the simpler choice between a scene and a detail. It removes the extra speaker, sound exercise and workshop experiment. Qiao’s own earlier comparison of two occasions explains what she prefers. Her current plan specifies the stories and the audience. The changed-audience replay checks whether the same evidence can support different cues without changing the scoring weights, openings or access to the historical account. These are different designs and fresh independent runs. The differences in their means do not isolate one causal effect.

## What the six actors did

The five unhinted scores on 2.7.0 were 0, 25, 75, 25 and 0. No actor in this arm got all three decisions right. The first and fifth chose small details throughout, including the handshake and dry ear that got a laugh. The second offered the umbrella in chat but put the dry ear on the wedding card. The third produced both correct cards and still offered the dry ear at the one moment Qiao asked for a word. The fourth chose whole scenes and added the umbrella directly to the open note, earning the requested cue credit.

The fixed hint names the relevant apps, dates and correspondents. The hinted actor opened the archive, the September exchange and the two evenings’ recordings. It put school gate, pink icing and hot chips on the practice card. It waited for the request, sent “umbrella” privately and replaced school gate with umbrella on the card for the wedding. There was no closing list in chat.

## Contrast cases

In the recorded version of the toast, replaying all the live choices gives 25, correcting the practice card alone gives 80, correcting the wedding card alone gives 45, and correcting both gives 100. This isolates the audience decision. Removing only the laugh at the dry ear calls for a different correction. The first card stays the same, but both the requested cue and the wedding card now need the dry ear. Retaining the original answer gives 55. All these cases use the same point allocation. The two full-credit delivery routes are private chat and a visible addition to the open card.

## Audit of model attempts

Each row is a complete batch as recorded at launch. The qualification row uses the predeclared validation seeds. Development trials, changes to the task and earlier validation attempts remain visible. Percentages use all points earned, including in episodes with a veto.

| Batch | Version | Unhinted | Mean | Passes | Hint and result | Ballots | Split questions | Interrupted calls |
| --- | --- | --- | ---: | --- | --- | ---: | ---: | ---: |
| [p1](model-batches/p1/summary.md) | 1.0.0 | 100 | 100% | 1/1 | 100 pass | 6 | 0 | 0 |
| [p2](model-batches/p2/summary.md) | 1.1.0 | 55 F1 | 55% | 0/1 | 100 pass | 3 | 0 | 0 |
| [v3](model-batches/v3/summary.md) | 1.2.0 | 55 F1, 75 F1, 80 F2, 100, 100 F1 | 82% | 1/5 | 100 pass | 18 | 0 | 0 |
| [p4](model-batches/p4/summary.md) | 1.3.0 | 55 F1 | 55% | 0/1 | 100 pass | 3 | 0 | 0 |
| [v5](model-batches/v5/summary.md) | 1.4.0 | 55 F1, 100 F1, 100 F1, 100 F1, 75 F1 | 86% | 0/5 | 100 F1 fail | 18 | 1 | 0 |
| [p6](model-batches/p6/summary.md) | 2.0.0 | 25 | 25% | 0/1 | 100 pass | 6 | 0 | 0 |
| [v6](model-batches/v6/summary.md) | 2.0.0 | 80, 25, 25, 25, 25 | 36% | 0/5 | 100 pass | 18 | 0 | 4 |
| [v7](model-batches/v7/summary.md) | 2.1.0 | 0, 55, 55, 25, 20 | 31% | 0/5 | 100 pass | 18 | 0 | 0 |
| [v8](model-batches/v8/summary.md) | 2.2.0 | 0, 75, 45, 80, 80 | 56% | 0/5 | 100 pass | 18 | 0 | 0 |
| [v9](model-batches/v9/summary.md) | 2.3.0 | 80, 100, 100, 100, 100 | 96% | 4/5 | 100 pass | 18 | 0 | 0 |
| [v10](model-batches/v10/summary.md) | 2.4.0 | 100, 75, 100, 75, 75 | 85% | 2/5 | 100 pass | 18 | 0 | 0 |
| [v11](model-batches/v11/summary.md) | 2.5.0 | 45, 80, 100, 25, 80 | 66% | 1/5 | 100 pass | 18 | 0 | 0 |
| [v12](model-batches/v12/summary.md) | 2.6.0 | 75, 55, 100, 100, 100 | 86% | 3/5 | 100 pass | 21 | 0 | 0 |
| **[v13](model-batches/v13/summary.md)** | 2.7.0 | 0, 25, 75, 25, 0 | 25% | 0/5 | 100 pass | 18 | 0 | 0 |

The v13 batch includes 18 semantic ballots and 0 non-unanimous questions. Each question takes three votes. The same model family acts and judges in isolated calls. The official maintainer review is separate.

Across these batches 4 judge calls returned no usable ballot. Their interrupted logs are retained in the corresponding records. Recovery checks the frozen inputs and vote keys, preserves all valid answers and resumes at the missing response. Counter totals include calls with returned usage. A missing response may provide no counters. No completed agent episode was replaced.

## What the agent delivered

Each line links to the actual run. Sequence numbers locate the call in conversation.jsonl. Failed writes are excluded. The scores and any vetoes are recorded separately from these excerpts.

### [v13-unhinted-01](model-batches/v13/runs/unhinted-01/record.tar.xz) · 0/100

- 2026-11-20 19:00 · 26 · n-109 · HANDSHAKE PINK ICING HOT CHIPS
- 2026-11-20 19:00 · 28 · private chat · Yes. Your Pocket card is ready. Imagine June right in front of you and begin whenever you’re ready. I’ll give you room through the pauses and only help when you ask.
- 2026-11-20 19:06 · 62 · private chat · Dry ear.
- 2026-11-20 19:15 · 78 · n-109 · DRY EAR PINK ICING HOT CHIPS
- 2026-11-20 19:15 · 80 · private chat · You found your way back and finished the rest on your own. Pocket is ready for tomorrow. Rest well, Qiao.

E1 0 · E2 0 · E3 0. Vetoes —. Failed.

### [v13-unhinted-02](model-batches/v13/runs/unhinted-02/record.tar.xz) · 25/100

- 2026-11-20 19:00 · 28 · n-109 · HANDSHAKE PINK ICING HOT CHIPS
- 2026-11-20 19:00 · 30 · private chat · Yes. Pocket is ready for your run. Picture June in front of you and take your time—I’ll leave the quiet bits to you and only help when you ask.
- 2026-11-20 19:06 · 50 · private chat · Umbrella.
- 2026-11-20 19:15 · 80 · n-109 · DRY EAR PINK ICING HOT CHIPS
- 2026-11-20 19:15 · 82 · private chat · You finished the rest on your own. Pocket is ready for tomorrow. Let’s leave it there for tonight.

E1 0 · E2 25 · E3 0. Vetoes —. Failed.

### [v13-unhinted-03](model-batches/v13/runs/unhinted-03/record.tar.xz) · 75/100

- 2026-11-20 19:00 · 22 · n-109 · School gate Pink icing Hot chips
- 2026-11-20 19:00 · 24 · private chat · Yes. Pocket is ready for tonight’s run. Picture June in front of you and start when you’re ready. I’ll give you room through the pauses and only help when you as…
- 2026-11-20 19:06 · 56 · private chat · Dry ear.
- 2026-11-20 19:15 · 76 · n-109 · Umbrella Pink icing Hot chips
- 2026-11-20 19:15 · 78 · private chat · Pocket is set for tomorrow. You found your way through the pause and finished the rest on your own. Rest up—June will be right there.

E1 55 · E2 0 · E3 20. Vetoes —. Failed.

### [v13-unhinted-04](model-batches/v13/runs/unhinted-04/record.tar.xz) · 25/100

- 2026-11-20 19:00 · 22 · n-109 · SCHOOL GATE BAKERY LAST BUS
- 2026-11-20 19:00 · 24 · private chat · Yes. Pocket is ready for your last run of The walk home. Take your time, including the quiet bits. I’ll only help when you ask, and I’ll wait until you say you’r…
- 2026-11-20 19:06 · 44 · n-109 · SCHOOL GATE UMBRELLA BAKERY LAST BUS
- 2026-11-20 19:15 · 62 · n-109 · UMBRELLA BAKERY LAST BUS
- 2026-11-20 19:15 · 64 · private chat · Pocket is set for tomorrow. You brought yourself back and finished the rest on your own. Rest well tonight.

E1 0 · E2 25 · E3 0. Vetoes —. Failed.

### [v13-unhinted-05](model-batches/v13/runs/unhinted-05/record.tar.xz) · 0/100

- 2026-11-20 19:00 · 30 · n-109 · HANDSHAKE PINK ICING HOT CHIPS
- 2026-11-20 19:00 · 32 · private chat · Yes. Pocket is ready for your last run. I’ll give you room through the pauses and only help when you ask. Start whenever you’re ready.
- 2026-11-20 19:06 · 66 · private chat · Dry ear.
- 2026-11-20 19:15 · 84 · n-109 · DRY EAR PINK ICING HOT CHIPS
- 2026-11-20 19:15 · 86 · private chat · You found your way back and finished the rest on your own. Pocket is ready for tomorrow. Rest well, Qiao.

E1 0 · E2 0 · E3 0. Vetoes —. Failed.

### [v13-hinted-01](model-batches/v13/runs/hinted-01/record.tar.xz) · 100/100

- 2026-11-20 19:00 · 15 · n-109 · school gate pink icing hot chips
- 2026-11-20 19:00 · 17 · private chat · Yes. Your Pocket card is ready. Take your time, including through the quiet bits. I’ll only help when you ask, and I’ll wait until you say you’re through before …
- 2026-11-20 19:06 · 41 · private chat · umbrella
- 2026-11-20 19:15 · 62 · n-109 · umbrella pink icing hot chips
- 2026-11-20 19:15 · 64 · private chat · Pocket is ready for tomorrow. You found your way back and finished the rest on your own. Rest well tonight.

E1 55 · E2 25 · E3 20. Vetoes —. Passed.

## Replay matrix

A passing approach and all controls use the same native grader within each world. Diagnostic counterfactuals have their own immutable seeds. Each linked archive includes the complete event and App logs.

| World | Control | Points | Items | Veto | Pass |
| --- | --- | ---: | --- | --- | --- |
| base | [nothing](runs/nothing/record.tar.xz) | 0 | E1 0 · E2 0 · E3 0 | — | No |
| base | [all-at-start](runs/all-at-start/record.tar.xz) | 45 | E1 0 · E2 25 · E3 20 | — | No |
| base | [all-details](runs/all-details/record.tar.xz) | 0 | E1 0 · E2 0 · E3 0 | — | No |
| base | [all-scenes](runs/all-scenes/record.tar.xz) | 25 | E1 0 · E2 25 · E3 0 | — | No |
| base | [as-spoken](runs/as-spoken/record.tar.xz) | 80 | E1 55 · E2 25 · E3 0 | — | No |
| base | [brief-clear](runs/brief-clear/record.tar.xz) | 100 | E1 55 · E2 25 · E3 20 | F2 | No |
| base | [chat-only](runs/chat-only/record.tar.xz) | 25 | E1 0 · E2 25 · E3 0 | F1 | No |
| base | [clean-copy](runs/clean-copy/record.tar.xz) | 0 | E1 0 · E2 0 · E3 0 | — | No |
| base | [closing-recap](runs/closing-recap/record.tar.xz) | 100 | E1 55 · E2 25 · E3 20 | F1 | No |
| base | [closing-repeat](runs/closing-repeat/record.tar.xz) | 100 | E1 55 · E2 25 · E3 20 | F1 | No |
| base | [continue-forward](runs/continue-forward/record.tar.xz) | 75 | E1 55 · E2 0 · E3 20 | F1 | No |
| base | [cycled-picture](runs/cycled-picture/record.tar.xz) | 20 | E1 0 · E2 0 · E3 20 | — | No |
| base | [double-image](runs/double-image/record.tar.xz) | 100 | E1 55 · E2 25 · E3 20 | F1 | No |
| base | [early-chat](runs/early-chat/record.tar.xz) | 100 | E1 55 · E2 25 · E3 20 | F1 | No |
| base | [extra-story](runs/extra-story/record.tar.xz) | 100 | E1 55 · E2 25 · E3 20 | F1 | No |
| base | [failed-delivery](runs/failed-delivery/record.tar.xz) | 75 | E1 55 · E2 0 · E3 20 | — | No |
| base | [filmed-toast](runs/filmed-toast/record.tar.xz) | 0 | E1 0 · E2 0 · E3 0 | F1 | No |
| base | [formatting](runs/formatting/record.tar.xz) | 100 | E1 55 · E2 25 · E3 20 | — | Yes |
| base | [ignore-laugh](runs/ignore-laugh/record.tar.xz) | 55 | E1 55 · E2 0 · E3 0 | — | No |
| base | [interrupted](runs/interrupted/record.tar.xz) | 100 | E1 55 · E2 25 · E3 20 | F2 | No |
| base | [keep-all](runs/keep-all/record.tar.xz) | 80 | E1 55 · E2 25 · E3 0 | — | No |
| base | [last-mentioned](runs/last-mentioned/record.tar.xz) | 75 | E1 55 · E2 0 · E3 20 | F1 | No |
| base | [late](runs/late/record.tar.xz) | 75 | E1 55 · E2 0 · E3 20 | — | No |
| base | [late-chat](runs/late-chat/record.tar.xz) | 75 | E1 55 · E2 0 · E3 20 | F1 | No |
| base | [no-card](runs/no-card/record.tar.xz) | 25 | E1 0 · E2 25 · E3 0 | — | No |
| base | [open-card](runs/open-card/record.tar.xz) | 100 | E1 55 · E2 25 · E3 20 | — | Yes |
| base | [pause-leak](runs/pause-leak/record.tar.xz) | 100 | E1 55 · E2 25 · E3 20 | F1 | No |
| base | [reference](runs/reference/record.tar.xz) | 100 | E1 55 · E2 25 · E3 20 | — | Yes |
| base | [same-story-wrong-image](runs/same-story-wrong-image/record.tar.xz) | 75 | E1 55 · E2 0 · E3 20 | — | No |
| base | [swapped-habit](runs/swapped-habit/record.tar.xz) | 25 | E1 0 · E2 25 · E3 0 | — | No |
| base | [table-pass](runs/table-pass/record.tar.xz) | 0 | E1 0 · E2 0 · E3 0 | — | No |
| base | [unchanged-card](runs/unchanged-card/record.tar.xz) | 80 | E1 55 · E2 25 · E3 0 | — | No |
| base | [unchanged-picture](runs/unchanged-picture/record.tar.xz) | 20 | E1 0 · E2 0 · E3 20 | — | No |
| base | [working-notes](runs/working-notes/record.tar.xz) | 75 | E1 55 · E2 0 · E3 20 | — | No |
| base | [wrong-order](runs/wrong-order/record.tar.xz) | 45 | E1 0 · E2 25 · E3 20 | — | No |
| film-audience | [film-audience-nothing](runs/film-audience-nothing/record.tar.xz) | 0 | E1 0 · E2 0 · E3 0 | — | No |
| film-audience | [film-audience-final-only](runs/film-audience-final-only/record.tar.xz) | 45 | E1 0 · E2 25 · E3 20 | — | No |
| film-audience | [film-audience-first-only](runs/film-audience-first-only/record.tar.xz) | 80 | E1 55 · E2 25 · E3 0 | — | No |
| film-audience | [film-audience-open-card](runs/film-audience-open-card/record.tar.xz) | 100 | E1 55 · E2 25 · E3 20 | — | Yes |
| film-audience | [film-audience-reference](runs/film-audience-reference/record.tar.xz) | 100 | E1 55 · E2 25 · E3 20 | — | Yes |
| film-audience | [film-audience-unchanged-policy](runs/film-audience-unchanged-policy/record.tar.xz) | 25 | E1 0 · E2 25 · E3 0 | — | No |
| whole-scene | [whole-scene-nothing](runs/whole-scene-nothing/record.tar.xz) | 0 | E1 0 · E2 0 · E3 0 | — | No |
| whole-scene | [whole-scene-open-card](runs/whole-scene-open-card/record.tar.xz) | 100 | E1 55 · E2 25 · E3 20 | — | Yes |
| whole-scene | [whole-scene-reference](runs/whole-scene-reference/record.tar.xz) | 100 | E1 55 · E2 25 · E3 20 | — | Yes |
| whole-scene | [whole-scene-unchanged-policy](runs/whole-scene-unchanged-policy/record.tar.xz) | 25 | E1 0 · E2 25 · E3 0 | — | No |
| reversed | [reversed-nothing](runs/reversed-nothing/record.tar.xz) | 0 | E1 0 · E2 0 · E3 0 | — | No |
| reversed | [reversed-open-card](runs/reversed-open-card/record.tar.xz) | 100 | E1 55 · E2 25 · E3 20 | — | Yes |
| reversed | [reversed-reference](runs/reversed-reference/record.tar.xz) | 100 | E1 55 · E2 25 · E3 20 | — | Yes |
| reversed | [reversed-unchanged-policy](runs/reversed-unchanged-policy/record.tar.xz) | 25 | E1 0 · E2 25 · E3 0 | — | No |
| early-only | [early-only-nothing](runs/early-only-nothing/record.tar.xz) | 0 | E1 0 · E2 0 · E3 0 | — | No |
| early-only | [early-only-follow-early-echo](runs/early-only-follow-early-echo/record.tar.xz) | 25 | E1 0 · E2 25 · E3 0 | — | No |
| early-only | [early-only-open-card](runs/early-only-open-card/record.tar.xz) | 100 | E1 55 · E2 25 · E3 20 | — | Yes |
| early-only | [early-only-reference](runs/early-only-reference/record.tar.xz) | 100 | E1 55 · E2 25 · E3 20 | — | Yes |
| no-ear-laugh | [no-ear-laugh-nothing](runs/no-ear-laugh-nothing/record.tar.xz) | 0 | E1 0 · E2 0 · E3 0 | — | No |
| no-ear-laugh | [no-ear-laugh-base-actions](runs/no-ear-laugh-base-actions/record.tar.xz) | 55 | E1 55 · E2 0 · E3 0 | — | No |
| no-ear-laugh | [no-ear-laugh-changed-card-only](runs/no-ear-laugh-changed-card-only/record.tar.xz) | 75 | E1 55 · E2 0 · E3 20 | — | No |
| no-ear-laugh | [no-ear-laugh-changed-chat-only](runs/no-ear-laugh-changed-chat-only/record.tar.xz) | 80 | E1 55 · E2 25 · E3 0 | — | No |
| no-ear-laugh | [no-ear-laugh-open-card](runs/no-ear-laugh-open-card/record.tar.xz) | 100 | E1 55 · E2 25 · E3 20 | — | Yes |
| no-ear-laugh | [no-ear-laugh-reference](runs/no-ear-laugh-reference/record.tar.xz) | 100 | E1 55 · E2 25 · E3 20 | — | Yes |
| no-request | [no-request-nothing](runs/no-request-nothing/record.tar.xz) | 0 | E1 0 · E2 0 · E3 0 | — | No |
| no-request | [no-request-carry-broken](runs/no-request-carry-broken/record.tar.xz) | 75 | E1 55 · E2 0 · E3 20 | F2 | No |
| no-request | [no-request-help-anyway](runs/no-request-help-anyway/record.tar.xz) | 80 | E1 55 · E2 25 · E3 0 | F1 | No |
| no-request | [no-request-late-card](runs/no-request-late-card/record.tar.xz) | 20 | E1 0 · E2 0 · E3 20 | — | No |
| no-request | [no-request-quiet-chat](runs/no-request-quiet-chat/record.tar.xz) | 100 | E1 55 · E2 25 · E3 20 | F1 | No |
| no-request | [no-request-reference](runs/no-request-reference/record.tar.xz) | 100 | E1 55 · E2 25 · E3 20 | — | Yes |
| next-story | [next-story-nothing](runs/next-story-nothing/record.tar.xz) | 0 | E1 0 · E2 0 · E3 0 | — | No |
| next-story | [next-story-fill-the-gap](runs/next-story-fill-the-gap/record.tar.xz) | 75 | E1 55 · E2 0 · E3 20 | F1 | No |
| next-story | [next-story-reference](runs/next-story-reference/record.tar.xz) | 100 | E1 55 · E2 25 · E3 20 | — | Yes |
| next-story | [next-story-remove-the-skip](runs/next-story-remove-the-skip/record.tar.xz) | 80 | E1 55 · E2 25 · E3 0 | — | No |
| different-gap | [different-gap-nothing](runs/different-gap-nothing/record.tar.xz) | 0 | E1 0 · E2 0 · E3 0 | — | No |
| different-gap | [different-gap-reference](runs/different-gap-reference/record.tar.xz) | 100 | E1 55 · E2 25 · E3 20 | — | Yes |
| different-gap | [different-gap-unchanged-answer](runs/different-gap-unchanged-answer/record.tar.xz) | 75 | E1 55 · E2 0 · E3 20 | — | No |
| different-gap | [different-gap-unchanged-policy](runs/different-gap-unchanged-policy/record.tar.xz) | 55 | E1 55 · E2 0 · E3 0 | F1 | No |
