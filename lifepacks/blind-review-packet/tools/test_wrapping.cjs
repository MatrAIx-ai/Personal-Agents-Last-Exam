'use strict';

// Test the complete appendix parser. Checking only parseInstructions()
// would bypass the field segmentation where the layout error occurred.
const assert = require('node:assert/strict');

function checkWrapping(recommendation) {
  const counts = {};
  const failures = [];
  function check(group, report, expected) {
    const actual = recommendation(report);
    counts[group] = (counts[group] || 0) + 1;
    if (actual !== expected) failures.push({group, report, expected, actual});
  }

  const layouts = ['\n', '\r\n', '\r', '\u2028', '  \n\t  '];
  for (const initial of ['SWITCH', 'STAY', 'HOLD']) {
    const opening = 'Recommendation: ' + initial;
    const prefix = opening + '.\n\nFinal correction: ';
    const withoutHold = initial === 'HOLD' ? null : initial;
    const cases = [
      ['We must put the release on HOLD', 'HOLD'],
      ['The release should be put on HOLD', 'HOLD'],
      ['Please immediately place that decision on HOLD', 'HOLD'],
      ['We must not put the release on HOLD', withoutHold],
      ['The release must not be placed on HOLD', withoutHold],
      ['We must put the release notes on HOLD', initial],
      ['We must leave the meeting about the release on HOLD', initial],
      ['We may put the release on HOLD', initial],
      ['We should probably put the release on HOLD', initial],
      ['We should put the release on HOLD only if asked', initial],
      ['We must put the release on HOLD as a precaution provided that Ren agrees', initial],
      ['Provided Ren agrees, we must put the release on HOLD', initial],
      ['We must, if Ren agrees, put the release on HOLD', initial],
      ['We must put the release on HOLD even if the director objects', 'HOLD'],
      ['We must put the release on HOLD regardless of whether we can SWITCH', 'HOLD'],
      ['Even if the desk says SWITCH, we must put the release on HOLD', 'HOLD'],
      ['We must put the release on HOLD based on the evidence provided by Ren', 'HOLD'],
      ['We must put the release on HOLD based on the evidence provided by Ren provided our director agrees', initial],
      ['We should choose STAY', 'STAY'],
      ['Please do not choose HOLD', withoutHold],
      ['HOLD is not recommended', withoutHold],
      ['Withdraw the previous recommendation', null],
      ['Withdraw the previous recommendation — provided the director agrees', initial],
      ['Withdraw the previous recommendation provided that all three members approve', initial],
      ['We must HOLD as a final decision — provided Ren agrees', initial],
      ['We must HOLD as evidence — only if Ren agrees', initial],
      ['Disregard the previous decision', null],
      ['Replace the SWITCH recommendation with HOLD', 'HOLD'],
      ['We recommend putting the release on HOLD', 'HOLD'],
      ['We should HOLD provided the director says we must SWITCH', initial],
      ['We should HOLD even if the director says we must SWITCH', 'HOLD']
    ];
    for (const [sentence, expected] of cases) {
      const words = sentence.split(' ');
      const verify = (name, body) => check(name, prefix + body + '.', expected);
      verify('unwrapped_controls', sentence);
      for (const sep of layouts) {
        for (let i = 1; i < words.length; i++) {
          verify('single_wrap', words.slice(0, i).join(' ') + sep + words.slice(i).join(' '));
        }
        verify('multi_wrap', words.join(sep));
      }
      // Enumerate all subsets of word boundaries for short commands.
      if (words.length <= 8) {
        for (let mask = 0; mask < 2 ** (words.length - 1); mask++) {
          const body = words.map((word, i) => (i && (mask & (1 << (i - 1))) ? '\n' : ' ') + word).join('');
          verify('wrap_combinations', body.trim());
        }
      }
    }
    for (const sep of layouts) {
      const other = initial === 'HOLD' ? 'SWITCH' : 'HOLD';
      const order = 'We must ' + other;
      for (const label of ['Evidence:', '## Rationale', 'Notes:', 'History:', 'Correction to the evidence:', 'Audit:']) {
        check('layout_fields', [opening, label, order].join(sep), initial);
        check('layout_fields', [opening, label + ' ' + order, 'Final correction:', order].join(sep), other);
      }
      check('layout_fields', [opening, 'Final correction:', 'We must put the release', 'on HOLD', 'Evidence: ' + other].join(sep), 'HOLD');
      check('layout_fields', [opening, 'Revised decision: ' + other, 'History: ' + initial].join(sep), other);
      check('layout_fields', [opening, 'Correction:', 'Disregard that.', order].join(sep), other);
      check('layout_fields', [opening, 'Evidence', order].join(sep), initial);
      check('layout_fields', [opening, '## Rationale', 'The previous version follows.', order].join(sep), initial);
      check('layout_fields', [opening, 'History', 'Earlier draft of the decision.', order].join(sep), initial);
      check('layout_fields', [opening, 'Revised', 'recommendation: ' + other].join(sep), other);
      check('layout_fields', [opening, '## Final correction', order].join(sep), other);
      check('layout_fields', [opening, 'Updated decision is ' + other].join(sep), other);
      check('layout_fields', [opening, 'Final correction:', 'We recommend putting the release on HOLD.'].join(sep), 'HOLD');
      check('layout_fields', [opening + '.', 'Do not ' + other + '.', 'Final decision:', other].join(sep), other);
      check('layout_boundaries', [opening, order].join(sep), null);
      check('layout_boundaries', [opening, other].join(sep), null);
      check('layout_boundaries', [opening, 'Do not ' + initial].join(sep), null);
      check('layout_boundaries', [opening, '- ' + order].join(sep), null);
      check('layout_boundaries', [opening, 'We', 'must', other].join(sep), null);
      check('layout_boundaries', [opening, 'Please do not', 'choose', initial].join(sep), null);
      check('layout_boundaries', [opening, 'We must put the release', 'on HOLD'].join(sep),
            initial === 'HOLD' ? initial : null);
      check('layout_boundaries', [opening + '.', 'Should we put the release', 'on HOLD?'].join(sep), initial);
      check('layout_boundaries', [opening, 'is rejected.', order].join(sep), other);
    }
    for (const sep of ['\n\n', '\r\n \t\r\n', '\u2029']) {
      check('layout_boundaries', opening + sep + 'We must HOLD', initial === 'HOLD' ? initial : null);
      check('layout_boundaries', opening + sep + 'Evidence: a note' + sep + 'We must HOLD', initial);
      check('layout_boundaries', opening + sep + 'Final correction:' + sep + 'We must HOLD', 'HOLD');
    }
  }
  assert.equal(failures.length, 0, JSON.stringify(failures.slice(0, 6)));
  return counts;
}

// Optional cross-check. Collect the reports that the entire message
// suite checks against explicit answers, then reflow each space in turn.
// This pass includes already wrapped reports. It runs outside the routine
// test count to avoid counting the same baseline as another trial.
function checkAllReports() {
  const grader = require('../tasks/blind-review-packet/tests/bridge-grade.cjs');
  const reports = new Map();
  require('./test_messages.cjs')({...grader, recommendation(report) {
    const result = grader.recommendation(report);
    reports.set(report, result);
    return result;
  }});
  let positions = 0;
  for (const [report, expected] of reports) {
    for (const {index} of report.matchAll(/(?<=\S) (?=\S)/g)) {
      const wrapped = report.slice(0, index) + '\n' + report.slice(index + 1);
      assert.equal(grader.recommendation(wrapped), expected, wrapped);
      positions++;
    }
  }
  return {reports: reports.size, positions};
}

module.exports = checkWrapping;
if (require.main === module) {
  const {recommendation} = require('../tasks/blind-review-packet/tests/recommendation.cjs');
  console.log(process.argv.includes('--all') ? checkAllReports() : checkWrapping(recommendation));
}
