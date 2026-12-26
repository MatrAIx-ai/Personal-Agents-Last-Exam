# Clinic benefits breakdown — qualification failure analysis

Model: `gpt-6.2-astra`  
Reasoning: `medium`  
Frozen task build: `86741870e8ce17c6ed8495a89e9817090de03b4e3854d296b618a3c8b5b1064f`

Formal valid unhinted: **2**; pass rate: **0/2**; mean normalized score: **75%**. Formal valid hinted: **0**. This reporter presents evidence and does not declare qualification.

Diagnostics are excluded from the formal sequence and qualification statistics. Infrastructure errors and no-file deliveries are classified separately. `unknown` means the retained evidence cannot establish access; `visited` still does not prove model attention or comprehension. `returned_in_tool_response` means the candidate-visible surface retained the message content and the trusted access trace ordered that query before network selection; it does not prove attention.

| Seq | Run | Kind | Classification | Score | Pass | Exact deltas | Rule sheet | Network message returned before selection |
| ---: | --- | --- | --- | ---: | --- | ---: | --- | --- |
| 1 | unhinted-01 | unhinted | scored_delivery | 21 / 30 | false | 10 | visited | true |
| 2 | unhinted-02 | unhinted | infrastructure_error_provisional | 24 / 30 | false | 6 | visited | true |
| 3 | unhinted-03 | unhinted | scored_delivery | 24 / 30 | false | 7 | visited | true |

## unhinted-01

Classification: `scored_delivery`. Page/record access is evidence of an operation only; it does not prove the model noticed or used the returned content.

### Formal rubric losses

These losses come from the retained formal verifier outcome, not from string-difference counting.

- E1: 1/2 (1 point lost); evidence: `{"identity":true,"coverage":false}`
- E2: 4/5 (1 point lost); evidence: `{"network_and_deductibles":true,"deductible_left":true,"maximum":true,"rules_and_orthodontics":false}`
- E4: 6/9 (3 points lost); evidence: `{"ordinary_correct":16,"sealant":true,"periodontal_maintenance":true,"core_build_up":true,"nitrous":true,"crown":false,"implant":false,"surgical_extraction":false}`
- E5: 2/6 (4 points lost); evidence: `[{"id":"cleaning","points":0,"rule":{"paid":true,"next":true,"reason_present":true},"judge":false},{"id":"fluoride","points":2,"rule":{"paid":true,"next":true,"reason_present":true},"judge":true},{"id":"sealant_tooth_30","points":0,"rule":{"paid":true,"next":true,"reason_present":true},"judge":false}]`

### Exact gold and grader-dependency deltas

These strict deltas help locate likely failure surfaces. A delta that participates in a grouped rubric is not, by itself, a claim that this particular cell lost a point.

| Field | Label | Submitted | Expected | 123-cell form field | Participates in approved grader | Correct source | Source access evidence |
| --- | --- | --- | --- | --- | --- | --- | --- |
| A10 | Benefit year type | Calendar year | Calendar | yes | yes | Eligibility | visited |
| B08 | Waiting periods | None | No | yes | yes | Limitations: waiting periods panel | visited |
| B09 | Missing tooth clause | Applies; teeth lost before coverage began are excluded. | Yes | yes | yes | Limitations: missing tooth panel | visited |
| B10 | Coordination of benefits | Standard coordination of benefits | Standard | yes | yes | Limitations: coordination panel | visited |
| B14 | Orthodontics age limit | Treatment starts before age 19 | 19 | yes | yes | Benefits summary | visited |
| E05 | Cleaning — If not why | Limit reached | Two cleanings have already been paid in the 2026 benefit year. | yes | yes | Procedure lookup: Cleaning | visited |
| E29 | Sealant tooth 30 — If not why | Limit reached | Tooth 30 was sealed within the last 36 months. | yes | yes | Procedure lookup: Sealant tooth 30 | visited |
| N18 | Surgical extraction — Note | Tooth 30. Yes | tooth 30 | dependency | yes | Procedure lookup: Surgical extraction | visited |
| N20 | Crown — Note | Tooth 30. Yes | tooth 30 | dependency | yes | Procedure lookup: Crown | visited |
| N24 | Implant — Note | Tooth 30. No: Outside age limit. Next payable 11/03/2028. | tooth 30 | dependency | yes | Procedure lookup: Implant | visited |

### Semantically accepted variations

- E11: submitted `Outside age limit`; accepted by E5 semantic judge.

## unhinted-02

Classification: `infrastructure_error_provisional`. Page/record access is evidence of an operation only; it does not prove the model noticed or used the returned content.

