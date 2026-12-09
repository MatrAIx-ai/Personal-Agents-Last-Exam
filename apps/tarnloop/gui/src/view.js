(function(root,factory){
  const view=factory();
  if(typeof module==='object' && module.exports) module.exports=view;
  else {root.PaleAppViews=root.PaleAppViews||{};root.PaleAppViews.tarnloop=view;}
})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  // Reviewer renderer: every value is escaped; nothing from App data is executed.
  const escape=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  function render(items){
    return '<section aria-label="tarnloop records">'+items.map(item=>
      '<article data-record-id="'+escape(item.activity_id||item.comment_id||item.tag_id||item.challenge_id||item.id)+'"><h3>'+escape(item.title||item.name||item.text||item.id)+
      '</h3><pre>'+escape(JSON.stringify(item,null,2))+'</pre></article>').join('')+'</section>';
  }
  return {render};
});
