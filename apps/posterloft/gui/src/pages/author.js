// Author tasks: for each paper the account wrote or presents, the presenter on record, the file
// checklist with its deadlines, and requests to move a poster to another session.
import {el, add, plural, bytes, formDialog} from '../dom.js';
import * as T from '../time.js';
import {TYPE, FORMAT, FILE_KIND, DEADLINE, MIME, registration, tag, zoneSwitch, zoneNote, paperHref, slotLine, emptyNote} from '../parts.js';
import {posterThumb} from '../thumb.js';
import {ApiError, fileObject} from '../api.js';

const ROLE = {author: 'Author', presenter: 'Presenter', author_and_presenter: 'Author and presenter'};
const REQUEST_STATUS = {pending: 'Waiting for the chairs', approved: 'Approved', declined: 'Declined', withdrawn: 'Withdrawn', superseded: 'Superseded'};
const types = list => list.map(m => MIME[m] || m).join(' or ');

// A button that says why when it cannot be used.
function action(label, {reason = null, onclick, cls = 'button', name}) {
  const button = el('button', {type: 'button', class: cls, 'data-action': name, disabled: Boolean(reason), onclick}, label);
  return reason ? el('span', {class: 'action'}, button, el('span', {class: 'why'}, reason)) : el('span', {class: 'action'}, button);
}
async function rule(ctx, paper, topic) {
  try { return (await ctx.read('policy.get', {edition_id: paper.edition_id, topic, presentation_type: paper.type})).policy; }
  catch (e) { if (e instanceof ApiError && e.code === 'no_policy') return null; throw e; }
}
const ruleNote = (ctx, policy) => (policy ? el('p', {class: 'rule'}, el('span', {class: 'rule-text'}, policy.rule.text),
  el('span', {class: 'muted'}, ` ${policy.title}, version ${policy.version}, in force since ${T.instant(policy.effective_at, ctx.zone)}.`)) : null);

function filesSummary(files) {
  if (!files.required) return 'No file is required';
  if (!files.required_missing) return `${plural(files.required, 'required file')} on file`;
  return `${files.required_missing} of ${plural(files.required, 'required file')} missing`;
}

function presenterSection(ctx, paper, policy) {
  const {edition, account} = ctx;
  const cutoff = edition.deadlines.presenter_change;
  const me = account.attendee, myRegistration = account.editions.find(e => e.edition_id === edition.id)?.registration || null;
  const people = [...paper.authors];
  if (!people.some(a => a.person_id === me.person_id)) people.push({person_id: me.person_id, name: me.name, affiliation: me.affiliation, registration: myRegistration, guest: true});
  const reason = !ctx.can('presenter.set') ? 'The current policy does not allow changing the presenter.'
    : !paper.is_author ? 'Only an author of the paper may name the presenter.'
    : cutoff.passed ? `The presenter cutoff passed on ${T.deadline(cutoff.time, cutoff.local, ctx.zone)}.` : null;
  const version = ctx.version;
  const open = () => formDialog({
    title: `Presenter of paper ${paper.number}`, submitLabel: 'Name this presenter',
    build: fields => {
      const select = el('select', {id: 'presenter-person', required: true}, el('option', {value: ''}, 'Choose a person'),
        people.map(p => el('option', {value: p.person_id, disabled: p.registration !== 'in_person' || p.person_id === paper.presenter.person_id},
          `${p.name}, ${p.affiliation} (${p.person_id === paper.presenter.person_id ? 'presenter now' : registration(p.registration).toLowerCase()}${p.guest ? ', not an author' : ''})`)));
      const note = el('textarea', {id: 'presenter-note', rows: 3, maxlength: 1000});
      add(fields, 
        el('p', {}, `The presenter on record is ${paper.presenter.name}. The person at the board or on the stage has to be the presenter on record and registered in person.`),
        el('label', {class: 'field', for: 'presenter-person'}, el('span', {}, 'New presenter'), select),
        el('label', {class: 'field', for: 'presenter-note'}, el('span', {}, 'Note to the program office (optional)'), note),
        el('p', {class: 'muted'}, `This can be changed until ${T.deadline(cutoff.time, cutoff.local, ctx.zone)}. If you hand the paper to someone else, your own waiting slot-change requests for it are withdrawn.`));
      return () => ({paper_id: paper.id, person_id: select.value, ...(note.value.trim() ? {note: note.value.trim()} : {})});
    },
    submit: async args => {
      if (!args.person_id) throw Object.assign(Error('Choose the person who will present.'), {code: 'missing_person'});
      const name = people.find(p => p.person_id === args.person_id).name;
      await ctx.submit('presenter.set', args, version);
      await ctx.after(`${name} is now the presenter of paper ${paper.number}.`);
    },
  });
  return el('section', {class: 'block presenter', 'data-section': 'presenter'}, el('h2', {}, 'Presenter'),
    el('p', {class: 'presenter-line'}, el('span', {class: 'person-name'}, paper.presenter.name),
      el('span', {class: 'person-detail'}, ` ${paper.presenter.affiliation} · ${registration(paper.presenter.registration)}`)),
    paper.flags.includes('presenter_not_in_person') ? el('div', {class: 'notice warn', 'data-flag': 'presenter_not_in_person'}, el('p', {}, 'The presenter on record is not registered in person. Name someone who is, before the cutoff.')) : null,
    el('p', {}, action('Change the presenter', {reason, onclick: open, name: 'presenter'})),
    ruleNote(ctx, policy),
    paper.presenter_history?.length ? [el('h3', {}, 'Changes so far'), el('ol', {class: 'history'}, paper.presenter_history.map(h => el('li', {},
      el('span', {class: 'history-when'}, T.instant(h.at, ctx.zone)), ' ', `${h.by} changed the presenter from ${h.from} to ${h.to}.`, h.note ? el('q', {class: 'history-note'}, h.note) : null)))] : null);
}

