#!/usr/bin/env node
'use strict';
// Morselog evaluation seed generator. Node built-ins only, offline and deterministic (mulberry32 streams
// from one fixed seed), so the same code always writes the same bytes.
//
//   node tools/generate-seeds.cjs --seed default            write seeds/default.json and print its statistics
//   node tools/generate-seeds.cjs --seed default --check    regenerate in memory and require: identical bytes,
//                                                           a valid seed (seed schema + the App's validateSeed)
//                                                           and every realism rule in check() below
//
// The default seed is one synthetic person, Maya Chen (acct-maya / person-maya), whose diary runs from
// 2025-01-02, the day the account opens, to the clock 2026-11-18T09:00:00-08:00 (686 days) in America/Los_Angeles. Every food she logs
// is a real catalog food (data/catalog.json, USDA FoodData Central), one of her own custom foods or one of
// her recipes; entries pin a food version and copy no nutrients. Her history is synthetic: meal templates
// with portion jitter, weekday/weekend habits, seasonal produce, holidays, two sparse travel weeks, eating
// out, notes, completed days, edits and deletes, target versions (a cardiologist's 1,500 mg sodium cap from
// 2026-10-15) and readings (weight, blood pressure, glucose). Mon 2026-11-16 is the Cronometer comparison
// day, entry for entry. Exercise, water, fasts, goals, macro plans, saved meals, further readings and shares follow from
// that diary and are made by tools/seed-areas.cjs.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const {addDays, daysBetween, localDate, MEALS} = require('../src/common.cjs');
const {addAreas, LISTS: AREA_LISTS} = require('./seed-areas.cjs');
const packageData = require('../src/data.cjs');

const APP_DIR = path.join(__dirname, '..');
const SEED_DIR = path.join(APP_DIR, 'seeds');
const VERSION = '3.0.0';
const PRNG_SEED = 20261118;
const TZ = 'America/Los_Angeles';
const CLOCK = require('../fixtures/clock.json').initial_time;     // 2026-11-18T09:00:00-08:00
const CLOCK_MS = Date.parse(CLOCK);
const FIRST = '2025-01-02';                                       // the day the account opens
const TODAY = '2026-11-18';
const MAX_BYTES = 1950000, MAX_REQUEST = 2 * 1024 * 1024;         // the file, and Core's limit for one env.load_seed request
const COMPARISON_DAY = '2026-11-16';

