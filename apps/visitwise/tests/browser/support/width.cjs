'use strict';
// How wide a page is laid out in its window: the check in evidence/layout/page-width.js, which the layout evidence
// also runs on Zocdoc's saved pages and on Visitwise's (one copy, so the tests and the evidence measure the same
// thing). widthFacts(page) returns {page: {window, laid_out, scrolls_sideways, height}, beyond_window, cut,
// widest_text_right, samples}: beyond_window counts texts that run past the window's right edge with nothing clipping
// them, cut counts texts that a box hiding its overflow cuts off at its right edge (an ellipsis drawn on purpose and
// a box that scrolls sideways on its own, such as a carousel or a chip row, are left out), and samples names up to 8.
const fs = require('node:fs');
const path = require('node:path');

const SOURCE = fs.readFileSync(path.join(__dirname, '..', '..', '..', 'evidence', 'layout', 'page-width.js'), 'utf8');
// The file is one function expression after its comment; Playwright sends a function's source to the page.
const measure = new Function('return (' + SOURCE.replace(/^\s*\/\/.*$/mg, '').trim() + ')')();

const widthFacts = page => page.evaluate(measure, true);

// One line per problem, for an assertion message: "results: laid out 1075 px in a 390 px window; 3 beyond: …".
function widthProblems(label, f) {
  const out = [];
  if (f.page.scrolls_sideways) out.push(label + ': laid out ' + f.page.laid_out + ' px wide in a ' + f.page.window + ' px window');
  if (f.beyond_window) out.push(label + ': ' + f.beyond_window + ' text(s) run past the window');
  if (f.cut) out.push(label + ': ' + f.cut + ' text(s) cut off at a box edge');
  if (out.length && f.samples && f.samples.length) out.push('  e.g. ' + f.samples.map(s => s.kind + ' "' + s.text + '" to x ' + s.right + (s.edge ? ' (edge ' + s.edge + ')' : '')).join('; '));
  return out;
}

module.exports = {widthFacts, widthProblems};