function filesSection(ctx, paper, checklist, policy) {
  const {zone} = ctx, version = ctx.version;
  const upload = slot => formDialog({
    title: `${slot.file ? 'Replace' : 'Upload'} the ${FILE_KIND[slot.kind].toLowerCase()} of paper ${paper.number}`, submitLabel: slot.file ? 'Replace the file' : 'Upload the file',
    build: fields => {
      const input = el('input', {type: 'file', id: 'upload-file', required: true, accept: slot.allowed_mime_types.join(',')});
      add(fields, 
        el('label', {class: 'field', for: 'upload-file'}, el('span', {}, 'File'), input),
        el('p', {class: 'muted'}, `Accepted: ${types(slot.allowed_mime_types)}, up to ${bytes(checklist.max_file_bytes)}. Deadline: ${T.deadline(slot.deadline, slot.deadline_local, zone)} (${zoneNote(ctx, slot.deadline_local)}).`),
        slot.file ? el('p', {class: 'muted'}, `This replaces ${slot.file.filename} (version ${slot.file.version}). The earlier version stays in the history.`) : null,
        el('p', {class: 'muted'}, 'The hub checks the file and keeps its name, type, size and SHA-256. It does not keep the content.'));
      return () => input.files[0] || null;
    },
    submit: async file => {
      if (!file) throw Object.assign(Error('Choose a file first.'), {code: 'missing_file'});
      if (file.size > checklist.max_file_bytes) throw Object.assign(Error(`This file is ${bytes(file.size)}. The largest file this edition accepts is ${bytes(checklist.max_file_bytes)}.`), {code: 'file_too_large'});
      const object = await fileObject(file);
      if (!slot.allowed_mime_types.includes(object.mime_type)) throw Object.assign(Error(`This slot accepts ${types(slot.allowed_mime_types)}. The file chosen is ${object.mime_type}.`), {code: 'wrong_type'});
      const out = await ctx.submit('deliverables.upload', {paper_id: paper.id, kind: slot.kind, file: object}, version);
      await ctx.after(`${out.replaced ? 'Replaced' : 'Uploaded'} the ${FILE_KIND[slot.kind].toLowerCase()} of paper ${paper.number}: ${file.name}, version ${out.file_version}.`);
    },
  });
  const withdraw = slot => formDialog({
    title: `Withdraw the ${FILE_KIND[slot.kind].toLowerCase()} of paper ${paper.number}?`, submitLabel: 'Withdraw the file', danger: true,
    build: fields => { add(fields, el('p', {}, `${slot.file.filename} is taken off file and the slot becomes missing${slot.requirement === 'required' ? ', which leaves a required file missing' : ''}. The withdrawal stays in the history.`)); },
    submit: async () => {
      await ctx.submit('deliverables.withdraw', {paper_id: paper.id, kind: slot.kind}, version);
      await ctx.after(`Withdrew the ${FILE_KIND[slot.kind].toLowerCase()} of paper ${paper.number}.`);
    },
  });
  const row = slot => {
    const closed = slot.requirement === 'not_accepted';
    const lockedReason = slot.locked ? 'The deadline has passed.' : null;
    const requirement = slot.requirement === 'required' ? tag('Required', 'required') : slot.requirement === 'optional' ? tag('Optional', 'optional') : tag('Not accepted', 'closed');
    const onFile = slot.file
      ? el('div', {class: 'on-file'}, el('span', {class: 'file-name'}, slot.file.filename),
        el('span', {class: 'pres-meta'}, `${MIME[slot.file.mime_type] || slot.file.mime_type} · ${bytes(slot.file.size_bytes)} · version ${slot.file.version} · uploaded ${T.instant(slot.file.uploaded_at, zone)}`),
        el('span', {class: 'pres-meta digest'}, 'SHA-256 ', el('code', {title: slot.file.sha256}, `${slot.file.sha256.slice(0, 12)}…${slot.file.sha256.slice(-6)}`)))
      : el('span', {class: slot.requirement === 'required' ? 'missing' : 'muted'}, closed ? 'Not part of this paper’s checklist' : slot.requirement === 'required' ? 'Missing' : 'Nothing on file');
    const earlier = slot.history.filter(h => !slot.file || h.n !== slot.file.version);
    return el('tr', {'data-kind': slot.kind, 'data-status': slot.status, class: closed ? 'is-closed' : null},
      el('th', {scope: 'row'}, FILE_KIND[slot.kind]),
      el('td', {}, requirement, closed ? null : el('span', {class: 'pres-meta'}, types(slot.allowed_mime_types))),
      el('td', {}, closed ? '' : [T.deadline(slot.deadline, slot.deadline_local, zone), slot.locked ? [' ', tag('Closed', 'closed')] : null]),
      el('td', {}, onFile, earlier.length ? el('details', {class: 'versions'}, el('summary', {}, plural(earlier.length, 'earlier version')),
        el('ul', {}, earlier.map(h => el('li', {}, `Version ${h.n}: ${h.filename}, ${bytes(h.size_bytes)}, uploaded ${T.instant(h.uploaded_at, zone)}${h.withdrawn_at ? `, withdrawn ${T.instant(h.withdrawn_at, zone)}` : ''}`)))) : null),
      el('td', {class: 'actions'}, closed ? null : [
        action(slot.file ? 'Replace' : 'Upload', {reason: !ctx.can('deliverables.upload') ? 'The current policy does not allow uploads.' : lockedReason, onclick: () => upload(slot), name: 'upload'}),
        slot.file ? action('Withdraw', {reason: !ctx.can('deliverables.withdraw') ? 'The current policy does not allow withdrawing files.' : lockedReason, onclick: () => withdraw(slot), name: 'withdraw', cls: 'button quiet'}) : null]));
  };
  return el('section', {class: 'block files', 'data-section': 'files'}, el('h2', {}, 'Files'),
    el('table', {class: 'checklist'},
      el('caption', {}, `Checklist for a ${(TYPE[paper.type] || paper.type).toLowerCase()} paper, rule version ${checklist.rule_version}. Deadlines are in ${zoneNote(ctx, checklist.slots[0]?.deadline_local)}.`),
      el('thead', {}, el('tr', {}, ['File', 'Requirement', 'Deadline', 'On file', ''].map(h => el('th', {scope: 'col'}, h)))),
      el('tbody', {}, checklist.slots.map(row))),
    ruleNote(ctx, policy));
}

