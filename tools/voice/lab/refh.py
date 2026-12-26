import os,sys; HERE=os.path.dirname(os.path.abspath(__file__)); ROOT=os.path.join(HERE,'../../..'); sys.path[:0]=[HERE,os.path.join(HERE,'..'),os.path.join(HERE,'../g2p')]
import json,sys,subprocess,wave,numpy as np,os
from tts import say
sid=int(sys.argv[1]); d=sys.argv[2]; os.makedirs(d,exist_ok=True)
T={u['t']:u for u in json.load(open('texts.json'))}; H=[l.strip().strip('`;').replace('export const PHRASES=`','').replace("`.split('\\n')",'') for l in open(HERE+'/../harvard.mjs')]; P=[]
for t in H:
    if t in T: P.append([x for w in T[t]['words'] for x in (w['phones']+([w['punct'][0]] if w['punct'] else [])+[' '])])
for i,p in enumerate(P):
    y,_=say(p,sid,noise=.3,noise_w=.3); y=np.clip(y/np.abs(y).max()*.8,-1,1); w=wave.open(f'{d}/{i:02d}.wav','wb'); w.setparams((1,2,22050,0,'NONE','')); w.writeframes((y*32000).astype(np.int16).tobytes()); w.close()
