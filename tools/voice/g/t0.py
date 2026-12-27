import wave,numpy as np,glob,sys
from judge import *
def rdw(f):
    w=wave.open(f); n=w.getnchannels(); b=w.getsampwidth(); r=w.readframes(w.getnframes())
    x=np.frombuffer(r,np.int16).astype(float)/32768 if b==2 else (np.frombuffer(b''.join(b'\0'+r[i:i+3] for i in range(0,len(r),3)),np.int32)/2**31 if b==3 else np.frombuffer(r,np.int32)/2**31)
    return x.reshape(-1,n).mean(1),w.getframerate()
if __name__=='__main__':
    for f in sorted(glob.glob(D+'models/sherpa-onnx-ced-base*/test_wavs/*.wav'))[:6]:
        x,sr=rdw(f); p=ced(x,sr); i=np.argsort(-p)[:4]; print(f.split('/')[-1],[(LAB[k],round(float(p[k]),2)) for k in i])
    def show(name,x,sr): h=human(x,sr); print(f'{name:26s}',' '.join(f'{k} {v:.2f}' for k,v in h.items()),'dnsmos',dns(x,sr).round(2),flush=True)
    A='/home/claude/data/acv/en/'; L='/home/claude/lottev1991/project-aidol-public-english-dataset/wav/'
    for f in sorted(glob.glob(A+'*.wav'))[3:40:9]: x,sr=rdw(f); show('ACV '+f[-9:-4],x[8*sr:18*sr],sr)
    for f in sorted(glob.glob(L+'*.wav'))[3:50:12]: x,sr=rdw(f); show('AIdol '+f.split('/')[-1][:12],x[30*sr:40*sr],sr)
    V='/home/claude/mblackman/vocalset-vowel-voicebanks/source/vocalset/'
    for s in ('f1','f8','m1','m5'): x,sr=rdw(V+f'{s}_long_straight_a.wav'); show('VocalSet '+s,x[:10*sr],sr)
    x,sr=rdw('/mnt/user-data/uploads/53463a98-SINGER-Referenz-EF.wav')
    for k,n in enumerate(('human','E','F')): show('Vowels '+n,np.concatenate([x[int((6*v+2*k)*sr):int((6*v+2*k+1.6)*sr)] for v in range(6)]),sr)
