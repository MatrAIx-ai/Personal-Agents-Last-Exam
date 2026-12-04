# Eight distinct synthetic intake photographs

Eight of the 48 textiles have original built-in image_gen photographs showing an overall view and an initial damaged area. No real customer pictures were collected. Full prompts, original filenames and accessible descriptions are in [photo provenance](../../dataset/photos/provenance.json). Full-resolution PNG originals remain in the local generation output directory; committed JPEG copies use macOS sips quality 12, without cropping, resizing or semantic edits.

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

All four newly added original images and their compressed in-page views were visually inspected. The overall and detail views match; fabric construction and local damage remain readable after encoding. Captions identify synthetic origin and initial condition. They do not establish present ownership, custody, repair quality or delivery. Stable identities remain available through the separate locator maps and service records.

Photographs replace the corresponding text-led parts diagrams; obsolete replaced PNGs are removed. Each household still has 24 bundled assets and remains under 1 MiB decoded: Ruth 672,364 bytes, Devin 572,072, Cam 610,853 and Lee 632,660. Forty textiles still lack photographs. This is incremental coverage, not completion of the implementation review.

Reproduce:

```sh
uv run --no-project --with pillow==12.3.0 python apps/mendline/dataset/build_media.py
node apps/mendline/tests/dataset-import.cjs
node apps/mendline/tests/media.cjs
PALE_BROWSER_EXECUTABLE='/path/to/chrome' PALE_MENDLINE_PHOTO_SCREENSHOTS='/tmp/mendline-photo-evidence' node apps/mendline/tests/household-photos-browser.cjs
```

`dataset-import.json` records all four real MCP imports, exact attachment bytes/descriptions, wrong-parent denial and reset. `media.json` checks MIME/hash identity, cross-run URI denial, parent-read denial and corrupt-bundle rejection. `browser.json` now covers all eight photo-backed items, selected from the provenance inventory: automatic display, decoded dimensions, readable labels with expandable stable IDs, initial-condition captions, reload, and 390/1440-pixel layouts without overflow or page errors.

Screenshots are actual Chrome 158.0.8127.108 viewport captures after scrolling captions into view. They are not edited or offered as public-reference layout pairs. Full-page capture is avoided because earlier captures after viewport resizing produced a duplicated compositor view. No source layout score or final acceptance is inferred from these implementation screenshots.
