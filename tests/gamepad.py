"""Simulated standard Gamepad API in the real app. CHROME=/path/to/chrome python3 tests/gamepad.py"""
from playwright.sync_api import sync_playwright
from run import CHROME, serve


def run(browser, url):
    page = browser.new_page(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.add_init_script("""
      window.pad = {connected:false, index:1, buttons:[], axes:[], mapping:'standard'};
      window.denied = false;
      Object.defineProperty(navigator,'getGamepads',{value:()=>{
        if (denied) throw new DOMException('blocked','SecurityError');
        return [null, pad.connected ? structuredClone(pad) : null];
      }});
      window.connect = () => {pad.connected=true; dispatchEvent(new Event('gamepadconnected'));};
      window.disconnect = () => {
        pad.connected=false;
        dispatchEvent(Object.assign(new Event('gamepaddisconnected'),{gamepad:pad}));
      };
      window.frame = async ([keys,axes]) => {
        pad.buttons=Array.from({length:17}, (_,i)=>({pressed:keys.includes(i)}));
        pad.axes=axes;
        await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(true))));
      };
    """)
    page.goto(url + '/index.html?demo&test#song')
    page.wait_for_selector("html[data-ready=true]")
    js = page.evaluate
    js("window.a=groovebox;window.u=a.ui;window.held=()=>a.heldKeys().sort().join(',')")
    def state(*keys, axes=None):
        js("args=>frame(args)", [keys, axes or [0, 0, 0, 0]])

    def tap(*keys):
        state(*keys)
        state()

    js("connect()")
    state()
    assert js("!!document.querySelector('.pad-cursor')")
    row = js("u.song.row")
    state(13)
    assert js("u.song.row") == row + 1 and js("held()") == "down"
    assert js("document.querySelector('[data-key=down]').classList.contains('is-down')")
    page.wait_for_timeout(510)
    assert js("u.song.row") > row + 1
    state()
    state(4, 14)
    assert js("u.perf && held()==='left,select'")
    state()
    tap(8, 15)
    assert not js("u.perf")
    state(4, 8)
    state(8)
    assert js("held()") == "select"
    state()
    state(1, 9)
    assert js('a.project.tracks[u.track].solo')
    state()
    tap(1, 9)
    assert not js('a.project.tracks[u.track].solo')
    tap(9)
    page.wait_for_function('groovebox.player.playing', timeout=2500)
    tap(9)
    assert not js("a.player.playing")
    print("D-pad, repeat, SHIFT aliases, performance, solo and transport passed")
    state(10)
    assert js("u.menu.via==='help' && u.menu.open")
    state()
    tap(15)
    tap(12)
    tap(0)
    assert js("u.menu.level==='manpage'")
    pages = js("""async () => {
      const m = await import('./js/screens/menu.js');
      return m.manualPages(u.menu.mcat).map(p=>p.map(l=>l.t));
    }""")
    assert "BLUETOOTH" in pages[0][0] and len(pages)==1, pages
    assert all(len(p)<=16 and all(len(line)<=42 for line in p) for p in pages)
    tap(1)
    tap(1)
    assert not js('u.menu.open')
    tap(11)
    assert js("u.menu.open")
    state(1)
    js("disconnect()")
    assert js("u.menu.open && !held()")
    js("connect()")
    state(1)
    state()
    assert js("u.menu.open")
    tap(11)
    assert not js("u.menu.open")
    print("Help, manual, EDIT, OPTION, menu and reconnect without a stray tap passed")

    js("u.song.row=32;u.last.chain=0;window.cell=()=>a.project.song[u.song.row][u.song.col];void 0")
    tap(0, 15)
    assert js("cell()===1")
    state(0, 1)
    assert js("cell()===null && !!document.querySelector('[data-chord].is-down')")
    state()
    tap(1, 13)
    assert js("u.song.row===48")
    state(1)
    state(1, 4)
    state()
    assert js("a.project.tracks[u.track].mute")
    tap(1, 4, 9)
    assert js("!a.project.tracks[u.track].mute")
    js("u.sel=null;u.song.row=2")
    print("Edit, delete bridge, jump and ordered mute chord passed")

    state(3)
    assert js("u.rehearse && document.querySelector('[data-reh]').classList.contains('is-down')")
    state(3)
    assert js("u.rehearse")
    state()
    tap(2)
    assert js("u.rec")
    js("a.toggleRec(); window.skip=0; window.capture=0; a.skipBack=()=>skip++; a.captureNotes=()=>capture++; void 0")
    tap(4, 2)
    tap(1, 2)
    assert js("skip===1 && capture===1 && !u.rec"),js("[skip,capture,u.rec,held()]")
    base = js("u.kbdBase")
    tap(7)
    assert js("u.kbdBase") == base + 6
    tap(6)
    assert js("u.kbdBase") == base
    state(5, axes=[0, 0, .9, 0])
    assert js("Number(document.querySelector('.pad-cursor.is-down').dataset.note)") == base + 1
    state(5, 7)
    state()
    tap(6)
    assert js("!document.querySelector('[data-note].is-down')")
    print("REC, REH, SHIFT/OPT+REC, piano and range changes passed")

    page.keyboard.down('Shift')
    state(4)
    state()
    assert js("held()") == 'select'
    page.keyboard.up('Shift')
    assert not js("held()")
    js("""window.touchKey=(type)=>document.querySelector('[data-key=select]').dispatchEvent(
        new PointerEvent(type,{bubbles:true,pointerId:77,pointerType:'touch'})); touchKey('pointerdown')""")
    state(4)
    js("touchKey('pointerup')")
    assert js("held()") == 'select'
    state()
    assert not js("held()")
    state(axes=[.2, .28, 0, 0])
    assert not js("held()")
    state(axes=[0, .8, 0, 0])
    state(axes=[0, .5, 0, 0])
    assert js("held()") == 'down'
    js("dispatchEvent(new Event('blur'))")
    row = js('u.song.row')
    page.wait_for_timeout(470)
    js("dispatchEvent(new Event('focus'))")
    state(13)
    assert not js("held()") and js('u.song.row') == row
    state()
    state(4, 5)
    js("pad.connected=false")
    state()
    assert js("!held() && !document.querySelector('.is-down[data-note],.pad-cursor')")
    js("a.go('project');u.project.row=0;connect()")
    state()
    tap(12)
    tap(0)
    page.wait_for_function("u.versions && !u.versions.busy", timeout=2500)
    tap(1)
    assert js("!u.versions")
    js("a.go('song');disconnect()")
    js("pad.mapping='';connect()")
    state(9)
    assert not js("a.player.playing")
    js("denied=true;connect()")
    state(9)
    page.keyboard.press('ArrowDown')
    assert js('u.song.row') == row+1
    assert not errors, errors
    print("Mixed keyboard/touch, stick hysteresis, focus, unplug and blocked API passed")
    page.close()


if __name__ == '__main__':
    server, base = serve()
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=CHROME, args=['--autoplay-policy=no-user-gesture-required'])
        run(browser, base)
        browser.close()
    server.shutdown()
