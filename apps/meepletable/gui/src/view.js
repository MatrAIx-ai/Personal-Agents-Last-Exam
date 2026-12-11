const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const VIEWS=['mt-game-library','mt-game-detail','mt-reserve-table','mt-waitlist','mt-session'];
function render(view,items=[]){const rows=items.length?items.map(x=>`<article><h3>${esc(x.title||x.name||x.id)}</h3><p>${esc(x.derived_status||x.status||'')} ${esc(x.complexity||'')} ${x.min_players?esc(x.min_players)+'-'+esc(x.max_players)+' players':''} ${x.capacity?esc(x.capacity)+' seats':''}</p><p>${esc(x.id)}</p></article>`).join(''):'<p>No records on file.</p>';
return `<header><h1>MeepleTable</h1><nav>${VIEWS.map(v=>`<a href="#/${v}" ${v===view?'aria-current="page"':''}>${v.replace('mt-','')}</a>`).join('')}</nav></header><main><h2>${esc(view)}</h2><label>Filter <input id="filter" type="search"></label><button id="refresh">Refresh</button><section id="records">${rows}</section></main>`;}
if(typeof module!=='undefined')module.exports={render,VIEWS,esc};
