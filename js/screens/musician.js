// PLAYER (from RHYTHM): who plays the instrument of this track, and how freely. The knobs of a player are
// one page further (DETAILS), as are the pads of a drummer (PADS) and what the profile itself says (PROFILE,
// where a profile can be changed, saved, copied and put back). State: p.band.players[instrument]; profiles
// in ensemble/profiles.js, the user's own in the song (p.band.profiles) and in this browser (storage).
import { LH } from '../ui/grid.js';
import { clamp, noteName } from '../state/notes.js';
import { ROLES, ENGINE, KNOBS, grid, gridText, factoryProfile } from '../ensemble/profiles.js';
import { PARTS, PART_NAMES, kitParts } from '../ensemble/drums.js';
import { assign, guessRole, profileList, trackInsts, blockOf } from '../ensemble/setup.js';
import { bandOf, profileOf, HARMS } from '../state/band.js';
import { storage } from '../state/storage.js';
import { rowsPage, number, choice, door } from './rows.js';
import { instHere } from './turing.js';

const here = (app) => { const inst = instHere(app); return { inst, player: inst === null ? null : app.project.band?.players[inst] ?? null, obj: app.project.instruments[inst] }; };
/** The instrument the page gives a role to: the track's, or the one on INST when the track has none yet. */
function target(app) {
  const inst = instHere(app);
  if (inst !== null) return inst;
  const { project: p, ui } = app, cid = p.song[ui.song.row]?.[ui.track];
  if (cid === null || cid === undefined) { app.msg('PUT A CHAIN WITH A PHRASE ON THIS TRACK'); return null; }
  return p.instruments[ui.instId] ? ui.instId : null;
}
const about = (auto) => (auto <= 0 ? 'EXACTLY WHAT IS WRITTEN, NOTHING ELSE' : auto < 34 ? 'YOUR NOTES, WITH ANOTHER TOUCH AND TIME' : auto < 67 ? 'ORNAMENTS AND ANSWERS BETWEEN YOUR NOTES' : 'PLAYS FREELY AROUND WHAT YOU WROTE');
const mine = () => storage.presets('player');

