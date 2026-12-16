// Grooves, as on the M8: how many ticks (6 = one straight step) each step of a phrase lasts. A groove
// repeats over the 16 steps and is stretched so that the 16 steps last as long as straight ones:
// every track stays in step with the others at the bar, only the steps inside move (7 5 = a light
// shuffle; 3 3 does not double the speed). Groove 00 is straight and fixed: there SWING (PROJECT)
// and SW (MIXER) apply. Each track picks its groove on the GROOVE page.
export const GROOVES = 16;
export const TICK_MAX = 0x18; // 24 ticks: four straight steps
export const STRAIGHT = [6, 6];
const PRESETS = { 1: [7, 5], 2: [8, 4], 3: [9, 3], 4: [5, 7] };

export function defaultGrooves() {
  return Array.from({ length: GROOVES }, (_, i) => ({ t: [...(PRESETS[i] ?? STRAIGHT)] }));
}

/** The groove a track plays (0 = straight, with swing). */
export function trackGroove(p, tr) {
  const g = p.tracks?.[tr]?.groove ?? 0;
  return g > 0 && g < GROOVES && p.grooves?.[g]?.t?.length ? g : 0;
}

/** Where each of the 16 steps starts, in straight steps (17 values, the last is 16). */
export function groovePos(ticks) {
  const raw = Array.from({ length: 16 }, (_, k) => Math.max(1, ticks[k % ticks.length] || 6));
  const total = raw.reduce((a, b) => a + b, 0);
  const pos = new Float64Array(17);
  for (let k = 0; k < 16; k++) pos[k + 1] = pos[k] + (raw[k] * 16) / total;
  pos[16] = 16;
  return pos;
}
