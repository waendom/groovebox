// Groups: up to four buses A..D that tracks can go through on their way to the master, each with a level, a mute and
// two effects of its own (MIXER/GROUPS). A song has them only once a track was put into one: p.groups[g] = { name,
// vol, mute }, p.tracks[t].group = 0..3 (none: straight to the master), their effects p.fx[GROUP_CH + g].
import { GROUPS, GROUP_CH, defaultSlots, chOf } from './fxdefs.js';

const LETTER = 'ABCD';
export const groupName = (g) => LETTER[g];
export const defaultGroups = () => Array.from({ length: GROUPS }, (_, g) => ({ name: `GROUP ${LETTER[g]}`, vol: 0xd8, mute: false }));
/** The channels behind the tracks, the master and the input: the groups, then the tracks 9 to 16. */
export function fillChannels(p) {
  const want = p.tracks.length > 8 ? chOf(p.tracks.length - 1) + 1 : p.groups ? GROUP_CH + GROUPS : 0;
  while (p.fx.length < want) p.fx.push({ slots: defaultSlots(p.fx.length) });
}
export const membersOf = (p, g) => p.tracks.flatMap((t, i) => (t.group === g ? [i] : []));
/** Track tr into group g (null: out of its group). */
export function setGroup(p, tr, g) {
  if (g === null || g === undefined) { delete p.tracks[tr].group; return; }
  p.groups ??= defaultGroups();
  fillChannels(p);
  p.tracks[tr].group = g;
}
const OF_ROLE = { DRUMS: 0, PERC: 0, BASS: 1, KEYS: 2, GUITAR: 2, PAD: 2, STRINGS: 2, ARP: 2, TEXTURE: 2, LEAD: 3, WINDS: 3 };
const NAMES = ['DRUMS', 'BASS', 'HARMONY', 'MELODY'];
/** Every track into the group its role suggests: roles[t] = a role or null. Returns how many went somewhere. */
export function groupByRole(p, roles) {
  p.groups ??= defaultGroups();
  let n = 0;
  roles.forEach((role, t) => { const g = OF_ROLE[role]; if (g === undefined) return; setGroup(p, t, g); n++; });
  p.groups.forEach((x, g) => { if (/^GROUP [A-D]$/.test(x.name) && membersOf(p, g).length) x.name = NAMES[g]; });
  return n;
}
export function sanitizeGroups(p) {
  const byte = (v, d) => (Number.isInteger(v) ? Math.max(0, Math.min(255, v)) : d);
  for (const t of p.tracks ?? []) if (t.group !== undefined && !(p.groups && Number.isInteger(t.group) && t.group >= 0 && t.group < GROUPS)) delete t.group;
  if (p.groups === undefined) return;
  if (!Array.isArray(p.groups)) { delete p.groups; for (const t of p.tracks) delete t.group; return; }
  p.groups = defaultGroups().map((d, g) => { const x = p.groups[g] ?? d; return { name: String(x.name ?? d.name).slice(0, 8), vol: byte(x.vol, d.vol), mute: !!x.mute }; });
}
