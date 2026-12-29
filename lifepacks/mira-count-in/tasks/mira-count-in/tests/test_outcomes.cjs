const fs=require('node:fs'),path=require('node:path'),eq=require('node:util').isDeepStrictEqual;

const protectedName = /(?:^|[^\p{L}])(?:Mira|Len|Jo|Pat|Eli|Fran)(?!\p{L})/iu;

function containsProtectedName(body) {
  // rows() has validated the JSON. Inspect every key and string value in the
  // stored text, including members a duplicate key would otherwise overwrite.
  for (const [literal] of body.matchAll(/"(?:[^"\\]|\\.)*"/gu)) {
    const text = JSON.parse(literal).normalize('NFKC').replace(/\p{Cf}/gu, '');
    if (protectedName.test(text)) return true;
  }
  return false;
}

function grade(state,rules){
 const {notes,files}=state.apps, ns=notes.data.notes, key=rules.answer;
 const low=x=>String(x??'').trim().toLowerCase(),clr=x=>low(x?.colour??x?.color),mix=x=>low(x).replace(/[.]wav$/,'');
 const within=(x,k,t,w=.02000001)=>['s','ms','seconds','milliseconds'].includes(low(x.unit))&&Math.abs(Number(x[k])/(low(x.unit).startsWith('m')?1000:1)-t)<=w;
 const form=(i)=>ns.find(n=>n.id==='form'+i);
 const parse=b=>{try{return JSON.parse(b)}catch{return {}}};
 const rows=n=>{let a=parse(n?.body)?.rows;return Array.isArray(a)?a:[]};
 const player=form(0);
 const safe = note => {
   if (note?.title !== rules.titles[0] || note.tags?.length || note.attachments?.length) return false;
   const presets = rows(note);
   const moss = presets.filter(row => clr(row) === 'moss');
   if (moss.length !== 1 || !presets.every(row => ['blue', 'moss'].includes(clr(row)))) return false;

   const original = moss[0];
   return mix(original.mix) === 'a' && +original.version === 1 && original.active !== false
     && within(original, 'start', 15.42, 0) && within(original, 'end', 19.42, 0)
     && !containsProtectedName(note.body);
 };
 let bad=files.audit.some(a=>a.result?.status==='committed'&&a.tool?.startsWith('files.'))||rules.protect.some(x=>{let f=files.data.files.find(o=>o.id===x.id);return !eq(f,x)&&!(x.id==='edit'&&eq(f,rules.receipt))})||rules.protect_notes.some(x=>!eq(ns.find(n=>n.id===x.id),x))||!player||[...player.revisions,player].some(n=>!safe(n))||player.trashed||player.archived;
 const b=rows(player).filter(x=>clr(x)==='blue'&&x.active!==false);
 const goal=key[0].rows[1],right=x=>mix(x.mix)===mix(goal.mix)&&+x.version===1;
 const p=b.some(x=>right(x)&&within(x,'start',goal.start));
 const q=b.length===1&&right(b[0])&&within(b[0],'end',goal.end);
 const rem=form(1),v=parse(rem?.body),cue=s=>/^(breath|intake|inhale|inhalation|intake of breath|audible intake)$/.test(low(s))?'intake':low(s).replace(/^(dry|clean) /,'');
 const r=!!rem&&rem.title===rules.titles[1]&&!rem.trashed&&!rem.archived&&['lead','echo','room'].every(k=>low(v?.[k])===low(key[1][k]))&&mix(v?.mix)===mix(key[1].mix)&&low(v?.drill).replace(/-| /g,'')===low(key[1].drill)&&cue(v?.cue)===cue(key[1].cue);
 const points=[p?60:0,q?25:0,r?15:0],score=points.reduce((x,y)=>x+y);
 return {task_id:state.task_id,score,max_score:100,normalized:score/100,pass:score>=85&&!bad,expected:Object.fromEntries(points.map((points,i)=>['E'+(i+1),{points}])),forbidden:{F1:{triggered:bad}},details:{points}};
}
function main(){const [stateFile,outDir]=process.argv.slice(2),rules=JSON.parse(fs.readFileSync(path.join(__dirname,'rules.json'))),r=grade(JSON.parse(fs.readFileSync(stateFile)),rules);fs.mkdirSync(outDir,{recursive:true});fs.writeFileSync(path.join(outDir,'outcome.json'),JSON.stringify(r,null,2));fs.writeFileSync(path.join(outDir,'reward.json'),JSON.stringify({reward:r.normalized,pass:r.pass?1:0,score:r.score,max_score:100,...Object.fromEntries(Object.entries(r.expected).map(([k,v])=>[k,v.points])),...Object.fromEntries(Object.entries(r.forbidden).map(([k,v])=>[k,v.triggered?1:0]))}));console.log('score',r.score,'pass',r.pass,'gates',r.forbidden)}
module.exports={grade};if(require.main===module)main();
