import sys,numpy as np,time,pickle
from tts import say
from dsp import *
import numba as nb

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

if take==2:   # how vowels close into a last consonant, and real silence before and after
    W=[]
    for v in V:
        for c in C:
            if c in('HH','W','Y'): continue
            n='B' if c in('T','D') else 'D'
            add((v,c+'.'),['DH','AH0',' ','D' if v!='AX' else 'S',st(v),c,' ',n,'AE1','D'],4)
if take==3:   # neighbours that do not pull the vowel anywhere: H before it, H after it
    W=[]
    for v in V:
        for c in C:
            if c!='NG': add((c,v),['DH','AH0',' ',c,st(v),' ','HH','AE1','D'],3)
            if c in('HH','W','Y'):
                add((v,c),['DH','AH0',' ','HH',st(v),' ',c,'AH0'],4); continue
            add((v,c),['DH','AH0',' ','HH',st(v),c,'AH0'],4)
            add((v,c+'.'),['DH','AH0',' ','HH',st(v),c,' ','B' if c in('T','D','N','S','Z','L') else 'D','AE1','D'],4)
order=np.random.permutation(len(W)); t0=time.time(); N=5; out=[]
if take==2:
    for x in V+C:
        ph=[st(x)]+(['D'] if x in V and x!='AX' else ['T','AO1','L'] if x=='AX' else ['AE1','D'])+[' ','DH','AH0',' ']; b=len(ph); ph=ph+['D',st(x)] if x in V else ph+['D','AE1',x]; ph+=['.']
        if x=='NG': w=[]
        else: w=[(('_',x),0,-1,2)]
        w.append(((x,'_'),b,-2,len(ph)-1-b)); y,seg=say(ph,sid,rate=1.12,noise=.22,noise_w=.12); out.append((ph,w,np.clip(y*32767,-32768,32767).astype(np.int16),[(q[0],float(q[1]),float(q[2])) for q in seg]))
for g in range(0,len(order),N):
    ph=[]; where=[]
    for j in order[g:g+N]:
        key,p,i=W[j]; base=len(ph); ph+=p; where.append((key,base,i,len(p))); ph+=[',']
    ph[-1]='.'
    y,seg=say(ph,sid,rate=1.12,noise=.22,noise_w=.12); out.append((ph,where,np.clip(y*32767,-32768,32767).astype(np.int16),[(x[0],float(x[1]),float(x[2])) for x in seg]))
    if g%200==0: print(g,len(order),round(time.time()-t0),flush=True)
    if g%400==0: pickle.dump(out,open(f'dia/{sid}_{take}.syn','wb'))
pickle.dump(out,open(f'dia/{sid}_{take}.syn','wb')); print('done',len(out),time.time()-t0)
