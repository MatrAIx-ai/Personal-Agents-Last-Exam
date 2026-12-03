# NYC 311 Watch implementation review

[Approved proposal](../../proposals/environment/nyc311-watch.md) · [Review feedback](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/268#pullrequestreview-6121592139) · [Page-by-page and ordered evidence](evidence/README.md)

The App is standalone on PALE runtime 1.6.0 / Core API 1.2.0. The public verifier covers only the smoke fixture. The independent Core test loads the hashed full evaluation seed, checks 24-month counts/provenance and June 2026 real-case as-of status and scenario closure/reopen reminders, and tests event rollback, replay, fresh process reads, reset, future seed rejection and allowed/denied object IDs. Real Chromium independently exercises the ordered smoke workflows and full evaluation pagination and closure provenance. Commands are in [README](README.md).

V1.1.1 evaluation comprises 444 Street Condition rows: 429 NYC Open Data and 15 labeled synthetic December rows over 24 months. City-provided closure dates, source capture and derived initial status have distinct semantics. [Data and event samples](data/README.md). No real city filing or notifications are included.

## Local validation results (December 1, 2026)

- Shared public verifier: 38 passing checks under Node 18.20.8, 22.23.5 and
  24.22.3 against upstream main `b4c340d`, including unchanged package bytes.
- Core: smoke, stale/replay/reset and allowed/denied IDs; 444-row full history;
  real June closure/reopen exercises; independent March, June, September and
  November example runs, each emitting exactly one reminder.
- Chromium 156.0.8078.79: 19 states captured with independent Agent and Infra
  readback; evaluation paging and recorded-time closure verified.
- The city help's documented Follow/Subscribe entry point is a functional
  reference, not a reproduction of a signed-in experience. The package index
  distinguishes actual original captures from sandbox screenshots and does not
  imply that missing reference surfaces were captured.