function slotSection(ctx, paper, sessions, requests) {
  const {edition, zone} = ctx, cutoff = edition.deadlines.slot_change, version = ctx.version;
  const posters = paper.presentations.filter(p => p.format === 'poster' && p.slot);
  if (!posters.length) return null;
  const open = presentation => {
    const here = sessions.find(s => s.id === presentation.slot.session_id);
    const targets = sessions.filter(s => s.kind === here?.kind && s.id !== presentation.slot.session_id && s.status === 'upcoming');
    const offset = zone.mode === 'utc' ? 'Z' : T.offsetOf(presentation.slot.start_local);
    return formDialog({
      title: `Ask to move the poster of paper ${paper.number}`, submitLabel: 'Send the request',
      build: fields => {
        const target = el('select', {id: 'request-target', required: true}, el('option', {value: ''}, 'Choose a session'),
          targets.map(s => el('option', {value: s.id}, `${s.title}: ${T.slotWhen(s, zone)}, ${s.room}`)));
        const clash = el('input', {type: 'radio', name: 'reason', value: 'presenter_clash', id: 'reason-clash', checked: true});
        const travel = el('input', {type: 'radio', name: 'reason', value: 'travel', id: 'reason-travel'});
        const direction = el('select', {id: 'travel-direction'}, el('option', {value: 'arrival'}, 'I arrive at'), el('option', {value: 'departure'}, 'I leave at'));
        const date = el('input', {type: 'date', id: 'travel-date', value: T.dayKey(T.pick(presentation.slot, 'start', zone))});
        const time = el('input', {type: 'time', id: 'travel-time', value: '12:00'});
        const travelFields = el('fieldset', {class: 'travel', hidden: true}, el('legend', {}, `Travel time, in ${zone.mode === 'utc' ? 'UTC' : `conference time (UTC${offset})`}`),
          el('label', {class: 'field', for: 'travel-direction'}, el('span', {}, 'Direction'), direction),
          el('label', {class: 'field', for: 'travel-date'}, el('span', {}, 'Date'), date),
          el('label', {class: 'field', for: 'travel-time'}, el('span', {}, 'Time'), time));
        const sync = () => { travelFields.hidden = !travel.checked; };
        clash.addEventListener('change', sync); travel.addEventListener('change', sync);
        add(fields, 
          el('p', {}, 'Now: ', slotLine(ctx, presentation.slot, {link: false}), '.'),
          targets.length ? null : el('p', {class: 'notice warn'}, 'No other upcoming session of this kind is in the program.'),
          el('label', {class: 'field', for: 'request-target'}, el('span', {}, 'Move to'), target),
          el('fieldset', {}, el('legend', {}, 'Reason'),
            el('label', {class: 'check', for: 'reason-clash'}, clash, ' The presenter has another presentation at the same time'),
            el('label', {class: 'check', for: 'reason-travel'}, travel, ' Travel: the presenter arrives after or leaves before this session')),
          travelFields,
          el('p', {class: 'muted'}, `The chairs decide at their next review. Requests close on ${T.deadline(cutoff.time, cutoff.local, zone)}.`));
        return () => ({presentation_id: presentation.id, target_session_id: target.value, reason: travel.checked ? 'travel' : 'presenter_clash',
          ...(travel.checked ? {travel: {direction: direction.value, time: date.value && time.value ? `${date.value}T${time.value}:00${offset}` : ''}} : {})});
      },
      submit: async args => {
        if (!args.target_session_id) throw Object.assign(Error('Choose the session to move to.'), {code: 'missing_target'});
        if (args.travel && !args.travel.time) throw Object.assign(Error('Give the date and time of the arrival or departure.'), {code: 'missing_travel_time'});
        await ctx.submit('requests.create', args, version);
        await ctx.after(`Sent the request to move the poster of paper ${paper.number}. The chairs decide at their next review.`);
      },
    });
  };
  return el('section', {class: 'block slot-change', 'data-section': 'slot-change'}, el('h2', {}, 'Poster slot'),
    el('ul', {class: 'paper-slots'}, posters.map(p => {
      const waiting = requests.some(r => r.presentation_id === p.id && r.status === 'pending');
      const reason = !ctx.can('requests.create') ? 'The current policy does not allow slot-change requests.'
        : !paper.is_presenter ? 'Only the presenter on record may ask for another slot.'
        : cutoff.passed ? `Requests closed on ${T.deadline(cutoff.time, cutoff.local, zone)}.`
        : waiting ? 'A request for this poster is already waiting for the chairs.' : null;
      return el('li', {'data-presentation-id': p.id}, slotLine(ctx, p.slot), ' ', action('Ask to move this poster', {reason, onclick: () => open(p), name: 'request'}));
    })),
    el('p', {class: 'muted'}, 'A poster moves only to a session of the same kind with a free board. A talk moves only when the program is revised.'));
}

