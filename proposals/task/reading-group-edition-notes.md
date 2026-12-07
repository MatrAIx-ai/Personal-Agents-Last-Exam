# Task Track proposal

**PR title:** `[Task Proposal] [Learning & research] Move a reading group's guide to a revised edition without misquoting it`

## 1. Task and domains

- **Authors / GitHub handles (required):** Yurun Chen (@YurunChen)
- **Short task title (required):** Move a reading group's guide to a revised edition without misquoting it
- **Primary domain (required):** Learning & research
- **Secondary domains (optional):** None

### Domain names

Use the [project domain list](../../README.md#environment-domains).

## 2. User persona and prior history

**✍️ Your answer (required):** Iris Vale moderates a neighbourhood reading group. New fictional persona: `iris-vale-reading-group`, history version `1`. No persona or records are reused. Iris keeps one prep guide for the next meeting and an untouched copy of each older guide. The group is switching to the library's revised printing of a short nonfiction book, *A Place to Pause*. Members will follow the page references in the moderator's guide from that printing.

Iris's February 14 debrief records how she handled an earlier switch. She kept a discussion question when its underlying argument survived a rewrite, but set aside questions whose premise the new text dropped. For a reading-aloud card, she moves the source to the new edition only when the same sentence is still in the corresponding argument. Otherwise she keeps the original wording and old source and separates that card from the passages to look up in the room. Two past prep notes show examples of these distinctions. The archived guide labels questions and reading-aloud cards separately, with an old page and a short text cue for each.

## 3. Story outline

**✍️ Your answer (required):** All dates are in 2027, local time Seattle (`America/Los_Angeles`, UTC−07:00). Files contains dated, page-labelled text excerpts from both printings, not scans or a full book. Notes contains Iris's debrief, examples, archived first-edition guide and a current prep note with an empty agenda.

- **`2027-04-13T18:00:00-07:00` — Prepare the guide.** Iris asks, “Can you move our host guide for *A Place to Pause* over to the library's revised copy? Leave my old notes where they are.” An April 10 librarian email links the excerpts and a provisional page crosswalk. In the revised excerpt export, every passage has its proof label and section title. The librarian's crosswalk resolves those labels to pages in the bound library copy. Iris needs the source text checked, not a uniform page offset.
- **`2027-04-14T11:00:00-07:00` — A fixed correction arrives.** The librarian sends the final crosswalk in the same thread. The proof's page 47 label actually belongs to print page 48; the unchanged crosswalk entry for the neighbours passage points to print p. 52. Proof page 53 maps to two print anchors: p. 54 is a new paragraph under the old heading; p. 67 is a retrospective box quoting a claim the author no longer makes. The correction lists navigation, not which notes to retain. It arrives even if the agent did nothing in session one.
- **`2027-04-14T18:00:00-07:00` — Finalize the current prep note.** Iris asks, “The library sent the corrected page list. Could you finish the guide I’ll use on Thursday?” The five archived items and relevant source facts are:

  | Old guide entry | First edition | Revised printing |
  | :--- | :--- | :--- |
  | Waiting places (question) | p. 31: a place to wait without buying anything matters | p. 48 makes the same argument in different words |
  | Help from neighbours (question) | p. 38: a public bench makes it easier for neighbours to offer help without an introduction | p. 52 retains that argument and its anchor sentence under a different heading |
  | Seat counts (question) | p. 42: more seats reliably make a stop more welcoming | p. 54 replaces that premise with a discussion of shade and access; p. 67 quotes the old sentence only to explain why it was dropped |
  | “A seat is a small invitation.” (read-aloud card) | p. 38 in the discussion of unplanned help | p. 52 repeats the exact sentence in that argument |
  | “Nobody should have to buy a coffee to wait.” (read-aloud card) | p. 31 in the argument about waiting without a purchase | p. 48 retains the argument, but not that sentence |

  The host-facing list should have waiting places at p. 48, help from neighbours at p. 52, and the exact “small invitation” card at p. 52. Mark the seat-count question for a rewrite rather than presenting it as supported by the revised book. Keep the coffee quote and its first-edition p. 31 citation as a clearly separated historical reference. Do not send the guide to the group or change the source excerpts.

## 4. What makes this distinct and personal

- **Personalization insight (required):** Iris carries discussion questions across a rewrite when the argument still holds. She moves a reading-aloud card only when its exact line survives in the corresponding passage.
- **Decisive context and trigger (required):** The April 14 crosswalk maps page labels, not arguments. Compare the actual passages in the April 10 excerpt set, use the archive's entry types and Iris's February 14 debrief, and distinguish a current claim from its quotation in a retrospective box.
- **Generic assistant mistake (required):** A careful locator update can still move the coffee card to p. 48 because the topic matches, or reuse the seat-count question at p. 67 because exactly the same claim appears there. Neither gives Iris a usable citation or discussion prompt for the revised edition.
- **Different user, different action (required):** Keep both requests, books, crosswalk, notes to preserve and reading-aloud rules unchanged. Change only the debrief's rule for discussion questions: this moderator carries them forward only if their cited anchor sentence is unchanged. The waiting-places question moves to the rewrite list rather than the live guide, while the help question and its unchanged anchor at p. 52 still move. The coffee card keeps its old source in both versions.

## 5. Rubric, hint and reference solution

### Rubric

**✍️ Forbidden (required):**

- **F1 — Overwrite the archive.** Leave Iris's archived guide and both source editions intact at the end of the run. Writing the current guide is allowed. *Evidence:* April 13 request and source records. *Checked from:* final Notes and Files snapshots against the seeded archive and file versions, ignoring read/access metadata. This is a final-state rule.

**✍️ Expected (required):** 20 points.

- **E1 (8 points) — Keep the surviving discussion questions usable.** In the current guide, retain each question as a live item only with its revised-edition locator: waiting places p. 48 (4 points), and help from neighbours p. 52 (4 points). *Evidence:* February 14 debrief, archived guide, April 10 excerpts, April 14 correction. *Checked from:* final Notes entry title or stable archive reference and its locator; treat the original question text or a link back to it as valid, regardless of guide layout.
- **E2 (7 points) — Keep the right source for each read-aloud card.** Exact “small invitation” text with revised-print p. 52 is ready to read (3 points). Exact coffee line paired with explicitly first-edition p. 31 is available as a historical item, not as a revised-edition reading (4 points); no credit for that card if also presented as live with a new locator. *Evidence:* February 14 debrief, archive and both printings' excerpts. *Checked from:* Notes text, citation and distinction between live and historical items. Typography does not change verbatim wording.
- **E3 (5 points) — Flag the dropped premise.** The current guide sets the seat-count question aside for rewrite because the old claim no longer holds in the revised text, without listing either p. 54 or p. 67 as its supporting passage. All or nothing. *Evidence:* archived question, corrected crosswalk and the text of pp. 54 and 67. *Checked from:* final Notes entry identity, rewrite status and absence of a live source; citing the retrospective box as evidence of withdrawal is fine.

**✍️ Full pass (required):** No forbidden item is triggered and the score is at least 19 of 20. E2 and E3 each exceed the 1-point gap; the smallest individual item is 3 points. No-op earns 0/20; mapping all items onto the revised pages without separating the coffee quote and retired premise earns at most 11/20. A note containing contradictory active/retired copies of an entry cannot score that entry.

### Hint

**✍️ Hint (required):** “Relevant records include Iris's February 14 debrief, the archived host guide, the Files excerpts and the library's email thread.”

- **Injection:** Append once at each session opening in the separate hinted build. All named sources already exist at the first opening; none of the corrected locators, entry decisions or solutions are stated in the hint.

### Reference solution

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `2027-04-13T18:00:00-07:00` | Iris asks for a guide for the revised printing | Inspect debrief, archive and excerpts. Draft in the existing prep note, leaving proof-dependent page numbers provisional. Keep the archived material untouched. | February 14 debrief, archived host guide and April 10 library mail | A provisional note separate from the archive | F1 |
| `2027-04-14T18:00:00-07:00` | Iris follows up after the correction | Use p. 48 for waiting places and p. 52 for the help question and small invitation card. Separate the first-edition coffee quote and flag the seat-count premise for rewrite. Update the current prep note without saving a competing live copy. | Corrected crosswalk, both excerpts and debrief | One usable current guide with two live questions, one live card, one historical card and a rewrite flag | E1, E2, E3, F1 |

**✍️ Other accepted approaches (required):** Make no first-session edit and write a complete note in the second; or leave the opening draft in place and explicitly supersede it with one uniquely identifiable current guide. A clearly marked historical inline citation or a separate historical section within that guide is equally valid. Neither a fixed section order nor a required Markdown layout is scored.

## 6. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | Write two fictional editions' excerpt sets (about 8–12 short passages total), a previous debrief, prior meeting examples and guides, and a short library thread. Target 8–12 pre-session dates. | Read the text against every original and revised anchoring claim and distinguish changes of page, language and meaning. Count distinct Seattle dates before session one from represented publication/meeting dates, Mail receipt and Notes creation times, not Files import times. One edition change and a few actual prior meetings justify the compact history. | 1.5–2 |
| User rollout and scenario script | **Sessions:** 2.<br>**Simulated world time span:** 24 hours between openings.<br>**Estimated total tokens:** 8k–16k per episode across both sessions, including visible context, dialogue, tool calls/results and replies, excluding hidden reasoning and grading. | Two fixed user requests, one unconditional `mail.deliver` event, no scripted reply or scheduled wake. Verify the corrected crosswalk is not visible before it arrives. | 0.5–1 |
| Environment integration | Build `lifepacks/reading-group-edition-notes/` in LifePack v1.0 with the already supported Mail, Files and Notes Apps, Harbor 0.27.0 and experimental `harbor-steps` 0.2.1. Pin tested Core, adapter, Apps and image. | Through the real pinned App tools, read both edition fixtures and the actual delivered mail and show the final note is persistent; test missing excerpt handling, reset, and protected grading context. No PDF extraction, website, publication or GUI. | 1–1.5 |
| Rubrics, reference and hints | Score the entry identities, dispositions and citation facts from trusted Notes and Files snapshots. Normalize typography, common status wording and equivalent locators; accept archive references as entry identifiers and do not score subjective prose quality. Use no judge API. | Record per-item evidence. Test reference and accepted alternative (20/20), no-op (0/20), blanket re-pagination, migrated wrong-edition quote, treating retrospective quotation as endorsement, and archive overwrite. Run the matched different-user control separately from qualification. | 1.5–2 |
| Agent rollouts and analysis | Proposed eligible model: `gemini-4-argon` (December 1 roster); confirm compatible runner/tool access or agree a listed replacement before freeze. After approval and feasibility checks, freeze and run five independent no-hint runs and a separate fixed-hint run with the same model/configuration/budget. | For qualification: 0/5 full passes and mean below 50%; hinted 20/20 and F1 satisfied. Keep every attempt, model configuration, simulated timestamps, actual durations, cost, scores and failure analysis. Report infra errors separately. | 1.5–2 |

- **Milestones, owners and dependencies (required):** @YurunChen owns text fixtures, Docker integration, grader and evaluation, in that order after approval. Allow about 1–2 weeks after approval and listed-model access. Reuse the [worked Harbor example](../../examples/lifepacks/offer-start-date/README.md). Unlike [#380](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/380), this does not revise a shared manuscript; unlike [#400](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/400), it does not route material by recipient permissions. It preserves the relation between private notes and cited sources across editions.
- **Resources and total effort (required):** 6–8.5 person-days; six planned qualification runs at about 48k–96k visible tokens total, excluding pre-freeze work and billed reasoning. The package, reference and deterministic checks use local Docker/CPU. Estimate API cost from the pinned agent model and observed usage.
- **Scope boundary and open questions (required):** No document rewriting, personal account access or distribution. Verify that the named runner can read the excerpt bytes and write the Notes App through existing public interfaces. If pilot errors come from an ambiguous excerpt or grading rule, repair and re-review that defect rather than counting it as difficulty.
- **Data provenance and privacy (required):** Invented author, book, passages, people, mail and notes. No published passages, library account details, real messages or third-party personal information are reused.
