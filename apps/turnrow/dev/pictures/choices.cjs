'use strict';
// Which Wikimedia Commons file each picture in gui/public/img shows. Every file here was chosen by looking at the
// candidates on contact sheets (2026-12-14): the venues' own Commons categories (Olympiastadion Berlin, Waldbühne, Berlin,
// Volksoper, Vienna and their event subcategories) and each performer's Wikidata image (P18) or Commons category.
// dev/pictures/descriptions.json says what each shows, and dev/pictures/rejected.json lists the files looked at and
// refused, with the reason. dev/collect-pictures.cjs fetches and resizes them; dev/check-pictures.cjs checks the result.
//
// - show/<performer>.jpg: the event's picture (its thumbnail, the event page and the large picture at checkout), one per
//   performer or team: a photograph of the performer on stage or at an event, or of the event at its venue. Where
//   Commons has no free photograph of the performer (a series or programme name rather than an artist), a photograph of
//   the Waldbühne during a concert. A Volksoper production has no free photograph, so its picture is the house, by
//   genre (show/volksoper-<genre>.jpg): the building, its stage, its curtain or its orchestra.
// - venue/<venue>.jpg: the venue.
// - view/<venue>-<level>-<n>.jpg: views of a level of the venue; its sections show them in turn.
// - chart/<venue>.jpg: the venue's seating plan (data/real/sections.json names the same files).
// - person/silhouette.png: the account's picture in the page header, where StubHub shows the signed-in account's avatar.
//   The accounts are invented people, so every account shows the same default picture, a head-and-shoulders silhouette
//   that shows no one: Commons' own 330 px PNG rendering of the SVG file, copied unchanged (collected on 2026-12-24; the
//   collector keeps it as it is).
const {CHARTS} = require('../real-sources.cjs');

// The page's own slug (gui/src/app.js): index.json keys a show by the slug of its title.
const slug = text => String(text).normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

