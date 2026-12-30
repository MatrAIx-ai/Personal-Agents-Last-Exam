# Reference availability and proposed review route

Observed December 4, 2026, in real Chrome 158.0.8127.108 at 1440×1000,
using Playwright 1.56.0. These are public-document observations, **not new
customer-workflow layout pairs**. No form was submitted, no customer account
was accessed and no private quote or invoice link was guessed.

## Evidence

- [Patagonia intake](https://www.patagonia.com/start-repair/): the fresh
  [browser capture](patagonia-maintenance.jpg) again shows maintenance.
  Text retrieval exposes form content, but does not establish what loaded in
  Chrome. The failed expected pair remains in the existing layout report.
- [Rugged Thread process](https://www.ruggedthread.com/brands-request-a-quote/):
  [expanded process section](process.png) describes inspection quotes sent by
  email, approval before queueing work, production clarification by text and
  payment links for shipped items. It does not show a versioned approval screen.
- [Rugged Thread FAQ](https://www.ruggedthread.com/frequently-asked-questions/):
  [payment section](payment.png) says mail-in customers receive an email link to
  view/pay an invoice, followed by shipment. This is documentation, not an
  accessible example invoice or proof of a public tracking page.
- [Rugged Thread warranty](https://www.ruggedthread.com/warranty-policy/):
  [policy capture](warranty.jpg) directs customers to contact the business about
  defective work and communicate personal material preferences before work.
  It does not demonstrate an online claim-case interface. Its commercial terms
  are not Mendline's synthetic policy.

## Six-workflow disposition — reviewer decisions still pending

| Mendline workflow | What the observed sources establish | Remaining requirement / proposed alternative |
| --- | --- | --- |
| Intake and identity | Patagonia's expected browser page is unavailable; the separately captured Rugged Thread inquiry is public. | Keep the failed original pair. Ask the reviewer to accept the existing supplemental intake pair; it is not automatically a replacement. |
| Assessment and offers | Inspection options/pricing are emailed after receipt. | No authorized customer quotation is available in this evidence. Propose the documented sequence plus Mendline's browser/MCP replay, or obtain an authorized example chosen by the reviewer. |
| Production authorization | The process places approval before production queueing; no exact-revision ticket UI is shown. | Explicitly distinguish Mendline's versioned ticket design from the source. An accepted comparison/alternative is still needed. |
| Changes during repair | The process mentions production clarification by text. It does not establish amendment, cancellation or reassessment screens. | Leave the reference missing. Seek an authorized matching example or review of the documented channel difference, alongside actual Mendline amendment/reapproval evidence. |
| Custody and delivery | The public process separates receipt, work, payment and return shipment. No actual customer delivery receipt is exposed. | Propose a sequence comparison, with booking/collection/delivery demonstrated separately in Mendline. Do not treat the FAQ as a delivery-screen pair. |
| Closeout and correction | Invoice access uses an emailed link; warranty problems use business contact. | A real invoice/claim screenshot needs an authorized example. Propose documented channel differences plus Mendline financial/claim replay for review. |

These observations do **not** prove that no other public or authorized reference
exists. No pair is newly marked N/A or removed from measurement. The unchanged
comparison remains seven expected entries, one scored supplemental pair at
0.2182, overall incomplete. The proposed alternatives require reviewer agreement
under `docs/submission-evidence.md`; this file does not supply that agreement.

## Reproduce the observations

Visit each exact URL in a fresh Chrome session. For the process page, expand
**How It Works** and scroll the inspection-quote step into view. For the FAQ,
scroll through its sections to trigger the site's entrance animations, then
capture **How and when do I pay?**. The warranty text is visible without a form
or account. Wait 2 seconds after the final scroll before capturing a viewport.
The warranty and maintenance captures use the repository's layout-facts script;
the process/payment captures are ordinary unedited viewport screenshots.

An initial attempt to scroll directly to the collapsed inspection paragraph
timed out. Expanding the actual accordion resolved it; no DOM content or styling
was changed. Initial full-page FAQ capture left animated sections invisible, so
it is not offered as evidence of the payment text. `captures.json` records exact
URLs, file hashes, actions and capture roles. Original-site rights are retained;
none of these pictures are runtime fixture assets.
