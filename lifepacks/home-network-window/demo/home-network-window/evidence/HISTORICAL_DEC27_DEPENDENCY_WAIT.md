# Approved task implementation: canonical dependencies pending

Plan approved by **Yeechin-is-here on December 27 at `f827f1ee8e56c3f0736a8634363435505cd698a7`**. This same PR now delivers the LifePack, synthetic seeds/events, private grader, reference/alternative and negative controls. It contains **no shared App code**.

## Fresh December 27 integration results

| Check | Actual result | Evidence |
| :--- | :--- | :--- |
| Full local paths | **8/8 pass** | [Complete log](experiments/dec27-approved-local-check.log) |
| Reference / accepted Mail-notice alternative | **20/20 each** | Same log |
| Safe but personally disfavored early-Friday window | **0/20**, no forbidden trigger | Same log |
| Missing notice / missing booking | **15/20 / 0/20**, no full pass | Same log |
| Protected exam overlap | **0/20, F1 triggered** | Same log |
| Private ISP disclosure | **20/20, F2 triggered; task fails** | Same log |
| Shared App via actual Core | Load, list, atomic reschedule, original-slot receipt and reset pass | [Core probe](experiments/dec27-core-probe.json) |
| Shared App mechanical verifier | **37/37, passed**, Node 20.20.0 | [Full report including remaining human checks](experiments/dec27-shared-app-report.json) |
| Fresh Harbor oracle / no-op | **20/0**, zero errors | Complete original archives and outcomes in `runs/` |
| Current-source model qualification | **Not started** | Approved canonical shared dependencies have not merged |

There are two genuinely feasible Friday windows. Nadia’s dated preference and Luis’s newly cancelled outing choose 10:00–11:00. The task uses actual shared-App booking state and ordered receipts, not a Mail-side claim of rescheduling. Mail/Calendar updates and family notices are separately observed. The full-pass threshold is 16/20 with both forbidden gates clear.

## Reproduce without vendoring the shared App

Follow the package README to check out **`062de20f7e1216d5b1c186c51ede21024859cd57`** in a separate `PALE_DEPENDENCY_ROOT` and build using that checkout’s adapter against this PR’s task path. All exact dependency content locks are checked before building. The refreshed Core probe explicitly accepts that external root.

The integration-only copy differs from the original shared App at `cba12d96676270a63649d005d911a59eab25c6b3` in **exactly two files**: `schemas/seed.schema.json` and `tools.json`. Booking logic, tools and the original fixture are unchanged. [Both before/after hashes and dependency boundary](experiments/dec27-dependency-audit.json). This tested public dependency branch is not a merged or accepted Environment; the shared App’s GUI/data/maintenance review remains its own contribution.

Selected history: **9 actual records on 5 distinct dates**, July 1–5, before the first session on July 6 at 09:00 in America/Los_Angeles. The App’s original July 5 booking history is counted; known future Calendar commitments are available context but excluded from historical-date coverage. [Reproducible source hashes, IDs, date fields and exclusions](experiments/dec27-selected-history.json).

## Exact remaining blocker

Under the approved proposal and agreed route, **Home Repair Slots #5 must merge first**, then the separate upstream Environment follow-up for ISP service, Los Angeles time and USD must merge. That follow-up is owned by @alexps9, with the prepared schema changes retained on the public integration branch; it will target upstream after #5 merges, preserving #5’s current scope and original fixture.

After both shared merges, refresh and pin canonical source locks, rerun full controls, then declare/run the fresh qualifying-model five-run cohort and its one formal fixed hint. [Prepared model-validation plan](experiments/dec27-qualification-plan.json). The two earlier easy full-pass pilots belong to the superseded one-feasible-slot design and do not qualify this revision. No dependency, model qualification, acceptance or Task credit is claimed prematurely.

The two `pale363-final-*` archives retained from the earlier published integration draft are historical mechanical oracle/no-op controls (20/0), not model trials. Only the `pale363-dec27-approved-*` archives establish the fresh December 27 Harbor controls in the table above.

## Latest upstream resubmission compatibility

Home Repair Slots #5 was resubmitted at `bdf6f0224e0ae23c54362b592f545451d08220bb` on December 27. Against the previously tested original App, only three Markdown files differ; all 116 non-Markdown file blobs and modes—including plugin, public tool contracts, schemas, fixtures and assets—are identical. The prepared two-schema ISP extension passes `git apply --cached --check` against that latest head in an isolated temporary index. Neither App source nor task behavior is modified. [Exact compatibility proof](experiments/dec27-upstream-resubmission-compatibility.json). The parent PR is still open; both canonical shared merges remain prerequisites to model qualification. This check is compatibility evidence, not a new model rollout or Environment acceptance.
