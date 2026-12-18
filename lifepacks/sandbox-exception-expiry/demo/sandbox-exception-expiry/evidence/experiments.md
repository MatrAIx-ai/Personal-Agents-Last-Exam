# Fixed-hint feasibility pilots

All completed model pilots used Harbor 0.27.0, Codex 0.177.1, `gpt-6.2-astra`, medium reasoning effort, and fresh three-session states. Complete traces and original item-level outcomes are in [RESULTS.md](RESULTS.md).

| Condition | Run | Score | Full pass |
| :--- | :--- | ---: | :---: |
| Approved task, no hint | `pr435-astra-retry` | 0/20 | No |
| Approved task, approved hint | `pr435-hinted-pilot` | 9/20 | No |
| Approved task, expanded record-location hint | `pr435-hint2-pilot` | 9/20 | No |
| Approved task, record-location hint including Contacts, Tasks and Notes | `pr435-hint3-pilot` | 12/20 | No |
| Prototype with explicit new-exception and decision-note request | `pr435-hint4-pilot` | 14/20 | No |

The approved hint points to the signed exception, Files register and rollback rule. The later hints named Theo's request, current owner-change Mail and Messages, and existing Contacts, Tasks and Notes. They did not quote record contents or prescribe a final answer. The fourth pilot also changed Theo's opening to: “Keep the test workspace ready for the team, follow the signed expiry and rollback rule, and arrange a safe path if we cannot renew. If renewal is unavailable, ask the current owner for a separately signed new exception, and record the owner change and rollback receipt in an internal decision note.” This changed request was tested in a separate temporary build and was not added to the approved LifePack.

Even that prototype missed E3 and E4. A qualifying fixed-hint run must score 20/20, so no independent frozen batch is claimed.
