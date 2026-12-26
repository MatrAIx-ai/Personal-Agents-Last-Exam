'use strict';

// Display names for the people and teams a tool result already names by ID.
// Additive: every other field of the result is unchanged, and a name is added
// only for a person_id or team_id that appears in the result itself (in an ID
// field, a player list, or the text of a notice subject or a message). It
// reveals no member or team the caller could not already see.

const PERSON_KEYS = new Set(['player_id', 'candidate_id', 'replaces_id', 'released_player_id', 'captain_id', 'actor_id',
  'recipient_id', 'owner_person_id', 'players', 'lineup', 'missing', 'released_players']);
const TEAM_KEYS = new Set(['team_id', 'home_team', 'away_team', 'home', 'away', 'teams']);
const TEXT_KEYS = new Set(['subject', 'message']);

function sorted(map) {
  return Object.fromEntries([...map].sort((a, b) => (a[0] < b[0] ? -1 : 1)));
}

function names(data, result) {
  const members = new Map(data.members.map(m => [m.person_id, m.display_name]));
  const teams = new Map(data.teams.map(t => [t.team_id, t.name]));
  const people = new Map(), teamNames = new Map();
  const person = id => { if (members.has(id)) people.set(id, members.get(id)); };
  const team = id => { if (teams.has(id)) teamNames.set(id, teams.get(id)); };
  const walk = (value, key) => {
    if (Array.isArray(value)) { for (const item of value) walk(item, key); return; }
    if (value && typeof value === 'object') { for (const [k, v] of Object.entries(value)) walk(v, k); return; }
    if (typeof value !== 'string') return;
    if (PERSON_KEYS.has(key)) person(value);
    if (TEAM_KEYS.has(key)) team(value);
    if (TEXT_KEYS.has(key)) for (const token of value.split(/[^a-z0-9]+/)) { person(token); team(token); }
  };
  walk(result);
  return {people: sorted(people), teams: sorted(teamNames)};
}

function withNames(data, result) {
  return {...result, names: names(data, result)};
}

module.exports = {names, withNames};
