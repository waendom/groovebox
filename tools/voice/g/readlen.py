"""how long people who read make each sound against the guess in lengths.js → factors, by place in the syllable where there are enough"""
import json,numpy as np
A=json.load(open('/home/claude/g/align.json')); J=json.load(open('/home/claude/g/speech.json')); ST=('P','T','K','B','D','G','CH','JH'); R={}
for k,(tk,c) in A.items():
    if c>.68: continue
    seq=[]; shut=None
    for t,a,b in tk:
        if t=='_': continue
        if t[-1]=='c' and t[:-1] in ST: seq.append([t[:-1],b-a,1]); continue
        if seq and seq[-1][2]==1 and seq[-1][0]==t: seq[-1][1]+=b-a; seq[-1][2]=0; continue
        seq.append([t,b-a,0])
    want=[(p,ms) for p,ms in J[k]['ph'] if p!='_']
    if len(want)!=len(seq): continue
    r=np.log(sum(5*s[1] for s in seq)/sum(ms for _,ms in want)) # the reader's own speed
    for (p,ms),s in zip(want,seq): R.setdefault(p,{}).setdefault(k[:2],[]).append(np.log(5*s[1]/max(ms,5))-r)
F={p:float(np.exp(sum(np.sum(v) for v in d.values())/(sum(len(v) for v in d.values())+12))) for p,d in R.items()}
if __name__=='__main__': print({p:round(f,2) for p,f in sorted(F.items(),key=lambda x:-x[1])})
