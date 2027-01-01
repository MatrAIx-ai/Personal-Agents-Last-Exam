'use strict';
// handleTool dispatch. Core has already checked permissions, input schema, request_id idempotency and
// expected_version; handlers receive a working copy and return {data, result}. Read handlers never mutate.
const diary = require('./diary.cjs');
const foods = require('./foods.cjs');
const targets = require('./targets.cjs');
const biometrics = require('./biometrics.cjs');
const areas = require('./areas.cjs');
const {APP, fail} = require('./common.cjs');

const READS = {
  'diary.get': diary.diaryGet,
  'diary.range': diary.diaryRange,
  'foods.search': (ctx, data, args) => foods.search(data, args),
  'foods.get': (ctx, data, args) => foods.get(data, args),
  'recipes.list': areas.reads['recipes.list'],
  'recipes.get': areas.reads['recipes.get'],
  'targets.get': targets.get,
  'targets.history': targets.history,
  'biometrics.list': biometrics.list,
  ...areas.reads
};
const WRITES = {
  'entries.add': diary.add,
  'entries.update': diary.update,
  'entries.delete': diary.remove,
  'entries.copy': diary.copyEntries,
  'days.set_note': diary.setNote,
  'days.complete': diary.complete,
  'days.reopen': diary.reopen,
  'foods.create_custom': foods.createCustom,
  'foods.update_custom': foods.updateCustom,
  'foods.archive_custom': foods.archiveCustom,
  'foods.restore_custom': foods.restoreCustom,
  'targets.set': targets.set,
  'biometrics.add': biometrics.add,
  'biometrics.update': biometrics.update,
  'biometrics.delete': biometrics.remove,
  ...areas.writes
};

function handleTool(ctx, data, name, args) {
  const action = name.startsWith(APP + '.') ? name.slice(APP.length + 1) : null;
  // request_id and expected_version belong to Core; business handlers never see them.
  const {request_id: _request, expected_version: _version, ...input} = args || {};
  if (action && Object.hasOwn(READS, action)) return {data, result: READS[action](ctx, data, input)};
  if (action && Object.hasOwn(WRITES, action)) return {data, result: WRITES[action](ctx, data, input)};
  fail('unknown_tool', 'Unknown business operation.');
}

module.exports = {handleTool, READS, WRITES};
