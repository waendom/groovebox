#!/usr/bin/env node
// From recorded events to profiles the browser plays. Runs on this computer only, needs Node 22 and no
// packages: node tools/learn/learn.mjs [--write]
//   --own DIR     own examples, song files, MIDI (default: tools/learn/sessions)
//   --gmd DIR     Groove MIDI Dataset (the unpacked folder with info.csv)
//   --jtd DIR     Jazz Trio Database (folder of tracks with beats.csv and *_onsets.csv)
//   --wjd FILE    Weimar Jazz Database (wjazzd.db)
//   --max N       at most N recordings of each data set
//   --write       writes js/ensemble/learned.js (otherwise only the report)
//   --out FILE    writes there instead
//   --report FILE the report as text; --json FILE all numbers
// The same files always give the same result. Data, terms and what is still missing: SOURCES.md, README.md.
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { readOwn, readGroove, readTrios, readSolos } from './import.mjs';
import { folds, holdBack } from './events.mjs';
import { estimate, predict, mean, isKit, barsOf, settle, swingIn, loss } from './estimate.mjs';
import { relation, toLinks } from './interplay.mjs';
import { factoryProfiles, grid, PROFILE_VERSION } from '../../js/ensemble/profiles.js';
import { STYLES } from '../../js/ensemble/styles.js';
import { HOWS } from '../../js/ensemble/listen.js';

const here = dirname(fileURLToPath(import.meta.url));
/** Less than this and nothing is exported: the general role values of the built-in profiles stay. */
export const LEAST = { bars: 16, groups: 3 };
const slug = (t) => t.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const r3 = (x) => Math.round(x * 1000) / 1000;

/** The built-in profile that describes these bars best; what cannot be measured is taken from it. */
export function closest(sessions, role) {
  const bars = barsOf(settle(sessions, role, swingIn(sessions, role), true), role), parts = ['k', 's', 'g', 'h', 'o', 'r', 'c', 'p'];
  const cost = (p) => (isKit(role) ? mean(parts.filter((x) => bars.some((b) => b.ev.some((e) => e.part === x))).map((x) => loss(bars, grid(p[x] ?? '................'), (e) => e.part === x))) : p.grid ? loss(bars, grid(p.grid)) : 9);
  return factoryProfiles(role).filter((p) => p.from !== 'MEASURED').map((p) => [cost(p), p]).sort((a, b) => a[0] - b[0])[0][1];
}

/** Everything about one role in one context: the estimate, and how it does on recordings it has not seen. */
export function study(all, context, role) {
  const mine = all.filter((s) => s.context === context && s.roles.includes(role)), rest = all.filter((s) => s.context !== context && s.roles.includes(role));
  const like = closest(mine, role), groups = new Set(mine.map((s) => s.group)).size;
  const splits = groups < 2 ? [] : groups <= 10 ? folds(mine) : [holdBack(mine)];
  // the base profile is chosen again without the recording that is kept back
  const tests = splits.map((x) => predict(x.train, [...x.train, ...rest], x.test, role, closest(x.train, role))).filter(Boolean);
  const result = estimate(mine, [...mine, ...rest], role, like);
  const test = tests.length ? { ...Object.fromEntries(['own', 'general', 'blind', 'time', 'grid'].map((k) => [k, r3(mean(tests.map((t) => t[k])))])), better: [tests.filter((t) => t.own < t.general).length, tests.length] } : null;
  const enough = result.facts.bars >= LEAST.bars && result.facts.groups >= LEAST.groups;
  const why = !enough ? `TOO LITTLE (${result.facts.bars} bars, ${result.facts.groups} recordings)` : !test || test.own >= test.general ? 'NOT BETTER THAN THE GENERAL ROLE' : null;
  // automatic trio annotations do not name the drum, nor the bass player's note
  const blind = mine.every((s) => s.kind === 'automatic annotation') && (role === 'DRUMS' || role === 'BASS') ? 'WHICH DRUM OR NOTE IS NOT IN THE DATA' : null;
  return { context, role, like, source: mine[0]?.source, kind: mine[0]?.kind, ...result, test, skip: why ?? blind };
}

