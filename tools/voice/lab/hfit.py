import os,sys; HERE=os.path.dirname(os.path.abspath(__file__)); ROOT=os.path.join(HERE,'../../..'); sys.path[:0]=[HERE,os.path.join(HERE,'..'),os.path.join(HERE,'../g2p')]
import sys; from fit import *
P=[l.strip().strip('`;').replace("export const PHRASES=`","").replace("`.split('\\n')","") for l in open(HERE+'/../harvard.mjs')]; P=[p for p in P if p]
print(round(np.mean([fit(*readwav(f'{sys.argv[1]}/{i:02d}.wav'),t) for i,t in enumerate(P)]),3))
