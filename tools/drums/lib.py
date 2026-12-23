# measuring recordings: bands over time, partials, distances
import os, sys; HERE=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0,HERE)
import numpy as np, subprocess, os, json, scipy.signal as sg, scipy.linalg as sl
SR = 48000
R = os.environ.get('DRUM_REFS',HERE+'/refs')+'/'
def load(path, secs=8):
    p = path if path.startswith('/') else R + path
    c = subprocess.run(['ffmpeg','-v','error','-i',p,'-t',str(secs),'-ar',str(SR),'-ac','2','-f','f32le','-'],capture_output=True)
    a = np.frombuffer(c.stdout, dtype=np.float32).reshape(-1,2).astype(np.float64)
    if not len(a): raise Exception('empty '+p+c.stderr.decode()[:200])
    return a
NB = 14
BF = 180*2**(np.arange(NB)/2)
SOS = [sg.butter(2,[f*2**-.25, min(f*2**.25, SR*.49)],'band',fs=SR,output='sos') for f in BF]
EDGE = np.array([0,1,2,3.2,4.6,6.5,9,12.5,17,23,31,42,56,75,100,133,177,235,310,410,545,720,950,1260,1660,2200,2900,3800])/1000
def onset(m, thr=-34):
    e = np.abs(m); pk = e.max(); i = int(np.argmax(e > pk*10**(thr/20)))
    return max(0, i-24)
def bands(m, edges=EDGE, lead=0):
    """energy (dB, mean power) of 14 half octaves in frames; m starts at the onset"""
    n = len(m); out = np.full((NB,len(edges)-1), -140.)
    for b,s in enumerate(SOS):
        y = sg.sosfilt(s, m)**2; c = np.concatenate([[0],np.cumsum(y)])
        for k in range(len(edges)-1):
            a,z = int(edges[k]*SR), int(edges[k+1]*SR)
            if a >= n: break
            z = min(z,n); out[b,k] = 10*np.log10((c[z]-c[a])/(z-a)+1e-14)
    return out
