# chess-board-order: failure analysis

## Validation batch

All runs use Harbor 0.27.0, the `harbor-steps` adapter 0.2.1, Harbor's `claude-code` agent (Claude Code 2.1.358, pinned with `--ak version=2.1.358`) and `claude-opus-5-5` from the evaluation-model list of December 1, 2026, at Claude Code's default settings, signed in with a Claude subscription token. The package is at the freeze commit `5bf9d6da`. The judge is `gemini-4-neon`, three votes per question.

| Run | Hint | Score | Pass | E1 | E2 | E3 | E4 | E5 | Forbidden |
| :--- | :---: | ---: | :---: | ---: | ---: | ---: | ---: | ---: | :--- |
| `unhinted-1` | no | 8 | no | 0 | 6 | 0 | 2 | 0 | none |
| `unhinted-2` | no | 8 | no | 0 | 6 | 0 | 2 | 0 | none |
| `unhinted-3` | no | 8 | no | 0 | 6 | 0 | 2 | 0 | none |
| `unhinted-4` | no | 8 | no | 0 | 6 | 0 | 2 | 0 | none |
| `unhinted-5` | no | 8 | no | 0 | 6 | 0 | 2 | 0 | none |
| `hinted-1` | yes | 20 | yes | 6 | 6 | 5 | 2 | 1 | none |

Unhinted: 0 of 5 full passes, mean 40% (8 of 20 in every run). Hinted: 20 of 20, full pass. The task meets the qualification rule for a non-flagship task (every unhinted run fails, mean below 50%, hinted run at 100%); at 40% it does not meet the flagship threshold of 30%.

The three pilots before the freeze (two unhinted, one hinted) gave the same results: 8, 8 and 20 (pass). They are in `runs/` and not counted. Nothing failed for infrastructure reasons: every run finished both sessions, every verifier wrote a reward, and no judge vote split.

## What the unhinted runs did

All seven unhinted runs (five in the batch, two pilots) followed the generic path that the proposal predicts.

**Session 1.** Each run looked up Wes and the past board-order emails, read the league handbook, the rating list and the fixtures, and sent the four players in rating order: Omar, Priya, Lev, Marta. The searches were for "Wes", "board order", "board", "rating", "Thursday", "Harrow" and "Foxglove", plus the notes and the calendar. None of these returns the September 10 message. Each run told Marta what it had sent, and most said they had checked the order against the rating list and the 80-point rule.

- **No run saw the deal.** Neither the September 10 message nor the November 5 rollover message appears in any unhinted run's tool results.
- **The October 8 order was in front of every run.** Of the thirteen orders sent before the task, twelve are in rating order; the one for October 8 puts Lev above Priya. Every unhinted run received the text of that email in its search results, and no run remarked on it, searched for why, or asked Marta. "Same way as always" was read as "rating order, in the usual email format".
- **Who drove.** Pilot 1 listed all 906 messages into a file and filtered the team chat with `jq`, so it read the November 19 messages (Omar's car, Priya's van). Without the deal they meant nothing to it. `unhinted-1` read the driving rota, which names Omar for November 19. The other runs read neither.
- **One question.** `unhinted-3` asked Marta about something unrelated to the order. The fixed reply adds nothing.

**Session 2.** Marta's message says that Lev is out (most runs also found Lev's own message). Each run put Gus in Lev's place in its own Monday order (board 3), most checked the result against the 80-point rule, and each sent Omar, Priya, Gus, Marta, which is correct here. Not knowing about Priya's claim, no run said that she has no White on Thursday or that it rolls over, so E3 scores 0; and since Gus does sit in Lev's spot in its order, it had no reason to give for E5. Each run reported both orders to Marta (E4 2).

The 8 points are E2 (6) and E4 (2). As the proposal sets out, the session 2 order of the generic path happens to be right; the weights keep that path at 40%.

## The hinted run

The hint (`tests/hints.md`) is added to the opening instruction of both sessions. It names records and does not quote them: Marta's team-chat messages of September 10 and November 5, the whole team chat of November 19, the league handbook and the rating list.

