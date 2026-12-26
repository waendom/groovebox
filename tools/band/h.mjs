// harness: node with ROOT=/path/to/repo
const ROOT = process.env.ROOT ?? new URL('../..', import.meta.url).pathname.replace(/\/$/, '');
const im = (f) => import(`${ROOT}/js/${f}`);
export const { Player } = await im('sequencer/player.js');
export const { migrateProject } = await im('state/migrate.js');
export const setup = await im('ensemble/setup.js');
export const { firstCall, PARTS } = await im('ensemble/firstcall.js');
export const { NOTE_OFF } = await im('state/notes.js');
export const demo = await im('state/demo.js');
export const presets = await im('state/presets.js');
export const bandState = await im('state/band.js');
export const memory = await im('ensemble/memory.js');
export const harmony = await im('ensemble/harmony.js');
export const copy = (x) => JSON.parse(JSON.stringify(x));
export function play(p, bars, { opts = { mode: 'song', row: 0 }, before = null, salt = null, debug = false, ears = null } = {}) {
  const voices = new Map(), log = [];
  const e = { unlock() {}, resyncFx() {}, allNotesOff() {}, stopSequenced() {}, hit() {}, click() {}, fxTransport() {}, fxCommand() {}, motionValue() {}, now: 0, stepDur: () => 15 / p.bpm,
    voice(tr, id, slot = 0) { const key = [tr, id, slot].join(':'); if (!voices.has(key)) voices.set(key, { inst: p.instruments[id], instId: id, vibrato() {}, setBend() {}, setBreath() {}, setDamping() {}, pan() {}, slide() {}, setCutoff() {}, setReso() {}, noteOn(n, v, t) { log.push({ tr, id, n, v, t }); }, noteOff(t) { log.push({ tr, id, off: true, t }); } }); return voices.get(key); },
    drum(tr, id, pad, t, v) { log.push({ tr, id, pad, t, v }); } };
  const pl = new Player(p, e, { clock: false });
  pl.startClock = () => {}; pl.lookahead = .001; pl.band.debug = debug;
  if (salt !== null) { pl.band.salt = salt; pl.band.keepSalt = true; }
  if (ears) pl.band.ears = ears;
  const heard = [], tell = pl.band.heard.bind(pl.band);
  pl.band.heard = (q, tr, x) => { tell(q, tr, x); if (x.st && x.fired && !x.fired.skip && x.st.n !== null) heard.push({ at: pl.stepIndex, tr, inst: x.inst, role: p.band?.players?.[x.inst]?.role, st: x.st, gen: x.gen, n: x.fired.n, v: x.fired.vel }); };
  if (!pl.start(opts)) throw new Error('no start');
  for (let i = 0; pl.stepIndex < bars * 16 && i < bars * 16 * 64; i++) { before?.(pl, pl.stepIndex, e); e.now = Math.max(e.now, pl.next); pl.schedule(); }
  return { pl, e, log, heard: heard.filter((x) => x.at < bars * 16) };
}
