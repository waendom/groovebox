"""judges that never saw our work: CED (AudioSet tags, among them singing, synthetic singing, speech synthesizer), DNSMOS, speaker likeness"""
import numpy as np, onnxruntime as ort, csv
from scipy.signal import resample_poly
from math import gcd
D='/home/claude/data/'; o=ort.SessionOptions(); o.intra_op_num_threads=2; o.log_severity_level=3
S=lambda f:ort.InferenceSession(D+f,o)
_c={}
def sess(k,f): 
    if k not in _c: _c[k]=S(f)
    return _c[k]
LAB=[r['display_name'] for r in csv.DictReader(open(D+'models/sherpa-onnx-ced-base-audio-tagging-2024-04-19/class_labels_indices.csv'))]
IX={k:LAB.index(k) for k in ('Speech synthesizer','Singing','Male singing','Female singing','Synthetic singing','Speech','Synthesizer','Vocal music','Humming','Music','Male speech, man speaking','Female speech, woman speaking')}
def to16(x,sr): g=gcd(sr,16000); return resample_poly(x,16000//g,sr//g)
def kmel(f): return 1127*np.log(1+f/700)
def bank(nb,nfft,sr,lo,hi):
    f=np.arange(nfft//2+1)*sr/nfft; e=np.linspace(kmel(lo),kmel(hi),nb+2); m=kmel(f); B=np.zeros((nb,len(f)))
    for i in range(nb): B[i]=np.clip(np.minimum((m-e[i])/(e[i+1]-e[i]),(e[i+2]-m)/(e[i+2]-e[i+1])),0,None)
    return B
_b=bank(64,512,16000,20,8000); _k=bank(80,512,16000,20,8000)
def ced(x,sr,model='base'):
    x=to16(x,sr); x=x/np.abs(x).max()*.7 if np.abs(x).max()>0 else x
    n=1+len(x)//160; y=np.pad(x,(256-80,512),mode='reflect'); F=np.lib.stride_tricks.sliding_window_view(y,512)[::160][:n]
    w=np.hanning(513)[:-1]; P=np.abs(np.fft.rfft(F*w))**2; M=10*np.log10(np.maximum(P@_b.T,1e-10)); M=np.maximum(M,M.max()-120).astype(np.float32).T[None]
    s=sess('ced'+model,f'models/sherpa-onnx-ced-{model}-audio-tagging-2024-04-19/model.onnx')
    p=[s.run(None,{'feats':M[:,:,a:a+1008]})[0][0] for a in range(0,max(1,M.shape[2]-200),1008)]; return np.mean(p,0)
def fb80(x):
    n=(len(x)-400)//160+1; F=np.lib.stride_tricks.sliding_window_view(x,400)[::160][:n]; F=F-F.mean(1,keepdims=True); F=np.concatenate([F[:,:1]*.03,F[:,1:]-.97*F[:,:-1]],1); w=(.5-.5*np.cos(2*np.pi*np.arange(400)/399))**.85
    L=np.log(np.maximum((np.abs(np.fft.rfft(F*w,512))**2)@_k.T,1.2e-7)); return (L-L.mean(0)).astype(np.float32)
def spk(x,sr):
    f=fb80(to16(x,sr)); e=sess('spk','models/3dspeaker_speech_campplus_sv_en_voxceleb_16k.onnx').run(None,{'x':f[None]})[0][0]; return e/np.linalg.norm(e)
def dns(x,sr):
    x=to16(x,sr); L=144160; x=np.tile(x,int(np.ceil(L/len(x)))) if len(x)<L else x; h=16000; r=[]
    s=sess('dns','dns/DNSMOS/DNSMOS/sig_bak_ovr.onnx')
    for a in range(0,len(x)-L+1,2*h): r.append(s.run(None,{'input_1':x[None,a:a+L].astype(np.float32)})[0][0])
    s_,b,v=np.mean(r,0); return np.array([np.polyval([-0.08397278,1.22083953,0.0052439],s_),np.polyval([-0.13166888,1.60915514,-0.39604546],b),np.polyval([-0.06766283,1.11546468,0.04602535],v)])
def human(x,sr):
    p=ced(x,sr); q=lambda k:float(p[IX[k]]); real=max(q('Singing'),q('Speech'),q('Male singing'),q('Female singing')); syn=max(q('Synthetic singing'),q('Speech synthesizer'))
    return dict(sing=q('Singing'),mf=max(q('Male singing'),q('Female singing')),speech=q('Speech'),synsing=q('Synthetic singing'),synsp=q('Speech synthesizer'),synth=q('Synthesizer'),music=q('Music'),margin=float(np.log((real+1e-4)/(syn+1e-4))))
