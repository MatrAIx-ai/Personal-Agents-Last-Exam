// The submission view (/submission/view): the application read back, the files that can be replaced while corrections
// are asked for, the final deposit, the activity list, messages, and the current state.
import {el, crumbs, bytes, dayShort, dropzone, fileLink, logTime} from '../lib.js';
import {FILES} from '../fields.js';
import {summarySections} from './summary.js';
import {depositSection} from './deposit.js';

const PAGE_SIZES = [10, 25, 50, 100];

export default async function viewPage(ctx) {
  const [s, f, policy] = await ctx.read([['regalia.status.get'], ['regalia.application.get'], ['regalia.policy.get']]);
  ctx.status = s;
  const a = f.application, again = () => ctx.navigate('/submission/view' + location.search, {replace: true, keep: true});
  if (a && a.status === 'in_progress') return ctx.redirect('/submission/step/1');
  const trail = crumbs(['Home', '/'], ['Submissions', '/submission/history'], ['View']);
  // Without an application, for example when versions went to review through the format tool alone, the deposit still stands here.
  if (!a) return {title: 'Submission View', node: el('section', {class: 'page view-page'}, trail, el('h1', {class: 'center'}, 'Submission View'),
    el('p', {class: 'alert alert-info', 'data-testid': 'no-application'}, 'No application has been submitted yet. ', el('a', {href: '/submission/history', 'data-link': true}, 'Go to Submission History'), '.'), depositSection(ctx, s, policy, null))};

  const passed = ['passed', 'passed_with_revisions'].includes(s.defense_result), approved = s.versions.filter(v => v.format_status === 'approved');
  const checklist = [['Application submitted', true], ['Committee approved', !!s.committee.in_force], ['Defense passed', passed],
    ['Manuscript approved in format review' + (approved.length ? ' (version ' + approved.at(-1).number + ')' : ''), approved.length > 0], ['Final deposit made', !!s.deposit.record]];
  return {title: 'Submission View', node: el('section', {class: 'page view-page'}, trail, el('h1', {class: 'center'}, 'Submission View'),
    dialog('requirements', 'Requirements Checklist:', el('ul', {class: 'checklist', 'data-testid': 'checklist'}, checklist.map(([label, done]) => el('li', {}, el('input', {type: 'checkbox', checked: done, disabled: true, 'aria-label': label}), el('span', {}, label))))),
    summarySections(ctx, a), a.can.files || a.can.manuscript ? upload() : null, depositSection(ctx, s, policy, a), activity(f.activity), message(), state())};

  function dialog(kind, title, ...body) {
    const content = el('div', {class: 'dialog-body'}, body), toggle = el('button', {type: 'button', class: 'dialog-toggle', 'aria-expanded': 'true', 'aria-label': 'Collapse ' + title, onclick: () => {
      content.hidden = !content.hidden; toggle.textContent = content.hidden ? '[+]' : '[-]'; toggle.setAttribute('aria-expanded', String(!content.hidden)); }}, '[-]');
    return el('div', {class: 'dialog ' + kind, 'data-testid': 'dialog-' + kind.split(' ')[0]}, toggle, el('h2', {class: 'h4'}, title), content);
  }
  // ---- Upload/Remove Files ------------------------------------------------------------------------
  function upload() {
    const m = a.manuscript, waiting = !a.submitted_version || m.version_id !== a.submitted_version.version_id;
    const canAdd = a.can.manuscript && ctx.can('regalia.document.add');
    const slot = el('div', {hidden: true, 'data-testid': 'replace-slot'}, dropzone({ctx, pdfOnly: true, disabled: !canAdd, testid: 'drop-manuscript', uploadLabel: 'Upload as version ' + (m.number + 1),
      onUpload: async file => { await ctx.write('regalia.document.add', {id: m.document_id, file}); ctx.toast('Version ' + (m.number + 1) + ' uploaded.'); await again(); }}));
    const replace = el('button', {type: 'button', class: 'btn btn-default', disabled: !canAdd, 'data-action': 'replace-manuscript', onclick: () => { slot.hidden = !slot.hidden; }}, 'Replace Manuscript');
    const extra = a.attachments.filter(x => x.type !== 'feedback' && !x.removed_at), chosen = new Set(), files = a.can.files && ctx.can('regalia.application.add_file');
    const remove = el('button', {type: 'button', class: 'btn btn-default btn-sm', hidden: true, 'data-action': 'remove-selected', onclick: async () => {
      remove.disabled = true;
      try { for (const id of chosen) await ctx.write('regalia.application.remove_file', {document_id: id}); ctx.toast('Files removed.'); } catch (e) { ctx.toast(ctx.explain(e), true); }
      await again(); }}, 'Remove Selected');
    const extraSlot = el('div', {});
    const type = el('select', {'aria-label': 'Document type', disabled: !files, 'data-testid': 'extra-type', onchange: e => { const t = e.target.value; extraSlot.replaceChildren(...(t ? [dropzone({ctx, testid: 'drop-extra',
      onUpload: async file => { await ctx.write('regalia.application.add_file', {type: t, file}); ctx.toast('File added.'); await again(); }})] : [])); }},
    el('option', {value: ''}, '-- select document type --'), FILES.map(([t, label]) => el('option', {value: t}, label)));
    const feedback = a.attachments.filter(x => x.type === 'feedback').reverse();
    const line = (label, ...body) => el('div', {class: 'form-line'}, el('dt', {}, label + ':'), el('dd', {}, body));
    return el('section', {class: 'upload-files', id: 'upload-files', 'data-testid': 'upload-files'}, el('h3', {class: 'danger'}, 'Upload/Remove Files'), el('hr'), el('dl', {},
      line('Manuscript in PDF', el('div', {class: 'manuscript-line'}, el('span', {'data-testid': 'latest-manuscript'}, fileLink(ctx, m.document_id, m.number, m.filename), ' ', el('strong', {class: 'nowrap'}, '(' + bytes(m.bytes) + ')'),
        el('small', {class: 'line'}, 'Version ' + m.number + (waiting ? ', not submitted yet' : ', submitted ' + dayShort(a.submitted_version.submitted_at)))), replace), slot),
      line('Additional Documents', extra.length ? [el('ul', {class: 'plain'}, extra.map(x => el('li', {}, el('label', {class: 'check'}, el('input', {type: 'checkbox', disabled: !files, 'data-extra': x.document_id,
        onchange: e => { e.target.checked ? chosen.add(x.document_id) : chosen.delete(x.document_id); remove.hidden = !chosen.size; }}), el('span', {}, fileLink(ctx, x.document_id, 1, x.filename), ' ', el('strong', {}, '(' + x.type + ', ' + bytes(x.bytes) + ')')))))), remove] : el('i', {}, 'No additional documents uploaded')),
      line('Upload Additional Documents', type, a.can.files ? null : el('small', {class: 'line'}, 'Extra files can change while corrections are asked for.'), extraSlot),
      line('Feedback Documents', feedback.length ? feedback.map(x => el('div', {class: 'line', 'data-feedback': x.document_id}, fileLink(ctx, x.document_id, 1, x.filename), ' ', el('strong', {}, '(' + bytes(x.bytes) + ')'))) : el('i', {}, 'No feedback documents uploaded'))));
  }
  // ---- Activity and messages ----------------------------------------------------------------------
  function activity(list) {
    let size = 10, page = 0;
    const body = el('tbody', {}), pager = el('div', {class: 'pager', 'data-testid': 'activity-pager'});
    const draw = () => {
      const pages = Math.max(1, Math.ceil(list.length / size)); page = Math.min(page, pages - 1);
      body.replaceChildren(...list.slice(page * size, page * size + size).map(e => el('tr', {}, el('td', {}, e.by), el('td', {class: 'message-cell'}, e.text), el('td', {class: 'nowrap'}, logTime(e.at)))));
      pager.replaceChildren(el('span', {class: 'pages'}, pages > 1 ? [button('«', page > 0, () => page--, 'Previous page'), ...Array.from({length: pages}, (_, i) => button(String(i + 1), true, () => { page = i; }, 'Page ' + (i + 1), i === page)), button('»', page < pages - 1, () => page++, 'Next page')] : null),
        el('span', {class: 'sizes'}, PAGE_SIZES.map(n => button(String(n), true, () => { size = n; page = 0; }, n + ' rows', n === size))));
    };
    const button = (label, on, act, title, active) => el('button', {type: 'button', class: 'pager-btn' + (active ? ' active' : ''), disabled: !on, 'aria-label': title, onclick: () => { act(); draw(); }}, label);
    draw();
    return el('section', {class: 'activity'}, el('h3', {}, 'Application Activity'), el('hr'), el('div', {class: 'activity-box'},
      el('table', {class: 'grid-table action-log', 'data-testid': 'activity'}, el('thead', {}, el('tr', {}, ['Action By', 'Action / Comment', 'Time'].map(h => el('th', {}, h)))), body), pager));
  }
  function message() {
    const allowed = ctx.can('regalia.application.message'), text = el('textarea', {rows: 10, id: 'message', maxlength: 2000, disabled: !allowed, 'data-testid': 'message'}), error = el('p', {class: 'field-error', role: 'alert'});
    const send = el('button', {type: 'button', class: 'btn btn-default', disabled: !allowed, 'data-action': 'add-message', onclick: async () => {
      error.textContent = ''; if (!text.value.trim()) { error.textContent = 'Write a message first.'; return; }
      send.disabled = true; try { await ctx.write('regalia.application.message', {text: text.value.trim()}); ctx.toast('Message added.'); await again(); } catch (e) { error.textContent = ctx.explain(e); send.disabled = false; } }}, 'Add Message');
    return el('section', {class: 'message'}, el('h3', {}, 'Leave a Message'), el('hr'), el('div', {class: 'message-row'}, el('label', {for: 'message'}, 'Message:'), el('div', {}, text, error,
      allowed ? null : el('p', {class: 'hint'}, 'Your access in this session is read-only.')), send));
  }
  // ---- Current state ------------------------------------------------------------------------------
  function state() {
    const fix = a.status === 'needs_correction', revising = a.status === 'approved' && a.can.submit, title = 'Current Submission State:';
    if (!fix && !revising) return dialog('state immutable', title, el('strong', {class: 'state-name', 'data-testid': 'state', 'data-status': a.status}, a.status_label), el('p', {}, el('strong', {},
      a.status === 'approved' ? 'Version ' + a.submitted_version.number + ' is approved. The form is closed; a new version needs its own review.' : a.status === 'deposited' ? 'Your deposit is final.' : 'Your submission cannot be changed while it is in format review.')));
    const error = el('div', {class: 'field-error', role: 'alert', 'data-testid': 'corrections-error'}), ready = a.can.submit && ctx.can('regalia.application.submit');
    let sure = false;
    const ask = el('p', {hidden: true, 'data-testid': 'corrections-ask'}, 'Version ' + a.manuscript.number + ' goes to format review and cannot be replaced until the review is back. Is it complete?');
    const done = el('button', {type: 'button', class: 'btn btn-default', disabled: !ready, 'data-action': 'corrections-completed', onclick: async () => {
      if (!sure) { sure = true; ask.hidden = false; done.textContent = 'Are you sure?'; return; }
      done.disabled = true;
      try { await ctx.write('regalia.application.submit', {version_id: a.manuscript.version_id}); await ctx.navigate('/submission/corrected'); }
      catch (e) { error.textContent = ctx.explain(e); error.dataset.code = e.code || 'error'; done.disabled = e.code === 'stale_version'; }
    }}, fix ? 'Corrections Completed' : 'Submit for Review');
    return dialog('state ' + (fix ? 'needs-correction' : 'revising'), title, el('strong', {class: 'state-name', 'data-testid': 'state', 'data-status': a.status}, a.status_label),
      el('p', {}, el('strong', {}, fix ? 'The reviewer asked for corrections to version ' + a.submitted_version.number + '. ' : 'Version ' + a.manuscript.number + ' has not been reviewed. '),
        fix ? 'Make the changes, upload the new manuscript and press “Corrections Completed”. The manuscript cannot be replaced while it is in review.' : 'Submit it for its own format review, or deposit version ' + a.submitted_version.number + '.'),
      fix && a.review ? el('ul', {class: 'changes', 'data-testid': 'changes'}, a.review.changes.map(c => el('li', {}, c))) : null,
      el('p', {}, el('button', {type: 'button', class: 'btn-link', 'data-action': 'jump-upload', onclick: () => document.querySelector('#upload-files').scrollIntoView({block: 'start'})}, 'Click here to jump down to replace manuscript')),
      el('div', {class: 'state-action'}, ask, done, ready ? null : el('p', {class: 'hint', 'data-testid': 'corrections-reason'}, a.submit_blocked ? a.submit_blocked.message : 'Your access in this session is read-only.'), error));
  }
}
