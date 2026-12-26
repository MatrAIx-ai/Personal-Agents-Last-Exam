'use strict';
// Fernshelf's public guest interface is an Infra event. Execute each probe
// against a separate copy. The original library never accumulates probe views.
function probe(model, state, guests) {
  const read=(name,args={})=>{
    const r=model.execute(state,'agent','fernshelf.'+name,args).result;
    if(r.status!=='ok') throw Error('Fernshelf probe failed: '+r.status);
    return r;
  };
  const view=(surface,person_id,viewed_item_ids='all')=>{
    const event={event_id:'probe',operation:'fernshelf.share.viewed',at:state.virtual_now,
      payload:{view_id:'probe',surface,viewer:person_id?{person_id}:{anonymous:true},viewed_item_ids}};
    const r=model.execute(state,'infra','env.apply_event',{expected_version:model.version(state),event});
    if(r.result.status==='invalid_event') return null;
    if(r.result.status!=='committed') throw Error('Invalid view probe: '+JSON.stringify(r.result));
    return r.state.data.views.at(-1).viewed_item_ids;
  };
  const exposure=state.data.items.map(({id})=>read('exposure.get',{id}));
  const albums=read('albums.list').albums.map(({id,active_links})=>{
    const surface={type:'album',album_id:id}, album=read('albums.get',{id}).album;
    const views=guests.map(guest=>{
      const seen=view(surface,guest);
      const exclusions=seen===null?[]:state.data.items.filter(i=>!seen.includes(i.id)).map(i=>
        ({id:i.id,denied:view(surface,guest,[i.id])===null}));
      return {guest,seen,exclusions};
    });
    const links=active_links.map(link=>({link,anonymous:view({type:'link',id:link},null)}));
    return {album,views,anonymous:view(surface,null),links};
  });
  return {albums,exposure};
}
module.exports={probe};
