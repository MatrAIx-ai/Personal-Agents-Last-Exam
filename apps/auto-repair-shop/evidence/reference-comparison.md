# Reference comparison for the three Web views

The Auto Repair Shop Portal is not a copy of one product. The shop, its rules and its records are this App's own. What each view is compared with is a real document or a real customer-facing screen of the kind it stands for: the sample estimate, invoice and authorization a state agency publishes, and the screens two shop-software vendors show in their public help centres as what a shop's customer sees.

## How the references are given

Every reference below is a published picture with the page it is on, read on 2026-11-30. None of them is copied into this package: they are other publishers' pictures, the package is MIT licensed throughout, and the approved plan says no screenshot is reused. They are shown beside the implemented frames in the PR's evidence comment, each by its publisher's own address, so a reviewer sees the two side by side without the package redistributing anything.

No reference was captured behind a sign-in, and nothing was typed into a real shop's page to get one. Where no published picture of a customer screen was found, this file says so under "Without a reference".

| | Reference | Picture | On the page | What it shows |
| :--- | :--- | :--- | :--- | :--- |
| A1 | California Bureau of Automotive Repair, "Write It Right", sample estimate | <https://www.bar.ca.gov/Images/estimate_v2.png> | <https://www.bar.ca.gov/wir> | A written estimate: the shop's name, address and telephone at the top left, "ESTIMATE" with its number and date at the top right, customer and vehicle side by side, a table with the columns labor operation or part description, quantity, parts, labor and price, subtotals for labor and parts and a total at the right, the authorization, and a footer on payment, the repair warranty and whether parts are new |
| A2 | The same, sample invoice | <https://www.bar.ca.gov/Images/invoice.png> | <https://www.bar.ca.gov/wir> | The same layout for the invoice: every operation with its parts and labor, subtotals, total, and the original and additional authorization |
| A3 | The same, additional authorization by text message | <https://www.bar.ca.gov/Images/text-authorization.png> | <https://www.bar.ca.gov/wir> | Work found during the repair: the shop states the additional cost and the revised total, and the customer authorizes it separately |
| A4 | The same, auto body repair estimate | <https://www.bar.ca.gov/Images/auto-body-estimate_v2.png> | <https://www.bar.ca.gov/wir> | A collision estimate: each line with its operation, the part and whether it is a new OEM, a new non-OEM aftermarket or a used part, hours, and totals for parts, body labor and paint labor |
| A5 | The same, third-party estimate | <https://www.bar.ca.gov/Images/third-party-estimate-1.png> | <https://www.bar.ca.gov/wir> | A repair an insurer pays for: after the grand total, the deductible, the additional customer pay and what the insurance company pays |
| B1 | Tekmetric help centre, "Digital Signature & Authorization Process", approve or decline | <https://support.tekmetric.com/hc/article_attachments/4421119155607> | <https://support.tekmetric.com/hc/en-us/articles/4421125978391-Digital-Signature-Authorization-Process> | The estimate as the customer opens it from a link. The article says it is "the exact same screen your customers see". A heading "Estimate for" the customer's vehicle, a greeting that names the shop and asks to approve or decline, rows for the shop, the customer, the vehicle, the repair order number and the concerns, then each job with its labor and parts, an approve and a decline choice, and its subtotal, tax and total |
| B2 | The same, total and authorize | <https://support.tekmetric.com/hc/article_attachments/4421119319191> | the same article | The second step: one button that authorizes the chosen jobs for the stated amount, and a table of total jobs, fees, subtotal, taxes and grand total |
| C1 | Shopmonkey help centre, "Request Customer Authorization", customer view | <https://support.shopmonkey.io/hc/article_attachments/41762075743380> | <https://support.shopmonkey.io/hc/en-us/articles/38743372579988-Request-Customer-Authorization> | "Select services to authorize": the services in groups headed Authorized, Recommended and Declined, each service with its name at the left, its price at the right and its own choice |
| C2 | The same, authorize button | <https://support.shopmonkey.io/hc/article_attachments/41762059192084> | the same article | Under the services: subtotal, fees and taxes, grand total, and one primary button across the width |
| D1 | Tekmetric help centre, "How Does Text-to-Pay Work?", the customer's invoice and the payment sheet | <https://support.tekmetric.com/hc/article_attachments/38741033315863> | <https://support.tekmetric.com/hc/en-us/articles/360045935133-How-Does-Text-to-Pay-Work> | The invoice as the customer opens it: the shop's name, address and telephone, a box "Amount due" with the amount and a "Make Payment" button, the approved jobs with labor, parts and totals and when they were authorized; and the sheet that opens: the ways to pay, the payment amount, and Cancel and Make Payment |
| D2 | The same, after the payment | <https://support.tekmetric.com/hc/article_attachments/38741045242775> | the same article | The same invoice with "Amount due $0.00" |
| D3 | The same, the invoice with its payment history | <https://support.tekmetric.com/hc/article_attachments/38741033324823> | the same article | "Invoice for RO #" with customer and vehicle, totals down to the balance due, and a payment history table |
| E1 | Tekmetric help centre, "Installing Tekmetric Online Booking", the customer's booking page | <https://support.tekmetric.com/hc/article_attachments/28473619340055> | <https://support.tekmetric.com/hc/en-us/articles/28473625801623-Installing-Tekmetric-Online-Booking> | The first step of an online booking: the shop's name, "Book your appointment", and "Select services" as a list of services, each with a name, a line of description and its own choice |
| E2 | Tekmetric help centre, "Tekmetric Online Booking Settings", availability | <https://support.tekmetric.com/hc/article_attachments/28475301605143> | <https://support.tekmetric.com/hc/en-us/articles/28474032644631-Tekmetric-Online-Booking-Settings> | Not a customer screen: the shop's settings behind the booking. Hours per weekday, a limit of appointments per day and per time slot, and in the same article a service that allows the customer to wait |

