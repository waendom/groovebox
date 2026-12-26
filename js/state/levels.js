// Fixed output trims in dB, measured dry at velocity 60 hex across registers.
// No detector in the audio path. Leave the attack, velocity curve, VOL, FX
// and mixer available to the player. Short hits keep room for transients.
const synth = {
  INIT:-11, REESE:-12, 'SUB BASS':-5, 'ACID BASS':-13, 'FAT BASS':-11,
  WOBBLE:-15, SUPERSAW:-10, HOOVER:-10, STRINGS:-10, 'WARM PAD':-9,
  PLUCK:-9, 'SQR LEAD':-14, 'FM BELL':0, BRASS:-13, ORGAN:-5, RISER:2,
  ENSEMBLE:-4, FLUTE:-8,
};
const fm = {
  INIT:-3, 'E.PIANO':1, 'FM BELL':0, 'FM BASS':1, BRASS:-5, MARIMBA:5,
  ORGAN:-4, PLUCK:6, GLASS:-3, NYLON:0, ACOUSTIC:0, 'JAZZ GTR':-2,
  'MUTE GTR':4, VIOLIN:-6, CELLO:-3, PIZZ:-1, UPRIGHT:0, FINGER:-2,
  PICKED:-2, FRETLESS:-2, CLARINET:-7, OBOE:-8, SAX:-8, TRUMPET:-9,
  TROMBONE:-6, 'FR.HORN':-6, TUBA:-6,
};
const macry = [3,3,0,-3,-5,2,3,11];
const acoustic = [0,7,7,1,2,0,-3,0,0,0,-5,1.5,0,0,-5,0,-1,-3,-2,-1,-2,-3];
const pads = [-9,-7,4,5,-3,-3,0,5,-7];
const singers = [0.1, 1.1, -1.1, 0, -0.3, 2.2];
const kits = { '808':2, '909':-2, TECH:-4, HOUS:-1, TRAP:-3, '80S':-2, BOOM:-1, ELEC:-3 };
const gain = db => 10 ** (db / 20);
function patchDb(o) {
  const d = (o.type === 'synth' ? synth : fm)[String(o.name ?? '').trim()];
  return Number.isFinite(d) ? d : o.type === 'synth' ? -9 : -3;
}

// Old songs only have the name. Pin the trim once, so renaming a patch
// cannot change its level, including after saving and reopening a song.
export function pinLevel(o) {
  if ((o.type === 'fm' || o.type === 'synth') && !Number.isFinite(o.trimDb)) o.trimDb = patchDb(o);
  return o;
}
// Render fixed source material at its authored level. Applying a pad trim
// while baking BREAK or BOOMBAP changes the samples underneath existing
// slice markers. Only their sampler should set the final playback gain.
// The flag belongs to a temporary render instance, never to project data.
const originals = new WeakSet();
export function atSourceLevel(o) {
  originals.add(o);
  return o;
}

export function sourceGain(o) {
  if (originals.has(o)) return 1;
  switch (o.type) {
    case 'synth': case 'fm':
      return gain(Number.isFinite(o.trimDb) ? Math.min(9, Math.max(-18, o.trimDb)) : patchDb(o));
    case 'acoustic': return gain(acoustic[o.p.model] ?? 0);
    case 'choir': return gain(1);
    case 'macry': return gain(macry[o.p.model] ?? 0);
    case 'sampler': if (o.flat) return 1; // a frozen track (freeze.js): as loud as it was recorded
      return gain(o.sample === 'F06' || o.sample === 'F07' ? -10 : -7);
    case 'vocoder': return gain(1);
    case 'grain': return gain(o.p.src ? 0 : -1);
    case 'singer': return gain(8.5 + (singers[o.p.voice] ?? 0));
    default: return 1;
  }
}
export function drumGain(pad, kit) {
  if (originals.has(kit) || pad.model > 8) return 1; // (simulated drums are measured to one loudness: js/audio/drum/makes.js)
  const d = kits[kit?.tag];
  return gain((pads[pad.model] ?? 0) + (Number.isFinite(d) ? d : 0));
}
