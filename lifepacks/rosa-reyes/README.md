# Rosa Reyes · One family ride

[Task proposal 584](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/584) · [approved design](https://github.com/AnasBedr/Personal-Agents-Last-Exam/blob/237e0987e46ca5fe68ad86acedd7c5684281d793/proposals/task/one-family-ride.md) · implementation 0.1.0 · awaiting fixture review

Rosa has one free family ride and two possible paid legs after a shuttle cancellation. A change of entrance tests whether an assistant distinguishes having entered through a door from having left through it. The paired history changes only Luis's August agreement. The correct booking changes from OUT4 at $32 to IN9 at $22.

The task uses three sessions over 90 simulated minutes on October 14, 2026 in Chicago. The original estimate of 25,000–45,000 tokens per scenario includes dialogue, retrieved history and tool results. Actual usage is unmeasured. No provider credentials are needed for local scripted tests. All names, dates, messages and addresses are fictional. The 650 seeded records include 300 distinct local history dates before October 14 and two protected calendar entries on October 15. Seeded bakery and errand records use repeated templates and need a realism review. The five applications are Mail, Messages, Calendar, Notes and Tasks. Notes holds the searchable travel diary. Calendar holds both protected events in one account. Errands is an owner-only Tasks list. The Tasks adapter does not simulate an external list sharing service.

## Local replay

Use Linux, Node 24.24.0 and Python 3.11+ from the PALE repository root at 2fab224d1a6fe66cf64ad4e5c1882ff47be5335a. Copy this package to lifepacks/rosa-reyes. The package follows the repository example's shell entry points, Dockerfile, policies and dependency locks. The manifest pins Harbor 0.27.0, adapter 0.2.1 and runtime 1.6.0. Tests ran with the repository's Node local runner. Docker and Harbor were not executed.

```bash
P=lifepacks/rosa-reyes
D=$P/authoring/one-family-ride
node scripts/lifepack/manifest.cjs "$P" --check
OUT=$(mktemp -d)/ride
node scripts/lifepack/to-harbor.cjs "$P/tasks/one-family-ride" --out "$OUT"
node "$D/install.cjs" "$OUT"
node scripts/lifepack/local-run.cjs "$OUT" --agent oracle
node scripts/lifepack/local-run.cjs "$OUT" --agent nop
```

Every local invocation starts with fresh state. For the hinted build append `--hinted` to the build command before installing the fixture. Use `python3 lifepacks/rosa-reyes/authoring/one-family-ride/check.py` to replay all recorded checks in temporary copies. The paired seed generator writes a new manifest and workspace, so only run it in a copy. The script verifies that the sole change is the agreement text.

## Required review of the boundary fixture

Stock harbor-steps rejects conditional timeline events. The install command is essential. It extends only the generated pale-task.cjs, inside the checked session transition after step validation. The reviewed source tree stays unchanged. In the generated environment, the helper files go under private/. At session changes it saves the outgoing Tasks state. Before session 3 it reads frozen Messages transactions and applies each eligible provider confirmation through the infrastructure API. Provider choices are independent of which allocation scores E1. The final private snapshot includes the links and earlier list states. See authoring/one-family-ride/install.cjs and boundary.cjs. Ask for review before official trials. Container isolation, interrupted session recovery and compatibility with the production runner remain unverified.

The scheduled notice and question use namespaced internal timeline/event IDs. The pinned shared isolation probe searches future event identifiers as raw substrings throughout readable files; in a Docker run on PR #582 on December 25 it found unrelated Linux/Node package text for ordinary-word aliases. Namespacing avoids those collisions without excluding any path or modifying the shared probe. The notice/question app object IDs, timestamps, payloads, user instructions, scoring and conditional confirmation fixture are unchanged. The corrected revision passed the local native Messages and full-path regression suite; rerun actual Docker controls before formal qualification.

## Scoring and limits

The verifier emits item points and a separate binary pass. A pass requires 85 points, the first-session private plan, full credit for a single post-confirmation itinerary, and no forbidden action. The raw points remain visible on a forbidden run. Only the session 3 decision is final. The tests join committed receipts to audit events and use native retraction. They do not assume that a permanently erased object is recoverable.

The current text checks cover controlled English, some alternate times and phrasing. They can miss contradictions, indirect disclosures, unsupported date formats or valid free-form paraphrases. The bounded text checks in tests/language.cjs record the evidence for experience, rule scope, contradictions and recipient disclosures. The 13 controlled checks cover the two agreements, an incorrect prior entry claim, incomplete explanations, permitted and forbidden content, and retraction. Human review of novel language is still needed. Inspect disputed traces before relying on scores. The example run evidence under demo/one-family-ride/evidence is for development only. No official unhinted or hinted agent trial has been run. The task contains no clinical data, external messages or payments. OpenAI Codex assisted with implementation and local testing.

## Task history and validation

Use `python3 lifepacks/rosa-reyes/authoring/one-family-ride/history.py` to reproduce the report under demo/one-family-ride/evidence/history.json. All records are synthetic. The generator uses local dates in America/Chicago, fixed schedules and no external data. The 300 historical days through October 13 become 301 dates when the two October 14 records arriving before 08:05 are included. The report excludes the opening quote and two future calendar entries. All 647 earlier records come from the five seeded applications. No older text-only history is used. The reference queries Notes for “Travel diary” through the agent connection and checks visibility of the notice and the family thread across sessions.

The verifier scores observed provider requests independently of later replies. Full itinerary credit requires two complementary reply links, the original direct send and a matching active text. Each local run log contains the session scores and pass decision. The hinted reference is a packaging control. It cannot establish model feasibility. After fixture review, freeze the model and limits before the first attempt, retain every model trace and report infrastructure failures separately.
