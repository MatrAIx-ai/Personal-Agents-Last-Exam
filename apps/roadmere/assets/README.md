# Roadmere Car Rental assets

Photographs are bundled files in `gui/public/photos/`, described by
`gui/public/photos/photos.json`: one per car class (EXAR to MVAR) and one Home
hero, from Wikimedia Commons, each under its own open licence (CC0, public
domain, CC BY or CC BY-SA only). For each photo the manifest records what it
shows, whether it is the class example model or a similar car of the same
kind (the pages then label it "Similar car"), the author, the licence and its
URL, the Commons file page, the original file, the retrieval date and the
change made (center crop, recompression). The Home page lists the credits and
the quote page shows the credit under the car. Nothing is drawn or generated.

**State of this version: no photo is bundled yet.** Wikimedia Commons answered
HTTP 429 to the build environment, so the scripts below were not run here and
`photos.json` lists no photo; the pages show "Photo not included" in each
slot. To add the photos, on a machine that Commons answers, from
`apps/roadmere/`:

```sh
node scripts/collect-photos.cjs --cache <work dir>
node scripts/build-photos.cjs --images <image dir> --download yes --sheet <sheet.jpg>
# look at every picture of the sheet; list any that shows people as the subject,
# an interior, another model or an unrelated subject in scripts/photo-exclusions.json,
# then run both commands again
node scripts/build-photos.cjs --images <image dir>
```

- `scripts/photo-candidates.json`: for each slot, the Commons categories tried
  in order (the example model first, then the same kind of car).
- `scripts/collect-photos.cjs`: reads ordinary Commons category and file pages,
  one request every 2 s with a generic User-Agent, cached on disk; stops at
  the first HTTP 429 or refusal without retrying. Writes
  `scripts/photo-selection.json`.
- `scripts/build-photos.cjs`: downloads the chosen renditions, writes a contact
  sheet, crops car photos to 480 x 300 and the hero to 1200 x 360 (JPEG
  quality 60; the 12 files are expected to stay well under 1 MB) and writes `photos.json`. Needs
  ImageMagick (`convert`, `montage`).
- `scripts/photo-exclusions.json`: files rejected on visual review.

The 9 car and hero photographs carried over from the earlier standalone mirror
were removed: they came from the reference site's own client and had no
recorded open licence, source page or author.

Only the App's own logo and icon are self-made. The rates, location, car
classes and extras are JSON data under `dataset/`.
