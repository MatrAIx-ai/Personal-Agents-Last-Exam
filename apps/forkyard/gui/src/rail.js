import {h,box,link} from './ui.js';
import {icon} from './icons.js';

const mobile = matchMedia('(max-width:700px)');
mobile.addEventListener('change',event=>{
  for (const rail of document.querySelectorAll('.rail')) rail.open = !event.matches;
});

export function railLayout(kind,label,contents,body) {
  const rail = h('details',{class:'rail',open:!mobile.matches},
    h('summary',{title:'Toggle '+label,'aria-label':label},icon('sidebar'),h('span',{},label)),
    box('rail-body',contents));
  return box('rail-layout '+kind,h('aside',{class:'rail-column'},rail),box('rail-content',body));
}

export function railNav(label,items) {
  return h('nav',{class:'rail-nav','aria-label':label},items.map(([url,text,glyph,active])=>{
    const item = link(url,text,undefined,glyph);
    if (active) item.setAttribute('aria-current','page');
    return item;
  }));
}

export function fileTree(paths,leaf,expanded) {
  const root = new Map();
  for (const path of paths) {
    let children = root;
    const parts = path.split('/');
    for (const name of parts.slice(0,-1)) {
      if (!children.has(name)) children.set(name,new Map());
      children = children.get(name);
    }
    children.set(parts.at(-1),null);
  }
  function level(children,prefix) {
    const entries = [...children].sort(([a,x],[b,y])=>Number(!!y)-Number(!!x)||a.localeCompare(b));
    return h('ul',{class:'file-tree'},entries.map(([name,items])=>{
      const path = prefix+name;
      return h('li',{},items ? h('details',{open:expanded(path)},h('summary',{},icon('right'),icon('folder'),name),level(items,path+'/')) : leaf(path,name));
    }));
  }
  return level(root,'');
}

export function searchInput(label,oninput) {
  return h('label',{class:'search local-search'},icon('search'),h('input',{type:'search',placeholder:label,'aria-label':label,
    oninput:event=>oninput(event.target.value.trim().toLowerCase())}));
}
