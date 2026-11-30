'use strict';
// Hand-written outline of the evaluation catalog, added to the smoke fixture's areas, trails and permit types. Every
// name is invented. Segment distances, aspects, terrain and descriptions are written here; elevation gain and loss,
// trail distances, high points and trail gains are computed from them, so a trail's distance is always the sum of
// its segments as hiked.
const {unit, round2} = require('./util.cjs');

const LW = 'area-larkspur-wilderness', TP = 'area-tamarack-point', OH = 'area-oak-hollow';

// [junction_id, area, name, elevation_ft]
const JUNCTIONS = [
  ['jct-millcreek-falls', LW, 'Mill Creek Falls', 7980], ['jct-north-fork-meadows', LW, 'North Fork meadows', 8830],
  ['jct-north-fork-lake', LW, 'North Fork Lake', 9120], ['jct-ashby-th', LW, 'Ashby Creek Trailhead', 6820],
  ['jct-ashby-boundary', LW, 'Ashby Creek wilderness boundary', 6990], ['jct-ashby-sidestream', LW, 'Ashby side stream', 7050],
  ['jct-ashby-ford', LW, 'Ashby Creek ford, west bank', 7140], ['jct-ashby-ford-east', LW, 'Ashby Creek ford, east bank', 7150],
  ['jct-marten-camp', LW, 'Marten cow camp', 7480], ['jct-marten-meadow', LW, 'Marten Meadow junction', 7690],
  ['jct-ashby-cascades', LW, 'Ashby cascades', 7980], ['jct-lower-ashby', LW, 'Lower Ashby Lake', 8240],
  ['jct-upper-ashby', LW, 'Upper Ashby Lake', 8610], ['jct-ashby-talus', LW, 'Ashby talus field', 9230],
  ['jct-ashby-divide', LW, 'Ashby Divide', 9940], ['jct-ashby-notch', LW, 'Ashby notch', 9860],
  ['jct-ashby-saddle', LW, 'Ashby Saddle', 8920], ['jct-saddle-spring', LW, 'Ashby Saddle spring', 8360],
  ['jct-calder-th', LW, 'Calder Peak Trailhead', 8120], ['jct-lodgepole-bench', LW, 'Lodgepole Bench', 8780],
  ['jct-whitebark-flat', LW, 'Whitebark Flat', 9450], ['jct-calder-sand-flat', LW, 'Sand Flat', 10050],
  ['jct-calder-saddle', LW, 'Calder Saddle', 10560], ['jct-calder-summit', LW, 'Calder Peak', 11410],
  ['jct-whitebark-lake', LW, 'Whitebark Lake', 9320], ['jct-hollis-rim-view', LW, 'Hollis Rim viewpoint', 5850],
  ['jct-hollis-rim', LW, 'Hollis Rim', 6080], ['jct-cedar-spring', LW, 'Cedar Spring', 5720],
  ['jct-hollis-pools', LW, 'Hollis Creek pools', 5130], ['jct-hollis-meadow', LW, 'Hollis Meadow', 5050],
  ['jct-granite-benches', LW, 'Granite benches', 9050], ['jct-cascade-crossing', LW, 'Cascade Creek crossing', 8480],
  ['jct-cascade-lake', LW, 'Cascade Lake', 8650], ['jct-bristlecone-th', LW, 'Bristlecone Trailhead', 8350],
  ['jct-bristlecone-bench', LW, 'Bristlecone bench', 9020], ['jct-bristlecone-point', LW, 'Bristlecone Point', 9890],
  ['jct-pine-flat-th', LW, 'Pine Flat Trailhead', 6150], ['jct-pine-flat-spring', LW, 'Pine Flat spring', 6280],
  ['jct-pine-flat-overlook', LW, 'Pine Flat overlook', 6420], ['jct-pine-flat-canyon', LW, 'Canyon viewpoint', 6300],
  ['jct-sawmill-th', LW, 'Sawmill Trailhead', 6480], ['jct-sawmill-bridge', LW, 'Sawmill Creek bridge', 6640],
  ['jct-sawmill-meadow', LW, 'Sawmill Meadow', 6900], ['jct-sawmill-falls', LW, 'Sawmill Falls', 7210],
  ['jct-ridgeview-th', LW, 'Ridgeview Trailhead', 7050], ['jct-ridgeview-overlook', LW, 'Ridgeview overlook', 7480],
  ['jct-ridgeview-lookout', LW, 'Ridgeview Lookout', 7860],
  ['jct-north-beach-lot', TP, 'North Beach lot', 20], ['jct-gull-creek', TP, 'Gull Creek mouth', 15], ['jct-dune-end', TP, 'Dune Trail lot', 40],
  ['jct-cove-stairs', TP, 'Top of the Sea Arch stairs', 160], ['jct-sea-arch', TP, 'Sea Arch', 60], ['jct-seal-cove', TP, 'Seal Cove', 30],
  ['jct-headland', TP, 'Tamarack Headland', 520], ['jct-cormorant', TP, 'Cormorant Rocks overlook', 350], ['jct-light', TP, 'Tamarack Light', 260],
  ['jct-lighthouse-lot', TP, 'Lighthouse lot', 240], ['jct-kelp-point', TP, 'Kelp Point', 90], ['jct-kelp-point-th', TP, 'Kelp Point lot', 140],
  ['jct-sword-fern-th', TP, 'Sword Fern Gulch Trailhead', 90], ['jct-gulch-bridge', TP, 'Gulch footbridge', 210], ['jct-gulch-falls', TP, 'Gulch Falls', 430],
  ['jct-fir-switchbacks', TP, 'Fir switchbacks', 800], ['jct-ridge-top', TP, 'Tamarack Ridge', 1180], ['jct-ridge-gate', TP, 'Ridge Road gate', 1150],
  ['jct-spruce-camp', TP, 'Spruce Camp', 870], ['jct-elk-meadow', TP, 'Elk Meadow', 640], ['jct-elk-meadow-th', TP, 'Elk Meadow Trailhead', 610],
  ['jct-elk-pond', TP, 'Elk pond', 520], ['jct-whale-overlook', TP, 'Whale Overlook', 380], ['jct-prairie-bench', TP, 'Prairie bench', 560],
  ['jct-quarry-th', OH, 'Quarry Road Trailhead', 520], ['jct-quarry-pond', OH, 'Quarry Pond', 610], ['jct-quarry-rim', OH, 'Quarry Rim', 980],
  ['jct-quarry-overlook', OH, 'Quarry overlook', 760], ['jct-hawk-hill-th', OH, 'Hawk Hill Trailhead', 880], ['jct-hawk-bench', OH, 'Hawk Hill bench', 1270],
  ['jct-hawk-hill', OH, 'Hawk Hill', 1620], ['jct-brannock-th', OH, 'Brannock Trailhead', 1150], ['jct-water-tank', OH, 'Water tank', 1520],
  ['jct-brannock-saddle', OH, 'Brannock Saddle', 1940], ['jct-brannock-peak', OH, 'Brannock Peak', 2480], ['jct-oak-bench', OH, 'Live oak bench', 1610],
  ['jct-deer-flat', OH, 'Deer Flat', 1330], ['jct-coyote-spring', OH, 'Coyote Spring', 1210], ['jct-chamise-flat', OH, 'Chamise Flat', 1580],
  ['jct-madrone-gate', OH, 'Madrone Gate', 700], ['jct-madrone-bench', OH, 'Madrone bench', 880], ['jct-madrone-fork', OH, 'Madrone fork', 1050],
  ['jct-bay-grove', OH, 'Bay grove', 1280], ['jct-creek-ford', OH, 'Hollow Creek ford', 690], ['jct-oak-knoll-th', OH, 'Oak Knoll Trailhead', 760],
  ['jct-oak-knoll', OH, 'Oak Knoll', 1180],
];

