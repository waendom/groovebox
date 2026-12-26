import os,sys; HERE=os.path.dirname(os.path.abspath(__file__)); ROOT=os.path.join(HERE,'../../..'); sys.path[:0]=[HERE,os.path.join(HERE,'..'),os.path.join(HERE,'../g2p')]
import json,sys,numpy as np
from tts import say
from fast import f0fast
sid=int(sys.argv[1]); T=json.load(open('texts.json')); out=[]
for u in T:
    ph=[];own=[]
    for wi,w in enumerate(u['words']):
        for k,p in enumerate(w['phones']): own.append((len(ph),wi,k)); ph.append(p)
        if w['punct']: ph.append(w['punct'][0] if w['punct'][0] in ',.?!' else ',')
        ph.append(' ')
    y,seg=say(ph[:-1],sid,noise=.4,noise_w=.4); f,s=f0fast(y,22050,110,lo=65 if sid==27 else 110,hi=260 if sid==27 else 400); st=[x[1] for x in seg]+[len(y)/22050]
    # a sound lasts until the next one begins; blanks and spaces belong to the one before
    P=[]
    for j,(i,wi,k) in enumerate(own):
        end=st[own[j+1][0]] if j+1<len(own) else st[i+1]
        if ph[i+1:i+2] and i+1<len(ph) and ph[i+1] in ',.?!': end=st[i+1]
        a,b=int(st[i]*200),int(end*200)+1; v=f[a:b]; v=v[v>0]; P.append(dict(p=ph[i],w=wi,k=k,d=end-st[i],t=st[i],f=float(np.median(v)) if len(v) else 0,f1=float(np.median(v[-3:])) if len(v)>2 else 0))
    out.append(dict(t=u['t'],P=P))
json.dump(out,open(f'prosody_{sid}.json','w')); print(len(out))
