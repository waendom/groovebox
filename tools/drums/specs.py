import os, sys; HERE=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0,HERE)
from lib import *
import glob, re
def vr(*pats, rr=(1,2,3,4), key=None):
    """layers from file patterns with {v} (strength) and {r} (take): soft to hard; one pattern per microphone (a tuple: averaged)"""
    first=pats[0][0] if isinstance(pats[0],tuple) else pats[0]; rx=re.escape(first).replace(r'\{v\}',r'(?P<v>\d+)').replace(r'\{r\}',r'(?P<r>\d+)',1).replace(r'\{r\}',r'\d+'); found=set()
    for f in glob.glob(R+glob.escape(first).replace('{v}','*').replace('{r}','*')):
        m=re.fullmatch(rx,f[len(R):])
        if m: found.add((int(m['v']) if 'v' in m.groupdict() and m['v'] else 0,int(m['r']) if '{r}' in first else 1))
    out=[]; vs=[]
    for v,r in sorted(found):
        if r not in rr: continue
        fs=[tuple(q.replace('{v}',str(v)).replace('{r}',str(r)) for q in p) if isinstance(p,tuple) else p.replace('{v}',str(v)).replace('{r}',str(r)) for p in pats]
        if all(os.path.exists(R+q) for f in fs for q in (f if isinstance(f,tuple) else (f,))): out.append(fs); vs.append(v)
    return out,vs
def pick(layers, at=.8):
    out,vs=layers; u=sorted(set(vs))
    if not u: return dict(layers=[],ref=0,near=[])
    v=u[min(len(u)-1,int(round(at*(len(u)-1))))]; i=[k for k,x in enumerate(vs) if x==v]; near=i[1:4]
    if not near: near=[k for k in (i[0]-1,i[0]+1) if 0<=k<len(out)]
    return dict(layers=out,ref=i[0],near=near)
D='DrumGizmo.DRSKit/DrumGizmo/DRSKit/Samples/'; RU='karoryfer.big-rusty-drums/Samples/'; FR='karoryfer.frankensnare/Samples/'; GO='karoryfer.gogodze-phu-vol-ii/Samples/'; UN='karoryfer.unruly-drums/Samples/'; SW='karoryfer.swirly-drums/Samples/'; VI='virtuosity_drums/Samples/'; VC='VCSL/'; ID=VC+'Idiophones/Struck Idiophones/'; ME=VC+'Membranophones/Struck Membranophones/'; MU='DrumGizmo.MuldjordKit/DrumGizmo/MuldjordKit/Samples/'; TM='tidal-drum-machines/machines/'
def drs(k,chs,ref,near,**o):
    n=max([int(f.split('/')[-1].split('-')[0]) for f in glob.glob(R+D+k+'/*')] or [0]); return dict(layers=[[tuple(D+f'{k}/{i}-{k}-{q}.flac' for q in c) if isinstance(c,tuple) else D+f'{k}/{i}-{k}-{c}.flac' for c in chs] for i in range(1,n+1)],ref=ref-1,near=[i-1 for i in near],**o)
def mul(k,chs,at=.8,**o):
    n=sorted({int(f.split('/')[-1].split('-')[0]) for f in glob.glob(R+MU+k+'/*')}); out=[[tuple(MU+f'{k}/{i}-{k}-{q}.flac' for q in c) if isinstance(c,tuple) else MU+f'{k}/{i}-{k}-{c}.flac' for c in chs] for i in n]; out=[x for x in out if all(os.path.exists(R+q) for f in x for q in (f if isinstance(f,tuple) else (f,)))]
    r=int(round(at*(len(out)-1))); return dict(layers=out,ref=r,near=[i for i in (r-1,r+1,r+2) if 0<=i<len(out)],**o)
