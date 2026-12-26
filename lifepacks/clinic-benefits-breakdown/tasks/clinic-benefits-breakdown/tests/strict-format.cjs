'use strict';
const {contract, date} = require('./field-formats.cjs');

const fieldIds = Object.keys(contract.fields);
const canonicalIds = new Map(fieldIds.map(id => [id.toLowerCase(), id]));
const dateSpelling = /^\d{2}\/\d{2}\/\d{4}$/;
const whole = /^(?:0|[1-9]\d*)$/;
const percent = /^(?:100|[1-9]?\d)%$/;
const money = /^\$(?:0|[1-9]\d*)\.\d{2}$/;
const limit = /^[1-9]\d*x per (?:Year|[1-9]\d* Month|Lifetime)(?:; per tooth)?(?:; (?:under age (?:0|[1-9]\d*)|age (?:0|[1-9]\d*) and over))?$/;
const calendarDate = s => dateSpelling.test(s) && date(s) !== null;

// Parse the shape of the actual saved document separately from the tolerant business parser.
// Spaces around cell separators belong to the table layout. Whitespace inside a value is data.
function parseRows(text, allowedHeaderRows) {
  const rows = new Map();
  const issues = [];
  let inTable = false;
  const headerRows = new Set();
  for (const [index, line] of text.split(/\r?\n/).entries()) {
    if (!line.trim()) continue;
    const parts = line.split('|');
    const token = parts[0].trim();
    const id = canonicalIds.get(token.toLowerCase());
    if (!id) {
      if (inTable || (parts.length > 1 && allowedHeaderRows && !allowedHeaderRows.has(line))) {
        issues.push({issue:'unexpected_line', line:index + 1});
      }
      if (!inTable) headerRows.add(line);
      continue;
    }
    inTable = true;
    const expectedParts = id === 'Remarks' ? 2 : 3;
    const row = {label:id === 'Remarks' ? 'Remarks' : parts[1]?.trim(), value:parts.at(-1).trim(), errors:[]};
    if (token !== id) row.errors.push('id_case');
    if (parts.length !== expectedParts) row.errors.push('row_columns');
    if (rows.has(id)) rows.get(id).errors.push('duplicate_row');
    else rows.set(id,row);
  }
  return {rows,issues,headerRows};
}

function valueIssue(id, value, values, rules, gold, equivalent) {
  const kind = contract.fields[id];
  switch (kind) {
    case 'date':
      return calendarDate(value) ? null : 'date_spelling';
    case 'history_date':
    case 'next_date':
      return value === 'None' || calendarDate(value) ? null : 'date_or_none';
    case 'date_range': {
      const pair = value.split(' to ');
      return pair.length === 2 && pair.every(calendarDate) && date(pair[0]) <= date(pair[1]) ? null : 'date_range';
    }
    case 'money':
      return money.test(value) ? null : 'dollar_amount';
    case 'percent':
      return percent.test(value) ? null : 'integer_percent';
    case 'percent_or_status':
      return percent.test(value) || ['Not stated','Not covered'].includes(value) ? null : 'percent_or_status';
    case 'age_limit':
      return whole.test(value) ? null : 'age_integer';
    case 'yes_no':
      return ['Yes','No'].includes(value) ? null : 'yes_no';
    case 'limit':
      return limit.test(value) || ['Not stated','No limit'].includes(value) ? null : 'limit_expression';
    case 'note':
      if (!Object.hasOwn(gold,id)) return value === '' ? null : 'unused_note_must_be_empty';
      return /^tooth (?:[1-9]|[12]\d|3[0-2])$/.test(value) ? null : 'tooth_note';
    case 'denial_reason': {
      // The value in the submitted Paid cell determines which representation is required.
      const paidId = 'E' + String(Number(id.slice(1)) - 1).padStart(2,'0');
      const paid = values.get(paidId)?.value;
      if (paid === 'Yes') return value === '' ? null : 'payable_reason_must_be_empty';
      if (paid === 'No') return value !== '' ? null : 'denial_reason_required';
      return null; // The invalid or missing Paid cell already fails the format gate.
    }
    case 'remarks':
      return null; // Its one-line row layout is checked by the parser; the wording is free.
    case 'identifier': {
      // The source supplies the punctuation, length and character classes; do not enforce its digits as syntax.
      const mask = s => s.replace(/\d/g,'0').replace(/[A-Z]/g,'A').replace(/[a-z]/g,'a');
      return value && mask(value) === mask(gold[id]) ? null : 'source_id_spelling';
    }
    case 'payer_text': {
      if (!value || /\s{2,}|[^\S ]/.test(value)) return 'source_label';
      if ((id === 'A10' || id === 'B10') && !/^\p{Lu}/u.test(value)) return 'source_label';
      if (id === 'A01' || id === 'A05') {
        if (value.includes(',') || !value.includes(' ')) return 'source_name_order';
        const reversed = gold[id].split(' ').reverse().join(' ');
        if (value.toLowerCase() === reversed.toLowerCase() && value !== gold[id]) return 'source_name_order';
      }
      const known = [rules.gold[id],rules.select[id]].filter(x => typeof x === 'string');
      if (known.includes(value)) return null;
      // A recognized label has one source spelling. A different fact can still have a valid text shape.
      return known.some(text => equivalent(id,value,text)) ? 'source_label' : null;
    }
    default:
      throw new Error('Missing strict formatter for '+kind);
  }
}

function strictFormat(delivery, files, rules, gold, equivalent) {
  const failures = {};
  const total = fieldIds.length;
  if (!delivery.asset_id) {
    return {pass:false,total,compliant:0,rate:null,failures,structural_errors:[{issue:'no_delivery'}]};
  }
  const bytes = (resources, id) => resources?.bundle?.blobs?.[id];
  const saved = bytes(files.resources,delivery.asset_id);
  const initial = bytes(files.initial_resources,'form-zuri');
  const template = parseRows(initial ? Buffer.from(initial,'base64').toString('utf8') : '');
  const {rows,issues} = parseRows(Buffer.from(saved,'base64').toString('utf8'),template.headerRows);
  if (template.rows.size !== total) issues.push({issue:'original_template_unavailable'});
  for (const id of fieldIds) {
    const row = rows.get(id);
    if (!row) {
      failures[id] = ['missing_row'];
      continue;
    }
    const errors = new Set(row.errors);
    if (template.rows.has(id) && template.rows.get(id).label !== row.label) errors.add('changed_label');
    const invalid = valueIssue(id,row.value,rows,rules,gold,equivalent);
    if (invalid) errors.add(invalid);
    if (errors.size) failures[id] = [...errors];
  }
  const compliant = total - Object.keys(failures).length;
  return {pass:compliant === total && issues.length === 0,total,compliant,rate:compliant / total,
    failures,structural_errors:issues};
}
module.exports = {strictFormat};
