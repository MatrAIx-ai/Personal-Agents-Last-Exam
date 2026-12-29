import {h,box,link,muted} from './ui.js';
import {icon} from './icons.js';
import {railLayout,fileTree,searchInput} from './rail.js';

// The patch and path list come from the same pull diff, in file order. Matching
// complete headers keeps spaces and other punctuation in filenames intact.
export function pullFiles(diff) {
  const files = diff.paths.map(path=>({path,lines:[]}));
  let index = -1, inHunk = false;
  for (const line of diff.text.split('\n')) {
    const path = files[index+1]?.path;
    if (path && (line==='diff --git a/'+path+' b/'+path || line==='Binary file '+path)) {
      index++;
      inHunk = false;
      if (line.startsWith('Binary file ')) files[index].note = 'Binary file';
      continue;
    }
    const file = files[index];
    if (!file || !line) continue;
    if (line.startsWith('@@ ')) inHunk = true;
    if (inHunk) file.lines.push(line);
    else if (line.startsWith('new file mode')) file.status = 'Added';
    else if (line.startsWith('deleted file mode')) file.status = 'Deleted';
  }
  return files;
}

export function commitFile(path,before,after,binary) {
  const status = before===null?'Added':after===null?'Deleted':undefined;
  if (binary) return {path,status,note:'Binary file',lines:[]};
  // Keep terminators in the comparison so a final newline is a visible edit.
  const old = (before || '').match(/[^\n]*\n|[^\n]+$/g) || [];
  const next = (after || '').match(/[^\n]*\n|[^\n]+$/g) || [];
  const lines = [];
  function emit(sign,text) {
    lines.push(sign+text.replace(/\n$/,''));
    if (!text.endsWith('\n')) lines.push('\\ No newline at end of file');
  }
  if (old.length || next.length) lines.push('@@ -'+(old.length?1:0)+','+old.length+' +'+(next.length?1:0)+','+next.length+' @@');
  let i=0,j=0,endOld=old.length,endNew=next.length;
  while (i<endOld && j<endNew && old[i]===next[j]) { emit(' ',old[i++]); j++; }
  while (endOld>i && endNew>j && old[endOld-1]===next[endNew-1]) { endOld--; endNew--; }
  const width = endNew-j+1;
  const size = (endOld-i+1)*width;
  if (i<endOld && j<endNew && size<=400000) {
    const scores = new Uint32Array(size);
    const iStart=i,jStart=j;
    const offset = (a,b)=>(a-iStart)*width+b-jStart;
    for (let a=endOld-1;a>=i;a--) for (let b=endNew-1;b>=j;b--) {
      const k = offset(a,b);
      scores[k] = old[a]===next[b] ? scores[k+width+1]+1 : Math.max(scores[k+width],scores[k+1]);
    }
    while (i<endOld && j<endNew) {
      const k = offset(i,j);
      if (old[i]===next[j]) { emit(' ',old[i++]); j++; }
      else if (scores[k+width]>=scores[k+1]) emit('-',old[i++]);
      else emit('+',next[j++]);
    }
  }
  while (i<endOld) emit('-',old[i++]);
  while (j<endNew) emit('+',next[j++]);
  while (i<old.length) emit(' ',old[i++]);
  return {path,status,lines};
}

function diffCard(file,index) {
  let old=0,next=0,added=0,removed=0;
  const rows = file.lines.map(line=>{
    const range = /^@@ -(\d+)(?:,\d+)? \+(\d+)(?:,\d+)? @@/.exec(line);
    if (range) { old=Number(range[1]); next=Number(range[2]); }
    const sign = line[0];
    if (sign==='+') added++;
    if (sign==='-') removed++;
    const cls = ({'+':'added','-':'removed','@':'hunk'})[sign];
    return h('tr',{class:cls},h('td',{class:'line-no'},[' ','-'].includes(sign)?old++:null),
      h('td',{class:'line-no'},[' ','+'].includes(sign)?next++:null),h('td',{},h('pre',{},line)));
  });
  return h('details',{class:'panel diff-card',open:true,id:'diff-file-'+index},
    h('summary',{},icon('down'),icon('file'),h('strong',{},file.path),file.status && h('span',{class:'pill'},file.status),
      !file.note && box('diff-stat',h('span',{title:'Added lines'},'+'+added),h('span',{title:'Removed lines'},'−'+removed))),
    file.url && link(file.url,'View file','diff-source'),
    rows.length ? box('diff',h('table',{'aria-label':'Diff for '+file.path},h('thead',{class:'sr-only'},h('tr',{},['Old line','New line','Change'].map(x=>h('th',{},x)))),h('tbody',{},rows))) :
      box('diff-note',muted(file.note || 'Empty file')));
}

export function diffView(files,changedLines) {
  const cards = new Map(files.map((f,i)=>[f.path,diffCard(f,i)]));
  const tree = box('diff-tree');
  const empty = h('p',{class:'diff-note',hidden:files.length>0},files.length?'No matching files.':'No changed files.');
  function filter(query) {
    const paths = [...cards.keys()].filter(path=>path.toLowerCase().includes(query));
    for (const [path,card] of cards) card.hidden = !path.toLowerCase().includes(query);
    tree.replaceChildren(fileTree(paths,(path,name)=>{
      const card = cards.get(path);
      const item = link('#'+card.id,name,'tree-file','file');
      item.addEventListener('click',()=>{card.open=true;});
      return item;
    },()=>true));
    empty.hidden = paths.length>0;
  }
  filter('');
  const toggle = h('button',{type:'button'},'Collapse diffs');
  function updateToggle() {
    const visible = [...cards.values()].filter(c=>!c.hidden);
    toggle.disabled = !visible.length;
    toggle.textContent = visible.some(c=>c.open)?'Collapse diffs':'Expand diffs';
  }
  toggle.onclick = ()=>{
    const open = toggle.textContent==='Expand diffs';
    for (const card of cards.values()) if (!card.hidden) card.open=open;
    updateToggle();
  };
  for (const card of cards.values()) card.addEventListener('toggle',updateToggle);
  updateToggle();
  return railLayout('diff-layout','Changed files',[
    searchInput('Filter changed files',q=>{filter(q);updateToggle();}),tree
  ],[box('diff-toolbar',h('strong',{},files.length+' changed files'),muted(changedLines+' changed lines'),toggle),
    empty,...cards.values()]);
}
