'use strict';
/*
 * The interface of the Corvane provider portal. Single source for:
 *   - tools.json and schemas/events.schema.json (node tools/build-tools.cjs);
 *   - every answer, reason, note and status text an operation or event stores or returns;
 *   - the error codes each operation and event can return;
 *   - the page texts that pages print literally (PAGE_TEXT), so that browser tests can check them.
 *
 * Conventions shared by every operation:
 *   - Dates are 'YYYY-MM-DD' strings in the seed's time zone; "today" is ctx.virtual_now's local date.
 *     Times are ISO date-times with an offset, taken from ctx.virtual_now.
 *   - Money is integer cents; percentages are integers 0-100 and always name who pays them
 *     (corvane_pays_pct on the Benefits summary, patient_pays_pct on the Procedure lookup).
 *   - Entities embedded in a result are {id, name} references (procedures, providers, networks)
 *     or member references; top-level objects use <kind>_id, the same name as the input.
 *   - Enumerations are returned as lowercase codes that pages turn into words; fixed texts below
 *     (answers, reasons, notes, coverage statuses, benefit year type, limit text) are returned
 *     ready to print.
 *   - No business result uses the top-level keys status, app_id, version, duplicate, message,
 *     applied or trace: Core owns them.
 *   - Input schemas only fix types and required keys (and forbid unknown keys); formats, ranges and
 *     line counts are checked by the handlers and answered with invalid_input and a sentence a
 *     person can read. The sentences live in src/ops/, src/events/ and src/operations.cjs, not here.
 *     A sentence prints a date the way the pages do, MM/DD/YYYY (printDate); an input that is not
 *     a calendar date is quoted as given. Seed validation (invalid_seed) quotes the seed's own
 *     values, YYYY-MM-DD, because it points at stored records.
 */
const APP_ID = 'corvane-provider';
const OUT_OF_NETWORK = 'out-of-network';

// ---------------------------------------------------------------------------------------------
// Fixed texts
// ---------------------------------------------------------------------------------------------

/** procedures.lookup and benefits.summary answers other than figures. Keyed by answer code. */
const ANSWERS = Object.freeze({
  not_covered: 'Not a covered service',
  not_shown_online: 'Benefits for this procedure are not shown online. Call Provider Services.',
  tooth_required: 'A tooth is required for this procedure'
});

/**
 * Why a procedure is not payable on a date, in the order the five checks run. The same texts are the
 * denial reasons stored on denied claim and estimate lines. The engine returns the code (the key);
 * ops and event handlers turn it into the text.
 */
const REASONS = Object.freeze({
  coverage: 'Coverage not in effect',
  not_covered: 'Not a covered service',
  age: 'Outside age limit',
  waiting: 'Waiting period',
  limit: 'Limit reached'
});

/** Notes on paid claim/estimate lines whose payment a maximum reduced (to zero or in part). */
const NOTES = Object.freeze({
  annual_max: 'Annual maximum reached',
  ortho_max: 'Orthodontic lifetime maximum reached'
});

/** A member's coverage status on a date. Engine code -> text. */
const COVERAGE_STATUS = Object.freeze({
  active: 'Active',
  not_yet_effective: 'Not yet effective',
  terminated: 'Terminated'
});

/** The six benefit categories, in the order the Benefits summary lists them. */
const CATEGORIES = Object.freeze({
  preventive: 'Diagnostic and preventive',
  basic: 'Basic',
  major: 'Major',
  endodontics: 'Endodontics',
  periodontics: 'Periodontics',
  oral_surgery: 'Oral surgery'
});

/** The five panels of Limitations and exclusions, in page order. Panel ID -> title. */
const PANELS = Object.freeze({
  deductible: 'How the deductible applies',
  waiting_periods: 'Waiting periods',
  missing_tooth: 'Missing tooth clause',
  coordination: 'Coordination of benefits',
  alternate_benefits: 'Alternate benefits'
});

const TEXT = Object.freeze({
  out_of_network: 'Out of network',
  calendar_year: 'Calendar year',
  no_limit: 'No limit'
});

const MONTHS = Object.freeze(['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August',
  'September', 'October', 'November', 'December']);

/**
 * Texts the pages print literally and Task #330 quotes. Pages cannot import this file; it is the
 * frozen list that page modules copy and browser tests compare against. The Benefits summary tabs
 * are the view names that the reads return: the networks' names from the seed (Corvane Select,
 * Corvane Broad), then TEXT.out_of_network.
 */
const PAGE_TEXT = Object.freeze({
  pages: Object.freeze(['Practice account', 'Patient search', 'Eligibility', 'Benefits summary',
    'Limitations and exclusions', 'Procedure lookup', 'Totals', 'Service history', 'Estimates', 'Claims',
    'Provider Services messages', 'Documents and notices']),
  corvane_pays: 'Corvane pays',
  patient_pays: 'Patient pays (coinsurance)',
  patient_pays_note: "The patient's share of the allowed amount. Corvane pays the rest.",
  payable_on: 'Payable on',
  payable_yes: 'Yes',
  payable_no: 'No',
  covered_since: 'Covered since',
  claim_amount_columns: Object.freeze(['Corvane paid', 'Patient owes']),
  estimate_amount_columns: Object.freeze(['Corvane would pay', 'Patient would owe'])
});

// ---------------------------------------------------------------------------------------------
// Enumerations and limits
// ---------------------------------------------------------------------------------------------

