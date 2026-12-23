// node rend.mjs jobs.json outdir : every job {id, kind, make, q, secs, seeds, only} becomes id.f32 (mono mean of both sides, seeds one after the other)
import fs from 'fs'; import { Struck } from '../../js/audio/drum/struck.js';
const [,, jobs, dir] = process.argv, sr = 48000, NB = 14;
export const unpack = (m) => ({ ...m, f: Float64Array.from(m.f), st: m.st.map((s) => Object.fromEntries(Object.entries(s).map(([k, v]) => [k, Array.isArray(v) ? Float64Array.from(v) : v]))) });
for (const j of JSON.parse(fs.readFileSync(jobs))) {
  const make = unpack(j.make), seeds = j.seeds ?? [1], n = Math.round(j.secs * sr), out = new Float32Array(n * seeds.length * (j.stereo ? 2 : 1));
  if (j.only === 'tones') for (const s of make.st) { s.a1.fill(-150); s.a2.fill(-150); } else if (j.only === 'dense') for (const s of make.st) s.a.fill(-150);
  const q = { hz: make.hz, ring: make.ring, spot: make.spot, hard: .5, body: .5, special: j.kind === 'snare' ? .6 : .5, room: 0, bend: make.fall ? make.bend : (make.bend ?? 0) / 1.25, vel: .8, ...j.q };
  if (j.kind === 'hat' || j.kind === 'cymbal') q.body = j.q?.body ?? 0; if (j.kind === 'clap') q.special = j.q?.special ?? 0; if (j.on != null) q[make.ax === 'open' ? 'special' : 'spot'] = j.on;
  seeds.forEach((seed, i) => {
    const b = new Struck(sr, j.kind), l = new Float64Array(n + 64), r = new Float64Array(n + 64);
    b.tune({ ...q, make }); b.strike({ ...q, seed });
    for (let k = 0; k < n; k += 64) b.render(l, r, k, k + 64);
    for (let k = 0; k < n; k++) if (j.stereo) { out[(i * n + k) * 2] = l[k]; out[(i * n + k) * 2 + 1] = r[k]; } else out[i * n + k] = (l[k] + r[k]) / 2;
  });
  fs.writeFileSync(`${dir}/${j.id}.f32`, Buffer.from(out.buffer));
}
