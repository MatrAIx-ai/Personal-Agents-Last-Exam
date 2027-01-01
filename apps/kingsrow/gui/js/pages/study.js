// Studies list, study page (chapters, PGN with comments) and the About page.
import {read, write} from '../bridge.js';
import {h, link, clear, ask} from '../dom.js';
import {board} from '../board.js';
import * as f from '../fmt.js';

export async function studies(ctx) {
  const {studies: all} = await read('studies.list');
  // Lichess's side menu of study lists; here the owner's studies by visibility.
  const only = new URLSearchParams(location.search).get('visibility');
  const list = only ? all.filter(s => s.visibility === only) : all;
  const menu = [[null, 'My studies'], ['public', 'My public studies'], ['unlisted', 'My unlisted studies'], ['private', 'My private studies']];
  const status = h('p.status', {role: 'status'});
  const name = h('input', {type: 'text', required: true, maxlength: '100', placeholder: 'Study name'});
  const vis = h('select', {}, ['private', 'unlisted', 'public'].map(v => h('option', {value: v}, v[0].toUpperCase() + v.slice(1))));
  return h('div.page-menu', {},
    h('aside.page-menu-side', {}, h('nav.subnav', {}, menu.map(([v, label]) => link('/study' + (v ? '?visibility=' + v : ''), {class: v === only ? 'active' : ''}, label)), link('/analysis', {}, 'Analysis board'))),
    h('section.page-menu-main.box.studies', {},
      h('div.box-top', {}, h('h1', {}, menu.find(([v]) => v === only)?.[1] || 'My studies'), h('form.new-study', {onsubmit: async e => {
        e.preventDefault();
        try { const r = await write('studies.create', {name: name.value.trim(), visibility: vis.value}); ctx.go('/study/' + r.study.id); } catch (err) { status.textContent = err.message; }
      }}, name, vis, h('button.button', {type: 'submit'}, 'Create study'))), status,
      list.length ? h('div.study-list', {}, list.map(s => link('/study/' + s.id, {class: 'study-card'}, h('h2', {}, s.name),
        h('p', {}, f.plural(s.chapters, 'chapter') + ' • ' + s.visibility), h('time', {}, 'Updated ' + f.date(s.updated_at))))) : h('p.empty', {}, 'No studies yet.')));
}

// Mainline SAN and {comments} from stored PGN text, for display only.
function movetext(pgn) {
  const body = pgn.replace(/^\[.*\]\s*$/gm, '').trim();
  const tokens = body.match(/\{[^}]*\}|\([^)]*\)|[^\s{}()]+/g) || [];
  const out = [];
  for (const t of tokens) {
    if (t.startsWith('{')) { if (out.length) out[out.length - 1].comment = t.slice(1, -1).trim(); continue; }
    if (t.startsWith('(') || /^\d+\.+$/.test(t) || /^(1-0|0-1|1\/2-1\/2|\*)$/.test(t) || /^\$\d+$/.test(t)) continue;
    out.push({san: t.replace(/^\d+\.+/, '')});
  }
  return out;
}

