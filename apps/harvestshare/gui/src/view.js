(function(root,factory){
  const view=factory();
  if(typeof module==='object' && module.exports) module.exports=view;
  else {root.PaleAppViews=root.PaleAppViews||{};root.PaleAppViews.harvestshare=view;}
})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  const escape=value=>String(value??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  const money=c=>'$'+(c/100).toFixed(2);
  function render(items){
    return '<section aria-label="harvestshare products">'+items.map(item=>
      '<article data-record-id="'+escape(item.id)+'"><h3>'+escape(item.name||item.id)+'</h3>'+
      (item.price_cents!=null?'<p>'+money(item.sale_price_cents??item.price_cents)+' / '+escape(item.unit||'')+'</p>':'')+
      '<p>'+escape(item.producer||item.status||'')+'</p></article>').join('')+'</section>';
  }
  return {render};
});
