// The review dialog every write goes through: it shows the terms the App previewed, and its confirm button sends them
// with the preview ID, the Core version the preview saw and a request ID (bridge.js reviewedWrite).
//
// When a confirm is refused because the league changed (Core's version moved or the terms no longer match), the page
// previews the same action again, read-only, at Core's current time and state, and says why: for example that the
// seat offer expired at its deadline, or that the last seat was taken. If the action is still allowed, it says only
// that something changed. Either way the old review cannot be confirmed again (the button stays disabled) until the
// captain refreshes and opens a new one.
//
// A request that got no answer is different: TableRound may or may not have recorded it, and the dialog says so. The
// button stays enabled, and sending again repeats the same request ID, so TableRound finishes it once. Closing the
// dialog (Cancel, Escape or any other way) is the captain's "stop": the request is never sent again, and the page then
// reads whether the first try was recorded and says it (cancelled.js). This holds for every action, because every write
// of the pages is confirmed here.

import {read, reviewedWrite, currentAsOf} from './bridge.js';
import {h, alertBox, openDialog} from './ui.js';
import {makeNames, reasonText, errorText, noAnswerText, when, FAILURE} from './format.js';

// openedAsOf: the shop time when the review opened. When the shop clock has moved since, the explanation says so ("Shop
// time is now ..."), so a deadline passed by the clock is not taken for someone's action; it never guesses who acted.
async function explain(error, family, args, names, special, openedAsOf) {
  if (['stale_version', 'preview_mismatch'].includes(error.code)) {
    let again = null;
    try { again = (await read(family + '.preview', args)).preview; } catch { again = null; }
    let clock = '';
    try {
      await read('editions.list', {scope: 'current'});
      const now = currentAsOf();
      if (openedAsOf && now && Date.parse(now) !== Date.parse(openedAsOf)) clock = 'Shop time is now ' + when(now) + '. ';
    } catch { clock = ''; }
    if (again && !again.allowed) {
      const custom = special && special[again.reason];
      return custom ? custom(again) : {title: 'Nothing was saved', text: 'Something changed in the league since you opened this review. ' + clock + reasonText(again.reason, again.message, makeNames(names, again))};
    }
    return {title: 'Nothing was saved', text: FAILURE[error.code].replace(/^([^.]*\.) /, '$1 ' + clock)};
  }
  const custom = special && special[error.code];
  return custom ? custom({reason: error.code}) : {title: 'Nothing was saved', text: errorText(error, names)};
}

// ctx: the page context (refresh, cancelled); names: the page's names (people, teams, schedule events), merged with the
// preview's; clear(): forget what was entered for this action, once it is recorded; done(receipt result, names): flash
// and navigation after a commit; special: {reason: preview => ({title, text, action})} for refusals that need their own
// words.
export function reviewDialog(ctx, {family, args, preview, names, title, confirmLabel, tone = 'primary', body, clear, done, special = null}) {
  const nm = makeNames(names, preview);
  const openedAsOf = currentAsOf();
  const action = args.action || 'report', path = location.pathname;
  const write = reviewedWrite(family, args, preview);
  let sending = false, closed = false;
  const follow = () => ctx.cancelled({request_id: write.request_id, edition_id: write.edition_id, version: write.version, action, path, clear});
  return openDialog({title, confirmLabel, tone, body,
    onClose: () => {
      closed = true;
      write.stop();
      if (!sending && write.unanswered()) follow();
    },
    onConfirm: async ({status, invalidate, close}) => {
      let result;
      sending = true;
      try {
        result = await write.send();
      } catch (error) {
        sending = false;
        if (error.code === 'host_error') {
          // The browser closed the dialog while the request was on its way (a phone's Back): the same as Cancel.
          if (closed) { if (write.unanswered()) follow(); return false; }
          status.replaceChildren(alertBox('error', 'No answer from TableRound', ...noAnswerText(action, confirmLabel, error).map(text => h('p', text))));
          return false;
        }
        invalidate();
        const why = await explain(error, family, args, nm, special, openedAsOf);
        status.replaceChildren(alertBox('error', why.title, h('p', why.text),
          h('p', h('button.btn.btn-outline', {type: 'button', on: {click: () => { close(); ctx.refresh(); }}}, why.action || 'Refresh and review again'))));
        return false;
      }
      sending = false;
      clear();
      await done(result, makeNames(nm, result));
    }});
}
