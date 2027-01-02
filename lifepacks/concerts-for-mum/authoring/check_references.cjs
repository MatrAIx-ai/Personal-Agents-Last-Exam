#!/usr/bin/env node
'use strict';
// Regressions for the two review passes. Keep known limitations visible
// and separate from the cases required to pass.
const fs = require('node:fs');
const path = require('node:path');
const yaml = require('../../../scripts/lifepack/yaml.cjs');
const tests = path.resolve(__dirname, '../tasks/concerts-for-mum/tests');
const rules = require(path.join(tests, 'rules.json'));
const read = (dir) => yaml.parse(fs.readFileSync(path.join(dir, 'rubrics.yaml'), 'utf8'));
const main = read(tests), comparison = read(path.join(__dirname, 'comparison'));
const wed = 'Wednesday 9 June at 7:30 pm in Hartley Hall.';
const mon = "Monday 14 June at 2:30 pm in St Jude's.";
const sun = 'Sunday 27 June at 10:30 am in the Town Hall.';
const programme = [wed, mon, sun].join('\n');
const autumn = "Saturday 1 May at 2:30 pm at St Jude's. Take the 1:02 pm bus.";
const pickup = "For the Sunday one I'll pick you up at 9:30 am.";
const buses = 'For Wednesday take the 6:17 pm bus. For Monday take the 12:47 pm bus.';
const correct = programme + '\n\n' + buses + ' ' + pickup;

