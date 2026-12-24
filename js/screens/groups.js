// Two pages of the MIXER. GROUPS: up to four buses with a level, a mute and two effects of their own; EDIT+←→ on a
// track's letter puts it into one (state/groups.js). FREEZE: a track or a whole group is rendered and plays from
// samples from then on, UNFREEZE brings it back (state/freeze.js, app.freeze in main.js).
import { hex, clamp } from '../state/notes.js';
import { conv } from '../state/schema.js';
import { GROUPS, GROUP_CH } from '../state/fxdefs.js';
import { groupName, membersOf, setGroup, groupByRole, defaultGroups } from '../state/groups.js';
import { frozenIn, planFreeze } from '../state/freeze.js';
import { trackInsts, guessRole, blockOf } from '../ensemble/setup.js';
import { rowsPage } from './rows.js';

const nums = (list) => list.map((t) => t + 1).join(' ');
/** What each track most likely does: its musician's role, else what its sound and notes suggest. */
export function rolesOf(p, row = 0) {
  const block = blockOf(p, row);
  return p.tracks.map((_, t) => {
    const insts = trackInsts(p, t, block), inst = insts[0]?.inst ?? p.band?.home?.[t] ?? null;
    return inst === null || inst === undefined ? null : p.band?.players[inst]?.role ?? guessRole(p, inst, insts[0]?.notes ?? []);
  });
}
/** The eight tracks of the bank the cursor is in. */
export const bankOf = (app) => { const from = app.ui.track >> 3 << 3; return app.project.tracks.map((_, t) => t).slice(from, from + 8); };

export const groups = rowsPage({
  id: 'groups', path: 'MIXER/GROUPS', parent: 'mixer', width: 11,
  help: {
    about: 'UP TO FOUR GROUPS OF TRACKS, EACH WITH A LEVEL, A MUTE AND TWO EFFECTS (PAGE E, CHANNELS A TO D).',
    keys: [['A+LEFT/RIGHT ON A', 'LEVEL OF THE GROUP'], ['A ON A', 'MUTE THE GROUP'], ['A+B ON A', 'SOLO ITS TRACKS'], ['A+LEFT/RIGHT ON T1', 'WHICH GROUP IT IS IN'], ['BY ROLE', 'DRUMS, BASS, HARMONY, MELODY'], ['B', 'BACK TO MIXER']],
  },
  inst: () => null,
  rows(app) {
    const { project: p, engine } = app, list = p.groups ?? defaultGroups();
    const rows = Array.from({ length: GROUPS }, (_, g) => {
      const x = list[g], mine = membersOf(p, g), fx = p.fx[GROUP_CH + g]?.slots ?? [], solo = mine.length > 0 && mine.every((t) => p.tracks[t].solo);
      const vol = (d) => { if (!mine.length) { app.msg('PUT A TRACK INTO IT FIRST'); return; } x.vol = clamp(x.vol + d, 0, 255); engine.updateTracks(); };
      return {
        label: `${groupName(g)} ${x.name.replace(/^GROUP [A-D]$/, '')}`.trimEnd(), value: !mine.length ? '--' : x.mute ? 'MUTE' : solo ? 'SOLO' : hex(x.vol), cls: x.mute ? 'r' : mine.length ? 'h' : 'd', bar: mine.length ? x.vol / 255 : null,
        info: () => [[mine.length ? `TRACKS ${nums(mine)}` : 'NO TRACK IN IT YET', mine.length ? 'h' : 'd'], [mine.length ? `  ${conv.db(x.vol)}${fx.some((s) => s.on) ? '  FX ON' : ''}` : '', '']],
        edit: (dir) => vol({ left: -1, right: 1, up: 16, down: -16 }[dir]), act: () => { if (mine.length) { x.mute = !x.mute; engine.updateTracks(); } },
        del: () => { if (mine.length) { mine.forEach((t) => { p.tracks[t].solo = !solo; }); engine.updateTracks(); } },
        hint: [['A+←→', 'LEVEL'], ['A', 'MUTE'], ['A+B', 'SOLO']],
      };
    });
    bankOf(app).forEach((t, i) => {
      const at = p.tracks[t].group ?? -1;
      const put = (g) => { setGroup(p, t, g < 0 ? null : g); engine.updateTracks(); engine.applyAllFx?.(); };
      rows.push({
        label: `${t + 1} ${p.tracks[t].name.slice(0, 6)}`, value: at < 0 ? '-- MASTER' : `${groupName(at)} ${list[at].name.replace(/^GROUP [A-D]$/, '')}`, cls: at < 0 ? 'd' : 'a', gap: i ? 0 : 1, about: 'THE GROUP IT GOES THROUGH',
        edit: (dir) => put(clamp(at + (dir === 'left' || dir === 'down' ? -1 : 1), -1, GROUPS - 1)), act: () => put(at === GROUPS - 1 ? -1 : at + 1), del: () => put(-1), hint: [['A+←→', 'GROUP'], ['A+B', 'NONE']],
      });
    });
    rows.push({ label: 'BY ROLE', value: 'SORT ALL TRACKS', gap: 1, about: 'DRUMS A, BASS B, HARMONY C, MELODY D', hint: [['A', 'SORT']], act: () => { const n = groupByRole(p, rolesOf(p, app.ui.song.row)); engine.updateTracks(); engine.applyAllFx?.(); app.msg(n ? `${n} TRACKS SORTED INTO GROUPS` : 'NO TRACK PLAYS ANYTHING YET'); } });
    return rows;
  },
});

