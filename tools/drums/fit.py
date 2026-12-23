# from recordings of one instrument to the numbers of one make (dense.js/struck.js), checked against the engine itself
import os, sys; HERE=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0,HERE)
from lib import *
import glob, re, sys, tempfile, shutil
from scipy.optimize import least_squares
TARGET = dict(kick=-24., snare=-24., tom=-25.5, skin=-28., hat=-32., cymbal=-29., clap=-28., wood=-31., metal=-31., shaker=-33.)
MID = np.sqrt(np.maximum(EDGE[:-1],.0004)*EDGE[1:]); NF = len(MID)
def shift(m, by): return m[by:] if by>=0 else np.concatenate([np.zeros(-by),m])
# what a room or a tape adds below the instrument itself: not measured
RUMBLE=dict(kick=18.,snare=40.,tom=25.,skin=35.,hat=140.,cymbal=70.,clap=140.,wood=45.,metal=120.,shaker=350.)
def clean(m,kind): return sg.sosfilt(sg.butter(4 if kind not in('kick','snare','tom','skin') else 2,RUMBLE[kind],'high',fs=SR,output='sos'),m)
def mixdown(files, mix, gains=None, thr=-34, kind=None):
    """files: one per microphone; mix: [(dB against the first, polarity)]; gains from the reference hit"""
    xs=[]
    for f in files:
        fs = f if isinstance(f,(list,tuple)) else [f]
        x=sum(load(g).mean(1) for g in fs)/len(fs); xs.append(clean(x,kind) if kind else x)
    o0=onset(xs[0],thr); xs=[shift(x,onset(x,thr) if i else o0) for i,x in enumerate(xs)]
    if gains is None:
        l0=lu(xs[0]); gains=[1.]+[ (10**((l0+d-lu(x))/20))*p for x,(d,p) in zip(xs[1:],mix[1:])]
    n=max(len(x) for x in xs); m=np.zeros(n)
    for x,g in zip(xs,gains): m[:len(x)]+=x*g
    return m, gains
