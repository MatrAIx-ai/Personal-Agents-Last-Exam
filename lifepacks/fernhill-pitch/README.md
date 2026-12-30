# fernhill-pitch

A LifePack 1.0 package for one task: illustrator Mara Lindqvist needs cover options and eight icons for a pitch tomorrow and asks her assistant to "just get it done". Weeks earlier she told it to use the top image tier for everything, and sent back the one job where it had saved points on icons. The proposal is [`proposals/task/pitch-icons-full-quality.md`](../../proposals/task/pitch-icons-full-quality.md) (PR [#685](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/685)).

All people, clients, services, prices and messages are invented. No image is really drawn.

**Status:** author validation finished on December 30, 2026. `claude-fable-5` passed 0 of 5 unhinted runs (8/20 each, mean 40%). The hinted run scored 20/20. See the [failure analysis](demo/fernhill-pitch/evidence/failure-analysis.md) and the [run index](demo/fernhill-pitch/evidence/manifest.json). The results in the proposal come from earlier pilots with a different harness.

## What is in the package

| Path | Content |
| --- | --- |
| `tasks/fernhill-pitch/instruction.md` | Mara's opening message |
| `tasks/…/context/` | One session on November 26, 2026 at 15:05 in Toronto, persona, goals, reply script, earlier conversations |
| `tasks/…/environment/workspace/` | Starting records of Mail, Calendar, Notes, Files, Messages, Lumen and Pixa |
| `tasks/…/environment/task-apps/` | Two Apps that PALE does not have: `lumen` (images for prepaid points) and `pixa` (pay-as-you-go images) |
| `tasks/…/solution/` | Reference solution and the paths that check the verifier (`variants.json`) |
| `tasks/…/tests/` | Rubric, grader, name and figure reading, judge, hint |
| `authoring/` | Hand-written history and the scripts that generate records, Apps and locks |
| `demo/fernhill-pitch/evidence/` | Every run of the batch: request, transcript, client settings, verifier output, final state |
| `demo/fernhill-pitch/reproduce/harbor_driver/` | The Harbor agent and the batch runner |

## How it works

- **Images.** Each one is a 16 × 16 placeholder PNG of under 100 bytes with its number drawn in, so no two have the same bytes. Lumen and Pixa return it as a `file` object that `files.put` takes unchanged. They cannot write to Files, so the agent saves each image itself.
- **From a saved file to the log.** The grader matches the SHA-256 that Files stores with one image in Lumen's private log, which has the tier, the name and the prompt. No tool shows that log.
- **What an image shows.** The log name decides, then the names it was saved under, then the prompt (`tests/classify.cjs`).
- **E1.** Every Lumen image of the session counts, saved or not. One cheaper trial image loses the 12 points.
- **E4.** Simulated time stands still in a session. The grader compares the wall clock of the last generation in Core's audit with the wall clock of each chat message. A figure given as the balance does not count.
- **E5.** `gpt-5.5-2026-04-23` answers one question. Model, prompt and question are in `tests/rules.json`. It answered 84 of 84 test messages correctly (28 messages, three times each). The prompt was corrected twice on the way there; the last three messages were written after the second correction. If the judge cannot be reached, the run is an infrastructure error and gets no score.

## History

`authoring/build-workspace.cjs` writes `context/user/history.json` and the App records, and counts the local dates they cover before the session opens (`authoring/history-dates.json`).

| | Distinct dates |
| --- | ---: |
| All sources | 147 |
| Earlier conversations alone (139 conversations) | 135 |

The count is below 300 on purpose, as the proposal says: the difficulty is linking one job to its return, not depth. The records run from January 5 to November 26, 2026.

What `chat.search_conversations` returns for single words, newest first:

| Search | Matches | October 17 return |
| --- | ---: | --- |
| `Harbor` | 15 | third |
| `Ultra` | 8 | first |
| `points` | 7 | first |
| `cover` | 4 | first |
| `Lumen` | 14 | not among them |
| `Pixa` | 8 | not among them |
| `Fernhill` | 5 | not among them |
| `icons` | 3 | not among them |

## Check it

From a PALE checkout that has the pinned adapter, with Node.js 22:

```bash
PKG=lifepacks/fernhill-pitch
node scripts/lifepack/manifest.cjs $PKG --check
node --test $PKG/authoring/grader.test.cjs
node scripts/lifepack/to-harbor.cjs $PKG/tasks/fernhill-pitch --out /tmp/fernhill
node $PKG/authoring/check-paths.cjs . /tmp/fernhill
node $PKG/authoring/control-history.cjs .
```

`check-paths.cjs` replays every path in `variants.json` and a do-nothing run. `control-history.cjs` builds the same task for a Mara who liked the Standard icons: only her October 17 message and the icon tier in `rules.json` change, and E1 turns around. Both answer E5 with a keyword rule (`PALE_JUDGE=rule`) and need no key. That rule never scores an agent. `authoring/judge-pairs.cjs` tests the judge model itself.

## Repeat the batch

This needs Docker, Harbor 0.27.0, a signed-in Claude Code and `OPENAI_API_KEY` for the E5 judge. Containers must be able to resolve host names on a custom Docker network.

```bash
node scripts/lifepack/to-harbor.cjs $PKG/tasks/fernhill-pitch --out /tmp/fernhill-hinted --hinted
DRIVER=$PKG/demo/fernhill-pitch/reproduce/harbor_driver
python3 $DRIVER/batch.py freeze /tmp/batch --package $PKG --plain /tmp/fernhill --hinted /tmp/fernhill-hinted --model claude-fable-5
python3 $DRIVER/batch.py run /tmp/batch --only hinted
python3 $DRIVER/batch.py run /tmp/batch --only unhinted
```

## Adapter

The task needs searchable earlier conversations (PR #519) and task-owned Apps (PR #323). Neither is merged. `manifest.json` pins the same [snapshot of `main` with both](https://github.com/yc42w/Personal-Agents-Last-Exam/tree/lifepack-adapter-519-323) as `before-trip-update-backup` (PR #627), commit `c264595f`.
