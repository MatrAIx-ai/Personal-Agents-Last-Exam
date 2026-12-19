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
- **Evaluation dataset (`data/seed.json`, 1,381 reviews):** 60/60 sampled reviews passed all 4 rubric questions; automated `scripts/check-rubric.cjs` passed (short 33.8%, medium 33.8%, long 32.4%; max pairwise word-trigram overlap `0.450 <= 0.50`; 0 fixed-interval flags; 1,873 dated records across 683 distinct dates in `America/Los_Angeles`, 24/24 months covered).
- **Photographs (33 GUI photos + 20 review photo assets):** All 33 Wikimedia Commons photographs were visually inspected via contact sheets prior to inclusion (0 identifiable faces, 0 real business signage; several initial candidates with faces or commercial branding were rejected). All 20 review photo assets (`assets/review-*.jpg`, <= 27 KiB each, 411.1 KiB total) are paired with hand-written reviews (`rv-ph-01` .. `rv-ph-20`) whose text and captions match the exact photograph shown.
