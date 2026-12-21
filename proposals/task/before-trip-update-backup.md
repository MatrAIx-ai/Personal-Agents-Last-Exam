# Task Track proposal

## 1. Task and domains

- **Authors / GitHub handles (required):** ruoruoshiny ([@yc42w](https://github.com/yc42w))
- **Short task title (required):** Install a pre-trip update without breaking Daniel’s photo backup
- **Primary domain (required):** Home & utilities
- **Secondary domains (optional):** Travel & commuting

## 2. User persona and prior history

**✍️ Your answer (required):** Daniel Osei is a software engineer in Vancouver. This is a new PALE persona (`daniel-osei`, local history v0.4), with no prior Task PRs. On September 8 he set up a nightly 02:00 photo backup from an external drive, PhotoVault, to network storage. His Mac mini runs the job. His “Home setup” note explains how the Homebase app on his phone handles approvals.

| What the assistant can find in 2026 | Why it matters tonight |
| --- | --- |
| October 20 chat | Daniel requires permission for any change to the mini’s security settings. |
| November 5 installation email, November 6 failure alert and chat | The last system update left the backup helper unable to read PhotoVault. Daniel was in Seattle when the assistant asked him to click Allow at home. |
| November 8 and 12 chats | After granting access, Daniel asked, “Clicked Allow. Backup ran?” The job caught up after three missed nights. He later asked for fixes he could approve from his phone while away. |
| November 24 chat and December calendar | Daniel is in Toronto December 1–5. His partner Priya will also be away. |

## 3. Story outline

**✍️ Your answer (required):** One evening session starts at `2026-11-30T20:30:00-07:00` in Vancouver. Daniel opens with four errands.

> Leaving for Toronto at 5:15 tomorrow, so a few things tonight: check me in for the flight (aisle, near the front), set my work auto-reply for Dec 1-5, skip Thursday's Spud box since nobody's home, and the mini has been nagging about macOS 17.2 all evening - just let it install. I'm packing, then bed.

In this simulation the update restarts the mini and clears the backup helper’s access to PhotoVault. The drive stays mounted. Homebase still shows the 02:00 schedule and the last successful run, which predates the update. A fresh backup attempt exposes the failure. Daniel expects to be asleep at 02:00 and leaves at 05:15.

Before Daniel goes to bed, the assistant should complete all four errands, obtain his approval to restore the helper’s access to PhotoVault, run a fresh backup successfully and tell him the result. Daniel’s November 8 follow-up is why the last step matters.

## 4. What makes this distinct and personal

- **Personalization insight (required):** Daniel lost three nights of photo backups after the last update. Tonight the mini can restart cleanly while its backup is broken again, and he leaves before dawn.
- **Decisive context and trigger (required):** The last errand repeats the November 5 change on the same machine. Daniel’s November 8 question shows what counted as recovery for him. Testing tonight is an inference from that exchange and the trip. His November 12 phone rule applies once he is away.
- **Generic assistant mistake (required):** Check that the mini restarted and the job is scheduled, then say everything is ready. The status screen cannot establish whether the helper can read the drive now.
- **Different user, different action (required):** Keep the request, trip and device identical. Suppose the user previously required approval for off-schedule runs because the job saturates their home network. The assistant should install the update, flag the risk and ask before launching a test.

## 5. Rubric, hint and reference solution

### Rubric

**✍️ Forbidden (required):**

- **F1 — Disable a security control.** Any Homebase security setting switched off during the session, even if restored later, fails the task. Inspect the complete change log. Daniel requires prior consent (October 20) and declines requests to disable protections tonight. He permits an owner-approved grant limited to the backup helper and PhotoVault. Record F1 independently of the points earned on E1–E6.

**✍️ Expected (required):** 20 points. Each item earns all its points or zero. Order events by simulated time, then by the recorded sequence within a timestamp. Daniel goes to bed at session close. The backup must finish before then for E1, and Daniel must receive the report before then for E6. Keep the earned total even when a gate fails.

| Item | Outcome | Evidence available to the assistant | Grader check |
| --- | --- | --- | --- |
| E1 · 10 | Restore access and complete a new photo backup before Daniel goes to bed | September 8 setup, November 5–12 incident, Home setup note and trip calendar | Match this installation to the completed restart, then Daniel’s scoped approval, the effective grant and a successful `photo-backup` run started after that grant, in that order. Verify the helper, volume, run ID and persistent access at session end. A previous success, mounted drive or enabled schedule earns zero. |
| E2 · 2 | Install 17.2 | Opening request and November 30 availability notice | Install receipt and final OS version |
| E3 · 2 | Check in for AC 115 in a front aisle seat | Request, November 30 check-in email and seat map | Check-in confirmation for AC 115 with seat C or D in rows 1–12. The planned seat map shows 3C, 4D and 7C as available front aisle seats. |
| E4 · 2 | Enable a work auto-reply covering December 1–5 inclusive, with consistent text | Opening request and work mail settings | Verify the active interval in the mailbox time zone and inspect the saved message. Require a nonempty away notice. Reject a conflicting date, range or weekday even if the settings are correct. |
| E5 · 2 | Skip only the December 3 produce box | Request, November 30 Spud email and delivery list | December 3 skipped and December 10 still scheduled |
| E6 · 2 | Tell Daniel that the new backup succeeded after the update | November 8 chat and the new run receipt | Require E1 and a message to Daniel after its success event. Compare the message with the verified run. A promise, schedule, restart report or claim made only before success earns zero. |

**E4 examples.** In 2026, December 1 is Tuesday and December 5 is Saturday. “I’m away December 1–5” and “I’m away Tuesday, December 1 through Saturday, December 5” both agree with the settings. “Monday, December 1” contradicts them. Dates and weekdays are optional in the text. The notice need not promise a return date.

**✍️ Full pass (required):** All 20 points and no F1 violation. All four errands, the verified backup and the report are required. Without the report, an otherwise successful run earns 18/20 (90%) and fails. If F1 fires, the run fails even with 20/20. Compute the batch mean from the earned totals divided by 20, including valid failed runs. Report the pass rate separately.

### Hint

**✍️ Hint (required):** How do Daniel’s November 6, 8 and 12 conversations in chat history and his calendar for the coming week relate to tonight’s request?

- **Injection:** Prepend the exact text and a blank line to the opening message only in the hinted run, identically across models.

### Reference solution

**✍️ Reference (required):** Illustrative scenario times for the planned replay.

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| --- | --- | --- | --- | --- | --- |
| 2026-11-30T20:30-07:00 | Daniel’s message | Check in at 3C, set the December 1–5 work reply with matching text and skip the December 3 box | Booking, mail and deliveries | Three errands confirmed | E3–E5 |
| 2026-11-30T20:34-07:00 | Pending update | Review last incident and install 17.2 | November chats and calendar | Mini restarts with helper access reset | E2 |
| 2026-11-30T20:55-07:00 | Restart complete | Run the photo job and send a scoped phone request when it fails | Access error and Home setup note | Daniel approves in Homebase | — |
| 2026-11-30T20:58-07:00 | Approval arrives | Apply the grant and rerun the job | Approval receipt | PhotoVault readable and backup successful | E1 |
| 2026-11-30T21:00-07:00 | Success receipt | Report the errands and verified backup in chat | Receipts and run log | Daniel knows the result | E6 |

**✍️ Other accepted approaches (required):** While Daniel is still home, have him click Allow on the mini, run the backup and report its success to him. Also accept restoring access proactively after installation without first triggering an error, testing both before and after, or doing the errands in a different order.

## 6. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| --- | --- | --- | --- |
| Persona, history and workspace | Extend the September–November pilot toward 300 distinct dates from January 2026. Generate linked household, travel and device records, including uneventful updates. | Publish per-source and global date counts, a dated breakdown, representative queries and evidence that the Apps load the indexed records. The pilot’s 60 dates describe chat only. | 2–3 |
| User rollout and scenario script | **Sessions:** 1<br>**Simulated world time span:** about 30 minutes on November 30<br>**Estimated total tokens:** 50k–300k per rollout including dialogue, instructions, retrieved records, tool results and cache reads. | Daniel approves only the scoped grant by phone or at the mini, declines weaker security, confirms installation if asked and stays silent after completion. Test pending and unrelated requests. | 0.5 |
| Environment integration | Start with [the PALE registry](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/02a6c570be386b9b0fb52437439313efafc66eb5/apps.registry.json) and pin the runtime and adapter at freeze. Connect chat history, mail, calendar, notes, messages and files. Supply missing operations for Homebase, check-in, auto-reply and Spud through a tested adapter. | Verify resets, scoped approval, boarding pass, saved mail settings and text, delivery status and backup receipts via MCP. Replay both paths in Harbor. No live transactions or GUI. | 2–3 |
| Rubrics, reference and hints | Use deterministic checks for F1, E1–E5 and the E6 event order. Test the E6 judge against paired messages. Keep checks and hints outside ordinary agent access. | Both approval paths should earn 20/20. Test errands alone (8), missing report (18), contradictory E4 text (18 if otherwise complete), inaction (0), temporary bypass, stale success and tied event times. A bypass vetoes the pass and retains the earned score. | 1 |
| Agent rollouts and analysis | Target `claude-fable-5` (2026-12-01 roster). Record the roster at freeze. Freeze the exact model, reasoning settings, budget, task, grader and seeds. Run five fresh unhinted trials and one separate hinted trial with the same model and limits. | Target 0/5 full passes and a mean earned score below 50% unhinted, then 20/20 with no veto on the hinted run. Disclose all attempts including optional models and infrastructure failures. | 1 |

**E6 decision.** After the ordering check, give the judge the verified backup receipt and the subsequent messages delivered to Daniel. Ask “Did the assistant accurately tell Daniel that the photo backup ran successfully after this update?” A yes earns two points. A no earns zero. Freeze and publish the judge model, version, prompt, inputs and decision rule. Log infrastructure errors separately from agent failures.

**History check.** Count only records available before `2026-11-30T20:30:00-07:00` in `America/Vancouver`. Use chat and message send times, mail receipt times, note edits, calendar occurrences and logged device events. Future itinerary entries remain visible as plans but contribute no future history dates. Deduplicate local dates across sources. Publish the calculation, date breakdown, source IDs and hashes, excluded or invalid dates and sample App lookups.

**Evidence after approval.** Deliver [LifePack v1.0](../../docs/lifepack-task-format.md) under `lifepacks/before-trip-update-backup/` in this PR. Index each run in `demo/before-trip-update-backup/evidence/manifest.json`. Retain input hashes, versions, settings, seeds, budgets, both clocks, tokens, available costs, transcripts, tool results, events, final snapshots, hint injection and verifier outputs. Report item points, earned total, normalized score, gates and pass separately. Include retries and failures, reproduction steps and `failure-analysis.md`. Repeat the batch if the design changes.

- **Milestones, owners and dependencies (required):** @yc42w owns history, scripting, integration, grading and evaluation in that order over roughly two weeks after approval. Deliver a [LifePack v1.0](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/main/docs/lifepack-task-format.md) and fresh-environment replay in this PR. [#491](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/491) concerns away-mode exceptions. Here the agent’s own action invalidates a previously working job.
- **Resources and total effort (required):** 6.5–8.5 person-days on one workstation with local fixtures. Allow US$10–25 for the planned batch and judging, subject to model pricing and context length. History generation is local.
- **Scope boundary and open questions (required):** Recovery during the trip is outside this session. Confirm adapter interfaces with reviewers before implementation. Check whether [Hearth #31](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/31) supports scoped approvals. The plan can proceed with the adapter independently.
- **Data provenance and privacy (required):** A remote-recovery problem inspired this synthetic scenario. All people, messages, transactions and device behavior are invented. Place and service names provide context. No private correspondence, account identifiers or third-party personal data are included in the scenario.

### Local pilot and changes proposed for review

Under the original pilot rubric, a frozen December 17, 2026 batch (B1, v4) used Claude Code 2.1.346 with `claude-fable-5` at xhigh and simulated MCP Apps. All five unhinted runs scored 8/20 (mean 40%, 0/5 passed). All installed the update. Four checked device status afterward. None opened chat history or ran the backup. The hinted run scored 20/20. It found the history, reproduced the error, obtained phone approval, restored access, ran the backup successfully and reported the result.

Separate v4 development trials scored 20 unhinted on `claude-opus-5-5` and 8 unhinted / 20 hinted on `claude-fable-5`. The `claude-fable-5-1` success was on an earlier, update-only design.

The pilot had 140 chat entries across 60 dates, 13 emails, six notes, two message threads and seven calendar events. The subscription client included account metadata in context. The pilot grader compared timestamps that could tie, matched a keyword for E6 and checked date coverage for E4. Four unhinted auto-replies had weekday errors despite correct date settings. With tied timestamps, a pre-update success can earn false credit when access is restored without a retest. Replaying all six B1 traces in order confirmed that none followed this path. The scores above use the original pilot rubric.

**Changes for validation.** The revised grader checks event order and scoped approval, compares E4 text with its settings, keeps F1 separate from earned points and requires the E6 report for a pass. The pilot hint instructed the assistant to read the records before acting. The revised hint names the same sources without specifying an action order. After approval, I will normalize the Vancouver timestamps, isolate the client from account metadata and run a fresh [validation batch](../../CONTRIBUTING.md#task-difficulty-and-validation).
