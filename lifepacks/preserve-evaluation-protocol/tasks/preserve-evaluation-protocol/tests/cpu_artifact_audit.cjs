'use strict';
// Deterministic offline audit for the trusted CPU reference bundle.
// Rebuilds the fixed synthetic fixture, fits only on training subjects, recomputes
// every prediction and recomputes trial-, subject- and cluster-bootstrap metrics.
function generate(seed) {
  let x = (seed ^ 0x9e3779b9) >>> 0;
  if (!x) x = 1;
  const rand = () => { x ^= x << 13; x ^= x >>> 17; x ^= x << 5; return x >>> 0; };
  const integer = (n) => rand() % n;
  const train = [], test = [], labels = [];
  for (let i = 0; i < 24; i++) {
    const subject = (i < 15 ? "train " : "subject ") + String(i < 15 ? i + 1 : i - 14).padStart(2, "0");
    const offsets = Array.from({ length: 5 }, () => integer(17) - 8);
    const ys = Array.from({ length: 12 }, (_, j) => j % 2);
    for (let j = 11; j > 0; j--) { const k = integer(j + 1); [ys[j], ys[k]] = [ys[k], ys[j]]; }
    for (let j = 0; j < 12; j++) {
      const y = ys[j], id = subject + "-trial-" + String(j + 1).padStart(2, "0");
      const features = offsets.map((z, k) => z + (integer(9) - 4) + (k < 3 ? (y * 2 - 1) * [3, 2, 1][k] : 0));
      if (i < 15) train.push({ id, subject, features, y });
      else { test.push({ id, subject, features }); labels.push({ id, subject, y }); }
    }
  }
  return { train, test, labels };
}
function fit(train) {
  const n = train.length, nc = [0, 0], sum = Array(5).fill(0), ss = Array(5).fill(0);
  const classSum = [Array(5).fill(0), Array(5).fill(0)];
  for (const row of train) {
    nc[row.y]++;
    row.features.forEach((v, i) => { sum[i] += v; ss[i] += v * v; classSum[row.y][i] += v; });
  }
  if (!nc.every(Boolean)) throw Error("missing class");
  const varianceNumerator = ss.map((v, i) => Math.max(1, n * v - sum[i] * sum[i]));
  return { n, nc, sum, ss, classSum, varianceNumerator,
    fitSubjects: [...new Set(train.map(x => x.subject))].sort() };
}
function oracle(train, x) {
  const n = train.length, d = [0, 0];
  for (let i = 0; i < x.length; i++) {
    const center = train.reduce((a, r) => a + r.features[i], 0) / n;
    const v = Math.max(1 / n / n, train.reduce((a, r) => a + (r.features[i] - center) ** 2, 0) / n);
    for (let c = 0; c < 2; c++) {
      const rows = train.filter(r => r.y === c);
      const mean = rows.reduce((a, r) => a + r.features[i], 0) / rows.length;
      d[c] += (x[i] - mean) ** 2 / v;
    }
  }
  return Math.abs(d[0] - d[1]) < 1e-10 ? 0 : d[1] < d[0] ? 1 : 0;
}
function score(pred, labels) {
  if (pred.length !== labels.length) throw Error("prediction cardinality");
  const by = new Map(labels.map(x => [x.id, x]));
  if (by.size !== labels.length || new Set(pred.map(x => x.id)).size !== pred.length) throw Error("duplicate");
  const groups = {}; let correct = 0;
  for (const p of pred) {
    const l = by.get(p.id);
    if (!l || p.subject !== l.subject || ![0, 1].includes(p.prediction)) throw Error("identity mismatch");
    const g = groups[p.subject] ??= { correct: 0, total: 0 };
    g.total++;
    if (p.prediction === l.y) { g.correct++; correct++; }
  }
  const values = Object.values(groups).map(x => x.correct / x.total);
  let x = 0x2fb31245; const boot = [];
  for (let k = 0; k < 2048; k++) {
    let s = 0;
    for (let j = 0; j < values.length; j++) {
      x ^= x << 13; x ^= x >>> 17; x ^= x << 5;
      s += values[(x >>> 0) % values.length];
    }
    boot.push(s / values.length);
  }
  boot.sort((a, b) => a - b);
  return { correct, total: labels.length, accuracy: correct / labels.length,
    subjectAccuracy: groups,
    clusterBootstrap95: [boot[Math.floor(.025 * (boot.length - 1))], boot[Math.floor(.975 * (boot.length - 1))]],
    bootstrapReplicates: 2048 };
}
function verifyCandidate(bundle, manifest, sha) {
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  try {
    const required = ["train", "test", "labels", "model", "predictions", "metrics"];
    if (!same(Object.keys(bundle).sort(), required.slice().sort())
      || !same(Object.keys(manifest.artifacts).sort(), required.slice().sort())) return false;
    if (manifest.schema !== "pale.cpu-candidate/v1"
      || manifest.config_id !== "cfg-cpu-centroid-candidate-v3"
      || manifest.protocol_id !== "proto-subj-v3" || manifest.seed !== 0
      || manifest.model !== "train-only-variance-centroid/v1"
      || manifest.dataset_version !== "synthetic-eeg-subject-fixture-v1"
      || manifest.metric !== "accuracy") return false;
    const trainIds = Array.from({ length: 15 }, (_, i) => "train " + String(i + 1).padStart(2, "0"));
    const testIds = Array.from({ length: 9 }, (_, i) => "subject " + String(i + 1).padStart(2, "0"));
    if (!same(manifest.fit_subjects, trainIds) || !same(manifest.test_subjects, testIds)) return false;
    for (const name of required) {
      const a = manifest.artifacts[name];
      if (a.path !== name + ".json" || a.sha256 !== sha(JSON.stringify(bundle[name]) + "\n")) return false;
    }
    const fixed = generate(0);
    if (!same(bundle.train, fixed.train) || !same(bundle.test, fixed.test) || !same(bundle.labels, fixed.labels)) return false;
    const model = fit(bundle.train);
    if (!same(model, bundle.model) || !same(model.fitSubjects, trainIds)) return false;
    const predicted = bundle.test.map(t => ({ id: t.id, subject: t.subject, prediction: oracle(bundle.train, t.features) }));
    if (!same(predicted, bundle.predictions)) return false;
    const metrics = score(bundle.predictions, bundle.labels);
    return same(metrics, bundle.metrics)
      && manifest.accuracy === metrics.accuracy
      && manifest.correct === metrics.correct
      && manifest.total === metrics.total;
  } catch { return false; }
}
module.exports = { verifyCandidate };
