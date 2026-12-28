'use strict';
// The applicant photos: 25 CC0 portraits from Wikimedia Commons, two crops of
// each, listed with their source, author and licence in assets/portraits/sources.json.
// Each applicant has one fixed person, so a seed regenerates byte for byte.
const fs = require('node:fs');
const path = require('node:path');
const dir = path.resolve(__dirname, '../assets/portraits');
const SOURCES = JSON.parse(fs.readFileSync(path.join(dir, 'sources.json'), 'utf8'));

// Matched only by the gender the applicant's story uses; no other trait is inferred from a name.
const ASSIGN = {
  fixture:'portrait-04', abernathy:'portrait-01', castillo:'portrait-02', eklund:'portrait-03', galvez:'portrait-05', iwasaki:'portrait-06',
  kessler:'portrait-07', lindgren:'portrait-08', moreau:'portrait-09', okonkwo:'portrait-10', quintero:'portrait-11', szabo:'portrait-12',
  underhill:'portrait-13', whitcombe:'portrait-14', zielinski:'portrait-15', dunmore:'portrait-16', farrow:'portrait-17', halvorsen:'portrait-18',
  jankowski:'portrait-19', nakamura:'portrait-20', petrakis:'portrait-21', rasmussen:'portrait-22', thibodeaux:'portrait-23', valdivia:'portrait-24',
  yarbrough:'portrait-25'
};
function photo(file) {
  const source = SOURCES.portraits.find(p => p.file === file);
  if (!source) throw Error('Unknown portrait ' + file);
  return {bytes:fs.readFileSync(path.join(dir, file)), width:source.width, height:source.height, source};
}
// The applicant's first photo, or with second true the closer crop of the same person.
function forApplicant(key, second = false) {
  if (!ASSIGN[key]) throw Error('No portrait is assigned to ' + key);
  return photo(ASSIGN[key] + (second ? 'b' : '') + '.jpg');
}
module.exports = {SOURCES, ASSIGN, photo, forApplicant};
