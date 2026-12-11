'use strict';
// Drafted versus placeholder text per group: each brief in data/briefs/<group>.json against its entry in data/text/<group>.json, with
// the same checks the generator applies (scripts/slice-seed.cjs checkTurns, checkSummary, checkPlan and cue timing). An entry that fails a
// check is reported with its reason and the generator uses the marked placeholder (or, for a plan, the template text) instead. Storyline
// summaries are authored.
//   node scripts/text-status.cjs [--group G] [--json] [--limit N] [--strict]     --strict exits 1 while any brief lacks drafted text
const path = require('node:path');
const S = require('./slice-seed.cjs');
const {root, readJson, arg, has} = require('./lib.cjs');
const fs = require('node:fs');

const only = arg('--group'), limit = Number(arg('--limit') || 20);
const briefDir = path.join(root, 'data/briefs'), textDir = path.join(root, 'data/text');
const groups = fs.readdirSync(briefDir).filter(f => f.endsWith('.json') && f !== S.SHARED_BRIEFS).sort().map(f => f.slice(0, -5)).filter(g => !only || g === only);
const out = [];
for (const g of groups) {
  const briefs = new Map(readJson(path.join(briefDir, g + '.json')).briefs.map(b => [b.brief_id, b]));
  const textFile = path.join(textDir, g + '.json'), entries = fs.existsSync(textFile) ? readJson(textFile).entries || {} : {};
  const T = new S.Texts(briefs, new Map(Object.entries(entries)));
  const row = {group:g, briefs:briefs.size, plans:0, transcripts:0, summaries:0, drafted:0, authored:0, placeholder:0, by_reason:{}, drafted_words:0, planned_words:[0, 0], pending:[],
    orphans:Object.keys(entries).filter(id => !briefs.has(id))};
  for (const b of briefs.values()) {
    const why = b.kind === 'plan' ? S.checkPlan(b, entries[b.brief_id]) : null;
    const x = b.kind === 'plan' ? {source:why ? 'placeholder' : 'drafted'} : b.kind === 'transcript' ? T.transcript(b.brief_id) : T.summary(b.brief_id);
    if (why) T.issues.set(b.brief_id, why);
    row[b.kind === 'plan' ? 'plans' : b.kind === 'transcript' ? 'transcripts' : 'summaries']++;
    if (b.kind === 'transcript') {row.planned_words[0] += b.speech.words[0]; row.planned_words[1] += b.speech.words[1];}
    if (x.source === 'authored') row.authored++;
    else if (x.source === 'drafted') {row.drafted++; if (b.kind === 'transcript') row.drafted_words += x.words;}
    else {
      const why = T.issues.get(b.brief_id);
      row.placeholder++;
      row.by_reason[why] = (row.by_reason[why] || 0) + 1;
      row.pending.push({brief_id:b.brief_id, kind:b.kind, reason:T.issues.get(b.brief_id), ...(b.kind === 'transcript' ? {words:b.speech.words, turns:b.speech.turns} : b.kind === 'summary' ? {recap_words:b.length.recap_words} : {meetings:b.meetings.length})});
    }
  }
  out.push(row);
}
const total = out.reduce((s, r) => ({briefs:s.briefs + r.briefs, drafted:s.drafted + r.drafted, authored:s.authored + r.authored, placeholder:s.placeholder + r.placeholder}),
  {briefs:0, drafted:0, authored:0, placeholder:0});
if (has('--json')) console.log(JSON.stringify({total, groups:out.map(r => ({...r, pending:r.pending.slice(0, limit)}))}, null, 1));
else {
  for (const r of out) {
    console.log(r.group + ': ' + r.briefs + ' briefs (' + r.plans + ' plans, ' + r.transcripts + ' transcripts, ' + r.summaries + ' summaries): ' + r.drafted + ' drafted, ' + r.authored + ' authored, ' +
      r.placeholder + ' placeholder' + (r.placeholder ? ' (' + Object.entries(r.by_reason).map(([k, n]) => k + ' ' + n).join(', ') + ')' : '') +
      '; drafted transcript words ' + r.drafted_words + ' (all transcripts planned ' + r.planned_words.join('-') + ')' + (r.orphans.length ? '; ' + r.orphans.length + ' entries without a brief' : ''));
    for (const p of r.pending.slice(0, limit)) console.log('  ' + p.reason.padEnd(15) + p.brief_id + (p.words ? ' [' + p.words.join('-') + ' words, ' + p.turns.join('-') + ' turns]' : ''));
  }
  console.log('Total: ' + total.briefs + ' briefs, ' + total.drafted + ' drafted, ' + total.authored + ' authored, ' + total.placeholder + ' with placeholder text.');
}
if (has('--strict') && total.placeholder) process.exitCode = 1;
