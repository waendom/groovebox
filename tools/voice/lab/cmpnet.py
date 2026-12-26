import os,sys; HERE=os.path.dirname(os.path.abspath(__file__)); ROOT=os.path.join(HERE,'../../..'); sys.path[:0]=[HERE,os.path.join(HERE,'..'),os.path.join(HERE,'../g2p')]
import json,pickle,numpy as np
nn=json.load(open('out/nn.json')); f=json.load(open('out/js_m.json')); H=[l for l in f]
for i in range(3):
    a=np.array(nn[i]['S']).reshape(-1,48 if len(nn[i]['S'])%48==0 else 40); print(a.shape, len(H[i]['V']))
