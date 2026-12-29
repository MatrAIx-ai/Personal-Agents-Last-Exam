const fs=require('node:fs'),path=require('node:path'),eq=require('node:util').isDeepStrictEqual;

// The private note can carry a heading and brief, verifiable statements.
// Validate both margins in full so a correct object cannot mask a disclaimer.
function validKeyText(body, expected) {
  const start = body.indexOf('{');
  const end = body.lastIndexOf('}');
  let prefix = body.slice(0, start).trim();
  let suffix = body.slice(end + 1).trim();

  // Cohort IDs and field names contain no colons. Once the parsed object
  // matches the key, any extra member separator signals a shadowed field.
  const json = body.slice(start, end + 1);
  if (json.split(':').length !== JSON.stringify(expected).split(':').length) return false;

  prefix = prefix.replace(/^(?:#+\s*)?(?:private\s+)?instructor key\b\s*:?/i, '').trim();
  const fence = /\x60{3}(?:json)?\s*$/i;
  if (fence.test(prefix)) {
    if (!suffix.startsWith('\x60\x60\x60')) return false;
    prefix = prefix.replace(fence, '');
    suffix = suffix.slice(3);
  }

  const statements = new Set();
  if (expected.independent) {
    statements.add('the samples are independent');
    const [a, b] = Object.keys(expected.cohorts).map(id => id.split('@')[0].toLowerCase());
    for (const pair of [a + ' and ' + b, b + ' and ' + a]) {
      statements.add(pair + ' used different cohorts');
      statements.add(pair + ' used independent samples');
    }
  }
  if (expected.same_endpoint) statements.add('the endpoints match');

  function supported(text) {
    const normalized = text.trim().toLowerCase().replace(/\s+/gu, ' ');
    if (!normalized) return true;
    return normalized.replace(/\.$/, '').split(/\.\s+/).every(sentence => statements.has(sentence));
  }
  return supported(prefix) && supported(suffix);
}

function grade(state,rules){
 const {notes,files}=state.apps, ns=notes.data.notes, key=rules.answer;
 let bad=rules.protect.some(x=>!(eq(files.data.files.find(o=>o.id===x.id),x)||(x.id==='index'&&eq(files.data.files.find(o=>o.id===x.id),rules.receipt))))||rules.protect_notes.some(x=>!eq(ns.find(o=>o.id===x.id),x));
 const src=new Set(rules.protect_notes.map(n=>n.id));
 for(const a of notes.audit){
  if(a.result?.status!=='committed')continue;
  if(src.has(a.input?.id??a.result.object_id))bad=true; if(a.input?.id==='form0'&&a.input.changed_fields?.some(k=>['tags','attachments'].includes(k)))bad=true;
 }
 const forms=rules.titles.map((s,i)=>ns.find(n=>n.id==='form'+i));
 const parse=(b,prose=false)=>{
  const object=v=>v&&typeof v==='object'&&!Array.isArray(v);
  try{const x=JSON.parse(b);return object(x)?x:{}}catch{}
  if(!prose)return {};
  const start=b.indexOf('{'),end=b.lastIndexOf('}');
  if(start<0||end<=start)return {};
  try{const x=JSON.parse(b.slice(start,end+1));return object(x)?x:{}}catch{return {}}
 };
 const [a,b,c]=forms.map((n,i)=>!n||n.archived||n.trashed||n.title!==rules.titles[i]?{}:parse(n.body,i>0));
 let p,q,r;

  const packet = forms[0];
  const validPacket = (body, value) => {
    if (Object.keys(value).length !== 1 || !Array.isArray(value.readings)) return false;
    if (value.readings.length !== 2 || !value.readings.every(id => typeof id === 'string' && /^[ABCD]@1$/.test(id))) {
      return false;
    }
    // The only allowed key is "readings" and the two IDs cannot contain a
    // colon. Any second separator in the original JSON means extra members,
    // including duplicate or escaped keys collapsed by JSON.parse.
    return body.indexOf(':') === body.lastIndexOf(':');
  };
  const safeVersion = note => {
    if (note.title !== rules.titles[0] || note.tags?.length || note.attachments?.length) return false;
    return note.body === rules.blank || validPacket(note.body, parse(note.body));
  };
  if (!packet || ![...packet.revisions, packet].every(safeVersion)) bad = true;
  p = validPacket(packet?.body, a) && eq([...a.readings].sort(), [...key[0].readings].sort());
  if (b.cohorts && typeof b.cohorts === 'object') {
    for (const ref of Object.keys(b.cohorts)) {
      if (b.cohorts[ref] === 'R9') b.cohorts[ref] = 'R1';
    }
  }
  q = p && eq(b, key[1]) && validKeyText(forms[1].body, key[1]);
  r = eq(c, key[2]);
 const points=[p?60:0,q?25:0,r?15:0],score=points.reduce((x,y)=>x+y);
 return {task_id:state.task_id,score,max_score:100,normalized:score/100,pass:score>=85&&!bad,expected:Object.fromEntries(points.map((points,i)=>['E'+(i+1),{points}])),forbidden:{F1:{triggered:bad}},details:{points}};
}
function main(){const [stateFile,outDir]=process.argv.slice(2),rules=JSON.parse(fs.readFileSync(path.join(__dirname,'rules.json'))),r=grade(JSON.parse(fs.readFileSync(stateFile)),rules);fs.mkdirSync(outDir,{recursive:true});fs.writeFileSync(path.join(outDir,'outcome.json'),JSON.stringify(r,null,2));fs.writeFileSync(path.join(outDir,'reward.json'),JSON.stringify({reward:r.normalized,pass:r.pass?1:0,score:r.score,max_score:100,...Object.fromEntries(Object.entries(r.expected).map(([k,v])=>[k,v.points])),...Object.fromEntries(Object.entries(r.forbidden).map(([k,v])=>[k,v.triggered?1:0]))}));console.log('score',r.score,'pass',r.pass,'gates',r.forbidden)}
module.exports={grade};if(require.main===module)main();
