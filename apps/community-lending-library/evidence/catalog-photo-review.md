# Catalog photos, item availability and navigation

All 44 records keep their [IndyPL facts](../data/indy-public-facts.json) and item IDs. The [manifest](../gui/photos/credits.json) maps each ID to an independently licensed representative photograph. The [credits page](../gui/credits.html) identifies each work and author, links its source and license, and notes any file conversions.

- [Catalog checks](../tests/photos.cjs) validate item identity, attribution, local assets, SHA-256 and the generated credits page.
- [Web Host checks](../tests/host.cjs) fetch all 44 JPEGs, the credits and the SVG icon.
- [Navigation checks](layout/reproduce/check-navigation.cjs) cover the unknown item URL and its catalog recovery action at [desktop](layout/navigation/1280-unknown.png) and [mobile](layout/navigation/390-unknown.png) widths.
- [Detail checks](layout/reproduce/capture-candidate.cjs) open all 44 items and verify local decoding, descriptions and copy counts against Core.

| Available | Example on the current Web Host | Calendar line |
| ---: | --- | --- |
| 0 | [Knitting Needle Set, I6](layout/photo-detail-i6.png) | 0 copies currently available. |
| 1 | [United States Floor Puzzle, I29](layout/photo-detail-i29.png) · [Digital Kitchen Scale, I37](layout/photo-detail-i37.png) · [Knitting Loom Craft Kit, I26](layout/photo-detail-i26.png) | 1 copy currently available. |
| 2 | [2-in-1 Laser Tape Measure, I1](layout/candidate-item-availability.jpg) | 2 copies currently available. |