// [segment_id, area, name, from, to, miles, aspect, terrain, description, extra high point above both ends (ft)]
const SEGMENTS = [
  ['seg-millcreek-falls', LW, 'Mill Creek Falls spur', 'jct-millcreek-west', 'jct-millcreek-falls', 0.9, 'NE', 'creek', 'Climbs the west bank of Mill Creek to the foot of the falls.'],
  ['seg-north-fork-meadows', LW, 'North Fork meadows', 'jct-north-fork', 'jct-north-fork-meadows', 0.9, 'NE', 'meadow', 'Wet meadows above the North Fork junction; shooting stars in early summer.'],
  ['seg-north-fork-lake', LW, 'North Fork Lake', 'jct-north-fork-meadows', 'jct-north-fork-lake', 0.7, 'N', 'granite', 'A last steep pitch over granite to the lake outlet.'],
  ['seg-ashby-boundary', LW, 'Ashby Creek Trail to the boundary', 'jct-ashby-th', 'jct-ashby-boundary', 0.9, 'E', 'forest', 'Old logging road through second-growth fir to the wilderness sign.'],
  ['seg-ashby-sidestream', LW, 'Boundary to the side stream', 'jct-ashby-boundary', 'jct-ashby-sidestream', 0.7, 'E', 'forest', 'Rolling singletrack above Ashby Creek.'],
  ['seg-ashby-ford-west', LW, 'Side stream to the Ashby Creek ford', 'jct-ashby-sidestream', 'jct-ashby-ford', 0.7, 'E', 'forest', 'Drops to the creek through tall red fir.'],
  ['seg-ashby-ford', LW, 'Ashby Creek ford', 'jct-ashby-ford', 'jct-ashby-ford-east', 0.1, 'flat', 'creek', 'An unbridged wade: thigh deep in early summer, a rock-hop by late August.'],
  ['seg-marten-lower', LW, 'Marten Meadow climb', 'jct-ashby-ford-east', 'jct-marten-camp', 1.0, 'S', 'forest', 'Switchbacks through red fir to the old cow camp.'],
  ['seg-marten-meadow', LW, 'Marten Meadow', 'jct-marten-camp', 'jct-marten-meadow', 0.8, 'S', 'meadow', 'Along the edge of the long meadow; boggy for weeks after snowmelt, aspens gold in fall.'],
  ['seg-ashby-cascades', LW, 'Marten Meadow to the cascades', 'jct-marten-meadow', 'jct-ashby-cascades', 0.8, 'SE', 'forest', 'Climbs beside a string of small cascades.'],
  ['seg-lower-ashby', LW, 'Cascades to Lower Ashby Lake', 'jct-ashby-cascades', 'jct-lower-ashby', 0.6, 'E', 'granite', 'Granite steps to the lower lake.'],
  ['seg-ashby-upper-lake', LW, 'Lower to Upper Ashby Lake', 'jct-lower-ashby', 'jct-upper-ashby', 1.1, 'E', 'granite', 'Follows the inlet stream past two ponds.'],
  ['seg-ashby-talus', LW, 'Upper Ashby Lake to the talus', 'jct-upper-ashby', 'jct-ashby-talus', 1.0, 'NW', 'talus', 'Climbs the lake\'s north-facing headwall on old switchbacks.'],
  ['seg-ashby-divide', LW, 'Talus switchbacks to Ashby Divide', 'jct-ashby-talus', 'jct-ashby-divide', 0.9, 'NW', 'talus', 'Tight switchbacks through talus; the last snow on this side melts in July.'],
  ['seg-divide-notch', LW, 'Ashby Divide crest to the notch', 'jct-ashby-divide', 'jct-ashby-notch', 1.1, 'N', 'ridge', 'Crest walking with long drops on both sides.', 40],
  ['seg-notch-larkspur', LW, 'Ashby notch to Larkspur Pass', 'jct-ashby-notch', 'jct-larkspur-pass', 1.3, 'N', 'ridge', 'Drops off the crest on the north side, then rejoins it at the pass.', 30],
  ['seg-ashby-highline', LW, 'Ashby highline', 'jct-upper-ashby', 'jct-ashby-saddle', 1.2, 'N', 'granite', 'Benches above Upper Ashby Lake to the saddle.'],
  ['seg-saddle-spring', LW, 'Ashby Saddle to the spring', 'jct-ashby-saddle', 'jct-saddle-spring', 0.9, 'NE', 'forest', 'Forested descent with views back to the divide.'],
  ['seg-spring-meadow', LW, 'Saddle spring to Marten Meadow', 'jct-saddle-spring', 'jct-marten-meadow', 1.1, 'NE', 'forest', 'Long traverse down to the head of Marten Meadow.'],
  ['seg-calder-lodgepole', LW, 'Calder Peak Trail to Lodgepole Bench', 'jct-calder-th', 'jct-lodgepole-bench', 1.4, 'S', 'forest', 'Steady switchbacks through lodgepole pine.'],
  ['seg-calder-whitebark', LW, 'Lodgepole Bench to Whitebark Flat', 'jct-lodgepole-bench', 'jct-whitebark-flat', 1.2, 'S', 'forest', 'Thinning forest to the whitebark pines on the flat.'],
  ['seg-calder-sand-flat', LW, 'Whitebark Flat to Sand Flat', 'jct-whitebark-flat', 'jct-calder-sand-flat', 1.0, 'E', 'ridge', 'Sandy switchbacks above treeline.'],
  ['seg-calder-saddle', LW, 'Sand Flat to Calder Saddle', 'jct-calder-sand-flat', 'jct-calder-saddle', 1.1, 'E', 'ridge', 'Loose decomposed granite to the saddle; windy.'],
  ['seg-calder-summit', LW, 'Calder Peak north ridge', 'jct-calder-saddle', 'jct-calder-summit', 1.5, 'N', 'talus', 'Rocky north ridge with one short scramble; snow lingers here into July.'],
  ['seg-whitebark-lake', LW, 'Whitebark Lake spur', 'jct-whitebark-flat', 'jct-whitebark-lake', 0.7, 'W', 'forest', 'Level path through whitebark pines to a small lake.'],
  ['seg-hollis-rim-view', LW, 'Hollis Rim climb', 'jct-hollis-bridge', 'jct-hollis-rim-view', 0.7, 'S', 'forest', 'Switchbacks up out of the canyon.'],
  ['seg-hollis-rim', LW, 'Hollis Rim viewpoint to the rim', 'jct-hollis-rim-view', 'jct-hollis-rim', 0.6, 'S', 'chaparral', 'Open manzanita slopes along the canyon rim.'],
  ['seg-rim-cedar', LW, 'Hollis Rim to Cedar Spring', 'jct-hollis-rim', 'jct-cedar-spring', 1.1, 'NW', 'forest', 'Shaded descent through incense cedar.'],
  ['seg-cedar-return', LW, 'Cedar Spring to the trailhead', 'jct-cedar-spring', 'jct-hollis-th', 1.0, 'W', 'forest', 'Contours back to the trailhead above Hollis Creek.'],
  ['seg-hollis-pool-run', LW, 'Hollis Creek Trail to the pools', 'jct-hollis-th', 'jct-hollis-pools', 0.6, 'W', 'creek', 'Downstream along Hollis Creek to a chain of pools.'],
  ['seg-hollis-meadow', LW, 'Hollis pools to Hollis Meadow', 'jct-hollis-pools', 'jct-hollis-meadow', 0.6, 'W', 'creek', 'On to a small meadow; the lowest trail in the wilderness.'],
  ['seg-granite-benches', LW, 'Granite Basin to the benches', 'jct-granite-basin', 'jct-granite-benches', 1.0, 'N', 'granite', 'Cairned route over polished granite benches.', 60],
  ['seg-benches-copper', LW, 'Granite benches to Copper Lakes', 'jct-granite-benches', 'jct-copper-lakes', 1.2, 'N', 'granite', 'Drops through slabs and small trees to the Copper Lakes.'],
  ['seg-cascade-crossing', LW, 'Granite Creek fork to Cascade Creek', 'jct-granite-fork', 'jct-cascade-crossing', 0.8, 'S', 'forest', 'Short forested climb to a log crossing of Cascade Creek.'],
  ['seg-cascade-lake', LW, 'Cascade Creek to Cascade Lake', 'jct-cascade-crossing', 'jct-cascade-lake', 0.6, 'S', 'granite', 'Granite ramps to the lake.'],
  ['seg-bristlecone-lower', LW, 'Bristlecone Ridge, lower', 'jct-bristlecone-th', 'jct-bristlecone-bench', 1.3, 'SW', 'ridge', 'Open dolomite slopes with the first bristlecone pines.'],
  ['seg-bristlecone-upper', LW, 'Bristlecone Ridge, upper', 'jct-bristlecone-bench', 'jct-bristlecone-point', 1.5, 'SW', 'ridge', 'Exposed ridge among gnarled bristlecones to the point.'],
  ['seg-pine-flat-spring', LW, 'Pine Flat Loop to the spring', 'jct-pine-flat-th', 'jct-pine-flat-spring', 0.8, 'N', 'forest', 'Through ponderosa pine to a small spring.'],
  ['seg-pine-flat-north', LW, 'Pine Flat spring to the overlook', 'jct-pine-flat-spring', 'jct-pine-flat-overlook', 0.9, 'N', 'forest', 'Gentle climb to an overlook of the river canyon.'],
  ['seg-pine-flat-canyon', LW, 'Pine Flat overlook to the canyon viewpoint', 'jct-pine-flat-overlook', 'jct-pine-flat-canyon', 0.8, 'S', 'forest', 'Sunny traverse along the canyon edge.'],
  ['seg-pine-flat-south', LW, 'Canyon viewpoint to the trailhead', 'jct-pine-flat-canyon', 'jct-pine-flat-th', 1.1, 'S', 'forest', 'Easy descent through open pine back to the lot.'],
  ['seg-sawmill-creek', LW, 'Sawmill Creek', 'jct-sawmill-th', 'jct-sawmill-bridge', 1.0, 'E', 'creek', 'Along Sawmill Creek to a footbridge.'],
  ['seg-sawmill-meadow', LW, 'Sawmill Meadow', 'jct-sawmill-bridge', 'jct-sawmill-meadow', 0.9, 'E', 'meadow', 'Around the edge of a meadow ringed with aspen.'],
  ['seg-sawmill-falls', LW, 'Sawmill Falls', 'jct-sawmill-meadow', 'jct-sawmill-falls', 0.8, 'NE', 'creek', 'A steep last stretch to the falls.'],
  ['seg-ridgeview', LW, 'Ridgeview Overlook Trail', 'jct-ridgeview-th', 'jct-ridgeview-overlook', 1.2, 'SE', 'forest', 'Steady climb through mixed conifers.'],
  ['seg-ridgeview-lookout', LW, 'Ridgeview Lookout', 'jct-ridgeview-overlook', 'jct-ridgeview-lookout', 0.9, 'S', 'ridge', 'Open ridge to the old fire lookout site.'],

  ['seg-north-beach-creek', TP, 'North Beach to Gull Creek', 'jct-north-beach-lot', 'jct-gull-creek', 0.9, 'flat', 'beach', 'Hard sand at low tide, soft above the wrack line.'],
  ['seg-north-beach-dunes', TP, 'Gull Creek to the dunes', 'jct-gull-creek', 'jct-dune-end', 1.0, 'flat', 'beach', 'Wade or hop Gull Creek at its mouth; deeper in winter.'],
  ['seg-dune-trail', TP, 'Dune Trail', 'jct-dune-end', 'jct-tamarack-th', 1.2, 'E', 'dune', 'Boardwalk and sand over the foredune to the day-use lot.'],
  ['seg-cove-stairs', TP, 'Day-use lot to the Sea Arch stairs', 'jct-tamarack-th', 'jct-cove-stairs', 0.4, 'W', 'bluff', 'Across the bluff top to the head of the stairs.'],
  ['seg-sea-arch', TP, 'Stairs to the Sea Arch', 'jct-cove-stairs', 'jct-sea-arch', 0.5, 'W', 'beach', 'Down wooden stairs and along the cove to the arch; cut off at high tide.'],
  ['seg-seal-cove', TP, 'Seal Cove Trail', 'jct-sea-arch', 'jct-seal-cove', 0.6, 'SW', 'beach', 'Over tide-pool benches to the cove; closed March through May for harbor seal pupping.'],
  ['seg-bluff-headland', TP, 'Headland Trail', 'jct-tamarack-bluff', 'jct-headland', 1.1, 'W', 'bluff', 'Climbs the open headland through coyote brush.'],
  ['seg-headland-cormorant', TP, 'Headland to Cormorant Rocks', 'jct-headland', 'jct-cormorant', 0.7, 'SW', 'bluff', 'Along the cliff edge above nesting cormorants.'],
  ['seg-cormorant-light', TP, 'Cormorant Rocks to Tamarack Light', 'jct-cormorant', 'jct-light', 0.7, 'S', 'bluff', 'Descends to the lighthouse.'],
  ['seg-light-lot', TP, 'Lighthouse lot path', 'jct-light', 'jct-lighthouse-lot', 0.3, 'flat', 'bluff', 'Paved path from the lighthouse to its parking lot.'],
  ['seg-kelp-point', TP, 'Kelp Point Trail', 'jct-kelp-point-th', 'jct-kelp-point', 1.3, 'W', 'grass', 'Through coastal prairie to the point.'],
  ['seg-sword-fern-lower', TP, 'Sword Fern Gulch, lower', 'jct-sword-fern-th', 'jct-gulch-bridge', 0.9, 'N', 'gulch', 'Deep shade under alder and fir; muddy most of the winter.'],
  ['seg-sword-fern-upper', TP, 'Sword Fern Gulch, upper', 'jct-gulch-bridge', 'jct-gulch-falls', 0.9, 'N', 'gulch', 'Fern-walled gulch to a 30-foot falls.'],
  ['seg-gulch-switchbacks', TP, 'Gulch Falls to the fir switchbacks', 'jct-gulch-falls', 'jct-fir-switchbacks', 0.8, 'N', 'forest', 'Steep climb out of the gulch.'],
  ['seg-gulch-ridge', TP, 'Fir switchbacks to Tamarack Ridge', 'jct-fir-switchbacks', 'jct-ridge-top', 0.8, 'N', 'forest', 'Switchbacks through Douglas fir to the ridge.'],
  ['seg-ridge-gate', TP, 'Ridge Road gate path', 'jct-ridge-gate', 'jct-ridge-top', 0.5, 'flat', 'fire-road', 'Short walk from the gate to the ridge.'],
  ['seg-ridge-spruce', TP, 'Ridge Fire Road to Spruce Camp', 'jct-ridge-top', 'jct-spruce-camp', 1.1, 'S', 'fire-road', 'Broad fire road along the ridge.'],
  ['seg-spruce-elk', TP, 'Spruce Camp to Elk Meadow', 'jct-spruce-camp', 'jct-elk-meadow', 0.9, 'S', 'fire-road', 'Descends to the meadow edge.'],
  ['seg-spruce-gulch', TP, 'Spruce Camp connector', 'jct-spruce-camp', 'jct-gulch-bridge', 1.3, 'NE', 'forest', 'Switchbacks down to the gulch footbridge.'],
  ['seg-elk-meadow-th', TP, 'Elk Meadow connector', 'jct-elk-meadow-th', 'jct-elk-meadow', 0.4, 'E', 'grass', 'From the lot to the meadow.'],
  ['seg-elk-pond', TP, 'Elk Meadow Loop, east', 'jct-elk-meadow', 'jct-elk-pond', 0.6, 'W', 'grass', 'Past a seasonal pond where elk gather in the evening.'],
  ['seg-elk-pond-overlook', TP, 'Elk pond to Whale Overlook', 'jct-elk-pond', 'jct-whale-overlook', 0.7, 'W', 'grass', 'Gentle descent to the coastal overlook.'],
  ['seg-prairie-bench', TP, 'Whale Overlook to the prairie bench', 'jct-whale-overlook', 'jct-prairie-bench', 0.8, 'E', 'grass', 'Climbs back across open prairie.'],
  ['seg-elk-meadow-west', TP, 'Prairie bench to Elk Meadow', 'jct-prairie-bench', 'jct-elk-meadow', 0.7, 'E', 'grass', 'Through tall grass to the meadow.'],
  ['seg-whale-bluff', TP, 'Whale Overlook to the bluff', 'jct-whale-overlook', 'jct-tamarack-bluff', 1.0, 'SW', 'bluff', 'Bluff-top link to the Bluff overlook.'],

  ['seg-quarry-pond', OH, 'Quarry Pond Trail', 'jct-quarry-th', 'jct-quarry-pond', 0.8, 'E', 'grass', 'Level path to the old quarry pond.'],
  ['seg-quarry-rim', OH, 'Quarry Rim Trail', 'jct-quarry-pond', 'jct-quarry-rim', 1.1, 'S', 'chaparral', 'Climbs the quarry\'s south rim through chamise.'],
  ['seg-quarry-overlook', OH, 'Quarry Rim to the overlook', 'jct-quarry-rim', 'jct-quarry-overlook', 0.6, 'W', 'grass', 'Grassy descent with views into the quarry.'],
  ['seg-quarry-return', OH, 'Quarry overlook to the lot', 'jct-quarry-overlook', 'jct-quarry-th', 0.7, 'W', 'grass', 'Down an old haul road to the lot.'],
  ['seg-hawk-bench', OH, 'Hawk Hill Trail, lower', 'jct-hawk-hill-th', 'jct-hawk-bench', 0.9, 'S', 'grass', 'Steady climb on an old ranch road.'],
  ['seg-hawk-hill', OH, 'Hawk Hill Trail, upper', 'jct-hawk-bench', 'jct-hawk-hill', 0.8, 'S', 'grass', 'Steep pitch to the summit bench; red-tailed hawks overhead.'],
  ['seg-hawk-ridge', OH, 'Hawk Hill to Hollow Ridge', 'jct-hawk-hill', 'jct-oak-ridge', 1.2, 'N', 'oak', 'Rolling ridge through blue oak.'],
  ['seg-brannock-tank', OH, 'Brannock Fire Road to the water tank', 'jct-brannock-th', 'jct-water-tank', 0.9, 'SE', 'fire-road', 'Steep fire road with no shade.'],
  ['seg-brannock-saddle', OH, 'Water tank to Brannock Saddle', 'jct-water-tank', 'jct-brannock-saddle', 1.0, 'SE', 'fire-road', 'Switchbacking road to the saddle.'],
  ['seg-brannock-summit', OH, 'Brannock Peak summit road', 'jct-brannock-saddle', 'jct-brannock-peak', 1.2, 'S', 'fire-road', 'To the radio towers on Brannock Peak, the open space\'s high point.'],
  ['seg-saddle-oaks', OH, 'Brannock Saddle to the live oak bench', 'jct-brannock-saddle', 'jct-oak-bench', 0.8, 'N', 'oak', 'Shaded descent through live oak.'],
  ['seg-saddle-deer', OH, 'Live oak bench to Deer Flat', 'jct-oak-bench', 'jct-deer-flat', 0.8, 'N', 'oak', 'On down to the flat and its old corral.'],
  ['seg-deer-ridge', OH, 'Deer Flat to Hollow Ridge', 'jct-deer-flat', 'jct-oak-ridge', 0.9, 'W', 'grass', 'Short climb to the ridge saddle.'],
  ['seg-deer-coyote', OH, 'Deer Flat to Coyote Spring', 'jct-deer-flat', 'jct-coyote-spring', 1.3, 'E', 'oak', 'Along a seasonal creek to the spring.'],
  ['seg-coyote-chamise', OH, 'Coyote Spring to Chamise Flat', 'jct-coyote-spring', 'jct-chamise-flat', 0.7, 'N', 'chaparral', 'Brushy climb out of the creek.'],
  ['seg-coyote-saddle', OH, 'Chamise Flat to Brannock Saddle', 'jct-chamise-flat', 'jct-brannock-saddle', 0.7, 'N', 'chaparral', 'Through chamise and manzanita to the saddle.'],
  ['seg-coyote-madrone', OH, 'Coyote Spur', 'jct-coyote-spring', 'jct-madrone-fork', 0.8, 'W', 'oak', 'Connects the spring to the Madrone Trail.'],
  ['seg-madrone-bench', OH, 'Madrone Trail, lower', 'jct-madrone-gate', 'jct-madrone-bench', 0.7, 'NE', 'oak', 'Under madrone and bay laurel.'],
  ['seg-madrone-fork', OH, 'Madrone Trail, upper', 'jct-madrone-bench', 'jct-madrone-fork', 0.7, 'NE', 'oak', 'Shaded switchbacks to the fork.'],
  ['seg-madrone-bay', OH, 'Madrone fork to the bay grove', 'jct-madrone-fork', 'jct-bay-grove', 0.8, 'N', 'oak', 'Climbs a shaded north slope.'],
  ['seg-madrone-ridge', OH, 'Bay grove to Hollow Ridge', 'jct-bay-grove', 'jct-oak-ridge', 0.7, 'N', 'oak', 'On through a fragrant bay grove to the ridge.'],
  ['seg-creekside-lower', OH, 'Creekside Trail to the ford', 'jct-oak-th', 'jct-creek-ford', 0.9, 'E', 'creek', 'Along Hollow Creek under sycamores.'],
  ['seg-creekside-upper', OH, 'Creekside Trail, ford to Madrone Gate', 'jct-creek-ford', 'jct-madrone-gate', 0.7, 'E', 'creek', 'Crosses the creek on stepping stones; wet feet in winter.'],
  ['seg-oak-knoll', OH, 'Oak Knoll Trail', 'jct-oak-knoll-th', 'jct-oak-knoll', 1.1, 'NW', 'grass', 'Through grassland to a lone valley oak on the knoll.'],
];

