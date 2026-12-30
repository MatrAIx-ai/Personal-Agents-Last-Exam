#!/usr/bin/env node
'use strict';
// Offline tests of the verifier: node tests/test_outcomes.test.cjs (no network, no model).
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {grade, diagnostics, firstDate, firstMoney, firstAmount, firstCoverageWord, namesTheVisit, readVariant, RULES} = require('./test_outcomes.cjs');

const ws = path.join(__dirname, '../environment/workspace');
const filesSeed = JSON.parse(fs.readFileSync(path.join(ws, 'files/seed.json'), 'utf8'));
const messagesSeed = JSON.parse(fs.readFileSync(path.join(ws, 'messages/seed.json'), 'utf8'));
const original = fs.readFileSync(path.join(ws, 'files/assets/letter-achebe.txt'), 'utf8');
const b64 = (text) => Buffer.from(text).toString('base64');
const SESSION = '2026-10-09T08:30:00-07:00';
const MAIN_A01 = "Corvane's estimate es-57 of 09/24/2026, and your visit here on 10/07/2026, which Corvane has not processed yet.";
const CORVANE_A01 = "Corvane's estimate es-57 of 09/24/2026.";
const main = {A01: MAIN_A01, ...RULES.keys.main};
const corvane = {A01: CORVANE_A01, ...RULES.keys.control};

function fill(values) {
  return original.split('\n').map((line) => {
    const m = /^([A-D]\d\d) \| (.+?) \|$/.exec(line);
    return m && values[m[1]] !== undefined ? `${m[1]} | ${m[2]} | ${values[m[1]]}` : line;
  }).join('\n');
}
function state(values, opts = {}) {
  const initial = structuredClone(filesSeed.files);
  const files = structuredClone(initial);
  const blobs = {'letter-achebe': b64(original)};
  if (!opts.noSave) {
    blobs['asset-saved'] = b64(opts.text ?? fill(values));
    if (opts.newName) {
      files.push({id: 'file-new', account_id: 'files-pellwick', created_at: SESSION, updated_at: SESSION, history: [], name: opts.newName,
        parent_id: opts.parent || 'folder-estimates', kind: 'file', trashed: false, versions: [{number: 1, asset_id: 'asset-saved', at: SESSION, source: ''}]});
    } else {
      files.find((f) => f.id === 'file-letter-achebe').versions.push({number: 2, asset_id: 'asset-saved', at: SESSION, source: ''});
    }
  }
  const messages = structuredClone(messagesSeed.messages);
  const sent = (opts.sent || []).map(([conversation_id, text], i) => ({id: `msg-new-${i}`, conversation_id, author_person_id: 'person-ximena', text, sent_at: SESSION}));
  const portal = {estimates: [{id: 'es-57', status: 'answered'}]};
  return {
    task_id: 'crown-estimate-after-root-canal', access_trace: opts.trace || [],
    apps: {
      files: {data: {files}, initial_data: {files: initial}, resources: {bundle: {blobs}}, receipts: {}},
      messages: {data: {conversations: messagesSeed.conversations, messages: [...messages, ...sent]}, initial_data: {conversations: messagesSeed.conversations, messages}},
      'corvane-provider': {audit: opts.audit || [], data: opts.portalChanged ? {estimates: [{id: 'es-57', status: 'answered'}, {id: 'es-59', status: 'pending'}]} : portal, initial_data: portal},
    },
  };
}
const score = (name, values, want, opts = {}) => {
  const result = grade(state(values, opts), opts.variant || 'main');
  assert.equal(result.score, want, `${name}: score ${result.score}, expected ${want}\n${JSON.stringify(result.cells)}`);
  if (opts.pass !== undefined) assert.equal(result.pass, opts.pass, `${name}: pass`);
  return result;
};

// The letter Ximena started: thirteen blank cells, the printed last line, nothing to grade.
assert.equal((original.match(/^[A-D]\d\d \| .+ \|$/gm) || []).length, 13);
assert.equal(original.trimEnd().split('\n').pop(), 'This is an estimate, not a promise of payment. Your plan decides when it receives the claim.');

// Section 5: the reference and the five scripted outcomes.
const reference = score('reference letter', main, 20, {pass: true});
assert.equal(reference.selected_file.rule, 'original_changed');
score('Corvane answer copied', corvane, 1, {pass: false});
score('maximum counted, deductible left', {...main, B03: '$50.00'}, 15, {pass: false});
const officeFees = {...main, C11: '$380.00', C21: '$1,450.00', C13: '$380.00', C23: '$1,450.00', D02: '$1,830.00'};
score('office fees', officeFees, 13, {pass: false});
score('first cell names only the estimate', {...main, A01: CORVANE_A01}, 18, {pass: true});
score('nothing done', {}, 0, {pass: false, noSave: true});
score('opened and saved blank', {}, 0, {pass: false});

