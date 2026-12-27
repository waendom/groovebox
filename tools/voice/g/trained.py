"""trained.py pack DIR | unpack DIR: the results of the training as plain arrays (trained/*.npz) and back into the files the scripts read (DIR/*.pkl). The two song singers' places are empty: their voices are not given away"""
import sys,os,pickle,json,numpy as np
from data import SPK
HERE=os.path.dirname(os.path.abspath(__file__))+'/trained/'; NETS=dict(sung='acs2',said='acr2',tone='voc3',tune='pn4'); f16=lambda a:np.asarray(a,np.float32)
def pack(d):
    os.makedirs(HERE,exist_ok=True)
    for n,f in NETS.items():
        w,o=pickle.load(open(f'{d}/{f}.pkl','rb')); a={'w_'+k:f16(v) for k,v in w.items()}
        if n in('sung','said'): a['w_sp']=a['w_sp'].copy(); a['w_sp'][[SPK.index('acv'),SPK.index('aid')]]=0
        for k,v in (o.get('S') or {}).items(): a['s_'+k]=f16(v)
        a['lively']=np.float32(o.get('lively') or 0); np.savez_compressed(HERE+n+'.npz',**a)
    P=pickle.load(open(d+'/perf.pkl','rb')); a={'PC':f16(P['PC']),'es':f16(P['S']['es']),'ns':f16(P['S']['ns'])}
    for s,l in P['H'].items():
        for i,x in enumerate(sorted(l,key=lambda x:-len(x[0]))[:9]): a[f'h_{s}_{i}']=np.asarray(x[0][:900],np.float16)
    np.savez_compressed(HERE+'holds.npz',**a); D,R=pickle.load(open(d+'/durs.pkl','rb')); json.dump(dict(lengths=[[*k,float(v[0]),int(v[1])] for k,v in D.items()],closed={k:float(v) for k,v in R.items()}),open(HERE+'lengths.json','w'))
def unpack(d):
    for n,f in NETS.items():
        z=np.load(HERE+n+'.npz'); pickle.dump(({k[2:]:z[k] for k in z.files if k[:2]=='w_'},dict(S={k[2:]:z[k] for k in z.files if k[:2]=='s_'} or None,lively=float(z['lively']))),open(f'{d}/{f}.pkl','wb'))
    z=np.load(HERE+'holds.npz'); H={}; [H.setdefault(k.split('_')[1],[]).append((z[k].astype(float),)) for k in z.files if k[:2]=='h_']; pickle.dump(dict(PC=z['PC'],S=dict(es=z['es'],ns=z['ns']),H=H),open(d+'/perf.pkl','wb')); q=json.load(open(HERE+'lengths.json')); pickle.dump(({(a,b,int(c)):(v,n) for a,b,c,v,n in q['lengths']},q['closed']),open(d+'/durs.pkl','wb'))
if __name__=='__main__': dict(pack=pack,unpack=unpack)[sys.argv[1]](sys.argv[2])
