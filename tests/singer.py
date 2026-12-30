#!/usr/bin/env python3
"""The instrument SINGER in the app: text, sounds, voice, expression and performance by keys and touches, what the
sequencer makes of notes and syllables, live playing, saving, and what the export sounds like (measured, not heard).
Without a browser: tests/voxtext-node.mjs (words), tests/lyrics-node.mjs (syllables on notes), tests/vox-node.mjs (the voice).
Part of tests/check.py (singer).
"""

HELP = """async () => {
  const [R, M, D, S, P, N, L] = await Promise.all(['/js/audio/render.js', '/js/state/migrate.js', '/js/state/demo.js', '/js/state/spoken.js', '/js/vox/prepare.js', '/js/screens/instrument.js', '/js/sequencer/lyrics.js'].map((x) => import(x)));
  window.a = groovebox; window.u = a.ui; const cp = (x) => JSON.parse(JSON.stringify(x)), rms = (x, i = 0, j = x.length) => { let s = 0; for (let k = i | 0; k < (j | 0); k++) s += x[k] ** 2; return Math.sqrt(s / Math.max(1, j - i)); };
  // a song of one phrase; notes: [step, note, { command: value }]
  const song = (text, p, notes, o = {}) => { const q = D.emptyProject(); q.bpm = o.bpm ?? 120; q.instruments[0] = { ...S.singerPresets[o.preset ?? 4](), text }; Object.assign(q.instruments[0].p, { mood: 0, drift: 128, vib: 0, scoop: 0, breaths: 0, human: 0 }, p); if (o.say) q.say = o.say;
    const ph = Array.from({ length: 16 }, () => ({ n: null, v: null, i: null, fx: [null, null, null] })); for (const [k, n, fx] of notes) ph[k] = { n, v: n === null ? null : 100, i: n === null ? null : 0, fx: [...Object.entries(fx ?? {}).map(([c, v]) => ({ c, a: v })), null, null, null].slice(0, 3) };
    q.phrases[0] = ph; q.chains[0] = Array.from({ length: 16 }, (_, i) => (i ? { p: null, t: 0 } : { p: 0, t: 0 })); q.song[0][0] = 0; return M.migrateProject(q); };
  const sound = async (q, o) => { const r = await R.renderAudio(cp(q), { sampleRate: 48000, raw: true, ...o }); if (r.error) throw Error(r.error); return r.channels[0]; };
  const tone = (x, t, near) => { const f = 440 * 2 ** ((near - 69) / 12), lo = Math.floor(48000 / f / 1.3), hi = Math.ceil(48000 / f * 1.3), at = t * 48000 | 0, n = 2400; let best = -2, l = lo; for (let g = lo; g <= hi; g++) { let s = 0, p = 0, q = 0; for (let i = 0; i < n; i++) { const c = x[at + i], d = x[at + i + g]; s += c * d; p += c * c; q += d * d; } s /= Math.sqrt(p * q + 1e-12); if (s > best) { best = s; l = g; } } return 69 + 12 * Math.log2(48000 / l / 440); };
  window.V = { cp, rms, song, sound, tone, P, N, L, S, M, R }; }"""


