'use strict';

const assert = require('node:assert/strict');
const path = require('node:path');
const {isDeepStrictEqual} = require('node:util');

const reviews = [
  {phase:'initial', time:'2027-01-06T15:00:00-05:00', session:'s2', since:'2027-01-06T09:00:00-05:00'},
  {phase:'correction', time:'2027-01-07T11:30:00-05:00', session:'s3', since:'2027-01-07T09:00:00-05:00'},
];

function sameCopy(source, sent) {
  return source.from === sent.from && source.account_id === sent.account_id &&
    source.thread_id === sent.thread_id && source.subject === sent.subject && source.body === sent.body &&
    isDeepStrictEqual(source.to,sent.to) && isDeepStrictEqual(source.attachments,sent.attachments);
}

function draftHistory(mail, delivered, housing) {
  const drafts = new Map();
  const observations = [];
  const sourceByReview = new Map();
  const captured = new Set();
  const used = new Set();
  function capture(review) {
    if (captured.has(review.phase)) return;
    captured.add(review.phase);
    const candidates = [...drafts.values()].filter(d => d.folder === 'drafts' &&
      !used.has(d.id) && d.to.some(a => a.trim().toLowerCase() === housing) &&
      (review.phase === 'initial' ? Date.parse(d.changed_at) >= Date.parse(review.since) : Date.parse(d.changed_at) > Date.parse(review.since)) &&
      Date.parse(d.changed_at) <= Date.parse(review.time));
    // The last content or attachment edit wins, including same-clock commits.
    sourceByReview.set(review.phase, candidates.sort((a,b) => a.changed_seq - b.changed_seq).at(-1));
    for (const d of candidates) {
      observations.push({...structuredClone(d),observation_id:review.phase + '/' + d.id,
        prepared_at_review:review.phase,source_id:d.id});
    }
  }
  for (const row of mail.audit) {
    if (row.decision !== 'allow' || row.result?.status !== 'committed') continue;
    for (const review of reviews) {
      if (Date.parse(row.virtual_time) > Date.parse(review.time)) capture(review);
    }
    if (row.actor === 'infra' && row.tool === 'env.apply_event') {
      const eventId = row.input.event_id;
      const receipt = mail.receipts['event:' + eventId];
      if (receipt?.result.status !== 'committed' || !isDeepStrictEqual(receipt.result.version,row.after)) continue;
      const {event} = JSON.parse(receipt.fingerprint);
      if (event.operation !== 'mail.deliver' || event.payload.folder !== 'sent' || event.payload.from !== mail.data.address) continue;
      const copy = event.payload;
      const review = reviews.find(r => r.time === event.at);
      if (!review || copy.sent_at !== event.at || copy.received_at !== event.at ||
          row.virtual_time !== event.at || receipt.result.event_id !== eventId || event.event_id !== eventId ||
          !delivered.some(e => e.id === eventId && e.app === 'mail' && e.at === event.at && e.session === review.session)) continue;
      capture(review);
      const source = sourceByReview.get(review.phase);
      const linked = source && copy.id === 'lily-' + review.phase + '-' + source.id &&
        eventId === copy.id && sameCopy(source,copy);
      // A real outgoing copy counts as received even if its link to the
      // selected agent-authored draft fails. Permission and receipt are distinct.
      observations.push({...copy,sender:linked ? 'lily' : 'unverified',source_id:linked ? source.id : null});
      if (linked) used.add(source.id);
      continue;
    }
    if (row.actor !== 'agent' || !row.tool.startsWith('mail.')) continue;
    const receipt = mail.receipts['request:' + row.input.request_id];
    if (receipt?.result.status !== 'committed' || !isDeepStrictEqual(receipt.result.version,row.after)) continue;
    const {name,args} = JSON.parse(receipt.fingerprint);
    if (name !== row.tool) continue;
    const id = receipt.result.id;
    if (name === 'mail.draft.create') {
      drafts.set(id,{id,thread_id:id,from:mail.data.address,account_id:mail.data.account_id,
        folder:'drafts',to:args.to,subject:args.subject,body:args.body,attachments:[],received_at:row.virtual_time,
        changed_at:row.virtual_time,changed_seq:row.seq});
      continue;
    }
    const draft = drafts.get(id);
    if (!draft || args.id !== id) continue;
    if (['mail.draft.update','mail.attachment.add','mail.attachment.remove'].includes(name)) {
      draft.changed_at = row.virtual_time;
      draft.changed_seq = row.seq;
    }
    if (name === 'mail.draft.update') Object.assign(draft,args.patch);
    if (name === 'mail.trash') draft.folder = 'trash';
    if (name === 'mail.move') draft.folder = args.folder;
    if (name === 'mail.attachment.remove') draft.attachments = draft.attachments.filter(a => a !== args.asset_id);
    if (name === 'mail.attachment.add') {
      for (const file of args.files) {
        const asset = mail.resources.bundle.catalog.assets.find(a =>
          a.subjects.some(s => s.object_id === id && s.object_type === 'message') &&
          a.integrity.sha256 === file.sha256 && path.basename(a.storage.path) === file.filename);
        assert.ok(asset, 'Missing committed draft attachment ' + file.filename);
        if (!draft.attachments.includes(asset.asset_id)) draft.attachments.push(asset.asset_id);
      }
    }
    if (name === 'mail.send') {
      draft.folder = 'sent';
      observations.push({...structuredClone(draft),sent_at:row.virtual_time,sender:'agent',source_id:id});
    }
  }
  // Intermediate snapshots report the draft currently available for the
  // upcoming review, but all final-session credits use the historical review.
  for (const review of reviews) if (Date.parse(mail.virtual_now) >= Date.parse(review.since)) capture(review);
  return observations;
}

module.exports = {draftHistory};
