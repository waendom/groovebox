import os,sys; HERE=os.path.dirname(os.path.abspath(__file__)); sys.path[:0]=[HERE,os.path.join(HERE,'..')]; VOCALSET=os.environ.get('VOCALSET','vocalset-vowel-voicebanks')+'/source/vocalset/'
import sys,numpy as np
from scipy.signal import stft
SR=48000; B=[(0,1000),(1000,2000),(2000,4000),(4000,8000),(8000,11000),(11000,20000)]; N=['SOUL F','EDGE F','SOUL M','VELVET M','CLEAR M','SMOKE M']
def P(f): x=np.fromfile(f,np.float32).astype(float); F,T,Z=stft(x,SR,nperseg=1024,noverlap=768); return x,F,abs(Z)**2
print(' '*22,'tone over hiss in voiced moments, dB (0-1k 1-2 2-4 4-8 8-11 11-20) | DC %  crest(folds) | level of the bands of the whole line, dB')
for L in ('sung','said'):
    for s in range(6):
        for d in sys.argv[1:]:
            x,F,A=P(f'{d}/{s}_{L}_all.f32'); f,_,H=P(f'{d}/{s}_{L}_folds.f32'); a,_,W=P(f'{d}/{s}_{L}_air.f32'); e=H.sum(0); m=e>e.max()*10**-2.2
            r=[10*np.log10(H[(F>=lo)&(F<hi)][:,m].sum()/W[(F>=lo)&(F<hi)][:,m].sum()) for lo,hi in B]; lv=[10*np.log10(A[(F>=lo)&(F<hi)].sum()/A.sum()) for lo,hi in B]
            print(f'{L} {N[s]:9s}{d[-6:]:7s}',' '.join(f'{q:5.1f}' for q in r),f'| {100*x.mean()/np.sqrt((x**2).mean()):5.1f} {20*np.log10(abs(f).max()/np.sqrt((f**2).mean())):5.1f} |',' '.join(f'{q:5.1f}' for q in lv))
