const paths = {
  sidebar: 'M2 3h16v14H2z M8 3v14',
  repo: 'M4 3h11v14H5c-2 0-2-3 0-3h10M4 3v13m3-9h5',
  code: 'm6 5-5 5 5 5m8-10 5 5-5 5m-3-12-3 16',
  file: 'M4 2h8l4 4v12H4z M12 2v5h4',
  folder: 'M2 5h6l2 2h8v10H2z',
  branch: 'M5 5v10m0-3c7 0 10-1 10-7 M7 4a2 2 0 1 1-4 0 2 2 0 1 1 4 0 M7 16a2 2 0 1 1-4 0 2 2 0 1 1 4 0 M17 4a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
  pull: 'M5 5v10m10 0V9c0-4-2-5-5-5m2-2-2 2 2 2 M7 3.5a2 2 0 1 1-4 0 2 2 0 1 1 4 0 M7 16a2 2 0 1 1-4 0 2 2 0 1 1 4 0 M17 16a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
  issue: 'M18 10a8 8 0 1 1-16 0 8 8 0 1 1 16 0 M11 10a1 1 0 1 1-2 0 1 1 0 1 1 2 0',
  commit: 'M1 10h5m8 0h5 M14 10a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
  tag: 'M2 3h8l8 8-7 7-9-9z M6 6h.5',
  book: 'M2 4q4-2 8 1 4-3 8-1v12q-4-2-8 1-4-3-8-1z M10 5v12',
  bell: 'M3 14h14l-2-3V8a5 5 0 0 0-10 0v3z M8 17q2 3 4 0',
  search: 'M14 8a6 6 0 1 1-12 0 6 6 0 1 1 12 0 M13 13l5 5',
  people: 'M12 6a3 3 0 1 1-6 0 3 3 0 1 1 6 0 M3 17c0-8 12-8 12 0 M14 4q5 2 1 6m1 2q3 1 3 5',
  chat: 'M2 3h16v11H8l-5 4v-4H2z',
  time: 'M18 10a8 8 0 1 1-16 0 8 8 0 1 1 16 0 M10 5v5l4 2',
  grid: 'M3 3h5v5H3z M12 3h5v5h-5z M3 12h5v5H3z M12 12h5v5h-5z',
  check: 'm3 10 4 4L17 4',
  down: 'm5 8 5 5 5-5',
  right: 'm7 4 6 6-6 6',
  edit: 'm4 12 9-9 4 4-9 9-5 1z M11 5l4 4',
  location: 'M17 8c0 5-7 11-7 11S3 13 3 8a7 7 0 1 1 14 0 M12 8a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
  graph: 'M1 11h4l3-7 4 13 3-8h4',
  link: 'm7 13 6-6 M8 6l2-2c5-5 10 1 6 5l-2 2 M6 9l-2 2c-5 5 1 10 5 6l2-2',
  release: 'm10 2 7 4v8l-7 4-7-4V6z M3 6l7 4 7-4m-7 4v8'
};
function svg(tag, attrs) {
  const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
  return node;
}
export function icon(name) {
  const node = svg('svg', {class:'icon',viewBox:'0 0 20 20',fill:'none',stroke:'currentColor','stroke-width':1.6,'stroke-linejoin':'round','stroke-linecap':'round','aria-hidden':'true'});
  node.append(svg('path', {d:paths[name]}));
  return node;
}
export function avatar(id, large = false) {
  let hash = 2166136261;
  for (const c of id || '?') hash = Math.imul(hash ^ c.charCodeAt(0), 16777619) >>> 0;
  const hue = hash % 360;
  const node = svg('svg', {class:large ? 'avatar large' : 'avatar',viewBox:'0 0 7 7','aria-hidden':'true'});
  node.append(svg('rect',{width:7,height:7,fill:'hsl('+hue+' 48% 90%)'}));
  for (let y=0;y<5;y++) for (let x=0;x<3;x++) {
    if (hash & (1 << (y*3+x))) for (const col of new Set([x+1,5-x])) {
      node.append(svg('rect',{x:col,y:y+1,width:1,height:1,fill:'hsl('+hue+' 37% 40%)'}));
    }
  }
  return node;
}
