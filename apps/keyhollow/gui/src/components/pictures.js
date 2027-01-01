/*
 * Keyhollow's own drawings in public/drawings/, which public/drawings/manifest.json
 * lists with their licence. They stand where the web vault shows its pictures: above
 * the title of a signed-out page and beside each two-step login provider.
 *
 *   heroPicture(name)  the picture above a signed-out page's title. name is the icon
 *     the page asks for: lock, user, mobile, key, passkey, provider, send or envelope.
 *   providerPicture(provider)  the picture of a two-step login provider: email,
 *     authenticator, passkey, yubikey or duo.
 */
import {h} from '../core/dom.js';
import {current} from '../core/router.js';

const DIR = '/public/drawings/';
const HERO = {lock:'safe', user:'user', mobile:'devices', key:'recovery-code', passkey:'passkey', provider:'sso', send:'send', envelope:'email-code'};
// Several pages ask for the same icon, while the web vault draws a picture for each page,
// so on these routes the icon stands for the page's own picture.
const ON_ROUTE = {'/login':{user:'welcome'}, '/hint':{user:'hint'}, '/lock':{lock:'padlock'}, '/2fa':{lock:'authenticator'},
  '/finish-signup':{lock:'padlock'}};
// Generic pictures, not the providers' marks.
const PROVIDER = {email:'email-code', authenticator:'authenticator', passkey:'passkey', yubikey:'security-key', duo:'shield'};

const picture = (file, className) => h('img', {class:className, src:DIR + file + '.svg', alt:'', 'aria-hidden':'true'});

export const heroPicture = name => picture(ON_ROUTE[current().path]?.[name] || HERO[name] || HERO.lock, 'anon-picture');
export const providerPicture = provider => picture(PROVIDER[provider] || 'shield', 'provider-picture');
