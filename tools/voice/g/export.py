"""export.py SUNG.pkl SAID.pkl TONE.pkl TUNE.pkl [ROOT]: the trained networks, the singers' long tones and the lengths of sung sounds → js/vox/*-data.js"""
import sys,os,base64,json,pickle,numpy as np
from ac import *; from voc import MPH,VW,VB; import pn
b64=lambda a:base64.b64encode(np.ascontiguousarray(a).tobytes()).decode()
def net(items): # matrices as whole numbers with a scale for each column, the rest as they are
    parts=[];w=[];s=[]
    for m in items:
        m=np.asarray(m,np.float32)
        if m.ndim>=2 and m.size>400:
            q=m.reshape(-1,m.shape[-1]); k=np.abs(q).max(0)/127+1e-12; parts.append([q.shape[0],q.shape[1]]); w.append(np.round(q/k).astype(np.int8).ravel()); s.append(k.astype(np.float32))
        else: parts.append([0,int(m.size)]); s.append(m.ravel())
    return dict(parts=parts,data=b64(np.concatenate(w)),scales=b64(np.concatenate(s)))
HEAD='// Written by tools/voice/g/export.py. Learned from recordings of people, see tools/voice/g/README.md for whose and under which licence.\n'
def wr(root,f,**k):
    with open(f'{root}/js/vox/{f}','w') as h: h.write(HEAD); [h.write(f'export const {n} = {json.dumps(v,separators=(",",":"))};\n') for n,v in k.items()]
    print(f,os.path.getsize(f'{root}/js/vox/{f}')//1024,'KB')
LAB=bool(os.environ.get('LAB')) # LAB=1: also their voices, for tests against their recordings
def main(mouth,said,tone,tune,root):
    def mind(f,file): # the mouth without its last product, which the audio thread takes
        p,o=load_(f); d={k:v.d for k,v in p.items()}; keep=[i for i,s in enumerate(SPK) if s[0] in 'fm' or (LAB and s in('acv','aid'))]; it=[d['ph'],d['sp'][keep],d['i'],d['ib']] # the two who sang the songs taught the network, but their own voices are not in the app
        for k in range(NB): it+=[d[f'd{k}'],d[f'g{k}'],d[f'c{k}'],d[f'u{k}'],d[f'ub{k}'],d[f'v{k}'],d[f'vb{k}']]
        it+=[d['og'],d['oc']]; wr(root,file,MOUTH=dict(W=W,H=H,EM=EM,SE=SE,NZ=NZ,dil=DIL,lively=float(o.get('lively',0.)),tokens=TOK,singers=[SPK[i] for i in keep],net=net(it))); return net([d['o'],d['ob']]),o['S']
    out,S=mind(mouth,'mouth-data.js'); out2,S2=mind(said,'said-data.js'); assert all(np.abs(S[k]-S2[k]).max()<1e-4 for k in S)
    v,vo=load_(tone); q={k:x.d for k,x in v.items()}; t=[q['i'],q['ib']]
    for k in range(VB): t+=[q[f'd{k}'],q[f'g{k}'],q[f'c{k}'],q[f'u{k}'],q[f'ub{k}'],q[f'v{k}'],q[f'vb{k}']]
    t+=[q['og'],q['oc'],q['o'],q['ob']]; PF=pickle.load(open('perf.pkl','rb')); PC=PF['PC']
    # the long tones were measured in the scale of perf.py, the mouth speaks in its own
    conv=(PF['S']['es']/S['es']).astype(np.float32); wr(root,'tone-data.js',TONE=dict(W=W,lively=float(vo.get('lively',1.)),net=net(t),out=out,said=out2,norm=b64(np.concatenate([S['em'],S['es'],S['nm'],S['ns'],(PC*conv[:,None]).ravel()]).astype(np.float32)),phase=b64(MPH.astype(np.float32))))
    u,_=load_(tune); a={k:x.d for k,x in u.items()}; ks=[i for i,s in enumerate(SPK) if s in('acv','aid') or s[0] in 'fm']; t=[a['e'].ravel()[None][0],a['e2'].ravel(),a['sp'][ks].ravel(),a['i'],a['ib']]
    for k in range(len(pn.PD)): t+=[a[f'a{k}'],a[f'b{k}'],a[f'v{k}'],a[f'z{k}']]
    t+=[a['o'].ravel(),a['ob']]; t=[x if x.ndim>1 and x.size>400 else x.ravel() for x in t]; wr(root,'tune-data.js',TUNE=dict(PE=pn.PE,PS=pn.PS,kinds=pn.NC,singers=[SPK[i] for i in ks],net=net(t)))
    HO=PF['H']; sc=np.zeros(11); T_={}
    for s in ('f1','f8','m1','m5','m6','m11','acv','aid'):
        L=sorted(HO.get(s,[]),key=lambda x:-len(x[0]))[:9]; T_[s]=[x[0][:900:2] for x in L]
    for s in list(T_):
        if len(T_[s])<4: T_[s]+=[x[0][:900:2] for x in sorted(HO[{'m5':'m4','m1':'m3'}.get(s,'acv')],key=lambda x:-len(x[0]))[:5]]
    T_={s:[(x-x.mean(0))*np.r_[min(1,.13/x[:,0].std()),np.ones(10)] for x in l] for s,l in T_.items()} # what moves; where it moves around is the mouth's business. No more than a calm singer's 13 cents: a vibrato is up to VIB
    sc=np.max([np.percentile(np.abs(x),99.7,axis=0) for l in T_.values() for x in l],0); wr(root,'holds-data.js',HOLDS=dict(scale=[round(float(x/127),6) for x in sc],takes={s:[b64(np.clip(np.round(x/sc*127),-127,127).astype(np.int8)) for x in l] for s,l in T_.items()}))
    DC,DR=pickle.load(open('durs.pkl','rb')); SU={}
    for c in CON:
        r=[]
        for w in('mid','start','end'): b=DC.get((c,'mid',1),(.07,0)); r.append([round(1000*(DC[(c,w,n)][0] if (c,w,n) in DC and DC[(c,w,n)][1]>=8 else b[0])) for n in(1,2,3)])
        SU[c]=r
    wr(root,'sung-data.js',SUNG=SU,SHUT={k:round(DR.get(k,.6),2) for k in STOP},KIND={k:v for k,v in pn.CL.items()})
if __name__=='__main__': main(*sys.argv[1:5],sys.argv[5] if len(sys.argv)>5 else os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../..')))
