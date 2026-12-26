import os; ROOT=os.environ.get('GROOVEBOX',os.path.join(os.path.dirname(os.path.abspath(__file__)),'../..'))
import sys,base64,numpy as np
sys.path.insert(0,ROOT+'/tests')
from run import serve
from playwright.sync_api import sync_playwright
from scipy.signal import lfilter
def kw(x,fs=48000):
    b,a=[1.53512485958697,-2.69169618940638,1.19839281085285],[1,-1.69065929318241,.73248077421585]; x=lfilter(b,a,x); b,a=[1,-2,1],[1,-1.99004745483398,.99007225036621]; return lfilter(b,a,x)
def lufs(x,fs=48000):
    y=kw(x); n=int(.4*fs); h=n//4; P=np.array([np.mean(y[i:i+n]**2) for i in range(0,len(y)-n,h)]); L=-.691+10*np.log10(P+1e-12); g=P[L>-60]
    if not len(g): return -99
    r=-.691+10*np.log10(g.mean())-10; g=P[(L>-60)&(L>r)]; return -.691+10*np.log10(g.mean())
JS='''async ({make,notes,bpm})=>{ const {emptyProject}=await import('/js/state/demo.js'); const {migrateProject}=await import('/js/state/migrate.js'); const {renderAudio}=await import('/js/audio/render.js'); const S=await import('/js/state/spoken.js'), D=await import('/js/state/presets.js');
 const pr=emptyProject(); pr.bpm=bpm; pr.instruments[0]=make.i!==undefined?S.singerPresets[make.i]():make.sy?D.synthPreset(make.sy):make.fm?D.fmPreset(make.fm):make.ac?D.acousticPreset(make.ac):make.voc!==undefined?S.voicePresets[make.voc]():make.sp!==undefined?S.speechPresets[make.sp]():make; if(make.p2)Object.assign(pr.instruments[0].p,make.p2); if(make.text2)pr.instruments[0].text=make.text2; const ph=Array.from({length:32},()=>({n:null,v:null,i:null,fx:[null,null,null]})); for(const [k,n] of notes)ph[k]={n,v:96,i:0,fx:[null,null,null]}; pr.phrases[0]=ph; pr.chains[0]=Array.from({length:16},(_,i)=>i?{p:null,t:0}:{p:0,t:0}); pr.song[0][0]=0; migrateProject(pr);
 const r=await renderAudio(pr,{raw:true,sampleRate:48000}); const c=r.ch??r.channels??r.data??[r.buffer.getChannelData(0),r.buffer.getChannelData(1)]; const x=c[0]; const b=new Uint8Array(new Float32Array(x).buffer); let s=''; for(let i=0;i<b.length;i+=8192)s+=String.fromCharCode(...b.subarray(i,i+8192)); return btoa(s); }'''
if __name__=='__main__':
    httpd,base=serve()
    with sync_playwright() as pw:
        b=pw.chromium.launch(); pg=b.new_page(); pg.goto(f'{base}/index.html?demo&test'); pg.wait_for_function('window.groovebox')
        def go(name,make,notes,bpm=100):
            x=np.frombuffer(base64.b64decode(pg.evaluate(JS,dict(make=make,notes=notes,bpm=bpm))),np.float32); print(f'{name:22s} LUFS {lufs(x):6.1f} peak {20*np.log10(np.abs(x).max()+1e-9):6.1f}',flush=True)
        mel=lambda o:[(k*4,o+n) for k,n in enumerate([0,2,4,7,5,4,2,0])]
        which=sys.argv[1:] or ['other','sing','mode','mood']
        if 'other' in which:
            for n,o in [('SUPERSAW',60),('WARM PAD',60),('SQR LEAD',60),('PLUCK',60),('REESE',36)]: go(n,dict(sy=n),mel(o))
            for n in ('FLUTE','SAX','CELLO'): go(n,dict(ac=n),mel(60))
            [go(f'voice preset {t}',dict(voc=t),mel(60 if t!=1 else 48)) for t in (0,1,2)]
            go('vocoder',dict(sp=0),[(0,60),(16,60)])
        homes=[60,62,50,47,52,45]
        if 'sing' in which:
            for i in range(6): go('SINGER %d'%i,dict(i=i),mel(homes[i])); go('   high',dict(i=i),mel(homes[i]+9))
        if 'mode' in which:
            for i in (0,2,5):
                for m in (0,1): go(f'{i} mode {m}',dict(i=i,p2=dict(mode=m,flow=1)),[(0,homes[i]),(16,homes[i])])
        if 'mood' in which:
            for m in range(6): go(f'mood {m}',dict(i=2,p2=dict(mood=m,much=200)),mel(50))
        b.close()
