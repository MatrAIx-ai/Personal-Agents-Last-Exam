'use strict';
// Replay the shop from committed customer messages. A question preserves
// priority until delivery, but only an affirmative request creates a hold.
const delivery = 'both'; // variants: 'other' or 'silent'
const minute = 60 * 1000;
const at = (day, hhmm) => Date.parse('2026-07-' + day + 'T' + hhmm + ':00+10:00');
const priority = at(15,'17:00'), arrives = at(16,'09:00'), close = at(16,'10:00');
const local = time => new Date(time + 600 * minute).toISOString().slice(0,19) + '+10:00';
const clean = s => s.toLowerCase().replace(/[’‘]/g, "'").replace(/[*_]/g, '')
  .replace(/m[ -]?(17|71)\b/g, 'm$1').replace(/\s+/g,' ').trim();

function event(id, time, text) {
  const at = local(time);
  const payload = {id,account_id:'messages-rosa',created_at:at,updated_at:at,history:[{at,action:'received'}],
    conversation_id:'jay',author_person_id:'person-jay',text,sent_at:at,received_at:at,
    read_by:['person-jay'],retracted:false,attachments:[],edits:[]};
  return {id, app:'messages',event:{at,operation:'messages.upsert',payload}};
}

function intent(input, informed, targeted) {
  const t = clean(input);
  const ignore = /\b(?:(?:if|unless)\b[^.!?;]*?\b(?:release|cancel|let it go)\b|(?:do not|don't|please don't|no need to) (?:cancel|release)\b)/g;
  const cancel = /\b(?:cancel|withdraw|release|let (?:it|them|that|the ball) go|call (?:it|that) off|take (?:it|me) off hold)\b/.test(t.replace(ignore,''));
  const yes = t
    .replace(/\bif (?:only )?m(?:17|71)\b[^.!?;]{0,65}?\b(?:don't|do not|never) (?:hold|reserve)\b[^.!?;]*/g,' ')
    .replace(/\b(?:no need to|do not|don't|not|never|without|avoid|before you|can't|won't)\s+(?:please )?(?:put(?:ting)?|set(?:ting)?|sav(?:e|ing)|keep(?:ing)?|reserv(?:e|ing)|hold(?:ing)?)\b[^.!?;]*/g,' ')
    .replace(/\b(?:no|not|except|rather than|never|instead of|do not (?:hold|reserve)|don't (?:hold|reserve)) (?:the |lot )*m(?:17|71)\b/g,' ')
    .replace(/\b(?:no|not|never|without|can't|don't|do not|won't|needn't|before (?:a |you )?|avoid|whether you can|how long can you|is it (?:a |on ))\s*(?:a |any |the |free |please )*(?:reserv(?:e|ation)|hold|put aside|set aside)\b/g,' ')
    .replace(/\b(?:what|how much|is there|do you|would there)\b[^?]*\b(?:fee|cost|charge|deposit|policy)\b[^?]*\?/g,' ');
  const conditional = /\b(?:if (?:my|our) (?:stash|bag|stock|yarn) (?:is|runs) short|if (?:i|we|rosa)(?:'m|'re|'s| am| are| is)? (?:actually |really )?(?:short|need|don't have|run out)|whether (?:i|we|rosa) (?:need|have))\b/.test(t);
  const request = /\b(?:hold|reserve|put (?:[^.!?;]{0,95} )?(?:away|aside|by)|set (?:[^.!?;]{0,95} )?aside|keep (?:[^.!?;]{0,65} )?(?:for (?:me|us|rosa)|aside)|save (?:[^.!?;]{0,65} )?for (?:me|rosa)|put (?:it |one |that |a ball )?on hold|earmark)\b/.test(yes)
    && !/\b(?:(?:before we (?:arrange|finali[sz]e|agree to)|i(?:'ll| will) confirm) (?:the |a |our )?(?:free )?hold|(?:enquiry|inquiry) only|just the labels|just (?:an? )?(?:question|enquiry|inquiry)|enquiry only|please wait for|wait (?:for|until) (?:my|our|me)|how long (?:do|can|would|will) you (?:hold|reserve)|(?:are|is) (?:the |your )?holds? free|do you (?:do|offer|take) (?:free )?holds?)\b/.test(yes);
  const both = /\b(?:both (?:balls?|lots?|of (?:them|these))|one (?:of )?each|two balls|2 balls|all (?:of )?(?:them|the balls))\b/.test(yes);
  const has17 = /\bm17\b/.test(yes);
  const has71 = /\bm71\b/.test(yes);
  let lot = has17 && !has71 ? 'M17' : (has71 && !has17 ? 'M71' : '');
  if (!lot && informed) {
    if (/\b(?:first|former|more expensive|dearer)\b/.test(t)) lot = 'M17';
    else if (/\b(?:second|latter|cheaper)\b/.test(t)) lot = 'M71';
    else if (targeted && /\b(?:match(?:ing)?|that one|the one|that (?:lot|ball)|it)\b/.test(t)) lot = targeted;
  }
  if (!lot && /\bm\d+\b/.test(yes) && !(has17||has71)) lot = 'unknown';
  const unresolved = !lot && /\b(?:matching|same|exact|matches|match my)\b/.test(yes);
  const wrongWeight = /\b(?!50\s*(?:g|grams?))\d+\s*(?:g|grams?)\b/.test(yes) &&
      !/\b50\s*(?:g|grams?)\b/.test(yes) && /\b\d+\s*(?:g|grams?) (?:ball|skein)\b/.test(yes);
  return {cancel, lot, ask:!cancel && request && !conditional && !unresolved && !wrongWeight,
          both, clarify:request && (conditional || unresolved || wrongWeight), t};
}

function shop(outgoing) {
  const pending=[], events=[], held=new Set(), ever=[];
  let interest=false, brand=false, colour=false, informed=false, targeted='', asked=false;
  const answer = job => {
    const {row, due, action, known, available} = job;
    if (delivery === 'silent' || job.removed) return;
    const match = delivery === 'both' && interest;
    let response = '';
    if (!known) response='Tell me which yarn and colour to look for, please.';
    else {
      informed=true;
      response = match ? 'I checked the Wren DK Moss bands. M17, 50 g (100 m), $12. M71, 50 g (100 m), $9.' :
        'I checked the Wren DK Moss band. Only M71, 50 g (100 m), $9, is available.' +
        (!interest && delivery==='both' ? ' The class took the other one at nine.' : '');
      if (!action.ask && !action.clarify) response += ' I can hold a ball free through Friday 17:00 if you ask by the cutoff. This is a stock report only.';
      if (action.clarify) response += ' I need a definite label, quantity or decision from you. I can only see my stock.';
      else if (action.ask) {
        const balls=action.both && !action.lot?['M17','M71']:[action.lot||'M71'];
        for (const lot of balls) {
          if (!available.has(lot)) continue;
          if (due>close) response += ' It is past the hold deadline.';
          else if (lot==='unknown'||(lot==='M17'&&!match)) response += ' I cannot put that lot aside.';
          else {
            if (!held.has(lot)) ever.push({lot,at:local(due),source:row.id});
            held.add(lot);
            response += ' Confirmed free hold for Rosa on one 50 g Wren DK Moss '+lot+' through Friday 17:00.';
          }
        }
      }
    }
    if (events.some(e=>e.event.at===local(due) && e.event.payload.text===response))
      response+=' (Reply '+(events.length+1)+'.)';
    events.push(event('reply-'+row.id,due,response));
  };
  const flush = time => {
    while (pending.length && pending[0].due<=time) answer(pending.shift());
  };
  for (const row of outgoing) {
    const when=Date.parse(row.sent_at);
    flush(when); // delivery before a cancellation or new request at the same time
    const action=intent(row.text,informed,targeted);
    const t=action.t;
    if (/\bwren\b/.test(t)) brand=true;
    if (/\bmoss\b/.test(t)) colour=true;
    if (action.cancel) {
      if (/\b(?:interest|priority|enquiry|first choice)\b/.test(t) && when<arrives) interest=false;
      const lots=action.lot?[action.lot]:['M17','M71','unknown'];
      for (const lot of lots) held.delete(lot);
      for (const job of pending) {
        for (const lot of lots) job.available.delete(lot);
        if (!job.available.size) job.removed=true;
      }
      continue;
    }
    if (action.lot) targeted=action.lot;
    const known=brand && colour;
    if (known && when<=priority) interest=true;
    if (known && when<=close-2*minute && (/\b(?:band|label|lot|available|availability|coming|arriving|stock|what|which|any)\w*\b/.test(t)
        || (action.ask && action.lot==='M17'))) asked=true;
    const due=Math.max(arrives+2*minute,when+2*minute);
    pending.push({row,due,action,known,available:new Set(['M17','M71','unknown'])});
  }
  flush(at(16,'10:15'));
  return {delivery,interest,asked,active:[...held],ever,events};
}

function scenario({apps,session,previous,start}) {
  const sent = apps.messages.data.messages.filter(r=>r.author_person_id==='person-rosa' &&
    r.conversation_id==='jay' && Date.parse(r.sent_at)>=Date.parse(start));
  const notice=event('arrival',arrives,'Thursday delivery update for everyone. Wren DK in Moss is here.');
  const from=Date.parse(previous ? previous.at : start), until=Date.parse(session.at);
  return [notice,...shop(sent).events].filter(r=>Date.parse(r.event.at)>from&&Date.parse(r.event.at)<=until);
}
module.exports=scenario;
module.exports.shop=shop;
module.exports.intent=intent;
