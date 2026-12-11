const viewMap={'mt-game-library':'meepletable.games.list','mt-game-detail':'meepletable.games.list','mt-reserve-table':'meepletable.tables.list','mt-waitlist':'meepletable.waitlist.list','mt-session':'meepletable.sessions.list'};
async function draw(){const view=(location.hash.replace('#/','')||'mt-game-library');let items=[];
 try{const r=await window.paleBridge.call(viewMap[view]||viewMap['mt-game-library'],{limit:50});items=r.items||r.result?.items||[];}catch(e){items=[{id:'unavailable',name:'State unavailable',status:String(e.message||e)}];}
 document.getElementById('app').innerHTML=render(view,items);
 document.getElementById('refresh').onclick=draw;
 document.getElementById('filter').oninput=e=>{const q=e.target.value.toLowerCase();document.querySelectorAll('#records article').forEach(a=>a.style.display=a.textContent.toLowerCase().includes(q)?'':'none');};}
addEventListener('hashchange',draw);draw();
