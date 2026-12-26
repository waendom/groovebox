"""recordings (dia/<sid>_<take>.syn) -> pairs of sounds as frames: dia/<sid>_<take>.pkl  {(A,B): dict(S: n x 44 log amplitude, ap: n x 5, v: n voiced, f0: n, m: boundary frame, on: vowel onset frame or -1, q: score)}"""
import sys,pickle,numpy as np
from dsp import envelope
from fast import f0fast,apfast
from scipy.signal import butter,sosfiltfilt
from multiprocessing import Pool
SR=22050; FR=.005; K=44; TOP=11025
mel=lambda f:1127*np.log(1+f/700); hz=lambda m:700*(np.exp(m/1127)-1)
grid=hz(mel(TOP)*np.arange(K)/(K-1)); bins=np.arange(513)*SR/1024
B=np.zeros((K,513))
for i,g in enumerate(grid):
    l=grid[i-1] if i else -50; r=grid[i+1] if i<K-1 else TOP+400; l=min(l,g-24); r=max(r,g+24)
    B[i]=np.clip(np.minimum((bins-l)/(g-l),(r-bins)/(r-g)),0,None)
B/=B.sum(1,keepdims=True)
VOW=set('AA AE AH AO EH ER IH IY UH UW AX'.split()); DI=set('AW AY EY OW OY'.split()); STOP=set('P T K B D G CH JH'.split()); UNV=set('P T K CH F TH S SH HH'.split())
hp=butter(2,1500,'highpass',fs=SR,output='sos'); mid=butter(2,[300,3500],'bandpass',fs=SR,output='sos')
def rms(x,step,w): # level every `step` samples in windows of w
    c=np.concatenate([[0],np.cumsum(x*x)]); i=np.arange(0,len(x),step); a=np.clip(i-w//2,0,len(x)); b=np.clip(i+w//2,0,len(x)); return np.sqrt((c[b]-c[a])/np.maximum(1,b-a)+1e-12)
def release(xh,a,b): # moment a closure opens, seconds: the last quiet place before the sound, then the first steep rise; window a..b
    st=int(.001*SR); a=max(0,a); e=np.log(rms(xh[int(a*SR):int(b*SR)],st,int(.004*SR))+1e-4)
    if len(e)<10: return (a+b)/2
    lo,hi=e.min(),e[int(e.argmin()):].max()
    if hi-lo<.7: return a+.6*(b-a)
    low=np.where(e<lo+.3*(hi-lo))[0]; up=np.where(e>lo+.62*(hi-lo))[0]
    # the first loud place that has a quiet place before it
    for u in up:
        q=low[low<u]
        if len(q): 
            k=q[-1]; d=e[k+1:u+1]-e[k:u]; return a+(k+int(d.argmax()))*st/SR
    return a+int(e.argmin())*st/SR
MID=None
def job(o):
    ph,where,pcm,seg,lo,hi=o; y=pcm.astype(float)/32767; f,s=f0fast(y,SR,110,lo=lo,hi=hi); st=[x[1] for x in seg]+[len(y)/SR]; xh=sosfiltfilt(hp,y); xm=sosfiltfilt(mid,y); out=[]
    em=np.log(rms(xm,110,440)+1e-4)
    def frames(ts,sharp=()):
        E=[];A=[];V=[];F=[]
        for t in ts:
            k=min(len(f)-1,max(0,int(round(t*200)))); ff=f[k]; win=ff if ff>0 else 200.
            if ff<=0 and any(-.012<t-r<.03 for r in sharp): win=420.
            e=envelope(y,SR,t,win); E.append(B@e*.5); V.append(ff>0); F.append(ff)
            if ff>0:
                h=int(2*SR/ff); c=int(t*SR); a=max(0,c-h); z=min(len(y),c+h); A.append(apfast(np.abs(np.fft.rfft(y[a:z]*np.hanning(z-a),4096))**2,ff))
            else: A.append(np.ones(5))
        return np.array(E,np.float32),np.array(A,np.float32),np.array(V),np.array(F,np.float32)
    def cut(x,a,b): # the middle of a sound, where two pieces are joined
        if x not in STOP and MID and x in MID:
            c=a+(b-a)*(.3 if x in DI else .45); w=min(.03,.35*(b-a)+.012); ts=np.arange(max(.005,a-.3*w),b+w*(.0 if x in DI else .5)+.0025,.005)
            if len(ts)>3:
                E=frames(ts)[0]; d=np.pad(np.abs(np.diff(E[:,2:34],axis=0)).mean(1),1,mode='edge'); d=(d[1:]+d[:-1])/2; q=np.abs(E[:,:38]-MID[x][:38]).mean(1); return float(ts[int((q+.7*d+.55*np.abs(ts-c)/(b-a+.03)).argmin())])
        if x in STOP: return release(xh,a-.03,max(a+.02,b-.004))-.003
        if x in VOW or x in DI:
            p,q=(.18,.42) if x in DI else (.3,.65)
            if b-a<.05: a-=.012; p,q=.15,.85
            ts=np.arange(a+p*(b-a),a+q*(b-a)+.0025,.005)
            if len(ts)<3: return (a+b)/2 if x in VOW else a+.3*(b-a)
            E=frames(ts)[0][:,4:32]; l=E.mean(1); d=np.abs(np.diff(E,axis=0)).sum(1); d=np.pad(d,1,mode='edge'); d=(d[1:]+d[:-1])/2+6*(l.max()-l); return float(ts[int(d.argmin())])
        return (a+b)/2
    for key,b,i,n in where:
        A_,B_=key[0],key[1].rstrip('.')
        if i==-1 and b==0:
            a0,a1,a2=0,st[0],st[1]; lo_=np.log(rms(y,110,330)+1e-4); u=np.where(lo_>-7.2)[0]; a1=max(.01,min(a1,u[0]/200 if len(u) else a1)); ca=max(0,a1-.01); cb=cut(B_,st[0],a2); cb=max(cb,ca+.015)
        elif i==-1:
            a0,a1,a2=max(0,st[b]-.10),st[b],st[b+1]; k0,k1=int(a0*200),max(int(a0*200)+2,int((a1+(.0 if B_ in STOP else .03))*200)); lo_=np.log(rms(y,110,330)+1e-4)[k0:k1]; ca=(k0+len(lo_)-1-int(lo_[::-1].argmin()))/200; cb=cut(B_,a1,a2); a1=max(a1,ca+.005)
        elif i==-2 and b+n+1>=len(ph):
            a0,a1=st[b+n-1],st[b+n]; ca=cut(A_,a0,a1); lo_=np.log(rms(y,110,330)+1e-4); u=np.where(lo_>-7.6)[0]; cb=min(len(y)/SR-.01,max(ca+.03,min((u[-1]+3)/200,a1+.2))); a2=cb; a1=min(a1,cb-.005)
        elif i==-2: a0,a1=st[b+n-1],st[b+n]; ca=cut(A_,a0,a1); nx=st[b+n+1] if b+n+1<len(ph) else len(y)/SR-.01; k0=int(max(ca+.03,a1-.03)*200); k1=max(k0+2,int((nx+.03)*200)); lo_=np.log(rms(y,110,330)+1e-4)[k0:k1]; cb=(k0+int(lo_.argmin()))/200; a2=cb; a1=min(a1,cb-.005)
        else:
            ia=b+i; ib=ia+1
            while ph[ib]==' ': ib+=1
            a0,a1,a2=st[ia],st[ib],st[ib+1]; ca=cut(A_,a0,a1); cb=cut(B_,a1,a2)
        if cb-ca<.012: cb=ca+.012
        nfr=max(3,int(round((cb-ca)/FR))+1); ts=np.linspace(ca,cb,nfr); rel=[]
        if A_ in STOP: rel.append(ca+.004)
        E,A,V,F=frames(ts,rel); m=int(np.clip(round((a1-ca)/(cb-ca)*(nfr-1)),0,nfr-1)); on=-1
        if B_ in VOW or B_ in DI:   # where the vowel begins for the ear
            k0,k1=int(max(ca,a1-.05)*200),int(min(cb,a1+.07)*200)+1; d=em[k0+2:k1+2]-em[k0:k1] if k1+2<=len(em) else np.array([0.]); t=(k0+1+int(d.argmax()))/200 if len(d) else a1
            if A_ in UNV and i!=-1:
                w=[u for u in range(int(ca*200),int(cb*200)+1) if u<len(f) and f[u]>0 and (u+1>=len(f) or f[u+1]>0)]
                if w: t=w[0]/200+.004
            if A_ in VOW or A_ in DI: t=a1
            on=int(np.clip(round((t-ca)/(cb-ca)*(nfr-1)),0,nfr-1))
        out.append((key,dict(S=E,ap=A,v=V,f0=F,m=m,on=on,dt=(cb-ca)/(nfr-1))))
    return out
if __name__=='__main__':
    sid,take=sys.argv[1],sys.argv[2]; D=pickle.load(open(f'dia/{sid}_{take}.syn','rb')); lo,hi=(65,260) if sid=='27' else (120,400)
    import os
    f=f'dia/{sid}_mid.pkl'
    if os.path.exists(f): MID=pickle.load(open(f,'rb')); print('templates')
    with Pool(2) as p: R=p.map(job,[o+(lo,hi) for o in D],chunksize=8)
    db={k:v for r in R for k,v in r}; pickle.dump(db,open(f'dia/{sid}_{take}.pkl','wb')); n=[len(v['S']) for v in db.values()]; print(len(db),'pairs, frames',sum(n),'mean',np.mean(n)*5,'ms')