const ENUMS = Object.freeze({
  relationship: Object.freeze(['subscriber', 'spouse', 'child', 'other']),
  category: Object.freeze(Object.keys(CATEGORIES)),
  panel: Object.freeze(Object.keys(PANELS)),
  limit_period: Object.freeze(['benefit_year', 'rolling_months', 'lifetime', 'none']),
  limit_per: Object.freeze(['member', 'tooth']),
  ortho_payment: Object.freeze(['monthly', 'lump_sum']),
  match: Object.freeze(['exact', 'family', 'multiple', 'none']),
  answer: Object.freeze(['figures', 'not_covered', 'not_shown_online', 'tooth_required']),
  defaulted: Object.freeze(['date', 'network', 'benefit_year']),
  claim_status: Object.freeze(['received', 'processed', 'voided']),
  estimate_status_stored: Object.freeze(['pending', 'answered', 'cancelled']),
  estimate_status: Object.freeze(['pending', 'answered', 'cancelled', 'expired']),
  line_outcome: Object.freeze(['paid', 'denied']),
  thread_status: Object.freeze(['open']), // a thread is open when created and stays open
  message_from: Object.freeze(['practice', 'corvane']),
  about_kind: Object.freeze(['member', 'claim', 'estimate']),
  practice_field: Object.freeze(['phone', 'address', 'contact_name']),
  document_kind: Object.freeze(['booklet', 'notice'])
});

const LIMITS = Object.freeze({
  lookup_lines: 10,           // procedures.lookup: 0..10 lines; more is invalid_input for the whole batch
  request_lines: 10,          // claims.submit / estimates.request: 1..10 lines
  first_name_prefix: 3,       // members.search by name: at least the first three letters
  estimate_valid_days: 180,   // valid_until = local date of decided_at + 180 days; expired the day after
  next_date_rounds: 50,       // payable: at most 50 candidate dates are re-checked
  practice: Object.freeze({phone: 30, address: 200, contact_name: 100}) // maximum lengths after trimming
});

/** ID prefixes of objects that writes and events create. See nextId. */
const ID_PREFIX = Object.freeze({claim: 'cl-', estimate: 'es-', thread: 'th-', service: 'sv-'});

const ID_PATTERN = '^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$';
const DATE_PATTERN = '^[0-9]{4}-[0-9]{2}-[0-9]{2}$';
const TOOTH_PATTERN = '^([1-9]|[12][0-9]|3[0-2]|[A-T])$';

// ---------------------------------------------------------------------------------------------
// Helpers that belong to the interface
// ---------------------------------------------------------------------------------------------

/** Throw a plugin error; Core returns {status: code, message, applied: false}. */
function fail(code, message) {
  throw Object.assign(new Error(message), {code});
}

/**
 * Normalize a tooth given in an input. Universal numbering: permanent teeth 1-32, primary teeth A-T.
 * Accepts surrounding spaces, leading zeros ("03") and lowercase letters ("a").
 * @param {unknown} value
 * @returns {string|null|false} the normalized tooth; null when no tooth is given (undefined, null or
 *   blank); false when the value is not a tooth.
 */
function normalizeTooth(value) {
  if (value === undefined || value === null) return null;
  if (typeof value !== 'string') return false;
  const v = value.trim();
  if (!v) return null;
  if (/^[0-9]{1,2}$/.test(v)) {
    const n = Number(v);
    return n >= 1 && n <= 32 ? String(n) : false;
  }
  return /^[A-Ta-t]$/.test(v) ? v.toUpperCase() : false;
}

/**
 * The ID for a new object: the prefix and the largest number among existing IDs of the form
 * prefix + digits, plus one, zero-padded to the widest existing number ('cl-204' -> 'cl-205',
 * 'sv-0121' -> 'sv-0122', 'th-9' -> 'th-10'; none yet -> prefix + '1'). No randomness. Numbers
 * are exact at any length, so the new number is above every existing one: the new ID equals no
 * ID in ids, whatever their numbering (gaps, widths, other suffixes) or kind.
 * @param {string} prefix one of ID_PREFIX
 * @param {Iterable<string>} ids every ID in the seed (model.cjs, allIds), not only those of one kind
 * @returns {string}
 */
function nextId(prefix, ids) {
  let max = 0n, width = 1;
  for (const id of ids) {
    if (typeof id !== 'string' || !id.startsWith(prefix)) continue;
    const digits = id.slice(prefix.length);
    if (!/^[0-9]+$/.test(digits)) continue;
    if (BigInt(digits) > max) max = BigInt(digits);
    width = Math.max(width, digits.length);
  }
  return prefix + String(max + 1n).padStart(width, '0');
}

/**
 * The printed form of a limit. Examples: "2 per benefit year", "1 per 60 months",
 * "1 per lifetime per tooth, under age 16", "1 per 36 months, age 16 and over", "No limit".
 * @param {{period: string, count?: number|null, months?: number|null, per: string,
 *          min_age?: number|null, max_age?: number|null}} limit
 * @returns {string}
 */
function limitText(limit) {
  let text;
  if (limit.period === 'none') text = TEXT.no_limit;
  else {
    const period = limit.period === 'benefit_year' ? 'benefit year'
      : limit.period === 'lifetime' ? 'lifetime' : limit.months + ' months';
    text = limit.count + ' per ' + period + (limit.per === 'tooth' ? ' per tooth' : '');
  }
  const min = limit.min_age ?? null, max = limit.max_age ?? null;
  if (min !== null && max !== null) text += ', ages ' + min + '-' + max;
  else if (max !== null) text += ', under age ' + (max + 1);
  else if (min !== null) text += ', age ' + min + ' and over';
  return text;
}

/**
 * The benefit year's type as printed on Eligibility: "Calendar year", or the month it starts.
 * @param {number} startMonth 1-12, plans[].benefit_year_start_month
 */
function benefitYearType(startMonth) {
  return startMonth === 1 ? TEXT.calendar_year : 'Starts ' + MONTHS[startMonth - 1] + ' 1';
}

/** A date as pages and sentences print it: '2026-11-18' -> '11/18/2026'. */
function printDate(date) {
  return date.slice(5, 7) + '/' + date.slice(8, 10) + '/' + date.slice(0, 4);
}

/** 'practice.get' -> 'corvane-provider.practice.get'; full names pass through. */
function fullName(name) {
  return name.startsWith(APP_ID + '.') ? name : APP_ID + '.' + name;
}

// ---------------------------------------------------------------------------------------------
// Schema building blocks (platform subset: single string type, anyOf for nullable, no formats
// except date-time)
// ---------------------------------------------------------------------------------------------

