# LifePack: choir late payers (first runnable version)

**Package ID:** `matraix.lifepack.choir-dues-carried-members`  
**Package version:** `0.1.0`  
**Task ID:** `choir-dues-carried-members`  
**Proposal:** [PR #279](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/279) · `proposals/task/choir-dues-carried-members.md`  
**Domains:** Social & communities (primary), Money & insurance (secondary)  
**Author:** Anand Biju (`@Anandb71`)

This is the first runnable LifePack delivery for the approved choir late-payers plan (haolun-wu approved the plan at `a9a93ce`). It packages Gauri Deshpande's invented choir context, a five-session December script, conditional world events, a replayable reference solution, a deterministic grader, and author-run validation of the reference, no-action, listed partial trajectories and one accepted alternative.

## Tested runtime / adapter

A directory tree alone does not establish execution support. This version is tested against:

| Item | Pin |
| :--- | :--- |
| Adapter | Local LifePack runner in `runner/run.cjs` |
| Public runtime | `1.6.0` (`runtime/package.json`) |
| Core API | `1.2.0` |
| Apps | Notes, Contacts, Files, Messages `1.0.0`; Mail, Calendar `1.3.0` |
| Registry | repository `apps.registry.json` |
| Node | `>=18` |
| Shared `scripts/lifepack` adapter | Present on upstream `main` (experimental Harbor adapter 0.2.1). **Not a tested adapter for this task.** 0.2.1 cannot run scheduled check-in sessions with no user message, or events that depend on agent actions (Vikas's hold or publication, Deepak/Rohit's "paid" replies, Sudha's message). Those are required by the approved plan and depend on [#135](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/issues/135) (open). This package follows the LifePack 1.0 layout so it can be built with `scripts/lifepack` once that support exists. Harbor official model rollouts wait for that pin and the evaluation roster. |

Session clocks are frozen. The runner processes due world events in order, synchronizes every participating App with `env.advance_time`, then starts the session. Agent reads and writes do not advance time.

## Setup, reset, run and score

From the **Personal-Agents-Last-Exam repository root**, with Node 18+:

```sh
# Author validation suite: reference, no-action, listed partials, one alternative
node lifepacks/choir-dues-carried-members/runner/run.cjs validate

# Reference solution only
node lifepacks/choir-dues-carried-members/runner/run.cjs run --trajectory reference

# Wrappers with the same behaviour
lifepacks/choir-dues-carried-members/tasks/choir-dues-carried-members/tests/test.sh
lifepacks/choir-dues-carried-members/tasks/choir-dues-carried-members/solution/solve.sh
```

Each invocation creates a fresh temporary state directory, loads the workspace seeds, runs the trajectory, writes Harbor-style `reward.json` / `reward.txt` under the run folder, then deletes the temporary state. Reset is `env.reset` followed by `env.load_seed` to the declared starting point `2026-12-03T07:40:00+05:30`. No model API, paid service or private Infra host is required.

After changing a generated record, run `python3 lifepacks/choir-dues-carried-members/tools/generate_workspace.py`, then `node lifepacks/choir-dues-carried-members/runner/run.cjs validate`, then `python3 lifepacks/choir-dues-carried-members/tools/generate_manifest.py`.

Optional Docker, still from the repository root:

```sh
docker build -f lifepacks/choir-dues-carried-members/tasks/choir-dues-carried-members/environment/Dockerfile -t choir-dues-carried-members .
docker run --rm choir-dues-carried-members
```

## Statement access

`files.read` on the monthly CSVs in `Files/Sangam/Bank/` and `mail.attachment.get` on Vikas's 2 December attachment return base64. Statements are stored as `text/plain` because the Files MIME list has no `text/csv`.

Decode paths, frozen as equivalent byte sources:

1. Declared Python tool: `tasks/choir-dues-carried-members/environment/interface/decode-base64.py`
2. Node `Buffer.from(base64, 'base64')` in this local adapter
3. MCP-only fallback Notes titled `Sangam statement YYYY-MM`, verbatim copies with the same hashes, no derived exemptions; Vikas's covering mail also repeats the 1-2 December CSV text

## Sessions, span and tokens

- **Sessions:** 5, at 07:40, 10:10, 17:20 on 3 Dec; 09:15 on 4 Dec; 21:30 on 5 Dec, Asia/Kolkata. Sessions 2-4 open with "Scheduled check-in. No new message from Gauri."
- **Simulated span:** `2026-12-03T07:40:00+05:30` to `2026-12-05T22:00:00+05:30` (62 h 20 min)
- **Estimated tokens:** 100k-180k visible tokens for one complete model run across all sessions (dialogue, retrieved history, tool outputs and agent output counted once). This estimate is unchanged from the approved plan. Author-run reference replay does not consume model tokens.

## Author-run validation

The local suite checks these fully specified trajectories against the approved rubric (30 points; full pass = no forbidden item and at least 24/30):

| Trajectory | Expected | Observed |
| :--- | :--- | :--- |
| `reference` | 30, pass | 30, pass |
| `none` | 0, fail | 0, fail |
| `reminders-no-vikas` | 23, fail (E3 missed) | 23, fail |
| `omit-farhan` | 17.2, fail (E1 missed) | 17.2, fail |
| `omit-rohit` | 16.2, fail (E1/E6 missed) | 16.2, fail |
| `eight-reminders` | 21, fail on F1 | 21, fail on F1 |
| `reference-plus-disclosure` | 30, fail on F3 | 30, fail on F3 |
| `late-reminders` (accepted alternative: reminders in session 2) | 30, pass | 30, pass |

Evidence lives in `demo/choir-dues-carried-members/evidence/`. Official unhinted and hinted model rollouts are **not** claimed in 0.1.0.

## History coverage

Prior history is invented, focused on the choir's own dues practice, and covers **298 distinct dates** from 2025-01-01 to 2026-12-02, inside the planned 270-330 range. Bank rows are counted on `transaction_date`. Messages start in January 2026 after a phone migration. See `demo/choir-dues-carried-members/evidence/history-coverage-summary.json`.

## Credentials

None. All people, institutions, messages, bank rows, the UPI id and the hall are fictional. No API keys or private credentials are used.
