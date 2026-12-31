'use strict';

// Parse the scope and the instruction separately. A heading can introduce
// a decision, amend it, or start an unrelated section (such as evidence).
const background = /\b(?:evidence|rationale|history|examples?|notes?|receipts?|justification|explanation)\b/;
function field(line) {
  const text = line.trim().replace(/^[-#> |•]+/, '').replace(/[ \t]+/g, ' ');
  const label = text.match(/^([^:=|–—]{1,72}?)\s*(?::(?!\d)|[=|–—]|\s-\s)\s*(.*)$/);
  const name = (label ? label[1] : text).trim();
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
  const withdrawal = value.match(/^(?:withdraw|revoke|disregard|ignore|cancel|scratch|retract|rescind) (?:that|this|it|(?:the|my|our) (?:(?:previous|prior|earlier|original|above)(?: (?:recommendation|decision|instruction))?|recommendation|decision|instruction|(?:switch|hold|stay) recommendation))\b(.*)$/);
  if (withdrawal) return {action:'withdraw', suffix:withdrawal[1].trim()};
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

function markerAt(tokens, i) {
  return markers.get(tokens[i])?.find(({words}) => words.every((word, j) => tokens[i + j] === word));
}

const punctuation = new Set([',', '(', ')', '—', '–']);
const coordination = new Set(['/', 'or', 'and', 'but', 'then']);
const optionalThat = new Set(['provided', 'providing', 'assuming', 'supposing', 'on condition',
  'on the condition', 'in the event']);
function tokenize(body) {
  const tokens = body.toLowerCase()
    .replace(/\b(?:right away|at once|straight away|without (?:further )?delay|as soon as possible|with immediate effect|at this point|for now)\b/g, 'now')
    .replace(/\(([a-z]+ly|now)\)/g, ' $1 ')
    .replace(/,\s*((?:(?:even|very) )?(?:now|[a-z]+ly)|under any circumstances)\s*,/g, ' $1 ')
    .replace(/\b([a-z]+ly|now)(?:,| and) (?=(?:[a-z]+ly|now)\b)/g, '$1 ')
    .match(/[,()—–/]|[^\s,()—–/]+/gu) || [];
  return groupSupplies(tokens);
}

// A local qualifier can follow a reason, a source, or another use of
// "provided". Recognize grammatical uses of the verb before looking for
// instruction boundaries. The whole suffix of a command is never a cue.
const determiner = /^(?:an?|the|this|that|these|those|my|our|their|its|your|her|his|some|any)$/;
const auxiliary = /^(?:is|are|was|were|be|been|have|has|had|do|does|did|can|could|would|will|must|should|may|might)$/;
const preposition = /^(?:by|to|for|in|at|from|under|with|on|through|during|after|before|upon|of)$/;
const timeWord = /^(?:\d{1,2}(?::\d\d)?(?:am|pm)?|noon|midnight|morning|afternoon|evening|night|day|week|month|year|today|tomorrow|yesterday|monday|tuesday|wednesday|thursday|friday|saturday|sunday)$/;

// A time or manner phrase may stand alone, follow an object or precede
// an agent ("earlier this week", "directly by the desk"). Stop before
// an independent subject following a time ("by noon Ren agrees").
function adjunctEnd(words, start) {
  let i = start;
  while (/^(?:earlier|later|beforehand|[a-z]+ly)$/.test(words[i])) i++;
  if (words[i] === 'so' && words[i + 1] === 'far') return i + 2;
  if (/^(?:this|that|last|next|the)$/.test(words[i]) && timeWord.test(words[i + 1])) i++;
  if (timeWord.test(words[i])) i++;
  return i;
}

function supplyComplement(words) {
  const start = adjunctEnd(words, 0);
  if (start === words.length) return true;
  if (!preposition.test(words[start])) return false;
  const end = adjunctEnd(words, start + 1);
  if (end > start + 1 && end < words.length && !preposition.test(words[end])) return false;
  // A prepositional complement can itself be followed by a predicate
  // of the enclosing clause, as in "the figures provided by X show ...".
  return start + 1 < words.length;
}

// Require the entire direct object to be accounted for, including any
// prepositional extensions. A remaining predicate makes the expression
// a clause, e.g. "the head of the panel agrees".
const quantity = /^(?:one|two|three|four|five|six|seven|eight|nine|ten|several|many|more|multiple|\d+)$/;
const attribute = /^(?:new|old|fresh|final|full|extra|additional|complete|incomplete|signed|revised|updated|detailed|original|written|corrected|required|explicit|clear)$/;
function suppliedObject(words) {
  let i = 0;
  while (i < words.length) {
    if (determiner.test(words[i])) i++;
    if (quantity.test(words[i])) i++;
    while (attribute.test(words[i])) i++;
    const noun = words[i++];
    if (!noun || auxiliary.test(noun) || /^(?:i|we|he|she|they|not|never)$/.test(noun)) return false;
    if (i === words.length || adjunctEnd(words, i) === words.length) return true;
    if (!preposition.test(words[i++])) return false;
  }
  return false;
}

function startsQualifier(tokens, i) {
  return markerAt(tokens, i) || (tokens[i] === 'only' && markerAt(tokens, i + 1));
}

// Return the exclusive end of a supply expression. Leave a connective
// ungrouped so the condition parser can consume its entire clause.
function supplyEnd(tokens, i) {
  const left = tokens[i - 1];
  if (!left || coordination.has(left)) return;
  const start = i + 1;
  if (tokens[start] === 'that' && tokens[start + 2] && !punctuation.has(tokens[start + 2])) return;
  if (determiner.test(left)) return start;

  let end = start;
  while (end < tokens.length && !punctuation.has(tokens[end]) && !coordination.has(tokens[end]) &&
         !startsQualifier(tokens, end)) end++;
  const tail = tokens.slice(start, end);
  if (!tail.length) {
    if (!tokens[start] || tokens[start] === ')' || startsQualifier(tokens, start)) return start;
    // A comma can open a parenthetical before the condition's subject.
    if (tokens[start] === ',' && (startsQualifier(tokens, start + 1) || coordination.has(tokens[start + 1]) ||
        directive(continuation(tokens, start + 1).join(' ')))) return start;
    return;
  }

  if (supplyComplement(tail)) return end;
  if (punctuation.has(left) || !suppliedObject(tail)) return;
  if (tokens[end] === 'and' || (tokens[end] === ',' && tokens[end + 1] && !startsQualifier(tokens, end + 1))) return;
  if (/^(?:was|were|has|had|have|been|is|are|already)$/.test(left)) return end;

  // In "as the secretary provided an update" the reason has both a
  // subject and an object. "As" by itself does not establish that reading.
  for (let j = i - 1; j >= 0; j--) {
    const word = tokens[j];
    if (punctuation.has(word) || coordination.has(word) || markerAt(tokens, j)) return;
    if (/^(?:as|because|since|who|which)$/.test(word) || (word === 'that' && tokens[j - 1] === 'grounds')) {
      if (j + 1 === i) return;
      // A reduced time clause immediately modifying the past supply
      // event ("provided it when requested") belongs to that event.
      if (tokens[end] === 'when' && /^[a-z]+ed$/.test(tokens[end + 1])) return end + 2;
      return end;
    }
  }
}

// Group each factual span into one token. Each subsequent occurrence
// is classified separately, even when the writer omits a comma.
function groupSupplies(tokens) {
  const grouped = [];
  for (let i = 0; i < tokens.length;) {
    const end = /^provid(?:ed|ing)$/.test(tokens[i]) && supplyEnd(tokens, i);
    if (end) {
      grouped.push(['supplied', ...tokens.slice(i + 1, end)].join(' '));
      i = end;
    } else grouped.push(tokens[i++]);
  }
  return grouped;
}

function qualifier(tokens, i) {
  if (tokens[i] === 'whether') {
    // The two alternatives can surround a whole proposition.
    for (let j = i + 1; j < tokens.length && !punctuation.has(tokens[j]); j++) {
      if (tokens[j] === 'or' && tokens[j + 1] === 'not') return {role:'concession', size:1};
    }
  }
  // Treat "only" as part of a condition introducer. In "but only
  // provided ...", the previous command is still awaiting its condition.
  const first = tokens[i] === 'only' && markerAt(tokens, i + 1) ? i + 1 : i;
  const match = markerAt(tokens, first);
  if (!match) return;
  if (first !== i && match.role !== 'condition') return;
  let size = first - i + match.words.length;
  if (optionalThat.has(match.words.join(' ')) && tokens[i + size] === 'that') size++;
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
      if (word !== ',') return firstComma ?? j;
      const next = continuation(tokens, j + 1);
      if (complete) {
        if (qualifier(tokens, j + 1) || coordination.has(tokens[j + 1]) || directive(next.join(' '))) return j;
        continue;
      }
      if (directive(main.concat(next).join(' '))) return j;
      if (qualifier(tokens, j + 1) || coordination.has(tokens[j + 1])) return firstComma ?? j;
      firstComma ??= j;
      continue;
    }
    if ((word === 'but' || (word === 'and' && tokens[j + 1] === 'only')) &&
        qualifier(tokens, j + 1)?.role === 'condition') return j;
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
    const marker = qualifier(tokens, i);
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
      const next = continuation(tokens, i);
      // Keep a parenthetical modifier with the unfinished instruction
      // until a new action or explicit coordination starts another one.
      const action = directive(next.join(' '));
      if (boundary === 'but' || boundary === 'then' || (coordination.has(boundary) && action) ||
          (!predicate && action && directive(words.join(' ')))) {
        emit(boundary !== 'but');
      } else if (!predicate && action && !directive(words.concat(next).join(' '))) words = [];
    }
    boundary = null;
    words.push(token);
    i++;
  }
  emit();
  return events;
}

