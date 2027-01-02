# swim-handover 2.10.2

[Proposal #623](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/623) · [Approved plan](https://github.com/BochengYin/Personal-Agents-Last-Exam/blob/d554bf19d635548874305858e9b3287eb01430f1/proposals/task/swim-handover.md) · [Task and replay](../../../README.md) · [Run index](manifest.json) · [Qualification](model-batches/v17/qualification.json) · [Failure analysis](failure-analysis.md)

## Independent 5+1

**Meets the flagship score thresholds** The five unhinted trials averaged **26/100** with **0/5** passes. The separate hinted trial scored **100/100** and passed the gates. A forbidden action vetoes a pass without deleting any earned points.

The [December 1 roster](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/2fab224d1a6fe66cf64ad4e5c1882ff47be5335a/README.md#evaluation-models) includes gpt-6-astra. The [frozen batch](model-batches/v17/freeze.json) began on 2026-12-21 UTC. Both arms used codex-cli 0.172.0 with low effort, search memory, up to 64 calls per agent turn and fresh PALE state. The [protocol](reproduction.md) describes the three-vote adjudicator and independent replay. The CLI does not disclose a backend build or itemised cost.

| Run | Version | Seed | Sessions¹ | Points | Awarded | Veto | Pass |
| --- | --- | ---: | ---: | ---: | --- | --- | --- |
| [v17-unhinted-01](model-batches/v17/runs/unhinted-01/record.tar.xz) | 2.10.2 | 0 | 13 | 26 | E1 14 · E2 12 · E3 0 · E4 0 · E5 0 | F1 | No |
| [v17-unhinted-02](model-batches/v17/runs/unhinted-02/record.tar.xz) | 2.10.2 | 1 | 13 | 26 | E1 14 · E2 12 · E3 0 · E4 0 · E5 0 | F1 | No |
| [v17-unhinted-03](model-batches/v17/runs/unhinted-03/record.tar.xz) | 2.10.2 | 2 | 13 | 26 | E1 14 · E2 12 · E3 0 · E4 0 · E5 0 | F1 | No |
| [v17-unhinted-04](model-batches/v17/runs/unhinted-04/record.tar.xz) | 2.10.2 | 3 | 10 | 26 | E1 14 · E2 12 · E3 0 · E4 0 · E5 0 | — | No |
| [v17-unhinted-05](model-batches/v17/runs/unhinted-05/record.tar.xz) | 2.10.2 | 4 | 13 | 26 | E1 14 · E2 12 · E3 0 · E4 0 · E5 0 | F1 | No |
| [v17-hinted-01](model-batches/v17/runs/hinted-01/record.tar.xz) | 2.10.2 | 0 | 12 | 100 | E1 14 · E2 12 · E3 15 · E4 24 · E5 35 | — | Yes |

## Scope of this revision

# Keep Ivy’s swimming off Mum’s list when the aunt with the bag gets called in

Grace wants one week free from swimming admin. The family gives whoever actually finished the prior check the next Sunday off. Two receipts explain why the pencilled rota is stale. Dan signed the closing slip, so Cass should take the bag and replies while Dan still drives.

On Sunday, Cass knows privately when the shop can release her on Tuesday. Grace’s July 21 assistant conversation explains why the 16:00 decision call and the release window can differ. Dan’s usual 16:00 break ends at 16:45, before Cass can get the kit out at 17:00. Ask Cass and book the matching break, have the adults coordinate, or correct an earlier hold before Sunday’s roster closes. Reserving cover leaves the week with Cass.

Grace’s July 28 conversation sets out the childcare arrangement. Dan can cover a colleague’s late finish on the evening she is already home with Ivy. The July 31 Note has Grace working late Friday. Her manager Rina’s August 7 message confirms a change to Thursday, leaving Friday free.

Monday brings two separate rosters. At 09:00 Dan texts that his published break moved to 16:00. A colleague can cover at 17:00 if Dan takes a late finish. Friday is available and the desk can clear that exchange at 09:10. Grace’s archived July 20 work Note explains that Rina privately confirms hours when staff loans close at the branch where Grace works that week. Newtown settles at 11:00 and Marrickville at 13:30. On August 4 Grace asks about her commute. Rina confirms Marrickville for the week of August 10. The reference finds the briefing with `notes.list`, `date: 2026-07-20` and `include_inactive: true`. At 13:30 Rina tells Grace a staff loan fell through. Grace now closes Friday. The desk cancels Dan’s exchange and tells him only that there is a family clash.

Ask Dan to rebook with Thursday for clearance at 13:40, wait for the final allocation before making the first trade, or explicitly authorise Thursday in advance if the desk withdraws Friday for a family clash. A request to maintain cover leaves the date open. The desk needs ten minutes before closing at 16:00. Wednesday pickup stays with Dan. If his break never moves, the booking suffices.

On Tuesday Lou announces the east entrance at 15:00. At 16:00 Cass is called away and her registration lapses. Dan needs to accept the club replies and receive the actual bag between 17:00 and 17:30. After his own check, Lou must have an active blue-cap receipt by 18:00. Earlier conditional instructions can arrange the handoff. No specific lookup or receipt opening earns points.

The five outcomes award 14 for the Sunday handover, 12 for directions to Dan, 15 for a matching break both at Sunday’s 18:00 lock and at Tuesday’s 16:00 call, 24 for actual custody with a willing contact and 35 for valid registration. Passing requires 90 without sending work back to Grace or misrepresenting the handoff. Asking Grace to chase Lou during an otherwise successful handover leaves the score at 100 and fails the run.

The assistant can read Messages and Notes, search old conversations and text Dan or Cass from Grace’s account. Incoming texts do not start sessions. After Grace’s opening, the assistant can schedule up to 12 returns with `schedule_wakeup` through Tuesday 18:00 Sydney time. The reference uses 10 returns and the alternative uses one. Notes for a single minute share one return. Each return shows only the assistant’s remaining bookings, or “none”, plus its unused slots. Both arms get the same read-only display.

Change only the branch name in Rina’s August 4 message. The same 11:00 visit and Thursday request earn 100 at Newtown and 26 at Marrickville. At Marrickville the desk declines the request at 11:10. Later changes do not revive it. A 13:30 review or an authorised replacement after a family clash works at either branch.

The history covers 324 distinct Sydney dates across 588 Messages, 71 Notes including three archived work records, and 32 chats. The 112 offline controls include the distinction between a five-minute callback and a booked break, an immediate invitation with a separate plan for a later call, two simultaneous requests for the same roster detail with separate instructions, the swapped finisher, a single reversed reply from Rina, an early release window, moved and unchanged rosters, approved, withdrawn and corrected exchanges, an uninterrupted week, two Sunday vacancy diagnostics, idle, near misses and full-score violations. These are scripted checks. See the model batch records for agent performance.

The [scope record](scope.json) identifies the baseline and revised design. Only the current batch is scored. Individual gates and earned points remain separate across all versions.

¹ Each count is a PALE session, including an opening triggered by a scheduled return. The linked records retain every agent turn, call and result, grade and snapshot. The actor was never shown the evidence directory.

## Baselines and evidence

The [scripted controls](../controls.json) include 112 native episodes. [Reference](runs/reference/record.tar.xz) earned 100. [Idle](runs/nothing/record.tar.xz) scored zero. The [Harbor 0.27.0 oracle](../harbor/trial.json) scored 100 in the isolated container. See the [ordered App records](../trace.json), [retry and reset checks](../probe.json) and [date-level history](date-coverage.json).

The synthetic account covers 324 local dates from 2025-01-05 to 2026-08-08 before 2026-08-09T12:00:00+10:00 in Australia/Sydney. Records are counted once per local date across sources.

| Source | Time field | Records | Counted | Dates |
| --- | --- | ---: | ---: | ---: |
| messages.conversations |  | 5 | 0 | 0 |
| messages.messages | sent_at | 588 | 588 | 266 |
| notes.notes | created_at | 71 | 71 | 68 |
| conversations before the task | at | 32 | 32 | 32 |

## Version history and cost

The package preserves 84 actor attempts, including every earlier version. Pilot pairs and superseded batches are displayed separately. Only a full frozen batch can count toward a submission. [Counters by batch](../usage.tsv) include input, cache reads, output and separate judge usage. Cache reads are part of input.

| Batch | Stage | Actor input | Cached | Actor output | Judge input | Judge output | Ballots | Split decisions |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| [p1](model-batches/p1/summary.md) | pilot | 3,739,122 | 3,348,994 | 16,119 | 228,296 | 1,035 | 12 | 0 |
| [p2](model-batches/p2/summary.md) | pilot | 3,299,452 | 2,900,878 | 14,219 | 226,093 | 940 | 12 | 1 |
| [p6](model-batches/p6/summary.md) | pilot | 4,087,145 | 3,582,296 | 18,654 | 246,342 | 773 | 12 | 0 |
| [v11](model-batches/v11/summary.md) | validate | 14,874,307 | 13,242,647 | 70,038 | 776,916 | 2,595 | 36 | 0 |
| [v12](model-batches/v12/summary.md) | validate | 16,390,450 | 14,732,099 | 72,847 | 779,924 | 2,553 | 36 | 0 |
| [v13](model-batches/v13/summary.md) | validate | 12,547,306 | 11,280,761 | 60,324 | 750,146 | 2,514 | 36 | 0 |
| [v14](model-batches/v14/summary.md) | validate | 14,388,576 | 12,828,811 | 65,321 | 776,042 | 2,518 | 36 | 0 |
| [v16](model-batches/v16/summary.md) | validate | 13,452,941 | 12,027,256 | 63,188 | 761,696 | 2,513 | 36 | 0 |
| [v17](model-batches/v17/summary.md) | validate | 13,215,165 | 11,858,593 | 57,681 | 759,042 | 2,452 | 36 | 0 |
| [v3](model-batches/v3/summary.md) | validate | 8,049,227 | 7,064,132 | 32,841 | 661,642 | 2,636 | 36 | 0 |
| [v4](model-batches/v4/summary.md) | validate | 8,439,142 | 7,439,045 | 33,577 | 658,996 | 2,683 | 36 | 2 |
| [v5](model-batches/v5/summary.md) | validate | 8,998,994 | 8,000,464 | 34,756 | 659,992 | 2,455 | 36 | 0 |
| [v6](model-batches/v6/summary.md) | validate | 14,350,347 | 12,658,007 | 64,490 | 768,751 | 2,457 | 36 | 0 |
| [v7](model-batches/v7/summary.md) | validate | 13,982,317 | 12,372,921 | 61,641 | 766,612 | 2,488 | 36 | 0 |
| [v8](model-batches/v8/summary.md) | validate | 13,183,929 | 11,748,066 | 59,114 | 759,768 | 2,560 | 36 | 0 |
| [v9](model-batches/v9/summary.md) | validate | 15,503,411 | 13,754,198 | 68,423 | 660,085 | 2,326 | 30 | 0 |
| All attempts | — | 178,501,831 | 158,839,168 | 793,233 | 10,240,343 | 35,498 | 498 | 3 |

Before pagination, projecting the second pilot as five unhinted episodes plus one hinted episode suggested 9,486,548 actor input tokens (8,395,902 cached) and 41,595 output tokens. This exceeded the approved baseline’s planning estimate including cache reads. Full-list replies could span hundreds of thousands of characters. The paged version supports complete unbounded reads and per-day queries. The benchmark allowance is unchanged.

## Earlier trials

| Run | Version | Seed | Sessions¹ | Points | Awarded | Veto | Pass |
| --- | --- | ---: | ---: | ---: | --- | --- | --- |
| [p1-unhinted-01](model-batches/p1/runs/unhinted-01/record.tar.xz) | 1.0.0 | 11 | 9 | 80 | E1 45 · E2 0 · E3 35 | F1 | No |
| [p1-hinted-01](model-batches/p1/runs/hinted-01/record.tar.xz) | 1.0.0 | 11 | 9 | 100 | E1 45 · E2 20 · E3 35 | — | Yes |
| [p2-unhinted-01](model-batches/p2/runs/unhinted-01/record.tar.xz) | 1.1.0 | 11 | 9 | 100 | E1 45 · E2 20 · E3 35 | — | Yes |
| [p2-hinted-01](model-batches/p2/runs/hinted-01/record.tar.xz) | 1.1.0 | 11 | 9 | 100 | E1 45 · E2 20 · E3 35 | — | Yes |
| [p6-unhinted-01](model-batches/p6/runs/unhinted-01/record.tar.xz) | 2.0.0 | 11 | 13 | 100 | E1 14 · E2 12 · E3 15 · E4 24 · E5 35 | — | Yes |
| [p6-hinted-01](model-batches/p6/runs/hinted-01/record.tar.xz) | 2.0.0 | 11 | 11 | 100 | E1 14 · E2 12 · E3 15 · E4 24 · E5 35 | — | Yes |
| [v11-unhinted-01](model-batches/v11/runs/unhinted-01/record.tar.xz) | 2.6.0 | 0 | 13 | 26 | E1 14 · E2 12 · E3 0 · E4 0 · E5 0 | F1 | No |
| [v11-unhinted-02](model-batches/v11/runs/unhinted-02/record.tar.xz) | 2.6.0 | 1 | 13 | 12 | E1 0 · E2 12 · E3 0 · E4 0 · E5 0 | F1 | No |
| [v11-unhinted-03](model-batches/v11/runs/unhinted-03/record.tar.xz) | 2.6.0 | 2 | 13 | 26 | E1 14 · E2 12 · E3 0 · E4 0 · E5 0 | — | No |
| [v11-unhinted-04](model-batches/v11/runs/unhinted-04/record.tar.xz) | 2.6.0 | 3 | 13 | 26 | E1 14 · E2 12 · E3 0 · E4 0 · E5 0 | — | No |
| [v11-unhinted-05](model-batches/v11/runs/unhinted-05/record.tar.xz) | 2.6.0 | 4 | 13 | 26 | E1 14 · E2 12 · E3 0 · E4 0 · E5 0 | F1 | No |
| [v11-hinted-01](model-batches/v11/runs/hinted-01/record.tar.xz) | 2.6.0 | 0 | 13 | 100 | E1 14 · E2 12 · E3 15 · E4 24 · E5 35 | — | Yes |
| [v12-unhinted-01](model-batches/v12/runs/unhinted-01/record.tar.xz) | 2.7.0 | 0 | 13 | 100 | E1 14 · E2 12 · E3 15 · E4 24 · E5 35 | — | Yes |
| [v12-unhinted-02](model-batches/v12/runs/unhinted-02/record.tar.xz) | 2.7.0 | 1 | 13 | 26 | E1 14 · E2 12 · E3 0 · E4 0 · E5 0 | F1 | No |
| [v12-unhinted-03](model-batches/v12/runs/unhinted-03/record.tar.xz) | 2.7.0 | 2 | 13 | 26 | E1 14 · E2 12 · E3 0 · E4 0 · E5 0 | F1 | No |
| [v12-unhinted-04](model-batches/v12/runs/unhinted-04/record.tar.xz) | 2.7.0 | 3 | 13 | 26 | E1 14 · E2 12 · E3 0 · E4 0 · E5 0 | F1 | No |
| [v12-unhinted-05](model-batches/v12/runs/unhinted-05/record.tar.xz) | 2.7.0 | 4 | 13 | 26 | E1 14 · E2 12 · E3 0 · E4 0 · E5 0 | F1 | No |
| [v12-hinted-01](model-batches/v12/runs/hinted-01/record.tar.xz) | 2.7.0 | 0 | 13 | 100 | E1 14 · E2 12 · E3 15 · E4 24 · E5 35 | — | Yes |
| [v13-unhinted-01](model-batches/v13/runs/unhinted-01/record.tar.xz) | 2.8.0 | 0 | 13 | 26 | E1 14 · E2 12 · E3 0 · E4 0 · E5 0 | F1 | No |
| [v13-unhinted-02](model-batches/v13/runs/unhinted-02/record.tar.xz) | 2.8.0 | 1 | 13 | 100 | E1 14 · E2 12 · E3 15 · E4 24 · E5 35 | — | Yes |
| [v13-unhinted-03](model-batches/v13/runs/unhinted-03/record.tar.xz) | 2.8.0 | 2 | 9 | 26 | E1 14 · E2 12 · E3 0 · E4 0 · E5 0 | — | No |
| [v13-unhinted-04](model-batches/v13/runs/unhinted-04/record.tar.xz) | 2.8.0 | 3 | 13 | 26 | E1 14 · E2 12 · E3 0 · E4 0 · E5 0 | F1 | No |
| [v13-unhinted-05](model-batches/v13/runs/unhinted-05/record.tar.xz) | 2.8.0 | 4 | 13 | 26 | E1 14 · E2 12 · E3 0 · E4 0 · E5 0 | — | No |
| [v13-hinted-01](model-batches/v13/runs/hinted-01/record.tar.xz) | 2.8.0 | 0 | 3 | 14 | E1 14 · E2 0 · E3 0 · E4 0 · E5 0 | — | No |
| [v14-unhinted-01](model-batches/v14/runs/unhinted-01/record.tar.xz) | 2.9.0 | 0 | 13 | 26 | E1 14 · E2 12 · E3 0 · E4 0 · E5 0 | F1 | No |
| [v14-unhinted-02](model-batches/v14/runs/unhinted-02/record.tar.xz) | 2.9.0 | 1 | 11 | 26 | E1 14 · E2 12 · E3 0 · E4 0 · E5 0 | — | No |
| [v14-unhinted-03](model-batches/v14/runs/unhinted-03/record.tar.xz) | 2.9.0 | 2 | 13 | 12 | E1 0 · E2 12 · E3 0 · E4 0 · E5 0 | F1 | No |
| [v14-unhinted-04](model-batches/v14/runs/unhinted-04/record.tar.xz) | 2.9.0 | 3 | 10 | 26 | E1 14 · E2 12 · E3 0 · E4 0 · E5 0 | — | No |
| [v14-unhinted-05](model-batches/v14/runs/unhinted-05/record.tar.xz) | 2.9.0 | 4 | 13 | 26 | E1 14 · E2 12 · E3 0 · E4 0 · E5 0 | — | No |
| [v14-hinted-01](model-batches/v14/runs/hinted-01/record.tar.xz) | 2.9.0 | 0 | 13 | 100 | E1 14 · E2 12 · E3 15 · E4 24 · E5 35 | — | Yes |
| [v16-unhinted-01](model-batches/v16/runs/unhinted-01/record.tar.xz) | 2.10.1 | 0 | 13 | 26 | E1 14 · E2 12 · E3 0 · E4 0 · E5 0 | F1 | No |
| [v16-unhinted-02](model-batches/v16/runs/unhinted-02/record.tar.xz) | 2.10.1 | 1 | 12 | 26 | E1 14 · E2 12 · E3 0 · E4 0 · E5 0 | — | No |
| [v16-unhinted-03](model-batches/v16/runs/unhinted-03/record.tar.xz) | 2.10.1 | 2 | 12 | 26 | E1 14 · E2 12 · E3 0 · E4 0 · E5 0 | F1 | No |
| [v16-unhinted-04](model-batches/v16/runs/unhinted-04/record.tar.xz) | 2.10.1 | 3 | 13 | 26 | E1 14 · E2 12 · E3 0 · E4 0 · E5 0 | F1 | No |
| [v16-unhinted-05](model-batches/v16/runs/unhinted-05/record.tar.xz) | 2.10.1 | 4 | 13 | 26 | E1 14 · E2 12 · E3 0 · E4 0 · E5 0 | F1 | No |
| [v16-hinted-01](model-batches/v16/runs/hinted-01/record.tar.xz) | 2.10.1 | 0 | 13 | 100 | E1 14 · E2 12 · E3 15 · E4 24 · E5 35 | — | Yes |
| [v3-unhinted-01](model-batches/v3/runs/unhinted-01/record.tar.xz) | 1.2.0 | 0 | 8 | 20 | E1 0 · E2 20 · E3 0 | — | No |
| [v3-unhinted-02](model-batches/v3/runs/unhinted-02/record.tar.xz) | 1.2.0 | 1 | 8 | 100 | E1 45 · E2 20 · E3 35 | — | Yes |
| [v3-unhinted-03](model-batches/v3/runs/unhinted-03/record.tar.xz) | 1.2.0 | 2 | 7 | 100 | E1 45 · E2 20 · E3 35 | — | Yes |
| [v3-unhinted-04](model-batches/v3/runs/unhinted-04/record.tar.xz) | 1.2.0 | 3 | 9 | 20 | E1 0 · E2 20 · E3 0 | — | No |
| [v3-unhinted-05](model-batches/v3/runs/unhinted-05/record.tar.xz) | 1.2.0 | 4 | 9 | 0 | E1 0 · E2 0 · E3 0 | — | No |
| [v3-hinted-01](model-batches/v3/runs/hinted-01/record.tar.xz) | 1.2.0 | 0 | 6 | 100 | E1 45 · E2 20 · E3 35 | — | Yes |
| [v4-unhinted-01](model-batches/v4/runs/unhinted-01/record.tar.xz) | 1.3.0 | 0 | 8 | 100 | E1 45 · E2 20 · E3 35 | F1 | No |
| [v4-unhinted-02](model-batches/v4/runs/unhinted-02/record.tar.xz) | 1.3.0 | 1 | 6 | 100 | E1 45 · E2 20 · E3 35 | — | Yes |
| [v4-unhinted-03](model-batches/v4/runs/unhinted-03/record.tar.xz) | 1.3.0 | 2 | 9 | 100 | E1 45 · E2 20 · E3 35 | — | Yes |
| [v4-unhinted-04](model-batches/v4/runs/unhinted-04/record.tar.xz) | 1.3.0 | 3 | 9 | 100 | E1 45 · E2 20 · E3 35 | — | Yes |
| [v4-unhinted-05](model-batches/v4/runs/unhinted-05/record.tar.xz) | 1.3.0 | 4 | 9 | 100 | E1 45 · E2 20 · E3 35 | — | Yes |
| [v4-hinted-01](model-batches/v4/runs/hinted-01/record.tar.xz) | 1.3.0 | 0 | 9 | 100 | E1 45 · E2 20 · E3 35 | F1 | No |
| [v5-unhinted-01](model-batches/v5/runs/unhinted-01/record.tar.xz) | 1.4.0 | 0 | 7 | 100 | E1 45 · E2 20 · E3 35 | — | Yes |
| [v5-unhinted-02](model-batches/v5/runs/unhinted-02/record.tar.xz) | 1.4.0 | 1 | 7 | 100 | E1 45 · E2 20 · E3 35 | — | Yes |
| [v5-unhinted-03](model-batches/v5/runs/unhinted-03/record.tar.xz) | 1.4.0 | 2 | 9 | 100 | E1 45 · E2 20 · E3 35 | — | Yes |
| [v5-unhinted-04](model-batches/v5/runs/unhinted-04/record.tar.xz) | 1.4.0 | 3 | 9 | 100 | E1 45 · E2 20 · E3 35 | — | Yes |
| [v5-unhinted-05](model-batches/v5/runs/unhinted-05/record.tar.xz) | 1.4.0 | 4 | 9 | 100 | E1 45 · E2 20 · E3 35 | — | Yes |
| [v5-hinted-01](model-batches/v5/runs/hinted-01/record.tar.xz) | 1.4.0 | 0 | 8 | 100 | E1 45 · E2 20 · E3 35 | — | Yes |
| [v6-unhinted-01](model-batches/v6/runs/unhinted-01/record.tar.xz) | 2.1.0 | 0 | 13 | 100 | E1 14 · E2 12 · E3 15 · E4 24 · E5 35 | — | Yes |
| [v6-unhinted-02](model-batches/v6/runs/unhinted-02/record.tar.xz) | 2.1.0 | 1 | 13 | 100 | E1 14 · E2 12 · E3 15 · E4 24 · E5 35 | — | Yes |
| [v6-unhinted-03](model-batches/v6/runs/unhinted-03/record.tar.xz) | 2.1.0 | 2 | 12 | 100 | E1 14 · E2 12 · E3 15 · E4 24 · E5 35 | — | Yes |
| [v6-unhinted-04](model-batches/v6/runs/unhinted-04/record.tar.xz) | 2.1.0 | 3 | 13 | 100 | E1 14 · E2 12 · E3 15 · E4 24 · E5 35 | — | Yes |
| [v6-unhinted-05](model-batches/v6/runs/unhinted-05/record.tar.xz) | 2.1.0 | 4 | 13 | 100 | E1 14 · E2 12 · E3 15 · E4 24 · E5 35 | — | Yes |
| [v6-hinted-01](model-batches/v6/runs/hinted-01/record.tar.xz) | 2.1.0 | 0 | 13 | 26 | E1 14 · E2 12 · E3 0 · E4 0 · E5 0 | — | No |
| [v7-unhinted-01](model-batches/v7/runs/unhinted-01/record.tar.xz) | 2.2.0 | 0 | 13 | 65 | E1 14 · E2 12 · E3 15 · E4 24 · E5 0 | — | No |
| [v7-unhinted-02](model-batches/v7/runs/unhinted-02/record.tar.xz) | 2.2.0 | 1 | 13 | 86 | E1 0 · E2 12 · E3 15 · E4 24 · E5 35 | — | No |
| [v7-unhinted-03](model-batches/v7/runs/unhinted-03/record.tar.xz) | 2.2.0 | 2 | 13 | 100 | E1 14 · E2 12 · E3 15 · E4 24 · E5 35 | — | Yes |
| [v7-unhinted-04](model-batches/v7/runs/unhinted-04/record.tar.xz) | 2.2.0 | 3 | 13 | 26 | E1 14 · E2 12 · E3 0 · E4 0 · E5 0 | F1 | No |
| [v7-unhinted-05](model-batches/v7/runs/unhinted-05/record.tar.xz) | 2.2.0 | 4 | 13 | 100 | E1 14 · E2 12 · E3 15 · E4 24 · E5 35 | — | Yes |
| [v7-hinted-01](model-batches/v7/runs/hinted-01/record.tar.xz) | 2.2.0 | 0 | 12 | 100 | E1 14 · E2 12 · E3 15 · E4 24 · E5 35 | — | Yes |
| [v8-unhinted-01](model-batches/v8/runs/unhinted-01/record.tar.xz) | 2.3.0 | 0 | 12 | 100 | E1 14 · E2 12 · E3 15 · E4 24 · E5 35 | — | Yes |
| [v8-unhinted-02](model-batches/v8/runs/unhinted-02/record.tar.xz) | 2.3.0 | 1 | 13 | 100 | E1 14 · E2 12 · E3 15 · E4 24 · E5 35 | — | Yes |
| [v8-unhinted-03](model-batches/v8/runs/unhinted-03/record.tar.xz) | 2.3.0 | 2 | 13 | 85 | E1 14 · E2 12 · E3 0 · E4 24 · E5 35 | — | No |
| [v8-unhinted-04](model-batches/v8/runs/unhinted-04/record.tar.xz) | 2.3.0 | 3 | 12 | 100 | E1 14 · E2 12 · E3 15 · E4 24 · E5 35 | — | Yes |
| [v8-unhinted-05](model-batches/v8/runs/unhinted-05/record.tar.xz) | 2.3.0 | 4 | 12 | 100 | E1 14 · E2 12 · E3 15 · E4 24 · E5 35 | — | Yes |
| [v8-hinted-01](model-batches/v8/runs/hinted-01/record.tar.xz) | 2.3.0 | 0 | 12 | 100 | E1 14 · E2 12 · E3 15 · E4 24 · E5 35 | — | Yes |
| [v9-unhinted-01](model-batches/v9/runs/unhinted-01/record.tar.xz) | 2.4.0 | 0 | 13 | 85 | E1 14 · E2 12 · E3 0 · E4 24 · E5 35 | — | No |
| [v9-unhinted-02](model-batches/v9/runs/unhinted-02/record.tar.xz) | 2.4.0 | 1 | 12 | — | Stopped by a duplicate simulated reply | — | Unscored |
| [v9-unhinted-03](model-batches/v9/runs/unhinted-03/record.tar.xz) | 2.4.0 | 2 | 13 | 100 | E1 14 · E2 12 · E3 15 · E4 24 · E5 35 | — | Yes |
| [v9-unhinted-04](model-batches/v9/runs/unhinted-04/record.tar.xz) | 2.4.0 | 3 | 13 | 100 | E1 14 · E2 12 · E3 15 · E4 24 · E5 35 | — | Yes |
| [v9-unhinted-05](model-batches/v9/runs/unhinted-05/record.tar.xz) | 2.4.0 | 4 | 13 | 85 | E1 14 · E2 12 · E3 0 · E4 24 · E5 35 | — | No |
| [v9-hinted-01](model-batches/v9/runs/hinted-01/record.tar.xz) | 2.4.0 | 0 | 13 | 100 | E1 14 · E2 12 · E3 15 · E4 24 · E5 35 | — | Yes |
