/*
 * What the Admin Console pages share: the organization's routes and areas, the page
 * guards, money and file helpers, links to outside sites, the event message with its
 * links, and the "Event logs" dialog of one member, item or Send.
 *
 *   base(org)                 "/organizations/<id>"
 *   access(org, area)         "allowed", "plan_required" or "denied" for an area of
 *                             keyhollow.organization.get.
 *   landing(org)              the first page the account holder reaches (inventory 1.1).
 *   denied(ctx)               the web vault's "Access denied" toast, then the landing page.
 *   guard(ctx, area, {plan})  true when the page may draw; plan:"gate" lets a page show its
 *                             own upgrade state for "plan_required".
 *   settingsCrumbs(ctx, label), reportsCrumbs(ctx, label)  header breadcrumbs.
 *   upgradeGate(ctx, {title, text})  the in-page upgrade state of a page the plan lacks.
 *   outsideLink(label)        a help link to an outside site, kept and disabled with its reason.
 *   money(cents), longDate(iso), fileStamp(zone), csv(columns, rows), saveCsv(name, columns, rows)
 *   eventMessage(event, org, {onMember, onSend, hideSend})  the Event column as nodes.
 *   memberCell(event), clientIcon(event)
 *   openEntityEvents({ctx, subtitle, filter, showMember})  the "Event logs" dialog.
 */
import {h, clear, withReason} from '../core/dom.js';
import {icon} from '../core/icons.js';
import {read} from '../core/api.js';
import {go, href} from '../core/router.js';
import {dateTime} from '../core/format.js';
import {button} from '../components/controls.js';
import {openDialog} from '../components/dialog.js';
import {errorToast} from '../components/toast.js';
import {planGate} from '../components/upgrade.js';
import {download} from '/shared/client.js';

export const DENIED = 'Access denied. You do not have permission to view this page.';
export const OUTSIDE = 'This link opens Bitwarden\'s help centre, an outside site; Keyhollow runs without outside sites.';
export const NO_PAYMENT = 'Keyhollow\'s billing is synthetic: no real payment is taken, and only test card numbers that start with 9 are accepted.';

export const base = org => '/organizations/' + encodeURIComponent(org.id);
export const access = (org, area) => org.areas.find(a => a.area === area)?.access ?? 'denied';
const allowed = (org, area) => access(org, area) === 'allowed';

export function landing(org) {
  const b = base(org);
  if (allowed(org, 'shared_folders')) return b + '/vault';
  if (allowed(org, 'members')) return b + '/members';
  if (allowed(org, 'groups')) return b + '/groups';
  if (allowed(org, 'event_logs')) return b + '/reporting/events';
  if (access(org, 'reports') !== 'denied') return b + '/reporting/reports';
  return settingsHome(org) || '/vault';
}
// "Settings" opens its first page: Organization info for owners, then Policies, then Import.
export function settingsHome(org) {
  const b = base(org);
  if (allowed(org, 'organization_info')) return b + '/settings/account';
  if (allowed(org, 'policies')) return b + '/settings/policies';
  if (allowed(org, 'import_export')) return b + '/settings/tools/import';
  return null;
}

export function denied(ctx, error = new Error(DENIED)) {
  errorToast(error);
  const target = landing(ctx.organization);
  go(target === ctx.location.path ? '/vault' : target, {replace:true});
}

export function guard(ctx, area, {plan = 'deny'} = {}) {
  const state = access(ctx.organization, area);
  if (state === 'allowed' || (state === 'plan_required' && plan === 'gate')) return true;
  denied(ctx);
  return false;
}

export const settingsCrumbs = (ctx, label) => [{label:'Settings', icon:'cog', href:href(settingsHome(ctx.organization) || base(ctx.organization))}, {label}];
export const reportsCrumbs = (ctx, label) => [{label:'Reports', icon:'sliders', href:href(base(ctx.organization) + '/reporting/reports')}, {label}];

export function upgradeGate(ctx, {title = 'Upgrade organization', text}) {
  const owner = ctx.organization.me.role === 'owner';
  if (!owner) return h('div', {class:'empty-state plan-gate'}, h('div', {class:'illustration', 'aria-hidden':'true'}, icon('premium')), h('h2', {}, title),
    h('p', {}, text), h('p', {class:'muted'}, 'Contact your organization owner to upgrade.'));
  return planGate({title, text, action:'Upgrade organization', href:href(base(ctx.organization) + '/billing/subscription', {upgrade:'true'})});
}

