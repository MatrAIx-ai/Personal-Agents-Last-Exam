'use strict';
// The edition's rules, and the file checklist the "files" rule generates for one paper.
const {FILE_KINDS, FILE_TYPES} = require('./constants.cjs');
const {fail, copy, at} = require('./util.cjs');
const {utc, local} = require('./time.cjs');

// The versions of one rule for one presentation type, oldest first. A rule published for "all"
// applies to every type that has no rule of its own.
function versionsOf(data, editionId, topic, type) {
  const of = t => data.policies.filter(p => p.edition_id === editionId && p.topic === topic && p.presentation_type === t);
  const exact = of(type);
  return (exact.length ? exact : of('all')).sort((a, b) => a.version - b.version);
}
const inForce = (versions, when) => versions.filter(p => at(p.effective_at) <= at(when)).at(-1) || null;

// Which files this paper owes, with each slot's deadline, lock and file on file. `strict` decides
// whether a paper type without a rule is an error (no_policy) or simply has no checklist.
function checklist(ctx, data, ix, paper, strict) {
  const ed = ix.editions.get(paper.edition_id);
  const policy = inForce(versionsOf(data, ed.id, 'files', paper.type), ctx.virtual_now);
  const virtual = ix.registration.get(`${ed.id}|${paper.presenter_id}`) === 'virtual';
  const requirements = policy && ((virtual && policy.rule.virtual_files) || policy.rule.files);
  if (!requirements) {
    if (strict) fail('no_policy', `${ed.name} has no rule "files" for ${paper.type}.`);
    return null;
  }
  const slots = FILE_KINDS.map(kind => {
    const slot = data.deliverables.find(d => d.paper_id === paper.id && d.kind === kind);
    const last = slot ? slot.versions.at(-1) : undefined, onFile = !!last && last.withdrawn_at === null;
    return {kind, requirement: requirements[kind], allowed_mime_types: FILE_TYPES[kind], deadline: utc(ed.deadlines[kind]), deadline_local: local(ed, ed.deadlines[kind]),
      locked: at(ctx.virtual_now) > at(ed.deadlines[kind]), status: onFile ? 'on_file' : 'missing',
      file: onFile ? {version: last.n, filename: last.filename, mime_type: last.mime_type, size_bytes: last.size_bytes, sha256: last.sha256, uploaded_at: utc(last.uploaded_at)} : null,
      history: slot ? copy(slot.versions) : []};
  });
  return {paper_id: paper.id, number: paper.number, type: paper.type, max_file_bytes: ed.max_file_bytes, rule_version: policy.version,
    rule_effective_at: utc(policy.effective_at), slots};
}
module.exports = {versionsOf, inForce, checklist};
