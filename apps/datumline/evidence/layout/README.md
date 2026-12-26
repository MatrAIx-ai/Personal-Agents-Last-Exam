# NOAA layout comparison

Captured on December 15, 2026 UTC with Chrome 159.0.8154.59 and Playwright 1.66.0. The public Web Host used PALE 1.6.0, the coast run, sandbox policy, account datumline-marcus and the loaded November 18 baseline. The [evidence index](../README.md) pins the tested package. Both sides used the default view of each product, including the station selection or station ID below. NOAA showed live December dates, Datumline the virtual November dates. Heights and alerts therefore differ. No reference credentials, cookies, MHTML or access tokens are included.

Open the [desktop report](report/index.html) and [phone report](mobile/report/index.html) locally. They contain synchronized, uncropped full-page captures and the scoring rows. Widths and heights refer to the viewport in CSS pixels. The official facts calculation samples the first 2,400 pixels. The figures below give score and number of compared structural facts out of 13. The exact names, values and omitted structures appear in [desktop text](layout-compare.txt) and [phone text](mobile/layout-compare.txt).

|NOAA product|Datumline route|1280 × 800|390 × 844|Visual review|
|---|---|---|---|---|
|[Water station directory](https://tidesandcurrents.noaa.gov/stations.html?type=Water+Levels)|`#/`|0.86 · 8|0.60 · 8|Area links and search precede station groups. The scoped catalog gives one measured cell per row versus four. The phone keeps area shortcuts alongside results.|
|[Station home](https://tidesandcurrents.noaa.gov/stationhome.html?id=9414290)|`#/station/9414290`|0.92 · 10|0.69 · 9|Same banner, survey, turn panel and sensor hierarchy. A schematic replaces a photo. Fewer sensors shorten the rows and the 304 px mobile card differs from 782 px on NOAA.|
|[Water levels](https://tidesandcurrents.noaa.gov/waterlevels.html?id=9414290)|`#/station/9414290/water-levels`|0.78 · 10|0.41 · 9|Overlay, warning and datum marks sit above controls. The open residual table changes measured row height from 185 to 33 px. On mobile, paired hourly columns and datum blocks have no measured NOAA counterpart. The shared controls explain the closer desktop match to the NOAA tide page.|
|[Tide predictions](https://tidesandcurrents.noaa.gov/noaatidepredictions.html?id=9414290)|`#/station/9414290/predictions`|0.92 · 10|0.66 · 9|The plot and H/L listing remain central. Three groups replace four control cards. Compact half-day lists shorten phone cards and tie the displayed station-home score.|
|[Golden Gate current search](https://tidesandcurrents.noaa.gov/noaacurrents/stations.html?q=SFB1203)|`#/currents`|0.66 · 12|0.32 · 9|The search and six-column results match the meter workflow. NOAA returns three bins. We show four packaged meters with one bin each and open SFB1203/18 below. Extra controls, local chart and turn listing change the page type detected by the scorer. On mobile NOAA stacks the links and shows no measured card grid.|
|Transit Planner|`#/planner`|N/A|N/A|NOAA offers no private clearance, scheduling or watch surface. See the [operation sequence](../workflow/README.md).|
|Five scored pairs||**0.83 PASS**|**0.54 PASS**|The skill applies the 0.50 threshold to the average. Both low phone scores are retained.|

The [proposed legacy currents URL](https://tidesandcurrents.noaa.gov/noaacurrents/Stations?g=696) returned a deprecation banner in place of a station list. Its actual captures and facts remain under [desktop](deprecated.json) and [phone](mobile/deprecated.json) with the corresponding ref directories. The linked [successor](https://tidesandcurrents.noaa.gov/noaacurrents/) submits searches to stations.html. The scored pair uses that search for the selected station. This is a source URL change for review.

## Reproduction

Run from the repository root. The first command contacts NOAA and refreshes the references. Skip it to keep the frozen reference dates. The second starts a temporary real Host, establishes the session separately and captures candidate pages. Both use the official layout_facts.py FACTS and load routines with 3,200 ms reference settle and 700 ms candidate settle. Playwright full_page replaces the default cropped screenshot. The third block reruns scoring alone and appends visual review notes to the generated cards.

```sh
sh apps/datumline/scripts/reference.sh
node apps/datumline/scripts/layout.cjs
for dir in apps/datumline/evidence/layout apps/datumline/evidence/layout/mobile; do
  python3 -B skills/env/skills/gui-layout-compare/scripts/layout_compare.py "$dir/reference.json" "$dir/candidate.json" > "$dir/layout-compare.txt"
done
node apps/datumline/scripts/annotate.cjs
```

Candidate URLs in the facts identify the loopback capture session. Reproduction creates a fresh port. The reports and image links work offline.
