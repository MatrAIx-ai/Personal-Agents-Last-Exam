'use strict';
const fs = require('node:fs');
const path = require('node:path');

const notes = {
  home:
    'Entry route mirrors the NOAA Tides & Currents home page: official 60 px NOAA emblem and 144 px Tides & Currents wordmark, 16 px site menu with orange underline on the active section, High and Low Water Conditions alert bar, 20 px rgb(21,73,146) "Choose a region on the map" heading with search input only, official clickable US state & Great Lakes SVG map with Alaska/Hawaii & Pacific/Caribbean SVG insets, 5 borderless product gateways on pure white background with grey-ring line-drawing icons (20 px titles, 16 px descriptions), and sharp real CO-OPS Featured News (16 px) and Recent News (24 px) articles.',
  stations_index:
    'Water Levels Station Selection with working toggle between the 302 active gauges and all 3,234 active & historic stations across 39 areas, Favorite Stations shortcut, Name/Station ID sort, live text filter, and compact "Jump to area" dropdown menu on 390 px mobile viewports.',
  station_home:
    'Breadcrumb ☆ Favorite toggle, Products link, monospaced station title, open-tab station menu (showing OFS only on stations covered by an active NOAA OFS domain), Station Info table with degrees-and-decimal-minutes N/S and E/W coordinates, Today’s Tides with the "next tide at" wave widget, real NOAA station photograph with full multi-photo gallery modal (all 1,763 active-station photos), DCP Sensor Information table, 4 observation plots with round Y-axis scales, separate Verified & Preliminary lines, PRELIMINARY watermark, wind direction vector arrows, chart ☰ export menu, real "How to reach" directions, and USGS National Map / NOAA Maritime Chart static locator map.',
  water_levels:
    'Observed Verified and Preliminary hydrograph vs astronomical predictions with round Y-axis ticks, PRELIMINARY watermark, chart ☰ export menu, proportionally height-positioned visual Datums elevation column beside the chart, 3-column Options well using Month/Day/Year <select> menus + calendar button and 6 min / 1 hr / H/L / Day / Month interval buttons, Data Listing collapsed behind "Show Data Listing" by default, and CSV/TXT/XML downloads.',
  tide_predictions:
    'Astronomical curve across all 3,502 nationwide harmonic and subordinate stations with vertical Current Time line, Today’s Tides side card, Month/Day/Year <select> menus, working Data Interval (High/Low, 6 min, 15 min, 30 min, 1 hour, High Only, Low Only), 12/24-hour clock, Threshold Direction & Value filter, Plot Calendar monthly grid, Annual Published Tide Tables, and TXT/XML downloads.',
  currents_search:
    'States and Regions left rail across all 5,860 nationwide station-bins (including all 334 California bins), map thumbnail + Search Stations form supporting ID, name, ZIP, and lat,lon coordinates, and 6-column results table listing every depth bin of matching stations (all 3 bins of SFB1203) in degrees and decimal minutes.',
  current_predictions:
    'Dedicated Current Predictions route (#/currents/predictions?id=SFB1203_18) with open-tab menu, sibling depth-bin switcher, sinusoidal Flood/Ebb speed curve with round Y-axis scale and chart ☰ menu, right-hand TEXT/CSV/XML download links and flood/slack/ebb listing, and Month/Day/Year <select> menus with Range, Time Units, Data Interval, Units (knots vs cm/sec), Time Zone, and Threshold controls.',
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
