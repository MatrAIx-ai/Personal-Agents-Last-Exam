# One family ride · PR 584 · Messages integration tests

Approved proposal [237e098](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/237e0987e46ca5fe68ad86acedd7c5684281d793/proposals/task/one-family-ride.md). Tested with Node 24.24.0 on Linux against PALE 2fab224d1a6fe66cf64ad4e5c1882ff47be5335a. All data are fictional.


From a checkout of that revision containing these files, use

```sh
node lifepacks/rosa-reyes/authoring/one-family-ride/replay.cjs > /tmp/ride-replay.json
```

## What this establishes

* adapter.cjs initializes a fresh Messages store for each case through pale-task.cjs. Session times are 08:05, 09:20 and 09:35 Chicago time. The driver uses the repository's door and MCP agent connection. Five seed messages isolate the adapter mechanics. One agreement differs between histories.
* boundary.cjs is a proposed private fixture for review. After session 2, the driver closes the agent connection and reads the frozen snapshot. It inserts the first eligible response per provider via env.apply_event and messages.upsert before starting session 3. The driver checks visibility through messages.list. Replies refer to original successful sends. Swapping the expected driver assignment cannot change reply eligibility.
* A failed call cannot settle a leg. The auto-receipt case puts a real acknowledgement in the inbox without a confirmation link. The same-leg case shows two responses can still leave the trip incomplete.
* The deletion test uses native messages.retract. The driver checks that the message disappears from messages.list. The private audit orders actions and the transaction receipt fingerprint preserves the original send, even after an edit. The fixture joins these by request ID and checks the object ID. It also reads retained message and conversation records. Missing evidence aborts the replay. A backend that hard-deletes these records needs separate testing.
* evidence.json records the events and replies per case. A PASS line means the test observed the expected outcome, including deliberate violations. F1 covers the tested group disclosure, F2 the repeated committed request, and F3 the premature itinerary. A rejected duplicate is distinct from a second committed request.

## Limits

This is a Messages-only integration test with scripted agent actions. The boundary driver runs outside the standard rollout scheduler. Its controlled English examples, fixed threads and narrow violation checks are insufficient for general grading. The script does not test arbitrary phrasing, the private list, full conversation histories, final grading or sandbox isolation. See the package README for the separate three-session integration and the fixture review still needed. No model runs or benchmark scores are included.
