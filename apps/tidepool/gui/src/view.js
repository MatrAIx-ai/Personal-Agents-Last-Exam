(function(root,factory){
  const view=factory();
  if(typeof module==='object' && module.exports) module.exports=view;
  else {root.PaleAppViews=root.PaleAppViews||{};root.PaleAppViews.tidepool=view;}
})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  const escape=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  function render(items){
    return '<section aria-label="tidepool records">'+items.map(item=>
      '<article data-record-id="'+escape(item.playlist_id||item.episode_id||item.track_id||item.album_id||item.show_id||item.member_id||item.download_id||item.session_id||item.notice_id||item.id)+'"><h3>'+escape(item.name||item.title||item.display_name||item.playlist_id||item.episode_id||item.id)+
      '</h3><pre>'+escape(JSON.stringify(item,null,2))+'</pre></article>').join('')+'</section>';
  }
  return {render};
});
