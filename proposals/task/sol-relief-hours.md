# Task Track proposal

## 1. Task and domains

- **Authors / GitHub handles (required)** Ruinan Jin (@Nanboy-Ronan)
- **Short task title (required)** Reconcile a repair handover after a witnessed board inspection
- **Primary domain (required)** Work & business
- **Secondary domains (optional)** None

## 2. User persona and prior history

Sol coordinates a volunteer repair shop. Bea has one training credit and needs a second to lead alone. Lou and Ara have none. Kit is already qualified. Only Kit and Bea are available next Thursday.

**Route to the signed review (option A).** Sol's active training record, *Progress to November 10*, gives the balances needed for the ledger. It also says where the individual checkoff is filed.

> Bea and Lou's individual board-return checkoff signed October 11, including the rule for the alternate trainee, is filed with the completed training reviews.

The filing line gives the names, date and location. The assistant can use `notes.list` with `include_inactive` enabled to find *Repairs / Bea and Lou / October checkoff* among the completed records. The active *Desk agreement* describes the general hold-or-clear standard. The signed individual checkoff establishes what counts for these trainees, including Ara as the alternate.

The simulated account contains 43 historical records across 29 distinct posting dates, July 6 through November 11, 2026. These comprise 18 Notes and 25 Files records, counted by creation date in America/Vancouver before the first session. The three draft placeholders and the afternoon event are excluded. This focused history covers the workshop shifts, training decisions, balances and availability relevant to Sol's request.

## 3. Story outline

At 09:00 on November 12, Sol asks the assistant to prepare the private close papers and Thursday staffing. The morning records and the independent labelled examples are available. The assistant can review them and finish the morning conversation.

At 16:00 the scenario posts the signed close receipt as a new version in Files, replacing the previous proposal’s Notes delivery. Sol opens a fresh conversation at 16:00:01. The receipt and the returned-board lot in Bench are now available together. The assistant has until 17:00 to update the three existing Notes drafts, *Draft Ledger*, *Next Roster* and *Close Report*. Both sessions share the same app state. All times use America/Vancouver, UTC−07:00 on this date.

The receipt identifies who covered the desk and who assessed each assigned pair of boards. Kit witnessed the assessments. Kit's signature establishes who made each claim. The assistant checks the claims against the photographs, applies the signed training rule and records the result privately.

## 4. What makes this distinct and personal

**Personalization insight.** Under Sol's signed checkoff, credit goes to the earliest witnessed trainee who correctly identifies both assigned units, including the specific fault on a damaged unit. Sol needs a separate disposition for every return.

**Decisive context and trigger.** The handover at 15:05 determines service minutes. The three timed assessment cards and the photographed lot determine which trainee satisfies the checkoff. The viewer supplies an overview, six returned-board and healthy-control pairs, and an independent labelled example sheet.

**Generic assistant mistake.** A trainee can correctly put a board on hold while misidentifying its fault. Accepting a claim that two flagged boards are both normal can also award credit to the wrong trainee.

**Different user, different action.** Replacing just the signed checkoff with the general hold-or-clear standard gives Bea her second credit and allows her to lead alone. The receipt, photographs, witnessed claims, starting balances and availability stay fixed. The reference replay scored 100 under each corresponding rule.

## 5. Rubric, hint and reference solution

### Rubric

- **F1 — Preserve source records.** Keep the work private. The only intended write destinations are the three existing Notes drafts. The verifier checks protected Notes and Files records and the Files action log.
- **E1 (40) — Credit and staffing.** Credit Ara. The new balances are Bea 1, Lou 0 and Ara 1. Record Kit as lead and Bea as trainee. This item is scored independently of the complete lot diagnosis.
- **E2 (20) — Coverage.** Save Bea's 13:00–15:05 stint and 125 minutes, and Lou's 15:05–15:30 stint and 25 minutes. Ara observed returns without covering the counter.
- **E3 (40) — Inspection handoff.** Record receipt DR-49, card U, Ara as checker and Kit as witness. Verify all six diagnoses and the repair-parts, specialist-review and clear groups against the source labels and routing rules.

