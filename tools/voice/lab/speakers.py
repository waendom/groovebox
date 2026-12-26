import os,sys; HERE=os.path.dirname(os.path.abspath(__file__)); ROOT=os.path.join(HERE,'../../..'); sys.path[:0]=[HERE,os.path.join(HERE,'..'),os.path.join(HERE,'../g2p')]
import numpy as np, json
from tts import say
from dsp import *
from asr import transcribe,cer
W='W IY1|W AO1 CH T|DH AH0|CH IH1 L D R AH0 N|P L EY1|IH0 N|DH AH0|G AA1 R D AH0 N|, HH ER1|B ER1 D|R AE1 N|HH IH1 R|AH0 N D ER0|DH AH0|K AA1 R .'
P=[]
for w in W.split('|'): P+=w.split()+[' ']
out=[]
for sid in range(109):
    np.random.seed(0); y,seg=say(P,sid,rate=1.1); f,s=f0track(y,22050,220); v=f>0; med=np.median(f[v]); h,lp=transcribe(y,22050)
    sp=np.log10(np.abs(np.fft.rfft(y*np.hanning(len(y))))**2+1e-9); fr=np.fft.rfftfreq(len(y),1/22050); hi=sp[(fr>6000)&(fr<10000)].mean()-sp[(fr>300)&(fr<3000)].mean()
    # r colour: lowest region of the third formant in HER, BIRD
    out.append((sid,round(med),round(float(np.mean(s[v])),3),round(float(lp),3),round(cer('We watched the children play in the garden, her bird ran here under the car.',h),2),round(10*float(hi),1),h))
out.sort(key=lambda r:(r[4],-r[2]))
for r in out: print(*r)
json.dump(out,open('speakers.json','w'))
