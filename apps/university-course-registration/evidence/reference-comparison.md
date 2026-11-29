# Reference product and this implementation

The approved proposal names three public pages of UC Berkeley's Student Information Systems as its interaction references. This page maps each workflow to them and to the implemented page states, and states the differences that are intended.

## Why links and no reference screenshots

- The enrollment application those pages describe is used after a student signs in. It cannot be opened without an account, so there is no state of it that could be captured for this review.
- The public pages are help pages: a list of enrollment topics with a one-line summary each. The step-by-step material is in job aids they link to.
- The approved proposal says public university pages are cited as interaction references and are not redistributed as screenshots. This package therefore contains no image of any third-party page.

So the reference side of the comparison is given by URL, with what each page states, checked on the date shown. This is offered as the alternative to original-product screenshots, for the reviewer to accept or replace.

| Reference page | Checked | What it states (paraphrased) |
| :--- | :--- | :--- |
| [Enrollment](https://sis.berkeley.edu/services/enrollment) | 2026-11-28 | A guide to registering for classes: searching and enrolling. It lists the topics a student meets while doing so: time conflicts, unit limits, prerequisites, reserved seats, permission numbers, swaps, switching related sections and waitlists. |
| [Swap](https://sis.berkeley.edu/help/enrollment-faq/swap) | 2026-11-28 | A swap drops one class and adds another in one step. |
| [Waitlists](https://sis.berkeley.edu/topics/waitlists) | 2026-11-28 | A waitlist usually starts when a class is full and gives priority for enrollment when a seat becomes available. A time conflict or the unit limit can prevent enrollment, including from a waitlist. Related sections can be switched for enrolled classes only. |

## Workflow by workflow

The frames are in [gui/README.md](gui/README.md). Each was taken from this package's own page, served by the public Web Host, at the commit that contains this file.

| Workflow | Reference | Implemented page state | Frames | Intended differences |
| :--- | :--- | :--- | :--- | :--- |
| 1. Inspect courses and eligibility | Enrollment: search, prerequisites, unit limits, time conflicts | Catalog view: search, sections and seats. Course detail view: sections with times and seats, lecture and lab combinations, each prerequisite with whether it is completed, the registration window, credits in use against the limit. Academic record & rules view: completed courses, the term calendar and every rule in words | enroll-01, enroll-02, enroll-07, waitlist-01, record-01, record-03 | "Credits" instead of "units". No reserved seats and no permission numbers: this App's stated policy has no rule exceptions. One university and one term per ledger. The page has a text search; the other catalog filters are available through MCP only. |
| 2. Enroll and withdraw | Enrollment: enrolling in a class | Course detail "Review enrollment in …" and My schedule "Review withdrawal from …" open Change review, which shows the App's preview (schedule after the change, credits, overlaps, the rule a refused change fails) with Confirm and Discard | enroll-01 to enroll-09 | There is no cart. Each change is previewed by the App itself and then confirmed or discarded, one at a time; a change that is not allowed cannot be confirmed. Withdrawal has its own deadline after adding closes. |
| 3. Waitlists and seat offers | Waitlists: a queue for a full class; conflicts and limits can stop enrollment from it | Course detail "Join waitlist for …"; Waitlists & offers view with rank, what the entry waits for, what blocks it, an offer with its deadline, and Review acceptance, Decline and Leave | waitlist-01 to waitlist-06, offer-01 to offer-06, expiry-01 to expiry-05 | A freed seat is not turned into an enrollment by the system. It is held and offered to the first eligible entry for a stated time (24 hours in the packaged policy); the student accepts or declines, and an unanswered offer expires when the Infra expiry event is applied. This makes the deadline and the hold visible state, which is what the proposal set out to test. An entry that is blocked (overlap, credit limit) keeps its place and holds no seat. |
| 4. Swap | Swap: drop one class and add another in one step; switching related sections | My schedule and Course detail "Review swap to …" when the other section has a seat, "Wait for …, keeping my place" when it does not; accepting an offer on a pending swap; Course detail "In place of …" to give up one course for another | swap-01 to swap-08, record-03, record-04 | The original enrollment is kept until the replacement commits, also when the replacement has to be waited for. A lab can be swapped while the lecture is kept. A swap that would cancel a pending swap says so in its preview. |

A reference is a workflow comparison. The page uses the public Web Host's shared layout and stylesheet, has no branding of any institution and makes no attempt to look like the reference.
