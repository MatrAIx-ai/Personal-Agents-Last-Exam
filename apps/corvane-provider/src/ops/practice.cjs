'use strict';
/*
 * Practice account: practice.get and practice.update. Every handler in src/ops/ has the signature
 * (ctx, data, args) -> {data, result}; reads return data unchanged.
 */
const {fail, LIMITS} = require('../contract.cjs');
const {today} = require('./shared.cjs');

const FIELDS = ['phone', 'address', 'contact_name'];
const LABELS = {phone: 'Phone', address: 'Address', contact_name: 'Contact name'};

function practiceResult(practice) {
  return {
    practice_id: practice.id,
    name: practice.name,
    phone: practice.phone,
    address: practice.address,
    contact_name: practice.contact_name,
    providers: practice.providers.map(p => ({id: p.id, name: p.name})),
    changes: practice.changes.slice().reverse().map(c => ({at: c.at, fields: c.fields.map(f => ({...f}))}))
  };
}

function get(ctx, data) {
  return {
    data,
    result: {
      practice: practiceResult(data.practice),
      insurer: {name: data.insurer.name, provider_services_phone: data.insurer.provider_services_phone},
      today: today(ctx, data),
      timezone: data.timezone
    }
  };
}

const isPhone = value => /^[0-9 ()+.-]+$/.test(value) && value.replace(/[^0-9]/g, '').length >= 10;

function update(ctx, data, args) {
  const given = FIELDS.filter(field => args[field] !== undefined);
  if (!given.length) fail('invalid_input', 'Give at least one of phone, address or contact name.');
  const values = {};
  for (const field of given) {
    const value = args[field].trim();
    if (!value) fail('invalid_input', LABELS[field] + ' cannot be blank.');
    if (value.length > LIMITS.practice[field]) {
      fail('invalid_input', LABELS[field] + ' can be at most ' + LIMITS.practice[field] + ' characters long.');
    }
    if (field === 'phone' && !isPhone(value)) {
      fail('invalid_input', 'Phone needs at least 10 digits and may contain only digits, spaces and ( ) + - . characters.');
    }
    values[field] = value;
  }
  const practice = data.practice;
  practice.changes.push({
    at: ctx.virtual_now,
    fields: given.map(field => ({field, old_value: practice[field], new_value: values[field]}))
  });
  for (const field of given) practice[field] = values[field];
  return {data, result: {practice: practiceResult(practice)}};
}

module.exports = {get, update};
