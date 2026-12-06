'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { babelParse } = require('playwright/lib/transform/babelBundle');

const appDir = path.resolve(__dirname, '..', '..');
const TESTS = 'tests/web.browser.cjs', INDEX = 'evidence/gui/failures.json', SEQUENCES = 'evidence/gui/sequences.json';
const WIDTHS = ['desktop', 'phone'];
const DISCOVERY = 'GET /api/tools';
const INJECTORS = ['dropAfterCommit', 'dropBeforeSend', 'answerAfterCommit', 'failNextDiscovery'];
const INDIRECT = ['Reflect', 'eval', 'Function'];
const DEFINITIONS = ['ObjectMethod.key', 'ClassMethod.key', 'ClassProperty.key', 'FunctionDeclaration.id', 'FunctionExpression.id', 'VariableDeclarator.id', 'AssignmentExpression.left'];
const EXPECTED = Object.freeze({
  'failNextDiscovery:GET /api/tools#1': { point: 'discovery', outcome: 'none' },
  'dropAfterCommit:plateway.cart.add_item#1': { point: 'after-commit', outcome: 'committed' },
  'dropBeforeSend:plateway.orders.place#1': { point: 'before-send', outcome: 'not sent' },
  'dropAfterCommit:plateway.orders.place#1': { point: 'after-commit', outcome: 'committed' },
  'failNextDiscovery:GET /api/tools#2': { point: 'discovery', outcome: 'none' },
  'dropAfterCommit:plateway.cart.add_item#2': { point: 'after-commit', outcome: 'committed' },
  'answerAfterCommit:plateway.cart.add_item#1': { point: 'host-error', outcome: 'committed' },
  'dropAfterCommit:plateway.cart.remove_item#1': { point: 'after-commit', outcome: 'committed' },
  'dropAfterCommit:plateway.cart.add_item#3': { point: 'after-refusal', outcome: 'refused:item_unavailable' }
});

function* walk(node, up = null, slot = null) {
  const here = { node, up, slot };
  yield here;
  for (const [name, value] of Object.entries(node)) {
    for (const child of Array.isArray(value) ? value : [value]) if (typeof child?.type === 'string') yield* walk(child, here, name);
  }
}

const textOf = node => node.type === 'StringLiteral' ? node.value : node.type === 'TemplateLiteral' && !node.expressions.length ? node.quasis[0].value.cooked : null;
const isMember = node => node.type === 'MemberExpression' || node.type === 'OptionalMemberExpression';
const isCalled = ({ up, slot }) => slot === 'callee' && (up.node.type === 'CallExpression' || up.node.type === 'OptionalCallExpression');
const isDefinition = ({ up, slot }) => DEFINITIONS.includes(up.node.type + '.' + slot) || up.node.type === 'ObjectProperty' && (up.up.node.type === 'ObjectPattern' ? up.node.shorthand : slot === 'key' && !up.node.shorthand);

function isComputed(here) {
  const { node, up } = here;
  if (node.type === 'ObjectProperty') return node.computed && up.node.type === 'ObjectPattern' && textOf(node.key) === null;
  return isMember(node) && node.computed && textOf(node.property) === null && (node.property.type === 'NumericLiteral' ? isCalled(here) : !isDefinition(here));
}

function usedName({ node, up, slot }) {
  if (isMember(node)) return node.computed ? textOf(node.property) : node.property.name;
  if (node.type === 'Identifier') return isMember(up.node) && slot === 'property' && !up.node.computed ? null : node.name;
  return slot === 'key' && up.up.node.type === 'ObjectPattern' ? textOf(node) : null;
}

const terms = node => node.type === 'LogicalExpression' && node.operator === '&&' ? [...terms(node.left), ...terms(node.right)] : [node];

function toolOf(method, call) {
  if (method === 'failNextDiscovery') return DISCOVERY;
  const match = call.arguments[0];
  if (match?.type !== 'ArrowFunctionExpression' || match.async || match.params[0]?.type !== 'Identifier') return null;
  const isName = node => isMember(node) && !node.computed && node.property.name === 'name' && node.object.name === match.params[0].name;
  const tools = terms(match.body).filter(x => x.type === 'BinaryExpression' && x.operator === '===')
    .flatMap(({ left, right }) => [[left, right], [right, left]]).filter(([a, b]) => isName(a) && textOf(b) !== null).map(([, b]) => textOf(b));
  return tools.length === 1 ? tools[0] : null;
}

