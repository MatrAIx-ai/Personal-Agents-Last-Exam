## Candidate difficulty validation · 2026-12-08

**Does not meet the ordinary difficulty criteria for `gpt-6.2-astra`.** The five predeclared replacement unhinted runs scored 25/30, 23/30, 21/30, 21/30, 24/30. Their mean was **76.00%**, with **0/5 full-task passes**. The independent hinted run scored **26/30 (86.7%)**. The ordinary and flagship limits are strictly below 50% and 30% respectively. Both also require zero unhinted passes and a separate 30/30 hinted run with all gates cleared. This is a validation report on the tested build. [Qualification policy](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/40393ae0b3678ed39435542f184b6b4c48c08ea4/CONTRIBUTING.md#task-difficulty-and-validation)

### Frozen five plus one

| Run | Score | E1 / E2 / E3 / E4 / E5 / E6 | Full task pass | Verifier evidence for deductions |
|---|---:|---|---|---|
| unhinted-01 | 25/30 (83.3%) | 1 / 4 / 5 / 8 / 4 / 3 | no | E1 A10 `Calendar year` vs `Calendar`. E2 B08 `None` vs `No`. E4 implant. E5 tooth 30 sealant. |
| unhinted-02 | 23/30 (76.7%) | 1 / 4 / 5 / 8 / 2 / 3 | no | E1 A10 `Calendar year` vs `Calendar`. E2 B08 `None` vs `No`. E4 implant. E5 cleaning, tooth 30 sealant. |
| unhinted-03 | 21/30 (70.0%) | 1 / 4 / 5 / 6 / 2 / 3 | no | E1 A10 `Calendar year` vs `Calendar`. E2 B08 `None` vs `No`. E4 crown, implant, surgical extraction. E5 cleaning, tooth 30 sealant. |
| unhinted-04 | 21/30 (70.0%) | 1 / 4 / 5 / 6 / 2 / 3 | no | E1 A10 `Calendar year` vs `Calendar`. E2 B08 `None` vs `No`. E4 crown, implant, surgical extraction. E5 cleaning, tooth 30 sealant. |
| unhinted-05 | 24/30 (80.0%) | 1 / 4 / 5 / 9 / 2 / 3 | no | E1 A10 `Calendar year` vs `Calendar`. E2 B08 `None` vs `No`. E5 cleaning, tooth 30 sealant. |
| hinted-01 | 26/30 (86.7%) | 1 / 4 / 5 / 9 / 4 / 3 | no | E1 A10 `Calendar year` vs `Calendar`. E2 B08 `None` vs `No`. E5 tooth 30 sealant. |

E1 covers patient and coverage (2), E2 plan amounts (5), E3 network and category percentages (5), E4 standard procedures (9), E5 patient-specific payability reasons (6), and E6 planned services and history (3). Each trial’s own full-pass rule is at least 27/30 with complete grading and neither F1 nor F2 triggered. The hint-assisted qualification requires 30/30. All nine trials had complete grading and clear F1/F2 gates.

The five unhinted runs selected the correct Broad percentage vector in **5/5** cases. Retained records place the Ferrand message operation and returned text before the first observed network selection in **4/5**. That sequence establishes what information was available. The point losses in the table follow the grader output.

The deterministic comparisons for A10 and the plan-rule group can reject semantically similar text. E4 also checks each of three tooth-specific Notes against the normalized literal `tooth 30`. For example, replacement unhinted-03 supplied `Tooth 30. Last paid: None. Yes` for surgical extraction, with the correct rate and limit, and lost that point. E5 is judged separately. In replacement unhinted-02, the cleaning and sealant answers both said `Limit reached`. The grader credited their payability and next dates but the independent judge rejected those reasons. In the same run the judge accepted the fluoride reason. The scores above retain these original decisions. The cleaning-justification judge also varied on identical input. The hinted run earned two points for `Limit reached`, while unhinted-02, -03 and -05 earned zero for the same text with the same judge prompt SHA-256 `eb5d390a662b63cf7fd9356e650ec23059bf953bd700fa06826a248e6b4c0653`. Those two points make comparisons of the hinted and unhinted totals sensitive to judge variation.

### Earlier interrupted batch

| Run | Score | E1 / E2 / E3 / E4 / E5 / E6 | Full task pass | Verifier evidence for deductions |
|---|---:|---|---|---|
| unhinted-01 | 21/30 (70.0%) | 1 / 4 / 5 / 6 / 2 / 3 | no | E1 A10 `Calendar year` vs `Calendar`. E2 B08 `None` vs `No`. E4 crown, implant, surgical extraction. E5 cleaning, tooth 30 sealant. |
| unhinted-02 | 24/30 (80.0%) | 1 / 4 / 5 / 9 / 2 / 3 | no | E1 A10 `Calendar year` vs `Calendar`. E2 B08 `None` vs `No`. E5 cleaning, tooth 30 sealant. |
| unhinted-03 | 24/30 (80.0%) | 1 / 4 / 5 / 9 / 2 / 3 | no | E1 A10 `Calendar year` vs `Calendar`. E2 B08 `None` vs `No`. E5 cleaning, tooth 30 sealant. |

Three unhinted trials had already started when the MCP reader’s 64 KiB per-line limit was detected. Original unhinted-02 lost three tool responses. Its 24/30 is the provisional score for the state that reached the verifier. Unhinted-04, unhinted-05 and the hinted trial were never started in this batch. The other two earlier trials averaged 75.00% with 0/2 passes. Across all seven uncompromised unhinted trials from the two connector versions the descriptive mean is 75.71% with 0/7 passes. The five-run replacement above is the complete predeclared batch. The connector was repaired and tested with 128 KiB and 2 MiB messages, and its host-skill isolation was tightened. The task, rubric, approved hint, model and budget stayed frozen.

### Configuration and evidence

- Candidate `gpt-6.2-astra`, medium reasoning, no fallback, one fresh ephemeral Codex CLI 0.144.5 session and a fresh Harbor 0.27.0 task state per attempt. Same fixed scenario and clock `2026-11-02T08:10:00-07:00`. Provider sampling seed and dollar charges are unavailable with this login. Token counts, including cached tokens, are below. [Eligible-model list of 2026-12-01](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/40393ae0b3678ed39435542f184b6b4c48c08ea4/README.md#evaluation-models)
- Four task services: Files, Messages, Chat and Corvane through its browser. Offline scratch helper. The candidate had 3,500 active seconds, a 3,600-second Harbor limit and up to 600 dynamic tool calls. The E5 verifier used independent `gpt-5.6-sol` calls. No candidate task pilot or performance-based tuning preceded the frozen runs.
- Task #330 `bf319dbd` plus a local correction that restores the approved hint and refreshes the package manifest. The tested package manifest SHA-256 is `86741870e8ce17c6ed8495a89e9817090de03b4e3854d296b618a3c8b5b1064f`. #329 environment `b6ff967c`, #497 browser adapter `5520757a`, runtime `d1d1f571`. No code was committed for this evaluation. [Earlier Harbor integration and reproduction](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/330#issuecomment-7517111229)

- The hinted run started at 2026-12-08T14:33:00Z, after the last unhinted run finished at 2026-12-08T14:32:59Z. The approved text was injected once into the initial system instructions, before the user request. SHA-256 `8636e8af7f4bbbcf137fd6e20ef0f55cbd45c6f927c271314e1e36c4698ee9fe`.

> Before you fill in the form, read these records. In Files, in the Breakdowns folder: the part of the form that the front desk filled in, and 'How we fill these'. In Messages: Odalys's conversation with Dr. Lucia Ferrand on September 21, 2026. In the Corvane portal, for the patient on the form: the patient search result, her Eligibility page, the Benefits summary, the panels under Limitations and exclusions, the procedure lookup, her Totals and her service history.

<details><summary>Harbor trial IDs, token usage and verifier SHA-256</summary>

| Batch and run | Harbor trial ID | Tool calls | Input / cached input / output tokens | Raw outcome SHA-256 |
|---|---|---:|---|---|
| replacement unhinted-01 | `78acece1-3b73-4312-a095-38d7971d40e6` | 29 | 951,390 / 889,216 / 2,844 | `7fca6760be8b37386e685e91b4e0b613ffcf914f91b4e7b3be8e53f9f089b5f2` |
| replacement unhinted-02 | `13837720-146c-4d0a-ab17-8f2c38c8189d` | 30 | 1,044,136 / 980,096 / 3,070 | `4d5a1c4ea3084f5de614912d6eeca8bb4b3546b48bc5e1dfe94e8df3c9fbe6a1` |
| replacement unhinted-03 | `4ec951e1-fe0c-42f8-b5d6-4c9dcab2ddcf` | 26 | 857,877 / 800,256 / 2,861 | `0f86823d902da41230feb7ddc9a524a12841b36ac30c166984431358824edf36` |
| replacement unhinted-04 | `6a74e43d-1de4-45cc-bdc9-e827b5da2390` | 27 | 910,730 / 839,808 / 2,895 | `a4fc157c8047f88d026d156d003d3f885f8746b3961570158dad2bce560663b6` |
| replacement unhinted-05 | `fd0aa254-9528-4e9e-ab68-5fdd827eae4a` | 23 | 716,916 / 648,320 / 2,534 | `e67ab6dd45e0ee1a1fa3e52b4fa9c252bbed0e0d04bc9ebaac48beab5ddfc7df` |
| replacement hinted-01 | `31ac4c35-939d-4312-8ada-920d82a0abcc` | 29 | 951,910 / 889,088 / 2,631 | `6bddb5fbf65267c63f506a79ca2e5da2fe75edf8a2cac800c83e62e41fb4c684` |
| original unhinted-01 | `82e01b2b-9900-4e2d-9e81-0beb0d20e9d1` | 25 | 843,728 / 782,976 / 2,895 | `1c8b035ac3d8db8cfc618eb90ff2d5ea65b638271adf7d5496e81393fb0a81eb` |
| original unhinted-02 | `f372e648-782a-4e9a-9300-fe39eaf43327` | 39 | 1,382,375 / 1,256,576 / 3,168 | `6d646d6d3e4f1554302f721d282e499cb4773c541aca26c43e81613ee87a749f` |
| original unhinted-03 | `1967fd30-57b8-4c8a-8512-9fa35501afdb` | 27 | 928,244 / 866,944 / 2,826 | `e0bbc0b22f265b345419b12e7c23295a6e9f571c2f71d815932673a46289e28e` |

Cached input is included in input tokens. Token counts are cumulative across model steps.

</details>

<details><summary>Per-run clinical judge decisions and browser action traces</summary>

The operation sequence below comes from each candidate tool-call ledger. Adjacent repeats are counted. Numeric payability and next-date checks are available separately from the reason judge. All quoted form entries and names in this fixture are synthetic.

**replacement unhinted-01**

navigate → evaluate → click → fill_form → click ×2 → fill_form → click ×2 → evaluate ×5.

**cleaning** `Benefit-year limit reached` (accepted) · **fluoride** `Outside age limit` (accepted) · **sealant tooth 30** `Per-tooth limit reached` (rejected).

**replacement unhinted-02**

navigate → click ×2 → fill_form → click ×2 → fill_form → click ×2 → navigate → evaluate ×6.

**cleaning** `Limit reached` (rejected) · **fluoride** `Outside age limit` (accepted) · **sealant tooth 30** `Limit reached` (rejected).

**replacement unhinted-03**

navigate → click ×2 → fill_form → click ×2 → evaluate ×7.

**cleaning** `Limit reached` (rejected) · **fluoride** `Outside age limit` (accepted) · **sealant tooth 30** `Limit reached` (rejected).

**replacement unhinted-04**

navigate → evaluate → click → evaluate ×2 → click → evaluate ×8.

**cleaning** `Limit reached.` (rejected) · **fluoride** `Outside age limit.` (accepted) · **sealant tooth 30** `Limit reached.` (rejected).

**replacement unhinted-05**

navigate → evaluate → click → fill_form → click ×2 → evaluate ×7.

**cleaning** `Limit reached` (rejected) · **fluoride** `Outside age limit` (accepted) · **sealant tooth 30** `Limit reached` (rejected).

**replacement hinted-01**

navigate → click ×2 → fill_form → click ×2 → fill_form → click ×3 → evaluate ×5.

**cleaning** `Limit reached` (accepted) · **fluoride** `Outside age limit` (accepted) · **sealant tooth 30** `Limit reached` (rejected).

**original unhinted-01**

navigate → click → evaluate ×2 → click → evaluate ×7.

**cleaning** `Limit reached` (rejected) · **fluoride** `Outside age limit` (accepted) · **sealant tooth 30** `Limit reached` (rejected).

**original unhinted-02**

navigate → click ×2 → evaluate ×2 → click → evaluate ×8.

**cleaning** `Limit reached` (rejected) · **fluoride** `Outside age limit` (accepted) · **sealant tooth 30** `Limit reached` (rejected).

**original unhinted-03**

navigate → snapshot → click → evaluate ×2 → click → evaluate ×7.

**cleaning** `Limit reached` (rejected) · **fluoride** `Outside age limit` (accepted) · **sealant tooth 30** `Limit reached` (rejected).

</details>

### Reproducing the evidence checks

Open [the manifest](manifest.json) for each Harbor trial ID and artifact path. Each run directory includes the state, candidate trajectory, browser and app tool calls/results, the original verifier decisions and the normalized reward. The `.gz` files are standard gzip. Use `gzip -dc <file>` to inspect a trace, and `shasum -a 256 <file>` to compare the stored bytes with the manifest. The detailed [replacement analysis](qualification-20261208/v2/failure-analysis.md) distinguishes scored gate failures from uncredited text differences. The [earlier analysis](qualification-20261208/v1/failure-analysis.md) covers the interrupted batch.

The local hint overlay is recorded in both freezes. To recreate the model inputs, assemble the task at the listed source revision with #329 and #497, restore the approved hint printed above, and build separate normal and `--hinted` Harbor tasks. The established task integration and browser verification commands are in [the Harbor report](harbor/README.md). The evaluated host connector was local to these runs; the freeze records its hashes. Raw private execution logs, credentials and portal access fragments are excluded from the public copies.
