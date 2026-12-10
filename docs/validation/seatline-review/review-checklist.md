# Seatline reviewer checklist

[Implementation review](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/45#pullrequestreview-6121618866) · [GUI evidence follow-up](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/45#issuecomment-7298372101)

## Required changes

| Item | Local result |
| --- | --- |
| 1. Capture the original product | Captured public Ticketmaster discovery, event seat map and cancellation, plus the member sign-in boundary. Two matching states are [paired and scored](../../../apps/seatline/evidence/layout/report/index.html). The [proposed substitute for protected states](README.md#ticketmaster-comparison) needs reviewer agreement. |
| 2. Align the information layout | Added section prices and controls, pointer and keyboard seat details, a virtual-clock hold countdown, itemized checkout, payment and delivery terms, grouped orders and user-facing status text. The stale price flow shows both totals and requires confirmation again. |
| 3. Capture workflows in order | The [workflow index](README.md#ordered-seatline-workflows) covers empty, refusal, confirmation, cancellation and reload. Corrected the archived same-section screenshot description and replaced it in the current evidence with a true B11/E12 purchase. |
| 4. Verify the base Host | The stock Host serves `/style.css` and the original concert image. Seat map bytes still require the proposed show-parent registration. Infra review remains open for that registration. |
| 5. Document the M2 evaluation dataset | The [data proposal](data-plan.md) records the 24-month window, November 2026 source anchor, synthetic partitions and reproducible count plan. Confirm the plan with maintainers before M2 delivery. |
| 6. Refund paid tickets before issue | Ticket eligibility now uses account, holder, status, policy, deadline and outstanding transfers. Core and browser checks cover cancellation and reschedule, refusal without issuance and payment exactly once to the original payment reference. |
| 7. Resolve or list missing scope | USD and retained fees appear in previews. A second buyer's session cannot hold the same seat. Age restrictions, extras and expanded currency scenarios, postponement and venue changes are recorded as M2 work. |
| 8. Run independently | App-only commands run from a copied folder. Public Runtime and Mail/Calendar directories are explicit inputs. The connected router uses its own disposable assembly with the exact submitted App files. |

## Additional changes

| Item | Local result |
| --- | --- |
| 1. Shift related times on reschedule | Shift doors and transfer close with the start. Shift a delivery window that has yet to open and retain an open window. Refund deadlines follow the separate published policy. |
| 2. Validate organizer dates | Reject a start at or before the virtual clock. Validate doors, delivery release and transfer close against the new start. Refund deadlines can extend past the start under the stated policy. |
| 3. Separate send and return decisions | Send is the default business selector. Require explicit return selection for a return match. Exact-ID matches still work. |
| 4. Clarify the mandate limit | Document the per-purchase cap. A refund requires a current mandate with refund permission, independent of its amount. |
| 5. Preserve expired history | Release and cancellation now return closed status once the respective record expires. They preserve the expiry state and do not emit a cancellation notice. |
| 6. Test additional events | Core tests cover inventory conflict, transfer/refund refusal, creation-time bounds and show cancellation. |
| 7. Make Mail notices readable | Use event, recipient and seat names in the body. Keep correlation IDs in the structured envelope and trace. |
| 8. Explain the tool count | Document the two added reads, workspace and map. |
| 9. Explain the event and message formats | Document the event `source_ref`, stored `decision_source_ref` and the Mail object's `ticketing_record` type. |
| 10. Identify the archived versions | The first implementation's evidence now records the App and runtime file equivalence between `7b9ddf5` and `60693f1`. |
| 11. Support offline browser reproduction | The [startup guide](../../../apps/seatline/README.md#run-the-app) records the fixed Playwright version and browser path. The [workflow index](README.md#ordered-seatline-workflows) supplies manual steps. |
| 12. Align with upstream | Validated against public base `40393ae`. The local revision uses its stock Host file. The update includes that upstream base and preserves the PR branch history. |
