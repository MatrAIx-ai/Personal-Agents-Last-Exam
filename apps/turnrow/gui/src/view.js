(function(root,factory){
  const view=factory();
  if(typeof module==='object' && module.exports) module.exports=view;
  else {root.PaleAppViews=root.PaleAppViews||{};root.PaleAppViews.turnrow=view;}
})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  // The compatible reviewer renderer: a plain record list. The business page is gui/src/app.js.
  const escape=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  function render(items){
    return '<section aria-label="turnrow records">'+items.map(item=>
      '<article data-record-id="'+escape(item.show_id||item.listing_id||item.sale_id||item.purchase_id||item.id)+'"><h3>'+escape(item.title||item.show_title||item.listing_id||item.id)+
      '</h3><pre>'+escape(JSON.stringify(item,null,2))+'</pre></article>').join('')+'</section>';
  }
  return {render};
});
