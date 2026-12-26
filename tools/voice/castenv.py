import numpy as np,json,pickle
from asr import readwav
from scipy.signal import resample_poly
from fast import f0fast,apfast
from dsp import envelope
import analyse as A
out={}
for sex,notes in (('m',(45,50,55)),('f',(57,62,67))):
    for c in range(6):
        for v in range(5):
            Es=[];Ap=[]
            for n in notes:
                x,sr=readwav(f'cast/{sex}{c}{v}_{n}.wav'); y=resample_poly(x,147,320)[int(.3*22050):int(1.15*22050)]; f0=440*2**((n-69)/12); f,s=f0fast(y,22050,110,lo=f0*.8,hi=f0*1.25)
                for q in range(20,len(f)-20,6):
                    if f[q]>0:
                        Es.append(A.B@envelope(y,22050,q/200,f[q])*.5); h=int(2*22050/f[q]); cc=int(q*110); Ap.append(apfast(np.abs(np.fft.rfft(y[cc-h:cc+h]*np.hanning(2*h),4096))**2,f[q]))
            out[f'{sex}{c}{v}']=(np.mean(Es,0),np.median(Ap,0))
pickle.dump(out,open('cast/env.pkl','wb'))
names=['SOUL','VELVET','EDGE','AMBER','CLEAR','SMOKE']; g=A.grid
mid=pickle.load(open('dia/103_mid.pkl','rb'))
pk=lambda s:[int(g[i]) for i in range(2,38) if s[i]>s[i-1] and s[i]>=s[i+1] and s[i]>s[max(0,i-3):i+4].min()+.1][:5]
for sex in 'mf':
    for c in range(6): print(sex,names[c],'A',pk(out[f'{sex}{c}0'][0]),'I',pk(out[f'{sex}{c}2'][0]),'U',pk(out[f'{sex}{c}4'][0]),'ap',np.round(out[f'{sex}{c}0'][1],2).tolist(),'tilt',[int(8.7*(out[f'{sex}{c}0'][0][a:b].mean()-out[f'{sex}{c}0'][0][5:16].mean())) for a,b in ((16,24),(24,32),(32,38),(38,44))])
for p in ('AA','IY','UW','EH','AO'): print('103',p,pk(mid[p]),'tilt',[int(8.7*(mid[p][a:b].mean()-mid[p][5:16].mean())) for a,b in ((16,24),(24,32),(32,38),(38,44))])