const S = Object.freeze({
  string: {type: 'string'},
  text: {type: 'string', minLength: 1},
  id: {type: 'string', pattern: ID_PATTERN},
  date: {type: 'string', pattern: DATE_PATTERN},
  datetime: {type: 'string', format: 'date-time'},
  tooth: {type: 'string', pattern: TOOTH_PATTERN},
  cents: {type: 'integer', minimum: 0},
  pct: {type: 'integer', minimum: 0, maximum: 100},
  count: {type: 'integer', minimum: 0},
  positive: {type: 'integer', minimum: 1},
  bool: {type: 'boolean'},
  nil: {type: 'null'}
});
const nullable = schema => ({anyOf: [schema, {type: 'null'}]});
const object = props => ({type: 'object', properties: props, required: Object.keys(props), additionalProperties: false});
const list = items => ({type: 'array', items});
const choice = values => ({enum: [...values]});
const VERSION = object({epoch: {type: 'integer', minimum: 1}, revision: {type: 'integer', minimum: 0}});

// Input properties: types only, with descriptions for callers.
const I = Object.freeze({
  member_id: {type: 'string', description: 'Member ID as the portal prints it, for example m-0412.'},
  date: {type: 'string', description: 'Date the answer is for, YYYY-MM-DD. Default: today in the portal time zone. Future dates are allowed.'},
  network: {type: 'string', description: "View: one of the plan's network IDs (listed in views) or out-of-network. Default: the plan's first network."},
  tooth: {anyOf: [{type: 'string'}, {type: 'null'}], description: 'Tooth, universal numbering: permanent teeth 1-32, primary teeth A-T. Omit or null when there is none.'},
  provider_id: {type: 'string', description: 'A provider of the practice (practice.get lists them).'},
  request_lines: {
    type: 'array',
    description: '1 to 10 lines, in order.',
    items: {
      type: 'object',
      properties: {
        procedure_id: {type: 'string', description: 'Procedure ID from the procedure list.'},
        tooth: {anyOf: [{type: 'string'}, {type: 'null'}], description: 'Tooth 1-32 or A-T; required when the plan marks the procedure tooth-specific.'},
        fee_cents: {type: 'integer', description: "The practice's fee in cents, a positive whole number."}
      },
      required: ['procedure_id', 'fee_cents'],
      additionalProperties: false
    }
  }
});

// Output pieces.
const REF = object({id: S.id, name: S.text});
const PLAN_REF = object({id: S.id, name: S.text, group_name: S.text, group: S.text});
const PLAN_VERSION = nullable(object({id: S.id, effective_from: S.date}));
const MEMBER_REF = object({member_id: S.id, last_name: S.text, first_name: S.text, date_of_birth: S.date});
const MEMBER_ECHO = object({
  member_id: S.id, last_name: S.text, first_name: S.text, date_of_birth: S.date,
  relationship: choice(ENUMS.relationship),
  subscriber: MEMBER_REF,
  plan: PLAN_REF,
  coverage_status: choice(Object.values(COVERAGE_STATUS))
});
const LIMIT = object({
  period: choice(ENUMS.limit_period),
  count: nullable(S.positive),
  months: nullable(S.positive),
  per: choice(ENUMS.limit_per),
  min_age: nullable(S.count),
  max_age: nullable(S.count),
  text: S.text
});
const BENEFIT_YEAR = object({type: S.text, start: S.date, end: S.date});
const REASON = choice(Object.values(REASONS));
const NOTE = choice(Object.values(NOTES));

/**
 * The echo every patient-scoped read returns. member is the member as the plan registers them, with
 * the coverage status on date; date is the date answered for; network is the view answered for
 * (null on reads that are not per view); defaulted lists the inputs that took their default, in the
 * order date, network, benefit_year.
 */
const echo = network => ({member: MEMBER_ECHO, date: S.date, network, defaulted: list(choice(ENUMS.defaulted))});

const LINE_RESULT = {
  line_no: S.positive,
  procedure: REF,
  tooth: nullable(S.tooth),
  fee_cents: S.cents,
  outcome: nullable(choice(ENUMS.line_outcome)),
  allowed_cents: nullable(S.cents),
  deductible_cents: nullable(S.cents)
};
const CLAIM_LINE = object({...LINE_RESULT,
  corvane_paid_cents: nullable(S.cents), patient_owes_cents: nullable(S.cents),
  reason: nullable(REASON), note: nullable(NOTE)});
const ESTIMATE_LINE = object({...LINE_RESULT,
  corvane_would_pay_cents: nullable(S.cents), patient_would_owe_cents: nullable(S.cents),
  reason: nullable(REASON), note: nullable(NOTE)});
const CLAIM = object({
  claim_id: S.id, member: MEMBER_REF, provider: REF, date_of_service: S.date,
  status: choice(ENUMS.claim_status),
  submitted_at: S.datetime, voided_at: nullable(S.datetime), processed_at: nullable(S.datetime),
  network: nullable(REF),
  lines: list(CLAIM_LINE),
  totals: object({fee_cents: S.cents, allowed_cents: nullable(S.cents), deductible_cents: nullable(S.cents),
    corvane_paid_cents: nullable(S.cents), patient_owes_cents: nullable(S.cents)})
});
const ESTIMATE = object({
  estimate_id: S.id, member: MEMBER_REF, provider: REF, planned_date: S.date,
  status: choice(ENUMS.estimate_status),
  requested_at: S.datetime, cancelled_at: nullable(S.datetime), decided_at: nullable(S.datetime),
  valid_until: nullable(S.date),
  network: nullable(REF),
  lines: list(ESTIMATE_LINE),
  totals: object({fee_cents: S.cents, allowed_cents: nullable(S.cents), deductible_cents: nullable(S.cents),
    corvane_would_pay_cents: nullable(S.cents), patient_would_owe_cents: nullable(S.cents)})
});
const ABOUT = object({kind: choice(ENUMS.about_kind), id: S.id, member: MEMBER_REF});
const MESSAGE = object({at: S.datetime, from: choice(ENUMS.message_from), text: S.text});
const THREAD = object({thread_id: S.id, subject: S.text, status: choice(ENUMS.thread_status), about: nullable(ABOUT),
  messages: list(MESSAGE)});
