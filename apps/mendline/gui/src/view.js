'use strict';
// Static review fallback; interactive UI is the package-owned app.js controller.
module.exports={render:items=>'<section aria-label="Mendline records">'+items.map(i=>'<p>'+String(i.name||i.id).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))+'</p>').join('')+'</section>'};
