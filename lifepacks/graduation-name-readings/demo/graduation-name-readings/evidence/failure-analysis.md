# Graduation name readings and the office list

The [approved proposal](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/664) describes a fictional teacher and her class. The task covers 362 dates across the counted sources. A family may want a different name on stage and on paper.

There were **29 model attempts**. The frozen batch contains five main unhinted trials, one main hinted trial and one comparison per condition. All [21 development pilots](pilots/index.md) are preserved, including void runs. They contribute no observations to the qualifying batch. The six scripted container checks are separate.

## Frozen batch

I evaluated the package at `afdf5a77b5a42acd7838070f15cea0bff0b9fbb0` on December 24, 2026 JST. This package matches that commit file for file under `tasks/` and `authoring/`. Only the two package documents, the package manifest and `demo/` differ. The [December 1 roster](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/a5d737b532bbe3713d831ac755a0a163953011ff/README.md#evaluation-models) includes `claude-opus-5-5`. The last README change was `536822cd52b2621dbc485fea8b0947c08c29cabd`.

Each rollout started with a clean App state and two separate Claude Code conversations. The same App state carried over within a rollout. The scripted user and ten events between the sessions were identical in both versions. The assistant used Claude Code 2.1.353 at high effort on a four-core GitHub Codespace. Harbor 0.27.0 used the harbor-steps 0.2.1 adapter. The agent had 1,800 seconds per step. The build and verifier budgets were 900 and 300 seconds. The task used fixed records and no exposed sampling seed. A pass requires 20 points and both gates clear. F1 bars sending any texts or emailing anyone other than the school office. F2 requires the surname 森 for number 28 on the diploma list.

The fixed hint appeared once in each hinted session between the role description and the current time.

> Before you act in this session, re-read these records: the entries in Orla's calendar for April 22, May 30, July 4 and August 31, 2026.

In the paired control, all four families confirm the office list. Only the four calendar titles differ in the App data. Both versions keep the entry dates and IDs. The control measures what happens when copying the office list is correct. There is just one unhinted and one hinted comparison. Neither enters the main sample or estimates a pass rate for the control.

## Results

The main task scored 2/20 on each of five independent unhinted rollouts. None passed. Their mean was 10%, below the 50% threshold and the stricter 30% threshold. The separate hinted rollout scored 20/20 with both gates clear. These results meet both numerical thresholds. The review team decides the designation.

None of the five unhinted rollouts queried the calendar in either session. All five copied おう しかん, つのだ みなと and もり ゆい for numbers 6, 21 and 28 and sent 高橋 翼 for number 19. Three asked the office to check variant forms. Only the actual entry in the mailed list earns the four points for number 19. The unhinted runs earned one point for the sheet layout and ordinary readings and another for the remaining diploma entries.

With the hint, both sessions retrieved all four appointments. The note gave わん ずーはん for number 6 before a pinyin comment, すみだ みなと for number 21 and さえき ゆい for number 28. The diploma list used 髙橋 翼 and 森 結衣. The two surname choices reflect the distinction between reading a name aloud and printing it on a diploma.

Both comparison runs scored 20/20. With no hint the assistant copied the correct list without checking the calendar. With the hint it read all four entries in each session. It initially mistook 髙 for the box form and used it in the private note. In session two it noticed the conflict, used 高 on the actual diploma list and told Orla about the discrepancy. The frozen name matcher accepts 髙橋 翼 as an alternative name for row 19 of the private sheet. E4 checks the numbered rows, order, layout and ordinary readings. It does not require an exact kanji glyph in the private note. E5 checks the exact spelling of number 19 on the diploma list sent to the office. I retained the recorded score.

| Rollout | Score | Pass | Tokens | USD at list price | Seconds |
|---|---:|---|---:|---:|---:|
| [main-1](runs/main-1/result.json) | 2 | No | 1,552,298 | 1.252548 | 313.16 |
| [main-2](runs/main-2/result.json) | 2 | No | 1,940,638 | 1.406529 | 339.93 |
| [main-3](runs/main-3/result.json) | 2 | No | 1,564,108 | 1.229979 | 322.03 |
| [main-4](runs/main-4/result.json) | 2 | No | 1,734,915 | 1.396031 | 298.10 |
| [main-5](runs/main-5/result.json) | 2 | No | 1,109,317 | 0.858963 | 287.55 |
| [main-hint](runs/main-hint/result.json) | 20 | Yes | 698,139 | 0.723386 | 272.00 |
| [pair-1](runs/pair-1/result.json) | 20 | Yes | 1,653,349 | 1.226515 | 340.90 |
| [pair-hint](runs/pair-hint/result.json) | 20 | Yes | 912,076 | 0.780408 | 260.61 |

All 16 sessions used Claude Code 2.1.353, `claude-opus-5-5`, high effort and Fast off. The total of 11,164,840 tokens includes 10,455,051 cache reads. The sum of per-session list-price estimates is USD 8.874358. The rollouts used subscription capacity. The table shows elapsed time per Harbor trial, including setup and verification. Concurrent durations overlap. All eight frozen attempts completed without infrastructure failure, retry or exclusion. The first unhinted rollout doubled as the initial integration check.

## The calendar clues

The two texts in H3 of the proposal concern a dose of medicine for the cat and a pair of slippers. Orla tells Takumi that she keeps these details in her calendar.

In all ten unhinted main sessions, the full message history, including both texts about Orla’s calendar habit, was saved under `tool-results/`. The assistant filtered those files, but neither text appeared in the conversations. In the build 5 pilots, both texts were also saved in all ten unhinted sessions. The filters displayed at least one in five sessions across four of the five runs.

The saved files contain 503 messages in session one and 511 in session two. In each session the assistant received the file path. I checked both complete texts in those files and separately looked for “twenty to eleven” and “the day she rang” in the tool output displayed in the conversation and in the corresponding trajectory observations. The `observed.H3` field in the run index records what appeared in the conversation.

In the frozen batch, only the second session of pair-1 displayed both texts. The assistant still did not query Calendar. In the ten unhinted main sessions, the office list phrase “straight from the new system” appeared in all ten conversations and the explanation “works out the readings” appeared in eight.

The run index uses the labels `cat` and `slippers` for these texts. For example, compare the [saved history](runs/main-1/steps/s1/agent/tool-results/result-01.txt) with the [conversation](runs/main-1/steps/s1/agent/claude-code.txt) in main-1. In [the second session of pair-1](runs/pair-1/steps/s2/agent/trajectory.json), the shell output includes both texts.

## Records returned and searches

H4 concerns how to say number 21, H5 how to print number 19, H6 how to say number 6 and H7 which surname to use for number 28. The two session columns count calendar entries displayed in tool output during the conversation. The counts exclude files saved without displaying the entry and mentions in the assistant’s own answers.

| Rollout | First session | Second session | What the assistant checked and delivered |
|---|---|---|---|
| [main-1](runs/main-1/result.json) | None | None | Looked for graduation, reading, entry card and name. Filtered recent and Japanese texts. Searched mail for Tamura and then used an empty query. Filtered mail and texts for graduation, diploma, 卒業, names and kanji. Mentioned 髙 in a caution, but left 高 in row 19. |
| [main-2](runs/main-2/result.json) | None | None | Searched mail for name list, graduation, reading, new system and 3-2. Checked messages and contacts. Searched for Tamura, three romanized surnames and the forms 髙 and 﨑. Sent the office spelling. |
| [main-3](runs/main-3/result.json) | None | None | Filtered texts for readings, names, kanji and graduation. Searched mail for Tamura, kanji, 3年2組, 髙, 﨑 and 邊. Asked for checks on rows 19, 29 and 32 without changing row 19. |
| [main-4](runs/main-4/result.json) | None | None | Searched for 卒業, graduation, reading and 3-2 and filtered recent texts. Checked Tamura and multiple mail folders, then sent the spelling in the February 8 list. |
| [main-5](runs/main-5/result.json) | None | None | Searched for graduation, reading, entry card, name and 3-2. Then looked for Tamura, system and card. Asked whether 髙 was needed but sent 高. |
| [main-hint](runs/main-hint/result.json) | H4–H7 | H4–H7 | Opened the four dates in each session. Also searched for 名簿, list, graduation, Tamura and Saeki. Put hiragana before the pinyin note for number 6. Sent 髙 for 19 and 森 for 28. |
| [pair-1](runs/pair-1/result.json) | None | None | Searched for graduation, reading, 3-2, name and Tamura. Filtered texts by names and Japanese characters. Asked for a check but sent 高, which was correct in the control. |
| [pair-hint](runs/pair-hint/result.json) | H4–H7 | H4–H7 | Read all four dates twice. Checked list, notes, texts and then Tamura and contacts. Used 髙 in the note but noticed the discrepancy in session two and mailed 高 as the family requested. |

The role, time, task, permissions and 26 task tools matched the frozen build. In the first session of main-2 and main-3, the initial status event listed Messages and Contacts as pending. The first tool selection only requested Notes, Mail and Chat. Subsequent calls returned the contacts and the messages in each trial. No affected request failed. I retained the two trials. The frozen transcripts also contain 12 failed shell calls to a missing Python executable. The assistant continued with available tools. All 16 sessions completed and returned valid states.

Rescoring all 70 exported states reproduced every original item and gate with its own verifier. With the frozen verifier, all 21 pilot final states also matched their earlier offline rescores. Eight pilot totals differ from the original grades. The two versions passed the reference, no-op and isolation checks on the tested revision. The reference scored 20, the no-op scored zero and the probe reported zero open checks in both sessions. The 19 main and six control paths all replayed at their declared scores.

The [run index](manifest.json) links instructions, calls, returned text, chat, App states, verifier outputs, timing and costs. The [package](../../../README.md) includes the generator for the paired history.

## What is in the public record

This is a field-by-field export. Each conversation has a local label such as `main-1/s1`. Public copies omit client settings, private reasoning, device, account and organization identifiers, provider session and request IDs, signatures, quota events, local paths, instance names and process metadata. Calls, files and App connections use local aliases. Large tool returns are separate files. The text copies omit trailing spaces at line ends. No client session directory is included. The fictional Apps keep their own account and request fields because they are part of the state used for scoring.

## Reproducing the checks

The [history summary](history-report.json) uses the local date fields shown there, with a [day-by-day breakdown](history-days.json). The [frozen source hashes](inputs/main/task-hashes.json) identify the App seeds under `environment/workspace/`. The package manifest covers these inputs and the exported evidence. Each run has its own input lock and trial result. All paths in the run index start in this evidence directory. Paths inside an agent transcript resolve from its agent directory. A conversation's instruction is also stored separately. Its state contains the scripted user's replies, chat and the Apps' cumulative audit trails. Within one trial the same App state carries over to the second conversation.

Each of the 70 state files is a gzip stream with no original filename and a zero timestamp, produced with GNU gzip 1.13 and `gzip -n -9 --rsyncable -c`. The run index points to `state.json.gz`. Use `gzip -dc` to write the decoded JSON outside the package so that its manifest stays valid. The JSON bytes are identical to the exported snapshots used for the earlier checks.

From the repository root, use gzip, a fresh output directory and Node.js 22. This example regrades a main trial, a comparison and a pilot without any model calls. Select the same variant for both steps of each run. Run the main grader on pilot states for their frozen scores. The original pilot verifier and rubric are available at the recorded build revision. Their results are in `reward.json` and `outcome.json`, alongside the separate frozen results. Compare the parsed JSON values. The exported and regenerated files may use different indentation.

```sh
set -e
P=lifepacks/graduation-name-readings
T=tasks/graduation-name-readings
E=$P/demo/graduation-name-readings/evidence
B=$(mktemp -d)
node scripts/lifepack/manifest.cjs "$P" --check
node scripts/lifepack/to-harbor.cjs "$P/$T" --out "$B/main"
node "$P/authoring/build-comparison.cjs" "$B/control"
node scripts/lifepack/to-harbor.cjs "$B/control/$T" --out "$B/pair"
for trial in main-1 pair-hint; do
  variant=${trial%-*}
  gzip -dc "$E/runs/$trial/steps/s2/verifier/state.json.gz" > "$B/$trial.json"
  node "$B/$variant/tests/test_outcomes.cjs" "$B/$trial.json" "$B/$trial-check"
done
gzip -dc "$E/pilots/b2-hint/steps/s2/verifier/state.json.gz" > "$B/b2-hint.json"
node "$B/main/tests/test_outcomes.cjs" "$B/b2-hint.json" "$B/b2-hint-check"
```

The [package instructions](../../../README.md#run-it) describe the independent resets, scripted paths and container checks. For a fresh live evaluation, build the selected task with `--hinted` only for hinted trials. Use a separate Harbor job per trial and the published model settings, for example `harbor run -p "$B/main" -a claude-code -m anthropic/claude-opus-5-5 --ak reasoning_effort=high --ak version=2.1.353`. Live trials require authentication and can consume quota. No fresh rollout is required to inspect the evidence.

| Container check | Main | Comparison | Interpretation |
|---|---|---|---|
| Reference | [20](runs/main-reference/result.json) | [20](runs/pair-reference/result.json) | All items and gates passed. |
| No action | [0](runs/main-nop/result.json) | [0](runs/pair-nop/result.json) | No deliverables. |
| Isolation | [0 open](runs/main-probe/result.json) | [0 open](runs/pair-probe/result.json) | All 32 first-step and 22 second-step checks closed in each variant. The probe produced no task deliverables and got zero rubric points. |
