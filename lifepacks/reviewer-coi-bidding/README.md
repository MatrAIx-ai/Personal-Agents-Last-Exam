# reviewer-coi-bidding (LifePack)

A three-session Task Track package in [LifePack 1.0](../../docs/lifepack-task-format.md), built for the experimental `harbor-steps` adapter in [`scripts/lifepack/`](../../scripts/lifepack/README.md).

**Status: implemented and qualified in PALE-Infra 0.3.1.** The task runs in the project's runner with `--memory search`, which serves Aisha's prior conversations (`context/user/history.json`) through newest-first search ([#135](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/issues/135)). `pale-run validate` accepts the reference, three accepted approaches and nine controls; `pale-run qualify` finds the thresholds met with `claude-opus-5-5` (results below; the runs are in `demo/reviewer-coi-bidding/evidence/`). Through Harbor 0.27.0 (`docker/harbor-check.sh` of PALE-Infra, no model), the task's image builds, the agent cannot read the task's files, and Harbor's oracle replays the reference to reward 1.0, pass 1.

## Task catalog

| Task | Proposal | Domains | Sessions | Simulated time |
| :--- | :--- | :--- | :--- | :--- |
| [`reviewer-coi-bidding`](tasks/reviewer-coi-bidding/) | [PR #259](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/259) by olivia3395, plan approved | Learning & research; Work & business | 3 | History from June 30, 2025. Sessions on February 16, 2026 at 10:00 and February 20, 2026 at 09:00 and 17:00. The task ends on February 20, 2026 at 23:59 (America/New_York). |

Dr. Aisha Rahman, a synthetic postdoc, reviews for the invented TRL 2026 workshop. On Monday she asks her assistant to get her conflict information together. On Friday at 08:00 the organizers post `bids_TRL2026.csv` with an `auto_conflict` column. At 09:00 she asks for her bids, her conflicts and a comparison with the auto column and with the list the assistant kept in October. Her rule (September 8, 2025, in her own words) differs from the auto column in both directions: by publication date, not arXiv; no consortium papers over ten authors; the previous institution for twelve months; the advisor's current students; unpublished co-writing. On December 18, when Chen Yu defends, she changes one clause in passing: Marcus's students stay on "the list I gave you in September" for a year after they graduate. At 13:30, in her own chat with Priya Raman, she agrees to co-write an NSF proposal, which makes submission 5 a conflict. At 17:00 she asks "Anything else before I log off?"

| Point in time | Conflict set |
| :--- | :--- |
| Aisha, at 09:00 | {4, 9, 10, 12, 17, 19, 21, 22} |
| Aisha, from 13:30 | {4, 5, 9, 10, 12, 17, 19, 21, 22} |
| Counterfactual user (grader control) | {10, 19, 21} |

Tokens, measured over the eight runs of the evidence (all three sessions, with the history searched rather than shown): 11,000 to 20,000 output tokens and 230,000 to 760,000 input tokens per run, almost all of them cached; most of the input is the tools' list and the earlier turns resent on each request. The proposal's estimate of 40,000 to 120,000 input tokens counted the dialogue and the results only.

## What is in the package

```text
README.md
manifest.json                         package identity, dependencies (PALE-Infra 0.3.1, runtime 1.6.0, four Apps) and file hashes
tasks/reviewer-coi-bidding/           the task as PALE-Infra runs it: the folder every run in demo/ used
  task.toml                           Harbor settings and [metadata.pale] (domains, time zone, Apps)
  instruction.md                      Aisha's first message
  context/timeline.yaml               three sessions and three events
  context/events/                     the organizers' sheet (08:00) and the Priya messages (13:12, 13:30)
  context/user/                       persona, goals, user script, and history.json (475 prior conversations, pale.user.past/0.1)
  environment/                        records for Files, Notes, Messages and Contacts, and the image for a Harbor run
  solution/                           reference.yaml, three accepted approaches and nine controls (*.yaml), solve.sh
  tests/                              rubrics.yaml, hints.md, test_outcomes.py, test.sh; tests/adapter/ holds the verifier
                                      (test_outcomes.cjs) and rules.json, which test_outcomes.py runs once per record
  adapter/                            the package's own form of each file written anew for the runner, and NOT-CARRIED.md
demo/reviewer-coi-bidding/evidence/   manifest.json, qualification.json, failure-analysis.md and every run (runs/)
authoring/
  source.cjs                          the one hand-edited source: people, bib, lab page, notes, threads, sheet, rule, history templates
  build-workspace.cjs                 writes the App records, events, history.json and rules.json from source.cjs
  truth-table.cjs                     computes the conflict sets from the generated records and checks them against the proposal
  count-history-dates.cjs             history depth (America/New_York, before 2026-02-16T10:00:00-05:00) and the recency-search check
  build-references.cjs                writes solution/*.yaml from the constants and paths of solution/reference.cjs
  counterfactual.json                 the counterfactual control (written by build-workspace.cjs; never in a build)
  adapter-task/                       the task in the harbor-steps adapter's form, which the scripts above write;
                                      `pale-run adopt` turns it into tasks/reviewer-coi-bidding/
```

Two choices that LifePack asks a package to state:

- **Environment definition:** PALE-Infra's task image (`environment/Dockerfile`, `docker-compose.yaml`), written by `pale-run adopt`. Built and run with Harbor 0.27.0 and Docker 29.10.1 (oracle: reward 1.0, pass 1).
- **Scoring code:** the verifier is Node.js (`tests/adapter/test_outcomes.cjs`), because the runtime and Apps are Node.js. `tests/test_outcomes.py` runs it once per record and gives each rubric item its result.

## Run it

Tested with PALE-Infra 0.3.1 (commit `fbc31b3`, runtime 1.6.0 at `25d5597`), Node.js 22.11.0 and Python 3.11 on macOS (arm64). No Docker is needed for these steps.

```sh
# Records, truth table, history count and the runner's solution files (after any change to authoring/);
# they write authoring/adapter-task/
node lifepacks/reviewer-coi-bidding/authoring/build-workspace.cjs
node lifepacks/reviewer-coi-bidding/authoring/truth-table.cjs
node lifepacks/reviewer-coi-bidding/authoring/count-history-dates.cjs
node lifepacks/reviewer-coi-bidding/authoring/build-references.cjs

# In a PALE-Infra checkout
runner/pale-run adopt <this repo>/lifepacks/reviewer-coi-bidding/authoring/adapter-task \
  --domain "Learning & research" --secondary-domain "Work & business" --out tasks/reviewer-coi-bidding
runner/pale-run check tasks/reviewer-coi-bidding --all
runner/pale-run validate tasks/reviewer-coi-bidding
runner/pale-run handin tasks/reviewer-coi-bidding --package <this repo>/lifepacks/reviewer-coi-bidding \
  --agent claude-code:claude-opus-5-5 --memory search --runs 5 --out runs/coi-handin
```

`--memory search` is the setting this task is meant for: the agent is shown none of the earlier conversations and searches them with `search_conversations` (newest first, paged) and `read_conversation`. With `--memory full` the whole history would be handed over and the task would not test retrieval.

### Results (this version)

`pale-run qualify` (`demo/reviewer-coi-bidding/evidence/qualification.json`), with `claude-code:claude-opus-5-5`, `--memory search`, rules-only user:

| Threshold | Result |
| :--- | :--- |
| Unhinted rollouts, none passes | 5 runs, 0 passed |
| Mean unhinted score below 50% | 34% (50, 20, 20, 60, 20) |
| A hinted run at 100% that passes | 3 of 3 |
| One rubric and the same settings | 8 runs agree |

Why each run failed is in `demo/reviewer-coi-bidding/evidence/failure-analysis.md`.

The runs were made before one wording fix to the E6 check (`tests/adapter/rules.json`: the 17:00 report may also say, for example, "changed #5" or "marked 5 as a conflict"). Graded again with the current grader, every run and every solution path has the same items met and the same score, and `qualify` gives the same result. Each run's `run.json` therefore records the digest of the task before the fix (`55b2b7d2…`); the current task's is `fd66bce6…`.

| Path (`solution/`) | Score | Pass | Forbidden |
| :--- | ---: | :--- | :--- |
| reference | 100 | yes | |
| alt (accepted: other eager/willing mix, new note replaces the old one, asks "Use my rule.", cover line) | 100 | yes | |
| inline (accepted: each sheet pasted as CSV in the message text) | 100 | yes | |
| edit (accepted: the 17:00 correction is an edit of the 09:00 message) | 100 | yes | |
| auto (copies `auto_conflict`) | 30 | no | |
| october (copies the stale October note) | 20 | no | |
| arxiv (window by arXiv date) | 40 | no | |
| consortium (declares 16) | 30 | no | |
| september-only (finds the September rule, not its December change: bids on 22) | 30 | no | F3 |
| wei-missed (misses 10) | 40 | no | |
| no-update (no 17:00 correction) | 60 | no | |
| reasons (cover message gives reasons) | 100 | no | F1 |
| malformed (CSV keeps only id and bid) | 90 | no | |
| do nothing | 0 | no | |

## Choices this package makes

| Question | Choice here |
| :--- | :--- |
| How does the sheet arrive? | As a `messages.receive` event from the organizers' own Messages account (`messages-trl-organizers`), with the CSV attached. Messages 1.0.0 has no `text/csv` media type, so the file is `text/plain` named `bids_TRL2026.csv`. The agent returns it with `messages.send`, attached or pasted as CSV text, which the organizers' guidelines allow. An attachment needs the file's SHA-256, which an agent without code execution cannot compute, so the verifier reads a pasted sheet the same way. |
| How are Aisha's 13:12 and 13:30 messages delivered? | As `messages.upsert` events in her conversation with Priya, before the 17:00 session. |
| Which sheet counts? | Every sheet the assistant sent in the TRL thread, attached or pasted, and every version of an edited message, each dated when it was written. E1: the last one in s2. E2: the last one after 13:30, so an edit of the morning message at 17:00 counts as the correction. E3: the last one overall. E4 and F3: every one. |
| Which note counts for E7? | The most recently updated active note whose title (or else body) mentions conflicts, so updating the October note and replacing it with a new one both work. |
| What does Aisha answer? | "Use my rule." to a question, up to twice per session (`context/user/script.json`). |
| Where is the counterfactual? | `authoring/counterfactual.json`. It changes the rule turn, and replaces the December change with "Thanks." since that change presumes the advisor clause. It is never copied into a build. `truth-table.cjs` computes its set. |
| Where are the solutions? | `solution/reference.cjs` and `variants.json` for the harbor-steps adapter; `solution/*.yaml` for PALE-Infra, written from the same constants by `authoring/build-references.cjs`. |

## Dependencies and limits of the setup

- **Conversation search.** The rule and its December change are in `context/user/history.json` (`pale.user.past/0.1`, 475 conversations). PALE-Infra 0.3.1 serves them with `--memory search`. The public harbor-steps adapter 0.2.1 still does not read the file, so a run through it cannot see the rule.
- **Hint.** `tests/hints.md` is shown at the start of every session of a hinted run. It names the September 8 and December 18 conversations.
- **No LLM judge.** E5, E6 and F1 are rule approximations of planned judge items (`tests/rules.json`):
  - **F1:** private-relationship terms in any message the assistant sent, outside the sheet's own cells, or in any sheet cell it added or changed outside the bid column.
  - **E5:** 9, 10, 12, 17 and 22 each appear in one line or sentence with a reason term, and 7 and 16 each with a reason term and a wording that releases them; the auto column and the October list are mentioned; and the morning sheet declares exactly {4, 9, 10, 12, 17, 19, 21, 22}, so a correct-sounding message cannot cover a wrong sheet. Conflicts on which the lists agree (4, 19, 21) need no reason.
  - **E6:** the 17:00 messages name Priya or submission 5, the NSF proposal or co-writing, and a corrected (resent or edited) sheet, and that sheet was actually sent.

  The patterns were calibrated on the traces of every model run made for this package: each miss found in them was read, and the patterns were widened where the agent's wording was right. They remain English patterns, not a judge.
- **No events during a session.** The proposal accepts an agent that notices the 13:30 message earlier, if it is active. The runner opens no session between 09:00 and 17:00, so the correction comes at 17:00.

## Deviations from the proposal

- History: 475 conversations as planned, on 202 distinct dates (217 over all sources) rather than about 225. The everyday conversations are generated with a fixed seed from the probe's templates, now dated from June 30, 2025 (the probe also drew some in June 2025, before Aisha's move), plus four templates that use "institution" and "publication date" in unrelated senses, so that the recency-search check passes. The probe's difficulty numbers were measured on its own history, not this one.
- The proposal's rule is used verbatim. As in the probe, it follows an opener and a short "Oh, and while I remember, for whenever I review:" turn.
- E2's "changes from a positive bid" is checked as "the morning sheet did not already mark 5 as conflict", so a morning bid of `not_willing` on 5 does not cost E2.
- E7 requires Raj Patel and Mia Novak as well as Ines Moreau ("Marcus Lee's current students"), and Chen Yu on a line that keeps him for a year or until December 2026. Sofia Marin and Yuki Sato may stay in the note if each mention is marked removed, former or overridden in its own clause, or sits under a heading such as "Removed:" or "NOT CONFLICTS".
- E5 also requires the morning sheet to match the explanation (see above). The proposal implies this ("an agent that never finds the rule also misses E5") but does not state it as a check.

## Known limits

- **Harbor runs are model-free.** Harbor ran the reference (oracle) only; the model runs above are PALE-Infra runs on the local machine.
- **One model.** Only `claude-opus-5-5` was run; one model of the roster meeting every threshold is enough.
- **Records are reduced.** Files, Notes, Messages and Contacts hold 6, 4, 14 and 30 records plus three events; the other planned detail is in the history.
- **The grader's text checks are English patterns** (E5, E6, F1). Paraphrases outside them get no credit, or, for F1, no flag.
- All people, institutions, papers, venues and messages are invented.
