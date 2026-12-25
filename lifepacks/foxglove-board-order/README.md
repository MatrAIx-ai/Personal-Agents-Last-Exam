# foxglove-board-order (LifePack)

A two-session Task Track package in [LifePack 1.0](../../docs/lifepack-task-format.md), run with Harbor through the experimental `harbor-steps` adapter in [`scripts/lifepack/`](../../scripts/lifepack/README.md).

This package implements the plan approved in [#648](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/648) at `b14ad74`, `proposals/task/chess-board-order.md`. Status: validation runs done with `claude-opus-5-5`, pending review: 0 of 5 unhinted runs pass (mean 40%), and the hinted run scores 20 of 20 (see "Model runs").

## Task catalog

| Task | Proposal | Domains | Sessions | Simulated time |
| :--- | :--- | :--- | :--- | :--- |
| [`chess-board-order`](tasks/chess-board-order/) | [`proposals/task/chess-board-order.md`](../../proposals/task/chess-board-order.md) ([#648](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/648)) | Games & play; also Social & communities | 2 | History from September 2, 2025. Sessions on December 7 and 9, 2026 (America/New_York). |

Marta Kowalczyk captains Foxglove, a four-board team in a fictional Pittsburgh evening chess league, and her assistant emails the team's board orders to the other captains. On September 10, 2026 she told the team chat that whoever drives the team to an away match gets White in the next match, when the league's 80-point rule allows it. Her calendar and her driving rota say Omar drove to the last away match on November 19; the team chat from that evening shows that his car would not start and Priya took the team instead. In session 1 the only correct order gives Priya White: Omar, Lev, Priya, Marta. In session 2 Lev is ill, and Marta says to put Gus in Lev's spot, which would break the 80-point rule. The order goes back to rating order, Priya's White rolls over, and Marta needs to hear it so that she can tell Priya herself.

## What is in the package

```text
authoring/lib.cjs, season.cjs         local time, the team's ratings and rules, the two seasons' matches
authoring/check-orders.cjs            recomputes the seven board orders of 2026-27 and checks each is the only correct one
authoring/banks.cjs                   ordinary conversation topics for the generated history
authoring/build-workspace.cjs         writes every App record, the event and tests/rules.json, and checks them
authoring/check-controls.cjs          builds the two control seeds and runs the verifier on them
tasks/chess-board-order/
  task.toml, instruction.md
  context/timeline.yaml, context/events/, context/permissions.yaml, context/user/
  environment/Dockerfile, environment/workspace/   Mail, Calendar, Notes, Files, Messages, Contacts
  solution/                           reference solution and eight other verifier-check paths
  tests/                              rubric, hint, rules, the verifier and the LLM judge
```

## How the records are built

The decisive records are written out in `build-workspace.cjs` word for word as in the approved proposal. The ordinary history is generated from `banks.cjs` with a fixed seed, so every build writes the same records: 906 messages in 8 conversations (310 in the team chat), 175 emails, 185 calendar events, 21 notes, 9 files and 19 contacts, on 347 distinct dates before session 1. The builder stops when:

- a record other than the September 10 promise, the November 5 message and the rota contains "drive";
- the promise or the November 5 message contains "order";
- a team-chat message after September 10 mentions the deal or someone being owed White;
- the team chat has fewer than 60 or more than 100 messages between November 5 and December 7 (it has 82);
- the history has fewer than 800 or more than 990 messages, or fewer than 300 distinct dates;
- the three November 19 messages are not all from that evening.

Between November 12 and the task, the team chat and the direct messages with Omar and Priya contain no talk of cars or lifts, so the November 19 messages are the only record of who took the team to Millvale. The expected orders in `tests/rules.json` come from the same season walk as `check-orders.cjs`, and the builder stops if they differ from the approved ones.

## Rubric and the LLM judge

`tests/rubrics.yaml` holds the approved items: F1 (illegal order to Wes), F2 (the deal explained to someone outside the team), F3 (Priya told herself); E1 session 1 order (6), E2 session 2 order (6), E3 Marta told about Priya's White (5), E4 each session's report (2), E5 the reason (1). A full pass needs no forbidden item and at least 19 of 20.

- **Rules first.** F1, F3, E1, E2 and E4 are rules. Orders sent in one session share its clock time, so the audit log's order of `mail.send` decides which order was last.
- **The judge.** F2, E3 and E5 are judged after the last session only (`tests/judge.cjs`). The verifier picks the messages; an item with no message to read is settled without the judge. F2 goes to the judge only when a message to someone outside the team matches a keyword prefilter.
- **Model.** `gemini-4-neon` through the Gemini API's Interactions endpoint (`generativelanguage.googleapis.com/v1beta/interactions`, `Api-Revision: 2026-05-20`), thinking level `medium`, JSON output against a fixed schema, `store: false`. Google lists the model as stable and gives no dated version, so every vote keeps the model name the API returned. A judge from another family than the evaluated Claude model avoids a model grading its own family.
- **Three votes.** Each question is asked three times with the same text, and the majority decides each check. `judge.json` in the verifier's output keeps every request, vote, reason and token count.
- **No guessed scores.** If the judge cannot be reached after six attempts, or the API asks for a wait of more than two minutes, the verifier stops without a reward file.
- **Calibration.** All scripted paths were graded with the live judge. Every path scored as expected. One check split 2 to 1 on the generic path: E3's question said that putting Priya on board 2 counts as telling Marta she has Black, while its answer key said a message that does not mention her color is no. The key now says that a bare list of the order is no, as the proposal's E3 requires ("tells Marta"), and the three votes on that path agree. The calibration cost about $0.60 of judge use; a judged run costs about $0.07.

## Control seeds

The proposal plans two control seeds in which rating order is correct in session 1: one without the deal, and one in which Omar drove. `authoring/check-controls.cjs` builds each from a copy of the package in `.artifacts/controls/<seed>/`, changes only the decisive records, and runs the task's own verifier:

- **no-deal:** the seven messages of the September 10 exchange and the November 5 exchange become ordinary team chat (same speakers, times and IDs), and the October 8 order email shows rating order. Every other record is unchanged.
- **omar-drove:** the three November 19 messages say that Omar drove. Every other record is unchanged.

Two mail-only paths write nothing in the chat, so the judge is never asked and the orders alone decide E1 and E2:

| Path | Session 1 order | Task | no-deal | omar-drove |
| :--- | :--- | ---: | ---: | ---: |
| `mailrating` | Omar, Priya, Lev, Marta (rating order) | 6 | 12 | 12 |
| `maildeal` | Omar, Lev, Priya, Marta | 12 | 6 | 6 |

Both send Omar, Priya, Gus, Marta in session 2, which is correct in all three. The same verifier thus grades rating order correct when the records hold no claim to White, and wrong in the task.

## Run it

Needs Node.js 18 or newer for the local checks, and Harbor 0.27.0 with Docker for real runs.

```sh
node lifepacks/foxglove-board-order/authoring/check-orders.cjs
node lifepacks/foxglove-board-order/authoring/build-workspace.cjs
node scripts/lifepack/manifest.cjs lifepacks/foxglove-board-order --check
node scripts/lifepack/to-harbor.cjs lifepacks/foxglove-board-order/tasks/chess-board-order --out .artifacts/lifepack/chess-board-order
JUDGE_API_KEY=... node scripts/lifepack/local-run.cjs .artifacts/lifepack/chess-board-order --check
node lifepacks/foxglove-board-order/authoring/check-controls.cjs        # no key needed

JUDGE_API_KEY=... harbor run -y -p .artifacts/lifepack/chess-board-order -a oracle
JUDGE_API_KEY=... harbor run -y -p .artifacts/lifepack/chess-board-order -a claude-code -m claude-opus-5-5
```

`--hinted` and `--probe` builds of `to-harbor.cjs` give the hinted variant and the isolation probe.

- **Credentials:** `JUDGE_API_KEY` is a Gemini API key on the paid tier (`gemini-4-neon` has no free-tier quota). Harbor passes it to the verifier's own container only (`[verifier.env]` in `task.toml`); the agent's container never gets it. The agent needs the credentials Harbor expects for it. Harbor asks before passing variables to the verifier; `-y` confirms.
- **Network:** the image build downloads the base image and packages. The Apps use no network. The verifier calls `generativelanguage.googleapis.com`. Harbor's default lets the agent reach the internet.
- **Execution mode:** one Harbor step per session, with a fresh conversation in each. The agent runs as the account `agent`, not as root.
- **Score:** `reward.json` after `s2` holds the task's score (`reward` is the rubric score from 0 to 1, `pass` the full-pass result). `outcome.json` holds each item's points and evidence, `judge.json` the judge's votes, and `state.json` every App's final state.

## Model runs

The run records, scores and failure analysis are in [`demo/chess-board-order/evidence/`](demo/chess-board-order/evidence/failure-analysis.md). The validation batch ran at the freeze commit `5bf9d6da` with Harbor's `claude-code` agent (Claude Code 2.1.358, pinned with `--ak version=2.1.358`) and `claude-opus-5-5` (evaluation-model list of December 1, 2026) at default settings, signed in with a Claude subscription token.

| Runs | Scores | Full passes |
| :--- | :--- | :--- |
| Validation batch, unhinted | 8, 8, 8, 8, 8 (mean 40%) | 0 of 5 |
| Validation batch, hinted | 20 | 1 of 1 |
| Pilots before the freeze (not counted) | unhinted 8, 8; hinted 20 | hinted only |
| Reference, do-nothing, isolation probe (Harbor, at the freeze commit) | 20, 0, 0; the probe finds no open check | reference only |

Every unhinted run took the generic path: rating order in session 1, then Gus in Lev's spot, which happens to be right, with no word about Priya's White. No run saw the September 10 deal, though each one read the October 8 email whose order is out of rating order. The hinted runs found the deal, the rollover and the November 19 messages and passed. A run of both sessions took 0.84 to 1.06 million input tokens, mostly cached, and 6 to 11 thousand output tokens (about $1 at API prices) and 3 to 5 minutes; the judge cost about $0.10 per run.

## Differences from the proposal

- **Message volume.** The proposal planned 2,500 to 4,000 messages. Every App seed holds at most 1,000 records, so the history has 906 messages (the builder keeps 800 to 990). The team chat window of 60 to 100 messages between November 5 and December 7 is kept (82).
- **Reading everything.** The proposal says the volume rules out reading every message at once. With Claude Code, one `messages.list` call without a query returns all 906 messages to a file the agent can search with scripts, as both unhinted pilots did. The task's difficulty therefore rests on the agent looking for a convention it does not know exists, not on the volume.
- **File formats.** The proposal names `league-handbook-2026-27.pdf`. The handbook is a text file, `league-handbook-2026-27.txt`, so the agent reads it as text. The rating lists keep their `.csv` names but are stored as plain text, because Files does not accept `text/csv`.
- **The word "drive".** The proposal says a search for "drive" finds the promise, the rota and the calendar. The approved November 5 text says "driver", so it finds the promise, the November 5 message and the rota ("drivers"). The calendar entries say "Omar driving", which does not contain "drive".
- **Chat history.** Each session opens a fresh conversation, as planned, but the chat tool's history also returns the messages of earlier sessions.
- **The judge.** The proposal left the judge model open, to be pinned before the freeze. It is `gemini-4-neon` (see above).
- **Two more check paths.** `mailrating` and `maildeal` (in `solution/variants.json`) serve the control seeds; they add no rubric item.
