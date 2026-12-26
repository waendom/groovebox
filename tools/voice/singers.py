"""the six singers of the VOCAL instrument (VocalSet, CC BY 4.0), as the shape of their five vowels -> js/vox/singers-data.js"""
import os; ROOT=os.environ.get('GROOVEBOX',os.path.join(os.path.dirname(os.path.abspath(__file__)),'../..'))
import pickle,json,numpy as np
E=pickle.load(open('cast/env.pkl','rb')); names=['SOUL','VELVET','EDGE','AMBER','CLEAR','SMOKE']
out=[]
for nm,sex in (('SOUL','f'),('EDGE','f'),('SOUL','m'),('VELVET','m'),('CLEAR','m'),('SMOKE','m')):
    c=names.index(nm); V=[];A=[]
    for v in range(5):
        S,a=E[f'{sex}{c}{v}']; S=S-S[4:28].mean(); V.append([round(float(x),2) for x in S]); A.append([round(float(min(1,x)),3) for x in a])
    out.append(dict(name=nm,sex=sex,vowels=V,air=A))
open(ROOT+'/js/vox/singers-data.js','w').write('// How six singers shape A, E, I, O and U: loudness (natural log) at the points of tract.js, and the share of breath in\n// five bands. Measured from the singers of the VOCAL instrument, whose recordings are VocalSet (CC BY 4.0, see README).\nexport const SHAPES = [\n'+',\n'.join('  '+json.dumps(o,separators=(',',':')) for o in out)+',\n];\n')
