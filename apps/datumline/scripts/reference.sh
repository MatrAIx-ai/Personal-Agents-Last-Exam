#!/bin/sh
set -eu
out=apps/datumline/evidence/layout
url=https://tidesandcurrents.noaa.gov
for size in '1280 800' '390 844'; do
 set -- $size
 python3 -B skills/env/skills/gui-layout-compare/scripts/layout_facts.py --width "$1" --height "$2" --settle-ms 3200 --shots "$out/ref" "$out/deprecated.json" "stations_index=$url/stations.html?type=Water+Levels" "station_home=$url/stationhome.html?id=9414290" "water_levels=$url/waterlevels.html?id=9414290" "tide_predictions=$url/noaatidepredictions.html?id=9414290" "currents_list=$url/noaacurrents/Stations?g=696"
 out=$out/mobile
done
python3 -B apps/datumline/scripts/capture.py