OH=('OHL','OHR')
SN=[(0,1),(-6,-1),(-9,1)]
def snare(code,name,what='basic',pre='sn',**o): a=FR+f'{code}_{what}/'; return dict(name=name,kind='snare',mix=SN,**pick(vr(a+f'top/{pre}_vl{{v}}_rr{{r}}.flac',a+f'btm/{pre}_vl{{v}}_rr{{r}}.flac',a+f'oh/{pre}_vl{{v}}_rr{{r}}.flac')),**o)
def one(name,kind,*files,**o): fs=[f if f.lower().endswith('.wav') or f.endswith('.flac') else f+'.wav' for f in files]; return dict(name=name,kind=kind,layers=[[f] for f in fs],ref=o.pop('ref',0),near=o.pop('near',[]),**o)
SPECS=[
 # ---- kicks
 dict(name='STUDIO',kind='kick',spot=.06,mix=[(0,1),(-2,1)],**drs('Kdrum_with_contact',['Kdrum_back','Kdrum_front'],18,[16,19,20])),
 dict(name='ROCK 22',kind='kick',spot=.06,mix=[(0,1),(-12,1)],**mul('KdrumL',['KdrumL',OH])),
 dict(name='BIG 24',kind='kick',spot=.08,mix=[(0,1),(-10,1)],**pick(vr(RU+'kick_24/kick/kick/k_vl{v}_rr{r}.flac',RU+'kick_24/kick/oh/k_vl{v}_rr{r}.flac'))),
 dict(name='OPEN 24',kind='kick',spot=.08,mix=[(0,1),(-10,1)],**pick(vr(RU+'kick_24_nodamp/kick/kick/k_nodamp_vl{v}_rr{r}.flac',RU+'kick_24_nodamp/kick/oh/k_nodamp_vl{v}_rr{r}.flac'))),
 dict(name='JAZZ',kind='kick',spot=.1,mix=[(0,1),(-10,1)],**pick(vr(VI+'kickmic/kick/kickmic_kick_snoff_vl{v}_rr{r}.flac',VI+'mid/kick/mid_kick_snoff_vl{v}_rr{r}.flac'))),
 dict(name='FUNK 20',kind='kick',spot=.08,mix=[(0,1),(-3,1)],**pick(vr(UN+'k20/in/rr1/kick_clean_vl{v}_rr{r}.flac',UN+'k20/out/rr1/kick_clean_vl{v}_rr{r}.flac'))),
 dict(name='DUSTY',kind='kick',spot=.1,mix=[(0,1),(-3,1)],**pick(vr(GO+'kick_mic/ks_vl{v}_rr{r}.wav',GO+'front_mic/ks_vl{v}_rr{r}.wav'))),
 dict(name='BOOM',kind='kick',spot=.12,mix=[(0,1),(-4,1)],**drs('Kdrum_without_contact',['Kdrum_back','Kdrum_front'],20,[18,22,23])),
 dict(name='MARCH',kind='kick',spot=.15,fund=(35,120),**pick(vr(ME+'Bass Drum 1/BDrumNew_hit_v{v}_rr{r}_Sum.wav'))),
 # ---- snares
 dict(name='STUDIO',kind='snare',spot=.15,mix=SN,**drs('Snare',['Snare_top','Snare_bottom',OH],42,[40,43,44]),vels=range(3,49,4)),
 snare('14p','MAPLE'), snare('14p','MUTED','muted','sm'), snare('14a','ALUMIN'), snare('14a','RIM AL','rimshot','sr'), snare('14d','BRIGHT'), snare('14s','WARM'), snare('14t','OLD'), snare('13b','THUMP'), snare('13b','RIM 13','rimshot','sn'), snare('12','STEEL 12'), snare('10','ASH 10'),
 dict(name='BIG 14',kind='snare',spot=.15,mix=SN,**pick(vr(RU+'snare_14/center/top/sn_center_vl{v}_rr{r}.flac',RU+'snare_14/center/btm/sn_center_vl{v}_rr{r}.flac',RU+'snare_14/center/oh/sn_center_vl{v}_rr{r}.flac'))),
 dict(name='DUSTY',kind='snare',spot=.15,mix=[(0,1),(-5,1)],**pick(vr(GO+'snare_mic/sc_vl{v}_rr{r}.wav',GO+'front_mic/sc_vl{v}_rr{r}.wav'))),
 dict(name='JAZZ',kind='snare',spot=.2,mix=[(0,1),(-6,1)],**pick(vr(VI+'snaremic/snare/snaremic_snare_center_vl{v}.flac',VI+'mid/snare/mid_snare_center_vl{v}.flac'))),
 dict(name='JAZZ RIM',kind='snare',spot=.7,mix=[(0,1),(-6,1)],**pick(vr(VI+'snaremic/snare/snaremic_snare_rimshot_vl{v}.flac',VI+'mid/snare/mid_snare_rimshot_vl{v}.flac'))),
 # ---- toms
 dict(name='HIGH',kind='tom',spot=.25,mix=[(0,1),(-8,1)],**drs('Tom1',['Tom1',OH],19,[20,21,22])),
 dict(name='FLOOR 1',kind='tom',spot=.25,mix=[(0,1),(-8,1)],**drs('Tom2',['Tom2',OH],14,[13,15,16])),
 dict(name='FLOOR 2',kind='tom',spot=.25,mix=[(0,1),(-8,1)],**drs('Tom3',['Tom3',OH],14,[13,15,16])),
 *[dict(name=n,kind='tom',spot=.25,mix=[(0,1),(-10,1)],**mul(k,[k,OH])) for n,k in (('ROCK 1','Tom1'),('ROCK 2','Tom2'),('ROCK 3','Tom3'),('ROCK 4','Tom4'))],
 dict(name='JAZZ HI',kind='tom',spot=.25,mix=[(0,1),(-3,1)],**pick(vr(VI+'mid/htom/mid_htom_center_vl{v}.flac',VI+'oh/htom/oh_htom_center_vl{v}.flac'))),
 dict(name='JAZZ LO',kind='tom',spot=.25,mix=[(0,1),(-3,1)],**pick(vr(VI+'mid/ltom/mid_ltom_center_vl{v}.flac',VI+'oh/ltom/oh_ltom_center_vl{v}.flac'))),
 *[dict(name=n,kind='tom',spot=.25,mix=[(0,1),(-9,1)],fund=fu,fmin=36,**pick(vr(RU+f'tom_{k}/center/cl/t{k}_vl{{v}}_rr{{r}}.flac',RU+f'tom_{k}/center/oh/t{k}_vl{{v}}_rr{{r}}.flac'))) for n,k,fu in (('BIG 14',14,(60,200)),('BIG 18',18,(42,130)),('BIG 22',22,(34,100)))],
 *[dict(name=n,kind='tom',spot=.25,mix=[(0,1)],**pick(vr(GO+f'front_mic/{k}_vl{{v}}_rr{{r}}.wav'))) for n,k in (('DUSTY H','th'),('DUSTY M','tm'),('DUSTY L','tl'))],
 # ---- hi-hats: open first (its partials), then the pedal further down
 dict(name='STUDIO',kind='hat',ax='open',spot=.8,states=[drs('Hihat_open',[OH],12,[13,14],at=1,lu=-28.),drs('Hihat_semi_open',[OH],10,[11,12],at=.5,lu=-29.),drs('Hihat_closed_shank',[OH],12,[11,13],at=.12,lu=-33.5),drs('Hihat_closed',[OH],16,[15,17],at=0,lu=-36.)]),
 dict(name='BIG 14',kind='hat',ax='open',spot=.8,states=[dict(at=a,lu=l,**pick(vr(RU+f'hihat_14/{k}/oh/ht_{k}_vl{{v}}_rr{{r}}.flac'))) for k,a,l in (('open',1,-28.),('ho',.7,-28.),('qo',.45,-29.),('lc',.22,-31.),('cl',.08,-34.),('tc',0,-36.))]),
 dict(name='JAZZ',kind='hat',ax='open',spot=.6,states=[dict(at=a,lu=l,**pick(vr(VI+f'oh/hh/oh_hh_{k}_vl{{v}}_rr{{r}}.flac'))) for k,a,l in (('open',1,-28.),('34',.7,-28.5),('half',.4,-30.),('closed',0,-36.))]),
 dict(name='DUSTY',kind='hat',ax='open',spot=.7,states=[dict(at=a,lu=l,**pick(vr(GO+f'front_mic/{k}_vl{{v}}_rr{{r}}.wav'))) for k,a,l in (('ho',1,-28.),('hh',.55,-29.),('hl',.25,-31.),('hc',.08,-34.5),('ht',0,-36.))]),
 dict(name='PEDAL',kind='hat',spot=.5,lu=-37.,P=24,**drs('Hihat_foot',[OH],6,[2,3])),
 # ---- cymbals: SPOT goes from the bell over the bow to the edge
 dict(name='RIDE',kind='cymbal',ax='spot',spot=.4,lu=-31.5,states=[drs('Ride_tip',[OH],10,[9,11],at=.4,lu=-31.5),drs('Ride_tip_bell',[OH],8,[7,10],at=0,lu=-30.),drs('Ride_shank',[OH],10,[9,11],at=1,lu=-27.)]),
 dict(name='RIDE 22',kind='cymbal',ax='spot',spot=.4,states=[dict(at=a,lu=l,**pick(vr(RU+f'ride_22/{k}/oh/{p}_vl{{v}}_rr{{r}}.flac'))) for k,p,a,l in (('rd','rd',.4,-31.5),('bl','rd_bl',0,-30.),('ed','rd_ed',1,-26.5))]),
 dict(name='JAZZ',kind='cymbal',ax='spot',spot=.4,states=[dict(at=a,lu=l,**pick(vr(VI+f'oh/ride/oh_ride_{k}_vl{{v}}_rr{{r}}.flac'))) for k,a,l in (('ride',.4,-31.5),('bell',0,-30.))]),
 dict(name='FLAT',kind='cymbal',ax='spot',spot=.4,states=[dict(at=a,lu=l,**pick(vr(VI+f'oh/flatride/oh_flatride_{k}.flac'))) for k,a,l in (('ride_vl{v}_rr{r}',.4,-32.),('crash_vl{v}',1,-28.))]),
 dict(name='SIZZLE',kind='cymbal',ax='spot',spot=.4,states=[dict(at=a,lu=l,**pick(vr(RU+f'crash_sizzle_17/{k}/oh/{p}_vl{{v}}_rr{{r}}.flac'))) for k,p,a,l in (('rd','crs_rd',.4,-30.),('cr','crs',1,-26.))]),
 dict(name='CRASH L',kind='cymbal',spot=.9,lu=-26.,**drs('Crash_left_shank',[OH],10,[9,11])),
 dict(name='CRASH R',kind='cymbal',spot=.9,lu=-26.,**drs('Crash_right_shank',[OH],9,[8,10])),
 dict(name='CRASH 17',kind='cymbal',spot=.9,lu=-26.,**pick(vr(RU+'crash_17/cr/oh/cr_vl{v}_rr{r}.flac'))),
 dict(name='JAZZ CR',kind='cymbal',spot=.9,lu=-26.,**pick(vr(VI+'oh/crash/oh_crash_crash_vl{v}_rr{r}.flac'))),
 dict(name='CHINA',kind='cymbal',spot=.9,lu=-26.,**pick(vr(RU+'china_18/cn/oh/cn_vl{v}_rr{r}.flac'))),
 one('MALLET','cymbal',*[ID+'Suspended Cymbal 1/susCymb1_hit_%s.wav'%k for k in ('pp1','mp1','f1','fff1')],ref=2,spot=.8,lu=-27.),
]