// The show picture of each performer (the seed's `performer`), and of each Volksoper genre (data/real/events.json facts.genre).
const SHOW = {
  'Hertha BSC': 'Berlin Olympiastadion during footballmatch hertha bsc berlin vs borussia dortmund 02 20070421.jpg',
  'Hertha BSC Frauen': 'Berlin olympic stadion hertha wolfsburg.jpg',
  'DFB-Pokalfinale': '2024 DFB Pokal Final - Opening Ceremony.jpg',
  'ISTAF Berlin': 'Berlin Olympiastadion nach Umbau.jpg',
  'NFL Berlin Game': 'Olympiastadion(Berlin)-2025-09-msu-7767-8371.jpg',
  'DFB Länderspiel GER-NED': 'Olympiastadion Berlin, 2023.jpg',
  'Lollapalooza Berlin': 'Lollapalooza Berlin 2018 10.jpg',
  'U2': 'U2 on Joshua Tree Tour 2017 Brussels 8-1-17.jpg',
  'Backstreet Boys': 'BSB Stockholm08.jpg',
  'Herbert Grönemeyer': '2007 berlin herbert groenemeyer.jpg',
  'Roland Kaiser': 'Roland Kaiser in der Waldbühne 2020 Sep 04, 2020 07-53-50 PM.jpeg',
  'Dieter Thomas Kuhn & Band': 'Dieter Thomas Kuhn - picture by Simone van den Boom.jpg',
  'Ludovico Einaudi': 'Ludovico Einaudi in Tehran 12 (cropped)2.jpg',
  'Slipknot': 'Slipknot at Roskilde Festival 2013.jpg',
  'Neil Young & The Chrome Hearts': 'Neil Young Stavernfestivalen 2016 (220929).jpg',
  'Burna Boy': 'Untold 2024 -Burna Boy (53926047977) (cropped).jpg',
  'Sido': 'Sido FFM11 001.jpg',
  'Robbie Williams': 'Robbie Williams, Roundhouse, London (Apple Music Festival) (29312031654).jpg',
  'Iron Maiden': 'Iron Maiden Irvine 2008.jpg',
  'West-Eastern Divan Orchestra': 'SalzburgGrFestspielhaus WEDO 2013 01.jpg',
  'Scooter': 'Scooterband2008-6.jpeg',
  'Mario Barth': '2234Mario Barth 2.JPG',
  'Zach Bryan': 'Zach Bryan Encore "With Heaven on Top Tour, 2026".jpg',
  'Nick Cave & The Bad Seeds': 'Nick Cave & The Bad Seeds @ Coliseu do Porto.jpg',
  'Mumford & Sons': 'Mumford & Sons, performing at Aviemore, Scotland 2015.jpg',
  'Pet Shop Boys': 'Pet Shop Boys live i Tivoli.JPG',
  'Sebastian Fitzek': '25-03-2017-Sebastian Fitzek Leipzig book fair 2017-JonasR 02.jpg',
  'Sarah Connor': 'Nolting SARAH CONNOR GWO-(15 of 47).jpg',
  'Gianna Nannini': '2024 Gianna Nannini - by 2eight - 9SC7969.jpg',
  'Andrea Bocelli': 'AndreaBocelliMar10.jpg',
  'blink-182': 'Blink-182 2025.jpg',
  'Take That': 'Take That performing in Glasgow, 2017.jpg',
  'Noah Kahan': 'Noah Kahan at Glastonbury Festival 2025 04 (cropped).jpg',
  'Santiano': 'Santiano, Köln 24.08.2018.jpg',
  'Die Fantastischen Vier': 'Fanta4-Konzert 2019 in Köln.jpg',
  'Tokio Hotel': 'Tokio Hotel Berlin 2017.jpg',
  'Maffay + Oerding': '2019 Sternstunden-Gala - Peter Maffay - by 2eight - ZSC6471 (cropped).jpg',
  'Bruce Springsteen & E Street Band': 'E Street Band 2009.jpg',
  'Linkin Park': 'Linkin Park à Düsseldorf le 26 juin 2025..jpg',
  'AC/DC': 'AC DC at London\'s Olympic Stadium.jpg',
  'Metallica': 'Metallica Live at The O2, London, England, 22 October 2017.jpg',
  'Helene Fischer': 'Helene-Fischer-Velodrom.jpg',
  'Bruno Mars': 'BrunoMars24KMagicWorldTourLive (cropped).jpg',
  'Foo Fighters': 'FoosLollBerlin190917-74 (cropped).jpg',
  'System Of A Down': 'SoaD-2013-1.jpg',
  'Die Toten Hosen': 'Sziget festival 2009 - day 2 die toten hosen 4.jpg',
  // No free photograph of the performer on Commons without a personality-rights tag: the Waldbühne during a concert.
  'Die Schlagernacht des Jahres': 'Waldbühne Berlin August 2023 Peter Fox 003.jpg',
  '25. Berliner Taschenlampenkonzert': 'Waldbühne Berlin August 2023 Peter Fox 001.jpg',
  'Das Gipfeltreffen': 'Waldbühne Berlin August 2023 Peter Fox 002.jpg',
  'Berliner Philharmoniker': 'Glockenturm-berlin-blick-auf-zelt-waldbühne.JPG',
  'Clueso': 'Waldbühne Berlin August 2023 Peter Fox 005.jpg',
};
const VOLKSOPER_GENRE = {
  operetta: 'Volksoper Wien (1).JPG',
  opera: 'Wien - Volksoper (2).JPG',
  musical: 'Buehne volksoper kernscheibe.jpg',
  ballet: 'Schnuerbodenzuege auf buehne volksoper.JPG',
  concert: 'Symphonieorchester Volksoper Wien (16976611518).jpg',
  family: 'Bim am Volksoper.jpeg',
  other: 'Volksoper Vienna.jpg',
};
const VENUE = {
  'venue-olympiastadion-berlin': 'Olympiastadion Berlin 2015.jpg',
  'venue-waldbuehne-berlin': 'Waldbühne Berlin 2024.jpg',
  'venue-volksoper-wien': 'Wien - Volksoper.JPG',
};
// The views of each level, in the order its sections take them.
const VIEW = {
  'venue-olympiastadion-berlin': {
    Unterring: ['Olympiastadion, Berlin (LRM 20240812 125600).jpg', 'Estadio Olímpico de Berlín en agosto de 2024 - BugWarp (76).jpg', 'Estadio Olímpico de Berlín en agosto de 2024 - BugWarp (19).jpg'],
    Oberring: ['Estadio Olímpico de Berlín en agosto de 2024 - BugWarp (73).jpg', 'Olympiastadion in Berlin (52064099211).jpg', 'Estadio Olímpico de Berlín en agosto de 2024 - BugWarp (31).jpg'],
  },
  'venue-waldbuehne-berlin': {
    'Inner ring': ['Waldbuehne Berlin 2007 001.jpg'],
    'Middle ring': ['Waldbühne - panoramio (5).jpg'],
    'Outer ring': ['Waldbühne - panoramio (6).jpg'],
  },
  'venue-volksoper-wien': {
    Parkett: ['Wien Volksoper Curtain.jpg'],
    Logen: ['Beleuchtung und orchestergraben volksoper.JPG'],
    Balkon: ['Eisener vorhang volksoper.jpg'],
    Galerie: ['Fera kurteno.JPG'],
  },
};
// Authors as they are credited, where Commons' Artist field adds an address, an upload note or a request.
const AUTHORS = {
  'AndreaBocelliMar10.jpg': 'Angela George',
  'Berlin Olympiastadion during footballmatch hertha bsc berlin vs borussia dortmund 02 20070421.jpg': 'Sir James',
  'Lollapalooza Berlin 2018 10.jpg': 'C.Suthorn',
  'Olympiastadion Berlin 2015.jpg': 'Thomas Wolf, www.foto-tw.de',
  'Wien Volksoper Curtain.jpg': 'Andreas Praefcke',
};

