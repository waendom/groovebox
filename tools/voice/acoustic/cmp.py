import os,sys; HERE=os.path.dirname(os.path.abspath(__file__)); sys.path[:0]=[HERE,os.path.join(HERE,'..')]; VOCALSET=os.environ.get('VOCALSET','vocalset-vowel-voicebanks')+'/source/vocalset/'
import sys; from mine import *
import pickle
real=pickle.load(open('real.pkl','rb'))
def tab(name,R,key='hnr'):
    print(f'{name:22s}',end='')
    for s in N:
        a=np.array([[np.nan if q is None else q for q in r[key]] for v in 'aeiou' for r in (R[s,v] or []) if r],float)
        print(' | '+' '.join(f'{q:4.0f}' for q in (np.nanmedian(a,0) if len(a) else [np.nan]*6)),end='')
    print()
if __name__=='__main__':
    print(' '*22+' | '+' | '.join(f'{n:29s}' for n in N)); tab('REAL hnr',real); 
    for d in sys.argv[1:]: tab(d,allof(d))
    tab('REAL level',real,'bal')
    for d in sys.argv[1:]: tab(d,allof(d),'bal')
