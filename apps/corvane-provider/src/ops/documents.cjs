'use strict';
/*
 * Documents and notices.
 * Handlers: (ctx, data, args) -> {data, result}; result has exactly the keys of the operation's output in
 * src/contract.cjs, without status, app_id and version (Core adds them). Both operations are reads.
 * Booklets are documents[]; notices are notices[], which the notice.posted event adds to.
 */
const {fail} = require('../contract.cjs');
const {ref} = require('./shared.cjs');
const {newestFirst} = require('./workflow-shared.cjs');

/** documents.list: booklets in plan order (seed order within a plan), notices newest first. */
function list(ctx, data) {
  const planIndex = booklet => data.plans.findIndex(p => p.id === booklet.plan_id);
  return {
    data,
    result: {
      booklets: data.documents.slice().sort((a, b) => planIndex(a) - planIndex(b))
        .map(b => ({document_id: b.id, title: b.title, plan: ref(data.plans, b.plan_id)})),
      notices: newestFirst(data.notices, n => n.posted_at).map(n => ({notice_id: n.id, title: n.title, posted_at: n.posted_at}))
    }
  };
}

/** documents.get: document_id names a booklet or a notice. */
function get(ctx, data, args) {
  const booklet = data.documents.find(d => d.id === args.document_id);
  if (booklet) {
    return {data, result: {document: {document_id: booklet.id, kind: 'booklet', title: booklet.title,
      plan: ref(data.plans, booklet.plan_id), posted_at: null,
      sections: booklet.sections.map(s => ({heading: s.heading, text: s.text})), text: null}}};
  }
  const notice = data.notices.find(n => n.id === args.document_id);
  if (!notice) fail('not_found', 'No booklet or notice has the ID ' + args.document_id + '.');
  return {data, result: {document: {document_id: notice.id, kind: 'notice', title: notice.title, plan: null,
    posted_at: notice.posted_at, sections: [], text: notice.text}}};
}

module.exports = {list, get};
