'use strict';
// Caption timing for dev/dataset/text.cjs. Captions exist only while someone speaks: each passage is spoken at about 150
// words a minute, cut into 6- to 14-second segments, with silent stretches between passages for demonstrations.

// Caption segments: each passage spoken at about 150 words a minute in 6- to 14-second segments, with silent stretches
// between passages filling the rest of the video.
function segments(r, list, duration) {
  const spoken = list.map(p => p.join(' ').split(/\s+/).filter(Boolean)).map(w => ({words: w, seconds: Math.round(w.length / (2.5 * (0.92 + 0.16 * r.next())))}));
  const talk = spoken.reduce((n, s) => n + s.seconds, 0), quiet = Math.max(0, duration - talk - 5), gaps = spoken.length - 1;
  const weights = Array.from({length: gaps}, () => 0.5 + r.next()), total = weights.reduce((n, w) => n + w, 0) || 1;
  const out = [];
  let at = r.int(0, 3);
  spoken.forEach((s, i) => {
    let w = 0, left = s.seconds;
    while (w < s.words.length) {
      const seconds = Math.min(left, r.int(6, 14)), count = Math.max(3, Math.round(s.words.length * seconds / s.seconds));
      const last = w + count >= s.words.length || left - seconds < 4;
      const take = last ? s.words.length - w : count, length = last ? left : seconds;
      out.push({start_s: at, end_s: Math.min(duration, at + Math.max(2, length)), text: s.words.slice(w, w + take).join(' ')});
      at = out[out.length - 1].end_s; w += take; left -= length;
    }
    if (i < gaps) at = Math.min(duration - 1, at + Math.round(quiet * weights[i] / total));
  });
  return out.filter(s => s.end_s > s.start_s);
}

module.exports = {segments};
