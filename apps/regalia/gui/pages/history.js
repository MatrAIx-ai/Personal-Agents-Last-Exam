// Submission history (/submission/history) and the start of a new submission (/submission/new).
import {el, crumbs, accepting, dayShort} from '../lib.js';

export async function historyPage(ctx) {
  const [s, f] = await ctx.read([['regalia.status.get'], ['regalia.application.get']]);
  ctx.status = s;
  const a = f.application, manuscript = a && (a.submitted_version || a.manuscript);
  const version = manuscript && s.versions.find(v => v.version_id === manuscript.version_id);
  const action = !a ? null : a.status === 'in_progress' ? ['Continue', '/submission/step/1'] : a.status === 'needs_correction' ? ['Edit', '/submission/view'] : ['View', '/submission/view'];
  const head = ['Organization', 'Status', 'Document Title', 'Manuscript File Name', 'Date Submitted', 'Assigned To', 'Actions'];
  return {title: 'Submission History', node: el('section', {class: 'page'}, crumbs(['Home', '/'], ['Submissions']),
    el('div', {class: 'page-head'}, el('h1', {class: 'h3'}, 'Submission History')), accepting(s),
    el('div', {class: 'history-table'},
      el('table', {class: 'grid-table etd-table', 'data-testid': 'history'}, el('thead', {}, el('tr', {}, head.map(h => el('th', {}, h)))),
        el('tbody', {}, a ? el('tr', {'data-submission': a.id},
          el('td', {}, s.university.graduate_office), el('td', {'data-testid': 'history-status', 'data-status': a.status}, a.status_label), el('td', {}, a.information.title || 'No Title'),
          el('td', {}, version ? version.filename : 'No Primary Document'), el('td', {}, a.submitted_at ? dayShort(a.submitted_at) : 'Not Submitted'), el('td', {}, a.submitted_at ? 'Format Review' : 'Not Assigned'),
          el('td', {}, el('a', {href: action[1], 'data-link': true, class: 'btn btn-primary btn-sm', 'data-action': 'open-submission'}, action[0]))) : null)),
      a ? null : el('a', {href: '/submission/new', 'data-link': true, class: 'btn btn-primary', 'data-action': 'new-submission'}, 'New Submission')))};
}

export async function newPage(ctx) {
  const [s, f] = await ctx.read([['regalia.status.get'], ['regalia.application.get']]);
  ctx.status = s;
  const office = s.university.graduate_office, a = f.application, allowed = ctx.can('regalia.application.update');
  const error = el('p', {class: 'field-error', role: 'alert', hidden: true});
  const start = el('button', {type: 'button', class: 'btn btn-primary', disabled: !allowed, 'data-action': 'start-submission', onclick: async () => {
    start.disabled = true;
    try { await ctx.write('regalia.application.update', {}); await ctx.navigate('/submission/step/1'); } catch (e) { error.textContent = ctx.explain(e); error.hidden = false; start.disabled = false; }
  }}, 'Start ' + office + ' Submission');
  return {title: 'New Submission', node: el('section', {class: 'page new-page'}, el('h1', {class: 'h3'}, 'Choose Your Organization'),
    el('div', {class: 'org-box'}, el('span', {class: 'org-name'}, office)),
    a ? el('a', {href: a.status === 'in_progress' ? '/submission/step/1' : '/submission/view', 'data-link': true, class: 'btn btn-primary', 'data-action': 'continue-submission'}, 'Continue ' + office + ' Submission') : start,
    a || allowed ? null : el('p', {class: 'hint blocked'}, 'Your access in this session is read-only.'), error)};
}
