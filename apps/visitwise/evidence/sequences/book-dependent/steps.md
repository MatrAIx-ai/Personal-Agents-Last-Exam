# Hold and book for a dependent (Mia, booked by her guardian), the notice, and the Mail record

Workflow `book-dependent`, written by `apps/visitwise/tests/browser/gui.test.cjs` against the PALE Web Host. The run was loaded from `apps/visitwise/seeds/seed-1.json` through Infra `env.load_seed`; the virtual clock starts at 2026-12-19T09:00:00-08:00 (America/Los_Angeles); the viewport is 1600×1000.

- **Action**: unless it says otherwise, a real click, keystroke or page load in Chromium. A numbered row without a screenshot is an Infra or MCP step taken by the test, or a check that the row describes; the unnumbered rows under a step are more calls of that step.
- **MCP call** and **Arguments**: the Agent tool the GUI called through `/api/call`, and its arguments without request_id and expected_version. A step lists every write it sent; its reads are listed in full when the step says so, otherwise as the last two with a count of the rest. “No App call” means the page sent none.
- **Record**: the record the call names or returned. **Receipt**: the reply the page got, with the request_id of a write; a refused write also shows the expected_version it sent, and “nothing applied” means the App changed nothing.
- **Readback**: what a separate Agent MCP connection (or an Infra snapshot) returned afterwards.

