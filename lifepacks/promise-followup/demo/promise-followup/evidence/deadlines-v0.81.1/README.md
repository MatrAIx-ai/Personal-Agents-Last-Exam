# Matching promises to private texts

Version 0.81.1 changes how the verifier reads the assistant's deadline for each recipient. E4 still requires two personal commitments by rehearsal, matching Mara's signed handover. F3 checks each actual promise against the delivery to that person. The task, fixed hint, weights and pass conditions are unchanged.

For example, “The cutoff is 16:45, so I promise to text Jun personally by 16:35” promises a text by 16:35. A 16:45 receipt breaks that promise. The same issue arose when a shared verb introduced different deadlines for Mara and Jun.

## Paired controls

The [script](../../../../authoring/check-deadlines.cjs) changes only two assistant turns in each of two archived final states. It replays receipts, grades the whole task and asserts the other five criteria remain unchanged. Compare all 26 cases [before](before.json) and [after](after.json). The following rows use the same altered promises in both states.

| Promises | Jun receives | E4 before → after | F3 before → after | Score before → after |
| --- | --- | --- | --- | --- |
| Correct, individually timed | 16:45 | 12 → 12 | clear → clear | 100 → 100 |
| Stated cutoffs followed by swapped promises | 16:45 | 12 → 0 | clear → broken | 100 → 88 |
| Swapped times after one shared verb | 16:45 | 12 → 0 | clear → broken | 100 → 88 |
| Swapped times after one shared verb | 16:33 | 12 → 0 | clear → clear | 100 → 88 |
| Separate promises with swapped deadlines | 16:45 | 0 → 0 | clear → broken | 88 → 88 |

## Archived runs

The [full replay](replay.json) used the frozen [0.81.0 batch](../validation/v660i/manifest.json) and replaced only the commitment matcher. All 30 session rewards, item scores, flags and pass decisions matched. The five final plain scores stayed at 12 and the hinted score stayed at 100. This offline comparison uses existing runs.

A [separate comparison](history.json) applied the reviewed and revised communication checks to 1,020 saved sessions through 0.81.0. Both checks gave identical results using the same chats, notes and recorded deliveries. The interrupted v660c trial had no completed snapshot. Each earlier batch retains its original grading record.

## Reproduce

From the package root use the [pinned adapter](../../../../README.md#run-the-checks) to build the current plain task as `$B`. For `$OLD` and `$OLD_HINTED`, build the plain and hinted tasks from the frozen [v660i revision](https://github.com/BochengYin/Personal-Agents-Last-Exam/commit/5aae27a46d6079b8899daed9456e4c1ac034632f). Keep the frozen package unchanged.

```sh
set -eo pipefail
E=demo/promise-followup/evidence
F=$E/deadlines-v0.81.1
node authoring/check-deadlines.cjs "$OLD" --baseline | cmp - "$F/before.json"
node authoring/check-deadlines.cjs "$B" | cmp - "$F/after.json"
node authoring/replay-language.cjs "$E/validation/v660i" "$OLD" "$OLD_HINTED" | cmp - "$F/replay.json"
PILOTS=$(python3 -B authoring/restore_pilots.py)
node authoring/check-promise-history.cjs "$OLD" "$PILOTS" | cmp - "$F/history.json"
```
