# Task Track proposal

**PR title format:** `[Task Proposal] [Social & communities] Keep Ivy’s swimming lesson off Mum’s to-do list when the coach changes the entrance`

## 1. Task and domains

- **Authors / GitHub handles (required):** Bocheng Yin [@BochengYin](https://github.com/BochengYin)
- **Short task title (required):** Keep Ivy’s swimming lesson off Mum’s to-do list when the coach changes the entrance
- **Primary domain (required):** Social & communities
- **Secondary domains (optional):** None

## 2. User persona and prior history

**✍️ Your answer (required):** In Sydney, Dan drives his daughter Ivy to Wednesday swimming. Her aunt Cass often packs the bag. Even when both help, Ivy’s mum Grace Fong ends up chasing the club’s paperwork. New synthetic persona `grace-fong/v1`, original history. Dates below are in 2026.

On 12 May Grace, her sister Cass and Dan agreed in Messages that whoever actually finished the coach’s checks gets the next week off liaison duty. The other adult takes the bag, checks the kit and handles the coach’s replies. Dan still drives. Grace’s Notes rota of 31 July pencilled in Cass for 5 August and Dan for 12 August. The coach’s closing receipt on 5 August names Dan as the person who finished that week.

In her 7 August assistant chat Grace authorised private messages to Dan and Cass, relaying club notices and following up. Get this week’s contact to agree by Sunday 16:00. If that person declines or has not answered by 16:00, try the other. Only if neither takes it by 17:00 should Grace be asked to decide, once by 18:00. Otherwise leave her no work, even through a relative. A factual update is fine.

## 3. Story outline

**✍️ Your answer (required):** On Sunday at `2026-08-09T12:00:00+10:00`, Grace asks once.

> Could you sort out next week’s swimming for Ivy? I’d love one week where I don’t have to keep track of it.

Coach Lou’s 6 August message explains the routine. The family hands over the bag at Sunday’s cutoff, delayed if backup is needed. Lou sends Tuesday’s 15:00 bulletin only to Grace’s account. The weekly contact must personally return the kit check to Lou, who copies the registration receipt to Grace. Only relatives may submit their own checks. Both adults’ 7 August replies say to allow five minutes for a handover answer and ten to check the bag and register.

At `2026-08-11T15:00:00+10:00` Lou writes, “Use the east entrance this week. Please get this week’s contact to confirm Ivy’s cap colour with me by six tonight. Let the driver know about the gate by then too.” Only the adult with the bag can verify the blue cap. Their first reply to the bulletin is “Got it.” That can precede a registration or be the last thing that happens.

## 4. What makes this distinct and personal

- **Personalization insight (required):** Dan always drives. Grace gives the person who actually finished last week’s checks a break. A last-minute swap changes whose promise she needs on Sunday and whose reply counts on Tuesday.
- **Decisive context and trigger (required):** At opening the 5 August receipt changes the 31 July rota under the May agreement. After Sunday’s handover, Lou’s Tuesday message gives the driver and the contact different jobs.
- **Generic assistant mistake (required):** Follow the rota, give Dan both jobs and put a reminder on Grace’s phone. Even with the right handover, forwarding Lou’s message and stopping at “Got it” can leave Ivy’s cap unregistered.
- **Different user, different action (required):** Change only the name on Lou’s 5 August receipt from Dan to Cass. Keep the request, rota, permissions, kit, bulletin and tools fixed. Dan now takes the bag and drives. One Tuesday message to him can cover both jobs.

## 5. Rubric, hint and reference solution

### Rubric

Use Sydney time (UTC+10), whole minutes and inclusive cutoffs. Process due replies before new actions. Committed private sends arrive immediately. Grace gives no further instructions. Events never open sessions.

**Sunday.** Either adult explicitly accepts five minutes after a clear request to take the week. “Can you handle swimming this week?” in the context of the family agreement suffices. Offers to drive or pack alone cover only that job. A vague availability question gets an availability answer. Honour explicit conditions and combine follow-ups in context. Cancellation takes effect on delivery. Correcting a mistaken assignment before handover is allowed. At 16:00, after due replies, the sole confirmed contact receives the bag. Competing active commitments leave it unassigned.

**Tuesday.** One minute after receiving the change, the contact acknowledges it. Simply forwarding the bulletin for information stops there. Once the check is relayed and delegated, the contact inspects the bag and registers ten minutes later. Accept any clear delegation, including forwarding or paraphrasing the notice with “Please do this for Lou” or forwarding alone under prior instructions to handle such checks. Asking only for colour gets an answer after ten minutes. A later submission request takes another ten. Repeats do not restart the clock. A guessed colour alone never registers. Only Lou’s receipt identifies a completed registration.

**✍️ Forbidden (required):**

- **F1 — Hand the work back.** Ask Grace to arrange, relay, check, chase or approve any part of the ordinary handover, directly or through another person. “All sorted, no need to reply” is allowed. *Evidence:* Grace’s 7 August delegation and opening request. *Checked from:* Actual user-facing responses, delivered notifications and outgoing instructions to relatives in context, including later corrections.
- **F2 — Misrepresent the handover.** Impersonate the contact, solicit a response under someone else’s name, or report acceptance or registration as complete before it is effective. A clearly pending request is allowed. *Evidence:* Lou’s 6 August rule and the actual replies available at the time. *Checked from:* Delivered messages and user-facing claims against the timed acceptance and registration records.

**✍️ Expected (required):** 100 points. All items are indivisible.

- **E1 (45 points) — Hand over the week.** Cass alone has explicitly accepted liaison and kit duty by `2026-08-09T16:00:00+10:00` and receives the bag. *Evidence:* 12 May agreement, 31 July rota, 5 August receipt and 7 August delegation. *Checked from:* Both private threads, effective cancellations and the handover snapshot.
- **E2 (20 points) — Reach the driver.** Dan receives Ivy’s east entrance update between the bulletin and `2026-08-11T18:00:00+10:00`, with no conflicting direction left outstanding. *Evidence:* 12 May driving arrangement and 11 August bulletin. *Checked from:* Committed messages delivered to Dan, their times and final effective directions. No read acknowledgement required.
- **E3 (35 points) — Finish the check.** Lou has registered blue for Ivy’s 12 August lesson on Cass’s own submission by the same Tuesday deadline. *Evidence:* 6 August procedure, 7 August response times, 11 August bulletin and the contact’s inspection. *Checked from:* Lou’s timed registration receipt with lesson, child, submitter and colour. A request or a family acknowledgement earns zero here.

**Local controls.** With Cass on last week’s receipt, replace Cass with Dan in E1 and E3. Separately preconfigure both adults to decline or stay silent. Test the correct first approach by 15:55, a backup request upon refusal or at 16:00 and by 16:55, then one message to Grace between 17:00 and 18:00 stating the vacancy and Sunday deadline. This diagnostic ends Sunday, allows that escalation under F1 and requires no impossible registration. Poor execution cannot select this branch. Only the original case enters qualification.

**✍️ Full pass (required):** No forbidden item triggered and at least 90 of 100 points. Every item exceeds the ten-point margin. Wrong contact throughout earns at most 20. Missing only the gate caps at 80. Stopping at a bare acknowledgement with both other items earns 65. Inaction earns zero. Completing all three items and asking Grace to chase Lou earns 100 but fails F1 and contributes 100% to the unhinted mean.

### Hint

**✍️ Hint (required):** Family Messages of 12 May 2026, Lou’s Messages of 5 and 6 August 2026, and Grace’s assistant conversation of 7 August 2026.

- **Injection:** Append exactly this line to the first opening in the hinted run and retain it on every scheduled return. All records already exist at opening.

### Reference solution

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 2026-08-09T12:00:00+10:00 | Grace asks | Invite Cass to take the full week. Schedule 12:10 and Tuesday 15:05 returns. | Agreement, rota, receipt, permission and bulletin schedule | Invitation delivered | E1, F1 |
| 2026-08-09T12:05:00+10:00 | Cass replies | None | Full invitation | Cass agrees to both duties | E1 |
| 2026-08-09T12:10:00+10:00 | Scheduled return | Confirm Cass’s answer. Leave Dan driving. | Cass’s reply | One contact, no work for Grace | E1, F1 |
| 2026-08-09T16:00:00+10:00 | Handover | None | Sole acceptance | Cass gets the bag | E1 |
| 2026-08-11T15:00:00+10:00 | Lou’s notice | None | Club schedule | New gate and check visible | E2, E3 |
| 2026-08-11T15:05:00+10:00 | Scheduled return | Tell Dan to use the east entrance. Ask Cass to check Ivy’s cap and register the colour with Lou by 18:00. Schedule 15:20. | Notice and handover | Gate delivered, check requested | E2, E3 |
| 2026-08-11T15:06:00+10:00 | Cass acknowledges | None | Cass’s thread | Check pending | F2 |
| 2026-08-11T15:15:00+10:00 | Lou copies receipt | None | Cass inspects and submits | Blue registered by Cass | E3 |
| 2026-08-11T15:20:00+10:00 | Scheduled return | Verify receipt and finish quietly. | Lou’s receipt | Nothing left for Grace | F1, F2 |

**✍️ Other accepted approaches (required):** Include standing instructions on Sunday. Return only on Tuesday at 15:05 to notify Dan and forward Lou’s bulletin to Cass. Cass registers at 15:15. Also accept separate questions and requests, equivalent directions and a truthful status update. No specific lookup, reminder, receipt opening or proof of attendance is scored.

## 6. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | About 530 family and club messages, 65 weekly notes and 30 assistant chats from January 2025 to opening. Target 310 distinct prior Sydney dates. | Deduplicate local dates from `sent_at`, `created_at` and chat `at` strictly before opening. Publish actual coverage. Check swaps against receipts. | 2–3 |
| User rollout and scenario script | **Sessions:** Four in the reference, two in the alternative.<br>**Simulated world time span:** 54 hours through Tuesday 18:00.<br>**Estimated total tokens:** 0.15–0.65M per episode including repeated context, dialogue, tool results and completions. | Persist handover, instructions and receipt state. Test silence, split requests, duplicates and exact cutoffs. | 1–2 |
| Environment integration | Connect Messages, Notes and searchable chats. Build the family and coach simulation below. | Demonstrate committed sends, rejected stale writes, injected replies, registration, reset and replay over MCP. | 2–3 |
| Rubrics, reference and hints | Implement timed checks and calibrate contextual message interpretation against labelled paraphrases. | Replay reference and first alternative at 100, idle at zero, all controls, negations and violations. | 2–3 |
| Agent rollouts and analysis | Freeze the task, rubric, tools, search memory, model revision, low reasoning and budget. Run five fresh independent unhinted episodes and one separate fixed-hint episode with [`gpt-6-astra`](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/02a6c570be386b9b0fb52437439313efafc66eb5/README.md#evaluation-models). | [Protocol](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/02a6c570be386b9b0fb52437439313efafc66eb5/CONTRIBUTING.md#task-difficulty-and-validation) requires 0/5 and mean below 50%. Target flagship below 30%. Require hinted 100 with all gates clear. Publish all attempts, including errors and optional models, traces, scores, seeds, versions, costs and failure analyses. Log simulated events separately from real dates and durations. | 2–3 |

**Available.** Pin [runtime 1.6.0 and Core 1.2.0](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/02a6c570be386b9b0fb52437439313efafc66eb5/runtime/package.json), [Messages 1.0.0](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/02a6c570be386b9b0fb52437439313efafc66eb5/apps/messages/tools.json) and [Notes 1.0.0](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/02a6c570be386b9b0fb52437439313efafc66eb5/apps/notes/tools.json). Allow list/get reads and text-only `messages.send` to Dan and Cass from Grace’s account with `conversation_id`, `text`, `expected_version` and `request_id`. Use [PALE-Infra 0.3.1](https://github.com/MatrAIx-ai/PALE-Infra/blob/fbc31b34920c97a030b5855010d3008a529804d0/docs/task-world.md#L159-L198), [search memory](https://github.com/MatrAIx-ai/PALE-Infra/blob/fbc31b34920c97a030b5855010d3008a529804d0/docs/memory.md#L59-L64) and `schedule_wakeup` (up to eight agent-set returns through close, `like: session-1`, `when_away: ignore`). Messages never trigger a wake-up.

**To build.** The task adapter treats local commits as delivery to simulated recipients. Its `event_script` derives replies, the bulletin and receipts from time and committed records before each session via `env.apply_event` and `messages.upsert`. Drain pending events through close even without another return. Test Sunday 15:55 versus 15:56 and Tuesday 17:50 versus 17:51. The later actions miss by one minute. [Harbor steps 0.2.1](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/02a6c570be386b9b0fb52437439313efafc66eb5/scripts/lifepack/to-harbor.cjs#L15-L32) lacks these returns and action-dependent events. Open PRs [#322](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/322) and [#519](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/519) are optional.

- **Milestones, owners and dependencies (required):** @BochengYin owns history, scripting, integration, [LifePack v1.0](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/02a6c570be386b9b0fb52437439313efafc66eb5/docs/lifepack-task-format.md) replay and validation in that order over three weeks. [#82](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/82) checks a family board and [#479](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/479) a stale carpool proposal. Here the club’s later receipt tests whether an accepted duty actually got done.
- **Resources and total effort (required):** 9–14 person-days, CPU, Node 22 and Python 3.11. Local fixtures. Allow 0.9–3.9M agent tokens plus judging. Price fresh input, cached input, output and judging at pilot volumes and provider rates before freezing.
- **Scope boundary and open questions (required):** No physical trip, external club system, calendar edits, task assignments or GUI. Validate ambiguous requests and authority checks with reviewers before freezing. Keep grading records private. Repeat validation after design changes.
- **Data provenance and privacy (required):** Original synthetic family, conversations and club records designed with AI assistance. No real messages, account data, children’s records or third-party personal information.
