'use strict';
// Authored catalogue families. Each family has one photograph (key = id) and one or more SKUs.
// Item: [sku, name, price in cents, specs, options]. Brands here are invented; ENERGY STAR families
// (energy-star.cjs) keep the real brand, model and specs published by the US government.
const f=(id,dept,cat,q,brand,items,o={})=>({id,dept,cat,q,brand,items,...o});
module.exports=[
// Hardware
f('hinge','hardware','Cabinet hinges','concealed cabinet hinge','Kestrel Hardware',[
 ['LD-HW-04417','Concealed cabinet hinge, 35 mm cup, full overlay, soft-close (2-pack)',1248,{'Cup diameter':'35 mm','Overlay':'Full (1/2 in)','Opening angle':'110°','Finish':'Nickel','Closing':'Soft-close','Pack size':'2'},{fits:['LD-HW-04420'],flat:1}],
 ['LD-HW-04418','Concealed cabinet hinge, 35 mm cup, half overlay, soft-close (2-pack)',1248,{'Cup diameter':'35 mm','Overlay':'Half (1/4 in)','Opening angle':'110°','Finish':'Nickel','Closing':'Soft-close','Pack size':'2'},{fits:['LD-HW-04420'],flat:1}],
 ['LD-HW-04419','Concealed cabinet hinge, 35 mm cup, inset, soft-close (2-pack)',1398,{'Cup diameter':'35 mm','Overlay':'Inset','Opening angle':'110°','Finish':'Nickel','Closing':'Soft-close','Pack size':'2'},{fits:['LD-HW-04420']}],
 ['LD-HW-04420','Mounting plate for 35 mm concealed hinges, 0 mm rise (2-pack)',398,{'Rise':'0 mm','Screw spacing':'32 mm','Finish':'Nickel','Pack size':'2'},{fits:['LD-HW-04417','LD-HW-04418','LD-HW-04419']}]]),
f('buttHinge','hardware','Door hinges','door butt hinge brass','Kestrel Hardware',[
 ['LD-HW-04510','Interior door hinge, 3-1/2 in, 5/8 in radius corners, satin nickel (3-pack)',1097,{'Size':'3-1/2 in','Corner':'5/8 in radius','Finish':'Satin nickel','Pack size':'3'}],
 ['LD-HW-04511','Exterior door hinge, 4 in, square corners, stainless steel (3-pack)',2148,{'Size':'4 in','Corner':'Square','Finish':'Stainless steel','Pack size':'3'}]]),
f('drawerSlide','hardware','Drawer slides','drawer slide ball bearing','Kestrel Hardware',[
 ['LD-HW-04610','Full-extension drawer slide, 16 in, 100 lb (1 pair)',1498,{'Length':'16 in','Load rating':'100 lb','Extension':'Full','Mount':'Side'}],
 ['LD-HW-04612','Full-extension drawer slide, 20 in, 100 lb (1 pair)',1698,{'Length':'20 in','Load rating':'100 lb','Extension':'Full','Mount':'Side'}]]),
f('cabinetPull','hardware','Cabinet pulls','drawer handle pull metal','Kestrel Hardware',[
 ['LD-HW-04710','Bar cabinet pull, 3-3/4 in (96 mm) centers, matte black (10-pack)',2497,{'Center to center':'96 mm','Finish':'Matte black','Pack size':'10'}],
 ['LD-HW-04711','Bar cabinet pull, 5-1/16 in (128 mm) centers, brushed nickel (10-pack)',2797,{'Center to center':'128 mm','Finish':'Brushed nickel','Pack size':'10'}]]),
f('doorKnob','hardware','Door locks','door knob interior','Halvern',[
 ['LD-HW-05110','Passage door knob, 2-1/8 in bore, satin nickel',1397,{'Bore size':'2-1/8 in','Backset':'2-3/8 or 2-3/4 in','Function':'Passage','Finish':'Satin nickel'}],
 ['LD-HW-05111','Privacy door knob, 2-1/8 in bore, satin nickel',1597,{'Bore size':'2-1/8 in','Backset':'2-3/8 or 2-3/4 in','Function':'Privacy','Finish':'Satin nickel'}]]),
f('deadbolt','hardware','Door locks','deadbolt lock door','Halvern',[
 ['LD-HW-05120','Single-cylinder deadbolt, 2-1/8 in bore, satin nickel',2997,{'Bore size':'2-1/8 in','Backset':'2-3/8 or 2-3/4 in','Function':'Single cylinder','Finish':'Satin nickel'}],
 ['LD-HW-05121','Keypad deadbolt, 2-1/8 in bore, matte black',8900,{'Bore size':'2-1/8 in','Backset':'2-3/8 or 2-3/4 in','Function':'Keypad','Finish':'Matte black','Power':'4 AA batteries'}]]),
f('padlock','hardware','Padlocks','padlock','Halvern',[
 ['LD-HW-05210','Laminated steel padlock, 1-9/16 in body, 3/4 in shackle',897,{'Body width':'1-9/16 in','Shackle height':'3/4 in','Keyed':'Different'}]]),
f('woodScrews','hardware','Fasteners','wood screws','Tenfold',[
 ['LD-HW-06010','Wood screw, #8 x 1-1/4 in, star drive, zinc (100-pack)',798,{'Thread size':'#8','Length':'1-1/4 in','Drive':'Star T20','Coating':'Zinc','Pack size':'100'}],
 ['LD-HW-06011','Wood screw, #8 x 2 in, star drive, zinc (100-pack)',1098,{'Thread size':'#8','Length':'2 in','Drive':'Star T20','Coating':'Zinc','Pack size':'100'}],
 ['LD-HW-06012','Deck screw, #10 x 3 in, star drive, exterior coated (1 lb)',1297,{'Thread size':'#10','Length':'3 in','Drive':'Star T25','Coating':'Exterior polymer','Pack size':'1 lb'}]]),
f('hexBolts','hardware','Fasteners','hex bolts nuts','Tenfold',[
 ['LD-HW-06110','Hex bolt, 1/4-20 x 2 in, zinc (25-pack)',648,{'Thread size':'1/4-20','Length':'2 in','Coating':'Zinc','Pack size':'25'},{fits:['LD-HW-06111']}],
 ['LD-HW-06111','Hex nut, 1/4-20, zinc (50-pack)',398,{'Thread size':'1/4-20','Coating':'Zinc','Pack size':'50'},{fits:['LD-HW-06110']}]]),
f('wallAnchors','hardware','Fasteners','plastic wall anchors','Tenfold',[
 ['LD-HW-06210','Drywall anchor with screw, 50 lb, self-drilling (20-pack)',898,{'Load rating':'50 lb','Thread size':'#8','Material':'Nylon','Pack size':'20'}]]),
f('shelfBracket','hardware','Shelving hardware','shelf bracket','Kestrel Hardware',[
 ['LD-HW-06310','Heavy-duty shelf bracket, 10 x 8 in, white, 200 lb (pair)',1147,{'Size':'10 x 8 in','Load rating':'200 lb','Finish':'White','Pack size':'2'}]]),
// Tools
f('drill','tools','Drills','cordless drill','Ironjay',[
 ['LD-TL-11802','20V cordless drill/driver kit with two 2.0 Ah batteries and charger',9900,{'Voltage':'20 V','Battery platform':'Ironjay 20V','Chuck':'1/2 in keyless','Batteries included':'2 x 2.0 Ah','Torque':'530 in-lb'},{was:12900,flat:1,fits:['LD-TL-11810']}],
 ['LD-TL-11805','20V cordless drill/driver, tool only (no battery or charger)',6900,{'Voltage':'20 V','Battery platform':'Ironjay 20V','Chuck':'1/2 in keyless','Batteries included':'None','Torque':'530 in-lb'},{flat:1,fits:['LD-TL-11810']}]]),
f('drill12','tools','Drills','cordless screwdriver drill compact','Corvane',[
 ['LD-TL-21410','12V compact drill/driver kit with one battery and charger',8900,{'Voltage':'12 V','Battery platform':'Corvane 12V','Chuck':'3/8 in keyless','Batteries included':'1 x 2.0 Ah','Torque':'265 in-lb'},{flat:1}]]),
f('battery','tools','Batteries','power tool battery pack','Ironjay',[
 ['LD-TL-11810','20V 4.0 Ah lithium-ion battery',7900,{'Voltage':'20 V','Battery platform':'Ironjay 20V','Capacity':'4.0 Ah'},{fits:['LD-TL-11802','LD-TL-11805','LD-TL-12010']}]]),
f('sander','tools','Sanders','random orbital sander','Ironjay',[
 ['LD-TL-11930','5 in random orbital sander, 3 amp, with dust bag',5997,{'Pad':'5 in hook-and-loop','Motor':'3 A','Speed':'12,000 OPM'},{flat:1,fits:['LD-TL-11960']}]]),
f('detailSander','tools','Sanders','detail sander delta','Ironjay',[
 ['LD-TL-11944','Detail sander, 1.6 amp, triangular pad',4497,{'Pad':'5-1/2 in triangle','Motor':'1.6 A','Speed':'11,000 OPM'},{flat:1}]]),
f('sandpaper','tools','Abrasives','sandpaper sheets','Ironjay',[
 ['LD-TL-11960','5 in sanding disc, 8-hole, assorted 80/120/220 grit (50-pack)',1597,{'Size':'5 in','Grit':'80, 120, 220','Backing':'Hook-and-loop','Pack size':'50'},{fits:['LD-TL-11930']}]]),
f('circularSaw','tools','Saws','circular saw','Ironjay',[
 ['LD-TL-12010','20V 6-1/2 in cordless circular saw, tool only',11900,{'Voltage':'20 V','Battery platform':'Ironjay 20V','Blade diameter':'6-1/2 in','Arbor':'5/8 in'},{fits:['LD-TL-11810']}],
 ['LD-TL-12011','7-1/4 in corded circular saw, 15 amp',8900,{'Motor':'15 A','Blade diameter':'7-1/4 in','Arbor':'5/8 in'}]]),
f('jigsaw','tools','Saws','jigsaw power tool','Corvane',[
 ['LD-TL-12110','Corded jigsaw, 6 amp, variable speed',7900,{'Motor':'6 A','Stroke length':'1 in','Blade type':'T-shank'}]]),
f('hammer','tools','Hand tools','claw hammer','Oxbow',[
 ['LD-TL-13010','16 oz fiberglass-handle claw hammer',1297,{'Head weight':'16 oz','Handle':'Fiberglass','Face':'Smooth'}]]),
f('tapeMeasure','tools','Hand tools','tape measure','Oxbow',[
 ['LD-TL-13020','25 ft tape measure, 1 in blade',1497,{'Length':'25 ft','Blade width':'1 in','Standout':'10 ft'}],
 ['LD-TL-13021','16 ft tape measure, 3/4 in blade',897,{'Length':'16 ft','Blade width':'3/4 in','Standout':'7 ft'}]]),
f('spiritLevel','tools','Hand tools','spirit level tool','Oxbow',[
 ['LD-TL-13030','24 in box-beam level, 3 vials',2197,{'Length':'24 in','Vials':'3','Accuracy':'0.029°'}]]),
f('screwdrivers','tools','Hand tools','screwdriver set','Oxbow',[
 ['LD-TL-13040','Screwdriver set, slotted and Phillips (8-piece)',1997,{'Pieces':'8','Tips':'Slotted, Phillips','Magnetic':'Yes'}]]),
f('wrenchSet','tools','Hand tools','combination wrench set','Oxbow',[
 ['LD-TL-13050','Combination wrench set, SAE 1/4 to 3/4 in (9-piece)',3497,{'Pieces':'9','Sizes':'1/4 to 3/4 in','System':'SAE'}],
 ['LD-TL-13051','Combination wrench set, metric 8 to 19 mm (10-piece)',3697,{'Pieces':'10','Sizes':'8 to 19 mm','System':'Metric'}]]),
f('utilityKnife','tools','Hand tools','utility knife retractable','Oxbow',[
 ['LD-TL-13060','Retractable utility knife with 5 blades',797,{'Blade type':'Standard trapezoid','Blades included':'5'}]]),
f('toolBox','tools','Tool storage','metal toolbox','Oxbow',[
 ['LD-TL-13110','20 in steel tool box with tray',2697,{'Width':'20 in','Material':'Steel','Trays':'1'}]]),
f('stepLadder','tools','Ladders','step ladder','Highfold',[
 ['LD-TL-14010','6 ft fiberglass step ladder, 250 lb, Type I',8900,{'Height':'6 ft','Load rating':'250 lb','Material':'Fiberglass','Duty rating':'Type I'},{ship:0}],
 ['LD-TL-14011','8 ft fiberglass step ladder, 250 lb, Type I',12900,{'Height':'8 ft','Load rating':'250 lb','Material':'Fiberglass','Duty rating':'Type I'},{ship:0}]]),
f('shopVac','tools','Shop vacuums','wet dry vacuum cleaner shop','Ironjay',[
 ['LD-TL-14110','9 gal wet/dry shop vacuum, 4.25 peak HP',7997,{'Tank':'9 gal','Peak power':'4.25 HP','Hose diameter':'2-1/2 in'}]]),
f('safetyGlasses','tools','Safety','safety glasses goggles','Oxbow',[
 ['LD-TL-15010','Clear safety glasses, anti-fog, ANSI Z87.1 (3-pack)',897,{'Lens':'Clear','Coating':'Anti-fog','Standard':'ANSI Z87.1','Pack size':'3'}]]),
f('workGloves','tools','Safety','work gloves leather','Oxbow',[
 ['LD-TL-15020','Leather-palm work gloves, large',1197,{'Size':'Large','Palm':'Cowhide leather'}],
 ['LD-TL-15021','Leather-palm work gloves, medium',1197,{'Size':'Medium','Palm':'Cowhide leather'}]]),
// Paint
f('paint','paint','Interior paint','paint can brush','Life Depot Pro',[
 ['LD-PT-20114','Interior eggshell paint and primer, 1 gallon, tintable base',3498,{'Sheen':'Eggshell','Size':'1 gal','Coverage':'350-400 sq ft','Dry to touch':'1 hour','Weight':'11 lb'},{tint:1,flat:1,ship:0}],
 ['LD-PT-20115','Interior satin paint and primer, 1 gallon, tintable base',3698,{'Sheen':'Satin','Size':'1 gal','Coverage':'350-400 sq ft','Dry to touch':'1 hour','Weight':'11 lb'},{tint:1,ship:0}],
 ['LD-PT-20116','Interior semi-gloss paint and primer, 1 gallon, tintable base',3898,{'Sheen':'Semi-gloss','Size':'1 gal','Coverage':'350-400 sq ft','Dry to touch':'1 hour','Weight':'11 lb'},{tint:1,ship:0}]]),
f('paint5','paint','Exterior paint','paint bucket pail','Life Depot Pro',[
 ['LD-PT-20300','Exterior satin paint, 5 gallon, white base',18900,{'Sheen':'Satin','Size':'5 gal','Coverage':'1,750-2,000 sq ft','Recoat':'4 hours','Weight':'52 lb'},{bulky:1,flat:1,tint:1}],
 ['LD-PT-20301','Exterior flat paint, 5 gallon, white base',17900,{'Sheen':'Flat','Size':'5 gal','Coverage':'1,750-2,000 sq ft','Recoat':'4 hours','Weight':'52 lb'},{bulky:1,tint:1}]]),
f('primer','paint','Primer','paint primer white wall painting','Life Depot Pro',[
 ['LD-PT-20410','Stain-blocking primer, 1 gallon, white',2898,{'Size':'1 gal','Coverage':'300-400 sq ft','Base':'Water'},{ship:0}]]),
f('rollerKit','paint','Paint tools','paint roller tray','Tideline',[
 ['LD-PT-20510','Roller and tray kit, 9 in, 3/8 in nap (6-piece)',1497,{'Roller width':'9 in','Nap':'3/8 in','Pieces':'6'},{flat:1}]]),
f('paintBrush','paint','Paint tools','paintbrush flat','Tideline',[
 ['LD-PT-20520','Angled sash brush, 2-1/2 in, synthetic bristle',1197,{'Width':'2-1/2 in','Shape':'Angled','Bristle':'Polyester/nylon'}]]),
f('paintersTape','paint','Paint tools','masking tape roll','Tideline',[
 ['LD-PT-20530','Painter\'s tape, 1.88 in x 60 yd, blue (3-pack)',1697,{'Width':'1.88 in','Length':'60 yd','Clean removal':'14 days','Pack size':'3'}]]),
f('dropCloth','paint','Paint tools','canvas fabric folded cloth','Tideline',[
 ['LD-PT-20540','Canvas drop cloth, 9 x 12 ft',2297,{'Size':'9 x 12 ft','Material':'8 oz cotton canvas'}]]),
f('groutPen','paint','Repair and touch-up','tile grout','Tideline',[
 ['LD-PT-20711','Grout pen, white, 5 mm tip',897,{'Color':'White','Tip':'5 mm','Coverage':'150 linear ft'},{flat:1}]]),
f('spackle','paint','Repair and touch-up','putty knife filler wall','Tideline',[
 ['LD-PT-20720','Lightweight spackling, 16 oz',697,{'Size':'16 oz','Max fill depth':'3/4 in','Paintable':'Yes'}]]),
f('woodStain','paint','Stains','wood stain varnish','Tideline',[
 ['LD-PT-20810','Semi-transparent deck stain, 1 gallon, cedar',4298,{'Size':'1 gal','Finish':'Semi-transparent','Color':'Cedar','Coverage':'150-300 sq ft'},{ship:0}]]),
// Lighting
f('bulb','lighting','Light bulbs','LED light bulb E26','Brightlane',[
 ['LD-EL-30551','LED A19 bulb, 60 W equivalent, soft white, E26 base (8-pack)',1697,{'Bulb base':'E26','Shape':'A19','Color temperature':'2700 K','Lumens':'800','Wattage equivalent':'60 W','Dimmable':'Yes','Pack size':'8'},{flat:1}],
 ['LD-EL-30552','LED A19 bulb, 60 W equivalent, daylight, E26 base (8-pack)',1697,{'Bulb base':'E26','Shape':'A19','Color temperature':'5000 K','Lumens':'800','Wattage equivalent':'60 W','Dimmable':'Yes','Pack size':'8'}],
 ['LD-EL-30553','LED A21 bulb, 100 W equivalent, soft white, E26 base (4-pack)',1897,{'Bulb base':'E26','Shape':'A21','Color temperature':'2700 K','Lumens':'1,600','Wattage equivalent':'100 W','Dimmable':'Yes','Pack size':'4'}]]),
f('candelabra','lighting','Light bulbs','candle LED bulb E14 candelabra','Brightlane',[
 ['LD-EL-30612','LED candelabra B11 bulb, 40 W equivalent, soft white, E12 base (6-pack)',1497,{'Bulb base':'E12','Shape':'B11','Color temperature':'2700 K','Lumens':'300','Wattage equivalent':'40 W','Dimmable':'Yes','Pack size':'6'},{flat:1}],
 ['LD-EL-30615','LED candelabra B11 bulb, 40 W equivalent, daylight, E12 base (6-pack)',1197,{'Bulb base':'E12','Shape':'B11','Color temperature':'5000 K','Lumens':'300','Wattage equivalent':'40 W','Dimmable':'Yes','Pack size':'6'},{flat:1}]]),
f('floodBulb','lighting','Light bulbs','LED reflector lamp PAR','Brightlane',[
 ['LD-EL-30640','LED BR30 flood bulb, 65 W equivalent, soft white, E26 base (6-pack)',1997,{'Bulb base':'E26','Shape':'BR30','Color temperature':'2700 K','Lumens':'650','Wattage equivalent':'65 W','Dimmable':'Yes','Pack size':'6'}]]),
f('vanityLight','lighting','Wall lights','bathroom wall lamp light fixture','Brightlane',[
 ['LD-EL-31010','3-light vanity fixture, brushed nickel, frosted glass, E26',7900,{'Lights':'3','Bulb base':'E26','Width':'24 in','Finish':'Brushed nickel'},{fits:['LD-EL-30551']}]]),
f('pendant','lighting','Ceiling lights','pendant lamp','Brightlane',[
 ['LD-EL-31110','1-light pendant, 12 in metal shade, matte black, E26',5900,{'Lights':'1','Bulb base':'E26','Width':'12 in','Finish':'Matte black'},{fits:['LD-EL-30551']}]]),
f('floodlight','lighting','Outdoor lighting','LED floodlight outdoor','Brightlane',[
 ['LD-EL-31210','LED motion-sensor security light, 2-head, 2,000 lumens',4900,{'Lumens':'2,000','Motion range':'70 ft','Color temperature':'5000 K','Rating':'Wet location'}]]),
f('flashlight','lighting','Flashlights','flashlight torch','Brightlane',[
 ['LD-EL-31310','LED flashlight, 350 lumens, 3 AAA',1497,{'Lumens':'350','Batteries':'3 AAA','Material':'Aluminum'}]]),
// Electrical
f('outlet','electrical','Outlets and switches','electrical outlet NEMA 5-15 receptacle','Voltmere',[
 ['LD-EC-33010','15 A tamper-resistant duplex outlet, white (10-pack)',1198,{'Amperage':'15 A','Type':'Duplex','Color':'White','Pack size':'10'}],
 ['LD-EC-33011','15 A GFCI outlet, self-test, white',2097,{'Amperage':'15 A','Type':'GFCI','Color':'White'}]]),
f('lightSwitch','electrical','Outlets and switches','light switch wall','Voltmere',[
 ['LD-EC-33020','15 A single-pole rocker switch, white (3-pack)',897,{'Amperage':'15 A','Type':'Single pole','Color':'White','Pack size':'3'}],
 ['LD-EC-33021','LED dimmer switch, single pole / 3-way, white',2497,{'Load':'150 W LED','Type':'Dimmer','Color':'White'}]]),
f('extensionCord','electrical','Extension cords','extension cord power','Voltmere',[
 ['LD-EC-33110','25 ft outdoor extension cord, 14/3, orange',2497,{'Length':'25 ft','Gauge':'14/3','Amperage':'15 A','Use':'Outdoor'}],
 ['LD-EC-33111','50 ft outdoor extension cord, 12/3, orange',5497,{'Length':'50 ft','Gauge':'12/3','Amperage':'15 A','Use':'Outdoor'}]]),
f('powerStrip','electrical','Surge protectors','power strip surge','Voltmere',[
 ['LD-EC-33120','6-outlet surge protector, 4 ft cord, 900 J',1597,{'Outlets':'6','Cord length':'4 ft','Surge rating':'900 J'}]]),
f('wireNuts','electrical','Wiring','twist-on wire connector','Voltmere',[
 ['LD-EC-33210','Twist-on wire connector assortment (158-pack)',998,{'Pack size':'158','Wire range':'22 to 8 AWG'}]]),
f('batteries','electrical','Batteries','AA batteries alkaline','Voltmere',[
 ['LD-EC-33310','AA alkaline battery (24-pack)',1397,{'Size':'AA','Chemistry':'Alkaline','Pack size':'24'}],
 ['LD-EC-33311','9V alkaline battery (4-pack)',1197,{'Size':'9V','Chemistry':'Alkaline','Pack size':'4'},{fits:['LD-EC-33410']}]]),
f('smokeAlarm','electrical','Fire safety','smoke detector','Voltmere',[
 ['LD-EC-33410','Photoelectric smoke alarm, 9V battery',1897,{'Sensor':'Photoelectric','Power':'9V battery','Life':'10 years'},{fits:['LD-EC-33311']}],
 ['LD-EC-33411','Smoke and CO alarm, 10-year sealed battery',4497,{'Sensor':'Photoelectric + CO','Power':'Sealed lithium','Life':'10 years'}]]),
// Plumbing
f('faucet','plumbing','Kitchen faucets','kitchen faucet','Rillwater',[
 ['LD-PL-40227','Single-handle pull-down kitchen faucet, stainless',14900,{'Mounting holes':'1 or 3','Spout reach':'9.5 in','Flow rate':'1.8 gpm','Connections':'3/8 in compression','Finish':'Stainless'},{flat:1,fits:['LD-PL-41310']}]]),
f('bathFaucet','plumbing','Bathroom faucets','bathroom sink faucet tap','Rillwater',[
 ['LD-PL-40310','4 in centerset bathroom faucet, brushed nickel',6900,{'Mounting holes':'3','Center to center':'4 in','Flow rate':'1.2 gpm','Finish':'Brushed nickel'},{fits:['LD-PL-41310']}]]),
f('showerHead','plumbing','Showers','shower head','Rillwater',[
 ['LD-PL-40410','5-spray fixed shower head, 1.8 gpm, chrome',3497,{'Thread size':'1/2 in NPT','Flow rate':'1.8 gpm','Sprays':'5','Finish':'Chrome'}]]),
f('toilet','plumbing','Toilets','toilet bathroom flush','Rillwater',[
 ['LD-PL-40510','Two-piece elongated toilet, 1.28 gpf, 12 in rough-in, white',17900,{'Rough-in':'12 in','Bowl':'Elongated','Flush':'1.28 gpf','Color':'White','Weight':'88 lb'},{bulky:1}]]),
f('toiletFlapper','plumbing','Toilet repair','toilet cistern flush valve','Rillwater',[
 ['LD-PL-40610','Toilet flapper, 2 in, universal',698,{'Size':'2 in','Fits':'Most 2-piece toilets'},{fits:['LD-PL-40510']}],
 ['LD-PL-40611','Toilet flapper, 3 in, universal',897,{'Size':'3 in','Fits':'Most 1.28 gpf 2-piece toilets'}]]),
f('caulk','plumbing','Caulk and sealants','caulking gun silicone sealant','Tideline',[
 ['LD-PL-41102','Silicone kitchen and bath caulk, white, 10.1 oz',748,{'Color':'White','Size':'10.1 oz','Material':'100% silicone','Water-ready':'30 minutes'},{flat:1}],
 ['LD-PL-41103','Silicone kitchen and bath caulk, clear, 10.1 oz',748,{'Color':'Clear','Size':'10.1 oz','Material':'100% silicone','Water-ready':'30 minutes'}]]),
f('teflonTape','plumbing','Caulk and sealants','PTFE thread seal tape','Tideline',[
 ['LD-PL-41110','PTFE thread seal tape, 1/2 x 520 in (3-pack)',298,{'Width':'1/2 in','Length':'520 in','Pack size':'3'}]]),
f('pvcPipe','plumbing','Pipe and fittings','PVC pipe fittings','Rillwater',[
 ['LD-PL-41210','PVC pipe, 1-1/2 in x 2 ft, schedule 40',697,{'Diameter':'1-1/2 in','Length':'2 ft','Schedule':'40'}]]),
f('supplyLine','plumbing','Pipe and fittings','braided hose plumbing connector','Rillwater',[
 ['LD-PL-41310','Braided faucet supply line, 3/8 in x 1/2 in FIP x 20 in',797,{'Thread size':'1/2 in FIP','Inlet':'3/8 in compression','Length':'20 in'},{fits:['LD-PL-40227','LD-PL-40310']}]]),
f('plunger','plumbing','Drain care','toilet plunger','Rillwater',[
 ['LD-PL-41410','Toilet plunger with flange, 6 in cup',997,{'Cup':'6 in','Type':'Flange'}]]),
f('pipeWrench','plumbing','Plumbing tools','pipe wrench','Oxbow',[
 ['LD-PL-41510','14 in pipe wrench, cast iron',2597,{'Length':'14 in','Jaw capacity':'2 in','Material':'Cast iron'}]]),
// Appliances and filtration
f('pitcher','appliances','Water filtration','water filter pitcher jug','Clearbay',[
 ['LD-AP-50380','Water filter pitcher, 10-cup, with 1 filter cartridge',3297,{'Capacity':'10 cups','Filter life':'2 months / 40 gal','Certified':'NSF 42'},{days:90}]]),
f('airfilter','heating-cooling','Air filters','HVAC furnace air filter','Airwell',[
 ['LD-AP-50601','Furnace air filter, MERV 11, 16 x 25 x 1 in (4-pack)',4498,{'Filter size':'16 x 25 x 1 in','MERV':'11','Replace':'Every 90 days','Pack size':'4'},{flat:1}],
 ['LD-AP-50602','Furnace air filter, MERV 11, 16 x 20 x 1 in (4-pack)',4298,{'Filter size':'16 x 20 x 1 in','MERV':'11','Replace':'Every 90 days','Pack size':'4'}],
 ['LD-AP-50603','Furnace air filter, MERV 11, 20 x 25 x 1 in (4-pack)',4698,{'Filter size':'20 x 25 x 1 in','MERV':'11','Replace':'Every 90 days','Pack size':'4'}],
 ['LD-AP-50604','Furnace air filter, MERV 8, 16 x 25 x 1 in (4-pack)',2998,{'Filter size':'16 x 25 x 1 in','MERV':'8','Replace':'Every 90 days','Pack size':'4'}]]),
f('spaceHeater','heating-cooling','Space heaters','electric space heater','Airwell',[
 ['LD-HC-51010','Ceramic space heater, 1,500 W, thermostat and tip-over shutoff',4997,{'Power':'1,500 W','Heats':'150 sq ft','Safety':'Tip-over shutoff'}]]),
f('boxFan','heating-cooling','Fans','box fan electric','Airwell',[
 ['LD-HC-51110','20 in box fan, 3 speeds, white',2497,{'Blade diameter':'20 in','Speeds':'3','Color':'White'}]]),
f('weatherstrip','heating-cooling','Weatherproofing','weatherstripping door seal','Tideline',[
 ['LD-HC-51210','Foam weatherstrip tape, 3/8 x 1/2 in x 17 ft',597,{'Width':'1/2 in','Thickness':'3/8 in','Length':'17 ft'}]]),
// Building materials
f('lumber2x4','building','Lumber','lumber stack 2x4 boards','Life Depot Pro',[
 ['LD-BM-60010','2 x 4 in x 8 ft stud, kiln-dried whitewood',398,{'Nominal size':'2 x 4 in','Length':'8 ft','Species':'Whitewood','Weight':'9 lb'},{ship:0}],
 ['LD-BM-60011','2 x 6 in x 8 ft, pressure-treated pine',898,{'Nominal size':'2 x 6 in','Length':'8 ft','Species':'Treated pine','Weight':'22 lb'},{ship:0}]]),
f('plywood','building','Plywood','plywood sheets','Life Depot Pro',[
 ['LD-BM-60110','Sanded plywood, 1/2 in x 4 x 8 ft',4498,{'Thickness':'1/2 in','Size':'4 x 8 ft','Grade':'BCX','Weight':'45 lb'},{bulky:1}]]),
f('drywall','building','Drywall','drywall gypsum board','Life Depot Pro',[
 ['LD-BM-60210','Gypsum wallboard, 1/2 in x 4 x 8 ft',1548,{'Thickness':'1/2 in','Size':'4 x 8 ft','Weight':'39 lb'},{bulky:1}]]),
f('jointCompound','building','Drywall','drywall joint compound plaster','Tideline',[
 ['LD-BM-60220','All-purpose joint compound, 4.5 gal',2198,{'Size':'4.5 gal','Type':'Ready-mixed','Weight':'61 lb'},{ship:0}]]),
f('concreteMix','building','Concrete','cement bags concrete mix','Life Depot Pro',[
 ['LD-BM-60310','Concrete mix, 60 lb bag',577,{'Weight':'60 lb','Strength':'4,000 psi','Yield':'0.45 cu ft'},{ship:0}],
 ['LD-BM-60311','Fast-setting concrete mix, 50 lb bag',777,{'Weight':'50 lb','Strength':'4,000 psi','Yield':'0.375 cu ft','Set time':'20-40 minutes'},{ship:0}]]),
f('insulation','building','Insulation','fiberglass insulation roll','Life Depot Pro',[
 ['LD-BM-60410','R-13 fiberglass insulation roll, 15 in x 32 ft',2698,{'R-value':'13','Width':'15 in','Length':'32 ft'},{ship:0}]]),
f('brick','building','Masonry','red bricks','Life Depot Pro',[
 ['LD-BM-60510','Clay brick, 8 x 2-1/4 x 4 in, red',78,{'Size':'8 x 2-1/4 x 4 in','Color':'Red','Weight':'4.5 lb'},{ship:0}]]),
f('duckTape','building','Tapes and glues','duct tape roll','Tideline',[
 ['LD-BM-60610','Duct tape, 1.88 in x 55 yd, silver',897,{'Width':'1.88 in','Length':'55 yd','Color':'Silver'}]]),
f('woodGlue','building','Tapes and glues','wood glue bottle','Tideline',[
 ['LD-BM-60620','Interior/exterior wood glue, 16 oz',797,{'Size':'16 oz','Water resistance':'Type II'}]]),
// Flooring
f('laminate','flooring','Laminate','laminate flooring wood','Marrow & Pine',[
 ['LD-FL-62010','Water-resistant laminate plank, honey oak, 8 mm (21.3 sq ft/case)',4899,{'Thickness':'8 mm','Color':'Honey oak','Coverage':'21.3 sq ft/case','Wear rating':'AC4'},{ship:0}]]),
f('vinylPlank','flooring','Vinyl plank','vinyl flooring','Marrow & Pine',[
 ['LD-FL-62110','Click-lock vinyl plank, weathered gray, 20 mil (18.7 sq ft/case)',6099,{'Wear layer':'20 mil','Color':'Weathered gray','Coverage':'18.7 sq ft/case','Waterproof':'Yes'},{ship:0}]]),
f('ceramicTile','flooring','Tile','ceramic floor tiles','Marrow & Pine',[
 ['LD-FL-62210','Matte porcelain tile, 12 x 24 in, stone gray (15.6 sq ft/case)',3799,{'Size':'12 x 24 in','Color':'Stone gray','Coverage':'15.6 sq ft/case','Weight':'63 lb'},{ship:0}]]),
f('grout','flooring','Tile','grout tile floor installation','Tideline',[
 ['LD-FL-62220','Sanded grout, 10 lb, bright white',1698,{'Weight':'10 lb','Color':'Bright white','Joint width':'1/8 to 1/2 in'}]]),
f('areaRug','flooring','Rugs','area rug carpet','Marrow & Pine',[
 ['LD-FL-62310','Indoor/outdoor area rug, 5 x 7 ft, navy stripe',8900,{'Size':'5 x 7 ft','Material':'Polypropylene','Color':'Navy'}]]),
f('doormat','flooring','Rugs','doormat coir','Marrow & Pine',[
 ['LD-FL-62320','Coir door mat, 18 x 30 in',1997,{'Size':'18 x 30 in','Material':'Coir'}]]),
// Outdoors
f('mower','outdoors','Lawn mowers','lawn mower push','Fernhollow',[
 ['LD-OD-70010','20V 16 in cordless push mower kit',24900,{'Cutting width':'16 in','Battery platform':'Fernhollow 20V','Cutting heights':'6'},{bulky:1}]]),
f('leafBlower','outdoors','Outdoor power','leaf blower','Ironjay',[
 ['LD-OD-70110','20V cordless leaf blower kit with two 2.0 Ah batteries',13900,{'Voltage':'20 V','Battery platform':'Ironjay 20V','Air speed':'100 mph'},{fits:['LD-TL-11810']}]]),
f('gardenHose','outdoors','Watering','garden hose','Fernhollow',[
 ['LD-OD-70210','50 ft garden hose, 5/8 in',2997,{'Length':'50 ft','Diameter':'5/8 in','Thread size':'3/4 in GHT'},{fits:['LD-OD-70220']}]]),
f('sprinkler','outdoors','Watering','lawn sprinkler','Fernhollow',[
 ['LD-OD-70220','Oscillating sprinkler, 3,600 sq ft',1997,{'Coverage':'3,600 sq ft','Thread size':'3/4 in GHT'},{fits:['LD-OD-70210']}]]),
f('shovel','outdoors','Garden tools','garden shovel spade','Fernhollow',[
 ['LD-OD-70310','Round-point digging shovel, 48 in fiberglass handle',2297,{'Handle':'48 in fiberglass','Blade':'Round point'}]]),
f('rake','outdoors','Garden tools','garden rake leaf','Fernhollow',[
 ['LD-OD-70320','Leaf rake, 24 in, poly tines',1597,{'Width':'24 in','Tines':'Poly'}]]),
f('pruners','outdoors','Garden tools','secateurs pruning shears','Fernhollow',[
 ['LD-OD-70330','Bypass pruner, 3/4 in cut',1497,{'Cut capacity':'3/4 in','Type':'Bypass'}]]),
f('wheelbarrow','outdoors','Garden tools','wheelbarrow','Fernhollow',[
 ['LD-OD-70340','6 cu ft steel wheelbarrow',9900,{'Capacity':'6 cu ft','Tray':'Steel','Weight':'38 lb'},{bulky:1}]]),
f('pottingSoil','outdoors','Soil and mulch','potting soil compost','Fernhollow',[
 ['LD-OD-70410','All-purpose potting mix, 2 cu ft',1697,{'Size':'2 cu ft','Feeds':'6 months'},{ship:0}]]),
f('grassSeed','outdoors','Lawn care','grass seed lawn sowing','Fernhollow',[
 ['LD-OD-70420','Sun and shade grass seed, 7 lb',3497,{'Weight':'7 lb','Coverage':'2,800 sq ft'}]]),
f('planter','outdoors','Planters','terracotta flower pot','Fernhollow',[
 ['LD-OD-70430','Terra cotta pot, 12 in',1297,{'Diameter':'12 in','Material':'Terra cotta'},{ship:0}]]),
f('snowShovel','outdoors','Snow','snow shovel','Fernhollow',[
 ['LD-OD-70510','Snow shovel, 18 in poly blade',2197,{'Blade width':'18 in','Material':'Poly'}]]),
f('grill','outdoors','Grills','gas grill barbecue','Fernhollow',[
 ['LD-OD-70610','3-burner propane grill, 36,000 BTU',29900,{'Burners':'3','Heat output':'36,000 BTU','Cooking area':'475 sq in'},{bulky:1}]]),
// Storage
f('storageTote','storage','Bins','plastic storage box container','Stackwell',[
 ['LD-ST-80010','27 gal storage tote with lid',1298,{'Capacity':'27 gal','Color':'Black/yellow'},{ship:0}]]),
f('shelvingUnit','storage','Shelving','metal shelving unit rack','Stackwell',[
 ['LD-ST-80110','5-tier steel shelving unit, 36 x 72 x 18 in',11900,{'Tiers':'5','Size':'36 x 72 x 18 in','Load rating':'800 lb per shelf'},{bulky:1}]]),
f('pegboard','storage','Garage organization','pegboard tools','Stackwell',[
 ['LD-ST-80210','Steel pegboard panel, 16 x 32 in, with 20 hooks',3997,{'Size':'16 x 32 in','Hooks':'20'}]]),
f('movingBoxes','storage','Moving supplies','cardboard boxes stack','Stackwell',[
 ['LD-ST-80310','Medium moving box, 18 x 18 x 16 in',198,{'Size':'18 x 18 x 16 in','Load rating':'65 lb'},{ship:0}]]),
f('coatHooks','storage','Closet','coat hook wall','Stackwell',[
 ['LD-ST-80410','5-hook wall rack, 24 in, white and nickel',2297,{'Hooks':'5','Width':'24 in','Load rating':'50 lb'}]]),
f('trashCan','storage','Trash cans','trash can bin wheeled','Stackwell',[
 ['LD-ST-80510','32 gal wheeled trash can with lid',2997,{'Capacity':'32 gal','Wheels':'2'},{ship:0}]])
];
