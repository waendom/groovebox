// Hits in a sample, for slices that start where something is struck (SLICES FREE in the sampler).
//
// The level is measured in short frames (5.3 ms at 48 kHz); a hit is a frame that is clearly louder
// than the frames just before it (+8 dB over their average, and above -45 dBFS), at least 70 ms
// after the last hit. The strongest ones are kept, at most `max`, and the first slice always starts
// at the very beginning, so nothing before the first hit is lost.

/** Positions (0..1 of the sample) where the slices start, ascending, the first one 0. */
export function detectHits(ch, sr, max = 16) {
  const a = ch[0], b = ch[1] ?? ch[0], n = a.length;
  if (!n) return [0];
  const F = 256, frames = Math.floor(n / F);
  const db = new Float32Array(frames);
  for (let f = 0; f < frames; f++) {
    let e = 0;
    for (let i = f * F; i < (f + 1) * F; i++) { const x = 0.5 * (a[i] + b[i]); e += x * x; }
    db[f] = 10 * Math.log10(e / F + 1e-12);
  }
  const gap = Math.ceil((0.07 * sr) / F), look = 8;
  const found = [];
  let last = -gap;
  for (let f = 1; f < frames; f++) {
    let avg = 0, k = 0;
    for (let j = Math.max(0, f - look); j < f; j++) { avg += 10 ** (db[j] / 10); k++; }
    const before = 10 * Math.log10(avg / Math.max(1, k) + 1e-12);
    const rise = db[f] - before;
    if (db[f] > -45 && rise > 8 && f - last >= gap) { found.push({ f, rise }); last = f; }
  }
  const keep = found.sort((x, y) => y.rise - x.rise).slice(0, max - 1).map((x) => (x.f * F) / n);
  const cuts = [0, ...keep.filter((x) => x > 0.01).sort((x, y) => x - y)];
  return cuts.slice(0, max);
}

/** Even slices, when a sample has no clear hits or the user starts from scratch. */
export const evenCuts = (k) => Array.from({ length: k }, (_, i) => i / k);

/**
 * The slice points of a sampler in SLICES FREE (kept in the instrument, so each sampler has its
 * own). Found at the hits the first time, and again when the sample changes. null while the sample
 * is still loading.
 */
export function cutsOf(inst, lib) {
  if (inst.cuts?.length && inst.cutsFor === inst.sample) return inst.cuts;
  const e = lib?.info(inst.sample);
  if (!e?.ch) { lib?.ensure?.(inst.sample); return null; }
  inst.cuts = detectHits(e.ch, e.sr);
  inst.cutsFor = inst.sample;
  return inst.cuts;
}
