# Pictures on the Crossway pages

Every picture file under `gui/public/` is listed here with its source and licence. `tests/pictures.test.cjs` fails when a file is
missing from this table, a row names a file that does not exist, a field is empty, a licence is not one of public domain,
CC0, CC BY or CC BY-SA, or a photograph is 200 KB or larger. No picture is fetched from another host.

## Photographs

Real photographs from Wikimedia Commons. Each licence was read from the file's Commons page through the Commons API
(`imageinfo`, `extmetadata` `LicenseShortName` and `LicenseUrl`) on the check date. Every photograph was cropped and resized
for the page and re-encoded as JPEG; nothing else was changed. Files under CC BY-SA are shared here under the same licence.
None shows an E-ZPass or toll agency mark, a readable licence plate, a business or institution name, a uniform or a person as
its subject. Vehicle photographs are chosen by body style, not by make: `gui/src/app.js` (`assignPhotos`) picks one per
vehicle by a fixed hash of its plate and label, and gives vehicles of one style on the same account different photographs.

| File | Subject | Shown on | Author | Source page | Licence | Licence URL | Checked |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `img/hero-whitestone-bridge.jpg` | A suspension bridge over open water on a clear day (the Bronx-Whitestone Bridge, New York) | Home page, behind the welcome text and quick actions | Dav5nyc at English Wikipedia | https://commons.wikimedia.org/wiki/File:Whitestone_Bridge_2007.jpg | CC BY-SA 3.0 | http://creativecommons.org/licenses/by-sa/3.0/ | 2026-12-05 |
| `img/toll-gantry-bridge.jpg` | Cars passing under an open-road tolling gantry on a bridge approach (Throgs Neck Bridge, New York) | Home page, "Your account at a glance" | Tdorante10 | https://commons.wikimedia.org/wiki/File:Throgs_Neck_Bridge_td_(2019-05-25)_12_-_Electronic_Toll_Gates.jpg | CC BY-SA 4.0 | https://creativecommons.org/licenses/by-sa/4.0 | 2026-12-05 |
| `img/toll-gantry-highway.jpg` | An open-road tolling gantry over a divided highway, seen from an overpass | Pay notices page, "Search and Pay by License Plate" card | Dough4872 | https://commons.wikimedia.org/wiki/File:PA_TPK_EB_toll_gantry_from_Flinthill_Road_overpass.jpeg | CC BY-SA 4.0 | https://creativecommons.org/licenses/by-sa/4.0 | 2026-12-05 |
| `img/envelopes.jpg` | A stack of plain envelopes on a desk | Pay notices page, "Enter Notice Number" card | Martin Vorel | https://commons.wikimedia.org/wiki/File:Silver_Pen_and_Envelopes_in_Office_by_Martin_Vorel.jpeg | Public Domain | https://web.archive.org/web/20230926203737/https://creativecommons.org/licenses/publicdomain/ | 2026-12-05 |
| `vehicles/sedan-1.jpg` | White mid-size sedan, side view | Vehicles and tags page, the vehicle list and the selected vehicle | Sardaka | https://commons.wikimedia.org/wiki/File:Toyota_Camry_999.jpg | CC0 | http://creativecommons.org/publicdomain/zero/1.0/deed.en | 2026-12-05 |
| `vehicles/sedan-2.jpg` | Bronze mid-size sedan, side view | Vehicles and tags page, the vehicle list and the selected vehicle | RegionVisitor90 | https://commons.wikimedia.org/wiki/File:2017_Toyota_Camry_Atara_S_sedan_20260622-145713.jpg | CC BY 4.0 | https://creativecommons.org/licenses/by/4.0 | 2026-12-05 |
| `vehicles/sedan-3.jpg` | Silver compact sedan, side view | Vehicles and tags page, the vehicle list and the selected vehicle | ГП | https://commons.wikimedia.org/wiki/File:Model_of_Mazda_3.jpg | CC BY-SA 4.0 | https://creativecommons.org/licenses/by-sa/4.0 | 2026-12-05 |
| `vehicles/sedan-4.jpg` | Grey compact sedan, side view | Vehicles and tags page, the vehicle list and the selected vehicle | ГП | https://commons.wikimedia.org/wiki/File:Mazda_3_Skyactive.jpg | CC BY-SA 4.0 | https://creativecommons.org/licenses/by-sa/4.0 | 2026-12-05 |
| `vehicles/sedan-5.jpg` | Red subcompact hatchback, side view | Vehicles and tags page, the vehicle list and the selected vehicle | James Benjamin Bleeker | https://commons.wikimedia.org/wiki/File:2007HondaFit02.jpg | CC BY 3.0 | https://creativecommons.org/licenses/by/3.0 | 2026-12-05 |
| `vehicles/suv-1.jpg` | Black crossover SUV, side view | Vehicles and tags page, the vehicle list and the selected vehicle | Michael Sheehan | https://commons.wikimedia.org/wiki/File:Side_View_of_Lincoln_MKX_(5653950660).jpg | CC BY 2.0 | https://creativecommons.org/licenses/by/2.0 | 2026-12-05 |
| `vehicles/suv-2.jpg` | Red compact crossover, side view | Vehicles and tags page, the vehicle list and the selected vehicle | Jason Lawrence from New York | https://commons.wikimedia.org/wiki/File:Suzuki_Fronx_(54381289130).jpg | CC BY 2.0 | https://creativecommons.org/licenses/by/2.0 | 2026-12-05 |
| `vehicles/suv-3.jpg` | Grey three-row SUV, side view | Vehicles and tags page, the vehicle list and the selected vehicle | Jason Lawrence from New York | https://commons.wikimedia.org/wiki/File:Hyundai_Palisade_(53677720785).jpg | CC BY 2.0 | https://creativecommons.org/licenses/by/2.0 | 2026-12-05 |
| `vehicles/suv-4.jpg` | Black compact SUV, side view | Vehicles and tags page, the vehicle list and the selected vehicle | ГП | https://commons.wikimedia.org/wiki/File:Honda-CR-V.jpg | CC BY-SA 4.0 | https://creativecommons.org/licenses/by-sa/4.0 | 2026-12-05 |
| `vehicles/minivan-1.jpg` | Maroon minivan, side view | Vehicles and tags page, the vehicle list and the selected vehicle | JBleeker | https://commons.wikimedia.org/wiki/File:2007_Maroon_Toyota_Sienna_XLE_Minivan.jpg | CC BY-SA 3.0 | https://creativecommons.org/licenses/by-sa/3.0 | 2026-12-05 |
| `vehicles/minivan-2.jpg` | Blue-grey minivan, front three-quarter view | Vehicles and tags page, the vehicle list and the selected vehicle | CZmarlin | https://commons.wikimedia.org/wiki/File:2007_Chrysler_T%26C_minivan_RS_model_FL.jpg | Public domain | https://commons.wikimedia.org/wiki/Template:PD-self | 2026-12-05 |
| `vehicles/van-1.jpg` | Silver compact van, front three-quarter view | Vehicles and tags page, the vehicle list and the selected vehicle | Michel Curi | https://commons.wikimedia.org/wiki/File:2014_Ford_Transit_Connect_XLT_LWB_Wagon_(15782555571).jpg | CC BY 2.0 | https://creativecommons.org/licenses/by/2.0 | 2026-12-05 |
| `vehicles/van-2.jpg` | White compact cargo van, rear three-quarter view | Vehicles and tags page, the vehicle list and the selected vehicle | Mr.choppers | https://commons.wikimedia.org/wiki/File:2015_Ram_ProMaster_City_Tradesman_Cargo_Van,_rear_left.jpg | CC BY-SA 3.0 | https://creativecommons.org/licenses/by-sa/3.0 | 2026-12-05 |
| `vehicles/van-3.jpg` | White compact cargo van, front three-quarter view | Vehicles and tags page, the vehicle list and the selected vehicle | Mr.choppers | https://commons.wikimedia.org/wiki/File:2015_Ram_ProMaster_City_Tradesman_Cargo_Van,_front_left.jpg | CC BY-SA 3.0 | https://creativecommons.org/licenses/by-sa/3.0 | 2026-12-05 |
| `vehicles/pickup-1.jpg` | Two-tone crew-cab pickup truck, side view | Vehicles and tags page, the vehicle list and the selected vehicle | Dietmar Rabich | https://commons.wikimedia.org/wiki/File:Newport_(Rhode_Island,_USA),_Ford_F-350_--_2006_--_6.jpg | CC BY-SA 4.0 | https://creativecommons.org/licenses/by-sa/4.0 | 2026-12-05 |
| `vehicles/pickup-2.jpg` | Red heavy-duty crew-cab pickup truck, side view | Vehicles and tags page, the vehicle list and the selected vehicle | Zytonits | https://commons.wikimedia.org/wiki/File:2017_Ford_F350_cot%C3%A9_(24115642379).jpg | CC BY-SA 2.0 | https://creativecommons.org/licenses/by-sa/2.0 | 2026-12-05 |
| `vehicles/box-1.jpg` | White box truck, front three-quarter view | Vehicles and tags page, the vehicle list and the selected vehicle | Elise240SX | https://commons.wikimedia.org/wiki/File:2016_Hino_338_Box_Truck_in_White,_Front_Left,_01-21-2023.jpg | CC BY-SA 4.0 | https://creativecommons.org/licenses/by-sa/4.0 | 2026-12-05 |