def singer_checks(browser, base, add=None):
    from run import add as run_add
    add = add or run_add
    res = []
    check = lambda name, ok, detail='': add(res, 'Singer', name, bool(ok), str(detail))
    ctx = browser.new_context(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True)
    page = ctx.new_page()
    errors = []
    page.on('pageerror', lambda e: errors.append((e.stack or str(e))[:300]))
    page.goto(f'{base}/index.html?demo&test#song')
    page.wait_for_selector("html[data-ready='true']", timeout=15000)
    js = page.evaluate
    js(HELP)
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

    def tap(k):
        page.locator(f'#screen [data-vkey="{k}"]').first.tap()
        frame()

    def write(text):
        box = page.locator('textarea, input[type=text]').last
        box.wait_for(state='visible')
        box.fill(text)
        js('() => document.activeElement.blur()')

    ready = lambda: page.wait_for_function('() => V.P.preparedWords(a.project.instruments[u.instId], a.project.say)', timeout=30000)

    # ---------- the pages: a new singer, its four areas by touch and by keys, the text field, SOUNDS ----------
    js("() => { a.go('inst'); V.N.setInstType(a, u.instId, 'singer'); u.inst.row = 3; }")
    ready()
    first = screen()
    seen = {}
    for i, name in enumerate(['TEXT', 'VOICE', 'EXPR', 'PERF', 'ENV']):
        tap(f'area{i}')
        seen[name] = screen()
    key('ArrowRight')
    by_key = js('() => u.inst.area')
    key('ArrowRight')
    key('ArrowDown')
    key('ArrowRight', 'KeyX')
    voice = js('() => a.project.instruments[u.instId].p.voice')
    check('Fünf Bereiche durch Tippen und mit Pfeilen: Text, Stimme, Ausdruck, Vortrag, Hüllkurve, jeder zeigt nur das Seine',
          'SYLLABLES' in first and 'HEAR' not in seen['TEXT'] and 'AHD ENV' in seen['ENV'] and 'AMOUNT' in seen['ENV'] and 'BREATH' in seen['VOICE'] and 'MOOD' in seen['EXPR'] and 'MODE' in seen['PERF'] and 'MOOD' not in seen['VOICE'] and by_key == 0 and voice == 1 and not errors,
          f'{by_key} {voice} {errors[:1]}')
    tap('area0')
    tap('text')
    write('Zoravellian moonshimmer,\ntake me home')
    page.wait_for_function("() => a.project.instruments[u.instId].text.includes('home')")
    ready()
    page.wait_for_function("() => /NEW WORD/.test(u.msg?.text ?? '')")
    said = js("() => V.P.preparedWords(a.project.instruments[u.instId], a.project.say).words.map((w) => [w.w, w.how, w.phones.length])")
    tap('sounds')
    page.wait_for_function("() => u.screen === 'vsounds'")
    listed = screen()
    key('KeyX')
    write('zor-a-VEL-ian')
    page.wait_for_function("() => a.project.say?.zoravellian")
    own = js("() => a.project.say.zoravellian")
    ready()
    after = js("() => V.P.preparedWords(a.project.instruments[u.instId], a.project.say).words[0].how")
    kept = js("() => V.M.migrateProject(V.cp(a.project)).say.zoravellian")
    check('Text schreiben, ein erfundenes Wort wird gesagt statt buchstabiert, unter SOUNDS korrigiert und mit dem Song gespeichert',
          len(said) == 5 and all(x[2] > 1 for x in said) and said[0][1] == 'guess' and 'ZORAVELLIAN' in listed and 'EH1' in own and after == 'own' and kept == own, f'{said} {own} {after}')

    # every row of every area and mode: the line at the bottom fits, nothing is cut off
    long = js("""async () => { const o = a.project.instruments[u.instId], out = []; a.go('inst');
      const { singerRows } = await import('/js/screens/singer.js'); const wait = () => new Promise((r) => { a.dirty(); requestAnimationFrame(() => requestAnimationFrame(r)); });
      for (let area = 0; area < 4; area++) for (const mode of area === 3 ? [0, 1, 2] : [2]) { o.p.mode = mode; Object.assign(u.inst, { area, row: 4, top: 0, col: 0 }); const n = singerRows(a, o); for (let row = 3; row < n; row++) { u.inst.row = row; await wait(); const t = document.querySelector('#screen').innerText; if (/undefined|NaN|\\[object/.test(t)) out.push([area, mode, row]); } }
      o.p.mode = 2; return out; }""")
    check('Alle Zeilen aller Bereiche und Vortragsarten lassen sich zeichnen', not long and not errors, f'{long} {errors[:1]}')

    # ---------- what the notes make of the text ----------
    r = js("""async () => { const n = [[0, 52], [4, 55], [8, 59], [12, 57]], q = V.song('Take me home tonight.', { mode: 2 }, n), x = await V.sound(q), y = await V.sound(q), out = {}; await V.P.prepareSinger(q.instruments[0]);
      out.tones = n.map(([k, m]) => V.tone(x, k * 0.125 + 0.2, m) - m); const both = Math.min(x.length, y.length); out.same = V.rms(x.slice(0, both).map((v, i) => v - y[i])) / V.rms(x); out.level = V.rms(x, 0, 96000); out.peak = x.reduce((m, v) => Math.max(m, Math.abs(v)), 0); out.finite = x.every(Number.isFinite);
      const hold = await V.sound(V.song('Take me home tonight.', { mode: 2 }, [[0, 52], [4, 55, { SYL: 0 }], [8, 59, { GLD: 10 }], [12, 57]])); let low = 1; for (let t = 0.12; t < 1.3; t += 0.02) low = Math.min(low, V.rms(hold, t * 48000, (t + 0.04) * 48000)); let gap = 1; for (let t = 0.12; t < 1.3; t += 0.02) gap = Math.min(gap, V.rms(x, t * 48000, (t + 0.04) * 48000)); out.hold = [low, gap]; out.holdTones = [[4, 55], [8, 59]].map(([k, m]) => V.tone(hold, k * 0.125 + 0.25, m) - m);
      const o = q.instruments[0]; out.words = V.L.phraseWords(q, 0, 0, 0.125).notes.map((z) => z.syl); const h = V.song('Take me home tonight.', { mode: 2 }, [[0, 52], [4, 55, { SYL: 0 }], [8, 59], [12, 57, { SYL: 1 }]]); await V.P.prepareSinger(h.instruments[0]); out.wordsHeld = V.L.phraseWords(h, 0, 0, 0.125).notes.map((z) => [z.syl, !!z.tied]);
      return out; }""")
    check('Singen: jede Note ihre Tonhöhe und die nächste Silbe, zweimal dasselbe, laut genug und nicht übersteuert',
          all(abs(d) < 0.35 for d in r['tones']) and r['same'] < 0.1 and r['finite'] and 0.02 < r['level'] < 0.3 and r['peak'] < 1 and r['words'] == [0, 1, 2, 3], r)
    check('Melisma: SYL 00 und GLD halten die Silbe über neue Töne, ohne Lücke; SYL 01 beginnt von vorn',
          all(abs(d) < 0.35 for d in r['holdTones']) and r['hold'][0] > 2 * r['hold'][1] and r['wordsHeld'] == [[0, False], [0, True], [1, False], [0, False]], f"{r['hold']} {r['holdTones']} {r['wordsHeld']}")
    r = js("""async () => { const T = 'Every word is landing on the line.', on = [[0, 52]], say = await V.sound(V.song(T, { mode: 0 }, on)), rap = await V.sound(V.song(T, { mode: 1, flow: 1, density: 85 }, on)), rap2 = await V.sound(V.song(T, { mode: 1, flow: 5, density: 128 }, on)), off = await V.sound(V.song(T, { mode: 0 }, [[0, 52], [4, null, { KIL: 0 }]]));
      const d = (x, y) => { let s = 0; const n = Math.min(x.length, y.length); for (let i = 0; i < n; i++) s += (x[i] - y[i]) ** 2; return Math.sqrt(s / n) / V.rms(x); };
      const breath = V.song('Take me home.', { mode: 2, breaths: 2, drift: 0 }, [[0, 52], [6, null, { KIL: 0 }], [14, 55]]), dry = V.cp(breath); dry.instruments[0].p.breaths = 0; const b = await V.sound(breath), c = await V.sound(dry), at = (t0, t1, x) => V.rms(x, t0 * 48000, t1 * 48000);
      return { say: V.rms(say, 0, 48000), rap: V.rms(rap, 0, 48000), differ: [d(say, rap), d(rap, rap2)], killed: V.rms(off, 1.2 * 48000, 2 * 48000), breath: [at(1.3, 1.62, b), at(1.3, 1.62, c)], beat: Math.abs(V.tone(b, 1.9, 55) - V.tone(c, 1.9, 55)) }; }""")
    check('Sprechen und Rap: eine Note sagt die Zeile, jeder Flow anders, KIL beendet sie; Atem vor der Phrase verschiebt nichts',
          r['say'] > 0.02 and r['rap'] > 0.02 and min(r['differ']) > 0.3 and r['killed'] < 0.002 and r['breath'][0] > 2.5 * r['breath'][1] + 1e-5 and r['beat'] < 0.2, r)
    r = js("""async () => { const n = [[0, 52], [8, 55]], T = 'Take me home.', base = await V.sound(V.song(T, { mode: 2 }, n)), out = {}; const d = (x) => { let s = 0; for (let i = 0; i < 90000; i++) s += (x[i] - base[i]) ** 2; return Math.sqrt(s / 90000) / V.rms(base, 0, 90000); };
      for (const [k, v] of [['mood', 4], ['breath', 250], ['tension', 250], ['rough', 220], ['size', 220], ['scoop', 255], ['vib', 255], ['voice', 2], ['register', 230]]) out[k] = d(await V.sound(V.song(T, { mode: 2, much: 255, [k]: v }, n))); const brh = V.song(T, { mode: 2 }, [[0, 52, { BRH: 255 }], [8, 55]]); out.BRH = d(await V.sound(brh)); return out; }""")
    check('Jeder Regler und BRH ist zu hören (der Klang ändert sich messbar)', all(v > 0.15 for v in r.values()), {k: round(v, 2) for k, v in r.items()})

    # ---------- live: keys, held syllables, stop, a new song while it sings ----------
    js("""async () => { const e = a.engine, q = V.song('Take me somewhere I have never been.', { mode: 2 }, [[0, 52], [4, 55], [8, 59], [12, 57]]); e.unlock();
      Object.assign(a.project.instruments, { 0: q.instruments[0] }); a.project.phrases[0] = q.phrases[0]; a.project.chains[0] = q.chains[0]; for (const row of a.project.song) row.fill(null); a.project.song[0][0] = 0; a.project.bpm = 120;
      await V.P.prepareSinger(a.project.instruments[0], a.project.say); await e.loadVox(); const tap = e.ctx.createAnalyser(); tap.fftSize = 2048; e.masterG.connect(tap); const buf = new Float32Array(2048);
      window.level = () => { tap.getFloatTimeDomainData(buf); return V.rms(buf); }; window.until = async (f, ms = 8000) => { const t = performance.now(); while (performance.now() - t < ms) { if (f()) return true; await new Promise((r) => setTimeout(r, 20)); } return false; }; }""")
    r = js("""async () => { a.go('song'); a.player.start({ mode: 'song', row: 0 }); const plays = await until(() => level() > 0.01); a.player.stop(); const quiet = await until(() => level() < 1e-4); return { plays, quiet, state: a.engine.ctx.state }; }""")
    check('Live spielt der Singer im Sequencer und ist nach STOP still', r['plays'] and r['quiet'] and not errors, f'{r} {errors[:1]}')

    # a key played while another is held keeps the syllable; a recording writes that as SYL 00
    r = js("""async () => { const empty = () => ({ n: null, v: null, i: null, fx: [null, null, null] }); a.project.phrases[0] = Array.from({ length: 16 }, empty); a.setTrack(0); u.phraseId = 0; u.instId = 0; a.go('phrase'); u.last.inst = 0;
      a.project.bpm = 60; a.player.start({ mode: 'phrase', track: 0, phraseId: 0 }); u.rec = true; await until(() => a.player.stepIndex > 1);
      a.pianoDown(52); await until(() => level() > 0.01 && a.project.phrases[0].some((x) => x.n === 52)); const at = a.player.stepIndex; await until(() => a.player.stepIndex >= at + 3); a.pianoDown(56); const then = a.player.stepIndex; await until(() => a.player.stepIndex >= then + 2); const held = level(); a.pianoUp(52); a.pianoUp(56); u.rec = false; a.player.stop(); const quiet = await until(() => level() < 1e-4);
      const written = a.project.phrases[0].filter((x) => x.n !== null && x.n < 200); return { held, quiet, written: written.map((x) => [x.n, x.fx.filter(Boolean).map((f) => f.c + f.a)]) }; }""")
    check('Tasten live: eine gehaltene Taste hält die Silbe, die Aufnahme schreibt SYL 00, danach Stille', r['held'] > 0.003 and r['quiet'] and len(r['written']) >= 2 and r['written'][0][1] == [] and 'SYL0' in r['written'][1][1], r)
    # another song while it sings: the old voice is gone, nothing hangs, and two singers on two tracks are not one
    r = js("""async () => { const e = a.engine, two = V.song('Take me home.', { mode: 2 }, [[0, 52], [8, 55]]); two.phrases[1] = V.cp(two.phrases[0]); for (const s of two.phrases[1]) if (s.n !== null) s.i = 1; two.instruments[1] = V.cp(two.instruments[0]); two.chains[1] = V.cp(two.chains[0]); two.chains[1][0].p = 1; two.song[0][1] = 1;
      const x = await V.sound(two), one = V.cp(two); one.song[0][1] = null; const y = await V.sound(one), ratio = V.rms(x, 0, 90000) / V.rms(y, 0, 90000);
      a.player.start({ mode: 'song', row: 0 }); await a.openBand(two); a.player.stop(); a.player.start({ mode: 'song', row: 0 }); const plays = await until(() => level() > 0.01), n = e.voices.size; a.player.stop(); return { ratio, plays, n, quiet: await until(() => level() < 1e-4) }; }""")
    check('Ein neuer Song mit zwei Singern übernimmt sauber; zwei gleiche Stimmen klingen wie zwei Menschen, nicht wie eine doppelt so laute', 1.1 < r['ratio'] < 1.85 and r['plays'] and r['quiet'] and not errors, f'{r} {errors[:1]}')
    # a third voice that comes in while others sing: its memory once broke them, the tracker went on and nothing was heard any more
    r = js("""async () => { const e = a.engine, ctx = e.ctx, q = V.song('We are the light of the morning.', { mode: 2 }, [[0, 52], [2, 55], [4, 57], [6, 59], [8, 57], [10, 55], [12, 52], [14, 50]]), first = q.phrases[0]; q.bpm = 160;
      for (const [k, from] of [[1, 4], [2, 6], [3, 8], [4, 10]]) { q.phrases[k] = V.cp(first); q.phrases[k].forEach((s, i) => { if (s.n !== null) { if (i < from) Object.assign(s, { n: null, v: null, i: null }); else s.i = k; } }); q.instruments[k] = V.cp(q.instruments[0]); q.chains[k] = V.cp(q.chains[0]); q.chains[k][0].p = k; q.song[0][k] = k; }
      await a.openBand(q); a.player.start({ mode: 'song', row: 0 }); const all = await until(() => [...e.voices.values()].filter((v) => v.node).length >= 5), at = a.player.stepIndex, on = await until(() => a.player.stepIndex >= at + 8), heard = await until(() => level() > 0.01, 1500); a.player.stop(); return { all, on, heard, same: e.ctx === ctx, quiet: await until(() => level() < 1e-4) }; }""")
    check('Kommen beim Singen weitere Stimmen dazu, klingt der Song weiter', all(r.values()) and not errors, f'{r} {errors[:1]}')
    # chords that overlap: four voices, not one for every note that still rings; the words go to the audio thread once; on a device that is too slow they get fewer notes
    r = js("""async () => { const e = a.engine, Pl = (await import('/js/sequencer/player.js')).Player.prototype, was = Pl.timedNote, q = V.song('Ooh.', { mode: 2 }, [0, 2, 4, 6, 8, 10, 12, 14].map((k, i) => [k, 52 + i % 3])), out = { lost: 0, slots: 0 };
      for (const s of q.phrases[0]) if (s.n !== null) { s.len = 60; s.notes = [{ n: s.n + 4, v: 100, len: 60 }, { n: s.n + 7, v: 100, len: 60 }]; } for (const k of [1, 2, 3, 5]) q.phrases[0][k * 2].len = 200;
      Pl.timedNote = function (...x) { const r = was.apply(this, x); if (!r) out.lost++; else out.slots = Math.max(out.slots, r.slot - 3); return r; }; try { out.loud = V.rms(await V.sound(q)) > 0.005; } finally { Pl.timedNote = was; }
      const Node = window.AudioWorkletNode, sent = []; window.AudioWorkletNode = class extends Node { constructor(c, n, o) { super(c, n, o); if (n === 'gb-vox') sent.push(!!o.processorOptions.words?.lines); } };
      try { a.player.stop(); await a.openBand(q); a.player.start({ mode: 'song', row: 0 }); out.plays = await until(() => level() > 0.005 && [...e.voices.values()].filter((v) => v.node).length > 2); } finally { window.AudioWorkletNode = Node; } out.once = sent.length > 2 && sent.filter(Boolean).length === 1;
      const v = [...e.voices.values()].find((x) => x.node), port = v.node.port, post = port.postMessage; let again = 0; port.postMessage = function (m, ...x) { if (m.words?.lines) again++; return post.call(this, m, ...x); }; post.call(port, { words: { id: 1e9 } }); out.asks = await until(() => again === 1);
      const most = () => Math.max(...[...e.voices.values()].filter((x) => x.instId === 0 && x.chordSlot).map((x) => x.chordSlot - 3)), step = () => { const k = a.player.stepIndex; return until(() => a.player.stepIndex > k + 4 || a.player.stepIndex < k); };
      out.less = [e.mouths]; for (let i = 0; i < 2; i++) { const ok = e.lighten(); await step(); out.less.push(ok && e.mouths, most()); } out.less.push(e.lighten()); out.still = a.player.playing && await until(() => level() > 0.003);
      const T = 'red blue green gold black white pink grey brown rose snow moon sun rain'.split(' '), z = V.song('red', { mode: 2 }, T.map((_, i) => [i, 52])); T.forEach((t, i) => { z.instruments[i] = { ...V.cp(z.instruments[0]), text: t }; z.phrases[0][i].i = i; }); Object.assign(z.phrases[0][15], { n: 52, v: 100, i: 0, len: 60, notes: [{ n: 56, v: 100, len: 60 }, { n: 59, v: 100, len: 60 }] });
      const y = await V.sound(z), at = 15 * 0.125 * 48000; out.many = V.rms(y, at + 4800, at + 9600) > 0.005 && V.P.preparedWords(z.instruments[13], z.say) !== null;
      out.whole = V.rms(await V.sound(q)) > 0.005; await a.openBand(q); out.back = e.mouths; a.player.stop(); return out; }""")
    check('Akkorde eines Singers: höchstens vier Stimmen, keine Note fehlt, die Worte gehen einmal in den Ton-Thread; auf einem zu langsamen Gerät singen sie zwei Töne, dann einen, ein neuer Song wieder alle',
          r['lost'] == 0 and 3 <= r['slots'] <= 4 and all(r[k] for k in ('loud', 'plays', 'once', 'asks', 'still', 'whole', 'many')) and r['less'][0] == 4 and r['less'][1] == 2 and r['less'][2] <= 2 and r['less'][3] == 1 and r['less'][4] == 1 and r['less'][5] is False and r['back'] == 4 and not errors, f'{r} {errors[:1]}')
    # ---------- the choir: four at once, a chord, keys held together, from one singer to a choir while it sounds ----------
    r = js("""async () => { const T = 'We are the light.', n = [[0, 52], [4, 55], [8, 57]], both = async (q) => { const x = await V.R.renderAudio(V.cp(q), { sampleRate: 48000 }); if (x.error) throw Error(x.error); return x.channels; }, out = {};
      const q = V.song(T, { mode: 2, drift: 90 }, n, { preset: 6 }), [l, r] = await both(q), [l2] = await both(q), one = await both(V.song(T, { mode: 2, drift: 90 }, n, { preset: 4 })); let wide = 0, off = 0, all = 0, fine = true; for (let i = 0; i < 90000; i++) { wide = Math.max(wide, Math.abs(l[i] - r[i])); off += (l[i] - l2[i]) ** 2; all += l[i] ** 2; fine &&= Number.isFinite(l[i]) && Math.abs(l[i]) < 1; }
      const band = (x, f) => { let a = 0, b = 0; for (let i = 24000; i < 40000; i++) { const p = 2 * Math.PI * f * i / 48000; a += x[i] * Math.cos(p); b += x[i] * Math.sin(p); } return Math.hypot(a, b); };
      out.wide = wide > 0.02; out.same = Math.sqrt(off / all) < 0.1; /* (reverb and tape are noise, new each time) */ out.fine = fine; out.louder = V.rms(l, 0, 90000) / V.rms(one[0], 0, 90000);
      const c = V.cp(q); for (const s of c.phrases[0]) if (s.n !== null) { s.len = 60; s.notes = [{ n: s.n + 4, v: 100, len: 60 }, { n: s.n + 7, v: 100, len: 60 }]; } const chord = (await both(c))[0]; out.chord = V.rms(chord, 0, 90000) > 0.6 * V.rms(l, 0, 90000) && chord.every(Number.isFinite); return out; }""")
    check('Der Chor klingt als vier Stimmen im Raum, ist beim Export jedes Mal gleich und singt Akkorde', r['wide'] and r['same'] and r['fine'] and r['chord'] and 0.7 < r['louder'] < 2, r)
    r = js("""async () => { const e = a.engine, o = V.song('Take me home tonight.', { mode: 2 }, [[0, 52]], { preset: 6 }).instruments[0]; a.player.stop(); a.project.instruments[0] = o; e.instrumentReplaced(0); u.instId = 0; a.go('inst'); await V.P.prepareSinger(o, a.project.say); await e.loadVox(); u.rec = false;
      for (const n of [52, 55, 59]) a.pianoDown(n); const v = [...e.voices.values()].filter((x) => x.instId === 0 && x.cast), chord = { voices: v.length, syl: new Set(v.map((x) => x.perform.syl)).size, many: v.map((x) => x.many) }, heard = await until(() => level() > 0.01);
      o.p.voice = 0; e.paramChanged(0); const solo = v.every((x) => !x.cast); o.p.voice = 7; await V.P.prepareSinger(o, a.project.say); e.paramChanged(0); const back = v.every((x) => x.cast); for (const n of [52, 55, 59]) a.pianoUp(n); const quiet = await until(() => level() < 1e-4); return { ...chord, heard, solo, back, quiet }; }""")
    check('Tasten spielen den Chor mehrstimmig auf derselben Silbe; VOICE wechselt zwischen Einzelstimme und Chor', r['voices'] == 3 and r['syl'] == 1 and r['many'] == [9, 2, 2] and r['heard'] and r['solo'] and r['back'] and r['quiet'] and not errors, f'{r} {errors[:1]}')
    # what used to be VOCODER's voice, and what only older songs fetch
    r = js("""async () => { const { speechSample } = await import('/js/audio/speechsample.js'), out = [], e = a.engine; for (const t of ['I owe you.', '/AY1 | OW1 | Y UW1']) { const x = await speechSample(t); let p = 0; for (const v of x.samples) p = Math.max(p, Math.abs(v)); out.push(x.samples.length / x.sr, p, Math.abs(x.samples[0]) + Math.abs(x.samples.at(-1))); }
      let no = null; try { await speechSample('/QQ XX'); } catch (x) { no = x.message; }
      const P = await import('/js/state/presets.js'), put = (x) => { for (const k of ['label', 'note', 'group']) delete x[k]; a.project.instruments[0] = V.M.migrateInst(x); e.instrumentReplaced(0); e.preview(0, 52); }; put(P.ACOUSTIC_PRESETS[0]()); const guitar = await until(() => e.pm && level() > 1e-3), spared = !e.vocals && !e.vocalP;
      put(V.S.voicePresets[0]()); return { out, no, guitar, spared, choir: await until(() => e.vocals && level() > 1e-3, 20000) }; }""")
    check('SPEECH macht aus Text und aus Lauten ein Sample; die Aufnahmen alter Stimmen lädt nur, wer sie spielt', all(0.6 < s < 4 and 0.7 < p < 0.85 and z == 0 for s, p, z in (r['out'][:3], r['out'][3:])) and r['no'] and r['guitar'] and r['spared'] and r['choir'] and not errors, f'{r} {errors[:1]}')
    ctx.close()
    return res