export const plr = rowsPage({
  id: 'plr', path: 'RHYTHM/PLAYER', parent: 'rhythm', inst: instHere,
  help: {
    about: 'WHO PLAYS THIS INSTRUMENT. YOUR NOTES AND OFF STAY AS THEY ARE; THE PLAYER ADDS TO THEM.',
    keys: [['ROLE', 'WHAT IT DOES IN THE BAND'], ['PROFILE', 'THE WAY OF PLAYING'], ['AUTONOMY 0', 'EXACTLY WHAT IS WRITTEN'], ['AUTONOMY 1 TO 33', 'TOUCH AND TIMING ONLY'], ['34 TO 66', 'ORNAMENTS AND ANSWERS'], ['67 TO 100', 'FREE PLAYING'],
      ['OFF IN A PHRASE', 'REST TILL THE NEXT NOTE'], ['B+LEFT/RIGHT', 'PREV/NEXT TRACK'], ['B', 'BACK']],
  },
  rows(app) {
    const { project: p, ui } = app, { inst, player, obj } = here(app);
    const roles = [null, ...ROLES];
    const rows = [choice('ROLE', player ? 'WHAT THIS INSTRUMENT DOES IN THE BAND' : 'NOBODY PLAYS IT. EDIT GIVES IT A PLAYER', roles, player?.role ?? null, (role) => {
      const i = target(app);
      if (i === null) return;
      assign(p, i, role, { tr: role && instHere(app) === null ? ui.track : null });
      // a place on this track, so an empty phrase is enough to be played
      const b = bandOf(p);
      if (role && b.home[ui.track] === null) b.home[ui.track] = i;
      if (role) b.on = 1;
    }, (x) => x ?? 'NOBODY', { act: null, hint: [['A', player ? 'NEXT' : 'GIVE A ROLE'], ['A+←→', 'CHANGE']] })];
    rows[0].act = () => {
      if (player) { rows[0].edit('right'); return; }
      const i = target(app);
      if (i === null) return;
      const b = bandOf(p), notes = trackInsts(p, ui.track, blockOf(p, ui.song.row)).find((x) => x.inst === i)?.notes ?? [];
      assign(p, i, guessRole(p, i, notes), { tr: b.home[ui.track] === null ? ui.track : null });
      b.on = 1;
    };
    if (!player) return rows;
    const list = profileList(p, player.role, mine()), P = profileOf(p, player);
    const use = (id) => { const x = list.find((y) => y.id === id); if (x?.stored) bandOf(p).profiles[id] = { name: x.name, role: x.role, base: x.base, over: x.over }; player.prof = id; };
    rows.push(choice('PROFILE', P.about ?? '', list.map((x) => x.id), list.some((x) => x.id === player.prof) ? player.prof : list[0].id, use, () => P.name, { info: () => [[P.about ?? 'A PROFILE OF YOUR OWN', 'd']] }));
    rows.push(number('AUTONOMY', about(player.auto), { get: () => player.auto, set: (v) => { player.auto = v; }, picture: true, step: 1, big: 10 }));
    rows.push(number('FEEL', 'BEHIND THE BEAT, ON IT, OR AHEAD OF IT', { get: () => player.feel, set: (v) => { player.feel = v; }, lo: -50, hi: 50, big: 10, picture: false, fmt: (v) => (v ? `${Math.abs(v)} ${v < 0 ? 'BEHIND' : 'AHEAD'}` : 'ON THE BEAT') }));
    rows.push({ ...door(app, 'DETAILS', 'HUMAN, SKILL, ENERGY, EXPRESSION, VARIATION', 'plrknobs', `${KNOB_ROWS.map(([k]) => player[k]).join(' ')}`), gap: 1, cls: 'd' });
    rows.push(door(app, 'PROFILE', 'WHAT IT IS MADE OF. CHANGE, SAVE, RESET', 'plrprof', P.from === 'YOURS' ? 'YOURS' : P.from));
    if (ENGINE[player.role] === 'drums') rows.push(door(app, 'PADS', 'WHICH PAD IS THE KICK, THE SNARE, THE HAT', 'plrkit', player.kit ? 'YOURS' : 'FROM NAMES'));
    rows.push({ ...choice('HARMONY', player.harm === 'FOLLOW' ? 'PLAYS THE CHORDS OF THE SONG' : player.harm === 'OWN KEY' ? 'STAYS IN THE KEY OF ITS TURING MACHINE' : 'KEEPS TO YOUR NOTES, NOT TO THE CHORDS', HARMS, player.harm, (v) => { player.harm = v; }), gap: 1 });
    rows.push(choice('WRITTEN', player.open ? 'MAY LEAVE OUT YOUR NOTES WHEN PLAYING FREE' : 'EVERY WRITTEN NOTE IS PLAYED', [0, 1], player.open, (v) => { player.open = v; }, (v) => (v ? 'MAY CHANGE' : 'STAYS')));
    const home = p.band.home[ui.track] === inst;
    rows.push(choice('EMPTY PHR.', home ? `PLAYS T${ui.track + 1} WHERE NOTHING IS WRITTEN` : 'SILENT WHERE THE PHRASE HAS NO INSTRUMENT', [0, 1], home ? 1 : 0, (v) => { p.band.home[ui.track] = v ? inst : null; }, (v) => (v ? `PLAYS T${ui.track + 1}` : 'SILENT')));
    if (player.lock) rows.push({ label: 'LOCKED', value: `REPEATS ${player.lock.bars.length} BAR${player.lock.bars.length > 1 ? 'S' : ''}`, cls: 'a', about: 'PLAYS THE KEPT BARS. EDIT LETS IT GO ON', act: () => { delete player.lock; app.msg(`${player.role} PLAYS ON FREELY`); }, hint: [['A', 'UNLOCK']] });
    return rows;
  },
});

const KNOB_ROWS = [
  ['human', 'HUMAN', 'HOW LOOSE THE TIMING IS'], ['skill', 'SKILL', 'WHAT IT DARES: RUNS, GHOSTS, WAYS IN'], ['energy', 'ENERGY', 'HOW MUCH AND HOW LOUD'],
  ['expr', 'EXPRESSION', 'HOW FAR LOUDNESS AND LENGTH MOVE'], ['vari', 'VARIATION', 'HOW OFTEN A BAR GOES ITS OWN WAY'],
];
export const plrknobs = rowsPage({
  id: 'plrknobs', path: 'PLAYER/DETAILS', parent: 'plr', inst: instHere, sub: (app) => here(app).player?.role ?? '',
  help: { about: 'THE KNOBS OF ONE PLAYER. THEY WORK WITH EVERY PROFILE AND EVERY SOUND.', keys: [['A+LEFT/RIGHT', '±1'], ['A+UP/DOWN', '±10'], ['A+B', 'BACK TO THE START VALUE'], ['B', 'BACK']] },
  rows(app) {
    const { player } = here(app);
    if (!player) return [{ label: 'NO PLAYER', value: '', about: 'GIVE THE INSTRUMENT A ROLE FIRST' }];
    return KNOB_ROWS.map(([k, label, text], i) => ({ ...number(label, text, { get: () => player[k], set: (v) => { player[k] = v; }, picture: true }), gap: i ? 1 : 1, width: 12, del: () => { player[k] = KNOBS[k]; } }));
  },
});

