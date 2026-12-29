# Real-world sample

A small, separately labelled sample of real local news and public notices, added after the GUI review of 3 December 2026. Two local news stories from Wikinews and two public notices of the U.S. Coast Guard from the Federal Register, with every revision their publishers made and the three photographs the stories printed. It sits beside the synthetic corpus (`fixtures/minimal.json`, `datasets/full-window`), which stays the one for controlled correction and retraction tests; nothing here replaces it.

Built by `node dev/real-sample.cjs` from `collected.json` (`--check` reports drift). Every revision is applied in time order through the App's own event handlers. Load it in the pages with `node examples/web.cjs --runtime DIR --dataset real-sample`.

| | |
| --- | --- |
| Clock | 2026-03-27T09:00:00-04:00 (`clock.json`) |
| Records | 13 (4 items, 9 revisions, 2 sources, 7 areas) |
| Photographs | 3 package assets in `assets/photos/`, declared in `contribution/assets.catalog.json` |
| Reader account | the package's own, time zone America/New_York, no follow rule, read mark or clipping |

## Items and their revisions

Times are the publishers' own; the account's time zone is used for display. The Federal Register gives a publication date and no time: those revisions are published at 00:00 Eastern on that date.

### `wn-2025-summer-streets`: Summer Streets returns with uninterrupted car-free stretch across Manhattan

Wikinews, article, text CC BY 4.0. Collected with MediaWiki API (action=parse) for revision 4872057 and the page move of revision 4872059: the article paragraphs as rendered, without the photo captions and the Sources list.

