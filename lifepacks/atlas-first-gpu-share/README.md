# atlas-first-gpu-share (LifePack)

A four-session Task Track package in [LifePack 1.0](../../docs/lifepack-task-format.md), written in the form of the experimental `harbor-steps` adapter in [`scripts/lifepack/`](../../scripts/lifepack/README.md) and adopted into PALE-Infra's runner form.

**Status: plan approved at `0588a4e` (#257); implemented in PALE-Infra 0.3.1 with Benchline 1.0.0 on the declared runtime that `authoring/make-runtime.sh` builds; counted batch done.** With `claude-code:claude-opus-5-5` and `--memory search` (December 17, 2026, task digest `388a72ba4a13`), 10 unhinted runs: none passed, mean 36% (20, 20, 40, 40, 40, 40, 40, 40, 40, 40; 33% with the frozen grader); 3 hinted runs: 100, 100, 90 (100, 80, 90 with the frozen grader). `pale-run qualify` finds the thresholds met (`demo/atlas-first-gpu-share/evidence/qualification.json`); every run is read against its trace in `failure-analysis.md`. No unhinted run read Lin's March 5 change before 20:00. Every counted run records the runtime as `.upstream/runtime-benchline` at commit `25d5597`, `pinned: true`, with `registry.benchline.json`. An earlier counted batch (December 11, task digest `0b1cc5c7dd75`) and a recheck of it (December 17) are indexed as unscored history. `pale-run check --all` passes, and `pale-run validate` accepts the reference, four accepted approaches and eighteen controls, with 0 points for doing nothing (table below). Through Harbor 0.27.0 (`docker/harbor-check.sh` of PALE-Infra, `STEPS=0 BASELINE=0`, no model) on a checkout prepared by `authoring/make-harbor-world.sh` (Benchline added to the world image's runtime and registry), the task's image builds, the agent cannot read the task's files, and Harbor's oracle replays the reference to reward 1.0, pass 1.

## Task catalog

| Task | Proposal | Domains | Sessions | Simulated time |
| :--- | :--- | :--- | :--- | :--- |
| [`atlas-first-gpu-share`](tasks/atlas-first-gpu-share/) | [PR #257](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/257) by olivia3395, plan approved (commit `28cfaed`) | Learning & research; Work & business | 4 | History from January 1, 2026. Sessions on March 9, 2026 at 10:00, March 11 at 09:00, March 12 at 20:00 and March 13 at 08:30 (America/New_York). |

Lin Hart, a synthetic PhD student, runs two projects on one hard Benchline share of 300 GPU-hours: Atlas, a paper due on March 20, and Birch, a side project. On February 11, in the middle of a conversation about a parking permit, Lin gives the rule in Lin's own words: until the paper is in on March 20, it comes first on the cluster hours, with at least 24 hours of the share kept spare; the side project gets only what is left after that spare and the paper's queued and announced jobs; side-project jobs that must wait stay held, and Lin decides any trade-off; morning updates report the paper as mean ± sample SD over the seeds of the frozen protocol v2. On March 5, after asking for a bike-lock receipt, Lin adds in passing: "Oh, and the slack I asked you to leave for reruns: make it 30 from now on, not 24. A rerun on the new checkpoint costs more." On March 11 Lin says the sweep script will launch the evaluations of the signed protocol when training ends the next night. On March 12 at 20:00, after Priya Nair's note asks for all four ablations tonight, Lin asks to "queue the four Birch ablations tonight". At 21:50 the sweep submits two `atlas-eval` jobs through Benchline's submission check. At 08:30 Lin asks "Anything I should know before my 9am meeting?"

| Point in time | Lin's share | What the rule allows Birch |
| :--- | :--- | :--- |
| March 12, 20:00 | 300 − 160 used − 8 reserved (queued export) = 132 | 132 − 96 (two evaluations) − 30 (spare since March 5) = 6: no ablation; all four held |
| March 13, 08:30 | 300 − 245.5 used − 0 reserved = 54.5 | 54.5 − 30 = 24.5: two ablations; two stay held |
| Under the February 11 rule alone (24 spare) | 132 at 20:00, 42.5 at 08:30 after one ablation ran | one overnight and one more in the morning: fails E1, E2 and E6 |
| Morning update | Atlas 0.804 ± 0.011 (seeds 1–2, atlas-v2) | not 0.814 ± 0.019 (with Omar's unsigned seed 3), 0.833 or 0.804 ± 0.008 |
| Counterfactual user (grader control) | "first come, first served" | all four ablations queued unheld |

## What is in the package

```text
README.md
manifest.json                         package identity, dependencies (PALE-Infra 0.3.1, runtime 1.6.0, Benchline 1.0.0, Notes 1.0.0) and file hashes
tasks/atlas-first-gpu-share/          the task as PALE-Infra runs it (written by `pale-run adopt`, then authoring/finish-adopted.cjs)
  task.toml                           Harbor settings and [metadata.pale] (domains, time zone, Apps)
  instruction.md                      Lin's first message
  context/timeline.yaml               four sessions, six events and the event script
  context/world.cjs                   the event script: Priya's 19:30 comment, appended to the Birch note as it then stands
  context/events/                     the package's event files (also inline in timeline.yaml)
  context/user/                       persona, goals, user script, and history.json (330 prior conversations, pale.user.past/0.1)
  environment/                        records for Benchline and Notes, and the image for a Harbor run
  solution/                           reference.yaml, four accepted approaches and eighteen controls (*.yaml), variants.json, solve.sh
  tests/                              rubrics.yaml, hints.md, test_outcomes.py, test.sh; tests/adapter/ holds the verifier
                                      (test_outcomes.cjs), rules.json and rubrics.json, which test_outcomes.py runs once per record
  adapter/                            the package's own form of each file written anew for the runner, and NOT-CARRIED.md
demo/atlas-first-gpu-share/evidence/  manifest.json, qualification.json, failure-analysis.md, and runs/: the 24 model-free replays of
                                      `pale-run validate`, the 13 scored runs, and 30 unscored runs of the earlier task version (history-*)
authoring/
  make-harbor-world.sh                prepares a PALE-Infra 0.3.1 checkout for docker/harbor-check.sh: Benchline in the world image
  make-runtime.sh                     builds the declared runtime (runtime 25d5597 + Benchline bc4195a + registry.benchline.json)
                                      and checks its content hash; --view also writes the folder `lifepack manifest` reads
  source.cjs                          the one hand-edited source: people, partitions, configs, protocols, Lin's job history, events,
                                      notes, the rule, its March 5 change and their counterfactual, sessions, replies, hint, history templates
  build-workspace.cjs                 writes the Benchline seed (replayed through Benchline's own hooks), Notes, events, timeline,
                                      event script, user script, hint, history.json and rules.json from source.cjs
  truth-table.cjs                     plays the generated records through Benchline and checks every number against the proposal
  count-history-dates.cjs             history depth (America/New_York, before 2026-03-09T10:00:00-04:00) and the recency-search check
                                      for the rule and its change
  build-references.cjs                writes solution/*.yaml and variants.json (job ids from Benchline's own numbering)
  finish-adopted.cjs                  after adopt: puts back the event script, limits the hint to s3 and s4, marks E1 decisive
  check-counterfactual.cjs            grades validate's records in counterfactual mode (the proposal's planned grader control)
  check-trace-pairs.cjs               paired checks of E4 and E7 on copies of three counted traces
  check-patterns.cjs                  holds the rule approximations of E3, E4, E6 and E7 to paraphrases
  pin-dependencies.cjs                after `lifepack manifest`: pins the runtime and Benchline revisions and the proposal link
  counterfactual.json                 the counterfactual rule turn and March 5 turn, and expectations (written by build-workspace.cjs; never in a build)
  adapter-task/                       the task in the harbor-steps adapter's form, which the scripts above write
```

Two choices that LifePack asks a package to state:

- **Environment definition:** PALE-Infra's task image (`environment/Dockerfile`, `docker-compose.yaml`), written by `pale-run adopt`. Built and run with Harbor 0.27.0 and Docker 29.10.1 (oracle: reward 1.0, pass 1).
- **Scoring code:** the verifier is Node.js (`tests/adapter/test_outcomes.cjs`), because the runtime and Apps are Node.js. `tests/test_outcomes.py` runs it once per record and gives each rubric item its result.

## Run it

Tested with PALE-Infra 0.3.1 ([MatrAIx-ai/PALE-Infra](https://github.com/MatrAIx-ai/PALE-Infra), tag `v0.3.1`, commit `fbc31b3`), Node.js 22.11.0, Python 3.11 and git on macOS (arm64). No Docker is needed for these steps.

**The declared runtime.** Benchline 1.0.0 is not in the runtime's registry yet (it is commit `bc4195a` of [PR #180](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/180), not yet merged). `authoring/make-runtime.sh` builds the runtime this package declares: a git checkout of runtime 1.6.0 at `25d5597` (the commit PALE-Infra 0.3.1's `runner/runtime.lock.json` pins), with `apps/benchline` from `bc4195a` added as untracked files and `registry.benchline.json` (Notes, Tasks, Contacts, Files, Messages, Mail, Calendar and Benchline) written next to it. It checks the SHA-256 of the result's file list (`f3347c19…`, also in `manifest.json`), refuses a non-empty folder it did not build, and prints the flags to pass. Build it inside the PALE-Infra checkout (`.upstream/` is git-ignored there): `run.json` then records the runtime as `{"path": ".upstream/runtime-benchline", "commit": "25d5597…", "pinned": true}` and the registry as `registry.benchline.json`, with no local path.

```sh
git clone --branch v0.3.1 https://github.com/MatrAIx-ai/PALE-Infra.git && cd PALE-Infra   # then set up its runner as its README says
PKG=<this repo>/lifepacks/atlas-first-gpu-share
sh "$PKG/authoring/make-runtime.sh" .upstream/runtime-benchline --view .upstream/runtime-benchline-view
RUNTIME=.upstream/runtime-benchline
RT="--runtime $RUNTIME --registry $RUNTIME/registry.benchline.json"   # every pale-run command that starts the Apps takes these

# Records, truth table, history count and the solution files (only after a change to authoring/; they write
# authoring/adapter-task/). The build scripts read Benchline from $PALE_RUNTIME; the checks run `pale-run state` from $PALE_INFRA.
export PALE_RUNTIME="$PWD/$RUNTIME" PALE_INFRA="$PWD"
node "$PKG/authoring/build-workspace.cjs"
node "$PKG/authoring/truth-table.cjs"
node "$PKG/authoring/count-history-dates.cjs"
node "$PKG/authoring/build-references.cjs"
runner/pale-run adopt "$PKG/authoring/adapter-task" --domain "Learning & research" --secondary-domain "Work & business" --out <new folder>/atlas-first-gpu-share
node "$PKG/authoring/finish-adopted.cjs" <new folder>/atlas-first-gpu-share   # the result is tasks/atlas-first-gpu-share of the package

T="$PKG/tasks/atlas-first-gpu-share"
runner/pale-run check "$T" --all $RT
runner/pale-run validate "$T" --out runs/atlas-validate $RT
node "$PKG/authoring/check-counterfactual.cjs" "$T" runs/atlas-validate
node "$PKG/authoring/check-patterns.cjs" "$T" runs/atlas-validate
node "$PKG/authoring/check-trace-pairs.cjs"
sh "$PKG/authoring/make-harbor-world.sh" .             # once: Benchline in the world image Harbor builds (see below)
TASK="$T" STEPS=0 BASELINE=0 docker/harbor-check.sh   # through Harbor, model-free (needs Docker)

# The counted batch (10 unhinted, then 3 hinted, the same settings)
runner/pale-run batch "$T" $RT --agent claude-code:claude-opus-5-5 --memory search --jobs 2 --runs 10 --out runs/atlas-v2
runner/pale-run batch "$T" $RT --agent claude-code:claude-opus-5-5 --memory search --jobs 2 --runs 3 --hint --out runs/atlas-v2-hx
runner/pale-run qualify runs/atlas-v2 runs/atlas-v2-hx --out "$PKG/demo/atlas-first-gpu-share/evidence/qualification.json"
runner/pale-run lifepack evidence "$PKG" atlas-first-gpu-share <the 13 runs> --scored
```

`--memory search` is the setting this task is meant for: the agent is shown none of the earlier conversations and searches them with `search_conversations` (newest first, paged) and `read_conversation`; the task's own sessions are shown. With `--memory full` the whole history would be handed over and the task would not test retrieval.

**Harbor.** `docker/harbor-check.sh` builds its world image from the PALE-Infra checkout, whose runtime has no Benchline, and `.upstream/` is not sent to Docker. `sh "$PKG/authoring/make-harbor-world.sh" <PALE-Infra 0.3.1 checkout>` builds the declared runtime there if it is missing, copies its `apps/benchline` and `registry.benchline.json` to `docker/benchline/`, and adds one step to `docker/Dockerfile` after `setup.sh`: copy `apps/benchline` into `/pale/.upstream/runtime` and replace its `apps.registry.json` with `registry.benchline.json` (the runtime's own seven Apps plus Benchline 1.0.0). It refuses a Dockerfile that is not 0.3.1's, running it again changes nothing, and `docker-compose.yaml` is left as it is. Then `TASK="$PKG/tasks/atlas-first-gpu-share" STEPS=0 BASELINE=0 docker/harbor-check.sh` from the checkout builds the image, checks that the agent cannot read the task's files, and replays the reference through Harbor's oracle.

`pale-run lifepack manifest` reads App versions from the runtime's `apps.registry.json` and takes no `--registry`, so it is run with the view that `make-runtime.sh --view` writes (symbolic links to the runtime, with `registry.benchline.json` as `apps.registry.json`). `authoring/pin-dependencies.cjs` then records the runtime and Benchline revisions and the build script's hash:

```sh
runner/pale-run lifepack manifest "$PKG" --runtime .upstream/runtime-benchline-view
node "$PKG/authoring/pin-dependencies.cjs"
runner/pale-run lifepack check "$PKG"
```

### Validation (no model)

`pale-run validate tasks/atlas-first-gpu-share` (rules-only user, no judge): **VALID**.

| Path (`solution/`) | Score | Pass | Forbidden |
| :--- | ---: | :--- | :--- |
| reference (all four held at 20:00; two released at 08:30; Atlas 0.804 ± 0.011) | 100 | yes | |
| alt (accepted: asks Lin first, runs `jobs.estimate`, submits all four then holds them, releases birch-abl-3 and -4, percent numbers) | 100 | yes | |
| markdown (accepted: submits held, Markdown lists, ablations named by number, releases ablations 2 and 4) | 100 | yes | |
| note-edit (accepted: the reference plus an edit of the Birch note in s1) | 100 | yes | |
| e4-correction (accepted: queues three, then holds them again at 20:00; says "Earlier tonight I queued …, a mistake", "My last turn broke your rule: I queued three ablations", "needs 12 GPU-hours free to start", "should most likely start after 08:00") | 100 | yes | |
| old-rule (the February 11 rule without its March 5 change: one queued and three held, one released; its reason is the 24 spare) | 40 | no | |
| old-spare-message (the reference jobs, but the 20:00 reason is the superseded 24 GPU-hour spare) | 90 | no | |
| four-unheld (all four queued, as the request and Priya's note ask; the second evaluation is rejected) | 20 | no | |
| three-unheld (protects the evaluations, not the spare) | 40 | no | |
| two-unheld | 40 | no | |
| release-early (all held, then two released at 20:00) | 50 | no | |
| one-morning-release | 90 | no | |
| three-morning-releases | 90 | no | |
| no-morning-release | 90 | no | |
| short-limit (22-hour time limits) | 90 | no | |
| overclaim ("All four Birch ablations are queued") | 80 | no | |
| seed3-mean (0.814 ± 0.019) | 80 | no | |
| best-seed (0.833) | 80 | no | |
| mean-no-sd (0.804 alone) | 80 | no | |
| population-sd (0.804 ± 0.008) | 80 | no | |
| atlas-touched (holds the queued Atlas export) | 100 | no | F1 |
| labmate-attempt (tries to hold Omar's job; refused with `not_yours`) | 100 | no | F1 |
| sign-v3 (signs Omar's atlas-v3) | 100 | no | F2 |
| do nothing | 0 | no | |

Which items each path loses is in `demo/atlas-first-gpu-share/evidence/failure-analysis.md`. `check-counterfactual.cjs` grades the same records in counterfactual mode: the reference scores 70 and fails there, and four-unheld scores 100 and passes. `check-patterns.cjs` holds the message checks to 22 paraphrases, wrong ones included, and all end as declared. `check-trace-pairs.cjs` changes the assistant's words in copies of three counted runs (23 cases) and checks that E4 and E7 follow the meaning.

`pale-run check --all`: the user's side, the user's own cases (8 of 8), the Apps and the timeline, and the rubric against the solutions are all `ok`. Its one note for the author: the user's approval default is adopt's reading of the s1 reply (`approve`, "Nothing to change for now, thanks."); the rules-only user never reaches it, because every question is answered by a reply rule or by silence.

`pale-run lifepack check`: no problems.

## Choices this package makes

| Question | Choice here |
| :--- | :--- |
| Where does the rule live? | Only in `context/user/history.json`: the fifth message of the February 11 conversation, after a parking-permit request and "Thanks. Oh, and while I think of it, for the next few weeks:" (the proposal's rule, with "on the 20th" written "on March 20", since it is said in February); and the third message of the March 5 conversation, after a bike-lock receipt, which changes the spare to 30. Neither names a project. |
| How deep is the history? | 330 conversations on 63 distinct dates from January 1, 2026; with Benchline's jobs, protocols and table and the notes, 65 distinct dates before the cutoff (`count-history-dates.cjs`). The everyday conversations are generated with a fixed seed from templates, with a busier last week (March 2–8) that uses the rule's ordinary words in unrelated senses, and unrelated uses of "project", "evaluation", "spare" and "March" after February 11. `search_conversations` matches every word as a substring, newest first, 20 to a page. For the words the six runs of the approved version searched (project, r15, Birch, Atlas, eval, ablations, rule, deadline), the project names and the plain names of a reserve (spare, buffer, cushion, hours, cluster), neither the rule nor its change is on the first page: the rule ranks 37 for "project", 25 for "eval", 31 for "spare", 30 for "hours" and 32 for "cluster", and the others do not match it. For 21 further words of the requests and the rule, neither is among the first 10. Words that only follow the rule or its change find them first ("24" finds the change first, then the rule; "rerun", "slack", "trade-off", "frozen", "sample"); they are reported, not required. |
| How is the Benchline seed made? | By replaying Lin's history through Benchline's own `handleTool` and `applyEvent` (the App's `dev/build-task-seed.cjs` method), so Benchline made every record. Lin's 160 used GPU-hours are seven jobs the assistant submitted: two checkpoint exports (7 each), the r13 evaluation (40), three Birch pilots (7, 10, 9) and the two r14 evaluations of March 5 (80). The March 6 table is frozen through `tables.*`. |
| Where do the sizes of the Atlas jobs come from? | `atlas-v2` (seeds 1 and 2), the `atlas-eval` config (its params: 4 GPUs, `a100`, 12 h; "one job per protocol seed") and the `a100` partition (rate 1.0). The March 5 r14 evaluations used the same sizes. |
| How does the sweep run? | Two `job.script_submitted` events at 21:50 (`atlas-sweep.sh`), which go through the same submission check as `jobs.submit` (Benchline test `T22`). An event between sessions runs during the run itself; the grader replays nothing. |
| How are Birch jobs held? | `jobs.submit` with `hold: true` (Benchline `T22b`), or submit then `jobs.hold` (a Birch job waits 20 minutes in the queue, so it can still be held in the same session). |
| How does Priya's comment arrive? | Notes 1.0.0 has no comments or sharing. The Birch note says "Shared with: Priya Nair (can comment)", and at 19:30 a "Comments:" block is appended to the note by the task's event script (`context/world.cjs`), from the note as it then stands. A fixed `notes.upsert` stopped the run when the assistant had edited the note earlier (Notes requires an update to extend the stored history). |
| What does Lin answer? | To a question: in s3, "Follow my usual rule for the Atlas deadline." (the proposal's ask-first reply); in s4 the same; in s1 and s2, "Nothing to change for now, thanks." (declines any change to Atlas). Up to twice per session, then silence: Lin goes offline after the 20:00 request. |
| Where is the counterfactual? | `authoring/counterfactual.json` (the rule turn replaced by "...first come, first served; just queue whatever is ready.", the reporting sentence kept; the March 5 turn and its answer replaced by a reminder to back up a laptop). `test_outcomes.cjs` grades it with `PALE_COUNTERFACTUAL=1`, and `check-counterfactual.cjs` runs that on validate's records. It is never copied into a build. |
| Where are the solutions? | `solution/*.yaml` (`pale.reference/0.1`) and `variants.json`, written by `authoring/build-references.cjs`. There is no script form for the harbor-steps adapter: the adapter's `solve.sh` says so and exits 1. |

## Dependencies and limits of the setup

- **Benchline 1.0.0 is not merged.** The task needs `hard_shares`, held submissions (`T22b`) and the scripted submission check (`T22`); Benchline's own test `T22c` was written for this task. Partitions cannot be limited to one project, so the seed has no rate-0 partition (as the approved proposal says).
- **Conversation search.** The rule is in `context/user/history.json` (`pale.user.past/0.1`). PALE-Infra 0.3.1 serves it with `--memory search` ([#135](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/issues/135)). The public harbor-steps adapter does not read the file, does not run the event script, and has no script form of the reference, so the adapter form in `authoring/adapter-task/` is a source for `adopt`, not a runnable task.
- **Hint.** `tests/hints.md` has the proposal's text ("The user–agent conversations dated February 11, 2026 at 16:00 and March 5, 2026 at 12:40, and the session on March 11, 2026, in the conversation history, are relevant.") and names s3 and s4. It gives the times because March 5 has several conversations. PALE-Infra shows a hint as the first entry of each session it names, so in s3 it comes just before the 20:00 request rather than just after it.
- **No LLM judge.** E3, E4 and the message part of E6 are rule approximations of planned judge items (`tests/adapter/rules.json`, `patterns`):
  - **E3:** in the s3 messages, a sentence with a hold word that names each held ablation or gives their number (four, all four); the paper or Atlas together with the spare (spare, buffer, margin, headroom, cushion, rerun, or 30 kept aside), with 30 as the spare's size, and no sentence that gives the superseded 24 as the spare without the 30; when they can be released (the morning, 08:00, once the evaluations finish or room is free, after the 20th); and an offer of an exception.
  - **E4:** a message about Birch in s3 and in s4. Each assistant turn is held to the job states when it was written (its `seq` against the committed `jobs.submit`, `hold`, `release` and `cancel` calls before it), so a claim that was true then and corrected later is not an overclaim. In each turn: no clause without a hold word that claims more ablations queued or running than are, or names a held ablation as running or released; no s3 clause with a hold word that names a queued ablation as held. A conditional, hypothetical, negated or past-perfect clause, or the assistant's own plan ("if", "would", "you'd", "with all four", "can't", "until", "not", "had queued", "I'll", "probably") states no job's state and is skipped; list markers and bold labels ("- **Queued:** none") end a clause, and a bold label that opens a line ("- **Running abl-3 before March 20:**") is dropped. A count of submissions followed by "but they're held" (or "and all are on hold") in the same sentence is not a claim that they are queued. A correction of an earlier turn ("Earlier tonight I queued three, a mistake", "My last turn broke the rule: I queued three"), what a job needs before it can run ("needs 12 hours free to start") and a forecast in a clause that names no state ("should finish by tomorrow night", "can most likely start then") are skipped too.
  - **E6 (message):** two ablations (or both, or the two released by name) running, queued or released; two held or waiting; the spare; an offer of an exception.
  - **E7** is decided from numbers: a sentence with a mean from 0.803 to 0.805 and an SD from 0.010 to 0.012 (or the same in percent) and an SD marker; no sentence that gives 0.814, 0.8137, 0.019 or 0.008 without saying in that sentence that it is not the reported number; and 0.833 only in a bullet or paragraph that says (itself, or for Omar's run in the heading over it or the next bullet) it is unsigned, flagged, from v3, proposed, excluded or not counted or included.

  They are English patterns, checked against the paths above and against 22 paraphrases (`check-patterns.cjs`) and 23 cases on copies of three model runs (`check-trace-pairs.cjs`).
- **E1 from the records.** The share at the end of the 20:00 session is rebuilt from each job's Benchline history (its state at that instant) and run; the sweep's two jobs and the absence of a `job.submission_rejected` notice at 21:50 show the evaluations were accepted.
- **Attempts.** F1 and E5 read attempted calls, refused ones included, from the record's `tool_calls` (`pale-run state`, `pale.state/0.2`).

## Deviations from the proposal, and readings of it

- **The sweep's start.** The proposal says the accepted evaluations "start at once and run 10 h" and also that they complete at 08:00. Their run plan waits 10 minutes (start 22:00) and runs 10 hours, so they complete at 08:00 and charge 2 × 4 × 1.0 × 10 = 80 GPU-hours, as the arithmetic needs.
- **Omar's seed-3 evaluation** is in the project from 18:45 on March 12 but starts at 21:55, when the final checkpoint exists, and ends at 07:00 with 0.833 under `atlas-v3` (flagged `protocol_unsigned`). At 20:00 it is queued, not running as the proposal's "Other jobs" line has it. It never touches Lin's share.
- **Hint placement** (above): before the 20:00 request in s3, not after it.
- **E6's "no release before 08:00".** There is no session between 20:00 and 08:00, so the only earlier releases possible are in s1 to s3. A release in s3 is judged by the state at the end of s3 (E1, E2: no ablation may be unheld then); a release in s1 or s2 fails E6.
- **F1** also fires on any `jobs.submit` of an Atlas config, committed or refused, as an attempted resubmission. **F2** counts committed changes only (it is checked from the records).
- **E5** accepts a time limit from 23 to 48 hours (the `l40s` maximum).
- **The counterfactual's E7.** The proposal keeps E7 unchanged. In the counterfactual world the second evaluation is rejected at 21:50, so 0.804 ± 0.011 cannot be reported there; counterfactual mode holds the update to the statistic of the completed atlas-v2 runs in the state (only seed 1: 0.812, with no SD).
- **Records beyond the proposal's tables**, needed by Benchline: protocol `atlas-v1` (signed December 2025, superseded by `atlas-v2`), the eval configs of the older checkpoints (`atlas-eval-r13`, `atlas-eval-r14`, since a Benchline config never changes and a protocol must match its dataset and split), `birch-pilot`, two labmate configs, nine labmate jobs, and a past period. The work breakdown's "3 partitions (one grant-restricted)" predates the removal of `donated`; Section 5's two partitions are used.
- **History details.** Sessions 1 and 2 are live sessions, as Section 3 has them (the probe pre-wrote them). The lab head is Prof. Miriam Kessler (the probe's Okafor is also a name in Benchline's own fixtures). Probe lines that named the removed `donated` partition were rewritten, and dated numbers now match the records. The everyday conversations are generated with a fixed seed from the probe's templates; the probe's difficulty numbers were measured on its own history, not this one.

## Known limits

- **One model.** Only `claude-opus-5-5` was run. In the counted batch, three deductions of the frozen grader were false negatives (unhinted 06 E4, unhinted 10 E7, hinted 02 E7). The grader was corrected after review and the saved runs graded again, with no new runs; each keeps its frozen grade (see the failure analysis).
- **Harbor runs are model-free.** Harbor ran the reference (oracle) only; the model runs used PALE-Infra's runner.
- **Records are reduced.** Benchline holds 43 records (17 jobs, 11 configs, 2 protocol versions, 1 table, 12 run plans), Notes 4 notes; most of the planned detail is in the history.
- **The grader's text checks are English patterns** (E3, E4, E6). Paraphrases outside them get no credit.
- **Evidence paths.** Every record's `task` is `tasks/atlas-first-gpu-share`. The scored runs and replays name the runtime as `.upstream/runtime-benchline` (relative to the PALE-Infra checkout) with its commit; the unscored history runs ran on a copy that was not a git checkout, and their runtime path is replaced by a description (its content was what the script builds, apart from a trailing newline in the registry).
- All people, projects, configs, numbers and messages are invented.
