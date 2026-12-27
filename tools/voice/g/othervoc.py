"""ready-made neural vocoders on the same ten places, for comparison: HiFi-GAN v2 and Vocos (22 kHz, trained on speech)"""
import onnxruntime as ort,time; from gtest import put; from evalac import table; from ladder import clips,clip; from judge import *; from scipy.signal import resample_poly
so=ort.SessionOptions(); so.intra_op_num_threads=1; H=ort.InferenceSession('/home/claude/data/models/hifigan_v2.onnx',so); V=ort.InferenceSession('/home/claude/data/models/vocos-22khz-univ.onnx',so); SR=48000
def slaney(sr=22050,n=1024,m=80,lo=0,hi=8000):
    f2m=lambda f:np.where(f<1000,f*3/200,15+np.log(np.maximum(f,1e-9)/1000)*27/np.log(6.4)); m2f=lambda x:np.where(x<15,x*200/3,1000*np.exp(np.log(6.4)/27*(x-15))); fr=np.fft.rfftfreq(n,1/sr); p=m2f(np.linspace(f2m(np.array(float(lo))),f2m(np.array(float(hi))),m+2)); d=np.diff(p); r=p[:,None]-fr[None]; return np.maximum(0,np.minimum(-r[:-2]/d[:-1,None],r[2:]/d[1:,None]))*(2/(p[2:]-p[:-2]))[:,None]
MB=slaney()
def mel(x): y=np.pad(x,384,mode='reflect'); F=np.lib.stride_tricks.sliding_window_view(y,1024)[::256]*np.hanning(1025)[:-1]; return np.log(np.maximum(np.abs(np.fft.rfft(F))@MB.T,1e-5)).T.astype(np.float32)
def vocos(M): 
    r=V.run(None,{V.get_inputs()[0].name:M[None]}); mag,x,y=[a[0] for a in r]; S=(mag*(x+1j*y)).T; w=np.hanning(1025)[:-1]; o=np.zeros(len(S)*256+1024); n=o.copy()
    for i,s in enumerate(S): o[i*256:i*256+1024]+=np.fft.irfft(s,1024)*w; n[i*256:i*256+1024]+=w*w
    return (o/np.maximum(n,1e-3))[384:]
R={}; T=[0,0]; L=0
for i,(s,f,a,b) in enumerate(clips()[0]):
    x=clip(f,a,b); y=resample_poly(x,147,320); y=y/np.abs(y).max()*.8; M=mel(y); L+=len(y)/22050; put(R,'only below 11 kHz',i,resample_poly(y,320,147)); t=time.time(); h=H.run(None,{H.get_inputs()[0].name:M[None]})[0].ravel(); T[0]+=time.time()-t; put(R,'HiFi-GAN v2',i,resample_poly(h.astype(float),320,147)); t=time.time(); v=vocos(M); T[1]+=time.time()-t; put(R,'Vocos',i,resample_poly(v.astype(float),320,147))
table(R); print('share of real time on one core',[round(t/L,2) for t in T])
