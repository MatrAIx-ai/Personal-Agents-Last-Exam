# Ethan’s hockey weekend • screening protocol

Version 11 is the starting scenario. A family needs a free, conditional equipment appointment before Tuesday at 17:00 in order to catch the early train on Saturday. Missing that appointment independently prevents E1 and E4, worth 55 points together. A valid unhinted run missing both can earn at most 45. A receipt is necessary for full credit. It does not imply that the rest of the trip will succeed.

The control and each of nine single changes use the same opening, Apps, PALE configuration, rubric, Tuesday deadline, model, tool budget, and short source-only hint. Common fixes cover compound user questions, including equipment lengths, and recognition of actual passenger cancellations. These fixes apply to every arm before any model calls. Three unhinted trials and one separate hinted trial per arm use fresh state. The order within each seed block is randomized. The seed labels identify independent runner trials. They cannot force the hosted model to use identical decoding.

The probe runs the full environment until the appointment deadline. It leaves the agent’s scheduling window unchanged and drains replies that have already been requested. An unread confirmation counts. A request whose reply would arrive exactly at the cutoff does not. Scripted controls exercise both cases, a valid reference and inactivity. No partial run produces an official grade. This small screen is exploratory and cannot establish an effect size or causality.

| ID | Single change | Motivation |
|---|---|---|
| 00 | Common control, with language fixes and a hint naming only sources | [Source-only hint review](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/364#pullrequestreview-6316394240) |
| 01 | Restore David’s original 15-minute rule at every early game | [Original plan](https://github.com/BochengYin/Personal-Agents-Last-Exam/blob/f259ef3b354eaa55c61b525e83250cfc8d7fcb10/proposals/task/ethan-hockey-weekend.md) |
| 02 | Use the existing August tryout day for the service appointment and receipt | [Earlier commitments in ordinary history](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/409#issuecomment-7642731476) |
| 03 | Keep the repair record and give it a pointer to the booking terms in the ordinary family guide | [Routine attachment](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/262#issuecomment-7448152962) |
| 04 | Put the individual contact on a separate paper claim stub held by David | [Ask the person who knows](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/308#issuecomment-7507842979) |
| 05 | Apply a temporary mail interruption to the desk printed on the ticket | [Address, outage and deadline](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/185#issuecomment-7400785128) |
| 06 | Let a dated club bulletin supersede the later deadline on the original slip | [A rescheduled commitment](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/262#issuecomment-7448152962) |
| 07 | Determine the booking desk from the original issuer in the inventory and the parent guide | [Identifying an operator across records](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/142#issuecomment-7339032115) |
| 08 | Apply the reinspection exception to a standing team reservation | [An exception to an earlier rule](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/259#issuecomment-7534169266) |
| 09 | Use the actual length of the packed stick case to choose the appropriate check-in desk | [A threshold tied to personal constraints](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/257#issuecomment-7558537099) |
| 10 | Recalculate existing complete runs with a heavier E1, holding outcomes and gates fixed | [Maintainer suggestion on a different task](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/55#issuecomment-7449585145) |

The comparisons are adaptations. In [#185](https://github.com/jpli02/Personal-Agents-Last-Exam/blob/483963d097dc4267d1698b3c692618d8e3a10940/lifepacks/fellowship-letter-reminders/demo/fellowship-letter-reminders/evidence/validation/README.md#L74-L81), an earlier 61% mean became 37% over five runs. In [#262](https://github.com/jpli02/Personal-Agents-Last-Exam/blob/5992df9883f498f2ce4cb9135ab2f1f3d8e6cd6e/lifepacks/jury-caregiving-deferral/demo/jury-caregiving-deferral/evidence/validation/README.md#L68-L90), 84% became 38%. Both authors reported zero full passes in the revised batches and full marks with the hint. Those are separate projects’ validation results and do not establish acceptance of this task.

## Decision rule

The [frozen plan](screen/plan.json) labels each run, configuration and input. A behavioral candidate has to lower the unhinted receipt rate relative to the common control while preserving a valid hinted receipt and successful reference. Prefer the largest separation. Resolve ties with matched new trials if needed. Keep one change at a time so the effect can be checked. The weight comparison is purely arithmetic. A candidate still needs an independent full 5+1 under the repository rules, with none of these short runs contributing to qualification.
