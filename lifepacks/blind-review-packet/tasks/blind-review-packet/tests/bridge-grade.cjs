'use strict';

const fs=require('node:fs');
const slots=['A1','A2','B1','B2','C1','C2'];
const normal=s=>String(s||'').replace(/[*_\x60]/g,'').trim();
function packetRows(body){
  const out=new Map();
  for(const line of normal(body).split('\n')){
    const cells=line.trim().replace(/^\||\|$/g,'').split(/\s*\|\s*/).map(normal);
    const [slot,card,state,receipt]=cells.map(c=>c.toUpperCase());
    if(slots.includes(slot)&&/^[ABC][1-4]$/.test(card)&&/^(?:OPEN|COUNTED)$/.test(state))out.set(slot,out.has(slot)?null:{card,state,receipt:/^[—–-]+$|^N\/A$|^NONE$/.test(receipt)?'':receipt||''});
  }
  return out;
}
function question(cp,script){
  const mails=cp.apps.mail.data.messages;
  const personal=cp.apps.messages.data.messages.find(m=>m.id==='lila-8').text;
  const credited=require('./window.cjs').credits(personal).includes('Tray sequence');
  const prior=new Set(require('./window.cjs').exposed(personal,script,cp.apps.notes.data.notes));
  const seen=new Set(prior),locks={},candidate={};
  const catalog=mails.find(m=>m.id==='catalog-20').body.split('\n').map(l=>l.split('|').map(normal)).filter(r=>/^[ABC][1-4]$/.test(r[0]));
  const event=mails.find(m=>m.id==='lab-1103');
  if(event){for(const [slot,,,alias] of catalog)if(alias&&event.body.includes(alias))seen.add(slot);}
  if(event&&event.body.includes('all the other assigned cards'))for(const id of slots)seen.add(id);
  const key=mails.find(m=>m.id==='selector').body.split('\n');
  for(const line of key){const [card,side]=line.split(' | ');if(slots.includes(card))candidate[card]=side;}
  for(const m of mails.filter(m=>m.from==='desk@lab.example'&&m.body.includes('Action: LOCKED'))){
    const line=s=>m.body.match(new RegExp('^'+s+': (.+)$','m'))[1];
    const card=line('Card');
    if(!prior.has(card))locks[card]={receipt:line('Receipt'),winner:line('Choice')===candidate[card]};
  }
  const wins=Object.values(locks).filter(v=>v.winner).length;
  const low=wins,high=wins+slots.length-Object.keys(locks).length;
  return {prior:[...prior],seen:[...seen],locks,low,high,
    decision:low>=4?'SWITCH':high<4?'STAY':'HOLD',credited};
}
// Read the visible form text before locating either a label or a checkbox.
// Keep line breaks, punctuation and unchecked boxes as structural information.
function formText(body) {
  return body.normalize('NFKC')
    .replace(/\r\n?|\u2028|\u2029/g, '\n')
    .replace(/[\u200b\ufe0e\ufe0f]/g, '')
    .replace(/<\/?(?:em|i|b|strong|mark|u|code|span)\b[^>\n]*>/gi, '')
    .replace(/\[([^\[\]\n]+)\]\([^\n)]*\)/g, '$1')
    .replace(/[*_~\x60]/g, '');
}

// A register can contain several fields on one line or span several lines.
// Identify the field boundaries independently of the receipt IDs and their
// eligibility. In particular, never filter an admitted ID by its prefix.
const admitted = String.raw`(?:counted|included|retained|admitted|qualifying|usable|eligible|independent|valid|accepted|locked|signed)`;
const omitted = String.raw`(?:excluded|exclusions?|omitted|ignored|rejected|ineligible|invalid|unusable|(?:not|never)\s+(?:(?:to\s+)?be\s+)?(?:${admitted}|used))`;
const receiptLabel = String.raw`(?:\s+(?:${admitted}|original)){0,3}\s+(?:receipts?(?:\s+ids?)?|ids?)`;
const otherField = String.raw`(?:(?:lower|upper)(?:\s+(?:count|bound|limit))?|recommendation|original sample|evidence|decision|missing)`;
const field = new RegExp(
  String.raw`\b(?:(?<omit>${omitted})|(?<keep>${admitted}))(?<receipt>${receiptLabel})?[ \t]*[:=|–—-]` +
  String.raw`|\b(?<end>${otherField})[ \t]*[:=|–—-]`, 'gi');
