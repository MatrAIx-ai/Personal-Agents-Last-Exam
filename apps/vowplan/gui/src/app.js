const viewMap={'vp-venue-list':'vowplan.venues.list','vp-vendor-list':'vowplan.vendors.list','vp-guest-list':'vowplan.guests.list','vp-budget':'vowplan.budget.list' ,'vp-rsvp':'vowplan.guests.list'};
const bookMap={'vp-venue-list':'vowplan.venues.book','vp-vendor-list':'vowplan.vendors.book'};
async function draw(){const view=(location.hash.replace('#/','')||'vp-venue-list');let items=[];
 try{const r=await window.paleBridge.call(viewMap[view]||viewMap['vp-venue-list'],{limit:50});items=r.items||r.result?.items||[];}catch(e){items=[{id:'unavailable',name:'State unavailable',status:String(e.message||e)}];}
 document.getElementById('app').innerHTML=render(view,items);
 document.getElementById('refresh').onclick=draw;
 document.getElementById('filter').oninput=e=>{const q=e.target.value.toLowerCase();document.querySelectorAll('#records article').forEach(a=>a.style.display=a.textContent.toLowerCase().includes(q)?'':'none');};
 document.querySelectorAll('[data-confirm]').forEach(b=>b.onclick=async()=>{await window.paleBridge.call(bookMap[view],{prepared_confirmation_id:b.dataset.pc,prepared_confirmation_version:Number(b.dataset.version)});draw();});}
addEventListener('hashchange',draw);draw();