// Terrain of the fixture's segments (used by the condition model and the report text).
const FIXTURE_TERRAIN = {
  'seg-larkspur-approach': 'forest', 'seg-millcreek-crossing': 'creek', 'seg-lakes-climb': 'forest', 'seg-pass-south': 'granite',
  'seg-pass-north': 'talus', 'seg-north-fork': 'forest', 'seg-cutoff-north': 'forest', 'seg-cutoff-south': 'forest', 'seg-granite-creek': 'forest',
  'seg-granite-basin': 'granite', 'seg-copper-lakes': 'forest', 'seg-hollis-lower': 'forest', 'seg-hollis-upper': 'granite',
  'seg-tamarack-bluff': 'bluff', 'seg-tamarack-pine': 'forest', 'seg-oak-ridge-climb': 'grass', 'seg-oak-creek-descent': 'oak',
};

// [trailhead_id, area, name, junction, access road, surface, parking spaces, parking note]
const TRAILHEADS = [
  ['th-ashby-creek', LW, 'Ashby Creek Trailhead', 'jct-ashby-th', 'Ashby Creek Road (Forest Road 16N04)', 'dirt', 30, 'Pit toilet; no water. The road is closed by snow from November to early June.'],
  ['th-calder-peak', LW, 'Calder Peak Trailhead', 'jct-calder-th', 'Calder Peak Road (Forest Road 17N11)', 'gravel', 45, 'Permits are checked at the trail register from June 15 to October 15.'],
  ['th-bristlecone', LW, 'Bristlecone Trailhead', 'jct-bristlecone-th', 'Calder Peak Road (Forest Road 17N11)', 'gravel', 18, 'Small turnout 2 miles below the Calder Peak lot.'],
  ['th-pine-flat', LW, 'Pine Flat Trailhead', 'jct-pine-flat-th', 'Pine Flat Road', 'paved', 40, 'Picnic tables and restrooms; the gate closes in deep snow.'],
  ['th-sawmill', LW, 'Sawmill Trailhead', 'jct-sawmill-th', 'Pine Flat Road', 'paved', 25, 'Roadside pullout at the old mill site.'],
  ['th-ridgeview', LW, 'Ridgeview Trailhead', 'jct-ridgeview-th', 'Ridgeview Road (Forest Road 13N30)', 'gravel', 20, 'Rough last mile; most cars make it.'],
  ['th-hollis-meadow', LW, 'Hollis Meadow Trailhead', 'jct-hollis-meadow', 'Hollis Creek Road', 'paved', 14, 'Small lot below the main Hollis Falls Trailhead; no permit needed to park here.'],
  ['th-north-beach', TP, 'North Beach Lot', 'jct-north-beach-lot', 'Coast Highway', 'paved', 60, 'Day-use fee paid at the machine.'],
  ['th-dune', TP, 'Dune Trail Lot', 'jct-dune-end', 'Dune Road', 'paved', 25, 'Fills early on sunny weekends.'],
  ['th-lighthouse', TP, 'Lighthouse Lot', 'jct-lighthouse-lot', 'Lighthouse Road', 'paved', 50, 'Gate open 9 am to 5 pm.'],
  ['th-kelp-point', TP, 'Kelp Point Lot', 'jct-kelp-point-th', 'Kelp Point Road', 'gravel', 15, 'Unpaved lot; potholes after rain.'],
  ['th-sword-fern', TP, 'Sword Fern Gulch Trailhead', 'jct-sword-fern-th', 'Gulch Road', 'paved', 30, 'Shaded lot by the creek.'],
  ['th-ridge-gate', TP, 'Ridge Road Gate', 'jct-ridge-gate', 'Tamarack Ridge Road', 'dirt', 10, 'Roadside parking at the locked gate.'],
  ['th-elk-meadow', TP, 'Elk Meadow Trailhead', 'jct-elk-meadow-th', 'Elk Meadow Road', 'gravel', 35, 'Elk often graze beside the lot at dusk.'],
  ['th-quarry-road', OH, 'Quarry Road Trailhead', 'jct-quarry-th', 'Quarry Road', 'paved', 40, 'Gate locked at sunset.'],
  ['th-hawk-hill', OH, 'Hawk Hill Trailhead', 'jct-hawk-hill-th', 'Hawk Hill Road', 'gravel', 20, 'Close the cattle gate behind you.'],
  ['th-brannock', OH, 'Brannock Trailhead', 'jct-brannock-th', 'Brannock Road', 'paved', 35, 'Gate locked at sunset except for evening permit holders.'],
  ['th-madrone-gate', OH, 'Madrone Gate', 'jct-madrone-gate', 'Madrone Lane', 'paved', 12, 'Street parking in a residential neighborhood; arrive early.'],
  ['th-oak-knoll', OH, 'Oak Knoll Trailhead', 'jct-oak-knoll-th', 'Knoll Road', 'paved', 15, 'Small lot with a water fountain.'],
  ['th-deer-flat', OH, 'Deer Flat Gate', 'jct-deer-flat', 'Deer Flat Road', 'dirt', 8, 'Ranch road; high clearance helps after rain.'],
];

