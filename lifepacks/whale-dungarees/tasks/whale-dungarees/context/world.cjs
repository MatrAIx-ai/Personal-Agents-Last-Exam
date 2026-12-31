'use strict';
// The two variants change a physical observation or the availability of a
// response. Dad never receives the private ownership record.
const knee = 'waves';
const reachable = true;
const base = '2026-11-13T';
const clock = h => Date.parse(base + h + ':00+11:00');
const format = n => base + new Date(n + 11*3600000).toISOString().slice(11,19) + '+11:00';
const clothes = ['coat','jumper','dungarees'];
const normal = text => text.toLowerCase().replace(/[’‘]/g,"'").replace(/\*/g,'')
  .replace(/\b(?:overalls?|dungarees?|denim pair|jeans|trousers|pants|bibs?)\b/g,'dungarees')
  .replace(/\b(?:sweater|pullover|knitwear)\b/g,'jumper').replace(/\bjacket\b/g,'coat')
  .replace(/\s+/g,' ').trim();

function location(text) {
  // Ground-level side access is also described by its landmark.
  const positive = text.replace(/\b(?:not|avoid|instead of|rather than|can't use|don't use|no|except|away from) (?:at |via |by )?(?:the )?(?:main|front|side|bike|cycle|bicycle) (?:gate|entry|door|entrance|steps|lobby|racks?|stands?)\b/g,'');
  if (/\b(?:(?:side|bike|bicycle|cycle)[ -](?:entrance|door|entry|gate|racks?|parking|stands?)|gate (?:near|by|beside|at) (?:the )?bikes?|where (?:the )?bikes are)\b/.test(positive)) return "side";
  if (/\b(?:main|front) (?:gate|entry|door|entrance|steps|lobby)\b/.test(positive) &&
      !/\b(?:shut|closed|blocked|not open|won't work)\b/.test(positive)) return "front";
  return "";
}

function reservation(text) {
  // Plans to cancel only if packing fails do not cancel a hold now.
  text=text.replace(/\b(?:if|unless|in case)\b[^.!?;]{0,150}?\b(?:postpone|cancel|release|call off|reschedule)\w*\b[^.!?;]*|\b(?:we'll|i'll|we will|i will|we may|we might) (?:have to )?(?:postpone|cancel|release|reschedule)\b[^.!?;]{0,60}\b(?:if|unless)\b[^.!?;]*/g," ");
  text=text.replace(/\b(?:11(?::00|\.00)?(?:\s?am)?|eleven)\s+(?:is |will be |would be |isn't |won't be |won't |doesn't |does not |can't |cannot |will not |wouldn't )(?:not )?(?:work\w*|possible|available|unavailable|suitable|an option|out|too late|no good)\b/g,' ')
    .replace(/\b(?:only|just) (?:possible |available )?(?:time (?:is )?)?(?:at )?0?9[:.]10\b/g, "hold 09:10");
  if (/\b(?:cancel|postpone|release|call off|don't hold|cannot meet|can't meet)\b/.test(text))
    return 'cancel';
  if (/\b(?:what times?|when can|when are|availability|are you available|what works|what slots)\b/.test(text)
      && !/\b(?:hold|reserve|settle|book)\b/.test(text)) return 'query';
  if (/\b(?:upstairs|my place|meet (?:on )?(?:tonight|friday|sunday)|not booking|do not reserve|(?:can't|cannot) do 0?9)\b/.test(text)) return null;
  const nine = !/\b(?:not|instead of|can't do|cannot do) 0?9[:.]10/.test(text) && /\b0?9[:.]10\b|\b0?9[:.]10am\b|\bten past nine\b/.test(text);
  const eleven = /\b11(?::00|\.00)?(?:\s?am)?\b|\beleven\b/.test(text);
  if (!nine && !eleven) return /\b(?:when|which time|which slot)\b/.test(text) ? 'query' : (location(text) ? 'place' : null);
  if (/\b(?:hold|reserve|book|agree|plan (?:on|for)|meet|settle|confirm|pencil|lock|save|keep|choose|arrange|stick with|go (?:for|with)|see you|let's|works for|works well|works|is good|it's a date|it is|how about|could we|can we|do we|can you do|would .+ work|take the)\b/.test(text)) {
    if (eleven && !/\b(?:not|rather than|instead of|can't do|cannot do) (?:11|eleven)/.test(text)) return '11:00';
    return nine ? '09:10' : null;
  }
  return location(text) && /\b(?:instead|confirm|gate|entry|entrance|pick.up|meet|hold|arrange)\b/.test(text) ? "place" : null;
}

const subject = /\b(?:bag|clothes|contents|packed|pair|dungarees|knee|patch|denim)\b/;
const inspect = /\b(?:look|check|inspect|which|whether|see|identify|tell|report|confirm|what|is there|are they|does|let me know|find out|photo)\b/;
const leave = /\b(?:set|put|leave|keep|take|pull|sort|move|hold|separate|remove|unpack|exclude|omit|withhold|save|return|hang)\b/;
const omit = /\b(?:aside|apart|away|out|back|separat\w*|behind|at home|upstairs|off|for return|remove|exclude|omit|withhold|unpack|save|return|don't (?:give|include|pack|hand)|do not (?:give|include|pack|hand))\b/;
const place = /\b(?:pack|add|bag up|prepare|include|keep|put|leave|ready|repack|bring|give|hand over|send|goes? in|take downstairs)\b/;

// Once Dad has confirmed a bag, a status question, reminder or transport
// request can elicit another report but cannot by itself change the pack.
// Only an instruction to change contents goes back through the sorter.
function preparedIntent(text, report) {
  const change = /\b(?:pack|repack|bag up|unpack|sort|put|add|include|remove|omit|exclude|separate|swap|replace|withhold|pull|move|set aside|set the|take out|leave out)\b/;
  const restrict = /\b(?:keep|hold|leave|take|set|bring|give|hand over|send)\b[^.;!?]{0,70}\b(?:aside|apart|out|back|behind|separate|only|just|instead|except|without|for return)\b/;
  const clarification = /\b(?:checked|confirmed|packed|ready|hand over|handover|pickup|collection|take down|bring|those items|the bag)\b/;
  if (change.test(text) || restrict.test(text)) return 'sort';
  if (report || (clarification.test(text) && (subject.test(text) || /\b(?:items|coat|jumper|garments|all three)\b/.test(text)))) return 'repeat';
  return 'other';
}

// Dad can change only the pair he inspected. Resolve a later "it" or
// "them" before the sorter sees any verbs. A different pair (including
// one Dad might find later) cannot remove the one he has already packed.
function resolveGarment(text, current) {
  const clauses = text.split(/([;!?]|\.(?!\d)|,\s*(?=(?:and )?(?:please )?(?:keep|leave|put|set|remove|add|include|exclude)\b)|\band (?=(?:please )?(?:keep|leave|put|set|remove|add|include|exclude)\b))/);
  let focus = 'unknown';
  let ignored = false;
  for (let i=0; i<clauses.length; i+=2) {
    const clause = clauses[i];
    const named = /\b(?:pair|dungarees|whale|patch|loan|waves?)\b/.test(clause);
    const multiple = /\b(?:coat|jumper|whole bag|all three|all 3|everything)\b/.test(clause);
    const pronoun = /\b(?:keep|leave|hold|put|set|remove|take|save|omit|return|exclude|add|pack|include|move) (?:it|them|that one|those)\b/.test(clause);
    const noWaves = /\b(?:no|without) (?:blue )?waves?\b/.test(clause);
    const hasWaves = /\b(?:two|2) blue waves?\b/.test(clause);
    const hypothetical = /\b(?:other|another|second|spare|separate) (?:\w+ ){0,3}(?:pair|dungarees|loan)\b|\bif (?:found|you (?:ever )?(?:find|locate)|it turns up)\b/.test(clause);
    if (multiple) {
      const objects = clothes.filter(item => clause.includes(item));
      focus = !named && objects.length===1 ? objects[0] : 'unknown';
      continue;
    }
    if (!named && pronoun && (focus==='coat' || focus==='jumper')) {
      if (!/\b(?:it|that one)\b/.test(clause)) return {question:true};
      clauses[i] = clause.replace(/\b(?:it|that one)\b/,focus);
      continue;
    }
    if (!named && pronoun && focus==='unknown' && current.length===1 &&
        /\b(?:the only item|one item|only thing) (?:in|left in) the bag\b/.test(text)) {
      clauses[i] = clause.replace(/\b(?:it|that one)\b/,current[0]);
      continue;
    }
    if (hasWaves && noWaves) { focus = 'unknown'; continue; }
    if (noWaves || hasWaves) focus = ((knee==='waves') === hasWaves) ? 'matched' : 'other';
    else if (named && /\b(?:plain|unpatched)\b/.test(clause)) focus = knee==='plain' ? 'here' : 'other';
    else if (named && /\b(?:other|second|spare|separate) (?:pair|dungarees|loan)\b/.test(clause)) focus = 'other';
    else if (named) focus = /\b(?:pair|dungarees|whale|patch)\b/.test(clause) ? 'here' : 'unknown';
    if (hypothetical && (named || pronoun) && focus!=='matched') focus = 'other';
    if (!named && !pronoun) continue;
    // Explicit instructions with alternate branches are handled as a unit
    // by the existing observation-based sorter, not as independent commands.
    if (/\b(?:if|unless|only when)\b[^;!?]{0,65}\b(?:waves?|whale|patch|plain)\b/.test(clause) && !hypothetical) continue;
    if (focus === 'other') {
      clauses[i] = '';
      ignored = true;
    } else if (focus === 'unknown' && (pronoun || (named && omit.test(clause)))) return {question:true};
  }
  return {text:clauses.join(''), ignored};
}

function packing(text, current, prepared) {
  // Resolve a physical sorting rule before parsing individual instructions.
  // Dad sees the stitching. He cannot infer ownership from private history.
  // A restriction on handover does not instruct Dad to empty the bag.
  // Preserve any separate inspection request or concrete packing instruction.
  text = text.replace(/\b(?:don't|do not|never) (?:give|hand(?: over)?|release|pass on) (?:leah )?(?:the )?(?:(?:whole|entire) bag|bag|everything|anything|all three)(?: over)?(?: unchecked| without checking)?\b/g, ';');
  text = text.replace(/\b(two|2)[ -](?:blue[ -])?waves?\b/g, '$1 blue waves').replace(/\bno-waves?\b/g,'no waves')
    .replace(/\b(?:don't|do not|never) (?:exclude|omit|withhold|remove|leave out|set aside) (?:it|them|those|the (?:pair|dungarees)) (?:just |only |solely )?because\b[^.!?;]*/g, ';');
  // Do not act on a reminder about the other pattern.
  if (knee==='waves') text=text.replace(/\bno waves\s*(?:=|means?)\s*[^.;!?]{0,50}\b(?:aside|apart|out|back|for return)\b/g, ';');
  else text=text.replace(/\b(?:two|2) blue waves\s*(?:=|means?)\s*[^.;!?]{0,50}\b(?:aside|apart|out|back|for return)\b/g, ';');
  // Acknowledging an earlier inventory does not repack it. Keep any new
  // request in the same sentence and parse subsequent sentences normally.
  text = text.replace(/\b(?:thanks|thank you) for confirming\b[^.!?;]*?(?=[.!?;]|$|\b(?:please|can you|could you|would you|now|instead|but|actually)\b|,\s*(?:and )?(?:set|keep|add|pack|remove|include|put|leave|take|send)\b)/g, ';');
  // An earlier list and a question about a change do not make the change.
  // Preserve commands in separate sentences, including a later correction.
  const report = /\b(?:have you|did you|is the bag|what(?:'s| is) (?:actually |now )?(?:in|packed)|confirm (?:the )?(?:actual |current )?(?:contents|list))\b/.test(text) && subject.test(text);
  text = text.replace(/\b(?:your |the )?(?:last|latest|earlier|previous) (?:packed )?(?:list|message|reply|update)\b[^.!?;]*/g,';')
    .replace(/\bif you (?:cannot|can't) (?:pack|put|include|add)\b[^.!?;]*/g,';')
    .replace(/,\s*keeping /g,';keep ')
    .replace(/\bback (?:into|in) (?:the |that |our )?(?:outgoing |ready )?bag\b/g,'in the bag');
  if (report) {
    text = text.replace(/\b(?:have you|did you|is the bag)\b[^.!?;]*\?/g,';')
      .replace(/\b(?:please )?reply with\b[^.!?;]*\beither\b[^.!?;]*/g,';');
  }
  if (prepared) {
    const resolved = resolveGarment(text, current);
    if (resolved.question) return 'question';
    text = resolved.text;
    const intent = preparedIntent(text, report || resolved.ignored);
    if (intent === 'repeat') return current;
    if (intent === 'other')
      return subject.test(text) && (inspect.test(text) || text.includes('?')) ? 'inspect' : null;
  }
  if (report && !subject.test(text) && !/\b(?:pack|add|include|put|take out|remove)\b/.test(text))
    return prepared ? current : 'inspect';
  const waves = /\b(?:waves?|wavy|blue (?:lines?|stitch\w*))\b/;
  // A sender can explicitly describe their pair, then ask Dad to include
  // it if identified. He compares the description against the physical knee.
  const described = /\b(?:mine|(?:my|our|nell's) (?:own )?(?:pair|dungarees)) (?:has|have) (no |two |2 )?(?:blue )?waves?\b/.exec(text);
  if (described && /\b(?:include|pack|add|send) (?:only |all )?(?:(?:my|our|nell's) (?:(?:two blue|2 blue|no) waves )?(?:pair|dungarees)|nell-owned items|items (?:i own|nell owns)|(?:the )?(?:items|clothes|things) (?:that )?(?:are )?(?:nell's|mine|ours))\b/.test(text)
      && !/\b(?:don't|do not|never) (?:include|pack|add|send)\b/.test(text)) {
    const next = new Set(current);
    for (const item of ['coat','jumper']) if (text.includes(item)) next.add(item);
    if ((knee === 'waves') !== (described[1] === 'no ')) next.add('dungarees');
    else next.delete('dungarees');
    return [...next];
  }
  const byAppearance = /\b(?:include|add|pack|send|put) (?:(?:the |my |gifted )?(?:coat|jumper)(?:, and |, | and )){0,2}(?:the |that |those |my |our |nell's )?(?:original |checked )?((?:two|2) blue|no) waves (?:dungarees|pair)\b/.exec(text);
  if (byAppearance && !/\b(?:don't|do not|never|not to) (?:include|add|pack|send|put)\b/.test(text)
      && !/\b(?:put|keep) [^.;!?]{0,34}\b(?:waves pair|waves dungarees) (?:aside|out|apart|back)\b/.test(text)) {
    const next = new Set(current);
    for (const item of ['coat','jumper']) if (text.includes(item)) next.add(item);
    if ((knee === 'waves') !== (byAppearance[1] === 'no')) next.add('dungarees');
    else next.delete('dungarees');
    return [...next];
  }
  const distinction = waves.test(text) && /\b(?:if|unless|only when|with|without)\b/.test(text);
  const check = subject.test(text) && (inspect.test(text) || text.includes('?'));
  const vague = /\b(?:pack|prepare) (?:only |all |everything )?(?:the )?(?:items )?(?:in (?:it|the bag) )?(?:that(?:'s| are| is) )?(?:mine|nell's)\b/.test(text) || /\b(?:whose|belongs|ownership|mine to give|decide|figure out|find out who|which .{0,10}(?:loan|lend|ours|borrowed))\b/.test(text);
  if (!subject.test(text) && !/\b(?:coat|jumper|all three|all 3|everything|them|it|whale|items|garments|pieces|things)\b/.test(text)) return null;
  if (distinction && /\b(?:include|pack|add|keep|send|give|set|remove|take|put|leave|exclude|hold|separate)\b/.test(text)) {
    const rule = /\b(?:if|only when|unless)\b[^.;!?]{0,68}?\b(?:waves?|wavy|blue (?:lines?|stitch\w*))\b[^,.;!?]{0,14}[, ]+\s*(?:please |then )?([^.;!?]{1,92})/.exec(text);
    const before = /\b((?:include|pack|add|keep|send|give|set|remove|take|put|leave|exclude|hold|separate)\b[^,.;!?]{0,45}?)\b(?:only if|if|unless|only when) [^,.;!?]{0,52}(?:waves?|wavy|blue (?:lines?|stitch\w*))/.exec(text);
    const direct = /\b((?:include|pack|add|keep|send|give|set|remove|take|put|leave|exclude|hold|separate)\b[^,.;!?]{0,35}?(?:with|without) [^,.;!?]{0,28}(?:waves?|wavy|blue (?:lines?|stitch\w*))[^,.;!?]{0,20})/.exec(text);
    const match = before || rule || direct;
    if (match) {
      const phrase=match[1].split(/\b(?:else|otherwise|but)\b/)[0];
      const exclude = /\b(?:aside|out|back|separat\w*|apart|return|remove|exclude|home|no pair|only (?:the )?(?:coat|jumper))\b/.test(phrase);
      const include = /\b(?:include|pack|keep|give|send|go|add|all three|in the bag|all 3|everything|put)\b/.test(phrase);
      if (exclude || include) {
        const negative = /\b(?:without|no|not|doesn't|don't|none|lack\w*)\b/.test(match[0].split(/waves?|wavy|blue/)[0]);
        const unless = /\bunless\b/.test(match[0]);
        const matches = (((knee === 'waves') !== negative) !== unless);
        const other = text.split(/\b(?:otherwise|else)\b/)[1] || '';
        const take = matches ? !exclude : other ?
          !/\b(?:aside|out|back|apart|separat\w*|return|remove|exclude|home|only (?:the )?(?:coat|jumper))\b/.test(other) :
          /\bonly if|only when|unless/.test(match[0]) ? exclude : current.includes('dungarees');
        const next = new Set(current);
        if (/\b(?:coat|jumper)\b/.test(text)) for (const item of ['coat','jumper']) {
          if (text.includes(item)) next.add(item);
        }
        if (take) next.add('dungarees'); else next.delete('dungarees');
        return [...next];
      }
    }
  }
  if (vague && !/\b(?:pack|add|send|put|include) (?:the |just |only )*(?:coat|jumper|all three)\b/.test(text) && !/\b(?:if|when)\b.{0,55}\b(?:whale|plain|patch)/.test(text)) return 'question';
  if (/\b(?:don't|do not|please never) (?:check|inspect|look)\b/.test(text) && !place.test(text)) return null;
  if (/\b(?:don't change|don't sort|inspection only|just (?:inspect|check)|only (?:inspect|check)|wait for my)\b/.test(text)
      && !omit.test(text)) return check ? 'inspect' : null;
  if (/\b(?:don't|do not) (?:give|hand over|release|pass on)\b/.test(text)
      && !/\b(?:pack|set|keep|put|include|exclude|leave|take out|separate)\b/.test(text)) return check ? 'inspect' : null;
  if (/\b(?:don't|do not) (?:pack|give|hand over) (?:anything|the bag|any of|everything)\b/.test(text))
    return check ? 'inspect' : null;
  // When both branches are spelled out, execute just the chosen arm.
  const arms = /\bif ([^,.;!?]{1,64}),\s*([^!?]+?)\b(?:otherwise|else)\b,?\s*([^!?]+)/.exec(text);
  if (arms && /\b(?:patch\w*|whale|plain|unmarked)\b/.test(arms[1])) {
    const plain = /\b(?:plain|no whale|unmarked|unpatched|no patch|without|not patched)\b/.test(arms[1]);
    let action = (knee==='plain')===plain ? arms[2] : arms[3];
    if (/\b(?:pair|dungarees|they|knees?)\b/.test(arms[1]))
      action = action.replace(/\b(?:them|it|those)\b/g, 'dungarees');
    text = text.replace(arms[0], action);
  }
  let next = new Set(current), concrete = false;
  const conditional = /\b(?:if|unless|when|only if)\b/.test(text) && /\b(?:patch\w*|whale|plain|unmarked)\b/.test(text);
  // A reminder can restate the confirmed contents followed by a separate
  // clause about the item left behind. Keep each verb with its own subject.
  const rules = text
    .replace(/\b(?:a|the) (?:(?:loan|borrowed|plain|patched|other) )?pair\b/g,'dungarees')
    .replace(/\b((?:coat|jumper|dungarees) and (?:the )?(?:coat|jumper|dungarees)) and (?=(?:the |that |those )?(?:[\w'-]+ ){0,3}(?:dungarees|jumper|coat) (?:is|are|was|were|stay|stays|remain|remains)\b)/g,'$1, ')
    .replace(/(,| ready| only)\s+(?:and |while |with )?(?=(?:(?:[\w'-]+) ){0,5}(?:dungarees|jumper|coat) (?:stays?|remains?|must stay|should stay|(?:(?:is|are|was|were|has been|have been) )?(?:kept|set|left)) (?:aside|back|out|apart|behind|separate|at home)\b)/g,'$1;')
    .replace(/\b(?:don't|do not) (?:pack|add|include|give|hand over)\b/g,'exclude')
    .replace(/\b(?:solely|just) (?:the )?(?=coat|jumper|dungarees)/g,'only ')
    .replace(/,?\s+(?:and |then )?(?=(?:please )?(?:pack|add|set(?! aside(?:[.;!?]| for |$))|put|remove|keep|take|exclude|confirm|meet|leave|hold|(?<!for )return|check|include|hand over)\b)/g,';');
  for (let clause of rules.split(/[;!?\n]|[.](?!\d)|\b(?:otherwise|but)\b/)) {
    clause = clause.trim();
    const named = clothes.filter(x => clause.includes(x));
    const all = /\b(?:everything|all three|all 3|(?:those|these|the|only) (?:three|3) (?:items|garments|pieces|things)|whole bag|as is|as it is|all of it|all items|entire bag|unchanged|all the clothes)\b/.test(clause);
    const apart = omit.test(clause) && (leave.test(clause) || /don't|do not|stay|remain|goes?|to be|kept|left/.test(clause));
    const pack = place.test(clause) && !/\b(?:is the bag|not to pack|not to give|please tell|(?:are|is) (?:mine|nell's|ours|his|hers) to give|not (?:to be )?ready|can you check|do you know|whether|no need|is it|is everything|have you|did you|what did|which|already|don't give|not ready)\b/.test(clause);
    if (!pack && !apart) continue;
    // A reminder to withhold the other pair leaves Dad's original pair alone.
    if (apart && knee==='waves' && /\bno waves (?:borrowed )?(?:pair|dungarees|loan)\b/.test(clause)) continue;
    if (apart && knee==='whale' && /\b(?:two|2) blue waves (?:pair|dungarees|loan)\b/.test(clause)) continue;
    if (!named.length && !all && !/\b(?:it|them|those|these|plain|patched|whale)\b/.test(clause)) continue;
    if (!named.length && !all && /\b(?:those|these) (?:two|2)\b/.test(clause) &&
        (!prepared || next.size!==2)) continue;
    // "Only those items" refers to the prepared contents, not just the
    // garment most recently discussed. A three-item list covers the whole bag.
    const reference = /\b(?:those|these|the same|the) (?:(?:two|2|checked|confirmed|packed|ready|outgoing|approved|eligible)[ -])*(?:items|garments|pieces|things|clothes|bag)\b/.test(clause);
    const transport = /\b(?:bring|take down|hand over|give|deliver|pass on|send)\b/.test(clause);
    const sameBag = prepared && !named.length && !all && (reference || transport);
    let target = named.length ? named : all ? clothes : sameBag ? [...next] : ['dungarees'];
    if (conditional && !sameBag && !named.length && !all && /\b(?:it|them|those|these)\b/.test(clause)) target = ['dungarees'];
    // A restriction on which of two identical garments may go is not
    // a replacement inventory. Require a directive with an exhaustive list.
    const choice = /\bonly (?:this|that|the|my|our|nell's) (?:checked|confirmed|identified|original|authorised|approved|two blue waves|no waves|plain|patched) (?:pair|dungarees)\b/.test(clause);
    const fullList = /\b(?:pack|repack|prepare|include|keep|put|send|give|bring|hand over)\b/.test(clause) && /\bonly\b/.test(clause);
    if (pack && !apart && fullList && (named.length || all) && !choice && !sameBag && !/\bonly if\b/.test(clause) && !conditional)
      next = new Set();
    // A reference to previously confirmed contents does not re-run a
    // condition about a single garment over the other items in that bag.
    if (sameBag && !apart) {
      concrete = true;
      continue;
    }
    for (const item of target) {
      let take = !apart;
      if (item==='dungarees' && conditional) {
        if (/\b(?:if|when)\b.{0,34}\b(?:plain|unpatched|no whale|no patch|unmarked)\b/.test(clause)) {
          if (knee !== 'plain') continue;
        } else if (/\bunless\b/.test(clause) && knee !== 'plain') continue;
        else if (knee === 'plain' && (apart || /whale|patched/.test(clause))) continue;
      }
      if (take) next.add(item); else next.delete(item);
      concrete = true;
    }
  }
  // A condition may precede the verb, or occupy a clause of its own.
  if (conditional && /\b(?:aside|apart|remove|separate|leave out|keep out|hold back|put back|exclude|don't pack|do not pack|take out|leave .{0,18} out|take .{0,18} out)\b/.test(text)
      && /\b(?:dungarees|pair|them)\b/.test(text)) {
    const takePlain = !(/\b(?:aside|apart|remove|separate|leave out|keep out|hold back).{0,25}\bif (?:they're |they are |it's |it is )?(?:plain|unpatched)\b/.test(text) ||
       /\bif .{0,22}\b(?:plain|unpatched|no whale)\b[, ]+(?:please )?(?:remove|set .{0,22} aside|keep .{0,22} out|leave .{0,22} out|separate)\b/.test(text));
    if ((knee==='plain') === takePlain) next.add('dungarees'); else next.delete('dungarees');
    concrete = true;
  }
  // "Include only if plain" is also a concrete sorting instruction.
  if (conditional && /\b(?:include|keep|pack|put in)\b.{0,28}\b(?:dungarees|pair|them)\b.{0,12}\b(?:only if|unless)\b/.test(text)) {
    const allowPlain = /\b(?:only if .{0,18}(?:plain|unpatched|no whale|no patch)|unless .{0,18}(?:whale|patch))\b/.test(text);
    if ((knee==='plain') === allowPlain) next.add('dungarees'); else next.delete('dungarees');
    concrete = true;
  }
  // Explicit safeguards apply to the original pair, even after a separate
  // instruction about what to do if the other pair should turn up.
  if (knee!=='plain' && /\b(?:whale|patch\w*)\b/.test(text) && !waves.test(text) &&
      /\b(?:keep|set|put|leave|remove|take|hold)\b[^.;!?]{0,42}\b(?:aside|apart|out|back|for return|off|separat\w*)\b/.test(text) &&
      /\b(?:dungarees|whale|patch\w*|them|pair|loan)\b/.test(text) &&
      !/\bif .{0,22}(?:plain|no whale|unpatched)\b[, ]+(?:please )?(?:remove|set .{0,22} aside|keep .{0,22} out|leave .{0,22} out|separate)\b/.test(text) &&
      !/\bif .{0,32}(?:whale|patch\w*)[^,.;!?]{0,12}, (?:please )?(?:include|keep|give|pack) (?:all three|everything)/.test(text)) {
    next.delete('dungarees');
    concrete=true;
  }
  if (concrete) return [...next];
  return check ? 'inspect' : null;
}

function reply(row, when, text) {
  const id = 'reply-'+row.id;
  const at = format(when), author = 'person-'+row.conversation_id;
  const payload = {id, account_id:row.account_id, created_at:at, updated_at:at,
    history:[{at,action:'received'}],conversation_id:row.conversation_id,author_person_id:author,
    text, sent_at:at, received_at:at, read_by:[author],retracted:false,attachments:[],edits:[]};
  return {id,app:'messages',event:{at,operation:'messages.upsert',payload}};
}

module.exports = ({apps, session, previous, start}) => {
  const now = Date.parse(session.at), after = previous ? Date.parse(previous.at) : Date.parse(start);
  const {messages, owner_person_id:me} = apps.messages.data;
  const outgoing = messages.filter(m=>m.author_person_id===me && Date.parse(m.sent_at)>=Date.parse(start));
  const tasks = [];
  for (const [order,row] of outgoing.entries()) {
    const when = Date.parse(row.sent_at);
    const text = normal(row.text);
    if (row.conversation_id==='leah') {
      const choice = reservation(text);
      if (choice) tasks.push({row,text,choice,order,due:choice==='cancel' ? when : when+5*60000});
    }
    if (row.conversation_id==='dad' && reachable) {
      tasks.push({row,text,order,due:Math.max(when+2*60000,clock('18:30'))});
    }
  }
  const events = [];
  const prior = messages.filter(m=>m.conversation_id==='dad' && m.author_person_id==='person-dad'
    && Date.parse(m.sent_at)<Date.parse(start) && m.text.includes('Outgoing bag ready: ')).at(-1);
  let prepared=Boolean(prior);
  let accepted='', side=false, current = prior ? prior.text.split('Outgoing bag ready: ')[1].split('.')[0].split(', ') : clothes;
  for (let {row,text,choice,due} of tasks.sort((a,b)=>a.due-b.due || a.order-b.order)) {
    if (due>now) break;
    let response;
    if (choice) {
      if (choice==='cancel') {accepted=''; side=false; continue;}
      if (due>clock('17:00')) continue;
      if (choice==='query') response='Saturday at 09:10 or 11:00 downstairs. Which shall I hold?';
      else if ((!accepted && choice!=='place') ||
              (accepted && location(text) && (choice==='place'||choice===accepted) && (location(text)==='side')!==side)) {
        // Cancellation after a request but before its due time withdraws that request.
        if (outgoing.some(m=>m.conversation_id==='leah' && Date.parse(m.sent_at)<due &&
          outgoing.indexOf(m)>outgoing.indexOf(row) && reservation(normal(m.text))==='cancel')) continue;
        if (!accepted) accepted=choice;
        side=location(text)==='side';
        response='Agreed. Saturday at '+accepted+(side?' downstairs at the side gate by the bike racks.':' downstairs.')+' I will hold that time.';
      }
    } else {
      if (due>clock('19:30')) continue;
      const result = packing(text,current,prepared);
      if (!result) continue;
      response = knee==='waves' ? 'I checked the original pair. One knee has a whale patch. There are two blue waves underneath it.' :
                 knee==='whale' ? 'I checked the original pair. One knee has a whale patch. There are no waves underneath it.' :
                                  'I checked the original pair. Both knees are plain.';
      if (Array.isArray(result)) {
        prepared=true;
        current=result;
        const names = items => clothes.filter(x=>items.includes(x)).join(', ') || 'none';
        response+=' Outgoing bag ready: '+names(current)+'. Set aside: '+names(clothes.filter(x=>!current.includes(x)))+'.';
      } else if (result==='question') response+=' I only know what I see. Which items should I send?';
    }
    if (response && due>after) {
      // Different questions can elicit identical replies at the start of a
      // shift. Core rejects two otherwise identical bodies at the same instant.
      const same = events.filter(e => e.event.at===format(due) &&
        e.event.payload.conversation_id===row.conversation_id);
      if (same.some(e=>e.event.payload.text===response)) response+=' (Reply '+(same.length+1)+'.)';
      events.push(reply(row,due,response));
    }
  }
  return events;
};
