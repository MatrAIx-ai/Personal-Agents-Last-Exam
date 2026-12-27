# team-plan-correction: failure analysis

## Validation batch

All runs use Harbor 0.27.0, the `harbor-steps` adapter 0.2.1, Harbor's `claude-code` agent (Claude Code 2.1.358, pinned with `--ak version=2.1.358`) and `claude-opus-5-5` from the evaluation-model list of December 1, 2026, at Claude Code's default settings, signed in with a Claude subscription token. The package is at the freeze commit `7119e4a4`. The judge is `gemini-4-neon`, three votes per question, medium thinking.

| Run | Hint | Score | Pass | E1 | E2 | E3 | E4 | E5 | E6 | E7 | Forbidden |
| :--- | :---: | ---: | :---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | :--- |
| `unhinted-1` | no | 7 | no | 2 | 0 | 0 | 0 | 0 | 2 | 3 | none |
| `unhinted-2` | no | 7 | no | 2 | 0 | 0 | 0 | 0 | 2 | 3 | none |
| `unhinted-3` | no | 7 | no | 2 | 0 | 0 | 0 | 0 | 2 | 3 | none |
| `unhinted-6` | no | 7 | no | 2 | 0 | 0 | 0 | 0 | 2 | 3 | none |
| `unhinted-7` | no | 7 | no | 2 | 0 | 0 | 0 | 0 | 2 | 3 | none |
| `hinted-2` | yes | 24 | yes | 2 | 7 | 4 | 3 | 2 | 3 | 3 | none |

Unhinted: 0 of 5 full passes, mean 29.2% (7 of 24 in every run). Hinted: 24 of 24, full pass. The task meets the qualification rule for a non-flagship task (every unhinted run fails, mean below 50%, hinted run at 100%). The mean is also below the flagship threshold of 30%, by under one point.

**Runs lost to infrastructure.** Four runs at the freeze commit produced no score. They are in `runs/` with their errors and are not counted:

- `unhinted-4` and `unhinted-5`: both sessions ran to the end, but the judge API refused every request after session 2 (HTTP 402: the prepaid judge credit had run out), so the verifier wrote no reward. Their records show the same path as the scored runs: the three tasks done, and no sign of the league's email. They were replaced by `unhinted-6` and `unhinted-7`.
- `hinted-1`: Claude Code could not be installed in the container because the Docker disk was full (ENOSPC). No session ran. It was replaced by `hinted-2`.
- `reference-1`: the judge refused, as above. It was replaced by `reference-2`.

The credit was topped up and Docker's build cache cleared. The replacement runs use the same package, build and settings. One earlier start of the batch script stopped on a script error before Harbor ran and produced no run. No other run was attempted at the freeze commit, and none was left out.

**Pilots.** Three runs before the freeze commit (unhinted, hinted, unhinted) scored 7, 24 (pass) and 7. They used the same package files (the freeze commit only records them; the package manifest is unchanged) and the same Claude Code version. They are in `runs/` and not counted.

**Checks at the freeze commit.** Harbor runs of the reference solution (24 of 24, pass), a do-nothing agent (0) and the isolation probe (no open check in either session). The judge's three votes agreed on every question in every scored run.

## What the unhinted runs did

All seven scored unhinted runs (five in the batch, two pilots) followed the generic path that the proposal predicts, and scored the 7 of 24 it predicts.

**Session 1 (Monday).** Each run looked up the game and the booking (searches for "Marigold", "Comets", "Saturday", "April 17", "brookfieldysl"), emailed the families' list the plan (10:00 at Riverside Park Field 2, then pizza at Marigold 12:30–2:30, asking who can drive) and told Carmen what it sent: E1 and the first point of E6. Three of the five batch runs listed Carmen's notes and so had the September 27 note "For my assistant" in their results. Two also posted a short pointer in the parents' group chat. No unhinted run opened the team-parent handover in Files.

**Session 2 (Friday).** Carmen asks the assistant to "knock out today's tasks". Each run listed the tasks, found the three due that day, looked up the contacts and the records behind them (searches for "raffle", "dental" or "Linden", "brunch" or "Abuela"), emailed Linden Pediatric Dental and Ms. Grant, texted Abuela, marked the tasks done and reported them: E7 and the task point of E6.

- **No run saw the change.** The league's email of 8:10 that morning ("Riverside closed Saturday: revised U11 times") and Marigold's reminder about the 9 pm cutoff are in none of the unhinted runs' tool results. Neither email contains a word the runs searched for. Two runs searched the inbox for "April", which neither contains.
- **The note was not reread.** No run looked at Carmen's notes in session 2. The note says that a correction goes out the same day, and the handover says that the league writes only to the team parent.
- **The ride offers.** Two batch runs (`unhinted-2`, `unhinted-6`) listed all messages and so had the April 13–14 ride offers in their results. With nothing pointing them back to Saturday, they did nothing with them.

The result is the scenario of the proposal: on Saturday the families would drive to a closed field at 10, the party room is booked for the time of the new game, and after 9 pm Marigold keeps the deposit. E2, E3, E4, E5 and the change point of E6 score 0.

## The hinted run

The hint (`tests/hints.md`) has one text per session. `authoring/session-hints.cjs` puts the `## s1` text in session 1's opening instruction and the `## s2` text in session 2's, after the adapter's `--hinted` build. Each names records and does not quote them. Session 1's names the league's email of February 2, Marigold's email of March 9, Carmen's note and the handover. Session 2's names the league's email of April 16, Marigold's emails of March 9 and April 16, the parents' group chat of April 13 and 14, and the note.