// [trail_id, area, name, kind, difficulty, segments as hiked, trailheads, opened_on, description, popularity 1-5]
const out = list => [...list, ...[...list].reverse()];
const TRAILS = [
  ['trail-mill-creek-falls', LW, 'Mill Creek Falls', 'out_and_back', 'moderate', out(['seg-larkspur-approach', 'seg-millcreek-falls']), ['th-larkspur-lakes'], '1979-06-01',
    'Out and back from the Larkspur Lakes Trailhead to a 60-foot falls on Mill Creek, without crossing the footbridge.', 3],
  ['trail-north-fork-lake', LW, 'North Fork Lake', 'out_and_back', 'hard', out(['seg-north-fork', 'seg-north-fork-meadows', 'seg-north-fork-lake']), ['th-larkspur-lakes'], '1971-07-01',
    'Up the North Fork of Larkspur Creek through wet meadows to a granite-bound lake.', 3],
  ['trail-marten-meadow', LW, 'Marten Meadow', 'out_and_back', 'moderate', out(['seg-ashby-boundary', 'seg-ashby-sidestream', 'seg-ashby-ford-west', 'seg-ashby-ford', 'seg-marten-lower', 'seg-marten-meadow']),
    ['th-ashby-creek'], '1962-08-01', 'Across the Ashby Creek ford to the long meadow below Ashby Peak; best in July wildflowers or September color.', 3],
  ['trail-ashby-lakes', LW, 'Ashby Lakes Trail', 'out_and_back', 'hard', out(['seg-ashby-boundary', 'seg-ashby-sidestream', 'seg-ashby-ford-west', 'seg-ashby-ford', 'seg-marten-lower',
    'seg-marten-meadow', 'seg-ashby-cascades', 'seg-lower-ashby', 'seg-ashby-upper-lake']), ['th-ashby-creek'], '1962-08-01',
  'Past Marten Meadow and the cascades to Lower and Upper Ashby Lakes; most parties camp at the lakes.', 4],
  ['trail-ashby-lakes-loop', LW, 'Ashby Lakes Loop', 'loop', 'hard', ['seg-ashby-boundary', 'seg-ashby-sidestream', 'seg-ashby-ford-west', 'seg-ashby-ford', 'seg-marten-lower',
    'seg-marten-meadow', 'seg-ashby-cascades', 'seg-lower-ashby', 'seg-ashby-upper-lake', 'seg-ashby-highline', 'seg-saddle-spring', 'seg-spring-meadow', 'seg-marten-meadow',
    'seg-marten-lower', 'seg-ashby-ford', 'seg-ashby-ford-west', 'seg-ashby-sidestream', 'seg-ashby-boundary'], ['th-ashby-creek'], '1988-07-15',
  'A lollipop: up to the Ashby Lakes, over the highline to Ashby Saddle and down through forest to Marten Meadow.', 3],
  ['trail-ashby-divide', LW, 'Ashby Divide Traverse', 'point_to_point', 'hard', ['seg-ashby-boundary', 'seg-ashby-sidestream', 'seg-ashby-ford-west', 'seg-ashby-ford',
    'seg-marten-lower', 'seg-marten-meadow', 'seg-ashby-cascades', 'seg-lower-ashby', 'seg-ashby-upper-lake', 'seg-ashby-talus', 'seg-ashby-divide', 'seg-divide-notch',
    'seg-notch-larkspur', 'seg-pass-south', 'seg-lakes-climb', 'seg-millcreek-crossing', 'seg-larkspur-approach'], ['th-ashby-creek', 'th-larkspur-lakes'], '1971-07-01',
  'Point to point over Ashby Divide and Larkspur Pass between the Ashby Creek and Larkspur Lakes trailheads; needs a car shuttle.', 2],
  ['trail-calder-peak', LW, 'Calder Peak Trail', 'out_and_back', 'hard', out(['seg-calder-lodgepole', 'seg-calder-whitebark', 'seg-calder-sand-flat', 'seg-calder-saddle', 'seg-calder-summit']),
    ['th-calder-peak'], '1958-07-01', 'The trail to the area\'s highest summit: switchbacks to Whitebark Flat and Calder Saddle, then a rocky north ridge.', 5],
  ['trail-whitebark-lake', LW, 'Whitebark Lake', 'out_and_back', 'moderate', out(['seg-calder-lodgepole', 'seg-calder-whitebark', 'seg-whitebark-lake']), ['th-calder-peak'], '1958-07-01',
    'The first half of the Calder Peak Trail with a level detour to a small lake; no permit needed.', 3],
  ['trail-hollis-rim-loop', LW, 'Hollis Rim Loop', 'loop', 'moderate', ['seg-hollis-lower', 'seg-hollis-rim-view', 'seg-hollis-rim', 'seg-rim-cedar', 'seg-cedar-return'],
    ['th-hollis-falls'], '1994-05-01', 'From the Hollis Creek bridge up to the canyon rim and back through cedar forest by Cedar Spring.', 3],
  ['trail-hollis-creek', LW, 'Hollis Creek Trail', 'out_and_back', 'easy', out(['seg-hollis-pool-run', 'seg-hollis-meadow']), ['th-hollis-falls', 'th-hollis-meadow'], '1989-05-20',
    'Flat walk downstream along Hollis Creek; usually snow-free when the higher trails are not.', 2],
  ['trail-granite-copper-loop', LW, 'Granite–Copper Loop', 'loop', 'hard', ['seg-granite-creek', 'seg-granite-basin', 'seg-granite-benches', 'seg-benches-copper', 'seg-copper-lakes',
    'seg-granite-creek'], ['th-granite-creek'], '1993-08-01', 'Up Granite Creek, across the granite benches between Granite Basin and Copper Lakes, and back.', 3],
  ['trail-cascade-lake', LW, 'Cascade Lake', 'out_and_back', 'moderate', out(['seg-granite-creek', 'seg-cascade-crossing', 'seg-cascade-lake']), ['th-granite-creek'], '1968-07-01',
    'A quieter lake off the Granite Creek trail, reached over a log crossing of Cascade Creek.', 2],
  ['trail-bristlecone-point', LW, 'Bristlecone Point', 'out_and_back', 'moderate', out(['seg-bristlecone-lower', 'seg-bristlecone-upper']), ['th-bristlecone'], '1985-06-15',
    'An exposed ridge walk among ancient bristlecone pines; no water and no shade.', 2],
  ['trail-pine-flat-loop', LW, 'Pine Flat Loop', 'loop', 'easy', ['seg-pine-flat-spring', 'seg-pine-flat-north', 'seg-pine-flat-canyon', 'seg-pine-flat-south'], ['th-pine-flat'], '1976-05-01',
    'A low ponderosa pine loop with canyon views; open earlier and later in the year than the high trails.', 3],
  ['trail-sawmill-falls', LW, 'Sawmill Falls', 'out_and_back', 'easy', out(['seg-sawmill-creek', 'seg-sawmill-meadow', 'seg-sawmill-falls']), ['th-sawmill'], '1981-06-01',
    'Creekside walk to an aspen meadow and a small falls; good fall color in October.', 3],
  ['trail-ridgeview-lookout', LW, 'Ridgeview Lookout', 'out_and_back', 'easy', out(['seg-ridgeview', 'seg-ridgeview-lookout']), ['th-ridgeview'], '1970-06-01',
    'Short climb to the site of an old fire lookout with a view of Calder Peak and the Larkspur crest.', 2],

  ['trail-headland', TP, 'Headland Trail', 'out_and_back', 'easy', out(['seg-tamarack-bluff', 'seg-bluff-headland']), ['th-tamarack-point'], '1998-04-11',
    'From the day-use lot past the Bluff overlook to the top of Tamarack Headland.', 3],
  ['trail-coast-traverse', TP, 'Coast Traverse', 'point_to_point', 'moderate', ['seg-north-beach-creek', 'seg-north-beach-dunes', 'seg-dune-trail', 'seg-tamarack-bluff',
    'seg-bluff-headland', 'seg-headland-cormorant', 'seg-cormorant-light', 'seg-light-lot'], ['th-north-beach', 'th-lighthouse'], '2003-05-17',
  'North Beach to Tamarack Light along the sand, the dunes and the headland; ends at the lighthouse lot.', 2],
  ['trail-sea-arch', TP, 'Sea Arch and Seal Cove', 'out_and_back', 'easy', out(['seg-cove-stairs', 'seg-sea-arch', 'seg-seal-cove']), ['th-tamarack-point'], '1998-04-11',
    'Down the stairs to the Sea Arch and over the tide-pool benches to Seal Cove; time it for low tide.', 4],
  ['trail-kelp-point', TP, 'Kelp Point Trail', 'out_and_back', 'easy', out(['seg-kelp-point']), ['th-kelp-point'], '2006-06-03',
    'Coastal prairie walk to a point with kelp beds and sea otters below.', 2],
  ['trail-sword-fern', TP, 'Sword Fern Gulch Trail', 'out_and_back', 'easy', out(['seg-sword-fern-lower', 'seg-sword-fern-upper']), ['th-sword-fern'], '1999-09-25',
    'Into a shaded fern gulch to Gulch Falls; the park\'s wettest trail.', 3],
  ['trail-spruce-camp-loop', TP, 'Spruce Camp Loop', 'loop', 'moderate', ['seg-sword-fern-lower', 'seg-sword-fern-upper', 'seg-gulch-switchbacks', 'seg-gulch-ridge',
    'seg-ridge-spruce', 'seg-spruce-gulch', 'seg-sword-fern-lower'], ['th-sword-fern'], '2001-04-21',
  'Past Gulch Falls, up to Tamarack Ridge and back down by Spruce Camp; the park\'s biggest climb.', 2],
  ['trail-tamarack-ridge', TP, 'Tamarack Ridge Walk', 'out_and_back', 'easy', out(['seg-ridge-gate', 'seg-ridge-spruce', 'seg-spruce-elk']), ['th-ridge-gate'], '1998-04-11',
    'Fire road along the park\'s ridge to Elk Meadow; ocean views on clear days.', 2],
  ['trail-elk-meadow-loop', TP, 'Elk Meadow Loop', 'loop', 'easy', ['seg-elk-meadow-th', 'seg-elk-pond', 'seg-elk-pond-overlook', 'seg-prairie-bench', 'seg-elk-meadow-west',
    'seg-elk-meadow-th'], ['th-elk-meadow'], '2004-10-09', 'Prairie loop past the elk pond to the Whale Overlook.', 3],
  ['trail-whale-overlook', TP, 'Whale Overlook Trail', 'out_and_back', 'easy', out(['seg-tamarack-bluff', 'seg-whale-bluff']), ['th-tamarack-point'], '1998-04-11',
    'Along the bluff from the day-use lot to the Whale Overlook; gray whales pass from December to April.', 3],
  ['trail-north-beach', TP, 'North Beach Walk', 'out_and_back', 'easy', out(['seg-north-beach-creek', 'seg-north-beach-dunes']), ['th-north-beach'], '1998-04-11',
    'Two miles of sand from the North Beach lot to the dunes and back.', 3],

  ['trail-quarry-loop', OH, 'Quarry Loop', 'loop', 'easy', ['seg-quarry-pond', 'seg-quarry-rim', 'seg-quarry-overlook', 'seg-quarry-return'], ['th-quarry-road'], '2012-04-14',
    'Around the old Brannock quarry: pond, rim and overlook.', 4],
  ['trail-hawk-hill', OH, 'Hawk Hill Trail', 'out_and_back', 'moderate', out(['seg-hawk-bench', 'seg-hawk-hill', 'seg-hawk-ridge']), ['th-hawk-hill'], '2011-10-01',
    'Up Hawk Hill on an old ranch road and along the ridge to Hollow Ridge saddle.', 3],
  ['trail-brannock-peak', OH, 'Brannock Peak Trail', 'out_and_back', 'moderate', out(['seg-brannock-tank', 'seg-brannock-saddle', 'seg-brannock-summit']), ['th-brannock'], '2011-10-01',
    'Fire road to the open space\'s high point; hot and exposed in summer, best on a clear winter day.', 5],
  ['trail-deer-flat-loop', OH, 'Deer Flat Loop', 'loop', 'moderate', ['seg-brannock-tank', 'seg-brannock-saddle', 'seg-saddle-oaks', 'seg-saddle-deer', 'seg-deer-coyote',
    'seg-coyote-chamise', 'seg-coyote-saddle', 'seg-brannock-saddle', 'seg-brannock-tank'], ['th-brannock', 'th-deer-flat'], '2013-03-16',
  'From Brannock Saddle down through live oak to Deer Flat and back up past Coyote Spring.', 3],
  ['trail-madrone', OH, 'Madrone Trail', 'out_and_back', 'moderate', out(['seg-madrone-bench', 'seg-madrone-fork', 'seg-madrone-bay', 'seg-madrone-ridge']), ['th-madrone-gate'], '2014-05-03',
    'The shadiest climb in the open space, under madrone and bay to Hollow Ridge.', 3],
  ['trail-creekside', OH, 'Creekside Trail', 'out_and_back', 'easy', out(['seg-creekside-lower', 'seg-creekside-upper']), ['th-oak-hollow'], '2011-10-01',
    'Flat walk along Hollow Creek under sycamores; the stepping-stone ford is wet in winter.', 4],
  ['trail-hollow-traverse', OH, 'Hollow Traverse', 'point_to_point', 'moderate', ['seg-creekside-lower', 'seg-creekside-upper', 'seg-madrone-bench', 'seg-madrone-fork',
    'seg-coyote-madrone', 'seg-coyote-chamise', 'seg-coyote-saddle', 'seg-brannock-saddle', 'seg-brannock-tank'], ['th-oak-hollow', 'th-brannock'], '2015-06-06',
  'Across the open space from the staging area to the Brannock Trailhead by Madrone fork and Coyote Spring; needs a shuttle.', 2],
  ['trail-oak-knoll', OH, 'Oak Knoll Trail', 'out_and_back', 'easy', out(['seg-oak-knoll']), ['th-oak-knoll'], '2016-09-10',
    'Short grassland walk to a single valley oak; popular at sunset.', 3],
  ['trail-ridge-deer', OH, 'Hollow Ridge to Deer Flat', 'out_and_back', 'moderate', out(['seg-oak-ridge-climb', 'seg-deer-ridge']), ['th-oak-hollow'], '2013-03-16',
    'Up the Ridge Trail and over the saddle to the old corral at Deer Flat.', 2],
];

