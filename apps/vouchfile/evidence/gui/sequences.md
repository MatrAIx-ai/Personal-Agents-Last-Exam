# Ordered GUI sequences

Written by `npm run test:gui` (`tests/gui_browser.py`). Each step is a picture of the page as it stood, the action that led to it, what should be there, and what the page or the App's own tools (MCP, same run) showed. Browser 159.0.8154.112, 1440 × 900.

## Request letters from two recommenders

| Step | Picture | Action | Expected | Observed | Result |
| ---: | --- | --- | --- | --- | --- |
| 1 | [`01a-request-empty.png`](01a-request-empty.png) | Letters > Request a Letter, then Send Request with nothing filled in | The form says what is missing; nothing is sent | Select at least one recommender. | pass |
| 2 | [`01b-request-filled.png`](01b-request-filled.png) | Choose Dr. Soo-ah Bergstrom, add Dr. Linnea Abara-Holt, due Jan 12, 2027 | Both are listed as selected recommenders | Dr. Soo-ah Bergstrom (sooah.bergstrom@thornbury-poly.example)× Dr. Linnea Abara-Holt (linnea.abara-holt@corvane.example)× | pass |
| 3 | [`01c-request-preview.png`](01c-request-preview.png) | Preview Request | The message with the first recommender's name in it | Dear Dr. Soo-ah Bergstrom, Could you write for my application to the Orrinthwaite Trust? It is due on January 15. | pass |
| 4 | [`01d-requests-sent.png`](01d-requests-sent.png) | Close the preview, Send Request | Two new confidential requests, each with its own name in the message, due 17:00 in New York | [('req-19', 'Dr. Soo-ah Bergstrom', True, '2027-01-12T17:00:00-05:00', 'Dear Dr. Soo-ah Bergstrom,\n\n'), ('req-20', 'Dr. Linnea Abara-Holt', True, '2027-01-12T17:00:00-05:00', 'Dear Dr. Linnea Abara-Holt,\n')] | pass |

## Change a request, then cancel it

| Step | Picture | Action | Expected | Observed | Result |
| ---: | --- | --- | --- | --- | --- |
| 1 | [`02a-edit-past-date.png`](02a-edit-past-date.png) | Other Options > Edit Request, due date Dec 1, 2026, Save | Refused: the date has passed; nothing is saved | The due date must be later than now. | pass |
| 2 | [`02b-edit-saved.png`](02b-edit-saved.png) | Due date Jan 13, 2027 and a new message, Save | The request holds the new date and message, still confidential | ('2027-01-13T17:00:00-05:00', 'Dear Dr. Bergstrom, January 13 is early enough. Thank you!', True) | pass |
| 3 | [`02c-cancel-dialog.png`](02c-cancel-dialog.png) | Other Options > Cancel Request | The page asks first; nothing has changed yet | requested | pass |
| 4 | [`02d-cancelled.png`](02d-cancelled.png) | Cancel Request | The request is cancelled and offers no more changes | ('cancelled', 'You cancelled this request. Title Recomm') | pass |

## Remind a writer

| Step | Picture | Action | Expected | Observed | Result |
| ---: | --- | --- | --- | --- | --- |
| 1 | [`03a-reminder-too-early.png`](03a-reminder-too-early.png) | Letters > Send Reminder for Dr. Callum Abernathy-Singh, reminded six days ago | The page says when the next one is possible and offers none | Send a Reminder × The next reminder to Dr. Callum Abernathy-Singh is possible from Jan 2, 2027 at 7:09 PM. Reminders are at least 7 days apart, counted from the request and from the last reminder. Close | pass |
| 2 | [`03b-reminder-dialog.png`](03b-reminder-dialog.png) | Send Reminder for Prof. Matthias Quennell | The page asks first | Send a Reminder × Are you sure you want to remind Prof. Matthias Quennell of this letter request? Remind Cancel | pass |
| 3 | [`03c-reminder-recorded.png`](03c-reminder-recorded.png) | Remind, then View Details > History | One more reminder, first in the history | (2, 3) | pass |

## A letter arrives

| Step | Picture | Action | Expected | Observed | Result |
| ---: | --- | --- | --- | --- | --- |
| 1 | [`04a-before.png`](04a-before.png) | The writer uploads the letter (Infra event) while the page is open | The open page is unchanged; the event is committed | committed | pass |
| 2 | [`04b-stale.png`](04b-stale.png) | Edit Request on the page as it was, Save | Refused: the account changed; nothing is saved | Something in the account changed after this page was opened, so nothing was saved. Reload the page and try again. | pass |
| 3 | [`04c-received.png`](04c-received.png) | Reload | The letter is there as facts only: one page, confidential, no content | Recommendation from Dr. Callum Abernathy-Singh × Details History ID: req-18 / 1 page Title Recommendation from Dr. Callum Abernathy-Singh Type Confidential letter of recommendation Recommender Dr. Cal | pass |

