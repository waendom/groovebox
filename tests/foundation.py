"""Isolated browser acceptance tests. Run with CHROME=/path/to/chrome python3 tests/foundation.py."""
from playwright.sync_api import sync_playwright
from run import CHROME, serve


def run(browser, url):
    context = browser.new_context(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True)
    context.add_init_script("localStorage.setItem('groovebox.tour','done')")
    page = context.new_page()
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('response', lambda r: errors.append(r.url) if r.status >= 400 else None)
    page.set_default_timeout(12000)

    def boot(suffix=''):
        page.goto(url + '/index.html' + suffix)
        page.wait_for_selector("html[data-ready=true][data-storage=ready]")
        page.evaluate("""async () => {
          window.a = groovebox;
          window.h = await import('./js/state/history.js');
          window.st = (await import('./js/state/storage.js')).storage;
          window.lib = a.engine.samples;
          window.key = (type, dir) => a.input({type, dir});
          window.openList = () => { a.go('project'); a.ui.project.row = 21; key('a'); };
        }""")

    # Simulate the last release with one v2 sample and local metadata.
    page.goto(url + '/README.md')
    page.evaluate('''async () => {
      await new Promise((resolve,reject) => {
        const r = indexedDB.open('groovebox',2);
        r.onupgradeneeded = () => {
          r.result.createObjectStore('projects',{keyPath:'name'});
          const s = r.result.createObjectStore('samples',{keyPath:'id'});
          s.add({id:'UFD',sr:48000,ch:[new Float32Array([.125])]});
        };
        r.onsuccess = () => {r.result.close();resolve();};
        r.onerror = () => reject(r.error);
      });
      localStorage.setItem('groovebox.samples.v1', JSON.stringify([{id:'UFD',sr:48000,root:50,name:'LEGACY'}]));
    }''')
    boot('?demo')
    assert page.evaluate("async () => (await lib.ensure('UFD')).ch[0][0] === .125")
    page.evaluate('''() => {
      a.project.name='EARLY';
      a.go('project');
      a.ui.project.row=1;
      key('edit','right');
    }''')
    page.wait_for_function("async () => (await h.versionList()).some(v=>v.name==='EARLY' && v.reason==='AUTO')")
    print('v2 database upgrade and automatic version passed')
    page.evaluate("""async () => {
      const p = a.project;
      p.name = 'SESSION';
      p.instruments[6].sample = (await lib.add('VOICE', [new Float32Array([.25,.5]), new Float32Array([.5,.75])], 44100, 57)).id;
      p.instruments[1].pads[0].sample = p.instruments[6].sample;
      p.phrases[0][3].n = 61;
      p.motion[0] = { A0: [17,22] };
      p.fx[0].slots[0].params.test = 37;
      openList();
    }""")
    page.wait_for_function('!a.ui.versions.busy')
    page.evaluate("key('a')")
    page.keyboard.type('TAKE ONE')
    page.keyboard.press('Enter')
    page.wait_for_function('!a.ui.versions.busy && a.ui.versions.rows.filter(r=>r.name==="SESSION").length === 1')
    assert page.evaluate("a.project.name === 'SESSION' && a.ui.versions.rows[0].label === 'TAKE ONE'")
    page.evaluate("""async () => {
      key('b');
      const p = a.project;
      await lib.remove('U01');
      const added = await lib.add('VOICE', [new Float32Array([-.25,.5]), new Float32Array([.5,.75])],44100,57);
      if (added.id !== 'U01') throw Error('slot not reused');
      p.phrases[0][3].n = 69; p.motion[0].A0[0] = 87; p.fx[0].slots[0].params.test = 39;
      await a.saveCurrent();
      key('move','down');
      window.dispatchEvent(new Event('pagehide'));
    }""")
    boot()
    assert page.evaluate("a.project.phrases[0][3].n === 69")
    page.evaluate('openList()')
    page.wait_for_function('!a.ui.versions.busy')
    assert page.evaluate("a.ui.versions.rows.filter(r=>r.name==='SESSION').length") == 2
    page.evaluate("key('move','down'); key('move','down'); key('a')")
    page.wait_for_function("a.ui.screen === 'song'")
    check = """async () => {
      const p = a.project, b = await st.loadProject('SESSION');
      const sample = await lib.ensure(p.instruments[6].sample);
      return p.name === 'SESSION-2' && p.phrases[0][3].n === 61 &&
        p.motion[0].A0[0] === 17 && p.fx[0].slots[0].params.test === 37 &&
        sample.id === 'U02' && sample.root === 57 && sample.ch[0][0] === .25 && sample.ch[1][1] === .75 &&
        p.instruments[1].pads[0].sample === 'U02' && b.phrases[0][3].n === 69 &&
        b.motion[0].A0[0] === 87 && (await lib.ensure(b.instruments[6].sample)).ch[0][0] === -.25;
    }"""
    assert page.evaluate(check)
    page.evaluate("window.dispatchEvent(new Event('pagehide'))")
    boot()
    assert page.evaluate(check)
    assert page.evaluate('''async () => {
      const row=(await h.versionList()).find(r=>r.label==='TAKE ONE');
      const another=await h.restoreCopy(row.id,lib,a.project.name);
      return another.name==='SESSION-3' && another.instruments[6].sample==='U02';
    }''')
    print('Named version, restart, sample slot reuse, kit, FX, motion and independent copy passed')
    assert page.evaluate("""async () => {
      const p = a.project;
      p.name = 'RETENTION';
      await h.checkpoint(p,lib,'MANUAL','PIN');
      if (await h.checkpoint(p,lib)) return false;
      for(let i=0;i<14;i++){p.bpm = 120+i; await h.checkpoint(p,lib);}
      const rows = (await h.versionList()).filter(r=>r.name===p.name);
      const {idb} = await import('./js/state/idb.js');
      if (rows.length!==11 || rows[10].label!=='PIN' || (await idb('recordings','readonly',s=>s.count()))!==2) return false;
      const before = JSON.stringify(await h.versionList());
      const orig = IDBObjectStore.prototype.add;
      IDBObjectStore.prototype.add = function(...args) {
        if(this.name==='scores') throw new DOMException('full','QuotaExceededError');
        return orig.apply(this,args);
      };
      p.bpm = 199;
      let failed = false;
      try { await h.checkpoint(p,lib); } catch { failed = true; }
      finally { IDBObjectStore.prototype.add = orig; }
      if (!failed || JSON.stringify(await h.versionList())!==before) return false;
      const copy = await h.restoreCopy(rows[0].id,lib,p.name);
      if(copy.bpm!==133) return false;
      for(const row of rows) await h.deleteVersion(row.id);
      if ((await idb('recordings','readonly',s=>s.count()))!==2) return false;
      p.instruments[6].sample='UFE';
      try { await h.checkpoint(p,lib); return false; } catch(err) { return /MISSING SAMPLE/.test(err.message); }
    }""")
    print('Retention, deduplication, deletion, missing audio and atomic rollback passed')
    page.evaluate("localStorage.setItem('groovebox.autosave.v1','{broken')")
    boot()
    page.wait_for_function('a.ui.versions?.all && !a.ui.versions.busy')
    assert page.evaluate("a.ui.versions.rows.some(r=>r.label==='TAKE ONE')")
    print('Damaged autosave opens the independent recovery list')
    boot('?test')
    assert page.evaluate("async () => (await h.checkpoint(a.project,lib)) === false")
    for rate in (44100, 48000):
        result = page.evaluate("""async sampleRate => {
          const {emptyProject,chain,ph} = await import('./js/state/demo.js');
          const {migrateProject} = await import('./js/state/migrate.js');
          const {renderAudio} = await import('./js/audio/render.js');
          const {Engine} = await import('./js/audio/engine.js');
          const {Player} = await import('./js/sequencer/player.js');
          const p = migrateProject(emptyProject());
          p.song[0][0]=0; p.chains[0]=chain(0); p.phrases[0]=ph({0:'C-4 60 01'});
          p.bpm=173; p.master.verb=0;
          const ctx = new AudioContext({sampleRate});
          await ctx.resume();
          const e = new Engine(p,ctx);
          e.unlock=()=>{};
          await e.loadWorklet();
          if(e.pmP) throw Error('unused vocal bank loaded');
          const pl = new Player(p,e);
          const starts=[];
          const play=pl.playStep.bind(pl);
          pl.playStep = (t,sd,odd) => {if(!pl.pos.step) starts.push(t); play(t,sd,odd);};
          pl.start({mode:'song',row:0});
          await new Promise(resolve=>setTimeout(resolve,3150));
          pl.stop(); pl.worker?.terminate();
          await ctx.close();
          const wav=await renderAudio(p,{sampleRate,end:'seamless',loops:2});
          const d=wav.channels[0];
          const at=starts.map(t=>Math.round((t-starts[0])*sampleRate));
          const heads=[];
          for(let i=0;i<d.length;i++){
            if(!Number.isFinite(d[i])) throw Error('non-finite sample');
            if(Math.abs(d[i])>.015 && i-(heads.at(-1)??-sampleRate)>sampleRate/2) heads.push(i);
          }
          return {at,heads,frames:d.length,missed:pl.missedSteps??0};
        }""",rate)
        print(rate, 'Hz live grid vs seamless WAV', result)
        assert len(result["at"]) >= 3 and result['missed'] == 0
        assert abs(result['frames'] - result['at'][2]) <= 1
        assert len(result['heads']) == 2 and abs(result['heads'][1] - result['heads'][0] - result['at'][1]) <= 2
    assert not errors, errors
    context.close()


if __name__ == '__main__':
    server, base = serve()
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=CHROME, args=['--autoplay-policy=no-user-gesture-required'])
        run(browser, base)
        browser.close()
    server.shutdown()