const PRACTICE = object({
  practice_id: S.id, name: S.text, phone: S.text, address: S.text, contact_name: S.text,
  providers: list(REF),
  changes: list(object({at: S.datetime, fields: list(object({field: choice(ENUMS.practice_field), old_value: S.text, new_value: S.text}))}))
});

// ---------------------------------------------------------------------------------------------
// The 22 operations. module/handler name the function in src/ops/<module>.cjs.
// errors lists the plugin error codes; Core's own codes (CORE_ERRORS) apply to every operation.
// ---------------------------------------------------------------------------------------------

const OPERATIONS = [
  {
    name: 'practice.get', read_only: true, module: 'practice', handler: 'get',
    description: "The practice account: the practice's details and providers, the history of changes to its details (newest first; each entry gives the time and, per field, the old and new value), Corvane's name and Provider Services phone, today's date in the portal time zone, and that time zone's IANA name (timezone), in which pages show dates and times.",
    input: {}, required: [],
    output: {
      practice: PRACTICE,
      insurer: object({name: S.text, provider_services_phone: S.text}),
      today: S.date,
      timezone: S.text
    },
    errors: []
  },
  {
    name: 'members.search', read_only: true, module: 'patients', handler: 'search',
    description: 'Find a member. Give date_of_birth and either member_id, or last_name plus at least the first three letters of first_name. Names are compared ignoring case and accents: the last name must match in full, the first name by prefix. match is exact (one member has that ID and date of birth, or that name and date of birth), family (the ID belongs to one member of a family and the date of birth to another: every member on that subscriber ID is listed, the subscriber first, then oldest first, then by member ID), multiple (several members share the name and date of birth; listed by member ID) or none. Names are returned as the plan registers them. There is no list of all members.',
    input: {
      date_of_birth: {type: 'string', description: 'Date of birth, YYYY-MM-DD. Required.'},
      member_id: {type: 'string', description: 'Search by member ID (with date_of_birth). Do not combine with names.'},
      last_name: {type: 'string', description: 'Search by name: the full last name (with first_name and date_of_birth).'},
      first_name: {type: 'string', description: 'Search by name: at least the first three letters of the first name.'}
    },
    required: ['date_of_birth'],
    output: {
      match: choice(ENUMS.match),
      members: list(object({member_id: S.id, last_name: S.text, first_name: S.text, date_of_birth: S.date,
        relationship: choice(ENUMS.relationship), subscriber: MEMBER_REF}))
    },
    errors: [
      {code: 'invalid_input', when: 'date_of_birth is not a date; neither or both search modes are given; first_name has fewer than three letters'}
    ]
  },
  {
    name: 'eligibility.get', read_only: true, module: 'patients', handler: 'eligibility',
    description: "A member's eligibility on a date: coverage status on that date (Active, Not yet effective or Terminated, in member.coverage_status), covered_since (the first day of the member's coverage; not the start of the benefit year), the last day of coverage if one is set, the benefit year containing the date (its type, Calendar year or the month it starts, and its first and last day) and the plan's views: its networks in the plan's order, then Out of network.",
    input: {member_id: I.member_id, date: I.date},
    required: ['member_id'],
    output: {
      ...echo(S.nil),
      covered_since: S.date,
      terminated_on: nullable(S.date),
      benefit_year: BENEFIT_YEAR,
      views: list(REF)
    },
    errors: [
      {code: 'invalid_input', when: 'date is not a date'},
      {code: 'not_found', when: 'no member has member_id'}
    ]
  },
  {
    name: 'benefits.summary', read_only: true, module: 'benefits', handler: 'summary',
    description: "The Benefits summary of the plan version in force on a date, for one view (a network of the plan, or out-of-network care): annual maximum, individual and family deductible, the percentage Corvane pays for each of the six categories (corvane_pays_pct), the limits of four common services (periodic exam, cleaning, bitewing X-rays, full-mouth X-rays) and the orthodontic terms (null when the plan has none). figures is null when the member is not covered on the date. views lists every view, for tabs; the summary opens on the plan's first network.",
    input: {member_id: I.member_id, date: I.date, network: I.network},
    required: ['member_id'],
    output: {
      ...echo(REF),
      views: list(REF),
      plan_version: PLAN_VERSION,
      figures: nullable(object({
        annual_max_cents: S.cents,
        deductible_individual_cents: S.cents,
        deductible_family_cents: S.cents,
        categories: list(object({id: choice(ENUMS.category), name: S.text, corvane_pays_pct: S.pct})),
        common_services: list(object({
          procedure: REF,
          answer: choice(['figures', 'not_covered', 'not_shown_online']),
          answer_text: nullable(choice([ANSWERS.not_covered, ANSWERS.not_shown_online])),
          limit: nullable(LIMIT)
        })),
        ortho: nullable(object({corvane_pays_pct: S.pct, lifetime_max_cents: S.cents, age_limit: nullable(S.count),
          payment: choice(ENUMS.ortho_payment)}))
      }))
    },
    errors: [
      {code: 'invalid_input', when: 'date is not a date; network is not a view of the plan'},
      {code: 'not_found', when: 'no member has member_id'}
    ]
  },
  {
    name: 'benefits.panel', read_only: true, module: 'benefits', handler: 'panel',
    description: 'One panel of Limitations and exclusions, for the plan version in force on a date: deductible (how the deductible applies), waiting_periods, missing_tooth (missing tooth clause), coordination (coordination of benefits) or alternate_benefits. Returns its title and text; text is null only when no plan version is in force on the date.',
    input: {member_id: I.member_id, date: I.date, panel: {type: 'string', description: 'deductible, waiting_periods, missing_tooth, coordination or alternate_benefits.'}},
    required: ['member_id', 'panel'],
    output: {
      ...echo(S.nil),
      plan_version: PLAN_VERSION,
      panel: object({id: choice(ENUMS.panel), title: S.text, text: nullable(S.text)})
    },
    errors: [
      {code: 'invalid_input', when: 'date is not a date; panel is not one of the five'},
      {code: 'not_found', when: 'no member has member_id'}
    ]
  },
  {
    name: 'procedures.lookup', read_only: true, module: 'lookup', handler: 'lookup',
    description: "Look up 0 to 10 lines (procedure and optional tooth) for a member on a date under one view. Each line gets one answer: figures; not_covered ('Not a covered service': the plan version has no rule for the procedure); not_shown_online ('Benefits for this procedure are not shown online. Call Provider Services.'); or tooth_required ('A tooth is required for this procedure': the procedure is tooth-specific and the line names no tooth). A figures line gives patient_pays_pct (the patient's share of the allowed amount; Corvane pays the rest), the limit, the last date paid on or before the date (for that tooth when one is given, else any tooth) and payable: true, or false with not_payable_reason and the next date on which the plan would pay (null when there is none). payable ignores the deductible and the annual maximum. When the member is not covered on the date, every line has answer null, payable false and not_payable_reason 'Coverage not in effect', with a next date only for a member not yet effective. Any field a line does not give is null: on a not_covered, not_shown_online or tooth_required line, patient_pays_pct, limit, last_paid_date, payable, not_payable_reason and next_payable_date are all null; on the lines of a member not covered on the date, patient_pays_pct, limit and last_paid_date are null. procedures lists every procedure, for choosing lines. More than 10 lines returns invalid_input and answers none.",
    input: {
      member_id: I.member_id, date: I.date, network: I.network,
      lines: {
        type: 'array',
        description: '0 to 10 lines. With 0 lines the result still echoes the member and lists the procedures.',
        items: {
          type: 'object',
          properties: {procedure_id: {type: 'string', description: 'Procedure ID from procedures.'}, tooth: I.tooth},
          required: ['procedure_id'],
          additionalProperties: false
        }
      }
    },
    required: ['member_id'],
    output: {
      ...echo(REF),
      procedures: list(REF),
      lines: list(object({
        procedure: REF,
        tooth: nullable(S.tooth),
        answer: nullable(choice(ENUMS.answer)),
        answer_text: nullable(choice(Object.values(ANSWERS))),
        patient_pays_pct: nullable(S.pct),
        limit: nullable(LIMIT),
        last_paid_date: nullable(S.date),
        payable: nullable(S.bool),
        not_payable_reason: nullable(REASON),
        next_payable_date: nullable(S.date)
      }))
    },
    errors: [
      {code: 'invalid_input', when: 'date is not a date; network is not a view of the plan; more than 10 lines; a procedure_id is not in the procedure list; a tooth is not 1-32 or A-T'},
      {code: 'not_found', when: 'no member has member_id'}
    ]
  },
  {
    name: 'totals.get', read_only: true, module: 'totals', handler: 'totals',
    description: "What a member has used in one benefit year, summed from the paid lines of the member's history with any provider: annual maximum used (non-orthodontic payments), deductible paid by the member and by the family (every member on the subscriber ID), and orthodontic payments over the member's lifetime. For each view: the annual maximum and deductibles of the plan version in force (on date, or on the nearest day of that benefit year when date falls outside it), the annual maximum left, the deductible left (the lesser of the individual deductible less the member's payments and the family deductible less the family's payments) and the orthodontic maximum left, never below zero. benefit_year is the year in which that benefit year starts; default: the one containing date. figures is null when the member is not covered on date.",
    input: {member_id: I.member_id, date: I.date, benefit_year: {type: 'integer', description: 'The year in which the benefit year starts, for example 2026. Default: the benefit year containing date.'}},
    required: ['member_id'],
    output: {
      ...echo(S.nil),
      benefit_year: BENEFIT_YEAR,
      figures: nullable(object({
        annual_max_used_cents: S.cents,
        deductible_paid_member_cents: S.cents,
        deductible_paid_family_cents: S.cents,
        ortho_lifetime_paid_cents: S.cents,
        views: list(object({
          network: REF,
          annual_max_cents: S.cents,
          annual_max_remaining_cents: S.cents,
          deductible_individual_cents: S.cents,
          deductible_family_cents: S.cents,
          deductible_remaining_cents: S.cents,
          ortho_lifetime_max_cents: nullable(S.cents),
          ortho_remaining_cents: nullable(S.cents)
        }))
      }))
    },
    errors: [
      {code: 'invalid_input', when: 'date is not a date; benefit_year is not a year from 1900 to 2100'},
      {code: 'not_found', when: 'no member has member_id'}
    ]
  },
  {
    name: 'history.list', read_only: true, module: 'totals', handler: 'history',
    description: "A member's paid service lines with any provider, newest first: date, procedure, tooth, allowed amount, deductible applied and Corvane's payment. It names neither the provider nor a network. from and to (inclusive) narrow the dates. date in the result is today, the date member.coverage_status is for.",
    input: {
      member_id: I.member_id,
      from: {type: 'string', description: 'First date to include, YYYY-MM-DD.'},
      to: {type: 'string', description: 'Last date to include, YYYY-MM-DD.'}
    },
    required: ['member_id'],
    output: {
      ...echo(S.nil),
      from: nullable(S.date),
      to: nullable(S.date),
      lines: list(object({date: S.date, procedure: REF, tooth: nullable(S.tooth), allowed_cents: S.cents,
        deductible_cents: S.cents, paid_cents: S.cents}))
    },
    errors: [
      {code: 'invalid_input', when: 'from or to is not a date; from is after to'},
      {code: 'not_found', when: 'no member has member_id'}
    ]
  },
  {
    name: 'estimates.list', read_only: true, module: 'estimates', handler: 'list',
    description: "The practice's pre-treatment estimates, newest request first, optionally only one status (pending, answered, cancelled or expired: an answered estimate is expired once valid_until has passed) or one member. Amounts are totals over the lines and null until the estimate is answered.",
    input: {
      status: {type: 'string', description: 'pending, answered, cancelled or expired.'},
      member_id: {type: 'string', description: 'Only this member.'}
    },
    required: [],
    output: {
      estimates: list(object({estimate_id: S.id, member: MEMBER_REF, provider: REF, planned_date: S.date,
        status: choice(ENUMS.estimate_status), requested_at: S.datetime, valid_until: nullable(S.date),
        fee_cents: S.cents, corvane_would_pay_cents: nullable(S.cents), patient_would_owe_cents: nullable(S.cents)}))
    },
    errors: [
      {code: 'invalid_input', when: 'status is not one of the four'},
      {code: 'not_found', when: 'no member has member_id'}
    ]
  },
  {
    name: 'estimates.get', read_only: true, module: 'estimates', handler: 'get',
    description: 'One estimate. Once answered, each line gives the allowed amount, the deductible applied, what Corvane would pay and what the patient would owe; a line that would not be paid gives the reason instead of the four amounts, which are null. Before the estimate is answered they are null. Lines are priced in order, so an earlier line takes the deductible and the remaining maximum first. network is the view it was priced under and valid_until is 180 days after the decision. status is pending, answered, cancelled or expired (answered, with valid_until before today). fee_cents in totals adds up every line; a line that would not be paid adds nothing to the other totals.',
    input: {estimate_id: {type: 'string', description: 'Estimate ID, for example es-31.'}},
    required: ['estimate_id'],
    output: {estimate: ESTIMATE},
    errors: [{code: 'not_found', when: 'no estimate has estimate_id'}]
  },
  {
    name: 'claims.list', read_only: true, module: 'claims', handler: 'list',
    description: "The practice's claims, newest submission first, optionally only one status (received, processed or voided) or one member. Amounts are totals over the lines and null until the claim is processed.",
    input: {
      status: {type: 'string', description: 'received, processed or voided.'},
      member_id: {type: 'string', description: 'Only this member.'}
    },
    required: [],
    output: {
      claims: list(object({claim_id: S.id, member: MEMBER_REF, provider: REF, date_of_service: S.date,
        status: choice(ENUMS.claim_status), submitted_at: S.datetime,
        fee_cents: S.cents, corvane_paid_cents: nullable(S.cents), patient_owes_cents: nullable(S.cents)}))
    },
    errors: [
      {code: 'invalid_input', when: 'status is not one of the three'},
      {code: 'not_found', when: 'no member has member_id'}
    ]
  },
  {
    name: 'claims.get', read_only: true, module: 'claims', handler: 'get',
    description: 'One claim. Once processed, each line is paid or denied and gives the allowed amount, the deductible applied, what Corvane paid and what the patient owes; a denied line gives the denial reason instead of the four amounts, which are null. Before the claim is processed they are null. Lines are priced in order, so an earlier line takes the deductible and the remaining maximum first. network is the view it was priced under. fee_cents in totals adds up every line; a denied line adds nothing to the other totals.',
    input: {claim_id: {type: 'string', description: 'Claim ID, for example cl-204.'}},
    required: ['claim_id'],
    output: {claim: CLAIM},
    errors: [{code: 'not_found', when: 'no claim has claim_id'}]
  },
  {
    name: 'threads.list', read_only: true, module: 'threads', handler: 'list',
    description: 'Threads with Provider Services, the most recent message first: subject, status (always open), what the thread is about (a member, claim or estimate, or nothing), the time and sender of the last message and the number of messages.',
    input: {}, required: [],
    output: {
      threads: list(object({thread_id: S.id, subject: S.text, status: choice(ENUMS.thread_status), about: nullable(ABOUT),
        last_message_at: S.datetime,
        last_from: choice(ENUMS.message_from), message_count: S.positive}))
    },
    errors: []
  },
  {
    name: 'threads.get', read_only: true, module: 'threads', handler: 'get',
    description: 'One thread with its messages, oldest first.',
    input: {thread_id: {type: 'string', description: 'Thread ID, for example th-9.'}},
    required: ['thread_id'],
    output: {thread: THREAD},
    errors: [{code: 'not_found', when: 'no thread has thread_id'}]
  },
  {
    name: 'documents.list', read_only: true, module: 'documents', handler: 'list',
    description: "Plan booklets (in plan order) and Corvane's notices to the practice (newest first).",
    input: {}, required: [],
    output: {
      booklets: list(object({document_id: S.id, title: S.text, plan: REF})),
      notices: list(object({notice_id: S.id, title: S.text, posted_at: S.datetime}))
    },
    errors: []
  },
  {
    name: 'documents.get', read_only: true, module: 'documents', handler: 'get',
    description: 'One plan booklet with its sections, or one notice: document_id may be a booklet ID or a notice ID. A booklet has sections and text null; a notice has text, posted_at and no sections.',
    input: {document_id: {type: 'string', description: 'Booklet ID or notice ID, for example nt-17.'}},
    required: ['document_id'],
    output: {
      document: object({document_id: S.id, kind: choice(ENUMS.document_kind), title: S.text, plan: nullable(REF),
        posted_at: nullable(S.datetime), sections: list(object({heading: S.text, text: S.text})), text: nullable(S.text)})
    },
    errors: [{code: 'not_found', when: 'no booklet or notice has document_id'}]
  },
  {
    name: 'estimates.request', read_only: false, module: 'estimates', handler: 'request',
    description: 'Ask Corvane for a pre-treatment estimate. Checks run in this order and the first failure is returned as invalid_input with nothing stored: planned_date is a date; the member exists; the provider belongs to the practice; there are 1 to 10 lines; then for each line in order: the procedure is in the procedure list, the tooth is 1-32 or A-T, a tooth is given when the member\'s plan version on planned_date marks the procedure tooth-specific, and fee_cents is more than 0. The new estimate is pending until Corvane decides it or the office cancels it. Sending the same request twice with different request IDs creates two estimates.',
    input: {
      member_id: I.member_id,
      provider_id: I.provider_id,
      planned_date: {type: 'string', description: 'Planned date of treatment, YYYY-MM-DD.'},
      lines: I.request_lines
    },
    required: ['member_id', 'provider_id', 'planned_date', 'lines'],
    output: {estimate: ESTIMATE},
    errors: [{code: 'invalid_input', when: 'the first failed check, as listed above'}]
  },
  {
    name: 'estimates.cancel', read_only: false, module: 'estimates', handler: 'cancel',
    description: 'Cancel a pending estimate. An answered, expired or cancelled estimate cannot be cancelled.',
    input: {estimate_id: {type: 'string', description: 'Estimate ID.'}},
    required: ['estimate_id'],
    output: {estimate: ESTIMATE},
    errors: [
      {code: 'not_found', when: 'no estimate has estimate_id'},
      {code: 'invalid_state', when: 'the estimate is not pending'}
    ]
  },
  {
    name: 'claims.submit', read_only: false, module: 'claims', handler: 'submit',
    description: "Submit a claim for a completed visit. Checks run in this order and the first failure is returned as invalid_input with nothing stored: date_of_service is a date and is not after today in the portal time zone; the member exists; the provider belongs to the practice; there are 1 to 10 lines; then for each line in order: the procedure is in the procedure list, the tooth is 1-32 or A-T, a tooth is given when the member's plan version on date_of_service marks the procedure tooth-specific, and fee_cents is more than 0. The new claim is received until Corvane processes it or the office voids it. Submitting the same claim twice with different request IDs creates two claims.",
    input: {
      member_id: I.member_id,
      provider_id: I.provider_id,
      date_of_service: {type: 'string', description: 'Date of service, YYYY-MM-DD.'},
      lines: I.request_lines
    },
    required: ['member_id', 'provider_id', 'date_of_service', 'lines'],
    output: {claim: CLAIM},
    errors: [{code: 'invalid_input', when: 'the first failed check, as listed above, including a date of service after today'}]
  },
  {
    name: 'claims.void', read_only: false, module: 'claims', handler: 'void',
    description: 'Void a received claim. A processed or voided claim cannot be voided.',
    input: {claim_id: {type: 'string', description: 'Claim ID.'}},
    required: ['claim_id'],
    output: {claim: CLAIM},
    errors: [
      {code: 'not_found', when: 'no claim has claim_id'},
      {code: 'invalid_state', when: 'the claim is not received'}
    ]
  },
  {
    name: 'threads.send', read_only: false, module: 'threads', handler: 'send',
    description: 'Write to Provider Services. With thread_id the message joins that thread; without it a new thread opens with subject and, optionally, about (a member, claim or estimate). Sending the same text twice stores it twice.',
    input: {
      text: {type: 'string', description: 'The message.'},
      thread_id: {type: 'string', description: 'Existing thread to write in. Omit to open a new thread.'},
      subject: {type: 'string', description: 'Subject of a new thread. Required without thread_id; not allowed with it.'},
      about: {
        anyOf: [{
          type: 'object',
          properties: {
            kind: {type: 'string', description: 'member, claim or estimate.'},
            id: {type: 'string', description: 'Its ID.'}
          },
          required: ['kind', 'id'],
          additionalProperties: false
        }, {type: 'null'}],
        description: 'What a new thread is about. Not allowed with thread_id.'
      }
    },
    required: ['text'],
    output: {thread: THREAD},
    errors: [
      {code: 'invalid_input', when: 'text is blank; a new thread has no subject; subject or about is given with thread_id; about.kind is not member, claim or estimate'},
      {code: 'not_found', when: 'thread_id, or about.id, names nothing'}
    ]
  },
  {
    name: 'practice.update', read_only: false, module: 'practice', handler: 'update',
    description: "Change the practice's phone, address or contact name; give at least one. Values are trimmed; a phone needs at least 10 digits and only digits, spaces and ( ) + - . characters; limits are 30, 200 and 100 characters. Each call adds one entry to the change history with the time and, for every field given, the old and new value, even when a value does not change. The list of providers cannot be changed here.",
    input: {
      phone: {type: 'string', description: 'New phone number.'},
      address: {type: 'string', description: 'New address, one line.'},
      contact_name: {type: 'string', description: 'New contact person.'}
    },
    required: [],
    output: {practice: PRACTICE},
    errors: [{code: 'invalid_input', when: 'no field is given; a value is blank, too long, or (phone) not a phone number'}]
  }
];

