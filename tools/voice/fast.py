import numpy as np, numba as nb
from scipy.signal import butter,sosfiltfilt
@nb.njit(cache=True)
def apfast(P,ff):
    df=22050/4096; out=np.ones(5); E=(0.,1000.,2000.,4000.,7000.,10500.); nh=int(10500/ff); pk=np.zeros(5); vl=np.zeros(5)
    for h in range(1,nh+1):
        x=h*ff; b=0
        while b<4 and x>=E[b+1]: b+=1
        a=int(np.ceil((x-.18*ff)/df)); z=int((x+.18*ff)/df); m=0.
        for i in range(max(0,a),min(2048,z)+1): m=max(m,P[i])
        a=int(np.ceil((x+.38*ff)/df)); z=min(2048,int((x+.62*ff)/df)); q=np.sort(P[a:z+1]); pk[b]+=m; vl[b]+=q[len(q)//2] if len(q) else 0
    for b in range(5):
        if pk[b]>0: out[b]=min(1.,1.5*vl[b]/(pk[b]+1e-12))
    return out
@nb.njit(cache=True)
def _cand(y,sr,hop,H,L0,L1,n,CF,CS,EN):
    W=2*H; e=np.zeros(L1+3); s=np.zeros(L1+3)
    for i in range(n):
        c=i*hop+H+L1; a0=c-H-L1//2; ea=1e-9
        for k in range(0,W): ea+=y[a0+k]**2
        for lag in range(L0-1,L1+2):
            r=0.; eb=1e-9
            for k in range(0,W,2):
                v=y[a0+lag+k]; r+=y[a0+k]*v; eb+=v*v
            s[lag]=2*r/np.sqrt(ea*2*eb)
        EN[i]=np.sqrt(ea/W); m=0
        for lag in range(L0,L1+1):
            if s[lag]>=s[lag-1] and s[lag]>s[lag+1] and s[lag]>.25:
                d=.5*(s[lag-1]-s[lag+1])/(s[lag-1]-2*s[lag]+s[lag+1]+1e-12); v=s[lag]-.0003*lag; f=sr/(lag+d)
                j=m if m<6 else int(np.argmin(CS[i])) 
                if m<6 or v>CS[i,j]: CF[i,j]=f; CS[i,j]=v
                m+=1
@nb.njit(cache=True)
def _vit(CF,CS,EN,th):
    n=len(CF); U=.52; cost=np.zeros(7); bk=np.zeros((n,7),np.int64)
    for i in range(n):
        on=EN[i]>th; new=np.full(7,1e9)
        for b in range(7):
            if b and CF[i,b-1]==0: continue
            loc=(U if on else 0.) if b==0 else 1-CS[i,b-1]+(0. if on else 1.)
            if i==0: new[b]=loc; continue
            fb=0. if b==0 else CF[i,b-1]; best=1e9; ar=0
            for a in range(7):
                if a and CF[i-1,a-1]==0: continue
                fa=0. if a==0 else CF[i-1,a-1]
                t=0. if fa==0 and fb==0 else .18 if fa==0 or fb==0 else min(1.2,2.6*abs(np.log2(fa/fb)))
                if cost[a]+t<best: best=cost[a]+t; ar=a
            new[b]=best+loc; bk[i,b]=ar
        cost=new
    f=np.zeros(n); s=np.zeros(n); k=int(np.argmin(cost))
    for i in range(n-1,-1,-1):
        if k: f[i]=CF[i,k-1]; s[i]=CS[i,k-1]
        k=bk[i,k]
    return f,s
def f0fast(x,sr,hop,lo=65,hi=420):
    y=sosfiltfilt(butter(2,[60,1100],'bandpass',fs=sr,output='sos'),x); H=int(sr*.040)//2; n=len(x)//hop+1; L0=int(sr/hi); L1=int(sr/lo)
    y=np.pad(y,(H+L1,H+2*L1+hop+4)); CF=np.zeros((n,6)); CS=np.zeros((n,6)); EN=np.zeros(n); _cand(y,sr,hop,H,L0,L1,n,CF,CS,EN)
    return _vit(CF,CS,EN,max(1e-5,np.percentile(EN,95)*.03))
