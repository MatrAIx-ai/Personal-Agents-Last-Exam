'use strict';
// Los Angeles, beside Maya Chen (seeds/default.json, tools/generate-seeds.cjs). See ../person.cjs and ../language.cjs for the notation. Everyone here is invented.
module.exports = [
{
  // Boyle Heights, line cook on the night shift. Eats standing up at work, then at 1 a.m. at home. Fatty liver and early diabetes.
  name: 'Héctor Villalobos', city: 'la', sex: 'm', born: '1978-01-15', cm: 170, act: 'moderate', honest: .82, work: 'wed,thu,fri,sat,sun',
  traits: {diet: 'Mexican home cooking and family meal at the restaurant', culture: 'Mexican, from Puebla', goal: 'get the liver enzymes and sugar down', condition: 'type 2 diabetes, fatty liver', habits: 'works nights, last meal after midnight'},
  out: ['l .5 off | epl_breast 1; epl_leg 1; epl_soup 1', 'd .4 off | ino_protein 1!'],
  spans: [['2025-09-15', '2025-12-10', .7], ['2026-02-02', '2026-04-20', .65], ['2026-08-10', null, .5]], streak: 5,
  lb: [['2025-09-15', 203], ['2025-12-10', 196], ['2026-02-02', 199], ['2026-11-18', 189]],
  times: {b: '11:30-12:45 9:00-10:30', l: '16:15-16:45 14:00-15:30', d: '24:20-25:15 20:00-21:30'}, style: {live: 6, night: 1, morning: 4}, morningAt: '10:30-12:00', slots: {b: .9, l: .75, d: .9, s: .4}, snack: {am: .1, pm: .4, ev: .15}, complete: 0,
  set: {highlighted: ['carbs', 'sugars', 'fiber', 'saturated', 'sodium', 'alcohol'], carbs: 'total', diary: {groups: {breakfast: 'Almuerzo', lunch: 'Antes del turno', dinner: 'Saliendo', snacks: 'Botana'}}},
  foods: {familymeal: 'Family meal, whatever\'s left|meals-sides|plate=420|640 34 62 28 6 6 1250 8', cemita: 'Cemita de milanesa|meals-sides|cemita=360|890 45 74 45 6 7 1480 14', tinga: 'Tinga de pollo|poultry|cup=200|260 30 11 10 2.5 6 640 2.2', nopalitos: 'Nopalitos con huevo|vegetables|plate=250|240 15 9 16 4 3 420 4', caldores: 'Caldo de res|soups-sauces|bowl=600|380 32 30 14 6 7 820 5.5', aguajamaica: 'Agua de jamaica sin azúcar|beverages|glass=450|15 0 3 0 0 1 10 0'},
  recipes: {salsa: 'Salsa de la casa|10|tomato 12; jalapeno 4; onion .5; olive_oil .5'},
  menu: {
    b: ['3 | c:nopalitos 1; corn_tortilla 2,3; beans_pinto .5; coffee 1', '2.4 | huevos_rancheros 2; beans_refried .5; coffee 1; sugar 1', '1.5 | chilaquiles 1.5; egg_fried 1; coffee 1', '1.2 <2026-01 | pan_dulce 1,2; coffee 1; milk_whole .5', '1.4 >2026-02 | oatmeal 1.5; walnuts 10-15g; coffee 1'],
    l: ['4 work | c:familymeal .75-1', '1.4 work | tuna_can 1; side_salad 1; crackers 6', '2 off | c:caldores 1; corn_tortilla 2; avocado .25', '1.4 off | c:cemita 1', '1.4 off | taco_beef 3; r:salsa 1'],
    d: ['3 work | c:tinga 1; corn_tortilla 3; r:salsa 1; c:aguajamaica 1', '2 work | egg_scr 3; beans_black .75; corn_tortilla 2; r:salsa 1', '1.6 work | soup_ramen 1.5', '1.2 work | quesadilla 1; r:salsa 1', '3 off | mole_chicken 1; rice_mex 1; corn_tortilla 2', '2 off | beef_flank 150-190g; cactus 1; beans_pinto .75; corn_tortilla 2; r:salsa 1', '2 off | tilapia 2; side_salad 1.5; rice .75; avocado .25'],
    s: ['3 | mango .75 / papaya 1 / cucumber 1', '2 | peanuts 25-40g', '1.4 | c:aguajamaica 1', '1 off | michelada 1 / beer 1,2', '1 | pork_rinds 1']
  },
  special: {muertos: {s: 'pan_dulce 1; champurrado 1', log: true}, guadalupe: {b: 'tamale_pork 2; atole 1'}, cinco_de_mayo: {l: 'c:familymeal 1.5'}},
  weigh: {p: .15, unit: 'lb', round: .5, sd: .8, at: '9:30-11:00'}, read: {glucose: {p: .35, post: .12, v: [['2025-09-15', 154], ['2025-12-10', 133], ['2026-02-02', 142], ['2026-11-18', 121]], k: .7, sd: 12, dev: 'Glucose meter'}},
  labs: [['2025-12-05', 'hba1c 6.8, triglycerides 188'], ['2026-04-17', 'hba1c 6.7, triglycerides 171'], ['2026-10-09', 'hba1c 6.4, triglycerides 148']],
  exercise: ['.3 mon,tue | 17190 30-50 | 10:30-12:00', '.35 mon >2026-08 | 15610 60-90 | 19:00-19:30'],
  targets: [['2025-09-15', 'La doctora: menos tortilla, nada de soda, nada de cerveza entre semana.', 'kcal 2000; carbs <220; sugars <50; alcohol <14']], level: 'light', goals: [['2025-09-15', '180 lb .75/wk']], favorites: 4,
  team: {rd: 'dietitian|Marisela Quiñones'}, share: ['2025-10-02 rd invite diary,bio:glucose until 2026-05-31', '2025-10-06 rd accept', '2026-02-12 rd propose fiber >30 from 2026-02-16 | Frijoles, nopales, avena. You already know how to cook them.', '2026-02-14 rd yes'],
  notes: ['2025-09-15|Sugar was 312 at the clinic. Three twelve.', '2025-11-02|Pan de muerto. Es sagrado.', '2025-12-05|6.8 the A1c. It was 7.4.', '2026-02-02|Back on it after the holidays, kitchen is slow', '2026-10-09|6.4!!! chef bought the whole line a horchata, I had water', '2026-08-10|2 months without writing. No excuse',
    'late work|Got home at 1. Writing it now', 'L:c:familymeal|Family meal was pasta AND potatoes. Took the chicken', 'D:soup_ramen|Too tired. Cooks don\'t cook at home', 'glu<112|{glu}, that\'s a good one', 'S:beer|My day off, one beer with the carne', 'L:c:cemita|Cemita from my paisano. Worth it, walked after', 'B:c:nopalitos|Nopales, my mother was right about everything']
},
{
  // Koreatown, esthetician, 27. Low iron, skips breakfast. Short lowercase notes, very neat days.
  name: 'Ji-woo Park', city: 'la', sex: 'f', born: '1999-06-21', cm: 163, act: 'moderate', honest: .95, work: 'tue,wed,thu,fri,sat',
  traits: {diet: 'Korean home food, lots of vegetables', culture: 'Korean American', goal: 'raise iron, keep weight', condition: 'iron-deficiency anaemia', habits: 'skips breakfast, coffee first'}, cycle: {length: 29, days: 6, from: '2026-02-27', to: '2026-10-25'},
  out: ['b .7 | sb_iced 1!', 'l .4 | ch_steak 1; ch_brown .5; ch_black 1; ch_fajita 1; ch_tomato 1'],
  spans: [['2026-02-23', '2026-05-31', .78], ['2026-09-07', '2026-10-25', .55]], streak: 7,
  kg: [['2026-02-23', 53.2], ['2026-05-31', 53.9], ['2026-10-25', 53.4]],
  times: {b: '10:15-10:50 11:00-12:00', l: '14:00-14:45', d: '20:00-21:00 18:30-20:00'}, style: {live: 7, night: 3, morning: 0}, slots: {b: .85, l: .9, d: .95, s: .6}, snack: {am: .05, pm: .6, ev: .45}, complete: .4, edits: .04,
  set: {highlighted: ['iron', 'vitamin_c', 'vitamin_b12', 'folate', 'protein', 'calcium'], carbs: 'net', water: {unit: 'ml', goal_ml: 1800, sizes_ml: [350, 500]}},
  foods: {gimbap: '참치김밥 (tuna gimbap)|meals-sides|roll=230|420 15 62 12 4 5 820 2', soondubu: '순두부찌개|soups-sauces|pot=450|310 23 12 19 3 4 1450 4', bulgogi: 'Bulgogi|beef|cup=150|330 28 13 18 1 10 720 6.5', miyeok: '미역국 with beef|soups-sauces|bowl=350|110 9 5 6 2 1 680 1.8|iron 1.8', japchae: '엄마 잡채|meals-sides|plate=220|340 9 52 11 4 10 690 1.8', banchan: '반찬 (spinach, bean sprouts, radish)|vegetables|3 small dishes=180|120 6 11 6 5 4 520 .8|iron 2.6', juk: '전복죽|cereals|bowl=400|280 12 47 5 1 1 610 1', tteok: '인절미|sweets|3 pieces=75|180 4 36 2 2 8 110 .3'},
  menu: {
    b: ['4 | latte_iced 1', '2 | coffee_iced 1; mandarin 1', '1.6 off | egg_fried 2; rice .75; nori 3g', '1.4 >2026-03 | cereal_bran 1; soy_milk 1; strawberries 100-150g'],
    l: ['3 | c:gimbap 1', '2.4 | c:soondubu 1; rice .75', '2 work | side_salad 2; salmon .75; vinaigrette 1', '1.4 | bibimbap 2; gochujang 1; egg_fried 1', '1 | c:juk 1; c:banchan .5'],
    d: ['3 | c:bulgogi 1; rice .75; c:banchan 1; kimchi .25; lettuce 1', '2.4 | c:miyeok 1; rice .75; c:banchan 1; mackerel .5', '2 | pork_belly 90-120g; kimchi .5; rice .75; lettuce 2; c:banchan .5', '1.6 | c:japchae 1; tofu_firm 1', '1.2 | soup_ramen_veg 1.5; egg 1', '1 sat | tteokbokki 1; egg_roll_veg 1', '1 >2026-03 | clams 12; c:banchan 1; rice .75'],
    s: ['3 | orange 1 / strawberries 120-180g / pear_asian .5', '2 | yog_greek_fruit 1', '1.4 ev | c:tteok 1; tea_green 1', '1.2 | boba 1', '1 | almonds 15-20g', '1 ev | shrimp_chips .75']
  },
  special: {'2026-06-21': {b: 'c:miyeok 1; rice 1'}},
  weigh: {p: .3, unit: 'kg', dev: 'Bluetooth scale', sd: .3}, read: {energy_level: {p: .25, v: [['2026-02-23', 4], ['2026-05-31', 7], ['2026-10-25', 6]], sd: 1.2}}, labs: [['2026-02-25', 'ferritin 7, hemoglobin 10.6, iron_serum 28'], ['2026-05-27', 'ferritin 26, hemoglobin 12.4'], ['2026-09-23', 'ferritin 34, hemoglobin 12.8']],
  exercise: ['.4 sun,mon | "Reformer Pilates" 50 | 11:00-12:00 | 160-220', '.25 wed | 17190 30-45 | 20:45-21:15'], water: {p: .3, n: [4, 6], sizes: [350, 500]},
  targets: [['2026-02-25', 'ferritin 7. dr yoon said 18 mg iron + pills', 'iron >18; vitamin_c >90; kcal 1650']], favorites: 6, meals: ['집밥 = c:bulgogi 1; rice .75; c:banchan 1; kimchi .25'],
  notes: ['2026-02-23|almost fainted with a client on the table (she was fine)', '2026-02-25|ferritin 7. seven', '2026-04-04|hair is falling out less??', '2026-05-27|hemoglobin 12.4 엄마 said it was the 미역국', '2026-09-07|back to check after summer',
    'iron>16|iron {iron} without the pill', 'B:latte_iced|coffee an hour away from the pill, i remembered', 'D:pork_belly|삼겹살 with 언니', 'D:c:bulgogi|mom sent a cooler of banchan again', 'twice:c:banchan|banchan twice, no regrets', 'kcal<1200 full|small day. not on purpose', 'has:clams|clams have so much iron who knew']
},
{
  // Little Armenia, grandmother of six, cooks for everybody. High cholesterol. Her daughter set the app up; she writes full sentences.
  name: 'Anahit Sarkisyan', city: 'la', sex: 'f', born: '1963-03-08', cm: 157, act: 'moderate', honest: .8, work: 'none',
  traits: {diet: 'Armenian, Mediterranean', culture: 'Armenian, from Gyumri', goal: 'lower cholesterol without a second pill', condition: 'high cholesterol, knee arthritis', habits: 'logs right after washing the dishes'},
  out: ['l .4 | epl_breast 1; epl_salad .5', 's .3 | sb_chai 1!'],
  spans: [['2025-01-20', '2025-04-19', .8], ['2025-09-01', '2025-10-31', .4], ['2026-05-18', '2026-07-10', .5]], streak: 6, weekend: -.15,
  kg: [['2025-01-20', 74.5], ['2025-04-19', 72.1], ['2025-11-30', 73], ['2026-07-10', 71.6]],
  times: {b: '8:00-9:00', l: '13:30-14:30', d: '19:30-20:30'}, style: {live: 8, night: 2, morning: 0}, delay: [20, 55], slots: {b: .95, l: .85, d: .95, s: .5}, snack: {am: .3, pm: .5, ev: .4}, complete: .15,
  set: {highlighted: ['saturated', 'cholesterol', 'fiber', 'omega_3', 'potassium'], carbs: 'total', water: {unit: 'ml', goal_ml: 1500, sizes_ml: [200, 250]}},
  foods: {dolma: 'Tolma in Grape Leaves|meals-sides|piece=45|75 4 7 3.6 1 1 110 1.2', ghapama: 'Khashlama, lamb and vegetables|lamb-veal-game|bowl=400|420 34 24 21 5 6 640 9', spas: 'Spas (yogurt soup)|soups-sauces|bowl=300|190 9 24 6 1.5 8 380 3.5', lavashhome: 'Lavash, sheet|baked-goods|half sheet=45|125 4 25 .7 1 .5 190 .1', eech: 'Eech|grains-pasta|scoop=150|230 5 33 9 6 5 320 1.2', matsun: 'Matsun|dairy-eggs|small bowl=200|120 8 9 6 0 9 95 3.8', gata: 'Gata|baked-goods|slice=70|290 4 36 15 1 14 120 8.5', basturma: 'Basturma|sausages-deli|3 slices=25|60 8 1 2.6 0 0 390 1', harissa: 'Harissa (wheat and chicken)|poultry|bowl=350|400 32 48 9 8 1 520 2.6'},
  menu: {
    b: ['3 | c:lavashhome 1; feta 25-35g; tomato 4; cucumber .5; tea 1', '2 | egg 1; c:lavashhome 1; c:matsun 1; tea 1', '1.6 | oatmeal 1; walnuts 10-15g; honey .5; tea 1', '1 we | egg_fried 2; c:basturma 1; c:lavashhome 1; turkish_coffee 3', '1 | c:gata .5; turkish_coffee 3'],
    l: ['3 | c:spas 1; c:lavashhome 1; greens_mix 1', '2 | c:eech 1; cucumber .75; tomato 4; c:matsun .5', '2 | soup_lentil 1.5; c:lavashhome 1; olives 5', '1.6 | c:dolma 5-7; c:matsun .5', '1 | beans_white 1; onion .1; olive_oil 1; c:lavashhome 1'],
    d: ['3 | c:dolma 6-9; c:matsun .5; greens_mix 1.5 | left', '2 | c:ghapama 1; c:lavashhome 1', '2 | trout 1.5; bulgur 1; eggplant 1; olive_oil .5', '2 | chicken_thigh 2; rice_pilaf .75; cucumber .5; tomato 5 | left', '1.4 cold | c:harissa 1; butter .5', '1.4 sun | kabob_lamb 1; c:lavashhome 1; eggplant_dip 4; onion .1', '1.2 | green_beans 1.5; egg_scr 1; c:lavashhome 1'],
    s: ['3 | apple_s 1 / grapes 1 / pomegranate .5 / persimmon 1', '2 | walnuts 12-20g; raisins .15', '2 | turkish_coffee 3', '1.2 | c:gata .5; tea 1', '1 hot | watermelon 2 / figs 4']
  },
  special: {orthodox_christmas: {d: 'c:ghapama 1; rice_pilaf 1; wine_red 1'}, easter: {d: 'trout 2; rice_pilaf 1.5; egg 2; spinach 1; c:gata 1', log: true}, thanksgiving: {d: 'turkey_roast 3; rice_pilaf 1; c:dolma 5; c:gata .5'}},
  weigh: {p: .12, unit: 'kg', round: .5, sd: .4}, read: {pain: {p: .15, v: [['2025-01-20', 5], ['2026-07-10', 4]], sd: 1.5}, blood_pressure: {p: .12, v: [['2025-01-20', 134, 80], ['2026-07-10', 129, 78]], dev: 'BP monitor'}}, labs: [['2025-01-22', 'cholesterol_total 256, ldl_cholesterol 168, hdl_cholesterol 54'], ['2025-04-16', 'cholesterol_total 231, ldl_cholesterol 144, hdl_cholesterol 57'], ['2025-11-19', 'ldl_cholesterol 151'], ['2026-06-24', 'cholesterol_total 219, ldl_cholesterol 133, hdl_cholesterol 58']],
  exercise: ['.4 mon,wed,fri | 17152 25-40 | 9:30-10:30', '.2 tue,thu | 18355 45 | 11:00-11:15'],
  targets: [['2025-01-22', 'Doctor wants LDL under 130. Less butter, less lamb.', 'kcal 1600; saturated <14; fiber >22']], favorites: 5,
  team: {rd: 'dietitian|Sona Mkrtchyan'}, people: ['Lilit Sarkisyan'], share: ['2025-02-03 rd invite diary,bio:ldl_cholesterol until 2025-05-31', '2025-02-05 rd accept', '2025-02-19 rd propose saturated <12 from 2025-02-24 | Tolma with half the meat and more herbs. You will not miss it.', '2025-02-21 rd no | My grandchildren will miss it.'],
  notes: ['2025-01-20|My daughter Lilit put this program on my telephone. I will try.', '2025-03-08|My birthday and Women\'s Day, so nobody can tell me not to eat gata.', '2025-04-16|LDL is 144. Before it was 168. The doctor asked for my eech recipe.', '2025-04-20|Easter. We broke eggs, Davit won.', '2025-09-01|The children are in school. I have time again.', '2026-06-24|133. Lilit cried, I told her it is only a number.',
    'D:c:dolma|I rolled eighty tolma today. I ate these, the rest went to three houses.', 'B:c:gata|Half a piece of gata with coffee. The other half was calling me.', 'D:kabob_lamb|My son made khorovats. He burned one side, I said nothing.', 'cold D:c:harissa|Harissa needs six hours. Nobody should count calories in harissa.', 'has:pomegranate|Pomegranates from my neighbor\'s tree.', 'na>2300|Too much cheese and basturma today, I know.', 'has:c:matsun ex|I walked to the market and back for the good matsun.']
},
{
  // Leimert Park, strength coach. Keto since summer, four big meals of meat and eggs. Confident, brief.
  name: 'Marcus Dupree', city: 'la', sex: 'm', born: '1987-12-02', cm: 188, act: 'active', honest: .95,
  traits: {diet: 'keto', culture: 'African American', goal: 'lose fat, keep the deadlift', condition: 'none', habits: 'two meals a day inside eight hours, 16:8'},
  out: ['l 1 | ino_protein 2', 'l .6 | epl_breast 2; epl_thigh 1', 'd .4 | ch_steak 2; ch_guac 1; ch_cheese 1; ch_fajita 1'],
  spans: [['2026-06-01', '2026-09-20', .8], ['2026-10-26', null, .7]], streak: 10,
  lb: [['2026-06-01', 246], ['2026-07-01', 238], ['2026-09-20', 226], ['2026-11-18', 223]],
  times: {b: '12:10-12:50 12:30-13:30', l: '15:45-16:30', d: '19:00-20:00'}, style: {live: 9, night: 1, morning: 0}, slots: {b: .98, l: .5, d: .98, s: .5}, snack: {am: 0, pm: .35, ev: .1}, complete: .6,
  level: 'moderate', set: {highlighted: ['carbs', 'protein', 'fat', 'sodium', 'magnesium', 'potassium'], carbs: 'net', diary: {groups: {breakfast: 'Break fast', lunch: 'Shake', dinner: 'Last meal'}}},
  foods: {links: 'Hot links, Slauson|sausages-deli|link=110|340 17 3 29 0 1 1050 10', brisket: 'Smoked brisket, fatty|beef|half pound=227|760 58 0 57 0 0 890 22', keto_bread: 'Keto bun|baked-goods|bun=60|90 9 20 5 15 1 260 .5', pork: 'Bone-in pork chop, cast iron|pork|chop=240|560 58 0 35 0 0 620 11'},
  menu: {
    b: ['4 | egg_fried 4,5,6; bacon 5-8; avocado 1; coffee 2', '2.4 | c:keto_bread 1; beef_patty 3; cheddar 2; lettuce 2; mayo 1; pickles 1', '2 | omelet_cheese 5; spinach 1; sausage_link 4', '1.4 we | c:brisket 1; egg_fried 3'],
    l: ['3 | premier_shake 1', '1.4 | beef_jerky 40-60g; mozzarella 2', '1 | tuna_can 2; mayo 2'],
    d: ['3 | beef_ribeye 1.5; asparagus 1; butter 1', '2.4 | chicken_thigh_skin 4,5; collards_ham 1.5', '2.4 | salmon 2; broccoli_oil 1.5; butter 1', '2 | c:pork 1; cauliflower 1.5; cheddar 1', '1.6 | wings 9-13; ranch 2; celery 80g', '1.4 we | c:brisket 1; c:links 1; coleslaw .33'],
    s: ['3 | almonds 30-45g', '2 | pork_rinds 1', '2 | mozzarella 2', '1 | olives 12']
  },
  special: {july4: {d: 'pork_ribs 8; c:links 1; collards 1', log: true}},
  weigh: {p: .55, unit: 'lb', dev: 'Smart scale', sd: .7}, read: {ketones: {p: .35, v: [['2026-06-01', .2], ['2026-06-12', 1.3], ['2026-09-20', 1.6], ['2026-10-26', .6], ['2026-11-18', 1.4]], sd: .35, min: .1, dev: 'Ketone meter'}, deadlift: {on: [['2026-06-05', 495], ['2026-07-10', 485], ['2026-08-21', 505], ['2026-09-18', 515], ['2026-11-06', 500]], round: 5, at: '17:30-18:00'}, waist: {p: .04, v: [['2026-06-01', 41], ['2026-11-18', 37]], unit: 'in', sd: .2}},
  measures: {deadlift: 'Deadlift 1RM|lb|body|45|1100'}, exercise: ['.9 mon,wed,fri | 02050 60-80 | 10:00-10:45', '.6 tue,sat | 02058 20-25 | 9:30-10:00', '.4 sun | 17082 60-90 | 8:00-9:00'],
  fasts: [{from: '2026-06-01', p: .75, preset: '16-8', notes: ['Clean.', 'Coached fasted, fine.']}], targets: [['2026-06-01', 'Strict. 30 net or less.', 'kcal 2600; macro 28/5/67; carbs <45']], goals: [['2026-06-01', '220 lb 1.5/wk']], favorites: 6,
  notes: ['2026-06-01|{lb}. Can\'t coach what I won\'t do.', '2026-06-06|Keto flu. Salt, water, shut up.', '2026-07-04|Ribs dry rub, no sauce. Nobody died.', '2026-08-21|505 while in a deficit. Somebody argue with me.', '2026-10-26|Had bread for a month. Felt great. Looked worse.',
    'carb<25|{carb} g total carbs.', 'pro>210|{pro} protein.', 'D:beef_ribeye|Ribeye, butter, done.', 'B:c:brisket|Leftover brisket and eggs is the best breakfast in Los Angeles.', 'has:c:links|Links off Slauson. Sodium through the roof, sue me.', 'kcal<1900|Too low. Fix it.']
},
{
  // UCLA junior from a Salvadoran family in Pico-Union. Iron runs low, money too. Logs during the quarter, vanishes at finals.
  name: 'Camila Reyes', city: 'la', sex: 'f', born: '2005-09-30', cm: 156, act: 'moderate', honest: .75,
  traits: {diet: 'dining hall and her mother\'s Salvadoran food', culture: 'Salvadoran American', goal: 'eat enough on a student budget', condition: 'none', habits: 'logs in term time, disappears at finals'},
  out: ['l .6 | dt_bean 1', 'b .6 | sb_oat 1; sb_cold 1!', 's .5 | jj_carib .75'],
  spans: [['2025-09-25', '2025-11-20', .62], ['2026-01-05', '2026-06-05', .58], ['2026-06-29', '2026-08-30', .35], ['2026-09-14', null, .6]], streak: 3, weekend: -.2,
  lb: [['2025-09-25', 124], ['2026-05-15', 129], ['2026-11-09', 127]],
  times: {b: '9:00-10:30 11:00-12:30', l: '13:00-14:30', d: '18:00-20:30'}, style: {live: 6, night: 3, morning: 2}, slots: {b: .6, l: .8, d: .85, s: .6}, snack: {am: .15, pm: .55, ev: .5}, uncategorized: .12, complete: 0, edits: .01,
  set: {highlighted: ['iron', 'protein', 'calcium', 'fiber']},
  foods: {dining: 'dining hall plate (rice bowl station)|meals-sides|bowl=420|590 27 78 19 7 7 1080 4', pupmom: 'mami\'s pupusas revueltas|meals-sides|pupusa=140|330 13 36 15 4 1 480 6', curtido: 'curtido|vegetables|scoop=60|20 .6 4 .2 1.3 2 160 0', horchatasal: 'horchata de morro|beverages|glass=300|170 3 33 3 1 23 25 .5', platanos: 'plátanos con crema y frijoles|vegetables|plate=260|480 9 72 18 9 27 420 7'},
  menu: {
    b: ['3 | coffee_iced 1; creamer 1; muffin 1', '2 | granola_bar 1; banana 1', '1.5 we | c:platanos 1; egg_fried 1; coffee 1', '1.2 | bagel 1; cream_cheese 2', '1 | mcd_sausage_burrito 2; coffee_iced 1'],
    l: ['4 wd | c:dining 1', '2 wd | sub_turkey 1; chips 1', '2 we | c:pupmom 2,3; c:curtido 1; c:horchatasal 1 ?50', '1 | pizza_pep 2; cola 12', '1.2 | tb_beanburrito 1; tb_softtaco 1'],
    d: ['3 wd | c:dining 1', '2 | maruchan 2; egg 1', '2 we | c:pupmom 2; c:curtido 1; beans_refried .5', '1.4 | burrito_bowl 1; tortilla_chips 1', '1.4 | pasta 1.5; marinara .75; parmesan 2', '1 fri | orange_chicken 1; fried_rice 1', '1 | quesadilla 1; salsa 2'],
    s: ['3 | hot_chips 1', '2 | boba 1', '2 ev | cookie_choc 2', '2 | apple_s 1 / mandarin 2 / grapes 1', '1 ev | energy_drink 1', '1 | mango 1; hot_sauce 1']
  },
  weigh: {p: .03, unit: 'lb', round: 1, sd: 1}, read: {mood: {p: .2, v: 6, sd: 1.8}, sleep: {p: .12, v: 5.9, sd: 1.1}}, exercise: ['.35 tue,thu | 03031 60 | 19:30-20:00', '.4 wd | 17200 20-30 | 8:30-9:30'], logsExercise: .5, favorites: 2,
  targets: [['2025-09-25', 'nutrition 101 assignment lol', 'kcal 1900; protein >60; iron >18']],
  notes: ['2025-09-25|this is for a class but i might keep doing it', '2025-10-31|costume: tired', '2025-11-20|finals in 2 weeks bye', '2026-01-05|new quarter new me (2)', '2026-03-30|spring quarter. sunlight!', '2026-09-24|junior year. actually need this now',
    'D:maruchan|ramen but with an egg so it\'s a meal', 'S:energy_drink|orgo made me do it', 'we L:c:pupmom|went home. mami thinks i\'m starving. i am', 'S:boba|boba is a food group', 'kcal<1100|forgot food existed', 'late|yesterday was a blur', 'L:c:dining wd|dining hall rice bowl #400']
},
{
  // Westwood, attorney, had a stent in 2024. Persian table, statin, wine on Fridays. Writes like a lawyer.
  name: 'Darius Farahani', city: 'la', sex: 'm', born: '1970-10-12', cm: 179, act: 'moderate', honest: .87,
  traits: {diet: 'Persian, heart-healthy', culture: 'Iranian American', goal: 'LDL under 70', condition: 'coronary artery disease (stent)', habits: 'complete on workdays, vague on weekends'},
  out: ['l .5 | cpk_salad 1', 'b .5 | sb_whitebites 1; sb_latte 1!'],
  spans: [['2025-03-03', '2025-05-30', .6], ['2026-01-12', '2026-03-13', .55], ['2026-04-20', '2026-05-08', .7]], streak: 5, weekend: -.35,
  kg: [['2025-03-03', 88.4], ['2025-06-20', 85.2], ['2026-01-12', 87], ['2026-05-08', 84.6]],
  times: {b: '6:45-7:20 9:00-10:00', l: '12:30-13:30', d: '20:00-21:00'}, style: {live: 5, night: 4, morning: 1}, slots: {b: .95, l: .9, d: .9, s: .5}, snack: {am: .25, pm: .5, ev: .4}, complete: .25,
  set: {highlighted: ['saturated', 'omega_3', 'fiber', 'cholesterol', 'sodium', 'alcohol', 'potassium'], water: {unit: 'ml', goal_ml: 2000, sizes_ml: [250, 500]}},
  foods: {ghormeh: ['Ghormeh Sabzi|lamb-veal-game|cup=250|360 26 18 21 6 3 690 6.5', '@2026-01-12 Ghormeh Sabzi (veal round, half the oil)|lamb-veal-game|cup=250|260 27 18 9 6 3 520 2.6'], joojeh: 'Joojeh Kabob|poultry|skewer=200|320 42 4 14 .5 2 640 2.8', tahdig: 'Tahdig, a disciplined amount|grains-pasta|piece=50|140 2 21 5 .5 0 120 .7', mirza: 'Mirza Ghasemi|vegetables|half cup=130|150 6 9 10 3 5 410 1.8', ash: 'Ash Reshteh|soups-sauces|bowl=400|340 16 55 7 12 5 880 1.2', sabzi: 'Sabzi Khordan|vegetables|handful=50|15 1 2.5 .3 1.6 .4 15 0', barbari: 'Barbari|baked-goods|piece=60|160 5 32 1.2 1.5 1 310 .2', maast: 'Maast-o-Khiar|dairy-eggs|half cup=130|85 6 9 2.6 1 7 210 1.4', bamieh: 'Zoolbia Bamieh|sweets|2 pieces=40|150 1 22 6.5 .3 15 25 1'},
  menu: {
    b: ['3 wd | c:barbari 1; feta 20-30g; walnuts 10-14g; cucumber .4; tea 2', '3 wd | oatmeal 1; blueberries 70-100g; flax 1; tea 1', '2 we | egg_scr 2; tomato 5; c:barbari 1; tea 2', '1 wd | cappuccino 1; croissant 1'],
    l: ['3 wd | side_salad 2; salmon_grilled 1; vinaigrette 1.5', '2 wd | c:joojeh 1; rice .75; tomato 4; c:sabzi 1', '2 wd | turkey_sand 1; apple 1', '1.4 wd | sushi_salmon 8; miso_soup 1; edamame .5', '2 we | c:ash 1; c:barbari .5'],
    d: ['3 | c:ghormeh 1; rice .75; c:maast 1; c:sabzi 1 | left', '2.4 | c:joojeh 1; rice .75; c:tahdig 1; tomato 5; c:maast 1', '2 | trout 2; rice .75; c:sabzi 1; broccoli 1', '1.6 | c:mirza 1.5; c:barbari 1; c:maast 1', '1.4 cold | c:ash 1.25; c:barbari 1', '1.4 fri | tuna_steak 170g; asparagus 1; wine_red 1,2; olive_oil 1', '1 we | lamb_chop 2; potato_roast 1; greens_mix 2; vinaigrette 1; wine_red 1'],
    s: ['3 | pistachios 20-30g; tea 1', '2 | dates 2; tea 1', '2 | orange 1 / cucumber 1 / pear 1 / pomegranate .75', '1 ev | choc_dark 2', '.8 | c:bamieh 1; tea 1']
  },
  special: {nowruz: {d: 'fish_steamed 180g; rice 1.5; c:tahdig 1; c:sabzi 2', s: 'pistachios 25g; c:bamieh 1; tea 2', log: true}, '2025-04-02': {l: 'c:ash 1; c:joojeh 1; watermelon 2'}},
  weigh: {p: .3, unit: 'kg', dev: 'Bathroom scale', sd: .5}, read: {blood_pressure: {p: .35, v: [['2025-03-03', 132, 84], ['2026-05-08', 122, 77]], pulse: 62, dev: 'Cuff at my desk'}}, labs: [['2025-03-05', 'ldl_cholesterol 91, cholesterol_total 163, hdl_cholesterol 41, triglycerides 155, crp 2.1'], ['2025-06-18', 'ldl_cholesterol 74, hdl_cholesterol 44, triglycerides 121'], ['2026-01-14', 'ldl_cholesterol 82, crp 1.6'], ['2026-05-06', 'ldl_cholesterol 66, hdl_cholesterol 46, triglycerides 108, crp .9']],
  exercise: ['.5 mon,wed,fri | 02048 30-40 | 6:00-6:10', '.35 we | 15680 75 | 9:00-10:00', '.25 thu | 17190 40 | 18:15-18:40'], targets: [['2025-03-05', 'Dr. Oduya: LDL below 70, saturated fat below 6% of energy.', 'saturated <14; fiber >30; sodium <2000', 'pro'], ['2026-01-12', 'Resuming. The evidence from December was not favorable.', 'kcal 2000; alcohol <28']], favorites: 5,
  team: {card: 'clinician|Dr. Bimpe Oduya'}, share: ['2025-03-06 card invite diary,targets,bio:ldl_cholesterol+blood_pressure until 2026-06-30', '2025-03-10 card accept', '2026-01-20 card propose omega_3 >2 from 2026-01-26 | Fish twice a week, walnuts on the other days.', '2026-01-21 card yes | Agreed. For the record I already do.'],
  notes: ['2025-03-03|One stent, one statin, one food diary. In that order.', '2025-03-20|Nowruz. Sabzi polo ba mahi is, conveniently, heart-healthy.', '2025-04-02|Sizdah Bedar at Griffith Park. Quantities disputed.', '2026-01-12|See December. Actually, do not see December.', '2026-05-06|LDL 66. I rest my case.',
    'D:c:tahdig|One piece of tahdig. My mother would consider this an insult.', 'S:pistachios|Pistachios, shelled by hand. Slows the witness down.', 'sat<9 full|{sat} g saturated. Entered into evidence.', 'fri D:wine_red|Friday. Two glasses at most, stipulated.', 'D:lamb_chop|Lamb chops. No further questions.', 'night wd|Deposition ran to seven. Reconstructed from memory.', 'L:sushi_salmon|Client lunch. Low-sodium soy, by the drop.']
},
{
  // Silver Lake, TV writer, celiac since 2023. Every label is read. Dry jokes.
  name: 'Sloane Whitaker', city: 'la', sex: 'f', born: '1993-02-11', cm: 174, act: 'moderate', honest: .88,
  traits: {diet: 'gluten-free', culture: 'American', goal: 'stay symptom-free, regain lost weight', condition: 'celiac disease', habits: 'logs symptoms beside food'},
  out: ['l .6 | cpk_pea 1; side_salad 1', 'b .7 | sb_whitebites 1; sb_cold 1!', 's .4 | jj_acai .5'],
  never: 'gluten', spans: [['2025-02-03', '2025-05-11', .7], ['2025-08-25', '2025-10-19', .5], ['2026-01-20', '2026-03-29', .6], ['2026-10-05', null, .55]], streak: 6,
  lb: [['2025-02-03', 124], ['2025-05-11', 128], ['2025-10-19', 131], ['2026-03-29', 133], ['2026-11-18', 135]],
  times: {b: '9:30-10:30 10:00-11:30', l: '13:30-14:30', d: '19:30-21:00'}, style: {live: 6, night: 3, morning: 1}, slots: {b: .85, l: .85, d: .9, s: .55}, snack: {am: .1, pm: .6, ev: .5}, complete: .12,
  set: {highlighted: ['iron', 'fiber', 'calcium', 'folate', 'vitamin_d', 'zinc', 'vitamin_b12'], carbs: 'net'},
  foods: {gfpizza: 'GF margherita, the one place I trust|meals-sides|personal pizza=330|780 30 98 29 5 8 1320 13', gftoast: 'GF sourdough from the farmers market|baked-goods|slice=55|130 2.5 26 1.8 2 2 260 .3', khao: 'Khao soi with rice noodles|soups-sauces|bowl=550|640 31 62 30 4 9 1350 16', larb: 'Larb gai|poultry|plate=280|310 33 14 14 3 5 980 3.5', matcha: 'Oat matcha, overpriced|beverages|12 oz=355|170 3 25 6 2 14 115 .6|caffeine 80'},
  recipes: {chickpeapasta: 'Chickpea Pasta with Broccoli|3|banza 3; broccoli_oil 2; parmesan 5; olive_oil 1.5', tacos: 'Sheet Pan Sweet Potato Tacos|2|corn_tortilla 6; sweet_potato 1.5; beans_black 1; avocado .5; salsa 4'},
  menu: {
    b: ['3 | c:gftoast 1,2; avocado .5; egg_fried 1; coffee 1', '2 | yog_greek_whole 1; strawberries 80-120g; pumpkin_seeds 12-18g; coffee 1', '1.6 | c:matcha 1; banana 1', '1.4 | egg_scr 2; hash_browns .75; coffee 1; oat_milk .25', '1 we | pancake_gf 3; maple 2; blueberries 80g; coffee 1'],
    l: ['2.4 | side_salad 2; chicken_breast 100-140g; chickpeas .5; vinaigrette 1.5', '2 | r:chickpeapasta 1', '1.6 | c:larb 1; rice .75', '1.6 | burrito_bowl 1', '1.2 | tuna_can 1; mayo 1; bread_gf 2; pickles 1', '1 | soup_tomato 1.5; siete_chips 1; cheddar 1'],
    d: ['2.4 | r:tacos 1 | left', '2 | r:chickpeapasta 1.25 | left', '2 | salmon 1; quinoa .75; kale 1; olive_oil .5', '1.6 | c:khao 1', '1.6 | c:gfpizza 1; wine_red 1', '1.6 | chicken_thigh_skin 2; potato_roast 1; green_beans 1', '1 | beef_steak 1; potato_baked 1; sour_cream 2; side_salad 1; wine_red 1'],
    s: ['3 | almonds 20-30g', '2 | rice_cake 2; almond_butter 1', '2 | siete_chips 1; guacamole 3', '1.6 ev | choc_dark 3', '1.4 | apple 1 / mandarin 2', '1 ev | cookie_gf 2', '1 ev | ice_cream_van 1']
  },
  sick: [['2025-09-13', '2025-09-15']], weigh: {p: .12, unit: 'lb', round: .5, sd: .6}, read: {gut: {p: .4, v: 2, sd: 1.5}}, measures: {gut: 'Gut feeling (bad = 10)|/10|mental|0|10'},
  labs: [['2025-02-05', 'ferritin 12, vitamin_d_25oh 21, hemoglobin 11.9'], ['2025-10-08', 'ferritin 29, vitamin_d_25oh 33'], ['2026-03-11', 'ferritin 41, hemoglobin 13.1, vitamin_b12_serum 512']],
  exercise: ['.4 wed,sat | 17082 45-75 | 8:00-9:30', '.35 mon,thu | 02175 60 | 18:00-18:30'], targets: [['2025-02-03', 'GI: iron, D, calcium. And gain ten pounds, which nobody in this town has ever been told.', 'kcal 2100; iron >18; fiber >25; calcium >1000']], level: 'light', goals: [['2025-02-03', '134 lb .2/wk']], favorites: 5,
  notes: ['2025-02-03|Rebooting the food diary. Season 2. Same villain.', '2025-09-13|Glutened. Soy sauce in a "rice bowl". I would like to speak to the showrunner.', '2025-10-08|Ferritin tripled-ish. My blood has an arc.', '2026-01-20|Staffed on a new show. Craft services is 90% bagel.', '2026-10-05|Room is on hiatus, so I have hours to weigh almonds.',
    'D:c:gfpizza|Dedicated fryer, dedicated oven, dedicated me.', 'D:c:khao|Khao soi, rice noodles, no crispy topping. Mourning the topping.', 'S:cookie_gf|GF cookies taste like a memory of a cookie.', 'B:c:matcha|Eight dollar matcha. Tax deductible if I cry in it.', 'fib>30|{fib} g fiber. Notable guest star: chickpea.', 'late|Wrote until 3, ate at some point.', 'kcal>2300|{kcal} kcal and no symptoms. Roll credits.']
},
{
  // Historic Filipinotown, retired postal clerk. Gout and pressure; loves vinegar, pork and his late wife's recipes.
  name: 'Teodoro Bautista', city: 'la', sex: 'm', born: '1956-05-05', cm: 165, act: 'sedentary', honest: .85, work: 'none',
  traits: {diet: 'Filipino', culture: 'Filipino American', goal: 'blood pressure and uric acid down', condition: 'hypertension, gout', habits: 'logs two days a week when his grandson visits, then daily before the doctor'},
  out: ['b .8 | bread_ww 2; egg 1; coffee 1', 'l 1 | congee_meat 1.25; egg 1', 'l .7 | sardines 1; tomato 4; rice .75', 'd 1 | milkfish 110-140g; eggplant 1; rice .75', 'd .8 | squash 1; shrimp 8; rice .75', 'd .6 >2026-03 | tofu_firm 1; bok_choy 1; rice .75', 'l .4 | epl_thigh 1; epl_leg 1; rice .75', 's .3 | dt_fish 1'],
  spans: [['2025-05-12', '2025-11-30', .3], ['2026-03-02', '2026-04-15', .85], ['2026-06-20', null, .25]], streak: 2,
  lb: [['2025-05-12', 168], ['2026-04-15', 163], ['2026-11-18', 162]],
  times: {b: '6:00-7:00', l: '11:30-12:15', d: '17:30-18:15'}, style: {live: 3, night: 7, morning: 0}, nightAt: '19:00-20:15', slots: {b: .95, l: .9, d: .95, s: .5}, snack: {am: .3, pm: .55, ev: .2}, complete: .05,
  set: {highlighted: ['sodium', 'potassium', 'protein', 'fiber', 'saturated'], carbs: 'total'},
  foods: {adobo: ['Adobo ni Cora|pork|cup=200|420 33 6 29 .5 2 1180 9', '@2026-03-02 Adobo ni Cora, half toyo, more suka|pork|cup=200|390 33 5 26 .5 2 620 8'], sinangag: 'Sinangag|grains-pasta|cup=165|280 5 46 8 1 0 290 1.3', sinigang: 'Sinigang na isda|soups-sauces|bowl=450|230 27 17 6 4 7 1050 1.5', pinakbet: 'Pinakbet|vegetables|cup=200|140 7 16 6 5 7 620 1.6', tuyo: 'Tuyo|fish-seafood|2 pieces=30|90 15 0 3 0 0 1150 .8', monggo: 'Monggo with malunggay|legumes|bowl=300|250 16 36 5 11 4 540 1', pandesal: 'Pandesal|baked-goods|piece=35|100 3 18 1.6 .7 2.5 150 .5', tilapia: 'Fried tilapia, whole small|fish-seafood|fish=130|270 32 4 14 0 0 320 3', turon: 'Turon|sweets|piece=75|180 1 31 6 2 17 30 1'},
  menu: {
    b: ['3 | c:sinangag 1; egg_fried 1; c:tuyo .5; tomato 3; coffee 1', '3 | c:pandesal 2; peanut_butter 1; coffee 1', '2 | oatmeal_milk 1; banana .5; coffee 1', '1.2 <2026-03 | spam 60-80g; egg_fried 1; rice 1; coffee 1'],
    l: ['3 | c:monggo 1; rice 1', '2.4 | c:sinigang 1; rice 1', '2 | c:tilapia 1; rice 1; tomato 4; onion .1', '1.6 | c:pinakbet 1; rice 1'],
    d: ['3 | c:adobo .75-1; rice 1,1.5; c:pinakbet .5 | left', '2.4 | c:sinigang 1; rice 1', '2 | c:pinakbet 1; c:tilapia 1; rice 1', '1.6 | chicken_stew 1; rice 1; bitter_melon .5', '1.2 sun | egg_roll_pork 2; noodles 1.5; chicken_thigh 1'],
    s: ['3 | mango .75 / papaya 1 / banana 1', '1.6 | c:turon 1; coffee 1', '1.6 | crackers 6; coffee 1', '1 | jackfruit .5', '1 | cherries 1']
  },
  special: {christmas: {d: 'c:adobo 1; ham_deli 3; rice 1; flan .33'}, easter: {l: 'c:adobo 1; rice 1.5'}},
  weigh: {p: .15, unit: 'lb', round: 1, sd: .6}, read: {blood_pressure: {p: .75, v: [['2025-05-12', 156, 88], ['2025-11-30', 150, 85], ['2026-04-15', 138, 80], ['2026-11-18', 135, 78]], pulse: 71, dev: 'Upper-arm cuff'}}, labs: [['2025-05-14', 'uric_acid 8.4, creatinine 1.2'], ['2026-04-15', 'uric_acid 6.3, creatinine 1.1'], ['2026-10-14', 'uric_acid 6.0']],
  exercise: ['.3 | 17151 20-30 | 7:15-8:00', '.2 sat | 03040 60 | 14:00-14:30'], targets: [['2025-05-12', 'BP and gout. Less patis, less toyo.', 'sodium <2300'], ['2026-03-02', 'Dr. Lim-Aquino: sodium below 1,500 mg.', 'sodium <1500', 'pro']], favorites: 4,
  team: {pcp: 'clinician|Dr. Grace Lim-Aquino'}, people: ['Miguel Bautista'], share: ['2026-03-02 pcp invite diary,targets,bio:blood_pressure+uric_acid until 2026-12-31', '2026-03-03 pcp accept'],
  notes: ['2025-05-12|My grandson Miguel types, I talk.', '2025-07-04|Cora\'s birthday. Cooked her adobo. Same smell.', '2026-03-02|1,500 mg of sodium. One tuyo is already 1,000. God help me.', '2026-04-15|Doctor says keep going.', '2026-10-14|No gout since last year.',
    'has:c:tuyo|One tuyo only, shared with the cat.', 'D:c:sinigang|Sinigang, very sour, that is how it should be.', 'na<1900 >2026-03|{na} sodium. Food has no soul today.', 'has:c:turon|Miguel brought turon from Temple Street.', 'B:c:sinangag|Breakfast for a man who used to sort mail at 4 am.', 'na>3000|Too salty. {na}. I blame the patis.']
},
{
  // Venice, ceramics teacher, vegetarian, first baby due 2026-12-30. Nauseous spring, hungry autumn.
  name: 'Brooke Lindgren', city: 'la', sex: 'f', born: '1990-08-06', cm: 170, act: 'moderate', honest: .9, work: 'tue,wed,thu,sat',
  traits: {diet: 'vegetarian', culture: 'Swedish American', goal: 'a healthy pregnancy', condition: 'pregnancy', habits: 'every day in the third trimester'},
  on: {'2026-11-15': {s: 'cake_white 2'}},
  out: ['l .6 | pan_tomato 1; pan_everything 1', 'b .5 | sb_oat 1; sb_iced 1!', 's .5 | jj_mango 1'],
  life: [{kind: 'pregnancy', from: '2026-03-25', to: '2026-12-30'}], never: 'meat fish shellfish alcohol', spans: [['2026-05-04', '2026-06-30', .5], ['2026-07-20', '2026-09-06', .45], ['2026-09-28', null, .9]], streak: 6,
  lb: [['2026-05-04', 138], ['2026-06-30', 142], ['2026-09-28', 155], ['2026-11-18', 163]], phases: {t1: ['2026-05-04', '2026-06-20'], t3: ['2026-09-30', null]},
  times: {b: '7:30-8:30 8:30-9:30', l: '12:15-13:15', d: '18:00-19:00'}, style: {live: 7, night: 2, morning: 1}, slots: {b: .95, l: .9, d: .9, s: .65}, snack: {am: .5, pm: .65, ev: .5}, complete: .18,
  set: {highlighted: ['folate', 'iron', 'calcium', 'iodine', 'choline', 'vitamin_b12', 'dha', 'protein'], carbs: 'net'},
  foods: {prenatal: 'Prenatal vitamin (gummy, 2)|snacks|2 gummies=6|15 0 4 0 0 3 5 0|folate 800, iodine 150, vitamin_d 15, vitamin_b12 5', smoothie: 'The smoothie (kefir, spinach, mango, hemp)|beverages|pint=450|310 16 42 10 6 30 130 3.2', knacke: 'Knäckebröd with egg|baked-goods|slice with egg=70|130 7 10 6.5 2 1 210 1.8', bowl: 'Market tofu grain bowl|meals-sides|bowl=430|560 22 66 23 11 9 780 3'},
  recipes: {dalsoup: 'Coconut Red Lentil Soup|5|lentils 3; carrots_raw 3; tomato 8; onion 1; coconut_oil 1.5; spinach_raw 4', frittata: 'Greens Frittata|4|egg 8; kale 2; feta 80g; olive_oil 1; onion .5'},
  menu: {
    b: ['4 t1 | saltines 6; tea_ginger 1', '2 t1 | bread_white 1; banana .5; tea_ginger 1', '2 t1 | c:prenatal 1!; eng_muffin 1; jam .5', '3 !t1 | c:prenatal 1!; c:smoothie 1', '3 !t1 | c:prenatal 1!; oatmeal_milk 1; walnuts 14-20g; blueberries 80-120g', '2 !t1 | c:prenatal 1!; c:knacke 2; orange 1', '1.4 !t1 off | c:prenatal 1!; pancake 3; yog_greek_whole .5; strawberries 100-140g; maple 1'],
    l: ['2 t1 | grilled_cheese 1; pickles 2', '2 t1 | potato_baked 1; cottage .5', '1 t1 | mac_cheese 1', '3 !t1 | c:bowl 1', '2.4 !t1 | r:dalsoup 1.5; bread_ww 2; butter 1', '2 !t1 | r:frittata 1.5; side_salad 1.5; vinaigrette 1; bread_ww 1', '1 !t1 | veg_wrap 1; chips 1; apple 1'],
    d: ['2 t1 | pasta 1.5; butter 1; parmesan 3', '1.4 t1 | rice 1; egg_scr 2; soy_sauce_ls .5', '3 !t1 | r:dalsoup 1.5; rice .75; yog_plain .25 | left', '2.4 !t1 | tofu_firm 1.5; stirfry_veg 1.5; rice_brown 1; peanuts 15g', '2 !t1 | lasagna_veg 1; side_salad 1; vinaigrette 1', '2 !t1 | impossible_patty 1; burger_bun 1; cheddar 1; sweet_potato 1', '1.6 !t1 | quesadilla 1; beans_black .75; guacamole 3', '1.2 !t1 | pizza_veg 3; side_salad 1'],
    s: ['3 t1 | popsicle 1 / pretzels 1 / lemonade 8', '3 !t1 | apple 1; almond_butter 1.5', '2.4 !t1 | yog_greek_whole 1; granola .25', '2 !t1 | dates 3; walnuts 12g', '2 t3 ev | milk_2 1; graham 2', '1.4 !t1 | mozzarella 1; pear 1', '1.4 t3 | pickles 2; cheddar 1', '1 ev | ice_cream 1']
  },
  weigh: {p: .13, unit: 'lb', round: .2, sd: .5, dev: 'Bathroom scale'}, read: {blood_pressure: {p: .3, v: [['2026-09-28', 112, 70], ['2026-11-18', 119, 75]], dev: 'Home cuff', from: '2026-09-28'}, sleep: {p: .3, v: [['2026-05-04', 7.6], ['2026-11-18', 6.1]], sd: .9}},
  labs: [['2026-05-20', 'hemoglobin 12.6, ferritin 34, tsh 1.8'], ['2026-10-02', 'hemoglobin 10.9, ferritin 15, glucose 84']], exercise: ['.4 off | 18240 30-40 | 10:00-11:00', '.4 | 17190 20-40 | 17:00-17:30', '.4 mon !t1 | "Prenatal yoga" 60 | 9:30-9:45 | 130-170'],
  targets: [['2026-05-05', 'Midwife list: folate, iodine, choline, iron.', 'folate >600; iodine >220; choline >450; iron >27'], ['2026-10-05', 'Anaemic at 28 weeks. Iron pills plus food.', 'iron >30; vitamin_c >120; kcal 2350']], favorites: 6, repeats: ['c:prenatal 1!|breakfast|daily|2026-07-20'],
  team: {mw: 'clinician|Odette Fairweather, CNM'}, share: ['2026-10-03 mw invite diary,targets,bio:weight+blood_pressure+hemoglobin until 2027-02-15', '2026-10-04 mw accept', '2026-11-13 mw propose protein >85 from 2026-11-19 | Last six weeks: a palm of protein at every meal, tofu counts.'],
  notes: ['2026-05-04|Crackers are a personality now.', '2026-05-20|Heartbeat. HEARTBEAT.', '2026-06-20|Ate a salad and kept it. Milestone.', '2026-07-20|Halfway-ish. Wheel throwing is hard when the wheel is you.', '2026-10-02|Anaemic. The baby is stealing my iron, already a teenager.', '2026-10-31|Dressed as a kiln. Something in the oven, get it.', '2026-11-15|Shower. So much cake, no wine, one diaper genie.',
    't3 S:pickles|Pickles and cheddar at 9 pm. Yes I know. Everyone knows.', '!t1 iron>20|Iron {iron} mg, spinach did its best.', '!t1 L:r:dalsoup|Made the lentil soup again, freezer is now 40% lentil soup.', 't1 kcal<1100|{kcal}. It\'s what stayed.', 't3 kcal>2500|{kcal}. She kicked after the second dinner, so she agrees.', '!t1 B:c:knacke|Mormor sent knäckebröd by mail. Best package.', 'ex !t1 has:apple|Swam like a manatee. Happy manatee.']
}
];
