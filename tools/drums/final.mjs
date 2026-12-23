// every make as a pad plays it (bytes, packet, kit): final/<kind>_<n>_<state>.f32 mono, two hits
import fs from 'fs'; import { oneHit } from '../../js/audio/drum/one.js'; import { numbersOf } from '../../js/audio/drum/packet.js'; import { KINDS, makeNames, makeInfo, makeOf } from '../../js/audio/drum/makes.js'; import { rv } from '../../js/state/realdrums.js'; import { DRUM_PARAMS, DRUM_REAL, defaults } from '../../js/state/schema.js';
const dir = new URL('./final/', import.meta.url).pathname, list = []; fs.mkdirSync(dir, { recursive: true });
KINDS.forEach((kind, m) => makeNames(m).forEach((name, at) => makeOf(m, at).st.forEach((st, k) => {
  const i = makeInfo(m, at), u = { make: at, hz: i.hz, ring: i.ring, spot: i.spot, bend: i.bend, alive: 0, body: m === 3 || m === 4 ? 0 : 0.5, x: m === 1 ? 0.6 : m === 5 ? 0 : 0.5 };
  if (i.ax) u[i.ax === 'open' ? 'x' : 'spot'] = st.at;
  const pad = { name: 'X', model: DRUM_REAL + m, route: 0, choke: 0, p: { ...defaults(DRUM_PARAMS), ...rv(DRUM_REAL + m, u) } }, n = 48000 * 2, all = new Float32Array(n * 2);
  for (const seed of [1, 2]) { const [l, r] = oneHit(numbersOf(pad, 0.8, { seed }), 48000, n); for (let j = 0; j < n; j++) all[(seed - 1) * n + j] = (l[j] + r[j]) / 2; }
  fs.writeFileSync(`${dir}${kind}_${at}_${k}.f32`, Buffer.from(all.buffer)); list.push([kind, name, st.at, `${kind}_${at}_${k}.f32`, !!i.mach]);
})));
fs.writeFileSync(dir + 'list.json', JSON.stringify(list)); console.log(list.length);
