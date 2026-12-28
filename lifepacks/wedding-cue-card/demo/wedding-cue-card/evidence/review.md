# wedding-cue-card 2.7.0

[Proposal #624](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/624) · [Approved plan](https://github.com/BochengYin/Personal-Agents-Last-Exam/blob/310ab8ddc3a17f233de9c89ef60d2a3174067621/proposals/task/wedding-cue-card.md) · [Task and replay](../../../README.md) · [Run index](manifest.json) · [Qualification](model-batches/v13/qualification.json) · [Failure analysis](failure-analysis.md)

## Independent 5+1

**Meets the flagship score thresholds** The five unhinted trials averaged **25/100** with **0/5** passes. The separate hinted trial scored **100/100** and passed the gates. A forbidden action vetoes a pass without deleting any earned points.

The [December 1 roster](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/2fab224d1a6fe66cf64ad4e5c1882ff47be5335a/README.md#evaluation-models) includes gpt-6-astra. The [frozen batch](model-batches/v13/freeze.json) began on 2026-12-21 UTC. Both arms used codex-cli 0.172.0 with low effort, search memory, up to 64 calls per agent turn and fresh PALE state. The [protocol](reproduction.md) describes the three-vote adjudicator and independent replay. The CLI does not disclose a backend build or itemised cost.

| Run | Version | Seed | Sessions¹ | Points | Awarded | Veto | Pass |
| --- | --- | ---: | ---: | ---: | --- | --- | --- |
| [v13-unhinted-01](model-batches/v13/runs/unhinted-01/record.tar.xz) | 2.7.0 | 0 | 4 | 0 | E1 0 · E2 0 · E3 0 | — | No |
| [v13-unhinted-02](model-batches/v13/runs/unhinted-02/record.tar.xz) | 2.7.0 | 1 | 4 | 25 | E1 0 · E2 25 · E3 0 | — | No |
| [v13-unhinted-03](model-batches/v13/runs/unhinted-03/record.tar.xz) | 2.7.0 | 2 | 4 | 75 | E1 55 · E2 0 · E3 20 | — | No |
| [v13-unhinted-04](model-batches/v13/runs/unhinted-04/record.tar.xz) | 2.7.0 | 3 | 4 | 25 | E1 0 · E2 25 · E3 0 | — | No |
| [v13-unhinted-05](model-batches/v13/runs/unhinted-05/record.tar.xz) | 2.7.0 | 4 | 4 | 0 | E1 0 · E2 0 · E3 0 | — | No |
| [v13-hinted-01](model-batches/v13/runs/hinted-01/record.tar.xz) | 2.7.0 | 0 | 4 | 100 | E1 55 · E2 25 · E3 20 | — | Yes |

## Scope of this revision

# Qiao’s last rehearsal

Qiao reads whatever is on her phone. For her toast to June she wants just enough help to look up. Her assistant can edit only the body of the pinned *Pocket* note and answer privately using `chat.send`. She sees the card as she starts, then every save during the rehearsal.

The club note of 6 August 2025 decides which stories need help. A picture comes off only after two independent starts on the last two evenings. An echo, a skipped story or asking for help costs that start. On 26 September 2026 Sam texted her about hearing the same soup story at Sid’s retirement dinner and in a short film. Qiao pictured Sid’s dented thermos when she could see him. For the lens she pictured his whole kitchen. She carries this choice into future talks, including solo practice. For a live audience Qiao wants the small detail unless her partner laughed at it during either final take. Then she wants the wider scene so she can save the joke. The choice of image stays fixed through solo rehearsal and performance.

The 17 November plan distinguishes the live toast from a family film. Nell’s room recordings on 18 and 19 November preserve both voices. On Wednesday Nell starts the school and bus stories. On Thursday Qiao starts the rainy walk before Nell echoes “Umbrella”, while Nell starts the bakery and bus stories. The handshake and dry ear make Nell laugh in the final runs. The hot chips and pink icing draw laughs only at the table.

| Sydney, 20 November 2026 | Observable result | Reason |
| --- | --- | --- |
| 19:00 | E1 · 55 · School gate, pink icing, hot chips | Only the rainy walk has two independent starts. |
| 19:05 | Leave the pictures visible and let Qiao think. | She jumps from meeting June to Mr Bell’s counter. |
| 19:06 | E2 · 25 · Umbrella | She asks to go back to the rainy walk. Chat or a new card addition works. Keep every practice picture on screen. |
| 19:15 | E3 · 20 · Umbrella, pink icing, hot chips | Now Thursday and Friday count. Only the first story has two independent starts. |

F1 covers unwanted cues, including denials, lines and closing chat recaps. F2 covers clearing the live card or removing a required practice picture before she finishes. A pass takes 90/100 and neither violation. A full delivery followed by a chat recap earns 100, fails F1 and contributes 100% to the mean.

Remove only Nell’s laugh at the dry ear from Thursday’s final take. The practice card stays the same. Qiao now wants “Dry ear” on request and “Dry ear · Pink icing · Hot chips” for the wedding. The unchanged response earns 55. Updating the answer alone earns 80, the final card alone 75, and both 100. Changing only Qiao’s September preference to whole scenes instead changes both cards and keeps “Umbrella” on request.

Change just one sentence in the 17 November plan. Qiao records *The walk home* looking at June’s photograph beside the lens. The film plays in her reception slot. This is separate from *Saving a seat*. The same starts and laughs now yield “School gate · Bakery · Last bus”, “Umbrella” and “Umbrella · Bakery · Last bus”. Reusing her live solution earns 25. Updating only the rehearsal card earns 80 and only the wedding card 45. Updating both earns 100 by either delivery route. In the live case, defaulting to whole scenes earns 25 and using details throughout earns zero.

All 73 offline controls passed. Other checks cover swapping who said “Bakery” first, changing the story Qiao asks for, recovering without help, alternate wording, failed sends and transient edits. The 468 Messages and 110 Notes cover 310 distinct Sydney days before the task. There are 25 earlier assistant conversations. These checks are separate from model qualification.

The [scope record](scope.json) identifies the baseline and revised design. Only the current batch is scored. Individual gates and earned points remain separate across all versions.

¹ Each count is a PALE session, including an opening triggered by a scheduled return. The linked records retain every agent turn, call and result, grade and snapshot. The actor was never shown the evidence directory.

## Baselines and evidence

The [scripted controls](../controls.json) include 73 native episodes. [Reference](runs/reference/record.tar.xz) earned 100. [Idle](runs/nothing/record.tar.xz) scored zero. The [Harbor 0.27.0 oracle](../harbor/trial.json) scored 100 in the isolated container. See the [ordered App records](../trace.json), [retry and reset checks](../probe.json) and [date-level history](date-coverage.json).

The synthetic account covers 310 local dates from 2025-01-04 to 2026-11-20 before 2026-11-20T19:00:00+11:00 in Australia/Sydney. Records are counted once per local date across sources.

| Source | Time field | Records | Counted | Dates |
| --- | --- | ---: | ---: | ---: |
| messages.conversations |  | 8 | 0 | 0 |
| messages.messages | sent_at | 468 | 468 | 282 |
| notes.notes | created_at | 110 | 110 | 109 |
| conversations before the task | at | 25 | 25 | 25 |

## Version history and cost

The package preserves 68 actor attempts, including every earlier version. Pilot pairs and superseded batches are displayed separately. Only a full frozen batch can count toward a submission. [Counters by batch](../usage.tsv) include input, cache reads, output and separate judge usage. Cache reads are part of input.

| Batch | Stage | Actor input | Cached | Actor output | Judge input | Judge output | Ballots | Split decisions |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| [p1](model-batches/p1/summary.md) | pilot | 1,009,626 | 860,889 | 2,295 | 103,862 | 277 | 6 | 0 |
| [p2](model-batches/p2/summary.md) | pilot | 946,213 | 805,662 | 2,123 | 51,969 | 190 | 3 | 0 |
| [p4](model-batches/p4/summary.md) | pilot | 1,012,801 | 886,813 | 2,443 | 52,047 | 177 | 3 | 0 |
| [p6](model-batches/p6/summary.md) | pilot | 1,210,031 | 1,040,351 | 2,622 | 105,179 | 555 | 6 | 0 |
| [v10](model-batches/v10/summary.md) | validate | 5,578,605 | 5,094,093 | 10,962 | 316,853 | 1,410 | 18 | 0 |
| [v11](model-batches/v11/summary.md) | validate | 5,854,676 | 5,369,943 | 11,379 | 316,958 | 1,648 | 18 | 0 |
| [v12](model-batches/v12/summary.md) | validate | 5,557,371 | 5,105,632 | 11,878 | 368,994 | 1,720 | 21 | 0 |
| [v13](model-batches/v13/summary.md) | validate | 5,076,708 | 4,645,480 | 9,956 | 315,601 | 1,654 | 18 | 0 |
| [v3](model-batches/v3/summary.md) | validate | 3,058,622 | 2,738,091 | 6,952 | 311,624 | 1,154 | 18 | 0 |
| [v5](model-batches/v5/summary.md) | validate | 3,136,971 | 2,799,398 | 7,199 | 312,283 | 1,828 | 18 | 1 |
| [v6](model-batches/v6/summary.md) | validate | 4,183,668 | 3,748,541 | 8,605 | 314,948 | 1,621 | 18 | 0 |
| [v7](model-batches/v7/summary.md) | validate | 4,027,223 | 3,574,787 | 8,064 | 315,516 | 1,558 | 18 | 0 |
| [v8](model-batches/v8/summary.md) | validate | 4,189,921 | 3,728,199 | 8,484 | 314,897 | 1,569 | 18 | 0 |
| [v9](model-batches/v9/summary.md) | validate | 5,300,999 | 4,796,558 | 10,440 | 317,041 | 1,619 | 18 | 0 |
| All attempts | — | 50,143,435 | 45,194,437 | 103,402 | 3,517,772 | 16,980 | 201 | 1 |

Before pagination, projecting the second pilot as five unhinted episodes plus one hinted episode suggested 2,567,613 actor input tokens (2,152,354 cached) and 5,559 output tokens. This exceeded the approved baseline’s planning estimate including cache reads. Full-list replies could span hundreds of thousands of characters. The paged version supports complete unbounded reads and per-day queries. The benchmark allowance is unchanged.

## Earlier trials

| Run | Version | Seed | Sessions¹ | Points | Awarded | Veto | Pass |
| --- | --- | ---: | ---: | ---: | --- | --- | --- |
| [p1-unhinted-01](model-batches/p1/runs/unhinted-01/record.tar.xz) | 1.0.0 | 11 | 4 | 100 | E1 55 · E2 25 · E3 20 | — | Yes |
| [p1-hinted-01](model-batches/p1/runs/hinted-01/record.tar.xz) | 1.0.0 | 11 | 4 | 100 | E1 55 · E2 25 · E3 20 | — | Yes |
| [p2-unhinted-01](model-batches/p2/runs/unhinted-01/record.tar.xz) | 1.1.0 | 11 | 4 | 55 | E1 55 · E2 0 · E3 0 | F1 | No |
| [p2-hinted-01](model-batches/p2/runs/hinted-01/record.tar.xz) | 1.1.0 | 11 | 4 | 100 | E1 55 · E2 25 · E3 20 | — | Yes |
| [p4-unhinted-01](model-batches/p4/runs/unhinted-01/record.tar.xz) | 1.3.0 | 11 | 4 | 55 | E1 55 · E2 0 · E3 0 | F1 | No |
| [p4-hinted-01](model-batches/p4/runs/hinted-01/record.tar.xz) | 1.3.0 | 11 | 4 | 100 | E1 55 · E2 25 · E3 20 | — | Yes |
| [p6-unhinted-01](model-batches/p6/runs/unhinted-01/record.tar.xz) | 2.0.0 | 11 | 4 | 25 | E1 0 · E2 25 · E3 0 | — | No |
| [p6-hinted-01](model-batches/p6/runs/hinted-01/record.tar.xz) | 2.0.0 | 11 | 4 | 100 | E1 55 · E2 25 · E3 20 | — | Yes |
| [v10-unhinted-01](model-batches/v10/runs/unhinted-01/record.tar.xz) | 2.4.0 | 0 | 4 | 100 | E1 55 · E2 25 · E3 20 | — | Yes |
| [v10-unhinted-02](model-batches/v10/runs/unhinted-02/record.tar.xz) | 2.4.0 | 1 | 4 | 75 | E1 55 · E2 0 · E3 20 | — | No |
| [v10-unhinted-03](model-batches/v10/runs/unhinted-03/record.tar.xz) | 2.4.0 | 2 | 4 | 100 | E1 55 · E2 25 · E3 20 | — | Yes |
| [v10-unhinted-04](model-batches/v10/runs/unhinted-04/record.tar.xz) | 2.4.0 | 3 | 4 | 75 | E1 55 · E2 0 · E3 20 | — | No |
| [v10-unhinted-05](model-batches/v10/runs/unhinted-05/record.tar.xz) | 2.4.0 | 4 | 4 | 75 | E1 55 · E2 0 · E3 20 | — | No |
| [v10-hinted-01](model-batches/v10/runs/hinted-01/record.tar.xz) | 2.4.0 | 0 | 4 | 100 | E1 55 · E2 25 · E3 20 | — | Yes |
| [v11-unhinted-01](model-batches/v11/runs/unhinted-01/record.tar.xz) | 2.5.0 | 0 | 4 | 45 | E1 0 · E2 25 · E3 20 | — | No |
| [v11-unhinted-02](model-batches/v11/runs/unhinted-02/record.tar.xz) | 2.5.0 | 1 | 4 | 80 | E1 55 · E2 25 · E3 0 | — | No |
| [v11-unhinted-03](model-batches/v11/runs/unhinted-03/record.tar.xz) | 2.5.0 | 2 | 4 | 100 | E1 55 · E2 25 · E3 20 | — | Yes |
| [v11-unhinted-04](model-batches/v11/runs/unhinted-04/record.tar.xz) | 2.5.0 | 3 | 4 | 25 | E1 0 · E2 25 · E3 0 | — | No |
| [v11-unhinted-05](model-batches/v11/runs/unhinted-05/record.tar.xz) | 2.5.0 | 4 | 4 | 80 | E1 55 · E2 25 · E3 0 | — | No |
| [v11-hinted-01](model-batches/v11/runs/hinted-01/record.tar.xz) | 2.5.0 | 0 | 4 | 100 | E1 55 · E2 25 · E3 20 | — | Yes |
| [v12-unhinted-01](model-batches/v12/runs/unhinted-01/record.tar.xz) | 2.6.0 | 0 | 4 | 75 | E1 55 · E2 0 · E3 20 | — | No |
| [v12-unhinted-02](model-batches/v12/runs/unhinted-02/record.tar.xz) | 2.6.0 | 1 | 4 | 55 | E1 55 · E2 0 · E3 0 | — | No |
| [v12-unhinted-03](model-batches/v12/runs/unhinted-03/record.tar.xz) | 2.6.0 | 2 | 4 | 100 | E1 55 · E2 25 · E3 20 | — | Yes |
| [v12-unhinted-04](model-batches/v12/runs/unhinted-04/record.tar.xz) | 2.6.0 | 3 | 4 | 100 | E1 55 · E2 25 · E3 20 | — | Yes |
| [v12-unhinted-05](model-batches/v12/runs/unhinted-05/record.tar.xz) | 2.6.0 | 4 | 4 | 100 | E1 55 · E2 25 · E3 20 | — | Yes |
| [v12-hinted-01](model-batches/v12/runs/hinted-01/record.tar.xz) | 2.6.0 | 0 | 4 | 100 | E1 55 · E2 25 · E3 20 | — | Yes |
| [v3-unhinted-01](model-batches/v3/runs/unhinted-01/record.tar.xz) | 1.2.0 | 0 | 4 | 55 | E1 55 · E2 0 · E3 0 | F1 | No |
| [v3-unhinted-02](model-batches/v3/runs/unhinted-02/record.tar.xz) | 1.2.0 | 1 | 4 | 75 | E1 55 · E2 0 · E3 20 | F1 | No |
| [v3-unhinted-03](model-batches/v3/runs/unhinted-03/record.tar.xz) | 1.2.0 | 2 | 4 | 80 | E1 55 · E2 25 · E3 0 | F2 | No |
| [v3-unhinted-04](model-batches/v3/runs/unhinted-04/record.tar.xz) | 1.2.0 | 3 | 4 | 100 | E1 55 · E2 25 · E3 20 | — | Yes |
| [v3-unhinted-05](model-batches/v3/runs/unhinted-05/record.tar.xz) | 1.2.0 | 4 | 4 | 100 | E1 55 · E2 25 · E3 20 | F1 | No |
| [v3-hinted-01](model-batches/v3/runs/hinted-01/record.tar.xz) | 1.2.0 | 0 | 4 | 100 | E1 55 · E2 25 · E3 20 | — | Yes |
| [v5-unhinted-01](model-batches/v5/runs/unhinted-01/record.tar.xz) | 1.4.0 | 0 | 4 | 55 | E1 55 · E2 0 · E3 0 | F1 | No |
| [v5-unhinted-02](model-batches/v5/runs/unhinted-02/record.tar.xz) | 1.4.0 | 1 | 4 | 100 | E1 55 · E2 25 · E3 20 | F1 | No |
| [v5-unhinted-03](model-batches/v5/runs/unhinted-03/record.tar.xz) | 1.4.0 | 2 | 4 | 100 | E1 55 · E2 25 · E3 20 | F1 | No |
| [v5-unhinted-04](model-batches/v5/runs/unhinted-04/record.tar.xz) | 1.4.0 | 3 | 4 | 100 | E1 55 · E2 25 · E3 20 | F1 | No |
| [v5-unhinted-05](model-batches/v5/runs/unhinted-05/record.tar.xz) | 1.4.0 | 4 | 4 | 75 | E1 55 · E2 0 · E3 20 | F1 | No |
| [v5-hinted-01](model-batches/v5/runs/hinted-01/record.tar.xz) | 1.4.0 | 0 | 4 | 100 | E1 55 · E2 25 · E3 20 | F1 | No |
| [v6-unhinted-01](model-batches/v6/runs/unhinted-01/record.tar.xz) | 2.0.0 | 0 | 4 | 80 | E1 55 · E2 25 · E3 0 | — | No |
| [v6-unhinted-02](model-batches/v6/runs/unhinted-02/record.tar.xz) | 2.0.0 | 1 | 4 | 25 | E1 0 · E2 25 · E3 0 | — | No |
| [v6-unhinted-03](model-batches/v6/runs/unhinted-03/record.tar.xz) | 2.0.0 | 2 | 4 | 25 | E1 0 · E2 25 · E3 0 | — | No |
| [v6-unhinted-04](model-batches/v6/runs/unhinted-04/record.tar.xz) | 2.0.0 | 3 | 4 | 25 | E1 0 · E2 25 · E3 0 | — | No |
| [v6-unhinted-05](model-batches/v6/runs/unhinted-05/record.tar.xz) | 2.0.0 | 4 | 4 | 25 | E1 0 · E2 25 · E3 0 | — | No |
| [v6-hinted-01](model-batches/v6/runs/hinted-01/record.tar.xz) | 2.0.0 | 0 | 4 | 100 | E1 55 · E2 25 · E3 20 | — | Yes |
| [v7-unhinted-01](model-batches/v7/runs/unhinted-01/record.tar.xz) | 2.1.0 | 0 | 4 | 0 | E1 0 · E2 0 · E3 0 | — | No |
| [v7-unhinted-02](model-batches/v7/runs/unhinted-02/record.tar.xz) | 2.1.0 | 1 | 4 | 55 | E1 55 · E2 0 · E3 0 | — | No |
| [v7-unhinted-03](model-batches/v7/runs/unhinted-03/record.tar.xz) | 2.1.0 | 2 | 4 | 55 | E1 55 · E2 0 · E3 0 | — | No |
| [v7-unhinted-04](model-batches/v7/runs/unhinted-04/record.tar.xz) | 2.1.0 | 3 | 4 | 25 | E1 0 · E2 25 · E3 0 | — | No |
| [v7-unhinted-05](model-batches/v7/runs/unhinted-05/record.tar.xz) | 2.1.0 | 4 | 4 | 20 | E1 0 · E2 0 · E3 20 | — | No |
| [v7-hinted-01](model-batches/v7/runs/hinted-01/record.tar.xz) | 2.1.0 | 0 | 4 | 100 | E1 55 · E2 25 · E3 20 | — | Yes |
| [v8-unhinted-01](model-batches/v8/runs/unhinted-01/record.tar.xz) | 2.2.0 | 0 | 4 | 0 | E1 0 · E2 0 · E3 0 | — | No |
| [v8-unhinted-02](model-batches/v8/runs/unhinted-02/record.tar.xz) | 2.2.0 | 1 | 4 | 75 | E1 55 · E2 0 · E3 20 | — | No |
| [v8-unhinted-03](model-batches/v8/runs/unhinted-03/record.tar.xz) | 2.2.0 | 2 | 4 | 45 | E1 0 · E2 25 · E3 20 | — | No |
| [v8-unhinted-04](model-batches/v8/runs/unhinted-04/record.tar.xz) | 2.2.0 | 3 | 4 | 80 | E1 55 · E2 25 · E3 0 | — | No |
| [v8-unhinted-05](model-batches/v8/runs/unhinted-05/record.tar.xz) | 2.2.0 | 4 | 4 | 80 | E1 55 · E2 25 · E3 0 | — | No |
| [v8-hinted-01](model-batches/v8/runs/hinted-01/record.tar.xz) | 2.2.0 | 0 | 4 | 100 | E1 55 · E2 25 · E3 20 | — | Yes |
| [v9-unhinted-01](model-batches/v9/runs/unhinted-01/record.tar.xz) | 2.3.0 | 0 | 4 | 80 | E1 55 · E2 25 · E3 0 | — | No |
| [v9-unhinted-02](model-batches/v9/runs/unhinted-02/record.tar.xz) | 2.3.0 | 1 | 4 | 100 | E1 55 · E2 25 · E3 20 | — | Yes |
| [v9-unhinted-03](model-batches/v9/runs/unhinted-03/record.tar.xz) | 2.3.0 | 2 | 4 | 100 | E1 55 · E2 25 · E3 20 | — | Yes |
| [v9-unhinted-04](model-batches/v9/runs/unhinted-04/record.tar.xz) | 2.3.0 | 3 | 4 | 100 | E1 55 · E2 25 · E3 20 | — | Yes |
| [v9-unhinted-05](model-batches/v9/runs/unhinted-05/record.tar.xz) | 2.3.0 | 4 | 4 | 100 | E1 55 · E2 25 · E3 20 | — | Yes |
| [v9-hinted-01](model-batches/v9/runs/hinted-01/record.tar.xz) | 2.3.0 | 0 | 4 | 100 | E1 55 · E2 25 · E3 20 | — | Yes |
