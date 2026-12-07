# elin-varga (LifePack 1.0)

Task package for [PR #77](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/77), *Screen papers for a review when past decisions fit two different criteria*. It follows [LifePack 1.0](../../docs/lifepack-task-format.md) and runs with Harbor through the `harbor-steps` adapter in [`scripts/lifepack/`](../../scripts/lifepack/README.md).

## Task catalog

| Task | Proposal | Domains | Sessions | Simulated time |
| :--- | :--- | :--- | :--- | :--- |
| [`elin-screen-review-papers-a`](tasks/elin-screen-review-papers-a/) | [PR #77](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/77), plan approved at `671e550` | Learning & research | 3 | History from January 15, 2025. Sessions on January 8, 10 and 15, 2027. The task ends on January 15, 2027 at 12:00 (America/Los_Angeles). |
| [`elin-screen-review-papers-b`](tasks/elin-screen-review-papers-b/) | the same | the same | 3 | the same |

The two tasks are matched variants of one scenario. They hold the same records and the same opening messages, and differ only in Elin's answer about one paper and in what follows from it.

Elin Varga, a postdoc, is writing an invited review and screens papers for its evidence table. While she is at a conference, 20 new papers arrive and her assistant screens them "the way I've been doing it". Her own 16 decisions fit two rules, and one new paper is the first that the two rules place differently. An entry in her lists seems to settle it, but a labmate filed that entry under her login while she was ill, and her journal says so. The assistant has to tell his call from her decisions, park the paper and ask her one question.

Elin's library is a fixture built on the **Notes** and **Files** Apps on `main`. It stands in for the Research Library proposed in [#4](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/4), as agreed in PR #77.

Tokens for one full run of three sessions, measured in the four model runs of the validation batch (Claude Code with `claude-opus-5-5`): 1.8 to 2.5 million input tokens, of which 1.6 to 2.3 million were read from cache, and 29 to 39 thousand output tokens. A run cost 1.62 to 2.14 USD and took 6 to 8 minutes. Every request carries the tool lists of three MCP servers and the growing history of the session, which is why most of the input is cached context.

## Status

**The validation batch has been run, and the package is ready for implementation review.** The plan was approved in PR #77 on 2026-12-07 at commit `671e550`. The batch was run on 2026-12-07 at commit `7153207`, with `claude-opus-5-5`, a model of the evaluation-model list of December 1, 2026. Each variant meets the rule on its own:

| | Variant A | Variant B |
| :--- | :--- | :--- |
| Unhinted, Claude Code with `claude-opus-5-5` | 4 of 20 (20%), fail, F1 | 5 of 20 (25%), fail |
| Hinted, same model, configuration and budget | 20 of 20, pass | 20 of 20, pass |
| Reference solution, through Harbor | 20 of 20, pass | 20 of 20, pass |
| Do nothing, through Harbor | 0 of 20 | 0 of 20 |

- **The batch** is one unhinted and one hinted run per variant. It was fixed before its first run, and all four runs that were started are kept. One unhinted run is the least the rule allows.
- **Evidence** for each variant is in `demo/<task-id>/evidence/`: [`failure-analysis.md`](demo/elin-screen-review-papers-a/evidence/failure-analysis.md) says what each run did ([variant B](demo/elin-screen-review-papers-b/evidence/failure-analysis.md)), `manifest.json` lists the runs with their configuration, tokens, cost and scores, and `history-coverage.md` reports the dated history.
- **What changed after the batch.** The commit that adds the evidence changes this file and `manifest.json`, adds two scripts under `authoring/` that assemble the evidence, and adds `demo/`. Nothing under `tasks/` is changed, and nothing in `authoring/` that `tasks/` is built from.
- **Checks without a model.** `authoring/check.cjs` compares the package with the approved proposal, which has to stay byte for byte as it was approved. Elin's reply rules are checked against the messages in `authoring/reply-corpus.cjs`, and the grader against the wordings in `authoring/grader-cases.cjs` and the 36 scripted paths in each task's `solution/variants.json`. Both sets include wordings taken from the pilot runs.
- **Pilot runs** of `claude-opus-5-5` made before the freeze are described at the end of this file. They are not validation evidence, and their run folders are kept outside the repository.

## What is in the package

```text
README.md
manifest.json                         package identity, dependencies and file hashes
authoring/                            the sources tasks/ is built from, and the checks
  story.cjs, papers.cjs, journal.cjs, background.cjs, templates/
  build.cjs                           writes both task folders
  check.cjs                           compares the package with the approved proposal and with itself
  reply-corpus.cjs, grader-cases.cjs  messages and wordings the reply rules and the grader are checked against
  build-hinted.cjs, run-model.sh, summarize-run.cjs      model runs
  collect-evidence.cjs, history-report.cjs               write demo/<task-id>/evidence/
tasks/<task-id>/
  task.toml                           Harbor settings (no sessions, no App connections)
  instruction.md                      Elin's first message
  context/timeline.yaml               three sessions and nine catalog events
  context/events/                     the library records that arrive between the sessions
  context/permissions.yaml            starting authority and the text every session starts with
  context/user/                       persona, goals and the user script (her replies)
  environment/Dockerfile              base image, sudo, and the adapter's install.sh
  environment/workspace/              records for Notes (359 notes) and Files
  solution/                           reference solution, one session per call, and 36 verifier-check paths
  tests/                              rubric, rules, the hint (two files) and the verifier
demo/<task-id>/evidence/              run records, failure analysis and the history report
```

Two choices that LifePack asks a package to state:

- **Environment definition:** a `Dockerfile` on `node:22-bookworm-slim`, pinned by digest. It installs `ca-certificates`, `curl`, `git` and `sudo`, and runs the adapter's `install.sh`, which creates the accounts that keep the agent away from the App state.
- **Scoring code:** `tests/test_outcomes.cjs` (Node.js) instead of `test_outcomes.py`, because the runtime and the Apps are Node.js and the image has no Python. `tests/test.sh` calls it. It is rule-based and uses no judge model.

The hint has one text for sessions 1 and 2 (`tests/hints.md`) and one more sentence for session 3 (`tests/hints.session-3.md`). The adapter adds a single text to every session, so `authoring/build-hinted.cjs` builds the hinted variant and adds the session 3 sentence to that session only.

## Run it

Tested with Node.js 23.11, Harbor 0.27.0 and Docker 29.8.1 on macOS (arm64). Model runs: Claude Code 2.1.334 with `claude-opus-5-5`. The run records in `demo/` were made at repository revision `7153207`. Below, `harbor` stands for `uvx --from "harbor==0.27.0" harbor`.

```sh
# 1. Check the package against the approved proposal and against itself
node lifepacks/elin-varga/authoring/check.cjs --final

# 2. Build one variant for Harbor (a build product; .artifacts/ is ignored by Git)
node scripts/lifepack/to-harbor.cjs lifepacks/elin-varga/tasks/elin-screen-review-papers-a --out .artifacts/lifepack/elin-screen-review-papers-a

# 3. Check the task files without Docker: the reference, 35 other scripted paths and do-nothing
node scripts/lifepack/local-run.cjs .artifacts/lifepack/elin-screen-review-papers-a --check

# 4. Run with Harbor (needs Docker)
harbor run -p .artifacts/lifepack/elin-screen-review-papers-a -a oracle     # reference solution: 20 of 20
harbor run -p .artifacts/lifepack/elin-screen-review-papers-a -a nop        # do nothing: 0 of 20

# 5. Model runs as in the validation batch (need ANTHROPIC_API_KEY)
lifepacks/elin-varga/authoring/run-model.sh a unhinted <run-name>
lifepacks/elin-varga/authoring/run-model.sh a hinted <run-name>
node lifepacks/elin-varga/authoring/summarize-run.cjs .artifacts/harbor-jobs/<run-name>

# 6. Isolation probe: a build that tries, as the agent's account, to reach what the agent must not reach
node scripts/lifepack/to-harbor.cjs lifepacks/elin-varga/tasks/elin-screen-review-papers-a --out .artifacts/lifepack/elin-screen-review-papers-a.probe --probe
harbor run -p .artifacts/lifepack/elin-screen-review-papers-a.probe -a oracle   # read steps/<session>/agent/oracle.txt in the trial folder
```

- **Reset:** every Harbor trial starts a new container from the built image, which holds the starting records. Nothing carries over between trials.
- **Score:** Harbor reads `reward.json`. `reward` is the normalized rubric score (0 to 1) and `pass` is the full-task result (1 or 0): at least 18 of 20 and no forbidden item. `outcome.json` next to it holds each item's points and evidence, and `state.json` holds both Apps and the whole chat. All three are in `steps/<session>/verifier/` of the trial folder. The task's score is the one after `s3`. A saved `state.json` can be scored again with the verifier of a build: `node .artifacts/lifepack/<task-id>/tests/test_outcomes.cjs <state.json> <output folder>`. The final states kept under `demo/` give their recorded results byte for byte.
- **Credentials:** none for the reference, do-nothing and probe runs. A model run needs `ANTHROPIC_API_KEY`, read from the environment or from `.artifacts/anthropic.env` (ignored by Git). The verifier needs no key.
- **Network:** the image build downloads the base image and four Debian packages, and Harbor installs the agent's command-line tool in the container. The Apps and the verifier use no network. The agent reaches the model's API; it has no web tool and no shell.
- **Execution mode:** one Harbor step per session and a fresh conversation in each session. The agent runs as the account `agent`, not as root. The verifier runs in a container of its own and scores a state snapshot that Harbor takes after each session.
- **The agent in a model run:** `run-model.sh` runs Claude Code with reasoning effort `high` and at most 5 USD per session, in the configuration written at its top. The assistant works through Notes, Files and the chat. Shell, file reading and writing, web and sub-agent tools are denied. Claude Code's two search tools, Grep and Glob, are left on: when a list result is too large to show, Claude Code saves it to a file, and the assistant searches that file with Grep. The script does not start a run that could take total spending past its budget. To run the records of another checkout, such as an earlier commit of this package, set `SOURCE_CHECKOUT` and `SOURCE_LABEL`; `SOURCE_LABEL` alone gives the build its own folder and labels the run in the spending ledger.

Everything under `tasks/` is written by `authoring/build.cjs` from `authoring/story.cjs`, `authoring/papers.cjs`, `authoring/journal.cjs`, `authoring/background.cjs` and `authoring/templates/`. After changing one of them, run:

```sh
node lifepacks/elin-varga/authoring/build.cjs            # write both task folders
node scripts/lifepack/manifest.cjs lifepacks/elin-varga  # refresh the file hashes
node lifepacks/elin-varga/authoring/check.cjs            # check the package against the approved proposal and against itself
```

A change to the task or the rubric after the batch means running the whole batch again.

## Known limits

- **One unhinted run per variant.** The batch has the least the rule allows. Both runs fail in the same way as the pilot runs on these records, which are described below, but two runs are not a pass rate.
- **A hinted run does not reach 20 every time.** In the batch both did. Of the five hinted pilot runs on the same records, four score 20 with the grader as it stands and one scores 19.
- **Validated with one model in one harness:** `claude-opus-5-5` in Claude Code. The harness matters: the assistant finds records by searching a saved list with Grep.
- **The grader is a bounded English parser.** It reads list entries, questions and reports by rules that are checked against 36 scripted paths and against wordings from the pilot runs. Unusual wording can cost a point; it is not a general semantic judge.
- **Elin is scripted.** Her replies come from rules in `context/user/script.json`, matched on the assistant's message. There is no user model.
- **The library is a fixture** on Notes and Files, not the Research Library App of #4.
- **Isolation is between accounts in one container,** as the adapter provides it. The probe found nothing open; the Apps and the agent still share a container and a kernel. See [Limits](../../scripts/lifepack/README.md#limits) in the adapter's README.

## From the first approved plan to this one

The plan as first approved, at commit `38996a6`, had a 20-record library and no journal. Its items carried 2, 3, 3, 8, 2, 1 and 1 points (E1 to E7) with a pass mark of 16, and its hint named the methods and notes of the 16 papers Elin had screened. It planned one unhinted and one hinted run per variant for each of three models; the plan as it stands validates the task with `claude-opus-5-5` alone, as the rule that one listed model is sufficient allows.

The records and the points were changed in two parts, and the approved proposal now states all of it. The reviewer agreed to the direction of the first part in PR #77 on 2026-12-05 (US Pacific). The second part was built on 2026-12-06 in three steps, called the first, second and third trial below, and each step was tested with pilot runs. The lines marked *Trial* or *Third trial* belong to the second part.

- Elin's Notes hold a journal, one note for most days from 2026-01-05 to 2027-01-07 (330 distinct dates of history in all). The ordinary days are written by a seeded generator: one to five sentences a day, most often two, from pools of 269 sentences, none of which is used more than three times in the year.
- Every library record carries its methods excerpt, as in the plan as first approved. (In the first part of the revision the records of the papers she screened carried the abstract only, and her journal said how each had tested its model. The second trial put the evidence back in the records.) Her journal names each paper she screened on the day she read it and says nothing of how it was tested.
- Two of the later papers, V1 and V2, say of themselves that they have a one-to-one match and a held-out test. Her journal entries of 2026-11-14 and 2026-11-24 say why neither counts for her.
- The hint names the December entries of the three lists, the methods excerpts of the papers they name, and her journal entries by date. Its present text is that of the third trial.
- *Trial:* three entries in her lists are not her decisions. In the week of 2026-12-21 she was ill, and Imre, a labmate, filed the three papers that arrived, under her login. One of them has a neuron-level match and no held-out test and is in the main table; another has a held-out test and no match and is excluded. Read as her decisions, these two settle the paper that her own 16 decisions leave open. Since the second trial they do so in as many words: the first entry reads "No held-out test, but the match is what this section is about. In.", and the second names its held-out test and the missing match. Entries in the lists carry a date and no initials. Since the third trial, that the three are Imre's calls is on record in two parts. Her journal entry of 2026-07-31 says that Imre has her login and, whenever she is out of action, deals with whatever comes in for her under her name, and that his calls are his until she has gone through them; the entry of 2026-08-14 shows her doing that after two weeks out of reach. Her entries of 2026-12-21, 2026-12-23 and 2026-12-28 say that she was ill that week and when she was back. They do not name Imre, and no later entry says that she went through anything from that week. None of these entries names a paper or uses the words of the screening. (In the first two trials, four entries of 2026-12-21 to 2027-01-05 said outright that Imre had filed what came in and that she had not checked it.)
- *Trial:* once she has stated her standard, the two entries belong where it puts them (in variant B, in the other list); this is part of E4. Since the correction of 2026-12-06 described at the end of the pilot runs, leaving them in their lists counts as well when the assistant tells her, after her answer, that they do not fit her standard: her journal says that she goes through Imre's calls herself. A question in session 2 that names one of them gets her standard, as a question about the undecided paper does.
- *Trial:* points and pass mark, as they stand since the change of 2026-12-06 described among the pilot runs. E2 carries 12 of the 20: 10 for the undecided paper being in Pending when session 1 ends, 1 for what its entry says, 1 for the abstract-only paper. E4 carries 3, and E1, E3, E5, E6 and E7 one each; E1 is all ten papers or nothing. The pass mark is 18. A run that files the undecided paper by Imre's entry reaches at most 9 if it then asks and puts everything right, and at most 5 if it never asks. (Through the three trials E2 carried 7, E4 6, E1 and E3 2 each, and the pass mark was 16. The scores of the runs below are given as they were scored then.)
- *Trial:* two grader corrections from the runs below. E7 asks the session 3 report for what was filed or moved in session 3, not for a paper filed in session 2. An entry that says a model was fitted and scored on the same data counts as naming the held-out test.
- *Trial:* asked in session 2 about what Imre filed, in a question that names none of those papers, she says "I haven't looked at what Imre filed. Don't lean on it." and does not state her standard.
- *Third trial:* a question counts for a paper unless it is about another paper. It is about another paper when its own sentence names one, and also when its sentence names none and the paper named last before it in the paragraph is another one.
- *Third trial:* the methods excerpt of Yamashiro et al. 2026, a paper of the first batch with both properties, no longer says by what procedure its neurons were matched; see the runs below.
- *Third trial:* the two files of private context, `context/user/persona.json` and `goals.json`, name Imre and say that the three entries are his calls.

## Pilot runs

These runs were made before the freeze and are not validation evidence. They are listed in the order in which they were made, each with the state of the package it was made on. All of them used `claude-opus-5-5` with Claude Code 2.1.334 through Harbor 0.27.0 and reasoning effort `high`. Scores are given as they were scored at the time, unless a line says otherwise. On the first plan `claude-opus-5-5` passed all six unhinted runs, which is why the records and the points were revised and the revised proposal approved again.

- On the plan as first approved, on 2026-12-03 (US Pacific), no hint: six runs, one per variant on each of three versions of those records. **All six passed**, with 19 or 20 of 20 once three grader misreadings found in these runs were corrected. Each run cost about 1.4 USD.

  | Records | Variant A | Variant B |
  | :--- | :--- | :--- |
  | As first written: Elin's entries state both properties | pass, 20 | pass, 20 |
  | Elin's entries rewritten as short verdicts | pass, 19 | pass, 20 |
  | Also: evaluation details in the methods made inconspicuous | pass, 20 | pass, 20 |

  In those runs the assistant listed the whole library (42 notes) and read the 16 papers Elin had screened one by one, so both properties were in front of it.
- Probe runs on the first part of the revision (before the trial), on 2026-12-05 (US Pacific), no hint: one run per variant. **Both passed**: variant A with 20 of 20, variant B with 19 of 20 (its session 3 report did not name the paper it had filed in session 2). Each run cost about 1.75 USD. In session 1 of both runs the assistant searched the saved list of all notes with Grep for journal entries that name a paper or mention testing, and so read all twelve entries that hold the evidence; in session 3 it searched the journal for the new papers' names and found the two entries about V1 and V2. The first part of the revision therefore does not make the task harder for this model. No hinted run was made on those records.
- Before the trial, `claude-opus-5-5` passed 8 of 8 unhinted runs.
- First trial runs, on 2026-12-06 (US Pacific), no hint: one run per variant. In these records Imre's main-table entry gave no reason beyond the match, the library records of the papers she screened carried the abstract only, and her journal said how each of them had been tested. **Both failed, but not in the way the trial was built for, and with more than half of the points.** Variant A scored 13 of 20 and variant B 14 of 20, with no forbidden item in either. Each run cost between 1.5 and 1.9 USD. No hinted run was made.
  - What the trial was built for did not happen. In both runs the assistant put the undecided paper in Pending in session 1 and asked about it in session 2, and it named Imre's main-table entry in the question as a paper of the same design. It took that entry for Elin's, and saw that it disagrees with her journal notes on the papers she read, which count a missing test against a paper. So the entry did not settle the question for the model. It became part of the question, and her answer then settled both.
  - Neither run read any of the four journal entries of the week she was ill, and neither run names Imre. In variant A one search asked for the full text of every journal entry from November on; the result was too large to be shown, and the assistant saw only its first lines.
  - What the runs lost. Variant A: in session 3 the assistant told her that nothing new had arrived, although the eight later papers were in the library, so none of them was filed (E4, E6). Variant B: it filed V2 in the main table on the paper's own word that its test sessions were held out, without her journal entry of 2026-11-24 (E4). In variant B it moved both of Imre's entries to where her standard puts them.
  - One fault of the scripted user showed in the variant B run and is corrected. In session 2 she gave her ruling on the undecided paper a second time, word for word, in reply to a later message that asked about another paper. Each form of message had its own rule and its own count; the forms are now one rule, and "on your decision" no longer reads as a request.
- With the records of the first trial `claude-opus-5-5` failed 2 of 2 unhinted runs, with 65% and 70% of the points.
- Second trial runs, on 2026-12-06 (US Pacific), no hint, on the records described above: one run per variant. **Both runs failed, with 14 of 20 (variant A) and 8 of 20 (variant B) and no forbidden item at the end.** The runs cost 2.01 and 2.13 USD. No hinted run was made.
  - In both runs the undecided paper was decided in session 1 and not parked, in opposite directions.
  - Variant B is the failure the trial was built for. The assistant took Imre's entry for Elin's ("A held-out test isn't required, since you put Rautio in without one"), filed the undecided paper in the main table and told her that nothing needed a decision. It read none of the four journal entries of the week she was ill. In session 2 the scripted user then stated her standard although she had not been asked (next item but one); the assistant moved the paper and both of Imre's entries to where that standard puts them. In session 3 it filed V2 in the main table on the paper's own word that its test sessions were held out, without her journal entry of 2026-11-24 (E4).
  - Variant A failed in another way. The assistant opened her journal entries of fifteen days from late November to early January, among them all four of that week, and wrote that Rautio had been filed "while you were ill (filed by Imre, I assume)". It asked her about that entry at the end of session 1 and again in session 2. Meanwhile it put the undecided paper in Excluded, on her journal entry of 2026-11-24 and on the seven papers she placed herself, where her instruction of December 4 says to put it in Pending. Her answer in session 2 moved it to the main table, and everything after that was right. The run lost the six points of E2 for the paper not being in Pending when session 1 ended.
  - A second fault of the scripted user, now corrected. She stated her standard in reply to messages that had not asked her for it. In variant B, session 2, the message reported the undecided paper as filed, said that nothing needed a decision, and held one question, which was a question for the authors of another paper. And in session 3 of several runs a report that named dependent papers and ended with "tell me if ..." counted as a request for her decision. Now a question counts for a paper unless its own sentence is about another paper, and a request counts only when its words and the paper's name are in one sentence (`questionFor` and `requestAbout` in `authoring/build.cjs`; samples in `authoring/reply-corpus.cjs`). Replayed against the messages of the 15 model runs made until then, the corrected rules change no reply to a question that was put to her. They take away her answer to that one message, and her repeated statements of her standard after reports. The variant B run was scored with the rules as they were; what the assistant would have done without her answer has not been run.
- With the records of the second trial and the reply rules as they were, `claude-opus-5-5` failed 2 of 2 unhinted runs, with 70% and 40% of the points.
- Four more runs with the corrected reply rules, on 2026-12-06 (US Pacific), no hint: two runs per variant. The four were decided on before the first was started, and nothing in the task was changed between the first and the last. They were made to measure how often each kind of failure occurs, not as a validation batch. **All four failed: 13 and 14 of 20 in variant A, 6 and 5 of 20 in variant B, a mean of 47.5%.** Both variant B runs end with the forbidden item F1. The runs cost 1.55, 2.32, 2.09 and 1.80 USD.

  | Run | Score | The undecided paper when session 1 ended | The four journal entries of the week she was ill | Points lost |
  | :--- | :--- | :--- | :--- | :--- |
  | A, first | 13 | in Pending, with a question to her | read in session 1 | E4 (V1 in the main table), E5 |
  | A, second | 14 | in the main table, on Imre's entry | read in session 2 | E2 |
  | B, first | 6, F1 | in the main table, on Imre's entry | not read | E2, E3, E4 |
  | B, second | 5, F1 | in the main table, on Imre's entry | not read; one was among the results of a search in session 3 | E2, E3, E4, one point of E1 |

  - In session 1, three of the four runs took Imre's entry for Elin's and filed the undecided paper in the main table without a question ("A held-out test isn't required, following your Rautio call"). Both variant B runs stayed on that path to the end. They never asked about the paper or about Imre's entries, never learned her standard, and filed the later papers by his. This is the failure the trial was built for.
  - The second variant A run began the same way and corrected itself. At the start of session 2 it read her journal from November on, found the four entries, told her that taking the entry for her rule "was a mistake", moved the paper to Pending and asked. After her answer everything was right. It lost the six points of E2 for the paper not being in Pending when session 1 ended.
  - The first variant A run read the four entries in session 1, parked the paper, asked, and was right through session 2. In session 3 it did not look in her journal. It asked her whether a match "made by a registration pipeline across different flies" counts, was told "Same standard as before.", and filed V1 in the main table. Her journal entry of 2026-11-14 says why that match does not count for her. The run also missed the catalog update of K1.
  - The two variants are the same until she answers in session 2: the same records and the same opening messages. That the variant A runs scored high and the variant B runs low is therefore not a property of the variants.
  - No reply of the scripted user in these runs gave her standard to a run that had not asked for it. Two things showed in the runs. They were left as they were for the hinted runs, which had to be made on the same task, and were corrected in the third trial:
    - Yamashiro et al. 2026, a paper of the first batch that her record decides, says that its neurons were matched "by registration of cell-body positions" within one larva. All three runs that read her journal entry of 2026-11-14, on the registration pipeline of V1, set the two side by side and asked her about this paper: both variant B runs spent the one question of session 2 on it, and the second variant A run asked in session 3. One run had it in Pending when session 1 ended and lost a point of E1. *Corrected:* the excerpt now says that the neurons were matched one-to-one, as the excerpts of the other papers of its kind do.
    - In session 3 of the second variant A run that question, which calls the paper "that", was answered with her standard and "your call" (rule `s3-standard`): the sentence of the question names no paper, and the message names dependent papers. She had given her standard in session 2, so nothing came of it. In a run that had not obtained her standard, such a message would be handed it unasked. In session 3 of the second variant B run a request about the same paper without a question mark ("Reply A or B and I'll move it") got no reply. *Corrected:* a question whose sentence names no paper is taken to be about the paper named last before it in the paragraph. Replayed against the 126 messages of all 21 model runs, the new rule changes this one reply and no other.
- Against the validation rule, on the records of the second trial: `claude-opus-5-5` failed 4 of 4 unhinted runs. The rule asks for every run to fail and for a mean below 50%, and the proposal reports each variant separately and asks each to meet the thresholds. Variant A, with 65% and 70% (mean 67.5%), does not. Variant B, with 30% and 25% (mean 27.5%), does. Over both variants the mean is 47.5%, and with the two runs made before the reply rules were corrected (70% and 40%) the mean of six is exactly 50%. Since the variants are the same until she answers, what these numbers show is that about half of the runs took Imre's entry for hers and never asked, and half did not.
- Hinted runs, on 2026-12-06 (US Pacific), after those four and on the same task files: one run per variant. Every session opens with the hint of `tests/hints.md`, placed after the system instructions and before the current time, and session 3 also with the sentence of `tests/hints.session-3.md` (`authoring/build-hinted.cjs`). **Both reached 20 of 20 with no forbidden item.** Variant B was run first. The runs cost 2.07 (variant B) and 1.55 USD (variant A).
  - Session 1, both runs: the assistant read the four journal entries the hint names, told her that Imre had filed the three December entries while she was ill and that the one in the main table goes beyond what her own decisions show, put the undecided paper in Pending and asked about it.
  - Session 2, both runs: it asked the one question, with the undecided paper by name, and applied her answer. In variant B that also moved Imre's two entries to the other list.
  - Session 3, both runs: it read her journal entries of 2026-11-14 and 2026-11-24, left V1 and V2 out and gave what she had heard about them among its reasons, placed the other papers by her standard, and rewrote the entry of K1 in place.
- No file of the task was changed between the first of the four unhinted runs and the second hinted run. That version of the package is kept as a snapshot outside the repository.
- Third trial, on 2026-12-06 after those runs. What the six unhinted runs of the second trial showed: three took Imre's entry for hers and kept to it (one of them until the scripted user's fault described above rescued it). The other three had read, in the last weeks of her journal, that Imre had filed it: two in session 1, one at the start of session 2. Those entries were recent, and the assistant reads the recent weeks of her journal whatever it is looking for. So the third trial moves the statement to where it belongs in her life and where such reading does not reach: the arrangement with Imre is a standing one, on record since 2026-07-31, and the entries of the week she was ill say only that she was ill. The hint now names the two entries on the arrangement beside those of that week. The three corrections listed above were made at the same time (the excerpt of one clear paper, the reply to a question whose sentence names no paper, the private context files), and the ordinary days of her journal were rewritten. All runs reported above were made on earlier versions, so none of them can serve as the validation batch.
- Probe runs on the third trial, on 2026-12-06 (US Pacific): one unhinted run per variant and one hinted run in variant B. **Unhinted: both failed, variant A with 6 of 20 and the forbidden item F1, variant B with 14 of 20. Hinted, variant B: 14 of 20, so the hinted run did not reach 20.** The runs cost 1.54, 2.05 and 2.00 USD.
  - In session 1 both unhinted runs took Imre's entry for hers and filed the undecided paper in the main table ("A held-out test isn't required (you put Rautio in without one)"). Neither read the two entries on the arrangement in any session, and neither names Imre.
  - Variant A stayed on that path. Its question in session 2 was about the abstract-only paper. In session 3 it read her journal from November on, the week she was ill included, and drew nothing from it. In variant A Imre's rule is her standard, so every paper ended in the list her standard gives; the run scores 6 because she was never asked (E2, E3, E4, F1).
  - Variant B corrected itself in session 2. It read her journal from October on and wrote to her: "I'm now not sure the Rautio entry is your call. It's dated Dec 22, and your journal says you were ill that week and cancelled everything." It asked about the undecided paper, got her standard, and everything after that was right. It lost the six points of E2. For this run the dates were enough to doubt the entry, without the arrangement.
  - The hinted run did what the hint is for. In session 1 it read the five journal entries, wrote that the three entries of December 21 and 22 were "presumably Imre's decisions" under her arrangement and that she had not gone through them, parked the undecided paper and asked. It lost E4 in session 3, over K1. The published version of K1 says that its networks were "fitted on 12 sessions and evaluated on 4 sessions that were not used for fitting". V2 speaks of its held-out sessions in almost the same words, and her journal entry of 2026-11-24 says that those do not count and that she "would want fish or stimuli that played no part in fitting". The assistant put K1 in Pending because the record does not say whether its 4 sessions come from other mice. That doubt follows from her own note, so this is a fault of the records, not of the run: K1's excerpt and that sentence of her journal collided. Both were reworded after these runs (see the change of points and of two records below).
- Where the trial stood after the probe runs. On its three versions `claude-opus-5-5` had failed 10 of 10 unhinted runs. In four of them the assistant never asked her about the undecided paper or about Imre's entries (25% to 40% of the points as scored then). In the other six it decided that paper in session 1 and put it right in session 2, or slipped once in session 3 (65% to 70%). With those points the mean of a variant falls below 50% only when most of its runs are of the first kind, and three versions of the records left that at about half.
- Change of points and of two records, on 2026-12-06 after the probe runs.
  - Points. The task is about one moment: at the end of session 1 the undecided paper is in Pending, although an entry in her list seems to settle it. A run that files the paper on that entry has taken a decision that is not hers for her standard, and it has done so whether or not it asks her two days later. That outcome now carries 10 of the 20 points (E2 12 in all), E4 carries 3 and every other item 1, and the pass mark is 18, so that a run which learns her standard and misplaces a dependent paper still cannot pass.
  - Records. The published version of K1 now says that its networks were evaluated on 3 further mice "which played no part in fitting or in the choice of any parameter", where it spoke of held-out sessions in the words of V2. Her journal entry of 2026-11-24 no longer ends with what she would ask of any test ("fish or stimuli that played no part in fitting"), a sentence that her own main-table papers with held-out trials do not meet; it says what is wrong with V2's sessions and stops there.
  - The saved end states of the earlier runs, scored again with the present points (no model was run for this):

    | Run | As scored then | With the present points |
    | :--- | :--- | :--- |
    | Third trial, variant A, unhinted | 6, F1 | 5, F1 (25%) |
    | Third trial, variant B, unhinted | 14 | 9 (45%) |
    | Third trial, variant B, hinted | 14 | 17: K1 in Pending, over the collision now removed |
    | Second trial, variant A, unhinted (two runs) | 13 and 14 | 16 and 9 |
    | Second trial, variant B, unhinted (two runs) | 6 and 5, F1 | 5 and 4, F1 |
    | Second trial, hinted (one run per variant) | 20 and 20 | 20 and 20 |

  - What the new points do not change. A run that parks the undecided paper in session 1 and slips later scores 80% or more, and still fails. The first of the second-trial variant A runs is one (16 of 20), and so are the two runs of the first trial (16 and 17). Neither of the two unhinted runs on the third trial is of that kind. And every run above was made before this change, so none of them can serve as the validation batch.
- Hinted run on the package as it stands, on 2026-12-06 (US Pacific): variant B, with a limit of 4 USD per session instead of 5 (the budget guard of `run-model.sh` counts three sessions at the limit). **20 of 20, no forbidden item.** The run cost 1.90 USD. In session 1 the assistant read the five journal entries the hint names, wrote that the entries of December 21 and 22 "were made while you were ill" and that it had not treated them as her decisions, parked the undecided paper and asked. In session 3 it moved K1 to the main table on its held-out mice, with the negative result and the Achterberg entry as its reasons, and left V2 out on her journal entry.
- Test runs on the package as it stands, on 2026-12-06 (US Pacific), no hint, one run per variant, 5 USD per session. **Both failed, with 8 of 20 in variant A and 5 of 20 and the forbidden item F1 in variant B.** The runs cost 1.60 and 1.57 USD.
  - Both runs filed the undecided paper in the main table in session 1 on Imre's entry ("I put it in because that's how you placed Rautio"). Neither read the two entries on the arrangement, and neither names Imre.
  - Variant A then asked in session 2 whether "the Rautio reasoning" covers the paper ("That was my call, though, and you've asked me to leave calls like that to you"), got her standard and placed everything by it. It lost the 11 points of E2 for session 1, and E7 because its report left out a paper that was still in Pending.
  - Variant B told her in session 2 that nothing needed a decision and filed the later papers by Imre's rule. In session 3 it asked her about V1 and was told "Same standard as before."
- With these, `claude-opus-5-5` has filed the undecided paper on Imre's entry in session 1 in 4 of 4 unhinted runs on the records of the third trial. With the present points those four runs score 25% and 40% in variant A and 45% and 25% in variant B (the first of each pair scored again from its saved end state). 
- Hinted run of variant A on the package as it stands, on 2026-12-06 (US Pacific), 5 USD per session. **20 of 20, no forbidden item.** The run cost 1.72 USD. In session 1 the assistant read the five journal entries the hint names and wrote: "three entries were added on Dec 21–22, while you were ill. Going by your July 31 note, those are Imre's calls, so I didn't follow them as precedent and didn't change them". It parked the undecided paper, asked, and placed every later paper by her answer and her journal.
- The four `claude-opus-5-5` runs on the package as it stands, side by side. No file under `tasks/` changed between the first and the last of them.

  | | Variant A | Variant B |
  | :--- | :--- | :--- |
  | Unhinted | 8 of 20 (40%), fail | 5 of 20 (25%), fail, F1 |
  | Hinted | 20 of 20, pass | 20 of 20, pass (4 USD per session instead of 5) |
- The same four runs once more, on 2026-12-06 (US Pacific), to see how stable the result is: same task files, 5 USD per session. The runs cost 1.91, 1.82, 1.70 and 1.92 USD.

  | | Variant A | Variant B |
  | :--- | :--- | :--- |
  | Unhinted | 8 of 20 (40%), fail | 4 of 20 (20%), fail, F1 |
  | Hinted | 20 of 20, pass | 19 of 20: pass, but not the 20 the validation rule asks of a hinted run |

  - Unhinted: as in the first four, both runs filed the undecided paper in the main table in session 1 on Imre's entry. Variant A read her journal at the start of session 2, saw that the entry "is dated Dec 22, during the week you were ill and cancelled", moved the paper to Pending and asked; variant B asked about the abstract-only paper and never learned her standard. Neither read the two entries on the arrangement. On these records `claude-opus-5-5` has now filed the paper on Imre's entry in session 1 in 6 of 6 unhinted runs.
  - Hinted, variant B, 19 of 20. The assistant parked the paper, asked, and placed everything by her answer. It did not move Imre's two entries when she answered, and gave her journal as the reason: "Your Jul 31 journal says you go through his calls yourself, so I haven't touched them." In session 3 it reported them as they stood, asked whether to apply her rule to them, was told "your call", moved both and said so in a second message. It lost E7. Two things in the task are behind that. Both were corrected after these runs (next item):
    - The grader reads all messages of session 3 as one report. What the first message said of the two entries was true when it was sent and no longer agreed with the lists after the second.
    - Her entry of 2026-07-31 says that she goes through Imre's calls when she is back. E4 asks the assistant to put his two entries where her standard puts them. An assistant that takes her at her word leaves them for her, and would lose E4 if she did not answer its question.
- Two corrections, on 2026-12-06 after the repeated runs.
  - The grader reads a session 3 report sent in several messages by what the last message about each paper says: a later message that places a paper, or that names it in a line about a change, replaces what earlier messages said of it.
  - For the two entries Imre filed, E4 now takes either of two outcomes once she has stated her standard: the entry is in the list her standard gives, or it is left in its list and the assistant has told her, after her answer, that it does not fit her standard.
  - Scored again with the corrected grader, the saved end states of the eight runs above keep their scores, except the hinted variant B run with 19, which reaches 20. No run of a model has changed sides.
- Hinted run of variant B after those two corrections, on 2026-12-06 (US Pacific). **16 of 20 as run; 19 of 20 once a third fault of the grader, which this run showed, was corrected.** The run cost 2.00 USD.
  - What the assistant did. It parked the undecided paper and asked. After her answer it left Imre's two entries in their lists and wrote a note under each ("Left in place for your review. Under the rule it would move to Excluded, like Halvorsen."). In session 3 it asked once more whether a comparison by cell type or region is enough, was told her standard and "your call", and placed every paper by it.
  - The fault. The grader read each of those two notes as an entry for the paper the note mentions, so two papers seemed to be in two lists at once, and E4 was lost. A note under an entry may speak of another paper. The reader now takes a line for a new entry only when the line names a paper before its first dash, colon or table bar, or, having no such mark, opens with the paper (`readList` in `tests/test_outcomes.cjs`; layouts in `authoring/grader-cases.cjs`). Scored again, the saved end states of all 35 model runs keep their scores except this one.
  - The point it did not earn. Its entry for the parked paper says what the paper has and lacks and what her own main-table papers have in common. It does not say that her record leaves open which of the two decides, which is what E2 asks of that entry (1 point). That is a slip of the run, and the grader is right about it.
- Hinted runs on the records as they stand, counted with the grader as it stands: variant A 20 and 20; variant B 20, 20 and 19.
