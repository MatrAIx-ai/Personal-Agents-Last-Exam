# America Daily dataset: dated snapshot (Dec 6 and Dec 7 to 14, 2026)

`corpus.json` is the single source of truth for both the MCP tools and the web pages. It is read-only package
data shared by every run; the per-run reader account lives in the seed (`fixtures/minimal.json`), which pins the
corpus by `dataset_id` and SHA-256.

**This is a dated slice, not the archive.** The proposal window 2025-01-01 to 2026-12-31 is NOT covered by this
slice. Only the days listed below were collected. Nothing outside them is claimed or generated.

Copyright: v1 collects the real archive content in full. The handling of copyrighted text and images will be agreed with maintainers before merge.

## What was collected (all real, read-only, signed out, no payment)

| Capture | Crawled | What it holds |
| --- | --- | --- |
| `front-2026-12-06` | Dec 6, 2026, from 10:15 UTC | Home page and 9 section fronts (U.S., Politics, Sports, Entertainment, Life, Money, Travel, Opinion, Weather) in shown order: 389 placements of 334 distinct URLs, with label and card time where shown |
| `article-2026-12-06` | Dec 6, 2026 | 8 full article texts (headline, byline, times, tag, image captions as text, correction note, body paragraphs) |
| `sitemap-2026-12-07` to `sitemap-2026-12-14` | Dec 14, 2026, 22:26 to 22:29 PST | The 8 sitemap day pages, every link in page order: 2,930 story links, 429 video links, 82 gallery links |
| `front-2026-12-14` | Dec 14, 2026, about 22:27 PST | Home page top block, 19 numbered items in shown order |
| `article-sample-2026-12-14` | Dec 14, 2026 | 6 opened articles: page title, byline, times and a summary written by the crawler. The article text itself was not stored |
| plans and terms | Dec 6, 2026 | 3 subscription plans with prices and the key terms (`plans`, `terms`) |

Sitemap headline text was extracted from the saved PDFs (`scripts/extract-sitemap-links.py`): the link target is
the PDF link annotation and the headline is the text under it. Per-day story counts match the crawl report
exactly (427, 346, 381, 359, 439, 261, 293, 424).

## Records

| Count | Value |
| --- | --- |
| Records (distinct canonical URLs) | 3,772 |
| With article text | 8 |
| Headline and URL only (body marked unavailable, page not fetched) | 3,764 (of which 6 carry a crawler summary) |
| Kinds | 3,195 stories, 475 videos, 101 galleries, 1 sponsored interactive |
| Sections (derived from the URL path) | sports 1,382; entertainment 942; U.S. 476; more 427; politics 199; money 124; life 71; opinion 65; travel 59; weather 27 |
| Fronts | 11 (10 from Dec 6, 1 from Dec 14), 408 placements |
| Topics (front labels) | 80 |
| Plans | 3 |
| Generated reader accounts | 1 per fixture (`ad-reader-dana`) |

Every record has `provenance` with `kind: real`, the source URL (dataset only; the web pages never show it),
each capture, crawl date and capture time. No synthetic article exists and no article text was written.

## Time rules

- Shown times are Eastern Standard Time (UTC-5). A date-only time ("Dec. 3, 2026") means the end of that day.
- `visible_from` is the earliest moment a capture proves the record existed: the card or article time, the end of
  the URL date, the end of the sitemap day, or the capture time, whichever is earliest. Nothing is visible before it.
- Article text is attached to one revision: the version that was read on Dec 6 and its time (the update time if one
  was shown). If the article existed earlier (for example published Dec 3, updated Dec 4), the earlier revision is
  listed as "not captured" and the body is reported unavailable until the captured version takes effect. The
  corrected text and its correction note are never shown under an earlier time.

## Generated data

Only the reader account is generated: `fixtures/minimal.json` (Dana, with an introductory-offer subscription) and
`fixtures/new-reader.json` (no subscription). Both are hand-authored (seed labels `ad-v1-reader-dana` and
`ad-v1-reader-dana-new`); name and email are invented (`example.test`). Their history, saved and followed items
reference real records and are dated after each record's `visible_from`.

## Gaps (stated, not filled)

- 2025-01-01 to 2026-12-05 and 2026-12-15 to 2026-12-31: not collected.
- Section fronts exist only for Dec 6; the Dec 14 capture has the home page only.
- No images, videos, live-update pages, puzzles or newsletter catalog were collected.
- 3,764 records have no article text; the 6 Dec 14 samples have only a crawler summary.
- Earlier versions of updated or corrected articles were not captured.
- The Digital + Print plan shows only a weekly price; its real billing cadence was not recorded.

## Rebuild

```sh
python3 -I apps/america-daily/scripts/extract-sitemap-links.py rows.json sitemap-2026-12-07.pdf ... sitemap-2026-12-14.pdf
node apps/america-daily/scripts/build-dataset.cjs --ts-dataset dec6-parse.json --sitemap-rows rows.json \
  --slice dated-slice-2026-12-07-to-14.md
node apps/america-daily/scripts/build-contracts.cjs
```

The crawl inputs are not part of the package. `dec6-parse.json` is the Dec 6 parse of the fronts and the 8
articles; all 269 of its body paragraphs were checked verbatim against the crawl's full-text file.