// Popularity of the fixture's trails, for choosing where reports come from.
const FIXTURE_POPULARITY = {'trail-larkspur-lakes-loop': 5, 'trail-cutoff': 1, 'trail-granite-basin': 3, 'trail-copper-lakes': 4, 'trail-hollis-falls': 5,
  'trail-tamarack-bluff-loop': 5, 'trail-oak-ridge-loop': 5};

// [water_source_id, area, name, segment, at_mile, kind, reliability]
const WATER = [
  ['ws-millcreek-falls', LW, 'Mill Creek Falls pool', 'seg-millcreek-falls', 0.9, 'creek', 'perennial'],
  ['ws-north-fork-meadows', LW, 'North Fork meadows creek', 'seg-north-fork-meadows', 0.4, 'creek', 'seasonal'],
  ['ws-north-fork-lake', LW, 'North Fork Lake', 'seg-north-fork-lake', 0.7, 'lake', 'perennial'],
  ['ws-ashby-sidestream', LW, 'Ashby side stream', 'seg-ashby-sidestream', 0.7, 'creek', 'seasonal'],
  ['ws-ashby-creek', LW, 'Ashby Creek', 'seg-ashby-ford', 0.05, 'creek', 'perennial'],
  ['ws-marten-spring', LW, 'Marten Meadow spring', 'seg-marten-meadow', 0.4, 'spring', 'seasonal'],
  ['ws-lower-ashby', LW, 'Lower Ashby Lake', 'seg-lower-ashby', 0.6, 'lake', 'perennial'],
  ['ws-upper-ashby', LW, 'Upper Ashby Lake', 'seg-ashby-upper-lake', 1.1, 'lake', 'perennial'],
  ['ws-saddle-spring', LW, 'Ashby Saddle spring', 'seg-saddle-spring', 0.9, 'spring', 'seasonal'],
  ['ws-whitebark-lake', LW, 'Whitebark Lake', 'seg-whitebark-lake', 0.7, 'lake', 'perennial'],
  ['ws-lodgepole-spring', LW, 'Lodgepole Bench spring', 'seg-calder-lodgepole', 1.4, 'spring', 'seasonal'],
  ['ws-cedar-spring', LW, 'Cedar Spring', 'seg-rim-cedar', 1.1, 'spring', 'seasonal'],
  ['ws-hollis-creek', LW, 'Hollis Creek', 'seg-hollis-pool-run', 0.3, 'creek', 'perennial'],
  ['ws-cascade-creek', LW, 'Cascade Creek', 'seg-cascade-crossing', 0.8, 'creek', 'perennial'],
  ['ws-sawmill-creek', LW, 'Sawmill Creek', 'seg-sawmill-creek', 1.0, 'creek', 'perennial'],
  ['ws-gull-creek', TP, 'Gull Creek', 'seg-north-beach-creek', 0.9, 'creek', 'perennial'],
  ['ws-gulch-creek', TP, 'Gulch Creek', 'seg-sword-fern-lower', 0.9, 'creek', 'seasonal'],
  ['ws-gulch-falls', TP, 'Gulch Falls', 'seg-sword-fern-upper', 0.9, 'creek', 'seasonal'],
  ['ws-elk-pond', TP, 'Elk pond', 'seg-elk-pond', 0.6, 'lake', 'seasonal'],
  ['ws-spruce-spring', TP, 'Spruce Camp spring', 'seg-ridge-spruce', 1.1, 'spring', 'seasonal'],
  ['ws-quarry-pond', OH, 'Quarry Pond', 'seg-quarry-pond', 0.8, 'lake', 'perennial'],
  ['ws-coyote-spring', OH, 'Coyote Spring', 'seg-deer-coyote', 1.3, 'spring', 'seasonal'],
  ['ws-hollow-creek', OH, 'Hollow Creek ford', 'seg-creekside-lower', 0.9, 'creek', 'seasonal'],
  ['ws-deer-flat-trough', OH, 'Deer Flat trough', 'seg-deer-ridge', 0.0, 'spring', 'seasonal'],
  ['ws-madrone-seep', OH, 'Madrone seep', 'seg-madrone-bench', 0.5, 'spring', 'seasonal'],
];

