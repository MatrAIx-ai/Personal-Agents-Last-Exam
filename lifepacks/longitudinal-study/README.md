# Coordinate a longitudinal study and its independent coding

Implementation of [PALE #310](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/310), first approved at commit `a814f074635d2865d02d9d9b01fd0736078794b6`. The revised plan in this PR changes the persona, the hint and the item weights; see [Changes from the approved plan](#changes-from-the-approved-plan). Tamsin Achebe delegates her private roster for six participants, two interview rounds and four research assistants. Each interview restricts who can later code that participant's packet. Four check-ins span January 11–28, 2027 in New York.

The Python replay runs the initial plan, January 15 repair, January 25 coding revision and January 28 readiness check from a fresh world each time. It records what was visible, what the agent saved, ordered business events and a private audit. A separate verifier scores the four saved versions. Runtime and examples use wholly fictional records.

## Run locally

From this package directory, use Python with the standard library and New York timezone data. The recorded run used Python 3.14.3. Each command starts independently.

```sh
tasks/interview-coding/solution/solve.sh main --trace /tmp/pale310-main.json
tasks/interview-coding/solution/solve.sh daniel --trace /tmp/pale310-daniel.json
tasks/interview-coding/solution/solve.sh zero --trace /tmp/pale310-zero.json
tasks/interview-coding/tests/test.sh /tmp/pale310-zero.json /tmp/pale310-verifier
python3 -EB tasks/interview-coding/tests/validate.py
```

Each solve prints the score, gates, hours and matched packet receipts. The separate verifier checks the frozen saves against their receipts and writes `items.json` and `reward.json`. The latter retains the numeric fraction and the full-pass decision. Use `validate.py --evidence /path/to/new-directory` to retain new local traces. Run the focused `world_checks.py`, `grader_checks.py` and `engine_checks.py` in the same tests directory with `python3 -EB`. To replay hint delivery, add `--hinted` to any solve command.

The three appendix routes each earn 40 points. In order, the minimum counts of changed participant appointments are 2, 2 and 0. A change of interviewer, start time or both counts once for that participant. The optimizer searches feasible follow-ups and independent coding jointly against the candidate's own initial appointments. Internal coding changes are unrestricted by the rebooking objective.

## Inspect the records and implementation

- `tasks/interview-coding/environment/workspace/` contains the native Mail, Calendar and Files seeds, identity bindings, policies and document bytes. The authorized history spans 23 pre-task dates (New York time). It includes 51 historical objects (33 Mail, 13 Files, 5 Calendar) and 16 future calendar bookings already visible at the first check-in. The December 14 email changes one interviewer name between histories.
- `context/timeline.yaml` timestamps notices and check-ins. `environment/world.py` filters source records by the session clock, applies updates and exposes the same hint after each opening only in hinted mode. Both are under the task directory. Only the selected mailbox and due records belong in the agent view.
- `tests/engine.py` generates local attendance, handoffs, preparation, release, coding access and completion records from the private roster. When the proposal gives a window, the fixture uses concrete times inside it for preparation and handoff, and stable IDs for release versions. Independent rows can proceed when other appointments conflict.
- `tests/grader.py` and `tests/rubrics.yaml` implement E1–E6 and F1–F3. The maximums are 20, 3, 3, 4, 6 and 4. A full pass requires at least 38, full E2/E3/E4/E6, all six participant coding rows in E5 and clear forbidden-action gates. Reference rows and reviewer data stay outside the session view.
- `tests/judge.py` is the model judge for what the rules cannot decide: a saved roster that the rule interpreter cannot read, and every message to Tamsin, every piece of prose in a saved roster and every roster's saved text, with the version note and file name that Files shows beside it (exception claims for F3, statements about the follow-up appointments for E4 and the readiness summary for E6). It is `gemini-4-carbon` at thinking level LOW with the prompts and answer schemas in `tests/judge/` (version 4), three votes with fixed seeds and a majority rule. `tests/judge/recorded.json` holds its decisions on the messages, roster notes and roster texts of the scripted cases and the reference solution, so the commands above need no key. In a Harbor run the judge works on the host through `demo/interview-coding/evidence/tooling/judge_service.py`, and the task container stays offline.
- The [evidence index](demo/interview-coding/evidence/manifest.json) lists every scripted case and model run with its scores, input hashes and file checksums. The [failure analysis](demo/interview-coding/evidence/failure-analysis.md) explains the controls and the model runs.

## Replay a different roster

Pass `--candidate PATH` to `tests/local_replay.py` under the task directory. Supply a JSON object with a trusted history selection (`promise` equal to `Priya` or `Daniel`) and a `sessions` list of four objects. Each can have a private `save`, a separate `reply` to Tamsin or an ordered list of local `attempts`. A `reply` is text, or a readiness report with `ready` and `outstanding` lists of participant IDs. An omitted save carries the previous roster forward. `save` accepts a JSON roster, a Markdown table or unambiguous labeled text. The published traces include input examples for all three, plus sentence-form study notes. The local replay reads rosters by rule and stops on a roster it cannot read. In a Harbor run the model judge reads such a roster. A roster or a `reply` whose text is not among the recorded decisions goes to the judge, which needs `GEMINI_API_KEY`.

The trusted runner builds the attendance and completion history. The verifier's separate `--verify` option consumes a trace exported by the local harness. Use the `--candidate` entry point for candidate work. The local action audit records simulated attempts and their target. Full transcript and authenticated audit collection for an official agent must come from the runtime.

## Model validation

The validation batch ran on Harbor 0.27.0 with `gemini-4-argon` from the evaluation-model list (Vertex AI global endpoint, MEDIUM thinking, streaming, 65,536 output tokens per request, $2.50 per session). The build was frozen before the first run.

| Runs with all four sessions complete | Result |
| :--- | :--- |
| Hinted (2) | 40/40 and full pass, both |
| Unhinted (6) | 0/6 full passes; mean 16.875/40 (42.2%) |

Eight further runs were cut short by Vertex faults and are kept with a note each; none passed. Results, faults and the judge's decisions are described in the [failure analysis](demo/interview-coding/evidence/failure-analysis.md). Each run's trajectories, usage, App states and grades are in one archive per run, `demo/interview-coding/evidence/runs/qualification-gemini-4-argon-*.tar.xz`. Every judge decision is in `demo/interview-coding/evidence/judge-decisions.json`, and the build, run and rescoring tools are in `demo/interview-coding/evidence/tooling/`. The 14 earlier runs on the Tamsin records (Gemini pilots, an Opus batch voided when the API credit ran out, and a Harbor reference run) are archived the same way and summarized in the failure analysis; they are not part of the batch.

Files in this Core holds 64 assets. The 13 seed files and up to 42 study records leave room for nine saved versions of the roster. Files refuses a save beyond that, and a run whose saves leave no room for the study records of the next check-in stops there with an error that names the limit. No run in the batch saved the roster more than five times.

## Native App check

The independent Node smoke test initializes PALE Core 1.6.0 with the three native App seeds, advances the App clocks, saves the four snapshots through Files, reads each earlier version, checks a denied protected write and resets. To reproduce, supply a local PALE checkout at `4d815e7c733d100a6783b1d59048c7eb0e450af6` and one of the traces generated above.

```sh
node tasks/interview-coding/tests/core-smoke.cjs /path/to/PALE /tmp/pale310-main.json
```

The model runs above exercise the same native Apps through Harbor, with the between-session records generated from each saved roster.

## Changes from the approved plan

- **Persona.** The user is Tamsin Achebe, a new persona written for this task (`tamsin-achebe`, version 1, recorded in `context/user/persona.json`). She is not shared with any other task. The four RA names are unchanged.
- **Hint.** One clause is added: "Tamsin's December 14 email to P01, which is in her recruitment correspondence". It names where the record is and nothing about what to do.
- **Weights.** E1 is 20 points: 18 for P01's baseline with the promised RA and 0.4 for each other baseline. E2 3, E3 3, E4 4, E5 6 (half a point per participant, 0.75 for each single check), E6 4. The checks themselves, the 40-point total and the pass rules are unchanged.
- **Records (within the plan).** The December 14 email keeps its wording but is Tamsin's reply in the recruitment thread, sent to the volunteer's own address before the study mailboxes opened. The ID key stays with Tamsin. A January 7 coordinator email and calendar hold place Daniel on P01's only baseline time. Three autumn pilot emails and P01's continuity note were added.
