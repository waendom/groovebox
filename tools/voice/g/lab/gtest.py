"""the engine itself on the ten held-out places"""
import sys,json,subprocess
from evalac import *; from ladder import clips; from feedt import phrases,lab
def jobs():
    X=tests(); C_=clips()[0]; o=[]
    for (s,wf,a,b),(d,fa,fb) in zip(C_,X):
        L=lab(wf.replace('/wav/','/lab/').replace('.wav','.lab')); ph=phrases(L,a,b,d['f'][fa:fb]); br=[(e-a) for q,e,p in L if p=='AP' and q>=a and e<=b]
        o.append(dict(len=(fb-fa)*HOP,phrases=ph,breaths=br,voice=2 if s=='acv' else 0,who=[[s,1]],tune=s,hold=s,flat=True,_d=(d,fa,fb,s)))
    return o
def go(j,**k): 
    q={a:b for a,b in j.items() if a!='_d'}; q.update(k); f=f'/tmp/par/j{os.getpid()}.json'; json.dump(q,open(f,'w'),default=float); r=subprocess.run(['node','feedg.mjs',f,f+'.f32'],capture_output=True,text=True); 
    if r.returncode: print(r.stderr[:900]); sys.exit(1)
    return np.fromfile(f+'.f32',np.float32).astype(float)
def put(R,k,i,y): y=np.nan_to_num(y); y=y/np.sqrt((y**2).mean()+1e-12)*.06; R.setdefault(k,[]).append((human(y,SR),dns(y,SR))); wavw(f'ev/{i}_{k}.wav',y*2)
if __name__=='__main__':
    R={}; W=sys.argv[1:] or ['G notes+breaths','G real effort','G real pitch+effort']
    for i,j in enumerate(jobs()):
        d,fa,fb,s=j['_d']; P_=dict(f0=d['g'][fa:fb].tolist()); E_=dict(eff=d['eff'][fa:fb].tolist()); tk=[dict(t=t,n=int(min(y,fb)-max(x,fa))) for t,x,y in d['tok'] if y>fa and x<fb]; M_={'real tokens':{**P_,**E_,'tok':tk},'real tokens no hold':{**P_,**E_,'tok':tk,'own':dict(vib=0)},'G notes+breaths':{},'G no breaths':dict(breaths=[]),'G real pitch':P_,'G real effort':E_,'G real pitch+effort':{**P_,**E_},'power .8':dict(own=dict(power=.8)),'power 1':dict(own=dict(power=1.)),'drift .6':dict(own=dict(drift=.6)),'drift .6 power .8':dict(own=dict(drift=.6,power=.8)),'vib .5':dict(own=dict(vib=.5)),'G as f1 m6':dict(who=[['f1' if s=='aid' else 'm6',1]],hold='f1' if s=='aid' else 'm6'),'G as f8 m1':dict(who=[['f8' if s=='aid' else 'm1',1]],hold='f8' if s=='aid' else 'm1')}
        for w in W: put(R,w,i,go(j,**M_[w]))
    table(R)
