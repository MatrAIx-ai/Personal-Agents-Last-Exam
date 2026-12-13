'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { babelParse } = require('playwright/lib/transform/babelBundle');

const appDir = path.resolve(__dirname, '..', '..');
const MAIN = 'tests/web.browser.cjs';
const GROUPS = 'tests/web';

function* walk(node) {
  yield node;
  for (const value of Object.values(node)) for (const child of Array.isArray(value) ? value : [value]) if (typeof child?.type === 'string') yield* walk(child);
}

const literal = node => node?.type === 'StringLiteral' ? node.value : node?.type === 'TemplateLiteral' && !node.expressions.length ? node.quasis[0].value.cooked : null;

function checkNames(source, file) {
  const names = [];
  for (const node of walk(babelParse(source, file, false))) {
    if (node.type !== 'CallExpression' || node.callee.type !== 'Identifier' || node.callee.name !== 'check') continue;
    const name = literal(node.arguments[0]);
    if (name !== null) names.push(name);
  }
  return names;
}

function knownChecks(dir = appDir) {
  const files = [MAIN, ...fs.readdirSync(path.join(dir, GROUPS)).filter(file => file.endsWith('.checks.cjs')).sort().map(file => GROUPS + '/' + file)];
  const known = new Map();
  for (const file of files) for (const name of checkNames(fs.readFileSync(path.join(dir, file), 'utf8'), file)) if (!known.has(name)) known.set(name, file);
  return known;
}

function acceptanceList(acceptance, known) {
  if (acceptance === undefined || acceptance === null) return [];
  const list = Array.isArray(acceptance) ? acceptance : [acceptance];
  if (!list.length) throw Error('An empty list of acceptance checks links nothing; leave it out instead');
  for (const name of list) if (typeof name !== 'string' || !known.has(name)) throw Error('Unknown acceptance check: ' + JSON.stringify(name) + ' is not the whole name of a check in ' + MAIN + ' or ' + GROUPS + '/*.checks.cjs');
  const twice = list.find((name, i) => list.indexOf(name) !== i);
  if (twice !== undefined) throw Error('The acceptance check ' + JSON.stringify(twice) + ' is linked twice in one step');
  return list.map(name => ({ name, file: known.get(name) }));
}

const INDEX = 'evidence/README.md';
const RECORD = 'evidence/gui/sequences.json';
const SHOWN = /Checked on screen: ([^|<]+)/g;
const CITED = /\[([0-9a-z][0-9a-z-]*) step (\d+), [^\]]*\]/g;

function recordedShown(dir = appDir) {
  const data = JSON.parse(fs.readFileSync(path.join(dir, RECORD), 'utf8'));
  const shown = new Map();
  for (const s of data.sequences) for (const st of s.steps) shown.set(s.id + ' step ' + st.step, st.on_screen);
  return shown;
}

function indexFigures(dir = appDir) {
  const text = fs.readFileSync(path.join(dir, INDEX), 'utf8');
  const shown = recordedShown(dir);
  const out = [];
  for (const m of text.matchAll(SHOWN)) {
    const cell = text.slice(0, m.index).split(/[|\n]/).pop();
    const cites = [...cell.matchAll(CITED)];
    const where = INDEX + ' line ' + text.slice(0, m.index).split('\n').length;
    if (!cites.length) { out.push(where + ': "Checked on screen: ' + m[1].trim() + '" cites no step of ' + RECORD); continue; }
    const key = cites.at(-1)[1] + ' step ' + cites.at(-1)[2];
    const says = m[1].trim().replace(/\.$/, '');
    if (!shown.has(key)) out.push(where + ': ' + key + ' is not a step of ' + RECORD);
    else if (shown.get(key).trim() !== says) out.push(where + ': ' + key + ' is recorded as "' + shown.get(key).trim() + '", not "' + says + '"');
  }
  return out;
}

const renderAcceptance = list => list.length ? list.map(({ name, file }) => '“' + name.replace(/\|/g, '\\|') + '” (`' + file + '`)').join('<br>') : 'Evidence script only';

module.exports = { checkNames, knownChecks, acceptanceList, renderAcceptance, indexFigures, recordedShown, MAIN, INDEX, RECORD };
