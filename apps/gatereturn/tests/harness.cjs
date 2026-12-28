'use strict';

const plugin = require('../plugin.cjs');
const baseline = require('../fixtures/minimal.json');
const binding = require('../fixtures/binding.json');
const {initial_time} = require('../fixtures/clock.json');

// App-only evidence. The MCP suite exercises the actual Core host separately.
function fixture(seed = baseline) {
  const snapshot = {data: structuredClone(seed), virtual_now: initial_time, receipts: {}};
  const version = {epoch: 1, revision: 0};
  const context = role => ({app_id: 'gatereturn', binding, role, virtual_now: snapshot.virtual_now});
  plugin.validateSeed(context('agent'), snapshot.data);
  const result = out => structuredClone({...out, version});
  function mutation(role, work, at = snapshot.virtual_now) {
    try {
      const ctx = {...context(role), virtual_now: at};
      const {data, output} = work(ctx, structuredClone(snapshot.data));
      plugin.validateSeed(ctx, data);
      snapshot.data = data;
      snapshot.virtual_now = at;
      version.revision++;
      return result({status: 'committed', ...output});
    } catch (error) {
      if (!error.code) throw error;
      return result({status: error.code, message: error.message, applied: false});
    }
  }
  const agent = {
    call(name, args) {
      if (!name.endsWith('.preview') && !name.endsWith('.confirm')) {
        const out = plugin.handleTool(context('agent'), structuredClone(snapshot.data), name, args);
        return result({status: 'ok', ...out.result});
      }
      return mutation('agent', (ctx, data) => {
        const out = plugin.handleTool(ctx, data, name, args);
        return {data: out.data, output: out.result};
      });
    }
  };
  const infra = {
    call(name, args) {
      switch (name) {
        case 'env.snapshot':
          return result({status: 'ok', snapshot});
        case 'env.event_status':
          return result({status: 'ok', receipt: snapshot.receipts[args.event_id] || null});
        case 'env.advance_time':
          return mutation('infra', (_ctx, data) => ({data, output: {advanced: true}}), args.virtual_now);
        case 'env.apply_event': {
          const applied = mutation('infra', (ctx, data) =>
            ({data: plugin.applyEvent(ctx, data, args.event), output: {event_id: args.event.event_id}}), args.event.at);
          if (applied.status === 'committed') snapshot.receipts[args.event.event_id] = applied;
          return applied;
        }
        default:
          throw new Error('Unknown test operation: ' + name);
      }
    }
  };
  return {agent, infra};
}

module.exports = {fixture};
