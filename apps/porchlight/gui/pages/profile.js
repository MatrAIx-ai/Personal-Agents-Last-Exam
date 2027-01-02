// My Profile, opened from the account menu: who is signed in, with Edit for the member's own name, contact number, email and
// photo (porchlight.profile.update), what the agency lets them see and do in this portal (its nine
// Family Portal settings), and the types of notification, each on or off. Turning a type off on the bell's "…" menu is
// undone here.
import {el, cardHead, avatar, phone, filePicker, ROLE, NOTICE_TYPE} from '../lib.js';

const fail = message => Object.assign(new Error(message), {code: 'invalid_input'});
// Edit: only what was changed is sent. The relationship, the role and the access settings are the agency's.
function editDialog(ctx, me) {
  const input = (label, attrs) => el('label', {class: 'field'}, el('span', {class: 'field-label'}, label), el('input', attrs));
  const picker = filePicker([], {photo: true});
  const remove = me.photo ? el('label', {class: 'check'}, el('input', {type: 'checkbox', name: 'remove_photo'}), el('span', {}, 'Remove my photo')) : null;
  return ctx.formDialog({
    title: 'Edit My Profile', confirmLabel: 'Save', cancelLabel: 'Cancel', done: 'Profile updated',
    body: [input('Name', {type: 'text', name: 'name', maxlength: 120, value: me.name, autocomplete: 'off'}), input('Contact Number', {type: 'tel', name: 'phone', maxlength: 40, value: me.phone, autocomplete: 'off'}),
      input('Email Address', {type: 'email', name: 'email', maxlength: 254, value: me.email, autocomplete: 'off'}),
      el('div', {class: 'field'}, el('span', {class: 'field-label'}, me.photo ? 'Change Photo' : 'Add a Photo'), picker), remove],
    onConfirm: form => {
      const value = name => form.elements[name].value.trim(), args = {}, [photo] = picker.value();
      if (!value('name')) throw fail('Enter your name.');
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value('email'))) throw fail('Enter an email address like name@example.com.');
      if (!/^[0-9+() .-]*$/.test(value('phone'))) throw fail('A contact number has digits, spaces and + ( ) . - only.');
      for (const key of ['name', 'phone', 'email']) if (value(key) !== me[key]) args[key] = value(key);
      if (photo) args.photo = photo; else if (form.elements.remove_photo?.checked) args.photo = null;
      if (!Object.keys(args).length) throw fail('Nothing was changed.');
      return ctx.write('porchlight.profile.update', args);
    }
  });
}

const ACCESS = {view_timeline: 'View Timeline', view_shift_notes: 'View Shift Notes', view_attachments: 'View Attachments', view_staff_profile: 'View Staff Profile',
  view_client_profile: 'View Care Recipient Profile', view_notifications: 'View Notifications', allow_shift_requests: 'Allow Shift Requests',
  allow_editing_shifts: 'Allow Editing Shifts', cancel_services: 'Cancel Services'};

export default async function profilePage(ctx) {
  const {account: me, agency, client} = ctx.account;
  const show = (label, value, testid) => el('div', {class: 'vfield', 'data-testid': testid}, el('dt', {}, label), el('dd', {}, value || '-'));
  const details = el('section', {class: 'card profile-card recipient-card', 'data-testid': 'my-profile'}, cardHead('person', 'Profile Detail',
    el('button', {type: 'button', class: 'btn btn-outline btn-small', 'data-testid': 'edit-profile', disabled: !ctx.can('porchlight.profile.update'), onclick: () => editDialog(ctx, me)}, 'Edit')),
    el('div', {class: 'recipient-body'}, avatar({id: me.account_id, member: me.member_id, name: me.name}, 'xxl'), el('div', {class: 'field-box plain'},
      el('dl', {class: 'field-col'}, show('Name', me.name, 'my-name'), show('Contact Number', me.phone && phone(me.phone), 'my-phone'), show('Email Address', me.email, 'my-email'), show('Managed by', agency.name, 'my-agency')),
      el('dl', {class: 'field-col'}, show('Relationship', me.relationship, 'my-relationship'), show('Role', ROLE[me.role] || me.role, 'my-role'), show('Care Recipient', client.name, 'my-recipient')))));
  const access = el('section', {class: 'card', 'data-testid': 'my-access'}, cardHead('access', 'Portal Access', el('span', {class: 'muted'}, 'Set by the agency')),
    el('table', {class: 'tasks-table'}, el('thead', {}, el('tr', {}, el('th', {}, 'Setting'), el('th', {}, 'Allowed'))),
      el('tbody', {}, Object.entries(ACCESS).map(([key, label]) => el('tr', {'data-access': key}, el('td', {}, label), el('td', {}, me.access[key] ? 'Yes' : 'No'))))));
  let notices = null;
  if (me.access.view_notifications) {
    const [{turned_off_types: off}] = await ctx.read([['porchlight.notifications.list', {limit: 1}]]);
    notices = el('section', {class: 'card', 'data-testid': 'my-notifications'}, cardHead('notices', 'Notifications', el('span', {class: 'muted'}, 'A type that is off reaches neither the bell nor your email')),
      el('ul', {class: 'toggle-list'}, Object.entries(NOTICE_TYPE).map(([type, label]) => el('li', {}, el('label', {}, el('input', {type: 'checkbox', role: 'switch', checked: !off.includes(type), disabled: !ctx.can('porchlight.notification.set_type'), 'data-notice-type': type,
        onchange: async e => {
          const on = e.target.checked;
          e.target.disabled = true;
          try { await ctx.write('porchlight.notification.set_type', {type, on}); ctx.toast(label + ': notifications turned ' + (on ? 'on' : 'off')); }
          catch (error) { ctx.toast(error.message, {failed: true}); }
          await ctx.refresh({keepScroll: true});
          document.querySelector(`[data-notice-type="${type}"]`)?.focus();
        }}), el('span', {}, label))))));
  }
  return {title: 'My Profile', node: el('section', {class: 'page'}, el('div', {class: 'page-head'}, el('h1', {class: 'h-small'}, 'My Profile')), details, access, notices)};
}