/** Which pad plays which part. AUTO reads the pads' names. */
export const plrkit = rowsPage({
  id: 'plrkit', path: 'PLAYER/PADS', parent: 'plr', inst: instHere,
  help: { about: 'WHICH PAD THE DRUMMER USES FOR WHICH PART. FROM NAMES UNTIL YOU SET ONE.', keys: [['A+LEFT/RIGHT', 'ANOTHER PAD'], ['A', 'HEAR IT'], ['A+B', 'NO PAD FOR IT'], ['B', 'BACK']] },
  rows(app) {
    const { inst, player, obj } = here(app);
    if (!player || obj?.type !== 'kit') return [{ label: 'NO DRUM KIT', value: '', about: 'THIS INSTRUMENT HAS NO PADS' }];
    const parts = player.kit ?? kitParts(obj);
    const own = () => (player.kit ??= JSON.parse(JSON.stringify(parts)));
    return [...PARTS.map((k) => ({
      label: PART_NAMES[k], value: parts[k]?.length ? parts[k].map((i) => `${i + 1} ${obj.pads[i]?.name ?? ''}`).join(', ') : 'NONE', cls: parts[k]?.length ? 'h' : 'd', about: 'EDIT HEARS THE PAD, EDIT+←→ TAKES ANOTHER',
      act: () => { if (parts[k]?.length) app.hitPad(inst, parts[k][0]); },
      edit: (dir) => { const now = parts[k]?.[0] ?? (dir === 'left' || dir === 'down' ? 16 : -1); const n = (now + (dir === 'left' || dir === 'down' ? 15 : 1) + 16) % 16; own()[k] = [n]; app.hitPad(inst, n); },
      del: () => { own()[k] = []; }, hint: [['A', 'HEAR'], ['A+←→', 'PAD'], ['A+B', 'NONE']],
    })), { label: 'FROM NAMES', value: player.kit ? 'EDIT: BACK TO IT' : 'YES', about: 'KICK, SNARE AND SO ON FROM THE PADS\' NAMES', act: () => { delete player.kit; }, gap: 1, hint: [['A', 'FROM NAMES']] }];
  },
});