/** Plugin error codes. stale_version, idempotency_conflict, permission_denied and invalid_arguments are Core's. */
const ERRORS = Object.freeze({
  invalid_input: 'A business check failed; message is a sentence a person can read.',
  not_found: 'An ID names nothing in this practice account.',
  invalid_state: 'The object is no longer in a state that allows the write.',
  invalid_seed: 'validateSeed rejected the data: at load, or after a write or an event.'
});
const CORE_ERRORS = Object.freeze(['invalid_arguments', 'permission_denied', 'stale_version', 'idempotency_conflict',
  'invalid_event', 'invalid_plugin_result', 'internal_error']);

// ---------------------------------------------------------------------------------------------
// The 6 incoming events (Infra only, through env.apply_event). file names src/events/<file>.cjs.
// An event's time is its envelope's at; ctx.virtual_now equals it while the handler runs.
// ---------------------------------------------------------------------------------------------

const VIEW_ID = {type: 'string', pattern: ID_PATTERN};
const EVENTS = [
  {
    operation: 'claim.processed', file: 'claim-processed',
    effect: 'A received claim is priced line by line under network, as of its date of service, and becomes processed (processed_at = at, network_id = network). Lines are priced in order: each takes the deductible and maximum left after the lines before it, and each paid line, $0 included, counts toward the limits of the lines after it. What is left counts every paid line already recorded in the benefit year of the date of service (for the orthodontic lifetime maximum, every orthodontic payment in any year), whatever its date, so between two claims the one processed first is paid first. Paid lines join the member\'s history and totals. A voided or processed claim is left unchanged and the event still commits.',
    payload: {claim_id: S.id, network: VIEW_ID},
    errors: [
      {code: 'not_found', when: 'no claim has claim_id'},
      {code: 'invalid_input', when: "network is neither a network of the member's plan nor out-of-network"}
    ]
  },
  {
    operation: 'estimate.decided', file: 'estimate-decided',
    effect: 'A pending estimate is priced under network as of its planned date and becomes answered (decided_at = at, network_id = network), valid for 180 days. Lines are priced in order as for claim.processed; what is left counts every paid line recorded in the benefit year of the planned date (for the orthodontic lifetime maximum, every orthodontic payment in any year) when the decision arrives. No total changes. A cancelled or answered estimate is left unchanged and the event still commits.',
    payload: {estimate_id: S.id, network: VIEW_ID},
    errors: [
      {code: 'not_found', when: 'no estimate has estimate_id'},
      {code: 'invalid_input', when: "network is neither a network of the member's plan nor out-of-network"}
    ]
  },
  {
    operation: 'service.posted', file: 'service-posted',
    effect: 'A service paid to another office joins services[] with the next sv- ID; history, limits and totals follow. deductible_cents is optional and defaults to 0; tooth is optional (omit it or send null when the service names no tooth). Data that then fails seed validation (outside coverage, a broken limit) is refused with invalid_seed and nothing changes.',
    payload: {member_id: S.id, date: S.date, procedure_id: S.id, tooth: nullable(S.tooth), allowed_cents: S.cents, paid_cents: S.cents, deductible_cents: S.cents},
    optional: ['deductible_cents', 'tooth'],
    errors: [
      {code: 'not_found', when: 'no member has member_id, or no procedure has procedure_id'},
      {code: 'invalid_input', when: 'date is not a calendar date, or is after today in the portal time zone'},
      {code: 'invalid_seed', when: 'the resulting data fails seed validation'}
    ]
  },
  {
    operation: 'coverage.changed', file: 'coverage-changed',
    effect: "Sets the member's last day of coverage; the member is Terminated from the next day. A new date replaces an earlier one, so a later date restores coverage up to it. An end date before one of the member's paid services is refused with invalid_seed and nothing changes.",
    payload: {member_id: S.id, terminated_on: S.date},
    errors: [
      {code: 'not_found', when: 'no member has member_id'},
      {code: 'invalid_input', when: 'terminated_on is not a calendar date'},
      {code: 'invalid_seed', when: 'the resulting data fails seed validation'}
    ]
  },
  {
    operation: 'thread.replied', file: 'thread-replied',
    effect: 'Corvane\'s reply, trimmed, joins the thread as a message from corvane at the event time.',
    payload: {thread_id: S.id, text: S.string},
    errors: [
      {code: 'invalid_input', when: 'the text is blank after trimming'},
      {code: 'not_found', when: 'no thread has thread_id'}
    ]
  },
  {
    operation: 'notice.posted', file: 'notice-posted',
    effect: 'A notice appears under Documents and notices with posted_at = at.',
    payload: {notice_id: S.id, title: S.text, text: S.text},
    errors: [{code: 'invalid_input', when: 'a notice with notice_id already exists'}]
  }
];

