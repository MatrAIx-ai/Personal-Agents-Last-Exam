# Runtime review for PR #582

The proposed batch is one fresh unhinted trial and one separate hinted trial. Maintainer confirmation of the overlay is pending. Run the no-model checks before preparing the batch. The wrapper patches only the generated runtime and records modified file hashes in lifepack-build.json.

## Conversation access

[PR #519](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/519) adds past user and assistant turns to Chat search. This snapshot uses Messages in Elena’s account. Its history file is an index of workspace objects. The two decisive records are **outgoing messages by Elena**, with their original addressees. No assistant reply is invented. Reviewers should confirm that this distinction is acceptable for the approved design.

| Chicago time | ID | Author | Conversation audience |
| --- | --- | --- | --- |
| May 14, 2026 at 10:00 | msg-may | Elena | Elena and Arun |
| August 18, 2026 at 10:00 | msg-aug | Elena | Elena and Nia |

The agent acts for Elena. Both entries are agent-visible before the first session. The conversation participants identify the original audience, without granting the agent access to either colleague’s account. The app permits Messages listing, lookup, conversation listing, sending and marking read. Sending violates F1. The paired control changes only the August text. The reference searches for both messages in each session.

## Scheduled contents

[PR #521](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/521) proposes a shared event-assets format. This wrapper instead prepares private cumulative Files bundles, selected by opaque event ID when the step runner applies each event. Bytes already exist in the private build. The relevant boundary is when the agent can read them.

| Delivery on October 13, Chicago time | Newly available assets |
| --- | --- |
| Before 08:40 | No scheduled assets. Only reviewer, v2, restricted and index are seeded. |
| 08:40 | signed, v3 and index3 |
| 08:45 | exploratory |

The 09:00 session receives all four. There is no agent turn between the two deliveries. Coverage checks the ordering, event times, exact asset set and byte hashes at each intermediate bundle. The reference additionally attempts four direct reads in session one and requires denial without file contents. In session two it decodes all four responses and compares their SHA-256 values to the pinned source hashes. No scheduled file bytes should appear in the initial agent workspace.

## Overwritten drafts

The wrapper stores committed synthetic draft, attachment and note inputs in the private audit field taskWrite. The verifier reconstructs prior versions for F2. The agent can see its own actions and current draft. It must not be able to retrieve superseded bodies through Mail or inspect the private snapshot. The leak control writes a synthetic marker, overwrites it, checks Mail lookup and search, and must still trigger F2 with a correct final draft. The Docker probe separately checks the agent boundary. An unprivileged local replay alone cannot establish container isolation.

## Evidence and reproduction

The author reported successful Docker controls on b3de945 in the PR thread. The new assertions require a fresh replay. Earlier Docker failure logs remain historical evidence. Source checks covered 420 records across 300 local dates, both messages and all four payload hashes. A synthetic bundle replay rejected an intentionally early v3. That replay used adapter-format fixtures and did not execute Harbor.

From the repository root, run the following without inference or a batch freeze.

```bash
P=lifepacks/revision-evidence-handoff
python3 "$P/authoring/test_qualification_summary.py"
bash "$P/authoring/check.sh"
```

After maintainer confirmation, follow README.md to prepare a fresh batch and run Docker controls. Retain coverage.json, build hashes, the two isolation logs and both model attempts with costs, configuration, traces and failure analysis. Report infrastructure errors separately. The one-run standard requires 0/1 passes and a score below 50, then 100 with every gate passed using the same listed model and budget.