# independent yardstick, not used in the fit: mel spectrograms with two windows, dB difference where one of both is loud enough to matter
def mel(m, n, hop, nm):
    f = np.arange(n//2+1)*SR/n; M = lambda x: 2595*np.log10(1+x/700); I = lambda x: 700*(10**(x/2595)-1)
    c = I(np.linspace(M(30),M(18000),nm+2)); fb = np.maximum(0,np.minimum((f[None]-c[:-2,None])/(c[1:-1,None]-c[:-2,None]),(c[2:,None]-f[None])/(c[2:,None]-c[1:-1,None])))
    fb /= np.maximum(fb.sum(1,keepdims=True),1e-9)
    w = np.hanning(n); x = np.concatenate([np.zeros(n//2),m,np.zeros(n)]); k = max(1,(len(m)-n//4)//hop)
    fr = np.lib.stride_tricks.sliding_window_view(x,n)[::hop][:k]*w
    return 10*np.log10(np.abs(np.fft.rfft(fr,axis=1))**2@fb.T/(w@w)+1e-14).T
def dist(a, b, secs=1.6, floor=55):
    """mean dB difference after matching the loudness; cells louder than floor dB under the loudest one"""
    secs=min(secs,max(.03,len(a)/SR)); n = int(secs*SR); fit = lambda x: np.concatenate([x[:n],np.zeros(max(0,n-len(x)))]); a,b = fit(a),fit(b); t=0
    for N,h,nm in ((512,96,40),(2048,384,64)):
        A,B = mel(a,N,h,nm),mel(b,N,h,nm); top=max(A.max(),B.max())
        # loudness: where both are loud
        g = 10*np.log10((10**(A/10)).sum()/(10**(B/10)).sum()); B=B+g; fl = A.max()-floor
        A,B = np.maximum(A,fl),np.maximum(B,fl); w = ((A>fl)|(B>fl))*1.0; wt = 10**((np.maximum(A,B)-A.max())/60)*w
        t += (np.abs(A-B)*wt).sum()/wt.sum()/2
    return t
KB = sg.tf2sos([1.53512485958697,-2.69169618940638,1.19839281085285],[1,-1.69065929318241,.73248077421585])
KH = sg.tf2sos([1,-2,1],[1,-1.99004745483398,.99007225036621])
def lu(x):
    e=0
    for c in np.atleast_2d(x.T if x.ndim>1 else np.stack([x,x])): y=sg.sosfilt(KH,sg.sosfilt(KB,c[:int(.4*SR)])); e+=(y**2).sum()
    return -.691+10*np.log10(e/(.4*SR)+1e-12)
def esprit(x, order, L=None):
    N=len(x); L=L or N//2; H=sl.hankel(x[:L],x[L-1:]); U,s,_=np.linalg.svd(H,full_matrices=False); return U,s
def partials(m, t0, t1, fmin, fmax, width=None, top=40, want=8, near=None):
    """damped partials between t0 and t1 s after the onset: [f, dB at the onset (peak), T60, phase]"""
    x = m[int(t0*SR):int(t1*SR)]
    out=[]; W = width or 240.; fc=fmin+W/2
    while fc-W/2 < fmax:
        fd=2*W*1.25; D=max(1,int(SR/fd)); fd=SR/D
        t=np.arange(len(x))/SR; z=x*np.exp(-2j*np.pi*fc*t); h=sg.firwin(8*D+1,W*.62,fs=SR); y=np.convolve(z,h,'full')[4*D:4*D+len(z)][::D]
        # skip the filter's own beginning
        k0=0; y=y[k0:]; N=min(len(y),420); y=y[:N]
        if N>24:
            U,s=esprit(y,0); r=s/s[0]; o=int(min(want*2,(r>10**(-38/20)).sum(),N//3)); 
            if o>0:
                Us=U[:,:o]; Z=np.linalg.eigvals(np.linalg.pinv(Us[:-1])@Us[1:]); Z=Z[np.abs(Z)<1.0005]; Z=Z[np.abs(Z)>.2]
                if len(Z):
                    V=Z[None,:]**np.arange(N)[:,None]; A=np.linalg.lstsq(V,y,rcond=None)[0]
                    for zz,a in zip(Z,A):
                        f=np.angle(zz)*fd/2/np.pi
                        if abs(f)>W/2: continue
                        d=min(-np.log(min(abs(zz),.99999))*fd, 1e4); T=6.9078/max(d,.05)
                        out.append([f+fc, 20*np.log10(2*abs(a)*np.exp(min(d*t0,12))+1e-9), T, np.angle(a)-2*np.pi*(f+fc)*t0, 2*abs(a)])
        fc+=W
    out.sort(key=lambda p:-(p[4]**2*min(p[2],1.))); return out[:top]
def tones(m, P=12, fmin=30, fmax=1500, sep=9, rel=.05, t0=.03, t1=.8, floor=48, bw=None):
    """the loudest partials one after the other: f, level at the onset (dB, peak), T60, phase. Every one found is taken out of the sound before the next is looked for"""
    n=int(t1*SR); x=np.zeros(n); k=min(n,len(m)); x[:k]=m[:k]; t=np.arange(n)/SR; out=[]; NF=1<<18
    w=np.ones(n); a0=int(t0*SR); ramp=int(.006*SR); w[:a0]=0; w[a0:a0+ramp]=np.hanning(2*ramp)[:ramp]; r=min(int(.1*SR),n//2); w[-r:]*=np.hanning(2*r)[r:]
    fr=np.fft.rfftfreq(NF,1/SR); first=None; y=x.copy(); lo,hi=int(fmin*NF/SR),int(fmax*NF/SR); mask=np.ones(len(fr)); kw=np.minimum(1,(fr/120)**.35)*np.where(fr>1500,1.25,1)
    for _ in range(P*3):
        S=np.abs(np.fft.rfft(y*w,NF))*mask*kw; i=lo+int(np.argmax(S[lo:hi])); s=S[i]; f=fr[i]
        if first is None: first=s
        if s<first*10**(-floor/20): break
        d=max(sep,rel*f); mask[(fr>f-d/2)&(fr<f+d/2)]=0
        if any(abs(f-q[0])<max(sep,rel*f) for q in out): continue
        b=bw or max(10.,min(60.,d*.9)); L=int(1.6*SR/b)|1; h=np.hanning(L+2)[1:-1]; h/=h.sum(); z=y*np.exp(-2j*np.pi*f*t); e=2*sg.fftconvolve(z,h,'same')
        a=np.abs(e); q=int(max(t0,.45*L/SR)*SR); top=a[q:].max(); u=np.arange(q,n-L//2,96); v=a[u]; ok=v>max(top*10**(-34/20),1e-9)
        # only as long as it falls
        j=np.argmax(~ok) if (~ok).any() else len(ok)
        if j<4: j=min(len(u),4)
        uu,vv=u[:j]/SR,20*np.log10(v[:j]+1e-12); W=v[:j]**.7
        if len(uu)<3: continue
        c=np.polyfit(uu,vv,1,w=np.sqrt(W)); T=60/max(-c[0],2.); T=min(max(T,.05),30.); c=[c[0],min(c[1],20*np.log10(top)+max(3.,min(9.,60/T*uu[0]*1.0)))]
        ph=np.angle(e[q]); out.append([f,float(c[1]),float(T),float(ph)]); y=y-np.real(e*np.exp(2j*np.pi*f*t))
        if len(out)>=P: break
    return out
def glide(m, f, t1=.35, bw=None):
    """how the pitch of the partial near f moves: (t, Hz)"""
    n=min(len(m),int(t1*SR)); t=np.arange(n)/SR; b=bw or f*.9; L=int(1.6*SR/b)|1; h=np.hanning(L+2)[1:-1]; h/=h.sum(); e=sg.fftconvolve(m[:n]*np.exp(-2j*np.pi*f*t),h,'same')
    p=np.unwrap(np.angle(e)); return t[::240], (f+np.gradient(p,1/SR)/2/np.pi)[::240], 20*np.log10(np.abs(e)[::240]+1e-12)

def straighten(m, lo, hi, secs=.5, f0=None):
    """a skin that is hit hard starts higher and falls: how its lowest strong tone moves, f (1 + G exp(-t/tau)). Returns the sound with the fall taken out"""
    n=min(len(m),int(secs*SR)); x=np.concatenate([m[:n],np.zeros(1<<16)])[:1<<16]; NF=1<<16; fr=np.fft.rfftfreq(NF,1/SR); w=np.minimum(1,np.arange(NF)/SR/.05)**2
    S=np.abs(np.fft.rfft(x*w*np.exp(-np.arange(NF)/SR/.4)))*(fr>lo)*(fr<hi)
    if f0 is None: f0=fr[int(np.argmax(S))]
    b=min(f0*.55,90.); t=np.arange(n)/SR; L=int(1.6*SR/b)|1; h=np.hanning(L+2)[1:-1]; h/=h.sum(); e=sg.fftconvolve(m[:n]*np.exp(-2j*np.pi*f0*t),h,'same'); f=f0+np.gradient(np.unwrap(np.angle(e)),1/SR)/2/np.pi; a=np.abs(e)
    k=slice(int(.006*SR),n-L//2,48); tt,ff,ww=t[k],f[k],a[k]**1.0; ok=ww>ww.max()*.02; tt,ff,ww=tt[ok],ff[ok],ww[ok]; best=None
    for tau in (.012,.018,.027,.04,.06,.09,.13):
        g=np.exp(-tt/tau); A=np.stack([np.ones_like(g),g],1); W=np.sqrt(ww)[:,None]; c=np.linalg.lstsq(A*W,ff*W[:,0],rcond=None)[0]; G=c[1]/c[0]; 
        G=float(np.clip(G,0,.7)); fi=(ww*ff/(1+G*g)).sum()/ww.sum(); r=(ww*np.minimum(np.abs(ff-fi*(1+G*g)),.2*f0)).sum()/ww.sum()*(1+.15*G)
        if best is None or r<best[0]: best=(r,G,tau,fi)
    _,G,tau,fi=best; t=np.arange(len(m))/SR; ph=t+G*tau*(1-np.exp(-t/tau)); return np.interp(np.arange(0,ph[-1],1/SR),ph,m),G,tau,fi

from scipy.optimize import least_squares as _ls
def down(m, fmax, secs):
    D=max(1,int(SR/(fmax*2.6))); n=int(secs*SR); x=np.zeros(n); k=min(n,len(m)); x[:k]=m[:k]
    if D>1: h=sg.firwin(20*D+1,fmax*1.12,fs=SR); x=np.convolve(x,h,'full')[10*D:10*D+n][::D]
    return x,SR/D
def basis(f,T,t): d=np.exp(-6.9078*t[:,None]/T[None]); w=2*np.pi*f[None]*t[:,None]; return np.concatenate([d*np.cos(w),d*np.sin(w)],1)
def solve(x,t,f,T,W,ridge=1e-4):
    A=basis(f,T,t)*W[:,None]; n=A.shape[1]; q=(A*A).sum(0).mean()*ridge; G=A.T@A+q*np.eye(n); c=np.linalg.solve(G,A.T@(x*W)); return c,(x*W-A@c)
def refine(m, T0, fmax, t0=.004, t1=.6, tmin=.03, tmax=3., steps=25):
    """all partials at once, least squares on the wave itself: pitches, T60, loudness and phase. T0: a first guess [f, dB, T60 ...]"""
    x,fs=down(m,fmax,t1); t=np.arange(len(x))/fs; W=np.clip(t/t0,0,1)**2; W[t<t0*.5]=0; W=W*np.exp(t/.45)**.5 # (the quiet end counts as well)
    f0=np.array([p[0] for p in T0]); L0=np.log(np.clip([p[2] for p in T0],tmin*1.05,tmax*.95)); n=len(f0); df=np.minimum(np.clip(f0*.03,4,np.maximum(14,1.6/np.exp(L0))),f0*.12); sc=np.sqrt((x*W)@(x*W))
    def res(p): return np.concatenate([solve(x,t,f0+p[:n]*df,np.exp(L0+p[n:]),W)[1]/sc,.004*p])
    r=_ls(res,np.zeros(2*n),bounds=(np.concatenate([-np.ones(n),np.log(tmin)-L0]),np.concatenate([np.ones(n),np.log(tmax)-L0])),max_nfev=steps)
    f=f0+r.x[:n]*df; T=np.exp(L0+r.x[n:]); c,e=solve(x,t,f,T,W); left=(e@e)/sc**2
    a=np.hypot(c[:n],c[n:]); ph=np.arctan2(-c[n:],c[:n]) # a cos(wt+ph)
    return f,20*np.log10(a+1e-9),T,ph,left
def weigh(m,f,T,fmax,t0,t1):
    x,fs=down(m,fmax,t1); t=np.arange(len(x))/fs; W=np.clip(t/t0,0,1)**2; W[t<t0*.5]=0; c,_=solve(x,t,np.asarray(f),np.asarray(T),W); n=len(f); return c[:n]-1j*c[n:]

def tones_at(m, F, t0=.05, t1=2., bw=None):
    """the same partials (pitches F) in another sound: [f, dB, T60, phase]"""
    n=int(t1*SR); x=np.zeros(n); k=min(n,len(m)); x[:k]=m[:k]; t=np.arange(n)/SR; out=[]; F=np.asarray(F); y=x.copy()
    order=np.argsort([-np.abs(np.dot(x*np.exp(-t*4),np.exp(-2j*np.pi*f*t))) for f in F]); res=[None]*len(F)
    for i in order:
        f=F[i]; gap=np.min(np.abs(np.delete(F,i)-f)) if len(F)>1 else 60; b=bw or float(np.clip(gap*1.2,8,60)); L=int(1.6*SR/b)|1; L=min(L,n//2|1); h=np.hanning(L+2)[1:-1]; h/=h.sum(); e=2*sg.fftconvolve(y*np.exp(-2j*np.pi*f*t),h,'same'); a=np.abs(e)
        q=int(max(t0*.3,.3*L/SR)*SR); u=np.arange(q,n-L//2,48); v=a[u]; top=v.max() if len(v) else 0
        if top<1e-8 or len(v)<6: res[i]=[f,-90.,.05,0.]; continue
        j=np.argmax(v<top*10**(-30/20)) or len(v); i0=int(np.argmax(v[:j])); uu,vv=u[i0:j]/SR,20*np.log10(v[i0:j]+1e-12)
        if len(uu)<4: uu,vv=u[:6]/SR,20*np.log10(v[:6]+1e-12)
        c=np.polyfit(uu,vv,1,w=np.sqrt(10**((vv-vv.max())/28))); T=float(np.clip(60/max(-c[0],2.),.02,30)); res[i]=[f,float(min(c[1],20*np.log10(top)+8)),T,0.]; y=y-np.real(e*np.exp(2j*np.pi*f*t))
    return res

def warp(m,G,tau): t=np.arange(len(m))/SR; ph=t+G*tau*(1-np.exp(-t/tau)); return np.interp(np.arange(0,ph[-1],1/SR),ph,m)
def fall(m, f, T, G, tau, fmax, t0, t1, gmax=.9):
    """the fall once more, now with all partials known: which one leaves the least"""
    from scipy.optimize import minimize
    x,fs=down(m,fmax,t1*1.3); t=np.arange(len(x))/fs; n=int(t1*fs); W=np.clip(t/t0,0,1)**2; W[t<t0*.5]=0; W=W*np.exp(t/.45)**.5; f=np.asarray(f); T=np.asarray(T); best=[1e9,G,tau]
    def cost(p):
        g,ta,k=np.clip(p[0],0,gmax),np.exp(np.clip(p[1],np.log(.002),np.log(.12))),1+p[2]*.02; ph=t+g*ta*(1-np.exp(-t/ta)); y=np.interp(t,ph,x)[:n]; w=W[:n]; e=solve(y,t[:n],f*k,T,w)[1]; c=(e@e)/((y*w)@(y*w))
        return c
    r0=cost([G,np.log(tau),0]); out=(r0,G,tau,1.)
    for s in ([G,np.log(tau),0],[G*1.4+.03,np.log(tau*.6),0],[max(.02,G*.6),np.log(tau*1.7),0]):
        r=minimize(cost,s,method='Nelder-Mead',options=dict(maxfev=70,initial_simplex=np.array([s,[s[0]+.06,s[1],0],[s[0],s[1]+.4,0],[s[0],s[1],.6]])))
        if r.fun<out[0]: out=(r.fun,float(np.clip(r.x[0],0,gmax)),float(np.exp(np.clip(r.x[1],np.log(.002),np.log(.12)))),1+r.x[2]*.02)
    return out

def fallen(t,G,tau,tc): return t+G*(np.minimum(t,tc)+tau*(1-np.exp(-np.maximum(0,t-tc)/tau)))
def oscillator(m, fmax, lo, hi, t1=.7, K=5):
    """one oscillator of a drum machine: where it ends (f), how far above it starts (G), how long it stays there (tc) and how fast it falls (tau), how long it stays loud (hold) and its T60; harmonics k = 1..K"""
    from scipy.optimize import minimize
    x,fs=down(m,fmax,min(t1,len(m)/SR)); t=np.arange(len(x))/fs; W=np.clip(t/.0015,0,1)**2*np.exp(t/.35)**.5
    ks=np.arange(1,K+1)
    def parts(p): return dict(f=lo*(hi/lo)**np.clip(p[0],0,1),G=np.clip(p[1],0,7),tau=np.exp(np.clip(p[2],np.log(.002),np.log(.3))),tc=np.clip(p[3],0,2)*.01,hold=np.clip(p[4],0,10)*.01,T=np.exp(np.clip(p[5],np.log(.03),np.log(4.))))
    def cost(p,full=False):
        q=parts(p); ph=fallen(t,q['G'],q['tau'],q['tc']); d=np.exp(-6.9078*np.maximum(0,t-q['hold'])/q['T']); w=2*np.pi*q['f']*ph[:,None]*ks[None]; ok=ks*q['f']*(1+q['G']*.3)<fs*.48; A=(np.concatenate([np.cos(w)*ok,np.sin(w)*ok],1)*d[:,None])*W[:,None]; n=A.shape[1]; M=A.T@A; M+=np.eye(n)*(np.trace(M)/n*1e-4+1e-12); c=np.linalg.solve(M,A.T@(x*W)); e=x*W-A@c; r=(e@e)/((x*W)@(x*W)); r+=sum(max(0,abs(v-min(max(v,a),b)))*.05 for v,a,b in zip(p,(0,0,-9,0,0,-9),(1,7,9,2,10,9)))
        return (r,q,c) if full else r
    best=(9,None)
    for f0 in np.linspace(0,1,9):
        for G in (.15,1.2,4.):
            for ta in (.008,.03,.09):
                r=cost([f0,G,np.log(ta),.2,0,np.log(.3)]); 
                best=min(best,(r,(f0,G,np.log(ta),.2,0.,np.log(.3))),key=lambda q:q[0]) if best[1] is None or r<best[0] else best
    cand=sorted([(cost([f0,G,np.log(ta),.2,0,np.log(T)]),(f0,G,np.log(ta),.2,0.,np.log(T))) for f0 in np.linspace(0,1,15) for G in (.12,.5,1.5,3.5) for ta in (.006,.018,.04,.1) for T in (.15,.6)],key=lambda q:q[0])[:7]
    out=None
    for _,s in cand:
        for k in range(2):
            r=minimize(cost,s,method='Nelder-Mead',options=dict(maxfev=420,xatol=1e-4,fatol=1e-6,initial_simplex=np.array([s]+[[v+(d if i==j else 0) for j,v in enumerate(s)] for i,d in enumerate((.03,.4,.4,.4,1.2,.4))]))); s=r.x
        if out is None or r.fun<out.fun: out=r
    r,q,c=cost(out.x,True); a=np.hypot(c[:K],c[K:]); ph=np.arctan2(-c[K:],c[:K]); return q,20*np.log10(a+1e-9),ph,r
def synth(f,l,T,ph,n):
    t=np.arange(n)/SR; y=np.zeros(n)
    for a,b,c,d in zip(f,l,T,ph): y+=10**(b/20)*np.exp(-6.9078*t/c)*np.cos(2*np.pi*a*t+d)
    return y
def grown(m, first, fmax, more=(6,4), fmin=34, **k):
    """refine(), then what is still missing at the very beginning: short partials, found in what is left, and all of them once more"""
    r=refine(m,first,fmax,**k); n=min(len(m),int(k.get('t1',.6)*SR))
    for add in more:
        y=m[:n]-synth(*r[:4],n); new=tones(y,P=add,fmin=fmin,fmax=fmax*.95,t0=.0015,t1=min(.25,n/SR),floor=26,sep=8,rel=.04,bw=60)
        new=[q for q in new if q[1]<8]
        if not new: break
        r2=refine(m,[[a,b,c] for a,b,c in zip(*r[:3])]+[[q[0],q[1],min(q[2],.06)] for q in new],fmax,**k)
        if r2[4]>r[4]*.93: break
        r=r2
    return r

def brief(m, P, fmax, t0, t1, fmin=60):
    """a sound of some hundredths of a second: all its partials from the wave itself in one go (the sound as a sum of damped tones, ESPRIT)"""
    x,fs=down(m,fmax,t1); k=int(t0*fs); y=x[k:]; N=len(y); U,s=esprit(y,0,N//2); best=None
    o=min(2*P,N//3,int((s>s[0]*1e-3).sum())); Us=U[:,:o]; Z=np.linalg.eigvals(np.linalg.pinv(Us[:-1])@Us[1:]); Z=np.where(np.abs(Z)>.99995,Z/np.abs(Z)*.99995,Z); Z=Z[(np.abs(Z)>.3)]
    V=Z[None,:]**np.arange(N)[:,None]; A=np.linalg.lstsq(V,y,rcond=1e-6)[0]; out=[]
    for z,a in zip(Z,A):
        f=np.angle(z)*fs/2/np.pi
        if f<fmin or f>fmax: continue
        d=-np.log(abs(z))*fs; out.append([f,20*np.log10(2*abs(a)*np.exp(min(d*t0,9))+1e-9),6.9078/d,float(np.angle(a)-2*np.pi*f*t0)])
    out.sort(key=lambda p:-p[1]-10*np.log10(min(1,p[2]))); return out[:P]