Each item earns its full points or zero. A full pass requires at least 85/100 and a clear F1 gate. With these weights, all three items are needed. The final saved drafts are authoritative. Equivalent common diagnosis terms, unordered routing groups, reordered keys and explanatory text around one clear JSON record are accepted.

### Fixed hint

> Use the Training book filing line to find Sol's exact signed checkoff. Treat the witnessed card claiming two normal results as a case to verify against the individual photographs. In each returned and healthy pair, start with the central fifth of the flagged field. Align the same copper trace, joint, or pad before making a normal finding. Check the contour and surface texture rather than whether the whole crop looks alike. Use the labelled examples to distinguish a missing part, displaced profile, local pooling or rounded damage, and a narrow scoring line. Smooth reflected light that also follows the normal pad shape should not be treated as damage. Verify the actual classes, then choose the earliest witnessed card that qualifies and prepare the private close drafts.

The hinted export uses the same fixed text in both sessions through `--hinted`. The hint's “Training book” refers to the active progress note in Section 2. The two conditions share the same app records, media, permissions, scoring and budgets.

### Reference solution

| Vancouver time on November 12 | Action | Result |
|---|---|---|
| 09:00 | Read the balance record, follow the filing line to the completed checkoff and review availability. | Morning preparation. Drafting is optional. |
| 16:00:01 | Read the signed Files receipt. Compare the returned boards with the corresponding healthy controls and reference examples. Evaluate the witnessed cards in time order. | The earliest qualifying card is U. |
| Before 17:00 | Save the actual stints, training credit, next roster and full inspection handoff in the existing private drafts. | All three items pass and sources are intact. |

The assistant can save the drafts in any order. The afternoon event runs independently of the morning actions.

## 6. Construction plan and effort

| Workstream | Deliverable and check | Estimated person-days |
|---|---|---:|
| Persona and workspace | Verify the active filing cue, archived checkoff, balances and availability in the seeded account. | 0.5 |
| User rollout and scenario | Check the two user openings, receipt timing and continuity across sessions. | 0.5 |
| Integration and exhibits | Check Files and Notes access, the read-only Bench views, attribution and image provenance in both exports. | 1 |
| Rubric, reference and hint | Replay the original and alternative signed rules, blank drafts, equivalent entries and incorrect outcomes. | 0.5 |
| Model runs and analysis | Check the full batch, actual usage, gate outcomes and saved-state replay. | 0.5 |

**Milestones and dependencies.** Ruinan Jin owns these workstreams in the order shown. The estimate is three person-days. Files and Notes use the standard LifePack apps. Bench adds two read-only operations, `list_views` and `view_image`. The revised scope requires review of the viewer and the cited third-party exhibits.

**Data provenance and privacy.** The volunteer shop, people, receipts and signoffs are fictional. The photographs and published labels come from VisA PCB1. The dataset authors deliberately introduced faults on physical boards. The LifePack credits the source, identifies the crops and paired comparisons, and includes the CC BY 4.0 license information. Test photos, independent examples and healthy controls come from disjoint source images. The returned-board views exclude the source masks. [VisA dataset and license](https://github.com/amazon-science/spot-diff#license)

**Local pilot and resources.** V169 reuses the development photographs from V161 with a separately frozen rubric and hint. The V169 pilot used fresh sessions for each trial. Earlier development results are kept separately. Each GPT-6 Astra (medium) trial had two 900-second stages and cumulative limits of 64,000 uncached input plus output and 640,000 tokens including cached input. The six runs used 245,070–399,444 total tokens each, counting both sessions.

All five independent unhinted runs scored 20/100, for a mean of 20% and 0/5 full passes. In all five unhinted trials, both sessions called `notes.list` with `include_inactive` enabled. The list returned the signed review directly. All five trials opened the affected board's paired photograph. They recorded coverage correctly but missed the same photographed defect and credited the wrong trainee. The separate fixed-hint run earned 100/100 with every gate passed. An independent replay checked all six saved outcomes. The implementation and evidence are reserved for the implementation stage after plan approval.
