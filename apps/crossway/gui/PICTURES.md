# Pictures on the Crossway pages

Every picture the pages show was drawn for Crossway; none is a photograph, a logo or a mark of a real toll
agency. All are released with the App under its MIT license. No picture is fetched from another host.

| File (under `gui/public/`) | Where it shows | How it was made |
| --- | --- | --- |
| `img/hero-bridge.jpg` | Home page, behind the welcome text and quick actions | A suspension bridge at dusk over water, drawn as SVG by a Python script (gradient sky, cables, towers, deck lights, reflections), rendered once to a 1600x760 JPEG (quality 72) with headless Chrome. The script and its SVG stay outside the repository in `gui-raw/crossway/art/`. |
| `img/tag-windshield.svg` | Home page, "Your account at a glance" | A drawn windshield with a Crossway tag (labelled SAMPLE TAG) mounted behind the mirror. |
| `img/notice-sample.svg` | Pay notices page, "Enter Notice Number" card | A drawn sample of a mailed Crossway violation notice, marking where the notice number and plate are printed. The numbers on it are samples, not any account's. |
| `img/plate-sample.svg` | Pay notices page, "Search and Pay by License Plate" card | A drawn sample plate of the fictional "Bridge State" reading ABC 1234. |
| `img/brand-mark.svg`, `favicon.svg` | Header brand and browser tab | A drawn bridge arch on a green square: Crossway's own mark. |
| `icons/pay.svg`, `account.svg`, `funds.svg`, `vehicles.svg` | Home page quick actions | Outline icons drawn for Crossway. |
| `icons/alert.svg`, `reminder.svg` | Home page alert band and reminder band | Outline icons drawn for Crossway. |
| `icons/tag.svg` | Vehicles and tags page, Tags heading | Outline icon drawn for Crossway. |

Vehicle pictures on the vehicles page are not files: `gui/src/app.js` draws each vehicle as an SVG in the browser
(`vehiclePicture`), choosing the body style its description names (sedan, wagon or SUV, minivan, van, pickup, box
truck) and a paint colour picked by a fixed hash of its plate, so vehicles on one account rarely look alike.
