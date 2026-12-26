import numpy as np, onnxruntime as ort
D='dl/vctk/'; so=ort.SessionOptions(); so.intra_op_num_threads=1
S=ort.InferenceSession(D+'tap.onnx',so); DUR=S.get_outputs()[-1].name
TOK={}
for l in open(D+'tokens.txt'):
    a=l.rstrip('\n'); k,v=a.rsplit(' ',1); TOK[k if k else ' ']=int(v)
IPA=dict(AA='ɑː',AE='æ',AH='ʌ',AO='ɔː',AW='aʊ',AY='aɪ',EH='ɛ',ER='ɜː',EY='eɪ',IH='ɪ',IY='iː',OW='oʊ',OY='ɔɪ',UH='ʊ',UW='uː',AX='ə',AXR='ɚ',B='b',CH='tʃ',D='d',DH='ð',F='f',G='ɡ',HH='h',JH='dʒ',K='k',L='l',M='m',N='n',NG='ŋ',P='p',R='ɹ',S='s',SH='ʃ',T='t',TH='θ',V='v',W='w',Y='j',Z='z',ZH='ʒ')
def say(phones,sid,rate=1.,noise=.3,noise_w=.3,seed=None):
    """phones: list of 'AH0','T',' ',',','.' → audio, [(phone, start s, end s)]. Stress 1/2 before the syllable's vowel (as in its lexicon)."""
    ids=[0]; own=[]
    for i,p in enumerate(phones):
        st=p[-1] if p[-1] in '012' and len(p)>1 else ''; b=p.rstrip('012'); s=IPA.get(b,b)
        if b=='AH' and st=='0': s='ə'
        if b=='ER' and st=='0': s='ɚ'
        if st=='1': s='ˈ'+s
        if st=='2': s='ˌ'+s
        for ch in s: own.append((i,len(ids))); ids+= [TOK[ch],0]
    x=np.array([ids],np.int64)
    y,d=S.run(['y',DUR],{'x':x,'x_length':np.array([len(ids)],np.int64),'noise_scale':np.array([noise],np.float32),'length_scale':np.array([rate],np.float32),'noise_scale_w':np.array([noise_w],np.float32),'sid':np.array([sid],np.int64)})
    d=d.reshape(-1); t=np.concatenate([[0],np.cumsum(d)])*256/22050
    seg=[]
    for i,p in enumerate(phones):
        k=[j for a,j in own if a==i]; seg.append((p,t[k[0]],t[k[-1]+1]))   # the blank after belongs to it
    return y.reshape(-1).astype(np.float64),seg
if __name__=='__main__':
    import time
    from asr import transcribe
    P='HH AH0 L OW1 , HH AW1 AA1 R Y UW1 T AH0 D EY1 .'.split()
    P=[]
    for w in 'HH AH0 L OW1 , |HH AW1|AA1 R|Y UW1|T AH0 D EY1|, L EH1 T|DH AH0|R IH1 DH AH0 M|K EH1 R IY0|M IY1 .'.split('|'): P+=w.split()+[' ']
    t=time.time(); y,s=say(P,10); print(len(y)/22050,time.time()-t,transcribe(y,22050)); print(s[:12])
