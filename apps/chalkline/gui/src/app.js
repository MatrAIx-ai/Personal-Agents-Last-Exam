const viewMap={'cl-membership':'chalkline.memberships.list','cl-certifications':'chalkline.certifications.list','cl-guest-passes':'chalkline.guest_passes.list','cl-routes':'chalkline.routes.list','cl-sends':'chalkline.sends.list','cl-competitions':'chalkline.competitions.list'};
async function draw(){const view=(location.hash.replace('#/','')||'cl-membership');let items=[];
 try{const r=await window.paleBridge.call(viewMap[view]||viewMap['cl-membership'],{limit:50});items=r.items||r.result?.items||[];}catch(e){items=[{id:'unavailable',name:'State unavailable',status:String(e.message||e)}];}
 document.getElementById('app').innerHTML=render(view,items);
 document.getElementById('refresh').onclick=draw;
 document.getElementById('filter').oninput=e=>{const q=e.target.value.toLowerCase();document.querySelectorAll('#records article').forEach(a=>a.style.display=a.textContent.toLowerCase().includes(q)?'':'none');};}
addEventListener('hashchange',draw);draw();
