# Reference comparison for the six Web views

The Auto Repair Shop Portal is not a copy of one product. The shop, its rules and its records are this App's own. What each view is compared with is a real document or a real customer-facing screen of the kind it stands for: the sample estimate, invoice and authorization a state agency publishes, and the screens two shop-software vendors show in their public help centres as what a shop's customer sees.

This file puts each reference picture beside the frame of the implemented page it is compared with, and says what is in the same place and what differs on purpose. One reference is a live page of the original product, the public booking page, and that pair is also measured: [layout/README.md](layout/README.md).

## How the references are given

Every reference but one is a published picture, read on 2026-11-30. The one is F1, a live page of the original product, opened on 2026-12-02. A copy of each published picture is kept in [reference/](reference/README.md), which records the address each was downloaded from on 2026-12-02 and its hash; the pictures below are those copies. They are other publishers' work, kept as review evidence because the reviewer's comment of 2026-12-01 asks for the original platform's screenshots in the package. They are not covered by this package's licence, the page does not load them, and the approved plan's sentence that the cited pages are not copied as screenshots is answered in [README.md](README.md), "Added to the approved plan".

- **Who captured them.** The publisher, for A to E: each picture is an illustration in the publisher's own article. F1 was captured for this package by `dev/layout-reference.py`, from a public page that needs no sign-in; nothing was typed into it and nothing was sent.
- **What was masked.** In A to D and in E2 nothing: the pictures show the publishers' own sample or demonstration records, as published. E1 is a picture of a browser window; the photograph of a person at the head of the booking page in it and the profile picture in the browser's toolbar are covered in the stored copy, which is also half the size of the download. In F1 the photograph at the head of the page, which shows a person at work, was replaced by a plain shade before the picture was taken, after the page had been measured.
- **Pictures from help centres stand in for the screens themselves, where the screen cannot be opened.** B, C, D and E1 are pictures from the vendors' official help-centre articles of the screen a shop's customer sees. The screen itself opens only from a link a real shop sends to one of its real customers (an estimate, an invoice), or asks for a telephone number that goes into a real shop's system (a booking). It cannot be reached without a real shop's customer record, so the official documentation's pictures are used in its place, as a substitute proposed for review. Tekmetric's article says of B1 that it is "the exact same screen your customers see". The booking page is the exception: it is public, and F1 is the page itself.
- **Where nothing was found**, this file says so under [Without a reference](#without-a-reference).

| | Picture | On the page | Published and captured by | Read | Workflow of the proposal | What it shows |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| A1 | [a1-bar-estimate.png](reference/a1-bar-estimate.png) | [Write It Right](https://www.bar.ca.gov/wir) | California Bureau of Automotive Repair | 2026-11-30 | 3, estimates and authorization | A written estimate: the shop's name, address and telephone at the top left, "ESTIMATE" with its number and date at the top right, customer and vehicle side by side, a table with the columns labor operation or part description, quantity, parts, labor and price, subtotals for labor and parts and a total at the right, the authorization, and a footer on payment, the repair warranty and whether parts are new |
| A2 | [a2-bar-invoice.png](reference/a2-bar-invoice.png) | the same page | the same | 2026-11-30 | 4, invoice and payment | The same layout for the invoice: every operation with its parts and labor, subtotals, total, and the original and additional authorization |
| A3 | [a3-bar-additional-authorization.png](reference/a3-bar-additional-authorization.png) | the same page | the same | 2026-11-30 | 3 | Work found during the repair: the shop states the additional cost and the revised total, and the customer authorizes it separately |
| A4 | [a4-bar-auto-body-estimate.png](reference/a4-bar-auto-body-estimate.png) | the same page | the same | 2026-11-30 | 3 | A collision estimate: each line with its operation, the part and whether it is a new OEM, a new non-OEM aftermarket or a used part, hours, and totals for parts, body labor and paint labor |
| A5 | [a5-bar-third-party-estimate.png](reference/a5-bar-third-party-estimate.png) | the same page | the same | 2026-11-30 | 3 and 4 | A repair an insurer pays for: after the grand total, the deductible, the additional customer pay and what the insurance company pays |
| B1 | [b1-tekmetric-customer-estimate.png](reference/b1-tekmetric-customer-estimate.png) | [Digital Signature & Authorization Process](https://support.tekmetric.com/hc/en-us/articles/4421125978391-Digital-Signature-Authorization-Process) | Tekmetric, help centre | 2026-11-30 | 3 | The estimate as the customer opens it from a link: a heading "Estimate for" the customer's vehicle, a greeting that names the shop and asks to approve or decline, rows for the shop, the customer, the vehicle, the repair order number and the concerns, then each job with its labor and parts, an approve and a decline choice, and its subtotal, tax and total |
| B2 | [b2-tekmetric-total-and-authorize.png](reference/b2-tekmetric-total-and-authorize.png) | the same article | the same | 2026-11-30 | 3 | The second step: one button that authorizes the chosen jobs for the stated amount, and a table of total jobs, fees, subtotal, taxes and grand total |
| C1 | [c1-shopmonkey-select-services.png](reference/c1-shopmonkey-select-services.png) | [Request Customer Authorization](https://support.shopmonkey.io/hc/en-us/articles/38743372579988-Request-Customer-Authorization) | Shopmonkey, help centre | 2026-11-30 | 3 | "Select services to authorize": the services in groups headed Authorized, Recommended and Declined, each service with its name at the left, its price at the right and its own choice |
| C2 | [c2-shopmonkey-authorize.png](reference/c2-shopmonkey-authorize.png) | the same article | the same | 2026-11-30 | 3 | Under the services: subtotal, fees and taxes, grand total, and one primary button across the width |
| D1 | [d1-tekmetric-invoice-and-payment.png](reference/d1-tekmetric-invoice-and-payment.png) | [How Does Text-to-Pay Work?](https://support.tekmetric.com/hc/en-us/articles/360045935133-How-Does-Text-to-Pay-Work) | Tekmetric, help centre | 2026-11-30 | 4 | The invoice as the customer opens it: the shop's name, address and telephone, a box "Amount due" with the amount and a "Make Payment" button, the approved jobs with labor, parts and totals and when they were authorized; and the sheet that opens: the ways to pay, the payment amount, and Cancel and Make Payment |
| D2 | [d2-tekmetric-after-payment.png](reference/d2-tekmetric-after-payment.png) | the same article | the same | 2026-11-30 | 4 | The same invoice with "Amount due $0.00" |
| D3 | [d3-tekmetric-invoice-history.png](reference/d3-tekmetric-invoice-history.png) | the same article | the same | 2026-11-30 | 4 | "Invoice for RO #" with customer and vehicle, totals down to the balance due, and a payment history table |
| E1 | [e1-tekmetric-booking-page.png](reference/e1-tekmetric-booking-page.png) | [Installing Tekmetric Online Booking](https://support.tekmetric.com/hc/en-us/articles/28473625801623-Installing-Tekmetric-Online-Booking) | Tekmetric, help centre | 2026-11-30 | 2, appointments | The first step of an online booking: the shop's name, "Book your appointment", and "Select services" as a list of services, each with a name, a line of description and its own choice |
| F1 | [the picture kept with the layout report](layout/report/shots/ref-f13bd41f98f1bcb8f3cbb404812c25b945ea2ef73e4a3d6a663a0b33d6c6b2dc.jpg) | [booking.tekmetric.com/?shop=a895cc57-…](https://booking.tekmetric.com/?shop=a895cc57-db2b-442d-9b75-f7e8a8c4edf4), the booking page of the shop whose booking ID Tekmetric prints in the article of E1 | Tekmetric (the product), for one of its shops; captured for this package | 2026-12-02 | 2, appointments | The live booking page at its list of services: a narrow card in the middle of the window, a picture and the shop's name at its head with "Contact shop", the services one under another, each with a sign, a name, a line about it and a tick box, and Continue at the foot |
| E2 | [e2-tekmetric-booking-settings.png](reference/e2-tekmetric-booking-settings.png) | [Tekmetric Online Booking Settings](https://support.tekmetric.com/hc/en-us/articles/28474032644631-Tekmetric-Online-Booking-Settings) | Tekmetric, help centre | 2026-11-30 | 2 | Not a customer screen: the shop's settings behind the booking. Hours per weekday, a limit of appointments per day and per time slot, and in the same article a service that allows the customer to wait |

### The four pages the approved proposal cites

| Cited page | What it is | How it is used here |
| :--- | :--- | :--- |
| <https://www.bar.ca.gov/wir> | The Bureau's guide to writing estimates and invoices, with five sample documents as pictures | References A1 to A5 |
| <https://www.bar.ca.gov/auto-repairs> | The Bureau's guide for consumers, in words only; its main text has no picture. Under "Know your rights" it lists: an estimate first, with parts and labor; the customer authorizes before work begins; the customer is told of any change and authorizes additional repairs; replaced parts are returned on request; a final invoice with the shop's name and address, all repairs, all parts and whether they are used, and the total for parts and labor | There is no screen or document on it to put beside a frame. Its five points are the ones the frames show: the estimate before any answer ([decide-01](gui/decide-01.png)), an answer before work ([decide-04](gui/decide-04.png)), a supplement with its own answer ([decide-08](gui/decide-08.png)), "Replaced parts returned to you" on a line ([ledger-01](gui/ledger-01.png)), and the invoice ([ledger-02](gui/ledger-02.png)) |
| <https://www.tekmetric.com/feature/estimate-building> | A product page that describes the feature in words and shows no customer screen | Replaced by the same product's own pages and pictures of what the customer sees: its live booking page F1, and its help-centre pictures B1, B2, D1 to D3, E1, E2 |
| <https://www.shopmonkey.io/product/estimates> | The same kind of product page | Replaced by the same product's help-centre pictures: C1, C2 |

## Side by side

Frames are in [gui/README.md](gui/README.md), one per step, made from the submitted page at 1280 by 900 and at 390 by 844 pixels. The frames of the booking page show the window, as the reference's picture does. A frame of Estimate & repair or Invoice & payment is the whole page, which is long; beside a reference picture the pair therefore shows the picture of the document alone, taken in the same step right after the frame (`…-part.png`, listed with its frame in [gui/README.md](gui/README.md)). The frame named above each pair is the whole page. Each frame there has what was done, what was expected, what the page showed and what two separate MCP connections read back.

### Estimate & repair

**1. The estimate as a document.** Reference A1, the Bureau's sample estimate; frame [decide-01](gui/decide-01.png).

| Reference A1 | This App, decide-01 |
| :--- | :--- |
| <a href="reference/a1-bar-estimate.png"><img src="reference/a1-bar-estimate.png" width="420" alt="A1: sample estimate, California Bureau of Automotive Repair"></a> | <a href="gui/decide-01-part.png"><img src="gui/decide-01-part.png" width="420" alt="decide-01, the document alone: the estimate of repair order 2038"></a> |

| In the reference | In the implemented view |
| :--- | :--- |
| The shop's name, address and telephone at the top left | The same, at the top left of the document and in the page header |
| "ESTIMATE" with a number and a date at the top right | "ESTIMATE", the repair order number and the day it was opened at the top right |
| Customer and vehicle side by side | Customer and vehicle side by side; then arrival with the odometer reading and the customer's concerns |
| A table: labor operation or part description, parts, labor, price | The same columns. Under each description: Labor, Sublet work, or the part's grade |
| Subtotals for labor and parts and a total at the right | Subtotal labor, subtotal parts, everything on the estimate, then what waits, is on hold, is declined and is authorized, the diagnostic fee and what the customer pays, at the right |
| A footer: payment terms, the repair warranty, parts | The shop's liability statement from its policy record, and when the diagnostic fee is waived |

**2. The estimate as the customer answers it.** References B1 and C1, the two vendors' customer screens; frame [decide-04](gui/decide-04.png).

| Reference B1 | Reference C1 | This App, decide-04 |
| :--- | :--- | :--- |
| <a href="reference/b1-tekmetric-customer-estimate.png"><img src="reference/b1-tekmetric-customer-estimate.png" width="270" alt="B1: Tekmetric, the estimate the customer opens"></a> | <a href="reference/c1-shopmonkey-select-services.png"><img src="reference/c1-shopmonkey-select-services.png" width="270" alt="C1: Shopmonkey, select services to authorize"></a> | <a href="gui/decide-04-part.png"><img src="gui/decide-04-part.png" width="270" alt="decide-04, the document alone: four answers given"></a> |

| In the reference | In the implemented view |
| :--- | :--- |
| B1: a heading that says whose estimate for which vehicle, and a greeting that names the shop and says what to do | "Estimate for Amara Bello's 2021 Corvan Lumen", then "Hello Amara, thanks for being a customer of Larkfield Auto & Collision. Please review the estimate below and authorize, hold or decline each line." |
| B1: rows for the shop, the customer, the vehicle, the repair order number and the concerns | The head of the document, then "Your concerns" |
| B1: each job has its own approve and decline | Each line has its own answers: Authorize, Hold, Decline, and Withdraw authorization once it is authorized |
| C1: the services stand in groups headed Authorized, Recommended and Declined, name at the left and price at the right | The lines stand in groups headed Waiting for your answer, On hold, Authorized and Declined, each with its amount; name at the left, price at the right |

**3. Totals and what is authorized.** References B2 and C2; the lower part of frame [decide-04](gui/decide-04.png).

| Reference B2 | Reference C2 | This App, decide-04 |
| :--- | :--- | :--- |
| <a href="reference/b2-tekmetric-total-and-authorize.png"><img src="reference/b2-tekmetric-total-and-authorize.png" width="270" alt="B2: Tekmetric, total and authorize"></a> | <a href="reference/c2-shopmonkey-authorize.png"><img src="reference/c2-shopmonkey-authorize.png" width="270" alt="C2: Shopmonkey, totals and the authorize button"></a> | <a href="gui/decide-04-part.png"><img src="gui/decide-04-part.png" width="270" alt="decide-04, the document alone: totals under the lines"></a> |

| In the reference | In the implemented view |
| :--- | :--- |
| A table of totals under the jobs, down to a grand total | The totals under the lines, down to "You pay" |
| The amount that is being authorized is stated | "Authorized" with its amount, and the amounts that wait, are on hold and are declined |
| One button authorizes everything that is marked | Different on purpose: each line is answered on its own, at once. See [Intentional differences](#intentional-differences) |

**4. Work found during the repair.** Reference A3; frame [decide-08](gui/decide-08.png).

| Reference A3 | This App, decide-08 |
| :--- | :--- |
| <a href="reference/a3-bar-additional-authorization.png"><img src="reference/a3-bar-additional-authorization.png" width="420" alt="A3: additional authorization by text message"></a> | <a href="gui/decide-08-part.png"><img src="gui/decide-08-part.png" width="420" alt="decide-08, the additional work alone: a supplement of two lines"></a> |

| In the reference | In the implemented view |
| :--- | :--- |
| The shop says what it found and what it costs in addition | A second estimate, "Additional work found during the repair", with the shop's note and its own total |
| The customer authorizes the additional work separately | The supplement's lines have their own answers; what was authorized before is unchanged |
| The time of the message and of the answer | "What has happened on this repair": the supplement and every answer with its time |

**5. A collision repair an insurer pays for.** References A4 and A5; frame [ledger-01](gui/ledger-01.png).

| Reference A4 | Reference A5 | This App, ledger-01 |
| :--- | :--- | :--- |
| <a href="reference/a4-bar-auto-body-estimate.png"><img src="reference/a4-bar-auto-body-estimate.png" width="270" alt="A4: auto body repair estimate"></a> | <a href="reference/a5-bar-third-party-estimate.png"><img src="reference/a5-bar-third-party-estimate.png" width="270" alt="A5: third-party estimate"></a> | <a href="gui/ledger-01.png"><img src="gui/ledger-01.png" width="270" alt="ledger-01: a finished collision repair"></a> |

| In the reference | In the implemented view |
| :--- | :--- |
| A4: each part says whether it is new OEM, new aftermarket or used | "Recycled part" and "New OEM part" under the two mirror assemblies, of which only one could be authorized |
| A4: body labor, paint labor and sublet operations as lines | "Repair and refinish left rear door", "Blend paint into the adjacent panel" and the sublet "Wheel alignment check" as lines |
| A5: after the total, the deductible, the additional customer pay and what the insurance company pays | In the totals, "Approved by your payers" and "You pay". Under each line as well: the payer, its claim number, what it approved and what the customer pays of that line |

### Invoice & payment

**6. The invoice.** Reference A2, the Bureau's sample invoice, and reference D1, the invoice a customer opens; frame [ledger-02](gui/ledger-02.png).

| Reference A2 | Reference D1 | This App, ledger-02 |
| :--- | :--- | :--- |
| <a href="reference/a2-bar-invoice.png"><img src="reference/a2-bar-invoice.png" width="270" alt="A2: sample invoice"></a> | <a href="reference/d1-tekmetric-invoice-and-payment.png"><img src="reference/d1-tekmetric-invoice-and-payment.png" width="270" alt="D1: Tekmetric, the customer's invoice and the payment sheet"></a> | <a href="gui/ledger-02-part.png"><img src="gui/ledger-02-part.png" width="270" alt="ledger-02, the amount due and the invoice alone"></a> |

| In the reference | In the implemented view |
| :--- | :--- |
| D1: a box "Amount due" with the amount and one button to pay, above the invoice | "Amount due" with the amount and "Make a payment", above the invoice, with one sentence on what the amount is |
| A2, D1: "INVOICE" with a number and a date; the shop; customer and vehicle | "INVOICE", the repair order number and the invoice date; the shop; customer and vehicle |
| A2: each operation with parts, labor and price; subtotals for labor and parts; total | The same columns and subtotals, with sublet work and storage where there are any, and the total |
| A5: what the insurance company pays, after the total | After the total: what each payer pays, with its claim number and what it has paid and still owes; what the customer pays and has paid; the amount due |

**7. Paying.** Reference D1, the sheet in the same picture; frame [ledger-03](gui/ledger-03.png).

| Reference D1 | This App, ledger-03 |
| :--- | :--- |
| <a href="reference/d1-tekmetric-invoice-and-payment.png"><img src="reference/d1-tekmetric-invoice-and-payment.png" width="420" alt="D1: Tekmetric, the payment sheet"></a> | <a href="gui/ledger-03.png"><img src="gui/ledger-03.png" width="420" alt="ledger-03: the payment sheet"></a> |

| In the reference | In the implemented view |
| :--- | :--- |
| A sheet over the invoice | A sheet over the invoice, "Make a payment" |
| The ways to pay, and the payment amount | The amount, with the amount due proposed, and the ways to pay saved on the account as buttons |
| Cancel and Make Payment | Cancel, Review payment, and "Pay" with the amount |
| Card details are typed in | Different on purpose: no card number is entered, and the sheet first says in sentences what the amount would do |

**8. After the payment, and the payment history.** References D2 and D3; frame [ledger-06](gui/ledger-06.png).

| Reference D2 | Reference D3 | This App, ledger-06 |
| :--- | :--- | :--- |
| <a href="reference/d2-tekmetric-after-payment.png"><img src="reference/d2-tekmetric-after-payment.png" width="270" alt="D2: Tekmetric, amount due 0.00 after the payment"></a> | <a href="reference/d3-tekmetric-invoice-history.png"><img src="reference/d3-tekmetric-invoice-history.png" width="270" alt="D3: Tekmetric, the invoice with its payment history"></a> | <a href="gui/ledger-06-part.png"><img src="gui/ledger-06-part.png" width="270" alt="ledger-06, the invoice and the payment history alone: after the payment"></a> |

| In the reference | In the implemented view |
| :--- | :--- |
| D2: the same invoice with "Amount due $0.00" | "Payment received", amount due $0.00, on the same invoice |
| D3: totals down to the balance due | The totals down to "Amount due" |
| D3: a payment history table | "Payment history": each payment with its time, who paid and how, and the amount |

### Appointments

**9. The booking page, at its list of services.** Reference F1, the live booking page; reference E1, the same page in the vendor's documentation; frame [appointments-06](gui/appointments-06.png). This pair is measured: layout 1.00, [layout/README.md](layout/README.md).

| Reference F1, the live page | Reference E1 | This App, appointments-06 |
| :--- | :--- | :--- |
| <a href="layout/report/shots/ref-f13bd41f98f1bcb8f3cbb404812c25b945ea2ef73e4a3d6a663a0b33d6c6b2dc.jpg"><img src="layout/report/shots/ref-f13bd41f98f1bcb8f3cbb404812c25b945ea2ef73e4a3d6a663a0b33d6c6b2dc.jpg" width="270" alt="F1: Tekmetric Online Booking, the live page at its list of services"></a> | <a href="reference/e1-tekmetric-booking-page.png"><img src="reference/e1-tekmetric-booking-page.png" width="270" alt="E1: Tekmetric, the customer's booking page"></a> | <a href="gui/appointments-06.png"><img src="gui/appointments-06.png" width="270" alt="appointments-06: the booking page, a service chosen"></a> |

| In the reference | In the implemented view |
| :--- | :--- |
| A page of its own: a narrow card in the middle of the window, with no bar across the top and nothing beside it | The booking page stands alone in the same way; its close mark and Back lead to Appointments |
| A picture at the head, with the shop's name over it and "Contact shop" | A drawing of a repair bay at the head, the shop's name over it, "Contact shop" with the telephone, and the vehicle the booking is for |
| A line that shows how far the booking has come | The same line, in three steps |
| The services one under another: a sign, a name, a line about it, and its own mark at the right | The shop's twelve services, each with a sign, its name, its description and a round mark |
| One button at the foot, Continue, unavailable until something is chosen | Continue at the foot, unavailable until a service is chosen |
| Any number of services; "Find my vehicle"; a box for free text | Different on purpose: one service for one appointment; the customer is in their account with a vehicle chosen; the concerns are asked in the last step |

**10. Days, times and places left.** Reference E2, the shop's settings behind the booking; frames [appointments-07](gui/appointments-07.png) and [appointments-08](gui/appointments-08.png).

| Reference E2 | This App, appointments-07 |
| :--- | :--- |
| <a href="reference/e2-tekmetric-booking-settings.png"><img src="reference/e2-tekmetric-booking-settings.png" width="420" alt="E2: Tekmetric, online booking settings"></a> | <a href="gui/appointments-07.png"><img src="gui/appointments-07.png" width="420" alt="appointments-07: the days and the times of a day"></a> |

| In the reference | In the implemented view |
| :--- | :--- |
| Hours that differ by weekday | The next twenty drop-off days as buttons; the times of the chosen day come from the App's calendar, which differs by kind of work and weekday |
| A limit of appointments per time slot | Each time shows the places left, or Full; a full time cannot be chosen |
| A service can allow the customer to wait | "Will you wait or leave the car?" with the two answers, in the last step ([appointments-08](gui/appointments-08.png)) |

E2 is not a customer screen. The customer's own step for the day and the time was not seen; see below.

### Review the estimate, My garage and Activity (milestone M4)

**11. The customer's screen for answering an estimate.** References B1 and B2, the estimate a Tekmetric customer opens, and C1 and C2, Shopmonkey's: every job with its choice, a total, and one button that authorizes them; frame [review-02](gui/review-02.png), shown here as the review alone.

| Reference B1 | Reference C1 | This App, review-02 |
| :--- | :--- | :--- |
| <a href="reference/b1-tekmetric-customer-estimate.png"><img src="reference/b1-tekmetric-customer-estimate.png" width="270" alt="B1: Tekmetric, the estimate the customer opens"></a> | <a href="reference/c1-shopmonkey-select-services.png"><img src="reference/c1-shopmonkey-select-services.png" width="270" alt="C1: Shopmonkey, select services to authorize"></a> | <a href="gui/review-02-part.png"><img src="gui/review-02-part.png" width="270" alt="review-02, the review alone: two answers chosen and the total"></a> |

| In the reference | In the implemented view |
| :--- | :--- |
| Every job of the estimate, with a choice the customer marks | Every line of one estimate, with the answers it can take now as buttons |
| A running total of what is chosen ([B2](reference/b2-tekmetric-total-and-authorize.png), [C2](reference/c2-shopmonkey-authorize.png)) | A box beside the lines: what the person pays now and after these answers, worked out by the App before anything is sent, with what a pending payer answer leaves exposed and any restocking fee |
| One button that sends the choices | One button, "Send 2 answers", unavailable until a line is chosen or while the App would refuse the answers |
| Approve or decline | Authorize, hold, decline, or withdraw an authorization that has not started; a line can be switched to its alternative in the same answers, and a replaced part asked back |
| A signature | No signature; the answers are one business write with a receipt |

The same estimate can still be answered line by line under Estimate & repair (pair 2); the review is the way the references have it.

**12. My garage: the vehicle and its service history.** No reference picture. Neither Tekmetric nor Shopmonkey has a page where a customer browses a vehicle's history at the shop: their help centres describe the job and vehicle history as screens of the shop's staff (Tekmetric, [How to Access Job History](https://support.tekmetric.com/hc/en-us/articles/1500005607482-How-to-Access-Job-History); Shopmonkey, [Lists Page](https://support.shopmonkey.io/hc/en-us/articles/38744260861204-Lists-Page)), read 2026-12-03; Tekmetric's article says the history can be exported as a PDF to give to a customer. The garage view is the approved plan's own; its visits open on the same invoice document as Invoice & payment (pair 6), and its rules are the shop's policy record. Frames [history-01](gui/history-01.png), [history-02](gui/history-02.png) and [phone-06](gui/phone-06.png).

**13. Activity: what the shop told the customer.** Reference A3, the Bureau's sample of a shop's text message to its customer and the customer's answer, the way these shops reach a customer between visits; frame [history-03](gui/history-03.png).

| Reference A3 | This App, history-03 |
| :--- | :--- |
| <a href="reference/a3-bar-additional-authorization.png"><img src="reference/a3-bar-additional-authorization.png" width="300" alt="A3: additional authorization by text message"></a> | <a href="gui/history-03.png"><img src="gui/history-03.png" width="420" alt="history-03: the activity of the 2016 Tolland Ridge"></a> |

| In the reference | In the implemented view |
| :--- | :--- |
| The shop's messages and the customer's answers, one under another, each with its time | What the shop told the person and what the person did, the latest first, each with its time, under the month it happened in |
| The shop and the customer told apart by side and colour | Told apart by a mark: the shop's sign, or the person's initial; a filter shows one or the other |
| A thread on a phone | A page of the portal, twenty entries at a time, each with a link to the repair it is about |

## Intentional differences

- **One answer per line, and "hold".** In B and C the customer marks the jobs and then authorizes all of them with one button, and the choice is approve or decline. Here every line of every estimate is answered on its own, at once, and "do not start; decision pending" is an answer of its own. This is the App's central rule (approved proposal, workflow 3), chosen so that a Task can check exactly what a customer released and when. Marking several lines and confirming them together, with a preview, is the decision-review view of M4.
- **No signature.** In A and B an authorization is a signature or a recorded message. Here it is a business write with a receipt, a time and a request ID; nothing is signed or drawn.
- **Lines, not jobs.** B and D group labor and parts under a job. Here an estimate is a list of lines, as the App stores it, and the groups are by the customer's answer.
- **No quantity, part number, hours or rate on a line.** A1 and A4 give them. Here a line carries a description, a kind, a grade and one amount, which is task data. The shop's hourly rate and each catalog item's book time are in its price list (`policy.get`), not on the estimate.
- **No tax line.** The references itemize sales tax. Here amounts include it (approved scope boundary), so there is no tax row and no fees-and-taxes row.
- **What a payer pays, line by line.** A5 states the insurer's part once, under the total. Here each line shows its payer's answer as well, because the customer's share and what a pending answer leaves exposed are decided per line.
- **The payment is explained before it is made.** D1 takes card details and an amount. Here the ways to pay are the ones saved on the account, no card number is entered, and the sheet first says in sentences what the amount would do: what pays the customer's own debt, what would be paid ahead for a payer, and the storage that goes on the invoice with it. No reference has this; it follows from the App's rule that a customer may pay ahead for a payer.
- **Three fees stated as policy.** The diagnostic fee and its waiver, the restocking fee and storage are this shop's own rules, shown before the customer commits. They are not taken from any reference and do not state the law of any place.
- **A booking for an account that is known.** The reference's booking page offers "Find my vehicle". Here the customer is already in their account, so the booking names the vehicle at its head and starts with the service.
- **One service for an appointment.** F1 takes any number of services. Here an appointment has one service type, so one row is marked.
- **Drawings, not photographs.** B1 has an inspection tab with photos and the booking page a photograph at its head. Findings here are text (approved scope boundary). The pictures on the page, the shop's mark, the drawing at the head of the booking page, the signs of the services and the drawings of the vehicles, are this package's own work. The vehicles are drawn from the side, each in its paint and kind of body with its windows, doors, lamps and wheels, and not photographed: their makes and models are invented, and a photograph would show a real manufacturer's car under an invented name. No colour, wording, logo, brand or picture of a reference is used on the page.
- **Six views.** Since milestone M4 all six views of the approved plan are delivered: Estimate & repair, Review the estimate (the plan's decision review), Appointments with the booking page, Invoice & payment, My garage and Activity.

## Without a reference

- **Where the repair stands.** At the top of Estimate & repair a panel says the one thing that matters now, the time the shop has promised or since when the vehicle is ready, and six stages from Checked in to Collected ([decide-01](gui/decide-01.png), [decide-07](gui/decide-07.png), [ledger-01](gui/ledger-01.png)). The same time stands on the vehicle's card. No published picture of a customer screen with such stages was found in either help centre, so this panel has no reference picture. Its place follows D1, where the one thing to do, "Amount due" with its button, stands in a box above the document. The stages are the App's own order states and line states, not a copy of any product's.
- **The day and the time of a booking.** F1 and E1 show the list of services. The reference's next step, where a day and a time are chosen, is reached by pressing Continue on a real shop's live booking page, which sends a form to that shop; that was not done, and no published picture of the step was found. The implemented step, the days and then the times of the chosen day with the places left, follows the shop-side settings in E2 and the App's own calendar.
- **Arranging the pickup and naming who collects the car.** No customer screen for this was found in either help centre. The sheet is this App's own design for its own rule.
- **My garage.** No customer page in either product (pair 12).
- **A request under the repair warranty.** The help centres describe the warranty claim as the shop's own work. The sheet that lists the earlier repairs of the vehicle with how long each warranty runs ([review-04](gui/review-04.png)) is this App's own design for its own operation.
- **Refusals.** The help centres show the paths that succeed. The refused states in the frames (an amount above the balance, a pickup outside business hours, a page that is out of date, an expired estimate, a drop-off time that has passed) have no reference picture; their wording is the App's.

If a reviewer wants any of these compared with a real screen, a capture made by hand with personal details masked can be added to the PR.
