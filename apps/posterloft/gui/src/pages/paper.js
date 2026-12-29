// One paper, as one card: where and when it is presented, its title, who wrote it, its abstract.
// A second card holds what the hub adds: presenter and registration, the board rule, the slots it
// had before, and for its authors the way into the author tasks.
import {el, add} from '../dom.js';
import * as T from '../time.js';
import {TYPE, FORMAT, WITHDRAWN_STAR, registration, tag, starButton, zoneSwitch, slotLine, sessionHref} from '../parts.js';
import {posterThumb} from '../thumb.js';
import {ApiError} from '../api.js';

const LONG = 700;

export async function render(ctx, view) {
  const id = ctx.params.get('id') || '';
  let paper;
  try {
    ({paper} = await ctx.read('papers.get', {id}));
  } catch (e) {
    if (!(e instanceof ApiError) || !['not_found', 'invalid_arguments'].includes(e.code)) throw e;
    add(view, el('h1', {}, 'Paper not found'),
      el('p', {role: 'alert', 'data-code': e.code}, e.code === 'not_found' ? e.message : 'This address does not name a paper.'),
      el('p', {}, el('a', {href: ctx.href('/program')}, 'Go to the schedule')));
    return 'Paper not found';
  }
  if (paper.edition_id !== ctx.edition.id) { ctx.go(ctx.href('/paper', {id, edition: paper.edition_id}), {replace: true}); return ''; }
  const {zone} = ctx;
  const withdrawn = paper.status === 'withdrawn';
  const first = paper.presentations.find(p => p.slot)?.slot;
  const hasPoster = paper.presentations.some(p => p.format === 'poster');
  view.classList.add('narrow');

  add(view, el('nav', {class: 'crumbs', 'aria-label': 'Where this paper is'},
    el('a', {href: ctx.href('/program')}, 'Schedule'),
    first ? [' › ', el('a', {href: sessionHref(ctx, first)}, first.session_title)] : null, ' › ', el('span', {'aria-current': 'page'}, `Paper ${paper.number}`)));

  const slots = el('ul', {class: 'paper-slots'}, paper.presentations.map(p => el('li', {'data-presentation-id': p.id},
    tag(FORMAT[p.format] || p.format, p.format), ' ', p.slot ? slotLine(ctx, p.slot) : el('span', {class: 'slot none'}, withdrawn ? 'Withdrawn: no slot' : 'No slot assigned'),
    p.changed_in_revision && p.slot ? el('span', {class: 'moved-note'}, ` · moved in revision ${p.changed_in_revision}`) : null)));
  const presenterIsAuthor = paper.authors.some(a => a.person_id === paper.presenter.person_id);
  const card = el('section', {class: `card paper-card type-${paper.type}`, 'aria-label': 'Paper'},
    el('div', {class: 'paper-head'},
      el('div', {class: 'paper-main'},
        slots,
        el('h1', {}, paper.title),
        el('p', {class: 'authors'}, paper.authors.flatMap((a, i) => [i ? el('span', {class: 'dot', 'aria-hidden': 'true'}, ' ⋅ ') : null, el('span', {class: 'author'}, a.name)])),
        el('p', {class: 'kicker'}, `${TYPE[paper.type] || paper.type} · ${paper.track} · Paper ${paper.number}`)),
      el('div', {class: 'paper-thumb'}, posterThumb(paper))),
    el('div', {class: 'paper-actions'},
      el('span', {class: 'action'}, starButton(ctx, {type: 'paper', id: paper.id, starred: paper.starred, name: `paper ${paper.number}`, text: true, blocked: withdrawn ? WITHDRAWN_STAR : null}),
        withdrawn && !paper.starred && ctx.can('agenda.star') ? el('span', {class: 'why'}, WITHDRAWN_STAR) : null),
      zoneSwitch(ctx)));
  if (withdrawn) add(card, el('div', {class: 'notice warn', 'data-state': 'withdrawn'}, el('p', {}, `This paper was withdrawn in revision ${paper.withdrawn_in_revision} of the program. It is no longer presented.`)));
  if (paper.flags.includes('presenter_not_in_person')) {
    add(card, el('div', {class: 'notice warn', 'data-flag': 'presenter_not_in_person'}, el('p', {}, `The presenter on record, ${paper.presenter.name}, is not registered in person. Someone registered in person has to be named before the presenter cutoff.`)));
  }
  const abstract = el('div', {class: 'abstract'}, el('h2', {}, 'Abstract'));
  if (!paper.abstract) add(abstract, el('p', {class: 'muted'}, 'The hub holds no abstract for this paper.'));
  else if (paper.abstract.length <= LONG) add(abstract, el('p', {}, paper.abstract));
  else {
    const body = el('p', {class: 'clamped', id: 'abstract-text'}, paper.abstract);
    const more = el('button', {type: 'button', class: 'button quiet', 'aria-expanded': 'false', 'aria-controls': 'abstract-text', onclick: () => {
      const open = more.getAttribute('aria-expanded') !== 'true';
      more.setAttribute('aria-expanded', String(open)); body.classList.toggle('clamped', !open); more.textContent = open ? 'Show less' : 'Show more';
    }}, 'Show more');
    add(abstract, body, more);
  }
  add(card, abstract);
  add(view, card);

  const more = el('section', {class: 'card paper-more', 'aria-label': 'Presenter, board and history'});
  add(more, el('div', {class: 'people'}, el('h2', {}, 'Authors and presenter'),
    el('ul', {class: 'people-list'}, paper.authors.map(a => el('li', {'data-person-id': a.person_id},
      el('span', {class: 'person-name'}, a.name), a.person_id === paper.presenter.person_id ? [' ', tag('Presenter', 'presenter')] : null,
      el('span', {class: 'person-detail'}, `${a.affiliation} · ${registration(a.registration)}`)))),
    presenterIsAuthor ? null
      : el('p', {class: 'presenter-line'}, tag('Presenter', 'presenter'), ' ', el('span', {class: 'person-name'}, paper.presenter.name),
        el('span', {class: 'person-detail'}, ` ${paper.presenter.affiliation} · ${registration(paper.presenter.registration)} · not an author`))));

  if (hasPoster && !withdrawn) {
    let rule = null;
    try { rule = (await ctx.read('policy.get', {edition_id: paper.edition_id, topic: 'poster_boards', presentation_type: paper.type})).policy; }
    catch (e) { if (!(e instanceof ApiError) || e.code !== 'no_policy') throw e; }
    if (rule) add(more, el('div', {class: 'board-rule'}, el('h2', {}, 'At the board'), el('p', {}, rule.rule.text),
      el('p', {class: 'muted'}, `${rule.title}, version ${rule.version}, in force since ${T.instant(rule.effective_at, zone)}.`)));
  }

  const earlier = paper.presentations.flatMap(p => p.previous.map(s => ({p, s})));
  if (earlier.length) {
    add(more, el('div', {class: 'earlier'}, el('h2', {}, 'Earlier slots'),
      el('ul', {class: 'paper-slots'}, earlier.map(({p, s}) => el('li', {}, tag(FORMAT[p.format] || p.format, p.format), ' ', slotLine(ctx, s), el('span', {class: 'muted'}, ` · replaced in revision ${s.replaced_in_revision}`))))));
  }

  if (paper.is_author || paper.is_presenter) {
    const role = paper.is_author && paper.is_presenter ? 'You are an author of this paper and its presenter on record.' : paper.is_author ? 'You are an author of this paper.' : 'You are the presenter on record of this paper.';
    const box = el('div', {class: 'author-box'}, el('h2', {}, 'Your part in this paper'), el('p', {}, role),
      el('p', {}, el('a', {class: 'button primary', href: ctx.href('/author', {paper: paper.id})}, 'Files, presenter and slot requests')));
    if (paper.presenter_history?.length) {
      add(box, el('h3', {}, 'Presenter changes'), el('ol', {class: 'history'}, paper.presenter_history.map(h => el('li', {},
        el('span', {class: 'history-when'}, T.instant(h.at, zone)), ' ', `${h.by} changed the presenter from ${h.from} to ${h.to}.`,
        h.note ? el('q', {class: 'history-note'}, h.note) : null))));
    }
    add(more, box);
  }
  add(view, more);
  return `${paper.number}: ${paper.title}`;
}