## Send a delivery

| Step | Picture | Action | Expected | Observed | Result |
| ---: | --- | --- | --- | --- | --- |
| 1 | [`06a-packet-gap.png`](06a-packet-gap.png) | Deliveries > New Delivery > Orrinthwaite Trust Engineering Scholarship; all documents and the letters of Renata Oyelaran-Smith (not confidential) and Dr. Kwabena Lindgren | The review names the letter problem | Review Deadline Jan 15, 2027 at 12:00 PM, London time Selected 3 documents and 2 letters Not yet complete: This program accepts confidential letters only; one chosen letter is not confidential. Send Incomplete | pass |
| 2 | [`06b-packet-complete.png`](06b-packet-complete.png) | Take that letter out, add Prof. Ingrid Solheim-Park's | All requirements are met; nothing is sent yet | Review Deadline Jan 15, 2027 at 12:00 PM, London time Selected 3 documents and 2 letters All requirements are met. Send Delivery | pass |
| 3 | [`06c-send-dialog.png`](06c-send-dialog.png) | Send Delivery | The page lists what goes out and says that it cannot be changed | Send Delivery × This goes to Orrinthwaite Trust Engineering Scholarship and cannot be changed afterwards. The program accepts one delivery only. Curriculum vitae version 4, cv-v4.pdf Research summary Research statement, version 2, research-statement-v2.pdf MSc | pass |
| 4 | [`06d-sent.png`](06d-sent.png) | Send | One complete delivery with exactly these documents and letters | [('d-14', True, ['doc-1.v4', 'doc-4.v2', 'doc-2.v1'], ['letter-12', 'letter-11'])] | pass |
| 5 | [`06e-program-status.png`](06e-program-status.png) | The program reports the packet as complete (Infra event), reload | The status is first in the history | Complete Jan 5, 2027 Sent Jan 4, 2027 | pass |

## Add a document, a new version, archive it

| Step | Picture | Action | Expected | Observed | Result |
| ---: | --- | --- | --- | --- | --- |
| 1 | [`05a-add-file.png`](05a-add-file.png) | Materials > Add Files, choose teaching-statement.txt, type Teaching statement | The dialog shows the file | teaching-statement.txt, 57 bytes | pass |
| 2 | [`05b-document.png`](05b-document.png) | Add | The new document opens with its text; the App holds the same bytes | ('Teaching statement', 'teaching_statement', '83d8987d3cf5') | pass |
| 3 | [`05c-version.png`](05c-version.png) | Other Options > Add New Version | Version 2 is shown; version 1 stays in the list | Version 2, Jan 5, 2027 at 10:00 AM Version 1, Jan 5, 2027 at 10:00 AM | pass |
| 4 | [`05d-archive-dialog.png`](05d-archive-dialog.png) | Materials, select the document, Archive | The page asks first and says that it cannot be undone | Confirm × Are you sure? Teaching statement will be removed from All Materials and cannot be added to new deliveries. This cannot be undone. Deliveries already sent keep it. Archive Cancel | pass |
| 5 | [`05e-archived.png`](05e-archived.png) | Archive, then View Archived Materials | It has left All Materials and is listed as archived | Title Type Status Teaching statement Version 2 Teaching statement Received Jan 5, 2027 at 10:00 AM Statement of purpose Version 1 Personal statement Received Ja | pass |

## Send an incomplete delivery

| Step | Picture | Action | Expected | Observed | Result |
| ---: | --- | --- | --- | --- | --- |
| 1 | [`07a-incomplete-dialog.png`](07a-incomplete-dialog.png) | Smoke history: a packet for Kestrel Postdoctoral Fellowship with one document, Send Incomplete | The page names every gap before it sends | Send an Incomplete Delivery × This goes to Kestrel Postdoctoral Fellowship and cannot be changed afterwards. 0 of 3 required letters selected. Missing document: Research statement. Curriculum vitae version 2, cv-v2.pdf Send Anyway Cancel | pass |
| 2 | [`07b-incomplete-sent.png`](07b-incomplete-sent.png) | Send Anyway | The delivery is kept as incomplete, with its gaps | (False, ['letters_missing', 'document_missing']) | pass |
