'use strict';

const world = require('./world.cjs');
const {state, messages, number, fixture} = JSON.parse(require('fs').readFileSync(0, 'utf8'));
world.useFixture(fixture, Boolean(fixture));
for (const {text, sinceClosure} of messages) {
  world.absorbDrafts(state, text, fixture, Boolean(state.chosen), number);
  if (sinceClosure && !state.told)
    state.told = world.affirmativeClosure(text, number, fixture);
}
process.stdout.write(JSON.stringify(state));
