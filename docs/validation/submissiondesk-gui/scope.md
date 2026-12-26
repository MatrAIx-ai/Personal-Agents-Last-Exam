# SubmissionDesk GUI scope and effort

Haixiang Tang · PR #148 · 2026-12-10

The validated MCP delivery at `dbf4571fdc77083619ad2d81957146389bcd658a` is the baseline. The [scope guidance](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/148#issuecomment-7589295757) asks for an additive revision in this PR and a scope record before implementation review. The approval-bound proposal and its submit history are preserved.

| Deliverable | Estimated effort |
| --- | --- |
| Responsive paper list, material and bundle detail, ordered authors and exact-content review states | 1–1.5 person-days |
| Abstract, submission preview and commit, replacement, withdrawal and eligible cancellations through the existing Agent interface | 1–1.5 person-days |
| Browser walkthrough, independent Agent MCP readback, permission checks and OpenReview comparison evidence | 1–1.5 person-days |
| Total | 3–4.5 person-days |

The exact-bundle demonstration will compare the first and replacement receipts, then reload and independently confirm that B is active, A remains in receipt history and its scoped approval remains bound to A. OpenReview is the workflow reference. The interface uses SubmissionDesk's own design and fixtures. Venue-specific or account-restricted OpenReview screens require authorised access or a documented evidence substitute for maintainer review.

This work adds the public Web Host surface, its documentation and verification. It uses existing App operations, provider events and business state. Live OpenReview integration, outgoing notifications, mutable drafts and cross-App delivery are outside this scope. Maintainer scope recording and implementation acceptance are separate steps.
