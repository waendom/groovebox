import glob,os,numpy as np
from t0 import rdw; from scipy.signal import resample_poly; from math import gcd
from feats import jobs
os.makedirs('wv',exist_ok=True)
for j in jobs():
    o=j[1].replace('fe/','wv/').replace('.npz','.npy')
    if os.path.exists(o): continue
    x,sr=rdw(j[0]); g=gcd(sr,48000); x=resample_poly(x,48000//g,sr//g) if sr!=48000 else x; np.save(o,(np.clip(x,-1,1)*32767).astype(np.int16))
