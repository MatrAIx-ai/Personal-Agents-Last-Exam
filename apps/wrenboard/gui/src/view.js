(function(root,factory){
  const view=factory();
  if(typeof module==='object' && module.exports) module.exports=view;
  else {root.PaleAppViews=root.PaleAppViews||{};root.PaleAppViews.wrenboard=view;}
})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  // Reviewer renderer: every value is escaped; nothing from App data is executed.
  const escape=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  function render(items){
    return '<section aria-label="wrenboard records">'+items.map(item=>
      '<article data-record-id="'+escape(item.posting_id||item.application_id||item.resume_id||item.interview_id||item.offer_id||item.thread_id||item.id)+'"><h3>'+escape(item.title||item.label||item.name||item.id)+
      '</h3><pre>'+escape(JSON.stringify(item,null,2))+'</pre></article>').join('')+'</section>';
  }
  return {render};
});
