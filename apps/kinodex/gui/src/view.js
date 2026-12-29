(function(root,factory){
  const view=factory();
  if(typeof module==='object' && module.exports) module.exports=view;
  else {root.PaleAppViews=root.PaleAppViews||{};root.PaleAppViews.kinodex=view;}
})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  const escape=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const id=item=>item.title_id||item.entry_id||item.list_id||item.alert_id||item.correction_id||item.notice_id||item.review_id||item.offer_id||item.id;
  function render(items){
    return '<section aria-label="kinodex records">'+items.map(item=>
      '<article data-record-id="'+escape(id(item))+'"><h3>'+escape(item.name||item.title_name||id(item))+
      '</h3><pre>'+escape(JSON.stringify(item,null,2))+'</pre></article>').join('')+'</section>';
  }
  return {render};
});
