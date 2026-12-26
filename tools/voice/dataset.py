"""all recordings of a speaker -> frames with labels. Stops become two parts: closure (Pc) and burst (P). dia/<sid>_ds.npz"""
import sys,pickle,glob,numpy as np
import analyse as A
from analyse import *
VO=VOW|DI
def refine(d,b,lo,hi,sig=2.6):   # the frame near b where the spectrum changes most
    a,z=max(lo,int(b)-6),min(hi,int(b)+7)
    if z<=a: return int(np.clip(b,lo,hi))
    t=np.arange(a,z); return int(t[(d[a:z]*np.exp(-.5*((t-b)/sig)**2)).argmax()])
def job(o):
    ph,coda,pcm,seg,lo,hi,style=o; y=pcm.astype(float)/32767; f,s=f0fast(y,SR,110,lo=lo,hi=hi); xh=sosfiltfilt(hp,y); st=[x[1] for x in seg]+[len(y)/SR]; n=int((len(y)/SR-.012)/FR); T=np.arange(n)*FR; F=f[np.clip(np.round(T*200).astype(int),0,len(f)-1)].copy()
    idx=[i for i,p in enumerate(ph) if p not in ' ,.?']; name=lambda p:'AX' if p=='AH0' else p.rstrip('012')
    span=[(st[i], st[idx[k+1]] if k+1<len(idx) and not any(q in ',.?' for q in ph[i+1:idx[k+1]]) else st[i+1]) for k,i in enumerate(idx)]
    rel={k:release(xh,span[k][0]-.03,max(span[k][0]+.02,span[k][1]-.004)) for k,i in enumerate(idx) if name(ph[i]) in STOP}; R=np.array(list(rel.values())+[-9.])
    for q in range(1,n-1):
        if (F[q-1]>0)==(F[q+1]>0)!=(F[q]>0): F[q]=F[q-1]
    E=np.zeros((n,K),np.float32); Ap=np.ones((n,5),np.float32)
    for q in range(n):
        t=T[q]; ff=F[q]; win=ff if ff>0 else 420. if (np.abs(t-R-.009)<.021).any() else 200.; E[q]=B@envelope(y,SR,t,win)*.5
        if ff>0: h=int(2*SR/ff); c=int(t*SR); a=max(0,c-h); z=min(len(y),c+h); Ap[q]=apfast(np.abs(np.fft.rfft(y[a:z]*np.hanning(z-a),4096))**2,ff)
    X=np.maximum(E,-10); d=np.zeros(n); d[1:-1]=np.sqrt(((X[2:,:38]-X[:-2,:38])**2).mean(1)); v=F>0
    lab=[];bd=[]; prev=0; lev2=np.log(rms(sosfiltfilt(mid,y),110,330)+1e-4)
    for k,i in enumerate(idx):
        x=name(ph[i]); a=span[k][0]*200; word=int(k==0 or any(q in ' ,.?' for q in ph[idx[k-1]+1:i])); pause=k==0 or any(q in ',.?' for q in ph[idx[k-1]+1:i]); stress=int(ph[i][-1]) if ph[i][-1] in '012' else 0
        if pause: # silence before: from the end of the last sound to where this one is heard
            if k: lab.append(('_',0,0,0)); bd.append(int(np.clip(span[k-1][1]*200,prev+1,n-2))); prev=bd[-1]
            else: lab.append(('_',0,0,0)); bd.append(0); prev=0
            lev=X[:,4:36].mean(1); a0=int(a); w=[q for q in range(max(prev+1,a0-6),min(n-1,a0+14)) if lev[q]>-7.2]; b=w[0] if w else a0
        elif x in VO and name(ph[idx[k-1]]) in UNV and v[int(max(0,a-4)):int(a+16)].any(): # voicing begins
            b=int(max(0,a-4))+int(np.argmax(v[int(max(0,a-4)):int(a+16)]))
        else: b=refine(d,a,prev+1,n-2)
        b=int(np.clip(b,prev+1,n-2)); cd=int(coda[i])
        if x in STOP:
            r=int(np.clip(round(rel[k]*200),prev+3,n-3)); w0=max(prev+1,r-30); L2=lev2[w0:r]
            if not pause and len(L2)>4 and L2.max()-L2.min()>.7:
                th=L2.min()+.42*(L2.max()-L2.min()); q=np.where(L2>th)[0]; b=w0+int(q[-1])+1
            else: b=max(prev+1,min(b,r-6 if pause or r-prev>9 else r-(r-prev)//2))
            b=int(np.clip(b,prev+1,r-1)); lab.append((x+'c',stress,cd,word)); bd.append(b); lab.append((x,stress,cd,0)); bd.append(r); prev=r
        else: lab.append((x,stress,cd,word)); bd.append(b); prev=b
    e=int(np.clip(span[-1][1]*200+4,prev+1,n-1)); lab.append(('_',0,0,0)); bd.append(e); bd.append(n)
    lf=np.where(v,np.log2(np.maximum(F,1)),0); 
    return E,Ap,v,lf.astype(np.float32),lab,bd,style
if __name__=='__main__':
    sid=sys.argv[1]; lo,hi=(65,260) if sid=='27' else (110,400); J=[]
    for f in sorted(glob.glob(f'dia/{sid}_*.syn')):
        D=pickle.load(open(f,'rb')); s=f.endswith('_s.syn')
        for o in D:
            if s: ph,coda,pcm,seg=o; J.append((ph,coda,pcm,seg,lo,hi,0))
            else:
                ph,where,pcm,seg=o; coda=[0]*len(ph)   # carriers: a consonant before a word end closes its syllable
                for i,p in enumerate(ph):
                    if p not in ' ,.' and p[-1] not in '012' and i+1<len(ph) and ph[i+1] in ' ,.' and i and ph[i-1] not in ' ,.': coda[i]=1
                    if p not in ' ,.' and p[-1] not in '012' and i+2<len(ph) and ph[i+1] not in ' ,.' and ph[i+1][-1] not in '012' and ph[i+2] in ' ,.': coda[i]=1
                J.append((ph,coda,pcm,seg,lo,hi,1))
    print(len(J),'recordings',flush=True)
    with Pool(2) as p: R=p.map(job,J,chunksize=6)
    pickle.dump(R,open(f'dia/{sid}_ds.pkl','wb')); print(sum(len(r[0]) for r in R),'frames',len(set(l[0] for r in R for l in r[4])),'labels')
