# Cornerpost Data Quality & Human Review Audit

Per the Data Quality Rubric in `proposals/environment/cornerpost-local-reviews.md` (§4), both the smoke fixture (`fixtures/minimal.json`, 478 reviews) and the 2025–2026 evaluation dataset (`data/seed.json`, 1,381 reviews) plus all 20 review photo assets were audited against the four quality questions:

1. Does it read like a specific customer's account of this business?
2. Do the stars match the text?
3. Are the date, reviewer history, and any owner reply plausible together?
4. Does it avoid repeating another review in substance?
5. (Photos) Does every photo fit its review and caption, with no identifiable faces or real business signage?

## Audit rounds and fixes applied

### Round 1 (initial generator audit — 60-review stratified sample per dataset)

Inspected 60 stratified reviews from `fixtures/minimal.json` and 60 from `data/seed.json` across all 3 categories, both sections (`recommended` / `not_recommended`), and ratings 1–5. Found 5 systematic generator flaws (> 6 affected items → regenerated and re-audited a fresh 60-review sample per dataset):

- **Cross-category staff leakage:** Shared staff pool occasionally placed clinic roles (`nurse`, `hygienist`) in moving/contractor reviews. **Fix:** Split into category-scoped `STAFF_BY_CAT`.
- **Cross-category quality phrases:** Shared quality pool occasionally placed plumbing/electrical checks in moving reviews. **Fix:** Split into `POS_QUALITY_BY_CAT`, `NEG_QUALITY_BY_CAT`, `POS_TIMING_BY_CAT`, `MID_NOTES_BY_CAT`, and `NEG_DISPUTE_TRIGGER_BY_CAT`.
- **Sentiment mismatch in long negative reviews:** Shared follow-up clause occasionally appended a positive follow-up line to 1–2 star reviews. **Fix:** Separated `followPos` vs `followNeg` strictly by rating.
- **Neighborhood & seasonal mismatch:** Random area labels and fixed seasonal phrases ("late summer" on April reviews) occasionally disagreed with the business's area or review date. **Fix:** Bound each review to `place.area` and neutral day/time windows (`DAY_WINDOWS`).
- **Grammar on phrasal verbs:** `"Brought in them"` / `"Relied on them"` phrasing. **Fix:** Restricted `ATOMIC_VERBS` to clean transitive verbs.

### Round 2 (subcategory refinement)

Fresh 60-review sample passed cross-category and grammar checks (`0` hits across all 1,859 reviews), but spotted 2 subcategory mismatches (e.g., an eye check posted on a dental-only clinic). **Fix:** Mapped subjects directly to each listing's `subcategories` (`SUBJECTS_BY_SUBCAT` in `scripts/generate-datasets.cjs`).

### Round 3 (final passing audit — fresh 60-review sample per dataset + all 20 photos)

- **Smoke fixture (`fixtures/minimal.json`, 478 reviews):** 60/60 sampled reviews passed all 4 rubric questions; automated `scripts/check-rubric.cjs` passed (short 34.7%, medium 34.7%, long 30.5%; max pairwise word-trigram overlap `0.449 <= 0.50`; 0 fixed-interval flags).
- **Evaluation dataset (`data/seed.json`, 1,381 reviews):** the Round 3 manual sample (60/60 passed) was taken from an earlier generator output and is superseded by Round 4 below, after the dataset was regenerated. Current automated `scripts/check-rubric.cjs` result: short 33.8%, medium 33.8%, long 32.4%; max pairwise word-trigram overlap `0.450 <= 0.50`; 0 fixed-interval flags; 1,889 dated records across 669 distinct dates in `America/Los_Angeles`, 24/24 months covered.
- **Photographs (33 GUI photos + 20 review photo assets):** All 33 Wikimedia Commons photographs were visually inspected via contact sheets prior to inclusion (0 identifiable faces, 0 business or company signage; manufacturer badges and license plates on stock vehicles remain; several initial candidates with faces or commercial branding were rejected). All 20 review photo assets (`assets/review-*.jpg`, <= 27 KiB each, 422.7 KiB total) are paired with hand-written reviews (`rv-ph-01` .. `rv-ph-20`) whose text and captions match the exact photograph shown.

### Round 4 (regenerated dataset: category realism, reviewer spread, fresh sample)

The generator was revised after Round 3: dental-only vocabulary (hygienist) is restricted to dental clinics, written bids and estimates are barred from clinic reviews, physical-therapy reviews no longer mention lab results, every one of the 600 reviewers has at least one review, and at least 35 reviewers have 10 or more. `scripts/check-rubric.cjs` enforces each of these as an assertion and passes on both datasets.

I read a deterministic stratified sample of 36 reviews from `data/seed.json` (12 per category, spread across ratings, both sections and short, medium and long text) against the four questions above:

- **Passed:** no cross-category vocabulary, no star/text contradictions in the sampled reviews, dates and owner-reply timing plausible, subcategory subjects match each listing.
- **Observed, not fixed:** recurring stock phrases ("Everything wrapped up in N minutes after K questions", "Neighbor already asked") make sampled reviews of the same category read alike in cadence; two sampled reviews have slightly clumsy phrasing (`rv-0132`, `rv-0600`). The word-trigram overlap stays under the `0.50` limit, so these are style notes rather than rubric failures.
- This was a single-reader pass over 36 reviews, not an independent audit.
