"""how much the pitch moves inside a note, from 100 ms after its vowel to 50 ms before the next: people and engine"""
import json,sys,pn; from data import *; from f0lib import *
def meas(st,V,on): # on: starts of notes (frames)
    o=[]
    for a,b in zip(on[:-1],on[1:]):
        if not 44<=b-a<=140: continue
        k=np.arange(a+20,b-10); q=st[k]; v=V[k]>.8
        if v.mean()<.85 or np.isnan(q[v]).any(): continue
        q=q[v]; m=np.median(q); d=np.diff(q); o.append((q.max()-q.min(),np.abs(q-m).mean(),(np.diff(np.sign(np.convolve(q-m,np.ones(5)/5,'valid')))!=0).sum(),np.abs(d).mean()*200))
    return np.array(o)
def show(n,o): print(f'{n:10s} {len(o):5d} notes; range in semitones 25/50/75/90 %:',np.percentile(o[:,0],[25,50,75,90]).round(2),' mean distance from the middle',np.median(o[:,1]).round(2),' crossings',o[:,2].mean().round(1),' speed st/s',np.median(o[:,3]).round(1))
if __name__=='__main__':
    for spk in ('acv','aid'):
        O=[]
        for f in sorted(glob.glob(f'fe/{spk}_*'))[:25]:
            d=load(f); r=pn.target(d); T_,since,_=r; st=np.where(d['f']>0,69+12*np.log2(np.maximum(d['f'],1)/440),np.nan); on=[t[1] for t in d['tok'] if t[0] in VOW]; gl=[a for a in on]; o=meas(st,d['V'],np.array(gl)); 
            if len(o): O.append(o)
        O=np.concatenate(O); O=O[O[:,0]<4]; show(spk,O)
    O=[]
    for q in json.load(open('/tmp/wg.json')): R=np.array(q['R']); O.append(meas(R[:,1],R[:,2],np.round(np.array(q['n'])*200).astype(int)))
    show('engine',np.concatenate(O))
