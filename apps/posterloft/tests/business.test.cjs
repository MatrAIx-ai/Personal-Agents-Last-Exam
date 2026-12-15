'use strict';
// Entry point for `npm test`. Each suite runs against App code only: no runtime, no network.
for (const suite of ['contract', 'seed', 'reads', 'agenda', 'files', 'presenter', 'events', 'anchor']) {
  require(`./suite-${suite}.cjs`);
}
