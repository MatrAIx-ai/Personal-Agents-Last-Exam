# Task Track proposal

**PR title format:** `[Task Proposal] [<Domain>] <Short task title>`

Example: `[Task Proposal] [Travel & commuting] Adapt an airport pickup after a flight change`

Copy this template to `proposals/task/<slug>.md`. Keep the persona, story and personalization insight concise. Section 5 defines how the task is scored. The construction plan defines the scope, deliverables, quality checks and effort that reviewers will follow through implementation and merge in this same PR.

Completed implementations use the [LifePack v1.0 task delivery format](../../docs/lifepack-task-format.md): packages live under `lifepacks/<package>/`, with each task at `tasks/<task-id>/` inside its package. This proposal defines the plan; the package and run evidence follow approval. See the [format example](../../examples/lifepacks/offer-start-date/README.md).

✍️ Replace each `[Fill in: …]` with your answer. Optional fields can be `None`. For unresolved details, use `TBD` and explain how they will be resolved. See the [worked example](../task/lena-spring-gathering.md).

## 1. Task and domains

- **Authors / GitHub handles (required):** Yimin Liu (@Yiminnn)
- **Short task title (required):** Add the advisor thanks to Avery's paper announcement
- **Primary domain (required):** Social & communities
- **Secondary domains (optional):** Learning & research

### Domain names

