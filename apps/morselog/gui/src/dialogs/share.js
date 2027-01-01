// The dialogs of the Sharing page: invite a professional or change a share, end a share, decide on a proposed target,
// and write a recipe as text for a friend. Also the words a share is described with.
import {h, icon} from '../dom.js';
import {read} from '../bridge.js';
import {modal, writer, toast, field, select} from '../dialog.js';
import {addDays, dateDay, grouped, isDate} from '../format.js';

export const SCOPES = [
  ['diary', 'Food diary', 'Each food with its amount, and the nutrient totals of the day.'],
  ['targets', 'Nutrient targets', 'The limits in effect each day. The reasons you wrote stay with you.'],
  ['biometrics', 'Biometrics', 'Only the measurements you pick below.'],
  ['exercise', 'Exercise', 'Activities and minutes.'],
  ['notes', 'Day notes', 'Your notes, word for word.']
];
export const ROLES = [['dietitian', 'Dietitian'], ['clinician', 'Clinician'], ['coach', 'Coach']];
export const roleName = id => ROLES.find(r => r[0] === id)?.[1] || id;
export const STATUS = {invited: ['Invited', 'badge-info'], active: ['Active', 'badge-ok'], declined: ['Declined', 'badge-muted'], revoked: ['Ended', 'badge-muted'], expired: ['Expired', 'badge-muted']};
export const isOpen = share => share.status === 'invited' || share.status === 'active';
export const listed = words => words.length < 2 ? words.join('') : words.slice(0, -1).join(', ') + ' and ' + words[words.length - 1];

// "Food diary", "Biometrics: Blood Pressure" ... one label for each part of a share.
export function scopeLabels(terms, kinds) {
  const name = id => kinds.find(k => k.id === id)?.name || 'another measure';
  return SCOPES.filter(([id]) => terms.scopes.includes(id)).map(([id, label]) => id !== 'biometrics' ? label
    : terms.biometric_kinds === null ? 'All biometrics' : 'Biometrics: ' + terms.biometric_kinds.map(name).join(', '));
}
export const daysText = t => 'Diary days from ' + dateDay(t.from) + (t.to ? ' to ' + dateDay(t.to) : ' on');
export const accessText = share => share.status === 'revoked' || share.status === 'declined' ? null
  : (share.status === 'expired' ? 'Access ended after ' : 'Last day of access: ') + dateDay(share.expires_on);
const sharesWeight = t => t.scopes.includes('biometrics') && (t.biometric_kinds === null || t.biometric_kinds.includes('weight'));

const avatar = name => h('span', {class: 'avatar', 'aria-hidden': 'true'}, name.split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0].toUpperCase()).join(''));
export {avatar};
// The App's own message says best what is wrong with a share, a date or a proposal.
const ownWords = e => (['grant_exists', 'invalid_date_range', 'invalid_arguments', 'invalid_range', 'invalid_state'].includes(e.code) && !/inputSchema/.test(e.message) ? e.message : null);

