"""asr.py file.wav...   what does an ordinary listener (Whisper base.en) understand? Also: transcribe(x, sr)."""
import sys, base64, wave, numpy as np, onnxruntime as ort
from scipy.signal import resample_poly
from math import gcd
D='dl/whisper/'
so=ort.SessionOptions(); so.intra_op_num_threads=2
_enc=_dec=_tok=None
def _load():
    global _enc,_dec,_tok
    if _enc is None:
        _enc=ort.InferenceSession(D+'base.en-encoder.int8.onnx',so); _dec=ort.InferenceSession(D+'base.en-decoder.int8.onnx',so)
        _tok={}
        for l in open(D+'base.en-tokens.txt'):
            a,b=l.split(); _tok[int(b)]=base64.b64decode(a)
def melbank(sr=16000,n=400,m=80):
    f2m=lambda f: np.where(f<1000, f*3/200, 15+np.log(np.maximum(f,1e-9)/1000)*27/np.log(6.4))
    m2f=lambda x: np.where(x<15, x*200/3, 1000*np.exp(np.log(6.4)/27*(x-15)))
    fr=np.fft.rfftfreq(n,1/sr); pts=m2f(np.linspace(f2m(np.array(0.)),f2m(np.array(sr/2)),m+2)); d=np.diff(pts)
    r=pts[:,None]-fr[None]; w=np.maximum(0,np.minimum(-r[:-2]/d[:-1,None],r[2:]/d[1:,None])); return w*(2/(pts[2:]-pts[:-2]))[:,None]
MB=melbank()
def features(x):
    x=np.pad(x,(0,max(0,480000-len(x))))[:480000]; p=np.pad(x,200,mode='reflect'); w=np.hanning(401)[:-1]
    fr=np.lib.stride_tricks.sliding_window_view(p,400)[::160]*w; S=np.abs(np.fft.rfft(fr,axis=1))**2
    L=np.log10(np.maximum(MB@S[:-1].T,1e-10)); L=np.maximum(L,L.max()-8); return ((L+4)/4).astype(np.float32)[None]
SUP=[1,2,7,8,9,10,14,25,26,27,28,29,31,58,59,60,61,62,63,90,91,92,93,357,366,438,532,685,705,796,930,1058,1220,1267,1279,1303,1343,1377,1391,1635,1782,1875,2162,2361]
def transcribe(x,sr,maxlen=60):
    _load(); x=np.asarray(x,np.float64)
    if sr!=16000: g=gcd(sr,16000); x=resample_poly(x,16000//g,sr//g)
    x=x/(np.abs(x).max()+1e-9)*.7; x=np.pad(x,(4000,8000))
    ck,cv=_enc.run(None,{'mel':features(x)}); k=np.zeros((6,1,448,512),np.float32); v=k.copy()
    toks=[50257,50362]; out=[]; off=0; cur=toks; lp=0.
    for i in range(maxlen):
        lg,k,v=_dec.run(None,{'tokens':np.array([cur],np.int64),'in_n_layer_self_k_cache':k,'in_n_layer_self_v_cache':v,'n_layer_cross_k':ck,'n_layer_cross_v':cv,'offset':np.array([off],np.int64)})
        off+=len(cur); l=lg[0,-1].astype(np.float64); l[SUP]=-1e9; l[50257:]=-1e9
        if i==0: l[220]=-1e9; l[50256]=-1e9
        l-=l.max(); t=int(l.argmax()); lp+=-np.log(np.exp(l).sum())
        if t==50256: break
        out.append(t); cur=[t]
    return b''.join(_tok.get(t,b'') for t in out).decode('utf8','ignore').strip(), lp/max(1,len(out)+1)
import re
def words(s):
    s=s.lower().replace('’',"'"); s=re.sub(r"[^a-z0-9' ]",' ',s); return s.split()
def wer(ref,hyp):
    r,h=words(ref),words(hyp); d=np.arange(len(h)+1)
    for i,a in enumerate(r,1):
        p=d.copy(); d[0]=i
        for j,b in enumerate(h,1): d[j]=min(p[j]+1,d[j-1]+1,p[j-1]+(a!=b))
    return d[-1]/max(1,len(r))
def cer(ref,hyp):
    r,h=''.join(words(ref)),''.join(words(hyp)); d=np.arange(len(h)+1)
    for i,a in enumerate(r,1):
        p=d.copy(); d[0]=i
        for j,b in enumerate(h,1): d[j]=min(p[j]+1,d[j-1]+1,p[j-1]+(a!=b))
    return d[-1]/max(1,len(r))
def readwav(f):
    w=wave.open(f); n=w.getnframes(); a=np.frombuffer(w.readframes(n),dtype=np.int16).reshape(-1,w.getnchannels()).mean(1)/32768; return a,w.getframerate()
if __name__=='__main__':
    for f in sys.argv[1:]:
        x,sr=readwav(f); print(f, transcribe(x,sr))
