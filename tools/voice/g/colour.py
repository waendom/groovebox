"""the colour of sung vowels at every height and effort: people who sing songs, and our voices on whole lines (after `node colour.mjs`). Levels against 200 to 700 Hz.
This is what showed the fault of the first colour correction: matched on held notes alone, it had made SOUL F about 8 dB too strong between 1.4 and 4.5 kHz"""
import sys,json; from ac import *
W2=np.gradient(GR); B=[(200,700),(700,1400),(1400,2600),(2600,4500),(4500,8000)]
def bandsE(E): p=np.exp(2*E.astype(np.float64)); return np.stack([4.343*np.log((p[...,(GR>=a)&(GR<b)]*W2[(GR>=a)&(GR<b)]).sum(-1)+1e-12) for a,b in B],-1)
if __name__=='__main__':
    for spk in ('aid','f*','acv'):
        X=[];
        for f in sorted(glob.glob('fe/'+('voc_f*' if spk=='f*' else spk+'_*'))):
            d=load(f); st=69+12*np.log2(np.maximum(d['g'],1)/440); k=np.isin(d['ph'],[ID[v] for v in VOW])&(d['V']>.9)&(d['f']>0); X.append(np.c_[bandsE(d['E'][k]),st[k],d['eff'][k]])
        X=np.concatenate(X); print(spk,'levels against the lowest band: 0.7-1.4k, 1.4-2.6k, 2.6-4.5k, 4.5-8k')
        for lo,hi in ((57,62),(62,66),(66,70),(70,75)) if spk!='acv' else ((48,53),(53,57),(57,62)):
            for e0,e1 in ((-1.5,-.6),(-.6,.2),(.2,1.2)):
                k=(X[:,5]>=lo)&(X[:,5]<hi)&(X[:,6]>=e0)&(X[:,6]<e1); k.sum()>200 and print('   note',lo,hi,'effort',e0,e1,k.sum(),np.round(np.median(X[k,1:5]-X[k,:1],0),1))
    import base64
    D=json.load(open('/tmp/br.json')); NMS=['SOUL F','EDGE F','SOUL M','VELVET M','CLEAR M','SMOKE M']
    for s in range(6):
        X=np.frombuffer(base64.b64decode(D[str(s)]),np.float32).reshape(-1,82); b=bandsE(X[:,:80]); print(NMS[s])
        for lo,hi in ((57,62),(62,66),(66,70),(70,75)) if s<2 else ((48,53),(53,57),(57,62)):
            for e0,e1 in ((-1.5,-.6),(-.6,.2),(.2,1.25)): k=(X[:,80]>=lo)&(X[:,80]<hi)&(X[:,81]>=e0)&(X[:,81]<e1); k.sum()>60 and print('   note',lo,hi,'effort',e0,e1,k.sum(),np.round(np.median(b[k,1:]-b[k,:1],0),1))
