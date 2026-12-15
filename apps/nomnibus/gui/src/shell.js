// Nomnibus's shell: a full-width header (the mark and the program name, the page navigation, the App clock, her office and her
// account menu), an account banner for an amount due, and the main frame each route fills. Tool calls stay in /app.js.
import {el, initials, when, zoneAbbr, money} from '/src/kit.js';
import {icon, mark} from '/src/icons.js';

// [route, label, icon, built]: a page not built yet shows in the header as such.
export const NAV = [['week', 'Week', 'week', true], ['menu', 'Menu', 'menu', true], ['orders', 'Orders and budget', 'orders', true],
  ['profile', 'Profile', 'profile', true], ['ratings', 'Ratings and reports', 'star', true]];

export function buildShell({account}) {
  const links = NAV.map(([id, label, ic, built]) => built
    ? el('a', {class:'nb-nav-link', href:'#page=' + id, 'data-nav':id}, icon(ic, {size:18}), el('span', {}, label))
    : el('span', {class:'nb-nav-link nb-nav-soon', 'aria-disabled':'true', 'data-nav':id, title:label + ' is not built yet'}, icon(ic, {size:18}), el('span', {}, label),
      el('small', {class:'nb-soon'}, 'Soon')));
  const clock = el('span', {class:'nb-clock', 'data-field':'app-clock'});
  const menuHead = el('div', {class:'nb-menu-head'});
  const menuBody = el('div', {class:'nb-menu-body'});
  const menu = el('div', {class:'nb-menu', role:'menu', 'aria-label':'Account', hidden:true}, menuHead, menuBody);
  const avatar = el('button', {type:'button', class:'nb-avatar', 'aria-haspopup':'menu', 'aria-expanded':'false', 'data-action':'account-menu'});
  const toggleMenu = open => {menu.hidden = !open; avatar.setAttribute('aria-expanded', String(open));};
  avatar.addEventListener('click', () => toggleMenu(menu.hidden));
  menu.addEventListener('keydown', e => {if (e.key === 'Escape') {toggleMenu(false); avatar.focus();}});
  document.addEventListener('click', e => {if (!menu.hidden && !menu.contains(e.target) && !avatar.contains(e.target)) toggleMenu(false);});
  const brandSub = el('span', {class:'nb-brand-sub'});
  const banner = el('div', {class:'nb-banner-slot'});
  const fill = (a, asOf) => {
    const who = a.employee;
    avatar.textContent = initials(who.name); avatar.title = who.name; avatar.setAttribute('aria-label', 'Account menu for ' + who.name);
    brandSub.textContent = a.company;
    footCompany.textContent = 'Workplace lunch for ' + a.company;
    if (asOf) clock.replaceChildren(icon('clock', {size:15}), when(asOf) + ' ' + zoneAbbr(asOf));
    const card = a.cards.find(c => c.card_id === a.default_card_id);
    menuHead.replaceChildren(el('span', {class:'nb-avatar nb-avatar-lg', 'aria-hidden':'true'}, initials(who.name)),
      el('div', {class:'nb-menu-who'}, el('strong', {}, who.name), el('span', {}, who.email)));
    menuBody.replaceChildren(
      el('div', {class:'nb-menu-row'}, el('span', {}, 'Team'), el('strong', {}, a.team.name)),
      el('div', {class:'nb-menu-row'}, el('span', {}, 'Home office'), el('strong', {}, a.home_office.name)),
      el('div', {class:'nb-menu-row'}, el('span', {}, 'Company'), el('strong', {}, a.company)),
      card ? el('div', {class:'nb-menu-row'}, el('span', {}, 'Default card'), el('strong', {}, card.brand + ' •••• ' + card.last4)) : null,
      el('a', {class:'nb-menu-link', href:'#page=orders&section=budget', role:'menuitem', onclick:() => toggleMenu(false)}, icon('wallet', {size:16}), 'Cards and payments'));
    banner.replaceChildren(...(a.amount_due_cents > 0 ? [el('div', {class:'nb-banner', role:'status', 'data-banner':'amount-due'}, icon('alert', {size:18}),
      el('span', {}, el('strong', {}, money(a.amount_due_cents) + ' is due on your account. '),
        'A declined card charge stays due until you pay it; meanwhile no lunch that adds a personal charge can be picked or confirmed.'),
      el('a', {class:'nb-btn nb-btn-sm', href:'#page=orders&section=budget', 'data-action':'banner-pay'}, 'Pay now'))] : []));
  };

  const top = el('header', {class:'nb-top', role:'banner'},
    el('div', {class:'nb-top-in'},
      el('a', {class:'nb-brand', href:'#page=week', 'aria-label':'Nomnibus home: Week', 'data-action':'home'}, mark(32),
        el('span', {class:'nb-brand-text'}, el('span', {class:'nb-wordmark'}, 'Nomnibus'), brandSub)),
      el('nav', {class:'nb-nav', 'aria-label':'Nomnibus'}, links),
      el('div', {class:'nb-top-end'}, clock, el('div', {class:'nb-account'}, avatar, menu))));
  const frame = el('div', {class:'nb-frame', 'data-state':'loading'});
  const main = el('main', {class:'nb-main', id:'nb-main'}, frame);
  const toasts = el('div', {class:'nb-toasts', role:'status', 'aria-live':'polite'});
  const footCompany = el('span', {});
  const foot = el('footer', {class:'nb-foot'}, el('div', {class:'nb-foot-in'},
    el('span', {class:'nb-foot-brand'}, mark(20), el('strong', {}, 'Nomnibus'), footCompany),
    el('span', {}, 'Times in Central Time (Chicago) · amounts in US dollars · lunch is ordered at each day’s cutoff')));
  const root = el('div', {class:'nb-shell'}, top, banner, main, foot, toasts);
  fill(account.account, account.as_of);
  return {
    root, frame,
    setCurrent(page) {for (const a of links) {if (a.dataset.nav === page) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');}},
    setAccount: fill,
    closePopups() {if (!menu.hidden) toggleMenu(false);},
    toast(text, {tone = 'ok', code = null} = {}) {
      const t = el('div', {class:'nb-toast ' + tone, 'data-toast':tone, 'data-code':code}, icon(tone === 'error' ? 'alert' : 'check', {size:18}), el('span', {}, text),
        el('button', {type:'button', class:'nb-toast-close', 'aria-label':'Dismiss', onclick:() => t.remove()}, icon('close', {size:16})));
      toasts.replaceChildren(t);
      setTimeout(() => t.remove(), 6000);
      return t;
    }
  };
}

// A modal dialog in the page (no window.confirm): a title, the body and its buttons. Escape or Cancel closes it.
export function modal({title, body, actions, name}) {
  const d = el('dialog', {class:'nb-dialog', 'aria-label':title, 'data-dialog':name},
    el('div', {class:'nb-dialog-head'}, el('h2', {}, title),
      el('button', {type:'button', class:'nb-icon-btn', 'aria-label':'Close', 'data-action':'close-dialog', onclick:() => d.close()}, icon('close', {size:18}))),
    el('div', {class:'nb-dialog-body'}, body),
    el('div', {class:'nb-dialog-actions'}, actions));
  d.addEventListener('close', () => d.remove());
  document.body.append(d);
  d.showModal();
  return d;
}
