(function(root,factory){
  const view=factory();
  if(typeof module==='object' && module.exports) module.exports=view;
  else {root.PaleAppViews=root.PaleAppViews||{};root.PaleAppViews.mochadillo=view;}
})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  // Reviewer-only renderer: records as escaped text. The business pages are gui/index.html and gui/src/app.js.
  const escape=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const idOf=item=>item.id??Object.entries(item).find(([k,v])=>k.endsWith('_id')&&typeof v==='string')?.[1]??'';
  function render(items){
    return '<section aria-label="mochadillo records">'+items.map(item=>
      '<article data-record-id="'+escape(idOf(item))+'"><h3>'+escape(item.title||item.name||item.nickname||idOf(item))+
      '</h3><pre>'+escape(JSON.stringify(item,null,2))+'</pre></article>').join('')+'</section>';
  }
  return {render};
});
