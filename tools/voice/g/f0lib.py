"""what people do around a written note: notes found in the pitch of the songs, and the way from the note to what was sung"""
from data import *
def notes(d): # stable tones: [(start, end, semitone)] from the pitch and the vowels
    f=d['f']; st=np.where(f>0,69+12*np.log2(np.maximum(f,1)/440),np.nan); on=np.isin(d['ph'],[ID[v] for v in VOW]); o=[]
    for t,a,b in d['tok']:
        if t not in VOW or b-a<16: continue
        s=st[a:b]; 
        if np.isnan(s).mean()>.2: continue
        s=np.interp(np.arange(b-a),np.flatnonzero(~np.isnan(s)),s[~np.isnan(s)]); i=0; k=smooth(s,17); 
        # a new note where the smoothed pitch leaves the old one by more than 0.7 for good
        cur=0
        while cur<b-a:
            e=cur+14; 
            if e>=b-a: 
                if o and o[-1][1]==a+cur: o[-1]=(o[-1][0],b,o[-1][2])
                break
            c=np.median(k[cur+6:min(b-a,cur+30)]); j=min(cur+10,b-a-1)
            while j<b-a and abs(k[j]-c)<.75: j+=1; c=np.median(k[cur+6:j]) if j-cur>20 and j%8==0 else c
            if j>=b-a-10: j=b-a
            o.append((a+cur,a+j,float(np.median(k[min(cur+8,j-1):j])))); cur=j
    return st,o
if __name__=='__main__':
    D=[d for d in everything('fe/a*.npz')]; I=[];R=[];H=[];Du=[]
    for d in D:
        st,o=notes(d); 
        for (a,b,n),(a2,b2,n2) in zip(o[:-1],o[1:]):
            if a2-b<30: I.append(n2-n); 
        for a,b,n in o: Du.append((b-a)/200); H.append(np.nanstd(st[a+(b-a)//2:b]-n) if b-a>60 else np.nan)
    I=np.array(I); Du=np.array(Du); print(len(Du),'notes, seconds',np.percentile(Du,[10,50,90,99]).round(2),'steps',np.percentile(np.abs(I),[10,50,90]).round(1),'fraction near a semitone',np.mean(np.abs(I-np.round(I))<.25).round(2),'second half std',np.nanpercentile(H,[10,50,90]).round(2))
    for s in ('acv','aid'):
        E=[]
        for d in D:
            if d['spk']!=s: continue
            st,o=notes(d)
            for a,b,n in o:
                if b-a>=100: E.append(st[a:a+100]-n)
        E=np.array(E); print(s,len(E),'long notes; pitch against the note, cents, at 0 25 50 100 150 200 300 400 ms: median',(100*np.nanmedian(E[:,[0,5,10,20,30,40,60,80]],0)).round(),'spread',(100*np.nanstd(E[:,[0,5,10,20,30,40,60,80]],0)).round())