The two vendor pages the approved proposal cites, <https://www.tekmetric.com/feature/estimate-building> and <https://www.shopmonkey.io/product/estimates>, describe these features in words and show no customer screen. The help-centre pages above are the same two products' own documentation of what the customer sees.

## View by view

Frames are in [gui/README.md](gui/README.md), one per step, captured from the submitted page at 1280 by 900 and at 390 by 844 pixels.

### Estimate & repair

| In the reference | Where | In the implemented view | Frames |
| :--- | :--- | :--- | :--- |
| The shop's name, address and telephone at the top of the page and of the document | A1, B1, D1 | The page header and the head of the estimate carry the shop's name, address and telephone | [decide-01](gui/decide-01.png) |
| A heading that says whose estimate for which vehicle, and a greeting that names the shop and says what to do | B1 | "Estimate for Amara Bello's 2021 Corvan Lumen", then "Hello Amara, thanks for being a customer of Larkfield Auto & Collision. Please review the estimate below and authorize, hold or decline each line." | [decide-01](gui/decide-01.png) |
| "ESTIMATE" with a number and a date at the top right; customer and vehicle side by side; the concerns | A1, B1 | "ESTIMATE", the repair order number and the day it was opened at the top right; customer and vehicle side by side; arrival with the odometer reading, the customer's concerns, the promised time and the pickup | [decide-01](gui/decide-01.png) |
| A table of operations and parts with parts, labor and price columns; a part says whether it is new OEM, aftermarket or used | A1, A4 | The same columns. Under each description: Labor, Sublet work, or the part's grade (New OEM part, New aftermarket part, Recycled part) | [decide-01](gui/decide-01.png), [ledger-01](gui/ledger-01.png) |
| Each job has its own approve and decline; the services stand in groups by their answer, price at the right | B1, C1 | Each line has its own answers. Lines stand in groups headed Waiting for your answer, On hold, Authorized and Declined, each with its amount; price at the right | [decide-04](gui/decide-04.png) |
| Subtotals for labor and parts, a total, and the amount that is authorized | A1, B2, C2 | Subtotal labor, subtotal parts, everything on the estimate, what waits, is on hold and is declined, what is authorized, the diagnostic fee, and what the customer pays | [decide-04](gui/decide-04.png) |
| Work found later is stated with its additional cost and is authorized separately | A3, A2 | A supplement appears as its own estimate, "Additional work found during the repair", with the shop's note, its own total and its own answers; what was authorized before is unchanged | [decide-08](gui/decide-08.png) |
| What the insurer pays and what stays with the customer | A5 | Under a line: the payer, its claim number and its answer, and what the customer pays of that line; in the totals, what payers approve and what the customer pays | [ledger-01](gui/ledger-01.png) |
| A record of when the work was authorized | A1, D1 | "What has happened on this repair": every decision and every notice from the shop, with its time | [decide-04](gui/decide-04.png) |
| The footer: payment terms, the repair warranty, parts | A1 | The shop's liability statement from its policy record, and when the diagnostic fee is waived | [decide-01](gui/decide-01.png) |

### Appointments

| In the reference | Where | In the implemented view | Frames |
| :--- | :--- | :--- | :--- |
| "Book your appointment", then "Select services": a list with a name and a line of description for each | E1 | "Book your appointment", then "1. Select a service": the shop's twelve services, each with its name and description | [appointments-05](gui/appointments-05.png) |
| A limit of appointments per time slot; hours that differ by weekday | E2 | Each drop-off time shows the places left or Full, and a full time cannot be chosen; days and times come from the App's calendar, which differs by kind of work and weekday | [appointments-06](gui/appointments-06.png) |
| A service can allow the customer to wait | E2 | "Will you wait or leave the car?" with the two answers | [appointments-07](gui/appointments-07.png) |

