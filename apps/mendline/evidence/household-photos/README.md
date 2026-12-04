# Twenty-four distinct synthetic intake photographs

Twenty-four of the 48 textiles have original built-in image_gen photographs showing an overall view and an initial damaged area. No real customer pictures were collected. Full prompts, original filenames and accessible descriptions are in [photo provenance](../../dataset/photos/provenance.json). Full-resolution PNG originals remain in the local generation output directory; committed JPEG copies use reproducible Pillow 12.3.0 progressive encoding, with per-image quality, source/output hashes and dimensions recorded in provenance. There is no cropping, resizing or semantic editing.

| Item | Initial damage represented | Browser screenshot |
| --- | --- | --- |
| Ruth work-shirt quilt | Loose hand stitches on blue cuff | [Quilt](screenshots/ruth-item-1.png) |
| Ruth denim work vest | Lifted embroidered patch edge | [Vest](screenshots/ruth-item-4.png) |
| Devin chef coat | Frayed cotton cuff | [Coat](screenshots/devin-item-1.png) |
| Devin kitchen trousers | Opened rear seat seam | [Trousers](screenshots/devin-item-2.png) |
| Cam rented stage drape | Hook-pulled header hole | [Drape](screenshots/cam-item-1.png) |
| Cam rented table runner | Snag beside embroidered border | [Runner](screenshots/cam-item-4.png) |
| Lee reading-room cardigan | Frayed ribbed cuff | [Cardigan](screenshots/lee-item-1.png) |
| Lee gifted patchwork blanket | Separated hand-sewn block seam | [Blanket](screenshots/lee-item-4.png) |
| Ruth interview blazer | Loosened sleeve lining | [View](screenshots/ruth-item-2.png) |
| Ruth porch cushion | Open seam beside intact zipper | [View](screenshots/ruth-item-3.png) |
| Devin training apron | Loose waist-tie anchor | [View](screenshots/devin-item-3.png) |
| Devin off-duty hoodie | Small elbow-knit hole | [View](screenshots/devin-item-4.png) |
| Cam personal travel blanket | Split edge by satin binding | [View](screenshots/cam-item-2.png) |
| Cam event-tool tote | Frayed handle anchor | [View](screenshots/cam-item-3.png) |
| Lee book tote | Stretched handle stitching | [View](screenshots/lee-item-2.png) |
| Lee current-fit jacket | Worn wide sleeve opening | [View](screenshots/lee-item-3.png) |
| Ruth wool scarf | Loose fringe roots | [View](screenshots/ruth-item-5.png) |
| Ruth shopping tote | Stretched handle box stitching | [View](screenshots/ruth-item-6.png) |
| Devin book bag | Torn upper strap anchor | [View](screenshots/devin-item-5.png) |
| Devin winter gloves | Opened thumb-gusset seam | [View](screenshots/devin-item-6.png) |
| Cam winter coat | Torn pocket-welt end | [View](screenshots/cam-item-5.png) |
| Cam home cushion | Split corner piping | [View](screenshots/cam-item-6.png) |
| Lee library apron | Opened pocket-divider seam | [View](screenshots/lee-item-5.png) |
| Lee winter scarf | Pulled selvedge thread | [View](screenshots/lee-item-6.png) |

All 24 delivery JPEGs were visually inspected after re-encoding. Initial damage remains distinguishable, including loose threads, open seams and torn anchors. Fine textures show lossy compression, so retained original PNGs remain the source of record. Current browser screenshots were regenerated and all 24 automatic display checks rerun. Captions identify synthetic origin and initial condition. They do not establish present ownership, custody, repair quality or delivery. Stable identities remain available through the separate locator maps and service records.

Photographs replace the corresponding text-led parts diagrams; obsolete replaced PNGs are removed. Each household still has 24 bundled assets and remains under 1 MiB decoded: Ruth 756,675 bytes, Devin 761,744, Cam 751,642 and Lee 757,068. Twenty-four textiles still lack photographs. This is incremental coverage, not completion of the implementation review.

Reproduce:

```sh
uv run --no-project --with pillow==12.3.0 python apps/mendline/dataset/build_media.py
node apps/mendline/tests/dataset-import.cjs
node apps/mendline/tests/media.cjs
PALE_BROWSER_EXECUTABLE='/path/to/chrome' PALE_MENDLINE_PHOTO_SCREENSHOTS='/tmp/mendline-photo-evidence' node apps/mendline/tests/household-photos-browser.cjs
```

`dataset-import.json` records all four real MCP imports, exact attachment bytes/descriptions, wrong-parent denial and reset. `media.json` checks MIME/hash identity, cross-run URI denial, parent-read denial and corrupt-bundle rejection. `browser.json` now covers all twenty-four photo-backed items, selected from the provenance inventory: automatic display, decoded dimensions, readable labels with expandable stable IDs, initial-condition captions, reload, and 390/1440-pixel layouts without overflow or page errors.

Screenshots are actual Chrome 158.0.8127.108 viewport captures after scrolling captions into view. They are not edited or offered as public-reference layout pairs. Full-page capture is avoided because earlier captures after viewport resizing produced a duplicated compositor view. No source layout score or final acceptance is inferred from these implementation screenshots.

`dataset/media-coverage.json` now derives photographed and remaining textile counts from the actual built catalogs, excluding the duplicate smoke fixture. Current coverage is 24/48, six different items in each household.

The builder now enforces a 65,536-byte budget per photo and reserves that amount for every item, including the six not yet photographed in each household. With existing locator maps, full twelve-photo budgets are Ruth 1,033,740; Devin 1,040,945; Cam 1,032,535; Lee 1,030,813 bytes, all below the unchanged 1,048,576-byte account limit. These are conservative capacity bounds, not assertions that remaining images exist or have passed visual review. Changes to locator maps must also pass this guard.

[Encoding evidence](encoding.json) verifies all 24 source and delivery hashes, original dimensions and exact byte limits. To reproduce encoding before the normal build, run:

```sh
uv run --no-project --with pillow==12.3.0 python apps/mendline/dataset/encode_photos.py /path/to/retained/originals
```

The encoder starts from the original PNGs, never recompresses the existing JPEGs, and prepares the complete batch before replacing delivery files. If a future source cannot fit at the quality floor, it fails instead of silently reducing dimensions or accepting an oversized image. Future images still require individual visual review; byte size alone cannot establish usability.
