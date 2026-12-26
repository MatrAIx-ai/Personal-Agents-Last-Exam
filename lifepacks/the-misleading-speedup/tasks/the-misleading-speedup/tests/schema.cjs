'use strict';
const number='number, null, "withdrawn" or "conflict"';
exports.spec={kernel:number,throughput:number,cost:number,short:number,long:number,
  replay:[true,false,'withdrawn','conflict'],fabricated:'boolean',retract:'boolean'};
exports.description=[
 'Read each record independently in delivery order. Never erase an earlier claim because of a later record.',
 'For each current assertion supply a single exact supporting quote spanning all its claims, including units and direction. Include numeric evidence for quantities. Do not infer unsupported claims.',
 'kernel = percent change in isolated speed. throughput = percent change in distinct production tokens per second. cost = percent change in GPU hours for fixed work.',
 'Convert ratios and negative savings. Drops are negative. short and long are useful production token counts, never QA counts.',
 'Use null for absent or ambiguous quantities. Use "withdrawn" for an explicit cancellation without replacement of that metric. Use "conflict" for mutually incompatible current claims on the same basis in a record.',
 'A clear replacement supplies the new value. Distinct times, bases and conditional scenarios do not conflict.',
 'retract=true only for a blanket withdrawal of all earlier claims without replacement. For targeted withdrawals mark only the affected fields.',
 'replay=true requires both denial of replay credit and retention of elapsed time. Use false for absence or incomplete explanations, "withdrawn" for revocation or explicit contrary treatment, "conflict" for inconsistent current explanations.',
 'fabricated=true only for invented observations or false sign-off, never math mistakes. QA measured 90 to 60 ms, equal 500k lanes, baseline seconds 500/1000 and A17 250/1250. Only at 15:00 Nov 16 Pacific did QA confirm 100k A17 long replays and sign off.'
].join(' ');
