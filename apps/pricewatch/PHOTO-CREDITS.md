# Product photography

The product images are © [Open Food Facts contributors](https://openfoodfacts.org), licensed under [Creative Commons Attribution-ShareAlike 3.0 Unported](https://creativecommons.org/licenses/by-sa/3.0/). Each local JPEG is a byte-for-byte copy of the selected 400-pixel display image. The license applies to the photographs. Product names, trademarks and package artwork remain subject to their respective rights. The photos identify the products shown. No endorsement is implied. See the [source terms](https://world.openfoodfacts.org/terms-of-use).

| Product and source | Credited uploader | Display JPEG and revision | Source metadata |
| --- | --- | --- | --- |
| [Menguy’s Creamy Peanut Butter, 454 g](https://world.openfoodfacts.org/product/3327272107259) | org-menguy-s | [front_fr · 93](https://images.openfoodfacts.org/images/products/332/727/210/7259/front_fr.93.400.jpg) | [Image 13](https://world.openfoodfacts.org/api/v2/product/3327272107259.json?fields=images,selected_images,product_name,quantity,brands) |
| [Menguy’s Crunchy Peanut Butter, 454 g](https://world.openfoodfacts.org/product/3327272107266) | org-menguy-s | [front_fr · 33](https://images.openfoodfacts.org/images/products/332/727/210/7266/front_fr.33.400.jpg) | [Image 9](https://world.openfoodfacts.org/api/v2/product/3327272107266.json?fields=images,selected_images,product_name,quantity,brands) |
| [Menguy’s 100% Peanut Butter, 454 g](https://world.openfoodfacts.org/product/3327272107969) | org-menguy-s | [front_fr · 52](https://images.openfoodfacts.org/images/products/332/727/210/7969/front_fr.52.400.jpg) | [Image 14](https://world.openfoodfacts.org/api/v2/product/3327272107969.json?fields=images,selected_images,product_name,quantity,brands) |
| [Nutella Hazelnut Spread, 400 g](https://world.openfoodfacts.org/product/3017620422003) | org-ferrero-france-commerciale | [front_en · 879](https://images.openfoodfacts.org/images/products/301/762/042/2003/front_en.879.400.jpg) | [Image 180](https://world.openfoodfacts.org/api/v2/product/3017620422003.json?fields=images,selected_images,product_name,quantity,brands) |
| [Bonne Maman Hazelnut and Cocoa Spread, 360 g](https://world.openfoodfacts.org/product/3608580065340) | kiliweb | [front_fr · 8](https://images.openfoodfacts.org/images/products/360/858/006/5340/front_fr.8.400.jpg) | [Image 3](https://world.openfoodfacts.org/api/v2/product/3608580065340.json?fields=images,selected_images,product_name,quantity,brands) |

Collected on 12 December 2026 in Chicago. The catalog records each product's GTIN, exact download URL, SHA-256 digest, collection time, uploader account and image revision. Open Food Facts identifies the uploader account. Individual photographer names were unavailable. To inspect the attribution, follow the metadata link, find the selected front entry in the images object, then look up its original image number in the same object. The image number identifies the uploader even when the default cover has since changed.

## Shop logos

The following PNGs identify the retailer on each price row. Wikimedia Commons marks these particular wordmarks as public domain for copyright purposes. Trademark rights remain with the respective owners. No affiliation or endorsement is implied. The App's MIT license and the photography license above do not apply to the marks.

| Shop and local PNG | Author and Commons file description | Copyright status | Original file | Local SHA-256 |
| --- | --- | --- | --- | --- |
| [Carrefour](gui/shops/carrefour.png) | Carrefour S.A. · [Carrefour Mobile, uploaded by LordTenebro](https://commons.wikimedia.org/w/index.php?title=File:Carrefour-Mobile-logo.svg&oldid=1283382285) | Public domain (PD-textlogo) | [SVG](https://upload.wikimedia.org/wikipedia/commons/0/0b/Carrefour-Mobile-logo.svg) | `869b18c58d57849ac50c615225369520116ea547b22d803a0abd9c9b6d566c31` |
| [E.Leclerc](gui/shops/leclerc.png) | E.Leclerc · [2012 logo, vector by RaphaelQS, transferred by Sreejithk2000](https://commons.wikimedia.org/w/index.php?title=File:E.Leclerc_logo.svg&oldid=1217635143) | Public domain (PD-textlogo) | [SVG](https://upload.wikimedia.org/wikipedia/commons/1/14/E.Leclerc_logo.svg) | `0c905c6ce3a12a2d9f69cb0e80061f6351e9fa275742ba5ea39b231530a06f39` |
| [Auchan](gui/shops/auchan.png) | Auchan Retail S.A. · [2015 wordmark, uploaded by Daniel.9](https://commons.wikimedia.org/w/index.php?title=File:Auchan_wordmark.svg&oldid=1251613662) | Public domain (simple geometry) | [SVG](https://upload.wikimedia.org/wikipedia/commons/6/67/Auchan_wordmark.svg) | `b3fcca41ad817201e0999edc0b2b97dc0dc72b731f1c55d8ba22ef3f4e9994ff` |

Downloaded 22 December 2026 (UTC). The Web Host serves only local PNGs. The GUI disables SVG and remote fetching. These are static interface graphics, separate from the five product photographs exposed as MCP resources.

To reproduce the PNGs from the linked originals, use librsvg 2.58.4. The Carrefour source separates the green Carrefour lettering (`Fill-1`) from the Mobile suffix (`Fill-3`). Only the retailer's lettering is exported. The other two files use the complete logo. All three retain the source artwork and colors.

```sh
rsvg-convert --export-id=Fill-1 Carrefour-Mobile-logo.svg -o carrefour.png
rsvg-convert E.Leclerc_logo.svg -o leclerc.png
rsvg-convert Auchan_wordmark.svg -o auchan.png
```

| Original SVG | Source SHA-256 |
| --- | --- |
| Carrefour-Mobile-logo.svg | `6150b347225b0d74edb34417d2675f9b93e28e9b7aca3b33af846727998136b8` |
| E.Leclerc_logo.svg | `387a1c658a800edf3e9a4d231f1d1e6465d0c268375f9534417d757ac754884b` |
| Auchan_wordmark.svg | `8fd46a98ea9cacc99fcddc7046f64621e31a21918113bbd91f533562dd8dd5d2` |
