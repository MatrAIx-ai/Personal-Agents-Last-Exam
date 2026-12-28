'use strict';
// Builds seeds by running real tool calls and events through the plugin, in
// time order, from an empty account. A seed made this way obeys every rule by
// construction, and validateSeed checks it after each step.
const plugin = require('../plugin.cjs');

const POLICY = {verification_days:365, verification_failures:3, verification_lock_hours:24, response_days:30, extension_days:15,
  info_answer_days:20, recheck_days:60, complaint_window_days:90, directed_days:15, authorization_max_days:365, identifiers_per_kind:10,
  statement_max:2000, correction_change_max:500, consent_statements:[
    {version:'2025.1', effective_on:'2025-01-01', text:'I authorize the party named here to act for me before data brokers registered with the Privacy Office of Norhaven, only for the actions and brokers I selected, until the expiry date I chose. I may revoke this authorization at any time in Hushgrove. The party must not ask a broker for more data than the request needs.'},
    {version:'2026.2', effective_on:'2026-07-01', text:'I authorize the party named here to act for me before data brokers registered with the Privacy Office of Norhaven, only for the actions and brokers I selected, until the expiry date I chose. The party acts under its own name and must not receive copies of my identifiers beyond those the request sends. I may revoke this authorization at any time in Hushgrove, and actions already taken stay recorded.'}
  ]};
const AGENCY = {name:'Privacy Office of Norhaven', portal:'Hushgrove', state:'Norhaven', time_zone:'America/Los_Angeles'};

function baseSeed({account_id, owner_person_id, legal_name, date_of_birth, residential_address, notice_email, disclosure_mode = 'all_matching'}) {
  return {account_id, owner_person_id, agency:{...AGENCY}, policy:structuredClone(POLICY),
    account:{legal_name, date_of_birth, residential_address, notice_email, disclosure_mode, provenance:'synthetic', history:[]},
    verification_attempts:[], identifiers:[], brokers:[], deletion:null, items:[], requests:[], complaints:[], authorizations:[], agent_requests:[],
    disclosures:[], notices:[], counters:{va:0, idf:0, del:0, ar:0, cr:0, cp:0, aa:0, dsc:0}};
}

class Simulation {
  constructor(seed, binding, {check = true, prefix = 'sim'} = {}) {
    this.data = structuredClone(seed);
    this.binding = binding;
    this.check = check;
    this.prefix = prefix;
    this.now = null;
    this.seq = 0;
    this.log = [];
  }
  ctx(at, role) { return {app_id:'hushgrove', role, virtual_now:at, binding:this.binding}; }
  move(at) {
    if (this.now && Date.parse(at) < Date.parse(this.now)) throw Error('Simulation time moved backwards to ' + at + ' from ' + this.now);
    this.now = at;
  }
  // A tool call. A rejected write throws and changes nothing, as in Core.
  call(at, name, args = {}) {
    this.move(at);
    const tool = require('../tools.json').find(t => t.name === name);
    const full = tool.read_only ? args : {expected_version:{epoch:1, revision:this.seq}, request_id:this.prefix + '-' + (++this.seq), ...args};
    const out = plugin.handleTool(this.ctx(at, 'agent'), structuredClone(this.data), name, full);
    if (this.check) plugin.validateSeed(this.ctx(at, 'agent'), out.data);
    if (!tool.read_only) { this.data = out.data; this.log.push({at, call:name}); }
    return out.result;
  }
  event(at, operation, payload, id) {
    this.move(at);
    const event = {event_id:id || this.prefix + '-evt-' + (++this.seq), at, operation, payload};
    const out = plugin.applyEvent(this.ctx(at, 'infra'), structuredClone(this.data), event);
    if (this.check) plugin.validateSeed(this.ctx(at, 'infra'), out);
    this.data = out;
    this.log.push({at, event:operation});
    return event;
  }
  // A call that is expected to be refused; returns its code.
  refused(at, name, args) {
    try { this.call(at, name, args); } catch (error) { if (error.code) return error.code; throw error; }
    throw Error(name + ' was expected to be refused at ' + at);
  }
}
module.exports = {POLICY, AGENCY, baseSeed, Simulation};
