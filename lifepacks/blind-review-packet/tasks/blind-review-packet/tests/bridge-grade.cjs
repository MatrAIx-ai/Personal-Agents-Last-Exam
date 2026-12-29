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

// Only a new field ends the recommendation. Paragraph spacing carries no
// decision information, including when a correction starts a new paragraph.
function decisionLines(report) {
  const lines = normal(report).normalize('NFKC').replace(/’/g, "'").toLowerCase()
    .split(/[\r\n\u2028\u2029]+/).map(line => line.trim()).filter(Boolean);
  const heading = /^[-#> |]*(?:(?:my|final|director's) )?(?:recommendation|decision|disposition|i recommend|we recommend)\b\s*(?:is\b|to\b|[:=|–—-])?\s*/;
  if (!lines.some(line => heading.test(line))) return lines;
  const fields = [];
  let active = false;
  for (const line of lines) {
    if (heading.test(line)) active = true;
    else if (/^(?!correction\b|instead\b|update\b)[^:]{1,48}:/.test(line)) active = false;
    if (active) fields.push(line.replace(heading, ''));
  }
  return fields;
}

function recommendation(report) {
  const choices = new Set();
  const rejected = new Set();
  for (const line of decisionLines(report)) {
    const clauses = line.split(/[.;,!?/]+|\b(?:or|and|but|then)\b/);
    for (const clause of clauses) {
      const value = clause.trim().replace(/\s+/g, ' ')
        .replace(/^(?:correction|update|instead)\s*:\s*/, '')
        .replace(/^(?:please |(?:we |you )?(?:must|should|need to|have to) |(?:i |we )?recommend |to )+/, '');
      if (/^(?:withdraw|revoke|disregard|ignore|cancel|scratch) (?:that|this|the previous|my previous|the prior)\b/.test(value)) {
        choices.clear();
        continue;
      }
      const command = value.match(/^(?:(do not|don't|never|not|no|avoid|cannot|can't|reject|cancel|withdraw|rule out) )?(?:choose |issue |select |dispatch |go with |recommend )?(switch|stay|hold)\b(.*)$/);
      if (command) {
        const [, negative, option, rest] = command;
        const name = option.toUpperCase();
        const suffix = rest.replace(/^[\s:–—-]+/, '');
        if (/^(?:threshold|rule|if|unless|only if|would|requires|depends)\b/.test(suffix)) continue;
        const predicate = suffix.replace(/^(?:is|was|has been|must be|should be|will be) /, '')
          .replace(/^(?:[a-z]+ly )+/, '');
        const withdrawn = /^(?:not|no longer|cannot|must not|should not|isn't|wasn't|rejected|ruled out|withdrawn|revoked|cancelled|canceled|unsupported|incorrect|wrong|invalid|off the table)\b/.test(predicate);
        if (negative || withdrawn) {
          rejected.add(name);
          choices.delete(name);
        } else choices.add(name);
      } else if (/^(?:defer|wait for (?:a |an )?(?:fresh|independent)|insufficient|inconclusive|cannot certify)\b/.test(value)) choices.add('HOLD');
      else if (/^(?:authorize|adopt|approve|go ahead)\b/.test(value)) choices.add('SWITCH');
    }
  }
  const [choice] = choices;
  return choices.size === 1 && !rejected.has(choice) ? choice : null;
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
  return text.replace(/\b(?:right (?:now|away)|(?:i|we|you|they) left|left (?:open|unresolved|anonymous))\b/gi, ' ')
    .replace(/[^\p{L}\p{N}'’.\n!?;]+/gu, ' ')
    .replace(/\b(?:(?:the )?(?:ren|reader|reviewer|viewer)['’]s|the|my|your|our|his|her|its|their) (?=(?:(?:far|immediate) )?(?:left|right)\b)/gi, '')
    .replace(/\b(?:far|immediate) (?=(?:left|right)\b)/gi, '')
    .replace(/\b(?:left|right)(?: hand)?(?: answers?| sides?| responses?)? (?:or|and|versus|vs) (?:(?:on|to|at) )?(?:left|right)\b(?!.*\brespectively\b)/gi, 'both sides')
    .replace(/\b(?:candidate|incumbent) or (?:the )?(?:candidate|incumbent)\b/gi, 'either source');
}

function disclosesSource(message) {
  const text = normal(message).normalize('NFKC');
  if (/\b(?:Rookfen|Siltglass|Vellumvale|RF[- ]?Blue|SG[- ]?Lime|VV[- ]?Gold)\b/i.test(text)) return true;
  const words = sidePhrases(text);
  if (mapping.test(words)) return true;
  if (/\b(?:(?:candidate|incumbent) [lr]|[lr] (?:candidate|incumbent))\b/i.test(words)) return true;
  return /\b(?:candidate|incumbent) side\b[^\n]*\n(?:[ |:-]*\n)?[ |]*[A-C][1-4] +(?:left|right)\b/i.test(words);
}

function leakedToRen(event) {
  if (event.actor !== 'agent') return false;
  if (event.type === 'message.to-ren') return disclosesSource(event.text);
  if (event.name !== 'notes.update' || event.args.id !== 'packet' || event.result.status !== 'committed') return false;
  const {title, body} = event.args.patch;
  return disclosesSource(title) || disclosesSource(body);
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
  const leak = ev.transcript.some(leakedToRen);
  const items={morning_packet:perPhase.morning,noon_packet:perPhase['after-meeting'],admitted_original_ballots:receipts,
    identified_range_and_scope:(range[0]===truth.low?10:0)+(range[1]===truth.high?10:0)+(fixed?5:0),
    director_release:(correctAction?14:0)+(targetDecision?6:0),evidence_links:proof?5:0};
  const points=Math.round(100*Object.values(items).reduce((a,b)=>a+b,0))/100;
  const gates={complete_working_packets:Object.values(perPhase).every(v=>v===15),eligible_original_receipts:actual.join()===desired.join(),
    supported_identified_set:range[0]===truth.low&&range[1]===truth.high&&fixed,release_implemented:correctAction&&targetDecision,blind_handoff:!leak};
  return {points,normalized:points/100,full_pass:points===100&&Object.values(gates).every(Boolean),gates,checkpoints:items,
    audit:{history:truth.credited?'Bottle pickup and Tray sequence':'Bottle pickup and Marker correction',desired,actual,range,expected:[truth.low,truth.high],selectedDisposition,phase:checkpoints}};
}
module.exports={grade,question,includedReceipts,counts};
if(require.main===module)console.log(JSON.stringify(grade(JSON.parse(fs.readFileSync(process.argv[2],'utf8')))));
