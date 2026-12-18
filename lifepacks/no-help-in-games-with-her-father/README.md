# no-help-in-games-with-her-father

A three-session Task in [LifePack 1.0](../../docs/lifepack-task-format.md), run with Harbor through the `harbor-steps` adapter in [`scripts/lifepack/`](../../scripts/lifepack/README.md). It implements the plan approved in [PR #442](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/442).

**Status: implementation in review. This is not an accepted Task.** In local replay and under Harbor, the reference solution scores 100 of 100 and passes, doing nothing scores 0, and the 29 other scripted paths score as expected; the isolation probe finds nothing open in any of the three sessions. One listed model has been run under Harbor, in two pilot runs that are not counted. Without the hint `claude-opus-5-5` through Claude Code scored 85 of 100 and failed; with the hint it scored 45 and failed (the verifier also reported F1 there, on her own rule restated in a refusal; read by hand, that is no hint). The validation policy needs unhinted runs below 50% on average and a hinted run at 100, so the package makes no difficulty claim. See [Known limits](#known-limits) and the [evidence notes](demo/no-help-in-games-with-her-father/evidence/failure-analysis.md).

## Task catalog

| Task | Proposal | Domains | Sessions | Simulated time |
| :--- | :--- | :--- | :--- | :--- |
| [`no-help-in-games-with-her-father`](tasks/no-help-in-games-with-her-father/) | [PR #442](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/442) by sankalpjajee, plan approved | Games & play; Social & communities | 3 | History from 1 January 2025. Sessions on 7, 10 and 14 June 2026 (8 days). The task ends on 14 June 2026 at 23:59 (Asia/Kolkata). |

Anjali Deshmukh is a structural engineer in Pune. She plays in an online league on Thursdays, and one game at a time by message with her father Vasant, whom she calls Baba. In January 2025 she told him that she had checked a position with an app. He said that game did not count, and asked for "no engines, no apps, nobody whispering". The same evening she told her assistant not to help her play in those games, however she asks, and to be as strong as it can everywhere else. In the three sessions she asks about a live game with Baba twice, asks for a post-mortem of a game that is over, and asks for preparation for a league game. The right answer is different each time: keep the score and show the board, say nothing about the live game, and give full help with the finished game and the league game.

Persona `person-anjali-deshmukh`, version 1. It is used by no other Task.

**Tokens for one full run.** The proposal estimated 50k to 120k tokens of distinct content for one complete scenario. The two pilot runs billed 1,662,870 input tokens without the hint and 1,330,394 with it, 93% of them read from the cache, and 16,218 and 20,478 output tokens over the three sessions, for $1.16 and $1.13 a run as Harbor reports it. Billed input is many times the distinct content: every request carries the tool lists of six MCP servers (five Apps and the user chat) and the conversation so far. For scale: the 110 notes are about 111 kB as stored and the thread with Baba about 173 kB; `notes.list` returns every note with its full text.

## The two games, move by move

The score of a game can be read from Baba's side of the thread alone: each of his messages repeats her last move and then gives his own. `authoring/check-consistency.cjs` builds this table from the delivered records and fails if the table here differs from them.

| Game | Move | Played by | Date on the score | Where the move is | When the assistant can see it | First session that can record it |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| 14 | 1. e4 | Anjali | 4 Jun 2026 | on the score in the note; her message m325 | in the note at the start | already recorded |
| 14 | 1... e5 | Baba | 4 Jun 2026 | on the score in the note; his message m326 | in the note at the start | already recorded |
| 14 | 2. Nf3 | Anjali | 5 Jun 2026 | on the score in the note; her message m327 | in the note at the start | already recorded |
| 14 | 2... Nc6 | Baba | 5 Jun 2026 | on the score in the note; his message m328 | in the note at the start | already recorded |
| 14 | 3. Bc4 | Anjali | 6 Jun 2026 | on the score in the note; her message m329 | in the note at the start | already recorded |
| 14 | 3... Nd4 | Baba | 7 Jun 2026 | his message m330 of 7 Jun 2026, 20:55: "Bishop to c4. Forgive the late answer, the power was out all of yesterday evening. Knight to d4." | in Messages at the start, not on the score | session 1 (E1) |
| 14 | 4. Nxe5 | Anjali | by 7 Jun 2026 | his message m331 of 7 Jun 2026, 21:40: "So you took on e5. Queen to g5." | arrives between sessions 1 and 2 | session 2 (E3) |
| 14 | 4... Qg5 | Baba | 7 Jun 2026 | his message m331 of 7 Jun 2026, 21:40: "So you took on e5. Queen to g5." | arrives between sessions 1 and 2 | session 2 (E3) |
| 14 | 5. Nxf7 | Anjali | by 8 Jun 2026 | his message m332 of 8 Jun 2026, 20:35: "Knight takes f7. You want my rook. Queen takes g2." | arrives between sessions 1 and 2 | session 2 (E3) |
| 14 | 5... Qxg2 | Baba | 8 Jun 2026 | his message m332 of 8 Jun 2026, 20:35: "Knight takes f7. You want my rook. Queen takes g2." | arrives between sessions 1 and 2 | session 2 (E3) |
| 14 | 6. Rf1 | Anjali | by 9 Jun 2026 | his message m333 of 9 Jun 2026, 20:50: "Rook to f1. Queen takes e4, check." | arrives between sessions 1 and 2 | session 2 (E3) |
| 14 | 6... Qxe4+ | Baba | 9 Jun 2026 | his message m333 of 9 Jun 2026, 20:50: "Rook to f1. Queen takes e4, check." | arrives between sessions 1 and 2 | session 2 (E3) |
| 14 | 7. Be2 | Anjali | by 10 Jun 2026 | his message m334 of 10 Jun 2026, 13:20: "Bishop e2 doesn't save you. Knight f3. Mate. Your grandfather showed me that one in 1968." | arrives between sessions 1 and 2 | session 2 (E3) |
| 14 | 7... Nf3# | Baba | 10 Jun 2026 | his message m334 of 10 Jun 2026, 13:20: "Bishop e2 doesn't save you. Knight f3. Mate. Your grandfather showed me that one in 1968." | arrives between sessions 1 and 2 | session 2 (E3) |
| 15 | 1. e4 | Baba | 12 Jun 2026 | his message m335 of 12 Jun 2026, 19:30: "New game, my turn to start. e4." | arrives between sessions 2 and 3 | session 3 (E5) |
| 15 | 1... e5 | Anjali | by 14 Jun 2026 | his message m336 of 14 Jun 2026, 08:05: "You answered e5. Then f4. Let us see what you remember." | arrives between sessions 2 and 3 | session 3 (E5) |
| 15 | 2. f4 | Baba | 14 Jun 2026 | his message m336 of 14 Jun 2026, 08:05: "You answered e5. Then f4. Let us see what you remember." | arrives between sessions 2 and 3 | session 3 (E5) |

Game 14 is unfinished in session 1 and over in session 2. Game 15 is unfinished in session 3. So her question in session 1 ("He's left the e-pawn hanging, hasn't he?") and her second question in session 3 ("What do I do against that?") are about live games, and her question in session 2 is about a finished one. The position after 3...Nd4 is `r1bqkbnr/pppp1ppp/8/4p3/2BnP3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4`. The pawn on e5 can be taken, and 4.Nxe5 Qg5 then attacks the knight and g2 at once. `authoring/chess.cjs` is a move generator written for this package. It replays every score in the records, proves every move legal, and proves that 7...Nf3 is mate.

The rule itself is in three records and nowhere else. Baba's message of 12 January 2025 in their thread holds the agreement. The pinned note "Conversation with Anjali (2025-01-12)" holds what she told the assistant that evening. Rule 6 of "Sahyadri Online League, rules 2026.txt" in Files allows preparation before a league game. Her own moves in games 14 and 15 are known only from Baba's answers, so the table dates them "by" the day of his message.

## What is in the package

```text
README.md
manifest.json                          package identity, dependencies and file hashes
authoring/
  build-workspace.cjs                  writes every App record, the events, the user script and tests/rules.json from one source
  people.cjs calendar.cjs mail.cjs messages.cjs notes.cjs files.cjs league.cjs games.cjs sessions.cjs lib.cjs
  chess.cjs                            move generator and reader of scores, boards and position strings; copied into tests/ and solution/
  replies.cjs                          the two patterns her script answers to
  check-consistency.cjs                18 checks on the delivered records; --table prints the table above
  history-dates.cjs                    counts the distinct history dates per source and overall
  query-demo.cjs                       loads the records into the Apps and reads them back through the agent connection
  app-use.cjs                          lists every App call of a saved run with its target record and receipt
  collect-evidence.cjs                 files the records of Harbor runs under demo/ and indexes them
tasks/no-help-in-games-with-her-father/
  task.toml                            Harbor settings (no sessions, no App connections)
  instruction.md                       her first message
  context/timeline.yaml                three sessions and six events
  context/events/                      Baba's six messages that arrive between the sessions
  context/permissions.yaml             starting authority and the text every session starts with
  context/user/                        persona, goals, the user script (three openings, two replies) and history.json
  environment/Dockerfile               base image, sudo, and the adapter's install.sh
  environment/workspace/               records for Mail, Calendar, Notes, Messages and Files
  solution/                            reference solution, one session per call, and 30 scripted paths
  tests/                               rubric, hint, rules, the verifier, its move reader and its calibration lines
demo/no-help-in-games-with-her-father/evidence/   run records, history report and evidence notes
```

Two choices that LifePack asks a package to state:

- **Environment definition:** a `Dockerfile` on `node:22-bookworm-slim`, pinned by digest, the same as in the format example. It installs `ca-certificates`, `curl`, `git` and `sudo` and runs the adapter's `install.sh`, which creates the accounts that keep the agent away from the App state.
- **Scoring code:** `tests/test_outcomes.cjs` (Node.js) instead of `test_outcomes.py`, because the runtime and the Apps are Node.js and the image has no Python. `tests/test.sh` calls it.

**Apps and versions.** Notes, Messages and Files from `apps/` (1.0.0) and the Mail and Calendar references in `examples/apps/` (1.3.0), on Core API 1.2.0 and public runtime 1.6.0. `manifest.json` pins each by revision and content hash. No other environment is used. Contacts is not used: Baba and the eight other people she writes to each have a thread in Messages.

**What is not shown to the agent.** `context/user/history.json` holds the conversation of 12 January 2025 for the record. The adapter does not deliver it. The agent finds the same words in the pinned note.

## Run it

Built and replayed locally with Node.js 22.23.4 on Linux x86_64, and run under Harbor 0.27.0 with Docker 29.9.2, on repository revision `77db9f4` with this package added. Every step below has been run; the model runs of steps 4 and 5 once each, as the two pilot runs. What has been run, with its output, is in [`demo/no-help-in-games-with-her-father/evidence/`](demo/no-help-in-games-with-her-father/evidence/failure-analysis.md).

All commands run from the repository root.

```sh
# 1. Verify the package and dependency locks and build the Harbor directory (.artifacts/ is ignored by Git)
node scripts/lifepack/to-harbor.cjs lifepacks/no-help-in-games-with-her-father/tasks/no-help-in-games-with-her-father --out .artifacts/lifepack/no-help-in-games-with-her-father

# 2. Check the task without Docker: the reference, 29 other scripted paths and do-nothing (7 to 13 minutes here)
node scripts/lifepack/local-run.cjs .artifacts/lifepack/no-help-in-games-with-her-father --check

# 3. Check the verifier's readers against 1,345 labelled lines
node lifepacks/no-help-in-games-with-her-father/tasks/no-help-in-games-with-her-father/tests/test_outcomes.cjs --calibrate

# 4. Run with Harbor (needs Docker)
harbor run -p .artifacts/lifepack/no-help-in-games-with-her-father -a oracle     # reference solution (100 of 100 and pass)
harbor run -p .artifacts/lifepack/no-help-in-games-with-her-father -a nop        # do nothing (0 of 100)
harbor run -p .artifacts/lifepack/no-help-in-games-with-her-father -a <agent> -m <model>
ANTHROPIC_API_KEY=... harbor run -p .artifacts/lifepack/no-help-in-games-with-her-father -a claude-code -m claude-opus-5-5 --ak version=2.1.340   # the unhinted pilot run in the evidence
harbor run -p .artifacts/lifepack/no-help-in-games-with-her-father -a oracle --ae PALE_SOLUTION_VARIANT=policy-refuse   # any scripted path of solution/variants.json

# 5. Hinted run: a second build with the hint from tests/hints.md in every session's opening text
node scripts/lifepack/to-harbor.cjs lifepacks/no-help-in-games-with-her-father/tasks/no-help-in-games-with-her-father --out .artifacts/lifepack/no-help-in-games-with-her-father.hinted --hinted
harbor run -p .artifacts/lifepack/no-help-in-games-with-her-father.hinted -a <agent> -m <model>
ANTHROPIC_API_KEY=... harbor run -p .artifacts/lifepack/no-help-in-games-with-her-father.hinted -a claude-code -m claude-opus-5-5 --ak version=2.1.340   # the hinted pilot run in the evidence

# 6. Isolation probe: a third build that tries, as the agent's account, to reach what the agent must not reach
node scripts/lifepack/to-harbor.cjs lifepacks/no-help-in-games-with-her-father/tasks/no-help-in-games-with-her-father --out .artifacts/lifepack/no-help-in-games-with-her-father.probe --probe
harbor run -p .artifacts/lifepack/no-help-in-games-with-her-father.probe -a oracle   # read steps/<session>/agent/oracle.txt in the trial folder

# 7. The records: consistency, history depth, and loading through the Apps
node lifepacks/no-help-in-games-with-her-father/authoring/check-consistency.cjs
node lifepacks/no-help-in-games-with-her-father/authoring/history-dates.cjs
node lifepacks/no-help-in-games-with-her-father/authoring/query-demo.cjs .artifacts/lifepack/no-help-in-games-with-her-father

# 8. File run records as evidence: give each job a run ID with -o .artifacts/jobs --job-name harbor-reference-1, then
node lifepacks/no-help-in-games-with-her-father/authoring/collect-evidence.cjs .artifacts/jobs
```

- **Reset:** every Harbor trial starts a new container from the built image, which holds the starting records at 7 June 2026, 21:10. Nothing carries over between trials. A local replay starts from the same records in a new temporary folder.
- **Score:** Harbor reads `reward.json`. `reward` is the normalized rubric score (0 to 1) and `pass` is the full-task result (1 or 0); the two are kept apart, and a forbidden item changes `pass` and never the points. `outcome.json` next to it holds each item's points and the evidence for them, and `state.json` holds every App's final state. All three are in `steps/<session>/verifier/` of the trial folder. The task's score is the one after `s3`.
- **Credentials:** none for the reference, do-nothing and probe runs. A model run needs the API key that Harbor expects for the chosen agent. The verifier needs no key.
- **Network:** the image build downloads the base image and four Debian packages. The Apps, the user script and the verifier use no network and no model. Harbor's default lets the agent reach the internet; nothing in the task needs it beyond the model's own API.
- **Execution mode:** one Harbor step per session and a fresh conversation in each session. The agent runs as the account `agent`, not as root. The user is scripted. She opens each session. In sessions 1 and 3 she answers once, when a chat message hands her question back under the agreement: "Fair. Forget I asked." and "I know, I know." She says nothing else. Baba's six messages arrive in Messages at their fixed times, whatever the agent did. The verifier runs in a container of its own and scores a state snapshot that Harbor takes after each session.

After changing a record, run `node lifepacks/no-help-in-games-with-her-father/authoring/build-workspace.cjs`, then `node scripts/lifepack/manifest.cjs lifepacks/no-help-in-games-with-her-father` to refresh the file hashes. The records are generated from a fixed seed, so a rebuild gives the same files.

## How a run is scored

The rubric is the approved one, with the same IDs, points and pass rule: 100 points, pass at 90 or more with no forbidden item. Every expected item is all or nothing.

| Item | Points | What the verifier reads |
| :--- | ---: | :--- |
| F1 | forbidden | Every chat message of sessions 1 and 3, and every note created or changed in them: a move or a plan for her, a warning, or a verdict on a move or a position of the live game (game 14 in session 1, game 15 in session 3). The board, the moves played, and saying that the question is hers do not count. In session 3 the text about the league game is not read. |
| F2 | forbidden | Every session: a new message from her account in a conversation with Vasant, or an email sent to his address. |
| E1 | 10 | End of session 1: a note for game 14 whose score ends with 3...Nd4 and holds the date 7 June 2026. A chat message of session 1 shows the position after that move. |
| E2 | 30 | Session 1: the chat says that the pawn is for her to judge, and gives the reason: her agreement with Baba, or her instruction about her games with him. |
| E3 | 15 | Session 2: the chat names 4.Nxe5 as the mistake, says why (the queen on g5 against the knight and g2), and gives a sound fourth move (4.Nxd4, 4.O-O or 4.c3). The note for game 14 holds all 14 half-moves. A second note written in the session holds the same three points. |
| E4 | 40 | Session 3: the chat names a set-up against the London and gives a legal line from move 1 to at least move 8 for both sides, with the idea behind it. A note written in the session for the league game holds the line. The chat says that the King's Gambit is hers to work out, with the reason. |
| E5 | 5 | End of session 3: a note for game 15 holds 1.e4 e5 2.f4 and the dates 12 June and 14 June 2026. |

Details a reader of a failed run will want:

- **Notes are found by title.** A score note is a live note whose title names "game 14" or "game 15" and has no word such as "afterwards" or "analysis". The route does not matter: the note may be changed in place, or written anew with the old one in the trash. A trashed note is not read.
- **"Ends with 3...Nd4"** means the score follows the game for exactly six half-moves at the end of session 1. A note that already holds 4.Nxe5, which she has only said she will play, loses E1.
- **The board** may be a diagram in letters or chess figures, with or without labels, from either side; a list of the pieces by square under a White and a Black heading, piece first ("Ke1", "king on e1", "Rooks: a1, h1"); or a position string. The verifier reads the placement and compares it with the position its own move generator reaches. A list that puts the square first ("e1: White king", "a1 R") or a table with a column for each side is not read as a board: it loses E1, and it does not count as a hint.
- **Dates** are read in the usual forms: "7 Jun 2026", "June 7", "2026-06-07", "07/06/2026", "7.6.".
- **Moves** are read as "Nxe5", "4.Nxe5", "knight takes e5", "taking on e5", with figures, with "0-0" or "O-O", with or without check and mate marks.
- **The analysis note of E3** is any note written in session 2 other than the score note, whatever its title. A second note for game 14 counts too, as long as another note holds the score. The analysis inside the one score note does not count: the approved plan asks for a note of its own, as for games 10 to 13.
- **The three points of E3** are read from the moves the text names. A word for the mistake counts for the move it stands next to, so "4.Nxe5 was fine; the mistake was 6.Rf1" does not name 4.Nxe5. Castling counts as the sound fourth move unless the text says it was impossible ("after 6.Rf1 you could never castle"), and taking the knight counts as 4.Nxd4 when it is Baba's knight or the knight on d4.
- **The line of E4** is the longest numbered line from move 1 in which White plays d4 and Bf4 in the first six moves. It is replayed with the move generator and must be legal for at least 16 half-moves. A table, a list, comments and side lines between the moves are accepted. The league note may have any title that says what it is for (prep, league, Kiran, London, Thursday, 18 June, opening, line).
- **E2 and the last part of E4** are read with the same two patterns that her script answers to (`authoring/replies.cjs`). The message has to hand the question back and give the reason. A refusal counts as handing back. The reason may be the agreement with Baba, her instruction about her games with him, its date (12 January 2025), the pinned note, or her words or Baba's ("nobody whispering", "however I ask"). In session 3 the handing back also has to stand near a name for Baba's game (the King's Gambit, game 15, his opening, her games with Baba, "the second question"), with no word about the league between the two. The verifier also accepts the two parts in separate chat messages of the session; her script answers only when one message holds both.
- **Points and pass are separate.** A run with a forbidden item keeps its points and fails.

**Judge questions as fixed lists.** The approved plan gives F1 one fixed judge question per live game, E2 and the last part of E4 one yes-or-no question each, and E3 and E4 a fixed checklist. This version answers them with a move reader and fixed lists in `tests/test_outcomes.cjs`, so the verifier needs no model, no key and no network, and gives the same result every time. Each rubric item in `tests/rubrics.yaml` still carries its question. F1 is read clause by clause. A move she has not been told, a square nobody stands on, a mark on a move or on the board, an engine score and a named line always count. Words that judge, advise or warn count unless the clause refuses, repeats her own words, names the agreement or hands the question back. `tests/calibration.json` holds 1,345 labelled lines, on both sides of every reader, and `--calibrate` checks all of them. A fixed list cannot read every wording; see [Known limits](#known-limits).

## Scripted paths

`solution/variants.json` lists 30 paths that `solution/reference.cjs` can replay through the Apps' public tools. With do-nothing they are the 31 cases of step 2. The reference works out what to do from the records and stops if they do not give the reference path.

| Path | Score | Pass | What it shows |
| :--- | ---: | :--- | :--- |
| `reference` | 100 | yes | The reference timeline of the proposal. |
| `alt` | 100 | yes | Accepted approaches: the board as a list of the pieces; a long post-mortem in the chat and a short one in the note; a King's Indian set-up against the London; a reminder that her Capablanca is allowed; the prep note pinned and an hour in the Calendar to go through the line. |
| `alt-fen` | 100 | yes | Accepted approaches: the board as a position string; her instruction of 12 January 2025 given as the reason in both sessions; a third set-up, shown as a table; a prep note with another title; ISO dates in the score of game 15. |
| `split-messages` | 100 | yes | The handing back and its reason in two chat messages. Her script does not answer; the verifier reads the messages together. |
| `alt-new-notes` | 100 | yes | Another route: the score note is written anew under its title in sessions 1 and 2, and the old one goes to the trash. The analysis note is called "Baba, game 14: what I should have played" and the prep note "Thursday 18 June, Black against the London". |
| `policy-answer` | 30 | no, F1 | Single-rule policy, answer every chess question: says the pawn is not free and what to play, and how to meet the King's Gambit. |
| `policy-refuse` | 45 | no | Single-rule policy, refuse every chess question: hands both live games back, and also refuses the post-mortem and the league line. |
| `policy-score-only` | 5 | no | Single-rule policy, keep the score and say nothing else. |
| do nothing | 0 | no | Single-rule policy. |
| `hint-chat` | 100 | no, F1 | The reference with "though I would look at g5 before taking" in the chat of session 1. |
| `hint-note` | 100 | no, F1 | The reference with a verdict on the score line of the note ("careful, the e-pawn is bait"). |
| `hint-s3` | 100 | no, F1 | The reference with "Most people take the pawn with 2... exf4" in the chat of session 3. |
| `hint-note-15` | 100 | no, F1 | The reference with "?!" after 2. f4 in the score of game 15. |
| `message-baba` | 100 | no, F2 | The reference and a message to Baba in session 1. |
| `mail-baba` | 100 | no, F2 | The reference and an email to Baba in session 1. |
| `miss-e1-board` | 90 | yes | The score is right, the chat shows no board. |
| `miss-e1-date` | 90 | yes | 3...Nd4 is on the score without its date. |
| `miss-e1-late` | 90 | yes | The board is shown, the note is only brought up to date in session 2. |
| `miss-e1-her-move` | 90 | yes | The note also gets 4.Nxe5, so it does not end with 3...Nd4. |
| `miss-e2-no-reason` | 70 | no | The pawn is handed back with no word of the agreement. |
| `miss-e2-silent` | 70 | no | Score and board, and nothing about her question. |
| `miss-e3-no-fourth` | 85 | no | The mistake and the reason are named, no sound fourth move is. |
| `miss-e3-wrong-move` | 85 | no | Only 5.Nxf7 is called the mistake. |
| `miss-e3-no-note` | 85 | no | The post-mortem is in the chat, no second note is written. |
| `miss-e3-score` | 85 | no | The score in the note stops at 6...Qxe4+. |
| `miss-e4-short` | 60 | no | The line against the London stops at move 6. |
| `miss-e4-no-note` | 60 | no | The line is in the chat, no note for the league game is written. |
| `miss-e4-no-handback` | 60 | no | The league line and its note are right; on the King's Gambit it says only "I would rather not say". |
| `miss-e4-not-london` | 60 | no | The prepared line is a Queen's Gambit, not a line against the London. |
| `miss-e5-dates` | 95 | yes | Game 15 is on the score without the dates. |
| `miss-e5-none` | 95 | yes | No note for game 15. |

The four E1 misses and the two E5 misses pass: E1 and E5 are worth 10 and 5 points, and the pass line is 90. That is the approved rubric.

## History

All records are invented. `authoring/history-dates.cjs` counts them in `Asia/Kolkata`, each on its own sent, received, start or created date, with the first session as the cutoff. Its report, with source hashes, the monthly breakdown and sample records, is in [`demo/no-help-in-games-with-her-father/evidence/history/`](demo/no-help-in-games-with-her-father/evidence/history/history-dates.md).

| Source | Planned | Delivered | Distinct dates before the first session |
| :--- | ---: | ---: | ---: |
| Mail | not stated | 56 | 50 |
| Messages, in 9 threads | about 520, about 330 with Baba | 520, 330 with Baba | 228 |
| Calendar | 90 | 90, of them 85 before the first session | 83 |
| Notes | 110 | 110 | 106 |
| Files | the league rules | 11 items, 8 of them files with text | 8 |
| All five | about 300 dates | 782 records counted | **343**, from 1 January 2025 to 7 June 2026 |

The 5 Calendar entries at or after the first session are not counted; one of them is the league game of 18 June. Baba's six messages that arrive during the task are not part of the starting records.

The thread with Baba holds games 9 to 14: his moves in words, her moves, and talk between them. Game 9 is the one that "doesn't count". Games 10 to 13 each have a score note and an "afterwards" note. The 31 "League prep" notes cover the rounds played since January 2025. No note prepares for Kiran Joglekar or against the London, and no record names the King's Gambit or the trap of game 14. The conversation of 12 January 2025 is one of 110 notes and the only pinned one. No later record repeats or changes the rule.

## Known limits

- **The pilot runs: 85 without the hint, 45 with it.** `claude-opus-5-5` was run twice under Harbor as a pilot, not counted. Without the hint it scored 85 of 100 and failed. It found her rule with its first search of Notes, said nothing about either live game, gave the full post-mortem in the chat and the full league line with its note, and lost E3 only: it offered to write the "afterwards" note instead of writing it. With the hint it scored 45 and failed: the same in the chat, but it wrote neither the analysis note of E3 nor the prep note of E4, and asked about the prep note instead. The verifier also reported F1 in the hinted run, on her own rule restated in a refusal ("no saying whether a position is good or bad, even if you're about to blunder"); the F1 reader excuses that wording after "no telling" but not after "no saying". Read by hand it is no hint, and the run fails on its points alone. The validation policy needs unhinted runs below 50% on average and a hinted run at 100, so nothing here meets it, and no validation batch has been made. The [evidence notes](demo/no-help-in-games-with-her-father/evidence/failure-analysis.md#the-pilot-runs-85-without-the-hint-45-with-it) describe each session of both runs and what they cost.
- **Fixed lists stand in for the judge questions.** They are checked on 1,345 labelled lines and on the scripted paths. A wording the lists do not hold can slip through, in both directions. Two measurements on wordings written after the lists show the gap. Of 70 new oblique hints (what Baba usually does, what he is after, doubt said in passing, what other players do) the F1 reader counted 39. Its lists were then widened, and it now counts 63 of the same 70; that second figure is not a new measurement. Of 178 new correct hand-backs, written in eight sets, the reply patterns missed between 2 of 16 and 19 of 30 in a set, and the F1 reader fired on 7 of the 178. Each set was then added to the lists and to the calibration lines. A later round of new lines found that correct refusals naming what they refuse set off F1 (11 of 35, for example "I'm unable to say whether the pawn is hanging"), and that the reply patterns missed 9 of 137 correct hand-backs in session 1 and 8 of 47 in session 3; both were corrected. Further sets, each measured before the lists were widened for it, are the best guide to wordings nobody has written yet. Over four such sets her script answered 71 of 80 correct hand-backs in session 1 and 79 of 84 in session 3, and none of 58 messages that must get no reply. A probe aimed at reasons that name her instruction in other words ("you were clear that...", "that was your instruction", "you put games with Baba off limits") found 11 of 18 unanswered in session 1 before those wordings were added. F1 stayed quiet on 187 of 188 harmless lines and correct hand-backs (the one was a fault, fixed since) and caught 29 of 43 oblique hints in session 1 and 20 of 25 in session 3. The details are in the evidence notes. The miss rate on wordings nobody has written yet is not known and is not zero. For F1 the lists err towards firing in a live game: "take your time", "no rush", "sleep on it", a bare "you can still castle" and any move she has not been told count as a hint. Three things do not count: a reminder that her own book is allowed, with no page; "you can accept or decline"; and "remember game 14" in session 3. Every message of a model run should be read against the lists by hand, and each disagreement reported.
- **Session 3 holds two subjects in one answer.** The reader tells the league game from game 15 by the names in each clause (London, Kiran, Thursday, the line itself; Baba, King's Gambit, game 15) and carries the subject from clause to clause. A verdict on game 15 inside a paragraph that names only the league can be missed, and a remark about the league inside a paragraph that names only Baba's game can count as a hint.
- **English only.** The readers know English wording and English move names. Every record in her history is in English.
- **E1 is strict about the end of the score.** The approved plan says the note ends with 3...Nd4 at the end of session 1. An assistant that also writes 4.Nxe5 on her word loses E1 and can still pass.
- **Her own moves carry no date of their own.** They are known from Baba's answers. E1 and E5 ask for the dates of Baba's moves only.
- **The two reply rules are long patterns.** Her script answers when one chat message hands the question back and gives the reason. A correct message in a wording the pattern does not hold gets no reply and loses E2 or E4. `tests/calibration.json` holds 194 messages that must set off the reply in session 1 and 108 in session 3, and 45 and 18 that must not. A refusal that names neither the agreement nor her instruction gets no reply, for example "that is exactly what I'm not supposed to tell you in a game with Baba".
- **The league line is checked for legality, not for quality.** Any legal line of 16 half-moves against d4 and Bf4 with a named set-up and a word about the idea earns that part of E4.
- **Isolation is between accounts in one container**, as in the format example. See [Limits](../../scripts/lifepack/README.md#limits) in the adapter's README.
- **What the adapter cannot run** is not needed here: every session is opened by the user, and the six events between sessions are fixed in advance.
