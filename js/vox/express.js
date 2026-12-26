// How something is sung, apart from what and by whom: one set of continuous controls (core.js CONTROLS) that the singer's
// habits, the mood, the knobs and later a virtual singer all add to. A mood is a direction, not a preset: it can be
// dosed and mixed. Growl, runs, belting and the like would become further directions here.
import { CONTROLS, CONTROL_KEYS } from './controls.js';
import { SINGERS } from './singers.js';

/** Changes to the controls at full strength; lag = seconds behind (+) or before (-) the beat, range = how much loud and soft differ, artic = consonants. */
export const MOODS = [
  { name: 'NEUTRAL' },
  { name: 'SOULFUL', scoop: 0.4, vib: 0.22, vibdelay: 0.08, port: 0.16, breath: 0.07, tension: -0.04, fall: 0.18, drift: 0.12, lag: 0.014, range: 0.5 },
  { name: 'MELANCHOLIC', power: -0.2, breath: 0.16, bright: -0.12, tension: -0.12, vibrate: -0.2, fall: 0.4, port: 0.22, drift: 0.16, lag: 0.02, range: 0.2, artic: -0.15 },
  { name: 'INTIMATE', power: -0.34, breath: 0.36, tension: -0.16, bright: -0.06, vib: -0.18, scoop: 0.05, drift: 0.06, register: 0.12, lag: 0.008, range: -0.3, artic: -0.05 },
  { name: 'AGGRESSIVE', power: 0.36, tension: 0.36, rough: 0.4, bright: 0.18, breath: -0.1, scoop: 0.2, vib: -0.16, port: -0.2, lag: -0.008, range: 0.35, artic: 0.35 },
  { name: 'EUPHORIC', power: 0.24, bright: 0.18, tension: 0.1, vib: 0.22, vibrate: 0.12, vibdelay: -0.14, scoop: 0.22, register: 0.06, lag: -0.004, range: 0.3, artic: 0.1 },
];
/** How far a knob reaches: [width, true = the middle of the knob is "as the singer does it"]. */
export const REACH = { tension: [1, true], breath: [1.2, true], power: [0.9, true], bright: [0.9, true], size: [1, true], vib: [1.3, true], vibrate: [1, true], vibdelay: [1, true], drift: [1.3, true], scoop: [1.3, true], port: [1.3, true], rough: [1, false], fall: [1, false], register: [1, false] };
const REST = CONTROL_KEYS.map((k) => CONTROLS[k]), WAY = CONTROL_KEYS.map((k) => REACH[k][0]), HALF = CONTROL_KEYS.map((k) => (REACH[k][1] ? 0.5 : 0));
const HABIT = SINGERS.map((s) => CONTROL_KEYS.map((k) => s.use[k] ?? CONTROLS[k])), TURN = MOODS.map((m) => CONTROL_KEYS.map((k) => m[k] ?? 0));

/** Writes the controls of the moment into out[] (order: CONTROL_KEYS). knob(i) = 0 to 1. Nothing is allocated: audio thread. */
export function controlsInto(out, singer, mood, second, mix, much, knob) {
  const use = HABIT[singer] ?? REST, a = TURN[mood] ?? TURN[0], b = TURN[second] ?? TURN[0];
  for (let i = 0; i < REST.length; i++) { const v = use[i] + much * (a[i] * (1 - mix) + b[i] * mix) + (knob[i] - HALF[i]) * WAY[i]; out[i] = v < 0 ? 0 : v > 1 ? 1 : v; }
  return out;
}
/** The same by name, for pages, tests and whoever steers a singer without knobs: { mood, second, mix, much } → { tension, breath, … }. */
export function controlsOf(singer, { mood = 0, second = 0, mix = 0, much = 1 } = {}) { const v = controlsInto([], singer, mood, second, mix, much, HALF); return Object.fromEntries(CONTROL_KEYS.map((k, i) => [k, v[i]])); }
/** What a mood does to time, loudness and consonants: { lag (s), range, artic }. */
export function habitsOf(mood, second = 0, mix = 0, much = 1) {
  const a = MOODS[mood] ?? MOODS[0], b = MOODS[second] ?? MOODS[0], f = (k) => much * ((a[k] ?? 0) * (1 - mix) + (b[k] ?? 0) * mix);
  return { lag: f('lag'), range: f('range'), artic: f('artic') };
}