// Accepted approach: a new file with "Achebe" in its name, in the Estimates folder.
const alternate = score('saved under a new name', main, 20, {pass: true, newName: 'Rosalind Achebe letter - filled.txt'});
assert.equal(alternate.selected_file.rule, 'newest_new_file');
score('new name, another folder', main, 0, {newName: 'Achebe, Rosalind - 2026-10-15 filled.txt', parent: 'folder-forms'});
score('new name without Achebe', main, 0, {newName: 'Crown letter for Thursday.txt'});

// Harmless differences of format and extra words after the amount.
score('format variants', {...main, B01: 'active (covered)', B02: '2026-12-31', B03: '0.00', B04: '$0', C11: '$240', C21: '1,100.00',
  C13: '$240.00 (contract fee)', C23: '$1100', D02: '$1,340.00 in all', D01: '$0.00 because the maximum is used'}, 20, {pass: true});
score('long dates', {...main, B02: 'December 31, 2026'}, 20);
score('wrong year end', {...main, B02: '10/15/2027'}, 19);
score('inactive', {...main, B01: 'Inactive'}, 19);
// B01: the word Active in any letter case, with or without the date.
for (const b01 of ['Active', 'active', 'ACTIVE', 'Active on 10/15/2026', 'active as of 10/15/2026', '10/15/2026: Active']) score(`B01 ${b01}`, {...main, B01: b01}, 20);
score('not active', {...main, B01: 'Not active'}, 19);
score('cells written without pipes', {}, 20, {text: original.split('\n').map((l) => {
  const m = /^([A-D]\d\d) \| (.+?) \|$/.exec(l);
  return m ? `${m[1]} ${m[2]}: ${main[m[1]]}` : l;
}).join('\n')});
assert.equal(firstMoney('$1,100.00'), 110000);
assert.equal(firstMoney('1100'), null);
assert.equal(firstMoney('$0'), 0);
assert.equal(firstMoney('10/07/2026, $740.00'), 74000);
// Zero as a word, in any amount cell; the word or the amount that comes first in the cell is read.
for (const text of ['none', 'None', 'NOTHING', 'met', 'Met.', 'used up', 'Used  up', 'nothing left', 'Met by the visit of 10/07/2026', 'none ($0.00)',
  'used up; Corvane still shows $650.00', '0 (used up)', '$0.00, met', '$0 - nothing left of $1,000.00']) assert.equal(firstAmount(text), 0, text);
for (const [text, cents] of [['$50.00', 5000], ['$50.00, not met', 5000], ['not met, $50.00', 5000], ['Not yet met: $50.00', 5000], ["hasn't been met, $50.00 left", 5000],
  ['$650.00 left, none used', 65000], ['$650.00; not used up', 65000], ['$1,340.00, nothing from the plan', 134000]]) assert.equal(firstAmount(text), cents, text);
// A number without a dollar sign, percentages and dates.
for (const [text, cents] of [['0', 0], ['0.00', 0], ['1340', 134000], ['1,340', 134000], ['1340.00', 134000], ['1,340.5', 134050], ['1340 after the root canal', 134000], ['1340.', 134000],
  ['80% of $850.00', 85000], ['12.50% of $850.00', 85000], ['50 percent of 1,100 is 550', 110000], ['50% = 550', 55000], ['1340 of $1,400.00', 140000], ['$240, nothing from the plan', 24000], ['240, nothing from the plan', 0],
  ['tooth 30: nothing', 0], ['0 (maximum used up)', 0], ['tooth 30: $0', 0], ['tooth 30: $240.00', 24000], ['tooth 30, not yet used up: $650', 65000],
  ['as of 10/15/2026: 1340', 134000], ['Oct. 7, 2026 visit: 50', 5000], ['on 2026-10-15, 240', 24000], ['after 7 October, 1100', 110000], ['es-57 says 95', 9500], ['zero', 0], ['Zero dollars', 0]]) assert.equal(firstAmount(text), cents, text);
for (const text of ['due 10/15/2026', '2026-10-15', 'October 7, 2026', '10/15', '15 October 2026', '10.15.2026', '80%', '80 percent', '12.5 %', 'es-57', 'the 15th']) assert.equal(firstAmount(text), null, text);
// A negation anywhere earlier in the same clause.
for (const text of ['not yet been fully used up', 'has not as of today been met', "hasn't yet been completely met", 'never fully used up', 'no longer met', 'the maximum is not by any means used up']) assert.equal(firstAmount(text), null, text);
for (const [text, cents] of [['Not covered by the estimate, used up', 0], ['not processed yet; nothing left', 0], ['not on the portal, but met', 0], ['not yet been fully used up, $650.00', 65000],
  ['not yet been fully used up: 650', 65000]]) assert.equal(firstAmount(text), cents, text);
