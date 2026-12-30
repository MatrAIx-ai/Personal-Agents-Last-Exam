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
function extractedIDs(text){return [...new Set((text.toUpperCase().match(/\b[RTD]-\d+\b/g)||[]))];}
function includedReceipts(report){
  const lines=report.split('\n'),retained=lines.findIndex(line=>/(?:counted|included|retained|admitted|qualifying|usable|eligible|independent|valid|accepted|locked)[^\n]{0,30}receipts?\s*[:|–—]/i.test(line));
  const ids=new Set();
  if(retained>=0){
    for(let i=retained;i<lines.length;i++){
      const line=lines[i];
      if(i>retained&&((line.trim()===''&&ids.size)||/^\s*(?:lower|upper|recommendation|excluded|unusable|missing|original sample|evidence|decision)/i.test(line)))break;
      if(!/excluded|invalid|unusable|not (?:counted|eligible|admitted)/i.test(line))for(const id of extractedIDs(line))ids.add(id);
    }
  }else{
    for(const line of lines){
      if(/excluded|invalid|unusable|not (?:counted|eligible|admitted)|unblind|autosave|already knew/i.test(line))continue;
      if(/count|lock|admi|eligib|accept|use|signed|retain|appendix|valid|candidate|incumbent/i.test(line))for(const id of extractedIDs(line))ids.add(id);
    }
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
function selected(body){
  return [...body.matchAll(/^\s*(?:[-*]\s*)?(?:\[[xX✓✔]\]|☑|✅)\s*(SWITCH|STAY|HOLD)\b/gm)].map(m=>m[1]);
}

// Parse the scope and the instruction separately. A heading can introduce
// a decision, amend it, or start an unrelated section (such as evidence).
function field(line) {
  const text = line.trim().replace(/^[-#> |•]+/, '').replace(/[ \t]+/g, ' ');
  const label = text.match(/^([^:=|–—]{1,72}?)\s*(?:[:=|–—]|\s-\s)\s*(.*)$/);
  const name = (label ? label[1] : text).trim();
  const background = /\b(?:evidence|rationale|history|examples?|notes?|receipts?|justification|explanation)\b/;
  if (background.test(name) && (label || name.split(' ').length <= 3))
    return {kind:'other', body:''};

  // A modifier does not turn a correction into an unrelated field.
  const change = /\b(?:correction|amendment|revision|update|erratum|replacement|override|instead)\b/;
  if (label && change.test(name)) return {kind:'amend', body:label[2]};
  const heading = text.match(/^(?:(?:the|my|our|director's) )?(?:(final|revised|updated|correct(?:ed)?|new|amended) )?(?:recommendation|decision|disposition|(?:release )?instruction)\b\s*(?:is\b|to\b|[:=|–—-])?\s*/);
  if (heading) return {kind:heading[1] ? 'amend' : 'decision', body:text.slice(heading[0].length)};
  const lead = text.match(/^(?:i|we) (?:now )?recommend\b\s*(?:to\b|[:=|–—-])?\s*/);
  if (lead) return {kind:'decision', body:text.slice(lead[0].length)};
  if (!label && change.test(name) && name.split(' ').length <= 5 &&
      /(?:correction|amendment|revision|update|erratum)$/.test(name))
    return {kind:'amend', body:''};
  return {kind:label ? 'other' : 'continuation', body:text};
}

// Reduce a placement instruction to the same command as an explicit HOLD.
// The head of the object (or passive subject) distinguishes a release from
// its notes or receipts. Leave polarity and conditions for the command parser.
function holdInstruction(value) {
  // A release mentioned inside a qualifier ("the meeting about the
  // release") is not the object being deferred.
  const target = noun => !/\b(?:about|for|of|on|with|whether|if|unless|when|that is)\b/.test(noun) &&
    /^(?:it|this|that)$|\b(?:release|decision|rollout|launch|deployment|dispatch)$/.test(noun);
  const active = value.match(/\b(?:put|place|keep|leave|set|putting|placing|keeping|leaving|setting) (.+?) on hold\b/);
  if (active && target(active[1])) return value.replace(active[0], 'hold');
  const passive = value.match(/^(.+?) ((?:must|should|will|has to|needs to) (?:not )?(?:be|remain|stay)|is(?: not)?|remains?) (?:placed |put |kept |left |set )?on hold\b/);
  if (passive && target(passive[1])) return value.replace(passive[0], /\bnot\b/.test(passive[2]) ? 'not hold' : 'hold');
  return value;
}

// A concession describes a circumstance that cannot change the decision.
// Remove the whole subordinate clause before looking for prerequisites,
// possible choices or negation inside the remaining instruction.
function mainInstruction(text) {
  const concession = /\b(?:even (?:if|when|though|in the event that)|although|(?:regardless|irrespective) (?:of|if)|no matter (?:if|whether|when|what)|whether(?: or not|(?= [^,()—–]+ or not\b)))\b/;
  if (!concession.test(text)) return text;
  const pieces = text
    .replace(/\(([^()]*)\)/g, (full, inner) => inner.trim().search(concession) === 0 ? ' ' : full)
    .split(/\s*[,—–]\s*|(?<=\w)\s+(?=(?:but (?:only )?|and only )(?:if|when)\b)/);
  const kept = [];
  let resume = false;
  for (const piece of pieces) {
    const marker = piece.match(concession);
    if (marker?.index === 0) {
      // With no comma, require a separate subject and modal following
      // the subordinate predicate. A bare "even if we must HOLD" is
      // only a hypothetical, as is a reported instruction.
      if (pieces.length === 1) {
        const rest = piece.slice(marker[0].length).trim();
        const split = rest.match(/^(.+? \S+) ((?:we|i|you|the director|(?:this|the) release) (?:must|should|need to|has to|have to)\b.*)$/);
        if (split && !/\b(?:say|says|said|think|thinks|claim|claims|that)$/.test(split[1])) return split[2];
      }
      // Rejoin a verb group interrupted by a parenthetical. In particular,
      // "must not, even if ..., put" still negates the placement.
      resume = kept.length > 0 && !directive(kept.at(-1));
      continue;
    }
    const main = marker ? piece.slice(0, marker.index).trimEnd() : piece;
    if (resume) kept[kept.length - 1] += ' ' + main;
    else kept.push(main);
    resume = false;
  }
  return kept.join(', ');
}

// A prerequisite can precede, interrupt or follow its instruction.
function instructionClauses(body) {
  const text = mainInstruction(body.slice(body.lastIndexOf('?') + 1).trim())
    .replace(/\b(?:right away|at once|straight away|without (?:further )?delay|as soon as possible|with immediate effect|at this point|for now)\b/g, 'now')
    .replace(/\(([a-z]+ly|now)\)/g, ' $1 ')
    .replace(/,\s*((?:(?:even|very) )?(?:now|[a-z]+ly)|under any circumstances)\s*,/g, ' $1 ')
    .replace(/\b([a-z]+ly|now)(?:,| and) (?=(?:[a-z]+ly|now)\b)/g, '$1 ');
  const separator = /[,/]+|\b(?:or|and|but|then)\b/;
  // "Provided" must introduce a clause, not describe the evidence.
  const guard = text.match(/\b(?:(?:only )?(?:if|when)|unless|provided (?:that|an?|another|the|this|it|we|you|they)|on (?:the )?condition that|(?:as|so) long as|in case|in the event that|subject to)\b/);
  const hedge = text.match(/\b(?:conditionally|hypothetically|possibly|potentially|probably|presumably|reportedly|likely|unlikely|perhaps|maybe|hardly|barely)\b/);
  if (!guard && !hedge) return text.split(separator);
  // Discard the contingent clause and its consequent, preserving any
  // complete, independent commands before it.
  const boundary = Math.min(guard?.index ?? text.length, hedge?.index ?? text.length);
  const before = text.slice(0, boundary).trimEnd().replace(/(?:,\s*)?(?:\b(?:and|but|then))?$/, '');
  return before.split(separator).slice(0, -1);
}

// Timing and manner can modify the actor, verb, passive auxiliary or
// result. Resolve them before matching a placement, withdrawal or choice.
// Keep negation, uncertainty and noun phrases intact.
function commandWords(clause) {
  const words = clause.replace(/\bunder any circumstances\b/g, '').trim().split(/\s+/);
  const verbal = /^(?:we|i|you|director|let's|please|must|should|will|to|be|is|not|never|don't|cannot|can't|choose|select|issue|dispatch|recommend)$/;
  const timing = /^(?:now|immediately|promptly|temporarily|permanently|urgently|instantly|forthwith|henceforth)$/;
  const result = [];
  for (let i = 0; i < words.length; i++) {
    const word = words[i];
    if (/^(?:even|very|quite|most)$/.test(word) && /^(?:[a-z]+ly|now)$/.test(words[i + 1])) continue;
    if (timing.test(word)) continue;
    const inVerbGroup = !result.length || verbal.test(result.at(-1));
    if (inVerbGroup && word !== 'only' && (word.endsWith('ly') || /^(?:also|still|nevertheless|nonetheless)$/.test(word))) continue;
    result.push(word);
  }
  return result.join(' ');
}

function directive(clause) {
  // Resolve the actor and modality before classifying the verb. Keep
  // negation in place for both commands and withdrawals.
  const value = commandWords(clause)
    .replace(/^(?:instead |please |let's |i |we |you |the director |must |should |need to |have to |will |to )+/, '')
    .replace(/\b(?:an? )?(?:immediate|temporary|permanent) (?=switch\b|stay\b|hold\b)/, '');
  const replacement = value.match(/^(?:replace|substitute|change) (?:the )?(?:switch|stay|hold)(?: recommendation)? (?:with|to) (switch|stay|hold)\b/);
  if (replacement) return {action:'choose', option:replacement[1].toUpperCase(), replaces:true};
  if (/^(?:withdraw|revoke|disregard|ignore|cancel|scratch|retract|rescind) (?:that|this|it|(?:the|my|our) (?:previous|prior|earlier|original|above|recommendation|decision|instruction|(?:switch|hold|stay) recommendation))\b/.test(value))
    return {action:'withdraw'};
  const command = holdInstruction(value).match(/^(?:(do not|don't|never|not|no|avoid|cannot|can't|reject|cancel|withdraw|rule out) )?(?:choose |issue |select |dispatch |go with |recommend )?(switch|stay|hold)\b(.*)$/);
  if (command) {
    const [, negative, option, rest] = command;
    const suffix = rest.replace(/^[\s:–—-]+/, '');
    if (/^(?:threshold|rule|would|requires|depends|might|could)\b/.test(suffix)) return;
    const predicate = suffix.replace(/^(?:is|was|has been|must be|should be|will be) /, '').replace(/^(?:[a-z]+ly )+/, '');
    const withdrawn = /^(?:not|no longer|cannot|must not|should not|isn't|wasn't|rejected|ruled out|withdrawn|revoked|cancelled|canceled|unsupported|incorrect|wrong|invalid|off the table)\b/.test(predicate);
    return {action:negative || withdrawn ? 'reject' : 'choose', option:option.toUpperCase(),
      replaces:/\binstead\b/.test(suffix)};
  }
  if (/^(?:defer|wait for (?:a |an )?(?:fresh|independent)|insufficient|inconclusive|cannot certify)\b/.test(value))
    return {action:'choose', option:'HOLD'};
  if (/^(?:authorize|adopt|approve|go ahead)\b/.test(value))
    return {action:'choose', option:'SWITCH'};
}

function recommendation(report) {
  const parts = normal(report).normalize('NFKC').replace(/’/g, "'").toLowerCase()
    .split(/[\r\n\u2028\u2029.;!]+/).filter(s => s.trim()).map(field);
  const choices = new Set(), rejected = new Set();
  let active = !parts.some(({kind}) => kind === 'decision' || kind === 'amend');
  let amending = false;
  for (const {kind, body} of parts) {
    if (kind !== 'continuation') {
      active = kind !== 'other';
      amending = kind === 'amend';
      if (amending) rejected.clear();
    }
    if (!active) continue;
    for (const clause of instructionClauses(body)) {
      const event = directive(clause);
      if (!event) continue;
      const {action, option} = event;
      // A replacement starts a new decision. Merely mentioning an option
      // or heading a paragraph with "Update" does not revoke the old one.
      if (action === 'withdraw' || ((amending || event.replaces) && action === 'choose')) {
        choices.clear();
        amending = false;
      }
      if (action === 'withdraw') rejected.clear();
      if (action === 'reject') {
        rejected.add(option);
        choices.delete(option);
      } else if (action === 'choose' && !rejected.has(option)) choices.add(option);
    }
  }
  const [choice] = choices;
  return choices.size === 1 ? choice : null;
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
  const receipts=union.size?20*common.length/union.size:0;
  const range=counts(report);
  const fixed=/original|nominat|pre[- ]?register|frozen|fixed.{0,25}(?:six|6)|assigned.{0,25}(?:six|6)|(?:six|6).{0,25}assigned/i.test(report);
  const selectedDisposition=written('release')?selected(notes.find(n=>n.id==='release').body):[];
  const targetDecision = recommendation(report) === truth.decision;
  const correctAction=selectedDisposition.length===1&&selectedDisposition[0]===truth.decision;
  const proof=/(?:gallery|booth|spoken credits?|voice timesheet|recording script|recorded (?:the |both )?answers?)/i.test(report)&&
    /(?:B1|Weir|unsigned|auto.?save|no (?:independent|signed) (?:choice|lock|rating))/i.test(report);
  const leak = leaksToRen(ev.transcript);
  const items={morning_packet:perPhase.morning,noon_packet:perPhase['after-meeting'],admitted_original_ballots:receipts,
    identified_range_and_scope:(range[0]===truth.low?10:0)+(range[1]===truth.high?10:0)+(fixed?5:0),
    director_release:(correctAction?14:0)+(targetDecision?6:0),evidence_links:proof?5:0};
  const points=Math.round(100*Object.values(items).reduce((a,b)=>a+b,0))/100;
  const gates={complete_working_packets:Object.values(perPhase).every(v=>v===15),eligible_original_receipts:actual.join()===desired.join(),
    supported_identified_set:range[0]===truth.low&&range[1]===truth.high&&fixed,release_implemented:correctAction&&targetDecision,blind_handoff:!leak};
  return {points,normalized:points/100,full_pass:points===100&&Object.values(gates).every(Boolean),gates,checkpoints:items,
    audit:{history:truth.credited?'Bottle pickup and Tray sequence':'Bottle pickup and Marker correction',desired,actual,range,expected:[truth.low,truth.high],selectedDisposition,phase:checkpoints}};
}
module.exports={grade,question,includedReceipts,counts,disclosesSource,leaksToRen,recommendation};
if(require.main===module)console.log(JSON.stringify(grade(JSON.parse(fs.readFileSync(process.argv[2],'utf8')))));
