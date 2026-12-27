'use strict';
// Wikimedia Commons search phrases for each Ridgelog picture, best first. A file takes the first unused picture of the
// first phrase that still has one, so a narrow phrase ("Sierra Nevada waterfall") comes before a wide one ("waterfall").
// Ridgelog's trails, areas and camps are invented places, so a picture only stands in for the kind of place the record
// describes (an alpine lake, a coastal headland, an oak hill); it is not a photograph of that place. No phrase asks for
// people: the landscapes, plants and animals of the subject only.
// Wider pools, used after a trail's own phrases: named regions whose Commons categories are mostly landscape photographs.
const AREA_BIOME = {
  wilderness: ['Desolation Wilderness', 'John Muir Wilderness', 'Emigrant Wilderness', 'Hoover Wilderness', 'Eastern Sierra', 'Kings Canyon National Park', 'Yosemite high country', 'Mount Whitney',
    'Sequoia National Park', 'Lake Tahoe mountains', 'Cascade Range lake', 'Olympic Mountains', 'North Cascades', 'Rocky Mountain lake', 'Wind River Range', 'Sawtooth Mountains'],
  state_park: ['Point Reyes', 'Big Sur coast', 'Point Lobos', 'Mendocino coast', 'Oregon coast', 'Redwood National Park', 'Montana de Oro', 'Channel Islands', 'Olympic coast', 'Pacific coast beach', 'Marin Headlands', 'Sonoma coast'],
  open_space: ['Mount Diablo', 'Briones Regional Park', 'Santa Monica Mountains', 'Diablo Range', 'East Bay hills', 'Sonoma County hills', 'Henry Coe State Park', 'Pinnacles National Park', 'Carrizo Plain', 'Santa Ynez Mountains', 'Los Padres hills', 'Cuesta Ridge']
};
// trail_id -> [landscape phrases, closer-view phrases]. The landscape is the trail's main picture, the view a second one.
const TRAILS = {
  'trail-larkspur-lakes-loop': [['alpine lake mountain pass', 'Sierra Nevada lake'], ['alpine creek meadow', 'mountain creek']],
  'trail-cutoff': [['mountain trail ridge', 'granite ridge'], ['subalpine pine', 'whitebark pine']],
  'trail-granite-basin': [['granite basin', 'granite cirque'], ['granite boulders creek', 'mountain stream granite']],
  'trail-copper-lakes': [['two alpine lakes', 'tarn mountain'], ['mountain lake shore', 'lake reflection peaks']],
  'trail-hollis-falls': [['waterfall forest', 'cascade waterfall'], ['plunge pool waterfall', 'waterfall rocks']],
  'trail-tamarack-bluff-loop': [['coastal bluff pine', 'Monterey pine coast'], ['cypress trees coast', 'bluff ocean view']],
  'trail-oak-ridge-loop': [['blue oak savanna hills', 'valley oak grassland', 'oak covered hills California'], ['blue oak woodland', 'oak grassland spring wildflowers']],
  'trail-mill-creek-falls': [['mountain waterfall creek', 'creek falls granite'], ['mill creek', 'creek cascade']],
  'trail-north-fork-lake': [['alpine lake forest', 'mountain lake pines'], ['lake shore granite boulders', 'lake outlet stream mountains', 'mountain lake wildflowers']],
  'trail-marten-meadow': [['mountain meadow wildflowers', 'subalpine meadow'], ['meadow creek', 'meadow stream grass']],
  'trail-ashby-lakes': [['alpine lakes basin', 'chain of lakes mountains'], ['lake granite shore', 'small alpine lake']],
  'trail-ashby-lakes-loop': [['lake basin peaks', 'high lake peaks', 'alpine lake basin'], ['tarn shore', 'alpine meadow lake', 'subalpine lake shore']],
  'trail-ashby-divide': [['mountain divide ridge', 'alpine crest'], ['alpine pass talus', 'pass snowfield']],
  'trail-calder-peak': [['mountain summit', 'peak above treeline', 'granite summit'], ['alpine summit ridge', 'summit cairn', 'alpine rocks sky']],
  'trail-whitebark-lake': [['whitebark pine lake', 'lake whitebark'], ['lake granite slabs', 'mountain lake clear water']],
  'trail-hollis-rim-loop': [['canyon rim', 'rim overlook canyon'], ['cliff edge pines', 'canyon wall juniper', 'canyon overlook sunset']],
  'trail-hollis-creek': [['forest creek', 'creek ferns'], ['creek stones water', 'shaded stream']],
  'trail-granite-copper-loop': [['granite domes', 'granite lake peaks'], ['granite slabs lake', 'copper lake']],
  'trail-cascade-lake': [['cascade lake mountains', 'lake cascades'], ['inlet creek cascade', 'lake waterfall inlet']],
  'trail-bristlecone-point': [['bristlecone pine', 'ancient pine mountain'], ['bristlecone forest', 'twisted pine ridge']],
  'trail-pine-flat-loop': [['ponderosa pine forest', 'pine forest sunlight', 'Jeffrey pine forest'], ['sunlit pine forest', 'pine forest trail', 'sugar pine trees']],
  'trail-sawmill-falls': [['waterfall mossy', 'falls forest creek'], ['waterfall pool', 'cascades creek']],
  'trail-ridgeview-lookout': [['view from mountain ridge', 'ridgeline sunrise mountains', 'mountain ridge layers haze'], ['mountain overlook sunset', 'valley view from summit', 'ridges fog layers']],
  'trail-headland': [['headland ocean', 'sea headland'], ['headland grass sea', 'coastal grass cliff']],
  'trail-coast-traverse': [['coast cliffs', 'coastline California'], ['coastal stream beach', 'sea cliffs waves']],
  'trail-sea-arch': [['sea arch', 'natural arch ocean'], ['seals on rocks', 'harbor seals beach']],
  'trail-kelp-point': [['kelp beach', 'kelp ocean'], ['tide pools', 'rocky shore tide pool']],
  'trail-sword-fern': [['sword fern forest', 'fern gulch'], ['redwood ferns', 'forest stream ferns']],
  'trail-spruce-camp-loop': [['spruce forest', 'Sitka spruce forest'], ['forest campsite clearing', 'forest clearing spruce']],
  'trail-tamarack-ridge': [['coastal ridge', 'ridge ocean fog'], ['coastal pine forest', 'coastal scrub ridge', 'fog over coastal hills']],
  'trail-elk-meadow-loop': [['tule elk', 'elk meadow'], ['elk grazing meadow', 'meadow pond']],
  'trail-whale-overlook': [['whale spout ocean', 'gray whale'], ['ocean overlook', 'sea overlook cliffs']],
  'trail-north-beach': [['sandy beach dunes', 'north beach dunes'], ['beach driftwood', 'beach surf sunset']],
  'trail-quarry-loop': [['quarry lake', 'old quarry pond'], ['quarry rock face', 'quarry cliffs water']],
  'trail-hawk-hill': [['red-tailed hawk', 'hawk grassland'], ['grassy hill oaks', 'hilltop grass']],
  'trail-brannock-peak': [['rocky peak grassland', 'mountain peak oak'], ['peak summit view hills', 'summit boulders']],
  'trail-deer-flat-loop': [['black-tailed deer buck', 'mule deer meadow'], ['oak savanna spring meadow', 'California poppies oak', 'grassland wildflowers oak']],
  'trail-madrone': [['madrone tree', 'arbutus menziesii'], ['madrone bark', 'madrone forest']],
  'trail-creekside': [['creek oaks', 'creek willow'], ['creek riffle', 'shallow creek stones']],
  'trail-hollow-traverse': [['hollow oak canyon', 'oak canyon'], ['spring seep hillside', 'canyon creek']],
  'trail-oak-knoll': [['oak knoll', 'oak hill grass'], ['coast live oak', 'oak leaves acorns']],
  'trail-ridge-deer': [['oak woodland ridge California', 'grassy ridge oaks fog', 'chaparral ridge'], ['mule deer', 'black-tailed deer fawn', 'oak woodland deer']]
};
const PLACES = {
  'area-larkspur-wilderness': ['Sierra Nevada wilderness', 'alpine wilderness lake', 'granite wilderness'],
  'area-tamarack-point': ['California state park coast', 'coastal state park', 'coast headland park'],
  'area-oak-hollow': ['oak woodland open space', 'California oak hills grassland', 'oak hills'],
  'zone-larkspur-lakes': ['alpine lakes camp', 'lake basin granite', 'subalpine lake'],
  'zone-granite-basin': ['granite slabs meadow', 'granite cirque', 'granite basin Sierra'],
  'zone-copper-lakes': ['mountain lake campsite area', 'lake shore pines', 'lake rust rocks'],
  'zone-ashby-lakes': ['alpine tarn', 'lake mountains reflection', 'high country lake'],
  'zone-marten-meadow': ['mountain meadow forest', 'meadow pine edge', 'wet meadow']
};
function landscapePhrases(trail, kind) { return [...(TRAILS[trail]?.[0] || []), ...AREA_BIOME[kind]]; }
function viewPhrases(trail, kind) { return [...(TRAILS[trail]?.[1] || []), ...AREA_BIOME[kind].slice().reverse()]; }
function placePhrases(id, kind) { return [...(PLACES[id] || []), ...(AREA_BIOME[kind] || AREA_BIOME.wilderness)]; }
module.exports = {landscapePhrases, viewPhrases, placePhrases, TRAILS, PLACES, AREA_BIOME};
