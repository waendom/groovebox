import os,sys; HERE=os.path.dirname(os.path.abspath(__file__)); sys.path[:0]=[HERE,os.path.join(HERE,'..')]; VOCALSET=os.environ.get('VOCALSET','vocalset-vowel-voicebanks')+'/source/vocalset/'
from met import *
import pickle
N=['SOUL F','EDGE F','SOUL M','VELVET M','CLEAR M','SMOKE M']; PIT=json.load(open('pitch.json')); HOME=[60,62,50,47,52,45]
def one(d,s,v,w):
    f=440*2**((HOME[s]-69)/12) if w=='home' else PIT[s][v][int(w[3:])]; return steady(np.fromfile(f'{d}/{s}_{v}_{w}.f32',np.float32).astype(float),near=f,a=.8,b=1.8)
def allof(d): return {(N[s],v):[one(d,s,v,f'rec{i}') for i in range(len(PIT[s][v]))] for s in range(6) for v in 'aeiou'}
