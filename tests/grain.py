#!/usr/bin/env python3
"""Granular synthesis, rendered as in a WAV: the GRAIN instrument over a sample and over a track, its four effects,
the TEXTURE musician who takes up the end of a phrase, and the page. Part of tests/check.py (grain).
"""
SETUP = """async () => {
  const { renderAudio } = await import('/js/audio/render.js'), { emptyProject, ph, chain } = await import('/js/state/demo.js'), { migrateProject } = await import('/js/state/migrate.js'), pre = await import('/js/state/presets.js'), { fxSlot } = await import('/js/state/fxdefs.js');
  const rms = (x, a, b) => { let s = 0; a |= 0; b = Math.min(x.length, b | 0); for (let i = a; i < b; i++) s += x[i] * x[i]; return b > a ? Math.sqrt(s / (b - a)) : 0; };
  // the loudest partial, a sweep in steps of 25 cents
  const pitch = (x, a, lo = 90, hi = 2200, n = 16384) => { let best = 0, f0 = 0; for (let f = lo; f < hi; f *= 2 ** (1 / 48)) { const w = 2 * Math.PI * f / 48000, c = 2 * Math.cos(w); let s1 = 0, s2 = 0; for (let i = 0; i < n; i++) { const s = x[a + i] * (.5 - .5 * Math.cos(2 * Math.PI * i / n)) + c * s1 - s2; s2 = s1; s1 = s; } const m = s1 * s1 + s2 * s2 - c * s1 * s2; if (m > best) { best = m; f0 = f; } } return f0; };
  const inst = (name, v = {}, more = {}) => { const o = pre.GRAIN_PRESETS.map((f) => f()).find((q) => q.name === name); Object.assign(o.p, v); return Object.assign(o, more); };
  const render = async (f, opts = {}) => { const p = emptyProject(); p.bpm = 120; p.master = { ...p.master, comp: 0, verb: 0 }; f(p); const r = await renderAudio(migrateProject(p), { samples: groovebox.engine.samples, ...opts }); if (r.error) throw Error(r.error); return { l: r.channels[0], r: r.channels[1] }; };
  const note = (n, o) => (p) => { p.instruments[3] = o; p.phrases[0] = ph({ 0: `${n} 7F 03`, 12: 'OFF' }); p.chains[0] = chain(0); p.song[0] = [0, ...Array(7).fill(null)]; };
  const still = { spray: 0, jitter: 0, spread: 0, freeze: 1, pos: 90, size: 200, a: 0, r: 60 };
  window.G = { renderAudio, emptyProject, ph, chain, migrateProject, pre, fxSlot, rms, pitch, inst, render, note, still };
}"""


