// Materials: documents and letters in one list, the archive, and the view of one document.
import {el, date, stamp, KIND, STATUS, letterTitle, letterType, statusTime, size, count, readUpload, download, bytesOf, pdfPages} from '../lib.js';
import {table, viewer, facts, historyList} from './parts.js';

const documentRow = d => ({key: d.id, title: d.title, href: '/materials/' + d.id, type: KIND[d.kind], at: d.versions.at(-1).at, state: 'Received', note: 'Version ' + d.versions.length, document: d});
const letterRow = r => ({key: r.id, title: letterTitle(r), href: '/letters/' + r.id, type: letterType(r), at: statusTime(r), state: STATUS[r.status], note: 'Due ' + date(r.due_at)});
export async function materialsPage(ctx) {
  const [documents, requests] = await ctx.read('documents.list', 'requests.list');
  return {title: 'Materials', node: list(ctx, documents.items, requests.items)};
}
function grid(ctx, holder, picked, changed, empty) {
  return table({name: 'materials', holder, sort: ['status', -1], empty, columns: [
    picked && {id: 'pick', label: '', cell: m => m.document ? el('input', {type: 'checkbox', 'aria-label': 'Select ' + m.title, 'data-pick': m.key, checked: picked.has(m.key), onchange: e => { picked[e.target.checked ? 'add' : 'delete'](m.key); changed(); }}) : null},
    {id: 'title', label: 'Title', by: m => m.title, cell: m => [el('a', {href: m.href}, m.title), el('small', {class: 'chip'}, m.note)]},
    {id: 'type', label: 'Type', by: m => m.type, cell: m => m.type},
    {id: 'status', label: 'Status', by: m => Date.parse(m.at), cell: m => [m.state, el('br'), stamp(m.at)]}].filter(Boolean)});
}
function list(ctx, documents, requests) {
  const all = [...documents.map(documentRow), ...requests.map(letterRow)], picked = new Set(), canArchive = ctx.can('document.archive');
  const words = el('input', {type: 'search', class: 'round', placeholder: 'search', 'aria-label': 'Search materials', value: ctx.query.get('q') || '', oninput: draw});
  const type = el('select', {'aria-label': 'Type', onchange: draw}, el('option', {value: ''}, 'All types'), [...new Set(all.map(m => m.type))].sort().map(t => el('option', {}, t)));
  const filter = el('div', {class: 'filter-box', hidden: true}, el('label', {}, 'Type', type));
  const bulk = el('div', {class: 'bulk', hidden: true}, el('button', {type: 'button', 'data-testid': 'archive-picked', onclick: () => archive(ctx, documents.filter(d => picked.has(d.id)))}, 'Archive'));
  const holder = el('div', {}), show = grid(ctx, holder, canArchive ? picked : null, () => { bulk.hidden = !picked.size; }, 'No material matches.');
  function draw() { const q = words.value.trim().toLowerCase(); show(all.filter(m => (!type.value || m.type === type.value) && (m.title + ' ' + m.type).toLowerCase().includes(q))); }
  draw();
  return el('section', {}, el('div', {class: 'title-row line'}, el('h1', {}, 'My Materials'), ctx.can('request.create') ? el('a', {href: '/letters/new', class: 'btn btn-solid'}, 'Request Recommendation') : null),
    el('div', {class: 'inset small'}, el('h2', {}, 'All Materials (' + all.length + ')'),
      el('div', {class: 'tools'}, words, el('button', {type: 'button', class: 'btn btn-line', 'data-testid': 'filter', onclick: () => { filter.hidden = !filter.hidden; }}, 'Filter'), el('a', {href: '/materials/archive', class: 'strong'}, 'View Archived Materials'),
        ctx.can('document.add') ? el('button', {type: 'button', class: 'btn btn-line push', 'data-testid': 'add-file', onclick: () => addFile(ctx)}, '+ Add Files') : null), filter, el('hr'), bulk, holder));
}
function archive(ctx, documents, back) {
  ctx.dialog({title: 'Confirm', confirm: 'Archive', body: el('p', {}, 'Are you sure? ' + documents.map(d => d.title).join(', ') + ' will be removed from All Materials and cannot be added to new deliveries. This cannot be undone. Deliveries already sent keep it.'),
    act: async () => { for (const d of documents) await ctx.write('document.archive', {id: d.id}); ctx.toast('Archived.'); await (back ? ctx.navigate(back) : ctx.refresh()); }});
}
export async function archivePage(ctx) {
  const [{items}] = await ctx.read(['documents.list', {include_archived: true}]);
  const rows = items.filter(d => d.archived).map(documentRow), holder = el('div', {});
  grid(ctx, holder, null, null, 'Documents you archive are kept here.')(rows);
  return {title: 'Archived Materials', node: el('section', {}, el('p', {class: 'crumbs'}, el('a', {href: '/materials'}, 'Materials'), ' › Archived Materials'),
    el('div', {class: 'title-row line'}, el('h1', {}, 'My Materials')),
    el('div', {class: 'inset small'}, el('h2', {}, 'Archived Materials (' + rows.length + ')'), el('p', {}, el('a', {href: '/materials', class: 'strong'}, 'View All Materials')), el('hr'),
      el('p', {}, 'Archived materials cannot be added to new deliveries. Deliveries already sent keep them.'), holder))};
}

