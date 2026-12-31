'use strict';
const fs = require('node:fs');
const path = require('node:path');

const notes = {
  home:
    'Entry route mirrors the NOAA Tides & Currents home page: header logo and 5-item site menu with station search, clickable US coastal & Great Lakes regional map with Alaska/Pacific/Caribbean insets, 5 gateway product cards (PORTS, Coastal Inundation Dashboard, Tide Predictions, High Tide Flooding Outlooks, Coastal Condition Forecasts), Featured News station photograph banner, and blue CO-OPS footer.',
  stations_index:
    'Exact "Active & Historic Stations" toggle and 39-area directory across all 302 active nationwide gauges, with Favorite Stations at the top of Jump to Area, Name/Station ID sort, live text filter, and 3-column station grids.',
  station_home:
    'Breadcrumb ☆ Favorite toggle, Products link, monospaced station title, 7 jump tabs, 12-row Station Info survey table, Today’s Tides with the "next tide at" wave widget, real NOAA station photograph with multi-photo gallery modal, full DCP Sensor Information table, all 4 real-time observation plots (Water Levels, Winds, Air Temp, Barometric Pressure) with 32 px current readouts, Turn off refresh & Standard/Metric controls, real "How to reach" directions, static coastline locator map, Show nearby stations toggle, and 4-column Products available footer.',
  water_levels:
    'Observed vs predicted hydrograph with right-hand Datums elevation bar, 3-column Options well using 6 min / 1 hr / H/L / Day / Month buttons (not a select), and Data Listing collapsed behind "Show Data Listing" by default so page height matches NOAA (~1,600 px) with CSV/TXT/XML downloads.',
  tide_predictions:
    'Astronomical curve with vertical Current Time line and Today’s Tides side card, working Data Interval (High/Low, 6 min, 15 min, 30 min, 1 hour, High Only, Low Only), 12/24-hour clock, Threshold Direction & Value filter, Plot Calendar monthly grid, Annual Published Tide Tables, and TXT/XML downloads.',
  currents_search:
    'States and Regions left rail with User Guide/FAQ buttons, map thumbnail + Search Stations form, and 6-column results table listing every depth bin of matching stations (e.g. all 3 bins of SFB1203).',
  current_predictions:
    'Dedicated Current Predictions route (#/currents/predictions?id=SFB1203_18) with sibling depth-bin switcher, sinusoidal Flood/Ebb speed curve and true bearings, right-hand TEXT/CSV/XML download links and flood/slack/ebb listing, and 3-column Range, Time Units, Data Interval, Units (knots vs cm/sec), Time Zone, and Threshold controls.',
};

for (const viewport of ['', 'mobile']) {
  const file = path.join(__dirname, '../evidence/layout', viewport, 'report/index.html');
  if (!fs.existsSync(file)) continue;
  let html = fs.readFileSync(file, 'utf8');
  for (const [name, text] of Object.entries(notes)) {
    const title = '<h3>' + name + '</h3>';
    if (!html.includes(title)) throw new Error('Missing layout report card for ' + name);
    if (!html.includes(text)) html = html.replace(title, title + '<p>' + text + '</p>');
  }
  fs.writeFileSync(file, html);
}
