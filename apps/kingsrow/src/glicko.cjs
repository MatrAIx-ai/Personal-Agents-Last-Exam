'use strict';
// Glicko-2, one game per rating period. Bounds follow lila
// modules/rating/src/main/Glicko.scala:43-55 (rating 400-4000, deviation 45-500,
// volatility at most 0.1, default 1500/500/0.09). tau 0.75 and the absence of
// inactivity-based deviation growth are Kingsrow simplifications (README).
const SCALE = 173.7178, TAU = 0.75, EPS = 1e-6;
const LIMITS = Object.freeze({MIN_RATING: 400, MAX_RATING: 4000, MIN_RD: 45, MAX_RD: 500, MAX_VOL: 0.1});
const DEFAULT = Object.freeze({rating: 1500, rd: 500, vol: 0.09, games: 0});

const g = phi => 1 / Math.sqrt(1 + 3 * phi * phi / (Math.PI * Math.PI));
const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));

// score: 1 win, 0.5 draw, 0 loss for `player` against `opponent`.
function update(player, opponent, score) {
  const p = player || DEFAULT, o = opponent || DEFAULT;
  const mu = (p.rating - 1500) / SCALE, phi = p.rd / SCALE, sigma = p.vol;
  const muJ = (o.rating - 1500) / SCALE, phiJ = o.rd / SCALE;
  const gJ = g(phiJ), E = 1 / (1 + Math.exp(-gJ * (mu - muJ)));
  const v = 1 / (gJ * gJ * E * (1 - E));
  const delta = v * gJ * (score - E);
  const a = Math.log(sigma * sigma);
  const f = x => {
    const ex = Math.exp(x);
    return ex * (delta * delta - phi * phi - v - ex) / (2 * Math.pow(phi * phi + v + ex, 2)) - (x - a) / (TAU * TAU);
  };
  let A = a, B;
  if (delta * delta > phi * phi + v) B = Math.log(delta * delta - phi * phi - v);
  else { let k = 1; while (f(a - k * TAU) < 0) k++; B = a - k * TAU; }
  let fA = f(A), fB = f(B);
  for (let i = 0; i < 100 && Math.abs(B - A) > EPS; i++) {
    const C = A + (A - B) * fA / (fB - fA), fC = f(C);
    if (fC * fB <= 0) { A = B; fA = fB; } else fA /= 2;
    B = C; fB = fC;
  }
  const sigmaNew = Math.exp(A / 2);
  const phiStar = Math.sqrt(phi * phi + sigmaNew * sigmaNew);
  const phiNew = 1 / Math.sqrt(1 / (phiStar * phiStar) + 1 / v);
  const muNew = mu + phiNew * phiNew * gJ * (score - E);
  return {
    rating: Math.round(clamp(muNew * SCALE + 1500, LIMITS.MIN_RATING, LIMITS.MAX_RATING) * 100) / 100,
    rd: Math.round(clamp(phiNew * SCALE, LIMITS.MIN_RD, LIMITS.MAX_RD) * 100) / 100,
    vol: Math.round(Math.min(sigmaNew, LIMITS.MAX_VOL) * 1e6) / 1e6,
    games: (p.games || 0) + 1
  };
}

module.exports = {update, DEFAULT, LIMITS};