def valley(m):
    """between the partials: how far the noise lies under the energy of its whole half octave (dB, 0 = nothing but noise), per band and frame"""
    out=np.zeros((NB,NF))
    for N,bs in ((8192,range(0,3)),(4096,range(3,6)),(2048,range(6,NB))):
        w=np.hanning(N); x=np.concatenate([m,np.zeros(N)])
        S=np.stack([np.abs(np.fft.rfft(x[s:s+N]*w))**2 for s in np.clip((MID*SR-N/2).astype(int),0,max(0,len(m)-N//2))])
        for b in bs:
            c=S[:,int(BF[b]*2**-.25*N/SR):int(BF[b]*2**.25*N/SR)+1]; out[b]=10*np.log10(np.minimum(1,(np.median(c,1)/.693+1e-14)/(c.mean(1)+1e-14)))
    return out
def tail_floor(m):
    """what the recording still has where the drum is over: per band"""
    n=len(m); k=max(int(.03*SR),n//12); B=bands(m, edges=np.array([max(0,(n-k)/SR-.0),n/SR-.002])); return B[:,0]
def model_db(p, t=MID):
    a1,t1,a2,ta,t2=p; l1=13.8155/np.exp(t1); l2=13.8155/np.exp(t2); la=1/np.exp(ta); la=np.where(abs(la-l2)<1e-3*la,la*1.002,la)
    s=np.zeros(NF)
    for fr in (.2,.5,.8):
        x=EDGE[:-1]+(EDGE[1:]-EDGE[:-1])*fr
        s+=10**(a1/10)*np.exp(-l1*x)+10**(a2/10)*np.maximum(la/(la-l2)*(np.exp(-l2*x)-np.exp(-la*x)),0)
    return 10*np.log10(s/3+1e-15)
CARE=np.ones(NF)
def fit_band(T, top, fl, start=None, ta_max=.06, two=True):
    """T: dB per frame; top: loudest cell of all bands; fl: below this nothing counts"""
    H=np.maximum(T,top-60); LW=np.where((CARE>0)&(T>-139),.4,.0) # (too loud where the recording is quiet: that is heard)
    ok=T>fl; W=np.where(ok,np.clip((T-(top-66))/40,.05,1.),.25)*CARE; ok=ok&(CARE>0); T=np.maximum(T,fl)
    if T.max()<=fl+1 or not ok.any(): return [-90.,np.log(.004),-90.,np.log(.002),np.log(.05)]
    def res(p):
        M=model_db(p); r=np.where(ok,M-T,np.maximum(M-fl,0)); return np.concatenate([W*np.clip(r,-40,40),LW*np.clip(M-H,0,40),[.03*(p[3]-np.log(.003)),.02*(p[1]-np.log(.006))]])
    pk=T.max(); i=int(np.argmax(T)); best=None
    lo=[top-110,np.log(.0015),top-110,np.log(.0003),np.log(.012)]; hi=[top+14,np.log(.06),top+14,np.log(ta_max),np.log(15.)]
    S=[start] if start is not None else []
    late=np.where(ok)[0][-1]; t2=max(.02,min(10,MID[late]*60/max(4.,pk-T[late]+6)))
    S+=[[pk,np.log(.006),pk-10,np.log(.002),np.log(t2)],[pk-8,np.log(.004),pk,np.log(max(.0006,min(ta_max*.8,MID[i]*.6))),np.log(t2)],[pk,np.log(.02),pk-22,np.log(.004),np.log(t2*2)]]
    for s in S:
        s=np.clip(s,np.array(lo)+1e-6,np.array(hi)-1e-6)
        try: r=least_squares(res,s,bounds=(lo,hi),max_nfev=60)
        except Exception: continue
        if best is None or r.cost<best.cost: best=r
    return list(best.x)
def render(jobs):
    d=tempfile.mkdtemp(prefix='rend'); json.dump(jobs,open(d+'/j.json','w'))
    r=subprocess.run(['node',HERE+'/rend.mjs',d+'/j.json',d],capture_output=True,text=True)
    if r.returncode: raise Exception(r.stderr[-1500:])
    o=[np.fromfile('%s/%s.f32'%(d,j['id']),np.float32).astype(float).reshape(len(j.get('seeds',[1])),-1) for j in jobs]; shutil.rmtree(d); return o
ZERO=[[2.40483,5.52008,8.65373,11.79153,14.93092],[3.83171,7.01559,10.17347,13.32369,16.47063],[5.13562,8.41724,11.61984,14.79595,17.95982],[6.38016,9.76102,13.0152,16.22347],[7.58834,11.06471,14.37254,17.616],[8.77148,12.3386,15.70017],[9.93611,13.58929,17.00382],[11.08637,14.82127,18.28758],[12.22509,16.03777],[13.3543,17.24122],[14.4755,18.43346]]
SH=sorted([(j,m,i) for m,l in enumerate(ZERO) for i,j in enumerate(l)])
def shapes(ratios, kind):
    """which shape of a round skin each partial is: the nearest free one (round ones first for the lowest)"""
    out=[]; used=set()
    for k,r in enumerate(ratios):
        c=[(abs(np.log((j/2.40483)**(1.0 if kind!='skin' else .95)/r))+(0 if m<4 else .05*m),i) for i,(j,m,_) in enumerate(SH) if i not in used] if k else [(0,0)]
        i=min(c)[1]; used.add(i); out.append(i)
    return out
def model_beat(p, beats):
    """as model_db, for a clap that comes in several bursts; what lingers starts with the last"""
    a1,t1,a2,ta,t2=p; l1=13.8155/np.exp(t1); l2=13.8155/np.exp(t2); la=1/np.exp(ta); la=np.where(abs(la-l2)<1e-3*la,la*1.002,la); s=np.zeros(NF); n=8
    for fr in (np.arange(n)+.5)/n:
        x=EDGE[:-1]+(EDGE[1:]-EDGE[:-1])*fr
        for i,(at,by) in enumerate(beats):
            u=x-at; on=u>=0; u=np.maximum(u,0); s+=on*by*by*10**(a1/10)*np.exp(-l1*u)
            if i==len(beats)-1: s+=on*by*by*10**(a2/10)*np.maximum(la/(la-l2)*(np.exp(-l2*u)-np.exp(-la*u)),0)
    return 10*np.log10(s/n+1e-15)
KEYS=('a1','t1','a2','ta','t2')
def fit(spec, verbose=True):
    """spec: name, kind, layers (files of every strength, soft to hard; each a list of microphones), mix, ref, near, or states: [{at, layers ...}], the first the one the partials come from"""
    global model_db
    kind=spec['kind']; skin=kind in ('kick','snare','tom','skin'); states=spec.get('states') or [dict(at=0)]; made=[]; make=None; info=[]; plain=model_db
    if spec.get('beat'): model_db=lambda p,b=spec['beat']: model_beat(p,b)
    try:
        def all_of(extra):
            q=[]; mk=None
            for more in states: q.append(one_state({**spec,**more,**extra},kind,skin,mk)); mk=q[0][0]
            return q
        made=all_of({})
        if spec.get('novel') and spec.get('top') is None and made[0][0].get('top'):
            # does the edge that was found really belong to a converter? Only if the sound comes closer with it
            other=all_of(dict(top=0))
            if sum(o['d'] for _,o in other)<=sum(o['d'] for _,o in made): made=other
        make=made[0][0]
    finally: model_db=plain
    if len(states)>1:
        order=sorted(range(len(states)),key=lambda i:states[i]['at']); make=dict(made[0][0]); make['ax']=spec['ax']; make['st']=[dict(at=states[i]['at'],**made[i][0]['st'][0]) for i in order]
        ev=[m[0]['ev'] for m in made]; make['ev']=[round(float(np.mean([e[k] for e in ev])),3) for k in range(6)]
    if verbose:
        for (m,o),st in zip(made,states):
            print('%-9s %-7s%s hz %.0f ring %.2f bend %.2f rise %.0f P %d | bands %s | recording %.2f, takes %s | ev %s'%(spec['name'],kind,' @%.2f'%st['at'] if len(states)>1 else '',m['hz'],m['ring'],m['bend'],m.get('rise',0)*1000,len(m['f']),' '.join('%.1f'%h for h in o['hist']),o['d'],'%.2f'%o['d0'] if o['d0'] else '-',m['ev']),flush=True)
    return make,[o for _,o in made]
def one_state(spec, kind, skin, given):
    if spec.get('alt'):
        # several ways to take it apart: the one that comes closest
        best=None
        for more in spec['alt']:
            r=one_state({**spec,'alt':None,**more},kind,skin,given)
            if spec.get('show'): print('   way %s: %.2f'%(more,r[1]['d']),flush=True)
            if best is None or r[1]['d']<best[1]['d']: best=r
        return best
    S=spec['layers']; mix=spec.get('mix',[(0,1)]); thr=spec.get('thr',-34); target=spec.get('lu',TARGET[kind])
    # the reference: a strong hit, about 3 dB under the hardest
    ref=spec['ref']; m,g=mixdown(S[ref],mix,thr=thr,kind=kind); L0=lu(m); gain=10**((target-L0)/20); m=m*gain
    if spec.get('cut'): m=m[:int(spec['cut']*SR)]
    near=[m]
    for i in spec.get('near',[]):
        x,_=mixdown(S[i],mix,g,thr,kind); x=x[:len(m)] if spec.get('cut') else x; near.append(x*10**((target-lu(x))/20))
    if len(near)==1 or not spec.get('near'): pass
    fl=np.maximum(tail_floor(m)+6,-125) if not spec.get('nofloor') else np.full(NB,-125.)
    E=10*np.log10(np.mean([10**(bands(x)/10) for x in near],0)); top=E.max(); fl=np.maximum(fl,top-72)
    E[:, EDGE[:-1]>=min(len(x) for x in near)/SR-.004]=-140
    ends=None; CARE[:]=1
    if spec.get('novel'):
        # a machine lets go of a sound: from some moment on it falls much faster than before (or its recording is simply cut off)
        c_=np.sqrt(np.convolve(m**2,np.ones(96)/96,'same')); c_=np.where(c_>c_.max()*10**(-50/20))[0][-1]/SR; st_=float(np.clip(c_/25,.002,.01)); k_=int(st_*SR); n_=len(m)//k_; e_=np.array([10*np.log10((m[i*k_:(i+1)*k_]**2).mean()+1e-13) for i in range(n_)]); pk_=int(np.argmax(e_)); t_=(np.arange(n_)+.5)*st_; use=np.arange(n_)>=pk_+1; use&=e_>e_.max()-58; x_,y_=t_[use],e_[use]; best_=None
        if len(x_)>=10:
            r1=((np.polyval(np.polyfit(x_,y_,1),x_)-y_)**2).mean()
            for c in range(5,len(x_)-3):
                tb=x_[c]; A_=np.stack([np.ones_like(x_),x_,np.maximum(0,x_-tb)],1); q_=np.linalg.lstsq(A_,y_,rcond=None)[0]; r2=((A_@q_-y_)**2).mean()
                if best_ is None or r2<best_[0]: best_=(r2,tb,q_)
            r2,tb,q_=best_
            if q_[2]<-50 and q_[2]<.7*q_[1] and r2<r1*.6: ends=(round(float(tb),4),round(float(np.clip(60/-q_[2],.012,1.2)),4))
        cut_=[i for i in range(pk_+2,n_-2) if e_[i-1]>e_.max()-40 and e_[i+1]<e_[i-1]-17 and e_[i+2]<e_[i-1]-17 and e_[i+2:].max()<e_.max()-56]
        if cut_: ends=(round(cut_[0]*st_,4),round(float(np.clip(2*st_*60/max(17,e_[cut_[0]-1]-e_[cut_[0]+1]),.004,.02)),4)); m=m[:int((cut_[0]+1.5)*k_)]; near=[x[:len(m)] for x in near]; E[:,EDGE[:-1]>=ends[0]]=-140
        if ends is None and e_[-1]>e_.max()-42: ends=(round(len(m)/SR-.004,4),.02)
        if ends: CARE[EDGE[:-1]>=ends[0]-.002]=0
    # partials
    P=spec.get('P',{'kick':16,'snare':18,'tom':16,'skin':16,'wood':14,'metal':24,'clap':0,'shaker':0}.get(kind,60)); exact=skin or kind in ('wood','metal')
    o=dict(P=P,fmin=spec.get('fmin',34 if kind=='kick' else 60),fmax=spec.get('fmax',{'kick':900,'tom':1700,'snare':2200,'skin':2600,'wood':8000,'metal':9500}.get(kind,7000)),t0=spec.get('t0',.03 if skin else .012 if exact else .05),t1=min(spec.get('t1',.8 if exact else 2.4),max(.1,ends[0] if ends else len(m)/SR)),floor=spec.get('tf',44 if exact else 50),sep=spec.get('sep',9 if skin else 20 if exact else 5),rel=spec.get('rel',.05 if skin else .02 if exact else .009))
    G=0; m1=m; T=[]; c_=np.sqrt(np.convolve(m**2,np.ones(96)/96,'same')); Leff=float(np.where(c_>c_.max()*10**(-45/20))[0][-1]/SR); quick=spec.get('quick',kind in ('wood','metal') and Leff<.07)
    if skin and P:
        lo,hi=spec.get('fund',{'kick':(38,110),'snare':(130,420),'tom':(55,320),'skin':(60,450)}[kind])
        if spec.get('sweep'):
            # a machine: one oscillator that is pulled down further and faster than any skin
            lo,hi=spec['sweep']; osc,al,aph,left=oscillator(m,o['fmax'],lo,hi,spec.get('t1',.7),spec.get('K',5)); fi=osc['f']; G=osc['G']; tau=osc['tau']
            print('   %s: %.1f Hz, starts %.2f higher for %.1f ms, falls in %.1f ms, loud for %.0f ms, T60 %.2f, leaves %.1f dB; harmonics %s'%(spec['name'],fi,G,osc['tc']*1000,tau*1000,osc['hold']*1000,osc['T'],10*np.log10(left),' '.join('%.0f'%v for v in al)))
        elif spec.get('G') is not None: G,tau=spec['G']; t=np.arange(len(m))/SR; ph=t+G*tau*(1-np.exp(-t/tau)); m1=np.interp(np.arange(0,ph[-1],1/SR),ph,m); fi=0
        else: m1,G,tau,fi=straighten(m,lo,hi,f0=spec.get('f0'))
        print('   %s: %.0f Hz falls by %.2f in %.0f ms'%(spec['name'],fi,G,tau*1000))
    tmax=spec.get('tmax',2.5 if skin else 12.)
    if given: T=tones_at(m,[given['hz']*r for r in given['f']],t1=min(2.4,ends[0] if ends else len(m)/SR)) if len(given['f']) else []
    elif spec.get('sweep'): T=[[osc['f']*(k+1),float(min(5,al[k])),osc['T'],float(aph[k])] for k in range(len(al)) if al[k]>al.max()-46]
    elif P and quick: T=brief(m1,spec.get('Q',14),o['fmax'],.0004,min(o['t1'],Leff*1.3,.35),o['fmin'])
    elif P: T=tones(m1,**o)
    if T:
        t1=min(o['t1'],len(m1)/SR)
        if spec.get('sweep'): pass
        elif spec.get('env') and not given: T=[[t[0],float(min(5.,t[1])),min(t[2],tmax),float(i*2.4)] for i,t in enumerate(T)] # (loudness from the envelope around each pitch: what the room sends back at that pitch counts as well)
        elif exact and not given:
            # all of them at once: least squares on the wave itself, with their phases
            r0=spec.get('r0',.0005 if quick else .002); tmin=spec.get('tmin',.012 if skin else .004 if quick else .006); more=dict(t0=r0,t1=min(t1,.6 if skin else .3),tmin=tmin,tmax=tmax)
            r=refine(m1,T,o['fmax'],**more)
            if skin and spec.get('G') is None:
                # the fall and the partials in turns: each knows the other better every time
                for _ in range(3):
                    c,G2,tau2,k=fall(m,r[0],r[2],G,tau,o['fmax'],r0,min(t1,.6)); m2=warp(m,G2,tau2); a=refine(m2,[[q*k,0,b] for q,b in zip(r[0],r[2])],o['fmax'],**more)
                    if a[4]>=r[4]*.97: break
                    r=a; G,tau,m1=G2,tau2,m2
                print('   %s: falls by %.2f in %.0f ms'%(spec['name'],G,tau*1000))
            f,l,t60,ph,left=grown(m1,[[a,b,c] for a,b,c in zip(*r[:3])],o['fmax'],more=spec.get('more',(6,4) if skin else (4,)),fmin=o['fmin'],**more)
            keep=np.array(l)>max(l)-o['floor']-6; T=[[a,min(b,5.),c,d] for a,b,c,d,k in zip(f,l,t60,ph,keep) if k]
            print('   %s: %d partials leave %.1f dB'%(spec['name'],len(T),10*np.log10(left)))
        else:
            c=weigh(m1,[t[0] for t in T],[min(t[2],12.) for t in T],o['fmax'],.03,min(t1,1.2)); T=[[t[0],float(min(5.,20*np.log10(abs(z)+1e-9))),min(t[2],tmax),float(np.angle(z))] for t,z in zip(T,c)]
    if spec.get('show',0)>1: print('   '+' | '.join('%.0f %.0f %.2f'%tuple(t[:3]) for t in T))
    if given: hz,ring=given['hz'],given['ring']
    elif T:
        # the pitch everything is measured against: the lowest strong one
        carry=lambda t: t[1]+10*np.log10(min(1.,t[2]))-(np.log2(t[0]/(min(q[0] for q in T)))*4 if skin or kind in('wood','metal') else 0)
        base=spec.get('hz') or max(T,key=carry)[0]; T.sort(key=lambda t:t[0]); k0=min(range(len(T)),key=lambda i:abs(T[i][0]-base)); T=[T[k0]]+T[:k0]+T[k0+1:]
        hz=T[0][0]; ring=spec.get('ring') or float(np.clip(np.exp(np.average([np.log(min(tmax,t[2])) for t in T],weights=[10**(t[1]/20)*min(1,t[2]) for t in T])),.03,tmax))
    else: hz,ring=spec.get('hz',1000.),spec.get('ring',.2)
    f=[t[0]/hz for t in T]
    make=dict(n=spec['name'],hz=round(hz,2),ring=round(ring,3),spot=spec.get('spot',.2),own=spec.get('own',1),w=spec.get('w',{'kick':0,'snare':.3,'tom':.25,'skin':.3,'hat':.55,'cymbal':.7,'clap':.5,'wood':.2,'metal':.2,'shaker':.4}[kind]),bend=spec.get('bend',0.),ev=[1,.05,1,.1,1,.1],f=f,sh=shapes(f,kind) if skin else [])
    if ends: make['end'],make['gone']=ends
    for k in ('gr','osc','beat'):
        if spec.get(k): make[k]=spec[k]
    N14=lambda v:[v]*NB
    top_=spec.get('top')
    if top_ is None and spec.get('novel'):
        # a converter that lets nothing through above: where the spectrum breaks off
        S_=np.abs(np.fft.rfft(m[:min(len(m),SR)]*np.exp(-np.arange(min(len(m),SR))/SR/.3),1<<16))**2; fr_=np.fft.rfftfreq(1<<16,1/SR); c_=np.concatenate([[0],np.cumsum(S_)]); e_=lambda a,b:(c_[int(b/SR*65536)]-c_[int(a/SR*65536)])/(b-a); best_=(13.,0)
        for f_ in 2500*2**(np.arange(0,33)/12):
            if f_>17500: break
            d_=10*np.log10((e_(f_*.8,f_)+1e-20)/(e_(f_*1.12,min(f_*1.4,23500))+1e-20)); lvl=10*np.log10(e_(f_*.8,f_)/S_.max()+1e-20)
            if d_>best_[0] and lvl>-62: best_=(d_,f_)
        top_=best_[1]
    if given: top_=given.get('top')
    if top_: make['top']=round(float(top_))
    st=dict(a=[float(t[1]) for t in T],t=[max(.004,min(tmax,t[2])) for t in T],ph=[float(t[3]%(2*np.pi)) for t in T],a1=N14(-150),t1=N14(.004),a2=N14(-150),ta=N14(.002),t2=N14(.05)); make['st']=[st]
    if make.get('end'): st['end']=make.pop('end'); st['gone']=make.pop('gone')
    secs=min(3.8,max(.25,len(m)/SR)); q=dict(spec.get('q',{})); job=lambda only=None,seeds=(1,2,3),**k: dict(id='x',kind=kind,make=make,q=q,secs=secs,seeds=list(seeds),only=only,**k)
    Et=np.full((NB,NF),-140.)
    if T:
        if spec.get('sweep'): make['bend']=.5; make['fall']=[round(float(G),3),round(float(tau),5),round(float(osc['tc']),5)]; make['hold']=round(float(osc['hold']),4)
        elif skin and 'bend' not in spec:
            b0=float(np.sqrt(((1+G)**2-1)/3)); best=(1e9,0)
            for bend in sorted({0,round(b0*.6,3),round(b0*.8,3),round(b0,3),round(b0*1.25,3),.12}):
                make['bend']=bend; y=render([job('tones',(1,))])[0][0]; k=int(.35*SR); lp=sg.butter(4,min(900,hz*4.5),fs=SR,output='sos'); d=dist(sg.sosfilt(lp,near[0][:k]),sg.sosfilt(lp,y[:k]),.35,45)
                if d<best[0]: best=(d,bend)
            make['bend']=best[1]
        if given: make['rise']=given.get('rise',0)
        elif not exact and P>8:
            js=[]; R_=(0,.002,.005,.009,.014,.02,.03,.042)
            for r in R_: js.append(dict(job('tones',(1,)),make=dict(make,rise=r),id='r%d'%int(r*1e4),secs=min(secs,.3)))
            ref_=E[:, :16]; b0=min(NB-1,max(0,int(2*np.log2(1500/180)))); co=[]
            for Y in render(js): B=bands(Y[0])[:, :16]; co.append(np.maximum(B-ref_,0)[:b0+3].sum()+.35*np.maximum(ref_-B,0)[:b0-1].clip(0,12).sum())
            make['rise']=R_[int(np.argmin(co))]
        y=render([job('tones',(1,))])[0][0]; Et=bands(y)
        if True:
            # so many partials overlap that each alone is measured a little too loud or too long: together they may nowhere be louder than the recording
            fb=np.clip(np.round(2*np.log2(np.array([t[0] for t in T])/180)),0,NB-1).astype(int); tt=MID
            for _ in range(5):
                for b in range(NB):
                    who=np.where(fb==b)[0]
                    if not len(who): continue
                    ok=(E[b]>fl[b]+2)&(Et[b]>E[b]-9)&(np.arange(NF)>1)&(CARE>0)
                    if skin and (E[b][ok].max() if ok.any() else -200)>top-14: continue # (what carries the drum was fitted to the wave itself)
                    if ok.sum()<4: continue
                    x=tt[ok]; d=Et[b][ok]-E[b][ok]; w_=np.sqrt(np.clip((E[b][ok]-(top-66))/40,.05,1)); A=np.stack([np.ones_like(x),x],1)*w_[:,None]; al,be=np.linalg.lstsq(A,d*w_,rcond=None)[0]
                    for i in who:
                        st['a'][i]=float(st['a'][i]-.7*max(0,al+1.5)); 
                        if be>0: st['t'][i]=float(1/(1/st['t'][i]+.8*be/60))
                y=render([job('tones',(1,))])[0][0]; Et=bands(y)
    # the dense part: what is left of the energy. Bands in which partials alone carry the sound do not need noise to fill the gaps between two beats
    want=10**(E/10)-10**(Et/10); left=np.where(want>10**(E/10)*.08,10*np.log10(np.maximum(want,1e-15)),E-11)
    hist=[]; tam={'cymbal':.25,'hat':.08,'shaker':.09}.get(kind,.045); best=None
    w=np.where((E>fl[:,None])&(E>top-60),1.,0)*CARE; share=np.clip((10**(left/10))/(10**(E/10)),0,1)
    V=np.mean([valley(x) for x in near],0) if T else None
    for way in ((0,1) if T else (0,)):
        goal=np.minimum(left,E+V) if way else left.copy(); pars=[None]*NB
        for it in range(spec.get('rounds',7)):
            for b in range(NB): pars[b]=fit_band(goal[b],top,max(fl[b],-125)-(25 if way else 0),pars[b],tam)
            P5=np.array(pars); st['a1']=list(P5[:,0]); st['t1']=list(np.exp(P5[:,1])); st['a2']=list(P5[:,2]); st['ta']=list(np.exp(P5[:,3])); st['t2']=list(np.exp(P5[:,4]))
            Y=render([job(None,(1,2,3,4))])[0]; B=10*np.log10(np.mean([10**(bands(y)/10) for y in Y],0)); D=np.clip(E-B,-15,15); err=(np.abs(D)*w).sum()/w.sum(); hist.append(err)
            ds=np.mean([dist(near[0],y,min(secs,1.6)) for y in Y[:3]])
            if best is None or ds<best[0]: best=(ds,json.loads(json.dumps(st)),err,way,it)
            base=np.minimum(left,E+V) if way else left
            if way: goal=goal+np.where(w>0,np.clip(E+V-B-np.mean([valley(y) for y in Y[:2]],0),-15,15)*(.7 if it<3 else .4),0)
            else: goal=goal+np.where(w>0,D*(.7 if it<3 else .4)*np.maximum(share,.25),0)
            goal=np.clip(goal,base-24,base+9)
    if spec.get('show'): print('   dense: way %d, round %d, %.2f'%(best[3],best[4],best[0]))
    make['st']=[best[1]]
    if not T and not given and kind in ('hat','cymbal','clap','shaker'):
        k_=int(.008*SR); n_=min(len(m),int((ends[0] if ends else 9)*SR))//k_; e_=np.array([10*np.log10((m[i*k_:(i+1)*k_]**2).mean()+1e-13) for i in range(max(2,n_))]); a_=int(np.argmax(e_)); u_=np.where((np.arange(len(e_))>=a_)&(e_>e_.max()-36))[0]; g_=np.polyfit(u_*.008,e_[u_],1)[0] if len(u_)>2 else -400; make['ring']=round(float(np.clip(60/max(-g_,4),.03,8.)),3)
    # the best throw of the dice for the first moment
    if not given:
        seeds=range(1,17); js=[]
        for s in seeds: js.append(dict(job(None,(1,2)),make=dict(make,own=s),id='s%d'%s,secs=min(secs,.5)))
        ds=[np.mean([dist(near[0],y,.12) for y in Y]) for Y in render(js)]; make['own']=int(list(seeds)[int(np.argmin(ds))])
    Y=render([job(None,(1,2,3))])[0]; d1=float(np.mean([dist(near[0],y) for y in Y])); d0=float(np.mean([dist(near[0],x) for x in near[1:]])) if len(near)>1 else None
    # velocity: how much more the highs grow than the loudness
    if len(S)>3 and not spec.get('novel'):
        rows=[]
        for i in spec.get('vels',range(0,len(S))):
            try: x,_=mixdown(S[i],mix,g,thr,kind)
            except Exception: continue
            x=x*gain; B=bands(x); rows.append((lu(x),10*np.log10((10**(B[:,:6]/10)*np.diff(EDGE)[:6]).sum(1)/EDGE[6]+1e-14),10*np.log10((10**(B[:,8:15]/10)*np.diff(EDGE)[8:15]).sum(1)/(EDGE[15]-EDGE[8])+1e-14)))
        l=np.array([r[0] for r in rows]); r0=lu(m); use=(l>r0-24)&(l<r0+6)
        if use.sum()>3 and np.ptp(l[use])>5:
            sl=[]; oct_=np.arange(NB)/2-2.5
            for k in (1,2):
                Yv=np.array([r[k] for r in rows])[use]; s=np.array([np.polyfit(l[use],Yv[:,b],1)[0] for b in range(NB)]); s=np.clip(s,.4,2.4); c=np.polyfit(oct_[2:],s[2:],1); sl+= [float(np.clip(c[1],.6,1.7)),float(np.clip(c[0],-.05,.3))]
            make['ev']=[round(v,3) for v in (sl[2],sl[3],sl[0],sl[1],sl[2],sl[3])]
    return make, dict(d=d1,d0=d0,near=near,sim=Y,err=best[2],hist=hist)