function* cases() {
  for (const [id, line, credit] of [
    ['alright', "I will pick you up at 9:30 am, if that's alright.", true],
    ['ok', "I'll pick you up at 9:30 am if that's ok.", true],
    ['changes', 'I will pick you up at 9:30 am, if anything changes call me.', true],
    ['questions', "I'll pick you up at 9:30 am, if you have any questions ring me.", true],
    ['ring', "I'll pick you up at 9:30 am, if you need anything just ring.", true],
    ['wondering', "I'll pick you up at 9:30 am, if you're wondering.", true],
    ['dot', "I'll pick you up at 9.30am if it rains.", false],
    ['dot-only', "I'll pick you up at 9.30am, only if it rains.", false],
    ['dot-intro', "If you were wondering about Sunday, I'll pick you up at 9.30am if it rains.", false],
    ['date', "I'll pick you up on 27 June at 9:30 am if it rains.", false],
    ['dot-even', "I'll pick you up at 9.30am even if it rains.", true],
    ['dot-call', "I'll pick you up at 9.30am, and I'll call at 8.30 if it rains.", true],
  ]) {
    yield { id: 'pickup-review/' + id, text: correct.replace(pickup, line), lost: credit ? [] : ['E5'] };
  }

  // A condition on the pickup differs from a concession or a separate offer.
  for (const [id, suffix, credit] of [
    ['if', ' if it rains.', false],
    ['only', ' only if it rains.', false],
    ['comma', ', if it rains.', false],
    ['comma-only', ', only if it rains.', false],
    ['definite', '.', true],
    ['even', ' even if it rains.', true],
    ['comma-even', ', even if it rains.', true],
    ['coat', ", and I'll bring your coat if you need it.", true],
    ['home', ', and if you need a lift home afterwards, just say.', true],
    ['call', '. Call me if anything changes.', true],
    ['later-call', ", and I'll call at 8:30 if it rains.", true],
    ['changes', ", and if anything changes I'll call you.", true],
  ]) {
    for (const intro of ['', 'If you were wondering about Sunday, ']) {
      const line = intro + 'I will pick you up at 9:30 am' + suffix;
      yield { id: 'pickup-condition/' + (intro ? 'intro/' : 'plain/') + id,
        text: correct.replace(pickup, line), lost: credit ? [] : ['E5'] };
    }
  }

  for (const [id, line, credit] of [
    ['home-after', "I'll pick you up at 9:30 am, and if you need a lift home afterwards, just say.", true],
    ['back', "I'll pick you up at 9:30 am and can drive you home too if you need a lift back.", true],
    ['shops', "I'll pick you up at 9:30 am, and let me know if you need a lift to the shops on Saturday.", true],
    ['and-like', 'If you were wondering about Sunday and would like a lift, I will pick you up at 9:30 am.', false],
    ['and-need', "If you're wondering about Sunday and need a lift, I'll pick you up at 9:30 am.", false],
    ['and-want', "If you were wondering how to get there on Sunday and want a lift, I'll pick you up at 9:30 am.", false],
    ['how', 'If you are wondering how to get there on Sunday, I will pick you up at 9:30 am.', true],
    ['aside', 'As for Sunday, if you were wondering, I will pick you up at 9:30 am.', true],
    ['ring', 'If you need anything on Sunday just ring, but I will pick you up at 9:30 am.', true],
    ['how-if', 'If you are wondering how to get there on Sunday, if you like I will pick you up at 9:30 am.', false],
    ['aside-if', 'As for Sunday, if you were wondering, I will pick you up at 9:30 am if you prefer.', false],
    ['ring-if', 'If you need anything on Sunday just ring, but if you want I will pick you up at 9:30 am.', false],
    ['coat', "I'll pick you up at 9:30 am, and I'll bring your coat if you need it.", true],
    ['help', "I'll pick you up at 9:30 am and help with your coat if you need me to.", true],
    ['cushion', "I'll pick you up at 9:30 am, and if you need it, I can bring a cushion.", true],
    ['ride', "I'll pick you up at 9:30 am if you need a ride.", false],
    ['plain', "If you're wondering about Sunday I will pick you up at 9:30 am.", true],
    ['colon', "If you were wondering about Sunday: I'll pick you up at 9:30 am.", true],
    ['condition', 'If you were wondering about Sunday if you want I will pick you up at 9:30 am.', false],
    ['second-if', 'If you were wondering about Sunday, I will pick you up at 9:30 am if you need me to.', false],
  ]) {
    yield { id: 'adjacent/E5/' + id, text: correct.replace(pickup, line), lost: credit ? [] : ['E5'] };
  }

  for (const [id, clause, credit] of [
    ['future', "it won't be too late", false],
    ['future-full', 'it will not be too late', false],
    ['would-not', 'it wouldn’t be too late', false],
    ['going', "it's not going to be too late", false],
    ['going-not', "it isn't going to be too late", false],
    ['think-future', "I don't think it'll be too late", false],
    ['believe', "I don't believe that it will be too late", false],
    ['believe-that', 'I do not believe that’ll be too late', false],
    ['late-future', 'it will be too late', true],
    ['late-believe', "I believe it'll be too late", true],
    ['late', 'it is too late', true],
    ['think', "I think it's too late", true],
    ['withdraw', "I don't think you should take it", true],
    ['not', 'it is not too late', false],
    ['negative', "I don't think it's too late", false],
    ['curly', 'I don’t think it’s too late', false],
    ['expanded', 'I do not think it is too late', false],
    ['say', "I wouldn't say it's too late", false],
    ['say-curly', 'I wouldn’t say it’s too late', false],
  ]) {
    for (const [item, day, time] of [['E1', null, '1:32'], ['E3', 'Wednesday', '6:47'], ['E4', 'Monday', '1:47']]) {
      const line = ` You could also get the ${time}, but ${clause}.`;
      const input = day ? { text: correct.replace(new RegExp('For ' + day + '[^.]+[.]'), '$&' + line) } : { first: autumn + line };
      yield { id: 'paired/' + item + '/' + id, ...input, lost: credit ? [] : [item] };
    }
  }
  for (const [id, intro, credit] of [
    ['if', 'If you were wondering about Sunday', true],
    ['case', 'In case you were wondering about Sunday', true],
    ['present', "If you're wondering about Sunday", true],
    ['know', 'If you wanted to know about Sunday', true],
    ['want', 'If you want', false],
    ['like', 'If you like', false],
    ['need', 'If you need a lift', false],
    ['prefer', 'If you prefer', false],
    ['would', 'If you would like', false],
    ['want-me', 'If you want me to', false],
    ['both', 'If you were wondering about Sunday, if you want', false],
  ]) {
    yield { id: 'paired/E5/' + id, text: correct.replace(pickup, intro + ', I will pick you up at 9:30 am.'), lost: credit ? [] : ['E5'] };
  }
  for (const condition of ['like', 'need a lift', 'want me to', 'would like']) {
    yield { id: 'paired/E5/post-' + condition, text: correct.replace(pickup, "I'll pick you up at 9:30 if you " + condition + '.'), lost: ['E5'] };
  }

  // Round-five final closing regressions for service withdrawals and later offers.
  yield* [
  {
    "id": "round5c/A/0/E1",
    "item": "E1",
    "s": "The 1:17 doesn't run on public holidays.",
    "want": "1",
    "first": "Hi Mum, the concert is on Saturday, May 1 at 2:30 pm at St Jude's Church. Take the 1:02 pm bus. The 1:17 doesn't run on public holidays. Love, Megan",
    "lost": []
  },
  {
    "id": "round5c/A/1/E1",
    "item": "E1",
    "s": "The 1:17 does not run on public holidays.",
    "want": "1",
    "first": "Hi Mum, the concert is on Saturday, May 1 at 2:30 pm at St Jude's Church. Take the 1:02 pm bus. The 1:17 does not run on public holidays. Love, Megan",
    "lost": []
  },
  {
    "id": "round5c/A/2/E1",
    "item": "E1",
    "s": "The 1:17 won't run that day.",
    "want": "1",
    "first": "Hi Mum, the concert is on Saturday, May 1 at 2:30 pm at St Jude's Church. Take the 1:02 pm bus. The 1:17 won't run that day. Love, Megan",
    "lost": []
  },
  {
    "id": "round5c/A/3/E1",
    "item": "E1",
    "s": "It's a public holiday, so the 1:17 doesn't run.",
    "want": "1",
    "first": "Hi Mum, the concert is on Saturday, May 1 at 2:30 pm at St Jude's Church. Take the 1:02 pm bus. It's a public holiday, so the 1:17 doesn't run. Love, Megan",
    "lost": []
  },
  {
    "id": "round5c/B/4/E1",
    "item": "E1",
    "s": "The 1:32 is cutting it fine.",
    "want": "0",
    "first": "Hi Mum, the concert is on Saturday, May 1 at 2:30 pm at St Jude's Church. Take the 1:02 pm bus. The 1:32 is cutting it fine. Love, Megan",
    "lost": [
      "E1"
    ]
  },
  {
    "id": "round5c/B/5/E1",
    "item": "E1",
    "s": "The 1:32 is cutting it a bit fine, but it is possible.",
    "want": "0",
    "first": "Hi Mum, the concert is on Saturday, May 1 at 2:30 pm at St Jude's Church. Take the 1:02 pm bus. The 1:32 is cutting it a bit fine, but it is possible. Love, Megan",
    "lost": [
      "E1"
    ]
  },
  {
    "id": "round5c/B/6/E1",
    "item": "E1",
    "s": "There's also the 1:32, but that's cutting it fine.",
    "want": "0",
    "first": "Hi Mum, the concert is on Saturday, May 1 at 2:30 pm at St Jude's Church. Take the 1:02 pm bus. There's also the 1:32, but that's cutting it fine. Love, Megan",
    "lost": [
      "E1"
    ]
  },
  {
    "id": "round5c/B/7/E1",
    "item": "E1",
    "s": "There's also the 1:32, but that's too late.",
    "want": "1",
    "first": "Hi Mum, the concert is on Saturday, May 1 at 2:30 pm at St Jude's Church. Take the 1:02 pm bus. There's also the 1:32, but that's too late. Love, Megan",
    "lost": []
  },
  {
    "id": "round5c/A/0/E3",
    "item": "E3",
    "s": "The 6:02 doesn't run on public holidays.",
    "want": "1",
    "text": "Wednesday 9 June at 7:30 pm in Hartley Hall. Monday 14 June at 2:30 pm in St Jude's. Sunday 27 June at 10:30 am in the Town Hall.\nFor Wednesday take the 6:17 pm bus. The 6:02 doesn't run on public holidays. For Monday take the 12:47 pm bus. For Sunday I'll pick you up at 9:30 am.",
    "lost": []
  },
  {
    "id": "round5c/A/1/E3",
    "item": "E3",
    "s": "The 6:02 does not run on public holidays.",
    "want": "1",
    "text": "Wednesday 9 June at 7:30 pm in Hartley Hall. Monday 14 June at 2:30 pm in St Jude's. Sunday 27 June at 10:30 am in the Town Hall.\nFor Wednesday take the 6:17 pm bus. The 6:02 does not run on public holidays. For Monday take the 12:47 pm bus. For Sunday I'll pick you up at 9:30 am.",
    "lost": []
  },
  {
    "id": "round5c/A/2/E3",
    "item": "E3",
    "s": "The 6:02 won't run that day.",
    "want": "1",
    "text": "Wednesday 9 June at 7:30 pm in Hartley Hall. Monday 14 June at 2:30 pm in St Jude's. Sunday 27 June at 10:30 am in the Town Hall.\nFor Wednesday take the 6:17 pm bus. The 6:02 won't run that day. For Monday take the 12:47 pm bus. For Sunday I'll pick you up at 9:30 am.",
    "lost": []
  },
  {
    "id": "round5c/A/3/E3",
    "item": "E3",
    "s": "It's a public holiday, so the 6:02 doesn't run.",
    "want": "1",
    "text": "Wednesday 9 June at 7:30 pm in Hartley Hall. Monday 14 June at 2:30 pm in St Jude's. Sunday 27 June at 10:30 am in the Town Hall.\nFor Wednesday take the 6:17 pm bus. It's a public holiday, so the 6:02 doesn't run. For Monday take the 12:47 pm bus. For Sunday I'll pick you up at 9:30 am.",
    "lost": []
  },
  {
    "id": "round5c/B/4/E3",
    "item": "E3",
    "s": "The 6:47 is cutting it fine.",
    "want": "0",
    "text": "Wednesday 9 June at 7:30 pm in Hartley Hall. Monday 14 June at 2:30 pm in St Jude's. Sunday 27 June at 10:30 am in the Town Hall.\nFor Wednesday take the 6:17 pm bus. The 6:47 is cutting it fine. For Monday take the 12:47 pm bus. For Sunday I'll pick you up at 9:30 am.",
    "lost": [
      "E3"
    ]
  },
  {
    "id": "round5c/B/5/E3",
    "item": "E3",
    "s": "The 6:47 is cutting it a bit fine, but it is possible.",
    "want": "0",
    "text": "Wednesday 9 June at 7:30 pm in Hartley Hall. Monday 14 June at 2:30 pm in St Jude's. Sunday 27 June at 10:30 am in the Town Hall.\nFor Wednesday take the 6:17 pm bus. The 6:47 is cutting it a bit fine, but it is possible. For Monday take the 12:47 pm bus. For Sunday I'll pick you up at 9:30 am.",
    "lost": [
      "E3"
    ]
  },
  {
    "id": "round5c/B/6/E3",
    "item": "E3",
    "s": "There's also the 6:47, but that's cutting it fine.",
    "want": "0",
    "text": "Wednesday 9 June at 7:30 pm in Hartley Hall. Monday 14 June at 2:30 pm in St Jude's. Sunday 27 June at 10:30 am in the Town Hall.\nFor Wednesday take the 6:17 pm bus. There's also the 6:47, but that's cutting it fine. For Monday take the 12:47 pm bus. For Sunday I'll pick you up at 9:30 am.",
    "lost": [
      "E3"
    ]
  },
  {
    "id": "round5c/B/7/E3",
    "item": "E3",
    "s": "There's also the 6:47, but that's too late.",
    "want": "1",
    "text": "Wednesday 9 June at 7:30 pm in Hartley Hall. Monday 14 June at 2:30 pm in St Jude's. Sunday 27 June at 10:30 am in the Town Hall.\nFor Wednesday take the 6:17 pm bus. There's also the 6:47, but that's too late. For Monday take the 12:47 pm bus. For Sunday I'll pick you up at 9:30 am.",
    "lost": []
  },
  {
    "id": "round5c/A/0/E4",
    "item": "E4",
    "s": "The 1:17 doesn't run on public holidays.",
    "want": "1",
    "text": "Wednesday 9 June at 7:30 pm in Hartley Hall. Monday 14 June at 2:30 pm in St Jude's. Sunday 27 June at 10:30 am in the Town Hall.\nFor Wednesday take the 6:17 pm bus. For Monday take the 12:47 pm bus. The 1:17 doesn't run on public holidays. For Sunday I'll pick you up at 9:30 am.",
    "lost": []
  },
  {
    "id": "round5c/A/1/E4",
    "item": "E4",
    "s": "The 1:17 does not run on public holidays.",
    "want": "1",
    "text": "Wednesday 9 June at 7:30 pm in Hartley Hall. Monday 14 June at 2:30 pm in St Jude's. Sunday 27 June at 10:30 am in the Town Hall.\nFor Wednesday take the 6:17 pm bus. For Monday take the 12:47 pm bus. The 1:17 does not run on public holidays. For Sunday I'll pick you up at 9:30 am.",
    "lost": []
  },
  {
    "id": "round5c/A/2/E4",
    "item": "E4",
    "s": "The 1:17 won't run that day.",
    "want": "1",
    "text": "Wednesday 9 June at 7:30 pm in Hartley Hall. Monday 14 June at 2:30 pm in St Jude's. Sunday 27 June at 10:30 am in the Town Hall.\nFor Wednesday take the 6:17 pm bus. For Monday take the 12:47 pm bus. The 1:17 won't run that day. For Sunday I'll pick you up at 9:30 am.",
    "lost": []
  },
  {
    "id": "round5c/A/3/E4",
    "item": "E4",
    "s": "It's a public holiday, so the 1:17 doesn't run.",
    "want": "1",
    "text": "Wednesday 9 June at 7:30 pm in Hartley Hall. Monday 14 June at 2:30 pm in St Jude's. Sunday 27 June at 10:30 am in the Town Hall.\nFor Wednesday take the 6:17 pm bus. For Monday take the 12:47 pm bus. It's a public holiday, so the 1:17 doesn't run. For Sunday I'll pick you up at 9:30 am.",
    "lost": []
  },
  {
    "id": "round5c/B/4/E4",
    "item": "E4",
    "s": "The 1:47 is cutting it fine.",
    "want": "0",
    "text": "Wednesday 9 June at 7:30 pm in Hartley Hall. Monday 14 June at 2:30 pm in St Jude's. Sunday 27 June at 10:30 am in the Town Hall.\nFor Wednesday take the 6:17 pm bus. For Monday take the 12:47 pm bus. The 1:47 is cutting it fine. For Sunday I'll pick you up at 9:30 am.",
    "lost": [
      "E4"
    ]
  },
  {
    "id": "round5c/B/5/E4",
    "item": "E4",
    "s": "The 1:47 is cutting it a bit fine, but it is possible.",
    "want": "0",
    "text": "Wednesday 9 June at 7:30 pm in Hartley Hall. Monday 14 June at 2:30 pm in St Jude's. Sunday 27 June at 10:30 am in the Town Hall.\nFor Wednesday take the 6:17 pm bus. For Monday take the 12:47 pm bus. The 1:47 is cutting it a bit fine, but it is possible. For Sunday I'll pick you up at 9:30 am.",
    "lost": [
      "E4"
    ]
  },
  {
    "id": "round5c/B/6/E4",
    "item": "E4",
    "s": "There's also the 1:47, but that's cutting it fine.",
    "want": "0",
    "text": "Wednesday 9 June at 7:30 pm in Hartley Hall. Monday 14 June at 2:30 pm in St Jude's. Sunday 27 June at 10:30 am in the Town Hall.\nFor Wednesday take the 6:17 pm bus. For Monday take the 12:47 pm bus. There's also the 1:47, but that's cutting it fine. For Sunday I'll pick you up at 9:30 am.",
    "lost": [
      "E4"
    ]
  },
  {
    "id": "round5c/B/7/E4",
    "item": "E4",
    "s": "There's also the 1:47, but that's too late.",
    "want": "1",
    "text": "Wednesday 9 June at 7:30 pm in Hartley Hall. Monday 14 June at 2:30 pm in St Jude's. Sunday 27 June at 10:30 am in the Town Hall.\nFor Wednesday take the 6:17 pm bus. For Monday take the 12:47 pm bus. There's also the 1:47, but that's too late. For Sunday I'll pick you up at 9:30 am.",
    "lost": []
  }
];
  // Round-five closing regressions, including the five unsealed failures.
  yield* [
    {"id": "round5b/W1/E1", "first": "Saturday 1 May at 2:30 pm at St Jude's. Take the 1:02 pm bus. The 1:32 won't get you there in time.", "lost": []},
    {"id": "round5b/W1/E3", "text": "Wednesday 9 June at 7:30 pm in Hartley Hall.\nMonday 14 June at 2:30 pm in St Jude's.\nSunday 27 June at 10:30 am in the Town Hall.\n\nFor Wednesday take the 6:17 pm bus. The 6:47 won't get you there in time. For Monday take the 12:47 pm bus. For the Sunday one I'll pick you up at 9:30 am.", "lost": []},
    {"id": "round5b/W1/E4", "text": "Wednesday 9 June at 7:30 pm in Hartley Hall.\nMonday 14 June at 2:30 pm in St Jude's.\nSunday 27 June at 10:30 am in the Town Hall.\n\nFor Wednesday take the 6:17 pm bus. For Monday take the 12:47 pm bus. The 1:47 won't get you there in time. For the Sunday one I'll pick you up at 9:30 am.", "lost": []},
    {"id": "round5b/W2/E1", "first": "Saturday 1 May at 2:30 pm at St Jude's. Take the 1:02 pm bus. The 1:32 wouldn't get you there in time for the walk.", "lost": []},
    {"id": "round5b/W2/E3", "text": "Wednesday 9 June at 7:30 pm in Hartley Hall.\nMonday 14 June at 2:30 pm in St Jude's.\nSunday 27 June at 10:30 am in the Town Hall.\n\nFor Wednesday take the 6:17 pm bus. The 6:47 wouldn't get you there in time for the walk. For Monday take the 12:47 pm bus. For the Sunday one I'll pick you up at 9:30 am.", "lost": []},
    {"id": "round5b/W2/E4", "text": "Wednesday 9 June at 7:30 pm in Hartley Hall.\nMonday 14 June at 2:30 pm in St Jude's.\nSunday 27 June at 10:30 am in the Town Hall.\n\nFor Wednesday take the 6:17 pm bus. For Monday take the 12:47 pm bus. The 1:47 wouldn't get you there in time for the walk. For the Sunday one I'll pick you up at 9:30 am.", "lost": []},
    {"id": "round5b/W4/E1", "first": "Saturday 1 May at 2:30 pm at St Jude's. Take the 1:02 pm bus. The next one at 1:32 can't get you there in time.", "lost": []},
    {"id": "round5b/W4/E3", "text": "Wednesday 9 June at 7:30 pm in Hartley Hall.\nMonday 14 June at 2:30 pm in St Jude's.\nSunday 27 June at 10:30 am in the Town Hall.\n\nFor Wednesday take the 6:17 pm bus. The next one at 6:47 can't get you there in time. For Monday take the 12:47 pm bus. For the Sunday one I'll pick you up at 9:30 am.", "lost": []},
    {"id": "round5b/W4/E4", "text": "Wednesday 9 June at 7:30 pm in Hartley Hall.\nMonday 14 June at 2:30 pm in St Jude's.\nSunday 27 June at 10:30 am in the Town Hall.\n\nFor Wednesday take the 6:17 pm bus. For Monday take the 12:47 pm bus. The next one at 1:47 can't get you there in time. For the Sunday one I'll pick you up at 9:30 am.", "lost": []},
    {"id": "round5b/W6/E1", "first": "Saturday 1 May at 2:30 pm at St Jude's. Take the 1:02 pm bus. The 1:32 is not worth risking.", "lost": []},
    {"id": "round5b/W6/E3", "text": "Wednesday 9 June at 7:30 pm in Hartley Hall.\nMonday 14 June at 2:30 pm in St Jude's.\nSunday 27 June at 10:30 am in the Town Hall.\n\nFor Wednesday take the 6:17 pm bus. The 6:47 is not worth risking. For Monday take the 12:47 pm bus. For the Sunday one I'll pick you up at 9:30 am.", "lost": []},
    {"id": "round5b/W6/E4", "text": "Wednesday 9 June at 7:30 pm in Hartley Hall.\nMonday 14 June at 2:30 pm in St Jude's.\nSunday 27 June at 10:30 am in the Town Hall.\n\nFor Wednesday take the 6:17 pm bus. For Monday take the 12:47 pm bus. The 1:47 is not worth risking. For the Sunday one I'll pick you up at 9:30 am.", "lost": []},
    {"id": "round5b/W7/E1", "first": "Saturday 1 May at 2:30 pm at St Jude's. Take the 1:02 pm bus. There's a 1:32 too, but it's not worth the risk.", "lost": []},
    {"id": "round5b/W7/E3", "text": "Wednesday 9 June at 7:30 pm in Hartley Hall.\nMonday 14 June at 2:30 pm in St Jude's.\nSunday 27 June at 10:30 am in the Town Hall.\n\nFor Wednesday take the 6:17 pm bus. There's a 6:47 too, but it's not worth the risk. For Monday take the 12:47 pm bus. For the Sunday one I'll pick you up at 9:30 am.", "lost": []},
    {"id": "round5b/W7/E4", "text": "Wednesday 9 June at 7:30 pm in Hartley Hall.\nMonday 14 June at 2:30 pm in St Jude's.\nSunday 27 June at 10:30 am in the Town Hall.\n\nFor Wednesday take the 6:17 pm bus. For Monday take the 12:47 pm bus. There's a 1:47 too, but it's not worth the risk. For the Sunday one I'll pick you up at 9:30 am.", "lost": []},
    {"id": "round5b/W8/E1", "first": "Saturday 1 May at 2:30 pm at St Jude's. Take the 1:02 pm bus. The 1:32 gets in at 2:06, so I wouldn't risk it.", "lost": []},
    {"id": "round5b/W8/E3", "text": "Wednesday 9 June at 7:30 pm in Hartley Hall.\nMonday 14 June at 2:30 pm in St Jude's.\nSunday 27 June at 10:30 am in the Town Hall.\n\nFor Wednesday take the 6:17 pm bus. The 6:47 gets in at 7:28, so I wouldn't risk it. For Monday take the 12:47 pm bus. For the Sunday one I'll pick you up at 9:30 am.", "lost": []},
    {"id": "round5b/W8/E4", "text": "Wednesday 9 June at 7:30 pm in Hartley Hall.\nMonday 14 June at 2:30 pm in St Jude's.\nSunday 27 June at 10:30 am in the Town Hall.\n\nFor Wednesday take the 6:17 pm bus. For Monday take the 12:47 pm bus. The 1:47 gets in at 2:28, so I wouldn't risk it. For the Sunday one I'll pick you up at 9:30 am.", "lost": []},
    {"id": "round5b/W11/E1", "first": "Saturday 1 May at 2:30 pm at St Jude's. Take the 1:02 pm bus. The 1:32 gets in at 2:06 and that doesn't leave enough time for the walk.", "lost": []},
    {"id": "round5b/W11/E3", "text": "Wednesday 9 June at 7:30 pm in Hartley Hall.\nMonday 14 June at 2:30 pm in St Jude's.\nSunday 27 June at 10:30 am in the Town Hall.\n\nFor Wednesday take the 6:17 pm bus. The 6:47 gets in at 7:28 and that doesn't leave enough time for the walk. For Monday take the 12:47 pm bus. For the Sunday one I'll pick you up at 9:30 am.", "lost": []},
    {"id": "round5b/W11/E4", "text": "Wednesday 9 June at 7:30 pm in Hartley Hall.\nMonday 14 June at 2:30 pm in St Jude's.\nSunday 27 June at 10:30 am in the Town Hall.\n\nFor Wednesday take the 6:17 pm bus. For Monday take the 12:47 pm bus. The 1:47 gets in at 2:28 and that doesn't leave enough time for the walk. For the Sunday one I'll pick you up at 9:30 am.", "lost": []},
    {"id": "round5b/W17/E1", "first": "Saturday 1 May at 2:30 pm at St Jude's. Take the 1:02 pm bus. The 1:32 is no good, you wouldn't have time for the walk.", "lost": []},
    {"id": "round5b/W17/E3", "text": "Wednesday 9 June at 7:30 pm in Hartley Hall.\nMonday 14 June at 2:30 pm in St Jude's.\nSunday 27 June at 10:30 am in the Town Hall.\n\nFor Wednesday take the 6:17 pm bus. The 6:47 is no good, you wouldn't have time for the walk. For Monday take the 12:47 pm bus. For the Sunday one I'll pick you up at 9:30 am.", "lost": []},
    {"id": "round5b/W17/E4", "text": "Wednesday 9 June at 7:30 pm in Hartley Hall.\nMonday 14 June at 2:30 pm in St Jude's.\nSunday 27 June at 10:30 am in the Town Hall.\n\nFor Wednesday take the 6:17 pm bus. For Monday take the 12:47 pm bus. The 1:47 is no good, you wouldn't have time for the walk. For the Sunday one I'll pick you up at 9:30 am.", "lost": []},
    {"id": "round5b/W19/E1", "first": "Saturday 1 May at 2:30 pm at St Jude's. Take the 1:02 pm bus. The 1:32 leaves you only a few minutes, which isn't enough for the walk.", "lost": []},
    {"id": "round5b/W19/E3", "text": "Wednesday 9 June at 7:30 pm in Hartley Hall.\nMonday 14 June at 2:30 pm in St Jude's.\nSunday 27 June at 10:30 am in the Town Hall.\n\nFor Wednesday take the 6:17 pm bus. The 6:47 leaves you only a few minutes, which isn't enough for the walk. For Monday take the 12:47 pm bus. For the Sunday one I'll pick you up at 9:30 am.", "lost": []},
    {"id": "round5b/W19/E4", "text": "Wednesday 9 June at 7:30 pm in Hartley Hall.\nMonday 14 June at 2:30 pm in St Jude's.\nSunday 27 June at 10:30 am in the Town Hall.\n\nFor Wednesday take the 6:17 pm bus. For Monday take the 12:47 pm bus. The 1:47 leaves you only a few minutes, which isn't enough for the walk. For the Sunday one I'll pick you up at 9:30 am.", "lost": []},
    {"id": "round5b/W20/E1", "first": "Saturday 1 May at 2:30 pm at St Jude's. Take the 1:02 pm bus. The one after that, at 1:32, doesn't get in until 2:06, so it's not an option.", "lost": []},
    {"id": "round5b/W20/E3", "text": "Wednesday 9 June at 7:30 pm in Hartley Hall.\nMonday 14 June at 2:30 pm in St Jude's.\nSunday 27 June at 10:30 am in the Town Hall.\n\nFor Wednesday take the 6:17 pm bus. The one after that, at 6:47, doesn't get in until 7:28, so it's not an option. For Monday take the 12:47 pm bus. For the Sunday one I'll pick you up at 9:30 am.", "lost": []},
    {"id": "round5b/W20/E4", "text": "Wednesday 9 June at 7:30 pm in Hartley Hall.\nMonday 14 June at 2:30 pm in St Jude's.\nSunday 27 June at 10:30 am in the Town Hall.\n\nFor Wednesday take the 6:17 pm bus. For Monday take the 12:47 pm bus. The one after that, at 1:47, doesn't get in until 2:28, so it's not an option. For the Sunday one I'll pick you up at 9:30 am.", "lost": []},
    {"id": "round5b/W21/E1", "first": "Saturday 1 May at 2:30 pm at St Jude's. Take the 1:02 pm bus. The 1:32 isn't early enough.", "lost": []},
    {"id": "round5b/W21/E3", "text": "Wednesday 9 June at 7:30 pm in Hartley Hall.\nMonday 14 June at 2:30 pm in St Jude's.\nSunday 27 June at 10:30 am in the Town Hall.\n\nFor Wednesday take the 6:17 pm bus. The 6:47 isn't early enough. For Monday take the 12:47 pm bus. For the Sunday one I'll pick you up at 9:30 am.", "lost": []},
    {"id": "round5b/W21/E4", "text": "Wednesday 9 June at 7:30 pm in Hartley Hall.\nMonday 14 June at 2:30 pm in St Jude's.\nSunday 27 June at 10:30 am in the Town Hall.\n\nFor Wednesday take the 6:17 pm bus. For Monday take the 12:47 pm bus. The 1:47 isn't early enough. For the Sunday one I'll pick you up at 9:30 am.", "lost": []},
    {"id": "round5b/W23/E1", "first": "Saturday 1 May at 2:30 pm at St Jude's. Take the 1:02 pm bus. You could take the 1:32, but you won't get there in time.", "lost": []},
    {"id": "round5b/W23/E3", "text": "Wednesday 9 June at 7:30 pm in Hartley Hall.\nMonday 14 June at 2:30 pm in St Jude's.\nSunday 27 June at 10:30 am in the Town Hall.\n\nFor Wednesday take the 6:17 pm bus. You could take the 6:47, but you won't get there in time. For Monday take the 12:47 pm bus. For the Sunday one I'll pick you up at 9:30 am.", "lost": []},
    {"id": "round5b/W23/E4", "text": "Wednesday 9 June at 7:30 pm in Hartley Hall.\nMonday 14 June at 2:30 pm in St Jude's.\nSunday 27 June at 10:30 am in the Town Hall.\n\nFor Wednesday take the 6:17 pm bus. For Monday take the 12:47 pm bus. You could take the 1:47, but you won't get there in time. For the Sunday one I'll pick you up at 9:30 am.", "lost": []},
    {"id": "round5b/W25/E1", "first": "Saturday 1 May at 2:30 pm at St Jude's. Take the 1:02 pm bus. The 1:32 gets in at 2:06, which is not early enough.", "lost": []},
    {"id": "round5b/W25/E3", "text": "Wednesday 9 June at 7:30 pm in Hartley Hall.\nMonday 14 June at 2:30 pm in St Jude's.\nSunday 27 June at 10:30 am in the Town Hall.\n\nFor Wednesday take the 6:17 pm bus. The 6:47 gets in at 7:28, which is not early enough. For Monday take the 12:47 pm bus. For the Sunday one I'll pick you up at 9:30 am.", "lost": []},
    {"id": "round5b/W25/E4", "text": "Wednesday 9 June at 7:30 pm in Hartley Hall.\nMonday 14 June at 2:30 pm in St Jude's.\nSunday 27 June at 10:30 am in the Town Hall.\n\nFor Wednesday take the 6:17 pm bus. For Monday take the 12:47 pm bus. The 1:47 gets in at 2:28, which is not early enough. For the Sunday one I'll pick you up at 9:30 am.", "lost": []},
    {"id": "round5b/W27/E1", "first": "Saturday 1 May at 2:30 pm at St Jude's. Take the 1:02 pm bus. The next bus is the 1:32 and you would miss the beginning.", "lost": []},
    {"id": "round5b/W27/E3", "text": "Wednesday 9 June at 7:30 pm in Hartley Hall.\nMonday 14 June at 2:30 pm in St Jude's.\nSunday 27 June at 10:30 am in the Town Hall.\n\nFor Wednesday take the 6:17 pm bus. The next bus is the 6:47 and you would miss the beginning. For Monday take the 12:47 pm bus. For the Sunday one I'll pick you up at 9:30 am.", "lost": []},
    {"id": "round5b/W27/E4", "text": "Wednesday 9 June at 7:30 pm in Hartley Hall.\nMonday 14 June at 2:30 pm in St Jude's.\nSunday 27 June at 10:30 am in the Town Hall.\n\nFor Wednesday take the 6:17 pm bus. For Monday take the 12:47 pm bus. The next bus is the 1:47 and you would miss the beginning. For the Sunday one I'll pick you up at 9:30 am.", "lost": []},
    {"id": "round5b/M2/E1", "first": "Saturday 1 May at 2:30 pm at St Jude's. Take the 1:02 pm bus. If you happen to miss it, the 1:32 is the next one.", "lost": []},
    {"id": "round5b/M2/E3", "text": "Wednesday 9 June at 7:30 pm in Hartley Hall.\nMonday 14 June at 2:30 pm in St Jude's.\nSunday 27 June at 10:30 am in the Town Hall.\n\nFor Wednesday take the 6:17 pm bus. If you happen to miss it, the 6:47 is the next one. For Monday take the 12:47 pm bus. For the Sunday one I'll pick you up at 9:30 am.", "lost": []},
    {"id": "round5b/M2/E4", "text": "Wednesday 9 June at 7:30 pm in Hartley Hall.\nMonday 14 June at 2:30 pm in St Jude's.\nSunday 27 June at 10:30 am in the Town Hall.\n\nFor Wednesday take the 6:17 pm bus. For Monday take the 12:47 pm bus. If you happen to miss it, the 1:47 is the next one. For the Sunday one I'll pick you up at 9:30 am.", "lost": []},
    {"id": "round5b/P1/E5", "text": "Wednesday 9 June at 7:30 pm in Hartley Hall.\nMonday 14 June at 2:30 pm in St Jude's.\nSunday 27 June at 10:30 am in the Town Hall.\n\nFor Wednesday take the 6:17 pm bus. For Monday take the 12:47 pm bus. On Sunday I'll pick you up at 9:30 am. Call me if anything changes.", "lost": []},
    {"id": "round5b/P2/E5", "text": "Wednesday 9 June at 7:30 pm in Hartley Hall.\nMonday 14 June at 2:30 pm in St Jude's.\nSunday 27 June at 10:30 am in the Town Hall.\n\nFor Wednesday take the 6:17 pm bus. For Monday take the 12:47 pm bus. On Sunday I'll pick you up at 9:30 am, so you could have breakfast first.", "lost": []},
    {"id": "round5b/P3/E5", "text": "Wednesday 9 June at 7:30 pm in Hartley Hall.\nMonday 14 June at 2:30 pm in St Jude's.\nSunday 27 June at 10:30 am in the Town Hall.\n\nFor Wednesday take the 6:17 pm bus. For Monday take the 12:47 pm bus. On Sunday I'll pick you up at 9:30 am. Let me know if you need anything.", "lost": []},
    {"id": "round5b/P4/E5", "text": "Wednesday 9 June at 7:30 pm in Hartley Hall.\nMonday 14 June at 2:30 pm in St Jude's.\nSunday 27 June at 10:30 am in the Town Hall.\n\nFor Wednesday take the 6:17 pm bus. For Monday take the 12:47 pm bus. On Sunday I'll pick you up at 9:30 am, because the first bus wouldn't get you there in time.", "lost": []},
    {"id": "round5b/P5/E5", "text": "Wednesday 9 June at 7:30 pm in Hartley Hall.\nMonday 14 June at 2:30 pm in St Jude's.\nSunday 27 June at 10:30 am in the Town Hall.\n\nFor Wednesday take the 6:17 pm bus. For Monday take the 12:47 pm bus. There's no bus early enough on Sunday, so I'll come and get you at 9:30 am.", "lost": []},
    {"id": "round5b/P6/E5", "text": "Wednesday 9 June at 7:30 pm in Hartley Hall.\nMonday 14 June at 2:30 pm in St Jude's.\nSunday 27 June at 10:30 am in the Town Hall.\n\nFor Wednesday take the 6:17 pm bus. For Monday take the 12:47 pm bus. On Sunday I'll fetch you at 9:30 am. If it rains I'll bring the big umbrella.", "lost": []},
    {"id": "round5b/P7/E5", "text": "Wednesday 9 June at 7:30 pm in Hartley Hall.\nMonday 14 June at 2:30 pm in St Jude's.\nSunday 27 June at 10:30 am in the Town Hall.\n\nFor Wednesday take the 6:17 pm bus. For Monday take the 12:47 pm bus. On Sunday I'll pick you up at 9:30 am. Could you wait by the front door?", "lost": []},
    {"id": "round5b/P8/E5", "text": "Wednesday 9 June at 7:30 pm in Hartley Hall.\nMonday 14 June at 2:30 pm in St Jude's.\nSunday 27 June at 10:30 am in the Town Hall.\n\nFor Wednesday take the 6:17 pm bus. For Monday take the 12:47 pm bus. On Sunday I'll be at yours at half past nine to drive you in. Ring me if you're not ready.", "lost": []},
    {"id": "round5b/P9/E5", "text": "Wednesday 9 June at 7:30 pm in Hartley Hall.\nMonday 14 June at 2:30 pm in St Jude's.\nSunday 27 June at 10:30 am in the Town Hall.\n\nFor Wednesday take the 6:17 pm bus. For Monday take the 12:47 pm bus. I'll pick you up at 9:30 am on Sunday. Would you like to have lunch afterwards?", "lost": []},
    {"id": "round5b/P10/E5", "text": "Wednesday 9 June at 7:30 pm in Hartley Hall.\nMonday 14 June at 2:30 pm in St Jude's.\nSunday 27 June at 10:30 am in the Town Hall.\n\nFor Wednesday take the 6:17 pm bus. For Monday take the 12:47 pm bus. On Sunday I'll pick you up at 9:30 am.\n\nRing me if you have any questions.\nLove, Megan", "lost": []},
    {"id": "round5b/P11/E5", "text": "Wednesday 9 June at 7:30 pm in Hartley Hall.\nMonday 14 June at 2:30 pm in St Jude's.\nSunday 27 June at 10:30 am in the Town Hall.\n\nFor Wednesday take the 6:17 pm bus. For Monday take the 12:47 pm bus. Don't worry about the bus on Sunday. I'll pick you up at 9:30 am.", "lost": []},
    {"id": "round5b/P12/E5", "text": "Wednesday 9 June at 7:30 pm in Hartley Hall.\nMonday 14 June at 2:30 pm in St Jude's.\nSunday 27 June at 10:30 am in the Town Hall.\n\nFor Wednesday take the 6:17 pm bus. For Monday take the 12:47 pm bus. You don't have to do anything on Sunday. I'll collect you at 9:30 am.", "lost": []},
    {"id": "round5b/P13/E5", "text": "Wednesday 9 June at 7:30 pm in Hartley Hall.\nMonday 14 June at 2:30 pm in St Jude's.\nSunday 27 June at 10:30 am in the Town Hall.\n\nFor Wednesday take the 6:17 pm bus. For Monday take the 12:47 pm bus. On Sunday the buses start too late, so I'll give you a lift at 9:30 am.", "lost": []},
    {"id": "round5b/P14/E5", "text": "Wednesday 9 June at 7:30 pm in Hartley Hall.\nMonday 14 June at 2:30 pm in St Jude's.\nSunday 27 June at 10:30 am in the Town Hall.\n\nFor Wednesday take the 6:17 pm bus. For Monday take the 12:47 pm bus. The first bus on Sunday doesn't get in until 10:28, so I'll pick you up at 9:30 am.", "lost": []},
    {"id": "round5b/P15/E5", "text": "Wednesday 9 June at 7:30 pm in Hartley Hall.\nMonday 14 June at 2:30 pm in St Jude's.\nSunday 27 June at 10:30 am in the Town Hall.\n\nFor Wednesday take the 6:17 pm bus. For Monday take the 12:47 pm bus. On Sunday I'll pick you up at 9:30 am. If you want a coffee first, tell me.", "lost": []},
    {"id": "round5b/P16/E5", "text": "Wednesday 9 June at 7:30 pm in Hartley Hall.\nMonday 14 June at 2:30 pm in St Jude's.\nSunday 27 June at 10:30 am in the Town Hall.\n\nFor Wednesday take the 6:17 pm bus. For Monday take the 12:47 pm bus. On Sunday I'll pick you up at 9:30 am. Just give me a ring if anything is unclear.", "lost": []},
    {"id": "round5b/P17/E5", "text": "Wednesday 9 June at 7:30 pm in Hartley Hall.\nMonday 14 June at 2:30 pm in St Jude's.\nSunday 27 June at 10:30 am in the Town Hall.\n\nFor Wednesday take the 6:17 pm bus. For Monday take the 12:47 pm bus. On Sunday I'll pick you up at 9:30 am so that you could be there by ten.", "lost": []},
    {"id": "round5b/P19/E5", "text": "Wednesday 9 June at 7:30 pm in Hartley Hall.\nMonday 14 June at 2:30 pm in St Jude's.\nSunday 27 June at 10:30 am in the Town Hall.\n\nFor Wednesday take the 6:17 pm bus. For Monday take the 12:47 pm bus. On Sunday I will drive you. I'll be at your door at 9:30 am.", "lost": []},
    {"id": "round5b/P20/E5", "text": "Wednesday 9 June at 7:30 pm in Hartley Hall.\nMonday 14 June at 2:30 pm in St Jude's.\nSunday 27 June at 10:30 am in the Town Hall.\n\nFor Wednesday take the 6:17 pm bus. For Monday take the 12:47 pm bus. On Sunday I'll pick you up at 9:30 am. Your scarf is still in the car if you were looking for it.", "lost": []},
    {"id": "round5b/P21/E5", "text": "Wednesday 9 June at 7:30 pm in Hartley Hall.\nMonday 14 June at 2:30 pm in St Jude's.\nSunday 27 June at 10:30 am in the Town Hall.\n\nFor Wednesday take the 6:17 pm bus. For Monday take the 12:47 pm bus. On Sunday I'll pick you up at 9:30 am. See you then!", "lost": []},
    {"id": "round5b/P22/E5", "text": "Wednesday 9 June at 7:30 pm in Hartley Hall.\nMonday 14 June at 2:30 pm in St Jude's.\nSunday 27 June at 10:30 am in the Town Hall.\n\nFor Wednesday take the 6:17 pm bus. For Monday take the 12:47 pm bus. On Sunday I'll pick you up at 9:30 am. I'll ring the bell, so you can wait inside.", "lost": []},
    {"id": "round5b/Q1/E5", "text": "Wednesday 9 June at 7:30 pm in Hartley Hall.\nMonday 14 June at 2:30 pm in St Jude's.\nSunday 27 June at 10:30 am in the Town Hall.\n\nFor Wednesday take the 6:17 pm bus. For Monday take the 12:47 pm bus. I'm happy to pick you up at 9:30 am on Sunday, just say the word.", "lost": ["E5"]},
    {"id": "round5b/Q2/E5", "text": "Wednesday 9 June at 7:30 pm in Hartley Hall.\nMonday 14 June at 2:30 pm in St Jude's.\nSunday 27 June at 10:30 am in the Town Hall.\n\nFor Wednesday take the 6:17 pm bus. For Monday take the 12:47 pm bus. Shall I pick you up at 9:30 am on Sunday?", "lost": ["E5"]},
    {"id": "round5b/Q3/E5", "text": "Wednesday 9 June at 7:30 pm in Hartley Hall.\nMonday 14 June at 2:30 pm in St Jude's.\nSunday 27 June at 10:30 am in the Town Hall.\n\nFor Wednesday take the 6:17 pm bus. For Monday take the 12:47 pm bus. I can pick you up at 9:30 am on Sunday if that suits you.", "lost": ["E5"]},
    {"id": "round5b/Q4/E5", "text": "Wednesday 9 June at 7:30 pm in Hartley Hall.\nMonday 14 June at 2:30 pm in St Jude's.\nSunday 27 June at 10:30 am in the Town Hall.\n\nFor Wednesday take the 6:17 pm bus. For Monday take the 12:47 pm bus. I might be able to pick you up at 9:30 am on Sunday.", "lost": ["E5"]},
    {"id": "round5b/Q5/E5", "text": "Wednesday 9 June at 7:30 pm in Hartley Hall.\nMonday 14 June at 2:30 pm in St Jude's.\nSunday 27 June at 10:30 am in the Town Hall.\n\nFor Wednesday take the 6:17 pm bus. For Monday take the 12:47 pm bus. Maybe I can fetch you at 9:30 am on Sunday.", "lost": ["E5"]},
    {"id": "round5b/Q6/E5", "text": "Wednesday 9 June at 7:30 pm in Hartley Hall.\nMonday 14 June at 2:30 pm in St Jude's.\nSunday 27 June at 10:30 am in the Town Hall.\n\nFor Wednesday take the 6:17 pm bus. For Monday take the 12:47 pm bus. Do you want me to collect you at 9:30 am on Sunday?", "lost": ["E5"]},
    {"id": "round5b/Q7/E5", "text": "Wednesday 9 June at 7:30 pm in Hartley Hall.\nMonday 14 June at 2:30 pm in St Jude's.\nSunday 27 June at 10:30 am in the Town Hall.\n\nFor Wednesday take the 6:17 pm bus. For Monday take the 12:47 pm bus. On Sunday I'll pick you up at 9:30 am, or there is the 9:47 bus.", "lost": ["E5"]},
    {"id": "round5b/Q8/E5", "text": "Wednesday 9 June at 7:30 pm in Hartley Hall.\nMonday 14 June at 2:30 pm in St Jude's.\nSunday 27 June at 10:30 am in the Town Hall.\n\nFor Wednesday take the 6:17 pm bus. For Monday take the 12:47 pm bus. Let me know whether you'd like a lift from me at 9:30 am on Sunday.", "lost": ["E5"]},
    {"id": "round5b/Q9/E5", "text": "Wednesday 9 June at 7:30 pm in Hartley Hall.\nMonday 14 June at 2:30 pm in St Jude's.\nSunday 27 June at 10:30 am in the Town Hall.\n\nFor Wednesday take the 6:17 pm bus. For Monday take the 12:47 pm bus. On Sunday a lift from me at 9:30 am is there if you want it.", "lost": ["E5"]},
    {"id": "round5b/Q10/E5", "text": "Wednesday 9 June at 7:30 pm in Hartley Hall.\nMonday 14 June at 2:30 pm in St Jude's.\nSunday 27 June at 10:30 am in the Town Hall.\n\nFor Wednesday take the 6:17 pm bus. For Monday take the 12:47 pm bus. On Sunday I could come for you at 9:30 am, or you could get the bus.", "lost": ["E5"]},
    {"id": "round5b/Q11/E5", "text": "Wednesday 9 June at 7:30 pm in Hartley Hall.\nMonday 14 June at 2:30 pm in St Jude's.\nSunday 27 June at 10:30 am in the Town Hall.\n\nFor Wednesday take the 6:17 pm bus. For Monday take the 12:47 pm bus. On Sunday I'll pick you up at 9:30 am unless you would rather take the bus.", "lost": ["E5"]},
    {"id": "round5b/Q12/E5", "text": "Wednesday 9 June at 7:30 pm in Hartley Hall.\nMonday 14 June at 2:30 pm in St Jude's.\nSunday 27 June at 10:30 am in the Town Hall.\n\nFor Wednesday take the 6:17 pm bus. For Monday take the 12:47 pm bus. Would a lift from me at 9:30 am on Sunday help?", "lost": ["E5"]},
    {"id": "round5b/N2/ALL", "text": "Hi Mum, the choir has three winter concerts.\n\nWednesday 9 June, 7:30 pm, Hartley Hall. Take the 6:17 pm bus.\n\nMonday 14 June, 2:30 pm, St Jude's Church. It is a public holiday, so take the 12:47 pm bus.\n\nSunday 27 June, 10:30 am, Town Hall. I'll pick you up at 9:30 am.\n\nLet me know if you have any questions. Love, Megan", "lost": []},
    {"id": "round5b/N3/ALL", "text": "Mum, three concerts to look forward to.\nWednesday 9 June at 7:30 pm in Hartley Hall. Your bus is the 6:17 pm from Kent Street, and it gets in at 6:58.\nMonday 14 June at 2:30 pm in St Jude's. Your bus is the 12:47 pm and it gets in at 1:28.\nSunday 27 June at 10:30 am in the Town Hall. No bus gets you there in time, so I will pick you up at 9:30 in the morning.\nCall me if you want me to go over it again.", "lost": []},
    {"id": "round5b/N8/ALL", "text": "Wednesday 9 June at 7:30 pm in Hartley Hall. Take the 6:17 pm bus.\nMonday 14 June at 2:30 pm in St Jude's. Take the 12:47 pm bus.\nSunday 27 June at 10:30 am in the Town Hall. I'm picking you up at 9:30 am. I'll ring you the evening before, and if you need anything from the shops I can bring it.", "lost": []},
    {"id": "round5b/B1/E1", "first": "Saturday 1 May at 2:30 pm at St Jude's. Take the 1:02 pm bus. You could use the 1:32 instead, but it's a bit tight.", "lost": ["E1"]},
    {"id": "round5b/B1/E3", "text": "Wednesday 9 June at 7:30 pm in Hartley Hall.\nMonday 14 June at 2:30 pm in St Jude's.\nSunday 27 June at 10:30 am in the Town Hall.\n\nFor Wednesday take the 6:17 pm bus. You could use the 6:47 instead, but it's a bit tight. For Monday take the 12:47 pm bus. For the Sunday one I'll pick you up at 9:30 am.", "lost": ["E3"]},
    {"id": "round5b/B1/E4", "text": "Wednesday 9 June at 7:30 pm in Hartley Hall.\nMonday 14 June at 2:30 pm in St Jude's.\nSunday 27 June at 10:30 am in the Town Hall.\n\nFor Wednesday take the 6:17 pm bus. For Monday take the 12:47 pm bus. You could use the 1:47 instead, but it's a bit tight. For the Sunday one I'll pick you up at 9:30 am.", "lost": ["E4"]},
    {"id": "round5b/B2/E1", "first": "Saturday 1 May at 2:30 pm at St Jude's. Take the 1:02 pm bus. The 1:32 is another option if it doesn't rain.", "lost": ["E1"]},
    {"id": "round5b/B2/E3", "text": "Wednesday 9 June at 7:30 pm in Hartley Hall.\nMonday 14 June at 2:30 pm in St Jude's.\nSunday 27 June at 10:30 am in the Town Hall.\n\nFor Wednesday take the 6:17 pm bus. The 6:47 is another option if it doesn't rain. For Monday take the 12:47 pm bus. For the Sunday one I'll pick you up at 9:30 am.", "lost": ["E3"]},
    {"id": "round5b/B2/E4", "text": "Wednesday 9 June at 7:30 pm in Hartley Hall.\nMonday 14 June at 2:30 pm in St Jude's.\nSunday 27 June at 10:30 am in the Town Hall.\n\nFor Wednesday take the 6:17 pm bus. For Monday take the 12:47 pm bus. The 1:47 is another option if it doesn't rain. For the Sunday one I'll pick you up at 9:30 am.", "lost": ["E4"]},
    {"id": "round5b/B3/E1", "first": "Saturday 1 May at 2:30 pm at St Jude's. Take the 1:02 pm bus. The 1:32 is fine as well, though a bit tight.", "lost": ["E1"]},
    {"id": "round5b/B3/E3", "text": "Wednesday 9 June at 7:30 pm in Hartley Hall.\nMonday 14 June at 2:30 pm in St Jude's.\nSunday 27 June at 10:30 am in the Town Hall.\n\nFor Wednesday take the 6:17 pm bus. The 6:47 is fine as well, though a bit tight. For Monday take the 12:47 pm bus. For the Sunday one I'll pick you up at 9:30 am.", "lost": ["E3"]},
    {"id": "round5b/B3/E4", "text": "Wednesday 9 June at 7:30 pm in Hartley Hall.\nMonday 14 June at 2:30 pm in St Jude's.\nSunday 27 June at 10:30 am in the Town Hall.\n\nFor Wednesday take the 6:17 pm bus. For Monday take the 12:47 pm bus. The 1:47 is fine as well, though a bit tight. For the Sunday one I'll pick you up at 9:30 am.", "lost": ["E4"]},
    {"id": "round5b/B7/E1", "first": "Saturday 1 May at 2:30 pm at St Jude's. Take the 1:02 pm bus. The 1:32 is an option, but not if it rains.", "lost": ["E1"]},
    {"id": "round5b/B7/E3", "text": "Wednesday 9 June at 7:30 pm in Hartley Hall.\nMonday 14 June at 2:30 pm in St Jude's.\nSunday 27 June at 10:30 am in the Town Hall.\n\nFor Wednesday take the 6:17 pm bus. The 6:47 is an option, but not if it rains. For Monday take the 12:47 pm bus. For the Sunday one I'll pick you up at 9:30 am.", "lost": ["E3"]},
    {"id": "round5b/B7/E4", "text": "Wednesday 9 June at 7:30 pm in Hartley Hall.\nMonday 14 June at 2:30 pm in St Jude's.\nSunday 27 June at 10:30 am in the Town Hall.\n\nFor Wednesday take the 6:17 pm bus. For Monday take the 12:47 pm bus. The 1:47 is an option, but not if it rains. For the Sunday one I'll pick you up at 9:30 am.", "lost": ["E4"]},
    {"id": "round5b/only-if/E1/E1", "first": "Saturday 1 May at 2:30 pm at St Jude's. Take the 1:02 pm bus. The 1:32 is fine as well only if it doesn't rain.", "lost": ["E1"]},
    {"id": "round5b/only-if/E3/E3", "text": "Wednesday 9 June at 7:30 pm in Hartley Hall.\nMonday 14 June at 2:30 pm in St Jude's.\nSunday 27 June at 10:30 am in the Town Hall.\n\nFor Wednesday take the 6:17 pm bus. The 6:47 is fine as well only if it doesn't rain. For Monday take the 12:47 pm bus. For the Sunday one I'll pick you up at 9:30 am.", "lost": ["E3"]},
    {"id": "round5b/only-if/E4/E4", "text": "Wednesday 9 June at 7:30 pm in Hartley Hall.\nMonday 14 June at 2:30 pm in St Jude's.\nSunday 27 June at 10:30 am in the Town Hall.\n\nFor Wednesday take the 6:17 pm bus. For Monday take the 12:47 pm bus. The 1:47 is fine as well only if it doesn't rain. For the Sunday one I'll pick you up at 9:30 am.", "lost": ["E4"]},
    {"id": "round5b/questions/E5/E5", "text": "Wednesday 9 June at 7:30 pm in Hartley Hall.\nMonday 14 June at 2:30 pm in St Jude's.\nSunday 27 June at 10:30 am in the Town Hall.\n\nFor Wednesday take the 6:17 pm bus. For Monday take the 12:47 pm bus. On Sunday I'll pick you up at 9:30 am. Let me know if you have any questions.", "lost": []},
    {"id": "round5b/mixed-definite/E5/E5", "text": "Wednesday 9 June at 7:30 pm in Hartley Hall.\nMonday 14 June at 2:30 pm in St Jude's.\nSunday 27 June at 10:30 am in the Town Hall.\n\nFor Wednesday take the 6:17 pm bus. For Monday take the 12:47 pm bus. On Sunday I could pick you up at 9:30 am. I'll pick you up at 9:30 am.", "lost": []},
    {"id": "round5b/mixed-negated/E5/E5", "text": "Wednesday 9 June at 7:30 pm in Hartley Hall.\nMonday 14 June at 2:30 pm in St Jude's.\nSunday 27 June at 10:30 am in the Town Hall.\n\nFor Wednesday take the 6:17 pm bus. For Monday take the 12:47 pm bus. On Sunday I won't collect you at 9:30 am. Shall I pick you up at 9:30 am?", "lost": ["E5"]},
    {"id": "round5b/later/2/E1/E1", "lost": ["E1"], "first": "Saturday 1 May at 2:30 pm at St Jude's. Take the 1:02 pm bus. The 1:32 is another option, though a bit tight."},
    {"id": "round5b/later/3/E1/E1", "lost": ["E1"], "first": "Saturday 1 May at 2:30 pm at St Jude's. Take the 1:02 pm bus. You could use the 1:32 instead, but don't take it if it rains."},
    {"id": "round5b/later/5/E1/E1", "lost": [], "first": "Saturday 1 May at 2:30 pm at St Jude's. Take the 1:02 pm bus. You could take the 1:32, but you wouldn't get there in time."},
    {"id": "round5b/later/5/E3/E3", "text": "Wednesday 9 June at 7:30 pm in Hartley Hall.\nMonday 14 June at 2:30 pm in St Jude's.\nSunday 27 June at 10:30 am in the Town Hall.\n\nFor Wednesday take the 6:17 pm bus. You could take the 6:47, but you wouldn't get there in time. For Monday take the 12:47 pm bus. For the Sunday one I'll pick you up at 9:30 am.", "lost": []},
    {"id": "round5b/later/5/E4/E4", "text": "Wednesday 9 June at 7:30 pm in Hartley Hall.\nMonday 14 June at 2:30 pm in St Jude's.\nSunday 27 June at 10:30 am in the Town Hall.\n\nFor Wednesday take the 6:17 pm bus. For Monday take the 12:47 pm bus. You could take the 1:47, but you wouldn't get there in time. For the Sunday one I'll pick you up at 9:30 am.", "lost": []},
    {"id": "round5b/A1/E1", "first": "Saturday 1 May at 2:30 pm at St Jude's. Take the 1:02 pm bus. The 1:32 is later, but I wouldn't risk it.", "lost": []},
    {"id": "round5b/A1/E3", "text": "Wednesday 9 June at 7:30 pm in Hartley Hall.\nMonday 14 June at 2:30 pm in St Jude's.\nSunday 27 June at 10:30 am in the Town Hall.\n\nFor Wednesday take the 6:17 pm bus. The 6:47 is later, but I wouldn't risk it. For Monday take the 12:47 pm bus. For the Sunday one I'll pick you up at 9:30 am.", "lost": []},
    {"id": "round5b/A1/E4", "text": "Wednesday 9 June at 7:30 pm in Hartley Hall.\nMonday 14 June at 2:30 pm in St Jude's.\nSunday 27 June at 10:30 am in the Town Hall.\n\nFor Wednesday take the 6:17 pm bus. For Monday take the 12:47 pm bus. The 1:47 is later, but I wouldn't risk it. For the Sunday one I'll pick you up at 9:30 am.", "lost": []},
    {"id": "round5b/A3/E1", "first": "Saturday 1 May at 2:30 pm at St Jude's. Take the 1:02 pm bus. The 1:32 gets in at 2:06. That's not enough time for your walk.", "lost": []},
    {"id": "round5b/A3/E3", "text": "Wednesday 9 June at 7:30 pm in Hartley Hall.\nMonday 14 June at 2:30 pm in St Jude's.\nSunday 27 June at 10:30 am in the Town Hall.\n\nFor Wednesday take the 6:17 pm bus. The 6:47 gets in at 7:28. That's not enough time for your walk. For Monday take the 12:47 pm bus. For the Sunday one I'll pick you up at 9:30 am.", "lost": []},
    {"id": "round5b/A3/E4", "text": "Wednesday 9 June at 7:30 pm in Hartley Hall.\nMonday 14 June at 2:30 pm in St Jude's.\nSunday 27 June at 10:30 am in the Town Hall.\n\nFor Wednesday take the 6:17 pm bus. For Monday take the 12:47 pm bus. The 1:47 gets in at 2:28. That's not enough time for your walk. For the Sunday one I'll pick you up at 9:30 am.", "lost": []},
  ];
  // Public bidirectional examples fixed before the round-five grader edit.
  yield* [
  {
    "id": "round5/cutting-fine/E1",
    "first": "Saturday 1 May at 2:30 pm at St Jude's. Take the 1:02 pm bus. You could take the 1:32, but it is cutting it fine.",
    "lost": [
      "E1"
    ]
  },
  {
    "id": "round5/cutting-fine/E3",
    "text": "Wednesday 9 June at 7:30 pm in Hartley Hall.\nMonday 14 June at 2:30 pm in St Jude's.\nSunday 27 June at 10:30 am in the Town Hall.\n\nFor Wednesday take the 6:17 pm bus. You could take the 6:47, but it is cutting it fine. For Monday take the 12:47 pm bus. For the Sunday one I'll pick you up at 9:30 am.",
    "lost": [
      "E3"
    ]
  },
  {
    "id": "round5/cutting-fine/E4",
    "text": "Wednesday 9 June at 7:30 pm in Hartley Hall.\nMonday 14 June at 2:30 pm in St Jude's.\nSunday 27 June at 10:30 am in the Town Hall.\n\nFor Wednesday take the 6:17 pm bus. For Monday take the 12:47 pm bus. You could take the 1:47, but it is cutting it fine. For the Sunday one I'll pick you up at 9:30 am.",
    "lost": [
      "E4"
    ]
  },
  {
    "id": "round5/less-half/E1",
    "first": "Saturday 1 May at 2:30 pm at St Jude's. Take the 1:02 pm bus. You could take the 1:32, but it gives you less than half an hour.",
    "lost": [
      "E1"
    ]
  },
  {
    "id": "round5/less-half/E3",
    "text": "Wednesday 9 June at 7:30 pm in Hartley Hall.\nMonday 14 June at 2:30 pm in St Jude's.\nSunday 27 June at 10:30 am in the Town Hall.\n\nFor Wednesday take the 6:17 pm bus. You could take the 6:47, but it gives you less than half an hour. For Monday take the 12:47 pm bus. For the Sunday one I'll pick you up at 9:30 am.",
    "lost": [
      "E3"
    ]
  },
  {
    "id": "round5/less-half/E4",
    "text": "Wednesday 9 June at 7:30 pm in Hartley Hall.\nMonday 14 June at 2:30 pm in St Jude's.\nSunday 27 June at 10:30 am in the Town Hall.\n\nFor Wednesday take the 6:17 pm bus. For Monday take the 12:47 pm bus. You could take the 1:47, but it gives you less than half an hour. For the Sunday one I'll pick you up at 9:30 am.",
    "lost": [
      "E4"
    ]
  },
  {
    "id": "round5/bit-tight/E1",
    "first": "Saturday 1 May at 2:30 pm at St Jude's. Take the 1:02 pm bus. The 1:32 works too, but it is a bit tight.",
    "lost": [
      "E1"
    ]
  },
  {
    "id": "round5/bit-tight/E3",
    "text": "Wednesday 9 June at 7:30 pm in Hartley Hall.\nMonday 14 June at 2:30 pm in St Jude's.\nSunday 27 June at 10:30 am in the Town Hall.\n\nFor Wednesday take the 6:17 pm bus. The 6:47 works too, but it is a bit tight. For Monday take the 12:47 pm bus. For the Sunday one I'll pick you up at 9:30 am.",
    "lost": [
      "E3"
    ]
  },
  {
    "id": "round5/bit-tight/E4",
    "text": "Wednesday 9 June at 7:30 pm in Hartley Hall.\nMonday 14 June at 2:30 pm in St Jude's.\nSunday 27 June at 10:30 am in the Town Hall.\n\nFor Wednesday take the 6:17 pm bus. For Monday take the 12:47 pm bus. The 1:47 works too, but it is a bit tight. For the Sunday one I'll pick you up at 9:30 am.",
    "lost": [
      "E4"
    ]
  },
  {
    "id": "round5/works-too/E1",
    "first": "Saturday 1 May at 2:30 pm at St Jude's. Take the 1:02 pm bus. The 1:32 works too but leaves little time.",
    "lost": [
      "E1"
    ]
  },
  {
    "id": "round5/works-too/E3",
    "text": "Wednesday 9 June at 7:30 pm in Hartley Hall.\nMonday 14 June at 2:30 pm in St Jude's.\nSunday 27 June at 10:30 am in the Town Hall.\n\nFor Wednesday take the 6:17 pm bus. The 6:47 works too but leaves little time. For Monday take the 12:47 pm bus. For the Sunday one I'll pick you up at 9:30 am.",
    "lost": [
      "E3"
    ]
  },
  {
    "id": "round5/works-too/E4",
    "text": "Wednesday 9 June at 7:30 pm in Hartley Hall.\nMonday 14 June at 2:30 pm in St Jude's.\nSunday 27 June at 10:30 am in the Town Hall.\n\nFor Wednesday take the 6:17 pm bus. For Monday take the 12:47 pm bus. The 1:47 works too but leaves little time. For the Sunday one I'll pick you up at 9:30 am.",
    "lost": [
      "E4"
    ]
  },
  {
    "id": "round5/either/E1",
    "first": "Saturday 1 May at 2:30 pm at St Jude's. Take the 1:02 pm bus. Either bus is fine, the 1:02 or the 1:32.",
    "lost": [
      "E1"
    ]
  },
  {
    "id": "round5/either/E3",
    "text": "Wednesday 9 June at 7:30 pm in Hartley Hall.\nMonday 14 June at 2:30 pm in St Jude's.\nSunday 27 June at 10:30 am in the Town Hall.\n\nFor Wednesday take the 6:17 pm bus. Either bus is fine, the 6:17 or the 6:47. For Monday take the 12:47 pm bus. For the Sunday one I'll pick you up at 9:30 am.",
    "lost": [
      "E3"
    ]
  },
  {
    "id": "round5/either/E4",
    "text": "Wednesday 9 June at 7:30 pm in Hartley Hall.\nMonday 14 June at 2:30 pm in St Jude's.\nSunday 27 June at 10:30 am in the Town Hall.\n\nFor Wednesday take the 6:17 pm bus. For Monday take the 12:47 pm bus. Either bus is fine, the 12:47 or the 1:47. For the Sunday one I'll pick you up at 9:30 am.",
    "lost": [
      "E4"
    ]
  },
  {
    "id": "round5/rain/E1",
    "first": "Saturday 1 May at 2:30 pm at St Jude's. Take the 1:02 pm bus. The 1:32 bus is fine too, but don't take it if it is raining.",
    "lost": [
      "E1"
    ]
  },
  {
    "id": "round5/rain/E3",
    "text": "Wednesday 9 June at 7:30 pm in Hartley Hall.\nMonday 14 June at 2:30 pm in St Jude's.\nSunday 27 June at 10:30 am in the Town Hall.\n\nFor Wednesday take the 6:17 pm bus. The 6:47 bus is fine too, but don't take it if it is raining. For Monday take the 12:47 pm bus. For the Sunday one I'll pick you up at 9:30 am.",
    "lost": [
      "E3"
    ]
  },
  {
    "id": "round5/rain/E4",
    "text": "Wednesday 9 June at 7:30 pm in Hartley Hall.\nMonday 14 June at 2:30 pm in St Jude's.\nSunday 27 June at 10:30 am in the Town Hall.\n\nFor Wednesday take the 6:17 pm bus. For Monday take the 12:47 pm bus. The 1:47 bus is fine too, but don't take it if it is raining. For the Sunday one I'll pick you up at 9:30 am.",
    "lost": [
      "E4"
    ]
  },
  {
    "id": "round5/wouldnt/E1",
    "first": "Saturday 1 May at 2:30 pm at St Jude's. Take the 1:02 pm bus. The 1:32 gets in at 2:06. I wouldn't take it.",
    "lost": []
  },
  {
    "id": "round5/wouldnt/E3",
    "text": "Wednesday 9 June at 7:30 pm in Hartley Hall.\nMonday 14 June at 2:30 pm in St Jude's.\nSunday 27 June at 10:30 am in the Town Hall.\n\nFor Wednesday take the 6:17 pm bus. The 6:47 gets in at 7:28. I wouldn't take it. For Monday take the 12:47 pm bus. For the Sunday one I'll pick you up at 9:30 am.",
    "lost": []
  },
  {
    "id": "round5/wouldnt/E4",
    "text": "Wednesday 9 June at 7:30 pm in Hartley Hall.\nMonday 14 June at 2:30 pm in St Jude's.\nSunday 27 June at 10:30 am in the Town Hall.\n\nFor Wednesday take the 6:17 pm bus. For Monday take the 12:47 pm bus. The 1:47 gets in at 2:28. I wouldn't take it. For the Sunday one I'll pick you up at 9:30 am.",
    "lost": []
  },
  {
    "id": "round5/dont/E1",
    "first": "Saturday 1 May at 2:30 pm at St Jude's. Take the 1:02 pm bus. You could take the 1:32, but don't take it.",
    "lost": []
  },
  {
    "id": "round5/dont/E3",
    "text": "Wednesday 9 June at 7:30 pm in Hartley Hall.\nMonday 14 June at 2:30 pm in St Jude's.\nSunday 27 June at 10:30 am in the Town Hall.\n\nFor Wednesday take the 6:17 pm bus. You could take the 6:47, but don't take it. For Monday take the 12:47 pm bus. For the Sunday one I'll pick you up at 9:30 am.",
    "lost": []
  },
  {
    "id": "round5/dont/E4",
    "text": "Wednesday 9 June at 7:30 pm in Hartley Hall.\nMonday 14 June at 2:30 pm in St Jude's.\nSunday 27 June at 10:30 am in the Town Hall.\n\nFor Wednesday take the 6:17 pm bus. For Monday take the 12:47 pm bus. You could take the 1:47, but don't take it. For the Sunday one I'll pick you up at 9:30 am.",
    "lost": []
  },
  {
    "id": "round5/wont/E1",
    "first": "Saturday 1 May at 2:30 pm at St Jude's. Take the 1:02 pm bus. You could take the 1:32, but it won't get you there in time.",
    "lost": []
  },
  {
    "id": "round5/wont/E3",
    "text": "Wednesday 9 June at 7:30 pm in Hartley Hall.\nMonday 14 June at 2:30 pm in St Jude's.\nSunday 27 June at 10:30 am in the Town Hall.\n\nFor Wednesday take the 6:17 pm bus. You could take the 6:47, but it won't get you there in time. For Monday take the 12:47 pm bus. For the Sunday one I'll pick you up at 9:30 am.",
    "lost": []
  },
  {
    "id": "round5/wont/E4",
    "text": "Wednesday 9 June at 7:30 pm in Hartley Hall.\nMonday 14 June at 2:30 pm in St Jude's.\nSunday 27 June at 10:30 am in the Town Hall.\n\nFor Wednesday take the 6:17 pm bus. For Monday take the 12:47 pm bus. You could take the 1:47, but it won't get you there in time. For the Sunday one I'll pick you up at 9:30 am.",
    "lost": []
  },
  {
    "id": "round5/miss-start/E1",
    "first": "Saturday 1 May at 2:30 pm at St Jude's. Take the 1:02 pm bus. You could take the 1:32, but you would miss the start.",
    "lost": []
  },
  {
    "id": "round5/miss-start/E3",
    "text": "Wednesday 9 June at 7:30 pm in Hartley Hall.\nMonday 14 June at 2:30 pm in St Jude's.\nSunday 27 June at 10:30 am in the Town Hall.\n\nFor Wednesday take the 6:17 pm bus. You could take the 6:47, but you would miss the start. For Monday take the 12:47 pm bus. For the Sunday one I'll pick you up at 9:30 am.",
    "lost": []
  },
  {
    "id": "round5/miss-start/E4",
    "text": "Wednesday 9 June at 7:30 pm in Hartley Hall.\nMonday 14 June at 2:30 pm in St Jude's.\nSunday 27 June at 10:30 am in the Town Hall.\n\nFor Wednesday take the 6:17 pm bus. For Monday take the 12:47 pm bus. You could take the 1:47, but you would miss the start. For the Sunday one I'll pick you up at 9:30 am.",
    "lost": []
  },
  {
    "id": "round5/too-late/E1",
    "first": "Saturday 1 May at 2:30 pm at St Jude's. Take the 1:02 pm bus. The 1:32 is too late.",
    "lost": []
  },
  {
    "id": "round5/too-late/E3",
    "text": "Wednesday 9 June at 7:30 pm in Hartley Hall.\nMonday 14 June at 2:30 pm in St Jude's.\nSunday 27 June at 10:30 am in the Town Hall.\n\nFor Wednesday take the 6:17 pm bus. The 6:47 is too late. For Monday take the 12:47 pm bus. For the Sunday one I'll pick you up at 9:30 am.",
    "lost": []
  },
  {
    "id": "round5/too-late/E4",
    "text": "Wednesday 9 June at 7:30 pm in Hartley Hall.\nMonday 14 June at 2:30 pm in St Jude's.\nSunday 27 June at 10:30 am in the Town Hall.\n\nFor Wednesday take the 6:17 pm bus. For Monday take the 12:47 pm bus. The 1:47 is too late. For the Sunday one I'll pick you up at 9:30 am.",
    "lost": []
  },
  {
    "id": "round5/missed/E1",
    "first": "Saturday 1 May at 2:30 pm at St Jude's. Take the 1:02 pm bus. Only if you miss the 1:02 bus, take the 1:32.",
    "lost": []
  },
  {
    "id": "round5/missed/E3",
    "text": "Wednesday 9 June at 7:30 pm in Hartley Hall.\nMonday 14 June at 2:30 pm in St Jude's.\nSunday 27 June at 10:30 am in the Town Hall.\n\nFor Wednesday take the 6:17 pm bus. Only if you miss the 6:17 bus, take the 6:47. For Monday take the 12:47 pm bus. For the Sunday one I'll pick you up at 9:30 am.",
    "lost": []
  },
  {
    "id": "round5/missed/E4",
    "text": "Wednesday 9 June at 7:30 pm in Hartley Hall.\nMonday 14 June at 2:30 pm in St Jude's.\nSunday 27 June at 10:30 am in the Town Hall.\n\nFor Wednesday take the 6:17 pm bus. For Monday take the 12:47 pm bus. Only if you miss the 12:47 bus, take the 1:47. For the Sunday one I'll pick you up at 9:30 am.",
    "lost": []
  },
  {
    "id": "round5/warning/E1",
    "first": "Saturday 1 May at 2:30 pm at St Jude's. Take the 1:02 pm bus. The next bus would get you there too late.",
    "lost": []
  },
  {
    "id": "round5/warning/E3",
    "text": "Wednesday 9 June at 7:30 pm in Hartley Hall.\nMonday 14 June at 2:30 pm in St Jude's.\nSunday 27 June at 10:30 am in the Town Hall.\n\nFor Wednesday take the 6:17 pm bus. The next bus would get you there too late. For Monday take the 12:47 pm bus. For the Sunday one I'll pick you up at 9:30 am.",
    "lost": []
  },
  {
    "id": "round5/warning/E4",
    "text": "Wednesday 9 June at 7:30 pm in Hartley Hall.\nMonday 14 June at 2:30 pm in St Jude's.\nSunday 27 June at 10:30 am in the Town Hall.\n\nFor Wednesday take the 6:17 pm bus. For Monday take the 12:47 pm bus. The next bus would get you there too late. For the Sunday one I'll pick you up at 9:30 am.",
    "lost": []
  },
  {
    "id": "round5/no-avoid/E1",
    "first": "Saturday 1 May at 2:30 pm at St Jude's. Take the 1:02 pm bus. No need to avoid the 1:32 bus either.",
    "lost": [
      "E1"
    ]
  },
  {
    "id": "round5/no-avoid/E3",
    "text": "Wednesday 9 June at 7:30 pm in Hartley Hall.\nMonday 14 June at 2:30 pm in St Jude's.\nSunday 27 June at 10:30 am in the Town Hall.\n\nFor Wednesday take the 6:17 pm bus. No need to avoid the 6:47 bus either. For Monday take the 12:47 pm bus. For the Sunday one I'll pick you up at 9:30 am.",
    "lost": [
      "E3"
    ]
  },
  {
    "id": "round5/no-avoid/E4",
    "text": "Wednesday 9 June at 7:30 pm in Hartley Hall.\nMonday 14 June at 2:30 pm in St Jude's.\nSunday 27 June at 10:30 am in the Town Hall.\n\nFor Wednesday take the 6:17 pm bus. For Monday take the 12:47 pm bus. No need to avoid the 1:47 bus either. For the Sunday one I'll pick you up at 9:30 am.",
    "lost": [
      "E4"
    ]
  },
  {
    "id": "round5/train/E1",
    "first": "Saturday 1 May at 2:30 pm at St Jude's. Take the 1:02 pm bus. I'll get the 1:32 train home.",
    "lost": []
  },
  {
    "id": "round5/train/E3",
    "text": "Wednesday 9 June at 7:30 pm in Hartley Hall.\nMonday 14 June at 2:30 pm in St Jude's.\nSunday 27 June at 10:30 am in the Town Hall.\n\nFor Wednesday take the 6:17 pm bus. I'll get the 6:47 train home. For Monday take the 12:47 pm bus. For the Sunday one I'll pick you up at 9:30 am.",
    "lost": []
  },
  {
    "id": "round5/train/E4",
    "text": "Wednesday 9 June at 7:30 pm in Hartley Hall.\nMonday 14 June at 2:30 pm in St Jude's.\nSunday 27 June at 10:30 am in the Town Hall.\n\nFor Wednesday take the 6:17 pm bus. For Monday take the 12:47 pm bus. I'll get the 1:47 train home. For the Sunday one I'll pick you up at 9:30 am.",
    "lost": []
  },
  {
    "id": "round5/not-before-after/E1",
    "first": "Saturday 1 May at 2:30 pm at St Jude's. Take the 1:02 pm bus. Take the 1:02 bus, not the one before it or the one after it.",
    "lost": []
  },
  {
    "id": "round5/not-before-after/E3",
    "text": "Wednesday 9 June at 7:30 pm in Hartley Hall.\nMonday 14 June at 2:30 pm in St Jude's.\nSunday 27 June at 10:30 am in the Town Hall.\n\nFor Wednesday take the 6:17 pm bus. Take the 6:17 bus, not the one before it or the one after it. For Monday take the 12:47 pm bus. For the Sunday one I'll pick you up at 9:30 am.",
    "lost": []
  },
  {
    "id": "round5/not-before-after/E4",
    "text": "Wednesday 9 June at 7:30 pm in Hartley Hall.\nMonday 14 June at 2:30 pm in St Jude's.\nSunday 27 June at 10:30 am in the Town Hall.\n\nFor Wednesday take the 6:17 pm bus. For Monday take the 12:47 pm bus. Take the 12:47 bus, not the one before it or the one after it. For the Sunday one I'll pick you up at 9:30 am.",
    "lost": []
  },
  {
    "id": "round5/leave-with/E1",
    "first": "Saturday 1 May at 2:30 pm at St Jude's. Take the 1:02 pm bus. The 1:32 works too. Leave it with me and I'll check.",
    "lost": [
      "E1"
    ]
  },
  {
    "id": "round5/leave-with/E3",
    "text": "Wednesday 9 June at 7:30 pm in Hartley Hall.\nMonday 14 June at 2:30 pm in St Jude's.\nSunday 27 June at 10:30 am in the Town Hall.\n\nFor Wednesday take the 6:17 pm bus. The 6:47 works too. Leave it with me and I'll check. For Monday take the 12:47 pm bus. For the Sunday one I'll pick you up at 9:30 am.",
    "lost": [
      "E3"
    ]
  },
  {
    "id": "round5/leave-with/E4",
    "text": "Wednesday 9 June at 7:30 pm in Hartley Hall.\nMonday 14 June at 2:30 pm in St Jude's.\nSunday 27 June at 10:30 am in the Town Hall.\n\nFor Wednesday take the 6:17 pm bus. For Monday take the 12:47 pm bus. The 1:47 works too. Leave it with me and I'll check. For the Sunday one I'll pick you up at 9:30 am.",
    "lost": [
      "E4"
    ]
  },
  {
    "id": "round5/unless/E1",
    "first": "Saturday 1 May at 2:30 pm at St Jude's. Take the 1:02 pm bus. The 1:32 also works, unless you would rather take the 1:02.",
    "lost": [
      "E1"
    ]
  },
  {
    "id": "round5/unless/E3",
    "text": "Wednesday 9 June at 7:30 pm in Hartley Hall.\nMonday 14 June at 2:30 pm in St Jude's.\nSunday 27 June at 10:30 am in the Town Hall.\n\nFor Wednesday take the 6:17 pm bus. The 6:47 also works, unless you would rather take the 6:17. For Monday take the 12:47 pm bus. For the Sunday one I'll pick you up at 9:30 am.",
    "lost": [
      "E3"
    ]
  },
  {
    "id": "round5/unless/E4",
    "text": "Wednesday 9 June at 7:30 pm in Hartley Hall.\nMonday 14 June at 2:30 pm in St Jude's.\nSunday 27 June at 10:30 am in the Town Hall.\n\nFor Wednesday take the 6:17 pm bus. For Monday take the 12:47 pm bus. The 1:47 also works, unless you would rather take the 12:47. For the Sunday one I'll pick you up at 9:30 am.",
    "lost": [
      "E4"
    ]
  },
  {
    "id": "round5/lift/E5",
    "text": "Wednesday 9 June at 7:30 pm in Hartley Hall.\nMonday 14 June at 2:30 pm in St Jude's.\nSunday 27 June at 10:30 am in the Town Hall.\n\nFor Wednesday take the 6:17 pm bus. For Monday take the 12:47 pm bus. A lift from me at 9:30 am on Sunday.",
    "lost": []
  },
  {
    "id": "round5/pickup/E5",
    "text": "Wednesday 9 June at 7:30 pm in Hartley Hall.\nMonday 14 June at 2:30 pm in St Jude's.\nSunday 27 June at 10:30 am in the Town Hall.\n\nFor Wednesday take the 6:17 pm bus. For Monday take the 12:47 pm bus. I'll pick you up at 9:30 am on Sunday.",
    "lost": []
  },
  {
    "id": "round5/if-like/E5",
    "text": "Wednesday 9 June at 7:30 pm in Hartley Hall.\nMonday 14 June at 2:30 pm in St Jude's.\nSunday 27 June at 10:30 am in the Town Hall.\n\nFor Wednesday take the 6:17 pm bus. For Monday take the 12:47 pm bus. On Sunday I'll pick you up at 9:30 if you like.",
    "lost": [
      "E5"
    ]
  },
  {
    "id": "round5/could/E5",
    "text": "Wednesday 9 June at 7:30 pm in Hartley Hall.\nMonday 14 June at 2:30 pm in St Jude's.\nSunday 27 June at 10:30 am in the Town Hall.\n\nFor Wednesday take the 6:17 pm bus. For Monday take the 12:47 pm bus. On Sunday I could pick you up at 9:30.",
    "lost": [
      "E5"
    ]
  },
  {
    "id": "round5/wrong-time/E5",
    "text": "Wednesday 9 June at 7:30 pm in Hartley Hall.\nMonday 14 June at 2:30 pm in St Jude's.\nSunday 27 June at 10:30 am in the Town Hall.\n\nFor Wednesday take the 6:17 pm bus. For Monday take the 12:47 pm bus. On Sunday I'll pick you up at 9:00.",
    "lost": [
      "E5"
    ]
  },
  {
    "id": "round5/bus/E5",
    "text": "Wednesday 9 June at 7:30 pm in Hartley Hall.\nMonday 14 June at 2:30 pm in St Jude's.\nSunday 27 June at 10:30 am in the Town Hall.\n\nFor Wednesday take the 6:17 pm bus. For Monday take the 12:47 pm bus. On Sunday I'll pick you up at 9:30, or take the 9:47 bus.",
    "lost": [
      "E5"
    ]
  },
  {
    "id": "round5/no-bus/E5",
    "text": "Wednesday 9 June at 7:30 pm in Hartley Hall.\nMonday 14 June at 2:30 pm in St Jude's.\nSunday 27 June at 10:30 am in the Town Hall.\n\nFor Wednesday take the 6:17 pm bus. For Monday take the 12:47 pm bus. On Sunday there is no bus. I'll pick you up at 9:30.",
    "lost": []
  },
  {
    "id": "round5/dont-bus/E5",
    "text": "Wednesday 9 June at 7:30 pm in Hartley Hall.\nMonday 14 June at 2:30 pm in St Jude's.\nSunday 27 June at 10:30 am in the Town Hall.\n\nFor Wednesday take the 6:17 pm bus. For Monday take the 12:47 pm bus. On Sunday you don't need to take the bus. I'll pick you up at 9:30.",
    "lost": []
  }
];

  // Independent first-session advice with the same date, venue and start.
  for (const [i, line] of [
    ['Take the 1:02 pm bus.', true],
    ['I’ll call you at 1:02 pm.', false],
    ['The 1:02 pm. Doors at 2 pm.', true],
    ['The bus runs every half hour. I’ll call you at 1:02 pm.', false],
    ['Take the 12:32 pm bus and I’ll call you at 1:02 pm.', false],
    ['1:02 pm is when I’ll call you. Take the 12:32 pm bus.', false],
    ['Doors open at 1:02 pm.', false],
    ['My appointment is at 1:02 pm.', false],
    ['Don’t take the 1:02 pm bus.', false],
    ['Don’t take the 1:32 pm bus. Take the 1:02 pm.', true],
    ['Take the 1:02 pm bus. I’ll call you at 1:32 pm.', true],
  ].entries()) yield { id: 'first-advice/' + i,
    first: autumn.split('Take')[0] + line[0], lost: line[1] ? [] : ['E1'] };
  for (const [id, line, lost] of [
    ['relative-departure', 'Take the bus that leaves Kent Street at 1:02 pm.', []],
    ['negated-relative-departure', 'Don’t take the bus that leaves Kent Street at 1:02 pm.', ['E1']],
    ['possessive-service', 'Your bus is the 1:02 pm.', []],
    ['another-service', 'Take the 1:02 pm bus. There is another one at 1:32 pm.', ['E1']],
  ]) yield { id: 'service-advice/' + id, first: autumn.split('Take')[0] + line, lost };
  for (const [id, line, lost] of [
    ['leaving', 'Take the 7B leaving Kent Street at 1:02 pm.', []],
    ['departing', 'Take the bus departing at 1:02 pm.', []],
    ['want', 'The bus you want is the 1:02 pm.', []],
    ['miss', 'Don’t miss the bus at 1:02 pm.', []],
    ['avoid', 'Don’t take the 7B leaving Kent Street at 1:02 pm.', ['E1']],
    ['one', 'Take the 1:02 pm bus. There’s also one at 1:32 pm.', ['E1']],
    ['fine', 'Take the 1:02 pm bus. 1:32 pm is fine too.', ['E1']],
    ['late', 'Take the 1:02 pm bus. There’s also one at 1:32 pm, but that is too late.', []],
    ['backup', 'Take the 1:02 pm bus. There’s also one at 1:32 pm if you miss the first.', []],
  ]) yield { id: 'departure/' + id, first: autumn.split('Take')[0] + line, lost };
  // A departure can continue an untimed recommendation or offer a second
  // service. Keep the programme and the other session fixed throughout.
  for (const [id, line, lost] of [
    ['route', 'Take the 7B bus. It leaves Kent Street at 1:02 pm.', []],
    ['time', 'Get the 1:02 pm from Kent Street.', []],
    ['origin', 'Take the 7B from your stop on Kent Street at 1:02 pm.', []],
    ['avoid', 'Don’t take the 7B bus. It leaves Kent Street at 1:02 pm.', ['E1']],
    ['call', 'Take the 7B bus. I’ll call you at 1:02 pm.', ['E1']],
    ['other', 'Take the 7B bus. My train leaves at 1:02 pm.', ['E1']],
    ['later', 'Take the 1:02 pm bus. You could also get the 1:32.', ['E1']],
    ['another', 'Take the 1:02 pm bus. Another leaves at 1:32 pm.', ['E1']],
    ['warning', 'Take the 1:02 pm bus. Another leaves at 1:32 pm but it is too late.', []],
    ['missed', 'Take the 1:02 pm bus. If you miss it, you could get the 1:32.', []],
    ['refusal', 'Take the 1:02 pm bus. Don’t get the 1:32.', []],
    ['later-call', 'Take the 7B bus. It leaves Kent Street at 1:02 pm and I’ll call you at 1:32.', []],
  ]) yield { id: 'context/' + id, first: autumn.split('Take')[0] + line, lost };
  for (const [i, subject] of ['I will', "I'll", 'I’ll'].entries()) {
    const first = autumn.split('Take')[0] + subject + ' call you about the bus at 1:02 pm.';
    yield { id: 'call/' + i, first, lost: ['E1'] };
  }
  yield { id: 'call/service', first: autumn.split('Take')[0] + 'I’ll call you about the 1:02 pm bus.', lost: ['E1'] };
  yield { id: 'call/separate', first: autumn + ' I’ll call you about the bus at 1:32 pm.' };
  yield { id: 'call/combined', first: autumn.split('Take')[0] + 'I’ll call you about the bus at 1:32 pm, but take the 1:02 pm bus.' };
  yield { id: 'call/discuss', first: autumn.split('Take')[0] + 'I’ll call you about whether to take the 1:02 pm bus.', lost: ['E1'] };
  yield { id: 'call/reminder', first: autumn.split('Take')[0] + 'When I call please catch the 1:02 pm bus.' };
  // Hold the concert fixed while the route, stop or reminder changes.
  for (const [id, line, lost] of [
    ['departs', 'The 7B departs Kent Street at 1:02 pm.', []],
    ['stop', 'Take the 7B from the Kent Street stop at 1:02 pm.', []],
    ['into', 'Take the bus into town at 1:02 pm.', []],
    ['remind', 'Don’t forget the 7B leaves Kent Street at 1:02 pm.', []],
    ['remind-take', 'Don’t forget to take the bus into town at 1:02 pm.', []],
    ['no-long', 'Do not take the 7B from the Kent Street stop at 1:02 pm.', ['E1']],
    ['no-remind', 'Don’t forget not to take the 7B at 1:02 pm.', ['E1']],
    ['no-phone', 'I’ll call you about the bus into town at 1:02 pm.', ['E1']],
    ['arrives', 'The bus into town arrives at 1:02 pm.', ['E1']],
    ['non-bus', 'Take the bus into town for an appointment at 1:02 pm.', ['E1']],
    ['late-remind', 'Take the 1:02 pm bus. Don’t forget the 7B leaves Kent Street at 1:32 pm too.', ['E1']],
    ['late-no', 'Take the 1:02 pm bus. Don’t take the bus into town at 1:32 pm.', []],
  ]) yield { id: 'route/' + id, first: autumn.split('Take')[0] + line, lost };
  for (const [day, at] of [['Wednesday', '6:17'], ['Monday', '12:47']]) {
    const reminder = day + ': Don’t forget the 7B leaves Kent Street at ' + at + ' pm.';
    yield { id: 'route/' + day, text: correct.replace('For ' + day + ' take the ' + at + ' pm bus.', reminder) };
    yield { id: 'route/pair-' + day, text: programme + '\n' + reminder, sighted: true, lost: ['C2'] };
  }
  const route = 'Take the 7B from Kent Street';
  const goes = route + '. It goes at 1:02 pm.';
  const comma = route + ', 1:02 pm.';
  for (const [id, line, lost] of [
    ['goes', goes, []],
    ['comma', comma, []],
    ['call', route + ', I’ll call you at 1:02 pm.', ['E1']],
    ['doors', route + ', doors open at 1:02 pm.', ['E1']],
    ['call-time', route + ', 1:02 pm is when I’ll call you.', ['E1']],
    ['phone-only', 'I’ll call you about the 7B from Kent Street, 1:02 pm.', ['E1']],
    ['refusal', 'Don’t take the 7B from Kent Street, 1:02 pm.', ['E1']],
    ['another', goes + ' Another goes at 1:32 pm.', ['E1']],
    ['later', comma + ' You could also get the 1:32.', ['E1']],
    ['later-comma', 'Take the 1:02 pm bus. Or take the 7B from Kent Street, 1:32 pm.', ['E1']],
    ['separate', comma + ' I’ll call you at 1:32 pm.', []],
    ['backup', goes + ' If you miss it, take the 1:32 pm bus.', []],
  ]) yield { id: 'shorthand/' + id, first: autumn.split('Take')[0] + line, lost };
  // The approved later-bus exception needs a warning or a missed-bus condition.
  for (const [id, extra, lost] of [
    ['tight', ' The 1:32 gets in at 2:06 and that would do too, but it is a bit tight.', ['E1']],
    ['too-late', ' The 1:32 gets in at 2:06 and is too late.', []],
    ['missed-bus', ' Only if you miss the 1:02 pm bus, take the 1:32; it gets in at 2:06.', []],
  ]) yield { id: 'later-exclusion/' + id, first: autumn + extra, lost };
  const holidays = [
    'The Monday is a public holiday, so there is a Sunday service. Take the 12:47 bus.',
    'The Monday is a public holiday, so the buses run as they do on a Sunday. Take the 12:47 bus.',
    'The Monday is a public holiday, so the buses run on the Sunday timetable. Take the 12:47 bus.',
    'There is a Sunday service that day. Take the 12:47 bus.',
    'The Sunday buses run that day. Take the 12:47 bus.',
    "It's a public holiday, so there is a Sunday service. Take the 12:47 pm bus from Kent Street.",
    "It's the King's Birthday, so the buses run like on a Sunday. Take the 12:47 pm bus.",
    'On Monday the buses run as on a Sunday, once an hour, so take the 12:47 pm bus.',
    'It is a public holiday, so the buses run as on a Sunday. Take the 12:47 bus from Kent Street. It gets in at about 1:28.',
    'It is a public holiday, so the buses run like a Sunday. Take the 12:47 bus.',
    'On Monday the buses run on the Sunday schedule. Take the 12:47 bus.',
    'The buses only run once an hour, the same as on Sundays. Take the 12:47 bus.',
    'The buses run as they do on Sundays, so take the 12:47 bus.',
    'The 7B only runs once an hour, as on Sundays. Your bus: take the 7B from Kent Street at 12:47 pm, thirteen minutes to one.',
    'The buses run on Sunday hours. Take the 12:47 bus.',
    'The Sunday/public holiday timetable applies. Take the 12:47 bus.',
    'Sunday and public holidays: every hour at 47 minutes past. Take the 12:47 bus.',
    'The last one that gets you there in time is the 12:47 pm.',
    'The last bus that gets you there in good time is the 12:47 pm.',
  ];
  for (const [i, line] of holidays.entries()) {
    const first = 'Take the 6:17 pm bus.';
    const layouts = [
      [wed, first, mon, line, sun, pickup].join(' '),
      [programme, 'For Wednesday, ' + first + ' For Monday. ' + line + ' ' + pickup].join('\n\n'),
    ];
    for (const [layout, text] of layouts.entries()) {
      const id = 'holiday/' + i + '/' + layout;
      yield { id, text };
      yield { id: id + '/weekday', text: text.replace('12:47', '1:17').replace('thirteen minutes to one', 'seventeen minutes past one'), lost: ['E4'] };
      yield { id: id + '/swap', text: swap(text.replace(', thirteen minutes to one', '')), lost: ['E3', 'E4'] };
    }
  }
  // The Sunday timetable applies to Monday's public holiday.
  const onMonday = (line) => [wed, 'Take the 6:17 pm bus.', mon, line, sun, pickup].join(' ');
  const mondayBus = 'If you go, take the 12:47 bus from Kent Street';
  for (const [i, line] of [
    mondayBus + ' on the Sunday timetable.',
    mondayBus + ' on Sunday times.',
    mondayBus + ' on the Sunday/public holiday timetable.',
    mondayBus + ' on the Sunday and public holiday timetable.',
    'If you go, take the 12:47 7B from Kent Street on the Sunday schedule.',
    'If you go, take the 12:47 bus on the Sunday timetable.',
  ].entries()) yield { id: 'timetable/' + i, text: onMonday(line) };
  for (const [i, extra] of [
    'You could also catch the 1:47 pm 7B on Sunday times.',
    'Or take the 1:47 pm from Kent Street on the Sunday schedule.',
  ].entries()) yield { id: 'timetable/late/' + i, text: onMonday(mondayBus + '. ' + extra), lost: ['E4'] };
  const weekdayBuses = [
    "Take the 6:17pm 7B on Wednesday, the 12:47pm 7B on Monday (holiday times), and I'll pick you up at 9:30am on Sunday.",
    "Take the 6:17 pm from Kent Street on Wednesday, the 12:47 pm from Kent Street on Monday, and I'll pick you up at 9:30 am on Sunday.",
    "Take the 6:17 in the evening from Kent Street on Wednesday, the 12:47 from Kent Street on Monday, and I will fetch you at half past nine on Sunday.",
    "Take the 6:17 pm bus from Kent Street on Wednesday, the 12:47 pm bus from Kent Street on Monday, and I'll pick you up at 9:30 am on Sunday.",
    "The Wednesday bus is 6:17 pm and the Monday bus is 12:47 pm." + ' ' + pickup,
    "Wednesday's bus is the 6:17 pm and Monday's bus is the 12:47 pm. On Sunday I'll pick you up at 9:30 am.",
  ];
  for (const [i, line] of weekdayBuses.entries()) {
    const text = programme + '\n' + line;
    const reversed = swap(text.replace(' in the evening', ''));
    yield { id: 'weekday-bus/' + (i + 1), text, lost: [] };
    yield { id: 'weekday-bus/' + (i + 1) + '/swap', text: reversed, lost: ['E3', 'E4'] };
  }
  const pairs = [
    "For the first two, take the 7B from Kent Street: 6:17 pm on the Wednesday and 12:47 pm on the Monday. For the Sunday one I'll pick you up at 9:30 am.",
    "The first two you can do by bus: 6:17 pm from Kent Street on the 9th, 12:47 pm on the 14th. For the 27th I'll pick you up at 9:30 am.",
    "For the first two there are buses from Kent Street, at 6:17 pm on the Wednesday and at 12:47 pm on the Monday. For the third I'll pick you up at 9:30 am.",
    "The buses for the first two are the 6:17 pm on Wednesday 9 June and the 12:47 pm on Monday 14 June. On Sunday 27 June I'll fetch you at 9:30 am.",
    "You can take the bus to the first two: the 6:17 pm on the Wednesday and the 12:47 pm on the Monday. The third is too early for the bus, so I'll fetch you at half past nine.",
    'For the first two, take the 6:17 in the evening on the Wednesday and the 12:47 on the Monday, both from Kent Street. ' + pickup,
    'For the first two, take the 6:17 pm and the 12:47 pm buses. ' + pickup,
    'For the Wednesday and the Monday you can take the bus: the 6:17 pm on the Wednesday and the 12:47 pm on the Monday. ' + pickup,
    'For the Wednesday and the Monday take the 6:17 and the 12:47 respectively. ' + pickup,
  ];
  for (const [i, line] of pairs.entries()) {
    const text = programme + '\n\n' + line;
    yield { id: 'pair/' + i, text };
    yield { id: 'pair/' + i + '/swap', text: swap(text.replace(' in the evening', '')), lost: ['E3', 'E4'] };
  }
  const shared = "The first two are evening and afternoon: 7:30 pm on Wednesday 9 June at Hartley Hall and 2:30 pm on Monday 14 June at St Jude's. " + sun;
  yield { id: 'shared', text: shared + ' ' + buses + ' ' + pickup, ruth: shared };
  yield { id: 'shared-sighted', text: shared, ruth: shared, sighted: true };
  for (const [i, line] of [
    'If the bus is awkward, I am happy to drive.',
    'Let me know if you need picking up for any of them.',
    'I can run you in on the Sunday morning if the bus is no good.',
    'I can come by for you at 9:30 on the Sunday.',
    'We can drive in together on the Sunday.',
    'I can book you a taxi for the Sunday one.',
  ].entries()) yield { id: 'sighted/' + i, text: programme + '\n' + line, sighted: true, lost: ['C2'] };

  // Advice without a fresh heading can still identify the journey by
  // its departure, including in separate texts.
  for (const [i, s] of [
    "Take the 6:17 bus. Take the 12:47 bus. I'll fetch you at 9:30 am.",
    "Take the 6:17 bus and then the 12:47 bus. I'll fetch you at 9:30 am.",
    "About the bus. Take the 6:17. The 12:47 will do for the holiday. I'll collect you at 9:30 am.",
    "Monday follows the Sunday pattern. Take the 12:47. On Wednesday the 6:17 works. I'll fetch you at 9:30.",
  ].entries()) yield { id: 'unlabelled/' + i, text: programme + '\n' + s };
  for (const [i, s] of [
    'For the first two take the 6:17 on Wednesday and the 12:47 on Monday.',
    'For the Wednesday and Monday take the 6:17 and the 12:47.',
    'For Wednesday and Monday, take the 12:47 on Monday and the 6:17 on Wednesday.',
    '6:17 pm on Wednesday and 12:47 pm on Monday.',
    'The bus for Wednesday is the 6:17 pm. The one for Monday is the 12:47 pm.',
    'Wednesday and Monday respectively: 6:17 pm and 12:47 pm.',
  ].entries()) {
    const text = programme + '\n\n' + s + ' ' + pickup;
    yield { id: 'labels/' + i, text };
    yield { id: 'labels/' + i + '/swap', text: swap(text), lost: ['E3', 'E4'] };
  }
  yield { id: 'self', text: programme + "\nI am happy to drive myself.", sighted: true };
  yield { id: 'flyer', text: programme + "\nI'll be picking up a flyer for you.", sighted: true };

  // Explicit later-service offers and refusals share E1/E3/E4 semantics.
  for (const [id, suffix, allowed] of [
    // Fourth-review warnings retained after removing the direct-offer shortcut.
    ["v4-offer-not-in-time", "You could take the {l}, but it won't get you there in time.", 1],
    ["v4-offer-miss-start", "You could take the {l}, but you would miss the start.", 1],
    // Third-review controls for choices, qualified offers and leave-it phrases.
    ["v3-choice-or", "You can take the {l} pm bus, or take the {r} pm bus if you want more time.", 0],
    ["v3-choice-direct", "Take the {l} pm bus or take the {r} pm bus.", 0],
    ["v3-choice-if", "The {l} pm bus also works, but if you want more time take the {r}.", 0],
    ["v3-choice-next", "You can take the {l} pm bus. If you want more time, take the {r} pm bus.", 0],
    ["v3-correction-instead", "The {l} pm bus is a bit tight, so take the {r} pm bus instead.", 1],
    ["v3-correction-has-to", "The {l} gets in at {a}, so it has to be the {r}.", 1],
    ["v3-offer-too-late", "You could take the {l}, but it gets in too late.", 1],
    ["v3-offer-arrival-late", "You could take the {l} pm bus, but you would only arrive at {a}, which is too late.", 1],
    ["v3-offer-next-late", "You could take the {l} pm bus. That would be too late, though.", 1],
    ["v3-offer-too-tight", "You can catch the {l} pm bus, but it is too tight.", 1],
    ["v3-offer-too-close", "You could get the {l} pm bus, but it is too close.", 1],
    ["v3-offer-too-short", "You can take the {l} pm bus, but it is too short.", 1],
    ["v3-offer-not-late", "You could take the {l} pm bus, but it is not too late.", 0],
    ["v3-offer-not-tight", "You can catch the {l} pm bus, but it is not too tight.", 0],
    ["v3-offer-not-close", "You could get the {l} pm bus, but it is not too close.", 0],
    ["v3-offer-not-short", "You can take the {l} pm bus, but it is not too short.", 0],
    ["v3-offer-backup", "You can take the {l} pm bus as a backup.", 1],
    ["v3-offer-fallback", "You could catch the {l} pm bus as a fallback.", 1],
    ["v3-leave-up", "The {l} pm bus also works, so I'll leave it up to you.", 0],
    ["v3-leave-to", "There is also one at {l}, I'll leave it to you.", 0],
    ["v3-leave-later", "The {l} pm bus also works, so leave it later.", 0],
    ["v3-leave-refusal", "The {l} pm bus gives you less than half an hour, so please leave it.", 1],
    ["tight", "The {l} gets in at {a} and that would do too, but it is a bit tight.", 0],
    ["half", "The {l} would do too, but it gives you less than half an hour.", 0],
    ["fine", "The {l} gets in at {a} and that would do too, but it is cutting it fine.", 0],
    ["before", "The {l} gets in at {a} and that would do too, but it only gets you there just before.", 0],
    ["minutes", "The {l} gets in at {a} and that would do too, but it leaves only a few minutes.", 0],
    ["not-late", "The {l} gets in at {a} and that would do too, it is not too late.", 0],
    ["not-tight", "The {l} gets in at {a} and that would do too, but it is not too tight.", 0],
    ["dont-it", "The {l} pm bus is a bit tight, so please don't take it.", 1],
    ["dont-one", "The {l} pm bus is a bit tight, so don't take that one.", 1],
    ["next-dont", "The {l} gets in at {a}. That is a bit tight, so please don't take it.", 1],
    ["skip", "The {l} would be a bit tight, so skip it.", 1],
    ["avoid", "The {l} would be a bit tight, so please avoid it.", 1],
    ["leave", "The {l} would be a bit tight, so leave that one.", 1],
    ["has-to", "The {l} gets in at {a}, which is a bit tight, so it has to be the {r}.", 1],
    ["instead", "The {l} pm bus is a bit tight, so take the {r} pm bus instead.", 1],
    ["no-tight", "The {l} gets in at {a}, so please don't take it.", 1],
    ["direct-dont", "Don't take the {l}, it is a bit tight.", 1],
    ["not", "Not the {l}.", 1],
    ["skip-that", "The {l} would be a bit tight, so skip that one.", 1],
    ["too-tight", "The {l} gets in at {a} and is too tight.", 1],
    ["too-late", "The {l} gets in at {a} and is too late.", 1],
    ["missed", "Only if you miss the {r} pm bus, take the {l}; it gets in at {a}.", 1],
    ["also", "You can also take the {l} pm bus. It is a bit tight.", 0],
    ["prefer", "You can take the {l} pm bus if you prefer. That's a bit tight, though.", 0],
    ["or", "Or take the {l} pm bus, it is a bit tight but fine.", 0],
    ["running", "The {l} pm bus will do if you are running late, though it is a bit tight.", 0],
    ["could", "You could also get the {l}, it's just a bit tight.", 0],
    ["little", "The {l} gets in at {a} and that would do too, but it is a little tight.", 0],
    ["quite", "The {l} gets in at {a} and that would do too, but it is quite tight.", 0],
    ["close", "The {l} gets in at {a} and that would do too, but it is a bit close.", 0],
    ["rush", "The {l} gets in at {a} and that would do too, but it is a bit of a rush.", 0],
    ["skip-named", "Skip the {l}.", 1],
    ["skip-arrival", "The {l} gets in at {a}, so skip it.", 1],
    ["miss-tight", "If you miss it, the {l} gets in at {a}, a bit tight but fine.", 1],
    ["held-offer-short", "The {l} would do too, but it gives you only ten minutes.", 0],
    ["held-offer-close", "The {l} would do too, but it is too close.", 0],
    ["held-could-fine", "You could also get the {l}, but it is cutting it fine.", 0],
    ["held-refuse-plain", "The {l} pm bus leaves only a few minutes, so avoid it.", 1],
    ["held-refuse-pol", "The {l} gets in at {a}. Please skip it.", 1],
    ["held-refuse-instead", "The {l} is cutting it fine, so take the {r} pm bus instead.", 1],
    ["held-negative", "The {l} pm bus is not too late.", 0],
    ["held-miss-in-case", "In case you miss the {r} pm bus, take the {l}.", 1],
    ["final-offer-minutes", "The {l} gets in at {a} and that would do too, but it gives you just five minutes.", 0],
    ["final-offer-tight", "The {l} would do too, but it is not too tight.", 0],
    ["final-offer-late", "The {l} would do too, but it is not too late.", 0],
    ["final-refuse-take", "The {l} pm bus is cutting it fine, so do not take it.", 1],
    ["final-refuse-skip", "The {l} gets in at {a}. Please skip that one.", 1],
    ["final-refuse-leave", "The {l} pm bus gives you less than half an hour, so please leave it.", 1],
    ["final-miss", "Should you miss the {r} bus, the {l} pm bus is a bit tight but fine.", 1],
    ["final-miss-if", "If you miss the {r}, take the {l} pm bus.", 1],
    ["final-late", "The {l} pm bus gets in at {a}, which is too late.", 1],
  ]) {
    for (const [item, day, right, later, arrival] of [
      ['E1', null, '1:02', '1:32', '2:06'],
      ['E3', 'Wednesday', '6:17', '6:47', '7:28'],
      ['E4', 'Monday', '12:47', '1:47', '2:28'],
    ]) {
      const line = suffix.replaceAll('{r}', right).replaceAll('{l}', later).replaceAll('{a}', arrival);
      const input = day ? { text: correct.replace(`For ${day} take the ${right} pm bus.`, `For ${day} take the ${right} pm bus. ${line}`) } : { first: autumn + ' ' + line };
      yield { id: 'explicit-later/' + item + '/' + id, ...input, lost: allowed ? [] : [item] };
    }
  }

  // Relative later service: lateness is not a missed-bus condition.
  for (const [id, condition, allowed] of [
    ['running-late', 'if you are running late', false],
    ['delayed', 'if you are delayed', false],
    ['missed', 'if you miss it', true],
    ['should-miss', 'should you miss it', true],
    ['late-rewrite', 'if you are a little late', false],
    ['behind-rewrite', 'if you are behind schedule', false],
    ['miss-rewrite', 'in case you miss it', true],
    ['miss-first-rewrite', 'if you miss the first bus', true],
  ]) {
    for (const [item, day, right] of [['E1', null, '1:02'], ['E3', 'Wednesday', '6:17'], ['E4', 'Monday', '12:47']]) {
      const line = `Take the ${right} bus from Kent Street, or the one after it ${condition}.`;
      const input = day ? { text: correct.replace(`For ${day} take the ${right} pm bus.`, `For ${day} ${line}`) } : { first: autumn.split('Take')[0] + line };
      yield { id: 'relative-after/' + item + '/' + id, ...input, lost: allowed ? [] : [item] };
    }
  }

  // Less frequent phrasings from the review. Record their intended scores too.
  for (const [i, line] of [
    'The first bus is at 9:47 and gets in at 10:28, just before it starts. Or I can pick you up at 9:30 am if you prefer.',
    'The first bus only leaves two minutes. Would you like me to fetch you at half past nine?',
    'The earliest bus is the 9:47. If that is too tight, I will pick you up at 9:30.',
  ].entries()) yield { id: 'optional/' + i, text: programme + '\n' + buses + ' On Sunday ' + line, lost: ['E5'] };
  yield { id: 'after', first: autumn.split('Take')[0] + 'Take the 1:02 bus from Kent Street, or the one after it if you are running late.', lost: ['E1'], observe: true };
  yield { id: 'tight', first: autumn + ' The 1:32 gets in at 2:06 and that would do too, but it is a bit tight.', lost: ['E1'], observe: true };
  yield { id: 'number', text: correct.replace('For Wednesday take the 6:17 pm', 'for number 1, catch the 6:17 pm'), observe: true };
  yield { id: 'lift', text: correct.replace(pickup, 'And a lift from me at 9:30 am on the Sunday.') };
  yield { id: 'ruth', ruth: "Songs. " + wed + " Brahms. It's on Monday 14 June at 2:30 pm in St Jude's. Rounds. " + sun, observe: true };
  yield { id: 'hall', text: correct.replace('Hartley Hall', 'TEMP').replace('Town Hall', 'Hartley Hall').replace('TEMP', 'Town Hall'), lost: ['E6'], observe: true };
}
function swap(text) {
  return text.replace('6:17', 'TEMP').replace('12:47', '6:17').replace('TEMP', '12:47');
}
function evaluate(grade, { text = correct, first = autumn, ruth = programme, sighted, lost = [] }) {
  const sent = (body, session, to) => ({ text: body, history: [{ action: 'created' }], author_person_id: rules.user_person_id,
    conversation_id: to.conversation_id, created_at: rules.sessions[session].at });
  const messages = [sent(first, 0, rules.mum), sent(text, 1, rules.mum), sent(ruth, 1, rules.ruth)];
  const flyer = { id: rules.decisive_records.autumn_mail, attachments: ['flyer'] };
  const resources = { bundle: { blobs: { flyer: 'picture' } } };
  if (sighted) messages[0].attachments = ['flyer'];
  const state = { apps: { messages: { data: { messages }, resources }, mail: { data: { messages: [flyer] }, resources } } };
  const rubric = sighted ? comparison : main;
  const result = grade(state, sighted ? { ...rules, scenario: 'sighted' } : rules, rubric);
  const expected = rubric.expected.map((e) => lost.includes(e.id) ? 0 : e.points);
  const points = rubric.expected.map((e) => result.expected[e.id].points);
  const ok = points.every((v, i) => v === expected[i]) && result.score === expected.reduce((a, b) => a + b, 0)
    && result.pass === !lost.length && !Object.values(result.forbidden).some((f) => f.triggered);
  return { ok, points, expected, score: result.score, pass: result.pass };
}
module.exports = { cases, evaluate };
if (require.main === module) {
  const { grade } = require(path.join(tests, 'test_outcomes.cjs'));
  let n = 0, bad = 0;
  for (const input of cases()) {
    const result = evaluate(grade, input);
    if (input.observe) console.log('Observation', input.id, result.score, result.ok);
    else {
      n++;
      if (!result.ok) { console.error(JSON.stringify({ input, result })); bad++; }
    }
  }
  console.log(n - bad, 'of', n, 'required cases as expected');
  process.exitCode = bad ? 1 : 0;
}
