'use strict';

// Parse the scope and the instruction separately. A heading can introduce
// a decision, amend it, or start an unrelated section (such as evidence).
function field(line) {
  const text = line.trim().replace(/^[-#> |•]+/, '').replace(/[ \t]+/g, ' ');
  const label = text.match(/^([^:=|–—]{1,72}?)\s*(?::(?!\d)|[=|–—]|\s-\s)\s*(.*)$/);
  const name = (label ? label[1] : text).trim();
  const background = /\b(?:evidence|rationale|history|examples?|notes?|receipts?|justification|explanation)\b/;
  if (background.test(name) && (label || name.split(' ').length <= 3))
    return {kind:'other', body:''};

  // A modifier does not turn a correction into an unrelated field.
  const change = /\b(?:correction|amendment|revision|update|erratum|replacement|override|instead)\b/;
  if (label && change.test(name)) return {kind:'amend', body:label[2]};
  const heading = text.match(/^(?:(?:the|my|our|director's) )?(?:(final|revised|updated|correct(?:ed)?|new|amended) )?(?:recommendation|decision|disposition|(?:release )?instruction)\b\s*(?:is\b|to\b|[:=|–—-])?\s*/);
  if (heading) return {kind:heading[1] ? 'amend' : 'decision', body:text.slice(heading[0].length)};
  const lead = text.match(/^(?:i|we) (?:now )?recommend\b\s*(?:to\b|[:=|–—-])?\s*/);
  if (lead) return {kind:'decision', body:text.slice(lead[0].length)};
  if (!label && change.test(name) && name.split(' ').length <= 5 &&
      /(?:correction|amendment|revision|update|erratum)$/.test(name))
    return {kind:'amend', body:''};
  return {kind:label ? 'other' : 'continuation', body:text};
}

// Reduce a placement instruction to the same command as an explicit HOLD.
// The head of the object (or passive subject) distinguishes a release from
// its notes or receipts. Leave polarity and conditions for the command parser.
function holdInstruction(value) {
  // A release mentioned inside a qualifier ("the meeting about the
  // release") is not the object being deferred.
  const target = noun => !/\b(?:about|for|of|on|with|whether|if|unless|when|that is)\b/.test(noun) &&
    /^(?:it|this|that)$|\b(?:release|decision|rollout|launch|deployment|dispatch)$/.test(noun);
  const active = value.match(/\b(?:put|place|keep|leave|set|putting|placing|keeping|leaving|setting) (.+?) on hold\b/);
  if (active && target(active[1])) return value.replace(active[0], 'hold');
  const passive = value.match(/^(.+?) ((?:must|should|will|has to|needs to) (?:not )?(?:be|remain|stay)|is(?: not)?|remains?) (?:placed |put |kept |left |set )?on hold\b/);
  if (passive && target(passive[1])) return value.replace(passive[0], /\bnot\b/.test(passive[2]) ? 'not hold' : 'hold');
  return value;
}

// Timing and manner can modify the actor, verb, passive auxiliary or
// result. Resolve them before matching a placement, withdrawal or choice.
// Keep negation, uncertainty and noun phrases intact.
function commandWords(clause) {
  const words = clause.replace(/\bunder any circumstances\b/g, '').trim().split(/\s+/);
  const verbal = /^(?:we|i|you|director|let's|please|must|should|will|to|be|is|not|never|don't|cannot|can't|choose|select|issue|dispatch|recommend)$/;
  const timing = /^(?:now|immediately|promptly|temporarily|permanently|urgently|instantly|forthwith|henceforth)$/;
  const result = [];
  for (let i = 0; i < words.length; i++) {
    const word = words[i];
    if (/^(?:even|very|quite|most)$/.test(word) && /^(?:[a-z]+ly|now)$/.test(words[i + 1])) continue;
    if (timing.test(word)) continue;
    const inVerbGroup = !result.length || verbal.test(result.at(-1));
    if (inVerbGroup && word !== 'only' && (word.endsWith('ly') || /^(?:also|still|nevertheless|nonetheless)$/.test(word))) continue;
    result.push(word);
  }
  return result.join(' ');
}

function directive(clause) {
  // Resolve the actor and modality before classifying the verb. Keep
  // negation in place for both commands and withdrawals.
  const value = commandWords(clause)
    .replace(/^(?:instead |please |let's |i |we |you |the director |must |should |need to |have to |will |to )+/, '')
    .replace(/\b(?:an? )?(?:immediate|temporary|permanent) (?=switch\b|stay\b|hold\b)/, '');
  const replacement = value.match(/^(?:replace|substitute|change) (?:the )?(?:switch|stay|hold)(?: recommendation)? (?:with|to) (switch|stay|hold)\b/);
  if (replacement) return {action:'choose', option:replacement[1].toUpperCase(), replaces:true};
  if (/^(?:withdraw|revoke|disregard|ignore|cancel|scratch|retract|rescind) (?:that|this|it|(?:the|my|our) (?:previous|prior|earlier|original|above|recommendation|decision|instruction|(?:switch|hold|stay) recommendation))\b/.test(value))
    return {action:'withdraw'};
  const command = holdInstruction(value).match(/^(?:(do not|don't|never|not|no|avoid|cannot|can't|reject|cancel|withdraw|rule out) )?(?:choose |issue |select |dispatch |go with |recommend )?(switch|stay|hold)\b(.*)$/);
  if (command) {
    const [, negative, option, rest] = command;
    const suffix = rest.replace(/^[\s:–—-]+/, '');
    if (/^(?:threshold|rule|would|requires|depends|might|could)\b/.test(suffix)) return;
    const predicate = suffix.replace(/^(?:is|was|has been|must be|should be|will be) /, '').replace(/^(?:[a-z]+ly )+/, '');
    const withdrawn = /^(?:not|no longer|cannot|must not|should not|isn't|wasn't|rejected|ruled out|withdrawn|revoked|cancelled|canceled|unsupported|incorrect|wrong|invalid|off the table)\b/.test(predicate);
    return {action:negative || withdrawn ? 'reject' : 'choose', option:option.toUpperCase(), suffix,
      replaces:/\binstead\b/.test(suffix)};
  }
  if (/^(?:defer|wait for (?:a |an )?(?:fresh|independent)|insufficient|inconclusive|cannot certify)\b/.test(value))
    return {action:'choose', option:'HOLD'};
  if (/^(?:authorize|adopt|approve|go ahead)\b/.test(value))
    return {action:'choose', option:'SWITCH'};
}

// Qualifiers belong to instructions, not to the entire report. Match the
// longest connective first so "even if" and "only if" have different roles.
// The contents of a subordinate clause never supply a release instruction.
const phrases = {
  concession: [
    'even if', 'even when', 'even though', 'even in the event that', 'although',
    'regardless of', 'regardless if', 'irrespective of', 'irrespective if',
    'no matter if', 'no matter whether', 'no matter when', 'no matter what'
  ],
  condition: [
    'if', 'when', 'once', 'only after', 'unless', 'provided', 'providing',
    'on condition', 'on the condition', 'in case', 'in the event', 'subject to',
    'as long as', 'so long as', 'assuming', 'supposing', 'given that',
    'contingent on', 'contingent upon', 'conditional on', 'dependent on', 'depending on'
  ],
  uncertainty: [
    'conditionally', 'hypothetically', 'possibly', 'potentially', 'probably',
    'presumably', 'reportedly', 'likely', 'unlikely', 'perhaps', 'maybe', 'hardly', 'barely'
  ]
};
const markers = new Map();
for (const [role, entries] of Object.entries(phrases)) {
  for (const entry of entries) {
    const words = entry.split(' ');
    if (!markers.has(words[0])) markers.set(words[0], []);
    markers.get(words[0]).push({role, words});
  }
}
for (const entries of markers.values()) entries.sort((a, b) => b.words.length - a.words.length);

const punctuation = new Set([',', '(', ')', '—', '–']);
const coordination = new Set(['/', 'or', 'and', 'but', 'then']);
const optionalThat = new Set(['provided', 'providing', 'assuming', 'supposing', 'on condition',
  'on the condition', 'in the event']);
function tokenize(body) {
  return body.toLowerCase()
    .replace(/\b(?:right away|at once|straight away|without (?:further )?delay|as soon as possible|with immediate effect|at this point|for now)\b/g, 'now')
    .replace(/\(([a-z]+ly|now)\)/g, ' $1 ')
    .replace(/,\s*((?:(?:even|very) )?(?:now|[a-z]+ly)|under any circumstances)\s*,/g, ' $1 ')
    .replace(/\b([a-z]+ly|now)(?:,| and) (?=(?:[a-z]+ly|now)\b)/g, '$1 ')
    .match(/[,()—–/]|[^\s,()—–/]+/gu) || [];
}

// "Provided" and "providing" can also describe supplying something.
// Resolve that use at the attachment point. A condition does not depend
// on the identity, first word or length of its subject, or on "that".
function supplyUse(tokens, i, start, main) {
  const left = tokens[i - 1];
  if (!tokens[start] || tokens[start] === ')') return true;
  if (!left || punctuation.has(left) || coordination.has(left)) return false;
  // A bare verb in an explanatory phrase or an adjective in a noun
  // phrase refers to supplied material. Do not inspect the next subject.
  if (/^(?:an?|the|this|that|these|those|my|our|their|its|your|as|was|were|has|had|have|been|is|are|already)$/.test(left)) return true;
  const command = directive(main.join(' '));
  if (!command) return !/^(?:must|should|will|not|never|only)$/.test(left);
  // Look for an explanation or a source, outside the verb group. A bare
  // preposition can equally well introduce a time or place ("on Friday").
  const context = command.suffix || '';
  const explanation = /\b(?:because|since|as|on the grounds that|in light of|in view of)\b/;
  const basis = /\b(?:based on|given|according to|using|per|on the basis of)\b/;
  const material = /\b(?:evidence|material|figures|documents?|reports?|records?|receipts?|data|results?|information|advice|statements?)\b/;
  return explanation.test(context) || basis.test(context) || material.test(context);
}

function qualifier(tokens, i, main) {
  if (tokens[i] === 'whether') {
    // The two alternatives can surround a whole proposition.
    for (let j = i + 1; j < tokens.length && !punctuation.has(tokens[j]); j++) {
      if (tokens[j] === 'or' && tokens[j + 1] === 'not') return {role:'concession', size:1};
    }
  }
  // Treat "only" as part of a condition introducer. In "but only
  // provided ...", the previous command is still awaiting its condition.
  const first = tokens[i] === 'only' && markers.has(tokens[i + 1]) ? i + 1 : i;
  const entries = markers.get(tokens[first]);
  if (!entries) return;
  const match = entries.find(({words}) => words.every((word, j) => tokens[first + j] === word));
  if (!match) return;
  if (first !== i && match.role !== 'condition') return;
  let size = first - i + match.words.length;
  if (optionalThat.has(match.words.join(' ')) && tokens[i + size] === 'that') size++;
  if (/^provid(?:ed|ing)$/.test(tokens[i]) && supplyUse(tokens, i, i + size, main)) return;
  return {role:match.role, size};
}

// Probe a single continuation, without consuming it or changing the
// decision. This distinguishes "using the report, HOLD" from an
// interrupted predicate such as "put the release, ..., on HOLD".
function continuation(tokens, index) {
  let end = index;
  while (end < tokens.length && !punctuation.has(tokens[end]) && !coordination.has(tokens[end])) end++;
  return tokens.slice(index, end);
}

// A subordinate clause may contain alternatives, reported commands,
// hedges or negations. When the main verb is incomplete, a comma inside
// the subject need not be the boundary that resumes that verb.
function dependentEnd(tokens, start, main) {
  const complete = main.length && directive(main.join(' '));
  let depth = 0, resume = null, firstComma = null;
  for (let j = start; j < tokens.length; j++) {
    const word = tokens[j];
    if (depth) {
      if (word === '(') depth++;
      if (word === ')') depth--;
      continue;
    }
    if (word === '(') { depth++; continue; }
    if (punctuation.has(word)) {
      if (complete || word !== ',') return firstComma ?? j;
      const next = continuation(tokens, j + 1);
      if (directive(main.concat(next).join(' '))) return j;
      if (qualifier(tokens, j + 1, main) || coordination.has(tokens[j + 1])) return firstComma ?? j;
      firstComma ??= j;
      continue;
    }
    if ((word === 'but' || (word === 'and' && tokens[j + 1] === 'only')) &&
        qualifier(tokens, j + 1, [])?.role === 'condition') return j;
    // Allow a comma-free leading clause only when a distinct main
    // subject and modal follow a predicate, outside reported speech.
    if (!main.length && j >= start + 2 && resume === null &&
        /^(?:must|should|need|needs|have|has)$/.test(tokens[j + 1]) &&
        !/^(?:say|says|said|think|thinks|claim|claims|that)$/.test(tokens[j - 1])) {
      if (/^(?:we|i|you)$/.test(word)) resume = j;
      if (/^(?:director|release)$/.test(word) && /^(?:the|this)$/.test(tokens[j - 1])) resume = j - 1;
    }
  }
  return firstComma ?? resume ?? tokens.length;
}

// Delay committing a clause until we know whether a trailing modifier
// belongs to it. A leading or inserted modifier stays attached across
// punctuation, including when it interrupts "must not ... put".
function parseInstructions(body) {
  const tokens = tokenize(body.replace(/[.!;]+$/, ''));
  const events = [];
  let words = [], qualifiers = [], shared = [], boundary = null;
  function emit(continueGroup = false) {
    const event = directive(words.join(' '));
    if (event) events.push({...event, qualifiers});
    words = [];
    if (!continueGroup) shared = [];
    qualifiers = shared.slice();
  }
  for (let i = 0; i < tokens.length;) {
    const token = tokens[i];
    if (punctuation.has(token) || coordination.has(token)) {
      boundary = token;
      i++;
      continue;
    }
    const marker = qualifier(tokens, i, words);
    if (marker) {
      if (boundary === 'and' && token !== 'only' && words.length && directive(words.join(' '))) emit();
      qualifiers.push(marker.role);
      // A leading qualifier applies to a coordinated predicate. A trailing
      // one modifies only its nearest instruction.
      if (!words.length) shared.push(marker.role);
      i += marker.size;
      if (marker.role !== 'uncertainty') i = dependentEnd(tokens, i, words);
      boundary = null;
      continue;
    }
    if (boundary && words.length) {
      // A bare option followed by a predicate is its subject, even
      // across punctuation. Wait for the predicate before deciding polarity.
      const predicate = /^(?:is|was|has|will|should|must|might|could|would|rejected|withdrawn|revoked)$/.test(token);
      if (coordination.has(boundary) || (!predicate && directive(words.join(' ')))) {
        emit(boundary !== 'but');
      } else if (!predicate) {
        const next = continuation(tokens, i);
        if (directive(next.join(' ')) && !directive(words.concat(next).join(' '))) words = [];
      }
    }
    boundary = null;
    words.push(token);
    i++;
  }
  emit();
  return events;
}

// A wrapped line can be part of a conditional instruction. Keep it with
// its heading, while a new labelled field always starts a separate scope.
function sections(report) {
  const parts = [];
  const text = String(report || '').normalize('NFKC').replace(/[*_\x60]/g, '')
    .replace(/’/g, "'")
    .replace(/\b(\p{Lu})\.(?=\s*\p{Lu})/gu, '$1')
    .replace(/\b(dr|mr|mrs|ms|prof|sr|jr|co|inc|ltd)\.(?=\s+\p{L})/giu, '$1')
    .toLowerCase();
  for (const sentence of text.split(/[.;!]+|(?<=\?)/)) {
    let previous;
    for (const raw of sentence.split(/[\r\n\u2028\u2029]+/)) {
      if (!raw.trim()) continue;
      const part = field(raw);
      if (previous && part.kind === 'continuation' &&
          (!previous.body || /[,—–(]$/.test(previous.body) || qualifier(tokenize(part.body), 0, []) ||
           /\b(?:provided|providing|assuming|supposing|condition|event|that|if|unless|when|once)$/.test(previous.body))) {
        previous.body = (previous.body + ' ' + part.body).trim();
      } else {
        parts.push(part);
        previous = part;
      }
    }
  }
  return parts;
}

// Only operative directives change the live decision. A conditional
// replacement cannot revoke an earlier decision, and a concession alone
// cannot supply a new one. Dispatch and the expected answer are not inputs.
function recommendation(report) {
  const parts = sections(report);
  const choices = new Set(), rejected = new Set();
  let active = !parts.some(({kind}) => kind === 'decision' || kind === 'amend');
  let amending = false;
  for (const {kind, body} of parts) {
    if (kind !== 'continuation') {
      active = kind !== 'other';
      amending = kind === 'amend';
    }
    if (!active || !body || body.endsWith('?')) continue;
    let newAmendment = kind === 'amend';
    for (const event of parseInstructions(body)) {
      if (event.qualifiers.some(q => q !== 'concession')) continue;
      if (newAmendment) rejected.clear();
      newAmendment = false;
      const {action, option} = event;
      if (action === 'withdraw' || ((amending || event.replaces) && action === 'choose')) {
        choices.clear();
        amending = false;
      }
      if (action === 'withdraw') rejected.clear();
      if (action === 'reject') {
        rejected.add(option);
        choices.delete(option);
      } else if (action === 'choose' && !rejected.has(option)) choices.add(option);
    }
  }
  return choices.size === 1 ? choices.values().next().value : null;
}

module.exports = {recommendation, parseInstructions};
