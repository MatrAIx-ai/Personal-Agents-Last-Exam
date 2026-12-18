'use strict';
// The 30 fictional places of the reference fixture (fixtures/minimal.json uses four of them). Each
// entry: [label, scene kind, season, coordinates, captions].
// - The names are invented: no real street, venue, park or landmark.
// - season: when the library's procedural outings go there (`any`, `winter` Dec-Mar, `summer`
//   May-Sep, `growing` Apr-Oct).
// - coordinates: synthetic positions inside one rural area, as a phone would tag a photo; they are
//   not geocoded from any real venue. Home-like places carry none (`null`), as when location
//   tagging is off.
// - captions: what the account holder writes under photos taken there; no caption is used at two
//   places, and captions that name someone are used only when that person is labelled.
const PLACES = [
  ['Wrenfield Grange Hall', 'hall', 'any', [46.88412, -123.05127], ['Coats piled on the stage', 'Folding chairs, row after row', 'Bunting over the doorway']],
  ['Tamsin Row garden', 'garden', 'growing', null, ['Mum\'s dahlias', 'Sweet peas up the fence', 'The bench by the shed', 'First tomatoes of the year', 'Watering can left out']],
  ['Gullwhistle Beach', 'beach', 'summer', [46.95207, -123.81963], ['Sandcastle before the tide', 'Gulls arguing over chips', 'Towels drying on the rocks', 'Windbreak up, still windy', 'Paddling at low tide']],
  ['Larchcombe Ridge trailhead', 'mountain', 'any', [46.70533, -122.61842], ['Muddy boots at the car', 'Map check at the gate', 'Mist over the first switchback', 'The trail sign everyone poses by']],
  ['Fenwick kitchen', 'kitchen', 'any', null, ['Bread proving on the windowsill', 'Soup for the week', 'Pancake Sunday', 'New shelves, finally up', 'Too many tomatoes']],
  ['Quillbury Street', 'city', 'any', [46.98175, -122.90418], ['Bikes outside the bookshop', 'Rain on the shop windows', 'Painted door on the corner', 'Street lights coming on']],
  ['Pellingham Green', 'garden', 'growing', [46.97302, -122.93066], ['Kite day on the green', 'Picnic blanket in the shade', 'Cricket match nobody understood', 'Dandelion clocks']],
  ['Hobbleford cabin', 'mountain', 'any', [46.79231, -122.34489], ['Woodstove going', 'Porch coffee', 'Cards by the lamp', 'Boots lined up by the door']],
  ['Glimmerwell Lake', 'mountain', 'summer', [46.80655, -122.31702], ['Still water at seven', 'Jetty jumping', 'Canoe pulled up on the shingle', 'Lake swim before breakfast']],
  ['Kettlewhistle cafe', 'kitchen', 'any', [46.98741, -122.89863], ['Flat white and a crossword', 'Window seat again', 'The good cinnamon buns']],
  ['Thimble Lane community garden', 'garden', 'growing', [46.96588, -122.88214], ['Seed swap table', 'Raised beds after the rain', 'Bean poles going up', 'Sharing out the courgettes']],
  ['Saltwhistle boardwalk', 'beach', 'summer', [46.91033, -123.77416], ['Ice cream on the boardwalk', 'Arcade lights at dusk', 'Fishing lines off the end']],
  ['Thistlecombe orchard', 'garden', 'growing', [46.74812, -122.98571], ['Apple picking ladders', 'Blossom on the old trees', 'Crates of windfalls', 'Cider press day']],
  ['Grandpa Walt\'s porch', 'hall', 'any', null, ['Grandpa Walt\'s chair', 'Tea on the porch step', 'His crossword, half done']],
  ['Ferrowby market', 'city', 'any', [46.99902, -122.87744], ['Sunday market haul', 'Flower stall buckets', 'Cheese stall queue', 'Honey from the hill farm']],
  ['Antlerwick Meadow', 'mountain', 'growing', [46.67208, -122.55316], ['Wildflowers to the knees', 'Long grass, low sun', 'Deer at the far edge']],
  ['Lanternby Square', 'night', 'any', [46.98466, -122.91172], ['Lanterns over the square', 'Market lights in the rain', 'Carousel at closing time']],
  ['Junipercombe lookout', 'mountain', 'any', [46.65771, -122.47839], ['View from the top cairn', 'Trail snack break', 'Clouds below the lookout']],
  ['Driftwhistle Cove', 'beach', 'summer', [46.86214, -123.85588], ['Driftwood fort', 'Rock pools at the cove', 'Fog lifting off the water', 'Shell collection on the towel']],
  ['Maplewick school hall', 'hall', 'any', [46.96127, -122.95281], ['Programme on every seat', 'Bows at the end', 'Waiting backstage']],
  ['Granwick Lofts rooftop', 'city', 'summer', [46.99183, -122.90937], ['Rooftop at golden hour', 'Fairy lights on the railing', 'Skyline after the storm']],
  ['Pinewhistle ski lodge', 'snow', 'winter', [46.75026, -121.80744], ['Boots drying by the fire', 'Hot chocolate at the lodge', 'First run of the morning']],
  ['Frostcombe sled hill', 'snow', 'winter', [46.81379, -121.91562], ['Sled race', 'Snowman with a carrot nose', 'Steep run, one more go']],
  ['Heronwick marsh', 'beach', 'any', [46.92954, -123.10617], ['Heron on one leg', 'Boardwalk through the reeds', 'Birdwatching hide']],
  ['Cedarwhistle campsite', 'mountain', 'summer', [46.72369, -122.27455], ['Tent up before dark', 'Campfire marshmallows', 'Morning frost on the tent']],
  ['Millwhistle bakery', 'kitchen', 'any', [46.98023, -122.92381], ['Sourdough still warm', 'Birthday cake order', 'Croissants in the window']],
  ['Tidecombe ferry dock', 'beach', 'any', [46.94468, -123.02249], ['Waiting for the ferry', 'Ferry wake behind us', 'Gulls on the pilings']],
  ['Ashwhistle station', 'city', 'any', [46.99415, -122.89321], ['Platform clock', 'Train pulling in', 'The long way home']],
  ['Starwick overlook', 'night', 'any', [46.69812, -122.70431], ['Stars over the overlook', 'Moonrise from the car park', 'Town lights from up here']],
  ['Hawcombe Avenue', 'city', 'any', [46.97736, -122.90052], ['Autumn leaves on the avenue', 'Gift shop window', 'Postbox on the corner']]];
// Captions about one person, used only when that person is labelled and the place suits.
const PERSON_CAPTIONS = {
  'pl-pip': {places: ['Pellingham Green', 'Larchcombe Ridge trailhead', 'Antlerwick Meadow', 'Gullwhistle Beach', 'Heronwick marsh', 'Junipercombe lookout'],
    captions: ['Pip found a stick', 'Pip after the puddles', 'Pip waiting for the ball', 'Pip asleep in the boot', 'Pip in the long grass', 'Pip chasing gulls']},
  'pl-theo': {places: ['Maplewick school hall', 'Frostcombe sled hill', 'Pellingham Green'], captions: ['Theo\'s solo', 'Theo winning the sled race', 'Theo and the kite']},
  'pl-walt': {places: ['Grandpa Walt\'s porch'], captions: ['Grandpa Walt with the paper', 'Grandpa Walt and Mum on the step']}
};
module.exports = {PLACES, PERSON_CAPTIONS};