const ZONES = [
  {zone_id: 'zone-ashby-lakes', area_id: LW, name: 'Ashby Lakes', party_cap: 8, trailhead_ids: ['th-ashby-creek'],
    description: 'Campsites around Lower and Upper Ashby Lakes; parties of up to 8.'},
  {zone_id: 'zone-marten-meadow', area_id: LW, name: 'Marten Meadow', party_cap: 6, trailhead_ids: ['th-ashby-creek'],
    description: 'A few sites in the trees above Marten Meadow; parties of up to 6. Camp at least 200 feet from the meadow.'},
];
const slot = (h, m, minutes) => {const start = String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0'), e = h * 60 + m + minutes;
  return {slot_id: 'slot-' + start.replace(':', ''), start, end: String(Math.floor(e / 60)).padStart(2, '0') + ':' + String(e % 60).padStart(2, '0')};};
const ALL_DAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
const PERMIT_TYPES = [
  {permit_type_id: 'pt-ashby-overnight', area_id: LW, name: 'Ashby Basin overnight permit', kind: 'overnight', season_from: '07-01', season_until: '09-30',
    reservation_fee_cents: 600, per_person_fee_cents: 500, party_cap: null, max_nights: 3, zone_ids: ['zone-ashby-lakes', 'zone-marten-meadow'],
    trail_ids: [], trailhead_ids: [], slots: []},
  {permit_type_id: 'pt-calder-peak', area_id: LW, name: 'Calder Peak day-use permit', kind: 'day_use', season_from: '06-15', season_until: '10-15',
    reservation_fee_cents: 600, per_person_fee_cents: 1000, party_cap: 6, max_nights: null, zone_ids: [], trail_ids: ['trail-calder-peak'],
    trailhead_ids: ['th-calder-peak'], slots: [slot(4, 0, 360)]},
  {permit_type_id: 'pt-seal-cove', area_id: TP, name: 'Seal Cove timed-entry permit', kind: 'day_use', season_from: '06-01', season_until: '09-07',
    reservation_fee_cents: 600, per_person_fee_cents: 300, party_cap: 6, max_nights: null, zone_ids: [], trail_ids: ['trail-sea-arch'], trailhead_ids: [],
    slots: [slot(9, 0, 60), slot(11, 0, 60), slot(13, 0, 60), slot(15, 0, 60)]},
  {permit_type_id: 'pt-brannock-evening', area_id: OH, name: 'Brannock Peak evening permit', kind: 'day_use', season_from: '05-01', season_until: '09-30',
    reservation_fee_cents: 600, per_person_fee_cents: 200, party_cap: 8, max_nights: null, zone_ids: [], trail_ids: ['trail-brannock-peak'],
    trailhead_ids: ['th-brannock'], slots: [slot(19, 0, 60), slot(20, 0, 60)]},
];
const PERMIT_RULES = [
  {rule_id: 'rule-ashby-overnight', area_id: LW, permit_type_id: 'pt-ashby-overnight', applies_to: 'overnight',
    trail_ids: ['trail-marten-meadow', 'trail-ashby-lakes', 'trail-ashby-lakes-loop', 'trail-ashby-divide'], zone_ids: ['zone-ashby-lakes', 'zone-marten-meadow'],
    season_from: '07-01', season_until: '09-30', days_of_week: ALL_DAYS, hours: null,
    summary: 'Camping in the Ashby Lakes or Marten Meadow zones from July 1 to September 30 needs an Ashby Basin overnight permit for every night. One summer weekend is allocated by lottery.'},
  {rule_id: 'rule-calder-peak', area_id: LW, permit_type_id: 'pt-calder-peak', applies_to: 'day_use', trail_ids: ['trail-calder-peak'], zone_ids: [],
    season_from: '06-15', season_until: '10-15', days_of_week: ALL_DAYS, hours: {start: '04:00', end: '10:00'},
    summary: 'Hiking above Whitebark Flat on the Calder Peak Trail from June 15 to October 15 needs a Calder Peak day-use permit, with entry between 4 and 10 am. Saturdays in July and August go by a preseason lottery in March.'},
  {rule_id: 'rule-seal-cove', area_id: TP, permit_type_id: 'pt-seal-cove', applies_to: 'day_use', trail_ids: ['trail-sea-arch'], zone_ids: [],
    season_from: '06-01', season_until: '09-07', days_of_week: ['sat', 'sun'], hours: {start: '09:00', end: '16:00'},
    summary: 'On Saturdays and Sundays from June 1 to Labor Day, going past the Sea Arch to Seal Cove needs a timed-entry permit for the hour you start.'},
  {rule_id: 'rule-brannock-evening', area_id: OH, permit_type_id: 'pt-brannock-evening', applies_to: 'day_use', trail_ids: ['trail-brannock-peak'], zone_ids: [],
    season_from: '05-01', season_until: '09-30', days_of_week: ['fri', 'sat'], hours: {start: '19:00', end: '21:00'},
    summary: 'Oak Hollow closes at sunset. On Friday and Saturday evenings from May through September, a Brannock Peak evening permit lets you start up the peak until 9 pm and leave after dark.'},
];
// Quota per zone night or per slot, the same every day.
const QUOTAS = {'zone-larkspur-lakes': 18, 'zone-granite-basin': 12, 'zone-copper-lakes': 20, 'zone-ashby-lakes': 16, 'zone-marten-meadow': 10,
  'pt-hollis-timed': 40, 'pt-calder-peak': 30, 'pt-seal-cove': 25, 'pt-brannock-evening': 15};

