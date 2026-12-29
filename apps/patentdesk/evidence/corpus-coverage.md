# PatentDesk corpus coverage

The [snapshot](../fixtures/seed-full.json) contains 270 distinct public applications and five private cases. The [manifest](../fixtures/corpus-manifest.json) records source versions, URLs, hashes, notice screening, image crops, citation links, dated facts and replay envelopes. The [dataset declaration](../contribution/dataset.json) identifies reused materials and review status.

| Cohort | Cases | Evidence |
| --- | ---: | --- |
| Maintenance | 150 | 50 per stage at 3.5, 7.5 and 11.5 years. Original fee histories and in-force-at-opening checks retained. 104 active grants, 45 fee expirations, one lifetime expiration. |
| Prosecution | 90 | 158 distinct rejection rows, 119 under § 102 and 39 under § 103. Each application links to at least one verified paragraph. |
| Recent | 30 | 2026 publications including November and December. Two also have a recorded grant. |
| Private | 5 | Owned simulation cases, separate from all public identifiers and payment records. |

[USPTO Patent Public Search](https://ppubs.uspto.gov/) supplies 5,010 claim numbers, including 374 cancelled numbers, and 810 whole specification paragraphs. Issued texts retain their section-local numbering. Published texts retain bracketed numbers. The 270 IPC lists span 60 three-character classes and the CPC lists span 74. The 199 public records with a grant in history have a corresponding grant date and granted or expired status. Public status describes the available snapshot and has no legal effect.

The snapshot and replay baseline serialize to 2,015,064 and 1,972,272 UTF-8 bytes before the MCP envelope. [The claim text table](../fixtures/public-claims.json) supplies omitted inline bodies by publication and one-based number. Core accepted both in separate single-request loads. The package has no network dependency.

## Source limits

- [deter3/office-action-triplets-training-9047-applicantscpc](https://huggingface.co/datasets/deter3/office-action-triplets-training-9047-applicantscpc) supplies the examiner text. Revision 8da7e544fb593197fd32fc257124c0d657137a86 was last modified on 2025-07-29T07:47:54.000Z. The source is [data/train-00000-of-00004.parquet](https://huggingface.co/datasets/deter3/office-action-triplets-training-9047-applicantscpc/blob/8da7e544fb593197fd32fc257124c0d657137a86/data/train-00000-of-00004.parquet), column `102rejection`, keyed by `applicant_patent_id` and `cited_patent_id`. The compilation licence is unspecified. Underlying USPTO examiner text is US public domain under 17 U.S.C. § 105. Redistribution review remains open.
- All 90 hashes matched the distinct texts of the listed zero-based rows in order, joined with a newline. For US20220346942A1, rows 50 and 51 supplied the packaged text. Row 1906 has different text for the same application. Each of the 158 rejection excerpts is a contiguous quotation. The excerpts may omit grounds or administrative sections of the full examiner letter. Separate statutory grounds use separate rows. References to § 112 in the supplied excerpts discuss earlier issues and do not establish additional rejection headings.
- The 102 paragraph links cover 100 cited publications. Each linked paragraph is quoted in full and its number appears in the associated examiner text. For 56 additional rejection rows, a verified paragraph for the same cited document was unavailable. The examiner's wording remains visible without a speculative link. A number found elsewhere in a multi-reference action does not establish a citation for the current rejection.
- 37 rejection rows include numbers outside the uncancelled published set. The original numbers remain in `examiner_claims`. Nine rows have no published match, including every rejection on US20220285245A1 and US20240072750A1. No amended claims were reconstructed.
- [Google Patents](https://patents.google.com/) supplies histories for all 90 prosecution records. The snapshot has 47 grants, 30 abandonments, three allowances and ten applications under examination. The 41 added histories include 17 grant counterparts and 366 in-period facts. The December 8, 2026 abandonment of US20230214861A1 is reflected in the status.
- Every public Office Action uses a recorded mailing day. Twenty had one matching mailing under the original matching criteria. For the other 70, the first recorded non-final action or final rejection supplies calendar context. The source has no mailing-date field, so the text cannot be authenticated against a particular letter by date alone. The three- and six-month dates are simulated calendar calculations. Only two previously matched in-period mailings and their citations enter replay. All public actions are read-only.
- The 30 one-bit 1,560 × 1,560 Core sheets contain 270 distinct 520 × 520 crops. The [viewer](../gui/sheets) also contains 48 native one-bit drawing sheets totalling 2,073,578 bytes. Thirty came from page 2 of USPTO PDFs and 18 from full-size USPTO drawing PNGs on Google Patents. The manifest distinguishes source hashes from viewer PNG hashes. Drawing sheet 1 was visually checked for each publication. Lossless rotation and polarity normalization put the drawing in reading orientation on white. The same images supplied the corresponding Core tiles. US20230190601A1 has no drawing sheets in its publication and is labelled as a front-page facsimile. The other public tiles show drawings. The 1,200 × 1,200 illustration on SYN-A1 is the [US10031021B2 front-page optical probe](https://patents.google.com/patent/US10031021B2/en), D00000, issued 2018-07-24. This illustration does not depict a private filing.
- Automated checks for notices under 37 CFR 1.71(d)/(e) and 1.84(s) cover selected text and images. The manifest's clearance field records that screen only. Manual rights and visual review remains pending. Original materials retain their own rights.

## Monthly coverage

The audit counts unique patent and source-event pairs in the inclusive 2025–26 Eastern calendar, excluding projections. There are 1,216 public facts and seven authored facts. The 457 replay envelopes include 148 window openings, 192 recorded fee-history entries, 113 status changes, two actions and two citation links. Window calculations are separate from dated facts. US11212000B2 has a pre-period opening. US8674826B2 was paid and later marked expired for lifetime, with only an anticipated expiration date. Those windows stay in the baseline and their payments replay without inventing an expiry date. Replay timestamps order same-day records and do not represent official times of day.

| Month | Public facts | Private facts | Replay |
| --- | ---: | ---: | ---: |
| 2025-01 | 56 | 1 | 12 |
| 2025-02 | 46 | 0 | 26 |
| 2025-03 | 27 | 0 | 34 |
| 2025-04 | 8 | 0 | 38 |
| 2025-05 | 22 | 0 | 10 |
| 2025-06 | 38 | 0 | 7 |
| 2025-07 | 67 | 0 | 42 |
| 2025-08 | 69 | 0 | 33 |
| 2025-09 | 88 | 0 | 23 |
| 2025-10 | 120 | 0 | 27 |
| 2025-11 | 76 | 0 | 1 |
| 2025-12 | 68 | 0 | 13 |
| 2026-01 | 67 | 0 | 17 |
| 2026-02 | 45 | 1 | 10 |
| 2026-03 | 61 | 0 | 14 |
| 2026-04 | 72 | 0 | 42 |
| 2026-05 | 54 | 0 | 35 |
| 2026-06 | 39 | 0 | 15 |
| 2026-07 | 36 | 0 | 7 |
| 2026-08 | 37 | 0 | 14 |
| 2026-09 | 44 | 2 | 20 |
| 2026-10 | 31 | 0 | 10 |
| 2026-11 | 31 | 3 | 5 |
| 2026-12 | 14 | 0 | 2 |

## Integrity and audit

Run `npm --prefix apps/patentdesk run audit:corpus` from the checkout root. The audit returned `passed: true`, no errors, no missing months and zero excluded submitted facts. The observed range covers 439 distinct dates from 2025-01-02 through 2026-12-10. The 31 PNG assets total 1,041,268 bytes.

| File | SHA-256 |
| --- | --- |
| [seed-full.json](../fixtures/seed-full.json) | `2c22523f1210f2e2b936368074a4b2a9ae65b1a39fd73124cdcc7590de9bf7dc` |
| [public-claims.json](../fixtures/public-claims.json) | `79efc339ae522f815450c4a9b700377a7c61d1ac86873aab9723d6a7c91232ff` |
| [corpus-manifest.json](../fixtures/corpus-manifest.json) | `94033073176333f7abb6ee7befd994ac5a848768f5c89ead1c7b3b3f2e5796b1` |
