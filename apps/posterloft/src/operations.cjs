'use strict';
// Tool dispatch. Each module answers the tools it owns and returns undefined for the rest.
const {fail} = require('./util.cjs');
const views = require('./views.cjs');

const writers = [require('./stars.cjs'), require('./deliverables.cjs'), require('./presenter.cjs'), require('./requests.cjs')];
function handleTool(ctx, data, name, args) {
  const answer = views.read(ctx, data, name, args);
  if (answer) return {data, result: answer};
  for (const module of writers) {
    const result = module.handle(ctx, data, name, args);
    if (result) return {data, result};
  }
  return fail('unknown_tool', 'Unknown Posterloft operation.');
}
module.exports = {handleTool, writers};
