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

- Reviewer: Huawei. A fresh sample drawn after the changes above, reviewed against the data with the hashes recorded in [`manual-review-round2.json`](manual-review-round2.json). Later changes, including to some sampled reviews, are listed below.
- Evaluation dataset: **0 of 60 failed**. Smoke fixture: **0 of 60 failed**. Photographs: **0 of 20 failed**.
- The reviewer reported one overall result (all items passed); no per-item answer file was exported. The record file lists every sampled ID.

## Changes after review 2

A later code review found that the price-dispute storyline and the look-alike praise in the set-aside section, both required by the proposal, had been lost in the rewrite, and that a few small maker marks remained in photographs. Those were restored or blurred:

- Price-dispute texts for `pl-01`, `pl-09` and `pl-17`, and the generic five-star texts across listings, were rewritten. A business test now checks both patterns.
- Photographs `hom-06`, `hom-08`, `hom-09` and `mov-05` were changed.
- Evaluation dataset: 100 review texts changed, 16 of them in the review 2 sample. Smoke fixture: 50 changed, 11 in the sample. The IDs are in [`changes-after-review2.json`](changes-after-review2.json).

The review 2 result above applies to the data before these changes.

## Manual review of the changed items: passed

- Reviewer: Huawei. Every item changed after review 2: 35 rewritten complaints, 66 set-aside praise reviews and 4 photographs. **0 failed.**
- Set-aside praise is deliberately generic and look-alike, as the proposal requires, and was judged on that basis.
- The reviewer reported one overall result (all items passed); no per-item answer file was exported. IDs and data hashes are in [`manual-review-changes.json`](manual-review-changes.json).

## Changes after the reviews above

- Ten questions were dated before their author's join date. Five reviewer join dates were moved earlier in each dataset, and the report detail on `rp-01` was reworded. No review text, rating, reply or photograph changed, so no new manual sample was drawn. The data hashes recorded above identify the files as they were when reviewed.

## Known departure from the proposal

The proposal plans 70 to 90 moving and auto-transport reviews a month in summer. The evaluation dataset has 39 to 50 in June to August of 2025 and 2026. The published monthly table counts all categories together.
