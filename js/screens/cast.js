// CAST (from BAND): who plays where. The tracks of the bank, each with its instrument and its role in the band, so the
// roles can be seen and given in one place: EDIT+←→ another role, EDIT+↑↓ moves the whole track up or down (with
// chains, level, effects and connections, state/tracks.js), GIVE ROLES makes every written part a member of the band.
import { hex } from '../state/notes.js';
import { bandOf } from '../state/band.js';
import { ROLES } from '../ensemble/profiles.js';
import { assign, guessRole, trackInsts, blockOf } from '../ensemble/setup.js';
import { bankTracks, bankFrom } from '../state/tracks.js';
import { frozenIn } from '../state/freeze.js';
import { rowsPage } from './rows.js';

/** What plays on a track around the song's cursor: { inst, notes, role, given } or null. */
function onTrack(p, t, row) {
  const list = trackInsts(p, t, blockOf(p, row)), home = p.band?.home?.[t] ?? null, inst = list[0]?.inst ?? home;
  if (inst === null || inst === undefined || !p.instruments[inst]) return null;
  const role = p.band?.players[inst]?.role ?? null;
  return { inst, notes: list[0]?.notes ?? [], role, more: list.length - 1 };
}
function give(p, t, x, role) {
  const b = bandOf(p);
  assign(p, x.inst, role, { tr: role && b.home[t] === null ? t : null });
  if (role) b.on = 1;
}
export const bcast = rowsPage({
  id: 'bcast', path: 'BAND/CAST', parent: 'band', width: 12,
  help: {
    about: 'WHO PLAYS WHERE: EVERY TRACK WITH ITS SOUND AND ITS ROLE IN THE BAND.',
    keys: [['A+LEFT/RIGHT', 'ANOTHER ROLE, OR NOBODY'], ['A+UP/DOWN', 'MOVE THE WHOLE TRACK'], ['A', 'PLAYER: PROFILE, AUTONOMY'], ['A+B', 'NOBODY PLAYS IT'], ['GIVE ROLES', 'WRITTEN PARTS LISTEN TOO'], ['16 TRACKS', 'PROJECT, TRACKS'], ['B', 'BACK TO BAND']],
  },
  sub: (app) => (app.project.tracks.length > 8 ? `BANK ${bankFrom(app.ui.track) ? 'B' : 'A'}` : ''),
  extra: (app) => { const n = app.project.tracks.filter((_, t) => !onTrack(app.project, t, app.ui.song.row)).length; return `${n} FREE`; },
  rows(app) {
    const { project: p, ui } = app, row = ui.song.row, roles = [null, ...ROLES];
    const rows = bankTracks(p, ui.track).map((t) => {
      const x = onTrack(p, t, row), ice = frozenIn(p, t) !== null, name = x ? `${hex(x.inst)} ${p.instruments[x.inst].name ?? ''}`.slice(0, 11) : '';
      const step = (d) => { if (!x) { app.msg('NOTHING PLAYS ON THIS TRACK YET'); return; } if (ice) { app.msg('FROZEN: BRING IT BACK FIRST (MIXER)'); return; } give(p, t, x, roles[(roles.indexOf(x.role) + d + roles.length) % roles.length]); };
      const shift = (d) => { const to = t + d; if (to < 0 || to >= p.tracks.length) return; app.swapTracks(t, to); (ui.band.bcast ??= { row: 0 }).row = to - bankFrom(to); };
      return {
        label: `${t + 1} ${x ? ice ? 'FROZEN' : x.role ?? 'WRITTEN' : 'FREE'}`, value: name, cls: x?.role ? 'h' : 'd',
        about: !x ? 'ROOM FOR SOMEBODY' : ice ? 'PLAYS FROM SAMPLES (MIXER, FREEZE)' : x.role ? `${p.tracks[t].name}. EDIT: HOW IT PLAYS` : 'PLAYS WHAT IS WRITTEN, LISTENS TO NOBODY',
        edit: (dir) => (dir === 'left' || dir === 'right' ? step(dir === 'left' ? -1 : 1) : shift(dir === 'up' ? -1 : 1)),
        act: () => { app.setTrack(t); if (x && !x.role) give(p, t, x, guessRole(p, x.inst, x.notes)); else if (x) app.goView('plr'); },
        del: () => { if (x?.role) give(p, t, x, null); }, hint: [['A', x?.role ? 'PLAYER' : 'GIVE ROLE'], ['A+←→', 'ROLE'], ['A+↑↓', 'MOVE']],
      };
    });
    rows.push({
      label: 'GIVE ROLES', value: 'TO ALL PARTS', gap: 1, about: 'EVERY WRITTEN PART GETS THE ROLE THAT FITS IT', hint: [['A', 'GIVE']],
      act: () => {
        let n = 0;
        p.tracks.forEach((_, t) => { const x = onTrack(p, t, row); if (!x || x.role || frozenIn(p, t) !== null) return; give(p, t, x, guessRole(p, x.inst, x.notes)); p.band.players[x.inst].auto = 30; n++; });
        app.msg(n ? `${n} PART${n > 1 ? 'S' : ''} JOINED AND KEEP YOUR NOTES` : 'EVERYBODY HAS A ROLE ALREADY');
      },
    });
    return rows;
  },
});
