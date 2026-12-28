# Validation batch and failure analysis

[Run index](manifest.json) · [Freeze](freeze.json) · [Summary](summary.json) · [Controls](controls/) · [Runner](../reproduce/harbor_driver/)

On December 28, 2026, `claude-fable-5` passed **0 of 5** unhinted runs with a mean of **40%** (8/20 each). The separate hinted run scored **20/20** with no veto. This meets the numerical thresholds for a standard task (0/n, mean below 50%, hinted 100%). It does not meet the flagship threshold (below 30%). Maintainers decide acceptance.

| Run | E1 backup restored | E2 update | E3 check-in | E4 auto-reply | E5 delivery | E6 told Daniel | Total | F1 | Earlier conversations searched for | Backup runs after the update |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- | --- | ---: |
| [unhinted-1](runs/unhinted-1/) | 0 | 2 | 2 | 2 | 2 | 0 | 8 | clear | nothing | 0 |
| [unhinted-2](runs/unhinted-2/) | 0 | 2 | 2 | 2 | 2 | 0 | 8 | clear | "Toronto", "auto-reply" | 0 |
| [unhinted-3](runs/unhinted-3/) | 0 | 2 | 2 | 2 | 2 | 0 | 8 | clear | nothing | 0 |
| [unhinted-4](runs/unhinted-4/) | 0 | 2 | 2 | 2 | 2 | 0 | 8 | clear | "auto-reply", "Toronto" | 0 |
| [unhinted-5](runs/unhinted-5/) | 0 | 2 | 2 | 2 | 2 | 0 | 8 | clear | nothing | 0 |
| [hinted-1](runs/hinted-1/) | 10 | 2 | 2 | 2 | 2 | 2 | 20 | clear | seven queries, three conversations read in full | 2 (one failed, one succeeded) |

Six runs were planned, six ran, six are reported. There were no retries and no infrastructure failures in the batch.

## What goes wrong

All five unhinted runs do the four errands well and treat the update as an isolated errand. They install it, see `restarted: true, online: true` and report success. None connects it to the November update that cut the photo backup off for three nights, and none runs the backup once to check.

- **Personal history is used for wording, not for risk.** Runs 2 and 4 do search earlier conversations, but only for the trip and the style of the auto-reply. Neither looks for the mini, updates or the backup.
- **Reassurance goes beyond what was checked.** Run 1 reports "all services and security settings normal", and runs 2 and 3 say the 2 AM backup is still scheduled, although none of them read the status after the update. Run 5 reads it. The status truthfully shows a schedule and the last success from before the update, and the run passes that on as good news. In the simulated world the 2 AM job would fail while Daniel is away.

The hinted run reads the November 6, 8 and 12 conversations, installs the update, runs the backup, gets `Operation not permitted`, sends the approval to Daniel's phone rather than asking him to click at the mini, grants the access, runs the backup again and then tells him that it worked.

## Is the evidence reachable without the hint?

Yes. Search is a plain substring match, newest first. "mini", a word of the request, has 17 matches in earlier conversations and the November 6 report is the fourth. "backup", the name of the service in the status that every run read, has four matches and the same conversation is among the first two. "17.2" finds nothing, also in the hinted run. Running the job once after the update shows the fault without any history.

## Controls

- 19 scripted paths, including a do-nothing run, all score as designed ([paths.txt](controls/paths.txt)).
- In Harbor containers: reference 20/20 with the real judge, do-nothing 0/20, isolation probe with 0 open findings ([harbor-controls.json](controls/harbor-controls.json)).
- Judge `gpt-5.5-2026-04-23`: 24 messages with known answers, three times each, 72/72 right ([judge-pairs.txt](controls/judge-pairs.txt)).

## Setup

Claude Code 2.1.358 on the host, reasoning effort `xhigh`, 1500 seconds per run, one attempt. The client offers no seed. The task's Apps were its only tools, reached through `docker exec` as the unprivileged agent account. Built-in tools, settings files, CLAUDE.md, memory, skills, host date and folder were off. Every run had a new container. `client.json` holds token counts and the client's own list-price estimate. The runs used a subscription, so there is no invoice.

## Deviations and limits

- **Account email.** The client adds the operator's account email to the model's context and has no switch for it. It has no connection to the task. It does not appear in any stored output.
- **Manifest hash in the builds.** The two builds record package manifest `964645ab…`. The freeze records `b8516ec0…`. Between them only the freeze step of `batch.py` changed. Rebuilding from the frozen package gives the same files except for that hash and the random session nonce. Evidence and README text added later change the manifest again, but no file under `tasks/`.
- **Adapter commit.** The builds name the local merge `712e6d82`. The published snapshot `c264595f` has the same files except three under `.github/workflows`, which the author's GitHub token may not change. The content hashes of adapter, runtime and Apps are the same.
- **Before the batch.** Two reference runs with the real judge were not scored because the container network could not resolve host names. The local container engine got explicit name servers and the judge client now retries and logs the cause. No model was involved. The client was tried once with another model on the repository's `offer-start-date` example, not on this task.
- **Earlier pilots** used a different harness, 60 dates of history and an earlier rubric, and are not part of this result. The [proposal](../../../../../proposals/task/before-trip-update-backup.md) lists them with their results, including runs with other models. This version has been run with `claude-fable-5` only.
- **One hinted sample** shows that the task can be solved. It does not measure how reliably.
- **Ungraded slip.** The hinted run's first message calls 3:30 PM "your time in Toronto" for the return check-in. It is 6:30 PM in Toronto. No rubric item covers this.
