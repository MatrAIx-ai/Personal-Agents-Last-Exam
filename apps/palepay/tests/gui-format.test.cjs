'use strict';
// Unit tests for PalePay GUI pure formatting helpers (gui/format.mjs).
const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

let fmt;

describe('gui/format.mjs', () => {
  it('formats USD, parses dollar inputs, computes instant transfer fees, and renders human labels', async () => {
    fmt = await import(pathToFileURL(path.resolve(__dirname, '../gui/format.mjs')).href);

    assert.equal(fmt.formatUsd(0), '$0.00');
    assert.equal(fmt.formatUsd(39000), '$390.00');
    assert.equal(fmt.formatUsd(195000), '$1,950.00');
    assert.equal(fmt.formatUsd(4500, { signed: true }), '+$45.00');
    assert.equal(fmt.formatUsd(-1250), '-$12.50');

    assert.equal(fmt.parseDollarsToCents('38.50'), 3850);
    assert.equal(fmt.parseDollarsToCents('$1,700'), 170000);
    assert.equal(fmt.parseDollarsToCents('0.00'), null);
    assert.equal(fmt.parseDollarsToCents('0.00', { allowZero: true }), 0);
    assert.equal(fmt.parseDollarsToCents('0', { allowZero: true }), 0);
    assert.equal(fmt.parseDollarsToCents('abc'), null);
    for (const invalid of ['1,00', '1 2', '1$2', '3,,500', '1,23,000', '4.0,0']) assert.equal(fmt.parseDollarsToCents(invalid), null, invalid);

    assert.equal(fmt.instantFeeCents(99), null);
    assert.equal(fmt.instantFeeCents(100), 25);
    assert.equal(fmt.instantFeeCents(3300), 50);
    assert.equal(fmt.instantFeeCents(10000), 150);
    assert.equal(fmt.instantFeeCents(200000), 1500);

    assert.equal(fmt.audienceLabel('public'), 'Public');
    assert.equal(fmt.audienceLabel('friends'), 'Friends');
    assert.equal(fmt.audienceLabel('private'), 'Private');
    assert.equal(fmt.statusLabel('pending'), 'Pending');
    assert.equal(fmt.decisionLabel('granted'), 'Granted');
    assert.equal(fmt.decisionLabel('denied'), 'Denied');
    assert.equal(fmt.approvalStatusLabel('active'), 'Active');
    assert.equal(fmt.approvalStatusLabel('used'), 'Used');
    assert.equal(fmt.approvalStatusLabel('voided'), 'Voided');
    assert.equal(fmt.formatReason('bank_rejected'), 'Bank rejected');
    assert.equal(fmt.formatReason('bank_routing_timeout'), 'Bank routing timeout');
    assert.equal(fmt.initials('Owen Park'), 'OP');
    assert.match(fmt.avatarColorClass('pr-owen-1'), /^av-tone-[0-7]$/);
    assert.match(fmt.humanError({ status: 'preview_stale' }), /no longer holds/i);
    assert.match(fmt.humanError({ status: 'epoch_reset' }), /reset.*new preview/i);

    const mismatch = fmt.humanError({
      status: 'approval_mismatch',
      message: 'No approval matches this preview; differing fields: amount_cents, funding_source, audience.',
    });
    assert.match(mismatch, /amount, funding source, audience/i);
    assert.ok(!/[a-z]+_[a-z]+/.test(mismatch), 'humanError must not leak raw snake_case: ' + mismatch);

    const notFound = fmt.humanError({ status: 'not_found', message: 'Payment request not found: rq-0012' });
    assert.ok(!/rq-0012/.test(notFound), 'humanError must not leak internal IDs: ' + notFound);

    const unknown = fmt.humanError({ status: 'some_unknown_code', message: 'raw internal_id pm-9999' });
    assert.ok(!/pm-9999|some_unknown_code|internal_id/.test(unknown), 'fallback must not leak raw strings: ' + unknown);

    // DST fall-back disambiguation: same wall-clock 1:30 AM in America/Los_Angeles must distinguish PDT vs PST.
    const dstBefore = fmt.formatDateTime('2025-11-02T01:30:00-07:00');
    const dstAfter = fmt.formatDateTime('2025-11-02T01:30:00-08:00');
    assert.match(dstBefore, /PDT/);
    assert.match(dstAfter, /PST/);
    assert.notEqual(dstBefore, dstAfter);
  });
});
