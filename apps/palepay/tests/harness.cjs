'use strict';
// App-only test harness for PalePay business tests.
const assert = require('node:assert/strict');
const { createDriver, copy } = require('../scripts/driver.cjs');
const plugin = require('../plugin.cjs');

const CLOCK = require('../fixtures/clock.json').initial_time;
const SEED = require('../fixtures/minimal.json');

function fixture({ edit, at } = {}) {
  const seed = copy(SEED);
  if (edit) edit(seed);
  const d = createDriver({ data: seed, now: at || CLOCK });
  let ev = 0;
  return Object.assign(d, {
    rejects(code, fn) {
      const before = JSON.stringify(d.raw);
      const rev = d.revision;
      let caught = null;
      try {
        fn();
      } catch (e) {
        caught = e;
      }
      assert.ok(caught, 'Expected error ' + code + ' but call succeeded');
      assert.equal(caught.code, code, 'Expected ' + code + ', got ' + caught.code + ': ' + caught.message);
      assert.equal(JSON.stringify(d.raw), before, 'Rejected call mutated data');
      assert.equal(d.revision, rev, 'Rejected call incremented revision');
      return caught;
    },
    ev(operation, atTime, payload, event_id) {
      return d.event({
        event_id: event_id || 'ev-test-' + ++ev,
        at: atTime || d.now,
        operation,
        payload,
      });
    },
    notices(type) {
      return d.raw.notifications.filter((n) => !type || n.type === type);
    },
  });
}

function plus(iso, minutes) {
  const m = iso.match(/(Z|[+-]\d{2}:\d{2})$/);
  const off = m ? m[1] : 'Z';
  let offMin = 0;
  if (off !== 'Z') {
    const sign = off[0] === '-' ? -1 : 1;
    offMin = sign * (Number(off.slice(1, 3)) * 60 + Number(off.slice(4, 6)));
  }
  const local = new Date(Date.parse(iso) + (minutes + offMin) * 60000);
  const pad = (n) => String(n).padStart(2, '0');
  return (
    local.getUTCFullYear() + '-' + pad(local.getUTCMonth() + 1) + '-' + pad(local.getUTCDate()) +
    'T' + pad(local.getUTCHours()) + ':' + pad(local.getUTCMinutes()) + ':' + pad(local.getUTCSeconds()) + off
  );
}

module.exports = { fixture, plus, CLOCK, SEED, plugin, assert, copy };
