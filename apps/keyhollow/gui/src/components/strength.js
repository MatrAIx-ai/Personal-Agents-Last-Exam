/*
 * The strength meter under a new password, as the web vault's password strength
 * component draws it: a bar whose width and colour follow the score, with the label
 * ("Weak", "Good" or "Strong") inside it and a live region for screen readers. The App
 * rates the password with keyhollow.password.strength, so the meter and the save agree.
 *
 *   strengthMeter({input, form, emergencyId, extra})  watches input; form is master_password,
 *     takeover (with emergencyId), file_password or signup (extra() gives the email and
 *     name being registered). Returns {el, update(), check()}:
 *     update() rates again after the page sets the value itself (the generate button);
 *     check() resolves to the rating of the current value, or null when it is empty.
 *   confirmWeak(rating)  shows the warning the rating carries ("Weak master password")
 *     and resolves to true when the save may go ahead.
 *   confirmNewPassword(rating, exposedCount)  asks once, as the web vault's master password
 *     forms do, when the password is weak, exposed or both, and resolves to true when the
 *     save may go ahead. Create account and Change master password use it.
 */
import {h, cssVar} from '../core/dom.js';
import {read} from '../core/api.js';
import {confirm} from './dialog.js';

const VARIANTS = ['danger', 'warning', 'primary', 'success'];

export function strengthMeter({input, form = 'master_password', emergencyId, extra = () => ({})}) {
  const text = h('span', {class:'strength-text'});
  const fill = h('div', {class:'strength-fill'}, text);
  const bar = h('div', {class:'strength-bar', role:'progressbar', 'aria-valuemin':'0', 'aria-valuemax':'100', 'aria-valuenow':'0', 'aria-label':'Password strength'}, fill);
  const live = h('span', {class:'sr-only', 'aria-live':'polite'});
  const el = h('div', {class:'strength-meter'}, bar, live);
  // Each keystroke starts a read; only the newest answer is drawn, and it is kept with the value it rated.
  let latest = null, asked = 0, timer;
  function draw(rating) {
    const width = rating ? (rating.strength.score + 1) * 20 : 0;
    cssVar(fill, '--strength-width', width + '%');
    bar.setAttribute('aria-valuenow', String(width));
    fill.classList.remove(...VARIANTS);
    if (rating) fill.classList.add(rating.strength.variant);
    text.textContent = rating ? rating.strength.label : '';
    live.textContent = rating ? 'Password strength score ' + rating.strength.label : '';
  }
  async function rate() {
    const value = input.value, mine = ++asked;
    if (!value) { latest = null; draw(null); return null; }
    const rating = await read('keyhollow.password.strength', {password:value, form, ...(emergencyId ? {emergency_id:emergencyId} : {}), ...extra()});
    if (mine === asked) { latest = {value, ...rating}; draw(rating); }
    return rating;
  }
  const soon = () => { clearTimeout(timer); timer = setTimeout(() => rate().catch(() => {}), 150); };
  input.addEventListener('input', soon);
  draw(null);
  return {el, update:soon,
    async check() {
      clearTimeout(timer);
      return latest && latest.value === input.value ? latest : rate();
    }};
}

export async function confirmWeak(rating) {
  if (!rating?.warning) return true;
  return confirm({title:rating.warning.title, text:rating.warning.text});
}

// One question covers both problems, as the web vault's password form asks only once. The
// titles keep the web vault's own capitals.
export async function confirmNewPassword(rating, exposedCount) {
  if (exposedCount > 0 && rating?.warning) {
    return confirm({title:'Weak and Exposed Master Password', type:'warning',
      text:'Weak password identified and found in a data breach. Use a strong and unique password to protect your account. Are you sure you want to use this password?'});
  }
  if (exposedCount > 0) {
    return confirm({title:'Exposed Master Password', type:'warning',
      text:'Password found in a data breach. Use a unique password to protect your account. Are you sure you want to use an exposed password?'});
  }
  return confirmWeak(rating);
}
