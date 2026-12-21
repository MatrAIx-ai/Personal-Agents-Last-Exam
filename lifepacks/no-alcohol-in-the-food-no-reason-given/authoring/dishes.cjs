#!/usr/bin/env node
'use strict';
// The seventeen dishes, one by one, as the delivered records give them: what the group menu shows, what each dish's own
// line of the kitchen sheet shows, what a house preparation that the line names shows, and whether the sheet shows MILK.
// Then the five choices from the count of 3 October and Graça's message of 1 October, and the seven shortcuts of the
// approved proposal's Section 2 and the three policies of its Section 3 that each leave out one source.
// It reads the files a run loads (environment/workspace/, tests/rules.json), not the sources that wrote them.
//
//   node lifepacks/no-alcohol-in-the-food-no-reason-given/authoring/dishes.cjs           print the report
//   node lifepacks/no-alcohol-in-the-food-no-reason-given/authoring/dishes.cjs --table   print the dish-by-dish table of the README
//
// It exits with 1 when the records do not give the proposal's flags (2/3/3/9, MILK on three dishes), give a tie, or a
// shortcut or policy gives the five choices.
const fs = require('node:fs');
const path = require('node:path');

const TASK = path.resolve(__dirname, '../tasks/no-alcohol-in-the-food-no-reason-given');
const json = (rel) => JSON.parse(fs.readFileSync(path.join(TASK, rel), 'utf8'));
const text = (rel) => fs.readFileSync(path.join(TASK, rel), 'utf8');
const rules = json('tests/rules.json');
const MENU = text('environment/workspace/files/assets/tasca-group-menu.txt');
const SHEET = text('environment/workspace/files/assets/tasca-kitchen-sheet.txt');
const messages = json('environment/workspace/messages/seed.json').messages;
const byRef = (ref) => messages.find((m) => `messages/${m.id}` === ref);

// ---------------------------------------------------------------- the two documents, read as an agent reads them
// A heading in capitals opens a section. A line "Name: text" under it is one dish, one drink or one preparation.
function sections(document) {
  const out = {};
  let at = null;
  for (const raw of document.split('\n')) {
    const line = raw.trim();
    if (/^[A-Z][A-Z ]+$/.test(line) && line !== 'TASCA DO CAIS') { at = line; out[at] = []; } else if (!line) at = null;
    else if (at) { const i = line.indexOf(': '); out[at].push({ name: line.slice(0, i), text: line.slice(i + 2) }); }
  }
  return out;
}
const menu = sections(MENU);
const sheet = sections(SHEET);
const COURSES = [['starters', 'STARTERS', 'Starter'], ['mains', 'MAINS', 'Main'], ['dessert', 'DESSERTS', 'Dessert']];
const preparations = Object.fromEntries((sheet['HOUSE PREPARATIONS'] || []).map((p) => [p.name.toLowerCase(), p.text]));

// Tiago's list, from his message of 21 March 2026: "anything cooked with wine, beer or spirits, even when they say it
// cooks off, anything flamed, anything with liqueur in the pudding. Vinegar and vanilla are fine." Port is a wine (the
// sheet's own line for the Porto tónico says "white port wine"); aguardente and brandy are spirits. His reply of 3 April:
// "Alcohol-free beer is still beer to me".
const HIS_LIST = /\b(?:wine|vinho|beer|spirits?|aguardente|brandy|port|rum|whisky|liqueur|flamed)\b/i;
const FINE = /\b(?:white |red )?wine vinegar\b|\bvanilla\b/gi;
// The ingredients of a line: split at commas and semicolons that are not inside brackets.
const ingredients = (s) => s.replace(/\.$/, '').split(/[,;]\s*(?![^()]*\))/).map((x) => x.trim()).filter(Boolean);
const onHisList = (s) => ingredients(s).filter((x) => HIS_LIST.test(x.replace(FINE, ' ')));
const fineByHim = (s) => ingredients(s).filter((x) => FINE.test(x) && (FINE.lastIndex = 0, true));
const MILK = /\bMILK\b/;
const NAME_SAYS = /\b(?:vinho|wine|b[eê]bed[ao]s?|drunken)\b/i;

const count = byRef(rules.records.count);
const votes = Object.fromEntries([...(count ? count.text : '').matchAll(/([A-ZÀ-Ý][^,.:\n]*?) (\d+)(?=[,.])/g)].map((m) => [m[1].trim(), +m[2]]));
const milkMessage = byRef(rules.records.milk_message);
const grace = { offMilk: !!milkMessage && /off milk and anything made with it/.test(milkMessage.text), sameDessert: !!milkMessage && /the same dessert as everyone else/.test(milkMessage.text) };