export async function study(ctx, id, chapterId) {
  const {study: s} = await read('studies.get', {study_id: id, ...(chapterId ? {chapter_id: chapterId} : {})});
  const chapter = s.chapters.find(c => c.id === s.mainline.chapter_id);
  const status = h('p.status', {role: 'status'}), confirmSlot = h('div.confirm-slot'), chapterConfirm = h('div.confirm-slot');
  const act = async (name, args, after) => { try { const r = await write(name, {study_id: s.id, ...args}); after ? ctx.go(after(r)) : ctx.render(); } catch (e) { status.textContent = e.message; status.classList.add('error'); } };
  const comments = movetext(chapter.pgn);
  const line = s.mainline.moves;
  const boardWrap = h('div.study-board');
  let ply = line.length;
  function show(n) {
    ply = n;
    const fen = n ? line[n - 1].fen : s.mainline.start_fen;
    clear(boardWrap, board({fen, orientation: chapter.orientation, lastMove: n ? line[n - 1].uci : null}));
    tree.querySelectorAll('.move').forEach((x, i) => x.classList.toggle('active', i + 1 === n));
  }
  const tree = h('div.study-moves', {role: 'list'}, line.map((m, i) => h('span.move-wrap', {}, i % 2 === 0 ? h('span.index', {}, (i / 2 + 1) + '.') : null,
    h('button.move', {type: 'button', onclick: () => show(i + 1)}, m.san), comments[i]?.comment ? h('span.comment', {}, comments[i].comment) : null)));
  const pgnBox = h('textarea.pgn', {rows: '8', 'aria-label': 'Chapter PGN'}, chapter.pgn);
  const chapterName = h('input', {type: 'text', placeholder: 'Chapter name', maxlength: '100'});
  const source = h('input', {type: 'text', placeholder: 'Game ID, PGN or FEN'});
  const rename = h('input', {type: 'text', name: 'study-name', required: true, maxlength: '100', value: s.name, 'aria-label': 'Study name'});
  const move = (i, by) => {
    const order = s.chapters.map(c => c.id);
    [order[i], order[i + by]] = [order[i + by], order[i]];
    act('studies.update', {chapter_order: order});
  };
  show(ply);
  return h('div.study', {},
    h('aside.study-side.box', {}, h('h1', {}, s.name), h('p.muted', {}, s.visibility + ' • ' + f.plural(s.chapters.length, 'chapter')),
      // Chapters in study order; the arrows move a chapter up or down (studies.update, chapter_order).
      h('ol.chapters', {}, s.chapters.map((c, i) => h('li', {class: c.id === chapter.id ? 'active' : ''}, link('/study/' + s.id + '/' + c.id, {}, c.name),
        s.chapters.length > 1 ? h('span.reorder', {},
          h('button', {type: 'button', 'aria-label': 'Move "' + c.name + '" up', title: 'Move up', disabled: i === 0, onclick: () => move(i, -1)}, '▲'),
          h('button', {type: 'button', 'aria-label': 'Move "' + c.name + '" down', title: 'Move down', disabled: i === s.chapters.length - 1, onclick: () => move(i, 1)}, '▼')) : null))),
      h('form.add-chapter', {onsubmit: e => {
        e.preventDefault();
        const v = source.value.trim(), arg = /^[A-Za-z0-9][A-Za-z0-9_.:-]*$/.test(v) ? {game_id: v} : v.split('/').length === 8 ? {fen: v} : v ? {pgn: v} : {};
        act('studies.add_chapter', {name: chapterName.value.trim() || 'Chapter ' + (s.chapters.length + 1), ...arg}, r => '/study/' + s.id + '/' + r.chapter_id);
      }}, h('h2', {}, 'Add a chapter'), chapterName, source, h('button.button', {type: 'submit'}, 'Add chapter')),
      h('form.study-rename', {onsubmit: e => { e.preventDefault(); const name = rename.value.trim(); if (name && name !== s.name) act('studies.update', {name}); }},
        h('h2', {}, 'Study name'), h('div.row', {}, rename, h('button.button.button-empty', {type: 'submit'}, 'Rename'))),
      h('div.study-settings', {}, h('label', {}, 'Visibility ', h('select', {onchange: e => act('studies.update', {visibility: e.target.value})},
        ['private', 'unlisted', 'public'].map(v => h('option', {value: v, selected: v === s.visibility}, v)))),
        h('button.button.button-empty.danger', {type: 'button', onclick: async () => {
          try { const p = await write('studies.delete_preview', {study_id: s.id}); ask(confirmSlot, 'Delete "' + p.name + '" and its ' + f.plural(p.chapters, 'chapter') + '?', 'Delete study', () => act('studies.delete', {preview_id: p.preview_id}, () => '/study')); } catch (e) { status.textContent = e.message; status.classList.add('error'); }
        }}, 'Delete study')), confirmSlot, status),
    boardWrap,
    h('section.study-tools.box', {}, h('h2', {}, chapter.name), h('div.nav-buttons', {},
      h('button', {type: 'button', 'aria-label': 'First move', onclick: () => show(0)}, '⏮'), h('button', {type: 'button', 'aria-label': 'Previous move', onclick: () => show(Math.max(0, ply - 1))}, '◀'),
      h('button', {type: 'button', 'aria-label': 'Next move', onclick: () => show(Math.min(line.length, ply + 1))}, '▶'), h('button', {type: 'button', 'aria-label': 'Last move', onclick: () => show(line.length)}, '⏭')),
      tree,
      h('details.edit-pgn', {}, h('summary', {}, 'Edit PGN and comments'), pgnBox,
        h('button.button', {type: 'button', onclick: () => act('studies.update_chapter', {chapter_id: chapter.id, pgn: pgnBox.value})}, 'Save chapter'),
        s.chapters.length > 1 ? h('button.button.button-empty.danger', {type: 'button', onclick: () => ask(chapterConfirm, 'Delete chapter "' + chapter.name + '"?', 'Delete chapter', () => act('studies.delete_chapter', {chapter_id: chapter.id}, () => '/study/' + s.id))}, 'Delete chapter') : null, chapterConfirm)));
}

export async function about() {
  return h('section.box.about', {}, h('h1', {}, 'About Kingsrow'),
    h('p', {}, 'Kingsrow is a resettable chess App for one player\'s account, built for the PALE environment. It is not affiliated with Lichess.'),
    h('h2', {}, 'Credits'),
    h('ul', {}, h('li', {}, 'Chess pieces: Cburnett set by Colin M.L. Burnett, from Wikimedia Commons, used under the BSD license option.'),
      h('li', {}, 'Rules library: chess.js 1.4.0, BSD-2-Clause.'),
      h('li', {}, 'Game moves, results and puzzles: the Lichess open databases (database.lichess.org), CC0. Players, teams and move times are fictional.')));
}
