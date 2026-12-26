import os,sys; HERE=os.path.dirname(os.path.abspath(__file__)); ROOT=os.path.join(HERE,'../../..'); sys.path[:0]=[HERE,os.path.join(HERE,'..'),os.path.join(HERE,'../g2p')]
import sys,json,time,base64,numpy as np,wave
sys.path.insert(0,ROOT+'/tests')
from run import serve
from playwright.sync_api import sync_playwright
JS='''async ({text,p,steps,bpm,len})=>{ const {emptyProject}=await import('/js/state/demo.js'); const {migrateProject}=await import('/js/state/migrate.js'); const {renderAudio}=await import('/js/audio/render.js');
 const pr=emptyProject(); pr.bpm=bpm; pr.instruments[0]={type:'singer',name:'SINGER',text,note:60,p}; const ph=Array.from({length:len||16},()=>({n:null,v:null,i:null,fx:[null,null,null]})); for(const [k,n,o] of steps)ph[k]={n,v:100,i:0,fx:[o?.fx||null,null,null],...(o?.len?{len:o.len}:{})}; pr.phrases[0]=ph; pr.chains[0]=Array.from({length:16},(_,i)=>i?{p:null,t:0}:{p:0,t:0}); pr.song[0][0]=0; migrateProject(pr);
 const t=performance.now(); const r=await renderAudio(pr,{raw:true,sampleRate:48000}); const ms=performance.now()-t; const ch=r.channels??r.raw??r; const keys=Object.keys(r); let c=r.ch??r.channels??r.data; if(!c&&r.buffer)c=[r.buffer.getChannelData(0)]; const x=c?c[0]:null; let s=''; if(x){const b=new Uint8Array(new Int16Array(Array.from(x,v=>Math.max(-32768,Math.min(32767,v*32767)))).buffer); for(let i=0;i<b.length;i+=8192)s+=String.fromCharCode(...b.subarray(i,i+8192));} return {keys,ms,error:r.error,b:btoa(s)}; }'''
def run(jobs,out):
    httpd,base=serve()
    with sync_playwright() as pw:
        b=pw.chromium.launch(); pg=b.new_page(); logs=[]; pg.on('console',lambda m:logs.append(m.text)); pg.on('pageerror',lambda e:logs.append('ERR '+str(e))); pg.goto(f'{base}/index.html?demo&test'); pg.wait_for_function('window.groovebox')
        for name,j in jobs:
            r=pg.evaluate(JS,j); x=np.frombuffer(base64.b64decode(r['b']),np.int16); print(name,r['keys'][:8],'ms',round(r['ms']),'s',len(x)/48000,'peak',np.abs(x).max() if len(x) else None,'rms',round(float(np.sqrt((x/32767.)**2).mean()),4) if len(x) else None, r.get('error'))
            if len(x): w=wave.open(f'{out}/{name}.wav','wb'); w.setparams((1,2,48000,0,'NONE','')); w.writeframes(x.tobytes()); w.close()
        print([l for l in logs if 'favicon' not in l][:8]); b.close()
if __name__=='__main__':
    run([('p_sing',dict(text='I feel alive tonight.',p={},bpm=100,steps=[(0,60),(4,62),(6,64),(8,67),(12,64),(14,62,{'fx':{'c':'GLD','a':20}})],len=16)),('p_speak',dict(text='Hello, how are you today?',p={'mode':0},bpm=100,steps=[(0,60)],len=16)),('p_rap',dict(text='The world keeps moving, even when I stand still.',p={'mode':1},bpm=90,steps=[(0,60)],len=64))],'out')