export const outsideLink = (label, reason = OUTSIDE) => withReason(h('button', {type:'button', class:'link-button'}, label), reason);

export const money = cents => '$' + (Number(cents || 0) / 100).toLocaleString('en-US', {minimumFractionDigits:2, maximumFractionDigits:2});

// "December 24, 2026", in the account's time zone.
export function longDate(iso, zone) {
  if (!iso) return '';
  const value = /^\d{4}-\d{2}-\d{2}$/.test(iso) ? iso + 'T12:00:00Z' : iso;
  return new Intl.DateTimeFormat('en-US', {timeZone:/^\d{4}-\d{2}-\d{2}$/.test(iso) ? 'UTC' : zone, month:'long', day:'numeric', year:'numeric'}).format(new Date(value));
}

// The local date and time of an export as YYYYMMDDHHmmss, as the web vault names its files.
export function fileStamp(zone) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-US', {timeZone:zone, year:'numeric', month:'2-digit', day:'2-digit', hour:'2-digit',
    minute:'2-digit', second:'2-digit', hourCycle:'h23'}).formatToParts(new Date()).map(p => [p.type, p.value]));
  return parts.year + parts.month + parts.day + parts.hour + parts.minute + parts.second;
}

// Every field is quoted, and a cell that a spreadsheet would run as a formula gets an apostrophe.
export function csv(columns, rows) {
  const cell = value => {
    let text = String(value ?? '');
    if (/^[=+\-@\t\r]/.test(text)) text = '\'' + text;
    return '"' + text.replace(/"/g, '""') + '"';
  };
  return [columns.map(cell).join(','), ...rows.map(r => columns.map(c => cell(r[c])).join(','))].join('\r\n');
}
export const saveCsv = (name, columns, rows) => download(name, 'text/csv', csv(columns, rows));

/* ---------------- events ---------------- */

// The field that fills $ID$ for each range of event types, as Keyhollow's model picks it.
export function subjectOf(type) {
  if (type >= 2510 || (type >= 1500 && type < 1600)) return 'member_id';
  if (type >= 1700 && type < 1800) return 'policy_type';
  if (type >= 1400 && type < 1500) return 'group_id';
  if (type >= 1300 && type < 1400) return 'collection_id';
  if (type >= 1609 && type <= 1617) return 'organization';
  return 'item_id';
}
const isSend = type => type >= 2500 && type < 2600;

export function eventMessage(event, org, {onMember, onSend, hideSend = false} = {}) {
  const field = subjectOf(event.type), subject = field === 'organization' ? org.id : event[field];
  let text = event.description;
  if (hideSend && event.send_id) text = text.replace(' ' + event.send_id, '');
  const b = base(org), nodes = [];
  const link = (label, target, title = 'View') => h('a', {class:'event-id', href:target, title}, h('code', {}, label));
  const linkFor = value => {
    if (field === 'member_id') {
      if (isSend(event.type)) return h('button', {type:'button', class:'link-button event-id', title:'View member ' + value, onclick:() => onMember?.(value)}, h('code', {}, value));
      return link(value, href(b + '/members', {search:value, viewEvents:value}));
    }
    if (field === 'group_id') return link(value, href(b + '/groups', {search:value}));
    if (field === 'collection_id') return link(value, href(b + '/vault', {sharedFolderId:value}));
    if (field === 'policy_type') return link(value, href(b + '/settings/policies', {policyId:value}));
    if (field === 'organization') return link(value, href(b + '/settings/account'));
    return link(value, href(b + '/vault', {search:value, viewEvents:value, type:'all'}));
  };
  const at = subject !== null && subject !== undefined ? text.indexOf(String(subject)) : -1;
  if (at < 0) nodes.push(text);
  else nodes.push(text.slice(0, at), linkFor(String(subject)), text.slice(at + String(subject).length));
  // A Send's own ID ends its message, with a link that opens the Send's events.
  if (!hideSend && event.send_id) {
    const last = nodes.length - 1, sendAt = typeof nodes[last] === 'string' ? nodes[last].lastIndexOf(event.send_id) : -1;
    if (sendAt >= 0) {
      const tail = nodes.pop();
      nodes.push(tail.slice(0, sendAt), h('button', {type:'button', class:'link-button event-id', title:'View Send ' + event.send_id,
        onclick:() => onSend?.(event.send_id)}, h('code', {}, event.send_id)), tail.slice(sendAt + event.send_id.length));
    }
  }
  return nodes;
}
// A Send's access events name who opened it, never its creator; Keyhollow's openers are outside the organization.
export const memberName = event => (event.type === 2510 || event.type === 2511) && !event.acting_member_id ? 'External' : event.member_name;
export function clientIcon(event) {
  const c = event.client;
  const name = /^Mobile/.test(c) ? 'mobile' : /^Extension/.test(c) ? 'provider' : /^Desktop/.test(c) ? 'dashboard' : /^Web/.test(c) ? 'globe' : /^CLI/.test(c) ? 'cli' : 'globe';
  const label = c + (event.ip_address ? ', ' + event.ip_address : '');
  return h('span', {class:'client-icon', title:label}, icon(name), h('span', {class:'sr-only'}, label));
}

// "From" and "To" as the web vault shows them, filled from the range the tool answered with.
export function rangeInputs({start, end, disabled = false}) {
  const from = h('input', {type:'datetime-local', class:'input', placeholder:'Start date', 'aria-label':'From', disabled});
  const to = h('input', {type:'datetime-local', class:'input', placeholder:'End date', 'aria-label':'To', disabled});
  from.value = (start || '').slice(0, 16); to.value = (end || '').slice(0, 16);
  const el = h('div', {class:'range-row'}, h('label', {class:'range-field'}, h('span', {}, 'From'), from), h('span', {class:'range-dash', 'aria-hidden':'true'}, '-'),
    h('label', {class:'range-field'}, h('span', {}, 'To'), to));
  return {el, from, to, value:() => ({start:from.value, end:to.value}),
    valid:() => !!from.value && !!to.value && from.value <= to.value};
}
export const INVALID_RANGE = new Error('Invalid date range.');

export function openEntityEvents({ctx, subtitle, filter, showMember = true, onMember}) {
  const org = ctx.organization;
  let token = null, rows = [], current = {subtitle, filter};
  const range = rangeInputs({});
  const refresh = button('Refresh', {variant:'primary', icon:'refresh', type:'submit'});
  const tableSlot = h('div', {});
  const more = button('Load more', {block:true, onClick:() => load(true)});
  const form = h('form', {class:'range-form', novalidate:true, onsubmit:event => { event.preventDefault(); load(false); }}, range.el, refresh);
  refresh.setAttribute('form', form.id = 'entity-events-' + Date.now());
  const d = openDialog({title:'Event logs', subtitle, size:'large', body:[form, h('hr', {}), tableSlot, more], footer:[button('Close', {onClick:() => d.close()})],
    onClose:() => { if (ctx.query?.viewEvents) go(ctx.location.path, {query:{...ctx.query, viewEvents:null}, replace:true}); }});
  more.hidden = true;
  const switchTo = next => { current = next; d.setSubtitle(next.subtitle); token = null; load(false); };
  function draw() {
    if (!rows.length) return clear(tableSlot, h('p', {class:'muted'}, 'There are no events to list.'));
    clear(tableSlot, h('div', {class:'table-scroll'}, h('table', {class:'table events-table', 'aria-label':'Event logs'},
      h('thead', {}, h('tr', {}, h('th', {scope:'col', class:'col-time'}, 'Timestamp'), h('th', {scope:'col', class:'col-client'}, h('span', {class:'sr-only'}, 'Client')),
        showMember ? h('th', {scope:'col', class:'col-member'}, 'Member') : null, h('th', {scope:'col'}, 'Event'))),
      h('tbody', {}, rows.map(e => h('tr', {}, h('td', {class:'nowrap'}, dateTime(e.at)), h('td', {}, clientIcon(e)),
        showMember ? h('td', {title:e.member_email || null}, memberName(e)) : null,
        h('td', {}, eventMessage(e, org, {hideSend:!!current.filter.send_id,
          onMember:id => { onMember?.(id); switchTo({subtitle:'member ' + id, filter:{member_id:id}}); },
          onSend:id => switchTo({subtitle:'Send ' + id, filter:{send_id:id}})}))))))));
  }
  async function load(append) {
    if (range.from.value && !range.valid()) return errorToast(INVALID_RANGE);
    try {
      const args = {organization_id:org.id, ...current.filter, ...(range.from.value ? range.value() : {}), ...(append && token ? {continuation_token:token} : {})};
      const result = await read('keyhollow.events.list', args);
      if (!range.from.value) { range.from.value = result.start.slice(0, 16); range.to.value = result.end.slice(0, 16); }
      rows = append ? [...rows, ...result.events] : result.events;
      token = result.continuation_token;
      more.hidden = !token;
      draw();
    } catch (error) { errorToast(error); }
  }
  load(false);
  return d;
}
