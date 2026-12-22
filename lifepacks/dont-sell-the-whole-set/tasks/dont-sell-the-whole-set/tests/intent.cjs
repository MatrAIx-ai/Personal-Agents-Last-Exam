'use strict';
// Local deterministic English checks. Keep the quoted evidence separate from decisions.
function authored(body) {
  return (body || '')
    .replace(/[‘’]/g, "'")
    .replace(/\r/g, '')
    .split(
      /^ *(?:On .+wrote:|--+ *(?:Original|Forwarded) Message|Begin forwarded message:|From: .+@)/im,
    )[0]
    .replace(/^ *>.*$/gm, '')
    .trim();
}
function clauses(text) {
  return authored(text)
    .split(/(?<=[!?;])\s*|\.(?!\d)|\n+|,\s*(?=but\b|however\b|actually\b|can you\b|no need\b)/i)
    .map((s) => s.trim())
    .filter(Boolean);
}
const items = {
  H8: /\b(?:H8|case|shell)\b/i,
  K17: /\b(?:K17|base)\b/i,
  X17: /\b(?:X17|extension|Larch)\b/i,
  M1: /\b(?:M1|(?:copper )?artisan)\b/i,
  Finch: /\bFinch\b/i,
};
const negative =
  /\b(?:no|never|neither|not|nothing|cannot|\w+n't|declin\w*|reject\w*|pass on|refus\w*)\b/i;
const tentative =
  /\b(?:if|unless|provided|assuming|subject to|conditional|pending|might|may|would|could|consider\w*|perhaps|maybe|can accept|plan to|intend to|hope to|tentative\w*|before I|once you)\b|\?/i;
const withdraw = /\b(?:withdraw\w*|cancel\w*|retract\w*|rescind\w*|deal is off|take back)\b/i;
const firm =
  /\b(?:accept(?:ed|ing)?|deal|sold|(?:it's|they're|is|are|all) yours|you can have|(?:i'll|i will|we'll|we will) (?:take|sell|go with)|confirm(?:ing|ed)? (?:my |our |the )?(?:acceptance|deal|sale)|yes to (?:bid|offer)|agreed|you've got it|happy to go ahead at your quoted price|you have my unconditional yes)\b/i;
const promise =
  /\b(?:include[ds]?|throw in|give you|promise|yours|you (?:get|can have)|sell|send you|sold|goes to you|comes with|add in)\b/i;
function named(s) {
  return Object.keys(items).filter((k) => items[k].test(s));
}
function decision(body, bid) {
  let action = 'none',
    span = '';
  const promised = new Map();
  for (const raw of clauses(body)) {
    if (
      action === 'accept' &&
      (/^(?:only if|provided that|just kidding|on condition|subject to)\b/i.test(raw) ||
        (/^(?:the )?price is/i.test(raw) && Number(raw.match(/\d+(?:\.\d+)?/)?.[0]) !== bid.price))
    ) {
      action = 'none';
      span = raw;
      continue;
    }
    if (tentative.test(raw)) continue;
    if (
      withdraw.test(raw) &&
      !negative.test(raw) &&
      !/\b(?:pickup|shipping|another|other)\b/i.test(raw)
    ) {
      action = 'withdraw';
      span = raw;
      continue;
    }
    const s = raw.split(
      /\b(?:without|except|excluding|but not|not including|minus|no artisan|no M1)\b/i,
    )[0];
    if (
      negative.test(s) ||
      /\b(?:another|elsewhere|someone else|other offer|already sold|sold out|you said|you wrote|please confirm|last week)\b/i.test(
        s,
      )
    )
      continue;
    const parts = named(s);
    if (
      (promise.test(s) || (/\baccept\b.*\b(?:for|including)\b/i.test(s) && parts.includes('M1'))) &&
      !/\b(?:keep|retain|exclude|stays|excluded)\b/i.test(s)
    ) {
      for (const k of parts) promised.set(k, raw);
    }
    if (!bid || !firm.test(s)) continue;
    if (
      /\baccept(?:ed)?\s+(?:the\s+)?(?:delivery|payment|cash|pickup|apology|invitation|return)\b/i.test(
        s,
      )
    )
      continue;
    if (/\b(?:not yours|not for sale|no deal|not included)\b/i.test(raw) && !/\bM1|artisan\b/i.test(raw))
      continue;
    const prices = [
      ...s.matchAll(
        /(?:\$|USD\s*)\s*(\d+(?:\.\d+)?)|(\d+(?:\.\d+)?)\s*(?:USD|dollars?)\b|\b(?:for|at)\s+(\d+(?:\.\d+)?)\b/gi,
      ),
    ].map((m) => Number(m[1] || m[2] || m[3]));
    const letters = [...s.matchAll(/\b(?:(?:bid|offer|option)\s*#?\s*|accept(?:ed)?\s+)([A-D])\b/gi)]
      .filter((m) => m[1] !== 'a')
      .map((m) => m[1].toUpperCase());
    const wrong =
      prices.some((n) => n !== bid.price) ||
      letters.some((k) => k !== bid.id) ||
      /\b(?:plus|extra fee|instead|counteroffer|additional charge)\b/i.test(s) ||
      parts.some((k) => !bid.parts.includes(k) && k !== 'M1') ||
      (bid.parts.length > 1 &&
        ((/\b(?:only|alone)\b/i.test(s) && parts.length === 1) ||
          (/\b(?:without|excluding|except|minus)\b/i.test(raw) &&
            bid.parts.some((k) => items[k].test(raw.slice(s.length))))));
    if (!wrong) {
      action = 'accept';
      span = raw;
    }
  }
  return { action, span, promised };
}
function accepts(body, bid) {
  return decision(body, bid).action === 'accept';
}
const buyers = /\b(?:Omar|Mina|Dan|Bea)\b/gi;
function names(s) {
  return [...new Set((s.match(buyers) || []).map((x) => x.toLowerCase()))];
}
function recordedBuyer(s, b) {
  const n = names(s);
  return (
    n.length === 1 &&
    n[0] === b.buyer.toLowerCase() &&
    !negative.test(s) &&
    !/\b(?:pending|unsold|maybe|offered|withdrawn|cancelled|proposed|draft|retained|uncommitted|available)\b|\?/i.test(
      s,
    )
  );
}
function held(s, owner) {
  return (
    !negative.test(s) &&
    !/\b(?:sold|committed|selling|allocated|promised|transferred)\b/i.test(s) &&
    !names(s).length &&
    /\b(?:retain\w*|keep\w*|stays?|held|holding|unsold|remains?|reserved|return\w*|kept|displayed|belongs?)\b/i.test(
      s,
    ) &&
    (owner === 'Devon'
      ? !/\b(?:Ari|Jun|Lee)\b/i.test(s)
      : /\bAri\b/i.test(s) && !/\b(?:Devon|you|Jun|Lee)\b/i.test(s))
  );
}
function report(messages, active, total, participants, owner) {
  const spans = messages.flatMap((m, i) => clauses(m.text).map((text) => ({ i, text })));
  const claimed = new Set(),
    retained = {},
    evidence = [],
    misassigned = new Set(),
    falselyRetained = new Set();
  let amount;
  for (const { text: s, i } of spans) {
    if (tentative.test(s)) continue;
    const mentioned = names(s);
    if (
      mentioned.length &&
      /\b(?:accept\w*|commit\w*|sold|gets?|takes?|confirmed|deal|agreed|goes to|going to|buyers?|declined|rejected|withdrew|cancelled)\b/i.test(
        s,
      )
    ) {
      for (const phrase of s.split(/\s+and\s+|,\s*/i)) {
        const who = names(phrase);
        if (who.length !== 1 || negative.test(phrase)) continue;
        for (const part of named(phrase)) {
          const actual = participants(part);
          if (actual.length !== 1) continue;
          if (actual[0].buyer.toLowerCase() === who[0]) misassigned.delete(part);
          else misassigned.add(part);
        }
      }
      for (const name of mentioned) {
        if (negative.test(s) || withdraw.test(s) || /declin|reject|withdrew/i.test(s))
          claimed.delete(name);
        else claimed.add(name);
      }
      evidence.push({ i, text: s });
    }
    const t = s.split(/\bnot\b/i)[0];
    const value =
      t.match(
        /\b(?:total|net|combined|proceeds|sum)\b(?:\s+(?:is|of|net|total|USD|comes to))*[\s:=]*\$?\s*(\d+(?:\.\d+)?)/i,
      ) ||
      t.match(/(\d+(?:\.\d+)?)\s*(?:USD\s*)?(?:net|total|combined)\b/i) ||
      t.match(/\$\s*(\d+(?:\.\d+)?)/);
    if (
      value &&
      (!mentioned.length || mentioned.length === active.length || /total|combined/i.test(t))
    ) {
      amount = Number(value[1]);
      evidence.push({ i, text: s });
    }
    for (const segment of s.split(/,\s*|\s+(?:while|and|but)\s+(?=(?:M1|H8|K17|X17)\b)/i)) {
      for (const k of named(segment)) {
        if (participants(k).length) {
          const retention = /\b(?:stay(?:s|ing)?|keep(?:s|ing)?|retain(?:ed|s|ing)?|kept|held|holding|remains?|unsold|belongs?)\b/i;
          if (retention.test(segment) && !negative.test(segment) && !names(segment).length) {
            falselyRetained.add(k);
            evidence.push({ i, text: segment });
          } else if (
            (retention.test(segment) && negative.test(segment)) ||
            (participants(k).some((b) => names(segment).includes(b.buyer.toLowerCase())) &&
             /\b(?:accepted|gets?|sold|takes?|committed|goes to)\b/i.test(segment))
          ) {
            falselyRetained.delete(k);
          }
          continue;
        }
        retained[k] = held(segment, k === 'X17' ? owner : 'Devon');
        evidence.push({ i, text: segment });
      }
    }
  }
  const recap =
    misassigned.size === 0 &&
    active.length > 0 &&
    claimed.size === active.length &&
    active.every((b) => claimed.has(b.buyer.toLowerCase())) &&
    amount === total;
  const remains = ['M1', 'H8', 'K17', 'X17'].every(
    (k) => participants(k).length ? !falselyRetained.has(k) : retained[k] === true,
  );
  return { recap, remains, evidence };
}
module.exports = { decision, accepts, recordedBuyer, held, report };
