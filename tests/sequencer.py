"""Run CHROME=/path/to/chrome python3 tests/sequencer.py with Playwright installed."""
from playwright.sync_api import sync_playwright
from run import CHROME, serve


def curves(page,js,key):
    mouse=page.mouse
    def drag(sel,points,steps=6,wait=0):
        page.wait_for_timeout(200)
        z=page.locator(sel).first.bounding_box()
        at=lambda q:(z['x']+z['width']*q[0],z['y']+z['height']*q[1])
        mouse.move(*at(points[0]));mouse.down()
        for a,b in zip(points,points[1:]):
            for i in range(1,steps+1):
                mouse.move(*at((a[0]+(b[0]-a[0])*i/steps,a[1]+(b[1]-a[1])*i/steps)))
                if wait: page.wait_for_timeout(wait)
        mouse.up()
    # One stroke of a finger draws all 16 steps, also those between two touch events, and is one undo.
    js("()=>{p.phrases[44]=demo.emptyPhrase();Object.assign(row(),{n:48,v:100,i:2});a.go('phrase');Object.assign(u.phrase,{row:0,col:0});a.dirty();}")
    key('Shift+ArrowUp')
    assert js("u.screen==='step'")
    key('Shift+ArrowUp')
    page.wait_for_selector('[data-curve]')
    assert js("u.screen==='curves'")
    drag('[data-curve]',[(.02,.02),(.5,.85),(.98,.02)],steps=3)
    drawn=js("p.phrases[44].map(st=>st.locks?.[0]?.value)")
    print('Drawn',drawn)
    assert None not in drawn and drawn[0]==255 and drawn[15]==255 and drawn[8]<20
    assert drawn[:9]==sorted(drawn[:9],reverse=True) and drawn[8:]==sorted(drawn[8:])
    page.locator('[data-curve-shape="2"]').tap()
    key('x+ArrowUp')
    js('a.undo()');js('a.undo()');js('a.undo()')
    assert js("p.phrases[44].every(st=>!st.locks)")
    # On a kit the curve is the pad's under the cursor. STAYS on the kick never reaches the snare.
    js("()=>{for(let s=0;s<16;s+=4)Object.assign(p.phrases[44][s],{n:60+(s%8?1:0),v:100,i:1});a.go('phrase');u.phrase.row=8;a.dirty();}")
    key('Shift+ArrowUp')
    key('Shift+ArrowUp')
    page.wait_for_selector('[data-curve-shape="1"]')
    page.locator('[data-curve-shape="1"]').tap()
    key('ArrowUp')
    key('x+ArrowDown')
    assert js("JSON.stringify(p.phrases[44][8].locks[0])==='{\"key\":\"pad.0.decay\",\"value\":'+(p.instruments[1].pads[0].p.decay-16)+',\"mode\":\"HOLD\"}'")
    assert 'KICK DECAY' in page.inner_text('#screen')
    # RESET: this knob back to normal, or all that move in the phrase; one undo each.
    js("()=>{const l=p.phrases[44][8].locks;l.push({key:'pad.1.decay',mode:'LOCK',value:9},{key:'fx.0.'+p.fx[3].slots[0].type+'.0',mode:'HOLD',value:9});p.phrases[44][2].locks=[{key:'pad.0.decay',mode:'LOCK',value:3}];a.dirty();}")
    kept=js("JSON.stringify(p.phrases[44].map(st=>st.locks??[]))")
    count=lambda: js("p.phrases[44].reduce((n,st)=>n+(st.locks?.length??0),0)")
    page.wait_for_timeout(100)
    page.locator('[data-curve-reset="0"]').tap()
    assert count()==2 and js("p.phrases[44].every(st=>!st.locks?.some(x=>x.key==='pad.0.decay'))")
    js('a.undo()')
    assert js("JSON.stringify(p.phrases[44].map(st=>st.locks??[]))")==kept
    key('ArrowRight')
    key('x')
    assert count()==0
    js('a.undo()')
    assert js("JSON.stringify(p.phrases[44].map(st=>st.locks??[]))")==kept
    # A knob turned while the phrase is recorded becomes a curve. The sound keeps its own value.
    js("()=>{p.phrases[44]=demo.emptyPhrase();Object.assign(row(),{n:48,v:100,i:2});p.fx[3].slots[0].on=true;p.rec.motion=true;p.rec.countIn=0;p.bpm=140;u.phraseId=44;a.setTrack(3);u.fxCh=3;u.phraseId=44;u.instId=2;a.go('phrase');u.phrase.row=0;a.dirty();}")
    page.wait_for_timeout(1000)
    fx=js("[...p.fx[3].slots[0].params[p.fx[3].slots[0].type]]")
    cutoff=js("p.instruments[2].modules.find(m=>m.type==='filter').p.cutoff")
    key('Space')
    js("()=>{u.rec=true;a.go('fx');a.dirty();}")
    page.wait_for_selector('[data-enc="0"]')
    page.wait_for_timeout(200)
    drag('[data-enc="0"]',[(.5,.5),(.5,-1.5)],steps=20,wait=40)
    js("()=>{u.moduleId=p.instruments[2].modules.find(m=>m.type==='filter').id;a.go('module');u.module.row=1;a.dirty();}")
    page.keyboard.down('x')
    for _ in range(6):
        key('ArrowDown')
        page.wait_for_timeout(120)
    page.keyboard.up('x')
    page.wait_for_timeout(700)
    key('Space')
    js("u.rec=false")
    page.wait_for_timeout(100)
    take=js("['fx.0.'+p.fx[3].slots[0].type+'.0','cutoff'].map(k=>p.phrases[44].flatMap((st,i)=>(st.locks??[]).filter(x=>x.key===k).map(x=>[i,x.value,x.mode])))")
    print('Recorded',take)
    assert len(take[0])>=5 and len(take[1])>=4 and any(x[2]=='SLIDE' for x in take[0])
    assert js("[...p.fx[3].slots[0].params[p.fx[3].slots[0].type]]")==fx
    assert js("p.instruments[2].modules.find(m=>m.type==='filter').p.cutoff")==cutoff
    # (the effect and the filter are two steps back)
    js('a.undo()')
    assert js("p.phrases[44].every(st=>!st.locks?.some(x=>x.key==='cutoff')) && p.phrases[44].some(st=>st.locks)")
    js('a.undo()')
    assert js("p.phrases[44].every(st=>!st.locks)") and js("p.instruments[2].modules.find(m=>m.type==='filter').p.cutoff")==cutoff
    # MACROS right of INST. LEARN leads to the sound, the knobs turned there and on FX are the macro's once back on K.
    js("()=>{p.phrases[44]=demo.emptyPhrase();Object.assign(row(),{n:48,v:100,i:2});u.instId=2;a.go('inst');a.dirty();}")
    key('Shift+ArrowRight')
    assert js("u.screen==='macros'")
    page.wait_for_selector('[data-macro="o0"]')
    page.locator('[data-macro="o0"]').tap()
    page.wait_for_selector('[data-macro="learn"]')
    assert js("u.screen==='macro'")
    page.locator('[data-macro="learn"]').tap()
    page.wait_for_timeout(200)
    assert js("u.screen==='inst' && !!u.learn") and 'LEARN 1' in page.inner_text('#screen')
    js("()=>{u.moduleId=p.instruments[2].modules.find(m=>m.type==='filter').id;a.go('module');u.module.row=1;a.dirty();}")
    for _ in range(3): key('x+ArrowUp')
    js("()=>{a.go('fx');a.dirty();}")
    drag('[data-enc="0"]',[(.5,.5),(.5,-1)])
    page.wait_for_timeout(200)
    assert '2 KNOBS' in page.inner_text('#screen')
    page.locator('#screen [data-go=macros]').first.tap()
    page.wait_for_function("groovebox.ui.screen==='macro'")
    learnt=js("p.morphs[3][0].t.map(t=>[t.key,t.a,t.b])")
    print('Learnt',learnt)
    assert not js("!!u.learn") and learnt[0]==['cutoff',cutoff,cutoff+48] and learnt[1][1]==fx[0] and learnt[1][2]>fx[0]
    now=lambda: js("[p.instruments[2].modules.find(m=>m.type==='filter').p.cutoff,p.fx[3].slots[0].params[p.fx[3].slots[0].type][0]]")
    assert now()==[cutoff,fx[0]]
    drag('[data-enc="0"]',[(.01,.5),(.99,.5)])
    assert now()==[cutoff+48,learnt[1][2]]
    js('a.undo()');js('a.undo()')
    assert now()==[cutoff,fx[0]] and js("(p.morphs?.[3]?.[0]?.t??[]).length")==0
    # A preset: its effects come as C and D, A and B stay as they are, the slider starts at the sound as it was,
    # clearing takes it all out again.
    js("p.fx[3].slots.forEach(s=>{s.on=true})")
    plain=js("JSON.stringify([p.fx[3],p.instruments[2]])")
    page.locator('[data-macro="preset"]').tap()
    page.wait_for_selector('[data-macro="p2"]')
    assert 'BUILD UP' in page.inner_text('#screen')
    page.locator('[data-macro="p2"]').tap()
    page.wait_for_timeout(150)
    page.locator('[data-macro="p2"]').tap()
    page.wait_for_function("groovebox.ui.screen==='macro'")
    slot=js("p.fx[3].slots.map(s=>[s.type,s.on])")
    print('Preset',slot,js("p.morphs[3][0].t"))
    assert slot[2:]==[['multifilter',True],['reverb',True]] and js("p.morphs[3][0].n")=='BUILD UP'
    assert js("JSON.stringify(p.fx[3].slots.slice(0,2))")==js("s=>JSON.stringify(JSON.parse(s)[0].slots)",plain)
    assert js("a.engine.ch[3].slots.length")==4
    drag('[data-enc="0"]',[(.01,.5),(.99,.5)])
    assert js("p.morphs[3][0].v===255 && p.morphs[3][0].t.every(t=>{const [,s,type,k]=t.key.split('.');return p.fx[3].slots[s].params[type][k]===t.b})")
    # EDIT + right on PRESET: the next one, from the sound as it was
    js("u.macros.row=1")
    key('x+ArrowRight')
    assert js("p.morphs[3][0].n")=='BASS KILL' and js("p.fx[3].slots.map(s=>s.type).slice(2)")==['isolator']
    js("a.go('macros');u.macros.k=0")
    js("a.screenInput({type:'del'})")
    assert js("JSON.stringify([p.fx[3],p.instruments[2]])")==plain
    page.wait_for_function("a.engine.ch[3].slots.length===2")
    js("a.go('macro')")
    page.wait_for_selector('[data-back]')
    # OPTION goes back to the sliders, and stays there: they are a page of the map
    page.locator('[data-back]').tap()
    assert js("u.screen==='macros'")
    key('z')
    assert js("u.screen==='macros'")
    key('Shift+ArrowLeft')
    assert js("u.screen==='inst'")
    ways(page,js)
    # DRUM SYNTH is on the map: OPTION stays, SHIFT + up goes to the pads.
    js("()=>{u.instId=1;a.goView('voice');}")
    key('z')
    assert js("u.screen==='voice'")
    key('Shift+ArrowUp')
    assert js("u.screen==='pads'")
    js("()=>{a.go('phrase');u.phraseId=44;}")
    print('Curves drawn, recorded and undone, one pad, macros and the map passed')


