// Home (/): what the site is for and the way to the student's submission.
import {el, dayShort} from '../lib.js';

export default async function homePage(ctx) {
  const [s, f] = await ctx.read([['regalia.status.get'], ['regalia.application.get']]);
  ctx.status = s;
  const a = f.application;
  return {title: 'Home', node: el('section', {class: 'page home'},
    el('h1', {}, 'Thesis and Dissertation Submission'),
    el('p', {}, 'Doctoral students submit their dissertation to the ' + s.university.graduate_office + ' here. You fill in the application, upload the manuscript as a PDF and follow the format review. After your defense, you make the final deposit of a version the reviewer approved.'),
    el('p', {}, a ? 'Your submission is ' : 'You have not started a submission yet. ', a ? el('strong', {'data-testid': 'home-status'}, a.status_label) : null, a ? '. ' : null,
      'Deposits for ' + s.term.name + ' close on ' + dayShort(s.deposit.deadline) + '.'),
    el('p', {}, el('a', {href: '/submission/history', 'data-link': true, class: 'btn btn-primary', 'data-action': 'open-history'}, 'Submission History')))};
}
