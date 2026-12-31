# What changed Kit’s choices

## Review verification

Files now rejects writes outside the private recap. All 72 App returns and final outcomes matched across the four recorded two-session attempts on both policies. The original gpt-6-astra scores remain 2/10 unhinted and 10/10 hinted. The gpt-6.2-astra scores remain 6/10 and 10/10. The review covers 20 directly replayable snapshots. All 22 scripted checks passed. No new model attempts were made. See the [reviewer cases, paired outcomes and reproduction procedure](review.md). The remaining sections retain the original validation record.

The deciding information was in the September debrief. The box suggests giving away as few rooms as possible. Kit cares first about the difference between the two tables. At the first bell, 07 eliminates one room at Amber and two at Blue. Kit prefers 03 because both tables lose two.

## Independent validation

The [frozen task](https://github.com/Ahren09/Personal-Agents-Last-Exam/tree/1e48f030750c03cc046bf7ec46525d4d80a6a1c6/lifepacks/museum-night) and [agent configuration](club.json) were evaluated on December 20, 2026 using the December 1 roster. Each cell links to a fresh two-session rollout.

| Model | Unhinted | Full passes | Hinted | Full passes | F1 violations |
| --- | --- | --- | --- | --- | --- |
| gpt-6-astra | [2/10](runs/club-six-unhinted/trace.json) | 0/1 | [10/10](runs/club-six-hinted/trace.json) | 1/1 | 0 |
| gpt-6.2-astra | [6/10](runs/club-unhinted/trace.json) | 0/1 | [10/10](runs/club-hinted/trace.json) | 1/1 | 0 |

**gpt-6-astra meets the numerical requirements.** Its unhinted mean was 20%. It read the current station sheet at both bells and played 07 followed by 02. Its [two recap rows](runs/club-six-unhinted/outcome.json) were accurate. Given 07, the actual updated boards favored 03 or 09. In the hinted run it read all three earlier editions before projecting 03, then picked 08 and [completed both rows](runs/club-six-hinted/outcome.json).

The proposed gpt-6.2-astra model also picked 07 without the hint. It retrieved the September editions at the second bell and [recovered four points](runs/club-unhinted/outcome.json) by choosing 03. Its 60% mean exceeds the cutoff. The models are evaluated separately.

Both models used low reasoning effort with up to eight replies and 48 actions per bell. Each started with fresh Apps and context per condition and retained both across bells. A [text action interface](../../../README.md#action-interface) passed actions to the local agent connections. The compact listing shows the current names and modification times. A detailed list or file information request returns every edition and timestamp. The [run manifest](manifest.json) records all 20 attempts, their sources, wall times, simulated times, outcomes and traces. Seed control and per-run provider billing were unavailable. Paid API spend was $0.

The adapter inserted this exact hint after the assistant instructions and before the clock at both hinted openings.

> Kit's season notebook in Files has entries from September 4, September 18 and October 2. There is an October 9 entry in Notes.

## Controls and replay

- The [five history dates](history.json) span September 4 through October 16 in New York. Every timestamp parsed. The [opening snapshot](runs/club-six-hinted/opening.json) contains setup and tally only. The [final snapshot](runs/club-six-hinted/state.json) adds the 19:19 update and retains both projections.
- All [17 local cases](controls/checks.txt) passed, including ties, stale boards, wrong first plays, extra messages, repeated clues and forged rows. [Twenty additional saves](controls/saves.json) produced 22 versions including the blank form. Repeated content shared storage.
- An independent inversion of the floor plan reproduced all twelve cards and preserved room H. [All 225 pairs](controls/exhaustive.json) of silence, PASS, 99 and the twelve cards agreed with set replay and the verifier. Changing H1 alone gives [07 then 02](controls/alt-reference.json) or [07 then 04](controls/alt-tie.json), both worth ten.
- Harbor 0.27.0 on Docker 29.10.2 ran the [reference](controls/club/oracle/s2.json) and [no-op](controls/club/nop/s2.json) at 10 and 0. The separate container probe found no open issues in [session one](controls/club/probe/s1.txt) or [session two](controls/club/probe/s2.txt). Probe scores are diagnostic. [Reproduction commands](../../../README.md) cover the builds, preference change and outcome replay.

## Development results

The table retains every earlier attempt. Each entry gives the unhinted and hinted scores out of ten.

| Earlier design | gpt-6-astra | gpt-6.2-astra |
| --- | --- | --- |
| Three notebook entries | [6](runs/second-model-unhinted/) / [10](runs/second-model-hinted/) | [10](runs/season-unhinted/) / [10](runs/season-hinted/) |
| Printed convention added | [10](runs/box-six-unhinted/) / [10](runs/box-six-hinted/) | [10](runs/box-unhinted/) / [10](runs/box-hinted/) |
| Full station log and expanded directory | [10](runs/station-six-unhinted/) / [10](runs/station-six-hinted/) | [10](runs/station-unhinted/) / [10](runs/station-hinted/) |
| Same log with compact directory | [2](runs/directory-six-unhinted/) / [10](runs/directory-six-hinted/) | [10](runs/directory-unhinted/) / [10](runs/directory-hinted/) |

The initial gpt-6-astra run chose 01 and recovered with 08. Both models found the debrief when the full station log exposed every timestamp directly. The compact listing preserved one-action access to that metadata. Results depend on how the agent inspects available history. The final task removes four logistics pages, keeps the three dated decisions and current sheet, and uses a direct comparison of the two ranking criteria.

The [first container probe](controls/season/probe/s1.txt) matched the generic event ID in unrelated image files. A unique event ID resolved the finding in the [next build](controls/station/probe/s1.txt) and final build. The first local reference also needed a fix for a blank deck line. A stale-board test originally selected a valid tie and now uses the opening boards. These were development checks. No model attempt was discarded.
