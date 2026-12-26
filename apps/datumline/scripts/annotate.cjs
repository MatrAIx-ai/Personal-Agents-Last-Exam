const fs = require('node:fs'),
  path = require('node:path');
const notes = {
  stations_index:
    'The state jump list, sort controls and filter precede blue station links. The regional archive has seven water stations, so desktop rows usually contain one entry instead of four. The phone layout keeps area shortcuts beside the results, narrowing the station cards.',
  station_home:
    'Station banner, survey table, tide summary and sensor rows occupy the same tiers. A local turning-point diagram replaces the pier photograph and limits picture area. The shorter sensor inventory and summary reduce phone card height.',
  water_levels:
    'The blue and red curves, warning strip, vertical reference marks and date controls precede the data. The residual table opens immediately, which changes row height and makes the page resemble the tide table. On phones extra datum blocks and paired hourly columns are measured only on Datumline.',
  tide_predictions:
    'A harmonic plot, turn summary and five-column time table follow the station tabs. Three compact control groups replace the wider controls. The phone view puts two half-days alongside each other, reducing card height.',
  currents_list:
    'The updated NOAA search returns three depths at Golden Gate. Datumline includes one selected bin per meter, plus the selected meter’s turns below the six-column station table. The extra control cards and two-column phone layout account for the low phone score. NOAA stacks navigation before the results.',
};
for (const viewport of ['', 'mobile']) {
  const file = path.join(__dirname, '../evidence/layout', viewport, 'report/index.html');
  let html = fs.readFileSync(file, 'utf8');
  for (const [name, text] of Object.entries(notes)) {
    const title = '<h3>' + name + '</h3>';
    if (!html.includes(title)) throw Error('No card for ' + name);
    if (!html.includes(text)) html = html.replace(title, title + '<p>' + text + '</p>');
  }
  fs.writeFileSync(file, html);
}
