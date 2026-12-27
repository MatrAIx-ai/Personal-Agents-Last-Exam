// Actions the captain cancelled while TableRound had not answered them (review.js). They are over: closing the review
// stopped the write, and nothing here sends it again. But a try that got no answer may still have been recorded, so the
// page reads what became of it and says so (app.js requestBar). The proof is the receipt that carries the request's own
// ID in team.get; that Core's version moved proves nothing, because anyone's change moves it.
//
// state: 'checking'  not asked yet
//        'unknown'   asked, and TableRound does not answer: asked again with every poll until it does
//        'absent'    no receipt. Core commits a request only at the version its review saw, so while Core is still at that
//                    version a delayed request could in principle arrive; it is looked up once more when the version has
//                    moved, and from then on it can only be refused (`final`)
//        'recorded'  the receipt was found
// shown: whether the page still says it: until the captain dismisses the answer or goes to another page.

import {read, currentVersion, sameVersion} from './bridge.js';

const requests = [];

// request: {request_id, edition_id, version (of the preview), action, path (the page it was sent from), clear}
export function followCancelled(request) {
  requests.push({...request, state: 'checking', receipt: null, final: false, shown: true});
}
export const shownRequests = () => requests.filter(r => r.shown);
export function dismiss(request) {
  if (request.state === 'absent' || request.state === 'recorded') request.shown = false;
}
export function dismissSettled() { requests.forEach(dismiss); }

// Read-only. Returns the requests found to be recorded by this look; what was entered for them is cleared, as after an
// ordinary confirmation, so it cannot be sent a second time from a form still filled in.
export async function settleCancelled() {
  const recorded = [];
  for (const r of [...requests]) {
    if (r.final || (r.state === 'absent' && sameVersion(currentVersion(), r.version))) continue;
    let answer;
    try { answer = await read('team.get', {edition_id: r.edition_id}); } catch (error) {
      if (r.final) continue;
      // TableRound answers, but not for this league or team any more: the run was loaded anew, and the request with it.
      if (error.code !== 'host_error') Object.assign(r, {final: true, shown: false});
      else if (r.state === 'checking') r.state = 'unknown';
      continue;
    }
    if (r.final) continue;
    r.receipt = answer.team.receipts.find(x => x.request_id === r.request_id) || null;
    if (r.receipt) {
      Object.assign(r, {state: 'recorded', final: true, shown: true});
      if (r.clear) r.clear();
      recorded.push(r);
    } else Object.assign(r, {state: 'absent', final: !sameVersion(answer.version, r.version)});
  }
  for (let i = requests.length - 1; i >= 0; i--) if (requests[i].final && !requests[i].shown) requests.splice(i, 1);
  return recorded;
}
