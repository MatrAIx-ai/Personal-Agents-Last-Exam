#!/usr/bin/env node
'use strict';
// Writes the package's own vector drawings (scripts/gui-images/sources/*.svg, CC0, drawn for Northlake) that make-images.cjs
// renders to the PNG files the pages show: the wordmark, the navigation and action icons, the coloured tiles, the empty-state pictures, one portrait per provider (shape and colours derived from the provider ID,
// so no two providers share a picture) and the insurance card art. No generative model and no third-party source.
//   node apps/northlake-portal/scripts/gui-images/draw-sources.cjs
const fs = require('node:fs'), path = require('node:path');
const out = path.join(__dirname, 'sources');
fs.mkdirSync(out, {recursive:true});
const BLUE = '#1b67b0', LIGHT = '#8fb8e0', INK = '#3e3e52', GREY = '#9aa4b2', GREEN = '#2e9e4f', RED = '#d64545', AMBER = '#f0a300';
const svg = (w, h, body) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${body}</svg>`;
const write = (name, text) => fs.writeFileSync(path.join(out, name + '.svg'), text + '\n');
const stroke = (d, c = BLUE, w = 3) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const fill = (d, c) => `<path d="${d}" fill="${c}"/>`;
const circle = (cx, cy, r, c, extra = '') => `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${c}" ${extra}/>`;
const rect = (x, y, w, h, c, r = 0, extra = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${c}" ${extra}/>`;

// ---- wordmark and favicon ----
write('logo', svg(264, 64, rect(4, 10, 44, 44, '#fff', 8) + fill('M26 18 L40 30 L36 30 L36 46 L16 46 L16 30 L12 30 Z', BLUE) + rect(23, 36, 6, 10, '#fff') +
  `<text x="58" y="36" font-family="Helvetica, Arial, sans-serif" font-size="26" font-weight="700" fill="#fff">Northlake</text><text x="58" y="54" font-family="Helvetica, Arial, sans-serif" font-size="13" fill="#dbe9f7" letter-spacing="1">HEALTH</text>`));
write('favicon', svg(32, 32, rect(0, 0, 32, 32, BLUE, 6) + fill('M16 7 L27 16 L24 16 L24 26 L8 26 L8 16 L5 16 Z', '#fff') + rect(14, 19, 4, 7, BLUE)));

// ---- icons (line icons, blue, 48 px) ----
const ICON = {
  home:(c) => stroke('M8 24 L24 10 L40 24 M12 21 V38 H21 V29 H27 V38 H36 V21', c),
  menu:(c) => stroke('M10 14 H38 M10 24 H38 M10 34 H38', c, 4),
  schedule:(c) => stroke('M9 13 H39 V40 H9 Z M9 20 H39 M16 9 V16 M32 9 V16', c) + stroke('M28 30 H36 M32 26 V34', c),
  calendar:(c) => stroke('M9 13 H39 V40 H9 Z M9 20 H39 M16 9 V16 M32 9 V16', c) + rect(15, 25, 5, 5, c) + rect(23, 25, 5, 5, c) + rect(31, 25, 5, 5, c),
  'calendar-alert':(c) => stroke('M9 13 H39 V40 H9 Z M9 20 H39 M16 9 V16 M32 9 V16', c) + stroke('M24 25 V32', RED, 4) + circle(24, 36, 2, RED),
  visits:(c) => stroke('M9 13 H39 V40 H9 Z M9 20 H39 M16 9 V16 M32 9 V16', c) + stroke('M18 30 L22 34 L30 26', c),
  inbox:(c) => stroke('M8 14 H40 V36 H8 Z M8 14 L24 27 L40 14', c),
  send:(c) => stroke('M8 24 L40 10 L32 40 L24 28 Z M24 28 L40 10', c),
  results:(c) => stroke('M19 8 H29 M21 8 V20 L11 36 A4 4 0 0 0 15 41 H33 A4 4 0 0 0 37 36 L27 20 V8', c) + fill('M16 32 H32 L35 37 A2 2 0 0 1 33 39 H15 A2 2 0 0 1 13 37 Z', LIGHT),
  flask:(c) => stroke('M19 8 H29 M21 8 V20 L11 36 A4 4 0 0 0 15 41 H33 A4 4 0 0 0 37 36 L27 20 V8', c) + fill('M16 32 H32 L35 37 A2 2 0 0 1 33 39 H15 A2 2 0 0 1 13 37 Z', LIGHT),
  meds:(c) => `<g transform="rotate(-35 24 24)">${rect(10, 17, 28, 14, 'none', 7, `stroke="${c}" stroke-width="3"`)}${rect(10, 17, 14, 14, c, 7)}</g>`,
  billing:(c) => stroke('M7 14 H41 V34 H7 Z M7 21 H41', c) + rect(12, 26, 10, 3, c),
  card:(c) => stroke('M7 14 H41 V34 H7 Z M7 21 H41', c) + rect(12, 26, 10, 3, c),
  money:(c) => rect(7, 14, 34, 20, GREEN, 3) + circle(24, 24, 6, '#fff') + rect(11, 18, 4, 12, '#9ad7ac') + rect(33, 18, 4, 12, '#9ad7ac'),
  provider:(c) => stroke('M20 20 A8 8 0 1 0 20 4 A8 8 0 1 0 20 20 M6 40 C6 31 13 27 20 27 C27 27 34 31 34 40', c) + stroke('M30 30 L42 42 M36 30 A6 6 0 1 0 36 29.9', c),
  search:(c) => stroke('M21 33 A12 12 0 1 0 21 9 A12 12 0 1 0 21 33 M30 30 L41 41', c),
  careteam:(c) => stroke('M17 20 A6 6 0 1 0 17 8 A6 6 0 1 0 17 20 M31 20 A6 6 0 1 0 31 8 A6 6 0 1 0 31 20 M5 38 C5 30 11 26 17 26 C20 26 22 27 24 28 C26 27 28 26 31 26 C37 26 43 30 43 38', c),
  group:(c) => circle(24, 24, 22, c) + fill('M17 22 A5 5 0 1 0 17 12 A5 5 0 1 0 17 22 M31 22 A5 5 0 1 0 31 12 A5 5 0 1 0 31 22 M8 36 C8 29 13 25 17 25 C20 25 22 26 24 27 C26 26 28 25 31 25 C35 25 40 29 40 36 Z', '#fff'),
  waitlist:(c) => stroke('M24 42 A18 18 0 1 0 24 6 A18 18 0 1 0 24 42 M24 14 V24 L31 29', c),
  clock:(c) => stroke('M24 42 A18 18 0 1 0 24 6 A18 18 0 1 0 24 42 M24 14 V24 L31 29', c),
  letters:(c) => stroke('M8 20 L24 8 L40 20 V40 H8 Z M8 20 L24 32 L40 20', c) + fill('M15 14 H33 V26 L24 32 L15 26 Z', '#fff') + stroke('M19 19 H29 M19 23 H29', c, 2),
  summary:(c) => stroke('M12 8 H36 V40 H12 Z M17 16 H31 M17 22 H31 M17 28 H26', c) + fill('M30 30 L33 33 L38 27', 'none') + stroke('M29 31 L32 34 L38 27', GREEN),
  documents:(c) => stroke('M12 8 H30 L36 14 V40 H12 Z M30 8 V14 H36 M17 22 H31 M17 28 H31 M17 34 H26', c),
  statement:(c) => stroke('M12 8 H30 L36 14 V40 H12 Z M30 8 V14 H36 M17 22 H31 M17 28 H31 M17 34 H26', c),
  details:(c) => stroke('M8 12 H40 V36 H8 Z M24 12 V36 M12 18 H20 M12 24 H20 M28 18 H36 M28 24 H36', c),
  payments:(c) => stroke('M7 14 H41 V34 H7 Z M7 21 H41', c) + rect(12, 26, 10, 3, c),
  insurance:(c) => stroke('M24 6 L40 12 V24 C40 34 32 40 24 43 C16 40 8 34 8 24 V12 Z', c) + stroke('M17 24 L22 29 L31 19', c),
  shield:(c) => fill('M24 6 L40 12 V24 C40 34 32 40 24 43 C16 40 8 34 8 24 V12 Z', GREEN) + stroke('M17 24 L22 29 L31 19', '#fff'),
  profile:(c) => stroke('M24 22 A8 8 0 1 0 24 6 A8 8 0 1 0 24 22 M8 42 C8 32 15 27 24 27 C33 27 40 32 40 42', c),
  idcard:(c) => stroke('M6 12 H42 V36 H6 Z', c) + circle(16, 22, 4, c) + stroke('M10 32 C10 28 13 27 16 27 C19 27 22 28 22 32 M27 19 H37 M27 25 H37 M27 31 H34', c),
  bell:(c) => fill('M24 6 C17 6 13 11 13 18 V26 L9 32 H39 L35 26 V18 C35 11 31 6 24 6 Z', AMBER) + fill('M19 35 A5 5 0 0 0 29 35 Z', AMBER),
  hospital:(c) => rect(6, 16, 36, 28, LIGHT, 2) + rect(17, 8, 14, 36, BLUE, 2) + rect(21, 14, 6, 6, RED) + rect(20, 32, 8, 12, '#fff') + rect(9, 22, 4, 4, '#fff') + rect(9, 30, 4, 4, '#fff') + rect(35, 22, 4, 4, '#fff') + rect(35, 30, 4, 4, '#fff'),
  bulb:(c) => stroke('M24 6 A12 12 0 0 0 16 27 C18 29 19 31 19 34 H29 C29 31 30 29 32 27 A12 12 0 0 0 24 6 Z M19 38 H29 M21 42 H27', AMBER),
  bookmark:(c) => stroke('M14 8 H34 V40 L24 32 L14 40 Z', c),
  folder:(c) => stroke('M6 12 H18 L22 16 H42 V38 H6 Z', c),
  archive:(c) => stroke('M6 10 H42 V18 H6 Z M9 18 V40 H39 V18 M19 26 H29', c),
  'visit-details':(c) => stroke('M12 8 H36 V40 H12 Z M17 16 H31 M17 22 H31 M17 28 H26', c),
  print:(c) => stroke('M14 18 V8 H34 V18 M10 18 H38 V32 H34 V40 H14 V32 H10 Z M14 32 H34', c),
  pin:(c) => stroke('M24 42 C24 42 36 30 36 19 A12 12 0 0 0 12 19 C12 30 24 42 24 42 Z', c) + circle(24, 19, 4, c),
  note:(c) => stroke('M10 8 H38 V32 H26 L18 40 V32 H10 Z M16 16 H32 M16 22 H28', c),
  phone:(c) => stroke('M12 8 H22 L26 18 L20 22 C22 28 26 32 32 34 L36 28 L46 32 V40 C46 42 44 44 42 44 C24 44 8 28 8 10 C8 9 9 8 12 8 Z', c),
  pt:(c) => stroke('M14 18 H34 M24 18 V34 M14 34 H34 M10 14 V22 M38 14 V22 M10 30 V38 M38 30 V38', c),
  clinic:(c) => stroke('M8 40 V18 L24 8 L40 18 V40 Z M20 40 V30 H28 V40', c) + rect(21, 18, 6, 2, c) + rect(23, 16, 2, 6, c),
  nurse:(c) => stroke('M24 22 A8 8 0 1 0 24 6 A8 8 0 1 0 24 22 M8 42 C8 32 15 27 24 27 C33 27 40 32 40 42', c) + rect(21, 30, 6, 2, RED) + rect(23, 28, 2, 6, RED),
  question:(c) => circle(24, 24, 20, BLUE) + `<text x="24" y="33" text-anchor="middle" font-family="Helvetica, Arial, sans-serif" font-size="26" font-weight="700" fill="#fff">?</text>`,
  request:(c) => stroke('M10 10 H38 V38 H10 Z M17 24 H31 M24 17 V31', c),
  leaf:(c) => fill('M8 40 C8 20 20 8 40 8 C40 28 28 40 8 40 Z', GREEN) + stroke('M10 38 L34 14', '#dff5e5', 2),
  edit:(c) => stroke('M10 38 L14 28 L34 8 L40 14 L20 34 Z M30 12 L36 18', c),
  trash:(c) => stroke('M10 14 H38 M18 14 V9 H30 V14 M14 14 L16 40 H32 L34 14 M21 20 V34 M27 20 V34', c),
  goal:(c) => stroke('M24 42 A18 18 0 1 0 24 6 A18 18 0 1 0 24 42 M24 34 A10 10 0 1 0 24 14 A10 10 0 1 0 24 34', c) + circle(24, 24, 3, c),
  issues:(c) => stroke('M14 10 H34 V42 H14 Z M20 8 H28 V13 H20 Z', c) + fill('M24 20 L27 23 C30 20 33 24 24 32 C15 24 18 20 21 23 Z', RED),
  share:(c) => stroke('M24 42 A18 18 0 1 0 24 6 A18 18 0 1 0 24 42 M6 24 H42 M24 6 C18 14 18 34 24 42 M24 6 C30 14 30 34 24 42', c),
  allergy:(c) => stroke('M24 42 A18 18 0 1 0 24 6 A18 18 0 1 0 24 42 M24 14 V26', c) + circle(24, 33, 2.5, c),
  immunization:(c) => stroke('M8 40 L18 30 M16 24 L24 32 M14 32 L34 12 L38 16 L18 36 Z M32 10 L38 16 M30 16 L34 20', c),
  link:(c) => stroke('M20 28 L28 20 M14 34 A6 6 0 0 1 14 26 L19 21 A6 6 0 0 1 27 29 M34 14 A6 6 0 0 1 34 22 L29 27 A6 6 0 0 1 21 19', c),
  'spec-physical-therapy':(c) => ICON.pt(c), 'spec-internal-medicine':(c) => stroke('M14 10 V20 A10 10 0 0 0 34 20 V10 M24 30 V36 A6 6 0 0 0 36 36 V32', c) + circle(36, 28, 3, c),
  'spec-dermatology':(c) => stroke('M10 30 C10 18 18 10 30 10 C38 10 42 16 40 24 C38 34 28 40 18 38 C12 37 10 34 10 30 Z', c) + circle(20, 24, 2, c) + circle(28, 20, 2, c) + circle(27, 30, 2, c),
  'spec-orthopedics':(c) => stroke('M14 10 C14 16 18 18 22 22 L26 26 C30 30 34 32 34 38 M34 10 C34 16 30 18 26 22 L22 26 C18 30 14 32 14 38', c),
  'spec-cardiology':(c) => fill('M24 40 C10 30 6 22 10 15 C13 10 20 10 24 16 C28 10 35 10 38 15 C42 22 38 30 24 40 Z', RED) + stroke('M12 26 H19 L22 20 L26 32 L29 24 H36', '#fff', 2.5)
};
for (const [name, draw] of Object.entries(ICON)) write('icon-' + name, svg(48, 48, draw(BLUE)));

// ---- coloured tiles: a rounded square in one of eight colours with the icon's glyph in white (144 px, shown at 28 to 100 px) ----
// Used where the product draws coloured icon tiles: Explore More on Home, the New-message options, the common searches,
// the scheduling options, the five billing tabs and the Health Summary card heads.
const PURPLE = '#7b4fc4', ORANGE = '#e8820c', TEAL = '#1a8f9c', PINK = '#d6457f', GOLD = '#d99a00';
const heart = c => stroke('M24 40 C10 30 6 22 10 15 C13 10 20 10 24 16 C28 10 35 10 38 15 C42 22 38 30 24 40 Z', c);
const GLYPH = {heart, 'spec-cardiology':c => heart(c) + stroke('M13 25 H19 L22 19 L26 31 L29 24 H35', c, 2.5), bulb:c => stroke('M24 6 A12 12 0 0 0 16 27 C18 29 19 31 19 34 H29 C29 31 30 29 32 27 A12 12 0 0 0 24 6 Z M19 38 H29 M21 42 H27', c),
  question:c => stroke('M24 42 A18 18 0 1 0 24 6 A18 18 0 1 0 24 42', c) + `<text x="24" y="32" text-anchor="middle" font-family="Helvetica, Arial, sans-serif" font-size="24" font-weight="700" fill="${c}">?</text>`,
  issues:c => stroke('M14 10 H34 V42 H14 Z M20 8 H28 V13 H20 Z', c) + fill('M24 20 L27 23 C30 20 33 24 24 32 C15 24 18 20 21 23 Z', c), flask:c => stroke('M19 8 H29 M21 8 V20 L11 36 A4 4 0 0 0 15 41 H33 A4 4 0 0 0 37 36 L27 20 V8 M15 31 H33', c)};
const TILE = {search:GOLD, statement:TEAL, heart:RED, clinic:RED, nurse:PINK, question:PURPLE, meds:RED, schedule:BLUE, careteam:PINK, pt:GREEN,
  'spec-physical-therapy':GREEN, 'spec-internal-medicine':BLUE, 'spec-dermatology':PURPLE, 'spec-orthopedics':ORANGE, 'spec-cardiology':RED,
  home:ORANGE, details:PURPLE, card:GREEN, idcard:BLUE, goal:GREEN, flask:PURPLE, issues:ORANGE, allergy:PINK, immunization:TEAL, bulb:GOLD, share:ORANGE, link:BLUE};
for (const [name, colour] of Object.entries(TILE)) write('tile-' + name, svg(144, 144, rect(0, 0, 144, 144, colour, 28) + `<g transform="translate(22 22) scale(2.0833)">${(GLYPH[name] || ICON[name])('#fff')}</g>`));

// ---- illustrations: empty states, insurance card ----
const empty = (name, inner) => write('empty-' + name, svg(120, 120, circle(60, 60, 58, '#eceff3') + inner));
empty('letters', fill('M30 50 L60 28 L90 50 V88 H30 Z', '#c3c9d2') + fill('M38 40 H82 V62 L60 76 L38 62 Z', '#f7f8fa') + stroke('M46 48 H74 M46 56 H74', '#c3c9d2', 3));
empty('goal', stroke('M60 100 A40 40 0 1 0 60 20 A40 40 0 1 0 60 100 M60 84 A24 24 0 1 0 60 36 A24 24 0 1 0 60 84', '#c3c9d2', 5) + circle(60, 60, 7, '#c3c9d2') + stroke('M60 60 L84 36 M80 30 L90 30 L90 40', '#9aa4b2', 4));
empty('meds', `<g transform="rotate(-35 60 60)">${rect(30, 46, 60, 28, '#f7f8fa', 14, `stroke="#c3c9d2" stroke-width="5"`)}${rect(30, 46, 30, 28, '#c3c9d2', 14)}</g>`);
empty('issues', rect(36, 28, 48, 68, '#f7f8fa', 4, `stroke="#c3c9d2" stroke-width="5"`) + rect(50, 22, 20, 12, '#c3c9d2', 3) + fill('M60 54 L66 60 C72 54 78 62 60 76 C42 62 48 54 54 60 Z', '#c3c9d2'));
empty('allergies', circle(60, 60, 34, '#f7f8fa', `stroke="#c3c9d2" stroke-width="5"`) + stroke('M60 40 V64', '#c3c9d2', 6) + circle(60, 76, 4, '#c3c9d2'));
empty('immunizations', stroke('M30 90 L46 74 M40 68 L52 80 M36 80 L78 38 L84 44 L42 86 Z M74 30 L90 46', '#c3c9d2', 5));
write('insurance-card', svg(200, 120, rect(0, 0, 200, 120, '#1b67b0', 10) + rect(0, 0, 200, 34, '#174f8a', 10) + rect(0, 20, 200, 14, '#174f8a') +
  `<text x="14" y="23" font-family="Helvetica, Arial, sans-serif" font-size="13" font-weight="700" fill="#fff">CASCADE HEALTH PLANS</text><text x="14" y="58" font-family="Helvetica, Arial, sans-serif" font-size="11" fill="#dbe9f7">PPO SILVER</text>` +
  rect(14, 66, 60, 10, '#dbe9f7', 2) + rect(14, 82, 90, 8, '#9fc3e8', 2) + rect(14, 96, 50, 8, '#9fc3e8', 2) + rect(150, 60, 36, 44, '#ffffff', 4) + rect(158, 70, 20, 4, '#9fc3e8') + rect(158, 80, 20, 4, '#9fc3e8') + rect(158, 90, 12, 4, '#9fc3e8')));

// ---- provider portraits: shape and colours from the provider ID ----
const seed = s => {let h = 2166136261; for (const ch of s) {h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0;} return h;};
const SKIN = ['#f1c9a5', '#e0ac7e', '#c68642', '#8d5524', '#f6d9c4', '#a66a3c'], HAIR = ['#2b2b2b', '#5a3a1e', '#8c6239', '#b5b5b5', '#1f1f3a', '#6b3f20'], TOP = ['#1b67b0', '#2e9e4f', '#6c4ab6', '#b23a48', '#2a8c8c', '#d07a1f', '#3a3f58'], BG = ['#dfe8f3', '#e6efe8', '#efe6f5', '#f5e6e8', '#e4f0f0', '#f6ecdf'];
function portrait(id) {
  const h = seed(id), pick = (arr, k) => arr[(h >>> (k * 4)) % arr.length];
  const skin = pick(SKIN, 0), hair = pick(HAIR, 1), top = pick(TOP, 2), bg = pick(BG, 3), style = (h >>> 16) % 5, glasses = ((h >>> 20) % 3) === 0, coat = ((h >>> 22) % 2) === 0;
  const hairShape = ['M34 44 C34 24 86 24 86 44 V52 H34 Z', 'M32 48 C30 22 90 22 88 48 V70 H82 V52 C76 40 44 40 38 52 V70 H32 Z', 'M36 46 C36 26 84 26 84 46 V48 H36 Z', 'M30 50 C30 20 90 20 90 50 C90 60 84 62 82 56 V50 H38 V56 C36 62 30 60 30 50 Z', 'M36 48 C40 22 80 22 84 48 V50 H36 Z'][style];
  return svg(120, 120, circle(60, 60, 60, bg) + fill('M20 120 C20 92 40 84 60 84 C80 84 100 92 100 120 Z', coat ? '#f4f6f8' : top) + (coat ? fill('M48 86 L60 104 L72 86 Z', top) : '') +
    rect(50, 66, 20, 22, skin, 6) + circle(60, 50, 22, skin) + fill(hairShape, hair) + circle(52, 52, 2.2, INK) + circle(68, 52, 2.2, INK) + stroke('M54 62 C57 65 63 65 66 62', '#8a4b3b', 2) +
    (glasses ? stroke('M44 52 H56 M64 52 H76 M56 52 L64 52', INK, 1.5) + circle(50, 52, 6, 'none', `stroke="${INK}" stroke-width="1.5"`) + circle(70, 52, 6, 'none', `stroke="${INK}" stroke-width="1.5"`) : ''));
}
// Every provider of every reset fixture gets a portrait (the default patient's directory plus each profile's own providers).
const providers = [...new Map(['minimal.json', 'profiles/diabetes.json', 'profiles/fracture.json'].flatMap(f => JSON.parse(fs.readFileSync(path.resolve(__dirname, '../../fixtures', f), 'utf8')).providers).map(p => [p.provider_id, p])).values()];
for (const p of providers) write('avatar-' + p.provider_id, portrait(p.provider_id));
write('avatar-staff', svg(120, 120, circle(60, 60, 60, '#d9dee6') + circle(60, 48, 20, '#f4f6f8') + fill('M22 118 C24 90 42 80 60 80 C78 80 96 90 98 118 Z', '#f4f6f8')));
console.log('wrote ' + fs.readdirSync(out).length + ' sources to ' + path.relative(process.cwd(), out));
