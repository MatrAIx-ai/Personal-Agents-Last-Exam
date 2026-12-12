# NYC 311 Watch implementation review

[Approved proposal](../../proposals/environment/nyc311-watch.md) · [Review feedback](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/268#issuecomment-7647567539) · [Page-by-page and ordered evidence](evidence/README.md)

The App is standalone on PALE runtime 1.6.0 / Core API 1.2.0. The public verifier covers only the smoke fixture. The independent Core test loads the hashed full evaluation seed, checks 24-month counts/provenance and June 2026 real-case as-of status and scenario closure/reopen reminders, and tests event rollback, replay, fresh process reads, reset, future seed rejection and allowed/denied object IDs. Real Chromium independently exercises the ordered smoke workflows and full evaluation pagination and closure provenance. Commands are in [README](README.md).

V1.1.1 evaluation comprises 444 Street Condition rows: 429 NYC Open Data and 15 labeled synthetic December rows over 24 months. City-provided closure dates, source capture and derived initial status have distinct semantics. [Data and event samples](data/README.md). No real city filing or notifications are included.

## Local validation results (December 12, 2026)

- Verified with the checkout's Web Host after merging upstream main
  `40393ae0b3678ed39435542f184b6b4c48c08ea4`, runtime 1.6.0 / Core API 1.2.0,
  Node 24.24.0: **38/38** public checks; business and event-example stages
  passed; **6/6** standalone business tests.
- Independent Core/MCP replay: 444 evaluation rows over 24 months; March,
  June, September and November Task examples; exact prior-status rejection,
  clock rollback, allowed IDs, save/discard/edit/remove, reminder replay and
  acknowledgement; source closure and scenario event timestamps remain distinct.
- Sandboxed Chromium 156.0.8078.149: 1280×850, 1363×936 and 390×844,
  **19 captured states per run**. The evaluation lookup shows 429 visible
  cases at November 28 noon New York time; its map counts do not change when
  paging. Date range, invalid range, Problem Area/Problem, matched request
  search, Help and reload/back/forward were exercised alongside watch flows.
  The browser runs reported no failed requests or console errors.
- Official v9 layout: evaluation-seed lookup **0.6652** (>0.64); closed
  Cave-in detail **0.9625**; mean **0.8138**, two of two scored. See
  [paired report](evidence/layout/report/index.html) and
  [exact inputs and attribution](evidence/layout/README.md).