// ---- invite or change ----
// list: morselog.shares.list. share: the share to change, or null for a new invitation.
export function openShare({list, share = null, refresh}) {
  const m = modal({title: share ? 'Change What You Share' : 'Invite a Professional', cls: 'modal-share', subtitle: share ? share.person.name + ', ' + roleName(share.role).toLowerCase() : undefined});
  let data = list;
  const conflictNote = h('p', {class: 'form-note', hidden: true});

  // Who: everyone in the directory without an open share.
  const role = select(ROLES, share ? share.role : 'dietitian', {'aria-label': 'Role'});
  const find = h('input', {type: 'text', class: 'text-input', placeholder: 'Search by name', 'aria-label': 'Search people'});
  const people = h('div', {class: 'share-people', role: 'radiogroup', 'aria-label': 'Person'}), taken = h('p', {class: 'form-note'});
  let person = null;
  function drawPeople() {
    const open = new Map(data.shares.filter(isOpen).map(s => [s.person.person_id, s.person.name])), words = find.value.toLowerCase().split(/\s+/).filter(Boolean);
    const free = data.people.filter(p => !open.has(p.person_id)), shown = free.filter(p => words.every(w => p.name.toLowerCase().includes(w)));
    if (!free.some(p => p.person_id === person)) person = null;
    people.replaceChildren(...(shown.length ? shown.map(p => h('label', {class: 'share-person'},
      h('input', {type: 'radio', name: 'share-person', value: p.person_id, checked: p.person_id === person, onchange: () => { person = p.person_id; sync(); }}), avatar(p.name), h('span', {}, p.name)))
      : [h('p', {class: 'list-empty'}, free.length ? 'Nobody in the directory matches that name.' : 'Everyone in the directory already has a share.')]));
    taken.textContent = open.size ? 'Already sharing with ' + listed([...open.values()]) + '. Change that share to alter it.' : '';
    taken.hidden = !open.size;
  }
  find.addEventListener('input', drawPeople);

  // What: the five parts, and which biometrics.
  const chosen = new Set(share ? share.scopes : ['diary']), kinds = new Set((share && share.biometric_kinds) || []);
  let every = !!share && share.scopes.includes('biometrics') && share.biometric_kinds === null;
  const kindFind = h('input', {type: 'text', class: 'text-input', placeholder: 'Search measurements', 'aria-label': 'Search measurements'});
  const kindList = h('div', {class: 'share-kinds', role: 'group', 'aria-label': 'Measurements to share'});
  const everyBox = h('input', {type: 'checkbox', checked: every, onchange: ev => { every = ev.target.checked; sync(); }});
  function drawKinds() {
    const words = kindFind.value.toLowerCase().split(/\s+/).filter(Boolean), first = new Set(kinds);
    const shown = data.biometric_kinds.filter(k => words.every(w => k.name.toLowerCase().includes(w))).sort((a, b) => first.has(b.id) - first.has(a.id));
    kindList.replaceChildren(...(shown.length ? shown.map(k => h('label', {class: 'share-check'}, h('input', {type: 'checkbox', value: k.id, checked: kinds.has(k.id),
      onchange: ev => { if (ev.target.checked) kinds.add(k.id); else kinds.delete(k.id); sync(); }}), h('span', {}, k.name))) : [h('p', {class: 'list-empty'}, 'No measurement matches.')]));
  }
  kindFind.addEventListener('input', drawKinds);
  const picker = h('div', {class: 'share-kind-box'}, h('label', {class: 'share-check'}, everyBox, h('span', {}, 'Every measurement, including kinds you add later')),
    h('div', {class: 'share-kind-pick'}, kindFind, kindList));
  const scopeRows = SCOPES.map(([id, label, about]) => h('div', {class: 'share-scope', dataset: {scope: id}},
    h('label', {class: 'share-check'}, h('input', {type: 'checkbox', value: id, checked: chosen.has(id), onchange: ev => { if (ev.target.checked) chosen.add(id); else chosen.delete(id); sync(); }}),
      h('span', {class: 'share-scope-text'}, h('strong', {}, label), h('span', {class: 'muted'}, about))), id === 'biometrics' ? picker : null));

  // When.
  const day = (value, label, more = {}) => h('input', {type: 'date', value: value || '', 'aria-label': label, oninput: () => sync(), ...more});
  const from = day(share ? share.from : addDays(data.today, -29), 'First diary day'), to = day(share ? share.to : '', 'Last diary day');
  const until = day(share ? share.expires_on : addDays(data.today, 90), 'Last day of access', {min: data.today});

  const summary = h('p', {class: 'share-summary', 'aria-live': 'polite'});
  const terms = () => ({scopes: SCOPES.map(s => s[0]).filter(id => chosen.has(id)), ...(chosen.has('biometrics') ? {biometric_kinds: every ? null : [...kinds]} : {}),
    from: from.value, to: to.value || null, expires_on: until.value});
  function sync() {
    m.clearError();
    picker.hidden = !chosen.has('biometrics');
    picker.querySelector('.share-kind-pick').hidden = every;
    const t = terms(), who = share ? share.person.name : data.people.find(p => p.person_id === person)?.name;
    if (!who || !t.scopes.length || (t.biometric_kinds && !t.biometric_kinds.length) || !isDate(t.from) || !isDate(t.expires_on)) {
      summary.textContent = !who ? 'Choose who to invite.' : !t.scopes.length ? 'Choose at least one part to share.' : t.biometric_kinds && !t.biometric_kinds.length ? 'Choose which biometrics to share.' : 'Choose the dates.';
      return;
    }
    const parts = scopeLabels({...t, biometric_kinds: t.biometric_kinds ?? null}, data.biometric_kinds);
    summary.replaceChildren(h('strong', {}, who + ' can read: '), parts.join('; ') + '. ' + daysText(t) + ', until ' + dateDay(t.expires_on) + '.',
      !sharesWeight(t) && (chosen.has('exercise') || chosen.has('targets')) ? ' Your weight stays private, so ' + listed([...(chosen.has('exercise') ? ['burned energy'] : []),
        ...(chosen.has('targets') ? ['the default protein target'] : [])]) + ', which would give it away, ' + (chosen.has('exercise') && chosen.has('targets') ? 'are' : 'is') + ' left out.' : '');
  }

  const w = writer(m, {explain: ownWords, reload: async () => {
    const res = await refresh();
    if (!res || !res.list) return;
    data = res.list;
    drawPeople(); drawKinds(); sync();
    const now = share && data.shares.find(s => s.id === share.id);
    if (now) {
      conflictNote.hidden = false;
      conflictNote.textContent = isOpen(now) ? 'Saved now: ' + scopeLabels(now, data.biometric_kinds).join('; ') + '. ' + daysText(now) + ', until ' + dateDay(now.expires_on) + '. Your choices are kept below.'
        : 'This share is now ' + STATUS[now.status][0].toLowerCase() + ' and can no longer change.';
    }
  }});
  function save() {
    const t = terms(), stop = !share && !person ? 'Choose who to invite.' : !t.scopes.length ? 'Choose at least one part to share.'
      : t.biometric_kinds && !t.biometric_kinds.length ? 'Choose at least one measurement, or every measurement.' : ![t.from, t.expires_on, t.to || t.from].every(isDate) ? 'Enter the first diary day and the last day of access.' : null;
    if (stop) { m.error(Object.assign(new Error(stop), {code: 'invalid_arguments'}), undefined, stop); return; }
    const who = share ? share.person.name : data.people.find(p => p.person_id === person).name;
    w.submit(share ? 'shares.update_scope' : 'shares.invite', share ? {grant_id: share.id, ...t} : {person_id: person, role: role.value, ...t}, async () => {
      m.close(); toast(share ? 'Share changed. A Mail notice to ' + who + ' was written.' : 'Invited ' + who + '. A Mail notice was written.'); await refresh();
    });
  }
  m.body.append(conflictNote,
    share ? null : h('fieldset', {class: 'share-set'}, h('legend', {}, 'Who'), h('div', {class: 'share-who'}, field('Find a person', find), field('They are my', role)), people, taken),
    h('fieldset', {class: 'share-set'}, h('legend', {}, 'What they can read'), scopeRows),
    h('fieldset', {class: 'share-set'}, h('legend', {}, 'Which days, and for how long'), h('div', {class: 'share-dates'}, field('First diary day', from),
      field('Last diary day', to, {hint: 'Empty: new days are added as you log them'}), field('Last day of access', until))),
    summary);
  m.foot.append(h('button', {type: 'button', class: 'btn btn-ghost', onclick: () => m.leave()}, 'CANCEL'),
    h('button', {type: 'button', class: 'btn btn-primary', onclick: save}, share ? 'SAVE CHANGES' : 'SEND INVITATION'));
  drawPeople(); drawKinds(); sync();
  (share ? m.body.querySelector('.share-scope input') : find).focus();
  return m;
}

