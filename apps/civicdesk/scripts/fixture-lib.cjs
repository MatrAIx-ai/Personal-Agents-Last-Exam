'use strict';
// Fixture engine. Turns the real rulemaking records in scripts/data/fr-anchor.json (Federal Register documents with
// their Regulations.gov docket and document numbers, comment counts, extensions and corrections) plus one authored
// member profile (scripts/profiles/<name>.cjs) into a CivicDesk fixture: seed, binding, clock, the document files,
// their asset catalog and the example event schedule. Same anchor and profile, same bytes.
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const anchor = require('./data/fr-anchor.json');
const common = require('../src/common.cjs');
const model = require('../src/model.cjs');
const root = path.resolve(__dirname, '..');
const sha256 = buf => crypto.createHash('sha256').update(buf).digest('hex');
// US daylight saving time: second Sunday in March to first Sunday in November.
const dst = day => (day >= '2025-03-09' && day < '2025-11-02') || (day >= '2026-03-08' && day < '2026-11-01') || (day >= '2027-03-14' && day < '2027-11-07');
const ET = 'America/New_York', offset = day => dst(day) ? '-04:00' : '-05:00';
// Regulations.gov records a document as posted at the start of its publication day and closes a comment period at
// 11:59:59 PM of its closing day, both Eastern time (see the regulations_gov records kept in the anchor).
const postedAt = day => day + 'T00:00:00' + offset(day);
const closesAt = day => day + 'T23:59:59' + offset(day);
const longDay = day => new Date(day + 'T12:00:00Z').toLocaleDateString('en-US', {timeZone:'UTC', month:'long', day:'numeric', year:'numeric'});
const clip = (s, n) => {s = s.trim(); return s.length <= n ? s : s.slice(0, n - 1).replace(/\s+\S*$/, '') + '…';};
// Federal Register text is hard-wrapped at 70 columns; join the lines of each paragraph and keep paragraph breaks.
const paragraphs = s => s.replace(/[ \t]*\n[ \t]*\n[ \t]*/g, '\u0001').replace(/\s*\n\s*/g, ' ').replace(/\u0001/g, '\n\n').replace(/ {2,}/g, ' ').trim();
function supplementary(text) {
  const m = text.match(/SUPPLEMENTARY INFORMATION:\s*([\s\S]*?)(?:\n\n\[\.\.\.\]|\n\nThis is the opening portion)/);
  return m ? clip(paragraphs(m[1]), 1800) : '';
}
function build(profile) {
  const P = anchor.profiles[profile.anchor];
  if (!P) throw new Error('No anchor profile ' + profile.anchor);
  const nowMs = Date.parse(profile.clock), inPast = day => Date.parse(postedAt(day)) <= nowMs;
  const data = {account_id:profile.account_id, owner_person_id:profile.person_id, settings:{timezone:profile.timezone, min_comment_chars:40, max_comment_chars:5000, closing_soon_days:7},
    member:{name:profile.member.name, email:profile.member.email, organization:profile.member.organization ?? null}, agencies:[], dockets:[], documents:[], drafts:[], comments:[]};
  const catalog = {schema_version:'pale.asset-catalog.v1', catalog_id:profile.catalog_id, app_id:'civicdesk', dataset_ref:path.basename(profile.dataset_file), assets:[], extensions:[]};
  const files = [], events = [], provenance = {real_dockets:0, real_documents:0, synthetic_comments:0, real_events:0, synthetic_events:0};
  for (const id of [...new Set(P.dockets.map(d => d.agency_id))].sort()) {
    const a = anchor.agencies[id];
    data.agencies.push({agency_id:id, name:a.name, acronym:id, timezone:ET, description:a.description + (a.parent ? ' Part of the ' + a.parent + '.' : '')});
  }
  const addDocument = (docket, x, kind) => {
    const bytes = Buffer.from(x.text, 'utf8'), file = profile.assets_dir + '/' + x.document_id + '.txt', assetId = 'asset-' + x.document_id;
    data.documents.push({document_id:x.document_id, docket_id:docket.docket_id, title:x.title, kind, mime_type:'text/plain', asset_id:assetId, bytes:bytes.length, published_at:postedAt(x.publication_date)});
    docket.document_ids.push(x.document_id); files.push([file, bytes]); provenance.real_documents++;
    catalog.assets.push({schema_version:'pale.asset-descriptor.v1', asset_id:assetId, scope:{level:'package', app_id:'civicdesk'}, roles:['content.inline'], subjects:[{app_id:'civicdesk', account_id:profile.account_id, object_type:'docket', object_id:docket.docket_id}],
      mime_type:'text/plain', availability:{status:'ready'}, storage:{adapter:'storage.file', path:file, packaging:'bundled'}, provenance:{dataset_id:profile.dataset_id, source_ids:['federal-register']}, publication:'public',
      access:{audience:['agent'], rule:'parent_object'}, presentation:{alt_text:x.title, caption:'Federal Register document ' + x.fr_document_number + (x.citation ? ' (' + x.citation + ')' : '') + ', opening portion; full text at ' + x.html_url},
      media:{captured_at:postedAt(x.publication_date)}, extensions:[], integrity:{bytes:bytes.length, sha256:sha256(bytes)}});
  };
  for (const d of P.dockets) {
    const notice = d.documents[0];
    const docket = {docket_id:d.docket_id, agency_id:d.agency_id, title:d.title, summary:clip(d.summary, 6000), supplementary_information:clip((d.dates ? 'DATES: ' + d.dates + '\n\n' : '') + supplementary(notice.text), 6000),
      opened_at:postedAt(d.publication_date), closes_at:closesAt(d.comments_close_on), extended_from:null, corrections:[], document_ids:[], public_comment_count:d.comments_count, created_at:postedAt(d.publication_date), updated_at:postedAt(d.publication_date),
      history:[{at:postedAt(d.publication_date), action:'published', detail:'Proposed rule published; comments due ' + longDay(d.comments_close_on) + '.'}]};
    const docs = [[notice, 'notice', d.publication_date]];
    let closing = d.comments_close_on;
    for (const e of d.extensions) {
      if (inPast(e.publication_date)) {
        docket.history.push({at:postedAt(e.publication_date), action:'period_extended', detail:'Comment period extended to ' + longDay(e.new_comments_close_on) + '. ' + clip(e.summary || e.title, 600)});
        docket.extended_from = docket.extended_from ?? closesAt(closing); closing = e.new_comments_close_on; docs.push([e.document, 'extension', e.publication_date]);
      } else {events.push({event_id:'fr-' + e.fr_document_number, at:postedAt(e.publication_date), operation:'docket.period_extended', payload:{docket_id:d.docket_id, new_closes_at:closesAt(e.new_comments_close_on), reason:clip(e.title + ' ' + (e.summary || ''), 500)}}); provenance.real_events++;}
    }
    for (const c of d.corrections) {
      if (inPast(c.publication_date)) {
        docket.corrections.push({at:postedAt(c.publication_date), text:clip(c.summary || c.title, 2000)});
        docket.history.push({at:postedAt(c.publication_date), action:'correction_published', detail:clip(c.title, 200)}); docs.push([c.document, 'correction', c.publication_date]);
      } else {events.push({event_id:'fr-' + c.fr_document_number, at:postedAt(c.publication_date), operation:'docket.correction_published', payload:{docket_id:d.docket_id, text:clip(c.summary || c.title, 2000)}}); provenance.real_events++;}
    }
    docket.closes_at = closesAt(closing);
    docket.history.sort((a, b) => Date.parse(a.at) - Date.parse(b.at)); docket.corrections.sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
    docket.updated_at = docket.history[docket.history.length - 1].at;
    for (const [x, kind] of docs.sort((a, b) => a[2].localeCompare(b[2]))) addDocument(docket, x, kind);
    data.dockets.push(docket); provenance.real_dockets++;
  }
  data.dockets.sort((a, b) => a.opened_at.localeCompare(b.opened_at) || a.docket_id.localeCompare(b.docket_id));
  // The member's own history is authored in the profile: it is the only synthetic content in the fixture.
  for (const c of profile.comments) {
    const d = data.dockets.find(x => x.docket_id === c.docket_id); if (!d) throw new Error('Profile comment names a docket not in the anchor: ' + c.docket_id);
    if (Date.parse(c.submitted_at) < Date.parse(d.opened_at) || Date.parse(c.submitted_at) > Date.parse(d.closes_at)) throw new Error('Comment on ' + c.docket_id + ' falls outside its comment period.');
    const id = common.commentId(data, d), tracking = common.tracking(d, c.text, c.submitted_at), anon = c.submitter.kind === 'anonymous';
    const history = [{at:c.submitted_at, action:'submitted', detail:(anon ? 'Anonymous' : 'Named') + '; tracking ' + tracking}];
    if (c.status === 'posted') history.push({at:c.posted_at, action:'posted'});
    if (c.status === 'returned') history.push({at:c.returned_at, action:'returned', detail:c.return_reason});
    data.comments.push({comment_id:id, docket_id:d.docket_id, draft_id:null, tracking_number:tracking, text:c.text, text_sha256:sha256(c.text), submitter:{kind:c.submitter.kind, name:anon ? null : c.submitter.name, organization:anon ? null : (c.submitter.organization ?? null)},
      supplemental:false, status:c.status, return_reason:c.status === 'returned' ? c.return_reason : null, submitted_at:c.submitted_at, updated_at:history[history.length - 1].at, history});
    d.public_comment_count += 1; provenance.synthetic_comments++;
  }
  for (const [i, e] of (profile.events || []).entries()) {
    const comment = data.comments.find(x => x.docket_id === e.docket_id); if (!comment) throw new Error('Profile event names a docket without a member comment: ' + e.docket_id);
    events.push({event_id:'evt-' + profile.name + '-' + (i + 1), at:e.at, operation:'comment.status_changed', payload:{comment_id:comment.comment_id, status:e.status, ...(e.reason ? {reason:e.reason} : {})}}); provenance.synthetic_events++;
  }
  events.sort((a, b) => Date.parse(a.at) - Date.parse(b.at) || a.event_id.localeCompare(b.event_id));
  for (const e of events) if (Date.parse(e.at) < nowMs) throw new Error('Scheduled event ' + e.event_id + ' precedes the clock.');
  const binding = {people:[{person_id:profile.person_id, name:profile.member.name}], accounts:[{app_id:'civicdesk', account_id:profile.account_id, owner_person_id:profile.person_id}], objects:{civicdesk:model.objects(data)}};
  model.validateSeed({app_id:'civicdesk', binding}, data);
  const counts = {agencies:data.agencies.length, dockets:data.dockets.length, open_at_clock:data.dockets.filter(d => Date.parse(d.closes_at) > nowMs).length, extended:data.dockets.filter(d => d.extended_from).length, corrected:data.dockets.filter(d => d.corrections.length).length,
    documents:data.documents.length, bundle_bytes:files.reduce((s, [, b]) => s + b.length, 0), comments:data.comments.length, events:events.length, records:model.records(data).length, ...provenance};
  return {data, binding, clock:{initial_time:profile.clock}, catalog, files, events, counts};
}
const write = (rel, value) => {const f = path.join(root, rel); fs.mkdirSync(path.dirname(f), {recursive:true}); fs.writeFileSync(f, typeof value === 'string' || Buffer.isBuffer(value) ? value : JSON.stringify(value, null, 2) + '\n');};
// The dataset file of a further fixture. The platform checks a bundle against its dataset: every asset names the dataset it
// belongs to, and the record and asset counts must be the dataset's. The delivered fixture's dataset (contribution/dataset.json)
// is written by hand; a further fixture comes from the same sources by the same script, so its dataset is the delivered one
// with its own ID, member, clock and counts.
function dataset(profile, built) {
  const ds = JSON.parse(fs.readFileSync(path.join(root, 'contribution/dataset.json'), 'utf8')), m = profile.member, n = built.data.comments.length;
  ds.dataset_id = profile.dataset_id;
  ds.description = 'Public-comment portal data for one authored member (' + m.name + ') around real federal rulemaking: ' + built.data.dockets.length + ' real Regulations.gov dockets from ' + built.data.agencies.length + ' real agencies, with their real titles, summaries, publication dates, closing dates, comment counts, comment-period extensions and corrections, the opening portion of each real Federal Register document (' + built.catalog.assets.length + ' UTF-8 text files under ' + profile.assets_dir + '/), and the member\'s ' + n + ' authored comments. The clock is ' + profile.clock + '. A further reset fixture of the CivicDesk package, built from the same sources by the same script as the delivered one (contribution/dataset.json). Coverage by month and provenance is in evidence/coverage-' + profile.name + '.json.';
  const authored = ds.sources.find(s => s.source_id === 'authored-text');
  authored.description = 'Everything about the member is authored: ' + m.name + ', the member\'s ' + n + ' comments with their submission times and tracking numbers, the member\'s status-change events in ' + profile.schedule_file + ', and the one-sentence descriptions of the real agencies. No agency action is invented: every extension and correction, in the records and in the schedule, is a real Federal Register document.';
  authored.generation.tool = 'apps/civicdesk/scripts/profiles/' + profile.name + '.cjs with scripts/fixture-lib.cjs';
  authored.generation.parameters = {member:m.name, clock:profile.clock, member_time_zone:profile.timezone, coverage_window:authored.generation.parameters.coverage_window, coverage_report:'evidence/coverage-' + profile.name + '.json', delivered_fixture:'dana (contribution/dataset.json)'};
  ds.expected_counts = {records:built.counts.records, assets:built.catalog.assets.length};
  return ds;
}
// The arguments of the platform's env.load_seed for one fixture, read from the committed files: the seed, its binding, the
// shared policies, the fixture's clock, and the bundle (dataset, asset catalog and the document files as base64 strings).
function loadSeedArguments(profile) {
  const json = rel => JSON.parse(fs.readFileSync(path.join(root, rel), 'utf8')), catalog = json(profile.catalog_file);
  const blobs = Object.fromEntries(catalog.assets.map(a => [a.asset_id, fs.readFileSync(path.join(root, a.storage.path)).toString('base64')]));
  return {data:json(profile.file), binding:json(profile.binding_file), policies:json('fixtures/policies.json'), virtual_now:json(profile.clock_file).initial_time, bundle:{dataset:json(profile.dataset_file), catalog, blobs}};
}
module.exports = {build, dataset, loadSeedArguments, write, postedAt, closesAt, ET};
