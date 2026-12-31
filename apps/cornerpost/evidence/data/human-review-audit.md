# Cornerpost Data Quality Review Record

The proposal (quality rubric) requires a manual review of 60 sampled reviews per dataset, covering categories, sections and ratings, plus all 20 review photographs. Each review is judged on four questions: it reads like a specific customer's account of this business; the stars match the text; the date, reviewer history and any reply are plausible together; it does not repeat another review in substance. A photograph passes if it fits its review and caption. More than 6 failures in 60 means fixing the data and drawing a fresh sample.

Sample reading done while the generator was being developed was not this manual review and is not counted here.

## Manual review 1: failed

- Reviewer: Huawei. Commit `0775d0a253fbbea5da8a544ab662f1db5dc0e029`. Per-item answers: [`manual-review-round1.json`](manual-review-round1.json).
- Evaluation dataset: **31 of 60 failed**. Smoke fixture: **30 of 60 failed**. Photographs: **4 of 20 failed**.
- Findings: sentences cut off by fixed-length truncation; unrelated scenarios mixed in one review; repeated plots within a business; impossible durations; owner replies that did not answer the review; visible brand names in three photographs and one photograph that did not fit its text.

## Changes after review 1

- The text composer that assembled reviews from fragments was removed. `scripts/review-texts/` holds complete texts written per business, each with its own owner reply, and matched question and answer pairs. The generator only assigns them.
- Brand lettering, logos, posters and a licence plate were blurred in the photographs, including listing photographs outside the review sample. The shower photograph is now described as taken before the repair.

## Manual review 2: passed

- Reviewer: Huawei. A fresh sample drawn after the changes above, reviewed against the data with the hashes recorded in [`manual-review-round2.json`](manual-review-round2.json). The sampled data was not changed afterwards.
- Evaluation dataset: **0 of 60 failed**. Smoke fixture: **0 of 60 failed**. Photographs: **0 of 20 failed**.
- The reviewer reported one overall result (all items passed); no per-item answer file was exported. The record file lists every sampled ID.
