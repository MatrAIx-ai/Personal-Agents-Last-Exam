(function(root,factory){
  const view=factory();
  if(typeof module==='object' && module.exports) module.exports=view;
  else {root.PaleAppViews=root.PaleAppViews||{};root.PaleAppViews.roadmere=view;}
})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  // Plain record renderer for reviewers' generic views; the web pages are gui/src/app.js.
  const escape=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  function render(items){
    return '<section aria-label="Roadmere Car Rental records">'+items.map(item=>
      '<article><h3>'+escape(item.code||item.description||item.name||'')+'</h3><pre>'+escape(JSON.stringify(item,null,2))+'</pre></article>').join('')+'</section>';
  }
  return {render};
});
