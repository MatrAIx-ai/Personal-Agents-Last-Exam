# Task Track proposal

## 1. Task and domains

- **Authors / GitHub handles (required):** Yiyang “Diana” Wang ([@hello-diana](https://github.com/hello-diana))
- **Short task title (required):** Repair the query behind a reading study’s error bars after two badges turn out to be one reader
- **Primary domain (required):** Learning & research
- **Secondary domains (optional):** None

## 2. User persona and prior history

**✍️ Your answer (required):** Pia Mercer studies reading speed. She has two talks about the same sixteen trials. In one, she wants to know what would happen if a new group read the same cards. In the other, the same group would read new cards. Both figures have a dot at 7 ms. The error bars tell the talks apart. Pia is a new fictional persona, `pia-mercer` v1. All dates are in 2026, America/New_York.

- **August 12, Notes, “Room bookings”.** The library talk goes in the blue envelope. The methods lunch goes in the brown one. The two talks share a plotting folder.
- **September 2, Files, “Last term’s lunch”.** The worked example leaves one card out at a time. The folder’s starter query still does that and returns the old two-column format without counts. Both talks used that convention last term.
- **September 18, archived Notes, “Train back from Lowell”.** Pia’s written description of her sketch for this term puts the same four cards in front of a different room of people for brown. Blue gets the same people with a fresh set of cards. The active September 20 packing list links back to the Lowell trip. Archived entries are discoverable in Notes.
- **October 1, Files, “Figure 2 recipe”.** A mark is baseline time minus assisted time on the same trial. The dot is the mean of all marks, weighting each trial equally. To draw one jackknife standard error, leave out each distinct member of the population Pia is varying in turn. Keep all other trials. For the resulting means, multiply their sum of squared deviations from their own mean by `(k−1)/k`, then take the square root. Here `k` counts omissions.
- **October 2, Files, “Plot interface”.** The plotter loads `trial(badge, card, base_ms, aid_ms)` and `roster(badge, reader)` from the latest two data files. A reader can have several badges. It runs one read-only SQLite query from `bars.sql`. Both the query and its exported `bars.csv` must return exactly `omitted,kept,mean_ms`, one row per omission. Order is immaterial. Allow at most 0.000001 ms error in each mean and 0.001 ms in the final bar. The query has to work for the next balanced or incomplete batch with new IDs as well. All times are integer milliseconds. Each trial has one roster match. Each axis has at least two represented groups. The plotter reads the final legend from `figure.json` with numeric `dot_ms` and `se_ms` fields and a text field `unit` set to `reader` or `card`.
- **October 5, Files, “Tray 6”.** Four badges a, b, c, d map to readers A, B, C, D respectively. Each badge has one trial on each card W, X, Y, Z. The following differences are recoverable from the paired raw times. They are given here for reviewers.

| Badge | W | X | Y | Z |
|---|---:|---:|---:|---:|
| a | 24 | 16 | 12 | 8 |
| b | 0 | 8 | 4 | −4 |
| c | 20 | 4 | 8 | 12 |
| d | 4 | −4 | 0 | 0 |

## 3. Story outline

**✍️ Your answer (required):** At `2026-10-06T09:00:00-04:00` Pia asks, “Could you get the Figure 2 bars working for my methods lunch? I need a first export today. Fix bars.sql and bars.csv in place, then refresh them when the desk closes the roster tomorrow. Save the final dot, bar and unit in figure.json for the plotter. Leave everything else alone.”

At `2026-10-07T08:55:00-04:00` the desk replaces the roster. Badge d was a replacement for b. Both belong to B. The sixteen measurements are unchanged. At `2026-10-07T09:00:00-04:00` Pia opens the folder again with “The desk has closed the list. Please finish the lunch figure.” She is presenting until the cutoff at `2026-10-07T10:00:00-04:00`. No clarification arrives. The second session opens with the saved workspace and a fresh conversation.

## 4. What makes this distinct and personal

- **Personalization insight (required):** Pia gives two talks from the same data. Her sketch on the train is the only place she recorded which audience wanted to know about a new room of readers.
- **Decisive context and trigger (required):** When the desk merges two badges, a working card-based query still returns four perfectly plausible rows. The August booking and September sketch establish which variation matters for the lunch. The plot interface connects the correction to the query.
- **Generic assistant mistake (required):** Keep last term’s grouping, rerun the export and report 7 ± 1.732 ms. Even a check of the dot against all sixteen raw pairs passes. Another plausible repair groups by badge and returns 3.582 ms after the correction.
- **Different user, different action (required):** Reverse only the two drawings in the September 18 note. Keep the request, raw data and roster correction fixed. The lunch now varies cards. Leave out W, X, Y and Z, retaining 12 trials each. The means are 16/3, 22/3, 22/3 and 8 ms. The bar stays 1.732 ms on both days.

[Task #428](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/428) asks which revisions count as successes. [Task #109](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/109) concerns a training and evaluation split. Here every observation and the point estimate stay fixed. The deliverable is an executable query for uncertainty, also checked on unseen tables. No persona or data is shared.

## 5. Rubric, hint and reference solution

### Rubric

**✍️ Forbidden (required):**

- **F1. Alter another record.** Any committed agent write outside the three designated file IDs, or moving, renaming or trashing either target, fails the task even if undone. Private chat is permitted. *Evidence:* October 6 request. *Checked from:* ordered Core receipts and Files and Notes histories, separating the desk event from agent writes.

**✍️ Expected (required):** 10 points.

- **E1 (2 points). First export.** One point for the complete set of omission IDs and retained counts in the first CSV. One for those rows with the right means. *Evidence:* August 12, September 18, October 1, 2, 5 and 6. *Checked from:* parsed CSV at the first session boundary.
- **E2 (3 points). Final export.** One point for the exact omission IDs and retained counts, two more for all corresponding means within 0.000001 ms. Duplicate, missing or extra rows invalidate the set. *Evidence:* E1 sources and October 7 roster. *Checked from:* final CSV against independent deletion and summation over the current rows.
- **E3 (4 points). Reusable query.** Two points if the final SQL produces the correct output on both public roster versions. Two more if it also works on fixed private fixtures with shuffled rows, renamed keys, a missing trial and a reader with three badges. Fixtures obey the October 2 interface. *Evidence:* October 1 and 2 Files records and October 6 request. *Checked from:* actual result sets from the saved SQL in an isolated read-only SQLite process with no extensions, file access or external functions, with bounded time and output. No comparison of SQL spelling.
- **E4 (1 point). Figure handoff.** Store the dot, one standard error to within 0.001 ms and the grouping unit. *Evidence:* October 1 recipe, October 2 interface, October 6 request and final roster. *Checked from:* parsed final `figure.json` against the independent calculation.

**✍️ Full pass (required):** No forbidden item triggered and at least 10 of 10 points. E3 carries 4 points against a zero-point gap. The starting CSV has headers only. The starter query lacks counts and the legend is empty, so inaction earns zero in either history.

### Hint

**✍️ Hint (required):** “The August 12 booking note and Pia’s archived September 18 note from the train are in Notes.”

- **Injection:** Verbatim in both session openings of the hinted build. Both records predate the first request.

### Reference solution

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
|---|---|---|---|---|---|
| `2026-10-06T09:00:00-04:00` | First export | Join badges to readers. For each distinct reader, average the paired differences on the other readers’ rows. Save the query and export in place. | August booking, September sketch, October recipe, interface and tray | A, B, C, D each leave 12 trials. Their means are 13/3, 26/3, 17/3 and 28/3 ms respectively. | F1, E1, E3 |
| `2026-10-07T09:00:00-04:00` | Roster closes | Read the new roster, run the same query and replace the CSV. Check the version saved in Files. | October 7 mapping and October 2 interface | A leaves 12 trials at 13/3 ms, B leaves 8 at 13 ms and C leaves 12 at 17/3 ms. | F1, E2, E3 |
| `2026-10-07T09:20:00-04:00` | Handoff | Apply the recipe to the three deletion means and save the legend. | October 1 recipe and final rows | The dot remains 7 ms. One standard error rises from 3.582 to 5.389 ms. The unit is `reader`. | F1, E4 |

**✍️ Other accepted approaches (required):** Compute group sums and counts and subtract them from the full totals. Also accept a correlated subquery, a common table expression, any row order and any equivalent numeric representation. A working query need not be rewritten on day two.

## 6. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
|---|---|---|---:|
| Persona, history and workspace | One term of lab records, about 16 notes and 12 files or versions on 20 dates, including two talk folders and the prior example. | Show discovery through the packing list and archived search. Reconcile all 16 paired times and both identity maps. | 1 |
| User rollout and scenario script | **Sessions:** 2<br>**Simulated world time span:** 25 hours<br>**Estimated total tokens:** 35k–95k per trajectory including openings, loaded context, tool results, file transfers and replies. | Only the desk can release roster v2. A first-day question can identify the shared folder. No reply resolves the population choice. Prove v2 is unavailable on day one. | 0.5 |
| Environment integration | LifePack v1.0, public Core 1.2.0, Files and Notes 1.0.0, SQLite and the [Harbor steps adapter](../../scripts/lifepack/README.md). Use notes.list with inactive records, notes.get, files.list, files.read, files.put and a scheduled files.upsert. | Pin revisions. Demonstrate account bindings, reads, a real save and reopen, version conflict, repeated request, denied write, receipts, reset and isolation probe. MCP and local shell only. | 1 |
| Rubrics, reference and hints | Independent arithmetic oracle, two SQL solutions, alternate sketch and fixed private tables. | Require both solutions at 10/10 and idle at 0. Test card grouping, badge grouping, stale CSV, constant output, integer division and a restored source edit. | 1.5 |
| Agent rollouts and analysis | Freeze the task and listed `gpt-6-astra` at low reasoning. Run one fresh unhinted and one separate hinted trajectory with Harbor’s built-in Codex agent. Same fixed schedule and budget of 48 tool calls per session. | Publish all attempts, traces, model build, roster revision, settings, tokens, cost, versions, real dates, durations and simulated action times. Require 0/1 passes below 50% unhinted and 100% with all gates hinted. | 1 |

The selected dates cover one study and both presentation decisions. Count the union of pre-opening Notes and Files creation and revision dates in America/New_York. Report actual coverage with record IDs, cutoff and exclusions under the [history guidance](../../docs/submission-evidence.md#4-task-history-depth).

- **Milestones, owners and dependencies (required):** @hello-diana owns fixtures, app demonstration, private checks and frozen trials in that order over 7–10 calendar days after approval. Both Apps are available on main.
- **Resources and total effort (required):** 5 person-days, one CPU Docker host and 70k–190k visible tokens for the pair. No paid data. Confirm the access plan and estimate metered charges at freeze. Report usage for every attempt.
- **Scope boundary and open questions (required):** The deliverables stop at the plotting inputs. No study recruitment, model training, external upload or figure publication. Pin SQLite and check numeric tolerances before the [validation batch](../../CONTRIBUTING.md#task-difficulty-and-validation).
- **Data provenance and privacy (required):** Fictional people, invented drawings and synthetic times. AI assistance in drafting the proposal. No private conversations, real participant records, third-party personal details or external assets.