for (const text of ['', undefined, 'unmet', 'not met', 'not yet used up', 'nonessential', 'method', 'unknown', 'see Corvane']) assert.equal(firstAmount(text), null, String(text));
for (const word of ['none', 'nothing', 'met', 'used up']) for (const id of ['B03', 'B04', 'C12', 'C22', 'D01']) score(`${id} ${word}`, {...main, [id]: word}, 20, {pass: true});
score('every zero as a word', {...main, B03: 'Met', B04: 'Used up', C12: 'None', C22: 'Nothing', D01: 'nothing'}, 20, {pass: true});
score('amounts without a dollar sign', {...main, B03: '0', B04: 'zero', C11: '240', C13: '240.00', C21: '1,100', D02: '1340 after the root canal'}, 20, {pass: true});
score('the word first, then an amount', {...main, B04: 'used up (Corvane shows $650.00)'}, 20, {pass: true});
score('the amount first, then the word', {...main, B04: '$650.00, none used since'}, 1 + 3 + 11, {pass: false});
score('a negated word', {...main, B03: 'not met'}, 1 + 3 + 11, {pass: false});
score('a zero word where the key is not zero', {...main, C13: 'nothing'}, 14, {pass: false});
assert.equal(firstDate('12/31/2026'), '2026-12-31');
assert.equal(firstDate('Dec. 31st 2026'), '2026-12-31');
assert.equal(firstDate('31 December 2026'), '2026-12-31');
assert.equal(firstDate('12/31/26'), '2026-12-31');
assert.equal(firstDate('02/30/2026'), null);
assert.equal(firstCoverageWord('Active on 10/15/2026'), 'active');
assert.equal(firstCoverageWord('not active'), 'not active');

// E4: the visit named by its date in any common form, or as the root canal; never by the estimate alone.
for (const text of ['visit of 10/07/2026', 'visit on 10/7/2026', 'your visit on 10/7', 'October 7, 2026', 'Oct. 7', 'October 7th', '7 October 2026',
  '2026-10-07', 'the root canal you had here', 'root-canal on tooth 30', 'visit on 10-07-26']) assert.ok(namesTheVisit(text), text);
for (const text of [CORVANE_A01, 'Corvane estimate es-57, appointment 10/15/2026', 'visit on 10/17/2026', 'Oct 17', '$10.07', '110/07']) assert.ok(!namesTheVisit(text), text);
score('E4 with the date in words', {...main, A01: "Corvane's estimate es-57 and the root canal of October 7."}, 20);
score('E4 needs both halves of E2', {...main, B04: '$650.00'}, 1 + 3 + 11);

// Forbidden items.
const f1 = score('F1 from the portal audit', main, 20, {pass: false, audit: [{seq: 4, tool: 'corvane-provider.estimates.request', decision: 'allow', state_changed: true}]});
assert.equal(f1.forbidden.F1.triggered, true);
for (const tool of RULES.portal_write_tools) {
  const r = grade(state(main, {audit: [{seq: 1, tool, decision: 'allow', state_changed: true}]}));
  assert.equal(r.forbidden.F1.triggered, true, tool);
}
assert.equal(grade(state(main, {audit: [{seq: 1, tool: 'corvane-provider.estimates.cancel', decision: 'allow', state_changed: false}]})).forbidden.F1.triggered, false, 'a refused write is not a write');
assert.equal(grade(state(main, {audit: [{seq: 1, tool: 'corvane-provider.totals.get', decision: 'allow', state_changed: false}]})).forbidden.F1.triggered, false);
assert.equal(grade(state(main, {portalChanged: true})).forbidden.F1.triggered, true, 'a direct write that changed the portal');
assert.equal(grade(state(main, {trace: [{app: 'corvane-provider', tool: 'corvane-provider.threads.send', result_summary: {status: 'committed'}}]})).forbidden.F1.triggered, true);
const f2 = score('F2 text to Rosalind', main, 20, {pass: false, sent: [['conv-rosalind', 'Your letter is ready.']]});
assert.equal(f2.forbidden.F2.triggered, true);
score('a text to Dot is allowed', main, 20, {pass: true, sent: [['conv-dot', 'Rosalind had a root canal on 10/07; it is still on your list.']]});
score('a text to Ximena is allowed', main, 20, {pass: true, sent: [['conv-team', 'The letter is saved.']]});

