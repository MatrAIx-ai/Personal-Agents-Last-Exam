# Visit history in words: one visit per kind of history row

Workflow `history-text`, written by `apps/visitwise/tests/browser/gui.test.cjs` against the PALE Web Host. The run was loaded from `apps/visitwise/seeds/seed-1.json` through Infra `env.load_seed`; the virtual clock starts at 2026-12-19T09:00:00-08:00 (America/Los_Angeles); the viewport is 1600×1000.

- **Action**: unless it says otherwise, a real click, keystroke or page load in Chromium. A numbered row without a screenshot is an Infra or MCP step taken by the test, or a check that the row describes; the unnumbered rows under a step are more calls of that step.
- **MCP call** and **Arguments**: the Agent tool the GUI called through `/api/call`, and its arguments without request_id and expected_version. A step lists every write it sent; its reads are listed in full when the step says so, otherwise as the last two with a count of the rest. “No App call” means the page sent none.
- **Record**: the record the call names or returned. **Receipt**: the reply the page got, with the request_id of a write; a refused write also shows the expected_version it sent, and “nothing applied” means the App changed nothing.
- **Readback**: what a separate Agent MCP connection (or an Infra snapshot) returned afterwards.

| # | Screenshot | Action | MCP call | Arguments | Record | Receipt | Readback |
|---|---|---|---|---|---|---|---|
| 1 | [01-booked.png](01-booked.png) | A visit whose history includes booked (appt-0029): Fri, Dec 18, 8:05 PM Booked by Hui Lin (you) | `visitwise.specialties.list` | `{}` |  | ok (read), version 21.0 |  |
|  |  |  | `visitwise.plans.list` | `{}` |  | ok (read), version 21.0 |  |
|  |  |  | 4 more reads, not listed |  |  |  |  |
| 2 | [02-intake-updated.png](02-intake-updated.png) | A visit whose history includes intake_updated (appt-0028): Thu, Dec 10, 7:24 PM Booked by Hui Lin (you) · Fri, Dec 11, 4:24 PM Intake answers updated by Hui Lin (you) · Sat, Dec 19, 8:30 AM Reminder sent by Visitwise | `visitwise.notices.list` | `{"appointment_id":"appt-0028"}` | 2 notices: ntc-0060, ntc-0058 | ok (read), version 21.0 |  |
|  |  |  | `visitwise.practices.get` | `{"practice_id":"prac-family-care-specialists-medical-corporation"}` | practice prac-family-care-specialists-medical-corporation | ok (read), version 21.0 |  |
|  |  |  | 2 more reads, not listed |  |  |  |  |
| 3 | [03-reminder-sent.png](03-reminder-sent.png) | A visit whose history includes reminder_sent (appt-0028): Thu, Dec 10, 7:24 PM Booked by Hui Lin (you) · Fri, Dec 11, 4:24 PM Intake answers updated by Hui Lin (you) · Sat, Dec 19, 8:30 AM Reminder sent by Visitwise | `visitwise.notices.list` | `{"appointment_id":"appt-0028"}` | 2 notices: ntc-0060, ntc-0058 | ok (read), version 21.0 |  |
|  |  |  | `visitwise.practices.get` | `{"practice_id":"prac-family-care-specialists-medical-corporation"}` | practice prac-family-care-specialists-medical-corporation | ok (read), version 21.0 |  |
|  |  |  | 2 more reads, not listed |  |  |  |  |
| 4 | [04-completed.png](04-completed.png) | A visit whose history includes completed (appt-0027): Tue, Nov 3, 4:52 PM Booked by Hui Lin (you) · Mon, Nov 23, 4:45 PM Reminder sent by Visitwise · Wed, Nov 25, 5:36 PM Marked as completed by Family Care Specialists Medical Corporation | `visitwise.notices.list` | `{"appointment_id":"appt-0027"}` | 2 notices: ntc-0057, ntc-0047 | ok (read), version 21.0 |  |
|  |  |  | `visitwise.practices.get` | `{"practice_id":"prac-family-care-specialists-medical-corporation"}` | practice prac-family-care-specialists-medical-corporation | ok (read), version 21.0 |  |
|  |  |  | 2 more reads, not listed |  |  |  |  |
| 5 | [05-cancelled-by-practice.png](05-cancelled-by-practice.png) | A visit whose history includes cancelled_by_practice (appt-0024): Fri, Nov 6, 11:31 AM Booked by Hui Lin (you) · Fri, Nov 6, 11:31 PM Intake answers updated by Hui Lin (you) · Fri, Nov 13, 8:00 PM Canceled by Coral Clinics | `visitwise.notices.list` | `{"appointment_id":"appt-0024"}` | 2 notices: ntc-0052, ntc-0048 | ok (read), version 21.0 |  |
|  |  |  | `visitwise.practices.get` | `{"practice_id":"prac-coral-clinics"}` | practice prac-coral-clinics | ok (read), version 21.0 |  |
|  |  |  | 2 more reads, not listed |  |  |  |  |
| 6 | [06-cancelled-by-patient.png](06-cancelled-by-patient.png) | A visit whose history includes cancelled_by_patient (appt-0022): Mon, Oct 26, 6:59 PM Booked by Hui Lin (you) · Mon, Nov 9, 9:52 AM Canceled by Hui Lin (you) | `visitwise.notices.list` | `{"appointment_id":"appt-0022"}` | 3 notices: ntc-0050, ntc-0049, ntc-0045 | ok (read), version 21.0 |  |
|  |  |  | `visitwise.practices.get` | `{"practice_id":"prac-family-care-specialists-medical-corporation"}` | practice prac-family-care-specialists-medical-corporation | ok (read), version 21.0 |  |
|  |  |  | 2 more reads, not listed |  |  |  |  |
