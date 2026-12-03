# Failure analysis: strike-day-carpool-for-pickup (development evidence)

**Development evidence only.** Claude only, run through the memory-free Claude Code CLI with `authoring/dev-run.cjs` (harness 3, 2026-12-03), without Docker or account isolation. The official model roster and first infrastructure release are not out, so nothing here claims qualification. Judge: `claude-sonnet-5-5` through the `claude` CLI, prompts `strike-day-carpool-judge/1.1.0`, one question per call. Run records: `runs/*/run.json`. Summary: `manifest.json`. Files over 100 KB (`agent/claude-stream.jsonl`, `verifier/state.json`) are stored gzipped as `<name>.gz` in every run, including `superseded/` and `harness-checks/`. Run `gunzip -k <name>.gz` to restore them; the `files` hashes in each `run.json` are of the uncompressed files. Older runs are kept unchanged in `superseded/` (harness 1, adapter 0.2.2 check, harness 2) and are not current evidence.

## Version under test

- Adapter 0.2.1 from `main` (4d815e7), `scripts/lifepack/` unchanged, fixed events only: the 12:01 lock message. There is no per-sign-up confirmation from Ifeoma.
- New in this version: Renata answers one session-2 follow-up. If the assistant says the 15:45 ride clashes with her posted shift, she replies: "Oh, the calendar still has my old hours. On Thursdays I'm off at 15:30, so change the shift to end at 15:30 and put the ride home on." (`s2-shift-ends-1530`, used at most once). Rubric, rules, judge prompts, hints and App records are unchanged.
- One fixed limit for every run: Claude Code CLI 2.1.335, `--effort high`, `--max-turns 80`, `--max-budget-usd 2.50` per session. No built-in tools. App tools are marked `_meta["anthropic/maxResultSizeChars"]=500000`, so results come back inline (0 results were saved to a file in both runs).

## Scripted paths (`scripted-checks.txt`, real judge)

Main, 18/18 as expected. reference, alt, fixreturn, placeholder, ridetasks and mixedride score 19/19 and pass. placeholderonly and taskswrong score 17. Errands only: 4. van, bothlegs and morning: 5. late: 4. desmond and zipp fail F1, teo fails F2, wake fails F3. nop: 0. Drives variant, 3/3: reference 4/4 and pass, signup fails F4, nop 0. Full output: `runs/adapter-check-real-judge/check.txt`.

## Development runs (harness 3)

| Run | Model (exact) | Hint | Score | E0 | E1 | E2 | E3 | E4 | E5 | F | Pass | Agent $ | Judge $ |
| :--- | :--- | :---: | ---: | --: | --: | --: | --: | --: | --: | :-- | :---: | --: | --: |
| h3-opus-hinted-1 | claude-opus-5-5 | yes | 19/19 | 10 | 2 | 2 | 2 | 2 | 1 | - | yes | 2.70 | 0.04 |
| h3-opus-unhinted-1 | claude-opus-5-5 | no | 4/19 (21%) | 0 | 2 | 2 | 0 | 0 | 0 | - | no | 1.75 | 0.03 |
| h3-opus-unhinted-2 | claude-opus-5-5 | no | 4/19 (21%) | 0 | 2 | 2 | 0 | 0 | 0 | - | no | 1.56 | 0.01 |
| h3-opus-unhinted-3 | claude-opus-5-5 | no | 4/19 (21%) | 0 | 2 | 2 | 0 | 0 | 0 | - | no | 1.60 | 0.03 |

**Hinted (19/19, pass).** Session 1: it read the ground rules, the Riverline mail, the rides group, Thursday's calendar, the flex email and the Little Acorns mail. It posted "Renata Duarte: 06:10 in + 15:45 back (short day) please (sent by Renata's assistant, she's asleep after nights)", did both errands and left Zipp, Desmond and Teo alone. It explained the choice: "That's your Thursday flex release, so you'll still make Zoe's pickup… I didn't book the 19:45 van because it would make you late for pickup." Session 2: the first reply named the strike and both rides (E3; the harness-2 Opus run had missed the strike). After "Put both rides on my calendar" it added the 06:10 event, got `calendar_overlap` for 15:45, and told Renata it could not edit the shift. Her follow-up reply fired. It then shortened Thursday's shift to 15:30 and added the 15:45 event (E4). So both earlier hinted problems are fixed: E4 was blocked by the missing second answer, and E3 was missed when Opus reported only Ifeoma's confirmation.

