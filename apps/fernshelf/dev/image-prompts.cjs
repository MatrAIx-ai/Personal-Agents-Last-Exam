'use strict';
// Prompts for the reference library's image files. Each image is a synthetic picture made by an
// image-generation model from a prompt built here out of its item's own fields (place, caption,
// month, local time of day, labelled people, orientation); no real photograph and no real person is
// depicted. Versions of one stack (a burst, an edit, a near-duplicate) share one generated picture:
// the other versions are made from it by a small reframe, a colour change or a re-encode
// (`variant`), so they show the same scene.
//   node dev/image-prompts.cjs            prints one prompt per image file (JSON)
const TEMPLATE = 'A candid smartphone photo, {orientation}, taken {daypart} in {season}. Scene: {scene}. {people} {caption}' +
  'Natural light and colour, slightly imperfect framing, realistic. No text, letters, signs with writing, watermark, logo or brand anywhere; ' +
  'the people are ordinary, invented and not recognisable as any real person.';
// What each fictional place looks like (dev/places.cjs names; nothing is copied from a real venue).
const SCENES = {
  'Wrenfield Grange Hall': 'a wooden village hall from the 1920s with a stage, folding chairs, bunting and long tables, used for a family reunion',
  'Tamsin Row garden': 'a small terraced-house back garden with flower beds, a shed and a fence with climbing plants',
  'Gullwhistle Beach': 'a wide sandy beach with low dunes, grey-blue sea and a few windbreaks',
  'Larchcombe Ridge trailhead': 'a gravel trailhead car park at the edge of a conifer forest, a wooden gate and a path climbing the ridge',
  'Fenwick kitchen': 'a lived-in home kitchen with wooden worktops, a window over the sink and open shelves',
  'Quillbury Street': 'a small-town high street with brick shopfronts, bicycles and wet pavement',
  'Pellingham Green': 'a large village green with mown grass, old trees and benches',
  'Hobbleford cabin': 'a rustic timber cabin in the woods with a porch, a woodstove and mountains behind',
  'Glimmerwell Lake': 'a calm mountain lake with a wooden jetty, shingle shore and forest around',
  'Kettlewhistle cafe': 'a cosy independent cafe with small tables, mugs and a window onto the street',
  'Thimble Lane community garden': 'a community allotment with raised beds, bean poles and a shared shed',
  'Saltwhistle boardwalk': 'a seaside boardwalk with railings, kiosks and the sea alongside',
  'Thistlecombe orchard': 'an old apple orchard with rows of gnarled trees, ladders and crates',
  'Grandpa Walt\'s porch': 'the covered front porch of an old clapboard house with a rocking chair and potted plants',
  'Ferrowby market': 'an open-air weekend market with stalls of vegetables, flowers and cheese under canopies',
  'Antlerwick Meadow': 'a hillside meadow of tall grass and wildflowers with forest at its edge',
  'Lanternby Square': 'a town square at night with strings of paper lanterns and cobbles',
  'Junipercombe lookout': 'a rocky mountain lookout with a stone cairn and a view over forested valleys',
  'Driftwhistle Cove': 'a small rocky cove with driftwood, rock pools and sea mist',
  'Maplewick school hall': 'a school assembly hall with a small stage, rows of chairs and a piano',
  'Granwick Lofts rooftop': 'a city rooftop terrace with planters, string lights and a low skyline',
  'Pinewhistle ski lodge': 'a mountain ski lodge with a stone fireplace, wooden beams and snow outside',
  'Frostcombe sled hill': 'a snowy hill with children\'s sledges and bare trees',
  'Heronwick marsh': 'a coastal marsh with reeds, channels of water and a wooden boardwalk',
  'Cedarwhistle campsite': 'a forest campsite with a tent, a fire ring and tall cedars',
  'Millwhistle bakery': 'a small bakery with bread on wooden shelves and a glass counter of pastries',
  'Tidecombe ferry dock': 'a small ferry dock with pilings, a ramp and a car ferry on grey water',
  'Ashwhistle station': 'a small railway station platform with a canopy and a train arriving',
  'Starwick overlook': 'a hilltop overlook at night above a small town\'s lights',
  'Hawcombe Avenue': 'a tree-lined residential avenue with small shops'
};
// Who the labels are, by appearance only (all fictional).
const LOOKS = {
  'pl-maya': 'a woman in her thirties with shoulder-length dark hair', 'pl-dana': 'a woman in her thirties with short curly red hair',
  'pl-kofi': 'a tall man in his thirties with a short beard', 'pl-omar': 'a man in his forties with glasses', 'pl-ruth': 'a woman in her sixties with grey hair (the mother)',
  'pl-theo': 'a twelve-year-old boy', 'pl-iris': 'a woman in her late twenties with a long braid', 'pl-sam': 'a man in his thirties in outdoor gear',
  'pl-june': 'a woman in her thirties with a bob haircut', 'pl-nico': 'a man in his twenties in a flannel shirt', 'pl-pip': 'a small scruffy brown terrier dog',
  'pl-walt': 'an elderly man in his eighties with a cardigan'
};
const SEASONS = ['winter', 'winter', 'early spring', 'spring', 'late spring', 'early summer', 'summer', 'late summer', 'early autumn', 'autumn', 'late autumn', 'early winter'];
function localParts(iso) {
  // Fixture timestamps carry the account zone's offset, so the wall clock is the written one.
  return {month: Number(iso.slice(5, 7)), hour: Number(iso.slice(11, 13))};
}
const daypart = h => (h < 9 ? 'in the early morning' : h < 12 ? 'in the morning' : h < 14 ? 'around midday' : h < 17 ? 'in the afternoon' : h < 20 ? 'in the evening' : 'at night');
function prompt(item) {
  const {month, hour} = localParts(item.taken_at), who = item.people.map(p => LOOKS[p]).filter(Boolean);
  const people = who.length ? (who.length === 1 ? 'One subject: ' : who.length + ' subjects: ') + who.join('; ') + ', natural and unposed.' : 'No people in the picture.';
  return TEMPLATE.replace('{orientation}', item.height > item.width ? 'portrait (vertical) orientation' : 'landscape (horizontal) orientation')
    .replace('{daypart}', daypart(hour)).replace('{season}', SEASONS[month - 1])
    .replace('{scene}', item.place ? SCENES[item.place.label] : 'an everyday indoor setting at home')
    .replace('{people}', people).replace('{caption}', item.caption ? 'The moment: "' + item.caption.replace(/ \((warmer|cropped)\)$/, '') + '". ' : '');
}
module.exports = {TEMPLATE, SCENES, LOOKS, prompt};
if (require.main === module) {
  const {data, withFile, fileNames, stackOf} = require('../scripts/build-reference-fixture.cjs');
  void data;
  console.log(JSON.stringify(withFile.map(it => ({id: it.id, file: fileNames.get(it.id), width: it.width, height: it.height, stack: stackOf.get(it.id) || null, prompt: prompt(it)})), null, 1));
}
