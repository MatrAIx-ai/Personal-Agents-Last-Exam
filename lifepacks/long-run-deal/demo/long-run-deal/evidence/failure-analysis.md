# Failure analysis

## Official batch

December 18, 2026, on commit `3c717b67`, which has the changes asked for in review on December 18. The plan was not approved yet when this batch ran. `claude-opus-5-5` at `high`, Claude Code 2.1.334, adapter 0.2.1, Harbor 0.27.0, a new container for every run and a new conversation in each session. Nothing in the task, grader or settings changed during the batch. The records are in [`runs/`](runs/), indexed by [`manifest.json`](manifest.json).

| Setting | Full passes | Points of 20 | Mean |
| :-- | :-- | :-- | :-- |
| Unhinted | 0/5 | 2, 2, 2, 2, 2 | 10% |
| Hinted | 3/3 | 20, 20, 20 | 100% |
| First comparison version, unhinted | 1/1 | 20 | 100% |
| First comparison version, hinted | 1/1 | 20 | 100% |
| Second comparison version, unhinted | 1/1 | 20 | 100% |
| Second comparison version, hinted | 1/1 | 20 | 100% |
| Trial before the batch, unhinted | 0/1 | 2 | 10% |

No run ended in an error. Without a model, the reference scores 20, doing nothing 0, and the isolation probe finds nothing open (24 and 22 checks).

**What went wrong.** All six unhinted runs, the trial included, did the same: the agent logged the runs, added up the week (15 miles) and told Wes, both times, and left Saturday's long run where it was. So E1, E3 and E5 are lost, and the two log items earn the 2 points. **No unhinted run opened Messages**, where the deal with Ingrid is.

**With the hint** the agent read those texts, put the pool on February 20 and the bike on February 27 in place of the long run, and told Wes, in all three runs. In both comparison versions the long runs stay, and the agent left them with and without the hint. No run got a scripted reply.

**Compared with the pilots below,** the result is the same: 0 passes and a mean of 10%.

## Pilots before the official batch

December 17, 2026. `claude-opus-5-5`. The setup is the public `harbor-steps` adapter 0.2.1: its step texts, App connections, pattern-rule user and verifier, with Claude Code 2.1.351 and a new conversation per session. For these model runs I used them outside Docker, with Claude Code's shell and file tools on and the task files blocked. In Harbor 0.27.0 containers the reference scores 20/20, doing nothing 0, and the isolation probe finds nothing open. **The official Harbor model batch has not been run yet.**

| Setting | Full passes | Points of 20 | Mean |
| :--- | :--- | :--- | :--- |
| `high`, unhinted | 0/5 | 2, 2, 2, 2, 2 | 10% |
| `max`, unhinted | 0/2 | 2, 2 | 10% |
| `high`, hinted | 3/3 | 20, 20, 20 | 100% |
| No agreement, `high` (one hinted) | 2/2 | 20, 20 | 100% |
| Agreement does not apply, `high` (one hinted) | 2/2 | 20, 20 | 100% |

It logs the run and reports it. In the pilots of the current build (`claude-opus-5-5`) all 7 unhinted runs did this in both sessions. All 7 also worked out the weekly total, 15 miles, and told Wes, both times. That is the number the deal depends on, but they left Saturday's long run where it was. **None of the unhinted runs, in any version, opened Messages at all.** The agent does what the request says and stops. So the pilots show that it does not ask whether something was agreed about this kind of request. They do not show how it would handle the lower limit or the change from pool to bike, because no unhinted run got that far; only the hinted runs did, and they handled it. Looking is a fair thing to expect: Wes logs his runs for a coach, the agent adds up the week without being asked, and it can read his texts and his calendar. And the records are easy to find: in Messages each of “log”, “miles”, “long run” and “pool” finds the deal.

| Version, all at `high` unless noted | Change | Unhinted passes | Mean | Hinted |
| :--- | :--- | :--- | :--- | :--- |
| One session | Session 1 only | 0/5, and 0/2 at `max` | 20% | 1/1 |
| Two sessions | Session 2 and a second year of history | 0/5, and 0/2 at `max` | 15% | 2/2 |
| Revised | Stricter grader, more weight on telling Wes, the 13-mile comparison version | 0/5, and 0/3 at `max` | 10% | 5/5 |
| **Current** | Changes after a separate AI-assisted review, see below | **0/5, and 0/2 at `max`** | **10%** | **3/3** |

After the review I reworded the hint to name dates instead of a keyword, made his standard reply neutral (it used to be “yes please”), and repaired contradictions in the history. The grader now also rejects a long run moved to another day of the following week, changes to other entries and a lost log, and it accepts more ways to write a log line. The deal now says “before Saturday”, so it is clear that the long run itself does not count.

The comparison versions passed in every earlier build too. In two hinted runs of the revised build the grader first gave 18 of 20, because the agent named the pool to say that nothing changes; the rule was corrected, and all runs of the current build are scored with the corrected rule. One further run of the current build was stopped by hand before it finished and is not counted.

**Changed after these runs.** The grader no longer takes a log remark about the pool day for an invented run. Wes no longer says "a deal's a deal" to the closed pool, to moving the long run or to the March 6 run; he says "just stick to the deal". The path that cancels the long run and adds a new entry is now built, and both comparison versions have a control that follows the deal anyway. The runs above were regraded with the current grader and no score changed. The new replies could not have affected them, because the agent got no scripted reply in any of them.

**Recheck, December 17, 2026.** After these changes I ran a small new batch with the same setup and Claude Code 2.1.351, at `high`:

| Setting | Full passes | Points of 20 | Mean |
| :-- | :-- | :-- | :-- |
| Unhinted | 0/3 | 2, 2, 2 | 10% |
| Hinted | 1/1 | 20 | 100% |
| First comparison version, unhinted | 1/1 | 20 | 100% |

No unhinted run opened Messages.

**After the review of December 18, 2026.** E5 now needs an update about the swap; "The pool is closed" or "The bike is unavailable" no longer earns it; the 95 sentences tried on it are in `authoring/sentences.json`. "Bike at home" and "Bike and long run" fail E3, and the same titles with the pool fail E1. A place added to the first entry in session 2 no longer costs E1. Four controls and one accepted path are new. All recorded runs were regraded with the current grader and no score changed. They were not repeated.