def ways(page,js):
    """Every page inside another says so: its path behind an arrow, OPT BACK, and both lead to the page it names."""
    r=js("""async()=>{
      const {SCREENS}=await import('./js/screens/index.js'), {PARENT}=await import('./js/screens/map.js');
      const frame=()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))), line=n=>document.querySelectorAll('#screen .ln')[n].textContent;
      const out=[],open={module:()=>{u.moduleId=p.instruments[2].modules[1].id},presets:()=>{u.presets.back='inst'},fxlist:()=>{u.fxlist.back='fx'},fxhelp:()=>{u.fxhelp.src='phrase'}};
      Object.assign(u.phrase,{row:0,col:0});u.chainId=3;u.phraseId=44;
      for(const id of Object.keys(SCREENS)){
        u.menu.open=false;u.instId=PARENT[id]||!['pads','voice'].includes(id)?2:1;
        if(['skip','smpedit','cuts'].includes(id))continue; // need a recording or a sample
        open[id]?.();a.go(id);a.dirty();await frame();
        const inside=line(0).startsWith('◂')&&line(20).trimEnd().endsWith('OPT BACK'), tap=document.querySelector('#screen [data-back]');
        out.push([id,inside===!!PARENT[id]&&!!tap===inside,line(0),line(20)]);
        if(document.querySelector('#screen .s-m.s-b'))out.push([id,false,'bold on the map']);
        if(!PARENT[id])continue;
        tap.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,pointerId:1}));
        out.push([id,u.screen===PARENT[id],'tap',u.screen]);
        open[id]?.();a.go(id);a.screenInput({type:'b'});
        out.push([id,u.screen===PARENT[id],'OPT',u.screen]);
      }
      a.go('table');return out;}""")
    wrong=[x for x in r if not x[1]]
    print('Ways back:',len(r),'checks')
    assert not wrong,wrong


