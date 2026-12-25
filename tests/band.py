#!/usr/bin/env python3
"""The band in the real app: the whole way with keys alone, touch, gamepad, landscape, a take with undo and
redo, saving, pages that change nothing, the screen after a tab change. Also part of tests/run.py.

    CHROME=/path/to/chrome python3 tests/band.py
"""
import io
import sys

from playwright.sync_api import sync_playwright

VIEWS = ['turing', 'rhythm', 'rsteps', 'plr', 'plrknobs', 'plrprof', 'plrkit', 'band', 'blinks', 'bchords', 'bform', 'bcond', 'bstory', 'btake', 'jam', 'bcast']
PAD = """
  window.pad = { connected: false, index: 0, id: 'Nintendo Switch Pro Controller', buttons: [], axes: [0, 0, 0, 0], mapping: 'standard' };
  Object.defineProperty(navigator, 'getGamepads', { value: () => [pad.connected ? structuredClone(pad) : null] });
  window.connectPad = (on) => { pad.connected = on; dispatchEvent(Object.assign(new Event(on ? 'gamepadconnected' : 'gamepaddisconnected'), { gamepad: pad })); };
  window.padFrame = async (keys) => { pad.buttons = Array.from({ length: 17 }, (_, i) => ({ pressed: keys.includes(i) })); await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); };
"""


