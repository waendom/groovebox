#!/usr/bin/env python3
"""Sixteen tracks in two banks and phrases of 1 to 128 steps, with keys and touches on the pages and in the sound.
Without sound: tests/tracks-node.mjs, tests/phrases-node.mjs. Part of tests/check.py (long).
"""


def long_checks(browser, base, add=None):
    from run import add as run_add
    add = add or run_add
    res = []
    check = lambda name, ok, detail='': add(res, 'Lang und breit', name, bool(ok), str(detail))
    ctx = browser.new_context(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True)
    page = ctx.new_page()
    errors = []
    page.on('pageerror', lambda e: errors.append((e.stack or str(e))[:300]))
    page.goto(f'{base}/index.html?demo&test#song')
    page.wait_for_selector("html[data-ready='true']", timeout=15000)
    js = page.evaluate
    js("""async () => {
      const { renderAudio } = await import('/js/audio/render.js'), { migrateProject } = await import('/js/state/migrate.js'); window.a = groovebox; window.u = a.ui; window.p = a.project;
      const cp = (x) => JSON.parse(JSON.stringify(x)), rms = (x) => Math.sqrt(x.reduce((s, v) => s + v * v, 0) / x.length);
      const mix = async (q, o = {}) => { const r = await renderAudio(migrateProject(cp(q)), { samples: a.engine.samples, end: 'seamless', ...o }); if (r.error) throw Error(r.error); return r.channels[0]; };
      window.M = { mix, cp, rms, off: (x, y) => rms(x.map((v, i) => v - y[i])) / rms(x) }; }""")
    frame = lambda: js("() => new Promise((r) => { a.dirty(); requestAnimationFrame(() => requestAnimationFrame(r)); })")

    def key(code, mod=None):
        if mod:
            page.keyboard.down(mod)
        page.keyboard.press(code)
        if mod:
            page.keyboard.up(mod)
        frame()

    def screen():
        frame()
        return page.inner_text('#screen')

    # sixteen tracks: switched on in PROJECT, the bank by touch and by walking on, every page about tracks shows it
    js("() => { a.go('project'); a.pick('TRACKS'); }")
    frame()
    key('ArrowRight', 'KeyX')
    n = js('() => p.tracks.length')
    js("() => a.go('song')")
    one = screen()
    page.locator('#screen [data-bank]').first.tap()
    two = screen()
    track = js('() => u.track')
    js("() => { a.setTrack(8); a.go('mixer'); }")
    mix = screen()
    js("() => { a.go('song'); a.setTrack(7); }")
    key('ArrowRight')
    onward = js('() => u.track')
    js("() => { for (const row of p.song) for (let t = 0; t < 8; t++) row[8 + t] = row[t]; p.tracks[9].mute = false; a.setTrack(0); a.go('project'); a.pick('TRACKS'); }")
    frame()
    key('ArrowLeft', 'KeyX')
    kept = js('() => [p.tracks.length, u.msg?.text]')
    check('16 Spuren: in PROJECT an, Bank durch Tippen und Weitergehen, MIXER zeigt 9 bis 16, eine belegte Bank B bleibt',
          n == 16 and 'BANK A' in one and 'BANK B' in two and track >= 8 and 'BANK B' in mix and '16' in mix and onward == 8 and kept[0] == 16 and 'NOT EMPTY' in kept[1] and not errors,
          f'{n} {track} {onward} {kept} {errors[:1]}')

    # bank B sounds like bank A with the same notes, has effects of its own and its own fader
    r = js("""async () => { const { fxSlot, chOf } = await import('/js/state/fxdefs.js'), q = M.cp(p); q.master = { ...q.master, comp: 0, verb: 0 }; for (const c of q.fx) for (const s of c.slots) s.on = false;
      const t = q.tracks.findIndex((x, i) => i < 8 && q.song.some((r) => r[i] !== null && Object.values(q.instruments).length)), out = {};
      Object.assign(q.tracks[t + 8], M.cp(q.tracks[t])); const A = await M.mix(q, { stem: t }), B = await M.mix(q, { stem: t + 8 }); out.level = M.rms(A); out.same = M.rms(B) / M.rms(A);
      q.fx[chOf(t + 8)].slots[0] = fxSlot('multifilter', true, [0, 40, 0]); const C = await M.mix(q, { stem: t + 8 }), D = await M.mix(q, { stem: t }); out.filtered = M.off(B, C); out.untouched = M.rms(D) / M.rms(A);
      q.tracks[t + 8].vol = 0; const E = await M.mix(q, { stem: t + 8 }); out.quiet = M.rms(E); return out; }""")
    check('16 Spuren im Klang: Bank B spielt wie Bank A, mit eigenen Effekten und eigener Lautstärke',
          r['level'] > .005 and .9 < r['same'] < 1.1 and r['filtered'] > .2 and .97 < r['untouched'] < 1.03 and r['quiet'] < 1e-3, {k: round(v, 4) for k, v in r.items()})

    # CAST: a role by hand, a track changes places
    js("() => { for (const row of p.song) for (let t = 8; t < 16; t++) row[t] = null; a.go('band'); a.setTrack(0); a.go('bcast'); }")
    cast = screen()
    before = js("() => [p.tracks[0].name, p.tracks[1].name, JSON.stringify(p.song.map((r) => [r[0], r[1]]))]")
    key('ArrowDown', 'KeyX')
    after = js("() => [p.tracks[0].name, p.tracks[1].name, JSON.stringify(p.song.map((r) => [r[1], r[0]])), u.track]")
    key('ArrowRight', 'KeyX')
    role = js("() => Object.values(p.band?.players ?? {}).map((x) => x.role)")
    check('CAST: Spuren tauschen mit allem, was ihnen gehört; EDIT+←→ gibt einer Spur einen Musiker',
          'CAST' in cast and before[0] == after[1] and before[1] == after[0] and before[2] == after[2] and after[3] == 1 and len(role) == 1 and not errors, f'{before[:2]} {after[:2]} {after[3]} {role} {errors[:1]}')

    # LENGTH: from PHRASE with a tap of OPT, doubled with EDIT, pages turned by arrows, OPT+arrows and a touch
    js("() => { a.undo?.(); u.song.row = 0; const t = p.song[2].findIndex((c) => c !== null); u.song.row = 2; a.setTrack(t); u.chain.row = 0; u.chainId = p.song[2][t]; u.phraseId = p.chains[u.chainId][0].p; u.phrase = { row: 0, col: 0 }; a.go('phrase'); }")
    frame()
    was = js("() => JSON.stringify(p.phrases[u.phraseId])")
    key('KeyZ')
    page.wait_for_timeout(120)
    tools = js('() => [u.screen, u.tools.row]')
    key('KeyX')
    asked = js('() => p.phrases[u.phraseId].length')
    for _ in range(3):
        key('KeyX')
    long = js("() => { const ph = p.phrases[u.phraseId]; return [ph.length, [16, 32, 48].every((k) => JSON.stringify(ph.slice(k, k + 16)) === JSON.stringify(ph.slice(0, 16)))]; }")
    key('ArrowDown', 'KeyX')
    three = js('() => p.phrases[u.phraseId].length')
    for _ in range(3):
        key('ArrowLeft', 'KeyX')
    odd, odd_text = js('() => p.phrases[u.phraseId].length'), screen()
    key('ArrowUp', 'KeyX')
    back = js("() => { const ph = p.phrases[u.phraseId]; return [ph.length, JSON.stringify(ph.slice(32, 48)) === JSON.stringify(ph.slice(0, 16))]; }")
    key('KeyZ')
    page.wait_for_timeout(120)
    for _ in range(17):
        key('ArrowDown')
    walked, text = js('() => u.phrase.row'), screen()
    key('ArrowDown', 'KeyZ')
    turned = js('() => u.phrase.row')
    page.locator('#screen [aria-label="Next page"]').tap()
    touched = js('() => u.phrase.row')
    check('LENGTH: OPT öffnet, EDIT fragt und verdoppelt mit Noten, Abgeschnittenes kommt zurück; Seiten mit Pfeilen, OPT+Pfeil und Tippen',
          tools == ['phtools', 0] and asked == 16 and long == [64, True] and three == 48 and odd == 45 and 'RUNS ON' in odd_text and back == [48, True] and walked == 17 and '2/3' in text and turned == 33 and touched == 1 and not errors,
          f'{tools} {long} {three} {odd} {back} {walked} {turned} {touched} {errors[:1]}')

    # the way out of a second page that nobody wanted: OPT, EDIT on an empty one; one with notes asks; the only page has no such line
    r = js("""() => { const keep = JSON.stringify(p), I = (type, more) => a.screenInput({ type, ...more }), tap = () => { I('a'); I('aUp', { tap: true }); }, ph = () => p.phrases[u.phraseId], txt = () => SCR.phtools.render(a).rows.map((r) => r.map((c) => c[0]).join('')).join('\\n');
      const SCR = window.SCR, first = JSON.stringify(ph().slice(0, 16)), E = () => ({ n: null, v: null, i: null, fx: [null, null, null] }); ph().splice(16, 128, ...Array.from({ length: 16 }, E)); u.tools.row = 0; u.phrase.row = 20; u.phrase.col = 0; u.msg = null; a.go('phrase');
      const says = SCR.phrase.render(a).rows.map((r) => r.map((c) => c[0]).join('')).some((l) => l.includes('PAGE 2 IS EMPTY')); I('b'); const line = txt().includes('2 OF 2, EMPTY'); tap();
      const gone = [u.screen, ph().length, JSON.stringify(ph()) === first, u.phrase.row === 4]; I('b'); const alone = !/PAGE +\\d OF/.test(txt()), at = u.tools.row; u.screen = 'phrase';
      ph().push(...Array.from({ length: 16 }, E)); ph()[18].n = 50; u.phrase.row = 0; I('b'); const top = u.tools.row; I('move', { dir: 'down' }); const second = u.tools.row; I('edit', { dir: 'right' }); tap(); const asks = ph().length; tap(); const did = [ph().length, u.screen];
      I('clone'); const dup = [u.screen, u.tools.row, ph().length]; u.tools.row = 0; Object.assign(p, JSON.parse(keep)); a.go('phrase'); return { says, line, gone, alone, at, top, second, asks, did, dup }; }""") if js("async () => { window.SCR = (await import('/js/screens/index.js')).SCREENS; return true; }") else None
    check('PAGE: OPT und EDIT löschen eine leere Seite, eine mit Noten fragt; die Duplizier-Geste steht auf DUPLICATE und verlängert nichts',
          r['says'] and r['line'] and r['gone'] == ['phrase', 16, True, True] and r['alone'] and r['at'] == 0 and r['top'] == 0 and r['second'] == 8 and r['asks'] == 32 and r['did'] == [16, 'phrase'] and r['dup'] == ['phtools', 7, 16] and not errors, f'{r} {errors[:1]}')

    # NOTE and CURVES show the page the cursor is on; a finger draws there
    js("() => { u.phrase.row = 20; const ph = p.phrases[u.phraseId]; Object.assign(ph[20], { n: 60, v: 90, i: ph.find((x) => x.i !== null).i }); a.goView('step'); }")
    note = screen()
    js("() => a.goView('curves')")
    curve = screen()
    box = page.locator('#screen [data-curve]').bounding_box()
    page.touchscreen.tap(box['x'] + box['width'] * 9.5 / 16, box['y'] + box['height'] * .3)
    frame()
    drawn = js("() => [u.phrase.row, !!p.phrases[u.phraseId][25].locks?.length, p.phrases[u.phraseId].findIndex((x) => x.locks?.length)]")
    check('NOTE und CURVES zeigen die Seite des Cursors, ein Finger zeichnet auf ihr', 'STEP 2.4' in note and 'STEP 2.4' in curve and drawn == [25, True, 25] and not errors, f'{drawn} {errors[:1]}')

    # in the sound: 32 steps are what two phrases of 16 are; twelve steps repeat after twelve
    r = js("""async () => { const { emptyProject, ph, chain } = await import('/js/state/demo.js'), { samplerPreset } = await import('/js/state/presets.js'), out = {};
      const song = () => { const q = emptyProject(); q.bpm = 150; q.master = { ...q.master, comp: 0, verb: 0 }; q.instruments[1] = samplerPreset('STAB'); return q; }, X = () => ph({ 0: 'C-4 70 01', 6: 'C-4 50 01' }), Y = () => ph({ 3: 'C-4 7F 01', 10: 'C-4 60 01' });
      const p1 = song(); p1.phrases[0] = X(); p1.phrases[1] = Y(); p1.chains[0] = chain(0, 1); p1.song[0][0] = 0;
      const p2 = song(); p2.phrases[0] = [...X(), ...Y()]; p2.chains[0] = chain(0); p2.song[0][0] = 0;
      const A = await M.mix(p1), B = await M.mix(p2); out.len = [A.length, B.length]; out.off = M.off(A, B);
      const p3 = song(); p3.phrases[0] = ph({ 0: 'C-4 70 01' }); p3.phrases[0].length = 12; p3.chains[0] = chain(0, 0, 0); p3.song[0][0] = 0; const C = await M.mix(p3), one = C.length / 4; out.four = C.length / A.length;
      const at = [0, 1, 2, 3].map((k) => M.rms(C.slice(Math.round(k * one), Math.round(k * one + 4000)))); out.at = at.map((x) => +(x / at[0]).toFixed(2)); return out; }""")
    check('Im Klang: 32 Schritte wie zwei Phrasen, 12 Schritte viermal in drei Takten', r['len'][0] == r['len'][1] and r['off'] < .001 and r['four'] == 1.5 and all(.8 < x < 1.25 for x in r['at']), r)
    ctx.close()
    return res