function requestsSection(ctx, requests, papers) {
  const {zone} = ctx, version = ctx.version;
  const withdraw = r => formDialog({
    title: `Withdraw the request for paper ${r.number}?`, submitLabel: 'Withdraw the request', danger: true,
    build: fields => { add(fields, el('p', {}, `The chairs will no longer consider moving this poster to ${r.target.session_title}.`)); },
    submit: async () => { await ctx.submit('requests.withdraw', {id: r.id}, version); await ctx.after(`Withdrew the slot-change request for paper ${r.number}.`); },
  });
  const paperOf = r => papers.find(p => p.presentations.some(x => x.id === r.presentation_id));
  const why = r => (r.reason === 'travel' && r.travel ? `Travel: ${r.travel.direction === 'arrival' ? 'arriving' : 'leaving'} ${T.instant(r.travel.time, zone)}` : 'The presenter has another presentation at the same time');
  return el('section', {class: 'block requests', 'data-section': 'requests'}, el('h2', {}, 'Slot-change requests'),
    requests.length ? el('table', {class: 'requests-table'},
      el('thead', {}, el('tr', {}, ['Paper', 'Sent', 'Reason', 'From', 'To', 'Status', ''].map(h => el('th', {scope: 'col'}, h)))),
      el('tbody', {}, requests.map(r => el('tr', {'data-request-id': r.id, 'data-status': r.status},
        el('th', {scope: 'row'}, paperOf(r) ? el('a', {href: ctx.here({paper: paperOf(r).id}), title: r.title}, r.number) : r.number),
        el('td', {}, T.instant(r.filed_at, zone)),
        el('td', {}, why(r)),
        el('td', {}, r.current ? `${r.current.session_title}${r.current.board ? ', board ' + r.current.board : ''}` : ''),
        el('td', {}, `${r.target.session_title}, ${T.slotWhen(r.target, zone)}`),
        el('td', {}, tag(REQUEST_STATUS[r.status] || r.status, 'request-' + r.status), r.decline_reason ? el('span', {class: 'pres-meta'}, r.decline_reason) : null,
          r.decided_at ? el('span', {class: 'pres-meta'}, `Decided ${T.instant(r.decided_at, zone)}`) : null),
        el('td', {class: 'actions'}, r.status === 'pending' ? action('Withdraw', {reason: ctx.can('requests.withdraw') ? null : 'The current policy does not allow withdrawing requests.', onclick: () => withdraw(r), name: 'withdraw-request', cls: 'button quiet'}) : null)))))
      : el('p', {class: 'muted'}, 'You have sent no slot-change request for this edition.'));
}