const SOURCE = { OWN: 'OWN EXAMPLES', GMD: 'GROOVE MIDI', JTD: 'TRIO DATA', WJD: 'WEIMAR SOLOS' };
export function learn(all, { rounds = 200 } = {}) {
  const contexts = [...new Set(all.map((s) => s.context))].sort(), studies = [], pairs = [], profiles = [], bands = [];
  for (const context of contexts) {
    const list = all.filter((s) => s.context === context), roles = [...new Set(list.flatMap((s) => s.roles))], made = {};
    for (const role of roles) {
      const x = study(all, context, role);
      studies.push(x);
      if (x.skip) continue;
      const id = `m-${slug(context)}-${role.toLowerCase()}`;
      made[role] = { id, like: x.like };
      profiles.push({ id, role, base: x.like.id, name: context.slice(0, 16), about: `FROM ${x.facts.groups} ${SOURCE[x.source] ?? 'RECORDINGS'}, ${x.facts.bars} BARS`, refs: [x.source], got: x.got, over: x.over, data: { groups: x.facts.groups, bars: x.facts.bars, events: x.facts.events, own: x.test.own, general: x.test.general, better: x.test.better } });
    }
    // interplay only from sessions where everybody is on one clock
    const sync = list.filter((s) => s.sync);
    const rel = sync.length ? roles.flatMap((a) => roles.filter((b) => b !== a).map((b) => relation(sync, a, b, { rounds }))).filter(Boolean) : [];
    pairs.push(...rel.map((x) => ({ context, ...x })));
    const links = new Set(sync.map((s) => s.group)).size >= LEAST.groups ? toLinks(rel) : [];
    if (Object.keys(made).length >= 3 && links.length) {
      const style = STYLES.find((s) => !s.learned && s.players.some((p) => p.role === 'DRUMS' && p.prof === made.DRUMS?.like.id)) ?? STYLES[0];
      bands.push({ id: context, base: style.id, about: `LEARNED FROM ${new Set(list.map((s) => s.group)).size} ${SOURCE[list[0].source] ?? 'RECORDINGS'}`, bpm: Math.round(mean(list.map((s) => s.bpm))), players: Object.fromEntries(Object.entries(made).map(([r, m]) => [r, m.id])), links: links.map((l) => [l.a, l.b, l.how, l.amt, l.win]) });
    }
  }
  return { studies, pairs, learned: { v: PROFILE_VERSION, profiles, bands } };
}