// Files chosen after the first collection (2026-12-14), with the day they were collected.
const COLLECTED_ON = {'Sziget festival 2009 - day 2 die toten hosen 4.jpg': '2026-12-15'};

// Where an upright picture's subject is not near its top: how far down the crop starts, as a share of the height that
// does not fit (0 keeps the top, 0.5 the centre). Others keep their upper part (a portrait's face).
const CROP = {'25-03-2017-Sebastian Fitzek Leipzig book fair 2017-JonasR 02.jpg': 0.42};

const performerKey = show => show.venue_id === 'venue-volksoper-wien' ? null : show.performer;
// The picture of a show: its performer's, or for a Volksoper production its genre's (genre from data/real/events.json).
function showFile(show, genre) {
  if (show.venue_id === 'venue-volksoper-wien') return 'show/volksoper-' + genre + '.jpg';
  return 'show/' + slug(show.performer) + '.jpg';
}
function showChoice(show, genre) {
  return show.venue_id === 'venue-volksoper-wien' ? VOLKSOPER_GENRE[genre] : SHOW[performerKey(show)];
}
const levelsOf = venue => [...new Set(venue.sections.map(s => s.level))];
const viewFile = (venueId, level, n) => 'view/' + venueId + '-' + slug(level) + '-' + n + '.jpg';
// A level's sections take its views in turn, so neighbouring sections show different pictures and a section shows the
// same one on every show of its venue.
function viewFor(venue, section) {
  const same = venue.sections.filter(s => s.level === section.level), i = same.findIndex(s => s.section_id === section.section_id);
  return viewFile(venue.venue_id, section.level, i % VIEW[venue.venue_id][section.level].length + 1);
}
const chartFile = venueId => 'chart/' + venueId + '.jpg';
const chartChoice = venueId => CHARTS[venueId].file.replace(/^File:/, '');
// The account picture of every account.
const PERSON = {file: 'person/silhouette.png', title: 'Twemoji 1f464.svg'};

module.exports = {slug, SHOW, VOLKSOPER_GENRE, VENUE, VIEW, AUTHORS, CROP, showFile, showChoice, levelsOf, viewFile, viewFor, chartFile, chartChoice, COLLECTED_ON, PERSON};