// ---------------------------------------------------------------------------------------------------
// Deterministic randomness: one mulberry32 stream per subsystem, so tuning one part leaves the others alone.
function mulberry32(a) {
  return () => {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
class Rng {
  constructor(name) {
    let h = PRNG_SEED >>> 0;
    for (const ch of name) h = Math.imul(h ^ ch.charCodeAt(0), 2654435761) >>> 0;
    this.next = mulberry32(h);
  }
  float() { return this.next(); }
  chance(p) { return this.next() < p; }
  int(a, b) { return a + Math.floor(this.next() * (b - a + 1)); }
  pick(list) { return list[Math.floor(this.next() * list.length)]; }
  normal() { const u = this.next() || 1e-9, v = this.next(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }
  // pairs: [[weight, value], ...]; a weight of 0 removes the option.
  weighted(pairs) {
    const live = pairs.filter(([w]) => w > 0), total = live.reduce((s, [w]) => s + w, 0);
    let x = this.next() * total;
    for (const [w, v] of live) { if ((x -= w) < 0) return v; }
    return live[live.length - 1][1];
  }
}

// ---------------------------------------------------------------------------------------------------
// Time. Local wall-clock times carry the America/Los_Angeles offset of their date (US rules: daylight time
// from the second Sunday of March to the first Sunday of November). No generated time falls between 00:00
// and 05:00, so the transition hours never matter. Travel weeks use the local offset of the place.
function nthSunday(year, month, n) {
  const first = new Date(Date.UTC(year, month - 1, 1)).getUTCDay();
  return year + '-' + String(month).padStart(2, '0') + '-' + String(1 + (7 - first) % 7 + 7 * (n - 1)).padStart(2, '0');
}
const laOffset = date => { const y = Number(date.slice(0, 4)); return date >= nthSunday(y, 3, 2) && date < nthSunday(y, 11, 1) ? '-07:00' : '-08:00'; };
// stamp(date, minutes after local midnight, offset?) -> "YYYY-MM-DDTHH:MM:00±hh:mm"; minutes may run past midnight.
function stamp(date, minutes, offset) {
  const d = addDays(date, Math.floor(minutes / 1440)), m = ((minutes % 1440) + 1440) % 1440;
  return d + 'T' + String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0') + ':00' + (offset || laOffset(d));
}
const ms = s => Date.parse(s);
const dow = date => (daysBetween('1970-01-01', date) + 4) % 7;          // 0 = Sunday
const monthOf = date => Number(date.slice(5, 7));
const between = (date, from, to) => date >= from && date <= to;

// ---------------------------------------------------------------------------------------------------
// Catalog foods used by the meal templates (short key -> catalog id). Every unit a template uses is checked
// against the food's FDC portions when the seed is built, so a rebuilt catalog cannot silently break it.
const FOOD = {
  oats_cooked: 'fdc-173905', oats_dry: 'fdc-173904', banana: 'fdc-173944', coffee: 'fdc-171890', decaf: 'fdc-171889',
  milk2: 'fdc-746778', milk_whole: 'fdc-746782', oat_milk: 'fdc-2257046', yogurt_greek: 'fdc-170894',
  yogurt_whole: 'fdc-171304', yogurt_strawberry: 'fdc-170901', blueberries: 'fdc-171711', strawberries: 'fdc-167762',
  raspberries: 'fdc-167755', egg: 'fdc-748967', toast_ww: 'fdc-172691', bread_white: 'fdc-2758993',
  bread_multigrain: 'fdc-2758995', english_muffin: 'fdc-172762', bagel: 'fdc-167533', cream_cheese: 'fdc-2346385',
  peanut_butter: 'fdc-2758989', honey: 'fdc-169640', maple: 'fdc-169661', avocado: 'fdc-2710824', chia: 'fdc-170554',
  flax: 'fdc-169414', walnuts: 'fdc-2346394', tea: 'fdc-173232', waffles: 'fdc-174085', french_toast: 'fdc-174998',
  turkey_sausage: 'fdc-746783', bacon: 'fdc-167914', cottage: 'fdc-172182',
  chicken_roast: 'fdc-171477', chicken_raw: 'fdc-171077', chicken_thigh: 'fdc-172389', rice_brown: 'fdc-169704',
  rice_white: 'fdc-169757', rice_short: 'fdc-168932', rice_restaurant: 'fdc-169712', rice_raw: 'fdc-2512381',
  broccoli_cooked: 'fdc-169967', broccoli_raw: 'fdc-170379', olive_oil: 'fdc-171413', canola: 'fdc-172336',
  soybean_oil: 'fdc-172370', romaine: 'fdc-2346389', green_leaf: 'fdc-169249', spinach_raw: 'fdc-168462',
  tomato_grape: 'fdc-321360', tomato_roma: 'fdc-1999634', cucumber: 'fdc-168409', carrots: 'fdc-170393',
  celery: 'fdc-2346405', onion: 'fdc-170000', red_onion: 'fdc-790577', scallion: 'fdc-170005', garlic: 'fdc-169230',
  bell_pepper: 'fdc-170108', hummus: 'fdc-174289', feta: 'fdc-2259796', chickpeas: 'fdc-173757',
  chickpeas_canned: 'fdc-2644288', black_beans: 'fdc-2644285', kidney_beans: 'fdc-173740', lentils: 'fdc-172421',
  tuna: 'fdc-334194', mayo: 'fdc-171443', italian: 'fdc-171405', ranch: 'fdc-173592',
  apple: 'fdc-171688', apple_fuji: 'fdc-167793', apple_gala: 'fdc-168204', orange: 'fdc-746771', mandarin: 'fdc-2710832',
  pear: 'fdc-746773', peach: 'fdc-169928', nectarine: 'fdc-169914', watermelon: 'fdc-167765', cantaloupe: 'fdc-169092',
  cherries: 'fdc-2346399', grapes: 'fdc-2346412', kiwi: 'fdc-168153', mango: 'fdc-2710833', pineapple: 'fdc-2709260',
  soup_chicken_noodle: 'fdc-174064', soup_wonton: 'fdc-171821', tortilla_wheat: 'fdc-2758996',
  tortilla_corn: 'fdc-2758997', salsa: 'fdc-174524', cheddar: 'fdc-173414', mozzarella: 'fdc-171244',
  parmesan: 'fdc-171247', pasta_ww: 'fdc-168910', pasta: 'fdc-172014', marinara: 'fdc-171192',
  salmon: 'fdc-171998', salmon_sockeye: 'fdc-173692', salmon_raw: 'fdc-2684441', sweet_potato: 'fdc-168483',
  potato: 'fdc-170438', mashed: 'fdc-168555', turkey_ground_raw: 'fdc-2514747', turkey_crumbles: 'fdc-746785',
  turkey_dark: 'fdc-171091', beef_ground: 'fdc-171793', beef_patty: 'fdc-171798', pork_chop: 'fdc-167882',
  ham: 'fdc-168296', shrimp_raw: 'fdc-2684443', cod: 'fdc-175178', tofu: 'fdc-172449', bok_choy: 'fdc-2685572',
  green_beans: 'fdc-169961', asparagus: 'fdc-2710823', brussels: 'fdc-169973', brussels_raw: 'fdc-170383',
  zucchini: 'fdc-2685568', cauliflower: 'fdc-169986', mushrooms: 'fdc-1999629', shiitake: 'fdc-1999628',
  corn: 'fdc-168399', corn_cob: 'fdc-169349', kale: 'fdc-168421', butternut: 'fdc-169295',
  peas_carrots: 'fdc-170018', edamame: 'fdc-168410', soy_sauce: 'fdc-174277', soy_sauce_ls: 'fdc-172474',
  kimchi: 'fdc-170392', curry: 'fdc-170924', sugar: 'fdc-169655', wine: 'fdc-174835', almonds: 'fdc-170567',
  cashews: 'fdc-170571', pistachios: 'fdc-170184', chocolate: 'fdc-169690', candy_bar: 'fdc-167587',
  popcorn: 'fdc-170246', rice_cake: 'fdc-170250', pretzels_unsalted: 'fdc-170651', pretzels: 'fdc-167555',
  trail_mix: 'fdc-167969', crackers: 'fdc-171838', saltines: 'fdc-175056', cookie: 'fdc-172808',
  ice_cream: 'fdc-168136', froyo: 'fdc-168105', cake: 'fdc-174945', apple_pie: 'fdc-175012',
  cranberry_sauce: 'fdc-173961', gravy: 'fdc-171568', green_beans_canned: 'fdc-169143', candied_yam: 'fdc-170088',
  frank: 'fdc-171634', tomatoes_diced: 'fdc-333281', tomatoes_crushed: 'fdc-170501', chips: 'fdc-173143',
  sweet_potato_raw: 'fdc-169306'
};
// Long FDC portion labels used often.
const U = {
  banana: 'medium (7" to 7-7/8" long)', banana_s: 'small (6" to 6-7/8" long)', coffee: 'cup (8 fl oz)',
  apple: 'medium (3" dia)', apple_s: 'small (2-3/4" dia)', sweet_potato: 'medium (2" dia, 5" long, raw)',
  broccoli: '0.5 cup, chopped', chicken: 'cup, chopped or diced', pasta: 'cup spaghetti not packed',
  peach: 'medium (2-2/3" dia)', nectarine: 'medium (2-1/2" dia)', orange: 'each, 2-7/8" dia',
  onion: 'medium (2-1/2" dia)', scallion: 'medium (4-1/8" long)', pepper: 'medium (approx 2-3/4" long, 2-1/2 dia.)',
  cranberry: 'slice (1/2" thick, approx 8 slices per can)', pie: 'piece (1/8 of 9" dia)', cookie: 'cookie, medium (2-1/4" dia)',
  tofu: 'cup (1/2" cubes)', chocolate: 'oz (approx 60 pcs)', almonds: 'oz (23 whole kernels)', kale: 'cup',
  wine: 'serving (5 fl oz)', yam: 'piece (2-1/2" x 2" dia)', potato: 'potato (2-1/2" dia, sphere)',
  watermelon: 'wedge (approx 1/16 of melon)'
};

// ---------------------------------------------------------------------------------------------------
// Custom foods: 40, created over time, some revised (each revision is a new immutable version) and three
// archived. Values are typed per serving, as a person copies them from a label or estimates a restaurant
// dish, and stored per 100 g exactly as morselog.foods.create_custom would store them. A food is first
// logged right after it is created (or revised), under `meal` or the meal its creation time falls in; `off`
// is the local offset where it was created (Boston). The three Cronometer custom foods were revised last, in early
// November 2026, so "most recent" lists them as captured: Protein Smoothie, Veggie Wrap, Homemade Granola.
// n = [kcal, protein, carbs, fat, fiber, sugars, sodium mg, saturated] per serving (+ extra per-serving values).
const CUSTOM = [
  {key: 'oat_latte', archived: '2026-01-25', category: 'beverages', v: [
    {at: '2025-01-06T08:20', name: 'Oat Milk Latte, 16 oz', serving: ['16 oz cup', 473], n: [190, 3, 26, 9, 2, 14, 150, 1], x: {caffeine: 150}}]},
  {key: 'granola', category: 'cereals', v: [
    {at: '2025-01-12T10:05', name: 'Homemade Granola', serving: ['1/2 cup', 55], n: [265, 6, 32, 13, 4, 12, 40, 2.5]},
    {at: '2025-09-14T09:40', name: 'Homemade Granola', serving: ['1/2 cup', 55], more: [['1/4 cup', 28]], n: [255, 7, 28, 14, 4.5, 8, 35, 2.2]},
    {at: '2026-10-18T10:15', name: 'Homemade Granola', serving: ['1/2 cup', 55], more: [['1/4 cup', 28]], n: [255, 7, 28, 14, 4.5, 8, 5, 2.2]},
    {at: '2026-11-08T10:10', name: 'Homemade Granola', serving: ['1/2 cup', 55], more: [['1/4 cup', 28]], n: [250, 7, 27, 14, 5, 6, 5, 2.2]}]},
  {key: 'cafeteria_soup', category: 'soups-sauces', v: [
    {at: '2025-01-14T12:35', name: 'Office Cafeteria Lentil Soup', serving: ['bowl', 350], n: [230, 13, 36, 4, 12, 5, 980, 0.8], x: {potassium: 610}}]},
  {key: 'dumplings', category: 'meals-sides', v: [
    {at: '2025-01-29T17:30', name: "Mom's Pork & Chive Dumplings", serving: ['dumpling', 28], n: [62, 3, 6.5, 2.6, 0.4, 0.3, 140, 0.9]}]},
  {key: 'veggie_wrap', category: 'meals-sides', v: [
    {at: '2025-02-03T12:10', name: 'Veggie Wrap', serving: ['wrap', 230], n: [410, 14, 52, 16, 9, 6, 780, 4]},
    {at: '2026-10-19T12:05', name: 'Veggie Wrap', serving: ['wrap', 230], n: [380, 14, 50, 14, 10, 6, 420, 3.5]},
    {at: '2026-11-10T12:10', name: 'Veggie Wrap', serving: ['wrap', 230], n: [370, 15, 47, 14, 12, 5, 390, 3.5]}]},
  {key: 'pho', category: 'soups-sauces', v: [
    {at: '2025-02-08T12:50', name: 'Pho Tai, Large (restaurant)', serving: ['bowl', 900], n: [520, 32, 68, 11, 2, 6, 1900, 4]}]},
  {key: 'burrito_bowl', category: 'meals-sides', v: [
    {at: '2025-02-21T12:20', name: 'Chicken Burrito Bowl (takeout)', serving: ['bowl', 510], n: [690, 45, 72, 24, 13, 5, 1650, 8]},
    {at: '2025-11-05T12:25', name: 'Chicken Burrito Bowl (takeout)', serving: ['bowl', 440], n: [560, 43, 55, 18, 13, 4, 1420, 5]}]},
  {key: 'pizza', category: 'meals-sides', v: [
    {at: '2025-03-01T18:40', name: 'Margherita Pizza, 1 Slice', serving: ['slice', 105], n: [250, 11, 30, 9, 2, 3, 560, 4.5]}]},
  {key: 'protein_smoothie', category: 'beverages', v: [
    {at: '2025-03-15T08:30', name: 'Protein Smoothie', serving: ['16 oz glass', 450], n: [320, 28, 38, 7, 5, 24, 180, 2], x: {calcium: 420, potassium: 720}},
    {at: '2025-08-02T08:45', name: 'Protein Smoothie', serving: ['16 oz glass', 450], n: [360, 30, 36, 11, 6, 22, 210, 2.5], x: {calcium: 430, potassium: 780}},
    {at: '2026-11-13T08:15', name: 'Protein Smoothie', serving: ['16 oz glass', 450], n: [340, 31, 33, 10, 7, 18, 190, 2.2], x: {calcium: 450, potassium: 800}}]},
  {key: 'blueberry_muffin', category: 'baked-goods', v: [
    {at: '2025-03-22T09:50', name: 'Cafe Blueberry Muffin', serving: ['muffin', 113], n: [420, 6, 58, 18, 1.5, 32, 380, 3.5]}]},
  {key: 'poke', category: 'fish-seafood', v: [
    {at: '2025-04-05T12:45', name: 'Salmon Poke Bowl', serving: ['bowl', 420], n: [610, 33, 75, 19, 6, 9, 1200, 3.5]}]},
  {key: 'banana_bread', meal: 'snacks', category: 'baked-goods', v: [
    {at: '2025-04-20T15:10', name: 'Banana Bread (homemade)', serving: ['slice', 70], n: [230, 3.5, 34, 9, 1.5, 17, 190, 1.5]},
    {at: '2026-02-01T14:30', name: 'Banana Bread (less sugar)', serving: ['slice', 70], n: [205, 4, 31, 8, 2.5, 12, 170, 1.2]}]},
  {key: 'avocado_toast', category: 'baked-goods', v: [
    {at: '2025-04-26T09:55', name: 'Avocado Toast (cafe)', serving: ['slice', 160], n: [320, 9, 30, 19, 9, 3, 420, 3]}]},
  {key: 'spicy_tuna', category: 'fish-seafood', v: [
    {at: '2025-05-10T18:55', name: 'Spicy Tuna Roll, 8 pc', serving: ['roll (8 pieces)', 230], n: [380, 15, 54, 11, 3, 8, 720, 2]}]},
  {key: 'bun', category: 'baked-goods', v: [
    {at: '2025-05-26T13:20', name: 'Hamburger Bun', serving: ['bun', 52], n: [140, 5, 26, 2, 1, 3.5, 240, 0.5]}]},
  {key: 'lager', category: 'beverages', v: [
    {at: '2025-05-26T13:25', name: 'Lager Beer, 12 oz Can', serving: ['can', 355], n: [150, 1.6, 13, 0, 0, 0, 14, 0], x: {alcohol: 14}}]},
  {key: 'zongzi', category: 'meals-sides', v: [
    {at: '2025-05-31T12:15', name: 'Zongzi, Pork & Mung Bean', serving: ['zongzi', 220], n: [480, 14, 70, 15, 3, 1, 620, 5]}]},
  {key: 'pad_thai', category: 'meals-sides', v: [
    {at: '2025-06-13T19:05', name: 'Pad Thai with Chicken (takeout)', serving: ['plate', 400], n: [720, 32, 90, 26, 4, 22, 1700, 4.5]}]},
  {key: 'potato_salad', category: 'meals-sides', v: [
    {at: '2025-07-04T13:10', name: 'Potato Salad (deli)', serving: ['1/2 cup', 125], n: [180, 2.5, 18, 11, 1.5, 3, 420, 1.8]}]},
  {key: 'breakfast_burrito', category: 'meals-sides', v: [
    {at: '2025-07-12T09:40', name: 'Breakfast Burrito (cafe)', serving: ['burrito', 280], n: [560, 26, 50, 28, 4, 3, 1180, 10]}]},
  {key: 'protein_bar', meal: 'snacks', category: 'snacks', v: [
    {at: '2025-08-30T16:20', name: 'Homemade Protein Bar', serving: ['bar', 50], n: [210, 12, 22, 9, 4, 10, 85, 2]},
    {at: '2026-01-10T15:45', name: 'Protein Bar (homemade)', serving: ['bar', 50], n: [200, 13, 19, 9, 5, 7, 80, 1.8]}]},
  {key: 'oatmeal_cookie', meal: 'snacks', archived: '2025-12-15', category: 'baked-goods', v: [
    {at: '2025-09-20T10:30', name: 'Cafe Oatmeal Cookie', serving: ['cookie', 60], n: [260, 3.5, 38, 11, 2, 20, 210, 5]}]},
  {key: 'mooncake', meal: 'snacks', category: 'sweets', v: [
    {at: '2025-10-06T15:00', name: 'Lotus Seed Mooncake (1/4)', serving: ['1/4 cake', 45], n: [190, 3, 26, 8, 1, 15, 25, 1.5]}]},
  {key: 'ramen', category: 'soups-sauces', v: [
    {at: '2025-11-15T12:40', name: 'Tonkotsu Ramen (restaurant)', serving: ['bowl', 750], n: [780, 34, 80, 34, 4, 5, 2600, 12]}]},
  {key: 'pumpkin_pie', meal: 'snacks', category: 'sweets', v: [
    {at: '2025-11-27T14:00', name: 'Pumpkin Pie (homemade)', serving: ['slice (1/8 pie)', 140], n: [320, 6, 42, 14, 2.5, 22, 290, 6]}]},
  {key: 'stuffing', meal: 'dinner', category: 'baked-goods', v: [
    {at: '2025-11-27T14:05', name: "Grandma's Cornbread Stuffing", serving: ['cup', 170], n: [340, 7, 40, 17, 3, 6, 880, 6]}]},
  {key: 'sugar_cookie', meal: 'snacks', category: 'sweets', v: [
    {at: '2025-12-14T15:30', name: 'Holiday Sugar Cookie', serving: ['cookie', 30], n: [140, 1.5, 19, 6.5, 0.2, 10, 80, 3.5]}]},
  {key: 'eggnog', meal: 'snacks', category: 'beverages', v: [
    {at: '2025-12-20T19:30', name: 'Eggnog (homemade)', serving: ['1/2 cup', 125], n: [180, 5, 17, 10, 0, 16, 70, 5.8]}]},
  {key: 'hot_pot', category: 'meals-sides', v: [
    {at: '2025-12-31T18:30', name: 'Hot Pot Night (estimate)', serving: ['plate', 500], n: [650, 42, 40, 34, 6, 6, 2100, 11]}]},
  {key: 'energy_bites', meal: 'snacks', archived: '2026-06-30', category: 'snacks', v: [
    {at: '2026-01-18T16:00', name: 'Energy Bites', serving: ['2 bites', 40], n: [170, 5, 19, 9, 3, 11, 30, 2.5]}]},
  {key: 'matcha', category: 'beverages', v: [
    {at: '2026-01-25T08:35', name: 'Matcha Latte with Oat Milk, 12 oz', serving: ['12 oz cup', 355], n: [160, 3, 24, 6, 2, 15, 110, 0.6], x: {caffeine: 70}}]},
  {key: 'nian_gao', category: 'sweets', v: [
    {at: '2026-02-17T07:40', name: 'Nian Gao, Pan-Fried', serving: ['slice', 60], n: [200, 2, 38, 5, 0.5, 14, 10, 0.8]}]},
  {key: 'caesar', category: 'meals-sides', v: [
    {at: '2026-02-24T12:15', name: 'Chicken Caesar Salad (cafeteria)', serving: ['bowl', 320], n: [470, 34, 16, 30, 3, 3, 1150, 7]},
    {at: '2026-10-21T12:20', name: 'Chicken Caesar Salad (cafeteria)', serving: ['bowl', 300], n: [380, 33, 15, 21, 3, 3, 780, 5]}]},
  {key: 'shakshuka', category: 'dairy-eggs', v: [
    {at: '2026-03-14T09:30', name: 'Shakshuka (homemade)', serving: ['serving', 300], n: [290, 15, 18, 18, 4, 10, 640, 5]},
    {at: '2026-10-31T09:20', name: 'Shakshuka (homemade)', serving: ['serving', 300], n: [260, 14, 18, 15, 4, 10, 330, 3.5]}]},
  {key: 'greek_salad', category: 'meals-sides', v: [
    {at: '2026-04-11T12:35', name: 'Greek Salad with Chicken (deli)', serving: ['container', 380], n: [430, 32, 14, 28, 4, 7, 980, 8]}]},
  {key: 'conference_box', category: 'meals-sides', v: [
    {at: '2026-05-18T12:20', off: '-04:00', name: 'Conference Boxed Lunch (estimate)', serving: ['box', 450], n: [780, 30, 92, 32, 6, 18, 1500, 9]}]},
  {key: 'lobster_roll', category: 'fish-seafood', v: [
    {at: '2026-05-20T18:40', off: '-04:00', name: 'Lobster Roll (restaurant)', serving: ['roll', 200], n: [470, 24, 38, 25, 1.5, 5, 1050, 7]}]},
  {key: 'mapo_tofu', category: 'legumes', v: [
    {at: '2026-06-06T18:50', name: 'Mapo Tofu (takeout)', serving: ['cup', 240], n: [320, 17, 12, 23, 2, 3, 1350, 4.5]}]},
  {key: 'turkey_meatballs', category: 'poultry', v: [
    {at: '2026-10-18T17:40', name: 'Low-Sodium Turkey Meatballs', serving: ['3 meatballs', 90], n: [170, 18, 5, 8.5, 0.5, 1, 140, 2.5]}]},
  {key: 'black_bean_soup', category: 'soups-sauces', v: [
    {at: '2026-10-25T17:30', name: 'Unsalted Black Bean Soup (homemade)', serving: ['cup', 250], n: [220, 13, 38, 2.5, 13, 4, 120, 0.4], x: {potassium: 690}},
    {at: '2026-11-01T17:15', name: 'Unsalted Black Bean Soup (homemade)', serving: ['cup', 250], n: [240, 12, 44, 2.5, 13, 7, 125, 0.4], x: {potassium: 760}}]}
];

// Recipes: 25, built from real catalog foods (and, for the parfait, her granola). Ingredient units are the
// foods' FDC portion labels or mass units. The three Cronometer recipes are rcp keys overnight_oats,
// chicken_stir_fry and lentil_soup; their latest versions have 4, 4 and 5 ingredients and are the three most
// recent recipe versions (November 2026), newest first as captured: Lentil Soup, Chicken Stir-Fry, Overnight Oats.
const RECIPES = [
  {key: 'chicken_stir_fry', v: [
    {at: '2025-02-16T17:45', name: 'Chicken Stir-Fry', servings: 3, ing: [['chicken_raw', 450, 'g'], ['bell_pepper', 2, U.pepper], ['soy_sauce', 2, 'tbsp'], ['soybean_oil', 1, 'tablespoon']]},
    {at: '2026-10-17T17:30', name: 'Chicken Stir-Fry', servings: 3, ing: [['chicken_raw', 450, 'g'], ['bell_pepper', 2, U.pepper], ['soy_sauce', 1, 'tbsp'], ['canola', 1, 'tbsp']]},
    {at: '2026-11-08T17:30', name: 'Chicken Stir-Fry', servings: 3, ing: [['chicken_raw', 450, 'g'], ['bell_pepper', 2, U.pepper], ['soy_sauce_ls', 1, 'tbsp'], ['canola', 1, 'tbsp']]}]},
  {key: 'overnight_oats', meal: 'breakfast', prepared: true, v: [
    {at: '2025-03-02T20:30', name: 'Overnight Oats', servings: 1, ing: [['oats_dry', 0.5, 'cup'], ['chia', 12, 'g'], ['milk2', 0.75, 'cup'], ['honey', 1, 'tbsp']]},
    {at: '2025-07-20T20:10', name: 'Overnight Oats', servings: 2, ing: [['oats_dry', 1, 'cup'], ['chia', 24, 'g'], ['milk2', 1.5, 'cup'], ['maple', 1, 'tbsp']]},
    {at: '2026-11-03T20:20', name: 'Overnight Oats', servings: 2, ing: [['oats_dry', 1, 'cup'], ['chia', 24, 'g'], ['milk2', 1.5, 'cup'], ['maple', 0.5, 'tbsp']]}]},
  {key: 'pancakes', v: [
    {at: '2025-03-09T09:20', name: 'Banana Oat Pancakes', servings: 2, ing: [['banana', 2, U.banana], ['oats_dry', 1, 'cup'], ['egg', 2, 'egg, whole without shell'], ['milk2', 0.5, 'cup'], ['canola', 1, 'tsp']]}]},
  {key: 'parfait', v: [
    {at: '2025-03-23T09:15', name: 'Greek Yogurt Parfait', servings: 1, ing: [['yogurt_greek', 1, 'container'], ['blueberries', 75, 'g'], ['cf:granola', 30, 'g'], ['honey', 0.5, 'tbsp']]},
    {at: '2025-09-21T09:05', name: 'Greek Yogurt Parfait', servings: 1, ing: [['yogurt_greek', 1, 'container'], ['blueberries', 75, 'g'], ['cf:granola', 30, 'g']]}]},
  {key: 'omelet', v: [
    {at: '2025-04-06T09:40', name: 'Spinach Mushroom Omelet', servings: 1, ing: [['egg', 3, 'egg, whole without shell'], ['spinach_raw', 1, 'cup'], ['mushrooms', 70, 'g'], ['feta', 20, 'g'], ['olive_oil', 1, 'tsp']]}]},
  {key: 'tacos', v: [
    {at: '2025-04-13T18:20', name: 'Black Bean Tacos', servings: 2, ing: [['tortilla_corn', 78, 'g'], ['black_beans', 200, 'g'], ['salsa', 2, '2 tbsp'], ['cheddar', 0.25, 'cup, shredded'], ['romaine', 40, 'g']]},
    {at: '2025-08-24T18:15', name: 'Black Bean Tacos', servings: 2, ing: [['tortilla_corn', 78, 'g'], ['black_beans', 200, 'g'], ['salsa', 2, '2 tbsp'], ['cheddar', 0.25, 'cup, shredded'], ['romaine', 40, 'g'], ['avocado', 70, 'g']]}]},
  {key: 'guacamole', v: [
    {at: '2025-05-04T17:50', name: 'Guacamole', servings: 4, ing: [['avocado', 300, 'g'], ['tomato_roma', 100, 'g'], ['red_onion', 30, 'g'], ['garlic', 3, 'g']]}]},
  {key: 'sheet_pan_salmon', v: [
    {at: '2025-05-11T18:00', name: 'Sheet-Pan Salmon & Asparagus', servings: 3, ing: [['salmon_raw', 450, 'g'], ['asparagus', 450, 'g'], ['olive_oil', 1.5, 'tablespoon']]}]},
  {key: 'hummus_plate', v: [
    {at: '2025-06-01T12:30', name: 'Hummus Veggie Plate', servings: 1, ing: [['hummus', 6, 'tbsp'], ['carrots', 1, 'medium'], ['cucumber', 100, 'g'], ['tomato_grape', 1, '5 tomatoes']]}]},
  {key: 'primavera', v: [
    {at: '2025-06-22T18:30', name: 'Pasta Primavera', servings: 4, ing: [['pasta_ww', 4, U.pasta], ['zucchini', 200, 'g'], ['tomato_grape', 1, 'cup'], ['broccoli_raw', 2, 'cup chopped'], ['olive_oil', 2, 'tablespoon'], ['parmesan', 4, 'tbsp']]}]},
  {key: 'peanut_noodles', v: [
    {at: '2025-07-13T18:10', name: 'Peanut Noodles', servings: 3, ing: [['pasta_ww', 3, U.pasta], ['peanut_butter', 64, 'g'], ['soy_sauce', 2, 'tbsp'], ['honey', 1, 'tbsp'], ['cucumber', 150, 'g'], ['scallion', 2, U.scallion]]}]},
  {key: 'tuna_salad', v: [
    {at: '2025-08-03T12:00', name: 'Tuna Salad', servings: 2, ing: [['tuna', 1, 'can, drained solids'], ['mayo', 2, 'tbsp'], ['celery', 40, 'g'], ['onion', 2, 'tbsp chopped']]}]},
  {key: 'tomato_egg', v: [
    {at: '2025-09-07T18:05', name: 'Tomato Egg Stir-Fry', servings: 2, ing: [['egg', 4, 'egg, whole without shell'], ['tomato_roma', 300, 'g'], ['canola', 1, 'tbsp'], ['sugar', 1, 'tsp'], ['scallion', 2, U.scallion]]}]},
  {key: 'bok_choy', v: [
    {at: '2025-09-07T18:10', name: 'Garlic Bok Choy', servings: 3, ing: [['bok_choy', 400, 'g'], ['garlic', 10, 'g'], ['canola', 1, 'tbsp'], ['soy_sauce', 1, 'tsp']]}]},
  {key: 'lentil_soup', v: [
    {at: '2025-10-12T16:30', name: 'Lentil Soup', servings: 6, ing: [['carrots', 2, 'medium'], ['celery', 120, 'g'], ['onion', 1, U.onion], ['lentils', 3, 'cup'], ['soup_broth', 1, 'carton (32 oz)'], ['tomatoes_diced', 1, 'cup']]},
    {at: '2026-10-18T16:00', name: 'Lentil Soup', servings: 6, ing: [['carrots', 2, 'medium'], ['celery', 120, 'g'], ['onion', 1, U.onion], ['lentils', 3, 'cup'], ['soup_broth', 1, 'carton (32 oz)']]},
    {at: '2026-11-14T16:30', name: 'Lentil Soup', servings: 8, ing: [['carrots', 3, 'medium'], ['celery', 150, 'g'], ['onion', 1, U.onion], ['lentils', 4, 'cup'], ['soup_broth', 1.5, 'carton (32 oz)']]}]},
  {key: 'turkey_chili', v: [
    {at: '2025-10-19T17:00', name: 'Turkey Black Bean Chili', servings: 5, ing: [['turkey_ground_raw', 450, 'g'], ['black_beans', 400, 'g'], ['tomatoes_crushed', 400, 'g'], ['onion', 1, U.onion], ['canola', 1, 'tbsp']]},
    {at: '2026-10-25T16:45', name: 'Turkey Bean Chili (low sodium)', servings: 5, ing: [['turkey_ground_raw', 450, 'g'], ['kidney_beans', 2, 'cup'], ['tomatoes_crushed', 400, 'g'], ['onion', 1, U.onion], ['canola', 1, 'tbsp']]}]},
  {key: 'roasted_veg', v: [
    {at: '2025-11-02T17:20', name: 'Roasted Vegetables', servings: 4, ing: [['butternut', 500, 'g'], ['brussels_raw', 400, 'g'], ['red_onion', 1, 'onion, edible'], ['olive_oil', 2, 'tablespoon']]}]},
  {key: 'fried_rice', archived: '2026-10-15', v: [
    {at: '2025-11-09T18:15', name: 'Shrimp Fried Rice', servings: 3, ing: [['rice_white', 3, 'cup'], ['shrimp_raw', 250, 'g'], ['egg', 2, 'egg, whole without shell'], ['peas_carrots', 2, '0.5 cup'], ['soy_sauce', 2, 'tbsp'], ['canola', 1.5, 'tbsp'], ['scallion', 3, U.scallion]]}]},
  {key: 'congee', v: [
    {at: '2025-12-07T09:30', name: 'Chicken Congee', servings: 3, ing: [['rice_raw', 90, 'g'], ['chicken_raw', 150, 'g'], ['soup_broth', 2, 'cup'], ['scallion', 2, U.scallion]]}]},
  {key: 'baked_oatmeal', v: [
    {at: '2026-01-04T09:10', name: 'Baked Oatmeal', servings: 6, ing: [['oats_dry', 2, 'cup'], ['milk2', 1.5, 'cup'], ['egg', 1, 'egg, whole without shell'], ['banana', 2, U.banana], ['maple', 3, 'tbsp'], ['walnuts', 30, 'g'], ['blueberries', 100, 'g']]},
    {at: '2026-03-29T09:15', name: 'Baked Oatmeal', servings: 6, ing: [['oats_dry', 2, 'cup'], ['milk2', 1.5, 'cup'], ['egg', 1, 'egg, whole without shell'], ['banana', 2, U.banana], ['maple', 2, 'tbsp'], ['walnuts', 30, 'g'], ['blueberries', 150, 'g']]}]},
  {key: 'chicken_noodle', v: [
    {at: '2026-01-11T16:40', name: 'Chicken Noodle Soup', servings: 5, ing: [['chicken_raw', 300, 'g'], ['carrots', 3, 'medium'], ['celery', 150, 'g'], ['onion', 1, U.onion], ['pasta_ww', 2, U.pasta], ['soup_broth', 1, 'carton (32 oz)']]}]},
  {key: 'minestrone', v: [
    {at: '2026-02-08T16:20', name: 'Minestrone', servings: 6, ing: [['tomatoes_diced', 2, 'cup'], ['kidney_beans', 1.5, 'cup'], ['carrots', 2, 'medium'], ['celery', 100, 'g'], ['zucchini', 200, 'g'], ['pasta_ww', 1, U.pasta], ['soup_broth', 1, 'carton (32 oz)'], ['olive_oil', 1, 'tablespoon']]}]},
  {key: 'curry', v: [
    {at: '2026-03-15T17:50', name: 'Chickpea Spinach Curry', servings: 4, ing: [['chickpeas_canned', 480, 'g'], ['spinach_raw', 4, 'cup'], ['tomatoes_diced', 1, 'cup'], ['onion', 1, U.onion], ['curry', 1, 'tbsp'], ['canola', 1, 'tbsp']]}]},
  {key: 'salmon_bowl', v: [
    {at: '2026-06-14T18:10', name: 'Salmon Rice Bowl', servings: 2, ing: [['salmon_raw', 200, 'g'], ['rice_short', 2, 'cup'], ['avocado', 100, 'g'], ['cucumber', 100, 'g'], ['soy_sauce', 1, 'tbsp']]}]},
  {key: 'tofu_stir_fry', v: [
    {at: '2026-10-26T17:45', name: 'Weeknight Tofu Stir-Fry', servings: 3, ing: [['tofu', 2, U.tofu], ['bok_choy', 300, 'g'], ['shiitake', 100, 'g'], ['soy_sauce_ls', 1.5, 'tbsp'], ['canola', 1, 'tbsp']]}]}
];
FOOD.soup_broth = 'fdc-171583';

// Target versions (9): each stores only what it changes. tv 7 is the cardiologist's sodium cap; tv 9 was
// entered on 2026-11-17 and takes effect after the clock (the only record dated after it).
const TARGETS = [
  {from: '2025-01-02', at: '2025-01-02T07:58', reason: 'New Year: tracking again. About 1,800 kcal to lose 3 kg by summer.',
    energy: 1800, macros: {mode: 'percent', protein: 25, carbs: 45, fat: 30}},
  {from: '2025-03-10', at: '2025-03-09T20:15', reason: 'Started strength training twice a week; aiming for more protein.',
    nutrients: {protein: {minimum: 95}}},
  {from: '2025-06-23', at: '2025-06-22T19:40', reason: 'Reached my goal weight; switching to maintenance.', energy: 1950},
  {from: '2025-09-08', at: '2025-09-07T21:05', reason: 'Doctor suggested more fiber at my physical.', nutrients: {fiber: {minimum: 28}}},
  {from: '2026-01-05', at: '2026-01-04T18:30', reason: 'Post-holiday reset.', energy: 1850, nutrients: {sugars: {maximum: 40}}},
  {from: '2026-03-02', at: '2026-03-02T07:50', reason: 'Home BP keeps reading in the 130s. Less salt, more potassium.',
    nutrients: {sodium: {maximum: 2000}, potassium: {minimum: 3500}}},
  {from: '2026-10-15', at: '2026-10-15T17:10', professional: true,
    reason: 'Cardiology visit 10/15: home BP averaging about 140/90. Keep sodium at or below 1,500 mg a day; recheck BP in 3 months.',
    nutrients: {sodium: {maximum: 1500}}},
  {from: '2026-11-02', at: '2026-11-01T20:00', reason: 'Heart-healthy plan: more fiber, less saturated fat.',
    nutrients: {fiber: {minimum: 30}, saturated: {maximum: 15}}},
  {from: '2026-11-30', at: '2026-11-17T20:30', reason: 'After Thanksgiving: back to 1,800 kcal.', energy: 1800}
];

// ---------------------------------------------------------------------------------------------------
// Calendar: holidays, travel and life phases.
const HOLIDAYS = {
  '2025-01-01': 'new_year', '2025-01-29': 'lunar_new_year', '2025-02-14': 'valentines', '2025-04-12': 'birthday',
  '2025-05-26': 'memorial_day', '2025-05-31': 'dragon_boat', '2025-07-04': 'july4', '2025-09-01': 'labor_day',
  '2025-10-06': 'mid_autumn', '2025-10-31': 'halloween', '2025-11-27': 'thanksgiving', '2025-11-28': 'thanksgiving_after',
  '2025-12-24': 'christmas_eve', '2025-12-25': 'christmas', '2025-12-31': 'new_years_eve', '2026-01-01': 'new_year',
  '2026-02-14': 'valentines', '2026-02-16': 'lunar_new_year_eve', '2026-02-17': 'lunar_new_year', '2026-04-12': 'birthday',
  '2026-05-25': 'memorial_day', '2026-06-19': 'dragon_boat', '2026-07-04': 'july4', '2026-09-07': 'labor_day',
  '2026-09-25': 'mid_autumn', '2026-10-31': 'halloween'
};
const TRAVEL = [
  {from: '2025-08-09', to: '2025-08-17', place: 'honolulu', offset: '-10:00'},
  {from: '2026-05-16', to: '2026-05-23', place: 'boston', offset: '-04:00'}
];
const SICK = [['2025-02-24', '2025-02-26'], ['2026-01-19', '2026-01-20']];
const WINTER_BREAK = ['2025-12-20', '2026-01-04'];
const travelOn = date => TRAVEL.find(t => between(date, t.from, t.to)) || null;
// Probability that a day is logged at all (before weekend and holiday adjustments).
function logRate(date) {
  if (date < '2025-04-01') return 0.975;
  if (date < '2025-07-01') return 0.93;
  if (date < '2025-09-01') return 0.86;
  if (date < '2025-12-01') return 0.91;
  if (between(date, ...WINTER_BREAK)) return 0.62;
  if (date < '2026-03-01') return 0.94;
  if (date < '2026-10-01') return 0.885;
  if (date < '2026-10-15') return 0.84;
  return 0.995;
}

function context(date) {
  const d = dow(date), m = monthOf(date), travel = travelOn(date);
  return {
    date, dow: d, weekend: d === 0 || d === 6, friday: d === 5, month: m, holiday: HOLIDAYS[date] || null, travel,
    sick: SICK.some(([a, b]) => between(date, a, b)), winterBreak: between(date, ...WINTER_BREAK),
    saltAware: date >= '2026-03-02', capped: date >= '2026-10-15', offset: travel ? travel.offset : laOffset(date),
    cold: m >= 11 || m <= 3, summer: m >= 6 && m <= 9
  };
}

// ---------------------------------------------------------------------------------------------------
// Food library: resolves template keys to stored food ids and pinned versions.
function buildLibrary() {
  const foods = packageData.get().foods;
  const portions = id => foods.get(id).portions.map(p => p.label);
  for (const [key, id] of Object.entries(FOOD)) if (!foods.has(id)) throw new Error('Catalog food missing: ' + key + ' ' + id);
  const customs = [...CUSTOM].sort((a, b) => a.v[0].at < b.v[0].at ? -1 : 1);
  const recipes = [...RECIPES].sort((a, b) => a.v[0].at < b.v[0].at ? -1 : 1);
  const lib = new Map();
  const version = (def, unit) => (v, j) => ({version: j + 1, at: toStamp(v.at, v.off), unit: unit(v), meal: def.meal || mealAt(hm(v.at))});
  customs.forEach((c, i) => lib.set('cf:' + c.key, {kind: 'custom', id: 'cf-' + String(i + 1).padStart(4, '0'), def: c,
    versions: c.v.map(version(c, v => v.serving[0]))}));
  recipes.forEach((r, i) => lib.set('rcp:' + r.key, {kind: 'recipe', id: 'rcp-' + String(i + 1).padStart(4, '0'), def: r,
    versions: r.v.map(version(r, () => 'serving'))}));
  for (const [key, id] of Object.entries(FOOD)) lib.set(key, {kind: 'catalog', id, units: new Set(['g', 'kg', 'oz', 'lb', ...portions(id)])});
  return {lib, customs, recipes};
}
function hm(local) { const [h, m] = local.slice(11, 16).split(':').map(Number); return h * 60 + m; }
// The meal a food created at this local time is first logged under (unless its definition names one).
const mealAt = minutes => minutes < 645 ? 'breakfast' : minutes < 870 ? 'lunch' : minutes < 960 ? 'snacks' : 'dinner';
// "YYYY-MM-DDTHH:MM" local wall time -> stamp (home offset, or the given travel offset).
const toStamp = (local, off) => stamp(local.slice(0, 10), hm(local), off);

// The food version a person would pin when logging `key` at instant `at` (the latest version then), or null
// if the food did not exist yet or was archived by then.
function pin(lib, key, at, date) {
  const f = lib.get(key);
  if (!f) throw new Error('Unknown food key ' + key);
  if (f.kind === 'catalog') return {id: f.id, version: 1};
  if (f.def.archived && date >= f.def.archived) return null;
  let v = null;
  for (const x of f.versions) if (ms(x.at) <= ms(at) && x.at.slice(0, 10) <= date) v = x;
  return v && {id: f.id, version: v.version};
}

// ---------------------------------------------------------------------------------------------------
// Meal templates. A spec is [key, unit, amounts]: unit null means the custom food's serving or a recipe
// serving; amounts is a list to pick from or {r: [min, max, step]} for grams.
const r = (min, max, step = 5) => ({r: [min, max, step]});
const S = (key, unit, ...amounts) => [key, unit, amounts.length === 1 && amounts[0].r ? amounts[0] : amounts];
function amountOf(R, spec) {
  if (spec.r) { const [a, b, s] = spec.r; return a + s * R.int(0, Math.round((b - a) / s)); }
  return R.pick(spec);
}

function seasonalFruit(R, c) {
  const m = c.month;
  return R.weighted([
    [m <= 3 || m === 12 ? 3 : 0.4, S('mandarin', 'g', r(70, 100))],
    [m <= 4 || m >= 11 ? 2 : 0.3, S('orange', U.orange, 1)],
    [3, S('banana', U.banana, 1, 1, 0.5)],
    [m >= 8 || m <= 2 ? 3 : 1.2, S(R.pick(['apple', 'apple_fuji', 'apple_gala']), 'medium', 1)],
    [m >= 9 || m <= 1 ? 2 : 0.2, S('pear', 'each, medium', 1)],
    [m >= 4 && m <= 6 ? 3 : 0.3, S('strawberries', 'g', r(80, 150, 10))],
    [m >= 6 && m <= 8 ? 2.5 : 0, S('cherries', 'g', r(90, 150, 10))],
    [m >= 6 && m <= 9 ? 3 : 0, S('peach', U.peach, 1)],
    [m >= 6 && m <= 8 ? 2 : 0, S('nectarine', U.nectarine, 1)],
    [m >= 7 && m <= 8 ? 2 : 0, S('watermelon', 'cup, diced', 1, 1.5, 2)],
    [m >= 7 && m <= 9 ? 1.5 : 0, S('cantaloupe', 'cup, cubes', 1)],
    [m >= 8 && m <= 10 ? 2 : 0.6, S('grapes', 'g', r(80, 130, 10))],
    [m <= 4 ? 1 : 0.3, S('kiwi', 'g', r(70, 90))],
    [m >= 5 && m <= 9 ? 1 : 0.2, S('mango', 'g', r(100, 165))],
    [0.8, S('blueberries', 'g', r(60, 120, 10))]
  ]);
}
const fixApple = spec => spec[0].startsWith('apple') && spec[1] === 'medium' && spec[0] === 'apple' ? [spec[0], U.apple, spec[2]] : spec;
const fruit = (R, c) => fixApple(seasonalFruit(R, c));
const coffee = R => S('coffee', U.coffee, 1, 1, 1, 1.5, 2);
const milkSplash = R => S('milk2', 'cup', 0.25, 0.25, 0.5);
const berries = (R, c) => c.month >= 4 && c.month <= 6 && R.chance(0.5) ? S('strawberries', 'g', r(60, 120, 10)) :
  R.chance(0.6) ? S('blueberries', 'g', r(50, 100, 10)) : S('raspberries', 'g', r(50, 90, 10));
const soy = c => c.capped ? 'soy_sauce_ls' : 'soy_sauce';
function greens(R, c) {
  return R.weighted([
    [3, S('spinach_raw', 'cup', 1.5, 2, 2)], [2, S('green_beans', 'g', r(80, 130))],
    [2, S('broccoli_cooked', U.broccoli, 1, 2, 2, 3)], [c.month >= 3 && c.month <= 6 ? 3 : 0.2, S('asparagus', 'g', r(80, 140))],
    [c.cold ? 2 : 0.3, S('brussels', 'cup', 0.5, 1)], [c.cold ? 1.5 : 0.5, S('kale', U.kale, 1.5, 2)],
    [c.summer ? 2 : 0.5, S('zucchini', 'g', r(100, 180, 10))], [1, S('cauliflower', 'g', r(80, 140))],
    [1.2, S('bok_choy', 'g', r(100, 200, 10))]
  ]);
}
function sideSalad(R, c) {
  const out = [R.chance(0.6) ? S('romaine', 'g', r(40, 80)) : S('green_leaf', 'cup shredded', 1, 1.5, 2)];
  if (R.chance(0.6)) out.push(S('tomato_grape', '5 tomatoes', 1, 1, 2));
  if (R.chance(0.4)) out.push(S('cucumber', 'g', r(40, 80)));
  out.push(R.chance(0.55) ? S('olive_oil', 'tablespoon', 0.5, 1) : S(c.saltAware ? 'olive_oil' : 'italian', 'tablespoon', 1, 1, 2));
  return out;
}
const wineMaybe = (R, c, p) => R.chance(p) ? [S('wine', U.wine, 1, 1, 1, 2)] : [];

// Each slot is a weighted list of [weight(c, avail), build(R, c, avail)] options.
const has = (avail, key) => avail(key);
const BREAKFAST = [
  [(c) => c.weekend ? 1.5 : 4, (R, c) => {
    const out = [S('oats_cooked', 'cup', 1, 1, 1.25, 1.5), R.chance(0.65) ? S('banana', U.banana, 1, 0.5, 1) : berries(R, c), coffee(R), milkSplash(R)];
    if (R.chance(0.45)) out.push(S('walnuts', 'g', r(10, 20)));
    if (R.chance(0.3)) out.push(S(R.pick(['maple', 'honey']), 'tbsp', 0.5, 1));
    if (R.chance(0.2)) out.push(S('chia', 'g', r(8, 12, 2)));
    return out;
  }],
  [(c, a) => has(a, 'cf:granola') ? (c.weekend ? 1.5 : 3) : 0, (R, c) => [
    R.chance(0.6) ? S('yogurt_greek', 'container', 1) : S('yogurt_greek', 'g', r(150, 220, 10)), S('cf:granola', null, 0.5, 1, 1),
    berries(R, c), coffee(R), milkSplash(R)]],
  [(c, a) => has(a, 'rcp:parfait') ? 1.2 : 0, (R, c) => [S('rcp:parfait', null, 1), coffee(R), milkSplash(R)]],
  [(c, a) => has(a, 'rcp:overnight_oats') ? (c.weekend ? 0.5 : 2.5) : 0, (R, c) => {
    const out = [S('rcp:overnight_oats', null, 1), coffee(R), milkSplash(R)];
    if (R.chance(0.35)) out.push(S('banana', 'cup, sliced', 0.5));
    return out;
  }],
  [(c) => c.weekend ? 1 : 2, (R, c) => {
    const out = [S('egg', 'egg, whole without shell', 2, 2, 1, 3), S('toast_ww', 'slice', 1, 2, 2)];
    out.push(R.chance(0.5) ? S('avocado', 'g', r(40, 75)) : S('spinach_raw', 'cup', 1));
    if (R.chance(0.4)) out.push(fruit(R, c));
    out.push(coffee(R), milkSplash(R));
    return out;
  }],
  [(c, a) => has(a, 'cf:protein_smoothie') ? (c.weekend ? 0.8 : 1.6) : 0, (R) => {
    const out = [S('cf:protein_smoothie', null, 1)];
    if (R.chance(0.5)) out.push(coffee(R));
    if (R.chance(0.3)) out.push(S('toast_ww', 'slice', 1), S('peanut_butter', 'g', r(15, 30)));
    return out;
  }],
  [() => 1.4, (R, c) => [S('english_muffin', 'muffin', 1), S('peanut_butter', 'g', r(16, 32, 4)), R.chance(0.6) ? S('banana', U.banana, 1) : fruit(R, c), coffee(R), milkSplash(R)]],
  [() => 0.8, (R, c) => [S('cottage', 'cup (not packed)', 0.5, 0.75), fruit(R, c), S('toast_ww', 'slice', 1), coffee(R)]],
  [(c) => c.weekend ? 0.2 : 0.9, (R) => [S('banana', U.banana, 1), coffee(R), milkSplash(R)]],
  [(c) => c.saltAware ? 0.2 : 0.7, (R) => [S('bagel', 'bagel', 1, 0.5), S('cream_cheese', 'g', r(20, 40)), coffee(R), milkSplash(R)]],
  [(c, a) => has(a, 'cf:oat_latte') && !c.weekend ? 1.1 : 0, (R, c, a) => {
    const out = [S('cf:oat_latte', null, 1)];
    out.push(has(a, 'cf:banana_bread') && R.chance(0.5) ? S('cf:banana_bread', null, 1) : has(a, 'cf:blueberry_muffin') && R.chance(0.5) ? S('cf:blueberry_muffin', null, 1, 0.5) : S('banana', U.banana, 1));
    return out;
  }],
  [(c, a) => has(a, 'cf:matcha') && !c.weekend ? 0.9 : 0, (R, c, a) => [S('cf:matcha', null, 1),
    has(a, 'cf:banana_bread') && R.chance(0.4) ? S('cf:banana_bread', null, 1) : S('toast_ww', 'slice', 1), S('peanut_butter', 'g', r(15, 25))]],
  // weekend breakfasts
  [(c, a) => c.weekend && has(a, 'rcp:pancakes') ? 2 : 0, (R, c) => [S('rcp:pancakes', null, 1, 1, 1.5), S('maple', 'tbsp', 1, 1, 2), berries(R, c), coffee(R), milkSplash(R)]],
  [(c, a) => c.weekend && has(a, 'rcp:omelet') ? 2 : 0, (R, c) => [S('rcp:omelet', null, 1), S('toast_ww', 'slice', 1, 2), fruit(R, c), coffee(R), milkSplash(R)]],
  [(c, a) => c.weekend && has(a, 'cf:avocado_toast') && !c.capped ? 1.2 : 0, (R, c, a) => [S('cf:avocado_toast', null, 1),
    has(a, 'cf:oat_latte') ? S('cf:oat_latte', null, 1) : has(a, 'cf:matcha') ? S('cf:matcha', null, 1) : coffee(R)]],
  [(c, a) => c.weekend && has(a, 'cf:breakfast_burrito') && !c.saltAware ? 0.9 : 0, (R) => [S('cf:breakfast_burrito', null, 1), coffee(R)]],
  [(c, a) => c.weekend && has(a, 'cf:shakshuka') ? 1.3 : 0, (R) => [S('cf:shakshuka', null, 1), S('toast_ww', 'slice', 1, 2), coffee(R)]],
  [(c, a) => c.weekend && has(a, 'rcp:baked_oatmeal') ? 1.5 : 0, (R) => [S('rcp:baked_oatmeal', null, 1), S('yogurt_greek', 'g', r(100, 150, 10)), coffee(R), milkSplash(R)]],
  [(c) => c.weekend ? 0.9 : 0, (R, c) => [S('waffles', 'serving 2 waffles', 1), S(c.saltAware ? 'egg' : 'turkey_sausage', c.saltAware ? 'egg, whole without shell' : 'link', 1, 2), berries(R, c), S('maple', 'tbsp', 1), coffee(R)]],
  [(c) => c.weekend ? 0.7 : 0, (R, c) => [S('french_toast', 'slice', 2), berries(R, c), S('maple', 'tbsp', 1, 2), coffee(R)]],
  [(c) => c.weekend && !c.saltAware ? 0.9 : 0, (R, c) => [S('egg', 'egg, whole without shell', 2), S('bacon', 'slice cooked', 2, 3), S('toast_ww', 'slice', 1, 2), fruit(R, c), coffee(R)]]
];

const TAKEOUT = [
  [(c, a) => has(a, 'cf:burrito_bowl') ? 1.4 : 0, (R) => [S('cf:burrito_bowl', null, 1)]],
  [(c, a) => has(a, 'cf:pho') ? 1.2 : 0, (R) => [S('cf:pho', null, 1)]],
  [(c, a) => has(a, 'cf:pad_thai') ? 0.9 : 0, (R) => [S('cf:pad_thai', null, 1, 0.5)]],
  [(c, a) => has(a, 'cf:poke') ? 1.2 : 0, (R) => [S('cf:poke', null, 1)]],
  [(c, a) => has(a, 'cf:spicy_tuna') ? 0.9 : 0, (R) => [S('cf:spicy_tuna', null, 1, 1, 2), S('edamame', 'cup', 0.5)]],
  [(c, a) => has(a, 'cf:mapo_tofu') ? 0.8 : 0, (R) => [S('cf:mapo_tofu', null, 1), S('rice_restaurant', 'cup, loosely packed', 1, 1.5)]],
  [(c, a) => has(a, 'cf:ramen') ? 0.9 : 0, (R) => [S('cf:ramen', null, 1)]],
  [() => 0.8, (R) => [S('soup_wonton', 'cup', 1, 1.5), S('rice_restaurant', 'cup, loosely packed', 1), S('tea', U.coffee, 1)]],
  [(c, a) => has(a, 'cf:pizza') ? 1 : 0, (R, c) => [S('cf:pizza', null, 2, 2, 3), ...(R.chance(0.5) ? sideSalad(R, c) : [])]]
];

const LUNCH = [
  [(c) => c.leftover && !c.weekend ? 3.2 : c.leftover ? 1.2 : 0, (R, c) => {
    const out = c.leftover.map(([key, unit, amt]) => S(key, unit, amt));
    if (R.chance(0.45)) out.push(fruit(R, c));
    return out;
  }],
  [(c) => c.weekend ? 1.5 : 2.6, (R, c) => {
    const out = [R.chance(0.6) ? S('romaine', 'g', r(60, 110)) : S('green_leaf', 'cup shredded', 1.5, 2)];
    out.push(R.weighted([[3, S('chicken_roast', 'g', r(90, 140))], [1.2, S('tuna', 'can, drained solids', 0.5, 1)],
      [1.2, S('chickpeas', 'cup', 0.5)], [1, S('salmon', 'g', r(85, 120))], [1, S('egg', 'egg, whole without shell', 2)]]));
    out.push(R.chance(0.5) ? S('tomato_grape', 'cup', 0.5, 1) : S('tomato_grape', '5 tomatoes', 1, 2), S('cucumber', 'g', r(50, 90)));
    if (R.chance(0.5)) out.push(S('feta', 'g', r(15, 30)));
    if (R.chance(0.3)) out.push(S('avocado', 'g', r(40, 70)));
    out.push(R.chance(0.5) || c.saltAware ? S('olive_oil', 'tablespoon', 1) : S(R.pick(['italian', 'ranch']), 'tablespoon', 1, 2));
    if (R.chance(0.3)) out.push(S('toast_ww', 'slice', 1));
    return out;
  }],
  [(c, a) => has(a, 'cf:veggie_wrap') ? (c.weekend ? 0.5 : 2) : 0, (R, c) => {
    const out = [S('cf:veggie_wrap', null, 1), fruit(R, c)];
    if (R.chance(0.3)) out.push(S('yogurt_strawberry', 'container (5.3 oz)', 1));
    return out;
  }],
  [(c) => c.weekend ? 0 : c.capped ? 0.5 : 1.9, (R, c, a) => {
    const options = [[has(a, 'cf:cafeteria_soup') && !c.capped ? 2 : 0, () => [S('cf:cafeteria_soup', null, 1), R.chance(0.5) ? S('saltines', 'cracker', 4, 6) : S('bread_white', 'g', r(30, 50))]],
      [has(a, 'cf:caesar') ? 2 : 0, () => [S('cf:caesar', null, 1)]],
      [has(a, 'cf:greek_salad') && !c.capped ? 1.5 : 0, () => [S('cf:greek_salad', null, 1)]],
      [1, () => [S('soup_chicken_noodle', 'cup', 1, 1.5), S('saltines', 'cracker', 4, 6)]]];
    const out = R.weighted(options)();
    if (R.chance(0.4)) out.push(fruit(R, c));
    return out;
  }],
  [(c) => c.weekend ? 0.6 : 1.5, (R, c) => {
    const out = [S('rice_brown', 'cup', 1, 1, 1.25)];
    out.push(R.weighted([[3, S('chicken_roast', 'g', r(100, 160))], [1, S('salmon', 'g', r(100, 140))], [1, S('tofu', U.tofu, 0.5, 1)]]));
    out.push(R.chance(0.6) ? S('broccoli_cooked', U.broccoli, 1, 2) : S('bok_choy', 'g', r(100, 160, 10)));
    out.push(R.chance(0.5) ? S('olive_oil', 'tablespoon', 0.5, 1) : S(soy(c), 'tsp', 1, 2));
    return out;
  }],
  [(c, a) => has(a, 'rcp:tuna_salad') ? 1 : 0, (R, c) => [S('rcp:tuna_salad', null, 1), S('bread_multigrain', 'g', r(55, 80)),
    R.chance(0.5) ? S('carrots', 'medium', 1) : S('cucumber', 'g', r(50, 90)), fruit(R, c)]],
  [(c, a) => c.capped ? 0.3 : c.weekend ? 3 : 1.2, (R, c, a) => R.weighted(TAKEOUT.map(([w, f]) => [w(c, a), f]))(R, c, a)],
  [(c, a) => has(a, 'rcp:lentil_soup') ? (c.cold ? 1.4 : 0.6) : 0, (R, c) => {
    const out = [S('rcp:lentil_soup', null, 1, 1.5), S('toast_ww', 'slice', 1)];
    if (R.chance(0.4)) out.push(...sideSalad(R, c));
    return out;
  }],
  [(c, a) => has(a, 'rcp:hummus_plate') ? 0.8 : 0, (R) => [S('rcp:hummus_plate', null, 1), R.chance(0.5) ? S('crackers', '4 crackers', 1, 2) : S('toast_ww', 'slice', 1), ...(R.chance(0.3) ? [S('cheddar', 'slice (1 oz)', 1)] : [])]],
  [(c, a) => has(a, 'cf:black_bean_soup') ? 2.5 : 0, (R, c) => [S('cf:black_bean_soup', null, 1, 1.5), S('toast_ww', 'slice', 1), fruit(R, c)]],
  [(c) => c.weekend ? 1.2 : 0.4, (R, c) => [S('yogurt_greek', 'container', 1), fruit(R, c), S('crackers', '4 crackers', 2), S('cheddar', 'slice (1 oz)', 1)]]
];

const EAT_OUT_DINNER = [
  [(c, a) => has(a, 'cf:pizza') ? 1.5 : 0, (R, c) => [S('cf:pizza', null, 2, 2, 3), ...sideSalad(R, c), ...(R.chance(0.4) ? [S('cf:lager', null, 1)] : [])]],
  [(c, a) => has(a, 'cf:ramen') ? 1 : 0, (R) => [S('cf:ramen', null, 1)]],
  [(c, a) => has(a, 'cf:spicy_tuna') ? 1.2 : 0, (R) => [S('cf:spicy_tuna', null, 1, 2, 2), S('edamame', 'cup', 0.5, 1)]],
  [() => 1, (R) => [S('soup_wonton', 'cup', 1), S('rice_restaurant', 'cup, loosely packed', 1, 1.5), S('chicken_roast', 'g', r(80, 120)), S('bok_choy', 'g', r(80, 120))]],
  [(c, a) => has(a, 'cf:mapo_tofu') ? 0.8 : 0, (R) => [S('cf:mapo_tofu', null, 1), S('rice_restaurant', 'cup, loosely packed', 1, 1.5)]],
  [(c, a) => has(a, 'cf:pho') ? 0.8 : 0, (R) => [S('cf:pho', null, 1)]],
  [(c, a) => has(a, 'cf:pad_thai') ? 0.8 : 0, (R) => [S('cf:pad_thai', null, 1)]],
  [() => 1, (R, c) => [S('pasta', U.pasta, 1.5, 2), S('marinara', 'serving 1/2 cup', 1), S('parmesan', 'tbsp', 1, 2), ...wineMaybe(R, c, 0.6)]],
  [(c, a) => has(a, 'cf:burrito_bowl') ? 0.7 : 0, (R) => [S('cf:burrito_bowl', null, 1), S('chips', 'g', r(20, 40))]]
];

const DINNER = [
  [() => 2.6, (R, c) => {
    const out = [R.weighted([[3, S('salmon', 'g', r(130, 180))], [1, S('salmon', '0.5 fillet', 1)], [1, S('salmon_sockeye', '0.5 fillet', 1)]])];
    out.push(R.weighted([[3, S('sweet_potato', U.sweet_potato, 1)], [2, S('rice_brown', 'cup', 1, 1, 1.25)], [1, S('potato', U.potato, 1)]]));
    out.push(greens(R, c), S('olive_oil', 'tablespoon', 0.5, 1));
    if (R.chance(0.25)) out.push(...sideSalad(R, c));
    return out;
  }],
  [(c, a) => has(a, 'rcp:chicken_stir_fry') ? 2.2 : 0, (R, c, a) => {
    const out = [S('rcp:chicken_stir_fry', null, 1, 1, 1.5), S(R.chance(0.6) ? 'rice_brown' : 'rice_white', 'cup', 1, 1, 1.25)];
    if (has(a, 'rcp:bok_choy') && R.chance(0.35)) out.push(S('rcp:bok_choy', null, 1));
    return out;
  }, true],
  [(c, a) => c.cold ? 1.6 : 0.6, (R, c, a) => {
    const soups = [[has(a, 'rcp:lentil_soup') ? 2 : 0, 'rcp:lentil_soup'], [has(a, 'rcp:minestrone') ? 1.5 : 0, 'rcp:minestrone'],
      [has(a, 'rcp:chicken_noodle') ? 1.5 : 0, 'rcp:chicken_noodle'], [has(a, 'cf:black_bean_soup') ? 2 : 0, 'cf:black_bean_soup'],
      [1, null]];
    const key = R.weighted(soups);
    if (!key) return [S('soup_chicken_noodle', 'cup', 1.5, 2), S('saltines', 'cracker', 4, 6), ...sideSalad(R, c)];
    return [S(key, null, 1.5, 2), S('toast_ww', 'slice', 1, 2), ...(R.chance(0.5) ? sideSalad(R, c) : [])];
  }, true],
  [(c, a) => has(a, 'rcp:turkey_chili') ? (c.cold ? 1.4 : 0.4) : 0, (R) => [S('rcp:turkey_chili', null, 1, 1.5), S('cheddar', 'cup, shredded', 0.25), ...(R.chance(0.4) ? [S('chips', 'g', r(20, 35))] : [])], true],
  [() => 1.6, (R, c, a) => {
    if (has(a, 'rcp:primavera') && R.chance(0.35)) return [S('rcp:primavera', null, 1.5, 2), ...(R.chance(0.4) ? sideSalad(R, c) : [])];
    const protein = has(a, 'cf:turkey_meatballs') && R.chance(0.7) ? S('cf:turkey_meatballs', null, 1, 1.5) :
      R.chance(0.5) ? S('turkey_crumbles', 'g', r(80, 120)) : S('beef_ground', 'g', r(80, 110));
    return [S('pasta_ww', U.pasta, 1.5, 2), S('marinara', 'serving 1/2 cup', 1, 1.5), protein, S('parmesan', 'tbsp', 1, 2), ...(R.chance(0.4) ? sideSalad(R, c) : [])];
  }, true],
  [() => 1, (R, c, a) => has(a, 'rcp:tofu_stir_fry') ? [S('rcp:tofu_stir_fry', null, 1, 1.5), S('rice_brown', 'cup', 0.75, 1)] :
    [S('tofu', U.tofu, 1, 1.5), S('bok_choy', 'g', r(120, 200, 10)), S('rice_white', 'cup', 0.75, 1), S(soy(c), 'tbsp', 0.5, 1), S('canola', 'tbsp', 0.5)], true],
  [(c, a) => has(a, 'rcp:tacos') ? 1.1 : 0, (R, c, a) => [S('rcp:tacos', null, 1, 1.5), ...(has(a, 'rcp:guacamole') && R.chance(0.6) ? [S('rcp:guacamole', null, 1)] : []), S('salsa', '2 tbsp', 1), ...(R.chance(0.4) && !c.capped ? [S('chips', 'g', r(20, 35))] : [])], true],
  [(c, a) => has(a, 'rcp:sheet_pan_salmon') ? 1 : 0, (R) => [S('rcp:sheet_pan_salmon', null, 1), S('rice_brown', 'cup', 0.75, 1)], true],
  [(c, a) => has(a, 'rcp:fried_rice') ? 0.8 : 0, (R, c, a) => [S('rcp:fried_rice', null, 1, 1.5), ...(has(a, 'rcp:bok_choy') && R.chance(0.5) ? [S('rcp:bok_choy', null, 1)] : [])], true],
  [() => 1, (R, c, a) => [S('chicken_thigh', 'thigh, bone and skin removed', 2), has(a, 'rcp:roasted_veg') && c.cold ? S('rcp:roasted_veg', null, 1) : S('potato', U.potato, 1), greens(R, c)], true],
  [(c) => c.saltAware ? 0.3 : 0.6, (R, c) => [S('pork_chop', 'chop', 1), S('mashed', 'cup', 0.5, 1), S('green_beans', 'g', r(80, 120))]],
  [(c, a) => has(a, 'rcp:tomato_egg') ? 1.3 : 0, (R, c, a) => [S('rcp:tomato_egg', null, 1), ...(has(a, 'rcp:bok_choy') ? [S('rcp:bok_choy', null, 1)] : [greens(R, c)]), S(R.chance(0.6) ? 'rice_short' : 'rice_white', 'cup', 0.75, 1)], true],
  [(c, a) => has(a, 'rcp:congee') ? (c.cold ? 0.6 : 0.15) : 0, (R) => [S('rcp:congee', null, 1.5, 2), S('egg', 'egg, whole without shell', 1)], true],
  [(c, a) => has(a, 'rcp:curry') ? 0.9 : 0, (R) => [S('rcp:curry', null, 1, 1.5), S('rice_brown', 'cup', 0.75, 1)], true],
  [(c, a) => has(a, 'rcp:salmon_bowl') ? 0.8 : 0, (R) => [S('rcp:salmon_bowl', null, 1)], true],
  [() => 0.7, (R, c) => [S('cod', 'g', r(130, 170)), S('rice_white', 'cup', 0.75, 1), S('broccoli_cooked', U.broccoli, 2), S('olive_oil', 'tsp', 1, 2)]],
  [(c, a) => has(a, 'rcp:peanut_noodles') && !c.capped ? 0.6 : 0, (R) => [S('rcp:peanut_noodles', null, 1, 1.5)], true],
  [(c) => c.capped ? 0.5 : c.weekend ? 2.2 : c.friday ? 1.8 : 0.8, (R, c, a) => [...R.weighted(EAT_OUT_DINNER.map(([w, f]) => [w(c, a), f]))(R, c, a), ...wineMaybe(R, c, c.weekend ? 0.35 : 0.15)]],
  [(c, a) => c.summer && c.weekend && has(a, 'cf:bun') ? 1 : 0, (R, c) => [S('beef_patty', 'g', r(110, 150, 10)), S('cf:bun', null, 1), S('romaine', 'g', r(15, 25)),
    S('tomato_roma', 'g', r(30, 50)), R.chance(0.5) ? S('cf:potato_salad', null, 1) : S('corn_cob', 'ear, yields', 1), ...(R.chance(0.6) ? [S('cf:lager', null, 1, 1, 2)] : [])]]
];

const SNACKS = [
  [() => 4, (R, c) => {
    const f = fruit(R, c);
    if (f[0].startsWith('apple') && R.chance(0.3)) return [f, S('peanut_butter', 'g', r(16, 32, 4))];
    return R.chance(0.22) ? [f, S('almonds', 'g', r(15, 25))] : [f];
  }],
  [() => 2.4, (R) => [R.chance(0.6) ? S('almonds', 'g', r(20, 35)) : S('almonds', U.almonds, 1)]],
  [() => 1.5, (R, c, a) => [S('yogurt_greek', 'container', 1), ...(R.chance(0.4) ? [berries(R, c)] : has(a, 'cf:granola') && R.chance(0.3) ? [S('cf:granola', null, 0.5)] : [])]],
  [() => 1, (R) => [S('hummus', 'tbsp', 2, 4), R.chance(0.6) ? S('carrots', 'medium', 1, 2) : S('cucumber', 'g', r(60, 100))]],
  [(c, t) => t === 'evening' ? 1.2 : 0.4, (R) => [S('popcorn', 'cup', 2, 3)]],
  [() => 0.8, (R) => [S('rice_cake', 'cake', 1, 2), S('peanut_butter', 'g', r(15, 25))]],
  [(c) => c.capped ? 0.2 : 0.8, (R) => [S('cheddar', 'slice (1 oz)', 1), S('crackers', '4 crackers', 1, 2)]],
  [(c, t) => t === 'evening' ? 1.4 : 0.3, (R) => [S('chocolate', U.chocolate, 0.5, 0.5, 1)]],
  [(c, t) => t === 'evening' ? 0.7 : 0.4, (R) => [S('cookie', U.cookie, 1, 2)]],
  [(c, t, a) => has(a, 'cf:protein_bar') ? 1.1 : 0, (R) => [S('cf:protein_bar', null, 1)]],
  [(c, t, a) => has(a, 'cf:energy_bites') ? 0.9 : 0, (R) => [S('cf:energy_bites', null, 1)]],
  [() => 0.5, (R) => [S('trail_mix', 'cup', 0.25)]],
  [() => 0.6, (R) => [S('pistachios', 'g', r(25, 35))]],
  [(c, t) => t === 'afternoon' ? 1.2 : 0, (R) => [S('coffee', U.coffee, 1), S('milk2', 'cup', 0.25)]],
  [(c, t) => t === 'evening' ? 0.9 : 0.2, (R) => [S('tea', U.coffee, 1)]],
  [(c, t) => t === 'evening' ? (c.summer ? 1.1 : 0.4) : 0, (R) => [R.chance(0.6) ? S('ice_cream', 'cup', 0.5) : S('froyo', 'cup', 0.5, 1)]],
  [(c, t, a) => has(a, 'cf:banana_bread') ? 0.5 : 0, (R) => [S('cf:banana_bread', null, 1)]],
  [(c, t, a) => has(a, 'cf:oatmeal_cookie') && t === 'afternoon' ? 0.6 : 0, (R) => [S('cf:oatmeal_cookie', null, 1, 0.5)]],
  [(c) => 0.5, (R, c) => [S(c.saltAware ? 'pretzels_unsalted' : 'pretzels', '10 twists', 1)]]
];

// Holiday, travel and sick-day meals replace one or more slots.
function special(R, c, a) {
  const h = c.holiday, out = {};
  if (h === 'lunar_new_year' && has(a, 'cf:dumplings')) {
    out.dinner = [S('cf:dumplings', null, 10, 12, 14), S('rice_white', 'cup', 0.5), S('bok_choy', 'g', r(100, 150, 10))];
    out.snacks = [[S('mandarin', 'g', r(160, 220, 10))]];
    if (has(a, 'cf:nian_gao')) out.breakfast = [S('cf:nian_gao', null, 1, 2), S('tea', U.coffee, 1)];
  }
  if (h === 'lunar_new_year_eve' || h === 'new_years_eve') {
    if (has(a, 'cf:hot_pot')) out.dinner = [S('cf:hot_pot', null, 1, 1.5), S('rice_white', 'cup', 0.5), ...(h === 'new_years_eve' ? [S('wine', U.wine, 2)] : [])];
  }
  if (h === 'valentines') out.dinner = [S('pasta', U.pasta, 1.5), S('marinara', 'serving 1/2 cup', 1), S('parmesan', 'tbsp', 2), S('wine', U.wine, 2), S('chocolate', U.chocolate, 1)];
  if (h === 'birthday') {
    out.snacks = [[S('cake', 'serving', 1)]];
    out.dinner = has(a, 'cf:spicy_tuna') ? [S('cf:spicy_tuna', null, 2), S('edamame', 'cup', 1), S('wine', U.wine, 1, 2)] : [S('pasta', U.pasta, 2), S('marinara', 'serving 1/2 cup', 1), S('wine', U.wine, 2)];
  }
  if ((h === 'july4' || h === 'memorial_day' || h === 'labor_day') && has(a, 'cf:bun')) {
    out.lunch = [S(h === 'july4' ? 'frank' : 'beef_patty', h === 'july4' ? 'frankfurter' : 'g', ...(h === 'july4' ? [1, 1, 2] : [120, 140])),
      S('cf:bun', null, 1), S('corn_cob', 'ear, yields', 1), S('watermelon', U.watermelon, 1),
      ...(has(a, 'cf:potato_salad') ? [S('cf:potato_salad', null, 1)] : []), ...(has(a, 'cf:lager') ? [S('cf:lager', null, 1, 2)] : [])];
  }
  if (h === 'dragon_boat' && has(a, 'cf:zongzi')) out.lunch = [S('cf:zongzi', null, 1), S('tea', U.coffee, 1)];
  if (h === 'mid_autumn' && has(a, 'cf:mooncake')) out.snacks = [[S('cf:mooncake', null, 1), S('tea', U.coffee, 1)]];
  if (h === 'halloween') out.snacks = [[S('candy_bar', 'bar, miniature', 2, 3, 4)], [fruit(R, c)]];
  if (h === 'thanksgiving') {
    out.breakfast = [coffee(R), S('banana', U.banana, 1)];
    out.lunch = [S('yogurt_greek', 'container', 1), S('apple', U.apple, 1)];
    out.dinner = [S('turkey_dark', 'g', r(130, 170, 10)), S('cf:stuffing', null, 1), S('mashed', 'cup', 0.75, 1), S('gravy', 'tbsp', 3, 4),
      S('cranberry_sauce', U.cranberry, 1, 2), S('green_beans_canned', 'cup', 0.5), S('candied_yam', U.yam, 1), S('wine', U.wine, 1, 2)];
    out.snacks = [[S('cf:pumpkin_pie', null, 1, 2)]];
  }
  if (h === 'thanksgiving_after') out.lunch = [S('turkey_dark', 'g', r(90, 120)), S('cf:stuffing', null, 0.5, 1), S('cranberry_sauce', U.cranberry, 1)];
  if (h === 'christmas_eve' || h === 'christmas') {
    out.snacks = [[...(has(a, 'cf:sugar_cookie') ? [S('cf:sugar_cookie', null, 2, 3)] : []), ...(has(a, 'cf:eggnog') ? [S('cf:eggnog', null, 1)] : [])]];
    if (h === 'christmas') out.dinner = [S('ham', 'cup', 0.5, 0.75), S('mashed', 'cup', 0.75), S('green_beans', 'g', r(80, 120)), S('apple_pie', U.pie, 1), S('wine', U.wine, 2)];
  }
  if (c.date === '2026-11-14' && has(a, 'cf:dumplings')) out.dinner = [S('cf:dumplings', null, 6), S('bok_choy', 'g', r(120, 160, 10)), S('rice_white', 'cup', 0.5)];
  if (c.winterBreak && !h && has(a, 'cf:sugar_cookie') && R.chance(0.4)) out.extraSnack = [S('cf:sugar_cookie', null, 1, 2)];
  if (c.sick) {
    out.breakfast = R.chance(0.5) ? [S('toast_ww', 'slice', 1, 2), S('tea', U.coffee, 1, 2)] : [S('oats_cooked', 'cup', 0.5, 1), S('tea', U.coffee, 1)];
    out.lunch = has(a, 'rcp:congee') && R.chance(0.6) ? [S('rcp:congee', null, 1, 1.5, 2)] : [S('soup_chicken_noodle', 'cup', 1, 1.5, 2), S('saltines', 'cracker', 4, 6, 8)];
    out.dinner = has(a, 'rcp:congee') ? [S('rcp:congee', null, 1, 1.5, 2), ...(R.chance(0.5) ? [S('egg', 'egg, whole without shell', 1)] : [])]
      : [S('soup_chicken_noodle', 'cup', 1, 1.5, 2), R.chance(0.5) ? S('banana', U.banana, 1) : S('saltines', 'cracker', 4, 6)];
    out.snacks = [[S('tea', U.coffee, 1, 2), ...(R.chance(0.5) ? [S('orange', U.orange, 1)] : [])]];
  }
  if (c.travel) {
    const t = c.travel.place, weekday = !c.weekend;
    out.breakfast = R.chance(0.5) ? [S('egg', 'egg, whole without shell', 2), S(t === 'boston' ? 'toast_ww' : 'bacon', t === 'boston' ? 'slice' : 'slice cooked', 2), S('coffee', U.coffee, 1, 2)]
      : [S('oats_cooked', 'cup', 1), S(t === 'honolulu' ? 'pineapple' : 'banana', t === 'honolulu' ? 'g' : U.banana, ...(t === 'honolulu' ? [120, 150] : [1])), S('coffee', U.coffee, 1)];
    out.lunch = t === 'boston' && weekday && has(a, 'cf:conference_box') ? [S('cf:conference_box', null, 1)]
      : t === 'honolulu' && has(a, 'cf:poke') ? [S('cf:poke', null, 1)] : [S('chicken_roast', 'g', r(100, 140)), S('rice_white', 'cup', 1)];
    out.dinner = c.date === '2026-05-20' && has(a, 'cf:lobster_roll') ? [S('cf:lobster_roll', null, 1), S('cf:lager', null, 1)]
      : t === 'honolulu' ? [S('shrimp_raw', 'g', r(140, 180, 10)), S('rice_white', 'cup', 1), ...(has(a, 'cf:lager') ? [S('cf:lager', null, 1)] : [])]
      : [S('cod', 'g', r(140, 180, 10)), S('potato', U.potato, 1), S('wine', U.wine, 1)];
    out.snacks = [[t === 'honolulu' ? S('mango', 'g', r(120, 165)) : S('almonds', U.almonds, 1)]];
  }
  return out;
}

// ---------------------------------------------------------------------------------------------------
// The comparison day (Mon 2026-11-16), exactly as captured in Cronometer: 14 entries in this order.
const COMPARISON = [
  ['breakfast', 'fdc-173905', 1, 'cup', '07:48'], ['breakfast', 'fdc-173944', 1, U.banana, '07:49'],
  ['breakfast', 'fdc-171890', 1, U.coffee, '07:49'], ['breakfast', 'fdc-746778', 0.25, 'cup', '07:50'],
  ['lunch', 'fdc-171477', 150, 'g', '12:41'], ['lunch', 'fdc-169704', 1, 'cup', '12:42'],
  ['lunch', 'fdc-169967', 2, U.broccoli, '12:42'], ['lunch', 'fdc-171413', 1, 'tablespoon', '12:43'],
  ['dinner', 'fdc-171998', 150, 'g', '19:22'], ['dinner', 'fdc-168483', 1, U.sweet_potato, '19:23'],
  ['dinner', 'fdc-168462', 2, 'cup', '19:24'],
  ['snacks', 'fdc-170894', 170, 'g', '10:36'], ['snacks', 'fdc-170567', 28, 'g', '15:41'], ['snacks', 'fdc-171688', 1, U.apple, '21:05']
];

// ---------------------------------------------------------------------------------------------------
// The diary: day plans, logging times, then edits and deletes.
const MEAL_TIMES = {
  weekday: {breakfast: [410, 495], lunch: [715, 810], dinner: [1095, 1185], morning: [600, 650], afternoon: [900, 990], evening: [1230, 1300]},
  weekend: {breakfast: [510, 630], lunch: [750, 840], dinner: [1110, 1230], morning: [660, 700], afternoon: [930, 1020], evening: [1240, 1310]}
};

function planDay(R, c, avail) {
  const sp = special(R, c, avail);
  const choose = (list, ...extra) => R.weighted(list.map(([w, f, leftover]) => [w(c, avail, ...extra), [f, leftover]]));
  const meals = {};
  meals.breakfast = sp.breakfast || choose(BREAKFAST)[0](R, c, avail);
  meals.lunch = sp.lunch || choose(LUNCH)[0](R, c, avail);
  let leftover = null;
  if (sp.dinner) meals.dinner = sp.dinner;
  else {
    const [f, makesLeftovers] = choose(DINNER);
    meals.dinner = f(R, c, avail);
    if (makesLeftovers && R.chance(0.55)) leftover = meals.dinner.filter(s => s[0].startsWith('rcp:') || ['rice_brown', 'rice_white', 'rice_short'].includes(s[0]))
      .map(s => [s[0], s[1], s[0].startsWith('rcp:') ? 1 : 0.75]);
    if (leftover && !leftover.length) leftover = null;
  }
  if (!sp.dinner && !c.travel && !c.sick) meals.dinner.push(...wineMaybe(R, c, c.weekend ? 0.18 : c.friday ? 0.12 : 0.04));
  // Snacks: up to three moments in the day.
  let snacks = sp.snacks;
  if (!snacks) {
    snacks = [];
    for (const [slot, p] of [['morning', 0.52], ['afternoon', 0.9], ['evening', 0.7]]) {
      if (!R.chance(p)) continue;
      const [f] = R.weighted(SNACKS.map(([w, fn]) => [w(c, slot, avail), [fn]]));
      snacks.push({slot, items: f(R, c, avail)});
    }
  } else snacks = snacks.map((items, i) => ({slot: ['afternoon', 'evening', 'morning'][i], items}));
  if (sp.extraSnack) snacks.push({slot: 'evening', items: sp.extraSnack});
  return {meals, snacks, leftover, special: Object.keys(sp).length > 0};
}

// The logging style of a day: 'live' (soon after eating), 'night' (all at once in the evening) or 'morning'
// (the next morning, before breakfast).
function loggingStyle(R, c) {
  if (c.date === TODAY) return 'live';
  if (c.travel) return R.chance(0.6) ? 'night' : 'morning';
  return R.weighted([[c.capped ? 80 : 64, 'live'], [c.capped ? 15 : 26, 'night'], [c.capped ? 5 : 10, 'morning']]);
}

function generateDiary(lib) {
  const R = new Rng('diary'), RL = new Rng('logging'), RD = new Rng('logged-days'), entries = [];
  let leftover = null, seq = 0;
  const unlogged = [], plans = new Map();
  // Foods created or revised on each date: that day is logged, and the new version goes into its meal.
  // Recipes made ahead (`prepared`, Overnight Oats) are first eaten the next morning instead.
  const createdOn = new Map();
  for (const [key, f] of lib) {
    if (f.kind === 'catalog') continue;
    for (const v of f.versions) {
      const date = f.def.prepared ? addDays(v.at.slice(0, 10), 1) : v.at.slice(0, 10);
      (createdOn.get(date) || createdOn.set(date, []).get(date)).push({key, meal: v.meal, at: ms(v.at) + (f.def.prepared ? 0 : 60000)});
    }
  }
  // The day before the account opens is drawn and thrown away, so the random streams start where they always did.
  for (let date = addDays(FIRST, -1); date <= TODAY; date = addDays(date, 1)) {
    const c = context(date);
    if (date === COMPARISON_DAY) {
      for (const [meal, id, amount, unit, time] of COMPARISON) {
        entries.push({seq: seq++, date, meal, food: {id, version: 1}, key: null, amount, unit, logged_at: stamp(date, hm(date + 'T' + time)), history: []});
      }
      leftover = null;
      continue;
    }
    const avail = key => {
      const f = lib.get(key);
      if (!f || f.kind === 'catalog') return !!f;
      if (f.def.archived && date >= f.def.archived) return false;
      return f.versions[0].at.slice(0, 10) <= date;
    };
    let rate = logRate(date) - (c.weekend ? 0.04 : 0);
    if (date < FIRST || date === '2026-01-01') rate = 0;
    if (c.travel) rate = 0.62;
    if (date >= '2026-11-14') rate = 1;
    const created = createdOn.get(date) || [];
    if (created.length || NOTES[date]) rate = 1;            // days she made a food or wrote a dated note were logged
    c.leftover = leftover;
    const plan = planDay(R, c, avail);
    leftover = plan.leftover;
    if (!(RD.float() < rate)) { if (date >= FIRST) unlogged.push(date); continue; }
    plans.set(date, plan);
    const style = loggingStyle(RL, c), times = MEAL_TIMES[c.weekend ? 'weekend' : 'weekday'];
    // Travel days and some ordinary days are logged only in part.
    let slots = ['breakfast', 'lunch', 'dinner'];
    if (c.travel) slots = slots.filter(() => RL.chance(0.55));
    else if (!plan.special && RL.chance(0.05)) slots = RL.chance(0.5) ? ['breakfast', 'lunch'] : ['breakfast', 'dinner'];
    for (const x of created) if (x.meal !== 'snacks' && !slots.includes(x.meal)) slots.push(x.meal);
    slots.sort((a, b) => MEALS.indexOf(a) - MEALS.indexOf(b));
    if (!slots.length) slots = ['dinner'];
    const groups = [];
    for (const meal of slots) groups.push({meal, eat: RL.int(...times[meal]), items: [...plan.meals[meal]]});
    if (!c.travel || RL.chance(0.4)) for (const s of plan.snacks) groups.push({meal: 'snacks', eat: RL.int(...times[s.slot]), items: [...s.items], snackSlot: s.slot});
    // A food created today is logged in its meal (once), no earlier than a minute after it was created.
    for (const x of created) {
      let g = groups.find(y => y.meal === x.meal);
      if (!g) groups.push(g = {meal: 'snacks', eat: 900, items: []});
      const i = g.items.findIndex(spec => spec && spec[0] === x.key);
      const spec = i >= 0 ? [...g.items[i]] : S(x.key, null, 1);
      spec[3] = x.at;
      if (i >= 0) g.items[i] = spec; else g.items.push(spec);
    }
    if (date === TODAY) for (const g of groups) if (g.meal !== 'breakfast') g.items = [];        // the clock is 09:00
    // Batch logging (at night or the next morning) runs through the meals in order, a minute or so apart.
    let batch = style === 'night' ? RL.int(1260, 1365) : 1440 + RL.int(405, 470);
    for (const g of groups) {
      const seen = new Set();
      g.items = g.items.filter(spec => spec && !seen.has(spec[0]) && seen.add(spec[0]));   // one entry per food per meal
      let at = style === 'live' ? g.eat + RL.int(2, 35) : style === 'night' ? Math.max(batch, g.eat + 20) : batch;
      if (date === TODAY) at = Math.min(at, 515);
      for (const spec of g.items) {
        const [key, unit, amounts] = spec;
        const f = lib.get(key);
        const u = unit || (f.kind === 'catalog' ? null : f.versions[0].unit);
        let logged = stamp(date, at, c.travel ? c.travel.offset : undefined);
        if (spec[3] && ms(logged) < spec[3]) logged = isoLike(spec[3] + 60000 * RL.int(0, 2), logged);
        const food = pin(lib, key, logged, date);
        if (!food) continue;
        const pinned = f.kind === 'catalog' ? u : f.versions[food.version - 1].unit;
        if (f.kind === 'catalog' && !f.units.has(pinned)) { MISSING.add(key + ' (' + f.id + '): "' + pinned + '"'); continue; }
        const amount = amountOf(R, amounts);
        entries.push({seq: seq++, date, meal: g.meal, food, key, amount, unit: pinned, logged_at: logged, history: []});
        at += RL.chance(0.6) ? 1 : 0;
      }
      if (style !== 'live') batch = at + 1;
    }
  }
  return {entries, unlogged, plans};
}

// Corrections a person makes: fixing an amount, moving an entry to another meal or date, switching from
// grams to a portion, deleting a duplicate or a wrong pick. Changes are planned forward in time, then each
// history row's `previous` is rebuilt backwards from the entry's final values, so the chain is consistent.
function applyEdits(lib, entries) {
  const R = new Rng('edits'), extra = [];
  const editable = e => e.date !== COMPARISON_DAY && ms(e.logged_at) < CLOCK_MS - 3 * 3600 * 1000;
  const later = (e, lo, hi) => {
    const t = ms(e.logged_at) + R.int(lo, hi) * 60000, end = Date.parse(e.date + 'T23:55:00' + offsetOf(e.logged_at));
    return Math.min(t, Math.max(end, ms(e.logged_at) + 60000), CLOCK_MS - 60000);
  };
  for (const e of entries) {
    e.ops = [];
    if (!editable(e)) continue;
    const x = R.float(), catalogFood = lib.get(e.key || '')?.kind === 'catalog';
    if (x < 0.034) {                                    // amount fixed after logging
      const v = wrongAmount(R, e);
      if (v !== null) e.ops.push({at: later(e, 1, 150), was: {amount: v}});
    } else if (x < 0.040) {                             // logged under the wrong meal
      e.ops.push({at: later(e, 1, 90), was: {meal: R.pick(['breakfast', 'lunch', 'dinner', 'snacks'].filter(m => m !== e.meal))}});
    } else if (x < 0.044 && catalogFood && e.unit !== 'g') {   // first weighed in grams, then switched to the portion
      const grams = Math.round(gramsOf(e) / 5) * 5;
      if (grams >= 5) e.ops.push({at: later(e, 1, 60), was: {amount: grams, unit: 'g'}});
    }
    if (e.ops.length && R.chance(0.12)) {              // a second fix later the same day
      const v = wrongAmount(R, e), t = later(e, 160, 420);
      const first = e.ops[0].was, same = first.amount === v && (first.unit || e.unit) === e.unit;
      if (v !== null && t > e.ops[0].at && !same) e.ops.push({at: t, was: {amount: v}});
    }
    // Duplicates (the same food added twice) and wrong picks (a similar food), deleted soon after.
    const y = R.float();
    if (y < 0.012 || (y < 0.016 && catalogFood)) {
      let dup = {seq: e.seq + 0.5, date: e.date, meal: e.meal, food: {...e.food}, key: e.key, amount: e.amount, unit: e.unit,
        logged_at: isoLike(ms(e.logged_at) + 60000 * R.int(0, 1), e.logged_at), ops: []};
      if (y >= 0.012) {
        const alt = similar(R, e.key);
        if (!alt) continue;
        dup = {...dup, ...alt, seq: e.seq - 0.5, logged_at: isoLike(ms(e.logged_at) - 60000, e.logged_at)};
      }
      dup.deleteAt = Math.min(ms(dup.logged_at) + 60000 * R.int(1, 25), CLOCK_MS - 60000);
      extra.push(dup);
    }
  }
  // Entries logged the next morning sometimes landed on that day first and were moved back.
  const late = new Map();
  for (const e of entries) {
    if (e.date === localDateOf(e.logged_at) || e.date === COMPARISON_DAY || !editable(e)) continue;
    (late.get(e.date) || late.set(e.date, []).get(e.date)).push(e);
  }
  for (const list of late.values()) {
    if (!R.chance(0.3)) continue;
    const meal = R.pick(list).meal, wrong = localDateOf(list[0].logged_at);
    if (wrong === COMPARISON_DAY) continue;
    const at = ms(list[0].logged_at) + 60000 * R.int(2, 5);
    for (const e of list.filter(x => x.meal === meal)) if (!e.ops.some(o => o.at <= at)) e.ops.push({at: Math.max(at, ms(e.logged_at)), was: {date: wrong}});
  }
  entries.push(...extra);
  for (const e of entries) {
    const ops = e.ops.sort((a, b) => a.at - b.at);
    if (e.deleteAt) ops.push({at: e.deleteAt, deleted: true});
    let state = {date: e.date, meal: e.meal, amount: e.amount, unit: e.unit};
    const rows = [];
    for (let i = ops.length - 1; i >= 0; i--) {
      const previous = ops[i].deleted ? {...state} : {...state, ...ops[i].was};
      rows.unshift({at: ops[i].at, change: ops[i].deleted ? 'deleted' : 'edited', previous});
      state = previous;
    }
    e.history = rows.map((h, i) => ({rev: i + 2, at: isoLike(h.at, e.logged_at), change: h.change, previous: h.previous}));
    delete e.ops; delete e.deleteAt;
  }
}
const offsetOf = s => s.slice(19);
function withOffset(t, off) {
  const sign = off[0] === '-' ? -1 : 1, mins = sign * (Number(off.slice(1, 3)) * 60 + Number(off.slice(4, 6)));
  return new Date(t + mins * 60000).toISOString().slice(0, 19) + off;
}
// An instant written in the place of a reference stamp: travel stamps keep that place's offset; home stamps
// take the America/Los_Angeles offset of the instant's own local date (so a change made after midnight on
// the night daylight time ends carries -08:00).
function isoLike(t, ref) {
  const off = offsetOf(ref);
  if (off !== '-07:00' && off !== '-08:00') return withOffset(t, off);
  for (const o of ['-08:00', '-07:00']) { const x = withOffset(t, o); if (laOffset(x.slice(0, 10)) === o) return x; }
  return withOffset(t, off);
}
const localDateOf = s => s.slice(0, 10);
function gramsOf(e) {
  const food = packageData.get().foods.get(e.food.id);
  return e.unit === 'g' ? e.amount : e.amount * food.portions.find(p => p.label === e.unit).grams;
}
function wrongAmount(R, e) {
  if (e.unit === 'g') { const v = R.chance(0.15) ? e.amount * 10 : e.amount + R.pick([-40, -30, -20, 20, 30, 50]); return v > 0 && v !== e.amount ? v : null; }
  const v = R.pick([e.amount * 2, e.amount * 1.5, e.amount + 1, e.amount / 2]);
  return v > 0 && v !== e.amount && v <= 20 ? Math.round(v * 100) / 100 : null;
}
// A similar catalog food a person might tap by mistake (the deleted entry of a wrong pick).
const SIMILAR = {apple: 'apple_gala', yogurt_greek: 'yogurt_whole', milk2: 'milk_whole', rice_brown: 'rice_white',
  rice_white: 'rice_short', coffee: 'decaf', chicken_roast: 'chicken_raw', salmon: 'salmon_sockeye', almonds: 'cashews', oats_cooked: 'oats_dry'};
function similar(R, key) {
  const alt = key && SIMILAR[key];
  if (!alt || alt === key) return null;
  return {food: {id: FOOD[alt], version: 1}, key: alt, amount: R.pick([100, 120, 150]), unit: 'g'};
}

// ---------------------------------------------------------------------------------------------------
// Day records: notes (about one logged day in ten) and complete/reopen. A day record exists only when it has
// a note or a status change, as in the App.
const NOTES = {
  '2025-01-02': 'Day 1 of actually tracking. Goal: 1,800 kcal and more protein.',
  '2025-01-29': "Lunar New Year at Mom's. Dumplings, lots of them.",
  '2025-02-14': "Valentine's dinner out, split dessert.",
  '2025-02-24': 'Sick with a cold. Soup, crackers and tea.',
  '2025-03-10': 'First week of lifting twice a week. Upped protein.',
  '2025-04-12': 'Birthday! Cake at the office and dinner out.',
  '2025-05-31': 'Mom sent zongzi home with me.',
  '2025-06-23': 'Hit my goal weight. Maintenance from today.',
  '2025-07-04': 'Fourth of July BBQ at the park. Burgers, watermelon, one beer.',
  '2025-08-09': 'Flying to Honolulu. Airport food, guessed everything.',
  '2025-08-12': 'Vacation mode. Logging only what I remember.',
  '2025-08-17': 'Back home. Way too much shave ice this week.',
  '2025-09-07': 'Physical last week: fasting glucose 101, borderline. More fiber, fewer sweets.',
  '2025-10-06': 'Mid-Autumn Festival, shared a mooncake with the team.',
  '2025-10-12': 'Made a big pot of lentil soup for the week.',
  '2025-10-31': 'Halloween candy at the office. Three mini bars.',
  '2025-11-27': "Thanksgiving at Aunt May's. Not counting the second slice of pie.",
  '2025-11-28': 'Leftover turkey and stuffing for lunch.',
  '2025-12-24': 'Christmas Eve, cookies everywhere.',
  '2025-12-25': 'Christmas. Gave up on weighing anything.',
  '2025-12-31': "New Year's Eve hot pot with friends.",
  '2026-01-05': 'Back on track after the holidays. New targets.',
  '2026-01-19': 'Cold again. Congee and tea all day.',
  '2026-02-16': "Lunar New Year's Eve hot pot at Mom's.",
  '2026-02-17': 'Nian gao for breakfast, like every year.',
  '2026-03-02': 'Home BP has been 130s over 80s. Cutting back on salt.',
  '2026-04-12': 'Birthday dinner, no regrets.',
  '2026-05-16': 'Flight to Boston for the conference.',
  '2026-05-19': 'Conference boxed lunch again. Hotel gym scale said 150 lb.',
  '2026-05-20': 'Lobster roll by the harbor. Worth it.',
  '2026-06-19': 'Zongzi from Mom again.',
  '2026-07-04': "Fourth of July at Dan's. Skipped the second hot dog.",
  '2026-09-25': 'Mid-Autumn mooncake with tea.',
  '2026-10-15': 'Cardiology appointment. Sodium cap 1,500 mg from today. Need to read labels.',
  '2026-10-16': 'First full day under 1,500 mg sodium. Food tastes bland.',
  '2026-10-18': 'Remade the lentil soup without the canned tomatoes.',
  '2026-10-24': 'Dinner out, asked for no added salt.',
  '2026-11-01': 'BP 127/81 this morning, best in months.',
  '2026-11-08': 'Batch of unsalted black bean soup, added sweet potato.',
  '2026-11-14': "Dumplings at Mom's, had six instead of twelve.",
  '2026-11-17': 'Planning Thanksgiving: looking for a low-sodium stuffing recipe.'
};
// The other notes fall on ordinary days (holidays and travel days carry the dated notes above). Each is written
// from what that day holds: its weekday and season, the salt-aware and cardiology periods, a sick day, what was
// logged and when, and the day's totals (computed with the App's own resolver). A template is used at most once,
// so no two notes repeat. Each returns null when it does not fit the day. `f` is dayFacts() below.
const NAMES = {
  'rcp:chicken_stir_fry': 'chicken stir-fry', 'rcp:lentil_soup': 'lentil soup', 'rcp:turkey_chili': 'turkey chili',
  'rcp:curry': 'chickpea curry', 'rcp:tacos': 'black bean tacos', 'rcp:primavera': 'pasta primavera', 'rcp:minestrone': 'minestrone',
  'rcp:chicken_noodle': 'chicken noodle soup', 'rcp:fried_rice': 'fried rice', 'rcp:tofu_stir_fry': 'tofu stir-fry',
  'rcp:sheet_pan_salmon': 'sheet-pan salmon', 'rcp:tomato_egg': 'tomato egg stir-fry', 'rcp:peanut_noodles': 'peanut noodles',
  'rcp:salmon_bowl': 'salmon rice bowl', 'rcp:congee': 'congee', 'rcp:roasted_veg': 'roasted vegetables', 'rcp:tuna_salad': 'tuna salad',
  'cf:pho': 'pho', 'cf:burrito_bowl': 'a burrito bowl', 'cf:pad_thai': 'pad thai', 'cf:poke': 'a poke bowl', 'cf:spicy_tuna': 'sushi',
  'cf:mapo_tofu': 'mapo tofu', 'cf:ramen': 'ramen', 'cf:pizza': 'pizza', soup_wonton: 'wonton soup',
  yogurt_greek: 'yogurt', raspberries: 'raspberries', blueberries: 'blueberries', strawberries: 'strawberries', almonds: 'almonds',
  hummus: 'hummus', banana: 'bananas', mandarin: 'mandarins'
};
const RESTAURANT = new Set(['cf:pho', 'cf:burrito_bowl', 'cf:pad_thai', 'cf:poke', 'cf:spicy_tuna', 'cf:mapo_tofu', 'cf:ramen', 'cf:pizza', 'soup_wonton']);
const SOUPS = ['rcp:lentil_soup', 'rcp:minestrone', 'rcp:chicken_noodle', 'cf:black_bean_soup', 'cf:cafeteria_soup', 'soup_chicken_noodle', 'soup_wonton'];
const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const WORDS = ['no', 'one', 'two', 'three', 'four', 'five', 'six'];
const cap = s => s[0].toUpperCase() + s.slice(1);
// 12-hour clock for a note: "8", "7:45" (minutes rounded to a quarter hour when asked).
const clock12 = (minutes, quarter) => { const m = quarter ? Math.round(minutes / 15) * 15 : Math.floor(minutes / 60) * 60;
  return String(Math.floor(m / 60) % 12 || 12) + (m % 60 ? ':' + String(m % 60).padStart(2, '0') : ''); };
// The date a custom food or recipe was first made (its first version), by template key.
const firstMade = key => { const [kind, k] = key.split(':'); const def = (kind === 'rcp' ? RECIPES : CUSTOM).find(x => x.key === k); return def.v[0].at.slice(0, 10); };
const RICE = ['rice_white', 'rice_brown', 'rice_short', 'rice_restaurant'];
const NOTE_TEMPLATES = [
  ['same-recipe-twice', f => { const k = [...f.L].find(x => x.startsWith('rcp:') && f.D.has(x) && NAMES[x]); return k ? cap(NAMES[k]) + ' for lunch and dinner. No complaints.' : null; }],
  ['leftover-lunch', f => { const k = [...f.L].find(x => x.startsWith('rcp:') && f.prevDinner.has(x) && !f.D.has(x) && NAMES[x]); return k ? 'Leftover ' + NAMES[k] + ' for lunch. Even better the second day.' : null; }],
  ['eggs-twice', f => { const b = f.amountIn('breakfast', 'egg'), l = f.amountIn('lunch', 'egg');
    return b && l && WORDS[b] && WORDS[l] && WORDS[b + l] && (f.L.has('romaine') || f.L.has('green_leaf')) ? cap(WORDS[b + l]) + ' eggs today, ' + WORDS[b] + ' at breakfast and ' + WORDS[l] + ' in my salad.' : null; }],
  ['protein', f => f.totals.protein >= 105 ? 'Over 100 g of protein without really trying.' : null],
  ['strawberries', f => f.count('strawberries') >= 2 && f.c.month >= 4 && f.c.month <= 6 ? 'Strawberries are finally sweet again. Had them twice.' : null],
  ['late-lunch', f => f.live && !f.c.weekend && f.at('lunch') >= 805 ? 'Meetings ran over, so lunch was late.' : null],
  ['late-dinner', f => f.live && f.at('dinner') >= 1215 ? 'Dinner was late tonight, around ' + clock12(f.at('dinner') - 18, true) + '.' : null],
  ['summer-soup', f => f.L.has('soup_chicken_noodle') && f.c.summer && !f.c.sick ? 'Canned soup for lunch on a hot day. The fridge was empty.' : null],
  ['cold-soup', f => { const k = SOUPS.find(x => (f.L.has(x) || f.D.has(x)) && NAMES[x]); return k && f.c.cold && !f.c.sick ? 'Cold and gray out. ' + cap(NAMES[k]) + ' was the right call.' : null; }],
  ['peach', f => f.all.has('peach') && f.c.summer ? 'Peach season. Today\'s was perfect.' : null],
  ['cherries', f => f.all.has('cherries') && f.c.summer ? 'Cherries are in season. Hard to stop at one handful.' : null],
  ['pears', f => f.all.has('pear') && f.c.month >= 9 ? 'Pears are back at the store. Bought a bag.' : null],
  ['grapes', f => f.all.has('grapes') && f.c.month >= 8 && f.c.month <= 10 ? 'Grapes were on sale. Bought way too many.' : null],
  ['mandarins', f => f.L.has('mandarin') && f.S.has('mandarin') ? 'Mandarins at lunch and as a snack. Finishing the box.' : null],
  ['pizza-lunch', f => f.L.has('cf:pizza') && !f.c.weekend && WORDS[f.amountIn('lunch', 'cf:pizza')] ? 'Pizza at a lunch meeting. ' + cap(WORDS[f.amountIn('lunch', 'cf:pizza')]) + ' slices' + (f.L.has('romaine') || f.L.has('green_leaf') ? ' and some salad.' : '.') : null],
  ['banana-only', f => !f.c.weekend && f.B.has('banana') && [...f.B].every(k => ['banana', 'coffee', 'milk2'].includes(k)) ? 'Just a banana and coffee for breakfast. Running late.' : null],
  ['two-bananas', f => f.amountOf('banana', U.banana) === 2 ? 'Two bananas today before they went brown.' : null],
  ['bok-choy-twice', f => f.L.has('bok_choy') && f.D.has('bok_choy') ? 'Bok choy at lunch and dinner. The bag was huge.' : null],
  ['tofu-dinner', f => f.D.has('tofu') && f.D.has('bok_choy') && RICE.some(k => f.D.has(k)) && !f.c.weekend ? 'Tofu, bok choy and rice. My ten-minute dinner.' : null],
  ['bagel', f => f.B.has('bagel') && f.B.has('cream_cheese') && !f.c.weekend ? 'Someone brought bagels to the office. Had ' + (f.amountIn('breakfast', 'bagel') === 1 ? 'one' : 'half of one') + ' with cream cheese.' : null],
  ['pasta-measured', f => f.D.has('pasta_ww') && f.amountOf('pasta_ww', U.pasta) ? 'Measured the pasta for once: ' + f.amountOf('pasta_ww', U.pasta) + ' cups cooked.' : null],
  ['two-plates', f => { const k = [...f.D].find(x => x.startsWith('rcp:') && NAMES[x] && f.amountIn('dinner', x) === 2); return k ? 'Two servings of ' + NAMES[k] + '. Worth it.' : null; }],
  ['caesar', f => f.L.has('cf:caesar') && f.c.saltAware ? 'Cafeteria Caesar again. That dressing must be salty.' : null],
  ['hummus-twice', f => (f.L.has('rcp:hummus_plate') || f.L.has('hummus')) && f.S.has('hummus') ? 'Hummus at lunch and again as a snack. I could live on it.' : null],
  ['friday-in', f => { const k = [...f.D].find(x => x.startsWith('rcp:') && NAMES[x]); return f.c.friday && k ? 'Stayed in on Friday. ' + cap(NAMES[k]) + ' and an early night.' : null; }],
  ['same-snack', f => { const k = [...f.S].find(x => NAMES[x] && f.countIn('snacks', x) >= 3); if (!k) return null; const w = [...f.S].find(x => x !== k && NAMES[x] && f.countIn('snacks', x) >= 3);
    return cap(NAMES[k]) + (w ? ' and ' + NAMES[w] : '') + ' three times today. Need more snack ideas.'; }],
  ['salmon-twice', f => f.L.has('salmon') && f.D.has('salmon') ? 'Salmon at lunch and again at dinner. Bought too much.' : null],
  ['takeout-dinner', f => { const k = [...f.D].find(x => RESTAURANT.has(x)); if (!k || f.c.weekend) return null;
    return 'Too tired to cook, ordered ' + NAMES[k] + '.' + (f.c.saltAware && f.totals.sodium > 2000 ? ' Over 2,000 mg sodium again.' : ''); }],
  ['weekend-out', f => { const k = [...f.L].find(x => RESTAURANT.has(x)); return f.c.weekend && f.night && k ? cap(NAMES[k]) + ' for lunch with Jess. Logged the whole day tonight.' : null; }],
  ['night-log', f => f.night ? 'Didn\'t open the app until after ' + clock12(f.firstLogged) + '. Entered everything from memory.' : null],
  ['next-morning', f => f.nextMorning ? 'Entered all of this the next morning, so the portions are rough.' : null],
  ['fiber', f => f.totals.fiber >= 32 && ['rcp:tacos', 'rcp:curry', 'rcp:lentil_soup', 'cf:black_bean_soup', 'chickpeas', 'black_beans'].some(k => f.all.has(k)) ? 'Fiber over 30 g. Beans really do it.' : null],
  ['sugar', f => f.c.date >= '2026-01-05' && f.totals.sugars >= 55 ? 'Way over the 40 g sugar limit. Fruit and granola add up.' : null],
  ['salt-aware', f => f.c.saltAware && !f.c.capped && f.totals.sodium <= 1500 ? 'Under 1,500 mg sodium today, and I barely noticed.' : null],
  ['capped-under', f => f.c.capped && f.totals.sodium <= 1300 ? 'Well under the 1,500 mg sodium cap. Cooking at home helps.' : null],
  ['capped-over', f => f.c.capped && f.totals.sodium > 1500 ? 'Over the 1,500 mg sodium cap. Need to check labels more carefully.' : null],
  ['sick', f => f.c.sick && context(addDays(f.c.date, -1)).sick ? 'Still sick. ' + (f.B.has('toast_ww') ? 'Toast' : 'Oatmeal') + ', tea and not much else.' : null],
  ['curry', f => f.D.has('rcp:curry') && f.c.date > firstMade('rcp:curry') && !f.c.weekend ? 'Made the chickpea curry again. Easy weeknight dinner.' : null],
  ['overnight-oats', f => f.B.has('rcp:overnight_oats') && !f.c.weekend ? 'Overnight oats made the morning easy.' : null],
  ['taco-lunch', f => f.L.has('rcp:tacos') ? 'Tacos for lunch' + (f.L.has('rcp:guacamole') ? ' with the last of the guacamole.' : '.') : null],
  ['congee-summer', f => f.D.has('rcp:congee') && f.c.summer ? 'Congee for dinner even in ' + MONTH_NAMES[f.c.month - 1] + '. Comfort food.' : null],
  ['wine-two', f => !f.c.weekend && f.amountIn('dinner', 'wine') === 2 ? 'Two glasses of wine with dinner on a weeknight. That is a lot for me.' : null],
  ['wine-one', f => f.amountIn('dinner', 'wine') === 1 ? 'One glass of wine with dinner. Logged it this time.' : null],
  ['popcorn', f => f.S.has('popcorn') && (f.c.weekend || f.c.friday) ? 'Movie night. Popcorn instead of dessert.' : null],
  ['trail-mix', f => f.S.has('trail_mix') && !f.c.weekend ? 'Trail mix from the break room. Too easy to keep eating.' : null],
  ['chicken-thighs', f => f.D.has('chicken_thigh') && (f.D.has('potato') || f.D.has('rcp:roasted_veg')) ? 'Chicken thighs and ' + (f.D.has('potato') ? 'potatoes' : 'roasted vegetables') + ', the cheapest dinner this week.' : null],
  ['pretzels', f => f.S.has('pretzels') && f.live && f.at('snacks', 'pretzels') < 720 ? 'Salty pretzels before noon. Starving before lunch.' : null],
  ['slept-in', f => f.c.weekend && f.live && f.at('breakfast') >= 620 ? 'Slept in. Breakfast around ' + clock12(f.at('breakfast') - 18, true) + '.' : null],
  ['low-energy', f => !f.c.sick && f.totals.energy < 1350 ? 'Wasn\'t very hungry today.' : null],
  ['desk-lunch', f => !f.c.weekend && f.L.has('crackers') && f.L.has('cheddar') && !RICE.some(k => f.L.has(k)) ? 'Crackers and cheese at my desk for lunch. Not really a meal.' : null],
  ['sheet-pan', f => f.D.has('rcp:sheet_pan_salmon') && !f.c.weekend ? 'Sheet-pan salmon again. One pan, twenty minutes.' : null],
  ['parfait', f => f.B.has('rcp:parfait') ? 'Yogurt parfait with my own granola for breakfast.' : null],
  ['hummus-carrots', f => f.live && f.S.has('hummus') && f.S.has('carrots') && f.at('snacks', 'hummus') >= 900 && f.at('snacks', 'hummus') <= 1050 ? 'Hummus and carrots in the afternoon, the usual.' : null],
  ['pancakes', f => f.c.weekend && f.B.has('rcp:pancakes') ? 'Banana oat pancakes on a slow morning.' : null],
  ['omelet', f => f.c.weekend && f.B.has('rcp:omelet') ? 'Made an omelet with the last of the spinach and mushrooms.' : null],
  ['bean-soup', f => f.c.capped && (f.L.has('cf:black_bean_soup') || f.D.has('cf:black_bean_soup')) ? 'Black bean soup again. No salt, and still good.' : null],
  ['meatballs', f => f.c.capped && f.D.has('cf:turkey_meatballs') ? 'Low-sodium turkey meatballs with pasta. Could not taste the difference.' : null],
  ['chili', f => f.c.cold && f.D.has('rcp:turkey_chili') ? 'Turkey chili weather.' : null]
];
// Used only when no template above fits the day: plain, but still one of a kind.
const PLAIN_NOTES = [
  [f => !f.c.weekend, 'Long day at work, kept meals simple.'], [f => !f.c.weekend, 'Nothing special today. Just logging.'],
  [f => f.c.weekend, 'Quiet weekend day at home.'], [f => f.c.weekend, 'Errands all morning, then a slow afternoon.']
];

// What a note may say about one logged day: its live entries by meal, when they were logged, and its totals.
// Entries added later on a reopened day (seq 1e7+) count as food but not for the logging-style facts.
function dayFacts(date, list, prevDinner, res) {
  const units = require('../src/units.cjs');
  const keys = meal => new Set(list.filter(e => !meal || e.meal === meal).map(e => e.key));
  const own = list.filter(e => e.seq < 1e7), mins = own.map(e => hm(e.logged_at));
  const sameDay = own.every(e => localDateOf(e.logged_at) === date);
  const totals = {energy: 0, protein: 0, fiber: 0, sugars: 0, sodium: 0};
  for (const e of list) {
    const food = res.resolve(e.food.id, e.food.version), g = units.toGrams(food, e.amount, e.unit);
    for (const k of Object.keys(totals)) totals[k] += g / 100 * (food.nutrients[k] || 0);
  }
  const sum = l => Math.round(l.reduce((s, e) => s + e.amount, 0) * 100) / 100;
  return {
    c: context(date), all: keys(), B: keys('breakfast'), L: keys('lunch'), D: keys('dinner'), S: keys('snacks'), prevDinner, totals,
    count: key => list.filter(e => e.key === key).length, countIn: (meal, key) => list.filter(e => e.meal === meal && e.key === key).length,
    amount: key => sum(list.filter(e => e.key === key)), amountIn: (meal, key) => sum(list.filter(e => e.meal === meal && e.key === key)),
    amountOf: (key, unit) => sum(list.filter(e => e.key === key && e.unit === unit)),
    night: sameDay && Math.min(...mins) >= 1260, live: sameDay && Math.min(...mins) < 1260, nextMorning: !sameDay, firstLogged: Math.min(...mins),
    // the earliest logging time (minutes after local midnight) in a meal, or of one food in it
    at: (meal, key) => { const l = own.filter(e => e.meal === meal && (!key || e.key === key)); return l.length ? Math.min(...l.map(e => hm(e.logged_at))) : null; }
  };
}

// Writes the text of every ordinary-day note, in the order the days were drawn: each day takes one of the templates
// that fit it and are still unused, chosen by the number drawn for it in buildDays().
function writeNotes(days, entries, res) {
  const live = new Map();
  for (const e of entries) if (!e.history.length || e.history[e.history.length - 1].change !== 'deleted') (live.get(e.date) || live.set(e.date, []).get(e.date)).push(e);
  const used = new Set(Object.values(NOTES));
  for (const d of days.filter(x => x.draw).sort((a, b) => a.draw.order - b.draw.order)) {
    const prev = new Set((live.get(addDays(d.date, -1)) || []).filter(e => e.meal === 'dinner').map(e => e.key));
    const f = dayFacts(d.date, live.get(d.date), prev, res);
    let fits = NOTE_TEMPLATES.map(([id, write]) => [id, write(f)]).filter(([id, text]) => text && !used.has(id) && !used.has(text));
    if (!fits.length) fits = PLAIN_NOTES.filter(([ok, text]) => ok(f) && !used.has(text)).map(([, text]) => [text, text]);
    if (!fits.length) throw new Error('No unused note fits ' + d.date);
    const [id, text] = fits[Math.floor(d.draw.u * fits.length)];
    used.add(id); used.add(text);
    d.note = text;
    delete d.draw;
  }
}
const COMPLETE_RATE = date => date < '2026-01-01' ? 0.06 : date < '2026-10-15' ? 0.17 : 0.86;

function buildDays(entries, unlogged) {
  const R = new Rng('days'), touched = new Map(), dates = new Set(), unloggedSet = new Set(unlogged);
  for (const e of entries) {
    dates.add(e.date);
    const times = [ms(e.logged_at), ...e.history.map(h => ms(h.at))];
    for (const d of new Set([e.date, ...e.history.map(h => h.previous.date)])) touched.set(d, Math.max(touched.get(d) || 0, ...times));
  }
  const live = new Set(entries.filter(e => !e.history.length || e.history[e.history.length - 1].change !== 'deleted').map(e => e.date));
  const logged = [...live].sort();
  const notes = new Map(Object.entries(NOTES).filter(([d]) => live.has(d)));
  const target = Math.round(logged.length * 0.1);
  const candidates = logged.filter(d => !notes.has(d) && d !== COMPARISON_DAY && d !== TODAY && !HOLIDAYS[d] && !travelOn(d));
  // Ordinary days get a note too. One number is drawn per day here (so the stream, and every later draw,
  // does not depend on the texts); writeNotes() writes the text once the day's entries are final.
  while (notes.size < target && candidates.length) {
    const d = candidates.splice(R.int(0, candidates.length - 1), 1)[0];
    notes.set(d, {u: R.float(), order: notes.size});
  }
  const days = [];
  for (const date of logged) {
    if (date === COMPARISON_DAY) continue;
    const last = touched.get(date) || Date.parse(date + 'T21:00:00' + laOffset(date));
    const changes = [];
    const note = notes.get(date);
    if (note) changes.push({at: Math.min(last + R.int(-90, 20) * 60000, CLOCK_MS - 60000), what: 'note'});
    const complete = date !== TODAY && R.chance(COMPLETE_RATE(date));
    if (complete) {
      const at = Math.min(Math.max(last, changes[0]?.at || 0) + R.int(4, 70) * 60000, CLOCK_MS - 60000);
      changes.push({at, what: 'complete'});
    }
    if (!changes.length) continue;
    changes.sort((a, b) => a.at - b.at);
    let status = 'open';
    for (const ch of changes) if (ch.what === 'complete') status = 'completed';
    days.push({date, note: typeof note === 'string' ? note : '', ...(note && typeof note === 'object' ? {draw: note} : {}), status, changes, last});
  }
  void unloggedSet; void dates;
  return days;
}

// Some completed days were reopened later to add a forgotten snack (and a few were completed again).
function reopenSome(lib, days, entries) {
  const R = new Rng('reopen');
  const candidates = days.filter(d => d.status === 'completed' && d.date >= '2026-01-01' && d.date < '2026-11-10');
  const chosen = [];
  while (chosen.length < 9 && candidates.length) chosen.push(candidates.splice(R.int(0, candidates.length - 1), 1)[0]);
  chosen.sort((a, b) => a.date < b.date ? -1 : 1);
  chosen.forEach((d, i) => {
    const completedAt = d.changes[d.changes.length - 1].at;
    const reopenAt = Date.parse(addDays(d.date, 1) + 'T07:' + String(R.int(10, 40)).padStart(2, '0') + ':00' + laOffset(addDays(d.date, 1)));
    if (reopenAt <= completedAt) return;
    d.changes.push({at: reopenAt, what: 'reopen'});
    d.status = 'reopened';
    const spec = R.pick([S('almonds', 'g', r(20, 30)), S('chocolate', U.chocolate, 0.5), S('apple', U.apple, 1), S('tea', U.coffee, 1)]);
    const logged = isoLike(reopenAt + 60000 * R.int(1, 3), stamp(addDays(d.date, 1), 450));
    entries.push({seq: 1e7 + i, date: d.date, meal: 'snacks', food: pin(lib, spec[0], logged, d.date), key: spec[0], amount: amountOf(R, spec[2]), unit: spec[1], logged_at: logged, history: []});
    if (i % 3 === 0) { d.changes.push({at: ms(logged) + 60000 * R.int(1, 5), what: 'complete'}); d.status = 'completed'; }
  });
}

// ---------------------------------------------------------------------------------------------------
// Biometrics: weight (scale), blood pressure (home monitor) and occasional glucose, with trends and noise.
function interpolate(points, date) {
  if (date <= points[0][0]) return points[0][1];
  for (let i = 1; i < points.length; i++) {
    if (date <= points[i][0]) {
      const [d0, v0] = points[i - 1], [d1, v1] = points[i];
      return v0 + (v1 - v0) * daysBetween(d0, date) / Math.max(1, daysBetween(d0, d1));
    }
  }
  return points[points.length - 1][1];
}
const WEIGHT = [['2025-01-02', 71.6], ['2025-03-01', 70.4], ['2025-06-20', 68.3], ['2025-08-08', 68.5], ['2025-08-20', 69.1],
  ['2025-09-20', 68.6], ['2025-11-24', 68.4], ['2025-12-19', 68.7], ['2026-01-04', 69.7], ['2026-03-01', 68.8], ['2026-05-01', 68.3],
  ['2026-07-15', 68.7], ['2026-10-14', 68.9], ['2026-11-18', 67.8]];
const SYSTOLIC = [['2025-09-12', 130], ['2025-12-15', 133], ['2026-01-10', 135], ['2026-03-02', 136], ['2026-04-20', 133],
  ['2026-07-01', 137], ['2026-09-15', 140], ['2026-10-14', 142], ['2026-10-28', 133], ['2026-11-18', 125]];
const DIASTOLIC = [['2025-09-12', 84], ['2025-12-15', 85], ['2026-01-10', 86], ['2026-03-02', 87], ['2026-04-20', 85],
  ['2026-07-01', 88], ['2026-09-15', 90], ['2026-10-14', 91], ['2026-10-28', 86], ['2026-11-18', 80]];
const DEVICES = {scale: 'Wi-Fi bathroom scale', bp: 'Upper-arm BP monitor', glucose: 'Glucose meter'};

function generateBiometrics(unlogged) {
  const R = new Rng('biometrics'), out = [], skip = new Set(unlogged);
  const add = (kind, at, values, unit, context, source, rev = 1) =>
    out.push({kind, taken_at: at, values, unit, context, source, device_label: source === 'device' ? DEVICES[kind === 'weight' ? 'scale' : kind === 'blood_pressure' ? 'bp' : 'glucose'] : null, rev});
  for (let date = '2025-01-02'; date <= TODAY; date = addDays(date, 1)) {
    const c = context(date);
    if (date === COMPARISON_DAY) continue;                        // the comparison day has no readings, as captured
    if (c.travel) {
      if (date === '2026-05-19') add('weight', stamp(date, 400, '-04:00'), {weight: 150.2}, 'lb', null, 'manual');
      continue;
    }
    const device = date >= '2025-03-01';
    const pWeight = (device ? 0.47 : 0.4) * (c.winterBreak ? 0.5 : 1) * (skip.has(date) ? 0.6 : 1);
    if (date !== TODAY || true) {
      if (R.chance(pWeight) || date === '2025-01-02') {
        const base = interpolate(WEIGHT, date) + (c.dow === 1 ? 0.25 : 0) + R.normal() * 0.28;
        const t = c.weekend ? R.int(475, 540) : R.int(395, 445);
        if (ms(stamp(date, t)) < CLOCK_MS) add('weight', stamp(date, t), {weight: Math.round(base * 10) / 10}, 'kg', null, device ? 'device' : 'manual');
      }
    }
    if (date >= '2025-09-12') {
      const monitor = date >= '2025-09-22';
      const pBp = monitor ? (date >= '2026-10-15' ? 0.75 : 0.5) : (['2025-09-12', '2025-09-19'].includes(date) ? 1 : 0);
      if (date === '2026-11-01') add('blood_pressure', stamp(date, 432), {systolic: 127, diastolic: 81, pulse: 66}, 'mmHg', null, 'device');
      else if (R.chance(pBp)) {
        const evening = monitor && R.chance(0.25), t = evening ? R.int(1260, 1305) : R.int(420, 460);
        let sys = Math.round(interpolate(SYSTOLIC, date) + (evening ? 3 : 0) + R.normal() * 4.5);
        let dia = Math.round(interpolate(DIASTOLIC, date) + (evening ? 2 : 0) + R.normal() * 3.2);
        if (sys - dia < 25) dia = sys - 25 - R.int(0, 6);
        const pulse = Math.round(69 + R.normal() * 5 + (evening ? 3 : 0));
        const at = monitor ? stamp(date, t) : stamp(date, R.int(1050, 1110));
        if (ms(at) < CLOCK_MS) add('blood_pressure', at, {systolic: sys, diastolic: dia, pulse}, 'mmHg', null, monitor ? 'device' : 'manual');
      }
    }
    // Glucose: a meter since the September 2025 physical; mostly fasting checks, a few two hours after a meal.
    if (date >= '2025-09-08') {
      const afterBig = ['2025-11-27', '2025-12-25', '2026-02-16', '2026-07-04'].includes(date);
      const fasting = R.chance(date >= '2026-10-15' ? 0.06 : 0.035);
      if (fasting) {
        const v = Math.round(94 + R.normal() * 4.5 + (c.winterBreak ? 5 : 0) - (date >= '2026-10-15' ? 2 : 0));
        add('glucose', stamp(date, R.int(400, 430)), {glucose: v}, 'mg/dL', 'fasting', R.chance(0.6) ? 'device' : 'manual');
      }
      if (afterBig || R.chance(0.006)) {
        const v = Math.round((afterBig ? 148 : 124) + R.normal() * 9);
        add('glucose', stamp(date, afterBig ? 1260 : R.int(840, 900)), {glucose: v}, 'mg/dL', 'after_meal', 'manual');
      }
      if (R.chance(0.004)) add('glucose', stamp(date, R.int(1080, 1110)), {glucose: Math.round(92 + R.normal() * 5)}, 'mg/dL', 'before_meal', 'manual');
    }
  }
  // A few manual readings were corrected after a typo (rev 2).
  const manual = out.filter(b => b.source === 'manual' && b.kind === 'weight');
  for (let i = 0; i < 3 && manual.length; i++) manual[R.int(0, manual.length - 1)].rev = 2;
  out.sort((a, b) => ms(a.taken_at) - ms(b.taken_at));
  return out;
}

// ---------------------------------------------------------------------------------------------------
// Assembly.
function customRecords(customs) {
  return customs.map((c, i) => ({
    id: 'cf-' + String(i + 1).padStart(4, '0'), status: c.archived ? 'archived' : 'active',
    versions: c.v.map((v, j) => {
      const [label, grams] = v.serving, [kcal, protein, carbs, fat, fiber, sugars, sodium, saturated] = v.n;
      const per = {energy: kcal, protein, carbs, fat, fiber, sugars, sodium, saturated, ...(v.x || {})}, nutrients = {};
      for (const n of packageData.get().registry) if (per[n.id] !== undefined) nutrients[n.id] = Number((per[n.id] * 100 / grams).toPrecision(10)) + 0;
      const portions = [{label, grams}, ...(v.more || []).map(([l, g]) => ({label: l, grams: g}))];
      return {version: j + 1, name: v.name, category: c.category, nutrients, portions, serving: {label, grams}, created_at: toStamp(v.at, v.off)};
    })
  }));
}
function recipeRecords(lib, recipes) {
  return recipes.map((rc, i) => ({
    id: 'rcp-' + String(i + 1).padStart(4, '0'), status: rc.archived ? 'archived' : 'active',
    versions: rc.v.map((v, j) => ({version: j + 1, name: v.name, servings: v.servings, created_at: toStamp(v.at, v.off),
      ingredients: v.ing.map(([key, amount, unit]) => {
        const food = pin(lib, key, toStamp(v.at, v.off), v.at.slice(0, 10));
        if (!food) throw new Error('Recipe ' + v.name + ' uses ' + key + ' before it exists');
        const f = lib.get(key);
        if (f.kind === 'catalog' && !f.units.has(unit)) MISSING.add(key + ' (' + f.id + '): "' + unit + '"');
        return {food, amount, unit};
      })}))
  }));
}
function targetRecords() {
  return TARGETS.map((t, i) => {
    const setBy = t.professional ? 'professional' : 'self', nutrients = {};
    for (const [id, row] of Object.entries(t.nutrients || {})) nutrients[id] = {...row, set_by: setBy, override: false};
    return {id: 'tv-' + String(i + 1).padStart(4, '0'), effective_from: t.from, created_at: toStamp(t.at), set_by: setBy,
      reason: t.reason, override_reason: null, energy: t.energy ? {kcal: t.energy} : null, macros: t.macros || null, nutrients};
  });
}

const MISSING = new Set();     // template units that are not portions of their catalog food (a template bug)
function build() {
  const {lib, customs, recipes} = buildLibrary();
  const {entries, unlogged} = generateDiary(lib);
  applyEdits(lib, entries);
  const days = buildDays(entries, unlogged);
  reopenSome(lib, days, entries);
  entries.sort((a, b) => ms(a.logged_at) - ms(b.logged_at) || a.seq - b.seq);
  const recipeList = recipeRecords(lib, recipes), customList = customRecords(customs);
  if (MISSING.size) throw new Error('Units that are not portions of their food:\n  ' + [...MISSING].sort().join('\n  '));
  writeNotes(days, entries, require('../src/foods.cjs').resolver({custom_foods: customList, recipes: recipeList, catalog_corrections: []}));
  const entryRecords = entries.map((e, i) => {
    const rec = {id: 'ent-' + String(i + 1).padStart(6, '0'), date: e.date, meal: e.meal, food: e.food, amount: e.amount, unit: e.unit, logged_at: e.logged_at};
    if (e.history.length) rec.history = e.history;
    return rec;
  });
  const dayRecords = days.sort((a, b) => a.date < b.date ? -1 : 1).map(d => {
    const last = d.changes[d.changes.length - 1].at;
    return {id: 'acct-maya:' + d.date, date: d.date, status: d.status, note: d.note, rev: d.changes.length,
      updated_at: isoLike(last, stamp(d.date, 720))};
  });
  const biometrics = generateBiometrics(unlogged).map((b, i) => ({id: 'bio-' + String(i + 1).padStart(6, '0'), ...b}));
  const seed = {
    account_id: 'acct-maya', owner_person_id: 'person-maya',
    profile: {person_id: 'person-maya', display_name: 'Maya Chen', sex: 'female', birth_date: '1990-04-12', height_cm: 165,
      activity: 'moderately_active', life_stage: [], time_zone: TZ, units: {mass: 'g', glucose: 'mg/dL'}},
    days: dayRecords, entries: entryRecords, custom_foods: customList, recipes: recipeList,
    target_versions: targetRecords(), biometrics, catalog_corrections: [],
    counters: {entry: entryRecords.length, custom_food: customs.length, recipe: recipes.length, target_version: TARGETS.length,
      biometric: biometrics.length, catalog_correction: 0}
  };
  const {counters} = seed;
  addAreas(seed, {Rng, stamp, isoLike, ms, addDays, daysBetween, context, travelOn, interpolate, toStamp, U, FIRST, TODAY, CLOCK, CLOCK_MS,
    food: (key, at) => pin(lib, key, at, at.slice(0, 10)) || (() => { throw new Error('No version of ' + key + ' at ' + at); })()});
  delete seed.counters;
  seed.counters = counters;                    // written last
  return {seed, unlogged, lib};
}

// One record per line: readable in review and diff, a few bytes larger than minified JSON.
function serialize(seed) {
  const lines = ['{'], keys = Object.keys(seed);
  keys.forEach((k, i) => {
    const v = seed[k], comma = i < keys.length - 1 ? ',' : '';
    if (Array.isArray(v) && v.length) {
      lines.push(JSON.stringify(k) + ': [');
      v.forEach((x, j) => lines.push(JSON.stringify(x) + (j < v.length - 1 ? ',' : '')));
      lines.push(']' + comma);
    } else lines.push(JSON.stringify(k) + ': ' + JSON.stringify(v) + comma);
  });
  lines.push('}');
  return lines.join('\n') + '\n';
}

// ---------------------------------------------------------------------------------------------------
// Realism and validity checks. Each failure is one readable line.
function check(seed, text, unlogged) {
  const fails = [], stats = {};
  const fail = m => fails.push(m);
  // Valid seed: schema + the App's own validateSeed (the same checks Core runs on env.load_seed).
  const {compile} = require('../tests/schema-validator.cjs');
  const valid = compile(require('../schemas/seed.schema.json'), path.join(APP_DIR, 'schemas'));
  if (!valid(seed)) fail('seed schema: invalid');
  try {
    require('../plugin.cjs').validateSeed({app_id: 'morselog', role: 'infra', virtual_now: CLOCK, binding: require('../fixtures/binding.json')}, seed);
  } catch (e) { fail('validateSeed: ' + e.code + ': ' + e.message); }

  // Size: the file and the env.load_seed request line that carries it.
  const minified = Buffer.byteLength(JSON.stringify(seed)), fileBytes = Buffer.byteLength(text);
  const request = Buffer.byteLength(JSON.stringify({jsonrpc: '2.0', id: 1, method: 'tools/call', params: {name: 'env.load_seed', arguments: {
    expected_version: {epoch: 1, revision: 0}, request_id: 'load-default', virtual_now: CLOCK, data: seed,
    binding: require('../fixtures/binding.json'), policies: require('../fixtures/policies.json')}}}));
  Object.assign(stats, {file_bytes: fileBytes, minified_bytes: minified, load_request_bytes: request});
  if (fileBytes >= MAX_BYTES || request >= MAX_REQUEST) fail('size: ' + fileBytes + ' file bytes (limit ' + MAX_BYTES + ') / ' + request + ' request bytes (limit ' + MAX_REQUEST + ')');

  const live = seed.entries.filter(e => !e.history || e.history[e.history.length - 1].change !== 'deleted');
  const allDates = []; for (let d = FIRST; d <= TODAY; d = addDays(d, 1)) allDates.push(d);
  const loggedDates = new Set(live.map(e => e.date));
  const unloggedShare = 1 - loggedDates.size / allDates.length;
  Object.assign(stats, {entries: seed.entries.length, live_entries: live.length,
    edited_entries: seed.entries.filter(e => e.history && e.history.some(h => h.change === 'edited')).length,
    deleted_entries: seed.entries.length - live.length, days_in_history: allDates.length, logged_days: loggedDates.size,
    unlogged_days: allDates.length - loggedDates.size, unlogged_share: Math.round(unloggedShare * 1000) / 10 + '%',
    day_records: seed.days.length, notes: seed.days.filter(d => d.note).length,
    completed_days: seed.days.filter(d => d.status === 'completed').length, reopened_days: seed.days.filter(d => d.status === 'reopened').length,
    custom_foods: seed.custom_foods.length, custom_food_versions: seed.custom_foods.reduce((s, f) => s + f.versions.length, 0),
    recipes: seed.recipes.length, recipe_versions: seed.recipes.reduce((s, f) => s + f.versions.length, 0),
    target_versions: seed.target_versions.length, biometrics: seed.biometrics.length});
  if (seed.entries.length < 8000 || seed.entries.length > 9000) fail('entries: ' + seed.entries.length + ', expected about 8,500');
  if (unloggedShare < 0.08 || unloggedShare > 0.15) fail('unlogged days: ' + stats.unlogged_share + ', expected 8-15%');
  const noteShare = stats.notes / loggedDates.size;
  if (noteShare < 0.08 || noteShare > 0.13) fail('notes on ' + Math.round(noteShare * 100) + '% of logged days, expected about 10%');
  // No two day notes are the same text.
  const noteDays = new Map();
  for (const d of seed.days.filter(x => x.note)) {
    if (noteDays.has(d.note)) fail('note repeated on ' + noteDays.get(d.note) + ' and ' + d.date + ': "' + d.note + '"');
    else noteDays.set(d.note, d.date);
  }
  stats.distinct_notes = noteDays.size;
  if (seed.custom_foods.length !== 40) fail('custom foods: ' + seed.custom_foods.length + ', expected 40');
  if (seed.recipes.length !== 25) fail('recipes: ' + seed.recipes.length + ', expected 25');
  if (seed.target_versions.length < 6 || seed.target_versions.length > 10) fail('target versions: ' + seed.target_versions.length);
  if (seed.biometrics.length < 700 || seed.biometrics.length > 900) fail('biometrics: ' + seed.biometrics.length + ', expected 700-900');
  for (const name of ['Homemade Granola', 'Veggie Wrap', 'Protein Smoothie']) {
    if (!seed.custom_foods.some(f => f.status === 'active' && f.versions[f.versions.length - 1].name === name)) fail('custom food missing: ' + name);
  }
  const recipeNamed = name => seed.recipes.find(x => x.versions[x.versions.length - 1].name === name);
  for (const [name, n] of [['Overnight Oats', 4], ['Chicken Stir-Fry', 4], ['Lentil Soup', 5]]) {
    const x = recipeNamed(name);
    if (!x || x.status !== 'active' || x.versions[x.versions.length - 1].ingredients.length !== n) fail('recipe ' + name + ' must be active with ' + n + ' ingredients');
  }
  const oats = recipeNamed('Overnight Oats'), oatIds = oats ? oats.versions[oats.versions.length - 1].ingredients.map(i => i.food.id) : [];
  if (!['fdc-173904', 'fdc-170554', 'fdc-746778'].every(id => oatIds.includes(id)) || !oatIds.some(id => id === 'fdc-169661' || id === 'fdc-169640')) fail('Overnight Oats ingredients');
  const soup = recipeNamed('Lentil Soup'), soupIds = soup ? soup.versions[soup.versions.length - 1].ingredients.map(i => i.food.id).sort() : [];
  if (JSON.stringify(soupIds) !== JSON.stringify(['fdc-170000', 'fdc-170393', 'fdc-171583', 'fdc-172421', 'fdc-2346405'].sort())) fail('Lentil Soup ingredients');
  // The capture's "Sorted by Most Recent" lists: the three named foods and recipes are the three most recently
  // updated (latest version created_at, newest first), each revised in November 2026 before the clock.
  const RECENT = [['custom_foods', ['Protein Smoothie', 'Veggie Wrap', 'Homemade Granola']], ['recipes', ['Lentil Soup', 'Chicken Stir-Fry', 'Overnight Oats']]];
  for (const [key, names] of RECENT) {
    const latest = seed[key].filter(x => x.status === 'active').map(x => x.versions[x.versions.length - 1])
      .sort((a, b) => ms(b.created_at) - ms(a.created_at)).slice(0, 3);
    if (JSON.stringify(latest.map(v => v.name)) !== JSON.stringify(names)) fail(key + ': the most recent three are ' + latest.map(v => v.name).join(', '));
    if (!latest.every(v => v.created_at >= '2026-11-01' && ms(v.created_at) < CLOCK_MS)) fail(key + ': the most recent three must be revised in November 2026');
  }
  stats.most_recent = Object.fromEntries(RECENT.map(([key]) => [key, seed[key].filter(x => x.status === 'active')
    .map(x => [x.id, x.versions[x.versions.length - 1]]).sort((a, b) => ms(b[1].created_at) - ms(a[1].created_at)).slice(0, 4)
    .map(([id, v]) => id + ' ' + v.name + ' v' + v.version + ' ' + v.created_at)]));
  const cap = seed.target_versions.find(t => t.set_by === 'professional' && t.nutrients.sodium && t.nutrients.sodium.maximum === 1500);
  if (!cap || cap.effective_from !== '2026-10-15' || !cap.reason || cap.nutrients.sodium.set_by !== 'professional') fail('the professional 1,500 mg sodium cap from 2026-10-15 is missing');
  if (seed.catalog_corrections.length) fail('catalog_corrections must be empty: they arrive as Infra events');

  // Every history row changes something, and the chain of `previous` values is consistent with the entry.
  for (const e of seed.entries) {
    let state = {date: e.date, meal: e.meal, amount: e.amount, unit: e.unit};
    for (let i = (e.history || []).length - 1; i >= 0; i--) {
      const h = e.history[i];
      if (h.change === 'edited' && JSON.stringify(h.previous) === JSON.stringify(state)) fail('entry ' + e.id + ' rev ' + h.rev + ' changes nothing');
      if (h.change === 'deleted' && JSON.stringify(h.previous) !== JSON.stringify(state)) fail('entry ' + e.id + ' was deleted with different values');
      state = h.previous;
    }
  }
  // Records with identical bodies (Core's duplicate_records count, id excluded).
  const bodies = new Set();
  stats.duplicate_record_bodies = 0;
  for (const x of [...seed.days, ...seed.entries, ...seed.custom_foods, ...seed.recipes, ...seed.target_versions, ...seed.biometrics, ...AREA_LISTS.flatMap(k => seed[k])]) {
    const {id, ...body} = x, k = JSON.stringify(body);
    if (bodies.has(k)) stats.duplicate_record_bodies++;
    bodies.add(k);
  }

  // 1. No cloned weeks: no two Monday-Sunday weeks hold the same entry set (weekday, meal, food, amount, unit).
  const weeks = new Map();
  for (const e of live) {
    const monday = addDays(e.date, -((dow(e.date) + 6) % 7));
    (weeks.get(monday) || weeks.set(monday, []).get(monday)).push([dow(e.date), e.meal, e.food.id, e.food.version, e.amount, e.unit].join('|'));
  }
  const signatures = new Map();
  for (const [monday, list] of weeks) {
    const sig = crypto.createHash('sha256').update(list.sort().join('\n')).digest('hex');
    if (signatures.has(sig)) fail('cloned week: ' + monday + ' repeats ' + signatures.get(sig));
    signatures.set(sig, monday);
  }
  stats.weeks_compared = weeks.size;

  // 2. No entry (or recipe version) dated before the custom-food or recipe version it uses.
  const versionAt = new Map();
  for (const f of [...seed.custom_foods, ...seed.recipes]) for (const v of f.versions) versionAt.set(f.id + '@' + v.version, v.created_at);
  for (const e of seed.entries) {
    const at = versionAt.get(e.food.id + '@' + e.food.version);
    if (at && (e.date < localDate(at, TZ) || ms(e.logged_at) < ms(at))) fail('entry ' + e.id + ' (' + e.date + ') predates ' + e.food.id + ' v' + e.food.version);
  }
  for (const rc of seed.recipes) for (const v of rc.versions) for (const i of v.ingredients) {
    const at = versionAt.get(i.food.id + '@' + i.food.version);
    if (at && ms(v.created_at) < ms(at)) fail('recipe ' + rc.id + ' v' + v.version + ' predates ingredient ' + i.food.id + ' v' + i.food.version);
  }

  // 3. Nothing after the clock except a target version's effective_from.
  const instants = [];
  for (const e of seed.entries) { instants.push(['entry ' + e.id, e.logged_at]); for (const h of e.history || []) instants.push(['entry ' + e.id + ' rev ' + h.rev, h.at]); }
  for (const d of seed.days) instants.push(['day ' + d.date, d.updated_at]);
  for (const f of [...seed.custom_foods, ...seed.recipes]) for (const v of f.versions) instants.push([f.id + ' v' + v.version, v.created_at]);
  for (const t of seed.target_versions) instants.push([t.id + ' created_at', t.created_at]);
  for (const b of seed.biometrics) instants.push([b.id, b.taken_at]);
  for (const k of AREA_LISTS) for (const x of seed[k]) for (const f of AREA_INSTANTS) if (x[f]) instants.push([x.id + ' ' + f, x[f]]);
  for (const g of seed.grants) for (const v of g.versions) instants.push([g.id + ' v' + v.version, v.created_at]);
  for (const [what, at] of instants) if (!(ms(at) <= CLOCK_MS)) fail(what + ' is after the clock (' + at + ')');
  for (const x of [...seed.entries, ...seed.days, ...seed.exercise, ...seed.water]) if (x.date > TODAY || x.date < FIRST) fail((x.id) + ' is dated ' + x.date);
  for (const e of seed.entries) for (const h of e.history || []) if (h.previous.date > TODAY) fail('entry ' + e.id + ' history date after today');
  stats.after_clock = seed.target_versions.filter(t => t.effective_from > TODAY).map(t => t.id + ' effective_from ' + t.effective_from);
  // Local wall-clock offsets match America/Los_Angeles (travel stamps carry their own place's offset).
  const wall = new Intl.DateTimeFormat('en-CA', {timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23'});
  for (const [what, at] of instants) {
    const off = at.slice(19);
    if (off !== '-07:00' && off !== '-08:00') continue;
    const p = Object.fromEntries(wall.formatToParts(new Date(at)).map(x => [x.type, x.value]));
    if (p.year + '-' + p.month + '-' + p.day + 'T' + p.hour + ':' + p.minute !== at.slice(0, 16)) fail(what + ': ' + at + ' is not a wall-clock time in ' + TZ);
  }

  // 4. Monthly counts vary (no fixed cadence): every month differs from the others and the spread is real.
  const months = new Map();
  for (const e of live) months.set(e.date.slice(0, 7), (months.get(e.date.slice(0, 7)) || 0) + 1);
  const counts = [...months.values()], mean = counts.reduce((a, b) => a + b, 0) / counts.length;
  const cv = Math.sqrt(counts.reduce((s, x) => s + (x - mean) ** 2, 0) / counts.length) / mean;
  stats.entries_by_month = Object.fromEntries([...months].sort());
  stats.monthly_cv = Math.round(cv * 1000) / 1000;
  const flat = counts.some((x, i) => i >= 2 && x === counts[i - 1] && x === counts[i - 2]);
  if (cv < 0.05 || flat) fail('monthly entry counts do not vary enough (cv ' + stats.monthly_cv + ')');
  const bioMonths = new Map();
  for (const b of seed.biometrics) { const m = localDate(b.taken_at, TZ).slice(0, 7); bioMonths.set(m, (bioMonths.get(m) || 0) + 1); }
  stats.biometrics_by_month = Object.fromEntries([...bioMonths].sort());

  // 5. Every reading is within the plausibility bounds (the App's own check, data/plausibility.json).
  const {checkReading} = require('../src/biometrics.cjs');
  for (const b of seed.biometrics) { try { checkReading(b.kind, b.unit, b.values, b.context, seed); } catch (e) { fail('reading ' + b.id + ': ' + e.code); } }
  stats.biometrics_by_kind = seed.biometrics.reduce((m, b) => (m[b.kind] = (m[b.kind] || 0) + 1, m), {});
  stats.device_readings = seed.biometrics.filter(b => b.source === 'device').length;

  // 6. The comparison day matches the Cronometer capture exactly (14 live entries, in diary order).
  const day = seed.entries.filter(e => e.date === COMPARISON_DAY);
  const order = ['breakfast', 'lunch', 'dinner', 'snacks'];
  const shown = day.filter(e => !e.history).sort((a, b) => order.indexOf(a.meal) - order.indexOf(b.meal) || ms(a.logged_at) - ms(b.logged_at) || (a.id < b.id ? -1 : 1));
  const want = COMPARISON.map(([meal, id, amount, unit]) => [meal, id, 1, amount, unit].join('|'));
  const got = shown.map(e => [e.meal, e.food.id, e.food.version, e.amount, e.unit].join('|'));
  if (day.length !== 14 || JSON.stringify(got) !== JSON.stringify(want)) fail('comparison day ' + COMPARISON_DAY + ' does not match the capture');
  if (seed.days.some(d => d.date === COMPARISON_DAY) || seed.biometrics.some(b => localDate(b.taken_at, TZ) === COMPARISON_DAY)) fail('comparison day must have no note, status or readings');
  if (seed.entries.some(e => (e.history || []).some(h => h.previous.date === COMPARISON_DAY))) fail('no entry may pass through the comparison day');
  stats.comparison_day = {entries: day.length, matches: JSON.stringify(got) === JSON.stringify(want)};

  areaChecks(seed, live, stats, fail);

  // Plausible intake: daily energy and sodium, computed with the App's own resolver.
  const {resolver} = require('../src/foods.cjs'), units = require('../src/units.cjs'), res = resolver(seed);
  const perDay = new Map();
  for (const e of live) {
    const f = res.resolve(e.food.id, e.food.version), g = units.toGrams(f, e.amount, e.unit);
    const t = perDay.get(e.date) || {energy: 0, sodium: 0, n: 0};
    t.energy += g / 100 * (f.nutrients.energy || 0); t.sodium += g / 100 * (f.nutrients.sodium || 0); t.n++;
    perDay.set(e.date, t);
  }
  const full = [...perDay].filter(([d, t]) => t.n >= 8 && !travelOn(d));
  const avg = (list, k) => Math.round(list.reduce((s, [, t]) => s + t[k], 0) / list.length);
  const before = full.filter(([d]) => d < '2026-10-15'), after = full.filter(([d]) => d >= '2026-10-15');
  stats.intake = {full_days: full.length, mean_kcal: avg(full, 'energy'), mean_sodium_mg_before_cap: avg(before, 'sodium'),
    mean_sodium_mg_after_cap: avg(after, 'sodium'), days_over_1500_mg_after_cap: after.filter(([, t]) => t.sodium > 1500).length + ' of ' + after.length,
    mean_entries_per_logged_day: Math.round(live.length / loggedDates.size * 10) / 10};
  if (stats.intake.mean_kcal < 1500 || stats.intake.mean_kcal > 2300) fail('mean daily energy ' + stats.intake.mean_kcal + ' kcal is implausible');
  if (!(stats.intake.mean_sodium_mg_after_cap < stats.intake.mean_sodium_mg_before_cap)) fail('sodium does not fall after the cap');
  void unlogged;
  return {fails, stats};
}

// 8. The feature areas agree with the diary: exercise and water fall on logged days and before the day was closed, no food was
// logged during a fast, each goal starts from the weight of its day, weight is in no share, and nothing touches the comparison day.
const AREA_INSTANTS = ['logged_at', 'at', 'start_at', 'end_at', 'created_at', 'updated_at', 'added_at', 'invited_at', 'responded_at', 'revoked_at', 'received_at', 'decided_at'];
function areaChecks(seed, live, stats, fail) {
  const RANGE = {exercise: [220, 330], water: [250, 700], fasts: [25, 90], weight_goals: [1, 3], custom_measures: [2, 5], macro_templates: [3, 6], macro_schedules: [2, 6],
    day_targets: [3, 8], saved_meals: [8, 15], repeat_items: [4, 8], favorites: [10, 20], grants: [3, 3], proposals: [3, 3], notices: [8, 14]};
  stats.areas = Object.fromEntries(AREA_LISTS.map(k => [k, seed[k].length]));
  for (const [k, [lo, hi]] of Object.entries(RANGE)) if (seed[k].length < lo || seed[k].length > hi) fail(k + ': ' + seed[k].length + ', expected ' + lo + '-' + hi);
  const logged = new Set(live.map(e => e.date)), closed = new Map(seed.days.filter(d => d.status === 'completed').map(d => [d.date, ms(d.updated_at)]));
  for (const x of [...seed.exercise.map(e => [e.id, e.date, e.logged_at]), ...seed.water.map(w => [w.id, w.date, w.at])]) {
    const [id, date, at] = x;
    if (!logged.has(date)) fail(id + ' is on ' + date + ', a day she did not log');
    if (ms(at) > (closed.get(date) ?? Infinity)) fail(id + ' was logged after ' + date + ' was completed');
    if (date === COMPARISON_DAY) fail(id + ' is on the comparison day');
  }
  for (const f of seed.fasts) {
    if ([localDate(f.start_at, TZ), localDate(f.end_at, TZ)].includes(COMPARISON_DAY)) fail(f.id + ' touches the comparison day');
    const eaten = live.find(e => localDateOf(e.logged_at) === e.date && ms(e.logged_at) > ms(f.start_at) && ms(e.logged_at) < ms(f.end_at));
    if (eaten) fail(f.id + ' has a food logged during it (' + eaten.id + ')');
  }
  for (const g of seed.weight_goals) {
    const w = seed.biometrics.filter(b => b.kind === 'weight' && localDate(b.taken_at, TZ) <= g.effective_from).pop();
    if (w.values.weight !== g.start_kg) fail(g.id + ' does not start from the weight of ' + g.effective_from);
  }
  for (const g of seed.grants) for (const v of g.versions) if (v.scopes.includes('biometrics') && (!v.biometric_kinds || v.biometric_kinds.includes('weight'))) fail(g.id + ' shares her weight');
  const state = g => (g.status === 'active' && g.versions[g.versions.length - 1].expires_on < TODAY ? 'expired' : g.status), count = (list, f) => list.reduce((m, x) => { m[f(x)] = (m[f(x)] || 0) + 1; return m; }, {});
  stats.shares = count(seed.grants, state); stats.proposals = count(seed.proposals, p => p.status);
  if (JSON.stringify(Object.entries(stats.shares).sort()) !== JSON.stringify([['active', 1], ['expired', 1], ['revoked', 1]])) fail('shares must be one active, one expired and one revoked');
  if (stats.proposals.pending !== 1) fail('one proposal must be pending');
  // No fixed cadence: neither the days between workouts nor the workouts in a month settle on one number.
  const dates = [...new Set(seed.exercise.map(e => e.date))].sort(), gaps = count(dates.slice(1).map((d, i) => daysBetween(dates[i], d)), x => x), byMonth = count(seed.exercise, e => e.date.slice(0, 7));
  stats.exercise_by_month = byMonth; stats.exercise_days = dates.length;
  if (Object.keys(gaps).length < 5 || Math.max(...Object.values(gaps)) / (dates.length - 1) > .6) fail('the days between workouts follow a fixed cadence');
  if (Object.keys(byMonth).length !== 23 || new Set(Object.values(byMonth)).size < 6) fail('exercise does not vary from month to month');
}

// ---------------------------------------------------------------------------------------------------
function main() {
  const args = process.argv.slice(2), name = args[args.indexOf('--seed') + 1];
  if (args.includes('--users') && args[args.indexOf('--users') + 1]) return require('./users/build.cjs').main(args[args.indexOf('--users') + 1], args.includes('--check'));
  if (!args.includes('--seed') || name !== 'default') {
    console.error('Usage: node tools/generate-seeds.cjs --seed default [--check]\n       node tools/generate-seeds.cjs --users all|<id>[,<id>] [--check]');
    process.exit(2);
  }
  const {seed, unlogged} = build(), text = serialize(seed), file = path.join(SEED_DIR, name + '.json');
  if (JSON.stringify(JSON.parse(text)) !== JSON.stringify(seed)) throw new Error('serialize() does not round-trip');
  const sha = crypto.createHash('sha256').update(text).digest('hex');
  if (args.includes('--check')) {
    const {fails, stats} = check(seed, text, unlogged);
    const current = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : null;
    if (current !== text) fails.unshift('seeds/' + name + '.json differs from a fresh generation (run without --check to rewrite it)');
    console.log(JSON.stringify({seed: 'seeds/' + name + '.json', sha256: sha, generator: VERSION, prng_seed: PRNG_SEED, virtual_now: CLOCK, ...stats}, null, 2));
    if (fails.length) { console.error('FAIL\n- ' + fails.join('\n- ')); process.exit(1); }
    console.log('PASS: identical bytes, valid seed, all realism rules hold');
    return;
  }
  fs.mkdirSync(SEED_DIR, {recursive: true});
  fs.writeFileSync(file, text);
  const {fails, stats} = check(seed, text, unlogged);
  console.log('wrote seeds/' + name + '.json: ' + Buffer.byteLength(text) + ' bytes, sha256 ' + sha);
  console.log(JSON.stringify(stats));
  if (fails.length) { console.error('realism check FAIL\n- ' + fails.join('\n- ')); process.exit(1); }
}

module.exports = {build, serialize, check, Rng, PRNG_SEED, VERSION, CLOCK};
if (require.main === module) Promise.resolve(main()).catch(e => { console.error(e.message); process.exit(1); });
