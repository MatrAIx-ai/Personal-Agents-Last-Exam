'use strict';
// Original, fictional Shanghai community-library inventory. Descriptions are individually authored.
const rows=[
["Measuring tape","Home workshop","Measuring","Unbranded","Retracting marked tape","Belt clip","Tools wall A2","A retracting tape with a readable scale for measuring furniture and doorway clearances."],
['Magnifying glass','Learning','Optics','Paper Crane','90 mm 3× lens','Padded sleeve','Learning shelf B1','The large round glass comfortably covers a map legend or a small block of print without needing batteries.'],
["Jigsaw puzzle","Leisure","Puzzles","Unbranded","Interlocking picture pieces","Storage box","Games shelf C3","A picture puzzle with interlocking pieces. Begin by separating the outer straight edges."],
["Board game","Leisure","Tabletop","Unbranded","Board and loose game pieces","Token bags","Games shelf C2","A tabletop set with a board and movable pieces, packed in labeled bags for checking at the desk."],
["Reading stand","Learning","Reading aids","Unbranded","Folding wooden book support","Not listed","Learning shelf B2","A raised support that keeps a book open on a desk or counter."],
["Knit guide","Crafts","Textiles","Éléonore Riego de la Branchardière","Printed knitting guide · third edition, 1848","Protective sleeve","Craft shelf D1","The Knitting Book, an illustrated guide with step-by-step needlework instructions."],
['Plant pot','Outdoors','Gardening','Willow Yard','Glazed ceramic, 24 cm','Drip tray','Garden rack G1','A deep planter with a glazed foot and separate saucer for a nursery plant or balcony herbs.'],
["Craft ruler","Crafts","Measuring","Unbranded","Sliding sewing gauge","Protective envelope","Craft shelf D4","A narrow ruler with a sliding marker for measuring seam and hem allowances."],
['Socket set','Home workshop','Hand tools','Harbor Workshop','1/4-inch drive, 16 pieces','Ratchet, extensions and case','Tools wall A3','Compact metric sockets for tightening cabinet hardware and other small household fasteners.'],
["Stud finder","Home workshop","Measuring","Mitsutomo","Handheld multi-detector","Protective pouch","Tools wall A4","A handheld multi-detector for checking around wallboard before household work."],
["Hex key roll","Home workshop","Hand tools","Unbranded","Eight hex keys on a ring","Retaining ring","Tools wall A3","A ring of angled hex keys for assembling furniture and reaching recessed fasteners."],
["Soft-jaw clamp pair","Home workshop","Hand tools","Irwin","Quick-Grip micro bar clamp","Jaw pads","Tools wall A1","A small quick-grip bar clamp for holding craft pieces while assembling them."],
["Furniture dolly","Home workshop","Household","Unbranded","Low wheeled platform","Not listed","Tools wall A5","A low platform on casters for moving furniture across an even floor."],
['Picture level','Home workshop','Measuring','Bay Workshop','400 mm, three vials','Sleeve','Tools wall A2','A short spirit level with an easy-grip handle for shelves, frames and the sides of hanging cupboards.'],
["Bike pump","Outdoors","Cycling","Unbranded","Bicycle floor pump","Hose and valve tip","Garden rack G6","An upright hand pump with a foot support and hose for bicycle tire inflation."],
["Birding binoculars","Outdoors","Observation","Baigish","8 × 30 binoculars","Carry bag","Garden desk G7","A handheld pair for birding or following distant objects outdoors."],
["Balcony watering can","Outdoors","Gardening","Unbranded","Narrow-spout bonsai watering can","Not listed","Garden rack G2","A narrow spout reaches through foliage to water the soil at the base of a plant."],
["Soil sieve","Outdoors","Gardening","Unbranded","Nested soil sieves","Stacked sieves","Garden rack G3","A nest of mesh sieves separates coarse material from smaller soil particles."],
['Tent mallet','Outdoors','Camping','Lotus Acre','450 g rubber head','Peg puller','Garden rack G5','Rubber-headed mallet for tapping tent pegs into firm ground without chewing up the stake tops.'],
["Mummy sleeping bag","Outdoors","Camping","Unbranded","Mummy sleeping bag","Stuff sack","Garden rack G4","A tapered sleeping bag with a hood for packing on a camping trip."],
["Sewing scissors","Crafts","Textiles","Unbranded","Hand-operated fabric shears","Tip cover","Craft shelf D3","A pair of sewing scissors to cut fabric; store them closed with the tip cover."],
['Embroidery hoop set','Crafts','Textiles','Thread House','13, 18 and 23 cm','Three tension screws','Craft shelf D3','Smooth bamboo hoops for stretching linen or cotton during embroidery, including a small hoop for cuffs.'],
['Rotary mat','Crafts','Measuring','Thread House','A3, self-healing','Flat storage sleeve','Craft shelf D4','A flexible gridded mat to protect your worktop while cutting fabric with your own rotary cutter.'],
["Bone folder","Crafts","Paper","Unbranded","Flat hand-operated folding tool","Not listed","Craft shelf D2","A smooth bone folder for folding and creasing paper in bookbinding."],
['Bead sorting tray','Crafts','Jewelry','Thread House','Flocked tray with 6 wells','Lid','Craft shelf D5','Keeps small beads from rolling while laying out a bracelet; the length markings help size the strand.'],
['Hand loom','Crafts','Textiles','Unbranded','Wooden lap loom','Not listed','Craft shelf D2','A portable hand loom with a wooden frame, shown threaded for sprang.'],
["Cuisenaire rods","Learning","Numeracy","Cuisenaire","Color-coded rods in different lengths","Storage box","Learning shelf B4","Color-coded rods of different lengths help compare sums and proportions by lining them up."],
['Pocket microscope','Learning','Optics','Cloud Vista','60–120× LED','Slide holder and batteries','Learning shelf B1','A palm microscope that plugs no device in; rest the clear base against a leaf or printed page to focus.'],
["Tactile globe","Learning","Geography","L. Hachette","Terrestrial relief globe","Pedestal stand","Learning shelf B3","A terrestrial globe with raised landforms you can feel, mounted in a meridian ring on a pedestal stand."],
["Counting frame","Learning","Numeracy","Unbranded","Soroban wooden counting frame","Activity cards","Learning shelf B4","A Japanese abacus with sliding beads for practicing place value and arithmetic."],
["Weather station console","Learning","Geography","Unbranded","Electronic weather display console","Power supply","Learning shelf B5","An electronic console displays observations such as temperature and other local weather readings."],
['Tangram kit','Leisure','Puzzles','Lantern Games','Four seven-piece sets','Challenge booklet','Games shelf C3','Four differently colored wood sets let several players solve the same silhouettes from the booklet.'],
['Travel chess','Leisure','Tabletop','Lantern Games','25 cm folding board','32 pieces and cloth bag','Games shelf C2','The folding board stores its pegged playing pieces securely between moves and on the train ride home.'],
['Domino set','Leisure','Tabletop','Harbor Games','Double-nine, 55 tiles','Zip case and quick rules','Games shelf C2','Raised pips feel distinct on the large tiles; simple endings can be scored directly on the included card.'],
["Story dice","Leisure","Tabletop","Rory’s Story Cubes","Illustrated story dice","Storage pouch","Games shelf C4","Roll the illustrated dice and use their pictures to tell a short story."],
["Watercolor field kit","Crafts","Painting","Unbranded","Portable watercolor paint box","Brush","Craft shelf D6","A portable paint box holds pan colors for working away from a studio."],
["Serving turntable","Kitchen","Baking","Unbranded","Black wooden rotating platform","Not listed","Kitchen shelf E1","A freestanding round wooden turntable for serving shared dishes at the table."],
['Citrus press','Kitchen','Prep','Pearl Pantry','Aluminium, 8 cm bowl','Cleaning brush','Kitchen shelf E2','A hinged bowl press that strains most seeds while squeezing lemon or lime halves.'],
['Pasta roller','Kitchen','Prep','Pearl Pantry','150 mm hand-crank roller','Clamp and crank','Kitchen shelf E3','Bench-clamp roller with numbered thickness settings for flattening small pasta sheets.'],
['Rolling pin','Kitchen','Baking','Pearl Pantry','38 cm solid wood','Storage bag','Kitchen shelf E1','A round tapered pin with a smooth finish, long enough for pie crusts and narrow enough for dumpling wrappers.'],
['Fruit corer','Kitchen','Prep','Pearl Pantry','20 mm steel tube','Tip shield','Kitchen shelf E2','A simple apple corer with a wide handle and removable shield that protects the tube in storage.'],
["Muffin tray","Kitchen","Baking","Unbranded","Multi-well muffin tray","Not listed","Kitchen shelf E4","A baking tray divides batter into individual portions for small baked goods."],
["Seedling propagation tray","Outdoors","Gardening","Unbranded","Multi-cell propagation tray","Not listed","Garden rack G2","A divided tray keeps seedlings separated during propagation."],
['Bean-bag toss kit','Leisure','Outdoor play','Harbor Games','Four soft bags and target','Drawstring case','Games shelf C5','Bright lightweight bags and a printed target for practicing an underhand throw indoors or outside.']
];
const items=rows.map(([name,category,subcategory,brand,specification,accessories,storage_location,description],i)=>({id:'I'+(i+1),name,category,subcategory,brand,specification,accessories,storage_location,description,tags:[subcategory,category]}));
const people=['Mei Lin','Arun Patel','Carmen Vega','Theo Martin','Jia Chen','Leah Tan','Ravi Shah','Nora Wong','Hao Wu','Mina Park','Joan Ho','Yun Shen','Tao Xu','Dina Liu','Yan Zhou','Alex Li','Lina Zhang','Sam Zheng','Sue Hu','Yi Fan'];
function label(n){return 'YL-'+(n<32?'24':'25')+'-'+String(121+(n*57)%197).padStart(3,'0');}
function copies(minimal){
 const out=minimal.map((x,i)=>({...x,accession:label(i+1)}));
 for(const item of items.slice(8)){
  const index=Number(item.id.slice(1));
  for(let i=0;i<1+(index%4===0||index%8===3?1:0);i++)out.push({id:'C'+(out.length+1),item_id:item.id,maintenance:index===28&&i===0,accession:label(out.length+1)});
 }
 return out;
}
module.exports={items,people,copies,label};
