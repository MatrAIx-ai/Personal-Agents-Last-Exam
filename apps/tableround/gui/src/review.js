// The review dialog every write goes through: it shows the terms the App previewed, and its confirm button sends them
// with the preview ID, the Core version the preview saw and a request ID (bridge.confirm).
//
// When a confirm is refused because the league changed (Core's version moved or the terms no longer match), the page
// previews the same action again, read-only, at Core's current time and state, and says why: for example that the
// seat offer expired at its deadline, or that the last seat was taken. If the action is still allowed, it says only
// that something changed. Either way the old review cannot be confirmed again (the button stays disabled) until the
// captain refreshes and opens a new one. A request that got no answer is different: the button stays enabled, and
// sending again repeats the same request ID, so TableRound finishes it once.

import {read, confirm, currentAsOf} from './bridge.js';
import {h, alertBox, openDialog} from './ui.js';
import {makeNames, reasonText, errorText, when, FAILURE} from './format.js';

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

// ctx: the page context (refresh); names: the page's names (people, teams, schedule events), merged with the preview's;
// done(receipt result, names): flash and navigation after a commit; special: {reason: preview => ({title, text, action})}
// for refusals that need their own words.
export function reviewDialog(ctx, {family, args, preview, names, title, confirmLabel, tone = 'primary', body, done, special = null}) {
  const nm = makeNames(names, preview);
  const openedAsOf = currentAsOf();
  return openDialog({title, confirmLabel, tone, body,
    onConfirm: async ({status, invalidate, close}) => {
      let result;
      try {
        result = await confirm(family, args, preview);
      } catch (error) {
        if (error.code === 'host_error') {
          status.replaceChildren(alertBox('error', 'No answer from TableRound', h('p', errorText(error, nm))));
          return false;
        }
        invalidate();
        const why = await explain(error, family, args, nm, special, openedAsOf);
        status.replaceChildren(alertBox('error', why.title, h('p', why.text),
          h('p', h('button.btn.btn-outline', {type: 'button', on: {click: () => { close(); ctx.refresh(); }}}, why.action || 'Refresh and review again'))));
        return false;
      }
      await done(result, makeNames(nm, result));
    }});
}
