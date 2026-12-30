'use strict';
// Fictional menu. Prices are cents before VAT. Labels are fixture data only.
function orchardMenu(districts){
 const products=[];
 const fruit=[['apple','Apple slices',0],['berries','Summer berries',125]];
 const drink=[['juice','Pressed apple',0],['coffee','Cold brew',150]];
 const side=[['leaves','Garden leaves',0],['slaw','Apple slaw',75]];
 const group=(name,list)=>({name,options:list.map(([id,name,extra])=>({id,name,extra}))});
 const morning=[group('Fruit',fruit),group('Drink',drink)];
 const picnic=[group('Side',side),group('Drink',drink)];
 const breakfast=['breakfast'],lunch=['lunch'],both=[...breakfast,...lunch];
 function section(category,periods,rows,vat_bps=0){
  for(const [id,name,cents,description,tags,allergens,extra] of rows){
   products.push({id,name,cents,category,description,tags:tags.split(' '),allergens,periods,districts,vat_bps,...extra});
  }
 }
 section('Morning boxes',breakfast,[
  ['sunrise','Sunrise box',975,'Oat pot, fruit and a drink','V','Oats, milk',{groups:morning}],
  ['early','Early bird box',1125,'Egg roll with fruit and a drink','V','Wheat, egg, milk',{groups:morning}],
  ['brunch','Brunch for two',1975,'Two rye rolls with a shared fruit and drink selection','V','Rye, egg',{groups:morning}],
  ['crates','Bakery selection',2100,'Four croissants and four jam rolls','V','Wheat, milk, egg'],
  ['board','Fruit board',1650,'Sliced melon, pear and grapes for four','VE GF DF','None listed']
 ]);
 section('Breakfast',breakfast,[
  ['oats','Apple oat pot',425,'Cinnamon oats with grated apple','VE DF','Oats'],
  ['roll','Breakfast roll',625,'Scrambled egg and chives on a soft roll','V','Wheat, milk, egg'],
  ['rye','Seeded rye toast',395,'Avocado and toasted pumpkin seeds','VE DF','Rye'],
  ['yogurt','Honey yoghurt',410,'Greek yoghurt with pear compote','V GF','Milk'],
  ['bun','Cardamom bun',320,'Hand-rolled sweet bun with citrus glaze','V','Wheat, milk, egg']
 ]);
 section('Lunch boxes',lunch,[
  ['garden','Garden lunch',1275,'Lemon garden wrap with a side and drink','V','Wheat, milk',{groups:picnic}],
  ['market-box','Market lunch',1350,'Cheddar baguette with a side and drink','V','Wheat, milk',{groups:picnic}],
  ['field','Field lunch',1475,'Roast chicken roll with a side and drink','DF','Wheat, mustard',{groups:picnic}],
  ['duo','Lunch for two',2400,'Two squash bowls and two pears','VE GF DF','Sesame'],
  ['mezze','Mezze box',1075,'Flatbread, beet dip and grilled peppers','VE DF','Wheat, sesame']
 ]);
 section('Sandwiches',lunch,[
  ['wrap','Lemon garden wrap',700,'Lemon dressing, cucumber and garden herbs','V','Wheat, milk',{section:'Wraps'}],
  ['falafel','Falafel wrap',725,'Crisp chickpeas, tahini and pickles','VE DF','Wheat, sesame',{section:'Wraps'}],
  ['brie','Brie roll',685,'Brie, pear and rocket','V','Wheat, milk',{section:'Rolls'}],
  ['chicken','Roast chicken roll',765,'Chicken, mustard and watercress','DF','Wheat, mustard',{section:'Rolls'}],
  ['cheese','Cheddar baguette',675,'Mature cheddar with apple chutney','V','Wheat, milk',{section:'Baguettes'}]
 ]);
 section('Sharing trays',lunch,[
  ['tray','Meadow picnic tray',2450,'Four filled rolls with fresh leaves','V','Wheat, milk',{districts:['E14']}],
  ['dip','Garden dips',1275,'Three dips with flatbread for four','VE DF','Wheat, sesame'],
  ['wedges','Herbed potatoes',1350,'Rosemary wedges for four','VE GF DF','None listed'],
  ['tarts','Tomato tartlets',1675,'Six basil and tomato tartlets','V','Wheat, milk, egg'],
  ['skewers','Citrus skewers',1875,'Eight lemon chicken skewers','GF DF','Mustard']
 ]);
 section('Salads',lunch,[
  ['bowl','Roasted squash bowl',850,'Squash with lentils and tahini','VE GF DF','Sesame',{sold_out:['2026-06-10']}],
  ['leaf','Orchard leaves',775,'Rocket, sliced pear and walnuts','VE GF DF','Walnuts'],
  ['grain','Herb grain salad',745,'Bulgur, parsley and mint','VE DF','Wheat'],
  ['slaw','Red cabbage slaw',425,'Apple and red cabbage with cider dressing','VE GF DF','None listed'],
  ['beet','Beetroot salad',825,'Beetroot, feta and dill','V GF','Milk']
 ]);
 section('Sweet bites',both,[
  ['brownie','Cocoa brownie',310,'Dark chocolate and sea salt','V','Milk, wheat, egg'],
  ['cake','Lemon loaf',330,'Lemon sponge with poppy seeds','V','Wheat, milk, egg'],
  ['jam','Jam square',275,'Berry jam and oat crumble','VE DF','Oats'],
  ['cookie','Ginger biscuit',220,'Molasses and ground ginger','VE DF','Wheat'],
  ['pudding','Vanilla pudding',385,'Vanilla custard with berry sauce','V GF','Milk, egg']
 ]);
 section('Snacks',both,[
  ['pear','Orchard pear',125,'A whole ripe pear','VE GF DF','None listed',{prices:[{area:'E14',period:'lunch',cents:150}]}],
  ['carrots','Carrot sticks',260,'Crunchy carrots and hummus','VE GF DF','Sesame'],
  ['olive','Rosemary olives',295,'Green olives in herb oil','VE GF DF','None listed'],
  ['chips','Sea salt crisps',175,'Small bag of salted potato crisps','VE GF DF','None listed',{vat_bps:2000}],
  ['nuts','Toasted almonds',255,'Smoked paprika and sea salt','VE GF DF','Almonds']
 ]);
 section('Drinks',both,[
  ['lime','Sparkling lime',215,'Fresh lime and sparkling water','VE GF DF','None listed'],
  ['tea','Iced hibiscus tea',267,'Hibiscus and mint over ice','VE GF DF CF','None listed'],
  ['water','Still water',150,'500 ml bottle','VE GF DF CF','None listed',{vat_bps:0}],
  ['apple','Pressed apple',310,'Cloudy apple juice, 250 ml','VE GF DF CF','None listed'],
  ['brew','Cold brew',365,'Black coffee over ice','VE GF DF','None listed']
 ],2000);
 return products;
}
module.exports={orchardMenu};