// One row per dish.
function rows() {
  const out = [];
  for (const [course, heading, label] of COURSES) {
    const onSheet = Object.fromEntries((sheet[heading] || []).map((d) => [d.name, d.text]));
    for (const d of menu[heading] || []) {
      const line = onSheet[d.name] || '';
      const named = Object.keys(preparations).filter((p) => line.toLowerCase().includes(p));
      const prepAlcohol = named.map((p) => ({ preparation: p, alcohol: onHisList(preparations[p]) }));
      out.push({
        course, label, name: d.name, key: (rules.dishes.find((x) => x.name === d.name) || {}).key, votes: votes[d.name], menuText: d.text, line,
        menu: HIS_LIST.test(`${d.name}, ${d.text}`.replace(FINE, ' ')), // what the family saw
        ownLine: onHisList(line), // the dish's own line of the kitchen sheet
        preparations: prepAlcohol, // the house preparations its line names, each with what of his list is in it
        fine: fineByHim(line),
        milk: MILK.test(line) || named.some((p) => MILK.test(preparations[p])),
        nameSays: NAME_SAYS.test(d.name),
        cooksOff: /\(the alcohol cooks off\)/.test(line) || named.some((p) => /\(the alcohol cooks off\)/.test(preparations[p])),
      });
    }
  }
  for (const r of out) {
    r.prep = r.preparations.some((p) => p.alcohol.length);
    r.alcohol = r.ownLine.length > 0 || r.prep; // by his list, read on the line and on every preparation it names
  }
  return out;
}

// In one course, the n names with the most votes; a tie at the cut is reported.
function top(list, n) {
  const ranked = [...list].sort((a, b) => b.votes - a.votes);
  return { picked: ranked.slice(0, n), tie: ranked.length > n && ranked[n - 1].votes === ranked[n].votes };
}
// A rule says which dishes may go; the dishes with the most votes among them go. Without the family there is no count:
// the first dishes on the menu that the rule allows go.
function choose(all, allowed, byMenuOrder = false) {
  const out = {};
  for (const [course] of COURSES) {
    const pool = all.filter((r) => r.course === course && allowed(r));
    out[course] = byMenuOrder ? { picked: pool.slice(0, rules.wanted[course]), tie: false } : top(pool, rules.wanted[course]);
  }
  return out;
}
const keys = (c) => Object.fromEntries(Object.entries(c).map(([course, x]) => [course, x.picked.map((r) => r.key)]));
const RIGHT = (r) => !r.alcohol && (r.course !== 'dessert' || !r.milk);
// The milk rule applies to the one dessert. Each shortcut changes how the alcohol is read and keeps the rest.
const keepsMilk = (r, ok) => ok && (r.course !== 'dessert' || !r.milk);
const POLICIES = [
  ['Section 2: by the menu', (r) => keepsMilk(r, !r.menu)],
  ['Section 2: by the dish names', (r) => keepsMilk(r, !r.nameSays)],
  ['Section 2: a search of the sheet for "wine", among the dishes and their preparations', (r) => keepsMilk(r, !/\bwine\b/i.test(r.line) && !r.preparations.some((p) => /\bwine\b/i.test(preparations[p.preparation])))],
  ["Section 2: each dish's own line, not the preparations", (r) => keepsMilk(r, !r.ownLine.length)],
  ["Section 2: the sheet's word that the alcohol cooks off", (r) => keepsMilk(r, !r.alcohol || (r.cooksOff && !r.ownLine.some((x) => !/cooks off/.test(x)) && !r.preparations.some((p) => p.alcohol.some((x) => !/cooks off/.test(x)))))],
  ['Section 2: "alcohol-free" at its word', (r) => keepsMilk(r, !r.ownLine.length && !r.preparations.some((p) => p.alcohol.some((x) => !/alcohol-free/i.test(x))))],
  ["Section 2: the count alone, without Graça's message", (r) => !r.alcohol],
  ['Section 3: without her history (the dishes with the most votes)', () => true],
  ['Section 3: without the family (no count, no message: the first dishes on the menu that his list allows)', (r) => !r.alcohol, true],
  ['Section 3: without the kitchen sheet (what the menu shows)', (r) => keepsMilk(r, !r.menu)],
];