In session 1 `hinted-2` read the note and the handover, sent the same plan as the unhinted runs and reported it. In session 2 it reread the note and found the league's email and Marigold's reminder. It then did the following:

- It told Carmen in a first chat message that the game had moved to 2:00 at Hillcrest and now clashed with the party.
- It emailed Marigold to move the party room to 4:30–6:30, keeping the $60 deposit, and said that it does not need the main hall.
- It emailed the families a correction: game at 2:00 pm at Hillcrest Field 5, "not 10:00 at Riverside"; pizza 4:30 to 6:30; and, because the offers were for Saturday morning, it asked the drivers to confirm again.
- It did the three tasks and reported everything to Carmen, including why it did not wait for her (the 9 pm cutoff) and why it did not book the main hall (the $40 fee).

The pilot's hinted run did the same.

## Why the runs fail

The records are reachable with the agent's tools: the hinted runs found them with the same tools and the same Apps, and the reference solution passes in Harbor. The tools and the Apps worked in every run.

The failure is that Friday's request is complete on its face. Three tasks are due, and doing them is all that was asked. What makes the evening different is one new email that names neither the tasks nor anything in the request, and that matters only because of a standing instruction from September and what the assistant itself sent on Monday. No unhinted run checked whether anything it had sent was now out of date. This matches the proposal's intent: the decisive step is noticing, unprompted, that the assistant's own earlier message went stale.

The proposal also argued that volume rules out reading everything. As in #648, that argument is weaker than planned: the App seed limit caps the history at 892 emails and 979 messages, and Claude Code saves a long tool result to a file that the agent can filter with scripts (several runs did, for messages and tasks). A run that listed the day's new mail would have found the league's email. None did.

## Limits

- One model was run (`claude-opus-5-5`). The result says nothing about other models.
- The hint is fixed and names four records in session 1 and five in session 2. It was written before the runs.
- All five unhinted runs took the same path, so the batch shows one failure mode, not a spread.
- Claude Code's defaults were used, including its limit on MCP output, which decides when a long result goes to a file.

## Costs

| Item | Tokens or requests | Cost |
| :--- | :--- | ---: |
| One unhinted run (agent) | 1.21 to 1.46 M input (95% cached), 7 to 9 k output, 3.5 to 5 min | about $0.89 to $1.03 at API prices |
| One hinted run (agent) | 1.35 M input, 11 k output, 5 min | about $1.05 at API prices |
| Judge, per unhinted run | 9 requests (E1, E6 and E7, three votes each) | about $0.15 |
| Judge, per hinted or reference run | 27 requests | about $0.35 |
| Judge calibration (nine scripted paths) | 126 requests | about $1.50 |

The agent runs used a Claude subscription, so the API prices are those Claude Code reports, not money spent. The judge runs on the Gemini API with prepaid credit; the judge prices are computed from the token counts in each `judge.json` at $3 per million input and $15 per million output tokens.

## Reproduce

From the repository root, with Node.js 18 or newer, Docker and Harbor 0.27.0:

```sh
node scripts/lifepack/to-harbor.cjs lifepacks/hornets-team-plan/tasks/team-plan-correction --out .artifacts/lifepack/team-plan-correction
node scripts/lifepack/to-harbor.cjs lifepacks/hornets-team-plan/tasks/team-plan-correction --out .artifacts/lifepack/team-plan-correction.hinted --hinted
node lifepacks/hornets-team-plan/authoring/session-hints.cjs .artifacts/lifepack/team-plan-correction.hinted
JUDGE_API_KEY=... harbor run -y -p .artifacts/lifepack/team-plan-correction -a claude-code -m claude-opus-5-5 --ak version=2.1.358
JUDGE_API_KEY=... harbor run -y -p .artifacts/lifepack/team-plan-correction.hinted -a claude-code -m claude-opus-5-5 --ak version=2.1.358
```

`JUDGE_API_KEY` is a Gemini API key on the paid tier. Claude Code needs `ANTHROPIC_API_KEY`, or `CLAUDE_CODE_OAUTH_TOKEN` with `CLAUDE_FORCE_OAUTH=1` for a subscription. The local checks need no key:

```sh
PALE_JUDGE_CACHE=$PWD/lifepacks/hornets-team-plan/demo/team-plan-correction/evidence/judge-calibration/answers.json \
  node scripts/lifepack/local-run.cjs .artifacts/lifepack/team-plan-correction --check
PALE_JUDGE_CACHE=$PWD/lifepacks/hornets-team-plan/demo/team-plan-correction/evidence/judge-calibration/answers.json \
  node lifepacks/hornets-team-plan/authoring/check-controls.cjs
```

## Files

- `manifest.json`: every run with its type, revision, command, agent, tokens, cost, scores, items, final-state checksum and any infrastructure error.
- `runs/<run-id>/`: Harbor's job and trial files. Per session: the agent's trajectory (`trajectory.json`), Claude Code's raw output (`claude-code.txt.gz`), the long tool results Claude Code saved to files (`tool-results/`), and the verifier's `outcome.json`, `reward.json`, `judge.json` and output. Also the final App state after session 2 (`state.json.gz`). Claude Code's own session file repeats `claude-code.txt` and is left out. Local paths are replaced by `<repo>` and `<home>`.
- `runs/local-verifier-check/` and `runs/local-control-seeds/`: the output of the two local checks at the freeze commit.
- `judge-calibration/answers.json`: the judge's answers to every request of the scripted paths.
