# Inspect the 48 household textiles

The [illustrated credit table](../../dataset/photos/README.md) links each textile to two locally stored photographs, their authors, licenses and original publications. The [manifest](../../dataset/photos/licensed.json) records source and delivery hashes. There are 96 distinct photographs across four households. The sandbox reuses the first pair.

These are references for fictional cases. The detail can show a comparable seam, edge, repair technique or type of wear. It may show an intact example. The two views do not establish that they show the same physical object or that a specific customer reported damage. A customer can attach a separate [intake photo](../damage-upload/README.md) to a new visit.

## Inspect a visit

Open the [work-shirt quilt](screenshots/ruth-item-1.png) or browse [all 48 captures](screenshots/). The item view opens with a photograph. Select **View detail photo** for the second reference. Expand the component list to match stable IDs to the quote.

[Browser results](browser.json) cover decoding, credits, component labels, page width at 390 and 1440 pixels and reload. [Seed import](dataset-import.json) checks all four partitions and reset. [Media checks](media.json) exercise attachment reads and isolation. The [license and file tests](../../tests/licensed-media.test.cjs) check the manifest against the bundled assets.

| Household | Files | Seed bytes | Bytes left for uploads |
| --- | ---: | ---: | ---: |
| Cam | 24 | 767861 | 280715 |
| Devin | 24 | 797858 | 250718 |
| Lee | 24 | 790283 | 258293 |
| Ruth | 24 | 889609 | 158967 |

The shared limit is 1048576 bytes per account. Run the following from the app directory with Playwright and Chrome available.

```sh
node --test tests/licensed-media.test.cjs
node tests/dataset-import.cjs
node tests/media.cjs
PALE_MENDLINE_PHOTO_SCREENSHOTS=evidence/household-photos/screenshots node tests/household-photos-browser.cjs
```
