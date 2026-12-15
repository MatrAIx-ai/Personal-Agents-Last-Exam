'use strict';
// Club hours and check-in admission. evaluate(data, member_id, club_id, at, {asOf})
// uses only facts recorded at or before asOf (default: at), so validateSeed can re-check a past admitted check-in.
const zone = require('../zone.cjs');
const {fail} = require('../errors.cjs');
const calendar = require('./calendar.cjs');
const membership = require('./membership.cjs');

const ms = value => zone.parse(value);
const byNewest = (a, b) => ms(b.created_at) - ms(a.created_at) || (a.change_id < b.change_id ? -1 : 1);
function clubOf(data, clubId) {
  const club = data.clubs.find(c => c.club_id === clubId);
  if (!club) fail('not_found', 'There is no club ' + clubId + '.');
  return club;
}
// Hours on local date D: a closure (club or chain) closes it; else a chain-wide holiday entry; else the club's own hours
// change, then the chain's; else the weekly hours (a null day is closed); else unknown.
// {state: 'open' | 'closed' | 'unknown', open, close, change_id}.
function hoursOn(data, clubId, D, {asOf = null} = {}) {
  const club = clubOf(data, clubId), d = zone.toDate(D);
  const changes = data.hours_changes.filter(h => (h.club_id === null || h.club_id === clubId) && h.from <= d && d <= h.to &&
    membership.seen(h.created_at, asOf)).sort(byNewest);
  const closure = changes.find(h => h.kind === 'closure');
  if (closure) return {state:'closed', open:null, close:null, change_id:closure.change_id};
  const hours = changes.find(h => h.kind === 'hours' && h.club_id === null && h.holiday) || changes.find(h => h.kind === 'hours' && h.club_id === clubId) ||
    changes.find(h => h.kind === 'hours');
  if (hours) return {state:'open', open:hours.open, close:hours.close, change_id:hours.change_id};
  if (club.weekly === null) return {state:'unknown', open:null, close:null, change_id:null};
  const day = club.weekly[zone.weekday(d)];
  return day ? {state:'open', open:day.open, close:day.close, change_id:null} : {state:'closed', open:null, close:null, change_id:null};
}
// 'open' | 'closed' | 'unknown' at an instant: open <= local time < close.
function openAt(data, clubId, tMs, opts = {}) {
  const h = hoursOn(data, clubId, zone.localDate(ms(tMs)), opts), time = zone.localTime(ms(tMs));
  if (h.state !== 'open') return h.state;
  return h.open <= time && time < h.close ? 'open' : 'closed';
}
// May this member use the club at t (rule 5)? The holder on Home Club only at her home club; an add-on with home-club
// access or a teen only at the add-on's home club; an all-clubs add-on wherever the holder's plan reaches.
function clubOnPlan(data, memberId, clubId, tMs) {
  const m = membership.memberOf(data, memberId);
  if (!m) fail('not_found', 'There is no member ' + memberId + ' on this account.');
  const home = data.profile.home_club_id, holderAll = membership.planAt(data, tMs) === 'all_clubs';
  if (m.role === 'holder') return holderAll || clubId === home;
  const a = m.record;
  if (a.kind === 'teen' || a.access === 'home_club') return clubId === a.home_club_id;
  return holderAll || clubId === home;
}
function evaluate(data, memberId, clubId, atMs, {asOf = atMs} = {}) {
  const at = ms(atMs), d = zone.localDate(at), m = membership.memberOf(data, memberId);
  if (!m) fail('not_found', 'There is no member ' + memberId + ' on this account.');
  clubOf(data, clubId);
  const refused = reason => ({outcome:'refused', reason});
  if (!membership.inEffect(data, d, {asOf})) return refused('membership_ended');
  if (m.role === 'addon' && (m.record.added_on > d || !membership.addonActive(m.record, d))) return refused('membership_ended');
  if (membership.coveringFreeze(data, d, {asOf})) return refused('frozen');
  if (membership.standing(data, at, {asOf}).suspended) return refused('suspended_past_due');
  if (openAt(data, clubId, at, {asOf}) === 'closed') return refused('club_closed');
  if (!clubOnPlan(data, memberId, clubId, at)) return refused('club_not_on_plan');
  const teen = calendar.terms(data).household.teen_hours, time = zone.localTime(at);
  if (m.role === 'addon' && m.record.kind === 'teen' && !(teen.from <= time && time < teen.to)) return refused('outside_access_hours');
  return {outcome:'admitted', reason:null};
}
module.exports = {clubOf, hoursOn, openAt, clubOnPlan, evaluate};