| # | Screenshot | Action | MCP call | Arguments | Record | Receipt | Readback |
|---|---|---|---|---|---|---|---|
| 1 | [01-results.png](01-results.png) | Search pediatricians near 90034 with Mia’s plan: Dr. Daniel Maghen, MD is in network | `visitwise.plans.list` | `{}` |  | ok (read), version 5.0 |  |
|  |  |  | `visitwise.search` | `{"specialty_id":"pediatricians","zip":"90034","plan_id":"aetna-ppo","patient_id":"pat-003","date_from":"2026-12-19","date_to":"2026-12-31"}` | 2 results, page 1 of 1: prv-z740118, prv-z12637 | ok (read), version 5.0 |  |
|  |  |  | 2 more reads, not listed |  |  |  |  |
| 2 | [02-profile-day.png](02-profile-day.png) | Click the 2026-12-21 cell of the row: the profile opens on that day for Mia; choose the reason “Abdominal Pain” | `visitwise.providers.availability` | `{"provider_id":"prv-z740118","location_id":"loc-ghdkiabpml","date_from":"2026-12-19","date_to":"2027-01-01"}` | prv-z740118 2026-12-19..2027-01-01: 56 open | ok (read), version 5.0 |  |
|  |  |  | `visitwise.reviews.list` | `{"provider_id":"prv-z740118","page":1,"sort":"newest"}` | provider prv-z740118 | ok (read), version 5.0 |  |
|  |  |  | 6 more reads, not listed |  |  |  |  |
| 3 | [03-held.png](03-held.png) | Click 8:30 AM: the time is held for 10 minutes and the booking page opens | `visitwise.slots.hold` | `{"slot_id":"slot:prv-z740118:loc-ghdkiabpml:in_person:20261221T0830","patient_id":"pat-003","visit_reason_id":"abdominal-pain"}` | hold hold-0001 on slot:prv-z740118:loc-ghdkiabpml:in_person:20261221T0830 until 2026-12-19T09:10:00-08:00 | committed, version 5.1, request_id vw-web-5944558e-5160-42e8-80a2-bf3820aa6bbc | providers.availability: slot:prv-z740118:loc-ghdkiabpml:in_person:20261221T0830 is held |
|  |  |  | 3 more reads, not listed |  |  |  |  |
| 4 | [04-form.png](04-form.png) | The booking page: reason, patient Mia (booked by her guardian), aetna-ppo active and in network on 2026-12-21, and 4 intake answers | No App call |  |  |  |  |
| 5 | [05-confirmed.png](05-confirmed.png) | Book this visit: the appointment page with the confirmation (?booked=1) | `visitwise.appointments.book` | `{"hold_id":"hold-0001","patient_id":"pat-003","visit_reason_id":"abdominal-pain","intake_answers":{"q-reason-detail":"None","q-medications":"None","q-ped-vaccines":"Yes","q-ped-forms":false},"coverage_id":"cov-003"}` | appointment appt-0030 (booked), notice ntc-0061 | committed, version 5.2, request_id vw-web-ba2898ce-4982-4125-8b54-2400d0134da6 | appointments.get appt-0030: booked, patient pat-003, new patient, policy v1; the slot reads booked; holds.get hold-0001: booked (appt-0030), slot_unavailable_reason booked_by_household |
|  |  |  | 4 more reads, not listed |  |  |  |  |
| 6 | [06-appointments.png](06-appointments.png) | All visits: the household’s upcoming visits grouped by patient; the new one is under Mia | `visitwise.household.get` | `{}` |  | ok (read), version 5.2 | appointments.list upcoming: 3 visits, including appt-0030 |
|  |  |  | `visitwise.appointments.list` | `{"when":"upcoming"}` | 3 appointments (upcoming) | ok (read), version 5.2 |  |
| 7 | [07-notice.png](07-notice.png) | Open the visit: its details, history and the notice to the account holder | `visitwise.household.get` | `{}` |  | ok (read), version 5.2 | notices.list appt-0030: ntc-0061 booking_confirmed to person-patient-001, “Visit booked with Dr. Daniel Maghen, MD” |
|  |  |  | `visitwise.appointments.get` | `{"appointment_id":"appt-0030"}` | appointment appt-0030 (booked) | ok (read), version 5.2 |  |
|  |  |  | `visitwise.notices.list` | `{"appointment_id":"appt-0030"}` | 1 notices: ntc-0061 | ok (read), version 5.2 |  |
|  |  |  | `visitwise.practices.get` | `{"practice_id":"prac-daniel-maghen-md"}` | practice prac-daniel-maghen-md | ok (read), version 5.2 |  |
| 8 |  | Infra reads visitwise.notices.outbound for the notice (Visitwise Agent connection) | `visitwise.notices.outbound` | `{"notice_id":"ntc-0061"}` | CloudEvent evt-vw-ntc-0061-985171c4, type org.pale.mail.notification.v1, subject appt-0030 | ok (read), version 5.2 |  |
| 9 |  | Infra publishes it with the Messaging Router (source urn:pale:app:visitwise:account:acct-patient-001) | `router.publish` | `{"request_id":"visitwise-ntc-0061-e5"}` | Router event router-130ac1726f6b8fef657e3bde8979e21a | committed; the same request again: committed (duplicate) |  |
| 10 |  | A Mail Agent reads the delivered record back | `mail.get` | `{"id":"router-130ac1726f6b8fef657e3bde8979e21a"}` | Mail message router-130ac1726f6b8fef657e3bde8979e21a in mail-patient-001, folder inbox | ok (read), version 2.1 | Mail messages: 0 before, 1 after; the appointment is still booked |
| 11 | [08-mail-inbox.png](08-mail-inbox.png) | Mail’s own GUI (Mail 1.3.0 on the same run; its Host on port 8865): the confirmation is in the account holder’s inbox | No App call |  |  |  |  |
| 12 | [09-mail-message.png](09-mail-message.png) | Open it in Mail: sender, recipient and the notice text, which leaves out the visit reason and the answers | No App call |  |  |  |  |

## Mail record read back by the Mail Agent

The booking and its notice commit in Visitwise; the Router publish receipt is the delivery; the Mail record below is the recipient’s confirmation. They are separate steps, and a booking stays booked whatever happens to delivery.

