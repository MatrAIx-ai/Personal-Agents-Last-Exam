const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const VIEWS=['cl-membership','cl-certifications','cl-guest-passes','cl-routes','cl-sends','cl-competitions'];
function render(view,items=[]){const rows=items.length?items.map(x=>`<article><h3>${esc(x.name||x.id)}</h3><p>${esc(x.status||'')} ${esc(x.grade||'')} ${esc(x.style||'')}</p><p>${esc(x.id)}</p></article>`).join(''):'<p>No records on file.</p>';
return `<header><h1>Chalkline</h1><nav>${VIEWS.map(v=>`<a href="#/${v}" ${v===view?'aria-current="page"':''}>${v.replace('cl-','')}</a>`).join('')}</nav></header><main><h2>${esc(view)}</h2><label>Filter <input id="filter" type="search"></label><button id="refresh">Refresh</button><section id="records">${rows}</section></main>`;}
if(typeof module!=='undefined')module.exports={render,VIEWS,esc};