def band_checks(browser, base, add=None):
    from run import add as run_add
    add = add or run_add
    res = []
    check = lambda name, ok, detail='': add(res, 'Band', name, bool(ok), str(detail))
    ctx = browser.new_context(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True, device_scale_factor=2)
    page = ctx.new_page()
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
    page.add_init_script(PAD)
    page.goto(f'{base}/index.html?demo&test#phrase')
    page.wait_for_selector("html[data-ready='true']", timeout=15000)
    js, wait = page.evaluate, page.wait_for_timeout
    js("() => { window.a = groovebox; window.u = a.ui; window.cp = (x) => JSON.parse(JSON.stringify(x)); }")
    text = lambda: page.inner_text('#screen')
    screen = lambda: js('() => u.screen')

    def key(code, n=1):
        for _ in range(n):
            page.keyboard.press(code)
            wait(40)

    def held(mod, code, n=1):
        page.keyboard.down(mod)
        for _ in range(n):
            page.keyboard.press(code)
            wait(30)
        page.keyboard.up(mod)
        wait(30)

    def row(label):
        """Move the cursor with the arrow keys to a row of a settings page."""
        page.wait_for_function("(l) => [...document.querySelectorAll('[data-tap]')].some((z) => z.getAttribute('aria-label') === l)", arg=label, timeout=3000)
        want = js("(l) => Number([...document.querySelectorAll('[data-tap]')].find((z) => z.getAttribute('aria-label') === l).dataset.tap)", label)
        for _ in range(24):
            if js("(id) => u.band?.[id]?.row ?? 0", screen()) == want:
                return True
            page.keyboard.press('ArrowDown')
            wait(30)
        return False

    EDIT, OPT, SHIFT = 'KeyX', 'KeyZ', 'ShiftLeft'

    # 1. with keys alone: PHRASE, then SHIFT+down to TURING, left to RHYTHM, back and down to BAND (OPTION leaves none of them), a set into the song
    js("""() => { a.player.stop(); const p = a.project; delete p.band; delete p.machines; a.setTrack(1); a.go('phrase'); a.dirty(); }""")
    held(SHIFT, 'ArrowDown')
    one = screen()
    key(OPT)
    one += screen()
    held(SHIFT, 'ArrowLeft')
    two = screen()
    key(OPT)
    two += screen()
    before = js("() => JSON.stringify(a.project.phrases)")
    held(SHIFT, 'ArrowRight')
    held(SHIFT, 'ArrowDown')
    three = screen()
    # a song without a band says the same thing in every row
    page.wait_for_function("() => document.querySelector('#screen').innerText.includes('LISTENING')", timeout=3000)
    bare = [' '.join(l.split()) for l in text().split('\n')]
    said = {k: next((l for l in bare if l.startswith(k)), '') for k in ['LISTENING', 'STORY', 'CAST']}
    check('BAND ohne Band: LISTENING DEEP, und STORY sagt NO PLAYERS wie CAST statt ONLY WITH DEEP',
          'DEEP' in said['LISTENING'] and 'NO PLAYERS' in said['STORY'] and 'NO PLAYERS' in said['CAST'] and js("() => a.project.band === undefined || a.project.band === null"), said)
    ok = row('BAND SET')
    held(EDIT, 'ArrowRight')
    style = js("() => u.band.band?.style ?? null")
    key(EDIT)
    wait(150)
    set_up = js("() => ({ players: Object.values(a.project.band?.players ?? {}).map((x) => x.role).sort().join(' '), style: a.project.band?.style, on: a.project.band?.on, links: a.project.band?.links.length ?? 0 })")
    kept = js("(b) => { const was = JSON.parse(b), now = a.project.phrases; return Object.keys(was).every((k) => JSON.stringify(was[k]) === JSON.stringify(now[k])); }", before)
    key(OPT)
    three += screen()
    held(SHIFT, 'ArrowUp')
    back = screen()
    held(SHIFT, 'ArrowUp')
    top = screen()
    check('Nur mit Tasten: PHRASE, SHIFT+↓ zu TURING, SHIFT+← zu RHYTHM, zurück und SHIFT+↓ zu BAND, OPTION verlässt keine davon, Band-Set in den Song, geschriebene Phrasen bleiben, SHIFT+↑ zurück',
          [one, two, three, back, top] == ['turing' * 2, 'rhythm' * 2, 'band' * 2, 'turing', 'phrase'] and ok and style == 'FUNK' and set_up['on'] and set_up['links'] >= 5 and 'DRUMS' in set_up['players'] and kept,
          f'{one} {two} {three} {back} {top}, {style}, {set_up}, Phrasen gleich {kept}')
    # RHYTHM with SOURCE PHRASE offers the other sources: EDIT puts one to work, the cursor is on its first setting
    js("() => { a.project.machines = {}; a.setTrack(1); a.go('rhythm'); a.dirty(); }")
    used = []
    for name in ['EUCLID', 'CUSTOM', 'LANES']:
        js("() => { a.project.machines = {}; u.band.rhythm.row = 0; a.dirty(); }")
        wait(60)
        row(name)
        key(EDIT)
        used.append(js("() => { const m = Object.values(a.project.machines)[0]; return `${m?.src} ${m?.mode} ${u.band.rhythm.row}`; }"))
    check('RHYTHM: EUCLID, CUSTOM und LANES stehen als Zeilen da, EDIT setzt sie ein und schaltet die Maschine an', used == ['EUCLID 1 1', 'CUSTOM 1 1', 'LANES 1 1'], used)
    js("() => { delete a.project.machines; }")
    # EDIT with an arrow only changes a value: it neither locks the knob nor puts a band in first
    alone = js("""async () => { const { editMachine } = await import('./js/screens/turing.js'); a.go('turing'); u.turing = { row: 0 }; const tm = editMachine(a); tm.knob = 40; tm.rnd = 60; tm.dbl = 0; window.TMX = tm; a.dirty(); return tm.knob; }""")
    held(EDIT, 'ArrowRight')
    turned = js("() => TMX.knob")
    key(EDIT)
    locked = js("() => TMX.knob")
    check('EDIT mit Pfeil dreht nur, EDIT allein schließt den Knopf (beim Loslassen)', turned == 45 and locked == 100, f'{alone} → {turned} → {locked}')
    js("() => { delete a.project.machines; }")

    # 2. a new song with a band: twice EDIT, then PLAY
    js("() => { a.go('band'); u.band.band = { row: 0, style: 'FUNK' }; a.dirty(); }")
    row('NEW SONG')
    key(EDIT, 2)
    page.wait_for_function("() => a.project.band && a.project.name !== undefined && Object.keys(a.project.band.players).length >= 5", timeout=8000)
    js("() => { a.go('song'); u.song.row = 0; a.dirty(); }")
    key('Space')
    page.wait_for_function("() => a.player.playing && a.player.band.windows.filter((w) => w.full).length >= 2", timeout=20000)
    js("() => { a.setTrack(1); u.phraseId = a.player.phraseAt(1)?.p ?? u.phraseId; a.go('phrase'); a.dirty(); }")
    wait(400)
    marks = text().count('○')
    data = js("() => a.project.phrases[u.phraseId].some((s) => s.n !== null)")
    # STORY: what the band has in mind while it plays, and LISTENING in three stages next to it
    js("() => { a.go('band'); a.project.bpm = 280; a.dirty(); }")
    row('STORY')
    key(EDIT)
    page.wait_for_function("() => a.player.band.bar >= 6 && a.player.band.said.length >= 4", timeout=20000)
    wait(120)
    seen = text()
    mind = js("() => { const b = a.player.band; return { bar: b.story.at * 4 + b.story.inSect + 1, letters: ['A2', 'B', 'A3'], said: b.said.map((x) => x.text), long: b.said.filter((x) => x.text.length > 20 || x.role.length > 7).length }; }")
    stages = []
    for _ in range(3):
        held(EDIT, 'ArrowRight')
        stages.append(js("() => a.project.band.play"))
    where = screen()
    key(OPT)
    check('STORY zeigt Abschnitte, Führung, Motiv und was die Musiker gerade tun; LISTENING hat dort drei Stufen, OPTION geht zurück zu BAND',
          where == 'bstory' and screen() == 'band' and all(x in seen for x in ['ROUND', 'IDEA', '●', 'WAITS', 'LEAD', *mind['letters']]) and any(t in seen for t in mind['said']) and not mind['long'] and stages == [0, 1, 2], f'{mind}, {stages}, {seen[:400]!r}')
    key('Space')
    wait(100)
    check('Neuer Song mit Band spielt; ergänzte Noten stehen in PHRASE nur als Vorschau mit ○, die Phrase bleibt leer', marks >= 2 and not data, f'{marks} Vorschau-Noten, geschrieben: {data}')

    # 3. looking at pages changes nothing: no song data, no dice, no kept bars, no place in the machines
    state = "() => JSON.stringify([a.project, a.player.band.windows.map((w) => w.bar), [...a.player.band.states.keys()], a.player.tmRun ? [...a.player.tmRun.entries?.() ?? Object.entries(a.player.tmRun)].map(([k, v]) => [k, v?.pos ?? v?.reg ?? null]) : null, a.player.stepIndex])"
    # empty steps of a page a view opens for the first time are the app's, not the band's: go round once first
    around = "(views) => { for (const tr of [0, 1, 4]) { a.setTrack(tr); for (const v of views) { a.go(v); a.render?.(); a.dirty(); } } a.setTrack(1); a.go('phrase'); a.dirty(); }"
    js(around, VIEWS)
    wait(100)
    was = js(state)
    shot = lambda: page.locator('.window').screenshot()
    js("() => { u.msg = null; u.phrase.row = 0; a.dirty(); }")
    wait(2500)  # the levels on the right come to rest
    html1, pic1 = js("() => document.querySelector('#screen').innerHTML"), shot()
    empty = []
    for tr in [0, 1, 4]:
        for v in VIEWS:
            js("([v, tr]) => { a.setTrack(tr); a.go(v); a.dirty(); }", [v, tr])
            wait(35)
            for k in ['ArrowDown', 'ArrowDown', 'ArrowUp']:
                page.keyboard.press(k)
            if len(text().strip()) < 60:
                empty.append(v)
    js("() => { a.setTrack(1); a.go('phrase'); u.phrase.row = 0; u.msg = null; a.dirty(); }")
    wait(400)
    html2, pic2 = js("() => document.querySelector('#screen').innerHTML"), shot()
    same = js(state) == was
    from PIL import Image, ImageChops
    diff = ImageChops.difference(Image.open(io.BytesIO(pic1)).convert('RGB'), Image.open(io.BytesIO(pic2)).convert('RGB')).getbbox()
    check(f'Ansehen verändert nichts: {len(VIEWS)} Seiten auf 3 Tracks, Song, Bänder und Würfel gleich, PHRASE danach ohne übrig gebliebene Linien',
          same and not empty and html1 == html2 and diff is None, f'gleich {same}, leer {empty}, Text gleich {html1 == html2}, Bild {"gleich" if diff is None else diff}')

    # 4. TAKE ALL with keys, one undo, one redo, stored and read again
    p0 = js("() => JSON.stringify(a.project)")
    n0 = js("() => Object.keys(a.project.phrases).length")
    js("() => { a.go('btake'); u.band.btake = { row: 0 }; a.dirty(); }")
    row('TAKE ALL')
    key(EDIT)
    wait(150)
    after = js("""() => { const p = a.project; return { json: JSON.stringify(p), n: Object.keys(p.phrases).length, fixed: Object.keys(p.band.fixed).length, msg: u.msg?.text ?? u.msg ?? '',
      gen: Object.values(p.phrases).some((x) => x.some((s) => s.gen)) }; }""")
    old = js("(b) => { const w = JSON.parse(b).phrases; return Object.keys(w).every((k) => JSON.stringify(w[k]) === JSON.stringify(a.project.phrases[k])); }", p0)
    page.keyboard.press('Control+z')
    wait(150)
    undone = js("() => JSON.stringify(a.project)") == p0
    page.keyboard.press('Control+y')
    wait(150)
    redone = js("() => JSON.stringify(a.project)") == after['json']
    stored = js("""async () => { const { migrateProject } = await import('./js/state/migrate.js'); const now = JSON.stringify(a.project); return JSON.stringify(migrateProject(JSON.parse(now))) === now; }""")
    check('TAKE ALL mit Tasten: neue Phrasen, alte unverändert, ein Undo nimmt alles zurück, Redo bringt es genau wieder, Laden ändert nichts',
          after['n'] > n0 and after['fixed'] >= 4 and old and not after['gen'] and undone and redone and stored, f"{n0} → {after['n']} Phrasen, {after['fixed']} festgehalten, alt gleich {old}, Undo {undone}, Redo {redone}, gespeichert {stored}")

    # 5. listening to the kept bars does not move the song
    js("() => { a.go('btake'); u.band.btake = { row: 2 }; a.dirty(); }")
    at = js("() => [a.player.stepIndex, a.project.seed, JSON.stringify(a.project)]")
    key(EDIT)
    wait(500)
    sounding = js("() => a.engine.activeVoices?.() ?? null")
    heard = js("() => [a.player.stepIndex, a.project.seed, JSON.stringify(a.project)]") == at and not js("() => a.player.playing")
    check('LISTEN spielt die gemerkten Takte, Song und Stand bleiben stehen', heard, f'Stimmen {sounding}')
    wait(3000)

    # 6. touch: B on the map opens BAND, a tap on PLAYER opens it
    js("() => { a.go('phrase'); a.dirty(); }")
    wait(120)
    b = page.locator('#screen [aria-label="Go to BAND"]').bounding_box()
    page.touchscreen.tap(b['x'] + b['width'] / 2, b['y'] + b['height'] / 2)
    wait(150)
    by_map = screen()
    wait(120)
    labels = js("() => [...document.querySelectorAll('[data-tap]')].map((z) => z.getAttribute('aria-label') ?? z.title ?? '')")
    def tap(label):
        i = js("(l) => [...document.querySelectorAll('[data-tap]')].findIndex((z) => (z.getAttribute('aria-label') ?? z.title ?? '') === l)", label)
        b = page.locator('[data-tap]').nth(i).bounding_box()
        page.touchscreen.tap(b['x'] + b['width'] * .3, b['y'] + b['height'] / 2)
        wait(150)
    tap('PLAYER')
    opened = screen()
    check('Touch: B auf der Karte öffnet BAND, dort PLAYER mit dem Finger', by_map == 'band' and opened == 'plr', f'{by_map} {opened}, Zeilen {labels}')

    # 7. a gamepad alone, taken away and connected again
    js("() => { a.setTrack(1); a.go('turing'); u.turing = { row: 0 }; connectPad(true); }")
    def pad(*keys):
        js("(k) => padFrame(k)", list(keys)); js("() => padFrame([])"); wait(40)
    js("() => padFrame([])")
    pad(0, 14)  # B with left: SHIFT + left
    g1 = screen()
    js("() => connectPad(false)"); wait(80)
    js("() => connectPad(true)"); js("() => padFrame([])"); wait(80)
    pad(0, 15)
    pad(0, 13)
    for _ in range(20):
        if js("() => document.querySelector(`[data-tap='${u.band.band.row}']`)?.getAttribute('aria-label') === 'TAKE'"):
            break
        pad(13)
    pad(2)  # Y: EDIT
    g2 = screen()
    pad(3)
    g3 = screen()
    keys_left = js("() => a.heldKeys?.().length ?? 0")
    check('Gamepad allein: TURING, SHIFT+← zu RHYTHM, zurück und SHIFT+↓ zu BAND, TAKE, OPTION zurück; nach Trennen und Wiederverbinden geht es weiter, keine Taste hängt', [g1, g2, g3] == ['rhythm', 'btake', 'band'] and not keys_left, f'{g1} {g2} {g3}, gehalten {keys_left}')
    js("() => connectPad(false)")

    # 7b. a band put in while a rhythm of its own already plays, in the middle of a bar: it joins, nothing trips
    n_err = len(errors)
    joined = js("""async () => { const keep = JSON.stringify(a.project), wait = (ms) => new Promise((r) => setTimeout(r, ms)), p = a.project; delete p.band; delete p.machines;
      const tr = p.song[0].findIndex((c) => c !== null); a.setTrack(tr); u.song.row = 0; a.go('song');
      const { editMachine } = await import('./js/screens/turing.js'), { planBand, applyBand } = await import('./js/ensemble/setup.js'), m = editMachine(a); Object.assign(m, { mode: 1, src: 'EUCLID', hits: 5, cycle: 16 });
      a.player.start({ mode: 'song', row: 0 }); for (let i = 0; i < 60 && a.player.stepIndex % 16 !== 6; i++) await wait(30);
      const at = a.player.stepIndex, plan = planBand(p, 'FUNK', 0); if (!plan.error) applyBand(p, plan); a.engine.reload?.(); await wait(1500); const out = { at: at % 16, on: p.band?.on, here: !!a.player.band.here, moved: a.player.stepIndex - at };
      a.player.stop(); for (const k of Object.keys(p)) delete p[k]; Object.assign(p, JSON.parse(keep)); a.engine.reload?.(); a.setTrack(1); a.go('phrase'); a.dirty(); return out; }""")
    wait(200)
    check('Band einsetzen, während ein Rhythmus schon läuft: sie steigt mitten im Takt ein, ohne Fehler', joined['at'] and joined['on'] and joined['here'] and joined['moved'] > 6 and len(errors) == n_err, f'{joined} {errors[n_err:][:2]}')

    # 7c. JAM: a finger on a slider, a key on it, BREAK while it plays, a row with sliders of its own, undo
    js("() => { u.song.row = 0; a.go('band'); u.band.jam = undefined; delete a.project.band.jam; a.dirty(); }")
    held('ShiftLeft', 'ArrowLeft')
    j1, before = screen(), js("() => a.project.band.jam === undefined")
    z = page.locator('#screen [aria-label^="SPACE"]').bounding_box()
    page.touchscreen.tap(z['x'] + z['width'] * .8, z['y'] + z['height'] * .7); wait(120)
    by_finger = js("() => a.project.band.jam?.space")
    held('KeyX', 'ArrowUp'); held('KeyX', 'ArrowLeft')
    by_key = js("() => a.project.band.jam.space")
    js("() => a.undo({ quiet: true })"); undone = js("() => a.project.band.jam?.space")
    key('Space')
    js("async () => { for (let i = 0; i < 100 && a.player.stepIndex < 20; i++) await new Promise((r) => setTimeout(r, 30)); }")
    page.locator('#screen [aria-label="Break"]').tap()
    halted = js("async () => { for (let i = 0; i < 40 && !(a.player.band.halt?.from >= 0 && a.player.band.halt.from !== null); i++) await new Promise((r) => setTimeout(r, 25)); return { ...a.player.band.halt, cue: a.player.band.cue.brk }; }")
    back = js("async () => { for (let i = 0; i < 300 && a.player.band.halt; i++) await new Promise((r) => setTimeout(r, 25)); return [a.player.band.halt, a.player.stepIndex % 16]; }")
    key('Space')
    page.locator('#screen [aria-label^="SONG ROW"]').tap(); page.locator('#screen [aria-label^="SONG ROW"]').tap(); wait(120)
    js("() => { u.band.jam.i = 0; }"); held('KeyX', 'ArrowUp')
    rows = js("() => [a.project.band.jam.energy, a.project.band.jam.rows[0]?.energy]")
    check('JAM: Finger und Tasten bewegen die Regler, BREAK hält alle an und bringt sie auf die Eins zurück, eine Songzeile hat eigene Regler', j1 == 'jam' and before and 70 < by_finger < 95 and by_key == by_finger + 9 and undone in (None, by_finger, by_finger + 10)
          and halted.get('until', 0) % 16 == 0 and halted['cue'] < 16 and back[0] is None and back[1] < 4 and rows == [50, 60], f'{j1} {before} {by_finger} {by_key} {undone} {halted} {back} {rows}')
    js("() => { delete a.project.band.jam; a.go('song'); a.dirty(); }")

    # 8. another tab in front and back: the screen is there, the band goes on or can be started
    js("() => { a.go('song'); u.song.row = 0; a.dirty(); }")
    key('Space')
    wait(600)
    other = ctx.new_page()
    other.goto('about:blank')
    other.bring_to_front()
    js("() => { Object.defineProperty(document, 'hidden', { value: true, configurable: true }); Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true }); document.dispatchEvent(new Event('visibilitychange')); }")
    other.wait_for_timeout(700)
    other.close()
    page.bring_to_front()
    js("() => { delete document.hidden; delete document.visibilityState; document.dispatchEvent(new Event('visibilitychange')); a.dirty(); }")
    wait(400)
    img = Image.open(io.BytesIO(shot())).convert('L')
    lo, hi = img.getextrema()
    filled = len(text().strip()) > 200 and hi - lo > 60
    if not js("() => a.player.playing"):
        key('Space'); wait(300)
    s1 = js("() => a.player.stepIndex"); wait(700); s2 = js("() => a.player.stepIndex")
    key('Space')
    check('Nach einem Tabwechsel ist die Anzeige da und die Band spielt weiter', filled and s2 > s1, f'Text {len(text().strip())} Zeichen, Helligkeit {lo} bis {hi}, Step {s1} → {s2}')
    js("() => a.player.stop()")

    # 9. landscape
    page.set_viewport_size({'width': 844, 'height': 390})
    wait(400)
    cut = []
    for v in VIEWS:
        js("(v) => { a.setTrack(v === 'plrkit' ? 0 : 1); a.go(v); a.dirty(); }", v)
        wait(40)
        r = js("() => { const w = document.querySelector('.window').getBoundingClientRect(), s = document.querySelector('#screen').getBoundingClientRect(); return [s.left >= w.left - 2, s.right <= w.right + 2, s.bottom <= innerHeight + 2, w.width > 100]; }")
        if not all(r) or len(text().strip()) < 60:
            cut.append(f'{v} {r}')
    check('Querformat auf dem Telefon: alle Seiten der Band ganz im Bild', not cut, ', '.join(cut) or f'{len(VIEWS)} Seiten')
    page.set_viewport_size({'width': 390, 'height': 844})

    # 10. help and menu of every page
    js("async () => { window.M = await import('./js/screens/menu.js'); window.X = await import('./js/screens/index.js'); }")
    helps = js("""(views) => views.filter((v) => { const h = X.SCREENS[v]?.help; return !(h?.about && h.keys?.length); })""", VIEWS)
    check('Jede Seite der Band hat eine Hilfe', not helps, helps)

    check('Keine Fehler in der Konsole', not errors, '; '.join(errors[:3]))
    ctx.close()
    return res


if __name__ == '__main__':
    from run import CHROME, serve
    httpd, url = serve()
    with sync_playwright() as pw:
        b = pw.chromium.launch(executable_path=CHROME, args=['--autoplay-policy=no-user-gesture-required'])
        out = band_checks(b, url)
        b.close()
    httpd.shutdown()
    for r in out:
        print(f"{'OK    ' if r['status'] == 'ok' else 'FEHLER'} {r['name']}: {r['detail'][:600]}")
    sys.exit(1 if any(r['status'] == 'fail' for r in out) else 0)