| Revision | Type | Published | Publisher's page | What changed |
| ---: | --- | --- | --- | --- |
| 1 | original | Aug 3, 2025, 10:53 AM EDT | [en.wikinews.org/w/index.php?oldid=4872057](https://en.wikinews.org/w/index.php?oldid=4872057) | first published, with 2 photographs |
| 2 | update | Aug 3, 2025, 10:55 AM EDT | [en.wikinews.org/w/index.php?oldid=4872059](https://en.wikinews.org/w/index.php?oldid=4872059) | headline |

### `wn-2026-musique-libre-femmes`: Musique Libre Femmes plays for Women's History Month at Tompkins Square Library in New York City

Wikinews, article, text CC BY 4.0. Collected with MediaWiki API (action=parse) for revisions 5000973, 5001456 and 5001601: the article paragraphs as rendered, without the dateline, the photo captions, the gallery and the Sources list.

| Revision | Type | Published | Publisher's page | What changed |
| ---: | --- | --- | --- | --- |
| 1 | original | Mar 24, 2026, 5:16 AM EDT | [en.wikinews.org/w/index.php?oldid=5000973](https://en.wikinews.org/w/index.php?oldid=5000973) | first published, with 1 photograph |
| 2 | update | Mar 25, 2026, 5:01 PM EDT | [en.wikinews.org/w/index.php?oldid=5001456](https://en.wikinews.org/w/index.php?oldid=5001456) | text |
| 3 | correction | Mar 26, 2026, 6:56 AM EDT | [en.wikinews.org/w/index.php?oldid=5001601](https://en.wikinews.org/w/index.php?oldid=5001601) | text; note: "Corrected UTC time: 6:00 p.m. EDT on March 12 = 22:00 UTC (not 23:00)" |

### `fr-2021-15986`: Drawbridge Operation Regulation; Chicago River, Chicago, IL

U.S. Coast Guard (Federal Register), notice, text Public domain (U.S. Government work, 17 U.S.C. 105). Collected with federalregister.gov document pages of FR Doc. 2021-15986 and its correction FR Doc. 2021-17103: SUMMARY, DATES and the amended regulatory text, verbatim.

| Revision | Type | Published | Publisher's page | What changed |
| ---: | --- | --- | --- | --- |
| 1 | original | Jul 30, 2021, 12:00 AM EDT | [www.federalregister.gov/documents/2021/07/30/2021-15986/draw…](https://www.federalregister.gov/documents/2021/07/30/2021-15986/drawbridge-operation-regulation-chicago-river-chicago-il) | first published |
| 2 | correction | Aug 11, 2021, 12:00 AM EDT | [www.federalregister.gov/documents/2021/08/11/2021-17103/draw…](https://www.federalregister.gov/documents/2021/08/11/2021-17103/drawbridge-operation-regulation-chicago-river-chicago-il-correction) | text; note: "The Coast Guard is correcting a final rule that appeared in the Federal Register on July 30, 2021. The final rule announced changes to the Amtrak Railroad Bridg…" |

### `fr-2013-23383`: Safety Zone; Chicago Harbor, Navy Pier East, Chicago, IL

U.S. Coast Guard (Federal Register), notice, text Public domain (U.S. Government work, 17 U.S.C. 105). Collected with federalregister.gov document pages of FR Doc. 2013-23383 and its correction FR Doc. 2013-24152: the docket line, SUMMARY and the first paragraph of SUPPLEMENTARY INFORMATION, verbatim.

| Revision | Type | Published | Publisher's page | What changed |
| ---: | --- | --- | --- | --- |
| 1 | original | Sep 26, 2013, 12:00 AM EDT | [www.federalregister.gov/documents/2013/09/26/2013-23383/safe…](https://www.federalregister.gov/documents/2013/09/26/2013-23383/safety-zone-chicago-harbor-navy-pier-east-chicago-il) | first published |
| 2 | correction | Oct 3, 2013, 12:00 AM EDT | [www.federalregister.gov/documents/2013/10/03/2013-24152/safe…](https://www.federalregister.gov/documents/2013/10/03/2013-24152/safety-zone-chicago-harbor-navy-pier-east-chicago-il-correction) | text; note: "The Coast Guard is correcting the docket number in a notice of enforcement that appeared in the Federal Register on September 26, 2013 (78 FR 59240). The correc…" |

## Photographs

| Asset | Item | Photographer | Licence | Commons page | Shipped |
| --- | --- | --- | --- | --- | --- |
| `bt-photo-musiclibrefemmes-01` | `wn-2026-musique-libre-femmes` | Alex Lozupone | CC BY 4.0 | [File:Musiclibrefemmes_01.jpg](https://commons.wikimedia.org/wiki/File:Musiclibrefemmes_01.jpg) | `assets/photos/bt-photo-musiclibrefemmes-01.jpg`, 960 x 540, 76357 bytes |
| `bt-photo-summer-streets-dot` | `wn-2025-summer-streets` | SWinxy | CC BY 4.0 | [File:NYC_DOT_Summer_Streets_team_with_Mariachi_Band.jpg](https://commons.wikimedia.org/wiki/File:NYC_DOT_Summer_Streets_team_with_Mariachi_Band.jpg) | `assets/photos/bt-photo-summer-streets-dot.jpg`, 960 x 720, 186694 bytes |
| `bt-photo-summer-streets-honk` | `wn-2025-summer-streets` | SWinxy | CC BY 4.0 | [File:HONK_NYC_jazz_band_in_Anne_Loftus_Playground.jpg](https://commons.wikimedia.org/wiki/File:HONK_NYC_jazz_band_in_Anne_Loftus_Playground.jpg) | `assets/photos/bt-photo-summer-streets-honk.jpg`, 960 x 720, 276586 bytes |

The pages print each photograph with its caption from the story and the credit "photographer / Wikimedia Commons, CC BY 4.0". `belltower.items.get` returns the same caption, credit and licence in the revision's `media`. The photographs are declared as package resources of their items (`contribution/assets.catalog.json`, the plugin's `assetReferences`); an agent can list and read them through MCP `resources/list` and `resources/read` once the platform registers how Belltower's `item` objects are read (a maintainers' file under `runtime/registrations/`, which a package does not add). Until then the agent has the caption, credit and licence through `items.get`.

## What was left out

- Wikinews: the article paragraphs as rendered at each revision; the dateline, the photo captions (kept as the revisions' media captions), the gallery and the Sources list are left out. Interview speaker labels such as ((Jeffrey Katz)) are kept as published.
- Federal Register: verbatim excerpts. For the drawbridge rule, SUMMARY, DATES and the amended text of 33 CFR 117.391; for the Navy Pier notice, the docket line, SUMMARY and the first paragraph of SUPPLEMENTARY INFORMATION. The two correction documents print only what they correct: revision 2 is the first text with that correction applied, and the correction's own words are the revision's note. The effective periods are taken from the DATES sections. The Federal Register gives a publication date and no time, so a revision is published at 00:00 Eastern on that date.
- Photographs: the 960 px rendition, re-encoded as JPEG at quality 84.

## Early start: a correction is not visible before it arrives

`early-start/` is the same sample at 2026-03-26T06:00:00-04:00, before the Wikinews correction of 26 March 2026 arrived: `seed.json` holds revisions 1 and 2 of `wn-2026-musique-libre-femmes` (the text still says 2300 UTC), and `events.json` holds the correction as the one event still to come (`rs-wn-2026-musique-libre-femmes-3` at 2026-03-26T06:56:59-04:00). Until Infra applies it, the item's latest revision is 2 and no page or read mentions a correction; the browser test and `tests/dataset.integration.cjs` check both sides.