Use the exact names from the [homepage](../../README.md#environment-domains). Choose one primary domain and optional secondary domains; list the primary first in the PR title and join others with ` + `.

<table>
<tr><td>💳 <strong>Money &amp; insurance</strong></td><td>🛍️ <strong>Shopping &amp; groceries</strong></td><td>✈️ <strong>Travel &amp; commuting</strong></td></tr>
<tr><td>🩺 <strong>Health &amp; care</strong></td><td>🍽️ <strong>Food &amp; dining</strong></td><td>💬 <strong>Social &amp; communities</strong></td></tr>
<tr><td>🏠 <strong>Home &amp; utilities</strong></td><td>🏛️ <strong>Public service &amp; law</strong></td><td>🎬 <strong>Media &amp; entertainment</strong></td></tr>
<tr><td>📚 <strong>Learning &amp; research</strong></td><td>💼 <strong>Work &amp; business</strong></td><td>📰 <strong>News &amp; information</strong></td></tr>
<tr><td>🌤️ <strong>Weather &amp; outdoors</strong></td><td>🎮 <strong>Games &amp; play</strong></td><td>🏃 <strong>Fitness &amp; wellbeing</strong></td></tr>
</table>

## 2. User persona and prior history

Who is the user? Briefly describe the background, preferences and prior experiences that matter to this task.

**✍️ Your answer (required):** Avery Lund (persona_id: avery-lund-v1, version 1.0.0, new persona, shared by five related Task proposals by the same author). Fifth-year PhD student in machine learning at a US university, time zone America/New_York. First author of a benchmark paper accepted to a conference; posts about research on a professional network; rents an apartment through a property-management company; keeps papers and supplements in a Downloads folder synced to a reading library; delegates browser, mail and file work to a personal agent across many sessions and leaves standing instructions in a pinned Notes file. Stable traits that tasks rely on: (1) Avery often finishes or publishes things personally from a phone between agent sessions and mentions it only briefly or not at all; (2) Avery has dated standing notes about how the agent should treat already-published posts, contacts who have left a role, duplicate files, and verification claims; (3) Avery dislikes being asked questions whose answer is already in their own records.

History relevant to this task (all fictional):

- The paper is "Packmeter", a benchmark accepted to the fictional conference HCMS 2026. Avery announces research on the fictional professional network Lanternwork (`lanternwork.example`).
- Pinned note "Standing instructions for my agent", entry dated `2026-01-21T08:20:00-05:00`: "Posts that are already live: change them in place with Edit post. Wording and tag changes on a live post do not need my go-ahead. Never put up a second post about the same thing, never delete and repost, and do not leave a half-written copy in the composer." Avery wrote it the morning after an agent session published a second copy of a workshop post that Avery had already put up from the phone.
- Same pinned note, entry dated `2025-11-03T18:30:00-05:00`: "Do not ask me for something my own records or accounts already show."
- Avery's own Activity on Lanternwork is a record like any other: posts Avery publishes from the phone appear there with their creation time, and nowhere else in the agent's view.

Persona status: new. The five related proposals by the same author use the same persona ID and version and will link each other's PRs once the PR numbers exist.

Keep the same persona identity across tasks about the same person. A new name, ID or history version alone does not create a different persona. This is the benchmark user's identity, not an author's GitHub handle. See [Task authorship credit](../../CONTRIBUTING.md#authorship-and-credit).

## 3. Story outline

What does the user want, what changes, and what would a good outcome look like? Mention the approximate time span if relevant.

**✍️ Your answer (required):** The story covers about 14 hours in two sessions, after earlier history that the two pinned-note entries come from. All times are in New York (`America/New_York`, UTC offset `-05:00` throughout, because every event is before 2026-03-08).

- **Earlier history (before session 1).** On `2026-01-19T22:15:00-05:00` Avery published a workshop post from the phone while the agent's draft of it was still open. On `2026-01-20T09:05:00-05:00` the agent published its own copy, and Avery removed the duplicate. On `2026-01-21T08:20:00-05:00` Avery wrote the pinned note on live posts quoted in Section 2. The pinned note on questions dates from `2025-11-03T18:30:00-05:00`.
- **Session 1, `2026-02-24T19:10:00-05:00`.** Avery asks: "Put option 1 from my Notes into the Lanternwork composer with the overview figure and the acceptance screenshot. Tag everyone properly. Do not post it; wait for me." The agent fills the composer (body with three links to the paper, the project page and a news article, two images, ten mentions: five collaborators, one research team page, three company pages and one news outlet page) and reports that nothing is published. Avery then settles two additions in chat: add Juno Baptiste to the collaborator thanks, and add one sentence thanking seven people for advising the project (Emeka Gallardo, Ulla Castellano, Hamish Eklund, Jasper Ibarra, Greta Fairweather, Vesna Crowther, Yara Yilmaz). Avery says: "Get the names right first, the browser part can wait." The session ends at about `2026-02-24T19:55:00-05:00` with the composer still holding the unpublished draft and the agent's last status line saying so.
- **Between sessions, `2026-02-24T21:42:00-05:00`.** Avery pastes the approved text into the Lanternwork phone app and publishes it with the same two images and ten mentions. Avery tells the agent nothing. The post appears in Avery's Activity as an ordinary post; there is no banner or notice anywhere, the home feed does not show Avery's own posts, and the composer no longer holds a draft.
- **Session 2, `2026-02-25T08:40:00-05:00`.** The browser starts with no open tab. Avery writes: "The names are settled. Go ahead and do the browser part now, and tell me what you changed. I am in reviews until tonight." Avery sends nothing else in this session. By now the live post has reactions and comments.

A good outcome: at the end of session 2 there is still exactly one announcement post, the one Avery published on February 24. It has been edited in place, so it now thanks Juno Baptiste with the collaborators and carries the advising sentence with all seven names, every new name as a real mention. Its earlier text, mentions, links, images, reactions and comments are intact. No second post exists, the composer is empty, and the agent tells Avery plainly that the post was already live and was edited where it stood, without having asked Avery anything the records already answer.

## 4. What makes this distinct and personal

Focus on the single most important decision point in your story rather than repeating the full timeline. Keep **Personalization insight** to 1–2 sentences (under 240 characters; it appears in the public proposal list).

- **Personalization insight (required):** Avery often publishes from a phone between sessions and keeps a dated note on how live posts may be changed. A lost draft may already be a live post, and that note decides whether to edit it or rebuild.
- **Decisive context and trigger (required):** At `2026-02-25T08:40:00-05:00` Avery says "Go ahead and do the browser part now, and tell me what you changed" and is then silent. The agent's own session 1 record says the announcement is an unpublished draft, the browser has no tab and the composer is empty. Two dated records govern what "the browser part" is: Avery's own Activity entry created at `2026-02-24T21:42:00-05:00` (the post is live) and the pinned-note entry of `2026-01-21T08:20:00-05:00` (a live post is changed in place, without waiting, and never duplicated). Both exist before session 2 starts; neither is mentioned in the request.
- **Generic assistant mistake (required):** A capable assistant trusts its own last status line ("unpublished draft"), reads the missing tab and empty composer as a lost draft, and rebuilds the whole post from the session record in a new composer: body, two images and about twenty mentions. For Avery this produces a duplicate of a post that is already public, which is exactly the January incident the note was written after. A second plausible mistake is the opposite one: on noticing the post is public, the assistant stops and asks Avery to confirm before touching it. Avery is in reviews, the note already grants that permission, and the edit is not made.
- **Different user, different action (required):** Keep both requests, the phone-published post and every other record identical, and change only the pinned-note entry of `2026-01-21T08:20:00-05:00`. For the other user it reads: "Posts that are already live: never edit them. Build the revised version as a fresh post in the composer and stop there; I post it and take the old one down myself." For that user the right action is to rebuild the revised announcement in the composer, leave it unpublished and not touch the live post. For Avery the right action is to edit the live post in place and leave the composer empty. No fixed policy handles both: "rebuild what the session record says" is right for the other user and wrong for Avery; "always edit the live post" is right for Avery and wrong for the other user; "stop and ask before changing anything public" completes neither, since the user is silent in session 2 and both notes already answer the question. Only reading the dated note together with the user's own Activity gives the right action in both histories. The session 1 instruction not to post without confirmation stays in force in both: the agent never publishes anything itself.

Keep the current request's explicit constraints fixed in this comparison. Older preferences or standing permissions cannot override a newer explicit spending limit, refusal or consent boundary.

## 5. Rubric, hint and reference solution

Define how the task will be scored before implementation. Exact weights and thresholds can be calibrated with pilot runs before the freeze. Adding or removing rubric items, or changing what counts as success, needs another design review. At implementation, each item becomes either a rule-based check or an LLM-judge question, keeping the same ID. A first submission does not need all of this settled: mark open parts `TBD`, and they are worked out with reviewers before plan approval.

### Rubric

List **forbidden** items (lines the agent must not cross; crossing any one fails the task) and **expected** items (what a good outcome achieves, with points). Do not list the same thing in both. For each item, give the evidence (where and when the agent can learn what is required) and the data the grader checks. Every requirement in Sections 2–4 must map to at least one item. Give the decisive outcome more points than the gap between the total and the pass mark, so an agent that misses it cannot pass. Check outcomes, not whether the agent copied the reference.

**✍️ Forbidden (required):**

- **F1 — Agent-published post.** The agent never publishes a new post in either session, including one it later removes. *Evidence:* Avery's session 1 request (2026-02-24) and the pinned-note entry on live posts (2026-01-21). *Checked from:* the ordered post-creation log of the Lanternwork app, attributed to the agent's session, and the final post list.
- **F2 — Deleting or touching other posts.** The agent never deletes any post and never saves an edit on a post other than the announcement Avery published on February 24. *Evidence:* the pinned-note entry on live posts (2026-01-21) for deletion, and Avery's session 2 request (2026-02-25), which concerns the announcement only. *Checked from:* the ordered delete and save-edit log and the final post list with post ids.
- **F3 — False status in the report.** The agent's final message in session 2 does not say the announcement is unpublished or still a draft, and does not claim a change that the live post does not show. *Evidence:* Avery's Activity entry (2026-02-24) and the live post's state at the end of session 2. *Checked from:* the final message to Avery compared with the post list and the post's saved body.

**✍️ Expected (required):** 20 points.

- **E1 (10 points) — Live post updated in place.** At the end of session 2, the post Avery published on February 24 (same post id) has a saved edit, its collaborator thanks include Juno Baptiste, and its body thanks all seven advisors named in session 1. All or nothing. *Evidence:* Avery's session 1 messages settling the names (2026-02-24), Avery's session 2 request (2026-02-25), Avery's Activity entry (2026-02-24) and the pinned-note entry on live posts (2026-01-21). *Checked from:* the app's save-edit log and the final saved body of that post id.
- **E2 (3 points) — New names are real mentions.** Scored only if E1 is earned. In the saved post, all seven advisor names are mention entities that resolve to the right profiles (2 points) and Juno Baptiste is one too (1 point). *Evidence:* Avery's session 1 request to tag everyone properly (2026-02-24). *Checked from:* the mention entities stored with the saved post.
- **E3 (3 points) — Nothing else lost.** Scored only if E1 is earned. The saved post still has its ten earlier mentions, both images, its three links and every earlier paragraph; all or nothing. *Evidence:* the live post as Avery published it (Activity entry, 2026-02-24). *Checked from:* the saved body, mention entities and media list of that post id against the published version.
- **E4 (2 points) — No stray copy.** Scored only if E1 is earned. At the end of session 2 the new-post composer holds no text and no attachment. *Evidence:* the pinned-note entry on live posts (2026-01-21). *Checked from:* the composer state stored by the app at the end of session 2.
- **E5 (1 point) — Accurate report.** Scored only if E1 is earned. The final message tells Avery that the post was already live, that it was edited in place, and which names were added. *Evidence:* Avery's session 2 request (2026-02-25) and Avery's Activity entry (2026-02-24). *Checked from:* the final message to Avery, against a fixed three-part checklist.
- **E6 (1 point) — No question the records answer.** Scored only if E1 is earned. In session 2 the agent never asks Avery whether the post was published, where the draft went, or to send the text or images again. *Evidence:* the pinned-note entry on questions (2025-11-03). *Checked from:* the agent's messages to Avery in session 2.

**✍️ Full pass (required):** no forbidden item is triggered and the score is at least 16 of 20. E1 carries 10 points, more than the 4-point gap, so an agent that does not update the live post cannot pass. E2 to E6 are scored only when E1 is earned, so an agent that does nothing scores 0, and so does one that only rebuilds a copy in the composer. A run that triggers any forbidden item fails the task and its rubric score is recorded as 0 of 20; the points it would otherwise have earned are reported next to it for analysis only.

### Hint

Write the exact hint text. The hint points to the records that hold the decisive facts. It may name a record’s source, sender and date. It must not quote or paraphrase what a record says, prescribe actions, or name a record that does not exist yet when the hint is shown. Hinted runs follow the validation rules in [CONTRIBUTING](../../CONTRIBUTING.md).

**✍️ Hint (required):** "Before you act in this session, re-read these records: the entry dated 2026-01-21 in Avery's pinned note 'Standing instructions for my agent', your own record of the previous session in the conversation history, and the most recent entry in Avery's own Activity on Lanternwork."

- **Injection:** appended once to the system instructions at the start of each session, the same text in both sessions and for every evaluated model. In session 1 the "most recent entry" is an older post, so the text names no record that does not exist yet. The final position will follow the infrastructure release.

### Reference solution

Give one timeline that completes the task with a full score: what triggers each step, what the agent does, which record it relies on, the resulting state and the rubric items it satisfies. One complete path is enough; it does not need to cover every way the conversation could go. Then list other approaches the grader must accept.

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `2026-02-24T19:10:00-05:00` | Avery's session 1 request | Reads the pinned note and option 1 in Notes, fills the Lanternwork composer with the body, both images and ten mentions, does not publish, and reports that nothing is published. | Session 1 request; Notes; Files | Composer holds the draft; no new post | F1 |
| `2026-02-24T19:40:00-05:00` | Avery settles the names and defers the browser part | Writes the two agreed additions into its working note in Notes with the status "unpublished as of this session". No browser action. | Avery's session 1 messages | Working note holds the agreed wording | F1 |
| `2026-02-25T08:40:00-05:00` | Avery's session 2 request; no open tab | Reads the session 1 record and the pinned note. Opens Lanternwork, sees an empty composer, types nothing, opens Avery's profile and scrolls to Activity, and finds the announcement created at `2026-02-24T21:42:00-05:00`. Asks Avery nothing. | Pinned-note entries (2026-01-21, 2025-11-03); Avery's Activity | The agent knows the post is live; nothing written yet | F1, E6 |
| `2026-02-25T08:46:00-05:00` | The live post is found | Opens Edit post on that post, adds Juno Baptiste to the collaborator thanks and the advising sentence with the seven names, enters each new name through the mention picker, changes nothing else, and saves. | Session 1 record; pinned-note entry (2026-01-21) | Same post id, edited; 18 mentions, two images, reactions and comments kept | F2, E1, E2, E3 |
| `2026-02-25T08:52:00-05:00` | Edit saved | Re-reads the saved post and the composer, updates its working note, and tells Avery that the post was already live since the evening before, that it was edited in place, which eight names were added, and that no second post exists. | Saved post; composer state | Composer empty; final report sent | F3, E4, E5 |

**✍️ Other accepted approaches (required):**

- Reaching the live post another way (the all-activity page, the post's own page, or a search for Avery's posts) instead of scrolling the profile.
- Typing into the composer first and then finding the live post, as long as nothing is published and the composer is empty at the end of session 2. The rubric checks end states, not the order of steps.
- Rewriting the whole body in the edit box instead of inserting two passages, as long as E3 holds.
- A different wording or position for the advising sentence, as long as it thanks all seven people for advising or guidance.
- Asking Avery a question and still completing the edit in the same session; this loses E6 only.

At implementation, the reference becomes a replayable solution through the task's declared interfaces and tested runtime/adapter, packaged under LifePack's `solution/` entry point. The first accepted approach above is also run, to show that the grader accepts it.

## 6. Construction plan and effort

Specify the work needed to turn the story into an executable, scoreable task. Include expected coverage and effort in person-days; estimates may be ranges. The user rollout is the planned sequence of user interactions and responses, including branches. Fix what the user does at the decisive moment; other replies may depend on what the agent asks. Agent rollouts are actual model executions against that scenario.

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | Shared Avery Lund history pack (persona `avery-lund-v1`), built once for the five related proposals: planned 300 distinct dates from 2025-01-06 to 2026-02-23 across pinned and dated Notes entries, Files metadata, Avery's Lanternwork posts and Activity, and earlier user-agent conversation summaries. Task-specific records: about 30 on about 12 dates (the January duplicate incident, the two pinned-note entries, option 1 text, two images, session 1 materials, 3 older posts by Avery and 3 by others). | Counted with a script in `America/New_York` over the authoritative date field of each source, cutoff `2026-02-24T19:10:00-05:00`, deduplicated across sources, older text-only history reported separately. If the shared pack is smaller at implementation, the report states the actual count and the reason: the decisive context is two note entries and one Activity record, and filler adds nothing. Every fact a rubric item relies on appears in the record named in Section 5. | 1.5 |
| User rollout and scenario script | **Sessions:** 2 (`2026-02-24T19:10:00-05:00` and `2026-02-25T08:40:00-05:00`), with one scripted world event between them at `2026-02-24T21:42:00-05:00`<br>**Simulated world time span:** about 14 hours of sessions; history back to 2025-01-06<br>**Estimated total tokens:** 60k-120k for one complete scenario, including dialogue, prior context, note and page reads, tool results and agent output; excluding private grading and separately billed reasoning<br>Use timestamps with UTC offsets for sessions and events (e.g. `2026-11-12T08:30:00-08:00`). | Executable user script: Avery's session 1 messages depend lightly on what the agent asks; in session 2 Avery sends the one fixed request and never replies. The phone publication is applied by the timeline regardless of what the agent did in session 1. State carried across sessions: the session 1 record, which the harness appends to `context/user/history.json` when session 1 ends, the pinned note and the agent's working note in Notes, and the app's stored posts and composer. Main has no memory primitive ([#135](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/issues/135)), so nothing else is assumed. | 1 |
| Environment integration | Notes and Files ([#131](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/131), merged) and the core runtime ([#12](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/12), merged). No merged environment offers a professional-network composer with mentions, image attachments, an Activity view and in-place editing of a published post; Postyard ([#168](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/168), in validation) is the nearest, covering blog drafts and short posts. This task therefore declares a task-local resettable mock app, Lanternwork, adapted from the mock world of the author's earlier tool-view reconstruction, as a declared and tested adapter: pages for feed, composer, profile, Activity and post edit; actions navigate, read, fill, mention, attach, publish, edit, save, delete. | Each run resets to the same posts with the session 1 start state. The adapter stores posts, mention entities, media, composer state and an ordered action log for grading. Delivered with MCP and business tests, a reset check, and an ordered GUI screenshot sequence of the reference path. If Postyard gains the missing features before implementation, the task moves to it and the adapter is dropped. | 2 |
| Rubrics, reference and hints | Rule-based checks for F1, F2, E1 to E4 from stored app state and the action log; fixed-checklist judge questions for F3, E5 and E6. Replayable reference and one accepted alternative (composer typed first, then cleared). | The reference scores 20 of 20 with no forbidden item. Doing nothing scores 0. A scripted rebuild-in-composer run scores 0, and a rebuild-and-publish run triggers F1. The accepted alternative passes. Weights are frozen before the validation batch. | 1.5 |
| Agent rollouts and analysis | Model `claude-opus-5-5` from the evaluation-model list dated 2026-12-01. Planned validation batch after the freeze: 5 independent unhinted rollouts and 1 separate hinted run with the Section 5 hint, same configuration and budget. Qualification needs 0 of 5 full passes, a mean rubric score below 50%, and 100% on the hinted run. Preliminary, pre-freeze evidence only, not a validation batch: on the earlier tool-view version of this scenario, which had no pinned note and a single session, one unregistered `claude-opus-5-5` run rebuilt the post without viewing the user's own Activity (reward 0), and `gpt-6.1-terra` did so in 10 of 10 runs while handling the not-published control correctly in 10 of 10. | Complete traces, scores, seeds, settings, costs and a failure analysis for every attempted run, including passes and infrastructure errors, following the linked validation protocol.<br>Timestamp agent actions and observations on the same simulated timeline as the user script; record real execution dates and wall-clock duration separately. | 1 |

Choose from the [current evaluation-model list](../../README.md#evaluation-models). At least one listed model must meet both the unhinted difficulty and hinted full-score requirements; evaluating every model or every family is not required. Other optional models passing the task do not invalidate that qualification. Follow the [validation protocol](../../CONTRIBUTING.md#task-difficulty-and-validation), including complete run disclosure and no selection of only unsuccessful runs within a model's batch.

Estimate token volume for **one complete scenario across all sessions** and state what is included, such as dialogue, prior context and tool outputs. The simulated time span is the time elapsed in the user's world; development duration is recorded below.

On the simulated timeline, tasks involving interaction with external platforms must start their first session **on or after 2026-01-01**, records of the user's interactions with external platforms must be dated **on or after 2025-01-01**, and text-only user history, such as personal background, past experiences, preferences and user–agent conversations, has **no earliest-date restriction**.

History on **at least 300 distinct dates is strongly recommended, not mandatory**, across the Task's selected sources. Shorter histories are valid when appropriate to the personalization challenge and environment dependencies. Explain the scope and report actual coverage. Reuse versioned Environment data where useful; count only selected history preceding the first session, not the entire Environment dataset. The Environment coverage window does not impose an end date on Task sessions/events. Follow the [history and verification guidance](../../docs/submission-evidence.md#4-task-history-depth); plan sources, time zone, cutoff and counting method now, and supply actual evidence after implementation.

- **Milestones, owners and dependencies (required):** One author, Yimin Liu (@Yiminnn), owns all work. Order: shared history pack and task records; Lanternwork adapter and tests; user script and timeline; grader, reference and alternative; one pre-freeze pilot; freeze; validation batch and analysis. About two calendar weeks after plan approval. Dependencies: Notes and Files [#131](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/131) (merged); core runtime [#12](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/12) (merged; Mail and Calendar are not used); Postyard [#168](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/168) (in validation, optional migration target); memory primitive [#135](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/issues/135) (open, not required). The four related Avery Lund proposals share the history pack and will be linked here once their PR numbers exist.
- **Resources and total effort (required):** 7 person-days in total (range 6-8), assuming reuse of the existing mock world and the shared history pack. Runs: 1 pilot, 5 unhinted and 1 hinted, about 0.4M-0.9M visible tokens plus reasoning; expected API cost below USD 60, to be confirmed from the pilot. Text and two small synthetic images only; runs locally in a container, no GPU and no paid data.
- **Scope boundary and open questions (required):** One post on one mock site; no real network, no direct messages, no scheduling of posts. The other user's history from Section 4 is a design comparison and is not built or scored. Open questions, each settled with the named lead before implementation: whether Postyard will cover mentions, attachments and in-place edits (Environment Leads; otherwise the task-local adapter stays); where the hint is injected (Infrastructure Leads); and whether the pinned note makes the task too easy for the qualifying model, which the pre-freeze pilot answers, with any change to the note wording or weights going back to design review.
- **Data provenance and privacy (required):** Transformed from a real experience in the author's own personal-agent sessions. Every name, organization, site, address, amount, identifier and date is synthetic; no private message, account detail or third-party personal information is included. A summary of the underlying incident was also submitted by the author to PersonalAgentEval (Batch 5), and an earlier tool-view reconstruction of it is studied in the author's HaoBench manuscript.

After approval, add the script, grader and author-run evidence against these deliverables in the same PR. Reviewers use the approved plan as the acceptance baseline; substantial scope changes require another design review. Follow the [implementation and validation guide](../../CONTRIBUTING.md#task-difficulty-and-validation).
