import json,subprocess,os,re
from ladder import *
VOW=set('aa ae ah ao aw ax ay eh er ey ih iy ow oy uh uw'.split()); F_='/home/claude/singer-f'
def lab(f): return [(int(a)/1e7,int(b)/1e7,c) for a,b,c in (l.split() for l in open(f) if len(l.split())==3)]
def norm(p): p=p.split('/')[-1]; return {'cl':'_','vf':'_','AP':'_','SP':'_','EP':'_','exh':'_','GS':'_','mlem':'_','hx':'HH','axh':'_','en':'N','MM':'M','Th':'TH'}.get(p,p.upper())
def units(L,a,b):
    u=[]
    for s,e,p in L:
        s,e=max(s,a),min(e,b)
        if e-s<.004: continue
        u.append(dict(id=norm(p),ms=1000*(e-s),shut=0,stress=1 if p in VOW else 0,coda=False,word=False))
    ST={'P':.65,'T':.6,'K':.6,'B':.75,'D':.75,'G':.7,'CH':.4,'JH':.4}
    for q in u:
        if q['id'] in ST: q['shut']=q['ms']*ST[q['id']]
    return u
def phrases(L,a,b,f0):
    out=[]; cur=None
    def flush():
        nonlocal cur
        if cur and cur['vowels']: out.append(cur)
        cur=None
    for s,e,p in L:
        if s<a or e>b: continue
        n=norm(p)
        if n=='_': 
            if e-s>.09 or p in('SP','AP','EP'): flush()
            continue
        if cur is None: cur=dict(ph=[],vowels=[],end=e-a)
        cur['end']=e-a
        if p in VOW:
            k=slice(int((s-a)*200),max(int((s-a)*200)+1,int((e-a)*200))); f=f0[k]; f=f[f>0]; hz=np.median(f) if len(f) else 200.; cur['vowels'].append(dict(t=s-a,note=float(69+12*np.log2(hz/440)))); cur['ph'].append(n+'1')
        else: cur['ph'].append(n)
    flush()
    for c in out: c['text']='['+' '.join(c.pop('ph'))+']'
    return out
def run(job,root=F_):
    json.dump(job,open('job.json','w')); r=subprocess.run(['node','feed.mjs',root,'job.json','o.f32'],capture_output=True,text=True)
    if r.returncode or r.stderr.strip(): print(r.stderr[:600])
    return np.fromfile('o.f32',np.float32).astype(float)
def share(t): # hiss in five bands, from the clean analysis
    tone=2*t.E+np.log(1/ (t.g[:,None]) *SR/4); ns=2*t.N; q=1/(1+np.exp(tone-ns)); C=[500,1500,3000,5500,9000]; A=np.array([np.interp(C,FQ,r) for r in q]); return np.where(t.a.v[:,None],A,1.)
def bands22(x,f): # exactly as the engine's own data was made
    from analyse import envelope,B
    y=resample_poly(x,147,320); n=len(f); return np.array([B@envelope(y,22050,min(k*.005,len(y)/22050-.001),f[k] if f[k]>0 else 200.)*.5 for k in range(n)])
if __name__=='__main__':
    C,k=clips(); R={}
    for q,(n,f,a,b) in enumerate(C):
        x=clip(f,a,b); t=Take(x,*((60,600) if n=='acv' else (120,1000))); L=lab(f.replace('/wav/','/lab/').replace('.wav','.lab')); voice=2 if n=='acv' else 0; f0=t.g.tolist(); base=dict(len=len(x),n=len(x),f0=f0,voice=voice); fr=t.a.f; o={}
        S=bands22(x,fr); o['core, ideal data']=run(dict(base,mode='ideal',S=S.ravel().tolist(),A=share(t).ravel().tolist(),V=t.V.tolist()) | dict(n=len(S)))
        o['core, ideal, no hiss']=run(dict(base,mode='ideal',S=S.ravel().tolist(),A=(share(t)*(1-t.V[:,None])).ravel().tolist(),V=t.V.tolist()) | dict(n=len(S)))
        u=units(L,a,b); u[0]['ms']+=0
        o['mouth F, real time+pitch']=run(dict(base,mode='mouth',units=u,n=len(x)))
        o['mouth F + colour']=run(dict(base,mode='mouth',units=u,n=len(x),tidy=True))
        ph=phrases(L,a,b,fr); o['all of F, real pitch']=run(dict(base,mode='all',phrases=ph,real=True)); o['all of F, notes']=run(dict(base,mode='all',phrases=ph))
        # its spectrum, but the recording's loudness over time
        for m in ('mouth F, real time+pitch','all of F, real pitch'):
            y=o[m][:len(x)]; y=np.pad(y,(0,len(x)-len(y))); ev=lambda z:np.sqrt(np.convolve(z*z,np.hanning(1441)/720,'same')+1e-9); o[m+' + real loudness']=y*np.minimum(ev(x)/ev(y),30)
        for m,y in o.items(): 
            y=np.nan_to_num(y); y=y/np.sqrt((y**2).mean()+1e-12)*.06; R.setdefault(m,[]).append((human(y,SR),dns(y,SR))); wavw(f"lad/{q}_{m.replace(' ','_').replace(',','').replace('+','')}.wav",y*2)
    for m,r in R.items(): print(f'{m:40s} margin {np.mean([h["margin"] for h,_ in r]):5.2f}  synthetic {np.mean([max(h["synsing"],h["synsp"]) for h,_ in r]):.3f}  sing {np.mean([max(h["sing"],h["mf"]) for h,_ in r]):.2f}  dnsmos {np.mean([d for _,d in r],0).round(2)}   per clip',[round(h['margin'],1) for h,_ in r],flush=True)
