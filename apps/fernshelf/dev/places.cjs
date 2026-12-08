'use strict';
// The four invented places of fixtures/minimal.json, the small hand-written fixture the business
// tests use (it has no pictures). The reference library does not use them: its places are the real
// coarse places of its photographs (contribution/image-sources.json). Each entry: [label, scene kind,
// season, synthetic coordinates or null, captions].
const PLACES = [
  ['Wrenfield Grange Hall', 'hall', 'any', [46.88412, -123.05127], ['Coats piled on the stage', 'Folding chairs, row after row', 'Bunting over the doorway']],
  ['Tamsin Row garden', 'garden', 'growing', null, ['Mum\'s dahlias', 'Sweet peas up the fence', 'The bench by the shed', 'First tomatoes of the year', 'Watering can left out']],
  ['Gullwhistle Beach', 'beach', 'summer', [46.95207, -123.81963], ['Sandcastle before the tide', 'Gulls arguing over chips', 'Towels drying on the rocks', 'Windbreak up, still windy', 'Paddling at low tide']],
  ['Quillbury Street', 'city', 'any', [46.98175, -122.90418], ['Bikes outside the bookshop', 'Rain on the shop windows', 'Painted door on the corner', 'Street lights coming on']]];
module.exports = {PLACES};