def mach(m,name,kind,f,**o):
    p=TM+m+'/'+m.lower()+'-'; o.setdefault('ev0',1); return one(name,kind,p+f,novel=1,**o)
SIX=[558.5,630.6,691.,823.8,852.05,972.4] # the six oscillators of the TR-808 on these recordings, found as combs of odd multiples in hats and cymbal alike
SIX6=[362.7,470.8,585.,634.6,775.,941.5]; SIX1=[263.6,305.5,461.3,611.1,817.1,922.5] # TR-606, DR-110: the same way
R8,R9,R7,R6,C78,LD,L1,DX,SM,DR,SP='RolandTR808','RolandTR909','RolandTR707','RolandTR606','RolandCompurhythm78','LinnDrum','LinnLM1','OberheimDMX','SimmonsSDS5','BossDR110','EmuSP12'
ALT=lambda lo,hi,p: [dict(sweep=(lo,hi)),dict(P=p),dict(P=p//2)]; K=dict(alt=ALT(38,110,12),spot=.1,fmin=42,fmax=900,nofloor=1); K2=K; S=dict(P=10,spot=.15,nofloor=1); T_=dict(alt=ALT(70,240,14),spot=.25,nofloor=1); T2=T_; H=dict(P=0,nofloor=1)
def states(m,name,kind,ax,spot,l,**o): p=TM+m+'/'+m.lower()+'-'; return dict(name=name,kind=kind,ax=ax,spot=spot,novel=1,states=[dict(at=a,lu=v,layers=[[p+f+('' if f.lower().endswith('.wav') else '.wav')]],ref=0,near=[],**({} if len(q)<1 else q[0])) for a,v,f,*q in l],**o)
SPECS+=[
 mach(R8,'808','kick','bd/BD5075.WAV',**K), mach(R9,'909','kick','bd/Bassdrum-04',**K),mach(R9,'909 B','kick','bd/Bassdrum-01',**K),mach(R9,'909 C','kick','bd/Bassdrum-02',**K), mach(R7,'707','kick','bd/Bassdrum-01',**K2), mach(R6,'606','kick','bd/Bassdrum',**K), mach(C78,'CR-78','kick','bd/Bassdrum',**K),
 mach(LD,'LINN','kick','bd/Bassdrum',**K2), mach(DX,'DMX','kick','bd/Bassdrum-02',**K2), mach(SM,'SIMMONS','kick','bd/Bassdrum-03',**K), mach(DR,'DR-110','kick','bd/Bassdrum',**K), mach(SP,'SP-12','kick','bd/Bassdrum-08',**K2),
 mach(R8,'808','snare','sd/SD5050.WAV',**S), mach(R9,'909','snare','sd/sd04',**S), mach(R7,'707','snare','sd/Snaredrum-01',**{**S,'P':16}), mach(R6,'606','snare','sd/Snaredrum',**S), mach(C78,'CR-78','snare','sd/Snaredrum',**S),
 mach(LD,'LINN','snare','sd/0Snarderum-01',**{**S,'P':16}), mach(L1,'LM-1','snare','sd/LM-1_SD_1_TL',**{**S,'P':16}), mach(DX,'DMX','snare','sd/Snaredrum-01',**{**S,'P':16}), mach(SP,'SP-12','snare','sd/Snaredrum-01',**{**S,'P':16}), mach(SM,'SIMMONS','snare','sd/Snaredrum-04',**{**S,'alt':ALT(100,420,14)}), mach(DR,'DR-110','snare','sd/Snaredrum',**S),
 mach(R8,'808','tom','mt/MT50.WAV',**T_), mach(R9,'909','tom','mt/mt06',**T_), mach(R7,'707','tom','mt/Tom M',**T2), mach(R6,'606','tom','lt/Tom L',**T_), mach(LD,'LINN','tom','mt/Tom M-01',**T2), mach(DX,'DMX','tom','mt/Tom M',**T2), mach(SM,'SIMMONS','tom','mt/Tom-09',**T_), mach(DX,'TIMBALE','tom','-perc/Timbale M',**T2),
 states(R8,'808','hat','open',.5,[(1,-29.,'oh/OH50.WAV'),(0,-35.,'hh/CH.WAV')],osc=SIX,**H),
 states(R6,'606','hat','open',.5,[(1,-29.,'oh/Hat Open'),(0,-35.,'hh/Hat Closed')],osc=SIX6,**H),
 states(DR,'DR-110','hat','open',.5,[(1,-29.,'oh/Hat Open'),(0,-35.,'hh/Hat Closed')],osc=SIX1,**H),
 states(R9,'909','hat','open',.5,[(1,-29.,'oh/Hat Open'),(0,-35.,'hh/hh03')],P=40,nofloor=1), states(R7,'707','hat','open',.5,[(1,-29.,'oh/Hat Open'),(0,-35.,'hh/Hat Closed')],P=40,nofloor=1),
 states(C78,'CR-78','hat','open',.5,[(1,-29.,'oh/Hat Open-01'),(0,-35.,'hh/Hat Closed-01')],**H), states(LD,'LINN','hat','open',.5,[(1,-29.,'oh/Hat Open'),(0,-35.,'hh/Hat Closed-01')],P=40,nofloor=1), states(DX,'DMX','hat','open',.5,[(1,-29.,'oh/Hat Open'),(0,-35.,'hh/Hat Closed')],P=40,nofloor=1),
 mach(R8,'808','cymbal','cr/CY5050.WAV',osc=SIX,lu=-27.,spot=.5,**H), mach(R6,'606','cymbal','cr/Cymbal',osc=SIX6,lu=-27.,spot=.5,**H), mach(R9,'909 CR','cymbal','cr/Crash',lu=-26.,spot=.8,nofloor=1), mach(R9,'909 RD','cymbal','rd/rd01',lu=-30.,spot=.4,nofloor=1), mach(R7,'707 CR','cymbal','cr/Crash',lu=-26.,spot=.8,nofloor=1), mach(LD,'LINN CR','cymbal','cr/Crash',lu=-26.,spot=.8,nofloor=1), mach(LD,'LINN RD','cymbal','rd/Ride',lu=-30.,spot=.4,nofloor=1),
]
def v2(name,kind,*p,at=.8,**o): return dict(name=name,kind=kind,**{**pick(vr(*p),at),**o})
def lst(name,kind,d,*f,ref=0,near=(),**o): return one(name,kind,*[d+x for x in f],ref=ref,near=list(near),**o)
R27='RolandTR727'
P1=dict(nofloor=1)
SPECS+=[
 # ---- hands
 lst('SOLO','clap',ID+'Claps/',*['SoloClap_vl%d'%i for i in (1,2,3,4)],ref=2,near=(1,3),hz=1200.,ring=.12,spot=.5),
 lst('GROUP','clap',ID+'Claps/',*['Clap_rr%d'%i for i in range(1,7)],ref=0,near=(1,2,3),hz=1200.,ring=.12,spot=.5,novel=1),
 mach(R8,'808','clap','cp/cp4.WAV',beat=[[0,1.],[.0112,1.],[.0228,1.],[.0305,.9]],hz=1000.,ring=.3,spot=.5,nofloor=1), mach(R9,'909','clap','cp/cp01',beat=[[0,.8],[.0102,.95],[.0222,1.],[.031,.9]],hz=1000.,ring=.3,spot=.5,nofloor=1),
 mach(R7,'707','clap','cp/Clap',beat=[[0,1.],[.008,1.],[.0175,1.],[.029,1.]],hz=1000.,ring=.12,spot=.5,nofloor=1), mach(LD,'LINN','clap','cp/Clap',beat=[[0,.9],[.006,.7],[.0115,.8],[.016,1.]],hz=1000.,ring=.12,spot=.5,nofloor=1), mach(DR,'DR-110','clap','cp/Clap',beat=[[0,.8],[.0125,1.],[.024,1.],[.0355,1.]],hz=1000.,ring=.3,spot=.5,nofloor=1),
 # ---- hand drums
 v2('CONGA','skin',ME+'Conga/Conga_HitN_v{v}_rr{r}_Sum.wav',spot=.65), v2('CONGA MT','skin',ME+'Conga/Conga_HitFM_v{v}_rr{r}_Sum.wav',spot=.6), v2('QUINTO','skin',ME+'Conga/Quinto_HitN_v{v}_rr{r}_Sum.wav',spot=.65), v2('TUMBA','skin',ME+'Conga/Tumba_HitN_v{v}_rr{r}_Sum.wav',spot=.65),
 v2('BONGO H','skin',ME+'Bongos/BongoH_Hit1_v{v}_rr{r}_Mid.wav',spot=.6), v2('BONGO L','skin',ME+'Bongos/BongoL_Hit1_v{v}_rr{r}_Mid.wav',spot=.6), v2('BONGO MT','skin',ME+'Bongos/BongoH_HitMuted1_v{v}_rr{r}_Mid.wav',spot=.6),
 v2('DJEMBE','skin',SW+'djembe/djembe_vl{v}_rr{r}.wav',spot=.6), v2('DARBUKA','skin',ME+'Darbuka/Darbuka_1_hit_vl{v}_rr{r}.wav',spot=.4), v2('DARB RIM','skin',ME+'Darbuka/Darbuka_3_hit_vl{v}_rr{r}.wav',spot=.9),
 v2('CAJON','skin',SW+'cajon_kick/cajon_kick_vl{v}_rr{r}_front.wav',spot=.3), lst('CAJON SL','skin',ID+'Cajon/',*['Cajon_hit3_%s_rr%d'%(a,b) for a in ('p','mp','f') for b in (1,2)],ref=4,near=(5,),spot=.8), v2('FRAME','skin',ME+'Frame Drum/HDrumL_Hit_v{v}_rr{r}_Sum.wav',spot=.5),
 mach(R8,'808','skin','perc/MC50.WAV',alt=[dict(sweep=(120,400)),dict(P=6)],spot=.5,**P1), mach(LD,'LINN','skin','perc/Conga M-01',spot=.5,P=12,**P1), mach(C78,'CR-78','skin','perc/Conga M',alt=[dict(sweep=(150,460)),dict(P=6)],spot=.5,**P1), mach(R27,'727 BNG','skin','perc/Bongo H',spot=.5,P=12,**P1), mach(R27,'727 TMB','skin','perc/Timbale H',spot=.5,P=16,fmax=5000,**P1),
 # ---- wood
 v2('CLAVES','wood',ID+'Claves/Claves1_Hit_v{v}_rr1_Mid.wav',spot=.4), lst('BLOCK','wood',ID+'Woodblock/','wood_click_pp_rr1','wood_click_mp','wood_click_f_rr1','wood_click_f_rr2','wood_click_ff',ref=2,near=(3,),spot=.4), lst('BLOCK 2','wood',ID+'Woodblock/','wood_click3_vl1','wood_click3_vl2',ref=1,near=(0,),spot=.4),
 dict(name='SIDE ST',kind='wood',spot=.4,mix=[(0,1),(-8,1)],fmin=150,**pick(vr(FR+'14p_basic/top/ss_vl{v}_rr{r}.flac',FR+'14p_basic/oh/ss_vl{v}_rr{r}.flac'))),
 lst('LOG LOW','wood',ID+'Slit Drum/',*['LogDrumLo_MedM_v%d_rr1_Sum'%i for i in (1,2,3)],ref=1,near=(2,),spot=.4,fmax=4000), lst('MARIMBA','wood',ID+'Marimba/',*['Marimba_hit_Outrigger_C4_%s_01'%i for i in ('soft','med','loud')],ref=1,near=(2,),spot=.4,fmax=6000),
 mach(R8,'808 RIM','wood','rim/RS.WAV',spot=.4,**P1), mach(R8,'808 CLV','wood','perc/CL.WAV',spot=.4,P=4,**P1), mach(R9,'909 RIM','wood','rim/rs01',spot=.4,fmin=150,**P1), mach(LD,'LINN SS','wood','rim/Sidestick-01',spot=.4,fmin=150,**P1), mach(C78,'CR78 WB','wood','perc/Woodblock-01',spot=.4,P=6,**P1), mach(R7,'707 RIM','wood','rim/Rimshot',spot=.4,fmin=150,**P1),
 # ---- metal
 v2('COWBELL','metal',SW+'cowbell/cowbell_vl{v}_rr{r}.wav',spot=.6), v2('COWBL 2','metal',ID+'Cowbells/Cowbell1_Hit_v{v}_rr1_Mid.wav',at=.8,spot=.6), v2('AGOGO H','metal',ID+'Agogo Bells/Agogo_High_v{v}_rr1_Mid.wav',spot=.5), v2('AGOGO L','metal',ID+'Agogo Bells/Agogo_Low_v{v}_rr1_Mid.wav',spot=.5),
 v2('TRIANGLE','metal',ID+'Triangles/Triangle1_Hit_v{v}_rr{r}_Mid.wav',spot=.3,fmax=16000,P=40), v2('TRI MUTE','metal',ID+'Triangles/Triangle1_HitM_v{v}_rr{r}_Mid.wav',spot=.3,fmax=16000,P=40), v2('ANVIL','metal',ID+'Anvil/Anvil_Hit1_v{v}_rr1_Mid.wav',spot=.5,P=40,fmax=14000), v2('BRAKE','metal',ID+'Brake Drum/BrakeDrum1_Hammer_v{v}_rr1_Mid.wav',spot=.5,P=40,fmax=12000), lst('HAND BL','metal',ID+'Hand Bells, Nepalese/','HB_1','HB_2','HB_3',ref=0,spot=.5,P=40,novel=1),
 mach(R8,'808 CB','metal','cb/CB.WAV',spot=.5,**P1), mach(R7,'707 CB','metal','cb/Cowbell',spot=.5,**P1), mach(C78,'CR78 CB','metal','cb/Cowbell',spot=.5,P=8,**P1), mach(LD,'LINN CB','metal','cb/Cowbell',spot=.5,**P1), mach(R27,'727 AGO','metal','perc/Agogo H',spot=.5,**P1),
 # ---- shaken
 lst('SHAKER','shaker',ID+'Shaker, Small/','Mid_ShakerHighFaster_Up_rr1','Mid_ShakerHighFaster_Up_rr2',near=(1,),hz=3000.,ring=.15,spot=0.,novel=1), lst('EGG','shaker',ID+'Shaker, Small/','Mid_ShakerLowFaster_Up_rr1','Mid_ShakerLowFaster_Up_rr2',near=(1,),hz=3000.,ring=.1,spot=0.,novel=1), lst('BIG SHK','shaker',ID+'Shaker, Large/','LShaker_Hit_rr1_Mid','LShaker_Hit_rr2_Mid',near=(1,),hz=3000.,ring=.15,spot=0.,novel=1),
 lst('CABASA','shaker',ID+'Cabasa/','Cabasa1_Hit_rr1_Mid','Cabasa1_Hit_rr2_Mid',near=(1,),hz=3000.,ring=.12,spot=0.,novel=1), lst('TAMB','shaker',ID+'Tambourine 1/','Tamb1_Hit_v1_rr1_Mid','Tamb1_Hit_v2_rr1_Mid',ref=1,near=(0,),hz=3000.,ring=.3,spot=0.,novel=1,P=20,fmin=2500,fmax=14000), lst('TAMB SHK','shaker',ID+'Tambourine 1/','Tamb1_Shake_rr1_Mid','Tamb1_Shake_rr2_Mid',near=(1,),hz=3000.,ring=.2,spot=0.,novel=1), lst('SLEIGH','shaker',ID+'Sleigh Bells/','Sleighbells_Hit_rr1_Mid','Sleighbells_Hit_rr2_Mid',near=(1,),hz=3000.,ring=.4,spot=0.,novel=1,P=30,fmin=1200,fmax=14000),
 mach(R8,'808 MA','shaker','sh/MA.WAV',hz=3000.,ring=.05,spot=0.,**P1), mach(LD,'LINN CB','shaker','sh/Cabasa',hz=3000.,ring=.08,spot=0.,**P1), mach(LD,'LINN TB','shaker','tb/Tambourine',hz=3000.,ring=.15,spot=0.,**P1), mach(R7,'707 TB','shaker','tb/Tambourine',hz=3000.,ring=.15,spot=0.,**P1), mach(C78,'CR78 TB','shaker','tb/Tambourine',hz=3000.,ring=.3,spot=0.,**P1), mach(R27,'727 MA','shaker','sh/Maracas',hz=3000.,ring=.06,spot=0.,**P1),
]

# EXTRA
# where the sound itself begins, if something soft (the stick on its way, a gate, noise) is heard before it
LATE={'kick_909_C':-20,'kick_DR-110':-16,'snare_LM-1':-20,'snare_DR-110':-16,'skin_BONGO_L':-20,'wood_BLOCK':-14,'wood_BLOCK_2':-14,'metal_COWBELL':-13,'metal_HAND_BL':-22,'shaker_SHAKER':-22,'shaker_EGG':-22,'shaker_BIG_SHK':-22,'shaker_TAMB':-20,'shaker_TAMB_SHK':-20,'shaker_SLEIGH':-20,'shaker_LINN_CB':-18,'shaker_LINN_TB':-20}
for s_ in SPECS:
    k_=s_['kind']+'_'+s_['name'].replace(' ','_')
    if k_ in LATE: s_['thr']=LATE[k_]

for s_ in SPECS:
    if s_['kind']=='shaker' and s_.get('P'): s_['alt']=[dict(P=64,fmax=18500),dict(P=64,fmax=18500,env=1)]
for s_ in SPECS:
    if s_['kind'] in ('kick','snare','tom','skin'): s_.setdefault('quick',1); s_.setdefault('Q',18)
    if s_['kind'] in ('wood','metal') and s_['layers'] and str(s_['layers'][0][0]).startswith('tidal'): s_.setdefault('quick',1); s_.setdefault('Q',24)
    if s_['kind']=='hat' and s_['name']=='PEDAL': s_['alt']=[dict(),dict(P=0),dict(P=50)]
SPECS=[s_ for s_ in SPECS if not (s_['kind']=='kick' and s_['name']=='909 C')]

for s_ in SPECS:
    if s_['kind']=='hat' and s_['name']=='PEDAL': s_['thr']=-14
# CLEAR: what a skin does itself, without the room and the snare that rattles along: the microphone in front of it alone (the kit has a room of its own)
CLOSE={'kick_STUDIO':[0],'kick_ROCK_22':[0],'kick_BIG_24':[0],'kick_OPEN_24':[0],'kick_JAZZ':[0],'kick_FUNK_20':[1],'kick_DUSTY':[0],'kick_BOOM':[0],'tom_HIGH':[0],'tom_FLOOR_1':[0],'tom_FLOOR_2':[0],'tom_ROCK_1':[0],'tom_ROCK_2':[0],'tom_ROCK_3':[0],'tom_ROCK_4':[0],'tom_BIG_14':[0],'tom_BIG_18':[0],'tom_BIG_22':[0]}
for s_ in SPECS:
    k_=s_['kind']+'_'+s_['name'].replace(' ','_')
    if k_ in CLOSE: s_['layers']=[[f[i] for i in CLOSE[k_]] for f in s_['layers']]; s_['mix']=[(0,1)]*len(CLOSE[k_]); s_['P']=32; s_['Q']=26