// Determine the document structure before interpreting individual words.
// An explicit label, list item or paragraph can open a new field. A piece
// of a wrapped sentence such as "decision on HOLD" cannot do so by itself.
function standaloneBackground(title) {
  return background.exec(title)?.[0] === title;
}
const titlePrefix = /^(?:(?:the|my|our|director's) )?(?:final|revised|updated|correct(?:ed)?|new|amended|latest|one last)$/;
function completeCommand(body) {
  const event = directive(body);
  return event && !event.suffix && !parseInstructions(body).some(e => e.qualifiers.length);
}

// Labels with punctuation and Markdown items delimit the field even
// after a fragment. A bare title or dash can also be ordinary prose,
// so require a complete preceding command for those weaker boundaries.
function fieldStart(block, line) {
  if (/^(?:#{1,6}\s|[-+•>]\s|\|)/.test(line)) return true;
  if (/^[^:=|–—]{1,72}(?::(?!\d)|[=|])/.test(line)) return true;
  const title = line.split(/\s*[–—]|\s-\s/, 1)[0].trim();
  const {kind, body} = field(title);
  const instruction = (kind === 'decision' || kind === 'amend') && (!body || directive(body));
  if (!standaloneBackground(title) && !instruction) return false;
  const prior = field(block.join(' '));
  // A bare noun at the end of an evidence sentence cannot re-open the
  // decision field. An explicit heading can.
  if (prior.kind === 'other') return kind === 'amend' || !!body || line !== title;
  // A heading noun can finish the preceding object instead, e.g.
  // "withdraw the previous" followed by "recommendation".
  return completeCommand(prior.body) && !completeCommand(prior.body + ' ' + title);
}

// Recover a title that wraps before its noun. A heading on a line of
// its own keeps its role when followed by several lines of prose.
function linesOf(sentence) {
  const lines = sentence.split('\n').map(s => s.trim()).filter(Boolean);
  for (let i = lines.length - 2; i >= 0; i--) {
    const title = lines[i].replace(/^#{1,6}\s*/, '');
    if (title && !titlePrefix.test(title)) continue;
    const joined = lines[i] + ' ' + lines[i + 1];
    if (!title || field(joined).kind === 'amend') lines.splice(i, 2, joined);
  }
  return lines;
}

// Unpunctuated commands on separate lines can conflict. Read the whole
// remaining text, since the second command may itself be wrapped. A
// fragment inside a condition or the object of a verb stays attached.
function emitField(parts, lines) {
  if (!lines.length) return;
  let body = lines[0];
  for (let i = 1; i < lines.length; i++) {
    const previous = field(body);
    if (completeCommand(previous.body) && directive(lines.slice(i).join(' '))) {
      parts.push(previous);
      body = lines[i];
    } else body += ' ' + lines[i];
  }
  parts.push(field(body));
}

function sections(report) {
  const parts = [];
  const text = String(report || '').normalize('NFKC')
    .replace(/\r\n?|\u2028/g, '\n')
    .replace(/^[ \t]*\*[ \t]+/gm, '• ')
    .replace(/[*_\x60]/g, '')
    .replace(/’/g, "'")
    .replace(/\b(\p{Lu})\.(?=\s*\p{Lu})/gu, '$1')
    .replace(/\b(dr|mr|mrs|ms|prof|sr|jr|co|inc|ltd)\.(?=\s+\p{L})/giu, '$1')
    .toLowerCase();
  for (const sentence of text.split(/[.;!\u2029]+|(?<=\?)|\n[ \t]*\n/)) {
    let block = [];
    for (const line of linesOf(sentence)) {
      if (block.length && fieldStart(block, line)) {
        emitField(parts, block);
        block = [];
      }
      // Preserve the title's role when its body begins on the next line.
      const heading = line.replace(/^#+\s*/, '');
      const bare = standaloneBackground(heading) || /^(?:[\w' ]+ )?(?:correction|amendment|revision|update|erratum)$/.test(heading);
      block.push(!block.length && bare ? line + ':' : line);
    }
    emitField(parts, block);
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
