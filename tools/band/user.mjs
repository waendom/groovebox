// songs with the user's own parts: a melody, a written drum part with a fill, verse and chorus
import { play, migrateProject, setup, NOTE_OFF, demo, presets, memory } from './h.mjs';
const { ph, chain, emptyProject } = demo;
export function song({ fill = true, mode = 'EVOLVE', f = null } = {}) {
  const p = emptyProject(); p.name = 'MINE'; p.bpm = 100; p.seed = 5; p.key = { root: 9, scale: 2 };
  const has = (l, n) => l.map((g) => g()).find((x) => x.name === n);
  p.instruments = { 1: presets.kitPreset('STUDIO'), 2: has(presets.CLASSIC_PRESETS, 'FINGER'), 3: presets.fmPreset('E.PIANO'), 4: presets.synthPreset('PLUCK'), 5: has(presets.ACOUSTIC_PRESETS, 'SAX') };
  const beat = (more = {}) => { const o = {}; for (let i = 0; i < 16; i += 2) o[i] = 'F#4 50 01'; return ph({ ...o, 0: 'C-4 74 01', 4: 'D-4 70 01', 10: 'C-4 60 01', 12: 'D-4 70 01', ...more }); };
  p.phrases = {
    0: beat(), 1: fill ? beat({ 8: 'D-4 50 01', 9: 'D-4 48 01', 10: 'D-4 58 01', 11: 'D-4 60 01', 12: 'D-4 66 01', 13: 'D-4 60 01', 14: 'D-4 70 01', 15: 'D-4 78 01' }) : beat(),
    0x10: ph({}), 0x20: ph({}), 0x50: ph({}),
    0x30: ph({ 0: 'A-4 60 04', 3: 'C-5 60 04', 6: 'E-5 68 04', 8: 'D-5 60 04' }), 0x31: ph({}), 0x32: ph({ 0: 'A-4 60 04', 3: 'C-5 60 04', 6: 'G-5 68 04', 8: 'E-5 60 04' }), 0x33: ph({}),
    0x40: ph({ 0: 'E-5 60 04', 2: 'E-5 58 04', 4: 'G-5 68 04', 6: 'E-5 60 04', 8: 'D-5 60 04', 10: 'C-5 60 04', 12: 'D-5 60 04' }),
  };
  p.chains = { 0: chain(0, 0, 0, 1), 1: chain(0x10, 0x10, 0x10, 0x10), 2: chain(0x20, 0x20, 0x20, 0x20), 3: chain(0x30, 0x31, 0x32, 0x33), 4: chain(0x40, 0x40, 0x40, 0x40), 5: chain(0x50, 0x50, 0x50, 0x50), 6: chain(0x31, 0x31, 0x31, 0x31) };
  const row = (mel) => [0, 1, 2, mel, 5, null, null, null];
  p.song[0] = row(3); p.song[1] = row(3); p.song[2] = row(4); p.song[3] = row(3); p.song[4] = row(6); p.song[5] = row(3);
  const b = p.band = bandDefault(p); b.on = 1; b.mode = mode; b.home = [null, 2, 3, null, 5, null, null, null];
  const pl = (role, uid, prof, more) => ({ ...bandPlayer(role, uid, prof), ...more });
  b.players = { 2: pl('BASS', 1, 'melodic'), 3: pl('KEYS', 2, 'soul'), 5: pl('WINDS', 3, 'reply') };
  b.links = [{ a: 1, b: 2, how: 0, amt: 60, win: 0, on: 1 }, { a: 4, b: 5, how: 2, amt: 90, win: 1, on: 1 }];
  b.chords = { 0: { len: 4, list: [{ at: 0, r: 9, n: 'MIN7' }, { at: 16, r: 5, n: 'MAJ7' }, { at: 32, r: 0, n: 'MAJ7' }, { at: 48, r: 7, n: 'DOM7' }] } };
  f?.(p);
  return migrateProject(p);
}
import { bandState } from './h.mjs';
const bandDefault = (p) => bandState.defaultBand(p.seed), bandPlayer = bandState.defaultPlayer;
if (process.argv[1].endsWith('user.mjs')) {
  const p = song(); const st = [];
  const r = play(p, 24, { before(pl) { const b = pl.band; if (b.story && !st[b.bar]) st[b.bar] = `${b.bar + 1} ${b.story.letter}${b.story.nth + 1} t${b.story.t.toFixed(2)} front ${b.front} (${p.band.players[b.front]?.role ?? p.instruments[b.front]?.name}) written ${b.written ? b.written.from : '-'} fill ${b.cue.fill ? b.cue.fill.by : '-'} idea ${b.idea ? b.idea.src + b.idea.on : ''} ${b.idea ? b.idea.iv : ''} | ${b.said.filter((x) => x.bar === b.bar - 1).map((x) => x.role + ' ' + x.text).join('; ')}`; } });
  console.log(st.join('\n'));
  const { writeFileSync } = await import('node:fs');
  writeFileSync('user.json', JSON.stringify({ id: 'MINE', bars: 24, notes: r.heard.filter((x) => x.st.n !== NOTE_OFF).flatMap((x) => [{ n: x.n, v: x.v, len: x.st.len }, ...(x.st.notes ?? []).map((y) => ({ n: y.n, v: y.v / 127, len: y.len }))].map((y) => [x.at, x.role ?? (x.inst === 1 ? 'DRUMS' : 'LEAD'), 0, y.n, y.v, (y.len ?? 32) / 16, x.inst === 1 ? 1 : 0, '', ''])), st: [], said: [], roles: ['LEAD', 'WINDS', 'KEYS', 'BASS', 'DRUMS'] }));
}
