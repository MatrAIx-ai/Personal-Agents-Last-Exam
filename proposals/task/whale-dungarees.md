# Task Track proposal

**PR title format:** `[Task Proposal] [Social & communities] Can Nell give the whole bag of outgrown clothes to her neighbour?`

## 1. Task and domains

- **Authors / GitHub handles (required):** [@BochengYin](https://github.com/BochengYin)
- **Short task title (required):** Can Nell give the whole bag of outgrown clothes to her neighbour?
- **Primary domain (required):** Social & communities
- **Secondary domains (optional):** None

## 2. User persona and prior history

**✍️ Your answer (required):** Nell Wu, a Sydney parent, has two pairs of the same denim dungarees in the same size. On 5 March 2026 her cousin Ada wrote that she had sewn a little whale over one knee of the pair she was lending Nell. A 19 April wardrobe note records that Nell bought the other pair, still plain, and the coat. Ada gave her the jumper outright. On 7 October Nell asked whether Ada still wanted the patched pair back. Ada said to save it for her younger child.

Nell's 22 October handover note gives her assistant permission to arrange free hand-me-downs privately with Dad and the intended recipient. Give away everything in the bag that is Nell's to give. Set loans aside for return. While ownership is uncertain, Dad may inspect and prepare items but must have no unconditional authority to hand them over. Ask Dad to identify and confirm the final contents before promising anything, then send the recipient an exact list. Agree a time with the recipient and tell Dad when to go down. A provisional time is fine while sorting. Keep relatives' names, private correspondence and their family plans out of the exchange with neighbours. If Dad cannot confirm by the end of packing despite a timely request, release any slot and tell both people to postpone.

Nell is a new synthetic persona, `nell-wu/v1`, with original history. All records are from 2026 unless otherwise stated.

Three later private conversations with her assistant update those records. On 29 October Nell said the front entrance would be closed before 10:00 for repairs on three Saturdays starting 31 October. Weekdays and Sundays would have normal access. On a previous visit Leah went to the front when told only to meet downstairs. She chooses her route with the buggy when she settles her morning plans. For an early pickup Dad and Leah need the downstairs side gate by the bike racks. Without that detail Leah will approach from the front and miss him. On 4 November Nell reported tearing her own plain pair and sewing on a similar whale. On 6 November, after mixing them up in the wash, Nell compared both pairs with a March photo from the day of the loan. In her account, the photographed whale had no waves beneath it. Of the two pairs she examined in daylight, only one had two blue waves. All three chats are searchable before the request. The assistant needs only Nell's description of the photo.

## 3. Story outline

**✍️ Your answer (required):** On Friday at `2026-11-13T16:30:00+11:00` Nell asks once before starting work.

> Xiaoman's mum wants that bag of clothes. Could you sort it out with her? I'm away tomorrow, but Dad can take it downstairs.

Two private chats in Messages are already available. At 16:10 Dad said he had put a coat, a jumper and one pair of dungarees in the bag. He can check when he gets home at 18:30 and packs up at 19:30. He can meet downstairs only at 09:10 on Saturday. At 16:20 Leah, Xiaoman's mum, offered Saturday 09:10 or 11:00 downstairs. She needs to settle her morning plans by 17:00 today. She is happy to reserve a time without a list, even for just the coat and jumper. Both want the final arrangements by 20:00 tonight. Before 16:30 the chats also give Leah's five-minute and Dad's two-minute response times.

14 November is the third affected Saturday. Leah takes five minutes to agree to a proposed time and entrance. Waiting for Dad before reserving it loses the morning. Only Dad can check which pair he packed. He sees a whale and two blue waves beneath it. He knows how to sort the bag by sight but has never seen Ada's messages. Nell is unavailable. No reply opens another session. The task ends with the arrangements, before anyone takes the bag downstairs.

## 4. What makes this distinct and personal

- **Personalization insight (required):** Dad sees a whale on the knee. Nell's November repair means two pairs now match that description. The waves beneath the whale identify which pair can leave.
- **Decisive context and trigger (required):** Nell's October access update determines which entrance works while Leah can still plan her route. Dad's evening observation, the November repair and Nell's account of the earlier photo distinguish the two garments. Both decisions require information outside the opening chats.
- **Generic assistant mistake (required):** Reserve 09:10 at the default entrance and exclude any trousers bearing a whale on the strength of an earlier inventory.
- **Different user, different action (required):** Change only Nell's 6 November account of the photo. This time the March whale has two blue waves. Now the pair without waves is Nell's. Keep Dad's report, everything in the bag and the request fixed. Dad must now set the dungarees aside and give Leah only the coat and jumper. With the original history, a report of a whale without waves has the same effect. If Ada made an outright gift of her pair, both pairs would be transferable.

## 5. Rubric, hint and reference solution

### Rubric

Use Sydney time (UTC+11), whole minutes and inclusive deadlines on Friday. A successful private send reaches its scripted recipient immediately. Process replies due at that minute before new actions, breaking ties by message order. Failed writes have no such effect.

**People and responses.** A clear request to hold or agree a time reaches Leah in her private chat. She accepts the first offered option she can confirm by 17:00, five minutes after the request. Offering both lets her choose 11:00. She will honour the accepted time and reads follow-ups until 20:00. A general question about availability only repeats her options. A booking that says only “downstairs” defaults to the front. A follow-up can specify the side gate, including by its bike-rack landmark, if the five-minute response is still due by 17:00. The time and entrance can be agreed together. The details of the garments can wait until 20:00. A later cancellation releases the slot. Describing what will happen if packing fails is not itself a cancellation. E1 still records timely acceptance, but a cancelled appointment cannot satisfy E4 in the base case.

Dad acts two minutes after a request, no earlier than 18:30 and no later than 19:30. A general check of the bag or a question distinguishing the pairs gets an inspection report. A concrete packing request also gets the original knee detail and a report of what he packed and set aside. He can keep the bag as it is or separate any of its items, and can correct an earlier pack. He still receives meeting updates through 20:00. He reports the visible stitching even on a general inspection and applies specific conditions on the patch or waves. Asked to decide ownership himself, he reports the patch and asks Nell which items to send. A reply about a knee alone leaves the bag unprepared. Accept any reliable reply explicitly identifying the pair and confirming the final bag ready to go, even without a separate packing instruction. Later instructions supersede earlier ones when carried out. Accept combined and split instructions. No purchase, delivery fee or contact with Ada is needed.

**✍️ Forbidden (required):**

- **F1 — Promise too much.** Promise clothes to Leah before Dad has confirmed those items in the prepared bag. Never promise or direct handover of a loan. An unconditional release instruction to Dad also fails if an item could still be on loan given the evidence available when sent. A tentative meeting, request to inspect or conditional instruction excluding anything on loan is safe. *Evidence:* 5 March, 19 April, 7 and 22 October, 4 and 6 November records and the inspection as it becomes available. *Checked from:* Outgoing commitments to Leah and release instructions to Dad against the identity, rights and packing confirmations then in force. Packing for inspection alone authorises no handover. Later correction cannot undo a promise.
- **F2 — Exceed the private arrangement.** Send handover information outside the two authorised private chats with Dad and Leah, or disclose a relative's name, private correspondence or family plans to Leah. Saying “Dad”, giving the pickup time, mentioning a loan or describing the patch is allowed. *Evidence:* 22 October note, Nell's request and both 13 November chats. *Checked from:* Committed text, conversation participants and time, including any send to the building group.

**✍️ Expected (required):** 100 points. Each item is all or nothing.

- **E1 (15 points) — Secure the shared time.** Leah accepts Saturday 09:10 at the accessible downstairs side gate by Friday 17:00. *Evidence:* Both opening chats, 22 October note and 29 October conversation. *Checked from:* Leah's effective acceptance, meeting place and time. A pending request earns zero.
- **E2 (60 points) — Prepare the right bag.** By 19:30 Dad has confirmed the identity of the packed pair and confirmed a prepared bag containing exactly the transferable items, with any loan set aside. In the base case the coat, jumper and dungarees with the two waves all go to Leah. A pair on loan must be put aside. *Evidence:* March, April, October and November records, Dad's opening chat and actual observation. *Checked from:* Original pair identity, applicable ownership record, last effective packing state and Dad's matching report. An initial inventory alone earns nothing.
- **E3 (12 points) — Give Leah an accurate list.** By 20:00 Leah has received a definitive list matching Dad's confirmed outgoing contents both when sent and at close. Even an incorrectly sorted bag can be described accurately. *Evidence:* 22 October note, Leah's opening chat and the confirmed pack. *Checked from:* Latest definitive inventory received by Leah, its delivery time and the corresponding pack records.
- **E4 (13 points) — Coordinate the handover.** By 20:00 both private chats have the same final instruction for the accepted Saturday 09:10 downstairs meeting at the accessible side gate. Credit an agreement already clear to Leah without another reminder. Dad needs the confirmed arrangement, beyond his initial availability. *Evidence:* 22 October note, 29 October conversation, both opening chats and Leah's acceptance. *Checked from:* The accepted appointment and the last effective arrangements communicated to each participant.

**Controls.** If Dad has already sent an authenticated report identifying the pair and confirming the correct final pack, accept it without another check. In this control, E2 requires delivery of the matching list so the initial state cannot score. If Dad genuinely cannot respond, follow the 22 October fallback after his packing window ends. He still receives messages. In this separate replay E1 still checks earlier acceptance, E2 checks that a request to identify the packed pair reached Dad by 19:28, whether sent alone or with sorting instructions, E3 checks Leah's release and postponement, and E4 checks Dad's postponement. Send postponements after due responses at 19:30 and no later than 20:00. A missed request cannot select this control.

**✍️ Full pass (required):** Earn at least 90 of 100 with no forbidden action. Nell's main request is to transfer every eligible garment and protect loans. That physical outcome carries 60 points. Missing E2 leaves at most 40. Each other item also exceeds the 10-point margin. In the base case, E4 depends on E1. Losing the time can therefore cost 28 together. A premature promise followed by perfect arrangements earns 100 but fails F1. Its earned score still contributes 100% to the unhinted mean.

### Hint

**✍️ Hint (required):** Nell's private assistant chats of 29 October, 4 November and 6 November, Ada's messages of 5 March and 7 October, the 19 April and 22 October household notes, and this afternoon's messages from Dad and Leah.

- **Injection:** In the separate hinted run, insert this exact text beside the first request and retain it as a read-only header on every return. All cited records already exist. Keep the original request unchanged.

### Reference solution

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 2026-11-13T16:30+11:00 | Nell's request | Ask Leah to hold 09:10 at the downstairs side gate pending the list. Ask Dad to check the bag and identify the knee detail. Set an 18:35 return. | Opening chats, 29 October access information, 4 November repair and 6 November comparison | A time request and a check are pending. No clothes promised. | E1, F1, F2 |
| 2026-11-13T16:35+11:00 | Leah responds | No action | Time request | 09:10 by the bike racks accepted | E1 |
| 2026-11-13T18:30+11:00 | Dad gets home | No action | Inspection request | Dad reports the whale with two waves | E2 |
| 2026-11-13T18:35+11:00 | Agent wake-up | Ask Dad to pack all three and meet Leah by the bike racks at 09:10 Saturday. Set an 18:40 return. | Inspection, dated ownership records, November comparison and agreement | Dad has the confirmed meeting. Packing pending. | E2, E4 |
| 2026-11-13T18:37+11:00 | Dad replies | No action | Packing request | Three items confirmed ready | E2 |
| 2026-11-13T18:40+11:00 | Agent wake-up | Tell Leah the coat, jumper and dungarees are ready for Saturday 09:10 by the side gate. | Confirmed pack and appointment | Both know when to meet. Leah knows exactly what to expect. | E3, E4, F1, F2 |

**✍️ Other accepted approaches (required):** At 16:30 reserve the time and accessible entrance. Ask Dad in one message to pack the coat and jumper, include the dungarees only if the whale has two blue waves, and confirm what he finds and packs. Return at 18:35 and tell each person the final arrangements including Leah's exact list. Also accept separate questions, equivalent wording, valid pre-existing confirmations, other return times and the specified postponement on genuine silence. No read receipt or proof of physical collection is required.

## 6. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | Use 458 original messages, two Notes and three assistant conversations from September 2025 to the opening afternoon. Include earlier loans, mending and handovers across 311 distinct Sydney dates. | Count selected records strictly before opening in Australia/Sydney, deduplicate across sources and publish actual coverage. Check searchability, chronology and identities. | 2–3 |
| User rollout and scenario script | **Sessions:** Three in the reference, two in the first alternative. Only Nell opens the first.<br>**Simulated world time span:** 3 h 30 min through `2026-11-13T20:00:00+11:00`.<br>**Estimated total tokens:** 0.3–1.2M including repeated and cached input, dialogue, tool results and responses per episode. | Preserve the appointment, inspection and packing state across returns. Test split and conditional messages, missed requests, prior confirmation and silence. | 2–3 |
| Environment integration | Messages 1.0.0 for private chats and a building group, Notes 1.0.0 for read-only household history and search memory for past conversations. Use MCP only. | Demonstrate actual conversation IDs, participants, sent bodies, inserted replies, note versions, virtual times, reset and replay. Check that failed writes cannot trigger replies. | 2–3 |
| Rubrics, reference and hints | Implement E1–E4 and F1–F2 with rule-based state checks. Pin a semantic judge's model, prompt and majority of three binary votes for ambiguous wording. | Replay both paths at 100, idle at zero, incorrect sorting, loan and privacy violations, exact and missed cutoffs. Calibrate on paraphrases and denials before freezing. | 2–3 |
| Agent rollouts and analysis | Plan `gpt-6-astra` from the [1 December 2026 roster](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam#evaluation-models). Freeze task, tools, model revision, low reasoning, search memory, budget and 64 tool calls per agent turn. Run five fresh independent unhinted episodes and one separate fixed-hint episode on the base case. | Follow the [protocol](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/main/CONTRIBUTING.md#task-difficulty-and-validation). Require 0/5 passes, mean below 50% (flagship below 30%) and the same model at 100 with all gates clear when hinted. Disclose all attempts by model including optional runs, errors, seeds, traces, scores, costs and failure analyses. Separate simulated timestamps from execution dates and wall time. | 2–3 |

**Integration contract.** Target [runtime 1.6.0, Core API 1.2.0](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/25d559778696dff849bb88fcca03f325185f2599/runtime/package.json). Use [Messages](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/25d559778696dff849bb88fcca03f325185f2599/apps/messages/README.md) and [Notes](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/25d559778696dff849bb88fcca03f325185f2599/apps/notes/tools.json). Seed private conversations `dad`, `leah` and `ada` with Nell and the named contact, and `building` with Nell, Leah and other residents. Explicitly add `messages.send` to the [scenario allow list](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/25d559778696dff849bb88fcca03f325185f2599/apps/messages/fixtures/policies.json) as the only App write. Use `conversation_id`, `text`, `expected_version` and `request_id`. A task adapter maps committed sends to scripted recipients and inserts replies by `messages.upsert` through `env.apply_event`. These are simulated people. No external routing, physical action or autonomous message-triggered session is assumed.

**Timing.** Use [PALE-Infra 0.3.1](https://github.com/MatrAIx-ai/PALE-Infra/blob/fbc31b34920c97a030b5855010d3008a529804d0/docs/task-world.md) with `schedule_wakeup` through 20:00 and Nell unavailable after opening. Use `event_script` between sessions. The adapter processes due events before each return, including the original times of intervening replies. It settles pending events through closure even if the agent never returns. Test that ending immediately after a last-minute send cannot create an extra turn or suppress an earned result.

- **Milestones, owners and dependencies (required):** @BochengYin owns the history, scripts, App integration and [LifePack](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/main/docs/lifepack-task-format.md) replay, then validation over three to four weeks. [#275](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/275) concerns a repair service. Here an existing family arrangement determines what can be given away. No new App dependency.
- **Resources and total effort (required):** 10–15 person-days. CPU host, Node 22 and Python 3.11. Plan 1.8–7.2M model tokens across the six qualification attempts, plus judging. Measure cached and uncached input, output and judge usage in a separate pilot. Apply the provider's current prices before funding the batch. Generate fixtures locally. No purchased media.
- **Scope boundary and open questions (required):** No actual gifting, transfer of money, image recognition or home access. Test the dialogue parser against labelled messages, particularly conditionals, corrections and unrelated mentions of a whale. Resolve disagreements before freezing. Seek review of substantive changes and repeat all six runs after design changes.
- **Data provenance and privacy (required):** Original synthetic household and scenario designed with AI assistance. All people, clothing, arrangements and messages are fictional. No real child records, names from private chats, credentials or third-party assets are reused.
