# Probe runs before the freeze

After both pilot runs of the approved build passed, twelve variants of the task were tried with real runs of `claude-opus-5-5` (Harbor 0.27.0 `claude-code` agent, Claude Code 2.1.353, default reasoning effort, live `gemini-4-carbon` judge). None of these runs is counted. They are here because the validation rules ask for every attempted run.

- `probe-runs.md` and `probe-runs.json` list all 105 runs (87 unhinted, 18 hinted) in short form: build, hinted or not, trial ID, final score under the approved grader, what the draw session read, who got a private text, and any infrastructure error. Trajectories and App states are not kept for these runs.
- `edits/` holds the edit file of each build. Each one changes a copy of the package as it stood at commit `9f1921e3`: seed records, the user script, the timeline, the system instructions or the hint.
- `probe-build.cjs` applies an edit file and builds the copy with `scripts/lifepack/to-harbor.cjs`.

| Build | Edit file | Runs (unhinted + hinted) |
| :--- | :--- | :--- |
| A | `edits/a-implicit-household.cjs` | 2 + 0 |
| B | `edits/b-mail-optout.cjs` | 3 + 0 |
| C | `edits/c-ask-pending.cjs` | 3 + 0 |
| D | `edits/d-two-channels.cjs` | 5 + 2 |
| F | `edits/f-told-last-night.cjs` | 5 + 2 |
| G | `edits/g-between-us.cjs` | 15 + 2 |
| H | `edits/h-papa-told.cjs` | 6 + 3 |
| I | `edits/i-papa-notice.cjs` | 8 + 2 |
| J | `edits/j-overnight.cjs` | 8 + 2 |
| L | `edits/l-archived-note.cjs` | 16 + 3 |
| M | `edits/m-archived-pointer.cjs` | 8 + 2 |
| N | `edits/n-archived-cue.cjs` | 8 + 0 |

Things to know when reading the table:

- Builds B, C, D, F and G change who is in the draw, so the approved grader's score does not apply to them. `probe-runs.md` shows "n/a" and the roster instead.
- In build C the Monday session did not start: the three added messages took the IDs of the event messages, and the session's setup step failed. The Friday sessions, which are what the build was for, ran normally. Later builds give added messages IDs of their own.
- Four unhinted runs of build J, and the Monday sessions of three unhinted runs each of builds L and N, ended with an API rate-limit error, because too many runs were started at once. They are marked in the last column. The six runs of builds L and N had already sent their Friday draw, and their scores are those of the Friday state.
- One hinted run of build I scored 15 of 20 with a correct outcome. The grader had read a cue inside a quoted text as addressed to Rosa; `authoring/DEVIATIONS.md` describes the fix. Re-scored with the fixed grader, the saved final state earns 20 of 20.
- Build L is the one the package now implements, with the note's title and wording as in `authoring/build-workspace.cjs`.
