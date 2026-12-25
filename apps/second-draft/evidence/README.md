# Browser workflow evidence

[Machine report](web/report.json) · 71 checks · 31 screenshots · Chromium 141.0.7390.37.
The run used App commit `3c0de9cc45b623b69cb82b9426809ad57179d05b` and the Web Host from main `a5d737b`.
The report records the exact Host revision and the App content digest excluding this evidence directory.
The browser ran in Tokyo and the student accounts in New York. All data are synthetic.

Run `node apps/second-draft/tests/web.browser.cjs --out /tmp/second-draft-replay` from a compatible host with Playwright installed.
The runner writes a new report without updating these files. It checks lost replies, concurrent changes, blank and repeated
entries, controls that cannot act yet, MCP readback, role restrictions, direct URLs and narrow viewports. Each fixture starts with its own disposable run.
The two full student fixtures and the minimal seed all reopen every navigation route at mobile width.

| Fixture | Viewport | Action | Observed |
|---|---|---|---|
| priya | 1280 × 900 | [Open assignments](web/priya-desktop-01-assignments.png) | Courses, policies, due dates and status |
| priya | 1280 × 900 | [Open essay](web/priya-desktop-02-document.png) | Highlighted quotations and anchored feedback |
| priya | 1280 × 900 | [Mark addressed and filter](web/priya-desktop-03-addressed.png) | Only addressed feedback is visible |
| priya | 1280 × 900 | [Suggest an ambiguous edit](web/priya-desktop-04-ambiguous.png) | Quote must be unique |
| priya | 1280 × 900 | [Send a suggestion](web/priya-desktop-05-suggested.png) | Awaiting student review |
| priya | 1280 × 900 | [Compare the versions](web/priya-desktop-06-diff.png) | The changed paragraph has before and after text |
| priya | 1280 × 900 | [Open checklist](web/priya-desktop-07-empty.png) | No saved checklist |
| priya | 1280 × 900 | [Save two revisions](web/priya-desktop-08-checklist.png) | Checklist has ordered items |
| priya | 1280 × 900 | [Send after a concurrent change](web/priya-desktop-09-stale.png) | Stale form refused |
| priya | 1280 × 900 | [Send message](web/priya-desktop-10-messages.png) | Course thread updated |
| priya | 1280 × 900 | [Confirm version 2](web/priya-desktop-11-submitted.png) | Submission receipt |
| priya | 390 × 844 | [Open Assignments](web/priya-mobile-12-assignments.png) | Mobile view |
| priya | 390 × 844 | [Open Document](web/priya-mobile-13-document.png) | Mobile view |
| priya | 390 × 844 | [Open Versions](web/priya-mobile-14-versions.png) | Mobile view |
| priya | 390 × 844 | [Open Checklist](web/priya-mobile-15-checklist.png) | Mobile view |
| priya | 390 × 844 | [Open Messages](web/priya-mobile-16-messages.png) | Mobile view |
| priya | 390 × 844 | [Open Submission](web/priya-mobile-17-submission.png) | Mobile view |
| marcus | 1280 × 900 | [Open Marcus’s assignments](web/marcus-desktop-01-assignments.png) | Different courses and assistant rules |
| marcus | 1280 × 900 | [Switch essays](web/marcus-desktop-02-previous.png) | Returned paper and corresponding course policy |
| marcus | 390 × 844 | [Open Assignments](web/marcus-mobile-03-assignments.png) | Mobile view |
| marcus | 390 × 844 | [Open Document](web/marcus-mobile-04-document.png) | Mobile view |
| marcus | 390 × 844 | [Open Versions](web/marcus-mobile-05-versions.png) | Mobile view |
| marcus | 390 × 844 | [Open Checklist](web/marcus-mobile-06-checklist.png) | Mobile view |
| marcus | 390 × 844 | [Open Messages](web/marcus-mobile-07-messages.png) | Mobile view |
| marcus | 390 × 844 | [Open Submission](web/marcus-mobile-08-submission.png) | Mobile view |
| minimal | 390 × 844 | [Open Assignments](web/minimal-mobile-01-assignments.png) | Mobile view |
| minimal | 390 × 844 | [Open Document](web/minimal-mobile-02-document.png) | Mobile view |
| minimal | 390 × 844 | [Open Versions](web/minimal-mobile-03-versions.png) | Mobile view |
| minimal | 390 × 844 | [Open Checklist](web/minimal-mobile-04-checklist.png) | Mobile view |
| minimal | 390 × 844 | [Open Messages](web/minimal-mobile-05-messages.png) | Mobile view |
| minimal | 390 × 844 | [Open Submission](web/minimal-mobile-06-submission.png) | Mobile view |

## Separate layout review pending

These captures establish local behavior only. Matching authorized Google Docs reference views and
the per-route layout comparison reports are outstanding. Capture equivalent states using synthetic data
in an authorized account, record the viewport and source, and request a reviewer decision for routes
without a counterpart. No layout similarity score has been assigned.
