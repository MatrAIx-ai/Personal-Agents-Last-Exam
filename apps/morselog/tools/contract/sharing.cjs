'use strict';
// Tool and event contract of the sharing area. See tools/contract/README.md.
module.exports = ({P, area, views, tool, event}) => {
  const {id, date, instant, num, nonneg, bool, int, str, nullable, oneOfValues, obj, arr, openMap, unit, nutrientId, MEALS, TARGET_NUTRIENTS} = P;
  const {grant, grantVersion, notice, proposal} = area.records;
  const role = grant.properties.role, kinds = nullable(arr(id, 40, 1)), scopes = grantVersion.properties.scopes;
  const status = {...oneOfValues('invited', 'active', 'declined', 'revoked', 'expired'),
    description: '`expired` is worked out when read: the last day of access is before today.'};
  const person = obj({person_id: id, name: str(1, 200)});
  const target = oneOfValues(...TARGET_NUTRIENTS);

  // ---- views ----
  const terms = {version: int(1), scopes, biometric_kinds: kinds, from: date, to: nullable(date), expires_on: date};
  const shareHead = {id, person, role, status, ...terms};
  const noticeView = obj({id, kind: notice.properties.kind, title: notice.properties.title, text: notice.properties.text, at: instant});
  const shareView = obj({...shareHead, invited_at: instant, responded_at: nullable(instant), revoked_at: nullable(instant),
    versions: arr(grantVersion, 100, 1), notices: arr(noticeView, 200)});
  const proposalView = obj({...proposal.properties, person, role, grant_status: status, nutrient_name: str(1, 100), unit: str(1, 20),
    starts_on: {...date, description: 'The date an acceptance would take effect (pending), or took effect: `effective_from`, or the day of acceptance if that is later.'},
    current: {...nullable(obj({target: nullable(num), minimum: nullable(num), maximum: nullable(num)})),
      description: 'The limits in effect on `starts_on` without this proposal; null once it is decided.'}});

  // What the professional sees. A part outside the scope is null, never empty.
  const previewFood = obj({name: str(1, 300), amount: num, unit, grams: nullable(num), energy: nullable(num), protein: nullable(num), carbs: nullable(num), fat: nullable(num)});
  const previewDay = obj({status: oneOfValues('open', 'completed', 'reopened'), meals: obj(Object.fromEntries(MEALS.map(m => [m, arr(previewFood, 2000)]))),
    totals: obj({nutrients: views.nutrientValues, missing: views.missingCounts, entries: int(0)})});
  const previewLimit = obj({nutrient: nutrientId, name: str(1, 100), unit: str(1, 20), minimum: nullable(num), maximum: nullable(num),
    set_by: nullable(oneOfValues('default', 'self', 'professional')), override: {...bool, description: 'The person loosened a limit a professional had set.'},
    withheld: {...bool, description: 'A limit exists but follows a measurement that is not shared (protein per kg of body weight), so its value is left out.'}});
  const previewTargets = obj({energy_kcal: nullable(num), macros: nullable(obj({mode: oneOfValues('grams', 'percent'), protein: num, carbs: num, fat: num})),
    limits: arr(previewLimit, TARGET_NUTRIENTS.length)});
  const previewReading = obj({kind: id, name: str(1, 80), date, taken_at: instant, unit: str(1, 20),
    values: openMap(num, 'The measured values in `unit`.'), context: nullable(str(1, 40))});
  const previewExercise = obj({date, name: str(1, 300), minutes: num, kcal: {...nullable(num), description: 'null when the burn is computed from a body weight that is not shared.'}});
  const span = obj({from: date, to: date});

  // ---- reads ----
  tool('shares.list', true,
    'List every share of the diary with a professional (invited, active, declined, revoked and expired), newest first: the person, their role, what is shared (`scopes`, and `biometric_kinds` when biometrics are shared: null = every kind), the diary dates it covers (`from` to `to`; `to` null = still open), the last day of access (`expires_on`), its version history and the Mail notices written for it. `people` is the directory of people who can be invited; `biometric_kinds` names the kinds a share can be limited to.',
    {}, {today: date, shares: arr(shareView, 500), people: arr(person, 1000), biometric_kinds: arr(obj({id, name: str(1, 80)}), 200), research_opt_in: bool});
  tool('shares.preview', true,
    'Show exactly what the professional of one share sees, for one day (`date`, default: the latest day they can see) and the 30 days up to it, never outside the dates shared and never after today. A part outside the scope is null: `day` and `energy_by_day` need the diary scope, `targets` targets, `readings` biometrics (only the kinds shared), `exercise` exercise, `notes` notes. Anything that follows from a body weight that is not shared is left out. `access` is `now` (active), `once_accepted` (invited: what they would see) or `none` (declined, revoked or expired: no data).',
    {grant_id: id, date}, {share: obj(shareHead), access: oneOfValues('now', 'once_accepted', 'none'), owner_name: str(1, 200),
      visible: {...nullable(span), description: 'The days the professional can open; null when there are none.'}, date: nullable(date),
      period: {...nullable(span), description: 'The days `energy_by_day`, `readings`, `exercise` and `notes` cover.'},
      day: nullable(previewDay), energy_by_day: nullable(arr(obj({date, entries: int(0), energy: num, status: oneOfValues('open', 'completed', 'reopened')}), 31)),
      targets: nullable(previewTargets), readings: nullable(arr(previewReading, 10000)), exercise: nullable(arr(previewExercise, 5000)),
      notes: nullable(arr(obj({date, text: str(1, 2000)}), 31))}, ['grant_id']);
  tool('proposals.list', true,
    'List the target changes professionals have proposed, newest first, optionally only those with one status. A pending proposal changes nothing until the person accepts it; `current` holds the limits it would replace.',
    {status: proposal.properties.status}, {today: date, proposals: arr(proposalView, 500)}, []);
  tool('notices.outbound', true,
    'Read the Mail messages this account has written for the host to publish through Messaging, oldest first, or one of them by `notice_id`. Each is a CloudEvents message for Mail (urn:pale:email-message:2). There is one per invitation, scope change, end of access (to the professional) and proposal received (to the account owner). Morselog does not send them and does not know whether they were delivered.',
    {notice_id: id}, {messages: arr(obj({notice_id: id, kind: notice.properties.kind, message: {type: 'object', description: 'The wire message, unchanged, for router.publish.'}}), 2000)}, []);
  tool('account.get', true,
    'Read the account itself: name, time zone, units, how many records of each kind it holds (archived foods, recipes and meals are left out), the first and last diary dates, the devices that have sent readings, and the App version. Not nutrition data: see diary.get and reports for that.',
    {}, {today: date, account_id: id, display_name: str(1, 200), timezone: str(1, 64),
      units: obj({mass: oneOfValues('g', 'oz', 'st'), glucose: oneOfValues('mg/dL', 'mmol/L'), water: oneOfValues('fl oz', 'ml')}),
      app_version: str(1, 20), first_date: nullable(date), last_date: nullable(date),
      counts: obj(Object.fromEntries(['diary_entries', 'days_logged', 'day_notes', 'custom_foods', 'recipes', 'saved_meals', 'target_versions', 'biometric_readings',
        'exercise_entries', 'water_entries', 'fasts', 'shares'].map(k => [k, int(0)]))),
      devices: arr(obj({label: str(1, 120), readings: int(1), last_at: instant, kinds: arr(str(1, 80), 200, 1)}), 200)});

  // ---- writes ----
  const kindsHint = {...kinds, description: 'Needed when `scopes` has biometrics: the kinds to share (ids from shares.list), or null for every kind.'};
  const termsInput = {scopes, biometric_kinds: kindsHint, from: {...date, description: 'First diary day shared.'},
    to: {...nullable(date), description: 'Last diary day shared; null or left out = every day until access ends.'},
    expires_on: {...date, description: 'Last day of access.'}};
  const shareOut = {share: shareView, notice_id: {...id, description: 'The Mail notice written for this change (notices.outbound).'}};
  tool('shares.invite', false,
    'Invite a person from the directory (`people` in shares.list) to read part of the diary: any of diary, targets, biometrics, exercise and notes, for a range of dates, until a last day of access. The share starts as `invited` and becomes active when they accept. Writes one Mail notice to them. Refused with grant_exists while the same person has an invited or active share (change that one instead).',
    {person_id: id, role, ...termsInput}, shareOut, ['person_id', 'role', 'scopes', 'from', 'expires_on']);
  tool('shares.update_scope', false,
    'Change what an invited or active share covers: scopes, biometric kinds, dates or the last day of access. What is left out stays as it is. Creates the next version of the share and writes one Mail notice to the person. A declined, revoked or expired share cannot be changed.',
    {grant_id: id, ...termsInput}, shareOut, ['grant_id']);
  tool('shares.revoke', false,
    'End an active share, or withdraw an invitation, at once. Writes one Mail notice to the person. A share that has ended cannot be reopened; invite the person again.',
    {grant_id: id}, shareOut, ['grant_id']);
  const decision = {proposal_id: id, note: {...str(1, 500), description: 'An optional note kept with the decision.'}};
  tool('proposals.accept', false,
    'Accept a pending proposal: creates a target version set by the professional, from the proposed date or from today if that date has passed. The professional\'s limit then needs a reason to loosen. Accept only when the person has decided to.',
    decision, {proposal: proposalView, target_version: views.targetVersionOut}, ['proposal_id']);
  tool('proposals.decline', false, 'Decline a pending proposal. No target changes.', decision, {proposal: proposalView}, ['proposal_id']);

  // ---- events ----
  const limit = nullable(obj({value: nonneg, unit: str(1, 20)}));
  return {events: [
    event(P.APP + '.share.accepted', obj({grant_id: id})),
    event(P.APP + '.share.declined', obj({grant_id: id})),
    event(P.APP + '.proposal.received', obj({proposal_id: id, grant_id: id, nutrient: target, minimum: limit, maximum: limit, effective_from: date, note: str(0, 500)}))
  ]};
};
