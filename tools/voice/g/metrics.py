"""paired measures: the same place as recorded, rebuilt and synthesised, by the old and the new engine"""
import numpy as np,wave,sys,glob; from scipy.fft import dct; from judge import spk,human,dns; from ladder import clips,clip
SR=48000
def rd(f): w=wave.open(f); return np.frombuffer(w.readframes(w.getnframes()),np.int16).astype(float)/32768
def st(x,n,h): F=np.lib.stride_tricks.sliding_window_view(np.pad(x,n//2),n)[::h]; return np.abs(np.fft.rfft(F*np.hanning(n)))+1e-6
mel=lambda f:1127*np.log(1+f/700)
def mbank(n,nb=40,lo=60,hi=16000): f=np.fft.rfftfreq(n,1/SR); e=np.linspace(mel(lo),mel(hi),nb+2); m=mel(f); return np.array([np.clip(np.minimum((m-e[i])/(e[i+1]-e[i]),(e[i+2]-m)/(e[i+2]-e[i+1])),0,None) for i in range(nb)])
B=mbank(2048)
def lag(x,y): # samples y lies behind x, up to 20 ms
    e=lambda z:np.convolve(np.abs(z),np.ones(96)/96,'same')[::24]; a,b=e(x),e(y); n=min(len(a),len(b)); a,b=a[:n]-a[:n].mean(),b[:n]-b[:n].mean(); r=[(a[max(0,-k):n-max(0,k)]*b[max(0,k):n-max(0,-k)]).sum() for k in range(-40,41)]; return (int(np.argmax(r))-40)*24
def cpp(x): # cepstral peak prominence, dB, median of the voiced frames
    F=np.lib.stride_tricks.sliding_window_view(x,4096)[::960]; e=(F**2).mean(1); F=F[e>np.percentile(e,60)]; L=20*np.log10(np.abs(np.fft.rfft(F*np.hanning(4096)))+1e-6); c=np.abs(np.fft.irfft(L))[:,:2048]; c=20*np.log10(c+1e-6); q=np.arange(2048)/SR; k=(q>1/700)&(q<1/70); o=[]
    for r in c: p=np.polyfit(q[k],r[k],1); d=r[k]-np.polyval(p,q[k]); o.append(d.max())
    return float(np.median(o))
def modspec(M): z=M-M.mean(0); S=np.abs(np.fft.rfft(z*np.hanning(len(z))[:,None],axis=0))**2; f=np.fft.rfftfreq(len(z),.005); return np.array([10*np.log10(S[(f>=a)&(f<b)].mean()+1e-9) for a,b in ((.5,2),(2,4),(4,8),(8,16),(16,32),(32,64))])
def pair(x,y):
    y=y*np.sqrt((x**2).mean()/(y**2).mean()); k=lag(x,y); n=min(len(x),len(y)); 
    if k>0: x,y=x[:n-k],y[k:n]
    elif k<0: x,y=x[-k:n],y[:n+k]
    else: x,y=x[:n],y[:n]
    mr=[]
    for a,h in ((512,128),(1024,256),(2048,512)): X,Y=st(x,a,h),st(y,a,h); mr.append(np.linalg.norm(X-Y)/np.linalg.norm(X)+np.abs(np.log(X)-np.log(Y)).mean())
    X,Y=st(x,2048,240)@B.T,st(y,2048,240)@B.T; e=X.sum(1); on=e>np.percentile(e,95)*.03; LX,LY=20*np.log10(X[on]),20*np.log10(Y[on]); d=LX-LY; d=d-np.median(d); cx,cy=dct(LX/8.686,axis=1,norm='ortho')[:,1:25],dct(LY/8.686,axis=1,norm='ortho')[:,1:25]
    fl=lambda M:np.abs(np.diff(20*np.log10(M),axis=0))[on[1:]].mean(); ms=lambda M:modspec(20*np.log10(M))
    return dict(MRSTFT=np.mean(mr),MCD=4.343*np.sqrt(2*((cx-cy)**2).sum(1)).mean()/np.sqrt(40/2)*np.sqrt(2),LSD=np.sqrt((d**2).mean(1)).mean(),flux=fl(Y)/fl(X),CPP=cpp(y)-cpp(x),movement=np.abs(ms(Y)-ms(X)).mean(),voice=float(spk(x,SR)@spk(y,SR)))
if __name__=='__main__':
    C=clips()[0]; X=[clip(f,a,b) for _,f,a,b in C]; R={}
    for name,pat in [a.split('=') for a in sys.argv[1:]]:
        for i,x in enumerate(X): y=rd(glob.glob(pat.replace('#',str(i)))[0]); r=pair(x,y); h=human(y,SR); r['judge']=h['margin']; r['mos']=dns(y,SR)[2]; R.setdefault(name,[]).append(r)
        print(f'{name:34s}',{k:round(float(np.mean([q[k] for q in R[name]])),2) for k in R[name][0]},flush=True)