function listFailures(source) {
  const found = [], counts = {};
  for (const here of walk(babelParse(source, 'web.browser.cjs', false))) {
    const { start, loc: { start: { line } } } = isMember(here.node) ? here.node.property : here.node;
    if (isComputed(here)) throw Error('Line ' + line + ': a computed name could be an injector, so its calls cannot be listed; use a fixed name, .at() or a Map');
    const method = usedName(here);
    if (INDIRECT.includes(method)) throw Error('Line ' + line + ': ' + method + ' could call an injector without its name, so its calls cannot be listed');
    if (!INJECTORS.includes(method) || isDefinition(here)) continue;
    if (!isCalled(here)) throw Error('Line ' + line + ': ' + method + ' is used without being called, so its calls cannot be listed');
    const tool = toolOf(method, here.up.node);
    if (tool === null) throw Error('Line ' + line + ': the tool of this ' + method + ' call cannot be read; its first argument must be an arrow function such as p => p.name === \'plateway.cart.add_item\', with further conditions only after &&');
    found.push({ method, tool, line, start });
  }
  return found.sort((a, b) => a.start - b.start).map(({ method, tool, line }) => {
    const name = method + ':' + tool;
    counts[name] = (counts[name] || 0) + 1;
    return { key: name + '#' + counts[name], method, tool, line };
  });
}

function problems(list, index, sequences) {
  const found = [], keys = list.map(x => x.key);
  const add = (key, problem) => found.push({ key, problem });
  for (const { key, tool } of list) {
    const expected = EXPECTED[key];
    if (!expected) { add(key, 'missing from EXPECTED'); continue; }
    for (const width of WIDTHS) {
      const link = index[key]?.[width], where = width + ': ' + (link ? 'step ' + link.step + ' of ' + link.sequence : 'no step');
      const step = link && sequences.find(s => s.id === link.sequence && s.width === width)?.steps.find(s => s.step === link.step);
      const recorded = (step?.failures ?? []).filter(f => f.key === key);
      if (!link) add(key, where + ' in ' + INDEX);
      else if (!step) add(key, where + ' does not exist at this width');
      else if (recorded.length !== 1) add(key, where + ' records this failure ' + recorded.length + ' times');
      else for (const [field, value] of Object.entries({ request: tool, ...expected })) if (recorded[0][field] !== value) add(key, where + ' records the ' + field + ' ' + recorded[0][field] + ' instead of ' + value);
    }
  }
  for (const key of Object.keys(EXPECTED)) if (!keys.includes(key)) add(key, 'left over in EXPECTED');
  for (const key of Object.keys(index)) if (!keys.includes(key)) add(key, 'left over in ' + INDEX);
  return found;
}

const uncovered = (list, index, sequences) => [...new Set(problems(list, index, sequences).map(x => x.key))];

function check() {
  const read = file => fs.readFileSync(path.join(appDir, file), 'utf8');
  const list = listFailures(read(TESTS));
  const index = fs.existsSync(path.join(appDir, INDEX)) ? JSON.parse(read(INDEX)) : {};
  const found = problems(list, index, JSON.parse(read(SEQUENCES)).sequences);
  for (const { key, problem } of found) console.error(key + ' - ' + problem);
  const result = found.length ? 'injected failures in ' + TESTS + ' without matching evidence: ' + new Set(found.map(x => x.key)).size : 'all ' + list.length + ' injected failures in ' + TESTS + ' are shown at both widths';
  console.log(result + ' (other test files are not checked)');
  process.exitCode = found.length ? 1 : 0;
}

module.exports = { listFailures, uncovered, EXPECTED };

if (require.main === module) {
  try {
    if (process.argv[2] !== '--check') throw Error('Usage: node apps/plateway/evidence/tools/failures.cjs --check');
    check();
  } catch (e) { console.error(e.message); process.exitCode = 1; }
}
