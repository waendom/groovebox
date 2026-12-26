import sys,json,pickle,time,numpy as np
from tts import say
sid=int(sys.argv[1]); S=json.load(open('sent.json')); out=[]; t0=time.time()
for i,s in enumerate(S):
    y,seg=say(s['ph'],sid,rate=1.06,noise=.25,noise_w=.2); out.append((s['ph'],s['coda'],np.clip(y*32767,-32768,32767).astype(np.int16),[(q[0],float(q[1]),float(q[2])) for q in seg]))
    if i%50==0: print(i,round(time.time()-t0),flush=True); pickle.dump(out,open(f'dia/{sid}_s.syn','wb'))
pickle.dump(out,open(f'dia/{sid}_s.syn','wb')); print('done',time.time()-t0)