export async function render(ctx, view) {
  const {edition, zone, params} = ctx;
  const title = `Author tasks, ${edition.name}`;
  const [mine, listed] = await Promise.all([ctx.read('author.papers', {edition_id: edition.id}), ctx.read('requests.list', {edition_id: edition.id})]);
  const papers = mine.papers, requests = listed.requests;
  add(view, el('h1', {}, 'Author tasks'), el('p', {class: 'lede'}, `${edition.name} · ${plural(papers.length, 'paper')} you wrote or present`));
  add(view, el('div', {class: 'controls'}, zoneSwitch(ctx)));

  const cutoffs = el('section', {class: 'side-box cutoffs'}, el('h2', {}, 'Cutoffs'),
    el('ul', {class: 'cutoff-list'}, Object.keys(DEADLINE).filter(k => edition.deadlines[k]).map(k => el('li', {'data-cutoff': k, class: edition.deadlines[k].passed ? 'is-passed' : null},
      el('span', {class: 'cutoff-what'}, DEADLINE[k]), el('span', {class: 'cutoff-when'}, T.deadline(edition.deadlines[k].time, edition.deadlines[k].local, zone)),
      edition.deadlines[k].passed ? tag('Closed', 'closed') : tag('Open', 'open')))),
    el('p', {class: 'muted'}, `In ${zoneNote(ctx, edition.deadlines.presenter_change.local)}. Largest file: ${bytes(edition.max_file_bytes)}.`));

  if (!papers.length) {
    add(view, el('div', {class: 'columns'}, el('div', {class: 'primary'}, emptyNote('No paper of yours at this edition', 'Papers appear here when you are an author or the presenter on record.')), el('aside', {class: 'side'}, cutoffs)));
    return title;
  }
  const selectedId = papers.some(p => p.id === params.get('paper')) ? params.get('paper') : papers[0].id;
  const summary = papers.find(p => p.id === selectedId);
  const [{paper}, checklist, program, filesRule, presenterRule] = await Promise.all([
    ctx.read('papers.get', {id: selectedId}), ctx.read('deliverables.list', {paper_id: selectedId}), ctx.read('program.search', {edition_id: edition.id, limit: 1}),
    rule(ctx, summary, 'files'), rule(ctx, summary, 'presenters')]);

  const nav = el('nav', {class: 'paper-nav', 'aria-label': 'Your papers'}, el('ul', {}, papers.map(p => el('li', {},
    el('a', {href: ctx.here({paper: p.id}), class: 'paper-pick', 'aria-current': p.id === selectedId ? 'true' : null, 'data-paper-id': p.id},
      el('span', {class: 'pick-top'}, `Paper ${p.number}`, ' ', tag(ROLE[p.role] || p.role, p.role)),
      el('span', {class: 'pick-title'}, p.title),
      el('span', {class: 'pick-files' + (p.files.required_missing ? ' is-missing' : '')}, filesSummary(p.files),
        p.files.next_deadline ? ` · next deadline ${T.instantDay(p.files.next_deadline, zone)}` : ''),
      p.flags.includes('presenter_not_in_person') ? el('span', {class: 'pick-flag'}, 'Presenter not registered in person') : null)))));

  const detail = el('div', {class: 'paper-detail', 'data-paper-id': paper.id},
    el('header', {class: 'detail-head'},
      el('div', {class: 'detail-thumb'}, posterThumb(paper)),
      el('div', {},
        el('p', {class: 'kicker'}, tag(TYPE[paper.type] || paper.type, paper.type), ' ', paper.track, ' · ', `Paper ${paper.number}`, ' · ', ROLE[summary.role] || summary.role),
        el('h2', {class: 'detail-title'}, el('a', {href: paperHref(ctx, paper.id)}, paper.title)),
        el('ul', {class: 'paper-slots'}, paper.presentations.map(p => el('li', {}, tag(FORMAT[p.format] || p.format, p.format), ' ', p.slot ? slotLine(ctx, p.slot) : el('span', {class: 'slot none'}, 'No slot')))))),
    paper.status === 'withdrawn' ? el('div', {class: 'notice warn'}, el('p', {}, `This paper was withdrawn in revision ${paper.withdrawn_in_revision}.`)) : null,
    presenterSection(ctx, paper, presenterRule),
    filesSection(ctx, paper, checklist, filesRule),
    slotSection(ctx, paper, program.sessions, requests));

  add(view, el('div', {class: 'columns author-columns'},
    el('div', {class: 'primary'}, el('div', {class: 'author-layout'}, nav, detail), requestsSection(ctx, requests, papers)),
    el('aside', {class: 'side', 'aria-label': 'Cutoffs'}, cutoffs)));
  return title;
}