## Interface icons and logo

Drawn for Crossway as interface icons and the App's own logo (not content pictures), released with the App under its MIT licence.

| File | Subject | Shown on | Author | Source page | Licence | Licence URL | Checked |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `img/brand-mark.svg` | Crossway's logo: a bridge arch on a green square | Header brand | Crossway contributors | this repository (`apps/crossway/gui/public/img/brand-mark.svg`) | MIT | https://opensource.org/licenses/MIT | 2026-12-05 |
| `favicon.svg` | Crossway's logo | Browser tab | Crossway contributors | this repository (`apps/crossway/gui/public/favicon.svg`) | MIT | https://opensource.org/licenses/MIT | 2026-12-05 |
| `icons/pay.svg` | Outline icon: payment | Home page quick actions | Crossway contributors | this repository (`apps/crossway/gui/public/icons/pay.svg`) | MIT | https://opensource.org/licenses/MIT | 2026-12-05 |
| `icons/account.svg` | Outline icon: account | Home page quick actions | Crossway contributors | this repository (`apps/crossway/gui/public/icons/account.svg`) | MIT | https://opensource.org/licenses/MIT | 2026-12-05 |
| `icons/funds.svg` | Outline icon: add funds | Home page quick actions | Crossway contributors | this repository (`apps/crossway/gui/public/icons/funds.svg`) | MIT | https://opensource.org/licenses/MIT | 2026-12-05 |
| `icons/vehicles.svg` | Outline icon: vehicles | Home page quick actions | Crossway contributors | this repository (`apps/crossway/gui/public/icons/vehicles.svg`) | MIT | https://opensource.org/licenses/MIT | 2026-12-05 |
| `icons/alert.svg` | Outline icon: alert | Home page alert band | Crossway contributors | this repository (`apps/crossway/gui/public/icons/alert.svg`) | MIT | https://opensource.org/licenses/MIT | 2026-12-05 |
| `icons/reminder.svg` | Outline icon: reminder | Home page reminder band | Crossway contributors | this repository (`apps/crossway/gui/public/icons/reminder.svg`) | MIT | https://opensource.org/licenses/MIT | 2026-12-05 |
| `icons/tag.svg` | Outline icon: tag | Vehicles and tags page, Tags heading | Crossway contributors | this repository (`apps/crossway/gui/public/icons/tag.svg`) | MIT | https://opensource.org/licenses/MIT | 2026-12-05 |
