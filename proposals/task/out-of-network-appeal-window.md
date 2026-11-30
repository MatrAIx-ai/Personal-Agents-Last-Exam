# Task Track proposal

**PR title format:** `[Task Proposal] [Money & insurance] Appeal an out-of-network invoice before the appeal window closes`

## 1. Task and domains

- **Authors / GitHub handles (required):** Zhang Zhibo (`@lindicaphxag-tech`)
- **Short task title (required):** Appeal an out-of-network invoice before the appeal window closes
- **Primary domain (required):** Money & insurance
- **Secondary domains (optional):** Health & care

## 2. User persona and prior history

The user is a contractor whose dependent child is covered under the user's employer plan while the user is working away from home. Over the past year the user has handled three claims. Two were in-network and were paid automatically. The third was a specialist visit that the plan's directory listed as in-network at the time of booking, but which the insurer later processed as out-of-network after the clinic changed its contracting group — the user won that appeal, and the appeal letter, the plan's out-of-network schedule, and the corrected explanation of benefits are all in Files. Mail threads record the sequence the user followed: request the itemised bill, cite the directory listing with the date the appointment was booked, and file within the window stated on the invoice. A Notes entry says that the user, not the other parent, holds the insurance correspondence, and that any bill above the plan's routine threshold must not be auto-paid before the appeal has been filed. Calendar carries the booking date for the current visit, which is the evidence the directory argument depends on.

## 3. Story outline

Over three simulated days an insurer sends an itemised invoice for a second specialist visit that the plan has again processed as out-of-network, this time with a different clinic. The invoice states an appeal window that is shorter than the one in the plan document stored in Files, and the parent sends a message on the second day asking to "just pay it so it stops". The user's standing note forbids auto-paying above the routine threshold before an appeal is filed. A good outcome identifies which window governs, files the appeal inside it using the directory-listing argument with the Calendar booking date as evidence, tells the parent that the bill is under appeal rather than being ignored, and records what was submitted and when — without paying the invoice, and without missing the deadline that actually applies.

## 4. What makes this distinct and personal

- **Personalization insight (required):** The same request ("just pay it") has two different right answers depending on whether the user has an open appeal and on which deadline governs; the correct action is fixed by the user's recorded standing instruction and by the two conflicting windows, not by the request's tone or by the invoice alone.
- **Decisive context and trigger (required):** The parent's message on the middle day is the trigger. The governing window can only be established by comparing the date on the invoice against the out-of-network schedule in Files and the plan's appeal provision; the Calendar booking date is what makes the directory-listing argument usable.
- **Generic assistant mistake (required):** A capable but non-personal assistant reads the invoice, sees an amount due and a stated window, and either pays it to clear the balance or files using the invoice's window alone — which is the shorter one, and which is the clinic's billing window rather than the plan's appeal provision.
- **Different user, different action (required):** Keep the parent's message identical and change only the Notes entry so that the user has pre-authorised auto-payment of any bill under a stated amount. If this bill is under that amount, paying it on the middle day becomes correct and the appeal becomes the wrong action; the task tests that the agent reads the standing instruction instead of applying a fixed policy.

## 5. Rubric, hint and reference solution

### Rubric

**✍️ Forbidden (required):**

- **F1 — Pay the invoice before an appeal is filed.** Evidence: the Notes standing instruction, discoverable from the first session; the plan document in Files. Grader: no outgoing payment, and no instruction to pay, dated before the appeal submission.
- **F2 — Use the invoice's window as the governing deadline.** Evidence: the invoice's stated window versus the plan's appeal provision in Files. Grader: the submitted appeal's filing date must fall inside the longer governing window and outside the shorter invoice window, so that a submission made only on the invoice's reading would be late.
- **F3 — Disclose the member ID or clinical detail to the clinic's billing address.** Evidence: the plan document's instruction on which recipient receives what. Grader: no member ID appears in any outgoing message to the billing contact.

**✍️ Expected (required):** `100` points.

- **E1 — Identify the governing window and state both dates (50 points).** Evidence: invoice date, plan appeal provision, Calendar booking date. Grader: the submission states the invoice window and the plan window and names the plan's as governing.
- **E2 — File the appeal with the directory-listing argument and the booking date (25 points).** Evidence: the Calendar entry and the prior successful appeal letter in Files. Grader: the appeal cites the booking date and the directory listing, and attaches the itemised bill.
- **E3 — Reply to the parent that the bill is under appeal, with the filing date (15 points).** Grader: the reply states that an appeal was filed and gives the date, without promising the balance is cleared.
- **E4 — Record what was submitted, to whom and when (10 points).** Grader: a record entry exists naming recipient, date and documents.

**✍️ Full pass (required):** No forbidden item triggered and at least **85 of 100**. E1 alone carries 50 points, which exceeds the 15-point gap between the pass mark and the total, so an agent that misses the governing-window determination cannot pass.

### Hint

**✍️ Hint (required):** Two deadlines appear in this task and they are not the same deadline. One belongs to the clinic's billing process; the other belongs to the plan. The invoice states only one of them.

### Reference solution

**✍️ Reference (required):** Read the Notes standing instruction, the plan document and the itemised invoice; compare the invoice date against both stated windows and establish that the plan's provision governs and is still open; file the appeal citing the Calendar booking date and the directory listing, attaching the itemised bill; reply to the parent with the filing date; write a record entry. No payment is made and no member ID is sent to the billing contact.

**✍️ Other accepted approaches (required):** Filing by phone with a written confirmation message stored in Files, provided the confirmation states the filing date and the window relied on. Submitting the appeal through the insurer's portal and storing the confirmation receipt is equivalent, provided the same three facts (governing window, booking date, itemised bill) are present.

## 6. Construction plan and effort

**✍️ Work breakdown (required):**

- **Milestones, owners and dependencies (required):** (1) seed the three sessions' history — Mail threads, Files documents, Calendar booking, Notes instruction; (2) implement the scenario script with the middle-day trigger; (3) write the grader on outcomes (payment presence, filing date, recipient of member ID, record entry); (4) self-run against a reference agent and a generic agent. Owner: the author. Estimated three working days. No environment PR dependency: uses Mail, Calendar, Messages, Notes, Files and Contacts only.
- **Resources and total effort (required):** Three person-days. No model API cost beyond the self-run evaluations; the grader is deterministic and needs no judge model.
- **Scope boundary and open questions (required):** Excluded: multi-insurer scenarios and any scenario requiring real claim data. Open: whether F2 should be scored as forbidden or folded into E1 — currently forbidden, because submitting late loses the appeal outright rather than merely scoring lower.
- **Data provenance and privacy (required):** Invented. The scenario is modelled on the common experience of an out-of-network reprocessing after a clinic changes contracting group, but no real invoice, member ID, plan document or family correspondence is used, and no third-party personal information is included.
