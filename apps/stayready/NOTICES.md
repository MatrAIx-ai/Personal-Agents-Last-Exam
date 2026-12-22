# Sources and licenses

Original StayReady code, schemas, fixtures and synthetic data use the repository's [MIT license](LICENSE). The App-only schema validator is adapted from the public PALE SDK/runtime validator under the same license. No private application backend or data is included.

| Reused component | Pinned version | License / delivery |
| --- | --- | --- |
| PALE public Node runtime and Web Host | 1.6.0, upstream commit `40393ae` | Repository MIT; reused as public runtime, not embedded in the App |
| Core API | 1.2.0 | Public platform contract |
| App contribution contract | 0.4.0 | Public platform contract |
| Contacts and Notes | 1.0.0 each | Repository MIT; optional real demonstration participants |
| Node.js | Tested 18.20.8 / 22.23.5 | Node.js distribution licenses; not redistributed here |
| Playwright | 1.56.1 | Apache-2.0; explicit browser-test dependency (pinned in the repository root lockfile; externally supplied for package-only tests) |
| Chromium | 141.0.7390.37 / Playwright build 1194 | Upstream Chromium notices; downloaded by Playwright, not redistributed here |

## Local media and source data

* [Photograph credits](gui/public/media/README.md) and [file ledger](gui/public/media/provenance.json) identify the photographer, subject, source revision, acquisition date, license URL, thumbnail dimensions, transformations and hashes for each of 15 JPEGs. Wikimedia Commons supplies the resized files. Each retains its listed CC BY, CC BY-SA or CC0 terms. Room, entrance, ramp and food photos illustrate a category and may come from another property or year.
* The nine maps are unmodified JPEG exports of the OpenStreetMap Standard layer, **[© OpenStreetMap contributors](https://www.openstreetmap.org/copyright)**. The [OpenStreetMap Foundation](https://osmfoundation.org/wiki/Licence/Licence_and_Legal_FAQ) describes these images as produced works based on data under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). The [map inventory](gui/public/maps/sources.json) lists the service, hotel views, zoom levels, export bounds, dates and file hashes. The App adds the hotel pin separately and makes no requests to map services.
* [Bootstrap Icons 1.13.1](https://github.com/twbs/icons/releases/tag/v1.13.1) supplies the local icon font under its [MIT license](gui/public/icons/LICENSE.txt).
* The [public observation ledger](datasets/observations.json) records narrow factual observations from Premier Inn, Tripadvisor aggregates displayed on those pages, Booking.com, Euan’s Guide and OpenStreetMap. Names and marks belong to their respective owners. Page designs, rating graphics, logos, review text and hotel marketing photos have not been imported as runtime assets. No endorsement or affiliation is implied.
* [Historical screenshots and guides](evidence/reference/README.md) and [workflow comparisons](evidence/layout/README.md) remain their publishers’ material. The [supplemental references](evidence/layout/manual/sources.json) credit OneAvant, HotelBuddy, Mews and NOT A HOTEL. The [phone captures](evidence/layout/capture.json) credit Upstay. Their use here is limited to attributed review evidence. They are excluded from the repository MIT grant and from the interactive GUI.

The guests, bookings, access commitments and correspondence are simulated. [UK policies and access sources](evidence/data/record-kinds.md) identify the published facts and visitor reports. The package contains only public references and simulated guest data.
