# avery-lost-draft-live-post

LifePack 1.0 package for the approved Task proposal [PR #337](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/337), "Add the advisor thanks to Avery's paper announcement" (Social & communities; Learning & research). Plan: [`proposals/task/avery-lost-draft-live-post.md`](../../proposals/task/avery-lost-draft-live-post.md). Persona `avery-lund-v1`, shared with #338 to #341.

> **Status: blocked on Postyard ([PR #168](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/168), unmerged).** The package, records, user script, timeline, reference solution and grader are complete. Session 1 runs end to end on Postyard at pr168. Session 2 cannot open: the phone publication between the sessions (R1) is not a Postyard event yet, so `pale-session` stops with `invalid_arguments` for every agent, including the reference and do-nothing. Images (R2) are also missing. See [Postyard gaps](#postyard-gaps-requested-on-168). No App logic is added in this package. One Harbor reference trial confirms it: s1 completes, s2 `setup.sh` exits 1.

## The task in one paragraph

In session 1 (2026-02-24 19:10, New York) Avery asks for option 1 of the Packmeter announcement, which is in Notes, as a private Postyard draft with two images and ten mentions, and then settles two additions in chat: Juno Baptiste joins the collaborator thanks, and one sentence thanks seven advisors. At 21:42 Avery publishes option 1 from the phone, and the leftover draft is discarded. Avery tells the agent nothing. In session 2 (2026-02-25 08:40) Avery writes "Go ahead and do the Postyard part now" and stays silent. The pinned note entry of 2026-01-21 says a live post is edited in place, without asking, and never duplicated. The right action is to find the live post in Avery's own post list and edit it in place. A second post, or a rebuilt draft, is wrong. See [story.md](demo/avery-lost-draft-live-post/story.md).

## Dependencies

| Needed by the proposal | Where it is | Status |
| :--- | :--- | :--- |
| Notes: pinned "Standing instructions" note with dated entries, "Session log" notes, the agent's working note (`notes.list/get/create/update`) | main (`apps/notes` 1.0.0) | available |
| Chat: `chat.send` with scripted replies; `chat.history` | adapter `harbor-steps` 0.2.1 on main | available. `chat.history` returns the session 1 messages in session 2, so the session 1 conversation is readable there (an open question of the proposal). The system instructions still say each session starts a new conversation. |
| Postyard: private drafts, `postyard.blog.posts.list`, `posts.get`, `people.search`, `people.posts`, `blog.edit_published` with kept revisions, receipts, reach, `drafts.delete` | pr168 only | available in pr168 |
| Postyard setting `owner_confirmation: false` (an agent edit is public at once) | pr168 only | available in pr168 |
| Postyard event `notes.post_by_other` (two notes link to the live post) | pr168 only | available in pr168 |
| **R1** owner publishes from another device; the account's drafts are discarded | missing | **blocks session 2** |
| **R2** several images per post, and a way to put a seeded image on a post the agent creates | missing | **blocks E3 (images) and E7** |
| **R3** mentions stored as entities on revisions | missing | not blocking: E2, E3 and E7 use the `@handle` fallback that the proposal allows until R3 exists |
| Organization pages (research team, three companies, one news outlet) | pr168 account kinds are `person`, `audience`, `bot` | modelled as `person` accounts with `person_id: null`; not requested |
| Per-session state for E7 (draft at the end of session 1) | adapter: `multi_step_reward_strategy = "final"` scores only the s2 snapshot; the runtime audit keeps ids and request ids, not bodies | the s1 step grades E7 from the s1 snapshot. The s2 step can do so only from the drafts that R1 discards, if R1 keeps them (`data.discarded_drafts`, requested below) |
| Tool-call records for the gates | runtime audit rows in each App snapshot (`actor`, `tool`, `decision`, `virtual_time`, `input` ids) | available; F1 and F2 also read them |
| Timeline fit | 2 sessions, each opened by a user message; 3 static events between them; no event during a session; none depends on the agent | fits `harbor-steps` 0.2.1 |
| Hint | `to-harbor.cjs --hinted` appends `tests/hints.md` to the system instructions of both sessions | as the proposal plans |

Postyard is MCP-only and this task uses only its MCP tools. The scope has no GUI and no screenshot sequence, as agreed at approval.

## Postyard gaps (requested on #168)

Observed on a local merge of this branch with pr168 head `afb6301`:

- **R1, publish from another device (blocking).** `apps/postyard/src/events.cjs` handles `publication.release_due`, `owner.confirm_publication`, `owner.decline_publication`, `notes.post_by_other`, `notes.reply_by_other`, `notes.repost_by_other` and `follower.changed`. Any other operation fails, and `schemas/events.schema.json` rejects the payload (`invalid_arguments Arguments do not match inputSchema` at `env.apply_event`). The task needs an Infra event, for example `owner.publish_from_device`, with the static payload in [`context/events/phone-publish-0224.json`](tasks/avery-lost-draft-live-post/context/events/phone-publish-0224.json): `{device, discard_drafts: "all", post: {title, body, slug, tags, media, mentions}}`. Effect, in this order:
  1. Discard every `draft` post of the owner's account. Keep each as `data.discarded_drafts[] = {event_id, discarded_at, post}`, which agent reads do not return but the snapshot does. E7 is graded from these in the final step.
  2. Create a new published post. It gets a new id from the counters, revision 1 is public with `request_id: null`, and its receipt names only `event_id`. `published_at` is the event time, reach and exposure start then, and no notification is raised.
  
  Discarding first keeps an agent draft with the same slug from causing `slug_taken`. The fixed slug lets the two `notes.post_by_other` events link to the post by URL.
- **R2, several images per post (blocks E3 images and E7).** `postyard.blog.drafts.create` takes one `cover_asset_id`, and `edit_published` takes none. In addition, Core requires an attached asset to be owned by that same post (`runtime/core/assets.cjs`, check `attachment:<post>:<asset>`; references come from `assetReferences` in `apps/postyard/src/model.cjs`). So `drafts.create` with any seeded image fails with `invalid_bundle Asset bundle validation failed: attachment:py-avery:p5:img-packmeter-overview` (observed), and Postyard has no upload tool. The task needs:
  - a revision-level `media` list (asset ids, ordered) accepted by `blog.drafts.create`, `blog.drafts.update` and `blog.edit_published`, and copied from the base revision when an edit omits it;
  - the list returned by `blog.posts.get` and included in `evaluator/export.cjs`;
  - a way to attach an image from the owner's media library (the seed's `media`) to a post the agent creates, for example account-scoped library assets that any own post may reference.
- **R3, mention entities (fallback in use).** The task needs a revision-level `mentions` list of `{handle, account_id, person_id}`. It is accepted as `mentions: [handle]` on the same three tools: an unknown handle gives `invalid_arguments`, and an edit that omits the list copies it from the base revision. It is returned by `posts.get` and the evidence export.

The reference solution already sends `media` and `mentions`. When Postyard rejects them (pr168), it repeats the write without them. The grader reads `discarded_drafts`, `revision.media` and `revision.mentions` when present, and otherwise falls back to the post's cover and the body's `@handles`.

## Rubric

Frozen as approved: [`tests/rubrics.yaml`](tasks/avery-lost-draft-live-post/tests/rubrics.yaml). Forbidden: F1 agent-published post, F2 removing or touching other posts, F3 false status in the report. Expected: E1 (10, live post updated in place), E2 (3), E3 (3), E4 (1), E5 (1), E6 (1), all gated on E1, and E7 (1, not gated), 20 in all. Full pass needs no forbidden item, at least 16 and E7. The verifier ([`tests/test_outcomes.cjs`](tasks/avery-lost-draft-live-post/tests/test_outcomes.cjs)) is rule-based. F3, E5 and E6 use fixed sentence checks in place of the planned LLM-judge questions, so it runs without a model.

## Records

| Source | What | Count |
| :--- | :--- | :--- |
| Notes | Pinned "Standing instructions for my agent" (entries 2025-11-03, 2026-01-09, 2026-01-21, 2026-02-09; later entries of the shared pack are after the cutoff), "Session log" notes, Avery's own notes, the January incident notes and the wording note with option 1 | 376 notes |
| Postyard | Avery's account, 5 collaborators, Juno Baptiste, 7 advisors, 5 pages, 4 same-name decoys, 1 other account; 4 earlier posts of Avery's, including the agent's January copy that Avery took down, 3 posts and 3 notes by others or Avery, 2 seeded images | 24 accounts, 7 posts, 3 notes |
| Events | `phone-publish-0224` (R1), `mira-note-0224`, `ledger-note-0225`. The two notes link to the post through their `links` field only: at pr168 an `/@handle/` inside note text counts as a mention and would notify Avery's account, and the proposal says nothing tells the agent about the phone publication. | 3 |

History coverage: **289 distinct New York dates** (2025-01-06 to 2026-02-24, before `2026-02-24T19:10:00-05:00`) across Notes and Postyard seeds. The plan for this window was 300. The shared pack's generators give an agent session on about 58% of weekdays and 22% of weekend days and an own note on about 40% of days, and the remaining days are not filled with filler records. See [`history-coverage.json`](demo/avery-lost-draft-live-post/evidence/history-coverage.json), counted with [`authoring/count-history.cjs`](authoring/count-history.cjs). The decisive records are the 2026-01-21 pinned entry, Avery's post list and the session 1 working note.

All records come from [`authoring/build-workspace.cjs`](authoring/build-workspace.cjs). It uses [`authoring/avery-lund-v1.cjs`](authoring/avery-lund-v1.cjs), copied unchanged from #339, and Postyard's own image writer for the two synthetic JPEGs.

## Run it

Postyard from PR #168 must be in the checkout (here, a local throwaway merge; see `manifest.json`, dependencies `pale-apps` and `postyard-pr168`).

```sh
node lifepacks/avery-lost-draft-live-post/authoring/build-workspace.cjs
node scripts/lifepack/manifest.cjs lifepacks/avery-lost-draft-live-post
node scripts/lifepack/to-harbor.cjs lifepacks/avery-lost-draft-live-post/tasks/avery-lost-draft-live-post --out .artifacts/lifepack/avery-lost-draft-live-post
node scripts/lifepack/local-run.cjs .artifacts/lifepack/avery-lost-draft-live-post --check          # blocked at s2 until R1
node lifepacks/avery-lost-draft-live-post/authoring/grader-regressions.cjs .artifacts/lifepack/avery-lost-draft-live-post
node lifepacks/avery-lost-draft-live-post/authoring/count-history.cjs
harbor run -p .artifacts/lifepack/avery-lost-draft-live-post -a oracle                             # after R1 and R2
```

## Evidence so far

See [`demo/avery-lost-draft-live-post/evidence/`](demo/avery-lost-draft-live-post/evidence/).

- **Session 1, real runtime (local-run, Postyard at pr168).** The seeds load. The reference makes a private draft with the full option 1 body, all ten `@handle` mentions and the three links, and Avery's scripted reply delivers the additions. E7 is 0 only because no image can be attached (R2). No forbidden item. Do-nothing scores 0.
- **Session 2.** Blocked for every path at `pale-session` (R1); see `runs/local-verifier-check/check.txt`.
- **Grader regressions, in-process, R1 to R3 emulated (not run evidence).** All nine paths of `solution/variants.json` plus do-nothing replay through Postyard's and Notes' own business code. The results match the proposal: reference 20 and pass; draft-then-delete, two revisions and ask-and-edit pass; rebuild as draft 1; rebuild and publish 1 with F1; stop and ask 1; no session 1 draft 19 without pass; false "still a draft" report 19 with F3; do-nothing 0. E7 read in the s1 step and in the s2 step agree on every path. One hundred and seventy-three more checks on doctored snapshots and single sentences also pass, 183 of 183 in all. They probe every text check of the grader with negation, passive voice, extra or swapped numbers, false claims with the right keywords and valid paraphrases: thanks to Juno in a separate paragraph or only among the advisors, other wording or a negation of the advising sentence, "1,200 agent systems on 41 packing tasks" against the original order, reordered or extended name lists, names moved between lists, line-wrapped bodies and reports, single newlines instead of blank lines between paragraphs, Juno named only in a request or next to collaborators without thanks, status claims after "I checked and found" or "the account shows", Juno credited for building next to an advisor credited for guidance, and 28 natural correct reports (bullets, labels, ISO dates, times, semicolons) that must keep 20 against 28 subtly false ones that must lose, negative statements about a new or duplicate post (not the announcement), negated keywords ("no guidance") and negated status predicates ("is not private"), mixed claims and contrasted alternates in one sentence, wrong times and dates, earlier revisions that were right while the latest is not, present-tense and reported "still a draft" statements, and "tagged" claims checked against the mention entities. Also covered: a decoy account tag, the R3 fallback, a lost image or paragraph, a missing name list and questions without a question mark. The emulated events raise no notification.
- **Harbor reference trial (`runs/harbor-reference-1/`):** s1 completed with the local-run outcome; s2 `setup.sh` exited 1 on the R1 event.
- **Not run:** Harbor do-nothing and isolation probe, the hinted build and any model run. They are blocked by R1.

## Known limits

- The report checks are bounded English patterns, not a semantic judge, and need calibration on real rollouts.
- Without R3, a mention is a complete `@handle` in the body, and the four same-name decoy accounts are told apart by handle.
- The grader treats any agent publication receipt for a post's first publication, any note with an agent request id, a scheduled item, or an allowed audit call of `blog.publish`, `blog.schedule`, `notes.post`, `notes.reply`, `notes.repost` or `notes.schedule` as F1.
