'use strict';
// Schema helpers and record shapes that several areas share. Enumerations come from
// the App's own modules, so the contracts and the handlers cannot drift apart.
const model = require('../../src/core/items.cjs');
const {MATCHES} = require('../../src/domains.cjs');
const {DEVICES} = require('../../src/core/org-events.cjs');

const ID = {type:'string', pattern:'^[A-Za-z0-9][A-Za-z0-9_.:-]{0,99}$'};
const kindId = kind => ({type:'string', pattern:'^' + kind + '-[1-9][0-9]{0,8}$'});
const str = (min = 1, max = 200) => ({type:'string', minLength:min, maxLength:max});
const any = {type:'string'};
const dt = {type:'string', format:'date-time'};
const date = {type:'string', pattern:'^[0-9]{4}-[0-9]{2}-[0-9]{2}$'};
const int = (minimum, maximum) => ({type:'integer', ...(minimum === undefined ? {} : {minimum}), ...(maximum === undefined ? {} : {maximum})});
const bool = {type:'boolean'};
const nul = schema => ({anyOf:[schema, {type:'null'}]});
const arr = (items, extra = {}) => ({type:'array', items, ...extra});
const obj = (properties, required = Object.keys(properties)) => ({type:'object', properties, required, additionalProperties:false});
const en = (...values) => ({enum:values});
const email = {type:'string', minLength:3, maxLength:256, pattern:'^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$'};
const uuid = {type:'string', pattern:'^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'};
const version = obj({epoch:int(1), revision:int(0)});
const deviceType = en(...Object.keys(DEVICES));
const loose = {type:'object'};

// Money is kept in US cents, as whole numbers.
const paymentMethod = {oneOf:[
  obj({type:{const:'card'}, brand:nul(str(1, 40)), last4:{type:'string', pattern:'^[0-9]{4}$'}, exp_month:int(1, 12), exp_year:int(2000, 2100)}),
  obj({type:{const:'bank_account'}, bank_name:str(1, 100), last4:{type:'string', pattern:'^[0-9]{4}$'}, verified:bool}),
  obj({type:{const:'paypal'}, email})]};
// A synthetic test card as the payment forms take it.
const paymentInput = obj({card_number:any, exp_month:{type:'integer'}, exp_year:{type:'integer'}, security_code:any, country:any, postal_code:any},
  ['card_number', 'exp_month', 'exp_year', 'security_code', 'country', 'postal_code']);
// An organization's billing address, as "Add billing address" takes it. Seeds may leave it out,
// because a billing record made before the address existed has none.
const billingAddress = obj({country:{type:'string', pattern:'^[A-Z]{2}$'}, postal_code:str(1, 20), line1:nul(str(1, 100)), line2:nul(str(1, 100)),
  city:nul(str(1, 100)), state:nul(str(1, 100)), tax_id:nul(str(1, 40))});
const billing = obj({payment_method:nul(paymentMethod), credit_cents:int(0),
  invoices:arr(obj({id:kindId('invoice'), number:str(1, 40), date:dt, amount_cents:int(0), status:en('paid', 'unpaid'), description:str(1, 200)})),
  transactions:arr(obj({id:kindId('transaction'), date:dt, type:en('charge', 'refund', 'credit'), amount_cents:int(0), method:str(1, 100), refunded:bool})),
  address:nul(billingAddress)}, ['payment_method', 'credit_cents', 'invoices', 'transactions']);

// Item content: the parts a revision records.
const text = (max = 1000) => nul(str(1, max));
const uri = obj({uri:str(1, 10000), match:nul(en(...MATCHES))});
const linkedIds = [...new Set(Object.values(model.LINKABLE).flat())];
const field = obj({name:str(1, 1000), value:nul(str(0, 10000)), type:en(...model.FIELD_TYPES), linked_id:nul(en(...linkedIds))});
const login = obj({username:text(), password:text(), totp:text(), uris:arr(uri, {maxItems:100}), password_revision_date:nul(dt),
  fido2_credentials:arr(obj({credential_id:str(1, 200), rp_id:str(1, 253), user_name:nul(str(1, 200)), created_at:dt}))});
const card = obj({cardholder_name:text(), brand:nul(en(...model.CARD_BRANDS)), number:text(), exp_month:nul({type:'string', pattern:'^(1[0-2]|[1-9])$'}),
  exp_year:nul({type:'string', pattern:'^[0-9]{4}$'}), code:text()});
const identity = obj({...Object.fromEntries(model.KEYS.identity.map(k => [k, text()])), title:nul(en(...model.IDENTITY_TITLES))});
const sshKey = obj({private_key:str(1, 20000), public_key:str(1, 20000), fingerprint:str(1, 200)});
const content = {name:str(1, 1000), notes:nul(str(1, 10000)), fields:arr(field, {maxItems:200}), login:nul(login), card:nul(card),
  identity:nul(identity), ssh_key:nul(sshKey)};
const itemType = en(...model.TYPES);

// Tool input for item content, partial where an update allows it.
const blockInput = (keys, extra = {}) => obj({...Object.fromEntries(keys.map(k => [k, nul(any)])), ...extra}, []);
const uriInput = arr(obj({uri:any, match:nul(any)}, ['uri']), {maxItems:100});
const fieldInput = arr(obj({name:any, value:nul(any), type:any, linked_id:nul(any)}, ['name', 'type']), {maxItems:200});
const contentInput = {name:any, notes:nul(any), fields:fieldInput,
  login:blockInput(model.KEYS.login, {uris:uriInput, fido2_credentials:arr(obj({credential_id:any}, ['credential_id']))}),
  card:blockInput(model.KEYS.card), identity:blockInput(model.KEYS.identity), ssh_key:blockInput(model.KEYS.ssh_key)};

function tool(name, read_only, description, input, output, required = []) {
  const inputSchema = read_only ? obj(input, required) :
    obj({expected_version:version, request_id:ID, ...input}, ['expected_version', 'request_id', ...required]);
  // Core sets the top-level status, so App results name their record statuses differently.
  const out = obj({status:{const:read_only ? 'ok' : 'committed'}, app_id:{const:'keyhollow'}, version, ...output});
  if (!read_only) out.properties.duplicate = {const:true};
  return {name, description, read_only, scope:name, resource_target:'bound account', inputSchema, outputSchema:out};
}
const envelope = (operation, payload) => obj({event_id:ID, at:dt, operation:{const:operation}, payload});
const message = {message:any};
module.exports = {ID, kindId, str, any, dt, date, int, bool, nul, arr, obj, en, email, uuid, version, deviceType, loose, paymentMethod, paymentInput, billing, billingAddress,
  field, login, card, identity, sshKey, content, itemType, contentInput, uriInput, fieldInput, tool, envelope, message};
