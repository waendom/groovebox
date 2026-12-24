// Which of CURVES, TURING, RHYTHM, BAND and JAM the phrase you are at uses (ui.phraseId on ui.track): their letters stay on
// the map on every page (screens/map.js). It goes by what is stored, not by what sounds just now, so nothing flickers.
import { phraseInsts } from './turing.js';

export function phraseUses({ project: p, ui }) {
  const ph = p.phrases?.[ui.phraseId], home = p.band?.home?.[ui.track] ?? null;
  const insts = phraseInsts(ph);
  // a track without a written instrument is played by the one that has its place there
  if (!insts.length && home !== null) insts.push(home);
  const on = insts.map((i) => p.machines?.[i]).filter((m) => m?.mode);
  return {
    curves: !!ph?.some((st) => st.locks?.length) || Object.values(p.motion?.[ui.phraseId] ?? {}).some((lane) => lane?.some?.((v) => v !== null && v !== undefined)),
    turing: on.length > 0 || !!p.turing?.[ui.track]?.mode,
    rhythm: on.some((m) => (m.src ?? 'PHRASE') !== 'PHRASE'),
    band: !!p.band?.on && insts.some((i) => p.band.players?.[i]),
    jam: !!p.band?.on && Object.keys(p.band.players ?? {}).length > 0, // (its sliders move the whole band, whatever the track)
  };
}