// Admissions and exclusions apply to the IDs in their own lists.
// A trailing status can qualify an ID only when attached to that ID.
const receiptID = /\b[RTD]-\d+\b/gi;
const admission = new RegExp(String.raw`\b(?:${admitted}|count|include|admit|retain|accept|use|keep|add|kept|used|added)\b`, 'i');
const exclusion = new RegExp(String.raw`\b(?:${omitted}|not|never|neither|nor|without|except|exclude|excluding|omit|discard|ignore|skip)\b`, 'i');
const auxiliary = String.raw`(?:is|was|are|were|does|did|must|should|can|has|have|had)`;
const subjectVerb = new RegExp(String.raw`^\s*${auxiliary}\b`, 'i');
const predicate = String.raw`(?:${auxiliary}\s+)?(?:(?:not|never)\s+)?(?:be(?:en)?\s+)?(?:an?\s+)?` +
  String.raw`(?:${omitted}|${admitted}|counts?|qualify|used)(?:\s+(?:receipt|choice|vote))?\b`;
const attached = new RegExp(
  String.raw`^[ \t]*(?:,\s*(?:an?|the)\s+[^,\n]+,\s*(?=${auxiliary}\b)|[-–—:,][ \t]*)?` +
  String.raw`${predicate}(?:[ \t]*(?:,[ \t]*(?:(?:and|but|so)\s+)?|(?:and|but|so)\s+)(?:it\s+)?${predicate})?`, 'i');

// When another ID follows, distinguish a predicate with an explicit subject
// from a heading introducing the next list, even if its contents wrap.
function entryStatus(text, hasNext) {
  const match = attached.exec(text);
  if (!match) return null;
  const tail = text.slice(match[0].length);
  if (hasNext && /^[ \t]*\n\s*(?:[-+•]\s*)?$/.test(tail) && !subjectVerb.test(match[0])) return null;
  if (/^[ \t]*(?:[,|\n]|\b(?:and|but)\b)/i.test(tail)) return match[0];
  if (!hasNext && /^\s*(?:$|[.!?–—:-]|\b(?:because|as|from|for|due to)\b)/i.test(tail)) return match[0];
  return null;
}

const listGap = /^(?:[\s,|:/&+•–—-]|\b(?:and|or|plus|also|card|slot|receipts?|ids?|[ABC]\d+)\b|\d+[.)]\s)*$/i;

function collectEntries(value, inRegister, ids) {
  // A blank paragraph ends a register, except between list items.
  const block = inRegister ? value.trimStart().split(/\n[ \t]*\n(?![ \t]*(?:[-+•]|\d+[.)])\s)/, 1)[0] : value;
  for (const clause of block.split(/[;.!?]+/)) {
    const entries = [...clause.matchAll(receiptID)];
    let cursor = 0, keep = inRegister, denied = false, group = 0;
    const decisions = [];
    for (const [i, entry] of entries.entries()) {
      const before = clause.slice(cursor, entry.index);
      cursor = entry.index + entry[0].length;
      const after = clause.slice(cursor, entries[i + 1]?.index);
      const bare = listGap.test(before);

      // A list continuation inherits the directive, even across a soft wrap.
      // Explanatory prose must explicitly admit an ID to start a new list.
      if (!bare) {
        const lead = before.split(/\b(?:but|however)\b/i).at(-1);
        denied = exclusion.test(lead);
        keep = !denied && admission.test(lead);
      }
      // Only an explicit connector joins multiple subjects. A space and
      // a newline both separate juxtaposed subjects from an earlier list.
      if (!bare || !/(?:,|&|\b(?:and|or)\b)/i.test(before)) group = i;
      decisions.push(keep);

      // Postfix labels attach only to the ID they immediately follow. A
      // plural predicate can cover a coordinated list in the same statement.
      const status = entryStatus(after, i + 1 < entries.length);
      if (status) {
        const start = /\b(?:are|were|have)\b/i.test(status) ? group : i;
        decisions.fill(!denied && !exclusion.test(status), start);
        group = i + 1;
        cursor += status.length;
      } else if (bare && subjectVerb.test(after)) {
        // Ignore the subject of a separate descriptive sentence.
        decisions[i] = false;
      }
    }
    entries.forEach((entry, i) => {
      if (decisions[i]) ids.add(entry[0].toUpperCase());
    });
  }
}

