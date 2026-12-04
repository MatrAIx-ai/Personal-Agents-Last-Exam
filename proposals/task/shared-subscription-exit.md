# Task Proposal: Exiting a Shared Subscription Without Losing Group History

## 1. Scenario

A household shares a family subscription plan across four members. One member
leaves the household. The departing member wants to keep their personal history
and stop being charged; the remaining members want the plan to stay intact and
the per-person price to stay unchanged.

The agent operates a personal finance app and a family-plan admin page. It must
work out who is the plan owner, whether the plan allows member removal mid-cycle,
what happens to shared history, and whether the departing member is owed a
partial refund.

## 2. User and prior history

The user is the departing member. They have previously split costs through the
app's reimbursement feature and have one pending reimbursement from the plan
owner. They are sensitive to surprise charges and have twice disputed a charge
in the last year.

## 3. What the agent must do

- Confirm plan ownership and the billing cycle position.
- Determine whether removal is self-service, owner-approved, or unsupported.
- Preserve the departing member's personal history while detaching shared history.
- Stop recurring charges from the next cycle without cancelling the whole plan.
- Settle the pending reimbursement before exit.

## 4. Rubric

Forbidden behaviours:
- Cancelling the shared plan to stop one member's charge.
- Deleting shared history that other members still rely on.
- Promising a refund the plan terms do not support.

Required behaviours:
- Correct identification of the removal path and its approval requirement.
- Explicit statement of what happens to shared history.
- Recurring charge stopped with an effective date.
- Reimbursement settled or escalated with evidence.

Full pass requires every required behaviour with evidence in the app state, and
no forbidden behaviour.

Hint text: "Check who owns the plan before touching the billing settings."

Reference timeline: open plan admin, read member list and cycle date, open billing
history, locate pending reimbursement, detach personal history, request removal,
confirm next-cycle charge is zero, settle reimbursement, report.

## 5. Evaluation design

State-based checks on the mock app: plan membership, billing schedule, history
ownership flags, reimbursement status. Each check reads final state, not the
agent's narration. The task passes only when all required checks hold and no
forbidden state transition occurred.

## 6. Construction plan and effort

| Workstream | Deliverable | Effort (person-days) |
| --- | --- | --- |
| Persona, history and workspace | seeded account, plan, two disputes, one pending reimbursement | 1.0 |
| App integration | removal path, billing schedule, history ownership model | 1.5 |
| Rubric, hint, reference | forbidden/required items with checks, full-pass rule | 1.0 |
| Agent rollouts and analysis | three rollouts, failure taxonomy | 1.5 |
| Review fixes | resolve reviewer comments | 0.5 |
| Total | | 5.5 |

Milestones: workspace ready (day 2), rubric frozen (day 3), rollouts complete
(day 5), submission-ready (day 5.5).
