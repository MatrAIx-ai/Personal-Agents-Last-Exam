// The pages after a submission: /submission/complete and /submission/corrected.
import {el} from '../lib.js';

export default async function donePage(ctx, corrected) {
  const [s, f] = await ctx.read([['regalia.status.get'], ['regalia.application.get']]);
  ctx.status = s;
  const a = f.application, office = s.university.graduate_office;
  if (!a || !a.submitted_at) return ctx.redirect('/submission/history');
  const title = corrected ? 'Submission Corrected' : 'Submission Complete';
  return {title, node: el('section', {class: 'page done-page', 'data-testid': 'done'}, el('h1', {class: 'h3'}, title), el('h2', {class: 'h4'}, 'Instructions:'),
    el('p', {}, corrected ? 'The ' + office + ' has received your corrected manuscript, version ' + a.submitted_version.number + '.' : 'The ' + office + ' has received your submission with version ' + a.submitted_version.number + ' of the manuscript.'),
    el('p', {}, 'Manuscripts are reviewed in the order they arrive. A format review usually takes three to nine working days.'),
    el('p', {}, 'If the reviewer asks for corrections, the submission shows “Needs Correction” and you can upload a new version. An approval covers only the version that was reviewed.'),
    el('p', {}, 'Questions? Write to ' + s.university.office_email + '.'),
    el('p', {}, el('a', {href: '/submission/history', 'data-link': true, 'data-action': 'to-history'}, 'View submission status')))};
}
