// MOVING PARTS: an example for LANES, simulated drums and WANDER. Nothing but the chords of the piano is written; the drum
// kit, the hands, the bass and the vibraphone are patches that go on developing over a progression of eight bars.
import { emptyProject, ph, chain } from '../state/demo.js';
import { kitPreset, fmPreset, acousticPreset, synthPreset } from '../state/presets.js';
import { defaultFx, fxSlot } from '../state/fxdefs.js';
import { defaultBand } from '../state/band.js';
import { defaultMachine, setKnob } from '../state/turing.js';
import { emptyLane, sanitizeLanes, LANES } from '../state/lanes.js';

export const MOVING = { drums: 1, hands: 2, bass: 3, keys: 4, vibes: 5, pad: 6 };

const lane = (pad, from, hits, cycle, more = {}) => ({ ...emptyLane(pad), on: 1, from, hits, cycle, ...more });
const patch = (inst, list, { form = 35, span = 8, ...more } = {}) => {
  const m = { ...defaultMachine(inst), mode: 1, src: 'LANES', form, span, lanes: Array.from({ length: LANES }, (_, i) => list[i] ?? emptyLane(i)), ...more };
  setKnob(m, more.knob ?? m.knob);
  sanitizeLanes(m);
  return m;
};

export function movingParts() {
  const p = emptyProject(), { drums, hands, bass, keys, vibes, pad } = MOVING;
  p.name = 'MOVING PARTS';
  p.bpm = 98; p.swing = 55; p.seed = 23;
  p.key = { root: 2, scale: 3 }; // D dorian
  p.instruments = { [drums]: kitPreset('STUDIO'), [hands]: kitPreset('HANDS'), [bass]: acousticPreset('UPRIGHT'), [keys]: fmPreset('E.PIANO'), [vibes]: acousticPreset('VIBES'), [pad]: synthPreset('WARM PAD') };
  for (const x of p.instruments[drums].pads) x.p.wander = 46;
  for (const x of p.instruments[hands].pads) x.p.wander = 84;
  const inst = (id) => ph({ 0: `--- -- 0${id}` });
  p.phrases = {
    0x10: inst(drums), 0x20: inst(hands), 0x30: inst(bass), 0x50: inst(vibes),
    // the only thing written: Dm9 and G, Bbmaj7 and A in answer
    0x40: ph({ 0: 'D-3 48 04', 6: 'D-3 2C 04', 11: 'D-3 38 04' }), 0x41: ph({ 0: 'G-3 44 04', 7: 'G-3 30 04' }), 0x42: ph({ 0: 'A#2 48 04', 6: 'A#2 2C 04', 11: 'A#2 36 04' }), 0x43: ph({ 0: 'A-2 44 04', 7: 'A-2 34 04', 13: 'A-2 28 04' }),
    0x60: ph({ 0: 'D-3 30 06' }), 0x61: ph({ 0: 'A#2 30 06' }),
  };
  const chords = { 0x40: [3, 7, 10, 14], 0x41: [4, 7, 10], 0x42: [4, 7, 11], 0x43: [5, 7, 10], 0x60: [7, 12], 0x61: [7, 16] };
  for (const [id, steps] of Object.entries(chords)) for (const st of p.phrases[id]) if (st.n !== null) { st.len = id >= 0x60 ? 64 : 34; st.notes = steps.map((d, i) => ({ n: st.n + d, v: Math.max(20, st.v - 6 * i), len: st.len })); }
  const eight = (a) => chain(...a, ...a);
  p.chains = {
    0x10: eight([0x10, 0x10, 0x10, 0x10]), 0x20: eight([0x20, 0x20, 0x20, 0x20]), 0x30: eight([0x30, 0x30, 0x30, 0x30]), 0x50: eight([0x50, 0x50, 0x50, 0x50]),
    0x40: chain(0x40, 0x40, 0x41, 0x41, 0x42, 0x42, 0x43, 0x43), 0x60: chain(0x60, 0x60, 0x60, 0x60, 0x61, 0x61, 0x61, 0x61),
  };
  p.song[0] = [0x10, 0x20, 0x30, 0x40, 0x50, 0x60, null, null];
  ['DRUMS', 'HANDS', 'BASS', 'KEYS', 'VIBES', 'PAD'].forEach((name, i) => { p.tracks[i].name = name; p.tracks[i].vol = [0xc8, 0xa0, 0xcc, 0x90, 0xb0, 0x60][i]; });
  const at = (r, n, bar) => ({ r, n, at: bar * 16 });
  p.band = { ...defaultBand(p.seed), chords: { 0: { len: 8, list: [at(2, 'MIN9', 0), at(7, 'DOM7', 2), at(10, 'MAJ7', 4), at(9, 'SUS4', 6)] } } };
  p.machines = {
    [drums]: patch(drums, [
      lane(0, 'PLACES', 4, 16, { drift: 24, punch: 40 }), lane(2, 'PLACES', 2, 16, { drift: 7, punch: 25 }), lane(5, 'PLACES', 10, 16, { drift: 18, punch: 70, burst: 5 }),
      lane(6, 'COINS', 1, 16, { drift: 45, logic: 'NOT', with: 1 }), lane(14, 'COINS', 5, 14, { drift: 30, punch: 50, logic: 'NOT', with: 1 }), lane(7, 'EUCLID', 5, 16, { drift: 20, cha: 45, logic: 'NOT', with: 2 }),
      lane(3, 'LANE', 1, 16, { shift: 3, cha: 40, with: 0, punch: 20 }), lane(9, 'PLACES', 2, 32, { drift: 40, cha: 65, burst: 25 }),
    ], { form: 40 }),
    [hands]: patch(hands, [
      lane(3, 'EUCLID', 4, 15, { drift: 16, punch: 45 }), lane(2, 'EUCLID', 5, 13, { drift: 22, punch: 60, logic: 'NOT', with: 0 }), lane(0, 'COINS', 4, 11, { drift: 35, punch: 55, burst: 14 }),
      lane(10, 'EUCLID', 5, 16, { drift: 0, punch: 15 }), lane(13, 'DIVIDE', 2, 16, { shift: 1, punch: 60, drift: 0 }), lane(6, 'COINS', 2, 21, { drift: 30, cha: 60 }),
    ], { form: 60, span: 16 }),
    [bass]: patch(bass, [
      lane(1, 'PLACES', 1, 16, { drift: 0, punch: 20 }), lane(0, 'PLACES', 4, 16, { drift: 26, punch: 35, logic: 'NOT', with: 0 }), lane(3, 'COINS', 1, 12, { drift: 30, cha: 55, logic: 'NOT', with: 1 }),
    ], { form: 25, low: 36, notes: 6, knob: 82 }),
    [vibes]: patch(vibes, [
      lane(0, 'COINS', 4, 13, { drift: 30, punch: 50, cha: 80 }), lane(4, 'LANE', 2, 16, { shift: 5, cha: 45, with: 0, punch: 20 }),
    ], { form: 80, span: 8, low: 62, notes: 9, knob: 70 }),
  };
  p.fx = defaultFx();
  p.fx[1].slots[1] = fxSlot('reverb', true, [70, 150, 34]);
  p.fx[4].slots[1] = fxSlot('syncdelay', true, [4, 90, 60]);
  p.master.verb = 40;
  return p;
}