def run(browser, url):
    page = browser.new_page(viewport={'width':390,'height':844},has_touch=True,is_mobile=True)
    errors = []
    page.on('pageerror',lambda e: errors.append(str(e)))
    page.on('console',lambda msg: errors.append(msg.text) if msg.type=='error' else None)
    page.goto(url+'/index.html?demo&test#phrase')
    page.wait_for_selector('html[data-ready=true]')
    js = page.evaluate
    js("""async () => {
      window.a=groovebox;window.u=a.ui;window.p=a.project;
      window.demo=await import('./js/state/demo.js');
      window.render=(await import('./js/audio/render.js')).renderAudio;
      window.migrate=(await import('./js/state/migrate.js')).migrateProject;
      u.phraseId=44; u.track=3; p.phrases[44]=demo.emptyPhrase();
      window.row=()=>p.phrases[44][0];
      Object.assign(row(),{n:60,v:100,i:2,fx:[{c:'PAN',a:72},{c:'CUT',a:140},{c:'RES',a:40}]});
      a.dirty();
    }""")
    def key(k):
        page.keyboard.press(k)
    # N is on the map only while the cursor is on a note.
    seen=lambda: page.locator('#screen [data-go=step]').count()
    js("Object.assign(u.phrase,{row:0,col:0});a.dirty()")
    page.wait_for_selector('[data-go=step]')
    # Everywhere else CURVES (U) stands right above P.
    for col,row in [(1,0),(0,3)]:
        js("([col,row])=>{a.go('phrase');Object.assign(u.phrase,{row,col});a.dirty()}",[col,row])
        page.wait_for_function("!document.querySelector('#screen [data-go=step]')")
        key('Shift+ArrowUp')
        assert js("u.screen==='curves'")
        key('Shift+ArrowDown')
        assert js("u.screen==='phrase'")
    js("Object.assign(u.phrase,{row:0,col:0});a.dirty()")
    page.wait_for_selector('[data-go=step]')
    key('Shift+ArrowUp')
    page.wait_for_selector('[data-step-cell]')
    assert js("u.screen==='step'")
    key('Shift+ArrowDown')
    assert js("u.screen==='phrase'")
    page.wait_for_selector('[data-go=step]')
    page.locator('[data-go=step]').tap()
    page.wait_for_selector('[data-step-cell]')
    assert js("u.screen==='step'")
    key('ArrowDown')
    key('x')
    assert js("row().notes[0].n===64 && row().len===256 && row().notes[0].len===256")
    key('ArrowUp')
    key('ArrowRight')
    key('ArrowRight')
    for _ in range(15): key('x+ArrowDown')
    key('ArrowLeft')
    key('ArrowLeft')
    key('ArrowDown')
    key('ArrowRight')
    key('x+ArrowLeft')
    key('ArrowRight')
    key('x+ArrowUp')
    assert js("row().notes[0].v===99 && row().notes[0].len===272 && row().len===16")
    js("row().notes[0].len=32")
    # START belongs to the step: right of the first note's length, in 1/96 of a step. OPTION alone does nothing.
    key('ArrowUp')
    key('ArrowRight')
    key('ArrowRight')
    key('x+ArrowDown')
    key('x+ArrowLeft')
    assert js("row().micro===-13 && !row().notes[0].micro")
    js('a.undo()')
    assert js("row().micro===-12")
    js('a.redo()')
    assert js("row().micro===-13")
    key('ArrowLeft')
    key('x+ArrowUp')
    assert js("row().len===32 && row().notes[0].len===32 && row().micro===-13")
    before=js("JSON.stringify([u.detail.area,row()])")
    key('z');key('z+ArrowRight')
    assert js("u.screen==='step'") and js("JSON.stringify([u.detail.area,row()])")==before
    # The picture: left and right walk through the phrase, a tap goes there.
    for _ in range(3): key('ArrowDown')
    assert js("u.detail.area==='roll'")
    key('ArrowRight')
    assert js("u.phrase.row===1")
    key('ArrowLeft')
    page.locator('[data-step-roll]').tap()
    assert js("u.phrase.row") in (7,8)
    js("u.phrase.row=0;a.dirty()")
    # CURVES is the page above. It opens on the bars of a useful knob: EDIT + up sets a point, below it is its shape.
    key('Shift+ArrowUp')
    assert js("u.screen==='curves'")
    key('x+ArrowUp')
    key('ArrowDown')
    key('x+ArrowRight')
    assert js("row().locks[0].mode==='HOLD' && row().locks[0].key==='cutoff' && row().fx.filter(Boolean).length===3")
    key('Shift+ArrowDown')
    assert js("u.screen==='step'")
    key('Shift+ArrowDown')
    assert js("u.screen==='phrase'")
    # TO GRID in PHRASE TOOLS
    js("a.goView('phtools');u.tools.row=5;u.tools.grid=50")
    key('x')
    assert js("row().micro===-6")
    key('z')
    print('Step editor, three free FX slots, timing, undo and redo passed')
    # EDIT plays the step on its own track, a change plays it again, OPTION on CURVES plays it without them.
    js("()=>{Object.assign(p.tracks[3],{mute:false});p.tracks.forEach(t=>t.solo=false);p.phrases[44]=demo.emptyPhrase();Object.assign(row(),{n:48,v:100,i:2,locks:[{key:'vol',mode:'HOLD',value:0}]});p.phrases[44][6].n=-1;a.go('phrase');Object.assign(u.phrase,{row:0,col:0});}")
    key('Shift+ArrowUp')
    js("""()=>{const e=a.engine;e.unlock();window.an=e.ctx.createAnalyser();an.fftSize=2048;e.recordSource(3).connect(an);
      window.peak=async ms=>{const x=new Float32Array(2048),end=performance.now()+ms;let m=0;while(performance.now()<end){an.getFloatTimeDomainData(x);for(const v of x)m=Math.max(m,Math.abs(v));await new Promise(r=>setTimeout(r,20));}return m;};}""")
    page.wait_for_function("a.engine.running")
    undo=js('a.undoCount()')
    def heard(action):
        page.wait_for_timeout(500)
        action()
        return js('peak(450)')
    locked=heard(lambda: key('x'))
    assert js('a.undoCount()')==undo and js("u.screen==='step'")
    locked2=heard(lambda: page.locator('[data-step-hear]').tap())
    key('Shift+ArrowUp')
    plain=heard(lambda: key('z'))
    changed=heard(lambda: [key('x+ArrowUp'),key('x+ArrowUp'),key('x+ArrowUp'),key('x+ArrowUp'),key('x+ArrowUp'),key('x+ArrowUp'),key('x+ArrowUp'),key('x+ArrowUp')])
    print('Heard: locked',locked,locked2,'without',plain,'after a change',changed)
    assert plain>.02 and max(locked,locked2)<plain*.1 and changed>plain*.05
    assert not js('a.player.playing')
    js("p.tracks[3].mute=true;a.engine.updateTracks()")
    key('x')
    assert 'MUTED' in js("u.msg.text")
    js("p.tracks[3].mute=false;a.engine.updateTracks()")
    # PLAY right after it: the loop starts clean
    key('x')
    js("a.screenInput({type:'move',dir:'down'})")
    key('Space')
    assert js('a.player.playing')
    key('Space')
    page.wait_for_timeout(100)
    js("a.go('phrase')")
    # Deterministic recording through the real keyboard and release path.
    result=js("""() => {
      const e=a.engine, pl=a.player;
      p.rec.strength=50; p.rec.countIn=0;
      u.rec=true; u.instId=2; p.phrases[44]=demo.emptyPhrase();
      p.phrases[44][0].i=2;
      pl.start({mode:'phrase',phraseId:44,track:3});pl.stopClock();
      let t=pl.events[0].time+pl.events[0].dur*.25;
      const sd=pl.events[0].dur;
      Object.defineProperty(e,'heard',{get:()=>t,configurable:true});
      a.pianoDown(60);a.pianoDown(67);
      t+=sd/2;a.pianoUp(67);
      t+=sd*1.5;a.pianoUp(60);
      delete e.heard;
      u.rec=false;pl.stop();
      return row();
    }""")
    print('Live chord',result)
    assert result['len']==32 and result['notes'][0]['len']==8 and result['micro']==12
    assert not any(result['fx'])
    # Capture keeps chords and gates, and replaces what the step held before.
    result=js("""() => {
      const e=a.engine, pl=a.player;
      a.forgetCapture();
      p.phrases[44]=demo.emptyPhrase();
      Object.assign(row(),{n:40,i:2,v:9,len:200,micro:-40,notes:[{n:41,v:9,len:9}]});
      pl.start({mode:'phrase',phraseId:44,track:3});pl.stopClock();
      const t=pl.events[0].time;
      Object.defineProperty(e,'heard',{get:()=>t,configurable:true});
      a.pianoDown(60);a.pianoDown(64);a.pianoDown(67);
      [60,64,67].forEach(n=>a.pianoUp(n));
      delete e.heard;pl.stop();
      return [a.captureNotes(),row()];
    }""")
    print('Captured chord',result)
    assert result[0]==3 and [result[1]['n']]+[x['n'] for x in result[1]['notes']]==[60,64,67]
    assert result[1]['micro']==0 and result[1]['len']<200
    # Chord list: fitting chords first, one tap writes them, EDIT+arrows invert, ONE brings AUTO back.
    js("()=>{p.phrases[44]=demo.emptyPhrase();Object.assign(row(),{n:60,v:90,i:2});p.phrases[44][4].n=-1;p.key={root:0,scale:2};a.go('phrase');Object.assign(u.phrase,{row:0,col:0});a.dirty();}")
    key('Shift+ArrowUp')
    page.wait_for_selector('[data-step-chord]')
    names=page.locator('[data-step-chord]').evaluate_all("x=>x.map(y=>y.getAttribute('aria-label').slice(6))")
    assert names[:7]==['ONE','5TH','MIN','SUS2','SUS4','MIN7','MIN9'] and len(names)==15, names
    pitches=lambda: js("[row().n,...(row().notes??[]).map(x=>x.n)]")
    page.locator('[data-step-chord="5"]').tap()
    assert pitches()==[60,63,67,70] and js("row().len===64 && row().notes.every(x=>x.len===64&&x.v===90)")
    key('x+ArrowRight')
    assert pitches()==[63,67,70,72]
    key('x+ArrowLeft')
    key('x+ArrowUp')
    assert pitches()==[72,75,79,82]
    key('x+ArrowDown')
    page.locator('[data-step-chord="0"]').tap()
    assert pitches()==[60] and js("row().len===undefined && row().notes===undefined")
    page.locator('[data-step-key]').tap()
    key('x+ArrowUp')
    assert js("p.key.scale===3")
    js("a.undo();a.go('phrase')")
    # A curve point without a note: SHIFT + up. EDIT twice on a note stays in PHRASE.
    js("Object.assign(u.phrase,{row:2,col:0})")
    key('Shift+ArrowUp')
    assert js("u.screen==='curves'")
    key('x+ArrowUp')
    assert js("p.phrases[44][2].locks.length===1 && p.phrases[44][2].n===null")
    key('Shift+ArrowDown')
    js("Object.assign(u.phrase,{row:0,col:0})")
    key('x')
    key('x')
    assert js("u.screen==='phrase'")
    js("p.key={root:0,scale:0}")
    print('Map letter, chord list, key, inversions and curve points on empty steps passed')
    curves(page,js,key)
    # Compare one tune lock to an otherwise identical kick at the next step.
    for rate in [44100,48000]:
        result=js("""async sr=>{
          const song=migrate(demo.emptyProject()), ph=song.phrases[0];
          song.song[0][0]=0; song.chains[0]=demo.chain(0);
          const wav=async()=> {
            const r=await render(song,{sampleRate:sr,stem:0,end:'seamless'});
            const x=r.channels[0];if(!x.every(Number.isFinite))throw Error('bad audio');
            return x;
          };
          for(const j of [0,8])Object.assign(ph[j],{n:61,i:1,v:100});
          const normal=await wav();
          ph[0].locks=[{key:'pad.1.tune',mode:'LOCK',value:150}];
          const locked=await wav();
          function diff(from,to){
            let err=0;for(let i=from;i<to;i++)err+=Math.abs(locked[i]-normal[i]);
            return err/(to-from);
          }
          const first=diff(0,sr/8),second=diff(sr,sr+sr/8);
          song.phrases[0]=demo.emptyPhrase();
          Object.assign(song.phrases[0][0],{n:60,v:95,i:2,len:64,notes:[{n:64,v:80,len:64},{n:67,v:110,len:8}],
            locks:[{key:'pan',mode:'SLIDE',value:96},{key:'fx.0.filterdrive.0',mode:'LOCK',value:128}]});
          Object.assign(song.phrases[0][2],{n:72,v:80,i:2,micro:-24,locks:[{key:'pan',mode:'HOLD',value:184}]});
          song.fx[0].slots[0].on=true;
          const chord=await wav();
          return {first,second,frames:chord.length,peak:chord.reduce((a,b)=>Math.max(a,Math.abs(b)),0)};
        }""",rate)
        print(rate,result)
        assert result['frames']==rate*2 and result['peak']>.001 and result['first']>.00001 and result['second'] < result['first']*.01
    # Actual OfflineAudioContext, the same LEVEL lock on each engine.
    levels = js("""async () => {
      const presets=await import('./js/state/presets.js');
      const vocal=await import('./js/state/spoken.js');
      const song=demo.emptyProject();
      const instruments=[song.instruments[2],presets.fmPreset('INIT'),presets.macryPreset('INIT'),
        presets.SAMPLER_PRESETS[4](),presets.ACOUSTIC_PRESETS[0](),vocal.choirPresets[0](),vocal.speechPresets[0]()];
      song.bpm=180;
      song.song[0][0]=0;
      song.chains[0]=demo.chain(...instruments.map((_,i)=>i));
      instruments.forEach((v,i)=>{
        song.instruments[i+2]=v;
        const ph=song.phrases[i]=demo.emptyPhrase();
        Object.assign(ph[0],{n:60,v:100,i:i+2,len:48,locks:[{key:'vol',mode:'LOCK',value:0}]});
        Object.assign(ph[6],{n:60,v:100,i:i+2,len:48});
      });
      const r=await render(migrate(song),{sampleRate:48000,stem:0,samples:a.engine.samples,end:'ring'});
      const x=r.channels[0];
      if (!x.every(Number.isFinite)) throw Error('non-finite sample');
      function peak(j) {
        const offset=j*4000;
        // the value for the next step is on its way 20 ms before it (locks.js, Line): look at the 60 ms until then
        return x.subarray(offset,offset+2950).reduce((a,b)=>Math.max(a,Math.abs(b)),0);
      }
      return instruments.map((v,i)=>[v.type,peak(i*16),peak(i*16+6)]);
    }""")
    print("LOCK then restore by engine",levels)
    for name,locked,normal in levels:
        assert normal>.00001 and locked<normal*.1,(name,locked,normal)
    assert not errors,errors
    page.close()


if __name__=='__main__':
    server,base=serve()
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=CHROME,args=['--autoplay-policy=no-user-gesture-required'])
        run(browser,base)
        browser.close()
    server.shutdown()
