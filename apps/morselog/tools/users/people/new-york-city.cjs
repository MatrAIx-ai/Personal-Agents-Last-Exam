'use strict';
// New York City. See ../person.cjs for what each field does and ../language.cjs for the notation. Everyone here is invented.
module.exports = [
{
  // Upper West Side, retired bookkeeper, kosher home. Meticulous, dry. No phone on Shabbat: Friday night and Saturday are entered after dark.
  name: 'Miriam Adler', city: 'nyc', sex: 'f', born: '1955-02-17', cm: 158, act: 'moderate', honest: .97, work: 'none', shabbat: true, full: true,
  traits: {diet: 'kosher', culture: 'Ashkenazi Jewish', goal: 'maintain weight, lower LDL', condition: 'high cholesterol, osteopenia', habits: 'logs as she eats, enters Shabbat after dark'},
  out: ['b .5 wd !passover | dd_everything 1!; cream_cheese 1; dd_coffee 1!', 'b 1.4 >2025-11 !passover | cream_wheat 1; banana .5; walnuts 8-12g; coffee 1', 'b 1 >2026-05 | kefir .75; raspberries 60-90g; c:seeded 1; coffee 1', 'l 1 >2025-05 !passover | sardines 1; matzo 1; tomato 3; pickles 1', 'l 1 >2026-03 | quinoa .75; chickpeas .5; cucumber .75; olive_oil 1; feta 20g', 'l 1 hot | egg_salad .33; c:seeded 1; plum 2', 'l .6 >2026-01 !passover | falafel 3; pita .5; tahini 1; tabbouleh .5', 'd 1 >2025-04 !fri | trout 1; potato_boiled .75; beets .5', 'd 1.2 >2025-09 !fri !passover | stuffed_pepper 1; rice_brown .5; side_salad 1', 'd 1 >2026-02 !fri | cod 1; cauliflower 1; olive_oil 1; potato_roast .5', 'd .8 >2026-04 !fri !passover | eggplant_parm .75; side_salad 1', 'd .8 sun,wed !passover cold | stuffed_cabbage 2; rice .5', 's 1.4 >2025-07 pm | peach 1 / grapefruit .5 / kiwi 2', 's 1 >2025-10 ev !passover | rice_pudding 1', 's 1 >2026-02 | pistachios 14-18g'],
  never: 'pork shellfish', spans: [['2025-01-05', null, .94]], streak: 20, gaps: [['2025-04-13', '2025-04-14'], ['2025-09-23', '2025-09-24'], ['2025-10-02', '2025-10-02'], ['2026-04-02', '2026-04-03'], ['2026-09-12', '2026-09-13'], ['2026-09-21', '2026-09-21']],
  lb: [['2025-01-05', 141.5], ['2025-06-15', 138], ['2025-12-20', 137.2], ['2026-01-20', 139], ['2026-11-18', 136.4]],
  times: {b: '7:15-7:50 8:00-8:45', l: '12:30-13:10', d: '18:00-18:40'}, style: {live: 9, night: 1, morning: 0}, slots: {b: .93, l: .85, d: .92, s: .7}, snack: {am: .12, pm: .6, ev: .45}, edits: .03, complete: .82,
  phases: {statin: ['2025-05-14', null]}, set: {highlighted: ['calcium', 'vitamin_d', 'fiber', 'saturated', 'cholesterol', 'protein', 'potassium', 'vitamin_k'], carbs: 'total', energy: {baseline: 'light'}, water: {unit: 'fl oz', goal_ml: 1500, sizes_ml: [237]}},
  foods: {
    chicken_soup: 'Chicken Soup with One Matzo Ball (mine)|soups-sauces|bowl=420|210 15 17 9 1.5 3 640 2.2',
    brisket: 'Brisket, Onions and Carrots|beef|slice with onions=130|290 27 6 17 1 3 390 6.4',
    whitefish: 'Whitefish Salad (appetizing counter)|fish-seafood|1/4 cup=60|150 8 1 12.5 0 .5 410 1.9',
    mandelbrot: 'Mandelbrot, My Mother\'s|baked-goods|piece=18|82 1.4 10 4.2 .4 4.6 25 .5',
    kugel: 'Noodle Kugel, Dairy|meals-sides|square=150|310 10 41 12 1 17 260 6.5',
    cholent: 'Cholent (parve pot, small bowl)|legumes|small bowl=250|320 16 48 7 10 4 480 1.1',
    seeded: 'Seeded Rye from the Bakery|baked-goods|slice=36|92 3.2 17 1.2 2.1 .8 205 .2',
    honey_cake: 'Honey Cake (Rosh Hashanah)|sweets|slice=70|235 3 41 7 .8 25 160 1',
    calcium_chew: 'Calcium Chew 500 mg|snacks|chew=6|20 0 4 .5 0 3 5 .3|calcium 500, vitamin_d 12.5'
  },
  recipes: {
    lentil: ['Red Lentil Soup with Lemon|6|lentils 3; carrots_raw 3; onion 1; olive_oil 2; tomato 6; broth 5', '@2026-02-08 Red Lentil Soup, Less Oil|6|lentils 3; carrots_raw 4; onion 1; olive_oil 1; tomato 6; broth 5; celery 80g'],
    fish: 'Salmon Loaf|4|salmon 420g; egg 2; onion .5; matzo 2; carrots_raw 1',
    tsimmes: 'Tsimmes|6|sweet_potato 3; carrots_raw 6; prunes 12; honey 1',
    farfel: 'Kasha Varnishkes|4|buckwheat 2; pasta 2; onion 1; mushrooms 1; olive_oil 2'
  },
  menu: {
    b: ['4 !passover | oatmeal 1; blueberries 60-90g / raisins .25; walnuts 8-14g; milk_1 .5; coffee 1', '2.5 !passover | yog_greek 1; strawberries 90-140g / blueberries 70-100g; cereal_bran .5; coffee 1; milk_1 .25', '2 !passover wd | c:seeded 1; cottage .5; tomato 2; cucumber .5; coffee 1; milk_1 .25',
      '1.8 sun !passover | bagel .5; lox 40-55g; cream_cheese 1; tomato 2; onion .1; coffee 2; milk_1 .25', '2 sat | c:mandelbrot 2; coffee 1; milk_1 .25; orange 1 ?40', '6 passover | matzo 1; egg_scr 2; jam .5; coffee 1; milk_1 .25', '3 passover | yog_plain .75; walnuts 14g; banana 1; coffee 1'],
    l: ['3 !passover | r:lentil 1-1.5; c:seeded 1; side_salad 1; vinaigrette .5', '2 !passover | tuna_can 1; mayo .5; celery 40g; c:seeded 1; apple_s 1', '2 | egg 2; side_salad 1.5; vinaigrette 1; cottage .5; matzo 1', '1.6 !passover wd | c:whitefish 1; c:seeded 1; cucumber .75; tomato 3',
      '1.4 cold | soup_veg 1.5; grilled_cheese .5 ?60; pear 1', '6 sat !passover | c:cholent 1; challah 1; beets .5; r:tsimmes .5 ?50', '1.2 hot | cottage 1; cantaloupe 1 / peach 1; crackers_ww 5', '1 passover | r:fish 1; cucumber 1; r:tsimmes .5', '.6 !passover !fri | c:kugel 1; side_salad 1'],
    d: ['9 fri !passover | c:chicken_soup 1; challah 1,1,2; *chicken_thigh 1-2; r:tsimmes .5-1; broccoli 1 | left', '1.5 passover | c:chicken_soup 1; c:brisket 1; asparagus .75; potato_boiled .75', '3 !fri | salmon 110-140g; sweet_potato .5-1; asparagus .75 / broccoli 1; olive_oil .5', '2 !fri !passover | r:farfel 1; r:fish 1; side_salad 1; vinaigrette .5',
      '2 !fri | chicken_breast_g .75-1; quinoa .75; green_beans 1; olive_oil .5', '1.6 !fri !passover | pasta_ww 1; marinara .5; parmesan 2; side_salad 1; vinaigrette .5', '1.4 sun,mon cold !passover | c:brisket 1; buckwheat .75; carrots .75; wine_red .5 ?30', '1.2 !fri !passover | omelet_cheese 2; mushrooms .5; c:seeded 1; tomato 3', '.8 !fri | gefilte 1; beets .5; potato_boiled 1; side_salad 1', '.7 !fri !passover | veg_burger 1; coleslaw .25; pickles 1'],
    s: ['4 | c:calcium_chew 1!; apple_s 1 / pear 1 / orange 1', '2 ev !passover | tea 1; c:mandelbrot 1-2', '2 pm | almonds 15-22g', '1.5 ev | tea_herbal 1; choc_dark 1', '1.2 | yog_low .5; walnuts 6-10g', '1 hot | cherries .75 / plum 2', '.6 ev !passover | popcorn 3']
  },
  special: {rosh_hashanah: {d: 'c:chicken_soup 1; c:brisket 1; r:tsimmes 1; challah 2; apple_s .5; honey .5', s: 'c:honey_cake 1; tea 1'}, seder: {d: 'matzo 2; c:chicken_soup 1; c:brisket 1; r:tsimmes .5; wine_red 1; egg 1'}, thanksgiving: {d: 'turkey_roast 2; stuffing .5; cranberry_sauce .15; green_beans 1; r:tsimmes .5', s: 'c:mandelbrot 2; tea 1'},
    '2025-12-14': {s: 'potato_pancake 2; applesauce .25; tea 1'}},
  travel: [{from: '2025-07-20', to: '2025-07-29', rate: .7, b: ['yog_low .75; peach 1; coffee 1', 'bagel 1; cream_cheese 1; coffee 1'], l: ['tuna_sand 1; pickles 1', 'egg_salad .5; crackers_ww 6; tomato 3'], d: ['salmon_grilled 1; corn_cob .75; side_salad 1; vinaigrette 1', 'chicken_breast_g 1; potato_salad .3; side_salad 1']}],
  sick: [['2026-01-12', '2026-01-16']],
  weigh: {p: .16, unit: 'lb', day: 'mon', at: '7:00-7:25', round: .2, sd: .25}, read: {blood_pressure: {p: .05, v: [['2025-01-05', 128, 74], ['2026-11-18', 125, 72]], pulse: 66, dev: 'Upper-arm cuff'}, steps: {p: .3, v: 5200, sd: 1500, dev: 'Pedometer watch', from: '2025-09-10'}},
  labs: [['2025-01-23', 'cholesterol_total 248, ldl_cholesterol 161, hdl_cholesterol 62, triglycerides 126, vitamin_d_25oh 22'], ['2025-07-31', 'cholesterol_total 201, ldl_cholesterol 118, hdl_cholesterol 63, triglycerides 101, vitamin_d_25oh 34'], ['2026-02-05', 'cholesterol_total 192, ldl_cholesterol 109, hdl_cholesterol 64, triglycerides 95'], ['2026-08-13', 'cholesterol_total 186, ldl_cholesterol 102, hdl_cholesterol 66, triglycerides 92, vitamin_d_25oh 38, tsh 2.4']],
  exercise: ['.62 mon,tue,wed,thu,sun | 17190 30-45 | 10:00-11:15', '.55 tue,thu >2025-09-09 | "Bone Builders class at the Y" 45 | 9:30-9:40 | 110-140', '.3 wed cold | 15670 40 | 14:00-14:20'],
  water: {p: .55, n: [3, 5], sizes: [237], from: '2026-06-15', to: '2026-09-15'},
  targets: [['2025-01-05', 'Dr. says LDL first, then we talk about pills. Saturated fat down, fiber up.', 'kcal 1600; saturated <13; fiber >24'], ['2025-02-02', 'Bone scan: calcium 1,200 from food and one chew.', 'calcium >1200; vitamin_d >20'], ['2025-05-14', 'Started the statin. Keeping the diet anyway.', 'saturated <12; cholesterol <250'], ['2026-03-01', 'A little more protein for the bones and the class.', 'protein >68; kcal 1650']],
  goals: [['2025-01-05', '138 lb .3/wk']], meals: ['Weekday oatmeal = oatmeal 1; blueberries 75g; walnuts 10g; milk_1 .5; coffee 1', 'Friday night = c:chicken_soup 1; challah 1; chicken_thigh 1; broccoli 1', 'Sunday bagel, half = bagel .5; lox 45g; cream_cheese 1; tomato 2'],
  repeats: ['coffee 1|breakfast|daily|2025-01-20', 'c:calcium_chew 1!|snacks|daily|2025-02-10'], favorites: 9,
  team: {rd: 'dietitian|Leah Zuckerbrot', pcp: 'clinician|Dr. Alan Feinmark'}, people: ['Naomi Adler-Weiss'],
  share: ['2025-02-10 rd invite diary,targets,bio:cholesterol_total+ldl_cholesterol until 2025-08-31', '2025-02-11 rd accept', '2025-03-04 rd propose fiber >28 from 2025-03-10 | Beans at two lunches a week will get you there.', '2025-03-05 rd yes | Fine. The cholent already counts.', '2026-02-16 pcp invite diary,bio:ldl_cholesterol+blood_pressure until 2026-12-31', '2026-02-18 pcp accept'],
  notes: ['2025-01-05|New program, same bookkeeper. If it balances, I will keep it.', '2025-01-23|LDL 161. I have eaten a great deal of schmaltz in seventy years, so.', '2025-02-02|Osteopenia, not osteoporosis. There is a difference and I intend to stay on this side of it.', '2025-05-14|First statin tonight. No grapefruit.', '2025-07-31|LDL 118. The doctor smiled, which is rare.', '2025-07-20|Berkshires with Naomi and the children. Estimating.', '2025-09-22|Erev Rosh Hashanah. Honey cake is a tradition, not a snack.', '2025-12-14|First candle. Two latkes, applesauce, no sour cream. Restraint.', '2026-01-13|Flu. In bed with the radio.', '2026-02-05|LDL 109.', '2026-08-13|LDL 102. The line goes down like it should.', '2026-11-08|Naomi asked for my lentil soup recipe. She will add salt, she always does.',
    'sat !passover|Entered after Shabbos, from memory. I have a good memory.', 'fri D:c:chicken_soup|Seven at the table tonight. Soup stretched.', 'sun has:lox|Half a bagel. The other half is for later in the week.', 'fib>32|{fib} g of fiber. Leah would be pleased.', 'sat<8 full|Saturated fat {sat} g for the whole day.', 'L:c:whitefish|The whitefish is mostly salt. Worth it once a week, no more.', 'passover B:matzo|Matzo again. Day after day of matzo.', 'cold L:r:lentil|Made the big pot. Six lunches, one afternoon.', 'has:c:brisket !passover|Froze the rest in single slices, labeled.', 'kcal<1250 full|Not hungry. Not worried.', 'S:c:mandelbrot|Counted the mandelbrot. Counted them again.', 'hot has:cherries|Cherries were on sale on Broadway, so we are eating cherries.', 'na>2400|{na} mg sodium. That is the deli counter talking.', 'D:gefilte|From the jar. My mother is not here to object.', 'min>40 mon|Walked to the bridge and back.', 'D:r:farfel|Kasha varnishkes, burnt the onions properly this time.']
},
{
  // Flatbush, retired bus mechanic from Mandeville. Sugar and pressure. Logs hard for a few weeks before each clinic visit, then drops off.
  name: 'Delroy Campbell', city: 'nyc', sex: 'm', born: '1960-06-03', cm: 178, act: 'moderate', honest: .8, work: 'none',
  traits: {diet: 'Jamaican home cooking', culture: 'Jamaican', goal: 'lower A1c', condition: 'type 2 diabetes, hypertension', habits: 'logs before clinic visits, then stops'},
  on: {'2026-10-19': {s: 'orange 1'}, '2026-11-01': {l: 'mac_cheese .25; chicken_thigh 1; green_beans .75; side_salad 1'}},
  out: ['b .8 work | dd_eggcheese 1; dd_coffee 1', 'l .6 | pop_leg 2; pop_redbeans 1', 'd .5 | wc_slider 3'],
  spans: [['2025-03-31', '2025-05-07', .85], ['2025-08-17', '2025-09-03', .7], ['2026-01-04', '2026-02-18', .8], ['2026-06-01', '2026-06-24', .7], ['2026-10-19', null, .92]], streak: 7, weekend: -.1,
  lb: [['2025-03-31', 214], ['2025-09-03', 209], ['2026-02-18', 211], ['2026-11-18', 203]],
  times: {b: '7:30-8:45', l: '13:00-14:15', d: '18:30-19:45'}, style: {live: 4, night: 5, morning: 1}, slots: {b: .95, l: .8, d: .95, s: .5}, edits: .015, complete: .05,
  set: {highlighted: ['carbs', 'sodium', 'fiber', 'sugars', 'potassium', 'saturated'], carbs: 'total'},
  foods: {
    ackee: 'Ackee and Saltfish|fish-seafood|cup=190|330 19 9 25 4 2 890 5', currygoat: 'Curry Goat (my pot)|lamb-veal-game|cup=230|390 35 11 23 2 2 760 8', oxtail: 'Stew Oxtail with Butter Beans|beef|plate, no rice=280|560 38 19 37 5 4 980 13',
    ricepeas: 'Rice and Peas (coconut milk)|grains-pasta|cup=170|290 7 47 8 4 1 340 6.5', porridge: 'Cornmeal Porridge|cereals|bowl=350|310 7 52 8 3 21 150 5', dumpling: 'Fried Dumpling (johnny cake)|baked-goods|dumpling=55|180 3.5 25 7 1 1.5 240 1.5', jerk: 'Jerk Chicken Leg Quarter (Church Ave)|poultry|quarter=200|430 41 6 26 1 3 1180 7', callaloo: 'Callaloo, steamed|vegetables|cup=150|85 5 7 5 4 1 380 .8', bammy: 'Bammy|vegetables|half=60|150 1 33 2 2 1 95 .4', bun: 'Spice Bun and Cheese (Easter)|baked-goods|slice with cheese=110|370 10 55 12 2 30 420 6.5'
  },
  recipes: {steamfish: 'Steam Fish with Okra|2|snapper 340g; okra 1; tomato 4; onion .5; olive_oil 1; carrots_raw 1'},
  menu: {
    b: ['3 | c:ackee .75-1; green_banana 3-5; c:dumpling 1,1,2; tea 1', '2.5 | c:porridge .75-1; bread_ww 1; tea 1', '2 | egg_fried 2; bread_ww 2; avocado .25; tea 1', '2 >2026-01 | oatmeal 1.5; banana .5; peanuts 12-20g; tea 1', '1 sun | c:ackee 1; plantain_ripe .5; c:callaloo .5; tea 1'],
    l: ['3 | c:jerk 1; c:ricepeas .75-1; coleslaw .25', '2 | soup_split_pea 1.5; bread_ww 1', '2 | sardines 1; crackers_ww 8; tomato 3; onion .1', '1.4 >2026-01 | c:callaloo 1; mackerel .75; green_banana 3', '.8 | empanada_beef 1; ginger_ale 12'],
    d: ['3 sun | c:ricepeas 1,1.5; chicken_thigh_skin 2; side_salad 1; plantain_ripe .5 | left', '2.4 | c:currygoat 1-1.5; rice 1,1.5; cabbage .75 | left', '1.6 | c:oxtail 1; c:ricepeas 1; carrots .5 | left', '2.4 | r:steamfish 1; c:bammy 1; cabbage 1', '1.6 | chicken_stew 2; rice_brown 1; c:callaloo 1', '1 | soup_veg_beef 2; yuca .5; carrots .5', '1 | c:ackee 1; yuca .75'],
    s: ['2 | mango 1 / orange 1 / guava 2', '2 | peanuts 20-35g', '1.5 ev | tea_ginger 1; crackers 5', '1 | ginger_ale 12 / cola_diet 12', '.8 ev | beer_na 1 / beer 1']
  },
  special: {easter: {s: 'c:bun 1; tea 1', log: true}},
  weigh: {p: .2, unit: 'lb', round: 1, sd: .5}, read: {glucose: {p: .7, post: .35, v: [['2025-03-31', 171], ['2025-05-07', 152], ['2025-08-10', 160], ['2026-01-04', 164], ['2026-02-18', 148], ['2026-10-19', 146], ['2026-11-18', 131]], k: .75, sd: 11, dev: 'Glucose meter'}, blood_pressure: {p: .5, v: [['2025-03-31', 152, 90], ['2026-02-18', 144, 86], ['2026-11-18', 136, 82]], dev: 'Pharmacy BP cuff', sd: 6}},
  labs: [['2025-05-07', 'hba1c 8.3, creatinine 1.1, ldl_cholesterol 118'], ['2025-09-03', 'hba1c 7.9'], ['2026-02-18', 'hba1c 7.8, creatinine 1.2, ldl_cholesterol 104'], ['2026-06-24', 'hba1c 7.4']],
  exercise: ['.4 mon,wed,fri | 17190 25-40 | 9:15-10:30', '.3 sat hot | 08245 40-70 | 9:00-10:00', '.2 thu | "Dominoes in the park" 90 | 15:00-15:30 | 130-160'],
  targets: [['2025-03-31', 'Clinic: carbs, salt, walking. In that order.', 'kcal 2100; carbs <230; sodium <2300'], ['2026-02-18', 'Kings County clinic: 45 to 60 g carbs a meal, sodium under 2,000 mg.', 'sodium <2000; fiber >25', 'pro'], ['2026-10-19', 'Next A1c is before Thanksgiving. Serious this time.', 'kcal 1950']],
  meals: ['Steam fish dinner = r:steamfish 1; c:bammy 1; cabbage 1'], favorites: 4,
  team: {rn: 'clinician|Nurse Paulette Greaves'}, people: ['Marcia Campbell'],
  share: ['2026-02-19 rn invite diary,bio:glucose+blood_pressure until 2026-08-31', '2026-02-23 rn accept', '2026-10-20 rn invite diary,targets,bio:glucose+blood_pressure+hba1c until 2027-02-28', '2026-10-21 rn accept', '2026-11-12 rn propose carbs <200 from 2026-11-23 | Rice OR dumpling OR banana, Mr. Campbell. Not all three.'],
  notes: ['2025-03-31|Marcia set this up. Doctor want to see what I eat, so here it is.', '2025-04-20|Easter. Bun and cheese. One slice, don\'t ask me again.', '2025-05-07|A1C 8.3. Down from 9.', '2026-01-04|Back on it. Christmas was Christmas.', '2026-02-18|7.8. The clinic nurse say rice is the problem. Rice is not the problem.', '2026-10-19|Starting over. No soda.', '2026-11-01|Church lunch. Sister Bev\'s mac and cheese, I had a spoon.',
    'glu>220|Sugar {glu}. That was the rice.', 'D:c:oxtail|Oxtail gone up again. Eat it slow.', 'D:r:steamfish|Steam fish and bammy. Doctor food and still taste good.', 'glu<128|{glu} this morning. Look at that.', 'B:c:porridge|Porridge no condensed milk. It not the same.', 'has:c:jerk|Church Avenue jerk. Took the skin off (some of it).', 'night|Writing this at bedtime, might miss something.']
},
{
  // Washington Heights, home health aide, second pregnancy with gestational diabetes; the baby came 2026-07-09 and she nurses. Spanglish.
  name: 'Yesenia Peralta', city: 'nyc', sex: 'f', born: '1997-08-22', cm: 160, act: 'moderate', honest: .93,
  traits: {diet: 'Dominican, carb-counted', culture: 'Dominican', goal: 'healthy pregnancy, then milk supply', condition: 'gestational diabetes', habits: 'four finger sticks a day while pregnant, patchy after the birth'},
  out: ['b .5 | dd_wrap 1; dd_latte 1', 'l .6 | ch_chicken 1; ch_brown .5; ch_black 1; ch_tomato 1; ch_guac .5', 'd .4 | bm_white 1; bm_corn 1; side_salad 1'],
  life: [{kind: 'pregnancy', from: '2025-10-12', to: '2026-07-08'}, {kind: 'lactation', from: '2026-07-09'}],
  spans: [['2026-03-16', '2026-05-24', .9], ['2026-06-04', '2026-07-07', .6], ['2026-07-27', '2026-08-30', .3], ['2026-09-21', null, .4]], streak: 6,
  lb: [['2026-03-16', 158], ['2026-07-07', 171], ['2026-07-27', 156], ['2026-11-18', 149]], phases: {preg: ['2026-03-16', '2026-07-08'], baby: ['2026-07-09', null]},
  times: {b: '6:40-7:20 8:30-9:45', l: '12:15-13:00', d: '18:45-19:45'}, style: {live: 7, night: 2, morning: 1}, slots: {b: .9, l: .7, d: .95, s: .5}, snack: {am: .5, pm: .6, ev: .5}, complete: .2,
  set: {highlighted: ['carbs', 'fiber', 'protein', 'iron', 'folate', 'calcium'], carbs: 'total', diary: {groups: {snacks: 'Meriendas'}}},
  foods: {mangu: 'Mangú con cebolla|vegetables|cup=220|290 3 60 6 5 6 420 1', salami: 'Salami frito (2 slices)|sausages-deli|2 slices=60|210 9 2 18.5 0 1 760 7', queso: 'Queso de freír, 1 slice|dairy-eggs|slice=40|130 8 1 10.5 0 0 390 6', moro: 'Moro de guandules|grains-pasta|cup=175|270 8 45 6.5 5 1 460 1.5', pollo: 'Pollo guisado|poultry|serving=200|290 30 8 15 1.5 3 620 4', sancocho: 'Sancocho de mami|soups-sauces|bowl=480|430 31 45 14 6 5 940 4.5', yaniqueque: 'Yaniqueque|baked-goods|1 medium=70|260 4 31 13 1 1 310 2.5'},
  menu: {
    b: ['3 preg | egg_scr 2; bread_ww 1; avocado .25; coffee .5; milk_2 .5', '2 preg | c:mangu .5; c:queso 1; egg_fried 1', '2 preg | yog_greek 1; strawberries 80-120g; almonds 14-20g', '3 baby | egg_scr 2; bread_ww 2; banana .5; cafe_leche 1', '2 baby | c:mangu 1; c:salami 1; c:queso 1; egg_fried 1; coffee 1', '2 baby | cereal_oat 1.5; milk_2 1; banana 1'],
    l: ['3 preg | c:pollo 1; rice_brown .5; side_salad 1.5; vinaigrette 1', '2 preg | turkey_sand 1; carrots_raw 1; mozzarella 1', '1.5 preg | chicken_salad .5; crackers_ww 5; cucumber .5; apple_s .5', '3 baby | c:pollo 1; c:moro 1; side_salad 1', '1.4 baby | empanada_chx 1,2; oj 8', '1.4 baby | pizza_slice 2; apple_juice 8', '1 baby | c:sancocho 1; rice .5'],
    d: ['3 preg | salmon_grilled .75-1; yuca .5; broccoli_oil 1; avocado .25', '3 preg | c:pollo 1; beans_kidney .5; rice .33,.5; side_salad 1 | left', '2 preg | beef_flank 100-130g; cauliflower 1; pepper 5; tortilla_chips .5 ?20', '1.6 preg | c:sancocho .75; avocado .25', '3 baby | c:pollo 1; rice 1,1.5; beans_kidney .75; avocado .25 | left', '2 baby | c:sancocho 1-1.5; rice .5', '2 baby | pork_chop 1; c:moro 1; side_salad 1', '1 baby | mcd_nuggets10 1; mcd_fries_s 1'],
    s: ['4 preg | apple_s .5; peanut_butter 1', '3 preg | mozzarella 1; crackers_ww 4', '2 preg ev | yog_greek 1; walnuts 7-12g', '2 preg | almonds 18-28g', '3 baby | cookie_oat 2; milk_2 1', '2 baby | mango .75 / banana 1', '2 baby | granola_bar 1', '1 baby pm | c:yaniqueque 1']
  },
  weigh: {p: .15, unit: 'lb', round: .2, sd: .5}, read: {glucose: {p: .93, post: .72, v: [['2026-03-16', 101], ['2026-04-20', 94], ['2026-07-07', 90]], k: .62, sd: 6, dev: 'Glucose meter', to: '2026-07-07'}, energy_level: {p: .18, v: 5, sd: 1.6, from: '2026-07-27'}},
  labs: [['2026-03-16', 'hba1c 5.6, hemoglobin 10.9, ferritin 14', '10:20'], ['2026-06-04', 'hemoglobin 11.4, ferritin 21'], ['2026-08-24', 'hba1c 5.5, hemoglobin 12.1']],
  exercise: ['.5 preg | 17190 15-25 | 13:10-13:40', '.35 baby | "Stroller loop, Fort Tryon" 40 | 10:00-11:00 | 140-190'],
  water: {p: .5, n: [5, 8], sizes: [355, 500], from: '2026-07-27'},
  targets: [['2026-03-17', 'GDM class: 30 g carbs breakfast, 45 lunch and dinner, 15 snacks.', 'kcal 2100; carbs >175 <200; fiber >28', 'pro'], ['2026-07-28', 'Breastfeeding. Eat!!', 'kcal 2350; protein >85; carbs <320', 'The pregnancy carb limit ended with the birth, my doctor said.']],
  repeats: ['almonds 20g|snacks|wd|2026-03-24 2026-07-08'], favorites: 5, meals: ['Safe breakfast = egg_scr 2; bread_ww 1; avocado .25', 'Bedtime snack = yog_greek 1; walnuts 10g'],
  team: {mfm: 'clinician|Dr. Ingrid Vasseur', rd: 'dietitian|Carolina Mejía Soto'}, people: ['Rosanna Peralta'],
  share: ['2026-03-17 rd invite diary,bio:glucose,targets until 2026-07-31', '2026-03-18 rd accept', '2026-04-07 mfm invite bio:glucose+weight until 2026-07-31', '2026-04-08 mfm accept', '2026-05-05 rd propose fiber >30 from 2026-05-11 | Half your plate vegetables at dinner. The numbers after dinner will follow.', '2026-05-05 rd yes | ok!!'],
  notes: ['2026-03-16|Failed the 3 hour test. so. finger sticks 4x a day until this baby comes', '2026-05-10|mothers day with mami. one number was high, worth it', '2026-06-04|iron better. still tired', '2026-07-07|induction tmrw. last finger stick', '2026-07-27|Mateo is here. eating with one hand', '2026-08-24|glucose test after baby = normal. gracias a dios', '2026-09-21|back to work next week, trying to log again',
    'preg glu>120 D:rice|{glu} after dinner. rice again', 'preg B:c:mangu|half cup. HALF.', 'preg glu<118 live|biggest number today {glu}, me encanta', 'baby kcal<1500|forgot to eat until like 3', 'baby D:mcd_nuggets10|no me juzguen', 'baby has:c:salami|los tres golpes, finally', 'baby kcal>2000|{kcal} and still hungry. the baby is taking everything', 'preg has:almonds|almonds in my scrub pocket, my patient wants some too']
},
{
  // Flushing, back-end engineer, lifts five days. Weighs food to the gram, pre-logs meal prep, hates estimating.
  name: 'Kevin Hsu', city: 'nyc', sex: 'm', born: '1992-03-30', cm: 175, act: 'active', honest: .99, scale: true,
  traits: {diet: 'high protein, Taiwanese food on weekends', culture: 'Taiwanese American', goal: 'lean bulk, then cut', condition: 'none', habits: 'weighs to the gram, pre-logs meal prep'},
  out: ['l .8 | ch_chicken 2; ch_rice 1.5; ch_black 1; ch_tomato 1', 'd .5 | pe_teri 2; pe_white 1; pe_veg 1', 's .6 pm | dd_iced 1'],
  spans: [['2025-09-08', '2025-12-20', .68], ['2026-03-01', '2026-04-18', .8], ['2026-06-08', '2026-06-30', .85]], streak: 25,
  kg: [['2025-09-08', 72.4], ['2026-03-01', 79.1], ['2026-03-22', 79], ['2026-06-20', 73.6], ['2026-06-30', 73.8]], phases: {bulk: ['2025-09-08', '2026-03-22'], cut: ['2026-03-23', '2026-06-30']},
  times: {b: '8:10-8:30 10:00-11:00', l: '12:30-12:50 13:30-14:15', d: '20:15-20:45 18:30-19:30'}, style: {live: 2, night: 0, morning: 0, pre: 7}, snack: {am: .1, pm: .8, ev: .4}, slots: {b: .99, l: .99, d: .97, s: .97}, complete: .7, edits: .05,
  set: {highlighted: ['protein', 'fiber', 'leucine', 'sodium', 'zinc', 'magnesium', 'potassium', 'vitamin_d'], energy: {baseline: 'light', add_exercise: true}, diary: {start_week_on: 'mon', groups: {breakfast: 'Meal 1', lunch: 'Meal 2', dinner: 'Post-workout', snacks: 'Shakes / other'}}},
  foods: {beefnoodle: 'Beef noodle soup (Main St, eyeballed)|soups-sauces|bowl=850|780 46 84 28 5 6 2650 10', luroufan: 'Lu rou fan, mom|pork|bowl=380|640 22 72 28 2 7 1180 10', scallion: 'Scallion pancake|baked-goods|half=90|290 5 34 15 1.5 1 480 2.8', popcorn: 'Taiwanese popcorn chicken, small|poultry|small bag=160|470 27 31 26 2 1 1020 5', dan: 'Dan bing|dairy-eggs|roll=140|310 11 31 15 1 1 520 3'},
  recipes: {prep: ['Chicken rice prep v1|5|chicken_breast 900g; rice 1150g; broccoli 600g; olive_oil 40g; soy_sauce_ls 5', '@2026-03-23 Chicken rice prep v2 (cut)|5|chicken_breast 950g; rice 700g; broccoli 800g; olive_oil 20g; soy_sauce_ls 4'], oats: 'Protein oats|1|oats_dry 80g; protein_powder 1; milk_1 1; banana .5'},
  menu: {
    b: ['5 work | r:oats 1; coffee 2', '2 bulk | egg_scr 4; bread_ww 3; avocado 70-90g; coffee 1', '3 cut | egg_white 5; egg 1; bread_ww 1; coffee 2', '2.5 we | c:dan 1,2; soy_milk 1', '1 we | bagel 1; egg_fried 2; cheddar 1; coffee_iced 1'],
    l: ['8 work | r:prep 1', '1.4 work | wen_grill 1; side_salad 1', '3 off | c:beefnoodle 1', '1.6 off | dumpling_steam 12-16; bok_choy 1; soy_sauce 1', '2 off | r:prep 1'],
    d: ['4 work | r:prep 1; yog_greek 1', '3 | beef_ground 170-220g; rice 200-300g; kimchi .5; egg_fried 1', '2.4 | salmon 160-200g; rice 220-300g; asparagus 1; soy_sauce_ls 1', '2 off | c:luroufan 1; egg 1; bok_choy 1', '1.4 off | fried_rice_shrimp 2; c:popcorn .5', '1.2 off | beef_steak 220-280g; potato_roast 1.5; broccoli 1', '1 cut | tofu_firm 2; shrimp 12-16; stirfry_veg 1.5; rice .75'],
    s: ['5 pm | protein_powder 1.5; milk_1 1.5', '3 | yog_greek 1; blueberries 80-120g; granola .25 ?50', '2 bulk | peanut_butter 2; banana 1', '2 bulk ev | cottage 1; honey .5', '1.5 cut | rice_cake 2; protein_powder 1', '1 ev | quest_bar 1', '.5 off | boba 1']
  },
  special: {'2025-12-13': {d: 'dumpling_steam 18; c:luroufan 1; fish_steamed 150g; beer 1'}, thanksgiving: {d: 'turkey_roast 4; rice 1.5; gravy .3; c:scallion 1', log: true}},
  weigh: {p: .85, unit: 'kg', dev: 'Smart scale', at: '7:35-8:00', sd: .42}, read: {body_fat: {p: .2, v: [['2025-09-08', 14.8], ['2026-03-01', 18.9], ['2026-06-20', 13.4]], sd: .5, dev: 'Smart scale'}, waist: {p: .035, v: [['2025-09-08', 80], ['2026-03-01', 86], ['2026-06-20', 79]], sd: .4}, sleep: {p: .4, v: 6.6, sd: .7, dev: 'Sleep ring'}, squat: {on: [['2025-09-12', 130], ['2025-11-14', 145], ['2026-01-30', 160], ['2026-02-27', 167.5], ['2026-06-12', 155]], at: '19:40-20:10', round: .5}},
  measures: {squat: 'Squat e1RM|kg|body|20|300'},
  exercise: ['.92 mon,tue,thu,fri | 02050 65-85 | 18:15-18:50', '.8 sat | 02050 70-95 | 11:15-12:00', '.5 wed cut | 02048 30-40 | 18:30-19:00'],
  targets: [['2025-09-08', 'Bulk block 1. +300.', 'kcal 2950; macro 160/395/82g'], ['2025-12-01', 'Stalled 2 weeks. +150.', 'kcal 3100; macro 165/425/82g'], ['2026-03-23', 'Cut. -550 from TDEE.', 'kcal 2150; macro 185/190/72g'], ['2026-06-22', 'Maintenance / reverse.', 'kcal 2550; macro 170/290/78g']],
  goals: [['2025-09-08', '79 kg .27/wk'], ['2026-03-23', '73.5 kg .5/wk']],
  macros: {from: '2025-09-08', templates: {rest: 'Rest day|2700|24/50/26', lift: 'Lift day|3050|22/54/24', cutrest: 'Cut rest|1950|36/32/32', cutlift: 'Cut lift|2200|34/38/28'}, schedule: [['2025-09-08', {mon: 'lift', tue: 'lift', wed: 'rest', thu: 'lift', fri: 'lift', sat: 'lift', sun: 'rest'}], ['2026-03-23', {mon: 'cutlift', tue: 'cutlift', wed: 'cutrest', thu: 'cutlift', fri: 'cutlift', sat: 'cutlift', sun: 'cutrest'}]]},
  repeats: ['protein_powder 1.5|snacks|mon,tue,thu,fri,sat|2025-09-15', 'r:prep 1|lunch|wd|2025-09-22 2026-06-26'], favorites: 8, meals: ['Shake = protein_powder 1.5; milk_1 1.5', 'Salmon bowl = salmon 180g; rice 250g; asparagus 1'],
  team: {coach: 'coach|Devin Achterberg'}, share: ['2025-09-15 coach invite diary,exercise,bio:weight+body_fat+squat until 2026-06-30', '2025-09-16 coach accept', '2026-03-24 coach propose fiber >34 from 2026-03-30 | You will be hungry. Volume helps.', '2026-03-24 coach yes'],
  notes: ['2025-09-08|day 1. start {kg}', '2025-12-01|weight flat 14 days, adding 150', '2025-11-14|145 squat moved like 130', '2025-12-13|dumplings at my parents. not weighing dumplings in front of my mom', '2026-03-01|end of bulk. pants tight. stopped logging over the winter and it shows', '2026-06-08|skipped a month of tracking, back', '2026-06-20|abs in good lighting',
    'L:c:beefnoodle|bowl is a guess. broth sodium is a crime', 'pro>200|{pro}g protein', 'cut kcal<1900|low day, felt fine', 'bulk kcal>3300|{kcal}, had to force the last shake', 'S:boba|boba. 100% worth 240 kcal', 'B:r:oats|oats weigh 80.0, not 82', 'D:c:luroufan|mom does not own a food scale']
},
{
  // Harlem, owns a braiding salon, from Dakar by way of Conakry. Halal, fasts Ramadan. French slips into the notes.
  name: 'Fatoumata Diallo', city: 'nyc', sex: 'f', born: '1985-11-02', cm: 169, act: 'moderate', honest: .85, work: 'tue,wed,thu,fri,sat', ramadan: true,
  traits: {diet: 'halal, West African', culture: 'Senegalese and Guinean', goal: 'lose 10 kg', condition: 'hypertension', habits: 'eats late after the last client, fasts Ramadan'},
  out: ['b .8 !ramadan | dd_eggcheese 1'],
  never: 'pork alcohol', spans: [['2026-01-12', '2026-05-30', .72], ['2026-08-24', null, .6]], streak: 6,
  kg: [['2026-01-12', 88.6], ['2026-05-30', 84.2], ['2026-08-24', 85], ['2026-11-18', 82.7]],
  times: {b: '9:15-10:10 10:00-11:00', l: '14:30-16:00', d: '20:45-22:00 19:45-21:00'}, style: {live: 5, night: 4, morning: 1}, slots: {b: .85, l: .8, d: .95, s: .55}, snack: {am: .05, pm: .4, ev: .35}, complete: .1,
  set: {highlighted: ['sodium', 'potassium', 'fiber', 'saturated', 'protein'], water: {unit: 'ml', goal_ml: 2000, sizes_ml: [330, 500]}, diary: {start_week_on: 'mon'}},
  foods: {thieb: ['Thiéboudienne|fish-seafood|assiette=480|720 34 92 24 7 8 1450 4', '@2026-03-25 Thiéboudienne, moins d\'huile, sans cube|fish-seafood|assiette=450|580 34 84 13 8 8 720 2.2'], yassa: 'Yassa poulet|poultry|serving=300|430 36 18 24 3 9 980 5', mafe: 'Mafé (peanut stew)|lamb-veal-game|cup=260|480 26 19 34 5 7 890 8', attieke: 'Attiéké|grains-pasta|cup=150|260 2 60 1.5 3 2 15 .2', dibi: 'Dibi agneau (116th St)|lamb-veal-game|plate=260|610 44 14 42 2 4 1240 17', bissap: 'Bissap, less sugar|beverages|glass=300|75 0 19 0 0 18 8 0', fataya: 'Fataya|baked-goods|piece=55|165 6 17 8 1 1 260 1.8', bouillie: 'Bouillie de mil|cereals|bowl=300|260 7 46 5 4 14 70 2.5'},
  menu: {
    b: ['3 !ramadan | bread_white 2; egg_fried 2; tea_milk 1', '2 !ramadan | oatmeal 1.5; banana 1; tea_milk 1', '1.5 !ramadan | croissant 1; coffee 1; milk_2 .25', '1 !ramadan | -', '3 ramadan | c:bouillie 1; dates 2; tea_milk 1; egg 1', '2 ramadan | oatmeal_milk 1.5; banana 1; dates 3'],
    l: ['3 | c:thieb .5-1', '2 | c:yassa 1; rice .75-1; side_salad .5', '1.4 | falafel_sand 1', '1.4 | side_salad 2; chicken_breast_g 1; vinaigrette 1; pita 1', '1 | c:fataya 3,4; c:bissap 1'],
    d: ['2.5 !ramadan | c:yassa 1; c:attieke .75; side_salad 1', '2 !ramadan | c:mafe 1; rice .75-1.25', '2 !ramadan | fish_steamed 140-200g; c:attieke 1; tomato 4; onion .2', '1.6 !ramadan | c:thieb 1', '1 !ramadan sun | c:dibi 1; onion .3; mustard 1; c:attieke .5', '1.2 !ramadan >2026-08 | soup_lentil 1.5; bread_ww 1; side_salad 1', '3 ramadan | dates 3; c:fataya 2; soup_lentil 1.5; c:yassa .75; rice .75', '3 ramadan | dates 3; c:bissap 1; bread_white 2; c:thieb 1', '2 ramadan | dates 2; c:mafe 1; rice 1; fruit_cup 1'],
    s: ['3 | c:bissap 1', '2 | mango 1 / orange 1', '2 | peanuts 25-40g', '1 ev | tea_green 1; c:fataya 1', '1 | yog_fruit 1']
  },
  special: {eid_fitr: {b: 'c:bouillie 1; tea_milk 1', l: 'c:dibi 1; c:attieke 1; side_salad 1', s: 'cake_white 1; c:bissap 1'}, eid_adha: {l: 'lamb 180g; c:attieke 1; onion .3', d: 'c:mafe 1; rice 1'}},
  weigh: {p: .2, unit: 'kg', round: .5, sd: .5}, read: {blood_pressure: {p: .45, v: [['2026-01-12', 151, 94], ['2026-05-30', 139, 87], ['2026-08-24', 144, 89], ['2026-11-18', 133, 84]], pulse: 76, dev: 'BP monitor'}},
  exercise: ['.35 sun,mon | 17190 35-60 | 11:00-12:30', '.25 mon >2026-08 | 02310 60 | 18:30-18:45'],
  water: {p: .5, n: [2, 5], sizes: [330, 500]}, fasts: [{from: '2026-02-18', to: '2026-03-19', ramadan: true, p: .8, notes: ['Alhamdulillah.', 'Long day at the salon, no headache.', '']}],
  targets: [['2026-01-12', 'Docteur: tension trop haute. Sel, huile, marche.', 'kcal 1750; sodium <2000'], ['2026-08-24', 'Rentrée. Again, but slower.', 'kcal 1800; sodium <1800; potassium >3000']], goals: [['2026-01-12', '78 kg .3/wk']], favorites: 4,
  notes: ['2026-01-12|Tension trop haute à la pharmacie. Ça suffit.', '2026-02-18|First day of Ramadan. Suhoor before 5h30, seven clients.', '2026-03-20|Eid Mubarak! Closed the salon, cooked for thirty.', '2026-03-25|Thiéb without the cube. The girls noticed. The girls survived.', '2026-08-24|Conakry six weeks: rice, rice, rice. Back to counting.', '2026-11-10|Le docteur va être content.',
    'D:c:mafe|Mafé = peanut butter with friends. Small bowl.', 'night work|Last client left at 9. Dinner now, no comment.', 'na<1700|Sodium {na}. No Maggi cube all day.', 'B:croissant|Croissant from 118th. I grew up on them, let me live.', 'has:c:dibi|Dibi with my sister, shared (not really).', 'ramadan has:dates|Broke with dates and water, then prayed, then ate slow.']
},
{
  // Staten Island, retired firefighter. Gout and triglycerides. Short lines, all caps when annoyed.
  name: 'Sal Esposito', city: 'nyc', sex: 'm', born: '1963-10-09', cm: 180, act: 'moderate', honest: .78, work: 'none',
  traits: {diet: 'Italian American', culture: 'Italian American', goal: 'lose 25 lb, no more gout attacks', condition: 'gout, high triglycerides', habits: 'logs at the kitchen table at night, skips weekends'},
  out: ['b .7 | dd_boston 1; dd_coffee 1!', 'l .4 | sub_veggie 1; chips 1', 's .4 | aa_pretzel 1!'],
  spans: [['2025-02-17', '2025-05-25', .72], ['2025-07-07', '2025-08-01', .6], ['2025-10-20', '2025-12-20', .6], ['2026-04-13', '2026-07-05', .5], ['2026-09-08', '2026-09-30', .7]], streak: 5, weekend: -.3,
  lb: [['2025-02-17', 238], ['2025-08-01', 224], ['2025-12-20', 229], ['2026-04-13', 231], ['2026-09-30', 219]],
  times: {b: '6:30-7:30', l: '12:00-13:00', d: '17:30-18:30'}, style: {live: 1, night: 8, morning: 1}, nightAt: '19:45-21:30', slots: {b: .85, l: .85, d: .97, s: .4}, snack: {pm: .35, ev: .55}, edits: .01, complete: .02,
  set: {highlighted: ['alcohol', 'sugars', 'saturated', 'protein', 'fiber'], carbs: 'total', energy: {baseline: 'light'}},
  foods: {gravy: 'Sunday gravy (meatball, sausage, braciole)|meals-sides|plate over rigatoni=560|980 52 88 45 8 13 1720 16', parm: 'Chicken parm hero, half|meals-sides|half=300|690 42 62 29 4 8 1480 10', escarole: 'Escarole and beans|legumes|bowl=350|290 13 38 10 12 3 690 1.6', zeppole: 'Zeppole, St. Joseph\'s|sweets|piece=95|330 6 34 19 1 14 180 8', roll: 'Bacon egg and cheese on a roll|dairy-eggs|sandwich=190|520 25 41 28 2 4 1110 11', pastafagioli: 'Pasta e fagioli|soups-sauces|bowl=400|350 15 52 9 10 5 780 2'},
  menu: {
    b: ['3 | c:roll 1; coffee 1', '2 | egg_fried 2; bread_white 2; coffee 2', '2 >2026-04 | cereal_oat 1.5; milk_1 1; banana 1; coffee 2', '1.4 | oatmeal 1.5; raisins .25; coffee 2', '1 | bagel 1; butter 1; coffee 2'],
    l: ['2 | c:parm 1', '2 | tuna_sand 1; chips 1', '2 | c:escarole 1; bread_white 1', '1.8 | turkey_sand 1; pickles 1; apple 1', '1 | pizza_slice 2', '.8 | italian_sub 1; cola_diet 12'],
    d: ['9 sun | c:gravy 1; side_salad 1; italian_dr 1; wine_red 1,2', '2.4 !sun | c:pastafagioli 1.5; bread_white 1; parmesan 2', '2 !sun | chicken_breast_g 1; broccoli_oil 1.5; pasta 1; olive_oil 1 | left', '2 !sun | cod 1; potato_roast 1; green_beans 1; olive_oil .5', '2 fri | pasta 2; clams 10-14; olive_oil 1.5; wine_white 1', '1.4 !sun | pork_chop 1; potato_mashed 1; peas .75', '1 !sun <2025-06 | beef_steak 1.5; fries 1; beer 2', '1.2 >2026-04 !sun | eggplant_parm 1.5; side_salad 1; italian_dr 1'],
    s: ['3 ev | wine_red 1', '2 ev | beer 1', '2 | peach 1 / plum 2', '1.4 ev | ice_cream 1', '1.5 | cherries 1 / tomato_juice 8', '1 ev | cookie_choc 3; milk_1 1']
  },
  special: {st_patrick: {d: 'corned_beef 5; cabbage 1; potato_boiled 1; beer 2'}, '2025-03-19': {s: 'c:zeppole 1; coffee 1', log: true}, thanksgiving: {d: 'ravioli 1; turkey_roast 4; stuffing 1; gravy .5; wine_red 2; pie_pumpkin 1'}},
  sick: [['2025-05-19', '2025-05-23']], weigh: {p: .13, unit: 'lb', round: 1, sd: .8}, read: {pain: {on: [['2025-05-19', 9], ['2025-05-20', 8], ['2025-05-22', 5], ['2025-05-25', 2], ['2025-11-30', 7], ['2025-12-02', 3]]}},
  labs: [['2025-02-19', 'uric_acid 9.1, triglycerides 312, ldl_cholesterol 126, hba1c 5.9'], ['2025-07-16', 'uric_acid 6.8, triglycerides 204'], ['2026-04-15', 'uric_acid 7.6, triglycerides 241, hba1c 6.0'], ['2026-09-16', 'uric_acid 5.8, triglycerides 171']],
  exercise: ['.35 | 17165 25-40 | 7:30-8:30', '.3 tue,thu >2026-04 | 01200 25-35 | 9:00-9:30', '.25 sat | 15092 90 | 13:00-13:20'],
  targets: [['2025-02-17', 'Cut the beer and the red meat. Doctor\'s words.', 'kcal 2200; alcohol <14; sugars <60'], ['2026-04-15', 'Uric acid back up. Water, no beer.', 'kcal 2100; alcohol <10']], goals: [['2025-02-17', '213 lb .6/wk']], favorites: 3,
  team: {pcp: 'clinician|Dr. Renata Kolbe'}, share: ['2025-02-20 pcp invite diary,bio:uric_acid+triglycerides until 2025-08-20', '2025-02-24 pcp accept', '2026-04-16 pcp invite diary until 2026-10-31', '2026-04-20 pcp decline'],
  notes: ['2025-02-17|DAY 1. WIFE MADE ME.', '2025-05-19|GOUT. LEFT TOE. CANT PUT A SHEET ON IT.', '2025-05-25|toe better. no more shrimp and beer same night', '2025-07-16|uric acid 6.8, was 9.1', '2025-11-27|Thanksgiving. ravioli first, then turkey, like normal people', '2025-11-30|toe again. it was the thanksgiving', '2026-04-13|here we go again', '2026-09-16|5.8!! doc shook my hand',
    'D:c:gravy|sunday gravy. not counting the bread', 'D:clams|clams. supposed to be careful w shellfish. was careful', 'S:beer|one beer. ONE.', 'L:c:parm|half a hero. gave the kid the other half', 'no:beer,wine_red,wine_white kcal<1900|no booze. miserable but fine', 'D:c:pastafagioli|pasta fazool, good for the toe', 'has:cherries|cherries. everybody says cherries']
},
{
  // Brighton Beach, dental hygienist from Odesa. Thyroid. Weighs, compares, distrusts American portion sizes.
  name: 'Nina Volkova', city: 'nyc', sex: 'f', born: '1989-05-14', cm: 171, act: 'sedentary', honest: .95,
  traits: {diet: 'Eastern European home food', culture: 'Ukrainian, from Odesa', goal: 'lose 8 kg', condition: 'hypothyroidism', habits: 'steady all winter, stops at the goal'},
  out: ['b .6 | sb_latte 1!; sb_oat 1', 'l .6 | pan_fuji 1', 's .5 pm | sb_iced 1!'],
  spans: [['2025-10-06', '2025-12-31', .62], ['2026-01-12', '2026-03-22', .5], ['2026-05-04', '2026-05-24', .8]], streak: 6, weekend: -.12,
  kg: [['2025-10-06', 77.8], ['2025-12-28', 75.4], ['2026-01-12', 76.3], ['2026-05-24', 70.9]],
  times: {b: '7:00-7:30 9:30-10:45', l: '13:00-13:45', d: '19:00-19:50'}, style: {live: 6, night: 3, morning: 1}, snack: {am: .3, pm: .45, ev: .35}, complete: .35, edits: .04,
  set: {highlighted: ['iodine', 'selenium', 'fiber', 'protein', 'iron', 'vitamin_d'], water: {unit: 'ml', goal_ml: 1800, sizes_ml: [250, 330]}, energy: {baseline: 'light'}, diary: {start_week_on: 'mon'}},
  foods: {syrniki: 'Syrniki|dairy-eggs|piece=60|125 8 11 5.5 .3 4 120 2.5', olivier: 'Olivier salad|meals-sides|scoop=150|250 8 15 18 2.5 3 480 3', kotleta: 'Kotleta, chicken|poultry|piece=90|195 17 7 11 .4 .7 340 2.7', seld: 'Herring under fur coat|fish-seafood|slice=170|270 9 17 18 3 8 720 3.4', pelmeni: 'Pelmeni|meals-sides|10 pieces=130|310 15 33 13 1.3 1 560 4.5', kvas: 'Kvas|beverages|glass=330|95 1 23 0 0 17 20 0', tvorog: 'Tvorog 5%|dairy-eggs|100 g portion=100|121 17 3 5 0 3 40 3.2'},
  recipes: {borsch: ['Borsch|6|beets 2; cabbage_raw 3; carrots_raw 2; potato_boiled 1.5; onion 1; tomato 8; beef_roast 5; veg_oil 2; broth 5', '@2026-01-12 Borsch, no potato|6|beets 2; cabbage_raw 4; carrots_raw 2; onion 1; tomato 8; beef_roast 4; veg_oil 1; broth 5'], vinegret: 'Vinegret|5|beets 1.5; potato_boiled 1; carrots .75; sauerkraut .75; peas .5; pickles 3; veg_oil 2'},
  menu: {
    b: ['3 wd | c:tvorog 1; raspberries 60-90g / blueberries 60-90g; honey .5; coffee 1; milk_1 .25', '2 wd | buckwheat .75; egg 2; cucumber .5; tea 1', '3 we | c:syrniki 3,4; sour_cream 1; raspberries 50-80g; coffee 1', '1 | bread_rye 1; cheddar 1; butter .5; tea 1', '1.4 | oatmeal 1; banana .5; coffee 1'],
    l: ['3 | r:borsch 1.5,2; bread_rye 1; sour_cream 1', '2 | c:kotleta 1,2; buckwheat .75; r:vinegret 1', '1.4 | side_salad 2; tuna_can 1; olive_oil .75; bread_rye 1', '1 we | c:olivier 1; ham_deli 2; bread_rye 1'],
    d: ['2.5 | c:kotleta 2; cauliflower 1; cucumber .75; sour_cream 1 | left', '2 | r:borsch 1.5; c:tvorog .5', '2 | cod 1; potato_boiled 1; r:vinegret 1', '2 | chicken_thigh 2; stirfry_veg 1; buckwheat .5', '1.3 | c:pelmeni 1; sour_cream 1; side_salad 1', '1.2 | mackerel .75; potato_boiled 1; sauerkraut .5', '.8 we | kabob_lamb 1; lavash 1; tomato 4; wine_red 1'],
    s: ['3 | apple_s 1 / mandarin 2 / pear 1', '2 | kefir 1', '1.6 | walnuts 10-18g; tea 1', '1.4 ev | choc_dark 2; tea 1', '1 | c:kvas 1', '.8 | hard_candy 2; tea 1']
  },
  special: {new_years_eve: {d: 'c:olivier 1.5; c:seld 1; lox 40g; bread_rye 2; mandarin 3; wine_white 2', log: true}, orthodox_easter: {b: 'egg 2; cake_white 1; tea 1'}},
  weigh: {p: .5, unit: 'kg', dev: 'Body scale', sd: .4}, read: {energy_level: {p: .15, v: [['2025-10-06', 4], ['2026-05-24', 7]], sd: 1}, waist: {p: .04, v: [['2025-10-06', 88], ['2026-05-24', 80]], sd: .5}}, labs: [['2025-10-09', 'tsh 7.8, ferritin 31, vitamin_d_25oh 19'], ['2025-12-04', 'tsh 4.1'], ['2026-03-19', 'tsh 2.2, vitamin_d_25oh 36']],
  exercise: ['.45 mon,wed | 18355 45 | 19:45-20:00', '.4 we | 17190 50-80 | 11:00-13:00', '.2 thu | 02150 40 | 20:15-20:30'],
  targets: [['2025-10-06', 'TSH too high, new dose, new notebook.', 'kcal 1700; protein >85'], ['2026-01-12', 'After the holidays. Potatoes out of borsch.', 'kcal 1600; fiber >25']], goals: [['2025-10-06', '70 kg .35/wk']], favorites: 6, meals: ['Saturday syrniki = c:syrniki 3; sour_cream 1; coffee 1'],
  notes: ['2025-10-06|New dose. Everyone says "you will feel new". We will see.', '2025-12-31|New Year table for 14. Olivier is not negotiable.', '2026-01-12|As expected. Mandarins also have calories, who knew.', '2026-03-19|TSH 2.2! So it was not laziness.', '2026-05-24|Enough counting, summer.',
    'L:r:borsch|Borsch day three is the best day.', 'D:c:pelmeni|Ten pelmeni. A normal person eats twenty five.', 'has:kefir|Kefir before sleep, like in sanatorium.', '*2 has:c:tvorog|{kg} kg this morning.', 'has:c:kotleta wd|My coworker eats a salad with a fork the size of a shovel. I eat kotleta.', 'B:c:syrniki|Syrniki with real tvorog from Brighton, not cottage cheese. Cottage cheese is water.', 'ex has:apple_s|Exercise, then apple. Virtue.']
},
{
  // Bushwick, bike courier, vegan on a tight budget. Tracks to be sure he eats enough. Lowercase, long gaps.
  name: 'Jordan Blake', city: 'nyc', sex: 'm', born: '2002-01-19', cm: 183, act: 'active', pal: 2.1, honest: .82, work: 'mon,tue,wed,fri,sat',
  traits: {diet: 'vegan', culture: 'American', goal: 'stop losing weight', condition: 'none', habits: 'logs in short bursts months apart'},
  out: ['l 1 | ch_sofritas 2; ch_brown 1.5; ch_black 1; ch_corn 1; ch_guac 1', 'b .7 | dd_everything 2; peanut_butter 2; dd_coffee 1'],
  never: 'meat fish shellfish dairy egg honey', spans: [['2025-06-16', '2025-12-20', .46], ['2026-02-02', '2026-06-12', .5], ['2026-07-20', '2026-10-25', .42]], streak: 4,
  lb: [['2025-06-16', 151], ['2025-07-20', 152], ['2025-11-26', 154], ['2026-06-12', 157], ['2026-10-05', 158]],
  times: {b: '8:45-9:30 11:00-12:30', l: '14:00-15:30', d: '20:30-22:30'}, style: {live: 3, night: 5, morning: 2}, slots: {b: .7, l: .8, d: .95, s: .6}, snack: {am: .5, pm: .7, ev: .5}, uncategorized: .2, complete: 0,
  set: {highlighted: ['protein', 'iron', 'vitamin_b12', 'calcium', 'zinc', 'omega_3']},
  foods: {ricebeans: 'big pot rice n beans|legumes|plate=450|690 25 122 11 21 5 620 1.6', halal: 'falafel over rice, cart, no white sauce|meals-sides|platter=520|860 25 118 32 15 6 1580 4', seitan: 'seitan strips|legumes|handful=90|140 24 7 2 1 1 420 .3', pbno: 'peanut noodles, bike-day size|grains-pasta|bowl=420|810 28 104 31 10 12 1190 5', bagel: 'everything bagel w hummus, bodega|baked-goods|bagel=180|460 17 78 9 7 6 860 1.4'},
  menu: {
    b: ['3 | c:bagel 1; coffee_iced 1', '2 | oatmeal 2; peanut_butter 2; banana 2', '1.5 | -', '1.5 | cereal_oat 2.5; oat_milk 1.5; banana 1', '1 off | tofu_firm 2; potato_roast 1.5; salsa 3; corn_tortilla 3'],
    l: ['3 | c:halal 1', '2 | clif_bar 2; banana 2; sports_drink 1', '2 | pbj 2; apple 1', '1.4 | egg_roll_veg 3; chutney 2'],
    d: ['4 | c:ricebeans 1,1.5; avocado .5; hot_sauce 2 | left', '2.4 | c:pbno 1,1.5; c:seitan 1 | left', '2 | pasta 3; marinara 1; c:seitan 1; bread_white 2', '1.4 | lo_mein_veg 3; tofu_fried 6', '1 | beyond_patty 2; burger_bun 2; fries_oven 2; ketchup 2'],
    s: ['3 | clif_bar 1', '3 | banana 2 / apple 1', '2 | peanut_butter 3; bread_white 2', '2 | trail_mix 60-90g', '1.4 ev | hummus 6; pita 1', '1 ev | cookie_oreo 6', '1 ev | beer 1,2']
  },
  weigh: {p: .06, unit: 'lb', round: 1, sd: .9}, exercise: ['.9 work | 01011 180,240,240,300 | 10:00-11:00'], logsExercise: .3, favorites: 2,
  targets: [['2025-06-16', 'eat more', 'kcal 3400; protein >100']],
  notes: ['2025-06-16|down 9 lbs since i started couriering. gotta eat', '2025-11-03|cold season = 1 extra meal minimum', '2026-05-04|been a while lol', '2026-09-14|new bag, new knees pls',
    'long hot|all day in the heat. two waters a drop', 'kcal>3300|{kcal}!!!', 'L:c:halal|cart guy knows me now. extra falafel', 'late|did this from memory next day', 'D:c:ricebeans|5 lbs of beans = a week. budget king', 'kcal<2000|under. too tired to cook', 'S:trail_mix|trail mix from the bottom of the bag. bag dust included']
},
{
  // Bed-Stuy, middle-school science teacher, pescatarian. Trains for the New York City Marathon on 2026-11-01.
  name: 'Imani Brooks', city: 'nyc', sex: 'f', born: '1981-07-26', cm: 167, act: 'active', honest: .95,
  traits: {diet: 'pescatarian', culture: 'African American', goal: 'run the New York City Marathon', condition: 'none (perimenopause)', habits: 'plans the week on Sunday, eats more before long runs'},
  on: {'2026-10-31': {b: 'bagel 1; peanut_butter 1.5; coffee 1'}},
  out: ['b .5 | sb_spinach 1; sb_chai 1!', 'l .6 | ch_sofritas 1; ch_brown 1; ch_pinto 1; ch_fajita 1; ch_guac .5', 's .4 | jj_kale 1'],
  never: 'meat', spans: [['2026-05-25', '2026-08-02', .8], ['2026-09-14', '2026-11-08', .88]], streak: 10,
  lb: [['2026-05-25', 148], ['2026-07-15', 145], ['2026-10-30', 143.5], ['2026-11-08', 145]], phases: {taper: ['2026-10-12', '2026-10-31']},
  times: {b: '6:00-6:30 9:30-10:30', l: '11:50-12:20 13:00-14:00', d: '18:30-19:15'}, style: {live: 6, night: 2, morning: 0, pre: 3}, snack: {am: .4, pm: .75, ev: .35}, complete: .5,
  set: {highlighted: ['iron', 'calcium', 'vitamin_d', 'protein', 'potassium', 'magnesium', 'sodium', 'fiber'], carbs: 'total', energy: {baseline: 'light', add_exercise: true}},
  foods: {gel: 'Energy gel, salted caramel|snacks|packet=32|100 0 23 1 0 5 125 .3', bowl: 'Harissa salmon grain bowl (from the place by school)|meals-sides|bowl=430|610 34 58 27 9 8 890 4.5', escovitch: 'Escovitch fish, Fulton St|fish-seafood|fish with vegetables=280|460 42 14 26 2 6 940 4', granola: 'Sunday granola (oats, pecans, coconut)|cereals|1/2 cup=60|290 6 35 15 5 11 60 5'},
  recipes: {chickpea: 'Coconut Chickpea Stew|5|chickpeas 3; spinach 1.5; tomato 10; onion 1; coconut_oil 1; sweet_potato 2', shrimpgrits: 'Weeknight Shrimp and Grits|2|shrimp 20; grits 2; cheddar 2; pepper 6; olive_oil 1', bites: 'Date-Oat Bites|12|dates 12; oats_dry 1; peanut_butter 6; chia 30g'},
  menu: {
    b: ['3 wd | c:granola 1; yog_greek_whole 1; blueberries 70-110g', '2.4 wd | oatmeal_milk 1; banana 1; peanut_butter 1; coffee 1', '5 long | bagel 1; peanut_butter 2; banana 1; coffee 1', '2 we !long | egg_scr 3; grits_cheese 1; avocado .5; coffee 1', '1 we !long | french_toast 3; maple 2; strawberries 100-150g; coffee 1'],
    l: ['3 wd | r:chickpea 1.5; rice_brown .75', '2 wd | tuna_salad .5; crackers_ww 8; carrots_raw 2; apple 1', '1.4 fri | c:bowl 1', '2 we !long | veg_wrap 1; chips 1', '3 long | pizza_slice 3; side_salad 1; sports_drink 1', '2 long | egg_scr 3; hash_browns 1; bread_ww 2; oj 8'],
    d: ['3 | salmon 1; sweet_potato 1,1.5; kale 1; olive_oil .5 | left', '2.4 | r:shrimpgrits 1; collards 1', '2.4 | r:chickpea 1.5; rice_brown 1 | left', '1.6 | tilapia 1.5; black_eyed 1; rice 1; collards 1', '4 sat | pasta 2.5; marinara 1; parmesan 3; bread_white 1', '1.2 fri | c:escovitch 1; rice_beans_red 1; plantain_ripe .5; wine_white 1', '1 | tofu_veg 1.5; rice 1.5'],
    s: ['4 | r:bites 2,3', '2.4 ex | milk_choc 1.5', '2 | orange 1 / banana 1', '4 long am | c:gel 2,3; sports_g 1', '1.5 | almonds 20-30g', '1.2 ev | froyo 1', '1 ev | tea_herbal 1; choc_dark 2']
  },
  special: {'2026-10-31': {l: 'pasta 2; marinara .75; bread_white 2', d: 'rice 2; salmon .75; carrots .5; bread_white 2', s: 'pretzels 2; sports_drink 1', log: true}, '2026-11-01': {b: 'bagel 1; peanut_butter 2; banana 1; coffee 1', l: 'c:gel 5; sports_g 3; banana 1', d: 'fish_sand 1; fries 1; beer 1', log: true}},
  weigh: {p: .3, unit: 'lb', dev: 'Wi-Fi scale', sd: .4}, read: {resting_heart_rate: {p: .6, v: [['2026-05-25', 57], ['2026-10-30', 50]], sd: 1.6, dev: 'Running watch'}, sleep: {p: .5, v: 6.7, sd: .8, dev: 'Running watch'}, vo2_max: {p: .04, v: [['2026-05-25', 42], ['2026-10-30', 46]], sd: .4, dev: 'Running watch'}},
  labs: [['2026-05-28', 'ferritin 19, hemoglobin 12.3'], ['2026-09-10', 'ferritin 37, hemoglobin 12.9']],
  exercise: ['.88 tue,thu <2026-10-30 | 12045 40-55 | 16:15-16:45', '.7 wed <2026-10-30 | 12020 30-40 | 16:15-16:45', '.55 mon | 02054 35-45 | 17:00-17:15', '.95 sun <2026-07-05 | 12030 90-115 | 7:30-8:00', '.95 sun >2026-07-05 <2026-10-12 | 12030 130-195 | 6:30-7:00', '.9 sun taper | 12030 60-85 | 8:00-8:30', '1 >2026-11-01 <2026-11-02 | 12030 260 | 10:20-10:20'],
  water: {p: .35, n: [4, 7], sizes: [355, 500, 591], to: '2026-08-02'}, targets: [['2026-05-25', '23 weeks to the start line.', 'kcal 2250; iron >18; calcium >1200'], ['2026-07-06', 'Peak mileage. Fuel it.', 'kcal 2500; macro 18/57/25']],
  macros: {from: '2026-07-06', templates: {easy: 'Easy day|2300|20/52/28', long: 'Long run|3000|15/62/23', load: 'Carb load|2900|13/72/15'}, schedule: [['2026-07-06', {mon: 'easy', tue: null, wed: 'easy', thu: null, fri: 'easy', sat: null, sun: 'long'}]], days: [['2026-10-30', 'load'], ['2026-10-31', 'load']]},
  favorites: 7, meals: ['School lunch = r:chickpea 1.5; rice_brown .75', 'Night before a long one = pasta 2.5; marinara 1; parmesan 3; bread_white 1'], repeats: ['r:bites 2|snacks|wd|2026-06-01 2026-10-30'],
  team: {coach: 'coach|Terrence Oyelaran'}, share: ['2026-05-31 coach invite exercise,diary until 2026-11-15', '2026-06-01 coach accept', '2026-08-17 coach scope exercise,diary,bio:weight+resting_heart_rate'],
  notes: ['2026-05-25|Got into the marathon through the lottery. Okay, Brooks. Log everything.', '2026-05-28|Ferritin 19. That explains the hills.', '2026-07-19|First really long one. Prospect Park until I was bored of trees. Ate everything in the house.', '2026-09-20|Queensboro and back. Legs like wet cement.', '2026-10-04|Longest run before the taper DONE.', '2026-10-31|Bagel, rice, pasta, pretzels. I am 70% starch.', '2026-11-01|I RAN THROUGH EVERY BOROUGH. Crying in the park, medal on, somebody bring me fries.', '2026-11-03|Stairs are illegal this week.',
    'long kcal>2500|{min} minutes, {kcal} kcal. Science!', 'wed L:r:chickpea|Another chickpea lunch. My students can smell the cumin.', 'fri L:c:bowl|Friday bowl. Earned it, 7th grade was feral.', 'iron>18|Iron {iron} mg from food today.', 'taper kcal>2300|Taper tantrums. Hungry, bored, googling my knee.', 'D:r:shrimpgrits|Shrimp and grits in 20 minutes. Grandma would say that is not grits, that is a shortcut.']
},
{
  // Mott Haven, the Bronx. Kidney failure, hemodialysis Monday, Wednesday, Friday. Every limit has a number.
  name: 'Rafael Ortiz', city: 'nyc', sex: 'm', born: '1974-04-11', cm: 172, act: 'sedentary', honest: .9, work: 'mon,wed,fri',
  traits: {diet: 'Puerto Rican, renal diet', culture: 'Puerto Rican', goal: 'protein up, potassium and phosphorus down', condition: 'kidney failure on dialysis', habits: 'dialysis Mon/Wed/Fri, weighs before each session'},
  out: ['l .4 | bm_white 1; bm_corn 1; rice .5', 'b .3 | dd_glazed 1!; dd_coffee .5'],
  spans: [['2025-11-10', '2026-01-31', .7], ['2026-02-12', '2026-03-06', .7], ['2026-03-16', '2026-04-12', .4], ['2026-09-20', null, .62]], streak: 5, kg: [['2025-11-10', 79.5], ['2026-04-01', 78.2], ['2026-11-18', 77.6]],
  times: {b: '5:15-5:45 8:30-9:30', l: '12:45-14:00', d: '18:00-19:00'}, style: {live: 5, night: 4, morning: 1}, slots: {b: .85, l: .8, d: .9, s: .5}, snack: {am: .45, pm: .4, ev: .3}, complete: .08,
  set: {highlighted: ['potassium', 'phosphorus', 'sodium', 'protein', 'calcium', 'iron'], carbs: 'total', water: {unit: 'ml', goal_ml: 1000, sizes_ml: [120, 180, 240]}},
  foods: {pernil: 'Pernil, no skin, low salt|pork|serving=100|230 27 1 13 0 0 260 4.6|potassium 330, phosphorus 220', arroz: 'Arroz blanco con aceite|grains-pasta|cup=160|230 4 45 4 .6 0 150 .6|potassium 55, phosphorus 65', shake: 'Dialysis shake, vanilla|beverages|carton=237|425 19 37 23 0 9 220 2.5|potassium 235, phosphorus 170'},
  menu: {
    b: ['4 work | bread_white 2; egg 2; jam .5', '2 work | cream_wheat 1; sugar 2', '2 off | egg_scr 2; egg_white 1; bread_white 2; butter .5; coffee .5', '1 off | cereal_corn 1.5; milk_2 .5', '1 off | pancake 3; syrup 1.5'],
    l: ['3 work | c:shake 1; saltines 6', '2 | tuna_can 1; mayo 1; bread_white 2; cucumber .3', '2 | c:arroz 1; chicken_breast .75-1; cabbage .5', '1.5 | hamburger 1', '1 off | egg_salad .5; bread_white 2; grapes .5'],
    d: ['3 | c:arroz 1,1.5; chicken_thigh 2; green_beans .75', '2.4 off | c:pernil 1; c:arroz 1; pepper 4; onion .2', '2 | tilapia 1.5; c:arroz 1; cauliflower .75', '1.6 | pork_chop 1; c:arroz 1; cabbage 1', '1.4 | pasta 1.5; beef_ground .75; olive_oil 1; pepper 5', '3 sun | rice_gandules .75; c:pernil 1', '1 | shrimp 10-14; c:arroz 1; pepper 5; olive_oil 1'],
    s: ['3 | apple_s 1', '2 | grapes .5 / strawberries 80-120g / blueberries 60-100g', '1.6 | saltines 5; cream_cheese 1', '1.6 work | c:shake .5', '1 | hard_candy 3', '1 hot | popsicle 1']
  },
  special: {nochebuena: {d: 'c:pernil 2; rice_gandules 1; pasteles 1', log: true}, three_kings: {s: 'arroz_leche .5'}, thanksgiving: {d: 'turkey_roast 3; c:arroz 1; stuffing .5'}},
  weigh: {p: .45, unit: 'kg', at: '5:00-5:12', sd: 1.05, round: .1, dev: 'Bathroom scale'}, read: {blood_pressure: {p: .3, v: [['2025-11-10', 158, 86], ['2026-11-18', 146, 80]], sd: 8, dev: 'Arm cuff'}, fatigue: {p: .1, v: 6, sd: 2, at: '15:00-19:00'}, kserum: {on: [['2025-11-19', 5.9], ['2025-12-17', 5.4], ['2026-01-21', 5.6], ['2026-02-18', 6.1], ['2026-03-25', 5.2], ['2026-05-20', 4.9], ['2026-07-22', 5.3], ['2026-09-23', 5], ['2026-10-21', 4.8]], at: '10:00-10:30', round: .1}, phos: {on: [['2025-11-19', 7.1], ['2025-12-17', 6.4], ['2026-01-21', 6.6], ['2026-02-18', 6.9], ['2026-03-25', 5.8], ['2026-05-20', 5.5], ['2026-07-22', 5.7], ['2026-09-23', 5.2], ['2026-10-21', 5.1]], at: '10:00-10:30', round: .1}},
  measures: {fatigue: 'Tired after dialysis|/10|mental|0|10', kserum: 'Potassium (blood)|mEq/L|labs|1.5|9', phos: 'Phosphorus (blood)|mg/dL|labs|.5|15'}, labs: [['2025-11-19', 'hemoglobin 10.1'], ['2026-03-25', 'hemoglobin 10.8'], ['2026-09-23', 'hemoglobin 11.2']],
  exercise: ['.4 tue,thu,sat | 17152 15-25 | 10:30-11:30'], water: {p: .5, n: [3, 5], sizes: [120, 180, 240], from: '2026-09-20'},
  targets: [['2025-11-10', 'Dialysis unit plan: protein up, K under 2,000, phosphorus under 900, sodium under 2,000.', 'protein >90; potassium <2000; phosphorus <900; sodium <2000', 'pro']], favorites: 4,
  team: {rd: 'dietitian|Yolanda Prieto', neph: 'clinician|Dr. Femi Adebanjo'}, people: ['Wanda Ortiz'],
  share: ['2025-11-10 rd invite diary,targets,bio:weight+kserum+phos until 2026-11-30', '2025-11-12 rd accept', '2026-02-20 rd propose potassium <1800 from 2026-02-23 | Until the next labs. No tomato sauce, no banana, no avocado, please.', '2026-02-20 rd yes | It was the tostones. I know it was the tostones.', '2026-06-08 neph invite bio:all until 2027-06-08', '2026-06-10 neph accept', '2026-11-09 rd propose protein >95 from 2026-11-16 | You are doing well. One more egg white on dialysis days.'],
  notes: ['2025-11-10|Chair 14. Starting the food log for Yolanda.', '2025-12-24|Nochebuena. One pastel. ONE. I counted it.', '2026-02-18|Potassium 6.1. They called me at home.', '2026-03-16|Fistula infection, was in the hospital all last week. Hospital food, no log.', '2026-03-25|K 5.2 phos 5.8. Yolanda did a little dance.', '2026-09-20|Lazy summer with the log, not with the diet. My number moved on the transplant list. Don\'t know how much. Just moved.', '2026-10-21|Best labs since I started.',
    'k>2300|K over. {k} mg.', 'k<1400 full|K {k}. Easy when you don\'t eat anything good.', 'mon L:c:shake|Shake in the chair, 3 hours to go.', 'na>2600|Too much salt, gonna gain water.', 'has:rice_gandules|Rinsed the gandules twice like she said.', 'pro>95|Protein {pro}. Finally.', 'wed night|Wiped out. Slept from 1 to 5.']
}
];
