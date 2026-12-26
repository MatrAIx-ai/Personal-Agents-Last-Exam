// Public numbers refer to the full roster and the two append-only ledgers.
// Never number the filtered guest list or the newest-first cards on screen.
const slugs = {late_arrival:'arrival', step_free_access:'access', breakfast:'breakfast'};
const numberOf = (rows, id) => rows.findIndex(row => row.id === id) + 1;

function lookup(rows, part) {
  if (/^[1-9]\d*$/.test(part)) return rows[Number(part) - 1];
  // Older bookmarks used the record key. Normalize a match immediately.
  return rows.find(row => row.id === part);
}

export function servicePath(state, need) {
  const base = '/services/' + slugs[need.service];
  return need.service === 'late_arrival' ? base : base + '/' + numberOf(state.people, need.person_ids[0]);
}

// A temporary outage changes availability, but the booking is still active.
export function currentCommitment(state, needId) {
  return state.commitments.find(c => c.need_id === needId && c.status === 'active');
}

export function preferenceSources(state, need, field) {
  return state.sources.filter(s => s.readable !== false && (s.person_id == null || need.person_ids.includes(s.person_id))
    && s.fields?.[field] !== undefined);
}

// The saved time can still be in the future when the latest travel update has
// already passed. Use the same options for the editor and direct review links.
export function arrivalOptions(state, need) {
  const sources = preferenceSources(state, need, 'arrival_at');
  const now = Date.parse(state.virtual_now);
  const editable = !sources.length || sources.some(s => Date.parse(s.fields.arrival_at) > now);
  if (!need.review_required || !need.conditions || state.stay_phase === 'ended') return {editable};
  const update = sources.find(s => need.source_versions.some(v => v.source_id === s.id && v.version < s.version)
    && Date.parse(s.fields.arrival_at) !== Date.parse(need.conditions.arrival_at));
  return {editable, update};
}

export function requestPath(state, id) {
  const number = numberOf(state.requests, id);
  return number ? '/requests/' + number : '/requests';
}

export function cancelPath(state, id) {
  return '/arrangements/' + numberOf(state.commitments, id) + '/cancel';
}

const page = (path, view, selected) => ({path, view, selected, base:path, modal:null});
const surface = (parent, suffix, kind, data = {}) => ({
  ...parent, path:parent.path + '/' + suffix, modal:{kind, ...data}
});

export function resolveRoute(path, state, photos, hasMap) {
  const stay = page('/stay', 'stay', 'booking');
  const hotel = page('/hotel', 'stay', 'policies');
  const arrangements = page('/arrangements', 'replies', 'arrangements');
  const missing = page(path, 'missing', '');
  if (!path || path === '/' || path === '/stay') return stay;
  if (path === '/stay/companion') return state.stay_phase === 'ended' ? stay : surface(stay, 'companion', 'companion');
  if (path === '/hotel') return hotel;
  if (hasMap && ['/hotel/map', '/hotel/map/zoom'].includes(path)) {
    return surface(hotel, path.slice('/hotel/'.length), 'map');
  }
  const index = photos.findIndex(photo => path === '/hotel/photos/' + photo.id);
  if (index >= 0) return surface(hotel, 'photos/' + photos[index].id, 'gallery', {photos, index});
  if (path === '/activity') return page(path, 'replies', 'history');
  if (path === '/requests') return page(path, 'replies', 'requests');
  if (path === '/arrangements') return arrangements;
  if (path === '/services') return page(path, 'needs', 'overview');
  if (path === '/services/access') return page(path, 'needs', 'access-overview');
  if (path === '/services/breakfast') return page(path, 'needs', 'breakfast-overview');

  let match = /^\/requests\/([^/]+)(\/withdraw)?$/.exec(path);
  if (match) {
    const request = lookup(state.requests, match[1]);
    if (!request) return missing;
    const thread = page(requestPath(state, request.id), 'replies', request.id);
    return match[2] ? surface(thread, 'withdraw', 'withdraw', {request}) : thread;
  }
  match = /^\/arrangements\/([^/]+)\/cancel$/.exec(path);
  if (match) {
    const predecessor = lookup(state.commitments, match[1]);
    const need = predecessor && state.needs.find(n => n.id === predecessor.need_id);
    if (!need) return missing;
    // A numbered cancellation is tied to these terms, never their successor.
    if (predecessor.status !== 'active') {
      const notice = predecessor.status === 'cancelled'
        ? 'The hotel has already cancelled this arrangement.'
        : 'The hotel has replaced this arrangement. Review the latest details before cancelling.';
      return {...arrangements, notice};
    }
    if (predecessor.time_error) return {...arrangements, notice:predecessor.time_error};
    return {...arrangements, path:cancelPath(state, predecessor.id), modal:{kind:'cancel', need, predecessor}};
  }
  match = /^\/services\/(arrival|access|breakfast)(?:\/([^/]+))?(?:\/([^/]+))?$/.exec(path);
  if (!match) return missing;
  const [, slug, second, third] = match;
  const arrival = slug === 'arrival';
  if (arrival && third) return missing;
  const guest = !arrival && lookup(state.people, second);
  const need = state.needs.find(n => slugs[n.service] === slug && (arrival || n.person_ids[0] === guest?.id));
  if (!need) return missing;
  const parent = page(servicePath(state, need), 'needs', need.id);
  if (!need.is_current) return page(parent.path, 'missing', '');
  const kind = arrival ? second : third;
  if (!kind) return parent;
  if (!['edit','remove','review','change','cancel'].includes(kind)) return missing;
  if (kind === 'remove' && state.stay_phase === 'ended') return parent;
  if (kind === 'edit' || kind === 'remove') return surface(parent, kind, kind, {need});
  const predecessor = currentCommitment(state, need.id);
  if (kind === 'review' && predecessor)
    return {...parent, notice:'The hotel has already confirmed this service.', informational:true};
  if (kind !== 'review' && !predecessor)
    return {...parent, notice:'There is no confirmed arrangement to ' + kind + '.'};
  const expired = kind === 'cancel' ? predecessor.time_error : need.time_error;
  // A changed arrival needs a new save before preview. Only the service
  // page can offer that edit or explain why the updated time has passed.
  if (expired || (arrival && kind !== 'cancel' && arrivalOptions(state, need).update)) return parent;
  return surface(parent, kind, kind, {need, predecessor});
}
