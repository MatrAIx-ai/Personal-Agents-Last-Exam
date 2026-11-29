# Review evidence

Index of the evidence for this package, following the repository's [submission evidence contract](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/main/docs/submission-evidence.md). Everything here was produced by the commands shown, from the commit that contains these files, on the author's machine. Nothing here is an acceptance; the reviewer reproduces what they choose to.

Files in this directory are review evidence, not runtime assets. The App does not read them and the Web Host does not serve them.

| Evidence | File | Produced by |
| :--- | :--- | :--- |
| Ordered browser sequences for the six Web views: 44 frames in seven sequences, each with the action, the expected result, what the page showed and what was read back through MCP | [gui/README.md](gui/README.md), [gui/sequences.json](gui/sequences.json), `gui/*.png` | `npm run evidence:browser` writes them; `npm run test:browser` reruns the sequences and compares |
| Reference product compared with the implementation, workflow by workflow | [reference-comparison.md](reference-comparison.md) | written by hand; the reference pages were opened on the date it states |
| Call trace of the continuation script: three sessions, one input sequence, a checkpoint in the middle | [continuation/trace.json](continuation/trace.json) | `UCR_WRITE_EVIDENCE=1 node --test tests/continuation.integration.cjs` writes it; `npm run test:continuation` compares |
| Evaluation history loaded on the public runtime and read back through the Agent tools | [dataset/readback.json](dataset/readback.json) | `node examples/evaluation-history.cjs --write` |
| Date coverage of the evaluation history, by month and by source, and the listing of every dated record with its ID | [../data/evaluation/coverage.md](../data/evaluation/coverage.md), [coverage.json](../data/evaluation/coverage.json), [coverage-facts.csv](../data/evaluation/coverage-facts.csv) | `node dev/coverage-report.cjs` |

## Delivery evidence index

Scope and versions for every row: App `university-course-registration` 1.0.0 on public runtime 1.6.0, Core API 1.2.0; the public Web Host on loopback; headless Chrome, viewport 1280x900 (the exact browser and Node.js versions of the recorded run are in `gui/sequences.json`). The App declares no connection to another App, so there is no dependency result to show in any row; Mail, Calendar and Messaging connections are outside the approved scope.

| Workflow or requirement | Scope | Reference | Implemented sequence | Business and MCP tests | Date report | Result and remaining gap |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| 1. Inspect courses and eligibility | Required. MCP and Web: delivered (Catalog, Course detail, Academic record & rules) | [comparison](reference-comparison.md), workflow 1 | enroll-01 (with the search box), enroll-02, enroll-07, waitlist-01, record-01, record-03 | `business.test.cjs`, `suite-reads.cjs`, `suite-visibility.cjs`; integration "one read and one write through MCP" | n/a | Passed in the author's run. The page has the text search only, not the catalog filters. |
| 2. Enroll and withdraw: preview, then confirm or discard | Required. MCP and Web: delivered | workflow 2 | enroll-01 to enroll-11: preview, confirm, reload, two refused previews, discard, a stale confirmation, a new preview, withdrawal; then a confirmation whose answer is lost, and asking again | `business.test.cjs`, `suite-changes.cjs`; integration "one read and one write through MCP", "preview, then confirm" | n/a | Passed in the author's run. |
| 3. Waitlists and expiring seat offers | Required. MCP and Web: delivered | workflow 3 | waitlist-01 to waitlist-06; offer-01 to offer-06 (the proposal's `evt-0007`; accepted, and in a second run declined); expiry-01 to expiry-05 (deadline reached, then the proposal's `evt-0015`) | `suite-waitlist.cjs`, `suite-events.cjs`; integration "an Infra event frees a seat", "the clock reaches an offer deadline before the expiry event" | n/a | Passed in the author's run. |
| 4. Swap without losing the place | Required. MCP and Web: delivered, within a course and from one course to another | workflow 4 | swap-01 to swap-08: immediate swap, waitlisted swap, offer on a pending swap accepted, one course swapped for another (cancelling a pending swap), refused swap | `suite-changes.cjs`, `suite-waitlist.cjs`, `suite-combined.cjs`; integration "a scenario seed loads for another account" | n/a | Passed in the author's run. |
| A timetable change followed by repair | Required | n/a | record-02 to record-04: a conflict attributed to its event, the preview of the swap that removes it, the repaired schedule | `suite-events.cjs`, `suite-boundaries.cjs`, `suite-scenarios.cjs`, `suite-combined.cjs` | n/a | Passed in the author's run. |
| Browser checks named in the proposal: preview, confirm, withdraw, offer and swap; stale forms; denied Infra and private access; account and run isolation; same state through MCP and after reload | Required (M4) | n/a | stale: enroll-08, enroll-09, expiry-02, expiry-03, offer-02. A failed write shown without false success, and a retry with one effect: enroll-10, enroll-11. Denied and isolated: access-01 to access-03. Seed text with markup shown as text: access-04. Reload: enroll-05, waitlist-05, offer-05. MCP read-back: every frame | integration "the business Web Host serves the six views on the same ledger and exposes nothing else", "separate runs do not share state" | n/a | Passed in the author's run. One defect was found by these checks and fixed; see below. |
| Continuation: checkpoint and continue, same or fresh instance | Required (M4) | n/a | [continuation/trace.json](continuation/trace.json) | `continuation.integration.cjs` (six tests); seed level: `suite-events.cjs`, integration "live data reloads as a seed" | n/a | Passed in the author's run. Covers the script's own sessions and input sequence; see its limits in the package README. |
| Agent trials, independent reproduction | Required (M5) | n/a | not run | n/a | n/a | Not run. The independent reviewer and the trial budget are still to be agreed. |
| Environment data covering 2025-01-01 to 2026-12-31 | Added after plan approval, at the v1 review; proposed as a separate data milestone | n/a | [dataset/readback.json](dataset/readback.json): 28 seeds loaded with `env.load_seed` and read back with the Agent tools | `suite-evaluation.cjs` (seven tests); integration "the evaluation history loads on the real runtime" | [coverage.md](../data/evaluation/coverage.md) | Passed in the author's run. Synthetic only; one term is read per run; limits in [data/evaluation/README.md](../data/evaluation/README.md). |

GUI, MCP and App-only results are separate things: a frame shows the page, the "Read back through MCP" column of the sequence record shows the stored ledger read through two other connections, and the tests named above run without a browser.

## The defect the browser checks found

While preparing the first sequences, one check failed on the page as first submitted (three views, a write on every button).

- What happened: an Infra event issued a seat offer to the student. The student did not press Refresh but opened another view. The shared page client re-read the ledger's version when the view opened, while the page went on showing the waitlist entry it had read earlier, as "In queue". A click on "Leave waitlist" was then accepted, with the current version, and cancelled an offer the student had never been shown.
- What was wrong: the page sent the newest version it had seen, not the version of the data its buttons were drawn from.
- The fix, in `gui/src/app.js`: the page keeps the version of the one consistent read everything on it came from; a view that finds the ledger newer reads everything again before showing anything from two versions; and a confirmation carries the version its preview was computed at.
- Where it is checked now: offer-02 (moving between views shows the offer without Refresh), enroll-08 and expiry-02 (the confirmation of a preview the ledger has moved past is refused and stores nothing).

A second, smaller defect was found when the lost-answer check was added: when the connection failed after a confirmation had been sent, the page said "Not stored", although the App had stored it. The page now says the outcome is not known and offers to ask again with the identical request (enroll-10, enroll-11).

The tools, the rules and the stored ledger were not involved: the same request through MCP with a stale version was always refused.