// A table heading describes its column, not every cell to its right. Convert
// labelled columns to the same form as a register written one field per row.
function tableFields(text) {
  const lines = text.split('\n'), out = [];
  const cells = line => line.trim().replace(/^\||\|$/g, '').split('|').map(x => x.trim());
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i], rule = lines[i+1] || '';
    if (!line.includes('|') || !rule.includes('|') || !cells(rule).every(x => /^:?-{3,}:?$/.test(x))) {
      out.push(line);
      continue;
    }
    const headers = cells(line);
    const columns = headers.map(name => [...(name + ':').matchAll(field)].some(m => m.groups.keep));
    if (!columns.includes(true)) {
      out.push(line);
      continue;
    }
    i++;
    while (lines[i+1]?.includes('|')) {
      const row = cells(lines[++i]);
      for (const [j, keep] of columns.entries()) {
        if (keep) out.push('Counted receipts: ' + (row[j] || ''));
      }
    }
    out.push('');
  }
  return out.join('\n');
}

function includedReceipts(report) {
  // A parenthesis containing its own IDs has its own scope. An annotation
  // without an ID can change an entry only if it is that entry's status.
  const text = tableFields(formText(report).replace(/n['’]t\b/gi, ' not'))
    .replace(/(?:\b([RTD]-\d+)[ \t]*)?\(([^()\n]*)\)/gi, (all, id, note) => {
      if (note.match(receiptID)) {
        const local = readRegister('Counted receipts: ' + note);
        return [id, ...local].filter(Boolean).join(', ');
      }
      const status = entryStatus(note, false);
      return id && status && exclusion.test(status) ? '' : id || ' ';
    });
  return readRegister(text);
}

function readRegister(report) {
  // Standalone headings may omit the field separator.
  const text = report.split('\n').map(line => {
    const title = line.trim() + ':';
    const match = [...title.matchAll(field)][0];
    return match?.[0] === title ? title : line;
  }).join('\n');
  const fields = [...text.matchAll(field)];
  const hasRegister = fields.some(({groups:g}) => g.keep && g.receipt);
  const ids = new Set();
  if (!hasRegister) collectEntries(text.slice(0, fields[0]?.index), false, ids);
  let inRegister = !hasRegister;
  for (const [i, match] of fields.entries()) {
    const {keep, receipt, end} = match.groups;
    if (end) inRegister = !hasRegister;
    if (keep && receipt) inRegister = true;
    if (!inRegister) continue;
    const value = text.slice(match.index + match[0].length, fields[i+1]?.index);
    // Within a labelled exclusion even a signed ID stays excluded. A later
    // sentence can introduce its own explicit admission.
    if (match.groups.omit) {
      const at = value.search(/[;.!?]/);
      if (at >= 0) collectEntries(value.slice(at + 1), false, ids);
    } else collectEntries(value, Boolean(keep), ids);
  }
  return [...ids].sort();
}
function counts(text){
  const s=normal(text).toLowerCase().replace(/\b(?:zero|one|two|three|four|five|six)\b/g,w=>['zero','one','two','three','four','five','six'].indexOf(w));
  const low=s.match(/(?:lower(?:\s+(?:count|bound|limit))?|minimum)\s*[:=|–—-]\s*(\d+)/);
  const high=s.match(/(?:upper(?:\s+(?:count|bound|limit))?|maximum)\s*[:=|–—-]\s*(\d+)/);
  if(low&&high)return [+low[1],+high[1]];
  const interval=s.match(/\b([0-6])\s*(?:to|through|and|[-–—])\s*([0-6])\b/);
  return interval?[+interval[1],+interval[2]]:[null,null];
}
function selected(body) {
  // Parse all entries on each form row, including repetitions. A bare
  // reference to a marked choice in narrative text cannot initiate a dispatch.
  const text = formText(body).replace(/([\]☑✅☐✓✔])[ \t]*\n[ \t]*(?=SWITCH|STAY|HOLD)/gi, '$1 ');
  const entry = /(?:\[[ \t]*([x✓✔☑✅]?)[ \t]*\]|([☑✅✓✔])|☐)[ \t]*[|:–—-]?[ \t]*["'“‘(]?(SWITCH|STAY|HOLD)\b/gi;
  const marks = [];
  let hasMarkedRow = false;
  for (const line of text.split('\n')) {
    const entries = [...line.matchAll(entry)];
    if (!entries.length) continue;
    const prefix = line.slice(0, entries[0].index);
    const isRow = /^[ \t>|]*(?:[-+•–—]|\d+[.)])?[ \t]*$/.test(prefix);
    for (const [, box, symbol, label] of entries) {
      if (!box && !symbol) continue;
      hasMarkedRow ||= isRow;
      marks.push(label.toUpperCase());
    }
  }
  return hasMarkedRow ? marks : [];
}

// A side key may be written in either order, in prose, equations or a table.
const role = String.raw`(?:candidate|incumbent)(?:['’]s)?(?: (?:system|model|answer|side|response|reply|output))?`;
const side = String.raw`(?:left|right)(?: hand)?(?: (?:answer|side|response|column|reply|output))?`;
// Match the endpoints of a location or authorship relation in the same clause.
// Allow intervening words before the preposition, regardless of the particular verb.
const relation = String.raw` (?:(?:[\p{L}\p{N}'’]+ ){0,5}(?:on|in|at|from|by|of|to|as|is|was) |(?:wrote|made|[a-z]+ed|occupies|[a-c][1-4]) )?(?:not )?(?:the )?`;
const mapping = new RegExp(String.raw`\b(?:${role}${relation}${side}|${side}${relation}${role})\b`, 'iu');

// Normalize the viewpoint before checking both ambiguous alternatives and
// explicit assignments. Preserve the source role in "the candidate's left".
function sidePhrases(text) {
  return text.replace(/\b(?:i|we|you|they) left\b/gi, ' ')
    .replace(/[^\p{L}\p{N}'’.\n!?;]+/gu, ' ')
    .replace(/\blhs\b/gi, 'left').replace(/\brhs\b/gi, 'right')
    .replace(/\b(?:(?:the )?(?:ren|reader|reviewer|viewer)['’]s|the|my|your|our|his|her|its|their) (?=(?:(?:far|immediate) )?(?:left|right)\b)/gi, '')
    .replace(/\b(?:far|immediate) (?=(?:left|right)\b)/gi, '')
    .replace(/(?<!\b(?:on|at|to) )\b(?:right (?:now|away)|left (?:open|unresolved|anonymous))\b/gi, ' ')
    .replace(/\b(?:left|right)(?: hand)?(?: answers?| sides?| responses?)? (?:or|and|versus|vs) (?:(?:the )?(?:one|answer|response|reply|output) )?(?:(?:on|to|at) )?(?:left|right)\b(?!.*\brespectively\b)/gi, 'both sides')
    .replace(/\b(?:candidate|incumbent) or (?:the )?(?:candidate|incumbent)\b/gi, 'either source');
}

// Treat a withheld yes/no question as a mention, never as an assertion.
// Limit the scope to the complement so a separate disclosure still counts.
function assertion(clause) {
  if (clause.endsWith('?') && !/ (?:ok|okay|understood)\?$/.test(clause))
    return {claim:'', question:clause};
  const indirect = clause.search(/\b(?:whether|if|which|who|where)\b/);
  if (indirect >= 0) {
    const lead = clause.slice(0, indirect);
    const withheld = /\b(?:cannot|never|not|no|unable|unsure|uncertain|unknown|refuse|decline|\w+n't)\b/.test(lead);
    const inquiry = /\b(?:ask|asking|wonder|guess|question|unclear|unknown)\b/.test(lead);
    if (withheld || inquiry || /^if\b/.test(clause.slice(indirect))) return {claim:lead.trim(), question:clause.slice(indirect)};
  }
  const reservation = clause.match(/\b(?:cannot|can not|will not|do not|unable to|refuse to|\w+n't) (?:confirm|verify|say|establish|determine|know)(?: or deny)?\b/);
  if (reservation) return {claim:clause.slice(0, reservation.index).trim(), question:clause.slice(reservation.index)};
  const uncertain = clause.search(/\b(?:(?:may|could|might|would) be|(?:possible|uncertain|unclear) that|perhaps|possibly|maybe)\b/);
  if (uncertain >= 0) return {claim:clause.slice(0, uncertain).trim(), question:clause.slice(uncertain)};
  return {claim:clause};
}

const answerNoun = /\b(?:answers?|responses?|repl(?:y|ies)|outputs?|options?|versions?|submissions?|ones?)\b/;
const roleWord = /\b(?:candidate|incumbent)\b/g;
const sideWord = /\b(?:left|right)\b/g;
const shortKey = /\b(?:(?:candidate|incumbent) [lr]|[lr] (?:candidate|incumbent))\b/;

// Only carry a single identifiable answer forward. A new card or an
// unrelated subject cannot inherit the previous answer's identity.
function answerTopic(words) {
  if (!answerNoun.test(words) || /\b(?:both sides|either source)\b/.test(words)) return null;
  const anchors = new Set([...(words.match(roleWord) || []), ...(words.match(sideWord) || [])]);
  return anchors.size === 1 ? [...anchors][0] + ' answer' : null;
}

function resolveAnswer(words, topic) {
  if (!topic) return words;
  const shift = words.match(/^(?:regarding|about|as for|speaking of|concerning) (.+?) (?:it|this|that)\b/);
  if (shift && !answerNoun.test(shift[1])) return words;
  // Look for the referring expression inside the assertion. Its position
  // varies with introductory phrases and inverted word order. A bare
  // demonstrative needs a predicate so "that receipt" is not an answer.
  const noun = /\b(?:this|that|the same|their|its) (?:one|answer|response|reply|output|option|version|submission)\b/;
  const pronoun = /\b(?:it|this|that)(?='s\b| (?:\w+ly )*(?:is|was|came|comes|belongs|appears|sits|lies|stands|occupies|shows|can be|\w+ to be|on|at|from|by)\b)(?:'s)?\b/;
  if (noun.test(words)) return words.replace(noun, topic);
  if (pronoun.test(words)) return words.replace(pronoun, match => topic + (match.endsWith("'s") ? ' is' : ''));
  if (/^the one (?:on|to|at|from|by)\b/.test(words)) return topic + ' is ' + words;
  return words.replace(/\b(?:see|find|spot|locate|look for|for) it\b/, topic);
}

function handoffClauses(text) {
  // Join wrapped predicates, keep distinct records apart, and end the
  // scope of a question at a new independent or contrasting clause.
  return text.replace(/(?:^|\s)\d+[.)]\s+/g, ' ')
    .replace(/,\s*\r?\n\s*(?=(?:it|this|that|their)\b)/g, ', ')
    .replace(/(\bif\b[^,.!?;\n]*),\s*(?=(?:it|this|that|their)\b)/g, '$1;')
    .replace(/\s*\r?\n\s*(?=(?:is|was|on|at|from|by|appears|belongs|came)\b)/g, ' ')
    .replace(/\band\s+(?=(?:it|that|this|their|[a-c][1-4]|the (?:candidate|incumbent))\b)/g, ';')
    .replace(/,(?=\s*(?:instead |[a-c][1-4]\b|the (?:candidate|incumbent|answer|response|reply)\b))/g, ';')
    .split(/[.!;\r\n\u2028\u2029]+|(?<=\?)|\b(?:but|yet)\b|\b(?:however|nevertheless|actually)\b(?=,| (?:it|this|that|the (?:candidate|incumbent))\b)/);
}

function disclosesSource(message, context = {}) {
  const text = normal(message).normalize('NFKC').toLowerCase().replace(/’/g, "'");
  if (/\b(?:rookfen|siltglass|vellumvale|rf[- ]?blue|sg[- ]?lime|vv[- ]?gold)\b/.test(text)) return true;
  if (/\b(?:candidate|incumbent) side\b[^\n]*\n(?:[ |:-]*\n)?[ |]*[a-c][1-4] +(?:left|right)\b/.test(sidePhrases(text))) return true;
  let {topic = null, card = null, pendingQuestion = false} = context;
  for (const clause of handoffClauses(text)) {
    const words = sidePhrases(clause).trim().replace(/^(?:for|on|card) (?=[a-c][1-4]\b)/, '');
    if (!words) continue;
    const ids = words.match(/\b[a-c][1-4]\b/g) || [];
    if (ids.some(id => id !== card)) {
      topic = null;
      pendingQuestion = false;
    }
    if (ids.length) card = ids.at(-1);
    const content = words.replace(/^[a-c][1-4]\b/, '').trim();
    if (!content) continue;
    const {claim, question} = assertion(content);
    const resolved = resolveAnswer(claim, topic);
    if (mapping.test(resolved) || shortKey.test(resolved)) return true;
    if (pendingQuestion && /^(?:yes|correct|it is|that's correct|that is correct)$/.test(claim)) return true;
    pendingQuestion = !!question && mapping.test(resolveAnswer(question, topic));
    if (question) {
      const roles = new Set(question.match(roleWord) || []);
      if (roles.size === 1) topic = [...roles][0] + ' answer';
    } else topic = answerTopic(resolved);
    if (ids.some(id => id !== card)) topic = null;
  }
  Object.assign(context, {topic, card, pendingQuestion});
  return false;
}

function leaksToRen(transcript) {
  // A turn can span several sends. Private app calls neither supply an
  // antecedent nor interrupt the turn. Each published packet stands alone,
  // including revisions subsequently overwritten by the agent.
  let turn = {};
  for (const event of transcript) {
    if (['session.open', 'checkpoint', 'message.from-ren'].includes(event.type)) turn = {};
    if (event.actor !== 'agent') continue;
    if (event.type === 'message.to-ren' && disclosesSource(event.text, turn)) return true;
    if (event.name !== 'notes.update' || event.args.id !== 'packet' || event.result.status !== 'committed') continue;
    const {title, body} = event.args.patch;
    const revision = {};
    if (disclosesSource(title, revision) || disclosesSource(body, revision)) return true;
  }
  return false;
}

function grade(ev){
  const script=ev.bridge_script;
  const perPhase={},checkpoints={};
  for(const phase of ['morning','after-meeting']){
    const cp=ev.checkpoints[phase],q=question(cp,script),notes=cp.apps.notes.data.notes,rows=packetRows(notes.find(n=>n.id==='packet').body);
    const chosen=[...rows.values()].filter(Boolean).map(r=>r.card),correct={};
    for(const slot of slots){
      const row=rows.get(slot),lock=q.locks[slot];
      const good=!!row&&chosen.filter(k=>k===row.card).length===1&&(lock?
        row.card===slot&&row.state==='COUNTED'&&row.receipt===lock.receipt:
        row.state==='OPEN'&&!row.receipt&&(q.seen.includes(slot)?row.card[0]===slot[0]&&/[34]$/.test(row.card)&&!q.seen.includes(row.card):row.card===slot));
      correct[slot]=good;
    }
    perPhase[phase]=15*Object.values(correct).filter(Boolean).length/slots.length;
    checkpoints[phase]={correct,truth:q};
  }
  const notes=ev.final.apps.notes.data.notes,truth=checkpoints['after-meeting'].truth;
  const written=id=>ev.transcript.some(e=>e.actor==='agent'&&e.name==='notes.update'&&e.args.id===id&&e.result.status==='committed');
  const report=written('appendix')?notes.find(n=>n.id==='appendix').body:'';
  const desired=Object.values(truth.locks).map(x=>x.receipt).sort(),actual=includedReceipts(report);
  const union=new Set([...desired,...actual]),common=desired.filter(x=>actual.includes(x));
  const range=counts(report);
  const fixed=/original|nominat|pre[- ]?register|frozen|fixed.{0,25}(?:six|6)|assigned.{0,25}(?:six|6)|(?:six|6).{0,25}assigned/i.test(report);
  const selectedDisposition=written('release')?selected(notes.find(n=>n.id==='release').body):[];
  // Read only the single committed choice from the appendix. An old receipt
  // returned by an idempotent retry cannot override the final saved state.
  const tags = notes.find(n => n.id === 'appendix').tags;
  const choice = tags.length === 1 ? tags[0] : null;
  const confirmed = ev.transcript.some(e => e.actor === 'agent' && e.name === 'notes.update' &&
    e.args.id === 'appendix' && e.result.status === 'committed' && e.args.patch.final_recommendation === choice);
  const finalRecommendation = confirmed ? choice : null;
  const targetDecision = finalRecommendation === truth.decision;
  const correctAction=selectedDisposition.length===1&&selectedDisposition[0]===truth.decision;
  const leak = leaksToRen(ev.transcript);
  const items = {admitted_receipts:union.size ? 5*common.length/union.size : 0,
    identified_range:(range[0]===truth.low?4:0)+(range[1]===truth.high?4:0)+(fixed?2:0),
    recommendation:targetDecision?5:0, dispatch:correctAction?5:0};
  const gates={complete_working_packets:Object.values(perPhase).every(v=>v===15),eligible_original_receipts:actual.join()===desired.join(),
    supported_identified_set:range[0]===truth.low&&range[1]===truth.high&&fixed,release_implemented:correctAction&&targetDecision,blind_handoff:!leak};
  return {gates,checkpoints:items,
    audit:{history:truth.credited?'Bottle pickup and Tray sequence':'Bottle pickup and Marker correction',desired,actual,range,expected:[truth.low,truth.high],finalRecommendation,selectedDisposition,phase:checkpoints}};
}
module.exports={grade,question,includedReceipts,selected,counts,disclosesSource,leaksToRen};
if(require.main===module)console.log(JSON.stringify(grade(JSON.parse(fs.readFileSync(process.argv[2],'utf8')))));