/* ---------- what a profile is made of ---------- */
const GRID_OF = { drums: ['k', 's', 'g', 'h', 'o', 'r', 'p', 'c'] };
const rect = (cls, x, y, w, h) => `<rect class="${cls}" x="${x}" y="${y}" width="${w}" height="${h}"/>`;
/** The profile of the player, made the user's own by the first change (the built-in one stays as it is). */
function own(app, player) {
  const p = app.project, b = bandOf(p);
  if (b.profiles[player.prof]) return b.profiles[player.prof];
  const base = factoryProfile(player.prof), id = `u${Date.now().toString(36)}`;
  let name = `MY ${base.name}`.slice(0, 16), n = 2;
  while (Object.values(b.profiles).some((x) => x.name === name)) name = `MY ${base.name}`.slice(0, 14) + ' ' + n++;
  b.profiles[id] = { name, role: player.role, base: base.id, over: {} };
  player.prof = id;
  app.msg(`A PROFILE OF YOUR OWN: ${name}`);
  return b.profiles[id];
}
export const plrprof = rowsPage({
  id: 'plrprof', path: 'PLAYER/PROFILE', parent: 'plr', inst: instHere, sub: (app) => { const { player } = here(app); return player ? profileOf(app.project, player).name : ''; },
  help: {
    about: 'WHERE A PROFILE LIKES TO PLAY AND HOW. BUILT-IN ONES STAY; A CHANGE MAKES ONE OF YOUR OWN.',
    keys: [['LEFT/RIGHT ON WHERE', 'CHOOSE A STEP'], ['A+UP/DOWN ON WHERE', 'MORE OR LESS OFTEN'], ['A ON WHERE', 'BAR 1 / BAR 2'], ['SAVE', 'KEEP IT IN THIS BROWSER'], ['RESET', 'BACK TO THE BUILT-IN VALUES'], ['B', 'BACK']],
  },
  rows(app) {
    const { player } = here(app);
    if (!player) return [{ label: 'NO PLAYER', value: '', about: 'GIVE THE INSTRUMENT A ROLE FIRST' }];
    const p = app.project, P = profileOf(p, player), c = (app.ui.band ??= {}).plrprof ??= { row: 0 };
    const kit = ENGINE[player.role] === 'drums', parts = kit ? GRID_OF.drums.filter((k) => P[k] !== undefined) : ['grid'];
    c.part = parts.includes(c.part) ? c.part : parts[0];
    const text = P[c.part], rows = [];
    const set = (k, v) => { own(app, player).over[k] = v; };
    if (kit) rows.push(choice('PART', 'WHICH PART OF THE KIT THE LINE BELOW SHOWS', parts, c.part, (v) => { c.part = v; }, (v) => PART_NAMES[v]));
    if (typeof text === 'string') {
      c.at = clamp(c.at ?? 0, 0, text.length - 1);
      const p1 = grid(text)[c.at];
      rows.push({
        label: 'WHERE', value: `STEP ${c.at + 1}: ${Math.round(p1 * 100)}%`, about: 'HOW OFTEN IT PLAYS ON EACH STEP', hint: [['←→', 'STEP'], ['A+↑↓', 'MORE/LESS'], ...(text.length > 16 ? [['A', 'OTHER BAR']] : [])],
        edit: (dir) => { if (dir === 'left' || dir === 'right') { c.at = (c.at + (dir === 'left' ? text.length - 1 : 1)) % text.length; return; } const v = [...grid(text)]; v[c.at] = clamp(v[c.at] + (dir === 'up' ? .106 : -.106), 0.012, .98); set(c.part, gridText(v)); },
        act: () => { if (text.length > 16) c.at = (c.at + 16) % text.length; },
      });
      c.show = text;
    } else c.show = null;
    const pct = (k, label, text2, lo, hi) => (P[k] === undefined ? null : number(label, text2, { get: () => Math.round(P[k] * 100), set: (v) => set(k, v / 100), lo, hi, step: 1, big: 10, fmt: (v) => `${v}%` }));
    const low = (k, label, text2) => (P[k] === undefined ? null : number(label, text2, { get: () => P[k], set: (v) => set(k, v), lo: 24, hi: 96, big: 12, fmt: noteName }));
    const more = [
      typeof P.len === 'number' ? pct('len', 'LENGTH', 'OF THE WAY TO THE NEXT NOTE', 10, 200) : null, pct('rest', 'RESTS', 'HOW OFTEN A BEAT IS LEFT OUT', 0, 90), pct('appr', 'WAY IN', 'STEPS INTO THE NEXT CHORD', 0, 100),
      pct('riff', 'SAME LINE', 'KEEPS TO ONE FIGURE', 0, 100), pct('glide', 'SLIDES', 'HOW OFTEN A NOTE SLIDES', 0, 100), low('lo', 'LOWEST', 'THE LOWEST NOTE'), low('hi', 'HIGHEST', 'THE HIGHEST NOTE'),
    ].filter(Boolean);
    more.forEach((r, i) => rows.push(i ? r : { ...r, gap: c.show ? 3 : 0 }));
    const mineNow = p.band.profiles[player.prof];
    rows.push({ label: mineNow ? 'SAVE' : 'COPY', value: mineNow ? 'FOR OTHER SONGS TOO' : 'MAKE IT MINE', gap: 1, about: mineNow ? 'KEEPS IT IN THIS BROWSER, LIKE A PRESET' : 'A COPY TO CHANGE. THE BUILT-IN ONE STAYS',
      act: () => { if (!mineNow) { own(app, player); return; } storage.savePreset('player', { name: mineNow.name, id: player.prof, role: mineNow.role, base: mineNow.base, over: mineNow.over }); app.msg(`SAVED "${mineNow.name}"`); }, hint: [['A', mineNow ? 'SAVE' : 'COPY']] });
    if (mineNow) rows.push({ label: 'RESET', value: `TO ${factoryProfile(mineNow.base)?.name ?? ''}`, about: 'EVERY CHANGE GOES, THE BUILT-IN VALUES RETURN', act: () => { mineNow.over = {}; app.msg('BACK TO THE BUILT-IN VALUES'); }, hint: [['A', 'RESET']] });
    return rows;
  },
  input(app, ev) {
    const c = app.ui.band?.plrprof, kit = app.project.instruments[instHere(app)]?.type === 'kit';
    if (ev.type !== 'move' || !c?.show || (ev.dir !== 'left' && ev.dir !== 'right') || c.row !== (kit ? 1 : 0)) return false;
    c.at = ((c.at ?? 0) + (ev.dir === 'left' ? c.show.length - 1 : 1)) % c.show.length;
    return true;
  },
  draw(app, g, y, c) {
    if (!c.show) return;
    const kit = app.project.instruments[instHere(app)]?.type === 'kit', top = kit ? 4 : 3, bar = Math.floor(c.at / 16), v = grid(c.show).slice(bar * 16, bar * 16 + 16);
    let s = '';
    v.forEach((p, i) => { const h = Math.max(2, Math.round(p * 28 / 2) * 2), x = i * 14; s += rect(i === c.at % 16 ? 'px-a' : i % 4 ? 'px-d' : 'px', x, 2 * LH - 2 - h, 10, h); });
    g.gfx(0, top, 28, 2, s);
    if (c.show.length > 16) g.put(24, top - 1, `BAR ${bar + 1}`, 'd');
  },
});
