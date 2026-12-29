// Pieces more than one page draws: labels for the hub's fixed vocabularies, the star control,
// the clock switch and the lines that describe a slot.
import {el} from './dom.js';
import {dayKey, slotWhen, slotTimes, zoneName, offsetOf} from './time.js';

export const KIND = {poster: 'Poster session', oral: 'Oral session', consortium: 'Doctoral consortium', workshop: 'Workshop', plenary: 'Plenary'};
export const KIND_SHORT = {poster: 'Poster', oral: 'Oral', consortium: 'Consortium', workshop: 'Workshop', plenary: 'Plenary'};
export const TYPE = {oral: 'Oral', main_poster: 'Poster', workshop_poster: 'Workshop poster', consortium: 'Doctoral consortium'};
export const FORMAT = {poster: 'Poster', talk: 'Talk'};
export const REGISTRATION = {in_person: 'In person', virtual: 'Virtual', none: 'Not registered'};
export const registration = mode => REGISTRATION[mode] || 'Not registered';
export const FILE_KIND = {eposter: 'E-poster', thumbnail: 'Thumbnail', slides: 'Slides', recording: 'Recorded talk'};
export const DEADLINE = {presenter_change: 'Change the presenter', slot_change: 'Ask for a slot change', eposter: 'Upload the e-poster',
  thumbnail: 'Upload the thumbnail', slides: 'Upload the slides', recording: 'Upload the recorded talk'};
export const MIME = {'application/pdf': 'PDF', 'image/png': 'PNG', 'image/jpeg': 'JPEG', 'video/mp4': 'MP4'};

export const tag = (text, kind) => el('span', {class: 'tag' + (kind ? ' tag-' + kind : '')}, text);

// A star on a paper or a session. Starring is a write, so the button states why when the policy
// in force does not allow it.
export const WITHDRAWN_STAR = 'A withdrawn paper cannot be starred.';
// blocked: why this target cannot be starred. A star that is already there can still be removed.
export function starButton(ctx, {type, id, starred, name, text = false, blocked = null}) {
  const tool = starred ? 'agenda.unstar' : 'agenda.star';
  const reason = !ctx.can(tool) ? 'The current policy does not allow changing stars.' : (!starred && blocked) || null;
  return el('button', {
    type: 'button', class: 'star' + (text ? ' with-text' : ''), 'aria-pressed': String(Boolean(starred)), 'data-star': `${type}:${id}`,
    'aria-label': `${starred ? 'Remove the star from' : 'Star'} ${name}${reason ? `. ${reason}` : ''}`,
    title: reason || (starred ? 'Starred: on your agenda. Select to remove.' : 'Add to your agenda'),
    disabled: Boolean(reason),
    onclick: () => ctx.act(tool, {target_type: type, target_id: id}, starred ? `Removed the star from ${name}.` : `Starred ${name}. It is on your agenda.`),
  }, el('span', {class: 'star-glyph', 'aria-hidden': 'true'}, starred ? '★' : '☆'), text ? el('span', {class: 'star-text', 'aria-hidden': 'true'}, starred ? 'Starred' : 'Star') : null);
}

// The reader's choice of clock. Slots are printed as the hub gives them for that clock.
export function zoneSwitch(ctx) {
  const {zone, edition} = ctx;
  const option = (mode, label) => el('a', {href: ctx.here({tz: mode === 'utc' ? 'utc' : null}), class: 'seg', 'aria-current': zone.mode === mode ? 'true' : null, 'data-tz': mode}, label);
  return el('div', {class: 'zone-switch', role: 'group', 'aria-label': 'Clock'},
    el('span', {class: 'label'}, 'Times in'),
    option('conference', `Conference time (${edition.timezone})`), option('utc', 'UTC'));
}
export const zoneNote = (ctx, sample) => (ctx.zone.mode === 'utc' ? 'UTC' : `${zoneName(ctx.zone)}${sample ? `, UTC${offsetOf(sample)}` : ''}`);

export const paperHref = (ctx, paperId) => ctx.href('/paper', {id: paperId});
// A session opens on its own day of the schedule. The day is the conference's calendar day.
export const sessionHref = (ctx, slot) => ctx.href('/program', {day: dayKey(slot.start_local), open: slot.session_id});

// "Tue 10 Mar, 3:30 PM – 5:30 PM · Hall B · board 041"
export function slotLine(ctx, slot, {link = true, day = true} = {}) {
  if (!slot) return el('span', {class: 'slot none'}, 'No slot');
  const when = day ? slotWhen(slot, ctx.zone) : slotTimes(slot, ctx.zone);
  return el('span', {class: 'slot'},
    el('span', {class: 'slot-when'}, when), ' · ',
    link ? el('a', {href: sessionHref(ctx, slot)}, slot.session_title) : slot.session_title, ' · ', slot.room,
    slot.board ? [' · ', el('span', {class: 'board'}, 'board ', slot.board)] : null);
}

export function emptyNote(title, text) {
  return el('div', {class: 'empty'}, el('h3', {}, title), el('p', {}, text));
}
