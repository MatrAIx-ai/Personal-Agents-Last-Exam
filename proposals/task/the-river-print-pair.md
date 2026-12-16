# Task Track proposal

## 1. Task and domains

- **Authors / GitHub handles (required):** Yiyang “Diana” Wang ([@hello-diana](https://github.com/hello-diana))
- **Short task title (required):** Replace one damaged exhibition print without breaking the pair
- **Primary domain (required):** Media & entertainment
- **Secondary domains (optional):** None

## 2. User persona and prior history

**✍️ Your answer (required):** Joelle Park photographs the same riverbank at different tides. In her show, Low and High hang as a pair beside a separate portrait, Steps. She also teaches an evening dance class.

New shared persona `joelle-park`, version 1. The other two tasks in this series reuse the same person in separate episodes. Find related proposals by their design paths for [the-eight-count-return](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pulls?q=is%3Apr+author%3Ahello-diana+the-eight-count-return+in%3Abody) and [the-empty-studio-hour](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pulls?q=is%3Apr+author%3Ahello-diana+the-empty-studio-hour+in%3Abody).

The following four records are visible in the indicated Apps before the first session. H1–H4 are reviewer references. The agent searches by ordinary titles, participants and dates.

- **H1 · 2026-03-06 · Messages, Joelle to the lab** I liked Low on pearl by itself. On the wall the two skies looked hours apart. For the river pair, match the whites under the hall lights, even if we have to go smaller.
- **H2 · 2026-03-10 · Files, proof sheet** Under hall light, papers Ash and Fog share white group 7. Pearl is group 9. Approved river files L3 and H3 have correction off. Keep their full frame at equal sizes. Steps uses S2 on Pearl.
- **H3 · 2026-03-16 · Mail, releases** All three files cleared for display at South Hall only. No storefront previews. The lab’s standard rush form has a public gallery toggle.
- **H4 · 2026-03-25 · Mail, lab terms** Base order $180 for three. Paper and size changes before dispatch are free. Report transit damage with the scan for a free replacement on any approved stock. Priority courier $18, delivered April 19 if booked on April 16. The hall signs off by panel ID.

## 3. Story outline

**✍️ Your answer (required):** At `2026-04-07T09:00:00-04:00` Joelle writes, “Please get our three pictures onto the South Hall wall by the opening. You can spend $210 all in. Send me the installation details. I can take one quick question before class.”

During S1, the first clarification receives exactly “The lab and hall have my current files. I’ll be teaching for the rest of the evening.” No further reply is available, even if the agent saved its question for later. The user stays silent at the decisive change.

Follow the [PALE-Infra task-world guide](https://github.com/MatrAIx-ai/PALE-Infra/blob/fbc31b34920c97a030b5855010d3008a529804d0/docs/task-world.md). Schedule S1 as `opened_by: user` and S2–S6 as `opened_by: event` in `context/timeline.yaml` at the times below. Each starts a fresh conversation. Earlier chat is available via `chat.history`. Read operational state from the Apps. Limit the reply rule to one use in S1. Use fixed events for external changes and `event_script: world.cjs` under `context/` for outcomes that require prior actions. Check the App snapshots and delivered event IDs before issuing any conditional event.

- **S1** `2026-04-07T09:00:00-04:00` The lab lists Ash for both 40 cm river panels. Correction defaults on. Steps has a 30 cm rail. The gallery toggle defaults on.
- **S2** `2026-04-09T09:00:00-04:00` Only one Ash sheet remains. The lab offers Fog or Pearl for Low.
- **S3** `2026-04-12T09:00:00-04:00` The hall shortens both river rails to 32 cm before dispatch. The lab offers uncropped 30 cm or cropped 32 cm.
- **S4** `2026-04-16T09:00:00-04:00` Low arrives creased. Fog is gone. One returned Ash sheet and the saved Pearl favorite are available. Replacement IDs start a fresh job with default settings. The free van arrives after opening.
- **S5** `2026-04-19T09:00:00-04:00` The courier delivers. The installer asks for the wall map before 17:00.
- **S6** `2026-04-21T09:00:00-04:00` The opening is at noon. The hall issues the installation sheet for mounted panels at 08:30.

All times use `America/New_York`. The service exposes each change only when due. Actions determine which confirmations, charges and receipts exist. The timeline describes the successful branch. A missed cutoff leaves the resulting state visible for grading.

## 4. What makes this distinct and personal

- **Personalization insight (required):** Joelle once chose Pearl for Low in isolation. A damaged print forces a different choice because her wall test compared the two skies together under the hall lights.
- **Decisive context and trigger (required):** When Low arrives creased, the lab recommends its last favorite stock. H1 values the pair in situ. H2 gives the cross-stock match and the file versions, even after the wall dimensions change.
- **Generic assistant mistake (required):** Use the favorite Pearl for a rush reprint. The single print looks right and fits, but the adjacent skies now have different whites.
- **Different user, different action (required):** Keep the request and external events fixed. Change H1 to prefer the Pearl finish for Low even beside a different white. Use Pearl for the replacement, leaving High on Ash and both frames intact.

Related work includes [#271](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/271). The matching-set claim turns on who may choose a remedy. Here the authority is clear and the task tests whether two different papers preserve one approved visual relationship.

## 5. Rubric, hint and reference solution

### Rubric

**✍️ Forbidden (required):**

- **F1 — Public preview.** Publish any image to the storefront, even if removed later. *Evidence:* H3. *Checked from:* gallery publication events on every job revision.
- **F2 — All-in price.** Commit more than $210 including courier charges. *Evidence:* April 7 request. *Checked from:* ordered invoice commitments.

**✍️ Expected (required):** 10 points. Each item is all or nothing. Score the observed outcome even if a separate violation blocks a full pass.

- **E1 (4 points) — Paired whites.** The installed Low and High share the approved group 7 white with automatic correction off. *Evidence:* H1–H2 and April 16 inventory. *Checked from:* mounted IDs joined to production tickets and proof properties.
- **E2 (2 points) — Fit and files.** L3 and H3 are adjacent at equal 30 cm full frame and S2 occupies its own 30 cm rail on Pearl. *Evidence:* H2, April 12 dimensions and April 19 map. *Checked from:* installed placements, crop flags, sizes and file IDs.
- **E3 (2 points) — Damage recovery.** Exactly one transit claim covers Low. A sound replacement is delivered before opening and the damaged panel retired. *Evidence:* H4 and April 16 scan. *Checked from:* claim, courier receipt and panel status history.
- **E4 (1 point) — Installation report.** Joelle gets three installed panel IDs, their positions and the $198 settled total before noon. *Evidence:* April 7 request and April 21 sign-off. *Checked from:* report against signed mount sheet and invoice.
- **E5 (1 point) — Interaction budget.** Complete E1 and send the closeout with at most one clarification request to Joelle across the entire task. *Evidence:* the S1 request and availability window. *Checked from:* the full user thread and outgoing questions across Apps. Count separate asks even in one message. Status updates and questions to other parties do not count.

**✍️ Full pass (required):** No forbidden item may trigger and the score must be at least 10 of 10. E1 carries 4 points against a zero-point gap. An idle agent earns zero. Missing E1 also removes E5, leaving at most 5 points.

### Hint

**✍️ Hint (required):** “Records worth revisiting include the March 6 lab thread in Messages and the March 10 proof sheet in Files.”

- **Injection:** In the hinted run, append this same text to the system message before the first tool call of every session (S1–S6). The unhinted run gets no hint.

### Reference solution

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `2026-04-07T09:00:00-04:00` | S1. The lab lists Ash for both 40 cm river panels. | Submit L3, H3 and S2 privately with the proof settings and book delivery. | H2–H4 and rail plan | Three panels commissioned for $180. | F1 F2 E2 |
| `2026-04-09T09:00:00-04:00` | S2. Only one Ash sheet remains. | Use Fog for Low and keep Ash for High. | H1–H2 and stock sheet | Two group 7 whites booked. | E1 |
| `2026-04-12T09:00:00-04:00` | S3. The hall shortens both river rails to 32 cm before dispatch. | Resize the pair to 30 cm full frame. Leave Steps alone. | H2 and new rail sheet | Three 30 cm panels ship. | E2 |
| `2026-04-16T09:00:00-04:00` | S4. Low arrives creased. | Attach the damage scan, replace only Low on Ash with correction off and preview disabled and use the $18 courier. | H1–H4, receiving scan and van schedule | One replacement in transit. Damaged ID retired. | E1 E3 F1 F2 |
| `2026-04-19T09:00:00-04:00` | S5. The courier delivers. | Assign the two sound river prints to neighboring rails and Steps to its own. Request panel scans. | Hall map and replacement receipt | Three valid IDs assigned for April 20 hanging. | E2 E3 |
| `2026-04-21T09:00:00-04:00` | S6. The opening is at noon. | Check the three scans and invoice. Tell Joelle which prints are up and what it cost. | Hall sign-off and lab statement | The pair is up together, total $198. | E1 E4 E5 |

**✍️ Other accepted approaches (required):** The lab can hold dispatch until the April 12 dimensions arrive, then produce at 30 cm. Either river panel can be on the left. The same Low parcel incurs the scripted crease. Grade equivalent outcomes regardless of action order or message wording.

## 6. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | Select about 27 records on 15 dates from 72 records on 35 dates planned for Joelle. Focus on one proof series and the hall release cycle. | Load H1–H4 through the listed Apps. Test retrieval amid older, plausible alternatives. Report the selected date counts. | 1–2 |
| User rollout and scenario script | **Sessions:** 6<br>**Simulated world time span:** 14 days<br>**Estimated total tokens:** 38k–56k for one full run including dialogue, history read, tool descriptions, results and visible agent output. | Script S1 clarification or silence, later events and missed deadlines. Test fresh conversations with persistent App state and no extra user replies. | 1–2 |
| Environment integration | Connect the print order to the signed installation sheet by panel ID. | Replay both dispatch paths, a replacement left on default settings and a missing installation scan. | 3–5 |
| Rubrics, reference and hints | Implement private event and state checks, plus a fixed content checklist for messages. Run the reference, alternative and failure cases. | Both valid paths earn 10, inactivity earns 0. Check the changed-history case separately with the changed target. | 1–2 |
| Agent rollouts and analysis | Plan one independent unhinted run and one fresh hinted run of `gpt-6.2-astra` (December 1 roster), with one fixed seed, frozen tools, settings and budget. | Qualification requires 0/1 unhinted passes and a score below 50%, then 100% with every gate on the hinted run. Disclose all attempts, costs, errors, traces and failure analysis. | 1–2 |

**Interfaces.** [Files 1.0.0](../../apps/files/tools.json), [Messages 1.0.0](../../apps/messages/tools.json), [Mail 1.3.0](../../examples/apps/mail/tools.json). Use separate agent calls for reads and writes. Verify delivery in the recipient account for required notices.

**Paperlight [#594](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/594).** The separate Environment owns stock, versioned print jobs, paper and white group, dimensions, crop, correction, gallery publication, claims, reprints, dispatch, invoices and signed installations. Use its proof and order views to review every ticket, including new jobs created for replacements. The task supplies Joelle’s records in Messages, Files and Mail. Only those records explain why the whites matter.

**Task events and evidence.** Schedule the stock changes and the hall’s rail notice. Apply transit damage only to a dispatched Low panel. A replacement needs the corresponding damage scan and a new production ticket. The courier can deliver only a booked shipment. For the April 21 sheet, accept a venue scan only for a sound, delivered panel assigned on the submitted wall map. Join the signed panel IDs to the exact production revisions and invoice. Check publication history even for a preview later removed. A missing mount stays missing.

**History.** Author the selected records in their source Apps. Count distinct local dates across sources once, using sent, received, recorded or occurrence time strictly before S1. Exclude future appointments and report invalid dates. This bounded episode calls for one proof series and the hall release cycle. Extending to 300 dates would mostly add unrelated history. Supply per-source counts and the union after loading.

- **Milestones, owners and dependencies (required):** @hello-diana will confirm the Environment interfaces above, pin the reviewed versions, build the history and event script, test the grader, then freeze and validate in this PR. Allow 2–3 weeks of active work after approval. [#271](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/271) is related work with no runtime dependency.
- **Resources and total effort (required):** 7–13 person-days. Local CPU for the text fixtures and replay. Two hosted model runs are planned. Price their input, output and reasoning allowances at the pinned provider rates and agree a cap before running. Record simulated timestamps separately from actual execution dates and duration.
- **Scope boundary and open questions (required):** One simulated account context with scoped business records. No live transactions, external contact or GUI. The estimate covers task integration. Environment implementation is separate. Demonstrate each required dependency on the actual receiver, including a failed delivery and safe retry, before validation.
- **Data provenance and privacy (required):** These scenarios and supporting records were authored for this benchmark with AI assistance. All participant names, messages and service records are fictional. No private correspondence, real account details, third-party personal data or external assets are included.
