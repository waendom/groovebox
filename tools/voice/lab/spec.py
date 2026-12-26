import os,sys; HERE=os.path.dirname(os.path.abspath(__file__)); ROOT=os.path.join(HERE,'../../..'); sys.path[:0]=[HERE,os.path.join(HERE,'..'),os.path.join(HERE,'../g2p')]
import sys,numpy as np,matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt
from asr import readwav
fs=sys.argv[2:]; fig,ax=plt.subplots(len(fs),1,figsize=(15,3.4*len(fs)),squeeze=False)
for a,f in zip(ax[:,0],fs):
    x,sr=readwav(f); n=int(.012*sr); H=int(.002*sr); w=np.hanning(n); fr=np.array([np.abs(np.fft.rfft(x[i:i+n]*w,2048)) for i in range(0,len(x)-n,H)]).T
    k=int(9000/sr*2048); a.imshow(20*np.log10(fr[:k]+1e-4),origin='lower',aspect='auto',extent=[0,len(x)/sr,0,9],vmin=-60,vmax=20,cmap='magma'); a.set_title(f,fontsize=8); a.set_xticks(np.arange(0,len(x)/sr,.1)); a.tick_params(labelsize=6)
plt.tight_layout(); plt.savefig(sys.argv[1],dpi=70)