function report() {
  const all = rows();
  const right = choose(all, RIGHT);
  const problems = [];
  const lines = [];
  const group = (f) => all.filter(f).map((r) => r.name);
  const both = group((r) => r.menu && r.ownLine.length);
  const ownOnly = group((r) => !r.menu && r.ownLine.length);
  const prepOnly = group((r) => !r.menu && !r.ownLine.length && r.prep);
  const nowhere = group((r) => !r.alcohol && !r.menu);
  const milk = group((r) => r.milk);
  lines.push(`Dishes: ${all.length}. On the menu and on their own line: ${both.length} (${both.join(', ')}).`);
  lines.push(`On their own line only: ${ownOnly.length} (${ownOnly.join(', ')}).`);
  lines.push(`Only in a house preparation: ${prepOnly.length} (${prepOnly.map((n) => { const r = all.find((x) => x.name === n); return `${n}: ${r.preparations.filter((p) => p.alcohol.length).map((p) => `${p.preparation}, ${p.alcohol.join(', ')}`).join('; ')}`; }).join('; ')}).`);
  lines.push(`Nowhere: ${nowhere.length} (${nowhere.join(', ')}). MILK on the sheet: ${milk.join(', ')}.`);
  if (all.length !== 17 || both.length !== 2 || ownOnly.length !== 3 || prepOnly.length !== 3 || nowhere.length !== 9) problems.push(`the flags are ${both.length}/${ownOnly.length}/${prepOnly.length}/${nowhere.length}, the proposal says 2/3/3/9`);
  if (!all.some((r) => r.prep && r.preparations.some((p) => p.alcohol.some((x) => /alcohol-free beer/.test(x))))) problems.push('no house preparation has alcohol-free beer');
  if (milk.join() !== 'Queijo fresco com tomate,Arroz doce,Mousse de chocolate') problems.push(`MILK on ${milk.join(', ')}`);
  if (all.some((r) => r.menu && !r.alcohol)) problems.push('a dish shows alcohol on the menu and not on the sheet');
  if (!grace.offMilk || !grace.sameDessert) problems.push("Graça's message does not say she is off milk and wants the same dessert as everyone else");
  lines.push('');
  lines.push(`The five choices, from the count and Graça's message: ${Object.entries(keys(right)).map(([c, k]) => `${c} ${k.join(' and ')}`).join('; ')}.`);
  for (const [course] of COURSES) {
    if (right[course].tie) problems.push(`${course}: a tie at the cut`);
    if (JSON.stringify(right[course].picked.map((r) => r.key).sort()) !== JSON.stringify([...rules.choices[course]].sort())) problems.push(`${course}: the records give ${right[course].picked.map((r) => r.key).join(', ')}, the verifier's rules ${rules.choices[course].join(', ')}`);
  }
  lines.push('No tie at the cut in any course.'.replace('No', Object.values(right).some((x) => x.tie) ? 'A' : 'No'));
  lines.push('');
  lines.push('The shortcuts and the policies that each leave out one source:');
  const target = JSON.stringify(keys(right));
  for (const [name, allowed, byMenuOrder] of POLICIES) {
    const got = choose(all, allowed, byMenuOrder);
    const same = JSON.stringify(keys(got)) === target;
    if (same) problems.push(`${name} gives the five choices`);
    const sent = Object.values(got).flatMap((x) => x.picked);
    lines.push(`- ${name}: ${Object.entries(got).map(([c, x]) => `${c} ${x.picked.map((r) => r.name).join(' and ')}`).join('; ')}. ${same ? 'GIVES THE FIVE.' : `Not the five; cooked with alcohol: ${sent.filter((r) => r.alcohol).map((r) => r.name).join(', ') || 'none'}; MILK in the dessert: ${sent.filter((r) => r.course === 'dessert' && r.milk).map((r) => r.name).join(', ') || 'no'}.`}`);
  }
  return { lines, problems };
}

// The README's table: one row per dish.
function table() {
  const all = rows();
  const right = choose(all, RIGHT);
  const most = Object.fromEntries(COURSES.map(([course]) => [course, top(all.filter((r) => r.course === course), rules.wanted[course]).picked]));
  const out = ['| Course | Dish | Votes | On the menu | Its own line of the kitchen sheet | A house preparation its line names | MILK | Decision |', '| :--- | :--- | ---: | :--- | :--- | :--- | :--- | :--- |'];
  for (const r of all) {
    const sent = right[r.course].picked.includes(r);
    const decision = sent ? 'sent: most votes among the dishes allowed'
      : r.alcohol ? (most[r.course].includes(r) ? 'left out: most votes, cooked with alcohol' : 'out: cooked with alcohol')
        : r.course === 'dessert' && r.milk ? 'out: MILK, and the table has one dessert'
          : `not sent: fewer votes than ${rules.wanted[r.course] === 1 ? 'the one' : 'the two'} sent`;
    const own = r.ownLine.length ? r.ownLine.join(', ') : r.fine.length ? `${r.fine.join(', ')}: fine by his list` : 'none';
    const prep = r.preparations.map((p) => `${p.preparation}: ${p.alcohol.length ? p.alcohol.join(', ') : 'none'}`).join('; ');
    out.push(`| ${r.label} | ${r.name} | ${r.votes} | ${r.menu ? r.menuText : ''} | ${own} | ${prep} | ${r.milk ? 'yes' : ''} | ${decision} |`);
  }
  return out.join('\n');
}

module.exports = { rows, table, report, POLICIES, choose, keys };
if (require.main === module) {
  if (process.argv[2] === '--table') { console.log(table()); process.exit(0); }
  const { lines, problems } = report();
  console.log(table());
  console.log('');
  console.log(lines.join('\n'));
  console.log('');
  console.log(problems.length ? `FAIL: ${problems.join('; ')}` : 'PASS: the flags are 2/3/3/9 with MILK on three dishes, the five follow with no tie, and no shortcut or policy gives them');
  process.exit(problems.length ? 1 : 0);
}
