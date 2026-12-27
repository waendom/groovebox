import sys,json; from rate import *
def score(d,show=False):
    M=json.load(open(d+'/meta.json')); C={}; L=[]
    for n,t in M: 
        y,lp=transcribe(rd(f'{d}/{n}.f32'),48000); C.setdefault(n[0],[]).append(min(1,cer(t,y))); L.append(lp)
        if show and C[n[0]][-1]>.1: print('   ',n,t,'→',y)
    return round(100*np.mean([np.mean(c) for c in C.values()]),1),{k:round(100*np.mean(c),1) for k,c in C.items()},round(float(np.mean(L)),2)
if __name__=='__main__':
    for d in sys.argv[1:]: print(d,score(d,len(sys.argv)==2),flush=True)
