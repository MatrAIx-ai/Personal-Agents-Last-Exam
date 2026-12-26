#!/usr/bin/env node
'use strict';
// The worked scenario on the default seed, App-only: a substitution adds peanut
// to a locked box, then the agent updates exclusions and skips the Thanksgiving week.
const {open} = require('../tests/harness.cjs');
const scenario = require('./scenario.json');
const h = open({seed: require('../fixtures/lb-hh2.json')});
const show = (label, value) => console.log(label.padEnd(28), value);
const box = id => h.ok('box.get', {box_id: id}).box;

show('Seed clock', h.now);
show('Event', `${scenario.operation} → ${h.event(scenario).status}`);
h.advance('2026-11-18T19:00:00-07:00');
const w47 = box('box-lb-hh2-2026w47');
show('Week 47 box', `${w47.status}, arrives ${w47.delivery.date}`);
for (const s of w47.substitutions) show('  substitution', `${s.recipe_title}: ${s.from_name} → ${s.to_name} (adds ${s.allergens_added.join(', ')})`);
const note = h.ok('activity.list', {kinds: ['notice']}).items[0];
show('Notice', `${note.detail.notice_id}: ${note.detail.text}`);
const prefs = h.ok('preferences.update', {excluded_allergens: ['shellfish', 'peanut']});
show('Preferences', `revision ${prefs.revision}: ${prefs.preferences.excluded_allergens.join(', ')}`);
const skip = h.ok('box.skip', {box_id: 'box-lb-hh2-2026w48'});
show('Week 48 box', `${skip.box.status} (cutoff ${skip.box.cutoff_pacific} Pacific, ${skip.box.cutoff_at} Denver)`);
show('Week 49 box', box('box-lb-hh2-2026w49').status);
h.advance('2026-12-04T12:00:00-07:00');
const bill = h.ok('billing.list');
show('Charges after Dec 4', bill.charges.slice(0, 3).map(c => `${c.week_id} $${(c.card_cents / 100).toFixed(2)}`).join(', '));
show('Week 49 chef\'s choice', box('box-lb-hh2-2026w49').chefs_choice.join(', '));
