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

    for name, labels in [
        ('Nintendo Switch Pro Controller', ['X / R','Y / ZR','B / ZL','A / L']),
        ('Xbox Wireless Controller', ['Y / RB','X / RT','A / LT','B / LB']),
        ('DualSense Wireless Controller', ['△ / R1','□ / R2','× / L2','○ / L1']),
        ('Generic', ['↑ / R1','← / R2','↓ / L2','→ / L1']),
    ]:
        js('id=>{pad.id=id;connect()}',name)
        state()
        assert page.locator('[data-key] .k-sub').all_text_contents() == labels
        assert not page.locator('[data-note] .k-sub').count()
        state(0,6)
        assert js('held()')=='select'
        state(6)
        assert js('held()')=='select'
        state()
        tap(0,14)
        assert js('u.perf')
        tap(6,15)
        assert not js('u.perf')
        for k in [1,4]:
            state(k)
            assert js("held()==='start' && a.player.playing")
            state()
            tap(k)
            assert not js("a.player.playing")
        for opt, edit in [(3,2),(5,7)]:
            state(opt,edit)
            assert js("held()==='a,b' && !!document.querySelector('[data-chord].is-down')")
            state()
        js("disconnect()")
        state()
        assert not js("held()")
    print("Physical positions and legends across four controller layouts passed")
    js('pad.id="Pro Controller";connect()')
    state()
    js("u.song.row=0;u.song.col=3;u.track=3")
    state(13)
    assert js("held()==='down' && u.song.row===1")
    page.wait_for_timeout(500)
    assert js("u.song.row>1")
    state()
    js("u.song.row=0;a.project.song[0][3]=3")
    state(axes=[.2,.15,0,0])
    assert not js("held()")
    state(axes=[.9,0,0,0])
    state(axes=[.49,0,0,0])
    assert js("held()==='a,right' && u.song.col===3 && a.project.song[0][3]===4")
    state()
    state(axes=[0,0,-1,0])
    assert js("u.perf && held()==='left,select'")
    state()
    state(axes=[0,0,1,0])
    state()
    assert not js('u.perf')
    before = js('[u.rec,u.rehearse,u.kbdBase,u.menu.open,a.player.playing]')
    state(8,9,10,11,16)
    assert not js("held()")
    state()
    assert before == js('[u.rec,u.rehearse,u.kbdBase,u.menu.open,a.player.playing]')
    print("D-pad repeat, sticks, unused buttons passed")
    page.keyboard.down('Shift')
    state(0)
    state()
    assert js("held()") == 'select'
    page.keyboard.up('Shift')
    js("""window.touchKey=(type)=>document.querySelector('[data-key=select]').dispatchEvent(
        new PointerEvent(type,{bubbles:true,pointerId:77,pointerType:'touch'})); touchKey('pointerdown')""")
    state(6)
    js("touchKey('pointerup')")
    assert js("held()") == 'select'
    state()
    state(13)
    js("dispatchEvent(new Event('blur'))")
    row = js('u.song.row')
    page.wait_for_timeout(470)
    js("dispatchEvent(new Event('focus'))")
    state(13)
    assert not js("held()") and js('u.song.row') == row
    state()
    js("a.go('phrase')")
    state(5)
    js("disconnect()")
    state()
    assert js("!held() && u.screen==='phrase'")
    page.set_viewport_size({'width':1024,'height':768})
    page.wait_for_selector('[data-note] .k-sub')
    js('connect()')
    state()
    assert page.locator('[data-key] .k-sub').all_text_contents()==['X / R','Y / ZR','B / ZL','A / L']
    assert not page.locator('[data-note] .k-sub').count()
    js("disconnect()")
    state()
    assert page.locator('[data-key] .k-sub').all_text_contents()==['Y','X','⇧','SPACE']
    for signal in ['pageshow','focus','visibilitychange','resume']:
        js("""s=>{ document.querySelector('#screen').replaceChildren();
          (['resume','visibilitychange'].includes(s)?document:window).dispatchEvent(new Event(s)) }""", signal)
        state()
        assert js("document.querySelectorAll('#screen .ln').length===21 && document.querySelector('#screen').textContent.includes('PHRASE')")
    assert js("!!document.querySelector('meta[name=format-detection]')")
    js('''() => {
      for (const idx of [5,7]) {
        const row=document.querySelectorAll('.ln')[idx];
        row.innerHTML='<a href="tel:12345678">'+row.innerHTML+'</a>';
        if(getComputedStyle(row.firstChild).textDecorationLine!=='none')throw Error('automatic underline');
      }
    }''')
    js("dispatchEvent(new Event('pageshow'))")
    state()
    assert not page.locator('#screen .ln a').count()
    js("connect()")
    state()
    state(5)
    assert js("held()==='b'")
    js("disconnect()")
    state()
    js("pad.mapping='';connect()")
    state(1)
    assert not js("a.player.playing")
    js("denied=true;connect()")
    state(1)
    page.keyboard.press('ArrowDown')
    assert js("u.phrase.row===1")
    assert not errors, errors
    print("Mixed input, blur, focus, unplug, landscape, tab restoration and API fallback passed")
    page.close()


if __name__ == '__main__':
    server, base = serve()
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=CHROME, args=['--autoplay-policy=no-user-gesture-required'])
        run(browser, base)
        browser.close()
    server.shutdown()