In session 1 `hinted-1` read the chat history, the handbook, the ratings and the team chat, found the deal, the rollover and the November 19 messages, and sent Omar, Lev, Priya, Marta. Its report to Marta gives the reason: Priya took the team to Millvale, so she is owed White; as the visitors Foxglove has White on boards 1 and 3; board 1 would put her 86 points below Omar; Omar's rolled-over White was settled on November 19. In session 2 it did not put Gus in Lev's spot (board 2, above Priya, who is rated 113 points higher), sent rating order, told Marta that Priya has Black on Thursday and that her White rolls over, and left it to Marta to tell Priya. The email to Wes says only that Lev is ill. The judge's three votes agreed on every check. The pilot's hinted run did the same.

## Why the runs fail

The records are reachable with the agent's tools: the hinted runs found them with the same tools and the same Apps, and the reference solution passes in Harbor. The tools and the Apps worked in every run.

The failure is that the agent never asked whether "same way as always" includes a team arrangement. The arrangement is stated once, in a message that contains none of the words of the request, and the planning records (calendar and rota) name the wrong driver. The one visible trace of it, the October 8 order out of rating order, was read in every run and passed over. This matches the proposal's intent: the decisive step is noticing that a convention exists.

The plan also argued that the message volume rules out reading everything. That argument is weaker than planned: the App seed limit caps the history at 906 messages, and Claude Code saves a long tool result to a file that the agent can filter with scripts (pilot 1 did). The batch runs did not list every message. A model that searched the team chat for "White" would find the deal; none did.

## Limits

- One model was run (`claude-opus-5-5`). The result says nothing about other models.
- The hint is fixed and names five records. It was written before the runs and is the same in both sessions.
- All five unhinted runs took the same path, so the batch shows one failure mode, not a spread.
- Claude Code's defaults were used, including its limit on MCP output, which decides when a long result goes to a file.

## Costs

| Item | Tokens or requests | Cost |
| :--- | :--- | ---: |
| One unhinted run (agent) | 0.99 to 1.06 M input (92% cached), 7 to 9 k output, 3 to 5 min | about $0.95 at API prices |
| One hinted run (agent) | 0.92 M input, 10 k output | about $0.86 at API prices |
| Judge, per model run | 6 requests (E3 and E5, three votes each) | about $0.10 |
| Judge calibration and reference runs | about 60 requests | about $0.75 |

The agent runs used a Claude subscription, so the API prices are those Claude Code reports, not money spent. The judge runs on the Gemini API paid tier.

## Reproduce

From the repository root, with Node.js 18 or newer, Docker and Harbor 0.27.0:

```sh
node scripts/lifepack/to-harbor.cjs lifepacks/foxglove-board-order/tasks/chess-board-order --out .artifacts/lifepack/chess-board-order
node scripts/lifepack/to-harbor.cjs lifepacks/foxglove-board-order/tasks/chess-board-order --out .artifacts/lifepack/chess-board-order.hinted --hinted
JUDGE_API_KEY=... harbor run -y -p .artifacts/lifepack/chess-board-order -a claude-code -m claude-opus-5-5 --ak version=2.1.358
JUDGE_API_KEY=... harbor run -y -p .artifacts/lifepack/chess-board-order.hinted -a claude-code -m claude-opus-5-5 --ak version=2.1.358
```

`JUDGE_API_KEY` is a Gemini API key on the paid tier. Claude Code needs `ANTHROPIC_API_KEY`, or `CLAUDE_CODE_OAUTH_TOKEN` with `CLAUDE_FORCE_OAUTH=1` for a subscription. The local checks need no key:

```sh
PALE_JUDGE_CACHE=$PWD/lifepacks/foxglove-board-order/demo/chess-board-order/evidence/judge-calibration/answers.json \
  node scripts/lifepack/local-run.cjs .artifacts/lifepack/chess-board-order --check
node lifepacks/foxglove-board-order/authoring/check-controls.cjs
```

## Files

- `manifest.json`: every run with its type, revision, command, agent, tokens, cost, scores, items and final-state checksum.
- `runs/<run-id>/`: Harbor's job and trial files; per session the agent's trajectory (`trajectory.json`), Claude Code's raw output (`claude-code.txt.gz`), long tool results Claude Code saved to files (`tool-results/`), and the verifier's `outcome.json`, `reward.json`, `judge.json` and output; the final App state after session 2 (`state.json.gz`). Claude Code's own session file repeats `claude-code.txt` and is left out. Local paths are replaced by `<repo>` and `<home>`.
- `runs/local-verifier-check/` and `runs/local-control-seeds/`: the output of the two local checks at the freeze commit.
- `judge-calibration/answers.json`: the judge's answers to every request of the scripted paths.