// Expand the outline into catalog records, given the fixture's junctions and segments.
function expand(fixture) {
  const junctions = [...fixture.junctions, ...JUNCTIONS.map(([junction_id, area_id, name, elevation_ft]) => ({junction_id, area_id, name, elevation_ft}))];
  const elev = new Map(junctions.map(j => [j.junction_id, j.elevation_ft]));
  const ten = n => Math.round(n / 10) * 10;
  const segments = [...fixture.segments, ...SEGMENTS.map(([segment_id, area_id, name, from, to, miles, aspect, , description, bump = 0]) => {
    // Rolling ground adds climbing both ways; drier, rockier and steeper ground rolls more.
    const roll = ten(miles * (area_id === LW ? 45 : 35) * (0.6 + unit(segment_id, 'roll')));
    const d = elev.get(to) - elev.get(from);
    return {segment_id, area_id, name, from_junction_id: from, to_junction_id: to, distance_mi: miles, elevation_gain_ft: Math.max(0, d) + roll,
      elevation_loss_ft: Math.max(0, -d) + roll, high_point_ft: Math.max(elev.get(from), elev.get(to)) + bump, aspect, description};
  })];
  const terrain = {...FIXTURE_TERRAIN, ...Object.fromEntries(SEGMENTS.map(s => [s[0], s[7]]))};
  const seg = new Map(segments.map(s => [s.segment_id, s]));
  const trailheads = TRAILHEADS.map(([trailhead_id, area_id, name, junction_id, access_road, road_surface, parking_spaces, parking_note]) =>
    ({trailhead_id, area_id, name, junction_id, elevation_ft: elev.get(junction_id), access_road, road_surface, parking_spaces, parking_note}));
  const popularity = {...FIXTURE_POPULARITY};
  const trails = TRAILS.map(([trail_id, area_id, name, kind, difficulty, ids, trailhead_ids, opened_on, description, pop]) => {
    popularity[trail_id] = pop;
    // Walk the route to add each segment's gain in the direction it is hiked.
    let at = null, gain = 0;
    ids.forEach((id, i) => {
      const s = seg.get(id);
      if (!s) throw Error(trail_id + ': unknown segment ' + id);
      let reversed;
      if (i === 0) {const next = seg.get(ids[1]); reversed = !!next && ids[1] !== id && (s.from_junction_id === next.from_junction_id || s.from_junction_id === next.to_junction_id);}
      else if (s.from_junction_id === at) reversed = false;
      else if (s.to_junction_id === at) reversed = true;
      else throw Error(trail_id + ': ' + id + ' does not connect');
      gain += reversed ? s.elevation_loss_ft : s.elevation_gain_ft;
      at = reversed ? s.from_junction_id : s.to_junction_id;
    });
    return {trail_id, area_id, name, kind, difficulty, segment_ids: ids, distance_mi: round2(ids.reduce((n, id) => n + seg.get(id).distance_mi, 0)),
      elevation_gain_ft: gain, high_point_ft: Math.max(...ids.map(id => seg.get(id).high_point_ft)), trailhead_ids, opened_on, description};
  });
  const water_sources = WATER.map(([water_source_id, area_id, name, segment_id, at_mile, kind, reliability]) =>
    ({water_source_id, area_id, name, segment_id, at_mile, kind, reliability}));
  return {junctions, segments, trailheads, trails, water_sources, zones: ZONES, permit_types: PERMIT_TYPES, permit_rules: PERMIT_RULES, terrain, popularity};
}

module.exports = {expand, QUOTAS, LW, TP, OH};
