'use strict';
// Build the resource half of env.load_seed for images already attached at the seed clock.
const {createHash} = require('node:crypto');
const {assetReferences} = require('../src/model.cjs');

function seedBundle(data, taskId) {
  const dataset = structuredClone(require('../contribution/dataset.json'));
  const catalog = {...require('../contribution/assets.catalog.json'), assets: []};
  const blobs = {};
  dataset.dataset_id = 'postyard-task-import';
  dataset.description = 'Task-supplied Postyard records and image attachments.';
  dataset.record_source_ids = ['task-import'];
  dataset.sources = [{source_id: 'task-import', kind: 'unspecified', description: 'Provided by the task author.',
    uri: null, license: 'UNSPECIFIED', usage: 'review_required', collection: null, generation: null}];
  dataset.review = {status: 'pending', reviewer: null, notes: 'Task authors can supply provenance in the bundle.'};
  dataset.transformations = [];
  dataset.quality_policy.duplicate_assets = 'allow';
  for (const {asset_id, object_id, object_type} of assetReferences(data)) {
    const existing = catalog.assets.find(item => item.asset_id === asset_id);
    if (existing) {
      if (existing.subjects[0].object_id !== object_id) throw Error('Use a distinct seed asset_id for each parent of ' + asset_id);
      continue;
    }
    const image = (data.media || []).find(item => item.asset_id === asset_id);
    if (!image) throw Error('Missing seed media for ' + asset_id);
    const sha256 = createHash('sha256').update(Buffer.from(image.bytes_base64, 'base64')).digest('hex');
    catalog.assets.push({
      schema_version: 'pale.asset-descriptor.v1', asset_id, scope: {level: 'task', app_id: 'postyard', task_id: taskId},
      roles: ['content.inline'], subjects: [{app_id: 'postyard', account_id: data.account_id, object_type, object_id}],
      mime_type: image.mime, availability: {status: 'ready'},
      // The bytes travel once in bundle.blobs; do not duplicate them in the descriptor.
      storage: {adapter: 'storage.file', packaging: 'bundled', path: asset_id},
      integrity: {bytes: image.byte_length, sha256}, media: {image: {width: image.width, height: image.height}},
      provenance: {dataset_id: dataset.dataset_id, source_ids: dataset.record_source_ids},
      publication: 'restricted', access: {audience: ['agent'], rule: 'parent_object'}, extensions: []
    });
    blobs[asset_id] = image.bytes_base64;
  }
  dataset.expected_counts = {assets: catalog.assets.length, records: data.posts.length + data.notes.length};
  return {dataset, catalog, blobs};
}
module.exports = {seedBundle};
