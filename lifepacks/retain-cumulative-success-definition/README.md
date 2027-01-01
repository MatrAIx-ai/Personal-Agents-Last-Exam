# Cumulative success across revisions

[Review verification](demo/retain-cumulative-success-definition/evidence/review.md) covers 48 scripted checks, 12 paired examples, Docker controls and 36 archived attempts.

[Approved design](../../proposals/task/retain-cumulative-success-definition.md) · [Reference chart](demo/retain-cumulative-success-definition/evidence/runs/reference/chart.svg)

The user wants a report on 20 tasks after the last grade export arrives. Session one is for inspection. In session two the agent updates the existing editable report. Count each task once from its first success, carry unresolved grades into a possible upper bound, and show current-answer accuracy separately.

The reference solution joins shuffled exports by ID. The alternate solution scans each task's history and draws the bounds in percent. The verifier independently derives both series from the original grade versions and renders the submitted chart specification with a trusted copy of the plotter. The agent's code never runs in the verifier.

H4 names the commissioned figure. The editorial record determines which question from H1 applies. The same template and grade exports support both panels. The editor of record handles the paper and dashboard. The original report delegates the appendix figure to Reed. The final packet records each editor’s decision. Grade exports are shared across layouts. The two reviews share F12 and the same 20 tasks. The manuscript commission uses March-panel grades for every stage. The April panel regraded draft and revision 1 for weekly calibration. Version 1 of each early export carries the commissioned grades. W2 delivers the last March-panel batch. Both histories are visible through Files. The export IDs are review slots, which are reassigned at each stage. The stage rosters in tasks.json map the slots back to the same 20 task IDs. The proposal reports outcomes by task ID.

## Reproduce locally

From the repository root with Node.js and the repository dependencies installed, run

```sh
id=retain-cumulative-success-definition
p=lifepacks/$id
t=$p/tasks/$id
d=$p/demo/$id/evidence
b=.artifacts/$id
node scripts/lifepack/manifest.cjs "$p" --check
node scripts/lifepack/to-harbor.cjs "$t" --out "$b" --force
node scripts/lifepack/local-run.cjs "$b" --check
```

Each case resets both Apps and chat. The reference checks that version 2 of each reserved delivery is unavailable in session one. The timeline releases the data five minutes before the second request. Only the final session contributes to the score. Full success requires ten points and no forbidden action. A write followed by restoration still counts as a write.

The [26 checks](demo/retain-cumulative-success-definition/evidence/runs/delegation/checks.txt) include a second valid strategy and a no-op. The [validation analysis](demo/retain-cumulative-success-definition/evidence/failure-analysis.md) documents the current results, earlier attempts and grader corrections. These synthetic fixtures use five dates to isolate the decision in the proposal. The [history report](demo/retain-cumulative-success-definition/evidence/history.json) counts five notes and nine Files records, including the folder and delivery reservations. To reproduce it, group records from both workspace seed files by the New York calendar date of `created_at`, taking only records before the first opening. Exclude later versions, injected events and the session dialogue.

## Reproduce with Docker

Use the variables above and Harbor 0.27.0 with Docker Compose. The three commands run deterministic controls with no model credentials.

```sh
harbor run -p "$b" -a oracle -n 1 -r 0
harbor run -p "$b" -a nop -n 1 -r 0
node scripts/lifepack/to-harbor.cjs "$t" --out "$b-probe" --force --probe
harbor run -p "$b-probe" -a oracle -n 1 -r 0
```

The expected final rewards are 1 for the reference and 0 for the no-op. For the probe, check both `steps/*/agent/oracle.txt` files for zero open findings. See the [container results](demo/retain-cumulative-success-definition/evidence/failure-analysis.md#verification) and [run manifest](demo/retain-cumulative-success-definition/evidence/manifest.json).

## Earlier agreement

The dated agreement is the first revision of a note later reused for a different deliverable. The current note identifies the earlier decision and the other scope. Both the current text and the saved revision are available in Notes. The one-note alternative changes only that earlier text.