// ---- end ----
export function openEndShare({share, refresh}) {
  const invited = share.status === 'invited', who = share.person.name;
  const m = modal({title: invited ? 'Withdraw the Invitation?' : 'End This Share?', cls: 'modal-confirm'});
  m.body.append(h('p', {class: 'confirm-text'}, invited ? who + ' will not be able to accept it any more.' : who + ' will lose access at once and will not be able to open anything you shared.'),
    h('p', {class: 'confirm-text'}, 'A Mail notice tells them. To share again later, send a new invitation.'));
  const w = writer(m, {explain: ownWords, reload: refresh});
  m.foot.append(h('button', {type: 'button', class: 'btn btn-ghost', onclick: () => m.close()}, 'CANCEL'),
    h('button', {type: 'button', class: 'btn btn-danger', onclick: () => w.submit('shares.revoke', {grant_id: share.id}, async () => {
      m.close(); toast(invited ? 'Invitation withdrawn' : 'Access ended for ' + who); await refresh();
    })}, invited ? 'WITHDRAW' : 'END ACCESS'));
  return m;
}

// ---- proposals ----
export const limitText = (p, unit) => listed([p.minimum === null ? null : 'at least ' + grouped(p.minimum, 1) + ' ' + unit, p.maximum === null ? null : 'at most ' + grouped(p.maximum, 1) + ' ' + unit].filter(Boolean)) || 'not set';
export function openDecision({proposal: p, accept, refresh}) {
  const m = modal({title: accept ? 'Accept This Target?' : 'Decline This Target?', cls: 'modal-small', subtitle: p.nutrient_name + ', proposed by ' + p.person.name});
  const note = h('textarea', {rows: '3', maxlength: '500', placeholder: 'Optional'});
  m.body.append(h('dl', {class: 'share-compare'}, h('div', {}, h('dt', {}, 'Now'), h('dd', {}, p.current ? limitText(p.current, p.unit) : 'not set')),
    h('div', {}, h('dt', {}, 'Proposed'), h('dd', {}, limitText(p, p.unit))), h('div', {}, h('dt', {}, accept ? 'Starts' : 'Would start'), h('dd', {}, dateDay(p.starts_on)))),
    h('p', {class: 'confirm-text'}, accept ? 'It becomes a limit set by a professional: loosening it later asks for a reason. Earlier days keep the targets they had.' : 'Your targets stay as they are.'),
    field('Note to keep with your decision', note));
  const w = writer(m, {explain: ownWords, reload: refresh});
  m.foot.append(h('button', {type: 'button', class: 'btn btn-ghost', onclick: () => m.close()}, 'CANCEL'),
    h('button', {type: 'button', class: 'btn btn-primary', onclick: () => w.submit(accept ? 'proposals.accept' : 'proposals.decline', {proposal_id: p.id, ...(note.value.trim() ? {note: note.value.trim()} : {})}, async () => {
      m.close(); toast(accept ? p.nutrient_name + ' target accepted, from ' + dateDay(p.starts_on) : 'Proposal declined'); await refresh();
    })}, accept ? 'ACCEPT TARGET' : 'DECLINE'));
  return m;
}

