'use strict';
// Distinguish the evidence from its parent record in rules and trace reports.
module.exports = function sourceKey({ app, record_id, asset_id, number, archived }) {
  const key = app + '/' + record_id;
  if (asset_id) return key + '/attachments/' + asset_id;
  if (number) return key + '/versions/' + number;
  if (archived) return key + '/archived';
  return key;
};
