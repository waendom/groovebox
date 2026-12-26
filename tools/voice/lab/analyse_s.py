"""fluent word chains (dia/<sid>_s.syn) -> many examples of every pair of sounds: dia/<sid>_s.inst {(A,B): [dict, …]}"""
import os,sys; HERE=os.path.dirname(os.path.abspath(__file__)); ROOT=os.path.join(HERE,'../../..'); sys.path[:0]=[HERE,os.path.join(HERE,'..'),os.path.join(HERE,'../g2p')]
import sys,pickle,numpy as np,collections
import analyse as A
from analyse import *
def job(o):
    ph,coda,pcm,seg,lo,hi=o; y=pcm.astype(float)/32767; f,s=f0fast(y,SR,110,lo=lo,hi=hi); xh=sosfiltfilt(hp,y); xm=sosfiltfilt(mid,y); em=np.log(rms(xm,110,440)+1e-4); st=[x[1] for x in seg]+[len(y)/SR]; T=np.arange(0,len(y)/SR-.012,FR)
    F=f[np.clip(np.round(T*200).astype(int),0,len(f)-1)]
    # bursts want short windows: where a stop opens
    idx=[i for i,p in enumerate(ph) if p not in ' .?']; name=lambda p:'AX' if p=='AH0' else p.rstrip('012'); rel=[]
    span=[]
    for n,i in enumerate(idx):
        a=st[i]; b=st[idx[n+1]] if n+1<len(idx) else st[i+1]; span.append((a,b)); 
        if name(ph[i]) in STOP: rel.append(release(xh,a-.03,max(a+.02,b-.004)))
        else: rel.append(None)
    R=np.array([r for r in rel if r]+[-9]); E=np.zeros((len(T),K),np.float32); Ap=np.ones((len(T),5),np.float32)
    for q,t in enumerate(T):
        ff=F[q]; win=ff if ff>0 else 420. if (np.abs(t-R-.009)<.021).any() else 200.; E[q]=B@envelope(y,SR,t,win)*.5
        if ff>0: h=int(2*SR/ff); c=int(t*SR); a=max(0,c-h); z=min(len(y),c+h); Ap[q]=apfast(np.abs(np.fft.rfft(y[a:z]*np.hanning(z-a),4096))**2,ff)
    d=np.pad(np.abs(np.diff(E[:,2:34],axis=0)).mean(1),1,mode='edge'); d=(d[1:]+d[:-1])/2; cut=[]
    for n,i in enumerate(idx):
        x=name(ph[i]); a,b=span[n]
        if x in STOP: cut.append(max(0,int(round((rel[n]-.004)*200)))); continue
        c=a+(b-a)*(.3 if x in DI else .45); w=min(.03,.35*(b-a)+.012); q0,q1=max(1,int((a-.3*w)*200)),min(len(T)-1,int((b+(0 if x in DI else .5*w))*200)+1)
        if q1-q0<3 or x not in A.MID: cut.append(int(c*200)); continue
        t=T[q0:q1]; cut.append(q0+int((np.abs(E[q0:q1,:38]-A.MID[x][:38]).mean(1)+.7*d[q0:q1]+.55*np.abs(t-c)/(b-a+.03)).argmin()))
    out=[]
    for n in range(len(idx)-1):
        i,j=idx[n],idx[n+1]; a,b=cut[n],cut[n+1]; A_,B_=name(ph[i]),name(ph[j])
        if b-a<3 or b-a>90: continue
        m=int(np.clip(round(span[n+1][0]*200)-a,0,b-a)); on=-1
        if B_ in VOW or B_ in DI:
            a1=span[n+1][0]; k0,k1=int(max(a*.005,a1-.05)*200),int(min(b*.005,a1+.07)*200)+1; k1=min(k1,len(em)-3); g=em[k0+2:k1+2]-em[k0:k1]; t=(k0+1+int(g.argmax()))/200 if len(g) else a1
            if A_ in UNV:
                v=[u for u in range(a,b+1) if F[u]>0 and F[min(len(F)-1,u+1)]>0]
                if v: t=v[0]/200+.004
            if A_ in VOW or A_ in DI: t=a1
            on=int(np.clip(round(t*200)-a,0,b-a))
        stress=min([ph[q][-1]!='0' or name(ph[q])=='AX' for q in (i,j) if ph[q][-1] in '012'] or [True])
        out.append(((A_,B_+('.' if coda[j] and (A_ in VOW or A_ in DI) else '')),dict(S=E[a:b+1].copy(),ap=Ap[a:b+1].copy(),v=F[a:b+1]>0,f0=F[a:b+1].astype(np.float32),m=m,on=on,dt=FR,full=bool(stress))))
    return out
if __name__=='__main__':
    sid=sys.argv[1]; D=pickle.load(open(f'dia/{sid}_s.syn','rb')); lo,hi=(65,260) if sid=='27' else (110,400); A.MID=pickle.load(open(f'dia/{sid}_mid.pkl','rb')); I=collections.defaultdict(list)
    with Pool(2) as p:
        for r in p.imap_unordered(job,[o+(lo,hi) for o in D],chunksize=4):
            for k,v in r: I[k].append(v)
    pickle.dump(dict(I),open(f'dia/{sid}_s.inst','wb')); print(len(I),'pairs',sum(map(len,I.values())),'examples')
