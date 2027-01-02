# Reference provenance, access and actual capture geometry

The original December 31 reference route evidence in `../layout/reference.json`, `../layout/reference-image-index.json` and `../LIVE_REFERENCE_AUDIT.md` is retained. It refers to the actual PermitSF deployment. Its existing screenshots are redacted comparison evidence, never runtime assets. The private profile/record source values remain redacted. The January 2 candidate screenshots are generated anew, from local-only synthetic states, with the same 1363×936 viewport. The numeric layout tool remains independent; do not mix private states or other cities' guides into its reference pairs.

## Fresh source access attempt, January 2

- Normal public browser navigation attempted the homepage, Login, Sign Up, public record `/records/27710`, and public location `/locations/256665`. The SPA HTML loaded, but the normal cross-origin API request for community settings failed (browser `net::ERR_FAILED`/CORS), and the source app rendered its fallback message. This proves the fresh browser session could not render the product; it does **not** prove the real portal was discontinued.
- The record-detail source screenshot from December 31 was incomplete, as the reviewer notes. December 31 source DOM facts report the four-box geometry and public record labels, but no new fully loaded visual was available; the Files reference also lacks a source picture. Signed-out auth and expanded You menu do not have direct fresh source captures. These are outstanding evidence gaps, not exact source-layout matches.
- The City’s [PermitSF portal how-tos](https://www.sf.gov/permitsf-how-tos/) was identified by its exact linked URL. The fresh page request showed a JavaScript verification challenge. No attempt was made to defeat the challenge.
- The [official SF DBI channel RSS](https://www.youtube.com/feeds/videos.xml?channel_id=UCZg2jE5-bjOVD_Ak-JZFrvg) returned [How to apply for a permit online](https://www.youtube.com/watch?v=6OfxIquWpPA) and [How to authorize your contractor license](https://www.youtube.com/watch?v=5SwjT6bYoec). Ordinary public playback hit an anti-bot challenge; the titles/IDs are verified but frames and their times are not. No exact timestamp or unviewed claim is asserted.
- There was no creation of a real application, real payment, message, inspection, profile edit, password recovery, or new signup. No live credentials, unrelated records, or unredacted personal source details were collected. The actual candidate is independently local only.

Supplementary public primary sources are identified at the level of a particular PDF page or named visual within an official user-guide section. Rhode Island, Detroit, Inglewood, Oshkosh, San Rafael and the OpenGov vendor materials are platform examples, **not the San Francisco deployment**. The source screenshots in PDFs can be opened at the linked page; we do not redistribute those materials as candidate assets. A screenshot of a different municipal form or an unsupported visual is not represented as an exact source screenshot. SF inspection guidance ([City guidance](https://www.sf.gov/schedule-and-pay-your-inspection)) confirms the PermitSF dashboard inspection pathway for eligible issued permits; it is not a picture of the appointment form.

## Previously measured direct source facts (not a fresh January 2 measurement)

The December 31 browser observations and FACTS v9 fields already in the repository establish the following:

| Source state | Actual measured geometry / appearance on Dec 31 |
|---|---|
| Home, viewport width 1348 (separate direct DOM observation) | Header height 70, hero 350, title y=151, search (423,260,502,62), content width 1140, first card approx 340×356, image approx 140 high. |
| Home / 1363×936 FACTS v9 | White top 70 high; content x104/w1015; three columns; detected card h376/w400; representative 16px text and 20px heading; page text RGB(51,51,51). |
| Department DBI / 1363×936 FACTS v9 | Content x104/w1011; detected service row 2 cells, h93/w680. |
| Standard electrical detail / 1363×936 | White top 70 high; content x149/w925; detected requirement row 3 cells, h69/w588. Compare the full visible text and sequence separately. |
| Location records / 1363×936 | White top 70 high; content x444/w684; detected table row 3 cells, h50/w738. |
| Public record / 1363×936 | Detected four information boxes, h86/w245, 7-cell row h301/w1170; incomplete source picture means dimensions alone cannot establish visual fidelity. |
| Dashboard / 1363×936 | White top 70 high; content x104/w1015; representative text 16px and heading 20px. |

Reviewer’s measurements in [the January 2 review](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/5#issuecomment-8291190679) provide additional source observations: regular DM Sans in top navigation, City name about 20px grey, compact crest at about 30px, You button about 85×30, first links starting at x≈849 at matching width. Original seal usage is restricted; the independently built candidate mark and appropriately licensed photo replacements must remain disclosed rather than masquerading as exact original source assets.

The [STATE_MATRIX.md](STATE_MATRIX.md) and local [review.html](review.html) retain exact state-by-state evidence links and explicit uncertainties for human assessment. Reviewers should click the original and candidate controls, compare text ordering/spacing/colors, and record any remaining discrepancy. Human review is not performed automatically by the capture script.

## Chronology of synthetic fixture records

The final candidate bank's fictional timestamps were adjusted to align with the City's phased launch documented in its [PermitSF Portal Weekly Status Report, September 21, 2026, pp. 2 and 4](https://media.api.sf.gov/documents/PermitSF_portal_Weekly_Status_Report_-_September_21_2026_1.pdf#page=4) and [Building Inspection Commission August 19, 2026, item 4, p. 5](https://media.api.sf.gov/documents/BIC_Meeting_8-19-26_Item_4_sHD1eKH.pdf#page=5). The August beta and wider September rollout are distinct. The City’s [December 16, 2026 PermitSF update](https://www.sf.gov/december-16-2026-updates-for-permitsf) separately establishes the start of the consolidated existing-building solar/storage application workflow; see [chronology](../PORTAL_ROLLOUT_CHRONOLOGY.md) for the 221 synthetic records corrected to this milestone. These sources support chronology only, not GUI appearance. The fictional account-state screenshots were re-captured on the revised bank (fixture file SHA-256 `1d52c2cd626231deceaa159b8403cfbf40f8c427ac5994f2f774b15f2c2bb3a1`). Real public record data and source-layout references were not changed.
