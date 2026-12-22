"""Run CHROME=/path/to/chrome python3 tests/sequencer.py with Playwright installed."""
from playwright.sync_api import sync_playwright
from run import CHROME, serve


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
    for col,row in [(1,0),(0,3)]:
        js("([col,row])=>{Object.assign(u.phrase,{row,col});a.dirty()}",[col,row])
        page.wait_for_function("!document.querySelector('#screen [data-go=step]')")
        key('Shift+ArrowUp')
        assert js("u.screen==='phrase'")
    js("Object.assign(u.phrase,{row:0,col:0});a.dirty()")
    page.wait_for_selector('[data-go=step]')
    key('Shift+ArrowUp')
    page.wait_for_selector('[data-step-tab]')
    assert js("u.screen==='step'")
    key('Shift+ArrowDown')
    assert js("u.screen==='phrase'")
    page.wait_for_selector('[data-go=step]')
    page.locator('[data-go=step]').tap()
    page.wait_for_selector('[data-step-tab]')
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
    key('z+ArrowRight')
    key('x')
    key('ArrowRight')
    key('x+ArrowLeft')
    key('ArrowRight')
    key('x+ArrowRight')
    assert js("row().locks[0].mode==='HOLD' && row().fx.filter(Boolean).length===3")
    # TIMING: the start of the step and the end of each note. SHIFT+down leaves, OPTION alone does not.
    key('z+ArrowRight')
    key('x+ArrowDown')
    key('x+ArrowLeft')
    assert js("row().micro===-13")
    js('a.undo()')
    assert js("row().micro===-12")
    js('a.redo()')
    assert js("row().micro===-13")
    key('ArrowDown')
    key('x+ArrowUp')
    key('ArrowDown')
    key('x+ArrowRight')
    assert js("row().len===32 && row().notes[0].len===33 && row().micro===-13")
    key('z')
    assert js("u.screen==='step'")
    key('Shift+ArrowDown')
    assert js("u.screen==='phrase'")
    # TO GRID in PHRASE TOOLS
    js("a.goView('phtools');u.tools.row=5;u.tools.grid=50")
    key('x')
    assert js("row().micro===-6")
    key('z')
    print('Step editor, three free FX slots, timing, undo and redo passed')
    # EDIT plays the step on its own track, a change plays it again, OPTION on LOCKS plays it without them.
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
    key('z+ArrowRight')
    locked2=heard(lambda: page.locator('[data-step-hear]').tap())
    plain=heard(lambda: key('z'))
    changed=heard(lambda: [key('ArrowRight'),key('x+ArrowUp'),key('x+ArrowUp'),key('x+ArrowUp'),key('x+ArrowUp'),key('x+ArrowUp'),key('x+ArrowUp'),key('x+ArrowUp'),key('x+ArrowUp')])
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
    key('Shift+ArrowDown')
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
    # A lock without a note: OPTION, then right. EDIT twice on a note stays in PHRASE.
    js("Object.assign(u.phrase,{row:2,col:0})")
    key('z')
    key('ArrowRight')
    assert js("u.screen==='step'")
    key('z+ArrowRight')
    key('x')
    assert js("p.phrases[44][2].locks.length===1 && p.phrases[44][2].n===null")
    key('Shift+ArrowDown')
    js("Object.assign(u.phrase,{row:0,col:0})")
    key('x')
    key('x')
    assert js("u.screen==='phrase'")
    js("p.key={root:0,scale:0}")
    print('Map letter, chord list, key, inversions and locks on empty steps passed')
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
          ph[0].locks=[{key:'pad.tune',mode:'LOCK',value:150}];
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
        return x.subarray(offset,offset+3950).reduce((a,b)=>Math.max(a,Math.abs(b)),0);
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
