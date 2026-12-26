import os,sys; HERE=os.path.dirname(os.path.abspath(__file__)); ROOT=os.path.join(HERE,'../../..'); sys.path[:0]=[HERE,os.path.join(HERE,'..'),os.path.join(HERE,'../g2p')]
import sys,numpy as np,time,pickle
from tts import say
from dsp import *
import numba as nb
from fast import f0fast,apfast
sid,take=int(sys.argv[1]),int(sys.argv[2]); np.random.seed(100*sid+take)
V='AA AE AH AO AW AY EH ER EY IH IY OW OY UH UW AX'.split(); C='B CH D DH F G HH JH K L M N NG P R S SH T TH V W Y Z ZH'.split()
ON=set('P L|P R|B L|B R|T R|D R|K L|K R|G L|G R|F L|F R|TH R|SH R|S L|S W|S M|S N|S P|S T|S K|T W|D W|K W|G W|K Y|P Y|B Y|F Y|HH Y|M Y|V Y|HH W|TH W|S F|S HH'.split('|'))
END=set('N T|N D|N S|N Z|N CH|N JH|M P|M Z|M F|NG K|NG Z|NG G|L T|L D|L K|L P|L F|L S|L Z|L M|L V|L B|L CH|L JH|L TH|R T|R D|R K|R P|R B|R G|R S|R Z|R M|R N|R L|R F|R V|R CH|R JH|R TH|R SH|S T|S K|S P|K S|K T|P T|P S|T S|D Z|B Z|G Z|F T|F S|V Z|TH S|DH Z|SH T|CH T|JH D|Z D|V D|M D|N TH|K S'.split('|'))
def st(v): return 'AH0' if v=='AX' else v+'1'
A={}; W=[]
def add(key,ph,i): W.append((key,ph,i))     # the pair stands at ph[i],ph[i+1]
alt=take%2
for c in C:
    for v in V:
        add((c,v),['DH','AH0',' ',c,st(v)]+(['D','AH1','M'] if v=='AX' else ['D']) if not alt else ['AH0',c,st(v)]+(['T','IY1'] if v=='AX' else ['T']),3 if not alt else 1)
        add((v,c),['DH','AH0',' ','D',st(v),c,'AH0'] if not alt else ['D',st(v),c,'IY0'],4 if not alt else 1)
for a in V:
    for b in V: add((a,b),['DH','AH0',' ','D',st(a),' ',st(b),'D'] if not alt else ['D',st(a),' ',st(b),'T'],4 if not alt else 1)
for a in C:
    for b in C:
        k=f'{a} {b}'
        if k in ON: add((a,b),['DH','AH0',' ',a,b,'AA1' if alt else 'EH1','D'],3)
        elif k in END: add((a,b),['DH','AH0',' ','D','AE1' if not alt else 'AA1',a,b],5)
        else: add((a,b),['DH','AH0',' ','D','AE1' if not alt else 'IH1',a,' ',b,'AE1','D'],5)
for x in V+C:
    s=st(x) if x in V else x
    if x!='NG': add(('_',x),[s]+(['D'] if x in V and x!='AX' else ['T','AO1','L'] if x=='AX' else ['AE1','D']),-1)
    add((x,'_'),['DH','AH0',' ','D',s] if x in V else ['DH','AH0',' ','D','AE1',x],-2)
order=np.random.permutation(len(W)); db={}; t0=time.time(); N=5
for g in range(0,len(order),N):
    ph=[]; where=[]
    for j in order[g:g+N]:
        key,p,i=W[j]; ph+=['.' if g else '.'] if False else []; base=len(ph); ph+=p; where.append((key,base,i,len(p))); ph+=[',']
    ph[-1]='.'
    y,seg=say(ph,sid,rate=1.12,noise=.22,noise_w=.12); f,s=f0fast(y,22050,110,lo=65 if sid==27 else 120,hi=260 if sid==27 else 400)
    # start of every phone; the blank after a phone belongs to it
    st_=[x[1] for x in seg]+[len(y)/22050]
    for key,b,i,n in where:
        if i==-1: a0,a1,a2=max(0,st_[b]-.12),st_[b],st_[b+1]
        elif i==-2: a0,a1,a2=st_[b+n-1],st_[b+n],min(len(y)/22050,st_[b+n]+.16)
        else:
            ia=b+i; ib=ia+1
            while ph[ib]==' ': ib+=1
            a0,a1,a2=st_[ia],st_[ib],st_[ib+1]
            nb=ib+1
        t=np.arange(int(a0*200),int(np.ceil(a2*200))+1)/200
        E=np.array([envelope(y,22050,tt,f[min(len(f)-1,int(round(tt*200)))]) for tt in t],np.float32)
        k=np.clip(np.round(t*200).astype(int),0,len(f)-1)
        # noise between the harmonics, five bands
        ap=np.ones((len(t),5),np.float32)
        for q,tt in enumerate(t):
            ff=f[k[q]]
            if ff<=0: continue
            h=int(2*22050/ff); c=int(tt*22050); a=max(0,c-h); z=min(len(y),c+h); P=np.abs(np.fft.rfft(y[a:z]*np.hanning(z-a),4096))**2; ap[q]=apfast(P,ff)
        # peak level in 2.5 ms steps, to find the release of a stop
        r=[float(np.sqrt((y[max(0,int((tt-.00125)*22050)):int((tt+.00125)*22050)]**2).mean()+1e-12)) for tt in np.arange(t[0],t[-1],.0025)]
        db[key]=dict(t=t-t[0],mid=a1-t[0],E=E.astype(np.float16),ap=ap.astype(np.float16),f=f[k].astype(np.float32),s=s[k].astype(np.float16),r=np.array(r,np.float32))
    if g%200==0: print(g,len(order),round(time.time()-t0),flush=True)
pickle.dump(db,open(f'dia/{sid}_{take}.pkl','wb')); print('done',len(db),time.time()-t0)