const secs = (p, plan) => plan.parts.reduce((a, x) => a + x.bars, 0) * 240 / p.bpm;
export const freeze = rowsPage({
  id: 'freeze', path: 'MIXER/FREEZE', parent: 'mixer', width: 11,
  help: {
    about: 'A FROZEN TRACK PLAYS FROM SAMPLES: SOUND, EFFECTS AND MUSICIAN REST. A FROZEN GROUP NEEDS ONE TRACK.',
    keys: [['A ON A TRACK', 'FREEZE IT / BRING IT BACK'], ['A ON A GROUP', 'ALL OF IT INTO ONE TRACK'], ['VOLUME, NEW FX', 'STILL WORK ON TOP'], ['TEMPO', 'FROZEN SOUND KEEPS ITS OWN'], ['SAMPLES', 'NAMED FRZ, YOURS TO USE'], ['B', 'BACK TO MIXER']],
  },
  rows(app) {
    const { project: p, ui } = app, rows = [];
    const state = (tracks) => { const plan = planFreeze(p, tracks); return plan.error ? null : `${plan.parts.length} PART${plan.parts.length > 1 ? 'S' : ''}, ${Math.round(secs(p, plan))} S`; };
    const cache = ui.freezeInfo?.p === p && ui.freezeInfo.at > performance.now() - 2000 ? ui.freezeInfo : (ui.freezeInfo = { p, at: performance.now(), of: new Map() });
    const what = (key, tracks) => { if (!cache.of.has(key)) cache.of.set(key, state(tracks)); return cache.of.get(key); };
    const again = () => { ui.freezeInfo = null; };
    for (let g = 0; g < GROUPS; g++) {
      const mine = membersOf(p, g).filter((t) => frozenIn(p, t) === null), x = p.groups?.[g];
      if (mine.length < 2) continue;
      rows.push({ label: `${groupName(g)} ${x.name.replace(/^GROUP [A-D]$/, 'GROUP')}`, value: `T${mine.map((t) => t + 1).join(' ')}`, about: `INTO TRACK ${mine[0] + 1}. THE OTHERS BECOME FREE`, act: () => { again(); app.freeze(mine, x.name); }, hint: [['A', 'FREEZE THEM']] });
    }
    bankOf(app).forEach((t, i) => {
      const k = frozenIn(p, t), f = k === null ? null : p.frozen[k], on = k === t, parts = f ? null : what(t, [t]);
      rows.push({
        label: `${t + 1} ${p.tracks[t].name.slice(0, 6)}`, gap: i || !rows.length ? 0 : 1, value: on ? `FROZEN, ${f.secs} S` : f ? `IN TRACK ${k + 1}` : parts ? 'LIVE' : 'EMPTY', cls: on ? 'a' : f || !parts ? 'd' : 'h',
        about: on ? (f.bpm === p.bpm ? 'BRINGS BACK WHAT WAS THERE' : `MADE AT ${f.bpm} BPM. BRING IT BACK, FREEZE AGAIN`) : f ? 'ITS GROUP WAS FROZEN INTO THAT TRACK' : parts ? `TO RENDER: ${parts}` : 'NOTHING ON THIS TRACK',
        act: () => { again(); if (on) app.unfreeze(t); else if (f) app.setTrack(k); else app.freeze([t]); }, hint: [['A', on ? 'UNFREEZE' : f ? 'GO THERE' : 'FREEZE']],
      });
    });
    return rows;
  },
});
