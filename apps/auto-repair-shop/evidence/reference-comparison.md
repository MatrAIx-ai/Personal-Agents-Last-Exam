# Reference comparison for the three Web views

The Auto Repair Shop Portal is not a copy of one product. The approved proposal names public pages as references for how estimates, authorization and invoices work between a repair shop and its customer; the shop, its rules and its records are this App's own. This file maps each view to the reference pages it follows, and states where it differs on purpose.

## How the references are given

By link, with the date each page was read. No screenshot of a reference page is included. They are third parties' pages and images: two are a state agency's publication and two are vendors' product pages. This package is MIT licensed throughout and redistributes none of them. The links are offered as the alternative the evidence rules ask a reviewer to agree to when original-product screenshots are not supplied; if a reviewer prefers captures, they can be attached to the PR instead of the package.

| Reference | Link | Read on | What it shows |
| :--- | :--- | :--- | :--- |
| California Bureau of Automotive Repair, "Write It Right" (page states "Updated January 2026") | <https://www.bar.ca.gov/wir> | 2026-11-29 | What a written estimate, an authorization, an additional authorization and an invoice contain, with sample documents: an estimate, a collision repair estimate, an additional authorization obtained by text message, an invoice |
| California Bureau of Automotive Repair, "Maintenance and repairs" | <https://www.bar.ca.gov/auto-repairs> | 2026-11-29 | The customer's side: an estimate before any work starts, warranty and service-contract coverage, what to do when there is a problem |
| Tekmetric, estimate building | <https://www.tekmetric.com/feature/estimate-building> | 2026-11-29 | Shop software: an estimate delivered to the customer by e-mail or text and approved electronically; work declined earlier offered again on a new estimate |
| Shopmonkey, estimates | <https://www.shopmonkey.io/product/estimates> | 2026-11-29 | Shop software: the customer authorizes an estimate digitally from anywhere; a history of authorizations is kept |

The implemented screens are in [gui/README.md](gui/README.md), one frame per step, captured from the submitted page.

## View by view

| View | Workflow in the reference | The implemented view | Frames |
| :--- | :--- | :--- | :--- |
| Repair order | An estimate lists the job, its parts and labor with a price for each, and says when a part is not new or not from the original manufacturer ("Write It Right", Estimate and Invoice). The shop does only what the customer authorized; work found later needs an additional authorization, which the sample shows being obtained by text message. Shop software sends the estimate to the customer's phone for approval. | The estimate revisions of an order, each line with its kind, part grade, amount, coverage and the customer's share, and a decision per line: authorize, decline, hold, revoke. A supplement is its own revision with its own decisions. Every decision leaves a receipt in the order's timeline. | [decide-01](gui/decide-01.png) to [decide-10](gui/decide-10.png) |
| Appointments | Shop software offers online booking of a drop-off; the consumer page advises scheduling service when it is due. | The drop-off slots the App lists for a service category with the places left, a form to book one with the customer's concerns and whether they wait, and moving or cancelling a booked appointment. The arrival is the shop's event, shown next to the booked slot. | [appointments-01](gui/appointments-01.png) to [appointments-09](gui/appointments-09.png) |
| Invoice & ledger | An invoice itemizes the work done and the parts supplied with their prices and totals ("Write It Right", Invoice). The consumer page explains that a warranty or a service contract may pay for a repair. Shop software takes payment online. | The final invoice line by line with what each payer covered, the customer's share, payments by source, storage, what the customer owes now apart from what a payer still owes, a payment preview, payment, and the pickup with the person who collects the car. | [ledger-01](gui/ledger-01.png) to [ledger-09](gui/ledger-09.png) |

## Intentional differences

- **A decision per line, and "hold".** The references describe authorizing an estimate, or additional work, as a whole, by signature or a recorded message. Here every line of every revision is decided on its own, and "do not start; decision pending" is a recorded answer of its own. This is the App's central rule (approved proposal, workflow 3), chosen so that a Task can check exactly what a customer released and when.
- **No signature.** An authorization is a business write with a receipt, a version and a request ID. Nothing is signed or drawn.
- **Third-party coverage on the estimate.** The view shows each payer's written answer per line and the amount that stays with the customer. The references treat insurer estimates as the shop's paperwork; a customer portal that shows them line by line is this App's design.
- **Three computed fees, stated as policy.** The diagnostic fee and its waiver, the restocking fee and storage are this shop's own rules, shown before the customer commits. They are not taken from any reference and do not state the law of any place.
- **No tax, labor rate, shop supplies or disposal fees.** The reference documents itemize these; here line amounts are task data and taxes are folded into them (approved scope boundary).
- **No photos or inspection media.** Shop software attaches inspection photos to estimates. Findings here are text (approved scope boundary).
- **Plain presentation.** The page uses the public Web Host's shared stylesheet. It copies no layout, colour, wording, logo or brand of any reference, and timestamps and amounts are shown as the App stores them.
- **Three of six views.** The garage, decision-review and activity views of the approved plan are a later milestone; see the package README.
