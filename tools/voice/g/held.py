"""held.py DIR…: how much a held vowel lives: the six singers of VocalSet against the vowels of listen.mjs (same singer, vowel and pitch)"""
import sys,os,glob,numpy as np; from syn import *; from feats import W80,GR; from scipy.signal import butter,sosfiltfilt
def bandsd(y,lo,hi): # spread within a band of speeds
    y=np.asarray(y,float); 
    if lo: y=sosfiltfilt(butter(2,lo,'high',fs=200,output='sos'),y,axis=0)
    if hi: y=sosfiltfilt(butter(2,hi,'low',fs=200,output='sos'),y,axis=0)
    return y[20:-20].std(0)
def measure(x,m):
    t=Take(x+1e-7*np.random.default_rng(1).standard_normal(len(x)),*((60,700) if m else (120,1100))); n=min(t.a.n,len(t.E)); f=np.asarray(t.g[:n]); lv=.5*np.log((np.exp(2*t.E[:n,4:80])).sum(1)); on=(lv>np.percentile(lv,80)-1.5)&(t.V[:n]>.7); i=np.flatnonzero(on); a,b=i[0]+60,i[-1]-60; c_=min(range(a,max(a+1,b-500),20),key=lambda q:lv[q:q+500].std()) if b-a>500 else a; a,b=c_,min(b,c_+500) # the steadiest two and a half seconds
    if b-a<200: return None
    f=f[a:b]; E=t.E[a:b]; N=clean_noise(t)[a:b]; c=1200*np.log2(f/np.median(f)); c=c-np.polyval(np.polyfit(np.arange(len(c)),c,1),np.arange(len(c))); H=np.array([[np.interp(h*g,FQ,e) for h in range(1,13)] for g,e in zip(f,E)])*8.686; L=lv[a:b]*8.686; H=H-L[:,None]; e80=(E@W80.T)*8.686
    hn=[np.mean(20*np.log10(np.exp(1))*(E[:,k].mean(1)-N[:,k].mean(1)))+10*np.log10(SR/4/np.median(f)) for k in ((FQ>200)&(FQ<1000),(FQ>1000)&(FQ<2500),(FQ>2500)&(FQ<5000))]
    p=bandsd(c,2,8); return dict(zip(['pitch slow, cents','pitch 2-8 Hz','pitch fast','level slow, dB','level 2-8 Hz','level fast','partials slow, dB','partials 2-8 Hz','partials fast','flux dB/5 ms','tone over hiss <1k, dB','1-2.5k','2.5-5k'],[bandsd(c,0,2),p,bandsd(c,8,40),bandsd(L,0,2),bandsd(L,2,8),bandsd(L,8,40),bandsd(H,0,2).mean(),bandsd(H,2,8).mean(),bandsd(H,8,40).mean(),np.abs(np.diff(e80[:,:60],axis=0)).mean(),*hn]))
if __name__=='__main__':
    S=['f1','f8','m1','m5','m6','m11']; R={'human':[]}; W='/home/claude/g/wv/'
    for s in S:
        for v in 'aeiou': R['human'].append(measure(np.load(glob.glob(f'{W}voc_{s}_long_straight_{v}.npy')[0]).astype(float)/32768,s[0]=='m'))
    for d in sys.argv[1:]: R[d]=[measure(np.fromfile(f'{d}/{i}_vowel_{v}_{60 if s[0]=="m" else 72}.f32',np.float32).astype(float),s[0]=='m') for i,s in enumerate(S) for v in 'aeiou']
    K_=list(R['human'][0]); print(f"{'':26s}"+''.join(f'{os.path.basename(k):>10s}' for k in R)); 
    for k in K_: print(f'{k:26s}'+''.join(f'{np.median([r[k] for r in q if r]):10.2f}' for q in R.values()))
