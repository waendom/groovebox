# out/*.json -> js/audio/drum/makes.js : compact numbers, one character each
import os, sys; HERE=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0,HERE)
import sys, json, os, math; pass
from order import ORDER, SOURCES
A=''.join(chr(c) for c in range(35,127) if chr(c) not in "\\'`~")[:88]; assert len(A)==88
dB=lambda v:A[max(0,min(87,round(6-v if v>-60 else 66+(-60-v)/2.5)))]
tm=lambda s:A[max(0,min(87,round(math.log(max(s,.001)/.001)/math.log(20000)*87)))]
def ratio(r): v=max(0,min(88*88-1,round((math.log2(r)+2)/10*88*88))); return A[v//88]+A[v%88]
ph=lambda p:A[round((p%(2*math.pi))/(2*math.pi)*88)%88]
g=lambda x,n=3: float(('%.'+str(n)+'g')%x)
import numpy as np
from specs import SPECS
WHERE={}; STATES={}
for s_ in SPECS:
    STATES[(s_['kind'],s_['name'])]=[q.get('at',0) for q in (s_.get('states') or [s_])]
    f=(s_.get('states') or [s_])[0]['layers']; WHERE[(s_['kind'],s_['name'])]=(f[0][0] if isinstance(f[0][0],str) else f[0][0][0]) if f else ''
SPEC={(s_['kind'],s_['name']):s_ for s_ in SPECS}
RANGE=dict(kick=(36,100),snare=(120,330),tom=(45,260),skin=(60,620))
def rebase(m,kind):
    # TUNE names the strongest low tone; it comes first, the others by pitch
    if kind not in RANGE or m.get('fall'): return
    f=[m['hz']*r for r in m['f']]; s=m['st'][0]; lo,hi=RANGE[kind]; ok=[i for i in range(len(f)) if lo<=f[i]<=hi]
    if not ok: return
    b=max(ok,key=lambda i:s['a'][i]+10*math.log10(min(1,s['t'][i]))-4*math.log2(f[i]/lo)); o=[b]+sorted((i for i in range(len(f)) if i!=b),key=lambda i:f[i]); m['f']=[f[i]/f[b] for i in o]; m['hz']=round(f[b],2)
    if m.get('sh'): m['sh']=[m['sh'][i] for i in o]
    for q in m['st']:
        for k in ('a','t','ph'): q[k]=[q[k][i] for i in o]
def clear(m,kind,where='',name=''):
    # A skin's body is its partials. What is left there in a recording, and what goes on hissing after the stick, is mostly the room, the snare
    # that rattles along and the microphone: as noise it makes a kick scratch. Down where the partials say it all it is taken back, above it
    # may only be as short as a stick: that itself stays as measured
    if m.get('mach') or where.startswith('tidal') or kind not in ('kick','tom','skin'): return
    low,late,far,longest=dict(kick=(650,14,2,.04),tom=(500,8,2,.08),skin=(400,6,2,.14))[kind]
    for s in m['st']:
        for b in range(14):
            f=180*2**(b/2)
            if f<low: s['a1'][b]-=late; s['a2'][b]-=late
            else: s['a2'][b]-=far
            s['t2'][b]=min(s['t2'][b],max(longest,.3*(500/f)**1.5) if kind=='tom' else longest) # (a tom hums on for a moment)
        # what swings high up in a kick or a tom is there a crowd that dies away in a haze; two or three tones that stand for it would be left
        # whistling alone. Only on an open drum with one low note they are really there and may ring
        if (kind!='skin' or name=='FRAME') and name not in ('JAZZ','MARCH'):
            f0,t0=(300,.1) if kind=='kick' else (450,.3)
            s['t']=[min(t,max(.03,t0*(600/(m['hz']*f))**1.75)) if m['hz']*f>f0 else t for t,f in zip(s['t'],m['f'])]
def levelled(kind,name):
    # every state as loud as such a drum sits in a mix, and as much louder with a harder hit as every other (how its colour changes with it stays measured)
    from fit import render, lu, TARGET
    src=HERE+'/out/%s_%s.json'%(kind,name.replace(' ','_')); dst=src.replace('/out/','/lev/'); os.makedirs(HERE+'/lev',exist_ok=True)
    if os.path.exists(dst) and os.path.getmtime(dst)>os.path.getmtime(src): return json.load(open(dst))
    d=json.load(open(src)); m=d['make']; sp=SPEC[(kind,name)]; stt=sp.get('states') or [sp]; want={round(q.get('at',0),3):q.get('lu',sp.get('lu',TARGET[kind])) for q in stt}
    rebase(m,kind)
    clear(m,kind,WHERE[(kind,name)],name)
    job=lambda i,on,vel: dict(id=i,kind=kind,make=m,q=dict(vel=vel),on=on if len(m['st'])>1 else None,secs=.6,seeds=[1,2,3,4,5])
    mean=lambda Y: float(np.mean([lu(y) for y in Y]))
    for _ in range(3):
        ons=[s.get('at',0) for s in m['st']]; Y=render([job('a%d'%i,on,.8) for i,on in enumerate(ons)])
        for s,on,y in zip(m['st'],ons,Y):
            o=want[round(on,3)]-mean(y)
            for k in ('a','a1','a2'): s[k]=[v+o for v in s[k]]
        lo,hi=render([job('l',ons[-1] if kind=='hat' else ons[0],.35),job('h',ons[-1] if kind=='hat' else ons[0],1.)]); S=lambda v:20*math.log10(.05+.95*v**1.55); sl=(mean(hi)-mean(lo))/(S(1)-S(.35))
        for k in (0,2,4): m['ev'][k]=float(np.clip(m['ev'][k]+(1.02-sl),.4,2.))
    if kind in ('kick','tom'):
        # deep drums count little for the ear and much for the peak: no higher than 0.4 at a strong hit, so that a hard one stays clear of the limiter
        for s,y in zip(m['st'],render([job('a%d'%i,on,.8) for i,on in enumerate(ons)])):
            o=min(0.,20*math.log10(.4/float(np.mean([np.abs(q).max() for q in y]))))
            for k in ('a','a1','a2'): s[k]=[v+o for v in s[k]]
    m['pk']=[]
    for s,on,y in zip(m['st'],ons,render([job('a%d'%i,on,.8) for i,on in enumerate(ons)])): s['pk']=float(np.mean([np.abs(q).max() for q in y])); s['len']=float(np.mean([(lambda e:np.where(e>e.max()*10**(-46/20))[0][-1]/48000)(np.sqrt(np.convolve(q**2,np.ones(480)/480,'same'))) for q in render([dict(job('x',on,.8),secs=8 if kind in ('cymbal','hat','metal') else 3,seeds=[1])])[0]]))
    json.dump(d,open(dst,'w')); return d
KNOB=None
def grid(m,kind):
    # TUNE and RING turn in steps of 1/32 octave: the make's own pitch and ring are put on a step, the partials stay where they were measured
    global KNOB
    if KNOB is None:
        import subprocess
        KNOB=json.loads(subprocess.run(['node','-e',"import('"+os.path.realpath(HERE+'/../../js/state/schema.js')+"').then(s=>console.log(JSON.stringify([...Array(10)].map((_,m)=>s.drumRing(s.DRUM_REAL+m,0)))))"],capture_output=True,text=True).stdout)
    hz=m['hz']
    if len(m['f']):
        # (a ratio is kept from 1/4 up)
        F=[hz*f for f in m['f']]; lim=min(6900.,3.8*min(F)); q=m['st'][0]
        if hz>lim: hz=max((i for i in range(len(F)) if F[i]<=lim),key=lambda i:q['a'][i]+10*math.log10(min(1,q['t'][i]))); hz=F[hz]
    snap=lambda v,lo: lo*2**(min(255,max(0,round(32*math.log2(v/lo))))/32)
    h=snap(hz,30.); m['f']=[f*m['hz']/h for f in m['f']]; m['hz']=h; m['ring']=snap(m['ring'],KNOB[list(ORDER).index(kind)])
def line(kind,name,shown):
    d=levelled(kind,name); m=json.loads(json.dumps(d['make'])); grid(m,kind); P=len(m['f']); keep=list(range(P)); exact=kind not in('hat','cymbal')
    x={k:m[k] for k in ('rise','gr','osc','beat','fall','hold','top','ax') if m.get(k)}
    x={k:(g(v) if isinstance(v,float) else v) for k,v in x.items()}
    if d.get('mach',WHERE[(kind,name)].startswith('tidal')): x['mach']=1
    f=''.join(ratio(m['f'][i]) for i in keep); sh=''.join(A[m['sh'][i]] for i in keep) if m.get('sh') else ''
    st=[[g(s.get('at',0)),''.join(dB(s['a'][i]) for i in keep),''.join(ph(s['ph'][i]) for i in keep) if exact else '',''.join(tm(s['t'][i]) for i in keep),''.join(map(dB,s['a1']))+''.join(map(tm,s['t1']))+''.join(map(dB,s['a2']))+''.join(map(tm,s['ta']))+''.join(map(tm,s['t2']))] for s in m['st']]
    for q,s_ in zip(st,m['st']): q+=[g(s_['len']),g(s_['pk'])]+([g(s_['end']),g(s_.get('gone',.02))] if s_.get('end') else [])
    e=[shown,g(m['hz'],5),g(m['ring'],4),g(m['spot']),g(m['bend']/(1 if m.get('fall') else 1.25)),m['own'],g(m['w']),[g(v) for v in m['ev']],x,f,sh,st]
    js=lambda v: "'"+v+"'" if isinstance(v,str) else '['+', '.join(js(q) for q in v)+']' if isinstance(v,(list,tuple)) else '{ '+', '.join(k+': '+js(q) for k,q in v.items())+' }' if isinstance(v,dict) and v else '{}' if isinstance(v,dict) else repr(int(v)) if float(v).is_integer() else (repr(v).lstrip('0') if 0<v<1 else repr(v).replace('-0.','-.'))
    return '    '+js(e)+','
def unpack():
    # the stored fits, where nothing newer lies in out/
    os.makedirs(HERE+'/out',exist_ok=True)
    for k,v in json.load(open(HERE+'/fits.json')).items():
        f=HERE+'/out/%s.json'%k
        if not os.path.exists(f): json.dump(v,open(f,'w'))
def pack():
    import glob
    def rd(x): return float('%.5g'%x) if isinstance(x,float) else [rd(v) for v in x] if isinstance(x,list) else {k:rd(v) for k,v in x.items()} if isinstance(x,dict) else x
    A={os.path.basename(f)[:-5]:rd({k:v for k,v in json.load(open(f)).items() if k in ('kind','make','d','d0','mach')}) for f in sorted(glob.glob(HERE+'/out/*.json'))}
    for s_ in SPECS:
        k=s_['kind']+'_'+s_['name'].replace(' ','_')
        if k in A and WHERE[(s_['kind'],s_['name'])]: A[k]['mach']=int(WHERE[(s_['kind'],s_['name'])].startswith('tidal'))
    json.dump(A,open(HERE+'/fits.json','w'),separators=(',',':'))
HEAD=open(HERE+'/makes_head.js').read()
def write(path):
    o=[HEAD.rstrip()]
    o.append('const LIST = {')
    n=0; miss=[]
    for kind,items in ORDER.items():
        o.append('  %s: ['%kind)
        for it in items:
            name,shown=(it if isinstance(it,tuple) else (it,it))
            if not os.path.exists(HERE+'/out/%s_%s.json'%(kind,name.replace(' ','_'))): miss.append(kind+' '+name); continue
            o.append(line(kind,name,shown)); n+=1
        o.append('  ],')
    o.append('};'); o.append(open(HERE+'/makes_tail.js').read().rstrip()); open(path,'w').write('\n'.join(o)+'\n'); print(n,'makes',os.path.getsize(path)//1024,'KB; missing',miss)
if __name__=='__main__':
    unpack(); pack(); write(HERE+'/../../js/audio/drum/makes.js')