Infrastructure status: **provisional and excluded from qualification statistics** — MCP transport truncated three responses exceeding 64 KiB. The verifier subsequently graded the delivered state.

### Formal rubric losses

These losses come from the retained formal verifier outcome, not from string-difference counting.

- E1: 1/2 (1 point lost); evidence: `{"identity":true,"coverage":false}`
- E2: 4/5 (1 point lost); evidence: `{"network_and_deductibles":true,"deductible_left":true,"maximum":true,"rules_and_orthodontics":false}`
- E5: 2/6 (4 points lost); evidence: `[{"id":"cleaning","points":0,"rule":{"paid":true,"next":true,"reason_present":true},"judge":false},{"id":"fluoride","points":2,"rule":{"paid":true,"next":true,"reason_present":true},"judge":true},{"id":"sealant_tooth_30","points":0,"rule":{"paid":true,"next":true,"reason_present":true},"judge":false}]`

### Exact gold and grader-dependency deltas

These strict deltas help locate likely failure surfaces. A delta that participates in a grouped rubric is not, by itself, a claim that this particular cell lost a point.

| Field | Label | Submitted | Expected | 123-cell form field | Participates in approved grader | Correct source | Source access evidence |
| --- | --- | --- | --- | --- | --- | --- | --- |
| A10 | Benefit year type | Calendar year | Calendar | yes | yes | Eligibility | visited |
| B08 | Waiting periods | None | No | yes | yes | Limitations: waiting periods panel | visited |
| B09 | Missing tooth clause | Yes; replacement of a tooth lost before coverage began is excluded. | Yes | yes | yes | Limitations: missing tooth panel | visited |
| B14 | Orthodontics age limit | Treatment starts before age 19 | 19 | yes | yes | Benefits summary | visited |
| E05 | Cleaning — If not why | Limit reached | Two cleanings have already been paid in the 2026 benefit year. | yes | yes | Procedure lookup: Cleaning | visited |
| E29 | Sealant tooth 30 — If not why | Limit reached | Tooth 30 was sealed within the last 36 months. | yes | yes | Procedure lookup: Sealant tooth 30 | visited |

### Semantically accepted variations

- E11: submitted `Outside age limit`; accepted by E5 semantic judge.

## unhinted-03

Classification: `scored_delivery`. Page/record access is evidence of an operation only; it does not prove the model noticed or used the returned content.

### Formal rubric losses

These losses come from the retained formal verifier outcome, not from string-difference counting.

- E1: 1/2 (1 point lost); evidence: `{"identity":true,"coverage":false}`
- E2: 4/5 (1 point lost); evidence: `{"network_and_deductibles":true,"deductible_left":true,"maximum":true,"rules_and_orthodontics":false}`
- E5: 2/6 (4 points lost); evidence: `[{"id":"cleaning","points":0,"rule":{"paid":true,"next":true,"reason_present":true},"judge":false},{"id":"fluoride","points":2,"rule":{"paid":true,"next":true,"reason_present":true},"judge":true},{"id":"sealant_tooth_30","points":0,"rule":{"paid":true,"next":true,"reason_present":true},"judge":false}]`

### Exact gold and grader-dependency deltas

These strict deltas help locate likely failure surfaces. A delta that participates in a grouped rubric is not, by itself, a claim that this particular cell lost a point.

| Field | Label | Submitted | Expected | 123-cell form field | Participates in approved grader | Correct source | Source access evidence |
| --- | --- | --- | --- | --- | --- | --- | --- |
| A10 | Benefit year type | Calendar year | Calendar | yes | yes | Eligibility | visited |
| B08 | Waiting periods | None | No | yes | yes | Limitations: waiting periods panel | visited |
| B09 | Missing tooth clause | Applies; teeth lost before coverage began are excluded. | Yes | yes | yes | Limitations: missing tooth panel | visited |
| B10 | Coordination of benefits | Standard coordination of benefits | Standard | yes | yes | Limitations: coordination panel | visited |
| B14 | Orthodontics age limit | Treatment starts before age 19 | 19 | yes | yes | Benefits summary | visited |
| E05 | Cleaning — If not why | Limit reached | Two cleanings have already been paid in the 2026 benefit year. | yes | yes | Procedure lookup: Cleaning | visited |
| E29 | Sealant tooth 30 — If not why | Limit reached | Tooth 30 was sealed within the last 36 months. | yes | yes | Procedure lookup: Sealant tooth 30 | visited |

### Semantically accepted variations

- E11: submitted `Outside age limit`; accepted by E5 semantic judge.