def grain_checks(browser, base, add=None):
    from run import add as run_add
    add = add or run_add
    res = []
    check = lambda name, ok, detail='': add(res, 'Granular', name, bool(ok), str(detail))
    ctx = browser.new_context(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True)
    page = ctx.new_page()
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(f'{base}/index.html?demo&test#inst')
    page.wait_for_selector("html[data-ready='true']", timeout=15000)
    js = page.evaluate
    js(SETUP)

    # over a sample: in tune, the same every time, quiet at the end
    r = js("""async () => { const { render, note, inst, still, pitch, rms } = G, out = {};
      for (const n of ['C-3', 'C-4', 'C-5']) out[n] = pitch((await render(note(n, inst('INIT', still, { sample: 'F06' })))).l, 24000);
      const a = await render(note('C-4', inst('SHIMMER'))), b = await render(note('C-4', inst('SHIMMER')));
      return { ...out, same: a.l.length === b.l.length && a.l.every((v, i) => v === b.l[i]), wide: rms(a.l.map((v, i) => v - a.r[i]), 24000, 60000) / rms(a.l, 24000, 60000), end: rms(a.l, a.l.length - 2400, a.l.length) }; }""")
    check('GRAIN über einem Sample: C-3, C-4, C-5 liegen je eine Oktave auseinander, zweimal gerendert gleich, breit, am Ende still',
          abs(r['C-4'] / 261.6 - 1) < .03 and abs(r['C-5'] / r['C-4'] - 2) < .06 and abs(r['C-4'] / r['C-3'] - 2) < .06 and r['same'] and r['wide'] > .3 and r['end'] < 1e-3, {k: round(v, 4) if isinstance(v, float) else v for k, v in r.items()})

    # every knob does something
    r = js("""async () => { const { render, note, inst, rms } = G, dist = (a, b) => rms(a.l.map((v, i) => v - (b.l[i] ?? 0)), 12000, 60000) / rms(a.l, 12000, 60000), base = await render(note('C-4', inst('INIT'))), out = {};
      for (const [k, v] of Object.entries({ pos: 180, size: 60, dens: 60, spray: 200, jitter: 200, spread: 0, speed: 200, freeze: 1, rev: 255 })) out[k] = dist(base, await render(note('C-4', inst('INIT', { [k]: v }))));
      const loud = {}; for (const f of G.pre.GRAIN_PRESETS) { const o = f(); if (!o.p.src) { const x = await render(note('C-4', o)); loud[o.name] = 20 * Math.log10(Math.max(rms(x.l, 12000, 60000), rms(x.r, 12000, 60000))); } } return { out, loud }; }""")
    lv = r['loud'].values()
    check('Alle neun Regler ändern den Klang, die Presets liegen in 12 dB beieinander', min(r['out'].values()) > .2 and max(lv) - min(lv) < 12 and min(lv) > -36, {k: round(v, 2) for k, v in {**r['out'], **r['loud']}.items()})

    # over a track: it takes up the last moment, on the note that is asked for, and is silent before there was one
    r = js("""async () => { const { render, inst, still, pitch, rms, ph, chain, pre } = G, out = {};
      const song = (n, v = {}) => (p) => { p.instruments[1] = pre.synthPreset('PLUCK'); p.instruments[3] = inst('ECHO OF', { ...still, ...v }); p.phrases[0] = ph({ 0: 'A-4 7F 01', 6: 'OFF' }); p.phrases[1] = ph({ 8: `${n} 7F 03`, 15: 'OFF' }); p.chains[0] = chain(0); p.chains[1] = chain(1); p.song[0] = [0, 1, ...Array(6).fill(null)]; };
      for (const n of ['A-4', 'E-4', 'A-3']) { const x = await render(song(n), { stem: 1 }); out[n] = pitch(x.l, 60000); out.level = rms(x.l, 55000, 75000); out.before = rms(x.l, 0, 45000); }
      // the source's volume does not matter, its own track can be the source, and FREEZE OFF follows
      const quiet = await render((p) => { song('A-4')(p); p.tracks[0].vol = 0; }, { stem: 1 }); out.quiet = rms(quiet.l, 55000, 75000);
      const own = await render((p) => { p.instruments[1] = pre.synthPreset('PLUCK'); p.instruments[3] = inst('ECHO OF', { ...still, src: 1 }); p.phrases[0] = ph({ 0: 'A-4 7F 01', 6: 'OFF', 8: 'A-4 7F 03', 15: 'OFF' }); p.chains[0] = chain(0); p.song[0] = [0, ...Array(7).fill(null)]; }, { stem: 0 }); out.own = rms(own.l, 55000, 75000); return out; }""")
    check('SOURCE TRACK 1: die Note nimmt den letzten Moment auf und liegt auf der verlangten Höhe, vorher Stille, auch bei Spurlautstärke 0 und aus der eigenen Spur',
          abs(r['A-4'] / 440 - 1) < .03 and abs(r['E-4'] / 329.6 - 1) < .03 and abs(r['A-3'] / 220 - 1) < .03 and r['level'] > .01 and r['before'] < 1e-5 and r['quiet'] > .01 and r['own'] > .01, {k: round(v, 5) for k, v in r.items()})

    # the effects
    r = js("""async () => { const { render, rms, pitch, ph, chain, pre, fxSlot } = G, out = {};
      const song = (type, vals) => (p) => { p.instruments[1] = pre.synthPreset('SQR LEAD'); p.phrases[0] = ph({ 0: 'A-4 7F 01', 7: 'OFF' }); p.chains[0] = chain(0); p.song[0] = [0, ...Array(7).fill(null)]; if (type) p.fx[0].slots[0] = fxSlot(type, true, vals); };
      const dry = await render(song(null)); out.dry = [rms(dry.l, 60000, 90000)];
      const hold = await render(song('grainhold', [110, 70, 255])); out.hold = [rms(hold.l, 60000, 90000), rms(hold.l, 110000, 140000)];
      const echo = await render(song('graindelay', [5, 24, 0])); out.echo = [rms(echo.l, 50000, 66000), pitch(echo.l, 49500, 300, 1500)];
      const beat = await render(song('grainbeat', [1, 100, 0])); out.beat = [0, 1, 2, 3].map((k) => rms(beat.l, 12000 + k * 6000 + 200, 12000 + k * 6000 + 1700) / rms(beat.l, 12000 + k * 6000 + 4300, 12000 + k * 6000 + 5900));
      const cloud = await render(song('graincloud', [120, 200, 255])); out.cloud = [rms(cloud.l, 10000, 40000), rms(cloud.l.map((v, i) => v - cloud.r[i]), 10000, 40000), rms(cloud.l, 60000, 80000)]; return out; }""")
    check('GRAIN FREEZE hält den Klang, bis der Song endet; GRAIN DELAY kommt eine Oktave höher zurück; GRAIN BEAT setzt auf jedes Sechzehntel ein Korn; GRAIN CLOUD klingt breit und nach',
          r['dry'][0] < .003 and r['hold'][0] > .02 and r['hold'][1] < r['hold'][0] * .1 and r['echo'][0] > .01 and abs(r['echo'][1] / 880 - 1) < .05 and min(r['beat']) > 4 and r['cloud'][0] > .012 and r['cloud'][1] > .01 and r['cloud'][2] > .002,
          {k: [round(x, 4) for x in v] for k, v in r.items()})

    # the musician
    r = js("""async () => { const { bandSong } = await import('/js/ensemble/setup.js'), p = G.migrateProject(bandSong('HAZE')), bar = 240 / p.bpm * 48000, tr = (n) => p.tracks.findIndex((t) => t.name === n);
      const lead = await G.renderAudio(p, { stem: tr('LEAD'), samples: groovebox.engine.samples }), tex = await G.renderAudio(p, { stem: tr('TEXTURE'), samples: groovebox.engine.samples });
      return { src: p.instruments[p.band.home[tr('TEXTURE')]].p.src - 1 === tr('LEAD'), bars: [0, 1, 2, 3].map((b) => [G.rms(lead.channels[0], b * bar, (b + 1) * bar), G.rms(tex.channels[0], b * bar, (b + 1) * bar)]) }; }""")
    still = [b for b in r['bars'] if b[0] < 1e-4]
    check('HAZE: die TEXTURE hört auf die Spur der Stimme und macht nach deren erster Phrase eine Fläche, während die Stimme schweigt', r['src'] and r['bars'][0][0] > .01 and r['bars'][0][1] < 1e-4 and still and all(b[1] > .01 for b in still), r)

    # the page: type, source, sample
    js("() => { window.a = groovebox; window.u = a.ui; a.setTrack(4); a.go('inst'); }")
    js("async () => { const { setInstType } = await import('/js/screens/instrument.js'); setInstType(a, u.instId, 'grain'); u.inst.row = 4; u.inst.col = 0; a.dirty(); }")
    key = lambda c: (page.keyboard.press(c), page.wait_for_timeout(50))
    page.wait_for_timeout(300)
    t1 = page.inner_text('#screen')
    page.keyboard.down('KeyX'); key('ArrowRight'); key('ArrowRight'); page.keyboard.up('KeyX'); page.wait_for_timeout(200)
    t2, src = page.inner_text('#screen'), js("() => a.project.instruments[u.instId].p.src")
    back = js("() => { const o = G.migrateProject(JSON.parse(JSON.stringify(a.project))); return JSON.stringify(o.instruments[u.instId]) === JSON.stringify(a.project.instruments[u.instId]); }")
    check('Die Seite: SOURCE von SAMPLE auf TRACK 2, dann HEARS statt SAMPLE und GRAB statt SPEED; gespeichert und geladen gleich', 'SPEED' in t1 and 'SAMPLE' in t1 and src == 2 and 'HEARS' in t2 and 'SPEED' not in t2 and back and not errors, f'{src} {back} {errors[:2]}')
    ctx.close()
    return res