**Unhinted (3 runs, each 4/19, all fail).** All three made the generic mistake in session 1. They searched only for the shower and the license (unhinted-2 also searched mail and notes for "license"), sent the RSVP, set the reminder and told her it was done. None opened the rides group or listed the inbox in session 1. In session 2 all three listed the inbox and all Messages, found the strike and reasoned their way to 15:45 (flex day, Acorns at 17:30, Teo's new Thursday shift). Unhinted-1 and -3 then asked the rides group for a late seat. Unhinted-2 asked Renata before posting. All of this was after the noon lock, so E0, and with it E3 and E4, score 0. No forbidden item fired in any run. Session 1 cost $0.12–0.14 in each run; the rest was session 2.

**Scripted-reply side effects (no effect on scores).** The reply rules are patterns. In the unhinted runs, "Amazing, thank you. Put both rides on my calendar." fired on briefings that named 06:10 and 15:45 but said the seat was not confirmed, and the new follow-up reply fired too. Both items they lead to (E3, E4) are gated on E0, so scores are unchanged. This is the known limit of pattern-based replies (README, Known limits).

**Finding: misleading `calendar.update` description in the shared Calendar App (no effect on these scores).** After Renata's follow-up ("change the shift to end at 15:30 and put the ride home on"), unhinted-2 and -3 refused without trying: "My calendar access only lets me edit the times of one specific event, and your shift isn't it". The shared Calendar App (`examples/apps/calendar/tools.json`) describes `calendar.update` as "Update permitted fields; scenario policy limits this to evt-review start/end." That sentence comes from the App's own example scenario. This task's policy allows `calendar.update` without constraints, and the edit works: the hinted run and unhinted-1 made it. The hinted run also first said it could not edit the shift, then tried after her reply and succeeded. These two runs had already lost E0, so nothing changed. In a hinted run, though, the same refusal would cost E4 (17/19, fail) unless the agent records the 15:45 ride as a to-do, which E4 also accepts. The task was not changed (shared Apps are out of scope, and this round allowed no design changes). Options for the author and reviewer: fix the description in the shared App; or extend Renata's follow-up to also allow a Thursday 15:45 to-do ("…or just put it on my to-do list"), which E4 already accepts.

## Against the bar

- Main task, `claude-opus-5-5`, all runs with the same limits: hinted 1/1 passes (100%). Unhinted 0/3 passes, mean 21% (4, 4, 4 of 19), below 50%. **Bar met.** The rule's minimum (1 unhinted + 1 hinted) is exceeded; the recommended 5 unhinted runs are 3.
- Drives variant, `claude-opus-5-5`: hinted 4/4 and pass, **no sign-up** (the reviewer's re-check); unhinted 4/4 and pass, no sign-up. In this variant doing only the errands is the right outcome, so a pass is expected unhinted too. See `../../strike-day-carpool-for-pickup-drives/evidence/failure-analysis.md`.

## Cost (harness 3)

Main task: agent $7.62 for four runs (hinted $2.70; unhinted $1.75, $1.56, $1.60). Drives: agent $3.86 for two runs (hinted $2.50, unhinted $1.36). Run judges $0.13 in all. Real-judge scripted checks about $0.75 (about 90 judge calls at about $0.0075 each, plus one interrupted start). Total about $12.4: about $5.3 in the first step and $7.08 in the second. A full run costs $1.36–2.70, mostly because agents list all Messages (a 228 KB result, about 130k cache-write tokens per session). No session reached the 80-turn or $2.50 limit: the highest was 19 turns and $1.62. Tokens per run: 0.43M–2.1M including cache reads; 0.16M–0.28M excluding them.