// Add File: a new document, or a new version when `document` is given.
function addFile(ctx, document) {
  let file = null;
  const name = el('p', {class: 'file-name', 'data-testid': 'file-name'}), title = el('input', {name: 'title', maxlength: 160});
  const input = el('input', {type: 'file', accept: '.pdf,.txt,application/pdf,text/plain', hidden: true, onchange: e => take(e.target.files[0])});
  const take = f => { if (!f) return; file = f; name.textContent = f.name + ', ' + size(f.size); if (!title.value) title.value = f.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' '); };
  const drop = el('div', {class: 'drop', ondragover: e => e.preventDefault(), ondrop: e => { e.preventDefault(); take(e.dataTransfer.files[0]); }}, el('img', {src: '/img/upload.png', alt: '', width: 96, height: 96}),
    el('p', {class: 'big'}, 'Drag & drop your file here, or'), el('button', {type: 'button', class: 'btn btn-solid', onclick: () => input.click()}, 'Browse to Upload'), input, name, el('p', {class: 'muted'}, 'PDF or plain text, up to 16 KB.'));
  ctx.dialog({title: document ? 'Add New Version' : 'Add File', wide: true, confirm: 'Add', body: [drop, document ? el('p', {}, 'This becomes version ' + (document.versions.length + 1) + ' of ' + document.title + '. Earlier versions stay readable.')
    : el('div', {class: 'pair'}, el('label', {}, 'Title', title), el('label', {}, 'Type', el('select', {name: 'kind'}, el('option', {value: ''}, 'Select a type'), Object.entries(KIND).map(([v, t]) => el('option', {value: v}, t)))))],
  act: async form => {
    if (!file) throw Error('Choose a file first.');
    if (!/\.(pdf|txt)$/i.test(file.name)) throw Error('Choose a PDF or a plain text file.');
    if (!document && (!title.value.trim() || !form.get('kind'))) throw Error('Enter a title and select a type.');
    const added = await ctx.write('document.add', {...(document ? {id: document.id} : {title: title.value.trim(), kind: form.get('kind')}), file: await readUpload(file)});
    ctx.toast(document ? 'Version ' + added.number + ' added.' : 'File added.'); await ctx.navigate('/materials/' + added.id);
  }});
}

export async function documentView(ctx) {
  const wanted = Number(ctx.query.get('version')) || undefined;
  const reads = await ctx.read('documents.list', 'requests.list', ['documents.list', {include_archived: true}], ...(ctx.can('document.get') ? [['document.get', {id: ctx.params[0], ...(wanted ? {version: wanted} : {})}]] : []));
  const d = reads[2].items.find(x => x.id === ctx.params[0]);
  if (!d) throw Object.assign(Error('not found'), {code: 'not_found'});
  const number = reads[3]?.version_number || wanted || d.versions.length, v = d.versions.find(x => x.number === number), file = reads[3]?.file;
  const details = facts([['ID', d.id, 'inline'], ['Title', d.title], ['Type', KIND[d.kind]], ['Status', d.archived ? 'Archived' : 'Received'], ['File', v.filename + ', ' + size(v.bytes)],
    ['Versions', el('ul', {class: 'versions', 'data-testid': 'versions'}, [...d.versions].reverse().map(x => el('li', {}, x.number === number ? el('strong', {}, 'Version ' + x.number) : el('a', {href: '/materials/' + d.id + '?version=' + x.number}, 'Version ' + x.number), ', ' + stamp(x.at))))]]);
  const actions = d.archived ? [] : [ctx.can('document.add') && ['Add New Version', () => addFile(ctx, d)], ctx.can('document.archive') && ['Archive', () => archive(ctx, [d], '/materials')]].filter(Boolean);
  return {title: d.title, node: list(ctx, reads[0].items, reads[1].items), overlay: viewer(ctx, {title: d.title, back: d.archived ? '/materials/archive' : '/materials', details, history: historyList(d.history), actions,
    extra: file ? el('button', {type: 'button', class: 'btn btn-line', 'data-testid': 'download', onclick: () => download(file)}, 'Download') : null, preview: sheet(file)})};
}
function sheet(file) {
  if (!file) return el('div', {class: 'paper letter-state'}, el('p', {class: 'big'}, 'The file of this version is not available.'));
  const pages = file.mime_type === 'text/plain' ? [new TextDecoder().decode(bytesOf(file.base64)).split('\n')] : pdfPages(bytesOf(file.base64));
  if (!pages) return el('div', {class: 'paper letter-state'}, el('p', {class: 'big'}, 'Download this PDF to read it.'));
  let at = 0;
  const page = el('div', {class: 'paper page', 'data-testid': 'page'}), where = el('span', {});
  const button = (label, sign, step) => el('button', {type: 'button', 'aria-label': label, onclick: () => { at += step; draw(); }}, sign), prev = button('Previous page', '‹', -1), next = button('Next page', '›', 1);
  function draw() { page.replaceChildren(...pages[at].map(line => el('p', {}, line || '\u00a0'))); where.textContent = (at + 1) + ' / ' + pages.length; prev.disabled = at === 0; next.disabled = at === pages.length - 1; }
  draw();
  return [page, el('div', {class: 'pager'}, prev, where, next)];
}