export function report({ studies, pairs, learned }, all) {
  const out = [], line = (t = '') => out.push(t), pct = (x) => (x * 100).toFixed(0).padStart(4) + ' %';
  line('WHAT WAS READ');
  for (const c of [...new Set(all.map((s) => s.context))]) { const l = all.filter((s) => s.context === c); line(`  ${c}: ${l.length} sessions, ${new Set(l.map((s) => s.group)).size} recordings, ${l.reduce((a, s) => a + s.bars, 0)} bars, source ${l[0].source} (${l[0].kind})${l.every((s) => s.sync) ? ', all players on one clock' : ', not synchronous: no interplay'}`); }
  line(); line('PREDICTING RECORDINGS THAT WERE KEPT BACK (bits per place, less is better; time: mean error in 1/96 of a 16th)');
  line('  context / role                 profile  general   blind   better in   time  (on the grid)');
  for (const s of studies) line(`  ${(s.context + ' ' + s.role).padEnd(30)} ${s.test ? `${s.test.own.toFixed(3).padStart(7)} ${s.test.general.toFixed(3).padStart(8)} ${s.test.blind.toFixed(3).padStart(7)}   ${s.test.better.join(' of ').padEnd(9)} ${String(s.test.time).padStart(6)}  (${s.test.grid})` : 'one recording only'}${s.skip ? '  NOT EXPORTED: ' + s.skip : ''}`);
  line(); line('WHAT WAS FOUND');
  for (const s of studies) line(`  ${s.context} ${s.role}: ${s.facts.bars} bars, ${s.facts.events} events; lag ${s.facts.lag}/96, looseness ${s.facts.spread}/96${s.facts.swing ? `, long:short ${s.facts.swing}` : ''}; the same again after ${s.facts.repeats.loop} bar(s) (${s.facts.repeats.after[s.facts.repeats.loop]} against ${s.facts.repeats.base})${s.facts.pause ? `; usual pause ${s.facts.pause} 16ths` : ''}${s.facts.root ? `; root on a new chord ${s.facts.root.join(' of ')}` : ''}${s.facts.into ? `; steps into it ${s.facts.into.join(' of ')}` : ''}; from ${s.like.name}: everything but ${s.got.join(' ')}`);
  line(); line('WHO REACTS TO WHOM (effect: above the same bars in another order; p: how often those reach it)');
  for (const p of pairs) for (const [q, x] of Object.entries(p.out)) if (x.p <= .02 || x.low <= .02 && q === 'PLAY WITH') line(`  ${p.context}: ${p.b} ${x.effect < 0 ? 'STAYS CLEAR OF' : q} ${p.a}${q === 'ANSWER' ? ` (${p.answered} of ${p.calls} calls, usually after ${p.delay} 16ths)` : ''}: ${pct(x.seen)} against ${pct(x.shuffled)}, p ${Math.min(x.p, x.low)}`);
  line(); line(`EXPORTED: ${learned.profiles.length} profiles, ${learned.bands.length} bands`);
  for (const b of learned.bands) line(`  ${b.id}: ${b.links.map(([a, to, how, amt]) => `${to} ${HOWS[how]} ${a} ${amt}`).join(', ')}`);
  return out.join('\n') + '\n';
}

export const asModule = (learned) => `// Written by tools/learn/learn.mjs from the events named in tools/learn/SOURCES.md. Do not edit by hand.
// base: the built-in profile the rest comes from; got: what was measured; own, general: bits per place on
// recordings that were kept back, with this profile and with the role's general values.
export const LEARNED = {
  v: ${learned.v},
  profiles: [
${learned.profiles.map((p) => '    ' + JSON.stringify(p) + ',').join('\n')}
  ],
  bands: [
${learned.bands.map((b) => '    ' + JSON.stringify(b) + ',').join('\n')}
  ],
};
`;

async function main(argv) {
  const opt = {};
  for (let i = 0; i < argv.length; i++) if (argv[i].startsWith('--')) opt[argv[i].slice(2)] = argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[++i] : true;
  const max = opt.max ? Number(opt.max) : Infinity, all = [];
  all.push(...readOwn(typeof opt.own === 'string' ? opt.own : join(here, 'sessions')));
  if (opt.gmd) all.push(...readGroove(opt.gmd, { max }));
  if (opt.jtd) all.push(...readTrios(opt.jtd, { max }));
  if (opt.wjd) all.push(...await readSolos(opt.wjd, { max }));
  if (!all.length) { console.error('No events found.'); return 1; }
  const result = learn(all), text = report(result, all);
  console.log(text);
  if (opt.report) writeFileSync(opt.report, text);
  if (opt.json) writeFileSync(opt.json, JSON.stringify({ studies: result.studies.map(({ like, ...x }) => ({ ...x, base: like.id })), pairs: result.pairs }, null, 1));
  if (opt.write || opt.out) { const f = typeof opt.out === 'string' ? opt.out : join(here, '../../js/ensemble/learned.js'); writeFileSync(f, asModule(result.learned)); console.log('written: ' + f); }
  return 0;
}
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) process.exitCode = await main(process.argv.slice(2));
