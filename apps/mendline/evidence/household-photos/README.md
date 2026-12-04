# Three household intake photographs

Adds distinct synthetic item/damage pictures for Devin's white chef coat, Cam's rented stage drape and Lee's reading-room cardigan. These are original built-in image_gen outputs, not collected customer photographs. The full prompts, original filenames and descriptions are in [photo provenance](../../dataset/photos/provenance.json). Full PNG originals remain outside the repository; JPEG copies use macOS sips quality 12 with no cropping, resizing or semantic edits.

Visual inspection confirmed the frayed cotton cuff and intact coat placket, hook-pulled header hole and drape hem, and worn knitted cuff and intact cardigan button band. These are initial damage views, not proof of later treatment, ownership or custody. The page caption and Agent attachment description say so. Stable part identity remains in the accessible map and service record.

The images replace the corresponding text-led parts diagrams in those three bundles, leaving the locator map available. Every household still has 24 bundled assets and remains below 1 MiB decoded bytes (see dataset/media-coverage.json). Obsolete replaced PNG files were removed. Four of 48 textiles now have distinct synthetic photographs; 44 remain outstanding. This is incremental photography coverage, not completion of the review requirement.

Reproduce:

```sh
uv run --no-project --with pillow==12.3.0 python apps/mendline/dataset/build_media.py
node apps/mendline/tests/dataset-import.cjs
node apps/mendline/tests/media.cjs
PALE_BROWSER_EXECUTABLE='/path/to/chrome' PALE_MENDLINE_PHOTO_SCREENSHOTS='/tmp/mendline-photo-evidence' node apps/mendline/tests/household-photos-browser.cjs
```

`dataset-import.json` verifies all four real MCP imports, every attachment's exact bytes/description, wrong-parent denial and reset. `media.json` additionally exercises MIME/hash identity, cross-run URI denial, parent-read denial and corrupt-bundle rejection. `browser.json` records Chrome 158.0.8127.108 checks for all three photos: decoded size, automatic display, initial-condition caption, mobile/desktop overflow and reload. `devin.png`, `cam.png` and `lee.png` are viewport screenshots after scrolling the photo caption into view. Full-page capture was not used because it produced a duplicated view after viewport resizing; no screenshot was edited to conceal content. These are local implementation images, not substitutes for the required public-reference layout pairs.
