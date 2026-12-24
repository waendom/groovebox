#!/usr/bin/env python3
"""Groups and FREEZE: what a group's level, mute and effects do to the sound, a frozen track and a frozen group against
the same song played live, back again, and the pages. Part of tests/check.py (mixer).
"""


def mixer_checks(browser, base, add=None):
    from run import add as run_add
    add = add or run_add
    res = []
    check = lambda name, ok, detail='': add(res, 'Mixer', name, bool(ok), str(detail))
    ctx = browser.new_context(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True)
    page = ctx.new_page()
    errors = []
    page.on('pageerror', lambda e: errors.append((e.stack or str(e))[:300]))
    page.goto(f'{base}/index.html?demo&test#mixer')
    page.wait_for_selector("html[data-ready='true']", timeout=15000)
    js = page.evaluate
    js("""async () => {
      const { renderAudio } = await import('/js/audio/render.js'), { migrateProject } = await import('/js/state/migrate.js'), g = await import('/js/state/groups.js'), { fxSlot, GROUP_CH } = await import('/js/state/fxdefs.js'), demo = await import('/js/state/demo.js'), pre = await import('/js/state/presets.js');
      window.a = groovebox; window.u = a.ui; const cp = (x) => JSON.parse(JSON.stringify(x));
      const rms = (x, from = 0, to = x.length) => { let s = 0; for (let i = from | 0; i < (to | 0); i++) s += x[i] * x[i]; return Math.sqrt(s / Math.max(1, to - from)); };
      const mix = async (p, o = {}) => { const r = await renderAudio(migrateProject(cp(p)), { samples: a.engine.samples, end: 'seamless', ...o }); if (r.error) throw Error(r.error); return r.channels[0]; };
      // a song of samples (no oscillator that runs free, so it can be compared wave by wave): one with an echo, chains of one and two bars
      const song = () => { const { emptyProject, ph, chain } = demo, p = emptyProject(); p.bpm = 150; p.master = { ...p.master, comp: 0, verb: 0 };
        p.instruments[1] = pre.samplerPreset('STAB'); p.instruments[2] = pre.samplerPreset('BELL'); p.instruments[3] = pre.samplerPreset('PAD');
        // (every sample at its own pitch: played faster or slower, Chrome starts it up to 64 samples off, live too)
        p.phrases[0] = ph({ 0: 'C-4 70 01', 6: 'C-4 50 01', 12: 'C-4 60 01' }); p.phrases[1] = ph({ 0: 'C-4 7F 02', 4: 'C-4 60 02', 10: 'C-4 60 02' }); p.phrases[2] = ph({ 0: 'C-3 60 03' }); p.phrases[3] = ph({ 4: 'C-3 60 03', 14: 'OFF' });
        p.chains[0] = chain(0); p.chains[1] = chain(1, 0); p.chains[2] = chain(2, 3);
        p.song[0] = [0, 1, 2, ...Array(5).fill(null)]; p.song[1] = [0, null, 2, ...Array(5).fill(null)]; p.fx[1].slots[1] = fxSlot('syncdelay', true, [3, 90, 90]); p.tracks[1].vol = 0x90; return migrateProject(p); };
      // how loud it is in every 16th, in three bands: for sounds whose oscillators run free
      const shape = (x, step) => { const out = []; let a = 0, b = 0, i = 0; for (let n = 0; n + step <= x.length; n += step) { let l = 0, m = 0, h = 0; for (const z = n + step; i < z; i++) { const v = x[i]; a += (v - a) * .03; b += (v - b) * .3; l += a * a; m += (b - a) ** 2; h += (v - b) ** 2; } out.push(Math.sqrt(l / step), Math.sqrt(m / step), Math.sqrt(h / step)); } return out; };
      const unlike = (x, y, step = 4800) => { const s = shape(x, step), t = shape(y, step); return s.reduce((q, v, i) => q + Math.abs(v - (t[i] ?? 0)), 0) / s.reduce((q, v) => q + v, 0); };
      window.M = { unlike, mix, song, rms, cp, g, fxSlot, GROUP_CH, migrateProject };
    }""")

    r = js("""async () => { const { mix, song, rms, cp, g, fxSlot, GROUP_CH, migrateProject } = M, out = {}, dist = (a, b) => rms(a.map((v, i) => v - b[i])) / rms(a);
      const p = song(), dry = await mix(p), q = cp(p); g.setGroup(q, 0, 0); g.setGroup(q, 2, 0); q.groups[0].vol = 0xff; const x = await mix(q); q.groups[0].mute = true; const only = await mix(q), alone = await mix(p, { only: [1] });
      out.louder = rms(x) / rms(dry); out.muted = dist(alone, only);
      q.groups[0].mute = false; q.groups[0].vol = 0xd8; out.unity = dist(dry, await mix(q));
      q.fx[GROUP_CH].slots[0] = fxSlot('multifilter', true, [0, 60, 0]); const f = await mix(q); out.filtered = dist(dry, f);
      // stems with their group add up to the mix
      const stems = []; for (const t of [0, 1, 2]) stems.push(await mix(q, { stem: t })); const pre = await mix(q, { stem: [0, 1, 2] }); out.sum = dist(pre, pre.map((_, i) => stems.reduce((s, y) => s + y[i], 0)));
      out.same = JSON.stringify(migrateProject(cp(q))) === JSON.stringify(q); out.older = song().groups === undefined && song().fx.length === 10; return out; }""")
    check('Gruppe: Pegel, Mute und Effekt wirken auf ihre Spuren, die Kanäle ergeben zusammen den Mix; Songs ohne Gruppen bleiben, wie sie waren',
          r['louder'] > 1.1 and r['muted'] < .02 and r['unity'] < .02 and r['filtered'] > .15 and r['sum'] < .02 and r['same'] and r['older'], {k: round(v, 4) if isinstance(v, float) else v for k, v in r.items()})

    # freeze: heard as before, from samples; and back
    r = js("""async () => { const { mix, song, rms, cp } = M, out = {}, keep = cp(a.project), load = (p) => { for (const k of Object.keys(a.project)) delete a.project[k]; Object.assign(a.project, cp(p)); a.engine.reload(); };
      const dist = (a, b) => rms(a.map((v, i) => v - b[i])) / rms(a), p = song(); load(p); const before = JSON.stringify(a.project), live = await mix(a.project);
      out.ok = await a.freeze([1]); out.one = dist(live, await mix(a.project)); out.fx = a.project.fx[1].slots.some((s) => s.on); out.type = a.project.instruments[a.project.frozen[1].ids.inst[0]].type; out.vol = a.project.tracks[1].vol;
      M.g.setGroup(a.project, 0, 1); M.g.setGroup(a.project, 2, 1); out.ok2 = await a.freeze([0, 2], 'BOTH'); out.both = dist(live, await mix(a.project)); out.free = a.project.song.every((r) => r[2] === null); out.parts = a.project.frozen[0].ids.inst.length;
      const file = M.migrateProject(cp(a.project)); out.stored = JSON.stringify(file) === JSON.stringify(a.project);
      a.unfreeze(0); a.unfreeze(1); M.g.setGroup(a.project, 0, null); M.g.setGroup(a.project, 2, null); delete a.project.groups; a.project.fx.length = 10; out.back = JSON.stringify(a.project) === before; out.after = dist(live, await mix(a.project));
      load(keep); a.dirty(); return out; }""")
    check('FREEZE: eine Spur und eine Gruppe klingen aus Samples wie vorher (mit Echo, Lautstärke, Ketten), danach ist mit UNFREEZE alles wieder da',
          r['ok'] and r['ok2'] and r['one'] < .06 and r['both'] < .1 and not r['fx'] and r['type'] == 'sampler' and r['vol'] == 0x90 and r['free'] and r['parts'] == 1 and r['stored'] and r['back'] and r['after'] < .001, {k: round(v, 4) if isinstance(v, float) else v for k, v in r.items()})

    # a musician's track is taken as it sounds in every row
    r = js("""async () => { const { mix, rms, cp } = M, { bandSong } = await import('/js/ensemble/setup.js'), keep = cp(a.project), p = M.migrateProject(bandSong('SOUL')); p.master = { ...p.master, comp: 0, verb: 0 }; p.song[1] = [...p.song[0]];
      for (const k of Object.keys(a.project)) delete a.project[k]; Object.assign(a.project, cp(p)); a.engine.reload(); const tr = p.tracks.findIndex((t) => t.name === 'BASS'), live = await mix(a.project, { stem: tr });
      const ok = await a.freeze([tr]), ice = await mix(a.project, { stem: tr }), { heardBars } = await import('/js/ensemble/take.js'); const out = { ok, parts: a.project.frozen[tr].ids.inst.length, dist: M.unlike(live, ice) };
      for (const k of Object.keys(a.project)) delete a.project[k]; Object.assign(a.project, keep); a.engine.reload(); a.dirty(); return out; }""")
    check('FREEZE einer Spur mit Musiker: jede Songzeile, wie sie klang', r['ok'] and r['parts'] == 2 and r['dist'] < .15, r)

    # the pages, with keys
    key = lambda c: (page.keyboard.press(c), page.wait_for_timeout(50))
    js("() => { a.go('mixer'); u.mixer = { row: 8, col: 0, door: 0 }; a.dirty(); }")
    key('KeyX'); page.wait_for_timeout(100)
    one = js("() => u.screen")
    js("() => { u.band.groups = { row: 12 }; a.dirty(); }"); key('KeyX'); page.wait_for_timeout(150)
    sorted_ = js("() => a.project.tracks.map((t) => t.group)")
    key('KeyZ'); key('ArrowRight'); key('KeyX'); page.wait_for_timeout(100)
    two = js("() => u.screen")
    js("() => { a.setTrack(5); a.go('freeze'); u.band.freeze = { row: 0 }; a.dirty(); }"); page.wait_for_timeout(100)
    text = page.inner_text('#screen')
    js("() => { a.go('fx'); u.fxCh = 10; a.dirty(); }"); page.wait_for_timeout(100)
    fx = page.inner_text('#screen')
    js("() => a.undo({ quiet: true })")
    check('Seiten: MIXER öffnet GROUPS und FREEZE, BY ROLE sortiert die Spuren, FX zeigt die Gruppe', one == 'groups' and two == 'freeze' and sorted_[0] == 0 and 1 in sorted_ and 'LIVE' in text and 'DRUMS' in text and 'GROUP A' in fx and not errors, f'{one} {two} {sorted_} {errors[:2]}')
    ctx.close()
    return res
