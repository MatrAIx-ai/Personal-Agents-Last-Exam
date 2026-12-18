(function(root,factory){
  const view=factory();
  if(typeof module==='object' && module.exports) module.exports=view;
  else {root.PaleAppViews=root.PaleAppViews||{};root.PaleAppViews['nomnibus']=view;}
})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  const escape=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const idOf=item=>item.id||item.day_id||item.order_id||item.dish_id||item.charge_id||item.notice_id||item.report_id||item.rating_id||'';
  function render(items){
    return '<section aria-label="nomnibus records">'+items.map(item=>
      '<article data-record-id="'+escape(idOf(item))+'"><h3>'+escape(item.name||item.title||item.date||idOf(item))+
      '</h3><pre>'+escape(JSON.stringify(item,null,2))+'</pre></article>').join('')+'</section>';
  }
  return {render};
});