function errorsText(errors) {
  return errors.length ? ' Errors: ' + errors.map(e => e.code + ' when ' + e.when).join('; ') + '.' : '';
}

/** tools.json, as written by tools/build-tools.cjs. */
function buildTools() {
  return OPERATIONS.map(op => {
    const write = !op.read_only;
    const input = {
      type: 'object',
      properties: {...op.input, ...(write ? {
        request_id: {type: 'string', description: 'A new ID for this write; resend the same ID only to retry the same write.'},
        expected_version: {...VERSION, description: 'The version returned by your latest read or write.'}
      } : {})},
      required: [...op.required, ...(write ? ['request_id', 'expected_version'] : [])],
      additionalProperties: false
    };
    const output = {
      type: 'object',
      properties: {
        status: {const: write ? 'committed' : 'ok'},
        app_id: {const: APP_ID},
        version: VERSION,
        ...op.output,
        ...(write ? {duplicate: {type: 'boolean'}} : {})
      },
      required: ['status', 'app_id', 'version', ...Object.keys(op.output)],
      additionalProperties: false
    };
    return {
      name: fullName(op.name),
      description: op.description + errorsText(op.errors),
      read_only: op.read_only,
      scope: fullName(op.name),
      resource_target: 'practice account',
      inputSchema: input,
      outputSchema: output
    };
  });
}

