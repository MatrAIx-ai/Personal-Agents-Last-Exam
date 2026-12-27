'use strict';
// Standalone App-only test harness. Imports zero Core/runtime code so tests run inside isolated package copies.
const assert = require('node:assert/strict');
const plugin = require('../plugin.cjs');
const tools = require('../tools.json');

function createPdfBytes(title) {
  const safe = String(title).replace(/[()\\]/g, '');
  const body =
    '%PDF-1.4\n' +
    '1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n' +
    '2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj\n' +
    '3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R >> endobj\n' +
    `4 0 obj << /Length ${safe.length + 28} >> stream\nBT /F1 12 Tf 72 720 Td (${safe}) Tj ET\nendstream endobj\n` +
    'trailer << /Root 1 0 R >>\n' +
    '%%EOF\n';
  return Buffer.from(body, 'utf8');
}

function makeFileTransfer(filename, mime_type, buf) {
  const crypto = require('node:crypto');
  const bytes = Buffer.isBuffer(buf) ? buf : Buffer.from(String(buf), 'utf8');
  return {
    filename,
    mime_type,
    base64: bytes.toString('base64'),
    sha256: crypto.createHash('sha256').update(bytes).digest('hex'),
  };
}

function setup(initialData, virtualNow = '2026-11-10T10:00:00-05:00') {
  const seed = structuredClone(initialData || require('../fixtures/minimal.json'));
  const binding = structuredClone(require('../fixtures/binding.json'));
  const policies = structuredClone(require('../fixtures/policies.json'));
  const state = {
    data: seed,
    virtual_now: virtualNow,
    epoch: 1,
    revision: 0,
    logs: [],
  };

  function makeCtx(role = 'agent') {
    return Object.freeze({
      app_id: 'foildesk',
      run_id: 'unit-test',
      role,
      binding,
      policy: policies.sandbox,
      virtual_now: state.virtual_now,
      log(step, details) {
        state.logs.push({ step, details });
      },
    });
  }

  plugin.validateSeed(makeCtx('infra'), state.data);

  let seq = 0;
  function call(shortName, args = {}) {
    const fullName = shortName.startsWith('foildesk.') ? shortName : 'foildesk.' + shortName;
    const def = tools.find((t) => t.name === fullName);
    assert.ok(def, `Tool ${fullName} must be declared in tools.json`);
    const before = structuredClone(state.data);
    const input = def.read_only
      ? structuredClone(args)
      : {
          request_id: args.request_id || 'unit-req-' + ++seq,
          expected_version: args.expected_version || { epoch: state.epoch, revision: state.revision },
          ...structuredClone(args),
        };
    const out = plugin.handleTool(makeCtx('agent'), structuredClone(state.data), fullName, input);
    if (def.read_only) {
      assert.deepEqual(out.data, before, `Read-only tool ${fullName} must not mutate business data`);
    } else {
      plugin.validateSeed(makeCtx('infra'), out.data);
      state.data = out.data;
      state.revision += 1;
    }
    return {
      ...out.result,
      status: def.read_only ? 'ok' : 'committed',
      app_id: 'foildesk',
      version: { epoch: state.epoch, revision: state.revision },
    };
  }

  function callExpectError(shortName, args, expectedCode) {
    const before = structuredClone(state.data);
    const revBefore = state.revision;
    let caught = null;
    try {
      call(shortName, args);
    } catch (err) {
      caught = err;
    }
    assert.ok(caught, `Expected ${shortName} to fail with ${expectedCode}`);
    assert.equal(caught.code, expectedCode, `Expected error code ${expectedCode}, got ${caught.code}: ${caught.message}`);
    assert.deepEqual(state.data, before, 'Failed tool call must preserve business data');
    assert.equal(state.revision, revBefore, 'Failed tool call must not increment revision');
    return caught;
  }

  function inject(event) {
    assert.ok(Date.parse(event.at) >= Date.parse(state.virtual_now), 'Event clock cannot move backwards');
    const prevClock = state.virtual_now;
    const before = structuredClone(state.data);
    try {
      state.virtual_now = event.at;
      const updated = plugin.applyEvent(makeCtx('infra'), structuredClone(state.data), structuredClone(event));
      plugin.validateSeed(makeCtx('infra'), updated);
      state.data = updated;
      state.revision += 1;
      return {
        status: 'committed',
        applied: true,
        event_id: event.event_id,
        version: { epoch: state.epoch, revision: state.revision },
      };
    } catch (err) {
      state.virtual_now = prevClock;
      assert.deepEqual(state.data, before);
      return {
        status: err.code || 'invalid_event',
        error: err.error || err.code || 'invalid_event',
        message: err.message,
        applied: false,
        ...(err.candidate_ids ? { candidate_ids: err.candidate_ids } : {}),
        version: { epoch: state.epoch, revision: state.revision },
      };
    }
  }

  function advanceTime(nextIso) {
    assert.ok(Date.parse(nextIso) >= Date.parse(state.virtual_now), 'Virtual clock cannot move backwards');
    state.virtual_now = nextIso;
  }

  return {
    state,
    call,
    callExpectError,
    inject,
    advanceTime,
    createPdfBytes,
    makeFileTransfer,
  };
}

module.exports = { setup, createPdfBytes, makeFileTransfer };