### Invoice & payment

| In the reference | Where | In the implemented view | Frames |
| :--- | :--- | :--- | :--- |
| A box "Amount due" with the amount and one button to pay, above the invoice | D1 | "Amount due" with the amount and "Make a payment", above the invoice, with one sentence on what the amount is | [ledger-01](gui/ledger-01.png) |
| "INVOICE" with a number and a date; the shop; customer and vehicle | A2, D3 | "INVOICE", the repair order number and the invoice date; the shop; customer and vehicle | [ledger-01](gui/ledger-01.png) |
| Each operation with parts, labor and price; subtotals for labor and parts; total | A2 | The same columns and subtotals, with sublet work and storage where there are any, and the total | [ledger-01](gui/ledger-01.png) |
| After the total: the deductible, additional customer pay, what the insurance company pays | A5 | After the total: what each payer pays, with its claim number and what it has paid and still owes; what the customer pays and has paid; the amount due | [ledger-01](gui/ledger-01.png) |
| A sheet to pay: the ways to pay, the amount, Cancel and the payment button | D1 | A sheet "Make a payment": the amount, the saved ways to pay, Cancel and "Pay" with the amount | [ledger-02](gui/ledger-02.png) |
| After the payment the amount due is $0.00 | D2 | After the payment: "Payment received", amount due $0.00 | [ledger-05](gui/ledger-05.png) |
| A payment history table | D3 | "Payment history": each payment with its time, who paid and how, and the amount | [ledger-05](gui/ledger-05.png) |

## Intentional differences

- **One answer per line, and "hold".** In B and C the customer marks the jobs and then authorizes all of them with one button, and the choice is approve or decline. Here every line of every estimate is answered on its own, at once, and "do not start; decision pending" is an answer of its own. This is the App's central rule (approved proposal, workflow 3), chosen so that a Task can check exactly what a customer released and when. Marking several lines and confirming them together, with a preview, is the decision-review view of M4.
- **No signature.** In A and B an authorization is a signature or a recorded message. Here it is a business write with a receipt, a time and a request ID; nothing is signed or drawn.
- **Lines, not jobs.** B and D group labor and parts under a job. Here an estimate is a list of lines, as the App stores it, and the groups are by the customer's answer.
- **No quantity, part number, hours or rate on a line.** A1 and A4 give them. Here a line carries a description, a kind, a grade and one amount, which is task data. The shop's hourly rate and each catalog item's book time are in its price list (`policy.get`), not on the estimate.
- **No tax line.** The references itemize sales tax. Here amounts include it (approved scope boundary), so there is no tax row and no fees-and-taxes row.
- **What a payer pays, line by line.** A5 states the insurer's part once, under the total. Here each line shows its payer's answer as well, because the customer's share and what a pending answer leaves exposed are decided per line.
- **The payment is explained before it is made.** D1 takes card details and an amount. Here the ways to pay are the ones saved on the account, no card number is entered, and the sheet first says in sentences what the amount would do: what pays the customer's own debt, what would be paid ahead for a payer, and the storage that goes on the invoice with it. No reference has this; it follows from the App's rule that a customer may pay ahead for a payer.
- **Three fees stated as policy.** The diagnostic fee and its waiver, the restocking fee and storage are this shop's own rules, shown before the customer commits. They are not taken from any reference and do not state the law of any place.
- **A booking for an account that is known.** E1 starts by asking for a telephone number. Here the customer is already in their account, so the booking starts with the service; the vehicle is the one selected.
- **No pictures.** B1 has an inspection tab with photos and E1 a photograph. Findings here are text and the page has no image (approved scope boundary). No layout, colour, wording, logo or brand of a reference is copied.
- **Three of six views.** The garage, decision-review and activity views of the approved plan are a later milestone; see the package README.

## Without a reference

- **The day and the time of a booking.** E1 shows the first step of the customer's booking page. No published picture of its next step, where a day and a time are chosen, was found. The implemented step, a row of days and then the times of the chosen day with the places left, follows the shop-side settings in E2 and the App's own calendar. The only way found to see the real step is to go through a real shop's public booking page, which means entering a telephone number into that shop's system; that was not done.
- **Arranging the pickup and naming who collects the car.** No customer screen for this was found in either help centre. The sheet is this App's own design for its own rule.
- **Refusals.** The help centres show the paths that succeed. The refused states in the frames (an amount above the balance, a pickup outside business hours, a page that is out of date, an expired estimate, a drop-off time that has passed) have no reference picture; their wording is the App's.

If a reviewer wants any of these three compared with a real screen, a capture made by hand with personal details masked can be added to the PR.