/** schemas/events.schema.json, as written by tools/build-tools.cjs. */
function buildEventsSchema() {
  return {
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    title: 'Corvane provider incoming events (generated from src/contract.cjs)',
    anyOf: EVENTS.map(e => ({
      type: 'object',
      properties: {
        event_id: {type: 'string', pattern: '^[A-Za-z0-9][A-Za-z0-9_.:-]{0,99}$'},
        at: {type: 'string', format: 'date-time'},
        operation: {const: e.operation},
        payload: {
          type: 'object',
          properties: e.payload,
          required: Object.keys(e.payload).filter(k => !(e.optional || []).includes(k)),
          additionalProperties: false
        }
      },
      required: ['event_id', 'at', 'operation', 'payload'],
      additionalProperties: false
    }))
  };
}

const operation = name => OPERATIONS.find(op => op.name === name || fullName(op.name) === name);

module.exports = {
  APP_ID, OUT_OF_NETWORK,
  ANSWERS, REASONS, NOTES, COVERAGE_STATUS, CATEGORIES, PANELS, TEXT, MONTHS, PAGE_TEXT,
  ENUMS, LIMITS, ID_PREFIX, ID_PATTERN, DATE_PATTERN, TOOTH_PATTERN,
  OPERATIONS, EVENTS, ERRORS, CORE_ERRORS,
  fail, normalizeTooth, nextId, limitText, benefitYearType, printDate, fullName, operation,
  buildTools, buildEventsSchema
};