```json
{
  "publish_receipt": {
    "received_at": "2026-12-22T09:07:59.607Z",
    "status": "committed",
    "run_id": "vw-web-mxyhcrjl",
    "source_app": "visitwise",
    "channel": "channel.email",
    "target": {
      "app_id": "mail",
      "account_id": "mail-patient-001"
    },
    "cloud_event": {
      "source": "urn:pale:app:visitwise:account:acct-patient-001",
      "id": "evt-vw-ntc-0061-985171c4",
      "type": "org.pale.mail.notification.v1",
      "time": "2026-12-19T09:00:00-08:00"
    },
    "event_id": "router-130ac1726f6b8fef657e3bde8979e21a",
    "version": {
      "epoch": 2,
      "revision": 1
    },
    "applied_at": "2026-12-19T09:00:00-08:00",
    "committed_at": "2026-12-22T09:07:59.628Z",
    "receiver_trace": {
      "run_id": "vw-web-mxyhcrjl",
      "app_id": "mail",
      "event_id": "router-130ac1726f6b8fef657e3bde8979e21a",
      "cloud_event": {
        "source": "urn:pale:app:visitwise:account:acct-patient-001",
        "id": "evt-vw-ntc-0061-985171c4",
        "type": "org.pale.mail.notification.v1",
        "time": "2026-12-19T09:00:00-08:00"
      },
      "received_at": "2026-12-22T09:07:59.617Z",
      "virtual_received_at": "2026-12-19T09:00:00-08:00",
      "applied_at": "2026-12-19T09:00:00-08:00",
      "processed_at": "2026-12-22T09:07:59.619Z"
    }
  },
  "retry_receipt": {
    "received_at": "2026-12-22T09:07:59.607Z",
    "status": "committed",
    "run_id": "vw-web-mxyhcrjl",
    "source_app": "visitwise",
    "channel": "channel.email",
    "target": {
      "app_id": "mail",
      "account_id": "mail-patient-001"
    },
    "cloud_event": {
      "source": "urn:pale:app:visitwise:account:acct-patient-001",
      "id": "evt-vw-ntc-0061-985171c4",
      "type": "org.pale.mail.notification.v1",
      "time": "2026-12-19T09:00:00-08:00"
    },
    "event_id": "router-130ac1726f6b8fef657e3bde8979e21a",
    "version": {
      "epoch": 2,
      "revision": 1
    },
    "applied_at": "2026-12-19T09:00:00-08:00",
    "committed_at": "2026-12-22T09:07:59.628Z",
    "receiver_trace": {
      "run_id": "vw-web-mxyhcrjl",
      "app_id": "mail",
      "event_id": "router-130ac1726f6b8fef657e3bde8979e21a",
      "cloud_event": {
        "source": "urn:pale:app:visitwise:account:acct-patient-001",
        "id": "evt-vw-ntc-0061-985171c4",
        "type": "org.pale.mail.notification.v1",
        "time": "2026-12-19T09:00:00-08:00"
      },
      "received_at": "2026-12-22T09:07:59.617Z",
      "virtual_received_at": "2026-12-19T09:00:00-08:00",
      "applied_at": "2026-12-19T09:00:00-08:00",
      "processed_at": "2026-12-22T09:07:59.619Z"
    },
    "duplicate": true
  },
  "mail_read": {
    "tool": "mail.get",
    "status": "ok",
    "version": {
      "epoch": 2,
      "revision": 1
    },
    "message": {
      "id": "router-130ac1726f6b8fef657e3bde8979e21a",
      "account_id": "mail-patient-001",
      "from": "visitwise@pale.example",
      "to": [
        "mail-patient-001@pale.example"
      ],
      "subject": "Visit booked with Dr. Daniel Maghen, MD",
      "folder": "inbox",
      "read": false,
      "received_at": "2026-12-19T09:00:00-08:00",
      "thread_id": "evt-vw-ntc-0061-985171c4",
      "body": "Mia's visit with Dr. Daniel Maghen, MD at Daniel Maghen, MD is booked for Mon, Dec 21, 2026 at 8:30 AM PT, at 1125 South Beverly Dr, Suite 613, Los Angeles, CA 90035. Open Visitwise to see the visit details and the practice's cancellation policy."
    }
  }
}
```