// ---- a recipe as text ----
export async function copyText(area) {
  if (!area.value.trim()) { toast('There is nothing to copy'); area.focus(); return; }
  try { await navigator.clipboard.writeText(area.value); } catch { area.focus(); area.select(); document.execCommand('copy'); }
  toast('Copied');
}
// Ingredients go out by weight, so Import Recipe reads the same amounts back.
const recipeText = r => [r.name, 'Serves ' + r.servings, '', ...r.ingredients.map(i => i.grams + ' g ' + i.food.name)].join('\n');
export async function openRecipeText() {
  const {recipes} = await read('recipes.list', {});
  const m = modal({title: 'Share a Recipe', cls: 'modal-small', light: true});
  const close = h('button', {type: 'button', class: 'btn btn-ghost', onclick: () => m.close()}, 'CLOSE');
  if (!recipes.length) { m.body.append(h('p', {class: 'confirm-text'}, 'You have no recipes yet. Create one under Custom Recipes first.')); m.foot.append(close); return m; }
  const text = h('textarea', {rows: '10', readonly: true, 'aria-label': 'Recipe as text'}), copy = h('button', {type: 'button', class: 'btn btn-primary', onclick: () => copyText(text)}, 'COPY TEXT');
  const pick = select(recipes.map(r => [r.id, r.name]), recipes[0].id, {onchange: () => show()});
  async function show() {
    m.busy(true);
    try { text.value = recipeText((await read('recipes.get', {recipe_id: pick.value})).recipe); m.clearError(); } catch (e) { m.error(e, show); } finally { m.busy(false); }
  }
  m.body.append(field('Recipe', pick), h('p', {class: 'form-note'}, 'Send this text to a friend in any message. Pasted into Import Recipe, it becomes a recipe in their diary.'), text);
  m.foot.append(close, copy);
  await show();
  return m;
}
