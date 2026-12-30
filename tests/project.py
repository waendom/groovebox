#!/usr/bin/env python3
"""PROJECT and the pages behind it: everything in view without scrolling, doors and the way back, what the rows say, how
the saving is doing, the display as a setting of the device. Part of tests/check.py (project)."""
import re


def project_checks(browser, base, add=None):
    from run import add as run_add
    add = add or run_add
    res = []
    check = lambda name, ok, detail='': add(res, 'PROJECT', name, bool(ok), str(detail))
    ctx = browser.new_context(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True)
    page = ctx.new_page()
    errors = []
    page.on('pageerror', lambda e: errors.append((e.stack or str(e))[:300]))
    js = page.evaluate

    def boot(url=''):
        page.goto(f'{base}/index.html{url}')
        page.wait_for_selector("html[data-ready='true'][data-storage='ready']", timeout=20000)
        js("() => { window.a = groovebox; window.u = a.ui; }")

    def screen():
        js("() => new Promise((r) => { a.dirty(); requestAnimationFrame(() => requestAnimationFrame(r)); })")
        return page.inner_text('#screen')

    def key(code, mod=None):
        if mod:
            page.keyboard.down(mod)
        page.keyboard.press(code)
        if mod:
            page.keyboard.up(mod)
        screen()

    boot('?demo')
    js("() => { a.go('project'); u.msg = null; }")
    text = screen()
    labels = ['NAME', 'TEMPO', 'KEY', 'SWING', 'TRACKS', 'RECORDING', 'LAUNCH', 'NEW', 'LOAD', 'SAVE', 'VERSIONS', 'TRANSFER', 'SYSTEM', 'LEARN']
    seen = [x for x in labels if re.search(rf'^\s*{x}\b', text, re.M)]
    js("() => { u.project.row = 0; }")
    key('ArrowUp')
    last = js('() => u.project.row')
    first = 'NAME' in screen()
    long = js("""async () => { const { SCREENS } = await import('/js/screens/index.js'), { saveStatus } = await import('/js/screens/projectpages.js'), out = [];
      for (const id of ['project', 'prec', 'transfer', 'system', 'learn', 'demos']) { a.go(id); for (let i = 0; i < 14; i++) { SCREENS[id].cursor(a).row = i; a.ui.msg = null; SCREENS[id].render(a); const [t] = saveStatus(a); if (t.length > 16) out.push(t); } }
      const src = await (await fetch('/js/screens/projectpages.js')).text() + await (await fetch('/js/screens/project.js')).text();
      for (const m of src.matchAll(/about: '([^']+)'/g)) if (m[1].length > 26 && !/[.]/.test(m[1])) out.push(m[1]); return out; }""")
    check('Alle 14 Zeilen stehen ohne Scrollen auf der Seite, die Hilfstexte lassen Platz für den Speicherstatus', seen == labels and last == 13 and first and not long and not errors, f'{len(seen)} von 14, {long} {errors[:1]}')

    # doors: EDIT opens, the title says where, the map stays, OPT goes back to the same row, SHIFT+down is SONG
    ways = []
    for label, to, path in [('RECORDING', 'prec', 'PROJECT/RECORDING'), ('LOAD', 'projects', 'PROJECT/LOAD'), ('TRANSFER', 'transfer', 'PROJECT/TRANSFER'), ('SYSTEM', 'system', 'PROJECT/SYSTEM'), ('LEARN', 'learn', 'PROJECT/LEARN'), ('VERSIONS', 'project', 'PROJECT/VERSIONS')]:
        js("(x) => { a.go('project'); a.pick(x); }", label)
        row = js('() => u.project.row')
        key('KeyX')
        ok = js('() => u.screen') == to and path in screen()
        page.keyboard.press('KeyZ')
        page.wait_for_timeout(120)
        back = js('() => [u.screen, u.project.row, !!u.versions]') == ['project', row, False]
        ways.append((label, ok, back))
    js("() => { a.go('learn'); a.pick('DEMOS'); }")
    key('KeyX')
    deep = 'PROJECT/LEARN/DEMOS' in screen()
    key('ArrowDown', 'ShiftLeft')
    song = js('() => u.screen') == 'song'
    js("() => { a.go('project'); a.pick('SYSTEM'); }")
    screen()
    page.locator('#screen [aria-label="SYSTEM"]').tap()
    touch = js('() => u.screen')
    page.locator('#screen [data-back]').tap()
    touched = js('() => u.screen')
    check('EDIT oder ein Tipp öffnet eine Unterseite, der Titel zeigt den Pfad, OPT geht zur selben Zeile zurück, SHIFT+↓ zu SONG',
          all(x and y for _, x, y in ways) and deep and song and touch == 'system' and touched == 'project' and not errors, f'{ways} {deep} {song} {touch} {touched} {errors[:1]}')

    # what the rows say
    # the sound buffer: a song that drops out gets a longer one from its next PLAY on, only this song; SHORT and LONG by hand
    grows = js("""async () => { const e = a.engine, wait = (f) => new Promise((ok, no) => { const t0 = performance.now(), look = () => (f() ? ok() : performance.now() - t0 > 9000 ? no(Error('kein größerer Puffer')) : setTimeout(look, 60)); look(); });
      const name = a.project.name, was = e.dropouts, out = []; e.unlock(); await e.ctx.resume(); a.player.start({ mode: 'song', row: 0 }); const ctx = e.ctx; let n = 0; e.dropouts = () => (n += 2);
      out.push(e.buffer); await wait(() => a.buffer.level(name) === 1); out.push(/NEXT PLAY/.test(a.ui.msg?.text), e.buffer, e.ctx === ctx, a.player.playing); delete e.dropouts; a.player.stop();
      const small = a.bufferMs(); a.player.start({ mode: 'song', row: 0 }); await wait(() => e.running && a.player.stepIndex > 2 && e.hits.some((h) => h.level > 0)); out.push(e.buffer, e.ctx !== ctx, a.bufferMs() > small); a.player.stop();
      a.go('system'); a.pick('BUFFER'); a.screenInput({ type: 'edit', dir: 'right' }); a.player.start({ mode: 'song', row: 0 }); out.push(e.buffer); a.player.stop(); a.screenInput({ type: 'edit', dir: 'left' }); a.project.name = 'ANOTHER'; out.push(e.wantBuffer()); a.project.name = name; a.buffer.grown = {}; return out; }""")
    check('Ein Song mit Aussetzern bekommt ab dem nächsten PLAY einen längeren Puffer, nur er; SHORT von Hand', grows == [0, True, 0, True, True, 1, True, True, 0, 0], grows)
    # the sound itself: what must never leave a song playing in silence (js/audio/soundwatch.js)
    healed = js("""async () => { const e = a.engine, out = {}, wait = (f, why) => new Promise((ok, no) => { const t0 = performance.now(), look = () => (f() ? ok() : performance.now() - t0 > 9000 ? no(Error(why)) : setTimeout(look, 40)); look(); });
      const f = new Float32Array(2048), heard = async (why) => { const an = e.ctx.createAnalyser(); an.fftSize = 2048; e.outGate.connect(an); await wait(() => { an.getFloatTimeDomainData(f); return f.some((v) => Math.abs(v) > 1e-3); }, why); return true; };
      const play = () => { e.unlock(); return a.player.start({ mode: 'song', row: 0 }); };
      a.player.stop(); e.sleep(); play(); out.asleep = await heard('stumm nach PLAY im Einschlafen') && e.ctx.currentTime < 8 && e.outGate.gain.value === 1;
      const bad = e.ctx, s = bad.createConstantSource(), w = bad.createWaveShaper(); w.curve = new Float32Array([NaN, NaN, NaN]); s.connect(w).connect(e.masterIn); s.start();
      await wait(() => e.ctx && e.ctx !== bad, 'kaputte Werte bleiben'); out.numbers = await heard('stumm nach kaputten Werten') && a.player.playing && /STARTED AGAIN/.test(a.ui.msg?.text);
      const slow = e.ctx, at = slow.currentTime, real = Object.getOwnPropertyDescriptor(BaseAudioContext.prototype, 'currentTime').get; Object.defineProperty(slow, 'currentTime', { configurable: true, get() { return at + (real.call(slow) - at) / 2; } });
      await wait(() => e.ctx && e.ctx !== slow, 'halbe Uhr bleibt'); out.clock = await heard('stumm nach halber Uhr') && a.player.playing;
      const late = e.ctx, from = late.currentTime; let n = 0; e.dropouts = () => (n += 10); Object.defineProperty(late, 'currentTime', { configurable: true, get() { return from + (real.call(late) - from) / 2; } });
      await wait(() => /TOO MUCH FOR THIS DEVICE/.test(a.ui.msg?.text), 'zu viel Arbeit bleibt unbemerkt'); out.busy = e.ctx === late && a.player.playing; delete e.dropouts; delete late.currentTime;
      const last = e.ctx; last.dispatchEvent(new Event('error')); out.enough = e.ctx === last && /RESTART ENGINE/.test(a.ui.msg?.text);
      a.player.stop(); e.usedAt = performance.now() - 6 * 60000; await wait(() => !e.ctx, 'Gerät nicht zurückgegeben'); e.unlock(); out.rest = !!e.ctx; return out; }""")
    check('Der Ton kommt wieder: PLAY im Einschlafen, kaputte Werte, eine Uhr mit halbem Tempo; höchstens zweimal in der Minute, und nie, weil das Gerät nur zu viel zu tun hat; nach fünf Minuten Ruhe gibt er das Gerät zurück',
          healed == {'asleep': True, 'numbers': True, 'clock': True, 'busy': True, 'enough': True, 'rest': True}, healed)
    js("async () => { a.project.name = 'SUMME'; a.go('prec'); a.pick('QUANTIZE'); }")
    for _ in range(10):
        key('ArrowDown', 'KeyX')
    js("() => { a.go('system'); a.pick('DISPLAY'); }")
    key('ArrowRight', 'KeyX')
    js("async () => { await a.saveCurrent(); a.go('project'); u.msg = null; }")
    page.wait_for_function("() => { a.dirty(); return /VERSIONS\\s*▸\\s*1 SAVED/.test(document.querySelector('#screen').innerText); }", timeout=8000)
    said = screen()
    want = [r'RECORDING\s*▸\s*FREE TIMING', r'LOAD\s*▸\s*1 PROJECT\b', r'SYSTEM\s*▸\s*VFD', r'TRANSFER\s*▸\s*IMPORT / EXPORT', r'LEARN\s*▸\s*TOUR / DEMOS']
    miss = [w for w in want if not re.search(w, said)]
    check('Die Hauptseite fasst die Unterseiten zusammen: FREE TIMING, 1 PROJECT, 1 SAVED, VFD', not miss and not errors, f'{miss} {errors[:1]}')

    # the display stays when another song is opened, after a reload, and does not travel with the song
    js("async () => { await a.loadProject('new'); }")
    stays = js("() => [document.documentElement.dataset.skin, 'skin' in a.project]")
    page.wait_for_timeout(1900)
    boot()
    again = js('() => document.documentElement.dataset.skin')
    js("""() => { const s = JSON.parse(localStorage.getItem('groovebox.autosave.v1')); s.data.skin = 'crt'; localStorage.removeItem('groovebox.skin'); window.OLD = JSON.stringify(s); }""")
    old = js('() => OLD')
    page.goto(f'{base}/README.md')
    js("(t) => localStorage.setItem('groovebox.autosave.v1', t)", old)
    boot()
    taken = js("() => [document.documentElement.dataset.skin, localStorage.getItem('groovebox.skin')]")
    check('DISPLAY gehört zum Gerät: bleibt bei anderem Song und nach Neuladen, der alte Wert aus dem Song wird übernommen', stays == ['vfd', False] and again == 'vfd' and taken == ['crt', 'crt'], f'{stays} {again} {taken}')

    # the status in the info line: time of the autosave, changes that wait, trouble; moving about is no change
    js("async () => { const { storage } = await import('/js/state/storage.js'); storage.info.persisted = true; a.go('project'); u.msg = null; a.pick('KEY'); }")
    restored = screen()
    key('ArrowDown')
    moved = screen()
    key('ArrowUp')
    key('ArrowRight', 'KeyX')
    waiting = screen()
    page.wait_for_timeout(1900)
    done = page.inner_text('#screen')
    js("async () => { const { storage } = await import('/js/state/storage.js'); storage.info.persisted = false; }")
    risk = screen()
    js("() => { window.S = Storage.prototype.setItem; Storage.prototype.setItem = function () { throw new DOMException('full', 'QuotaExceededError'); }; a.go('system'); }")
    key('ArrowDown')
    page.wait_for_timeout(1900)
    js('() => { u.msg = null; }')
    failed = screen()
    js("() => { Storage.prototype.setItem = S; }")
    key('ArrowDown')
    page.wait_for_timeout(1900)
    healed = page.inner_text('#screen')
    stamp = r'AUTOSAVED \d\d:\d\d'
    check('Speicherstatus: AUTOSAVED mit Uhrzeit, UNSAVED CHANGES nur nach einer Änderung, STORAGE AT RISK, SAVE FAILED auch auf Unterseiten',
          re.search(stamp, restored) and re.search(stamp, moved) and 'UNSAVED CHANGES' in waiting and re.search(stamp, done) and 'STORAGE AT RISK' in risk and 'SAVE FAILED' in failed and 'NOT SAVED!' in failed and 'SAVE FAILED' not in healed and not errors,
          f"{bool(re.search(stamp, restored))} {bool(re.search(stamp, moved))} {'UNSAVED' in waiting} {bool(re.search(stamp, done))} {'AT RISK' in risk} {'FAILED' in failed} {'FAILED' not in healed} {errors[:1]}")

    # LEARN: the manual comes back to it, a song needs EDIT twice, RANDOM and a list entry open at once
    js("() => { a.go('learn'); a.pick('MANUAL'); a.project.name = 'MEINS'; }")
    key('KeyX')
    manual = js("() => [u.menu.open, u.menu.level]") == [True, 'manual'] and 'MIXER AND FX' in screen()
    page.keyboard.press('KeyZ')
    page.wait_for_timeout(120)
    home = js("() => [u.menu.open, u.screen]") == [False, 'learn']
    js("() => { a.pick('LONG TIDES'); }")
    key('KeyX')
    once = js('() => a.project.name')
    key('KeyX')
    page.wait_for_function("() => a.project.name === 'LONG TIDES' && u.screen === 'song'", timeout=5000)
    js("() => { a.go('demos'); a.pick('NIGHT BUS'); }")
    key('KeyX')
    page.wait_for_function("() => a.project.name === 'NIGHT BUS'", timeout=5000)
    js("() => { a.go('demos'); a.pick('RANDOM'); a.project.name = 'X'; }")
    key('KeyX')
    page.wait_for_function("() => a.project.name !== 'X' && u.screen === 'song'", timeout=5000)
    check('LEARN: MANUAL und zurück, ein Demo-Song erst beim zweiten EDIT, aus DEMOS sofort, RANDOM', manual and home and once == 'MEINS' and not errors, f'{manual} {home} {once} {errors[:1]}')
    ctx.close()
    return res
