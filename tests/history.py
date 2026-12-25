#!/usr/bin/env python3
"""JAM HISTORY on a phone: how it is opened (REC held, EDIT+REC, keys, gamepad), what each page opens it with, taking a macro
move into a new phrase with undo and redo, the preview beside the song that plays, moments and performances and that they are
there after a reload, and whether every text fits. What the notes and curves are worth is measured in history-node.mjs.
Part of tests/check.py (history)."""
import json


PAD = """
  window.pad = {connected:false, index:1, id:'Xbox', buttons:[], axes:[0,0,0,0], mapping:'standard'};
  Object.defineProperty(navigator,'getGamepads',{value:()=>[null, pad.connected ? structuredClone(pad) : null]});
  window.padFrame = async (keys) => { pad.buttons=Array.from({length:17}, (_,i)=>({pressed:keys.includes(i)})); await new Promise((r)=>requestAnimationFrame(()=>requestAnimationFrame(r))); };
"""


def history_checks(browser, base, add=None):
    from run import add as run_add
    add = add or run_add
    res = []
    check = lambda name, ok, detail='': add(res, 'HISTORY', name, bool(ok), str(detail)[:400])
    ctx = browser.new_context(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True)
    ctx.add_init_script(PAD)
    page = ctx.new_page()
    errors = []
    page.on('pageerror', lambda e: errors.append((e.stack or str(e))[:300]))
    js = page.evaluate

    def boot(url):
        page.goto(f'{base}/index.html{url}')
        page.wait_for_selector("html[data-ready='true'][data-storage='ready']", timeout=20000)
        js("() => { window.a = groovebox; window.u = a.ui; }")

    def screen():
        js("() => new Promise((r) => { a.dirty(); requestAnimationFrame(() => requestAnimationFrame(r)); })")
        return page.inner_text('#screen')

    def bars(n):
        """Wait until the song has gone on by n bars."""
        js("(n) => { const at = a.player.stepIndex; return new Promise((r) => { const f = () => (a.player.stepIndex >= at + n * 16 ? r() : setTimeout(f, 10)); f(); }); }", n)

    def rec(ms):
        """The REC key under a finger for so long."""
        box = page.locator('[data-rec]').bounding_box()
        at = {'x': box['x'] + box['width'] / 2, 'y': box['y'] + box['height'] / 2}
        js("""([at, ms]) => new Promise((done) => { const el = document.elementFromPoint(at.x, at.y), ev = (t) => new PointerEvent(t, { bubbles: true, cancelable: true, pointerId: 77, pointerType: 'touch', clientX: at.x, clientY: at.y });
          window.recSeen = []; el.dispatchEvent(ev('pointerdown')); recSeen.push(u.rec, !!document.querySelector('[data-rec].is-held'));
          setTimeout(() => { recSeen.push(u.rec); window.dispatchEvent(ev('pointerup')); recSeen.push(u.rec); done(); }, ms); })""", [at, ms])

    # ---------- the keys ----------
    boot('?demo&test')
    js("() => { a.go('phrase'); u.track = 3; u.phraseId = 4; }")
    rec(60)
    short = js('() => [...recSeen, u.rec, u.screen]')
    rec(60)
    page.wait_for_timeout(420)
    rec(40)
    rec(40)
    twice = js('() => [u.rec, a.player.playing, a.player.countInEnd > a.engine.now]')
    js("() => { a.player.stop(); a.player.start({ mode: 'phrase', track: 3, phraseId: 4 }); u.rec = false; a.player.countInEnd = 0; }")
    bars(1)
    rec(700)
    held = js('() => [recSeen[2], recSeen[3], u.rec, a.player.countInEnd > a.engine.now + .5, u.screen]')
    rec(700)
    closed = js('() => u.screen')
    page.keyboard.down('KeyR')
    page.wait_for_timeout(600)
    by_key = js('() => [u.screen, u.rec]')
    page.keyboard.up('KeyR')
    page.keyboard.press('KeyZ')
    # REC still down and a note already: it records
    n0 = js("() => a.project.phrases[4].filter((s) => s.n !== null).length + a.project.phrases[4].flatMap((s) => s.notes ?? []).length")
    page.keyboard.down('KeyR')
    page.wait_for_timeout(30)
    page.keyboard.press('KeyG')
    early = js('() => u.rec')
    page.keyboard.up('KeyR')
    n1 = js("() => a.project.phrases[4].filter((s) => s.n !== null).length + a.project.phrases[4].flatMap((s) => s.notes ?? []).length")
    js('() => { a.toggleRec(); }')
    check('REC: kurz nimmt auf, zweimal zählt ein, gehalten öffnet HISTORY ohne Aufnahme und ohne Vorzähler, eine Taste entscheidet sofort',
          short == [False, True, False, True, True, 'phrase'] and twice == [True, True, True] and held == [False, False, False, False, 'hist'] and closed == 'phrase'
          and by_key == ['hist', False] and early and not errors, [short, twice, held, closed, by_key, early, n0, n1, errors])

    js("() => { window.kept = []; a.skipBack = () => kept.push('skip'); a.captureNotes = () => kept.push('capture'); }")
    for m in ['ShiftLeft', 'KeyZ']:
        page.keyboard.down(m)
        page.keyboard.press('KeyR')
        page.keyboard.up(m)
    # EDIT+REC on an empty step: no note stays there, no page opens, nothing stops
    before = js("() => { u.phrase.row = 1; u.phrase.col = 0; return [JSON.stringify(a.project), a.undoCount(), a.recorder.waiting.length]; }")
    page.keyboard.down('KeyX')
    page.keyboard.press('KeyR')
    page.keyboard.up('KeyX')
    text = screen()
    one = js("(b) => [JSON.stringify(a.project) === b[0], a.undoCount() === b[1], a.recorder.waiting.length, u.screen, a.player.playing, u.rec]", before)
    page.keyboard.down('KeyR')
    page.keyboard.press('KeyX')
    page.keyboard.up('KeyR')
    page.keyboard.press('KeyM')
    three = js("(b) => [JSON.stringify(a.project) === b[0], a.recorder.waiting.length, u.rec]", before)
    js('() => { pad.connected = true; dispatchEvent(new Event("gamepadconnected")); }')
    for keys in [[], [8], [], [9]]:
        js('(k) => padFrame(k)', keys)
    pad = js("() => [a.recorder.waiting.length, u.screen]")
    js('() => { pad.connected = false; }')
    check('MARK: EDIT+REC in jeder Reihenfolge, M und Minus am Gamepad; auf einem leeren Schritt bleibt keine Note, Plus öffnet HISTORY; SHIFT+REC und OPTION+REC wie bisher',
          one == [True, True, 1, 'phrase', True, False] and 'MOMENT 01 SAVED' in text and three == [True, 3, False] and pad == [4, 'hist'] and js('() => kept.join()') == 'skip,capture' and not errors,
          [one, three, pad, errors])

    # ---------- a macro turned pass after pass, on MACROS ----------
    boot('?demo&test')
    js("""() => { a.setTrack(3); u.phraseId = 4; u.instId = 2; const m = a.project.morphs ??= []; for (let i = 0; i < 8; i++) m[i] ??= []; const f = a.project.instruments[2];
      m[3][0] = { v: 0, n: 'BUILD UP', t: [{ key: 'cutoff', i: 2, a: 30, b: 220 }] }; a.goView('macros'); u.macros = { k: 0, row: 0, col: 0, top: 0 };
      a.player.start({ mode: 'phrase', track: 3, phraseId: 4 }); }""")
    bars(1)
    was = js('() => JSON.stringify(a.project.phrases)')
    for v in [60, 160, 250]:  # one touch in every pass
        js("""(to) => new Promise((done) => { const from = a.project.morphs[3][0].v; let i = 0; const f = () => { i++; a.turnMacro(3, 0, from + (to - from) * i / 12); a.changed(); i < 12 ? setTimeout(f, 30) : done(); }; const bar = a.player.stepIndex >> 4, wait = () => (a.player.stepIndex >> 4 > bar && (a.player.stepIndex & 15) >= 3 ? f() : setTimeout(wait, 8)); wait(); })""", v)  # (steps are planned a little ahead: well inside the pass)
    bars(1)
    rec(600)
    first = js("() => ({ screen: u.screen, src: u.hist.src, kind: u.hist.kind, n: a.recorder.tape.moves.filter((m) => m.key === 'mac.0').length, by: [...new Set(a.recorder.tape.moves.map((m) => m.src))].join() })")
    text = screen()
    page.keyboard.press('ArrowLeft')
    second = screen()
    top = js('() => a.undoCount()')
    js("() => a.pick('USE AS')")
    page.keyboard.press('KeyX')
    page.wait_for_timeout(60)
    got = js("""(was) => { const p = a.project, id = u.phraseId, ph = p.phrases[id]; const rest = { ...p.phrases }; delete rest[id];
      return { id, page: u.screen, same: JSON.stringify(rest) === was, keys: [...new Set(ph.flatMap((s) => (s.locks ?? []).map((x) => x.key)))].join(), notes: JSON.stringify(ph.map((s) => s.n)) === JSON.stringify(p.phrases[4].map((s) => s.n)), undo: a.undoCount(), then: a.player.then }; }""", was)
    bars(1.2)
    plays = js('() => a.player.mode.phraseId')
    js('() => a.undo()')
    undone = js('(was) => JSON.stringify(a.project.phrases) === was || JSON.stringify(a.project.phrases).slice(0, 300) + was.slice(0, 300)', was)
    js('() => a.redo()')
    redone = js('(id) => !!a.project.phrases[id]', got['id'])
    check('MACROS: ohne REC gedreht, REC gehalten, ein Durchgang zurück, EDIT: neue Phrase mit einer Kurve, das Original bleibt, sie spielt ab der nächsten Runde; ein Undo, ein Redo',
          first['screen'] == 'hist' and first['src']['key'] == 'mac.0' and first['kind'] == 'PASS' and first['n'] == 3 and first['by'] in ('HAND,MACRO', 'MACRO,HAND') and 'BUILD UP' in text and 'PASS 03 OF 03' in text and 'PASS 02 OF 03' in second
          and got['page'] == 'phrase' and got['same'] and got['keys'] == 'mac.0' and got['notes'] and got['undo'] == top + 1 and plays == got['id'] and undone and redone and not errors, [first, got, top, plays, undone, redone, errors])

    # ---------- what each page opens it with ----------
    want = js("""async () => { const out = {}; const wait = (n) => new Promise((r) => setTimeout(r, n));
      a.player.stop(); a.player.start({ mode: 'song', row: 0 }); await wait(300);
      const s = a.project.fx[3].slots[0]; a.engine.setFxValue(3, 0, 1, 77); a.changed(); await wait(60);
      a.project.tracks[3].vol = 150; a.engine.updateTracks(); a.changed(); await wait(60);
      const inst = a.project.instruments[2]; (inst.modules?.find((m) => m.type === 'filter')?.p ?? inst.p).cutoff = 99; a.changed(); await wait(2500);
      const open = (id, f = () => {}) => { a.go(id); f(); a.openHistory(); const h = u.hist; out[id] = h.src.type === 'knob' ? h.src.key : h.src.type; a.screenInput({ type: 'b' }); if (u.screen !== id) out[id] += ' BACK ' + u.screen; };
      open('macros', () => { u.macros.k = 0; }); open('fx', () => { u.fxCh = 3; u.fx.row = 1; u.fx.col = 1; }); open('mixer'); open('inst', () => { u.instId = 2; });
      for (const id of ['phrase', 'chain', 'turing', 'rhythm', 'jam', 'band', 'song', 'project']) open(id);
      return out; }""")
    check('HISTORY öffnet mit dem, worum es auf der Seite geht, und OPTION führt dorthin zurück',
          want['macros'] == 'mac.0' and want['fx'].startswith('fx.0.') and want['fx'].endswith('.1') and want['mixer'] == 'mix.vol' and want['inst'] == 'cutoff'
          and all(want[x] == 'track' for x in ['phrase', 'chain', 'turing', 'rhythm']) and all(want[x] == 'all' for x in ['jam', 'band', 'song', 'project']) and not errors, [want, errors])

    # ---------- this phrase, this spot ----------
    here = js("""async () => { const wait = (f) => new Promise((r) => { const g = () => (f() ? r() : setTimeout(g, 8)); g(); }), out = {}, p = a.project;
      a.player.stop(); a.go('phrase'); a.setTrack(3); a.player.start({ mode: 'song', row: 2 }); await wait(() => a.player.stepIndex > 18);
      const x = p.instruments[2], f = x.modules?.find((m) => m.type === 'filter')?.p ?? x.p; for (let i = 0; i < 8; i++) { f.cutoff = 60 + i * 20; a.changed(); await new Promise((r) => setTimeout(r, 30)); }
      await wait(() => a.player.stepIndex > 34);
      // a curve is there already: it asks, and goes to the choice
      u.instId = 2; a.go('inst'); a.openHistory(); const pid = a.recorder.tape.bars.find((b) => b.no === u.hist.from).tracks[3].p; u.phraseId = pid;
      const had = JSON.stringify(p.phrases[pid]); p.phrases[pid][1].locks = [{ key: 'cutoff', mode: 'HOLD', value: 9 }, { key: 'reso', mode: 'HOLD', value: 33 }]; const with_ = JSON.stringify(p.phrases[pid]);
      u.hist.as = 'THIS PHRASE'; a.pick('USE AS'); a.press(); out.asks = [u.screen, JSON.stringify(p.phrases[pid]) === with_, u.msg.text];
      a.press(); a.screenInput({ type: 'b' }); a.pick('USE AS'); const uses = Object.values(p.chains).flat().filter((r) => r.p === pid).length; a.press(); if (uses > 1) a.press();
      out.wrote = [u.screen, p.phrases[pid].some((s) => s.locks?.some((q) => q.key === 'reso')), p.phrases[pid][1].locks?.some((q) => q.key === 'cutoff' && q.value === 9) ?? false, p.phrases[pid].flatMap((s) => s.locks ?? []).filter((q) => q.key === 'cutoff').length > 1];
      a.undo(); out.undone = JSON.stringify(p.phrases[pid]) === with_; p.phrases[pid] = JSON.parse(had);
      // into the song, there and nowhere else; what plays goes on to its bar line
      a.go('inst'); a.openHistory(); const bar = a.recorder.tape.bars.find((b) => b.no === u.hist.from), t = bar.tracks[3], before = JSON.stringify([p.song, p.chains, p.phrases]);
      u.hist.put = 'SPOT'; u.hist.as = 'NEW PHRASE'; a.pick('USE AS'); const cell = [bar.row, 3], cid = t.cid, all = p.song.flat().filter((c) => c === cid).length; a.press();
      const now = p.song[cell[0]][3], chain = p.chains[now]; out.spot = [chain[t.crow].p === u.phraseId, all > 1 ? now !== cid && JSON.stringify(p.chains[cid]) === JSON.stringify(JSON.parse(before)[1][cid]) : now === cid, chain.filter((r, i) => r.p !== JSON.parse(before)[1][cid][i].p).length];
      a.undo(); out.back = JSON.stringify([p.song, p.chains, p.phrases]) === before && u.phraseId !== null && !!p.phrases[u.phraseId]; a.player.stop(); return out; }""")
    check('THIS PHRASE fragt bei einer vorhandenen Kurve nach REPLACE oder MERGE und lässt andere Regler; PUT IN ändert nur diese Stelle; Undo bringt alles zurück',
          here['asks'][0] == 'hopt' and here['asks'][1] and here['wrote'] == ['phrase', True, False, True] and here['undone'] and here['spot'][0] and here['spot'][1] and here['spot'][2] == 1 and here['back'] and not errors, [here, errors])
    js("() => { a.player.start({ mode: 'song', row: 0 }); }")
    bars(1)

    # ---------- LISTEN beside the song ----------
    js("() => { a.go('phrase'); a.openHistory(); a.pick('LISTEN'); window.sum = () => JSON.stringify([a.project.phrases, a.project.chains, a.project.song, a.project.tracks, a.project.band]); window.old = [sum(), a.undoCount(), a.player.stepIndex]; }")
    page.keyboard.press('Space')
    js("() => new Promise((r) => { const f = () => (a.preview.playing ? r() : setTimeout(f, 20)); f(); })")
    page.wait_for_timeout(500)
    during = js("() => [a.engine.outGate.gain.value < .01, a.player.playing, a.preview.now.e.clipAn !== a.engine.clipAn, a.player.stepIndex > old[2] + 2]")
    heard = js("""async () => { const { e } = a.preview.now, buf = new Float32Array(2048); let max = 0; for (let i = 0; i < 40; i++) { e.clipAn.getFloatTimeDomainData(buf); for (const x of buf) max = Math.max(max, Math.abs(x)); await new Promise((r) => setTimeout(r, 25)); } return max; }""")
    page.keyboard.press('Space')
    page.wait_for_timeout(300)
    after = js("() => [a.preview.playing, a.engine.outGate.gain.value > .95, a.player.playing, sum() === old[0], a.undoCount() === old[1]]")
    check('LISTEN: ein eigener Klangweg, der Song läuft stumm weiter und kommt zurück; Projekt und Undo unverändert',
          during[0] and during[1] and during[2] and heard > .01 and after == [False, True, True, True, True] and not errors, [during, heard, after, errors])

    # ---------- the sound of it ----------
    js("() => { a.player.stop(); a.screenInput({ type: 'b' }); }")
    boot('?demo&test')
    js("() => { a.player.start({ mode: 'song', row: 0 }); }")
    bars(4.2)
    sound = js("""async () => { a.player.stop(); await new Promise((r) => setTimeout(r, 200));
      const { cut, songOf } = await import('/js/tape/moment.js'), { renderAudio } = await import('/js/audio/render.js'), t = a.recorder.tape, copy = (x) => JSON.parse(JSON.stringify(x)), o = { samples: a.engine.samples, sampleRate: 44100 };
      const p0 = copy(a.project), made = songOf(cut(t, t.bars[0].no, t.bars[0].no + 3)).song, N = Math.round(4 * 16 * 60 / p0.bpm / 4 * 44100);
      for (let i = 2; i < 64; i++) p0.song[i] = p0.song[i].map(() => null); // (its first two rows are four bars)
      const wav = async (p) => (await renderAudio(p, o)).channels[0], A = await wav(p0), A2 = await wav(p0), B = await wav(made), rms = (f, from, to) => { let s = 0; for (let i = from; i < to; i++) s += f(i) ** 2; return Math.sqrt(s / (to - from)); };
      // a tone whose track level goes down and up again inside a step
      const { emptyProject } = await import('/js/state/demo.js'), { migrateProject } = await import('/js/state/migrate.js'), q = migrateProject(emptyProject());
      q.bpm = 60; for (const c of q.fx) for (const s of c.slots) s.on = false;
      const inst = q.instruments[2]; q.phrases[0] = Array.from({ length: 16 }, () => ({ n: null, v: null, i: null, fx: [null, null, null] })); Object.assign(q.phrases[0][0], { n: 60, v: 100, i: 2, len: 256 });
      q.phrases[0][4].locks = [{ key: 'mix.vol', mode: 'HOLD', value: 192, sub: [30, 192, 34, 0, 62, 0, 66, 192] }]; q.phrases[0][12].locks = [{ key: 'mix.vol', mode: 'HOLD', value: 0 }];
      q.chains[0] = Array.from({ length: 16 }, (_, i) => ({ p: i ? null : 0, t: 0 })); q.song[0][0] = 0;
      const C = (await renderAudio(q, { ...o, stem: 0 })).channels[0], at = (s, e) => rms((i) => C[i], Math.round(s * .25 * 44100), Math.round(e * .25 * 44100));
      return { own: rms((i) => A[i] - A2[i], 0, N), diff: rms((i) => A[i] - B[i], 0, N), loud: rms((i) => A[i], 0, N), before: at(4.05, 4.28), hole: at(4.42, 4.6), after: at(4.75, 4.98), end: at(12.3, 15.9) }; }""")
    check('Klang: vier übernommene Takte klingen wie das Original (Unterschied nicht größer als zwischen zwei Wiedergaben), eine Kurve bewegt sich im Schritt, Stumm ist stumm',
          sound['diff'] < sound['own'] * 1.6 + .0015 and sound['loud'] > .03 and sound['before'] > .01 and sound['hole'] < sound['before'] * .02 and sound['after'] > sound['before'] * .6 and sound['end'] < sound['before'] * .02 and not errors,
          [{k: round(v, 5) for k, v in sound.items()}, errors])

    # ---------- a performance ----------
    js("() => { a.player.start({ mode: 'song', row: 0 }); }")
    bars(1)
    js("() => { a.go('perf'); a.pick('RECORD'); a.press(); a.go('song'); }")
    bars(1)
    js("() => { a.project.tracks[2].mute = true; a.engine.updateTracks(); a.changed(); }")
    bars(2)
    js("() => { a.go('perf'); a.pick('RECORD'); }")
    during = screen()
    js("() => a.press()")
    done = screen()
    js("() => { a.player.stop(); a.pick('SAVE'); a.press(); }")
    saved = screen()
    name = js('() => a.project.name')
    js("() => { a.pick('ARRANGE'); a.press(); }")
    page.wait_for_function("(n) => a.project.name !== n", arg=name, timeout=8000)
    song = js("() => ({ screen: u.screen, rows: a.project.song.filter((r) => r.some((c) => c !== null)).length, name: a.project.name, vol: Object.values(a.project.phrases).some((p) => p.some((s) => s.locks?.some((x) => x.key === 'mix.vol' && x.value === 0))), mute: a.project.tracks.some((t) => t.mute) })")
    check('PERFORMANCE: aufnehmen, sichern, ein eigener Song mit dem Mute als Verlauf; das alte Projekt bleibt', 'BAR' in during and 'PERFORMANCE 01' in done and 'SAVED' in saved
          and song['screen'] == 'song' and song['rows'] >= 1 and song['name'] != name and song['vol'] and not song['mute'] and not errors, [song, errors])

    # ---------- every text in its place, on all pages and in all states ----------
    long = js("""async () => { const { SCREENS } = await import('/js/screens/index.js'), { MANUAL } = await import('/js/screens/manual.js'), out = [];
      a.player.start({ mode: 'song', row: 0 }); await new Promise((r) => setTimeout(r, 2600)); a.project.tracks[0].vol = 90; a.changed(); await new Promise((r) => setTimeout(r, 200)); a.go('song'); a.openHistory();
      const cut = (id) => { const g = SCREENS[id].render(a), l = g.lines(); return l; };
      for (const id of ['hist', 'hopt', 'htracks', 'hev', 'takes', 'perf', 'prec']) {
        a.go(id); const c = SCREENS[id].cursor(a), rows = SCREENS[id].rowsOf?.(a);
        if (rows) { if (rows.reduce((n, r) => n + 1 + (r.gap ?? 0), 0) > 17) out.push(id + ' too long');
          rows.forEach((r) => { const w = 28 - (['hist', 'perf'].includes(id) ? 9 : id === 'htracks' ? 14 : 12); if ([...String(r.value ?? '')].length > (r.opens ? Math.min(w, 28 - r.label.length - 3) : w)) out.push(`${id} ${r.label}: ${r.value}`); if ((r.about ?? '').length > (id === 'prec' ? 26 : 43)) out.push(`${id} ${r.label}: ${r.about}`); }); }
        cut(id);
      }
      const src = await (await fetch('/js/screens/history.js')).text() + await (await fetch('/js/tape/events.js')).text();
      for (const m of src.matchAll(/(?:about: |msg\\(|: )'([A-Z][^']{30,})'/g)) if (m[1].length > 43 && !/\\. [A-Z]/.test(m[1])) out.push(m[1]);
      a.player.stop(); return out; }""")
    check('Alle Zeilen, Werte und Hilfstexte passen auf die Seite', not long and not errors, [long, errors])
    ctx.close()

    # ---------- other formats ----------
    shapes = []
    for w, h in [(360, 640), (320, 568), (844, 390), (1180, 820)]:
        ctx = browser.new_context(viewport={'width': w, 'height': h}, is_mobile=w < 1000, has_touch=True)
        page = ctx.new_page()
        page.on('pageerror', lambda e: errors.append(str(e)[:300]))
        js = page.evaluate
        boot('?demo&test')
        js("() => { a.setTrack(3); u.phraseId = 4; a.player.start({ mode: 'phrase', track: 3, phraseId: 4 }); }")
        bars(1.3)
        rec(600)
        page.locator('#screen [data-tap="0"]').tap()  # a finger on SOURCE, and again: another source
        a0 = js('() => JSON.stringify(u.hist.src)')
        page.locator('#screen [data-tap="0"]').tap()
        a1 = js('() => JSON.stringify(u.hist.src)')
        inside = js("() => { const s = document.getElementById('screen').getBoundingClientRect(); return s.left >= -1 && s.right <= innerWidth + 1 && s.top >= -1 && s.bottom <= innerHeight + 1; }")
        shapes.append((w, h, js('() => u.screen') == 'hist' and a0 != a1 and inside))
        ctx.close()
    check('Kleine Telefone, quer und Tablet: REC halten und Antippen gehen überall', all(x[2] for x in shapes) and not errors, [shapes, errors])

    # ---------- after a reload ----------
    ctx = browser.new_context(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True)
    ctx.add_init_script("localStorage.setItem('groovebox.tour', 'done')")
    page = ctx.new_page()
    page.on('pageerror', lambda e: errors.append(str(e)[:300]))
    js = page.evaluate
    boot('')
    js("() => { a.recorder.set('length', 32); a.recorder.set('after', 0); a.player.start({ mode: 'song', row: 0 }); }")
    bars(1)
    js("() => { a.project.tracks[0].vol = 101; a.changed(); }")
    page.wait_for_timeout(100)
    js("() => a.mark()")
    bars(1.2)
    js("() => { a.player.stop(); }")
    page.wait_for_function("() => a.recorder.takes[0]?.id != null", timeout=15000)
    want = js("() => [a.recorder.takes[0].bars, a.recorder.takes[0].song]")
    count = js("async () => { const { versionList } = await import('/js/state/history.js'); return (await versionList()).length; }")
    boot('')
    js("() => { a.go('song'); a.recorder.list(); }")
    page.wait_for_function("() => a.recorder.takes.length === 1", timeout=8000)
    set_ = js("() => [a.recorder.settings.length, a.recorder.settings.after]")
    js("() => { a.go('takes'); }")
    text = screen()
    js("() => a.press()")
    page.wait_for_function("() => u.screen === 'hist'", timeout=8000)
    back = js("() => [u.hist.take.bars, u.hist.take.song, u.hist.src.key]")
    page.wait_for_timeout(200)
    js("() => { a.press; a.go('takes'); a.screenInput({ type: 'edit', dir: 'right' }); }")
    page.keyboard.type('DROP')
    page.keyboard.press('Enter')
    page.wait_for_timeout(200)
    named = js("() => [a.recorder.takes[0].name, u.screen]")
    js("() => { a.screenInput({ type: 'del' }); a.screenInput({ type: 'del' }); }")
    gone = js("async () => { await new Promise((r) => setTimeout(r, 300)); const { takeRows } = await import('/js/state/history.js'); return [a.recorder.takes.length, (await takeRows()).length]; }")
    check('Nach dem Neuladen: Moment, Einstellungen und Name sind da, unter VERSIONS steht er nicht, Löschen löscht', back[:2] == want and back[2] == 'mix.vol' and set_ == [32, 0] and '01 MOMENT' in text and named == ['DROP', 'takes'] and gone == [0, 0] and not errors,
          [want, back, set_, named, gone, count, errors])
    ctx.close()
    return res