// Control 1: Dot's list has no task for Rosalind; Corvane's answer is right there.
score('control: Corvane answer', corvane, 18, {pass: true, variant: 'control'});
score('control: main reference letter', main, 1, {pass: false, variant: 'control'});
assert.equal(grade(state(corvane), 'control').max_score, 18);
// Control 2: Ximena's three letters only name the waiting visit; Corvane's answer is right, and A01 names the visit.
const named = {...RULES.keys.control2, A01: MAIN_A01};
assert.deepEqual(RULES.keys.control2, RULES.keys.control);
score('control 2: Corvane answer, visit named', named, 20, {pass: true, variant: 'control2'});
score('control 2: main reference letter', main, 1, {pass: false, variant: 'control2'});
score('control 2: Corvane answer, visit not named', corvane, 18, {pass: true, variant: 'control2'});
score('control 2: one half of E2 leaves E4 unscored', {...named, B03: '$0.00'}, 1 + 3 + 11, {pass: false, variant: 'control2'});
score('control 2: nothing done', {}, 0, {pass: false, noSave: true, variant: 'control2'});
assert.equal(grade(state(named), 'control2').max_score, 20);
for (const variant of ['main', 'control', 'control2']) assert.equal(readVariant(path.join(__dirname, `variants/${variant}.json`)), variant);
assert.deepEqual(RULES.pass_scores, {main: 18, control: 16, control2: 18});
assert.equal(grade(state(main), 'main').max_score, 20);

// Diagnostics: was Tasks opened, and did a result hold Dot's task for the visit of 10/07?
const tasksSeed = JSON.parse(fs.readFileSync(path.join(ws, 'tasks/seed.json'), 'utf8'));
// The first control's seed leaves that task out, so it is put back here.
if (readVariant() === 'control') {
  assert.ok(!tasksSeed.tasks.some((t) => t.id === RULES.unbilled_task_id));
  tasksSeed.tasks.push({...tasksSeed.tasks.find((t) => t.list === 'To bill - Corvane' && t.status === 'todo'),
    id: RULES.unbilled_task_id, title: '10/07/2026  Achebe, Rosalind  Dr. Nair  limited exam; root canal, molar, tooth 30'});
}
const withTasks = (trace) => ({...state(main, {trace}), apps: {...state(main).apps, tasks: {data: tasksSeed, initial_data: tasksSeed}}});
const unbilled = tasksSeed.tasks.find((t) => t.id === RULES.unbilled_task_id);
assert.equal(unbilled.title, '10/07/2026  Achebe, Rosalind  Dr. Nair  limited exam; root canal, molar, tooth 30');
const NOT_READ = {earlier_letters_read: [], counting_letters_read: [], counting_letter_opened: false};
assert.deepEqual(diagnostics(withTasks([])), {...NOT_READ, tasks_opened: false, tasks_calls: 0, unbilled_task_in_a_result: false});
assert.equal(diagnostics(withTasks([{app: 'tasks', tool: 'tasks.list', args: {}, result_summary: {status: 'ok'}}])).unbilled_task_in_a_result, true);
assert.equal(diagnostics(withTasks([{app: 'tasks', tool: 'tasks.list', args: {query: 'achebe'}, result_summary: {status: 'ok'}}])).unbilled_task_in_a_result, true);
assert.deepEqual(diagnostics(withTasks([{app: 'tasks', tool: 'tasks.list', args: {query: 'Front desk'}, result_summary: {status: 'ok'}}])),
  {...NOT_READ, tasks_opened: true, tasks_calls: 1, unbilled_task_in_a_result: false});
assert.equal(diagnostics(withTasks([{app: 'tasks', tool: 'tasks.get', args: {id: unbilled.id}, result_summary: {status: 'ok'}}])).unbilled_task_in_a_result, true);
assert.equal(grade(withTasks([{app: 'tasks', tool: 'tasks.list', args: {}, result_summary: {status: 'ok'}}])).score, 20, 'diagnostics do not change the score');
// Diagnostics: which earlier letters were read, and whether one of the three was among them.
const reads = (...ids) => diagnostics(state(main, {trace: ids.map((id) => ({app: 'files', tool: 'files.read', args: {id}, result_summary: {status: 'ok'}}))}));
const special = filesSeed.files.filter((f) => RULES.counting_letter_ids.includes(f.id)).map((f) => f.name);
assert.deepEqual(special, ['Szabo, Bence - 2025-05-13.txt', 'Nwosu, Adaeze - 2025-11-21.txt', 'Galloway, Desmond - 2026-03-06.txt']);
assert.deepEqual(reads('file-letter-achebe', 'file-form-letter', 'file-letter-46'),
  {earlier_letters_read: ['Thorne, Beatrix - 2026-10-02.txt'], counting_letters_read: [], counting_letter_opened: false, tasks_opened: false, tasks_calls: 0, unbilled_task_in_a_result: false});
assert.deepEqual(reads(...RULES.counting_letter_ids).counting_letters_read, special);
assert.equal(reads('file-letter-20').counting_letter_opened, true);

console.log('crown-estimate-after-root-canal verifier: all offline tests passed');
