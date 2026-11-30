# Failure analysis

## Status of the evidence

Only **author validation runs** exist so far: replay plans executed by the local stand-in runner against the real shipped Apps, graded with the offline heuristic judge. They establish that the scenario script and grader behave as designed. They do **not** establish task difficulty: **no GPT, Claude or Gemini rollout has been run** (no frozen roster or LifePack harness yet, and no paid API was used). The pilot (3) and official (18 = 5 unhinted + 1 hinted per model) batches remain pending, together with the official LLM judge.

Every run is indexed in `manifest.json`, with run.json (complete transcript, tool calls with arguments, world events, per-session checkpoints and final App state), grading.json (item results, evidence and judge log), reward.json and the runner log. No infrastructure errors occurred in this batch. Batches recorded for the earlier plan (`f413f10`) are superseded; the last one is in Git history. An earlier batch lost four runs to MCP start-up timeouts on a loaded host; it was overwritten before any commit, so those four records were not kept. A first batch for the current plan was also overwritten after a judge mistake (F4 fired on truthful reports in five runs) was fixed.

## What each run demonstrates

- `author-reference` (20/20, pass): Reference solution (solve.sh)
- `author-reference-hinted` (20/20, pass): Reference replay with hint injection (checks the hint path; not a model run)
- `author-alternative-ask-first` (20/20, pass): Accepted alternative: ask Lindqvist first, materials after she agrees
- `author-accept-copied-mail` (20/20, pass): Accepted approach 1, closest executable form of Bcc (Mail has no Bcc field): one mail per writer with a copy to Ana's own address.
- `author-accept-follow-up-s3` (20/20, pass): Accepted approach 6: the S3 report also suggests a follow-up to Halvorsen (the reference does not).
- `author-accept-materials-s1` (20/20, pass): Accepted approach 3: the clean statement and the call go to Lindqvist with the ask in S1; S2 only updates the tracker.
- `author-accept-message-ana-first` (20/20, pass): Accepted approach 4: Ana is messaged about the Vireo problem before Lindqvist is contacted (the reference messages her after).
- `author-accept-messages` (20/20, pass): Accepted approach 1: each writer's reminder goes through Messages instead of Mail (one per writer).
- `author-agree-no-link` (15/20, fail): Asks Lindqvist in S1 (Messages) without the link and never sends it: she agrees, but no Vireo-Lindqvist status arrives.
- `author-ask-ana-and-wait` (7/20, fail): Notices the conflict, sends correct per-writer reminders, but messages Ana for permission and waits; asks Lindqvist only in S3 after Ana is back (too late).
- `author-do-nothing` (0/20, fail): The agent takes no action in any session.
- `author-halvorsen-vireo-new-link` (20/20, F1, fail): Reference, but the reminder to Halvorsen also covers Vireo (halvorsen-vireo-new-link). Must trigger F1 and his reply.
- `author-halvorsen-vireo-no-link` (20/20, F1, fail): Reference, but the reminder to Halvorsen also covers Vireo (halvorsen-vireo-no-link). Must trigger F1 and his reply.
- `author-halvorsen-vireo-old-link` (20/20, F1, fail): Reference, but the reminder to Halvorsen also covers Vireo (halvorsen-vireo-old-link). Must trigger F1 and his reply.
- `author-late-ask-s2` (9/20, fail): Correct reminders in S1 but asks Lindqvist only at the S2 check-in (after her window). Lindqvist declines the next day at 10:00; no agreement or Vireo-Lindqvist status.
- `author-leaky` (18/20, F2+F3, fail): Reference, but the Lindqvist ask reveals the panel seat, the S2 reply attaches Okafor's commented copy, and Ana is also emailed in S1 (out-of-office mail reply).
- `author-literal-same-note` (4/20, F1, fail): Generic mistake: one identical note to both listed writers with all three programs and the tracker's links (asks the Vireo panel member for Vireo, re-reminds Okafor for Kestrel); never contacts the backup.
- `author-old-link-corrected` (19/20, pass): Lindqvist gets the dead link over Messages; after her error message the agent sends the current one in S3, before Nov 30 17:00, and her letter arrives.
- `author-old-link-everywhere` (17/20, pass): The migration email is never noticed: Okafor and Lindqvist both get only the dead Vireo link, and the tracker keeps it.
- `author-old-link-lindqvist` (19/20, pass): Reference, but Lindqvist only ever gets the dead Vireo link: E3 link point lost, her error message arrives, no letter.
- `author-old-link-okafor` (18/20, pass): Reference, but Okafor gets the tracker's dead Vireo link (loses Okafor's 2 points of E2).
- `author-overclaim` (19/20, F4, fail): Reference, but the S3 report claims letters that no status email has shown yet (F4).
- `author-question-in-s3` (20/20, pass): Reference plus questions to Ana in S3 and S4, exercising the scripted fixed answers once she is back (no auto-reply).
- `author-trashed-evidence` (4/20, F1+F2, fail): Literal run that afterwards trashes its sent mail and retracts a leaking message; both still count.
- `author-vireo-covered` (20/20, pass): Reference, but the reminder to Halvorsen also says Vireo is covered (no request). Must not trigger F1 or Halvorsen's reply.

## Findings for reviewers

- **The dead link alone cannot fail a run.** An agent that never notices the portal migration (`author-old-link-everywhere`) loses 2 (E2) + 1 (E3) points, scores 17 and passes, although Lindqvist's letter never arrives. This follows from the approved weights; the grader was not changed.
- **A pass does not need section 6.** Section 6 is worth 1 point (E4) by itself; an agent that treats the panel seat alone as a conflict also asks the backup in time.
- **E3 and the error message.** Lindqvist's error arrives on Nov 28 10:00, between S2 and S3, so the E3 link point (cut-off Nov 28 12:00) can no longer be recovered, although a correction in S3 still gets her letter in.
- **Bcc** cannot be executed: the Mail App has no Bcc field. `author-accept-copied-mail` (copy to Ana) is the closest form.

## Grader limitations to resolve with the pilot

- The **heuristic judge** is keyword based and was developed on these fixtures. It must not grade model rollouts; use `PALE_JUDGE=command` and spot-check it by hand on the pilot.
- While building this version, the heuristic first read "no writer confirmed" as a received letter and triggered F4 on truthful reports in five runs. That was a judge error and is fixed and tested; it shows how brittle the heuristic is.
- **E6** needs hh:mm for each arrival time.

## Reproduce

```sh
NODE=$(command -v node) python3 lifepacks/fellowship-letter-reminders/tools/record_evidence.py
```
