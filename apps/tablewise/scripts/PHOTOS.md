# Restaurant photographs

Tablewise bundles 14 photographs of seven Los Angeles restaurants. Each file is
an unchanged 960-pixel JPEG preview from Wikimedia Commons. We checked the
restaurant and branch against the source description, location and photograph.
The images show the venues or dishes on the dates recorded in
[the manifest](photos.json). Menus and interiors may have changed since then.

These images were sourced independently of OpenTable. The app loads them from
`gui/media/restaurants/`. The gallery and enlarged view link to the work and
its license. Links in the listing data do not grant permission to download or
redistribute OpenTable images.

## Credits

The terms linked below apply to each photograph separately from the app's MIT
license. Keep these credits with redistributed copies. The Osteria Mozza photo
uses CC BY-SA 4.0. Preserve that license for the photo and follow its
ShareAlike terms for any adaptations.

| Restaurant | Work on Wikimedia Commons | Photographer | License or dedication |
| --- | --- | --- | --- |
| Bestia | [Bestia - February 2024 - Sarah Stierch 06.jpg](https://commons.wikimedia.org/wiki/File:Bestia_-_February_2024_-_Sarah_Stierch_06.jpg) | Sarah Stierch (Missvain) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0) |
| Bestia | [Bestia - February 2024 - Sarah Stierch 04.jpg](https://commons.wikimedia.org/wiki/File:Bestia_-_February_2024_-_Sarah_Stierch_04.jpg) | Sarah Stierch (Missvain) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0) |
| Bestia | [Bestia - February 2024 - Sarah Stierch 02.jpg](https://commons.wikimedia.org/wiki/File:Bestia_-_February_2024_-_Sarah_Stierch_02.jpg) | Sarah Stierch (Missvain) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0) |
| Osteria Mozza | [Osteria Mozza exterior.jpg](https://commons.wikimedia.org/wiki/File:Osteria_Mozza_exterior.jpg) | Josh Lim (Sky Harbor) | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0) |
| Musso & Frank Grill | [Musso and Franks, California December 2012.jpg](https://commons.wikimedia.org/wiki/File:Musso_and_Franks,_California_December_2012.jpg) | Paul Lowry | [CC BY 2.0](https://creativecommons.org/licenses/by/2.0) |
| Musso & Frank Grill | [Musso&Franks 03.jpg](https://commons.wikimedia.org/wiki/File:Musso%26Franks_03.jpg) | Gary Minnaert | [Public domain](https://commons.wikimedia.org/wiki/Template:PD-self) |
| Musso & Frank Grill | [Musso&Franks 05.jpg](https://commons.wikimedia.org/wiki/File:Musso%26Franks_05.jpg) | Gary Minnaert | [Public domain](https://commons.wikimedia.org/wiki/Template:PD-self) |
| Musso & Frank Grill | [Musso&Franks 01.jpg](https://commons.wikimedia.org/wiki/File:Musso%26Franks_01.jpg) | Gary Minnaert | [Public domain](https://commons.wikimedia.org/wiki/Template:PD-self) |
| Katsuya - L.A. Live | [Katsuya Japanese Restaurant.jpg](https://commons.wikimedia.org/wiki/File:Katsuya_Japanese_Restaurant.jpg) | Prayitno | [CC BY 2.0](https://creativecommons.org/licenses/by/2.0) |
| La Boucherie | [La Boucherie - February 2024 - Sarah Stierch 05.jpg](https://commons.wikimedia.org/wiki/File:La_Boucherie_-_February_2024_-_Sarah_Stierch_05.jpg) | Sarah Stierch (Missvain) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0) |
| Takami Sushi & Robata Restaurant | [Dragon Roll (16213715013).jpg](https://commons.wikimedia.org/wiki/File:Dragon_Roll_(16213715013).jpg) | Prayitno | [CC BY 2.0](https://creativecommons.org/licenses/by/2.0) |
| Takami Sushi & Robata Restaurant | [Grilled Salmon (16802375986).jpg](https://commons.wikimedia.org/wiki/File:Grilled_Salmon_(16802375986).jpg) | Prayitno | [CC BY 2.0](https://creativecommons.org/licenses/by/2.0) |
| Takami Sushi & Robata Restaurant | [Spicy Tuna on Crispy Rice (16231286314).jpg](https://commons.wikimedia.org/wiki/File:Spicy_Tuna_on_Crispy_Rice_(16231286314).jpg) | Prayitno | [CC BY 2.0](https://creativecommons.org/licenses/by/2.0) |
| Crossroads Kitchen - Melrose | [Crossroads Kitchen, Los Angeles (July 2023).jpg](https://commons.wikimedia.org/wiki/File:Crossroads_Kitchen,_Los_Angeles_(July_2023).jpg) | Benoît Prieur | [CC0](https://creativecommons.org/publicdomain/zero/1.0/deed.en) |

## Adding a photograph

1. Verify the branch, photographer, source and terms. Check that the rights
   cover redistribution in this app. Keep unreviewed material outside
   `gui/media`, which the local server publishes directly. Do not substitute
   stock photography or an image of a different branch.
2. Use the exact `listing.url`, `listing.name` and `listing.address` from
   [the directory fixture](../fixtures/minimal.json) as `restaurant_url`,
   `venue` and `address`. Place the file at
   `gui/media/restaurants/<restaurant-slug>/<filename>`. The slug is the
   last part of the restaurant URL. Use a unique regular file, lowercase letters,
   digits, hyphens or underscores, and a `.jpg`, `.jpeg`, `.png` or `.webp`
   extension. Record the path relative to `gui/media/`.
3. Add a row to [photos.json](photos.json) with the photographer (`author`),
   work title (`title`), Commons file page (`commons_url`), license name
   (`license`) and license link (`license_url`). Include the direct HTTPS
   image URL in `source_url`. Record the original URL, date, changes,
   dimensions, byte count and lowercase SHA-256 of the packaged file. Add
   descriptive `alt` text. An optional `dish` or `room` must match a dish or
   private room in the same listing. Update the credit table and the expected
   test inventory.
4. Set `reviewed` and `redistribution_permitted` to `true` only after review.
   From the app directory, run `node --test tests/photos.test.cjs`, then
   `node scripts/build-ui.cjs`. Check the gallery and enlarged view, including
   the links, captions and restaurant identity.

The [catalog builder](photos.cjs) reads local files only. A missing manifest
produces an empty catalog. It checks paths, file signatures, hashes, identity
and attribution fields. It cannot verify the subject of a photo or establish
the right to reuse it.
