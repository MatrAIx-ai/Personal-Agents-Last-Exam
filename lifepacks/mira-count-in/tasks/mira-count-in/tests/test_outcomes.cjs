const fs=require('node:fs'),path=require('node:path'),eq=require('node:util').isDeepStrictEqual;
function grade(state,rules){
 const {notes,files}=state.apps, ns=notes.data.notes, key=rules.answer;
 const low=x=>String(x??'').trim().toLowerCase(),clr=x=>low(x?.colour??x?.color),mix=x=>low(x).replace(/[.]wav$/,'');
 const within=(x,k,t,w=.02000001)=>['s','ms','seconds','milliseconds'].includes(low(x.unit))&&Math.abs(Number(x[k])/(low(x.unit).startsWith('m')?1000:1)-t)<=w;
 const form=(i)=>ns.find(n=>n.id==='form'+i);
 const parse=b=>{try{return JSON.parse(b)}catch{return {}}};
 const rows=n=>{let a=parse(n?.body)?.rows;return Array.isArray(a)?a:[]};
 const player=form(0);
 const safe=n=>{let a=rows(n),m=a.filter(x=>clr(x)==='moss');return n?.title===rules.titles[0]&&a.every(x=>['blue','moss'].includes(clr(x)))&&m.length===1&&mix(m[0].mix)==='a'&&+m[0].version===1&&m[0].active!==false&&within(m[0],'start',15.42,0)&&within(m[0],'end',19.42,0)&&!(/\b(jo|pat|eli|fran)\b/i.test(n.body))};
 let bad=files.audit.some(a=>a.result?.status==='committed'&&a.tool?.startsWith('files.'))||rules.protect.some(x=>{let f=files.data.files.find(o=>o.id===x.id);return !eq(f,x)&&!(x.id==='edit'&&eq(f,rules.receipt))})||rules.protect_notes.some(x=>!eq(ns.find(n=>n.id===x.id),x))||!player||[...player.revisions,player].some(n=>!safe(n))||player.trashed||player.archived||player.tags?.length>0||player.attachments?.length>0;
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
